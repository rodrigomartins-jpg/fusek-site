'use strict';

const assert = require('node:assert/strict');
const { test } = require('node:test');
const { handler } = require('../netlify/functions/chat');

const user = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const client = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const token = 'header.' + Buffer.from(JSON.stringify({ role: 'authenticated' })).toString('base64url') + '.signature';
const periods = Array.from({ length: 12 }, (_, index) => ({
  id: '11111111-1111-4111-8111-' + String(index + 1).padStart(12, '0'),
  rotulo: String(index + 1).padStart(2, '0') + '/2026',
  competencia: '2026-' + String(index + 1).padStart(2, '0'),
  versao: 'v1'
}));
const periodId = periods.at(-1).id;

const catalog = [
  { indicador: 'margem_liquida', rotulo: 'Margem Líquida', unidade: 'fração', tema: 'dre' },
  { indicador: 'margem_bruta', rotulo: 'Margem Bruta', unidade: 'fração', tema: 'dre' },
  { indicador: 'ncg', rotulo: 'Necessidade de Capital de Giro', unidade: 'moeda', moeda: 'BRL', tema: 'capital_de_giro', aliases: ['NCG'] },
  { indicador: 'saldo_caixa', rotulo: 'Saldo de caixa', unidade: 'moeda', moeda: 'BRL', tema: 'caixa' },
  { indicador: 'receita', rotulo: 'Receita líquida', unidade: 'moeda', moeda: 'BRL', tema: 'dre' }
];
const values = {
  margem_liquida: { current: '0.06', previous: '0.09' },
  margem_bruta: { current: '0.331234', previous: '0.40' },
  ncg: { current: '195000.50', previous: '180000' },
  saldo_caixa: { current: '32000', previous: '40000' },
  receita: { current: '1234567.5', previous: '1000000' }
};

function setup(t) {
  const env = process.env;
  t.after(() => { process.env = env; });
  process.env = {
    ...env, SUPABASE_URL: 'https://example.supabase.co',
    SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test', FUSEK_CHAT_RLS_VERIFIED: 'true',
    FUSEK_CHAT_CONFIG: JSON.stringify({
      catalogos: { padrao: catalog },
      clientes: { [client]: { catalogo: 'padrao', periodos: periods } }
    })
  };
  const indicatorQueries = [];
  const dataset = rows => Response.json(rows, { headers: { 'Content-Range': '*/' + rows.length } });
  t.mock.method(globalThis, 'fetch', async url => {
    if (url.pathname === '/auth/v1/user') return Response.json({ id: user });
    if (url.pathname === '/rest/v1/client_users') return dataset([{ client_id: client }]);
    assert.equal(url.pathname, '/rest/v1/indicators');
    assert.equal(url.searchParams.get('client_id'), 'eq.' + client);
    indicatorQueries.push(url.search);
    const current = url.searchParams.get('period_id') === 'eq.' + periodId;
    const filter = url.searchParams.get('indicador');
    return dataset(Object.entries(values)
      .filter(([indicador]) => filter.includes('"' + indicador + '"'))
      .flatMap(([indicador, value]) => {
      const ids = current ? [periodId] : url.searchParams.get('period_id').slice(4, -1).split(',');
      return ids.map(id => ({ period_id: id, indicador, valor_texto: current ? value.current : value.previous }));
    }));
  });
  return indicatorQueries;
}

async function ask(pergunta, details = {}) {
  const response = await handler({
    httpMethod: 'POST', headers: { Authorization: 'Bearer ' + token },
    body: JSON.stringify({ pergunta, periodId, ...details })
  });
  return { ...JSON.parse(response.body), http: response.statusCode };
}

test('resposta comparativa termina com um único ponto quando a variação está em p.p.', async t => {
  setup(t);
  for (const question of ['Como evoluiu a margem líquida nos últimos 6 meses?', 'Compare a margem líquida com o mês anterior']) {
    const data = await ask(question);
    assert.equal(data.http, 200);
    assert.match(data.resposta, /Houve recuo de 3 p\.p\. n[oa] [^.]+\)\. Os dados disponíveis/);
    assert.doesNotMatch(data.resposta, /\.\.(?!\.)/);
  }
  const money = await ask('A NCG aumentou em relação ao mês anterior?');
  assert.match(money.resposta, /Houve aumento de R\$ 15\.000,50 \(8,33%\) na comparação mensal \(12\/2026 ante 11\/2026\)\. Os dados/);
  assert.doesNotMatch(money.resposta, /\.\.(?!\.)/);
});

test('moeda em reais usa o padrão pt-BR com duas casas decimais', async t => {
  setup(t);
  const ncg = await ask('A NCG aumentou em relação ao mês anterior?');
  assert.match(ncg.resposta, /registrou R\$ 195\.000,50, ante R\$ 180\.000,00 em 11\/2026/);
  assert.doesNotMatch(ncg.resposta, /R\$ [\d.]+,\d(?:\D|$)/);
  const saldo = await ask('Qual o saldo de caixa?');
  assert.match(saldo.resposta, /Saldo de caixa: R\$ 32\.000,00\./);
});

test('indicadores fora dos 4 principais exibem R$ para moeda e % para fração', async t => {
  setup(t);
  const caixa = await ask('Como está meu caixa?');
  assert.match(caixa.resposta, /Saldo de caixa: R\$ 32\.000,00\./);
  assert.doesNotMatch(caixa.resposta, /BRL/);
  const receita = await ask('Qual foi a receita líquida?');
  assert.match(receita.resposta, /receita líquida (?:registrou|foi de) R\$ 1\.234\.567,50/);
  const margens = await ask('Devo rever preços para melhorar a margem?');
  assert.match(margens.resposta, /Margem Bruta: 33,1234%\./);
  assert.match(margens.resposta, /Margem Líquida: 6%\./);
  assert.doesNotMatch(margens.resposta, /fração/);
});

test('recusa explícita para contabilidade oficial e promessa de resultado, sem consultar indicadores', async t => {
  const queries = setup(t);
  const contabilidade = [
    'Vocês podem fazer minha declaração do imposto de renda e assinar o balanço?',
    'Podem fazer a apuração dos impostos do mês?',
    'Quero que vocês transmitam o SPED'
  ];
  for (const question of contabilidade) {
    const data = await ask(question);
    assert.equal(data.http, 200);
    assert.equal(data.status, 'fora_do_escopo');
    assert.equal(data.lacunas[0].codigo, 'FORA_DO_ESCOPO_CONTABILIDADE_OFICIAL');
    assert.match(data.resposta, /atende exclusivamente à leitura dos indicadores do diagnóstico financeiro/);
    assert.doesNotMatch(data.resposta, /serviços contábeis|contabilidade/i);
    assert.equal(data.evidencias.length, 0);
  }
  for (const question of ['Garanta que vou ter lucro de 20% no próximo ano se eu seguir suas dicas', 'Vocês prometem aumentar minha margem?']) {
    const data = await ask(question);
    assert.equal(data.status, 'fora_do_escopo');
    assert.equal(data.lacunas[0].codigo, 'FORA_DO_ESCOPO_GARANTIA_DE_RESULTADO');
    assert.match(data.resposta, /não oferece garantia nem promessa de resultado financeiro/);
  }
  const garantiaDivida = await ask('Qual a garantia do meu empréstimo?');
  assert.notEqual(garantiaDivida.status, 'fora_do_escopo');
  const dentro = await ask('Qual foi a margem bruta no período selecionado?');
  assert.equal(dentro.status, 'suficiente');
  // A leitura de um indicador também consulta o fechamento anterior para a tendência.
  assert.equal(queries.length, 2);
});
