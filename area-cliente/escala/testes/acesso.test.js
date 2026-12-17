const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const raiz = path.join(__dirname, '..', '..', '..');
const read = (rel) => fs.readFileSync(path.join(raiz, rel), 'utf8');
const html = read('area-cliente.html');
const ui = read('area-cliente/escala/ui.js');
const WA = 'https://wa.me/5511918985095?text=Ol%C3%A1%2C%20sou%20cliente%20da%20Fu%C5%A1ek%20e%20gostaria%20de%20falar%20com%20o%20meu%20consultor.';

test('o módulo só entra na Área do Cliente, depois da sessão, sem rota pública', () => {
  assert.match(html, /id="modEscala"/);
  assert.match(html, /Escala 5x2 &amp; Margem/);
  assert.match(html, /id="escalaPainel"/);
  assert.doesNotMatch(html, /<script[^>]+src=["'][^"']*area-cliente\/escala\//i);
  assert.match(html, /getSession\(\)/);
  assert.match(html, /carregarScript\('\/area-cliente\/escala\/engine\.js'\)/);
  assert.match(html, /FusekEscalaUI\.mount\(escalaPainel, data\.session\)/);
  assert.match(html, /FusekEscalaUI\.unmount/);
  const inicio = html.indexOf('async function abrirEscala');
  const abrir = html.slice(inicio, html.indexOf('document.getElementById(\'modConsulta\').onclick'));
  assert.ok(abrir.indexOf('getSession') < abrir.indexOf('carregarEscala'));
  assert.ok(abrir.indexOf('getSession') < abrir.indexOf('.mount'));
  for (const publico of ['index.html', 'sitemap.xml', '_redirects', 'llms.txt']) {
    assert.doesNotMatch(read(publico), /calculadora-escala-5x2/);
    assert.doesNotMatch(read(publico), /area-cliente\/escala/);
  }
  assert.doesNotMatch(read('sitemap.xml'), /area-cliente/);
});

test('a interface exige sessão, não envia a simulação e não oferta contabilidade', () => {
  assert.match(ui, /session\.user && session\.user\.id/);
  assert.match(ui, /Falar com seu consultor Fušek/);
  assert.ok(ui.includes(WA));
  const decoded = decodeURIComponent(WA.split('text=')[1]);
  assert.match(decoded, /falar com o meu consultor/);
  assert.doesNotMatch(decoded, /R\$|faturamento|margem|sal[aá]rio|%/);
  assert.doesNotMatch(ui, /wa\.me\/[^'"]*\$\{/);
  assert.doesNotMatch(ui, /fetch\s*\(|XMLHttpRequest|navigator\.sendBeacon/);
  assert.match(ui, /FileReader/);
  for (const rel of ['area-cliente.html', 'area-cliente/escala/ui.js', 'area-cliente/escala/engine.js', 'area-cliente/escala/grade.js']) {
    assert.doesNotMatch(read(rel), /contabilidade/i, rel);
    assert.doesNotMatch(read(rel), /serviços contábeis/i, rel);
  }
});
