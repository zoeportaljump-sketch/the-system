/* Gear, only the rules: eight parts, what can be drawn on them, sets, the score, and the ladder of the 1 against 1. No screen and no save in here, so everything can be tested alone.
   An item is { p: part, s: set, a: [[affix, points], ...] }. The first of a is the main one. Every random roll comes in from outside (rnd), as in engine.js. */
const Gear = (() => {
  const PARTS = ['hat', 'top', 'leg', 'shoe', 'lh', 'rh', 'le', 're']; // the first four can carry the chance of a tip, the last four how right it is
  // per: what one point gives, in per cent. most: where it ends, all parts and sets together.
  const AFFIX = {
    tip: { per: 1, most: 80 }, right: { per: .5, most: 39.9 },
    win: { per: .5, most: 20 }, loss: { per: .5, most: 20 }, room: { per: 2, most: 100 },
    zap: { per: 1, most: 40 }, glm: { per: 1, most: 40 }, brd: { per: 1, most: 40 }, hom: { per: 1, most: 40 }, aur: { per: 1, most: 40 },
    long: { per: .8, most: 24 }, short: { per: .8, most: 24 }, idx: { per: 1, most: 40 }, opt: { per: 1, most: 40 }, lever: { per: 1, most: 40 }, fund: { per: 3, most: 100 }, walk: { per: 3, most: 60 }, rent: { per: 2, most: 100 }, tax: { per: 1, most: 40 } };
  const OLD = { wage: 'brd', luck: 'zap', meal: 'glm', fee: 'hom', rest: 'aur' }; // the first test had these. Items from then get the new ones
  // Two halves that share nothing: what is worn on the body is about buying, what is worn on hands and ears is about skill and safety. Shoes also have walk
  const BODY = ['tip', 'win', 'long', 'zap', 'brd', 'hom', 'idx', 'room', 'rent'], LIMB = ['right', 'loss', 'short', 'glm', 'aur', 'opt', 'fund', 'lever', 'tax'];
  const pool = p => PARTS.indexOf(p) > 3 ? LIMB : p === 'shoe' ? [...BODY, 'walk'] : BODY;
  // An item from an older version: names that are gone become the new ones. What a part can no longer get stays on the items that have it
  function mend(it) { if (it && Array.isArray(it.a)) for (const x of it.a) if (Array.isArray(x) && !Object.hasOwn(AFFIX, x[0])) x[0] = OLD[x[0]] || x[0]; return it; }
  // like: the affix this set asks for. pvp: works against real players, the others when you play alone. Two pieces give half, four give all
  const SETS = {
    gambler: { pvp: true, like: 'short' }, owl: { pvp: true, like: 'zap' }, croc: { pvp: true, like: 'glm' },
    seer: { like: 'aur', plus: { tip: 10 } }, landlord: { like: 'rent', plus: { rent: 20 } }, iron: { like: 'tax' } };
  // White, blue, purple, gold, red in per cent, for chapter 1 to 9. Set so that a usual player ends each chapter about as good as the owner wants
  const ODDS = [[52, 40, 8, 0, 0], [34, 47, 17, 2, 0], [4, 28, 46, 20, 2], [3, 26, 46, 22, 3], [1, 9, 39, 40, 11], [0, 0, 3, 27, 70], [0, 0, 2, 25, 73], [0, 0, 0, 16, 84], [0, 0, 0, 6, 94]], SUBS = [2, 3, 4], SHARE = { 2: 1 / 120, 3: 1 / 48, 4: 1 / 20 }; // SHARE: the price as a part of one day of income. Half a day buys ten of the best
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
  const PER = { tip: 5, right: 5, win: 10, loss: 10, lever: 10, brd: 10, hom: 10, aur: 10, walk: 20, rent: 20, tax: 20 };
  function pick(rnd, l, set) { const w = l.map(k => 1 / (SETS[set].like === k ? Math.min(7, PER[k] || 7) : PER[k] || 7)); let x = rnd() * w.reduce((a, b) => a + b, 0), i = 0; while (i < l.length - 1 && x >= w[i]) x -= w[i++]; return l[i]; }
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
  // How full the bars are, and nothing else: every affix counts the same, a perfect item has 1,000
  const score = it => it ? Math.round(it.a.reduce((n, [k, v]) => n + 20 * v, 0)) : 0, best = it => Math.max(...it.a.map(x => x[1]));
  // From a save: anything that could not have been drawn is thrown away
  function ok(it, p) {
    if (!it || typeof it !== 'object' || !PARTS.includes(it.p) || (p && it.p !== p) || !Object.hasOwn(SETS, it.s) || !Array.isArray(it.a) || !(it.m === undefined ? SUBS.includes(it.a.length - 1) : SUBS.includes(it.m) && it.a.length >= 1 && it.a.length <= it.m)) return false;
    const subs = it.a.slice(1).map(x => x && x[0]);
    return new Set(subs).size === subs.length && it.a.every(x => Array.isArray(x) && x.length === 2 && Object.hasOwn(AFFIX, x[0]) && typeof x[1] === 'number' && x[1] >= 1 && x[1] <= 10 && Math.abs(x[1] * AFFIX[x[0]].per * 10 - Math.round(x[1] * AFFIX[x[0]].per * 10)) < .01);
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
  /* What somebody wears as one short line, so that others can see it. Every item: one letter for the set and how many affixes, two for each affix. An empty part is a 0.
     New affixes and sets go at the end of their lists, or lines from before read wrong. */
  const ABC = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ', STEP = Object.entries(AFFIX).map(([k, a]) => [k, Math.round(a.per * 10), Math.round(a.per * 100)]), KIND = Object.keys(SETS);
  const pack = on => PARTS.map(p => { const it = on && on[p]; return !it ? '0' : ABC[1 + KIND.indexOf(it.s) * 5 + it.a.length - 1] + it.a.map(([k, v]) => { let n = 0; for (const [q, lo, hi] of STEP) { if (q === k) { n += Math.round(v * lo) - lo; break; } n += hi - lo + 1; } return ABC[Math.floor(n / 62)] + ABC[n % 62]; }).join(''); }).join('');
  function unpack(line) {
    const t = String(line || ''), on = {}; let i = 0; if (!/^[0-9a-zA-Z]{8,96}$/.test(t)) return null;
    for (const p of PARTS) { const h = ABC.indexOf(t[i++]); if (h < 0) return null; if (!h) continue; const it = { p, s: KIND[Math.floor((h - 1) / 5)], a: [] }; for (let j = 0; j <= (h - 1) % 5; j++, i += 2) { let n = ABC.indexOf(t[i]) * 62 + ABC.indexOf(t[i + 1]); for (const [k, lo, hi] of STEP) { if (n <= hi - lo) { it.a.push([k, Math.round((n + lo) / lo * 1e4) / 1e4]); break; } n -= hi - lo + 1; } } if (it.a.length < 3) it.m = 2; if (!ok(it, p)) return null; on[p] = it; }
    return i === t.length ? on : null;
  }
  const versus = t => Object.fromEntries(Object.entries(t.is).map(([k, v]) => [k, v * PVP]));
  // Two numbers that count, the rest zero, so a price is easy to read. least: what it costs at the very least, by chapter
  const neat = c => { const k = 10 ** Math.max(0, Math.floor(Math.log10(Math.max(1, c))) - 1); return Math.ceil(c / k) * k; };
  const price = (income, subs, least = 0) => neat(Math.max(least, income * SHARE[subs]));

  /* The ladder of the bank, 1 against 1, in hundredths of a per cent. What counts is your return minus his. It adds up to GOALS, then you move up and take the rest with you.
     At 0 a defeat takes a shield and nothing else. Without shields it takes you one rank down, just below the goal you had reached. The top rank has no end. */
  const GOALS = [1000, 1200, 1500, 1800, 2200, 2600], SHIELDS = 3;
  const floorOf = rank => GOALS.slice(0, rank).reduce((a, b) => a + b, 0), rankAt = (total, top) => { let r = 0; while (r < top && total >= floorOf(r + 1)) r++; return r; };
  function ladder(rank, net, sh, diff, top) {
    const now = net + diff;
    if (diff < 0 && net === 0) return !rank ? { rank, net: 0, sh, move: 0 } : sh > 0 ? { rank, net: 0, sh: sh - 1, move: 0, hit: true } : { rank: rank - 1, net: Math.max(0, GOALS[rank - 1] + diff), sh: SHIELDS, move: -1 };
    if (rank < top && now >= GOALS[rank]) return { rank: rank + 1, net: rank + 1 < top ? Math.min(now - GOALS[rank], GOALS[rank + 1] - 1) : now - GOALS[rank], sh: SHIELDS, move: 1 };
    return { rank, net: Math.max(0, now), sh, move: 0 };
  }
  return { PARTS, AFFIX, SETS, FULL, ODDS, SUBS, SHARE, PVP, GOALS, SHIELDS, floorOf, rankAt, pool, tier, draw, open, again, taken, odds, mend, eff, count, has, score, best, ok, total, versus, price, ladder, pack, unpack };
})();
if (typeof module !== 'undefined') module.exports = Gear;
