/* Gear, only the rules: eight parts, what can be drawn on them, sets, the score, and the ladder of the 1 against 1. No screen and no save in here, so everything can be tested alone.
   An item is { p: part, s: set, a: [[affix, points], ...] }. The first of a is the main one. Every random roll comes in from outside (rnd), as in engine.js. */
const Gear = (() => {
  const PARTS = ['hat', 'top', 'leg', 'shoe', 'lh', 'rh', 'le', 're']; // the first four can carry the chance of a tip, the last four how right it is
  // per: what one point gives, in per cent. most: where it ends, all parts and sets together. w: how much a point counts in the score
  const AFFIX = {
    tip: { per: 1, most: 80, w: 30 }, right: { per: .5, most: 40, w: 30 },
    win: { per: .5, most: 20, w: 20 }, loss: { per: .5, most: 20, w: 20 }, room: { per: 2, most: 100, w: 20 },
    zap: { per: 1, most: 40, w: 15 }, glm: { per: 1, most: 40, w: 15 }, brd: { per: 1, most: 40, w: 10 }, hom: { per: 1, most: 40, w: 10 }, aur: { per: 1, most: 40, w: 10 },
    short: { per: 1, most: 40, w: 10 }, rent: { per: 2, most: 100, w: 10 }, tax: { per: 1, most: 40, w: 10 } };
  const OLD = { wage: 'brd', luck: 'zap', meal: 'glm', fee: 'hom', rest: 'aur' }; // the first test had these. Items from then get the new ones
  const COMMON = Object.keys(AFFIX).slice(2), pool = p => [PARTS.indexOf(p) < 4 ? 'tip' : 'right', ...COMMON]; // twelve for every part
  // like: the affix this set asks for. pvp: works against real players, the others when you play alone. Two pieces give half, four give all
  const SETS = {
    gambler: { pvp: true, like: 'short' }, owl: { pvp: true, like: 'zap' }, croc: { pvp: true, like: 'glm' },
    seer: { like: 'aur', plus: { tip: 10 } }, landlord: { like: 'rent', plus: { rent: 20 } }, iron: { like: 'tax' } };
  const ODDS = [[45, 1], [30, 3], [16, 5], [7.5, 7], [1.5, 9]], SUBS = [2, 3, 4], SHARE = { 2: 1 / 30, 3: 1 / 12, 4: 1 / 5 }; // SHARE: the price as a part of one day of income
  const PVP = .35; // against a real player gear counts only this much, so that skill can beat it
  const tier = v => v > 8 ? 4 : v > 6 ? 3 : v > 4 ? 2 : v > 2 ? 1 : 0; // white, blue, purple, gold, blood red

  function points(rnd) { let r = rnd() * 100; for (const [part, low] of ODDS) { if (r < part) return low + (rnd() < .5 ? 0 : 1); r -= part; } return 10; }
  const pick = (rnd, l) => l[Math.floor(rnd() * l.length)];
  // The main one can be anything of the part. The others are all different, but one of them may be the same as the main one
  function draw(rnd, p, set, subs) {
    if (!PARTS.includes(p) || !SETS[set] || !SUBS.includes(subs)) return null;
    const all = pool(p), a = [[pick(rnd, all), points(rnd)]], left = [...all];
    for (let i = 0; i < subs; i++) a.push([left.splice(Math.floor(rnd() * left.length), 1)[0], points(rnd)]);
    return { p, s: set, a };
  }
  // One affix again, as in a new draw. The others stay, and the same one never comes twice among the subs
  function again(rnd, it, i) { const no = i ? it.a.filter((_, j) => j && j !== i).map(x => x[0]) : []; return [pick(rnd, pool(it.p).filter(k => !no.includes(k))), points(rnd)]; }
  const has = (it, want) => want.length > 0 && want.every(k => it.a.some(x => x[0] === k));
  // How many items it takes on average until one has all k wanted affixes, with n subs
  const comb = (a, b) => { if (b < 0 || b > a) return 0; let c = 1; for (let i = 0; i < b; i++) c = c * (a - i) / (i + 1); return c; }, tries = (k, n) => k < 1 || k > n + 1 ? Infinity : 1 / ((comb(12 - k, n - k) + k * comb(12 - k, n - k + 1) / 12) / comb(12, n));
  const weight = (k, set) => Math.max(AFFIX[k].w, SETS[set].like === k ? 20 : 0);
  const score = it => it ? it.a.reduce((n, [k, v]) => n + weight(k, it.s) * v, 0) : 0, best = it => Math.max(...it.a.map(x => x[1]));
  // From a save: anything that could not have been drawn is thrown away
  function ok(it, p) {
    if (!it || typeof it !== 'object' || !PARTS.includes(it.p) || (p && it.p !== p) || !Object.hasOwn(SETS, it.s) || !Array.isArray(it.a) || !SUBS.includes(it.a.length - 1)) return false;
    const all = pool(it.p), subs = it.a.slice(1).map(x => x && x[0]);
    return new Set(subs).size === subs.length && it.a.every(x => Array.isArray(x) && x.length === 2 && all.includes(x[0]) && Number.isInteger(x[1]) && x[1] >= 1 && x[1] <= 10);
  }
  // Everything that is worn: what each affix adds up to in per cent, never over its end, and how much of each set works (0, .5 or 1)
  function total(worn) {
    const on = PARTS.map(p => worn && worn[p]).filter(Boolean), out = {}, n = {}, sets = {};
    for (const it of on) { n[it.s] = (n[it.s] || 0) + 1; for (const [k, v] of it.a) out[k] = (out[k] || 0) + v * AFFIX[k].per; }
    for (const s of Object.keys(SETS)) { sets[s] = n[s] >= 4 ? 1 : n[s] >= 2 ? .5 : 0; for (const [k, v] of Object.entries(SETS[s].plus || {})) if (sets[s]) out[k] = (out[k] || 0) + v * sets[s]; }
    for (const k of Object.keys(AFFIX)) out[k] = Math.min(AFFIX[k].most, out[k] || 0);
    return { is: out, sets, score: on.reduce((x, it) => x + score(it), 0) };
  }
  const versus = t => Object.fromEntries(Object.entries(t.is).map(([k, v]) => [k, v * PVP]));
  // Two numbers that count, the rest zero, so a price is easy to read. least: what it costs at the very least, by chapter
  const neat = c => { const k = 10 ** Math.max(0, Math.floor(Math.log10(Math.max(1, c))) - 1); return Math.ceil(c / k) * k; };
  const price = (income, subs, least = 0) => neat(Math.max(least, income * SHARE[subs]));

  /* The ladder of the bank, 1 against 1. Up to HARD one round decides. From there it takes two more wins than losses to go up, and two more losses than wins to go down. */
  const HARD = 3;
  function climb(rank, lead, won, top) {
    const need = rank >= HARD ? 2 : 1, now = (rank >= HARD ? lead : 0) + (won ? 1 : -1);
    if (now >= need) return { rank: Math.min(top, rank + 1), lead: 0, move: rank < top ? 1 : 0 };
    if (now <= -need) return { rank: Math.max(0, rank - 1), lead: 0, move: rank ? -1 : 0 };
    return { rank, lead: now, move: 0 };
  }
  return { PARTS, AFFIX, SETS, ODDS, SUBS, SHARE, PVP, HARD, pool, tier, draw, again, has, tries, OLD, score, best, ok, total, versus, price, climb };
})();
if (typeof module !== 'undefined') module.exports = Gear;
