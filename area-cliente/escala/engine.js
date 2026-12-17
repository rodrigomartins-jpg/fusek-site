/* Módulo Escala 5x2 e margem — Área do Cliente Fušek.
   EC 141/2026, Portaria MTE 2.041/2026, TST OJ 394, CPC 33 e LC 123/2006.
   Folha fixa: 13º (1/12) + terço de férias (1/36) = base 10/9. O salário do mês
   de férias já está nos 12 salários. Sem multa rescisória automática.
   Hora extra habitual: base 43/36 (média integral nas férias + 1/3), DSR 1/6 e FGTS. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FusekEscalaEngine = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var SEMANAS_MES = 52 / 12;
  var JORNADA_ANTERIOR = 44;
  var REDESENHO = 0.30;
  var FGTS = 0.08;
  var PARCIAL_MIN = 15;
  var PARCIAL_MAX = 30;
  var PATRONAL_FORA_SIMPLES = 0.20 + 0.02 + 0.058;
  var FAIXAS_ANEXO_I = [
    [180000, 0.04],
    [360000, 0.073],
    [720000, 0.095],
    [1800000, 0.107],
    [3600000, 0.143],
    [4800000, 0.19]
  ];

  var REGIMES = {
    simples: { id: 'simples', nome: 'Simples Nacional', patronal: 0 },
    presumido: { id: 'presumido', nome: 'Lucro Presumido', patronal: PATRONAL_FORA_SIMPLES },
    real: { id: 'real', nome: 'Lucro Real', patronal: PATRONAL_FORA_SIMPLES }
  };

  var NOMES = {
    horaExtra: 'Hora extra',
    folguista: 'Folguista CLT',
    flexivel: 'Tempo parcial',
    combinacao: 'Combinação'
  };

  var PRESETS = {
    padaria: {
      id: 'padaria', nome: 'Padaria / Comércio 7 dias', destaque: true,
      funcionarios: 10, salario: 2310, faturamento: 200000, margem: 10,
      regime: 'simples', adicionalHe: 0.5, pctHe100: 0.2, beneficios: 400, cmv: 35,
      nota: 'Cenário ilustrativo. Salário de R$ 2.310 e benefícios de R$ 400. No Simples, o fator fixo é 1,20 (CPC 33). A receita de R$ 200 mil ao mês cai na faixa de 14,3% do Anexo I.'
    },
    restaurante: {
      id: 'restaurante', nome: 'Restaurante', destaque: false,
      funcionarios: 12, salario: 2300, faturamento: 180000, margem: 8,
      regime: 'simples', adicionalHe: 0.5, pctHe100: 0.2, beneficios: 280, cmv: 32,
      nota: 'Cenário ilustrativo para operação em sete dias, com movimento concentrado no fim de semana.'
    },
    mercado: {
      id: 'mercado', nome: 'Mercado', destaque: false,
      funcionarios: 18, salario: 2100, faturamento: 450000, margem: 4,
      regime: 'presumido', adicionalHe: 0.5, pctHe100: 0.2, beneficios: 220, cmv: 22,
      nota: 'Cenário ilustrativo. Mercados seguem a regra geral de revezamento aos domingos.'
    },
    farmacia: {
      id: 'farmacia', nome: 'Farmácia', destaque: false,
      funcionarios: 8, salario: 2500, faturamento: 280000, margem: 7,
      regime: 'simples', adicionalHe: 0.5, pctHe100: 0.2, beneficios: 260, cmv: 68,
      nota: 'Cenário ilustrativo. Farmácias permanecem entre as atividades com autorização permanente em feriados.'
    }
  };

  var RE_NUM = /^-?(?:\d+|\d{1,3}(?:\.\d{3})+|\d+,\d+|\d{1,3}(?:\.\d{3})+,\d+|\d+\.\d{1,2})$/;

  function erro(msg) {
    var e = new Error(msg);
    e.code = 'ENTRADA';
    return e;
  }

  function lerNumero(s) {
    if (s == null) return null;
    s = String(s).replace(/\u00a0/g, ' ').trim().replace(/^R\$\s*/i, '').replace(/\s*%$/, '').replace(/\s+/g, '');
    if (!s) return null;
    if (!RE_NUM.test(s)) throw erro('Valor numérico inválido');
    var neg = s.charAt(0) === '-';
    if (neg) s = s.slice(1);
    var t;
    if (s.indexOf(',') >= 0) t = s.replace(/\./g, '').replace(',', '.');
    else if (/^\d{1,3}(?:\.\d{3})+$/.test(s)) t = s.replace(/\./g, '');
    else t = s;
    var v = parseFloat(t);
    if (!isFinite(v)) throw erro('Valor numérico inválido');
    return neg ? -v : v;
  }

  function fatorFixo(patronal) {
    return (10 / 9) * (1 + patronal + FGTS);
  }

  function fatorVariavel(patronal) {
    return (43 / 36) * (1 + patronal + FGTS);
  }

  function aliquotaMarginalAnexoI(rbt12) {
    if (typeof rbt12 !== 'number' || !isFinite(rbt12) || rbt12 < 0) return null;
    for (var i = 0; i < FAIXAS_ANEXO_I.length; i++) {
      if (rbt12 <= FAIXAS_ANEXO_I[i][0]) return FAIXAS_ANEXO_I[i][1];
    }
    return null;
  }

  function exigirNumero(v, msg) {
    if (typeof v !== 'number' || !isFinite(v)) throw erro(msg);
    return v;
  }

  function normalizar(raw) {
    raw = raw || {};
    var regime = REGIMES[raw.regime];
    if (!regime) throw erro('Selecione o regime tributário');
    var etapa = Number(raw.etapa);
    if (etapa !== 42 && etapa !== 40) throw erro('Selecione a etapa de 42 ou 40 horas');
    var funcionarios = exigirNumero(raw.funcionarios, 'Informe o número de funcionários operacionais');
    if (!Number.isInteger(funcionarios) || funcionarios < 1 || funcionarios > 500) {
      throw erro('Informe o número de funcionários operacionais');
    }
    var salario = exigirNumero(raw.salario, 'Informe o salário médio');
    if (salario <= 0) throw erro('Informe o salário médio');
    var faturamento = exigirNumero(raw.faturamento, 'Informe o faturamento mensal');
    if (faturamento <= 0) throw erro('Informe o faturamento mensal');
    var margem = exigirNumero(raw.margem, 'Informe a margem líquida atual');
    if (margem < -100 || margem > 100) throw erro('Informe a margem líquida atual');
    var adicional = raw.adicionalHe == null ? 0.5 : exigirNumero(raw.adicionalHe, 'Adicional de hora extra inválido');
    if (adicional < 0 || adicional > 2) throw erro('Adicional de hora extra inválido');
    var pctHe100 = raw.pctHe100 == null || raw.pctHe100 === '' ? 0.2 : exigirNumero(raw.pctHe100, 'Parcela de hora extra a 100% inválida');
    if (pctHe100 < 0 || pctHe100 > 1) throw erro('A parcela de hora extra a 100% fica entre 0% e 100%');
    var beneficios = raw.beneficios == null ? 0 : exigirNumero(raw.beneficios, 'Benefícios inválidos');
    if (beneficios < 0) throw erro('Benefícios inválidos');
    var cmv = raw.cmv == null || raw.cmv === '' ? null : exigirNumero(raw.cmv, 'CMV inválido');
    if (cmv != null && (cmv < 0 || cmv > 100)) throw erro('CMV inválido');
    var rbt12 = faturamento * 12;
    var informada = !(raw.aliquotaReceita == null || raw.aliquotaReceita === '');
    var aliquotaAuto = regime.id === 'simples' ? aliquotaMarginalAnexoI(rbt12) : 0;
    var aliquota = informada ? exigirNumero(raw.aliquotaReceita, 'Alíquota inválida') : aliquotaAuto;
    if (aliquota != null && (aliquota < 0 || aliquota >= 1)) throw erro('Alíquota sobre a receita adicional inválida');
    var origem = informada ? 'informada' : (regime.id !== 'simples' ? 'zero' : (aliquota == null ? 'acima-do-teto' : 'anexo-i'));
    return {
      funcionarios: funcionarios, salario: salario, faturamento: faturamento, margem: margem,
      regime: regime, etapa: etapa, adicional: adicional, pctHe100: pctHe100,
      beneficios: beneficios, cmv: cmv, aliquota: aliquota, aliquotaOrigem: origem, rbt12: rbt12
    };
  }

  function leitura(custo, p, folha) {
    var t = p.aliquota;
    var m = p.margem / 100;
    var baseLucro = t == null ? null : p.faturamento * (1 - t);
    var baseMargem = t == null ? null : p.faturamento * (1 - t - m);
    return {
      custo: custo,
      pctFolha: folha > 0 ? custo / folha * 100 : null,
      impactoPp: custo / p.faturamento * 100,
      reajusteLucro: baseLucro > 0 ? custo / baseLucro * 100 : null,
      reajusteMargem: baseMargem > 1e-9 ? custo / baseMargem * 100 : null,
      cmvReducao: p.cmv != null && p.cmv > 0 ? custo / (p.faturamento * (p.cmv / 100)) * 100 : null
    };
  }

  function fatorSalarialHe(adicional, pctHe100) {
    return (1 - pctHe100) * (1 + adicional) + pctHe100 * 2;
  }

  function dimensionarParcial(lacunaSemana) {
    if (!(lacunaSemana > 1e-9)) return { contratos: 0, horasCada: 0, horasSemana: 0 };
    if (lacunaSemana <= PARCIAL_MAX) {
      var horasCada = Math.min(PARCIAL_MAX, Math.max(PARCIAL_MIN, Math.ceil(lacunaSemana - 1e-9)));
      return { contratos: 1, horasCada: horasCada, horasSemana: horasCada };
    }
    var contratos = Math.ceil(lacunaSemana / PARCIAL_MAX - 1e-9);
    return { contratos: contratos, horasCada: lacunaSemana / contratos, horasSemana: lacunaSemana };
  }

  function custoParcial(p, weekly, fator, dim) {
    if (!dim.contratos) {
      return { contratos: 0, horasCada: 0, horasSemana: 0, horasMes: 0, umContrato: 0, custo: 0 };
    }
    var prop = dim.horasCada / weekly;
    var um = p.salario * prop * fator + p.beneficios * prop;
    return {
      contratos: dim.contratos,
      horasCada: dim.horasCada,
      horasSemana: dim.horasSemana,
      horasMes: dim.horasSemana * SEMANAS_MES,
      umContrato: um,
      custo: um * dim.contratos
    };
  }

  function montarIntermitente(horasMes, horaNormal, fatorVar, beneficios, weekly) {
    var hora = horaNormal * (7 / 6) * fatorVar;
    var cheias = weekly * SEMANAS_MES;
    var benef = cheias > 0 ? beneficios * (horasMes / cheias) : 0;
    return { hora: hora, custo: horasMes * hora + benef, referencia: true, estrutural: false };
  }

  function avaliarViabilidadeHe(lacunaSemana, funcionarios, etapa) {
    var extraSemana = funcionarios > 0 ? lacunaSemana / funcionarios : 0;
    var jornadaDia = etapa === 42 ? 8.4 : etapa / 5;
    var diaEfetivo = jornadaDia + extraSemana / 5;
    var motivos = [];
    if (extraSemana > 8 + 1e-9) {
      motivos.push('A lacuna é de ' + extraSemana.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + ' h por semana por pessoa, acima do teto conservador de 8 h.');
    }
    if (diaEfetivo > 10 + 1e-9) {
      motivos.push('Com a hora extra distribuída nos cinco dias, a jornada passa de 10 h efetivas.');
    }
    return { viavel: motivos.length === 0, extraSemana: extraSemana, jornadaDia: jornadaDia, diaEfetivo: diaEfetivo, motivo: motivos.join(' ') };
  }

  function elegerMenor(opcoes) {
    var validas = opcoes.filter(function (o) { return o.viavel !== false; });
    validas.sort(function (a, b) { return a.custo - b.custo || String(a.id).localeCompare(String(b.id)); });
    return validas[0] || null;
  }

  function compararPar(he, folguista, viavel) {
    if (!viavel) return 'horaExtraInviavel';
    if (Math.abs(he - folguista) < 0.01) return 'empate';
    return he < folguista ? 'horaExtra' : 'folguista';
  }

  function presencaDe(funcionarios) {
    var antes = funcionarios * 6;
    var depois = funcionarios * 5;
    return {
      diasPessoaAntes: antes,
      diasPessoaDepois: depois,
      deficitDiasPessoa: funcionarios,
      variacao: antes > 0 ? (depois - antes) / antes : 0,
      presencaDiaAntes: antes / 7,
      presencaDiaDepois: depois / 7,
      folguistasPorPresenca: Math.ceil(funcionarios / 5)
    };
  }

  function calcularEtapa(p, weekly, fator, fatorVar, folha, pessoa) {
    var divisor = weekly === 42 ? 210 : 200;
    var horaNormal = p.salario / divisor;
    var salarial = fatorSalarialHe(p.adicional, p.pctHe100);
    var mult = salarial * (7 / 6) * fatorVar;
    var heHora = horaNormal * mult;
    var lacunaSemana = p.funcionarios * (JORNADA_ANTERIOR - weekly);
    var lacunaMes = lacunaSemana * SEMANAS_MES;
    var nFolga = Math.max(1, Math.ceil(lacunaSemana / weekly - 1e-9));
    var parcial = custoParcial(p, weekly, fator, dimensionarParcial(lacunaSemana));
    var inter = montarIntermitente(lacunaMes, horaNormal, fatorVar, p.beneficios, weekly);
    var restoSemana = lacunaSemana * (1 - REDESENHO);
    var comboDim = dimensionarParcial(restoSemana);
    var comboParc = custoParcial(p, weekly, fator, comboDim);
    var combo = {
      custo: comboParc.custo,
      modo: 'parcial',
      horasRedesenho: lacunaSemana * REDESENHO,
      horasIntermitente: 0,
      contratosParciais: comboParc.contratos,
      horasCada: comboParc.horasCada,
      horasExtra: 0,
      viavel: true
    };
    var viab = avaliarViabilidadeHe(lacunaSemana, p.funcionarios, weekly);
    var presenca = presencaDe(p.funcionarios);
    var cenarios = {
      horaExtra: Object.assign(leitura(lacunaMes * heHora, p, folha), {
        hora: heHora, viavel: viab.viavel, motivo: viab.motivo, extraSemana: viab.extraSemana, diaEfetivo: viab.diaEfetivo
      }),
      folguista: Object.assign(leitura(nFolga * pessoa, p, folha), {
        contratos: nFolga,
        capacidadeSemana: nFolga * weekly,
        ociosidadeSemana: nFolga * weekly - lacunaSemana,
        viavel: true
      }),
      flexivel: {
        parcial: Object.assign(leitura(parcial.custo, p, folha), parcial, { viavel: true }),
        intermitente: Object.assign(leitura(inter.custo, p, folha), inter, {
          aviso: 'Referência para demanda descontínua (art. 452-A da CLT). Fica fora da escolha de menor custo de uma lacuna semanal fixa.'
        }),
        custo: parcial.custo,
        viavel: true
      },
      combinacao: Object.assign(leitura(combo.custo, p, folha), combo)
    };
    var menor = elegerMenor([
      { id: 'horaExtra', custo: cenarios.horaExtra.custo, viavel: cenarios.horaExtra.viavel },
      { id: 'folguista', custo: cenarios.folguista.custo, viavel: true },
      { id: 'flexivel', custo: cenarios.flexivel.custo, viavel: true },
      { id: 'combinacao', custo: cenarios.combinacao.custo, viavel: true }
    ]);
    return {
      weekly: weekly,
      divisor: divisor,
      horaNormal: horaNormal,
      fatorSalarial: salarial,
      multiplicador: mult,
      horaExtra: heHora,
      lacunaSemana: lacunaSemana,
      lacunaMes: lacunaMes,
      presenca: presenca,
      cenarios: cenarios,
      menor: menor,
      entreHeEFolguista: compararPar(cenarios.horaExtra.custo, cenarios.folguista.custo, viab.viavel),
      equilibrioHoras: pessoa / heHora,
      equilibrio: Math.round(pessoa / heHora),
      equilibrioParcialHoras: parcial.custo / heHora,
      equilibrioParcial: Math.round(parcial.custo / heHora)
    };
  }

  function simular(raw) {
    var p = normalizar(raw);
    var fator = fatorFixo(p.regime.patronal);
    var fatorVar = fatorVariavel(p.regime.patronal);
    var pessoa = p.salario * fator + p.beneficios;
    var folha = pessoa * p.funcionarios;
    var e42 = calcularEtapa(p, 42, fator, fatorVar, folha, pessoa);
    var e40 = calcularEtapa(p, 40, fator, fatorVar, folha, pessoa);
    var atual = p.etapa === 40 ? e40 : e42;
    return {
      regime: p.regime.id,
      regimeNome: p.regime.nome,
      etapa: p.etapa,
      adicional: p.adicional,
      pctHe100: p.pctHe100,
      aliquota: p.aliquota,
      aliquotaOrigem: p.aliquotaOrigem,
      rbt12: p.rbt12,
      cmv: p.cmv,
      fator: fator,
      fatorVariavel: fatorVar,
      encargos: fator - 1,
      pessoa: pessoa,
      folhaAtual: folha,
      margem: p.margem,
      faturamento: p.faturamento,
      funcionarios: p.funcionarios,
      salario: p.salario,
      beneficios: p.beneficios,
      presenca: presencaDe(p.funcionarios),
      etapas: { 42: e42, 40: e40 },
      atual: atual,
      veredito: {
        menor42: e42.menor,
        menor40: e40.menor,
        entre42: e42.entreHeEFolguista,
        entre40: e40.entreHeEFolguista,
        equilibrio42: e42.equilibrio,
        equilibrio40: e40.equilibrio,
        equilibrioParcial42: e42.equilibrioParcial,
        equilibrioParcial40: e40.equilibrioParcial
      }
    };
  }

  function custearHoras(raw, horasMes) {
    var sim = simular(raw);
    var etapa = sim.atual;
    var horas = horasMes > 0 ? horasMes : 0;
    var inter = montarIntermitente(horas, etapa.horaNormal, sim.fatorVariavel, sim.beneficios, etapa.weekly);
    var horasSemana = horas / SEMANAS_MES;
    var contratos = horasSemana <= 1e-8 ? 0 : Math.max(1, Math.ceil(horasSemana / etapa.weekly - 1e-9));
    return {
      horasMes: horas,
      horaExtra: horas * etapa.horaExtra,
      intermitente: inter.custo,
      folguista: contratos * sim.pessoa,
      contratos: contratos,
      equilibrio: etapa.equilibrio,
      horaExtraUnitaria: etapa.horaExtra
    };
  }

  return {
    SEMANAS_MES: SEMANAS_MES,
    JORNADA_ANTERIOR: JORNADA_ANTERIOR,
    PARCIAL_MIN: PARCIAL_MIN,
    PARCIAL_MAX: PARCIAL_MAX,
    REDESENHO: REDESENHO,
    REGIMES: REGIMES,
    NOMES: NOMES,
    PRESETS: PRESETS,
    lerNumero: lerNumero,
    fatorFixo: fatorFixo,
    fatorVariavel: fatorVariavel,
    fatorCusto: fatorFixo,
    aliquotaMarginalAnexoI: aliquotaMarginalAnexoI,
    avaliarViabilidadeHe: avaliarViabilidadeHe,
    elegerMenor: elegerMenor,
    dimensionarParcial: dimensionarParcial,
    simular: simular,
    custearHoras: custearHoras
  };
});
