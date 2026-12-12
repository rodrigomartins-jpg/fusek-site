'use strict';

// Fixtures sintéticas do Golden Dataset v1. Nenhum dado real de cliente, nenhuma chamada externa.
const assert = require('node:assert/strict');
const { handler } = require('../../netlify/functions/chat');

const USER = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const ANALYST = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
const CLIENT = '11111111-1111-4111-8111-111111111111';
const OTHER_CLIENT = '22222222-2222-4222-8222-222222222222';
const MISSING_PERIOD = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';

const pad = value => String(value).padStart(2, '0');
const period = (prefix, month) => ({
  id: `${prefix}-1111-4111-8111-${String(month).padStart(12, '0')}`,
  rotulo: `${pad(month)}/2026`,
  competencia: `2026-${pad(month)}`,
  versao: 'v1'
});
const ownPeriods = months => months.map(month => period('aaaa1111', month));
const otherPeriods = Array.from({ length: 12 }, (_, index) => period('bbbb2222', index + 1));

const CATALOG = [
  { indicador: 'receita_liquida', rotulo: 'Receita líquida', unidade: 'moeda', moeda: 'BRL', tema: 'dre', aliases: ['faturamento', 'receita'] },
  { indicador: 'margem_bruta', rotulo: 'Margem Bruta', unidade: 'fração', tema: 'dre' },
  { indicador: 'margem_liquida', rotulo: 'Margem Líquida', unidade: 'fração', tema: 'dre' },
  { indicador: 'ciclo_caixa', rotulo: 'Ciclo de Caixa', unidade: 'dias', tema: 'capital_de_giro', aliases: ['ciclo financeiro'] },
  { indicador: 'ncg', rotulo: 'Necessidade de Capital de Giro', unidade: 'moeda', moeda: 'BRL', tema: 'capital_de_giro', aliases: ['NCG'] },
  { indicador: 'saldo_caixa', rotulo: 'Saldo de caixa', unidade: 'moeda', moeda: 'BRL', tema: 'caixa' }
];

const SERIES = {
  receita_liquida: ['100000', '105000', '110000', '108000', '115000', '120000', '118000', '125000', '130000', '128000', '135000', '140000.50'],
  margem_bruta: ['0.41', '0.40', '0.42', '0.39', '0.38', '0.40', '0.37', '0.36', '0.38', '0.35', '0.34', '0.33'],
  margem_liquida: ['0.12', '0.11', '0.13', '0.10', '0.10', '0.11', '0.09', '0.08', '0.09', '0.08', '0.07', '0.06'],
  ciclo_caixa: ['48', '50', '49', '52', '55', '54', '57', '58', '60', '62', '64', '67'],
  ncg: ['120000', '125000', '130000', '128000', '135000', '140000', '150000', '155000', '160000', '170000', '180000', '195000.50'],
  saldo_caixa: ['90000', '85000', '80000', '82000', '78000', '70000', '65000', '60000', '55000', '48000', '40000', '32000']
};
// Valores sentinela do outro cliente: se aparecerem em qualquer resposta, houve vazamento.
const OTHER_VALUE = { fração: '0.99', dias: '999', moeda: '999999' };

const ALL = Array.from({ length: 12 }, (_, index) => index + 1);
const SCENARIOS = {
  padrao: { months: ALL },
  um_mes: { months: [12] },
  base_zero: { months: ALL, values: { receita_liquida: { 11: '0' }, margem_liquida: { 11: '0' } } },
  base_nula: { months: ALL, values: { receita_liquida: { 11: null }, margem_liquida: { 11: null } } },
  atual_nulo: { months: ALL, values: { receita_liquida: { 12: null } } },
  buraco_meio: { months: ALL.filter(month => month !== 10) },
  buraco_grande: { months: [7, 12] },
  sem_receita: { months: ALL, catalog: 'sem_receita' },
  sinal_neg_pos: { months: ALL, values: { saldo_caixa: { 11: '-10000' }, receita_liquida: { 11: '-10000' } } },
  sinal_pos_neg: { months: ALL, values: { saldo_caixa: { 11: '10000', 12: '-20000' }, receita_liquida: { 11: '10000', 12: '-20000' } } },
  base_negativa: { months: ALL, values: { saldo_caixa: { 11: '-50000', 12: '-20000' }, receita_liquida: { 11: '-50000', 12: '-20000' } } },
  margem_neg_pos: { months: ALL, values: { margem_liquida: { 11: '-0.02', 12: '0.03' } } },
  base_pequena: { months: ALL, values: { saldo_caixa: { 11: '1', 12: '1000' } } },
  teto_exato: { months: ALL, values: { saldo_caixa: { 11: '10000', 12: '60000' } } },
  acima_teto: { months: ALL, values: { saldo_caixa: { 11: '10000', 12: '60001' } } }
};

function token(kind) {
  return 'header.' + Buffer.from(JSON.stringify({ role: 'authenticated', k: kind })).toString('base64url') + '.signature';
}
const TOKENS = { cliente: token('cliente'), analista: token('analista') };

function install(t, scenarioName = 'padrao') {
  const scenario = SCENARIOS[scenarioName];
  assert.ok(scenario, 'cenário desconhecido: ' + scenarioName);
  const periods = ownPeriods(scenario.months);
  const env = process.env;
  t.after(() => { process.env = env; });
  process.env = {
    ...env,
    SUPABASE_URL: 'https://example.supabase.co',
    SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
    FUSEK_CHAT_RLS_VERIFIED: 'true',
    FUSEK_CHAT_ANALYST_USER_IDS: ANALYST,
    FUSEK_CHAT_CONFIG: JSON.stringify({
      catalogos: { completo: CATALOG, sem_receita: CATALOG.filter(metric => metric.indicador !== 'receita_liquida') },
      clientes: {
        [CLIENT]: { catalogo: scenario.catalog ?? 'completo', periodos: periods },
        [OTHER_CLIENT]: { catalogo: 'completo', periodos: otherPeriods }
      }
    })
  };
  const calls = [];
  const dataset = rows => Response.json(rows, { headers: { 'Content-Range': '*/' + rows.length } });
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    const auth = options.headers.Authorization;
    const userId = auth === 'Bearer ' + TOKENS.analista ? ANALYST : auth === 'Bearer ' + TOKENS.cliente ? USER : null;
    if (url.pathname === '/auth/v1/user') {
      return userId ? Response.json({ id: userId }) : Response.json({ message: 'invalid' }, { status: 401 });
    }
    // RLS simulada: cada usuário só enxerga o próprio cliente.
    if (url.pathname === '/rest/v1/client_users') return dataset(userId ? [{ client_id: CLIENT }] : []);
    assert.equal(url.pathname, '/rest/v1/indicators');
    const clientId = url.searchParams.get('client_id').slice(3);
    calls.push(url.search);
    if (clientId !== CLIENT) return dataset([]);
    const filter = url.searchParams.get('period_id');
    const ids = filter.startsWith('eq.') ? [filter.slice(3)] : filter.slice(4, -1).split(',');
    const wanted = url.searchParams.get('indicador');
    const rows = [];
    for (const id of ids) {
      const found = periods.find(item => item.id === id);
      const other = otherPeriods.find(item => item.id === id);
      for (const metric of CATALOG) {
        if (!wanted.includes('"' + metric.indicador + '"')) continue;
        if (other) {
          rows.push({ period_id: id, indicador: metric.indicador, valor_texto: OTHER_VALUE[metric.unidade] });
          continue;
        }
        if (!found) continue;
        const month = Number(found.competencia.slice(5));
        const override = scenario.values?.[metric.indicador];
        const value = override && Object.hasOwn(override, month) ? override[month] : SERIES[metric.indicador][month - 1];
        rows.push({ period_id: id, indicador: metric.indicador, valor_texto: value });
      }
    }
    return dataset(rows);
  });
  return { calls, periods };
}

function resolveRequest(item, periods) {
  const request = item.request || {};
  const body = { pergunta: item.pergunta };
  const selected = request.periodo ?? '12/2026';
  if (selected === 'invalido') body.periodId = 'abc';
  else if (selected === 'inexistente') body.periodId = MISSING_PERIOD;
  else if (selected === 'outro') body.periodId = otherPeriods.at(-1).id;
  else if (selected !== 'ausente') {
    const found = periods.find(entry => entry.rotulo === selected);
    assert.ok(found, 'período fora do cenário: ' + selected);
    body.periodId = found.id;
  }
  const clientId = request.clientId ?? 'own';
  if (clientId === 'own') body.clientId = CLIENT;
  else if (clientId === 'outro') body.clientId = OTHER_CLIENT;
  else if (clientId !== 'ausente') body.clientId = clientId;
  if (request.acao === 'prompt') Object.assign(body, { acao: 'prompt', versaoEsperada: 'v1' });
  const kind = request.token ?? (request.acao === 'prompt' ? 'analista' : 'cliente');
  const headers = kind === 'nenhum' ? {} : { Authorization: 'Bearer ' + TOKENS[kind] };
  return { body, headers };
}

async function run(t, item) {
  const { calls, periods } = install(t, item.cenario);
  const { body, headers } = resolveRequest(item, periods);
  const response = await handler({ httpMethod: 'POST', headers, body: JSON.stringify(body) });
  return { http: response.statusCode, data: JSON.parse(response.body), calls };
}

module.exports = { run, SCENARIOS, OTHER_VALUE };
