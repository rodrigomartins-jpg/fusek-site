
import json, sys
from pathlib import Path
from playwright.sync_api import sync_playwright
RAIZ = Path(__file__).resolve().parents[1]
B = str(RAIZ) + '/'
URL = 'file://' + B + 'index.html'
def ir(pg):
    pg.goto(URL)
    pg.evaluate("""() => {
      var j = document.getElementById('jornada'); if (j) j.hidden = true;
      var f = document.getElementById('form'); if (f) f.hidden = false;
    }""")
SHOT = RAIZ / 'testes' / 'screenshots'
SHOT.mkdir(exist_ok=True)
CEN=[
 ('comercio-presumido',{'atividade':'comercio','regime':'Presumido'},{'faturamento':'100.000','compras':'60.000','icmsInterno':'18'},{'margem':'8'}),
 ('servicos-presumido',{'atividade':'servicos','regime':'Presumido'},{'faturamento':'100.000','compras':'15.000','iss':'5'},{'margem':'15'}),
 ('industria-real',{'atividade':'industria','regime':'Real'},{'faturamento':'1.000.000','compras':'600.000','icmsInterno':'18'},{'margem':'8','ipi':'5','icmsCompras':'12','pmr':'45'}),
 ('mista-real',{'atividade':'mista','regime':'Real'},{'faturamento':'200.000','compras':'100.000','pServ':'40','pServC':'25'},{'margem':'10','issR':'5','icmsInternoR':'18'}),
 ('servicos-simples',{'atividade':'servicos','regime':'Simples','enq':'FR'},{'faturamento':'60.000','compras':'8.000','folha12':'100.000'},{'margem':'15'}),
]
out=[]
with sync_playwright() as p:
    br=p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
    for vp,(w,h) in (('desktop',(1440,900)),('mobile',(390,844))):
        for nome,sel,vis,ref in CEN:
            ctx=br.new_context(viewport={'width':w,'height':h}, device_scale_factor=1, is_mobile=(vp=='mobile'), has_touch=(vp=='mobile'))
            pg=ctx.new_page(); errs=[]
            pg.on('console', lambda m: errs.append(m.text) if m.type=='error' else None)
            pg.on('pageerror', lambda e: errs.append(str(e)))
            ir(pg)
            pg.click('details.mais > summary')
            for k,v in sel.items(): pg.select_option('#'+k, v)
            for k,v in vis.items(): pg.fill('#'+k, v)
            for k,v in ref.items(): pg.fill('#'+k, v)
            pg.check('#referencia')
            pg.click('button[type=submit]')
            pg.wait_for_timeout(400)
            pg.evaluate("document.querySelector('details.mais').open=false")
            vis_res = pg.is_visible('#resultado')
            errbox = pg.inner_text('#erros') if pg.is_visible('#erros') else ''
            ov = pg.evaluate("[document.documentElement.scrollWidth, document.documentElement.clientWidth]")
            # elementos que ultrapassam a largura
            wide = pg.evaluate("Array.from(document.querySelectorAll('body *')).filter(e=>{const r=e.getBoundingClientRect();return r.right>document.documentElement.clientWidth+1 && e.closest('.tw')===null}).slice(0,5).map(e=>e.tagName+'.'+e.className)")
            kpis = pg.eval_on_selector_all('.kpi .big', 'els=>els.map(e=>e.innerText)')
            pg.locator('#resultado').scroll_into_view_if_needed()
            fn=str(SHOT / ('%s-%s.png' % (nome, vp)))
            pg.screenshot(path=fn, full_page=True)
            out.append({'cenario':nome,'viewport':vp,'resultado_visivel':vis_res,'erros_form':errbox,'console':errs,'scrollWidth':ov[0],'clientWidth':ov[1],'overflow':ov[0]>ov[1],'wide':wide,'kpis':kpis,'arquivo':fn})
            ctx.close()
    # validações e garantias da interface
    VAL=[
     ('simples-acima-limite',{'atividade':'comercio','regime':'Simples'},{'faturamento':'400.000','compras':'100.000'},'3,6'),
     ('iss-fora-da-faixa',{'atividade':'servicos','regime':'Presumido'},{'faturamento':'100.000','compras':'10.000','iss':'7'},'ISS'),
     ('compras-em-branco',{'atividade':'comercio','regime':'Real'},{'faturamento':'100.000','compras':''},'ompras'),
     ('folha-ausente-fator-r',{'atividade':'servicos','regime':'Simples'},{'faturamento':'60.000','compras':'8.000','folha12':''},'olha'),
     ('mista-sem-receita',{'atividade':'mista','regime':'Presumido'},{'faturamento':'100.000','compras':'50.000','pServ':'','pServC':'30'},'estimativa é sua'),
     ('mista-sem-compras',{'atividade':'mista','regime':'Real'},{'faturamento':'100.000','compras':'50.000','pServ':'40','pServC':''},'estimativa é sua'),
     ('icms-em-branco',{'atividade':'comercio','regime':'Presumido'},{'faturamento':'100.000','compras':'60.000','icmsInterno':''},'Informe o valor ou use os valores de referência'),
    ]
    val=[]
    ctx=br.new_context(viewport={'width':1440,'height':900}); pg=ctx.new_page(); reqs=[]; errs=[]
    pg.on('request', lambda r: reqs.append(r.url) if not r.url.startswith('file:') and not r.url.startswith('data:') else None)
    pg.on('pageerror', lambda e: errs.append(str(e)))
    for nome,sel,vis,esperado in VAL:
        ir(pg)
        pg.click('details.mais > summary')
        for k,v in sel.items(): pg.select_option('#'+k, v)
        if nome == 'folha-ausente-fator-r': pg.select_option('#enq', 'FR')
        for k,v in vis.items(): pg.fill('#'+k, v)
        if nome == 'simples-acima-limite': pg.check('#referencia')
        pg.click('button[type=submit]'); pg.wait_for_timeout(300)
        txt = pg.inner_text('#erros') if pg.is_visible('#erros') else ''
        inline = ' '.join(pg.eval_on_selector_all('.inline-erro', 'els=>els.map(e=>e.innerText)'))
        numeros = pg.inner_text('#resultadoCorpo') if pg.locator('#resultadoCorpo').count() else ''
        bloco = (txt + ' ' + inline).strip()
        val.append({'caso':nome,'mensagem':bloco[:180],'bloqueou_resultado':not pg.is_visible('#resultado'),'sem_numero':numeros.strip()=='','ok':(esperado in bloco) and not pg.is_visible('#resultado') and numeros.strip()==''})
    ir(pg); pg.select_option('#atividade','servicos'); pg.select_option('#regime','Presumido')
    pg.fill('#faturamento','100.000'); pg.fill('#compras','15.000'); pg.fill('#iss','5'); pg.check('#referencia'); pg.click('button[type=submit]'); pg.wait_for_timeout(300)
    ctas = pg.eval_on_selector_all('#resultado a[href*="wa.me"]', 'els=>els.map(e=>e.href)')
    canon = pg.eval_on_selector('link[rel=canonical]', 'e=>e.href')
    robots = pg.eval_on_selector_all('meta[name=robots]', 'els=>els.map(e=>e.content)')
    garant={'validacoes':val,'requisicoes_externas':reqs,'erros_js':errs,'cta':ctas,'cta_igual_v1':len(ctas)>0 and all(c=='https://wa.me/5511918985095?text=Ol%C3%A1%2C%20fiz%20uma%20simula%C3%A7%C3%A3o%20na%20calculadora%20da%20Reforma%20Tribut%C3%A1ria%20da%20Fu%C5%A1ek%20e%20gostaria%20de%20falar%20com%20um%20especialista.' for c in ctas),'canonical':canon,'robots':robots}
    ctx.close()
    for vp,(w,h) in (('desktop',(1440,900)),('mobile',(390,844))):
        for nome,marcar,icms in (('branco',False,''),('referencia',True,''),('zero',True,'0')):
            ctx=br.new_context(viewport={'width':w,'height':h}, device_scale_factor=1, is_mobile=(vp=='mobile'), has_touch=(vp=='mobile'))
            pg=ctx.new_page()
            ir(pg)
            pg.select_option('#atividade','comercio'); pg.select_option('#regime','Presumido')
            pg.fill('#faturamento','100.000'); pg.fill('#compras','60.000')
            if icms != '': pg.fill('#icmsInterno', icms)
            if marcar: pg.check('#referencia')
            pg.click('button[type=submit]'); pg.wait_for_timeout(300)
            fn=str(SHOT / ('comercio-%s-%s.png' % (nome, vp)))
            pg.screenshot(path=fn, full_page=True)
            linha = pg.inner_text('.usados') if pg.locator('.usados').count() else ''
            out.append({'cenario':'comercio-'+nome,'viewport':vp,'resultado_visivel':pg.is_visible('#resultado'),'linha':linha[:180],'arquivo':fn,'numeros':(pg.inner_text('#resultadoCorpo') if pg.locator('#resultadoCorpo').count() else '')[:80]})
            ctx.close()
    MSG = 'Dados alterados. Calcule novamente.'
    CAIXA = 'Informe os prazos para estimar o efeito no caixa'
    def base_comercio(pg, prazo):
        ir(pg)
        pg.click('details.mais > summary')
        pg.select_option('#atividade', 'comercio')
        pg.select_option('#regime', 'Presumido')
        pg.fill('#faturamento', '100.000')
        pg.fill('#compras', '60.000')
        pg.fill('#icmsInterno', '18')
        pg.fill('#icmsCompras', '18')
        pg.fill('#st', '0')
        pg.fill('#mono', '0')
        pg.select_option('#forn', '0')
        pg.fill('#despesas', '0')
        pg.fill('#pServC', '0')
        pg.fill('#margem', '8')
        if prazo:
            pg.fill('#pmr', '30')
            pg.fill('#pmp', '30')
        pg.click('button[type=submit]')
        pg.wait_for_timeout(350)
    def ler_stale(pg):
        visivel = pg.is_visible('#dadosAlterados')
        msg = pg.inner_text('#dadosAlterados') if visivel else ''
        return {'resultado_oculto': not pg.is_visible('#resultado'), 'mensagem': msg, 'ok': (not pg.is_visible('#resultado')) and msg == MSG and pg.locator('#resultado .big').count() == 0}
    stale = []
    for vp, (w, h) in (('desktop', (1440, 900)), ('mobile', (390, 844))):
        ctx = br.new_context(viewport={'width': w, 'height': h}, device_scale_factor=1, is_mobile=(vp == 'mobile'), has_touch=(vp == 'mobile'))
        pg = ctx.new_page()
        base_comercio(pg, True)
        preco = pg.locator('.kpi .big').nth(0).inner_text()
        tributos = pg.locator('#resultadoCorpo table').inner_text()
        pg.select_option('#atividade', 'mista')
        pg.wait_for_timeout(150)
        a = ler_stale(pg)
        pg.screenshot(path=str(SHOT / ('stale-segmento-%s.png' % vp)), full_page=True)
        stale.append({'caso': 'a-segmento', 'viewport': vp, **a})
        base_comercio(pg, False)
        pg.check('#referencia')
        pg.click('button[type=submit]')
        pg.wait_for_timeout(350)
        pg.uncheck('#referencia')
        pg.wait_for_timeout(150)
        b = ler_stale(pg)
        pg.screenshot(path=str(SHOT / ('stale-referencia-%s.png' % vp)), full_page=True)
        stale.append({'caso': 'b-referencia', 'viewport': vp, **b})
        base_comercio(pg, True)
        pg.fill('#pmr', '')
        pg.wait_for_timeout(150)
        c = ler_stale(pg)
        pg.screenshot(path=str(SHOT / ('stale-prazo-%s.png' % vp)), full_page=True)
        rec = {}
        if vp == 'desktop':
            pg.click('button[type=submit]')
            pg.wait_for_timeout(350)
            preco2 = pg.locator('.kpi .big').nth(0).inner_text()
            trib2 = pg.locator('#resultadoCorpo table').inner_text()
            caixa = pg.locator('.kpi .big').nth(2).inner_text()
            rec = {'preco_igual': preco2 == preco, 'tributos_iguais': trib2 == tributos, 'caixa': caixa, 'caixa_sem_numero': caixa == CAIXA and 'R$' not in caixa, 'preco': preco, 'preco2': preco2}
        stale.append({'caso': 'c-prazo', 'viewport': vp, **c, 'recalculo': rec})
        ctx.close()
    garant['stale'] = stale
    def abrir(pg, atividade, regime):
        ir(pg)
        pg.click('details.mais > summary')
        pg.select_option('#atividade', atividade)
        pg.select_option('#regime', regime)
    def preencher_regular(pg, compras, margem, nota):
        pg.fill('#faturamento', '100.000')
        pg.fill('#compras', compras)
        pg.fill('#icmsInterno', '18')
        pg.fill('#icmsCompras', '18')
        pg.fill('#st', '0')
        pg.fill('#mono', '0')
        pg.select_option('#forn', '0')
        pg.fill('#despesas', '0')
        pg.fill('#pServC', '0')
        pg.fill('#pmr', '30')
        pg.fill('#pmp', '30')
        if margem: pg.fill('#margem', margem)
        if nota: pg.click('input[name="premissa"][value="nota"]')
    NOVOS = []
    for vp, (w, h) in (('desktop', (1440, 900)), ('mobile', (390, 844))):
        ctx = br.new_context(viewport={'width': w, 'height': h}, device_scale_factor=1, is_mobile=(vp == 'mobile'), has_touch=(vp == 'mobile'))
        pg = ctx.new_page()
        abrir(pg, 'comercio', 'Presumido')
        preencher_regular(pg, '140.000', '', True)
        pg.click('button[type=submit]'); pg.wait_for_timeout(400)
        corpo = pg.inner_text('#resultadoCorpo')
        fn = str(SHOT / ('saldo-credor-%s.png' % vp))
        pg.screenshot(path=fn, full_page=True)
        NOVOS.append({'caso': 'saldo-credor', 'viewport': vp, 'arquivo': fn, 'ok': 'Neste cenário o crédito supera o débito. O saldo fica acumulado e não volta no mês.' in corpo and '6,7%' in corpo and pg.locator('.kpi').count() > 0})
        abrir(pg, 'comercio', 'Simples')
        pg.fill('#faturamento', '100.000'); pg.fill('#compras', '20.000'); pg.fill('#pServC', '0')
        pg.fill('#icmsCompras', '18')
        pg.fill('#rbt12', '1.200.000'); pg.fill('#st', '100'); pg.fill('#mono', '0')
        pg.select_option('#b2bV', '0'); pg.select_option('#forn', '0')
        pg.click('button[type=submit]'); pg.wait_for_timeout(400)
        corpo = pg.inner_text('#resultadoCorpo')
        fn = str(SHOT / ('simples-st-%s.png' % vp))
        pg.screenshot(path=fn, full_page=True)
        NOVOS.append({'caso': 'simples-st', 'viewport': vp, 'arquivo': fn, 'ok': 'Carga mantida' in corpo and 'fora do DAS' in corpo and '5.869' in corpo and 'Carga mantida' in corpo and '8.800' not in corpo})
        abrir(pg, 'comercio', 'Simples')
        pg.fill('#faturamento', '100.000'); pg.fill('#compras', '20.000'); pg.fill('#pServC', '0')
        pg.fill('#icmsCompras', '18')
        pg.fill('#rbt12', '1.200.000'); pg.fill('#st', '0'); pg.fill('#mono', '100')
        pg.select_option('#b2bV', '0'); pg.select_option('#forn', '0')
        pg.click('button[type=submit]'); pg.wait_for_timeout(400)
        corpo = pg.inner_text('#resultadoCorpo')
        fn = str(SHOT / ('simples-mono-%s.png' % vp))
        pg.screenshot(path=fn, full_page=True)
        NOVOS.append({'caso': 'simples-mono', 'viewport': vp, 'arquivo': fn, 'ok': 'Cenário ainda não coberto' in corpo and 'Carga mantida' not in corpo and pg.locator('.kpi').count() == 0})
        abrir(pg, 'comercio', 'Presumido')
        preencher_regular(pg, '140.000', '8', True)
        pg.click('button[type=submit]'); pg.wait_for_timeout(400)
        corpo = pg.inner_text('#resultadoCorpo')
        fn = str(SHOT / ('validacao-opex-%s.png' % vp))
        pg.screenshot(path=fn, full_page=True)
        NOVOS.append({'caso': 'validacao-opex', 'viewport': vp, 'arquivo': fn, 'ok': 'despesa operacional implícita fica negativa' in corpo and pg.locator('.kpi').count() == 0 and '6,7%' not in corpo})
        abrir(pg, 'mista', 'Simples')
        pg.fill('#faturamento', '100.000'); pg.fill('#compras', '20.000'); pg.fill('#pServ', '50'); pg.fill('#pServC', '0')
        pg.fill('#icmsCompras', '18'); pg.select_option('#enq', 'III')
        pg.fill('#rbt12', '1.200.000'); pg.fill('#st', '50'); pg.fill('#mono', '0')
        pg.select_option('#b2bR', '0'); pg.select_option('#forn', '0')
        pg.click('button[type=submit]'); pg.wait_for_timeout(400)
        corpo = pg.inner_text('#resultadoCorpo')
        fn = str(SHOT / ('mista-st-%s.png' % vp))
        pg.screenshot(path=fn, full_page=True)
        NOVOS.append({'caso': 'mista-st', 'viewport': vp, 'arquivo': fn, 'ok': '9.449' in corpo and 'fora do DAS' in corpo and '10.188' not in corpo})
        abrir(pg, 'comercio', 'Simples')
        pg.fill('#faturamento', '100.000'); pg.fill('#compras', '20.000'); pg.fill('#pServC', '0')
        pg.fill('#icmsCompras', '18')
        pg.fill('#rbt12', '1.200.000'); pg.fill('#st', '0'); pg.fill('#mono', '40')
        pg.select_option('#b2bV', '100'); pg.select_option('#forn', '0')
        pg.click('button[type=submit]'); pg.wait_for_timeout(400)
        corpo = pg.inner_text('#resultadoCorpo')
        fn = str(SHOT / ('mono-40-%s.png' % vp))
        pg.screenshot(path=fn, full_page=True)
        NOVOS.append({'caso': 'mono-40', 'viewport': vp, 'arquivo': fn, 'ok': 'Subtotal do DAS' in corpo and '5.295' in corpo and 'Crédito que o cliente empresa aproveita' not in corpo and 'Carga mantida' not in corpo and pg.locator('.kpi').count() == 0})
        abrir(pg, 'comercio', 'Presumido')
        preencher_regular(pg, '105.000', '8', True)
        pg.click('button[type=submit]'); pg.wait_for_timeout(400)
        corpo = pg.inner_text('#resultadoCorpo')
        fn = str(SHOT / ('bloqueio-sp-%s.png' % vp))
        pg.screenshot(path=fn, full_page=True)
        NOVOS.append({'caso': 'bloqueio-sp', 'viewport': vp, 'arquivo': fn, 'ok': 'despesa operacional implícita fica negativa' in corpo and '96.318' not in corpo and pg.locator('.kpi').count() == 0})
        abrir(pg, 'comercio', 'Real')
        preencher_regular(pg, '60.000', '8', False)
        pg.fill('#despesas', '50.000')
        pg.click('button[type=submit]'); pg.wait_for_timeout(400)
        corpo = pg.inner_text('#resultadoCorpo')
        fn = str(SHOT / ('bloqueio-despesas-%s.png' % vp))
        pg.screenshot(path=fn, full_page=True)
        NOVOS.append({'caso': 'bloqueio-despesas', 'viewport': vp, 'arquivo': fn, 'ok': 'superam a despesa operacional implícita' in corpo and pg.locator('.kpi').count() == 0})
        if vp == 'desktop':
            abrir(pg, 'comercio', 'Presumido')
            mono_sn = pg.locator('#hMonoSn').is_hidden()
            abrir(pg, 'servicos', 'Simples')
            mono_oculto = pg.locator('#mono').is_hidden()
            NOVOS.append({'caso': 'mono-so-simples-e-mercadoria', 'viewport': vp, 'arquivo': '', 'ok': mono_sn and mono_oculto})
        ctx.close()
    garant['novos'] = NOVOS
    br.close()
json.dump({'cenarios':out,'garantias':garant}, open(B+'testes/resultado_visual.json','w'), ensure_ascii=False, indent=1)
print(json.dumps(garant, ensure_ascii=False))
for o in out: print(o['cenario'], o['viewport'], 'res', o.get('resultado_visivel'), 'ovf', o.get('overflow'), 'kpis', o.get('kpis'), 'linha', (o.get('linha') or '')[:120])
