
import json, sys
from pathlib import Path
from playwright.sync_api import sync_playwright
RAIZ = Path(__file__).resolve().parents[1]
B = str(RAIZ) + '/'
URL = 'file://' + B + 'index.html'
SHOT = RAIZ / 'testes' / 'screenshots'
SHOT.mkdir(exist_ok=True)
CEN=[
 ('comercio-presumido',{'atividade':'comercio','regime':'Presumido'},{'faturamento':'100.000','compras':'60.000','icmsInterno':'18'},{'margem':'8'}),
 ('servicos-presumido',{'atividade':'servicos','regime':'Presumido'},{'faturamento':'100.000','compras':'15.000','iss':'5'},{'margem':'15'}),
 ('industria-real',{'atividade':'industria','regime':'Real'},{'faturamento':'1.000.000','compras':'600.000','icmsInterno':'18'},{'margem':'8','ipi':'5','icmsCompras':'12','pmr':'45'}),
 ('mista-real',{'atividade':'mista','regime':'Real'},{'faturamento':'200.000','compras':'100.000','pServ':'40','pServC':'25'},{'margem':'10','issR':'5','icmsInternoR':'18'}),
 ('servicos-simples',{'atividade':'servicos','regime':'Simples'},{'faturamento':'60.000','compras':'8.000','folha12':'100.000'},{'margem':'15'}),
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
            pg.goto(URL)
            for k,v in sel.items(): pg.select_option('#'+k, v)
            for k,v in vis.items(): pg.fill('#'+k, v)
            pg.click('details.mais > summary')
            for k,v in ref.items(): pg.fill('#'+k, v)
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
    ]
    val=[]
    ctx=br.new_context(viewport={'width':1440,'height':900}); pg=ctx.new_page(); reqs=[]; errs=[]
    pg.on('request', lambda r: reqs.append(r.url) if not r.url.startswith('file:') and not r.url.startswith('data:') else None)
    pg.on('pageerror', lambda e: errs.append(str(e)))
    for nome,sel,vis,esperado in VAL:
        pg.goto(URL)
        for k,v in sel.items(): pg.select_option('#'+k, v)
        for k,v in vis.items(): pg.fill('#'+k, v)
        pg.click('button[type=submit]'); pg.wait_for_timeout(300)
        txt = pg.inner_text('#erros') if pg.is_visible('#erros') else ''
        inline = pg.inner_text('#erro-pServ') + ' ' + pg.inner_text('#erro-pServC')
        numeros = pg.inner_text('#resultadoCorpo') if pg.locator('#resultadoCorpo').count() else ''
        bloco = (txt + ' ' + inline).strip()
        val.append({'caso':nome,'mensagem':bloco[:180],'bloqueou_resultado':not pg.is_visible('#resultado'),'sem_numero':numeros.strip()=='','ok':(esperado in bloco) and not pg.is_visible('#resultado') and numeros.strip()==''})
    pg.goto(URL); pg.select_option('#atividade','servicos'); pg.select_option('#regime','Presumido')
    pg.fill('#faturamento','100.000'); pg.fill('#compras','15.000'); pg.fill('#iss','5'); pg.click('button[type=submit]'); pg.wait_for_timeout(300)
    ctas = pg.eval_on_selector_all('#resultado a[href*="wa.me"]', 'els=>els.map(e=>e.href)')
    canon = pg.eval_on_selector('link[rel=canonical]', 'e=>e.href')
    robots = pg.eval_on_selector_all('meta[name=robots]', 'els=>els.map(e=>e.content)')
    garant={'validacoes':val,'requisicoes_externas':reqs,'erros_js':errs,'cta':ctas,'cta_igual_v1':len(ctas)>0 and all(c=='https://wa.me/5511918985095?text=Ol%C3%A1%2C%20fiz%20uma%20simula%C3%A7%C3%A3o%20na%20calculadora%20da%20Reforma%20Tribut%C3%A1ria%20da%20Fu%C5%A1ek%20e%20gostaria%20de%20falar%20com%20um%20especialista.' for c in ctas),'canonical':canon,'robots':robots}
    ctx.close()
    br.close()
json.dump({'cenarios':out,'garantias':garant}, open(B+'testes/resultado_visual.json','w'), ensure_ascii=False, indent=1)
print(json.dumps(garant, ensure_ascii=False))
for o in out: print(o['cenario'],o['viewport'],'res',o['resultado_visivel'],'ovf',o['overflow'],o['scrollWidth'],o['clientWidth'],'console',o['console'][:2],'erros',o['erros_form'][:100],'wide',o['wide'],'kpis',o['kpis'])
