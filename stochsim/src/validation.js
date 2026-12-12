import { parseModel } from './parser.js';
import { simulate } from './gillespie.js';
import { runEnsemble } from './ensemble.js';
import { singleCSV } from './csv.js';
import { examples } from './examples.js';

export function v1(rand, n = 1000, tMax = 100) {
  const m = parseModel(examples.v1), finals = [];
  for (let i = 0; i < n; i++) finals.push(simulate(m, tMax, rand).states.at(-1)[0]);
  const mean = finals.reduce((s, v) => s + v, 0) / n;
  const variance = finals.reduce((s, v) => s + (v - mean) ** 2, 0) / (n - 1);
  const ratio = variance / mean; // Poisson => 1. Sampling noise of this ratio is ~4.5% at n = 1000.
  return { finals, mean, variance, ratio, expected: 20,
           pass: Math.abs(ratio - 1) < 0.10 && Math.abs(mean - 20) / 20 < 0.05 };
}
// refText: CSV written by tools/make_v2_reference.py (500 Tellurium runs on the same grid).
export function v2(refText, rand, n = 500) {
  const m = parseModel(examples.v2);
  const e = runEnsemble(m, { n, tMax: 20, dt: 0.5, rand });
  const rows = refText.trim().split('\n').map(l => l.split(',')), head = rows[0];
  const col = name => rows.slice(1).map(r => +r[head.indexOf(name)]);
  const ref = {}, z = [];
  m.species.forEach((s, i) => {
    const rm = col(`${s}_mean`), rs = col(`${s}_sd`);
    ref[s] = rm;
    e.t.forEach((_, j) => {
      const se = Math.sqrt((e.sd[i][j] ** 2 + rs[j] ** 2) / n);
      z.push(se > 0 ? (e.mean[i][j] - rm[j]) / se : 0);
    });
  });
  const frac = z.filter(v => Math.abs(v) < 2).length / z.length;
  const meanZ = z.reduce((s, v) => s + v, 0) / z.length;
  return { e, ref, z, frac, meanZ, pass: frac >= 0.9 && Math.abs(meanZ) < 0.5 };
}
export function v3(rng, seedA = 123, seedB = 456) {
  const m = parseModel(examples.example);
  const run = s => singleCSV(m, simulate(m, 20, rng(s)));
  const same = run(seedA) === run(seedA), diff = run(seedA) !== run(seedB);
  return { same, diff, pass: same && diff };
}
