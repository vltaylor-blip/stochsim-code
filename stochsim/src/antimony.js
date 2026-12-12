// Writes the model as Antimony with explicit mass-action rate laws.
export function toAntimony(m) {
  const nm = i => (m.boundary[i] ? '$' : '') + m.species[i];
  const term = ([i, n]) => (n > 1 ? `${n} ` : '') + nm(i);
  const sp = i => m.species[i];
  const law = r => [r.k, `${r.k}*${sp(r.s1)}`, `${r.k}*${sp(r.s1)}*${sp(r.s2)}`,
                    `${r.k}*${sp(r.s1)}*(${sp(r.s1)}-1)/2`][r.kind];
  const lines = ['model stochsim()'];
  for (const r of m.rx) {
    const eq = [r.L.map(term).join(' + '), '->', r.R.map(term).join(' + ')].filter(Boolean).join(' ');
    lines.push(`  ${r.name}: ${eq}; ${law(r)}`);
  }
  m.species.forEach((s, i) => lines.push(`  ${s} = ${m.x0[i]}`));
  for (const [k, v] of Object.entries(m.params)) lines.push(`  ${k} = ${v}`);
  lines.push('end');
  return lines.join('\n') + '\n';
}
