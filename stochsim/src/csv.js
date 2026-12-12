// One row per firing, plus the initial row at t = 0.
export const singleCSV = (m, tr) =>
  [['time', ...m.species].join(','), ...tr.times.map((t, k) => [t, ...tr.states[k]].join(','))].join('\n') + '\n';
export function ensembleCSV(m, e) {
  const head = ['time', ...m.species.flatMap(s => [`${s}_mean`, `${s}_sd`])].join(',');
  const rows = e.t.map((t, j) => [t, ...m.species.flatMap((_, i) => [e.mean[i][j], e.sd[i][j]])].join(','));
  return [head, ...rows].join('\n') + '\n';
}
