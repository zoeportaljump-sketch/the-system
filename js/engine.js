/* Game rules. No screen code in here, so the browser and the simulator run the same game.
   All money is whole cents. Every random roll uses the seed stored in the save,
   so reloading the page cannot re-roll a bad day. */

const Engine = (function () {
  const C = typeof SG_CONTENT !== 'undefined' ? SG_CONTENT : require('./content.js');

  const VERSION = 1;
  const TICKERS = ['BRD', 'ZAP', 'GLM', 'THR'];
  const COMPANIES = ['BRD', 'ZAP', 'GLM'];

  /* ---------- tuning ---------- */
  const T = {
    startCash: 50000,
    startDebt: 1000000,
    rent: 15000,
    rentEvery: 7,
    rentStep: 2500,        // rent rises $25 each time it is due
    lateFee: 2500,
    interest: 0.05,        // added to the debt every rent day
    borrowFee: 2,          // borrowing for an event choice puts twice its price on the debt
    thrEvery: 1,           // days between THR results
    thrFirstViewers: 212,
    eventChance: 0.6,
    eventGrowth: 0.03,     // event dollars grow 3% of base per day...
    eventGrowthMax: 2.2,   // ...up to this multiple...
    eventWorth: 5000,      // rich people get their own events: ${50} in those is 1% of your free money. today.k = free dollars / this
    eventPoor: 4,          // from this k on, the student troubles stop
    idxLev: [2, 5, 10], idxNerve: [0, 1, 3], // how many times the index move counts, and the Nerve level that opens it
    idxCap: 0.2,          // at most this part of your worth on the index
    idxStop: 0.1,          // closes itself when this part of the stake is left
    cap: [0.4, 0.55, 0.7, 0.8, 0.9, 1],
    thrCap: [0.05, 0.1, 0.2, 0.3, 0.4, 0.5], // THR can move several times over in one night, so its limit is lower...
    thrMin: 10000,         // ...but $100 of it is always allowed, or a new player could not buy one share
    shortLevel: 3,
    shortStop: 0.1,        // short closes itself when 10% of the money behind it is left
    rentCut: [0, 0.1, 0.18, 0.26, 0.34, 0.42],
    // The price model. A night's move (log) = day size x (lean + luck). lean decides the chance to rise: P(up) = normal(lean).
    // Every company has a fair price that grows with the market. The real price wanders around it and is pulled back.
    grow: { bull: 0.0095, bear: -0.0105 }, moodEnd: { bull: 0.045, bear: 0.12 }, // three days in four are bull market: about +0.45% a day, 3% a week
    fairMax: 100,          // the fair price stops growing at this many times the first price
    size: { BRD: 0.017, ZAP: 0.1, GLM: 0.05 }, sizeNews: { BRD: 0.035, ZAP: 0.14, GLM: 0.17 }, // a normal day's move, before wild or calm times
    share: { BRD: 0.7, ZAP: 1, GLM: 1.1 }, // how much of the market's growth each one gets
    weight: { BRD: 0.8, ZAP: 0.1, GLM: 0.1 }, // the index: big calm companies count more, like a real one
    together: 0.45,        // how much of the luck is shared by all companies
    secret: { BRD: 0.35, ZAP: 1.1, GLM: 0.35 }, // what only a good Instinct can see
    pull: { BRD: 6, ZAP: 1.2, GLM: 1.6 },       // lean per 100% away from the fair price
    follow: 0.3,           // a busy day tends to go on, a quiet one tends to turn back
    moveMax: 0.7, candles: 40, steps: 16,
    instinctNoise: [null, 0.18, 0.13, 0.08, 0.04, 0],
    brokeAt: 20000,        // with less than this in reach, the game points you to the cafe
    shiftPay: 40,          // dollars, grows with the day like event money. After it you are too tired to trade
    deskStar: [0.45, 0.75], deskPast: 12, trialDays: 7,          // the bank test: this many days...
    trialGoal: 0.1,        // ...to make this part of the bank's money...
    trialDrop: 0.1,        // ...without ever being this far below the start
    trialFee: 10000,       // given back when you pass, lost when you fail
    trialWait: 3,          // days before you may try again
    desk: [2000000, 5000000, 10000000, 20000000, 40000000, 70000000, 100000000], // the bank's money you trade with, by rank
    field: 99,             // made-up players on the same prices. You are number 100
    fieldTop: [10, 10, 10, 10, 10, 10], // end one day among this many best, with a profit, and you move up
    fieldSkill: [0.1, 0.15, 0.2, 0.25, 0.3, 0.35, 0.4], // part of them that knows what it is doing, by rank
    ownRoom: 3,            // from this rank on you trade in your own office
    deskBase: 1,           // the bank pays this many cafe shifts for a day
    deskShare: 0.1,        // your part of a winning shift...
    deskTongue: 0.02,      // ...plus this for each Silver Tongue level
    deskWarn: 0.01,        // losing more than this part of the desk in one shift is a warning...
    deskLow: 80,           // ...and so is a losing day that ends in this place or lower
    foodMax: 200, foodNight: 20, foodLow: 40, foodOut: 15, // full = 100, a big meal goes over it. Below low: Instinct -1. Below out: every ability -1
    foodRich: 0.01,        // meals up to this part of your free money are on the menu
    traitAt: [5, 15, 35, 70, 120], traitDay: 3, // points for each level; one thing counts this many times a day
    fundAt: 100000000,     // worth that opens the portfolio, in cents ($1,000,000)
    fundMin: 100000,       // smallest amount to put in
    deskOut: 3,            // warnings before you are fired
    deskBack: 7,           // days before the bank hires you again
    deskSlots: 4,          // decisions in one shift
    mortRate: 0.008,       // home loan interest a week...
    mortTongue: 0.0008,    // ...less this for each Silver Tongue level...
    mortJob: 0.001,        // ...and less this if you work at the bank
    mortChair: 0.001,      // cheaper again once the chairman knows you
    mortJobDown: 0.8,      // bank staff pay only this part of the normal down payment
    mortMiss: 5,           // miss this many days in a row and the bank sells the home
    mortFee: 0.1,          // a missed payment costs this part extra
    mortSale: 0.9,         // then the bank sells the home for this part of its price
    mortSave: [[500000, 0.002], [2000000, 0.004], [10000000, 0.006]], // money locked at the bank, and what it takes off the loan interest
    letRate: 0.05,         // daily rent from a home you let out, as part of its price...
    letStep: 0.05, letMost: 20, // ...and this much more for every day you picked it up yourself, up to double
    planShare: 0.4, planFree: 100000, // at most this part of your worth can be locked, but $1,000 is always allowed
    planMax: 20,           // investment plans at the same time
    planMin: 1000,         // smallest investment, $10
    dailyWorth: 1500,      // daily mission money = its base x (money built / this). A $25 mission pays about 1.7% of it
    dailyMax: 500,         // and never more than this many times
    base: { BRD: 100, ZAP: 260, GLM: 160 } // shares traded on a normal day, in thousands
  };

  /* ---------- helpers ---------- */
  function rnd(s) { // mulberry32
    s.rng = (s.rng + 0x6D2B79F5) >>> 0;
    let t = s.rng;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const between = (s, a, b) => a + (b - a) * rnd(s);
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  function gauss(s) {
    return Math.sqrt(-2 * Math.log(1 - rnd(s))) * Math.cos(2 * Math.PI * rnd(s));
  }
  function pick(s, list) { // weighted when items have w
    const total = list.reduce((n, x) => n + (x.w || 1), 0);
    let r = rnd(s) * total;
    for (const x of list) { r -= x.w || 1; if (r < 0) return x; }
    return list[list.length - 1];
  }
  function shuffle(s, n) {
    const a = Array.from({ length: n }, (_, i) => i);
    for (let i = n - 1; i > 0; i--) { const j = Math.floor(rnd(s) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  const no = msg => ({ ok: false, msg });
  const yes = extra => Object.assign({ ok: true }, extra);
  const playing = s => s.phase === 'play' || s.phase === 'free';

  /* ---------- money views ---------- */
  const thrPrice = viewers => Math.round(500 * Math.sqrt(viewers));

  function posValue(s, t) {
    const p = s.pos[t];
    if (!p) return 0;
    if (p.qty > 0) return p.qty * s.price[t];
    return Math.max(0, 2 * p.cost + p.qty * s.price[t]); // short: money behind it, plus gain or minus loss
  }
  const locked = s => s.plans.reduce((n, x) => n + x.amount, 0); // in investment plans, cannot be touched yet
  const homeValue = s => s.home ? C.homes.find(x => x.id === s.home).price * 100 : 0;
  const priceOf = id => C.homes.find(x => x.id === id).price * 100;
  const fundValue = s => s.fund ? s.fund.v : 0;
  const letsValue = s => s.lets.reduce((n, id) => n + priceOf(id), 0); // homes you own and rent out
  const letRent = id => Math.round(priceOf(id) * T.letRate / 100) * 100;
  const letPay = (s, id) => Math.round(letRent(id) * (1 + T.letStep * s.rentUp) / 100) * 100; // what the tenant pays tonight
  const tied = s => locked(s) + letsValue(s) + homeValue(s) - (s.mort ? s.mort.loan : 0) + s.box; // yours, but it cannot pay anything today
  // One bet on the whole market. dir 1 = rises, -1 = falls. The move counts lev times, and it can never cost more than the stake.
  const idxNow = s => { const h = index(s); return h[h.length - 1]; };
  const idxValue = s => { const x = s.idx; return !x ? 0 : Math.max(0, Math.round(x.stake * (1 + x.dir * x.lev * (idxNow(s) / x.from - 1)))); };
  const worth = s => s.cash + tied(s) + idxValue(s) + fundValue(s) + TICKERS.reduce((n, t) => n + posValue(s, t), 0);
  const made = s => worth(s) + s.stats.repaid; // what you built so far. Paying the debt is not a loss.
  // The market: what one dollar became, split over the three companies like the index. As far back as the price history goes.
  function market(s) {
    const n = s.hist.BRD.length, m = [1];
    for (let i = 1; i < n; i++) m.push(m[i - 1] * (1 + COMPANIES.reduce((a, t) => a + T.weight[t] * (s.hist[t][i] / s.hist[t][i - 1] - 1), 0)));
    return m;
  }
  // The same line in points: 1,000 on day 1. s.base remembers the level of the oldest day still kept.
  const index = s => market(s).map(v => v * s.base);
  // Hungry people think worse: the level an ability works at right now.
  const hunger = s => s.phase !== 'free' ? 0 : s.food < T.foodOut ? 2 : s.food < T.foodLow ? 1 : 0;
  const level = (s, k) => Math.max(0, s.skills[k] - (hunger(s) === 2 || (hunger(s) === 1 && k === 'instinct') ? 1 : 0));
  const traitLevel = (s, k) => T.traitAt.filter(n => s.traits[k] >= n).length;
  const foodNight = s => T.foodNight - 2 * traitLevel(s, 'fit');
  const deskWarn = s => T.deskWarn + .001 * traitLevel(s, 'calm');
  const capShare = (s, t) => (t === 'THR' ? T.thrCap : T.cap)[level(s, 'nerve')];
  const interestNow = s => Math.round(s.debt * T.interest / 100) * 100;
  // A home loan is paid every night, rent every 7th. The interest is quoted by the week.
  const dayInterest = m => Math.round(m.loan * m.rate / 7);
  const dueIn = s => s.mort ? Math.max(1, s.mort.from - s.day + 1) : s.rentIn;
  const short0 = s => rentNow(s) - s.cash - s.box; // cash still missing. Rent waiting in the box counts.
  // What is due on rent day: rent, or the home loan, or nothing once the home is paid off.
  const rentNow = s => s.mort ? Math.min(s.mort.pay, s.mort.loan + dayInterest(s.mort)) : s.home ? 0 : Math.round(s.rent * (1 - T.rentCut[s.skills.tongue]) * s.rentMod / 100) * 100;

  function scaleCash(s, dollars) { // returns whole dollars
    const k = Math.min(T.eventGrowthMax, 1 + (s.day - 1) * T.eventGrowth);
    const v = Math.max(5, Math.round(Math.abs(dollars) * k / 5) * 5);
    return dollars === 0 ? 0 : dollars < 0 ? -v : v;
  }
  // Amounts of rich events follow your free money, fixed in the morning so the text and the bill always agree. A dentist stays a dentist.
  function eventCash(s, dollars) {
    const ev = s.today.event && C.events[s.today.event.id];
    if (!ev || !ev.rich) return scaleCash(s, dollars);
    const v = Math.abs(dollars) * (s.today.k || ev.rich), step = v < 200 ? 5 : Math.pow(10, Math.floor(Math.log10(v)) - 1), n = Math.round(v / step) * step;
    return dollars === 0 ? 0 : dollars < 0 ? -n : n;
  }
  const fill = (s, text) => text.replace(/\$\{(\d+)\}/g, (_, n) => '$' + eventCash(s, +n).toLocaleString('en-US'));

  /* ---------- new game ---------- */
  function newGame(seed) {
    const s = {
      v: VERSION, seed: seed >>> 0, rng: seed >>> 0,
      phase: 'play', day: 1,
      cash: T.startCash, debt: T.startDebt,
      rent: T.rent, rentIn: T.rentEvery, rentMod: 1, strikes: 0,
      price: { THR: thrPrice(T.thrFirstViewers) }, hist: {}, base: 1000, k: { BRD: [], ZAP: [], GLM: [], IDX: [] }, mkt: { mood: 'bull', wild: 1, fair: {}, flow: { BRD: 0, ZAP: 0, GLM: 0 } }, pos: {}, plans: [], lets: [], box: 0, rentUp: 0, book: [], job: false, home: '', mort: null,
      desk: { rank: 0, profit: 0, warn: 0, back: 0, shift: null, trial: null, places: [], best: 0 }, idx: null, fund: null, food: 100, traits: { fit: 0, charm: 0, calm: 0 }, auto: null,
      skills: { instinct: 0, nerve: 0, tongue: 0 },
      thr: { viewers: T.thrFirstViewers, count: T.thrEvery, deck: [], post: null, guess: null },
      seen: [], eventDeck: [], pending: [], today: null,
      did: {}, done: [],
      stats: { peak: T.startCash, trading: 0, streak: 0, best: 0, worst: 0, bestDay: 0, worstDay: 0, rentPaid: 0, repaid: 0, guesses: 0, guessesRight: 0 },
      creator: false, end: null
    };
    for (const t of COMPANIES) s.price[t] = s.mkt.fair[t] = C.stocks[t].start;
    for (const t of TICKERS) s.hist[t] = [s.price[t]];
    nextPost(s, true);
    setDaily(s);
    startDay(s);
    s.track = { from: 1, w: [made(s)] };
    return s;
  }

  function nextPost(s, first) {
    if (!s.thr.deck.length) {
      s.thr.deck = shuffle(s, C.posts.length);
      if (first) { // a viral first post would decide the run before it starts
        const i = s.thr.deck.findIndex(n => !C.posts[n].viral);
        s.thr.deck.unshift(s.thr.deck.splice(i, 1)[0]);
      }
    }
    const id = s.thr.deck.shift(), p = C.posts[id];
    s.thr.post = {
      id, lines: p.lines, custom: false,
      viewers: Math.round(p.low * Math.pow(p.high / p.low, rnd(s))),
      scan: null, found: false, peek: false
    };
    s.thr.guess = null;
    s.thr.count = T.thrEvery;
  }

  /* ---------- start of a day ---------- */
  // Chance to rise from the lean, and back.
  const chance = x => { const t = 1 / (1 + 0.2316419 * Math.abs(x)), q = Math.exp(-x * x / 2) * 0.39894228 * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429)))); return x < 0 ? q : 1 - q; };
  const leanFor = p => { let a = -3, b = 3; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (chance(m) < p) a = m; else b = m; } return (a + b) / 2; };
  // Far above its fair price a stock gets less good news, far below it gets more.
  const away = (s, t) => Math.log(s.price[t] / s.mkt.fair[t]);
  const pull = (s, t) => clamp(0.15 * away(s, t), -0.3, 0.3);
  const bull = s => s.mkt.mood === 'bull' ? 'bull' : 'bear';
  const lean = (s, t) => T.grow[bull(s)] * T.share[t] / T.size[t] + T.secret[t] * (2 * rnd(s) - 1) + s.mkt.flow[t] - clamp(T.pull[t] * away(s, t), -1.2, 1.2);

  // One night of trading, in small steps, so that each candle and the index come from the same path.
  function tradeNight(s) {
    const n = T.steps, all = Array.from({ length: n }, () => gauss(s)), wild = s.mkt.wild, idx = idxNow(s), path = {}, ref = T.together;
    for (const t of COMPANIES) {
      const news = s.today.big[t], size = (news ? T.sizeNews : T.size)[t] * wild, m = leanFor(s.today.p[t]);
      const gap = news ? 0.6 : 0.15; // news comes out before the market opens, so the day starts with a jump
      const luck = all.map(g => (ref * g + Math.sqrt(1 - ref * ref) * gauss(s)) / Math.sqrt(n));
      const total = m + luck.reduce((a, b) => a + b, 0), scale = Math.min(1, T.moveMax / Math.max(1e-9, Math.abs(size * total)));
      const first = s.price[t]; let x = 0; const line = [];
      for (const g of luck) { x += g + m / n; line.push(x); }
      const open = gap * total; // the jump takes part of the way, the rest of the day covers what is left
      path[t] = [open, ...line.map((v, i) => open * (1 - (i + 1) / n) + v)].map(v => Math.max(100, Math.round(first * Math.exp(size * scale * v))));
      const calm = Math.abs(total) / 1.1, vol = Math.max(5, Math.round(T.base[t] * Math.exp(0.35 * (calm - 0.75) + (news ? 0.75 : 0) + 0.5 * Math.log(wild) + 0.35 * gauss(s))));
      const close = path[t][n], c = path[t];
      s.price[t] = close;
      s.k[t].push([c[0], Math.max(...c), Math.min(...c), vol]);
      s.mkt.flow[t] = Math.sign(close - first) * T.follow * clamp(Math.log(vol / T.base[t]) / 0.5, -1, 1);
      s.mkt.fair[t] = Math.min(C.stocks[t].start * T.fairMax, s.mkt.fair[t] * Math.exp(T.grow[bull(s)] * T.share[t]));
      path[t] = c.map(v => v / first);
    }
    const pts = path.BRD.map((_, i) => Math.round(100 * idx * COMPANIES.reduce((a, t) => a + T.weight[t] * path[t][i], 0)));
    s.k.IDX.push([pts[0], Math.max(...pts), Math.min(...pts), Math.round(100 * COMPANIES.reduce((a, t) => a + T.weight[t] * s.k[t][s.k[t].length - 1][3] / T.base[t], 0))]);
    for (const t in s.k) if (s.k[t].length > T.candles) s.k[t].shift();
    // Calm and wild times come in waves, and so do bull and bear markets.
    s.mkt.wild = clamp(Math.exp(0.85 * Math.log(wild) + 0.14 * gauss(s) + (bull(s) === 'bear' ? 0.035 : -0.012)), 0.6, 1.7);
    if (rnd(s) < T.moodEnd[bull(s)]) s.mkt.mood = bull(s) === 'bull' ? 'bear' : 'bull';
  }
  // A day is busy (a full candle) when more shares than normal were traded.
  const busy = (t, vol) => vol >= (t === 'IDX' ? 100 : T.base[t]);

  function startDay(s) {
    const today = { news: null, event: null, p: {}, big: {}, z: {}, lock: false, blind: false, odds: false, met: C.desk.sources.map(() => false) };
    s.today = today; s.desk.right = dayRight(s); if (s.phase === 'free') today.k = Math.round((worth(s) - tied(s) - s.debt) / T.eventWorth) / 100;

    for (const t of COMPANIES) today.p[t] = clamp(chance(lean(s, t)), 0.05, 0.95);
    for (const t of COMPANIES) { today.big[t] = false; today.z[t] = gauss(s); }

    const t = pick(s, [{ t: 'GLM', w: 65 }, { t: 'ZAP', w: 20 }, { t: 'BRD', w: 15 }]).t;
    const good = rnd(s) < 0.5 - pull(s, t);
    // Like a deck of cards: a headline comes back only after all the others of its kind were seen.
    const kind = C.news.map((n, i) => i).filter(i => C.news[i].t === t && C.news[i].up === good);
    if (kind.every(i => s.seen.includes(i))) s.seen = s.seen.filter(i => !kind.includes(i) || C.news[i].text === s.lastNews);
    const got = pick(s, kind.filter(i => !s.seen.includes(i))), item = C.news[got];
    s.seen.push(got);
    const src = pick(s, C.sources);
    s.lastNews = item.text;
    today.news = { t, text: item.text, src: src.name, up: item.up };
    today.p[t] = item.up ? src.right : 1 - src.right;
    today.big[t] = true;

    // Day 1 is quiet so the player can learn the screen.
    if (s.day > 1 && rnd(s) < T.eventChance) {
      if (!s.eventDeck.length) s.eventDeck = shuffle(s, C.events.length);
      const k = today.k || 0, fits = i => { const e = C.events[i]; return !(e.from > s.day) && (e.rich ? k >= e.rich && !(k >= e.to) : k < T.eventPoor); };
      if (!s.eventDeck.some(fits)) s.eventDeck = shuffle(s, C.events.length); // none left for somebody like you: start the pile again
      const at = s.eventDeck.findIndex(fits);
      if (at >= 0) {
        const id = s.eventDeck.splice(at, 1)[0], ev = C.events[id];
        today.event = { id, done: !ev.choices, result: null };
        if (ev.auto) { today.event.result = applyOutcome(s, ev.auto); }
      }
    }
  }

  /* Daily missions. Picked from the seed and the day, not from the game's dice, so they change no other roll. */
  // Dollars of a daily mission grow with what the player has built, so they still matter when rich.
  function dailyCash(s, dollars) {
    const v = Math.max(scaleCash(s, dollars), dollars * Math.min(T.dailyMax, made(s) / 100 / T.dailyWorth)), step = v < 200 ? 5 : v < 2000 ? 10 : 100;
    return Math.round(v / step) * step;
  }
  function setDaily(s) {
    const open = C.missions.filter(m => m.id !== 'debt' && !s.done.includes(m.id)).map(m => m.id);
    const last = (s.daily || []).map(d => d.id), dice = { rng: (s.seed ^ Math.imul(s.day, 0x9E3779B1)) >>> 0 };
    const can = d => !last.includes(d.id) && !open.includes(d.id) &&
      (d.id !== 'gain' || TICKERS.some(t => s.pos[t] && posValue(s, t) > s.pos[t].cost)) &&
      (d.id !== 'repay' || s.debt >= dailyCash(s, 100) * 100) &&
      (d.id !== 'safe' || rentNow(s) > 0) &&
      (d.id !== 'short' || s.skills.nerve >= T.shortLevel);
    let pool = C.daily.filter(can);
    s.daily = []; s.log = { trades: 0, bought: false, gain: false, repaid: 0 };
    for (let n = clamp(3 - open.length, 0, 2); n > 0 && pool.length; n--) {
      const d = pick(dice, pool.map(x => ({ x }))).x;
      s.daily.push({ id: d.id, reward: dailyCash(s, d.reward), target: d.id === 'repay' ? dailyCash(s, 100) : 0, done: false });
      // Never ask for trading and for no trading on the same day.
      pool = pool.filter(x => x !== d && !(d.id === 'calm' && ['buy', 'gain', 'three', 'zap', 'short', 'profit'].includes(x.id)) && !(x.id === 'calm' && d.id !== 'safe' && d.id !== 'repay' && d.id !== 'predict'));
    }
  }
  function payDaily(s, hit) {
    const paid = [];
    for (const d of s.daily) if (!d.done && hit[d.id]) {
      d.done = true; s.cash += d.reward * 100; note(s, 'mission', d.reward * 100);
      paid.push({ id: d.id, daily: true, reward: d.reward, target: d.target });
    }
    return paid;
  }

  const eventOf = s => s.today.event && C.events[s.today.event.id];

  function applyOutcome(s, o) {
    const r = { text: o.text ? fill(s, o.text) : '', cash: 0, debt: 0 };
    if (o.cash) {
      const change = eventCash(s, o.cash) * 100;
      const short = Math.max(0, -change - s.cash); // what you cannot pay goes on the debt
      s.cash += change + short;
      s.debt += short;
      r.cash = change + short;
      r.debt = short;
    }
    if (o.debt) {
      const before = s.debt;
      s.debt = Math.max(0, s.debt + eventCash(s, o.debt) * 100);
      r.debt += s.debt - before;
    }
    if (o.lock) s.today.lock = true;
    if (o.blind) s.today.blind = true;
    if (o.odds) s.today.odds = true;
    if (o.peek) s.thr.post.peek = true;
    if (o.rent) s.rentMod = clamp(s.rentMod * o.rent, 0.3, 2);
    if (o.tip) for (const t in o.tip) { s.today.p[t] = o.tip[t]; s.today.big[t] = true; }
    if (o.later) s.pending.push({ day: s.day + o.later.days, cash: eventCash(s, o.later.cash) * 100, text: o.later.text });
    s.stats.peak = Math.max(s.stats.peak, worth(s));
    return r;
  }

  function choiceState(s, c) {
    if (c.tongue && level(s, 'tongue') < c.tongue) return { ok: false, why: 'Needs Silver Tongue ' + c.tongue };
    const cost = c.need ? eventCash(s, c.need) * 100 : 0, broke = s.cash < cost;
    if (broke && c.noBorrow) return { ok: false, why: 'Not enough cash' };
    // Short of cash: the choice stays open. The whole price is borrowed, the cash in hand is not touched.
    if (broke) return { ok: true, why: '', borrow: cost, owe: cost * T.borrowFee };
    return { ok: true, why: '' };
  }

  function choose(s, i) {
    const ev = eventOf(s);
    if (!playing(s) || !ev || s.today.event.done) return no('Nothing to choose.');
    const c = ev.choices[i];
    if (!c) return no('Nothing to choose.');
    const st = choiceState(s, c);
    if (!st.ok) return no(st.why);
    const cash = s.cash, debt = s.debt;
    if (st.borrow) { s.cash += st.borrow; s.debt += st.owe; }
    s.today.event.done = true;
    const result = s.today.event.result = applyOutcome(s, pick(s, c.out));
    result.cash = s.cash - cash; result.debt = s.debt - debt;
    return yes({ missions: checkMissions(s) });
  }

  /* ---------- trading ---------- */
  function canTrade(s) {
    if (!playing(s)) return 'This run is over.';
    if (s.today.event && !s.today.event.done) return 'Answer the System first.';
    if (s.today.lock) return 'No trading today.';
    if (s.today.tired) return 'Too tired to trade after the cafe. Go to sleep.';
    if (s.desk.shift) return 'Finish your shift at the bank first.';
    return '';
  }

  // Shares you may still add. dir = 1 to buy, -1 to short.
  function maxAdd(s, t, dir) {
    const p = s.pos[t], price = s.price[t];
    if (canTrade(s) || price <= 0) return 0;
    if (p && Math.sign(p.qty) !== dir) return 0;
    if (dir < 0 && level(s, 'nerve') < T.shortLevel) return 0;
    const limit = Math.max(Math.floor(capShare(s, t) * worth(s)), t === 'THR' ? T.thrMin : 0);
    const room = limit - (p ? Math.abs(p.qty) * price : 0);
    return Math.max(0, Math.floor(Math.min(room, s.cash) / price));
  }

  function open(s, t, n, dir) {
    if (!TICKERS.includes(t)) return no('Unknown stock.');
    if (!Number.isSafeInteger(n) || n < 1) return no('Pick at least 1 share.');
    const why = canTrade(s);
    if (why) return no(why);
    if (dir < 0 && level(s, 'nerve') < T.shortLevel) return no('Shorting needs Nerve 3.');
    if (s.pos[t] && Math.sign(s.pos[t].qty) !== dir) return no(dir > 0 ? 'Close your short first.' : 'Sell your shares first.');
    if (n > maxAdd(s, t, dir)) return no('Over your cash or your Nerve limit.');
    const cost = n * s.price[t];
    s.cash -= cost;
    s.log.trades++; if (dir > 0) s.log.bought = true;
    const p = s.pos[t] || (s.pos[t] = { qty: 0, cost: 0 });
    p.qty += dir * n;
    p.cost += cost;
    if (dir > 0) s.did.first = true;
    if (TICKERS.filter(x => s.pos[x] && s.pos[x].qty > 0).length >= 3) s.did.three = true;
    return yes({ missions: checkMissions(s) });
  }
  const idxMax = s => Math.max(0, Math.min(s.cash, Math.floor(worth(s) * T.idxCap / 100) * 100));
  function idxOpen(s, dir, lev, cents) {
    const why = canTrade(s), k = T.idxLev.indexOf(lev);
    if (s.phase !== 'free') return no('Clear the debt first.');
    if (why) return no(why);
    if (s.idx) return no('Not now.');
    if (![1, -1].includes(dir) || k < 0) return no('Not now.');
    if (level(s, 'nerve') < T.idxNerve[k]) return no('Your Nerve is too low.');
    if (!Number.isSafeInteger(cents) || cents < 1000) return no('Pick at least $10.');
    if (cents > idxMax(s)) return no('Over your cash or your Nerve limit.');
    s.cash -= cents; s.idx = { dir, lev, stake: cents, from: idxNow(s), day: s.day }; s.log.trades++;
    return yes({ missions: checkMissions(s) });
  }
  function idxEnd(s) { const back = idxValue(s), profit = back - s.idx.stake; s.cash += back; s.idx = null; if (profit > 0) s.log.gain = true; return profit; }
  function idxClose(s) {
    const why = canTrade(s);
    if (why) return no(why);
    if (!s.idx) return no('You have none.');
    s.log.trades++; return yes({ profit: idxEnd(s), missions: checkMissions(s) });
  }
  const buy = (s, t, n) => open(s, t, n, 1);
  const short = (s, t, n) => open(s, t, n, -1);

  function close(s, t, n) { // sells shares, or covers a short
    const p = s.pos[t];
    const why = canTrade(s);
    if (why) return no(why);
    if (!p) return no('You have none.');
    const have = Math.abs(p.qty);
    if (!Number.isSafeInteger(n) || n < 1 || n > have) return no('You do not have that many.');
    return yes({ profit: settle(s, t, n), missions: checkMissions(s) });
  }
  function closeAll(s) { // every position at once
    const why = canTrade(s), own = TICKERS.filter(t => s.pos[t]);
    if (why) return no(why);
    if (!own.length && !s.idx) return no('You have none.');
    const profit = own.reduce((a, t) => a + settle(s, t, Math.abs(s.pos[t].qty)), 0) + (s.idx ? idxEnd(s) : 0);
    return yes({ profit, missions: checkMissions(s) });
  }
  const backFor = (s, t, n) => { // cash you get for closing n shares
    const have = Math.abs(s.pos[t].qty);
    return n === have ? posValue(s, t) : Math.floor(posValue(s, t) * n / have);
  };
  function settle(s, t, n) {
    const p = s.pos[t], have = Math.abs(p.qty), back = backFor(s, t, n);
    const cost = n === have ? p.cost : Math.round(p.cost * n / have);
    const profit = back - cost;
    s.cash += back;
    if (p.qty < 0 && profit > 0) s.did.short = true;
    s.log.trades++; if (profit > 0) s.log.gain = true;
    if (n === have) delete s.pos[t];
    else { p.cost -= cost; p.qty -= Math.sign(p.qty) * n; }
    return profit;
  }

  /* Rent night rescue: the fewest shares that cover the missing cash, biggest holding first.
     Works on days without trading too, or a locked rent day would be a dead end. */
  function rentPlan(s) {
    let gap = short0(s);
    const sales = [];
    if (!playing(s) || dueIn(s) !== 1 || gap <= 0 || (s.today.event && !s.today.event.done) || worth(s) - tied(s) - idxValue(s) - fundValue(s) < rentNow(s)) return sales;
    for (const t of TICKERS.filter(x => posValue(s, x) > 0).sort((a, b) => posValue(s, b) - posValue(s, a))) {
      const have = Math.abs(s.pos[t].qty);
      let n = Math.min(have, Math.ceil(gap * have / posValue(s, t)));
      while (n < have && backFor(s, t, n) < gap) n++;
      const back = backFor(s, t, n);
      sales.push({ t, n, back });
      gap -= back;
      if (gap <= 0) break;
    }
    return sales;
  }
  function sellForRent(s) {
    const sales = rentPlan(s);
    if (!sales.length) return no('Not now.');
    for (const x of sales) settle(s, x.t, x.n);
    return yes({ sales, missions: checkMissions(s) });
  }

  /* ---------- food, and what you do at home ---------- */
  const things = s => s.home ? C.homes.find(x => x.id === s.home).has : [];
  const foodAt = (s, at) => at === 'cafe' || things(s).includes(at);
  // The cheapest dish, and the three best ones that make sense for your money.
  function menu(s, at) {
    const all = C.food.filter(x => x.at === at), free = (worth(s) - tied(s)) / 100 * T.foodRich, fits = all.filter((x, i) => i < 3 || x.price <= free);
    return fits.filter((x, i) => i === 0 || i >= fits.length - 3);
  }
  function eat(s, id) {
    const x = C.food.find(k => k.id === id);
    if (!playing(s)) return no('This run is over.');
    if (s.phase !== 'free' || !x || !foodAt(s, x.at)) return no('Not now.');
    if (s.food > T.foodMax - 20) return no('You are full.');
    if (s.cash < x.price * 100) return no('Not enough cash.');
    s.cash -= x.price * 100; s.food = Math.min(T.foodMax, s.food + x.fill);
    return yes({ fill: x.fill, price: x.price * 100, train: x.at === 'bar' ? train(s, 'bar') : null, gains: feast(s, x), missions: [] });
  }
  // A good meal does more than fill you: points for a trait, once a day for each place.
  const feastOk = (s, x) => !!x.gain && !((s.today.did || {})['meal-' + x.at]);
  function feast(s, x) {
    if (!feastOk(s, x)) return [];
    (s.today.did || (s.today.did = {}))['meal-' + x.at] = 1;
    return Object.keys(x.gain).map(k => { const was = traitLevel(s, k); s.traits[k] += x.gain[k]; return { k, n: x.gain[k], up: traitLevel(s, k) > was }; });
  }
  function train(s, thing) { // null = nothing more to gain from this today
    const k = Object.keys(C.traits).find(t => C.traits[t].by.includes(thing)), n = s.today.did || (s.today.did = {});
    if (s.phase !== 'free' || !k || !things(s).includes(thing) || (n[thing] || 0) >= T.traitDay) return null;
    const was = traitLevel(s, k); n[thing] = (n[thing] || 0) + 1; s.traits[k]++;
    return { k, points: s.traits[k], up: traitLevel(s, k) > was };
  }
  // The daily routine: meals and habits that happen by themselves every day. Never spends the money for tonight's rent or loan.
  const HABITS = ['pool', 'piano', 'bath'];
  const autoOk = a => a === null || (!!a && ['food', 'drink'].every(k => a[k] === '' || C.food.some(x => x.id === a[k] && (x.at === 'bar') === (k === 'drink'))) && HABITS.every(k => Number.isInteger(a[k]) && a[k] >= 0 && a[k] <= T.traitDay));
  function setAuto(s, a) {
    if (!playing(s) || s.phase !== 'free' || !autoOk(a)) return no('Not now.');
    s.auto = a && { food: a.food, drink: a.drink, pool: a.pool, piano: a.piano, bath: a.bath }; return yes({});
  }
  function routine(s) {
    if (!s.auto || s.phase !== 'free') return null;
    const r = { ate: [], cost: 0, skip: '', did: {} };
    for (const id of [s.auto.food, s.auto.drink]) {
      const x = C.food.find(k => k.id === id); if (!x || !foodAt(s, x.at)) continue;
      if (x.at !== 'bar' && s.food > 100) { r.skip = r.skip || 'full'; continue; }
      if (s.cash - x.price * 100 < rentNow(s)) { r.skip = 'cash'; continue; }
      if (eat(s, id).ok) { r.ate.push(id); r.cost += x.price * 100; note(s, 'food', -x.price * 100); }
    }
    for (const k of HABITS) for (let i = 0; i < s.auto[k]; i++) if (train(s, k)) r.did[k] = (r.did[k] || 0) + 1;
    return r;
  }

  /* ---------- the portfolio: four funds in a mix you choose ----------
     Opens for good at $1,000,000. It can go in and out at any time. Every night it moves, then pays its dividend in cash.
     Two of the funds follow the prices in this game: the market index, and ZAP + GLM. */
  const fundOpen = s => s.phase === 'free' && (!!s.did.fund || worth(s) >= T.fundAt);
  const mixOk = m => Array.isArray(m) && m.length === C.funds.length && m.every(v => Number.isSafeInteger(v) && v >= 0 && v % 10 === 0) && m.reduce((a, b) => a + b, 0) === 100;
  const fundPays = (mix, v) => Math.round(v * mix.reduce((n, w, i) => n + w / 100 * C.funds[i].pays, 0)); // the dividend of one day
  function fundPut(s, mix, cents) {
    if (!playing(s)) return no('This run is over.');
    if (!fundOpen(s) || !mixOk(mix)) return no('Not now.');
    if (!Number.isSafeInteger(cents) || cents < T.fundMin) return no('Put in at least $1,000.');
    if (cents > s.cash) return no('Not enough cash.');
    s.did.fund = true; s.cash -= cents;
    if (s.fund) { s.fund.v += cents; s.fund.put += cents; s.fund.mix = mix.slice(); } else s.fund = { v: cents, put: cents, mix: mix.slice(), paid: 0, last: null };
    return yes({ missions: checkMissions(s) });
  }
  function fundTake(s, cents) {
    const f = s.fund;
    if (!playing(s)) return no('This run is over.');
    if (!f) return no('You have none.');
    if (!Number.isSafeInteger(cents) || cents < 1 || cents > f.v) return no('Pick an amount.');
    f.put -= Math.round(f.put * cents / f.v); f.v -= cents; s.cash += cents; if (!f.v) s.fund = null;
    return yes({ missions: checkMissions(s) });
  }
  function fundMix(s, mix) {
    if (!playing(s) || !s.fund || !mixOk(mix)) return no('Not now.');
    s.fund.mix = mix.slice(); return yes({});
  }
  function fundNight(s, old, idx) { // old = yesterday's prices, idx = yesterday's index
    const f = s.fund; if (!f) return null;
    const go = { index: idxNow(s) / idx - 1, tech: (s.price.ZAP / old.ZAP + s.price.GLM / old.GLM) / 2 - 1 };
    const grow = f.mix.reduce((n, w, i) => { const x = C.funds[i]; return n + w / 100 * (x.id in go ? go[x.id] : x.move[0] + x.move[1] * gauss(s)); }, 0);
    const was = f.v; f.v = Math.max(1, Math.round(f.v * (1 + grow)));
    const pay = fundPays(f.mix, f.v); f.paid += pay; s.cash += pay; note(s, 'fund', pay); f.last = { move: f.v - was, pay };
    return f.last;
  }

  /* ---------- investment plans ---------- */
  // The money is locked until the plan ends.
  // The returns are high, so the bank takes only part of what you own.
  const planRoom = s => Math.max(0, Math.floor(Math.max(T.planFree, worth(s) * T.planShare)) - locked(s));
  function invest(s, id, cents) {
    const plan = C.plans.find(x => x.id === id);
    if (!playing(s) || !plan) return no('This run is over.');
    if (s.phase !== 'free') return no('Clear the debt first.');
    if (s.plans.length >= T.planMax) return no('Too many plans at once.');
    if (!Number.isSafeInteger(cents) || cents < T.planMin) return no('Pick at least $10.');
    if (cents > s.cash) return no('Not enough cash.');
    if (cents > planRoom(s)) return no('The bank locks at most 40% of your worth.');
    s.cash -= cents;
    s.plans.push({ id, amount: cents, day: s.day + plan.days }); s.did.plan = true;
    return yes({ missions: checkMissions(s) });
  }
  function endPlans(s) { // runs before rent, so money that comes back tonight can pay it
    const out = [];
    s.plans = s.plans.filter(x => {
      if (x.day > s.day) return true;
      const plan = C.plans.find(k => k.id === x.id), back = Math.round(x.amount * (1 + (rnd(s) < plan.p ? plan.win : plan.lose)));
      s.cash += back; note(s, 'back', back, x.id);
      out.push({ id: x.id, amount: x.amount, back });
      return false;
    });
    return out;
  }

  /* ---------- work, bank job, own flat ---------- */
  const shiftPay = s => scaleCash(s, T.shiftPay) * 100;
  const broke = s => worth(s) - tied(s) < T.brokeAt;
  // The day has two halves. Work happens in daylight. Your own trades happen in the evening, so the first trade ends the daylight.
  const night = s => !!(s.today.worked || s.today.eve) || s.log.trades > 0;
  const shut = s => s.phase === 'free' && !night(s); // the market at home opens in the evening
  function toEvening(s) {
    if (!playing(s) || night(s)) return no('Not now.');
    if (s.desk.shift) return no('Finish your shift at the bank first.');
    s.today.eve = true;
    return yes({});
  }
  function noShift(s) {
    if (!playing(s)) return 'This run is over.';
    if (s.today.event && !s.today.event.done) return 'Answer the System first.';
    if (s.today.worked) return 'One shift a day.';
    if (night(s)) return 'It is evening now. Work starts in the morning.';
    if (s.desk.shift) return 'Finish your shift at the bank first.';
    return '';
  }
  function work(s) { // open to everyone, and a way back from zero
    const why = noShift(s);
    if (why) return no(why);
    const pay = shiftPay(s);
    s.cash += pay; s.today.worked = true; s.today.tired = true;
    return yes({ pay, missions: checkMissions(s) });
  }
  // Rooms in the bank. Work gets you in, and so does a skill that is good enough.
  const access = (s, room) => room === 'd' ? !!(s.job || s.desk.trial) : room === 'r' ? (s.job && s.desk.rank >= 1) || s.skills.instinct >= 3 : room === 'o' ? s.job && s.desk.rank >= T.ownRoom : (s.job && s.desk.rank >= 2) || s.skills.tongue >= 3;
  function meetChair(s) { // the first meeting makes every later home loan a little cheaper
    if (s.phase !== 'free' || !access(s, 'c')) return no('Not now.');
    const first = !s.did.chair; s.did.chair = true;
    return yes({ first, missions: checkMissions(s) });
  }
  function seeLab(s) {
    if (s.phase !== 'free' || !access(s, 'r')) return no('Not now.');
    s.did.lab = s.today.lab = s.today.met[0] = true;
    return yes({ missions: checkMissions(s) });
  }
  // The bank hires people who pass a test, like a trading firm: reach the goal in a week and never touch the floor.
  function startTrial(s) {
    if (!playing(s) || s.phase !== 'free' || s.job || s.desk.trial || s.day < s.desk.back) return no('Not now.');
    if (s.debt > 0) return no('Clear the debt first.');
    if (s.cash < T.trialFee) return no('Not enough cash.');
    s.cash -= T.trialFee;
    s.desk.trial = { end: s.day + T.trialDays - 1, line: [0] };
    return yes({});
  }
  const trialPnl = s => s.desk.trial ? s.desk.trial.line[s.desk.trial.line.length - 1] : 0;
  function endTrial(s, state) { // state: pass, drop or late
    const x = s.desk.trial, r = { state, line: x.line, size: deskSize(s) };
    s.desk.trial = null;
    if (state === 'pass') { s.job = s.did.pass = true; s.cash += T.trialFee; } else s.desk.back = s.day + T.trialWait;
    return r;
  }

  /* ---------- the bank desk: Hong Kong stocks with the bank's money ---------- */
  // One shift = 4 decisions. Between them prices move and new tips arrive. You never risk your own cash here.
  const deskSize = s => T.desk[s.desk.rank];
  const deskPart = s => Math.floor(deskSize(s) / C.desk.stocks.length); // money behind each stock
  const deskBase = s => shiftPay(s) * T.deskBase;
  const deskShare = s => T.deskShare + T.deskTongue * level(s, 'tongue') + .01 * traitLevel(s, 'charm');
  // How often each source is right today. One of the three is the one to listen to, and it is somebody else every day.
  // Research has the best chance to be that one. You only learn a number by finding the person in the bank.
  function dayRight(s) {
    const roll = i => rnd({ rng: (s.rng + 7919 * (i + 1)) >>> 0 }), k = roll(0), star = k < T.deskStar[0] ? 0 : k < T.deskStar[1] ? 1 : 2;
    return C.desk.sources.map((x, i) => Math.round(100 * (i === star ? 0.82 + roll(i + 1) * 0.1 : 0.3 + roll(i + 1) * 0.3)) / 100);
  }
  // Where the printer guy and the nephew stand today: two different places out of SPOTS.
  const SPOTS = 6, hiding = s => { const a = (s.day * 5 + 2) % SPOTS, b = (a + 1 + s.day * 3 % (SPOTS - 1)) % SPOTS; return [a, b]; };
  function meet(s, i) { // 0 = research, 1 = printer guy, 2 = nephew
    if (s.phase !== 'free' || !(i === 0 ? access(s, 'r') : access(s, 'd'))) return no('Not now.');
    s.today.met[i] = true;
    return yes({ right: s.desk.right[i] });
  }
  function deskPast(s, price, mood) { // the hours before you sat down. A stock in a good mood has mostly gone up.
    const h = [price];
    for (let i = 0; i < T.deskPast; i++) { const size = between(s, 0.004, 0.02); h.unshift(Math.max(100, Math.round(rnd(s) < 0.5 + mood * 0.2 ? h[0] / (1 + size) : h[0] * (1 + size)))); }
    return h;
  }
  function deskTips(s) {
    const x = s.desk.shift, who = shuffle(s, C.desk.sources.length); // everybody has a tip, one for each stock
    x.p = x.mood.map(m => 0.5 + m * 0.08); // a stock that is having a good day tends to keep having it
    x.z = x.mood.map(() => gauss(s));
    x.tips = x.mood.map((m, t) => {
      const src = who[t], up = rnd(s) < 0.5, q = s.desk.right[src];
      x.p[t] = clamp(x.p[t] + (up ? q - 0.5 : 0.5 - q), 0.05, 0.95);
      return { t, src, up, line: Math.floor(rnd(s) * C.desk.stocks[t].up.length) };
    });
  }
  /* The day's ranking. 99 made-up players trade the same prices: some read the market well, some follow the last move,
     some believe one tip, the rest guess. They use their own dice, so they never change your prices. */
  const die = (...a) => rnd({ rng: a.reduce((h, v) => Math.imul(h ^ (v + 1), 2654435761) + 977 >>> 0, 77) });
  function fieldBets(s, j) {
    const x = s.desk.shift, kind = die(s.day, j), skill = T.fieldSkill[s.desk.rank], n = x.step;
    if (kind < skill) { const blur = 0.05 + 0.2 * die(s.day, j, 5); return x.p.map((p, i) => { const e = p - 0.5 + (die(s.day, j, n, i) + die(s.day, j, n, i, 1) - 1) * blur * 2; return Math.abs(e) < 0.06 ? 0 : Math.sign(e); }); }
    if (kind < skill + 0.2) return x.hist.map(h => Math.sign(h[h.length - 1] - h[h.length - 2]) || 1);
    if (kind < skill + 0.35) { const src = Math.floor(die(s.day, j, 6) * C.desk.sources.length); return x.p.map((p, i) => { const t = x.tips.find(k => k.t === i && k.src === src); return t ? (t.up ? 1 : -1) : 0; }); }
    return x.p.map((p, i) => Math.floor(die(s.day, j, n, i) * 3) - 1);
  }
  const deskPlace = (pnl, field) => 1 + field.filter(v => v > pnl).length; // 1 = best of 100
  function startShift(s) {
    const why = noShift(s);
    if (why) return no(why);
    if (!s.job && !s.desk.trial) return no('Not now.');
    const price = C.desk.stocks.map(x => Math.round(x.start * between(s, 0.9, 1.1)));
    s.desk.shift = { step: 0, price, hist: price.map(x => [x]), mood: price.map(() => clamp(gauss(s), -1.5, 1.5)), pos: price.map(() => 0), pnl: 0, last: price.map(() => 0), p: [], z: [], tips: [] };
    s.desk.shift.hist = price.map((x, i) => deskPast(s, x, s.desk.shift.mood[i]));
    deskTips(s);
    return yes({});
  }
  // Three people at the next desks bet on the same stocks: one follows the last move, one always buys, one believes the nephew.
  function matesBet(s) {
    const x = s.desk.shift, tip = x.tips.find(t => t.src === 2);
    return [i => { const h = x.hist[i]; return h.length > 1 ? Math.sign(h[h.length - 1] - h[h.length - 2]) : 0; }, () => 1, i => tip && tip.t === i ? (tip.up ? 1 : -1) : 0].map(f => x.price.map((p, i) => f(i)));
  }
  function setDesk(s, i, dir) {
    const x = s.desk.shift;
    if (!x || !Number.isInteger(i) || i < 0 || i >= x.pos.length || ![-1, 0, 1].includes(dir)) return no('Not now.');
    x.pos[i] = dir;
    return yes({});
  }
  function deskOdds(s, i) { // Market Instinct works here too
    const x = s.desk.shift, lv = level(s, 'instinct');
    return !x || !lv ? null : Math.round(100 * clamp(x.p[i] + x.z[i] * T.instinctNoise[lv], 0.05, 0.95));
  }
  function deskNext(s) {
    const x = s.desk.shift;
    if (!x) return no('Not now.');
    const part = deskPart(s), bets = matesBet(s), was = x.price.slice(), others = Array.from({ length: T.field }, (_, j) => fieldBets(s, j));
    x.last = x.price.map((old, i) => {
      const size = between(s, 0.01, 0.045), up = rnd(s) < x.p[i], now = Math.max(100, Math.round(up ? old * (1 + size) : old / (1 + size)));
      x.price[i] = now; x.hist[i].push(now);
      return Math.round(part * x.pos[i] * (now - old) / old);
    });
    x.pnl += x.last.reduce((a, b) => a + b, 0);
    x.told = x.tips.map(t => ({ t: t.t, src: t.src, ok: x.price[t.t] === was[t.t] ? null : t.up === x.price[t.t] > was[t.t] })); // who was right this time
    x.score = C.desk.sources.map((c, i) => { const k = (x.score || [])[i] || [0, 0], y = x.told.filter(v => v.src === i && v.ok !== null); return [k[0] + y.filter(v => v.ok).length, k[1] + y.length]; });
    const got = bets.map(b => b.map((dir, i) => Math.round(part * dir * (x.price[i] - was[i]) / was[i]) || 0));
    x.mates = got.map((g, m) => g.reduce((a, b) => a + b, x.mates ? x.mates[m] : 0));
    x.field = others.map((b, j) => b.reduce((a, dir, i) => a + (Math.round(part * dir * (x.price[i] - was[i]) / was[i]) || 0), x.field ? x.field[j] : 0));
    x.places = (x.places || []).concat(deskPlace(x.pnl, x.field));
    // Who bet what, and what it made: you first, then the three next desks. Kept until the shift ends.
    if (!x.step || x.duel) (x.duel = x.duel || []).push({ pos: [x.pos.slice(), ...bets], got: [x.last.map(v => v || 0), ...got] });
    x.line = (x.line || [0]).concat(x.pnl); x.step++; x.pos = x.pos.map(() => 0); // every hour starts with no bet
    if (s.desk.trial) {
      const v = trialPnl(s) + x.last.reduce((a, b) => a + b, 0), size = deskSize(s);
      s.desk.trial.line.push(v);
      if (v >= size * T.trialGoal || v <= -size * T.trialDrop) return yes({ done: endShift(s) });
    }
    if (x.step >= T.deskSlots) return yes({ done: endShift(s) });
    deskTips(s);
    return yes({});
  }
  function endShift(s) { // the bank closes every position at today's price
    const d = s.desk, x = d.shift, size = deskSize(s);
    if (x.pnl >= size * .02) s.did.desk = true;
    if (d.trial) { // no pay during the test
      const v = trialPnl(s), state = v >= size * T.trialGoal ? 'pass' : v <= -size * T.trialDrop ? 'drop' : s.day >= d.trial.end ? 'late' : 'on';
      s.today.worked = true; d.shift = null;
      return { pnl: x.pnl, mates: x.mates || null, duel: x.duel || null, score: x.score || null, places: x.places || [], base: 0, bonus: 0, warned: false, fired: false, promoted: false, warn: 0, trial: state === 'on' ? { state, line: d.trial.line, size } : endTrial(s, state), missions: checkMissions(s) };
    }
    const base = deskBase(s), bonus = x.pnl > 0 ? Math.round(x.pnl * deskShare(s)) : 0;
    const r = { pnl: x.pnl, mates: x.mates || null, duel: x.duel || null, score: x.score || null, base, bonus, warned: false, fired: false, promoted: false };
    s.cash += base + bonus; s.today.worked = true; d.shift = null;
    r.rank = d.rank; r.past = d.places || []; r.places = x.places || [];
    r.place = x.step >= T.deskSlots ? r.places[r.places.length - 1] : null; // only a full day counts
    d.profit += Math.max(0, x.pnl); if (r.place) d.places = r.past.concat(r.place).slice(-30);
    d.recent = (d.recent || []).concat(x.pnl).slice(-5);
    if (x.pnl < -size * deskWarn(s) || (x.pnl < 0 && r.place >= T.deskLow)) { d.warn++; r.warned = true; } else if (x.pnl > 0) d.warn = Math.max(0, d.warn - 1);
    if (d.warn >= T.deskOut) {
      r.fired = true; s.job = false; d.warn = 0; d.back = s.day + T.deskBack;
      d.rank = Math.max(0, d.rank - 1); d.places = []; d.recent = [];
    } else if (r.place && x.pnl > 0 && r.place <= T.fieldTop[d.rank]) { d.rank++; d.best = Math.max(d.best || 0, d.rank); d.places = []; r.promoted = s.did.rank = true; }
    r.warn = d.warn; r.missions = checkMissions(s);
    return r;
  }
  // The home you own is traded in at full price, after its loan is paid.
  const listPrice = id => C.homes.find(x => x.id === id).price * 100;
  // Or, once its loan is gone, keep it and rent it out (keep = true).
  const homeCost = (s, id, keep) => listPrice(id) - (keep ? 0 : homeValue(s) - (s.mort ? s.mort.loan : 0));
  const saveCut = s => T.mortSave.reduce((cut, [need, off]) => locked(s) >= need ? off : cut, 0);
  const mortRate = s => Math.max(0.001, T.mortRate - T.mortTongue * s.skills.tongue - (s.job ? T.mortJob : 0) - (s.did.chair ? T.mortChair : 0) - saveCut(s));
  const paysOf = id => C.homes.find(x => x.id === id).pays;
  const dayPay = (loan, rate, id) => Math.ceil(loan * rate / 7 / (1 - Math.pow(1 + rate / 7, -paysOf(id))) / 100) * 100;
  // What the bank offers for a home when you put in "pay" cents: least = smallest down payment.
  function homeTerms(s, id, pay, keep) {
    const cost = homeCost(s, id, keep), own = listPrice(id) - cost, rate = mortRate(s);
    const least = Math.min(cost, Math.max(0, Math.ceil(listPrice(id) * C.homes.find(x => x.id === id).down * (s.job ? T.mortJobDown : 1) / 100) * 100 - own));
    const loan = Math.max(0, cost - (pay === undefined ? least : pay));
    return { cost, least, loan, rate, each: dayPay(loan, rate, id) };
  }
  function refinance(s) { // move the loan to today's cheaper interest, from the first payment again
    if (!playing(s) || !s.mort || s.mort.missed || mortRate(s) >= s.mort.rate) return no('Not now.');
    s.mort.rate = mortRate(s); s.mort.pay = dayPay(s.mort.loan, s.mort.rate, s.home);
    return yes({});
  }
  function collect(s) { // the rent your tenants left for you
    if (!s.box) return no('Not now.');
    const cash = s.box; s.cash += cash; s.box = 0; note(s, 'let', cash); s.rentUp = Math.min(T.letMost, s.rentUp + 1);
    return yes({ cash, missions: checkMissions(s) });
  }
  function sellLet(s, id) {
    if (s.phase !== 'free' || !s.lets.includes(id)) return no('Not now.');
    s.lets = s.lets.filter(x => x !== id); s.cash += priceOf(id);
    return yes({ missions: checkMissions(s) });
  }
  function buyHome(s, id, pay, keep) { // pay = your part in cents, the bank lends the rest. Left out = pay it all.
    if (s.phase !== 'free' || !C.homes.some(x => x.id === id)) return no('Not now.');
    if (keep && (!s.home || s.mort)) return no('Pay off your home first.');
    if (listPrice(id) <= homeValue(s) || s.lets.includes(id)) return no('You already own this or better.');
    if (s.debt > 0) return no('Clear the debt first.');
    if (pay === undefined) pay = homeCost(s, id, keep);
    const x = homeTerms(s, id, pay, keep);
    if (!Number.isSafeInteger(pay) || pay < 0 || pay > x.cost) return no('Pick an amount.');
    if (pay < x.least) return no('The bank wants a bigger down payment.');
    if (s.cash < pay) return no('Not enough cash.');
    s.cash -= pay; if (keep) s.lets.push(s.home); s.home = id; // your part still counts as yours, so your worth stays the same
    s.mort = x.loan ? { loan: x.loan, rate: x.rate, pay: x.each, missed: 0, from: s.day + 1 } : null;
    return yes({});
  }
  function payLoan(s, cents) { // pay it down early, no fee
    if (!playing(s) || !s.mort) return no('Not now.');
    if (!Number.isSafeInteger(cents) || cents < 1) return no('Pick an amount.');
    if (cents > s.mort.loan) return no('That is more than the loan.');
    if (cents > s.cash) return no('Not enough cash.');
    s.cash -= cents; s.mort.loan -= cents;
    if (!s.mort.loan) s.mort = null;
    return yes({ missions: checkMissions(s) });
  }
  function mortgageDay(s) {
    const m = s.mort, due = rentNow(s), interest = dayInterest(m), r = { due, interest, paid: s.cash >= due, left: 0, lost: false, back: 0 };
    if (r.paid) {
      s.cash -= due; note(s, 'loan', -due); m.loan += interest - due; m.missed = 0;
      if (m.loan <= 0) s.mort = null;
    } else {
      m.loan += interest + Math.round(due * T.mortFee); m.missed++;
      if (m.missed >= T.mortMiss) { // sold by the bank. What is left after the loan is yours.
        r.lost = true; r.back = Math.max(0, Math.round(homeValue(s) * T.mortSale) - m.loan);
        s.cash += r.back; note(s, 'home', r.back); s.home = ''; s.mort = null; s.rentIn = T.rentEvery + 1; // a full week before the first rent
      }
    }
    r.missed = m.missed; r.left = s.mort ? s.mort.loan : 0;
    return r;
  }

  /* ---------- debt and skills ---------- */
  function repay(s, cents) {
    if (!playing(s)) return no('This run is over.');
    if (!Number.isSafeInteger(cents) || cents < 1) return no('Pick an amount.');
    if (cents > s.cash) return no('Not enough cash.');
    if (cents > s.debt) return no('That is more than you owe.');
    s.cash -= cents; s.debt -= cents; s.stats.repaid += cents; s.log.repaid += cents;
    return yes({ missions: checkMissions(s) });
  }

  const skillCost = (s, k) => s.skills[k] >= 5 ? null : C.skills[k].cost[s.skills[k]] * 100;

  function upgrade(s, k) {
    if (!playing(s)) return no('This run is over.');
    if (!Object.prototype.hasOwnProperty.call(C.skills, k)) return no('Unknown ability.');
    const cost = skillCost(s, k);
    if (cost === null) return no('Already at the top.');
    if (s.cash < cost) return no('Not enough cash.');
    s.cash -= cost; s.skills[k]++;
    return yes({});
  }

  // What Market Instinct shows. null = nothing.
  function instinct(s, t) {
    if (!COMPANIES.includes(t) || s.today.blind) return null;
    const lv = s.today.odds ? 5 : level(s, 'instinct');
    if (!lv) return null;
    return Math.round(100 * clamp(s.today.p[t] + s.today.z[t] * T.instinctNoise[lv], 0.05, 0.95));
  }

  /* ---------- THR ---------- */
  function guess(s, dir) {
    if (!playing(s) || (dir !== 'up' && dir !== 'down')) return no('Not now.');
    s.thr.guess = dir;
    return yes({});
  }

  function scan(s, line) {
    const post = s.thr.post;
    if (!playing(s)) return no('Not now.');
    if (post.custom) return no('No clue in a creator post.');
    if (post.scan !== null) return no('One scan per post.');
    if (!Number.isInteger(line) || line < 0 || line >= post.lines.length) return no('No such line.');
    post.scan = line;
    const src = post.custom ? null : C.posts[post.id];
    post.found = !!src && src.clueLine === line;
    if (post.found) s.did.clue = true;
    return yes({ found: post.found, missions: checkMissions(s) });
  }
  const clueText = s => s.thr.post.found ? C.posts[s.thr.post.id].clue : '';
  const peekText = v => v < 200 ? 'Quiet. Under 200.' : v <= 500 ? 'Busy. 200 to 500.' : 'LOUD. Far over 500.';

  // Creator panel: replaces the live post and decides its result.
  function setCreatorPost(s, text, viewers) {
    if (!playing(s)) return no('This run is over.');
    const lines = String(text).split('\n').map(x => x.trim()).filter(Boolean).slice(0, 8).map(x => x.slice(0, 280));
    if (!lines.length) return no('Type a post first.');
    if (!Number.isSafeInteger(viewers) || viewers < 1 || viewers > 100000000) return no('Viewers must be a whole number from 1 to 100,000,000.');
    s.thr.post = { id: -1, lines, custom: true, viewers, scan: null, found: false, peek: false };
    s.thr.guess = null;
    s.creator = true;
    return yes({});
  }

  /* ---------- missions ---------- */
  const isDone = {
    first: s => s.did.first, p100: s => s.stats.trading >= 10000, rent: s => s.did.rent,
    hold: s => s.did.hold, three: s => s.did.three, predict: s => s.did.predict, clue: s => s.did.clue,
    streak: s => s.did.streak, short: s => s.did.short, debt: s => s.debt === 0,
    plan: s => s.did.plan || s.plans.length > 0, pass: s => s.job || s.desk.rank > 0 || s.did.pass, w5: s => worth(s) >= 500000, desk: s => s.did.desk, lab: s => s.did.lab, run5: s => s.did.run5,
    key: s => !!s.home, chair: s => s.did.chair, rank: s => s.desk.rank > 0 || s.did.rank, w50: s => worth(s) >= 5000000, free: s => !!s.home && !s.mort, peak: s => s.home === 'peak'
  };
  // 1 = the debt, 2 = a home of your own, 3 to 7 = the bank ranks with the same number. Never goes back.
  function chapter(s) {
    if (s.phase !== 'free') return 1;
    if (!s.did.own && (!s.home || s.mort)) return 2;
    return Math.min(T.desk.length, Math.max(3, s.desk.best + 2));
  }
  const allDone = s => chapter(s) === T.desk.length && s.desk.best === T.desk.length - 1;
  const missionList = s => s.phase === 'free' ? C.missions2 : C.missions;
  const activeMissions = s => missionList(s).filter(m => !s.done.includes(m.id)).slice(0, 3);

  // Pays every active mission that is complete. The last one, the debt, is always watched.
  /* The bank statement. Every change of cash is written down; note() is for the ones inside a bigger step. */
  const KINDS = ['food', 'fund', 'trade', 'plan', 'back', 'let', 'rent', 'loan', 'home', 'cafe', 'desk', 'test', 'debt', 'skill', 'mission', 'event', 'other'];
  let noted = 0;
  function note(s, k, n, x) {
    if (!n) return;
    noted += n;
    const last = s.book.find(b => b.d === s.day && b.k === k && !b.x && !x);
    if (last && ['trade', 'mission', 'other', 'desk', 'food'].includes(k)) last.n += n; else s.book.push(x ? { d: s.day, k, n, x } : { d: s.day, k, n });
    if (s.book.length > 150) s.book.shift();
  }
  // Wraps an action: whatever it did to the cash, and nobody noted yet, goes on the statement.
  const booked = (k, f) => (s, ...a) => {
    const cash = s.cash; noted = 0;
    const r = f(s, ...a);
    if (r.ok) note(s, k, s.cash - cash - noted, k === 'plan' || k === 'home' ? a[0] : undefined);
    return r;
  };
  function checkMissions(s) {
    if (!playing(s)) return [];
    const goal = s.daily.find(d => d.id === 'repay');
    const paid = payDaily(s, { buy: s.log.bought, gain: s.log.gain, repay: !!goal && s.log.repaid >= goal.target * 100 });
    for (let again = true; again;) {
      again = false;
      for (const m of activeMissions(s)) {
        if (m.id !== 'debt' && isDone[m.id](s)) {
          s.done.push(m.id); s.cash += m.reward * 100; note(s, 'mission', m.reward * 100); paid.push(m); again = true;
        }
      }
    }
    if (s.debt === 0 && !s.done.includes('debt')) {
      const m = C.missions.find(x => x.id === 'debt');
      s.done.push('debt'); paid.push(m);
      s.phase = 'won';
      s.end = { day: s.day, worth: worth(s) };
    }
    s.stats.peak = Math.max(s.stats.peak, worth(s));
    return paid;
  }

  function keepPlaying(s) {
    if (s.phase !== 'won') return no('Not now.');
    s.phase = 'free'; s.end = null;
    return yes({});
  }

  /* ---------- the night ---------- */
  function nextDay(s) {
    if (!playing(s)) return no('This run is over.');
    if (s.today.event && !s.today.event.done) return no('Answer the System first.');

    const r = { day: s.day, moves: [], thr: null, closed: [], pnl: 0, rent: null, interest: 0, daily: [], later: [], plans: [], shift: null, trial: null, mort: null, missions: [], over: false,
      early: s.daily.filter(d => d.done).map(d => ({ id: d.id, reward: d.reward, target: d.target })) }; // daily missions already paid during the day
    if (s.box) { s.cash += s.box; note(s, 'let', s.box); s.box = 0; } // rent you did not pick up is never lost
    r.auto = routine(s); // before the night, so the work of today still felt how hungry you were
    if (s.desk.shift) r.shift = endShift(s); // walked out in the middle: the bank closes it for you
    s.eve = made(s); // tomorrow's total is compared to this
    const before = {}, old = Object.assign({}, s.price), idxOld = idxNow(s);
    let losing = false;
    const calm = s.log.trades === 0, safe = s.cash >= rentNow(s), owned = TICKERS.filter(t => s.pos[t] && s.pos[t].qty > 0).length;
    for (const t of TICKERS) {
      before[t] = posValue(s, t);
      if (s.pos[t] && before[t] < s.pos[t].cost) losing = true;
    }

    const shorts = TICKERS.filter(t => s.pos[t] && s.pos[t].qty < 0), idxWas = idxValue(s);
    if (s.idx && idxWas < s.idx.stake) losing = true;

    tradeNight(s);

    // THR only moves when the countdown ends.
    s.thr.count--;
    if (s.thr.count <= 0) {
      const post = s.thr.post, was = s.thr.viewers;
      s.thr.viewers = post.viewers;
      s.price.THR = thrPrice(post.viewers);
      const dir = s.price.THR > old.THR ? 'up' : s.price.THR < old.THR ? 'down' : 'flat';
      let right = null;
      if (s.thr.guess) {
        right = s.thr.guess === dir;
        s.stats.guesses++;
        if (right) { s.stats.guessesRight++; s.did.predict = true; }
      }
      r.thr = { lines: post.lines, custom: post.custom, viewers: post.viewers, was, guess: s.thr.guess, right };
      nextPost(s);
    }

    if (s.hist.BRD.length >= 60) s.base *= market(s)[1]; // the oldest day is about to drop off
    for (const t of TICKERS) {
      s.hist[t].push(s.price[t]);
      if (s.hist[t].length > 60) s.hist[t].shift();
      const p = s.pos[t], after = posValue(s, t), pnl = after - before[t];
      r.pnl += pnl;
      r.moves.push({ t, from: old[t], to: s.price[t], qty: p ? p.qty : 0, pnl });
      if (p && p.qty < 0 && after <= p.cost * T.shortStop) {
        s.cash += after; // never below zero, so a short can only lose the money behind it
        delete s.pos[t];
        r.closed.push(t);
      }
    }

    if (s.idx) {
      const now = idxValue(s); r.idx = { dir: s.idx.dir, lev: s.idx.lev, pnl: now - idxWas, out: now <= s.idx.stake * T.idxStop }; r.pnl += r.idx.pnl;
      if (r.idx.out) { s.cash += now; note(s, 'trade', now); s.idx = null; }
    }
    r.fund = fundNight(s, old, idxOld);
    const st = s.stats;
    st.trading += r.pnl;
    if (r.pnl > st.best) { st.best = r.pnl; st.bestDay = s.day; }
    if (r.pnl < st.worst) { st.worst = r.pnl; st.worstDay = s.day; }
    st.streak = r.pnl > 0 ? st.streak + 1 : 0;
    if (st.streak >= 3) s.did.streak = true;
    if (st.streak >= 5) s.did.run5 = true;
    if (losing) s.did.hold = true;

    r.daily = payDaily(s, {
      predict: !!r.thr && r.thr.right === true, profit: r.pnl > 0, three: owned >= 3, safe, calm,
      zap: r.moves.some(m => m.t === 'ZAP' && m.pnl > 0), short: r.moves.some(m => before[m.t] && shorts.includes(m.t) && m.pnl > 0)
    });

    if (s.desk.trial && s.day >= s.desk.trial.end) r.trial = endTrial(s, 'late'); // the week ran out without a last shift
    if (s.phase === 'free') { const was = hunger(s); s.food = Math.max(0, s.food - foodNight(s) - (s.today.worked ? 5 : 0)); if (hunger(s) > was) r.hungry = hunger(s); }
    s.day++;

    s.pending = s.pending.filter(x => {
      if (x.day > s.day) return true;
      s.cash += x.cash; note(s, 'event', x.cash);
      r.later.push({ text: x.text, cash: x.cash });
      return false;
    });

    r.plans = endPlans(s);
    r.lets = s.lets.map(id => ({ id, cash: letPay(s, id) })); for (const x of r.lets) s.box += x.cash; // waits at home, to be picked up
    if (s.mort && s.mort.from < s.day) r.mort = mortgageDay(s);

    s.rentIn--;
    if (s.rentIn <= 0) {
      r.interest = interestNow(s); s.debt += r.interest;
      const due = rentNow(s);
      if (s.home) { /* nobody to pay */ } else if (s.cash >= due) {
        s.cash -= due; note(s, 'rent', -due); st.rentPaid += due; s.did.rent = true;
        r.rent = { due, paid: true };
      } else {
        s.strikes++;
        r.rent = { due, paid: false, strikes: s.strikes };
        if (s.strikes < 2) s.debt += due + T.lateFee;
      }
      s.rent += T.rentStep; s.rentMod = 1; s.rentIn = T.rentEvery;
    }

    if (s.strikes >= 2) {
      s.phase = 'lost';
      s.end = { day: s.day, worth: worth(s) };
      r.over = true;
    } else {
      r.missions = checkMissions(s);
      setDaily(s);
      startDay(s);
    }
    st.peak = Math.max(st.peak, worth(s));
    s.track.w.push(made(s)); // one point every morning
    if (s.track.w.length > 400) { s.track.w.shift(); s.track.from++; }
    return yes({ report: r });
  }

  /* ---------- save files ---------- */
  function serialize(s) { return JSON.stringify(s); }

  // Your name in the game. Returns '' when nothing is left of it.
  const NAME_MAX = 12;
  const cleanName = x => [...String(x || '').normalize('NFC').replace(/[\p{C}<>]/gu, '').replace(/\s+/g, ' ').trim()].slice(0, NAME_MAX).join('').trim();

  // Returns a game, or null when the text is not a healthy save.
  function deskOk(d, int) {
    const n = C.desk.stocks.length, x = d.shift, all = (a, f) => Array.isArray(a) && a.length === n && a.every(f);
    return int(d.rank, 0, T.desk.length - 1) && int(d.best, d.rank, T.desk.length - 1) && int(d.profit, 0) && int(d.warn, 0, T.deskOut - 1) && int(d.back, 0) && [d.places, d.recent].every(v => v === undefined || (Array.isArray(v) && v.length <= 30 && v.every(Number.isSafeInteger))) && (x === null || x.line === undefined || (Array.isArray(x.line) && x.line.length <= T.deskSlots + 1 && x.line.every(Number.isSafeInteger))) && Array.isArray(d.right) && d.right.length === C.desk.sources.length && d.right.every(v => v >= 0 && v <= 1) && (x === null || (
      int(x.step, 0, T.deskSlots - 1) && Number.isSafeInteger(x.pnl) && (x.told === undefined || (Array.isArray(x.told) && x.told.every(v => v && int(v.t, 0, n - 1) && int(v.src, 0, C.desk.sources.length - 1)))) && (x.score === undefined || (Array.isArray(x.score) && x.score.length === C.desk.sources.length && x.score.every(v => Array.isArray(v) && int(v[1], 0) && int(v[0], 0, v[1])))) && (x.duel === undefined || (Array.isArray(x.duel) && x.duel.length === x.step && x.duel.every(v => v && [[v.pos, k => [-1, 0, 1].includes(k)], [v.got, Number.isSafeInteger]].every(([a, good]) => Array.isArray(a) && a.length === 4 && a.every(b => Array.isArray(b) && b.length === n && b.every(good)))))) && (x.mates === undefined || (Array.isArray(x.mates) && x.mates.length === 3 && x.mates.every(Number.isSafeInteger))) && (x.field === undefined || (Array.isArray(x.field) && x.field.length === T.field && x.field.every(Number.isSafeInteger))) && (x.places === undefined || (Array.isArray(x.places) && x.places.length <= T.deskSlots && x.places.every(v => int(v, 1, T.field + 1)))) && all(x.price, v => int(v, 1)) && all(x.hist, h => Array.isArray(h) && (h.length === x.step + 1 || h.length === x.step + 1 + T.deskPast) && h.every(v => int(v, 1))) &&
      all(x.mood, Number.isFinite) && all(x.z, Number.isFinite) && all(x.p, v => v >= 0 && v <= 1) && all(x.pos, v => [-1, 0, 1].includes(v)) && all(x.last, Number.isSafeInteger) &&
      Array.isArray(x.tips) && x.tips.every(t => int(t.t, 0, n - 1) && int(t.src, 0, C.desk.sources.length - 1) && typeof t.up === 'boolean' && int(t.line, 0, 2))));
  }
  function parse(text) {
    let s;
    try { s = JSON.parse(text); } catch (e) { return null; }
    if (s && s.thr && s.thr.count > T.thrEvery) s.thr.count = T.thrEvery; // saves from when THR moved every 5 days
    if (s && Array.isArray(s.done)) s.done = s.done.map(x => x === 'shift' ? 'plan' : x); // the cafe mission was replaced
    if (s && s.me !== undefined && !(s.me && ['m', 'f'].includes(s.me.look) && s.me.name && cleanName(s.me.name) === s.me.name)) delete s.me; // asked again
    if (s && s.seen === undefined) s.seen = []; // saves from before headlines were dealt like cards
    if (s && s.plans === undefined) s.plans = []; // saves from before investment plans
    if (s && !(Number.isFinite(s.base) && s.base > 0)) s.base = 1000;
    if (s) { if (s.job === undefined) s.job = false; if (s.home === undefined || s.home === false) s.home = ''; if (s.mort === undefined) s.mort = null; if (s.lets === undefined) s.lets = []; if (s.box === undefined) s.box = 0; if (s.idx === undefined) s.idx = null;
      if (s.mort && s.mort.from === undefined && s.mort.loan > 0 && s.mort.rate > 0 && C.homes.some(x => x.id === s.home)) { s.mort.pay = dayPay(s.mort.loan, s.mort.rate, s.home); s.mort.missed = 0; s.mort.from = s.day + 1; } // from when it was paid by the week
      const ok = x => x && Number.isSafeInteger(x.d) && Number.isSafeInteger(x.n) && KINDS.includes(x.k); if (!Array.isArray(s.book) || !s.book.every(ok)) s.book = []; } // the statement is only a record, it never costs the run
    if (s && s.desk === undefined) s.desk = { rank: 0, profit: 0, warn: 0, back: 0, shift: null, trial: null, places: [] }; // saves from before the bank desk
    if (s && s.desk && s.desk.trial === undefined) s.desk.trial = null;
    if (s && s.desk && s.desk.places === undefined) { if (s.desk.rank === 2) s.desk.rank = 3; delete s.desk.log; s.desk.places = []; }
    if (s && s.desk && !(s.desk.best >= s.desk.rank)) s.desk.best = s.desk.rank; // the highest rank so far
    if (s && s.mkt === undefined && s.price) { s.mkt = { mood: 'bull', wild: 1, fair: { BRD: s.price.BRD, ZAP: s.price.ZAP, GLM: s.price.GLM }, flow: { BRD: 0, ZAP: 0, GLM: 0 } }; s.k = { BRD: [], ZAP: [], GLM: [], IDX: [] };
      const h = s.hist, old = h && h.BRD ? h.BRD.reduce((m, x, i) => i ? m * (1 + COMPANIES.reduce((a, t) => a + h[t][i] / h[t][i - 1] - 1, 0) / 3) : m, 1) : 1; if (old > 0) s.base *= old / market(s).pop(); } // from before candles, when the three counted the same in the index. Its level today stays
    if (s && s.rentUp === undefined) s.rentUp = 0; // from before rent grew
    if (s && s.fund === undefined) s.fund = null;
    if (s && s.food === undefined) { s.food = 100; s.traits = { fit: 0, charm: 0, calm: 0 }; s.auto = null; } // from three ranks to seven: the old top rank keeps its rooms and gets its own office
    if (s && s.today && s.today.met === undefined) s.today.met = C.desk.sources.map(() => !!s.today.lab); // from when Research knew everybody
    if (s && s.desk && s.desk.right === undefined) s.desk.right = C.desk.sources.map(x => x.right); // from when it never changed
    const int = (x, lo, hi) => Number.isSafeInteger(x) && x >= lo && x <= (hi === undefined ? Number.MAX_SAFE_INTEGER : hi);
    try {
      const good =
        s.v === VERSION && ['play', 'free', 'won', 'lost'].includes(s.phase) &&
        int(s.rng, 0) && int(s.day, 1) && int(s.cash, 0) && int(s.debt, 0) && int(s.rent, 0) &&
        int(s.rentIn, 1, T.rentEvery) && int(s.strikes, 0, 2) && s.rentMod > 0 && s.rentMod <= 2 &&
        ['instinct', 'nerve', 'tongue'].every(k => int(s.skills[k], 0, 5)) &&
        TICKERS.every(t => int(s.price[t], 1) && Array.isArray(s.hist[t]) && s.hist[t].length > 0 && s.hist[t].every(x => int(x, 1)) &&
          (!s.pos[t] || (int(Math.abs(s.pos[t].qty), 1) && int(s.pos[t].cost, 0)))) &&
        ['bull', 'bear'].includes(s.mkt.mood) && s.mkt.wild >= 0.5 && s.mkt.wild <= 2 && COMPANIES.every(t => s.mkt.fair[t] > 0 && Number.isFinite(s.mkt.fair[t]) && Math.abs(s.mkt.flow[t]) <= 1) &&
        [...COMPANIES, 'IDX'].every(t => Array.isArray(s.k[t]) && s.k[t].length <= T.candles && s.k[t].length < s.hist.BRD.length && s.k[t].every(c => Array.isArray(c) && c.length === 4 && c.every(x => int(x, 1)) && c[1] >= c[2])) &&
        int(s.thr.viewers, 1) && int(s.thr.count, 1, T.thrEvery) && Array.isArray(s.thr.deck) &&
        s.thr.deck.every(i => int(i, 0, C.posts.length - 1)) &&
        int(s.thr.post.viewers, 1) && Array.isArray(s.thr.post.lines) && s.thr.post.lines.every(x => typeof x === 'string') &&
        (s.thr.post.custom === true || int(s.thr.post.id, 0, C.posts.length - 1)) &&
        [null, 'up', 'down'].includes(s.thr.guess) &&
        COMPANIES.every(t => s.today.p[t] >= 0 && s.today.p[t] <= 1 && Number.isFinite(s.today.z[t])) &&
        TICKERS.includes(s.today.news.t) && typeof s.today.news.text === 'string' && typeof s.today.news.src === 'string' &&
        (!s.today.event || int(s.today.event.id, 0, C.events.length - 1)) &&
        s.eventDeck.every(i => int(i, 0, C.events.length - 1)) &&
        s.pending.every(x => int(x.day, 1) && int(x.cash, 0) && typeof x.text === 'string') &&
        (s.mort === null || (s.home !== '' && int(s.mort.loan, 1, homeValue(s)) && s.mort.rate > 0 && s.mort.rate < 0.05 && int(s.mort.pay, 1) && int(s.mort.missed, 0, T.mortMiss - 1) && int(s.mort.from, 1, s.day + 1))) &&
        deskOk(s.desk, int) && Array.isArray(s.today.met) && s.today.met.length === C.desk.sources.length && s.today.met.every(v => typeof v === 'boolean') && (s.desk.trial === null || (!s.job && int(s.desk.trial.end, s.day, s.day + T.trialDays - 1) && Array.isArray(s.desk.trial.line) && int(s.desk.trial.line.length, 1, T.trialDays * T.deskSlots + 1) && s.desk.trial.line.every(Number.isSafeInteger))) && typeof s.job === 'boolean' && (s.home === '' || C.homes.some(x => x.id === s.home)) && Array.isArray(s.plans) && s.plans.length <= T.planMax && Array.isArray(s.lets) && new Set(s.lets).size === s.lets.length && s.lets.every(id => id !== s.home && C.homes.some(x => x.id === id)) &&
        int(s.box, 0) && int(s.rentUp, 0, T.letMost) && int(s.food, 0, T.foodMax) && !!s.traits && Object.keys(C.traits).every(k => int(s.traits[k], 0)) && autoOk(s.auto) && (s.fund === null || (int(s.fund.v, 1) && int(s.fund.put, 0) && int(s.fund.paid, 0) && mixOk(s.fund.mix))) && (s.idx === null || ([1, -1].includes(s.idx.dir) && T.idxLev.includes(s.idx.lev) && int(s.idx.stake, 1) && s.idx.from > 0 && Number.isFinite(s.idx.from) && int(s.idx.day, 1, s.day))) && s.plans.every(x => { const k = C.plans.find(y => y.id === x.id); return k && int(x.amount, T.planMin) && int(x.day, s.day, s.day + k.days); }) &&
        s.done.every(id => [...C.missions, ...C.missions2].some(m => m.id === id)) && Array.isArray(s.seen) && s.seen.every(i => int(i, 0, C.news.length - 1)) && s.did && typeof s.did === 'object' &&
        ['peak', 'trading', 'streak', 'best', 'worst', 'bestDay', 'worstDay', 'rentPaid', 'repaid', 'guesses', 'guessesRight'].every(k => Number.isSafeInteger(s.stats[k])) &&
        (playing(s) || (s.end && int(s.end.day, 1) && int(s.end.worth, 0)));
      if (!good) return null;
      if (!s.daily) setDaily(s); // saves from before daily missions
      // The performance line is only a picture. If it is missing or wrong, start it again today and keep the run.
      const k = s.track;
      if (!(k && Array.isArray(k.w) && int(k.from, 1) && k.w.length > 0 && k.w.every(x => int(x, 0)) && k.from + k.w.length - 1 === s.day)) s.track = { from: s.day, w: [made(s)] };
      if (!int(s.eve, 0)) delete s.eve;
      const l = s.log, ids = C.daily.map(d => d.id);
      return Array.isArray(s.daily) && s.daily.length <= 2 && s.daily.every(d => ids.includes(d.id) && int(d.reward, 1, 100000) && int(d.target, 0, 100000) && typeof d.done === 'boolean') &&
        l && int(l.trades, 0) && int(l.repaid, 0) ? s : null;
    } catch (e) { return null; }
  }

  return {
    T, TICKERS, COMPANIES, C, market, cleanName, NAME_MAX,
    hunger, level, traitLevel, foodNight, deskWarn, deskShare, things, menu, feastOk, eat: booked('food', eat), train, setAuto, chapter, allDone, fundOpen, fundPays, fundValue, fundPut: booked('fund', fundPut), fundTake: booked('fund', fundTake), fundMix, meet, hiding, index, busy, planRoom, deskPlace, KINDS, letsValue, letRent, letPay, saveCut, mortRate, refinance, dayPay, dayInterest, dueIn, short: booked('trade', short), shortOf: short0, collect: booked('let', collect), sellLet: booked('home', sellLet),
    newGame, nextDay: booked('event', nextDay), choose: booked('event', choose), choiceState, eventOf, fill, scaleCash, eventCash, idxValue, idxMax, idxOpen: booked('trade', idxOpen), idxClose: booked('trade', idxClose),
    buy: booked('trade', buy), close: booked('trade', close), closeAll: booked('trade', closeAll), rentPlan, sellForRent: booked('trade', sellForRent), maxAdd, canTrade, repay: booked('debt', repay), invest: booked('plan', invest), work: booked('cafe', work), shiftPay, broke, night, shut, toEvening, noShift, access, meetChair, seeLab, missionList, startTrial: booked('test', startTrial), trialPnl, startShift, setDesk, deskNext: booked('desk', deskNext), deskOdds, deskSize, deskPart, deskBase, deskShare, buyHome: booked('home', buyHome), homeTerms, payLoan: booked('loan', payLoan), homeCost, homeValue, upgrade: booked('skill', upgrade), skillCost, instinct,
    guess, scan, clueText, peekText, setCreatorPost, activeMissions, keepPlaying,
    worth, locked, tied, made, posValue, capShare, rentNow, interestNow, thrPrice, playing, serialize, parse
  };
})();

if (typeof module !== 'undefined') module.exports = Engine;
