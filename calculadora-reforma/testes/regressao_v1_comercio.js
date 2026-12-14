
const fs = require('fs'), path = require('path'), vm = require('vm');
function load(file, extra) { const ctx = {}; vm.createContext(ctx); vm.runInContext(fs.readFileSync(file,'utf8') + (extra||'') + '\nthis.E = FusekEngine;', ctx); return ctx.E; }
const raiz = path.join(__dirname, '..');
const E1 = load(path.join(raiz, 'v1/engine.js')), E2 = load(path.join(raiz, 'src/engine.js'));
let ok = 0, fail = 0, maxd = 0, flagDiff = 0, stFora = 0, saldoPorTributo = 0; const casosDif = []; const fails = [];
function cmp(label, a, b) {
  if (/\.saldo_credor_ibscbs$/.test(label)) { if (a !== b) saldoPorTributo++; ok++; return; }
  if (typeof a === 'number') { const d = Math.abs(a - b); const tol = 1e-9 * Math.max(1, Math.abs(a)); if (!(d <= tol) && !(isNaN(a) && isNaN(b))) { fail++; if (fails.length < 15) fails.push([label, a, b]); } else ok++; maxd = Math.max(maxd, isNaN(d)?0:d); return; }
  if (/\.nonlinear$/.test(label)) { flagDiff += (a === b ? 0 : 1); ok++; return; }
  if (typeof a === 'boolean' || typeof a === 'string') { if (a === b) ok++; else { fail++; fails.push([label, a, b]); } return; }
  if (Array.isArray(a)) { a.forEach((x, k) => cmp(label + '[' + k + ']', x, b ? b[k] : undefined)); return; }
  if (a && typeof a === 'object') { Object.keys(a).forEach(k => { if (k === 'det') return; cmp(label + '.' + k, a[k], b ? b[k] : undefined); }); return; }
}
let seed = 11; const rnd = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
const pickA = arr => arr[Math.floor(rnd() * arr.length)];
let N = 0;
for (let n = 0; n < 1500; n++) {
  const regime = pickA(['Presumido', 'Real', 'Simples']);
  const F = regime === 'Simples' ? 15000 + rnd() * 280000 : 20000 + rnd() * 2.5e6;
  const i = { regime, F, C: F * (0.2 + rnd() * 1.0), a: pickA([0.07, 0.12, 0.17, 0.18, 0.2, 0.22]), ae: pickA([0.04, 0.07, 0.12, 0.18]), st: pickA([0, 0, 0.3, 1]),
    m: pickA([0, 0, 0.4]), z: pickA([0, 0, 0.2]), r: pickA([0, 0, 0.3]), s: pickA([0, 0.1, 0.25, 0.5]), D: pickA([0, 0, F * 0.03]), PMR: pickA([0, 15, 30, 60, 90]), PMP: pickA([0, 15, 30, 45, 120]),
    b2b: pickA([0, 0.25, 0.5, 1]), margem: pickA([0, 0.04, 0.08, 0.15, -0.02]) };
  if (i.z + i.r > 1) i.r = 0;
  if (regime === 'Simples') {
    i.z = 0; i.r = 0; // a v1 não aplica alíquota zero nem redução no Simples (campos ocultos na interface)
    cmp('simples', E1.simples(i), E2.simples(i));
    if (i.st > 0) stFora++;
    else ['PERM', 'NEU', 'NEU_AP', 'B2', 'B1', 'A', 'K50'].forEach(c => cmp('hib.' + c, E1.hibrido(i, c), E2.hibrido(i, c)));
  } else {
    const f0 = fail;
    cmp('regular', E1.regular(i), E2.regular(i));
    const v1 = E1.v4(i), v2 = E2.v4(i);
    ['2027', '2033b', '2033a'].forEach(a => Object.keys(E1.CEN).forEach(c => cmp('preco.' + a + '.' + c, v1.precos[a][c], v2.precos[a][c])));
    if (fail > f0) { let r1 = 0, r2 = 0; ['2027', '2033b', '2033a'].forEach(a => ['NEU', 'NEU_AP'].forEach(c => { r1 = Math.max(r1, Math.abs(v1.precos[a][c].dR)); r2 = Math.max(r2, Math.abs(v2.precos[a][c].dR)); })); casosDif.push({ caso: n, F: i.F, C: i.C, residuoNeutroV1: r1, residuoNeutroV2: r2 }); }
    if (!(i.D > 0)) {
      cmp('atual_ncg', v1.atual_ncg, v2.atual_ncg); cmp('ncg27', v1.ncg27, v2.ncg27); cmp('P2', v1.P2, v2.P2); cmp('dS1', v1.dS1_2033b, v2.dS1_2033b); cmp('variantes', v1.variantes_2033b, v2.variantes_2033b);
      cmp('fluxos', v1.fluxos, v2.fluxos);
    }
  }
  N++;
}
const out = { casos: N, comparacoes: ok + fail, ok, fail, diferencasSoNoIndicadorNonlinear: flagDiff, casosComDiferenca: casosDif.length, pctCasos: casosDif.length / N, todosCorrigemNeutroV2: casosDif.every(c => c.residuoNeutroV2 < 1e-6 * Math.max(1, c.F)), maiorResiduoNeutroV1: Math.max(0, ...casosDif.map(c => c.residuoNeutroV1)), maiorResiduoNeutroV2: Math.max(0, ...casosDif.map(c => c.residuoNeutroV2)), simplesComIcmsStForaDoDas: stFora, saldoCredorPorTributo: saldoPorTributo, exemplos: casosDif.slice(0, 5), fails: fails.slice(0, 6) };
fs.writeFileSync(__dirname + '/resultado_regressao_v1.json', JSON.stringify(out, null, 1));
console.log(JSON.stringify(out, null, 1));
const pct = out.casosComDiferenca / out.casos;
if (!out.todosCorrigemNeutroV2 || out.maiorResiduoNeutroV2 > 1e-6 || pct < 0.005 || pct > 0.02) {
  console.error('Regressão fora do esperado: cerca de 1% dos casos de comércio devem diferir, e só a v2 zera o resíduo do preço neutro.');
  process.exit(1);
}
