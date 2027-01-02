/* Game rules. No screen code in here, so the browser and the simulator run the same game.
   All money is whole cents. Every random roll uses the seed stored in the save,
   so reloading the page cannot re-roll a bad day. */

const Engine = (function () {
  const C = typeof SG_CONTENT !== 'undefined' ? SG_CONTENT : require('./content.js'), CUPS = typeof SG_CUPS !== 'undefined' ? SG_CUPS : require('./cups.js'), FACE = typeof Face !== 'undefined' ? Face : require('./face.js'), AF = typeof Gear !== 'undefined' ? Gear : require('./gear.js');
  if (!C.achievements.some(a => a.g)) { for (const a of C.achievements) { a.g = a.hidden ? 'hide' : CUPS.OLD[a.id]; const f = CUPS.FAR[a.id]; if (f) Object.assign(a, { goal: f[0], far: f[1], money: !!f[2] }); } C.achievements.push(...CUPS.list); } // the later ones, see js/cups.js

  const VERSION = 1;
  const TICKERS = ['BRD', 'ZAP', 'GLM', 'HOM', 'AUR', 'THR'];
  const COMPANIES = ['BRD', 'ZAP', 'GLM', 'HOM', 'AUR'], CORE = COMPANIES.slice(0, 3), CALM = ['BRD', 'HOM']; // CORE: the first three, somebody in debt can trade no others. All five make the index. HOM pays its owners every week, AUR goes against the market

  /* ---------- tuning ---------- */
  const T = {
    startCash: 50000,
    startDebt: 1000000,    // was half of this for a while. The daily missions help beginners now. Runs that had started keep their own debt
    rent: 15000,
    rentEvery: 7,
    rentStep: 2500,        // rent rises $25 each time it is due
    lateFee: 2500,
    power: { '': 1000, walkup: 3000, sea: 10000, peak: 40000 }, powerEvery: 3, // electricity by home. Not paid = no computer and no TV, never the end of the run
    feePart: { walkup: 0.02, sea: 0.04, peak: 0.06 }, feeMost: { walkup: 1000000, sea: 10000000, peak: 100000000 }, // the management fee of the home you live in: this part of your money, up to this much. Paid together with the electricity
    interest: 0.05,        // added to the debt every rent day
    borrowFee: 2,          // borrowing for an event choice puts twice its price on the debt
    thrEvery: 1,           // days between THR results
    rideRich: [[100000000, 2], [1000000000, 5], [10000000000, 10], [100000000000, 20]], // the garage charges the rich more: from $1M, $10M, $100M and $1B
    rideDown: 0.2, rideParts: 10, rideRate: 0.03, rideLoanFrom: 1500000, // on credit: part paid now, number of parts, interest every 7 days, and the cheapest one the bank lends for
    rideEvery: 7, rideBack: 0.5, // maintenance every 7 days; sold again for half
    riderDay: 2, riderFree: 6, riderRich: 1e7, // deliveries a day, every sixth one is free, and from $100,000 on the price grows with the root of your worth
    thrFirstViewers: 260,   // what the account usually gets on day 1
    thrBase: [70, 105, 160, 430, 850, 7000], thrWide: 0.45, // viewers by kind of post, and how far a normal night strays from it
    thrLuck: 0.09, thrBoost: [4, 12], thrDrop: [4, 9], // chance that something odd lifts or sinks any post, and how much
    thrViral: 8, thrFans: 0.22, thrFade: 0.95, thrFansMax: 60, // a post this many times over the usual brings new people who stay: every later post is seen by more. They drift away slowly
    thrGrowMax: 60, thrStep: 1.18, thrHome: 5, thrPullHome: 0.02, thrAir: 0.035, thrShake: 0.03, thrTurn: 0.1, // fame comes and goes. The account is in or out of fashion (thrAir a night, up or down), and that turns about every ten nights. A hit lifts it a step, but in the long run it is pulled to thrHome times the start, so nothing is for good
    offRate: 0.01, offHours: 24, offMin: 0.5, // while the player is away in real life: 1% of the worth after 24 hours, less for less, and nothing more after that. Under half an hour is not away
    saveMost: 50000, weekDays: 7, putAside: ['trade', 'peer', 'fund', 'plan', 'back', 'home', 'debt'], // one statement a week. These only move money, so they are not income and not spending
    thrLoyal: 150, // people who look at every post, however dull. They grow with the account, so quiet nights climb too: 100, a hit, 500, a hit, 1,000
    thrPull: 0.3,          // how much of tonight's result counts in the account's usual number. The price follows that number
    eventChance: 0.6,
    eventGrowth: 0.03,     // event dollars grow 3% of base per day...
    eventGrowthMax: 2.2,   // ...up to this multiple...
    eventWorth: 5000,      // rich people get their own events: ${50} in those is 1% of your free money. today.k = free dollars / this
    eventPoor: 4,          // from this k on, the student troubles stop
    idxLev: [1], idxOld: [2, 5, 10, 20, 30], idxNight: 0.02, // the index counts once, no leverage since v298. idxOld: bets from before run on until they are closed. How far the index goes on a usual night (measured: 2.2%)
    idxCap: 0.1,          // at most this part of your worth on the index with no Nerve, and 1% more for every level
    idxStop: 0.1,          // closes itself when this part of the stake is left
    idxTouch: 0.3,         // the closing line: this far the wrong way, divided by the leverage. x30 = 1%. Touching it during the day is enough. Without leverage it closes when nothing but idxStop is left
    cap: [0.4, 0.55, 0.7, 0.8, 0.9, 1],
    thrCap: [0.05, 0.1, 0.2, 0.3, 0.4, 0.5], // THR can move several times over in one night, so its limit is lower...
    thrMost: 20000000, thrPart: 0.05, // ...and nobody can have more in it than $200,000 or 5% of their worth, whichever is bigger
    // Wealth tax. [from this much, this part of what is above it], every 7 days. The homes you own do not count.
    tax: [[100000000, 0.1], [1000000000, 0.15], [10000000000, 0.2]], taxEvery: 7,
    thrMin: 10000,         // ...but $100 of it is always allowed, or a new player could not buy one share
    shortLevel: 3,
    shortStop: 0.1,        // short closes itself when 10% of the money behind it is left
    rentCut: [0, 0.1, 0.18, 0.26, 0.34, 0.42],
    // The price model. A night's move (log) = day size x (lean + luck). lean decides the chance to rise: P(up) = normal(lean).
    // Every company has a fair price that grows with the market. The real price wanders around it and is pulled back.
    grow: { bull: 0.023, bear: -0.049 }, moodEnd: { bull: 0.03, bear: 0.065 }, // since v300: a bull market of 26 nights and a bear market of 14, on average. Still about +0.4% a night over a long time. Before
    fairMax: 100,          // the fair price stops growing at this many times the first price
    size: { BRD: 0.017, ZAP: 0.1, GLM: 0.05, HOM: 0.014, AUR: 0.035 }, sizeNews: { BRD: 0.035, ZAP: 0.14, GLM: 0.17, HOM: 0.035, AUR: 0.09 }, sizeTip: { BRD: 0.18, ZAP: 0.28, GLM: 0.28, HOM: 0.16, AUR: 0.22 }, tipMin: { BRD: 10, ZAP: 15, GLM: 15, HOM: 10, AUR: 13 }, // an inside tip is rare, about once a week, but then the price jumps: never less than tipMin percent
    // a normal day's move, before wild or calm times
    turnSeen: 4, // a new bull or bear market is news to everybody after this many nights
    turnEyes: [[5, 1], [8, 2], [12, 3]], // Market Instinct from this level notices it so many nights before the news. The mood tool of the bank: 3. Never before it turns: leaving a bull market early costs more than it saves
    share: { BRD: 0.38, ZAP: 1.8, GLM: 1.5, HOM: 0.3, AUR: -0.2 }, ownGrow: { AUR: 0.002, HOM: 0.003 }, against: { AUR: -0.5 }, // how much of the market's growth each one gets, what one grows by itself, and who goes against the luck of the others
    paySteps: 8, payStep: 0.002, // HOM is for the long run: every payout you stay for adds this much to the next ones, this many times at most. Measured, payouts included: after 28 days 28% have lost, after 100 days 8%, the middle one has +85%
    bearPay: { bond: .5, reit: .5 }, // in a bear market these ETFs pay this part
    payout: { HOM: 0.012 }, payEvery: 7, // this part of the shares' worth in cash, every week, to whoever holds them that night
    fresh: { HOM: 14, AUR: 14 }, // how often they are in the news
    weight: { BRD: 0.2, ZAP: 0.2, GLM: 0.2, HOM: 0.2, AUR: 0.2 }, slow: 0.6, wasIdx: { weight: { BRD: 0.4, ZAP: 0.3, GLM: 0.3 }, slow: 0.45 }, // since v300 all five count the same. wasIdx: the days before that, s.five days of the history are new. Measured: +0.50% a night as before, 3.0% up or down instead of 3.3%. Before: // the index: the three count nearly the same, and it moves at a bit under half their speed. Without that a 30 times bet wins 47% a night on average, because you never lose more than the stake
    together: 0.45,        // how much of the luck is shared by all companies
    secret: { BRD: 0.35, ZAP: 1.1, GLM: 0.35, HOM: 0.35, AUR: 0.5 }, // what only a good Instinct can see
    pull: { BRD: 6, ZAP: 1.2, GLM: 1.6, HOM: 6, AUR: 2 },       // lean per 100% away from the fair price
    trend: { BRD: 0.28, ZAP: 0.36, GLM: 0.42, HOM: 0.28, AUR: 0.36 },           // a price above its 10-day average tends to go on rising, below it to go on falling. So the line on the chart tells the truth
    macd: { BRD: 0.2, ZAP: 0.3, GLM: 0.34, HOM: 0.2, AUR: 0.3 }, macdFrom: 20, // a price gaining speed tends to go on. Needs 20 days of prices
    heat: { ZAP: 0.4, GLM: 0.4, AUR: 0.4 }, // bought or sold too much: the trend stops and it tends to turn
    follow: 0.3,           // a busy day tends to go on, a quiet one tends to turn back
    moveMax: 0.7, candles: 40, steps: 16,
    analystNoise: 0.3,
    instinctNoise: [null, 0.18, 0.13, 0.08, 0.04, 0],
    brokeAt: 20000,        // with less than this in reach, the game points you to the cafe
    brd: [[0, 1], [5, 1.2], [15, 1.5], [30, 2], [60, 3]], // the cafe: after this many shifts you move up, and this is what your pay is times
    shiftPay: 40,          // dollars, grows with the day like event money. After it you are too tired to trade
    deskStar: [0.45, 0.75], deskPast: 30, deskMa: 24, deskOld: 12, trialDays: 7,          // the bank test: this many days...
    trialGoal: 0.1,        // ...to make this part of the bank's money...
    trialDrop: 0.1,        // ...without ever being this far below the start
    trialFee: 10000,       // given back when you pass, lost when you fail
    trialWait: 3,          // days before you may try again
    desk: [2000000, 5000000, 10000000, 20000000, 40000000, 70000000, 100000000], // the bank's money you trade with, by rank
    field: 99,             // made-up players on the same prices. You are number 100
    fieldTop: [10, 10, 10, 10, 10, 10], // end one day among this many best, with a profit, and you move up
    fieldSkill: [0.05, 0.1, 0.14, 0.2, 0.25, 0.3, 0.35], // part of them that knows what it is doing, by rank
    homeRank: 5, // the two highest ranks may work from home, everybody else has to go out
    sleuth: { right: 0.8, fee: 0.01, least: 50000, rest: 5 }, // the private detective: how often right, the price as a part of your worth, at least $500, and one job every five days
    mk: { free: 1e7, part: 30, least: 1e4, most: 40, parts: [25, 50, 100] }, // the player market: under this worth only this part of it may go in, the least you buy for, how many at once
    fund: { n: { tea: 1, robot: 2, game: 3 }, day: 3, par: [0, .08, .12, .18], up: [0, .05, .085, .14], down: [0, .08, .17, .3], most: [0, .04, .08, .15], damp: .7, keep: 60, last: 10, lock: 3, shut: 3, least: 1e5, tests: 3 }, // your listed fund: sectors at once, rounds a day, the target, how much of a gain or a loss reaches the share price, the most one round adds, how much slower a dear share climbs, candles kept, rounds remembered, days new money stays in
    co: { from: 1e8, least: 2e7, parts: [10, 25, 50], sell: [10, 25, 40], price: [-20, 0, 20], days: 3, night: 40, ask: { fund: [30, -5], tv: [40, 0], greed: [-30, 20], cut: [30, -15] }, news: 0.17, newsRest: 4, newsOwn: .6, newsGap: 8, tv: 0.025, tvWorks: 0.6, tvBad: -10, dump: 0.06, enough: 70, cut: 0.05, pop: 0.2, flop: 0.9, quit: 0.95, hold: 10, votes: 10, rest: 7, haggle: 0.04, keep: 60 }, peer: { pots: [2, 5, 10], parts: [25, 50, 100], least: 1e6, buy: 1e4, most: 10, hold: 3, keep: 30, start: 10000 }, hall: { from: 1e9, fee: .01, push: .08, back: .025, nights: 3, heat: 35, cool: 8, safe: 20, risk: .3, fine: .15, stop: 3, news: 3, part: .02, rest: 4, gift: .0025, giftMost: 5e8, tax: .1, wine: .003, wineLeast: 5e6 }, // your own company: the worth you need, the least you put in, parts of your cash, parts you can list, price against the real value, nights the order book is open, orders a normal night brings (% of what you sell), the exchange's part, the most a new share jumps, what a failed listing leaves, what you get when you sell everything at once, days before the next one, what one haggle adds, days on the chart
    book: { cut: 0.2, fee: 0.04 }, // the accountant: a fifth off the wealth tax, legal, never caught. The fee is a part of the bill
    aide: { days: 5, fee: 0.005, least: 100000 }, // the assistant: for some days the chances you see are the real ones, with all news and charts in them
    law: { fee: 0.005, least: 200000, credit: 6, rest: 14 }, // the lawyer: back to work at once, a better rating, and no questions for two weeks
    dodge: { cut: 0.5, caught: 0.3, fine: 0.5, fee: 0.1 }, // the creative accountant: half the wealth tax, but three in ten times you pay all of it and half again. The fee is a tenth of the bill
    wireRight: 0.72, // how often the bank's morning report is right
    insideRank: 4, inside: 0.4, insideRest: 5, insideWait: 7, // from this rank on people tell you things. What they say always happens
   
    play: { size: 1, stop: 2, flash: 3 }, // the rank that adds each new way to play at the desk
    chips: 6, chipMax: 4,  // the bank's money is split in this many parts. Two on each stock unless you move them, never more than this on one
    bars: 6, ticks: 60, sway: 0.031, // every hour at the desk is a real path: this many candles, each made of this many small steps
    stopMin: 0.005, stopMax: 0.08, // where your stop-loss and take-profit lines may stand. Touch one and you are out at that price
    read: { ma: 0.2, vol: 0.45, rsi: 1, vwap: 0.35, mood: 0.3, macd: 0.6, shape: 0.45 }, deskShape: 0.65, // how strongly each chart tool moves the real chance at the desk, in log odds: 0.2 = 55%, 1 = 73%, all of them together 90%. shape: a famous picture, like a double bottom, everybody can see it. deskShape: how often the day starts with one. When RSI speaks, only RSI counts: the price went too far
    tipKeep: [1, 0.9, 0.75, 0.6, 0.5, 0.45, 0.4], // the higher you stand, the less the people around you know that you do not
    flash: 0.7, flashJump: [0.015, 0.035], // how often a shift has breaking news, and how far the price jumps at once
    flashRight: [0.78, 0.58, 0.3], // how often the price goes on the same way after: the exchange, the news wire, a forum
    ownRoom: 4,            // from this rank on you trade in your own office
    deskWage: [0, 25000, 60000, 150000, 400000, 1000000, 2500000], // the bank's pay for a day at each rank, in cents, never less than a cafe shift
    deskTop: 30000000000, // the head trader's money grows with every win, up to this ($300,000,000: a good week then pays about the wealth tax on $100,000,000)
    deskShare: 0.1,        // your part of a winning shift...
    deskTongue: 0.02,      // ...plus this for each Silver Tongue level
    deskKeep: [100, 70, 60, 50, 40, 35, 30], // end the day below this place and you drop a rank at once, by rank. The lowest rank has nowhere to fall
    warnMost: 3, warnTop: 10, warnClean: 3, // the head trader: this many days under the red line and you drop, and this many days in the top ten take one warning away
    deskRest: 3,           // this many days in a row without a shift at the bank and you drop a rank. The lowest rank has nothing to lose
    keepCalm: 1, // places more for each of the first five levels of Calm
    foodMax: 100, foodNight: 30, foodLow: 40, foodOut: 15, // 100 is full and nothing goes over it: three days without food at most, four for the very fit. Below low: Instinct -1. Below out: every ability -1
    foodRich: 0.01,        // meals up to this part of your free money are on the menu
    // After level 5 every ability opens something new, and it grows with what you own.
    senseGap: [[6, 7], [8, 6], [10, 5], [15, 4], [20, 3], [50, 2]], // Market Instinct: every so many days you are sure about one company. The day itself is an ordinary one, only you know which way
    nerveThr: 0.05, nerveThrPart: 0.005, thrPartMost: 0.15, nerveIdx: 0.01, idxCapMost: 0.7, // Nerve: more room in THR and on the index
    talkLoan: 0.04, talkLoanMost: 0.6, talkBill: 0.02, talkBillMost: 0.3, talkLet: 0.05, talkLetMost: 1, // Silver Tongue: cheaper loans, smaller electricity and wealth tax bills, tenants who pay more
    tenant: { hearts: 6, liked: 2, step: 5 }, // six hearts with a tenant = 1 ability point. The answer they like gives two hearts, the other one. A level costs one point more every five levels
    skillMax: 100, skillFrom: 500000, skillUp: 1.8, skillEasy: [15, 1.25], skillLong: [40, 1.15], // abilities go on after level 5: level 6 costs this many cents, every next one this many times more. From level 15 on the steps are smaller, from level 40 on smaller again. There is always a next level worth having: nothing stops, it only grows slower
    easy: { trade: 1, work: 1, food: 0.5, most: [20, 20, 10], extra: 20, more: [20, 50, 80], rest: 10 }, // each ability looks after one bar: every level after 5 takes this much off what the first deal, a shift and a night cost, 20 at most (10 for food). At level 'extra' it opens something money cannot buy
    skillPay: 0.2, skillDesk: 0.1, skillShare: 0.01, fitPay: 0.05, fitSave: 0.02, fitMore: 0.01, fitMost: 0.25, // fitness: this part of a loss on your own shares comes back, for each level
     charmMore: 0.005, calmMore: 0.5, // what each level after 5 adds
    traitAt: [5, 15, 35, 70, 120], traitDay: 3, // points for each level; one thing counts this many times a day
    fundAt: 10000000,      // worth that opens the portfolio, in cents ($100,000)
    fundMin: 100000,       // smallest amount to put in
    bouts: 3, // battles in one day at the bank. The wage comes once, every battle pays its own bonus. What the head trader's money grows by is that part of a full day's
    deskSlots: 4, duoSec: 30,          // decisions in one shift
    bodyLow: 40, sleepBack: 30, sleepHungry: 15, tiredPay: 0.7, tiredHours: 2, dullStake: 0.5, // tried out on five ways to play: whoever looks after nothing is low after 3 to 5 days, one delivery a day at most keeps everybody going
    // 0 to 100, below 40 is low for all three. Hungry: a night gives only half back. Tired: two activities less, work pays 70%. No spirit: half the stake in one deal, Instinct -1
    dayHours: 6, shiftHours: 4, // free hours in a day. A shift takes four, a swim, the piano or a bath takes one
    mortRate: 0.008,       // home loan interest a week...
    mortTongue: 0.0008,    // ...less this for each Silver Tongue level...
    mortJob: 0.001,        // ...and less this if you work at the bank
    mortChair: 0.001,      // cheaper again once the chairman knows you
    mortJobDown: 0.8,      // bank staff pay only this part of the normal down payment
    mortMiss: 5,           // miss this many days in a row and the bank sells the home
    mortFee: 0.1,          // a missed payment costs this part extra
    mortSale: 0.9,         // then the bank sells the home for this part of its price
    /* Credit rating: 0 to 100 points, everybody starts at 60. Money locked at the bank adds to it while it is locked.
       grades = [from, name, part of all loan interest it takes away (below zero: adds), the first payment times this]. */
    creditStart: 60, creditLock: [[0.05, 10], [0.1, 20], [0.2, 40]], lockWas: [[500000, 10], [2000000, 20], [10000000, 40]], creditPays: 85, creditMiss: 12, creditRide: 8, // creditLock: this part of all you own, locked at the bank, and what it adds. lockWas: the sums that counted before, still good for plans from then. Paying on time lifts it no higher than creditPays
    grades: [[95, 'AAA', 1, 0.5], [80, 'AA', 0.5, 1], [70, 'A', 0.25, 1], [50, 'B', 0, 1], [30, 'C', -0.3, 1.2], [0, 'D', -0.6, 1.5]],
    /* Margin: the bank lends you a part of what a purchase costs. times: how much you can buy for your own money, by credit rating. rate: interest a week, before the rating and Silver Tongue make it cheaper.
       call: when what is yours falls under this part of the shares' worth, the bank sells them. */
    margin: { from: 3, times: { AAA: 2, AA: 1.8, A: 1.6, B: 1.4, C: 1.2, D: 1 }, rate: 0.03, least: 0.005, call: 0.25, steps: [1, 1.2, 1.4, 1.6, 1.8, 2], bear: { rate: 2, less: 0.2 } },
    /* Fund milestones of the abilities. fake: false rises are marked in your own session. warn: seconds before a fall you are told, at these levels. calm: a fall comes this much less often for every level after 20.
       half: a losing session of your fund counts half, once a day, twice at the second level. ceo, ceoUp: more CEO bonus, for every level after 20 and at these levels. free: no fee when you sell your own shares. open: your own new money is not locked. gear: more margin, at these levels. cheap: margin interest halves. */
    peak: { from: 20, fake: 25, warn: [30, 40, 60], calm: .01, calmMost: .6, half: [25, 40], open: 30, gear: [[20, .2], [50, .5]], cheap: 20, free: 25, ceo: .01, ceoUp: [30, 50, 80], ceoStep: .1, tax: 40, taxOff: .1, prize: .002 },
    probe: { C: 0.08, D: 0.2, rest: 7 }, // each morning: the chance that the bank asks questions, and the days of peace after it
    labFee: 0.003, labLeast: 20000, labUp: 40, labBack: 3, // the failed experiment: this part of your free worth, at least $200
    /* What Glimmer Labs sells over the counter. fee: a part of your free worth. The capsule: hours. The ball: days of rest, and the price moves only from..to on a night it has seen,
       so it is always right but never the way to a huge jump. The spray: how many fit in your bag. */
    portal: 1000000000, // the portal of Glimmer Labs, once
    gear: { clock: { fee: 0.0015, least: 5000, hours: 3 }, ball: { fee: 0.005, least: 5000, rest: 5, from: 0.01, to: 0.03, low: 300 }, spray: { fee: 0.003, least: 10000, most: 2 } },
    letRate: 0.05,         // daily rent from a home you let out, as part of its price...
    letStep: 0.05, letMost: 20, // ...and this much more for every day you picked it up yourself, up to double
    planShare: 0.4, planFree: 100000, // at most this part of your worth can be locked, but $1,000 is always allowed
    planMax: 20,           // investment plans at the same time
    planMin: 1000,         // smallest investment, $10
    dailyWorth: 1500,      // daily mission money = its base x (money built / this). A $25 mission pays about 1.7% of it
    newbie: 6, newbieAll: 300, // in debt there are three daily missions, they pay this many times more, and doing all three pays this on top
    richGoal: 1e11,        // $1,000,000,000
    lateReward: 0.005,     // a mission of a later chapter pays at least this part of what you built
    dailyMax: 500,         // and never more than this many times
    base: { BRD: 100, ZAP: 260, GLM: 160, HOM: 90, AUR: 140 } // shares traded on a normal day, in thousands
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
    if (p.qty > 0) return p.loan ? Math.max(0, p.qty * s.price[t] - p.loan) : p.qty * s.price[t]; // bought with the bank's money: what you owe on it is not yours
    return Math.max(0, 2 * p.cost + p.qty * s.price[t]); // short: money behind it, plus gain or minus loss
  }
  const locked = s => s.plans.reduce((n, x) => n + x.amount, 0); // in investment plans, cannot be touched yet
  const homeValue = s => s.home ? C.homes.find(x => x.id === s.home).price * 100 : 0;
  const priceOf = id => C.homes.find(x => x.id === id).price * 100;
  const fundValue = s => s.fund ? s.fund.v : 0;
  const letsValue = s => s.lets.reduce((n, id) => n + priceOf(id), 0); // homes you own and rent out
  const letRent = id => Math.round(priceOf(id) * T.letRate / 100) * 100;
  const letPay = (s, id) => Math.round(letRent(id) * (1 + T.letStep * s.rentUp) * (1 + talkLet(s)) * (1 + af(s, 'rent')) / 100) * 100; // what the tenant pays tonight
  const tied = s => locked(s) + letsValue(s) + homeValue(s) - (s.mort ? s.mort.loan : 0) + s.box + coValue(s) + peerValue(s) + mkValue(s) + optValue(s) + dtValue(s) - rideOwe(s); // yours, but it cannot pay anything today. Loans count against you
  // One bet on the whole market. dir 1 = rises, -1 = falls. The move counts lev times, and it can never cost more than the stake.
  const idxNow = s => { const h = index(s); return h[h.length - 1]; };
  const idxValue = s => { const x = s.idx; return !x ? 0 : Math.max(0, Math.round(x.stake * (1 + x.dir * x.lev * (idxNow(s) / x.from - 1)))); };
  // Bets since v242 (x.v): the day's candle only has to touch the line and the whole stake is gone. 4 = the line of today, 2 and 3 = the few from before it, further away
  const idxLine = x => x.from * (1 - x.dir * (x.v === 4 && x.lev > 1 ? T.idxTouch : 1 - T.idxStop) / x.lev);
  const dtLive = s => s.dt ? s.dt.l.filter(o => o.pay === undefined) : [], dtIn = s => dtLive(s).reduce((n, o) => n + o.cost, 0), dtValue = s => dtLive(s).reduce((n, o) => n + (o.now === undefined ? o.cost : o.now), 0); // day trades still open
  const optValue = s => s.opt ? s.opt.l.reduce((n, o) => n + (o.now === undefined ? o.cost : o.now), 0) : 0; // options on those funds, at their price of now
  // b.x: what one share really cost with the boss's bonus in it (account/boss-bonus.sql), b.entry is the same in whole cents
  const mkNow = b => Math.floor(b.cost * b.now / (b.x > 0 ? b.x : b.entry)), mkValue = s => s.mk ? s.mk.buys.reduce((n, b) => n + mkNow(b), 0) : 0; // shares in the funds of real players
  const betNow = b => Math.min(b.cost * 2, Math.floor(b.cost * b.now / b.entry)); // a share of a friend's company at most doubles
  const peerValue = s => !s.peer ? 0 : (s.peer.own ? s.peer.own.v : 0) + s.peer.buys.reduce((n, b) => n + betNow(b), 0);
  const coValue = s => s.co ? Math.floor(s.co.v * s.co.own / 100) : 0; // your part of your own company
  const worth = s => s.cash + tied(s) + idxValue(s) + fundValue(s) + TICKERS.reduce((n, t) => n + posValue(s, t), 0);
  /* Every part of the total last evening, and how it moved since. Money you put in or took out today is no gain and no loss: only the price counts.
     Cash is the exception, that is simply more or less than yesterday. */
  const snap = s => ({ cash: s.cash, at: Object.fromEntries(TICKERS.filter(t => s.pos[t]).map(t => [t, [s.pos[t].qty, s.price[t]]])), idx: s.idx ? [s.idx.from, idxValue(s)] : null, fund: s.fund ? [s.fund.v, s.fund.put] : null, co: s.co ? [s.co.v, s.co.put] : null, mk: Object.fromEntries((s.mk ? s.mk.buys : []).map(b => [b.id, b.now])), peer: Object.fromEntries((s.peer ? s.peer.buys : []).map(b => [b.id, b.now])), own: s.peer && s.peer.own ? s.peer.own.v : 0 });
  const snapOk = x => { const n = v => Number.isFinite(v), o = (m, f) => !!m && typeof m === 'object' && !Array.isArray(m) && Object.values(m).every(f), two = v => v === null || Array.isArray(v) && v.length === 2 && v.every(n); return !!x && typeof x === 'object' && n(x.cash) && two(x.fund) && n(x.own) && o(x.at, v => v !== null && two(v)) && two(x.idx) && two(x.co) && o(x.mk, n) && o(x.peer, n); };
  function moved(s, k) { // what this part would be at yesterday's prices, or null when nobody knows
    const x = s.evp, sum = (l, f) => l.reduce((n, b) => n + f(b), 0);
    if (k === 'homes') return homeValue(s) + letsValue(s); if (k === 'opt') return s.opt ? sum(s.opt.l, o => o.cost) : 0; if (k === 'dt') return dtIn(s);
    if (!x) return null; if (k === 'cash') return x.cash; if (k === 'fund') return Math.max(0, x.fund ? x.fund[0] + s.fund.put - x.fund[1] : s.fund.put);
    if (k === 'mk') return sum(s.mk.buys, b => x.mk[b.id] ? mkNow({ ...b, now: x.mk[b.id] }) : b.cost); if (k === 'peer') return (s.peer.own ? x.own || s.peer.own.v : 0) + sum(s.peer.buys, b => x.peer[b.id] ? betNow({ ...b, now: x.peer[b.id] }) : b.cost);
    if (k === 'co') return Math.max(0, x.co ? Math.floor((x.co[0] + s.co.put - x.co[1]) * s.co.own / 100) : Math.floor(s.co.put * s.co.own / 100));
    return sum(TICKERS.filter(t => s.pos[t]), t => { const p = s.pos[t], [q, was] = x.at[t] || [0, 0]; return q * p.qty <= 0 ? posValue(s, t) : p.qty > 0 ? Math.max(0, Math.min(q, p.qty) * was + Math.max(0, p.qty - q) * s.price[t] - (p.loan || 0)) : q === p.qty ? Math.max(0, 2 * p.cost + q * was) : posValue(s, t); }) + (s.idx ? x.idx && x.idx[0] === s.idx.from ? x.idx[1] : s.idx.stake : 0);
  }
  const made = s => worth(s) + s.stats.repaid; // what you built so far. Paying the debt is not a loss.
  // The market: what one dollar became, split over the three companies like the index. As far back as the price history goes.
  function market(s, old) {
    const n = s.hist.BRD.length, m = [1];
    for (let i = 1; i < n; i++) { const w = old || (i >= n - (s.five || 0) ? T : T.wasIdx); m.push(m[i - 1] * (1 + w.slow * Object.keys(w.weight).reduce((a, t) => a + w.weight[t] * (s.hist[t][i] / s.hist[t][i - 1] - 1), 0))); }
    return m;
  }
  // The same line in points: 1,000 on day 1. s.base remembers the level of the oldest day still kept.
  const index = s => market(s).map(v => v * s.base);
  // Hungry people think worse: the level an ability works at right now.
  const hunger = s => s.phase !== 'free' ? 0 : s.food < T.foodOut ? 2 : s.food < T.foodLow ? 1 : 0;
  // e = energy, m = spirit. What each thing costs or gives. You need the full price to start a swim or the piano.
  const BODY = { trade: { m: -40 }, pool: { e: -20 }, piano: { m: -20 }, bath: { m: 20 }, tv: { m: 10 }, air: { m: 10 }, bar: { m: 10 }, work: { e: -40, m: -10 } };
  const tired = s => s.phase === 'free' && s.body.e < T.bodyLow, dull = s => s.phase === 'free' && s.body.m < T.bodyLow;
  const canDo = (s, thing) => Object.entries(BODY[thing] || {}).every(([k, n]) => s.body[k] + n >= 0);
  const think = s => { if (!s.today.mind) { s.today.mind = true; spend(s, 'trade'); } }; // the first deal of the day tires the head, the rest are free
  function spend(s, thing) { if (s.phase === 'free') for (const [k, n] of Object.entries(bodyOf(s, thing))) s.body[k] = Math.max(0, Math.min(100, s.body[k] + n)); }
  const dayWage = (s, cents) => s.big && s.phase !== 'free' ? Math.round(cents * 1) : s.phase === 'free' ? Math.round(cents * (1 + T.fitPay * over(traitLevel(s, 'fit')))) : cents; // strong people earn more a day
  const stake = (s, n) => dull(s) ? Math.floor(n * T.dullStake) : n; // the most you may put into one deal
  // Everything that comes in by itself or as a wage: work, rent, dividends and daily missions. Not what you win or lose on the market.
  // weak: how you were when the day ended, because the night gives energy back before the rent comes
  const fixed = (s, n, weak = tired(s)) => weak ? Math.round(n * T.tiredPay) : n, workPay = (s, cents) => fixed(s, cents);
  // In the new version abilities come with the chapter: being hungry or low never locks what is open
  const level = (s, k) => s.big ? Math.max(s.skills[k], BIG.lv[chapter(s)]) : Math.max(0, s.skills[k] - (hunger(s) === 2 ? 1 : 0) - (k === 'instinct' && dull(s) ? 1 : 0));
  // Points a trait needs for level n. After level 5 it never ends: 60 more for level 6, 70 more for level 7, and so on.
  const traitNeed = n => n <= 0 ? 0 : n <= 5 ? T.traitAt[n - 1] : T.traitAt[4] + (n - 5) * 55 + (n - 5) * (n - 5) * 5;
  const traitLevel = (s, k) => { let n = 0; while (s.traits[k] >= traitNeed(n + 1)) n++; return n; };
  const five = n => Math.min(5, n), over = n => Math.max(0, n - 5), slow = (n, from, step) => step * Math.max(0, n - from), big = n => Math.min(35, over(n)) + slow(n, 40, .3); // the first five levels, and the ones after. slow: what still comes after an effect has reached its quick part
  const senseGap = s => T.senseGap.reduce((g, [lv, days]) => s.skills.instinct >= lv ? days : g, 0); // 0 = not yet
  const senseIn = s => { const g = senseGap(s); return g && g - s.day % g; }; // days to the next sure one
  const idxCap = s => Math.min(T.idxCapMost, Math.round((T.idxCap + T.nerveIdx * level(s, 'nerve')) * 100) / 100);
  const thrPart = s => Math.min(T.thrPartMost, T.thrPart + T.nerveThrPart * over(level(s, 'nerve')));
  const talkLoan = s => Math.min(T.talkLoanMost, T.talkLoan * over(s.skills.tongue)) + slow(s.skills.tongue, 20, .003), talkBill = s => Math.min(T.talkBillMost, T.talkBill * over(s.skills.tongue)) + slow(s.skills.tongue, 20, .0025), talkLet = s => Math.min(T.talkLetMost, T.talkLet * over(s.skills.tongue)) + slow(s.skills.tongue, 25, .01);
  const fitSave = s => s.phase === 'free' ? Math.min(T.fitMost, T.fitSave * five(traitLevel(s, 'fit')) + T.fitMore * over(traitLevel(s, 'fit'))) : 0;
  const eased = (s, k, by, most) => Math.min(most, Math.floor(by * over(s.skills[k]))) + Math.floor(slow(s.skills[k], 25, by / 5)), more = (s, k) => T.easy.more.filter(n => s.skills[k] >= n).length, extra = (s, k) => s.skills[k] >= T.easy.extra;
  const foodNight = s => T.foodNight - 2 * five(traitLevel(s, 'fit')) - eased(s, 'tongue', T.easy.food, T.easy.most[2]);
  const bodyOf = (s, thing) => { const b = BODY[thing] || {}; return thing === 'trade' ? { ...b, m: b.m + eased(s, 'instinct', T.easy.trade, T.easy.most[0]) } : thing === 'work' ? { ...b, e: b.e + eased(s, 'nerve', T.easy.work, T.easy.most[1]) } : b; };
  const sleepUp = (s, k) => T.sleepBack + T.easy.rest * (k === 'm' ? [35, 80].filter(n => s.skills.instinct >= n).length : s.skills.nerve >= 35 ? 1 : 0); // what a night gives back
  const dayHours = s => T.dayHours + more(s, 'nerve'), riderDay = s => T.riderDay + more(s, 'tongue');
  const deskKeep = (s, rank = s.desk.rank) => rank ? Math.min(90, T.deskKeep[rank] + T.keepCalm * five(traitLevel(s, 'calm')) + Math.floor(T.calmMore * over(traitLevel(s, 'calm')))) : 0; // the last safe place, 0 = nothing to lose
  const capShare = (s, t) => t === 'THR' ? Math.min(1, T.thrCap[five(level(s, 'nerve'))] + T.nerveThr * over(level(s, 'nerve'))) : T.cap[five(level(s, 'nerve'))];
  const interestNow = s => Math.round(s.debt * T.interest / 100) * 100;
  // A home loan is paid every night, rent every 7th. The interest is quoted by the week.
  const dayInterest = m => Math.round(m.loan * m.rate / 7);
  const dueIn = s => s.mort ? Math.max(1, s.mort.from - s.day + 1) : s.rentIn;
  const short0 = s => rentNow(s) - s.cash - s.box; // cash still missing. Rent waiting in the box counts.
  // What is due on rent day: rent, or the home loan, or nothing once the home is paid off.
  const rentNow = s => s.mort ? Math.min(s.mort.pay, s.mort.loan + dayInterest(s.mort)) : s.home ? 0 : Math.round(s.rent * (1 - T.rentCut[five(s.skills.tongue)]) * s.rentMod / 100) * 100;

  function scaleCash(s, dollars) { // returns whole dollars
    const k = Math.min(T.eventGrowthMax, 1 + (s.day - 1) * T.eventGrowth);
    const v = Math.max(5, Math.round(Math.abs(dollars) * k / 5) * 5);
    return dollars === 0 ? 0 : dollars < 0 ? -v : v;
  }
  // Amounts of rich events follow your free money, fixed in the morning so the text and the bill always agree. A dentist stays a dentist.
  function eventCash(s, dollars) {
    const ev = s.today.event && C.events[s.today.event.id];
    if (!ev || !ev.rich) return scaleCash(s, dollars);
    const v = Math.abs(dollars) * Math.min(s.today.k || ev.rich, ev.cap || Infinity), step = v < 200 ? 5 : Math.pow(10, Math.floor(Math.log10(v)) - 1), n = Math.round(v / step) * step;
    return dollars === 0 ? 0 : dollars < 0 ? -n : n;
  }
  const fill = (s, text) => text.replace(/\$\{(\d+)\}/g, (_, n) => '$' + eventCash(s, +n).toLocaleString('en-US'));

  /* ---------- new game ---------- */
  /* ---------- the new version, still being tested: only a run with s.big plays by these rules, every other save is untouched ----------
     s.big = { on: { part: item }, bag: [items], inc: what the last days brought in, top: the best average so far, was: what you had last night, out: spent on gear today, tip, miss, all }
     Abilities are gone here: what they opened comes with the chapter. */
  const BIG = { rich: .002, roll: 2, more: 1.5, bag: 100, bin: 7, part: .4, days: 10, least: { 2: 500, 3: 5000, 4: 50000 }, from: { 2: 1, 3: 3, 4: 6 }, back: .1, lv: [0, 0, 3, 5, 8, 10, 13, 16, 20, 20], room: { ZAP: 3e8, GLM: 1e9, BRD: 1.5e9, IDX: 2.5e9, HOM: 3.5e9, AUR: 3.5e9 }, hold: 5, co: 1e10 }; // room: how much of one stock there is to get in a day, in cents. The wilder a stock, the less: an ordinary night of a full day's worth moves about $500,000 for every one of them. hold: so many days' worth at most in your hands. co: your own company never counts for more, its share price goes on
  /* Seasons of the new server. One lasts two months and ends at midnight in Hong Kong, the first on 1 March 2027. era in a save: its season + 1 */
  const seasonTo = n => n < 1 ? 1798830780000 : Date.UTC(2027, 2 * n, 1) - 288e5, seasonFrom = n => seasonTo(n - 1), seasonNo = (t = Date.now()) => { let n = 1; while (t >= seasonTo(n)) n++; return n; }, seasonOf = s => Math.max(1, (s.big && s.big.era || 2) - 1);
  // What a season gives, by the best division: 4 gold, 5 blue, 6 purple, 7 red. Everybody who played has the badge. won: { season: division }
  const SEAWON = [[4, 'bg'], [5, 'edge'], [6, 'look'], [7, 'frame']], seasonItems = (k, at) => SEAWON.filter(x => at >= x[0]).map(x => 's' + k + x[1]).filter(id => C.wear.some(x => x.id === id));
  function seasonGive(s, k, at) { const w = s.big.won || (s.big.won = {}); w[k] = Math.max(w[k] || 0, at); const fresh = seasonItems(k, w[k]).filter(id => !s.wear.own.includes(id)); s.wear.own.push(...fresh); return fresh; }
  // The next season: a new character. Only who you are and what the seasons gave you comes along
  function seasonNext(s, k, at, seed) {
    const n = newGame(seed, true), { me, did, mach } = s, [won, lost] = s.big.duo || [0, 0]; if (me) n.me = { name: me.name, look: me.look, ...(me.cc ? { cc: me.cc } : {}) }; if (!did.taught) n.did.coach = 1; /* who saw the lessons once needs no arrows */ for (const x of ['nolist', 'flag', 'snd', 'taught', 'ivg', 'seat', 'app']) if (did[x]) n.did[x] = did[x]; if (mach) n.mach = mach;
    for (const [i, v] of Object.entries(s.big.won || {})) seasonGive(n, +i, v); for (const id of seasonGive(n, k, at)) { const x = wearOf(id); if (x.slot !== 'top') n.wear.on[x.slot] = id; } n.big.end = { k, at, day: s.day, w: won, l: lost }; return n;
  }
  // Starting over in the middle of a season keeps the prizes and the best division so far
  function seasonKeep(from, to, at) { if (!from.big || !to.big) return; if (from.big.won) to.big.won = { ...from.big.won }; if (at) to.big.peak = at; }
  const bigNew = () => ({ era: seasonNo() + 1, on: {}, now: {}, bag: [], inc: [], top: 0, was: 0, out: 0 }), // What counts is what was worn when the day began (now), so nobody can wear one set to know tonight and another one to earn more. A part that was still bare counts at once
    bigDress = s => { s.big.now = {}; for (const p of Object.keys(s.big.on)) bigFirst(s, p); }, bigFirst = (s, p) => { const it = s.big.on[p]; s.big.now[p] = { s: it.s, a: it.a.map(x => [...x]) }; }, bigLater = s => Object.keys(s.big.on).filter(p => { const a = s.big.on[p], b = s.big.now[p]; return !b || a.s !== b.s || JSON.stringify(a.a) !== JSON.stringify(b.a); }),
    gearAll = s => AF.total(s.big ? s.big.now : null), af = (s, k) => s.big ? gearAll(s).is[k] / 100 : 0;
  const roomDay = (s, t) => Math.floor(BIG.room[t] * (1 + af(s, 'room'))), roomIn = (s, t) => t === 'IDX' ? s.idx ? s.idx.stake : 0 : s.pos[t] ? s.pos[t].cost + (s.pos[t].loan || 0) : 0, roomLeft = (s, t) => !s.big ? Infinity : Math.max(0, Math.min(roomDay(s, t) - ((s.today.got || {})[t] || 0), roomDay(s, t) * BIG.hold - roomIn(s, t))), roomUse = (s, t, n) => { if (s.big) { const g = s.today.got || (s.today.got = {}); g[t] = (g[t] || 0) + n; } };
  const bigIncome = s => { const l = s.big.inc, now = l.length ? l.reduce((a, b) => a + b, 0) / l.length : 0; return Math.round(Math.max(now, s.big.top / 2, worth(s) * BIG.rich)); }; // a bad week makes gear cheaper, but never less than half, and never less than what fits what you own
  const bigFree = (s, subs, n = 1) => !!s.big && subs === 2 && n === 1 && !s.did.gear; // the very first item is a present, so everybody learns how gear works
  const bigPrice = (s, subs, n) => bigFree(s, subs, n) ? 0 : AF.price(bigIncome(s), subs, BIG.least[subs]), bigCh = s => s.big && s.big.ch || chapter(s), bigOpen = (s, subs) => !!s.big && (s.big.all || bigCh(s) >= BIG.from[subs]); // ch: the test tool, as if you were in that chapter
  // What the player looks for on this part. The chance of a tip and how right it is are one wish: each part can only carry one of the two
  // lock: the player only keeps items with one of the main affixes in main, everything else is sold as it comes. Without lock all of them stay
  const wishOf = (s, p, k) => (s.big[k] || []).map(k => k === 'tip' ? AF.pool(p)[0] : k).filter(k => AF.pool(p).includes(k)), bigMain = (s, p) => s.big.lock ? wishOf(s, p, 'main') : [], WISH = Object.keys(AF.AFFIX).filter(k => k !== 'right');
  // An item is bought shut: BIG.part of the price for the main affix, the rest for the subs, one by one. So nobody has to pay for the end of a bad one
  const bigBuy = (s, subs, n) => Math.round(bigPrice(s, subs, n) * BIG.part / 100) * 100, bigNext = (s, subs, n) => Math.round(bigPrice(s, subs, n) * (1 - BIG.part) / subs / 100) * 100;
  // Is it one the player keeps?
  const bigCan = (s, it) => { const m = bigMain(s, it.p); return !m.length || m.includes(it.a[0][0]); };
  const bigBeats = (s, a, b) => { return !a.m && AF.score(a) > AF.score(b); }, bigUp = (s, it) => bigBeats(s, it, s.big.on[it.p]), bigWait = (s, p) => { let m = -1; s.big.bag.forEach((it, i) => { if (it.p === p && !it.k && bigUp(s, it) && (m < 0 || bigBeats(s, it, s.big.bag[m]))) m = i; }); return m; }; // the best one in the bag that waits for an answer
  // n: 1 or 10. There is no limit but money and the bag. The colours you do not want, and what is not locked, are sold on the spot, always: what you chose is what happens. Only the very first one, the present, is kept
  function bigDraw(s, p, set, subs, n = 1) {
    if (!s.big || !playing(s) || !AF.PARTS.includes(p) || !AF.SETS[set] || !AF.SUBS.includes(subs) || ![1, 10].includes(n)) return no('Not now.');
    if (!bigOpen(s, subs)) return no('Not open yet.'); const one = bigBuy(s, subs, n), next = bigNext(s, subs, n), free = bigFree(s, subs, n), auto = s.big.auto || [];
    if (s.big.bag.length + n > BIG.bag) return no('Your bag is full.'); if (s.cash < one * n) return no('Not enough cash.');
    const got = [], gone = []; let back = 0; const cost = one * n; s.cash -= cost;
    for (let i = 0; i < n; i++) { const it = Object.assign(AF.draw(() => rnd(s), p, set, subs, bigCh(s), true), { q: next, c: Math.round(one * BIG.back) }); if (!free && (auto.includes(AF.tier(it.a[0][1])) || !bigCan(s, it))) { back += it.c; gone.push(it); } else got.push(it); } if (gone.length) bigBin(s, gone);
    s.cash += back; s.did.gear = true; s.big.out += cost - back; note(s, 'lab', back - cost, undefined, 'g:af'); s.big.bag.push(...got);
    return yes({ cost, back, made: n, sold: n - got.length, got: got.map((_, i) => s.big.bag.length - got.length + i) });
  }
  // Open the next sub, or with all every one that is left. l: which items in the bag
  function bigOpenUp(s, l, all) {
    const own = [...new Set(l)].map(i => s.big && s.big.bag[i]).filter(it => it && it.m); if (!own.length) return no('Not now.');
    const cost = own.reduce((n, it) => n + it.q * (all ? it.m + 1 - it.a.length : 1), 0); if (s.cash < cost) return no('Not enough cash.'); s.cash -= cost; s.big.out += cost; if (cost) note(s, 'lab', -cost, undefined, 'g:af'); let best = 0;
    for (const it of own) do { AF.open(() => rnd(s), it, bigCh(s)); it.c += Math.round(it.q * BIG.back); best = Math.max(best, AF.tier(it.a[it.a.length - 1][1])); if (!it.m) delete it.q; } while (all && it.m);
    return yes({ cost, best });
  }
  function bigWear(s, i) { const it = s.big && s.big.bag[i]; if (!it || it.m) return no('Not now.'); const old = s.big.on[it.p]; delete it.k; s.big.on[it.p] = it; if (!s.big.now[it.p]) bigFirst(s, it.p); if (old) s.big.bag[i] = { ...old, k: 1 }; else s.big.bag.splice(i, 1); return yes({ old: !!old, later: bigLater(s).includes(it.p) }); }
  const bigKeep = (s, i) => { const it = s.big && s.big.bag[i]; if (!it) return no('Not now.'); for (const x of s.big.bag) if (x.p === it.p && !bigBeats(s, x, it)) x.k = 1; return yes({}); }; // the weaker ones of this part need no look of their own
  function bigSet(s, k, v) { // the wishes and the colours that are sold by themselves: a tap switches one on or off
    if (!s.big) return no('Not now.'); if (k === 'lock') { if (v) s.big.lock = true; else delete s.big.lock; return yes({}); } const l = [...(s.big[k] || [])]; if (k === 'main' ? !WISH.includes(v) : k !== 'auto' || ![0, 1, 2, 3].includes(v)) return no('Not now.');
    if (l.includes(v)) l.splice(l.indexOf(v), 1); else l.push(v); s.big[k] = l; return yes({});
  }
  /* One affix of an item can be drawn again, as often as you like, but it is always the same one and every time costs more. h keeps the best of every affix that ever came out, the first one too, and the player can go back to any of them for free. The same affix again never makes it lower. ref: a part that is worn, or a number in the bag */
  const bigItem = (s, ref) => s.big ? typeof ref === 'number' ? s.big.bag[ref] : s.big.on[ref] : null, rollPrice = (s, it) => AF.price(Math.max(bigIncome(s), 1) * BIG.roll * BIG.more ** (it.r || 0), it.a.length - 1, Math.round(BIG.least[it.a.length - 1] * BIG.roll * BIG.more ** (it.r || 0)));
  function bigRoll(s, ref, i) {
    const it = bigItem(s, ref); if (!it || !playing(s) || !it.a[i] || (it.f !== undefined && it.f !== i)) return no('Not now.');
    if (it.m) return no('Not now.'); const cost = rollPrice(s, it); if (s.cash < cost) return no('Not enough cash.'); s.cash -= cost; s.big.out += cost; note(s, 'lab', -cost, undefined, 'g:af');
    const x = it.a[i], h = it.h || (it.h = { [x[0]]: x[1] }), [k, now] = AF.again(() => rnd(s), it, i, bigCh(s)), had = h[k] || 0; it.f = i; it.r = (it.r || 0) + 1; h[k] = Math.max(had, now); if (k === x[0]) x[1] = h[k]; return yes({ cost, k, now, had });
  }
  function bigTake(s, ref, k) { const it = bigItem(s, ref); if (!it || !it.h || !Object.hasOwn(it.h, k)) return no('Not now.'); it.a[it.f] = [k, it.h[k]]; return yes({}); }
  // The recycle bin: what was sold in the last BIG.bin days can be bought back for twice what it brought. bin(s, new ones) also throws out what is too old
  const bigBin = (s, add = []) => { const l = [...add.map(it => { const x = { ...it, d: s.day }; delete x.k; return x; }), ...(s.big.bin || [])].filter(x => x.d > s.day - BIG.bin).slice(0, BIG.bag); if (l.length) s.big.bin = l; else delete s.big.bin; return l; }, backPrice = it => Math.max(100, Math.round((it.c || 0) * 2 / 100) * 100);
  function bigBack(s, i) { const it = s.big && (s.big.bin || [])[i]; if (!it || !playing(s) || it.d <= s.day - BIG.bin) return no('Not now.'); const cost = backPrice(it); if (s.big.bag.length >= BIG.bag) return no('Your bag is full.'); if (s.cash < cost) return no('Not enough cash.'); s.cash -= cost; s.big.out += cost; note(s, 'lab', -cost, undefined, 'g:af'); s.big.bin.splice(i, 1); const x = { ...it }; delete x.d; s.big.bag.push(x); bigBin(s); return yes({ cost, i: s.big.bag.length - 1 }); }
  function bigSell(s, l) { const own = [...new Set(l)].filter(i => s.big && s.big.bag[i]); if (!own.length) return no('You have none.'); const cash = own.reduce((n, i) => n + (s.big.bag[i].c || 0), 0); bigBin(s, own.map(i => s.big.bag[i])); s.big.bag = s.big.bag.filter((_, i) => !own.includes(i)); s.cash += cash; s.big.out -= cash; note(s, 'lab', cash, undefined, 'g:af'); return yes({ cash, n: own.length }); }
  function bigTest(s, k) { if (!s.big) return no('Not now.'); if (k === 'job') { if (s.phase !== 'free') return no('Clear the debt first.'); s.desk.trial = null; s.desk.shift = null; if (s.job) s.desk.rank = (s.desk.rank + 1) % T.desk.length; else s.job = s.did.pass = true; s.desk.best = Math.max(s.desk.best, s.desk.rank); s.desk.net = 0; s.desk.sh = AF.SHIELDS; return yes({}); } if (k === 'day') { if (s.desk.shift) return no('Finish your shift at the bank first.'); s.today.worked = s.today.tired = s.today.eve = false; s.log.trades = 0; s.body.e = s.body.m = 100; bigDress(s); return yes({}); } if (/^c[1-9]$/.test(k)) { s.big.ch = +k[1]; delete s.big.all; return yes({}); } const n = { m: 1e8, b: 1e10, t: 1e11 }[k]; if (!n || s.cash + n > 4e15) return no('Not now.'); s.cash += n; s.big.was += n; note(s, 'other', n); return yes({}); } // only for trying things out
  // One tip a day at most, about a company nobody has said anything about yet
  function bigDay(s, today, taken) {
    const lv = BIG.lv[chapter(s)]; for (const k of Object.keys(s.skills)) s.skills[k] = lv;
    bigDress(s); const all = gearAll(s), sure = !!s.big.miss, can = known3(s).filter(x => !taken.includes(x)); delete s.big.miss; delete s.big.tip;
    if (can.length && rnd(s) < (sure ? 1 : all.is.tip / 100)) { const t = can[Math.floor(rnd(s) * can.length)], up = rnd(s) < .5, right = 50 + all.is.right; s.big.tip = { t, up, right }; today.p[t] = up ? right / 100 : 1 - right / 100; if (today.q) today.q[t] = .5; }
  }
  function bigNight(s, old) { const b = s.big, x = b.tip; bigBin(s); if (x) { const hit = (s.price[x.t] > old[x.t]) === x.up; b.last = { ...x, hit }; { const g = gearAll(s); if (!hit && g.sets.seer === 1 && rnd(s) < g.power.seer) b.miss = true; } } else delete b.last; }
  function bigSum(s) { const b = s.big, now = made(s); b.inc = [...b.inc, Math.max(0, now - b.was + b.out)].slice(-BIG.days); b.top = Math.max(b.top, Math.round(b.inc.reduce((a, c) => a + c, 0) / BIG.days)); b.was = now; b.out = 0; }
  function bigFix(b, int) { // from a save: what cannot be right is thrown away, the run goes on
    const n = bigNew(), num = k => int(b[k], 0) ? b[k] : 0; n.era = b && int(b.era, 1) ? b.era : 1; if (!b || typeof b !== 'object') return n; const neu = AF.mend; if (int(b.ch, 1) && b.ch <= 9) n.ch = b.ch; if (b.lock === true) n.lock = true; if (Array.isArray(b.duo) && b.duo.length === 2 && b.duo.every(x => int(x, 0))) n.duo = [...b.duo]; if (Array.isArray(b.log)) n.log = b.log.filter(vsOk).slice(0, 10).map(x => { if (x.d === undefined || vsD(x.d)) return x; const { d, ...y } = x; return y; }); if (b.vs && typeof b.vs === 'object') { n.vs = {}; for (const i of Object.keys(b.vs)) if (+i >= 0 && +i < NPCS && vsSum(b.vs[i])) n.vs[+i] = b.vs[i]; } if (vsOk({ t: 0, k: 'x', o: b.who, m: 0, h: 0 })) n.who = b.who;
    const clean = it => { const o = { p: it.p, s: it.s, a: it.a.map(x => [x[0], x[1]]), c: int(it.c, 0) ? it.c : 0 }; if (it.k === 1) o.k = 1; if (it.m) { o.m = it.m; o.q = int(it.q, 0) ? it.q : 0; return o; } if (int(it.f, 0) && it.a[it.f] && int(it.r, 1) && it.r < 200) { o.f = it.f; o.r = it.r; const fits = x => AF.ok({ ...o, a: o.a.map((y, i) => i === it.f ? x : y) }), x = o.a[o.f]; o.h = { [x[0]]: x[1] }; for (const y of [...Object.entries(it.h && typeof it.h === 'object' ? it.h : {}), ...(Array.isArray(it.n) ? [it.n] : [])]) if (fits(y)) o.h[y[0]] = Math.max(o.h[y[0]] || 0, y[1]); x[1] = o.h[x[0]]; } return o; };
    for (const [k, all] of [['main', WISH], ['auto', [0, 1, 2, 3]]]) if (Array.isArray(b[k])) n[k] = [...new Set(b[k])].filter(x => all.includes(x));
    for (const p of AF.PARTS) if (b.on && AF.ok(neu(b.on[p]), p) && !b.on[p].m) { n.on[p] = clean(b.on[p]); const w = b.now && b.now[p] && { p, s: b.now[p].s, a: b.now[p].a }, x = w && AF.ok(neu(w), p) ? w : n.on[p]; n.now[p] = { s: x.s, a: x.a.map(y => [y[0], y[1]]) }; } n.bag = (Array.isArray(b.bag) ? b.bag : []).filter(x => AF.ok(neu(x))).slice(0, BIG.bag).map(clean);
    const bin = (Array.isArray(b.bin) ? b.bin : []).filter(x => AF.ok(neu(x)) && int(x.d, 0)).slice(0, BIG.bag).map(x => ({ ...clean(x), d: x.d })); if (bin.length) n.bin = bin; n.inc = (Array.isArray(b.inc) ? b.inc : []).filter(x => int(x, 0)).slice(-BIG.days); n.top = num('top'); n.was = num('was'); n.out = Number.isSafeInteger(b.out) ? b.out : 0; if (b.won && typeof b.won === 'object') for (const k of Object.keys(b.won)) if (/^[1-9]\d?$/.test(k) && int(b.won[k], 0) && b.won[k] <= 7) (n.won = n.won || {})[k] = b.won[k]; if (int(b.peak, 1) && b.peak <= 7) n.peak = b.peak; if (b.end && ['k', 'at', 'day', 'w', 'l'].every(k => int(b.end[k], 0)) && b.end.at <= 7) n.end = { k: b.end.k, at: b.end.at, day: b.end.day, w: b.end.w, l: b.end.l }; if (b.all === true) n.all = true; if (b.miss === true) n.miss = true;
    for (const k of ['tip', 'last']) { const x = b[k]; if (x && COMPANIES.includes(x.t) && typeof x.up === 'boolean' && x.right >= 50 && x.right <= 90) n[k] = { t: x.t, up: x.up, right: x.right, ...(k === 'last' ? { hit: x.hit === true } : {}) }; } return n;
  }

  function newGame(seed, big) {
    const s = {
      v: VERSION, seed: seed >>> 0, rng: seed >>> 0,
      phase: 'play', day: 1, fair: 0, easy: 1, brd: 0,
      cash: T.startCash, debt: T.startDebt, loan: T.startDebt,
      rent: T.rent, rentIn: T.rentEvery, rentMod: 1, strikes: 0,
      price: { THR: thrPrice(T.thrFirstViewers) }, hist: {}, base: 1000, even: 1, k: Object.fromEntries([...COMPANIES, 'IDX'].map(t => [t, []])), mkt: { mood: 'bull', wild: 1, fair: {}, flow: Object.fromEntries(COMPANIES.map(t => [t, 0])) }, pos: {}, plans: [], lets: [], box: 0, credit: T.creditStart, cr: [], lab: [], gear: { spray: 0 }, pals: [], co: null, rentUp: 0, wear: bare(), rides: { own: [], use: '', in: T.rideEvery, off: false, loans: {}, gone: false }, left: 0, gigs: 0, book: [], weeks: [{ m: 0, from: 1, open: 0, v: { d: 1 }, k: {} }], job: false, home: '', mort: null,
      desk: { rank: 0, profit: 0, warn: 0, back: 0, shift: null, trial: null, places: [], best: 0, pot: 0 }, idx: null, fund: null, food: 100, traits: { fit: 0, charm: 0, calm: 0 }, body: { e: 100, m: 100 }, auto: null, power: { on: true, in: T.powerEvery, owe: 0, asked: true }, tax: { in: T.taxEvery },
      skills: { instinct: 0, nerve: 0, tongue: 0 },
      thr: { viewers: T.thrFirstViewers, usual: T.thrFirstViewers, count: T.thrEvery, deck: [], post: null, guess: null },
      seen: [], eventDeck: [], pending: [], today: null,
      did: { power: true }, ach: {}, tally: {}, done: [], // the first electricity contract is signed already, so the first paper comes on day 4
      stats: { peak: T.startCash, trading: 0, streak: 0, best: 0, worst: 0, bestDay: 0, worstDay: 0, rentPaid: 0, repaid: 0, guesses: 0, guessesRight: 0 },
      creator: false, end: null
    };
    if (big) { s.big = bigNew(); s.big.was = s.cash; }
    for (const t of COMPANIES) s.price[t] = s.mkt.fair[t] = C.stocks[t].start;
    for (const t of TICKERS) s.hist[t] = [s.price[t]];
    nextPost(s, true);
    setDaily(s);
    startDay(s);
    s.track = { from: 1, w: [made(s)] }; s.weeks[0].open = s.cash; s.weeks[0].w = made(s); s.did.vs = { [RULES[RULES.length - 1]]: {} };
    return s;
  }

  // Every kind of post is spread over the pile, evenly but not like a clock: no long run of only good or only bad ones, and a big one about once a month.
  function deal(s, ids) {
    const by = {}; for (const i of ids) (by[C.posts[i].lv] = by[C.posts[i].lv] || []).push(i);
    return Object.values(by).flatMap(a => a.map((id, k) => [id, (k + 3 * rnd(s) - 1) / a.length])).sort((a, b) => a[1] - b[1]).map(x => x[0]);
  }
  const thrCrowd = s => (s.thr.fans || 1) * (s.thr.grow || 1);
  // The true chance that tonight's post beats the usual number, worked out from the same dice nextPost throws. The clue shows it.
  function thrChance(s) {
    const p = C.posts[s.thr.post.id], u = s.thr.usual; if (!p) return null;
    const part = (x, a, b) => clamp(Math.log(x / a) / Math.log(b / a), 0, 1), N = 12, loyal = clamp((u / (T.thrLoyal * (s.thr.grow || 1)) - 0.7) / 0.6, 0, 1); let win = 0; // loyal: how often the loyal people alone are not enough
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) for (let k = 0; k < N; k++) {
      const v = T.thrBase[p.lv - 1] * thrCrowd(s) * Math.exp(((i + j + k + 1.5) / N - 1.5) * 2 * T.thrWide);
      win += (1 - 2 * T.thrLuck) * (v > u ? 1 : 0) + T.thrLuck * (1 - part(u / v, T.thrBoost[0], T.thrBoost[1])) + T.thrLuck * part(v / u, T.thrDrop[0], T.thrDrop[1]);
    }
    return 1 - loyal * (1 - win / N ** 3);
  }
  function nextPost(s, first) {
    if (!s.thr.deck.length) {
      s.thr.deck = deal(s, shuffle(s, C.posts.length)); s.thr.know = C.posts.length; s.thr.fair = 1;
      if (first) { // a viral first post would decide the run before it starts
        const i = s.thr.deck.findIndex(n => C.posts[n].lv < 5);
        s.thr.deck.unshift(s.thr.deck.splice(i, 1)[0]);
      }
    }
    const id = s.thr.deck.shift(), p = C.posts[id];
    const near = (rnd(s) + rnd(s) + rnd(s) - 1.5) * 2, odd = rnd(s), kind = odd < T.thrLuck ? 'up' : odd < 2 * T.thrLuck ? 'down' : '', n = Math.floor(rnd(s) * C.luck.up.length), [a, b] = kind === 'up' ? T.thrBoost : T.thrDrop, by = a * Math.pow(b / a, rnd(s));
    s.thr.post = {
      id, lines: p.lines, custom: false, luck: kind ? { kind, n } : null,
      viewers: Math.max(Math.round(T.thrLoyal * (s.thr.grow || 1) * (0.7 + 0.6 * rnd(s))), Math.round(T.thrBase[p.lv - 1] * (s.thr.fans || 1) * (s.thr.grow || 1) * Math.exp(near * T.thrWide) * (kind === 'up' ? by : kind === 'down' ? 1 / by : 1))),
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
  const ma10 = h => { const a = h.slice(-10); return a.reduce((x, y) => x + y, 0) / a.length; };
  // MACD: how fast the price is gaining or losing speed. gap > 0 means the quick line is above the slow one.
  const ema = (a, n) => { let e = a[0]; return a.map(v => e += (v - e) * 2 / (n + 1)); };
  function macd(h) { const f = ema(h, 12), g = ema(h, 26), line = f.map((v, i) => v - g[i]), sig = ema(line, 9); return { line, sig, gap: line.map((v, i) => v - sig[i]) }; }
  const speed = (s, t) => { const h = s.hist[t]; return h.length < T.macdFrom ? 0 : T.macd[t] * clamp(macd(h).gap[h.length - 1] / s.price[t] / T.size[t] / 0.3, -1, 1); };
  // RSI: how much of the last 14 days' moving was up. Over 70 = bought too much, under 30 = sold too much.
  function rsi(h) { let up = 0, down = 0; for (let i = Math.max(1, h.length - 14); i < h.length; i++) { const d = h[i] - h[i - 1]; if (d > 0) up += d; else down -= d; } return up + down ? Math.round(100 * up / (up + down)) : 50; }
  const hot = (s, t) => { if (CALM.includes(t) || t === 'IDX' || s.hist[t].length < 15) return 0; const r = rsi(s.hist[t]); return r > 70 ? 1 : r < 30 ? -1 : 0; }; // the calm ones never get hot
  const trend = (s, t) => hot(s, t) ? -hot(s, t) * T.heat[t] : speed(s, t) + T.trend[t] * clamp((s.price[t] / ma10(s.hist[t]) - 1) / T.size[t] / 0.8, -1, 1);
  // Two different things move a price: what only a feeling can tell (gut), and what a chart can show. The number the player
  // sees is only the gut, so a strong chart means the real chance is higher than the number, and the game never says by how much.
  const gut = (s, t) => T.secret[t] * (2 * rnd(s) - 1);
  const usual = T.grow.bull * 0.73 + T.grow.bear * 0.27; // the ordinary drift, good and bad markets together
  const grows = (t, by) => by * T.share[t] + (T.ownGrow[t] || 0), known3 = s => s.phase === 'free' ? COMPANIES : CORE; // known3: the companies this player can trade
  /* What everybody calls the market now. s.mkt.pub = { k: bull or bear, n: how many nights, at: the index when it began }. It follows the real one two nights late */
  const climate = s => { const p = s.mkt.pub; return p ? { k: p.k, day: p.n, move: idxNow(s) / p.at - 1 } : { k: bull(s), day: 1, move: 0 }; };
  function newsroom(s) { // after the prices of the night are in. Returns the new market if it turned
    const h = index(s), p = s.mkt.pub || (s.mkt.pub = { k: bull(s), n: 0, at: h[h.length - 2] || h[0] }); p.n = Math.min(9999, p.n + 1); if (p.k === bull(s) || (s.mkt.age || 0) < T.turnSeen) return '';
    s.mkt.pub = { k: bull(s), n: s.mkt.age, at: h[Math.max(0, h.length - 1 - s.mkt.age)] }; return s.mkt.pub.k;
  }
  // What the trained eye sees before everybody hears it: '' or the market it already is
  const turnEyes = s => Math.max(learned(s) >= TOOLAT.mood ? 3 : 0, T.turnEyes.reduce((v, [lv, n]) => s.skills.instinct >= lv ? n : v, 0));
  const turnHint = s => s.phase === 'free' && turnEyes(s) && bull(s) !== climate(s).k && (s.mkt.age || 0) >= T.turnSeen - turnEyes(s) ? bull(s) : '';
  const lean = (s, t, g) => g + trend(s, t) + grows(t, T.grow[bull(s)]) / T.size[t] + s.mkt.flow[t] - clamp(T.pull[t] * away(s, t), -1.2, 1.2);

  /* A company that comes to the market in a save from before: it gets a past of the same length as the others, ending at its first price. Its own dice, so nothing else in the run changes. */
  function joins(s, t) {
    const own = { rng: ((s.seed >>> 0) + 7919 * (COMPANIES.indexOf(t) + 1)) >>> 0 }, n = s.hist.BRD.length, end = C.stocks[t].start, h = [end]; while (h.length < n) h.unshift(Math.max(100, Math.round(h[0] / Math.exp(T.size[t] * .8 * gauss(own) + grows(t, usual)))));
    s.hist[t] = h; s.price[t] = s.mkt.fair[t] = end; s.mkt.flow[t] = 0; s.k[t] = s.k.BRD.map((_, i) => { const j = n - s.k.BRD.length + i, a = h[Math.max(0, j - 1)], b = h[j], w = T.size[t] * .4 * Math.abs(gauss(own)); return [a, Math.round(Math.max(a, b) * (1 + w)), Math.max(1, Math.round(Math.min(a, b) * (1 - w))), Math.max(5, Math.round(T.base[t] * Math.exp(.4 * gauss(own))))]; });
    if (s.today) { const g = T.secret[t] * (2 * rnd(own) - 1); for (const [k, v] of [['p', clamp(chance(lean(s, t, g)), .05, .95)], ['q', chance(g + grows(t, usual) / T.size[t])], ['z', gauss(own)], ['big', false]]) if (s.today[k]) s.today[k][t] = v; }
  }
  // One night of trading, in small steps, so that each candle and the index come from the same path.
  function tradeNight(s) {
    const n = T.steps, all = Array.from({ length: n }, () => gauss(s)), wild = s.mkt.wild, idx = idxNow(s), path = {}, ref = T.together;
    for (const t of COMPANIES) {
      const sure = s.today.inside && s.today.inside.t === t ? s.today.inside.up ? 1 : -1 : 0, know = !sure && s.today.sense && s.today.sense.t === t ? s.today.sense.up ? 1 : -1 : 0, news = s.today.big[t] && !sure, size = sure ? T.sizeTip[t] : (news ? T.sizeNews : T.size)[t] * wild; let m = leanFor(s.today.p[t]);
      const gap = news ? 0.6 : 0.15; // news comes out before the market opens, so the day starts with a jump
      const tie = T.against[t] || ref, luck = all.map(g => (tie * g + Math.sqrt(1 - tie * tie) * gauss(s)) / Math.sqrt(n));
      const sum = luck.reduce((a, b) => a + b, 0); if (sure || know) m = (sure || know) * clamp(Math.abs(gauss(s)), 0.6, 1.4) - sum; if (seen(s, t)) m = (s.today.ball.up ? 1 : -1) * (T.gear.ball.from + rnd(s) * (T.gear.ball.to - T.gear.ball.from)) / size - sum; // an inside tip never lies. Sure, big and often together made people 28 times richer in a month, so it is sure and big, but rare
      const total = m + sum, scale = Math.min(1, T.moveMax / Math.max(1e-9, Math.abs(size * total)));
      const first = s.price[t]; let x = 0; const line = [];
      for (const g of luck) { x += g + m / n; line.push(x); }
      const open = gap * total; // the jump takes part of the way, the rest of the day covers what is left
      path[t] = [open, ...line.map((v, i) => open * (1 - (i + 1) / n) + v)].map(v => Math.max(100, Math.round(first * Math.exp(size * scale * v))));
      const calm = Math.abs(total) / 1.1, vol = Math.max(5, Math.round(T.base[t] * Math.exp(0.35 * (calm - 0.75) + (news ? 0.75 : 0) + 0.5 * Math.log(wild) + 0.35 * gauss(s))));
      const close = path[t][n], c = path[t];
      s.price[t] = close;
      s.k[t].push([c[0], Math.max(...c), Math.min(...c), vol]);
      s.mkt.flow[t] = Math.sign(close - first) * T.follow * clamp(Math.log(vol / T.base[t]) / 0.5, -1, 1);
      s.mkt.fair[t] = Math.min(C.stocks[t].start * T.fairMax, s.mkt.fair[t] * Math.exp(grows(t, T.grow[bull(s)])));
      path[t] = c.map(v => v / first);
    }
    const pts = path.BRD.map((_, i) => Math.round(100 * idx * (1 + T.slow * (COMPANIES.reduce((a, t) => a + T.weight[t] * path[t][i], 0) - 1))));
    s.k.IDX.push([pts[0], Math.max(...pts), Math.min(...pts), Math.round(100 * COMPANIES.reduce((a, t) => a + T.weight[t] * s.k[t][s.k[t].length - 1][3] / T.base[t], 0))]);
    for (const t in s.k) if (s.k[t].length > T.candles) s.k[t].shift();
    // Calm and wild times come in waves, and so do bull and bear markets.
    s.mkt.wild = clamp(Math.exp(0.85 * Math.log(wild) + 0.14 * gauss(s) + (bull(s) === 'bear' ? 0.035 : -0.012)), 0.6, 1.7);
    s.mkt.age = Math.min(9999, (s.mkt.age || 0) + 1); if (rnd(s) < T.moodEnd[bull(s)]) { s.mkt.mood = bull(s) === 'bull' ? 'bear' : 'bull'; s.mkt.age = 0; }
  }
  /* Chart skills, learned at the bank: one for every rank you reach, and kept for good. Each one reads something the
     price model really uses, so it helps. v = 1 leans up, -1 leans down, 0 says nothing. */
  const TOOLS = ['ma', 'vol', 'rsi', 'vwap', 'fair', 'mood', 'macd', 'sum'], TOOLAT = { ma: 0, vol: 1, rsi: 2, vwap: 3, fair: 4, mood: 5, macd: 6, sum: 6 }; // vwap is for one day only, so you use it at the desk and not at home. The strongest come last. // the rank that teaches it
  const learned = s => Math.min(6, s.desk.best || 0), knows = (s, k) => TOOLAT[k] <= learned(s);
  // How much each reading counts. A stock that is too hot or too cold beats its lines.
  const added = (x, t) => Object.keys(x).reduce((a, k) => a + (k === 'sum' ? 0 : x[k].v * (k === 'rsi' ? 3 : k === 'fair' ? (CALM.includes(t) ? 1 : 2) : k === 'mood' ? (CALM.includes(t) || t === 'IDX' ? 2 : 1) : 1)), 0);
  function signs(s, t, n = learned(s)) { // the readings of the first n skills
    const h = t === 'IDX' ? index(s) : s.hist[t], out = {}; if (h.length < 3) return out;
    // RSI says nothing about the calm ones: measured, it was no better than a coin there
    const p = h[h.length - 1], rose = p >= h[h.length - 2], k = s.k[t], full = k.length ? busy(t, k[k.length - 1][3]) : true, r = rsi(h);
    out.ma = { v: p >= ma10(h) ? 1 : -1 }; out.vol = { v: rose === full ? 1 : -1, full, rose }; out.rsi = { off: CALM.includes(t) || t === 'IDX', v: t === 'IDX' ? 0 : -hot(s, t) || 0, r };
    if (t !== 'IDX') { const d = s.price[t] / s.mkt.fair[t] - 1; out.fair = { v: d > .12 ? -1 : d < -.12 ? 1 : 0, d, at: Math.round(s.mkt.fair[t]) }; }
    if (h.length < T.macdFrom) out.macd = { v: 0, off: true };
    else { const g = macd(h).gap, n = g.length, v = g[n - 1] >= 0 ? 1 : -1; let ago = 1; while (ago < 4 && (g[n - 1 - ago] >= 0 ? 1 : -1) === v) ago++; out.macd = { v, cross: ago < 4 }; } // cross: it changed side in the last 3 days
    out.mood = { v: (bull(s) === 'bull' ? 1 : -1) * (T.share[t] < 0 ? -1 : 1), gold: T.share[t] < 0 };
    const sum = added(out, t); out.sum = { v: sum >= 2 ? 1 : sum <= -2 ? -1 : 0, sum };
    for (const x of TOOLS) if (TOOLAT[x] > n) delete out[x]; return out;
  }
  // Which way the learned skills push the number above: 1 = the real chance is higher, -1 = lower, 0 = they do not agree.
  const known = (s, t) => !!s.today.ball && s.today.ball.t === t || s.today.big[t] && !(s.today.inside && s.today.inside.t === t && !s.today.inside.read); // what you have not been told yet is not in your number
  function sway(s, t) { if (known(s, t)) return 0; const x = signs(s, t); if (x.sum) return x.sum.v; return Math.sign(added(x, t)); }
  // A day is busy (a full candle) when more shares than normal were traded.
  const busy = (t, vol) => vol >= (t === 'IDX' ? 100 : T.base[t]);

  const canHome = s => s.phase === 'free' && !!s.job && s.desk.rank >= T.homeRank;
  const canLogin = s => s.phase === 'free' && !!s.job && learned(s) > 0; // the bank's own software: for staff who can read a chart
  /* A report about tonight that has the chart in it already. c: the real chance to rise before it, q: how often the writer is right.
     It says up or down so that the chance after it is exactly q that way. If the chart alone is surer than the writer, the report agrees with it.
     So a report never says one thing while the real chance says another. */
  function report(s, t, q) {
    const c = s.today.p[t], x = rnd(s); if (c > q || c < 1 - q) return c > .5;
    const up = x < (c - 1 + q) / (2 * q - 1); s.today.p[t] = up ? q : 1 - q; return up;
  }
  const wireSure = s => { const w = s.today.wire; return w ? w.right || Math.round(100 * T.wireRight) : 0; }; // what stands on the report, in %
  const readWire = s => { if (s.today.wire && canLogin(s)) s.today.wire.read = true; }; // the bank's own report, on the trading page only
  const tells = e => /"(tip|odds)":/.test(JSON.stringify(e)); // an event that says where a price goes
  const hears = s => s.phase === 'free' && !!s.job && s.desk.rank >= T.insideRank; // people tell you things
  function readInside(s) { if (hears(s) && s.today.inside) s.today.inside.read = true; return s.today.inside || null; }
  function startDay(s) {
    const today = { news: null, event: null, p: {}, big: {}, z: {}, lock: false, blind: false, odds: false, met: C.desk.sources.map(() => false) };
    s.today = today; s.desk.right = dayRight(s); if (s.phase === 'free') today.k = Math.round((worth(s) - tied(s) - s.debt) / T.eventWorth) / 100;

    today.q = {}; for (const t of COMPANIES) { const g = gut(s, t); today.q[t] = chance(g + grows(t, usual) / T.size[t]); today.p[t] = clamp(chance(lean(s, t, g)), 0.05, 0.95); }
    for (const t of COMPANIES) { today.big[t] = false; today.z[t] = gauss(s); }

    const t = pick(s, [{ t: 'GLM', w: 65 }, { t: 'ZAP', w: 20 }, { t: 'BRD', w: 15 }, ...(s.phase === 'free' ? Object.keys(T.fresh).map(t => ({ t, w: T.fresh[t] })) : [])]).t;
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

    // Somebody inside a company tells you what it will announce. Never about the stock that is in the news already.
    if (hears(s)) s.desk.quiet = (s.desk.quiet || 0) + 1; // days since the last call. Nobody calls for the first few, and on the seventh somebody calls for sure
    if (hears(s) && s.desk.quiet >= T.insideRest && (rnd(s) < T.inside || s.desk.quiet >= T.insideWait)) {
      s.desk.quiet = 0; if (s.big) { const x = bigIncome(s), cut = v => Math.max(1e4, Math.round(v / 1e4) * 1e4); today.call = { c: Math.floor(rnd(s) * 4), n: cut(x * .15), w: cut(x * .4), st: '' }; } else {
      const k = pick(s, known3(s).filter(x => x !== t).map(x => ({ x, w: 1 }))).x, who = Math.floor(rnd(s) * 3), up = rnd(s) < 0.5;
      today.inside = { t: k, up, who, line: Math.floor(rnd(s) * 2), read: false }; today.p[k] = up ? 1 : 0; today.big[k] = true; }
    }

    // A trained gut is sure about one company every few days. The dice for the day are thrown a little earlier, so prices do not get any better or worse because of it.
    if (!s.big && senseGap(s) && s.day % senseGap(s) === 0) { // in the new version only the gear sees what comes: no sure ones and no report for free
      const can = known3(s).filter(x => x !== t && !(today.inside && today.inside.t === x)), luck = pick(s, can.map(x => ({ x, w: 1 }))).x, k = extra(s, 'instinct') && can.includes(s.eye) ? s.eye : luck, up = rnd(s) < today.p[k]; // from level 20 on you say which company
      today.sense = { t: k, up }; today.p[k] = up ? 1 : 0;
    }

    // Staff get a report from the bank's research about one of the other companies. It reads the same day the price will have, so nobody's prices change because of it.
    const left = known3(s).filter(x => x !== t && !(today.inside && today.inside.t === x) && !(today.sense && today.sense.t === x));
    if (!s.big && canLogin(s) && left.length) {
      const k = pick(s, left.map(x => ({ x, w: 1 }))).x, up = report(s, k, T.wireRight);
      today.wire = { t: k, up, read: false, right: Math.round(100 * (up ? today.p[k] : 1 - today.p[k])) };
    }

    if (s.big && aideOn(s)) fresh(s);
    if (s.big) bigDay(s, today, [t, ...['inside', 'sense', 'wire'].filter(k => today[k]).map(k => today[k].t)]);

    // A low credit rating: now and then the bank asks its own trader some questions.
    const low = s.phase === 'free' && s.job && !(s.day < (s.ban || 0)) && s.day >= (s.asked || 0) ? T.probe[grade(s)] : 0;
    if (low && rnd(s) < low) { today.event = { id: C.events.findIndex(e => e.id === 'probe'), done: false, result: null }; s.asked = s.day + T.probe.rest; }
    // Day 1 is quiet so the player can learn the screen.
    else if (s.day > 1 && rnd(s) < T.eventChance) {
      if (s.did.evs !== C.events.length) { s.eventDeck = []; s.did.evs = C.events.length; } // new stories came with an update: a fresh pile with all of them
      const pile = () => { const l = s.did.evl || [], d = shuffle(s, C.events.length); return [...d.filter(i => !l.includes(i)), ...d.filter(i => l.includes(i))]; }; // the last ones you met go to the bottom
      if (!s.eventDeck.length) s.eventDeck = pile();
      const k = today.k || 0, fits = i => { const e = C.events[i]; return !e.own && !(s.big && tells(e)) && !(e.late && s.phase !== 'free') && !(e.from > s.day) && (e.rich ? k >= e.rich && !(k >= e.to) : k < T.eventPoor); };
      if (!s.eventDeck.some(fits)) s.eventDeck = pile(); // none left for somebody like you: start the pile again
      const at = s.eventDeck.findIndex(fits);
      if (at >= 0) {
        const id = s.eventDeck.splice(at, 1)[0], ev = C.events[id]; s.did.evl = [...(s.did.evl || []), id].slice(-8);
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
  const repayGoal = s => Math.max(s.phase === 'play' ? 200 : 0, dailyCash(s, 100)); // always more than the mission pays
  const TRADES = ['buy', 'gain', 'three', 'zap', 'short', 'profit', 'guess', 'news', 'glm', 'brd', 'two', 'bet', 'hom', 'aur']; // never on the same day as 'do not trade'
  // Can this everyday thing be done today, and is it worth doing? A meal never costs more than the mission pays.
  function lifeOk(s, d) {
    const [k, x] = d.id.split('-'), dish = k === 'eat' && C.food.find(f => f.id === x);
    if (dish) return s.food <= 70 && foodAt(s, dish.at) && menu(s, dish.at).includes(dish) && s.cash >= dish.price * 200 && dailyCash(s, d.reward) > dish.price;
    if (k === 'order') return s.food <= 70 && riderLeft(s) > 0 && s.cash >= 10000;
    if (k === 'use') return things(s).includes(x) && canDo(s, x) && (x !== 'tv' || s.power.on);
    if (k === 'spirit') return !!s.home;
    return x === 'boss' ? s.job : x === 'mate' ? access(s, 'd') : x === 'chair' ? access(s, 'c') : true;
  }
  // The screen says what you did: talked to somebody, or used something at home
  const DEEDS = ['talk-street', 'talk-agent', 'talk-boss', 'talk-mate', 'talk-chair', 'talk-glm', 'use-pool', 'use-piano', 'use-bath', 'use-tv', 'use-air'];
  const did = (s, k) => { (s.log.did || (s.log.did = {}))[k] = 1; };
  function deed(s, k) { if (!playing(s) || !DEEDS.includes(k)) return []; did(s, k); return checkMissions(s); }
  function setDaily(s) {
    const open = openMissions(s).map(m => m.id);
    const last = (s.daily || []).map(d => d.id), dice = { rng: (s.seed ^ Math.imul(s.day, 0x9E3779B1)) >>> 0 };
    const poor = s.phase === 'play'; // a beginner needs them most: three a day from day 2, whatever else is open
    const can = d => (poor ? d.id !== 'calm' : !d.debt) && !last.includes(d.id) && !open.includes(d.id) &&
      (d.id !== 'gain' || TICKERS.some(t => s.pos[t] && posValue(s, t) > s.pos[t].cost)) &&
      (d.id !== 'repay' || s.debt >= repayGoal(s) * 100) &&
      (d.id !== 'safe' || rentNow(s) > 0) &&
      (d.id !== 'short' || s.skills.nerve >= T.shortLevel) && !(d.free && poor) && !d.old && (!d.life || lifeOk(s, d)) &&
      (d.id !== 'shift' || s.job) && (d.id !== 'bet' || idxFree(s));
    let pool = C.daily.filter(can);
    pool = pool.filter(d => !GONE.includes(d.id));
    const first = s.easy && s.day === 1 ? ['work', 'buy', 'safe'] : null; // the first day shows how it works
    s.daily = []; s.log = { trades: 0, bought: false, gain: false, repaid: 0 };
    for (let n = poor ? ((s.day > 1 || first) && T.newbie ? 3 : 0) : grown(s) ? 3 : 2; n > 0 && pool.length; n--) {
      const life = pool.filter(x => x.life), rest = pool.filter(x => !x.life), from = poor ? pool : n > 1 && life.length ? life : rest.length ? rest : pool;
      const d = first ? C.daily.find(x => x.id === first[s.daily.length]) : pick(dice, from.map(x => ({ x }))).x;
      const prize = g => Math.min(d.id === 'repay' ? repayGoal(s) : 1000000, Math.round(Math.max(poor ? d.reward * T.newbie : 0, dailyCash(s, d.reward)) * (1 + T.skillPay * big(s.skills.instinct)) * (1 + g))), full = prize(af(s, 'rent')), part = 1 - prize(0) / full; // g: which part of it comes from the gear
      s.daily.push({ id: d.id, reward: full, target: d.id === 'repay' ? repayGoal(s) : 0, done: false, ...(part > 0 ? { g: Math.round(part * 1e6) / 1e6 } : {}) });
      // Never ask for trading and for no trading on the same day.
      pool = pool.filter(x => x !== d && !(d.life && x.life === d.life) && !(d.id === 'guess' && x.id === 'predict') && !(d.id === 'predict' && x.id === 'guess') && !(d.id === 'calm' && TRADES.includes(x.id)) && !(x.id === 'calm' && TRADES.includes(d.id)));
    }
  }
  function payDaily(s, hit, weak = tired(s)) {
    const paid = [];
    for (const d of s.daily) if (!d.done && hit[d.id]) {
      d.done = true; d.reward = fixed(s, d.reward, weak); s.cash += d.reward * 100; note(s, 'mission', d.reward * 100, undefined, 'd:' + d.id);
      paid.push({ id: d.id, daily: true, reward: d.reward, target: d.target, g: d.g || 0 });
    }
    if (paid.length && s.phase === 'play' && s.daily.length === 3 && s.daily.every(d => d.done)) { s.cash += T.newbieAll * 100; note(s, 'mission', T.newbieAll * 100, undefined, 'd:all'); paid.push({ id: 'all', daily: true, reward: T.newbieAll, target: 0 }); }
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
    if (o.credit) r.credit = addCredit(s, o.credit);
    if (o.ban) { s.ban = s.day + o.ban; r.ban = o.ban; }
    if (o.blind) s.today.blind = true;
    if (o.odds) s.today.odds = true;
    if (o.peek) s.thr.post.peek = true;
    if (o.rent) s.rentMod = clamp(s.rentMod * o.rent, 0.3, 2);
    if (o.tip) for (const t in o.tip) { s.today.p[t] = o.tip[t]; s.today.big[t] = true; if (s.today.inside && s.today.inside.t === t) delete s.today.inside; if (s.today.sense && s.today.sense.t === t) delete s.today.sense; if (s.today.wire && s.today.wire.t === t) delete s.today.wire; }
    if (o.later) s.pending.push({ day: s.day + o.later.days, cash: eventCash(s, o.later.cash) * 100, text: o.later.text, id: (eventOf(s) || {}).id });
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
    if (s.today.event && !s.today.event.done) return 'Answer the Night Owl first.';
    if (!s.power.on) return 'No power. Sign with Glimmer Labs first.';
    if (s.today.lock) return 'No trading today.';
    if (s.desk.shift) return 'Finish your shift at the bank first.';
    return '';
  }

  const thrTop = s => Math.max(T.thrMost, Math.floor(thrPart(s) * worth(s)));
  // Buying with the bank's money. The rating says how far it goes: AAA buys for twice what you have, D gets nothing
  const canLend = s => s.phase === 'free' && (chapter(s) >= T.margin.from || loans(s) > 0); // too much for a beginner: it opens when chapter 2 is done
  const marginTop = s => { const x = canLend(s) && T.margin.times[grade(s)] || 1; return x <= 1 ? 1 : Math.round(10 * (x + T.peak.gear.reduce((n, [lv, up]) => s.skills.nerve >= lv ? up : n, 0) - (climate(s).k === 'bear' ? T.margin.bear.less : 0))) / 10; }, marginRate = s => Math.max(T.margin.least, T.margin.rate * (1 - Math.min(.8, saveCut(s) * .5)) * (1 - talkLoan(s))) * (s.skills.tongue >= T.peak.cheap ? .5 : 1) * (climate(s).k === 'bear' ? T.margin.bear.rate : 1), loans = s => TICKERS.reduce((n, t) => n + (s.pos[t] && s.pos[t].loan || 0), 0);
  const payRate = (p, t) => T.payout[t] ? T.payout[t] + T.payStep * Math.min(T.paySteps, p && p.wk || 0) : 0, payIn = s => (T.payEvery - s.day % T.payEvery) % T.payEvery; // nights to go: 0 = tonight
  const marginOut = p => p.loan ? Math.ceil(p.loan / (1 - T.margin.call) / p.qty) : 0; // the price at which the bank sells
  // Shares you may still add. dir = 1 to buy, -1 to short. x: how many times your own money
  function maxAdd(s, t, dir, x = 1) {
    const p = s.pos[t], price = s.price[t];
    if (canTrade(s) || price <= 0 || !known3(s).includes(t)) return 0;
    if (p && Math.sign(p.qty) !== dir) return 0;
    if (dir < 0 && level(s, 'nerve') < T.shortLevel) return 0;
    const limit = Math.max(Math.floor(capShare(s, t) * worth(s)), t === 'THR' ? T.thrMin : 0);
    const room = (t === 'THR' ? Math.min(limit, thrTop(s)) : limit) - (p ? p.loan ? posValue(s, t) : Math.abs(p.qty) * price : 0);
    if (!(x >= 1 && x <= marginTop(s) + 1e-9) || dir < 0) x = 1; let n = Math.max(0, Math.min(Math.floor(roomLeft(s, t) / price), Math.floor(Math.min(room, stake(s, s.cash)) * x / price))); while (n > 0 && Math.ceil(n * price / x) > Math.min(room, s.cash)) n--; return n;
  }

  function open(s, t, n, dir, x = 1) {
    if (!COMPANIES.includes(t)) return no('Unknown stock.');
    if (!Number.isSafeInteger(n) || n < 1) return no('Pick at least 1 share.');
    const why = canTrade(s);
    if (why) return no(why);
    if (dir < 0 && level(s, 'nerve') < T.shortLevel) return no('Shorting needs Nerve 3.');
    if (s.pos[t] && Math.sign(s.pos[t].qty) !== dir) return no(dir > 0 ? 'Close your short first.' : 'Sell your shares first.');
    if (x !== 1 && (dir < 0 || !(x > 1 && x <= marginTop(s) + 1e-9))) return no('Your credit rating is too low for that.');
    if (n > maxAdd(s, t, dir, x)) return no('Over your cash or your limit for one stock.');
    const all = n * s.price[t], cost = Math.ceil(all / x), lent = all - cost;
    s.cash -= cost; roomUse(s, t, all);
    think(s); s.log.trades++; if (dir > 0) s.log.bought = true; if (t === s.today.news.t) s.log.news = true;
    const p = s.pos[t] || (s.pos[t] = { qty: 0, cost: 0 });
    if (p.wk) p.wk = Math.floor(p.wk * p.qty / (p.qty + n)); // new shares start from the bottom, so the average goes down
    p.qty += dir * n;
    p.cost += cost; if (lent) { p.loan = (p.loan || 0) + lent; mark(s, 'lend'); if (x >= 2) mark(s, 'lend2'); } dealt(s, t, lent ? 'm' : dir > 0 ? 'b' : 'x', n, -cost, lent); // m: with the bank's money, the last number is what it lent
    if (dir > 0) s.did.first = true;
    if (TICKERS.filter(x => s.pos[x] && s.pos[x].qty > 0).length >= 3) s.did.three = true;
    return yes({ missions: checkMissions(s) });
  }
  // Gold at the AUR shop: the same stock at the same price, but the shop is open in the daytime, and a deal there does not end your day
  const atShop = f => (s, n) => { const day = shut(s), was = s.log.trades, r = f(s, n); if (r.ok && day) s.log.trades = was; return r; };
  const goldBuy = atShop((s, n) => open(s, 'AUR', n, 1)), goldSell = atShop((s, n) => s.pos.AUR && s.pos.AUR.qty > 0 ? close(s, 'AUR', n) : no('You have none.'));
  const idxFree = s => s.phase === 'free' && s.desk.best >= topRank; // the index is for people who have been Head trader once. Kept for good, also after losing the rank
  const idxMax = s => Math.max(0, stake(s, Math.min(s.cash, roomLeft(s, 'IDX'), Math.floor(worth(s) * idxCap(s) / 100) * 100)));
  function idxOpen(s, dir, lev, cents) {
    const why = canTrade(s);
    if (s.phase !== 'free') return no('Clear the debt first.');
    if (!idxFree(s)) return no('Become Head trader first.');
    if (why) return no(why);
    if (s.idx) return no('Not now.');
    if (![1, -1].includes(dir) || !T.idxLev.includes(lev)) return no('Not now.');
    if (!Number.isSafeInteger(cents) || cents < 1000) return no('Pick at least $10.');
    if (cents > idxMax(s)) return no('Over your cash or your limit for one stock.');
    s.cash -= cents; roomUse(s, 'IDX', cents); s.idx = { dir, lev, stake: cents, from: idxNow(s), day: s.day, v: 4 }; think(s); s.log.trades++; dealt(s, 'IDX', 'i', dir * lev, -cents, 0);
    return yes({ missions: checkMissions(s) });
  }
  // What each stock and the index brought in, once sold. Only for the statement and the owner's page, it changes nothing. d: the day it began
  const plOf = s => s.did.pl || (s.did.pl = { d: s.day }), plNote = (s, t, n) => { const x = plOf(s); x[t] = (x[t] || 0) + n; };
  function idxEnd(s) { const back = idxValue(s), profit = back - s.idx.stake; plNote(s, 'IDX', profit); dealt(s, 'IDX', 'e', s.idx.dir * s.idx.lev, back, profit); s.cash += back; s.idx = null; if (profit > 0) s.log.gain = s.did.idxwin = true; return profit; }
  const idxPlus = s => { const { dir, stake } = s.idx, got = idxEnd(s); return got + bigClose(s, 'IDX', got, dir < 0, stake); };
  function idxClose(s) {
    const why = canTrade(s);
    if (why) return no(why);
    if (!s.idx) return no('You have none.');
    s.log.trades++; return yes({ profit: idxPlus(s), missions: checkMissions(s) });
  }
  // More in the same bet on the index: the average moves, today's worth stays to the cent
  function idxAdd(s, cents) {
    const why = canTrade(s), x = s.idx; if (why) return no(why); if (!x || x.lev !== 1) return no('Not now.'); if (!Number.isSafeInteger(cents) || cents < 1000) return no('Pick at least $10.'); if (cents > idxMore(s)) return no('Over your cash or your limit for one stock.');
    const v = idxValue(s), put = x.stake + cents; s.cash -= cents; roomUse(s, 'IDX', cents); x.from = idxNow(s) / (1 + ((v + cents) / put - 1) / x.dir); x.stake = put; if (s.evp && s.evp.idx) s.evp.idx = [x.from, s.evp.idx[1] + cents]; think(s); s.log.trades++; dealt(s, 'IDX', 'i', x.dir, -cents, 0); return yes({ missions: checkMissions(s) });
  }
  const idxMore = s => Math.max(0, Math.min(stake(s, s.cash), roomLeft(s, 'IDX'), Math.floor((worth(s) * idxCap(s) - idxValue(s)) / 100) * 100));
  function idxCut(s, k) { // k: this part of it back, 1 = all
    const why = canTrade(s), x = s.idx; if (why) return no(why); if (!x) return no('You have none.'); if (k >= 1) return idxClose(s); if (!(k > 0)) return no('Pick an amount.');
    const v = idxValue(s), back = Math.floor(v * k), put = Math.round(x.stake * k); if (back < 1 || put < 1 || put >= x.stake) return idxClose(s); const profit = back - put; plNote(s, 'IDX', profit); dealt(s, 'IDX', 'e', x.dir * x.lev, back, profit); s.cash += back; bigClose(s, 'IDX', profit, x.dir < 0, put); x.stake -= put; if (s.evp && s.evp.idx) s.evp.idx = [s.evp.idx[0], Math.round(s.evp.idx[1] * (1 - k))]; if (profit > 0) s.log.gain = s.did.idxwin = true; s.log.trades++; return yes({ profit, missions: checkMissions(s) });
  }
  const buy = (s, t, n, x) => open(s, t, n, 1, x);
  const short = (s, t, n) => open(s, t, n, -1);

  function close(s, t, n) { // sells shares, or covers a short
    const p = s.pos[t];
    const why = canTrade(s);
    if (why) return no(why);
    if (!p) return no('You have none.');
    const have = Math.abs(p.qty);
    if (!Number.isSafeInteger(n) || n < 1 || n > have) return no('You do not have that many.');
    const lent = !!p.loan, dir = p.qty, put = n === have ? p.cost : Math.round(p.cost * n / have), got = settle(s, t, n); const plus = bigClose(s, t, got, dir < 0, put, lent); return yes({ profit: got + plus, plus, iron: s.big ? ironBack : 0, missions: checkMissions(s) });
  }
  // Gear: every deal that wins, wins more, and more again for a stock your gear likes. A deal that loses, loses less. The iron shirt looks after the biggest loss of the day
  const gearPart = (all, t, got, short, lent) => { const is = k => (all.is[k] || 0) / 100; return got > 0 ? got * (is('win') + is(t.toLowerCase()) + is(short ? 'short' : 'long') + (lent ? is('lever') : 0)) : -got * is('loss'); };
  // What the gear brought today, by kind, for the card of the night. n: cents
  const buff = (s, k, n) => { if (!s.big || !(n > 0)) return; const b = s.today.buff || (s.today.buff = {}); b[k] = (b[k] || 0) + Math.round(n); };
  // What it would add if you sold everything you hold right now
  function gearWait(s) { if (!s.big) return 0; const all = gearAll(s); let n = 0; for (const t of TICKERS) { const p = s.pos[t]; if (!p) continue; const got = backFor(s, t, Math.abs(p.qty)) - p.cost; n += Math.floor(gearPart(all, t, got < 0 ? got + Math.floor(-got * fitSave(s)) : got, p.qty < 0, !!p.loan)); } if (s.idx) n += Math.floor(gearPart(all, 'IDX', idxValue(s) - s.idx.stake, s.idx.dir < 0)); return n; }
  let ironBack = 0; function bigClose(s, t, got, short, put, lent) {
    if (!s.big || !got) return 0; const all = gearAll(s), iron = all.sets.iron; ironBack = 0;
    let more = gearPart(all, t, got, short, lent); buff(s, 'sell', Math.floor(more)); // The iron shirt gives back a part of the biggest loss of the day: 5% with bad gear to 15% with the best, half of it with two pieces
    if (iron && got < 0) { const due = Math.floor(-got * (.05 * iron + .1 * all.power.iron)), had = Number.isSafeInteger(s.today.iron) ? s.today.iron : 0; if (due > had) { ironBack = due - had; s.today.iron = due; more += ironBack; buff(s, 'iron', ironBack); } }
    more = Math.floor(more); s.cash += more; return more;
  }
  function closeAll(s) { // every position at once
    const why = canTrade(s), own = TICKERS.filter(t => s.pos[t]);
    if (why) return no(why);
    if (!own.length && !s.idx) return no('You have none.');
    let plus = 0, iron = 0; const profit = own.reduce((a, t) => { const { qty, cost, loan } = s.pos[t], got = settle(s, t, Math.abs(qty)), more = bigClose(s, t, got, qty < 0, cost, !!loan); plus += more; if (s.big) iron += ironBack; return a + got + more; }, 0) + (s.idx ? idxPlus(s) : 0);
    return yes({ profit, plus, iron, missions: checkMissions(s) });
  }
  const backFor = (s, t, n) => { // cash you get for closing n shares
    const have = Math.abs(s.pos[t].qty);
    return n === have ? posValue(s, t) : Math.floor(posValue(s, t) * n / have);
  };
  function settle(s, t, n) {
    const p = s.pos[t], have = Math.abs(p.qty), back = backFor(s, t, n), repaid = p.loan ? n === have ? p.loan : Math.min(p.loan, n * s.price[t] - back) : 0;
    const cost = n === have ? p.cost : Math.round(p.cost * n / have);
    const raw = back - cost, saved = raw < 0 ? Math.floor(-raw * fitSave(s)) : 0, profit = raw + saved; // fit people jump out quicker: they lose less when they sell at a loss
    s.cash += back + saved; plNote(s, t, profit); dealt(s, t, p.qty < 0 ? 'c' : 's', n, back + saved, profit);
    if (p.qty < 0 && profit > 0) s.did.short = true;
    s.log.trades++; if (profit > 0) s.log.gain = true;
    if (n === have) delete s.pos[t];
    else { p.cost -= cost; p.qty -= Math.sign(p.qty) * n; if (repaid) { p.loan -= repaid; if (p.loan <= 0) delete p.loan; } }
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
  // A proper meal gives energy too. You cannot eat when you are full, so one a day about makes up for a day of work
  const fuel = (s, x) => { for (const k in x.body || {}) s.body[k] = Math.min(100, s.body[k] + x.body[k]); };
  function eat(s, id, sure) { // sure: a tap by hand. The page asked first if it does nothing for you. The daily routine never eats on a full stomach
    const x = C.food.find(k => k.id === id);
    if (!playing(s)) return no('This run is over.');
    if (s.phase !== 'free' || !x || !foodAt(s, x.at)) return no('Not now.');
    if (!sure && s.food > T.foodMax - 20) return no('You are full.');
    if (s.cash < x.price * 100) return no('Not enough cash.');
    s.cash -= x.price * 100; s.food = Math.min(T.foodMax, s.food + x.fill); fuel(s, x); s.log.ate = true; did(s, 'eat-' + id);
    return yes({ fill: x.fill, price: x.price * 100, train: x.at === 'bar' ? train(s, 'bar') : null, gains: feast(s, x), missions: checkMissions(s) });
  }
  /* Food to your door, from any screen. It gives more energy and spirit than a meal you go out for, so it is worth its price when a bar is low.
     Two a day, and every sixth delivery is on the house. */
  const RIDER = C.food.filter(x => x.at === 'rider'), riderLeft = s => Math.max(0, riderDay(s) - ((s.today.did || {}).rider || 0)), riderFree = s => (s.tally.order || 0) % T.riderFree === T.riderFree - 1;
  const riderPrice = (s, x) => riderFree(s) ? 0 : Math.round(x.price * Math.max(1, Math.sqrt(worth(s) / T.riderRich))) * 100;
  const riderPick = s => { if (s.phase !== 'free' || !playing(s) || !riderLeft(s)) return null; const e = tired(s), m = dull(s), f = hunger(s) > 0, x = RIDER.find(x => x.id === (e && m ? (s.cash >= 20 * riderPrice(s, RIDER.find(z => z.id === 'wagyu')) ? 'wagyu' : 'shake') : e || f && !m ? 'chicken' : m ? 'sweet' : '')); if (!x) return null; const y = s.cash >= riderPrice(s, x) ? x : RIDER.find(z => z.id === (e ? 'chicken' : 'sweet')); return s.cash >= riderPrice(s, y) ? y : null; }; // what helps most right now, only when something is low
  function order(s, id, sure) {
    const x = RIDER.find(k => k.id === id);
    if (!playing(s)) return no('This run is over.');
    if (s.phase !== 'free' || !x) return no('Not now.');
    if (!riderLeft(s)) return no('No more deliveries today. The rider goes home now.');
    if (!sure && s.food > T.foodMax - 20 && Object.keys(x.body || {}).every(k => s.body[k] > 90)) return no('You are full.');
    const price = riderPrice(s, x), free = riderFree(s);
    if (s.cash < price) return no('Not enough cash.');
    s.cash -= price; s.food = Math.min(T.foodMax, s.food + x.fill); fuel(s, x);
    const n = s.today.did || (s.today.did = {}); n.rider = (n.rider || 0) + 1; tally(s, 'order'); s.log.ate = true; did(s, 'order'); did(s, 'eat-' + id);
    if (worth(s) >= 1e9 && RIDER.every(k => k.price >= x.price)) mark(s, 'bun');
    return yes({ fill: x.fill, price, free, missions: checkMissions(s) });
  }
  // A good meal does more than fill you: points for a trait, once a day for each place.
  const feastOk = (s, x) => !!x.gain && !((s.today.did || {})['meal-' + x.at]);
  function feast(s, x) {
    if (!feastOk(s, x)) return [];
    (s.today.did || (s.today.did = {}))['meal-' + x.at] = 1;
    return Object.keys(x.gain).map(k => { const was = traitLevel(s, k); s.traits[k] += x.gain[k]; return { k, n: x.gain[k], up: traitLevel(s, k) > was }; });
  }
  const HABITS = ['pool', 'piano', 'bath']; // these take an hour each
  const hoursLeft = s => Math.max(0, dayHours(s) + (s.today.clock ? T.gear.clock.hours : 0) - (s.today.worked || s.desk.shift ? T.shiftHours : 0) - HABITS.reduce((n, k) => n + ((s.today.did || {})[k] || 0), 0) - (tired(s) ? T.tiredHours : 0));
  // Would this use an hour, or is there nothing left to gain from it today?
  const takesHour = (s, thing) => s.phase === 'free' && HABITS.includes(thing) && things(s).includes(thing) && ((s.today.did || {})[thing] || 0) < T.traitDay;
  // What a dish would add right now. A drink at home always calms you a little.
  function dishGains(s, x) {
    const g = feastOk(s, x) ? { ...x.gain } : {};
    if (x.at === 'bar' && things(s).includes('bar') && ((s.today.did || {}).bar || 0) < T.traitDay) g.calm = (g.calm || 0) + 1;
    return g;
  }
  /* ---------- electricity, from Glimmer Labs ---------- */
  // The electricity itself is small. Tenants pay their own, so only the home you live in counts.
  const powerBill = (s, home = s.home) => Math.round((1 - talkBill(s)) * T.power[home] / 100) * 100;
  // Your own home also has a management fee. It follows your money: this is what keeps the rich from growing too fast. Rented rooms have none.
  const homeFee = (s, home = s.home) => !T.feePart[home] ? 0 : Math.round((1 - talkBill(s)) * Math.min(T.feeMost[home], Math.max(0, Math.floor(taxed(s) * T.feePart[home] / 100) * 100)) / 100) * 100;
  // Every contract runs a few days and is paid when you accept it, both parts together. The first one is free.
  const powerList = s => [{ id: 'power', due: powerBill(s) }, { id: 'fee', due: homeFee(s) }].filter(x => x.id === 'power' || s.home);
  const powerSum = s => powerList(s).reduce((n, x) => n + x.due, 0), powerDue = s => s.did.power ? powerSum(s) : 0;
  function powerPay(s) {
    const due = powerDue(s), list = powerList(s), sold = fundLast(s, due, sellFor(s, due));
    if (s.cash < due) return null;
    s.cash -= due; if (due) { const fee = Math.min(due, list.reduce((n, x) => n + (x.id === 'fee' ? x.due : 0), 0)); note(s, 'power', fee - due); note(s, 'fee', -fee, s.home || undefined); } s.did.power = true; s.power = { on: true, in: T.powerEvery, owe: 0, asked: true }; return { due, sold };
  }
  const powerTry = s => powerPay(JSON.parse(JSON.stringify(s))); // what accepting would cost and sell. null = you cannot pay it
  function signPower(s) {
    if (!playing(s) || s.power.on) return no('Not now.');
    if (!powerTry(s)) return no('Not enough cash.');
    return yes(powerPay(s));
  }
  /* The wealth tax. A richer part pays a higher rate. It takes cash first, then sells for you: portfolio, index, stocks. */
  const taxed = s => s.phase === 'free' ? Math.max(0, worth(s) - letsValue(s) - homeValue(s) + (s.mort ? s.mort.loan : 0)) : 0;
  const taxOn = v => T.tax.reduce((n, [from, rate], i) => n + Math.max(0, Math.min(v, i + 1 < T.tax.length ? T.tax[i + 1][0] : v) - from) * rate, 0);
  const taxBill = s => Math.floor(taxOn(taxed(s)) * (1 - af(s, 'tax')) * (1 - talkBill(s)) * (s.skills.tongue >= T.peak.tax ? 1 - T.peak.taxOff : 1) * (s.hall && s.hall.cut ? 1 - T.hall.tax : 1) / 100) * 100;
  // The portfolio stays: it is touched only when everything else is gone. Then only the part that is missing
  function fundLast(s, due, sold) { if (s.cash < due && s.fund) { const back = fundOut(s, Math.min(s.fund.v, due - s.cash)); s.cash += back; note(s, 'fund', back); sold.push('fund'); } return sold; }
  function sellFor(s, due) { // turns the index bet and stocks into cash until there is enough. Returns what was sold
    const sold = [], log = { ...s.log }, had = s.did.short, sell = (k, back) => { s.cash += back; note(s, 'trade', back); sold.push(k); };
    if (s.cash < due && s.idx) { const back = idxValue(s); plNote(s, 'IDX', back - s.idx.stake); dealt(s, 'IDX', 'e', s.idx.dir * s.idx.lev, back, back - s.idx.stake); s.idx = null; sell('IDX', back); }
    for (const t of TICKERS.filter(x => posValue(s, x) > 0).sort((a, b) => posValue(s, b) - posValue(s, a))) {
      if (s.cash >= due) break;
      const have = Math.abs(s.pos[t].qty); let n = Math.min(have, Math.ceil((due - s.cash) * have / posValue(s, t)));
      while (n < have && backFor(s, t, n) < due - s.cash) n++;
      const c = s.cash; settle(s, t, n); note(s, 'trade', s.cash - c); sold.push(t);
    }
    s.log = log; s.did.short = had; // a sale you did not choose is not a mission
    return sold;
  }
  // The phone in your own office. The report is honest about its odds: the real chance is changed so that it comes true that often.
  const phoneOn = s => access(s, 'o');
  /* The people you pay. The detective sits in the cafe once you have your own office. Everybody else calls the phone in your room at the bank (PHONE: from which rank):
     the assistant in your first office, the lawyer and "Nobody" in the chairman's room, the accountant as soon as you owe wealth tax.
     PALS: the rank they need to go on answering you. */
  const PALS = { aide: 2, books: 0, law: 0, sleuth: T.ownRoom, nobody: T.desk.length - 1 }, PAL_TEA = 600;
  const palOk = (s, id) => s.phase === 'free' && (!PALS[id] || (s.job && s.desk.rank >= PALS[id]));
  const PHONE = { aide: T.ownRoom, books: T.ownRoom, law: T.desk.length - 1, nobody: T.desk.length - 1 };
  const phoneWaits = s => playing(s) && phoneOn(s) ? Object.keys(PHONE).filter(id => !s.pals.includes(id) && s.desk.rank >= PHONE[id] && (id !== 'books' || taxBill(s) > 0)) : [];
  function pickUp(s) { const ids = phoneWaits(s); s.pals.push(...ids); return yes({ ids, missions: checkMissions(s) }); }
  const palNext = s => !playing(s) || s.today.pal || s.pals.includes('sleuth') || !palOk(s, 'sleuth') ? '' : 'sleuth';
  const palHere = s => s.today.pal || palNext(s); // who sits there today
  const canCall = (s, id) => playing(s) && s.pals.includes(id) && palOk(s, id);
  function meetPal(s) { // you pay the tea
    const id = palNext(s); if (!id) return no('Not now.');
    if (s.cash < PAL_TEA) return no('Not enough cash.');
    s.cash -= PAL_TEA; note(s, 'food', -PAL_TEA, undefined, 'tea'); s.pals.push(id); s.today.pal = id; return yes({ id });
  }
  const sleuthFee = s => s.big ? Math.max(5e5, Math.floor(worth(s) * .001 / 100) * 100) : Math.max(T.sleuth.least, Math.floor(worth(s) * T.sleuth.fee / 100) * 100);
  function sleuth(s, t) {
    // In the new version only gear knows where a price goes. He follows the one you play against at the bank instead: today you see his bets before he makes them
    if (s.big) { if (!canCall(s, 'sleuth') || s.day < (s.sleuth || 0) || s.today.worked) return no('Not now.'); const fee = sleuthFee(s); if (s.cash < fee) return no('Not enough cash.'); s.cash -= fee; s.today.spy = true; s.sleuth = s.day + 7; note(s, 'tip', -fee, undefined, 'sleuth'); return yes({ fee }); }
    if (!canCall(s, 'sleuth') || !COMPANIES.includes(t)) return no('Not now.');
    if (s.day < (s.sleuth || 0)) return no('Not now.');
    if (s.today.inside && s.today.inside.t === t && s.today.inside.read || (s.today.sense && s.today.sense.t === t) || seen(s, t)) return no('You know that already.');
    const fee = sleuthFee(s); if (s.cash < fee) return no('Not enough cash.');
    const up = report(s, t, T.sleuth.right); s.today.eye = { t, up }; s.sleuth = s.day + T.sleuth.rest;
    s.cash -= fee; note(s, 'tip', -fee, undefined, 'sleuth:' + t);
    return yes({ up, t, fee });
  }
  const partFee = (s, x) => Math.max(x.least, Math.floor(worth(s) * x.fee / 100) * 100);
  const aideOn = s => s.day <= (s.aide || 0), aideFee = s => s.big ? Math.max(1e6, Math.min(2e7, Math.floor(worth(s) * .001 / 100) * 100)) : partFee(s, T.aide), lawFee = s => partFee(s, T.law), bookFee = s => Math.floor(taxBill(s) * T.book.fee / 100) * 100;
  function hire(s, who, fee, job) { if (s.cash < fee) return no('Not enough cash.'); s.cash -= fee; note(s, 'tip', -fee, undefined, who); job(); return yes({ fee }); }
  function aide(s) { return !canCall(s, 'aide') || aideOn(s) ? no('Not now.') : hire(s, 'aide', aideFee(s), () => { s.aide = s.day + T.aide.days - (s.big ? 0 : 1); if (s.big) fresh(s); }); }
  const fresh = s => { s.food = s.body.e = s.body.m = 100; }; // the assistant in the new version: breakfast every morning
  const needLaw = s => s.day < (s.ban || 0) || 'CD'.includes(grade(s)); // somebody with a good name has nothing to ask a lawyer
  function lawyer(s) { return !canCall(s, 'law') || !needLaw(s) || s.day < (s.law || 0) ? no('Not now.') : hire(s, 'law', lawFee(s), () => { delete s.ban; s.asked = s.law = s.day + T.law.rest; addCredit(s, T.law.credit, 100, 'law'); }); }
  function books(s) { return !canCall(s, 'books') || !taxBill(s) || s.tax.dodge || s.tax.book ? no('Not now.') : hire(s, 'books', bookFee(s), () => { s.tax.book = true; }); } // one of the two does your tax, not both
  /* The sell side. You start a company, list it on the exchange, and then people come to you to buy.
     s.co = { kind, name, put, v: what all of it is worth, own: your part in %, st: new, book (taking orders) or live, k: the last values }. */
  const coOpen = s => playing(s) && s.phase === 'free' && (!!s.co || worth(s) >= T.co.from);
  const coPut = (s, part) => Math.min(s.big ? Math.max(0, BIG.co - (s.co ? s.co.v : 0)) : Infinity, Math.floor(s.cash * part / 10000) * 100);
  /* Vivian from the exchange. She writes on your phone about everything that happens to your company, so you never have to go and look.
     s.viv = { m: [{ d: day, k: what about, n: numbers }], new: how many you have not read, seen: news stories already told, so none comes twice }. Only words: it never costs the run.
     While the order book is open she asks one thing a day (s.co.ask). T.co.ask: [orders in %, price in %]. No answer changes nothing.
     The fund sells some on the first day, so the jump is smaller (T.co.dump). The advert works six times in ten; if not, people laugh at it. */
  const VIVK = ['hello', 'here', 'open', 'night', 'fund', 'tv', 'greed', 'cut', 'yes', 'no', 'late', 'live', 'flop', 'buyer', 'stop', 'bye', 'news', 'act', 'idle'];
  function viv(s, k, ...n) { const v = s.viv || (s.viv = { m: [], new: 0 }); v.m.push({ d: s.day, k, n }); if (v.m.length > 40) v.m.splice(0, v.m.length - 40); v.new = Math.min(v.m.length, v.new + 1); }
  const goodViv = v => !!v && Array.isArray(v.m) && v.m.length <= 40 && Number.isInteger(v.new) && v.new >= 0 && v.new <= v.m.length && v.m.every(x => x && Number.isSafeInteger(x.d) && VIVK.includes(x.k) && Array.isArray(x.n) && x.n.length <= 5 && x.n.every(n => Number.isFinite(n) || typeof n === 'string' && n.length <= 24)) && (v.seen === undefined || Array.isArray(v.seen) && v.seen.length <= 200 && v.seen.every(z => typeof z === 'string' && z.length <= 24));
  const vivRead = s => { if (s.viv) s.viv.new = 0; };
  const coTv = s => Math.max(100, Math.floor(s.co.v * T.co.tv / 100) * 100); // what the advert costs
  function coAsk(s) { // tonight's question
    const c = s.co, k = c.left === 3 ? 'fund' : c.left === 2 ? 'tv' : c.orders + coDraw(s) >= 115 ? 'greed' : 'cut';
    c.ask = k; viv(s, k, ...T.co.ask[k], k === 'tv' ? coTv(s) : 0, Math.round(c.orders + coDraw(s) * c.left));
  }
  function coAnswer(s, say) {
    const c = s.co; if (!playing(s) || !c || c.st !== 'book' || !c.ask) return no('Not now.');
    const k = c.ask, deal = T.co.ask[k][1], fee = say && k === 'tv' ? coTv(s) : 0; if (s.cash < fee) return no('Not enough cash.');
    let orders = T.co.ask[k][0]; if (say && k === 'tv' && rnd(s) >= T.co.tvWorks) orders = T.co.tvBad; const was = c.orders;
    if (say && k === 'fund') c.dump = true;
    if (say) { if (fee) { s.cash -= fee; note(s, 'co', -fee); c.put += fee; } c.orders = Math.max(0, c.orders + orders); c.deal = (c.deal || 0) + deal; }
    delete c.ask; viv(s, say ? 'yes' : 'no', k, c.orders, c.orders - was); vivRead(s); return yes({ k, moved: c.orders - was });
  }
  /* Breaking news about a listed company (C.conews): about once a week. The price moves in the night, and in the morning Vivian asks what you do. Gone by the next night. */
  const newsOf = id => C.conews.find(x => x.id === id), coGrow = (c, pc) => { c.v = Math.max(1e6, Math.round(c.v * (1 + pc / 100))); };
  /* The fund. The owner trades 1, 2 or 3 sectors live for 60 seconds (js/fund.js); the share price follows what the fund earned and nothing else.
     c.base: what the company was worth when a share cost $100. c.h: a candle for every round, c.r: how the last rounds moved the price, c.run: the fund's money in a round that is still going on, c.lock: until then the new money stays in. */
  function coTrim(s) { const c = s.co; if (!s.big || !c || !(c.v > BIG.co)) return; const x = BIG.co / c.v, cut = v => Math.max(1, Math.round(v * x)); c.base = cut(c.base || c.v); c.k = c.k.map(cut); c.v = BIG.co; c.k[c.k.length - 1] = c.v; }
  const fundN = c => T.fund.n[c.kind], fundPx = c => 100 * c.v / (c.base || c.v);
  function fundMove(n, px, me, half) { // a very good session climbs slower and slower, but it never stands still. The market takes 16% a session at most, so .158 is the end of it
    const F = T.fund; if (me < 0) return Math.max(-.3, F.down[n] * me) * (half ? .5 : 1); const damp = Math.max(1, Math.pow(px / 100, F.damp)), raw = F.up[n] * me * (.6 + .4 * Math.min(1, me / F.par[n])), knee = F.most[n] * .75, room = Math.min(F.most[n] * 1.3, .158 * damp) - knee;
    return (raw <= knee ? raw : knee + room * (1 - Math.exp((knee - raw) / room))) / damp;
  }
  // The days since the listing, for the chart of the player market: [day, open, high, low, close] in cents, without today
  function fundDays(s) {
    const c = s.co, x = s.xch; if (!c || c.st !== 'live' || !c.base) return []; const list = x ? [...x.m.filter(m => m.k === 'list')].pop() : null, from = list ? list.d : x && x.r.length ? x.r[0].d : s.day, px = v => Math.max(1, Math.min(1e8, Math.round(1e4 * v / c.base))), out = [];
    for (let i = 0; i < c.k.length - 1; i++) { const d = s.day - (c.k.length - 1 - i); if (d < from || d < 1) continue; const z = px(c.k[i]), o = list && d === from ? 1e4 : i ? px(c.k[i - 1]) : z, mid = x.r.filter(r => r.d === d && r.px > 0).map(r => Math.round(r.px)); out.push([d, o, Math.max(o, z, ...mid), Math.min(o, z, ...mid), z]); }
    return out;
  }
  const fundLeft = s => T.fund.day - (s.today.fund || 0);
  // Another kind of fund for the company you have: 2% of its worth, as often as you like, and it trades on at once. Price, shares and shareholders stay
  const kindFee = s => s.co ? Math.ceil(s.co.v * .02 / 100) * 100 : 0;
  const kindCan = s => !playing(s) || !coLive(s) || coStopped(s) ? 'Not now.' : s.cash < kindFee(s) ? 'Not enough cash.' : '';
  function fundKind(s, kind) { fundSettle(s); const why = kindCan(s), c = s.co; if (why) return no(why); if (kind === c.kind || !C.firms.some(f => f.id === kind)) return no('Not now.'); const fee = kindFee(s); s.cash -= fee; note(s, 'co', -fee); c.put += fee; c.kind = kind; c.kd = s.day; delete c.kl; /* the market stays open: kl is only in saves from v289 to v291 */ return yes({ fee }); }
  // A new name for your company, free, once a week
  const nameWait = s => s.co && s.co.nd ? Math.max(0, s.co.nd + 7 - s.day) : 0;
  function fundName(s, name) { const c = s.co, x = cleanName(name); if (!playing(s) || !coLive(s) || !x || x === c.name) return no('Not now.'); if (nameWait(s)) return no('Not yet.'); c.name = x; c.nd = s.day; return yes({ name: x }); }
  const fundCan = s => !playing(s) || !coLive(s) ? 'Not now.' : coStopped(s) ? 'Trading in your company is stopped.' : fundLeft(s) < 1 ? 'No rounds left today.' : '';
  /* The new version: 1 against 1. Your result minus his is what the share price follows, the same way up and down; a dear share climbs slower and falls as fast, so everybody finds his place.
     foe: how much the other one made of 1, known from the start because he has played it already. */
  const fundVs = (s, me, his) => { const c = s.co, n = fundN(c), d = me - his, m = d > 0 ? fundMove(n, fundPx(c), d) : d < 0 ? -fundMove(n, 100, -d) : 0; return Math.max(-.16, Math.min(.2, m * [0, 3, 1.8, 1][n])); }; // with fewer stocks the two results lie closer together
  // The sets for real players: what they do in the 60 seconds
  const fundSets = s => { const p = gearAll(s).power, n = fundN(s.co); return { twice: Math.round(p.gambler * 1e3) / 1e3, more: Math.round(p.owl * 10), plus: Math.round(p.croc * [0, .01, .03, .05][n] * 1e4) / 1e4 }; };
  // Computer players of the exchange, always the same 24. skill: 0 to 1
  const fundBots = s => Array.from({ length: NPCS }, (_, i) => ({ bot: i, skill: .9 * npcK(i), px: npcOf(s, i).px }));
  // Their lists move with real hours, the same for everybody: the screen says how many passed since the new server opened. Without it, with the day of the game
  /* The computer players live their own life. They play each other at set times, so every player sees the same results. Each sleeps at night in his own country,
     has good and bad days, and every battle moves both sides: won, lost, net return or share price. What real players did to them comes on top (npcReal and your own run). */
  let hours = null, real = null, circle = null, salt = 0; const npcHours = h => { hours = h; }, npcReal = l => { real = l; }, NPCS = 500, npcTurn = (i, a, n) => a + (i - a + salt * 7) % n, npcK = j => npcSkill(j > 199 ? npcTurn(j, 200, 300) : j > 55 ? npcTurn(j, 56, 144) : j < 24 ? npcTurn(j, 0, 24) : npcTurn(j, 24, 32)), npcSkill = i => i > 199 ? Math.pow(((i - 200) * 7 % 300 + .5) / 300, 1.1) : i > 55 ? Math.pow((((i - 56) * 11 % 48) + .5 - ((i - 56) / 48 | 0) * .2) / 48, 1.1) : i < 24 ? (i * 7 % 24) / 23 : Math.pow(((i - 24) * 11 % 32 + .5) / 32, 1.3), npcSeats = (from, to, by) => Array.from({ length: to - from }, (_, i) => from + i).sort((a, b) => by(b) - by(a)).reduce((l, i, n) => { l[i] = n; return l; }, []); let npcSeat, npcSeatB, npcSeatX, npcSeatC, npcSeatY; const npcSit = () => { npcSeat = npcSeats(0, 56, npcK); npcSeatB = npcSeats(56, 200, npcK); npcSeatX = npcSeats(56, 200, i => npcK(i) + .3 * (i * 37 % 50) / 50); npcSeatC = npcSeats(200, NPCS, npcK); npcSeatY = npcSeats(200, NPCS, i => npcK(i) + .3 * (i * 37 % 50) / 50); }, npcSeason = n => { if (salt === n - 1 && npcSeat) return; salt = n - 1; circle = null; lively.length = near.length = clockOf.length = 0; npcSit(); }, // the first 56 and who came later each have a ladder of their own, laid over each other
    // Where they stand on the ladder: few at the very top, many right below it. [the last seat, from, to], the best first
    npcRoad = (i, l, seat) => { let a = 0; for (const [b, hi, lo] of l) { if (seat[i] <= b) return hi - (hi - lo) * (seat[i] - a) / Math.max(1, b - a); a = b + 1; } return l[l.length - 1][2]; },
    npcNet = i => Math.round(i > 199 ? npcRoad(i, [[1, 12000, 11000], [30, 10000, 8100], [84, 7600, 5700], [150, 5300, 3900], [212, 3500, 2300], [264, 2100, 1100], [299, 900, 100]], npcSeatC) : i > 55 ? npcRoad(i, [[1, 12200, 11000], [17, 10000, 8100], [41, 7600, 5700], [69, 5300, 3900], [99, 3500, 2300], [125, 2100, 1100], [143, 900, 100]], npcSeatB) : npcRoad(i, [[3, 12600, 10900], [15, 10050, 8100], [24, 7500, 5700], [33, 5300, 3900], [42, 3500, 2300], [50, 2100, 1100], [55, 900, 100]], npcSeat)), npcAim = i => Math.log(i > 199 ? npcRoad(i, [[22, 140000, 106000], [74, 95000, 54000], [136, 48000, 31500], [200, 29000, 20500], [262, 19000, 10500], [299, 9200, 5600]], npcSeatY) : i > 55 ? npcRoad(i, [[13, 145000, 106000], [37, 95000, 54000], [65, 48000, 31500], [95, 29000, 20500], [125, 19000, 10500], [143, 9200, 5600]], npcSeatX) : npcRoad(i, [[0, 172000, 172000], [11, 149000, 108000], [19, 94000, 54000], [29, 48000, 31500], [39, 29000, 20500], [49, 19000, 10500], [55, 9200, 5600]], npcSeat)), npcTier = i => AF.rankAt(npcNet(i), topRank), npcMin = s => Math.round((hours === null ? s.day * 6 : hours) * 60);
  const npcTo = (x, d) => Math.max(-.12, Math.min(.12, (x - d) * .15)); // what one session does to a share price, as a part of it
  /* They meet in circles: the first 56, and three of 48. Every circle has its own dice, so a new one changes nothing for the others */
  const ZONES = [8, 0, 9, 8, -5, 8, 9, 8, -5, 8, 8, 1, 8, 8, 10, 8, 1, 8, 1, 8, 9, 8, -8, 8, 8, 8, 8, 8, 8, 8, 8, -5, -6, 0, 0, 9, 9, 9, 9, -3, 1, 1, 1, 1, 1, 5.5, 5.5, 7, 7, 7, 13, -6, 3, 1, 1, 8, 8, 8, 9, 8, 7, 8, 1, -6, 2, 1, 0, 8, 8, 0, 1, 1, 2, 2, 8, 7, 1, 9, 9, 3, 9, 0, 5.5, 1, 8, 8, 8, 8, 7, -6, 13, 1, 8, -6, -6, 10, -5, -6, 5.5, 7, 1, 1, 1, 8, 7, 8, 5.5, 0, 8, 3, 8, 9, 8, 1, -6, 8, -3, 8, 1, 1, 8, 1, -3, 1, 7, 8, 8, 8, -3, 4, -6, 8, 1, 3, -5, 1, 8, 8, 0, 8, 8, 8, 0, 9, 9, 8, 8, -6, 8, -6, 8, 8, 8, 8, 0, 8, 1, 0, 9, 9, 1, 4, 9, 9, 9, 8, 8, 1, 8, 2, 0, -5, 8, -6, 9, 5.5, 1, 1, 2, 1, 1, 1, 8, 8, 0, 1, 8, 0, -5, 8, 1, 10, 2, 8, 2, 1, 8, 8, 2, 8, 7, 1, -8, 8, 8, 1, 9, 8, 8, 0, 8, 8, 8, 8, -5, 9, 1, -6, 8, -5, 9, 7, 8, -5, 8, 1, -5, 0, 8, 8, 9, 10, 8, 9, 1, 2, 7, 0, 8, 0, 1, 2, 0, 10, 1, 8, 0, 0, 5.5, 9, 1, -3, 8, 8, -6, -6, -5, 1, 8, 2, 8, 8, 1, 9, -5, 8, -8, 1, 5.5, 9, 8, -3, 3, 0, 8, -8, 8, 8, 8, 10, 9, 7, 8, 10, -5, 8, 0, 1, 2, 9, 8, 3, 1, 0, -8, 2, 8, -3, 8, 8, 9, 8, 8, 9, 8, 1, 8, 8, 8, 10, 0, -5, -6, 8, 7, -5, -5, 8, 9, -8, 1, 0, 8, 8, 5.5, 1, 8, 0, 1, 5.5, 8, 4, 9, 8, 1, 8, 1, 7, 1, 8, 1, 13, 1, 1, 1, 1, 1, 2, 9, 1, 1, 0, 5.5, 0, 8, 9, 8, 8, 9, 9, 8, 9, -8, 8, 8, 8, 8, -5, 1, 8, 8, 8, 8, 9, -3, -5, -5, 8, 9, 8, 8, 9, -5, 0, 9, -6, -6, -3, 8, 0, -8, 8, 1, 7, 7, 2, 9, 4, 1, 8, 0, -8, -8, 9, 13, 0, 0, 9, 8, 8, 8, 9, 7, 1, 2, -6, 8, 1, 13, 8, 9, 8, 8, 7, 5.5, 8, 2, -3, 8, -5, 1, -5, 8, 5.5, -3, 9, -5, 1, 8, 8, 0, 5.5, 9, -3, 3, 0, 7, 2, -8, 8, 0, 1, 8, 1, 10, 8, 1, -8, 5.5, 9, 9, 3, 8, 7, 8, 8, 8, 8, 8, 8, 8, 0, 1, 8, 8, -6, 7, 8, 8, 1, 8, 8, 8, 1, 9, 10, -3, 8, 8, 8, 8, 8, 8, -8, 8, 8, 8, 3, 8, 9]; // hours from London, one for each
  const CIRCLES = [[0, 56, 71], [56, 104, 171], [104, 152, 271], [152, 200, 371], [200, 250, 471], [250, 300, 571], [300, 350, 671], [350, 400, 771], [400, 450, 871], [450, 500, 971]], lively = [], near = [], clockOf = []; /* who is awake, every five minutes of a day */ npcSit(); // worked out once
  function npcStep(all, n, c) { // every five minutes: perhaps two of them meet
    const [from, to, d0] = CIRCLES[c], dice = d0 + salt * 1000, w = all.slice(from, to), t = n * 5, r = k => die(n + 9000, k, dice), bell = k => Math.sqrt(-2 * Math.log(r(k) + 1e-9)) * Math.cos(6.2832 * r(k + 1)), zone = ZONES.slice(from, to);
    const up = i => { const h = (((t / 60 + 19.2 + zone[i]) % 24) + 24) % 24; return (h >= 2 && h < 8 ? .03 : h >= 19 || h < 1 ? 1 : h < 10 ? .25 : .45) * lively[c][i]; };
    const pick = (q, l, all) => { let x = q * all; for (let i = 0; i < l.length; i++) if ((x -= l[i]) <= 0) return i; return l.length - 1; };
    if (!lively[c]) { lively[c] = w.map((_, i) => .5 + die(from + i, 44)); near[c] = w.map((_, a) => w.map((_, i) => i === a ? 0 : Math.exp(-Math.abs(npcK(from + i) - npcK(from + a)) / .3))); } const slot = (n % 288 + 288) % 288, T0 = clockOf[c * 288 + slot] || (() => { const l = w.map((_, i) => up(i)); return clockOf[c * 288 + slot] = [l, l.reduce((a, b) => a + b, 0)]; })(); const a = pick(r(1), T0[0], T0[1]); if (r(2) > T0[0][a] * 1.4) return; const l2 = T0[0].map((v, i) => v * near[c][a][i]), b = pick(r(3), l2, l2.reduce((a, b) => a + b, 0)), A = w[a], B = w[b], bank = r(4) < .62, form = i => (die(Math.floor((t / 60 + zone[i]) / 24) + 500, from + i, 45) - .5) * .18;
    const gap = bank ? ((A.goal - A.net) - (B.goal - B.net)) / 2500 : ((A.aim - A.lp) - (B.aim - B.lp)) * 1.2, fair = .5 + (A.rate - B.rate) * 1.6 + form(a) - form(b), p = Math.max(.15, Math.min(.85, fair + gap * .5)), won = r(5) < p, q = Math.max(.25, Math.min(.75, fair));
    const unit = bank ? .024 : .17, size = (Math.abs(bell(6)) * .8 + .12) * unit * 2 * (won ? 1 - q : q), low = bell(8) * unit * .8 - size / 2 + (bank ? .002 : .1), cut = v => Math.round(v * (bank ? 1e4 : 1e3)) / (bank ? 1e4 : 1e3);
    let x = cut(Math.max(-.6, low)), y = cut(Math.max(-.6, low) + size); if (x === y) y += bank ? 1e-4 : 1e-3; if (won) [x, y] = [y, x];
    for (const [P, o, m, h] of [[A, from + b, x, y], [B, from + a, y, x]]) { P[m > h ? 'w' : 'l']++; if (bank) P.net = Math.max(0, P.net + Math.round(m * 1e4) - Math.round(h * 1e4)); else P.lp += npcTo(m, h); P.log.unshift({ t: t + Math.floor(r(9) * 5), k: bank ? 'b' : 'x', o, m, h }); P.log.length = Math.min(10, P.log.length); }
  }
  function npcWorld(s) { // from four days before the opening until now. Kept, so only the new battles are worked out
    const n = Math.floor(npcMin(s) / 5); if (!circle || circle.n > n) circle = { n: -1153, w: Array.from({ length: NPCS }, (_, i) => { const k = npcK(i), rate = .42 + .19 * k + .03 * (die(i, 42) - .5), N = 46 + Math.floor(die(i, 41) * 90 + k * 110), goal = npcNet(i), aim = npcAim(i); return { rate, goal, aim, w: Math.round(N * rate), l: N - Math.round(N * rate), net: goal, lp: aim, log: [], first: N }; }) };
    while (circle.n < n) { circle.n++; for (let c = 0; c < CIRCLES.length; c++) npcStep(circle.w, circle.n, c); } return circle.w;
  }
  const npcSum = (l, k) => l.reduce((a, x) => a + (x ? x[k] : 0), 0), npcSoft = (v, most) => most * Math.tanh(v / most);
  const npcOf = (s, i) => { const c = npcWorld(s)[i], add = [real && real[i], s.big && s.big.vs && s.big.vs[i]], w = c.w + npcSum(add, 0), l = c.l + npcSum(add, 1); return { n: w + l, w, day: Math.round(c.first * (1.15 + .35 * die(i, 43)) + (w + l - c.first) * 1.2), total: Math.max(0, Math.round(c.net + npcSoft(npcSum(add, 2), 1500))), px: Math.max(100, Math.round(Math.exp(c.lp + npcSoft(npcSum(add, 3) / 1e4, .3)))), log: c.log }; };
  const botCard = (s, i) => { const c = npcOf(s, i); return { ...c, r: AF.rankAt(c.total, topRank) }; };
  // Your battle is over: it goes in your history, and into the record of the computer player you met
  function vsNote(s, k, foe, me, his) {
    if (!s.big || !foe) return; const m = Math.round(me * 1e4) / 1e4, h = Math.round(his * 1e4) / 1e4, bot = foe.bot, [, cc] = String(foe.look || '').split('~'); s.big.log = [{ t: npcMin(s), k, o: bot === undefined ? [[...String(foe.n || '?')].slice(0, 12).join(''), /^[A-Z]{2}$/.test(cc || '') ? cc : ''] : bot, m, h }, ...(s.big.log || [])].slice(0, 10);
    if (bot !== undefined) { const c = (s.big.vs || (s.big.vs = {}))[bot] || (s.big.vs[bot] = [0, 0, 0, 0]); if (h !== m) c[h > m ? 0 : 1]++; if (k === 'b') c[2] += Math.round(h * 1e4) - Math.round(m * 1e4); else c[3] += Math.round(npcTo(h, m) * 1e4); }
  }
  // What happened in a battle, for who opens it later. v: how far each stock moved, a and b: what the two bet (parts, minus = fall), la and lb: both results as they grew. Of the exchange only la and lb
  const vsD = d => { const li = l => Array.isArray(l) && l.length > 1 && l.length <= 16 && l.every(v => Number.isSafeInteger(v) && Math.abs(v) < 1e6), tb = (l, most) => Array.isArray(l) && l.length < 7 && l.every(r => Array.isArray(r) && r.length === C.desk.stocks.length && r.every(v => Number.isSafeInteger(v) && Math.abs(v) <= most)); return !!d && li(d.la) && li(d.lb) && (d.v === undefined ? d.a === undefined && d.b === undefined : tb(d.v, 9999) && tb(d.a, 6) && tb(d.b, 6) && d.v.length === d.a.length && d.v.length === d.b.length); };
  const vsLines = (s, a, b) => { const g = s.big && (s.big.log || [])[0], cut = l => { const o = []; for (let i = 0; i < l.length; i += 5) o.push(Math.round((l[i] - 1) * 1e4)); if ((l.length - 1) % 5) o.push(Math.round((l[l.length - 1] - 1) * 1e4)); return o; }; if (!g || g.k !== 'x' || g.d) return; const d = { la: cut(a), lb: cut(b) }; if (vsD(d)) g.d = d; };
  const vsOk = x => !!x && Number.isSafeInteger(x.t) && (x.k === 'b' || x.k === 'x') && (Array.isArray(x.o) ? x.o.length === 2 && typeof x.o[0] === 'string' && x.o[0].length <= 30 && /^([A-Z]{2})?$/.test(x.o[1]) : Number.isInteger(x.o) && x.o >= 0 && x.o < NPCS) && [x.m, x.h].every(v => Number.isFinite(v) && v >= -1 && v <= 50), vsSum = c => Array.isArray(c) && c.length === 4 && c.every(Number.isSafeInteger) && c[0] >= 0 && c[1] >= 0;
  /* The same as one short line, so that others can see it too. "b1f.3.-2s.1a": kind and minute, who, yours, his. In numbers of 36 */
  const vsLine = (s, room) => { const z = n => Math.round(n).toString(36), b = s.big || {}, all = Object.entries(b.vs || {}).sort((p, q) => q[1][0] + q[1][1] - p[1][0] - p[1][1]).map(([i, c]) => [z(+i), ...c.map(z)].join('.')); while (all.length && all.join(',').length > room - 190) all.pop(); const sums = all.join(','); let l = (b.log || []).map(x => [x.k + z(x.t), Array.isArray(x.o) ? '*' + x.o[1] + '*' + x.o[0].replace(/[.,~]/g, '') : z(x.o), z(x.m * 1e4), z(x.h * 1e4)].join('.')); while (l.length && l.join(',').length + sums.length + 1 > room) l.pop(); return [l.join(','), sums]; };
  function vsRead(log, sums) { const z = x => parseInt(x, 36), l = String(log || '').split(',').slice(0, 10).map(t => { const [a, o, m, h] = t.split('.'); if (!h) return null; const who = o[0] === '*' ? o.split('*') : null; return { t: z(a.slice(1)), k: a[0], o: who ? [who.slice(2).join('*'), who[1]] : z(o), m: z(m) / 1e4, h: z(h) / 1e4 }; }).filter(vsOk), vs = {}; for (const t of String(sums || '').split(',')) { const [i, ...c] = t.split('.').map(z); if (i >= 0 && i < NPCS && vsSum(c)) vs[i] = c; } return { log: l, vs }; }
  const fundFoe = s => { const px = Math.round(100 * fundPx(s.co)), l = fundBots(s).filter(b => b.bot !== s.co.met).sort((a, b) => Math.abs(Math.log(a.px / px)) - Math.abs(Math.log(b.px / px))).slice(0, 5); return l[Math.floor(Math.random() * l.length)]; };
  function fundBegin(s, foe) { fundSettle(s); const why = fundCan(s); if (why) return no(why); const c = s.co; if (!c.base) c.base = c.v; s.today.fund = (s.today.fund || 0) + 1; c.run = 1; if (s.big && foe) { c.vs = Math.round(Math.max(.02, Math.min(50, foe.end)) * 1e4) / 1e4; s.big.who = foe.bot === undefined ? [String(foe.n || '?').slice(0, 24), String(foe.look || '').split('~')[1] || ''] : foe.bot; if (foe.bot !== undefined) c.met = foe.bot; } return yes({ n: fundN(c), px: fundPx(c), half: halfLeft(s) > 0, eyes: fundEyes(s) }); }
  const fundMark = (s, pot) => { if (s.co && s.co.run !== undefined && Number.isFinite(pot)) s.co.run = Math.round(Math.max(.02, Math.min(50, pot)) * 1e4) / 1e4; };
  function fundEnd(s, pot, hi, lo) { // the bell: the price moves for everybody who owns a share
    const c = s.co; if (!c || c.run === undefined || c.st !== 'live') return no('Not now.'); fundMark(s, pot); const me = c.run - 1, a = fundPx(c), was = c.v, own = coValue(s), vs = s.big && c.vs !== undefined ? c.vs - 1 : null, half = vs === null && me < 0 && halfLeft(s) > 0, move = vs === null ? fundMove(fundN(c), a, me, half) : fundVs(s, me, vs); if (vs !== null && s.big.who !== undefined) { const o = s.big.who, w = s.big.duo || (s.big.duo = [0, 0]); vsNote(s, 'x', Array.isArray(o) ? { n: o[0], look: '~' + o[1] } : { bot: o }, me, vs); if (me !== vs) w[me > vs ? 0 : 1]++; delete s.big.who; } delete c.run; delete c.vs; if (half) s.today.half = (s.today.half || 0) + 1; if (me === 0) mark(s, 'idle'); if (me <= -.3) mark(s, 'wreck'); if (move >= .1) mark(s, 'up10');
    c.v = Math.max(1e6, Math.round(c.v * (1 + move))); const z = fundPx(c), R = x => Math.max(1, Math.round(x * 100)); c.h = [...(c.h || []), [R(a), R(Math.max(a, z, hi || 0)), R(Math.min(a, z, lo || z)), R(z)]].slice(-T.fund.keep);
    c.r = [...(c.r || []), Math.round(move * 1e4) / 1e4].slice(-T.fund.last); if (s.big) c.hi = Math.max(c.hi || 0, ...c.h.map(x => x[3])); /* the best price of the season, for its prizes */ c.n = (c.n || 0) + 1; c.k[c.k.length - 1] = c.v; { const x = xchOf(s); x.r = [...x.r, { d: s.day, n: fundN(c), me: Math.round(me * 1e4) / 1e4, mv: Math.round((c.v / was - 1) * 1e4) / 1e4, px: R(z) }].slice(-60); } if (fundLeft(s) < 1) s.today.eve = true; const mv = c.v / was - 1; coTrim(s); return yes({ me, half, move: mv, px: z, mine: coValue(s) - own });
  }
  const fundSettle = s => s.co && s.co.run !== undefined ? fundEnd(s, s.co.run) : null; // the page was closed in the middle: what the fund had then counts
  const fundLocked = s => s.co && s.co.lock > s.day ? s.co.lock - s.day : 0, fundFree = s => !s.co ? 0 : !fundLocked(s) ? s.co.own : Math.max(0, Math.round((s.co.own - (s.co.lp || 0)) * 10) / 10); // how much of the company may be sold: only the new money stays in
  function fundAddCan(s, part) { const c = s.co; return !playing(s) || !coLive(s) || !(part > 0 && part <= 100) ? 'Not now.' : coStopped(s) ? 'Trading in your company is stopped.' : s.today.fundIn ? 'Once a day.' : coPut(s, part) < T.fund.least ? 'Not enough cash.' : ''; }
  const fundOwn = (s, cash) => Math.min(100, Math.floor((s.co.own * s.co.v + 100 * cash) / (s.co.v + cash) * 10 + 1e-6) / 10);
  function fundAdd(s, part) { // your own cash for new shares at today's price. It moves your part, never the price
    fundSettle(s); const why = fundAddCan(s, part); if (why) return no(why); const c = s.co, cash = coPut(s, part), x = (c.v + cash) / c.v, own = fundOwn(s, cash), lp = Math.min(own, Math.ceil(((fundLocked(s) ? c.lp || 0 : 0) * c.v + 100 * cash) / (c.v + cash) * 10) / 10);
    if (!c.base) c.base = c.v; c.lp = lp; s.cash -= cash; note(s, 'co', -cash); c.put += cash; c.own = own; c.base = Math.max(1, Math.round(c.base * x)); c.k = c.k.map(v => Math.round(v * x)); c.v += cash; c.k[c.k.length - 1] = c.v; c.lock = s.day + fundLock(s); s.today.fundIn = true; xNote(s, 'add', cash); return yes({ cash, own });
  }
  function fundTest(s, x) { s.sectors = [...(s.sectors || []), Math.round(Math.max(-100, Math.min(100, x)) * 10) / 10].slice(-T.fund.tests); } // the free test before you choose: how well you caught the moves
  function coNews(s) {
    const c = s.co, good = !!(s.hall && s.hall.good); if (good) delete s.hall.good; else if (s.day < (c.quiet || 0) || rnd(s) >= T.co.news) return null;
    const fits = C.conews.filter(x => x.id !== c.last && (x.id !== 'bid' || c.own > 10) && (!good || x.hit > 0)); s.viv = s.viv || { m: [], new: 0 }; let seen = s.viv.seen || [];
    if (fits.every(x => seen.includes(x.id))) seen = seen.slice(-T.co.newsGap); // every story told: start again, but not with the newest ones
    const fresh = fits.filter(x => !seen.includes(x.id)), own = [], all = fresh, list = own.length && (!all.length || rnd(s) < T.co.newsOwn) ? own : all, x = list[Math.floor(rnd(s) * list.length)]; if (!x) return null;
    coGrow(c, x.hit); c.news = x.id; c.last = x.id; s.viv.seen = [...seen, x.id]; c.quiet = s.day + T.co.newsRest; viv(s, 'news', x.id, x.hit); return x;
  }
  const pickCost = (s, p) => Math.ceil(s.co.v * ((p.cost || 0) + (p.back || 0)) / 100), pickCash = (s, p) => Math.floor(s.co.v * (p.sell || 0) / 100 * (1 + (p.prem || 0) / 100));
  function newsCan(s, i) { // why a pick is not possible, or ''
    const c = s.co, x = c && c.news && newsOf(c.news), p = x && x.picks[i]; if (!playing(s) || !p || c.st !== 'live') return 'Not now.';
    return s.cash < pickCost(s, p) ? 'Not enough cash.' : p.sell && fundLocked(s) && fundFree(s) < p.sell ? 'Your new money is locked.' : p.sell && c.own - p.sell < T.co.hold - 1e-6 ? 'Keep 10% to stay in control.' : p.back && c.own > 100 - p.back ? 'Nobody has 2% to sell.' : '';
  }
  function newsPick(s, i) {
    const why = newsCan(s, i); if (why) return no(why); const c = s.co, x = newsOf(c.news), p = x.picks[i], fee = pickCost(s, p), cash = pickCash(s, p);
    if (fee) { s.cash -= fee; note(s, 'co', -fee); c.put += fee; } if (p.back) c.own += p.back;
    if (cash) { s.cash += cash; note(s, 'co', cash); c.took += cash; c.own -= p.sell; coGood(s); }
    let r = rnd(s) * 100, k = 0; while (k < p.out.length - 1 && r >= p.out[k][0]) r -= p.out[k++][0];
    coGrow(c, p.out[k][1]); if (p.out[k][2]) heatUp(hallOf(s), p.out[k][2]); c.k[c.k.length - 1] = c.v; delete c.news;
    viv(s, 'act', x.id, i, k, p.out[k][1], cash - fee); vivRead(s); return yes({ move: p.out[k][1], cash: cash - fee });
  }
  function coStart(s, kind, part, name) {
    if (!coOpen(s) || s.co || s.day < (s.coRest || 0) || !C.firms.some(f => f.id === kind) || !T.co.parts.includes(part)) return no('Not now.');
    const put = coPut(s, part); if (put < T.co.least) return no('Not enough cash.');
    s.cash -= put; note(s, 'co', -put); s.co = { kind, name: cleanName(name) || cleanName(C.firms.find(f => f.id === kind).name), put, v: put, own: 100, st: 'new', k: [put], took: 0 }; xNote(s, 'start', put); viv(s, 'hello', put);
    return yes({ put });
  }
  function coList(s, part, price) { // open the order book. No way back until it closes
    const c = s.co; if (!playing(s) || !c || c.st !== 'new' || !T.co.sell.includes(part) || !T.co.price.includes(price)) return no('Not now.');
    delete c.deal; delete c.dump; c.st = 'book'; c.part = part; c.price = price; c.left = T.co.days; c.orders = 0; c.in = []; c.deal = 0; viv(s, 'open', part, price); coAsk(s); return yes({});
  }
  // How many orders a normal night brings, in % of what you sell. Cheap shares, a small part, a good market and a good talker bring more
  const coDraw = s => T.co.night * (s.co.price < 0 ? 1.4 : s.co.price ? .7 : 1) * (s.co.part < 20 ? 1.2 : s.co.part > 30 ? .8 : 1) * (1 + .015 * (Math.min(5, s.skills.tongue) + big(s.skills.tongue))) * (s.mkt.mood === 'bull' ? 1.1 : s.mkt.mood === 'bear' ? .8 : 1);
  function coBuyers(s) {
    const c = s.co, pool = C.buyers.map((b, i) => i); c.come = [];
    for (let q = 0; q < 3; q++) { const i = pool.splice(Math.floor(rnd(s) * pool.length), 1)[0], b = C.buyers[i], n = b.n[0] + Math.floor(rnd(s) * (b.n[1] - b.n[0] + 1)); c.come.push({ b: i, n, bid: Math.round(100 * (b.from + rnd(s) * (b.to - b.from))), st: 0 }); }
  }
  const coBid = (s, x) => Math.floor(s.co.v * Math.min(x.n, s.co.own) / 100 * (1 + x.bid / 100));
  const coTalk = s => Math.min(.75, .35 + .02 * s.skills.tongue) + slow(s.skills.tongue, 20, .002); // the chance that a haggle works
  /* The exchange notebook, for the owner's page: s.xch = { r: rounds, m: money moves }. Only notes: they change nothing in the run.
     r: { d: day, n: sectors, me: the owner's result, mv: what the price did, px: the price after it in cents }. m: { d, k: what, c: cash, w: won, f: whose fund } */
  const xchOf = s => s.xch || (s.xch = { r: [], m: [] }), XK = ['start', 'list', 'add', 'offer', 'pay', 'end', 'buy', 'sell'];
  const xNote = (s, k, c, w, f) => { const x = xchOf(s); x.m = [...x.m, { d: s.day, k, c: Math.round(c), ...(w === undefined ? {} : { w: Math.round(w) }), ...(f ? { f } : {}) }].slice(-40); };
  const xchOk = x => { const num = v => v === undefined || Number.isFinite(v), row = v => !!v && Number.isSafeInteger(v.d) && num(v.at); return !!x && Array.isArray(x.r) && Array.isArray(x.m) && x.r.length <= 60 && x.m.length <= 40 && x.r.every(v => row(v) && [v.n, v.me, v.mv, v.px].every(Number.isFinite)) && x.m.every(v => row(v) && XK.includes(v.k) && Number.isFinite(v.c) && num(v.w) && (v.f === undefined || (typeof v.f === 'string' && v.f.length <= 40))); };
  function coEnd(s) { const c = s.co; s.co = null; s.coRest = s.day + T.co.rest; viv(s, 'bye', c.put, c.took, T.co.rest); return c; }
  const coGood = s => { if (s.co.took > s.co.put) s.did.cogain = true; };
  function coSell(s, i) {
    const c = s.co, x = c && c.st === 'live' && c.come[i]; if (!playing(s) || !x || x.st > 1) return no('Not now.'); if (fundLocked(s) && fundFree(s) < Math.min(x.n, c.own)) return no('Your new money is locked.');
    if (c.own - Math.min(x.n, c.own) < T.co.hold - 1e-6) return no('Keep 10% to stay in control.');
    const cash = coBid(s, x), n = Math.min(x.n, c.own); s.cash += cash; note(s, 'co', cash); c.took += cash; c.own = Math.round((c.own - n) * 10) / 10; x.st = 2; if (!fundLocked(s)) delete c.lp; xNote(s, 'offer', cash); coGood(s);
    return yes({ cash, n, end: c.own ? null : coEnd(s) });
  }
  function coHaggle(s, i) { // once with each buyer: a better price, or they walk out
    const c = s.co, x = c && c.st === 'live' && c.come[i]; if (!playing(s) || !x || x.st) return no('Not now.');
    if (rnd(s) < coTalk(s)) { x.st = 1; s.did.haggle = true; x.bid += Math.round(T.co.haggle * 100); return yes({ up: true }); }
    x.st = 3; return yes({ up: false });
  }
  /* A part of your own shares, any day, straight into the market: 5% under the price, the same as for all of it. The owner's shares carry 10 votes each, so 10% of the company is enough to stay in control. That part goes only with the whole company.
     cash: how much of your part you sell, at the price of now, in cents. */
  /* One table of who holds what. When a real player buys, the company gives out new shares, so everybody's part gets smaller and the price stays. What the owner sells goes to the NPC holders, so the whole stays the same and they get exactly what he let go.
     c.held: what real players hold in shares now, in cents, as the market told it. coCap: all shares together, coPart: your part of them in percent (own: another part of yours, v: another value) */
  const coCap = (c, v = c.v) => v + (c.held || 0), coPart = (c, own = c.own, v = c.v) => Math.round(own * v / coCap(c, v) * 10) / 10;
  /* The boss of a fund gets a part of what his shareholders win, after every session: 20% while their money is no more than his own, 5% on the part up to 10 times, 0.5% up to 100 times, and so on. x: their money in times of his. The table does the real sum (account/boss-bonus.sql), this one only shows it. */
  const BONUS = [[1, .2], [10, .05], [100, .005], [1000, .0005]], coBonus = x => { if (!(x > 0)) return .2; let r = 0, lo = 0, hi = 1, p = .2; for (let i = 0; i < 14 && x > lo; i++) { r += p * (Math.min(x, hi) - lo); lo = hi; hi *= 10; p = i ? p / 10 : .05; } return r / x; };
  /* The lottery of all players (js/lotto.js). The table counts the tickets, here they are paid for. s.lot = { id: the pool, n: tickets paid in it, end: when it is drawn, got: pools whose prize is already in the cash } */
  const LOTTO = { ticket: 1e6, most: 1000 }, lotOk = l => l && Number.isSafeInteger(l.id) && l.id >= 0 && Number.isSafeInteger(l.n) && l.n >= 0 && l.n <= LOTTO.most && Number.isSafeInteger(l.end) && Array.isArray(l.got) && l.got.length <= 20 && l.got.every(Number.isSafeInteger), lotOf = s => s.lot || (s.lot = { id: 0, n: 0, end: 0, got: [] });
  function lotBuy(s, id, n) { const l = lotOf(s), pay = Math.min(s.cash, n * LOTTO.ticket); if (!(Number.isSafeInteger(n) && n > 0)) return no('Not now.'); if (l.id !== id) { l.id = id; l.n = 0; } l.n = Math.min(LOTTO.most, l.n + n); mark(s, 'lot1'); if (l.n >= LOTTO.most) mark(s, 'lotall'); s.cash -= pay; note(s, 'lot', -pay); return yes({ pay }); }
  function lotWin(s, id, prize) { const l = lotOf(s); if (l.got.includes(id) || !(Number.isSafeInteger(prize) && prize > 0)) return no('Not now.'); l.got = [...l.got, id].slice(-20); mark(s, 'lotwin'); s.cash += prize; note(s, 'lot', prize); return yes({ prize }); }
  function lotSee(s, id, mine, end) { const l = lotOf(s); if (l.id === id) { if (mine > l.n) lotBuy(s, id, mine - l.n); } else { l.id = id; l.n = mine; } l.end = Math.round(end); } // tickets the table has and the run never paid for, because the line broke
  function coFee(s, n) { if (!(Number.isSafeInteger(n) && n > 0)) return no('Not now.'); n += Math.floor(n * ceoMore(s)); s.cash += n; note(s, 'co', n, 'bonus'); const c = s.co; if (c) { c.took += n; c.fees = (c.fees || 0) + n; c.fl = [...(c.fl || []), [s.day, n]].slice(-12); } return yes({ n }); }
  const coCashMost = s => { const c = s.co; return !c || c.st !== 'live' || coStopped(s) ? 0 : Math.max(0, Math.floor(c.v * Math.min(fundFree(s), c.own - T.co.hold) / 100)); };
  function coCash(s, gross) {
    const c = s.co; if (!playing(s) || !c || c.st !== 'live' || c.run !== undefined || coStopped(s)) return no('Not now.'); if (!(Number.isSafeInteger(gross) && gross > 0 && gross <= coCashMost(s))) return no(fundLocked(s) ? 'Your new money is locked.' : 'Not now.');
    const n = Math.max(.1, Math.ceil(gross / c.v * 1000 - 1e-6) / 10), cash = Math.floor(gross * coPays(s)); s.cash += cash; note(s, 'co', cash); c.took += cash; c.own = Math.round((c.own - n) * 10) / 10; if (!fundLocked(s)) delete c.lp; xNote(s, 'offer', cash); coGood(s); return yes({ cash, n });
  }
  function coQuit(s) { // everything at once, for less
    const c = s.co; if (!playing(s) || !c || c.st === 'book' || coStopped(s)) return no('Not now.'); if (fundLocked(s)) return no('Your new money is locked.'); fundSettle(s);
    const cash = Math.floor(coValue(s) * coPays(s)); s.cash += cash; note(s, 'co', cash); c.took += cash; xNote(s, 'end', cash, c.took - c.put); coGood(s); return yes({ cash, end: coEnd(s) });
  }
  function coNight(s) {
    fundSettle(s); const c = s.co; if (!c) { hallNight(s, 0); return null; } const f = C.firms.find(x => x.id === c.kind), was = c.v, r = { name: c.name, st: c.st };
    const mood = s.mkt.mood === 'bull' ? .003 : s.mkt.mood === 'bear' ? -.004 : 0, grow = x => { c.v = Math.max(1e6, Math.round(c.v * x)); };
    const dice = gauss(s); if (c.st !== 'live') grow(1 + Math.max(-.3, Math.min(.3, f.up + mood + f.wild * dice))); peerNight(s, f.pw, dice);
    // A listed fund moves only when its owner does something: trades a round, moves the price, answers the news or leaves it. Nobody trades for him and there is no luck in the night
    if (c.st === 'book') {
      const n = Math.round(coDraw(s) * (.6 + .8 * rnd(s))), late = c.ask, deal = c.deal || 0; delete c.ask; c.orders += n; c.in.push(n); if (late) viv(s, 'late', late); r.got = n; r.orders = c.orders;
      if (--c.left <= 0) {
        const sold = Math.floor(c.part * Math.min(100, c.orders) / 100);
        if (c.orders < T.co.enough) { grow(T.co.flop); r.done = 'flop'; c.st = 'new'; viv(s, 'flop', c.orders); }
        else { // sold at your price, then the first day of trading: many orders and a small part push it up
          const cash = Math.floor(c.v * sold / 100 * (1 + (c.price + deal) / 100) * (1 - T.co.cut)); s.cash += cash; note(s, 'co', cash); c.took += cash; c.own -= sold; xNote(s, 'list', cash);
          const pop = Math.max(-.08, Math.min(T.co.pop, (c.orders - 100) / 400)) * Math.min(1.2, Math.sqrt(c.part / 25)) - (c.dump ? T.co.dump : 0); grow(1 + pop); c.st = 'live'; c.base = c.v; c.h = []; c.r = []; c.n = 0; s.did.listed = true; coGood(s); Object.assign(r, { done: 'live', cash, sold, pop }); viv(s, 'live', sold, cash, Math.round(pop * 1000) / 10, c.own);
        }
        for (const k of ['part', 'price', 'left', 'orders', 'in', 'deal', 'dump']) delete c[k];
      } else { r.left = c.left; viv(s, 'night', n, c.orders, c.left); coAsk(s); }
    }
    if (c.news) { const x = newsOf(c.news); delete c.news; if (x) { coGrow(c, x.idle); viv(s, 'idle', x.id, x.idle); } } // nobody answered
    const up = hallNight(s, was); if (up) r.hall = up;
    if (c.st === 'live' && !r.done && !(up && up.caught) && !coStopped(s)) { const x = coNews(s); if (x) r.news = x.id; }
    if (c.st === 'live') { if (coStopped(s)) c.come = []; else { coBuyers(s); if (s.hall && s.hall.nice) for (const x of c.come) x.bid = Math.min(20, x.bid + 3); } if (s.hall) delete s.hall.nice; }
    if (c.st === 'live' && !r.done) { if (up && up.caught) viv(s, 'stop', up.fine, up.days); else if (!r.news) { const x = [...c.come].sort((a, b) => b.bid - a.bid)[0]; if (x && x.bid >= 8 && s.day >= (c.call || 0)) { c.call = s.day + 3; viv(s, 'buyer', x.b, x.n, x.bid, coBid(s, x)); } } } // a good buyer, at most every three days
    c.k.push(c.v); if (c.k.length > T.co.keep) c.k.shift(); r.move = c.v / was - 1; coTrim(s); r.v = c.v; return r;
  }
  /* Shares of a friend's company, see account/stock.sql. The online table is the referee. This is your side of it.
     s.peer = { own: { id, put, v: what the pot is worth to you now, k: the price, day, ok: the table knows it }, buys: [{ id, shop, name, firm, cost, entry, now, day, ok }] }
     The price follows the luck of the company only: no slow growth, no moves from the second floor. So neither side starts ahead. */
  const peerOf = s => s.peer || (s.peer = { own: null, buys: [] }), peerIn = s => (s.peer ? s.peer.buys : []).reduce((n, b) => n + b.cost, 0);
  const peerNight = (s, wild, dice) => { const o = s.peer && s.peer.own; if (!o) return; o.k.push(Math.max(1, Math.min(1e8, Math.round(o.k[o.k.length - 1] * Math.exp(wild * dice - wild * wild / 2))))); if (o.k.length > T.peer.keep) o.k.shift(); };
  const peerPot = (s, part) => Math.floor(Math.min(s.cash, worth(s) * part / 100, 1e11) / 100) * 100;
  function peerOpen(s, id, part) { // lock the pot. It is out of your hands until you close
    if (!playing(s) || s.phase !== 'free' || !s.co || s.co.st !== 'live' || s.peer && s.peer.own || !T.peer.pots.includes(part)) return no('Not now.');
    const put = peerPot(s, part); if (put < T.peer.least) return no('Not enough cash.');
    s.cash -= put; note(s, 'peer', -put); peerOf(s).own = { id, put, v: put, k: [T.peer.start], day: s.day, ok: false }; return yes({ put });
  }
  const peerShut = s => { const o = s.peer && s.peer.own; return !!o && (!s.co || s.day >= o.day + T.peer.hold); }; // may you close it?
  function peerEnd(s, id, cash) { // the table paid everybody. What is left is yours
    const o = s.peer && s.peer.own; if (!o || o.id !== id) return no('Not now.'); s.cash += cash; note(s, 'peer', cash); s.peer.own = null; return yes({ cash, won: cash - o.put });
  }
  const peerMost = (s, room) => Math.max(0, Math.floor(Math.min(s.cash, worth(s) * T.peer.most / 100 - peerIn(s), room, 1e11) / 100) * 100);
  function peerBuy(s, id, x, part) {
    if (!playing(s) || s.phase !== 'free' || !T.peer.parts.includes(part) || (s.peer ? s.peer.buys : []).some(b => b.shop === x.id)) return no('Not now.');
    const cost = Math.floor(peerMost(s, x.room) * part / 10000) * 100, now = x.k[x.k.length - 1]; if (cost < T.peer.buy) return no('Not enough cash.');
    s.cash -= cost; think(s); note(s, 'peer', -cost); friendDeal(s, cleanName(x.firm), 'b', -cost, 0); peerOf(s).buys.push({ id, shop: x.id, name: cleanName(x.who) || '?', firm: cleanName(x.firm) || '?', cost, entry: now, now, day: s.day, ok: false }); return yes({ cost });
  }
  const peerBet = (s, id) => (s.peer ? s.peer.buys : []).find(b => b.id === id), peerFree = (s, b) => b.ok && s.day >= b.day + T.peer.hold;
  function peerDone(s, id, cash) { // sold, closed by the owner, or it never went through
    const b = peerBet(s, id); if (!b) return no('Not now.'); s.cash += cash; note(s, 'peer', cash); if (cash) friendDeal(s, b.firm, 's', cash, cash - b.cost); s.peer.buys.splice(s.peer.buys.indexOf(b), 1); return yes({ cash, won: cash - b.cost, firm: b.firm });
  }
  const goodPeer = (s, int) => { const x = s.peer, id = v => typeof v === 'string' && /^[0-9a-f-]{36}$/.test(v), name = v => typeof v === 'string' && v.length > 0 && cleanName(v) === v || v === '?'; if (x === undefined) return true; const o = x && x.own;
    return !!x && (o === null || !!o && id(o.id) && int(o.put, 1) && int(o.v, 0) && int(o.day, 1, s.day) && typeof o.ok === 'boolean' && Array.isArray(o.k) && o.k.length > 0 && o.k.length <= T.peer.keep && o.k.every(v => int(v, 1, 1e8)))
      && Array.isArray(x.buys) && x.buys.length <= 60 && x.buys.every(b => b && id(b.id) && id(b.shop) && name(b.name) && name(b.firm) && int(b.cost, 1, 1e11) && int(b.entry, 1, 1e8) && int(b.now, 1, 1e8) && int(b.day, 1, s.day) && typeof b.ok === 'boolean'); };
  /* The player market, see account/market.sql. The online table keeps the prices; this is your side of it.
     s.mk = { id: your own fund on the table, buys: [{ id, shop, name, firm, cost, entry, now, day, ok: the table knows it, ask: minutes left until a sell order is paid }] }
     Somebody with a debt can only look. Under T.mk.free only a part of your worth may go in, so nobody skips the game by copying a good player. */
  const mkOf = s => s.mk || (s.mk = { buys: [] }), mkIn = s => s.mk ? s.mk.buys.reduce((n, b) => n + b.cost, 0) : 0, mkBet = (s, id) => (s.mk ? s.mk.buys : []).find(b => b.id === id);
  // The abilities on the market of real players. Nerve: more of a small worth may go in, a bonus on a sale with a profit, new money in your own fund is free sooner. Tongue: a smaller fee on your own shares
  const mkPart = s => Math.min(80, T.mk.part + 5 * level(s, 'nerve')), past = (s, k) => Math.max(0, level(s, k) - T.peak.from), mkBonus = s => Math.min(.1, .005 * level(s, 'nerve')) + T.peak.prize * past(s, 'nerve'), fundLock = s => level(s, 'nerve') >= T.peak.open ? 0 : Math.max(1, T.fund.lock - Math.floor(level(s, 'nerve') / 4)), coPays = s => level(s, 'tongue') >= T.peak.free ? 1 : Math.min(.99, T.co.quit + .003 * level(s, 'tongue'));
  const ceoMore = s => T.peak.ceo * past(s, 'tongue') + T.peak.ceoStep * T.peak.ceoUp.filter(n => level(s, 'tongue') >= n).length, fundEyes = s => ({ fake: level(s, 'instinct') >= T.peak.fake, warn: T.peak.warn.filter(n => level(s, 'instinct') >= n).length, calm: 1 - Math.min(T.peak.calmMost, T.peak.calm * past(s, 'instinct')) });
  const halfDay = s => T.peak.half.filter(n => level(s, 'nerve') >= n).length, halfLeft = s => Math.max(0, halfDay(s) - (s.today.half || 0)); // losing sessions of your fund that count half
  const mkCapped = s => worth(s) < T.mk.free, mkMost = s => Math.max(0, Math.floor(stake(s, mkCapped(s) ? Math.min(s.cash, worth(s) * mkPart(s) / 100 - mkIn(s) - optIn(s) - dtIn(s)) : s.cash) / 100) * 100);
  const mkCan = (s, part) => !playing(s) || s.phase !== 'free' ? 'Clear the debt first.' : (s.mk ? s.mk.buys.length : 0) >= T.mk.most ? 'Too many plans at once.' : Math.floor(mkMost(s) * part / 10000) * 100 < T.mk.least ? 'Not enough cash.' : '';
  function mkBuy(s, id, x, cost) { const why = mkCan(s, 100); if (why) return no(why); if (!(Number.isSafeInteger(cost) && cost >= T.mk.least && cost <= mkMost(s))) return no('Not enough cash.'); s.cash -= cost; think(s); note(s, 'peer', -cost); friendDeal(s, cleanName(x.firm), 'b', -cost, 0); mkOf(s).buys.push({ id, shop: x.id, name: cleanName(x.who) || '?', firm: cleanName(x.firm) || '?', cost, entry: +x.price, now: +x.price, day: s.day, ok: false }); xNote(s, 'buy', cost, undefined, cleanName(x.firm) || '?'); return yes({ cost }); }
  function mkDone(s, id, cash) { const b = mkBet(s, id); if (!b) return no('Not now.'); const extra = b.ok && cash > b.cost ? Math.floor((cash - b.cost) * mkBonus(s)) : 0; cash += extra; if (b.ok) { if (cash - b.cost >= 1e8) mark(s, 'mkw1m'); if (cash - b.cost >= 1e9) mark(s, 'mkw10m'); if (cash >= 2 * b.cost) mark(s, 'mkx2'); } s.cash += cash; note(s, 'peer', cash); if (cash) friendDeal(s, b.firm, 's', cash, cash - b.cost); if (b.ok) xNote(s, 'sell', cash, cash - b.cost, b.firm); else if (s.xch) { const i = s.xch.m.map(m => m.k === 'buy' && m.f === b.firm && m.c === b.cost).lastIndexOf(true); if (i >= 0) s.xch.m.splice(i, 1); } // never went through: as if it was not there
    s.mk.buys.splice(s.mk.buys.indexOf(b), 1); return yes({ cash, won: cash - b.cost, firm: b.firm, extra }); }
  // Sell a part: the part gets a number of its own (b.from = where it was cut off). Not sold after all: it goes back
  function mkSplit(s, id, fresh, cost) { const b = mkBet(s, id); if (!b || !b.ok || b.ask !== undefined || b.from || !(Number.isSafeInteger(cost) && cost > 0 && cost < b.cost) || s.mk.buys.length >= 60) return null; const part = b.fee ? Math.floor(b.fee * cost / b.cost) : 0, prem = b.prem ? Math.floor(b.prem * cost / b.cost) : 0; b.cost -= cost; const x = { ...b, id: fresh, cost, from: id }; if (b.fee) { x.fee = part; b.fee -= part; } if (b.prem) { x.prem = prem; b.prem -= prem; } s.mk.buys.push(x); return x; }
  function mkJoin(s, id) { const x = mkBet(s, id), b = x && x.from && mkBet(s, x.from); if (!b) { if (x) delete x.from; return; } b.cost += x.cost; s.mk.buys = s.mk.buys.filter(y => y !== x); }
  /* Options on the funds of real players, see js/options.js and account/options.sql. s.opt = { l: [{ id, shop, name, firm, put, k: strike in cents, t: rounds, cost, px: the price of one, ask: the price you saw, day, ok: the table knows it, now: worth, left: rounds left }] } */
  const optIn = s => s.opt ? s.opt.l.reduce((n, o) => n + o.cost, 0) : 0, optOf = (s, id) => (s.opt ? s.opt.l : []).find(o => o.id === id), optMost = s => mkMost(s), optCan = s => !playing(s) || s.phase !== 'free' ? 'Clear the debt first.' : (s.opt ? s.opt.l.length : 0) >= 30 ? 'Too many plans at once.' : '';
  function optBuy(s, x, cost) { const why = optCan(s); if (why) return no(why); if (!(Number.isSafeInteger(cost) && cost >= 10000 && cost <= optMost(s))) return no('Not enough cash.'); s.cash -= cost; const firm = cleanName(x.firm) || '?', o = { ...x, name: cleanName(x.name) || '?', firm, cost, day: s.day, ok: false }; think(s); mark(s, 'opt1'); fundDeal(s, 'opt', o, 'b', -cost, 0, {}); (s.opt.l || (s.opt.l = [])).push(o); return yes({ o }); }
  function optDone(s, id, cash, how = {}) { const o = optOf(s, id); if (!o) return no('Not now.'); if (!how.r) { if (cash > o.cost) mark(s, 'optwin'); if (cash >= 5 * o.cost) mark(s, 'optx5'); if (how.e && !cash) mark(s, 'opt0'); } const plus = cash > o.cost ? Math.floor((cash - o.cost) * af(s, 'opt')) : 0; cash += plus; buff(s, 'opt', plus); s.cash += cash; fundDeal(s, 'opt', o, 's', cash, cash - o.cost, how); // how: { e: it ended, r: the order was refused, s: the share price it was sold at }
    s.opt.l.splice(s.opt.l.indexOf(o), 1); return yes({ cash, won: cash - o.cost }); }
  // The table told the real price of an order: the statement and the order get it
  function dealFill(s, id, px) { const b = s.book.find(x => x.o && x.o.i === id.slice(0, 8) && x.a && x.a[0][1] === 'b'); if (b && px > 0) { b.o.p = Math.round(px * 100) / 100; b.o.q = Math.round(-b.n / px * 100) / 100; } }
  /* One line of the statement for an option or a day trade. o = { t: 'opt' | 'dt', i: the order, p: bought at, q: how many, put, k: strike, r: rounds, z: sold at, s: share price then, e: ended by itself, r1: refused, b: a bonus, w: what the day had won }. sum: all that went in and out, so each has its own line in the investments */
  function fundDeal(s, t, x, act, n, won, how) {
    const box = s[t] || (s[t] = { l: [] }), px = +x.px > 0 ? +x.px : 0, q = px ? Math.round(x.cost / px * 100) / 100 : 0, o = { t, i: x.id.slice(0, 8), p: Math.round(px * 100) / 100, q }; if (!Number.isSafeInteger(box.sum)) box.sum = -box.l.reduce((a, z) => a + (z.pay === undefined ? z.cost : 0), 0); box.sum += n;
    if (t === 'opt') Object.assign(o, { put: x.put, k: x.k, r: x.t }); if (t === 'dt' && x.short) o.sh = 1; if (act === 's' && !how.b && !how.r && q) o.z = Math.round((o.sh ? 2 * x.cost - n : n) / q * 100) / 100; if (how.b) delete o.sh; if (how.s > 0) o.s = Math.round(how.s); if (how.e) o.e = 1; if (how.r) o.r1 = 1; if (how.b) { o.b = 1; o.w = how.w; }
    if (n) note(s, 'peer', n); else s.book.push({ d: s.day, k: 'peer', n: 0, m: 0 }); friendDeal(s, x.firm, act, n, won); const b = s.book[s.book.length - 1]; if (b.k === 'peer') b.o = o;
  }
  const flow = (s, t) => { const x = s[t]; return !x ? 0 : Number.isSafeInteger(x.sum) ? x.sum : -x.l.reduce((a, z) => a + (z.pay === undefined ? z.cost : 0), 0); }, optMade = s => flow(s, 'opt') + optValue(s), dtMade = s => flow(s, 'dt') + dtValue(s); // what they made until now
  /* Day trades, see js/daypage.js and account/day-trade.sql. s.dt = { l: [{ id, shop, name, firm, cost, ask: the price you saw, px: bought at (null: waits for the close), day, ok: the table knows it, now: worth, pay: what the sale paid, short: true when it wins as the price falls. A sold one stays until the owner's day ends and the bonus comes }] } */
  const dtOf = (s, id) => (s.dt ? s.dt.l : []).find(o => o.id === id), dtCan = s => !playing(s) || s.phase !== 'free' ? 'Clear the debt first.' : (s.dt ? s.dt.l.length : 0) >= 60 ? 'Too many plans at once.' : '';
  function dtBuy(s, x, cost) { const why = dtCan(s); if (why) return no(why); if (!(Number.isSafeInteger(cost) && cost >= 10000 && cost <= optMost(s))) return no('Not enough cash.'); s.cash -= cost; const firm = cleanName(x.firm) || '?', o = { ...x, name: cleanName(x.name) || '?', firm, cost, px: null, day: s.day, ok: false }; think(s); mark(s, 'dt1'); fundDeal(s, 'dt', o, 'b', -cost, 0, {}); (s.dt.l || (s.dt.l = [])).push(o); return yes({ o }); }
  function dtSold(s, id, pay, how = {}) { const o = dtOf(s, id); if (!o || o.pay !== undefined) return no('Not now.'); o.pay = pay; delete o.now; s.cash += pay; fundDeal(s, 'dt', o, 's', pay, pay - o.cost, o.px ? how : { r: 1 }); return yes({ won: pay - o.cost }); }
  // A part of an order that is sold on its own: { from: the order it came out of } until the table has paid it
  function dtCut(s, id, neu, cost) { const o = dtOf(s, id); if (!o || o.pay !== undefined || !o.px || o.from || !Number.isSafeInteger(cost) || cost < 1 || cost >= o.cost) return null; const k = cost / o.cost, x = { ...o, id: neu, cost, from: id }; if (o.now !== undefined) { x.now = Math.floor(o.now * k); o.now -= x.now; } o.cost -= cost; s.dt.l.push(x); return x; }
  function dtJoin(s, id) { const x = dtOf(s, id), o = x && dtOf(s, x.from); if (!x) return; if (o && o.pay === undefined) { o.cost += x.cost; if (o.now !== undefined) o.now += x.now || 0; s.dt.l.splice(s.dt.l.indexOf(x), 1); } else delete x.from; } // the table did not sell it: back where it was
  function dtDrop(s, id) { const o = dtOf(s, id); if (!o) return no('Not now.'); s.cash += o.cost; fundDeal(s, 'dt', o, 's', o.cost, 0, { r: 1 }); s.dt.l.splice(s.dt.l.indexOf(o), 1); return yes(); } // the table said no: your money comes back
  function dtEnd(s, ids, bonus) { const l = (s.dt ? s.dt.l : []).filter(o => ids.includes(o.id)); if (!l.length || l.some(o => o.pay === undefined)) return no('Not now.'); if (bonus > 0) { mark(s, 'dtwin'); s.cash += bonus; fundDeal(s, 'dt', l[0], 's', bonus, bonus, { b: 1, w: bonus * 5 }); } s.dt.l = s.dt.l.filter(o => !l.includes(o)); return yes({ bonus }); }
  const goodDt = (s, int) => { const x = s.dt, id = v => typeof v === 'string' && /^[0-9a-f-]{36}$/.test(v), name = v => typeof v === 'string' && v.length > 0 && v.length <= 24; if (x && x.sum !== undefined && !Number.isSafeInteger(x.sum)) delete x.sum; return x === undefined || !!x && Array.isArray(x.l) && x.l.length <= 60 && x.l.every(o => o && id(o.id) && id(o.shop) && name(o.name) && name(o.firm) && int(o.cost, 1) && Number.isFinite(o.ask) && o.ask > 0 && (o.px === null || Number.isFinite(o.px) && o.px > 0) && int(o.day, 1, s.day) && typeof o.ok === 'boolean' && (o.now === undefined || int(o.now, 0)) && (o.pay === undefined || int(o.pay, 0)) && (o.short === undefined || o.short === true)); };
  const goodOpt = (s, int) => { const x = s.opt, id = v => typeof v === 'string' && /^[0-9a-f-]{36}$/.test(v), name = v => typeof v === 'string' && v.length > 0 && v.length <= 24, num = v => Number.isFinite(v) && v >= 0; if (x && x.sum !== undefined && !Number.isSafeInteger(x.sum)) delete x.sum; return x === undefined || !!x && Array.isArray(x.l) && x.l.length <= 30 && x.l.every(o => o && id(o.id) && id(o.shop) && name(o.name) && name(o.firm) && typeof o.put === 'boolean' && int(o.k, 1, 1e9) && [1, 3, 9].includes(o.t) && int(o.cost, 1) && num(o.px) && num(o.ask) && int(o.day, 1, s.day) && typeof o.ok === 'boolean' && (o.now === undefined || int(o.now, 0)) && (o.left === undefined || int(o.left, 0, 9))); };
  const goodMk = (s, int) => { const x = s.mk, id = v => typeof v === 'string' && /^[0-9a-f-]{36}$/.test(v), name = v => typeof v === 'string' && v.length > 0 && v.length <= 24; return x === undefined || !!x && (x.id === undefined || id(x.id)) && Array.isArray(x.buys) && x.buys.length <= 60 && x.buys.every(b => b && id(b.id) && id(b.shop) && name(b.name) && name(b.firm) && int(b.cost, 1) && int(b.entry, 1, 1e9) && int(b.now, 1, 1e9) && int(b.day, 1, s.day) && typeof b.ok === 'boolean' && (b.ask === undefined || int(b.ask, 0, 60)) && (b.x === undefined || Number.isFinite(b.x) && b.x > 0) && (b.fee === undefined || int(b.fee, 0)) && (b.prem === undefined || Number.isSafeInteger(b.prem)) && (b.cov === undefined || Number.isFinite(b.cov) && b.cov >= 0) && (b.from === undefined || id(b.from))) && (x.fee === undefined || !!x.fee && id(x.fee.id) && int(x.fee.t, 0)); };
  /* Upstairs at the exchange. Second floor: moves on the price of your own company, one a day. They make the watchdog look at you (heat).
     Third floor: the Candle Club. Once a day you sit down with one of four members (C.hall), and he does one thing for you at once. Each of them again after T.hall.rest days. A bottle from the bar buys one more talk today.
     s.hall = { heat, push: nights the price still falls back, at: the day you last sat with each, day: the last day you talked, more: talks still to come today or later, wine: bottles opened, cut: the next wealth tax is smaller, good: good news tonight, ... }. Not there until used. */
  const hallOf = s => s.hall || (s.hall = { heat: 0 }), hallSee = s => s.hall || { heat: 0 };
  const coLive = s => !!s.co && s.co.st === 'live', coStopped = s => !!s.hall && s.hall.stop > s.day;
  const hallMet = s => !!s.did.chair || !!s.did.club;
  const floorOpen = (s, n) => n === 1 || n === 0 ? coOpen(s) : n === 2 ? coOpen(s) && coLive(s) : playing(s) && s.phase === 'free' && worth(s) >= T.hall.from && hallMet(s);
  const heatUp = (h, n) => { h.heat = Math.max(0, Math.min(100, h.heat + n)); }, clubMore = h => { h.more = Math.min(9, (h.more || 0) + 1); };
  const hallRisk = s => { const h = hallSee(s).heat; return h > T.hall.safe ? (h - T.hall.safe) / 100 * T.hall.risk : 0; }; // the chance of being caught, each night
  const hallCost = (s, k) => !s.co ? 0 : k === 'push' ? Math.ceil(coValue(s) * T.hall.fee) : k === 'back' ? Math.ceil(s.co.v * T.hall.part) : 0;
  function hallCan(s, k) { // why a move is not possible, or ''
    const h = hallSee(s); if (!floorOpen(s, 2)) return 'Not now.';
    if (coStopped(s)) return 'Trading in your company is stopped.'; if (h.act === s.day) return 'One move a day.';
    if (k === 'push' && h.push) return 'The last jump is still falling back.'; if (k === 'back' && s.co.own > 98) return 'Nobody has 2% to sell.'; if (k === 'news' && s.day < (h.news || 0) + T.hall.news && h.news) return 'No news today.';
    return s.cash < hallCost(s, k) ? 'Not enough cash.' : '';
  }
  function hallMove(s, k, who) {
    if (!['push', 'back', 'pay', 'news'].includes(k) || k === 'news' && !['all', 'fund', 'nephew'].includes(who)) return no('Not now.');
    const why = hallCan(s, k); if (why) return no(why);
    const c = s.co, fee = hallCost(s, k), was = c.v, h = hallOf(s), grow = x => { c.v = Math.max(1e6, Math.round(c.v * x)); }; let cash = 0; h.act = s.day;
    if (fee) { s.cash -= fee; note(s, 'co', -fee); c.put += fee; cash = -fee; }
    if (k === 'push') { grow(1 + T.hall.push); h.push = T.hall.nights; heatUp(h, T.hall.heat); }
    else if (k === 'back') { c.own += 2; grow(1.01); }
    else if (k === 'pay') { cash = Math.floor(coValue(s) * T.hall.part); grow(1 - T.hall.part); s.cash += cash; note(s, 'co', cash); c.took += cash; xNote(s, 'pay', cash); h.nice = true; heatUp(h, -10); coGood(s); }
    else { h.news = s.day; if (who === 'all') { grow(1.01); heatUp(h, -10); } else if (who === 'fund') { grow(1.025); heatUp(h, 30); s.did.club = true; clubMore(h); } else { grow(rnd(s) < .6 ? 1.06 : .95); heatUp(h, 5); } }
    c.k[c.k.length - 1] = c.v; const mv = c.v / was - 1; coTrim(s); return yes({ cash, move: mv });
  }
  // The club. What a talk would bring today, and why it is not possible, or ''
  const clubGift = s => Math.min(T.hall.giftMost, Math.floor(worth(s) * T.hall.gift / 100) * 100), clubTax = s => Math.floor(taxBill(s) * T.hall.tax / 100) * 100, clubWine = s => Math.max(T.hall.wineLeast, Math.floor(worth(s) * T.hall.wine / 1e5) * 1e5);
  const clubRest = (s, i) => { const d = (hallSee(s).at || [])[i]; return d ? Math.max(0, d + (s.big && i === 1 ? 7 : T.hall.rest) - s.day) : 0; }, clubTalks = s => (hallSee(s).day === s.day ? 0 : 1) + (hallSee(s).more || 0);
  function clubCan(s, i) {
    const h = hallSee(s); if (!floorOpen(s, 3) || !C.hall[i]) return 'Not now.'; if (clubRest(s, i)) return 'He is not here today.';
    if (i === 1) { if (s.today.sense || !clubPicks(s).length) return 'You know a sure one already.'; } else if (i === 2) { if (!coLive(s)) return 'You need a listed company.'; if (coStopped(s)) return 'Trading in your company is stopped.'; if (h.good || s.co.news) return 'Your fund is in the paper already.'; } else if (i === 3) { if (!taxBill(s)) return 'You pay no wealth tax.'; if (h.cut) return 'It is already arranged.'; }
    return clubTalks(s) ? '' : 'One talk a day.';
  }
  const clubPicks = s => known3(s).filter(t => t !== 'BRD' && !s.today.big[t] && !seen(s, t) && !(s.today.inside && s.today.inside.t === t));
  function club(s, i) { // sit down with one member
    const why = clubCan(s, i); if (why) return no(why); const h = hallOf(s), out = {};
    if (h.day === s.day) h.more--; h.day = s.day; h.at = C.hall.map((_, k) => k === i ? s.day : (h.at || [])[k] || 0);
    if (i === 0) { out.cash = clubGift(s); s.cash += out.cash; note(s, 'club', out.cash, undefined, 'gift'); }
    else if (i === 1) { const l = clubPicks(s), t = l[Math.floor(rnd(s) * l.length)], up = rnd(s) < .5; s.today.p[t] = up ? 1 : 0; s.today.sense = { t, up }; if (s.today.wire && s.today.wire.t === t) delete s.today.wire; Object.assign(out, { t, up }); }
    else if (i === 2) h.good = true;
    else { out.save = clubTax(s); h.cut = true; h.heat = 0; }
    return yes(out);
  }
  // The bar never takes money for nothing: a bottle only when your talk is used and somebody is there who can still help
  const clubOpen = (s, i) => clubCan({ ...s, hall: { ...hallSee(s), more: 1 } }, i) === '', clubWineCan = s => !floorOpen(s, 3) ? 'Not now.' : clubTalks(s) ? 'You still have a talk.' : !C.hall.some((_, i) => clubOpen(s, i)) ? 'You talked to everybody.' : s.cash < clubWine(s) ? 'Not enough cash.' : '';
  function clubBottle(s) { // one more talk, today
    const why = clubWineCan(s); if (why) return no(why); const n = clubWine(s);
    const h = hallOf(s); s.cash -= n; note(s, 'club', -n, undefined, 'wine'); clubMore(h); h.wine = (h.wine || 0) + 1; s.body.m = 100; return yes({ n });
  }
  function hallNight(s, was) { // after the normal night of the company. was: its value before
    const h = s.hall, c = s.co; if (!h) return null; let r = null;
    if (h.stop !== undefined && h.stop <= s.day) delete h.stop;
    if (c && c.st === 'live') {
      if (h.push) { c.v = Math.max(1e6, Math.round(c.v * (1 - T.hall.back))); if (!--h.push) delete h.push; }
      const p = hallRisk(s); if (p && rnd(s) < p) { const fine = Math.min(s.cash, Math.floor(coValue(s) * T.hall.fine)); s.cash -= fine; note(s, 'co', -fine); h.heat = 0; h.stop = s.day + T.hall.stop; addCredit(s, -8, 100, 'hall'); r = { caught: true, fine, days: T.hall.stop }; }
    } else { delete h.push; delete h.good; }
    heatUp(h, -T.hall.cool); return r;
  }
  // From before the club: every favour somebody still owed is a talk
  function clubFrom(s) { const h = s && s.hall; if (!h || !h.fav) return; const n = Array.isArray(h.fav) ? h.fav.reduce((a, b) => a + (b > 0 ? b : 0), 0) : 0; if (n || h.dine) s.did.club = true; if (n) h.more = Math.min(5, n); for (const k of ['fav', 'dine', 'ask', 'shield']) delete h[k]; }
  const goodHall = (s, int) => { const h = s.hall; return h === undefined || !!h && int(h.heat, 0, 100) && ['act', 'news', 'day'].every(k => h[k] === undefined || int(h[k], 1, s.day)) && (h.at === undefined || Array.isArray(h.at) && h.at.length === C.hall.length && h.at.every(n => int(n, 0, s.day))) && (h.more === undefined || int(h.more, 0, 9)) && (h.wine === undefined || int(h.wine, 0)) && (h.push === undefined || int(h.push, 1, T.hall.nights)) && (h.stop === undefined || int(h.stop, 1, s.day + T.hall.stop)) && [h.nice, h.cut, h.good].every(v => v === undefined || v === true); };
  const goodCo = (s, int) => { const c = s.co; if (!goodHall(s, int)) return false; if (s.coRest !== undefined && !int(s.coRest, 1, s.day + T.co.rest)) return false; if (c === null) return true;
    if (!c || !C.firms.some(f => f.id === c.kind) || typeof c.name !== 'string' || !c.name || cleanName(c.name) !== c.name || !int(c.put, 1) || !int(c.v, 1) || !(c.own > 0 && c.own <= 100 && Math.abs(c.own * 10 - Math.round(c.own * 10)) < 1e-6) || !int(c.took, 0) || !Array.isArray(c.k) || !c.k.length || c.k.length > T.co.keep || !c.k.every(v => int(v, 1))) return false;
    if (c.st === 'new') return c.own === 100;
    if (c.base !== undefined && !int(c.base, 1) || c.n !== undefined && !int(c.n, 0) || c.kd !== undefined && !int(c.kd, 1, s.day) || c.nd !== undefined && !int(c.nd, 1, s.day) || c.held !== undefined && !int(c.held, 0) || c.fees !== undefined && !int(c.fees, 0) || c.fl !== undefined && !(Array.isArray(c.fl) && c.fl.length <= 12 && c.fl.every(x => Array.isArray(x) && int(x[0], 1) && int(x[1], 1))) || c.kl !== undefined && !int(c.kl, 1, s.day + T.fund.shut) || c.lock !== undefined && !int(c.lock, 1, s.day + T.fund.lock) || c.lp !== undefined && !(c.lp >= 0 && c.lp <= 100) || c.run !== undefined && !(c.run > 0 && c.run <= 50) || c.r !== undefined && !(Array.isArray(c.r) && c.r.length <= T.fund.last && c.r.every(Number.isFinite)) || c.h !== undefined && !(Array.isArray(c.h) && c.h.length <= T.fund.keep && c.h.every(k => Array.isArray(k) && k.length === 4 && k.every(v => int(v, 1))))) return false;
    if (c.vs !== undefined && !(c.vs >= .02 && c.vs <= 50) || c.met !== undefined && !int(c.met, 0, NPCS - 1)) return false;
    if (c.st === 'book') return c.own === 100 && T.co.sell.includes(c.part) && T.co.price.includes(c.price) && int(c.left, 1, T.co.days) && int(c.orders, 0) && Array.isArray(c.in) && c.in.length <= T.co.days && c.in.every(v => int(v, 0)) && (c.deal === undefined || int(c.deal, -20, 20)) && (c.dump === undefined || c.dump === true) && (c.ask === undefined || c.ask in T.co.ask);
    if (c.news !== undefined && !newsOf(c.news) || c.quiet !== undefined && !int(c.quiet, 1) || c.last !== undefined && !newsOf(c.last)) return false;
    return c.st === 'live' && Array.isArray(c.come) && (c.come.length === 3 || !c.come.length && !!s.hall) && c.come.every(x => x && int(x.b, 0, C.buyers.length - 1) && int(x.n, 1, 8) && int(x.bid, -20, 25) && int(x.st, 0, 3)); };
  /* The failed experiment. One box a day. What it did is known at once. */
  const labFee = s => Math.max(T.labLeast, Math.floor((worth(s) - tied(s)) * T.labFee / 10000) * 10000);
  function tryLab(s) {
    if (!playing(s) || s.phase !== 'free') return no('Not now.');
    if (s.today.lab) return no('One box a day.');
    const fee = labFee(s); if (s.cash < fee) return no('Not enough cash.');
    s.did.box = true; s.cash -= fee; let cash = -fee; const x = pick(s, C.lab.map(k => ({ id: k.id, w: k.p }))).id, r = { id: x, fee };
    const body = (k, n) => { s.body[k] = Math.max(0, Math.min(100, s.body[k] + n)); };
    if (x === 'zap') body('e', T.labUp); else if (x === 'joy') body('m', T.labUp); else if (x === 'sick') body('e', -T.labUp);
    else if (x === 'full') s.food = Math.max(s.food, 100); else if (x === 'odds') { if (s.big) { body('e', 100); body('m', 100); } else s.today.odds = true; } else if (x === 'fit') s.traits.fit += 3;
    else if (x === 'back') { s.cash += fee * T.labBack; cash += fee * T.labBack; } else if (x === 'bill') { const n = Math.min(fee, s.cash); s.cash -= n; cash -= n; }
    else {
      const o = C.odd[Math.floor(rnd(s) * C.odd.length)]; r.odd = o.id; r.first = !s.lab.includes(o.id); if (r.first) s.lab.push(o.id); s.today.odd = o.id;
      if (o.lock) s.today.lock = true; else if (o.id === 'tiny') s.food = Math.max(s.food, 100); else if (o.id === 'glow') s.body.m = 100; else for (const k in s.traits) s.traits[k] += 2;
    }
    note(s, 'lab', cash, undefined, r.odd || x); s.today.lab = r.odd || x; r.cash = cash; return yes(r);
  }
  /* The counter at Glimmer Labs. The capsule and the ball work at once, a spray goes in your bag until somebody bothers you. */
  const gearFee = (s, id) => Math.max(T.gear[id].least, Math.floor((worth(s) - tied(s)) * T.gear[id].fee / 1000) * 1000);
  function gearNo(s, id, t) { // why not, or ''
    if (!T.gear[id] || !playing(s) || s.phase !== 'free') return 'Not now.';
    if (id === 'clock' && s.today.clock) return 'One capsule a day.';
    if (id === 'spray' && s.gear.spray >= T.gear.spray.most) return 'Your bag is full.';
    if (id === 'ball') {
      if (s.big) return 'Not now.';
      if (s.today.event && !s.today.event.done) return 'Answer the Night Owl first.';
      if (s.day < (s.gear.ball || 0)) return 'The ball needs rest.';
      if (t !== undefined) {
        if (!COMPANIES.includes(t)) return 'Not now.';
        if (s.today.sense && s.today.sense.t === t || s.today.inside && s.today.inside.t === t && s.today.inside.read) return 'You know that already.';
        if (s.today.big[t] || s.today.eye && s.today.eye.t === t || s.today.wire && s.today.wire.t === t && s.today.wire.read || s.price[t] < T.gear.ball.low) return 'Too cloudy today.'; // there is news or a report about it. The ball never argues with one
      }
    }
    return s.cash < gearFee(s, id) ? 'Not enough cash.' : '';
  }
  const portalNo = s => !playing(s) || s.phase !== 'free' ? 'Not now.' : s.gear.portal ? 'You have one already.' : s.cash < T.portal ? 'Not enough cash.' : '';
  function buyPortal(s) { const why = portalNo(s); if (why) return no(why); s.cash -= T.portal; note(s, 'lab', -T.portal, undefined, 'g:portal'); s.gear.portal = true; return yes({ fee: T.portal }); }
  function buyGear(s, id, t) {
    const why = gearNo(s, id, id === 'ball' ? t || '' : undefined); if (why) return no(why);
    const fee = gearFee(s, id), r = { id, fee }; s.cash -= fee; note(s, 'lab', -fee, undefined, 'g:' + id);
    if (id === 'clock') s.today.clock = true;
    else if (id === 'spray') s.gear.spray++;
    else { // the dice for tonight are thrown now, so prices do not get better or worse because of it
      const up = rnd(s) < s.today.p[t]; s.today.ball = { t, up }; s.today.p[t] = up ? 1 : 0; s.gear.ball = s.day + T.gear.ball.rest; if (s.today.wire && s.today.wire.t === t) delete s.today.wire; r.t = t; r.up = up;
    }
    return yes(r);
  }
  const seen = (s, t) => !!s.today.ball && s.today.ball.t === t;
  // Somebody stands in front of you and wants something. One spray, and they forget what.
  const canSpray = s => { const ev = eventOf(s); return playing(s) && !!ev && !s.today.event.done && ev.id in C.forget; };
  function useSpray(s) {
    if (!canSpray(s) || !s.gear.spray) return no('Not now.');
    s.gear.spray--; s.today.event.done = true; s.today.event.result = { text: C.forget[eventOf(s).id], cash: 0, debt: 0 };
    return yes({ missions: checkMissions(s) });
  }
  const dodgeFee = s => Math.floor(taxBill(s) * T.dodge.fee / 100) * 100;
  function dodge(s) { // only from the chairman's phone, once per bill
    if (!canCall(s, 'nobody') || !taxBill(s) || s.tax.dodge || s.tax.book) return no('Not now.');
    const fee = dodgeFee(s); if (s.cash < fee) return no('Not enough cash.');
    s.cash -= fee; note(s, 'tip', -fee, undefined, 'nobody'); s.tax.dodge = true;
    return yes({ fee });
  }
  // What cash, index and stocks cannot cover comes out of your own company. Your part gets smaller, never the price of one share, so other owners lose nothing
  function taxCo(s, need) {
    const c = s.co, cash = c ? Math.min(need, Math.floor(coValue(s) * .95)) : 0; if (cash < 1 || c.v - cash < 1e4) return 0;
    const x = (c.v - cash) / c.v, own = c.own === 100 ? 100 : Math.max(.1, Math.floor((c.own * c.v - 100 * cash) / (c.v - cash) * 10 + 1e-6) / 10), cut = v => Math.max(1, Math.round(v * x));
    if (c.base) c.base = cut(c.base); c.k = c.k.map(cut); c.v -= cash; c.k[c.k.length - 1] = c.v; c.own = own; c.took += cash; s.cash += cash; note(s, 'co', cash); return cash;
  }
  function taxNight(s) {
    if (!taxBill(s)) { s.tax.in = T.taxEvery; return null; } // the clock only runs for the rich
    if (s.tax.in === T.taxEvery && !s.did.tax) { s.did.tax = true; s.tax.in--; return { first: true, due: taxBill(s) }; }
    if (--s.tax.in > 0) return s.tax.in === 1 ? { soon: true, due: taxBill(s) } : null;
    const full = taxBill(s), trick = s.tax.book ? 'book' : !s.tax.dodge ? '' : rnd(s) < T.dodge.caught ? 'caught' : 'ok', due = trick ? Math.floor(full * (trick === 'book' ? 1 - T.book.cut : trick === 'ok' ? 1 - T.dodge.cut : 1 + T.dodge.fine) / 100) * 100 : full, sold = sellFor(s, due); if (s.cash < due && taxCo(s, due - s.cash)) sold.push('co'); fundLast(s, due, sold); delete s.tax.dodge; delete s.tax.book; if (s.hall) delete s.hall.cut;
    s.tax.in = T.taxEvery;
    const paid = Math.min(due, s.cash); // money locked in a plan cannot be taken, the office lets that part go. Your own company is not a plan: it pays
    s.cash -= paid; note(s, 'tax', -paid); addCredit(s, trick === 'caught' ? -T.creditMiss : 2, T.creditPays, trick === 'caught' ? 'taxbad' : 'tax');
    return { due: paid, paid: true, sold, trick, full };
  }
  /* Achievements. ach = { id: the day you got it }, tally = small counts towards one.
     Most are read off the game itself, so somebody who already did it gets it at once. The rest are marked where they happen. */
  const sure = s => { s.ach = s.ach || {}; s.tally = s.tally || {}; return s; };
  const REACHED = {
    free: s => s.phase !== 'play' && s.phase !== 'lost' && s.debt === 0, million: s => worth(s) >= 1e8, hundred: s => worth(s) >= 1e10, billion: s => worth(s) >= 1e11,
    home: s => !!s.home, peak: s => s.home === 'peak', lets: s => s.lets.length >= 2, badge: s => !!s.did.pass || s.desk.best > 0, head: s => s.desk.best >= T.desk.length - 1,
    five: s => !!s.did.run5, boss: s => brdRank(s) >= T.brd.length - 1, gossip: s => s.phase === 'free' && s.today.met.every(Boolean), wheels: s => s.rides.own.length > 0, garage: s => s.rides.own.length === C.rides.length,
    penny: s => s.cash < 100, ouch: s => s.stats.worst <= -1e8, hungry: s => s.phase === 'free' && s.food === 0, sofa: s => s.tally.order >= 10, scoot: s => s.home === 'peak' && !!ownRide(s) && s.rides.use === 'zapp',
    parked: s => s.rides.off, fall: s => s.desk.rank < s.desk.best, dark: s => s.tally.dark >= 3, lazy: s => s.tally.lazy >= 7, eights: s => /^8{3,}$/.test(String(Math.floor(s.cash / 100))), switch: s => s.tally.switch >= 10
  };
  const LENT = { worth: s => worth(s), fundPx: c => fundPx(c), grade: s => grade(s), mkValue: s => mkValue(s) }, cupFar = (s, a) => { if (!a.goal || !a.far) return 0; try { return Math.max(0, +a.far(s, LENT) || 0); } catch (e) { return 0; } }; // how far you are, in cents or in pieces
  const mark = (s, id) => { sure(s); if (C.achievements.some(a => a.id === id) && !s.ach[id]) { s.ach[id] = s.day; (s.fresh = s.fresh || []).push(id); } };
  const tally = (s, k, on = true) => { sure(s).tally[k] = on ? (s.tally[k] || 0) + 1 : 0; };
  function awards(s) { // the new ones since last time
    sure(s); for (const id in REACHED) if (!s.ach[id] && REACHED[id](s)) mark(s, id); if (s.phase === 'free' || s.did.first) for (const a of CUPS.list) if (a.goal && !s.ach[a.id] && cupFar(s, a) >= a.goal) mark(s, a.id);
    const got = s.fresh || []; delete s.fresh; return got;
  }
  function shiftMarks(s, x) { // after the last hour: 12 bets, all won or all lost?
    const all = x.duel && x.duel.length >= T.deskSlots ? x.duel.flatMap(v => v.pos[0].map((p, i) => p ? Math.sign(v.got[0][i]) : 0)) : [];
    if (all.length && all.every(v => v > 0)) mark(s, 'perfect');
    if (all.length && all.every(v => v < 0)) mark(s, 'wrong');
    if (x.pnl > 0 && x.field && deskPlace(x.pnl, x.field) === 1) mark(s, 'first');
  }
  /* Cars, motorcycles and a scooter. They only make you quicker on the map, and each one costs maintenance every 7 days.
     Not enough cash for it: everything stays parked until you pay. Nothing is sold for you. */
  const rideOf = id => C.rides.find(x => x.id === id);
  const ownRide = s => s.rides.use && !s.rides.off ? rideOf(s.rides.use) : null;
  const gift = s => s.home === 'peak' && !s.rides.gone; // the red sports car that came with the penthouse until 23 December 2026. New buyers get none. Who had it keeps it, and its maintenance, until they hand it back
  const riding = s => s.rides.off ? null : ownRide(s) || (gift(s) ? rideOf('sports') : null);
  const rideTimes = s => T.rideRich.reduce((m, [from, x]) => worth(s) >= from ? x : m, 1);
  const rideCost = (s, id) => rideOf(id).fee * 100 * rideTimes(s);
  const rideFee = s => s.rides.own.reduce((n, id) => n + rideCost(s, id), 0) + (gift(s) ? rideCost(s, 'sports') : 0);
  /* A vehicle on credit: 20% now, the rest in 10 parts together with the maintenance, plus interest on what is left.
     Your worth must cover the price. Seven days without paying and the bank takes the vehicle, sells it for half and wants the rest. */
  const rideOwe = s => Object.values(s.rides.loans).reduce((n, x) => n + x.left, 0);
  const ridePart = x => Math.min(x.part, x.left) + Math.round(x.left * x.rate / 100) * 100;
  const rideDue = s => rideFee(s) + Object.values(s.rides.loans).reduce((n, x) => n + ridePart(x), 0); // the whole bill
  const rideRate = s => T.rideRate * (1 - saveCut(s)) * (1 - talkLoan(s));
  function rideTerms(s, id) {
    const price = rideOf(id).price * 100, down = Math.ceil(price * T.rideDown * firstPart(s) / 100) * 100, left = price - down, x = { left, rate: rideRate(s), part: Math.ceil(left / T.rideParts / 100) * 100 };
    return { down, loan: x, first: ridePart(x), can: price >= T.rideLoanFrom && worth(s) >= price };
  }
  function payRides(s) { // takes the whole bill. The caller has checked the cash
    const due = rideDue(s), cleared = [];
    s.cash -= due; s.rides.in = T.rideEvery; s.rides.off = false;
    for (const id in s.rides.loans) { const x = s.rides.loans[id]; x.left -= Math.min(x.part, x.left); if (!x.left) { delete s.rides.loans[id]; cleared.push(id); } }
    return { due, cleared };
  }
  /* Clothes: only how you look. Paid once, never sold back, not part of your worth. Colours are free. */
  const bare = () => ({ own: [], on: { top: 'hoodie', hat: '', ext: '', shoe: '', sole: '', bg: '', edge: '', frame: '', page: '', talk: '', bub: '' }, hue: {} });
  const wearOf = id => C.wear.find(x => x.id === id), hasWear = (s, id) => id === 'hoodie' || s.wear.own.includes(id);
  const feet = s => { const x = s.wear.on.shoe && wearOf(s.wear.on.sole); return x ? x.walk : 1; }; // what your shoes are made of: how many times as fast you walk indoors
  const canWear = s => !playing(s) ? 'This run is over.' : s.phase !== 'free' ? 'Pay back the debt first.' : '';
  const wearHue = (s, id) => { const x = wearOf(id); return s.wear.hue[id] === undefined ? x.hue : s.wear.hue[id]; };
  const goodHue = (x, i) => x.hue !== undefined && Number.isInteger(i) && i >= 0 && i < C.hues.length;
  function buyWear(s, id, hue) {
    const x = wearOf(id);
    if (canWear(s) || !x || x.place || x.season) return no(canWear(s) || 'Not now.'); // x.place: the frames of the top three are never for sale
    if (hasWear(s, id)) return no('It is already in your wardrobe.');
    if (s.cash < x.price * 100) return no('Not enough cash.');
    s.cash -= x.price * 100; s.wear.own.push(id); s.wear.on[x.slot] = id; if (goodHue(x, hue)) s.wear.hue[id] = hue;
    return yes({ missions: [] });
  }
  function useWear(s, id) { // put it on; if it is on, take it off. Without another top you are back in the hoodie
    const x = wearOf(id);
    if (!x || !hasWear(s, id)) return no('You do not own this.');
    s.wear.on[x.slot] = s.wear.on[x.slot] === id ? x.slot === 'top' ? 'hoodie' : '' : id;
    return yes({});
  }
  function dyeWear(s, id, hue) {
    const x = wearOf(id);
    if (!x || !hasWear(s, id)) return no('You do not own this.');
    if (!goodHue(x, hue)) return no('Not now.');
    s.wear.hue[id] = hue; return yes({});
  }
  /* The face. s.face = { on: the look, own: ['eyes:big', ...] paid for once and yours for good, band: the day the head was wrapped up, was: the look before that }. Only how you look. */
  const faceOf = (k, v) => (C.face[k] || []).find(x => x[0] === v), facePrice = (k, v) => (faceOf(k, v) || [0, 0])[1], faceOwn = (s, k, v) => !facePrice(k, v) || !!s.face && s.face.own.includes(k + ':' + v);
  const faceBand = s => !!s.face && s.face.band === s.day, faceDone = s => !!s.face && s.face.band !== undefined && s.face.band < s.day; // under the bandage, and: it may come off
  const faceBill = (s, look) => { const n = FACE.tidy(look); return Object.keys(C.face).flatMap(k => (k === 'extra' ? n.extra : [n[k]]).filter(v => !faceOwn(s, k, v)).map(v => ({ k, v, price: facePrice(k, v), cut: !!faceOf(k, v)[2] }))); };
  function faceBuy(s, look) {
    const why = canWear(s); if (why) return no(why); if (faceBand(s)) return no('Not now.');
    const n = FACE.tidy(look), bill = faceBill(s, n), cost = bill.reduce((a, x) => a + x.price * 100, 0), was = FACE.tidy(s.face && s.face.on); if (cost > s.cash) return no('Not enough cash.');
    s.cash -= cost; const f = s.face || (s.face = { on: was, own: [] }); f.on = n; f.own.push(...bill.map(x => x.k + ':' + x.v)); delete f.band; delete f.was; if (bill.some(x => x.cut)) { f.band = s.day; f.was = was; }
    return yes({ missions: [], cut: f.band !== undefined });
  }
  // The beauty app was once written down as clothes. Newest first, as far as what was paid for goes
  function faceFrom(s) {
    if (s.did.facebook || !s.face || !Array.isArray(s.face.own) || !Array.isArray(s.book)) return; s.did.facebook = true; let left = s.face.own.reduce((n, x) => n + (typeof x === 'string' ? facePrice(...x.split(':')) * 100 : 0), 0);
    for (let i = s.book.length - 1; i >= 0 && left > 0; i--) { const b = s.book[i]; if (!b || b.k !== 'wear' || b.y || !(b.n < 0) || -b.n > left) continue; b.k = 'face'; left += b.n; const w = Array.isArray(s.weeks) && s.weeks.find(z => z && z.m === weekOf(b.d)); if (w && w.k) { w.k.wear = (w.k.wear || 0) - b.n; if (!w.k.wear) delete w.k.wear; w.k.face = (w.k.face || 0) + b.n; } }
  }
  const faceSeen = s => { if (faceDone(s)) { delete s.face.band; delete s.face.was; } };
  const tidyFace = (f, day) => { if (!f || typeof f !== 'object') return undefined; const n = { on: FACE.tidy(f.on), own: Array.isArray(f.own) ? [...new Set(f.own)].filter(x => typeof x === 'string' && facePrice(...x.split(':'))) : [] }; if (Number.isSafeInteger(f.band) && f.band >= 1 && f.band <= day) { n.band = f.band; n.was = FACE.tidy(f.was); } return n; };
  // Clothes that cannot be read never cost anybody their run: what is wrong is left out.
  function tidyWear(w) {
    const n = bare(); if (!w || typeof w !== 'object') return n;
    if (Array.isArray(w.own)) n.own = [...new Set(w.own)].filter(id => id !== 'hoodie' && wearOf(id) && !wearOf(id).place);
    if (w.on && typeof w.on === 'object') for (const k in n.on) { const x = wearOf(w.on[k]); if (x && x.slot === k && (x.id === 'hoodie' || n.own.includes(x.id))) n.on[k] = x.id; }
    if (w.hue && typeof w.hue === 'object') for (const x of C.wear) if (goodHue(x, w.hue[x.id])) n.hue[x.id] = w.hue[x.id];
    return n;
  }
  const rideIdle = s => { if (!s.rides.own.length && !gift(s)) { s.rides.off = false; s.rides.in = T.rideEvery; return true; } return false; };
  // What selling gives. Below zero: the loan is bigger than the half price, and you pay the rest.
  const rideBack = (s, id) => Math.max(0, Math.round(rideOf(id).price * 100 * T.rideBack) - (s.rides.off ? rideCost(s, id) : 0)) - (s.rides.loans[id] ? s.rides.loans[id].left : 0);
  const canRide = s => !playing(s) ? 'This run is over.' : s.phase !== 'free' ? 'Not now.' : '';
  const rideFull = s => s.home !== 'peak' && s.rides.own.length > 0; // only the penthouse has a garage: everywhere else there is room for one. Who had more before 25 December 2026 keeps them
  function buyRide(s, id, credit) {
    const x = rideOf(id), r = s.rides;
    if (canRide(s) || !x) return no(canRide(s) || 'Not now.');
    if (r.own.includes(id)) return no('You already own this.');
    if (r.off) return no('Pay the maintenance first.');
    if (rideFull(s)) return no('One vehicle without a garage. Sell yours first.');
    const t = rideTerms(s, id), pay = credit ? t.down : x.price * 100;
    if (credit && grade(s) === 'D') return no('Your credit rating is too low for this loan.');
    if (credit && !t.can) return no('Your worth must cover the price.');
    if (s.cash < pay) return no('Not enough cash.');
    rideIdle(s);
    s.cash -= pay; r.own.push(id); r.use = id; s.today.ride = id; if (credit) r.loans[id] = t.loan;
    return yes({ missions: [] });
  }
  function sellRide(s, id) {
    const r = s.rides;
    if (canRide(s)) return no(canRide(s));
    if (!r.own.includes(id)) return no('You do not own this.');
    const back = rideBack(s, id);
    if (s.cash + back < 0) return no('Not enough cash.');
    s.cash += back; r.own = r.own.filter(k => k !== id); delete r.loans[id]; if (r.use === id) r.use = '';
    if (s.today.ride === id) mark(s, 'regret');
    rideIdle(s);
    return yes({ back, missions: [] });
  }
  function clearRide(s, id) { // pay the rest of its loan today, no fine
    const x = s.rides.loans[id];
    if (canRide(s) || !x) return no(canRide(s) || 'Nothing to pay.');
    if (s.cash < x.left) return no('Not enough cash.');
    s.cash -= x.left; delete s.rides.loans[id];
    return yes({ missions: [] });
  }
  function returnGift(s) { // the penthouse car goes back for good
    if (canRide(s) || !gift(s)) return no(canRide(s) || 'Not now.');
    s.rides.gone = true; rideIdle(s); return yes({});
  }
  function useRide(s, id) { // '' = leave it at home
    if (canRide(s)) return no(canRide(s));
    if (id && !s.rides.own.includes(id)) return no('You do not own this.');
    if (id && s.rides.off) return no('Pay the maintenance first.');
    s.rides.use = id; return yes({});
  }
  function fixRides(s) {
    if (canRide(s)) return no(canRide(s));
    if (!s.rides.off) return no('Nothing to pay.');
    if (s.cash < rideDue(s)) return no('Not enough cash.');
    return yes(Object.assign(payRides(s), { missions: [] }));
  }
  function rideNight(s) {
    const r = s.rides; if (rideIdle(s)) return null;
    if (gift(s) && !s.did.gift) { s.did.gift = true; if (!r.own.length) r.in = T.rideEvery; return { gift: true, due: rideCost(s, 'sports'), in: r.in }; }
    if (r.off) {
      const lent = Object.keys(r.loans); if (!lent.length) { r.in = T.rideEvery; return null; }
      if (--r.in > 0) return r.in <= 3 ? { warn: r.in, due: rideDue(s) } : null;
      let short = 0; for (const id of lent) { short += Math.max(0, r.loans[id].left - Math.round(rideOf(id).price * 100 * T.rideBack)); delete r.loans[id]; r.own = r.own.filter(k => k !== id); if (r.use === id) r.use = ''; }
      const paid = Math.min(s.cash, short); s.cash -= paid; note(s, 'ride', -paid, undefined, 'fee'); r.in = T.rideEvery; rideIdle(s);
      return { taken: lent, due: paid };
    }
    const due = rideDue(s);
    if (--r.in > 0) return r.in === 1 && s.cash < due ? { soon: true, due } : null;
    r.in = T.rideEvery;
    if (s.cash < due) { r.off = true; addCredit(s, -T.creditRide, 100, 'ridebad'); return { off: true, due, lent: Object.keys(r.loans).length > 0 }; }
    const x = payRides(s); note(s, 'ride', -due, undefined, 'fee'); addCredit(s, 1, T.creditPays, 'ride');
    return { paid: true, due, cleared: x.cleared };
  }
  function powerNight(s) { // the contract ran out: a new one waits in the morning, nothing is taken before you accept it
    if (s.power.on && --s.power.in > 0) return null;
    const ended = s.power.on; s.power = { on: false, in: 0, owe: 0, asked: false };
    return ended ? { ended, due: powerDue(s) } : null;
  }
  function train(s, thing) { // null = nothing more to gain from this today
    if (thing === 'tv' && !s.power.on) return null;
    if (HABITS.includes(thing) && !hoursLeft(s) || !canDo(s, thing)) return null;
    const k = Object.keys(C.traits).find(t => C.traits[t].by.includes(thing)), n = s.today.did || (s.today.did = {});
    if (s.phase !== 'free' || !k || !things(s).includes(thing) || (n[thing] || 0) >= T.traitDay) return null;
    const was = traitLevel(s, k); n[thing] = (n[thing] || 0) + 1; s.traits[k]++; spend(s, thing);
    return { k, points: s.traits[k], up: traitLevel(s, k) > was };
  }
  // The daily routine: meals and habits that happen by themselves every day. Never spends the money for tonight's rent or loan.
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
      if (x.at !== 'bar' && s.food > T.foodMax - 20) { r.skip = r.skip || 'full'; continue; }
      if (s.cash - x.price * 100 < rentNow(s)) { r.skip = 'cash'; continue; }
      if (eat(s, id).ok) { r.ate.push(id); r.cost += x.price * 100; note(s, 'food', -x.price * 100, undefined, id); }
    }
    for (const k of HABITS) for (let i = 0; i < s.auto[k]; i++) if (train(s, k)) r.did[k] = (r.did[k] || 0) + 1;
    return r;
  }

  /* ---------- the portfolio: four funds in a mix you choose ----------
     Opens for good at $100,000. It can go in and out at any time. Every night it moves, then pays its dividend in cash.
     Two of the funds follow the prices in this game: the market index, and ZAP + GLM. */
  const fundOpen = s => s.phase === 'free' && (!!s.did.fund || worth(s) >= T.fundAt);
  const mixOk = m => Array.isArray(m) && m.length === C.funds.length && m.every(v => Number.isSafeInteger(v) && v >= 0 && v % 10 === 0) && m.reduce((a, b) => a + b, 0) === 100;
  const fundBear = s => !!s && climate(s).k === 'bear', payOf = (x, s) => x.pays * (fundBear(s) ? T.bearPay[x.id] || 1 : 1);
  const fundPays = (mix, v, s) => Math.round((s ? 1 + af(s, 'fund') + af(s, 'rent') : 1) * v * mix.reduce((n, w, i) => n + w / 100 * payOf(C.funds[i], s), 0)); // the dividend of one day
  // What a week in this mix usually does, dividends included: 1 week in 20 is worse than low, 1 in 20 is better than high.
  function fundWeek(mix, s) {
    const w = mix.map(v => v / 100), bad = fundBear(s), wk = C.funds.map(x => bad && x.weekBear ? x.weekBear : bad && T.bearPay[x.id] ? [x.week[0] - 7 * x.pays * (1 - T.bearPay[x.id]), x.week[1]] : x.week), mean = w.reduce((n, v, i) => n + v * wk[i][0], 0);
    const v = w.reduce((n, a, i) => n + (a * wk[i][1]) ** 2, 0) + 2 * .79 * w[2] * wk[2][1] * w[3] * wk[3][1]; // the market and tech move together
    const sd = Math.sqrt(Math.log(1 + v / (1 + mean) ** 2)), mid = Math.log(1 + mean) - sd * sd / 2;
    return { low: Math.exp(mid - 1.645 * sd) - 1, mean, high: Math.exp(mid + 1.645 * sd) - 1 };
  }
  function fundPut(s, mix, cents) {
    if (!playing(s)) return no('This run is over.');
    if (!fundOpen(s) || !mixOk(mix)) return no('Not now.');
    if (!Number.isSafeInteger(cents) || cents < T.fundMin) return no('Put in at least $1,000.');
    if (cents > s.cash) return no('Not enough cash.');
    s.did.fund = true; s.cash -= cents;
    if (s.fund) { s.fund.v += cents; s.fund.put += cents; s.fund.mix = mix.slice(); } else s.fund = { v: cents, put: cents, mix: mix.slice(), paid: 0, last: null };
    return yes({ missions: checkMissions(s) });
  }
  // The part you take out takes its share of the profit and the dividends with it, so the result shown stays true
  function fundOut(s, c) { const f = s.fund, k = c / f.v; f.put -= Math.round(f.put * k); f.paid -= Math.round(f.paid * k); f.v -= c; if (!f.v) s.fund = null; return c; }
  function fundTake(s, cents) {
    const f = s.fund;
    if (!playing(s)) return no('This run is over.');
    if (!f) return no('You have none.');
    if (!Number.isSafeInteger(cents) || cents < 1 || cents > f.v) return no('Pick an amount.');
    s.cash += fundOut(s, cents);
    return yes({ missions: checkMissions(s) });
  }
  function fundMix(s, mix) {
    if (!playing(s) || !s.fund || !mixOk(mix)) return no('Not now.');
    s.fund.mix = mix.slice(); return yes({});
  }
  function fundNight(s, old, idx, weak) { // old = yesterday's prices, idx = yesterday's index
    const f = s.fund; if (!f) return null;
    const go = { index: idxNow(s) / idx - 1, tech: (s.price.ZAP / old.ZAP + s.price.GLM / old.GLM) / 2 - 1 };
    const grow = f.mix.reduce((n, w, i) => { const x = C.funds[i]; return n + w / 100 * (x.id in go ? go[x.id] + x.grow : x.move[0] + x.move[1] * gauss(s)); }, 0);
    const was = f.v; f.v = Math.max(1, Math.round(f.v * (1 + grow)));
    const pay = fixed(s, fundPays(f.mix, f.v, s), weak); f.paid += pay; s.cash += pay; note(s, 'fund', pay); f.last = { move: f.v - was, pay };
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
    const score = creditScore(s), w = lockPart(s, cents); s.cash -= cents;
    s.plans.push({ id, amount: cents, day: s.day + plan.days, v: 2, w }); s.did.plan = true; lockNote(s, score);
    return yes({ missions: checkMissions(s) });
  }
  function breakPlan(s, i) { // only a deposit: your own money back today, without the profit
    const x = Number.isInteger(i) ? s.plans[i] : null;
    if (!playing(s) || !x || x.id !== 'deposit') return no('Not now.');
    const score = creditScore(s); s.plans.splice(i, 1); s.cash += x.amount; note(s, 'back', x.amount, x.id); lockNote(s, score);
    return yes({ got: x.amount });
  }
  function endPlans(s) { // runs before rent, so money that comes back tonight can pay it
    const out = [], score = creditScore(s);
    s.plans = s.plans.filter(x => {
      if (x.day > s.day) return true;
      const plan = C.plans.find(k => k.id === x.id), [win, lose] = x.v ? [plan.win, plan.lose] : plan.was, back = Math.round(x.amount * (1 + (rnd(s) < plan.p ? win : lose))); // a promise is kept: older contracts pay what they said
      s.cash += back; note(s, 'back', back, x.id); plNote(s, x.id, back - x.amount);
      out.push({ id: x.id, amount: x.amount, back });
      return false;
    });
    lockNote(s, score);
    return out;
  }

  /* ---------- work, bank job, own flat ---------- */
  const shiftPay = s => scaleCash(s, T.shiftPay) * 100;
  const brdRank = s => T.brd.reduce((k, [n], i) => (s.brd || 0) >= n ? i : k, 0), cafePay = s => workPay(s, dayWage(s, Math.round(shiftPay(s) * T.brd[brdRank(s)][1] / 100) * 100)); // hard work at the cafe pays more and more
  const thrOpen = () => false; // THR left the game on 25 December 2026: nobody understood it. Its numbers stay in the save so every old one can still be read
  const broke = s => worth(s) - tied(s) < T.brokeAt;
  // The day has two halves. Work happens in daylight. Your own trades happen in the evening, so the first trade ends the daylight.
  const traded = s => !!(s.done.includes('first') || Object.keys(s.pos).length || s.idx || s.log.trades || s.stats.trading || s.stats.best || s.stats.worst); // ever bought, sold or shorted anything
  // The new version: up to three battles a day at the bank. It stays day until the last one, or until you call it a day
  const boutLeft = s => s.big && s.job && !s.desk.trial && Number.isInteger(s.today.bouts) && s.today.bouts > 0 && !s.today.eve && !(s.log.trades > 0) ? Math.max(0, T.bouts - s.today.bouts) : 0;
  const night = s => !!(s.today.worked && !boutLeft(s) || s.today.eve) || s.log.trades > 0;
  const shut = s => !night(s); // the market at home opens in the evening, from the first day on
  function toEvening(s) {
    if (!playing(s) || night(s)) return no('Not now.');
    if (s.desk.shift) return no('Finish your shift at the bank first.');
    s.today.eve = true;
    return yes({});
  }
  function noShift(s, cafe) {
    if (!playing(s)) return 'This run is over.';
    if (s.today.event && !s.today.event.done) return 'Answer the Night Owl first.';
    if (s.today.worked && (cafe || !boutLeft(s))) return 'One shift a day.';
    if (s.today.fund) return 'You ran your fund today. Work again tomorrow.';
    if (night(s)) return 'It is evening now. Work starts in the morning.';
    if (!s.desk.shift && !s.today.worked && hoursLeft(s) + (tired(s) ? T.tiredHours : 0) < T.shiftHours) return 'Not enough hours left for a shift today.';
    if (s.desk.shift) return 'Finish your shift at the bank first.';
    return '';
  }
  function work(s) { // open to everyone, and a way back from zero
    const why = noShift(s, true);
    if (why) return no(why);
    const was = brdRank(s), pay = cafePay(s); s.brd = (s.brd || 0) + 1; if (worth(s) >= 1e10) mark(s, 'richbun');
    s.cash += pay; spend(s, 'work'); s.today.worked = true; s.today.tired = true;
    return yes({ pay, up: brdRank(s) > was ? brdRank(s) : 0, missions: checkMissions(s) });
  }
  // Rooms in the bank. Work gets you in, and so does a skill that is good enough.
  const access = (s, room) => room === 'r' && s.job && s.did.coach === 8 ? true : /* the first day at the bank: new people are shown around */ room === 'd' ? !!s.job : !s.job ? false : room === 'r' ? s.desk.rank >= 1 || s.skills.instinct >= 3 : room === 'o' ? s.desk.rank >= T.ownRoom : s.desk.rank >= 2 || s.skills.tongue >= 3; // before the test: only the desk in the interview room
  function meetChair(s) { // the first meeting makes every later home loan a little cheaper
    if (s.phase !== 'free' || !access(s, 'c')) return no('Not now.');
    const first = !s.did.chair; s.did.chair = true;
    return yes({ first, missions: checkMissions(s) });
  }
  function seeLab(s) {
    if (s.phase !== 'free' || !access(s, 'r')) return no('Not now.');
    s.did.lab = s.today.met[0] = true; // today.lab belongs to the experiment box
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
  const poorTrial = s => s.cash < T.trialFee || s.debt > 0 || !!s.job;
  const trialPnl = s => s.desk.trial ? s.desk.trial.line[s.desk.trial.line.length - 1] : 0;
  function endTrial(s, state) { // state: pass, drop or late
    const x = s.desk.trial, r = { state, line: x.line, size: deskSize(s) };
    s.desk.trial = null; deskNote(s.desk, 'tests', { d: s.day, f: x.end - T.trialDays + 1, s: state, l: x.line.slice(0, 40), z: r.size }, 3); // for the page of the owner: the last three tests. f: the first day, z: the bank's money
    if (state === 'pass') { s.job = s.did.pass = true; s.cash += T.trialFee; note(s, 'test', T.trialFee); } else s.desk.back = s.day + T.trialWait;
    return r;
  }

  /* ---------- the bank desk: Hong Kong stocks with the bank's money ---------- */
  // One shift = 4 decisions. Between them prices move and new tips arrive. You never risk your own cash here.
  // The head trader's money grows: everything won or lost at the top rank stays in (s.desk.pot), up to T.deskTop. It never falls below the normal sum.
  const topRank = T.desk.length - 1, deskFlat = (s, rank = s.desk.rank) => Math.round(T.desk[rank] * (1 + T.skillDesk * big(s.skills.nerve)) / 100) * 100;
  const ONE = 100000000, bookSize = s => deskFlat(s) + (s.desk.rank === topRank && !s.desk.trial ? Math.max(0, Math.min(s.desk.pot || 0, T.deskTop - deskFlat(s))) : 0), deskSize = s => s.big && s.job && !s.desk.trial ? ONE : bookSize(s); // the new version: the same $1,000,000 for everybody, only the return counts. bookSize is what the pay is counted from
  const deskPart = s => Math.floor(deskSize(s) / C.desk.stocks.length); // money behind each stock
  const canPlay = (s, k) => s.desk.rank >= T.play[k];
  const chipsOf = (x, i) => x.pos[i] ? (x.size ? x.size[i] : 2) : 0, chipsLeft = s => { const x = s.desk.shift; return x ? T.chips - x.pos.reduce((n, p, i) => n + chipsOf(x, i), 0) : 0; };
  const deskStake = (s, n) => Math.floor(deskSize(s) * n / T.chips); // money behind this many parts
  const deskBase = (s, rank = s.desk.rank) => Math.max(shiftPay(s), T.deskWage[rank]);
  const deskShare = s => T.deskShare + T.deskTongue * five(level(s, 'tongue')) + T.skillShare * big(level(s, 'tongue')) + .01 * five(traitLevel(s, 'charm')) + T.charmMore * over(traitLevel(s, 'charm'));
  // How often each source is right today. One of the three is the one to listen to, and it is somebody else every day.
  // Research has the best chance to be that one. You only learn a number by finding the person in the bank.
  function dayRight(s) {
    const roll = i => rnd({ rng: (s.rng + 7919 * (i + 1)) >>> 0 }), k = roll(0), star = k < T.deskStar[0] ? 0 : k < T.deskStar[1] ? 1 : 2;
    const keep = T.tipKeep[s.desk.rank] || 1;
    return C.desk.sources.map((x, i) => Math.round(100 * (0.5 + keep * ((i === star ? 0.82 + roll(i + 1) * 0.1 : 0.3 + roll(i + 1) * 0.3) - 0.5))) / 100);
  }
  // Where the printer guy and the nephew stand today: two different places out of SPOTS.
  const SPOTS = 6, hiding = s => { const a = (s.day * 5 + 2) % SPOTS, b = (a + 1 + s.day * 3 % (SPOTS - 1)) % SPOTS; return [a, b]; };
  function meet(s, i) { // 0 = research, 1 = printer guy, 2 = nephew
    if (s.phase !== 'free' || !(i === 0 ? access(s, 'r') : s.job || s.desk.trial)) return no('Not now.');
    s.today.met[i] = true;
    return yes({ right: s.desk.right[i] });
  }
  function deskPast(s, price, mood) { // the prices before you sat down. A stock in a good mood has mostly gone up.
    const h = [price];
    for (let i = 0; i < T.deskPast; i++) { const size = between(s, 0.002, 0.011); h.unshift(Math.max(100, Math.round(rnd(s) < 0.5 + mood * 0.1 ? h[0] / (1 + size) : h[0] * (1 + size)))); }
    return h;
  }
  /* The candles at the desk: [open, high, low, close, shares traded]. Six in a row are busy or quiet together. */
  const crowd = (s, n) => { const full = rnd(s) < 0.5; return Array.from({ length: n }, () => Math.round((full ? 1500 : 600) * between(s, 0.7, 1.3))); };
  function pastBars(s, h) {
    const out = []; let v = [];
    for (let i = 1; i < h.length; i++) { if (!v.length) v = crowd(s, T.bars); const a = h[i - 1], b = h[i], w = () => 1 + rnd(s) * 0.004; out.push([a, Math.round(Math.max(a, b) * w()), Math.max(1, Math.round(Math.min(a, b) / w())), b, v.pop()]); }
    return out;
  }
  // One hour, from the first price to the last, in small steps. The road between them is as wild as the hour is big,
  // so a stop-loss is a fair deal: it makes a bad hour cheaper and sometimes throws you out of a good one.
  function hourPath(s, from, to) {
    const n = T.bars * T.ticks, w = [0], d = Math.log(to / from); for (let i = 1; i <= n; i++) w.push(w[i - 1] + gauss(s) * T.sway / Math.sqrt(n));
    return w.map((v, i) => i === n ? to : Math.max(1, Math.round(from * Math.exp(v - w[n] * i / n + d * i / n))));
  }
  function pathBars(s, path) { const v = crowd(s, T.bars); return v.map((q, b) => { const p = path.slice(b * T.ticks, (b + 1) * T.ticks + 1); return [p[0], Math.max(...p), Math.min(...p), p[p.length - 1], q]; }); }
  /* Famous pictures: double bottom, double top, waves that climb, waves that fall. The day often starts with one,
     later they come and go by themselves. Its own dice, so nothing else on the day changes. */
  const SHAPES = { w: [[0, 1], [.3, 0], [.5, .62], [.72, .04], [1, .58]], up: [[0, 0], [.2, .42], [.36, .18], [.58, .74], [.76, .48], [1, 1]] };
  function deskDraw(s, i, h) {
    const o = { rng: (s.rng + 104729 * (i + 1)) >>> 0 }; if (rnd(o) >= T.deskShape) return h;
    const kind = rnd(o) < .5 ? 'w' : 'up', flip = rnd(o) < .5 ? -1 : 1, tall = flip * between(o, .04, .06), a = SHAPES[kind], n = h.length - 1, end = a[a.length - 1][1];
    return h.map((p, q) => { if (q === n) return p; const t = q / n, k = Math.max(1, a.findIndex(v => v[0] >= t)), [t0, v0] = a[k - 1], [t1, v1] = a[k], v = v0 + (v1 - v0) * (t - t0) / (t1 - t0) + (rnd(o) - .5) * .13; return Math.max(100, Math.round(h[n] * Math.exp((v - end) * tall))); });
  }
  function deskShape(h) { // h = the closing prices on the screen
    const top = Math.max(...h), low = Math.min(...h), R = top - low, n = h.length - 1, P = []; if (R < 1 || n < 12) return null;
    let dir = 0, hi = 0, lo = 0; // turning points: only a turn of a sixth of the picture counts
    for (let q = 1; q <= n; q++) { if (h[q] > h[hi]) hi = q; if (h[q] < h[lo]) lo = q; if (dir >= 0 && h[hi] - h[q] > R * .16) { P.push([hi, h[hi], 1]); dir = -1; lo = q; hi = q; } else if (dir <= 0 && h[q] - h[lo] > R * .16) { P.push([lo, h[lo], -1]); dir = 1; hi = q; lo = q; } }
    if (P.length < 2) return null;
    for (const v of [1, -1]) { // v = 1: the bottom, or climbing. -1: the same upside down
      const y = p => v * p[1], c = [n, h[n], v], a = P.slice(-4);
      if (a.length > 2 && a[a.length - 1][2] === -v) { const l2 = a[a.length - 1], m = a[a.length - 2], l1 = a[a.length - 3], from = Math.max(...h.slice(0, l1[0] + 1).map(p => v * p)), deep = Math.min(y(l1), y(l2)) - Math.min(...h.map(p => v * p));
        if (Math.abs(y(l1) - y(l2)) < R * .14 && y(m) - Math.max(y(l1), y(l2)) > R * .35 && from - y(l1) > R * .4 && deep < R * .05 && y(c) - y(l2) > (y(m) - y(l2)) * .3 && n - l2[0] <= 12) return { v, kind: v > 0 ? 'w' : 'm', at: [a[a.length - 4] || [h.findIndex(p => v * p === from), v * from], l1, m, l2, c].map(p => [n - p[0], p[1]]) }; }
      const z = P.concat([[n, h[n], -P[P.length - 1][2]]]).slice(-5), ups = z.filter(p => p[2] === v), dns = z.filter(p => p[2] === -v), climb = b => b.length > 1 && b.every((p, q) => !q || y(p) - y(b[q - 1]) > R * .08);
      if (z.length > 3 && climb(ups) && climb(dns) && v * (h[n] - z[0][1]) > R * .4) return { v, kind: v > 0 ? 'up' : 'dn', at: z.map(p => [n - p[0], p[1]]) };
    }
    return null;
  }
  /* What the tools say right now, read from the candles on the screen. v = 1 up, -1 down, 0 nothing. The price really listens to them. */
  function vwap(k) { let a = 0, b = 0; return k.map(c => { a += (c[1] + c[2] + c[3]) / 3 * c[4]; b += c[4]; return a / b; }); }
  const deskShown = x => T.deskOld + x.step * T.bars; // candles on the screen
  function deskRead(x, i) {
    const k = x.k[i], h = k.map(c => c[3]), n = h.length, p = h[n - 1], m = h.slice(-T.deskMa), avg = m.reduce((a, b) => a + b, 0) / m.length, w = vwap(k.slice(-deskShown(x))).pop(), r = rsi(h), g = macd(h).gap;
    const last = k.slice(-T.bars), before = k.slice(-T.bars * 4, -T.bars), mean = a => a.reduce((t, c) => t + c[4], 0) / a.length, rose = p >= last[0][0], full = mean(last) > mean(before);
    const pic = deskShape(h.slice(-T.deskOld - (T.deskSlots - 1) * T.bars));
    return { ...(pic ? { shape: pic } : {}), ma: { v: p >= avg ? 1 : -1, at: avg }, vol: { v: rose === full ? 1 : -1, rose, full }, rsi: { v: r > 70 ? -1 : r < 30 ? 1 : 0, r }, vwap: { v: p >= w ? 1 : -1, at: w }, mood: { v: x.mood[i] > .4 ? 1 : x.mood[i] < -.4 ? -1 : 0 }, macd: { v: g[n - 1] >= 0 ? 1 : -1, gap: g.slice(-12) } };
  }
  const deskSum = c => c.rsi && c.rsi.v ? c.rsi.v * T.read.rsi : Object.keys(c).reduce((a, k) => a + c[k].v * T.read[k], 0); // what these tools add up to
  const deskChance = c => 1 / (1 + Math.exp(-deskSum(c))); // the chance to rise. The screen shows this number, and the price is really thrown with it
  const deskSigns = (s, i) => { const all = deskRead(s.desk.shift, i); const same = s.desk.shift.duo; for (const k in all) if (k !== 'shape' && !(same ? same.tools.includes(k) : knows(s, k))) delete all[k]; if (all.rsi && all.rsi.v) delete all.shape; return all; }; // the ones you have learned
  function deskTips(s) {
    const x = s.desk.shift, z = x.o || s, who = shuffle(z, C.desk.sources.length); // everybody has a tip, one for each stock
    x.p = x.mood.map((m, i) => x.duo && x.duo.way ? wayChance(s, i) : deskChance(deskSigns(s, i))); // only the tools you know count, so what you read is what you get
    x.z = x.mood.map(() => gauss(z));
    if (x.duo && x.duo.way) x.tips = []; else x.tips = x.mood.map((m, t) => {
      const src = who[t], q = (x.duo ? x.duo.right : s.desk.right)[src], c = x.p[t], yes = c * q, no = (1 - c) * (1 - q), up = rnd(z) < yes + no; // the tip knows a bit about the hour, so both stay true: the chart's chance and how often this person is right
      x.p[t] = up ? yes / (yes + no) : c * (1 - q) / (1 - yes - no);
      return { t, src, up, line: Math.floor(rnd(z) * C.desk.stocks[t].up.length) };
    }); if (x.duo && x.duo.g && x.step) duoSee(s);
  }
  /* The day's ranking. 99 made-up players trade the same prices: some read the market well, some follow the last move,
     some believe one tip, the rest guess. They use their own dice, so they never change your prices. */
  const die = (...a) => rnd({ rng: a.reduce((h, v) => Math.imul(h ^ (v + 1), 2654435761) + 977 >>> 0, 77) });
  function fieldBets(s, j) {
    const x = s.desk.shift, kind = die(s.day, j), skill = T.fieldSkill[s.desk.rank], n = x.step;
    if (kind < skill) { const blur = 0.05 + 0.2 * die(s.day, j, 5); const e = x.p.map((p, i) => p - 0.5 + (die(s.day, j, n, i) + die(s.day, j, n, i, 1) - 1) * blur * 2), big = e.reduce((b, v, i) => Math.abs(v) > Math.abs(e[b]) ? i : b, 0);
      const heavy = canPlay(s, 'size') && Math.abs(e[big]) > 0.2; // like you: four parts there, and one on each of the others
      return e.map((v, i) => Math.abs(v) < 0.06 ? 0 : Math.sign(v) * (heavy ? i === big ? 2 : 0.5 : 1)); }
    if (kind < skill + 0.2) return x.hist.map(h => Math.sign(h[h.length - 1] - h[h.length - 2]) || 1);
    if (kind < skill + 0.35) { const src = Math.floor(die(s.day, j, 6) * C.desk.sources.length); return x.p.map((p, i) => { const t = x.tips.find(k => k.t === i && k.src === src); return t ? (t.up ? 1 : -1) : 0; }); }
    return x.p.map((p, i) => Math.floor(die(s.day, j, n, i) * 3) - 1);
  }
  /* Nobody shares a result. Who would end up with money somebody already has, makes another choice this hour: the closest one that is free.
     Only the first hour has fewer different results (27) than players, there some still stand together and count as one. */
  function fieldHour(s, was, wants) { // wants: what everybody chose before the prices moved
    const x = s.desk.shift, part = deskPart(s), seen = new Set(), n = x.step;
    return Array.from({ length: T.field }, (_, j) => {
      const want = wants[j], base = x.field ? x.field[j] : 0, w = want.map(v => Math.abs(v) || (want.some(k => Math.abs(k) === 2) ? .5 : 1));
      const total = b => b.reduce((a, dir, i) => a + (Math.round(part * dir * (x.price[i] - was[i]) / was[i]) || 0), base);
      let v = total(want);
      if (seen.has(v)) {
        const plans = []; for (let k = 0; k < 27; k++) { const b = [k % 3 - 1, Math.floor(k / 3) % 3 - 1, Math.floor(k / 9) - 1].map((d, i) => d * w[i]); plans.push([b.reduce((a, d, i) => a + (d !== want[i]), 0) + die(s.day, j, n, k, 9) * .9, b]); }
        const free = plans.sort((a, b) => a[0] - b[0]).map(q => total(q[1])).find(k => !seen.has(k)); if (free !== undefined) v = free;
      }
      seen.add(v); return v;
    });
  }
  // Your place: how many different results are better than yours, out of how many different results there are
  const deskPlace = (pnl, field) => 1 + new Set(field.filter(v => v > pnl)).size;
  const deskOf = (pnl, field) => new Set(field).add(pnl).size;
  const deskPct = (pnl, field) => Math.max(1, Math.round(100 * deskPlace(pnl, field) / deskOf(pnl, field)));
  /* The board: the ten best results, you, and the money you need to keep your rank. id 0 = you, the others keep their number for the day. */
  function deskTop(pnl, field, keep, size) {
    const n = deskPlace(pnl, field), of = deskOf(pnl, field), all = [...new Map(field.map((v, j) => [v, j + 1]))].filter(r => r[0] !== pnl).sort((a, b) => b[0] - a[0]).map(([v, id]) => ({ id, v })); all.splice(n - 1, 0, { id: 0, v: pnl });
    const rows = all.map((r, i) => ({ n: i + 1, ...r })), last = keep ? Math.max(1, Math.round(of * keep / 100)) : 0, vals = [...new Set(field)].sort((a, b) => b - a); // what it takes to stand there yourself
    return { rows: rows.slice(0, 10), me: rows[n - 1], of, size, need: vals.length > 9 ? vals[9] : pnl, keep: last ? { n: last, v: vals[Math.min(last, vals.length) - 1] } : null };
  }
  /* What kind of day a stock has, in the 1 against 1. Nobody is told: 1 = it keeps going the way it goes, -1 = it turns back every time, 0 = it goes anywhere.
     The same tools are right on the first, wrong on the second and worth nothing on the third. The candles before 9:30 already look like it. */
  const HIDDEN = false; // true = the hard days of version 342: no arrows, no chances, no tips
  const wayDraw = z => { const k = rnd(z); return k < .38 ? 1 : k < .76 ? -1 : 0; };
  function wayPast(z, price, way) {
    const n = T.deskPast, v = [0]; if (way === 1) { const dir = rnd(z) < .5 ? -1 : 1, run = between(z, .0016, .0034); for (let i = 0; i < n; i++) v.push(v[i] + dir * run + gauss(z) * .0055); }
    else if (way) { const tall = between(z, .010, .019), len = between(z, 7, 12), at = rnd(z) * 6.283; v[0] = Math.sin(at) * tall; for (let i = 1; i <= n; i++) v.push(Math.sin(at + i / len * 6.283) * tall + gauss(z) * .0045); }
    else for (let i = 0; i < n; i++) v.push(v[i] + gauss(z) * .0068);
    return v.map(q => Math.max(100, Math.round(price * Math.exp(q - v[n])))).map((p, i) => i === n ? price : p);
  }
  function wayChance(s, i) { // the real chance to rise this hour
    const x = s.desk.shift, c = deskSigns(s, i), R = T.read; let sum = 0, all = 0; for (const k in c) if (k !== 'rsi' && k !== 'shape') { sum += c[k].v * R[k]; all += R[k]; }
    return clamp(.5 + x.duo.way[i] * .2 * (all ? sum / all : 0) + (x.duo.way[i] < 0 && c.rsi ? c.rsi.v * .08 : 0), .25, .75);
  }
  function startShift(s) {
    const why = noShift(s);
    if (why) return no(why);
    if (!s.job && !s.desk.trial) return no('Not now.');
    if (s.day < (s.ban || 0)) return no('The bank sent you home. Come back in a few days.');
    const duo = s.big && s.job ? duoNew(s) : null, z = duo ? { rng: duo.seed } : s; if (duo && HIDDEN) duo.way = C.desk.stocks.map(() => wayDraw(z)); const price = C.desk.stocks.map(x => Math.round(x.start * between(z, 0.9, 1.1)));
    s.desk.shift = { step: 0, price, hist: price.map(x => [x]), mood: price.map(() => clamp(gauss(z), -1.5, 1.5)), pos: price.map(() => 0), pnl: 0, last: price.map(() => 0), p: [], z: [], tips: [] };
    if (duo) { s.desk.shift.duo = duo; s.desk.shift.o = z; s.desk.right = duo.right.slice(); }
    s.desk.shift.hist = price.map((x, i) => duo && duo.way ? wayPast(z, x, duo.way[i]) : deskDraw(z, i, deskPast(z, x, s.desk.shift.mood[i]))); s.desk.shift.k = s.desk.shift.hist.map(h => pastBars(z, h));
    if (duo ? duo.f : canPlay(s, 'flash')) s.desk.shift.due = rnd(z) < T.flash ? Math.floor(rnd(z) * T.deskSlots) : -1;
    if (duo && !duo.foe.line) { deskTips(s); duo.foe = duoBot(s, duo.foe); s.desk.shift.o = z; duoSee(s); return yes({}); }
    deskTips(s); if (duo) duoSee(s);
    return yes({});
  }
  /* ---------- the bank, 1 against 1 (only in the new version) ----------
     Both play the same day: the whole market comes out of one number (seed), never out of what a player does. A day somebody played is therefore only { seed, r: his rank, f: with breaking news, tools: what he could read, right: how right the three were, line: his result after every hour, as a part of his bank money }.
     shift.duo = that day, plus g: what your gear does here, and foe: { bot: the number of a computer player } or { n: name, look } of a real one, r, line. shift.o: the dice of the day. */
  const DUO_BLUR = [.7, .5, .38, .3, .24, .2, .17]; // how badly a computer player reads the market, by rank
  function duoGear(s) { const t = gearAll(s), v = AF.versus(t), g = {}; for (const k of ['win', 'loss', 'long', 'short', 'tip', 'right']) g[k] = Math.round(v[k] * 100) / 1e4; for (const k of ['gambler', 'owl', 'croc']) g[k] = Math.round(t.power[k] * 1e4) / 1e4; return g; }
  // A client of the bank calls. i = 0: take his money now. i = 1: more, but only if you win today's battle
  function takeCall(s, i) {
    const c = s.big && s.today.call; if (!playing(s) || !c || c.st || !hears(s)) return no('Not now.');
    if (i) { if (s.today.worked || s.desk.shift) return no('Not now.'); c.st = 'bet'; return yes({}); }
    c.st = 'now'; s.cash += c.n; note(s, 'desk', c.n); return yes({ n: c.n });
  }
  const duoSlots = x => T.deskSlots + (x && x.duo && x.duo.g && x.duo.g.owl > 0 ? 1 : 0); // the night owl works one hour more
  // The computer players on the bank's list: always the same 24, each with a net return that moves a little every day
  const duoBots = s => Array.from({ length: NPCS }, (_, i) => { const c = botCard(s, i); return { bot: i, total: c.total, r: c.r }; });
  function duoNew(s) {
    const r = s.desk.rank, me = netTotal(s), near = duoBots(s).filter(b => b.bot !== s.desk.foe).sort((a, b) => Math.abs(a.total - me) - Math.abs(b.total - me)).filter((b, i) => i < 2 || Math.abs(b.r - r) < 2).slice(0, 6), one = near[Math.floor(rnd(s) * near.length)]; s.desk.foe = one.bot;
    const c = s.today.rec; if (c) { delete s.today.rec; return { seed: c.seed, r, f: c.f, tools: c.tools.slice(), right: c.right.slice(), g: duoGear(s), foe: { n: c.n, look: c.look, r: c.r, line: c.line.slice(), bets: c.bets.map(b => b.slice()), ...(c.q ? { q: c.q } : {}), ...(c.live ? { live: c.live, at: 0 } : {}) } }; }
    return { seed: Math.floor(rnd(s) * 4294967296), r, f: canPlay(s, 'flash'), tools: TOOLS.filter(k => knows(s, k)), right: s.desk.right.slice(), g: duoGear(s), foe: { bot: one.bot, r: one.r } };
  }
  // A computer player goes through the same day, in a copy of the game. Only his results come back
  function duoBot(s, foe) {
    const c = JSON.parse(JSON.stringify(s)), x = c.desk.shift, size = deskSize(c), bets = [], parts = [], own = { rng: (x.duo.seed ^ 0x5bd1e995) >>> 0 }, blur = DUO_BLUR[foe.r]; x.duo.g = null; x.duo.bot = true;
    for (let n = 0; n < 12 && x.step < T.deskSlots; n++) {
      if (x.flash && !x.flash.done) { flashPick(c, x.pos[x.flash.t] ? 'keep' : 'skip'); if (x.step > bets.length - 1) continue; }
      const e = x.p.map(p => p - .5 + gauss(own) * blur), big = e.reduce((b, v, i) => Math.abs(v) > Math.abs(e[b]) ? i : b, 0), heavy = foe.r > 0 && Math.abs(e[big]) > .2; bets.push(e.map(v => Math.abs(v) < .05 ? 0 : Math.sign(v)));
      e.forEach((v, i) => { x.pos[i] = Math.abs(v) < .05 ? 0 : Math.sign(v); }); x.size = e.map((v, i) => heavy ? i === big ? 4 : 1 : 2); parts.push(x.pos.map((_, i) => chipsOf(x, i))); deskNext(c);
    }
    return { ...foe, line: x.line.slice(0, T.deskSlots + 1).map(v => Math.round(v / size * 1e5) / 1e5), bets: bets.slice(0, T.deskSlots), q: parts.slice(0, T.deskSlots) };
  }
  // The gear that sees what comes works here too, a third as well: now and then you are told where one stock goes this hour
  function duoSee(s) { const x = s.desk.shift, g = x.duo.g; delete x.see; if (!g || rnd(s) >= g.tip) return; const t = Math.floor(rnd(s) * x.p.length), right = .5 + g.right; x.see = { t, up: rnd(s) < .5, right: Math.round(right * 1e3) / 1e3 }; const up = duoPeek(s, t); if (up !== null) x.see.up = rnd(s) < right ? up : !up; else delete x.see; }
  // Where a stock ends this hour, with the same dice, without throwing them
  function duoPeek(s, t) { const c = JSON.parse(JSON.stringify(s)), x = c.desk.shift, was = x.price[t]; x.duo.g = null; x.duo.bot = true; x.pos = x.pos.map(() => 0); if (deskNext(c).flash) flashPick(c, 'skip'); return x.price[t] === was ? null : x.price[t] > was; }
  // What one bet brings with your gear. Hour 3 is the last one, hour 4 the extra hour of the night owl
  function duoEdge(x, dir, raw) { const g = x.duo && x.duo.g; if (!g || !raw) return raw; const v = raw > 0 ? raw * (1 + g.win + (dir > 0 ? g.long : g.short)) : raw * (1 - g.loss); return Math.round(v * (x.step === 3 ? 1 + g.gambler : x.step === 4 ? g.owl : 1)); }
  const DUOQUIT = 200, shieldsOf = s => s.desk.sh === undefined ? AF.SHIELDS : s.desk.sh, netTotal = s => AF.floorOf(s.desk.rank) + (s.desk.net || 0); // walking out costs at least 2%
  const lead = (a, b) => Math.sign(Math.round(a * 1e4) - Math.round(b * 1e4)); // compared as the screen shows it, in hundredths of a per cent
  // Three people at the next desks bet on the same stocks: one follows the last move, one always buys, one believes the nephew.
  function matesBet(s) {
    const x = s.desk.shift, tip = x.tips.find(t => t.src === 2);
    return [i => { const h = x.hist[i]; return h.length > 1 ? Math.sign(h[h.length - 1] - h[h.length - 2]) : 0; }, () => 1, i => tip && tip.t === i ? (tip.up ? 1 : -1) : 0].map(f => x.price.map((p, i) => f(i)));
  }
  function setDesk(s, i, dir) {
    const x = s.desk.shift;
    if (!x || !Number.isInteger(i) || i < 0 || i >= x.pos.length || ![-1, 0, 1].includes(dir)) return no('Not now.');
    if (x.flash && !x.flash.done) return no('Answer the news first.');
    if (dir && !x.pos[i]) { // a new bet takes two parts, or what is left
      const n = Math.min(2, chipsLeft(s));
      if (n < 1) return no('All the money is in use. Make another bet smaller first.');
      (x.size = x.size || x.pos.map(() => 2))[i] = n;
      if (x.keep) for (const k of ['stop', 'take']) (x[k] = x[k] || x.pos.map(() => 0))[i] = x.keep[k] || 0;
    }
    x.pos[i] = dir;
    return yes({});
  }
  function setSize(s, i, n) { // how many parts go behind one stock
    const x = s.desk.shift;
    if (!x || !canPlay(s, 'size') || (x.flash && !x.flash.done) || !Number.isInteger(i) || i < 0 || i >= x.pos.length || !Number.isInteger(n) || n < 1 || n > T.chipMax || !x.pos[i]) return no('Not now.');
    if (n - chipsOf(x, i) > chipsLeft(s)) return no('All the money is in use. Make another bet smaller first.');
    (x.size = x.size || x.pos.map(() => 2))[i] = n;
    return yes({});
  }
  function setStop(s, i, v, take) { // the stop-loss line of one bet, or the take-profit line. 0 = no line
    const x = s.desk.shift;
    if (!x || !canPlay(s, 'stop') || (x.flash && !x.flash.done) || !Number.isInteger(i) || i < 0 || i >= x.pos.length || !x.pos[i] || typeof v !== 'number' || !(v === 0 || (v >= T.stopMin - 1e-9 && v <= T.stopMax + 1e-9))) return no('Not now.');
    const k = take ? 'take' : 'stop'; (x[k] = x[k] || x.pos.map(() => 0))[i] = Math.round(v * 1000) / 1000;
    (x.keep = x.keep || {})[k] = x[k][i]; // the next bet starts with the same lines
    return yes({});
  }
  const lineAt = (p, dir, v, take) => Math.round(p * (1 + dir * (take ? v : -v))); // the price where a line stands
  // Breaking news in the middle of an hour: the price has already jumped, and you decide about that one stock.
  function newsFlash(s) {
    const x = s.desk.shift, z = x.o || s, held = x.pos.map((p, i) => p ? i : -1).filter(i => i >= 0), pool = !x.o && held.length && rnd(s) < .7 ? held : x.pos.map((p, i) => i);
    const t = pool[Math.floor(rnd(z) * pool.length)], up = rnd(z) < x.p[t], kind = Math.floor(rnd(z) * T.flashRight.length), jump = between(z, T.flashJump[0], T.flashJump[1]), was = x.price[t];
    x.price[t] = Math.max(100, Math.round(up ? was * (1 + jump) : was / (1 + jump)));
    x.flash = { t, up, kind, line: Math.floor(rnd(z) * 3), was, at: x.step, to: x.price[t], got: Math.round(deskStake(s, chipsOf(x, t)) * x.pos[t] * (x.price[t] - was) / was) || 0, done: false };
    x.pnl += x.flash.got;
    return yes({ flash: true });
  }
  // With a bet: out, keep, add. Without one: up, down, skip. Then the hour goes on.
  function flashPick(s, act) {
    const x = s.desk.shift, f = x && x.flash;
    if (!f || f.done || !(x.pos[f.t] ? ['out', 'keep', 'add'] : ['up', 'down', 'skip']).includes(act)) return no('Not now.');
    x.size = x.size || x.pos.map(() => 2);
    if (act === 'out') x.pos[f.t] = 0;
    if (act === 'add') x.size[f.t] += 2;
    if (act === 'up' || act === 'down') { x.pos[f.t] = act === 'up' ? 1 : -1; x.size[f.t] = 2; }
    f.done = true; f.act = act;
    return deskNext(s);
  }
  // The chart and the tip together: one answer when they disagree. Only when you know how often that person is right today.
  function deskBoth(s, i) { const x = s.desk.shift, t = x && x.tips.find(k => k.t === i); return t && s.today.met[t.src] ? x.p[i] : null; }
  function deskOdds(s, i) { // Market Instinct works here too
    const x = s.desk.shift, lv = five(level(s, 'instinct'));
    return !x || !lv || x.duo ? null : Math.round(100 * clamp(x.p[i] + x.z[i] * T.instinctNoise[lv], 0.05, 0.95));
  }
  function deskNext(s) {
    const x = s.desk.shift;
    if (!x) return no('Not now.');
    if (x.flash && !x.flash.done) return no('Answer the news first.');
    if (x.due === x.step && !x.flash) return newsFlash(s);
    const hot = x.flash && x.flash.at === x.step ? x.flash : null;
    const z = x.o || s, part = deskPart(s), bets = matesBet(s), was = x.price.map((p, i) => hot && hot.t === i ? hot.was : p), wants = x.duo ? null : Array.from({ length: T.field }, (_, j) => fieldBets(s, j));
    x.hit = x.price.map(() => 0); x.out = x.price.map(() => null);
    const sum = hot ? -hot.got : 0; // the jump is already in today's result
    x.last = x.price.map((old, i) => {
      const go = hot && hot.t === i ? (hot.up ? T.flashRight[hot.kind] : 1 - T.flashRight[hot.kind]) : x.p[i];
      const size = between(z, 0.01, 0.045), up = rnd(z) < go, now = Math.max(100, Math.round(up ? old * (1 + size) : old / (1 + size)));
      x.price[i] = now; x.hist[i].push(now);
      let move = x.pos[i] * (now - old) / old;
      const dir = x.pos[i], stop = dir && x.stop ? x.stop[i] : 0, take = dir && x.take ? x.take[i] : 0, path = hourPath(z, old, now);
      const sl = stop ? lineAt(old, dir, stop) : 0, tp = take ? lineAt(old, dir, take, true) : 0;
      const at = stop || take ? path.findIndex((v, n) => n && ((sl && dir * (v - sl) <= 0) || (tp && dir * (v - tp) >= 0))) : -1;
      if (at > 0) { const lost = sl && dir * (path[at] - sl) <= 0; x.hit[i] = lost ? 1 : 2; move = lost ? -stop : take; }
      if (dir) x.out[i] = { dir, from: old, sl, tp, bar: at > 0 ? Math.min(T.bars - 1, Math.floor((at - 1) / T.ticks)) : -1 }; // for the picture afterwards
      x.k[i].push(...pathBars(z, path));
      return duoEdge(x, dir, Math.round(deskStake(s, chipsOf(x, i)) * move) + (hot && hot.t === i ? hot.got : 0));
    });
    x.pnl += x.last.reduce((a, b) => a + b, sum);
    if (hot) hot.went = x.price[hot.t] > hot.to === hot.up;
    x.told = x.tips.map(t => ({ t: t.t, src: t.src, ok: x.price[t.t] === was[t.t] ? null : t.up === x.price[t.t] > was[t.t] })); // who was right this time
    x.score = C.desk.sources.map((c, i) => { const k = (x.score || [])[i] || [0, 0], y = x.told.filter(v => v.src === i && v.ok !== null); return [k[0] + y.filter(v => v.ok).length, k[1] + y.length]; });
    const got = bets.map(b => b.map((dir, i) => Math.round(part * dir * (x.price[i] - was[i]) / was[i]) || 0));
    x.mates = got.map((g, m) => g.reduce((a, b) => a + b, x.mates ? x.mates[m] : 0));
    if (!x.duo) { x.field = fieldHour(s, was, wants);
    x.places = (x.places || []).concat(deskPct(x.pnl, x.field)); }
    // Who bet what, and what it made: you first, then the three next desks. Kept until the shift ends.
    if (!x.step || x.duel) (x.duel = x.duel || []).push({ ...(x.duo ? { n: x.pos.map((_, i) => chipsOf(x, i)) } : {}), pos: [x.pos.slice(), ...bets], got: [x.last.map(v => v || 0), ...got], told: x.told, hit: x.hit.slice(), move: x.price.map((p, i) => Math.round((p - was[i]) / was[i] * 1e4)) });
    x.line = (x.line || [0]).concat(x.pnl); x.step++; x.pos = x.pos.map(() => 0); x.size = x.pos.map(() => 2); x.stop = x.pos.map(() => 0); x.take = x.pos.map(() => 0); // every hour starts with no bet
    if (x.duo && x.duo.bot) { if (x.step < T.deskSlots) deskTips(s); return yes({}); } // only trying out
    if (x.duo && x.step === duoSlots(x) && x.duo.g && x.duo.g.croc) { x.croc = Math.round(deskSize(s) * .01 * x.duo.g.croc); x.pnl += x.croc; x.line[x.line.length - 1] = x.pnl; }
    if (x.step >= duoSlots(x)) shiftMarks(s, x);
    if (s.desk.trial) {
      const v = trialPnl(s) + x.last.reduce((a, b) => a + b, 0), size = deskSize(s);
      s.desk.trial.line.push(v);
      if (v >= size * T.trialGoal || v <= -size * T.trialDrop) return yes({ done: endShift(s) });
    }
    if (x.step >= duoSlots(x)) return yes({ done: endShift(s) });
    deskTips(s);
    return yes({});
  }
  /* The bank's own notes, for the page of the owner: the last shifts { d: day, r: rank, p: won or lost, g: pay, n: place }, and every change of rank { d, r: the new rank, up, idle: stayed away }.
     at = the real time, written by stillHere, because the rules never look at a clock. */
  const deskNote = (d, k, x, most) => { d[k] = (d[k] || []).concat(x).slice(-most); };
  const notesOk = l => l === undefined || (Array.isArray(l) && l.length <= 40 && l.every(x => x && Number.isInteger(x.d) && Number.isInteger(x.r) && x.r >= 0 && x.r < T.desk.length && ['p', 'g', 'n', 'at'].every(k => x[k] === undefined || x[k] === null || Number.isSafeInteger(x[k]))));
  // 1 against 1: the better result wins. Walking out before the end is a defeat
  function duoEnd(s, r, x, size, pay) {
    const d = s.desk, foe = x.duo.foe, full = x.step >= duoSlots(x), me = x.pnl / size, his = foe.line[foe.line.length - 1], won = full ? lead(me, his) : -1, was = d.rank, from = d.net || 0, shield = shieldsOf(s), raw = Math.round(me * 1e4) - Math.round(his * 1e4), diff = full ? raw : Math.min(raw, -DUOQUIT);
    if (won) { const c = AF.ladder(d.rank, from, shield, diff, topRank); d.rank = c.rank; d.net = c.net; d.sh = c.sh; if (c.move) { d.pot = 0; d.places = []; } if (c.move > 0) { r.skills = d.rank > (d.best || 0) ? TOOLS.filter(k => TOOLAT[k] === d.rank) : []; d.best = Math.max(d.best || 0, d.rank); r.promoted = s.did.rank = true; } if (c.move < 0) r.demoted = true; }
    { const c = s.today.call; if (c && c.st === 'bet') { c.st = won > 0 ? 'won' : 'lost'; r.call = won > 0 ? c.w : 0; if (r.call) { s.cash += r.call; note(s, 'desk', r.call); } } }
    d.warn = 0; delete d.lead; d.profit += Math.max(0, pay); d.recent = (d.recent || []).concat(x.pnl).slice(-5); r.rank = was; r.top = null; r.places = []; r.past = []; r.place = null;
    const size5 = v => Math.round(v / size * 1e5) / 1e5; r.rec = full && foe.bot !== undefined ? { r: x.duo.r, d: { seed: x.duo.seed, f: !!x.duo.f, tools: x.duo.tools, right: x.duo.right, line: x.line.map(size5), bets: (x.duel || []).map(h => h.pos[0]), q: (x.duel || []).map(h => h.n) } } : null; // for others to play against, see js/duels.js
    r.vs = { way: x.duo.way, foe, won, full, me, his, line: x.line.map(v => v / size), from, diff, net: d.net || 0, sh: shieldsOf(s), shield, croc: x.croc || 0, g: x.duo.g }; const w = s.big.duo || (s.big.duo = [0, 0]); if (won) w[won > 0 ? 0 : 1]++; vsNote(s, 'b', foe, full ? me : Math.min(me, his + diff / 1e4), his); { const bp = v => Math.round(v * 1e4), du = x.duel || [], n = du.length, of = (b, q) => du.map((_, i) => (b[i] || [0, 0, 0]).map((d, k) => d * (q && q[i] ? q[i][k] : 2))); if (n) s.big.log[0].d = { v: du.map(h => h.move), a: of(du.map(h => h.pos[0]), du.map(h => h.n)), b: of(foe.bets || [], foe.q), la: x.line.map(v => bp(v / size)), lb: foe.line.slice(0, n + 1).map(bp) }; if (n && !vsD(s.big.log[0].d)) delete s.big.log[0].d; }
    deskNote(d, 'shifts', { d: s.day, r: was, p: x.pnl, g: r.base + r.bonus, n: null, v: s.big.log && s.big.log[0] ? [s.big.log[0].o, s.big.log[0].m, s.big.log[0].h] : undefined }, 30); if (r.promoted || r.demoted) deskNote(d, 'moves', { d: s.day, r: d.rank, up: r.promoted }, 40);
  }
  function endShift(s) { // the bank closes every position at today's price
    const d = s.desk, x = d.shift, size = deskSize(s); d.seen = s.day; // you were at work today
    if (x.pnl >= size * .02) s.did.desk = true;
    if (x.pnl > 0) s.log.shift = true;
    if (d.trial) { // no pay during the test
      const v = trialPnl(s), state = v >= size * T.trialGoal ? 'pass' : v <= -size * T.trialDrop ? 'drop' : s.day >= d.trial.end ? 'late' : 'on';
      spend(s, 'work'); s.today.worked = true; d.shift = null;
      return { pnl: x.pnl, mates: x.mates || null, duel: x.duel || null, score: x.score || null, places: x.places || [], base: 0, bonus: 0, demoted: false, promoted: false, trial: state === 'on' ? { state, line: d.trial.line, size } : endTrial(s, state), missions: checkMissions(s) };
    }
    const again = !!x.duo && s.today.worked, pay = x.duo ? Math.round(x.pnl / size * bookSize(s) / T.bouts) : x.pnl, weak = tired(s), base = again ? 0 : workPay(s, dayWage(s, deskBase(s))), flat = deskFlat(s), rate = x.duo ? (flat + (bookSize(s) - flat) / T.bouts) / size * deskShare(s) : 0, bonus = x.duo ? x.pnl > 0 ? workPay(s, Math.round(x.pnl * rate)) : 0 : pay > 0 ? workPay(s, Math.round(pay * deskShare(s))) : 0; // one battle pays your part of the whole rank's money. Only the head trader's grown money is shared out over the battles of a day
    const r = { pnl: x.pnl, mates: x.mates || null, duel: x.duel || null, score: x.score || null, base, bonus, weak, rate, demoted: false, promoted: false, size };
    if (d.rank === topRank) d.pot = Math.max(0, Math.min(T.deskTop, (d.pot || 0) + pay)); // gone when you drop a rank
    s.cash += base + bonus; if (!again) spend(s, 'work'); s.today.worked = true; d.shift = null; if (x.duo) s.today.bouts = (Number.isInteger(s.today.bouts) ? s.today.bouts : 0) + 1;
    if (x.duo) { duoEnd(s, r, x, size, pay); r.missions = checkMissions(s); return r; }
    r.rank = d.rank; r.past = d.places || []; r.places = x.places || []; r.top = x.field ? deskTop(x.pnl, x.field, deskKeep(s), size) : null; if (r.top) { if (d.rank === topRank) r.top.pct = true; d.last = r.top; } // seen again before the next shift
    r.place = x.step >= T.deskSlots ? r.top.me.n : null; // only a full day can move you up
    d.profit += Math.max(0, x.pnl); if (r.place) d.places = r.past.concat(r.places[r.places.length - 1]).slice(-30);
    d.recent = (d.recent || []).concat(x.pnl).slice(-5);
    if (r.top && r.top.keep && r.top.me.n > r.top.keep.n) { // leaving early does not save you
      if (d.rank === topRank && (d.warn || 0) + 1 < T.warnMost) { d.warn = (d.warn || 0) + 1; r.warned = d.warn; } // the head trader is warned first
      else { if (d.rank === topRank) r.strikes = T.warnMost; d.rank--; d.pot = 0; d.places = []; d.warn = 0; delete d.clean; r.demoted = true; } // at once. The lowest rank has nowhere to fall, and nobody is fired
    } else if (d.rank === topRank && d.warn > 0 && r.place && x.pnl > 0 && r.place <= T.warnTop) { d.clean = (d.clean || 0) + 1; r.clean = d.clean; if (d.clean >= T.warnClean) { d.warn--; delete d.clean; r.cleared = true; } r.left = d.warn; }
    else if (r.place && x.pnl > 0 && r.place <= T.fieldTop[d.rank]) { d.rank++; d.pot = 0; d.warn = 0; delete d.clean; r.skills = d.rank > (d.best || 0) ? TOOLS.filter(k => TOOLAT[k] === d.rank) : []; d.best = Math.max(d.best || 0, d.rank); d.places = []; r.promoted = s.did.rank = true; }
    deskNote(d, 'shifts', { d: s.day, r: r.rank, p: x.pnl, g: base + bonus, n: r.place }, 14); if (r.promoted || r.demoted) deskNote(d, 'moves', { d: s.day, r: d.rank, up: r.promoted }, 40);
    r.missions = checkMissions(s);
    return r;
  }
  // The home you own is traded in at full price, after its loan is paid.
  const listPrice = id => C.homes.find(x => x.id === id).price * 100;
  // Or, once its loan is gone, keep it and rent it out (keep = true).
  const homeCost = (s, id, keep) => listPrice(id) - (keep ? 0 : homeValue(s) - (s.mort ? s.mort.loan : 0));
  // w: which part of all you owned a plan was on the day you locked it. It stays the same for its 7 days, so a good night never costs you your rating
  const lockPart = (s, cents) => Math.min(1, Math.round(cents / Math.max(1, worth(s)) * 1e6) / 1e6), lockShare = s => s.plans.reduce((n, x) => n + (x.w || 0), 0);
  const lockPts = s => { const pts = (list, n) => list.reduce((v, [need, add]) => n >= need ? add : v, 0); return Math.max(pts(T.creditLock, lockShare(s) + 2e-6), pts(T.lockWas, s.plans.reduce((n, x) => n + (x.w === undefined ? x.amount : 0), 0))); };
  const lockGap = (s, need) => Math.max(T.planMin, Math.ceil((need - lockShare(s)) * worth(s) / 100) * 100); // what is still missing for this step
  const creditScore = s => Math.min(100, s.credit + lockPts(s));
  const gradeOf = n => T.grades.find(x => n >= x[0]), grade = s => gradeOf(creditScore(s))[1];
  const saveCut = s => gradeOf(creditScore(s))[2], firstPart = s => gradeOf(creditScore(s))[3];
  const addCredit = (s, n, most = 100, why = 'event') => { const was = s.credit, from = creditScore(s); s.credit = n > 0 ? Math.max(was, Math.min(most, was + n)) : Math.max(0, was + n); creditNote(s, why, from); return s.credit - was; };
  /* Why the rating moved: s.cr = the last changes, { d: day, k: why, n: points, a: grade before, b: grade after, x: which event }. The same good habit twice in a row is one line. */
  const WHYS = ['event', 'tax', 'taxbad', 'ride', 'ridebad', 'loan', 'loanbad', 'law', 'lock', 'unlock', 'hall'], CR_MOST = 10;
  function creditNote(s, k, from) {
    const n = creditScore(s) - from; if (!n) return;
    const a = gradeOf(from)[1], b = grade(s), last = s.cr[s.cr.length - 1], ev = k === 'event' && s.today.event ? { x: C.events[s.today.event.id].id } : {};
    if (last && last.k === k && n > 0 && last.n > 0 && k !== 'event') s.cr[s.cr.length - 1] = { ...last, d: s.day, n: last.n + n, b }; else s.cr.push({ d: s.day, k, n, a, b, ...ev });
    if (s.cr.length > CR_MOST) s.cr.shift();
  }
  // Locking money lifts the rating, and it falls back when the money comes home
  const lockNote = (s, from) => creditNote(s, creditScore(s) > from ? 'lock' : 'unlock', from);
  // A save from before this list: the statement still knows when money was locked, so the last fall can be explained
  function creditPast(s) {
    const pts = n => T.lockWas.reduce((v, [need, add]) => n >= need ? add : v, 0), out = [], days = Object.fromEntries(C.plans.map(p => [p.id, p.days])), was = (Array.isArray(s.book) ? s.book : []).filter(b => b.k === 'plan' && b.x in days && b.n < 0);
    const at = d => was.reduce((n, b) => b.d <= d && d < b.d + days[b.x] ? n - b.n : n, 0); let p = pts(at(Math.max(1, s.day - 14)));
    for (let d = Math.max(2, s.day - 13); d <= s.day; d++) { const q = pts(at(d)); if (q !== p) { const [i, j] = [p, q].map(v => Math.min(100, s.credit + v)); if (i !== j) out.push({ d, k: q > p ? 'lock' : 'unlock', n: j - i, a: gradeOf(i)[1], b: gradeOf(j)[1] }); p = q; } }
    return p === pts(locked(s)) ? out.slice(-CR_MOST) : [];
  }
  const mortRate = (s, cut) => Math.max(0.001, T.mortRate - T.mortTongue * five(s.skills.tongue) - (s.job ? T.mortJob : 0) - (s.did.chair ? T.mortChair : 0)) * (1 - (cut === undefined ? saveCut(s) : cut)) * (1 - talkLoan(s));
  const paysOf = id => C.homes.find(x => x.id === id).pays;
  const dayPay = (loan, rate, id) => Math.ceil((rate ? loan * rate / 7 / (1 - Math.pow(1 + rate / 7, -paysOf(id))) : loan / paysOf(id)) / 100) * 100;
  // What the bank offers for a home when you put in "pay" cents: least = smallest down payment.
  function homeTerms(s, id, pay, keep) {
    const cost = homeCost(s, id, keep), own = listPrice(id) - cost, rate = mortRate(s);
    const least = Math.min(cost, Math.max(0, Math.ceil(listPrice(id) * C.homes.find(x => x.id === id).down * (s.job ? T.mortJobDown : 1) * firstPart(s) / 100) * 100 - own));
    const loan = Math.max(0, cost - (pay === undefined ? least : pay));
    return { cost, least, loan, rate, each: dayPay(loan, rate, id) };
  }
  function refinance(s) { // move the loan to today's cheaper interest, from the first payment again
    if (!playing(s) || !s.mort || s.mort.missed || mortRate(s) >= s.mort.rate) return no('Not now.');
    s.mort.rate = mortRate(s); s.mort.pay = dayPay(s.mort.loan, s.mort.rate, s.home);
    return yes({});
  }
  /* Away in real life. The page tells the time (ms), the rules never look at a clock. left = the last moment played.
     A clock that was turned back pays nothing until it has caught up. */
  const offFor = (s, now) => s.left ? Math.max(0, now - s.left) / 36e5 : 0;
  const stillHere = (s, now) => { const min = Math.floor(now / 6e4); for (const b of s.book) { if (b.m === 0) b.m = min; if (b.t) b.t.forEach((x, i) => { if (x === 0) b.t[i] = min; }); } for (const l of [s.desk.shifts, s.desk.moves, s.desk.tests, s.xch && s.xch.r, s.xch && s.xch.m]) for (const x of l || []) if (!x.at) x.at = now; if (!s.left || (now > s.left && offFor(s, now) < T.offMin)) s.left = now; }; // longer than that is paid first, by comeBack
  function comeBack(s, now) {
    const hours = offFor(s, now); if (!s.left) { s.left = now; return null; }
    if (!playing(s) || hours < T.offMin) return null;
    s.left = now;
    const paid = Math.min(hours, T.offHours), rich = worth(s) >= 1e8, cash = Math.floor(Math.max(0, worth(s)) * T.offRate * paid / T.offHours / 100) * 100; if (!cash) return null;
    s.cash += cash; note(s, 'gig', cash, undefined, String(Math.floor(hours * 60)));
    return { hours, cash, full: hours >= T.offHours, part: paid / T.offHours, rich, line: s.gigs++ };
  }
  function sellLet(s, id) {
    if (s.phase !== 'free' || !s.lets.includes(id)) return no('Not now.');
    s.lets = s.lets.filter(x => x !== id); s.cash += priceOf(id);
    return yes({ missions: checkMissions(s) });
  }
  /* Move into a home you rent out. The old one is sold at full price, after its loan, or (keep) gets a tenant itself.
     The penthouse is never rented out, so leaving it always means selling it. */
  const canStay = s => !!s.home && !s.mort && s.home !== 'peak';
  function moveHome(s, id, keep) {
    if (!playing(s) || s.phase !== 'free' || !s.home || !s.lets.includes(id)) return no('Not now.');
    if (keep && !canStay(s)) return no(s.mort ? 'Pay off your home first.' : 'Not now.');
    const old = s.home, back = keep ? 0 : homeValue(s) - (s.mort ? s.mort.loan : 0);
    s.lets = s.lets.filter(x => x !== id); if (keep) s.lets.push(old); else { s.cash += back; note(s, 'home', back, old); }
    s.home = id; s.mort = null; if (id === 'peak') s.rides.gone = true; rideIdle(s); // the car of the penthouse stays behind
    return yes({ back, old, missions: checkMissions(s) });
  }
  // A smaller home than your own, only to rent out. Paid at once, no loan. You stay where you live.
  const canLet = (s, id) => s.phase === 'free' && !!s.home && !s.lets.includes(id) && C.homes.some(x => x.id === id) && priceOf(id) < homeValue(s);
  function buyLet(s, id) {
    if (!playing(s) || !canLet(s, id)) return no('Not now.');
    if (s.debt > 0) return no('Clear the debt first.');
    if (s.cash < priceOf(id)) return no('Not enough cash.');
    s.cash -= priceOf(id); s.lets.push(id);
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
    s.cash -= pay; if (keep) s.lets.push(s.home); s.home = id; if (id === 'peak') s.rides.gone = true; // your part still counts as yours, so your worth stays the same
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
      s.cash -= due; note(s, 'loan', -due); m.loan += interest - due; m.missed = 0; if (s.day % 3 === 0) addCredit(s, 1, T.creditPays, 'loan');
      if (m.loan <= 0) s.mort = null;
    } else {
      m.loan += interest + Math.round(due * T.mortFee); m.missed++; addCredit(s, -T.creditMiss, 100, 'loanbad');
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

  const neat = n => { const p = 10 ** Math.max(0, Math.floor(Math.log10(n)) - 1); return Math.round(n / p) * p; }; // two figures, then zeros
  const skillCost = (s, k) => { const n = s.skills[k]; return n >= T.skillMax ? null : n < 5 ? C.skills[k].cost[n] * 100 : neat(T.skillFrom * T.skillUp ** (Math.min(n, T.skillEasy[0]) - 5) * T.skillEasy[1] ** Math.max(0, Math.min(n, T.skillLong[0]) - T.skillEasy[0]) * T.skillLong[1] ** Math.max(0, n - T.skillLong[0])); };
  // Levels after 16 used to cost much more. Whoever paid that gets the difference back once, as ability points: as many as the levels cost that this money would buy today. Levels that may have come from ability points are left out, the dearest first
  function payBack(s) {
    const l = []; for (const k in C.skills) for (let n = T.skillEasy[0] + 1; n < s.skills[k]; n++) l.push([neat(T.skillFrom * T.skillUp ** (n - 5)) - skillCost({ skills: { [k]: n } }, k), Math.ceil((n + 1) / T.tenant.step)]);
    let pts = s.ten ? Math.max(0, Object.keys(s.ten).reduce((n, k) => n + (k === 'pts' ? 0 : Math.floor((+(s.ten[k] || {}).n || 0) * T.tenant.liked / T.tenant.hearts)), 0) - (+s.ten.pts || 0)) : 0, sum = 0;
    for (const [cash, need] of l.sort((a, b) => b[0] - a[0])) if (pts >= need) pts -= need; else sum += cash;
    s.fair = sum; asPoints(s);
  }
  function asPoints(s) {
    let left = s.fair, got = 0; const v = { skills: { ...s.skills } }; s.fair = 0;
    while (left > 0) { const k = Object.keys(C.skills).filter(k => v.skills[k] < T.skillMax).sort((a, b) => v.skills[a] - v.skills[b])[0]; if (!k) break; const cost = skillCost(v, k), need = skillPts(v, k); got += left >= cost ? need : Math.ceil(need * left / cost); left -= cost; v.skills[k]++; }
    s.back = got; if (got) { if (!s.ten) s.ten = { pts: 0 }; s.ten.pts += got; }
  }
  function setEye(s, t) { if (!extra(s, 'instinct') || t && !COMPANIES.includes(t)) return no('Not now.'); s.eye = t || ''; return yes({}); }

  function upgrade(s, k) {
    if (!playing(s)) return no('This run is over.');
    if (s.big) return no('Not now.');
    if (!Object.prototype.hasOwnProperty.call(C.skills, k)) return no('Unknown ability.');
    const cost = skillCost(s, k);
    if (cost === null) return no('Already at the top.');
    if (s.cash < cost) return no('Not enough cash.');
    s.cash -= cost; s.skills[k]++;
    return yes({});
  }

  /* Visiting your tenants: one talk a day each, hearts, and ability points that raise any ability for free. s.ten = { pts, walkup: { h, n, d }, sea: { h, n, d } } */
  const tenOf = (s, id) => (s.ten && s.ten[id]) || { h: 0, n: 0, d: 0 }, tenPts = s => s.ten ? s.ten.pts : 0;
  const tenNew = (s, id) => playing(s) && s.phase === 'free' && s.lets.includes(id) && tenOf(s, id).d !== s.day;
  function tenSay(s, id, liked) {
    if (!tenNew(s, id)) return no('Not now.');
    if (!s.ten) s.ten = { pts: 0 }; const x = s.ten[id] = { ...tenOf(s, id) }, got = (liked ? T.tenant.liked : 1) * (s.skills.tongue >= 35 ? 2 : 1); x.h += got; x.n++; x.d = s.day; const point = x.h >= T.tenant.hearts; if (point) { x.h -= T.tenant.hearts; s.ten.pts++; }
    return yes({ got, point, h: x.h, pts: s.ten.pts });
  }
  const skillPts = (s, k) => s.skills[k] >= T.skillMax ? null : Math.ceil((s.skills[k] + 1) / T.tenant.step);
  function upFree(s, k) {
    if (!playing(s)) return no('This run is over.'); if (!Object.prototype.hasOwnProperty.call(C.skills, k)) return no('Unknown ability.');
    const n = skillPts(s, k); if (n === null) return no('Already at the top.'); if (tenPts(s) < n) return no('Not now.'); s.ten.pts -= n; s.skills[k]++; if (!s.ten.pts) delete s.back; return yes({ n });
  }
  const tenOk = x => { const n = v => Number.isSafeInteger(v) && v >= 0; return x && typeof x === 'object' && n(x.pts) && Object.keys(x).every(k => k === 'pts' || (['walkup', 'sea'].includes(k) && x[k] && n(x[k].h) && x[k].h < T.tenant.hearts && n(x[k].n) && n(x[k].d))); };

  // What Market Instinct shows. null = nothing.
  function instinct(s, t) {
    if (!COMPANIES.includes(t) || s.today.blind) return null;
    const lv = s.today.odds || aideOn(s) ? 5 : five(level(s, 'instinct'));
    if (!lv) return null;
    const sure = s.today.inside; if (sure && sure.t === t && sure.read) return sure.up ? 100 : 0;
    if (s.today.sense && s.today.sense.t === t) return s.today.sense.up ? 100 : 0;
    if (s.big) return s.big.tip && s.big.tip.t === t ? Math.round(100 * s.today.p[t]) : null; // the new version: a headline has no number, you judge it yourself. Only the gear gives a chance
    if (seen(s, t)) return s.today.ball.up ? 100 : 0;
    const wire = !!s.today.wire && s.today.wire.t === t && (s.today.wire.read || (aideOn(s) && canLogin(s))), eye = !!s.today.eye && s.today.eye.t === t, told = known(s, t) || wire || eye;
    const base = aideOn(s) || told || !s.today.q ? s.today.p[t] : s.today.q[t]; // news and inside tips are bigger than any chart
    if (wire || eye) return Math.round(100 * clamp(base, 0.05, 0.95)); // the report has its number on it, so yours is the same one
    const v = clamp(base + s.today.z[t] * T.instinctNoise[lv], 0.05, 0.95);
    return Math.round(100 * (told && base > .52 ? Math.max(v, .52) : told && base < .48 ? Math.min(v, .48) : v)); // and it never turns the news round
  }

  /* Analysts, for players without any Market Instinct. Off by about 30%, so hardly better than a coin, and they have not read
     today's news. Their own dice, so they never change a price. 2 = strong buy, 1 = buy, 0 = hold, -1 = sell. */
  function analyst(s, t) {
    if (!COMPANIES.includes(t) || s.today.blind || instinct(s, t) !== null) return null;
    const i = COMPANIES.indexOf(t), a = Math.max(1e-6, die(s.day, i, 71, s.today.z[t] * 1e6 | 0)), g = Math.sqrt(-2 * Math.log(a)) * Math.cos(2 * Math.PI * die(s.day, i, 72, s.today.z[t] * 1e6 | 0));
    const v = (s.today.q ? s.today.q[t] : 0.5) + g * T.analystNoise;
    return { v: v > 0.75 ? 2 : v > 0.55 ? 1 : v > 0.4 ? 0 : -1, why: Math.floor(die(s.day, i, 73) * 10) };
  }

  /* ---------- THR ---------- */
  function thrNext(s, viewers) { // the account's usual number after a post: more than usual is always up, fewer always down
    const was = s.thr.usual, n = Math.round(was * Math.pow(viewers / was, T.thrPull));
    return Math.max(1, viewers !== was && n === was ? was + Math.sign(viewers - was) : n);
  }
  function guess(s, dir) {
    if (!playing(s) || (dir !== 'up' && dir !== 'down')) return no('Not now.');
    s.thr.guess = dir;
    return yes({ missions: checkMissions(s) });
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
    work: s => s.brd > 0, first: s => s.did.first, p100: s => s.stats.trading >= 10000, rent: s => s.did.rent,
    hold: s => s.did.hold, three: s => s.did.three, predict: s => s.did.predict, clue: s => s.did.clue,
    streak: s => s.did.streak, short: s => s.did.short, debt: s => s.debt === 0,
    plan: s => s.did.plan || s.plans.length > 0, pass: s => s.job || s.desk.rank > 0 || s.did.pass, w5: s => worth(s) >= 500000, desk: s => s.did.desk, lab: s => s.did.lab, run5: s => s.did.run5,
    key: s => !!s.home, chair: s => s.did.chair, rank: s => s.desk.rank > 0 || s.did.rank, w50: s => worth(s) >= 5000000, free: s => !!s.home && !s.mort, peak: s => s.home === 'peak',
    meal: s => s.tally.order > 0, ride: s => s.rides.own.length > 0, idx: s => s.did.idxwin, box: s => s.did.box || s.lab.length > 0, pal: s => s.pals.length > 0, let: s => s.lets.length > 0, eye: s => s.sleuth > 0,
    fund: s => !!s.fund, aaa: s => grade(s) === 'AAA', top1: s => !!s.ach.first, ten: s => s.stats.guessesRight >= 10, ball: s => s.gear.ball > 0, cars: s => s.rides.own.length >= 3, night: s => s.stats.best >= 1e8,
    co1: s => !!s.co || s.coRest > 0, hag: s => s.did.haggle, gain: s => s.did.cogain, lets2: s => s.lets.length >= 2, ach: s => Object.keys(s.ach).length >= 20, w500: s => worth(s) >= 5e10
  };
  /* 1 = the debt, 2 to 7 = your post at the bank, 8 = your own listed company, 9 = no chapter any more: the badge of your share price. Never goes back.
     CHAPRANK: the rank that ends each of them. */
  const CHAPRANK = { 2: 1, 3: 2, 4: 3, 5: 4, 6: 5, 7: 6 };
  function chapter(s) {
    if (s.phase !== 'free') return 1;
    if (s.did.listed) return 9; // a listed company is the top, whatever the bank says
    const best = s.desk.best || 0;
    return [2, 3, 4, 5, 6, 7].find(k => best < CHAPRANK[k]) || 8;
  }
  const homesOwned = s => (s.home ? 1 : 0) + s.lets.length;
  const allDone = s => chapter(s) === 9;
  function milestones(s) { // kept for good, so a chapter that is done stays done
    if (s.phase !== 'free') return;
    if (s.co && s.co.st === 'live') s.did.listed = true;
    if (homesOwned(s) === C.homes.length) s.did.estate = true;
    if (worth(s) >= T.richGoal) s.did.billion = true;
  }
  const GONE = ['predict', 'clue', 'ten', 'guess'], grown = s => s.phase === 'free' && (s.done.includes('pass') || C.starter.every(id => s.done.includes(id))), // grown: no beginner any more, the list of missions is gone
    missionList = s => grown(s) ? [] : C.starter.map(id => C.missions.find(m => m.id === id) || C.missions2.find(m => m.id === id)); // GONE: they needed THR
  const openMissions = s => missionList(s).filter(m => !s.done.includes(m.id));
  const LATER = ['meal', 'plan', 'w5', 'pass'], missionWaits = (s, m) => s.phase !== 'free' && LATER.includes(m.id); // these four count after the debt
  const missionPay = (s, m) => m.ch ? Math.max(dailyCash(s, m.reward), Math.floor(made(s) / 100 * T.lateReward / 1000) * 1000) : m.reward; // whole dollars. For the very rich half a percent of what they built

  // Pays every active mission that is complete. The last one, the debt, is always watched.
  /* The bank statement. Every change of cash is written down; note() is for the ones inside a bigger step. */
  const KINDS = ['food', 'fund', 'trade', 'plan', 'back', 'let', 'rent', 'power', 'fee', 'tax', 'loan', 'home', 'ride', 'wear', 'face', 'club', 'cafe', 'desk', 'test', 'debt', 'skill', 'mission', 'event', 'gig', 'tip', 'lab', 'co', 'peer', 'lot', 'other'];
  let noted = 0;
  // One record for every week, from day 1 on: the cash it began with, and what each kind of thing brought in or took, bought and sold added together.
  const weekOf = d => Math.floor((d - 1) / T.weekDays);
  // A game from before the weeks were kept: work out what the old records still tell, and nothing more.
  function oldWeeks(s) {
    const first = s.book.length ? Math.min(s.day, s.book[0].d + (s.book.length >= 150 ? 1 : 0)) : s.day, list = []; let cash = s.cash;
    for (let m = weekOf(s.day); m >= weekOf(first); m--) { const k = {}; for (const b of s.book) if (b.d >= first && weekOf(b.d) === m) { k[b.k] = (k[b.k] || 0) + b.n; cash -= b.n; } list.unshift({ m, from: Math.max(first, m * T.weekDays + 1), open: cash, k }); }
    return list;
  }
  const goodWeeks = s => Array.isArray(s.weeks) && s.weeks.length > 0 && s.weeks.every((x, i) => x && Number.isSafeInteger(x.m) && Number.isSafeInteger(x.from) && Number.isSafeInteger(x.open) && (x.w === undefined || Number.isSafeInteger(x.w)) && (x.v === undefined || (x.v && typeof x.v === 'object' && Object.values(x.v).every(Number.isSafeInteger))) && weekOf(x.from) === x.m && (!i || x.m === s.weeks[i - 1].m + 1) && x.k && typeof x.k === 'object' && Object.keys(x.k).every(k => KINDS.includes(k) && Number.isSafeInteger(x.k[k]))) && s.weeks[s.weeks.length - 1].m === weekOf(s.day);
  // How much every investment has made until now, still held or already sold. Two of these taken from each other: what it made in between
  const PARTS = [...TICKERS, 'IDX', 'fund', 'plan', 'peer', 'opt', 'dt', 'co'];
  function marks(s) {
    const x = plOf(s), k = (...l) => s.weeks.reduce((n, w) => n + l.reduce((a, z) => a + (w.k[z] || 0), 0), 0), v = { d: s.day };
    for (const t of TICKERS) v[t] = (x[t] || 0) + (s.pos[t] ? posValue(s, t) - s.pos[t].cost : 0);
    v.IDX = (x.IDX || 0) + (s.idx ? idxValue(s) - s.idx.stake : 0); v.fund = k('fund') + fundValue(s); v.plan = k('plan', 'back') + locked(s); v.peer = k('peer') - flow(s, 'opt') - flow(s, 'dt') + mkValue(s) + peerValue(s); v.opt = optMade(s); v.dt = dtMade(s); v.co = coValue(s);
    v.home = k('home', 'loan') + homeValue(s) + letsValue(s) - (s.mort ? s.mort.loan : 0); v.ride = k('ride') - rideOwe(s); v.let = k('let') + s.box; for (const q of C.plans) v[q.id] = x[q.id] || 0; v.n = 2; // n: 2 = homes, cars, rent and each bank plan are in it
    for (const z in v) if (!v[z]) delete v[z]; // nothing to write down
    return v;
  }
  /* One week's paper: income, spending, and what the investments did. Together they are exactly how much richer or poorer the week made you.
     The last one is what is left over: shares, funds, deposits and homes that moved, less what was still owed on them. */
  function statement(s, m) {
    const i = s.weeks.findIndex(x => x.m === m), x = s.weeks[i], at = d => { const v = s.track.w[d - s.track.from]; return v === undefined ? null : v; }, from = x ? x.from : m * T.weekDays + 1;
    const own = (z, d) => z && z.w !== undefined ? z.w : at(d), a = own(x, from), b = m === weekOf(s.day) ? made(s) : own(s.weeks[i < 0 ? s.weeks.findIndex(z => z.m === m + 1) : i + 1], (m + 1) * T.weekDays + 1), total = a === null || b === null ? null : b - a, out = { m, from, last: Math.min(s.day, (m + 1) * T.weekDays), total };
    if (!x) return out;
    const close = s.weeks[i + 1] ? s.weeks[i + 1].open : s.cash, k = { ...x.k }, gap = close - x.open - Object.values(k).reduce((p, n) => p + n, 0); if (gap) k.other = (k.other || 0) + gap;
    const all = Object.keys(k).filter(z => k[z] && !T.putAside.includes(z)).map(z => ({ k: z, n: k[z] })).sort((p, q) => Math.abs(q.n) - Math.abs(p.n)), sum = l => l.reduce((p, z) => p + z.n, 0);
    const got = all.filter(z => z.n > 0), spent = all.filter(z => z.n < 0);
    const inv = total === null ? null : total - sum(all), end = s.weeks[i + 1] ? s.weeks[i + 1].v : marks(s), parts = x.v && end ? PARTS.map(z => ({ k: z, n: (end[z] || 0) - (x.v[z] || 0) })) : null;
    return { ...out, open: x.open, close, got, spent, parts: parts && parts.filter(z => z.n).sort((p, q) => q.n - p.n), since: x.v ? x.v.d : 0, rest: parts && inv !== null ? inv - sum(parts) : 0, sums: { got: sum(got), spent: sum(spent), inv } };
  }
  /* Where the money came from, from the first week that was kept until now: what every kind brought in, plus what is still in it. Here the debt counts as money gone, so all parts together are exactly how much richer the player became. */
  /* The rules change what pays, so old numbers say little about today. RULES: the versions that changed how much somebody can earn.
     s.did.vs = { version: every sum of sources() at the moment this player first opened it }. Between two of them lies what one version paid. Add the new number to RULES with every such change. */
  const RULES = [248], sumsNow = s => Object.fromEntries(sources(s).list.map(x => [x.k, x.n]));
  function ruleMark(s) { // when a save is opened
    const was = s.did.vs, vs = {}; for (const v of RULES) if (was && typeof was === 'object' && was[v] && typeof was[v] === 'object' && Object.keys(was[v]).length < 60 && Object.values(was[v]).every(Number.isSafeInteger)) vs[v] = was[v];
    const now = RULES[RULES.length - 1]; if (!vs[now]) vs[now] = sumsNow(s); s.did.vs = vs;
  }
  function ruleSources(s, v) { // v: a version, or 0 for all the time before the first one
    const vs = s.did.vs || {}, i = RULES.indexOf(v), from = v ? vs[v] : {}, next = RULES.slice(i + 1).find(q => vs[q]), to = next ? vs[next] : v ? sumsNow(s) : null; if (!from || !to) return [];
    return [...new Set([...Object.keys(from), ...Object.keys(to)])].map(k => ({ k, n: (to[k] || 0) - (from[k] || 0) })).filter(x => x.n);
  }
  // The same for one week: what every kind made between its first and its last moment
  function weekSources(s, m) {
    const p = statement(s, m), i = s.weeks.findIndex(w => w.m === m), w = s.weeks[i]; if (!w) return null;
    const k = z => w.k[z] || 0, a = w.v, z = a && (s.weeks[i + 1] ? s.weeks[i + 1].v : marks(s)), d = q => a && z ? (z[q] || 0) - (a[q] || 0) : 0, plans = C.plans.map(q => [q.id, d(q.id)]), list = [...[...TICKERS, 'IDX', 'fund', 'peer', 'opt', 'dt'].map(q => [q, d(q)]), ...plans, ['plan', d('plan') - plans.reduce((n, q) => n + q[1], 0)], ['co', k('co') + d('co')],
      ...['desk', 'mission', 'event', 'gig', 'cafe', 'food', 'rent', 'power', 'fee', 'tax', 'wear', 'face', 'club', 'tip', 'skill', 'test', 'lab', 'debt'].map(q => [q, k(q)]), ...(z ? [['home', d('home')], ['ride', d('ride')], ['let', d('let')]] : [['home', k('loan')], ['ride', k('ride')], ['let', k('let')]])].map(([k, n]) => ({ k, n })).filter(q => q.n);
    const sum = list.reduce((n, q) => n + q.n, 0), total = p.total === null ? sum : p.total + k('debt'), late = !a || a.d > p.from; if (total !== sum) list.push({ k: late ? 'old' : 'other', n: total - sum }); // days before each investment was kept apart
    return { from: p.from, last: p.last, start: 0, total, list, since: a ? a.d : s.day + 1, week: true };
  }
  function sources(s, m) {
    if (m !== undefined) return weekSources(s, m);
    const k = {}; for (const w of s.weeks) for (const z in w.k) k[z] = (k[z] || 0) + w.k[z]; const of = (...l) => l.reduce((n, z) => n + (k[z] || 0), 0), first = s.weeks[0], start = first.w !== undefined ? first.w : first.open;
    const v = marks(s), pl = [...TICKERS, 'IDX'].map(t => [t, v[t] || 0]), all = of('trade') + TICKERS.reduce((n, t) => n + posValue(s, t), 0) + idxValue(s);
    const list = [...pl, ['old', all - pl.reduce((n, z) => n + z[1], 0)], ['desk', of('desk')], ['co', of('co') + coValue(s)], ['peer', of('peer') - flow(s, 'opt') - flow(s, 'dt') + mkValue(s) + peerValue(s)], ['opt', optMade(s)], ['dt', dtMade(s)], ['fund', v.fund || 0], ...C.plans.map(q => [q.id, plOf(s)[q.id] || 0]), ['plan', (v.plan || 0) - C.plans.reduce((n, q) => n + (plOf(s)[q.id] || 0), 0)], ...['mission', 'event', 'gig', 'cafe', 'food', 'rent', 'power', 'fee', 'tax', 'wear', 'face', 'club', 'tip', 'skill', 'test', 'lab', 'debt'].map(z => [z, of(z)]), ['let', of('let') + s.box], ['ride', of('ride') - rideOwe(s)], ['home', first.from > 1 ? 0 : of('home', 'loan') + homeValue(s) + letsValue(s) - (s.mort ? s.mort.loan : 0)]].map(([z, n]) => ({ k: z, n })).filter(z => z.n);
    const total = made(s) - start + of('debt'), rest = total - list.reduce((n, x) => n + x.n, 0); if (rest) list.push({ k: 'other', n: rest }); return { from: first.from, start, total, list, since: plOf(s).d };
  }
  function note(s, k, n, x, y) { // y: which one, as an id. Only the statement reads it
    if (!n) return;
    noted += n;
    { const k0 = s.weeks[s.weeks.length - 1].k; k0[k] = (k0[k] || 0) + n; } // the week's own sum, kept for good
    const last = s.book.find(b => b.d === s.day && b.k === k && !b.x && !x && (b.y || '') === (y || ''));
    if (last && ['trade', 'mission', 'other', 'desk', 'food'].includes(k)) { last.n += n; last.m = 0; } else s.book.push(Object.assign({ d: s.day, k, n, m: 0 }, x && { x }, y && { y })); // m = the minute in real life, 0 until the page writes it (stillHere)
    while (s.book.length > 400) s.book.shift(); // the save must stay under 60,000 letters. The weeks keep their own sums
  }
  /* The single deals behind the money of one day: [what, how, how many, cash, profit]. Only a record.
     b = bought, s = sold, x = short, c = short closed, f = short closed itself, i = index bet, e = index closed, z = index closed itself, n = moved overnight while you held it */
  function dealt(s, t, how, q, n, won) {
    let b = s.book.find(x => x.d === s.day && x.k === 'trade' && !x.x);
    if (!b) { b = { d: s.day, k: 'trade', n: 0, m: 0 }; s.book.push(b); for (const x of s.book) if (x.a && x.d < s.day - DEAL_DAYS) { delete x.a; delete x.o; delete x.t; } }
    const a = b.a || (b.a = []), old = 'bsxc'.includes(how) && a.find(x => x[0] === t && x[1] === how);
    const at = b.t || (b.t = a.map(() => -1)), i = old ? a.indexOf(old) : a.length; // the minute of each deal
    if (old) { old[2] += q; old[3] += n; old[4] += won; } else if (a.length < 24) a.push([t, how, q, n, won]); if (i < a.length) at[i] = 0;
  }
  const DEAL_DAYS = 28, friendDeal = (s, name, how, n, won) => { const b = s.book[s.book.length - 1]; if (b && b.k === 'peer') b.a = [[String(name || '?').slice(0, 24), how, 0, n, won]]; };
  // Wraps an action: whatever it did to the cash, and nobody noted yet, goes on the statement.
  const booked = (k, f, which) => (s, ...a) => {
    const y = which ? which(s, ...a) : undefined, cash = s.cash; noted = 0;
    const r = f(s, ...a);
    if (r.ok) note(s, k, s.cash - cash - noted, k === 'plan' || k === 'home' ? a[0] : undefined, y);
    return r;
  };
  function checkMissions(s) {
    if (!playing(s)) return [];
    milestones(s);
    const goal = s.daily.find(d => d.id === 'repay');
    const paid = payDaily(s, { ...s.log.did, ...Object.fromEntries(Object.keys(s.today.did || {}).map(k => ['use-' + k, true])), work: s.today.worked && s.today.tired, clue: s.thr.post.found, shift: !!s.log.shift, guess: !!s.thr.guess, news: !!s.log.news, buy: s.log.bought, gain: s.log.gain, repay: !!goal && s.log.repaid >= goal.target * 100 });
    for (let again = true; again;) {
      again = false;
      for (const m of openMissions(s)) {
        if (m.id !== 'debt' && !missionWaits(s, m) && isDone[m.id](s)) {
          const pay = missionPay(s, m); s.done.push(m.id); s.cash += pay * 100; note(s, 'mission', pay * 100, undefined, m.id); paid.push({ ...m, reward: pay }); again = true;
        }
      }
    }
    if (s.debt === 0 && !s.done.includes('debt')) {
      const m = C.missions.find(x => x.id === 'debt');
      s.done.push('debt'); s.cash += m.reward * 100; note(s, 'mission', m.reward * 100, undefined, m.id); paid.push(m);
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
  // Nobody keeps a high rank by staying at home. Days off are counted from the last shift, or from the first night with this rule.
  function idleNight(s) {
    const d = s.desk; if (!s.job || d.trial || !d.rank || s.day <= (s.ban || 0)) { d.seen = s.day; return null; }
    if (d.seen === undefined || s.today.fund) d.seen = s.day; // a deputy keeps your desk while you run your fund
    if (s.day - d.seen < T.deskRest) return null;
    if (!s.big && d.rank === topRank && (d.warn || 0) + 1 < T.warnMost) { d.warn = (d.warn || 0) + 1; d.seen = s.day; return { warned: d.warn }; }
    const strikes = d.rank === topRank ? T.warnMost : 0, size = deskSize(s); d.rank--; if (s.big) { d.net = Math.round(AF.GOALS[d.rank] / 2); d.sh = AF.SHIELDS; } d.pot = 0; d.places = []; d.warn = 0; delete d.clean; d.seen = s.day; deskNote(d, 'moves', { d: s.day, r: d.rank, up: false, idle: true }, 40); return { rank: d.rank, size, strikes };
  }
  // Days left to show up at the bank before you drop a rank, today included. 0 = nothing to say: you were there yesterday or today
  const workLeft = s => { const away = s.today.fund ? 0 : s.phase === 'free' && !!s.job && !s.desk.trial && !s.desk.shift && s.desk.rank > 0 && s.desk.seen !== undefined ? s.day - s.desk.seen : 0; return away < 2 ? 0 : Math.max(1, T.deskRest + 1 - away); };
  const mustWork = s => workLeft(s) === 1; // the last day to go
  function nextDay(s) {
    const weary = tired(s), start = made(s), coWas = coValue(s), cashEve = s.cash; // to see what the night did that nobody wrote down
    if (!playing(s)) return no('This run is over.');
    if (s.today.event && !s.today.event.done) return no('Answer the Night Owl first.');

    const r = { day: s.day, moves: [], thr: null, closed: [], pnl: 0, rent: null, interest: 0, daily: [], later: [], plans: [], shift: null, trial: null, mort: null, missions: [], over: false,
      early: s.daily.filter(d => d.done).map(d => ({ id: d.id, reward: d.reward, target: d.target, g: d.g || 0 })) }; // daily missions already paid during the day
    s.eve = start; s.evp = snap(s); // tomorrow's total and its parts are compared to this: everything the night brings counts, also the pay of a shift you left
    if (s.box) { s.cash += s.box; note(s, 'let', s.box); s.box = 0; } // rent that still waited in a save from before it came by itself
    tally(s, 'dark', s.phase === 'free' && !s.power.on); tally(s, 'lazy', s.phase === 'free' && !s.log.trades && !s.today.worked && !s.desk.shift);
    const wasGrade = grade(s), wasList = new Set(s.cr);
    r.auto = routine(s); // before the night, so the work of today still felt how hungry you were
    if (s.desk.shift) { r.shift = endShift(s); for (const m of r.shift.missions) if (m.daily && m.id !== 'all') r.early.push({ id: m.id, reward: m.reward, target: m.target, g: m.g || 0 }); } // walked out in the middle: the bank closes it for you
    r.idle = idleNight(s);
    const before = {}, old = Object.assign({}, s.price), idxOld = idxNow(s);
    let losing = false;
    const calm = s.log.trades === 0, safe = s.cash >= rentNow(s), owned = TICKERS.filter(t => s.pos[t] && s.pos[t].qty > 0).length;
    for (const t of TICKERS) {
      before[t] = posValue(s, t);
      if (s.pos[t] && before[t] < s.pos[t].cost) losing = true;
    }

    r.margin = 0; for (const t of TICKERS) { const p = s.pos[t]; if (p && p.loan) { const n = Math.ceil(p.loan * marginRate(s) / 7); p.loan += n; r.margin += n; } } // the bank's money costs something every night, added to what you owe
    const shorts = TICKERS.filter(t => s.pos[t] && s.pos[t].qty < 0), idxWas = idxValue(s);
    if (s.idx && idxWas < s.idx.stake) losing = true;

    tradeNight(s); if (s.big) bigNight(s, old);

    // THR only moves when the countdown ends.
    s.thr.count--;
    if (s.thr.count <= 0) {
      const post = s.thr.post, was = s.thr.usual;
      s.thr.viewers = post.viewers;
      s.thr.usual = thrNext(s, post.viewers);
      s.price.THR = thrPrice(s.thr.usual);
      const dir = s.price.THR > old.THR ? 'up' : s.price.THR < old.THR ? 'down' : 'flat';
      const many = post.viewers / was, fans = s.thr.fans || 1, viral = many >= T.thrViral; s.thr.fans = Math.round(1e4 * clamp(Math.pow(fans, T.thrFade) * (viral ? Math.pow(many, T.thrFans) : 1), 1, T.thrFansMax)) / 1e4;
      if (rnd(s) < T.thrTurn) s.thr.air = -(s.thr.air || 1);
      { const now = s.thr.grow || 1; s.thr.grow = Math.round(1e4 * clamp(now * (viral ? T.thrStep : 1) * Math.exp((s.thr.air || 1) * T.thrAir + T.thrShake * gauss(s) - T.thrPullHome * Math.log(now / T.thrHome)), 1, T.thrGrowMax)) / 1e4; }
      let right = null;
      if (s.thr.guess) {
        right = s.thr.guess === dir;
        s.stats.guesses++;
        if (right) { s.stats.guessesRight++; s.did.predict = true; }
      }
      if (thrOpen(s)) r.thr = { lines: post.lines, custom: post.custom, viewers: post.viewers, was, usual: s.thr.usual, viral, luck: post.luck || null, guess: s.thr.guess, right };
      nextPost(s);
    }

    if (s.hist.BRD.length >= 60) s.base *= market(s)[1]; // the oldest day is about to drop off
    s.five = Math.min(99, (s.five || 0) + 1); // tonight counts all five companies
    for (const t of TICKERS) {
      s.hist[t].push(s.price[t]);
      if (s.hist[t].length > 60) s.hist[t].shift();
      const p = s.pos[t], after = posValue(s, t), pnl = after - before[t];
      r.pnl += pnl;
      r.moves.push({ t, from: old[t], to: s.price[t], qty: p ? p.qty : 0, pnl });
      const called = p && p.loan && after < T.margin.call * p.qty * s.price[t], shut = called || p && p.qty < 0 && after <= p.cost * T.shortStop; if (p && pnl && !shut) dealt(s, t, 'n', p.qty, 0, pnl);
      if (shut) {
        plNote(s, t, after - p.cost); dealt(s, t, called ? 'k' : 'f', Math.abs(p.qty), after, after - p.cost); if (called) mark(s, 'called'); if (called) (r.called = r.called || []).push({ t, back: after, lost: after - p.cost }); s.cash += after; note(s, 'trade', after); // never below zero, so a short can only lose the money behind it
        delete s.pos[t];
        if (!called) { r.closed.push(t); mark(s, 'blown'); }
      }
      const pays = T.payout[t] && s.day % T.payEvery === 0 && s.pos[t] && s.pos[t].qty > 0 ? Math.floor(s.pos[t].qty * s.price[t] * payRate(s.pos[t], t)) : 0; if (pays > 0) { mark(s, 'pays'); s.pos[t].wk = Math.min(T.paySteps, (s.pos[t].wk || 0) + 1); s.cash += pays; note(s, 'trade', pays); plNote(s, t, pays); dealt(s, t, 'd', s.pos[t].qty, pays, pays); (r.payout = r.payout || []).push({ t, n: pays }); }
    }

    if (s.idx) {
      const x = s.idx, bar = s.k.IDX[s.k.IDX.length - 1], line = idxLine(x), hit = !!x.v && !!bar && (x.dir > 0 ? bar[2] / 100 <= line : bar[1] / 100 >= line), now = hit ? 0 : idxValue(s);
      r.idx = { dir: x.dir, lev: x.lev, pnl: now - idxWas, out: hit || now <= x.stake * T.idxStop }; if (hit) Object.assign(r.idx, { line, lost: x.stake }); r.pnl += r.idx.pnl;
      if (!r.idx.out && r.idx.pnl) dealt(s, 'IDX', 'n', x.dir * x.lev, 0, r.idx.pnl);
      if (r.idx.out) { plNote(s, 'IDX', now - s.idx.stake); dealt(s, 'IDX', 'z', x.dir * x.lev, now, now - x.stake); s.cash += now; note(s, 'trade', now); s.idx = null; }
    }
    r.fund = fundNight(s, old, idxOld, weary);
    const st = s.stats;
    st.trading += r.pnl;
    if (r.pnl > st.best) { st.best = r.pnl; st.bestDay = s.day; }
    if (r.pnl < st.worst) { st.worst = r.pnl; st.worstDay = s.day; }
    st.streak = r.pnl > 0 ? st.streak + 1 : 0;
    if (st.streak >= 3) s.did.streak = true;
    if (st.streak >= 5) s.did.run5 = true;
    if (losing) s.did.hold = true;
    if (r.idx && r.idx.pnl > 0 && r.idx.out === false && s.idx && idxValue(s) > s.idx.stake) s.did.idxwin = true;

    r.turn = newsroom(s);
    r.daily = payDaily(s, {
      predict: !!r.thr && r.thr.right === true, profit: r.pnl > 0, three: owned >= 3, safe, calm,
      ...Object.fromEntries(COMPANIES.map(t => [t.toLowerCase(), r.moves.some(m => m.t === t && m.pnl > 0)])), two: r.moves.filter(m => m.pnl > 0).length >= 2,
      ...s.log.did, full: s.food >= 80, spirit: s.body.m >= 80, meal: !!s.log.ate, body: HABITS.some(x => (s.today.did || {})[x] > 0), bet: !!r.idx && r.idx.pnl > 0, short: r.moves.some(m => before[m.t] && shorts.includes(m.t) && m.pnl > 0)
    }, weary); if (weary) r.weary = true;

    if (s.desk.trial && s.day >= s.desk.trial.end) r.trial = endTrial(s, 'late'); // the week ran out without a last shift
    if (s.phase === 'free') { const was = hunger(s); s.food = Math.max(0, s.food - foodNight(s) - (s.today.worked ? 5 : 0)); if (hunger(s) > was) r.hungry = hunger(s); for (const k of ['e', 'm']) s.body[k] = Math.min(100, s.body[k] + (was ? sleepUp(s, k) - T.sleepBack + T.sleepHungry : sleepUp(s, k))); }
    s.day++;
    if (weekOf(s.day) > s.weeks[s.weeks.length - 1].m) { const rest = s.cash - cashEve - noted; if (rest) note(s, 'event', rest); } // it belongs to the week that ends
    if (weekOf(s.day) > s.weeks[s.weeks.length - 1].m) s.weeks.push({ m: weekOf(s.day), from: s.day, open: s.cash, w: made(s), v: marks(s), k: {} }); // w: all you own at the same moment, so tonight's rent counts in the new week on both sides

    s.pending = s.pending.filter(x => {
      if (x.day > s.day) return true;
      s.cash += x.cash; note(s, 'event', x.cash, undefined, x.id);
      r.later.push({ text: x.text, cash: x.cash });
      return false;
    });

    r.plans = endPlans(s);
    r.lets = s.lets.map(id => ({ id, cash: fixed(s, letPay(s, id), weary) })); for (const x of r.lets) { s.cash += x.cash; note(s, 'let', x.cash, x.id); } if (r.lets.length) s.rentUp = Math.min(T.letMost, s.rentUp + 1); // comes by itself, 5% more every day up to double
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

    r.power = powerNight(s);
    r.ride = rideNight(s);
    r.co = coNight(s);
    r.tax = taxNight(s);
    if (s.big) { // what the gear brought in this day and night
      for (const d of s.daily) if (d.done && d.g > 0) buff(s, 'daily', d.reward * 100 * d.g);
      const rent = af(s, 'rent'), all = rent + af(s, 'fund'), cut = af(s, 'tax'); buff(s, 'let', r.lets.reduce((n, x) => n + x.cash, 0) * rent / (1 + rent)); if (r.fund) buff(s, 'fund', r.fund.pay * all / (1 + all)); if (r.tax && r.tax.paid) buff(s, 'tax', r.tax.due * cut / (1 - cut));
      r.buff = { ...(s.today.buff || {}) };
    }
    if (s.strikes >= 2) {
      s.phase = 'lost';
      s.end = { day: s.day, worth: worth(s) };
      r.over = true;
    } else {
      r.missions = (r.shift ? r.shift.missions.filter(m => !m.daily) : []).concat(checkMissions(s));
      setDaily(s);
      startDay(s);
    }
    st.peak = Math.max(st.peak, worth(s));
    s.track.w.push(made(s)); // one point every morning
    if (s.track.w.length > 400) { s.track.w.shift(); s.track.from++; }
    if (grade(s) !== wasGrade) r.grade = { from: wasGrade, to: grade(s), why: s.cr.filter(x => !wasList.has(x)) };
    // The whole night in one number, and what it is made of. The parts always add up: what has no line of its own is the rest
    const all = made(s) - start, add = l => (l || []).reduce((n, x) => n + x, 0), parts = [['stocks', r.moves.reduce((n, m) => n + m.pnl, 0)], ['idx', r.idx ? r.idx.pnl : 0], ['fund', r.fund ? r.fund.move + r.fund.pay : 0], ['co', coValue(s) - coWas], ['let', add((r.lets || []).map(x => x.cash))], ['work', r.shift && !r.shift.trial ? r.shift.base + r.shift.bonus : 0], ['daily', add([...r.daily, ...(r.missions || [])].map(d => d.reward * 100))], ['plan', add(r.plans.map(x => x.back - x.amount))], ['event', add(r.later.map(x => x.cash))], ['ride', r.ride && r.ride.paid ? -r.ride.due : 0], ['tax', r.tax && r.tax.paid ? -r.tax.due : 0]];
    if (s.big) bigSum(s); r.sum = { all, parts: [...parts, ['rest', all - add(parts.map(p => p[1]))]].filter(p => p[1]) };
    return yes({ report: r });
  }

  /* ---------- save files ---------- */
  // The online save has room for 60,000 letters. In a very long run the oldest day-by-day lines of the statement go first, then the oldest weeks. The game itself is never cut.
  function serialize(s) {
    let t = JSON.stringify(s);
    while (t.length > T.saveMost && (s.book.length > 60 || s.weeks.length > 60)) { if (s.book.length > 60) s.book.splice(0, 60); else s.weeks.splice(0, 20); t = JSON.stringify(s); }
    return t;
  }

  // Your name in the game. Returns '' when nothing is left of it.
  const NAME_MAX = 12;
  const cleanName = x => [...String(x || '').normalize('NFC').replace(/[\p{C}<>]/gu, '').replace(/\s+/g, ' ').trim()].slice(0, NAME_MAX).join('').trim();

  // Returns a game, or null when the text is not a healthy save.
  /* A day somebody else has played: { n: name, look, r, seed, f, tools, right, line, bets }. It is set in the morning, before you ask anybody, because how right the three are belongs to that day */
  const recOk = c => !!c && typeof c === 'object' && typeof c.n === 'string' && c.n.length > 0 && c.n.length <= 24 && (c.look === null || typeof c.look === 'string' && c.look.length <= 600) && Number.isInteger(c.r) && c.r >= 0 && c.r <= topRank && Number.isInteger(c.seed) && c.seed >= 0 && c.seed < 4294967296 && typeof c.f === 'boolean' && Array.isArray(c.tools) && c.tools.length <= TOOLS.length && c.tools.every(k => TOOLS.includes(k)) && new Set(c.tools).size === c.tools.length && Array.isArray(c.right) && c.right.length === C.desk.sources.length && c.right.every(v => v >= .05 && v <= .95) && Array.isArray(c.line) && c.line.length > T.deskSlots && c.line.length <= T.deskSlots + 2 && c.line[0] === 0 && c.line.every(v => Number.isFinite(v) && Math.abs(v) < 1) && Array.isArray(c.bets) && c.bets.length <= T.deskSlots + 1 && c.bets.every(b => Array.isArray(b) && b.length === C.desk.stocks.length && b.every(v => [-1, 0, 1].includes(v)));
  const duoCan = s => playing(s) && !!s.big && !!s.job && !s.desk.trial && !s.desk.shift && (!s.today.worked || boutLeft(s) > 0) && !s.today.rec && s.today.met.every(v => !v);
  function duoSet(s, c) { if (!duoCan(s) || !recOk(c)) return no('Not now.'); s.today.rec = { n: c.n, look: c.look, r: c.r, seed: c.seed, f: c.f, tools: c.tools.slice(), right: c.right.slice(), line: c.line.slice(), bets: c.bets.map(b => b.slice()), ...(qOk(c.q) ? { q: c.q } : {}) }; s.desk.right = c.right.slice(); return yes({}); }
  /* Somebody real at the same moment (account/live-duels.sql): the same market for both, and his line grows while you play.
     foe: { ..., live: number of the battle, at: how many of his hours are known, over: he is done }. Both use the tools of the lower rank. */
  const duoCard = s => ({ r: s.desk.rank, f: canPlay(s, 'flash'), tools: TOOLS.filter(k => knows(s, k)), right: s.desk.right.slice() });
  const liveCan = s => playing(s) && !!s.big && !!s.job && !s.desk.trial && !s.desk.shift && (!s.today.worked || boutLeft(s) > 0) && !noShift(s);
  function duoLive(s, c) { const x = c && { ...c, line: Array(T.deskSlots + 1).fill(0), bets: [] }; if (!liveCan(s) || !recOk(x) || !Number.isSafeInteger(c.live)) return no('Not now.'); s.today.rec = { n: x.n, look: x.look, r: x.r, seed: x.seed, f: x.f, tools: x.tools.slice(), right: x.right.slice(), line: x.line, bets: [], live: c.live }; return yes({}); }
  const LV = v => Math.round(v * 1e8) / 1e8;
  const duoSay = s => { const x = s.desk.shift, size = deskSize(s); return { l: (x.line || [0]).map(v => LV(v / size)), b: (x.duel || []).map(h => h.pos[0]), q: (x.duel || []).map(h => h.n) }; }, qOk = q => Array.isArray(q) && q.length <= T.deskSlots + 1 && q.every(r => Array.isArray(r) && r.length === C.desk.stocks.length && r.every(v => Number.isInteger(v) && v >= 0 && v <= T.chips));
  function duoHear(s, d) { const x = s.desk.shift, f = x && x.duo && x.duo.foe; if (!f || !f.live || !d || !Array.isArray(d.l) || !d.l.length || d.l.length > T.deskSlots + 2 || d.l[0] !== 0 || !d.l.every(v => Number.isFinite(v) && Math.abs(v) < 1)) return false; if (d.l.length - 1 < f.at || f.over) return false; const was = JSON.stringify([f.at, !!f.over]); f.at = d.l.length - 1; f.line = d.l.slice(); while (f.line.length < T.deskSlots + 1) f.line.push(f.line[f.line.length - 1]); if (Array.isArray(d.b)) f.bets = d.b.slice(0, T.deskSlots + 1).filter(b => Array.isArray(b) && b.length === C.desk.stocks.length && b.every(v => [-1, 0, 1].includes(v))); if (qOk(d.q)) f.q = d.q; if (d.over) f.over = true; return was !== JSON.stringify([f.at, !!f.over]); }
  // What the last hour will make, without ending the day yet: the other one has to know it, and you his
  function duoLast(s, act) { const c = JSON.parse(JSON.stringify(s)), x = c.desk.shift, r = act ? flashPick(c, act) : deskNext(c); return r.ok && r.done && r.done.vs ? { l: r.done.vs.line.map(LV), b: (x.duel || []).map(h => h.pos[0]), q: (x.duel || []).map(h => h.n), over: 1 } : null; }
  const fundHear = (s, end) => { if (s.co && s.co.run !== undefined && s.co.vs !== undefined && Number.isFinite(end)) s.co.vs = Math.round(Math.max(.02, Math.min(50, end)) * 1e4) / 1e4; };
  const duoOk = x => { const u = x.duo, pct = v => Number.isFinite(v) && Math.abs(v) < 10; return !!u && !!x.o && Number.isInteger(x.o.rng) && Number.isInteger(u.seed) && (u.at === undefined || Number.isInteger(u.at) && Number.isSafeInteger(u.till)) && (u.way === undefined || (Array.isArray(u.way) && u.way.length === C.desk.stocks.length && u.way.every(v => [-1, 0, 1].includes(v)))) && Array.isArray(u.tools) && Array.isArray(u.right) && u.right.length === C.desk.sources.length && !!u.g && Object.values(u.g).every(v => v >= 0 && v <= 1) && !!u.foe && Number.isInteger(u.foe.r) && u.foe.r >= 0 && u.foe.r <= topRank && Array.isArray(u.foe.line) && u.foe.line.length > T.deskSlots && u.foe.line.length <= T.deskSlots + 2 && u.foe.line.every(pct); };
  function deskOk(d, int) {
    const n = C.desk.stocks.length, x = d.shift, all = (a, f) => Array.isArray(a) && a.length === n && a.every(f);
    return (d.net === undefined || int(d.net, 0, 1e8)) && (d.sh === undefined || int(d.sh, 0, AF.SHIELDS)) && int(d.pot, 0, T.deskTop) && int(d.rank, 0, T.desk.length - 1) && int(d.best, d.rank, T.desk.length - 1) && int(d.profit, 0) && int(d.warn, 0, 2) && (d.clean === undefined || int(d.clean, 1, 2)) && int(d.back, 0) && (d.seen === undefined || int(d.seen, 0)) && (d.foe === undefined || int(d.foe, 0, NPCS - 1)) && (d.last === undefined || (!!d.last && Array.isArray(d.last.rows) && d.last.rows.length <= 10 && [...d.last.rows, d.last.me].every(v => v && int(v.n, 1, 100) && int(v.id, 0, 99) && Number.isSafeInteger(v.v)) && int(d.last.of, 1, 100) && int(d.last.size, 1) && Number.isSafeInteger(d.last.need) && (d.last.keep === null || (!!d.last.keep && int(d.last.keep.n, 1, 100) && Number.isSafeInteger(d.last.keep.v))))) && [d.places, d.recent].every(v => v === undefined || (Array.isArray(v) && v.length <= 30 && v.every(Number.isSafeInteger))) && (x === null || x.line === undefined || (Array.isArray(x.line) && x.line.length <= duoSlots(x) + 1 && x.line.every(Number.isSafeInteger))) && Array.isArray(d.right) && d.right.length === C.desk.sources.length && d.right.every(v => v >= 0 && v <= 1) && (x === null || (
      int(x.step, 0, duoSlots(x) - 1) && (x.duo === undefined || duoOk(x)) && Number.isSafeInteger(x.pnl) && (x.told === undefined || (Array.isArray(x.told) && x.told.every(v => v && int(v.t, 0, n - 1) && int(v.src, 0, C.desk.sources.length - 1)))) && (x.score === undefined || (Array.isArray(x.score) && x.score.length === C.desk.sources.length && x.score.every(v => Array.isArray(v) && int(v[1], 0) && int(v[0], 0, v[1])))) && (x.duel === undefined || (Array.isArray(x.duel) && x.duel.length === x.step && x.duel.every(v => v && (v.told === undefined || (Array.isArray(v.told) && v.told.every(k => k && int(k.t, 0, n - 1) && int(k.src, 0, C.desk.sources.length - 1)))) && (v.move === undefined || (Array.isArray(v.move) && v.move.length === n && v.move.every(Number.isSafeInteger))) && [[v.pos, k => [-1, 0, 1].includes(k)], [v.got, Number.isSafeInteger]].every(([a, good]) => Array.isArray(a) && a.length === 4 && a.every(b => Array.isArray(b) && b.length === n && b.every(good)))))) && (x.mates === undefined || (Array.isArray(x.mates) && x.mates.length === 3 && x.mates.every(Number.isSafeInteger))) && (x.field === undefined || (Array.isArray(x.field) && x.field.length === T.field && x.field.every(Number.isSafeInteger))) && (x.places === undefined || (Array.isArray(x.places) && x.places.length <= T.deskSlots && x.places.every(v => int(v, 1, T.field + 1)))) && all(x.price, v => int(v, 1)) && all(x.hist, h => Array.isArray(h) && (h.length === x.step + 1 || h.length === x.step + 1 + T.deskOld || h.length === x.step + 1 + T.deskPast) && h.every(v => int(v, 1))) && all(x.k, k => Array.isArray(k) && k.length > 0 && k.length <= T.deskPast + T.deskSlots * T.bars && k.every(c => Array.isArray(c) && c.length === 5 && c.every(v => int(v, 1)) && c[1] >= c[2])) && [x.stop, x.take, x.keep && [x.keep.stop || 0, x.keep.take || 0, 0]].every(a => a === undefined || all(a, v => typeof v === 'number' && v >= 0 && v <= T.stopMax)) && (x.out === undefined || all(x.out, o => o === null || (o && [-1, 1].includes(o.dir) && int(o.from, 1) && int(o.sl, 0) && int(o.tp, 0) && int(o.bar, -1, T.bars - 1)))) &&
      all(x.mood, Number.isFinite) && all(x.z, Number.isFinite) && all(x.p, v => v >= 0 && v <= 1) && all(x.pos, v => [-1, 0, 1].includes(v)) && all(x.last, Number.isSafeInteger) &&
      (x.size === undefined || all(x.size, v => int(v, 1, T.chipMax + 2))) && x.pos.reduce((n, p, i) => n + chipsOf(x, i), 0) <= T.chips + 2 && (x.hit === undefined || all(x.hit, v => int(v, 0, 2))) && (x.due === undefined || int(x.due, -1, T.deskSlots - 1)) &&
      (x.flash === undefined || (x.flash && int(x.flash.t, 0, n - 1) && typeof x.flash.up === 'boolean' && typeof x.flash.done === 'boolean' && int(x.flash.kind, 0, T.flashRight.length - 1) && int(x.flash.line, 0, 2) && int(x.flash.was, 1) && int(x.flash.to, 1) && int(x.flash.at, 0, x.step) && (x.flash.done || x.flash.at === x.step) && Number.isSafeInteger(x.flash.got))) &&
      Array.isArray(x.tips) && x.tips.every(t => int(t.t, 0, n - 1) && int(t.src, 0, C.desk.sources.length - 1) && typeof t.up === 'boolean' && int(t.line, 0, 2))));
  }
  function parse(text) {
    let s;
    try { s = JSON.parse(text); } catch (e) { return null; }
    if (s && s.thr && s.thr.usual === undefined && s.price) { s.thr.usual = Math.max(1, Math.round((s.price.THR / 500) ** 2)); s.thr.deck = []; } // the price used to follow the last post alone. New posts from tomorrow
    if (s && s.thr && !s.thr.fair && Array.isArray(s.thr.deck) && s.thr.deck.every(i => C.posts[i])) { s.thr.deck = deal(s, s.thr.deck); s.thr.fair = 1; } // piles from before the kinds were spread evenly
    if (s && s.thr && Array.isArray(s.thr.deck) && (s.thr.know || 90) < C.posts.length) { // new stories come first, also in a run that began before they were written
      const from = s.thr.know || 90; s.thr.deck = deal(s, shuffle(s, C.posts.length - from).map(i => i + from)).concat(s.thr.deck); s.thr.know = C.posts.length;
    }
    if (s && s.thr && s.thr.post && C.posts[s.thr.post.id] && s.thr.post.scan === C.posts[s.thr.post.id].clueLine) s.thr.post.found = true; // every post has a clue now
    if (s && s.thr && s.thr.count > T.thrEvery) s.thr.count = T.thrEvery; // saves from when THR moved every 5 days
    if (s && Array.isArray(s.done)) s.done = s.done.map(x => x === 'shift' ? 'plan' : x); // the cafe mission was replaced
    if (s && s.me !== undefined && !(s.me && ['m', 'f'].includes(s.me.look) && s.me.name && cleanName(s.me.name) === s.me.name)) delete s.me; // asked again
    if (s && s.me && s.me.cc !== undefined && !/^[A-Z]{2}$/.test(s.me.cc)) delete s.me.cc;
    if (s && s.me) { if (s.me.rl !== undefined && !(Number.isSafeInteger(s.me.rl) && s.me.rl > 0)) delete s.me.rl; if (s.me.two !== undefined && s.me.two !== true) delete s.me.two; } // which life is on the rich list
    if (s && typeof s === 'object') { s.wear = tidyWear(s.wear); s.face = tidyFace(s.face, s.day); if (!s.face) delete s.face; }
    if (s && s.pins !== undefined) { s.pins = Array.isArray(s.pins) ? s.pins.filter(x => typeof x === 'string' && /^[0-9a-f-]{36}$/.test(x)).slice(0, 30) : []; } // funds you pinned
    if (s && s.ver !== undefined && !(Number.isSafeInteger(s.ver) && s.ver > 0 && s.ver < 1e5)) delete s.ver; // the version that saved it
    if (s && s.eye !== undefined && s.eye !== '' && !COMPANIES.includes(s.eye)) delete s.eye; // which company the sixth sense looks at
    if (s && s.fair !== undefined && !(Number.isSafeInteger(s.fair) && s.fair >= 0)) s.fair = 0;
    if (s && s.mach !== undefined && !(s.mach && typeof s.mach.d === 'string' && /^[A-Za-z ]{1,20}$/.test(s.mach.d) && Number.isSafeInteger(s.mach.t) && s.mach.t > 0)) delete s.mach; // the device it was last played on, and when
    if (s && s.mute !== undefined) { s.mute = Array.isArray(s.mute) ? s.mute.filter(x => typeof x === 'string' && /^[0-9a-f-]{36}$/.test(x)).slice(-200) : []; } if (s && s.hush !== undefined) s.hush = !!s.hush; // the bell is on for every fund: these are the ones you turned off, and hush is all of them
    if (s && s.pub !== undefined) s.pub = !!s.pub; // others may trade while you are in a round
    if (s && s.seen === undefined) s.seen = []; // saves from before headlines were dealt like cards
    if (s && s.plans === undefined) s.plans = []; // saves from before investment plans
    if (s && Array.isArray(s.plans)) for (const x of s.plans) if (x && x.id === 'gamble' && x.day > s.day + 7 && x.day <= s.day + 14) x.day = s.day + 7; // from when this one took 14 days
    if (s && !(Number.isFinite(s.base) && s.base > 0)) s.base = 1000;
    if (s) { if (s.job === undefined) s.job = false; if (s.home === undefined || s.home === false) s.home = ''; if (s.mort === undefined) s.mort = null; if (s.lets === undefined) s.lets = []; if (s.box === undefined) s.box = 0; for (const k of ['ach', 'tally']) if (!s[k] || typeof s[k] !== 'object' || Array.isArray(s[k])) s[k] = {}; for (const k in s.ach) if (!C.achievements.some(a => a.id === k) || !(s.ach[k] >= 0)) delete s.ach[k]; if (s.rides === undefined) s.rides = { own: [], use: '', in: T.rideEvery, off: false }; if (s.rides && s.rides.loans === undefined) { s.rides.loans = {}; s.rides.gone = false; } if (s.power && [4, 5, 6, 7].includes(s.power.in)) s.power.in = T.powerEvery; /* bills used to come every 7 days */ if (s.idx === undefined) s.idx = null;
      if (s.mort && s.mort.from === undefined && s.mort.loan > 0 && s.mort.rate > 0 && C.homes.some(x => x.id === s.home)) { s.mort.pay = dayPay(s.mort.loan, s.mort.rate, s.home); s.mort.missed = 0; s.mort.from = s.day + 1; } // from when it was paid by the week
      const okA = a => a === undefined || (Array.isArray(a) && a.length <= 24 && a.every(z => Array.isArray(z) && z.length === 5 && typeof z[0] === 'string' && z[0].length <= 24 && typeof z[1] === 'string' && 'bsxcfiezndmk'.includes(z[1]) && z[1].length === 1 && z.slice(2).every(Number.isSafeInteger))); if (Array.isArray(s.book)) for (const x of s.book) { if (x && !okA(x.a)) delete x.a; if (x && x.o !== undefined && !(x.a && x.o && ['opt', 'dt'].includes(x.o.t) && typeof x.o.i === 'string' && ['p', 'q', 'k', 'r', 'z', 's', 'w'].every(z => x.o[z] === undefined || Number.isFinite(x.o[z])))) delete x.o; if (x && x.m !== undefined && !(Number.isSafeInteger(x.m) && x.m >= 0)) delete x.m; if (x && x.t !== undefined && !(x.a && Array.isArray(x.t) && x.t.length === x.a.length && x.t.every(Number.isSafeInteger))) delete x.t; if (x && x.y !== undefined && !(typeof x.y === 'string' && x.y.length <= 24)) delete x.y; } const ok = x => x && Number.isSafeInteger(x.d) && Number.isSafeInteger(x.n) && KINDS.includes(x.k); if (!Array.isArray(s.book) || !s.book.every(ok)) s.book = []; } // the statement is only a record, it never costs the run
    if (s) for (const k of ['left', 'gigs']) if (!Number.isSafeInteger(s[k]) || s[k] < 0) s[k] = 0;
    if (s && Number.isSafeInteger(s.day) && s.day > 0 && Number.isSafeInteger(s.cash) && !goodWeeks(s)) s.weeks = oldWeeks(s);
    if (s && s.desk === undefined) s.desk = { rank: 0, profit: 0, warn: 0, back: 0, shift: null, trial: null, places: [] }; // saves from before the bank desk
    { const t = s && s.today && s.today.inside; if (t && s.today.p && COMPANIES.includes(t.t)) s.today.p[t.t] = t.up ? 1 : 0; } // a tip from before they always came true
    { const x = s && s.desk && s.desk.shift; if (x && !x.k && Array.isArray(x.hist) && x.hist.every(h => Array.isArray(h) && h.length > 0 && h.every(v => Number.isFinite(v)))) { // a shift from before the candles: draw them, and take the old stop-loss off
      const own = { rng: s.rng }; x.k = x.hist.map(h => pastBars(own, h.length > 1 ? h : [h[0], h[0]])); delete x.stop; delete x.hit; } }
    if (s && s.did && s.desk && !s.did.chv) { s.did.chv = true; if (s.phase === 'free') s.did.chap = chapter(s); } // the chapters were put in a new order: no card for what you know already
    if (s && s.desk && s.desk.trial === undefined) s.desk.trial = null;
    if (s && s.desk && s.desk.tests !== undefined) { const l = Array.isArray(s.desk.tests) ? s.desk.tests.filter(x => x && typeof x === 'object' && ['d', 'f', 'z'].every(k => Number.isSafeInteger(x[k]) && x[k] > 0) && ['pass', 'drop', 'late'].includes(x.s) && Array.isArray(x.l) && x.l.length && x.l.length <= 40 && x.l.every(Number.isSafeInteger)).slice(-3) : []; if (l.length) s.desk.tests = l; else delete s.desk.tests; }
    if (s) { if (s.credit === undefined) s.credit = T.creditStart; if (s.cr === undefined && Array.isArray(s.plans)) s.cr = creditPast(s); if (s.co === undefined) s.co = null; if (s.sectors !== undefined && !(Array.isArray(s.sectors) && s.sectors.length <= T.fund.tests && s.sectors.every(Number.isFinite))) delete s.sectors; if (s.co && s.co.st === 'live' && !s.co.base) s.co.base = s.co.v; if (s.viv !== undefined && !goodViv(s.viv)) delete s.viv; if (s.co && !s.viv) viv(s, 'here'); { const w = s.today && s.today.wire; if (w && w.right === undefined && s.today.p && !s.today.eye && COMPANIES.includes(w.t)) { w.right = Math.round(100 * T.wireRight); s.today.p[w.t] = w.up ? T.wireRight : 1 - T.wireRight; } } /* reports from before had a number that could fight with the chance */ if (s.lab === undefined) s.lab = []; if (s.gear === undefined) s.gear = { spray: 0 }; if (s.pals === undefined) s.pals = [['aide', s.aide], ['books', s.tax && s.tax.book], ['law', s.law], ['sleuth', s.sleuth], ['nobody', s.tax && s.tax.dodge]].filter(x => x[1]).map(x => x[0]); } // from when the office phone had every number: keep the ones you used
    if (s && !(Number.isSafeInteger(s.five) && s.five >= 0 && s.five <= 99)) s.five = 0; if (s && s.mkt) { const p = s.mkt.pub; if (!(Number.isSafeInteger(s.mkt.age) && s.mkt.age >= 0)) s.mkt.age = 5; if (!(p && ['bull', 'bear'].includes(p.k) && Number.isSafeInteger(p.n) && p.n >= 0 && p.at > 0)) { try { const h = index(s), n = Math.min(5, h.length - 1); s.mkt.pub = { k: bull(s), n: Math.max(1, n), at: h[h.length - 1 - n] }; } catch (e) { delete s.mkt.pub; } } } if (s && s.lot !== undefined && !lotOk(s.lot)) delete s.lot; if (s && s.xch !== undefined && !xchOk(s.xch)) delete s.xch; if (s && s.ten !== undefined && !tenOk(s.ten)) delete s.ten;
    if (s && s.easy !== undefined && s.easy !== 1) delete s.easy;
    if (s && s.pos && s.pos.THR) try { const p = s.pos.THR, v = posValue(s, 'THR'); if (Number.isSafeInteger(v) && v >= 0 && Number.isSafeInteger(p.cost)) { s.cash += v; s.stats.trading += v - p.cost; plNote(s, 'THR', v - p.cost); delete s.pos.THR; s.did.thrback = v; } } catch (e) { /* a broken save is judged below */ } // THR is gone: whoever still had some gets today's price
    if (s && s.thr) s.thr.guess = null; if (s && s.ach) delete s.ach.oracle; if (s && Array.isArray(s.daily)) s.daily = s.daily.filter(d => d && (d.done || !GONE.includes(d.id)));
    if (s && !(Number.isSafeInteger(s.brd) && s.brd >= 0)) { let sum = 0; try { sum = s.weeks.reduce((n, w) => n + (+(w.k || {}).cafe || 0), 0); } catch (e) { /* no notes */ } s.brd = Number.isFinite(sum) && sum > 0 ? Math.min(1000, Math.round(sum / 7500)) : 0; } // from before shifts were counted: worked out from the money, a usual shift was about $75
    if (s && s.back !== undefined && !(Number.isSafeInteger(s.back) && s.back >= 0)) delete s.back;
    if (s && (s.fair === undefined || s.fair > 0) && s.skills && Object.keys(C.skills).every(k => Number.isSafeInteger(s.skills[k]) && s.skills[k] >= 0 && s.skills[k] <= T.skillMax) && Number.isSafeInteger(s.cash)) { if (s.fair === undefined) payBack(s); else if (s.cash >= s.fair) { s.cash -= s.fair; asPoints(s); } else s.fair = 0; } // for an hour it was paid in cash
    if (s && s.desk) for (const k of ['shifts', 'moves']) if (!notesOk(s.desk[k])) delete s.desk[k]; // only notes: never a reason to lose a save
    if (s && s.desk && s.desk.pot === undefined) s.desk.pot = 0; // from before the head trader's money grew
    if (s && s.desk && Array.isArray(s.desk.last)) delete s.desk.last; // the first top 10 was a plain list
    if (s && s.desk && s.desk.warn && s.desk.rank !== T.desk.length - 1) s.desk.warn = 0; // only the head trader is warned
    if (s && s.desk && s.desk.places === undefined) { if (s.desk.rank === 2) s.desk.rank = 3; delete s.desk.log; s.desk.places = []; }
    if (s && s.desk && !(s.desk.best >= s.desk.rank)) s.desk.best = s.desk.rank; // the highest rank so far
    if (s && s.mkt === undefined && s.price) { s.mkt = { mood: 'bull', wild: 1, fair: { BRD: s.price.BRD, ZAP: s.price.ZAP, GLM: s.price.GLM }, flow: { BRD: 0, ZAP: 0, GLM: 0 } }; s.k = { BRD: [], ZAP: [], GLM: [], IDX: [] };
      const h = s.hist, old = h && h.BRD ? h.BRD.reduce((m, x, i) => i ? m * (1 + CORE.reduce((a, t) => a + h[t][i] / h[t][i - 1] - 1, 0) / 3) : m, 1) : 1; if (old > 0) s.base *= old / market(s).pop(); s.even = 1; } // from before candles, when the three counted the same in the index. Its level today stays
    if (s && s.price && s.hist && s.k && s.mkt && Array.isArray(s.hist.BRD) && Array.isArray(s.k.BRD)) for (const t of COMPANIES) if (s.price[t] === undefined) joins(s, t); // a company that came later than this save
    if (s && s.even !== 1 && s.hist && Array.isArray(s.hist.BRD) && s.k && Array.isArray(s.k.IDX)) { // from when BRD was 80% of the index. The level today, and every open bet, stay to the cent. The old days are drawn again
      const was = market(s, { slow: 1, weight: { BRD: .8, ZAP: .1, GLM: .1 } }).pop(), now = market(s).pop(); if (was > 0 && now > 0) s.base *= was / now;
      const h = index(s), n = s.k.IDX.length; s.k.IDX = s.k.IDX.map((c, q) => { const d = h.length - n + q, was0 = h[d - 1], at = v => 100 * was0 * (1 + T.wasIdx.slow * CORE.reduce((a, t) => a + T.wasIdx.weight[t] * (v(t) / s.hist[t][d - 1] - 1), 0)), bar = (t, x) => (s.k[t][s.k[t].length - n + q] || [])[x] || s.hist[t][d], open = at(t => bar(t, 0)), end = 100 * h[d], mid = (open + end) / 2;
        return [Math.round(open), Math.round(Math.max(open, end, mid + (at(t => bar(t, 1)) - mid) * .8)), Math.round(Math.min(open, end, mid + (at(t => bar(t, 2)) - mid) * .8)), c[3]]; });
      s.even = 1;
    }
    if (s && s.body === undefined) s.body = { e: 100, m: 100 }; // from before energy and spirit
    if (s && s.power && s.did && (s.power.on || s.power.owe)) { s.did.power = true; if (s.power.owe) s.power = { on: false, in: 0, owe: 0, asked: false }; } // a bill from before contracts of a few days
    if (s && s.power === undefined) s.power = { on: false, in: 0, owe: 0, asked: false }; // from before electricity: asked to sign when the game opens
    if (s) { if (s.loan === undefined) s.loan = T.startDebt; delete s.cut; } // loan: what this run started with
    if (s && s.did) { clubFrom(s); faceFrom(s); }
    if (s && s.tax === undefined) s.tax = { in: T.taxEvery }; // from before the wealth tax: a full week of warning
    if (s && s.rentUp === undefined) s.rentUp = 0; // from before rent grew
    if (s && s.fund === undefined) s.fund = null;
    if (s && s.food > T.foodMax) s.food = T.foodMax; // from when a big meal could fill you to 200
    if (s && s.food === undefined) { s.food = 100; s.traits = { fit: 0, charm: 0, calm: 0 }; s.auto = null; } // from three ranks to seven: the old top rank keeps its rooms and gets its own office
    if (s && s.today && s.today.rec !== undefined && !recOk(s.today.rec)) delete s.today.rec;
    if (s && s.today && s.today.met === undefined) s.today.met = C.desk.sources.map(() => !!s.today.lab); // from when Research knew everybody
    if (s && s.today && s.today.lab === true) delete s.today.lab; // Research used to write its mark in the place of the experiment box
    if (s && s.desk && s.desk.right === undefined) s.desk.right = C.desk.sources.map(x => x.right); // from when it never changed
    const int = (x, lo, hi) => Number.isSafeInteger(x) && x >= lo && x <= (hi === undefined ? Number.MAX_SAFE_INTEGER : hi);
    try {
      const good =
        s.v === VERSION && ['play', 'free', 'won', 'lost'].includes(s.phase) &&
        int(s.rng, 0) && int(s.day, 1) && int(s.cash, 0) && int(s.debt, 0) && int(s.rent, 0) &&
        int(s.rentIn, 1, T.rentEvery) && int(s.strikes, 0, 2) && s.rentMod > 0 && s.rentMod <= 2 &&
        ['instinct', 'nerve', 'tongue'].every(k => int(s.skills[k], 0, T.skillMax)) &&
        TICKERS.every(t => int(s.price[t], 1) && Array.isArray(s.hist[t]) && s.hist[t].length > 0 && s.hist[t].every(x => int(x, 1)) &&
          (!s.pos[t] || (int(Math.abs(s.pos[t].qty), 1) && int(s.pos[t].cost, 0) && (s.pos[t].wk === undefined || int(s.pos[t].wk, 0, T.paySteps)) && (s.pos[t].loan === undefined || s.pos[t].qty > 0 && int(s.pos[t].loan, 1))))) &&
        ['bull', 'bear'].includes(s.mkt.mood) && s.mkt.wild >= 0.5 && s.mkt.wild <= 2 && COMPANIES.every(t => s.mkt.fair[t] > 0 && Number.isFinite(s.mkt.fair[t]) && Math.abs(s.mkt.flow[t]) <= 1) &&
        [...COMPANIES, 'IDX'].every(t => Array.isArray(s.k[t]) && s.k[t].length <= T.candles && s.k[t].length < s.hist.BRD.length && s.k[t].every(c => Array.isArray(c) && c.length === 4 && c.every(x => int(x, 1)) && c[1] >= c[2])) &&
        int(s.thr.viewers, 1) && int(s.thr.usual, 1) && (s.thr.know === undefined || int(s.thr.know, 1, C.posts.length)) && (s.thr.air === undefined || [1, -1].includes(s.thr.air)) && (s.thr.grow === undefined || (typeof s.thr.grow === 'number' && s.thr.grow >= 1 && s.thr.grow <= T.thrGrowMax)) && (s.thr.fans === undefined || (typeof s.thr.fans === 'number' && s.thr.fans >= 1 && s.thr.fans <= T.thrFansMax)) && (!s.thr.post.luck || (C.luck[s.thr.post.luck.kind] && int(s.thr.post.luck.n, 0, C.luck.up.length - 1))) && int(s.thr.count, 1, T.thrEvery) && Array.isArray(s.thr.deck) &&
        s.thr.deck.every(i => int(i, 0, C.posts.length - 1)) &&
        int(s.thr.post.viewers, 1) && Array.isArray(s.thr.post.lines) && s.thr.post.lines.every(x => typeof x === 'string') &&
        (s.thr.post.custom === true || int(s.thr.post.id, 0, C.posts.length - 1)) &&
        [null, 'up', 'down'].includes(s.thr.guess) &&
        s.rides && Array.isArray(s.rides.own) && s.rides.own.every((id, i, a) => rideOf(id) && a.indexOf(id) === i) && (s.rides.use === '' || s.rides.own.includes(s.rides.use)) && int(s.rides.in, 1, T.rideEvery) && typeof s.rides.off === 'boolean' && typeof s.rides.gone === 'boolean' && s.rides.loans && typeof s.rides.loans === 'object' && Object.keys(s.rides.loans).every(id => { const x = s.rides.loans[id]; return s.rides.own.includes(id) && x && int(x.left, 1, rideOf(id).price * 100) && int(x.part, 1) && x.rate >= 0 && x.rate < .1; }) &&
        COMPANIES.every(t => s.today.p[t] >= 0 && s.today.p[t] <= 1 && Number.isFinite(s.today.z[t])) && (!s.today.inside || (COMPANIES.includes(s.today.inside.t) && int(s.today.inside.who, 0, 2) && int(s.today.inside.line, 0, 1))) && (!s.today.sense || (COMPANIES.includes(s.today.sense.t) && s.today.p[s.today.sense.t] === (s.today.sense.up === true ? 1 : 0))) && (!s.today.wire || (COMPANIES.includes(s.today.wire.t) && typeof s.today.wire.up === 'boolean' && typeof s.today.wire.read === 'boolean')) && (!s.today.q || COMPANIES.every(t => s.today.q[t] >= 0 && s.today.q[t] <= 1)) &&
        TICKERS.includes(s.today.news.t) && typeof s.today.news.text === 'string' && typeof s.today.news.src === 'string' &&
        (!s.today.event || int(s.today.event.id, 0, C.events.length - 1)) &&
        s.eventDeck.every(i => int(i, 0, C.events.length - 1)) &&
        s.pending.every(x => int(x.day, 1) && int(x.cash, 0) && typeof x.text === 'string') &&
        (s.mort === null || (s.home !== '' && int(s.mort.loan, 1, homeValue(s)) && s.mort.rate >= 0 && s.mort.rate < 0.05 && int(s.mort.pay, 1) && int(s.mort.missed, 0, T.mortMiss - 1) && int(s.mort.from, 1, s.day + 1))) &&
        deskOk(s.desk, int) && Array.isArray(s.today.met) && s.today.met.length === C.desk.sources.length && s.today.met.every(v => typeof v === 'boolean') && (s.desk.trial === null || (!s.job && int(s.desk.trial.end, s.day, s.day + T.trialDays - 1) && Array.isArray(s.desk.trial.line) && int(s.desk.trial.line.length, 1, T.trialDays * T.deskSlots + 1) && s.desk.trial.line.every(Number.isSafeInteger))) && typeof s.job === 'boolean' && (s.home === '' || C.homes.some(x => x.id === s.home)) && Array.isArray(s.plans) && s.plans.length <= T.planMax && Array.isArray(s.lets) && new Set(s.lets).size === s.lets.length && s.lets.every(id => id !== s.home && C.homes.some(x => x.id === id)) &&
        int(s.credit, 0, 100) && Array.isArray(s.cr) && s.cr.length <= CR_MOST && s.cr.every(x => x && int(x.d, 1, s.day) && WHYS.includes(x.k) && int(x.n, -100, 100) && [x.a, x.b].every(g => T.grades.some(q => q[1] === g)) && (x.x === undefined || C.events.some(e => e.id === x.x))) && [s.ban, s.asked].every(v => v === undefined || int(v, 1, s.day + 30)) && (!s.today.wire || s.today.wire.right === undefined || int(s.today.wire.right, 50, 100)) && goodCo(s, int) && goodPeer(s, int) && goodMk(s, int) && goodOpt(s, int) && goodDt(s, int) && !!s.gear && int(s.gear.spray, 0, T.gear.spray.most) && [undefined, true].includes(s.gear.portal) && (s.gear.ball === undefined || int(s.gear.ball, 1, s.day + T.gear.ball.rest)) && [undefined, true].includes(s.today.clock) && (!s.today.ball || (COMPANIES.includes(s.today.ball.t) && s.today.p[s.today.ball.t] === (s.today.ball.up === true ? 1 : 0))) && Array.isArray(s.pals) && s.pals.every((k, i, a) => k in PALS && a.indexOf(k) === i) && (s.today.pal === undefined || s.pals.includes(s.today.pal)) && Array.isArray(s.lab) && s.lab.every((k, i, a) => C.odd.some(o => o.id === k) && a.indexOf(k) === i) && (s.today.odd === undefined || C.odd.some(o => o.id === s.today.odd)) && (s.today.lab === undefined || [...C.lab, ...C.odd].some(o => o.id === s.today.lab)) && (s.sleuth === undefined || int(s.sleuth, 1, s.day + 7)) && (!s.today.eye || (COMPANIES.includes(s.today.eye.t) && typeof s.today.eye.up === 'boolean')) && !!s.tax && (s.tax.dodge === undefined || s.tax.dodge === true) && (s.tax.book === undefined || s.tax.book === true) && [s.aide, s.law].every(v => v === undefined || int(v, 1, s.day + T.law.rest)) && int(s.tax.in, 1, T.taxEvery) && !!s.power && typeof s.power.on === 'boolean' && typeof s.power.asked === 'boolean' && int(s.power.in, s.power.on ? 1 : 0, s.power.on ? T.powerEvery : 0) && s.power.owe === 0 && !!s.body && int(s.body.e, 0, 100) && int(s.body.m, 0, 100) && int(s.box, 0) && int(s.rentUp, 0, T.letMost) && int(s.food, 0, T.foodMax) && !!s.traits && Object.keys(C.traits).every(k => int(s.traits[k], 0)) && autoOk(s.auto) && (s.fund === null || (int(s.fund.v, 1) && int(s.fund.put, 0) && int(s.fund.paid, 0) && mixOk(s.fund.mix))) && (s.idx === null || ([1, -1].includes(s.idx.dir) && [...T.idxLev, ...T.idxOld].includes(s.idx.lev) && int(s.idx.stake, 1) && s.idx.from > 0 && Number.isFinite(s.idx.from) && int(s.idx.day, 1, s.day) && [undefined, 2, 3, 4].includes(s.idx.v))) && s.plans.every(x => { const k = C.plans.find(y => y.id === x.id); return k && int(x.amount, T.planMin) && int(x.day, s.day, s.day + k.days); }) &&
        s.done.every(id => [...C.missions, ...C.missions2].some(m => m.id === id)) && Array.isArray(s.seen) && s.seen.every(i => int(i, 0, C.news.length - 1)) && s.did && typeof s.did === 'object' &&
        ['peak', 'trading', 'streak', 'best', 'worst', 'bestDay', 'worstDay', 'rentPaid', 'repaid', 'guesses', 'guessesRight'].every(k => Number.isSafeInteger(s.stats[k])) &&
        (playing(s) || (s.end && int(s.end.day, 1) && int(s.end.worth, 0)));
      if (!good) return null;
      if (s.did.pl && !(typeof s.did.pl === 'object' && Object.values(s.did.pl).every(Number.isSafeInteger) && int(s.did.pl.d, 1, s.day))) delete s.did.pl;
      { const w = s.weeks[s.weeks.length - 1]; if (!w.v) w.v = marks(s); else if (!w.v.n) { const v = marks(s); for (const z of ['home', 'ride', 'let', 'n', ...C.plans.map(q => q.id)]) if (v[z]) w.v[z] = v[z]; } } // from before each investment was kept apart: start now
      if (s.big !== undefined) s.big = bigFix(s.big, int);
      s.wear.own = s.wear.own.filter(id => { const x = wearOf(id); return !x.season || s.big && s.big.won && seasonItems(x.season, s.big.won[x.season] || 0).includes(id); }); for (const k in s.wear.on) { const x = wearOf(s.wear.on[k]); if (x && x.season && !s.wear.own.includes(x.id)) s.wear.on[k] = k === 'top' ? 'hoodie' : ''; } // only who won it wears it
      if (!s.daily) setDaily(s); // saves from before daily missions
      // The performance line is only a picture. If it is missing or wrong, start it again today and keep the run.
      const k = s.track;
      if (!(k && Array.isArray(k.w) && int(k.from, 1) && k.w.length > 0 && k.w.every(x => int(x, 0)) && k.from + k.w.length - 1 === s.day)) s.track = { from: s.day, w: [made(s)] };
      if (!int(s.eve, 0)) delete s.eve; if (!snapOk(s.evp)) delete s.evp;
      { const q = s.today.event && s.today.event.result; if (q && typeof q.text === 'string') q.text = q.text.replace(/^SYSTEM: /, 'NIGHT OWL: '); } // answered on the day the voice got its new name
      ruleMark(s); const l = s.log, ids = C.daily.map(d => d.id);
      return Array.isArray(s.daily) && s.daily.length <= 3 && s.daily.every(d => ids.includes(d.id) && int(d.reward, 1, 1000000) && int(d.target, 0, 100000) && typeof d.done === 'boolean') &&
        l && int(l.trades, 0) && int(l.repaid, 0) ? s : null;
    } catch (e) { return null; }
  }

  return {
    BIG, bigBuy, bigNext, bigCan, bigOpenUp, duoSlots, bigCh, bigMain, bigFree, bigUp, bigWait, bigKeep, bigSet, bigRoll, bigTake, rollPrice, bigDraw, bigWear, takeCall, bigLater, bigSell, bigBin, bigBack, backPrice, bigTest, bigPrice, bigOpen, gearAll, roomLeft, roomDay,
    T, TICKERS, COMPANIES, CORE, CALM, known3, climate, turnEyes, turnHint, C, market, cleanName, NAME_MAX,
    npcTier, vsLines, gearWait, duoCard, liveCan, duoLive, duoSay, duoHear, duoLast, fundHear, get ERA() { return seasonNo() + 1; }, seasonTo, seasonFrom, seasonNo, seasonOf, seasonItems, seasonGive, seasonNext, seasonKeep, npcSeason, boutLeft, NPCS, npcHours, npcReal, npcMin, vsLine, vsRead, botCard, fundVs, fundSets, fundBots, fundFoe, recOk, duoCan, duoSet, netTotal, shieldsOf, duoBots, bookSize, PHONE, phoneWaits, pickUp, CHAPRANK, poorTrial, hunger, level, traitLevel, foodNight, bodyOf, dayHours, riderDay, extra, sleepUp, big, setEye, coTalk, brdRank, cafePay, thrOpen, fitSave, deskKeep, topRank, deskShare, things, menu, feastOk, dishGains, HABITS, BODY, tired, dull, canDo, TOOLS, TOOLAT, knows, macd, rsi, vwap, deskRead, deskSigns, deskSum, deskChance, deskBoth, mustWork, workLeft, rideTimes, rideCost, deskShown, lineAt, known, canHome, hears, canLogin, readInside, comeBack, stillHere, statement, weekOf, readWire, wireSure, learned, signs, sway, analyst, taxBill, taxOn, taxed, powerBill, homeFee, powerList, powerSum, powerDue, powerTry, signPower, workPay, dayWage, traitNeed, hoursLeft, takesHour, eat: booked('food', eat, (s, id) => id), order: booked('food', order, (s, id) => id), awards, mark, tally, rideOf, ownRide, riding, rideFee, rideDue, rideOwe, rideTerms, rideRate, gift, firstPart, clearRide: booked('ride', clearRide, (s, id) => 'l:' + id), returnGift, rideBack, canWear, wearOf, hasWear, wearHue, useWear, dyeWear, buyWear: booked('wear', buyWear, (s, id) => id), buyRide: booked('ride', buyRide, (s, id) => id), rideFull, sellRide: booked('ride', sellRide, (s, id) => 's:' + id), fixRides: booked('ride', fixRides, () => 'fee'), useRide, RIDER, riderLeft, riderFree, riderPrice, riderPick, train, setAuto, chapter, allDone, fundOpen, fundWeek, fundPays, fundValue, fundPut: booked('fund', fundPut), fundTake: booked('fund', fundTake), fundMix, meet, hiding, index, busy, planRoom, deskPlace, deskOf, deskPct, deskTop, KINDS, letsValue, letRent, letPay, saveCut, mortRate, rideRate, senseGap, senseIn, idxCap, thrPart, talkLoan, talkBill, talkLet, refinance, dayPay, dayInterest, dueIn, short: booked('trade', short), shortOf: short0, moveHome: booked('home', moveHome), canStay, sellLet: booked('home', sellLet), canLet, buyLet: booked('home', buyLet),
    RULES, ruleSources, newGame, nextDay: booked('event', nextDay), choose: booked('event', choose, s => (eventOf(s) || {}).id), choiceState, eventOf, fill, scaleCash, eventCash, payRate, payIn, payOf, fundBear, canLend, marginTop, marginRate, marginOut, loans, idxValue, idxMax, idxFree, idxLine, idxOpen: booked('trade', idxOpen), idxClose: booked('trade', idxClose), idxAdd: booked('trade', idxAdd), idxCut: booked('trade', idxCut), idxMore, mark,
    goldBuy: booked('trade', goldBuy), goldSell: booked('trade', goldSell), buy: booked('trade', buy), close: booked('trade', close), closeAll: booked('trade', closeAll), rentPlan, sellForRent: booked('trade', sellForRent), maxAdd, thrTop, canTrade, repay: booked('debt', repay), invest: booked('plan', invest), breakPlan, faceBill, faceOwn, facePrice, faceBand, faceDone, faceSeen, faceBuy: booked('face', faceBuy, (s, look) => { const l = faceBill(s, look); return l.length === 1 ? l[0].k + ':' + l[0].v : 'x' + l.length; }), lockPts, lockGap, creditScore, gradeOf, grade, tryLab, labFee, gearFee, gearNo, portalNo, buyPortal, sources, moved, fixed, tenOf, tenPts, tenNew, tenSay, skillPts, upFree, buyGear, canSpray, useSpray, coValue, peerValue, betNow, mkNow, mkValue, mkIn, mkBet, mkCapped, mkPart, mkBonus, cupFar, lotBuy, lotWin, lotSee, LOTTO, ceoMore, fundEyes, halfDay, halfLeft, fundLock, coPays, kindFee, kindCan, fundKind, nameWait, fundName, mkMost, optValue, optIn, optOf, optMost, optCan, optBuy, optDone, dtOf, dtCan, dtBuy, dtSold, dtDrop, dtCut, dtJoin, dtEnd, dealFill, dtIn, dtValue, mkCan, mkBuy, mkDone, mkSplit, mkJoin, peerIn, peerPot, peerOpen, peerShut, peerEnd, peerMost, peerBuy, peerBet, peerFree, peerDone, coOpen, coPut, coStart, coList, coAnswer, coTv, newsOf, newsCan, newsPick, pickCost, pickCash, vivRead, coDraw, fundN, fundPx, fundMove, fundLeft, fundCan, fundBegin, fundMark, fundEnd, fundSettle, fundDays, fundLocked, fundFree, fundAddCan, fundOwn, fundAdd, fundTest, coBid, coTalk, coSell, coHaggle, coQuit, coCash, coCashMost, coBonus, BONUS, coFee, coCap, coPart, coLive, coStopped, hallSee, floorOpen, hallMet, hallRisk, hallCost, hallCan, hallMove: booked('co', hallMove), club: booked('club', club), clubCan, clubGift, clubTax, clubWine, clubRest, clubTalks, clubWineCan, clubBottle: booked('club', clubBottle), PALS, PAL_TEA, palOk, palNext, palHere, canCall, meetPal, sleuth, sleuthFee, aide, aideOn, aideFee, lawyer, lawFee, needLaw, books, bookFee, dodge, dodgeFee, phoneOn, work: booked('cafe', work), shiftPay, broke, night, shut, toEvening, noShift, access, meetChair, seeLab, missionList, startTrial: booked('test', startTrial), trialPnl, startShift, setDesk, setSize, setStop, flashPick: booked('desk', flashPick), canPlay, chipsOf, chipsLeft, deskStake, deskNext: booked('desk', deskNext), deskOdds, deskSize, deskFlat, deskPart, deskBase, deskShare, buyHome: booked('home', buyHome), homeTerms, payLoan: booked('loan', payLoan), homeCost, homeValue, upgrade: booked('skill', upgrade, (s, id) => id + ':' + ((s.skills[id] || 0) + 1)), skillCost, instinct,
    guess, scan, clueText, thrChance, clueLine: s => C.posts[s.thr.post.id] ? C.posts[s.thr.post.id].clueLine : null, peekText, setCreatorPost, missionWaits, deed, missionPay, homesOwned, keepPlaying,
    worth, feet, traded, locked, tied, made, posValue, capShare, rentNow, interestNow, thrPrice, thrNext, playing, serialize, parse
  };
})();

if (typeof module !== 'undefined') module.exports = Engine;
