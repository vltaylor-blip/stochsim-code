export class ModelError extends Error {
  constructor(line, msg) { super(`Line ${line}: ${msg}`); this.line = line; this.detail = msg; }
}
const ID = '[A-Za-z_]\\w*', NUM = '[-+]?(?:\\d+\\.?\\d*|\\.\\d+)(?:[eE][-+]?\\d+)?';
const reAsg = new RegExp(`^(${ID})\\s*=\\s*(${NUM})$`);
const reRx = new RegExp(`^(?:(${ID})\\s*:\\s*)?(.*?)->(.*?);\\s*(${ID}|${NUM})$`);
const reTerm = new RegExp(`^(?:(\\d+)\\s*)?(\\$?)(${ID})$`);

function parseSide(s, ln, boundary) {
  const out = new Map();
  s = s.trim();
  if (!s) return out;
  for (const raw of s.split('+')) {
    const m = reTerm.exec(raw.trim());
    if (!m) throw new ModelError(ln, `cannot read "${raw.trim()}" as a species (use e.g. A or 2 A)`);
    const n = m[1] ? +m[1] : 1;
    if (n < 1) throw new ModelError(ln, 'stoichiometry must be a positive integer');
    if (m[2]) boundary.add(m[3]);
    out.set(m[3], (out.get(m[3]) || 0) + n);
  }
  return out;
}

// Returns a plain-data model (safe to send to a Web Worker). Throws ModelError with a line number.
export function parseModel(text) {
  const values = new Map(), valueLine = new Map(), boundary = new Set(), raw = [];
  text.split(/\r?\n/).forEach((line, i) => {
    const ln = i + 1, s = line.replace(/#.*/, '').trim();
    if (!s) return;
    let m = reAsg.exec(s);
    if (m) {
      if (values.has(m[1])) throw new ModelError(ln, `"${m[1]}" is given a value twice`);
      values.set(m[1], +m[2]); valueLine.set(m[1], ln); return;
    }
    m = reRx.exec(s);
    if (!m) throw new ModelError(ln, 'expected a reaction like "A + B -> C; k1" or a value like "A = 10"');
    const L = parseSide(m[2], ln, boundary), R = parseSide(m[3], ln, boundary);
    let total = 0; for (const n of L.values()) total += n;
    if (total > 2) throw new ModelError(ln, 'at most two reactant molecules are allowed');
    const name = m[1] || `J${raw.length + 1}`;
    if (raw.some(r => r.name === name)) throw new ModelError(ln, `reaction name "${name}" is used twice`);
    raw.push({ name, ln, L, R, k: m[4] });
  });
  if (!raw.length) throw new ModelError(1, 'the model has no reactions');

  const species = [], first = new Map();
  for (const r of raw) for (const side of [r.L, r.R]) for (const sp of side.keys())
    if (!first.has(sp)) { first.set(sp, r.ln); species.push(sp); }
  const idx = new Map(species.map((s, i) => [s, i]));
  for (const sp of species) {
    if (!values.has(sp)) throw new ModelError(first.get(sp), `missing initial amount for species "${sp}"`);
    const v = values.get(sp);
    if (!Number.isInteger(v) || v < 0) throw new ModelError(valueLine.get(sp), `initial amount of "${sp}" must be a whole number >= 0`);
  }
  const params = {};
  const rx = raw.map(r => {
    let c;
    if (new RegExp(`^${NUM}$`).test(r.k)) c = +r.k;
    else {
      if (idx.has(r.k)) throw new ModelError(r.ln, `"${r.k}" is a species, not a rate constant`);
      if (!values.has(r.k)) throw new ModelError(r.ln, `missing value for rate constant "${r.k}"`);
      c = params[r.k] = values.get(r.k);
    }
    if (c < 0) throw new ModelError(r.ln, 'rate constants must be >= 0');
    const L = [...r.L].map(([s, n]) => [idx.get(s), n]), R = [...r.R].map(([s, n]) => [idx.get(s), n]);
    const net = new Map();
    for (const [i, n] of L) net.set(i, (net.get(i) || 0) - n);
    for (const [i, n] of R) net.set(i, (net.get(i) || 0) + n);
    const change = [...net].filter(([i, d]) => d !== 0 && !boundary.has(species[i]));
    const reac = L.flatMap(([i, n]) => Array(n).fill(i));
    const kind = reac.length === 0 ? 0 : reac.length === 1 ? 1 : reac[0] === reac[1] ? 3 : 2;
    return { name: r.name, k: r.k, c, kind, s1: reac[0], s2: reac[1], change, L, R };
  });
  return { species, x0: species.map(s => values.get(s)), boundary: species.map(s => boundary.has(s)), rx, params };
}
