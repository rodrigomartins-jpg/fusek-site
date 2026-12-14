#!/usr/bin/env python3
"""Monta calculadora-reforma/index.html a partir de src/. Página única, sem pedido externo."""
import base64
from pathlib import Path

ROOT = Path(__file__).resolve().parent
html = (ROOT / 'pagina.template').read_text(encoding='utf-8')
font = base64.b64encode((ROOT / 'fonts' / 'sora-subset.woff2').read_bytes()).decode('ascii')
logo = (ROOT / 'logo.svg').read_text(encoding='utf-8').strip()
repl = {
    '{{FONT_B64}}': font,
    '{{LOGO_SVG}}': logo,
    '{{ENGINE}}': (ROOT / 'engine.js').read_text(encoding='utf-8'),
    '{{LOGIC}}': (ROOT / 'logic.js').read_text(encoding='utf-8'),
    '{{UI}}': (ROOT / 'ui.js').read_text(encoding='utf-8'),
    '{{JORNADA}}': (ROOT / 'jornada.js').read_text(encoding='utf-8'),
}
for key, value in repl.items():
    if key not in html:
        raise SystemExit('placeholder ausente: ' + key)
    html = html.replace(key, value)
if '{{' in html:
    raise SystemExit('placeholder sobrando')
out = ROOT.parent / 'index.html'
out.write_text(html, encoding='utf-8')
print('ok', out, len(html), 'bytes')
