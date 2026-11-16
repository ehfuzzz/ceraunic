// The plain logistic model the forecast methods share: F-1.0 (src/forecast.js) and G-1.0 (src/forecast-world.js).
// Moved here from src/forecast.js unchanged, so the live build (which leaves src/forecast.js out) can carry G-1.0.

const logit = (p) => {
  const c = Math.max(1e-3, Math.min(1 - 1e-3, p));
  return Math.log(c / (1 - c));
};
const sigmoid = (t) => 1 / (1 + Math.exp(-Math.max(-30, Math.min(30, t))));

// The model's input row. The same four numbers, in the same order, at fitting and at pricing.
export const featureRow = (stat, line, cov, pastChance, leadDays) => [stat - line, cov, logit(pastChance), leadDays];

// model: { mu, sd, b } with b[0] the intercept.
export function predict(model, x) {
  let t = model.b[0];
  for (let i = 0; i < x.length; i++) t += model.b[i + 1] * ((x[i] - model.mu[i]) / model.sd[i]);
  return sigmoid(t);
}

// Solves A x = g for a small symmetric matrix (Gauss-Jordan, partial pivoting). A tiny ridge keeps a flat direction
// from blowing up, which gives close to the least-norm step when two features are exactly collinear.
function solve(A, g) {
  const n = g.length;
  const M = A.map((row, i) => [...row.map((v, j) => (i === j ? v + 1e-10 : v)), g[i]]);
  for (let c = 0; c < n; c++) {
    let best = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[best][c])) best = r;
    [M[c], M[best]] = [M[best], M[c]];
    const pivot = M[c][c];
    if (Math.abs(pivot) < 1e-300) continue;
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const f = M[r][c] / pivot;
      if (f === 0) continue;
      for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
    }
  }
  return M.map((row, i) => (Math.abs(row[i]) < 1e-300 ? 0 : row[n] / row[i]));
}

// Plain logistic regression by Newton steps, no penalty (mirrors a13_lib.fit_logit). Features are standardised on
// these rows; a feature that is constant on them is dropped (weight 0).
//   X: flat row-major array, `width` numbers per row. y: 0 or 1 per row.
// -> { mu, sd, b, n, rate }
export function fitLogit(X, y, width, iters = 60) {
  const n = y.length;
  const mu = new Array(width).fill(0);
  const sd = new Array(width).fill(0);
  for (let i = 0; i < n; i++) for (let j = 0; j < width; j++) mu[j] += X[i * width + j];
  for (let j = 0; j < width; j++) mu[j] /= n;
  for (let i = 0; i < n; i++) for (let j = 0; j < width; j++) sd[j] += (X[i * width + j] - mu[j]) ** 2;
  const keep = [];
  for (let j = 0; j < width; j++) {
    sd[j] = Math.sqrt(sd[j] / n);
    if (sd[j] > 1e-9) keep.push(j);
    else sd[j] = 1;
  }
  let rate = 0;
  for (let i = 0; i < n; i++) rate += y[i];
  rate /= n;
  const m = keep.length + 1;
  const b = new Array(m).fill(0);
  b[0] = Math.log(Math.max(rate, 1e-6) / Math.max(1 - rate, 1e-6));
  const z = new Float64Array(m);
  z[0] = 1;
  for (let it = 0; it < iters; it++) {
    const H = Array.from({ length: m }, () => new Array(m).fill(0));
    const g = new Array(m).fill(0);
    for (let i = 0; i < n; i++) {
      let t = b[0];
      for (let a = 1; a < m; a++) {
        const j = keep[a - 1];
        z[a] = (X[i * width + j] - mu[j]) / sd[j];
        t += b[a] * z[a];
      }
      const p = sigmoid(t);
      const w = p * (1 - p) + 1e-12;
      const e = y[i] - p;
      for (let a = 0; a < m; a++) {
        g[a] += z[a] * e;
        const wa = w * z[a];
        for (let c = a; c < m; c++) H[a][c] += wa * z[c];
      }
    }
    for (let a = 0; a < m; a++) {
      g[a] /= n;
      for (let c = a; c < m; c++) {
        H[a][c] /= n;
        H[c][a] = H[a][c];
      }
    }
    const step = solve(H, g);
    let biggest = 0;
    for (let a = 0; a < m; a++) {
      b[a] += step[a];
      biggest = Math.max(biggest, Math.abs(step[a]));
    }
    if (biggest < 1e-9) break;
  }
  const full = new Array(width + 1).fill(0);
  full[0] = b[0];
  keep.forEach((j, a) => { full[j + 1] = b[a + 1]; });
  return { mu, sd, b: full, n, rate };
}
