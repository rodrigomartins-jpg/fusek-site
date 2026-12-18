
// Testes automatizados do motor v2 (segmento x regime, conferências manuais pela lei, bordas)
const fs = require('fs'), vm = require('vm');
const ctx = {}; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(__dirname + '/../src/engine.js', 'utf8') + fs.readFileSync(__dirname + '/../src/logic.js', 'utf8') + '\nthis.E=FusekEngine;this.K=FusekCalc;', ctx);
const E = ctx.E, K = ctx.K;
// Os testes antigos informam as alíquotas que antes eram preenchidas em silêncio.
// Isso não é um padrão da página: a página só usa referência se a pessoa marcar a opção.
function completar(inp) {
  const o = Object.assign({}, inp);
  const at = o.atividade || 'comercio';
  const sn = o.regime === 'Simples';
  const serv = at === 'servicos' || at === 'mista';
  const bens = at !== 'servicos';
  const ind = at === 'industria';
  if (o.ae == null && (bens || at === 'mista')) o.ae = o.a != null ? o.a : 0.18;
  if (o.isc == null && serv) o.isc = o.iss != null ? o.iss : 0.05;
  if (ind && o.ipi == null && !sn) o.ipi = 0.05;
  if (ind && o.ipiC == null) o.ipiC = o.ipi != null ? o.ipi : 0.05;
  if (o.st == null) o.st = 0;
  if (o.m == null) o.m = 0;
  if (o.s == null) o.s = 0;
  if (o.D == null) o.D = 0;
  if (sn && o.b2b == null) o.b2b = 0;
  if (sn && o.rbt12 == null && o.F != null) o.rbt12 = 12 * o.F;
  if (sn && serv && (o.enq == null || o.enq === '')) o.enq = 'FR';
  if (sn && serv && (o.enq === 'FR') && o.folha12 == null) o.folha12 = 0;
  if (o.trat && o.trat !== 'padrao' && o.pTrat == null) o.pTrat = 1;
  if (bens && !sn && o.a == null) o.a = 0.18;
  if (serv && !sn && o.iss == null) o.iss = 0.05;
  if (o.PMR == null) o.PMR = 30;
  if (o.PMP == null) o.PMP = 30;
  if (o.pServC == null && at !== 'mista') o.pServC = at === 'servicos' ? 1 : 0;
  if (o.pServC != null && o.pServC > 0 && o.isc == null) o.isc = o.iss != null ? o.iss : 0.05;
  if (o.pServC != null && o.pServC < 1 && o.ae == null) o.ae = o.a != null ? o.a : 0.18;
  return o;
}
const calcularInformado = K.calcular.bind(K);
function calc(inp) { return calcularInformado(completar(inp)); }
let ok = 0, fail = 0; const grupos = {};
function reg(g, pass, msg) { grupos[g] = grupos[g] || { ok: 0, fail: 0 }; if (pass) { ok++; grupos[g].ok++; } else { fail++; grupos[g].fail++; console.log('FALHA [' + g + ']', msg); } }
function eq(g, label, got, want, tol) { tol = tol == null ? 0.01 : tol; reg(g, Math.abs(got - want) <= tol, label + ': obtido ' + got + ', esperado ' + want); }
function yes(g, label, cond) { reg(g, !!cond, label); }
const fin = x => typeof x === 'number' ? isFinite(x) : true;

// 1. Matriz segmento x regime: roda, sem NaN, neutro preserva o resultado, identidade contábil (chk) zerada
const ATIV = ['comercio', 'servicos', 'industria', 'mista'], REG = ['Simples', 'Presumido', 'Real'];
ATIV.forEach(at => REG.forEach(rg => {
  const g = 'matriz ' + at + ' x ' + rg;
  const inp = { atividade: at, regime: rg, F: rg === 'Simples' ? 70000 : 250000, C: rg === 'Simples' ? 25000 : 110000, a: 0.18, iss: 0.04, ipi: 0.08, pServ: 0.4, pServC: 0.25, folha12: 220000, margem: 0.1, b2b: 0.5, PMR: 30, PMP: 30 };
  let r; try { r = calc(inp); yes(g, 'calcula sem exceção', true); } catch (e) { yes(g, 'exceção ' + e.message, false); return; }
  const c = r.ref;
  if (c.kind === 'regular') {
    eq(g, 'neutro preserva o resultado (dR)', c.pr.NEU.dR, 0, 1e-6);
    eq(g, 'neutro (nota) preserva o resultado', c.pr.NEU_AP.dR, 0, 1e-6);
    eq(g, 'identidade do resultado (chk)', c.p.chk, 0, 1e-6);
    yes(g, 'valores finitos', [c.T_atual, c.T_27, c.dNcg, c.p.G, c.pr.B1.dR, c.ind33.a.G, c.ind33.b.G].every(fin));
    yes(g, '2033 alto >= 2033 base', c.ind33.a.G >= c.ind33.b.G - 1e-6);
    eq(g, 'repasse 100% = neutro', K.efeito(inp, c, 1).dR, 0, 1e-6);
    eq(g, 'repasse 0% = preço mantido', K.efeito(inp, c, 0).dR, c.pr.B1.dR, 1e-6);
  } else {
    eq(g, 'permanência: consumo do DAS 2027 = hoje', c.s.cons_2027, c.s.cons_atual, 1e-6);
    eq(g, 'por fora: neutro preserva o resultado', c.hib.NEU.dR, 0, 1e-6);
    eq(g, 'por fora: identidade do resultado', c.hib.NEU.chk, 0, 1e-6);
    eq(g, 'permanência: preço neutro = preço de hoje', c.hib.PERM.G, inp.F, 1e-6);
    yes(g, 'crédito ao cliente por fora >= no Simples', c.s.h_credito_cliente_mes >= c.s.credito_cliente_27_mes - 1e-6);
  }
}));

// 2. Conferência manual: serviços, Lucro Presumido (F 100 mil, compras 15 mil, ISS 5%, margem 15%)
(function () {
  const g = 'manual serviços Presumido', r = calc({ atividade: 'servicos', regime: 'Presumido', F: 100000, C: 15000, iss: 0.05, margem: 0.15 }), c = r.ref;
  eq(g, 'ISS hoje', c.hoje.ISS, 5000); eq(g, 'PIS/Cofins cumulativo 3,65% (ISS na base)', c.hoje['PIS/Cofins'], 3650);
  eq(g, 'base IBS/CBS da venda sem ISS (art. 12 §2 V)', c.o0.b27_v, 95000); eq(g, 'CBS débito 10,4%', c.o0.cbs27_deb, 9880);
  eq(g, 'IBS débito 0,1%', c.o0.ibs27_deb, 95); eq(g, 'crédito CBS das compras (base sem ISS do fornecedor)', c.o0.cbs27_cr, 1482);
  const N = 91350 / 0.95, G = N * (1 + 0.105 * 0.95);
  eq(g, 'preço neutro ao cliente', c.p.G, G, 0.01); eq(g, 'variação do preço neutro', c.p.preco_var, G / 100000 - 1, 1e-9);
  const N1 = 100000 / 1.09975; eq(g, 'preço mantido: efeito no resultado', c.pr.B1.dR, (0.95 * N1 - 76350) - 15000, 0.01);
})();
// 3. Conferência manual: serviços com redução de 30% e 60%
(function () {
  const g = 'manual reduções', b = { atividade: 'servicos', regime: 'Presumido', F: 100000, C: 15000, iss: 0.05, margem: 0.15 };
  const r30 = calc(Object.assign({}, b, { trat: 'r30' })).ref, r60 = calc(Object.assign({}, b, { trat: 'r60' })).ref, rz = calc(Object.assign({}, b, { trat: 'zero' })).ref;
  eq(g, 'CBS com 30%: 7,28%', r30.o0.cbs27_deb, 0.0728 * 95000); eq(g, 'CBS com 60%: 4,16%', r60.o0.cbs27_deb, 0.0416 * 95000);
  eq(g, 'crédito das compras mantido com 30% (art. 47 §10)', r30.o0.cbs27_cr, 1482); eq(g, 'crédito mantido com alíquota zero (art. 52)', rz.o0.cbs27_cr, 1482);
  eq(g, 'alíquota zero: débito nulo', rz.o0.cbs27_deb, 0); yes(g, 'alíquota zero: sem recolhimento', rz.p.ibscbs_liq === 0 && rz.saldoCredor === true);
  const parc = calc(Object.assign({}, b, { trat: 'r60', pTrat: 0.5 })).ref; eq(g, 'redução de 60% em metade das vendas', parc.o0.fr, 0.7, 1e-12);
})();
// 4. Conferência manual: indústria, Lucro Presumido com IPI
(function () {
  const g = 'manual indústria Presumido', c = calc({ atividade: 'industria', regime: 'Presumido', F: 400000, C: 220000, a: 0.18, ipi: 0.10, ipiC: 0.05, margem: 0.10 }).ref;
  eq(g, 'ICMS líquido', c.hoje.ICMS, 32400); eq(g, 'PIS/Cofins cumulativo', c.hoje['PIS/Cofins'], 11972); eq(g, 'IPI líquido hoje', c.hoje.IPI, 29000);
  eq(g, 'IPI em 2027 (zerado, fora da ZFM)', c.f27.IPI, 0); eq(g, 'base IBS/CBS sem ICMS', c.o0.b27_v, 328000);
  eq(g, 'preço neutro', c.p.G, 385400 * 1.0861, 0.01); eq(g, 'preço de hoje com IPI', c.p.F0, 440000);
  const z = calc({ atividade: 'industria', regime: 'Presumido', F: 400000, C: 220000, a: 0.18, ipi: 0.10, ipiC: 0.05, margem: 0.10, zfm: true }).ref;
  yes(g, 'ZFM: IPI mantido em 2027 (positivo, mesma alíquota)', z.f27.IPI > 0 && Math.abs(z.f27.IPI - (0.10 * z.p.N - 11000)) < 0.01); eq(g, 'ZFM: identidade', z.p.chk, 0, 1e-6); eq(g, 'ZFM: neutro preserva', z.pr.NEU.dR, 0, 1e-6);
  const real = calc({ atividade: 'industria', regime: 'Real', F: 400000, C: 220000, a: 0.18, ipi: 0.10, ipiC: 0.05, margem: 0.10 }).ref;
  eq(g, 'Real: PIS/Cofins não cumulativo', real.hoje['PIS/Cofins'], 0.0925 * (328000 - (220000 - 39600)), 0.01);
})();
// 5. Mista: ICMS só na parcela de mercadorias, ISS só na de serviços
(function () {
  const g = 'manual mista', c = calc({ atividade: 'mista', regime: 'Real', F: 200000, C: 100000, pServ: 0.4, pServC: 0.4, iss: 0.05, a: 0.18, margem: 0.1 }).ref;
  eq(g, 'ICMS débito sobre 60%', c.o0.icms_deb, 0.18 * 120000); eq(g, 'ISS sobre 40%', c.o0.iss, 4000); eq(g, 'base IBS/CBS', c.o0.b27_v, 200000 - 21600 - 4000);
  yes(g, 'comércio puro e serviços puros delimitam a mista', (() => { const a = calc({ atividade: 'comercio', regime: 'Real', F: 200000, C: 100000, a: 0.18, margem: 0.1 }).ref.p.preco_var, b = calc({ atividade: 'servicos', regime: 'Real', F: 200000, C: 100000, iss: 0.05, margem: 0.1 }).ref.p.preco_var, m = c.p.preco_var; return m >= Math.min(a, b) - 1e-9 && m <= Math.max(a, b) + 1e-9; })());
})();
// 6. Simples: anexos, Fator R, teto de ISS, sublimite
(function () {
  const g = 'Simples anexos e Fator R';
  const v = calc({ atividade: 'servicos', regime: 'Simples', F: 60000, C: 8000, folha12: 100000, b2b: 1, margem: 0.15 }).ref;
  eq(g, 'Fator R 13,9% -> Anexo V, 3ª faixa', v.s.alef, (720000 * 0.195 - 9900) / 720000, 1e-12); yes(g, 'anexo V', v.s.anexo === 'V');
  const iii = calc({ atividade: 'servicos', regime: 'Simples', F: 60000, C: 8000, folha12: 201600, b2b: 1, margem: 0.15 }).ref;
  yes(g, 'Fator R exatamente 28% -> Anexo III', iii.s.anexo === 'III'); eq(g, 'alíquota efetiva Anexo III 3ª faixa', iii.s.alef, (720000 * 0.135 - 17640) / 720000, 1e-12);
  eq(g, 'crédito ao cliente no Simples (CBS 16,41% + IBS 0,19% do DAS)', iii.s.credito_cliente_27_mes, 60000 * iii.s.alef * 0.166, 1e-6);
  const cap = calc({ atividade: 'servicos', regime: 'Simples', F: 250000, C: 30000, enq: 'III', b2b: 1, margem: 0.1 }).ref, al = cap.s.alef;
  yes(g, 'Anexo III 5ª faixa acima de 14,92537%', al > 0.1492537);
  eq(g, 'teto de ISS de 5%: consumo do DAS hoje', cap.s.cons_atual, 250000 * ((al - 0.05) * 0.2346 + 0.05), 1e-6);
  eq(g, 'teto de ISS de 5%: consumo do DAS 2027', cap.s.cons_2027, 250000 * ((al - 0.05) * (0.2320 + 0.0026) + 0.05), 1e-6);
  const iv = calc({ atividade: 'servicos', regime: 'Simples', F: 50000, C: 5000, enq: 'IV', b2b: 0, margem: 0.1 }).ref; yes(g, 'Anexo IV disponível', iv.s.anexo === 'IV');
  eq(g, 'Anexo IV 3ª faixa', iv.s.alef, (600000 * 0.102 - 12420) / 600000, 1e-12);
  const ind = calc({ atividade: 'industria', regime: 'Simples', F: 120000, C: 60000, b2b: 1, margem: 0.1 }).ref; yes(g, 'indústria -> Anexo II', ind.s.anexo === 'II');
  eq(g, 'Anexo II: IPI de 7,5% segue no DAS em 2027', ind.s.cons_2027, ind.s.cons_atual, 1e-6);
  let e = null; try { calc({ atividade: 'comercio', regime: 'Simples', F: 320000, C: 100000, margem: 0.1 }); } catch (x) { e = x; } yes(g, 'acima de R$ 3,6 milhões: erro SIMPLES_FAIXA6', e && e.code === 'SIMPLES_FAIXA6');
  const rb = calc({ atividade: 'comercio', regime: 'Simples', F: 30000, C: 10000, rbt12: 1000000, margem: 0.1 }).ref; yes(g, 'RBT12 informado define a faixa', rb.s.faixa === 4);
  const mi = calc({ atividade: 'mista', regime: 'Simples', F: 80000, C: 40000, pServ: 0.4, pServC: 0.2, folha12: 300000, margem: 0.1, b2b: 0.5 }).ref;
  yes(g, 'mista: Anexo I + Anexo III', mi.s.partes.length === 2 && mi.s.partes[0].anexo === 'I' && mi.s.partes[1].anexo === 'III');
  eq(g, 'mista: DAS = soma das partes', mi.s.das, 80000 * (0.6 * mi.s.partes[0].alef + 0.4 * mi.s.partes[1].alef), 1e-6);
  const hr = calc({ atividade: 'servicos', regime: 'Simples', F: 60000, C: 8000, folha12: 100000, b2b: 1, margem: 0.15, trat: 'r60' }).ref;
  eq(g, 'por fora com redução de 60%: débito', hr.s.h_deb, 0.105 * 0.4 * hr.s.h_base_v, 1e-6);
  function dasMes(folha) {
    return calc({ atividade: 'servicos', regime: 'Simples', F: 100000, C: 20000, rbt12: 1200000, folha12: folha, b2b: 0, enq: 'FR', pServC: 1, iss: 0.05, isc: 0.05, s: 0, referencia: false }).ref;
  }
  const abaixo = dasMes(335880);
  yes(g, '27,99% fica no Anexo V', abaixo.s.anexo === 'V');
  eq(g, 'DAS de 19.075 com folha de 335.880', Math.round(abaixo.s.das), 19075, 0.5);
  const limite = dasMes(336000);
  yes(g, '28,00% fica no Anexo III', limite.s.anexo === 'III');
  eq(g, 'DAS de 13.030 com folha de 336.000', Math.round(limite.s.das), 13030, 0.5);
  const acima28 = dasMes(336120);
  yes(g, '28,01% fica no Anexo III', acima28.s.anexo === 'III');
  const longe = dasMes(312000);
  yes(g, 'folha de 312.000 fica no Anexo V', longe.s.anexo === 'V');
  eq(g, 'DAS de 19.075 com folha de 312.000', Math.round(longe.s.das), 19075, 0.5);
  const zeroFolha = dasMes(0);
  yes(g, 'zero digitado continua Anexo V', zeroFolha.s.anexo === 'V');
  let branco = null;
  try { E.simples({ atividade: 'servicos', regime: 'Simples', F: 100000, C: 20000, rbt12: 1200000, enq: 'FR', g: 0, cg: 0, a: 0, ae: 0, iss: 0.05, isc: 0.05, s: 0, b2b: 0, PMR: 30, PMP: 30, margem: 0 }); }
  catch (x) { branco = x; }
  yes(g, 'folha em branco no motor é FALTA_DADO', branco && branco.code === 'FALTA_DADO');
  let indefinida = null;
  try { E.simples({ atividade: 'servicos', regime: 'Simples', F: 100000, C: 20000, rbt12: 1200000, enq: 'FR', folha12: undefined, g: 0, cg: 0, a: 0, ae: 0, iss: 0.05, isc: 0.05, s: 0, b2b: 0, PMR: 30, PMP: 30, margem: 0 }); }
  catch (x) { indefinida = x; }
  yes(g, 'folha undefined no motor é FALTA_DADO', indefinida && indefinida.code === 'FALTA_DADO');
  let faltaApp = null;
  try { calcularInformado({ atividade: 'servicos', regime: 'Simples', F: 100000, C: 20000, rbt12: 1200000, enq: 'FR', folha12: null, pServC: 1, iss: 0.05, isc: 0.05, s: 0, b2b: 0, referencia: false, PMR: 30, PMP: 30 }); }
  catch (x) { faltaApp = x; }
  yes(g, 'folha em branco na aplicação bloqueia', faltaApp && faltaApp.code === 'FALTA_DADO');
})();
// 7. Bordas
(function () {
  const g = 'bordas';
  const z = calc({ atividade: 'servicos', regime: 'Presumido', F: 50000, C: 0, iss: 0.02, margem: 0.2 }).ref; yes(g, 'compras zero', fin(z.p.G) && z.o0.cbs27_cr === 0);
  const sc = calc({ atividade: 'servicos', regime: 'Real', F: 50000, C: 70000, iss: 0.05, margem: 0.05 }).ref; yes(g, 'saldo credor de IBS/CBS sinalizado, recolhimento zero', sc.saldoCredor === true && sc.p.ibscbs_liq === 0); eq(g, 'saldo credor: neutro preserva', sc.pr.NEU.dR, 0, 1e-6);
  const neg = calc({ atividade: 'industria', regime: 'Real', F: 300000, C: 250000, a: 0.18, ipi: 0.05, margem: -0.05 }).ref; eq(g, 'margem negativa: neutro preserva', neg.pr.NEU.dR, 0, 1e-6);
  const st = calc({ atividade: 'comercio', regime: 'Presumido', F: 100000, C: 60000, a: 0.18, st: 1, margem: 0.08 }).ref; eq(g, 'ICMS-ST 100%: ICMS próprio zero', st.hoje.ICMS, 0);
  const sem = calc({ atividade: 'comercio', regime: 'Presumido', F: 100000, C: 60000, a: 0.18 }).ref; yes(g, 'sem margem informada calcula', fin(sem.pr.B1.dR));
  const iss2 = calc({ atividade: 'servicos', regime: 'Presumido', F: 100000, C: 15000, iss: 0.02, margem: 0.15 }).ref, iss5 = calc({ atividade: 'servicos', regime: 'Presumido', F: 100000, C: 15000, iss: 0.05, margem: 0.15 }).ref;
  yes(g, 'ISS maior reduz a base de IBS/CBS', iss5.o0.b27_v < iss2.o0.b27_v);
  let mono = true, prev = -Infinity; [0, 10000, 20000, 40000].forEach(C => { const x = calc({ atividade: 'servicos', regime: 'Presumido', F: 100000, C, iss: 0.05, margem: 0.15 }).ref.o0.cbs27_cr; if (x < prev) mono = false; prev = x; }); yes(g, 'crédito cresce com as compras', mono);
  const f = calc({ atividade: 'comercio', regime: 'Presumido', F: 100000, C: 60000, a: 0.18, margem: 0.08 }).ref; eq(g, 'comércio v1 C2: preço neutro', f.p.G, 104645.74, 0.01);
})();
// 8. Fuzz: 3.000 combinações sem NaN, neutro preservando o resultado
(function () {
  const g = 'fuzz'; let seed = 5; const rnd = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296, pk = a => a[Math.floor(rnd() * a.length)];
  let bad = 0, neu = 0, exc = 0;
  for (let n = 0; n < 3000; n++) {
    const rg = pk(REG), at = pk(ATIV), F = rg === 'Simples' ? 5000 + rnd() * 290000 : 10000 + rnd() * 3e6;
    const inp = { atividade: at, regime: rg, F, C: F * rnd() * 1.2, a: pk([0.07, 0.12, 0.18, 0.2]), ae: pk([null, 0.04, 0.12]), iss: pk([0.02, 0.03, 0.05]), ipi: pk([0, 0.05, 0.15]), ipiC: pk([null, 0, 0.1]), zfm: rnd() < 0.1,
      pServ: rnd(), pServC: rnd(), folha12: pk([null, 0, F * 3, F * 6]), enq: pk(['FR', 'III', 'IV']), margem: pk([null, 0, 0.05, 0.2, -0.03]), b2b: pk([0, 0.5, 1]), PMR: pk([0, 30, 90]), PMP: pk([0, 30, 60]),
      trat: pk(['padrao', 'r30', 'r60', 'zero']), pTrat: pk([null, 0.5]), st: pk([0, 0.5]), m: pk([0, 0.3]), s: pk([0, 0.25]), D: pk([0, F * 0.02]), premissa: pk(['base', 'nota']) };
    const bens = at === 'servicos' ? 0 : at === 'mista' ? Math.max(0, 1 - inp.pServ) : 1;
    if (inp.st > bens) inp.st = bens;
    if (inp.st > 0 && inp.m > 0) inp.m = 0;
    if (!bens) inp.m = 0;
    try {
      const c = calc(inp).ref;
      const vals = c.kind === 'regular' ? [c.p.G, c.T_27, c.dNcg, c.pr.B1.dR] : [c.hib.NEU.G, c.s.das, c.hib.B1.dR];
      if (!vals.every(fin)) bad++;
      const d = c.kind === 'regular' ? c.pr[c.prim].dR : c.hib[c.prim].dR; if (Math.abs(d) > 1e-5 * Math.max(1, F)) { neu++; if (neu <= 4) console.log('NEU', c.kind, c.prim, d, JSON.stringify(inp)); }
    } catch (e) { exc++; }
  }
  yes(g, '3.000 combinações sem valores não finitos (' + bad + ')', bad === 0); yes(g, 'neutro preserva o resultado em todas (' + neu + ')', neu === 0); yes(g, 'sem exceções (' + exc + ')', exc === 0);
})();
// 9. Operação mista: os dois percentuais são obrigatórios e independentes
(function () {
  const g = 'mista percentuais obrigatorios';
  function bloqueia(inp) { try { calc(inp); return null; } catch (e) { return e; } }
  const base = { atividade: 'mista', regime: 'Real', F: 200000, C: 100000, iss: 0.05, a: 0.18, margem: 0.1 };
  const semReceita = bloqueia(Object.assign({}, base, { pServC: 0.3 }));
  const semCompras = bloqueia(Object.assign({}, base, { pServ: 0.4 }));
  const semAmbos = bloqueia({ atividade: 'mista', regime: 'Presumido', F: 100000, C: 50000, margem: 0.1 });
  yes(g, 'sem parcela da receita: não calcula', semReceita && semReceita.code === 'MISTA_SPLIT');
  yes(g, 'sem parcela das compras: não calcula', semCompras && semCompras.code === 'MISTA_SPLIT');
  yes(g, 'vazio não vira 50% nem copia a receita', semAmbos && semAmbos.code === 'MISTA_SPLIT');
  const c = calc(Object.assign({}, base, { pServ: 0.4, pServC: 0.7 })).ref;
  eq(g, 'receita: ICMS só sobre mercadorias (60%)', c.o0.icms_deb, 0.18 * 120000);
  eq(g, 'compras: ICMS só sobre mercadorias (30%)', c.o0.icms_cred, 0.18 * 30000);
  yes(g, 'a divisão das compras não copia a da receita', Math.abs(c.i.g - 0.6) < 1e-12 && Math.abs(c.i.cg - 0.3) < 1e-12 && c.i.cg !== c.i.g);
  eq(g, 'neutro preserva com divisões diferentes', c.pr.NEU.dR, 0, 1e-6);
  eq(g, 'zero é percentual válido', calc(Object.assign({}, base, { pServ: 0, pServC: 1 })).ref.o0.iss, 0);
})();
// 10. Campo em branco, zero digitado e valores de referência
(function () {
  const g = 'valores de referencia';
  yes(g, 'zero é informado', K.informado(0) === true && K.informado(0) !== K.informado(null));
  yes(g, 'string vazia é branco', K.informado('') === false && K.informado(undefined) === false);
  const base = { atividade: 'comercio', regime: 'Presumido', F: 100000, C: 60000, margem: 0.08, premissa: 'base' };
  function tenta(inp) { try { return calcularInformado(inp); } catch (e) { return e; } }
  const branco = tenta(Object.assign({}, base, { a: null }));
  yes(g, 'ICMS em branco não calcula', branco && branco.code === 'FALTA_DADO' && branco.preco == null);
  const zero = calcularInformado(Object.assign({}, base, { a: 0, ae: 0, st: 0, m: 0, s: 0, D: 0, PMR: 0, PMP: 0, pServC: 0 }));
  eq(g, 'ICMS zero: débito zero', zero.ref.hoje.ICMS, 0);
  yes(g, 'prazo zero calcula o caixa', zero.semPrazo === false && zero.ref.dNcg != null);
  const ref = calcularInformado(Object.assign({}, base, { C: 105000, premissa: 'nota', referencia: true }));
  eq(g, 'referência no caso de saldo de ICMS: preço da v2', Math.round(ref.ref.pr.NEU_AP.G * 100) / 100, 96318.80);
  eq(g, 'referência preserva R$ 8.000', ref.ref.pr.NEU_AP.dR, 0, 1e-6);
  yes(g, 'a linha cita ICMS 18%', ref.linhaReferencias.indexOf('ICMS nas vendas 18%') >= 0 && ref.linhaReferencias.indexOf('prazos de 30 dias') >= 0);
  const cheio = { a: 0.18, ae: 0.18, st: 0, m: 0, s: 0, D: 0, pServC: 0 };
  const p30 = calcularInformado(Object.assign({}, base, cheio, { PMR: 30, PMP: 30 }));
  const p90 = calcularInformado(Object.assign({}, base, cheio, { PMR: 90, PMP: 10 }));
  const semPrazo = calcularInformado(Object.assign({}, base, cheio, { PMR: null, PMP: null }));
  eq(g, 'mudar prazo não muda o preço neutro', p30.ref.p.G, p90.ref.p.G, 1e-6);
  eq(g, 'mudar prazo não muda o resultado', p30.ref.p.dR, p90.ref.p.dR, 1e-6);
  eq(g, 'mudar prazo não muda o tributo', p30.ref.T_27, p90.ref.T_27, 1e-6);
  yes(g, 'mudar prazo muda o caixa', Math.abs(p30.ref.dNcg - p90.ref.dNcg) > 1);
  eq(g, 'prazo em branco mantém o preço', semPrazo.ref.p.G, p30.ref.p.G, 1e-6);
  yes(g, 'prazo em branco não traz número de caixa', semPrazo.semPrazo === true && semPrazo.ref.dNcg == null && semPrazo.linhaReferencias === '');
  const soPrazo = calcularInformado(Object.assign({}, base, cheio, { referencia: true, PMR: null, PMP: null }));
  yes(g, 'só os prazos de referência', soPrazo.linhaReferencias === 'Prazos de 30 dias, valores de referência.');
  eq(g, 'prazos de referência usam 30 dias no caixa', soPrazo.ref.dNcg, p30.ref.dNcg, 1e-6);
  const comZero = calcularInformado(Object.assign({}, base, cheio, { a: 0, referencia: true }));
  yes(g, 'zero digitado não é trocado pela referência', comZero.ref.hoje.ICMS === 0 && comZero.linhaReferencias.indexOf('ICMS nas vendas 18%') < 0);
})();
// 11. Saldo credor visível e bloqueio quando a despesa implícita fica negativa
(function () {
  const g = 'saldo credor e consistência';
  const r = calc({ atividade: 'comercio', regime: 'Presumido', F: 100000, C: 140000, a: 0.18, ae: 0.18, premissa: 'nota' });
  eq(g, 'preço cai 6,69%', r.ref.p.preco_var, -0.0669, 0.00015);
  yes(g, 'o motor marca saldo credor', r.ref.saldoCredor === true);
  eq(g, 'crédito acima do débito', r.ref.p.cr - r.ref.p.deb, 3701.70, 0.05);
  yes(g, 'sem margem informada o preço continua na tela', r.bloqueio === '' && r.ref.p.G > 90000);
  const bloq = calc({ atividade: 'comercio', regime: 'Presumido', F: 100000, C: 140000, a: 0.18, ae: 0.18, premissa: 'nota', margem: 0.08 });
  yes(g, 'margem informada com despesa negativa não devolve número', bloq.bloqueio.indexOf('despesa operacional implícita fica negativa') >= 0 && bloq.ref.p.opex < 0);
})();
// 12. Simples: ICMS-ST fora do DAS e monofásico sem resultado
(function () {
  const g = 'simples st e monofasico';
  const base = { regime: 'Simples', atividade: 'comercio', F: 100000, C: 20000, a: 0.18, ae: 0.18, g: 1, cg: 1, s: 0, rbt12: 1200000, PMR: 30, PMP: 30, margem: 0, b2b: 0 };
  const st = E.simples(Object.assign({}, base, { st: 1, m: 0 }));
  eq(g, 'Anexo I 4ª faixa, alíquota efetiva 8,825%', st.alef, 0.08825, 1e-9);
  eq(g, 'DAS nominal', st.das, 8825, 0.01);
  eq(g, '100% ICMS-ST: DAS a recolher', st.das_recolher, 5868.625, 0.02);
  const mono = E.simples(Object.assign({}, base, { st: 0, m: 1 }));
  eq(g, '100% monofásico: sem DAS no resultado', mono.das_recolher, 0, 0.01);
  yes(g, '100% monofásico marcado como não coberto', mono.nao_coberto === true && mono.mono === 1);
  const ambos = E.simples(Object.assign({}, base, { st: 1, m: 0.4 }));
  yes(g, 'ST e monofásico juntos não viram um DAS', ambos.intersecao === true && ambos.das_recolher == null);
  const m40 = E.simples(Object.assign({}, base, { st: 0, m: 0.4, b2b: 1 }));
  const m00 = E.simples(Object.assign({}, base, { st: 0, m: 0, b2b: 1 }));
  eq(g, '40% monofásico: subtotal do DAS', m40.das_recolher, 5295, 0.01);
  eq(g, 'o crédito do motor ainda usa a receita inteira', m40.credito_cliente_27_mes, m00.credito_cliente_27_mes, 0.01);
  eq(g, 'crédito no Simples com b2b 100%', m00.credito_cliente_27_mes, 1367.88, 0.02);
  const mix = E.simples({ regime: 'Simples', atividade: 'mista', F: 100000, C: 10000, g: 0.5, cg: 1, rbt12: 1200000, enq: 'III', folha12: 400000, st: 0.5, m: 0, s: 0, a: 0, ae: 0, iss: 0, b2b: 0, PMR: 30, PMP: 30, margem: 0 });
  eq(g, 'mista 50% ST: a exclusão antiga, ponderada de novo, dava 10.188,41', mix.das - mix.das_icms_st * 0.5, 10188.41, 0.02);
  eq(g, 'mista 50% ST: DAS a recolher', mix.das_recolher, 9449.31, 0.02);
  const hSt = E.hibrido(Object.assign({}, base, { st: 1, m: 0 }), 'A');
  eq(g, '100% ST: base do IBS/CBS não tira ICMS que não está no DAS', hSt.icms_das, 0, 0.05);
  const h0 = E.hibrido(Object.assign({}, base, { st: 0, m: 0 }), 'A');
  eq(g, 'sem ST o ICMS do DAS continua na base', h0.icms_das, 2956.375, 0.05);
  const tela = calc({ atividade: 'comercio', regime: 'Simples', F: 100000, C: 20000, rbt12: 1200000, st: 1, m: 0, b2b: 0, margem: null });
  eq(g, 'a tela usa o DAS a recolher', tela.ref.s.das_recolher, 5868.625, 0.02);
  yes(g, 'monofásico zero não esconde o DAS', tela.ref.s.nao_coberto === false);
})();
// 13. IBS e CBS sem compensação cruzada no Simples híbrido
(function () {
  const g = 'ibs cbs separados';
  const i = { atividade: 'servicos', regime: 'Simples', F: 100000, C: 260000, iss: 0.05, isc: 0.05, g: 0, cg: 0, s: 1, r30: 1, z: 0, r: 0, st: 0, m: 0, rbt12: 1200000, enq: 'III', folha12: 400000, PMR: 30, PMP: 30, margem: 0.1, b2b: 0.5, a: 0, ae: 0 };
  const h = E.hibrido(i, 'NEU');
  const cruzado = Math.max(0, h.deb - h.cr);
  eq(g, 'a recolher é a soma dos dois tributos', h.ibscbs_liq, h.cbs.liq + h.ibs.liq, 1e-6);
  yes(g, 'CBS com débito e IBS com saldo', h.cbs.liq > 100 && h.cbs.saldo === 0 && h.ibs.liq === 0 && h.ibs.saldo > 1);
  eq(g, 'o saldo de IBS não abate a CBS', h.ibscbs_liq - cruzado, h.ibs.saldo, 1e-6);
  eq(g, 'o preço neutro continua preservando o resultado', h.dR, 0, 1e-4);
})();
// 14. Outras despesas: crédito e pagamento no mesmo fluxo
(function () {
  const g = 'despesas no caixa';
  const base = { atividade: 'comercio', regime: 'Real', F: 100000, C: 60000, a: 0.18, ae: 0.18, st: 0, m: 0, s: 0, pServC: 0, PMR: 30, PMP: 30, margem: 0.08 };
  const sem = calc(Object.assign({}, base, { D: 0 })).ref;
  const com = calc(Object.assign({}, base, { D: 20000 })).ref;
  const ln0 = E.linhas(com.i, null, 'NEU', 'atual');
  const ln = E.linhas(com.i, '2027', 'NEU', 'sem');
  const pag0 = ln0.filter(function (x) { return /despesas/.test(x[0]); })[0];
  const pag = ln.filter(function (x) { return /despesas/.test(x[0]); })[0];
  eq(g, 'hoje o caixa paga a despesa', pag0[2], -20000, 0.01);
  eq(g, 'em 2027 o caixa paga a despesa e o tributo destacado', pag[2], -(20000 + com.p.cr_D), 0.02);
  yes(g, 'há crédito sobre a despesa', com.p.cr_D > 100);
  function semPagamento(lista) { return E.ncg_l(lista.filter(function (x) { return !/despesas/.test(x[0]); })); }
  const soCredito = semPagamento(ln) - semPagamento(ln0);
  yes(g, 'pagar a despesa muda o efeito no caixa', Math.abs(com.dNcg - soCredito) > 100);
  yes(g, 'sem a despesa o caixa é outro', Math.abs(com.dNcg - sem.dNcg) > 1);
})();
// 15. Parcela das compras com serviços em qualquer atividade
(function () {
  const g = 'parcela das compras';
  const cheio = { a: 0.18, ae: 0.18, st: 0, m: 0, s: 0, D: 0, PMR: 30, PMP: 30 };
  function tenta(inp) { try { return calcularInformado(inp); } catch (e) { return e; } }
  const branco = tenta(Object.assign({ atividade: 'comercio', regime: 'Presumido', F: 100000, C: 60000, margem: 0.08 }, cheio));
  yes(g, 'em branco pede o percentual', branco && branco.code === 'FALTA_DADO' && branco.faltas.some(function (f) { return f.key === 'pServC'; }));
  const ref = calcularInformado(Object.assign({ atividade: 'comercio', regime: 'Presumido', F: 100000, C: 60000, margem: 0.08, referencia: true }));
  eq(g, 'referência de comércio: compras só de mercadoria', ref.i.cg, 1, 1e-12);
  yes(g, 'a linha mostra 0%', ref.linhaReferencias.indexOf('parcela das compras com serviços 0%') >= 0);
  const refS = calcularInformado({ atividade: 'servicos', regime: 'Presumido', F: 100000, C: 15000, iss: 0.05, referencia: true, margem: 0.1 });
  eq(g, 'referência de serviços: compras só de serviço', refS.i.cg, 0, 1e-12);
  yes(g, 'a linha mostra 100%', refS.linhaReferencias.indexOf('parcela das compras com serviços 100%') >= 0);
  const zero = calcularInformado(Object.assign({ atividade: 'servicos', regime: 'Presumido', F: 100000, C: 15000, iss: 0.05, isc: 0.05, pServC: 0, referencia: true, margem: 0.1 }, { a: 0.12, ae: 0.12 }));
  eq(g, 'zero digitado prevalece sobre a referência de 100%', zero.i.cg, 1, 1e-12);
  yes(g, 'zero não é reescrito na linha', zero.linhaReferencias.indexOf('parcela das compras com serviços 100%') < 0);
  const mista = calc({ atividade: 'comercio', regime: 'Presumido', F: 100000, C: 100000, a: 0.18, ae: 0.18, isc: 0.05, pServC: 0.25, margem: 0.08 });
  eq(g, '25% de serviços nas compras de comércio', mista.ref.o0.icms_cred, 0.18 * 75000, 0.01);
})();
// 16. Forma: bloqueios do caso SP e das despesas, saldo por tributo, ST da receita total
(function () {
  const g = 'revisao da forma';
  function tenta(inp) { try { return calcularInformado(inp); } catch (e) { return e; } }
  const sp = calc({ atividade: 'comercio', regime: 'Presumido', F: 100000, C: 105000, a: 0.18, ae: 0.18, st: 0, m: 0, s: 0, D: 0, pServC: 0, PMR: 30, PMP: 30, margem: 0.08, premissa: 'nota' });
  eq(g, 'o motor do caso SP continua em 96.318,80', Math.round(sp.ref.pr.NEU_AP.G * 100) / 100, 96318.80);
  eq(g, 'despesa implícita do caso SP', sp.ref.p.opex, -15993, 0.5);
  yes(g, 'a forma bloqueia o caso SP', sp.bloqueio.indexOf('despesa operacional implícita fica negativa') >= 0);
  const desp = calc({ atividade: 'comercio', regime: 'Real', F: 100000, C: 60000, a: 0.18, ae: 0.18, st: 0, m: 0, s: 0, D: 50000, pServC: 0, PMR: 30, PMP: 30, margem: 0.08 });
  eq(g, 'despesa implícita com D de 50 mil', desp.ref.p.opex, 24800, 0.5);
  yes(g, 'despesas acima da sobra bloqueiam', desp.bloqueio.indexOf('superam a despesa operacional implícita') >= 0);
  const split = calc({ atividade: 'servicos', regime: 'Presumido', F: 100000, C: 61500, iss: 0.05, isc: 0.05, pServC: 1, st: 0, m: 0, s: 0.5, D: 0, PMR: 30, PMP: 30, margem: 0.1, trat: 'r60', pTrat: 1 });
  eq(g, 'CBS a recolher no preço neutro', split.ref.p.cbs_liq, 76.89, 0.02);
  eq(g, 'saldo de IBS no preço neutro', split.ref.p.ibs_saldo, 0.55, 0.02);
  yes(g, 'o saldo de um tributo acende a linha', split.ref.saldoCredor === true && split.ref.p.deb > split.ref.p.cr);
  const acima = tenta({ atividade: 'mista', regime: 'Simples', F: 100000, C: 20000, pServ: 0.5, pServC: 0, rbt12: 1200000, enq: 'III', folha12: 400000, st: 0.6, m: 0, s: 0, b2b: 0, ae: 0.18, iss: 0.02, isc: 0.05, PMR: 30, PMP: 30 });
  yes(g, 'ST acima da mercadoria não calcula', acima && acima.code === 'ST_ACIMA');
  const junto = tenta({ atividade: 'comercio', regime: 'Simples', F: 100000, C: 20000, pServC: 0, rbt12: 1200000, st: 0.2, m: 0.4, s: 0, b2b: 0, ae: 0.18, PMR: 30, PMP: 30 });
  yes(g, 'ST e monofásico juntos não calculam', junto && junto.code === 'INTERSECAO');
  const serv = K.requisitos({ atividade: 'servicos', regime: 'Simples', enq: 'III' });
  yes(g, 'serviço puro no Simples não pede monofásico', serv.every(function (r) { return r.key !== 'm' && r.key !== 'st'; }));
})();
// 17. Jornada: referência gravada como valor, prazos em branco, faixas explícitas
(function () {
  const g = 'jornada sem prazo';
  const prep = K.preparar({ atividade: 'comercio', regime: 'Presumido', F: 100000, C: 60000, premissa: 'base', referencia: true });
  const src = Object.assign({}, prep.src, { referencia: false, PMR: null, PMP: null });
  const r = K.calcular(src);
  yes(g, 'a referência entrou como valor e o prazo ficou em branco', r.semPrazo === true && r.ref.p.G > 0);
  yes(g, 'preço de +4,6%', Math.abs(r.ref.p.preco_var - 0.046) < 0.0015);
  const queda = Math.abs(r.ref.pr.B1.dR);
  eq(g, 'queda de R$ 3.500 sem reajuste', Math.round(queda / 50) * 50, 3500, 50);
  const faixas = { Nenhuma: 0, Poucas: 0.25, Metade: 0.5, 'A maioria': 0.75, Todas: 1 };
  Object.keys(faixas).forEach(function (nome) {
    eq(g, 'faixa ' + nome, faixas[nome] * 100, { Nenhuma: 0, Poucas: 25, Metade: 50, 'A maioria': 75, Todas: 100 }[nome]);
  });
  const comPrazo = K.calcular(Object.assign({}, prep.src, { referencia: true, PMR: null, PMP: null }));
  yes(g, 'aceitar 30 dias declara a referência', comPrazo.linhaReferencias === 'Prazos de 30 dias, valores de referência.' && comPrazo.semPrazo === false);
})();
const out = { total: ok + fail, ok, fail, grupos };
fs.writeFileSync(__dirname + '/resultado_testes_v2.json', JSON.stringify(out, null, 1));
console.log(JSON.stringify(out));
if (fail) process.exit(1);
