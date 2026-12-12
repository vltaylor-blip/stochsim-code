import { parseModel, ModelError } from './parser.js';
import { toAntimony } from './antimony.js';
import { singleCSV, ensembleCSV } from './csv.js';
import { examples } from './examples.js';

const $ = id => document.getElementById(id);
const COL = ['#1f77b4', '#d62728', '#2ca02c', '#ff7f0e', '#9467bd', '#8c564b', '#e377c2', '#17becf'];
let model = null, worker = null, single = null, ens = null;

// ---- tabs
const TABS = [['model', 'Model'], ['single', 'Single run'], ['ensemble', 'Ensemble'], ['export', 'Export'], ['validation', 'Validation'], ['help', 'Help']];
$('tabs').innerHTML = TABS.map(([id, n]) => `<button data-t="${id}" class="${id === 'model' ? 'on' : ''}">${n}</button>`).join('');
$('tabs').onclick = e => {
  const t = e.target.dataset.t; if (!t) return;
  document.querySelectorAll('section').forEach(s => s.classList.toggle('on', s.id === t));
  document.querySelectorAll('nav button').forEach(b => b.classList.toggle('on', b.dataset.t === t));
};

// ---- model tab
$('src').value = examples.example;
$('examples').onchange = e => { if (e.target.value) $('src').value = examples[e.target.value]; };
$('file').onchange = async e => { if (e.target.files[0]) $('src').value = await e.target.files[0].text(); };
function getModel() {
  try { model = parseModel($('src').value); $('err').textContent = ''; return model; }
  catch (e) { if (!(e instanceof ModelError)) throw e; $('err').textContent = e.message; model = null; return null; }
}
$('check').onclick = () => {
  const m = getModel(); if (!m) { $('summary').innerHTML = ''; return; }
  const rows = m.rx.map(r => `<tr><td>${r.name}</td><td>${r.L.map(([i, n]) => (n > 1 ? n + ' ' : '') + m.species[i]).join(' + ')} → ${r.R.map(([i, n]) => (n > 1 ? n + ' ' : '') + m.species[i]).join(' + ')}</td><td>${r.k} = ${r.c}</td></tr>`).join('');
  $('summary').innerHTML = `<p class="pass">Model is valid.</p><p>Species: ${m.species.map((s, i) => `${s} (start ${m.x0[i]}${m.boundary[i] ? ', fixed' : ''})`).join(', ')}</p>
    <table><tr><th>Reaction</th><th>Equation</th><th>Rate constant</th></tr>${rows}</table>`;
  for (const id of ['checks1', 'checks2'])
    $(id).innerHTML = m.species.map((s, i) => `<label><input type="checkbox" data-i="${i}" checked> ${s}</label>`).join('');
};
const picks = id => [...$(id).querySelectorAll('input:checked')].map(c => +c.dataset.i);
const ensureChecks = () => { if (!$('checks1').innerHTML) $('check').onclick(); };

// ---- worker plumbing
function run(msg) {
  $('bar').hidden = false; $('bar').value = 0;
  return new Promise((res, rej) => {
    if (worker) worker.terminate();
    worker = new Worker('src/worker.js', { type: 'module' });
    worker.onmessage = ({ data: d }) => {
      if (d.type === 'progress') { $('bar').value = d.p; return; }
      $('bar').hidden = true; d.type === 'error' ? rej(new Error(d.message)) : res(d.result);
    };
    worker.onerror = e => { $('bar').hidden = true; rej(new Error(e.message)); };
    worker.postMessage(msg);
  });
}
$('cancel').onclick = () => { if (worker) worker.terminate(); $('bar').hidden = true; };
const seedOf = id => {
  const v = $(id).value.trim(), s = v === '' ? Math.floor(Math.random() * 2 ** 32) : +v;
  $(id + 'Used').textContent = 'Seed used: ' + s; return s;
};
const download = (name, text) => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' })); a.download = name; a.click();
};
const fail = e => alert(e.message);

// ---- single run
function plot1() {
  const traces = picks('checks1').map(i => ({ x: single.tr.times, y: single.tr.states.map(s => s[i]),
    mode: 'lines', line: { shape: 'hv', color: COL[i % 8] }, name: single.m.species[i] }));
  Plotly.newPlot('plot1', traces, { xaxis: { title: 'time' }, yaxis: { title: 'molecules' } });
}
$('run1').onclick = async () => {
  const m = getModel(); if (!m) return; ensureChecks();
  try { single = { m, tr: await run({ cmd: 'single', model: m, tMax: +$('tmax1').value, seed: seedOf('seed1') }) }; plot1(); } catch (e) { fail(e); }
};
$('checks1').onchange = () => single && plot1();
$('csv1').onclick = () => single ? download('run.csv', singleCSV(single.m, single.tr)) : alert('Run once first.');

// ---- ensemble
function plot2() {
  const { m, e } = ens, traces = [];
  for (const i of picks('checks2')) {
    const c = COL[i % 8];
    if (e.runs.length) e.runs.forEach(r => traces.push({ x: e.t, y: r[i], mode: 'lines', line: { shape: 'hv', color: c, width: 0.5 }, opacity: 0.3, showlegend: false, hoverinfo: 'skip' }));
    traces.push({ x: e.t, y: e.mean[i].map((v, j) => v - e.sd[i][j]), mode: 'lines', line: { shape: 'hv', width: 0 }, showlegend: false, hoverinfo: 'skip' });
    traces.push({ x: e.t, y: e.mean[i].map((v, j) => v + e.sd[i][j]), mode: 'lines', line: { shape: 'hv', width: 0 }, fill: 'tonexty', fillcolor: c + '33', showlegend: false, hoverinfo: 'skip' });
    traces.push({ x: e.t, y: e.mean[i], mode: 'lines', line: { shape: 'hv', color: c }, name: m.species[i] + ' mean ± SD' });
  }
  Plotly.newPlot('plot2', traces, { xaxis: { title: 'time' }, yaxis: { title: 'molecules' } });
}
$('run2').onclick = async () => {
  const m = getModel(); if (!m) return; ensureChecks();
  try {
    const e = await run({ cmd: 'ensemble', model: m, n: +$('n2').value, tMax: +$('tmax2').value, dt: +$('dt2').value,
      seed: seedOf('seed2'), keep: $('overlay').checked ? 20 : 0 });
    ens = { m, e }; plot2();
  } catch (err) { fail(err); }
};
$('checks2').onchange = () => ens && plot2();
$('csv2').onclick = () => ens ? download('ensemble.csv', ensembleCSV(ens.m, ens.e)) : alert('Run an ensemble first.');

// ---- export
$('exp').onclick = () => { const m = getModel(); if (m) $('ant').value = toAntimony(m); };
$('copy').onclick = () => navigator.clipboard.writeText($('ant').value);
$('dl').onclick = () => download('model.ant', $('ant').value);

// ---- validation
const verdict = (ok, text) => `<p class="${ok ? 'pass' : 'fail'}">${ok ? 'PASS' : 'FAIL'}</p><p>${text}</p>`;
const lnFact = k => { let s = 0; for (let i = 2; i <= k; i++) s += Math.log(i); return s; };
$('v1').onclick = async () => {
  try {
    const r = await run({ cmd: 'V1' }), lo = Math.min(...r.finals), hi = Math.max(...r.finals), ks = [];
    for (let k = lo; k <= hi; k++) ks.push(k);
    $('vout').innerHTML = verdict(r.pass, `Mean of final A = ${r.mean.toFixed(2)} (expected ${r.expected}); variance = ${r.variance.toFixed(2)}; variance/mean = ${r.ratio.toFixed(3)} (Poisson: 1; allowed ±0.10, sampling noise ≈ 0.045).`);
    Plotly.newPlot('vplot', [{ x: r.finals, type: 'histogram', histnorm: 'probability', xbins: { size: 1 }, name: 'StochSim' },
      { x: ks, y: ks.map(k => Math.exp(-20 + k * Math.log(20) - lnFact(k))), mode: 'lines', name: 'Poisson(20)' }], { xaxis: { title: 'final A' } });
    $('vplot2').innerHTML = '';
  } catch (e) { fail(e); }
};
$('v2').onclick = async () => {
  try {
    const resp = await fetch('reference/v2_tellurium.csv');
    if (!resp.ok) throw new Error('reference/v2_tellurium.csv is missing. Run tools/make_v2_reference.py once (see README).');
    const r = await run({ cmd: 'V2', ref: await resp.text() });
    $('vout').innerHTML = verdict(r.pass, `${(100 * r.frac).toFixed(1)}% of mean comparisons lie within 2 standard errors; average z = ${r.meanZ.toFixed(2)}.`);
    const t = [];
    r.e.species.forEach((s, i) => {
      t.push({ x: r.e.t, y: r.e.mean[i], mode: 'lines', line: { color: COL[i] }, name: s + ' StochSim' });
      t.push({ x: r.e.t, y: r.ref[s], mode: 'markers', marker: { color: COL[i] }, name: s + ' Tellurium' });
    });
    Plotly.newPlot('vplot', t, { xaxis: { title: 'time' }, yaxis: { title: 'mean molecules' } });
    Plotly.newPlot('vplot2', [{ y: r.z, mode: 'markers', name: 'z' }], { yaxis: { title: '(difference) / standard error' }, shapes: [-2, 2].map(y => ({ type: 'line', xref: 'paper', x0: 0, x1: 1, y0: y, y1: y, line: { dash: 'dot' } })) });
  } catch (e) { fail(e); }
};
$('v3').onclick = async () => {
  try {
    const r = await run({ cmd: 'V3' });
    $('vout').innerHTML = verdict(r.pass, `Same seed gives identical CSV: ${r.same}. Different seeds give different CSV: ${r.diff}.`);
    $('vplot').innerHTML = ''; $('vplot2').innerHTML = '';
  } catch (e) { fail(e); }
};
