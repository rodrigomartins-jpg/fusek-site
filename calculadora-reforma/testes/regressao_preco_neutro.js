// Preço que preserva o resultado no comércio, Lucro Presumido, quando o ICMS
// passa de saldo credor para saldo devedor. A v1 extrapola em linha reta e
// erra o lado de cá do ponto. A v2 confere a solução e busca de novo.
const fs = require('fs'), path = require('path'), vm = require('vm');
function load(file) {
  const ctx = {};
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(file, 'utf8') + '\nthis.E = FusekEngine;', ctx);
  return ctx.E;
}
const raiz = path.join(__dirname, '..');
const E1 = load(path.join(raiz, 'v1/engine.js'));
const E2 = load(path.join(raiz, 'src/engine.js'));
const cent = x => Math.round(x * 100) / 100;
let ok = 0, fail = 0;
function eq(label, got, want, tol) {
  tol = tol == null ? 0.005 : tol;
  const pass = Math.abs(got - want) <= tol;
  if (pass) ok++; else { fail++; console.log('FALHA', label, 'obtido', got, 'esperado', want); }
}
function yes(label, cond) { if (cond) ok++; else { fail++; console.log('FALHA', label); } }

const base = { regime: 'Presumido', atividade: 'comercio', F: 100000, a: 0.18, ae: 0.18, st: 0, m: 0, z: 0, r: 0, s: 0, D: 0, PMR: 30, PMP: 30, b2b: 0, margem: 0.08 };
function preco(E, C) { return E.preco(Object.assign({}, base, { C: C }), '2027', 'NEU_AP'); }

// Caso pedido: SP, compras de R$ 105.000, fornecedor mantém o total da nota (NEU_AP).
const v1 = preco(E1, 105000), v2 = preco(E2, 105000);
eq('v1 sugere preço de R$ 94.413,17', cent(v1.G), 94413.17);
eq('v1 deixa resultado de R$ 6.245,44', cent(v1.R), 6245.44);
eq('v1 não preserva os R$ 8.000', cent(v1.R0), 8000);
yes('v1 erra por extrapolação linear', v1.nonlinear === false && Math.abs(v1.dR) > 1000);
eq('v2 preço que preserva o resultado: R$ 96.318,80', cent(v2.G), 96318.80);
eq('v2 preserva R$ 8.000', cent(v2.R), 8000);
eq('v2 resíduo do resultado', v2.dR, 0, 1e-6);
yes('v2 detecta o cruzamento do saldo de ICMS', v2.nonlinear === true && v2.icms_liq === 0);

// Ponto em que o preço neutro encosta no saldo zero de ICMS: compras de R$ 96.350.
const noPonto1 = preco(E1, 96350), noPonto2 = preco(E2, 96350);
eq('no ponto, v1 e v2 coincidem', cent(noPonto1.G), cent(noPonto2.G));
eq('no ponto, ICMS líquido é zero', noPonto2.icms_liq, 0, 1e-6);
eq('no ponto, resultado preservado', noPonto2.dR, 0, 1e-6);

// Lado devedor: um real de compras abaixo do ponto. ICMS a recolher, as duas versões preservam.
const dev1 = preco(E1, 96349), dev2 = preco(E2, 96349);
yes('lado devedor: ICMS a recolher', dev2.icms_liq > 0);
eq('lado devedor: v1 preserva', dev1.dR, 0, 1e-4);
eq('lado devedor: v2 preserva', dev2.dR, 0, 1e-6);
eq('lado devedor: o preço é o mesmo', cent(dev1.G), cent(dev2.G));

// Lado credor: um real acima. A v1 atravessa o ponto e não preserva. A v2 preserva.
const cred1 = preco(E1, 96351), cred2 = preco(E2, 96351);
eq('lado credor: v2 com ICMS líquido zero', cred2.icms_liq, 0, 1e-8);
eq('lado credor: v2 preserva', cred2.dR, 0, 1e-6);
yes('lado credor: v1 não preserva', Math.abs(cred1.dR) > 0.1);
yes('lado credor: v2 corrige o preço da v1', cred2.G > cred1.G);

// Pendência conhecida, não é o critério do preço neutro: com saldo credor de IBS/CBS,
// o resultado usado na busca não é o caixa do mês. O crédito que sobra não entra como recebimento.
const creditoNaoUsado = v2.cr - v2.deb;
eq('pendência: gap de caixa igual ao crédito de IBS/CBS não usado no mês', v2.chk, creditoNaoUsado, 0.01);
yes('pendência: o caso de R$ 105.000 tem saldo credor de IBS/CBS', v2.saldo_credor_ibscbs === true && v2.ibscbs_liq === 0 && creditoNaoUsado > 100);

const rel = {
  caso: 'SP, Lucro Presumido, faturamento 100000, compras 105000, margem 8%, ICMS 18%, PMR 30, PMP 30, NEU_AP',
  v1: { preco: cent(v1.G), resultado: cent(v1.R), resultadoAlvo: 8000 },
  v2: { preco: cent(v2.G), resultado: cent(v2.R), resultadoAlvo: 8000 },
  pontoIcms: 96350,
  ladoDevedor: { compras: 96349, icms: cent(dev2.icms_liq), preco: cent(dev2.G), v1preserva: Math.abs(dev1.dR) < 1e-4 },
  ladoCredor: { compras: 96351, icms: cred2.icms_liq, precoV1: cent(cred1.G), precoV2: cent(cred2.G), resultadoV1: cent(cred1.R) },
  pendenciaSaldoCredorIbsCbs: { chk: cent(v2.chk), creditoNaoUsadoNoMes: cent(creditoNaoUsado) }
};
fs.writeFileSync(path.join(__dirname, 'resultado_preco_neutro.json'), JSON.stringify(rel, null, 1));
console.log(JSON.stringify(rel, null, 1));
console.log(ok + ' ok, ' + fail + ' falhas');
if (fail) process.exit(1);
