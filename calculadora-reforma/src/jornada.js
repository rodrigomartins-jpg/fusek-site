/* JORNADA:START */
/* Camada de perguntas da calculadora. Não altera o motor: grava a referência aceita como valor e chama o cálculo com a opção de referência desligada. */
(function () {
  'use strict';
  var K = FusekCalc;
  var UI = window.FusekUI;
  var $ = function (id) { return document.getElementById(id); };
  var CTA = window.FusekUI.cta;
  var SETORES = [
    { id: 'comercio', nome: 'Comércio', apo: 'Revenda de mercadorias.' },
    { id: 'servicos', nome: 'Serviços', apo: 'Prestação de serviços.' },
    { id: 'industria', nome: 'Indústria', apo: 'Fabricação de produtos.' },
    { id: 'mista', nome: 'Comércio e serviços', apo: 'Vende mercadorias e também presta serviços.' }
  ];
  var REGIMES = [
    { id: 'Simples', nome: 'Simples Nacional', apo: 'Paga uma guia única por mês, o DAS.' },
    { id: 'Presumido', nome: 'Lucro Presumido', apo: 'Guias separadas de impostos.' },
    { id: 'Real', nome: 'Lucro Real', apo: 'Guias separadas, com apuração pelo lucro contábil.' }
  ];
  var FAIXAS = [
    { id: 'nenhuma', nome: 'Nenhuma', pct: 0 },
    { id: 'poucas', nome: 'Poucas', pct: 0.25 },
    { id: 'metade', nome: 'Metade', pct: 0.5 },
    { id: 'maioria', nome: 'A maioria', pct: 0.75 },
    { id: 'todas', nome: 'Todas', pct: 1 }
  ];
  var TRIB = [
    { id: 'sim', nome: 'Sim', apo: 'A próxima pergunta pede as parcelas.' },
    { id: 'nao', nome: 'Não', apo: 'A simulação segue sem ICMS-ST e sem monofásico.' },
    { id: 'naosei', nome: 'Não sei', apo: 'Sem essa resposta não há estimativa de preço.', sec: true }
  ];
  var FATOR = [
    { id: 'III', nome: 'Anexo III', apo: 'O DAS já indica o Anexo III.' },
    { id: 'V', nome: 'Anexo V', apo: 'O DAS já indica o Anexo V.' },
    { id: 'IV', nome: 'Anexo IV', apo: 'Construção e outros serviços do Anexo IV.' },
    { id: 'FR', nome: 'Sujeito ao Fator R', apo: 'O anexo depende da folha.' },
    { id: 'naosei', nome: 'Não sei', apo: 'Sem o anexo a calculadora não escolhe um.', sec: true }
  ];
  var MOTIVO = {
    a: 'Alíquota interna de referência, usada quando o ICMS da venda não foi informado.',
    ae: 'Alíquota interna de referência nas compras de mercadorias.',
    iss: 'Alíquota de referência do ISS, dentro da faixa de 2% a 5%.',
    isc: 'ISS de referência nas notas de serviço dos fornecedores.',
    ipi: 'Alíquota média de referência da TIPI nas vendas.',
    ipiC: 'IPI de referência nas compras de insumos.',
    st: 'Nenhuma parcela de ICMS-ST foi informada. Zero significa que a empresa não é a substituída.',
    m: 'Nenhuma parcela de PIS/Cofins monofásico foi informada.',
    s: 'Nenhuma compra de fornecedor do Simples foi informada.',
    D: 'Nenhuma outra despesa com crédito foi informada. Aluguel e fretes ficam de fora até serem digitados.',
    pServC: 'Composição de referência das compras para esta atividade. O restante é mercadoria.',
    rbt12: 'Receita dos últimos 12 meses estimada em 12 vezes o faturamento do mês, porque o valor não foi informado.',
    enq: 'Enquadramento pelo Fator R, porque a folha foi informada e o anexo não foi escolhido.',
    pTrat: 'O tratamento escolhido vale para 100% das vendas, porque a parcela não foi informada.',
    b2b: 'Parcela de referência das vendas para empresas.'
  };
  var J = {
    passo: 0, atividade: null, regime: null, F: null, C: null, pServ: null,
    folha12: null, enq: null, rbt12: null, rbt12Ref: false,
    b2b: null, faixa: null, exato: false, margem: null,
    PMR: null, PMP: null, prazosOk: false, prazosRef: false,
    ajuda: null, trib: null, st: null, mono: null,
    a: null, ae: null, iss: null, isc: null, ipi: null, ipiC: null,
    s: null, D: null, pServC: null, pTrat: null, trat: 'padrao', zfm: false,
    premissa: 'base', referencia: true
  };
  var ultimo = null;
  var seq = 0;
  var timer = null;

  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function informado(v) { return v !== null && v !== undefined && v !== ''; }
  function cancelar() { seq++; if (timer) { clearTimeout(timer); timer = null; } }
  function agendarAvanco() {
    if (timer) clearTimeout(timer);
    var meu = ++seq;
    timer = setTimeout(function () { if (meu !== seq) return; seguir(); }, 320);
  }
  function passos() {
    var p = ['setor', 'regime', 'faturamento', 'compras'];
    if (J.atividade === 'mista') p.push('pserv');
    if (J.atividade === 'comercio' || J.atividade === 'mista') p.push('trib');
    if (J.trib === 'sim') p.push('stmono');
    if (J.regime === 'Simples') {
      if (J.atividade === 'servicos' || J.atividade === 'mista') p.push('fator');
      if ((J.atividade === 'servicos' || J.atividade === 'mista') && J.enq === 'FR') p.push('folha');
      p.push('rbt12');
      p.push('b2b');
    }
    p.push('conferencia');
    return p;
  }
  function nomeSetor(id) {
    var s = SETORES.filter(function (x) { return x.id === id; })[0];
    return s ? s.nome : id;
  }
  function nomeRegime(id) {
    var s = REGIMES.filter(function (x) { return x.id === id; })[0];
    return s ? s.nome : id;
  }
  function faixaDe(p) {
    if (p == null) return null;
    var hit = null;
    FAIXAS.forEach(function (f) { if (Math.abs(f.pct - p) < 1e-9) hit = f; });
    if (hit) return hit;
    return { id: 'exato', nome: 'percentual informado', pct: p };
  }
  function moeda(n) { return UI.fmt.brl0(n); }
  function lerNumero(id) {
    var el = $(id);
    if (!el) return { v: null, ok: true, vazio: true };
    var s = String(el.value || '').trim();
    if (!s) return { v: null, ok: true, vazio: true };
    var t = s.replace(/\s/g, '').replace(/^R\$/, '');
    if (t.indexOf(',') >= 0) t = t.replace(/\./g, '').replace(',', '.');
    else if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
    if (!/^-?\d+(\.\d+)?$/.test(t)) return { v: null, ok: false, vazio: false };
    var v = parseFloat(t);
    return { v: v, ok: isFinite(v), vazio: false };
  }
  function campoValor(rotulo, id, prefixo, ajuda) {
    return '<label for="' + id + '">' + rotulo + '</label>' +
      (prefixo ? '<div class="pre"><span>' + prefixo + '</span><input id="' + id + '" type="text" inputmode="decimal"></div>' : '<input id="' + id + '" type="text" inputmode="decimal">') +
      '<span class="h">' + ajuda + '</span><p class="inline-erro" id="jErro" hidden></p>';
  }
  function erro(msg) {
    var el = $('jErro');
    if (!el) return;
    el.hidden = !msg;
    el.textContent = msg || '';
  }
  function botoes(primario, id) {
    return '<div class="j-nav"><button type="button" class="btn btn-sec" id="jVoltar">Voltar</button>' +
      (primario ? '<button type="button" class="btn btn-amarelo" id="' + id + '">' + primario + '</button>' : '') + '</div>';
  }
  function cabeca(titulo, lead) {
    var n = passos().length;
    return '<p class="j-prog">Pergunta ' + (J.passo + 1) + ' de ' + n + '</p><h2>' + titulo + '</h2>' + (lead ? '<p class="j-lead">' + lead + '</p>' : '');
  }
  function opcoes(lista, atual) {
    return lista.map(function (x) {
      var on = atual === x.id ? ' on' : '';
      var sec = x.sec ? ' sec' : '';
      var apo = x.apo ? '<small>' + esc(x.apo) + '</small>' : (x.pct != null ? '<small>' + UI.fmt.pct(x.pct, 0) + '</small>' : '');
      return '<button type="button" class="j-op' + sec + on + '" data-id="' + x.id + '">' + esc(x.nome) + apo + '</button>';
    }).join('');
  }
  function guia(txt) { return '<div class="aviso aviso-info">' + txt + '</div>'; }

  function telaSetor() {
    return cabeca('O que sua empresa faz?', 'A atividade define quais perguntas vêm a seguir.') +
      opcoes(SETORES, J.atividade) +
      '<p><button type="button" class="j-link" id="jMei">Minha empresa é MEI</button></p>' +
      '<p class="inline-erro" id="jErro" hidden></p>' + botoes('Continuar', 'jSegue');
  }
  function telaRegime() {
    var g = J.ajuda === 'regime' ? guia('Se a empresa paga a guia do DAS, o regime é o Simples Nacional. O cartão CNPJ e o contrato social também indicam o regime. Na dúvida, o contador confirma. Sem essa resposta a simulação não começa.') : '';
    return cabeca('Como sua empresa é tributada hoje?', 'Simples Nacional paga uma guia única por mês, o DAS. Lucro Presumido e Lucro Real pagam guias separadas.') +
      opcoes(REGIMES, J.regime) +
      '<button type="button" class="j-op sec' + (J.ajuda === 'regime' ? ' on' : '') + '" data-id="naosei">Não sei</button>' + g +
      '<p class="inline-erro" id="jErro" hidden></p>' + botoes('Continuar', 'jSegue');
  }
  function telaFaturamento() {
    return cabeca('Quanto sua empresa fatura por mês?', 'Média dos últimos meses, com os impostos incluídos no preço.') +
      campoValor('Faturamento mensal', 'jValor', 'R$', 'Sem este valor a simulação não começa.') + botoes('Continuar', 'jSegue');
  }
  function telaCompras() {
    var ajuda = J.ajuda === 'compras'
      ? '<div class="aviso aviso-info">As compras estão nas notas de fornecedores com CNPJ. Salários, pró-labore e aluguel de pessoa física não entram. Zero é um valor válido, quando não houve compra de empresas no mês. Não há valor de referência para este campo.</div>'
      : '';
    return cabeca('Quanto sua empresa compra por mês de outras empresas?', 'Fornecedores com CNPJ. Salários, pró-labore e aluguel de pessoa física não entram.') +
      ajuda + campoValor('Compras de empresas no mês', 'jValor', 'R$', 'Zero é um valor válido.') +
      '<p><button type="button" class="j-link" id="jAjuda">Não sei onde encontrar</button></p>' + botoes('Continuar', 'jSegue');
  }
  function telaPserv() {
    return cabeca('Do faturamento, quanto vem de serviços?', 'Uma estimativa basta. O restante é mercadoria. Não há valor de referência: a divisão é da empresa.') +
      campoValor('Parcela da receita com serviços', 'jValor', '', 'Informe um percentual de 0 a 100. Zero é um valor válido.') + botoes('Continuar', 'jSegue');
  }
  function telaTrib() {
    var g = J.trib === 'naosei' ? guia('A nota fiscal do produto ou o contador mostram se a venda tem substituição tributária (ICMS-ST) ou PIS/Cofins monofásico. Sem essa resposta a calculadora não estima o preço: tratar como zero mudaria o número sem você ter confirmado.') : '';
    return cabeca('Sua empresa vende produtos com ICMS-ST ou PIS/Cofins monofásico?', 'Isso aparece, por exemplo, em bebidas, cigarros, combustíveis, autopeças, medicamentos, cosméticos e pneus.') +
      opcoes(TRIB, J.trib) + g + '<p class="inline-erro" id="jErro" hidden></p>' + botoes('Continuar', 'jSegue');
  }
  function telaSt() {
    return cabeca('Quanto da receita tem ICMS-ST ou monofásico?', 'Percentual da receita total. Zero é um valor válido. Se os dois estiverem preenchidos ao mesmo tempo, a calculadora não fecha o cenário.') +
      '<label for="jSt">Parcela com ICMS-ST</label><input id="jSt" type="text" inputmode="decimal">' +
      '<label for="jMono">Parcela com PIS/Cofins monofásico</label><input id="jMono" type="text" inputmode="decimal">' +
      '<p class="inline-erro" id="jErro" hidden></p>' + botoes('Continuar', 'jSegue');
  }
  function telaFator() {
    var g = J.ajuda === 'fator' ? guia('O anexo aparece na apuração do DAS. Anexo III e Anexo V são os mais comuns em serviços. O Fator R escolhe entre eles pela folha. Sem o anexo a calculadora não escolhe um no seu lugar.') : '';
    var atual = J.ajuda === 'fator' ? 'naosei' : J.enq;
    return cabeca('Qual é o anexo do serviço no Simples?', 'Nem todo serviço depende do Fator R. Se o DAS já mostra o anexo, use esse anexo. A folha só entra quando o enquadramento depende do Fator R.') +
      opcoes(FATOR, atual) + g + '<p class="inline-erro" id="jErro" hidden></p>' + botoes('Continuar', 'jSegue');
  }
  var PERIODO = 'Em 2027, use os 12 meses anteriores ao mês anterior ao período de apuração. Para o DAS de janeiro/2027, de dezembro/2025 a novembro/2026. Até 2026, valem os 12 meses anteriores ao próprio período.';
  function telaFolha() {
    if (J.ajuda === 'anexo') {
      return cabeca('Qual anexo aparece no DAS?', 'Anexo III, IV ou V, como está na apuração. A folha não entra nesse caminho.') +
        opcoes([{ id: 'III', nome: 'Anexo III' }, { id: 'IV', nome: 'Anexo IV' }, { id: 'V', nome: 'Anexo V' }], J.enq) +
        '<p class="inline-erro" id="jErro" hidden></p>' + botoes('Continuar', 'jSegue');
    }
    return cabeca('Qual foi a folha de salários, com encargos, nos 12 meses de referência (FS12)?', PERIODO) +
      campoValor('FS12: salários, pró-labore, CPP e FGTS em 12 meses', 'jValor', 'R$', 'Some salários, pró-labore, 13º e autônomos pagos, mais a CPP (inclusive a recolhida no DAS) e o FGTS efetivamente recolhidos. Não entram aluguéis, distribuição de lucros, estagiários nem pagamentos a MEI. Zero é um valor válido.') +
      '<p><button type="button" class="j-link" id="jAjuda">Prefiro informar o anexo que aparece no DAS</button></p>' + botoes('Continuar', 'jSegue');
  }
  function telaRbt() {
    var ajuda = J.ajuda === 'rbt'
      ? '<div class="aviso aviso-info">A receita dos últimos 12 meses aparece no extrato do Simples como RBT12. Se seguir sem o número, a conferência mostra 12 vezes o faturamento do mês para confirmação.</div>'
      : '';
    return cabeca('Quanto sua empresa faturou nos últimos 12 meses?', 'É a receita bruta dos últimos 12 meses, a RBT12 do Simples. ' + PERIODO) +
      ajuda + campoValor('Receita dos últimos 12 meses', 'jValor', 'R$', 'Acima de R$ 3,6 milhões a calculadora não cobre. ' + PERIODO) +
      '<p><button type="button" class="j-link" id="jAjuda">Não sei. Usar 12 vezes o mês, na conferência</button></p>' + botoes('Continuar', 'jSegue');
  }
  function telaB2b() {
    var extra = '<button type="button" class="j-op' + (J.exato ? ' on' : '') + '" id="jExato">Informar o percentual exato</button>' +
      (J.exato ? campoValor('Percentual exato de vendas para empresas', 'jExatoValor', '', 'De 0 a 100. O resultado repete o número usado.') : '<p class="inline-erro" id="jErro" hidden></p>');
    return cabeca('Quanto das vendas vai para outras empresas?', 'Cada faixa mostra o percentual que a simulação usa. O resultado repete a faixa e o percentual.') +
      opcoes(FAIXAS, J.faixa && J.faixa.id) + extra + botoes('Continuar', 'jSegue');
  }
  function montarEntrada() {
    var base = {
      atividade: J.atividade, regime: J.regime, F: J.F, C: J.C, premissa: J.premissa || 'base',
      margem: J.margem, pServ: J.atividade === 'mista' ? J.pServ : null,
      folha12: (J.enq && J.enq !== 'FR') ? null : J.folha12, enq: J.enq || null,
      rbt12: J.rbt12Ref ? null : J.rbt12, b2b: J.b2b, referencia: J.referencia !== false,
      trat: J.trat || 'padrao', zfm: !!J.zfm
    };
    if (informado(J.pTrat)) base.pTrat = J.pTrat;
    var map = { a: J.a, ae: J.ae, iss: J.iss, isc: J.isc, ipi: J.ipi, ipiC: J.ipiC, st: J.st, m: J.mono, s: J.s, D: J.D, pServC: J.pServC };
    Object.keys(map).forEach(function (k) { if (informado(map[k])) base[k] = map[k]; });
    if (J.prazosOk && !J.prazosRef) { base.PMR = J.PMR; base.PMP = J.PMP; }
    return K.preparar(base);
  }
  function calcularJornada() {
    var prep = montarEntrada();
    var faltas = (prep.faltas || []).filter(function (f) { return f.key !== 'PMR' && f.key !== 'PMP'; });
    var formSrc = Object.assign({}, prep.src, {
      referencia: false,
      PMR: J.prazosRef ? 30 : (J.prazosOk ? J.PMR : null),
      PMP: J.prazosRef ? 30 : (J.prazosOk ? J.PMP : null)
    });
    var usados = (prep.usados || []).filter(function (u) { return (u.key !== 'PMR' && u.key !== 'PMP') || J.prazosRef; });
    if (faltas.length) return { code: 'FALTA', faltas: faltas, formSrc: formSrc, usados: usados };
    var src = Object.assign({}, prep.src);
    if (J.prazosRef) { src.referencia = true; src.PMR = null; src.PMP = null; }
    else { src.referencia = false; src.PMR = J.prazosOk ? J.PMR : null; src.PMP = J.prazosOk ? J.PMP : null; }
    try { return { res: K.calcular(src), usados: usados, formSrc: formSrc }; }
    catch (e) { return { code: e.code || 'ERRO', message: e.message, formSrc: formSrc, usados: usados }; }
  }
  function resumoExec() {
    var t = nomeSetor(J.atividade) + ' no ' + nomeRegime(J.regime) + '. Faturamento de ' + moeda(J.F) + ' e compras de ' + moeda(J.C) + ' por mês.';
    if (J.atividade === 'mista' && J.pServ != null) t += ' Serviços na receita: ' + UI.fmt.pct(J.pServ, 0) + '.';
    if (J.trib === 'nao') t += ' Sem ICMS-ST e sem PIS/Cofins monofásico.';
    if (J.trib === 'sim') t += ' ICMS-ST em ' + UI.fmt.pct(J.st || 0, 0) + ' e monofásico em ' + UI.fmt.pct(J.mono || 0, 0) + '.';
    if (J.enq === 'FR' && J.folha12 != null) t += ' Serviço sujeito ao Fator R, folha de ' + moeda(J.folha12) + ' em 12 meses.';
    else if (J.enq && J.enq !== 'FR') t += ' Serviço no Anexo ' + J.enq + '.';
    if (J.faixa) t += ' Vendas para empresas: ' + J.faixa.nome + ', ' + UI.fmt.pct(J.b2b, 0) + '.';
    if (J.margem != null) t += ' Margem de ' + UI.fmt.pct(J.margem, 0) + '.';
    return t;
  }
  function telaConferencia() {
    var prep = montarEntrada();
    var faltas = (prep.faltas || []).filter(function (f) { return f.key !== 'PMR' && f.key !== 'PMP'; });
    if (faltas.length) {
      return cabeca('Falta um dado da empresa', 'Sem este valor a simulação não começa, e não há referência para preenchê-lo.') +
        '<p>' + esc(faltas.map(function (f) { return f.rotulo; }).join(', ')) + '</p>' + botoes('', 'jVoltar');
    }
    var usados = (prep.usados || []).filter(function (u) { return u.key !== 'PMR' && u.key !== 'PMP'; });
    var itens = usados.map(function (u) {
      return '<div class="j-ref"><strong>' + esc(u.rotulo) + '</strong><span>' + esc(MOTIVO[u.key] || 'Valor de referência deste cenário.') + '</span></div>';
    }).join('');
    var fornecedor = '<div class="j-ref"><strong>Fornecedor</strong><span>' + (J.premissa === 'nota' ? 'Mantém o valor total da nota.' : 'Mantém o preço antes de IBS e CBS. Dá para trocar em Ajustar dados.') + '</span></div>';
    return cabeca('Confira antes de ver o resultado', 'Nada entra no cálculo antes da confirmação. Os prazos ficam em branco: o caixa só aparece se forem informados ou se os 30 dias forem aceitos depois.') +
      '<p class="j-resumo">' + esc(resumoExec()) + '</p>' +
      '<details class="det j-prem"><summary>Ver premissas de referência</summary>' + itens + fornecedor + '</details>' +
      '<label class="j-check" for="confirmaRef"><input type="checkbox" id="confirmaRef"> Confirmo o uso destes valores de referência nesta simulação</label>' +
      botoes('Ver o resultado', 'jVerResultado').replace('id="jVerResultado"', 'id="jVerResultado" disabled') +
      '<p><button type="button" class="j-link" id="jAjustar">Ajustar dados</button></p>';
  }
  function reaisSinal(dR) {
    var t = UI.fmt.brl100(Math.abs(dR));
    if (Math.abs(dR) < 1) return 'R$ 0';
    return (dR < 0 ? '-' : '+') + t;
  }
  function tituloPreco(v) {
    if (Math.abs(v) < 0.0005) return 'O preço de hoje preserva o resultado da sua empresa em 2027.';
    if (v > 0) return 'Sua empresa pode precisar reajustar os preços em 2027.';
    return 'Sua empresa pode reduzir os preços em 2027 e ainda preservar o resultado.';
  }
  function detalhes(pacote) {
    var usados = ((pacote && pacote.usados) || []).filter(function (u) { return u.key !== 'PMR' && u.key !== 'PMP'; });
    var lis = usados.map(function (u) { return '<li>' + esc(u.rotulo) + '</li>'; }).join('');
    var extra = '';
    if (pacote && pacote.res && pacote.res.ref && pacote.res.ref.saldoCredor) extra = '<p class="j-rot">Neste cenário o crédito supera o débito. O saldo fica acumulado e não volta no mês.</p>';
    return '<details class="det"><summary>Ver detalhes do cálculo</summary><p class="j-rot">Estimativa com os dados confirmados.</p>' +
      (lis ? '<ul class="lista">' + lis + '</ul>' : '') + extra + '</details>';
  }
  function rodapeResultado() {
    return '<div class="j-nav"><button type="button" class="btn btn-sec" id="jVoltar">Voltar</button><button type="button" class="btn btn-amarelo" id="jCompleto">Ver o cálculo completo</button></div>' +
      '<p><button type="button" class="j-link" id="jMargem">Informar a margem</button> · <button type="button" class="j-link" id="jAjustar">Ajustar dados</button></p>' +
      '<div class="cta"><p>Antes de mudar preços ou regime, vale confrontar estes números com contratos, fornecedores e clientes.</p><a class="btn btn-pri" href="' + CTA + '" target="_blank" rel="noopener noreferrer">Fale com um especialista</a></div>';
  }
  function painelExtra() {
    var html = '';
    if (J.ajuda === 'margem') {
      html += '<div class="card" style="margin-top:16px"><h2>Margem operacional</h2><p class="j-lead">Opcional. Sem a margem, o efeito no resultado aparece em reais. Em branco não vira zero.</p>' +
        campoValor('Margem operacional aproximada', 'jValor', '', 'Percentual. Pode ser zero.') +
        '<button type="button" class="btn btn-amarelo" id="jAplicaMargem">Atualizar o resultado</button></div>';
    }
    if (J.ajuda === 'prazos') {
      html += '<div class="card" style="margin-top:16px"><h2>Prazos</h2><p class="j-lead">Zero é à vista. Os dois prazos precisam ser informados.</p>' +
        campoValor('Prazo médio de recebimento, em dias', 'jPmr', '', '') +
        campoValor('Prazo médio de pagamento, em dias', 'jPmp', '', '') +
        '<button type="button" class="btn btn-amarelo" id="jAplicaPrazos">Atualizar o caixa</button></div>';
    }
    return html;
  }
  function telaResultado(pacote) {
    if (pacote.code === 'SIMPLES_FAIXA6' || pacote.code === 'RBT12_ZERO') {
      return telaFora(pacote.code === 'RBT12_ZERO'
        ? 'A receita dos últimos 12 meses precisa ser maior que zero.'
        : 'A receita de 12 meses supera R$ 3,6 milhões. Acima desse sublimite, ICMS e ISS são recolhidos fora do DAS. Esta calculadora não cobre essa situação.');
    }
    if (pacote.code) {
      return '<p class="j-est">Estimativa para 2027</p><h2 class="j-titulo">Os dados não fecham</h2><p class="j-frase">' + esc(pacote.message || 'Não foi possível calcular com os dados informados.') + '</p><p>Nenhum resultado é exibido.</p>' +
        '<div class="j-nav"><button type="button" class="btn btn-amarelo" id="jAjustar">Ajustar dados</button><button type="button" class="btn btn-sec" id="jVoltar">Voltar</button></div>';
    }
    var res = pacote.res;
    if (res.bloqueio) {
      return '<p class="j-est">Estimativa para 2027</p><h2 class="j-titulo">Os dados não fecham</h2><p class="j-frase">' + esc(res.bloqueio) + '</p><p>Nenhum resultado é exibido.</p>' +
        '<div class="j-nav"><button type="button" class="btn btn-amarelo" id="jAjustar">Ajustar dados</button><button type="button" class="btn btn-sec" id="jVoltar">Voltar</button></div>';
    }
    var c = res.ref;
    var html = '';
    if (c.kind === 'regular') {
      var p = c.p, z = c.pr[c.zero];
      html += '<p class="j-est">Estimativa para 2027</p><h2 class="j-titulo">' + tituloPreco(p.preco_var) + '</h2>';
      html += '<p class="j-hero-n">' + UI.fmt.pcts(p.preco_var) + '</p><p class="j-rot">Reajuste estimado para preservar seu resultado</p>';
      html += '<p class="j-impacto' + (z.dR < 0 ? ' neg' : '') + '">' + reaisSinal(z.dR) + '</p><p class="j-rot">Impacto mensal estimado no resultado se mantiver os preços atuais</p>';
      if (J.prazosOk) {
        html += '<div class="j-caixa"><strong>E o seu caixa?</strong><span>Impacto estimado no capital de giro: ' + UI.fmt.brl100s(c.dNcg) + '.</span></div>';
        if (J.prazosRef) html += '<p class="j-rot">Prazos de 30 dias, valores de referência.</p>';
      } else {
        html += '<div class="j-caixa"><strong>E o seu caixa?</strong><span>Informe os prazos para estimar o efeito no caixa. O preço e o resultado acima não usam esses prazos.</span></div>' +
          '<div class="j-nav"><button type="button" class="btn btn-sec" id="jPrazos">Informar prazos</button><button type="button" class="btn btn-amarelo" id="jPrazoRef">Usar 30 dias como referência</button></div>';
      }
    } else {
      var s = c.s;
      if (s.mono >= 1 - 1e-9) {
        html += '<p class="j-est">Estimativa para 2027</p><h2 class="j-titulo">Cenário ainda não coberto</h2><p class="j-frase">A receita informada é de PIS/Cofins monofásico. Nenhum número é exibido.</p>';
      } else if (s.nao_coberto) {
        html += '<p class="j-est">Estimativa para 2027</p><h2 class="j-titulo">Parte da receita está fora desta estimativa</h2>';
        html += '<p class="j-hero-n">' + UI.fmt.brl0(s.das_recolher) + '</p><p class="j-rot">Subtotal do DAS, fora do monofásico. A parcela monofásica (' + UI.fmt.pct(s.mono, 0) + ') está em cenário ainda não coberto. Sem preço nem comparação nessa parcela.</p>';
        html += '<div class="j-caixa"><strong>E o seu caixa?</strong><span>O efeito no caixa não é estimado no Simples.</span></div>';
      } else {
        var pr = c.hib[c.prim], z2 = c.hib[c.zero];
        var faixa = J.faixa ? ' Vendas para empresas: ' + (J.faixa.id === 'exato' ? UI.fmt.pct(J.b2b, 0) : J.faixa.nome + ', ' + UI.fmt.pct(J.b2b, 0)) + '.' : '';
        html += '<p class="j-est">Estimativa para 2027</p><h2 class="j-titulo">No Simples, o DAS de 2027 permanece.</h2>';
        html += '<p class="j-hero-n">' + UI.fmt.pcts(pr.preco_var) + '</p><p class="j-rot">Reajuste estimado para preservar seu resultado, se recolher IBS e CBS por fora</p>';
        html += '<p class="j-impacto' + (z2.dR < 0 ? ' neg' : '') + '">' + reaisSinal(z2.dR) + '</p><p class="j-rot">Impacto mensal estimado no resultado se mantiver os preços atuais e recolher por fora</p>';
        html += '<p class="j-resumo">Carga mantida. DAS de ' + UI.fmt.brl0(s.das_recolher) + ' por mês.' + faixa + '</p>';
        html += '<div class="j-caixa"><strong>E o seu caixa?</strong><span>O efeito no caixa não é estimado no Simples.</span></div>';
      }
    }
    if (!(c.kind === 'simples' && c.s.mono >= 1 - 1e-9)) html += detalhes(pacote);
    html += rodapeResultado() + painelExtra();
    return html;
  }
  function telaFora(msg) {
    return '<h2>Esta situação fica fora da calculadora</h2><p class="j-frase">' + msg + '</p><p>Nenhum número é exibido.</p>' +
      '<div class="cta"><p>Um especialista pode ver o caso com os documentos da empresa.</p><a class="btn btn-pri" href="' + CTA + '" target="_blank" rel="noopener noreferrer">Fale com um especialista</a></div>' +
      '<p><button type="button" class="j-link" id="jInicio">Voltar ao início</button></p>';
  }
  function desenhar(html, passo) {
    $('jLanding').hidden = true;
    var box = $('jFluxo');
    box.hidden = false;
    box.innerHTML = html;
    box.setAttribute('data-passo', passo || '');
    ligar();
  }
  function mostrarPasso() {
    var lista = passos();
    if (J.passo >= lista.length) J.passo = lista.length - 1;
    if (J.passo < 0) J.passo = 0;
    var id = lista[J.passo];
    var mapa = {
      setor: telaSetor, regime: telaRegime, faturamento: telaFaturamento, compras: telaCompras, pserv: telaPserv,
      trib: telaTrib, stmono: telaSt, fator: telaFator, folha: telaFolha, rbt12: telaRbt, b2b: telaB2b, conferencia: telaConferencia
    };
    if (UI.invalidar) UI.invalidar();
    desenhar(mapa[id](), id);
    if (id === 'faturamento' && J.F != null) $('jValor').value = String(J.F).replace('.', ',');
    if (id === 'compras' && J.C != null) $('jValor').value = String(J.C).replace('.', ',');
    if (id === 'pserv' && J.pServ != null) $('jValor').value = String(Math.round(J.pServ * 1000) / 10).replace('.', ',');
    if (id === 'folha' && J.folha12 != null) $('jValor').value = String(J.folha12).replace('.', ',');
    if (id === 'rbt12' && J.rbt12 != null && !J.rbt12Ref) $('jValor').value = String(J.rbt12).replace('.', ',');
    if (id === 'stmono') {
      if (J.st != null) $('jSt').value = String(Math.round(J.st * 1000) / 10).replace('.', ',');
      if (J.mono != null) $('jMono').value = String(Math.round(J.mono * 1000) / 10).replace('.', ',');
    }
    if (id === 'b2b' && J.exato && J.b2b != null && $('jExatoValor')) $('jExatoValor').value = String(Math.round(J.b2b * 1000) / 10).replace('.', ',');
  }
  function publicar(pacote) {
    var aberto = $('resultado') && !$('resultado').hidden;
    ultimo = pacote;
    if (pacote.formSrc && UI.preencher) UI.preencher(pacote.formSrc);
    desenhar(telaResultado(pacote), 'resultado');
    var pode = aberto && pacote.res && !pacote.res.bloqueio && !pacote.code;
    if (pode) UI.exibirCompleto(pacote.res);
    else if (UI.invalidar) UI.invalidar();
  }
  function aplicarEscolha(passo, id) {
    if (id === 'naosei') {
      J.ajuda = passo;
      if (passo === 'regime') J.regime = null;
      if (passo === 'trib') { J.trib = 'naosei'; J.st = null; J.mono = null; }
      if (passo === 'fator') { J.enq = null; J.folha12 = null; }
      return false;
    }
    if (passo === 'folha') {
      J.enq = id;
      J.folha12 = null;
      J.ajuda = 'anexo';
      return true;
    }
    J.ajuda = null;
    if (passo === 'setor') J.atividade = id;
    if (passo === 'regime') J.regime = id;
    if (passo === 'trib') {
      J.trib = id;
      if (id === 'nao') { J.st = 0; J.mono = 0; }
    }
    if (passo === 'fator') {
      J.enq = id;
      if (id !== 'FR') J.folha12 = null;
    }
    if (passo === 'b2b') {
      J.exato = false;
      J.faixa = FAIXAS.filter(function (f) { return f.id === id; })[0];
      J.b2b = J.faixa ? J.faixa.pct : null;
    }
    return passo === 'setor' || passo === 'regime' || passo === 'trib' || passo === 'fator' || passo === 'b2b';
  }
  function seguir() {
    cancelar();
    var id = passos()[J.passo];
    if (id === 'setor' && !J.atividade) return erro('Escolha a atividade.');
    if (id === 'regime' && !J.regime) return erro('Escolha o regime. Sem o regime não há simulação.');
    if (id === 'faturamento') {
      var f = lerNumero('jValor');
      if (!f.ok) return erro('Informe o faturamento só com números.');
      if (!(f.v > 0)) return erro('Informe o faturamento mensal.');
      J.F = f.v;
    }
    if (id === 'compras') {
      var c = lerNumero('jValor');
      if (!c.ok) return erro('Informe as compras só com números.');
      if (c.vazio || c.v == null) return erro('Informe as compras de empresas no mês. Zero é um valor válido.');
      if (c.v < 0) return erro('As compras não podem ser negativas.');
      if (J.F > 0 && c.v > J.F * 1.5) return erro('As compras superam 150% do faturamento. Confira os valores.');
      J.C = c.v;
    }
    if (id === 'pserv') {
      var ps = lerNumero('jValor');
      if (!ps.ok || ps.vazio || ps.v == null) return erro('Informe a parcela de serviços na receita. A estimativa é sua.');
      if (ps.v < 0 || ps.v > 100) return erro('Informe um percentual entre 0 e 100.');
      J.pServ = ps.v / 100;
    }
    if (id === 'trib') {
      if (J.trib === 'naosei' || (J.trib !== 'sim' && J.trib !== 'nao')) return erro('Escolha Sim ou Não. Sem essa resposta a calculadora não estima o preço.');
    }
    if (id === 'stmono') {
      var st = lerNumero('jSt'), mo = lerNumero('jMono');
      if (!st.ok || !mo.ok || st.vazio || mo.vazio || st.v == null || mo.v == null) return erro('Informe as duas parcelas. Zero é um valor válido.');
      if (st.v < 0 || mo.v < 0 || st.v > 100 || mo.v > 100) return erro('Informe um percentual entre 0 e 100.');
      J.st = st.v / 100; J.mono = mo.v / 100; J.trib = 'sim';
    }
    if (id === 'fator') {
      if (J.ajuda === 'fator' || !J.enq) return erro('Escolha o anexo ou o Fator R. Sem isso a calculadora não escolhe um enquadramento.');
    }
    if (id === 'folha') {
      if (J.ajuda === 'anexo') {
        if (J.enq !== 'III' && J.enq !== 'IV' && J.enq !== 'V') return erro('Escolha o anexo que aparece no DAS.');
        J.folha12 = null;
        J.ajuda = null;
        var dest = passos().indexOf('rbt12');
        J.passo = dest < 0 ? passos().length - 1 : dest;
        mostrarPasso();
        return;
      }
      var fo = lerNumero('jValor');
      if (!fo.ok || fo.vazio || fo.v == null) return erro('Informe a folha com encargos (FS12). Zero é um valor válido.');
      if (fo.v < 0) return erro('A folha não pode ser negativa.');
      J.folha12 = fo.v; J.enq = 'FR';
    }
    if (id === 'rbt12') {
      if (J.rbt12Ref) J.rbt12 = null;
      else {
        var rb = lerNumero('jValor');
        if (!rb.ok || rb.vazio || rb.v == null) return erro('Informe a receita de 12 meses ou use a referência na conferência.');
        if (rb.v <= 0) return erro('A receita dos últimos 12 meses precisa ser maior que zero.');
        if (rb.v > 3600000) { desenhar(telaFora('A receita de 12 meses supera R$ 3,6 milhões. Acima desse sublimite, ICMS e ISS são recolhidos fora do DAS. Esta calculadora não cobre essa situação.'), 'fora'); return; }
        J.rbt12 = rb.v;
      }
    }
    if (id === 'b2b') {
      if (J.exato) {
        var ex = lerNumero('jExatoValor');
        if (!ex.ok || ex.vazio || ex.v == null || ex.v < 0 || ex.v > 100) return erro('Informe o percentual exato entre 0 e 100.');
        J.b2b = ex.v / 100;
        J.faixa = { id: 'exato', nome: 'percentual informado', pct: J.b2b };
      } else if (J.b2b == null || !J.faixa) return erro('Escolha uma faixa. O percentual de cada opção está escrito nela.');
    }
    J.passo += 1;
    J.ajuda = null;
    if (J.passo >= passos().length) J.passo = passos().length - 1;
    mostrarPasso();
  }
  function abrirAjustar() {
    var pacote = calcularJornada();
    ultimo = pacote;
    if (pacote.formSrc && UI.preencher) UI.preencher(pacote.formSrc);
    if (!$('resultado').hidden && pacote.res && !pacote.code && !pacote.res.bloqueio) UI.exibirCompleto(pacote.res);
    else if (pacote.code || (pacote.res && pacote.res.bloqueio)) UI.invalidar();
    $('form').hidden = false;
    $('jornada').hidden = true;
    $('form').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function aplicarInp(inp) {
    J.atividade = inp.atividade;
    J.regime = inp.regime;
    J.F = inp.F;
    J.C = inp.C;
    J.pServ = inp.pServ;
    J.folha12 = inp.folha12;
    J.enq = inp.enq || null;
    J.rbt12 = inp.rbt12;
    J.rbt12Ref = inp.rbt12 == null && !!inp.referencia;
    J.b2b = inp.b2b;
    J.faixa = faixaDe(inp.b2b);
    J.exato = !!(J.faixa && J.faixa.id === 'exato');
    J.margem = inp.margem;
    J.PMR = inp.PMR;
    J.PMP = inp.PMP;
    J.prazosOk = inp.PMR != null && inp.PMP != null;
    J.prazosRef = false;
    J.a = inp.a; J.ae = inp.ae; J.iss = inp.iss; J.isc = inp.isc;
    J.ipi = inp.ipi; J.ipiC = inp.ipiC; J.st = inp.st; J.mono = inp.m;
    J.s = inp.s; J.D = inp.D; J.pServC = inp.pServC; J.pTrat = inp.pTrat;
    J.trat = inp.trat || 'padrao'; J.zfm = !!inp.zfm; J.premissa = inp.premissa || 'base';
    J.referencia = !!inp.referencia;
    J.ajuda = null;
    if (J.atividade === 'comercio' || J.atividade === 'mista') {
      if ((J.st || 0) > 0 || (J.mono || 0) > 0) J.trib = 'sim';
      else if (J.st === 0 && J.mono === 0) J.trib = 'nao';
      else J.trib = null;
    } else J.trib = null;
  }
  function ligar() {
    var box = $('jFluxo');
    Array.prototype.forEach.call(box.querySelectorAll('.j-op[data-id]'), function (bt) {
      bt.addEventListener('click', function () {
        var passo = passos()[J.passo];
        var avanca = aplicarEscolha(passo, bt.getAttribute('data-id'));
        mostrarPasso();
        if (avanca) agendarAvanco();
      });
    });
    var ex = $('jExato');
    if (ex) ex.addEventListener('click', function () { cancelar(); J.exato = true; J.faixa = null; J.b2b = null; J.ajuda = null; mostrarPasso(); });
    var segue = $('jSegue'); if (segue) segue.addEventListener('click', seguir);
    var ver = $('jVerResultado');
    if (ver) ver.addEventListener('click', function () {
      if (!$('confirmaRef') || !$('confirmaRef').checked) return;
      publicar(calcularJornada());
    });
    var voltar = $('jVoltar');
    if (voltar) voltar.addEventListener('click', function () {
      cancelar();
      if (passos()[J.passo] === 'folha' && J.ajuda === 'anexo') {
        J.ajuda = null;
        J.enq = 'FR';
        J.folha12 = null;
        mostrarPasso();
        return;
      }
      if ($('jCompleto') || ($('jFluxo').getAttribute('data-passo') === 'resultado')) { J.ajuda = null; mostrarPasso(); return; }
      if (J.passo > 0) { J.passo -= 1; J.ajuda = null; mostrarPasso(); }
      else { $('jLanding').hidden = false; $('jFluxo').hidden = true; if (UI.invalidar) UI.invalidar(); }
    });
    var mei = $('jMei'); if (mei) mei.addEventListener('click', function () { cancelar(); desenhar(telaFora('O MEI fica fora desta calculadora. Nenhum número é exibido.'), 'fora'); });
    var ajuda = $('jAjuda');
    if (ajuda) ajuda.addEventListener('click', function () {
      var passo = passos()[J.passo];
      if (passo === 'compras') J.ajuda = 'compras';
      if (passo === 'folha') J.ajuda = 'anexo';
      if (passo === 'rbt12') { J.rbt12Ref = true; J.ajuda = 'rbt'; }
      mostrarPasso();
    });
    var conf = $('confirmaRef');
    if (conf && ver) {
      var sync = function () { ver.disabled = !conf.checked; };
      conf.addEventListener('change', sync);
      conf.addEventListener('input', sync);
      var lab = box.querySelector('label[for="confirmaRef"]');
      if (lab) lab.addEventListener('click', function () { setTimeout(sync, 0); });
    }
    var aj = $('jAjustar'); if (aj) aj.addEventListener('click', abrirAjustar);
    var completo = $('jCompleto');
    if (completo && ultimo && ultimo.res) completo.addEventListener('click', function () {
      if (ultimo.formSrc && UI.preencher) UI.preencher(ultimo.formSrc);
      UI.exibirCompleto(ultimo.res);
      $('resultado').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    var margem = $('jMargem'); if (margem) margem.addEventListener('click', function () { J.ajuda = 'margem'; publicar(ultimo); });
    var aplicaM = $('jAplicaMargem');
    if (aplicaM) aplicaM.addEventListener('click', function () {
      var m = lerNumero('jValor');
      if (!m.ok) return erro('Informe a margem só com números.');
      J.margem = m.vazio ? null : m.v / 100;
      J.ajuda = null;
      publicar(calcularJornada());
    });
    var pz = $('jPrazos'); if (pz) pz.addEventListener('click', function () { J.ajuda = 'prazos'; publicar(ultimo); });
    var pref = $('jPrazoRef');
    if (pref) pref.addEventListener('click', function () {
      J.prazosOk = true; J.prazosRef = true; J.PMR = null; J.PMP = null; J.ajuda = null;
      publicar(calcularJornada());
    });
    var aplicaP = $('jAplicaPrazos');
    if (aplicaP) aplicaP.addEventListener('click', function () {
      var a = lerNumero('jPmr'), b = lerNumero('jPmp');
      if (!a.ok || !b.ok || a.vazio || b.vazio || a.v < 0 || b.v < 0) return erro('Informe os dois prazos. Zero é à vista.');
      J.PMR = a.v; J.PMP = b.v; J.prazosOk = true; J.prazosRef = false; J.ajuda = null;
      publicar(calcularJornada());
    });
    var inicio = $('jInicio'); if (inicio) inicio.addEventListener('click', function () { $('jLanding').hidden = false; $('jFluxo').hidden = true; });
  }
  function voltarAsPerguntas(ev) {
    if (ev) ev.preventDefault();
    if (UI.snapshot) aplicarInp(UI.snapshot());
    $('form').hidden = true;
    $('jornada').hidden = false;
    $('jLanding').hidden = true;
    var i = passos().indexOf('conferencia');
    J.passo = i < 0 ? 0 : i;
    J.ajuda = null;
    mostrarPasso();
  }
  $('jComecar').addEventListener('click', function () { cancelar(); J.passo = 0; mostrarPasso(); });
  if ($('jVoltarJornada')) $('jVoltarJornada').addEventListener('click', voltarAsPerguntas);
  window.FusekJornada = {
    estado: function () { return J; },
    calcular: calcularJornada,
    faixas: FAIXAS,
    receber: function (inp) {
      if (!inp) return;
      aplicarInp(inp);
      var i = passos().indexOf('conferencia');
      J.passo = i < 0 ? 0 : i;
    }
  };
})();
/* JORNADA:END */
