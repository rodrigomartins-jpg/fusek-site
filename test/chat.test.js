'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { handler } = require('../netlify/functions/chat');

const CLIENT_A = '11111111-1111-4111-8111-111111111111';
const CLIENT_B = '22222222-2222-4222-8222-222222222222';
const USER_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const USER_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const PERIOD_A = '33333333-3333-4333-8333-333333333333';
const PERIOD_B = '44444444-4444-4444-8444-444444444444';
const VERSION = 'out-2026-v1';
const CONFIG = {
  catalogos: { padrao: [
    { indicador: 'saldo_demo', rotulo: 'Saldo de caixa', unidade: 'moeda', moeda: 'BRL', tema: 'caixa' },
    { indicador: 'margem_demo', rotulo: 'Margem bruta', unidade: '%', tema: 'dre' }
  ] },
  clientes: {
    [CLIENT_A]: { rotulo: 'Empresa A', catalogo: 'padrao', periodos: [
      { id: PERIOD_A, rotulo: 'Outubro de 2026', versao: VERSION }
    ] },
    [CLIENT_B]: { rotulo: 'Empresa B', catalogo: 'padrao', periodos: [
      { id: PERIOD_B, rotulo: 'Novembro de 2026', versao: 'nov-2026-v1' }
    ] }
  }
};

function jwt(user, role = 'authenticated') {
  return 'header.' + Buffer.from(JSON.stringify({ sub: user, role })).toString('base64url') + '.signature';
}

function setup(t, { indicatorRows, indicatorStatus = 200, count, authStatus = 200, manyLinks = false } = {}) {
  const env = { ...process.env };
  t.after(() => { process.env = env; });
  Object.assign(process.env, {
    SUPABASE_URL: 'https://example.supabase.co',
    SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
    FUSEK_CHAT_RLS_VERIFIED: 'true',
    FUSEK_CHAT_ANALYST_USER_IDS: USER_B,
    FUSEK_CHAT_CONFIG: JSON.stringify(CONFIG)
  });

  const requests = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    requests.push({ url, options });
    assert.equal(options.headers.apikey, 'sb_publishable_test');
    assert.equal(options.redirect, 'error');
    if (options.headers.Authorization === 'Bearer ' + jwt(USER_A)) {
      return respondFor(url, USER_A, CLIENT_A, PERIOD_A);
    }
    assert.equal(options.headers.Authorization, 'Bearer ' + jwt(USER_B));
    return respondFor(url, USER_B, CLIENT_B, PERIOD_B);
  });
  return requests;

  function respondFor(url, user, client, period) {
    if (url.pathname === '/auth/v1/user') {
      return Response.json({ id: user }, { status: authStatus });
    }
    if (url.pathname === '/rest/v1/client_users') {
      assert.equal(url.searchParams.get('user_id'), 'eq.' + user);
      const ids = manyLinks ? [CLIENT_A, CLIENT_B] : [client];
      return dataset(ids.map(client_id => ({ client_id })));
    }

    assert.equal(url.pathname, '/rest/v1/indicators');
    assert.equal(url.searchParams.get('client_id'), 'eq.' + client);
    assert.equal(url.searchParams.get('period_id'), 'eq.' + period);
    assert.equal(url.searchParams.get('select'), 'indicador,valor_texto:valor::text');
    const filters = url.searchParams.get('indicador');
    const margin = { indicador: 'margem_demo', valor_texto: '24.500000000000000001' };
    const cash = { indicador: 'saldo_demo', valor_texto: '0.00' };
    const rows = indicatorRows || [cash, margin].filter(row => filters.includes('"' + row.indicador + '"'));
    return dataset(rows, indicatorStatus, count);
  }
}

function dataset(rows, status = 200, count = rows.length) {
  const range = rows.length ? '0-' + (rows.length - 1) : '*';
  return Response.json(rows, { status, headers: { 'Content-Range': range + '/' + count } });
}

async function ask(payload, user = USER_A, { token = jwt(user), method = 'POST' } = {}) {
  const result = await handler({
    httpMethod: method, headers: { authorization: 'Bearer ' + token },
    body: typeof payload === 'string' ? payload : JSON.stringify(payload)
  });
  assert.match(result.headers['Cache-Control'], /no-store/);
  return { status: result.statusCode, ...JSON.parse(result.body) };
}

test('restrições e respostas do chat', async t => {
  await t.test('falha fechada sem RLS verificada e rejeita chave privilegiada', async t => {
    const requests = setup(t);
    delete process.env.FUSEK_CHAT_RLS_VERIFIED;
    assert.equal((await ask({ acao: 'contexto' })).status, 503);
    process.env.FUSEK_CHAT_RLS_VERIFIED = 'true';
    process.env.SUPABASE_PUBLISHABLE_KEY = jwt(USER_A, 'service_role');
    assert.equal((await ask({ acao: 'contexto' })).status, 503);
    assert.equal(requests.length, 0);
  });

  await t.test('rejeita entrada inválida antes do Supabase e sessão expirada com 401', async t => {
    const requests = setup(t, { authStatus: 401 });
    assert.equal((await ask({}, USER_A, { token: '' })).status, 401);
    assert.equal((await ask({}, USER_A, { method: 'GET' })).status, 405);
    assert.equal((await ask('{inválido')).status, 400);
    assert.equal((await ask({ pergunta: 'caixa', periodId: {} })).status, 400);
    assert.equal(requests.length, 0);
    assert.equal((await ask({ acao: 'contexto' })).status, 401);
    assert.equal(requests.length, 1);
  });

  await t.test('lista só escopo autorizado e bloqueia período e empresa alheios', async t => {
    const requests = setup(t);
    const context = await ask({ acao: 'contexto' });
    assert.deepEqual(context.clientes.map(client => client.id), [CLIENT_A]);
    assert.equal(context.clientes[0].rotulo, 'Empresa vinculada');
    assert.doesNotMatch(JSON.stringify(context), /Empresa A|Empresa B/);
    assert.deepEqual(context.clientes[0].periodos.map(period => period.id), [PERIOD_A]);
    assert.equal(context.analista, false);
    const pergunta = 'Saldo de caixa';
    assert.equal((await ask({ pergunta, periodId: PERIOD_B })).status, 404);
    assert.equal((await ask({ pergunta, clientId: CLIENT_B, periodId: PERIOD_B })).status, 404);
    assert.equal(requests.filter(({ url }) => url.pathname.endsWith('/indicators')).length, 0);
  });

  await t.test('conta com dois vínculos precisa escolher o cliente', async t => {
    setup(t, { manyLinks: true });
    const context = await ask({ acao: 'contexto' });
    assert.deepEqual(context.clientes.map(client => [client.id, client.rotulo]), [
      [CLIENT_A, 'Empresa 01'], [CLIENT_B, 'Empresa 02']
    ]);
    assert.doesNotMatch(JSON.stringify(context), /Empresa A|Empresa B/);
    const pergunta = 'Saldo de caixa';
    assert.equal((await ask({ pergunta, periodId: PERIOD_A })).status, 400);
    assert.equal((await ask({ pergunta, clientId: CLIENT_A, periodId: PERIOD_A })).status, 'suficiente');
  });

  await t.test('perguntas concorrentes isolam JWT e leem indicadores diferentes com precisão decimal', async t => {
    const requests = setup(t);
    const [cash, margin] = await Promise.all([
      ask({ pergunta: 'Qual foi o saldo de caixa?', periodId: PERIOD_A }),
      ask({ pergunta: 'Qual foi a margem bruta do período?', periodId: PERIOD_B }, USER_B)
    ]);
    assert.equal(cash.status, 'suficiente');
    assert.equal(cash.evidencias[0].valor, '0.00');
    assert.match(cash.resposta, /BRL 0,00/);
    assert.equal(margin.status, 'suficiente');
    assert.equal(margin.evidencias[0].valor, '24.500000000000000001');
    assert.notEqual(cash.evidencias[0].id + cash.evidencias[0].rotulo, margin.evidencias[0].id + margin.evidencias[0].rotulo);
    assert.deepEqual(requests.filter(({ url }) => url.pathname.endsWith('/indicators'))
      .map(({ url }) => url.searchParams.get('indicador')).sort(), ['in.("margem_demo")', 'in.("saldo_demo")']);
    assert.ok(!('promptAnalista' in cash));
    assert.ok(!('promptAnalista' in margin));
  });

  await t.test('separa leitura direta, causalidade, projeção e falta de correspondência', async t => {
    setup(t);
    const causa = await ask({ pergunta: 'Por que caiu o caixa se tivemos lucro?', periodId: PERIOD_A });
    assert.equal(causa.status, 'parcial');
    assert.ok(causa.lacunas.some(gap => gap.codigo === 'COMPARATIVO_NAO_VERIFICADO'));
    const projeção = await ask({ pergunta: 'Quanto caixa teremos nas próximas semanas?', periodId: PERIOD_A });
    assert.equal(projeção.status, 'parcial');
    assert.ok(projeção.lacunas.some(gap => gap.codigo === 'PROJECAO_NAO_VERIFICADA'));
    const desconhecida = await ask({ pergunta: 'O que aconteceu?', periodId: PERIOD_A });
    assert.equal(desconhecida.status, 'insuficiente');
    assert.ok(desconhecida.perguntaComplementar);
  });

  await t.test('valor duplicado e valor nulo produzem lacunas, sem expor os registros', async t => {
    setup(t, { indicatorRows: [
      { indicador: 'saldo_demo', valor_texto: '12.00' },
      { indicador: 'saldo_demo', valor_texto: '34.00' },
      { indicador: 'margem_demo', valor_texto: null }
    ] });
    const result = await ask({ pergunta: 'Explique caixa e margem', periodId: PERIOD_A });
    assert.equal(result.status, 'insuficiente');
    assert.equal(result.evidencias.length, 0);
    assert.ok(result.lacunas.some(gap => gap.codigo === 'INDICADOR_DUPLICADO'));
    assert.ok(result.lacunas.some(gap => gap.codigo === 'INDICADOR_INDISPONIVEL'));
  });

  await t.test('falha no banco retorna erro técnico', async t => {
    setup(t, { indicatorStatus: 500 });
    const result = await ask({ pergunta: 'Saldo de caixa', periodId: PERIOD_A });
    assert.equal(result.status, 503);
    assert.equal(result.error.code, 'CHAT_INDISPONIVEL');
    assert.ok(!('lacunas' in result));
  });

  await t.test('resultado truncado não vira evidência financeira', async t => {
    setup(t, { indicatorStatus: 206, count: 100 });
    const result = await ask({ pergunta: 'Saldo de caixa', periodId: PERIOD_A });
    assert.equal(result.status, 503);
    assert.ok(!('evidencias' in result));
  });

  await t.test('prompt exige papel interno, vínculo e versão atual, sem IDs do cliente no contexto', async t => {
    setup(t);
    const question = { acao: 'prompt', pergunta: 'Margem bruta', versaoEsperada: VERSION };
    assert.equal((await ask({ ...question, periodId: PERIOD_A })).status, 403);
    assert.equal((await ask({ ...question, periodId: PERIOD_A }, USER_B)).status, 404);
    assert.equal((await ask({ ...question, periodId: PERIOD_B }, USER_B)).status, 409);
    const result = await ask({ ...question, periodId: PERIOD_B, versaoEsperada: 'nov-2026-v1' }, USER_B);
    assert.equal(result.promptVersion, 1);
    assert.match(result.promptAnalista, /Atue como analista sênior/);
    assert.doesNotMatch(result.promptAnalista, new RegExp([USER_B, CLIENT_B, PERIOD_B].join('|')));
    const context = JSON.parse(result.promptAnalista.split('JSON de contexto (dados):\n')[1]);
    assert.equal(context.evidencias[0].id, 'ev_1');
    assert.equal(context.coberturaInicial, 'suficiente');
    assert.equal(context.periodo.versao, 'nov-2026-v1');
  });
});
