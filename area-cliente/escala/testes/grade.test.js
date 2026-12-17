const test = require('node:test');
const assert = require('node:assert');
const G = require('../grade');

function assertEscalaLegal(grade, cap) {
  assert.ok(grade.colaboradores.length > 0);
  grade.colaboradores.forEach((c) => {
    assert.strictEqual(new Set(c.folgas).size, 2, 'colaborador ' + c.id + ' folgas ' + c.folgas.join(','));
    assert.ok(c.folgas.length === 2);
    assert.ok(G.maximoConsecutivo(c.folgas) <= 5, 'consecutivos ' + c.id);
    assert.ok(c.horas <= cap + 0.001, 'horas ' + c.id + ' = ' + c.horas);
    assert.strictEqual(c.dentroDoLimite, true);
    const trabalho = c.dias.filter(Boolean).length;
    assert.strictEqual(trabalho, 5);
  });
}

test('exemplo de padaria em 42h e em 40h: duas folgas, teto de horas e cobertura de domingo', () => {
  [42, 40].forEach((etapa) => {
    const base = G.exemploPadaria();
    base.etapa = etapa;
    const grade = G.gerar(base);
    assertEscalaLegal(grade, etapa);
    assert.strictEqual(grade.domingo.folgasNaSemana, 2);
    assert.strictEqual(grade.domingo.cabeUmEmTres, false);
    assert.strictEqual(grade.domingo.pessoasNoDomingo, 8);
    assert.ok(grade.horasDescobertas >= 0);
    assert.strictEqual(grade.horasExcedentes, 0);
    const csv = G.paraCsv(grade);
    const linhas = csv.split('\n');
    assert.strictEqual(linhas.length, 11);
    assert.match(linhas[0], /Segunda;Terça;Quarta;Quinta;Sexta;Sábado;Domingo/);
    linhas.slice(1).forEach((linha) => {
      assert.strictEqual(linha.split(';').filter((c) => c === 'Folga').length, 2);
    });
  });
});

test('revezamento: em cinco semanas cada pessoa folga um domingo; com folga suficiente, em três', () => {
  const base = G.exemploPadaria();
  const viram = new Set();
  for (let semana = 0; semana < 5; semana++) {
    const grade = G.gerar(Object.assign({}, base, { semana }));
    grade.colaboradores.filter((c) => c.folgas.includes('dom')).forEach((c) => viram.add(c.id));
    const dup = grade.colaboradores.map((c) => c.folgas.filter((d) => d === 'dom').length);
    dup.forEach((n) => assert.ok(n <= 1));
  }
  assert.strictEqual(viram.size, 10);

  const folgados = G.gerar({
    funcionarios: 6,
    etapa: 42,
    semana: 0,
    turnos: [{ id: 'loja', nome: 'Loja', inicio: '08:00', fim: '16:00', horas: 8 }],
    demanda: Object.fromEntries(['seg', 'ter', 'qua', 'qui', 'sex', 'sab', 'dom'].map((d) => [d, { loja: d === 'dom' ? 2 : 3 }]))
  });
  assert.ok(folgados.domingo.folgasNaSemana * 3 >= 6);
  assert.strictEqual(folgados.domingo.cabeUmEmTres, true);
  const tres = new Set();
  for (let semana = 0; semana < 3; semana++) {
    G.gerar({
      funcionarios: 6,
      etapa: 42,
      semana,
      turnos: [{ id: 'loja', nome: 'Loja', inicio: '08:00', fim: '16:00', horas: 8 }],
      demanda: Object.fromEntries(['seg', 'ter', 'qua', 'qui', 'sex', 'sab', 'dom'].map((d) => [d, { loja: d === 'dom' ? 2 : 3 }]))
    }).colaboradores.filter((c) => c.folgas.includes('dom')).forEach((c) => tres.add(c.id));
  }
  assert.strictEqual(tres.size, 6);
  assertEscalaLegal(folgados, 42);
});

test('domingo fechado continua com duas folgas e ninguém é escalado nele', () => {
  const dias = ['seg', 'ter', 'qua', 'qui', 'sex', 'sab', 'dom'];
  const grade = G.gerar({
    funcionarios: 4,
    etapa: 40,
    turnos: [{ id: 'loja', nome: 'Loja', inicio: '09:00', fim: '17:00', horas: 8 }],
    demanda: Object.fromEntries(dias.map((d) => [d, { loja: d === 'dom' ? 0 : 2 }]))
  });
  assertEscalaLegal(grade, 40);
  grade.colaboradores.forEach((c) => assert.ok(c.folgas.includes('dom')));
  assert.strictEqual(grade.cobertura.dom.loja.demanda, 0);
  assert.strictEqual(grade.cobertura.dom.loja.cobertura, 0);
});

test('demanda acima da equipe preserva as duas folgas e aponta hora descoberta', () => {
  const dias = ['seg', 'ter', 'qua', 'qui', 'sex', 'sab', 'dom'];
  const grade = G.gerar({
    funcionarios: 2,
    etapa: 42,
    turnos: [{ id: 'loja', nome: 'Loja', inicio: '08:00', fim: '16:00', horas: 8 }],
    demanda: Object.fromEntries(dias.map((d) => [d, { loja: 2 }]))
  });
  assertEscalaLegal(grade, 42);
  assert.ok(grade.horasDescobertas > 0);
  dias.forEach((d) => {
    const cel = grade.cobertura[d].loja;
    assert.strictEqual(cel.cobertura + cel.falta - cel.sobra, cel.demanda);
  });
});

test('CSV de PDV classifica pico no fim de semana e ignora hora fora do turno', () => {
  const turnos = G.exemploPadaria().turnos;
  const linhas = ['dia;hora;vendas'];
  const dias = ['seg', 'ter', 'qua', 'qui', 'sex', 'sab', 'dom'];
  dias.forEach((dia) => {
    const peso = dia === 'sab' || dia === 'dom' ? 5 : dia === 'sex' ? 3 : 1;
    for (let h = 6; h < 22; h++) linhas.push([dia, h, peso * (h < 12 ? 300 : h < 18 ? 180 : 80)].join(';'));
    linhas.push([dia, 23, 999].join(';'));
  });
  const lido = G.interpretarCsv(linhas.join('\n'), turnos);
  assert.ok(lido.linhas >= 7 * 16);
  assert.ok(lido.avisos.some((a) => /fora dos turnos/.test(a)));
  assert.strictEqual(lido.demanda.sab.manha, 'pico');
  assert.strictEqual(lido.demanda.dom.manha, 'pico');
  assert.ok(lido.demanda.ter.noite === 'baixo' || lido.demanda.ter.noite === 'medio');
  assert.ok(['baixo', 'medio', 'pico', 'fechado'].includes(lido.demanda.seg.tarde));
  const grade = G.gerar(Object.assign(G.exemploPadaria(), { demanda: lido.demanda }));
  assertEscalaLegal(grade, 42);
});

test('CSV com vírgula, cabeçalho e número brasileiro', () => {
  const turnos = [{ id: 'manha', nome: 'Manhã', inicio: '08:00', fim: '12:00', horas: 4 }];
  const texto = 'dia,hora,vendas\nsegunda,8,"1.200,50"\nterça,9,400\nquarta,10,400\nquinta,8,400\nsexta,9,900\nsábado,10,1400\ndomingo,8,1500\n';
  const lido = G.interpretarCsv(texto, turnos);
  assert.strictEqual(lido.linhas, 7);
  assert.ok(lido.totais.seg.manha > 1200);
  assert.strictEqual(lido.demanda.dom.manha, 'pico');
  assert.throws(() => G.interpretarCsv('dia,hora,vendas\n', turnos), /Nenhuma linha/);
});
