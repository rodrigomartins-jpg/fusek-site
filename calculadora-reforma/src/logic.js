/* APP:START */
var FusekCalc = (function () {
  'use strict';
  var E = FusekEngine;
  var ROT_ATIV = { comercio: 'Comércio', servicos: 'Serviços', industria: 'Indústria', mista: 'Comércio e serviços' };

  // 0 é valor. null, undefined e string vazia são campo em branco.
  function informado(v) { return v !== null && v !== undefined && v !== ''; }

  // Catálogo mostrado na opção "Usar valores de referência neste cenário".
  // Só entra no cálculo o item cujo campo ficou em branco e a pessoa marcou a opção.
  var ROTULO = {
    a: 'ICMS nas vendas 18%',
    ae: 'ICMS nas compras 18%',
    iss: 'ISS 5%',
    isc: 'ISS nas compras de serviço 5%',
    ipi: 'IPI nas vendas 5%',
    ipiC: 'IPI nas compras 5%',
    st: 'ICMS-ST 0%',
    m: 'PIS/Cofins monofásico 0%',
    s: 'compras de fornecedores do Simples 0%',
    D: 'outras despesas com crédito R$ 0',
    b2b: 'vendas para empresas 50%',
    pTrat: 'parcela com o tratamento 100%',
    rbt12: 'receita de 12 meses igual a 12 vezes o faturamento',
    enq: 'enquadramento pelo Fator R',
    PMR: 'prazo de recebimento de 30 dias',
    PMP: 'prazo de pagamento de 30 dias'
  };
  function valorRef(key, inp) {
    if (key === 'rbt12') return informado(inp.F) ? 12 * inp.F : null;
    if (key === 'enq') return 'FR';
    if (key === 'pServC') {
      var at = inp.atividade || 'comercio';
      if (at === 'servicos') return 1;
      if (at === 'mista') return 0.5;
      return 0;
    }
    var fix = { a: 0.18, ae: 0.18, iss: 0.05, isc: 0.05, ipi: 0.05, ipiC: 0.05, st: 0, m: 0, s: 0, D: 0, b2b: 0.5, pTrat: 1, PMR: 30, PMP: 30 };
    return fix[key];
  }
  function rotuloPServC(inp) { return 'parcela das compras com serviços ' + Math.round(valorRef('pServC', inp) * 100) + '%'; }

  function limiteCor(loss, ref, temMargem, F) {
    if (loss <= -0.5) return 'alivio';
    if (loss < 0.5) return 'neutro';
    if (temMargem && ref > 0) { var x = loss / ref; return x <= 0.05 ? 'verde' : x <= 0.20 ? 'amarelo' : 'vermelho'; }
    var pp = loss / F * 100; return pp <= 0.5 ? 'verde' : pp <= 2 ? 'amarelo' : 'vermelho';
  }
  function corCaixa(dias) { return Math.abs(dias) <= 1 ? 'verde' : Math.abs(dias) <= 3 ? 'amarelo' : 'vermelho'; }

  function perfil(inp) {
    var at = inp.atividade || 'comercio';
    var sn = inp.regime === 'Simples';
    var pServ = informado(inp.pServ) ? inp.pServ : null;
    var pServCInfo = informado(inp.pServC) ? inp.pServC : null;
    var pServC = pServCInfo != null ? pServCInfo : valorRef('pServC', inp);
    var bensVenda = at === 'comercio' || at === 'industria' || (at === 'mista' && pServ !== 0);
    var servVenda = at === 'servicos' || (at === 'mista' && pServ !== 1 && pServ !== 0 ? true : at === 'mista' && pServ > 0);
    if (at === 'servicos') { bensVenda = false; servVenda = true; }
    if (at === 'comercio' || at === 'industria') { bensVenda = true; servVenda = false; }
    if (at === 'mista') {
      bensVenda = pServ == null ? true : pServ < 1;
      servVenda = pServ == null ? true : pServ > 0;
    }
    var bensCompra = pServC != null && pServC < 1;
    var servCompra = pServC != null && pServC > 0;
    return { at: at, sn: sn, ind: at === 'industria', serv: at === 'servicos' || at === 'mista', bensVenda: bensVenda, servVenda: servVenda, bensCompra: bensCompra, servCompra: servCompra };
  }

  // Campos cujo valor muda preço, tributo ou resultado. Prazo não entra: o caixa espera à parte.
  function requisitos(inp) {
    var p = perfil(inp), list = [], trat = inp.trat || 'padrao';
    function add(key, quando) { if (quando) list.push({ key: key, rotulo: ROTULO[key] }); }
    add('pServ', p.at === 'mista');
    list.push({ key: 'pServC', rotulo: rotuloPServC(inp) });
    add('a', p.bensVenda && !p.sn);
    add('ae', p.bensCompra);
    add('iss', p.servVenda && !p.sn);
    add('isc', p.servCompra);
    add('ipi', p.ind && !p.sn);
    add('ipiC', p.ind && !p.sn);
    add('st', p.bensVenda);
    add('m', p.bensVenda);
    add('s', true);
    add('D', !p.sn);
    add('b2b', p.sn);
    add('rbt12', p.sn);
    add('enq', p.sn && p.serv);
    add('pTrat', trat !== 'padrao');
    if (p.sn && p.serv) {
      var enq = informado(inp.enq) ? inp.enq : (inp.referencia ? 'FR' : null);
      if (enq === 'FR') list.push({ key: 'folha12', rotulo: 'Folha de salários dos últimos 12 meses' });
    }
    return list;
  }

  function catalogo(inp) {
    return requisitos(inp).filter(function (r) { return r.key !== 'folha12' && r.key !== 'pServ'; }).map(function (r) { return r.rotulo; }).concat(['prazos de 30 dias']);
  }

  function linhaReferencias(usados) {
    if (!usados.length) return '';
    var outros = usados.filter(function (u) { return u.key !== 'PMR' && u.key !== 'PMP'; });
    var prazos = usados.filter(function (u) { return u.key === 'PMR' || u.key === 'PMP'; });
    if (!outros.length && prazos.length === 2) return 'Prazos de 30 dias, valores de referência.';
    var partes = outros.map(function (u) { return u.rotulo; });
    if (prazos.length === 2) partes.push('prazos de 30 dias');
    else prazos.forEach(function (u) { partes.push(u.rotulo); });
    return 'Valores de referência neste cenário: ' + partes.join(', ') + '.';
  }

  function preparar(inp) {
    var src = Object.assign({}, inp);
    var usados = [];
    if (!informado(src.pServC) && src.referencia) {
      src.pServC = valorRef('pServC', src);
      usados.push({ key: 'pServC', rotulo: rotuloPServC(src) });
    }
    var guard = 0;
    while (src.referencia && guard++ < 4) {
      var mudou = false;
      requisitos(src).forEach(function (r) {
        if (r.key === 'folha12' || r.key === 'pServ' || r.key === 'pServC') return;
        if (!informado(src[r.key])) {
          var v = valorRef(r.key, src);
          if (v != null) { src[r.key] = v; usados.push({ key: r.key, rotulo: r.rotulo }); mudou = true; }
        }
      });
      if (!mudou) break;
    }
    ['PMR', 'PMP'].forEach(function (key) {
      if (!informado(src[key]) && src.referencia) {
        src[key] = valorRef(key, src);
        usados.push({ key: key, rotulo: ROTULO[key] });
      }
    });
    var faltas = requisitos(src).filter(function (r) { return !informado(src[r.key]); });
    return { src: src, usados: usados, faltas: faltas, semPrazo: !informado(src.PMR) || !informado(src.PMP) };
  }

  function montarEntrada(prep) {
    var src = prep.src;
    var at = src.atividade || 'comercio';
    if (at === 'mista' && (!informado(src.pServ) || !informado(src.pServC))) {
      var falta = new Error('Operação mista: informe a parcela de serviços na receita e nas compras.');
      falta.code = 'MISTA_SPLIT';
      falta.faltas = prep.faltas || [];
      throw falta;
    }
    if (prep.faltas && prep.faltas.length) {
      var e = new Error('Informe o valor ou use os valores de referência.');
      e.code = 'FALTA_DADO';
      e.faltas = prep.faltas;
      throw e;
    }
    if (src.regime === 'Simples' && informado(src.rbt12) && src.rbt12 <= 0) {
      var ez = new Error('Receita dos últimos 12 meses: informe um valor maior que zero.');
      ez.code = 'RBT12_ZERO';
      throw ez;
    }
    var g = at === 'servicos' ? 0 : at === 'mista' ? 1 - src.pServ : 1;
    var cg = 1 - src.pServC;
    if (src.regime === 'Simples') {
      var stInf = informado(src.st) ? src.st : 0;
      var mInf = informado(src.m) ? src.m : 0;
      if (stInf > 1e-9 && mInf > 1e-9) {
        var ei = new Error('ICMS-ST e monofásico estão preenchidos juntos. A calculadora não sabe quanto de uma parcela também é a outra. Deixe uma delas em zero.');
        ei.code = 'INTERSECAO';
        throw ei;
      }
      if (stInf > g + 1e-9) {
        var es = new Error('A parcela com ICMS-ST não pode passar da parcela de mercadorias na receita.');
        es.code = 'ST_ACIMA';
        throw es;
      }
    }
    var temBens = g > 0, temServ = g < 1, ind = at === 'industria';
    var trat = src.trat || 'padrao';
    var pt = informado(src.pTrat) ? src.pTrat : 0;
    return {
      atividade: at, regime: src.regime, F: src.F, C: src.C, g: g, cg: cg,
      a: temBens && informado(src.a) ? src.a : 0,
      ae: cg > 0 && informado(src.ae) ? src.ae : 0,
      iss: temServ && informado(src.iss) ? src.iss : 0,
      isc: cg < 1 && informado(src.isc) ? src.isc : 0,
      p: ind && informado(src.ipi) ? src.ipi : 0,
      pe: ind && informado(src.ipiC) ? src.ipiC : 0,
      zfm: ind && !!src.zfm,
      st: temBens && informado(src.st) ? src.st : 0,
      m: temBens && informado(src.m) ? src.m : 0,
      z: trat === 'zero' ? pt : 0, r: trat === 'r60' ? pt : 0, r30: trat === 'r30' ? pt : 0,
      credMix: at === 'comercio',
      s: informado(src.s) ? src.s : 0,
      D: informado(src.D) ? src.D : 0,
      PMR: informado(src.PMR) ? src.PMR : 0,
      PMP: informado(src.PMP) ? src.PMP : 0,
      b2b: informado(src.b2b) ? src.b2b : 0,
      margem: informado(src.margem) ? src.margem : 0,
      rbt12: src.rbt12,
      folha12: src.folha12,
      enq: src.enq,
      __semPrazo: prep.semPrazo
    };
  }

  function casoRegular(inp, i) {
    var nota = inp.premissa === 'nota', prim = nota ? 'NEU_AP' : 'NEU', zero = nota ? 'B2' : 'B1';
    var o0 = E.regular(i), pr = {};
    ['NEU', 'NEU_AP', 'B2', 'B1', 'A'].forEach(function (c) { pr[c] = E.preco(i, '2027', c); });
    var semPrazo = !!i.__semPrazo;
    var ncgAtual = null, ncg27 = null, dNcg = null, dNcgDias = null;
    if (!semPrazo) {
      ncgAtual = E.ncg_l(E.linhas(i, null, 'NEU', 'atual'));
      ncg27 = E.ncg_l(E.linhas(i, '2027', prim, 'sem'));
      dNcg = ncg27 - ncgAtual;
      dNcgDias = dNcg / (i.F / 30);
    }
    var p = pr[prim];
    var hoje = { ICMS: o0.icms_liq, ISS: o0.iss, 'PIS/Cofins': o0.pc_liq, IPI: o0.ipi_liq };
    var f27 = { ICMS: p.icms_liq, ISS: p.iss, IPI: p.ipi_liq, CBS: p.cbs_liq, IBS: p.ibs_liq };
    var ind33 = { b: E.preco(i, '2033b', prim), a: E.preco(i, '2033a', prim) };
    return { kind: 'regular', i: i, o0: o0, prim: prim, zero: zero, pr: pr, p: p, ncgAtual: ncgAtual, ncg27: ncg27,
      dNcg: dNcg, dNcgDias: dNcgDias, hoje: hoje, f27: f27,
      T_atual: o0.T_atual_ipi, T_27: p.carga_total + p.ipi_liq, ind33: ind33, saldoCredor: p.saldo_credor_ibscbs };
  }

  function casoSimples(inp, i) {
    var s = E.simples(i), hib = {};
    ['PERM', 'NEU', 'NEU_AP', 'B2', 'B1', 'A'].forEach(function (c) { hib[c] = E.hibrido(i, c); });
    var prim = inp.premissa === 'nota' ? 'NEU_AP' : 'NEU', zero = inp.premissa === 'nota' ? 'B2' : 'B1';
    var rbt = s.rbt12, fatorR = (informado(i.folha12) && rbt > 0) ? i.folha12 / rbt : null;
    return { kind: 'simples', i: i, s: s, hib: hib, prim: prim, zero: zero, fatorR: fatorR,
      ncgH: i.__semPrazo ? null : E.ncg_l([[hib[prim].G, i.PMR, 1]]) };
  }

  function calcular(inp) {
    E.P.cbs27 = E.CBS27_PADRAO;
    var prep = preparar(inp);
    var i = montarEntrada(prep);
    var temMargem = informado(inp.margem);
    var c = inp.regime === 'Simples' ? casoSimples(inp, i) : casoRegular(inp, i);
    var opex = c.kind === 'regular' ? c.p.opex : c.hib[c.prim].opex;
    var bloqueio = '';
    if (temMargem && opex < -0.5) bloqueio = 'Compras, tributos e margem somam mais que o faturamento. A despesa operacional implícita fica negativa. Ajuste os valores.';
    else if (c.kind === 'regular' && informado(inp.D) && opex >= -0.5 && inp.D > opex + 0.5) bloqueio = 'Outras despesas com crédito superam a despesa operacional implícita. Confira se compras e despesas não se repetem.';
    var linha = linhaReferencias(prep.usados);
    return { inp: inp, i: i, temMargem: temMargem, ref: c, rotAtiv: ROT_ATIV[i.atividade], semPrazo: prep.semPrazo, referencias: prep.usados, linhaReferencias: linha, bloqueio: bloqueio };
  }

  function efeito(inp, caso, k) {
    var i = caso.i, nota = inp.premissa === 'nota';
    E.CEN.KX = ['K', nota ? 'nota' : 'base', k];
    var p = caso.kind === 'simples' ? E.hibrido(i, 'KX') : E.preco(i, '2027', 'KX');
    var R0 = i.margem * i.F, loss = -p.dR;
    var cor = limiteCor(loss, R0, informado(inp.margem), i.F);
    return { G: p.G, preco_var: p.preco_var, R: p.R, dR: p.dR, dR_pct: R0 ? p.dR / R0 : 0, dR_pp: p.dR / i.F * 100, cor: cor, R0: R0 };
  }

  return { calcular: calcular, efeito: efeito, limiteCor: limiteCor, corCaixa: corCaixa, montarEntrada: function (inp) { return montarEntrada(preparar(inp)); }, preparar: preparar, requisitos: requisitos, catalogo: catalogo, linhaReferencias: linhaReferencias, informado: informado, ROT_ATIV: ROT_ATIV, ROTULO: ROTULO };
})();
/* APP:END */
