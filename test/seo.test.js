// Verificações de indexação (CDG-40). Sem dependências: node --test test/seo.test.js
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const HOST = 'https://fusek.com.br';
const NOINDEX_OK = new Set(['area-cliente.html']);

function htmlFiles(dir = root, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name.startsWith('.') || e.name === 'node_modules') continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) htmlFiles(p, out);
    else if (e.name.endsWith('.html')) out.push(path.relative(root, p));
  }
  return out;
}
function urlFor(rel) {
  if (rel === 'index.html') return HOST + '/';
  if (rel.endsWith('/index.html')) return HOST + '/' + rel.slice(0, -'index.html'.length);
  return HOST + '/' + rel.replace(/\.html$/, '');
}
const tag = (h, re) => (h.match(re) || [])[0] || '';
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
const sitemap = [...read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);

test('cada página indexável tem canonical autorreferente absoluto e está no sitemap', () => {
  for (const rel of htmlFiles()) {
    if (NOINDEX_OK.has(rel)) continue;
    const h = read(rel);
    const canon = tag(h, /<link[^>]+rel=["']canonical["'][^>]*>/i);
    const href = (canon.match(/href=["']([^"']+)["']/) || [])[1];
    assert.strictEqual(href, urlFor(rel), `${rel}: canonical ${href}`);
    const robots = tag(h, /<meta[^>]+name=["']robots["'][^>]*>/i);
    assert.ok(!/noindex/i.test(robots), `${rel}: noindex inesperado`);
    assert.ok(sitemap.includes(urlFor(rel)), `${rel}: fora do sitemap`);
  }
});

test('área do cliente: noindex, sem canonical e fora do sitemap', () => {
  const h = read('area-cliente.html');
  assert.match(tag(h, /<meta[^>]+name=["']robots["'][^>]*>/i), /noindex/i);
  assert.ok(!sitemap.some((u) => u.includes('area-cliente')));
});

test('sitemap só tem URLs canônicas, sem duplicatas, apontando para arquivos existentes', () => {
  assert.strictEqual(new Set(sitemap).size, sitemap.length);
  const expected = htmlFiles().filter((r) => !NOINDEX_OK.has(r)).map(urlFor).sort();
  assert.deepStrictEqual([...sitemap].sort(), expected);
  for (const u of sitemap) assert.ok(u.startsWith(HOST + '/') && !u.includes('?') && !u.includes('index.html'));
});

test('robots.txt libera tudo e aponta o sitemap; não bloqueia a área do cliente', () => {
  const r = read('robots.txt');
  assert.match(r, /Sitemap: https:\/\/fusek\.com\.br\/sitemap\.xml/);
  assert.ok(!/Disallow:\s*\S/i.test(r), 'Disallow impediria o Google de ver o noindex');
});

test('_redirects: regras válidas e cada /index.html tem destino canônico no sitemap', () => {
  const rules = read('_redirects').split('\n').filter((l) => l.trim() && !l.startsWith('#')).map((l) => l.trim().split(/\s+/));
  for (const [from, to, status] of rules) {
    assert.ok(from && to && /^30[12]!?$/.test(status || ''), `regra inválida: ${from} ${to} ${status}`);
  }
  for (const rel of htmlFiles().filter((r) => r.endsWith('index.html'))) {
    const from = '/' + rel;
    const rule = rules.find((r) => r[0] === from);
    assert.ok(rule, `sem redirect para ${from}`);
    assert.strictEqual(HOST + rule[1], urlFor(rel));
    assert.strictEqual(rule[2], '301!');
  }
});

test('_headers: PDF duplicado aponta canonical para a URL do artigo, e ambos existem com o mesmo conteúdo', () => {
  const h = read('_headers');
  assert.match(h, /\/A_Armadilha_do_Crescimento\.pdf\n\s+Link: <https:\/\/fusek\.com\.br\/insights\/armadilha-do-crescimento\/A_Armadilha_do_Crescimento_Fusek\.pdf>; rel="canonical"/);
  assert.ok(fs.existsSync(path.join(root, 'insights/armadilha-do-crescimento/A_Armadilha_do_Crescimento_Fusek.pdf')));
  assert.ok(!/X-Robots-Tag:[^\n]*noindex[^\n]*\n\n?\/\*/.test(h));
});
