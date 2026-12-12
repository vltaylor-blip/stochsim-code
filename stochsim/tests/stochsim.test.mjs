import test from 'node:test';
import assert from 'node:assert/strict';
import { parseModel, ModelError } from '../src/parser.js';
import { simulate, propensity } from '../src/gillespie.js';
import { toGrid, runEnsemble } from '../src/ensemble.js';
import { singleCSV } from '../src/csv.js';
import { toAntimony } from '../src/antimony.js';
import { rng } from '../src/rng.js';
import { examples } from '../src/examples.js';
import { v1, v3 } from '../src/validation.js';

const lineOf = text => { try { parseModel(text); } catch (e) { assert.ok(e instanceof ModelError); return e; } assert.fail('should throw'); };

test('parser accepts the example', () => {
  const m = parseModel(examples.example);
  assert.deepEqual(m.species, ['A', 'B', 'C', 'D', 'X']);
  assert.equal(m.rx.length, 6);
  assert.deepEqual(m.rx.map(r => r.name), ['J1', 'J2', 'J3', 'J4', 'J5', 'J6']);
});
test('parser rejects broken inputs with line numbers', () => {
  assert.equal(lineOf('A = 1\nB = 1\nA + B + C -> D; k').line, 3);
  assert.equal(lineOf('A = 1\n\nA -> B k').line, 3);
  assert.equal(lineOf('A = 1\nB = 0\nA -> B; k1\nk1 = x').line, 4);
});
test('missing symbol is named', () => {
  const e = lineOf('A -> B; k3\nA = 1\nB = 0');
  assert.equal(e.line, 1); assert.match(e.message, /k3/);
  assert.match(lineOf('A -> B; k\nk = 1\nA = 1').message, /"B"/);
});
test('propensities: 2A with A = 0, 1, 3 and others', () => {
  const m = parseModel('2 A -> D; k\nA = 0\nD = 0\nk = 2');
  const r = m.rx[0];
  assert.ok(propensity(r, [0, 0]) === 0);
  assert.equal(propensity(r, [1, 0]), 0);
  assert.equal(propensity(r, [3, 0]), 2 * 3 * 2 / 2);
  const b = parseModel(examples.v2).rx;
  assert.ok(Math.abs(propensity(b[0], [5, 4, 0]) - 0.2) < 1e-12);
  assert.equal(propensity(b[2], [0, 0, 0]), 1);
});
test('stoichiometry and boundary species', () => {
  const m = parseModel(examples.example);
  assert.deepEqual(m.rx[2].change, [[0, -2], [3, 1]]);
  const t = simulate(m, 20, rng(1));
  assert.ok(t.states.every(s => s[4] === 10));
  assert.ok(t.times.length > 1);
});
test('zero-propensity model stops cleanly', () => {
  const t = simulate(parseModel('A -> B; k\nA = 0\nB = 0\nk = 1'), 100, rng(1));
  assert.equal(t.times.length, 1);
});
test('grid sampler: last firing at or before grid time', () => {
  const g = toGrid({ times: [0, 1, 2.5], states: [[0], [1], [2]] }, 1, 3);
  assert.deepEqual(Array.from(g[0]), [0, 1, 1, 2]);
});
test('CSV header and row count', () => {
  const m = parseModel(examples.example), t = simulate(m, 10, rng(5)), lines = singleCSV(m, t).trim().split('\n');
  assert.equal(lines[0], 'time,A,B,C,D,X');
  assert.equal(lines.length, t.times.length + 1);
});
test('linear model: ensemble mean matches the ODE', () => {
  const m = parseModel('A -> ; k\nA = 1000\nk = 0.1');
  const e = runEnsemble(m, { n: 300, tMax: 10, dt: 1, rand: rng(7) });
  assert.ok(Math.abs(e.mean[0][10] - 1000 * Math.exp(-1)) < 5);
  assert.equal(e.mean[0][0], 1000); assert.equal(e.sd[0][0], 0);
});
test('seed reproducibility (V3)', () => assert.ok(v3(rng).pass));
test('V1: variance close to mean', () => {
  const r = v1(rng(1)); assert.ok(r.pass, `ratio ${r.ratio}, mean ${r.mean}`);
});
test('Antimony export writes explicit mass-action laws', () => {
  const a = toAntimony(parseModel(examples.example));
  assert.match(a, /J3: 2 A -> D; k3\*A\*\(A-1\)\/2/);
  assert.match(a, /\$X -> A; k6\*X/);
  assert.match(a, /J4: -> A; k4\n/);
  assert.match(a, /J5: D -> ; k5\*D|J5: D ->; k5\*D/);
});
