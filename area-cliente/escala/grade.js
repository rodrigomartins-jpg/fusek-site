/* Gerador de escala semanal 5x2. Duas folgas por pessoa, teto de jornada e revezamento de domingo.
   Roda no navegador do cliente; não envia a grade. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FusekEscalaGrade = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var DIAS = [
    { id: 'seg', nome: 'Segunda' },
    { id: 'ter', nome: 'Terça' },
    { id: 'qua', nome: 'Quarta' },
    { id: 'qui', nome: 'Quinta' },
    { id: 'sex', nome: 'Sexta' },
    { id: 'sab', nome: 'Sábado' },
    { id: 'dom', nome: 'Domingo' }
  ];
  var IDS = DIAS.map(function (d) { return d.id; });
  var NIVEL = { fechado: 0, baixo: 1, medio: 2, pico: 3 };

  function erro(msg) {
    var e = new Error(msg);
    e.code = 'ENTRADA';
    return e;
  }

  function semAcento(s) {
    return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  }

  function aliasDia(token) {
    var t = semAcento(token);
    var mapa = {
      seg: 'seg', segunda: 'seg', 'segunda-feira': 'seg', '1': 'seg',
      ter: 'ter', terca: 'ter', 'terca-feira': 'ter', '2': 'ter',
      qua: 'qua', quarta: 'qua', 'quarta-feira': 'qua', '3': 'qua',
      qui: 'qui', quinta: 'qui', 'quinta-feira': 'qui', '4': 'qui',
      sex: 'sex', sexta: 'sex', 'sexta-feira': 'sex', '5': 'sex',
      sab: 'sab', sabado: 'sab', '6': 'sab',
      dom: 'dom', domingo: 'dom', '7': 'dom', '0': 'dom'
    };
    return mapa[t] || null;
  }

  function horaParaMinutos(texto) {
    var m = String(texto).trim().match(/^(\d{1,2})(?::(\d{2}))?$/);
    if (!m) return null;
    var h = Number(m[1]);
    var min = m[2] == null ? 0 : Number(m[2]);
    if (h > 24 || min > 59 || (h === 24 && min !== 0)) return null;
    return h * 60 + min;
  }

  function horasEntre(inicio, fim) {
    var a = horaParaMinutos(inicio);
    var b = horaParaMinutos(fim);
    if (a == null || b == null) return null;
    var diff = b - a;
    if (diff <= 0) diff += 24 * 60;
    return diff / 60;
  }

  function pessoasDoNivel(v) {
    if (typeof v === 'number' && isFinite(v)) return Math.max(0, Math.round(v));
    if (v == null || v === '') return 0;
    var chave = semAcento(v);
    if (Object.prototype.hasOwnProperty.call(NIVEL, chave)) return NIVEL[chave];
    return null;
  }

  function exemploPadaria() {
    var linha = function (manha, tarde, noite) { return { manha: manha, tarde: tarde, noite: noite }; };
    return {
      funcionarios: 10,
      etapa: 42,
      semana: 0,
      turnos: [
        { id: 'manha', nome: 'Manhã', inicio: '06:00', fim: '12:00', horas: 6 },
        { id: 'tarde', nome: 'Tarde', inicio: '12:00', fim: '18:00', horas: 6 },
        { id: 'noite', nome: 'Noite', inicio: '18:00', fim: '22:00', horas: 4 }
      ],
      demanda: {
        seg: linha('pico', 'medio', 'baixo'),
        ter: linha('pico', 'medio', 'baixo'),
        qua: linha('pico', 'medio', 'baixo'),
        qui: linha('pico', 'medio', 'medio'),
        sex: linha('pico', 'pico', 'medio'),
        sab: linha('pico', 'pico', 'pico'),
        dom: linha('pico', 'pico', 'medio')
      }
    };
  }

  function demandaNumerica(demanda, turnos) {
    var out = {};
    IDS.forEach(function (dia) {
      out[dia] = {};
      turnos.forEach(function (t) {
        var bruto = demanda && demanda[dia] ? demanda[dia][t.id] : 0;
        var n = pessoasDoNivel(bruto);
        if (n == null) throw erro('Nível de movimento inválido');
        out[dia][t.id] = n;
      });
    });
    return out;
  }

  function normalizarTurnos(turnos) {
    if (!Array.isArray(turnos) || !turnos.length || turnos.length > 6) throw erro('Informe os turnos de funcionamento');
    var ids = {};
    return turnos.map(function (t, i) {
      var id = String(t.id || ('t' + (i + 1)));
      if (ids[id]) throw erro('Turnos com identificação repetida');
      ids[id] = true;
      var horas = t.horas != null ? Number(t.horas) : horasEntre(t.inicio, t.fim);
      if (!isFinite(horas) || horas <= 0 || horas > 16) throw erro('Duração de turno inválida');
      return {
        id: id,
        nome: String(t.nome || ('Turno ' + (i + 1))),
        inicio: t.inicio || '',
        fim: t.fim || '',
        horas: horas
      };
    });
  }

  function gerar(config) {
    config = config || {};
    var n = config.funcionarios;
    if (!Number.isInteger(n) || n < 1 || n > 80) throw erro('Informe a equipe da escala, de 1 a 80 pessoas');
    var etapa = Number(config.etapa);
    if (etapa !== 42 && etapa !== 40) throw erro('Selecione a jornada de 42 ou 40 horas');
    var cap = config.limiteHoras != null ? Number(config.limiteHoras) : etapa;
    if (!isFinite(cap) || cap <= 0) throw erro('Limite de horas inválido');
    var semana = config.semana == null ? 0 : Number(config.semana);
    if (!Number.isInteger(semana) || semana < 0) throw erro('Semana de revezamento inválida');
    var turnos = normalizarTurnos(config.turnos);
    var dem = demandaNumerica(config.demanda, turnos);

    var demandaDia = {};
    IDS.forEach(function (d) {
      demandaDia[d] = turnos.reduce(function (s, t) { return s + dem[d][t.id]; }, 0);
    });

    var offsDia = {};
    IDS.forEach(function (d) { offsDia[d] = Math.max(0, n - demandaDia[d]); });
    var soma = IDS.reduce(function (s, d) { return s + offsDia[d]; }, 0);
    var porDemanda = IDS.slice().sort(function (a, b) {
      return demandaDia[a] - demandaDia[b] || IDS.indexOf(a) - IDS.indexOf(b);
    });
    var guard = 0;
    while (soma < 2 * n && guard < 2000) {
      var placed = false;
      for (var i = 0; i < porDemanda.length && soma < 2 * n; i++) {
        var dia = porDemanda[i];
        if (offsDia[dia] < n) { offsDia[dia]++; soma++; placed = true; }
      }
      if (!placed) break;
      guard++;
    }

    var folgas = [];
    for (var e = 0; e < n; e++) folgas.push([]);
    var sundaySlots = offsDia.dom;
    var start = sundaySlots > 0 ? (semana * sundaySlots) % n : 0;
    for (var k = 0; k < sundaySlots; k++) folgas[(start + k) % n].push('dom');

    var restante = {};
    IDS.forEach(function (d) {
      restante[d] = offsDia[d] - folgas.filter(function (f) { return f.indexOf(d) >= 0; }).length;
    });

    function escolher(ja) {
      var best = null;
      IDS.forEach(function (d) {
        if (ja.indexOf(d) >= 0 || restante[d] <= 0) return;
        var score = restante[d] * 100 - demandaDia[d];
        if (!best || score > best.score) best = { id: d, score: score };
      });
      return best ? best.id : null;
    }

    var safety = 0;
    while (folgas.some(function (f) { return f.length < 2; }) && safety < n * 6) {
      var ids = [];
      for (var id = 0; id < n; id++) ids.push(id);
      ids.sort(function (a, b) { return folgas[a].length - folgas[b].length || a - b; });
      var moved = false;
      ids.forEach(function (id) {
        if (folgas[id].length >= 2) return;
        var dia = escolher(folgas[id]);
        if (!dia) return;
        folgas[id].push(dia);
        restante[dia]--;
        moved = true;
      });
      if (!moved) break;
      safety++;
    }

    folgas.forEach(function (lista) {
      while (lista.length < 2) {
        var candidatos = IDS.filter(function (d) { return lista.indexOf(d) < 0; });
        candidatos.sort(function (a, b) { return demandaDia[a] - demandaDia[b] || IDS.indexOf(a) - IDS.indexOf(b); });
        lista.push(candidatos[0]);
      }
    });

    var atribuicoes = [];
    var horas = [];
    for (var p = 0; p < n; p++) { atribuicoes.push({}); horas.push(0); }

    var cobertura = {};
    var horasDescobertas = 0;
    var horasOciosas = 0;

    IDS.forEach(function (d) {
      cobertura[d] = {};
      var workers = [];
      for (var id = 0; id < n; id++) if (folgas[id].indexOf(d) < 0) workers.push(id);
      workers.sort(function (a, b) { return horas[a] - horas[b] || a - b; });
      var assigned = {};
      turnos.forEach(function (t) { assigned[t.id] = 0; });
      var ordem = turnos.slice().sort(function (a, b) {
        return dem[d][b.id] - dem[d][a.id] || b.horas - a.horas || a.id.localeCompare(b.id);
      });
      var cursor = 0;
      function cabe(id, t) { return horas[id] + t.horas <= cap + 1e-9; }
      ordem.forEach(function (t) {
        while (assigned[t.id] < dem[d][t.id] && cursor < workers.length) {
          var id = workers[cursor++];
          var escolhido = t;
          if (!cabe(id, t)) {
            var alt = ordem.filter(function (x) { return assigned[x.id] < dem[d][x.id] && cabe(id, x); })
              .sort(function (a, b) { return a.horas - b.horas; })[0];
            if (alt) escolhido = alt;
          }
          atribuicoes[id][d] = escolhido.id;
          horas[id] += escolhido.horas;
          assigned[escolhido.id]++;
        }
      });
      while (cursor < workers.length) {
        var id2 = workers[cursor++];
        var pool = turnos.filter(function (t) { return cabe(id2, t); });
        if (!pool.length) pool = turnos.slice();
        pool.sort(function (a, b) {
          var da = dem[d][a.id] - assigned[a.id];
          var db = dem[d][b.id] - assigned[b.id];
          return db - da || a.horas - b.horas;
        });
        var t2 = pool[0];
        atribuicoes[id2][d] = t2.id;
        horas[id2] += t2.horas;
        assigned[t2.id]++;
      }
      turnos.forEach(function (t) {
        var req = dem[d][t.id];
        var got = assigned[t.id];
        var falta = Math.max(0, req - got);
        var sobra = Math.max(0, got - req);
        cobertura[d][t.id] = { demanda: req, cobertura: got, falta: falta, sobra: sobra };
        horasDescobertas += falta * t.horas;
        horasOciosas += sobra * t.horas;
      });
    });

    var horasExcedentes = horas.reduce(function (s, h) { return s + Math.max(0, h - cap); }, 0);
    var folgasDomingo = sundaySlots;
    var necessárias = Math.ceil(n / 3);
    var colaboradores = folgas.map(function (lista, id) {
      return {
        id: id + 1,
        folgas: lista.slice(),
        dias: IDS.map(function (d) { return lista.indexOf(d) >= 0 ? null : (atribuicoes[id][d] || null); }),
        horas: Math.round(horas[id] * 100) / 100,
        dentroDoLimite: horas[id] <= cap + 1e-6
      };
    });

    return {
      etapa: etapa,
      cap: cap,
      semana: semana,
      turnos: turnos,
      colaboradores: colaboradores,
      cobertura: cobertura,
      horasDescobertas: Math.round(horasDescobertas * 100) / 100,
      horasOciosas: Math.round(horasOciosas * 100) / 100,
      horasExcedentes: Math.round(horasExcedentes * 100) / 100,
      domingo: {
        folgasNaSemana: folgasDomingo,
        necessariasParaUmEmTres: necessárias,
        cabeUmEmTres: folgasDomingo * 3 >= n,
        pessoasNoDomingo: colaboradores.filter(function (c) { return c.folgas.indexOf('dom') < 0; }).length
      }
    };
  }

  function quebrarCsv(texto) {
    return String(texto || '').replace(/^\uFEFF/, '').split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean);
  }

  function separar(linha) {
    var sep = linha.indexOf(';') >= 0 && linha.indexOf(',') < 0 ? ';' : ',';
    if (linha.indexOf(';') >= 0 && linha.indexOf(',') >= 0) sep = linha.split(';').length >= linha.split(',').length ? ';' : ',';
    var out = [];
    var cur = '';
    var q = false;
    for (var i = 0; i < linha.length; i++) {
      var ch = linha.charAt(i);
      if (ch === '"') { q = !q; continue; }
      if (ch === sep && !q) { out.push(cur.trim()); cur = ''; continue; }
      cur += ch;
    }
    out.push(cur.trim());
    return out;
  }

  function lerVendas(token) {
    var s = String(token || '').trim().replace(/^R\$\s*/i, '').replace(/\s/g, '');
    if (!s) return null;
    if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.');
    else if (/^\d{1,3}(?:\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
    var v = Number(s);
    return isFinite(v) && v >= 0 ? v : null;
  }

  function turnoDaHora(minutos, turnos) {
    for (var i = 0; i < turnos.length; i++) {
      var t = turnos[i];
      var a = horaParaMinutos(t.inicio);
      var b = horaParaMinutos(t.fim);
      if (a == null || b == null) continue;
      if (b > a) {
        if (minutos >= a && minutos < b) return t.id;
      } else if (minutos >= a || minutos < b) return t.id;
    }
    return null;
  }

  function classificar(valores) {
    var positivos = valores.filter(function (v) { return v > 0; });
    if (!positivos.length) return valores.map(function () { return 'fechado'; });
    var unicos = positivos.filter(function (v, i) { return positivos.indexOf(v) === i; });
    if (unicos.length === 1) return valores.map(function (v) { return v > 0 ? 'medio' : 'fechado'; });
    var ord = positivos.slice().sort(function (a, b) { return a - b; });
    var p33 = ord[Math.floor((ord.length - 1) * 0.33)];
    var p66 = ord[Math.floor((ord.length - 1) * 0.66)];
    return valores.map(function (v) {
      if (v <= 0) return 'fechado';
      if (v <= p33) return 'baixo';
      if (v >= p66) return 'pico';
      return 'medio';
    });
  }

  function interpretarCsv(texto, turnos) {
    turnos = normalizarTurnos(turnos);
    var linhas = quebrarCsv(texto);
    if (!linhas.length) throw erro('O arquivo não tem linhas de movimento');
    var header = separar(linhas[0]).map(semAcento);
    var inicio = 0;
    var idx = { dia: 0, hora: 1, vendas: 2 };
    if (header.some(function (h) { return h === 'dia' || h === 'hora' || h === 'vendas'; })) {
      inicio = 1;
      idx.dia = Math.max(0, header.indexOf('dia'));
      idx.hora = header.indexOf('hora') >= 0 ? header.indexOf('hora') : 1;
      idx.vendas = header.indexOf('vendas') >= 0 ? header.indexOf('vendas') : 2;
    }
    var totais = {};
    IDS.forEach(function (d) {
      totais[d] = {};
      turnos.forEach(function (t) { totais[d][t.id] = 0; });
    });
    var avisos = [];
    var lidas = 0;
    var fora = 0;
    for (var i = inicio; i < linhas.length; i++) {
      var cols = separar(linhas[i]);
      var dia = aliasDia(cols[idx.dia]);
      var minutos = horaParaMinutos(cols[idx.hora]);
      var vendas = lerVendas(cols[idx.vendas]);
      if (!dia || minutos == null || vendas == null) {
        avisos.push('Linha ' + (i + 1) + ' ignorada');
        continue;
      }
      var turno = turnoDaHora(minutos, turnos);
      if (!turno) { fora++; continue; }
      totais[dia][turno] += vendas;
      lidas++;
    }
    if (!lidas) throw erro('Nenhuma linha de dia, hora e vendas foi reconhecida');
    if (fora) avisos.push(fora + (fora === 1 ? ' hora ficou fora dos turnos' : ' horas ficaram fora dos turnos'));
    var chaves = [];
    IDS.forEach(function (d) { turnos.forEach(function (t) { chaves.push({ dia: d, turno: t.id }); }); });
    var classes = classificar(chaves.map(function (c) { return totais[c.dia][c.turno]; }));
    var demanda = {};
    IDS.forEach(function (d) { demanda[d] = {}; });
    chaves.forEach(function (c, i) { demanda[c.dia][c.turno] = classes[i]; });
    return { demanda: demanda, totais: totais, linhas: lidas, avisos: avisos, turnos: turnos };
  }

  function paraCsv(resultado) {
    var nomes = {};
    resultado.turnos.forEach(function (t) { nomes[t.id] = t.nome; });
    var header = ['colaborador'].concat(DIAS.map(function (d) { return d.nome; }), ['horas_semana', 'folgas']);
    var linhas = [header.join(';')];
    resultado.colaboradores.forEach(function (c) {
      var dias = c.dias.map(function (id) { return id ? (nomes[id] || id) : 'Folga'; });
      var horas = String(c.horas).replace('.', ',');
      var folgaNomes = c.folgas.map(function (id) {
        var dia = DIAS.filter(function (d) { return d.id === id; })[0];
        return dia ? dia.nome : id;
      }).join('|');
      linhas.push([c.id].concat(dias, [horas, folgaNomes]).join(';'));
    });
    return linhas.join('\n');
  }

  function maximoConsecutivo(folgas) {
    var trabalha = IDS.map(function (d) { return folgas.indexOf(d) < 0; });
    var max = 0;
    var cur = 0;
    for (var i = 0; i < 14; i++) {
      if (trabalha[i % 7]) { cur++; if (cur > max) max = cur; }
      else cur = 0;
    }
    return max;
  }

  return {
    DIAS: DIAS,
    NIVEL: NIVEL,
    exemploPadaria: exemploPadaria,
    gerar: gerar,
    interpretarCsv: interpretarCsv,
    paraCsv: paraCsv,
    maximoConsecutivo: maximoConsecutivo,
    horasEntre: horasEntre
  };
});
