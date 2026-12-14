
(function () {
  'use strict';
  var E = FusekEngine, K = FusekCalc;
  var CTA_URL = 'https://wa.me/5511918985095?text=Ol%C3%A1%2C%20fiz%20uma%20simula%C3%A7%C3%A3o%20na%20calculadora%20da%20Reforma%20Tribut%C3%A1ria%20da%20Fu%C5%A1ek%20e%20gostaria%20de%20falar%20com%20um%20especialista.';
  var $ = function (id) { return document.getElementById(id); };

  // ---------- formatação brasileira ----------
  function num(x, d) { return x.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d }); }
  function arred(x) { var ax = Math.abs(x), p = ax >= 1000 ? 100 : 10; return Math.round(x / p) * p; }
  function brl100(x) { var v = arred(x); return (v < 0 ? '-' : '') + 'R$ ' + num(Math.abs(v), 0); }
  function brl100s(x) { var v = arred(x); return v === 0 ? 'R$ 0' : (v < 0 ? '-' : '+') + 'R$ ' + num(Math.abs(v), 0); }
  function brl0(x) { var v = Math.round(x); return (v < 0 ? '-' : '') + 'R$ ' + num(Math.abs(v), 0); }
  function pct(x, d) { return num(x * 100, d == null ? 1 : d) + '%'; }
  function varTxt(x, dif) { if (Math.abs(dif) < 1) return 'Sem reajuste'; return Math.abs(x) < 0.001 ? (x < 0 ? '-' : '+') + num(Math.abs(x) * 100, 2) + '%' : pcts(x); }
  function pcts(x, d) { var t = num(Math.abs(x) * 100, d == null ? 1 : d); return (Math.abs(x) < 0.0005 ? '' : x < 0 ? '-' : '+') + t + '%'; }
  function diasS(x) { var v = Math.abs(x) < 0.05 ? 0 : x; return (v < 0 ? '-' : v > 0 ? '+' : '') + num(Math.abs(v), 1) + (Math.abs(v) === 1 ? ' dia' : ' dias'); }
  var RE_NUM = /^-?(?:\d+|\d{1,3}(?:\.\d{3})+|\d+,\d+|\d{1,3}(?:\.\d{3})+,\d+|\d+\.\d{1,2})$/;
  function parseNum(s) {
    if (s == null) return { v: null, ok: true, vazio: true };
    s = String(s).replace(/\u00a0/g, ' ').trim().replace(/^R\$\s*/, '').replace(/\s*%$/, '').replace(/\s+/g, '');
    if (!s) return { v: null, ok: true, vazio: true };
    if (!RE_NUM.test(s)) return { v: null, ok: false, bruto: s };
    var neg = s.charAt(0) === '-'; if (neg) s = s.slice(1);
    var t;
    if (s.indexOf(',') >= 0) t = s.replace(/\./g, '').replace(',', '.');
    else if (/^\d{1,3}(?:\.\d{3})+$/.test(s)) t = s.replace(/\./g, '');
    else t = s;
    var v = parseFloat(t); if (!isFinite(v)) return { v: null, ok: false, bruto: s };
    return { v: neg ? -v : v, ok: true, vazio: false };
  }

  // ---------- campos visíveis conforme atividade e regime ----------
  function contexto() {
    var at = $('atividade').value, rg = $('regime').value, sn = rg === 'Simples';
    var bens = at !== 'servicos', serv = at === 'servicos' || at === 'mista';
    var pscEl = $('pServC'), pscRaw = pscEl ? parseNum(pscEl.value) : { v: null, vazio: true };
    var psc = pscRaw.vazio || pscRaw.v == null ? null : pscRaw.v / 100;
    var pscEfetivo = psc == null ? (at === 'servicos' ? 1 : at === 'mista' ? 0.5 : 0) : psc;
    var pServEl = $('pServ'), pServRaw = pServEl ? parseNum(pServEl.value) : { vazio: true };
    var pServPct = pServRaw.vazio || pServRaw.v == null ? null : pServRaw.v / 100;
    var bensVenda = at === 'comercio' || at === 'industria' || (at === 'mista' && (pServPct == null || pServPct < 1));
    var v = {
      icms: !sn && (at === 'comercio' || at === 'industria'), iss: !sn && at === 'servicos', issc: pscEfetivo > 0, pserv: at === 'mista',
      folha: sn && serv && $('enq').value === 'FR', b2bv: sn && (at === 'comercio' || at === 'industria'),
      ptrat: $('trat').value !== 'padrao', icmsc: pscEfetivo < 1, st: bensVenda, mono: bensVenda, ipi: at === 'industria' && !sn, desp: !sn, rbt: sn, enq: sn && serv
    };
    v.b2br = sn && !v.b2bv; v.icmsR = bens && !v.icms && !sn; v.issR = !sn && at === 'mista';
    return { at: at, rg: rg, sn: sn, bens: bens, serv: serv, vis: v };
  }
  function aplicarVisibilidade() {
    var c = contexto();
    Array.prototype.forEach.call(document.querySelectorAll('[data-vis]'), function (el) { el.hidden = !c.vis[el.getAttribute('data-vis')]; });
    var hf = { comercio: 'Valor cobrado dos clientes hoje, com ICMS e PIS/Cofins incluídos.', servicos: 'Valor das notas de serviço hoje, com ISS e PIS/Cofins incluídos.',
      industria: 'Valor dos produtos hoje, com ICMS e PIS/Cofins incluídos e sem o IPI.', mista: 'Total de vendas e serviços hoje, com os tributos incluídos.' };
    var hc = { comercio: 'Mercadorias para revenda e serviços contratados de empresas no mês, pelo valor das notas. Aluguel não entra aqui.', servicos: 'Serviços, software e materiais comprados de empresas no mês. Folha de salários e aluguel não entram aqui.',
      industria: 'Matérias-primas, embalagens e serviços de empresas no mês, pelo valor das notas, sem o IPI. Aluguel não entra aqui.', mista: 'Mercadorias, materiais e serviços comprados de empresas no mês. Folha de salários e aluguel não entram aqui.' };
    $('hFat').textContent = c.sn ? 'Receita do mês. A alíquota do DAS sai da receita dos últimos 12 meses.' : hf[c.at];
    $('hCompras').textContent = hc[c.at];
    var hMonoSn = $('hMonoSn');
    if (hMonoSn) hMonoSn.hidden = !c.sn;
    if (c.sn && c.serv && $('enq').value === 'FR') { var f12 = $('folha12'); f12.parentElement.parentElement.hidden = false; }
    atualizarCatalogo();
  }
  function atualizarCatalogo() {
    var box = $('referenciaLista');
    if (!box) return;
    var on = $('referencia').checked;
    box.hidden = !on;
    if (!on) return;
    var c = contexto();
    var itens = K.catalogo({ atividade: c.at, regime: c.rg, trat: $('trat').value, referencia: true, pServ: val('pServ'), pServC: val('pServC'), F: val('faturamento') });
    box.textContent = 'Preenche só o que estiver em branco: ' + itens.join(', ') + '.';
  }

  function val(id) { var el = $(id); if (!el || campoOculto(el)) return null; return parseNum(el.value).v; }
  var MSG_SPLIT = {
    pServ: 'Informe o percentual de serviços na receita. A estimativa é sua.',
    pServC: 'Informe o percentual de serviços nas compras. A estimativa é sua.'
  };
  function setInline(id, msg) {
    var el = $('erro-' + id), input = $(id);
    if (!el) return;
    if (msg) {
      el.hidden = false;
      el.textContent = msg;
      if (input) { input.classList.add('campo-erro'); input.setAttribute('aria-invalid', 'true'); }
    } else {
      el.hidden = true;
      el.textContent = '';
      if (input) { input.classList.remove('campo-erro'); input.removeAttribute('aria-invalid'); }
    }
  }
  function limparInline() {
    Array.prototype.forEach.call(document.querySelectorAll('.inline-erro'), function (el) { el.hidden = true; el.textContent = ''; });
    Array.prototype.forEach.call(document.querySelectorAll('.campo-erro'), function (el) { el.classList.remove('campo-erro'); el.removeAttribute('aria-invalid'); });
  }
  var MSG_CAMPO = 'Informe o valor ou use os valores de referência.';
  var CAMPO_ID = {
    a: function (c) { return c.vis.icms ? 'icmsInterno' : 'icmsInternoR'; },
    ae: function () { return 'icmsCompras'; },
    iss: function (c) { return c.vis.iss ? 'iss' : 'issR'; },
    isc: function () { return 'issC'; },
    ipi: function () { return 'ipi'; },
    ipiC: function () { return 'ipiC'; },
    st: function () { return 'st'; },
    m: function () { return 'mono'; },
    s: function () { return 'forn'; },
    D: function () { return 'despesas'; },
    b2b: function (c) { return c.vis.b2bv ? 'b2bV' : 'b2bR'; },
    rbt12: function () { return 'rbt12'; },
    enq: function () { return 'enq'; },
    pTrat: function () { return 'pTrat'; },
    pServ: function () { return 'pServ'; },
    pServC: function () { return 'pServC'; },
    folha12: function () { return 'folha12'; },
    PMR: function () { return 'pmr'; },
    PMP: function () { return 'pmp'; }
  };
  function splitMistaPendente() {
    limparInline();
    if ($('atividade').value !== 'mista') return false;
    var falta = false;
    ['pServ', 'pServC'].forEach(function (id) {
      if (parseNum($(id).value).vazio) { setInline(id, MSG_SPLIT[id]); falta = true; }
    });
    return falta;
  }
  function campoOculto(el) { for (var n = el; n && n.nodeType === 1; n = n.parentElement) { if (n.hidden) return true; } return false; }
  var PCTS = ['icmsInterno', 'iss', 'pServ', 'pServC', 'margem', 'pTrat', 'icmsInternoR', 'issR', 'icmsCompras', 'st', 'mono', 'ipi', 'ipiC'];
  var ROT = { faturamento: 'Faturamento mensal', compras: 'Compras e serviços de empresas', icmsInterno: 'ICMS nas vendas', iss: 'ISS do município', pServ: 'Parcela da receita com serviços', pServC: 'Parcela das compras com serviços',
    folha12: 'Folha de salários dos últimos 12 meses', margem: 'Margem operacional', pmr: 'Prazo médio de recebimento', pmp: 'Prazo médio de pagamento', pTrat: 'Parcela das vendas com o tratamento escolhido',
    icmsInternoR: 'ICMS nas vendas', issR: 'ISS do município', icmsCompras: 'ICMS nas compras', st: 'Vendas com ICMS-ST', mono: 'Vendas com PIS/Cofins monofásico', ipi: 'IPI nas vendas', ipiC: 'IPI nas compras',
    despesas: 'Outras despesas com direito a crédito', rbt12: 'Receita dos últimos 12 meses' };

  function lerEntrada() {
    var c = contexto(), e = [];
    Object.keys(ROT).forEach(function (id) {
      var el = $(id); if (!el || campoOculto(el)) return;
      var r = parseNum(el.value);
      if (!r.ok) e.push(ROT[id] + ': informe apenas números, como 1.234,56.');
      else if (r.v != null && r.v < 0 && id !== 'margem') e.push(ROT[id] + ': informe um valor igual ou maior que zero.');
      else if (r.v != null && PCTS.indexOf(id) >= 0 && r.v > 100) e.push(ROT[id] + ': informe um percentual entre 0 e 100.');
    });
    var p = function (id) { var v = val(id); return v == null ? null : v / 100; };
    var sel = function (id) { var el = $(id); if (!el || campoOculto(el) || el.value === '') return null; var n = parseFloat(el.value); return isFinite(n) ? n / 100 : null; };
    var a = c.vis.icms ? p('icmsInterno') : p('icmsInternoR');
    var iss = c.vis.iss ? p('iss') : p('issR');
    var b2bEl = c.vis.b2bv ? 'b2bV' : (c.vis.b2br ? 'b2bR' : null);
    var inp = { atividade: c.at, regime: c.rg, F: val('faturamento'), C: val('compras'), a: a, ae: p('icmsCompras'), iss: iss, isc: p('issC'), pServ: p('pServ'), pServC: p('pServC'),
      folha12: val('folha12'), enq: $('enq').value, margem: p('margem'), PMR: val('pmr'), PMP: val('pmp'), trat: $('trat').value, pTrat: p('pTrat'),
      b2b: b2bEl ? sel(b2bEl) : null, s: sel('forn'), st: p('st'), m: p('mono'), ipi: p('ipi'), ipiC: p('ipiC'), zfm: c.vis.ipi && $('zfm').checked,
      D: val('despesas'), rbt12: val('rbt12'), premissa: document.querySelector('input[name="premissa"]:checked').value, referencia: $('referencia').checked };
    if (!e.length) {
      if (!(inp.F > 0)) e.push('Informe o faturamento mensal.');
      if (inp.C == null) e.push('Informe as compras e serviços de empresas no mês (pode ser zero).');
      if (inp.C != null && inp.F > 0 && inp.C > inp.F * 1.5) e.push('As compras superam 150% do faturamento. Confira os valores.');
      [iss, inp.isc].forEach(function (issU) {
        if (issU != null && issU !== 0 && (issU < 0.02 || issU > 0.05)) e.push('ISS do município: informe entre 2% e 5% (LC 116/2003, arts. 8º e 8º-A).');
      });
      if (inp.rbt12 != null && inp.rbt12 <= 0) e.push('Receita dos últimos 12 meses: informe um valor maior que zero.');
      else if (inp.rbt12 != null && inp.rbt12 > E.LIMITE_SIMPLES) e.push('A receita de 12 meses supera R$ 3,6 milhões. Acima desse sublimite, ICMS e ISS são recolhidos fora do DAS, situação que esta calculadora não cobre.');
    }
    return { inp: inp, erros: e };
  }

  // ---------- renderização ----------
  var estado = { res: null, k: null };
  function kpi(t, v, s, cls, vcls) { return '<div class="kpi ' + (cls || '') + '"><div class="kpi-t">' + t + '</div><div class="big ' + (vcls || '') + '">' + v + '</div><div class="kpi-s">' + s + '</div></div>'; }
  function tabela(head, rows) {
    var h = '<div class="tw"><table class="tab-c"><thead><tr>' + head.map(function (x, n) { return '<th' + (n ? ' class="r"' : '') + '>' + x + '</th>'; }).join('') + '</tr></thead><tbody>';
    rows.forEach(function (r) { h += '<tr' + (r.cls ? ' class="' + r.cls + '"' : '') + '>' + r.c.map(function (x, n) { return '<td' + (n ? ' class="r"' : '') + '>' + x + '</td>'; }).join('') + '</tr>'; });
    return h + '</tbody></table></div>';
  }
  function estadoTxt(x) { var v = arred(x); if (v === 0) return 'R$ 0'; return 'R$ ' + num(Math.abs(v), 0) + (v > 0 ? ' de lucro' : ' de prejuízo'); }
  function efeitoTxt(dR, R0, R1, temMargem, F) {
    if (Math.abs(arred(dR)) === 0) return { v: 'Sem mudança', s: 'O resultado mensal permanece o de hoje.', cls: '' };
    var v = (dR < 0 ? 'Queda de ' : 'Aumento de ') + brl100(Math.abs(dR));
    var s = temMargem ? 'por mês: de ' + estadoTxt(R0) + ' para cerca de ' + estadoTxt(R1) + '.' : 'por mês (' + num(Math.abs(dR) / F * 100, 1) + ' p.p. do faturamento). Informe a margem em Refinar para ver o resultado.';
    return { v: v, s: s, cls: dR < 0 ? 'neg' : 'pos' };
  }

  function premissas(res) {
    var c = res.ref, i = res.i, L = [];
    L.push('CBS de 10,4% em 2027: alíquota de referência de 10,5% fixada pela Resolução do Senado nº 61/2026 (DOU de 11/12/2026), menos 0,1 ponto percentual (LC 214/2025, art. 347). IBS de 0,1% em 2027 e 2028: 0,05% estadual e 0,05% municipal (art. 344).');
    L.push('PIS e Cofins extintos em 2027. IPI com alíquota zero a partir de 2027, exceto produtos com industrialização na Zona Franca de Manaus (ADCT, art. 126). ICMS e ISS integrais em 2027 e 2028.');
    L.push('IBS e CBS calculados por fora. ICMS, ISS, PIS, Cofins e IPI não entram na base de cálculo (LC 214, art. 12, § 2º). Crédito pelo valor destacado nas compras de fornecedores do regime regular e, nas compras do Simples, pelo valor pago no DAS (art. 47).');
    if (c.kind === 'regular') {
      L.push('PIS/Cofins de hoje: ' + (i.regime === 'Presumido' ? 'cumulativo de 3,65%, sem créditos' : 'não cumulativo de 9,25%, com crédito sobre compras e despesas informadas') + ', sem o ICMS na base (STF, Tema 69). O ISS foi mantido na base, como na prática atual; o STF excluiu o ISS em 21/10/2026 (Tema 118), com modulação pendente.');
      L.push('Reduções de alíquota (30% e 60%) e alíquota zero mantêm os créditos das compras (LC 214, art. 47, § 10, e art. 52).' + (i.atividade === 'comercio' ? ' No comércio, o crédito das compras acompanha o mesmo tratamento das vendas, porque a mercadoria revendida é a mesma.' : ''));
      L.push('Preço que preserva o resultado: preço ao cliente, com IBS e CBS, que mantém o resultado operacional de hoje. ' + (res.inp.premissa === 'nota' ? 'Premissa escolhida: o fornecedor mantém o valor total da nota.' : 'Premissa padrão: o fornecedor mantém o preço antes de IBS e CBS e soma os tributos por fora.'));
      L.push('Capital de giro: fato gerador médio no dia 15; ICMS no dia 20, PIS/Cofins no dia 25, ISS no dia 10 (São Paulo), IPI no dia 25 e CBS/IBS no último dia útil do mês seguinte. Sem split payment, que não tem cronograma obrigatório em 2027.');
    } else {
      var s = c.s;
      L.push('Simples Nacional: alíquotas e partilha de 2027 e 2028 dos Anexos XVIII a XXII da LC 214/2025 (Anexo III na redação da LC 227/2026). O total do DAS não muda nas faixas 1 a 5; a parcela de PIS e Cofins passa a ser CBS e IBS. Aplicado: ' + s.partes.map(function (p) { return E.ANEXOS[p.anexo].nome + ', ' + p.faixa + 'ª faixa, alíquota efetiva de ' + pct(p.alef, 2); }).join('; ') + (c.fatorR != null ? '; Fator R de ' + pct(c.fatorR, 1) + '.' : '.'));
      L.push('Crédito do cliente: no Simples, o cliente do regime regular aproveita a CBS e o IBS pagos no DAS; recolhendo por fora, aproveita o valor destacado na nota (LC 214, art. 47, § 9º).');
      L.push('Recolhimento por fora: a janela para o 1º semestre de 2027 fechou em 30/10/2026 (Resolução CGSN nº 194/2026, DOU de 28/09/2026, efeito em 01/01/2027). Quem já fez a opção pode cancelá-la até 20/12/2026. A próxima janela é março de 2027, com efeito em julho de 2027, no calendário ordinário de setembro e março (LC 123, art. 13, § 10). O cálculo considera o mesmo faturamento e as mesmas compras.');
      L.push('IBS e CBS recolhidos por fora são apurados em separado e não se compensam entre si (LC 214, art. 47, § 1º, I).');
      L.push('ICMS-ST é um percentual da receita total e só incide sobre mercadoria (LC 123, art. 18, § 4º-A). A parcela com PIS/Cofins monofásico não entra no resultado: a Resolução CGSN nº 190/2026, alterada pela nº 196/2026, não fecha essa parcela nesta calculadora.');
      L.push('O efeito no caixa não é estimado no Simples.');
    }
    L.push('Fora do escopo: MEI, Imposto Seletivo, regimes específicos (combustíveis, serviços financeiros, imóveis, planos de saúde, entre outros), benefícios fiscais, DIFAL, exportação, IRPJ, CSLL e encargos sobre a folha. Saldo credor de IBS e CBS não é tratado como recebimento no mês.');
    L.push('2033 entra só como ordem de grandeza. As alíquotas de CBS e IBS desse ano ainda não estão fixadas. A indicação usa CBS de 10,5% e IBS entre 17,7% e 18,7%.');
    L.push('Valores de referência, usados só quando a pessoa marca essa opção e deixa o campo em branco: ICMS 18% nas vendas e nas compras, ISS 5% nas vendas e nas compras de serviço, IPI 5% nas vendas e nas compras, ICMS-ST 0%, PIS/Cofins monofásico 0%, compras de fornecedores do Simples 0%, outras despesas com crédito R$ 0, vendas para empresas 50%, parcela com redução de alíquota 100%, receita de 12 meses igual a 12 vezes o faturamento, enquadramento pelo Fator R e prazos de 30 dias. A parcela das compras com serviços usa 0% no comércio e na indústria, 100% em serviços e 50% na operação mista. O que foi digitado, inclusive zero, permanece. Margem em branco não vira zero na leitura do lucro. A divisão de serviços na receita da operação mista não tem referência.');
    L.push('O crédito de compra de um fornecedor do Simples usa um perfil fixo: comércio no Anexo I, 4ª faixa; serviço no Anexo III, 4ª faixa.');
    var F = ['<a href="https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp214.htm" target="_blank" rel="noopener noreferrer">LC 214/2025</a>',
      '<a href="https://www.planalto.gov.br/ccivil_03/leis/lcp/lcp123.htm" target="_blank" rel="noopener noreferrer">LC 123/2006</a>',
      '<a href="https://www12.senado.leg.br/noticias/materias/2026/12/09/senado-fixa-em-10-5-a-aliquota-de-referencia-da-cbs-novo-tributo-para-2027" target="_blank" rel="noopener noreferrer">Senado, CBS de 2027</a>',
      '<a href="https://piloto-cbs.tributos.gov.br/servico/calculadora-consumo/calculadora" target="_blank" rel="noopener noreferrer">Calculadora de Tributos da Receita Federal</a>'];
    return '<details class="det premissas"><summary>Premissas e fontes</summary><ul>' + L.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul><p class="nota">Fontes: ' + F.join(' &middot; ') + '. A comparação com a calculadora oficial da Receita Federal conferiu o IBS e a CBS de cada operação e as bases de cálculo. Não inclui o preço, a margem nem o diagnóstico de caixa.</p></details>';
  }

  function sliderHtml(titulo) {
    return '<div class="k-box"><label for="kSlider" class="k-l">' + titulo + '</label>' +
      '<div class="k-row"><input id="kSlider" type="range" min="0" max="100" step="5" value="' + (estado.k == null ? 50 : Math.round(estado.k * 100)) + '"><output id="kOut" class="k-out">' + (estado.k == null ? 50 : Math.round(estado.k * 100)) + '%</output></div>' +
      '<div class="k-presets">' + [0, 25, 50, 75, 100].map(function (v) { return '<button type="button" class="chip-btn" data-k="' + v + '">' + v + '%</button>'; }).join('') + '</div>' +
      '<p class="ajuda">0% mantém o preço de hoje; 100% aplica o reajuste que preserva o resultado.</p><div id="kResultado" aria-live="polite"></div></div>';
  }
  function atualizarK(k) {
    estado.k = k; var res = estado.res, c = res.ref, inp = res.inp;
    var e = K.efeito(inp, c, k);
    $('kOut').textContent = Math.round(k * 100) + '%';
    Array.prototype.forEach.call(document.querySelectorAll('.chip-btn'), function (b) { b.classList.toggle('on', +b.getAttribute('data-k') === Math.round(k * 100)); });
    var t = efeitoTxt(e.dR, e.R0, e.R, res.temMargem, c.i.F);
    $('kResultado').innerHTML = '<div class="k-res cor-' + e.cor + '"><div class="k-res-t">Preço ao cliente: ' + brl100(e.G) + ' por mês (' + pcts(e.preco_var) + ')</div><div class="k-res-v">' + t.v + '</div><div class="k-res-s">' + t.s + '</div></div>';
  }

  var SALDO = 'Neste cenário o crédito supera o débito. O saldo fica acumulado e não volta no mês.';
  function render(res) {
    var c = res.ref, i = res.i, F = i.F, out = '';
    if (res.linhaReferencias) out += '<p class="usados">' + res.linhaReferencias + '</p>';
    if (res.bloqueio) {
      out += '<p class="usados">' + res.bloqueio + '</p>';
      out += premissas(res);
      $('resultadoCorpo').innerHTML = out;
      return;
    }
    if (c.kind === 'regular') {
      var p = c.p, z = c.pr[c.zero], F0 = p.F0;
      var t = efeitoTxt(z.dR, z.R0, z.R, res.temMargem, F);
      var caixa = res.semPrazo
        ? kpi('Impacto estimado no capital de giro', 'Informe os prazos para estimar o efeito no caixa', 'O preço e os tributos acima não usam esses prazos.', '', 'frase')
        : kpi('Impacto estimado no capital de giro', brl100s(c.dNcg), diasS(c.dNcgDias) + ' de faturamento, no preço que preserva o resultado. Valor negativo indica menos capital empatado.', 'cor-' + K.corCaixa(c.dNcgDias));
      out += '<div class="kpis3">' +
        kpi('Preço que preserva o resultado', varTxt(p.preco_var, p.G - F0), 'Preço ao cliente de ' + brl100(p.G) + ' por mês, com IBS e CBS, contra ' + brl100(F0) + ' hoje' + (i.p > 0 ? ' (com IPI)' : '') + '.') +
        kpi('Se o preço ficar como hoje', t.v, t.s, '', t.cls) +
        caixa +
        '</div>';
      if (c.saldoCredor) out += '<p class="usados">' + SALDO + '</p>';
      var nomes = ['ICMS', 'ISS', 'PIS/Cofins', 'IPI', 'CBS', 'IBS'], rows = [];
      nomes.forEach(function (n) {
        var h = c.hoje[n] || 0, f = c.f27[n] || 0;
        if (Math.abs(h) < 0.5 && Math.abs(f) < 0.5) return;
        rows.push({ c: [n, brl0(h), brl0(f)] });
      });
      rows.push({ cls: 'forte', c: ['Total sobre o consumo', brl0(c.T_atual), brl0(c.T_27)] });
      rows.push({ c: ['Em % do faturamento de hoje', pct(c.T_atual / F), pct(c.T_27 / F)] });
      out += '<h3 class="bloco-t">Tributos sobre o consumo por mês</h3>' + tabela(['Tributo', 'Hoje', '2027'], rows);
      out += '<h3 class="bloco-t">Repasse ao preço</h3>' + sliderHtml('Quanto do reajuste você espera repassar ao cliente');
      var b = c.ind33.b.preco_var, a = c.ind33.a.preco_var;
      out += '<div class="ind33"><strong>2033, só ordem de grandeza.</strong> Não é o resultado desta simulação: as alíquotas ainda não estão fixadas em lei. Com ICMS e ISS extintos, CBS de 10,5% e IBS entre 17,7% e 18,7%, o preço que preserva o resultado ficaria entre ' + pcts(Math.min(a, b)) + ' e ' + pcts(Math.max(a, b)) + ' sobre o de hoje.</div>';
    } else {
      var s = c.s, h = c.hib, pr = h[c.prim], z2 = h[c.zero];
      var monoCheio = s.mono >= 1 - 1e-9;
      if (monoCheio) {
        out += '<p class="usados">Cenário ainda não coberto. A receita informada é de PIS/Cofins monofásico. A Resolução CGSN nº 190/2026, alterada pela nº 196/2026, não fecha essa parcela nesta calculadora.</p>';
      } else {
        var anex = s.partes.map(function (q) { return 'Anexo ' + q.anexo + ', ' + q.faixa + 'ª faixa'; }).join(' e ');
        var dasPag = s.das_recolher;
        var monoParc = s.nao_coberto;
        if (monoParc) {
          out += '<p class="usados">Subtotal do DAS, fora do monofásico: ' + brl0(dasPag) + ' por mês (' + pct(s.alef, 2) + ', ' + anex + '). A parcela monofásica (' + pct(s.mono, 0) + ') está em cenário ainda não coberto. Sem preço, crédito ou comparação nessa parcela.</p>';
          out += '<p class="usados">O efeito no caixa não é estimado no Simples.</p>';
        } else {
        var subDas = 'DAS de ' + brl0(dasPag) + ' por mês (' + pct(s.alef, 2) + ', ' + anex + (c.fatorR != null ? ', Fator R de ' + pct(c.fatorR, 1) : '') + '). O total não muda; PIS e Cofins viram CBS e IBS dentro do DAS.';
        if (s.das_icms_st > 0.5) subDas += ' O ICMS-ST do substituído fica fora do DAS (LC 123, art. 18, § 4º-A).';
        var t2 = efeitoTxt(z2.dR, z2.R0, z2.R, res.temMargem, F);
        out += '<div class="kpis3">' +
          kpi('Permanecer no Simples', 'Carga mantida', subDas) +
          kpi('Crédito que o cliente empresa aproveita', brl100(s.credito_cliente_27_mes), 'por mês no Simples, sobre ' + pct(i.b2b, 0) + ' de vendas a empresas. Recolhendo IBS/CBS por fora: ' + brl100(s.h_credito_cliente_mes) + ' por mês.') +
          kpi('Recolhendo IBS/CBS por fora', varTxt(pr.preco_var, pr.G - pr.G / (1 + pr.preco_var)), 'é o reajuste que preserva o resultado. Sem reajuste: ' + t2.v.toLowerCase() + ' ' + t2.s, '', '') +
          '</div>';
        if (pr.saldo_credor_ibscbs) out += '<p class="usados">' + SALDO + '</p>';
        out += '<p class="usados">O efeito no caixa não é estimado no Simples.</p>';
        {
          var dasFora = z2.das;
          var rows2 = [
            { c: ['DAS', brl0(dasPag), brl0(dasFora)] },
            { c: ['IBS e CBS recolhidos por fora (após créditos)', 'R$ 0', brl0(z2.ibscbs_liq)] },
            { cls: 'forte', c: ['Total de tributos no mês', brl0(dasPag), brl0(dasFora + z2.ibscbs_liq)] },
            { c: ['Crédito que o cliente empresa aproveita', brl0(s.credito_cliente_27_mes), brl0(i.b2b * z2.deb)] }];
          out += '<h3 class="bloco-t">Simples Nacional em 2027: permanecer ou recolher IBS/CBS por fora</h3>' + tabela(['Com o preço de hoje', 'Permanecer', 'Por fora'], rows2);
          out += '<h3 class="bloco-t">Repasse ao preço, recolhendo por fora</h3>' + sliderHtml('Quanto do reajuste você espera repassar ao cliente');
        }
        }
      }
    }
    out += '<div class="acao"><p class="acao-t">Antes de mudar preços ou regime, confira estes números com a sua operação: contratos, fornecedores e clientes.</p>' +
      '<a class="btn btn-pri" href="' + CTA_URL + '" target="_blank" rel="noopener noreferrer">Fale com um especialista</a></div>';
    out += premissas(res);
    $('resultadoCorpo').innerHTML = out;
    var sl = $('kSlider');
    if (sl) {
      sl.addEventListener('input', function () { atualizarK(sl.value / 100); });
      Array.prototype.forEach.call(document.querySelectorAll('.chip-btn'), function (bt) { bt.addEventListener('click', function () { sl.value = bt.getAttribute('data-k'); atualizarK(sl.value / 100); }); });
      atualizarK(sl.value / 100);
    }
  }

  var silencio = false;
  function semResultado() { $('resultado').hidden = true; $('resultadoCorpo').innerHTML = ''; estado.res = null; }
  function esconderAviso() { var aviso = $('dadosAlterados'); if (aviso) aviso.hidden = true; }
  function marcarDesatualizado() {
    if (silencio) return;
    var aviso = $('dadosAlterados');
    if (!aviso || ($('resultado').hidden && aviso.hidden)) return;
    semResultado();
    aviso.hidden = false;
    aviso.textContent = 'Dados alterados. Calcule novamente.';
  }
  function marcarFaltas(faltas) {
    var c = contexto(), abriu = false;
    (faltas || []).forEach(function (f) {
      var id = CAMPO_ID[f.key] ? CAMPO_ID[f.key](c) : null;
      if (!id) return;
      var msg = f.key === 'pServ' || f.key === 'pServC' ? MSG_SPLIT[f.key] : (f.key === 'folha12' ? 'Informe a folha de salários dos últimos 12 meses para definir o Fator R (ou escolha o anexo em Refinar).' : MSG_CAMPO);
      setInline(id, msg);
      var el = $(id);
      if (el && el.closest && el.closest('details.mais') && !el.closest('details.mais').open) { el.closest('details.mais').open = true; abriu = true; }
    });
    return abriu;
  }
  function calcular(ev) {
    if (ev) ev.preventDefault();
    limparInline();
    var r = lerEntrada(), er = $('erros');
    esconderAviso();
    if (r.erros.length) {
      er.innerHTML = '<ul>' + r.erros.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>';
      er.hidden = false;
      semResultado();
      return;
    }
    er.hidden = true;
    try { estado.res = K.calcular(r.inp); }
    catch (e) {
      semResultado();
      if (e.code === 'FALTA_DADO' || e.code === 'MISTA_SPLIT') {
        marcarFaltas(e.faltas && e.faltas.length ? e.faltas : K.requisitos(r.inp));
        var campo = document.querySelector('.campo-erro');
        var avisoCampo = campo ? $('erro-' + campo.id) : null;
        var linhaCampo = avisoCampo && avisoCampo.textContent ? avisoCampo.textContent : 'Informe o valor ou use os valores de referência.';
        er.innerHTML = '<ul><li>' + linhaCampo + '</li></ul>';
        er.hidden = false;
        if (campo && campo.focus) campo.focus();
        return;
      }
      if (e.code === 'ST_ACIMA' || e.code === 'INTERSECAO') {
        er.innerHTML = '<ul><li>' + e.message + '</li></ul>';
        er.hidden = false;
        var det = document.querySelector('details.mais');
        if (det) det.open = true;
        return;
      }
      var msg = e.code === 'RBT12_ZERO'
        ? 'Receita dos últimos 12 meses: informe um valor maior que zero.'
        : (e.code === 'SIMPLES_FAIXA6' ? 'A receita de 12 meses supera R$ 3,6 milhões, situação que esta calculadora não cobre.' : 'Não foi possível calcular com os dados informados. Confira os valores.');
      er.innerHTML = '<ul><li>' + msg + '</li></ul>'; er.hidden = false; return;
    }
    render(estado.res);
    $('resultado').hidden = false;
    if (window.FusekJornada && FusekJornada.receber) FusekJornada.receber(r.inp);
    if (ev) $('resultado').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function txtNum(n) { return n == null || n === '' ? '' : String(Math.round(Number(n) * 100) / 100).replace('.', ','); }
  function txtPct(n) { return n == null || n === '' ? '' : String(Math.round(Number(n) * 10000) / 100).replace('.', ','); }
  function setv(id, s) { var el = $(id); if (el) el.value = s; }
  function garantirOpcao(id, valor, rotulo) {
    var el = $(id); if (!el) return;
    var v = String(valor), i, achou = false;
    for (i = 0; i < el.options.length; i++) if (el.options[i].value === v) achou = true;
    if (!achou) { var o = document.createElement('option'); o.value = v; o.textContent = rotulo || v; el.appendChild(o); }
    el.value = v;
  }
  function preencher(src) {
    if (!src) return;
    silencio = true;
    try {
      $('atividade').value = src.atividade || $('atividade').value;
      $('regime').value = src.regime || $('regime').value;
      if (src.trat) $('trat').value = src.trat;
      if (src.enq) garantirOpcao('enq', src.enq, src.enq === 'FR' ? 'Sujeito ao Fator R (Anexo III ou V)' : 'Anexo ' + src.enq);
      else if ($('enq')) $('enq').value = '';
      aplicarVisibilidade();
      ['icmsInterno', 'icmsInternoR', 'iss', 'issR', 'icmsCompras', 'issC', 'ipi', 'ipiC', 'st', 'mono', 'margem', 'pTrat', 'folha12', 'despesas', 'rbt12', 'pmr', 'pmp', 'pServ', 'pServC', 'faturamento', 'compras'].forEach(function (id) { setv(id, ''); });
      setv('faturamento', txtNum(src.F));
      setv('compras', txtNum(src.C));
      setv('pServ', txtPct(src.pServ));
      setv('pServC', txtPct(src.pServC));
      if (src.enq && $('enq')) $('enq').value = src.enq;
      aplicarVisibilidade();
      var c = contexto();
      setv(c.vis.icms ? 'icmsInterno' : 'icmsInternoR', txtPct(src.a));
      setv('icmsCompras', txtPct(src.ae));
      setv(c.vis.iss ? 'iss' : 'issR', txtPct(src.iss));
      setv('issC', txtPct(src.isc));
      setv('ipi', txtPct(src.ipi));
      setv('ipiC', txtPct(src.ipiC));
      setv('st', txtPct(src.st));
      setv('mono', txtPct(src.m));
      setv('margem', txtPct(src.margem));
      setv('pTrat', txtPct(src.pTrat));
      setv('folha12', txtNum(src.folha12));
      setv('despesas', txtNum(src.D));
      setv('rbt12', txtNum(src.rbt12));
      setv('pmr', txtNum(src.PMR));
      setv('pmp', txtNum(src.PMP));
      var b2bId = c.vis.b2bv ? 'b2bV' : (c.vis.b2br ? 'b2bR' : null);
      if (b2bId) {
        if (src.b2b == null) $(b2bId).value = '';
        else { var bp = Math.round(src.b2b * 1000) / 10; garantirOpcao(b2bId, String(bp), String(bp) + '%'); }
      }
      if (src.s == null) $('forn').value = '';
      else { var sp = Math.round(src.s * 1000) / 10; garantirOpcao('forn', String(sp), String(sp) + '%'); }
      if ($('zfm')) $('zfm').checked = !!src.zfm;
      var pre = document.querySelector('input[name="premissa"][value="' + (src.premissa || 'base') + '"]');
      if (pre) pre.checked = true;
      $('referencia').checked = false;
      aplicarVisibilidade();
      atualizarCatalogo();
    } finally { silencio = false; }
  }
  ['atividade', 'regime', 'trat', 'enq'].forEach(function (id) { $(id).addEventListener('change', aplicarVisibilidade); });
  $('referencia').addEventListener('change', atualizarCatalogo);
  ['pServ', 'pServC', 'faturamento'].forEach(function (id) { var el = $(id); if (el) el.addEventListener('input', atualizarCatalogo); });
  if ($('pServC')) $('pServC').addEventListener('input', aplicarVisibilidade);
  if ($('pServ')) $('pServ').addEventListener('input', aplicarVisibilidade);
  $('form').addEventListener('input', marcarDesatualizado);
  $('form').addEventListener('change', marcarDesatualizado);
  $('form').addEventListener('submit', calcular);
  $('form').addEventListener('reset', function () { setTimeout(function () { aplicarVisibilidade(); limparInline(); esconderAviso(); $('resultado').hidden = true; $('resultadoCorpo').innerHTML = ''; $('erros').hidden = true; estado.k = null; estado.res = null; }, 0); });
  aplicarVisibilidade();
  window.FusekUI = {
    calcular: calcular,
    aplicarVisibilidade: aplicarVisibilidade,
    exibirCompleto: function (res) {
      estado.res = res;
      render(res);
      $('resultado').hidden = false;
    },
    fmt: { brl100: brl100, brl0: brl0, brl100s: brl100s, pct: pct, pcts: pcts, varTxt: varTxt, efeitoTxt: efeitoTxt },
    cta: CTA_URL,
    invalidar: function () { semResultado(); esconderAviso(); },
    preencher: preencher,
    snapshot: function () {
      var r = lerEntrada();
      if ($('enq') && campoOculto($('enq'))) r.inp.enq = '';
      return r.inp;
    }
  };
})();
