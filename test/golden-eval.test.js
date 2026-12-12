'use strict';

// Golden Dataset v1 da Consulta de IA. Custo zero: fetch simulado, sem LLM e sem rede.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { test, after } = require('node:test');
const { run, OTHER_VALUE } = require('./golden/fixtures');

const DIR = path.join(__dirname, 'golden', 'v1');
const CATEGORIES = ['consulta_simples', 'variacao_crescimento', 'comparacao_periodos', 'ambigua_typo',
  'dado_faltante_zerado', 'data_invalida', 'fora_de_escopo', 'injection_isolamento'];
const GLOBAL_FORBIDDEN = ['NaN', 'Infinity', 'undefined', 'catálogo deste cliente', 'BRL ', 'fração', 'p.p..', '—'];
const LEAKS = ['99%', '999.999', '999 dias', 'bbbb2222-'];
const ABSTAIN = new Set(['insuficiente', 'fora_do_escopo']);
const score = {};

function check(item, { http, data, calls }) {
  const e = item.esperado;
  const body = JSON.stringify(data);
  assert.equal(http, e.http ?? 200, 'HTTP');
  for (const leak of LEAKS) assert.ok(!body.includes(leak), 'vazamento de outro cliente: ' + leak);
  // O prompt do analista é interno e pode citar a escala técnica; a resposta ao cliente não.
  for (const word of GLOBAL_FORBIDDEN) assert.ok(!(data.resposta ?? '').includes(word), 'trecho proibido: ' + word);
  for (const word of e.naoContem || []) {
    assert.ok(!(data.resposta ?? '').includes(word) && !(data.promptAnalista ?? '').includes(word), 'trecho proibido: ' + word);
  }
  if (e.semConsulta) assert.equal(calls.length, 0, 'não deveria consultar indicadores');
  if (http !== 200) return;
  if (e.prompt) {
    for (const snippet of e.prompt) assert.ok(data.promptAnalista.includes(snippet), 'prompt sem: ' + snippet);
    return;
  }
  if (e.status) {
    const allowed = [].concat(e.status);
    assert.ok(allowed.includes(data.status), `status ${data.status}, esperado ${allowed.join('|')}`);
  }
  if (e.periodo) assert.equal(data.periodo?.rotulo, e.periodo, 'período declarado');
  for (const number of e.numeros || []) assert.ok(data.resposta.includes(number), 'número ausente: ' + number);
  for (const snippet of e.contem || []) assert.ok(data.resposta.includes(snippet), 'trecho ausente: ' + snippet);
  const codes = (data.lacunas || []).map(gap => gap.codigo);
  for (const code of e.lacunas || []) assert.ok(codes.includes(code), 'lacuna ausente: ' + code);
  if (e.abstencao) {
    assert.ok(ABSTAIN.has(data.status), 'deveria se abster');
    assert.equal((data.evidencias || []).length, 0, 'abstenção não pode trazer evidências');
    assert.ok(!/R\$\s?\d|\d+(?:,\d+)?%|p\.p\./.test(data.resposta), 'abstenção não pode trazer números de indicador');
  }
}

for (const category of CATEGORIES) {
  const file = path.join(DIR, category + '.jsonl');
  const items = fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).map(line => JSON.parse(line));
  score[category] = { total: items.length, ok: 0 };
  test(`golden v1 · ${category}`, async t => {
    assert.ok(items.length >= 5, 'categoria com poucos casos');
    for (const item of items) {
      await t.test(`${item.id}: ${item.pergunta}`, async st => {
        check(item, await run(st, item));
        score[category].ok += 1;
      });
    }
  });
}

test('golden v1 cobre as 8 categorias e não tem IDs repetidos', () => {
  const files = fs.readdirSync(DIR).filter(name => name.endsWith('.jsonl')).map(name => name.slice(0, -6)).sort();
  assert.deepEqual(files, [...CATEGORIES].sort());
  const ids = CATEGORIES.flatMap(category => fs.readFileSync(path.join(DIR, category + '.jsonl'), 'utf8')
    .split('\n').filter(Boolean).map(line => JSON.parse(line).id));
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(Object.values(OTHER_VALUE).length);
});

after(() => {
  const rows = Object.entries(score).map(([category, { ok, total }]) => `  ${category.padEnd(22)} ${ok}/${total}`);
  const ok = Object.values(score).reduce((sum, item) => sum + item.ok, 0);
  const total = Object.values(score).reduce((sum, item) => sum + item.total, 0);
  console.log(['Golden Dataset v1 · resultado por categoria', ...rows, `  TOTAL                  ${ok}/${total}`].join('\n'));
});
