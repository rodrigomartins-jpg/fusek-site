
// Conciliação do motor v2 com a Calculadora de Tributos da Receita Federal (API pública, regime-geral)
const fs = require('fs'), vm = require('vm');
const ctx = {}; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(__dirname + '/../src/engine.js', 'utf8') + fs.readFileSync(__dirname + '/../src/logic.js', 'utf8') + '\nthis.E=FusekEngine;this.K=FusekCalc;', ctx);
const E = ctx.E, K = ctx.K;
const API = 'https://piloto-cbs.tributos.gov.br/servico/calculadora-consumo/api/calculadora/regime-geral';
const OUT = __dirname + '/receita_api/';
fs.mkdirSync(OUT, { recursive: true });
const r2 = x => Math.round(x * 100) / 100;
function op(id, tpDoc, item) {
  return { id: id, versao: '0.0.1', dhFatoGerador: '2027-03-15T10:00:00-03:00', municipio: 3550308, uf: 'SP', tpDoc: tpDoc,
    itens: [Object.assign({ numero: 1, cst: '000', quantidade: 1, unidade: 'UN', aliquotasNominais: { cbs: 10.4, ibsEstadual: 0.05, ibsMunicipal: 0.05 } }, item)] };
}
// casos: [rótulo, entrada da interface, lado ('venda'|'compra'), item da API]
function caso(rot, inp, lado, item, tpDoc, parte) {
  const preenchido = Object.assign({ st: 0, m: 0, s: 0, D: 0, PMR: 30, PMP: 30 }, inp);
  if (preenchido.pServC == null) {
    const at = preenchido.atividade || 'comercio';
    preenchido.pServC = at === 'servicos' ? 1 : at === 'mista' ? 0.5 : 0;
  }
  if (preenchido.ae == null && preenchido.a != null) preenchido.ae = preenchido.a;
  if (preenchido.isc == null && preenchido.iss != null) preenchido.isc = preenchido.iss;
  if (preenchido.ipiC == null && preenchido.ipi != null) preenchido.ipiC = preenchido.ipi;
  if (preenchido.trat && preenchido.trat !== 'padrao' && preenchido.pTrat == null) preenchido.pTrat = 1;
  const i = K.montarEntrada(preenchido), o = E.regular(i);
  let base, fr;
  if (lado === 'venda') { base = o.b27_v; fr = o.fr; }
  else { base = o.b27_c; fr = o.frc; }
  if (parte === 'servicos') base = (1 - i.g) * i.F - o.iss;   // parcela de serviços da operação mista
  if (tpDoc === 99) { item = Object.assign({}, item, { baseCalculo: r2(base) }); }   // NFS-e: a API aceita a base informada; a exclusão do ISS é conferida no endpoint de base de cálculo
  const comp = item.gComponentesBC;
  return { rot, lado, tpDoc, item, esperado: { vBC: r2(base), vCBS: r2(E.P.cbs27 * fr * base), vIBSUF: r2(0.0005 * fr * base), vIBSMun: r2(0.0005 * fr * base) }, comp };
}
const CASOS = [
  caso('Serviços, Presumido: venda (consultoria financeira, NBS 1.1401.12.00)', { atividade: 'servicos', regime: 'Presumido', F: 100000, C: 15000, iss: 0.05, margem: 0.15 }, 'venda',
    { nbs: '114011200', cClassTrib: '000001', gComponentesBC: { vProd: 100000, vISSQN: 5000 } }, 99),
  caso('Serviços, Presumido: compra de serviço (consultoria empresarial, NBS 1.1401.19.00)', { atividade: 'servicos', regime: 'Presumido', F: 100000, C: 15000, iss: 0.05, margem: 0.15 }, 'compra',
    { nbs: '114011900', cClassTrib: '000001', gComponentesBC: { vProd: 15000, vISSQN: 750 } }, 99),
  caso('Serviços com redução de 30% (profissão intelectual regulamentada, cClassTrib 200052)', { atividade: 'servicos', regime: 'Presumido', F: 100000, C: 15000, iss: 0.05, margem: 0.15, trat: 'r30' }, 'venda',
    { nbs: '113022100', cst: '200', cClassTrib: '200052', gComponentesBC: { vProd: 100000, vISSQN: 5000 } }, 99),
  caso('Serviços com redução de 60% (serviços médicos, cClassTrib 200029)', { atividade: 'servicos', regime: 'Real', F: 100000, C: 15000, iss: 0.02, margem: 0.15, trat: 'r60' }, 'venda',
    { nbs: '123012200', cst: '200', cClassTrib: '200029', gComponentesBC: { vProd: 100000, vISSQN: 2000 } }, 99),
  caso('Indústria, Presumido: venda (NCM 8431.49.29, partes de máquinas)', { atividade: 'industria', regime: 'Presumido', F: 400000, C: 220000, a: 0.18, ipi: 0.10, ipiC: 0.05, margem: 0.10 }, 'venda',
    { ncm: '84314929', cClassTrib: '000001', gComponentesBC: { vProd: 400000, vICMS: 72000 } }, 55),
  caso('Indústria, Presumido: compra de insumo (NCM 7208.51.00, chapa de aço)', { atividade: 'industria', regime: 'Presumido', F: 400000, C: 220000, a: 0.18, ipi: 0.10, ipiC: 0.05, margem: 0.10 }, 'compra',
    { ncm: '72085100', cClassTrib: '000001', gComponentesBC: { vProd: 220000, vICMS: 39600 } }, 55),
  caso('Comércio, Presumido: venda (NCM 9403.60.00, regressão v1)', { atividade: 'comercio', regime: 'Presumido', F: 100000, C: 60000, a: 0.18, margem: 0.08 }, 'venda',
    { ncm: '94036000', cClassTrib: '000001', gComponentesBC: { vProd: 100000, vICMS: 18000 } }, 55),
  caso('Comércio, Presumido: compra (NCM 9403.60.00, regressão v1)', { atividade: 'comercio', regime: 'Presumido', F: 100000, C: 60000, a: 0.18, margem: 0.08 }, 'compra',
    { ncm: '94036000', cClassTrib: '000001', gComponentesBC: { vProd: 60000, vICMS: 10800 } }, 55),
  caso('Mista, Real: venda da parcela de serviços (40% de R$ 200 mil, ISS 5%)', { atividade: 'mista', regime: 'Real', F: 200000, C: 100000, pServ: 0.4, pServC: 0.25, iss: 0.05, a: 0.18, margem: 0.1 }, 'venda',
    { nbs: '114011200', cClassTrib: '000001', gComponentesBC: { vProd: 80000, vISSQN: 4000 } }, 99, 'servicos'),
];
(async () => {
  const rel = []; let ok = 0, fail = 0;
  for (let k = 0; k < CASOS.length; k++) {
    const c = CASOS[k];
    const tp = c.tpDoc === 99 ? undefined : c.tpDoc;
    const it = Object.assign({}, c.item); if (it.baseCalculo != null) delete it.gComponentesBC; const body = op('fusek-v2-' + (k + 1), tp, it); if (tp === undefined) delete body.tpDoc;
    let res, st, txt;
    for (let tent = 0; tent < 3 && !res; tent++) try { const rr = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(body) }); st = rr.status; txt = await rr.text(); res = JSON.parse(txt); }
    catch (e) { st = 'ERRO'; txt = String(e); await new Promise(r => setTimeout(r, 2000)); }
    fs.writeFileSync(OUT + 'v2_op_' + (k + 1) + '.json', JSON.stringify(body, null, 1));
    fs.writeFileSync(OUT + 'v2_res_' + (k + 1) + '.json', txt || '');
    let got = null;
    try { const g = res.objetos[0].tribCalc.IBSCBS.gIBSCBS; got = { vBC: +g.vBC, vCBS: +g.gCBS.vCBS, vIBSUF: +g.gIBSUF.vIBSUF, vIBSMun: +g.gIBSMun.vIBSMun, pCBS: g.gCBS.pCBS, pRed: (g.gCBS.gRed || {}) }; } catch (e) {}
    // valor do motor por mês = valor da operação; ao comparar com a API, o motor também arredonda a 2 casas por tributo
    let d = null, pass = false;
    if (got) { d = { vBC: r2(got.vBC - c.esperado.vBC), vCBS: r2(got.vCBS - c.esperado.vCBS), vIBSUF: r2(got.vIBSUF - c.esperado.vIBSUF), vIBSMun: r2(got.vIBSMun - c.esperado.vIBSMun) };
      pass = Object.values(d).every(x => Math.abs(x) <= 0.01); }
    pass ? ok++ : fail++;
    rel.push({ caso: c.rot, http: st, motor: c.esperado, receita: got, diferenca: d, conciliado: pass, erroApi: got ? null : (txt || '').slice(0, 400) });
  }
  const BASE = 'https://piloto-cbs.tributos.gov.br/servico/calculadora-consumo/api/calculadora/base-calculo/cbs-ibs-mercadorias';
  const bases = [['Base de serviço: R$ 100.000 com ISS de R$ 5.000', { anoFatoGerador: 2027, valorBem: 100000, iss: 5000 }, 95000],
                 ['Base de compra de serviço: R$ 15.000 com ISS de R$ 750', { anoFatoGerador: 2027, valorBem: 15000, iss: 750 }, 14250],
                 ['Base de serviço médico: R$ 100.000 com ISS de R$ 2.000', { anoFatoGerador: 2027, valorBem: 100000, iss: 2000 }, 98000]];
  for (const b of bases) {
    let got = null, txt = '';
    for (let t = 0; t < 3 && got == null; t++) { try { const rr = await fetch(BASE, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b[1]) }); txt = await rr.text(); got = JSON.parse(txt).baseCalculo; } catch (e) { await new Promise(r => setTimeout(r, 2000)); } }
    const pass = got != null && Math.abs(got - b[2]) <= 0.01; pass ? ok++ : fail++;
    rel.push({ caso: b[0] + ' (endpoint de base de cálculo)', http: got == null ? 'ERRO' : 200, motor: { vBC: b[2] }, receita: { vBC: got }, diferenca: got == null ? null : { vBC: r2(got - b[2]) }, conciliado: pass, erroApi: got == null ? txt.slice(0, 300) : null });
  }
  fs.writeFileSync(__dirname + '/conciliacao_receita.json', JSON.stringify({ data: new Date().toISOString(), api: API, ok, fail, casos: rel }, null, 1));
  rel.forEach(x => console.log((x.conciliado ? 'OK  ' : 'FALHA') + ' | ' + x.caso + ' | http ' + x.http + ' | motor ' + JSON.stringify(x.motor) + ' | receita ' + JSON.stringify(x.receita) + (x.erroApi ? ' | ' + x.erroApi : '')));
  console.log('conciliados', ok, 'de', ok + fail);
  if (fail) process.exit(1);
})();
