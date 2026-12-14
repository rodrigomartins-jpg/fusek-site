# Jornada adaptativa: navegação, conferência, transferência e resultado.
import json
from pathlib import Path
from playwright.sync_api import sync_playwright
RAIZ = Path(__file__).resolve().parents[1]
URL = 'file://' + str(RAIZ / 'index.html')
SHOT = RAIZ / 'testes' / 'screenshots'
SHOT.mkdir(exist_ok=True)
CTA = 'https://wa.me/5511918985095?text=Ol%C3%A1%2C%20fiz%20uma%20simula%C3%A7%C3%A3o%20na%20calculadora%20da%20Reforma%20Tribut%C3%A1ria%20da%20Fu%C5%A1ek%20e%20gostaria%20de%20falar%20com%20um%20especialista.'

def shot(pg, nome):
    fn = str(SHOT / nome)
    pg.screenshot(path=fn, full_page=True)
    return fn

def passo(pg):
    return pg.locator('#jFluxo').get_attribute('data-passo')

def escolher(pg, idop):
    antes = passo(pg)
    pg.click('.j-op[data-id="%s"]' % idop)
    pg.wait_for_function('(p) => document.getElementById("jFluxo").getAttribute("data-passo") !== p', arg=antes)

def fluxo(pg, atividade, regime, fat='100000', compras='60000'):
    pg.goto(URL)
    pg.click('#jComecar')
    escolher(pg, atividade)
    escolher(pg, regime)
    pg.fill('#jValor', fat)
    pg.click('#jSegue')
    pg.fill('#jValor', compras)
    pg.click('#jSegue')
    if atividade == 'mista':
        pg.fill('#jValor', '40')
        pg.click('#jSegue')
    if atividade in ('comercio', 'mista'):
        escolher(pg, 'nao')
    if regime == 'Simples':
        if atividade in ('servicos', 'mista'):
            escolher(pg, 'FR')
            pg.fill('#jValor', '100000')
            pg.click('#jSegue')
        pg.fill('#jValor', '1200000')
        pg.click('#jSegue')
        escolher(pg, 'poucas')

def confirmar(pg):
    pg.locator('label[for="confirmaRef"]').click()
    pg.wait_for_function("() => !document.getElementById('jVerResultado').disabled")
    pg.click('#jVerResultado')
    pg.wait_for_function("() => document.getElementById('jFluxo').getAttribute('data-passo') === 'resultado'")

def main():
    rel = []
    with sync_playwright() as p:
        br = p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        for vp, (w, h) in (('mobile', (390, 844)), ('desktop', (1440, 900))):
            ctx = br.new_context(viewport={'width': w, 'height': h}, device_scale_factor=1, is_mobile=(vp == 'mobile'), has_touch=(vp == 'mobile'))
            pg = ctx.new_page()
            errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)))
            pg.goto(URL)
            rel.append({'caso': 'landing', 'viewport': vp, 'ok': pg.locator('#jComecar').inner_text() == 'Descubra o impacto na sua empresa' and pg.locator('#form').is_hidden() and 'Gratuito. Sem cadastro.' in pg.inner_text('#jLanding') and pg.locator('#resultado').is_hidden(), 'arquivo': shot(pg, 'jornada-landing-%s.png' % vp)})
            if vp == 'mobile':
                pg.click('#jComecar')
                shot(pg, 'jornada-setor-mobile.png')
                escolher(pg, 'comercio')
                shot(pg, 'jornada-regime-mobile.png')
                pg.click('.j-op[data-id="naosei"]')
                pg.wait_for_timeout(400)
                guia = pg.inner_text('#jFluxo')
                rel.append({'caso': 'regime-naosei', 'viewport': vp, 'ok': passo(pg) == 'regime' and 'DAS' in guia and 'contador' in guia and pg.locator('#resultado').is_hidden() and pg.locator('.j-hero-n').count() == 0, 'arquivo': shot(pg, 'jornada-regime-naosei-mobile.png')})
            pg.goto(URL)
            pg.click('#jComecar')
            escolher(pg, 'comercio')
            pg.click('#jVoltar')
            voltou = passo(pg) == 'setor' and pg.locator('.j-op.on').get_attribute('data-id') == 'comercio'
            escolher(pg, 'servicos')
            rel.append({'caso': 'voltar-edita', 'viewport': vp, 'ok': voltou and passo(pg) == 'regime'})
            pg.goto(URL)
            pg.click('#jComecar')
            escolher(pg, 'comercio')
            escolher(pg, 'Simples')
            pg.fill('#jValor', '100000'); pg.click('#jSegue')
            pg.fill('#jValor', '60000'); pg.click('#jSegue')
            texto_trib = pg.inner_text('#jFluxo')
            trib_ok = passo(pg) == 'trib' and 'ICMS-ST' in texto_trib and 'bebidas' in texto_trib and 'Não sei' in texto_trib
            if vp == 'mobile':
                shot(pg, 'jornada-trib-mobile.png')
            pg.click('.j-op[data-id="naosei"]')
            pg.wait_for_timeout(400)
            nao = pg.inner_text('#jFluxo')
            rel.append({'caso': 'trib-naosei', 'viewport': vp, 'ok': trib_ok and passo(pg) == 'trib' and 'não estima o preço' in nao and pg.locator('#jVerResultado').count() == 0, 'arquivo': shot(pg, 'jornada-trib-mobile.png') if vp == 'mobile' else ''})
            escolher(pg, 'nao')
            pg.fill('#jValor', '1200000'); pg.click('#jSegue')
            texto = pg.inner_text('#jFluxo')
            faixas_ok = all(x in texto for x in ['Nenhuma', '0%', 'Poucas', '25%', 'Metade', '50%', 'A maioria', '75%', 'Todas', '100%']) and 'Quase todas' not in texto
            rel.append({'caso': 'faixas', 'viewport': vp, 'ok': faixas_ok and passo(pg) == 'b2b', 'arquivo': shot(pg, 'jornada-faixas-%s.png' % vp)})
            pg.click('#jExato'); pg.fill('#jExatoValor', '33'); pg.click('#jSegue')
            pg.wait_for_function("() => document.getElementById('jFluxo').getAttribute('data-passo') === 'conferencia'")
            desligado = pg.locator('#jVerResultado').is_disabled() and pg.locator('#resultado').is_hidden() and pg.locator('.j-hero-n').count() == 0
            resumo_visivel = 'Comércio no Simples Nacional' in pg.inner_text('#jFluxo') and pg.locator('details.j-prem').evaluate('el => el.open') is False
            pg.locator('details.j-prem > summary').click()
            aberto = pg.inner_text('#jFluxo')
            rel.append({'caso': 'conferencia', 'viewport': vp, 'ok': desligado and resumo_visivel and 'ICMS nas compras 18%' in aberto and 'Alíquota interna de referência nas compras' in aberto and 'Confirmo o uso destes valores de referência' in aberto, 'arquivo': shot(pg, 'jornada-conferencia-%s.png' % vp)})
            if vp == 'mobile':
                pg.locator('details.j-prem > summary').click()
                shot(pg, 'jornada-conferencia-fechada-mobile.png')
            confirmar(pg)
            corpo = pg.inner_text('#jFluxo')
            rel.append({'caso': 'simples', 'viewport': vp, 'ok': 'Carga mantida' in corpo and 'Vendas para empresas: 33%' in corpo and 'Informe os prazos' not in corpo and 'Impacto estimado no capital de giro' not in corpo and 'Fale com um especialista' in corpo and pg.locator('#resultado').is_hidden(), 'arquivo': shot(pg, 'jornada-simples-%s.png' % vp)})
            pg.click('#jCompleto')
            pg.wait_for_timeout(200)
            completo = pg.inner_text('#resultado')
            rel.append({'caso': 'calculo-completo', 'viewport': vp, 'ok': pg.locator('#resultado').is_visible() and 'Tributos' not in completo and 'DAS' in completo and CTA in pg.content() and pg.locator('#b2bV').input_value() == '33', 'arquivo': shot(pg, 'jornada-completo-%s.png' % vp) if vp == 'mobile' else ''})
            pg.click('#jAjustar')
            pg.select_option('#b2bV', '50')
            pg.click('button[type=submit]')
            pg.wait_for_timeout(300)
            pg.click('#jVoltarJornada')
            pg.wait_for_function("() => document.getElementById('jFluxo').getAttribute('data-passo') === 'conferencia'")
            volta = pg.inner_text('#jFluxo')
            rel.append({'caso': 'volta-formulario', 'viewport': vp, 'ok': pg.locator('#resultado').is_hidden() and '50%' in volta and '33%' not in volta and pg.locator('#form').is_hidden()})
            if vp == 'mobile':
                pg.goto(URL)
                pg.click('#jComecar')
                escolher(pg, 'servicos')
                escolher(pg, 'Simples')
                pg.fill('#jValor', '80000'); pg.click('#jSegue')
                pg.fill('#jValor', '20000'); pg.click('#jSegue')
                fator = pg.inner_text('#jFluxo')
                rel.append({'caso': 'fator', 'viewport': vp, 'ok': passo(pg) == 'fator' and 'Anexo III' in fator and 'Anexo V' in fator and 'Fator R' in fator and 'Não sei' in fator, 'arquivo': shot(pg, 'jornada-fator-mobile.png')})
                pg.click('.j-op[data-id="naosei"]')
                pg.wait_for_timeout(400)
                rel.append({'caso': 'fator-naosei', 'viewport': vp, 'ok': passo(pg) == 'fator' and 'não escolhe um' in pg.inner_text('#jFluxo') and pg.locator('#jValor').count() == 0})
                escolher(pg, 'V')
                rel.append({'caso': 'anexo-pula-folha', 'viewport': vp, 'ok': passo(pg) == 'rbt12'})
            fluxo(pg, 'comercio', 'Presumido')
            rel.append({'caso': 'sem-confirmacao', 'viewport': vp, 'ok': pg.locator('#jVerResultado').is_disabled() and pg.locator('.j-hero-n').count() == 0 and pg.locator('#resultado').is_hidden()})
            fechada = pg.locator('details.j-prem').evaluate('el => el.open') is False
            rel.append({'caso': 'premissas-fechadas', 'viewport': vp, 'ok': fechada and 'Ver premissas de referência' in pg.inner_text('#jFluxo')})
            confirmar(pg)
            corpo = pg.inner_text('#jFluxo')
            rel.append({'caso': 'presumido', 'viewport': vp, 'ok': 'Sua empresa pode precisar reajustar os preços em 2027.' in corpo and '+4,6%' in corpo and '3.500' in corpo and 'Reajuste estimado para preservar seu resultado' in corpo and 'Impacto mensal estimado no resultado se mantiver os preços atuais' in corpo and 'E o seu caixa?' in corpo and 'Informe os prazos para estimar o efeito no caixa' in corpo and 'Impacto estimado no capital de giro' not in corpo and 'Fale com um especialista' in corpo, 'arquivo': shot(pg, 'jornada-presumido-%s.png' % vp)})
            pg.click('#jCompleto')
            pg.wait_for_timeout(150)
            pg.click('#jVoltar')
            rel.append({'caso': 'voltar-invalida', 'viewport': vp, 'ok': passo(pg) == 'conferencia' and pg.locator('#resultado').is_hidden()})
            confirmar(pg)
            pg.click('#jCompleto')
            pg.click('#jMargem'); pg.fill('#jValor', '8'); pg.click('#jAplicaMargem')
            pg.wait_for_timeout(200)
            jorn = pg.inner_text('#jFluxo')
            cheio = pg.inner_text('#resultado')
            rel.append({'caso': 'margem-sincroniza', 'viewport': vp, 'ok': pg.locator('#resultado').is_visible() and '+4,6%' in jorn and '+4,6%' in cheio and '3.500' in jorn and '3.500' in cheio})
            pg.click('#jPrazoRef')
            pg.wait_for_timeout(200)
            com = pg.inner_text('#jFluxo')
            rel.append({'caso': 'caixa-30', 'viewport': vp, 'ok': 'impacto estimado no capital de giro' in com.lower() and 'Prazos de 30 dias, valores de referência.' in com})
            pg.click('#jAjustar')
            campos = pg.evaluate('''() => ({
              fat: document.getElementById('faturamento').value,
              icms: document.getElementById('icmsInterno').value,
              icmsC: document.getElementById('icmsCompras').value,
              st: document.getElementById('st').value,
              mono: document.getElementById('mono').value,
              pServC: document.getElementById('pServC').value,
              margem: document.getElementById('margem').value,
              pmr: document.getElementById('pmr').value,
              pmp: document.getElementById('pmp').value,
              ref: document.getElementById('referencia').checked,
              forn: document.getElementById('forn').value,
              desp: document.getElementById('despesas').value
            })''')
            rel.append({'caso': 'transferencia', 'viewport': vp, 'ok': campos['fat'] in ('100000', '100.000') and campos['icms'] == '18' and campos['icmsC'] == '18' and campos['st'] == '0' and campos['mono'] == '0' and campos['pServC'] == '0' and campos['margem'] == '8' and campos['pmr'] == '30' and campos['pmp'] == '30' and campos['ref'] is False and campos['forn'] == '0' and campos['desp'] == '0'})
            pg.fill('#faturamento', '150000')
            pg.click('button[type=submit]')
            pg.wait_for_timeout(300)
            novo = pg.inner_text('#resultado')
            mudou = pg.locator('#resultado').is_visible() and 'R$ 3.500' not in novo and '150.000' in novo
            pg.click('#jVoltarJornada')
            pg.wait_for_function("() => document.getElementById('jFluxo').getAttribute('data-passo') === 'conferencia'")
            rel.append({'caso': 'form-altera-jornada', 'viewport': vp, 'ok': mudou and pg.locator('#resultado').is_hidden() and '150.000' in pg.inner_text('#jFluxo')})
            caminhos = []
            for at in ('comercio', 'servicos', 'industria', 'mista'):
                for rg in ('Presumido', 'Real', 'Simples'):
                    fluxo(pg, at, rg, '80000' if rg == 'Simples' else '100000', '20000')
                    confirmar(pg)
                    txt = pg.inner_text('#jFluxo')
                    ok = passo(pg) == 'resultado' and pg.locator('#resultado').is_hidden() and 'Fale com um especialista' in txt and 'Estimativa para 2027' in txt and ('Reajuste estimado' in txt or 'Carga mantida' in txt)
                    caminhos.append(ok)
            rel.append({'caso': 'setor-regime-resultado', 'viewport': vp, 'ok': all(caminhos) and len(caminhos) == 12})
            pg.goto(URL); pg.click('#jComecar'); pg.click('#jMei')
            rel.append({'caso': 'mei', 'viewport': vp, 'ok': 'MEI' in pg.inner_text('#jFluxo') and 'Nenhum número' in pg.inner_text('#jFluxo') and pg.locator('.j-hero-n').count() == 0, 'arquivo': shot(pg, 'jornada-mei-%s.png' % vp) if vp == 'mobile' else ''})
            pg.goto(URL); pg.click('#jComecar')
            escolher(pg, 'comercio'); escolher(pg, 'Simples')
            pg.fill('#jValor', '100000'); pg.click('#jSegue')
            pg.fill('#jValor', '20000'); pg.click('#jSegue')
            escolher(pg, 'nao')
            pg.fill('#jValor', '4000000'); pg.click('#jSegue')
            rel.append({'caso': 'limite', 'viewport': vp, 'ok': '3,6 milhões' in pg.inner_text('#jFluxo') and pg.locator('.j-hero-n').count() == 0, 'arquivo': shot(pg, 'jornada-limite-%s.png' % vp) if vp == 'mobile' else ''})
            fluxo(pg, 'comercio', 'Presumido', '100000', '105000')
            confirmar(pg)
            pg.click('#jMargem'); pg.fill('#jValor', '8'); pg.click('#jAplicaMargem'); pg.wait_for_timeout(200)
            blk = pg.inner_text('#jFluxo')
            rel.append({'caso': 'bloqueio', 'viewport': vp, 'ok': 'despesa operacional implícita fica negativa' in blk and '+4,6%' not in blk and pg.locator('.j-hero-n').count() == 0, 'arquivo': shot(pg, 'jornada-bloqueio-%s.png' % vp) if vp == 'mobile' else ''})
            fluxo(pg, 'comercio', 'Simples', '100000', '20000')
            confirmar(pg)
            pg.click('#jAjustar')
            pg.click('details.mais > summary')
            pg.fill('#mono', '40')
            pg.check('#referencia')
            pg.click('button[type=submit]')
            pg.wait_for_timeout(300)
            parc = pg.inner_text('#resultadoCorpo')
            rel.append({'caso': 'mono-parcial', 'viewport': vp, 'ok': pg.locator('#form').is_visible() and 'Subtotal do DAS' in parc and '5.295' in parc and 'Impacto estimado no capital de giro' not in parc and 'Carga mantida' not in parc, 'arquivo': shot(pg, 'jornada-mono40-%s.png' % vp) if vp == 'mobile' else ''})
            pg.goto(URL)
            pg.click('#jComecar')
            escolher(pg, 'servicos')
            escolher(pg, 'Simples')
            pg.fill('#jValor', '100000'); pg.click('#jSegue')
            pg.fill('#jValor', '20000'); pg.click('#jSegue')
            escolher(pg, 'FR')
            folha_txt = pg.inner_text('#jFluxo')
            folha_ok = passo(pg) == 'folha' and 'FS12' in folha_txt and 'CPP' in folha_txt and 'FGTS' in folha_txt and 'dezembro/2025' in folha_txt and 'novembro/2026' in folha_txt and 'Prefiro informar o anexo que aparece no DAS' in folha_txt
            if vp == 'mobile':
                shot(pg, 'jornada-folha-mobile.png')
            pg.click('#jSegue')
            rel.append({'caso': 'folha-texto', 'viewport': vp, 'ok': folha_ok and passo(pg) == 'folha' and 'Zero é um valor válido' in pg.inner_text('#jFluxo') and pg.locator('.j-hero-n').count() == 0})
            pg.fill('#jValor', '336000'); pg.click('#jSegue')
            rbt_txt = pg.inner_text('#jFluxo')
            rel.append({'caso': 'rbt-periodo', 'viewport': vp, 'ok': passo(pg) == 'rbt12' and 'dezembro/2025' in rbt_txt and 'Até 2026' in rbt_txt})
            pg.fill('#jValor', '1200000'); pg.click('#jSegue')
            escolher(pg, 'nenhuma')
            confirmar(pg)
            jdas = pg.inner_text('#jFluxo')
            pg.click('#jAjustar')
            form_txt = pg.inner_text('#form')
            form_ok = 'CPP e FGTS efetivamente recolhidos' in form_txt and 'dezembro/2025' in form_txt and pg.locator('#folha12').input_value() in ('336000', '336.000')
            if vp == 'mobile':
                pg.locator('#folha12').scroll_into_view_if_needed()
                shot(pg, 'jornada-folha-form-mobile.png')
            pg.click('button[type=submit]')
            pg.wait_for_timeout(300)
            cheio = pg.inner_text('#resultado')
            rel.append({'caso': 'fs12-mesmo-das', 'viewport': vp, 'ok': folha_ok and form_ok and '13.030' in jdas and '13.030' in cheio and 'Anexo III' in cheio})
            pg.fill('#folha12', '335880')
            pg.click('button[type=submit]')
            pg.wait_for_timeout(300)
            trocou = pg.inner_text('#resultado')
            pg.click('#jVoltarJornada')
            pg.wait_for_function("() => document.getElementById('jFluxo').getAttribute('data-passo') === 'conferencia'")
            confirmar(pg)
            volta = pg.inner_text('#jFluxo')
            rel.append({'caso': 'fs12-ida-volta', 'viewport': vp, 'ok': '19.075' in trocou and 'Anexo V' in trocou and '19.075' in volta and '13.030' not in volta})
            pg.goto(URL)
            pg.click('#jComecar')
            escolher(pg, 'servicos')
            escolher(pg, 'Simples')
            pg.fill('#jValor', '100000'); pg.click('#jSegue')
            pg.fill('#jValor', '20000'); pg.click('#jSegue')
            escolher(pg, 'FR')
            pg.click('#jAjuda')
            pg.wait_for_timeout(100)
            escolher(pg, 'V')
            rel.append({'caso': 'folha-escolhe-anexo', 'viewport': vp, 'ok': passo(pg) == 'rbt12'})
            rel.append({'caso': 'js', 'viewport': vp, 'ok': errs == []})
            ctx.close()
        br.close()
    print(json.dumps(rel, ensure_ascii=False, indent=1))
    if not all(x['ok'] for x in rel):
        raise SystemExit(1)

if __name__ == '__main__':
    main()
