# Jornada adaptativa: landing, conferência, faixas e resultados. O formulário antigo segue em visual_v2.py.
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

def fluxo(pg, atividade, regime, fat='100000', compras='60000'):
    pg.goto(URL)
    pg.click('#jComecar')
    pg.click('.j-op[data-id="%s"]' % atividade)
    pg.click('#jSegue')
    pg.click('.j-op[data-id="%s"]' % regime)
    pg.click('#jSegue')
    pg.fill('#jValor', fat)
    pg.click('#jSegue')
    pg.fill('#jValor', compras)
    pg.click('#jSegue')
    if atividade == 'mista':
        pg.fill('#jValor', '40')
        pg.click('#jSegue')
    if regime == 'Simples':
        if atividade in ('servicos', 'mista'):
            pg.fill('#jValor', '100000')
            pg.click('#jSegue')
        pg.fill('#jValor', '1200000')
        pg.click('#jSegue')
        pg.click('.j-op[data-id="poucas"]')
        pg.click('#jSegue')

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
                pg.click('.j-op[data-id="comercio"]')
                pg.click('#jSegue')
                shot(pg, 'jornada-regime-mobile.png')
            # faixas
            pg.goto(URL)
            fluxo(pg, 'comercio', 'Simples')
            # está na conferência; volta não, as faixas ficaram na tela anterior. Reabre o passo de faixas pelo começo curto.
            pg.goto(URL)
            pg.click('#jComecar')
            pg.click('.j-op[data-id="comercio"]'); pg.click('#jSegue')
            pg.click('.j-op[data-id="Simples"]'); pg.click('#jSegue')
            pg.fill('#jValor', '100000'); pg.click('#jSegue')
            pg.fill('#jValor', '60000'); pg.click('#jSegue')
            pg.fill('#jValor', '1200000'); pg.click('#jSegue')
            texto = pg.inner_text('#jFluxo')
            faixas_ok = all(x in texto for x in ['Nenhuma', '0%', 'Poucas', '25%', 'Metade', '50%', 'A maioria', '75%', 'Quase todas', '100%'])
            rel.append({'caso': 'faixas', 'viewport': vp, 'ok': faixas_ok, 'arquivo': shot(pg, 'jornada-faixas-%s.png' % vp)})
            pg.click('.j-op[data-id="poucas"]'); pg.click('#jSegue')
            desligado = pg.locator('#jVerResultado').is_disabled() and pg.locator('#resultado').is_hidden() and pg.locator('.kpi-v').count() == 0
            pg.locator('label[for="confirmaRef"]').click(); pg.wait_for_function("() => !document.getElementById('jVerResultado').disabled")
            rel.append({'caso': 'conferencia', 'viewport': vp, 'ok': desligado and pg.locator('#jVerResultado').is_enabled() and 'ICMS nas compras 18%' in pg.inner_text('#jFluxo'), 'arquivo': shot(pg, 'jornada-conferencia-%s.png' % vp)})
            pg.click('#jVerResultado')
            pg.wait_for_timeout(200)
            corpo = pg.inner_text('#jFluxo')
            rel.append({'caso': 'simples', 'viewport': vp, 'ok': 'Carga mantida' in corpo and 'Poucas' in corpo and '25%' in corpo and 'Informe os prazos' not in corpo and 'Impacto estimado no capital de giro' not in corpo, 'arquivo': shot(pg, 'jornada-simples-%s.png' % vp)})
            pg.click('#jCompleto')
            pg.wait_for_timeout(200)
            completo = pg.inner_text('#resultado')
            rel.append({'caso': 'calculo-completo', 'viewport': vp, 'ok': pg.locator('#resultado').is_visible() and 'Tributos' not in completo and 'DAS' in completo and CTA in pg.content(), 'arquivo': shot(pg, 'jornada-completo-%s.png' % vp) if vp == 'mobile' else ''})
            # Presumido sem caixa
            fluxo(pg, 'comercio', 'Presumido')
            rel.append({'caso': 'sem-confirmacao', 'viewport': vp, 'ok': pg.locator('#jVerResultado').is_disabled() and pg.locator('.kpi-v').count() == 0 and pg.locator('#resultado').is_hidden()})
            pg.locator('label[for="confirmaRef"]').click(); pg.wait_for_function("() => !document.getElementById('jVerResultado').disabled")
            pg.click('#jVerResultado')
            pg.wait_for_timeout(200)
            corpo = pg.inner_text('#jFluxo')
            rel.append({'caso': 'presumido', 'viewport': vp, 'ok': '+4,6%' in corpo and '3.500' in corpo and 'Informe os prazos para estimar o efeito no caixa' in corpo and 'Impacto estimado no capital de giro' not in corpo, 'arquivo': shot(pg, 'jornada-presumido-%s.png' % vp)})
            pg.click('#jPrazoRef')
            pg.wait_for_timeout(200)
            com = pg.inner_text('#jFluxo')
            rel.append({'caso': 'caixa-30', 'viewport': vp, 'ok': 'impacto estimado no capital de giro' in com.lower() and 'Prazos de 30 dias, valores de referência.' in com})
            # caminhos setor x regime até a conferência, sem resultado
            caminhos = []
            for at in ('comercio', 'servicos', 'industria', 'mista'):
                for rg in ('Presumido', 'Real', 'Simples'):
                    fluxo(pg, at, rg, '80000' if rg == 'Simples' else '100000', '20000')
                    caminhos.append(pg.locator('#jVerResultado').is_disabled() and pg.locator('#resultado').is_hidden() and 'Confirmo o uso destes valores de referência' in pg.inner_text('#jFluxo'))
            rel.append({'caso': 'setor-regime', 'viewport': vp, 'ok': all(caminhos) and len(caminhos) == 12})
            # MEI
            pg.goto(URL); pg.click('#jComecar'); pg.click('#jMei')
            rel.append({'caso': 'mei', 'viewport': vp, 'ok': 'MEI' in pg.inner_text('#jFluxo') and 'Nenhum número' in pg.inner_text('#jFluxo') and pg.locator('.kpi-v').count() == 0, 'arquivo': shot(pg, 'jornada-mei-%s.png' % vp) if vp == 'mobile' else ''})
            # acima de 3,6 mi
            pg.goto(URL); pg.click('#jComecar')
            pg.click('.j-op[data-id="comercio"]'); pg.click('#jSegue')
            pg.click('.j-op[data-id="Simples"]'); pg.click('#jSegue')
            pg.fill('#jValor', '100000'); pg.click('#jSegue')
            pg.fill('#jValor', '20000'); pg.click('#jSegue')
            pg.fill('#jValor', '4000000'); pg.click('#jSegue')
            rel.append({'caso': 'limite', 'viewport': vp, 'ok': '3,6 milhões' in pg.inner_text('#jFluxo') and pg.locator('.kpi-v').count() == 0, 'arquivo': shot(pg, 'jornada-limite-%s.png' % vp) if vp == 'mobile' else ''})
            # bloqueio do caso SP depois da margem
            fluxo(pg, 'comercio', 'Presumido', '100000', '105000')
            pg.locator('label[for="confirmaRef"]').click(); pg.wait_for_function("() => !document.getElementById('jVerResultado').disabled"); pg.click('#jVerResultado'); pg.wait_for_timeout(200)
            pg.click('#jMargem'); pg.fill('#jValor', '8'); pg.click('#jAplicaMargem'); pg.wait_for_timeout(200)
            blk = pg.inner_text('#jFluxo')
            rel.append({'caso': 'bloqueio', 'viewport': vp, 'ok': 'despesa operacional implícita fica negativa' in blk and '+4,6%' not in blk and pg.locator('.kpi-v').count() == 0, 'arquivo': shot(pg, 'jornada-bloqueio-%s.png' % vp) if vp == 'mobile' else ''})
            # monofásico parcial pelo formulário de ajuste, sem caixa
            fluxo(pg, 'comercio', 'Simples', '100000', '20000')
            pg.locator('label[for="confirmaRef"]').click(); pg.wait_for_function("() => !document.getElementById('jVerResultado').disabled"); pg.click('#jVerResultado'); pg.wait_for_timeout(150)
            pg.click('#jAjustar')
            pg.click('details.mais > summary')
            pg.fill('#mono', '40')
            pg.check('#referencia')
            pg.click('button[type=submit]')
            pg.wait_for_timeout(300)
            parc = pg.inner_text('#resultadoCorpo')
            rel.append({'caso': 'mono-parcial', 'viewport': vp, 'ok': pg.locator('#form').is_visible() and 'Subtotal do DAS' in parc and '5.295' in parc and 'Impacto estimado no capital de giro' not in parc and 'Carga mantida' not in parc, 'arquivo': shot(pg, 'jornada-mono40-%s.png' % vp) if vp == 'mobile' else ''})
            rel.append({'caso': 'js', 'viewport': vp, 'ok': errs == []})
            ctx.close()
        br.close()
    print(json.dumps(rel, ensure_ascii=False, indent=1))
    if not all(x['ok'] for x in rel):
        raise SystemExit(1)

if __name__ == '__main__':
    main()
