/* Interface do módulo Escala 5x2 e margem. Só monta com sessão da Área do Cliente. */
(function (root) {
  'use strict';
  var WA = 'https://wa.me/5511918985095?text=Ol%C3%A1%2C%20sou%20cliente%20da%20Fu%C5%A1ek%20e%20gostaria%20de%20falar%20com%20o%20meu%20consultor.';
  var DIAS = [
    { id: 'seg', nome: 'Seg', longo: 'Segunda' },
    { id: 'ter', nome: 'Ter', longo: 'Terça' },
    { id: 'qua', nome: 'Qua', longo: 'Quarta' },
    { id: 'qui', nome: 'Qui', longo: 'Quinta' },
    { id: 'sex', nome: 'Sex', longo: 'Sexta' },
    { id: 'sab', nome: 'Sáb', longo: 'Sábado' },
    { id: 'dom', nome: 'Dom', longo: 'Domingo' }
  ];

  function sessaoValida(session) {
    return !!(session && session.user && session.user.id);
  }

  function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}
function brl(n) {
    return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }
  function n1(n) { return n.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }); }
  function n2(n) { return n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function moedaCampo(n) {
    return n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function pp(n) {
    return '−' + n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' p.p.';
  }

  function h(html) {
    var t = document.createElement('template');
    t.innerHTML = html.trim();
    return t.content.firstChild;
  }

  function estilo() {
    if (document.getElementById('escala-estilo')) return;
    var s = document.createElement('style');
    s.id = 'escala-estilo';
    s.textContent = [
      '.es{max-width:920px;margin:0 auto;padding:22px 18px 36px;color:var(--ink)}',
      '.es-logo{height:28px;width:auto}',
      '.es-kicker{margin:14px 0 6px;font-size:12px;letter-spacing:.12em;text-transform:uppercase;color:var(--ocink);font-weight:600}',
      '.es h2{margin:0 0 8px;font-size:clamp(26px,4vw,34px);line-height:1.15;letter-spacing:-.03em;font-weight:600}',
      '.es-lead{margin:0 0 18px;color:var(--soft);max-width:62ch}',
      '.es-abas{display:flex;gap:8px;margin:0 0 16px;flex-wrap:wrap}',
      '.es-aba,.es-btn,.es-preset,.es-etapa button{font:inherit;cursor:pointer}',
      '.es-aba{border:1px solid var(--line);background:#fff;border-radius:999px;padding:8px 14px;font-weight:600;font-size:14px;color:var(--ink)}',
      '.es-aba[aria-selected="true"]{background:var(--g);color:#fff;border-color:var(--g)}',
      '.es-card{background:var(--card);border:1px solid var(--line);border-radius:18px;padding:18px;box-shadow:var(--shadow)}',
      '.es-card+.es-card,.es-bloco{margin-top:14px}',
      '.es-presets{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:16px}',
      '.es-preset{border:1px solid var(--line);background:#fff;border-radius:999px;padding:7px 12px;font-size:13px;font-weight:600;color:var(--ink)}',
      '.es-preset.destaque{box-shadow:inset 0 0 0 1px var(--y)}',
      '.es-preset.on{background:var(--g);color:#fff;border-color:var(--g)}',
      '.es-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px 16px}',
      '.es label{display:block;margin:0 0 6px;font-size:13px;font-weight:600}',
      '.es input,.es select{width:100%;min-height:46px;padding:10px 12px;border:1px solid #C7CDD3;border-radius:12px;background:#fff;font:inherit}',
      '.es input[type=checkbox]{width:16px;height:16px;min-height:16px;padding:0;accent-color:var(--g);vertical-align:middle}',
      '.es-demanda th label{font-size:12px;font-weight:600}',
      '.es-hint{display:block;margin-top:5px;color:var(--soft);font-size:12px;font-weight:400;line-height:1.4}',
      '.es-etapa{display:flex;gap:8px;flex-wrap:wrap}',
      '.es-etapa button{flex:1;text-align:left;border:1px solid var(--line);background:#fff;border-radius:12px;padding:10px 12px;font-weight:600;font-size:13px;line-height:1.35}',
      '.es-etapa button small{display:block;font-weight:500;color:var(--soft)}',
      '.es-etapa button.on{border-color:var(--g);box-shadow:inset 0 0 0 1px var(--g);background:#fafafa}',
      '.es details{margin-top:14px;border-top:1px solid var(--line);padding-top:12px}',
      '.es summary{cursor:pointer;font-weight:600;font-size:14px}',
      '.es-nota{margin:8px 0 0;color:var(--soft);font-size:13px}',
      '.es-estado{margin:12px 0 0;font-size:14px;color:var(--soft)}',
      '.es-veredito{border-left:4px solid var(--y);padding:16px 18px}',
      '.es-veredito p{margin:0 0 10px}',
      '.es-veredito p:last-child{margin:0}',
      '.es-cenarios{display:grid;grid-template-columns:1fr 1fr;gap:12px}',
      '.es-cenario{background:#fff;border:1px solid var(--line);border-radius:16px;padding:16px}',
      '.es-cenario.melhor{box-shadow:inset 0 3px 0 var(--y)}',
      '.es-nome{font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:var(--ocink);font-weight:700;margin:0 0 6px}',
      '.es-valor{font-size:clamp(20px,2.4vw,26px);font-weight:600;letter-spacing:-.03em;margin:0 0 4px}',
      '.es-sub{margin:0;color:var(--soft);font-size:13px;line-height:1.45}',
      '.es-sub+.es-sub{margin-top:6px}',
      '.es-rodape{margin:14px 0 0;color:var(--soft);font-size:12px;line-height:1.5}',
      '.es-consultor{display:inline-flex;margin-top:14px;padding:8px 14px;border:1px solid var(--line);border-radius:999px;text-decoration:none;font-size:13px;font-weight:600;background:#fff}',
      '.es-consultor:hover{border-color:#B7BEC5}',
      '.es-acoes{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 14px}',
      '.es-btn{border:1px solid var(--g);background:var(--g);color:#fff;border-radius:999px;padding:10px 16px;font-weight:600;font-size:14px}',
      '.es-btn.sec{background:#fff;color:var(--ink);border-color:var(--line)}',
      '.es-faixa{display:grid;grid-template-columns:1.2fr .8fr .8fr auto;gap:8px;margin-bottom:8px;align-items:end}',
      '.es-table-wrap{overflow:auto;border:1px solid var(--line);border-radius:14px;background:#fff}',
      '.es table{border-collapse:collapse;width:100%;font-size:13px;min-width:640px}',
      '.es th,.es td{padding:8px 10px;border-bottom:1px solid var(--line);text-align:center;white-space:nowrap}',
      '.es th:first-child,.es td:first-child{text-align:left;position:sticky;left:0;background:#fff}',
      '.es th{font-size:12px;color:var(--soft);font-weight:600;background:#fafafa}',
      '.es td.folga{color:var(--mute);background:#f7f7f7}',
      '.es .ok{color:#2E6B4F;font-weight:600}.es .falta{color:#8C3A2F;font-weight:600}',
      '#es-painel-escala[hidden],#es-painel-margem[hidden]{display:none!important}',
      '.es-demanda select{min-width:92px}',
      '@media(max-width:760px){.es-grid,.es-cenarios,.es-faixa{grid-template-columns:1fr}.es{padding:16px 12px 28px}}',
      '@media print{.no-print{display:none!important}.es{max-width:none;padding:0}.es-card{box-shadow:none}}'
    ].join('');
    document.head.appendChild(s);
  }

  function impactoDe(etapa, id) {
    if (id === 'flexivel') return etapa.cenarios.flexivel.parcial.impactoPp;
    return etapa.cenarios[id].impactoPp;
  }

  function fraseEntre(codigo) {
    if (codigo === 'horaExtra') return 'Entre hora extra e contratação, a hora extra custa menos.';
    if (codigo === 'folguista') return 'Entre hora extra e contratação, o folguista custa menos.';
    if (codigo === 'horaExtraInviavel') return 'A hora extra ultrapassa o limite conservador por pessoa e fica fora da escolha.';
    return 'Hora extra e folguista ficam no mesmo custo neste volume.';
  }

  function textoCombo(c) {
    var contratos = c.contratosParciais === 1 ? '1 contrato parcial' : c.contratosParciais + ' contratos parciais';
    return '30% da lacuna no redesenho por pico e ' + contratos + ' de ' + n1(c.horasCada) + ' h no restante.';
  }

  function linhasNeutraliza(item, sim) {
    var partes = [];
    if (item.reajusteLucro != null) partes.push('Reajuste que preserva o lucro em reais: ' + n2(item.reajusteLucro) + '%');
    if (item.reajusteMargem != null) partes.push('Reajuste que preserva a margem de ' + n1(sim.margem) + '%: ' + n2(item.reajusteMargem) + '%');
    if (item.cmvReducao != null) partes.push('Redução de CMV que neutraliza: ' + n1(item.cmvReducao) + '%');
    return partes.length ? partes.join('. ') + '.' : '';
  }

  function cartao(sim, id, melhor) {
    var E = root.FusekEscalaEngine;
    var etapa = sim.atual;
    var box = h('<article class="es-cenario' + (melhor ? ' melhor' : '') + '"></article>');
    var nome = h('<p class="es-nome"></p>');
    nome.textContent = E.NOMES[id] + (melhor ? ' · menor custo' : '');
    box.appendChild(nome);
    var valor = h('<p class="es-valor"></p>');
    var sub1 = h('<p class="es-sub"></p>');
    var sub2 = h('<p class="es-sub"></p>');
    var sub3 = h('<p class="es-sub"></p>');
    if (id === 'horaExtra') {
      var he = etapa.cenarios.horaExtra;
      valor.textContent = brl(he.custo);
      sub1.textContent = (he.viavel ? '' : 'Fora da escolha. ') + n1(he.pctFolha) + '% da folha · ' + pp(he.impactoPp) + ' na margem';
      sub2.textContent = 'Multiplicador de ' + n2(etapa.multiplicador) + '× sobre a hora normal. Mix de ' + n1(sim.pctHe100 * 100) + '% a 100% e o restante com adicional de ' + n1(sim.adicional * 100) + '%, com DSR de 1/6.';
      sub3.textContent = (he.viavel ? '' : he.motivo + ' ') + linhasNeutraliza(he, sim);
    } else if (id === 'folguista') {
      var fo = etapa.cenarios.folguista;
      valor.textContent = brl(fo.custo);
      sub1.textContent = n1(fo.pctFolha) + '% da folha · ' + pp(fo.impactoPp) + ' na margem';
      sub2.textContent = fo.contratos === 1 ? '1 folguista CLT para a lacuna de horas.' : fo.contratos + ' folguistas CLT para a lacuna de horas.';
      sub2.textContent += fo.ociosidadeSemana > 0.05
        ? ' A cobertura excede a lacuna em ' + n1(fo.ociosidadeSemana) + ' h por semana.'
        : ' A jornada cobre a lacuna de horas.';
      sub3.textContent = linhasNeutraliza(fo, sim);
    } else if (id === 'flexivel') {
      var fx = etapa.cenarios.flexivel;
      valor.textContent = brl(fx.parcial.custo);
      sub1.textContent = pp(fx.parcial.impactoPp) + ' na margem · equilíbrio com a hora extra em ' + etapa.equilibrioParcial + ' h/mês';
      sub2.textContent = fx.parcial.contratos + (fx.parcial.contratos === 1 ? ' contrato de ' : ' contratos de ') + n1(fx.parcial.horasCada) + ' h/semana (' + n1(fx.parcial.horasMes) + ' h/mês).';
      sub3.textContent = 'Intermitente, referência para pico descontínuo: ' + brl(fx.intermitente.custo) + '. ' + fx.intermitente.aviso + ' ' + linhasNeutraliza(fx.parcial, sim);
    } else {
      var cb = etapa.cenarios.combinacao;
      valor.textContent = brl(cb.custo);
      sub1.textContent = n1(cb.pctFolha) + '% da folha · ' + pp(cb.impactoPp) + ' na margem';
      sub2.textContent = textoCombo(cb);
      sub3.textContent = linhasNeutraliza(cb, sim);
    }
    box.appendChild(valor);
    box.appendChild(sub1);
    box.appendChild(sub2);
    box.appendChild(sub3);
    return box;
  }

  function desenharResultado(painel, sim) {
    var E = root.FusekEscalaEngine;
    painel.replaceChildren();
    var v = h('<section class="es-card es-veredito" aria-live="polite"></section>');
    function paragrafo(texto) {
      var p = document.createElement('p');
      p.textContent = texto;
      v.appendChild(p);
    }
    [sim.etapas[42], sim.etapas[40]].forEach(function (etapa, i) {
      var quando = i === 0 ? 'Na etapa de 42 horas, em vigor desde 16/12/2026' : 'Na etapa de 40 horas, a partir de 16/12/2027';
      var nome = E.NOMES[etapa.menor.id];
      paragrafo(quando + ', o menor custo é ' + nome + ': ' + brl(etapa.menor.custo) + ' por mês (' + pp(impactoDe(etapa, etapa.menor.id)) + ' de margem). ' + fraseEntre(etapa.entreHeEFolguista));
    });
    paragrafo('Um folguista integral passa a custar menos que a hora extra a partir de ' + sim.veredito.equilibrio42 + ' horas extras por mês na etapa de 42 horas, e de ' + sim.veredito.equilibrio40 + ' horas na etapa de 40 horas. O parcial dimensionado à lacuna cruza a hora extra em ' + sim.veredito.equilibrioParcial42 + ' h/mês e ' + sim.veredito.equilibrioParcial40 + ' h/mês.');
    var atual = sim.atual;
    var pr = atual.presenca;
    paragrafo('Na etapa selecionada, a lacuna de horas é de ' + n1(atual.lacunaSemana) + ' h por semana (' + n1(atual.lacunaMes) + ' h por mês). A equipe também perde ' + pr.deficitDiasPessoa + ' presenças por semana, de ' + n1(pr.presencaDiaAntes) + ' para ' + n1(pr.presencaDiaDepois) + ' pessoas por dia (' + n1(pr.variacao * 100) + '%). Se esses turnos forem indivisíveis, a cobertura de presenças pede ' + pr.folguistasPorPresenca + (pr.folguistasPorPresenca === 1 ? ' folguista.' : ' folguistas.'));
    painel.appendChild(v);
    var grid = h('<div class="es-cenarios es-bloco"></div>');
    ['horaExtra', 'folguista', 'flexivel', 'combinacao'].forEach(function (id) {
      grid.appendChild(cartao(sim, id, atual.menor.id === id));
    });
    painel.appendChild(grid);
    var nota = h('<p class="es-rodape"></p>');
    var ali = sim.aliquota == null ? 'acima do teto do Simples' : n1(sim.aliquota * 100) + '%';
    var origem = sim.aliquotaOrigem === 'anexo-i' ? 'marginal do Anexo I sobre a receita de 12 meses' : (sim.aliquotaOrigem === 'informada' ? 'informada neste cenário' : (sim.aliquotaOrigem === 'zero' ? 'sem gross-up até o preenchimento do campo' : 'não calculada'));
    nota.textContent = 'Simulação ilustrativa. A folha fixa usa 13º (1/12) e o terço de férias (1/36): o salário do mês de férias já está nos 12 salários. Cobertura de férias por substituto e rescisão não são somadas automaticamente, para evitar dupla contagem (CPC 33). A hora extra habitual inclui a média integral nas férias + 1/3, o DSR de 1/6 e o FGTS. A folha atual desta simulação é ' + brl(sim.folhaAtual) + '. Alíquota usada no repasse: ' + ali + ', ' + origem + '. O prazo de 15/01/2027 no eSocial é declaratório.';
    painel.appendChild(nota);
    painel.appendChild(consultor());
  }

  function consultor() {
    var a = document.createElement('a');
    a.className = 'es-consultor';
    a.href = WA;
    a.target = '_blank';
    a.rel = 'noopener';
    a.textContent = 'Falar com seu consultor Fušek';
    return a;
  }

  function lerObrigatorio(input) {
    var E = root.FusekEscalaEngine;
    return E.lerNumero(input.value);
  }

  function coletar(raiz) {
    var E = root.FusekEscalaEngine;
    var funcionarios = E.lerNumero(raiz.querySelector('#es-func').value);
    var salario = E.lerNumero(raiz.querySelector('#es-sal').value);
    var faturamento = E.lerNumero(raiz.querySelector('#es-fat').value);
    var margem = E.lerNumero(raiz.querySelector('#es-mar').value);
    if (funcionarios == null || salario == null || faturamento == null || margem == null) return { incompleto: true };
    var beneficios = E.lerNumero(raiz.querySelector('#es-ben').value);
    var cmv = E.lerNumero(raiz.querySelector('#es-cmv').value);
    var ali = E.lerNumero(raiz.querySelector('#es-ali').value);
    var entrada = {
      funcionarios: funcionarios,
      salario: salario,
      faturamento: faturamento,
      margem: margem,
      regime: raiz.querySelector('#es-reg').value,
      etapa: Number(raiz.querySelector('.es-etapa button.on').getAttribute('data-etapa')),
      adicionalHe: Number(raiz.querySelector('#es-adi').value),
      beneficios: beneficios == null ? 0 : beneficios,
      cmv: cmv
    };
    var he100 = E.lerNumero(raiz.querySelector('#es-he100').value);
    if (he100 != null) entrada.pctHe100 = he100 / 100;
    if (ali != null) entrada.aliquotaReceita = ali / 100;
    return { entrada: entrada };
  }

  function aplicarPreset(raiz, id) {
    var E = root.FusekEscalaEngine;
    var p = E.PRESETS[id];
    if (!p) return;
    raiz.querySelector('#es-func').value = String(p.funcionarios);
    raiz.querySelector('#es-sal').value = moedaCampo(p.salario);
    raiz.querySelector('#es-fat').value = moedaCampo(p.faturamento);
    raiz.querySelector('#es-mar').value = String(p.margem);
    raiz.querySelector('#es-reg').value = p.regime;
    raiz.querySelector('#es-adi').value = String(p.adicionalHe);
    raiz.querySelector('#es-he100').value = String((p.pctHe100 == null ? 0.2 : p.pctHe100) * 100);
    raiz.querySelector('#es-ben').value = moedaCampo(p.beneficios);
    raiz.querySelector('#es-cmv').value = String(p.cmv);
    raiz.querySelector('#es-ali').value = '';
    raiz.querySelectorAll('.es-preset').forEach(function (b) {
      b.classList.toggle('on', b.getAttribute('data-preset') === id);
    });
    var nota = raiz.querySelector('#es-preset-nota');
    nota.textContent = p.nota;
    raiz.dataset.preset = id;
  }

  function recalcular(raiz) {
    var E = root.FusekEscalaEngine;
    var estado = raiz.querySelector('#es-estado');
    var painel = raiz.querySelector('#es-resultado');
    var lido;
    try { lido = coletar(raiz); }
    catch (e) {
      painel.replaceChildren();
      estado.textContent = e.message;
      raiz._entrada = null;
      return;
    }
    if (lido.incompleto) {
      painel.replaceChildren();
      estado.textContent = 'Informe funcionários, salário médio, faturamento e margem para ver o impacto.';
      raiz._entrada = null;
      return;
    }
    try {
      var sim = E.simular(lido.entrada);
      estado.textContent = '';
      raiz._entrada = lido.entrada;
      raiz._sim = sim;
      desenharResultado(painel, sim);
      if (raiz._grade) desenharReforco(raiz);
    } catch (e2) {
      painel.replaceChildren();
      estado.textContent = e2.message;
      raiz._entrada = null;
    }
  }

  function faixaHtml(t) {
    return '<div class="es-faixa" data-id="' + esc(t.id) + '">' +
      '<label>Faixa<input class="faixa-nome" value="' + esc(t.nome) + '"></label>' +
      '<label>Início<input class="faixa-ini" value="' + esc(t.inicio) + '" inputmode="numeric"></label>' +
      '<label>Fim<input class="faixa-fim" value="' + esc(t.fim) + '" inputmode="numeric"></label>' +
      '<button type="button" class="es-btn sec faixa-x" aria-label="Remover faixa">Remover</button></div>';
  }

  function lerTurnos(raiz) {
    var G = root.FusekEscalaGrade;
    var faixas = [];
    raiz.querySelectorAll('.es-faixa').forEach(function (row, i) {
      var inicio = row.querySelector('.faixa-ini').value.trim();
      var fim = row.querySelector('.faixa-fim').value.trim();
      var horas = G.horasEntre(inicio, fim);
      faixas.push({
        id: row.getAttribute('data-id') || ('t' + (i + 1)),
        nome: row.querySelector('.faixa-nome').value.trim() || ('Faixa ' + (i + 1)),
        inicio: inicio,
        fim: fim,
        horas: horas
      });
    });
    return faixas;
  }

  function lerDemanda(raiz, turnos) {
    var demanda = {};
    DIAS.forEach(function (d) {
      demanda[d.id] = {};
      var aberto = raiz.querySelector('[data-aberto="' + d.id + '"]').checked;
      turnos.forEach(function (t) {
        var sel = raiz.querySelector('[data-dem="' + d.id + ':' + t.id + '"]');
        demanda[d.id][t.id] = aberto && sel ? sel.value : 'fechado';
      });
    });
    return demanda;
  }

  function desenharDemanda(raiz, turnos, demanda) {
    var wrap = raiz.querySelector('#es-demanda');
    var html = '<div class="es-table-wrap"><table class="es-demanda"><thead><tr><th>Turno</th>';
    DIAS.forEach(function (d) {
      html += '<th><label>' + d.nome + '<br><input type="checkbox" data-aberto="' + d.id + '" checked> aberto</label></th>';
    });
    html += '</tr></thead><tbody>';
    turnos.forEach(function (t) {
      html += '<tr><th>' + esc(t.nome) + '</th>';
      DIAS.forEach(function (d) {
        var val = (demanda && demanda[d.id] && demanda[d.id][t.id]) || 'medio';
        html += '<td><select data-dem="' + d.id + ':' + esc(t.id) + '">';
        [['fechado', 'Fechado'], ['baixo', 'Baixo'], ['medio', 'Médio'], ['pico', 'Pico']].forEach(function (op) {
          html += '<option value="' + op[0] + '"' + (op[0] === val ? ' selected' : '') + '>' + op[1] + '</option>';
        });
        html += '</select></td>';
      });
      html += '</tr>';
    });
    html += '</tbody></table></div>';
    wrap.innerHTML = html;
    DIAS.forEach(function (d) {
      var aberto = true;
      if (demanda && demanda[d.id]) {
        aberto = turnos.some(function (t) { return demanda[d.id][t.id] && demanda[d.id][t.id] !== 'fechado'; });
      }
      var box = wrap.querySelector('[data-aberto="' + d.id + '"]');
      box.checked = aberto;
      if (!aberto) {
        wrap.querySelectorAll('[data-dem^="' + d.id + ':"]').forEach(function (sel) { sel.value = 'fechado'; sel.disabled = true; });
      }
    });
  }

  function desenharGrade(raiz, grade) {
    var painel = raiz.querySelector('#es-grade');
    painel.replaceChildren();
    var nomes = {};
    grade.turnos.forEach(function (t) { nomes[t.id] = t.nome; });
    var wrap = h('<div class="es-table-wrap"></div>');
    var table = document.createElement('table');
    var head = '<thead><tr><th>Pessoa</th>';
    DIAS.forEach(function (d) { head += '<th>' + d.longo + '</th>'; });
    head += '<th>Horas</th></tr></thead>';
    table.innerHTML = head;
    var body = document.createElement('tbody');
    grade.colaboradores.forEach(function (c) {
      var tr = document.createElement('tr');
      var nome = document.createElement('th');
      nome.textContent = 'Pessoa ' + c.id;
      tr.appendChild(nome);
      c.dias.forEach(function (id) {
        var td = document.createElement('td');
        if (!id) { td.textContent = 'Folga'; td.className = 'folga'; }
        else td.textContent = nomes[id] || id;
        tr.appendChild(td);
      });
      var horas = document.createElement('td');
      horas.textContent = n1(c.horas);
      tr.appendChild(horas);
      body.appendChild(tr);
    });
    table.appendChild(body);
    wrap.appendChild(table);
    painel.appendChild(wrap);

    var cob = h('<div class="es-table-wrap es-bloco"></div>');
    var t2 = document.createElement('table');
    var h2 = '<thead><tr><th>Cobertura</th>';
    grade.turnos.forEach(function (t) { h2 += '<th>' + t.nome + '</th>'; });
    h2 += '</tr></thead>';
    t2.innerHTML = h2;
    var b2 = document.createElement('tbody');
    DIAS.forEach(function (d) {
      var tr = document.createElement('tr');
      var th = document.createElement('th');
      th.textContent = d.longo;
      tr.appendChild(th);
      grade.turnos.forEach(function (t) {
        var cel = grade.cobertura[d.id][t.id];
        var td = document.createElement('td');
        td.textContent = cel.cobertura + '/' + cel.demanda;
        td.className = cel.falta > 0 ? 'falta' : 'ok';
        tr.appendChild(td);
      });
      b2.appendChild(tr);
    });
    t2.appendChild(b2);
    cob.appendChild(t2);
    painel.appendChild(cob);

    var resumo = h('<p class="es-sub es-bloco"></p>');
    var maior = grade.colaboradores.reduce(function (m, c) { return Math.max(m, c.horas); }, 0);
    var domingo = grade.domingo.cabeUmEmTres
      ? 'Cada pessoa folga um domingo dentro de três semanas.'
      : 'A grade reveza ' + grade.domingo.folgasNaSemana + ' folgas de domingo por semana. Uma folga dominical a cada três semanas pediria ' + grade.domingo.necessariasParaUmEmTres + '.';
    resumo.textContent = 'Horas descobertas: ' + n1(grade.horasDescobertas) + ' h/semana. Horas acima da demanda: ' + n1(grade.horasOciosas) + ' h/semana. Maior jornada: ' + n1(maior) + ' h, teto de ' + grade.cap + ' h. ' + domingo;
    painel.appendChild(resumo);
    desenharReforco(raiz);
    painel.appendChild(consultor());
  }

  function desenharReforco(raiz) {
    var antigo = raiz.querySelector('#es-reforco');
    if (antigo) antigo.remove();
    if (!raiz._grade) return;
    var box = h('<section class="es-card es-bloco" id="es-reforco"></section>');
    var titulo = h('<p class="es-nome"></p>');
    titulo.textContent = 'Reforço e custo';
    box.appendChild(titulo);
    var E = root.FusekEscalaEngine;
    var grade = raiz._grade;
    if (!raiz._entrada) {
      var falta = h('<p class="es-sub"></p>');
      falta.textContent = 'Complete a aba Impacto na margem para precificar este reforço com a mesma hora, o mesmo regime e a mesma folha.';
      box.appendChild(falta);
    } else {
      var horasMes = grade.horasDescobertas * E.SEMANAS_MES;
      var preco = E.custearHoras(raiz._entrada, horasMes);
      var extraMes = grade.horasExcedentes * E.SEMANAS_MES;
      var p = h('<p class="es-sub"></p>');
      if (grade.horasDescobertas <= 0 && grade.horasExcedentes <= 0) {
        p.textContent = 'A equipe cobre os turnos informados, dentro do teto e das duas folgas. Na aba Margem, um folguista passa a custar menos a partir de ' + preco.equilibrio + ' horas extras por mês.';
      } else {
        var partes = [];
        if (grade.horasDescobertas > 0) {
          partes.push('Cobrir ' + n1(grade.horasDescobertas) + ' h descobertas por semana (' + n1(horasMes) + ' h/mês) sai a ' + brl(preco.horaExtra) + ' em hora extra, ' + brl(preco.intermitente) + ' em intermitente ou ' + brl(preco.folguista) + ' em ' + (preco.contratos === 1 ? '1 folguista' : preco.contratos + ' folguistas') + '.');
        }
        if (grade.horasExcedentes > 0) {
          partes.push('A grade ainda pede ' + n1(grade.horasExcedentes) + ' h acima do teto semanal, cerca de ' + brl(extraMes * preco.horaExtraUnitaria) + ' por mês em hora extra.');
        }
        partes.push('O folguista custa menos a partir de ' + preco.equilibrio + ' horas extras por mês na equipe.');
        p.textContent = partes.join(' ');
      }
      box.appendChild(p);
    }
    var gradeEl = raiz.querySelector('#es-grade');
    var link = gradeEl.querySelector('.es-consultor');
    if (link) gradeEl.insertBefore(box, link);
    else gradeEl.appendChild(box);
  }

  function gerarEscala(raiz) {
    var G = root.FusekEscalaGrade;
    var estado = raiz.querySelector('#es-escala-estado');
    try {
      var turnos = lerTurnos(raiz);
      var grade = G.gerar({
        funcionarios: root.FusekEscalaEngine.lerNumero(raiz.querySelector('#es-eq-func').value),
        etapa: Number(raiz.querySelector('#es-eq-etapa').value),
        semana: raiz._semana || 0,
        turnos: turnos,
        demanda: lerDemanda(raiz, turnos)
      });
      raiz._grade = grade;
      estado.textContent = '';
      desenharGrade(raiz, grade);
    } catch (e) {
      estado.textContent = e.message;
    }
  }

  function carregarPadaria(raiz) {
    var G = root.FusekEscalaGrade;
    var ex = G.exemploPadaria();
    raiz._semana = 0;
    raiz.querySelector('#es-eq-func').value = String(ex.funcionarios);
    raiz.querySelector('#es-eq-etapa').value = String(ex.etapa);
    raiz.querySelector('#es-faixas').innerHTML = ex.turnos.map(faixaHtml).join('');
    desenharDemanda(raiz, ex.turnos, ex.demanda);
    gerarEscala(raiz);
  }

  function shell() {
    return h(
      '<div class="es">' +
        '<img class="es-logo" src="/assets/area-cliente/fusek-logo.webp" alt="Fušek">' +
        '<p class="es-kicker">Área do Cliente</p>' +
        '<h2>Escala 5x2 e margem</h2>' +
        '<p class="es-lead">A Fušek compara o custo de manter a operação aberta na jornada de 42 horas e na de 40 horas. O cálculo permanece neste navegador.</p>' +
        '<div class="es-abas no-print" role="tablist">' +
          '<button type="button" class="es-aba" id="es-aba-margem" role="tab" aria-selected="true" aria-controls="es-painel-margem">Impacto na margem</button>' +
          '<button type="button" class="es-aba" id="es-aba-escala" role="tab" aria-selected="false" aria-controls="es-painel-escala">Escala semanal</button>' +
        '</div>' +
        '<section id="es-painel-margem" role="tabpanel">' +
          '<div class="es-card">' +
            '<div class="es-presets" id="es-presets"></div>' +
            '<p class="es-nota" id="es-preset-nota"></p>' +
            '<div class="es-grid es-bloco">' +
              '<label>Funcionários operacionais<input id="es-func" inputmode="numeric" autocomplete="off"></label>' +
              '<label>Salário médio<input id="es-sal" inputmode="decimal" autocomplete="off"></label>' +
              '<label>Faturamento mensal<input id="es-fat" inputmode="decimal" autocomplete="off"></label>' +
              '<label>Margem líquida atual (%)<input id="es-mar" inputmode="decimal" autocomplete="off"></label>' +
              '<label>Regime tributário<select id="es-reg"><option value="simples">Simples Nacional</option><option value="presumido">Lucro Presumido</option><option value="real">Lucro Real</option></select></label>' +
              '<div><span class="es-hint" style="display:block;margin:0 0 6px;font-size:13px;font-weight:600;color:var(--ink)">Etapa</span><div class="es-etapa">' +
                '<button type="button" data-etapa="42" class="on">42 h<small>em vigor desde 16/12/2026</small></button>' +
                '<button type="button" data-etapa="40">40 h<small>a partir de 16/12/2027</small></button>' +
              '</div></div>' +
            '</div>' +
            '<details class="no-print"><summary>Ajuste de adicional, benefícios e CMV</summary>' +
              '<div class="es-grid es-bloco">' +
                '<label>Adicional de hora extra<select id="es-adi"><option value="0.5">50% — padrão</option><option value="0.55">55% — panificação SP, CCT 2025/2026</option><option value="1">100% — domingo ou feriado, quando devido</option></select></label>' +
                '<label>Parcela da hora extra a 100% (%)<input id="es-he100" inputmode="decimal" autocomplete="off"><span class="es-hint">Domingos e feriados, quando o adicional de 100% é devido. O restante usa o adicional ao lado. Padrão: 20%.</span></label>' +
                '<label>Benefícios médios por pessoa<input id="es-ben" inputmode="decimal" autocomplete="off"></label>' +
                '<label>CMV (%)<input id="es-cmv" inputmode="decimal" autocomplete="off"><span class="es-hint">Usado só para estimar a redução que neutraliza o custo.</span></label>' +
                '<label>Alíquota sobre a receita adicional (%)<input id="es-ali" inputmode="decimal" autocomplete="off"><span class="es-hint">Em branco, o Simples usa a alíquota marginal do Anexo I pelo faturamento dos últimos 12 meses. Presumido e Real ficam sem gross-up até este campo ser preenchido.</span></label>' +
              '</div>' +
            '</details>' +
            '<p class="es-estado" id="es-estado" role="status"></p>' +
          '</div>' +
          '<div id="es-resultado"></div>' +
        '</section>' +
        '<section id="es-painel-escala" role="tabpanel" hidden>' +
          '<div class="es-card">' +
            '<div class="es-acoes no-print">' +
              '<button type="button" class="es-btn" id="es-padaria">Carregar exemplo de padaria</button>' +
              '<label class="es-btn sec" style="display:inline-flex;align-items:center">Importar CSV do PDV<input id="es-csv" type="file" accept=".csv,text/csv" hidden></label>' +
              '<button type="button" class="es-btn sec" id="es-gerar">Atualizar escala</button>' +
            '</div>' +
            '<p class="es-nota">CSV com colunas dia, hora e vendas. A leitura ocorre neste navegador e classifica cada faixa em baixo, médio ou pico.</p>' +
            '<div class="es-grid es-bloco">' +
              '<label>Pessoas na escala<input id="es-eq-func" inputmode="numeric" autocomplete="off"></label>' +
              '<label>Jornada semanal<select id="es-eq-etapa"><option value="42">42 h</option><option value="40">40 h</option></select></label>' +
            '</div>' +
            '<div id="es-faixas" class="es-bloco"></div>' +
            '<div class="es-acoes no-print"><button type="button" class="es-btn sec" id="es-add-faixa">Adicionar faixa</button></div>' +
            '<div id="es-demanda" class="es-bloco"></div>' +
            '<p class="es-estado" id="es-escala-estado" role="status"></p>' +
          '</div>' +
          '<div id="es-grade" class="es-bloco"></div>' +
          '<div class="es-acoes no-print es-bloco">' +
            '<button type="button" class="es-btn sec" id="es-csv-out">Exportar CSV</button>' +
            '<button type="button" class="es-btn sec" id="es-print">Versão para impressão</button>' +
            '<button type="button" class="es-btn sec" id="es-prox">Próxima semana do revezamento</button>' +
          '</div>' +
        '</section>' +
      '</div>'
    );
  }

  function presetsHtml() {
    var E = root.FusekEscalaEngine;
    return Object.keys(E.PRESETS).map(function (id) {
      var p = E.PRESETS[id];
      return '<button type="button" class="es-preset' + (p.destaque ? ' destaque' : '') + '" data-preset="' + id + '">' + p.nome + '</button>';
    }).join('') + '<button type="button" class="es-preset" data-preset="personalizado">Personalizado</button>';
  }

  function mostrarAba(raiz, escala) {
    raiz.querySelector('#es-aba-margem').setAttribute('aria-selected', String(!escala));
    raiz.querySelector('#es-aba-escala').setAttribute('aria-selected', String(escala));
    raiz.querySelector('#es-painel-margem').hidden = escala;
    raiz.querySelector('#es-painel-escala').hidden = !escala;
  }

  function ligar(raiz) {
    raiz.querySelector('#es-presets').innerHTML = presetsHtml();
    raiz.querySelector('#es-aba-margem').onclick = function () { mostrarAba(raiz, false); };
    raiz.querySelector('#es-aba-escala').onclick = function () { mostrarAba(raiz, true); };
    raiz.addEventListener('click', function (ev) {
      var preset = ev.target.closest('[data-preset]');
      if (preset && raiz.contains(preset)) {
        if (preset.getAttribute('data-preset') === 'personalizado') {
          raiz.querySelectorAll('.es-preset').forEach(function (b) { b.classList.toggle('on', b === preset); });
          raiz.dataset.preset = 'personalizado';
          return;
        }
        aplicarPreset(raiz, preset.getAttribute('data-preset'));
        recalcular(raiz);
        return;
      }
      var etapa = ev.target.closest('.es-etapa button');
      if (etapa) {
        raiz.querySelectorAll('.es-etapa button').forEach(function (b) { b.classList.toggle('on', b === etapa); });
        raiz.dataset.preset = 'personalizado';
        raiz.querySelectorAll('.es-preset').forEach(function (b) { b.classList.remove('on'); });
        recalcular(raiz);
        return;
      }
      if (ev.target.id === 'es-padaria') carregarPadaria(raiz);
      if (ev.target.id === 'es-gerar') gerarEscala(raiz);
      if (ev.target.id === 'es-prox') { raiz._semana = (raiz._semana || 0) + 1; gerarEscala(raiz); }
      if (ev.target.id === 'es-print') window.print();
      if (ev.target.id === 'es-csv-out' && raiz._grade) {
        var texto = root.FusekEscalaGrade.paraCsv(raiz._grade);
        var blob = new Blob(['\uFEFF' + texto], { type: 'text/csv;charset=utf-8' });
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url;
        a.download = 'escala-5x2-fusek.csv';
        a.click();
        URL.revokeObjectURL(url);
      }
      if (ev.target.classList.contains('faixa-x')) {
        var rows = raiz.querySelectorAll('.es-faixa');
        if (rows.length <= 1) return;
        ev.target.closest('.es-faixa').remove();
      }
      if (ev.target.id === 'es-add-faixa') {
        var atuais = raiz.querySelectorAll('.es-faixa');
        if (atuais.length >= 6) return;
        var previa = lerTurnos(raiz);
        var memoria = lerDemanda(raiz, previa);
        var n = atuais.length + 1;
        raiz.querySelector('#es-faixas').insertAdjacentHTML('beforeend', faixaHtml({ id: 't' + Date.now(), nome: 'Faixa ' + n, inicio: '08:00', fim: '12:00' }));
        desenharDemanda(raiz, lerTurnos(raiz), memoria);
      }
    });
    raiz.addEventListener('input', function (ev) {
      if (ev.target.closest('#es-painel-margem')) {
        if (ev.target.id !== 'es-reg' && !ev.target.closest('.es-preset')) {
          raiz.dataset.preset = 'personalizado';
          raiz.querySelectorAll('.es-preset').forEach(function (b) {
            b.classList.toggle('on', b.getAttribute('data-preset') === 'personalizado');
          });
        }
        recalcular(raiz);
      }
    });
    raiz.addEventListener('change', function (ev) {
      var aberto = ev.target.getAttribute && ev.target.getAttribute('data-aberto');
      if (aberto) {
        raiz.querySelectorAll('[data-dem^="' + aberto + ':"]').forEach(function (sel) {
          sel.disabled = !ev.target.checked;
          if (!ev.target.checked) sel.value = 'fechado';
        });
      }
      if (ev.target.id === 'es-csv' && ev.target.files && ev.target.files[0]) {
        var arquivo = ev.target.files[0];
        var reader = new FileReader();
        reader.onload = function () {
          try {
            var turnos = lerTurnos(raiz);
            var lido = root.FusekEscalaGrade.interpretarCsv(String(reader.result || ''), turnos);
            desenharDemanda(raiz, turnos, lido.demanda);
            raiz.querySelector('#es-escala-estado').textContent = lido.avisos.length
              ? 'Movimento carregado. ' + lido.avisos[lido.avisos.length - 1] + '.'
              : 'Movimento carregado a partir de ' + lido.linhas + ' linhas.';
            gerarEscala(raiz);
          } catch (e) {
            raiz.querySelector('#es-escala-estado').textContent = e.message;
          }
        };
        reader.readAsText(arquivo);
      }
      if (ev.target.closest('#es-painel-margem')) recalcular(raiz);
    });
  }

  function mount(container, session) {
    if (!container) return;
    if (!sessaoValida(session)) {
      unmount(container);
      return;
    }
    if (!root.FusekEscalaEngine || !root.FusekEscalaGrade) return;
    if (container.dataset.montado === session.user.id) return;
    estilo();
    var raiz = shell();
    container.replaceChildren(raiz);
    ligar(raiz);
    aplicarPreset(raiz, 'padaria');
    recalcular(raiz);
    carregarPadaria(raiz);
    container.dataset.montado = session.user.id;
  }

  function unmount(container) {
    if (!container) return;
    container.replaceChildren();
    delete container.dataset.montado;
  }

  root.FusekEscalaUI = { mount: mount, unmount: unmount, WHATSAPP: WA };
})(typeof globalThis !== 'undefined' ? globalThis : this);
