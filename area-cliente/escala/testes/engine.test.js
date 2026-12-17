const test = require('node:test');
const assert = require('node:assert');
const E = require('../engine');

const PADARIA = {
  funcionarios: 10,
  salario: 2310,
  faturamento: 200000,
  margem: 10,
  regime: 'simples',
  etapa: 42,
  adicionalHe: 0.5,
  pctHe100: 0.2,
  beneficios: 400,
  cmv: 35
};

function perto(atual, esperado, tol) {
  assert.ok(Math.abs(atual - esperado) <= (tol == null ? 0.02 : tol), atual + ' fora de ' + esperado);
}

test('CPC 33: fator fixo 1,20 no Simples e 1,508889 fora dele, sem multa rescisória', () => {
  perto(E.fatorFixo(0), 1.2, 1e-12);
  perto(E.fatorVariavel(0), 1.29, 1e-12);
  perto(E.fatorFixo(0.278), 1.508888888888, 1e-9);
  perto(E.fatorVariavel(0.278), (43 / 36) * 1.358, 1e-12);
  const r = E.simular(PADARIA);
  perto(r.fator, 1.2, 1e-12);
  perto(r.pessoa, 3172);
  perto(r.folhaAtual, 31720);
  perto(r.encargos, 0.2, 1e-12);
  const fora = E.simular(Object.assign({}, PADARIA, { regime: 'presumido' }));
  const real = E.simular(Object.assign({}, PADARIA, { regime: 'real' }));
  perto(fora.fator, 1.508888888888, 1e-9);
  perto(fora.pessoa, 2310 * fora.fator + 400, 1e-6);
  perto(real.pessoa, fora.pessoa, 1e-9);
  assert.ok(fora.pessoa > r.pessoa);
});

test('Simples 42h com mix 80/20 reproduz a hora extra de R$ 26,488 e os dois repasses', () => {
  const r = E.simular(PADARIA);
  const a = r.etapas[42];
  assert.strictEqual(r.aliquota, 0.143);
  assert.strictEqual(r.aliquotaOrigem, 'anexo-i');
  assert.strictEqual(r.rbt12, 2400000);
  perto(a.horaNormal, 11, 1e-9);
  perto(a.horaExtra, 26.488, 1e-6);
  perto(a.lacunaSemana, 20);
  perto(a.lacunaMes, 86.6666667, 1e-6);
  perto(a.cenarios.horaExtra.custo, (20 * 52 / 12) * a.horaExtra, 1e-6);
  perto(a.cenarios.horaExtra.custo, 2295.63, 0.02);
  perto(a.cenarios.folguista.custo, 3172);
  assert.strictEqual(a.cenarios.folguista.contratos, 1);
  assert.strictEqual(a.cenarios.horaExtra.viavel, true);
  assert.strictEqual(a.menor.viavel !== false, true);
  const he = a.cenarios.horaExtra;
  perto(he.reajusteLucro, he.custo / (200000 * (1 - 0.143)) * 100, 1e-6);
  perto(he.reajusteMargem, he.custo / (200000 * (1 - 0.143 - 0.10)) * 100, 1e-6);
  perto(he.reajusteLucro, 1.3393, 0.001);
  perto(he.reajusteMargem, 1.5163, 0.001);
  assert.ok(he.reajusteMargem > he.reajusteLucro);
});

test('alíquota marginal do Anexo I e sobrescrita manual', () => {
  assert.strictEqual(E.aliquotaMarginalAnexoI(180000), 0.04);
  assert.strictEqual(E.aliquotaMarginalAnexoI(180000.01), 0.073);
  assert.strictEqual(E.aliquotaMarginalAnexoI(360000), 0.073);
  assert.strictEqual(E.aliquotaMarginalAnexoI(720000), 0.095);
  assert.strictEqual(E.aliquotaMarginalAnexoI(1800000), 0.107);
  assert.strictEqual(E.aliquotaMarginalAnexoI(2400000), 0.143);
  assert.strictEqual(E.aliquotaMarginalAnexoI(3600000), 0.143);
  assert.strictEqual(E.aliquotaMarginalAnexoI(3600001), 0.19);
  assert.strictEqual(E.aliquotaMarginalAnexoI(4800000), 0.19);
  assert.strictEqual(E.aliquotaMarginalAnexoI(4800001), null);
  const manual = E.simular(Object.assign({}, PADARIA, { aliquotaReceita: 0.073 }));
  assert.strictEqual(manual.aliquota, 0.073);
  assert.strictEqual(manual.aliquotaOrigem, 'informada');
  const presumido = E.simular(Object.assign({}, PADARIA, { regime: 'presumido' }));
  assert.strictEqual(presumido.aliquota, 0);
  assert.strictEqual(presumido.aliquotaOrigem, 'zero');
  const he = presumido.etapas[42].cenarios.horaExtra;
  perto(he.reajusteLucro, he.custo / 200000 * 100, 1e-6);
  const acima = E.simular(Object.assign({}, PADARIA, { faturamento: 500000 }));
  assert.strictEqual(acima.aliquota, null);
  assert.strictEqual(acima.aliquotaOrigem, 'acima-do-teto');
  assert.strictEqual(acima.etapas[42].cenarios.horaExtra.reajusteLucro, null);
  assert.strictEqual(acima.etapas[42].cenarios.horaExtra.reajusteMargem, null);
});

test('parcial acompanha a lacuna e o intermitente não vence lacuna fixa', () => {
  const r = E.simular(PADARIA);
  const a = r.etapas[42];
  assert.deepStrictEqual(E.dimensionarParcial(20), { contratos: 1, horasCada: 20, horasSemana: 20 });
  assert.strictEqual(a.cenarios.flexivel.parcial.contratos, 1);
  assert.strictEqual(a.cenarios.flexivel.parcial.horasCada, 20);
  perto(a.cenarios.flexivel.parcial.custo, 3172 * 20 / 42, 0.02);
  assert.strictEqual(a.equilibrioParcial, Math.round(a.cenarios.flexivel.parcial.custo / a.horaExtra));
  assert.strictEqual(a.cenarios.flexivel.intermitente.estrutural, false);
  assert.notStrictEqual(a.menor.id, 'intermitente');
  const um = E.simular(Object.assign({}, PADARIA, { funcionarios: 1 }));
  const u = um.etapas[42];
  assert.ok(u.cenarios.flexivel.intermitente.custo < u.menor.custo);
  assert.notStrictEqual(u.menor.id, 'intermitente');
  assert.strictEqual(u.menor.id, 'horaExtra');
  const b = r.etapas[40];
  assert.deepStrictEqual(E.dimensionarParcial(40), { contratos: 2, horasCada: 20, horasSemana: 40 });
  assert.strictEqual(b.cenarios.flexivel.parcial.contratos, 2);
  perto(b.cenarios.flexivel.parcial.custo, 3172, 0.02);
  assert.strictEqual(b.cenarios.combinacao.modo, 'parcial');
  assert.strictEqual(b.cenarios.combinacao.horasIntermitente, 0);
  assert.ok(['horaExtra', 'folguista', 'flexivel', 'combinacao'].indexOf(b.menor.id) >= 0);
});

test('déficit de presenças: 10 dias-pessoa e 2 folguistas se o turno for indivisível', () => {
  const r = E.simular(PADARIA);
  const p = r.presenca;
  assert.strictEqual(p.diasPessoaAntes, 60);
  assert.strictEqual(p.diasPessoaDepois, 50);
  assert.strictEqual(p.deficitDiasPessoa, 10);
  perto(p.variacao, -1 / 6, 1e-12);
  perto(p.presencaDiaAntes, 60 / 7, 1e-12);
  perto(p.presencaDiaDepois, 50 / 7, 1e-12);
  assert.strictEqual(p.folguistasPorPresenca, 2);
  assert.strictEqual(r.etapas[40].presenca.folguistasPorPresenca, 2);
});

test('mix de 100% altera a hora e hora extra inviável não é eleita', () => {
  const cheia = E.simular(Object.assign({}, PADARIA, { pctHe100: 1 }));
  const zero = E.simular(Object.assign({}, PADARIA, { pctHe100: 0 }));
  assert.ok(cheia.etapas[42].horaExtra > E.simular(PADARIA).etapas[42].horaExtra);
  assert.ok(zero.etapas[42].horaExtra < E.simular(PADARIA).etapas[42].horaExtra);
  perto(zero.etapas[42].fatorSalarial, 1.5, 1e-12);
  perto(E.simular(PADARIA).etapas[42].fatorSalarial, 1.6, 1e-12);
  perto(cheia.etapas[42].fatorSalarial, 2, 1e-12);
  const ok = E.avaliarViabilidadeHe(20, 10, 42);
  assert.strictEqual(ok.viavel, true);
  assert.ok(ok.diaEfetivo <= 10);
  const estoura = E.avaliarViabilidadeHe(90, 10, 42);
  assert.strictEqual(estoura.viavel, false);
  assert.ok(estoura.extraSemana > 8);
  assert.ok(estoura.diaEfetivo > 10);
  assert.match(estoura.motivo, /8 h/);
  const eleito = E.elegerMenor([
    { id: 'horaExtra', custo: 100, viavel: false },
    { id: 'folguista', custo: 300, viavel: true },
    { id: 'combinacao', custo: 180, viavel: true }
  ]);
  assert.strictEqual(eleito.id, 'combinacao');
  assert.notStrictEqual(eleito.id, 'horaExtra');
  const r = E.simular(PADARIA);
  assert.notStrictEqual(r.etapas[42].menor.viavel, false);
  assert.notStrictEqual(r.etapas[40].menor.viavel, false);
});

test('etapa de 40h torna o folguista mais barato que a hora extra viável', () => {
  const r = E.simular(Object.assign({}, PADARIA, { etapa: 40 }));
  const b = r.etapas[40];
  perto(b.horaNormal, 11.55, 1e-9);
  perto(b.horaExtra, 27.8124, 1e-4);
  perto(b.cenarios.horaExtra.custo, 4820.82, 0.02);
  assert.strictEqual(b.cenarios.horaExtra.viavel, true);
  assert.strictEqual(b.entreHeEFolguista, 'folguista');
  assert.strictEqual(r.veredito.entre42, 'horaExtra');
  assert.strictEqual(r.veredito.entre40, 'folguista');
  assert.strictEqual(b.equilibrio, 114);
  assert.notStrictEqual(b.menor.id, 'horaExtra');
});

test('equipe de 30 pessoas na etapa de 40h pede 3 folguistas por hora', () => {
  const r = E.simular(Object.assign({}, PADARIA, { funcionarios: 30, etapa: 40 }));
  assert.strictEqual(r.etapas[40].cenarios.folguista.contratos, 3);
  perto(r.etapas[40].lacunaSemana, 120);
  assert.strictEqual(r.presenca.folguistasPorPresenca, 6);
});

test('leitura de número brasileiro, preset da padaria e entradas inválidas', () => {
  assert.strictEqual(E.lerNumero('2.310,00'), 2310);
  assert.strictEqual(E.lerNumero(''), null);
  assert.throws(() => E.simular(Object.assign({}, PADARIA, { regime: 'mei' })), /regime/i);
  assert.throws(() => E.simular(Object.assign({}, PADARIA, { pctHe100: 1.2 })), /100%/);
  assert.strictEqual(E.PRESETS.padaria.salario, 2310);
  assert.strictEqual(E.PRESETS.padaria.beneficios, 400);
  assert.strictEqual(E.PRESETS.padaria.pctHe100, 0.2);
});
