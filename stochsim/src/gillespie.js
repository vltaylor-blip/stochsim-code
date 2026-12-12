// Mass-action propensity. kind: 0 = none, 1 = A, 2 = A+B, 3 = 2A
export function propensity(r, x) {
  switch (r.kind) {
    case 0: return r.c;
    case 1: return r.c * x[r.s1];
    case 2: return r.c * x[r.s1] * x[r.s2];
    default: return r.c * x[r.s1] * (x[r.s1] - 1) / 2;
  }
}
// Direct method. rand() is called twice per firing: r1 for the waiting time, r2 for which reaction.
export function simulate(model, tMax, rand) {
  const rx = model.rx, x = model.x0.slice(), a = new Array(rx.length);
  const times = [0], states = [x.slice()];
  let t = 0;
  for (;;) {
    let a0 = 0;
    for (let j = 0; j < rx.length; j++) { a[j] = propensity(rx[j], x); a0 += a[j]; }
    if (a0 <= 0) break;                                // nothing can happen: stop
    const tau = -Math.log(1 - rand()) / a0;            // r1 (1-u avoids log(0))
    if (t + tau > tMax) break;
    t += tau;
    const target = rand() * a0;                        // r2
    let j = 0, cum = a[0];                             // pick reaction by cumulative sum; strict ">" so a
    while (cum <= target && j < rx.length - 1) cum += a[++j]; // zero-propensity reaction is never chosen
    for (const [i, d] of rx[j].change) x[i] += d;
    times.push(t); states.push(x.slice());
  }
  return { times, states };
}
