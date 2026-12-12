import { simulate } from './gillespie.js';
// Value at grid time t_j = value after the last firing at or before t_j.
export function toGrid(traj, dt, M) {
  const ns = traj.states[0].length;
  const out = Array.from({ length: ns }, () => new Float64Array(M + 1));
  let p = 0;
  for (let j = 0; j <= M; j++) {
    const tj = j * dt;
    while (p + 1 < traj.times.length && traj.times[p + 1] <= tj) p++;
    for (let i = 0; i < ns; i++) out[i][j] = traj.states[p][i];
  }
  return out;
}
// Welford running mean / sum of squares, so N x (M+1) arrays are never stored.
export function runEnsemble(model, { n, tMax, dt, rand, keep = 0, onProgress }) {
  const M = Math.floor(tMax / dt + 1e-9), ns = model.species.length;
  const z = () => Array.from({ length: ns }, () => new Float64Array(M + 1));
  const mean = z(), m2 = z(), runs = [];
  for (let k = 1; k <= n; k++) {
    const g = toGrid(simulate(model, tMax, rand), dt, M);
    if (runs.length < keep) runs.push(g.map(a => Array.from(a)));
    for (let i = 0; i < ns; i++) for (let j = 0; j <= M; j++) {
      const d = g[i][j] - mean[i][j];
      mean[i][j] += d / k;
      m2[i][j] += d * (g[i][j] - mean[i][j]);
    }
    if (onProgress) onProgress(k / n);
  }
  const sd = m2.map(a => Array.from(a, v => (n > 1 ? Math.sqrt(v / (n - 1)) : 0)));
  return { n, species: model.species, t: Array.from({ length: M + 1 }, (_, j) => j * dt),
           mean: mean.map(a => Array.from(a)), sd, runs };
}
