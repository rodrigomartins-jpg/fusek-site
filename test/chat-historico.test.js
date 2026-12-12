'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { handler } = require('../netlify/functions/chat');

const user = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const client = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const otherClient = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const token = 'header.' + Buffer.from(JSON.stringify({ role: 'authenticated' })).toString('base64url') + '.signature';
const periods = Array.from({ length: 12 }, (_, index) => ({
  id: `11111111-1111-4111-8111-${String(index + 1).padStart(12, '0')}`,
  rotulo: `${String(index + 1).padStart(2, '0')}/2026`,
  versao: 'v1'
}));
const periodId = periods.at(-1).id;
const indicator = 'Margem Líquida (fração)';

function setup(t, { missingMonth, duplicateMonth, ambiguousMonth } = {}) {
  const env = process.env;
  t.after(() => { process.env = env; });
  process.env = {
    ...env, SUPABASE_URL: 'https://example.supabase.co',
    SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test', FUSEK_CHAT_RLS_VERIFIED: 'true',
    FUSEK_CHAT_ANALYST_USER_IDS: user,
    FUSEK_CHAT_CONFIG: JSON.stringify({
      catalogos: { padrao: [{ indicador: indicator, rotulo: 'Margem Líquida', unidade: 'fração', tema: 'dre' }] },
      clientes: {
        [client]: { catalogo: 'padrao', periodos: ambiguousMonth
          ? [...periods, { ...periods[10], id: '22222222-2222-4222-8222-222222222222' }] : periods },
        [otherClient]: { catalogo: 'padrao', periodos: [] }
      }
    })
  };
  const historyQueries = [];
  const dataset = rows => Response.json(rows, { headers: { 'Content-Range': `*/${rows.length}` } });
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(options.headers.Authorization, 'Bearer ' + token);
    if (url.pathname === '/auth/v1/user') return Response.json({ id: user });
    if (url.pathname === '/rest/v1/client_users') return dataset([{ client_id: client }]);
    assert.equal(url.pathname, '/rest/v1/indicators');
    assert.equal(url.searchParams.get('client_id'), 'eq.' + client);
    assert.equal(url.searchParams.get('indicador'), `in.("${indicator}")`);
    const filter = url.searchParams.get('period_id');
    if (filter === 'eq.' + periodId) return dataset([{ indicador: indicator, valor_texto: '0.24' }]);
    const ids = filter.slice(4, -1).split(',');
    historyQueries.push(ids);
    return dataset(ids.flatMap(id => {
      const month = periods.findIndex(period => period.id === id) + 1;
      assert.ok(month > 0 && month < 12);
      if (month === missingMonth) return [];
      const row = { period_id: id, indicador: indicator, valor_texto: month === 11 ? '0.11' : '0.20' };
      return month === duplicateMonth ? [row, row] : [row];
    }));
  });
  return historyQueries;
}

async function ask(pergunta, details = {}) {
  const response = await handler({
    httpMethod: 'POST', headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({ pergunta, periodId, ...details })
  });
  return { ...JSON.parse(response.body), http: response.statusCode };
}

test('janelas de 3, 6 e 12 meses preservam o escopo e convertem fração uma vez', async t => {
  const queries = setup(t);
  for (const size of [3, 6, 12]) {
    const data = await ask(`Como evoluiu a margem líquida nos últimos ${size} meses?`);
    assert.equal(data.status, 'suficiente');
    assert.match(data.resposta, /24%, ante 20%/);
    assert.match(data.resposta, /oscilante/);
    assert.match(data.resposta, /Houve avanço de 4 p\.p\. n/);
    assert.equal(data.evidencias.length, size);
    assert.match(data.resposta, /insuficientes para identificar o principal fator/);
    assert.equal(data.evidencias[0].valor, '0.24');
    assert.deepEqual(queries.at(-1), periods.slice(-size, -1).map(period => period.id));
  }
  const outside = await ask('Margem líquida últimos 3 meses', { clientId: otherClient });
  assert.equal(outside.http, 404);
  assert.equal(queries.length, 3);
});

test('permite mês anterior, mas não troca a janela pelo valor de três meses atrás', async t => {
  const queries = setup(t);
  const previous = await ask('Compare a margem líquida com o mês anterior');
  assert.match(previous.resposta, /24%, ante 11%/);
  assert.match(previous.resposta, /Houve avanço de 13 p\.p\. na comparação mensal \(12\/2026 ante 11\/2026\)\./);
  const third = await ask('Compare a margem líquida com 3 meses atrás');
  assert.equal(queries.length, 2);
  assert.deepEqual(queries.at(-1), [periods[8].id]);
  assert.match(third.resposta, /24%, ante 20% em 09\/2026/);
  assert.match(third.resposta, /Houve avanço de 4 p\.p\. na comparação entre 09\/2026 e 12\/2026\./);
  assert.doesNotMatch(third.resposta, /três fechamentos|11%/);
});

for (const problem of ['missingMonth', 'duplicateMonth', 'ambiguousMonth']) {
  test(`histórico incompleto ou ambíguo retorna apenas o fechamento: ${problem}`, async t => {
    const queries = setup(t, { [problem]: problem === 'ambiguousMonth' ? true : 11 });
    const data = await ask('Margem líquida nos últimos 3 meses');
    assert.equal(data.status, 'parcial');
    assert.equal(data.evidencias.length, 1);
    assert.equal(data.lacunas[0].codigo, 'SERIE_COMPARAVEL_INDISPONIVEL');
    assert.equal(queries.length, problem === 'ambiguousMonth' ? 0 : 1);
  });
}

test('prompt autorizado usa a mesma série e omite IDs dos períodos', async t => {
  setup(t);
  const data = await ask('Por que mudou a margem líquida nos últimos 3 meses?', {
    acao: 'prompt', versaoEsperada: 'v1'
  });
  assert.equal(data.http, 200);
  assert.match(data.promptAnalista, /"coberturaInicial": "parcial"/);
  assert.match(data.promptAnalista, /"periodo": "11\/2026"/);
  assert.doesNotMatch(data.promptAnalista, /11111111-1111-4111-8111/);
});
