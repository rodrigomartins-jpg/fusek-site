/* Módulo Escala 5x2 e margem — Área do Cliente Fušek.
   Simulação ilustrativa alinhada ao estudo de 16/12/2026 (EC 141/2026).
   Encargos no Simples: 13º (1/12) + férias + 1/3 (1/9) + FGTS 8% sobre essa base
   + provisão rescisória de 50% do FGTS. Essa provisão é o que produz os 4,78%
   publicados (metade dos 9,56% de FGTS) e os valores de R$ 3.159,78 e R$ 24,53.
   No Lucro Presumido e no Lucro Real entra também INSS patronal 20% + RAT 3% + terceiros 5,8%. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FusekEscalaEngine = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var SEMANAS_MES = 52 / 12;
  var JORNADA_ANTERIOR = 44;
  var PARCIAL_SEMANA = 26;
  var REDESENHO = 0.30;
  var FGTS = 0.08;
  var PROVISAO_FGTS = 0.50;
  var PATRONAL_FORA_SIMPLES = 0.20 + 0.03 + 0.058;

  var REGIMES = {
    simples: { id: 'simples', nome: 'Simples Nacional', patronal: 0, aliquota: 0.073 },
    presumido: { id: 'presumido', nome: 'Lucro Presumido', patronal: PATRONAL_FORA_SIMPLES, aliquota: null },
    real: { id: 'real', nome: 'Lucro Real', patronal: PATRONAL_FORA_SIMPLES, aliquota: null }
  };

  var NOMES = {
    horaExtra: 'Hora extra',
    folguista: 'Folguista CLT',
    flexivel: 'Formato flexível',
    combinacao: 'Combinação'
  };

  var PRESETS = {
    padaria: {
      id: 'padaria', nome: 'Padaria / Comércio 7 dias', destaque: true,
      funcionarios: 10, salario: 2200, faturamento: 200000, margem: 10,
      regime: 'simples', adicionalHe: 0.5, beneficios: 216.67, cmv: 35,
      nota: 'Cenário ilustrativo do estudo Fušek de 16/12/2026. A CCT da panificação de SP 2025/2026 previa adicional de 55%.'
    },
    restaurante: {
      id: 'restaurante', nome: 'Restaurante', destaque: false,
      funcionarios: 12, salario: 2300, faturamento: 180000, margem: 8,
      regime: 'simples', adicionalHe: 0.5, beneficios: 220, cmv: 32,
      nota: 'Cenário ilustrativo para operação em sete dias, com movimento concentrado no fim de semana.'
    },
    mercado: {
      id: 'mercado', nome: 'Mercado', destaque: false,
      funcionarios: 18, salario: 2100, faturamento: 450000, margem: 4,
      regime: 'presumido', adicionalHe: 0.5, beneficios: 200, cmv: 22,
      nota: 'Cenário ilustrativo. Mercados seguem a regra geral de revezamento aos domingos.'
    },
    farmacia: {
      id: 'farmacia', nome: 'Farmácia', destaque: false,
      funcionarios: 8, salario: 2500, faturamento: 280000, margem: 7,
      regime: 'simples', adicionalHe: 0.5, beneficios: 250, cmv: 68,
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

  function baseProvisoes() { return 1 + 1 / 12 + 1 / 9; }

  function fatorCusto(patronal) {
    return baseProvisoes() * (1 + patronal + FGTS * (1 + PROVISAO_FGTS));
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
    var beneficios = raw.beneficios == null ? 0 : exigirNumero(raw.beneficios, 'Benefícios inválidos');
    if (beneficios < 0) throw erro('Benefícios inválidos');
    var cmv = raw.cmv == null || raw.cmv === '' ? null : exigirNumero(raw.cmv, 'CMV inválido');
    if (cmv != null && (cmv < 0 || cmv > 100)) throw erro('CMV inválido');
    var aliquota = raw.aliquotaReceita == null || raw.aliquotaReceita === '' ? regime.aliquota : exigirNumero(raw.aliquotaReceita, 'Alíquota inválida');
    if (aliquota != null && (aliquota < 0 || aliquota >= 1)) throw erro('Alíquota sobre a receita adicional inválida');
    return {
      funcionarios: funcionarios, salario: salario, faturamento: faturamento, margem: margem,
      regime: regime, etapa: etapa, adicional: adicional, beneficios: beneficios, cmv: cmv, aliquota: aliquota
    };
  }

  function leitura(custo, p, folha) {
    return {
      custo: custo,
      pctFolha: folha > 0 ? custo / folha * 100 : null,
      impactoPp: custo / p.faturamento * 100,
      reajuste: custo / p.faturamento * 100,
      reajusteTributo: p.aliquota == null ? null : custo / (p.faturamento * (1 - p.aliquota)) * 100,
      cmvReducao: p.cmv != null && p.cmv > 0 ? custo / (p.faturamento * (p.cmv / 100)) * 100 : null
    };
  }

  function montarParcial(p, weekly, fator) {
    var prop = PARCIAL_SEMANA / weekly;
    return {
      horasMes: PARCIAL_SEMANA * SEMANAS_MES,
      custo: p.salario * prop * fator + p.beneficios * prop
    };
  }

  function montarIntermitente(horasMes, horaNormal, fator, beneficios, weekly) {
    var hora = horaNormal * (7 / 6) * fator;
    var cheias = weekly * SEMANAS_MES;
    var benef = cheias > 0 ? beneficios * (horasMes / cheias) : 0;
    return { hora: hora, custo: horasMes * hora + benef };
  }

  function montarCombinacao(lacunaMes, heHora, horaNormal, p, weekly, fator) {
    var absorvido = lacunaMes * REDESENHO;
    var resto = lacunaMes - absorvido;
    var parc = montarParcial(p, weekly, fator);
    if (resto <= parc.horasMes + 1e-6) {
      var inter = montarIntermitente(resto, horaNormal, fator, p.beneficios, weekly);
      return {
        custo: inter.custo, modo: 'intermitente', horasRedesenho: absorvido,
        horasIntermitente: resto, contratosParciais: 0, horasExtra: 0
      };
    }
    var n = Math.floor((resto + 1e-6) / parc.horasMes);
    var rem = resto - n * parc.horasMes;
    if (rem > 1e-6 && rem * heHora > parc.custo + 1e-6) {
      return {
        custo: (n + 1) * parc.custo, modo: 'parcial', horasRedesenho: absorvido,
        horasIntermitente: 0, contratosParciais: n + 1, horasExtra: 0
      };
    }
    return {
      custo: n * parc.custo + rem * heHora, modo: 'parcial-extra', horasRedesenho: absorvido,
      horasIntermitente: 0, contratosParciais: n, horasExtra: rem
    };
  }

  function compararPar(a, b) {
    if (Math.abs(a - b) < 0.01) return 'empate';
    return a < b ? 'horaExtra' : 'folguista';
  }

  function calcularEtapa(p, weekly, fator, folha, pessoa) {
    var divisor = weekly === 42 ? 210 : 200;
    var horaNormal = p.salario / divisor;
    var mult = (1 + p.adicional) * (7 / 6) * fator;
    var heHora = horaNormal * mult;
    var lacunaSemana = p.funcionarios * (JORNADA_ANTERIOR - weekly);
    var lacunaMes = lacunaSemana * SEMANAS_MES;
    var nFolga = Math.max(1, Math.ceil(lacunaSemana / weekly - 1e-9));
    var parc = montarParcial(p, weekly, fator);
    var inter = montarIntermitente(lacunaMes, horaNormal, fator, p.beneficios, weekly);
    var nParcial = Math.max(1, Math.ceil(lacunaMes / parc.horasMes - 1e-9));
    var custoParcial = nParcial * parc.custo;
    var flexId = inter.custo <= custoParcial ? 'intermitente' : 'parcial';
    var flexCusto = Math.min(inter.custo, custoParcial);
    var combo = montarCombinacao(lacunaMes, heHora, horaNormal, p, weekly, fator);
    var cenarios = {
      horaExtra: Object.assign(leitura(lacunaMes * heHora, p, folha), { hora: heHora }),
      folguista: Object.assign(leitura(nFolga * pessoa, p, folha), {
        contratos: nFolga,
        capacidadeSemana: nFolga * weekly,
        ociosidadeSemana: nFolga * weekly - lacunaSemana
      }),
      flexivel: {
        parcial: Object.assign(leitura(custoParcial, p, folha), {
          umContrato: parc.custo,
          horasMes: parc.horasMes,
          contratos: nParcial,
          cobreComUm: parc.horasMes + 1e-6 >= lacunaMes
        }),
        intermitente: Object.assign(leitura(inter.custo, p, folha), { hora: inter.hora }),
        escolha: flexId,
        custo: flexCusto
      },
      combinacao: Object.assign(leitura(combo.custo, p, folha), combo)
    };
    var opcoes = [
      { id: 'horaExtra', custo: cenarios.horaExtra.custo },
      { id: 'folguista', custo: cenarios.folguista.custo },
      { id: 'flexivel', custo: flexCusto },
      { id: 'combinacao', custo: cenarios.combinacao.custo }
    ].sort(function (a, b) { return a.custo - b.custo || a.id.localeCompare(b.id); });
    return {
      weekly: weekly,
      divisor: divisor,
      horaNormal: horaNormal,
      multiplicador: mult,
      horaExtra: heHora,
      lacunaSemana: lacunaSemana,
      lacunaMes: lacunaMes,
      cenarios: cenarios,
      menor: opcoes[0],
      entreHeEFolguista: compararPar(cenarios.horaExtra.custo, cenarios.folguista.custo),
      equilibrioHoras: pessoa / heHora,
      equilibrio: Math.round(pessoa / heHora)
    };
  }

  function simular(raw) {
    var p = normalizar(raw);
    var fator = fatorCusto(p.regime.patronal);
    var pessoa = p.salario * fator + p.beneficios;
    var folha = pessoa * p.funcionarios;
    var e42 = calcularEtapa(p, 42, fator, folha, pessoa);
    var e40 = calcularEtapa(p, 40, fator, folha, pessoa);
    var atual = p.etapa === 40 ? e40 : e42;
    return {
      regime: p.regime.id,
      regimeNome: p.regime.nome,
      etapa: p.etapa,
      adicional: p.adicional,
      aliquota: p.aliquota,
      cmv: p.cmv,
      fator: fator,
      encargos: fator - 1,
      pessoa: pessoa,
      folhaAtual: folha,
      margem: p.margem,
      faturamento: p.faturamento,
      funcionarios: p.funcionarios,
      salario: p.salario,
      beneficios: p.beneficios,
      etapas: { 42: e42, 40: e40 },
      atual: atual,
      veredito: {
        menor42: e42.menor,
        menor40: e40.menor,
        entre42: e42.entreHeEFolguista,
        entre40: e40.entreHeEFolguista,
        equilibrio42: e42.equilibrio,
        equilibrio40: e40.equilibrio
      }
    };
  }

  function custearHoras(raw, horasMes) {
    var sim = simular(raw);
    var etapa = sim.atual;
    var horas = horasMes > 0 ? horasMes : 0;
    var inter = montarIntermitente(horas, etapa.horaNormal, sim.fator, sim.beneficios, etapa.weekly);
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
    PARCIAL_SEMANA: PARCIAL_SEMANA,
    REDESENHO: REDESENHO,
    REGIMES: REGIMES,
    NOMES: NOMES,
    PRESETS: PRESETS,
    lerNumero: lerNumero,
    fatorCusto: fatorCusto,
    simular: simular,
    custearHoras: custearHoras
  };
});
