const test = require('node:test');
const assert = require('node:assert');
const E = require('../engine');

const PADARIA = {
  funcionarios: 10,
  salario: 2200,
  faturamento: 200000,
  margem: 10,
  regime: 'simples',
  etapa: 42,
  adicionalHe: 0.5,
  beneficios: 216.67,
  cmv: 35
};

function perto(atual, esperado, tol) {
  assert.ok(Math.abs(atual - esperado) <= (tol == null ? 0.02 : tol), atual + ' fora de ' + esperado);
}

test('Simples 42h reproduz folha, hora extra com DSR e reflexos, parcial, intermitente e combinação', () => {
  const r = E.simular(PADARIA);
  perto(r.encargos * 100, 33.78, 0.02);
  perto(r.folhaAtual, 31597.81);
  perto(r.pessoa, 3159.78);
  const a = r.etapas[42];
  perto(a.horaNormal, 10.48, 0.01);
  perto(a.horaExtra, 24.53, 0.01);
  perto(a.multiplicador, 2.34, 0.005);
  perto(a.lacunaSemana, 20);
  perto(a.lacunaMes, 86.67, 0.01);
  perto(a.cenarios.horaExtra.custo, 2125.58);
  perto(a.cenarios.horaExtra.pctFolha, 6.7, 0.05);
  perto(a.cenarios.horaExtra.impactoPp, 1.06, 0.01);
  perto(a.cenarios.folguista.custo, 3159.78);
  assert.strictEqual(a.cenarios.folguista.contratos, 1);
  perto(a.cenarios.folguista.ociosidadeSemana, 22);
  perto(a.cenarios.flexivel.parcial.umContrato, 1956.05);
  assert.strictEqual(a.cenarios.flexivel.parcial.contratos, 1);
  assert.strictEqual(a.cenarios.flexivel.parcial.cobreComUm, true);
  perto(a.cenarios.flexivel.parcial.horasMes, 112.67, 0.01);
  perto(a.cenarios.flexivel.intermitente.custo, 1520.23);
  assert.strictEqual(a.cenarios.flexivel.escolha, 'intermitente');
  perto(a.cenarios.combinacao.custo, 1064.16);
  assert.strictEqual(a.cenarios.combinacao.modo, 'intermitente');
  assert.strictEqual(a.menor.id, 'combinacao');
  assert.strictEqual(a.entreHeEFolguista, 'horaExtra');
  assert.strictEqual(a.equilibrio, 129);
  perto(a.cenarios.horaExtra.reajuste, 1.06, 0.01);
  perto(a.cenarios.horaExtra.reajusteTributo, 1.15, 0.01);
  perto(a.cenarios.horaExtra.cmvReducao, 3.04, 0.02);
  perto(a.cenarios.combinacao.cmvReducao, 1.52, 0.02);
});

test('Simples 40h inverte hora extra e folguista e mantém a combinação como menor custo', () => {
  const r = E.simular(Object.assign({}, PADARIA, { etapa: 40 }));
  const b = r.etapas[40];
  perto(b.horaNormal, 11);
  perto(b.horaExtra, 25.75, 0.01);
  perto(b.multiplicador, 2.34, 0.005);
  perto(b.lacunaMes, 173.33, 0.01);
  perto(b.cenarios.horaExtra.custo, 4463.72);
  perto(b.cenarios.horaExtra.impactoPp, 2.23, 0.01);
  perto(b.cenarios.folguista.custo, 3159.78);
  assert.strictEqual(b.cenarios.folguista.contratos, 1);
  perto(b.cenarios.folguista.ociosidadeSemana, 0);
  assert.strictEqual(b.cenarios.flexivel.parcial.cobreComUm, false);
  assert.strictEqual(b.cenarios.flexivel.parcial.contratos, 2);
  perto(b.cenarios.flexivel.parcial.custo, 4107.72);
  perto(b.cenarios.flexivel.intermitente.custo, 3192.48);
  perto(b.cenarios.combinacao.custo, 2277.04);
  assert.strictEqual(b.cenarios.combinacao.modo, 'parcial-extra');
  perto(b.cenarios.combinacao.horasExtra, 8.67, 0.01);
  assert.strictEqual(b.menor.id, 'combinacao');
  assert.strictEqual(b.entreHeEFolguista, 'folguista');
  assert.strictEqual(b.equilibrio, 123);
  assert.strictEqual(r.veredito.entre42, 'horaExtra');
  assert.strictEqual(r.veredito.entre40, 'folguista');
  assert.strictEqual(r.veredito.equilibrio42, 129);
  assert.strictEqual(r.veredito.equilibrio40, 123);
});

test('adicional de 55% altera a hora extra e o ponto de equilíbrio, sem mudar o folguista', () => {
  const r = E.simular(Object.assign({}, PADARIA, { adicionalHe: 0.55 }));
  perto(r.etapas[42].horaExtra, 25.34, 0.01);
  perto(r.etapas[42].cenarios.horaExtra.custo, 2196.43);
  perto(r.etapas[40].horaExtra, 26.61, 0.01);
  perto(r.etapas[40].cenarios.horaExtra.custo, 4612.51);
  assert.strictEqual(r.etapas[42].equilibrio, 125);
  perto(r.pessoa, 3159.78);
  const domingo = E.simular(Object.assign({}, PADARIA, { adicionalHe: 1 }));
  perto(domingo.etapas[42].horaExtra, 32.70, 0.01);
  perto(domingo.etapas[40].horaExtra, 34.34, 0.01);
});

test('Lucro Presumido e Lucro Real compartilham a folha de 68,2% e diferem do Simples', () => {
  const simples = E.simular(PADARIA);
  const presumido = E.simular(Object.assign({}, PADARIA, { regime: 'presumido' }));
  const real = E.simular(Object.assign({}, PADARIA, { regime: 'real' }));
  perto(presumido.encargos * 100, 68.18, 0.05);
  perto(presumido.pessoa, 3916.58);
  perto(presumido.etapas[42].horaExtra, 30.83, 0.01);
  perto(presumido.etapas[42].cenarios.horaExtra.custo, 2672.16);
  perto(presumido.etapas[42].cenarios.horaExtra.impactoPp, 1.34, 0.01);
  perto(presumido.etapas[40].horaExtra, 32.37, 0.01);
  perto(presumido.etapas[40].cenarios.horaExtra.custo, 5611.53);
  assert.strictEqual(presumido.etapas[42].equilibrio, 127);
  assert.strictEqual(presumido.etapas[40].equilibrio, 121);
  perto(real.pessoa, presumido.pessoa, 0.001);
  perto(real.etapas[42].cenarios.horaExtra.custo, presumido.etapas[42].cenarios.horaExtra.custo, 0.001);
  assert.ok(presumido.pessoa > simples.pessoa * 1.2);
  assert.strictEqual(presumido.aliquota, null);
  assert.strictEqual(simples.aliquota, 0.073);
  assert.strictEqual(presumido.etapas[42].cenarios.horaExtra.reajusteTributo, null);
  const comAliquota = E.simular(Object.assign({}, PADARIA, { regime: 'presumido', aliquotaReceita: 0.0365 }));
  assert.ok(comAliquota.etapas[42].cenarios.horaExtra.reajusteTributo > comAliquota.etapas[42].cenarios.horaExtra.reajuste);
});

test('ponto de equilíbrio e custeio de horas usam o mesmo valor de hora extra', () => {
  const r = E.simular(PADARIA);
  perto(r.pessoa / r.etapas[42].horaExtra, 129, 0.5);
  const bloco = E.custearHoras(PADARIA, r.etapas[42].lacunaMes);
  perto(bloco.horaExtra, r.etapas[42].cenarios.horaExtra.custo);
  perto(bloco.intermitente, r.etapas[42].cenarios.flexivel.intermitente.custo);
  assert.strictEqual(bloco.contratos, 1);
  const zero = E.custearHoras(PADARIA, 0);
  assert.strictEqual(zero.contratos, 0);
  assert.strictEqual(zero.horaExtra, 0);
});

test('equipe maior na etapa de 40h pede mais de um folguista', () => {
  const r = E.simular(Object.assign({}, PADARIA, { funcionarios: 30, etapa: 40 }));
  assert.strictEqual(r.etapas[40].cenarios.folguista.contratos, 3);
  perto(r.etapas[40].lacunaSemana, 120);
});

test('leitura de número brasileiro e entradas inválidas', () => {
  assert.strictEqual(E.lerNumero('2.200,00'), 2200);
  assert.strictEqual(E.lerNumero('216,67'), 216.67);
  assert.strictEqual(E.lerNumero('10'), 10);
  assert.strictEqual(E.lerNumero(''), null);
  assert.throws(() => E.lerNumero('abc'), /inválido/);
  assert.throws(() => E.simular(Object.assign({}, PADARIA, { regime: 'mei' })), /regime/i);
  assert.throws(() => E.simular(Object.assign({}, PADARIA, { etapa: 44 })), /42 ou 40/);
  assert.throws(() => E.simular(Object.assign({}, PADARIA, { funcionarios: 0 })), /funcionários/i);
  assert.strictEqual(E.PRESETS.padaria.funcionarios, 10);
  assert.strictEqual(E.PRESETS.padaria.salario, 2200);
});
