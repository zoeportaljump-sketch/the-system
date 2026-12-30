/* Gear, only the rules: eight parts, what can be drawn on them, sets, the score, and the ladder of the 1 against 1. No screen and no save in here, so everything can be tested alone.
   An item is { p: part, s: set, a: [[affix, points], ...] }. The first of a is the main one. Every random roll comes in from outside (rnd), as in engine.js. */
const Gear = (() => {
  const PARTS = ['hat', 'top', 'leg', 'shoe', 'lh', 'rh', 'le', 're']; // the first four can carry the chance of a tip, the last four how right it is
  // per: what one point gives, in per cent. most: where it ends, all parts and sets together. w: how much a point counts in the score
  const AFFIX = {
    tip: { per: 1, most: 80, w: 30 }, right: { per: .5, most: 40, w: 30 },
    win: { per: .5, most: 20, w: 20 }, loss: { per: .5, most: 20, w: 20 }, room: { per: 2, most: 100, w: 20 },
    zap: { per: 1, most: 40, w: 15 }, glm: { per: 1, most: 40, w: 15 }, brd: { per: 1, most: 40, w: 10 }, hom: { per: 1, most: 40, w: 10 }, aur: { per: 1, most: 40, w: 10 },
    long: { per: .8, most: 24, w: 15 }, short: { per: .8, most: 24, w: 15 }, idx: { per: 1, most: 40, w: 10 }, opt: { per: 1, most: 40, w: 10 }, lever: { per: 1, most: 40, w: 10 }, fund: { per: 3, most: 100, w: 10 }, walk: { per: 3, most: 60, w: 5 }, rent: { per: 2, most: 100, w: 10 }, tax: { per: 1, most: 40, w: 10 } };
  const OLD = { wage: 'brd', luck: 'zap', meal: 'glm', fee: 'hom', rest: 'aur' }; // the first test had these. Items from then get the new ones
  // Twelve for every part: the tip or how right it is, eight that every part can have, and three of its own
  const COMMON = ['win', 'loss', 'long', 'short', 'zap', 'glm', 'rent', 'tax'], OWN = { hat: ['idx', 'opt', 'room'], top: ['fund', 'aur', 'room'], leg: ['lever', 'brd', 'room'], shoe: ['walk', 'brd', 'hom'], lh: ['brd', 'aur', 'room'], rh: ['idx', 'fund', 'hom'], le: ['lever', 'opt', 'brd'], re: ['fund', 'lever', 'aur'] };
  const pool = p => [PARTS.indexOf(p) < 4 ? 'tip' : 'right', ...COMMON, ...OWN[p]];
  // An item from an older version: names that are gone, or that this part can no longer have, become something it can
  function mend(it) {
    if (!it || !PARTS.includes(it.p) || !Array.isArray(it.a) || it.a.some(x => !Array.isArray(x))) return it; const all = pool(it.p);
    it.a.forEach((x, i) => { if (!all.includes(x[0])) x[0] = OLD[x[0]] || x[0]; if (!all.includes(x[0]) && (Object.hasOwn(AFFIX, x[0]))) x[0] = [...OWN[it.p], ...all].find(k => !it.a.some((y, j) => j !== i && y[0] === k)); }); return it;
  }
  // like: the affix this set asks for. pvp: works against real players, the others when you play alone. Two pieces give half, four give all
  const SETS = {
    gambler: { pvp: true, like: 'short' }, owl: { pvp: true, like: 'zap' }, croc: { pvp: true, like: 'glm' },
    seer: { like: 'aur', plus: { tip: 10 } }, landlord: { like: 'rent', plus: { rent: 20 } }, iron: { like: 'tax' } };
  // White, blue, purple, gold, red in per cent, for chapter 1 to 9: the shop odds of TFT for level 3 to 11 (sets 17 and 18), as the owner asked
  const ODDS = [[75, 25, 0, 0, 0], [55, 30, 15, 0, 0], [45, 33, 20, 2, 0], [30, 40, 25, 5, 0], [19, 30, 40, 10, 1], [15, 20, 32, 30, 3], [10, 17, 25, 33, 15], [5, 10, 20, 40, 25], [1, 2, 12, 50, 35]], SUBS = [2, 3, 4], SHARE = { 2: 1 / 120, 3: 1 / 48, 4: 1 / 20 }; // SHARE: the price as a part of one day of income. Half a day buys the ten of the best that the shop has in a day
  const FULL = 8000; // the score of all eight parts together that brings a set to its full strength. Half the score, half the effect
  const PVP = .35; // against a real player gear counts only this much, so that skill can beat it
  const tier = v => v > 8 ? 4 : v > 6 ? 3 : v > 4 ? 2 : v > 2 ? 1 : 0; // white, blue, purple, gold, blood red

  const odds = ch => ODDS[Math.max(1, Math.min(9, ch || 1)) - 1];
// How good one affix comes out, 1 to 10: first the colour, then any tenth of a per cent inside it. Points times per is always a whole number of tenths
  function points(rnd, ch, k) {
    const o = odds(ch), per = AFFIX[k].per; let r = rnd() * 100, i = 0; while (i < 4 && r >= o[i]) r -= o[i++]; while (!o[i]) i--;
    const lo = i ? Math.round(20 * i * per) + 1 : Math.round(10 * per), hi = Math.round(20 * (i + 1) * per); return Math.round((lo + Math.floor(rnd() * (hi - lo + 1))) / per * 1e3) / 1e4;
  }
  const eff = (k, v) => Math.round(v * AFFIX[k].per * 10) / 10; // what the points of an affix give, in per cent
  const SIDE = ['tax', 'rent', 'brd', 'hom', 'aur', 'walk'];
  function pick(rnd, l, set) { const side = k => SIDE.includes(k) && SETS[set].like !== k, n = l.filter(side).length, m = l.length - n, w = l.map(k => !m || !n ? 1 : side(k) ? m / n / 9 : 1); let x = rnd() * w.reduce((a, b) => a + b, 0), i = 0; while (i < l.length - 1 && x >= w[i]) x -= w[i++]; return l[i]; }
  // The main one can be anything of the part. The others are all different, but one of them may be the same as the main one
  // shut: only the main one is open. m then says how many subs the item will have, and open() draws them one by one
  function draw(rnd, p, set, subs, ch, shut) {
    if (!PARTS.includes(p) || !SETS[set] || !SUBS.includes(subs)) return null; const k = pick(rnd, pool(p), set), it = { p, s: set, a: [[k, points(rnd, ch, k)]], m: subs };
    if (!shut) while (it.m) open(rnd, it, ch); return it;
  }
  function open(rnd, it, ch) { const no = it.a.slice(1).map(x => x[0]), k = pick(rnd, pool(it.p).filter(k => !no.includes(k)), it.s); it.a.push([k, points(rnd, ch, k)]); if (it.a.length > it.m) delete it.m; return it; }
  // One affix again, as in a new draw. The others stay, and the same one never comes twice among the subs
  const taken = (it, i) => i ? it.a.filter((_, j) => j && j !== i).map(x => x[0]) : [];
  function again(rnd, it, i, ch) { const no = taken(it, i), k = pick(rnd, pool(it.p).filter(k => !no.includes(k)), it.s); return [k, points(rnd, ch, k)]; }
  const count = (it, want) => want.filter(k => it.a.some(x => x[0] === k)).length, has = (it, want, need = want.length) => want.length > 0 && count(it, want) >= Math.max(1, Math.min(need, want.length)); // the same affix twice on one item counts once
  const weight = (k, set) => Math.max(AFFIX[k].w, SETS[set].like === k ? 20 : 0);
  const score = it => it ? Math.round(it.a.reduce((n, [k, v]) => n + weight(k, it.s) * v, 0)) : 0, best = it => Math.max(...it.a.map(x => x[1]));
  // From a save: anything that could not have been drawn is thrown away
  function ok(it, p) {
    if (!it || typeof it !== 'object' || !PARTS.includes(it.p) || (p && it.p !== p) || !Object.hasOwn(SETS, it.s) || !Array.isArray(it.a) || !(it.m === undefined ? SUBS.includes(it.a.length - 1) : SUBS.includes(it.m) && it.a.length >= 1 && it.a.length <= it.m)) return false;
    const all = pool(it.p), subs = it.a.slice(1).map(x => x && x[0]);
    return new Set(subs).size === subs.length && it.a.every(x => Array.isArray(x) && x.length === 2 && all.includes(x[0]) && typeof x[1] === 'number' && x[1] >= 1 && x[1] <= 10 && Math.abs(x[1] * AFFIX[x[0]].per * 10 - Math.round(x[1] * AFFIX[x[0]].per * 10)) < .01);
  }
  // Everything that is worn: what each affix adds up to in per cent, never over its end, and how much of each set works (0, .5 or 1)
  function total(worn) {
    const on = PARTS.map(p => worn && worn[p]).filter(Boolean), out = {}, n = {}, sets = {};
    for (const it of on) { n[it.s] = (n[it.s] || 0) + 1; for (const [k, v] of it.a) out[k] = (out[k] || 0) + eff(k, v); }
    const sum = on.reduce((x, it) => x + score(it), 0), force = Math.min(1, sum / FULL), power = {}; // sets: how many pieces, 0, .5 or 1. power: that times the score, so good affixes count for every set, also in a battle
    for (const s of Object.keys(SETS)) { sets[s] = n[s] >= 4 ? 1 : n[s] >= 2 ? .5 : 0; power[s] = sets[s] * force; for (const [k, v] of Object.entries(SETS[s].plus || {})) if (sets[s]) out[k] = (out[k] || 0) + v * power[s]; }
    for (const k of Object.keys(AFFIX)) out[k] = Math.min(AFFIX[k].most, Math.round((out[k] || 0) * 100) / 100);
    return { is: out, sets, power, force, score: sum };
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
  return { PARTS, AFFIX, SETS, FULL, ODDS, SUBS, SHARE, PVP, HARD, pool, tier, draw, open, again, taken, odds, mend, eff, count, has, score, best, ok, total, versus, price, climb };
})();
if (typeof module !== 'undefined') module.exports = Gear;
