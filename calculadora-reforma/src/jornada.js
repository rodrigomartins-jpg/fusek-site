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
    { id: 'quase', nome: 'Quase todas', pct: 1 }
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
    pTrat: 'O tratamento escolhido vale para 100% das vendas, porque a parcela não foi informada.'
  };
  var J = {
    passo: 0, atividade: null, regime: null, F: null, C: null, pServ: null,
    folha12: null, enq: null, folhaAnexo: false, rbt12: null, rbt12Ref: false,
    b2b: null, faixa: null, margem: null, PMR: null, PMP: null, prazosOk: false, prazosRef: false,
    ajuda: null, exato: false
  };
  var ultimo = null;

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
  function passos() {
    var p = ['setor', 'regime', 'faturamento', 'compras'];
    if (J.atividade === 'mista') p.push('pserv');
    if (J.regime === 'Simples') {
      if (J.atividade === 'servicos' || J.atividade === 'mista') p.push('folha');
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
  function moeda(n) {
    return UI.fmt.brl0(n);
  }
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
    var voltar = J.passo > 0 ? '<button type="button" class="btn btn-sec" id="jVoltar">Voltar</button>' : '';
    return '<div class="j-nav">' + voltar + '<button type="button" class="btn btn-amarelo" id="' + id + '">' + primario + '</button></div>';
  }
  function cabeca(titulo, lead) {
    var n = passos().length;
    return '<p class="j-prog">Pergunta ' + (J.passo + 1) + ' de ' + n + '</p><h2>' + titulo + '</h2>' + (lead ? '<p class="j-lead">' + lead + '</p>' : '');
  }
  function opcoes(lista, atual, extra) {
    return lista.map(function (x) {
      var on = atual === x.id ? ' on' : '';
      var apo = x.apo ? '<small>' + esc(x.apo) + '</small>' : (x.pct != null ? '<small>' + UI.fmt.pct(x.pct, 0) + '</small>' : '');
      return '<button type="button" class="j-op' + on + '" data-id="' + x.id + '">' + esc(x.nome) + apo + '</button>';
    }).join('') + (extra || '');
  }

  function telaSetor() {
    return cabeca('O que sua empresa faz?', 'A atividade define quais perguntas vêm a seguir.') +
      opcoes(SETORES, J.atividade) +
      '<p><button type="button" class="j-link" id="jMei">Minha empresa é MEI</button></p>' +
      botoes('Continuar', 'jSegue');
  }
  function telaRegime() {
    return cabeca('Como sua empresa é tributada hoje?', 'Simples Nacional paga uma guia única por mês, o DAS. Lucro Presumido e Lucro Real pagam guias separadas.') +
      opcoes(REGIMES, J.regime) + botoes('Continuar', 'jSegue');
  }
  function telaFaturamento() {
    return cabeca('Quanto sua empresa fatura por mês?', 'Média dos últimos meses, com os impostos incluídos no preço.') +
      campoValor('Faturamento mensal', 'jValor', 'R$', 'Sem este valor a simulação não começa.') +
      botoes('Continuar', 'jSegue');
  }
  function telaCompras() {
    var ajuda = J.ajuda === 'compras'
      ? '<div class="aviso aviso-info">As compras estão nas notas de fornecedores com CNPJ. Salários, pró-labore e aluguel de pessoa física não entram. Zero é um valor válido, quando não houve compra de empresas no mês. Não há valor de referência para este campo.</div>'
      : '';
    return cabeca('Quanto sua empresa compra por mês de outras empresas?', 'Fornecedores com CNPJ. Salários, pró-labore e aluguel de pessoa física não entram.') +
      ajuda + campoValor('Compras de empresas no mês', 'jValor', 'R$', 'Zero é um valor válido.') +
      '<p><button type="button" class="j-link" id="jAjuda">Não sei onde encontrar</button></p>' +
      botoes('Continuar', 'jSegue');
  }
  function telaPserv() {
    return cabeca('Do faturamento, quanto vem de serviços?', 'Uma estimativa basta. O restante é mercadoria. Não há valor de referência: a divisão é da empresa.') +
      campoValor('Parcela da receita com serviços', 'jValor', '', 'Informe um percentual de 0 a 100. Zero é um valor válido.') +
      botoes('Continuar', 'jSegue');
  }
  function telaFolha() {
    if (J.ajuda === 'anexo') {
      return cabeca('Qual anexo aparece no DAS?', 'Sem a folha não há referência. O anexo do DAS define o enquadramento. Dá para voltar e informar a folha.') +
        opcoes([{ id: 'III', nome: 'Anexo III' }, { id: 'IV', nome: 'Anexo IV' }, { id: 'V', nome: 'Anexo V' }], J.enq) +
        botoes('Continuar', 'jSegue');
    }
    return cabeca('Quanto a empresa pagou de salários e pró-labore nos últimos 12 meses?', 'Inclui encargos. Zero é um valor válido e significa Fator R igual a zero.') +
      campoValor('Folha e pró-labore em 12 meses', 'jValor', 'R$', 'Este valor não tem referência.') +
      '<p><button type="button" class="j-link" id="jAjuda">Não sei. Quero escolher o anexo do DAS</button></p>' +
      botoes('Continuar', 'jSegue');
  }
  function telaRbt() {
    var ajuda = J.ajuda === 'rbt'
      ? '<div class="aviso aviso-info">A receita dos últimos 12 meses aparece no extrato do Simples como RBT12. Se seguir sem o número, a conferência mostra 12 vezes o faturamento do mês para confirmação.</div>'
      : '';
    return cabeca('Quanto sua empresa faturou nos últimos 12 meses?', 'É a receita bruta dos últimos 12 meses, a RBT12 do Simples.') +
      ajuda + campoValor('Receita dos últimos 12 meses', 'jValor', 'R$', 'Acima de R$ 3,6 milhões a calculadora não cobre.') +
      '<p><button type="button" class="j-link" id="jAjuda">Não sei. Usar 12 vezes o mês, na conferência</button></p>' +
      botoes('Continuar', 'jSegue');
  }
  function telaB2b() {
    var extra = '<button type="button" class="j-op' + (J.exato ? ' on' : '') + '" id="jExato">Informar o percentual exato</button>' +
      (J.exato ? campoValor('Percentual exato de vendas para empresas', 'jExatoValor', '', 'De 0 a 100. O resultado repete o número usado.') : '');
    return cabeca('Quanto das vendas vai para outras empresas?', 'Cada faixa mostra o percentual que a simulação usa. O resultado repete a faixa e o percentual.') +
      opcoes(FAIXAS, J.faixa) + extra + '<p class="inline-erro" id="jErro" hidden></p>' + botoes('Continuar', 'jSegue');
  }
  function montarEntrada() {
    var base = {
      atividade: J.atividade, regime: J.regime, F: J.F, C: J.C, premissa: 'base',
      margem: J.margem, pServ: J.atividade === 'mista' ? J.pServ : null,
      folha12: J.folhaAnexo ? null : J.folha12, enq: J.enq,
      rbt12: J.rbt12Ref ? null : J.rbt12, b2b: J.b2b, referencia: true
    };
    if (J.prazosOk && !J.prazosRef) { base.PMR = J.PMR; base.PMP = J.PMP; }
    var prep = K.preparar(base);
    return prep;
  }
  function calcularJornada() {
    var prep = montarEntrada();
    if (prep.faltas && prep.faltas.length) return { code: 'FALTA', faltas: prep.faltas };
    var src = Object.assign({}, prep.src);
    if (J.prazosRef) { src.referencia = true; src.PMR = null; src.PMP = null; }
    else { src.referencia = false; src.PMR = J.prazosOk ? J.PMR : null; src.PMP = J.prazosOk ? J.PMP : null; }
    try { return { res: K.calcular(src), usados: prep.usados.filter(function (u) { return u.key !== 'PMR' && u.key !== 'PMP' || J.prazosRef; }) }; }
    catch (e) { return { code: e.code || 'ERRO', message: e.message }; }
  }
  function telaConferencia() {
    var prep = montarEntrada();
    var faltas = (prep.faltas || []).filter(function (f) { return f.key !== 'PMR' && f.key !== 'PMP'; });
    if (faltas.length) {
      return cabeca('Falta um dado da empresa', 'Sem este valor a simulação não começa, e não há referência para preenchê-lo.') +
        '<p>' + esc(faltas.map(function (f) { return f.rotulo; }).join(', ')) + '</p>' + botoes('Voltar', 'jVoltar');
    }
    var usados = prep.usados.filter(function (u) { return u.key !== 'PMR' && u.key !== 'PMP'; });
    var infos = '<div class="j-ref"><strong>O que foi informado</strong><span>' + esc(nomeSetor(J.atividade)) + ', ' + esc(nomeRegime(J.regime)) + ', faturamento de ' + moeda(J.F) + ' e compras de ' + moeda(J.C) + ' por mês.' +
      (J.atividade === 'mista' ? ' Serviços na receita: ' + UI.fmt.pct(J.pServ, 0) + '.' : '') +
      (J.faixa ? ' Vendas para empresas: ' + esc(J.faixa.nome) + ', ' + UI.fmt.pct(J.faixa.pct, 0) + '.' : '') +
      '</span></div>';
    infos += '<div class="j-ref"><strong>Premissa de fornecedor</strong><span>O fornecedor mantém o preço antes de IBS e CBS. Dá para trocar em Ajustar dados.</span></div>';
    var refs = usados.map(function (u) {
      return '<div class="j-ref"><strong>' + esc(u.rotulo) + '</strong><span>' + esc(MOTIVO[u.key] || 'Valor de referência deste cenário.') + '</span></div>';
    }).join('');
    return cabeca('Confira os valores desta simulação', 'Nada desta lista entra no cálculo antes da confirmação. Os prazos ficam em branco: o caixa só aparece se forem informados ou se os 30 dias forem aceitos depois.') +
      infos + refs +
      '<label class="j-check" for="confirmaRef"><input type="checkbox" id="confirmaRef"> Confirmo o uso destes valores de referência nesta simulação</label>' +
      '<div class="j-nav"><button type="button" class="btn btn-sec" id="jVoltar">Voltar</button>' +
      '<button type="button" class="btn btn-amarelo" id="jVerResultado" disabled>Ver o resultado</button></div>' +
      '<p><button type="button" class="j-link" id="jAjustar">Ajustar dados</button></p>';
  }
  function cartao(t, v, s) {
    return '<div class="kpi"><div class="kpi-t">' + t + '</div><div class="kpi-v">' + v + '</div><div class="kpi-s">' + s + '</div></div>';
  }
  function telaResultado(pacote) {
    if (pacote.code === 'SIMPLES_FAIXA6' || pacote.code === 'RBT12_ZERO') {
      return telaFora(pacote.code === 'RBT12_ZERO'
        ? 'A receita dos últimos 12 meses precisa ser maior que zero.'
        : 'A receita de 12 meses supera R$ 3,6 milhões. Acima desse sublimite, ICMS e ISS são recolhidos fora do DAS. Esta calculadora não cobre essa situação.');
    }
    if (pacote.code) {
      return cabeca('Os dados não fecham', '') + '<p class="j-frase">' + esc(pacote.message || 'Não foi possível calcular com os dados informados.') + '</p>' +
        '<p>Nenhum resultado é exibido.</p><div class="j-nav"><button type="button" class="btn btn-amarelo" id="jAjustar">Ajustar dados</button><button type="button" class="btn btn-sec" id="jVoltar">Voltar</button></div>';
    }
    var res = pacote.res;
    if (res.bloqueio) {
      return cabeca('Os dados não fecham', '') + '<p class="j-frase">' + esc(res.bloqueio) + '</p><p>Nenhum resultado é exibido.</p>' +
        '<div class="j-nav"><button type="button" class="btn btn-amarelo" id="jAjustar">Ajustar dados</button></div>';
    }
    var c = res.ref, i = res.i;
    var html = '<p class="j-prog">Resultado estimado para 2027</p>';
    if (c.kind === 'regular') {
      var p = c.p, z = c.pr[c.zero];
      var t = UI.fmt.efeitoTxt(z.dR, z.R0, z.R, res.temMargem, i.F);
      t.s = t.s.replace('Informe a margem em Refinar para ver o resultado.', 'A margem pode ser informada abaixo.');
      html += '<p class="j-frase">O preço que preserva o resultado fica ' + UI.fmt.pcts(p.preco_var) + ' em relação ao de hoje.</p>';
      html += '<div class="kpis">' + cartao('Preço que preserva o resultado', UI.fmt.varTxt(p.preco_var, p.G - p.F0), 'Preço ao cliente de ' + UI.fmt.brl100(p.G) + ' por mês.') +
        cartao('Se o preço ficar como hoje', t.v, t.s) + '</div>';
      if (J.prazosOk) {
        html += '<div class="kpis" style="margin-top:12px">' + cartao('Impacto estimado no capital de giro', UI.fmt.brl100s(c.dNcg), (J.prazosRef ? 'Prazos de 30 dias, valores de referência. ' : '') + 'Valor negativo indica menos capital empatado.') + '</div>';
      } else {
        html += '<p class="j-lead">Informe os prazos para estimar o efeito no caixa. O preço e o resultado acima não usam esses prazos.</p>' +
          '<div class="j-nav"><button type="button" class="btn btn-sec" id="jPrazos">Informar prazos</button><button type="button" class="btn btn-amarelo" id="jPrazoRef">Usar 30 dias como referência</button></div>';
      }
    } else {
      var s = c.s;
      if (s.mono >= 1 - 1e-9) {
        html += '<p class="j-frase">Cenário ainda não coberto. A receita informada é de PIS/Cofins monofásico. Nenhum número é exibido.</p>';
      } else if (s.nao_coberto) {
        html += '<p class="j-frase">Subtotal do DAS, fora do monofásico: ' + UI.fmt.brl0(s.das_recolher) + ' por mês. A parcela monofásica (' + UI.fmt.pct(s.mono, 0) + ') está em cenário ainda não coberto. Sem preço, crédito ou comparação nessa parcela.</p>';
        html += '<p>O efeito no caixa não é estimado no Simples.</p>';
      } else {
        var pr = c.hib[c.prim];
        var faixa = J.faixa ? ' Faixa ' + J.faixa.nome + ', ' + UI.fmt.pct(J.b2b, 0) + ' de vendas para empresas.' : '';
        html += '<p class="j-frase">No Simples, o DAS de 2027 permanece. Recolher IBS e CBS por fora muda o preço que preserva o resultado.</p>';
        html += '<div class="kpis">' +
          cartao('Permanecer no Simples', 'Carga mantida', 'DAS de ' + UI.fmt.brl0(s.das_recolher) + ' por mês.') +
          cartao('Crédito que o cliente empresa aproveita', UI.fmt.brl100(s.credito_cliente_27_mes), 'por mês no Simples.' + faixa) +
          cartao('Recolhendo IBS/CBS por fora', UI.fmt.pcts(pr.preco_var), 'Reajuste que preserva o resultado.') +
          '</div><p>O efeito no caixa não é estimado no Simples. Quem já optou pelo regime regular pode cancelar a opção até 20/12/2026.</p>';
      }
    }
    if (pacote.usados && pacote.usados.length && !(c.kind === 'simples' && c.s.mono >= 1 - 1e-9)) {
      html += '<h3 class="bloco-t">Valores de referência usados</h3><ul class="lista">' + pacote.usados.filter(function (u) { return u.key !== 'PMR' && u.key !== 'PMP'; }).map(function (u) { return '<li>' + esc(u.rotulo) + '</li>'; }).join('') + '</ul>';
    }
    html += '<div class="j-nav"><button type="button" class="btn btn-amarelo" id="jCompleto">Ver o cálculo completo</button><button type="button" class="btn btn-sec" id="jMargem">Informar a margem</button></div>';
    html += '<p><button type="button" class="j-link" id="jAjustar">Ajustar dados</button></p>';
    html += '<div class="cta"><p>Antes de mudar preços ou regime, vale confrontar estes números com contratos, fornecedores e clientes.</p><a class="btn btn-pri" href="' + CTA + '" target="_blank" rel="noopener noreferrer">Fale com um especialista</a></div>';
    if (J.ajuda === 'margem') {
      html += '<div class="card" style="margin-top:16px"><h2>Margem operacional</h2><p class="j-lead">Opcional. Sem a margem, o efeito no resultado aparece em reais e em pontos percentuais do faturamento. Em branco não vira zero.</p>' +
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
  function telaFora(msg) {
    return '<h2>Esta situação fica fora da calculadora</h2><p class="j-frase">' + msg + '</p><p>Nenhum número é exibido.</p>' +
      '<div class="cta"><p>Um especialista pode ver o caso com os documentos da empresa.</p><a class="btn btn-pri" href="' + CTA + '" target="_blank" rel="noopener noreferrer">Fale com um especialista</a></div>' +
      '<p><button type="button" class="j-link" id="jInicio">Voltar ao início</button></p>';
  }
  function desenhar(html) {
    $('jLanding').hidden = true;
    var box = $('jFluxo');
    box.hidden = false;
    box.innerHTML = html;
    ligar();
  }
  function mostrarPasso() {
    var id = passos()[J.passo];
    var mapa = { setor: telaSetor, regime: telaRegime, faturamento: telaFaturamento, compras: telaCompras, pserv: telaPserv, folha: telaFolha, rbt12: telaRbt, b2b: telaB2b, conferencia: telaConferencia };
    desenhar(mapa[id]());
    if (id === 'faturamento' && J.F != null) $('jValor').value = String(J.F).replace('.', ',');
    if (id === 'compras' && J.C != null) $('jValor').value = String(J.C).replace('.', ',');
    if (id === 'pserv' && J.pServ != null) $('jValor').value = String(Math.round(J.pServ * 1000) / 10).replace('.', ',');
    if (id === 'folha' && J.ajuda !== 'anexo' && J.folha12 != null) $('jValor').value = String(J.folha12).replace('.', ',');
    if (id === 'rbt12' && J.rbt12 != null) $('jValor').value = String(J.rbt12).replace('.', ',');
  }
  function seguir() {
    var id = passos()[J.passo];
    if (id === 'setor') { if (!J.atividade) return erro('Escolha a atividade.'); }
    if (id === 'regime') { if (!J.regime) return erro('Escolha o regime. Sem o regime não há simulação.'); }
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
    if (id === 'folha') {
      if (J.ajuda === 'anexo') {
        if (!J.enq) return erro('Escolha o anexo do DAS ou volte e informe a folha.');
        J.folhaAnexo = true; J.folha12 = null;
      } else {
        var fo = lerNumero('jValor');
        if (!fo.ok || fo.vazio || fo.v == null) return erro('Informe a folha ou escolha o anexo do DAS.');
        if (fo.v < 0) return erro('A folha não pode ser negativa.');
        J.folha12 = fo.v; J.folhaAnexo = false; J.enq = null;
      }
    }
    if (id === 'rbt12') {
      if (J.rbt12Ref) { J.rbt12 = null; }
      else {
        var rb = lerNumero('jValor');
        if (!rb.ok || rb.vazio || rb.v == null) return erro('Informe a receita de 12 meses ou use a referência na conferência.');
        if (rb.v <= 0) return erro('A receita dos últimos 12 meses precisa ser maior que zero.');
        if (rb.v > 3600000) { desenhar(telaFora('A receita de 12 meses supera R$ 3,6 milhões. Acima desse sublimite, ICMS e ISS são recolhidos fora do DAS. Esta calculadora não cobre essa situação.')); return; }
        J.rbt12 = rb.v;
      }
    }
    if (id === 'b2b') {
      if (J.exato) {
        var ex = lerNumero('jExatoValor');
        if (!ex.ok || ex.vazio || ex.v == null || ex.v < 0 || ex.v > 100) return erro('Informe o percentual exato entre 0 e 100.');
        J.b2b = ex.v / 100;
        J.faixa = { nome: 'percentual informado', pct: J.b2b };
      } else if (J.b2b == null || !J.faixa) return erro('Escolha uma faixa. O percentual de cada opção está escrito nela.');
    }
    J.passo += 1;
    J.ajuda = null;
    if (J.passo >= passos().length) J.passo = passos().length - 1;
    mostrarPasso();
  }
  function abrirAjustar() {
    $('atividade').value = J.atividade || 'comercio';
    $('regime').value = J.regime || 'Presumido';
    if (J.F != null) $('faturamento').value = String(J.F).replace('.', ',');
    if (J.C != null) $('compras').value = String(J.C).replace('.', ',');
    if (J.pServ != null && $('pServ')) $('pServ').value = String(J.pServ * 100).replace('.', ',');
    if (J.folha12 != null && $('folha12')) $('folha12').value = String(J.folha12).replace('.', ',');
    if (J.enq && $('enq')) $('enq').value = J.enq;
    if (J.rbt12 != null && $('rbt12')) $('rbt12').value = String(J.rbt12).replace('.', ',');
    if (J.b2b != null) {
      var sel = $('b2bV').offsetParent ? 'b2bV' : 'b2bR';
      var alvo = $(J.regime === 'Simples' && (J.atividade === 'comercio' || J.atividade === 'industria') ? 'b2bV' : 'b2bR');
      if (alvo) alvo.value = String(Math.round(J.b2b * 100));
    }
    $('referencia').checked = false;
    UI.aplicarVisibilidade();
    $('form').hidden = false;
    $('jornada').hidden = true;
    $('form').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function ligar() {
    var box = $('jFluxo');
    Array.prototype.forEach.call(box.querySelectorAll('.j-op[data-id]'), function (bt) {
      bt.addEventListener('click', function () {
        var id = bt.getAttribute('data-id');
        var passo = passos()[J.passo];
        if (passo === 'setor') J.atividade = id;
        if (passo === 'regime') J.regime = id;
        if (passo === 'folha') J.enq = id;
        if (passo === 'b2b') {
          J.exato = false;
          J.faixa = FAIXAS.filter(function (f) { return f.id === id; })[0];
          J.b2b = J.faixa.pct;
        }
        mostrarPasso();
      });
    });
    var ex = $('jExato'); if (ex) ex.addEventListener('click', function () { J.exato = true; J.faixa = null; J.b2b = null; mostrarPasso(); });
    var segue = $('jSegue'); if (segue) segue.addEventListener('click', seguir);
    var voltar = $('jVoltar'); if (voltar) voltar.addEventListener('click', function () { if (J.passo > 0) { J.passo -= 1; J.ajuda = null; mostrarPasso(); } });
    var mei = $('jMei'); if (mei) mei.addEventListener('click', function () { desenhar(telaFora('O MEI fica fora desta calculadora. Nenhum número é exibido.')); });
    var ajuda = $('jAjuda'); if (ajuda) ajuda.addEventListener('click', function () {
      var passo = passos()[J.passo];
      if (passo === 'compras') J.ajuda = 'compras';
      if (passo === 'folha') J.ajuda = 'anexo';
      if (passo === 'rbt12') { J.rbt12Ref = true; J.ajuda = 'rbt'; }
      mostrarPasso();
    });
    var conf = $('confirmaRef');
    var ver = $('jVerResultado');
    if (conf && ver) {
      var sync = function () { ver.disabled = !conf.checked; };
      conf.addEventListener('change', sync);
      conf.addEventListener('input', sync);
      var lab = box.querySelector('label[for="confirmaRef"]');
      if (lab) lab.addEventListener('click', function () { setTimeout(sync, 0); });
    }
    if (ver) ver.addEventListener('click', function () {
      if (!$('confirmaRef').checked) return;
      ultimo = calcularJornada();
      desenhar(telaResultado(ultimo));
    });
    var aj = $('jAjustar'); if (aj) aj.addEventListener('click', abrirAjustar);
    var completo = $('jCompleto'); if (completo && ultimo && ultimo.res) completo.addEventListener('click', function () { UI.exibirCompleto(ultimo.res); $('resultado').scrollIntoView({ behavior: 'smooth', block: 'start' }); });
    var margem = $('jMargem'); if (margem) margem.addEventListener('click', function () { J.ajuda = 'margem'; desenhar(telaResultado(ultimo)); });
    var aplicaM = $('jAplicaMargem'); if (aplicaM) aplicaM.addEventListener('click', function () {
      var m = lerNumero('jValor');
      if (!m.ok) return erro('Informe a margem só com números.');
      if (m.vazio) { J.margem = null; } else J.margem = m.v / 100;
      J.ajuda = null; ultimo = calcularJornada(); desenhar(telaResultado(ultimo));
    });
    var pz = $('jPrazos'); if (pz) pz.addEventListener('click', function () { J.ajuda = 'prazos'; desenhar(telaResultado(ultimo)); });
    var pref = $('jPrazoRef'); if (pref) pref.addEventListener('click', function () { J.prazosOk = true; J.prazosRef = true; J.PMR = null; J.PMP = null; J.ajuda = null; ultimo = calcularJornada(); desenhar(telaResultado(ultimo)); });
    var aplicaP = $('jAplicaPrazos'); if (aplicaP) aplicaP.addEventListener('click', function () {
      var a = lerNumero('jPmr'), b = lerNumero('jPmp');
      if (!a.ok || !b.ok || a.vazio || b.vazio || a.v < 0 || b.v < 0) return erro('Informe os dois prazos. Zero é à vista.');
      J.PMR = a.v; J.PMP = b.v; J.prazosOk = true; J.prazosRef = false; J.ajuda = null;
      ultimo = calcularJornada(); desenhar(telaResultado(ultimo));
    });
    var inicio = $('jInicio'); if (inicio) inicio.addEventListener('click', function () { $('jLanding').hidden = false; $('jFluxo').hidden = true; });
  }
  $('jComecar').addEventListener('click', function () { J.passo = 0; mostrarPasso(); });
  window.FusekJornada = { estado: function () { return J; }, calcular: calcularJornada, faixas: FAIXAS };
})();
/* JORNADA:END */
