import { rng } from './rng.js';
import { simulate } from './gillespie.js';
import { runEnsemble } from './ensemble.js';
import { v1, v2, v3 } from './validation.js';

self.onmessage = ({ data: d }) => {
  try {
    let result;
    if (d.cmd === 'single') result = simulate(d.model, d.tMax, rng(d.seed));
    else if (d.cmd === 'ensemble') {
      let last = 0;
      result = runEnsemble(d.model, { n: d.n, tMax: d.tMax, dt: d.dt, rand: rng(d.seed), keep: d.keep,
        onProgress: p => { if (p - last >= 0.01 || p === 1) { last = p; self.postMessage({ type: 'progress', p }); } } });
    } else if (d.cmd === 'V1') result = v1(rng(1));
    else if (d.cmd === 'V2') result = v2(d.ref, rng(2));
    else if (d.cmd === 'V3') result = v3(rng);
    self.postMessage({ type: 'done', result });
  } catch (e) { self.postMessage({ type: 'error', message: e.message }); }
};
