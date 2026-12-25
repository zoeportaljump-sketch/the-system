/* Options on the funds of real players: Black-Scholes with a cost of carry. Time is counted in rounds of the owner. account/options.sql does the same sum, and that one decides. */
const Options = (() => {
  const N = x => { const t = 1 / (1 + .3275911 * Math.abs(x) / Math.SQRT2), q = ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - .284496736) * t + .254829592) * t * Math.exp(-x * x / 2) / 2; return x >= 0 ? 1 - q : q; };
  // every step of the sum, so the page can show it. S, K and the result in the same money; b: the trend, sd: the swing, both for one round
  function sum(put, S, K, sd, b, T) {
    const F = S * Math.exp(b * T), v = sd * Math.sqrt(T); if (!(T > 0) || !(v > 0)) return { F: S, v: 0, d1: 0, d2: 0, n1: 0, n2: 0, p: Math.max(0, put ? K - S : S - K), delta: 0 };
    const d1 = (Math.log(F / K) + v * v / 2) / v, d2 = d1 - v, n1 = N(put ? -d1 : d1), n2 = N(put ? -d2 : d2); return { F, v, d1, d2, n1, n2, p: Math.max(0, put ? K * n2 - F * n1 : F * n1 - K * n2), delta: (put ? -1 : 1) * n1 };
  }
  // the chance to end above x (below it for a put)
  const chance = (put, S, x, sd, b, T) => { const v = sd * Math.sqrt(T), d = (Math.log(S * Math.exp(b * T) / x) - v * v / 2) / v; return N(put ? -d : d); };
  const trend = (put, b) => put ? Math.min(0, b) : Math.max(0, b);
  const step = (S, sd, T) => { const raw = S * sd * Math.sqrt(T) * .7, p = 10 ** Math.floor(Math.log10(raw)); return Math.max(10, [1, 2, 2.5, 5, 10].map(x => x * p).find(x => x >= raw * .75)); };
  // round prices near the price of now: from a little in the money to far out
  function strikes(put, S, sd, T, from, to) { const g = step(S, sd, T), at = Math.round(S / g), out = []; for (let i = from; i <= to; i++) { const k = Math.round((at + (put ? -i : i)) * g); if (k > 0) out.push(k); } return out; }
  return { N, sum, chance, trend, strikes };
})();
if (typeof module !== 'undefined') module.exports = Options;
