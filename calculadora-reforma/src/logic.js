
/* APP:START */
var FusekCalc = (function () {
  'use strict';
  var E = FusekEngine;
  var ROT_ATIV = { comercio: 'Comércio', servicos: 'Serviços', industria: 'Indústria', mista: 'Comércio e serviços' };

  function limiteCor(loss, ref, temMargem, F) {
    if (loss <= -0.5) return 'alivio';
    if (loss < 0.5) return 'neutro';
    if (temMargem && ref > 0) { var x = loss / ref; return x <= 0.05 ? 'verde' : x <= 0.20 ? 'amarelo' : 'vermelho'; }
    var pp = loss / F * 100; return pp <= 0.5 ? 'verde' : pp <= 2 ? 'amarelo' : 'vermelho';
  }
  function corCaixa(dias) { return Math.abs(dias) <= 1 ? 'verde' : Math.abs(dias) <= 3 ? 'amarelo' : 'vermelho'; }

  // entrada da interface -> entrada do motor
  // Operação mista: a parcela de serviços na receita (pServ) e nas compras (pServC)
  // são estimativas do usuário. Sem uma das duas, não há cálculo.
  function montarEntrada(inp) {
    var at = inp.atividade || 'comercio';
    var g, cg;
    if (at === 'mista') {
      if (inp.pServ == null || inp.pServC == null) {
        var falta = new Error('Operação mista: informe a parcela de serviços na receita e nas compras.');
        falta.code = 'MISTA_SPLIT';
        throw falta;
      }
      g = 1 - inp.pServ;
      cg = 1 - inp.pServC;
    } else if (at === 'servicos') {
      g = 0;
      cg = 0;
    } else {
      g = 1;
      cg = 1;
    }
    var temBens = g > 0, temServ = g < 1, ind = at === 'industria';
    var a = inp.a == null ? 0.18 : inp.a;
    var trat = inp.trat || 'padrao', pt = inp.pTrat == null ? 1 : inp.pTrat;
    return {
      atividade: at, regime: inp.regime, F: inp.F, C: inp.C, g: g, cg: cg,
      a: temBens ? a : 0, ae: temBens ? (inp.ae == null ? a : inp.ae) : 0,
      iss: temServ ? (inp.iss == null ? 0.05 : inp.iss) : 0, isc: null,
      p: ind ? (inp.ipi == null ? 0.05 : inp.ipi) : 0, pe: ind ? (inp.ipiC == null ? (inp.ipi == null ? 0.05 : inp.ipi) : inp.ipiC) : 0, zfm: ind && !!inp.zfm,
      st: temBens ? (inp.st || 0) : 0, m: inp.m || 0,
      z: trat === 'zero' ? pt : 0, r: trat === 'r60' ? pt : 0, r30: trat === 'r30' ? pt : 0,
      credMix: at === 'comercio', s: inp.s || 0, D: inp.D || 0,
      PMR: inp.PMR == null ? 30 : inp.PMR, PMP: inp.PMP == null ? 30 : inp.PMP,
      b2b: inp.b2b == null ? 0 : inp.b2b, margem: inp.margem != null ? inp.margem : 0, rbt12: inp.rbt12,
      folha12: inp.folha12, enq: inp.enq || 'FR'
    };
  }

  function casoRegular(inp, i) {
    var nota = inp.premissa === 'nota', prim = nota ? 'NEU_AP' : 'NEU', zero = nota ? 'B2' : 'B1';
    var o0 = E.regular(i), pr = {};
    ['NEU', 'NEU_AP', 'B2', 'B1', 'A'].forEach(function (c) { pr[c] = E.preco(i, '2027', c); });
    var ncgAtual = E.ncg_l(E.linhas(i, null, 'NEU', 'atual'));
    var ncg27 = E.ncg_l(E.linhas(i, '2027', prim, 'sem'));
    var p = pr[prim];
    var hoje = { ICMS: o0.icms_liq, ISS: o0.iss, 'PIS/Cofins': o0.pc_liq, IPI: o0.ipi_liq };
    var f27 = { ICMS: p.icms_liq, ISS: p.iss, IPI: p.ipi_liq, CBS: p.cbs_liq, IBS: p.ibs_liq };
    var ind33 = { b: E.preco(i, '2033b', prim), a: E.preco(i, '2033a', prim) };
    return { kind: 'regular', i: i, o0: o0, prim: prim, zero: zero, pr: pr, p: p, ncgAtual: ncgAtual, ncg27: ncg27,
      dNcg: ncg27 - ncgAtual, dNcgDias: (ncg27 - ncgAtual) / (i.F / 30), hoje: hoje, f27: f27,
      T_atual: o0.T_atual_ipi, T_27: p.carga_total + p.ipi_liq, ind33: ind33, saldoCredor: p.saldo_credor_ibscbs };
  }

  function casoSimples(inp, i) {
    var s = E.simples(i), hib = {};
    ['PERM', 'NEU', 'NEU_AP', 'B2', 'B1', 'A'].forEach(function (c) { hib[c] = E.hibrido(i, c); });
    var prim = inp.premissa === 'nota' ? 'NEU_AP' : 'NEU', zero = inp.premissa === 'nota' ? 'B2' : 'B1';
    var rbt = s.rbt12, fatorR = (i.folha12 != null && rbt > 0) ? i.folha12 / rbt : null;
    return { kind: 'simples', i: i, s: s, hib: hib, prim: prim, zero: zero, fatorR: fatorR,
      ncgH: E.ncg_l([[hib[prim].G, i.PMR, 1]]) };
  }

  function calcular(inp) {
    E.P.cbs27 = E.CBS27_PADRAO;
    var i = montarEntrada(inp);
    var temMargem = inp.margem !== null && inp.margem !== undefined;
    var c = inp.regime === 'Simples' ? casoSimples(inp, i) : casoRegular(inp, i);
    return { inp: inp, i: i, temMargem: temMargem, ref: c, rotAtiv: ROT_ATIV[i.atividade] };
  }

  function efeito(inp, caso, k) {
    var i = caso.i, nota = inp.premissa === 'nota';
    E.CEN.KX = ['K', nota ? 'nota' : 'base', k];
    var p = caso.kind === 'simples' ? E.hibrido(i, 'KX') : E.preco(i, '2027', 'KX');
    var R0 = i.margem * i.F, loss = -p.dR;
    var cor = limiteCor(loss, R0, inp.margem !== null && inp.margem !== undefined, i.F);
    return { G: p.G, preco_var: p.preco_var, R: p.R, dR: p.dR, dR_pct: R0 ? p.dR / R0 : 0, dR_pp: p.dR / i.F * 100, cor: cor, R0: R0 };
  }

  return { calcular: calcular, efeito: efeito, limiteCor: limiteCor, corCaixa: corCaixa, montarEntrada: montarEntrada, ROT_ATIV: ROT_ATIV };
})();
/* APP:END */
