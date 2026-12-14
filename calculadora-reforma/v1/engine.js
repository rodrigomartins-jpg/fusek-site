var FusekEngine = (function () {
  'use strict';
  var P = {
    cbs27: 0.104, ibs27: 0.001, cbs_ref27: 0.105,
    cbs33: 0.105, ibs33_base: 0.177, ibs33_alto: 0.187,
    pc_cum: 0.0365, pc_nc: 0.0925, red60: 0.60,
    dia_med: 15, venc_icms: 20, venc_pc: 25, venc_das: 20, venc_ibscbs: 30,
    ap_pedido: 30, ress_I: 30, ress_II: 60, ress_III: 180,
    sn_forn_rbt12: 1200000, sn_forn_nom: 0.107, sn_forn_pd: 22500,
    sn_icms_share: 0.335, sn_cbs27_share: 0.1533, sn_ibs27_share: 0.0017,
    sn_cbs33_share: 0.155, sn_ibs33_share: 0.335
  };
  P.sn_forn_alef = (P.sn_forn_rbt12 * P.sn_forn_nom - P.sn_forn_pd) / P.sn_forn_rbt12;
  var CBS27_PADRAO = 0.104, CBS27_ALTERNATIVA = 0.112;

  // (limite, nominal, PD, PIS, COFINS, ICMS) atual; partilha 2027 (CBS, IBS, ICMS); 2033 (CBS, IBS)
  var ANEXO_I = [
    [180000, 0.04, 0, 0.0276, 0.1274, 0.34, 0.1533, 0.0017, 0.34, 0.155, 0.34],
    [360000, 0.073, 5940, 0.0276, 0.1274, 0.34, 0.1533, 0.0017, 0.34, 0.155, 0.34],
    [720000, 0.095, 13860, 0.0276, 0.1274, 0.335, 0.1533, 0.0017, 0.335, 0.155, 0.335],
    [1800000, 0.107, 22500, 0.0276, 0.1274, 0.335, 0.1533, 0.0017, 0.335, 0.155, 0.335],
    [3600000, 0.143, 87300, 0.0276, 0.1274, 0.335, 0.1533, 0.0017, 0.335, 0.155, 0.335]
  ];
  var LIMITE_SIMPLES = ANEXO_I[ANEXO_I.length - 1][0];

  function dv(venc) { return (30 - P.dia_med) + venc; }
  function ncg(flows) { var t = 0; flows.forEach(function (f) { t += f[2] * f[0] * f[1]; }); return t / 30; }
  function pick(i, d) { return Object.assign({}, i, d); }

  function regular(i) {
    var F = i.F, C = i.C, a = i.a, ae = i.ae, st = i.st, m = i.m, z = i.z, r = i.r, s = i.s, D = i.D;
    var PMR = i.PMR, PMP = i.PMP, cum = i.regime === 'Presumido', o = {};
    o.icms_deb = a * F * (1 - st);
    o.icms_cred_reg = ae * C * (1 - s) * (1 - st);
    o.icms_cred_sn = C * s * (1 - st) * P.sn_forn_alef * P.sn_icms_share;
    o.icms_cred = o.icms_cred_reg + o.icms_cred_sn;
    o.icms_liq = Math.max(0, o.icms_deb - o.icms_cred);
    o.pc_base_deb = (1 - m) * (F - o.icms_deb);
    if (cum) { o.pc_deb = P.pc_cum * o.pc_base_deb; o.pc_base_cred = 0; o.pc_cred = 0; }
    else {
      o.pc_deb = P.pc_nc * o.pc_base_deb;
      o.pc_base_cred = (1 - m) * (C - o.icms_cred) + D;
      o.pc_cred = P.pc_nc * o.pc_base_cred;
    }
    o.pc_liq = Math.max(0, o.pc_deb - o.pc_cred);
    o.T_atual = o.icms_liq + o.pc_liq;
    var fr = 1 - z - P.red60 * r; o.fr = fr;
    o.b27_v = F - o.icms_deb;
    o.b27_c = C * (1 - s) - o.icms_cred_reg;
    [['cbs', P.cbs27], ['ibs', P.ibs27]].forEach(function (x) {
      var t = x[0], al = x[1];
      o[t + '27_deb'] = al * fr * o.b27_v;
      o[t + '27_cr_reg'] = al * fr * o.b27_c;
      o[t + '27_cr_sn'] = C * s * P.sn_forn_alef * P['sn_' + t + '27_share'];
      o[t + '27_cr_D'] = al * D;
      o[t + '27_cr'] = o[t + '27_cr_reg'] + o[t + '27_cr_sn'] + o[t + '27_cr_D'];
      o[t + '27_liq'] = Math.max(0, o[t + '27_deb'] - o[t + '27_cr']);
    });
    o.T_2027 = o.icms_liq + o.cbs27_liq + o.ibs27_liq;
    [['b', P.ibs33_base], ['a', P.ibs33_alto]].forEach(function (y) {
      var sc = y[0], ibs = y[1];
      o.b33_v = F; o.b33_c = C * (1 - s);
      [['cbs', P.cbs33], ['ibs', ibs]].forEach(function (x) {
        var t = x[0], al = x[1], k = t + '33' + sc;
        o[k + '_deb'] = al * fr * F;
        o[k + '_cr_reg'] = al * fr * o.b33_c;
        o[k + '_cr_sn'] = C * s * P.sn_forn_alef * P['sn_' + t + '33_share'];
        o[k + '_cr_D'] = al * D;
        o[k + '_cr'] = o[k + '_cr_reg'] + o[k + '_cr_sn'] + o[k + '_cr_D'];
        o[k + '_liq'] = Math.max(0, o[k + '_deb'] - o[k + '_cr']);
      });
      o['T_2033' + sc] = o['cbs33' + sc + '_liq'] + o['ibs33' + sc + '_liq'];
    });
    var Di = dv(P.venc_icms), Dp = dv(P.venc_pc), Db = dv(P.venc_ibscbs);
    o.flows_atual = [[o.icms_deb + o.pc_deb, PMR, 1], [o.icms_cred + o.pc_cred, PMP, -1], [o.icms_liq, Di, -1], [o.pc_liq, Dp, -1]];
    var d27 = o.cbs27_deb + o.ibs27_deb, c27 = o.cbs27_cr + o.ibs27_cr, n27 = o.cbs27_liq + o.ibs27_liq;
    o.flows_2027 = [[o.icms_deb + d27, PMR, 1], [o.icms_cred + c27, PMP, -1], [o.icms_liq, Di, -1], [n27, Db, -1]];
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

  function simples(i) {
    var F = i.F, C = i.C, s = i.s, st = i.st, b2b = i.b2b, a = i.a, ae = i.ae, PMR = i.PMR, PMP = i.PMP, o = {};
    var rbt = (i.rbt12 != null) ? i.rbt12 : 12 * F; o.rbt12 = rbt;
    var fx = null, idx = -1;
    for (var q = 0; q < ANEXO_I.length; q++) { if (rbt <= ANEXO_I[q][0]) { fx = ANEXO_I[q]; idx = q; break; } }
    if (!fx) { var e = new Error('RBT12 acima do limite das faixas 1 a 5 do Simples Nacional'); e.code = 'SIMPLES_FAIXA6'; throw e; }
    o.faixa = idx + 1;
    var nom = fx[1], pd = fx[2], pis = fx[3], cof = fx[4], icms = fx[5], cbs27 = fx[6], ibs27 = fx[7], icms27 = fx[8], cbs33 = fx[9], ibs33 = fx[10];
    o.alef = (rbt * nom - pd) / rbt;
    o.das = F * o.alef;
    o.cons_atual = o.das * ((pis + cof) + (1 - st) * icms);
    o.cons_2027 = o.das * (cbs27 + ibs27 + (1 - st) * icms27);
    o.cons_2033 = o.das * (cbs33 + ibs33);
    o.credito_cliente_27_por_1000 = 1000 * o.alef * (cbs27 + ibs27);
    o.credito_cliente_27_mes = b2b * F * o.alef * (cbs27 + ibs27);
    o.credito_cliente_33_mes = b2b * F * o.alef * (cbs33 + ibs33);
    o.credito_regular_27_mes = b2b * (P.cbs27 + P.ibs27) * (F - a * F);
    o.h_das = o.das * (1 - cbs27 - ibs27);
    o.h_icms_das = o.das * icms27;
    o.h_base_v = F - o.h_icms_das;
    o.h_icms_dest_c = ae * C * (1 - s);
    o.h_base_c = C * (1 - s) - o.h_icms_dest_c;
    o.h_deb = (P.cbs27 + P.ibs27) * o.h_base_v;
    o.h_cr = (P.cbs27 + P.ibs27) * o.h_base_c + C * s * P.sn_forn_alef * (P.sn_cbs27_share + P.sn_ibs27_share);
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

  function precoSemTrava(i, ano, cen) {
    var cfg = CEN[cen], mode = cfg[0], comp = cfg[1], kpt = cfg[2];
    var F = i.F, C = i.C, a = i.a, ae = i.ae, st = i.st, s = i.s, mg = i.margem;
    var o0 = regular(i), fr = o0.fr, r, fi, sfx;
    if (ano === '2027') { r = P.cbs27 + P.ibs27; fi = 1; sfx = '27'; }
    else { r = P.cbs33 + (ano === '2033b' ? P.ibs33_base : P.ibs33_alto); fi = 0; sfx = '33' + ano.slice(-1); }
    var phi = r * fr * (1 - a * (1 - st) * fi), kc = r * fr * (1 - ae * (1 - st) * fi), m = 1 - a * (1 - st) * fi;
    var R0 = mg * F, opex = F - C - o0.T_atual - R0;
    var Cp = (comp === 'nota' && mode !== 'A') ? C * (s + (1 - s) / (1 + kc)) : C;
    function run(N) {
      var o = regular(pick(i, { F: N, C: Cp }));
      var icms = fi ? o.icms_liq : 0.0;
      var cr_sn = o['cbs' + sfx + '_cr_sn'] + o['ibs' + sfx + '_cr_sn'];
      return { R: N - Cp - icms + cr_sn - opex, o: o, icms: icms, cr_sn: cr_sn };
    }
    var RF = run(F).R;
    var m_num = (run(F + 1000).R - RF) / 1000;
    var nonlinear = Math.abs(m_num - m) > 1e-7;
    var N_N;
    if (!nonlinear) N_N = F + (R0 - RF) / m;
    else {
      var lo = 0, hi = Math.max(10 * F, 1);
      while (run(hi).R < R0 && hi < 1e15) hi *= 2;
      for (var it = 0; it < 200; it++) { var mid = (lo + hi) / 2; if (run(mid).R < R0) lo = mid; else hi = mid; }
      N_N = (lo + hi) / 2; m = m_num;
    }
    var G_N = N_N * (1 + phi), N, G;
    if (mode === 'A') { N = F; G = F * (1 + phi); }
    else { G = F + kpt * (G_N - F); N = G / (1 + phi); }
    var res = run(N), o = res.o, icms = res.icms, cr_sn = res.cr_sn;
    var cbs = o['cbs' + sfx + '_liq'], ibs = o['ibs' + sfx + '_liq'];
    var deb = o['cbs' + sfx + '_deb'] + o['ibs' + sfx + '_deb'];
    var cr_reg = o['cbs' + sfx + '_cr_reg'] + o['ibs' + sfx + '_cr_reg'], cr_D = o['cbs' + sfx + '_cr_D'] + o['ibs' + sfx + '_cr_D'];
    var Rc = G - (Cp + cr_reg + cr_D) - icms - (cbs + ibs) - opex;
    var out = { G: G, N: N, Cp: Cp, phi: phi, m: m, RF: RF, N_N: N_N, G_N: G_N, deb: deb, cr: cr_reg + cr_sn + cr_D, cr_reg: cr_reg, cr_sn: cr_sn,
      ibscbs_liq: cbs + ibs, icms_liq: icms, opex: opex, R: res.R, R0: R0, dR: res.R - mg * F, dR_pct: R0 ? (res.R - R0) / R0 : 0, preco_var: G / F - 1,
      carga_total: icms + cbs + ibs, chk: res.R - Rc, nonlinear: nonlinear, saldo_credor_ibscbs: (deb < cr_reg + cr_sn + cr_D), det: o, cbs_liq: cbs, ibs_liq: ibs, cr_D: cr_D };
    if (mode === 'A' && ano === '2027') out.prova_A = o0.pc_liq + cr_sn;
    return out;
  }
  function preco(i, ano, cen) { return precoSemTrava(i, ano, cen); }

  function hibrido(i, cen) {
    var F = i.F, C = i.C, s = i.s, ae = i.ae, mg = i.margem;
    var o = simples(i), alef = o.alef, fx = ANEXO_I[o.faixa - 1], sh_ci = fx[6] + fx[7], sh_icms = fx[8];
    var reg = cen === 'PERM' ? 0 : 1;
    var cfg = CEN[cen === 'PERM' ? 'NEU' : cen], mode = cfg[0], comp = cfg[1], kpt = cfg[2];
    var r = reg * (P.cbs27 + P.ibs27);
    var phi = r * (1 - alef * sh_icms), kc = r * (1 - ae), m = 1 - alef * (1 - reg * sh_ci);
    var R0 = mg * F, opex = F - C - F * alef - R0;
    var Cp = (comp === 'nota' && mode !== 'A') ? C * (s + (1 - s) / (1 + kc)) : C;
    function run(N) {
      var das = N * alef * (1 - reg * sh_ci), icms_das = N * alef * sh_icms * reg;
      var deb = r * (N - icms_das), base_c = Cp * (1 - s) - ae * Cp * (1 - s);
      var cr_reg = r * base_c, cr_sn = Cp * s * P.sn_forn_alef * (P.sn_cbs27_share + P.sn_ibs27_share) * reg;
      var liq = Math.max(0, deb - cr_reg - cr_sn);
      return { R: N - Cp - das + cr_sn - opex, das: das, icms_das: icms_das, deb: deb, cr_reg: cr_reg, cr_sn: cr_sn, liq: liq, base_c: base_c };
    }
    var RF = run(F).R, N_N = F + (R0 - RF) / m, G_N = N_N * (1 + phi), N, G;
    if (mode === 'A') { N = F; G = F * (1 + phi); } else { G = F + kpt * (G_N - F); N = G / (1 + phi); }
    var x = run(N), Rc = G - (Cp + x.cr_reg) - x.das - x.liq - opex;
    var out = { G: G, N: N, Cp: Cp, phi: phi, m: m, RF: RF, N_N: N_N, G_N: G_N, deb: x.deb, cr: x.cr_reg + x.cr_sn, cr_sn: x.cr_sn, cr_reg: x.cr_reg, das: x.das, icms_das: x.icms_das,
      ibscbs_liq: x.liq, opex: opex, R: x.R, R0: R0, dR: x.R - R0, dR_pct: R0 ? (x.R - R0) / R0 : 0, preco_var: G / F - 1,
      carga_total: reg ? x.icms_das + x.liq : o.cons_atual, chk: x.R - Rc, saldo_credor_ibscbs: reg ? (x.deb < x.cr_reg + x.cr_sn) : false, base_c: x.base_c, alef: alef };
    if (mode === 'A' && reg) out.prova_A = F * alef * sh_ci + x.cr_sn;
    return out;
  }

  function linhas(i, ano, cen, modo, opt) {
    opt = opt || {}; cen = cen || 'NEU'; modo = modo || 'sem';
    var cred_t = opt.cred_t == null ? null : opt.cred_t, theta = opt.theta == null ? 1.0 : opt.theta, ress = opt.ress || 'II';
    var PMR = i.PMR, PMP = i.PMP, Di = dv(P.venc_icms), Dp = dv(P.venc_pc), Db = dv(P.venc_ibscbs);
    var L = { I: P.ress_I, II: P.ress_II, III: P.ress_III }[ress] + (30 - P.dia_med) + P.ap_pedido;
    if (modo === 'atual') {
      var o = regular(i);
      return [['Recebimento de clientes (bruto)', 'Vendas com ICMS e PIS/Cofins por dentro', i.F, PMR],
              ['Pagamento a fornecedores (bruto)', 'Compras com ICMS na nota', -i.C, PMP],
              ['Recolhimento de tributos', 'ICMS líquido', -o.icms_liq, Di],
              ['Recolhimento de tributos', 'PIS/Cofins líquido', -o.pc_liq, Dp]];
    }
    var p = preco(i, ano, cen), deb = p.deb, cr = p.cr, liq = p.ibscbs_liq;
    var ln = [['Recebimento de clientes (bruto)', 'Preço pago pelo cliente (IBS/CBS por fora)', p.G, PMR],
              ['Pagamento a fornecedores (bruto)', 'Nota de compra com IBS/CBS por fora', -(p.Cp + p.cr_reg), PMP]];
    if (ano === '2027') ln.push(['Recolhimento de tributos', 'ICMS líquido', -p.icms_liq, Di]);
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

  return { P: P, CEN: CEN, ANEXO_I: ANEXO_I, LIMITE_SIMPLES: LIMITE_SIMPLES, CBS27_PADRAO: CBS27_PADRAO, CBS27_ALTERNATIVA: CBS27_ALTERNATIVA, CASOS: CASOS,
    regular: regular, simples: simples, preco: preco, hibrido: hibrido, linhas: linhas, ncg_l: ncg_l, caixa_por_data: caixa_por_data, v4: v4, v4_simples: v4_simples, dv: dv };
})();
