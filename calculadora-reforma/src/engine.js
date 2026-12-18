
/* ENGINE:START */
/* Fušek, Calculadora da Reforma Tributária v2: motor de cálculo.
   Generaliza o motor v1 (comércio) para serviços, indústria e operação mista.
   Com atividade = comércio e campos novos no padrão, as fórmulas são as da v1 (regressão em testes/). */
var FusekEngine = (function () {
  'use strict';
  var P = {
    cbs27: 0.104, ibs27: 0.001, cbs_ref27: 0.105,
    cbs33: 0.105, ibs33_base: 0.177, ibs33_alto: 0.187,
    pc_cum: 0.0365, pc_nc: 0.0925, red60: 0.60, red30: 0.30,
    dia_med: 15, venc_icms: 20, venc_pc: 25, venc_das: 20, venc_ibscbs: 30, venc_iss: 10, venc_ipi: 25,
    ap_pedido: 30, ress_I: 30, ress_II: 60, ress_III: 180,
    sn_forn_rbt12: 1200000, sn_forn_nom: 0.107, sn_forn_pd: 22500,
    sn_icms_share: 0.335, sn_cbs27_share: 0.1533, sn_ibs27_share: 0.0017,
    sn_cbs33_share: 0.155, sn_ibs33_share: 0.335,
    // fornecedor de serviços do Simples típico: Anexo III, RBT12 R$ 1,2 mi (4ª faixa)
    snS_nom: 0.16, snS_pd: 35640, snS_cbs27_share: 0.1641, snS_ibs27_share: 0.0019,
    snS_cbs33_share: 0.166, snS_ibs33_share: 0.325,
    fator_r: 0.28
  };
  P.sn_forn_alef = (P.sn_forn_rbt12 * P.sn_forn_nom - P.sn_forn_pd) / P.sn_forn_rbt12;
  P.snS_alef = (P.sn_forn_rbt12 * P.snS_nom - P.snS_pd) / P.sn_forn_rbt12;
  var CBS27_PADRAO = 0.104, CBS27_ALTERNATIVA = 0.112;

  // v1: (limite, nominal, PD, PIS, COFINS, ICMS, CBS27, IBS27, ICMS27, CBS33, IBS33)
  var ANEXO_I = [
    [180000, 0.04, 0, 0.0276, 0.1274, 0.34, 0.1533, 0.0017, 0.34, 0.155, 0.34],
    [360000, 0.073, 5940, 0.0276, 0.1274, 0.34, 0.1533, 0.0017, 0.34, 0.155, 0.34],
    [720000, 0.095, 13860, 0.0276, 0.1274, 0.335, 0.1533, 0.0017, 0.335, 0.155, 0.335],
    [1800000, 0.107, 22500, 0.0276, 0.1274, 0.335, 0.1533, 0.0017, 0.335, 0.155, 0.335],
    [3600000, 0.143, 87300, 0.0276, 0.1274, 0.335, 0.1533, 0.0017, 0.335, 0.155, 0.335]
  ];
  var LIMITE_SIMPLES = 3600000;
  // Tabelas gerais por anexo (LC 123, anexos na redação dos Anexos XVIII a XXII da LC 214/2025, vigência 2027-2028; Anexo III com a LC 227/2026).
  // Cada faixa: lim, nom, pd, partilha hoje {pc, icms, iss, ipi}, partilha 2027 {cbs, ibs, icms, iss, ipi}; cap: teto de ISS de 5% na 5ª faixa.
  function fx(lim, nom, pd, pc, icms, iss, ipi, cbs, ibs, icms27, iss27, ipi27) {
    return { lim: lim, nom: nom, pd: pd, h: { pc: pc, icms: icms, iss: iss, ipi: ipi }, f: { cbs: cbs, ibs: ibs, icms: icms27, iss: iss27, ipi: ipi27 } };
  }
  var ANEXOS = {
    I: { nome: 'Anexo I (comércio)', faixas: ANEXO_I.map(function (x) { return fx(x[0], x[1], x[2], x[3] + x[4], x[5], 0, 0, x[6], x[7], x[8], 0, 0); }) },
    II: { nome: 'Anexo II (indústria)', faixas: [
      fx(180000, 0.045, 0, 0.14, 0.32, 0, 0.075, 0.1385, 0.0015, 0.32, 0, 0.075),
      fx(360000, 0.078, 5940, 0.14, 0.32, 0, 0.075, 0.1385, 0.0015, 0.32, 0, 0.075),
      fx(720000, 0.10, 13860, 0.14, 0.32, 0, 0.075, 0.1385, 0.0015, 0.32, 0, 0.075),
      fx(1800000, 0.112, 22500, 0.14, 0.32, 0, 0.075, 0.1385, 0.0015, 0.32, 0, 0.075),
      fx(3600000, 0.147, 85500, 0.14, 0.32, 0, 0.075, 0.1385, 0.0015, 0.32, 0, 0.075)] },
    III: { nome: 'Anexo III (serviços)', cap: { lim_alef: 0.1492537, pc: 0.2346, cbs: 0.2320, ibs: 0.0026 }, faixas: [
      fx(180000, 0.06, 0, 0.1560, 0, 0.335, 0, 0.1543, 0.0017, 0, 0.335, 0),
      fx(360000, 0.112, 9360, 0.1710, 0, 0.32, 0, 0.1691, 0.0019, 0, 0.32, 0),
      fx(720000, 0.135, 17640, 0.1660, 0, 0.325, 0, 0.1641, 0.0019, 0, 0.325, 0),
      fx(1800000, 0.16, 35640, 0.1660, 0, 0.325, 0, 0.1641, 0.0019, 0, 0.325, 0),
      fx(3600000, 0.21, 125640, 0.1560, 0, 0.335, 0, 0.1543, 0.0017, 0, 0.335, 0)] },
    IV: { nome: 'Anexo IV (serviços com CPP fora do DAS)', cap: { lim_alef: 0.125, pc: 0.3667, cbs: 0.3627, ibs: 0.0040 }, faixas: [
      fx(180000, 0.045, 0, 0.2150, 0, 0.445, 0, 0.2126, 0.0024, 0, 0.445, 0),
      fx(360000, 0.09, 8100, 0.2500, 0, 0.40, 0, 0.2473, 0.0027, 0, 0.40, 0),
      fx(720000, 0.102, 12420, 0.2400, 0, 0.40, 0, 0.2374, 0.0026, 0, 0.40, 0),
      fx(1800000, 0.14, 39780, 0.2300, 0, 0.40, 0, 0.2275, 0.0025, 0, 0.40, 0),
      fx(3600000, 0.22, 183780, 0.2200, 0, 0.40, 0, 0.2176, 0.0024, 0, 0.40, 0)] },
    V: { nome: 'Anexo V (serviços sujeitos ao Fator R)', cap: { lim_alef: 1, pc: 0, cbs: 0, ibs: 0 }, faixas: [
      fx(180000, 0.155, 0, 0.1715, 0, 0.14, 0, 0.1696, 0.0019, 0, 0.14, 0),
      fx(360000, 0.18, 4500, 0.1715, 0, 0.17, 0, 0.1696, 0.0019, 0, 0.17, 0),
      fx(720000, 0.195, 9900, 0.1815, 0, 0.19, 0, 0.1795, 0.0020, 0, 0.19, 0),
      fx(1800000, 0.205, 17100, 0.1915, 0, 0.21, 0, 0.1894, 0.0021, 0, 0.21, 0),
      fx(3600000, 0.23, 62100, 0.1715, 0, 0.235, 0, 0.1696, 0.0019, 0, 0.235, 0)] }
  };

  function dv(venc) { return (30 - P.dia_med) + venc; }
  function ncg(flows) { var t = 0; flows.forEach(function (f) { t += f[2] * f[0] * f[1]; }); return t / 30; }
  function pick(i, d) { return Object.assign({}, i, d); }
  // padrões dos campos novos (v2); com eles, o motor reproduz a v1
  function norm(i) {
    var o = Object.assign({ g: 1, cg: 1, iss: 0, p: 0, pe: 0, zfm: false, r30: 0, credMix: true, issPC: true,
      st: 0, m: 0, z: 0, r: 0, s: 0, D: 0, b2b: 0, margem: 0, atividade: 'comercio' }, i);
    if (o.isc == null) o.isc = o.iss;
    if (o.ae == null) o.ae = o.a;
    return o;
  }

  function regular(i0) {
    var i = norm(i0);
    var F = i.F, C = i.C, a = i.a, ae = i.ae, st = i.st, m = i.m, z = i.z, r = i.r, s = i.s, D = i.D;
    var g = i.g, cg = i.cg, iss = i.iss, isc = i.isc;
    var PMR = i.PMR, PMP = i.PMP, cum = i.regime === 'Presumido', o = {};
    var Fg = g * F, Fs = F - Fg, Cg = cg * C, Cs = C - Cg;
    o.icms_deb = a * Fg * (1 - st);
    o.icms_cred_reg = ae * Cg * (1 - s) * (1 - st);
    o.icms_cred_sn = Cg * s * (1 - st) * P.sn_forn_alef * P.sn_icms_share;
    o.icms_cred = o.icms_cred_reg + o.icms_cred_sn;
    o.icms_liq = Math.max(0, o.icms_deb - o.icms_cred);
    o.iss = iss * Fs;
    o.ipi_deb = i.p * Fg; o.ipi_cred = i.pe * Cg * (1 - s); o.ipi_liq = Math.max(0, o.ipi_deb - o.ipi_cred);
    o.pc_base_deb = (1 - m) * (F - o.icms_deb - (i.issPC ? 0 : o.iss));
    if (cum) { o.pc_deb = P.pc_cum * o.pc_base_deb; o.pc_base_cred = 0; o.pc_cred = 0; }
    else {
      o.pc_deb = P.pc_nc * o.pc_base_deb;
      o.pc_base_cred = (1 - m) * (C - o.icms_cred) + D;
      o.pc_cred = P.pc_nc * o.pc_base_cred;
    }
    o.pc_liq = Math.max(0, o.pc_deb - o.pc_cred);
    o.T_atual = o.icms_liq + o.pc_liq + o.iss;          // tributos que afetam o resultado (IPI é repassado por fora)
    o.T_atual_ipi = o.T_atual + o.ipi_liq;
    var fr = 1 - z - P.red60 * r - P.red30 * i.r30; o.fr = fr;
    var frc = i.credMix ? fr : 1; o.frc = frc;
    o.b27_v = F - o.icms_deb - o.iss;
    o.b27_c = Cg * (1 - s) - o.icms_cred_reg + Cs * (1 - s) * (1 - isc);
    [['cbs', P.cbs27], ['ibs', P.ibs27]].forEach(function (x) {
      var t = x[0], al = x[1];
      o[t + '27_deb'] = al * fr * o.b27_v;
      o[t + '27_cr_reg'] = al * frc * o.b27_c;
      o[t + '27_cr_sn'] = Cg * s * P.sn_forn_alef * P['sn_' + t + '27_share'] + Cs * s * P.snS_alef * P['snS_' + t + '27_share'];
      o[t + '27_cr_D'] = al * D;
      o[t + '27_cr'] = o[t + '27_cr_reg'] + o[t + '27_cr_sn'] + o[t + '27_cr_D'];
      o[t + '27_liq'] = Math.max(0, o[t + '27_deb'] - o[t + '27_cr']);
      o[t + '27_saldo'] = Math.max(0, o[t + '27_cr'] - o[t + '27_deb']);
    });
    o.ipi27_liq = i.zfm ? o.ipi_liq : 0;
    o.T_2027 = o.icms_liq + o.iss + o.cbs27_liq + o.ibs27_liq;
    [['b', P.ibs33_base], ['a', P.ibs33_alto]].forEach(function (y) {
      var sc = y[0], ibs = y[1];
      o.b33_v = F; o.b33_c = C * (1 - s);
      [['cbs', P.cbs33], ['ibs', ibs]].forEach(function (x) {
        var t = x[0], al = x[1], k = t + '33' + sc;
        o[k + '_deb'] = al * fr * F;
        o[k + '_cr_reg'] = al * frc * o.b33_c;
        o[k + '_cr_sn'] = Cg * s * P.sn_forn_alef * P['sn_' + t + '33_share'] + Cs * s * P.snS_alef * P['snS_' + t + '33_share'];
        o[k + '_cr_D'] = al * D;
        o[k + '_cr'] = o[k + '_cr_reg'] + o[k + '_cr_sn'] + o[k + '_cr_D'];
        o[k + '_liq'] = Math.max(0, o[k + '_deb'] - o[k + '_cr']);
        o[k + '_saldo'] = Math.max(0, o[k + '_cr'] - o[k + '_deb']);
      });
      o['T_2033' + sc] = o['cbs33' + sc + '_liq'] + o['ibs33' + sc + '_liq'];
    });
    var Di = dv(P.venc_icms), Dp = dv(P.venc_pc), Db = dv(P.venc_ibscbs), Ds = dv(P.venc_iss), Dx = dv(P.venc_ipi);
    o.flows_atual = [[o.icms_deb + o.pc_deb, PMR, 1], [o.icms_cred + o.pc_cred, PMP, -1], [o.icms_liq, Di, -1], [o.pc_liq, Dp, -1]];
    var d27 = o.cbs27_deb + o.ibs27_deb, c27 = o.cbs27_cr + o.ibs27_cr, n27 = o.cbs27_liq + o.ibs27_liq;
    o.flows_2027 = [[o.icms_deb + d27, PMR, 1], [o.icms_cred + c27, PMP, -1], [o.icms_liq, Di, -1], [n27, Db, -1]];
    if (o.iss) { o.flows_atual.push([o.iss, PMR, 1], [o.iss, Ds, -1]); o.flows_2027.push([o.iss, PMR, 1], [o.iss, Ds, -1]); }
    if (o.ipi_deb || o.ipi_cred) {
      o.flows_atual.push([o.ipi_deb, PMR, 1], [o.ipi_cred, PMP, -1], [o.ipi_liq, Dx, -1]);
      if (i.zfm) o.flows_2027.push([o.ipi_deb, PMR, 1], [o.ipi_cred, PMP, -1], [o.ipi_liq, Dx, -1]);
    }
    var d33 = o.cbs33b_deb + o.ibs33b_deb, c33 = o.cbs33b_cr + o.ibs33b_cr, n33 = o.cbs33b_liq + o.ibs33b_liq;
    o.d33 = d33; o.c33 = c33; o.n33 = n33;
    o.flows_2033 = [[d33, PMR, 1], [c33, PMP, -1], [n33, Db, -1]];
    o.flows_2033_S1 = [[d33, PMR, 1], [d33, PMR, -1], [c33, PMP, -1], [c33, PMP, 1]];
    [['I', P.ress_I], ['II', P.ress_II], ['III', P.ress_III]].forEach(function (x) {
      var L = (30 - P.dia_med) + P.ap_pedido + x[1];
      o['L_' + x[0]] = L;
      o['flows_2033_S2_' + x[0]] = [[d33, PMR, 1], [d33, PMR, -1], [c33, PMP, -1], [c33, PMP + L, 1]];
    });
    Object.keys(o).filter(function (k) { return k.indexOf('flows_') === 0; }).forEach(function (k) { o['ncg_' + k.slice(6)] = ncg(o[k]); });
    return o;
  }

  // ---------- Simples Nacional ----------
  function faixaDe(anexo, rbt) {
    var t = ANEXOS[anexo].faixas;
    for (var q = 0; q < t.length; q++) if (rbt <= t[q].lim) return { fx: t[q], idx: q };
    var e = new Error('RBT12 acima do sublimite de R$ 3,6 milhões (faixas 1 a 5 do Simples Nacional)'); e.code = 'SIMPLES_FAIXA6'; throw e;
  }
  // partilha efetiva de uma faixa, com o teto de ISS de 5% (Anexos III e IV, 5ª faixa)
  function partilha(anexo, f, alef) {
    var cap = ANEXOS[anexo].cap, h = Object.assign({}, f.h), n = Object.assign({}, f.f);
    if (cap && alef > cap.lim_alef && h.iss * alef > 0.05) {
      var k = (alef - 0.05) / alef;
      h.iss = 0.05 / alef; h.pc = k * cap.pc;
      n.iss = 0.05 / alef; n.cbs = k * cap.cbs; n.ibs = k * cap.ibs;
    }
    return { h: h, f: n };
  }
  function anexoServico(i) {
    var e = i.enq || 'FR';
    if (e === 'III' || e === 'IV' || e === 'V') return e;
    if (i.folha12 == null || i.folha12 === '') {
      var ef = new Error('Informe a folha com encargos (FS12). Zero é um valor válido.');
      ef.code = 'FALTA_DADO';
      throw ef;
    }
    var rbt = i.rbt12 != null ? i.rbt12 : 12 * i.F;
    if (!(rbt > 0)) {
      var er = new Error('Informe a receita dos 12 meses de referência.');
      er.code = 'FALTA_DADO';
      throw er;
    }
    // 4 casas no Fator R: 28,00% não oscila por ponto flutuante. Zero digitado continua Anexo V.
    var fr4 = Math.round(i.folha12 * 10000 / rbt);
    return fr4 >= 2800 ? 'III' : 'V';
  }
  // partes da receita no Simples: [{anexo, w}]
  function partesSimples(i) {
    var ativ = i.atividade || 'comercio', g = i.g == null ? 1 : i.g;
    if (ativ === 'comercio') return [{ anexo: 'I', w: 1 }];
    if (ativ === 'industria') return [{ anexo: 'II', w: 1 }];
    if (ativ === 'servicos') return [{ anexo: anexoServico(i), w: 1 }];
    var p = []; if (g > 0) p.push({ anexo: 'I', w: g }); if (g < 1) p.push({ anexo: anexoServico(i), w: 1 - g }); return p;
  }

  function simples(i0) {
    var i = norm(i0);
    var F = i.F, C = i.C, s = i.s, st = i.st, b2b = i.b2b, a = i.a, ae = i.ae, PMR = i.PMR, PMP = i.PMP, o = {};
    var g = i.g, cg = i.cg, iss = i.iss, isc = i.isc, Cg = cg * C, Cs = C - Cg;
    var rbt = (i.rbt12 != null) ? i.rbt12 : 12 * F; o.rbt12 = rbt;
    var partes = partesSimples(i);
    o.partes = partes.map(function (pt) {
      var q = faixaDe(pt.anexo, rbt), f = q.fx, alef = (rbt * f.nom - f.pd) / rbt, sh = partilha(pt.anexo, f, alef);
      return { anexo: pt.anexo, w: pt.w, faixa: q.idx + 1, alef: alef, h: sh.h, f: sh.f };
    });
    var P0 = o.partes[0];
    o.faixa = P0.faixa; o.anexo = P0.anexo;
    o.alef = 0; o.cons_atual = 0; o.cons_2027 = 0; o.cons_2033 = 0; o.sh_ci = 0; o.sh_loc27 = 0; o.ci_alef = 0; o.loc27_alef = 0;
    o.icms_rate = 0; o.iss_rate = 0; o.ipi_rate = 0;
    o.partes.forEach(function (x) {
      o.alef += x.w * x.alef;
      o.ci_alef += x.w * x.alef * (x.f.cbs + x.f.ibs);
      o.icms_rate += x.w * x.alef * x.f.icms;
      o.iss_rate += x.w * x.alef * x.f.iss;
      o.ipi_rate += x.w * x.alef * x.f.ipi;
      o.loc27_alef += x.w * x.alef * (x.f.icms + x.f.iss + x.f.ipi);
    });
    o.das = F * o.alef;
    var mono = Math.min(1, Math.max(0, i.m || 0));
    var stTot = Math.min(1, Math.max(0, i.st || 0));
    var icmsReais = 0, pesoBens = 0;
    o.partes.forEach(function (x) {
      if (x.h.icms > 1e-12) { icmsReais += F * x.w * x.alef * x.h.icms; pesoBens += x.w; }
    });
    o.peso_bens = pesoBens;
    o.mono = mono;
    o.coberto = 1 - mono;
    o.nao_coberto = mono > 1e-9;
    o.intersecao = mono > 1e-9 && stTot > 1e-9;
    o.st_acima = stTot > pesoBens + 1e-9;
    var stSobreBens = (!o.intersecao && !o.st_acima && pesoBens > 0) ? stTot / pesoBens : 0;
    o.partes.forEach(function (x) {
      var dasx = F * x.w * x.alef;
      o.cons_atual += dasx * (x.h.pc + (1 - st) * x.h.icms + x.h.iss + x.h.ipi);
      o.cons_2027 += dasx * (x.f.cbs + x.f.ibs + (1 - st) * x.f.icms + x.f.iss + x.f.ipi);
      o.cons_2033 += dasx * (x.h.pc + x.h.icms + x.h.iss);
    });
    if (o.intersecao || o.st_acima) {
      o.das_icms_st = 0;
      o.das_recolher = null;
    } else if (mono > 1e-9) {
      o.das_icms_st = 0;
      o.das_recolher = F * (1 - mono) * o.alef;
    } else {
      o.das_icms_st = pesoBens > 0 ? icmsReais * stSobreBens : 0;
      o.das_recolher = o.das - o.das_icms_st;
    }
    var r27 = P.cbs27 + P.ibs27;
    o.credito_cliente_27_por_1000 = 1000 * o.ci_alef;
    o.credito_cliente_27_mes = b2b * F * o.ci_alef;
    o.credito_cliente_33_mes = b2b * o.cons_2033;
    o.credito_regular_27_mes = b2b * r27 * (F - a * g * F - iss * (1 - g) * F);
    var fr = 1 - i.z - P.red60 * i.r - P.red30 * i.r30, frc = i.credMix ? fr : 1;
    o.h_das = o.das - F * o.ci_alef;
    o.h_icms_das = F * o.loc27_alef;
    o.h_base_v = F - o.h_icms_das;
    o.h_icms_dest_c = ae * Cg * (1 - s) + isc * Cs * (1 - s);
    o.h_base_c = C * (1 - s) - o.h_icms_dest_c;
    o.h_deb = r27 * fr * o.h_base_v;
    o.h_cr_sn = Cg * s * P.sn_forn_alef * (P.sn_cbs27_share + P.sn_ibs27_share) + Cs * s * P.snS_alef * (P.snS_cbs27_share + P.snS_ibs27_share);
    o.h_cr = r27 * frc * o.h_base_c + o.h_cr_sn;
    o.h_liq = Math.max(0, o.h_deb - o.h_cr);
    o.h_cons = o.h_icms_das + o.h_liq;
    o.h_credito_cliente_mes = b2b * o.h_deb;
    var Dd = dv(P.venc_das), Db = dv(P.venc_ibscbs);
    o.flows_atual = [[o.cons_atual, PMR, 1], [o.cons_atual, Dd, -1]];
    o.flows_2027 = [[o.cons_2027, PMR, 1], [o.cons_2027, Dd, -1]];
    o.flows_h27 = [[o.h_icms_das + o.h_deb, PMR, 1], [o.h_cr, PMP, -1], [o.h_icms_das, Dd, -1], [o.h_liq, Db, -1]];
    Object.keys(o).filter(function (k) { return k.indexOf('flows_') === 0; }).forEach(function (k) { o['ncg_' + k.slice(6)] = ncg(o[k]); });
    return o;
  }

  // Cenários de preço (2027): [modo, compras, k]
  var CEN = { NEU: ['K', 'base', 1.0], NEU_AP: ['K', 'nota', 1.0], B2: ['K', 'nota', 0.0],
              B1: ['K', 'base', 0.0], A: ['A', 'base', 1.0], K50: ['K', 'base', 0.5] };

  function precoSemTrava(i0, ano, cen) {
    var i = norm(i0);
    var cfg = CEN[cen], mode = cfg[0], comp = cfg[1], kpt = cfg[2];
    var F = i.F, C = i.C, a = i.a, ae = i.ae, st = i.st, s = i.s, mg = i.margem, g = i.g, cg = i.cg, iss = i.iss, isc = i.isc;
    var o0 = regular(i), fr = o0.fr, frc = o0.frc, r, fi, sfx;
    if (ano === '2027') { r = P.cbs27 + P.ibs27; fi = 1; sfx = '27'; }
    else { r = P.cbs33 + (ano === '2033b' ? P.ibs33_base : P.ibs33_alto); fi = 0; sfx = '33' + ano.slice(-1); }
    var loc = a * g * (1 - st) * fi + iss * (1 - g) * fi;
    var phi = r * fr * (1 - loc), m = 1 - loc;
    var ipiG = (i.zfm && ano === '2027') ? i.p * g : (i.zfm ? i.p * g : 0);
    var phiG = phi + ipiG;
    var kcg = r * frc * (1 - ae * (1 - st) * fi), kcs = r * frc * (1 - isc * fi);
    var F0 = F * (1 + i.p * g);                       // preço pago pelo cliente hoje (com IPI por fora)
    var R0 = mg * F, opex = F - C - o0.T_atual - R0;
    var Cg = cg * C, Cs = C - Cg, Cp, cgp;
    if (comp === 'nota' && mode !== 'A') { var Cgp = Cg * (s + (1 - s) / (1 + kcg)), Csp = Cs * (s + (1 - s) / (1 + kcs)); Cp = Cgp + Csp; cgp = Cp > 0 ? Cgp / Cp : cg; }
    else { Cp = C; cgp = cg; }
    function run(N) {
      var o = regular(pick(i, { F: N, C: Cp, cg: cgp }));
      var icms = fi ? o.icms_liq : 0.0, issv = fi ? o.iss : 0.0;
      var cr_sn = o['cbs' + sfx + '_cr_sn'] + o['ibs' + sfx + '_cr_sn'];
      return { R: N - Cp - icms - issv + cr_sn - opex, o: o, icms: icms, iss: issv, cr_sn: cr_sn };
    }
    var RF = run(F).R;
    var m_num = (run(F + 1000).R - RF) / 1000;
    var nonlinear = Math.abs(m_num - m) > 1e-7;
    var N_N;
    if (!nonlinear) { N_N = F + (R0 - RF) / m; if (Math.abs(run(N_N).R - R0) > 1e-6 * Math.max(1, F)) nonlinear = true; }   // a extrapolação linear cruzou um ponto de saldo credor de ICMS/IPI
    if (nonlinear) {
      var lo = 0, hi = Math.max(10 * F, 1);
      while (run(hi).R < R0 && hi < 1e15) hi *= 2;
      for (var it = 0; it < 200; it++) { var mid = (lo + hi) / 2; if (run(mid).R < R0) lo = mid; else hi = mid; }
      N_N = (lo + hi) / 2; m = m_num;
    }
    var G_N = N_N * (1 + phiG), N, G;
    if (mode === 'A') { N = F; G = F * (1 + phiG); }
    else { G = F0 + kpt * (G_N - F0); N = G / (1 + phiG); }
    var res = run(N), o = res.o, icms = res.icms, cr_sn = res.cr_sn;
    var cbs = o['cbs' + sfx + '_liq'], ibs = o['ibs' + sfx + '_liq'];
    var deb = o['cbs' + sfx + '_deb'] + o['ibs' + sfx + '_deb'];
    var cr_reg = o['cbs' + sfx + '_cr_reg'] + o['ibs' + sfx + '_cr_reg'], cr_D = o['cbs' + sfx + '_cr_D'] + o['ibs' + sfx + '_cr_D'];
    var ipiV = ipiG * N, ipiC = i.zfm ? i.pe * cgp * Cp * (1 - s) : 0, ipiL = Math.max(0, ipiV - ipiC);
    var Rc = (G - ipiV) - (Cp + cr_reg + cr_D) - icms - res.iss - (cbs + ibs) - opex + (ipiC - ipiC);
    var out = { G: G, N: N, Cp: Cp, phi: phi, phiG: phiG, F0: F0, m: m, RF: RF, N_N: N_N, G_N: G_N, deb: deb, cr: cr_reg + cr_sn + cr_D, cr_reg: cr_reg, cr_sn: cr_sn,
      ibscbs_liq: cbs + ibs, icms_liq: icms, iss: res.iss, ipi_liq: ipiL, ipi_deb: ipiV, ipi_cred: ipiC, opex: opex, R: res.R, R0: R0, dR: res.R - mg * F, dR_pct: R0 ? (res.R - R0) / R0 : 0, preco_var: G / F0 - 1,
      carga_total: icms + res.iss + cbs + ibs, chk: res.R - Rc, nonlinear: nonlinear, saldo_credor_ibscbs: ((o['cbs' + sfx + '_saldo'] || 0) > 0.005 || (o['ibs' + sfx + '_saldo'] || 0) > 0.005), det: o, cbs_liq: cbs, ibs_liq: ibs, cbs_saldo: o['cbs' + sfx + '_saldo'] || 0, ibs_saldo: o['ibs' + sfx + '_saldo'] || 0, cr_D: cr_D };
    if (mode === 'A' && ano === '2027') out.prova_A = o0.pc_liq + cr_sn;
    return out;
  }
  function preco(i, ano, cen) { return precoSemTrava(i, ano, cen); }

  // Simples com IBS/CBS recolhidos por fora (opção do art. 41 da LC 214); PERM = permanência no DAS
  function hibrido(i0, cen) {
    var i = norm(i0);
    var F = i.F, C = i.C, s = i.s, ae = i.ae, mg = i.margem, cg = i.cg, isc = i.isc;
    var o = simples(i), alef = o.alef;
    var reg = cen === 'PERM' ? 0 : 1;
    var cfg = CEN[cen === 'PERM' ? 'NEU' : cen], mode = cfg[0], comp = cfg[1], kpt = cfg[2];
    var fr = 1 - i.z - P.red60 * i.r - P.red30 * i.r30, frc = i.credMix ? fr : 1;
    var r = reg * (P.cbs27 + P.ibs27);
    var ciA = o.ci_alef;
    var taxaSt = F > 0 ? o.das_icms_st / F : 0;
    var locA = Math.max(0, (o.icms_rate || 0) - taxaSt) + (o.iss_rate || 0) + (o.ipi_rate || 0);
    var phi = r * fr * (1 - locA), kcg = r * frc * (1 - ae), kcs = r * frc * (1 - isc), m = 1 - (alef - reg * ciA - taxaSt);
    var R0 = mg * F, opex = F - C - (F * alef - o.das_icms_st) - R0;
    var Cg = cg * C, Cs = C - Cg, Cp, cgp;
    if (comp === 'nota' && mode !== 'A') { var Cgp = Cg * (s + (1 - s) / (1 + kcg)), Csp = Cs * (s + (1 - s) / (1 + kcs)); Cp = Cgp + Csp; cgp = Cp > 0 ? Cgp / Cp : cg; }
    else { Cp = C; cgp = cg; }
    function run(N) {
      var das = N * (alef - reg * ciA - taxaSt), icms_das = N * locA * reg;
      var base_v = N - icms_das;
      var cgN = cgp * Cp, csN = Cp - cgN;
      var base_c = cgN * (1 - s) - ae * cgN * (1 - s) + csN * (1 - s) * (1 - isc);
      function um(rate, shG, shS) {
        var debT = reg * rate * fr * base_v;
        var crRegT = reg * rate * frc * base_c;
        var crSnT = reg * (cgN * s * P.sn_forn_alef * shG + csN * s * P.snS_alef * shS);
        var cred = crRegT + crSnT;
        return { deb: debT, cr: cred, cr_reg: crRegT, cr_sn: crSnT, liq: Math.max(0, debT - cred), saldo: Math.max(0, cred - debT) };
      }
      var cbs = um(P.cbs27, P.sn_cbs27_share, P.snS_cbs27_share);
      var ibs = um(P.ibs27, P.sn_ibs27_share, P.snS_ibs27_share);
      var deb = cbs.deb + ibs.deb, cr_reg = cbs.cr_reg + ibs.cr_reg, cr_sn = cbs.cr_sn + ibs.cr_sn;
      var liq = cbs.liq + ibs.liq;
      return { R: N - Cp - das + cr_sn - opex, das: das, icms_das: icms_das, deb: deb, cr_reg: cr_reg, cr_sn: cr_sn, liq: liq, base_c: base_c, cbs: cbs, ibs: ibs };
    }
    var RF = run(F).R, N_N = F + (R0 - RF) / m, G_N = N_N * (1 + phi), N, G;
    if (mode === 'A') { N = F; G = F * (1 + phi); } else { G = F + kpt * (G_N - F); N = G / (1 + phi); }
    var x = run(N), Rc = G - (Cp + x.cr_reg) - x.das - x.liq - opex;
    var out = { G: G, N: N, Cp: Cp, phi: phi, m: m, RF: RF, N_N: N_N, G_N: G_N, deb: x.deb, cr: x.cr_reg + x.cr_sn, cr_sn: x.cr_sn, cr_reg: x.cr_reg, das: x.das, icms_das: x.icms_das,
      ibscbs_liq: x.liq, opex: opex, R: x.R, R0: R0, dR: x.R - R0, dR_pct: R0 ? (x.R - R0) / R0 : 0, preco_var: G / F - 1,
      carga_total: reg ? x.icms_das + x.liq : o.cons_atual, chk: x.R - Rc, saldo_credor_ibscbs: reg ? (x.cbs.saldo > 0.005 || x.ibs.saldo > 0.005) : false, base_c: x.base_c, alef: alef, cbs: x.cbs, ibs: x.ibs };
    if (mode === 'A' && reg) out.prova_A = F * ciA + x.cr_sn;
    return out;
  }

  function linhas(i0, ano, cen, modo, opt) {
    var i = norm(i0);
    opt = opt || {}; cen = cen || 'NEU'; modo = modo || 'sem';
    var cred_t = opt.cred_t == null ? null : opt.cred_t, theta = opt.theta == null ? 1.0 : opt.theta, ress = opt.ress || 'II';
    var PMR = i.PMR, PMP = i.PMP, Di = dv(P.venc_icms), Dp = dv(P.venc_pc), Db = dv(P.venc_ibscbs), Ds = dv(P.venc_iss), Dx = dv(P.venc_ipi);
    var L = { I: P.ress_I, II: P.ress_II, III: P.ress_III }[ress] + (30 - P.dia_med) + P.ap_pedido;
    if (modo === 'atual') {
      var o = regular(i);
      var ln0 = [['Recebimento de clientes (bruto)', 'Vendas com ICMS/ISS e PIS/Cofins por dentro' + (o.ipi_deb ? ' e IPI por fora' : ''), i.F + o.ipi_deb, PMR],
              ['Pagamento a fornecedores (bruto)', 'Compras com ICMS na nota' + (o.ipi_cred ? ' e IPI' : ''), -(i.C + o.ipi_cred), PMP],
              ['Recolhimento de tributos', 'ICMS líquido', -o.icms_liq, Di],
              ['Recolhimento de tributos', 'PIS/Cofins líquido', -o.pc_liq, Dp]];
      if (o.iss) ln0.push(['Recolhimento de tributos', 'ISS', -o.iss, Ds]);
      if (o.ipi_deb || o.ipi_cred) ln0.push(['Recolhimento de tributos', 'IPI líquido', -o.ipi_liq, Dx]);
      // v1: rótulos de comércio
      if (!o.iss && !o.ipi_deb && !o.ipi_cred) { ln0[0][1] = 'Vendas com ICMS e PIS/Cofins por dentro'; }
      if (i.D) ln0.push(['Pagamento de outras despesas com crédito', 'Valor informado à parte das compras', -i.D, PMP]);
      return ln0;
    }
    var p = preco(i, ano, cen), deb = p.deb, cr = p.cr, liq = p.ibscbs_liq;
    var ln = [['Recebimento de clientes (bruto)', 'Preço pago pelo cliente (IBS/CBS por fora)', p.G, PMR],
              ['Pagamento a fornecedores (bruto)', 'Nota de compra com IBS/CBS por fora', -(p.Cp + p.cr_reg + p.ipi_cred), PMP]];
    if (i.D) ln.push(['Pagamento de outras despesas com crédito', 'Despesa e IBS/CBS destacado na nota', -(i.D + (p.cr_D || 0)), PMP]);
    if (ano === '2027') ln.push(['Recolhimento de tributos', 'ICMS líquido', -p.icms_liq, Di]);
    if (ano === '2027' && p.iss) ln.push(['Recolhimento de tributos', 'ISS', -p.iss, Ds]);
    if (p.ipi_deb || p.ipi_cred) ln.push(['Recolhimento de tributos', 'IPI líquido (Zona Franca de Manaus)', -p.ipi_liq, Dx]);
    if (modo === 'sem') ln.push(['Recolhimento de tributos', 'IBS/CBS líquido (débito menos crédito compensado)', -liq, Db]);
    else {
      var ct = cred_t == null ? Math.max(PMP, PMR) : cred_t;
      ln.push(['Retenção no split', 'Retenção do IBS/CBS na liquidação (débito)', -deb, PMR]);
      if (modo === 'S1') {
        ln.push(['Compensação de crédito (reduz a retenção)', 'Crédito abate a retenção', theta * cr, ct]);
        if (theta < 1) ln.push(['Ressarcimento (art. 39)', 'Parcela do crédito sem compensação', (1 - theta) * cr, PMP + L]);
      } else ln.push(['Ressarcimento (art. 39)', 'Crédito devolvido pelo Fisco', cr, PMP + L]);
    }
    return ln;
  }
  function ncg_l(ln) { var t = 0; ln.forEach(function (x) { t += x[2] * x[3]; }); return t / 30; }
  function caixa_por_data(ln) {
    var d = {}; ln.forEach(function (x) { d[x[3]] = (d[x[3]] || 0) + x[2]; });
    var out = {}; Object.keys(d).map(Number).sort(function (a, b) { return a - b; }).forEach(function (k) { out[k] = d[k]; });
    return out;
  }
  function mapObj(keys, fn) { var o = {}; keys.forEach(function (k) { o[k] = fn(k); }); return o; }

  function v4(i) {
    var cens = Object.keys(CEN), out = { precos: {} };
    ['2027', '2033b', '2033a'].forEach(function (ano) { out.precos[ano] = mapObj(cens, function (c) { return preco(i, ano, c); }); });
    if (i.regime !== 'Simples') {
      out.atual_ncg = ncg_l(linhas(i, null, 'NEU', 'atual'));
      out.ncg27 = mapObj(cens, function (c) { return ncg_l(linhas(i, '2027', c, 'sem')); });
      out.P2 = mapObj(cens, function (c) { return out.ncg27[c] - out.atual_ncg; });
      var sem = mapObj(cens, function (c) { return ncg_l(linhas(i, '2033b', c, 'sem')); });
      out.dS1_2033b = mapObj(cens, function (c) { return ncg_l(linhas(i, '2033b', c, 'S1')) - sem[c]; });
      var vars = [['S1 base (crédito disponível na liquidação)', 'S1', {}],
        ['S1 com defasagem de 15 dias no crédito', 'S1', { cred_t: i.PMP + 15 }],
        ['S1 com defasagem de 30 dias no crédito', 'S1', { cred_t: i.PMP + 30 }],
        ['S1 com falha de consulta (art. 32 §4), devolução em 5 dias corridos', 'S1', { cred_t: i.PMR + 5 }],
        ['S1 com 50% do crédito só por ressarcimento (prazo II)', 'S1', { theta: 0.5 }],
        ['S2 ressarcimento prazo I', 'S2', { ress: 'I' }], ['S2 ressarcimento prazo II', 'S2', { ress: 'II' }], ['S2 ressarcimento prazo III', 'S2', { ress: 'III' }]];
      out.variantes_2033b = {};
      vars.forEach(function (v) { out.variantes_2033b[v[0]] = ncg_l(linhas(i, '2033b', 'NEU', v[1], v[2])) - sem.NEU; });
      out.fluxos = {};
      [['atual', [null, 'NEU', 'atual']], ['2027', ['2027', 'NEU', 'sem']], ['2033_sem', ['2033b', 'NEU', 'sem']], ['2033_S1', ['2033b', 'NEU', 'S1']], ['2033_S2_II', ['2033b', 'NEU', 'S2']]].forEach(function (x) {
        var ln = linhas(i, x[1][0], x[1][1], x[1][2]);
        out.fluxos[x[0]] = { linhas: ln, por_data: caixa_por_data(ln), ncg: ncg_l(ln) };
      });
    }
    return out;
  }
  function v4_simples(i) { return mapObj(['PERM', 'NEU', 'NEU_AP', 'B2', 'B1', 'A', 'K50'], function (c) { return hibrido(i, c); }); }

  var CASOS = {
    C1_Simples: { regime: 'Simples', F: 80000, C: 48000, a: 0.18, ae: 0.18, st: 0, m: 0, z: 0, r: 0, s: 0.10, D: 0, PMR: 20, PMP: 30, b2b: 0.20, margem: 0.08 },
    C2_Presumido: { regime: 'Presumido', F: 100000, C: 60000, a: 0.18, ae: 0.18, st: 0, m: 0, z: 0, r: 0, s: 0, D: 0, PMR: 30, PMP: 30, b2b: 0, margem: 0.08 },
    C3_Real: { regime: 'Real', F: 1500000, C: 1200000, a: 0.18, ae: 0.12, st: 0, m: 0, z: 0, r: 0, s: 0.15, D: 60000, PMR: 45, PMP: 30, b2b: 1, margem: 0.04 }
  };

  return { P: P, CEN: CEN, ANEXO_I: ANEXO_I, ANEXOS: ANEXOS, LIMITE_SIMPLES: LIMITE_SIMPLES, CBS27_PADRAO: CBS27_PADRAO, CBS27_ALTERNATIVA: CBS27_ALTERNATIVA, CASOS: CASOS,
    regular: regular, simples: simples, preco: preco, hibrido: hibrido, linhas: linhas, ncg_l: ncg_l, caixa_por_data: caixa_por_data, v4: v4, v4_simples: v4_simples, dv: dv,
    partesSimples: partesSimples, anexoServico: anexoServico, norm: norm };
})();
/* ENGINE:END */
