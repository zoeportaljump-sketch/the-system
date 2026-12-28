/* Made by tools/words.js. Do not edit. */ /* Screen code. Reads the game, draws it, sends taps to the engine. */
(function () {
  const E = Engine, C = E.C, TEST = /^(127\.0\.0\.1|localhost)$/.test(location.hostname) && /[?&]test=bank\b/.test(location.search), LIVES = 5,
    SLOT = (() => { try { const n = +localStorage.getItem('system-game-slot'); return n >= 1 && n <= LIVES ? n : 1; } catch (e) { return 1; } })(), keyOf = n => 'system-game-v1' + (n > 1 ? '-' + n : ''), // up to five lives, one save each
    KEY = TEST ? 'system-game-test' : keyOf(SLOT); // ?test=bank: a second game on this computer, your own is never touched
  const LOST = KEY + '-lost'; // a save this page could not read is kept here
  const $ = id => document.getElementById(id);
  const sheet = $('sheet'), pop = $('pop'), toastEl = $('toast');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let s, openSheet = null, saveWarned = false;
  const TONGUES = [['yue', '廣東話', 'zh-HK'], ['tw', '繁體中文', 'zh-TW'], ['cn', '简体中文', 'zh-CN'], ['en', 'English', 'en']]; // tw and cn have their own copy of this file, made by tools/words.js; index.html picks it
  let lang = window.SG_LANG || 'yue';

  /* ---------- language ---------- */
  const L = (en, yue) => lang === 'en' ? en : yue;                 // words written in this file
  const tr = x => lang !== 'en' && SG_YUE.map[x] || x;             // words from content.js and engine.js
  const sayWhy = x => tr(x).replace(/^Needs Silver Tongue (\d)$/, (m, n) => L(m, '要口才 ' + n + ' 级'));
  const BUTTONS = { 'Buy 1': '买 1 股', 'Buy half': '买一半', 'Buy max': '买到满', 'Sell half': '卖一半', 'Sell all': '全部卖', 'Short 1': '做空 1 股', 'Short half': '做空一半', 'Short max': '做空到满', 'Close half': '平仓一半', 'Close all': '全部平仓', 'Pay $100': '还 $100', 'Pay $1,000': '还 $1,000', 'Pay half': '还一半' };

  /* ---------- words and numbers ---------- */
  const esc = x => String(x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const int = n => n.toLocaleString('en-US');
  const usd = c => (c < 0 ? '-$' : '$') + int(Math.floor(Math.abs(c) / 100));
  const price = c => '$' + (c / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const signed = c => (c > 0 ? '+' : c < 0 ? '-' : '') + (Math.abs(c) < 10000 ? price(Math.abs(c)) : usd(Math.abs(c)));
  const cls = n => n > 0 ? 'up' : n < 0 ? 'down' : '';
  const pct = (a, b) => { const v = (b / a - 1) * 100; return (v > 0 ? '▲ ' : v < 0 ? '▼ ' : '') + Math.abs(v).toFixed(1) + '%'; };
  const days = n => n === 1 ? L('tonight', '今晚') : L('in ' + n + ' days', n + ' 天后');
  const shares = n => int(n) + L(n === 1 ? ' share' : ' shares', ' 股');

  const LOCK = '<svg class="lock" viewBox="0 0 11 13" aria-hidden="true"><path d="M2.500 6V4a3 3 0 0 1 6 0v2" fill="none" stroke="currentColor" stroke-width="1.600"/><path d="M0 6h11v7H0z" fill="currentColor"/></svg>';
  /* LOCKED FEATURES. Everybody sees them with a lock. They open only on the maker's own computer, until there is a way to earn them.
     To open one for everybody, take it off this list. */
  const LOCKED = ['life3', 'life4', 'life5'];
  const LOCAL = /^(127\.0\.0\.1|localhost|)$/.test(location.hostname), open = x => LOCAL || !LOCKED.includes(x);
  const lockTag = x => LOCKED.includes(x) ? ` <span class="tag locktag">${LOCK}${open(x) ? L('Locked for others', '其他人锁着') : L('Locked', '未解锁')}</span>` : '';

  /* ---------- saving ---------- */
  let leaving = false; // the page is about to load another save: this one must not write over it
  const coreOf = ({ ver, mach, left, did, fair, ...g }) => JSON.stringify(g); // the run without the notes about who opened it, when, and which hints were seen
  let lastCore = null;
  function save() {
    if (s && window.SG_VER) s.ver = window.SG_VER; // which version played last, for the Back office
    if (leaving) return;
    if (s) { const c = coreOf(s); if (lastCore !== null && c !== lastCore) s.mach = { d: window.SG_DEV || 'Other', t: Date.now() }; lastCore = c; } // only when something was really played: just opening the page does not count
    if (new Date().getHours() === 4 && document.visibilityState === 'visible') E.mark(s, 'owl'); medal(E.awards(s));
    E.stillHere(s, Date.now());
    try { localStorage.setItem(KEY, E.serialize(s)); if (sync) sync.changed(); }
    catch (e) { if (!saveWarned) { saveWarned = true; toast(L('This browser blocks saving. Progress will be lost.', '这个浏览器不能存档。进度会不见。')); } }
  }
  /* ---------- Google sign-in: the same progress on every device ---------- */
  const canSave = !TEST && SLOT <= 2 && !!(window.ONLINE_TEST || ONLINE.url) && /^http/.test(location.protocol) && window.top === window;
  const canSign = canSave && SLOT === 1; // the rich list, friends and the market follow life 1. Life 2 is only saved
  const fromGoogle = canSave && /[?&](code|error)=/.test(location.search);
  let sync = null, cloud = null, reader = null, account = { state: 'guest', user: null, savedAt: null }, online = account, // online: the save of the life being played. account: the same for life 1, a guest for life 2
     askDone = null;
  function testGame() { // chapter 2, just hired, rank 1
    const g = E.newGame(freshSeed()); g.phase = 'free'; g.debt = 0; g.day = 30; g.job = true; g.home = 'walkup'; g.lets = []; g.cash = 2000000; g.skills = { instinct: 1, nerve: 3, tongue: 1 }; g.me = { name: 'Test', look: 'm' };
    g.today.event = null; g.done = C.missions.map(m => m.id); g.did.ch2 = g.did.clock = g.did.own = true; E.signPower(g); return E.parse(E.serialize(g)) || g;
  }
  const saveWords = () => ({ saved: L('Saved online', '进度已经存到网上'), waiting: L('Saving soon', '快要存到网上'), checking: L('Signed in, connecting', '已登录，连接中'), offline: L('Not saved online. It will try again.', '还没存到网上，等一下再试'), choose: L('Two runs. Pick one.', '有两局，要选一局') })[online.state] || '';
  // The top right corner says it: words on a computer, a dot on a phone. The big button at the bottom of a phone only comes when something needs you.
  function drawAccount() { const b = $('acct'), top = $('sync'), ok = online.user && ['saved', 'waiting'].includes(online.state); b.hidden = !canSave; b.classList.toggle('calm', !online.user || !!ok || online.state === 'checking'); top.hidden = !canSave;
    if (canSave) { top.className = !online.user ? 'join' : ok || online.state === 'checking' ? 'ok' : 'bad'; const words = !online.user ? L('Sign in with Google', '用 Google 登录') : ok ? online.state === 'saved' ? L('Signed in, saved', '已登录，已同步') : L('Signed in, saving', '已登录，同步中') : saveWords(); top.title = words; top.setAttribute('aria-label', words); top.innerHTML = `${online.user ? '<i aria-hidden="true"></i>' : ''}<span class="wide">${words}</span>${online.user ? '' : `<span class="slim">${L('Sign in', '登录')}</span>`}`; }
    if (canSave) b.innerHTML = online.user ? `${L('Signed in', '已登录')}<small>${saveWords()}</small>` : `${L('Sign in with Google', '用 Google 登录')}<small>${L('Same progress on your phone and computer', '手机和电脑自动同一个进度')}</small>`; }
  const acctSheet = () => online.user ? head(L('Your account', '你的账户'), esc(online.user.name)) + `<p><b>${saveWords()}</b></p>${online.state === 'choose' ? `<button type="button" class="btn" style="width:100%" data-act="acct-choose">${L('Pick one', '选一局')}</button>` : online.state === 'offline' || online.state === 'waiting' ? `<button type="button" class="btn" style="width:100%" data-act="acct-push">${L('Save now', '马上存')}</button>` : ''}
    <p>${L('Sign in with the same Google account on your other device, and you go on from here.', '在另一台设备用同一个 Google 账户登录，就会从这里继续。')}</p><button type="button" class="btn line2" style="width:100%;margin-top:8px" data-act="acct-out">${L('Sign out', '退出登录')}</button>`
    : head(L('Sign in with Google', '用 Google 登录')) + `<p>${L('Your progress is saved online. Phone and computer follow each other.', '进度会存到网上，手机和电脑会自动跟上。')}</p><p class="fine" style="margin:0 0 12px">${L('Google will show a long address ending in supabase.co. That is normal. It is where the game keeps your progress.', '等一下 Google 会显示一串 supabase.co 网址。这是正常的，是游戏存进度的地方。')}</p><button type="button" class="btn" style="width:100%" data-act="acct-in">${L('Go to Google', '去 Google 登录')}</button>
    <p class="soft" style="margin-top:12px">${L('Kept online: your game, and the name, email and picture address of your Google online. Other players cannot open your save. The system can read it. You can delete it all in Settings at any time.', '网上会存：你的游戏进度，和你 Google 账户的名字、电子邮件和头像网址。其他玩家打不开你的存档，后台看得到。随时可以在“设置”删除。')} <a href="privacy.html" target="_blank" rel="noopener">${L('Privacy', '隐私说明')}</a></p>`;
  // Two different runs: nothing is touched until you pick
  // A guest's game lives in one browser only. Said on day 3 or later, then again after 15 more days
  function askGoogle() {
    if (!canSave || online.user || !s.me || s.day < 3 || !E.playing(s) || pop.open) return; const K = 'system-game-asked'; let at = 0; try { at = +localStorage.getItem(K) || 0; } catch (e) { return; }
    if (at && s.day >= at && s.day < at + 15) return; try { localStorage.setItem(K, s.day); } catch (e) { return; }
    show({ html: `<p class="who">${L('YOUR PROGRESS', '你的进度')}</p><h2>${L('Do not lose this', '别让进度不见了')}</h2><p class="num">${L(`Day ${s.day}, ${usd(E.worth(s))}. It is only in this browser. Clear it or change phone, and it is gone.`, `第 ${s.day} 天，${usd(E.worth(s))}。目前只存在这个浏览器，清除数据或换手机就会全部不见。`)}</p><button class="btn" data-act="acct-in">${L('Connect Google account', '链接 Google 帐号')}<small>${L('Saved online, on every device', '自动存到网络，每台设备都能玩')}</small></button><button class="btn line2" data-act="close-pop">${L('Later', '之后再说')}</button>` });
  }
  /* ---------- the top ten. Everybody who signed in is on it, after one card that says so. s.me.show: true = on it, false = said no or left, nothing = not told yet. ---------- */
  let board = null, boardAt = 0, boardSent = '';
  /* One account has one place on the list. Life 1 has it, until life 2 takes it over with a tap. me.rl: the minute a life took it, the newest one counts. */
  let otherRl = null, asking = null; // the note in the other life, null: not known yet
  const rlOf = g => (g && g.me && g.me.rl) || 0, rcOf = () => cloud || (SLOT === 2 && canSave && online.user ? reader : null), ruOf = () => account.user || (SLOT === 2 ? online.user : null);
  const heldBy = () => !otherRl && !rlOf(s) ? 1 : rlOf(s) >= (otherRl || 0) ? SLOT : 3 - SLOT, held = () => SLOT <= 2 && heldBy() === SLOT;
  const markMe = () => { if (board) for (const x of board) x.me = !!x.own && held(); };
  function knowBoard() { // looks at the other life once, here and online. False: no connection, then nothing is sent
    if (otherRl !== null) return Promise.resolve(true); if (!canSave || !online.user) return Promise.resolve(false);
    return asking = asking || (async () => { try { const n = 3 - SLOT, r = await OnlineCloud(window.ONLINE_TEST || ONLINE, localStorage, '', n).load(); otherRl = Math.max(rlOf(peekLife(n)), r ? rlOf(E.parse(r.data)) : 0); markMe(); drawBoard(); if (sheet.open && openSheet && openSheet.of === livesSheet) draw(); return true; } catch (e) { return false; } finally { asking = null; } })();
  }
  // People from the story, so there is always somebody to compare with. Shown as characters, never as players.
  // [usual worth, how wild, how much of it moves together with the market, names, who they are]
  const CAST = [
    [200000000, .006, .3, 'Mr Kwok', '郭主席', 'Owns the bank. Buys the rest slowly.', '整间银行都是他的。其他东西，他慢慢买。'],
    [80000000, .02, 1, 'Percy', 'Percy', 'Follows the market. The pigeons follow the manager.', '他跟大盘，鸽子跟他。'],
    [50000000, .004, 0, 'Mrs Fong', '方太太', 'Only rent. Rent never sleeps.', '只收租。租金不用睡觉。'],
    [30000000, .045, .5, 'Jasper', 'Jasper', 'Big bets, big sunglasses.', '下注大，墨镜更大。'],
    [20000000, .013, .8, 'Ms Tam', '谭经理', 'Careful with money, also with yours.', '对钱很小心，对你的钱也是。'],
    [12000000, .024, .6, 'Dr Lam', '林博士', 'Reads every report. Even the ones about soup.', '每份报告都看，连讲汤的那份也看。'],
    [7000000, .008, 0, 'Uncle Keung', '强叔', 'Milk tea is steady. So is this line.', '奶茶很稳，走势线也是。'],
    [2500000, .055, .4, 'Toby', 'Toby', 'Trades on what the printer says.', '复印机说买什么，他就买什么。']];
  /* Their money moves a little every day, by a dice of its own, so it changes no other roll of the game. It always comes back to the usual worth in the end. */
  const castDice = (i, d) => { let x = (s.seed ^ Math.imul(d + 1000, 0x9E3779B1) ^ Math.imul(i + 7, 0x85EBCA6B)) >>> 0; x = Math.imul(x ^ x >>> 16, 0x7feb352d); x = Math.imul(x ^ x >>> 15, 0x846ca68b); return ((x ^ x >>> 16) >>> 0) / 4294967296; };
  const castWorth = (i, d) => { const [base, wild, beta] = CAST[i], m = E.index(s), k = m.length - 1 - (s.day - d); let x = 0;
    for (let n = 0; n < 70; n++) { const j = k - n; x += Math.pow(.94, n) * (wild * (castDice(i, d - n) + castDice(i + 50, d - n) - 1) * 2.4 + (j > 0 ? beta * Math.max(-.1, Math.min(.1, m[j] / m[j - 1] - 1)) * .6 : 0)); }
    return Math.round(base * Math.exp(x) / 100) * 100; };
  const castTrack = i => Array.from({ length: Math.min(60, s.day) }, (_, n, len = Math.min(60, s.day)) => castWorth(i, s.day - len + 1 + n));
  const castNow = () => CAST.map((c, i) => ({ worth: castWorth(i, s.day), name: L(c[3], c[4]), cast: true, id: 'c' + i, role: CASTJOB[i]() }));
  let onBoard = false;
  /* The same place shows two lists: the richest people and, one tap away, the companies of real players by share price. It moves while an owner trades.
     The companies come first each time the game opens, for everybody who can see them. */
  let boardPick = '', boardTick = 0; const boardTab = () => !mkOn ? 'rich' : boardPick || (mkSee() ? 'firm' : 'rich');
  const boardTabs = () => mkOn ? `<div class="btabs" role="group" aria-label="${L('Leaderboards', '排行榜')}">${[['firm', L('Companies', '公司榜')], ['rich', L('Rich list', '富豪榜')]].map(([k, w]) => `<button type="button" data-act="board-tab" data-k="${k}" aria-pressed="${boardTab() === k}">${w}</button>`).join('')}</div>` : `<h2>${L('Richest people', '富豪榜')}</h2>`;
  const firmsUp = () => { if (!mkOn || boardTab() !== 'firm' || document.visibilityState !== 'visible') return false; if (sheet.open) return !!sheet.querySelector('.richapp'); const r = $('board').getBoundingClientRect(); return r.height > 0 && r.top < innerHeight && r.bottom > 0; }; // only while somebody can see it
  const firmTick = () => { if (boardTab() !== 'firm' || boardTick) return; boardTick = setTimeout(() => { boardTick = 0; if (firmsUp()) drawBoard(); }, 700); };
  function firmList() {
    if (!mkSee()) return `<p class="soft">${SLOT === 2 ? L('The companies of real players are in life 1.', '玩家的公司在人生 1 才有。') : L('Sign in to see the companies of real players, with live prices.', '登录就能看到真人玩家的公司和实时股价。')}</p>${SLOT === 2 || !canSave || online.user ? '' : `<button type="button" class="btn line2" data-act="acct-in">${L('Sign in with Google', '用 Google 登录')}</button>`}`;
    mkOld(); if (!mk.funds) { if (mk.state !== 'down' && !mk.firmAsk) { mk.firmAsk = true; setTimeout(() => mkSync(), 0); } return `<p class="soft">${mk.state === 'down' ? L('No connection. It will try again.', '连不上网，等一下会再试。') : L('One moment', '请稍候')}</p>`; }
    const l = mk.funds.map(f => ({ f, px: mkAirOf(f) || +f.price })).sort((a, b) => !+a.f.rounds - !+b.f.rounds || b.px - a.px); if (!l.length) return `<p class="soft">${L('No company yet.', '还没有公司上市。')}</p>`;
    return `<ol class="num firms">${l.map(({ f, px }, i) => { const air = mkAirOf(f), m = air ? px / f.price - 1 : mkLast(f), k = rkOf(f); return `<li class="${i < 3 && +f.rounds ? `top${i + 1} ` : ''}${f.mine ? 'mine' : ''}"><b>${i + 1}</b><i class="rkpic" aria-hidden="true">${Ranks.chip(k, 44, f.rounds)}</i><span><button type="button" class="whois" data-act="who-fund" data-id="${f.id}">${esc(f.firm)}</button>${f.busy ? onAir() : ''}<small>${RKN[k]} · ${manOf(f)}</small></span><b class="fpx${air ? ' airpx' : ''}">${mkPx(px)}<small class="${cls(Math.round(m * 1000))}">${coPct(m)}</small></b></li>`; }).join('')}</ol><p class="soft firmnote">${L('Every company is run by a real player. Ranked by share price, live while the CEO trades.', '每家公司都由真人玩家经营。按股价排名，CEO 开盘时会实时跳动。')}</p>`;
  }
  function drawBoard() {
    const el = $('board'); el.hidden = false;
    if (boardTab() === 'firm') {
      const html = `${boardTabs()}<div class="list">${firmList()}<button type="button" class="quit all" data-act="phone-rich" hidden>${L('See all', '看全部')}</button></div>`; if (el.dataset.was === html && el.querySelector('.btabs')) return; el.dataset.was = html; el.innerHTML = html; fitBoard(); // the same as before: nothing to draw
      if (sheet.open && sheet.querySelector('.richapp')) { const y = sheet.scrollTop; sheet.innerHTML = openSheet(); sheet.scrollTop = y; } return;
    }
    delete el.dataset.was;
    const on = ruOf() && s.me && s.me.show && board && board.some(r => r.me), real = board || [], cast = castNow(); onBoard = !!on;
    const rows = [...real, ...cast, ...(on ? [] : [{ worth: E.worth(s), name: s.me ? s.me.name : L('You', '你'), day: s.day, me: true, ghost: true }])].sort((a, b) => b.worth - a.worth);
    const others = real.filter(r => !r.me), last = others.length === 10 || others.length >= 100 ? others[others.length - 1].worth : -1; // the server sends 10 or 100 players at most, so below them your place is a guess
    const place = (r, i) => r.me && on ? int(r.place + cast.filter(c => c.worth > r.worth).length) : (r.me && r.worth < last ? '≈' : '') + int(i + 1);
    const line = (r, i) => `<li class="${!r.cast && !r.ghost && r.place < 4 ? 'top' + r.place + ' ' : ''}${r.me ? 'mine' : ''}${r.ghost ? ' ghost' : ''}${r.cast ? ' cast' : ''}"><b>${place(r, i)}</b><i class="pfp" data-k="${r.cast ? r.id : r.me ? 'me' : 'p' + r.place}"></i><span><button type="button" class="whois" data-act="rich-who" data-k="${r.cast ? r.id : r.me ? 'me' : 'p' + r.place}">${esc(r.name)}</button><small>${r.ghost ? L('Only you see this line', '只有你自己看得到') : r.cast ? r.role : L('Day ', '第 ') + int(r.day) + L('', ' 天')}</small></span><b>${usd(r.worth)}</b></li>`;
    el.innerHTML = `${boardTabs()}<div class="list"><ol class="num">${rows.map(line).join('')}</ol>
      ${!board || !(cloud || rcOf()) || on ? '' : `<button type="button" class="btn line2" data-act="board-ask">${L('Show me to everybody', '我要上榜')}</button>`}<button type="button" class="quit all" data-act="phone-rich" hidden>${L('See all', '看全部')}</button></div>`;
    fitBoard();
    if (sheet.open && sheet.querySelector('.richapp')) sheet.innerHTML = openSheet();
  }
  /* ---------- tap a name on the list: who it is, and their last 30 days ---------- */
  const pagesOn = !!(window.ONLINE_TEST || ONLINE).pages; let richWho = null, whoFrom = null, pages = null, pagesAt = 0; // pages: what other players show, see account/pages.sql
  const CASTLIFE = [['peak', 'hyper'], ['sea', 'sports'], ['sea', 'hatch'], ['sea', 'racer'], ['sea', 'hatch'], ['walkup', 'bike'], ['walkup', 'moped'], ['', 'zapp']]; // home and ride of the eight characters
  // How somebody looks, in one short line: m or f, then top, hat, extra, then their three colours, then the bank's money. See account/looks.sql. Anything unknown is left out.
  let looks = null;
  const CASTLOOK = ['m|suit|topper|chain|6|||||rays|goldline|palace|1||vault', 'm|shirt|straw|specs|5|||||chart||circuit|||harbour', 'f|leather||shades|4|||||dots|line|roses|7|5|sakura', 'm|hawaii|cap|shades|1|0||||city||neon|||rain', 'f|suit||specs|2|||||glow|double||4|5', 'f|shirt||specs|7|||||glow||wood|3|', 'm|tee|||5|||||glow||pearls|0||dusk', 'm|hoodie||phones|3|||||flat|dash||2|5'];
  const lookLine = () => { const on = s.wear.on, k = ['top', 'hat', 'ext'].map(z => on[z] || ''); return [s.me && s.me.look === 'f' ? 'f' : 'm', ...k, ...k.map(id => id && E.wearOf(id).hue !== undefined ? E.wearHue(s, id) : ''), ...(s.job ? [Math.round(E.deskSize(s) / 100), Math.round((E.deskSize(s) - E.deskFlat(s)) / 100)] : ['', '']), ...picLine()].join('|'); };
  // The picture around the person: background, border, frame, and the colours of the first two. Left out when there is none
  const picLine = () => { const on = s.wear.on, hue = id => id && E.wearOf(id).hue !== undefined ? E.wearHue(s, id) : ''; return on.bg || on.edge || on.frame || on.page ? [on.bg, on.edge, on.frame, hue(on.bg), hue(on.edge), on.page] : []; };
  // Their place on the rich list, counted the same way as the list itself
  const richRow = w => { if (!w.rank) return ''; const n = +w.rank + castNow().filter(c => c.worth > w.worth).length; return `<p class="whojob num">${L('Rich list', '富豪榜')}<b>${L(`No. ${int(n)}`, `第 ${int(n)} 名`)}</b></p>`; };
  // Their listed fund: badge, place in the market, price. A tap opens it
  const whoFund = w => w.fid ? mkFind(w.fid) || null : !w.firm || w.two || w.own ? null : (mk.funds || []).find(f => w.me ? f.mine : f.who === w.name && f.firm === w.firm) || null;
  const whoCard = w => { const f = whoFund(w); if (!f) return ''; const up = f.price / +f.hist[0] - 1, px = mkAirOf(f) || f.price; return `<button type="button" class="whofund rk-${rkOf(f)}" data-act="who-fund" data-id="${f.id}">${Ranks.chip(rkOf(f), 92, f.rounds)}<span class="wf"><small>${L('', '基金市场，')}${RKN[rkOf(f)]}</small><b>${esc(f.firm)}</b><em class="num">${L(`No. ${mkSeat(f)}`, `第 ${mkSeat(f)} 名`)}</em></span><span class="wp num"><b>${mkPx(px)}</b></span><span class="wn num"><i>${L('Since listing', '上市至今')}<b>${coPct(up)}</b></i><i>${L('Sessions', '上市')}<b>${int(f.rounds)}${L('', ' 个时段')}</b></i><i>${L('Holders', '股东')}<b>${int(f.holders)}${L('', ' 人')}</b></i></span></button>`; };
  const readLook = line => { const z = String(line || '').split('|'); if (z.length < 7 || !['m', 'f'].includes(z[0])) return null; const on = {}, hue = {};
    ['top', 'hat', 'ext'].forEach((slot, i) => { const x = E.wearOf(z[i + 1]); on[slot] = x && x.slot === slot ? x.id : slot === 'top' ? 'hoodie' : ''; const y = E.wearOf(on[slot]); if (y && y.hue !== undefined) hue[y.id] = z[i + 4] !== '' && C.hues[+z[i + 4]] ? +z[i + 4] : y.hue; }); ['bg', 'edge', 'frame'].forEach((slot, i) => { const x = E.wearOf(z[i + 9]); on[slot] = x && x.slot === slot && !x.place ? x.id : ''; if (on[slot] && x.hue !== undefined) hue[x.id] = z[i + 12] !== undefined && z[i + 12] !== '' && C.hues[+z[i + 12]] ? +z[i + 12] : x.hue; });
    const y = E.wearOf(z[14]); on.page = y && y.slot === 'page' ? y.id : '';
    return { sex: z[0], on, hue }; };
  // The first three real players get a frame nobody can buy. It follows the place, never what a browser says
  const TOP3 = ['', 'first', 'second', 'third'], myPlace = () => { const r = ruOf() && s.me && s.me.show && (board || []).find(x => x.me); return r ? +r.place : 0; };
  const portrait = (on, hueOf, place) => { const c = id => id && E.wearOf(id).hue !== undefined ? C.hues[hueOf(id)] : '', frame = TOP3[place] || on.frame; return Portrait.draw({ bg: on.bg, bgHue: c(on.bg), edge: on.edge, edgeHue: c(on.edge), frame }, model(on, on.hat === 'topper' ? '-45 71 90 108' : on.hat === 'crown' ? '-43 77 86 103.2' : '-41 84 82 98.4', hueOf), TOP3[place] ? 'top3 ' + TOP3[place] : ''); };
  const facePic = (line, place = 0) => { const w = readLook(line); if (!w) return ''; const say = Object.values(w.on).filter(Boolean).map(id => (w.hue[id] === undefined ? '' : HUES()[w.hue[id]] + L(' ', '')) + tr(E.wearOf(id).name)).join(L(', ', '、'));
    return `<div class="whoface is-${w.sex}" role="img" aria-label="${w.sex === 'f' ? L('Woman', '女') : L('Man', '男')}${L(', wearing ', '，穿着')}${esc(say)}">${portrait(w.on, id => w.hue[id], place)}</div>`; };
  const PAGE_DAYS = 30; // how many days the online table takes for one page
  const myTrack = (n = PAGE_DAYS) => { const h = s.track.w.slice(-n); h[h.length - 1] = E.made(s); return h.map(v => Math.max(0, Math.min(1e14, Math.round(v)))); };
  const myPage = () => { const h = myTrack(), ride = E.riding(s); return { p_from: s.day - h.length + 1, p_points: h, p_home: s.home || '', p_ride: ride ? ride.id : '', p_job: s.job ? s.desk.rank : -1, p_firm: s.co ? s.co.name : '', p_cups: Object.keys(s.ach || {}).length }; };
  const whoData = () => {
    if (!richWho) return null;
    // From the fund market: 'f' and the fund. His line on the rich list, or only his name when he is not on it
    let at = richWho; if (at[0] === 'f') { const f = mkFind(at.slice(1)); if (!f) return null; if (f.mine) at = 'me'; else { const l = (board || []).filter(r => !r.me && r.name === f.who && ((looks || []).find(x => +x.place === +r.place) || {}).life !== 2), r = l.length < 2 ? l[0] : l.find(r => ((pages || []).find(c => +c.place === +r.place) || {}).firm === f.firm); if (!r) return { fid: f.id, name: f.who, worth: null, real: true, own: false, two: false, firm: f.firm, sub: L('Player', '玩家') }; at = 'p' + r.place; } }
    if (richWho[0] === 'c') { const i = +richWho.slice(1), h = castTrack(i); return { ...castNow()[i], h, from: s.day - h.length + 1, sub: L('Character', '游戏角色'), line: L(CAST[i][5], CAST[i][6]), home: CASTLIFE[i][0], ride: CASTLIFE[i][1], job: -1, look: CASTLOOK[i] }; }
    if (at === 'me') { const m = myPage(), h = myTrack(400); return { name: s.me ? s.me.name : L('You', '你'), worth: E.worth(s), h, from: s.day - h.length + 1, me: true, sub: L('This is you', '这是你'), home: m.p_home, ride: m.p_ride, job: m.p_job, firm: m.p_firm, cups: m.p_cups, look: lookLine(), rank: myPlace() }; }
    const r = (board || []).find(x => 'p' + x.place === at), c = r && (pages || []).find(x => +x.place === +r.place), open = c && Array.isArray(c.points);
    return r ? { ...(richWho[0] === 'f' ? { fid: richWho.slice(1) } : {}), rank: +r.place, name: r.name, worth: +r.worth, h: open ? c.points.map(Number) : null, from: open ? +c.first_day : 1, real: true, place: +r.place, bond: c ? c.bond : null, own: r.own, two: ((looks || []).find(x => +x.place === +r.place) || {}).life === 2, sub: (r.own ? L('Your other life, day ', '你的另一个人生，第 ') : L('Player, day ', '玩家，第 ')) + int(r.day) + L('', ' 天'), ...(open ? { home: c.home, ride: c.ride, job: +c.job, firm: c.firm, cups: +c.cups, look: ((looks || []).find(x => +x.place === +r.place) || {}).look } : {}) } : null;
  };
  const eyeBtn = () => !pagesOn || !ruOf() || !held() || !s.me || !s.me.show ? '' : `<button type="button" class="btn line2 wide eye" data-act="page-show" aria-pressed="${!!s.me.page}">${L('Others can see my page: ', '别人看得到我的个人页：')}${s.me.page ? L('yes', '开') : L('no', '熄')}<small>${L('Look, chart, home, ride, job, company, achievements', '造型、走势图、家、车、职位、公司、成就')}</small></button>`;
  // Add a friend from the list. What they see is the same request as with a code
  let bondNow = {}; // what a tap just did, until the list says the same
  const bondBtn = w0 => { const now = bondNow[w0.name + '|' + w0.place], w = now && w0.bond !== 'friend' ? { ...w0, bond: now } : w0; return bondBtnOf(w); };
  const bondGrey = (icon, word) => `<button type="button" class="btn bond wait" disabled>${icon}${word}</button>`;
  const bondBtnOf = w => SLOT > 1 || w.own || w.two || !w.real || !pagesOn || !chatOn || !pages ? '' : !account.user ? `<button type="button" class="btn bond" data-act="open-acct">${L('Sign in to add', '登录加朋友')}</button>` : w.bond === 'friend' ? `<span class="bond soft">${L('Your friend', '你的朋友')} ✓</span>` : w.bond === 'busy' ? bondGrey('<i class="spin" aria-hidden="true"></i>', L('Sending', '发送中')) : w.bond === 'asked' ? bondGrey('✓ ', L('Pending', '等待接受')) : w.bond === 'open' || w.bond === 'asks' ? `<button type="button" class="btn bond" data-act="bond-add">${w.bond === 'asks' ? L('Say yes', '答应做朋友') : L('+ Add friend', '+ 加朋友')}</button>` : `<span class="bond soft">${L('Does not use messages', '还没开“消息”')}</span>`;
  const lifeRows = w => { const home = C.homes.find(x => x.id === w.home), ride = C.rides.find(x => x.id === w.ride), row = (k, v) => `<div><dt>${k}</dt><dd>${v}</dd></div>`;
    return `<div class="wholife"><span class="pic">${Room.picture(lookOf(home ? home.id : ''))}<em>${home ? tr(home.name) : L('Rented room', '租屋')}</em></span>${ride ? `<span class="wride"><svg viewBox="-76 134 152 84" aria-hidden="true">${Town.rideArt(ride.id)}</svg><em>${tr(ride.name)}</em></span>` : ''}</div>
      ${w.cast ? '' : `<dl class="whodl">${row(L('Achievements', '成就'), `<span class="num">${Math.max(0, Math.min(C.achievements.length, w.cups || 0))}/${C.achievements.length}</span>`)}</dl>`}`; };
  const whoCut = w => { const n = Math.min(w.h.length, span > 30 ? 9999 : span + 1); return { h: w.h.slice(-n), from: w.from + w.h.length - n }; }; // the days picked above the chart
  // What they do for a living: the seat at the bank, else their own company. Characters carry it in their own line of work
  const CASTJOB = [() => L('Chairman of the bank', '银行主席'), () => L('Fund manager', '基金经理'), () => L('Landlord', '房东'), () => L('Bank trader', '银行交易员'), () => L('Bank manager', '银行经理'), () => L('Head of research', '研究部主管'), () => L('Cafe owner', '茶餐厅老板'), () => L('Bank clerk', '银行职员')];
  const jobOf = w => w.real && w.home === undefined ? '' : richWho[0] === 'c' ? CASTJOB[+richWho.slice(1)]() : C.desk.ranks[w.job] ? tr(C.desk.ranks[w.job]) + L(' at the bank', '（银行）') : w.firm ? L('Company CEO', '公司 CEO') : L('No job yet', '还没有工作');
  // The picture behind the whole page. The style lives inside the page, so it goes when the page goes
  const pageOf = w => { const x = readLook(w.look), id = x && x.on.page; return id ? ` data-page="${id}"><style>#sheet:has(.whobox[data-page]) { background-image: url("${Scenes.url(id)}"); }</style` : ''; };
  const whoSheet = () => { const w = whoData(); if (!w) return richSheet();
    const h = w.h && whoCut(w).h, first = h && h.length > 1 ? h[0] : 0, grown = first ? h[h.length - 1] / first - 1 : 0;
    return head(esc(w.name), w.sub + (whoFund(w) && !mk.noLamp ? ` <span class="wlamp ml-${lampOf(whoFund(w).id)}">${here.word(lampOf(whoFund(w).id))}</span>` : '')) + `<div class="whobox"${pageOf(w)}><div class="whohead"><div class="whotop">${facePic(w.look, w.rank)}<div>${whoFund(w) ? `<p class="whojob whotitle rk-${rkOf(whoFund(w))}">${L('Title', '称号')}<b>${RKT[rkOf(whoFund(w))]}</b></p>` : ''}${jobOf(w) ? `<p class="whojob">${L('Occupation', '职业')}<b>${jobOf(w)}</b></p>` : ''}${richRow(w)}${w.firm && !whoFund(w) ? `<p class="whojob">${L('Own company', '自己的公司')}<b>${esc(String(w.firm).slice(0, 12))}</b></p>` : ''}${w.line ? `<p>${w.line}</p>` : ''}</div></div><div class="num whonum">${w.worth === null ? '' : `<span>${L('Total worth', '总资产')}<b>${usd(w.worth)}</b></span>`}${first ? `<span>${L(`Last ${h.length - 1} days`, `过去 ${h.length - 1} 天`)}<b class="${cls(grown)}">${pct(first, h[h.length - 1])}</b></span>` : ''}${w.worth === null ? '' : bondBtn(w)}</div></div>${whoCard(w)}
      ${h ? duo((h.length > 1 ? spanBtns() : '') + chart('who'), lifeRows(w)) : `<p class="soft">${!pagesOn ? L('Pages of real players are coming soon.', '真人玩家的个人页即将开放。') : pages ? L('This player keeps the rest private.', '这位玩家没有公开个人页。') : L('Loading...', '加载中…')}</p>`}${h && w.real && h[h.length - 1] > w.worth ? `<p class="soft">${L('The chart also counts debt already paid back.', '走势图已经算进还掉的债。')}</p>` : ''}${w.me ? eyeBtn() + lampBtn() : ''}
      ${richWho[0] === 'f' ? `<button type="button" class="btn line2 wide" data-act="who-back">${L('Back to the fund market', '返回基金市场')}</button>` : `<button type="button" class="btn line2 wide" data-act="phone-rich">${L('Back to the rich list', '返回富豪榜')}</button>`}</div>`; };
  const whoOpen = () => sheet.open && openSheet && openSheet.of === whoSheet;
  async function loadPages(now) {
    if (!pagesOn || !(cloud || reader) || (!now && Date.now() - pagesAt < 60000)) return; pagesAt = Date.now();
    try { await loadBoard(true); [pages, looks] = await Promise.all([(cloud || reader).pages(), (cloud || reader).looks().catch(() => looks)]); } catch (e) { pagesAt = 0; pages = pages || []; }
    if (whoOpen() || sheet.open && openSheet && openSheet.of === richSheet) draw();
  }
  async function bondAdd() {
    const w = whoData(); if (!w || !w.real || chat.acting) return; if (!s.me) return askMe();
    if (!chatYes()) { chatGo(); return toast(L('Start messages first, then add friends.', '先打开消息，就能加朋友。')); }
    const k = w.name + '|' + w.place, say = v => { if (v) bondNow[k] = v; else delete bondNow[k]; if (whoOpen()) draw(); };
    chat.acting = true; say('busy');
    try { chat.code = await cloud.chat('open', { p_name: s.me.name }); chat.name = s.me.name; const r = await cloud.chat('add_top', { p_place: w.place, p_name: w.name }); say(r === 'friends' ? 'friend' : 'asked'); toast(r === 'friends' ? L('You are friends now.', '你们是朋友了。') : L('Asked. Wait for a yes.', '已经问了，等对方答应。')); }
    catch (e) { say(''); e.code === 'PT404' ? toast(L('The list just changed. Try again.', '排行榜刚刚变了，再按一次。')) : chatErr(e); }
    chat.acting = false; await loadPages(true); chatLoad(true);
  }
  // Everybody on the list shows their page unless they hide it. Players who were on the list before are told first, and nothing is sent until they have seen that.
  async function sendPage() { if (pagesOn && rcOf() && ruOf() && held() && s.me && s.me.show && s.me.page) { await rcOf().share(myPage()); lookSent = ''; await sendLook(); } }
  let lookSent = '';
  async function sendLook() { const line = lookLine(); if (line === lookSent || !(pagesOn && rcOf() && ruOf() && held() && s.me && s.me.show && s.me.page)) return; lookSent = line; const cloud = rcOf(); try { try { await cloud.look(line); } catch (e) { if (e.status !== 422 && e.status !== 400) throw e; await cloud.look(line.split('|').slice(0, 9).join('|')); } if (SLOT === 2 || s.me.rl) await cloud.life(SLOT); } catch (e) { if (e.status !== 404) lookSent = ''; } } // nothing is kept until account/looks.sql ran
  function askPage() { if (!pagesOn || !ruOf() || !s.me || !s.me.show || s.me.page !== undefined || askedPage) return; askedPage = true;
    show({ html: `<p class="who">${L('RICH LIST', '富豪榜')}</p><h2>${L('You now have a page on the list', '你在富豪榜有个人页了')}</h2><p>${L('New: tap a name to see their look, last 30 days, home, ride, job, company and achievements. Others can see yours as well.', '新功能：按名字就看得到那个人的造型、最近 30 天走势图、家、车、职位、公司和成就。别人也会看到你的。')}</p><p>${L('You can change it in Settings at any time.', '随时可以在“设置”改。')}</p><button class="btn" data-act="page-yes">${L('Got it', '知道了')}</button><button class="btn line2" data-act="page-no">${L('Hide mine', '把我的页藏起来')}</button>`, closed: () => { if (s.me && s.me.show && s.me.page === undefined) setPage(true); } }); }
  let askedPage = false;
  async function setPage(on) { const cloud = rcOf(), was = s.me.page; s.me.page = on; save();
    try { if (on) await sendPage(); else { await cloud.look('').catch(e => { if (e.status !== 404) throw e; }); await cloud.share(null); } pagesAt = 0; } catch (e) { s.me.page = was; save(); draw(); return toast(L('No connection. Try again later.', '连不上网，晚点再试。')); }
    draw(); toast(on ? L('Others can see your page.', '别人看得到你的个人页了。') : L('Your page is hidden.', '你的个人页已经藏起来。')); }
  // On a computer the page never scrolls: the list shows as many people as there is room for, and always you
  const roomy = matchMedia('(min-width: 760px) and (min-height: 480px)'), broad = matchMedia('(min-width: 1240px)'), tall = matchMedia('(min-height: 1010px)');
  // A computer never scrolls: a small window shows everything a little smaller
  function fitWindow() { document.documentElement.style.setProperty('--z', roomy.matches ? Math.max(.6, Math.min(1, innerWidth / 1024, innerHeight / 640)).toFixed(3) : 1); }
  fitWindow(); addEventListener('resize', fitWindow);
  // The last step for a box that still has too much in it
  const shrink = el => { for (let z = 95; z >= 60 && el.scrollHeight > el.clientHeight + 1; z -= 5) for (const x of el.children) x.style.zoom = z / 100; };
  // The same for a window on top: down to three quarters. What is longer than that is a real list, and stays readable
  const kids = z => { for (const x of sheet.children) x.style.zoom = z; };
  function fitSheet() {
    if (!sheet.open || Stake.wait(fitSheet)) return; kids(''); if (!roomy.matches || sheet.scrollHeight <= sheet.clientHeight + 1) return;
    const y = sheet.scrollTop; for (let z = 96; z >= 72; z -= 4) { kids(z / 100); if (sheet.scrollHeight <= sheet.clientHeight + 1) return; }
    kids(''); sheet.scrollTop = y;
  }
  new MutationObserver(fitSheet).observe(sheet, { childList: true, subtree: true, attributes: true, attributeFilter: ['open', 'hidden'] }); addEventListener('resize', fitSheet);
  function fitBoard() {
    const el = $('board'), li = [...el.querySelectorAll('li')], all = el.querySelector('.all'), box = el.querySelector('.list'); if (!box || !all) return;
    li.forEach(x => { x.hidden = false; }); all.hidden = true; if (!el.offsetHeight) return;
    if (li.length > 11) { all.hidden = false; li.forEach((x, i) => { x.hidden = i > 9 && !x.classList.contains('mine'); }); } // the top ten and you, the rest is in the window
    if (!roomy.matches) return;
    const over = () => box.scrollHeight > box.clientHeight + 1; if (!over()) return; all.hidden = false;
    for (let i = li.length - 1; i > 0 && over(); i--) if (!li[i].classList.contains('mine')) li[i].hidden = true;
  }
  new ResizeObserver(fitBoard).observe($('board'));
  // The same for money, news and missions: when there is no room, they get smaller step by step (class t1 to t5 on the box)
  function fitRight() {
    const el = $('right'); el.className = ''; for (const x of el.children) x.style.zoom = ''; if (!roomy.matches || document.body.classList.contains('pc')) return;
    for (let i = 1; i < 6 && el.scrollHeight > el.clientHeight + 1; i++) el.classList.add('t' + i);
    shrink(el); fitHold();
  }
  function fitHold() { const el = $('hold'); for (const x of el.children) x.style.zoom = ''; if (roomy.matches && !document.body.classList.contains('pc')) shrink(el); }
  new ResizeObserver(fitHold).observe($('hold'));
  { const o = new ResizeObserver(fitRight); ['right', 'stats', 'feed', 'daily', 'missions'].forEach(id => o.observe($(id))); }
  /* The stock site on a computer is one screen, nothing to scroll. The parts move into columns, and a column without room gets smaller step by step (class k1 to k7). */
  const COLS = { wide: [['shut', 'market'], ['board'], ['feed', 'daily', 'missions'], ['hold', 'perf']], low: [['shut', 'market'], ['board'], ['feed', 'daily', 'missions'], ['hold', 'perf']], mid: [['shut', 'market', 'hold'], ['board'], ['feed', 'daily', 'missions', 'perf']] };
  const cols = [0, 1, 2, 3].map(i => { const e = document.createElement('div'); e.className = 'pcol'; e.dataset.n = i; return e; }); let laid = '';
  function layDesk() {
    const want = !document.body.classList.contains('pc') || !roomy.matches ? '' : broad.matches ? tall.matches ? 'wide' : 'low' : 'mid', main = document.querySelector('main');
    if (want !== laid) {
      laid = want; document.body.dataset.cols = want;
      if (want) COLS[want].forEach((ids, i) => { main.append(cols[i]); cols[i].append(...ids.map($)); });
      else { $('right').append(...['feed', 'daily', 'missions'].map($)); $('side').append(...['hold', 'perf', 'board'].map($)); main.append(...['shut', 'market'].map($)); }
      ['shut', 'market', 'feed', 'daily', 'missions', 'hold', 'perf', 'board'].forEach(id => { $(id).style.zoom = ''; });
      cols.forEach((e, i) => { if (!want || i >= COLS[want].length) e.remove(); });
    }
    if (want) { cols.forEach(fitCol); fitBoard(); }
  }
  function fitCol(el) { el.className = 'pcol'; for (const x of el.children) x.style.zoom = ''; for (let i = 1; i < 8 && el.scrollHeight > el.clientHeight + 1; i++) el.classList.add('k' + i); shrink(el); }
  addEventListener('resize', layDesk);
  async function loadBoard(now) {
    if (!(cloud || reader) || (!now && Date.now() - boardAt < 5 * 60000)) return;
    boardAt = Date.now();
    try { const r = await (cloud || reader).board(); board = !Array.isArray(r) ? null : r.map(x => ({ ...x, own: !!(x.me && rcOf()) })); markMe(); } catch (e) { /* keeps the last one */ }
    drawBoard();
  }
  // Runs after your progress was saved online: once per new day, or when your name changed
  // Nothing is sent before this card was closed. "No" is kept, and nobody who left is put back
  let askedBoard = false;
  function askBoard() {
    if (askedBoard || (coach.on && s.day < 3) || Opening.on) return; // the arrow for the bank can stay on for weeks
    askedBoard = true; let seen = false;
    show({ run: () => { seen = true; }, html: `<p class="who">${L('RICH LIST', '富豪榜')}</p><h2>${L('You are on the rich list', '你上了富豪榜')}</h2><p>${L('Everybody can see your player name, total worth and day, and your page: look, last 30 days, home, ride, job, company and achievements.', '所有人都会看到你的游戏名、总身家和玩到第几天，还有你的个人页：造型、最近 30 天走势图、住家、车、职位、公司和成就。')}</p><p class="soft">${L('Never your Google name or email. You can leave at any time in Settings.', '不会看到你的 Google 名字和邮箱。你随时可以在“设置”退出。')}</p><button class="btn" data-act="close-pop">${L('Good', '好')}</button><button class="btn line2" data-act="board-no">${L('Leave me out', '不上榜')}</button>`, closed: () => { if (!seen) { askedBoard = false; return; } if (s.me && s.me.show === undefined && ruOf()) joinBoard(true); } });
  }
  let joinBusy = false; // a save in the middle of it must not send the same line first
  async function joinBoard(quiet) { if (joinBusy) return { status: 0 }; joinBusy = true; try { return await joinNow(quiet); } finally { joinBusy = false; } }
  async function joinNow(quiet) {
    const back = s.me.rl; // the other life has the place: it goes off first, so nothing of it stays behind
    if (!quiet) { if (!await knowBoard()) return { status: 0 }; if (!held()) { try { await rcOf().leave(); } catch (e) { return e; } board = (board || []).filter(x => !x.own); s.me.rl = Math.max(Math.floor(Date.now() / 6e4), (otherRl || 0) + 1); delete s.me.two; save(); markMe(); } }
    if (quiet) { s.me.show = true; save(); } // the yes is kept: without a connection it goes out with the next save
    boardSent = ''; await sync.push(); const r = await sendBoard(true);
    if (r === true) { s.me.show = true; if (pagesOn && s.me.page === undefined) s.me.page = true; if (s.me.page) sendPage().catch(() => {}); save(); drawBoard(); }
    else if (quiet && r.status === 422) delete s.me.show, save(), toast(L('Please pick another name first.', '这个名字不能用，先改一个。'));
    if (r !== true && !quiet && s.me.rl !== back) { if (back) s.me.rl = back; else delete s.me.rl; save(); markMe(); loadBoard(true); } // refused: the other life takes its place again
    return r;
  }
  async function sendBoard(joining) {
    const net = rcOf(); if (!net || !ruOf() || !s.me) return true;
    if (!joining) { if (joinBusy || !await knowBoard() || joinBusy) return true; const two = SLOT === 1 && !held(); if (two !== !!s.me.two) { if (two) s.me.two = true; else delete s.me.two; save(); } if (!held()) return true; } // two: for the back office
    if (!joining && s.me.show === undefined) { askBoard(); return true; } if (!(joining || s.me.show)) return true;
    const key = s.day + s.me.name; if (key === boardSent) return true;
    const before = boardSent; boardSent = key;
    try { await net.join(s.me.name, Math.max(0, E.worth(s)), s.day); if (!joining) { await sendPage().catch(() => {}); askPage(); } await loadBoard(true); return true; } catch (e) { boardSent = before; return e; }
  }
  /* Two devices went on by themselves. Both runs are named after their device, the one played last is chosen, and nothing is deleted before the button below. */
  const devName = d => ({ 'Android tablet': L('Android tablet', 'Android 平板'), Windows: L('Windows PC', 'Windows 电脑'), Linux: L('Linux PC', 'Linux 电脑'), Other: '' })[d] ?? String(d || '');
  let two = null;
  const drawTwo = () => { const n = two.runs.find(x => x.k === two.k), o = two.runs.find(x => x.k !== two.k);
    pop.querySelector('.tworuns').innerHTML = two.runs.map(x => `<button type="button" role="radio" aria-checked="${x.k === two.k}" data-act="two-look" data-k="${x.k}"><i></i><span><b>${esc(x.name)}${x.k === 'mine' ? `<em>${L(' (this device)', '（这台设备）')}</em>` : ''}</b><span class="num">${L(`Day ${x.day}, `, `第 ${x.day} 天，`)}${usd(x.worth)}</span>${x.at ? `<small class="num">${L('Last played: ', '最后玩：')}${chatDay(x.at)} ${new Date(x.at).toTimeString().slice(0, 5)}</small>` : ''}</span></button>`).join('');
    pop.querySelector('.twogo').innerHTML = `${L(`Go on with ${esc(n.name)}`, `继续玩 ${esc(n.name)} 那局`)}<small class="num">${L(`Deletes: ${esc(o.name)}, day ${o.day}`, `会删除：${esc(o.name)}，第 ${o.day} 天`)}</small>`; };
  const pickRun = (mine, online) => new Promise(done => { askDone = done; const me = devName(window.SG_DEV) || L('This device', '这台设备'), there = online.mach ? devName(online.mach.d) : '';
    const runs = [{ ...mine, k: 'mine', name: me }, { ...online, k: 'online', name: !there ? L('Other device', '另一台设备') : there === me ? L(`Other ${there}`, `另一台 ${there}`) : there }].map(x => ({ ...x, at: x.mach ? x.mach.t : 0 }));
    const best = runs[0].at && runs[1].at ? runs[1].at > runs[0].at : online.day !== mine.day ? online.day > mine.day : online.worth > mine.worth;
    show({ html: `<p class="who">${L('YOUR TWO DEVICES DIFFER', '两台设备进度不同')}</p><h2>${L('Which run do you go on with?', '要继续哪一局？')}</h2><p>${L('You played on two devices separately, and only one run can stay. Both devices will use the one you choose. The other is deleted for good.', '你在两台设备各自玩过，只能留一局。选了的那局，两台设备都会用。另一局会永久删除。')}</p><div class="tworuns" role="radiogroup"></div><button type="button" class="btn twogo" data-act="pick-run"></button>`, run: () => { two = { runs, k: best ? 'online' : 'mine' }; drawTwo(); pop.querySelector('.tworuns [aria-checked="true"]').focus({ focusVisible: false }); }, closed: () => { askDone = null; done(null); } }); });
  function startAccount() {
    drawAccount(); if (!canSave) { if (!TEST && ONLINE.url && /^http/.test(location.protocol)) { reader = OnlineCloud(ONLINE, localStorage, location.origin + location.pathname); loadBoard(true); } return; } // the other lives only look at the rich list
    const net = OnlineCloud(window.ONLINE_TEST || ONLINE, localStorage, location.origin + location.pathname, SLOT); if (canSign) cloud = net; else reader = net;
    sync = AccountSync.create({ store: localStorage, cloud: net, ask: pickRun, now: Date.now, later: (f, ms) => setTimeout(f, ms), stopLater: t => clearTimeout(t),
      game: { key: KEY, others: [1, 2].filter(n => n !== SLOT).map(keyOf), info: t => { const g = E.parse(t || ''); return g ? { day: g.day, worth: E.worth(g), mach: g.mach, fresh: g.day === 1 && g.phase === 'play' && g.cash === E.T.startCash && !g.done.length } : null; }, same: (a, b) => { const x = E.parse(a), y = E.parse(b); return !!x && !!y && coreOf(x) === coreOf(y); } },
      onChange: a => { const was = mkReady(); online = { ...a }; if (canSign) account = online; if (a.lost) toast(L('Your sign-in ran out. Please sign in once more. Your progress is safe.', '登录已过期，请再登录一次。你的进度还在。')); if (!was && mkReady() && mkOpen()) mkSync(); drawAccount(); drawBoard(); if (a.state === 'saved') sendBoard(); if (sheet.open && openSheet && openSheet.of === acctSheet) draw(); },
      onReplace: () => { leaving = true; try { if (read() === null) localStorage.removeItem(LOST); sessionStorage.removeItem(VIEW); } catch (e) { /* starts in the room */ } location.reload(); } });
    net.back().then(ok => { if (ok === false) toast(L('The sign-in did not work. Try again.', '登录没有成功，再试一次。')); return sync.start(); }).then(() => { if (fromGoogle && !leaving && !s.me && E.playing(s)) { dropQueue(); if (pop.open) pop.close(); askMe(); askPower(); } askGoogle(); loadBoard(); chatLoad(true); peerSync(true); mkSync(false, true); bossAsk(); });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') sync.push(); else { sync.start(); loadBoard(); } });
    window.addEventListener('online', () => sync.push());
    // Played on the phone while this page stayed open: look for newer progress when you pause, and when you come back
    let last = Date.now(); const HALF = 30 * 60000;
    document.addEventListener('pointerdown', () => { if (Date.now() - last > HALF) sync.start(); last = Date.now(); }, true);
    setInterval(() => { const quiet = Date.now() - last; if (document.visibilityState === 'visible' && quiet > 20000 && quiet < HALF) sync.start(); }, 30000);
  }
  /* Your whole save as one line of text, to carry to another phone or computer. "1" = packed small, "0" = plain. */
  const pipe = async (data, how) => new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(how)).arrayBuffer());
  async function fromCode(text) { // a healthy game, or null
    try {
      const code = text.replace(/\s/g, '').replace(/^.*#s=/, ''), bytes = Uint8Array.from(atob(code.slice(1).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
      return E.parse(new TextDecoder().decode(code[0] === '1' ? await pipe(bytes, new DecompressionStream('deflate-raw')) : bytes));
    } catch (e) { return null; }
  }
  let arriving = null; // old links with a run inside still open. New ones are not made any more: Google does that
  function askLoad(g) {
    if (!g) return toast(L('That code does not work. Copy all of it again.', '这个进度码不能用。试着整段再复制一次。'));
    arriving = g;
    show({ html: `<p class="who">${L('MOVE PROGRESS', '搬进度')}</p><h2>${L(`Continue from day ${g.day}?`, `从第 ${g.day} 天继续？`)}</h2><p class="num">${L('Worth ', '身家 ')}${usd(E.worth(g))}${L('.', '。')}</p><p>${L(`The run on this device (day ${s.day}, ${usd(E.worth(s))}) will be replaced.`, `这台设备现在那局（第 ${s.day} 天，${usd(E.worth(s))}）会被它取代。`)}</p><button class="btn" data-act="take-code">${L('Load it', '加载')}</button><button class="btn line2" data-act="close-pop">${L('Keep this one', '不用，保留这局')}</button>` });
  }
  function read() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function freshSeed() { return Math.floor(Math.random() * 4294967296); }

  // A new achievement drops in from the top, over everything, one at a time. Many at once (an old save) are counted.
  const CUP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h10v7a5 5 0 0 1-10 0zM10.500 14h3v4h-3zM7 18h10v3H7z" fill="currentColor"/><path d="M7 5H3q0 5 5 6M17 5h4q0 5-5 6" fill="none" stroke="currentColor" stroke-width="2"/></svg>';
  let medals = [], medalOn = null;
  function medal(ids) {
    if (!ids.length) return;
    const all = ids.map(id => C.achievements.find(a => a.id === id));
    medals.push(...(all.length > 2 ? [[L(`${all.length} achievements`, `${all.length} 个成就`), L('You did these already. Tap the cup to see them.', '你之前已经做到了。按奖盃看。')]] : all.map(a => [tr(a.name), tr(a.text)]))); nextMedal();
  }
  function nextMedal() {
    if (medalOn || !medals.length) return;
    Sound.play('cup'); const [name, text] = medals.shift(), el = medalOn = document.createElement('div');
    el.className = 'medal'; el.setAttribute('role', 'status'); el.innerHTML = `${CUP}<div><small>${L('Achievement unlocked', '解锁成就')}</small><b>${esc(name)}</b><span>${esc(text)}</span></div>`;
    document.body.append(el); if (el.showPopover) { el.popover = 'manual'; el.showPopover(); }
    setTimeout(() => { el.remove(); medalOn = null; nextMedal(); }, 4200);
  }
  let cups = null, cupsAt = 0; // how many players have each one: { n: players, got: { id: how many } }
  async function askCups() { const net = cloud || reader; if (!net || Date.now() - cupsAt < 300000) return; cupsAt = Date.now(); try { const r = await net.cups(); if (r && +r.n > 0 && r.got && typeof r.got === 'object') { cups = r; if (sheet.open && openSheet && openSheet.of === achSheet) { const y = sheet.scrollTop; sheet.innerHTML = openSheet(); sheet.scrollTop = y; } } } catch (e) { /* the page works without it */ } }
  const cupPart = id => { if (!cups) return ''; const n = Math.min(+cups.n, +cups.got[id] || 0), v = 100 * n / cups.n; return `<em class="cuprate num">${L(`${v > 0 && v < 1 ? '<1' : Math.round(v)}% of players have it`, `${v > 0 && v < 1 ? '<1' : Math.round(v)}% 玩家拿到`)}</em>`; };
  const achFar = a => { if (!a.goal || a.goal <= 1) return ''; const n = Math.min(a.goal, E.cupFar(s, a)), w = v => a.money ? bigUsd(v) : int(Math.floor(v)); return `<div class="achfar"><i style="width:${n / a.goal * 100}%"></i></div><small class="num">${w(n)} / ${w(a.goal)}</small>`; };
  let achAt = ''; // which group is shown
  const ACHG = { money: L('Money', '身家'), stock: L('Stocks', '股票'), market: L('Fund market', '基金市场'), fund: L('My fund', '我的基金'), home: L('Home and style', '房、车、衣服'), life: L('Life and work', '生活'), hide: L('Hidden', '隐藏') };
  const achSheet = () => {
    const got = C.achievements.filter(a => s.ach[a.id]).length, row = a => { const d = s.ach[a.id], shut = a.hidden && !d;
      return `<li class="${d ? 'got' : ''}">${shut ? LOCK : CUP}<div><b>${shut ? L('Hidden achievement', '隐藏成就') : tr(a.name)}</b><span>${shut ? '???' : tr(a.text)}</span>${d || shut ? '' : achFar(a)}${cupPart(a.id)}</div>${d ? `<small class="num">${L('Day ' + d, '第 ' + d + ' 天')}</small>` : ''}</li>`; };
    const shown = C.achievements.filter(a => !achAt || a.g === achAt), have = l => l.filter(a => s.ach[a.id]).length, near = achAt ? [] : C.achievements.filter(a => !s.ach[a.id] && a.g !== 'hide' && a.goal > 1).map(a => [a, E.cupFar(s, a) / a.goal]).filter(x => x[1] > 0 && x[1] < 1).sort((x, y) => y[1] - x[1]).slice(0, 3).map(x => x[0]);
    const chip = (k, n, l) => `<button type="button" data-act="ach-group" data-k="${k}" aria-pressed="${achAt === k}">${n}<small class="num">${have(l)}/${l.length}</small></button>`;
    return head(L('Achievements', '成就'), `${got} / ${C.achievements.length}`) + `<div class="achbar"><i style="width:${got / C.achievements.length * 100}%"></i></div><div class="achg">${chip('', L('All', '全部'), C.achievements)}${Object.keys(ACHG).map(k => chip(k, ACHG[k], C.achievements.filter(a => a.g === k))).join('')}</div>` + (near.length ? `<h3>${L('Almost there', '快拿到了')}</h3><ul class="achs near">${near.map(row).join('')}</ul>` : '') + `<h3>${achAt ? ACHG[achAt] : L('All', '全部')}</h3><ul class="achs">${[...shown.filter(a => !s.ach[a.id] && a.g !== 'hide'), ...shown.filter(a => s.ach[a.id]), ...shown.filter(a => !s.ach[a.id] && a.g === 'hide')].map(row).join('')}</ul>`;
  };
  function toast(msg) {
    const el = toastEl;
    // A modal dialog hides everything outside it, so the message moves inside the open one.
    (pop.open ? pop : sheet.open ? sheet : document.body).appendChild(el);
    el.textContent = sayWhy(msg); el.classList.add('on');
    clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), 2200);
  }

  // A page that draws itself again throws out the message inside it: put it back while it should still be read
  new MutationObserver(() => { if (!toastEl.isConnected && toastEl.classList.contains('on')) (pop.open ? pop : sheet.open ? sheet : document.body).appendChild(toastEl); }).observe(sheet, { childList: true });

  /* ---------- pop-up queue: one System window at a time ---------- */
  const queue = [];
  const closed = () => { const f = pop.closed; pop.closed = null; if (f) f(); }, dropQueue = () => { for (const x of queue.splice(0)) if (x.closed) x.closed(); }; // closed: what to do when a window goes away
  function show(item) { queue.push(item); if (!pop.open) nextPop(); }
  function halt() { if (pop.stop) { pop.stop(); pop.stop = null; } }
  function nextPop() {
    const item = queue.shift();
    if (!item) return;
    halt(); closed(); pop.closed = item.closed || null;
    pop.className = '';
    pop.innerHTML = item.html;
    pop.showModal();
    pop.scrollTop = 0;
    if (item.run) item.run();
  }
  pop.addEventListener('close', () => { // fires a moment late, so a new window may already be open
    if (pop.open) return;
    halt(); closed(); document.body.appendChild(toastEl); nextPop();
  });
  pop.addEventListener('click', e => { if (e.target !== pop || !pop.querySelector('.gatepop')) return; const b = pop.getBoundingClientRect(); if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) pop.close(); }); // a tap beside the portal closes it
  pop.addEventListener('cancel', e => { if (!pop.querySelector('[data-act="close-pop"]')) e.preventDefault(); });

  // Text of a daily mission. Its dollar goal was fixed in the morning.
  const dailyName = d => d.id === 'all' ? L('All three done', '三个全部做完') : tr(C.daily.find(x => x.id === d.id).name).replace(/\$\{\d+\}/, '$' + int(d.target));
  function missionPops(list) {
    const day = (list || []).filter(m => m.daily);
    if (day.length) Sound.play('win'), toast(L('Daily mission done: ', '每日任务完成：') + day.map(m => `${dailyName(m)} +$${int(m.reward)}`).join(L(', ', '，')));
    const big = (list || []).filter(m => !m.daily && m.id !== 'debt'); // the win screen covers the debt. Many at once share one card
    if (big.length) show({ html: `<p class="who">${L('MISSION COMPLETE', '任务完成')}</p>${big.length > 1 ? `<h2>${L(`${big.length} missions done`, `完成了 ${big.length} 个任务`)}</h2>` + big.map(m => `<div class="mission"><span>${esc(tr(m.name))}</span><b class="num">+$${int(m.reward)}</b></div>`).join('') : `<h2>${esc(tr(big[0].name))}</h2>`}<p class="cash num">+$${int(big.reduce((n, m) => n + m.reward, 0))}</p><button class="btn" data-act="close-pop">${L('Take it', '领钱')}</button>`, run() { Sound.play('win'); } });
    if (s.phase === 'won') show({ html: summary(true) });
  }

  function summary(won) {
    const st = s.stats;
    const why = won ? L('The debt is gone. The voice is not.', '债还清了。那个声音还在。') : L('You missed rent twice. The locks are new. The Night Owl moves on.', '你两次没交房租。门锁换了。夜猫去找下一个。');
    return `<p class="who">${won ? L('CHAPTER 1 COMPLETE', '第一章完成') : L('RUN OVER', '这局结束了')}</p>
      <h2>${won ? L('Debt cleared on day ' + s.end.day + '.', '第 ' + s.end.day + ' 天还清债务。') : L('Evicted on day ' + s.end.day + '.', '第 ' + s.end.day + ' 天被赶走。')}</h2><p>${why}</p>
      <dl class="num"><dt>${L('Left over', '剩下')}</dt><dd>${usd(s.end.worth)}</dd>
      <dt>${L('Debt left', '还欠')}</dt><dd>${usd(s.debt)}</dd>
      <dt>${L('Most you ever had', '最高身家')}</dt><dd>${usd(st.peak)}</dd>
      <dt>${L('Trading profit', '买卖盈亏')}</dt><dd class="${cls(st.trading)}">${signed(st.trading)}</dd>
      <dt>${L('Best night', '最好的一晚')}</dt><dd>${st.best ? signed(st.best) + L(' (day ' + st.bestDay + ')', '（第 ' + st.bestDay + ' 天）') : L('None', '没有')}</dd>
      <dt>${L('Worst night', '最差一晚')}</dt><dd>${st.worst ? signed(st.worst) + L(' (day ' + st.worstDay + ')', '（第 ' + st.worstDay + ' 天）') : L('None', '没有')}</dd>
      <dt>${L('Rent paid', '已交房租')}</dt><dd>${usd(st.rentPaid)}</dd>
      <dt>${L('Missions', '任务')}</dt><dd>${s.done.filter(x => C.missions.some(m => m.id === x)).length} / ${C.missions.length}</dd></dl>
      ${s.creator ? `<p class="soft">${L('Creator panel was used in this run.', '这局用过创作者面板。')}</p>` : ''}
      ${won ? `<button class="btn" data-act="keep">${L('Keep playing', '继续玩')}<small>${L('Chapter 2', '第二章')}</small></button>` : ''}<button class="btn${won ? ' line2' : ''}" data-act="new-run">${L('New run', '开新一局')}</button>`;
  }

  /* ---------- two places: the room, and the computer in it ---------- */
  const VIEW = 'system-game-view';
  let view = 'home';
  try { if (sessionStorage.getItem(VIEW) === 'pc') view = 'pc'; } catch (e) { /* start in the room */ }
  // The colour behind the pages of the in-game browser. Kept on this device.
  const SKINS = [['white', '#ffffff', 'White', '白色'], ['black', '#0b0c10', 'Black', '黑色'], ['wine', '#5a1a2e', 'Wine red', '酒红色'], ['navy', '#1c3260', 'Navy blue', '深蓝色'], ['green', '#1a4a39', 'Dark green', '墨绿色']];
  let skin = 'white';
  try { skin = (SKINS.find(x => x[0] === localStorage.getItem('system-game-skin')) || SKINS[0])[0]; } catch (e) { /* white */ }
  document.body.dataset.skin = skin;
  let dark = false;
  try { dark = localStorage.getItem('system-game-dark') === '1'; } catch (e) { /* light */ }
  document.body.dataset.dark = +dark;
  const setSkin = id => { skin = document.body.dataset.skin = id; try { localStorage.setItem('system-game-skin', id); } catch (e) { /* lasts until reload */ } };
  // Web shops that are not built yet: you can look in, nothing to buy
  const SOON = {
    looks: () => [L('Beauty', '美容'), L('mirror / beauty', '外貌 / 美容'), L('The beauty salon is locked', '美容院还没开门'), L('Here you will change how you look. This part is not built yet.', '晚点可以在这里改外貌。这里还没做好。'), '<path d="M126 20h68v100h-68z" fill="#8a5a3c"/><path d="M133 27h54v86h-54z" fill="#bfe3ea"/><path d="M62 134V84h52v50M206 134V84h52v50" fill="#c8506e"/><path d="M70 62h36v28H70zM214 62h36v28h-36z" fill="#e58aa2"/><path d="M144 113c0-16 7-22 16-22s16 6 16 22z" fill="#ffc93b"/><path d="M149 58h22v24a11 11 0 0 1-22 0z" fill="#f4c7a1"/><path d="M146 66c0-22 28-22 28 0-8-2-14-4-17-8-2 4-6 7-11 8z" fill="#3b2a2a"/>']
  };
  function go(to) {
    if (to !== view && /map|shop/.test(to + view)) Sound.play('door');
    Room.mark();
    view = to;
    try { sessionStorage.setItem(VIEW, to); } catch (e) { /* only lasts until reload */ }
    document.body.className = to; layDesk(); window.scrollTo(0, 0);
  }
  const lookOf = id => 2 + C.homes.findIndex(x => x.id === id);
  const homeName = id => tr(C.homes.find(x => x.id === id).name);
  // Things in the homes you buy: a name, then what happens. Just for fun, no money in it.
  const THINGS = {
    cook: () => [L('Kitchen', '厨房'), L('Instant noodles, two eggs. Fine dining.', '方便面加两颗蛋。高级餐厅等级。'), L('One fried egg on top. You earned it.', '加一颗煎蛋。今天应得的。')],
    bath: () => [L('Bathroom', '浴室'), L('Hot water, all yours. No queue.', '有热水，整间都是你的，不用排队。'), L('Best ideas come in the bath. This one was about lunch.', '泡澡想到最好的点子。这次想到吃什么。')],
    tv: () => [L('TV', '电视'), L('A finance expert is shouting. You turn the sound off. Better.', '有个财经专家在大喊。你关了声音，好看很多。'), L('One episode. It is now four episodes later.', '说好看一集。现在看了四集。')],
    air: () => s.home === 'peak' ? [L('Balcony', '阳台'), L('Strong wind, the whole city below you. Your phone is inside. Perfect.', '风很大，整个城市在你脚下。手机放在屋里。舒服。'), L('A hawk flies past, as high as you are. It looks at you.', '有只老鹰飞过，和你一样高。它看了你一眼。')] : [L('Balcony', '阳台'), L('Sea wind. Your phone is inside. Perfect.', '吹吹海风。手机在屋里。真好。'), L('A ferry goes past. Someone waves. You wave back.', '有艘渡轮经过。有人跟你挥手，你也挥手。')],
    bar: () => [L('Bar', '酒吧'), L('You make a lemon tea in a very expensive glass.', '你用一个很贵的杯子，泡了一杯冻柠茶。'), L('Forty bottles. You drink water.', '四十瓶酒。你喝水。')],
    piano: () => [L('Piano', '钢琴'), L('You play the one song you know. Twice.', '你会弹一首歌。弹了两次。'), L('It is out of tune. Or you are.', '不知道是琴走音，还是你走音。')],
    pool: () => [L('Pool', '泳池'), L('You swim one length. That counts as sport.', '你游了一趟。当作运动了。'), L('The whole city below, and you are in swimming goggles.', '整个城市在脚下，而你戴着泳镜。')],
    closet: () => [L('Wardrobe', '衣帽间')],
    garage: () => [L('Garage', '车库')]
  };
  /* ---------- food, traits and the daily routine ---------- */
  // Somebody who already has a routine can always open it, to stop it.
  const canAuto = () => open('routine') || !!s.auto;
  const foodWord = () => [L(`Food ${s.food}`, `饱足 ${s.food}`), L('Hungry: sleep gives only half back', '饿了：睡觉只补一半'), L('Starving: half the sleep, every ability 1 level lower', '很饿：睡觉补一半，所有能力低 1 级')][E.hunger(s)];
  // From green over yellow and orange to red, a little with every point
  const heat = v => `--heat:hsl(${Math.round(Math.max(0, Math.min(1, (v - 25) / 55)) * 145)} 62% 44%)`;
  const foodLine = () => s.phase === 'free' ? `<div class="foodrow"><button type="button" class="food num h${E.hunger(s)}" data-act="open-life"><i><u style="width:${Math.min(100, s.food)}%;${heat(s.food)}"></u></i><span>${foodWord()}</span></button><button type="button" class="routine" data-act="open-routine">${LOCKED.includes('routine') ? LOCK : ''}${L('Daily routine', '每日日常')}</button></div>` : '';
  // Energy and spirit: one bar each, and in plain words what happens when it is low
  const BNAME = { e: () => L('Energy', '体力'), m: () => L('Spirit', '精神') }, lowBody = k => k === 'e' ? E.tired(s) : E.dull(s);
  const BLOW = { e: () => L('income -30%', '收入 -30%'), m: () => L('half stakes', '下注减半') };
  // Something is low: one tap brings what helps most, the price is on the button
  // What it really gives you now: every bar stops at 100
  const upTo = (name, now, n) => { now = Math.round(now); const got = Math.min(n, 100 - now); return got <= 0 ? L(`${name} full`, `${name} 已满`) : `${name} +${got}${now + got >= 100 ? L(' (full)', '（满）') : ''}`; };
  const riderGain = x => [x.body && x.body.e ? upTo(BNAME.e(), s.body.e, x.body.e) : '', x.body && x.body.m ? upTo(BNAME.m(), s.body.m, x.body.m) : '', upTo(L('Food', '饱足'), s.food, x.fill)].filter(Boolean).join(L(', ', '　'));
  const riderNow = () => { const x = E.riderPick(s); return x ? `<div class="ridernow"><button type="button" data-act="order" data-id="${x.id}">${dishPic(x.id)}<span><b>${L('Order: ', '叫')}${tr(x.name)}</b><small class="num">${riderGain(x)}</small></span><em class="num">${E.riderFree(s) ? L('Free', '免费') : usd(E.riderPrice(s, x))}</em></button><button type="button" class="rmenu" data-act="phone-food">${L('Menu', '看菜单')}</button></div>` : ''; };
  const dullNote = () => { if (!E.dull(s)) return ''; const x = E.riderPick(s); return `<div class="dullnote"><span>${L(`Your spirit is ${s.body.m}: half your usual stake in one deal.`, `精神只有 ${s.body.m}，每次最多下平时一半的金额。`)}</span>${x ? `<button type="button" data-act="order" data-id="${x.id}">${L('Order ', '叫')}${tr(x.name)} <b class="num">${E.riderFree(s) ? L('Free', '免费') : usd(E.riderPrice(s, x))}</b></button>` : ''}</div>`; };
  window.SG_DULL = dullNote;
  const bodyLine = () => s.phase === 'free' ? `<div class="bodyrow">${['e', 'm'].map(k => `<button type="button" class="food num${lowBody(k) ? ' h2' : ''}" data-act="open-life"><i><u style="width:${s.body[k]}%;${heat(s.body[k])}"></u></i><span>${BNAME[k]()} ${s.body[k]}${lowBody(k) ? L(': ', '：') + BLOW[k]() : ''}</span></button>`).join('')}</div>${riderNow()}` : '';
  const bodyCost = thing => Object.entries(E.bodyOf(s, thing)).map(([k, n]) => `<b class="${n < 0 ? 'down' : 'up'}">${BNAME[k]()} ${n < 0 ? '-' : '+'}${Math.abs(n)}</b>`).join(L(', ', '、'));
  const foodOf = id => C.food.find(x => x.id === id);
  let eatAt = 'cafe';
  const BODYSAY = k => Object.entries(E.BODY[k] || {}).map(([b]) => `${BNAME[b]()} ${s.body[b]}`).join(L(', ', '，')) + L('. ', '。');
  const TASTE = { cafe: 'charm', cook: 'fit', bar: 'calm' }; // the trait each menu trains
  // Right side of the menu: what the dish adds, right above its price
  const gives = x => { const g = E.dishGains(s, x), k = Object.keys(g); return k.length ? k.map(t => `<b class="gain">${tr(C.traits[t].name)} +${g[t]}</b>`).join('') : x.gain ? `<span class="gain none">${L('Added today', '今天加过')}</span>` : ''; };
  const tasteLine = k => { const v = E.traitLevel(s, k); return `<p class="taste num"><b>${tr(C.traits[k].name)}${L(', level ', ' ')}${v}${L('', ' 级')}</b> ${title(v)} ${s.traits[k]} / ${E.traitNeed(v + 1)}<br>${L('Next: ', '下一级：')}${TRAIT[k](v + 1)}</p>`; };
  const dishDoes = x => `<b class="dishdo">${riderGain(x).replace(/　|, /g, '</b><b class="dishdo">')}</b>`; // energy first, then how much it fills
  const foodSheet = () => head(eatAt === 'cafe' ? L('BRD Cafe menu', 'BRD 茶餐厅菜单') : eatAt === 'bar' ? L('Bar', '酒吧') : L('Kitchen', '厨房'), L('Cash ', '现金 ') + usd(s.cash)) + (eatAt === 'cafe' ? brandBar('BRD') + brdLine() : '') + `<p>${foodWord()}${L('.', '。')}</p>${eatAt === 'cafe' ? `<button type="button" class="btn line2" style="width:100%" data-act="cafe-chat">${L('Just chat with a regular', '先不吃，跟街坊聊天')}</button>` : ''}${tasteLine(TASTE[eatAt])}` + E.menu(s, eatAt).slice().reverse().map(x => `<div class="skill dish"><div><b>${tr(x.name)}</b><div class="soft num" style="font-size:14px">${dishDoes(x)}</div></div><div class="num">${gives(x)}<button type="button" class="btn" data-act="eat" data-id="${x.id}" ${s.cash < x.price * 100 || !E.playing(s) ? 'disabled' : ''}>${usd(x.price * 100)}</button></div></div>`).join('') + `<p class="soft" style="font-size:14px">${L('Each place adds its bonus once a day. Better dishes appear as you get richer.', '贵东西的加分，每个地方一天算一次。身家越多，菜单越豪华。')}</p>`;
  // Swim, piano, bath: what an hour gives you, on the right, right above its button
  const DO = { pool: () => L('Swim', '游泳'), piano: () => L('Piano', '弹琴'), bath: () => L('Bath', '泡澡') }, TRAINS = { pool: 'fit', piano: 'charm', bath: 'calm' };
  let habitAt = 'bath';
  const habitSheet = () => head(L('Pick an activity', '选一项活动'), L(`Activities left today: ${E.hoursLeft(s)}`, `今天还可以做 ${E.hoursLeft(s)} 项活动`)) + [habitAt, ...E.HABITS.filter(k => k !== habitAt)].filter(k => E.things(s).includes(k)).map(k => {
    const t = TRAINS[k], v = E.traitLevel(s, t), n = (s.today.did || {})[k] || 0, more = E.takesHour(s, k);
    return `<div class="skill dish"><div><b>${DO[k]()}</b><div class="num" style="font-size:14px">${v ? `<b class="up">${L('Now: ', '现在：')}${TRAIT[t](v)}</b><br>` : ''}${L(`${E.traitNeed(v + 1) - s.traits[t]} more for: `, `再加 ${E.traitNeed(v + 1) - s.traits[t]} 点：`)}${TRAIT[t](v + 1)}<br>${bodyCost(k)}${more && !E.canDo(s, k) ? `<br><b class="down">${L('Not enough left. Sleep gives 30 back.', '不够了，睡一晚会恢复 30。')}</b>` : ''}<br><span class="soft">${L(`Today ${n} of ${E.T.traitDay}`, `今天 ${n} / ${E.T.traitDay} 次`)}</span></div></div><div class="num"><span class="gain${more ? '' : ' none'}">${more ? `<b>${tr(C.traits[t].name)} +1</b>` : L('Enough today', '今天够了')}</span><button type="button" class="btn" data-act="do-habit" data-to="${k}" ${more && E.hoursLeft(s) && E.canDo(s, k) && E.playing(s) ? '' : 'disabled'}>${L('Do it once', '做 1 次')}</button></div></div>`; }).join('') + `<p class="soft" style="font-size:14px">${hourLine()}</p><button type="button" class="btn line2" style="width:100%" data-act="open-life">${L('What does each one do?', '每样有什么影响？')}</button>`;
  // A name for every five levels, so there is always a next one
  const TITLES = () => [L('Beginner', '新手'), L('Skilled', '熟手'), L('Expert', '高手'), L('Master', '大师'), L('Grandmaster', '宗师'), L('Legend', '传奇'), L('Shark', '大鳄'), L('Oracle', '股神'), L('Titan', '天王'), L('Immortal', '不朽')];
  const tier = v => v < 40 ? Math.min(5, Math.floor(v / 5)) : v < 60 ? 6 : v < 80 ? 7 : v < 100 ? 8 : 9, title = v => `<em class="rank t${tier(v)}">${TITLES()[tier(v)]}</em>`;
  const pct1 = n => +n.toFixed(2) + '%', first5 = v => Math.min(5, v), after5 = v => Math.max(0, v - 5);
  const calmBy = v => first5(v) + Math.floor(.5 * after5(v)), fitCut = v => Math.round(100 * Math.min(E.T.fitMost, E.T.fitSave * first5(v) + E.T.fitMore * after5(v))) + '%', TRAIT = { fit: v => L(`You lose ${fitCut(v)} less when you sell your own shares at a loss`, `自己炒股赔钱卖出，少赔 ${fitCut(v)}`), charm: v => L(`Bank bonus +${pct1(first5(v) + .5 * after5(v))}`, `银行分红多 ${pct1(first5(v) + .5 * after5(v))}`), calm: v => L(`Bank demotion line ${calmBy(v)} places lower`, `银行降级线放宽 ${calmBy(v)} 名`) };
  const USE = { fit: () => L('Quick feet. When you sell your own shares at a loss, part of the loss comes back. You also get hungry slower.', '手脚快，跑得掉。自己炒股赔钱卖出，会少赔一点。也没那么快饿。'), charm: () => L('The bank gives you a bigger share of what you win.', '在银行赚钱，你分到多一点。'), calm: () => L('You can end a few places lower at the bank before you drop a rank.', '在银行排名低几名也不会降级。') };
  const LV = { fit: n => '-' + fitCut(n), charm: n => '+' + pct1(first5(n) + .5 * after5(n)), calm: n => L(`+${calmBy(n)} places`, `多 ${calmBy(n)} 名`) };
  const five5 = v => Array.from({ length: 5 }, (_, i) => Math.max(1, v - 1) + i); // the levels around yours
  const HOW = { fit: () => L('A swim: +1 (needs a pool). Or a good dinner at home.', '游泳 1 次 +1（要有泳池），或在家吃好一点的餐。'), charm: () => L('The piano: +1 (needs one). Or the better dishes at the cafe.', '弹琴 1 次 +1（要有钢琴），或在茶餐厅吃贵一点的餐。'), calm: () => L('A bath: +1. TV, balcony or a drink at home: +1, and they do not count as an activity.', '泡澡 1 次 +1。看电视、站阳台、喝杯东西都 +1，不算活动数。') };
  const hourLine = () => L(`A day has room for ${E.dayHours(s)} activities, a shift counts as ${E.T.shiftHours}. TV, balcony and drinks do not count. Left today: ${E.hoursLeft(s)}.`, `一天可以做 ${E.dayHours(s)} 项活动，上班算 ${E.T.shiftHours} 项。看电视、站阳台和喝东西不算。今天还可以做 ${E.hoursLeft(s)} 项活动。`);
  let auto = null; // the routine being edited
  function lifeSheet() {
    const has = E.things(s);
    const body = { food: [L('Below 40: a night gives only half the energy and spirit back (15).<br>Below 15: every ability works 1 level lower too.', '低于 40：睡觉时体力和精神只补一半（15）。<br>低于 15：所有能力再低 1 级。'), L(`Down: ${E.foodNight(s)} a night, 5 more after a shift.<br>Up: food, the menu says how much.`, `减：每晚 ${E.foodNight(s)}，那天上班再多 5。<br>加：吃东西，每样加多少看菜单。`)],
      e: [L('Below 40: 2 activities less today, and 30% less from work, rent, dividends and daily missions.', '低于 40：今天少做 2 项活动，薪水、房租、分红和每日任务都少三成。'), L(`Down: a shift ${-E.bodyOf(s, 'work').e}, a swim 20.<br>Up: sleep ${E.sleepUp(s, 'e')}, a delivery up to 50.`, `减：上班 ${-E.bodyOf(s, 'work').e}、游泳 20。<br>加：睡觉 ${E.sleepUp(s, 'e')}、外卖最多 50。`)],
      m: [L('Below 40: at most half your usual stake in one deal, and Market Instinct works 1 level lower.', '低于 40：每次买卖最多下平时一半的金额，市场直觉低 1 级。'), L(`Down: the first deal of the day ${-E.bodyOf(s, 'trade').m}, the piano 20, a shift 10.<br>Up: sleep ${E.sleepUp(s, 'm')}, a delivery up to 40, a bath 20, TV, balcony or a drink 10.`, `减：每天第一次买卖 ${-E.bodyOf(s, 'trade').m}、弹琴 20、上班 10。<br>加：睡觉 ${E.sleepUp(s, 'm')}、外卖最多 40、泡澡 20，看电视、站阳台、喝东西各 10。`)] };
    let h = head(L('Your life', '你的生活'), L(`${E.hoursLeft(s)} ${E.hoursLeft(s) === 1 ? 'activity' : 'activities'} left today`, `今天还可以做 ${E.hoursLeft(s)} 项活动`)) + `<div class="lcols"><div><h3>${L('Goes up and down every day', '每天会升降')}</h3>` + ['food', 'e', 'm'].map(k => { const f = k === 'food', v = f ? s.food : s.body[k], low = f ? E.hunger(s) > 0 : lowBody(k); return `<div class="trait"><div class="split num"><b>${f ? L('Food', '饱足') : BNAME[k]()}</b><span class="${low ? 'down' : 'soft'}">${v} / 100</span></div><div class="track"><i style="width:${v}%;${heat(v)};background:var(--heat)"></i></div><small><b class="${low ? 'down' : ''}">${body[k][0]}</b><br><span class="soft">${body[k][1]}</span></small></div>`; }).join('') + `</div><div class="for-good"><h3>${L('Yours for good', '练到就永久有效')}</h3>` + Object.keys(C.traits).map(k => { const n = s.traits[k], v = E.traitLevel(s, k), next = E.traitNeed(v + 1), from = E.traitNeed(v);
      return `<div class="trait"><div class="split num"><b>${tr(C.traits[k].name)}${L(', level ', ' ')}${v}${L('', ' 级')} ${title(v)}</b><span class="soft">${n} / ${next}</span></div><div class="track"><i style="width:${(n - from) / (next - from) * 100}%"></i></div><small><b>${USE[k]()}</b><span class="lvls num">${five5(v).map(n => `<i class="${n === v ? 'on' : ''}">${L('Lv ' + n, n + ' 级')}<b>${LV[k](n)}</b></i>`).join('')}</span><span class="soft">${HOW[k]()}</span></small></div>`; }).join('');
    h += `<p class="soft" style="font-size:14px">${L(`Each thing at home counts up to ${E.T.traitDay} times a day.`, `家里每样东西，一天最多算 ${E.T.traitDay} 次。`)} ${hourLine()}</p></div>`;
    if (!canAuto()) return h + `<div><h3 id="routine">${L('Daily routine', '每日日常')}${lockTag('routine')}</h3><p class="soft">${L('Choose meals and habits that happen by themselves every day. There is no way to unlock this yet.', '选好每天吃什么、做什么，自动帮你做。暂时还没有方法解锁。')}</p></div></div>`;
    auto = auto || Object.assign({ food: '', drink: '', pool: 0, piano: 0, bath: 0 }, s.auto || {});
    const pick = (key, list) => `<select data-auto="${key}" aria-label="${key === 'food' ? L('Meal', '吃饭') : L('Drink', '喝东西')}"><option value="">${L('Nothing', '不要')}</option>${list.map(x => `<option value="${x.id}" ${auto[key] === x.id ? 'selected' : ''}>${tr(x.name)}　${usd(x.price * 100)}</option>`).join('')}</select>`;
    const keep = (list, id) => id && !list.some(x => x.id === id) ? list.concat(foodOf(id)) : list;
    const times = (k, w) => `<div class="fund habit"><span><b>${w}</b> <small class="gain in num">${tr(C.traits[TRAINS[k]].name)} +1</small>${has.includes(k) ? '' : `<small class="soft">${L('Not in this home', '这间房子没有')}</small>`}</span><button type="button" data-act="auto-step" data-k="${k}" data-d="-1" aria-label="${w} -1" ${auto[k] ? '' : 'disabled'}>−</button><b class="num">${auto[k]}${L('×', ' 次')}</b><button type="button" data-act="auto-step" data-k="${k}" data-d="1" aria-label="${w} +1" ${auto[k] < E.T.traitDay && has.includes(k) && auto.pool + auto.piano + auto.bath < E.T.dayHours ? '' : 'disabled'}>+</button></div>`;
    const cost = [auto.food, auto.drink].reduce((n, id) => n + (id ? foodOf(id).price * 100 : 0), 0), gain = { fit: auto.pool, charm: auto.piano, calm: auto.bath + (auto.drink ? 1 : 0) }, dish = [auto.food, auto.drink].forEach(id => { const g = id && foodOf(id).gain; for (const k in g || {}) gain[k] += g[k]; }), list = Object.keys(gain).filter(k => gain[k]).map(k => `${tr(C.traits[k].name)} +${gain[k]}`).join(L(', ', '、')), same = JSON.stringify(auto) === JSON.stringify(Object.assign({ food: '', drink: '', pool: 0, piano: 0, bath: 0 }, s.auto || {}));
    return h + `<div><h3 id="routine">${L('Daily routine', '每日日常')}${lockTag('routine')}</h3><p class="soft" style="font-size:14px">${L('Happens by itself every day, when you go to sleep.', '每天睡觉之前，自动帮你做完。')} ${L('Habits stop when you run out of hours, energy or spirit.', '时间、体力或精神不够，就会少做一点。')}</p>
      <div class="habit2"><label>${L('Meal', '吃饭')}${pick('food', keep([...(has.includes('cook') ? E.menu(s, 'cook') : []), ...E.menu(s, 'cafe')], auto.food))}</label>${has.includes('bar') ? `<label>${L('Drink', '喝东西')}${pick('drink', keep(E.menu(s, 'bar'), auto.drink))}</label>` : ''}</div>
      ${times('pool', L('Swim', '游泳'))}${times('piano', L('Piano', '弹琴'))}${times('bath', L('Bath', '泡澡'))}
      <p class="num"><b>${L('Every day: ', '每天：')}</b>${cost ? `<b class="down">-${usd(cost)}</b>` : '$0'}${list ? L(', ', '，') + list : ''}</p>
      <button type="button" class="btn" style="width:100%" data-act="auto-save" ${same ? 'disabled' : ''}>${L('Save routine', '保存日常')}</button>${s.auto ? `<button type="button" class="btn line2" style="width:100%;margin-top:8px" data-act="auto-stop">${L('Stop the routine', '停止日常')}</button>` : ''}</div></div>`;
  }
  sheet.addEventListener('change', e => { if (e.target.id === 'src-week') { srcWeek = +e.target.value; return reopen(); } if (e.target.id === 'paper-week') { paper = +e.target.value; return openWith(bankSheet); } if (e.target.id === 'boss-week-week') { boss.week = +e.target.value; return openWith(bossSheet); } const k = e.target.dataset.auto; if (k && auto) { auto[k] = e.target.value; draw(); } });
  const levelUp = (name, v, does) => show({ html: `<p class="who">${L('NEW TITLE', '新称号')}</p><h2>${name}${L(': ', '：')}${TITLES()[tier(v)]}</h2><p><b>${L('Level ' + v, v + ' 级')}</b></p><p class="num">${does}</p><button class="btn" data-act="close-pop">${L('Keep going', '继续升')}</button>` });
  const milestone = v => v > 0 && v % 5 === 0 && v <= 25 || [40, 60, 80, 100].includes(v);
  const titleUp = t => { const v = t && t.up ? E.traitLevel(s, t.k) : 0; if (milestone(v)) levelUp(tr(C.traits[t.k].name), v, TRAIT[t.k](v)); };
  const gained = t => t ? `${tr(C.traits[t.k].name)} +${t.n || 1}` + (t.up ? L(`. Level ${E.traitLevel(s, t.k)}!`, `，升到 ${E.traitLevel(s, t.k)} 级！`) : '') : '';

  /* ---------- your lives. Google keeps life 1 and life 2. Lives 3 to 5 cannot be started any more; one that exists can still be played ---------- */
  const signedIn = () => { try { return !!localStorage.getItem('system-game-session'); } catch (e) { return false; } }, google = !TEST && !!(window.ONLINE_TEST || ONLINE.url) && /^http/.test(location.protocol) && window.top === window;
  const peekLife = n => { if (n === SLOT) return s; try { return E.parse(localStorage.getItem(keyOf(n)) || ''); } catch (e) { return null; } };
  let far = {}; // a life that is online but not on this device yet: { n: text }
  async function lookFar() { if (!google || !signedIn()) return; for (const n of [1, 2]) if (n !== SLOT && !peekLife(n) && far[n] === undefined) { far[n] = null; try { const r = await OnlineCloud(window.ONLINE_TEST || ONLINE, localStorage, '', n).load(); if (r && E.parse(r.data)) { far[n] = r.data; if (sheet.open && openSheet && openSheet.of === livesSheet) draw(); } } catch (e) { delete far[n]; } } }
  const livesSheet = () => { lookFar(); knowBoard(); return head(L('Your lives', '你的人生'), L('One account has two. Switch at any time.', '每个帐号有两个，随时可以切换。')) + Array.from({ length: LIVES }, (_, i) => i + 1).map(n => {
    const g = peekLife(n) || (far[n] ? E.parse(far[n]) : null), now = n === SLOT, ok = open('life' + n), join = n === 2 && !g && google && !signedIn(), listed = n <= 2 && otherRl !== null && heldBy() === n && g && g.me && g.me.show;
    return `<div class="skill life"><div><b>${L('Life ' + n, '人生 ' + n)}</b>${lockTag('life' + n)}${listed ? `<i class="onlist">${L('On the rich list', '榜上')}</i>` : ''}<div class="soft num" style="font-size:14px">${g ? `${g.me ? esc(g.me.name) + L(', ', '，') : ''}${L('day ' + g.day, '第 ' + g.day + ' 天')}${L(', ', '，')}${usd(E.worth(g))}` : !ok ? L('Not open', '尚未开放') : join ? L('Connect Google to start it.', '链接 Google 才能开始。') : L('Empty. Starts on day 1.', '空的，从第 1 天开始。')}</div></div>${now ? `<div class="lifeact"><b style="text-align:center">${L('Playing', '正在玩')}</b>${n <= 2 && !listed && ruOf() && otherRl !== null && board ? `<button type="button" class="btn line2 golist" data-act="board-ask">${L('Put on list', '上榜')}</button>` : ''}</div>` : join ? `<button type="button" class="btn" data-act="${canSave ? 'acct-in' : 'to-life'}" data-n="1">${canSave ? L('Connect', '链接') : L('Life 1', '人生 1')}</button>` : `<button type="button" class="btn${g ? '' : ' line2'}" data-act="to-life" data-n="${n}" ${ok || g ? '' : 'disabled'}>${g ? L('Switch', '切换') : L('Start', '开始')}</button>`}</div>`; }).join('')
    + `<p class="soft" style="font-size:14px">${L('Google keeps life 1 and life 2. One life of each account can be on the rich list, life 1 unless you change it. Friends and the fund market follow life 1.', 'Google 会帮你存人生 1 和人生 2。富豪榜每个账户上一个人生，默认是人生 1。朋友和基金市场跟着人生 1。')}</p>`; };

  const homeSpot = () => s.home || 'rent', inside = () => shopAt === 'bank' ? Bank : shopAt === 'intv' ? Interview : shopAt === 'glm' ? Lab : Shop;
  const seatOf = () => s.job ? s.desk.rank : 0; // where you sit in the bank, by rank
  const SEAT = [() => L('the small table by the copier', '复印机旁边的小孩桌'), () => L('the back row of the trading floor', '交易大堂后排'), () => L('the front row of the trading floor', '交易大堂前排'), () => L('Research, a room for two', '研究部，两个人一间房'), () => L('your own office', '自己的办公室'), () => L('your own office', '自己的办公室'), () => L("the chairman's own desk", '主席的座位')];
  const newSeat = k => k === 5 ? `<p><b>${L('You keep your own office.', '你继续坐自己的办公室。')}</b>${L(' The chairman has started to pack boxes, just in case.', '主席已经开始准备纸箱，以防万一。')}</p>` : `<p><b>${L('New seat: ', '新座位：')}</b>${SEAT[k]()}${L('.', '。')}${k === 4 || k === 6 ? L(' There is a phone in it. Pick it up.', '里面有一部电话，记得去接。') : ''}${k === 6 ? L(' The chairman moves to the small table by the copier.', '主席要搬去复印机旁边的小孩桌。') : ''}</p>`;
  const bankLocks = () => Object.fromEntries(['d', 'r', 'c', 'o'].filter(x => !E.access(s, x)).map(x => [x, x === 'o' ? tr(C.desk.ranks[E.T.ownRoom]) : L('Staff only', '员工专用')]));
  const lockedWhy = x => x === 'd' ? L('Staff only. Pass the bank test first: ask the manager.', '员工专用。考试及格才能进去，去找经理。')
    : x === 'r' ? L(`Only for the rank of ${C.desk.ranks[1]}, or Market Instinct 3.`, `要升到“${tr(C.desk.ranks[1])}”，或市场直觉 3 级才能进。`)
    : x === 'o' ? L(`A private office comes with the rank of ${C.desk.ranks[E.T.ownRoom]}.`, `升到“${tr(C.desk.ranks[E.T.ownRoom])}”，就有自己的办公室。`)
    : L(`Only for the rank of ${C.desk.ranks[2]}, or Silver Tongue 3.`, `要升到“${tr(C.desk.ranks[2])}”，或口才 3 级才能进。`);
  /* At the computer the whole screen is a web browser: a tab, an address, bookmarks, and the site itself.
     The stock site is one place to trade. The bank app is another. */
  const WEB = { stock: ['stock-shack', '散户乐园', '#e2433f', 'M3 13l4-5 3 3 5-7'], nest: ['nest-finder', '找房网', '#2f7a4f', 'M3 9l6-6 6 6M5 8v7h8V8'], bank: ['my-bank', '我的银行', '#123d5c', 'M2 7l7-4 7 4zM4 8v5M9 8v5M14 8v5M2 15h14'], cars: ['motor-town', '买车网', '#c07a12', 'M2 11l2-5h10l2 5v3H2zM5 14v2M13 14v2'], power: ['glimmer-power', '微光电力', '#15161c', 'M10 2L4 10h5l-1 6 6-8H9z'], mates: ['fund-market', '基金市场', '#1f6f8b', 'M2 14l4-4 3 2 6-7M5 6a2 2 0 1 0 .1 0M12 13a1.500 1.500 0 1 0 .1 0'], tax: ['tax-office', '税务局', '#6b2233', 'M4 2h10v14l-2-2-3 2-3-2-2 2zM7 6h4M7 9h4'], boss: ['back-office', '后台', '#2b3350', 'M3 15V9M7 15V5M11 15v-4M15 15V3'], clothes: ['fit-check', '买衣服网', '#8a3fb0', 'M6 3L2 6l2 3 1-1v8h8V8l1 1 2-3-4-3q-3 3-6 0z'] };
  const favicon = k => `<svg class="fav" viewBox="0 0 18 18" aria-hidden="true"><path d="M0 0h18v18H0z" fill="${WEB[k][2]}"/><path d="${WEB[k][3]}" fill="none" stroke="#fff" stroke-width="1.700" stroke-linejoin="round"/></svg>`;
  // The bank's own software is the second tab of the browser, so everybody sees it. A lock until you may log in
  // The bank app opens with the first promotion: marked until it was opened once
  const appNew = () => E.canLogin(s) && E.learned(s) === 1 && !s.did.app;
  const appTab = () => { const ok = E.canLogin(s), hot = ok && E.canHome(s) && s.today.inside && !s.today.inside.read; return `<button type="button" class="wtab wapp${ok ? appNew() ? ' fresh' : '' : ' shutweb'}" data-act="bank-app"><svg class="fav" viewBox="0 0 18 18" aria-hidden="true"><path d="M0 0h18v18H0z" fill="${ok ? '#ffd93b' : '#6b7386'}"/><path d="M5 4v10M5 6.500v5M9 3v9M9 5v4M13 6v9M13 8v5" stroke="${ok ? '#15161c' : '#fff'}" stroke-width="1.300"/><path d="M3.500 6.500h3v5h-3zM7.500 5h3v4h-3zM11.500 8h3v5h-3z" fill="${ok ? '#15161c' : '#fff'}"/></svg><b>${L('Bank app', '银行软件')}</b>${ok ? hot ? `<i class="dotnew" title="${L('New tip', '有新消息')}"></i>` : '' : LOCK}</button>`; };
  const chrome = (k, sub = '') => {
    const free = s.phase === 'free', mark = (act, name, on, extra = '') => `<button type="button" data-act="${act}" ${on ? 'aria-current="page"' : ''} ${extra}</button>`.replace('</button>', `>${name}</button>`);
    if (appNew() && !s.did.coach) { s.did.coach = 7; setTimeout(() => { save(); coach.start(); }, 0); }
    return `<div class="wtop"><div class="wtab">${favicon(k)}<b>${L(NAMES[k], WEB[k][1])}</b></div>${appTab()}<span class="wclock num">${$('day').textContent.replace(/( · .*)$/, '<span class="wide">$1</span>')}</span>${sndBtn()}<button type="button" autofocus class="wout" data-act="web-out">${L('Leave', '离开')}<span class="wide">${L('', '电脑')}</span> ✕</button></div>
      <div class="wurl"><button type="button" data-act="web-home" aria-label="${L('Back to the stock site', '回股票网')}" ${k === 'stock' ? 'disabled' : ''}>‹</button><span>${LOCK}<b>www.${WEB[k][0]}.com</b>/${sub}</span></div>
      <nav class="wmarks" aria-label="${L('Bookmarks', '书签')}">${mark('web-home', favicon('stock') + L(NAMES.stock, WEB.stock[1]), k === 'stock')}${mkOn ? mark('open-mk', favicon('mates') + L(NAMES.mates, WEB.mates[1]), k === 'mates') : ''}${free ? mark('browse-bank', favicon('bank') + L(NAMES.bank, WEB.bank[1]), k === 'bank') : ''}${mark('open-power', favicon('power') + L('Electricity', '电费'), k === 'power')}${E.taxBill(s) || k === 'tax' ? mark('open-tax', favicon('tax') + L('Wealth tax', '富豪税'), k === 'tax') : ''}${free ? mark('browse-homes', favicon('nest') + L(NAMES.nest, WEB.nest[1]), k === 'nest') + mark('browse-rides', favicon('cars') + L(NAMES.cars, WEB.cars[1]) + (s.rides.off ? '<i class="dotnew"></i>' : ''), k === 'cars') + mark('browse-wear', favicon('clothes') + L(NAMES.clothes, WEB.clothes[1]), k === 'clothes') : ''}${boss.yes ? mark('open-boss', favicon('boss') + L(NAMES.boss, WEB.boss[1]), k === 'boss') : ''}</nav>`;
  };
  const NAMES = { stock: 'Stock Shack', nest: 'Nest finder', bank: 'My bank', cars: 'Motor town', power: 'Glimmer Power', tax: 'Tax office', mates: 'Fund market', boss: 'Back office', clothes: 'Fit check' };
  // The top of the stock site: its name, your account there, and its own page colour
  const stockHead = () => {
    const w = E.worth(s), d = s.eve ? E.made(s) - s.eve : 0, jump = (id, name) => `<button type="button" data-act="web-jump" data-id="${id}">${name}</button>`;
    return `<div class="wsite"><div class="wname"><svg viewBox="0 0 44 44" aria-hidden="true"><path d="M0 0h44v44H0z" fill="#e2433f"/><path d="M7 32l10-12 8 7 12-17M29 10h8v8" fill="none" stroke="#fff" stroke-width="4.500"/></svg><h1>${L('Stock Shack', '散户乐园')}<small>${L('Shares for people who are not a bank', '不在银行上班，也能买股票')}</small></h1>
      <div class="skins" role="group" aria-label="${L('Page colour', '网页底色')}">${SKINS.map(([id, c, en, yue]) => `<button type="button" data-act="skin" data-id="${id}" style="--c:${c}" aria-label="${L(en, yue)}" title="${L(en, yue)}" aria-pressed="${skin === id}"></button>`).join('')}</div></div>
      <nav class="wnav">${E.shut(s) ? '' : jump('market', L('Shares', '股票'))}${jump('side', L('My account', '我的账户'))}${jump(s.daily.length ? 'daily' : 'missions', L('Missions', '任务'))}</nav>
      <div class="wacct num"><span>${L('Total worth', '总身家')}<b>${usd(w)}</b></span><span class="held">${L('In positions', '持股总值')}<b>${usd(inPos())}</b></span><span>${L('Cash', '现金')}<b>${usd(s.cash)}</b></span><span>${L('Since yesterday', '跟昨天比')}<b class="${cls(d)}">${signed(d)}</b></span></div>
      ${E.workLeft(s) ? `<div class="warn">${workWarn()}</div>` : ''}${s.strikes ? `<div class="warn">${L('You missed rent once. Miss it again and the run is over.', '你有一次没交房租。再有一次就结束。')}</div>` : ''}</div>`;
  };
  // The exchange opens for people with some money. Before that, the sign on its door says what is inside.
  const exchSign = () => `<p class="who">${L('EXCHANGE', '交易所')}</p><h2>${LOCK} ${L(`Opens at ${usd(E.T.co.from)}`, `身家到 ${usd(E.T.co.from)} 就开`)}</h2><p>${L('In here you do not buy stocks. You start your own company, put it on the exchange, and people come to you to buy.', '进来不是买股票。是你自己开公司、上市，再等客人来跟你买。')}</p><p class="num">${L('You have ', '你现在有 ')}<b>${usd(E.worth(s))}</b></p><button class="btn" data-act="close-pop">${L('Close', '关闭')}</button>`;
  function drawRoom() {
    document.body.className = view + (s.today.odd ? ' odd-' + s.today.odd : '');
    $('web').innerHTML = view === 'pc' ? chrome('stock') + stockHead() : '';
    if (view === 'shop') shopAt === 'bank' ? Bank.draw(SHOPS.bank.words(), bankLocks(), s.job ? E.hiding(s) : [], seatOf()) : shopAt === 'intv' ? Interview.draw(SHOPS.intv.words()) : shopAt === 'glm' ? Lab.draw(SHOPS.glm.words()) : isLent(shopAt) ? Shop.lent(shopAt, SHOPS[shopAt].words(), Tenants.WHO[shopAt].look, E.night(s)) : Shop.draw(shopKey(), SHOPS[shopKey()].words(), shopAt === 'cafe' ? palHere() : '', E.night(s));
    const here = homeSpot(), deed = L('Owners only', '房东专用');
    Town.draw({ words: { rent: L('Old block', '老公寓'), walkup: homeName('walkup') + tenDot('walkup') + (isLent('walkup') ? `<small>Toby</small>` : ''), sea: homeName('sea') + tenDot('sea') + (isLent('sea') ? `<small>Jasper</small>` : ''), peak: homeName('peak'), [here]: L('Home', '家'), bank: L('Bank', '银行'), cafe: L('BRD Cafe', 'BRD 茶餐厅'), agent: L('HOM Homes', 'HOM 地产'), zap: L('ZAP Cars', 'ZAP 车行'), exch: L('Exchange', '交易所'), glm: L('GLM Lab', 'GLM 实验室') },
      locked: Object.fromEntries(['walkup', 'sea', 'peak'].filter(x => x !== here && !isLent(x)).map(x => [x, deed]).concat(E.coOpen(s) ? [] : [['exch', LOCK + ' ' + L('Locked', '锁着')]], E.night(s) ? ['bank', ...(E.coOpen(s) ? ['exch'] : [])].map(x => [x, L('Closed', '关门了')]) : [])), home: here, lets: s.lets.filter(isLent), ride: E.riding(s), bankOpen: s.phase === 'free', night: E.night(s) });
    Room.draw({ words: { ...Object.fromEntries(Object.keys(THINGS).map(x => [x, THINGS[x]()[0]])), ...(s.power.on ? {} : { tv: L('TV: no power', '电视：没电') }), pc: s.power.on ? L('Computer', '电脑') + (appNew() ? L(' · New', ' · 新功能') : '') : L('Computer: no power', '电脑：没电'), bed: L('Sleep', '睡觉'), door: L('Go out', '出门'), out: L('← Leave', '← 离开电脑') },
      using: view === 'pc', car: C.rides.filter(v => s.rides.own.includes(v.id) || v.id === 'sports' && E.gift(s)).map(v => v.id).join(), nopower: !s.power.on, shut: E.shut(s), night: E.night(s), look: s.home ? lookOf(s.home) : s.phase === 'free' || s.phase === 'won' ? 1 : 0, alert: !!s.today.event && !s.today.event.done && E.playing(s), trend: s.eve ? E.made(s) - s.eve : 0 });
    drawBox(); drawGate(); drawTodo();
  }

  // The hours left today, over the room
  function drawBox() {
    if ($('hours')) $('hours').remove();
    if (view === 'home' && s.phase === 'free' && s.home && E.playing(s)) $('room').insertAdjacentHTML('beforeend', `<button type="button" id="hours" class="num" data-act="open-life">${L(`${E.hoursLeft(s)} ${E.hoursLeft(s) === 1 ? 'activity' : 'activities'} left today`, `今天还可以做 ${E.hoursLeft(s)} 项活动`)}</button>`);
  }
  const researchPop = () => tests.people();
  /* Inside a shop: a = left, b = right. Talk lines change with the day and give away nothing secret. */
  const say = (who, lines, more = '') => show({ html: `<p class="who">${who}</p><h2>${lines[s.day % lines.length]}</h2>${more}<button class="btn" data-act="close-pop">${L('Bye', '再见')}</button>`.replace('class="btn" data-act="close-pop"', more ? 'class="btn line2" data-act="close-pop"' : 'class="btn" data-act="close-pop"') });
  // No name over their heads until you have found them today
  const rightNow = i => Math.round(s.desk.right[i] * 100), found = i => s.today.met[i] ? `${tr(C.desk.sources[i].name)} ${rightNow(i)}%` : '';
  function meet(i, hot, cold) {
    const m = E.meet(s, i), k = rightNow(i);
    if (!m.ok) return say(L('BANK STAFF', '银行同仁'), [L('"Busy. Do you work here?"', '“好忙哦。你是不是在这里上班？”')]);
    save(); drawRoom(); if (i) deed('talk-mate');
    show({ html: `<p class="who">${World.face(i)}${tr(C.desk.sources[i].name)}</p><h2>${k >= 60 ? hot : cold}</h2><p class="num">${L('Right today: ', '今天准确度：')}<b>${k}%</b></p><p>${k >= 60 ? L('Worth listening to today. Follow the tips.', '今天信得过。跟着买。') : k <= 40 ? L('Mostly wrong today. Do the opposite.', '今天多半是错的。反着买。') : L('Close to a coin flip today. Better skip.', '今天差不多像掷硬币。不跟比较好。')}</p><button class="btn" data-act="close-pop">${L('Got it', '知道')}</button>` });
  }
  const palHere = () => E.palHere(s);
  // Everyday things that a daily mission may ask for
  const deed = k => { const list = E.deed(s, k); if (list.length) { save(); draw(); setTimeout(() => missionPops(list)); } }; // after the talk is on screen, so the message lies on top
  const dailyLine = list => { const day = (list || []).filter(m => m.daily); return day.length ? L('Daily mission done: +$', '每日任务完成：+$') + int(day.reduce((n, m) => n + m.reward, 0)) : ''; };
  const lentRoom = id => ({ words: () => ({ door: L('Leave', '出门'), c: Tenants.WHO[id].name + tenDot(id) }), c: () => tenTalk(id) });
  const SHOPS = {
    walkup: lentRoom('walkup'), sea: lentRoom('sea'),
    exch: { words: () => ({ a: L('Buyers', '买家') + (s.co && s.co.st === 'live' ? ` ${s.co.come.filter(x => x.st < 2).length}` : ''), b: L('Listing desk', '上市部'), l: L('Lift', '电梯'), door: L('Leave', '出门') }), a: () => openWith(buyerSheet), b: () => openWith(coSheet), l: () => show({ html: liftPop() }) },
    exch0: { words: () => ({ a: L(`War room`, `作战室`), b: L(`Uncle Croc`, `鳄叔`), door: L(`Lift`, `电梯`) }), a: () => { show({ html: warPop() }); crocCount(); }, b: () => { openWith(crocSheet); loadBoard(); crocCount(); }, door: () => show({ html: liftPop() }) },
    exch2: { words: () => ({ b: L('Your desk', '你的桌子') + (E.fundLeft(s) && !E.fundCan(s) ? ` ${E.fundLeft(s)}` : ''), a: L('Your team', '你的团队'), door: L('Lift', '电梯') }), b: () => openWith(deskSheet), a: () => show({ html: teamPop() }), door: () => show({ html: liftPop() }) },
    exch3: { words: () => ({ a: L('Dinner', '饭局'), b: L('Favour book', '人情簿'), door: L('Lift', '电梯') }), a: () => s.hall && s.hall.ask !== undefined ? show({ html: askPop() }) : openWith(dineSheet), b: () => openWith(favSheet), door: () => show({ html: liftPop() }) },
    intv: { words: () => tests.words(), door: () => { shopAt = 'bank'; drawRoom(); Bank.put('i'); }, d: () => { shiftEnd = null; openWith(jobSheet); }, t1: () => SHOPS.bank.t1(), t2: () => SHOPS.bank.t2(),
      b: () => say(L('MS TAM, BANK MANAGER', '谭经理'), [L('"Ask those two first. One of them is worth it today."', '“开始之前，先问问那两个人。”'), L('"Not sure? Skip it. Nobody fails for waiting."', '“不确定就跳过。没有人因为等而不合格。”')]) },
    bank: { words: () => (!s.job ? { a: L('Plans', '投资'), b: L('Manager', '经理'), i: tests.room(), door: L('Leave', '出门') } : { a: L('Plans', '投资'), b: L('Manager', '经理'), d: seatOf() >= E.T.ownRoom ? L('Your office', '你的办公室') : L('Your desk', '你的桌子'), r: L('Research', '研究部'), c: seatOf() === 6 ? L('Chairman', '主席') : L('Chairman', '主席办公室'), o: seatOf() === 4 || seatOf() === 5 ? '' : E.access(s, 'o') ? L('Old office', '你的旧办公室') : L('Private office', '独立办公室'), p: E.phoneOn(s) ? L('Phone', '电话') + (E.phoneWaits(s).length ? `<small class="ringing">${L('Ringing', '响了')}</small>` : '') : '', door: L('Leave', '出门'), t1: found(1) || '?', t2: found(2) || '?' }), a: () => openWith(investSheet), p: officePick, o: () => say(L('YOUR OLD OFFICE', '你的旧办公室'), [L('The plant got your room. It was promoted too.', '办公室现在给了一盆植物。它也升职了。')]),
      b: () => { if (!s.job && !s.desk.trial) { shiftEnd = null; return openWith(jobSheet); } deed('talk-boss'); say(L('MS TAM, BANK MANAGER', '谭经理，银行经理'), s.job ? [L(`"You sit at ${SEAT[seatOf()]()}. The tea is not free."`, `“你坐${SEAT[seatOf()]()}。茶就不包了。”`), L('"The bosses watch how much you lose, not only what you win."', '“上面不只看你赚多少，还看你赔多少。”')] : [L('"The desk is ready. Go to the interview room."', '“桌子和电脑都准备好了，去面试室吧。”')], s.job ? `<p class="num">${L('Your rank: ', '你的职级：')}${tr(C.desk.ranks[s.desk.rank])}</p>` : `<button class="btn" data-act="iv-room">${L('Go to the interview room', '去面试室')}</button>`); },
      i: () => { if (s.desk.trial) return acts['iv-room'](); shiftEnd = null; openWith(jobSheet); },
      t1: () => meet(1, L('"I saw a page I should not have seen."', '“我复印的时候，看到一张不该看到的纸。”'), L('"Paper jam. I read nothing today."', '“今天卡纸。什么都看不到。”')),
      t2: () => meet(2, L('"I had dinner with my uncle. Say nothing."', '“昨晚跟叔叔吃饭，听到消息。不要跟别人说。”'), L('"Trust me. I have a feeling."', '“信我啦。我有感觉。”')),
      d: () => { Bank.sit(); shiftEnd = null; openWith(jobSheet); }, r: () => { const r = E.seeLab(s); if (!r.ok) return toast(r.msg); save(); draw(); show({ html: researchPop() }); missionPops(r.missions); },
      c: () => { const r = E.meetChair(s); if (!r.ok) return toast(r.msg); save(); draw(); deed('talk-chair'); say(L('MR KWOK, THE CHAIRMAN', '郭主席'), r.first && seatOf() !== 6 ? [L('"Nobody walks in here by luck. I will remember your face."', '“没人是靠运气进来的。我记得你的脸。”')] : seatOf() === 6 ? [L('"This chair is very low. Is my old one comfortable?"', '“这张椅子好矮。我以前那张好不好坐？”'), L('"I drew you a chart. In crayon."', '“我画了一张图给你。用蜡笔画的。”'), L('"Coffee, boss?"', '“老板，要不要喝咖啡？”')] : seatOf() === 5 ? [L('"These boxes? Nothing. I just like boxes."', '“这些纸箱？没事，我只是喜欢纸箱。”'), L('"You look at my chair a lot lately."', '“你最近常常看着我的椅子哦。”')] : [L('"What is behind that door? The reason I sleep here."', '“那扇门后面是什么？是我得睡在这里的原因。”'), L('"I also started with a debt. Mine was bigger."', '“我也是从欠钱开始的。我欠的更多。”'), L('"Buy when you can wait. Sell when you cannot sleep."', '“等得起才买。睡不着就要卖。”')], r.first ? `<p>${L('From now on, a new home loan costs you 0.1 points less every week.', '以后新办的房屋贷款，每星期利率低 0.1 点。')}</p>` : ''); missionPops(r.missions); } },
    cafe: { words: () => ({ a: s.phase === 'free' ? L('Eat', '吃饭') : L('Chat', '聊天'), b: L('Work', '上班'), c: palHere() ? s.pals.includes(palHere()) ? PAL[palHere()]()[1] : L('New face', '新面孔') : '', door: L('Leave', '出门') }), b: () => openWith(cafeSheet), c: palPop,
      a: () => { if (s.phase !== 'free') return SHOPS.cafe.talk(); eatAt = 'cafe'; openWith(foodSheet); },
      talk: more => { deed('talk-street'); say(L('A REGULAR', '街坊'), [
        L('"Breadwin never made me rich. It never made me cry either."', '“包赢从来没让我发财，不过也没让我哭过。”'),
        L('"I put it all in one stock once. Now I order the small tea."', '“我试过一次全押一只股票。现在喝小杯奶茶。”'),
        L('"Rent day comes every week. Funny how it surprises me."', '“每个星期都交房租，但我每次都吓到。”'),
        L('"Some people shout news all day. Listen to who is right, not who is loud."', '“有些人整天大声爆料。要听谁准，不是听谁大声。”')], more); } },
    glm: { words: () => ({ door: L('Leave', '出门'), a: L('Counter', '柜台'), t: L('Time room', '时间室'), b: L('Ball room', '水晶球室'), m: L('Memory room', '记忆室') }), a: () => { labGot = null; sure = ''; openWith(labCounter); },
      t: () => labTalk('clock', L('TIME ROOM', '时间室'), [L('"I started this test tomorrow."', '“这个测试我明天开始做的。”'), L('"Do not press the red one. I pressed it. It is Tuesday again."', '“不要按红色那颗。我按过，然后又是星期二。”')]),
      b: () => labTalk('ball', L('BALL ROOM', '水晶球室'), [L('"It is always right. It just hates drama."', '“它每次都对。不过它很讨厌大场面。”'), L('"I asked it about lunch. It said noodles. It was noodles."', '“我问它午餐吃什么，它说面。真的是面。”')]),
      m: () => labTalk('spray', L('MEMORY ROOM', '记忆室'), [L('"Hello! Who are you? Hello! Who are you?"', '“你好！你是哪位？你好！你是哪位？”'), L('"We tested it on the boss. He thinks he works here."', '“我们在老板身上试过。他以为自己在这里打工。”')]) },
    zap: { words: () => ({ a: L('Motorcycles', '摩托车'), b: L('Cars', '汽车'), door: L('Leave', '出门') }), a: () => { sure = ''; openWith(() => rideSheet('two')); }, b: () => { sure = ''; openWith(() => rideSheet('car')); } },
    agent: { words: () => ({ a: L('Model flat', '样板房'), b: L('Agent', '中介'), door: L('Leave', '出门') }), a: () => { viewing = null; dealing = false; openWith(agentSheet); },
      b: () => { deed('talk-agent'); say(L('KELVIN, YOUR AGENT', 'Kelvin，房产中介'), s.home ? [L('"Best customer I ever had. The only one, too."', '“你是我最好的客人。也是唯一一个。”'), L('"Buying or selling? Every paper goes through my hands. I washed them."', '“买还是卖？所有文件都要经过我的手。我洗过手了。”')] : [
        L('"Rent goes up every week. The price on that model does not."', '“房租每星期涨，那间的价钱就不会。”'),
        L('"Pay a part now and the rest every day. Just do not fall behind."', '“付首付就能搬进去，之后每天还。千万不要拖。”'),
        L('"Big window. You can watch other people pay rent."', '“是大窗户哦，可以看着别人交房租。”')], `<button class="btn" data-act="to-site">${s.lets.length ? L('Buy or sell a home', '买房或卖房') : L('Buy a home', '买房')}</button>`); } }
  };
  let shopAt = 'cafe', storey = 1; // the exchange has three floors
  const shopKey = () => shopAt === 'exch' && storey !== 1 ? 'exch' + storey : shopAt;
  /* Upstairs at the exchange: the lift, moves on your own price, news, dinners and favours. */
  const hallWhy = n => n === 2 ? L('Only for CEOs of a listed company', '有公司上市才能进') : E.worth(s) < E.T.hall.from ? L(`You need to be worth ${usd(E.T.hall.from)}`, `身家要有 ${usd(E.T.hall.from)}`) : L('Somebody has to bring you: meet the bank chairman, or let the big fund hear your news first', '要有人带你进去：先认识银行主席，或把消息先告诉基金');
  const FLOORS = () => [[3, L('The top table', '贵宾厅'), L('Dinners and favours', '饭局同人情')], [2, L('Your office', '你的操盘室'), L('Trade your fund, 60 seconds a session', '基金开盘，每个时段 60 秒')], [1, L('Listing hall', '上市大堂'), L('Start a company, meet buyers', '开公司、见买家')], [0, L(`Basement`, `地下室`), L(`Nobody ever mentions this one`, `从来没人提过这一层`)]];
  const liftPop = () => `<p class="who">${L('EXCHANGE', '交易所')}</p><h2>${L('Which floor?', '去哪一层？')}</h2><div class="floors">${FLOORS().map(([n, name, what]) => { const open = E.floorOpen(s, n), here = n === storey; return `<button type="button" data-act="lift" data-n="${n}" ${here || !open ? 'disabled' : ''}${here ? ' aria-current="true"' : ''}><b class="num">${n || 'B'}</b><span><b>${open ? '' : LOCK + ' '}${name}</b><small>${here ? L('You are here', '你在这一层') : open ? what : hallWhy(n)}</small></span></button>`; }).join('')}</div><button class="btn line2" data-act="close-pop">${L('Stay', '先不去')}</button>`;
  /* The basement: a club that attacks share prices together, like Soros and the pound. Locked until enough real players are here; only the rules can be read. */
  let crocMany = null; // signed-up players, from the server. Until it answers: the ones on the rich list
  const CROC_NEED = 20, crocHave = () => Math.min(CROC_NEED, crocMany === null ? (board || []).length : crocMany);
  const crocCount = async () => { try { const n = await (cloud || reader).people(); if (n > 0) crocMany = n; } catch (e) { return; } if (sheet.open && openSheet && openSheet.of === crocSheet) draw(); };
  const CROCPIC = { hunt: '<path d="M4 34C14 30 18 8 30 8s14 16 16 26" fill="none" stroke="#ff5a63" stroke-width="3"/><circle cx="30" cy="12" r="9" fill="none" stroke="#fff" stroke-width="2.500"/><path d="M30-1v8M30 17v8M17 12h8M35 12h8" stroke="#fff" stroke-width="2.500"/>', mask: '<path d="M6 12q19-9 38 0 1 20-11 20-5 0-8-6-3 6-8 6Q5 32 6 12z" fill="#fff"/><path d="M12 18q5-3 9 1-4 5-9-1zM38 18q-5-3-9 1 4 5 9-1z" fill="#0d1a15"/>', wall: '<circle cx="25" cy="20" r="18" fill="none" stroke="#4a5a52" stroke-width="4"/><path d="M25 2a18 18 0 1 1-17 12" fill="none" stroke="#ffd93b" stroke-width="4" stroke-linecap="round"/><path d="M13 25l6-7 6 5 5-10 7 5" fill="none" stroke="#fff" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>', bell: '<path d="M25 5q13 2 13 18l4 8H8l4-8Q12 7 25 5z" fill="#ffd93b"/><circle cx="25" cy="35" r="4" fill="#ffd93b"/><path d="M4 14q-3 7 0 13M46 14q3 7 0 13" fill="none" stroke="#fff" stroke-width="2.500"/>' };
  const crocBar = () => { const n = crocHave(); return `<div class="crocbar"><p><b class="num">${n} / ${CROC_NEED}</b><span>${L(`registered players`, `位已注册玩家`)}</span></p><div class="crocpeople" role="img" aria-label="${n} / ${CROC_NEED}">${Array.from({ length: CROC_NEED }, (_, i) => `<svg viewBox="0 0 20 24" aria-hidden="true" class="${i < n ? 'on' : ''}"><circle cx="10" cy="7" r="5.500"/><path d="M0 24q0-10 10-10t10 10z"/></svg>`).join('')}</div></div>`; };
  const crocLock = () => `<button type="button" class="btn croclock" disabled>${LOCK} ${L(`Join the Crocodile Club`, `加入大鳄会`)}<small class="num">${L(`${CROC_NEED - crocHave()} more players to go`, `还差 ${CROC_NEED - crocHave()} 位玩家`)}</small></button>`;
  const crocSheet = () => head(L(`The Crocodile Club`, `大鳄会`), L(`Not open yet`, `还没开放`)) + `<div class="crocbox"><div class="crochero"><svg viewBox="-70 -124 140 146" aria-hidden="true">${Shop.croc}</svg><div><b>${L(`Uncle Croc`, `鳄叔`)}</b><p>${L(`"You did not see me. This room is not on the map."`, `「你没见过我。这个房间，地图上没有。」`)}</p><p>${L(`"When a price is a lie, we pull it down. Together, and all at once."`, `「有些股价是骗人的。我们就一起，一口气把它拉下来。」`)}</p></div></div>
    <ol class="crocsteps">${[['hunt', L(`Pick a bubble`, `挑一个泡沫`), L(`Only a share price far above what the company is really worth can be attacked. Three hunters open the hunt.`, `股价远高于真正价值才能打。凑满 3 个人才能开打。`)], ['mask', L(`First, enough money`, `先比本钱`), L(`Both sides put money in, in secret. Crocodiles with less than the other side go home at once, and lose 20%.`, `两边暗中下注，互相看不到。大鳄的钱比对面少，马上收工，亏两成。`)], ['wall', L(`Then, 60 seconds`, `再比 60 秒`), L(`Enough money? Then the CEO has 24 real hours to trade one session. The more money you brought, the more he has to earn.`, `大鳄钱够多，CEO 就要在现实 24 小时内开一次市。大鳄的钱越多，他要赚越多才撑得住。`)], ['bell', L(`The bell`, `揭晓`), L(`It goes by how close he gets. 90% of the target: the crocodiles win only 10% of the other side's money. Right on target: a draw. Above it, the crocodiles begin to lose, never more than half.`, `看 CEO 做到多少。做到目标九成，大鳄只赢到对面一成的钱。刚好达标就打平。超标，大鳄才开始亏，最多亏一半。`)]].map(([k, a, b]) => `<li><svg viewBox="-2 -4 54 46" aria-hidden="true">${CROCPIC[k]}</svg><span><b>${a}</b>${b}</span></li>`).join('')}</ol>
    <div class="crocsides"><div><b>${L(`Crocodiles`, `大鳄会`)}</b><p>${L(`Secret. You win when the price falls.`, `秘密行动。股价跌，你就赢。`)}</p></div><div><b>${L(`Defenders`, `护盘团`)}</b><p>${L(`The CEO and friends. You win when the price stays up.`, `CEO 和他的战友。股价撑得住，你就赢。`)}</p></div></div>
    ${crocBar()}${crocLock()}<button type="button" class="btn line2 wide" data-act="croc-call">${L(`Call more people`, `找更多人来`)}</button><p class="soft">${L(`The rules may still change before it opens.`, `开放之前，规则可能会再调整。`)}</p></div>`;
  const warPop = () => `<p class="who">${L(`WAR ROOM`, `作战室`)}</p><h2>${L(`The wheel does not turn`, `轮子转不动`)}</h2><p>${L(`One person cannot attack a company, and one person cannot defend it. This door opens when 20 players have registered.`, `一个人打不了，也守不住。满 20 位已注册玩家，这道门才会开。`)}</p>${crocBar()}<button class="btn" data-act="close-pop">${L(`OK`, `好`)}</button>`;
  const crocCall = async () => { const url = 'https://zoeportaljump-sketch.github.io/the-system/', text = L(`I found a secret room in Candle City. It opens when 20 of us play.`, `我在蓝筹大亨找到一间秘密地下室，满 20 个人玩才会开门。`); try { if (navigator.share && matchMedia('(pointer: coarse)').matches) { await navigator.share({ text, url }); return; } await navigator.clipboard.writeText(text + ' ' + url); toast(L(`Link copied. Send it to a friend.`, `已拷贝链接，传给朋友吧。`)); } catch (e) { if (e.name !== 'AbortError') toast(url); } };
  const WHO = [() => L('Mr Kwok, bank chairman', '郭主席，银行主席'), () => L('Percy, fund manager', 'Percy，基金经理'), () => L('Uncle Bo, newspaper owner', '宝叔，报社老板'), () => L('Mr Mak, head watchdog', '麦处长，监管处长')], WHOS = [() => L('Mr Kwok', '郭主席'), () => L('Percy', 'Percy'), () => L('Uncle Bo', '宝叔'), () => L('Mr Mak', '麦处长')], FACE = ['🏦', '💼', '📰', '🔍'];
  const heatBar = () => { const h = E.hallSee(s).heat, p = E.hallRisk(s); return `<h3>${L('Watchdog looking at you', '监管注意')} <span class="num ${p ? 'down' : ''}">${h}%</span></h3><div class="cobar heat"><i style="width:${h}%"></i></div><p class="num">${p ? L(`Chance to be caught tonight: <b class="down">${(p * 100).toFixed(1)}%</b>. The fine is 15% of your shares, and nobody can buy for ${E.T.hall.stop} days.`, `今晚被抓到的概率：<b class="down">${(p * 100).toFixed(1)}%</b>。罚你自己在资金池的钱 15%，还要停牌 ${E.T.hall.stop} 天。`) : L(`Under ${E.T.hall.safe}% nobody checks you. It cools down every night.`, `${E.T.hall.safe}% 或以下不会查你。每晚会自己下降。`)}</p>`; };
  const hallBtn = (k, who, name, text, up, cost) => { const why = E.hallCan(s, k); return `<div class="caller hallmove"><i aria-hidden="true">${up}</i><b>${name}</b><p>${text}</p><button type="button" class="btn" data-act="hall-move" data-k="${k}"${who ? ` data-who="${who}"` : ''} ${why ? 'disabled' : ''}>${why ? tr(why) : L('Do it', '做')}${!why && cost ? `<small class="num">${cost}</small>` : ''}</button></div>`; };
  const upHead = (a, b) => { const c = s.co; return head(a, `${esc(c.name)} · ${L(`${usd(E.coCap(c))} managed`, `管理中 ${usd(E.coCap(c))}`)}`) + (E.coStopped(s) ? `<p class="down"><b>${L('The watchdog stopped trading in your company.', '监管处把你的公司停牌了。')}</b></p>` : '') + (b || ''); };
  function priceSheet() {
    if (!E.floorOpen(s, 2)) return head(L('Move the price', '动股价'), '') + `<p>${hallWhy(2)}</p>`; const c = s.co;
    return upHead(L('Move the price', '动股价')) + heatBar() + `<div class="moves">${hallBtn('push', '', L('Pay people to buy', '找人拉高股价'), L('The price jumps 8% now. It falls back 2.5% on each of the next 3 nights. The watchdog looks at you: +35%.', '股价马上涨 8%，之后 3 晚每晚跌回 2.5%。监管注意 +35%。'), '📈', '−' + usd(E.hallCost(s, 'push')))}${hallBtn('back', '', L('Buy shares back', '回购'), L('You own 2% more, and the price goes up 1%. Clean.', '你多持有 2%，股价涨 1%。正当做法。'), '🧲', '−' + usd(E.hallCost(s, 'back')))}${hallBtn('pay', '', L('Pay a dividend', '派息'), L('You get 2% of your shares in cash and the price falls 2%. Tomorrow\'s buyers offer 3% more. Watchdog −10%.', '从你自己在资金池的钱拿 2%，股价跌 2%。明天客人出价高 3%。监管注意 −10%。'), '💵', '+' + usd(Math.floor(E.coValue(s) * E.T.hall.part)))}</div><p class="soft">${L('One move a day, and news counts as one.', '一天只能做一样，放消息也算一样。')}</p>`;
  }
  function newsSheet() {
    if (!E.floorOpen(s, 2)) return head(L('News desk', '消息台'), '') + `<p>${hallWhy(2)}</p>`;
    return upHead(L('Your company has news. Who hears it first?', '你的公司有消息，先告诉谁？')) + heatBar() + `<div class="moves">${hallBtn('news', 'all', L('Everybody at once', '所有人一起知道'), L('Safe. The price goes up 1%. Watchdog −10%.', '最安全。股价涨 1%，监管注意 −10%。'), '📢')}${hallBtn('news', 'fund', L('The big fund', '基金'), L('They buy early: +2.5%. The fund manager owes you a favour. Watchdog +30%.', '他们抢先买，股价涨 2.5%。基金经理欠你一个人情。监管注意 +30%。'), '💼')}${hallBtn('news', 'nephew', L("Jasper, the boss's nephew", 'Jasper，老板的侄子'), L('The whole city knows in ten minutes. 60%: +6%. 40%: he tells it wrong, −5%. Watchdog +5%.', '十分钟后全城都知道。六成概率涨 6%，四成概率他说错，跌 5%。监管注意 +5%。'), '🤫')}</div><p class="soft">${L('News comes once every 3 days. It counts as your one move of the day.', '每 3 天才有一次消息，算进当天那一样。')}</p>`;
  }
  const favDots = n => `<span class="favs" role="img" aria-label="${L(`${n} favours`, `${n} 个人情`)}">${'●'.repeat(n)}${'○'.repeat(E.T.hall.most - n)}</span>`;
  function dineSheet() {
    const w = E.dineIn(s), h = E.hallSee(s); if (!E.floorOpen(s, 3)) return head(L('Dinner', '饭局'), '') + `<p>${hallWhy(3)}</p>`;
    return head(L('Next to whom do you sit?', '你坐在谁旁边？'), w ? L(`Next dinner in ${w} ${w === 1 ? 'day' : 'days'}`, `${w} 天后有下一顿饭`) : L('One dinner a week', '每星期一顿饭')) + `<div class="moves four">${E.C.hall.map((p, i) => `<div class="caller hallmove"><i aria-hidden="true">${FACE[i]}</i><b>${WHO[i]()}</b><p>${favDots(h.fav[i])}<br>${L(`+1 favour. ${WHOS[p.foe]()} does not like it: −1.`, `人情 +1。${WHOS[p.foe]()}会不高兴：−1。`)}</p><button type="button" class="btn" data-act="hall-dine" data-i="${i}" ${w ? 'disabled' : ''}>${L('Sit here', '坐这里')}</button></div>`).join('')}</div>`;
  }
  const FAVOUR = [() => L('Says something nice about you: credit score up 8.', '帮你说好话：信用分 +8。'), () => L('Comes to buy 8% of your company, 15% over the price.', '来买你公司 8%，出价比市价高 15%。'), () => L('Hides your next bad night: the price will not fall that night.', '帮你压下一则坏消息：下次大跌那晚，股价不会跌。'), () => L('Looks the other way: watchdog −50%.', '睁一只眼闭一只眼：监管注意 −50%。')];
  function favSheet() {
    const h = E.hallSee(s); if (!E.floorOpen(s, 3)) return head(L('Favour book', '人情簿'), '') + `<p>${hallWhy(3)}</p>`;
    return head(L('Favour book', '人情簿'), L('Who owes you. Money cannot buy these', '谁欠你人情。用钱买不到')) + `<div class="moves four">${E.C.hall.map((p, i) => { const why = E.favCan(s, i); return `<div class="caller hallmove"><i aria-hidden="true">${FACE[i]}</i><b>${WHO[i]()}</b><p>${favDots(h.fav[i])}<br>${FAVOUR[i]()}</p><button type="button" class="btn" data-act="hall-use" data-i="${i}" ${why ? 'disabled' : ''}>${why ? tr(why) : L('Use one favour', '用一个人情')}</button></div>`; }).join('')}</div>`;
  }
  const askPop = () => { const i = s.hall.ask; return `<p class="who">${WHO[i]()}</p><h2>${[L('"A small story about my bank. Can you lose it?"', '“我的银行有件小事。你可不可以当作没看到？”'), L('"Say you never saw me here."', '“有人问起，就说没见过我。”'), L('"One name must not be in my paper. Yours is fine."', '“有个名字不能见报。你的名字就没关系。”'), L('"I need a quiet week. Can you help?"', '“我想安静一个星期。能不能帮忙？”')][i]}</h2><p class="num">${L('Help: +1 favour, watchdog +25%. Say no: nothing happens.', '帮：人情 +1，监管注意 +25%。不帮：没事发生。')}</p><button class="btn" data-act="hall-ask" data-y="1">${L('Help', '帮忙')}</button><button class="btn line2" data-act="hall-ask">${L('Say no', '不帮')}</button>`; };
  /* The second floor is your own office: the trading desk of your fund (js/fund.js) and the people who help you with the price. */
  const fundSkill = () => s.sectors && s.sectors.length ? s.sectors.reduce((a, b) => a + b, 0) / s.sectors.length : null, AT = [5, 12, 27];
  const fundGuess = (n, x) => { x = Math.max(2, Math.min(30, x)); const f = C.firms[n - 1].after, i = x < AT[1] ? 0 : 1, a = Math.log(f[i]), v = Math.exp(a + (Math.log(f[i + 1]) - a) * (x - AT[i]) / (AT[i + 1] - AT[i])); return v >= 100 ? Math.round(v / 10) * 10 : Math.round(v / 5) * 5; };
  const fundBest = () => { const x = fundSkill(); return x === null ? 0 : fundGuess(2, x) < fundGuess(1, x) * 1.1 ? 1 : fundGuess(3, x) < fundGuess(2, x) * 1.25 ? 2 : 3; };
  const coTitle = c => c.st === 'live' ? RKT[rkMine(c)] : L('Founder', '创业者');
  const coCandles = h => { const A = h.slice(-24), lo = Math.min(...A.map(x => x[2])), hi = Math.max(...A.map(x => x[1])), Y = p => (8 + (1 - (p - lo) / (hi - lo || 1)) * 104).toFixed(1), n = Math.max(12, A.length), W = 340 / n; return `<svg class="cocandles" viewBox="0 0 340 120" preserveAspectRatio="none" role="img" aria-label="${L('Share price, one candle for every session', '股价，每根 K 棒是一个时段')}">${A.map(([o, H, l, z], i) => { const x = i * W + W / 2, w = Math.min(18, W * .62), c = z >= o ? 'up' : 'dn'; return `<path class="${c}" d="M${x.toFixed(1)} ${Y(H)}V${Y(l)}"/><rect class="${c}" x="${(x - w / 2).toFixed(1)}" y="${Math.min(Y(o), Y(z))}" width="${w.toFixed(1)}" height="${Math.max(2.5, Math.abs(Y(o) - Y(z))).toFixed(1)}"/>`; }).join('')}</svg>`; };
  function deskSheet() {
    if (!E.floorOpen(s, 2)) return head(L('Your desk', '你的桌子'), '') + `<p>${hallWhy(2)}</p>`; const c = s.co, px = E.fundPx(c), left = E.fundLeft(s), why = E.fundCan(s), add = E.fundAddCan(s, 100), lock = E.fundLocked(s);
    return head(esc(c.name), `${tr(firmOf(c.kind).name)} · ${coTitle(c)}`) + `<div class="duo"><div><button type="button" class="rkdesk" data-act="rk-guide">${Ranks.chip(rkMine(c), 84, c.n || 0)}<span><b>${RKN[rkMine(c)]}</b>${rkRoad(rkMine(c), Math.round(px * 100), c.n || 0)}</span></button><div class="fundpx num"><span><small>${L('Share price', '股价')}</small><b>$${px.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</b></span><span><small>${L('Since the listing', '上市至今')}</small><b class="${cls(Math.round(px * 100) - 10000)}">${coPct(px / 100 - 1)}</b></span></div>${c.h && c.h.length ? coCandles(c.h) : `<p class="fundempty">${L('Your first candle appears after the first session.', '开完第一个时段，就会有第一根 K 棒。')}</p>`}
      ${kindRow(c)}<div class="fundday num"><b>${L(`Sessions today ${E.T.fund.day - left} / ${E.T.fund.day}`, `今天开盘 ${E.T.fund.day - left} / ${E.T.fund.day}`)}</b><span aria-hidden="true">${Array.from({ length: E.T.fund.day }, (_, i) => `<i class="${i < E.T.fund.day - left ? 'on' : ''}"></i>`).join('')}</span></div>
      ${mk.own ? `<button type="button" class="mkowner num" data-act="open-holds"><span><b>${+mk.own.holders ? L(`You manage ${usd(+mk.own.held)} for ${mk.own.holders} ${+mk.own.holders === 1 ? 'player' : 'players'}`, `帮 ${mk.own.holders} 位玩家管理 ${usd(+mk.own.held)}`) : L('Your money pool', '你的资金池')}</b><small>${L('Shares, options and day trades: who, when, how much', '股票、期权、日内交易：谁、何时、多少')}</small></span><i aria-hidden="true">›</i></button>` : ''}
      ${mkOn && account.user && SLOT < 2 ? `<button type="button" class="lvbox" role="checkbox" data-act="fund-pub" aria-checked="${(s.pub !== false)}"><i aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 12l5 5 9-10"/></svg></i><span><b>${L('Wait for people first', '开盘前等人进来')}</b><small>${L('Tells everybody and counts down 10 seconds', '通知所有玩家，倒数 10 秒')}</small></span></button>` : ''}
      <button type="button" class="btn cowide" data-act="fund-go" ${why ? 'disabled' : ''}>${why ? tr(why) : L('Ring the bell', '开盘')}<small>${why ? L('New sessions tomorrow', '明天再开') : L('60 seconds, live', '60 秒，即时买卖')}</small></button>
      <p class="soft cowhy">${L('Only you trade this fund. On days you do not open it, only news can move the price.', '这只基金只有你能开盘。你没开盘的日子，只有突发消息会影响股价。')}</p></div>
      <div><h3>${L('Put more of your own money in', '自己再加钱')}</h3><p class="soft cowhy">${L(`At today's price. The price does not move. More of your own money also means a bigger bonus. ${E.fundLock(s) ? `It stays in for ${E.fundLock(s)} ${E.fundLock(s) === 1 ? 'day' : 'days'}.` : ''}`, `用今天的股价，不会推高股价。自己放得多，分红也多一点。${E.fundLock(s) ? `至少要放 ${E.fundLock(s)} 天。` : ''}`)}</p>
      ${add ? `<p class="warn">${tr(add)}</p>` : `<div class="rises">${cashBar('fund-add', E.coPut(s, 100), E.T.fund.least)}</div>`}
      ${sellMine()}<div class="terms fundown num" style="--n:3"><span>${L('Money managed', '管理资产')}<b>${usd(E.coCap(c))}</b></span><span>${L('Your own money', '你自己放了')}<b>${usd(E.coValue(s))}</b></span><span>${L('Bonus earned', '分红收入')}<b class="up">${usd(c.fees || 0)}</b></span></div>${mk.noFee ? '' : `<button type="button" class="bonusask" data-act="bonus-how">${L('How does the bonus work?', '分红怎么算？')}</button>`}${lock ? `<p class="soft">${L(`New money is locked for ${lock} more ${lock === 1 ? 'day' : 'days'}. Until then you cannot sell.`, `新加的钱还要放 ${lock} 天，之前不能卖。`)}</p>` : ''}</div></div>`;
  }
  // Another kind of fund, for a fee
  const kindRow = c => `<div class="fundset"><button type="button" class="mkowner num" data-act="fund-name"><span><b>${esc(c.name)}</b><small>${L('Change the name', '改公司名称')}</small></span><i aria-hidden="true">›</i></button><button type="button" class="mkowner num" data-act="fund-kind"><span><b>${tr(firmOf(c.kind).name)}</b><small>${L('Change the type of fund', '换基金类型')}</small></span><i aria-hidden="true">›</i></button></div>`;
  const namePop = () => { const c = s.co, wait = E.nameWait(s); return `<p class="who">${esc(c.name)}</p><h2>${L('Change the name', '改公司名称')}</h2>${wait ? `<p class="warn">${L(`Again in ${wait} ${wait === 1 ? 'day' : 'days'}.`, `${wait} 天后才能再改。`)}</p>` : `<p>${L('Free, once every 7 days. Everybody sees the new name on the market.', '免费，7 天可以改一次。整个股市都会看到新名称。')}</p><label for="fund-newname">${L(`New name, ${E.NAME_MAX} letters at most`, `新名称，最多 ${E.NAME_MAX} 个字`)}</label><input id="fund-newname" type="text" maxlength="${E.NAME_MAX}" autocomplete="off" enterkeyhint="done" placeholder="${esc(c.name)}"><button class="btn" data-act="fund-name" data-go="1">${L('Use this name', '用这个名称')}</button>`}<button class="btn line2" data-act="close-pop">${wait ? L('OK', '知道') : L('Cancel', '取消')}</button>`; };
  const kindPop = () => { const c = s.co, why = E.kindCan(s), fee = E.kindFee(s); return `<p class="who">${esc(c.name)}</p><h2>${L('Change the type of fund', '换基金类型')}</h2><p class="num">${L(`Costs ${usd(fee)}, 2% of the company. Your price and your shareholders stay.`, `收 ${usd(fee)}（公司市值 2%）。股价和股东不变。`)}</p><p><b>${L('Change as often as you like, and trade right away.', '随时可以换，换完马上可以开盘。')}</b></p>${why ? `<p class="warn">${tr(why)}</p>` : ''}<div class="kinds">${C.firms.map((f, i) => `<button type="button" data-act="fund-kind" data-k="${f.id}" ${why || f.id === c.kind ? 'disabled' : ''} class="${f.id === c.kind ? 'now' : ''}"><i aria-hidden="true">${'<u></u>'.repeat(i + 1)}</i><span><b>${tr(f.name)}</b><small>${tr(f.text)}</small></span><em class="num">${f.id === c.kind ? L('Now', '现在') : '−' + usd(fee)}</em></button>`).join('')}</div><button class="btn line2" data-act="close-pop">${L('Keep it as it is', '先不换')}</button>`; };
  const fundPlay = () => { const why = E.fundCan(s); if (why) return toast(tr(why)); const c = s.co, n = E.fundN(c), rules = !s.did.fundrules; let was = null;
    Fund.play({ n, name: esc(c.name), rules, soon: () => { if (!mkOn || !mkReady() || E.fundCan(s)) return null; const say = () => mkTurn(async () => { try { await mkMine(false); if (s.mk && s.mk.id) { live.fresh(s.mk.id); await cloud.market('soon', { p_fund: s.mk.id, p_open: (s.pub !== false) }); } } catch (e) { /* a session of your own */ } }); say(); return s.pub !== false ? { people: () => s.mk && s.mk.id ? live.seats(s.mk.id) : { n: 0, who: [] } } : null; }, start: () => { const r = E.fundBegin(s); if (!r.ok) { toast(tr(r.msg)); return null; } s.did.fundrules = true; save(); mkSync(true); return { px: r.px, eyes: r.eyes, value: me => r.px * (1 + E.fundMove(r.n, r.px, me, r.half)), at: s.today.fund, of: E.T.fund.day }; },
      mark: pot => { E.fundMark(s, pot); save(); mkBeat(pot); }, done: (pot, hi, lo) => { if (was === null) was = rkMine(c); const r = E.fundEnd(s, pot, hi, lo); played('fund-end:' + (r.move >= 0 ? 'up' : 'down')); save(); draw(); mkSync(); return { half: r.half, me: r.me, move: r.move, px: r.px, mine: r.mine, h: s.co.h, left: E.fundLeft(s), par: E.T.fund.par[n] }; }, money: signed, closed: () => { if (sheet.open) reopen(); else openWith(deskSheet); if (was !== null && s.co) rkStep(was, rkMine(s.co)); } }); };
  const fundTry = () => { const k = $('co-name'); if (k) coPick.name = k.value; Fund.test({ names: C.firms.map(f => tr(f.name)), done: x => { E.fundTest(s, x); save(); return { best: fundBest(), after: [1, 2, 3].map(n => fundGuess(n, fundSkill())), times: s.sectors.length }; }, pick: n => { coKeep(C.firms[n - 1].id); }, closed: () => { if (sheet.open) reopen(); } }); };
  // Your people by the sofa: the price and the news. One move a day
  const teamPop = () => `<p class="who">${L('YOUR TEAM', '你的团队')}</p><h2>${L('"Boss, what do we do today?"', '「老板，今天要做什么？」')}</h2><button class="btn" data-act="team-price">${L('Move the price', '动股价')}</button><button class="btn" data-act="team-news">${L('Give out news', '放消息')}</button><button class="btn line2" data-act="close-pop">${L('Nothing', '没事，继续聊')}</button>`;
  /* The sell side: your own company. coSheet is the listing desk, buyerSheet the people who want your shares. */
  // No type is chosen for you: it used to stand on the first one, and went back to it when the page was loaded again
  const COKIND = 'system-game-cokind', coKeep = k => { coPick.kind = k; try { if (k) sessionStorage.setItem(COKIND, k); else sessionStorage.removeItem(COKIND); } catch (e) { /* chosen again after a reload */ } };
  let coPick = { kind: (() => { try { const k = sessionStorage.getItem('system-game-cokind'); return C.firms.some(f => f.id === k) ? k : ''; } catch (e) { return ''; } })(), part: 25, name: '', sell: 25, price: 0 };
  const coPct = v => (v >= 0 ? '+' : '−') + Math.abs(v * 100).toFixed(1) + '%', firmOf = k => C.firms.find(f => f.id === k);
  const coLine = k => { const v = k.length > 1 ? k : [k[0], k[0]], lo = Math.min(...v), hi = Math.max(...v), y = x => 46 - (hi === lo ? 21 : (x - lo) / (hi - lo) * 42), up = v[v.length - 1] >= v[0]; return `<svg class="coline ${up ? 'up' : 'down'}" viewBox="0 0 300 50" preserveAspectRatio="none" role="img" aria-label="${L('Company value', '公司市值')}"><path d="${v.map((x, i) => (i ? 'L' : 'M') + (i * 300 / (v.length - 1)).toFixed(1) + ' ' + y(x).toFixed(1)).join('')}" fill="none" stroke="currentColor" stroke-width="2.500" vector-effect="non-scaling-stroke"/></svg>`; };
  const seg = (key, list, label) => `<div class="seg" role="group" aria-label="${label}">${list.map(([v, n, more]) => `<button type="button" data-act="co-pick" data-k="${key}" data-v="${v}" aria-pressed="${coPick[key] === v}">${n}${more ? `<small class="num">${more}</small>` : ''}</button>`).join('')}</div>`;
  /* What "sell 25%" means, as a picture: the part you sell at once for cash, and the part you keep. */
  const splitBar = (v, part, price) => { const cash = Math.floor(v * part / 100 * (1 + price / 100) * (1 - E.T.co.cut)), fee = Math.round(v * part / 100 * (1 + price / 100)) - cash; return `<div class="cosplit num" role="img" aria-label="${L(`You sell ${part}%, you keep ${100 - part}%`, `你卖 ${part}%，留下 ${100 - part}%`)}"><span style="flex:${Math.max(part, 24)}"><small>${L(`Sold`, `卖出去`)}</small><b>${part}%</b></span><span class="keep" style="flex:${100 - Math.max(part, 24)}"><small>${L(`Still yours`, `还是你的`)}</small><b>${100 - part}%</b></span></div><div class="splitsay num"><p>${L(`<b>+${usd(cash)}</b> in cash the day you are listed (${usd(fee)} fee taken off)`, `上市当天马上收 <b>${usd(cash)}</b> 现金（已扣 ${usd(fee)} 手续费）`)}</p><p>${L(`Goes up and down with the price. Sell it later, bit by bit`, `跟着股价涨跌，之后可以慢慢卖`)}</p></div>`; };
  const exchIntro = () => `<div class="exhead">${vivFace()}<p class="who">${L(`VIVIAN, STOCK EXCHANGE`, `VIVIAN，交易所`)}</p></div><h2>${L(`You have the money. Now run a fund.`, `你有钱了。来开一档基金吧。`)}</h2><p>${L(`Outside, people buy stocks. In here, your stock is the one they buy. Three steps:`, `外面的人买股票，在这里，是别人买你的股票。只有三步：`)}</p>
    <ol class="vivsteps"><li><b>${L(`Choose a fund`, `选一档基金`)}</b><span>${L(`1, 2 or 3 sectors. The more, the harder, and the bigger the prize.`, `1、2 或 3 个板块。越多越难，回报越大。`)}</span></li><li><b>${L(`I list it for you`, `我帮你上市`)}</b><span>${L(`3 nights. I ask you one thing a day by phone. When it glows, I am waiting.`, `要 3 晚。我每天用手机问你一件事，手机发光就是在等你回复。`)}</span></li><li><b>${L(`You trade, everybody watches`, `你开盘，大家都在看`)}</b><span>${L(`Your office is on the second floor. 60 seconds a session, 3 sessions a day. Trade well and your share climbs.`, `你的办公室在 2 楼。每个时段 60 秒，一天 3 个。打得好，股价就涨。`)}</span></li></ol><button class="btn" data-act="exch-start">${L(`Choose a fund`, `去选基金`)}</button><button class="btn line2" data-act="close-pop">${L(`Look around first`, `先逛逛`)}</button>`;
  // Shown once, when you first walk in and may start a company
  function exchHello() { if (s.did.exch || s.co || !E.coOpen(s) || s.day < (s.coRest || 0)) return; s.did.exch = true; save(); show({ html: exchIntro() }); }
  // Going to bed with an open question from Vivian: what happens if you leave it
  const vivBed = () => { const c = s.co, hot = c && c.news && E.newsOf(c.news); if (hot) return `<div class="vivbed bad">${vivFace()}<p><b>${L(`Breaking news about your company. Vivian needs your answer today.`, `你的公司有突发消息，Vivian 今天就要你回复。`)}</b><br>${L(`If you leave it, the price moves another ${pcs(hot.idle)} tonight.`, `不理的话，今晚股价会再 ${pcs(hot.idle)}。`)}</p></div>`; if (!c || c.st !== 'book' || !c.ask) return ''; const est = Math.round(c.orders + E.coDraw(s) * c.left), bad = est < E.T.co.enough + 5; return `<div class="vivbed${bad ? ' bad' : ''}">${vivFace()}<p><b>${L(`Vivian is waiting for your answer. Tomorrow this chance is gone.`, `Vivian 在等你回复。明天就没有这个机会了。`)}</b><br>${bad ? L(`Without an answer she expects about ${est}% orders. Under ${E.T.co.enough}% the listing fails and your company loses 10%.`, `不回复的话，她估计最后只有大约 ${est}% 订单。少于 ${E.T.co.enough}% 就上市失败，公司跌一成。`) : L(`She expects about ${est}% orders. Your answer can still change how much you earn.`, `她估计最后大约有 ${est}% 订单。你怎么答，会影响赚多赚少。`)}</p></div>`; };
  /* The part you keep, 30 days after the listing, from 420 played games for each business, with the breaking news and random answers: the worst, the middle, the best, and how many of 100 ended lower than they began. */
  /* What the part you keep can be worth after 30 rounds: slow, normal and very good hands, see C.firms. */
  const keepWhy = (c, part) => { const now = Math.round(c.v * (100 - part) / 100), w = firmOf(c.kind).after.map(x => Math.round(now * x / 100 / 100000) * 100000); return `<h3>${L(`What your ${100 - part}% can be worth after 30 sessions`, `你留下的 ${100 - part}%，开 30 个时段后大约值`)}</h3><div class="futs num">${[L(`Slow hands`, `生手`), L(`Normal`, `普通`), L(`Expert`, `高手`)].map((n, i) => `<span><small>${n}</small><b class="${w[i] < now ? 'down' : 'up'}">${usd(w[i])}</b></span>`).join('')}</div><p class="soft cowhy">${L(`Now it is worth ${usd(now)}. Sell little, and more of the growth or the loss is yours.`, `现在值 ${usd(now)}。卖得少，涨跌都是你吃得多。`)}</p>`; };
  /* What putting in 10, 25 or 50 percent of the cash does: where the money is, a normal day, and what goes wrong. Follows the business and the part you pick. */
  const putWhy = put => { const part = coPick.part, firm = firmOf(coPick.kind), day = Math.round(put * firm.wild / 10000) * 10000 || Math.round(put * firm.wild);
    return `<p class="soft cowhy">${part < 20 ? L(`A small try. A failure hardly hurts, but a success stays small too.`, `试水温。输了不痛，不过成功也赚得少。`) : part > 30 ? L(`A big bet. You win twice as fast as with 25%, and lose twice as fast. Half of your cash is locked in, so less is left for stocks, rent and good chances.`, `下重注。赚赔都是 25% 的两倍。一半现金锁在公司，买股票、付房租和捡便宜的钱就少了。`) : L(`The middle. Enough to feel it when it grows, and most of your cash stays free.`, `折中。公司涨你会有感觉，大部分现金还能自由用。`)}</p><div class="cosplit money num" role="img" aria-label="${L(`${usd(put)} in the company, ${usd(s.cash - put)} stays cash`, `${usd(put)} 进公司，${usd(s.cash - put)} 留作现金`)}"><span style="flex:${Math.max(part, 45)}"><small>${L(`Into the company`, `放进公司`)}</small><b>${usd(put)}</b></span><span class="keep" style="flex:${100 - Math.max(part, 45)}"><small>${L(`Cash you keep`, `手上还有现金`)}</small><b>${usd(s.cash - put)}</b></span></div>
      <ul class="putlist num"><li><span>${L(`One session usually moves it by`, `每个时段通常涨跌`)}</span><b>± ${usd(Math.round(put * [0, .009, .024, .06][E.T.fund.n[firm.id]] / 10000) * 10000)}</b></li><li><span>${L(`If the listing fails`, `如果上市失败`)}</span><b class="down">−${usd(Math.round(put * (1 - E.T.co.flop)))}</b></li><li><span>${L(`If you change your mind and sell it at once`, `如果后悔，马上卖掉收回`)}</span><b>${usd(Math.floor(put * E.coPays(s)))}</b></li></ul>`; };
  const firmShort = k => { const n = tr(firmOf(k).name); return n.length <= 12 ? n : n.slice(0, 13).replace(/\s+\S*$/, '').slice(0, 12); }; // the name it gets if you type none: whole words only
  const quitBtn = () => `<button type="button" class="btn line2 cowide" data-act="co-quit">${L('Sell the whole company now', '马上卖掉整间公司')}<small class="num">+${usd(Math.floor(E.coValue(s) * E.coPays(s)))}</small></button>`;
  function coSheet() {
    const c = s.co, X = E.T.co, top = (a, b) => head(a, b);
    if (!c) {
      const wait = (s.coRest || 0) - s.day, put = E.coPut(s, coPick.part), low = put < X.least;
      return top(L('Start your fund', '开基金公司'), L('Cash ', '现金 ') + usd(s.cash)) + (wait > 0 ? `<p>${L(`You just sold one. The exchange takes a new company from you in ${wait} days.`, `你刚卖掉一间。${wait} 天后，交易所才会再收你的新公司。`)}</p>` : `<ol class="costeps"><li>${L('Choose', '选基金')}</li><li>${L('List it: 3 nights', '上市：3 晚')}</li><li>${L('Trade it live', '你开盘')}</li></ol>
        <button type="button" class="cotest" data-act="fund-test"><svg viewBox="0 0 52 52" aria-hidden="true"><path d="M7 38a21 21 0 1 1 38 0" fill="none" stroke="currentColor" stroke-opacity=".25" stroke-width="7"/><path d="M7 38a21 21 0 0 1 6-24" fill="none" stroke="currentColor" stroke-width="7"/><path d="M26 34L37 17" stroke="#d9a900" stroke-width="5" stroke-linecap="round"/><circle cx="26" cy="34" r="5" fill="currentColor"/></svg><span><b>${fundBest() ? L(`Test again`, `再测一次`) : L(`Not sure? Try a simulation`, `不知道选哪档？先仿真`)}</b><small>${fundBest() ? L(`The more tests, the better the guess`, `测越多次，估得越准`) : L(`3 short sessions, free. You can also skip it`, `三关各 20 秒，免费，不测也可以`)}</small></span><em>${L(`Start`, `开始`)}</em></button>
        <div class="duo"><div><h3>${L('Which fund?', '开哪一档基金？')}</h3><div class="cofirms cofunds">${C.firms.map((f, i) => { const best = fundBest(), v = best ? fundGuess(i + 1, fundSkill()) : f.after[2]; return `<button type="button" data-act="co-pick" data-k="kind" data-v="${f.id}" aria-pressed="${coPick.kind === f.id}">${best === i + 1 ? `<i class="fit">${L(`Best for you`, `最适合你`)}</i>` : ''}<svg viewBox="0 0 92 58" fill="none" stroke-width="4" stroke-linecap="round" aria-hidden="true">${['M6 44C22 40 30 18 48 22S72 40 86 12', 'M6 16C24 14 34 40 52 40S74 30 86 34', 'M6 32C20 46 36 10 54 14S76 24 86 48'].slice(0, i + 1).map((d, k) => `<path d="${d}" stroke="${k ? '#8088a0' : '#ffd93b'}"/>`).join('')}</svg><span><b>${tr(f.name)}</b><small>${tr(f.text)}</small></span><span class="pot num"><small>${best ? L(`$100 with your hands, 30 sessions`, `你开 30 个时段，$100 大约变成`) : L(`$100 with expert hands, 30 sessions`, `高手开 30 个时段，$100 大约变成`)}</small><b>$${v}</b><i><u style="width:${Math.max(6, Math.min(100, v / 4))}%"></u></i></span></button>`; }).join('')}</div>
        </div><div><h3><label for="co-name">${L('Its name', '公司名')}</label></h3><input id="co-name" type="text" maxlength="12" autocomplete="off" placeholder="${coPick.kind ? firmShort(coPick.kind) : ''}" value="${esc(coPick.name)}">
        <h3>${L('How much do you put in?', '投入多少钱？')}</h3>${seg('part', X.parts.map(p => [p, p + '%', usd(E.coPut(s, p))]), L('Money in', '本金'))}${coPick.kind ? putWhy(put) : ''}
        ${low ? `<p class="down">${L(`At least ${usd(X.least)}.`, `最少要 ${usd(X.least)}。`)}</p>` : ''}<button type="button" class="btn cowide" data-act="co-start" ${low || !coPick.kind ? 'disabled' : ''}>${!coPick.kind ? L('Choose a type of fund first', '先选基金类型') : `${L('Start: ', '开公司：')}${tr(firmOf(coPick.kind).name)}<small class="num">−${usd(put)}</small>`}</button></div></div>`);
    }
    const mine = E.coValue(s), all = mine + c.took - c.put, move = c.k.length > 1 ? c.v / c.k[c.k.length - 2] - 1 : 0;
    const face = `${coLine(c.k)}<div class="terms num" style="--n:3"><span>${L('Money managed', '管理资产')}<b>${usd(E.coCap(c))}</b><small class="${cls(move)}">${coPct(move)}</small></span><span>${L('Your own money', '你自己放了')}<b>${usd(mine)}</b><small>${E.coPart(c)}%</small></span><span>${L('Unrealised P&amp;L', '未实现盈亏')}<b class="${cls(all)}">${signed(all)}</b></span></div>`;
    if (c.st === 'book') return top(esc(c.name), L('Taking orders', '招股中')) + `<p class="num" style="font-size:44px;font-weight:800;line-height:1.1;margin:6px 0">${c.orders}%</p><div class="cobar"><i style="width:${Math.min(100, c.orders)}%"></i></div><p class="num">${L(`Orders for ${c.orders}% of the shares you sell. The book closes in ${c.left} ${c.left === 1 ? 'night' : 'nights'}.`, `你拿出来卖的那批，已经有人下单要 ${c.orders}%。还有 ${c.left} 晚截止。`)}</p><p class="soft">${L(`Under ${X.enough}% and nobody gets listed. Over 100% and the price jumps on the first day.`, `低于 ${X.enough}% 就上市失败。高于 100%，第一天股价会跳涨。`)}</p><button type="button" class="btn cowide" data-act="open-viv">${c.ask ? L(`Answer Vivian`, `回复 Vivian`) : L(`Messages from Vivian`, `看 Vivian 的消息`)}</button>${face}`;
    if (c.st === 'new') {
      const own = { ...s, co: { ...c, part: coPick.sell, price: coPick.price } }, likely = Math.round(E.coDraw(own) * X.days), cash = Math.floor(c.v * Math.min(100, likely) / 100 * coPick.sell / 100 * (1 + coPick.price / 100) * (1 - X.cut));
      return top(esc(c.name), L('Not listed yet', '未上市')) + `<div class="duo"><div>${face}</div><div><h3>${L('How much of it do you sell?', '拿多少出来卖？')}</h3><p class="soft cowhy cap">${L(`At most 40% at the listing. That way more than half of the pool stays your own money.`, `上市最多卖 40%，这样资金池还有过半是你自己的钱。`)}</p>${seg('sell', X.sell.map(p => [p, p + '%']), L('Part you sell', '卖多少'))}<p class="soft cowhy">${coPick.sell < 20 ? L(`Easy to fill, and you keep almost all of it. Little cash now.`, `容易卖完，公司几乎全留给自己，不过现在收钱少。`) : coPick.sell > 30 ? L(`Most cash now, but harder to fill, and you own less when it grows.`, `现在收钱最多，但比较难卖完，将来公司涨，你分得也少。`) : L(`The middle: fair cash now, and you keep three quarters.`, `折中：现在收到不错的钱，自己留下四分之三。`)}</p>
        <h3>${L('At what price?', '开什么价？')}</h3>${seg('price', [[-20, L('Cheap', '便宜卖'), '−20%'], [0, L('Fair', '合理'), '0%'], [20, L('Dear', '贵卖'), '+20%']], L('Price', '价钱'))}<p class="soft cowhy">${coPick.price < 0 ? L(`Many orders and a good jump on day one, but less money per share.`, `很多人下单，第一天涨得漂亮，但每股收得少。`) : coPick.price ? L(`More money per share, fewer orders. It can fail.`, `每股收得多，但下单的人少，可能上市失败。`) : L(`Neither cheap nor dear. It usually works.`, `不便宜也不贵，通常都能上市。`)}</p></div><div>${splitBar(c.v, coPick.sell, coPick.price)}${keepWhy(c, coPick.sell)}</div><div>
        <p class="num">${L(`You would likely get orders for about ${likely}%, and ${usd(cash)} in cash.`, `估计有大约 ${likely}% 订单，收到 ${usd(cash)} 现金。`)} ${likely < X.enough ? `<b class="down">${L('That is not enough to get listed.', '这样很可能上市失败。')}</b>` : likely > 125 ? `<b class="up">${L('Likely to jump on the first day.', '第一天很可能跳涨。')}</b>` : ''}</p>
        <button type="button" class="btn cowide" data-act="co-list">${L('Open the order book', '开始招股')}</button>${quitBtn()}</div></div>`;
    }
    const n = c.come.filter(x => x.st < 2).length, px = E.fundPx(c);
    return top(esc(c.name), `${tr(firmOf(c.kind).name)} · ${coTitle(c)}`) + face + `<p>${L(`One share costs <b class="num">$${px.toFixed(2)}</b>. It started at $100. The price follows how well you trade on the second floor.`, `每股 <b class="num">$${px.toFixed(2)}</b>，上市价是 $100。股价看你在 2 楼打得好不好。`)}</p><button type="button" class="btn cowide" data-act="fund-up">${L(`Go up to your office (${E.fundLeft(s)} sessions left today)`, `上 2 楼开盘（今天还有 ${E.fundLeft(s)} 个时段）`)}</button>${n ? `<button type="button" class="btn line2 cowide" data-act="co-buyers">${L(`See the buyers (${n})`, `见买家（${n} 位）`)}</button>` : E.coStopped(s) ? `<p class="down"><b>${L(`The watchdog stopped trading in your company. ${s.hall.stop - s.day} days left.`, `监管处让你的公司停牌，还有 ${s.hall.stop - s.day} 天。`)}</b></p>` : `<p class="soft">${L('No buyers left today. New ones come tomorrow.', '今天的买家都走了。明天会有新的。')}</p>`}${peerOn && s.peer && s.peer.own ? `<button type="button" class="btn line2 cowide" data-act="peer-own">${L('Let friends buy', '让朋友买')}<small class="num">${s.peer && s.peer.own ? L('Open, pot ', '开放中，奖金池 ') + usd(s.peer.own.v) : L('Real players, from your friend list', '真人玩家，你的朋友才买得到')}</small></button>` : ''}${E.coStopped(s) ? '' : quitBtn()}`;
  }
  function buyerSheet() {
    const c = s.co, live = c && c.st === 'live';
    if (!live) return head(L('Buyers', '买家'), '') + `<p>${!c ? L('They only talk to people with a company to sell. Go to the listing desk.', '他们只跟有公司要卖的人谈。先去上市部开一间。') : L('They come when your company is listed.', '等你的公司上市，他们就会来找你。')}</p><button type="button" class="btn cowide" data-act="co-desk">${L('Listing desk', '上市部')}</button>`;
    const lock = E.fundLocked(s), free = E.fundFree(s), shut = lock > 0 && c.come.some(x => x.st < 2 && Math.min(x.n, c.own) > free);
    return head(L('Buyers today', '今天的买家'), L(`Your own money in ${esc(c.name)}: ${usd(E.coValue(s))}`, `你在${esc(c.name)}自己放了 ${usd(E.coValue(s))}`)) + (shut ? `<p class="warn num">${L(`Your new money stays in for ${lock} more ${lock === 1 ? 'day' : 'days'}. Until then you can sell ${free}% at most.`, `新加的钱还要锁 ${lock} 天，现在最多能卖 ${free}%。`)}</p>` : '') + c.come.map((x, i) => { const b = C.buyers[x.b], n = Math.min(x.n, c.own || x.n), over = x.bid;
      return `<div class="caller buyer${x.st > 1 ? ' off' : ''}"><i aria-hidden="true">${['👜', '🌍', '😎', '📚', '🕴️', '🙋'][x.b]}</i><b>${tr(b.name)}</b><p class="num">${L(`Wants ${n}% of the company.`, `想买公司 ${n}%。`)}</p>${x.st === 2 ? `<p class="up"><b>✓ ${L('Sold', '卖掉')}</b></p>` : x.st === 3 ? `<p class="down">${L('Walked out when you asked for more.', '你开口加价，对方掉头就走。')}</p>` : `<p class="num">${L('Offers ', '出价 ')}<b>${usd(E.coBid(s, x))}</b> <b class="${cls(over)}">${over ? (over > 0 ? L(`${over}% over the price`, `比市价高 ${over}%`) : L(`${-over}% under the price`, `比市价低 ${-over}%`)) : L('exactly the price', '刚好市价')}</b></p><div class="two"><button type="button" class="btn" data-act="co-sell" data-i="${i}" ${lock && n > free ? 'disabled' : ''}>${lock && n > free ? L(`Locked, ${lock} more ${lock === 1 ? 'day' : 'days'}`, `锁住，还有 ${lock} 天`) : L('Sell', '卖')}</button>${x.st ? '' : `<button type="button" class="btn line2" data-act="co-haggle" data-i="${i}">${L('Ask for more', '谈价钱')}<small class="num">${L(`${Math.round(E.coTalk(s) * 100)}% works`, `${Math.round(E.coTalk(s) * 100)}% 成功`)}</small></button>`}</div>`}</div>`; }).join('') + `<p class="soft">${L('Asking for more: 4% more if it works. If not, the buyer leaves. Eloquence helps.', '谈价成功就多 4%，失败对方就走。口才越高越容易成功。')}</p><button type="button" class="btn line2 cowide" data-act="co-desk">${L('Back to the company', '回去看公司')}</button>`;
  }
  /* ---------- shares of a friend's company, see account/stock.sql ---------- */
  const peerOn = !!(window.ONLINE_TEST || ONLINE).stock && !!(window.ONLINE_TEST || ONLINE).chat;
  let peer = { shops: null, bets: [], down: false, pick: '', part: 50, pot: 5, acting: false }, peerLine = Promise.resolve();
  const peerYes = () => peerOn && !!cloud && chatWas() && !!s.me && s.phase === 'free' && !leaving && ['saved', 'waiting'].includes(account.state);
  const peerTurn = job => (peerLine = peerLine.then(job, job)); // one job at a time, so no money is counted twice
  const refused = e => /^(PT4|23|22)/.test(e.code || ''); // the table said no. Anything else: no connection, ask again later
  const peerOpenSheet = () => sheet.open && openSheet && [peerSheet, peerOwnSheet, coSheet].includes(openSheet.of);
  const peerDraw = () => { if (peerOpenSheet() && (openSheet.of !== coSheet || s.co)) reopen(); drawHold(); }; // not while you type a company name
  const peerWon = (firm, x) => toast(L(`${firm}: ${signed(x.won)}`, `${firm}：${signed(x.won)}`));
  async function peerPush(b) { // tell the table about a purchase it does not know yet. The cash has left already
    try { const at = await cloud.stock('buy', { p_id: b.id, p_shop: b.shop, p_cost: b.cost }), x = E.peerBet(s, b.id); if (x) { x.entry = x.now = +at; x.ok = true; save(); } return ''; }
    catch (e) { if (!refused(e)) return 'down'; E.peerDone(s, b.id, b.cost); save(); return e.code; }
  }
  async function peerPot(o) { // the same for your own pot
    try { await cloud.stock('open', { p_id: o.id, p_firm: s.co ? s.co.name : 'x', p_kind: s.co ? s.co.kind : 'tea', p_pot: o.put }); if (s.peer && s.peer.own && s.peer.own.id === o.id) { s.peer.own.ok = true; save(); } return ''; }
    catch (e) { if (!refused(e)) return 'down'; E.peerEnd(s, o.id, o.put); save(); return e.code; }
  }
  const peerSync = first => peerTurn(async () => { // your price goes out, everything the others did comes in
    if (!peerYes()) return;
    try {
      let own = s.peer && s.peer.own; if (own && !own.ok) await peerPot(own);
      for (const b of s.peer ? [...s.peer.buys] : []) if (!b.ok) await peerPush(b);
      own = s.peer && s.peer.own; const buys = s.peer ? [...s.peer.buys] : [], r = await cloud.stock('sync', { p_shop: own ? own.id : null, p_prices: own ? own.k : null, p_bets: buys.map(b => b.id) }); if (leaving) return;
      if (own && own.ok && own === (s.peer && s.peer.own)) { const x = r.mine.find(x => x.id === own.id);
        if (!x) E.peerEnd(s, own.id, own.v); else if (x.closed) E.peerEnd(s, own.id, +x.pot); else if (!s.co) { const got = E.peerEnd(s, own.id, +await cloud.stock('close', { p_id: own.id, p_prices: own.k })); if (got.ok) peerWon(L('Friends', '朋友'), got); } else { own.v = Math.max(0, +x.pot + +x.risk); peer.bets = x.bets; } }
      for (const b of buys) { if (!b.ok || !E.peerBet(s, b.id)) continue; const x = r.bets.find(x => x.id === b.id); if (x && x.pay === null) { b.entry = +x.entry; b.now = +x.price; } else { const got = E.peerDone(s, b.id, x ? +x.pay : b.cost); if (got.ok) peerWon(b.firm, got); } }
      if (first) { // left behind by a game that is gone
        for (const x of r.mine) if (!x.closed && x.old && !(s.peer && s.peer.own && s.peer.own.id === x.id)) await cloud.stock('close', { p_id: x.id, p_prices: null });
        for (const x of r.bets) if (x.pay === null && x.old && !E.peerBet(s, x.id)) await cloud.stock('sell', { p_id: x.id, p_void: true });
      }
      peer.shops = r.shops; peer.down = false; if (s.peer) save();
    } catch (e) { peer.down = true; }
    peerDraw();
  });
  async function peerAct(job) { if (peer.acting) return; peer.acting = true; try { await peerTurn(job); } finally { peer.acting = false; draw(); peerDraw(); } }
  const peerNo = code => toast(code === 'down' ? L('No connection. It will try again.', '连不上线，等一下会再试。') : { PT401: L('Start messages first.', '要先开启“消息”。'), PT403: L('Not for sale any more.', '这家不能买了。'), PT409: L('You already have one open.', '你已经有一个开着。') }[code] || L('That did not work. Your cash is back.', '没有成功，钱已经还给你。'));
  const peerGate = () => !account.user ? `<p>${SLOT > 1 ? L('Friends and the fund market belong to life 1. Switch to it in Settings.', '朋友和基金市场属于人生 1。请到「设置」切换回去。') : L('Your friends are real players, so you need to sign in first.', '朋友是真人玩家，所以要先登录。')}</p>${canSign ? `<button type="button" class="btn cowide" data-act="acct-in">${L('Sign in with Google', '用 Google 登录')}</button>` : ''}` : !chatWas() ? `<p>${L('Open messages first and add a friend there.', '开启“消息”并加了朋友才能用。')}</p><button type="button" class="btn cowide" data-act="phone-chat">${L('Open messages', '开启“消息”')}</button>` : !peerYes() ? `<p>${L('Your progress is not online yet. Try again in a moment.', '你的进度还没存到网上，等一下再试。')}</p>` : '';
  const peerSeg = (act, list, on, label) => `<div class="seg" role="group" aria-label="${label}">${list.map(([v, n, more]) => `<button type="button" data-act="${act}" data-v="${v}" aria-pressed="${on === v}">${n}<small class="num">${more}</small></button>`).join('')}</div>`;
  const peerShop = x => { const k = x.k, now = k[k.length - 1], was = k.length > 1 ? k[k.length - 2] : now, have = (s.peer ? s.peer.buys : []).some(b => b.shop === x.id), most = E.peerMost(s, +x.room), on = peer.pick === x.id, low = Math.floor(most * peer.part / 10000) * 100 < E.T.peer.buy;
    return `<div class="mate"><div class="matetop"><span><b>${esc(String(x.firm))}</b><small class="soft">${L('CEO: ', 'CEO：')}${esc(String(x.who))}${firmOf(x.kind) ? L(', ', '，') + tr(firmOf(x.kind).name) : ''}</small></span><span class="r num"><b>${(now / 100).toFixed(2)}</b><small class="${cls(now - was)}">${pct(was, now)}</small></span></div>${coLine(k)}
      ${have ? `<p class="soft">${L('You own some of it.', '你已经持有它的股票。')}</p>` : on ? `${peerSeg('peer-part', E.T.peer.parts.map(p => [p, p === 100 ? L('Most', '最多') : p + '%', usd(Math.floor(most * p / 10000) * 100)]), peer.part, L('How much', '买多少'))}${low ? `<p class="down">${+x.room < E.T.peer.buy ? L('Sold out for now.', '暂时卖完了。') : L('Not enough cash, or you already have the most you may own.', '现金不够，或者你已经买到上限。')}</p>` : ''}<button type="button" class="btn cowide" data-act="peer-buy" data-id="${esc(x.id)}" ${low || peer.acting ? 'disabled' : ''}>${L('Buy', '买进')}<small class="num">−${usd(Math.floor(most * peer.part / 10000) * 100)}</small></button>` : `<button type="button" class="btn line2 cowide" data-act="peer-pick" data-id="${esc(x.id)}">${L('Buy some', '买一点')}</button>`}</div>`; };
  const peerMine = () => (s.peer ? s.peer.buys : []).map(b => { const v = E.betNow(b), won = v - b.cost, wait = b.day + E.T.peer.hold - s.day;
    return `<div class="mate"><div class="matetop"><span><b>${esc(b.firm)}</b><small class="soft">${L('CEO: ', 'CEO：')}${esc(b.name)}${L(', put in ', '，放了 ')}${usd(b.cost)}</small></span><span class="r num"><b>${usd(v)}</b><small class="${cls(won)}">${signed(won)}</small></span></div>${b.ok ? `<button type="button" class="btn cowide" data-act="peer-sell" data-id="${b.id}" ${wait > 0 || peer.acting ? 'disabled' : ''}>${wait > 0 ? L(`You can sell in ${wait} ${wait === 1 ? 'day' : 'days'}`, `还要 ${wait} 天才能卖`) : L('Sell all', '全部卖掉')}</button>` : `<p class="soft">${L('Waiting for the connection.', '等待连线中。')}</p>`}</div>`; }).join('');
  function peerSheet() {
    const gate = peerGate(), mine = peerMine(), rules = `<ul class="chatrules"><li>${L('What you win, the CEO pays. What you lose, the CEO gets.', '你赚多少，CEO 就赔多少。你赔多少，就歸 CEO。')}</li><li>${L('It can double at most. The most you can lose is what you put in.', '最多赚一倍，最多赔光你放的那笔。')}</li><li>${L(`At most ${E.T.peer.most}% of your worth. Keep it at least ${E.T.peer.hold} days.`, `最多用身家的 ${E.T.peer.most}%，至少持有 ${E.T.peer.hold} 天。`)}</li><li>${L('The price moves when the CEO plays. The CEO sees your game name, how much you bought and the result.', 'CEO 有玩，股价才会动。CEO 会看到你的游戏名字、买了多少和赚赔。')}</li></ul>`;
    return sitePage(`<h2>${L('Friend market', '朋友股市')}</h2><p class="soft num">${L('Buy into the companies of your friends. Cash ', '买朋友公司的股票。现金 ')}${usd(s.cash)}</p>${duo(gate || (peer.shops ? peer.shops.map(peerShop).join('') || `<p>${L('No friend sells shares now. They need a listed company, and then tap "Let friends buy" at the listing desk.', '目前没有朋友卖股票。他们要有上市公司，再到交易所“上市部”按“让朋友买”。')}</p>` : `<p class="soft">${peer.down ? L('No connection. Try again later.', '连不上网，晚点再试。') : L('One moment', '等一下')}</p>`), `${mine ? `<h3>${L('What you own', '你持有的')}</h3>${mine}` : ''}<h3>${L('How it works', '怎么玩')}</h3>${rules}`)}`, L('fund-market / old friends', '基金市场 / 旧朋友股市'));
  }
  function peerOwnSheet() { // the owner's side, from the listing desk
    const o = s.peer && s.peer.own, back = `<button type="button" class="btn line2 cowide" data-act="co-desk">${L('Back to the company', '回去看公司')}</button>`, title = sub => head(L('Let friends buy', '让朋友买'), sub);
    if (!o) { const gate = peerGate(), put = E.peerPot(s, peer.pot), low = put < E.T.peer.least;
      return title(L('Cash ', '现金 ') + usd(s.cash)) + (gate || `<p>${L('You lock a pot of money. Friends bet on your share price against that pot.', '你锁住一笔钱当奖金池。朋友买你的股票，赚赔都从这笔钱算。')}</p><ul class="chatrules"><li>${L('A friend wins: it is paid out of the pot. A friend loses: it goes into the pot.', '朋友赚，由奖金池赔。朋友赔，就进你的奖金池。')}</li><li>${L('You can never lose more than the pot.', '你最多赔光奖金池，不会更多。')}</li><li>${L(`You can close it after ${E.T.peer.hold} days. What is left comes back to you.`, `${E.T.peer.hold} 天后可以收回，剩下多少都歸你。`)}</li><li>${L('This price only follows the luck of your company. Moves from the second floor do not count.', '这个价格只跟公司的运气走，二楼拉高不算。')}</li><li>${L('Your friends see your game name, the company name and this price.', '你的朋友会看到你的游戏名字、公司名称和这个价格。')}</li></ul>
        <h3>${L('How big is the pot?', '奖金池放多少？')}</h3>${peerSeg('peer-pot', E.T.peer.pots.map(p => [p, p + '%', usd(E.peerPot(s, p))]), peer.pot, L('Pot', '奖金池'))}${low ? `<p class="down">${L(`At least ${usd(E.T.peer.least)}.`, `最少要 ${usd(E.T.peer.least)}。`)}</p>` : ''}<button type="button" class="btn cowide" data-act="peer-open" ${low || peer.acting ? 'disabled' : ''}>${L('Lock the pot and open', '锁住奖金池，开放给朋友')}<small class="num">−${usd(put)}</small></button>`) + back; }
    const k = o.k, now = k[k.length - 1], won = o.v - o.put, can = E.peerShut(s), wait = o.day + E.T.peer.hold - s.day;
    return title(o.ok ? L('Open for friends', '开放中') : L('Waiting for the connection.', '等待连线中。')) + `${coLine(k)}<div class="terms num" style="--n:3"><span>${L('Share price', '股价')}<b>${(now / 100).toFixed(2)}</b></span><span>${L('The pot now', '奖金池现在')}<b>${usd(o.v)}</b></span><span>${L('You won or lost', '你的赚赔')}<b class="${cls(won)}">${signed(won)}</b></span></div>
      <h3>${L('Who bought', '谁买了')}</h3>${peer.bets.length ? `<div class="list num">${peer.bets.map(b => { const g = +b.now - +b.cost; return `<div class="own"><span><b>${esc(String(b.name))}</b><small class="soft">${b.open ? L('Put in ', '投入 ') : L('Sold. Had put in ', '卖了，之前放了 ')}${usd(+b.cost)}</small></span><span class="r"><b>${usd(+b.now)}</b><small class="${cls(g)}">${signed(g)}</small></span></div>`; }).join('')}</div>` : `<p class="soft">${L('Nobody yet. Tell your friends to look at the Friend market on their computer.', '还没有人买。叫朋友在游戏里的电脑开“朋友股市”。')}</p>`}
      <button type="button" class="btn cowide" data-act="peer-close" ${can && o.ok && !peer.acting ? '' : 'disabled'}>${can ? L('Close it and take back the pot', '收回奖金池') : L(`You can close it in ${wait} ${wait === 1 ? 'day' : 'days'}`, `还要 ${wait} 天才能收回`)}</button>${back}`;
  }
  const peerRow = () => !s.peer || !s.peer.buys.length ? '' : (() => { const v = s.peer.buys.reduce((n, b) => n + E.betNow(b), 0), won = v - E.peerIn(s); return `<button type="button" class="own" data-act="open-peer"><span><b>${L('Shares of friends', '朋友股票')}</b><small class="soft">${s.peer.buys.map(b => esc(b.firm)).join(L(', ', '、'))}</small></span><span class="r"><b>${usd(v)}</b><small class="${cls(won)}">${signed(won)}</small></span></button>`; })();
  const peerActs = {
    'open-peer': () => toPc(() => { openWith(peerSheet); peerSync(); }), 'peer-pick': d => { peer.pick = d.id; reopen(); }, 'peer-part': d => { peer.part = +d.v; reopen(); }, 'peer-pot': d => { peer.pot = +d.v; reopen(); }, 'peer-own': () => { openWith(peerOwnSheet); peerSync(); },
    'peer-buy': d => peerAct(async () => { const x = (peer.shops || []).find(x => x.id === d.id); if (!x || !peerYes()) return; const r = E.peerBuy(s, crypto.randomUUID(), { ...x, room: +x.room }, peer.part); if (!r.ok) return toast(tr(r.msg)); save(); const no = await peerPush(s.peer.buys[s.peer.buys.length - 1]); peer.pick = ''; no ? peerNo(no) : toast(L(`Bought for ${usd(r.cost)}`, `买了 ${usd(r.cost)}`)); peerSync(); }),
    'peer-sell': d => peerAct(async () => { const b = E.peerBet(s, d.id); if (!b || !E.peerFree(s, b) || !peerYes()) return; try { const got = E.peerDone(s, b.id, +await cloud.stock('sell', { p_id: b.id, p_void: false })); save(); if (got.ok) { Sound.play(got.won > 0 ? 'good' : got.won < 0 ? 'bad' : 'coin'); peerWon(b.firm, got); } } catch (e) { peerNo(refused(e) ? '' : 'down'); } peerSync(); }),
    'peer-open': () => peerAct(async () => { if (!peerYes()) return; const r = E.peerOpen(s, crypto.randomUUID(), peer.pot); if (!r.ok) return toast(tr(r.msg)); peer.bets = []; save(); const no = await peerPot(s.peer.own); no ? peerNo(no) : toast(L('Friends can buy now', '朋友现在可以买了')); }),
    'peer-close': () => peerAct(async () => { const o = s.peer && s.peer.own; if (!o || !o.ok || !E.peerShut(s) || !peerYes()) return; try { const got = E.peerEnd(s, o.id, +await cloud.stock('close', { p_id: o.id, p_prices: o.k })); save(); if (got.ok) peerWon(L('Pot', '奖金池'), got); } catch (e) { peerNo(refused(e) ? '' : 'down'); } })
  };
  if (peerOn) setInterval(() => { if (document.visibilityState === 'visible' && peerOpenSheet()) peerSync(); }, 20000);
  /* ---------- the fund market: every listed fund of a real player, see account/market.sql ---------- */
  const mkOn = !!(window.ONLINE_TEST || ONLINE).market;
  let mk = { cut: 50, rank: '', funds: null, past: {}, bars: {}, trades: {}, air: {}, airOff: false, tf: 'live', pick: '', part: 25, find: '', state: '', busy: false, own: null, open: false }, mkLine = Promise.resolve();
  // Looking needs a sign-in and nothing more. Trading waits until this save was compared with the online one, but a weak line does not stop it
  const mkSee = () => mkOn && !!cloud && !!account.user && !!s.me && !leaving && account.state !== 'choose', mkReady = () => mkSee() && ['saved', 'waiting', 'offline'].includes(account.state);
  const MKLAST = 'system-game-market'; // the last prices, so the page is never empty
  const mkKeep = () => { try { localStorage.setItem(MKLAST, JSON.stringify({ at: mk.at, funds: mk.funds.slice(0, 40) })); } catch (e) { /* no storage */ } };
  const mkOld = () => { if (mk.funds || !account.user) return; try { const x = JSON.parse(localStorage.getItem(MKLAST)); if (x && Array.isArray(x.funds) && x.funds.length) { mk.funds = x.funds.map(f => ({ ...f, busy: false })); mk.at = +x.at || 0; } } catch (e) { /* none */ } };
  const mkTurn = job => (mkLine = mkLine.then(job, job)), mkOpen = () => sheet.open && openSheet && openSheet.of === mkSheet;
  const mkDraw = () => { if (boardTab() === 'firm') drawBoard(); if (mkOpen() && (Kline.held || Intraday.held || Stake.held || document.activeElement && (document.activeElement.id === 'mk-sum' || document.activeElement.tagName === 'SELECT'))) return; if (mkOpen() && !(document.activeElement && document.activeElement.id === 'mk-find')) reopen(); else if (sheet.open && openSheet && openSheet.of === deskSheet) reopen(); drawHold(); const bar = document.querySelector('.rankbar'); if (bar) bar.outerHTML = rankBar(); }; // the badge at home follows the market
  const mkWon = (firm, x) => { toast(L(`${firm} sold: ${signed(x.won)}`, `卖出${firm}：${signed(x.won)}`)); Sound.play(x.won > 0 ? 'good' : x.won < 0 ? 'bad' : 'coin'); };
  async function mkPush(b) { try { const body = { p_id: b.id, p_fund: b.shop, p_cost: b.cost }; let r; try { r = await cloud.market('order', body); } catch (e) { if (e.status !== 404) throw e; r = { entry: await cloud.market('buy', body) }; } const x = E.mkBet(s, b.id); if (x) { x.entry = x.now = Math.round(+r.entry); x.ok = true; if (r.wait) x.wait = true; else mkDayOf(x.id); save(); cloud.market('sign', { p_id: b.id, p_who: s.me.name }).catch(() => {}); } return ''; } catch (e) { if (!refused(e)) return 'down'; E.mkDone(s, b.id, b.cost); save(); return e.code; } }
  // Your own fund goes to the table: after every session, every night and when you add money
  async function mkMine(busy) {
    const c = s.co, o = s.mk || (s.mk = { buys: [] }); if (!E.coLive(s)) { if (o.id) { await cloud.market('close', { p_fund: o.id }); delete o.id; mk.own = null; save(); } return; }
    if (!o.id) { o.id = crypto.randomUUID(); save(); }
    try { const body = { p_fund: o.id, p_who: s.me.name, p_firm: c.name, p_kind: c.kind, p_price: Math.max(1, Math.round(E.fundPx(c) * 100)), p_worth: c.v, p_rounds: c.n || 0, p_busy: !!busy }, day = { p_day: s.day, p_past: mk.told === o.id ? null : E.fundDays(s) }; try { mk.own = await cloud.market('tell', { ...body, ...day }); mk.told = o.id; } catch (e) { if (e.status !== 404) throw e; mk.own = await cloud.market('report', body); } } catch (e) { if (e.code === 'PT425') return; if (e.code !== 'PT403') throw e; delete o.id; save(); }
    if (mk.own && mk.own.held !== undefined && Number.isFinite(+mk.own.held) && s.co) s.co.held = Math.max(0, Math.round(+mk.own.held)); // your real part follows what players hold
    if (o.id) await mkFee(o);
    if (o.id && mk.toldKind !== c.kind) { const kind = c.kind; cloud.market('kind', { p_fund: o.id, p_kind: kind }).then(() => { mk.toldKind = kind; }).catch(e => { if (e.status === 404) mk.toldKind = kind; }); }
    if (o.id && mk.toldOwn !== c.own) { const own = c.own; cloud.market('stake', { p_fund: o.id, p_own: own }).then(() => { mk.toldOwn = own; }).catch(e => { if (e.status === 404) mk.toldOwn = own; }); } // how much the owner holds, for the company page
  }
  const mkSync = (busy, back) => mkTurn(async () => {
    if (!mkReady()) { if (mkSee()) { try { const r = await cloud.market('look', { p_bets: [] }); mk.funds = r.funds; mk.state = 'ok'; mk.at = Date.now(); mkKeep(); } catch (e) { mk.state = e.status === 404 ? 'soon' : 'down'; } mkDraw(); } return; }
    if (account.state === 'offline' && sync) sync.push(); // the line is back? then the save goes too
    const was = Object.fromEntries((s.mk ? s.mk.buys : []).map(b => [b.id, { now: b.now, n: b.n || 0, v: E.mkNow(b) }])), news = [];
    try {
      await mkMine(busy); for (const b of [...(s.mk ? s.mk.buys : [])]) { if (!b.ok) await mkPush(b); else if (b.from) { try { const x = await mkCash(b); if (x) mkWon(b.firm, { won: x.won }); } catch (e) { /* it went back */ } } } if (busy) return;
      const mine = s.mk ? [...s.mk.buys] : [], r = await cloud.market('look', { p_bets: mine.map(b => b.id) }); if (leaving) return;
      for (const b of mine) { if (!b.ok || b.from || !E.mkBet(s, b.id)) continue; const x = r.bets.find(x => x.id === b.id), old = was[b.id];
        if (x && x.pay === null && x.wait) { b.wait = true; b.entry = b.now = Math.round(+x.entry); }
        else if (x && x.pay === null && b.wait) { delete b.wait; b.entry = Math.round(+x.entry); mkDayOf(b.id); b.now = +x.price; b.n = +x.rounds; toast(L(`Bought ${b.firm} at ${mkPx(b.entry)}`, `买到了${b.firm}，成交价 ${mkPx(b.entry)}`)); Sound.play('coin'); }
        else if (x && x.pay === null) { b.now = +x.price; b.entry = Math.round(+x.entry); if (+x.x > 0) b.x = +x.x; if (+x.fee > 0) b.fee = Math.round(+x.fee); if (Number.isFinite(+x.prem) && (+x.prem || b.prem)) b.prem = Math.round(+x.prem); if (+x.cov > 0) b.cov = Math.round(+x.cov * 1e4) / 1e4; else delete b.cov; const n = +x.rounds; if (old && b.now !== old.now) { const had = old.v, won = E.mkNow(b) - had, times = Math.max(0, n - (old.n || n)), z = news.find(z => z.shop === b.shop); if (z) { z.won += won; z.had += had; z.move = z.won / z.had; z.n = Math.max(z.n, times); } else news.push({ shop: b.shop, firm: b.firm, name: b.name, won, had, move: b.now / old.now - 1, n: times }); } /* one fund, one line, however often you bought it */ b.n = n; if (x.asked === null) delete b.ask; else b.ask = +x.asked; }
        else { const got = E.mkDone(s, b.id, x ? +x.pay : b.cost); if (got.ok) mkWon(b.firm, got); } }
      mk.funds = r.funds; for (const b of [...(s.mk ? s.mk.buys : []), ...(s.opt ? s.opt.l : []), ...(s.dt ? s.dt.l : [])]) { const f = b.ok && r.funds.find(f => f.id === b.shop), n = f && E.cleanName(f.firm); if (n && n !== b.firm) b.firm = n; } mk.state = 'ok'; mk.at = Date.now(); mkKeep(); await opt.sync(); await dt.sync(); if (s.mk) { s.mk.at = Date.now(); save(); } if (mk.pick && mkOpen()) { mkPast(mk.pick); mkBarsGet(mk.pick); mkDayGet(mk.pick); mkTradesGet(mk.pick); mkAboutGet(mk.pick); }
      if (back && news.length) mkNight(news);
    } catch (e) { mk.state = e.status === 404 ? 'soon' : 'down'; }
    mkDraw(); rkFirst(); lampGet(); if (mk.scr && mkOpen()) scrLoad();
  });
  // The chart of one fund: every change, or put together by time (account/bars.sql)
  const TFS = () => [['intra', L('1 day', '分时')], ['live', L('Hour', '小时K')], ['day', L('Day', '日K')], ['week', L('Week', '周K')], ['month', L('Month', '月K')]];
  const mkWords = () => ({ now: L('Latest ›', '最新 ›'), cost: L('Cost', '成本'), deal: (c, p, won, both) => `${both ? '' : won === null ? L('Bought ', '买入 ') : L('Sold ', '卖出 ')}${usd(c)} @ $${(p / 100).toFixed(2)}${won ? L(won > 0 ? ', won ' : ', lost ', won > 0 ? '，赚 ' : '，亏 ') + usd(Math.abs(won)) : ''}`, up: L('Rising', '涨势'), down: L('Falling', '跌势'), flat: L('Sideways', '盘整'), o: L('O', '开'), h: L('H', '高'), l: L('L', '低'), c: L('C', '收'), days: (a, b) => a === b ? L(`Day ${a}`, `第 ${a} 天`) : L(`Day ${a} to ${b}`, `第 ${a} 至 ${b} 天`), step: (i, n) => L(`Candle ${i} of ${n}`, `第 ${i} 根，共 ${n} 根`), day: d => L(`Day ${d}`, `${d}天`), label: L('Price chart. Touch it to read one candle', '股价图，按住看每根K线') });
  // The prices inside the sessions of the last day, for the one-day chart. See account/intraday.sql; without it there is only a straight line for each round
  async function mkDayGet(id, again) { const f = (mk.funds || []).find(x => x.id === id), all = mk.beats || (mk.beats = {}), have = all[id]; if (!f || mk.tf !== 'intra' || have && (have.busy || !again && have.p === f.price)) return; all[id] = { busy: true, k: have ? have.k : null, p: f.price }; try { all[id] = { p: f.price, k: await cloud.market('day', { p_fund: id }) || [] }; } catch (e) { all[id] = { p: f.price, k: have && have.k || [] }; } if (mkOpen() && mk.pick === id && !again) reopen(); }
  function mkIntra(f, k) {
    const got = mk.bars[f.id], b = (mk.beats || {})[f.id], x = Intraday.build(Kline.hours(Kline.steps(k), got && got.k), b && b.k, +f.rounds || 0, mkAirOf(f)), w = mkWords();
    return x ? Intraday.html(x, { day: d => w.days(d, d), price: L('Price', '价'), prev: L('Before', '昨收'), h: w.h, l: w.l, label: L('One-day chart. Touch it to read a price', '当日走势图，按住看每个时间的价格') }, sheet.clientWidth > 1000) + `<p class="soft khint">${L('The last day the CEO traded. One session goes to 11:30, two to 14:00, three to 16:00. The dashed line is the price of the day before. Touch the chart to read a price.', '最近一天的走势。一个时段到 11:30，两个 14:00，三个 16:00。虚线是前一天的收盘价。按住图表看每个时间的价格。')}${x.real ? '' : L(' What happens inside a session is kept from the next session of the CEO on.', ' 时段内的详细走势，从 CEO 下个时段开始才有记录。')}</p>` : `<p class="fundempty">${!got || got.busy ? L('Loading the chart...', '图表加载中…') : L('No day to show yet. It comes with the first session.', '还没有当日走势。CEO 开市后就会有。')}</p>`;
  }
  // The company page of a fund, see js/about.js
  // The screener needs the closing prices of every fund: three at a time, and again only when a price is new
  let scrBusy = false; async function scrLoad() { if (scrBusy || !mkReady() || !mk.funds) return; scrBusy = true; try { const l = mk.funds.filter(f => { const a = (mk.about || {})[f.id]; return !a || !a.k || a.p !== f.price; }).slice(0, 60); for (let i = 0; i < l.length && mkOpen() && mk.scr; i += 3) { await Promise.all(l.slice(i, i + 3).map(f => mkAboutGet(f.id, true))); mkDraw(); } } finally { scrBusy = false; } }
  async function mkAboutGet(id, quiet) { const f = (mk.funds || []).find(x => x.id === id), all = mk.about || (mk.about = {}), have = all[id]; if (!f || have && (have.busy || have.p === f.price && Date.now() - have.at < 15e3)) return; all[id] = { busy: true, k: have && have.k }; let k = null; try { k = await cloud.market('about', { p_fund: id }); } catch (e) { k = have && have.k || (e.status === 404 ? {} : null); } if (k && f.mine) try { k.names = mkNames(await cloud.market('holders', { p_fund: id })); } catch (e) { k.names = have && have.k && have.k.names; } /* only the owner may ask who they are */ all[id] = { p: f.price, at: Date.now(), k }; if (!quiet && mkOpen()) reopen(); }
  /* The boss's bonus: what it is, in one line and in a window. It is the same idea as in real funds. */
  const bonusRate = (f, add = 0) => { const a = (mk.about || {})[f.id], k = a && a.k; if (!k || !k.top) return null; const own = Math.max(1, +f.worth * (k.own === null || k.own === undefined ? 100 : k.own) / 100); return E.coBonus((k.top.reduce((n, v) => n + +v, 0) + add) / own); };
  const rateWord = r => { const p = r * 100; return (p >= 10 ? p.toFixed(0) : p >= 1 ? p.toFixed(1) : p >= .01 ? p.toFixed(2) : '<0.01') + '%'; };
  const bonusCard = f => { const r = bonusRate(f); return mk.noFee ? '' : !f.mine ? `<h3>${L('The CEO’s bonus', 'CEO 分红')}</h3><p class="soft">${L('The more is put in, the smaller the part. Only out of profit.', '放得越多，分红比例越低。赚到钱才需要分。')}</p><button type="button" class="bonusask" data-act="bonus-how">${L('How does it work?', '怎么算？')}</button>` : `<h3>${L('The CEO\'s bonus', 'CEO 分红')}</h3><p class="bonusline num"><b>${r === null ? '…' : rateWord(r)}</b><span>${f.mine ? L('of what your shareholders win goes to you now', '股东赚到的钱，现在你分到这么多') : L('of your profit goes to the CEO now. Nothing when you lose.', '你赚到的钱，现在 CEO 分这么多。亏钱就不用付。')}</span></p><button type="button" class="bonusask" data-act="bonus-how">${L('How does it work?', '怎么算？')}</button>`; };
  // Next to the buy button: worked out with the money you are about to put in, and it moves with the bar
  // Where the bar stands at first: the middle, or a little further when the bonus is much smaller there. Never more than three quarters of your cash
  const partFor = f => { const max = E.mkMost(s), at = p => bonusRate(f, max * p / 100); if (at(50) === null || at(50) <= .1) return 50; for (const p of [55, 60, 65, 70, 75]) if (at(p) <= .1) return p; return 50; };
  const bonusNow = f => { const c = mkPay(), r = bonusRate(f, c); return r !== null && r > .15 ? `<p class="bonusline"><span>${L('The more you put in, the smaller the CEO’s part.', '放得越多，CEO 分红比例越低')}</span></p>` : `<p class="bonusline num"><span>${L(`You put in ${plain(c)}. The CEO's bonus is about`, `你放 ${plain(c)}，CEO 分红大约`)}</span><b>${r === null ? '…' : rateWord(r)}</b></p>`; }, plain = c => About.short(c).replace(/(\.\d*?)0+(?=\D*$)/, '$1').replace(/\.(?=\D*$)/, '');
  const bonusBuy = f => mk.noFee ? '' : `<div class="bonusbuy"><div class="bonusnow" data-id="${f.id}">${bonusNow(f)}</div><p class="soft">${L('A part of your profit only. A loss costs nothing.', '从你赚到的钱按比例分，亏钱不用付。')}</p><button type="button" class="bonusask" data-act="bonus-how">${L('See my part', '看看我要分多少')}</button></div>`;
  const bonusMe = () => { const n = sheet.querySelector('.bonusnow'), f = n && mkFind(n.dataset.id), r = f && bonusRate(f, mkPay()); return r ? `<p class="bonusme num">${L('What you picked now: ', '你现在选了 ')}${plain(mkPay())}<b>${L('CEO gets ', 'CEO 分 ')}${rateWord(r)}</b></p>` : ''; };
  const bonusPop = () => `<div class="bonuspop"><p class="who">${L('THE CEO’S BONUS', 'CEO 分红')}</p><h2>${L('The more you put in, the smaller the part', '放得越多，分红比例越低')}</h2>${bonusMe()}<h3>${L('Example: the CEO put in $1M of his own, the fund rises 10%', '例子：CEO 自己放了 $100 万，基金涨 10%')}</h3><table class="num ex"><tr><th>${L('You put in', '你放')}</th><th>${L('You win', '你赚')}</th><th>${L('CEO gets', 'CEO 分')}</th></tr><tr><td>${L('$10M', '$1,000 万')}</td><td>${L('$1M', '$100 万')}</td><td><b>6.5%</b><small>${L('$65K', '$6.5 万')}</small></td></tr><tr><td>${L('$100M', '$1 亿')}</td><td>${L('$10M', '$1,000 万')}</td><td><b>1.1%</b><small>${L('$110K', '$11 万')}</small></td></tr><tr><td>${L('$1B', '$10 亿')}</td><td>${L('$100M', '$1 亿')}</td><td><b>0.16%</b><small>${L('$155K', '$15.5 万')}</small></td></tr></table><ul><li>${L('A part of your profit only. A loss costs nothing.', '从赚到的钱按比例分，亏钱不用付。')}</li><li>${L('After a fall, the price must pass its old top before he gets a part again.', '下跌之后，要涨回之前的最高点才再分。')}</li></ul><h3>${L('The steps, counted one by one', '阶梯表，逐段计算')}</h3><table class="num"><tr><th>${L('Outside money, next to the CEO’s own', '外来资金（对比 CEO 自己放的）')}</th><th>${L('CEO gets', 'CEO 分')}</th></tr><tr><td>${L('Up to 1 times', '1 倍以内')}</td><td>20%</td></tr><tr><td>${L('1 to 10 times', '1 至 10 倍')}</td><td>5%</td></tr><tr><td>${L('10 to 100 times', '10 至 100 倍')}</td><td>0.5%</td></tr><tr><td>${L('100 to 1,000 times', '100 至 1,000 倍')}</td><td>0.05%</td></tr></table><button class="btn" data-act="close-pop">${L('Got it', '明白')}</button></div>`;
  // Your own bonus: the table keeps the whole sum since the listing, the save keeps how much of it was paid out. So nothing is ever paid twice or lost
  async function mkFee(o) { const n = s.co && s.co.n || 0; if (mk.noFee || mk.feeAt === o.id + n) return; try { const r = await cloud.market('fee', { p_fund: o.id }), had = o.fee && o.fee.id === o.id ? o.fee.t : 0, got = Math.round(+r.total) - had; mk.feeAt = o.id + n; if (got > 0) { E.coFee(s, got); o.fee = { id: o.id, t: had + got }; save(); draw(); Sound.play('coin'); toast(L(`Your shareholders won. Your bonus: ${usd(got)}`, `股东赚了，你分到 ${usd(got)}`)); } } catch (e) { if (e.status === 404) mk.noFee = true; } }
  // What the options brought in that you sold with the contract, and how much of your part stands behind open ones now
  const premLine = own => { const n = own.reduce((a, b) => a + (b.prem || 0), 0), all = own.reduce((a, b) => a + E.mkNow(b), 0), c = all ? own.reduce((a, b) => a + (b.cov || 0) * E.mkNow(b), 0) / all : 0; return n || c ? `<p class="soft premline num">${L('Option income: ', '期权收入：')}<b class="${cls(n)}">${signed(n)}</b>${c >= .001 ? L(`. ${rateWord(c)} of your part is behind open options`, `。现在有 ${rateWord(c)} 卖了期权，未到期`) : ''}</p>` : ''; };
  // The first order in a fund needs a signature (js/contract.js). Answer: true when the order can go on now
  async function mkSigned(x, cost, again) {
    const ok = mk.signed || (mk.signed = {}); if (mk.noDeal || ok[x.id]) return true; let t; try { t = await cloud.market('terms', { p_fund: x.id }); } catch (e) { if (e.status === 404 && e.code !== 'PT404') return mk.noDeal = true; mkNo(refused(e) ? e.code : 'down'); return false; }
    if (!t || t.signed || !(+t.s > 0)) return ok[x.id] = true;
    show({ html: Contract.html({ firm: esc(x.firm), boss: esc(x.who), me: esc(s.me.name), day: s.day, cost, t }), run: () => Contract.run(pop, async () => { try { await cloud.market('agree', { p_fund: x.id }); ok[x.id] = true; } catch (e) { pop.close(); return mkNo(refused(e) ? e.code : 'down'); } pop.close(); again(); }) }); return false;
  }
  const mkNames = l => { const all = {}; for (const x of l) if (x.pay === null && (!x.k || x.k === 's')) { const p = all[x.person] || (all[x.person] = ['', 0]); p[0] = p[0] || esc(x.who || ''); p[1] += +x.now; } return Object.values(all).sort((a, b) => b[1] - a[1]); };
  const mkPart2 = f => (s.mk ? s.mk.buys : []).filter(b => b.shop === f.id && !b.wait && b.entry > 0).reduce((n, b) => n + E.mkNow({ ...b, now: +f.price }), 0); // what your own shares in it are worth
  const mkAbout = (f, k) => { const a = (mk.about || {})[f.id]; if (!a) setTimeout(() => mkAboutGet(f.id), 0); return a && a.k ? About.page(f, a.k, k, mk.flow || 1, usd, E.level(s, 'instinct'), mkPart2(f), bonusCard(f)) : `<p class="fundempty">${a && !a.busy ? L('No connection. It will try again.', '连不上线，稍后会再试。') : L('One moment', '请稍候')}</p>`; };
  // Under the chart: what the analyst says, in one line
  const mkRate = (f, k) => { const a = (mk.about || {})[f.id]; if (!a) setTimeout(() => mkAboutGet(f.id), 0); if (!a || !a.k) return ''; const h = About.prices(f, a.k, k), x = About.forecast(h); return `<button type="button" class="arate num" data-act="mk-tab" data-v="about">${About.chip(x)}<span>${x ? `${L('Target', '目标价')} <b>${About.px(x.mid)}</b> <em class="${cls(x.mid - x.S)}">${About.pc(x.mid / x.S - 1)}</em><small>${L(`in ${About.AHEAD} sessions`, `${About.AHEAD} 个时段后`)}</small>` : L('New fund', '新基金')}</span><i aria-hidden="true">›</i></button>${x ? About.quote(h, x, f.id, true) : ''}`; };
  async function mkBarsGet(id) { const f = (mk.funds || []).find(x => x.id === id), have = mk.bars[id]; if (!f || have && (have.busy || have.p === f.price && Date.now() - have.at < 6e4)) return; const old = have && have.k; mk.bars[id] = { busy: true, k: old }; try { mk.bars[id] = { p: f.price, at: Date.now(), k: await cloud.market('days', { p_fund: id }) || [] }; } catch (e) { mk.bars[id] = { p: f.price, at: Date.now(), k: old || [] }; } if (mkOpen() && mk.pick === id) reopen(); }
  // What you paid on average for one share, and every purchase that you still hold
  function mkCost(f, k) {
    const l = mkMine2(f).filter(b => b.ok && !b.wait), n = l.reduce((a, b) => a + b.cost / b.entry, 0), rows = mk.bars[f.id] && mk.bars[f.id].k, steps = k.map(Number), log = mk.trades[f.id] && mk.trades[f.id].k, buys = {}, sells = {};
    const put = (to, p, cost, day, near, won) => { const d = day || mkGuess(steps, rows, p, near), key = p + '/' + d, x = to[key] = to[key] || { p, cost: 0, d, near, won: 0 }; x.cost += cost; x.won += won || 0; };
    // The table remembers every purchase and sale (account/market4.sql). Without it: only what you still hold
    if (log) for (const x of log) { put(buys, +x.e, +x.c, x.d, 0); if (x.p !== null) { const p = x.o ? +x.o : Math.round(x.e * x.p / x.c); put(sells, p, +x.p, x.s, x.o ? 0 : Math.min(5, 1 + Math.ceil(x.e / x.c)), x.p - x.c); } }
    else for (const b of l) put(buys, b.entry, b.cost, b.gd, 0);
    return { key: f.id, avg: n ? l.reduce((a, b) => a + b.cost, 0) / n : 0, buys: Object.values(buys), sells: Object.values(sells) };
  }
  async function mkTradesGet(id, again) { const have = mk.trades[id]; if (!id || have && !again && Date.now() - have.at < 6e4) return; mk.trades[id] = { at: Date.now(), k: have && have.k }; try { mk.trades[id].k = await cloud.market('trades', { p_fund: id }); } catch (e) { /* only what you hold */ } if (mkOpen() && mk.pick === id) reopen(); }
  // A purchase from before the day was written down. Every day closed at one of the prices of the live chart, in the same order, so the price you paid lies in one of them. 0 = not sure
  function mkGuess(steps, rows, p, near = 0) {
    let i = -1; for (let n = 0; n <= near && i < 0; n++) i = steps.findLastIndex ? steps.findLastIndex(x => Math.abs(x - p) <= n) : steps.map(x => Math.abs(x - p) <= n).lastIndexOf(true); const at = []; if (!rows || i < 0) return 0; let j = steps.length - 1;
    for (const x of [...rows].reverse()) for (let q = j; q >= Math.max(0, j - 12); q--) if (Math.abs(steps[q] - x[4]) <= 1) { at.unshift([+x[0], q]); j = q; break; } // from today backwards, both end at the price of now
    const k = at.findIndex(x => x[1] >= i); return k < 0 ? 0 : at[k][0];
  }
  // The owner's day of a purchase, for the day, week and month charts
  async function mkDayOf(id) { try { const b = E.mkBet(s, id), k = b && await cloud.market('days', { p_fund: b.shop }), x = E.mkBet(s, id); if (x && k && k.length) { x.gd = +k[k.length - 1][0]; save(); if (mkOpen()) reopen(); } } catch (e) { /* no mark on those charts */ } }
  // Two looks for the marks of your trades, kept on this device: green and red, or black and white
  const MARKS = 'system-game-marks', markLook = () => { try { return localStorage.getItem(MARKS) === 'bw' ? 'bw' : 'gr'; } catch (e) { return 'gr'; } };
  const markPick = c => c.buys.length || c.sells.length ? `<button type="button" class="kpick kdeal mk-${markLook()}" data-act="mk-look" data-k="${markLook() === 'bw' ? 'gr' : 'bw'}" aria-label="${L('Colour of your trades', '买卖点颜色')}"><b class="kB" aria-hidden="true">B</b><b class="kS" aria-hidden="true">S</b>${L('Change colour', '换色')}</button>` : '';
  // While the owner is on air: the last candle as it stands now. Only a picture, the real price comes with the bell. See account/market5.sql
  const mkAirOf = f => f.busy && mk.air[f.id] || 0;
  function mkCandles(f, k) {
    const got = mk.bars[f.id], px = mkAirOf(f), live = mk.tf === 'live', list = live ? Kline.steps(k) : got && got.k ? Kline.merge(got.k, mk.tf) : []; if (!px) return live ? Kline.hours(list, got && got.k) : list;
    if (live) return Kline.hours([...list, { d: 0, o: +f.price, h: Math.max(+f.price, px), l: Math.min(+f.price, px), c: px }], got && got.k);
    const z = list[list.length - 1]; return z ? [...list.slice(0, -1), { ...z, h: Math.max(z.h, px), l: Math.min(z.l, px), c: px }] : list;
  }
  const mkHist = f => (mk.past[f.id] ? mk.past[f.id].k : f.hist).map(Number);
  let airBusy = false;
  async function mkAir() { // who is on air, and at what price. When somebody starts or stops, the whole page is asked again
    if (mk.funds) lampGet(); if (airBusy || !mkSee() || !mk.funds || mk.airOff) return; airBusy = true;
    try {
      const on = new Map(await cloud.market('air')), was = new Set(mk.funds.filter(f => f.busy).map(f => f.id)); mk.air = Object.fromEntries([...on].filter(x => x[1] !== null).map(([id, p]) => [id, +p]));
      if (on.size !== was.size || [...on.keys()].some(id => !was.has(id))) mkSync();
      else { firmTick(); if (mkOpen()) for (const f of mk.funds) await airShow(f, true); }
    } catch (e) { if (e.status === 404) mk.airOff = true; } airBusy = false;
  }
  async function airShow(f, ask) { // the price of this second, on the open page
        const px = mkAirOf(f); if (!px || !mkOpen()) return;
        for (const el of sheet.querySelectorAll(`[data-px="${f.id}"]`)) { el.textContent = mkPx(px); el.classList.add('airpx'); } for (const el of sheet.querySelectorAll(`[data-pc="${f.id}"]`)) { el.textContent = coPct(px / f.price - 1); el.className = cls(px - f.price); }
        const svg = sheet.querySelector(`.mkone[data-id="${f.id}"] .kline svg`), k = mkHist(f); if (mk.tf === 'intra') { if (mk.pick !== f.id) return; if (ask) await mkDayGet(f.id, true); const old = sheet.querySelector(`.mkone[data-id="${f.id}"] .iday`); if (old && !Intraday.held) { const n = document.createElement('div'); n.innerHTML = mkIntra(f, k); if (n.firstElementChild) old.replaceWith(n.firstElementChild); } } else if (svg) Kline.update(svg, mkCandles(f, k), mkCost(f, k));  }
  let beatAt = 0; // the owner's side: every five seconds of the round
  function mkBeat(pot) { const now = Date.now(); if (now - beatAt < 900 || mk.airOff || !mkReady() || !s.mk || !s.mk.id || !E.coLive(s)) return; beatAt = now; const c = s.co, px = E.fundPx(c); cloud.market('beat', { p_fund: s.mk.id, p_price: Math.max(1, Math.round(px * (1 + E.fundMove(E.fundN(c), px, pot - 1)) * 100)) }).catch(e => { if (e.status === 404) mk.airOff = true; }); }
  function mkChart(f, k) {
    const cost = mkCost(f, k);
    const tabs = `<div class="ktabs" role="group" aria-label="${L('Time of the chart', '图表时段')}">${TFS().map(([v, n]) => `<button type="button" data-act="mk-tf" data-v="${v}" aria-pressed="${mk.tf === v}">${n}</button>`).join('')}</div>`, got = mk.bars[f.id], live = mk.tf === 'live'; if (mk.tf === 'intra') return tabs + mkIntra(f, k); const bars = mkCandles(f, k);
    return tabs + (bars.length ? Kline.html(bars, mk.tf, mkWords(), sheet.clientWidth > 1000, cost).replace('class="kline"', `class="kline mk-${markLook()}"`) + markPick(cost) + `<p class="soft khint">${live ? L('One candle for every move of the price: 9:00 is the night before, then the sessions the CEO played that day. Days follow the game of the CEO. Touch the chart to read one.', '每根K线是股价变动一次：9:00 是隔夜，之后是 CEO 当天开盘的几个时段。日子跟着 CEO 的游戏。按住图表看每根的价格。') : L('Days in the game of the CEO: a week is 7 days, a month 30.', '是 CEO 游戏里的日子：一周 7 天，一个月 30 天。')}${bars.length > (sheet.clientWidth > 1000 ? 64 : 40) / (live && bars.some(b => b.t) ? 2 : 1) ? L(' Drag it sideways for older candles.', '左右拖动可以看以前的。') : ''}${L(' Green is a rising trend and red a falling one: MA5, the average of the last 5 candles, above or below MA10.', '绿色是涨势，红色是跌势：MA5（最近 5 根的平均价）高于或低于 MA10。')}${live ? L(' VWAP is the average price from the first candle until then.', ' VWAP 是这张图从头到那一刻的平均价。') : ''}</p>` : `<p class="fundempty">${live ? L('No sessions yet. The first candle comes with the first session.', '还没开过盘。开了第一个时段就有第一根 K 棒。') : !got || got.busy ? L('Loading the chart...', '图表加载中…') : L('No record yet. It comes when the CEO opens the game again.', '还没有记录。CEO 下次打开游戏就会有。')}</p>`);
  }
  const rkFirst = () => { if (!mkOpen() || !mk.funds || pop.open) return; if (!s.did.real) return realFirst(); if (s.did.badges) { if (mk.lampMe === 'ask' && !mk.lampAsked && mk.own) { mk.lampAsked = true; lampAsk(); } return; } s.did.badges = true; save(); show({ html: rkGuide() }); }; // the badges are explained once, the first time somebody sees the market
  async function mkPast(id) { const f = (mk.funds || []).find(x => x.id === id), have = mk.past[id]; if (!f || have && have.n === f.rounds && have.p === f.price) return; try { mk.past[id] = { n: f.rounds, p: f.price, k: (await cloud.market('past', { p_fund: id }) || []).map(Number) }; if (mkOpen()) reopen(); } catch (e) { /* the short line stays */ } }
  // What your shares did while you were away
  const mkNight = list => { const all = list.reduce((n, x) => n + x.won, 0); show({ html: `<p class="who">${L('WHILE YOU WERE AWAY', '你不在的时候')}</p><h2>${all >= 0 ? L('Your CEOs kept working', 'CEO 们一直在帮你工作') : L('Not a good time for your CEOs', 'CEO 们失手了')}</h2><p class="num big ${cls(all)}">${signed(all)}</p><div class="mknews num">${list.map(x => `<p><span><b>${esc(x.firm)}</b><small>${esc(x.name)}${x.n ? L(`, ${x.n} ${x.n === 1 ? 'session' : 'sessions'}`, `，开了 ${x.n} 个时段`) : ''}</small></span><span class="${cls(x.won)}"><b>${signed(x.won)}</b><small>${coPct(x.move)}</small></span></p>`).join('')}</div><button class="btn" data-act="mk-see">${L('See the market', '去看股市')}</button><button class="btn line2" data-act="close-pop">${L('Good', '知道了')}</button>` }); };
  /* Divisions, see js/ranks.js. The owner's title follows the badge of the fund. */
  const RKN = new Proxy({}, { get: (_, k) => ({ new: L('New listing', '新股'), penny: L('Penny stock', '鸡蛋水饺股'), small: L('Small cap', '低价股'), silver: L('Growth stock', '成长股'), gold: L('Rising blue chip', '二线蓝筹'), blue: L('Blue chip', '蓝筹股'), king: L('Stock king', '股王'), legend: L('Legendary king', '传奇股王') })[k] }); // asked each time, so it follows the language
  const RKT = new Proxy({}, { get: (_, k) => ({ new: L('Fresh chairman', '上市新人'), penny: L('Penny-stock CEO', '水饺股 CEO'), small: L('Small-cap CEO', '低价 CEO'), silver: L('Growth star', '成长新星'), gold: L('Rising chairman', '二线主席'), blue: L('Blue-chip tycoon', '蓝筹大亨'), king: L('King of the market', '股坛之王'), legend: L('Legend of the market', '股坛传奇') })[k] }); // asked each time, so it follows the language
  const rkUsd = p => p % 100 ? mkPx(p) : '$' + int(p / 100), rkKing = () => { const k = Ranks.first(mk.funds); return k ? k.id : ''; }, rkOf = f => f.id === rkKing() ? 'legend' : Ranks.of(+f.price, f.rounds);
  // Your own fund, with its price of this moment among the others
  const rkPlace = () => { mkOld(); const f = s.mk && s.mk.id && (mk.funds || []).find(x => x.id === s.mk.id); return f ? mkSeat(f) : 0; };
  const rkMine = c => { mkOld(); const id = s.mk && s.mk.id || 'mine', price = Math.round(E.fundPx(c) * 100), l = [...(mk.funds || []).filter(f => f.id !== id), { id, price, rounds: c.n || 0 }], top = Ranks.first(l); return top && top.id === id && mk.funds && id !== 'mine' ? 'legend' : Ranks.of(price, c.n || 0); };
  const rkFrom = k => { const a = rkUsd(Ranks.FROM[k]), b = rkUsd(Ranks.road(k, 0).hi); return L(`${a} to ${b}`, `${a} 到 ${b}`); };
  const RKW = { new: [() => L(`The first ${Ranks.PLACE} sessions`, `未满 ${Ranks.PLACE} 个时段`), L('Placement sessions. The badge comes after them', '定级赛，开满时段才有级数')], penny: [() => L(`Under ${rkUsd(Ranks.FROM.small)}`, `${rkUsd(Ranks.FROM.small)} 以下`), L('Fell to the floor. The city laughs', '跌到谷底，全城都在笑')], small: [() => rkFrom('small'), L('Where everybody begins', '大家都从这里开始')], silver: [() => rkFrom('silver'), L('The first real climb', '升了一级，打好基础')], gold: [() => rkFrom('gold'), L('Real skill. People start to follow', '有实力，开始有人跟')], blue: [() => rkFrom('blue'), L('One step from the crown', '离皇冠只差一步')], king: [() => L(`${rkUsd(Ranks.FROM.king)} or more`, `${rkUsd(Ranks.FROM.king)} 或以上`), L('The purple crown', '戴上紫皇冠')], legend: [() => L('No. 1 of all stock kings', '所有股王之中第一名'), L('The black crown. The city stands up', '戴上黑皇冠，全城起立')] };
  const rkGuide = () => `<div class="rkguide"><p class="who">${L('DIVISIONS', '级数')}</p><h2>${L('What does the badge mean?', '徽章是什么意思？')}</h2><p class="soft">${L('Only the share price counts, not the size of the company. Everybody starts at $100. Over a line you go up, under it you go down.', '只看股价，不看公司大小。大家都从 $100 开始，升破那条线就升级，跌破就降级。')}</p><div class="rkladder">${[...Ranks.LIST].reverse().map(k => `<div class="rk-${k}">${Ranks.chip(k, 92, 2)}<span><b>${RKN[k]}</b><em class="num">${RKW[k][0]()}</em><small>${RKW[k][1]}</small></span><span class="own"><small>${L("CEO's title", 'CEO 称号')}</small>${RKT[k]}</span></div>`).join('')}</div><button class="btn" data-act="close-pop">${L('Got it', '明白')}</button></div>`;
  const rkUp = k => show({ html: `<div class="rkup rk-${k}"><p class="who">${k === 'new' ? '' : L('NEW DIVISION', '升级')}</p>${Ranks.chip(k, 230)}<h2>${RKN[k]}!</h2><p>${L(`${esc(s.co.name)} is a ${RKN[k].toLowerCase()} now, and you are a <b>${RKT[k]}</b>. Everybody in the market sees the new badge.`, `${esc(s.co.name)} 现在是${RKN[k]}，你就是<b>${RKT[k]}</b>。整个股市都看得到你的新徽章。`)}</p><button class="btn" data-act="close-pop">${L('Keep climbing', '继续往上')}</button></div>` });
  // After a round: a party on the way up, one quiet line on the way down
  const rkStep = (was, now) => { const a = Ranks.LIST.indexOf(was), b = Ranks.LIST.indexOf(now); if (a === b) return; if (b > a && now !== 'penny') { Sound.play('up'); rkUp(now); } else if (now === 'penny' || b < a) toast(L(`Your fund is a ${RKN[now].toLowerCase()} now`, `你的基金现在是${RKN[now]}`)); };
  const rkRoad = (k, price, n, pace = '') => { if (k === 'new') return `<div class="rkroad num"><p><b>${L(`${Ranks.PLACE - n} more ${Ranks.PLACE - n === 1 ? 'session' : 'sessions'} until the badge`, `再开 ${Ranks.PLACE - n} 个时段就定级`)}</b><span>${n} / ${Ranks.PLACE}</span></p><i><u style="width:${n / Ranks.PLACE * 100}%"></u></i></div>`; if (k === 'king' || k === 'legend') { const t = Ranks.first(mk.funds), need = k === 'king' && t ? +t.price + 1 : 0, up = need > price; return `<div class="rkroad num"><p><b>${up ? L(`${rkUsd(need - price)} more to no. 1, the legend`, `还差 ${rkUsd(need - price)} 升传奇股王`) : k === 'legend' ? L('No. 1 of the whole market', '全市场第一名') : L('A king of the market', '已经是股王')}</b></p><i><u style="width:${up ? Math.max(4, price / need * 100) : 100}%"></u></i>${up ? `<p class="rkend"><span>${pace}</span><span>${L('No. 1 now: ', '第一名：')}<b>${rkUsd(need - 1)}</b></span></p>` : ''}</div>`; }
    const r = Ranks.road(k, price); return `<div class="rkroad num"><p><b>${L(`${rkUsd(r.hi - price)} more to ${RKN[r.up].toLowerCase()}`, `还差 ${rkUsd(r.hi - price)} 升${RKN[r.up]}`)}</b></p><i><u style="width:${Math.max(3, r.at * 100)}%"></u></i><p class="rkend"><span>${pace || rkUsd(Ranks.FROM[k] || 0)}</span><span>${RKN[r.up]}${L(': ', '：')}<b>${rkUsd(r.hi)}</b></span></p></div>`; };
  const mkSpark = k => { const v = k.length > 1 ? k.map(Number) : [+k[0], +k[0]], lo = Math.min(...v), hi = Math.max(...v), up = v[v.length - 1] >= v[Math.max(0, v.length - 11)]; return `<svg class="mkspark ${up ? 'up' : 'down'}" viewBox="0 0 90 40" preserveAspectRatio="none" aria-hidden="true"><path d="${v.map((x, i) => (i ? 'L' : 'M') + (i / (v.length - 1) * 90).toFixed(1) + ' ' + (hi === lo ? 20 : 36 - (x - lo) / (hi - lo) * 32).toFixed(1)).join('')}"/></svg>`; };
  const mkBars = k => { const v = k.map(Number); return v.slice(1).map((c, i) => [v[i], Math.max(v[i], c), Math.min(v[i], c), c]); };
  const mkPx = p => '$' + (p / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), mkLast = f => { const k = f.hist.map(Number); return k.length > 1 ? k[k.length - 1] / k[k.length - 2] - 1 : 0; };
  const mkAgo = a => a < 90 ? L('just now', '刚刚') : a < 5400 ? L(`${Math.round(a / 60)} min ago`, `${Math.round(a / 60)} 分钟前`) : a < 172800 ? L(`${Math.round(a / 3600)} h ago`, `${Math.round(a / 3600)} 小时前`) : L(`${Math.round(a / 86400)} days ago`, `${Math.round(a / 86400)} 天前`);
  const mkGate = () => !account.user ? `<div class="mkgate"><h3>${L('Real players, real funds', '真人玩家，真人操盘')}</h3><p>${SLOT > 1 ? L('Friends and the fund market belong to life 1. Switch to it in Settings.', '朋友和基金市场属于人生 1。请到「设置」切换回去。') : L('Sign in to see every fund and trade them.', '登录就看得到所有玩家的基金，还可以买卖。')}</p>${canSign ? `<button type="button" class="btn cowide" data-act="acct-in">${L('Sign in with Google', '用 Google 登录')}</button>` : ''}</div>` : account.state === 'choose' ? `<p class="soft">${L('First choose which save you keep.', '请先选择要用哪个存档。')}</p>` : '';
  const mkAge = () => { const m = Math.floor((Date.now() - (mk.at || 0)) / 60000); return m < 1 ? L('just now', '刚刚') : L(`${m} min ago`, `${m} 分钟前`); };
  const mkLine2 = () => mk.state === 'down' ? `<p class="mkslow"><span>${L('No connection. It tries again every 15 seconds.', '连不上线，每 15 秒会自动再试。')}</span><button type="button" data-act="mk-again">${L('Try now', '立即再试')}</button></p>` : mk.state !== 'ok' && mk.funds ? `<p class="mkslow"><span>${L(`Prices from ${mkAge()}. Connecting.`, `价格是 ${mkAge()}的，正在连线更新。`)}</span></p>` : '';
  /* Selling: a part or all, at the last candle, at once. While the owner is in a session it goes through when that candle closes. See account/sell.sql */
  const mkMine2 = f => (s.mk ? s.mk.buys : []).filter(b => b.shop === f.id), mkFree = f => mkMine2(f).filter(b => b.ok && b.ask === undefined && !b.from && !b.wait), mkSum = l => l.reduce((n, b) => n + E.mkNow(b), 0);
  const cutAt = (f, p = mk.cut) => { const v = mkSum(mkFree(f)); return p >= 100 ? v : Math.floor(v * p / 100); };
  const cutWords = f => { const v = cutAt(f), left = mkSum(mkFree(f)) - v; return `${L('Sell', '卖出')} ${usd(v)}<small>${f.busy ? L('Goes through when this candle closes', '这支 K 棒收盘时卖出') : left > 0 ? L(`Paid at once. You keep ${usd(left)}`, `立即入帐，保留 ${usd(left)}`) : L('Paid at once. You sell everything', '立即入帐，全部卖出')}</small>`; };
  function mkHeld(f) {
    const l = mkMine2(f); if (!l.length) return ''; const own = l.filter(b => !b.wait), v = mkSum(own), won = v - own.reduce((n, b) => n + b.cost, 0), free = mkFree(f), wait = l.filter(b => !free.includes(b));
    return `<div class="mkheld2 num" data-id="${f.id}" style="--at:${mk.cut / 100};--ok:1">${own.length ? `<div class="mkhold"><span><small>${L('Your shares', '你持有')}</small><b>${usd(v)}</b></span><span><small>${L('Won or lost', '损益')}</small><b class="${cls(won)}">${signed(won)}${won ? `<em>${coPct(won / (v - won))}</em>` : ''}</b></span></div>${own.some(b => b.fee) ? `<p class="soft feepaid">${L('Bonus paid to the CEO so far: ', '已经分给 CEO：')}${usd(own.reduce((n, b) => n + (b.fee || 0), 0))}</p>` : ''}${premLine(own)}` : ''}${free.length ? `<p class="mkcutq">${L('How much do you sell?', '卖多少？')}<b class="cutp">${mk.cut}%</b></p><div class="mkslide"><button type="button" class="btn line2" data-act="mk-cut-step" data-n="-5" aria-label="${L('Less', '少一点')}">−</button><input type="range" class="range mkcut" min="1" max="100" step="1" value="${mk.cut}" aria-label="${L('How much to sell', '卖多少')}"><button type="button" class="btn line2" data-act="mk-cut-step" data-n="5" aria-label="${L('More', '多一点')}">+</button></div>
      <div class="seg four">${[25, 50, 75, 100].map(p => `<button type="button" data-act="mk-cut" data-v="${p}" aria-pressed="${mk.cut === p}">${p === 100 ? L('All', '全部') : p + '%'}</button>`).join('')}</div><button type="button" class="btn cowide mksellgo" data-act="mk-sell" data-id="${f.id}" ${mk.busy ? 'disabled' : ''}>${cutWords(f)}</button>` : ''}${wait.map(b => b.wait ? `<p class="mkwait order"><span><b>${usd(b.cost)}</b> ${L('Waiting to buy, at the price this candle closes with', '排队买入中，这根K线一收盘就用收盘价成交')}</span><button type="button" class="btn line2" data-act="mk-undo" data-id="${b.id}">${L('Cancel', '取消')}</button></p>` : `<p class="mkwait"><b>${usd(E.mkNow(b))}</b> ${!b.ok || b.from ? L('Waiting for the connection', '等待连接') : L(`Selling. Paid when the candle closes, in ${b.ask} min at most`, `卖出中，收盘就入帐，最迟 ${b.ask} 分钟`)}</p>`).join('')}</div>`;
  }
  // The slider moves the words, not the page
  function setCut(p) { mk.cut = Math.max(1, Math.min(100, Math.round(p) || 1)); const box = sheet.querySelector('.mkheld2'), f = box && (mk.funds || []).find(x => x.id === box.dataset.id); if (!f) return; box.style.setProperty('--at', mk.cut / 100); box.querySelector('.cutp').textContent = mk.cut + '%'; box.querySelector('.range').value = mk.cut; box.querySelector('.mksellgo').innerHTML = cutWords(f); box.querySelectorAll('[data-act="mk-cut"]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.v === mk.cut)); }
  sheet.addEventListener('input', e => { if (e.target.classList.contains('mkcut')) setCut(+e.target.value); });
  // One order to the table. Returns what came in, null = waits for the bell, false = did not go through
  async function mkCash(b) {
    try { const r = await cloud.market('cash', { p_id: b.from || b.id, p_new: b.id, p_cost: b.from ? b.cost : null }), x = E.mkBet(s, b.id); if (!x) return 0; delete x.from; if (r.pay === null) { x.ask = 30; save(); return null; } const got = E.mkDone(s, x.id, +r.pay); save(); return { pay: got.cash, won: got.won }; }
    catch (e) { if (!e.status || e.status >= 500 || e.status === 429) return false; if (!b.from && e.status === 404) { await cloud.market('sell', { p_id: b.id }); b.ask = 30; save(); return null; } if (b.from) { E.mkJoin(s, b.id); save(); } throw e; }
  }
  async function mkSellNow(id) {
    const f = (mk.funds || []).find(x => x.id === id); if (!f || !mkReady()) return; let left = cutAt(f), pay = 0, won = 0, waits = 0, off = 0; const all = mk.cut >= 100, jobs = [];
    for (const b of mkFree(f)) { if (left < 1) break; const v = E.mkNow(b); if (all || left >= v) { jobs.push(b); left -= v; } else { const x = E.mkSplit(s, b.id, crypto.randomUUID(), Math.max(1, Math.min(b.cost - 1, Math.round(b.cost * left / v)))); if (x) jobs.push(x); left = 0; } }
    save(); try { for (const b of jobs) { const r = await mkCash(b); if (r === null) waits++; else if (r === false) off++; else if (r) { pay += r.pay; won += r.won; } } } catch (e) { mkNo(e.code); mkSync(); return; }
    if (pay) cashIn(won, s.cash - pay, s.cash); else if (waits) toast(L('The CEO is in a session. Sold when this candle closes.', 'CEO 正在开盘，这支 K 棒收盘就帮你卖出。')); else if (off) mkNo('down');
    if (mkFree(f).length === 0) mk.cut = 50; mkSync();
  }
  function mkCard(f) { // one fund, the right side
    if (mk.moved !== f.id && mk.sum === undefined) mk.part = partFor(f); // until you move the bar yourself
    const mine = (s.mk ? s.mk.buys : []).filter(b => b.shop === f.id), past = mk.past[f.id], k = (past ? past.k : f.hist).map(Number), bars = mkBars(k), ups = bars.filter(b => b[3] > b[0]).length, best = bars.length ? Math.max(...bars.map(b => b[3] / b[0] - 1)) : 0, since = f.price / k[0] - 1, why = E.mkCan(s, 100), max = E.mkMost(s), cost = mkPay();
    const held = mkHeld(f);
    return `<div class="mkone" data-id="${f.id}"><button type="button" class="mkback" data-act="mk-pick" data-id="">‹ ${mk.scr ? L('Screener', '筛选器') : L('All funds', '所有基金')}</button><div class="rkhero rk-${rkOf(f)}">${f.mine ? '' : `<button type="button" class="mkpin" data-act="mk-pin" data-id="${f.id}" aria-pressed="${mkPinned(f.id)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a6 6 0 0 0-6 6v4.200L4.300 16.500h15.400L18 13.200V9a6 6 0 0 0-6-6zM9.800 19.500a2.300 2.300 0 0 0 4.400 0"/></svg>${mkPinned(f.id) ? L('Alarm on', '通知：开') : L('Alarm off', '通知：关')}</button>`}${Ranks.chip(rkOf(f), 128, f.rounds)}<span><small>${RKN[rkOf(f)]}${L(`, no. ${mkSeat(f)}`, `，第 ${mkSeat(f)} 名`)}</small><h3>${esc(f.firm)}</h3>${bossLine(f)}<small>${RKT[rkOf(f)]}</small><small>${tr(firmOf(f.kind).name)}</small></span><span class="r num"><b data-px="${f.id}"${mkAirOf(f) ? ' class="airpx"' : ''}>${mkPx(mkAirOf(f) || f.price)}</b><small>${coPct(since)} ${L('since the listing', '上市至今')}</small></span></div>${rkRoad(rkOf(f), +f.price, f.rounds)}
      <div class="mkbody"><div class="mkleft"><div class="abtabs" role="group">${[['', L('Chart', '图表')], ['about', L('Company', '公司资料')]].map(([v, w]) => `<button type="button" data-act="mk-tab" data-v="${v}" aria-pressed="${(mk.tab || '') === v}">${w}</button>`).join('')}</div>${mk.tab === 'about' ? mkAbout(f, k) : `${mkChart(f, k)}${mkRate(f, k)}
      <div class="mkfacts num"><span><b>${f.rounds}</b>${L('sessions by the CEO', '个开盘时段')}</span><span><b>${bars.length ? Math.round(ups / bars.length * 100) + '%' : '-'}</b>${L('candles went up', '的 K 棒上涨')}</span><span><b>${bars.length ? coPct(best) : '-'}</b>${L('best candle', '最好一支')}</span><span><b>${f.holders}</b>${L('players hold it', '位玩家股东')}</span></div>`}
      </div><div class="mkright">${dt.link(f)}${opt.link(f)}${f.mine ? `<div class="minefund">${sellMine()}<button type="button" class="btn line2 cowide" data-act="open-holds">${L('My money pool', '我的资金池')}</button><p class="soft">${L('Trade it on the second floor of the exchange.', '开盘请到交易所 2 楼。')}</p></div>` : s.phase !== 'free' ? `<p class="soft">${L('You can look now. Buying opens when your debt is paid.', '现在可以看。还清债就能买。')}</p>` : `<h3>${mine.length ? L('Buy more', '加码') : L('Buy', '买入')}</h3>
      ${why ? '' : mkHow()}
      <button type="button" class="btn cowide mkbuygo" data-act="mk-buy" data-id="${f.id}" ${why || mk.busy || !mkReady() || cost < E.T.mk.least ? 'disabled' : ''}>${why ? tr(why) : mkGoText(f)}</button>${f.busy && !why ? `<p class="soft cowhy">${L('Shares are bought at the closing price. For the price of this second, use the day trade.', '买股票用收盘价成交。想用当下的价格，请用日内交易。')}</p>` : ''}${bonusBuy(f)}<p class="soft cowhy">${L('The CEO is a real player and sees your name, the time and the amount.', 'CEO 是真人玩家，会看到你的名字、买的时间和金额。')}</p>${E.mkCapped(s) ? `<p class="soft cowhy">${L(`Under ${usd(E.T.mk.free)} you can put in ${E.mkPart(s)}% of your worth. Nerve raises it. After that there is no limit.`, `身家未到 ${usd(E.T.mk.free)}，最多放身家的 ${E.mkPart(s)}%。超过之后没有上限。`)}</p>` : ''}`}${held}</div></div></div>`;
  }
  // How much to put in: a slider in steps of 1%, or the exact sum typed in
  const mkPay = () => { const max = E.mkMost(s); return mk.sum !== undefined ? Math.min(max, mk.sum) : Math.floor(max * mk.part / 10000) * 100; };
  const mkHow = () => { const c = mkPay(); return Stake.html('mk', mk.part, E.mkMost(s), usd).replace(/<b class="num">.*?<\/b>/, `<label class="mkpay num">$<input id="mk-sum" inputmode="numeric" autocomplete="off" maxlength="15" value="${int(Math.round(c / 100))}" aria-label="${L('How much, type a sum', '买多少，可以输入数字')}"></label>`); };
  const mkGoText = f => { const c = mkPay(); return c < E.T.mk.least ? L(`At least ${usd(E.T.mk.least)}`, `至少 ${usd(E.T.mk.least)}`) : `${f.busy ? L('Buy when it closes', '收盘自动买入') : L('Buy', '买入')}<small class="num">−${usd(c)}${f.busy ? L(', at the closing price, even if you leave', '，用收盘价，离开也行') : L(`, about ${int(Math.floor(c / f.price))} shares`, `，大约 ${int(Math.floor(c / f.price))} 股`)}</small>`; };
  const mkFoot = typed => { const b = sheet.querySelector('.mkbuygo'), i = $('mk-sum'), o = sheet.querySelector('.mkright .orange'), m = sheet.querySelector('.mkright .oslide button'), f = b && mkFind(b.dataset.id), max = E.mkMost(s), c = mkPay(); if (!f) return; b.innerHTML = mkGoText(f); { const n = sheet.querySelector('.bonusnow'); if (n) n.innerHTML = bonusNow(f); } b.disabled = c < E.T.mk.least || mk.busy || !mkReady(); if (i && !typed) i.value = int(Math.round(c / 100)); if (o) { const k = Math.max(1, Math.min(100, c / Math.max(1, max) * 100)); if (typed) o.value = k; o.style.setProperty('--at', (k - 1) / .99 + '%'); } if (m) m.setAttribute('aria-pressed', c >= Math.floor(max / 100) * 100); };
  Stake.on('mk', v => { mk.part = v; mk.moved = (sheet.querySelector('.mkone') || { dataset: {} }).dataset.id; delete mk.sum; mkFoot(); }, () => mkFoot());
  sheet.addEventListener('input', e => { if (e.target.id !== 'mk-sum') return; const n = +e.target.value.replace(/\D/g, ''); mk.sum = Math.max(0, n * 100); if (mk.sum > E.mkMost(s)) { mk.sum = E.mkMost(s); e.target.value = int(Math.round(mk.sum / 100)); } mkFoot(true); });
  sheet.addEventListener('focusin', e => { if (e.target.id === 'mk-sum') e.target.select(); }); sheet.addEventListener('focusout', e => { if (e.target.id === 'mk-sum') mkFoot(); });
  /* Said again and again, because nobody believes it at first: behind every fund is another player, and it is now. */
  const MAN = '<svg class="man" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="7.500" r="4.500"/><path d="M3.500 21.500c0-5 3.800-7.500 8.500-7.500s8.500 2.500 8.500 7.500z"/></svg>';
  const realTag = () => `<span class="realtag">${MAN}${L('Real players, live', '真人玩家・实时')}</span>`, manOf = f => `<span class="manof ml-${lampOf(f.id)}" data-act="mk-boss" data-id="${f.id}">${MAN}${esc(f.who)}</span>`;
  /* A boss: tap the name for the player's page. The colour is his light: green here, yellow away, red do not disturb, grey for everybody who is off, hides or never said yes (account/investor-contract.sql) */
  const lampOf = id => (mk.lamp && mk.lamp[id]) || 'off', bossLine = f => `<button type="button" class="boss ml-${lampOf(f.id)}" data-act="mk-boss" data-id="${f.id}" aria-label="${L('Real CEO: ', '真人 CEO：')}${esc(f.who)}, ${here.word(lampOf(f.id))}">${MAN}${L('Real CEO: ', '真人 CEO：')}<b>${esc(f.who)}</b></button>`;
  async function lampGet(now) { if (mk.noLamp || !mkSee() || !now && Date.now() - (mk.lampAt || 0) < 25e3) return; mk.lampAt = Date.now(); try { const r = await cloud.market('lights', {}), was = JSON.stringify(mk.lamp || {}); mk.lamp = r.l || {}; mk.lampMe = r.me || ''; if (mk.lampMe === 'ask') rkFirst(); if (JSON.stringify(mk.lamp) !== was) lampDraw(); } catch (e) { if (e.status === 404) mk.noLamp = true; } }
  const lampDraw = () => { for (const n of document.querySelectorAll('[data-act="mk-boss"]')) { n.className = n.className.replace(/ml-\w+/, 'ml-' + lampOf(n.dataset.id)); if (n.ariaLabel) n.ariaLabel = n.ariaLabel.replace(/, [^,]*$/, ', ' + here.word(lampOf(n.dataset.id))); } };
  const lampAsk = () => show({ html: `<p class="who">${L('FUND MARKET', '基金市场')}</p><h2>${L('Show your phone status to everybody?', '让所有玩家看到你手机的状态？')}</h2><p>${L('The colour of your name here follows the status at the top of your phone.', '你的名字在这里的颜色，会跟着你手机顶部的状态。')}</p><ul class="lampkey">${['on', 'idle', 'busy', 'hide'].map(k => `<li class="ml-${k === 'hide' ? 'off' : k}">${MAN}<b>${here.word(k)}</b></li>`).join('')}</ul><p>${L('Want to hide later? Open your phone, tap the status at the top and choose Invisible.', '之后想隐藏？打开手机，点顶部的状态，选「隐身」。')}</p><button class="btn" data-act="lamp-set" data-v="1">${L('Yes, follow my phone', '好，跟着我的手机')}</button><button class="btn line2" data-act="lamp-set" data-v="">${L('No, always grey', '不要，一直灰色')}</button>` });
  const lampBtn = () => mk.lampMe !== 'yes' && mk.lampMe !== 'no' ? '' : `<button type="button" class="btn line2 wide eye" data-act="lamp-set" data-v="${mk.lampMe === 'yes' ? '' : '1'}" aria-pressed="${mk.lampMe === 'yes'}">${L('Everybody sees my phone status: ', '所有玩家看到我手机的状态：')}${mk.lampMe === 'yes' ? L('yes', '开') : L('no', '关')}<small>${mk.lampMe === 'yes' ? L('Change it at the top of your phone. Tap here to turn it off', '在手机顶部切换状态。点这里关闭') : L('Your name is grey for now', '你的名字现在是灰色')}</small></button>`;
  function realFirst() {
    s.did.real = true; save(); const l = [...mk.funds].filter(f => !f.mine).sort((a, b) => !!b.busy - !!a.busy || a.ago - b.ago).slice(0, 4), row = (svg, a, b) => `<li><i aria-hidden="true">${svg}</i><span><b>${a}</b>${b}</span></li>`;
    show({ html: `<div class="realfirst"><p class="who">${L('FUND MARKET', '基金市场')}</p><h2>${L('Everybody here is real', '这里全都是真人')}</h2><ul>${row(MAN, L('A real CEO', '真人 CEO'), L('Every fund belongs to another player. None is run by the computer.', '每只基金都是另一位玩家开的，没有一只是电脑。'))}${row('<svg viewBox="0 0 24 24"><path d="M13 2L4 14h7l-1 8 9-12h-7z"/></svg>', L('Live', '实时'), L('The CEO trades and the price moves at that second. Look for ON AIR.', 'CEO 一开盘，股价当下就动。看到 ON AIR 就是正在开。'))}${row('<svg viewBox="0 0 24 24"><path d="M3 17l6-6 4 4 7-8v5h2V4h-8v2h4l-5 6-4-4-7 7z"/></svg>', L('You win and lose together', '一起赚，一起赔'), L('If he makes money, so do you. If he loses, so do you, even while you sleep.', '他赚你就赚，他赔你就赔，你睡着也一样。'))}</ul>${l.length ? `<h3>${L('Some of the CEOs', '其中几位 CEO')}</h3><div class="bosses">${l.map(f => `<span>${Ranks.chip(rkOf(f), 46, f.rounds)}<b>${esc(f.who)}</b><small>${esc(f.firm)}</small>${f.busy ? onAir() : `<small>${mkAgo(+f.ago)}</small>`}</span>`).join('')}</div>` : ''}<button class="btn" data-act="close-pop">${L('Let me in', '知道了，进去看')}</button></div>`, closed: () => setTimeout(rkFirst, 250) });
  }
  const onAir = () => `<span class="onair" role="img" aria-label="${L('trading now', '开盘中')}">ON AIR</span>`; // the owner is in a round
  // The place in the whole market: by price, new listings last
  const mkOrder = () => [...(mk.funds || [])].sort((a, b) => !+a.rounds - !+b.rounds || b.price - a.price), mkSeat = f => mkOrder().findIndex(x => x.id === f.id) + 1;
  // One switch for every bell of the market
  const mkBell = () => s.phase !== 'free' ? '' : `<button type="button" class="mkbell" role="switch" aria-checked="${!s.hush}" data-act="mk-hush"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a6 6 0 0 0-6 6v4.200L4.300 16.500h15.400L18 13.200V9a6 6 0 0 0-6-6zM9.800 19.500a2.300 2.300 0 0 0 4.400 0"/>${s.hush ? '<path d="M4 3l16 18"/>' : ''}</svg><span><b>${L('Alarm when a fund opens', '基金开盘通知')}</b><small>${s.hush ? L('All off', '全部关闭') : L('Tap to turn all off', '按一下全部关闭')}</small></span><i aria-hidden="true"><u></u></i></button>`;
  // On air: everybody who trades at this moment, or rings the bell in a few seconds. The seconds run by themselves
  const airSoon = f => { const r = live.of(f.id); return !!r && r.phase === 'soon'; }, airNow = f => !!f.busy || airSoon(f), airLeft = f => { const r = live.of(f.id); return !r || r.phase === 'end' ? '' : r.phase === 'soon' ? L(`Opens in ${live.secs(r)} s`, `${live.secs(r)} 秒后开盘`) : L(`${live.secs(r)} s left`, `还有 ${live.secs(r)} 秒`); };
  setInterval(() => { if (sheet.open) for (const n of sheet.querySelectorAll('[data-left]')) { const f = mkFind(n.dataset.left), w = f ? airLeft(f) : ''; if (n.textContent !== w) n.textContent = w; } }, 500);
  function mkSheet() {
    mkOld(); const gate = mkGate(), buys = s.mk ? s.mk.buys : [], v = E.mkValue(s), won = v - E.mkIn(s), all = mk.funds || [], q = mk.find.trim().toLowerCase(), order = mkOrder(), list = order.filter(f => (!mk.rank || mk.rank === 'live' && airNow(f) || rkOf(f) === mk.rank || mk.rank === 'king' && rkOf(f) === 'legend') && (!q || (f.firm + ' ' + f.who).toLowerCase().includes(q))), f = all.find(x => x.id === mk.pick), sel = f || (roomy.matches ? list[0] : null), old = s.peer && (s.peer.buys.length || s.peer.own);
    const row = x => { const m = mkAirOf(x) ? mkAirOf(x) / x.price - 1 : mkLast(x), b = buys.find(b => b.shop === x.id); return `<button type="button" class="mkrow rk-${rkOf(x)}" data-act="${mk.rank === 'live' && !x.mine && !roomy.matches && s.phase === 'free' ? 'dt-open' : 'mk-pick'}" data-id="${x.id}" ${sel && sel.id === x.id ? 'aria-current="true"' : ''}><b class="seat num" aria-label="${L('Place', '名次')} ${order.indexOf(x) + 1}">${order.indexOf(x) + 1}</b>${Ranks.chip(rkOf(x), 58, x.rounds)}<span class="mkwho"><span class="mkname"><b>${esc(x.firm)}</b>${mkPinned(x.id) ? '<i class="mkstar" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 3a6 6 0 0 0-6 6v4.200L4.300 16.500h15.400L18 13.200V9a6 6 0 0 0-6-6zM9.800 19.500a2.300 2.300 0 0 0 4.400 0"/></svg></i>' : ''}</span><small>${RKN[rkOf(x)]} · ${manOf(x)}</small><small>${x.mine || b ? `<i class="tag${x.mine ? '' : ' got'}">${x.mine ? L('Yours', '你的') : L('Holding', '持有')}</i>` : ''}${x.busy ? onAir() : airSoon(x) ? '' : mkAgo(+x.ago)}${airNow(x) ? `<em class="airleft num" data-left="${x.id}">${airLeft(x)}</em>` : ''}</small></span>${mkSpark(x.hist)}<span class="r num"><b data-px="${x.id}"${mkAirOf(x) ? ' class="airpx"' : ''}>${mkPx(mkAirOf(x) || x.price)}</b><small data-pc="${x.id}" class="${cls(Math.round(m * 1000))}">${coPct(m)}</small></span></button>`; };
    const body = gate || (mk.state === 'soon' ? `<p>${L('The market opens very soon.', '股市即将开门。')}</p>` : !mk.funds ? `<p class="soft">${mk.state === 'down' ? L('No connection. It will try again.', '连不上线，稍后会再试。') : L('One moment', '稍等')}</p>` : !all.length ? `<div class="mkgate"><h3>${L('No fund yet. Be the first', '还没有基金，你来当第一个')}</h3><p>${L(`Every listed fund of a real player shows up here. Start yours at the exchange with ${usd(E.T.co.from)}.`, `真人玩家上市的基金都会出现在这里。身家到 ${usd(E.T.co.from)}，去交易所开一档。`)}</p></div>` : `<div class="mkgrid${f ? ' open' : ''}"><div class="mklist">${all.length > 7 ? `<input id="mk-find" type="search" placeholder="${L('Find a fund or a player', '找基金或玩家')}" value="${esc(mk.find)}" autocomplete="off">` : ''}<div class="rktabs" role="group">${['', 'live', 'king', 'blue', 'gold', 'silver', 'small', 'penny', 'new'].map(k => `<button type="button" data-act="mk-rank" data-k="${k}" aria-pressed="${mk.rank === k}"${k === 'live' ? ` class="airtab${all.some(airNow) ? ' lit' : ''}"` : ''}>${k === 'live' ? `<i aria-hidden="true"></i>${L('On air', '开盘中')} <b class="num">${all.filter(airNow).length}</b>` : k ? RKN[k] : L('All', '全部')}</button>`).join('')}</div>${list.length ? list.map(row).join('') + `<p class="soft mknote">${mk.rank === 'live' ? L('Tap a fund to trade it at the price of this second.', '点一只，立刻用当下价格买卖。') : L('Ranked by share price. Funds that never traded come last.', '排名按股价，还没开过市的排最后。')}</p>` : `<p class="soft mknone">${mk.rank === 'live' ? L('Nobody is trading right now. Leave the alarm on, and you hear when somebody opens.', '现在没有人开盘。开着通知，有人开盘就会提醒你。') : L('No fund at this level yet.', '这一级目前没有基金。')}</p>`}</div>${sel ? mkCard(sel) : ''}</div>`);
    return sitePage(`<div class="mkhead"><div><h2>${L('Fund market', '基金市场')}${realTag()}</h2><p class="soft">${L('Behind every fund is a real player, not the computer. When they trade, your money moves that second.', '每只基金背后都是一位真人玩家，不是电脑。他开盘，你的钱当下就动。')}</p><button type="button" class="rkask" data-act="rk-guide">${['small', 'silver', 'gold', 'blue', 'king', 'legend'].map(k => Ranks.chip(k, 44)).join('')}<b>${L('What do the badges mean?', '徽章是什么意思？')}</b></button></div>${gate ? '' : `<div class="mksum num"><span><small>${L('Cash', '现金')}</small><b>${usd(s.cash)}</b></span><span><small>${L('In shares', '股票')}</small><b>${usd(v)}</b></span><span><small>${L('Won or lost', '损益')}</small><b class="${cls(won)}">${signed(won)}</b></span></div>`}</div>${gate || mk.scr && !f ? '' : mkBell()}${gate ? '' : mkLine2()}${gate || !all.length ? '' : `<div class="scrtabs" role="group">${[['', L('All funds', '所有基金')], ['1', L('Screener', '筛选器')]].map(([v, w]) => `<button type="button" data-act="mk-scr" data-v="${v}" aria-pressed="${!!mk.scr === !!v}">${w}</button>`).join('')}</div>`}${!gate && all.length && mk.scr && !f ? screen.html() : body}${old ? `<button type="button" class="btn line2 cowide" data-act="open-peer">${L('Your money in the old friend market', '你在旧「朋友股市」的钱')}</button>` : ''}`, L('fund-market / funds', '基金市场 / 基金'));
  }
  async function mkAct(job) { if (mk.busy) return; mk.busy = true; if (mkOpen()) reopen(); try { await mkTurn(job); } finally { mk.busy = false; for (const k in mk.trades) mk.trades[k].at = 0; draw(); } }
  const mkNo = code => toast(code === 'down' ? L('No connection. It will try again.', '连不上线，稍后会再试。') : code === 'PT423' ? L('The CEO just started a session. Wait for the bell.', 'CEO 刚开盘，等收盘再买。') : L('That did not work. Your cash is back.', '没有成功，钱已经还给你。'));
  // Shares, options and day trades with real players
  const realNow = () => { const buys = s.mk ? s.mk.buys : [], o = s.opt ? s.opt.l : [], d = s.dt ? s.dt.l.filter(x => x.pay === undefined) : [], v = [E.mkValue(s), E.optValue(s), E.dtValue(s)], c = [E.mkIn(s), E.optIn(s), E.dtIn(s)]; return { buys, o, d, v, c, n: buys.length + o.length + d.length, sum: v[0] + v[1] + v[2], won: v[0] + v[1] + v[2] - c[0] - c[1] - c[2] }; };
  const realPop = () => { const r = realNow(), row = (w, v, c) => c || v ? `<div><span>${w}</span><b>${usd(v)}</b><small class="${cls(v - c)}">${signed(v - c)}</small></div>` : ''; return `<p class="who">${L('FUND MARKET', '基金市场')}</p><h2>${L('Close everything now?', '现在全部平仓？')}</h2><div class="realsum num">${row(L('Shares', '股票'), r.v[0], r.c[0])}${row(L('Options', '期权'), r.v[1], r.c[1])}${row(L('Day trades', '日内交易'), r.v[2], r.c[2])}</div>${r.o.length ? `<p class="soft">${L('Options sell for 2% less.', '期权卖出收 2%。')}</p>` : ''}<button type="button" class="btn sellall num" data-act="real-go">${L('Close all', '全部平仓')}<small>${L('about ', '大约收 ')}${usd(r.sum)}</small></button><button type="button" class="btn line2" data-act="close-pop">${L('Keep them', '留着')}</button>`; };
  async function realClose(from, won0 = 0) { // from, won0: what was closed just before, for one result at the end
    if (!mkReady() || !mk.funds) { mkSync(); return toast(L('One moment, still connecting.', '请稍候，正在连线。')); }
    const was = realNow(), start = s.cash, cash = from === undefined ? start : from; cashQuiet = true;
    try { await mkAct(async () => { const cut = mk.cut; for (const id of new Set(was.buys.filter(b => !b.wait).map(b => b.shop))) { mk.cut = 100; await mkSellNow(id); } mk.cut = cut; }); await opt.closeAll(); await dt.closeAll(); } finally { cashQuiet = false; }
    const left = realNow(), got = s.cash - cash, won = won0 + s.cash - start - (was.c[0] + was.c[1] + was.c[2] - left.c[0] - left.c[1] - left.c[2]); save(); draw();
    if (got) cashIn(won, cash, s.cash); if (left.n) toast(L('Some wait for the CEO: sold when he closes.', '有些在等 CEO 收盘，一收盘就帮你卖。')); else if (!got) toast(L('No connection. Try again later.', '连不上线，请稍后再试。'));
  }
  // Your own shares: any part, any day. A buyer on the phone may pay more
  const sellMine = () => { const c = s.co; if (!c || c.st !== 'live') return ''; const max = E.coCashMost(s), lock = E.fundLocked(s), left = c.come.filter(x => x.st < 2), top = left.length ? Math.max(...left.map(x => x.bid)) : null;
    return `<h3>${L('Take your own money out', '拿回自己的钱')}</h3><p class="soft cowhy num">${L(`You have ${usd(E.coValue(s))} of your own in the pool.`, `你自己在资金池有 ${usd(E.coValue(s))}。`)}${lock ? L(` New money is locked for ${lock} more ${lock === 1 ? 'day' : 'days'}.`, `新加的钱还锁 ${lock} 天。`) : ''}</p><div class="votes num"><b>${L(`You can still take out ${usd(max)}`, `最多还可以拿走 ${usd(max)}`)}</b><small>${L(`At least ${usd(Math.ceil(c.v * E.T.co.hold / 100))} of your own must stay in the pool. Sell the whole company, and you get all of it.`, `自己至少要留 ${usd(Math.ceil(c.v * E.T.co.hold / 100))} 在资金池。整家卖掉，就全部拿回。`)}</small></div>${max >= 100 ? `<div class="falls">${cashBar('co-cash', max, 100)}</div>` : ''}${top === null ? '' : `<button type="button" class="btn line2 cowide" data-act="co-buyers">${L('See today\'s buyers', '看今天买家出价')}<small class="num">${L(`Best offer: ${Math.abs(top)}% ${top < 0 ? 'under' : 'over'} the price`, `最高出价：比市价${top < 0 ? '低' : '高'} ${Math.abs(top)}%`)}</small></button>`}`; };
  /* The funds of other players you are in. One: it stands there itself. More: one line that opens, each on its own, and the way out of all of them at the bottom. */
  let realOpen = false;
  const realList = () => { const r = realNow(), l = []; for (const b of r.buys) { const x = l.find(x => x.k === 'mk' && x.id === b.shop), v = E.mkNow(b); if (x) { x.v += v; x.c += b.cost; x.wait = x.wait || !!b.wait; } else l.push({ id: b.shop, k: 'mk', firm: b.firm, kind: L('Shares', '股票'), v, c: b.cost, wait: !!b.wait }); }
    const now = o => o.now === undefined ? o.cost : o.now; for (const o of r.o) l.push({ id: o.id, k: 'opt', firm: o.firm, kind: o.put ? L('Put', '买跌期权') : L('Call', '买涨期权'), v: now(o), c: o.cost }); for (const o of r.d) { const x = l.find(x => x.k === 'dt' && x.id === o.shop); if (x) { x.v += now(o); x.c += o.cost; } else l.push({ id: o.shop, k: 'dt', firm: o.firm, kind: L('Day trade', '日内交易'), v: now(o), c: o.cost }); } return l.sort((a, b) => b.v - a.v); };
  const realLine = (x, more = '') => `<button type="button" class="own" data-act="hold-open" data-k="${x.k}" data-id="${x.id}"><span><b>${esc(x.firm)}</b><small class="soft">${more}${x.kind}${more && !x.wait ? '' : ' · ' + (x.wait ? L('waits for the CEO to close', '等 CEO 收盘') : L('Put in ', '放了 ') + usd(x.c))}</small></span><span class="r"><b>${usd(x.v)}</b><small class="${cls(x.v - x.c)}">${signed(x.v - x.c)}<em> ${pct(x.c || 1, x.v)}</em></small></span></button>`;
  const mkRow = () => { const l = realList(); if (!l.length) return ''; if (l.length === 1) return `<div class="realbox">${realLine(l[0], L('Fund market', '基金市场') + ' · ')}</div>`; const v = l.reduce((n, x) => n + x.v, 0), won = v - l.reduce((n, x) => n + x.c, 0);
    return `<div class="realbox${realOpen ? ' open' : ''}"><button type="button" class="own" data-act="real-fold" aria-expanded="${realOpen}"><span><b>${L('Fund market', '基金市场')}</b><small class="soft">${MAN}${L(`Real players, ${l.length} positions`, `真人玩家・${l.length} 个仓位`)}</small></span><span class="r"><b>${usd(v)}</b><small class="${cls(won)}">${signed(won)}</small></span><i class="rfold" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg></i></button>${realOpen ? `<div class="realin">${l.map(x => realLine(x)).join('')}<button type="button" class="realall" data-act="real-close">${L('Close all of the fund market', '基金市场全部平仓')}</button></div>` : ''}</div>`; };
  /* Who bought your shares: only you see it. The buyer reads before he buys that the owner can see his name. See account/holders.sql */
  let holds = { list: null, state: '', seen: 0 }; const HOLDSEEN = 'system-game-holders';
  const holdWhen = t => { const d = new Date(t), two = n => String(n).padStart(2, '0'), today = new Date().toDateString() === d.toDateString(); return (today ? L('Today ', '今天 ') : `${d.getDate()}/${d.getMonth() + 1} `) + `${two(d.getHours())}:${two(d.getMinutes())}`; };
  async function holdLoad() {
    if (!mkReady() || !s.mk || !s.mk.id) { holds.state = 'down'; return; } try { holds.list = await cloud.market('holders', { p_fund: s.mk.id }); holds.state = 'ok'; if (E.coLive(s)) { s.co.held = Math.max(0, Math.round(holds.list.reduce((n, x) => n + (x.pay === null && (!x.k || x.k === 's') ? +x.now : 0), 0))); save(); } } catch (e) { holds.state = e.status === 404 ? 'soon' : 'down'; }
    try { holds.seen = +localStorage.getItem(HOLDSEEN) || 0; if (holds.list && holds.list.length) localStorage.setItem(HOLDSEEN, String(Math.max(...holds.list.map(x => +new Date(x.at))))); } catch (e) { /* no marks */ }
    if (sheet.open && openSheet && openSheet.of === holdSheet) reopen();
  }
  function holdSheet() {
    const l = holds.list, top = head(L('Your money pool', '你的资金池'), s.co ? `${esc(s.co.name)} · ${mkPx(Math.round(E.fundPx(s.co) * 100))}` : ''), back = `<button type="button" class="tophone" data-act="open-desk">‹ ${L('Your desk', '你的办公桌')}</button>`;
    if (!l) return back + top + `<p class="soft">${holds.state === 'soon' ? L('This page opens very soon.', '这一页即将开放。') : holds.state === 'down' ? L('No connection. Try again later.', '连不上线，稍后再试。') : L('One moment', '稍等')}</p>`;
    const KW = x => x.k === 'd' ? L('Day trade', '日内交易') : x.k === 'o' ? (x.put ? L('Put', '买跌期权') : L('Call', '买涨期权')) : '', open = l.filter(x => x.pay === null), share = open.filter(x => !x.k || x.k === 's'), sum = a => a.reduce((n, x) => n + +x.now, 0), all = {}, name = x => x.who ? esc(x.who) : x.k && x.k !== 's' ? L('A player', '有玩家') : L('Early shareholder', '早期股东'); for (const x of share) all[x.person] = (all[x.person] || 0) + +x.now;
    const big = Object.entries(all).sort((a, b) => b[1] - a[1])[0], held = sum(share), npcs = s.co ? About.npcCount(E.coValue(s), held, s.co.v) : 0, day = l.filter(x => Date.now() - new Date(x.at) < 864e5), total = sum(open);
    return back + top + bossTiles([bossTile(L('Shareholders', '股东'), int(1 + Object.keys(all).length + npcs), L(`You, ${Object.keys(all).length} ${Object.keys(all).length === 1 ? 'player' : 'players'}, ${npcs} NPC`, `你、玩家 ${Object.keys(all).length} 位、NPC ${npcs} 位`)), bossTile(L('Managed for others', '帮人管理'), usd(s.co ? E.coCap(s.co) - E.coValue(s) : held), L('Players and NPCs, shares only', '玩家和 NPC，只算股票')), mk.noFee ? '' : bossTile(L('Your bonus', '分红收入'), usd(s.co && s.co.fees || 0), s.co && s.co.fl && s.co.fl.length ? L(`Last: ${usd(s.co.fl[s.co.fl.length - 1][1])}`, `最近一次 ${usd(s.co.fl[s.co.fl.length - 1][1])}`) : L('After your next good session', '下次开盘赚钱就有'), 'up'), bossTile(L('Bought in 24 hours', '24 小时内买进'), usd(day.reduce((n, x) => n + +x.cost, 0)), L(`${day.length} ${day.length === 1 ? 'order' : 'orders'}`, `${day.length} 笔`))])
      + (s.co && s.co.st === 'live' ? About.ring(E.coValue(s), Object.entries(all).sort((a, b) => b[1] - a[1]).map(([p, v]) => { const x = share.find(x => +x.person === +p && x.who) || share.find(x => +x.person === +p); return [name(x), v]; }), s.co.v, usd, L('Shares only, no options or day trades.', '只算股票，不含期权和日内交易。'), s.mk && s.mk.id || '', s.co.n || 0, s.me ? esc(s.me.name) : '') : '')
      + (l.length ? `<div class="holds">${l.map(x => { const sold = x.pay !== null, v = +(sold ? x.pay : x.now), won = v - +x.cost, fresh = +new Date(x.at) > (holds.seen || Date.now() - 864e5); return `<article class="${sold ? 'sold' : ''}"><i class="holdface" style="--h:${x.person * 67 % 360}" aria-hidden="true">${x.who ? esc([...x.who][0]).toUpperCase() : '?'}</i><div><b>${name(x)}${KW(x) ? `<em class="holdkind k-${x.k}${x.put ? ' put' : ''}">${KW(x)}</em>` : ''}${big && +big[0] === +x.person && !sold && !KW(x) ? `<em class="holdbig">${L('Biggest', '最大股东')}</em>` : ''}${fresh ? `<em class="holdnew">${L('New', '新')}</em>` : ''}</b><span class="num">${L('Bought ', '买进 ')}<b>${usd(+x.cost)}</b>${x.k === 'o' ? L(`, strike ${mkPx(+x.strike)}${sold ? '' : `, ${x.left} ${+x.left === 1 ? 'session' : 'sessions'} left`}`, `，行权价 ${mkPx(+x.strike)}${sold ? '' : `，还有 ${x.left} 个时段`}`) : x.entry ? L(` at ${mkPx(+x.entry)}`, `，股价 ${mkPx(+x.entry)}`) : ''}</span><small class="num">${holdWhen(x.at)}${sold ? L(`, sold${x.done ? ' ' + holdWhen(x.done) : ''}`, `，已卖出${x.done ? ' ' + holdWhen(x.done) : ''}`) : x.asked ? L(', wants to sell', '，等待卖出') : ''}</small></div><div class="r num"><b>${usd(v)}</b><small class="${cls(won)}">${signed(won)}</small></div></article>`; }).join('')}</div><p class="soft">${L('Real time on your device. Only you can see this page.', '时间是你设备上的真实时间。这一页只有你看得到。')}</p>` : `<p class="fundempty">${L('Nobody yet. Good sessions bring shareholders.', '还没有人买。多开几次好盘，自然会有人来。')}</p>`);
  }
  const sign = id => { cloud.market('sign', { p_id: id, p_who: s.me ? s.me.name : '' }).catch(() => {}); };
  const lent = { sign, boss: f => bossLine(f), cashIn: (won, pay) => cashIn(won, s.cash - pay, s.cash), live: id => { const r = live.of(id); return r && { ...r, n: live.secs(r), svg: r.phase === 'soon' ? '' : live.wave(r, 340, 84) }; }, sit: id => live.sit(id), E, tr: x => tr(x), usd: x => usd(x), esc: x => esc(x), toast: x => toast(x), save: () => save(), refused, onAir, openWith: f => openWith(f), reopen: () => reopen(), s: () => s, funds: () => mk.funds || [], air: mkAirOf, cloud: () => cloud, ready: mkReady, play: k => Sound.play(k), root: () => sheet, isOpen: fn => sheet.open && !!openSheet && openSheet.of === fn, chip: f => Ranks.chip(rkOf(f), 56, f.rounds), show: html => show({ html }), after: () => { draw(); mkSync(); }, back: id => { openWith(mkSheet); mk.pick = id; reopen(); } };
  const opt = OptPage(lent), dt = DayPage(lent), screen = Screener({ ...lent, chip: f => Ranks.chip(rkOf(f), 46, f.rounds), about: id => { const a = (mk.about || {})[id]; return a && a.k; }, rank: rkOf, rankName: k => RKN[k], px: c => mkPx(c), man: f => manOf(f), wide: () => roomy.matches, kinds: () => C.firms.map(f => [f.id, tr(f.name)]) });
  const mkPinned = id => s.phase === 'free' && !s.hush && !(s.mute || []).includes(id) && !(s.mk && s.mk.id === id), mkHolds = id => !!s.mk && s.mk.buys.some(b => b.shop === id) || !!s.opt && s.opt.l.some(o => o.shop === id) || !!s.dt && s.dt.l.some(o => o.shop === id), mkFind = id => (mk.funds || []).find(f => f.id === id);
  // The live line, see js/live.js
  const live = Live({ glow: on => { const x = on || !!mk.funds && Date.now() - mk.at < 90000 && mk.funds.some(f => f.busy && !f.mine && (mkPinned(f.id) || mkHolds(f.id))), b = $('debt'); b.classList.toggle('onglow', x && b.dataset.act === 'mk-phone'); }, esc: x => esc(x), on: () => mkOn && mkReady(), uid: () => account.user ? account.user.id : '', name: () => s.me ? s.me.name : '?', pass: () => cloud.pass(), market: (f, b) => cloud.market(f, b), pinned: id => mkPinned(id) || mkHolds(id), watching: () => opt.watching() || dt.watching(), play: k => { if (!here.quiet()) Sound.play(k); }, here: (ev, d) => here.hear(ev, d), deal: d => { if (!s.mk || d.fund !== s.mk.id) return; if (Fund.busy) return Fund.deal(d); const w = { dt: L('bought intraday', '日内买入'), dts: L('sold intraday', '日内卖出'), call: L('bought a call', '买涨期权'), put: L('bought a put', '买跌期权'), buy: L('bought your shares', '买入你的股票') }[d.k]; if (w && d.k !== 'dts') { toast(`${esc(String(d.who || L('A player', '有玩家')))} ${w} ${usd(+d.c)}`); Sound.play('ok'); } if (sheet.open && openSheet && openSheet.of === holdSheet) holdLoad(); }, mail: function mail() { if (chat.busy) setTimeout(mail, 600); else chatLoad(true); }, chip: id => { const f = mkFind(id); return Ranks.chip(f ? rkOf(f) : 'new', 46, f ? f.rounds : 5); },
    host: () => Fund.busy || pop.open || document.querySelector('#fund[open]') ? null : sheet.open ? sheet : document.body, changed: () => { if (mkOpen() || firmsUp()) mkSync(); },
    start: id => { const f = mkFind(id); if (f) f.busy = true; firmTick(); if (dt.watching() === id) { dt.load(); live.sit(id); } else if (opt.watching() === id) { opt.load(); live.sit(id); } else if (mkOpen()) mkSync(); }, price: (id, p) => { const f = mkFind(id); if (!f) return; f.busy = true; mk.air[id] = p; airShow(f); firmTick(); if (dt.watching() === id) dt.tick(); }, end: id => { const f = mkFind(id); if (f) f.busy = false; delete mk.air[id]; if (!Fund.busy) mkSync(); if (opt.watching() === id) opt.load(); if (dt.watching() === id) dt.load(); },
    enter: async id => { if (!mkFind(id)) await mkSync(); if (mkFind(id)) dt.pick(id); } });
  const mkActs = { ...screen.acts, 'bonus-how': () => show({ html: bonusPop() }), 'mk-scr': d => { mk.scr = !!d.v; mk.pick = ''; reopen(); sheet.scrollTop = 0; if (mk.scr) scrLoad(); }, 'scr-go': d => mkActs['mk-pick'](d), 'real-fold': () => { realOpen = !realOpen; drawHold(); const n = $('hold').querySelector('[data-act="real-fold"]'); if (n) n.focus({ preventScroll: true }); }, 'real-close': () => show({ html: realPop() }), 'real-go': () => { pop.close(); realClose(); }, 'mk-hush': () => { s.hush = !s.hush; save(); reopen(); }, 'mk-pin': d => { const was = mkPinned(d.id), l = s.mute || (s.mute = []), i = l.indexOf(d.id); if (was) l.push(d.id); else { if (i >= 0) l.splice(i, 1); if (s.hush) { s.hush = false; for (const f of mk.funds || []) if (!f.mine && f.id !== d.id && !l.includes(f.id)) l.push(f.id); } } save(); reopen(); toast(!was ? L('You will hear when a session opens.', '他开盘时会通知你。') : L('No more notices.', '不再通知你。')); }, 'fund-pub': () => { s.pub = s.pub === false; save(); reopen(); },
    'open-holds': () => { holds.list = null; holds.state = ''; openWith(holdSheet); holdLoad(); }, 'open-desk': () => openWith(deskSheet),
    'rk-guide': () => show({ html: rkGuide() }), 'mk-rank': d => { mk.rank = d.k; mk.pick = ''; reopen(); },
    'open-mk': () => { mk.pick = ''; if (view === 'home' && !onPhone) return toPc(() => { openWith(mkSheet); mkSync(); }); openWith(mkSheet); mkSync(); }, 'mk-phone': () => { mk.pick = ''; openWith(mkSheet); mkSync(); }, 'mk-see': () => { pop.close(); mk.pick = ''; openWith(mkSheet); mkSync(); },
    'mk-pick': d => { mk.pick = d.id; reopen(); sheet.scrollTop = 0; if (d.id) { mkPast(d.id); mkBarsGet(d.id); mkDayGet(d.id); mkTradesGet(d.id); mkAboutGet(d.id); } }, 'mk-tab': d => { mk.tab = d.v; reopen(); if (d.v) { mkAboutGet(sheet.querySelector('.mkone') ? sheet.querySelector('.mkone').dataset.id : ''); const n = sheet.querySelector('.abtabs'); if (n && n.getBoundingClientRect().top < 0) n.scrollIntoView(); } }, 'mk-flow': d => { mk.flow = +d.v; reopen(); }, 'mk-part': d => { mk.part = +d.v; reopen(); },
    'mk-undo': d => mkAct(async () => { const b = E.mkBet(s, d.id); if (!b || !b.wait) return; try { const r = await cloud.market('undo', { p_id: b.id }), x = E.mkBet(s, b.id); if (r.pay === null) toast(L('It was bought just now. Too late to cancel.', '刚刚成交了，无法取消。')); else if (x) { x.ok = false; E.mkDone(s, x.id, +r.pay); save(); toast(L('Cancelled. Your cash is back.', '已取消，钱退还给你了。')); } } catch (e) { mkNo('down'); } mkSync(); }),
    'mk-again': () => { mk.state = ''; reopen(); if (sync) sync.push(); mkSync(); },
    'mk-look': d => { try { localStorage.setItem(MARKS, d.k); } catch (e) { /* this time only */ } reopen(); },
    'mk-tf': d => { mk.tf = d.v; reopen(); mkBarsGet(mk.pick); mkDayGet(mk.pick); },
    'mk-buy': d => mkAct(async () => { const x = (mk.funds || []).find(x => x.id === d.id); if (!x) return; if (!mkReady()) return toast(L('One moment. Your save is still being compared, trading opens right after.', '稍等，还没核对好你的存档，暂时不能买卖。')); const pays = mkPay(); if (pays >= 10000 && !await mkSigned(x, pays, () => { mk.sum = pays; mkActs['mk-buy'](d); })) return; const r = E.mkBuy(s, crypto.randomUUID(), x, mkPay()); if (!r.ok) return toast(tr(r.msg)); delete mk.sum; save(); const no = await mkPush(s.mk.buys[s.mk.buys.length - 1]); const own = E.mkBet(s, s.mk.buys.length ? s.mk.buys[s.mk.buys.length - 1].id : ''); if (!no && own && own.wait) { Sound.play('ok'); toast(L(`In the queue: ${usd(r.cost)} of ${esc(x.firm)} when the candle closes`, `已帮你排队：${esc(x.firm)}收盘就买入 ${usd(r.cost)}`)); } else if (no) mkNo(no); else { Sound.play('coin'); toast(L(`You own a part of ${esc(x.firm)}: ${usd(r.cost)}`, `你成为${esc(x.firm)}的股东：${usd(r.cost)}`)); } mkSync(); }),
    'mk-sell': d => mkAct(() => mkSellNow(d.id)), 'mk-cut': d => setCut(+d.v), 'mk-cut-step': d => setCut(mk.cut + +d.n) };
  sheet.addEventListener('input', e => { if (e.target.id !== 'mk-find') return; mk.find = e.target.value; const at = e.target.selectionStart; reopen(); const n = $('mk-find'); if (n) { n.focus(); n.setSelectionRange(at, at); } });
  if (mkOn) setInterval(() => { if (document.visibilityState === 'visible' && !Fund.busy && (mkOpen() || firmsUp())) mkAir(); }, 5000);
  if (mkOn) { let n = 0, firmN = 0; setInterval(() => { if (document.visibilityState !== 'visible' || Fund.busy) return; if (mkOpen() || sheet.querySelector('.optpage') || firmsUp() && ++firmN % 2 || s.dt && s.dt.l.length || ++n % 4 === 0 && (E.coLive(s) || s.mk && s.mk.buys.length || s.opt && s.opt.l.length || s.dt && s.dt.l.length)) mkSync(); }, 15000); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && s && s.mk && Date.now() - (s.mk.at || 0) > 6e5) mkSync(false, true); }); }
  const soldOut = (r, name) => { if (sheet.open) sheet.close(); const c = r.end, all = c.took - c.put; show({ html: `<p class="who">${L('SOLD', '全部卖掉')}</p><h2>${L(`${esc(name)} is not yours any more`, `${esc(name)}已经不是你的`)}</h2><p class="num big ${cls(all)}">${signed(all)}</p><p class="num">${L(`You put in ${usd(c.put)} and got back ${usd(c.took)}.`, `你投入了 ${usd(c.put)}，拿回 ${usd(c.took)}。`)}</p><button class="btn" data-act="close-pop">${L('Nice', '好')}</button>` }); };
  const coName = () => { coDid.name0 = s.co ? s.co.name : ''; };
  const coDid = (r, good) => { if (!r.ok) return toast(tr(r.msg)); const name = coDid.name0; save(); draw(); if (r.end) soldOut(r, name); else if (good) toast(good); };

  // Chapter 2 opens with this card, once.
  function clockCard() { // once, for runs already in chapter 2 when the day was split
    if (s.phase !== 'free' || s.did.clock) return;
    s.did.clock = true; save();
    show({ html: `<p class="who">${L('NEW', '新东西')}</p><h2>${L('A day has two halves now.', '一天现在分成两半。')}</h2>
      <p>${L('Daytime: trade Hong Kong stocks at the bank, or take a shift at the cafe.', '白天：去银行操作港股，或去茶餐厅上班。')}</p>
      <p>${L('Evening: the bank closes, the other shops stay open. Trade your own money at home.', '晚上：银行关门，其他店照常营业。回家用自己的钱买卖。')}</p>
      <button class="btn" data-act="close-pop">${L('Got it', '知道了')}</button>` });
  }
  function chapterTwo() {
    if (s.phase !== 'free') return;
    if (s.did.ch2) return clockCard();
    s.did.ch2 = s.did.clock = true; if (!s.job && !s.home) { s.did.ph = 0; if (!s.did.coach) s.did.coach = 9; } save(); coach.start(); // an old save that never saw this card needs no lesson
    show({ html: `<p class="who">${L('CHAPTER 2', '第二章')}</p><h2>${L('Your room was done up', '债还清了！')}</h2><p>${L('Nobody bangs on the door for money now, so your landlady Mrs Fong did up your room.', '没有人再来敲门讨债，房东方太太帮你把房间重新装修了。')}</p>
      <div class="rooms2"><figure><img src="icons/room-before.webp" width="640" height="498" alt=""><figcaption>${L('Before', '之前')}</figcaption></figure><svg viewBox="0 0 40 24" aria-hidden="true"><path d="M3 12h31M24 3l10 9-10 9" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg><figure class="now"><img src="icons/room-after.webp" width="640" height="498" alt=""><figcaption>${L('Now', '现在')}</figcaption></figure></div>
      <ul class="next2"><li class="ph2"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 2h10v20H7z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M10.500 18.500h3" stroke="currentColor" stroke-width="2"/></svg><span><b>${L('New: your own phone', '新东西：你有手机了')}</b><small>${L('Order food, look at homes, call people. It is at the bottom of the screen.', '叫外卖、看房、打电话，在画面最下面。')}</small></span></li><li><b>${L('The bank is hiring now', '银行现在愿意请你')}</b></li><li><b>${L('Next: buy your own flat', '下一步：买一间自己的房子')}</b><span class="num">${usd(C.homes[0].price * 100)}</span></li></ul>
      ${E.night(s) || E.poorTrial(s) ? '' : `<button class="btn" data-act="to-bank">${L('Take me to the bank', '带我去银行')}</button>`}<button class="btn${E.night(s) || E.poorTrial(s) ? '' : ' line2'}" data-act="close-pop">${L('Have a look', '进去看看')}</button>` });
  }

  // Chapters 3 to 7: one bank rank each. The card shows once, when nothing else is open.
  function chapterCard() {
    const n = E.chapter(s), seen = s.did.chap || 2;
    if (s.phase !== 'free' || pop.open || n < 3 || n <= seen) return;
    s.did.chap = n; save(); if (n > 7) return bossCard(n);
    const k = E.CHAPRANK[n], top = E.T.fieldTop[k - 1];
    show({ html: `<p class="who">${L('CHAPTER ' + n, '第' + NUM[n] + '章')}</p><h2>${tr(C.desk.ranks[k])}</h2>
      <p><b>${L(`Goal: become ${tr(C.desk.ranks[k])}.`, `目标：在银行升到${tr(C.desk.ranks[k])}。`)}</b></p>
      <p class="num">${L(`End one bank day in the top ${top} of 100, with a profit. Then the bank gives you ${usd(E.deskFlat(s, k))} to trade.`, `在银行单日收盘排进前 ${top} 名，又有赚钱，就升职。之后银行给 ${usd(E.deskFlat(s, k))} 让你操盘。`)}</p>
      <p class="num">${L(`Pay: ${usd(E.deskBase(s, k))} a shift.`, `工资：每班 ${usd(E.deskBase(s, k))}。`)}</p>
      ${k === 2 ? `<p>${L('It also opens the chairman\'s office.', '还能进主席办公室。')}</p>` : k === E.T.insideRank ? `<p>${L('People also start telling you things.', '还开始有人给你内幕消息。')}</p>` : k >= E.T.homeRank ? `<p>${L('You may also work from home.', '还可以在家上班。')}</p>` : ''}
      <button class="btn" data-act="close-pop">${L('Start Chapter ' + n, '开始第' + NUM[n] + '章')}</button>` });
  }
  const NUM = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
  // Chapter 8: your own company. After that there is no chapter: your place among everybody on the rich list
  function bossCard(n) {
    if (n === 9) return show({ html: `<p class="who">${L('ALL CHAPTERS DONE', '全部章节完成')}</p><h2>${L('Your share price is your rank', '比股价，升等级')}</h2><div class="steps8 five">${['small', 'silver', 'gold', 'blue', 'king'].map(k => `<span>${Ranks.chip(k, 64)}<b>${RKN[k]}</b><small class="num">${rkUsd(Ranks.FROM[k])}</small></span>`).join('')}</div><p>${L('No more chapters. From now on the share price of your company decides your rank.', '从现在开始比股价。你公司的股价涨过线，就升级。')}</p><button class="btn" data-act="close-pop">${L('Start', '开始')}</button>` });
    show({ html: `<p class="who">${L('CHAPTER ' + n, '第' + NUM[n] + '章')}</p><h2>${L('Work for yourself', '自己当 CEO')}</h2><p><b class="num">${L('Goal: start a company, be its CEO, and list it on the exchange.', '目标：开公司当 CEO，再让它上市。')}</b></p><p class="num">${L(`Go to the exchange. You need to be worth ${usd(E.T.co.from)}. Choose a fund, let Vivian list it, then trade it yourself in your own office.`, `去交易所。身家要有 ${usd(E.T.co.from)}。选一档基金，让 Vivian 帮你上市，然后在自己的办公室开盘。`)}</p><p class="soft">${L('New missions are open too.', '还有新任务开放了。')}</p><button class="btn" data-act="close-pop">${L('Start Chapter ' + n, '开始第' + NUM[n] + '章')}</button>` });
  }
  // After the last chapter: the badge of your own share, and how far it is to the next one
  function rankBar() {
    const c = s.co, live = c && c.st === 'live', price = live ? Math.round(E.fundPx(c) * 100) : 0, n = live ? c.n || 0 : 0, k = live ? rkMine(c) : 'new', h = live ? [1e4, ...(c.h || []).map(x => x[3])].slice(-6) : [], pace = h.length > 1 ? (h[h.length - 1] - h[0]) / (h.length - 1) : 0;
    const goal = (Ranks.road(k, price) || {}).hi, left = goal && pace > 0 ? Math.ceil((goal - price) / pace) : 0; // sessions at the pace of the last five
    return `<button type="button" class="rankbar num rk-${k}" data-act="${live ? 'rk-guide' : 'co-desk'}">${Ranks.chip(k, 62, n)}<span class="rbody"><span class="rhead"><b>${live ? RKN[k] + (rkPlace() ? `<small class="rkno">${L(`No. ${rkPlace()}`, `第 ${rkPlace()} 名`)}</small>` : '') : c ? L('Waiting to be listed', '等待上市') : L('Start a new company and list it', '开一家新公司，再让它上市')}</b>${live ? `<span>${L('Share price', '公司股价')} <strong>${mkPx(price)}</strong></span>` : ''}</span>${live ? rkRoad(k, price, n, left && left < 100 ? L(`About ${left} ${left === 1 ? 'session' : 'sessions'}`, `按最近成绩约 ${left} 个时段`) : '').replace(/<(\/?)(?:div|p|i|u)\b/g, '<$1span').replace('<span style', '<span class="fill" style') : ''}</span></button>`;
  }
  // The portfolio opens at E.T.fundAt. A feature, not a chapter.
  function fundCard() {
    if (pop.open || s.did.fundseen || !E.fundOpen(s)) return;
    s.did.fund = s.did.fundseen = true; save(); drawHold();
    show({ html: `<p class="who">${L('UNLOCKED', '解锁了')}</p><h2>${L('Your own portfolio', '投资组合')}</h2><p>${L(`You are worth ${usd(E.T.fundAt)}. Put money into a mix of ETFs, and it pays you cash every night.`, `你身家超过 ${usd(E.T.fundAt)}。把钱放进一篮子 ETF，每晚自动发现金给你。`)}</p><p>${L('Pick a ready mix, or build your own. It is on your computer and at the bank.', '可以选现成方案，或自己搭配。在你的电脑或银行都找得到。')}</p>${view === 'map' ? `<button class="btn" data-act="close-pop">${L('Got it', '知道了')}</button>` : `<button class="btn" data-act="open-fund">${L('Have a look', '去看看')}</button><button class="btn line2" data-act="close-pop">${L('Later', '晚点再说')}</button>`}` });
  }
  const news = () => { chapterCard(); fundCard(); };

  /* ---------- main screen ---------- */
  function spark(h) {
    h = h.slice(-20);
    if (h.length < 2) return '<span></span>';
    const lo = Math.min(...h), hi = Math.max(...h), w = hi - lo || 1;
    const pts = h.map((v, i) => (2 + i * 60 / (h.length - 1)).toFixed(1) + ',' + (25 - (v - lo) / w * 22).toFixed(1)).join(' ');
    return `<svg class="spark ${cls(h[h.length - 1] - h[0])}" viewBox="0 0 64 28" aria-hidden="true"><polyline points="${pts}"/></svg>`;
  }

  function holding(t) {
    const p = s.pos[t];
    if (!p) return '';
    const gain = E.posValue(s, t) - p.cost;
    return `<span class="num">${p.qty < 0 ? L('Short ', '做空 ') : ''}${shares(Math.abs(p.qty))} <span class="${cls(gain)}">${signed(gain)}</span></span>`;
  }

  /* What you own now. Realised = already sold and in your cash. Unrealised = only on paper. */
  const inPos = () => (s.idx ? E.idxValue(s) : 0) + E.TICKERS.reduce((n, x) => n + E.posValue(s, x), 0); // everything you hold, at today's prices: the same ones Close all sells
  const paperGain = () => (s.idx ? E.idxValue(s) - s.idx.stake : 0) + E.TICKERS.reduce((n, t) => n + (s.pos[t] ? E.posValue(s, t) - s.pos[t].cost : 0), 0);
  // The way out of the index, or why it is shut. On the index page.
  function idxOut() {
    const why = E.canTrade(s), v = E.idxValue(s);
    if (E.shut(s)) return `<p class="warn">${L('You can close it once the market opens in the evening.', '晚上开市才能平仓。')}</p><button type="button" class="btn line2" style="width:100%" data-act="to-evening">${L('Wait until evening', '等到晚上')}</button>`;
    return `${why ? `<p class="warn">${tr(why)}</p>` + answerBtn() : ''}<button type="button" class="btn" style="width:100%" data-act="idx-close" ${why || !E.playing(s) ? 'disabled' : ''}>${L('Close the index bet', '平仓：大盘指数')}<small class="num">${L('Cash back ', '收回 ')}${usd(v)}</small></button>`;
  }
  // Your own shares are traded on your own computer, and that one needs power. Anywhere else you can only look.
  const atPc = () => { if (view === 'pc' && s.power.on || sheet.open && sheet.querySelector('.amain')) return true; /* .amain = the bank's own system */ toast(L('Go home and use your computer to trade.', '要回家用电脑才能买卖。')); return false; };
  // At home the computer is a few steps away: walk there, then open it
  const toPc = then => view !== 'home' ? atPc() && then() : Room.walk('pc', () => { if (!s.power.on) return acts['open-power'](); go('pc'); drawRoom(); then(); });
  function drawHold() {
    const own = E.TICKERS.filter(t => s.pos[t]), any = own.length || s.idx, paper = paperGain(), real = s.stats.trading - paper;
    const rows = own.map(t => {
      const p = s.pos[t], q = Math.abs(p.qty), gain = E.posValue(s, t) - p.cost;
      return `<button type="button" class="own" data-act="hold-open" data-k="t" data-id="${t}"><span class="cofull"><b>${t}</b> <b class="coname">${tr(C.stocks[t].name)}</b><small class="soft">${p.qty < 0 ? L('short ', '做空 ') : ''}${usd(q * s.price[t])}${L(', ', '，')}${shares(q)}${L(', average ', '，均价 ')}${price(avgOf(p))}${p.loan ? L(', borrowed ', '，借了 ') + usd(p.loan) : ''}</small></span>
        <span class="r ${cls(gain)}"><b>${signed(gain)}</b><small>${pct(p.cost, p.cost + gain)}</small></span></button>`;
    }).join('') + (s.idx ? `<button type="button" class="own" data-act="hold-open" data-k="idx"><span><b>${L('Market index', '大盘指数')}</b> ${idxWord(s.idx)}<small class="soft">${L('Put in ', '投入 ')}${usd(s.idx.stake)}</small></span><span class="r ${cls(E.idxValue(s) - s.idx.stake)}"><b>${signed(E.idxValue(s) - s.idx.stake)}</b><small>${pct(s.idx.stake, E.idxValue(s))}</small></span></button>` : '');
    $('hold').classList.toggle('none', !any && !s.fund && !peerRow() && !mkRow()); // in the room it only shows when there is something in it
    $('hold').innerHTML = `<div class="holdtop"><h2>${L('Your holdings', '你的持股')}</h2>${hold.any() ? `<button type="button" data-act="hold-all">${L('Close all', '全部平仓')}</button>` : ''}</div><div class="list num">${rows || (mkRow() || peerRow() || s.fund ? '' : `<p class="soft">${L('You own no stock now.', '你现在没有持股。')}</p>`)}${any ? `<p class="soft homeonly"><span class="away">${L('To trade, use your computer at home.', '想买卖，回家用电脑。')}</span><span class="here">${L('Tap a stock to trade it on your computer.', '按一只股票，就去电脑买卖。')}</span></p>` : ''}${mkRow() + peerRow()}${fundRow()}
      <div class="sum"><span>${L('Unrealised P&amp;L', '未实现盈亏')}<b class="${cls(paper)}">${signed(paper)}</b></span><span>${L('Realised P&amp;L', '已实现盈亏')}<b class="${cls(real)}">${signed(real)}</b></span></div></div>`;
  }

  /* The moment you sell: the profit counts up and the cash runs to its new number. Never blocks a tap. */
  let cashQuiet = false; // several sales behind one button: one result at the end
  function cashIn(profit, from, to) {
    if (cashQuiet) return;
    if (profit) Sound.play(profit > 0 ? 'good' : 'bad');
    document.querySelectorAll('.cashin').forEach(x => x.remove());
    const el = document.createElement('div'), up = profit > 0;
    el.className = 'cashin num ' + (up ? 'win' : profit < 0 ? 'lose' : 'even');
    el.setAttribute('role', 'status');
    el.innerHTML = `<small>${up ? L('REALISED PROFIT', '实现获利') : profit < 0 ? L('REALISED LOSS', '实现亏损') : L('BROKE EVEN', '打平')}</small><b></b><span></span>` +
      (up && !calm ? Array.from({ length: 12 }, (_, i) => `<i style="--dx:${Math.round(Math.cos(i / 12 * 6.283) * 150)}px;--dy:${Math.round(Math.sin(i / 12 * 6.283) * 80)}px" aria-hidden="true">$</i>`).join('') : '');
    const big = el.querySelector('b'), cash = el.querySelector('span');
    const put = k => { big.textContent = signed(Math.round(profit * k)); cash.textContent = L('Cash ', '现金 ') + usd(Math.round(from + (to - from) * k)); };
    (pop.open ? pop : sheet.open ? sheet : document.body).appendChild(el);
    setTimeout(() => el.remove(), 2600);
    if (calm) return put(1);
    const t0 = performance.now();
    const tick = now => { const k = Math.min(1, Math.max(0, now - t0) / 900); put(1 - Math.pow(1 - k, 3)); if (k < 1 && el.isConnected) requestAnimationFrame(tick); else if (k === 1) el.classList.add('done'); };
    put(0); requestAnimationFrame(tick);
  }

  const settled = () => !!s.home && !s.mort; // nothing due on rent day
  const bill = () => s.mort ? L('Home loan', '还房贷') : L('Rent', '房租');
  const payBill = () => s.mort ? L('The home loan', '还房贷') : L('Rent', '交房租');
  const incomeNow = () => s.lets.reduce((n, id) => n + E.fixed(s, E.letPay(s, id)), 0) + (s.fund ? E.fixed(s, E.fundPays(s.fund.mix, s.fund.v)) : 0); // what tonight really brings
  const lets = () => s.lets.reduce((n, id) => n + E.letPay(s, id), 0); // rent coming in every day
  const missLine = () => s.mort && s.mort.missed ? L(` You missed ${s.mort.missed} of ${E.T.mortMiss} days in a row. At ${E.T.mortMiss} the bank sells the home.`, `你连续 ${s.mort.missed} 天没还房贷。到 ${E.T.mortMiss} 天，银行就会收回房子。`) : '';
  // Chapter 1: how much of the debt is paid back, and next to it the two things that come every week. Never the rent under the debt.
  function debtBox() {
    const got = s.stats.repaid, left = s.debt, can = E.worth(s) >= left, gap = E.shortOf(s), at = E.dueIn(s), less = Math.round(got * E.T.interest / 100) * 100, home = !settled();
    return `<div class="debtbox num"><div class="dhead"><b>${L('Debt left ', '还欠 ')}${usd(left)}</b><span class="up">${L('Paid back ', '已还 ')}${usd(got)}</span></div><div class="track"><i style="width:${got / (got + left) * 100}%"></i></div>
      ${can ? `<button type="button" class="dclear" data-act="open-debt">${L('You have enough to clear it', '你的钱够还清了')}</button>` : ''}
      <div class="dtwo">${home ? `<div class="${gap > 0 ? at <= 3 ? 'bad now' : 'bad' : ''}"><small>${bill()}${L(', ', '，')}${days(at)}</small><b>${usd(E.rentNow(s))}</b><em>${gap > 0 ? L(`${usd(Math.ceil(gap / 100) * 100)} cash short`, `还差 ${usd(Math.ceil(gap / 100) * 100)}`) : L('Enough cash', '现金够付')}</em></div>` : ''}
      <div class="int"><small>${L('Debt interest', '债务利息')}${L(', ', '，')}${days(s.rentIn)}</small><b>+${usd(E.interestNow(s))}</b><em>${less > 0 ? L(`${usd(less)} less now`, `少了 ${usd(less)}`) : L('Pay early, pay less', '早还早省')}</em></div></div></div>`;
  }
  const dueCard = () => { const due = E.rentNow(s), gap = E.shortOf(s); return { html: `<p class="who">${L('TONIGHT', '今晚要付')}</p><div class="dtwo big num">${due ? `<div class="${gap > 0 ? 'bad now' : ''}">${PIC.rent}<small>${bill()}</small><b>${usd(due)}</b><em>${gap > 0 ? L(`${usd(Math.ceil(gap / 100) * 100)} cash short`, `还差 ${usd(Math.ceil(gap / 100) * 100)}`) : L('Taken by itself', '自动扣款')}</em></div>` : ''}<div class="int">${PIC.bill}<small>${L('Debt interest', '债务利息')}</small><b>+${usd(E.interestNow(s))}</b><em>${L('Added to the debt', '加到债务')}</em></div></div>
      <p>${L('Pay back $200 today and it is $10 less.', '今天还 $200，就少加 $10。')}</p><button class="btn" data-act="due-pay">${L('Pay back some debt', '还债')}</button><button class="btn line2" data-act="close-pop">${L('OK', '知道了')}</button><button type="button" class="textbtn" data-act="due-off">${L('Do not remind me again', '不用再提醒')}</button>` }; };
  const PIC = { rent: '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M10 30L32 11l22 19v25H10z" fill="#2f9e5f"/><path d="M26 37h12v18H26z" fill="#f6f1e4"/><path d="M5 33L32 9l27 24" stroke="currentColor" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>', bill: '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M13 6h38v52l-6-5-7 5-6-5-6 5-7-5-6 5z" fill="#fffdf4" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/><path d="M13 6h38v9H13z" fill="#c8242c"/><path d="M21 41l8-8 5 4 10-11M36 26h8v8" fill="none" stroke="#c8242c" stroke-width="4.500" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    many: '<svg viewBox="0 0 120 70" aria-hidden="true">' + [[14, 20], [34, 12], [54, 20], [14, 42], [34, 34], [54, 42], [34, 56]].map(([x, y]) => `<path d="M${x - 9} ${y}q9-10 18 0q-9 10-18 0z" fill="#fff" stroke="#15161c" stroke-width="2"/><circle cx="${x}" cy="${y}" r="3" fill="#15161c"/>`).join('') + '<path d="M80 58V16M66 30l14-15 14 15" fill="none" stroke="#1f9d57" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/></svg>', few: '<svg viewBox="0 0 120 70" aria-hidden="true"><path d="M22 34q12-13 24 0q-12 13-24 0z" fill="#fff" stroke="#15161c" stroke-width="2.500"/><circle cx="34" cy="34" r="4" fill="#15161c"/><path d="M80 12v42M66 40l14 15 14-15" fill="none" stroke="#d22d3a" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/></svg>' };
  function morning() { // chapter 1 only: what a new player should know today, one card at most
    if (s.phase !== 'play') return;
    if (E.dueIn(s) === 1 && s.debt && !s.did.nodue) show(dueCard());
  }
  // Rent takes cash only. Says so before it hurts, and shouts when it is close.
  function rentLine() {
    const due = E.rentNow(s), gap = E.shortOf(s), at = E.dueIn(s), stocks = E.worth(s) - E.tied(s) > s.cash;
    if (settled()) return '';
    const late = s.mort && s.mort.missed ? missLine() : '';
    if (gap <= 0) return `<div class="rent ${late ? 'down' : 'soft'}">${payBill()}${L(' is paid in cash. You have enough for now.', '只收现金。你现在够付。')}${late}</div>`;
    const need = usd(Math.ceil(gap / 100) * 100);
    return `<div class="${at <= 3 ? 'warn' : 'rent down'}">${payBill()}${L(` is paid in cash. Stocks do not count. You need ${need} more ${at === 1 ? 'tonight' : 'within ' + at + ' days'}.`, `只收现金，股票不算。${at === 1 ? '今晚之前' : at + ' 天内'}还差 ${need}。`)}${late}${!stocks ? '' : at === 1 ? L(' Sell some stock, or tap Next Day and I will help.', '你可以卖股票，或按“下一天”，我会帮你卖。') : L(' Sell some stock.', '记得卖一点股票。')}</div>`;
  }

  // Everything the total is made of, so the parts always add up. A part and its amount stay on one line
  const worthList = w => [[L('Stocks', '股票'), w - s.cash - E.tied(s) - E.fundValue(s), 'stocks'], [L('Fund investments', '基金投资'), E.mkValue(s), 'mk'], [L('Options', '期权'), E.optValue(s), 'opt'], [L('Day trades', '日内交易'), E.dtValue(s), 'dt'], [L('Portfolio', '组合'), E.fundValue(s), 'fund'], [L('Company', '公司'), E.coValue(s), 'co'], [L('Friends', '朋友股票'), E.peerValue(s), 'peer'], [L('Locked', '锁着'), E.locked(s)], [L('Homes', '房子'), E.homeValue(s) + E.letsValue(s), 'homes'], [L('Home loan', '房贷'), s.mort ? -s.mort.loan : 0], [L('Car loan', '车贷'), -E.rideOwe(s)], [L('Rent waiting', '房租'), s.box]].filter(x => x[1]);
  const worthBits = w => { const l = worthList(w);
    return [[L('Cash', '现金'), s.cash, 'cash'], ...(l.length ? l : [[L('Stocks', '股票'), 0, 'stocks']])].map(([n, v, k]) => { const was = k ? E.moved(s, k) : null, c = was > 0 ? (v / was - 1) * 100 : null, o = c === null ? 0 : Math.round(c * 10) / 10, size = Math.abs(o);
      return `<span><small>${n}${c === null ? '' : ` <em class="${cls(o)}">${o > 0 ? '+' : o < 0 ? '-' : ''}${size >= 100 ? int(Math.round(size)) : size.toFixed(1)}%</em>`}</small><b class="${cls(o)}">${usd(v)}</b></span>`; }).join(''); };
  function drawStats() {
    document.body.dataset.look = s.me ? s.me.look : 'm'; getDressed();
    const w = E.worth(s), left = s.debt, moved = s.eve ? E.made(s) - s.eve : 0; // since last evening, repaid debt is not a loss
    $('day').textContent = L('Day ' + s.day, '第 ' + s.day + ' 天') + (E.playing(s) ? ' · ' + (E.night(s) ? L('PM', '晚上') : L('AM', '白天')) : '');
    // Chapter 2 and on: the bank job, then a home, then a bigger one.
    const chap = E.chapter(s), up3 = chap > 1 && chap < 8, boss = chap === 8, free = s.phase === 'free' && !left, next = C.homes.find(x => x.price * 100 > E.homeValue(s)), tr1 = s.desk.trial;
    const goal = next ? next.price * 100 : w, gap = Math.ceil((goal - w) / 100) * 100, near = next && free && !s.mort && s.cash >= E.homeTerms(s, next.id).least, rankTo = up3 ? E.CHAPRANK[chap] : 0, spot = (s.desk.places || []).slice(-1)[0] || 0;
    const goalText = tr1 ? L(`Bank test: ${trialPart(E.trialPnl(s), E.deskSize(s))}, `, `银行考试：${trialPart(E.trialPnl(s), E.deskSize(s))}，`) + trialLeft()
      : boss ? (s.co ? L('Goal: get your company listed', '目标：弄一间公司上市') : L('Goal: start a company at the exchange', '目标：去交易所开一间公司'))
      : !s.job ? L('Goal: get a job at the bank', '去银行应聘') : `${L('Goal: ', '目标：')}${tr(C.desk.ranks[s.desk.rank + 1] || C.desk.ranks[rankTo])}`;
    const sub = !free || tr1 || chap > 7 || !s.job || s.desk.rank === E.topRank ? '' : spot ? (n => L(`Last shift: place ${n}. Top 10 and you move up`, `上一班第 ${n} 名，进前 10 名就升职`))(spot) : L('No shift yet. Top 10 and you move up', '还没上过班。排进前 10 名就升职');
    const buyNow = near && chap < 9 && !s.home ? `<button type="button" class="buynow num" data-act="browse-homes">${gap <= 0 ? L(`You can afford: ${homeName(next.id)}`, `你买得起${homeName(next.id)}`) : L(`Down payment ready: ${homeName(next.id)}`, `首付够买${homeName(next.id)}`)} ›</button>` : '';
    $('stats').innerHTML = `
      <div class="soft top"><span>${L(s.eve ? 'Total worth, change since yesterday' : 'Total worth', s.eve ? '总身家，跟昨天比' : '总身家')}</span><button type="button" id="cups" class="num" data-act="open-ach" aria-label="${L('Achievements', '成就')}">${CUP}${Object.keys(s.ach || {}).length}/${C.achievements.length}</button>${s.me ? `<button type="button" id="me" data-act="open-me" aria-label="${L('Change name or look: ', '改名或改造型：')}${esc(s.me.name)}">${esc(s.me.name)} <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 14l1-4 8-8 3 3-8 8z" fill="none" stroke="currentColor" stroke-width="1.600" stroke-linejoin="round"/></svg></button>` : ''}</div><div class="worth num ${cls(moved)}">${usd(w)}${s.eve ? ` <small>(${moved > 0 ? '+' : moved < 0 ? '-' : ''}${Math.abs(moved / s.eve * 100).toFixed(1)}%)</small>` : ''}</div>
      <div class="num bits${worthBits(w).split('<span>').length === 5 ? ' four' : ''}">${worthBits(w)}</div>
      ${left ? debtBox() : `${free && chap === 9 ? `<div id="myrank">${rankBar()}</div>` : `<div class="chapbar num"><span class="chap">${free ? L('Chapter ' + chap, '第' + NUM[chap] + '章') : L('Debt', '债务') + ' ' + usd(left)}</span><div class="track"><i style="width:${tr1 ? Math.max(0, Math.min(100, 50 + E.trialPnl(s) / E.deskSize(s) / E.T.trialGoal * 50)) : up3 ? spot ? Math.max(4, Math.min(100, (100 - spot) / 90 * 100)) : 0 : boss ? (s.co ? s.co.st === 'book' ? 66 : 33 : 0) : 100}%"></i></div></div>`}
      <div class="split num"><span>${free ? chap === 9 ? '' : goalText : w >= left ? '' : ''}</span>
      <span class="${E.dueIn(s) <= 2 && E.shortOf(s) > 0 ? 'down' : ''}">${settled() ? s.lets.length || s.fund ? `<b class="${E.tired(s) ? 'down' : 'up'}">${s.fund ? L('Passive income: ', '每日被动收入 ') : L('Rent in: ', '每日收租 ')}+${usd(incomeNow())}${E.tired(s) ? ' (-30%)' : ''}${L(' a day', '')}</b>` : L('No rent', '不用交房租') : `${bill()} ${usd(E.rentNow(s))}${L(' ', '，')}${days(E.dueIn(s))}`}</span></div>
      ${free && sub ? `<p class="barsub num">${sub}</p>` : ''}${buyNow}
      ${s.mort && s.lets.length ? `<div class="rent num up">${L(`Your tenants pay you +${usd(E.fixed(s, lets()))} every day.`, `租客每天付租金给你 +${usd(E.fixed(s, lets()))}。`)}</div>` : ''}${rentLine()}`}
      ${foodLine()}${bodyLine()}
      ${E.workLeft(s) ? `<div class="warn">${workWarn()}</div>` : ''}${E.playing(s) && E.broke(s) && !s.today.worked ? `<div class="warn">${L('Almost broke. Tap the door and take a shift at the cafe.', '快破产了。按门出去，去茶餐厅上班赚一点。')}</div>` : ''}
      ${s.strikes ? `<div class="warn">${L('You missed rent once. Miss it again and the run is over.', '你有一次没交房租。再有一次就结束。')}</div>` : ''}`;
  }

  // One line above the choices, so nobody mistakes them for a survey. Read from the outcomes, never typed by hand.
  function stakes(ev) {
    const out = ev.choices.filter(c => !(c.tongue > E.level(s, 'tongue'))).flatMap(c => c.out), any = f => out.some(f);
    const list = [
      any(o => o.cash > 0 || (o.later && o.later.cash > 0)) && L('gain money', '赚钱'),
      any(o => o.cash < 0) && L('lose money', '赔钱'),
      any(o => o.debt) && L('change your debt', '债务有变'),
      any(o => o.rent) && L('change your rent', '房租有变'),
      any(o => o.credit) && L('change your credit rating', '信用评级有变'),
      any(o => o.ban) && L('be sent home from work', '停职几天'),
      any(o => o.lock) && L('lose a day of trading', '今天不能买卖'),
      any(o => o.tip || o.odds || o.peek) && L('get a market tip', '收到股市小道消息')
    ].filter(Boolean);
    return L('Your choice counts. You may ', '你选的东西会影响这局。可能会：') + list.join(L(' or ', '、')) + L('.', '。');
  }

  // What the Night Owl asks today, then what came of it
  function eventPart() {
    const ev = E.eventOf(s), te = s.today.event;
    let h = '';
    if (ev) {
      h += `<div class="part"><p class="who">${L('TODAY', '今天')}</p><p class="big">${esc(E.fill(s, tr(ev.text)))}</p>`;
      if (!te.done) {
        h += `<p class="stakes">${stakes(ev)}</p><div class="choices">` + ev.choices.map((c, i) => {
          const st = E.choiceState(s, c);
          return `<button type="button" data-act="choose" data-ev="${ev.id}" data-i="${i}" ${st.ok ? '' : 'disabled'}>${esc(E.fill(s, tr(c.label)))}${st.ok ? (st.borrow ? `<small>${L('Not enough cash. Borrow ' + usd(st.borrow) + ': debt +' + usd(st.owe), '现金不够。借 ' + usd(st.borrow) + '，债务 +' + usd(st.owe))}</small>` : '') : `<small>${esc(sayWhy(st.why))}</small>`}</button>`;
        }).join('') + (E.canSpray(s) && s.gear.spray ? `<button type="button" class="mist" data-act="spray">${L('Use the memory spray', '用失忆喷雾喷对方')}<small>${L(`They forget why they came. You have ${s.gear.spray}.`, `对方会忘了来做什么。你有 ${s.gear.spray} 瓶。`)}</small></button>` : '') + '</div>';
      } else if (te.result) {
        const r = te.result;
        const got = [r.cash ? (r.cash > 0 ? '+' : '-') + usd(Math.abs(r.cash)) : '', r.debt ? L('debt ', '债务 ') + (r.debt > 0 ? '+' : '-') + usd(Math.abs(r.debt)) : '', r.credit ? L('credit ', '信用分 ') + (r.credit > 0 ? '+' : '-') + Math.abs(r.credit) : ''].filter(Boolean).join(', ');
        if (r.text) h += `<p class="result">${esc(tr(r.text))}${got ? ` (${got})` : ''}</p>`;
      }
      h += '</div>';
    }
    return h;
  }
  const unanswered = () => E.playing(s) && s.today.event && !s.today.event.done;
  // The same question in a window, so you can answer it wherever you are
  const answerPop = () => `<div class="sys answer">${eventPart()}</div><button class="btn${unanswered() ? ' line2' : ''}" data-act="close-pop">${unanswered() ? L('Later', '晚点再说') : L('Carry on', '继续')}</button>`;
  const answerBtn = () => unanswered() ? `<button type="button" class="btn go" style="width:100%;margin-bottom:10px" data-act="answer">${L('Answer the Night Owl here', '在回复夜猫')}</button>` : '';
  function drawFeed() {
    const n = s.today.news;
    let h = `<div class="sys"><div class="part"><p class="who">${L('NEWS, ', '新闻・')}${esc(tr(n.src))}</p><p class="big">${esc(tr(n.text))}</p>${C.stocks[n.t] ? `<p class="newsco"><b>${n.t}</b>${tr(C.stocks[n.t].name)}</p>` : ''}</div>` + eventPart();
    { const bad = s.cr.filter(x => x.d === s.day && worse(x.a, x.b)); if (bad.length) h += `<div class="part crfell"><p class="who">${L('CREDIT RATING', '信用评级')}</p><p class="num"><b>${bad[0].a} → ${bad[bad.length - 1].b}</b> ${bad.map(x => `${crWhy(x)} ${crPts(x)}`).join(L(', ', '、'))}</p></div>`; }
    if (unanswered()) h += `<button type="button" class="btn go fold" data-act="answer">${L('Answer the Night Owl', '回复夜猫')}</button>`;
    if (s.today.lock) h += `<div class="part"><p class="result">${tr('No trading today.')}</p></div>`;
    $('feed').innerHTML = h + '</div>';
  }

  /* Bull or bear: the same big sign on the stock site, on the index page, in the street and when it turns */
  const BEAST = { bull: '<svg viewBox="0 0 96 88" aria-hidden="true"><path d="M20 34C4 32 2 14 10 4c2 12 10 17 22 17M76 34c16-2 18-20 10-30-2 12-10 17-22 17" fill="#fff3d6"/><path d="M27 36L9 41q4 11 19 9zM69 36l18 5q-4 11-19 9z" fill="#0b7a48"/><path d="M28 20q20-9 40 0l1 26-7 28q-5 10-14 10t-14-10l-7-28z" fill="#17b36c"/><path d="M39 19q9-6 18 0l-9 13z" fill="#0b7a48"/><path d="M33 40l11 5M63 40l-11 5" stroke="#06381f" stroke-width="4" stroke-linecap="round"/><circle cx="39" cy="48" r="3.500" fill="#06381f"/><circle cx="57" cy="48" r="3.500" fill="#06381f"/><ellipse cx="48" cy="70" rx="14" ry="11" fill="#c9f7df"/><path d="M42 68v3M54 68v3" stroke="#0b7a48" stroke-width="4.500" stroke-linecap="round"/><path d="M42 77q6 7 12 0" fill="none" stroke="#ffd34d" stroke-width="3.500"/></svg>',
    bear: '<svg viewBox="0 0 96 88" aria-hidden="true"><circle cx="20" cy="21" r="14" fill="#a82436"/><circle cx="76" cy="21" r="14" fill="#a82436"/><circle cx="20" cy="21" r="7" fill="#5c0f1c"/><circle cx="76" cy="21" r="7" fill="#5c0f1c"/><path d="M48 9c25 0 37 16 37 37S70 84 48 84 11 67 11 46 23 9 48 9z" fill="#e04257"/><path d="M27 33l15 8M69 33l-15 8" stroke="#3c0811" stroke-width="5" stroke-linecap="round"/><circle cx="36" cy="46" r="4" fill="#3c0811"/><circle cx="60" cy="46" r="4" fill="#3c0811"/><ellipse cx="48" cy="64" rx="19" ry="15" fill="#ffd9d6"/><path d="M40 55h16l-8 8z" fill="#3c0811"/><path d="M36 73q12-9 24 0" fill="none" stroke="#3c0811" stroke-width="3.500" stroke-linecap="round"/><path d="M41 71l2 6 3-7M55 71l-2 6-3-7" fill="#fff"/></svg>' };
  const climWord = k => k === 'bull' ? L('Bull market', '牛市') : L('Bear market', '熊市');
  const climTip = k => k === 'bull' ? s.phase === 'free' ? L('Most stocks rise. Gold tends to fall', '多数股票涨，AUR 金矿多半跌') : L('Most stocks rise', '多数股票涨') : s.phase === 'free' ? L('Most stocks fall. Gold tends to rise', '多数股票跌，AUR 金矿多半涨') : L('Most stocks fall. Be careful', '多数股票跌，小心一点');
  const climDay = c => L(`Day ${c.day}`, `第 ${c.day} 天`);
  function climCard(act) {
    const c = E.climate(s), ix = E.index(s), i1 = ix[ix.length - 1], i0 = ix[ix.length - 2], own = s.idx ? `${idxWord(s.idx)} <b class="${cls(E.idxValue(s) - s.idx.stake)}">${signed(E.idxValue(s) - s.idx.stake)}</b>` : '';
    return `<${act ? 'button type="button" data-act="open-index"' : 'div'} class="clim ${c.k}"><span class="beast">${BEAST[c.k]}</span><span class="climw"><b>${climWord(c.k)}</b><small class="num">${climDay(c)} · ${L('so far ', '到现在 ')}<strong>${pct(1, 1 + c.move)}</strong></small><small>${climTip(c.k)}</small></span><span class="climi num"><span><small>${L('Market index', '大盘指数')}</small><b>${points(i1)}</b><em class="${i0 ? cls(i1 - i0) : ''}">${i0 ? pct(i0, i1) : ''}</em></span>${spark(ix)}${own ? `<small class="climown">${own}</small>` : ''}</span></${act ? 'button' : 'div'}>`;
  }
  const climPop = k => ({ html: `<div class="turn ${k}"><span class="beast">${BEAST[k]}</span><p>${L('MARKET NEWS', '大盘消息')}</p><h2>${k === 'bull' ? L('The bulls are back!', '牛市回来了！') : L('A bear market is here!', '熊市来了！')}</h2><p>${climTip(k)}${L('.', '。')}</p><button class="btn" data-act="close-pop">${L('Got it', '知道了')}</button></div>` });
  function drawMarket() {
    $('shut').innerHTML = E.shut(s) ? shutBox() : '';
    $('market').innerHTML = `<h2>${L('Market', '股市')}</h2>${climCard(true)}${!E.playing(s) || E.shut(s) || E.night(s) ? '' : `<p class="soft" style="margin:0 0 8px;font-size:14px">${L('Your first trade ends the daytime. No work after that today.', '一下单就天黑，今天就不能上班。')}</p>`}<div class="list">` + E.known3(s).map(t => {
      const h = s.hist[t], odds = E.instinct(s, t), c = C.stocks[t], prev = h.length > 1 ? h[h.length - 2] : h[0];
      return `<button type="button" class="row" data-act="open-trade" data-t="${t}">
        <span class="cofull"><b>${t}</b> <b class="coname">${tr(c.name)}</b><small>${s.pos[t] ? holding(t) : tr(c.kind)}</small>
        ${odds === null ? E.analyst(s, t) ? `<small class="odds rated">${L('Analysts: ', '分析师：')}<b class="${rateCls(E.analyst(s, t).v)}">${RATE(E.analyst(s, t).v)}</b></small>` : '' : `<small class="odds ${odds >= 55 ? 'up' : odds <= 45 ? 'down' : ''}">${odds >= 50 ? L(`Gut: ${odds}% up`, `直觉：${odds}% 涨`) : L(`Gut: ${100 - odds}% down`, `直觉：${100 - odds}% 跌`)}</small>`}</span>
        ${spark(h)}<span class="r num"><b>${price(s.price[t])}</b><small class="${cls(s.price[t] - prev)}">${h.length > 1 ? pct(prev, s.price[t]) : L('New', '新')}</small></span></button>`;
    }).join('') + '</div>';
  }

  // Where to go for an everyday mission
  function where(id) {
    const [k, x] = id.split('-'), dish = k === 'eat' && foodOf(x);
    if (dish) return dish.at === 'cafe' ? L('At the cafe, or by phone', '去茶餐厅，或打电话叫') : dish.at === 'bar' ? L('At home, the bar', '家里的酒吧') : L('At home, the kitchen', '家里的厨房');
    if (k === 'talk') return { street: L('Inside the cafe', '进茶餐厅找街坊'), agent: L('HOM Homes', '去 HOM 地产'), boss: L('Daytime, the bank', '白天去银行'), mate: L('Daytime, walk around the bank', '白天在银行走走找他们'), chair: L('Daytime, the chairman\'s room', '白天去银行主席办公室'), glm: L('Any room of the lab', '去实验室，任何一个房间') }[x];
    if (k === 'use') return ['pool', 'piano', 'bath'].includes(x) ? L('At home, takes 1 hour', '在家，做 1 次') : L('At home', '在家');
    return id === 'order' ? L('Phone, food', '电话按外卖') : id === 'work' ? L('Daytime, at the cafe', '白天去茶餐厅') : '';
  }
  // Today's missions, wherever you are: a button on the picture, and the list with the place to go
  const TICK = '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="2" y="2" width="16" height="16" rx="4" fill="none" stroke="currentColor" stroke-width="2.200"/><path d="M6 10.500l3 3 5.500-7" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  function drawClim() { // the market in one glance, in your room and in the street
    if ($('clim')) $('clim').remove(); const c = E.climate(s); document.body.classList.toggle('town-bull', c.k === 'bull'); document.body.classList.toggle('town-bear', c.k === 'bear'); if (!E.playing(s) || !['map', 'home'].includes(view) || s.day < 2) return;
    $({ map: 'town', home: 'room' }[view]).insertAdjacentHTML('beforeend', `<button type="button" id="clim" class="${c.k}" data-act="clim-info"><span class="beast">${BEAST[c.k]}</span><span>${climWord(c.k)}<small class="num">${climDay(c)}</small></span></button>`);
  }
  const climInfo = () => { const c = E.climate(s), ix = E.index(s); return `<div class="turn ${c.k}"><span class="beast">${BEAST[c.k]}</span><h2>${climWord(c.k)}</h2><p class="num">${climDay(c)} · ${L('so far ', '到现在 ')}<b>${pct(1, 1 + c.move)}</b><br>${L('Market index ', '大盘指数 ')}<b>${points(ix[ix.length - 1])}</b></p><p>${climTip(c.k)}${L('.', '。')}</p><button class="btn" data-act="close-pop">${L('Got it', '知道了')}</button></div>`; };
  function drawTodo() {
    drawClim();
    if ($('todo')) $('todo').remove(); const n = s.daily.length, did = s.daily.filter(d => d.done).length; if (!n || !E.playing(s) || !['map', 'shop', 'home'].includes(view)) return;
    $({ map: 'town', shop: 'shop', home: 'room' }[view]).insertAdjacentHTML('beforeend', `<button type="button" id="todo" class="num${did === n ? ' all' : ''}" data-act="todo">${TICK}${L('Missions', '任务')} <b>${did}/${n}</b></button>`);
  }
  let noteOf = () => '';
  const todoPop = () => { const did = s.daily.filter(d => d.done).length, three = s.phase === 'play' && s.daily.length === 3; return `<h2 class="todoh">${L('Missions today', '今日任务')}<span class="num">${did} / ${s.daily.length}</span></h2><ul class="todol num">${s.daily.map(d => `<li class="${d.done ? 'done' : ''}"><i aria-hidden="true">${d.done ? '✓' : ''}</i><span><b>${esc(dailyName(d))}</b><small>${noteOf(d)}</small></span><em>+$${int(d.done ? d.reward : E.fixed(s, d.reward))}</em></li>`).join('')}</ul>${three ? `<p class="num">${L(`All three: $${int(E.T.newbieAll)} more`, `全部完成再加 $${int(E.T.newbieAll)}`)}</p>` : ''}<button class="btn" data-act="close-pop">${L('Got it', '知道了')}</button>`; };
  function drawMissions() {
    const act = E.activeMissions(s);
    const now = { guess: !!s.thr.guess, news: !!s.log.news, buy: s.log.bought, calm: s.log.trades === 0, safe: E.shortOf(s) <= 0, full: s.food >= 80, spirit: s.body.m >= 80, meal: !!s.log.ate, body: ['pool', 'piano', 'bath'].some(k => (s.today.did || {})[k]), three: E.TICKERS.filter(t => s.pos[t] && s.pos[t].qty > 0).length >= 3 };
    const note = d => d.done ? L('Done, money received', '完成了，钱已收') : d.id === 'repay' ? L('Paid today: ', '今天还了：') + usd(s.log.repaid) : where(d.id) ? where(d.id) : d.id === 'shift' ? L('Daytime, at the bank', '白天去银行上班') : now[d.id] ? L('On track. Checked tonight.', '现在达标。今晚结算。') : C.daily.find(x => x.id === d.id).night ? L('Checked tonight', '今晚结算') : L('Today only', '限今天');
    noteOf = note; const three = s.phase === 'play' && s.daily.length === 3, did = s.daily.filter(d => d.done).length;
    const novice = s.phase === 'play' && s.daily.length > 0; document.body.classList.toggle('novice', s.phase === 'play');
    const daily = novice ? `<div class="todo num"><h2>${L('Missions today', '今日任务')}<span>${did} / ${s.daily.length}</span></h2>${s.daily.map(d => `<div class="${d.done ? 'done' : ''}"><i aria-hidden="true">${d.done ? '✓' : ''}</i><span>${esc(dailyName(d))}</span><b>+$${int(d.done ? d.reward : E.fixed(s, d.reward))}</b></div>`).join('')}${three ? `<p>${L(`All three: $${int(E.T.newbieAll)} more`, `全做完再加 $${int(E.T.newbieAll)}`)}</p>` : ''}</div>` : s.daily.length ? `<h2>${L('Daily missions', '每日任务')}</h2><div>` + s.daily.map(d => `<div class="mission${d.done ? ' soft' : ''}"><span>${d.done ? '✓ ' : ''}${esc(dailyName(d))}<br><small class="soft num">${note(d)}</small></span><b>+$${int(d.done ? d.reward : E.fixed(s, d.reward))}</b></div>`).join('') + (three ? `<div class="mission bonus num${did === 3 ? ' soft' : ''}"><span>${did === 3 ? '✓ ' : ''}${L(`All three: ${did} of 3 done`, `做完三个：完成 ${did} / 3`)}<br><small class="soft">${L('Extra money to pay the debt', '额外奖金，帮你还债')}</small></span><b>+$${int(E.T.newbieAll)}</b></div>` : '') + '</div>' : '';
    const list = E.missionList(s), got = list.filter(m => s.done.includes(m.id)).length, two = s.phase === 'free', of = (v, n) => Math.min(n, v) + ' / ' + n, up = (v, n) => usd(Math.max(0, Math.min(v, n))) + ' / ' + usd(n);
    $('daily').innerHTML = daily; drawTodo();
    $('missions').innerHTML = `<h2>${two ? L(`Missions (${got} of ${list.length} done)`, `任务（完成 ${got} / ${list.length}）`) : L(`Missions (${got} of ${list.length} done)`, `任务（完成 ${got} / ${list.length}）`)}</h2><div>` + (act.length ? act.map(m => {
      let x = '';
      if (m.id === 'plan') x = L('Daytime: go out, bank, plans. From $10', '白天出门，去银行按投资。最少 $10');
      if (m.id === 'pass') x = s.desk.trial ? L('You are taking it now', '你正在考试') : L('Daytime: go out, bank, manager', '白天出门，去银行找经理应聘');
      if (m.id === 'w5') x = up(E.worth(s), 500000);
      if (m.id === 'w50') x = up(E.worth(s), 5000000);
      if (m.id === 'run5') x = L('Days in a row: ', '连续天数：') + of(s.stats.streak, 5);
      if (m.id === 'desk') x = L('Bank profit of ', '帮银行赚 ') + usd(E.deskSize(s) * .02) + L(' in one shift', '，一班之内');
      if (m.id === 'lab') x = L('Trader rank, or Market Instinct 3', '升职，或市场直觉 3 级');
      if (m.id === 'chair') x = L(`Rank of ${C.desk.ranks[2]}, or Silver Tongue 3`, `升到“${tr(C.desk.ranks[2])}”，或口才 3 级`);
      if (m.id === 'rank') x = s.job ? L('End a bank day in the top 10 of 100', '银行单日收盘排进前 10 名') : L('Work at the bank first', '要先进银行工作');
      if (m.id === 'key') x = L('See the agent at HOM Homes: a down payment is enough', '去 HOM 地产找中介，付首付就行');
      if (m.id === 'free') x = s.mort ? L('Left: ', '还欠：') + usd(s.mort.loan) : L('Buy a home first', '要先买房');
      if (m.id === 'p100') x = L('Profit and loss: ', '盈亏：') + signed(s.stats.trading);
      if (m.id === 'streak') x = L('Days in a row: ', '连续天数：') + Math.min(3, s.stats.streak) + ' / 3';
      if (m.id === 'three') x = L('Owned now: ', '现在持有：') + E.TICKERS.filter(t => s.pos[t] && s.pos[t].qty > 0).length + ' / 3';
      if (m.id === 'short') x = E.level(s, 'nerve') < 3 ? L('Needs Nerve 3', '要胆量 3 级') : L('Close a short for a gain', '平空头仓位时有赚钱');
      const c = s.co, how = { meal: L('Phone, food', '电话按外卖'), ride: L('The vehicle shop in town', '出门去车行'), idx: L('Market page: close it with a gain', '大盘那页，有赚钱的时候平仓'), box: L('Glimmer Labs, the counter', '去微光实验室的柜台'), pal: L('Pick up the phone in your own office', '接起你自己办公室的电话'),
        let: L('Move to a bigger home, keep the old one', '买一间大一点的，旧房子留着出租'), eye: L('Phone. You meet the detective at the cafe', '打电话。侦探要在茶餐厅认识'), fund: L(`Opens when you are worth ${usd(E.T.fundAt)}`, `身家 ${usd(E.T.fundAt)} 就开放`), aaa: L('Now: ', '现在：') + E.grade(s), top1: L('And end it with a profit', '还要有赚钱'), ball: L('Glimmer Labs, its own room', '微光实验室，水晶球室'),
        cars: of(s.rides.own.length, 3), night: L('Best night so far: ', '最好的一晚：') + usd(Math.max(0, s.stats.best)), co1: L('At the exchange', '去交易所'), hag: L('When your company is listed', '公司上市之后'), gain: c ? up(c.took, c.put) : L('Start a company first', '要先开公司'), lets2: of(s.lets.length, 2), ach: of(Object.keys(s.ach || {}).length, 20), w500: up(E.worth(s), 5e10) };
      if (how[m.id]) x = how[m.id];
      return `<div class="mission"><span>${esc(tr(m.name))}${x ? `<br><small class="soft num">${x}</small>` : ''}</span><b>${m.reward ? '+$' + int(E.missionPay(s, m)) : L('Chapter 1', '第一章')}</b></div>`;
    }).join('') : `<div class="mission">${L('All done. The Night Owl is almost proud.', '全部做完。夜猫差一点为你骄傲。')}</div>`) + '</div>';
  }

  function draw() {
    const a = document.activeElement, back = a && a.dataset && a.dataset.act ? { ...a.dataset } : null;
    document.documentElement.lang = TONGUES.find(x => x[0] === lang)[2];
    document.title = L('Candle City', '蓝筹大亨'); $('logo').textContent = L('CANDLE CITY', '蓝筹大亨');
    $('lang').innerHTML = '<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="M10 1.500a8.500 8.500 0 1 0 0 17a8.500 8.500 0 1 0 0-17zM1.500 10h17M10 1.500c-5 5-5 12 0 17c5-5 5-12 0-17z" fill="none" stroke="currentColor" stroke-width="1.700"/></svg>'; $('lang').title = L('Language', '语言'); $('lang').setAttribute('aria-label', L('Language', '语言'));
    $('dark').title = dark ? L('Light mode', '浅色模式') : L('Dark mode', '深色模式'); $('dark').setAttribute('aria-label', $('dark').title);
    $('dark').innerHTML = dark ? '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="4" fill="currentColor"/><path d="M10 1v3M10 16v3M1 10h3M16 10h3M3.600 3.600l2.100 2.100M14.300 14.300l2.100 2.100M3.600 16.400l2.100-2.100M14.300 5.700l2.100-2.100" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>' : '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M17 12.500A7.500 7.500 0 0 1 7.500 3 7.500 7.500 0 1 0 17 12.500z" fill="currentColor"/></svg>';
    $('snd').title = sndWord(); $('snd').setAttribute('aria-label', sndWord()); $('snd').innerHTML = sndIcon();
    drawAccount(); drawBoard(); $('settings').textContent = L('Settings', '设置'); $('gear').title = L('Settings', '设置'); $('gear').setAttribute('aria-label', L('Settings', '设置')); $('gear').innerHTML = `<span class="wide">${L('Settings', '设置')}</span><svg class="slim" viewBox="0 0 48 48" aria-hidden="true">${ICON.gear}</svg>`;
    $('skills').textContent = L('Abilities', '能力');
    drawPhone();
    $('debt').textContent = barMarket() ? L('Market', '股市') : s.phase === 'free' && !s.debt ? L('Invest', '投资') : L('Debt', '还债'); $('debt').dataset.act = barMarket() ? 'mk-phone' : 'open-debt';
    drawStats(); drawRoom(); drawHold(); drawPerf(); drawFeed(); drawMarket(); drawMissions();
    const wait = s.today.event && !s.today.event.done;
    $('next').textContent = E.playing(s) ? (wait ? L('Answer first', '先回复') : L('Next Day', '下一天')) : L('Run summary', '看总结');
    $('next').classList.toggle('wait', !!wait && E.playing(s));
    fitRight(); layDesk();
    if (openSheet && sheet.open) { fill(); readAll(sheet); }
    if (back) { // keep keyboard focus after the redraw
      const same = [...document.querySelectorAll(`[data-act="${back.act}"]`)].find(x => Object.keys(back).every(k => x.dataset[k] === back[k]) && !x.disabled);
      if (same) same.focus({ preventScroll: true });
    }
  }

  const fill = () => { const won = sheet.querySelector(':scope > .cashin'), html = openSheet(); if (!won) { sheet.innerHTML = html; return; } for (const n of [...sheet.childNodes]) if (n !== won) n.remove(); won.insertAdjacentHTML('beforebegin', html); }, reopen = () => { if (Stake.wait(reopen)) return; const y = sheet.scrollTop; fill(); sheet.scrollTop = y; }; // the result of a sale stays on top
  /* ---------- the phone: apps you can open anywhere ---------- */
  let onPhone = false; // this sheet was opened from the phone, so it shows a way back
  const ICON = {
    invest: '<circle cx="24" cy="30" r="12" fill="#fff"/><path d="M24 23v14M27.500 26.500c-1.500-1.500-7-1.500-7 1s7 2 7 4.700-5.500 2.600-7.200 1" fill="none" stroke="#b45309" stroke-width="2.600" stroke-linecap="round"/><path d="M24 14V5M19 9l5-5 5 5" fill="none" stroke="#fff" stroke-width="3.500" stroke-linecap="round" stroke-linejoin="round"/>',
    boss: '<path d="M10 38h28" fill="none" stroke="#1b2540" stroke-width="3" stroke-linecap="round"/><rect x="12" y="24" width="6.500" height="10" rx="1.500" fill="#f2a900"/><rect x="20.750" y="17" width="6.500" height="17" rx="1.500" fill="#0e8a6b"/><rect x="29.500" y="10" width="6.500" height="24" rx="1.500" fill="#2b5fd0"/>',
    market: '<path d="M7 34l10-11 8 6L41 11" fill="none" stroke="#fff" stroke-width="4.500" stroke-linejoin="round" stroke-linecap="round"/><path d="M31 10h11v11" fill="none" stroke="#fff" stroke-width="4.500" stroke-linejoin="round" stroke-linecap="round"/><circle cx="17" cy="38" r="4" fill="#fff"/><circle cx="33" cy="33" r="4" fill="#fff"/>',
    lab: '<path d="M18 7h12M20 7v11L9 37c-1 3 0 5 3 5h24c3 0 4-2 3-5L28 18V7" fill="none" stroke="#fff" stroke-width="3.500" stroke-linejoin="round" stroke-linecap="round"/><path d="M14 32h20l4 7H10z" fill="#b9f3ff"/><circle cx="21" cy="27" r="2" fill="#fff"/><circle cx="27" cy="23" r="2" fill="#fff"/>',
    home: '<path d="M8 22 24 9l16 13v18H28V29h-8v11H8z" fill="#fff"/>',
    food: '<path d="M9 23h30c0 9-5 15-15 15S9 32 9 23zM8 40h32v3H8z" fill="#fff"/><path d="M18 8q-4 4 0 8M25 8q-4 4 0 8M32 8q-4 4 0 8" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/>',
    call: '<path d="M15 7l6 9-4 5c2 5 5 8 10 10l5-4 9 6c-1 6-5 9-10 8C18 38 9 29 7 17c-1-5 2-9 8-10z" fill="#fff"/>',
    bank: '<path d="M6 19 24 8l18 11v3H6zM10 25h5v11h-5zM21.500 25h5v11h-5zM33 25h5v11h-5zM6 38h36v4H6z" fill="#fff"/>',
    power: '<path d="M27 5 11 27h11l-3 16 18-24H26z" fill="#15161c"/>',
    rich: '<path d="M14 8h20v10a10 10 0 0 1-20 0zM22 28h4v7h-4zM15 35h18v5H15z" fill="#15161c"/><path d="M14 11H7c0 7 3 10 8 11M34 11h7c0 7-3 10-8 11" fill="none" stroke="#15161c" stroke-width="3"/>',
    car: '<path d="M7 26l5-11h24l5 11v11h-6v-4H13v4H7z" fill="#fff"/><circle cx="14" cy="28" r="3" fill="#7a3cf0"/><circle cx="34" cy="28" r="3" fill="#7a3cf0"/>',
    cup: '<path d="M14 8h20v13a10 10 0 0 1-20 0zM21 29h6v6h-6zM14 35h20v5H14z" fill="#fff"/><path d="M14 12H7q0 9 9 11M34 12h7q0 9-9 11" fill="none" stroke="#fff" stroke-width="3.500"/>',
    chat: '<path d="M7 10h34v22H23l-9 8v-8H7z" fill="#fff"/><path d="M14 18h20M14 25h13" stroke="#1d9bd1" stroke-width="3"/>',
    gear: '<path d="M24 6v7M24 35v7M6 24h7M35 24h7M11.300 11.300l5 5M31.700 31.700l5 5M11.300 36.700l5-5M31.700 16.300l5-5" stroke="#fff" stroke-width="5"/><circle cx="24" cy="24" r="9" fill="none" stroke="#fff" stroke-width="6"/>',
    lot: '<path d="M8 15h32v6a4 4 0 0 0 0 8v6H8v-6a4 4 0 0 0 0-8z" fill="#ffcf5a"/><path d="M31 17v16" stroke="#8d1637" stroke-width="2.500" stroke-dasharray="3 3"/><path d="M20 18.500l2 4.200 4.600.5-3.400 3.100.9 4.600-4.100-2.300-4.100 2.300.9-4.600-3.400-3.100 4.600-.5z" fill="#8d1637"/>',
    gate: '<path d="M24 5l13 9v20l-13 9-13-9V14z" fill="#8dffdf"/><path d="M24 12l7 5v14l-7 5-7-5V17z" fill="#0c4a45"/><path d="M24 18l3 2v8l-3 2-3-2v-8z" fill="#eafff8"/>',
    looks: '<circle cx="24" cy="18" r="12" fill="none" stroke="#fff" stroke-width="3.500"/><path d="M24 30v11M17 41h14" stroke="#fff" stroke-width="3.500" stroke-linecap="round"/><path d="M18.500 18c1-4 3-6 6-6.500" fill="none" stroke="#fff" stroke-width="2.500" stroke-linecap="round"/>',
    shirt: '<path d="M17 8l7 4 7-4 11 8-5 8-4-3v19H15V21l-4 3-5-8z" fill="#fff"/>'
  };
  const barMarket = () => mkOn && SLOT < 2 && s.phase === 'free' && !s.debt; // the button at the bottom opens the fund market, and the bank's plans are an app on the phone
  const APPS = () => [
    ...(chatOn || s.viv ? [['chat', '#1d9bd1', L('Message', '消息'), 'phone-chat', chatNew() || vivWaits() || !chatTold(), '', vivWaits()]] : []), ['home', '#1f8a5b', L('Homes', '地产'), 'browse-homes'], ['food', '#e2552b', L('Food', '外卖'), 'phone-food'], ['call', '#2aa84a', L('Calls', '打电话'), 'phone-calls'],
    ...(barMarket() ? [['invest', '#b45309', L('Invest', '投资'), 'open-invest']] : mkOn ? [['market', '#0e8a6b', L('Players', '基金市场'), 'mk-phone']] : []),
    ['bank', '#2b5fd0', L('My bank', '我的银行'), 'browse-bank'], ['power', '#ffd93b', L('Electricity', '电费'), 'open-power', !s.power.on], ['lab', '#6a5bd0', L('Failed experiment', '失败品'), 'phone-lab'], ['rich', '#f2b632', L('Rich list', '富豪榜'), 'phone-rich'],
    ['car', '#7a3cf0', L('Cars', '买车'), 'browse-rides', s.rides.off], ['cup', '#c8503a', L('Achievements', '成就'), 'open-ach'], ['shirt', '#5b6172', L('Clothes', '买衣服'), 'browse-wear'], ...(mkOn && SLOT < 2 && s.phase === 'free' ? [['lot', '#8d1637', L('Lottery', '彩票'), 'lot-open']] : []), ['looks', '#c8506e', L('Beauty', '美容'), 'browse-soon', false, 'looks'], ['gear', '#8a909e', L('Settings', '设置'), 'open-settings'],
    ...(boss.yes ? [['boss', '#ffffff', L('Back office', '后台'), 'boss-phone']] : []) // only the owner has it, always the last one
  ];
  /* Settings. Whatever cannot be undone is folded away here, then asked, then you type the day you are on. A slip of the thumb cannot do all three. */
  const tongues = () => `<div class="langs">${TONGUES.map(([k, w, at]) => `<button type="button" class="btn line2" data-act="set-lang" data-k="${k}" lang="${at}" aria-pressed="${k === lang}">${w}</button>`).join('')}</div>`;
  const settingsSheet = () => head(L('Settings', '设置')) + `${tongues()}<div class="sets"><button type="button" class="btn line2 wide" data-act="dark">${dark ? L('Light mode', '浅色模式') : L('Dark mode', '深色模式')}</button><button type="button" class="btn line2 wide" data-act="sound">${sndWord()}</button>${Keys.button()}
    ${canSave ? `<button type="button" class="btn line2 wide" data-act="open-acct">${online.user ? L('Your account', '你的账户') + `<small>${saveWords()}</small>` : L('Sign in with Google', '用 Google 登录')}</button>` : ''}${TEST ? '' : `<button type="button" class="btn line2 wide" id="lives" data-act="open-lives">${L(`Life ${SLOT}. Switch or start another`, `人生 ${SLOT}：换或开新人生`)}</button>`}
    ${mkOn && s.phase === 'free' ? `<button type="button" class="btn line2 wide" data-act="mk-hush" aria-pressed="${!s.hush}">${L('Alarm when a fund opens: ', '基金开盘通知：')}${s.hush ? L('off', '关') : L('on', '开')}</button>` : ''}${onBoard ? `<button type="button" class="btn line2 wide" data-act="board-leave">${L('Take me off the rich list', '退出富豪榜')}</button>` : ''}${eyeBtn()}${boss.yes && !s.power.on ? `<button type="button" class="btn line2 wide" data-act="open-boss">${L('Back office', '后台')}<small>${L('See every player', '看所有玩家')}</small></button>` : ''}<a class="btn line2 wide" id="privacy" href="privacy.html" target="_blank" rel="noopener">${L('Privacy', '隐私说明')}</a></div>
    <details class="danger"><summary>${L('Delete my progress', '删除进度')}</summary><p class="soft">${L('You are asked twice. It cannot be undone.', '会问你两次。删了不能复原。')}</p><button type="button" class="btn line2 wide" data-act="ask-wipe" data-k="run">${L('Delete this run, start from day 1', '删除这局，从第 1 天重玩')}</button>${online.user ? `<button type="button" class="btn line2 wide" data-act="ask-wipe" data-k="net">${L('Delete my online save and account', '删除网上存档和账户')}</button>` : ''}</details>`;
  /* ---------- the owner's page: look at every player, change nothing. The online table checks who asks, see account/admin.sql ---------- */
  let boss = { yes: false, on: null, tab: 'all', part: 'sum', week: null, acts: {}, devices: 0, all: null, days: [], count: 0, who: null, down: false, busy: false };
  async function bossAsk() { boss.yes = false; if (!cloud || !account.user || !(window.ONLINE_TEST || ONLINE).admin) return; try { boss.yes = await cloud.admin('me') === true; } catch (e) { /* no button this time */ } if (boss.yes && view === 'pc') $('web').innerHTML = chrome('stock') + stockHead(); if (boss.yes && sheet.open && openSheet && openSheet.of === settingsSheet) reopen(); }
  async function bossLoad() {
    if (boss.busy || !cloud) return; boss.busy = true;
    try { const r = await cloud.admin('look'); boss.all = r.players.map(p => { let g = null; try { g = E.parse(p.data); } catch (e) { /* shown as unreadable */ } return { key: String(p.key), at: p.at, g, odd: p.odd || [], friends: +p.friends || 0, sent: +p.sent || 0, time: p.time || [], last: null }; }); boss.today = String(r.today || ''); boss.pairs = +r.pairs || 0; boss.sent = +r.sent || 0; boss.days = r.days; boss.acts = r.acts || {}; boss.devices = +r.devices || 0; boss.count = +r.count; boss.down = false; boss.on = null; try { let id = '00000000-0000-4000-8000-000000000000'; try { id = JSON.parse(localStorage.getItem('system-game-stats')).id || id; } catch (e) { /* never counted here */ } const saves = boss.all.map(p => ({ key: p.key, at: p.at, time: p.time, name: p.g && p.g.me && p.g.me.name || '', traded: !!p.g && E.traded(p.g) })), [seen, rows] = await Promise.all([cloud.admin('visits', { p_device: id }), cloud.admin('players').catch(() => null)]); boss.on = Heads.now(seen, saves); if (rows) boss.days = Heads.days(rows, saves); } catch (e) { /* the older numbers */ } try { const l = await cloud.admin('last'); for (const p of boss.all) p.last = l[p.key] || null; } catch (e) { /* until last-session.sql ran */ } } catch (e) { boss.down = true; }
    boss.busy = false; if (sheet.open && openSheet && openSheet.of === bossSheet) reopen();
  }
  const bossName = p => p.g && p.g.me ? esc(p.g.me.name) : L('No name yet', '还没取名'), bossAt = at => { const m = Math.max(0, Math.round((Date.now() - new Date(at)) / 60000)); return m < 1 ? L('just now', '刚刚') : m < 60 ? L(`${m} min ago`, `${m} 分钟前`) : m < 2880 ? L(`${Math.floor(m / 60)} h ago`, `${Math.floor(m / 60)} 小时前`) : L(`${Math.floor(m / 1440)} days ago`, `${Math.floor(m / 1440)} 天前`); };
  // Seconds of play, from the time between two saves. The average only counts days they played.
  const bossLong = n => { const m = Math.round(n / 60), h = Math.floor(m / 60); return n > 0 && m < 1 ? L('under 1 min', '不到 1 分钟') : h ? L(`${h} h ${m % 60} min`, `${h} 小时 ${m % 60} 分钟`) : L(`${m} min`, `${m} 分钟`); };
  // The last time they sat down to play, or the time that is still running
  const bossSit = p => [bossOn(p) ? L('This session', '这次玩了') : L('Last session', '上次玩了'), p.last || bossLit(p) ? +(bossLit(p) || p.last).secs > 0 ? bossLong(+(bossLit(p) || p.last).secs) : bossLong(1) : L('Not counted yet', '还没有记录')];
  const bossTime = p => { const l = p.time, now = l.find(t => String(t.date) === boss.today); return { now: now ? +now.secs : 0, avg: l.length ? l.reduce((n, t) => n + +t.secs, 0) / l.length : 0, days: l.length }; };
  const bossDay = date => { const [, m, d] = String(date).split('-'); return `${+d}/${+m}`; };
  const bossRow = (k, v, c = '') => `<div class="bossrow"><span>${k}</span><b class="${c}">${v}</b></div>`;
  /* Signs of a changed save. The game writes down every change of cash, so money that no record explains was put in from outside. A sign is a reason to look, not proof. */
  function bossOdd(p) {
    const g = p.g; if (!g) return [L('This save cannot be read by the game.', '游戏读不出这个存档。')];
    const out = g.weeks.map((x, i) => [x.m, (g.weeks[i + 1] ? g.weeks[i + 1].open : g.cash) - x.open - Object.values(x.k).reduce((a, b) => a + b, 0) + (x.k.other || 0)]).filter(z => z[1] > 100).map(([m, n]) => L(`Week ${m + 1}: ${usd(n)} of cash with no record of where it came from`, `第 ${m + 1} 个星期：有 ${usd(n)} 现金没有来源`));
    for (const o of p.odd) if (+o.day < +o.was) { if (+o.day > 1) out.push(L(`Went back from day ${+o.was} to day ${+o.day}, ${bossAt(o.at)}. An old save was put back.`, `${bossAt(o.at)}从第 ${+o.was} 天变回第 ${+o.day} 天，也就是用回旧存档`)); } else out.push(L(`Jumped from day ${+o.was} to day ${+o.day} in ${+o.secs} seconds, ${bossAt(o.at)}. Moved from another device, or changed.`, `${bossAt(o.at)}用 ${+o.secs} 秒从第 ${+o.was} 天跳到第 ${+o.day} 天，可能是从另一台设备搬过来，或者改过`));
    return out;
  }
  // The best single day of the last 400: how much, and how much of what they had. Up to 30 times leverage can really do this, so it is only shown, never called odd.
  function bossBest(g) { let best = null; g.track.w.forEach((v, i, w) => { if (i && v - w[i - 1] > 1e5 && w[i - 1] > 0) { const c = (v - w[i - 1]) / w[i - 1]; if (!best || c > best.c) best = { d: g.track.from + i - 1, n: v - w[i - 1], c }; } }); return best; }
  // Everything a player can do, with the buttons that mean it. A button that starts with the word and a colon counts too.
  const DOES = () => [
    [L('Food and body', '吃饭和身体'), [[L('Eat at the cafe', '自己去茶餐厅吃'), 'eat'], [L('Order food', '自己叫外卖'), 'order'], [L('Use the kitchen', '用厨房'), 'use-thing:cook'], [L('Automatic meals', '自动吃饭'), 'auto-food'], [L('Swim, piano or bath by hand', '自己游泳、弹琴、泡澡'), 'do-habit use-thing:pool use-thing:piano use-thing:bath'], [L('Automatic swim, piano or bath', '自动游泳、弹琴、泡澡'), 'auto-habit'], [L('Train an ability', '升能力'), 'upgrade'], [L('Save the automatic routine', '保存自动日常'), 'auto-save']]],
    [L('Investing', '投资'), [[L('Buy shares', '买股票'), 'buy'], [L('Sell shares', '卖股票'), 'sell'], [L('Bet on a fall', '做空'), 'short'], [L('Trade the market', '买大盘'), 'idx-open'], [L('Put money in the portfolio', '放钱进投资组合'), 'fund-put'], [L('Build their own ETF mix', '自己配 ETF 组合'), 'fund-own fund-step'], [L('Bank savings plans', '银行定期存款'), 'invest'], [L('Buy shares of friends', '买朋友的股票'), 'peer-buy']]],
    [L('Places', '去哪里'), [[L('Go outside', '出门'), 'use-door'], [L('Go to the bank', '去银行'), 'visit:bank'], [L('Go to the cafe', '去茶餐厅'), 'visit:cafe'], [L('Go to HOM Homes', '去 HOM 地产'), 'visit:agent'], [L('Look at homes online', '上网看房'), 'browse-homes'], [L('Go to Glimmer Labs', '去 GLM 实验室'), 'visit:glm'], [L('Failed experiments', '实验失败品'), 'lab-go'], [L('Buy the portal', '买传送门'), 'portal-buy'], [L('Travel by portal', '使用传送门'), 'portal-go'], [L('Go to the car shop', '去车行'), 'visit:zap']]],
    [L('Work and missions', '工作和任务'), [[L('Work at the cafe', '茶餐厅上班'), 'work'], [L('Bank test', '考银行试'), 'start-trial'], [L('Shift at the bank desk', '银行交易桌上班'), 'desk-start'], [L('Use the drawing tools', '用画图工具'), 'desk-tool'], [L('Ask for inside tips', '打电话问内幕'), 'call-src'], [L('Answer the Night Owl', '回复夜猫'), 'choose'], [L('Pay back the debt', '还债'), 'repay repay-own'], [L('Sleep to the next day', '睡觉过一天'), 'next-sure'], [L('Wait for the evening', '等到晚上'), 'evening-sure']]],
    [L('Exchange', '交易所'), [[L('Go to the exchange', '去交易所'), 'visit:exch'], [L('Take the lift', '搭电梯换楼层'), 'lift'], [L('Try a fund before choosing', '成立前试玩'), 'fund-test'], [L('Start a fund', '成立基金'), 'co-start'], [L('Put the fund on the market', '基金上市'), 'co-list'], [L('Trade a 60-second session', '开市（60 秒）'), 'fund-go'], [L('Put their own money in', '自己加码'), 'fund-add'], [L('Close the fund', '结束基金'), 'co-quit'], [L('Read Vivian', '看 Vivian 消息'), 'open-viv'], [L('Look at the fund market', '看基金市场'), 'open-mk mk-phone mk-see'], [L('Buy a player\'s fund', '买真人基金'), 'mk-buy'], [L('Sell a player\'s fund', '卖真人基金'), 'mk-sell'], [L('Ask what the badges mean', '看徽章说明'), 'rk-guide'], [L('Call about the basement', '打听地下室'), 'croc-call']]],
    [L('Homes and cars', '房子和车'), [[L('Buy a home', '买房'), 'buy-home'], [L('Buy a flat to rent out', '买房出租'), 'buy-let'], [L('Change the home loan', '转贷'), 'refinance'], [L('Sign the electricity contract', '签供电合约'), 'sign-power'], [L('Buy a car or motorcycle', '买车'), 'ride-buy'], [L('Buy clothes', '买衣服'), 'wear-buy'], [L('Hire the detective', '请侦探'), 'sleuth']]],
    [L('Friends and the rest', '朋友和其他'), [[L('Meet people at the cafe', '茶餐厅认识人'), 'meet-pal'], [L('Phone', '电话'), 'open-phone'], [L('Messages to friends', '跟朋友发消息'), 'chat-send'], [L('Look at the rich list', '看排行榜'), 'rich-who phone-rich'], [L('Join the rich list', '上排行榜'), 'board-join'], [L('Achievements', '成就'), 'open-ach'], [L('Look at the clothes shop', '看买衣服网'), 'browse-wear'], [L('Change clothes', '换衣服'), 'wear-on'], [L('Beauty, not open yet', '美容（未开放）'), 'browse-soon'], [L('Sound on or off', '开关音效'), 'sound'], [L('Dark mode', '深色模式'), 'dark'], [L('Another language', '换语言'), 'set-lang lang']]]];
  // [people, times]. People is the most used of its buttons, so never too many.
  function bossUse(keys) { const l = keys.split(' '), hit = Object.keys(boss.acts).filter(k => l.some(x => k === x || (k.startsWith(x + ':') && !boss.acts[x]))); return [Math.max(0, ...hit.map(k => +boss.acts[k][0] || 0)), hit.reduce((n, k) => n + (+boss.acts[k][1] || 0), 0)]; }
  // The button counts miss people (a new phone, counting turned off, a very busy day). What a signed-in player has, their save shows for sure
  const SAVED = { 'portal-buy': g => +!!g.gear.portal, 'buy-let': g => g.lets.length, 'ride-buy': g => g.rides.own.length, 'wear-buy': g => g.wear.own.length, 'wear-on': g => Object.values(g.wear.on).filter(id => id && id !== 'hoodie').length, 'buy-home': g => +!!g.home, 'co-start': g => +!!g.co, 'fund-add': g => ((g.xch || {}).m || []).filter(m => m.k === 'add').length, 'co-quit': g => ((g.xch || {}).m || []).filter(m => m.k === 'end').length, 'mk-buy': g => g.mk ? g.mk.buys.length : 0, 'auto-save': g => +!!g.auto, 'chat-send': (g, p) => p.sent };
  const useSure = ([people, times], keys) => { const f = SAVED[keys.split(' ')[0]]; if (!f) return [people, times]; const l = (boss.all || []).filter(p => p.g).map(p => +f(p.g, p) || 0).filter(n => n > 0); return [Math.max(people, l.length), Math.max(times, l.reduce((a, b) => a + b, 0))]; };
  function bossPlay() {
    const all = Math.max(1, boss.devices), groups = DOES().map(([n, l]) => [n, l.map(([name, keys]) => [name, ...useSure(bossUse(keys), keys)])]), list = groups.flatMap(g => g[1]).sort((a, b) => b[1] - a[1] || b[2] - a[2]), known = (boss.all || []).filter(p => p.g), autos = known.filter(p => p.g.auto && (p.g.auto.food || p.g.auto.drink)).length;
    const table = l => `<table class="bosstab acts num"><thead><tr><th>${L('What', '做什么')}</th><th>${L('People', '人数')}</th><th>${L('Times', '次数')}</th><th>${L('Each', '每人')}</th></tr></thead><tbody>${l.map(([n, p, c]) => `<tr><td>${n}</td><td>${int(p)}</td><td>${int(c)}</td><td>${p ? int(Math.round(c / p)) : 0}</td></tr>`).join('')}</tbody></table>`;
    const split = (key, names) => { const got = names.map(([k, n]) => [n, +(boss.acts[key + ':' + k] || [])[1] || 0]), sum = got.reduce((n, z) => n + z[1], 0); return sum ? got.sort((a, b) => b[1] - a[1]).map(([n, c]) => bossRow(n, Math.round(100 * c / sum) + '% <small class="soft">' + L(`${int(c)} times`, `${int(c)} 次`) + '</small>')).join('') : ''; };
    const picks = [[L('Which share they buy', '买哪支股票'), split('buy', E.COMPANIES.map(k => [k, k]))], [L('Which share they bet against', '做空哪支股票'), split('short', E.COMPANIES.map(k => [k, k]))], [L('Which ability they train', '升哪个能力'), split('upgrade', Object.keys(C.skills).map(k => [k, tr(C.skills[k].name)]))], [L('Which kind of fund they start', '成立哪种基金'), split('co-start', C.firms.map(z => [z.id, tr(z.name)]))], [L('How a session ends', '每个时段开市结果'), split('fund-end', [['up', L('Price went up', '股价上涨')], ['down', L('Price went down', '股价下跌')]])], [L('Which floor of the exchange', '去交易所哪一层'), split('lift', FLOORS().map(([n, name]) => [n, name]))]].filter(z => z[1]);
    const evs = C.events.map(ev => [ev, split('choose', (ev.choices || []).map((c, i) => [ev.id + ':' + i, esc(E.fill(s, tr(c.label)))]))]).filter(z => z[1]);
    return `<p class="soft">${L(`Everybody together over the last 30 days, ${int(boss.devices)} phones and computers. Things that come late in the game are seen by fewer people.`, `最近 30 天所有玩家加起来，${int(boss.devices)} 台设备。后期才有的东西，少人玩到是正常的。`)}</p>` + duo(`<h3>${L('Used by the most people', '最多人做')}</h3>${table(list.slice(0, 8))}`, `<h3>${L('Used by the fewest people', '最少人做')}</h3>${table(list.slice(-8).reverse())}`)
      + `<h3>${L('Everything, by kind', '每件事的次数')}</h3><p>${L(`${autos} of ${known.length} signed-in players let the routine eat for them now.`, `现在 ${known.length} 个有登录的玩家，有 ${autos} 个用自动吃饭。`)}</p><p class="soft">${L('Automatic meals and habits are counted from 23 December.', '自动吃饭和自动日常从 12 月 23 日开始计算。')}</p>` + `<p class="soft">${L('Things a save can prove, like a portal, homes and cars, also count signed-in players whose taps were missed.', '传送门、房子和车这些在存档查得到的东西，漏算的登录玩家也会补上。')}</p>`
      + bossFold(L('Everybody\'s daily routine', '每个人的自动日常设定'), (([set, not]) => set.map(p => `<h4>${bossName(p)}</h4>${autoRows(p.g.auto).join('')}`).join('') + (not.length ? `<p class="soft">${L('Not set: ', '还没设定：')}${not.map(bossName).join(L(', ', '、'))}</p>` : ''))([known.filter(p => autoRows(p.g.auto).length), known.filter(p => !autoRows(p.g.auto).length)])) + bossFold(L('Achievements: how many have it', '成就：多少人拿到'), C.achievements.map(a => [a, known.filter(p => p.g.ach[a.id]).length]).sort((a, b) => b[1] - a[1]).map(([a, n]) => `<div class="bossrow"><span>${esc(tr(a.name))}<small class="soft">${esc(tr(a.text))}</small></span><b class="num">${known.length ? Math.round(100 * n / known.length) : 0}%<small class="soft">${L(`${n} of ${known.length}`, `${n} / ${known.length} 人`)}</small></b><i class="bossfull" style="--w:${known.length ? Math.round(100 * n / known.length) : 0}%"></i></div>`).join('')) + groups.map(([n, l]) => bossFold(n, table(l))).join('')
      + `<h3>${L('What they choose', '他们怎么选')}</h3>${picks.length || evs.length ? picks.map(([n, h]) => bossFold(n, h)).join('') + evs.map(([ev, h]) => bossFold(esc(E.fill(s, tr(ev.text))), h)).join('') : `<p class="soft">${L('Counted from 23 December. Come back in a day or two.', '从 12 月 23 日开始计算，过一两天再来看。')}</p>`}`;
  }
  // One thing to know, in big letters.
  const bossTile = (k, v, sub = '', c = '') => `<div class="bosstile"><small>${k}</small><b class="${c}">${v}</b>${sub ? `<span>${sub}</span>` : ''}</div>`, bossTiles = l => `<div class="bosstiles num">${l.filter(Boolean).join('')}</div>`;
  const bossNav = (act, now, l) => `<div class="bossnav" role="group" aria-label="${L('What to look at', '看什么')}">${l.map(([v, n]) => `<button type="button" data-act="${act}" data-v="${v}" aria-pressed="${now === v}">${n}</button>`).join('')}</div>`;
  const bossFold = (n, h, open) => `<details class="bossfold"${open ? ' open' : ''}><summary>${n}</summary>${h}</details>`;
  // A name, an amount, and how long it is next to the biggest one.
  /* Where the money came from: a ring with every source that won, and under it the ones that lost */
  const SRC = { IDX: ['#2f6fe0', () => L('Index', '大盘指数')], BRD: ['#e2622e', () => 'BRD'], ZAP: ['#e3a008', () => 'ZAP'], GLM: ['#17a34a', () => 'GLM'], HOM: ['#1f7a6d', () => 'HOM'], AUR: ['#b8860b', () => 'AUR'], THR: ['#6b4de6', () => 'THR'], lot: ['#8d1637', () => L('Lottery', '彩票')], old: ['#8fb2ee', () => L('Stocks and index, earlier', '股票和指数（之前）')], desk: ['#0e7490', () => L('Bank trading desk', '银行交易台')], co: ['#a63fd6', () => L('Own fund or company', '自己的基金、公司')], opt: ['#c2410c', () => L('Options', '期权')], dt: ['#65a30d', () => L('Day trades', '日内交易')], peer: ['#0f9d8a', () => L('Funds of other players', '其他玩家基金、公司')], fund: ['#d6407f', () => L('Portfolio', '投资组合')], plan: ['#7d8ba3', () => L('Bank plans, earlier', '银行锁钱方案（之前）')], deposit: ['#64748b', () => planName('deposit')], bond: ['#0891b2', () => planName('bond')], gamble: ['#b45309', () => planName('gamble')], let: ['#c2410c', () => L('Rent from tenants', '收租')], mission: ['#be123c', () => L('Missions', '任务奖金')], event: ['#f472b6', () => L('Things that happened', '突发事件')], gig: ['#94a314', () => L('While you were away', '离线收入')], cafe: ['#8b5e3c', () => L('Work at the cafe', '茶餐厅打工')], test: ['#38bdf8', () => L('Bank test', '银行考试')], lab: ['#475569', () => L('Lab', '实验室')], food: ['#f59e0b', () => L('Food and drinks', '吃饭喝东西')], rent: ['#0369a1', () => L('Rent', '交房租')], power: ['#d9c21a', () => L('Electricity', '电费')], fee: ['#64748b', () => L('Management fee', '物业管理费')], tax: ['#b91c1c', () => L('Wealth tax', '富豪税')], ride: ['#4f46e5', () => L('Cars and motorcycles', '车和摩托车')], wear: ['#ec4899', () => L('Clothes', '买衣服')], tip: ['#0d9488', () => L('Paid on the phone', '打电话找人帮忙')], skill: ['#65a30d', () => L('Skill upgrades', '升级能力')], home: ['#92400e', () => L('Homes and home loan', '房屋买卖和房贷')], debt: ['#7f1d1d', () => L('Debt paid back, with interest', '还债含利息')], other: ['#9ca3af', () => L('Other', '其他')] };
  const srcRing = (parts, mid, sub) => { const all = parts.reduce((n, x) => n + x[1], 0); if (all <= 0) return ''; let a = 0; const R = 78, C2 = 2 * Math.PI * R, many = parts.filter(x => x[1] / all > .004); return `<svg class="srcring" viewBox="0 0 200 200" role="img" aria-label="${esc(many.map(([k, n]) => `${SRC[k][1]()} ${Math.round(100 * n / all)}%`).join(', '))}"><g transform="rotate(-90 100 100)" fill="none" stroke-width="34">${many.map(([k, n]) => { const w = n / all * C2, o = a; a += w; return `<circle cx="100" cy="100" r="${R}" stroke="${SRC[k][0]}" stroke-dasharray="${Math.max(.5, w - (many.length > 1 ? 2.5 : 0)).toFixed(2)} ${C2.toFixed(2)}" stroke-dashoffset="${(-o).toFixed(2)}"/>`; }).join('')}</g><text x="100" y="101" text-anchor="middle" class="srcmid">${mid}</text><text x="100" y="120" text-anchor="middle" class="srcsub">${sub}</text></svg>`; };
  const srcRow = (k, a, b, c = '') => `<div class="srcrow"><i style="background:${SRC[k][0]}" aria-hidden="true"></i><span>${SRC[k][1]()}${c}</span><b class="num">${a}</b><em class="num">${b}</em></div>`;
  const partName = k => k === 'plan' ? L('Bank plans', '银行锁钱方案') : k === 'co' ? L('Own company, change in worth', '自己公司涨跌') : k === 'rest' ? L('Homes and loans', '房子和贷款') : SRC[k][1]();
  const srcPc = x => x < .005 ? '&lt;1%' : Math.round(100 * x) + '%';
  let srcSide = 'in'; // the ring: what came in, or what went out
  const srcTabs = (side = srcSide) => `<div class="seg srcseg">${[['in', L('Profit', '盈')], ['out', L('Loss', '亏')]].map(([k, w]) => `<button type="button" data-act="src-side" data-k="${k}" aria-pressed="${side === k}">${w}</button>`).join('')}</div>`;
  let srcWeek = null; // the week of the ring. null = this week, -1 = the whole life
  const srcBox = g => {
    const now = E.weekOf(g.day), T = E.T.weekDays, first = g.weeks[0].m, all = srcWeek === -1, m = srcWeek === null || srcWeek > now || srcWeek < first ? now : srcWeek, x = E.sources(g, all ? undefined : m) || E.sources(g);
    const turn = (to, word, off) => `<button type="button" data-act="src-week" data-m="${to}" ${off ? 'disabled' : ''}>${word}</button>`, name = (a, b) => L(`Day ${a} to ${b}`, `第 ${a} 至 ${b} 天`);
    return `<div class="months srcweeks">${turn(all ? now : m - 1, L('‹ Before', '‹ 上星期'), !all && m <= first)}<select id="src-week" class="num" aria-label="${L('Choose a week', '选星期')}"><option value="-1" ${all ? 'selected' : ''}>${L('Lifetime', '全部')}</option>${Array.from({ length: now - first + 1 }, (_, i) => now - i).map(i => `<option value="${i}" ${!all && i === m ? 'selected' : ''}>${name(i * T + 1, Math.min(g.day, i * T + T))}</option>`).join('')}</select>${turn(m + 1, L('Next ›', '下星期 ›'), all || m >= now)}</div>${all ? '' : `<button type="button" class="srclife" data-act="src-week" data-m="-1">${L('See the whole life', '看全部日子')}</button>`}${srcView(x, srcSide, all ? g.book : g.book.filter(b => E.weekOf(b.d) === m), g)}`;
  };

  window.SG_RING = (x, side) => srcView(x, side); // a guest's own summary in js/visits.js uses the same picture
  // Tap a line under the ring: every single entry behind it, with its day and time. Shares have no such list, they are in the statement
  const SRCKINDS = { ...Object.fromEntries(['mission', 'event', 'gig', 'lot', 'cafe', 'food', 'rent', 'power', 'fee', 'tax', 'wear', 'tip', 'skill', 'test', 'lab', 'debt', 'let', 'ride', 'desk'].map(k => [k, [k]])), home: ['home', 'loan'] };
  function srcLines(k, book, g, sum) {
    const own = s; s = g; try { const l = book.filter(b => SRCKINDS[k].includes(b.k)).reverse(), kept = l.reduce((n, b) => n + b.n, 0);
      return l.length ? `<ul class="running num srclines">${l.slice(0, 60).map(b => `<li class="deal"><span>${twoLines(b)}<small>${L('Day ', '第 ') + b.d + L('', ' 天')}${b.m > 0 ? ` · ${dateOf(b.m)} ${clockOf(b.m)}` : ''}</small></span><b class="${cls(b.n)}">${bracket(b.n)}</b></li>`).join('')}</ul>${l.length > 60 || ['home', 'ride', 'let'].includes(k) ? '' : kept !== sum ? `<p class="soft">${L('Older ones were not kept one by one.', '较早的没有逐笔记录。')}</p>` : ''}` : `<p class="soft">${L('No single entries were kept for this time.', '这段时间没有逐笔记录。')}</p>`; } finally { s = own; }
  }
  function srcView(x, side, book, g) {
    const out = side === 'out', list = x.list.filter(z => out ? z.n < 0 : z.n > 0).sort((a, b) => Math.abs(b.n) - Math.abs(a.n)), all = list.reduce((n, z) => n + Math.abs(z.n), 0), day = d => L(`day ${d}`, `第 ${d} 天`);
    return `<h3>${out ? L('Where the money went', '钱去了哪里') : L('Where the money came from', '钱从哪里来')}</h3>${srcTabs(side)}${list.length ? `<div class="srcbox">${srcRing(list.map(z => [z.k, Math.abs(z.n)]), brief(all), out ? L('loss', '亏损') : L('profit', '盈利'))}<div>${list.map(z => (row => book && SRCKINDS[z.k] ? `<details class="srcmore"><summary>${row}</summary>${srcLines(z.k, book, g, z.n)}</details>` : row)(srcRow(z.k, srcPc(Math.abs(z.n) / all), signed(z.n), ['old', 'plan'].includes(z.k) ? `<small>${L(`before day ${x.since}, not kept apart`, `第 ${x.since} 天之前，没分开记`)}</small>` : ''))).join('')}<div class="srcrow rest"><i aria-hidden="true"></i><span>${L('Net', '净盈亏')}</span><b></b><em class="num ${cls(x.total)}">${signed(x.total)}</em></div></div></div>` : `<p class="soft">${out ? L('Nothing lost or spent yet.', '目前还没亏过、花过钱。') : L('Nothing earned yet.', '目前还没赚过钱。')}</p>`}<p class="soft">${x.week ? L(`Day ${x.from} to ${x.last}, with what is still invested counted in.`, `第 ${x.from} 至 ${x.last} 天，还没卖出的涨跌也算进去。`) : x.from > 1 ? L(`Kept since ${day(x.from)}. Before that: ${usd(x.start)}.`, `从${day(x.from)}开始有纪录，之前已有 ${usd(x.start)}。`) : L('From day 1 until now, what is still invested counted in.', '从第 1 天算到现在，还没卖出的也算在内。')}</p>`;
  }
  // Everybody together: each player counts the same, so that one rich player does not hide the others
  let srcRule = null; // which version of the rules. Nothing chosen: the newest
  const ruleTabs = v => `<div class="seg srcseg rules3">${[...[...E.RULES].reverse().map((r, i) => [r, i ? 'v' + r : L(`Since v${r}`, `从 v${r} 起`)]), [0, L('Before', '之前')], [-1, L('All', '全部')]].map(([k, n]) => `<button type="button" data-act="src-rule" data-v="${k}" aria-pressed="${v === k}">${n}</button>`).join('')}</div>`;
  function srcAll() {
    const rule = srcRule === null ? E.RULES[E.RULES.length - 1] : srcRule;
    const out = srcSide === 'out', sum = {}, top = {}, l = boss.all.filter(p => p.g && E.traded(p.g)).map(p => (rule < 0 ? E.sources(p.g).list : E.ruleSources(p.g, rule)).filter(z => out ? z.n < 0 : z.n > 0).map(z => ({ k: z.k, n: Math.abs(z.n) }))).filter(w => w.length); if (!l.length) return `<h3>${out ? L('Where players lose money', '玩家的钱去了哪里') : L('How players earn', '玩家靠什么赚钱')}</h3>${ruleTabs(rule)}${srcTabs()}<p class="soft">${rule > 0 ? L('This version has just begun. Nobody has won or lost anything under the new rules yet.', '这个版本刚开始，还没有玩家在新规则下赚亏过。') : L('Nothing yet.', '-')}</p>`;
    for (const w of l) { const all = w.reduce((n, z) => n + z.n, 0), best = [...w].sort((a, b) => b.n - a.n)[0].k; top[best] = (top[best] || 0) + 1; for (const z of w) sum[z.k] = (sum[z.k] || 0) + z.n / all / l.length; }
    const rows = Object.entries(sum).sort((a, b) => b[1] - a[1]); return `<h3>${out ? L('Where players lose money', '玩家的钱去了哪里') : L('How players earn', '玩家靠什么赚钱')}</h3>${ruleTabs(rule)}${srcTabs()}<div class="srcbox">${srcRing(rows, int(l.length), l.length === 1 ? L('player', '位玩家') : L('players', '位玩家'))}<div>${rows.map(([k, n]) => srcRow(k, srcPc(n), top[k] ? L(`main for ${top[k]}`, `${top[k]} 人主力`) : '')).join('')}</div></div><p class="soft">${L('Signed-in players. Everybody counts the same, rich or poor.', '只算有登录的玩家，有钱没钱都算一份。')}${rule > 0 ? L(' Each one is counted from the first time they opened this version.', '每个玩家从第一次打开这个版本开始算。') : rule === 0 ? L(' Everything before this version, earned under the old rules.', '这个版本之前的所有记录，是用旧规则赚的。') : ''}</p>`;
  }
  const bossBars = l => { const top = Math.max(1, ...l.map(z => Math.abs(z[1]))); return `<div class="bossbars num">${l.map(([k, v]) => `<div class="${v < 0 ? 'neg' : ''}"><span>${k}</span><b>${usd(v)}</b><i style="--w:${Math.max(1, Math.round(100 * Math.abs(v) / top))}%"></i></div>`).join('')}</div>`; };
  const zone = () => { const z = Intl.DateTimeFormat().resolvedOptions().timeZone, m = -new Date().getTimezoneOffset(), gmt = 'GMT' + (m ? (m > 0 ? '+' : '−') + Math.floor(Math.abs(m) / 60) + (m % 60 ? ':' + String(Math.abs(m) % 60).padStart(2, '0') : '') : ''); return ({ 'Asia/Hong_Kong': L('Hong Kong time', '香港时间'), 'Europe/London': L('UK time', '英国时间'), 'Asia/Taipei': L('Taiwan time', '台湾时间') }[z] ? { 'Asia/Hong_Kong': L('Hong Kong time', '香港时间'), 'Europe/London': L('UK time', '英国时间'), 'Asia/Taipei': L('Taiwan time', '台湾时间') }[z] + ' ' : '') + `(${gmt})`; };
  const zoneLine = () => `<p class="soft num zoneline">${L('All times are ', '所有时间都是')}${zone()}</p>`;
  const bossWhen = at => { if (!at) return ''; const d = new Date(at), z = n => String(n).padStart(2, '0'); return `${d.getDate()}/${d.getMonth() + 1} ${z(d.getHours())}:${z(d.getMinutes())}`; };
  // The last shifts, newest first. Shifts from before the notes: the pay from the book, and the last five results.
  function bossShifts(g) {
    const l = [...(g.desk.shifts || [])], seen = new Set(l.map(x => x.d)), old = g.book.filter(b => b.k === 'desk' && !seen.has(b.d)), res = (g.desk.recent || []).slice(0, Math.max(0, (g.desk.recent || []).length - l.length));
    return old.map((b, i) => ({ d: b.d, g: b.n, p: res[res.length - (old.length - i)] })).concat(l).reverse().sort((a, b) => b.d - a.d).slice(0, 7);
  }
  const bossOf = (n, of) => L(`${n} of ${of}`, `${n} / ${of}`);
  function bossHas(g) {
    const home = C.homes.find(h => h.id === g.home), stocks = E.TICKERS.reduce((n, k) => n + E.posValue(g, k), 0) + E.idxValue(g), lets = g.lets.reduce((n, id) => n + C.homes.find(h => h.id === id).price * 100, 0);
    return [[L('Cash', '现金'), g.cash], [L('Stocks and index', '股票和大盘'), stocks], [L('Portfolio', '投资组合'), g.fund ? g.fund.v : 0], [L('Bank plans', '银行定期存款'), E.locked(g)], [L('Own home', '自己的房子'), home ? home.price * 100 : 0], [L('Homes rented out', '出租的房子'), lets], [L('Company', '公司'), E.coValue(g)], [L('Shares of friends', '朋友股票'), E.peerValue(g)], [L('Fund investments', '基金投资'), E.mkValue(g)], [L('Options', '期权'), E.optValue(g)], [L('Day trades', '日内交易'), E.dtValue(g)], [L('Car loan', '车贷'), -E.rideOwe(g)], [L('Home loan', '房贷'), g.mort ? -g.mort.loan : 0], [L('Debt', '债务'), -g.debt]].filter(z => z[1]).sort((a, b) => b[1] - a[1]);
  }
  // Long lists show ten. The button brings the next ten
  const ten = (rows, tag = 'div') => `<${tag} class="ten">${rows.join('')}</${tag}>`, tenMore = n => n > 10 ? `<button type="button" class="btn line2 tenmore" data-act="more-ten">${L(`Show more (${n - 10})`, `显示更多（还有 ${n - 10} 个）`)}</button>` : '';
  // Friends and conversations. The server only gives what both of them agreed to, from that moment on
  const talks = {};
  async function askTalks(k) { if (!cloud || talks[k] && (talks[k].busy || Date.now() - talks[k].at < 30000)) return; talks[k] = { ...talks[k], busy: true, at: Date.now() }; try { talks[k] = { at: Date.now(), r: await cloud.admin('talks', { p_key: k }) }; } catch (e) { talks[k] = { at: Date.now(), bad: e.status === 404 && e.code === 'PGRST202' ? 2 : 1 }; }
    const box = n => sheet.querySelector('[data-talk="' + n + '"]'), p = (boss.all || []).find(q => q.key === k); if (sheet.open && openSheet && openSheet.of === bossSheet && boss.who === k && p) for (const [n, f] of [['f', talkFriends], ['m', talkBoxes]]) if (box(n)) box(n).outerHTML = f(p); }
  const talkWrap = (p, n, f) => { if (p.two) return `<p class="soft">${L('Friends belong to life 1.', '朋友属于人生 1。')}</p>`; const t = talks[p.key]; return `<div data-talk="${n}">${!t || t.busy && !t.r ? `<p class="soft">${L('One moment', '等一下')}</p>` : t.bad ? `<p class="soft">${t.bad === 2 ? L('Run messages.sql first.', '要先运行 messages.sql。') : L('No connection. Try again later.', '连不上线，晚点再试。')}</p>` : f(t.r) + (+t.r.waiting > 0 ? `<p class="soft">${L(`${int(+t.r.waiting)} more: not shown until both said OK.`, `${int(+t.r.waiting)} 位朋友还没双方按明白，不显示。`)}</p>` : '')}</div>`; };
  const talkFriends = p => talkWrap(p, 'f', r => r.friends.map(f => bossRow(esc(f.name), L(`${f.msgs.length} messages`, `${f.msgs.length} 条消息`))).join('') || (+r.waiting > 0 ? '' : `<p class="soft">${L('No friends yet.', '还没有朋友。')}</p>`));
  const talkBoxes = p => talkWrap(p, 'm', r => r.friends.filter(f => f.msgs.length).map(f => `<h4>${L('With ', '和 ')}${esc(f.name)}</h4><div class="chatmsgs bosstalk">${f.msgs.map(m => `<p class="${m.me ? 'mine' : ''}"><span>${esc(m.body)}</span><small class="num">${bossWhen(m.at)}</small></p>`).join('')}</div>`).join('') || `<p class="soft">${r.agreed && r.friends.length ? L('No messages yet.', '还没发过消息。') : L('Shows up here once the player and a friend both tapped OK on the notice.', '他和朋友都按了“明白，继续”之后，才会在这里看到。')}</p>`);
  // A tile that opens, over the whole width
  const bossMore = (k, v, h) => `<details class="bosstile more"><summary><small>${k}</small><b>${v}</b></summary><div class="in">${h}</div></details>`;
  const autoRows = au => !au ? [] : [[L('Meal', '吃饭'), au.food], [L('Drink', '饮料'), au.drink]].filter(z => z[1]).map(([n, id]) => { const x = C.food.find(f => f.id === id); return x ? bossRow(n, `${tr(x.name)} <small class="soft">${usd(x.price * 100)}</small>`) : ''; })
    .concat([['pool', L('Swim', '游泳')], ['piano', L('Piano', '弹琴')], ['bath', L('Bath', '泡澡')]].filter(z => au[z[0]] > 0).map(([k, n]) => bossRow(n, L(`${int(au[k])} a day`, `每天 ${int(au[k])} 次`))));
  // What they wear and use now
  function bossWears(g) {
    const own = s; let line = ''; s = g; try { line = lookLine(); } finally { s = own; }
    const on = g.wear.on, hue = id => E.wearHue(g, id), sex = g.me && g.me.look === 'f' ? 'f' : 'm', name = id => { const x = id && E.wearOf(id); return x ? tr(x.name) + (x.hue === undefined ? '' : ` <small class="soft">${HUES()[hue(id)]}</small>`) : ''; }, ride = C.rides.find(r => r.id === g.rides.use), more = g.rides.own.filter(id => id !== g.rides.use).map(id => C.rides.find(r => r.id === id)).filter(Boolean).map(r => tr(r.name));
    const none = `<span class="soft">${L('None', '没有')}</span>`, rows = [[L('Clothes', '衣服'), name(on.top)], [L('Hat', '帽子'), name(on.hat)], [L('Extra', '配件'), name(on.ext)], [L('Shoes', '鞋子'), on.shoe ? name(on.shoe) + (on.sole ? `<small class="soft">, ${tr(E.wearOf(on.sole).name)}</small>` : '') : ''],
      [L('Vehicle in use', '正在用的车'), ride ? tr(ride.name) : ''], [L('Other vehicles', '其他车'), more.join(L(', ', '、'))], [L('Portal', '传送门'), g.gear.portal ? L('Bought', '买了') : ''], [L('Picture', '头像'), [on.frame, on.edge, on.bg].filter(Boolean).map(id => tr(E.wearOf(id).name)).join(L(', ', '、'))], [L('Page background', '页面背景'), name(on.page)]];
    return `<h3>${L('Wearing and using now', '现在穿的、用的')}</h3><div class="bossfit"><div class="fig is-${sex}">${model(on, undefined, hue)}</div>${facePic(line)}</div>${rows.map(([k, v]) => bossRow(k, v || none)).join('')}`;
  }
  const BOSSTABS = {
    // The exchange: their fund, every session, the money in and out, and what they bought of other players
    exch(p, g) {
      const c = g.co, x = g.xch || { r: [], m: [] }, live = c && c.st === 'live', px = live ? Math.round(E.fundPx(c) * 100) : 0, n = live ? c.n || 0 : 0, mates = (boss.all || []).filter(q => q.g && E.coLive(q.g)).map(q => ({ id: q.key, price: Math.round(E.fundPx(q.g.co) * 100), rounds: q.g.co.n || 0 })), top = Ranks.first(mates), rk = !live ? 'new' : top && top.id === p.key ? 'legend' : Ranks.of(px, n), rounds = [...x.r].reverse(), moves = [...x.m].reverse(), buys = g.mk ? g.mk.buys : [], h = live ? (c.h || []).map(z => z[3]) : [], up = rounds.filter(r => r.mv > 0).length, avg = k => rounds.length ? rounds.reduce((a, r) => a + r[k], 0) / rounds.length : 0, pct = v => (v < 0 ? '-' : '+') + Math.abs(v * 100).toFixed(1) + '%';
      const K = { start: L('Started a fund', '成立基金'), list: L('Listed it, money raised', '上市募资'), add: L('Put in more money', '自己加码'), offer: L('Sold shares to a buyer', '卖一部分给买家'), pay: L('Paid out by the board', '董事会发放'), end: L('Closed the fund', '结束基金'), buy: L('Bought ', '买进 '), sell: L('Sold ', '卖出 ') };
      const none = `<p class="soft">${L('Nothing yet.', '暂时没有。')}</p>`, day = d => L('Day ', '第 ') + d + L('', ' 天');
      return (c ? `<div class="rkhero rk-${rk} bossfund">${Ranks.chip(rk, 128, n)}<span><small>${live ? RKN[rk] : c.st === 'book' ? L('Taking orders', '募股中') : L('Not listed yet', '尚未上市')}</small><h3>${esc(c.name)}</h3><small>${tr(firmOf(c.kind).name)}${live ? L(', ', '，') + RKT[rk] : ''}</small></span>${live ? `<span class="r num"><b>${mkPx(px)}</b><small>${L(`${n} sessions`, `开了 ${n} 个时段`)}</small></span>` : ''}</div>` : `<div class="bossodd"><b>${L('No fund yet', '还没有基金')}</b><p>${L(`The exchange opens at ${usd(E.T.co.from)}. This page fills by itself when they start one.`, `身家达到 ${usd(E.T.co.from)} 才能进交易所。成立基金后，这页会自动出现数据。`)}</p></div>`)
        + bossTiles([bossTile(L('Own shares, worth', '自己持股价值'), usd(E.coValue(g)), c ? L(`${E.coPart(c)}% of the fund`, `占基金 ${E.coPart(c)}%`) : ''), bossTile(L('Won or lost on it', '基金损益'), c ? signed(E.coValue(g) + c.took - c.put) : '-', c ? L(`Put in ${usd(c.put)}`, `投入 ${usd(c.put)}`) : '', c ? cls(E.coValue(g) + c.took - c.put) : ''), bossTile(L('Average session', '平均每个时段'), rounds.length ? pct(avg('me')) : '-', rounds.length ? L(`${up} of ${rounds.length} went up`, `${rounds.length} 个时段有 ${up} 个上涨`) : '', cls(avg('me'))), bossTile(L('In other funds', '持有其他基金'), usd(E.mkValue(g)), L(`${buys.length} now`, `目前 ${buys.length} 档`))])
        + duo(`${h.length > 1 ? `<h3>${L('Share price', '股价')}</h3>${coLine([1e4, ...h])}` : ''}<h3>${L('Every session', '每个时段开市')}</h3>${zoneLine()}${rounds.length ? `<table class="bosstab num"><thead><tr><th>${L('Day', '日期')}</th><th>${L('Result', '成绩')}</th><th>${L('Price', '股价')}</th><th>${L('Badge', '徽章')}</th></tr></thead>${ten(rounds.map((r, i) => `<tr><td>${day(r.d)}${r.at ? `<small>${bossWhen(r.at)}</small>` : ''}</td><td class="${cls(r.me)}">${pct(r.me)}</td><td>${mkPx(r.px)}<small class="${cls(r.mv)}">${pct(r.mv)}</small></td><td>${Ranks.chip(Ranks.of(r.px, Math.max(0, n - i)), 44, Math.max(0, n - i))}</td></tr>`), 'tbody')}</table>${tenMore(rounds.length)}` : none}`,
          `<h3>${L('Holds now', '目前持有')}</h3>${buys.length ? ten(buys.map(b => bossRow(`${esc(b.firm)}<small class="soft"> ${esc(b.name)}, ${day(b.day)}</small>`, usd(b.cost)))) + tenMore(buys.length) : none}<h3>${L('Money in and out', '资金进出')}</h3>${moves.length ? ten(moves.map(m => bossRow(`${K[m.k]}${m.f ? esc(m.f) : ''}<small class="soft"> ${day(m.d)}${m.at ? L(', ', '，') + bossWhen(m.at) : ''}</small>`, `${usd(m.c)}${m.w === undefined ? '' : `<small class="${cls(m.w)}"> ${signed(m.w)}</small>`}`))) + tenMore(moves.length) : none}<h3>${L('Basement', '地下室')}</h3><p class="soft">${L('Opens with 20 registered players. Their side, stake and result will be here.', '满 20 位注册玩家才开放。到时会看到他选哪边、投入多少和结果。')}</p>${g.sectors && g.sectors.length ? bossRow(L('Free tests before choosing', '成立前的试玩'), g.sectors.map(v => (v > 0 ? '+' : '') + v + '%').join(L(', ', '、'))) : ''}<p class="soft">${L('Sessions and money are written down from 24 December.', '每个时段成绩和资金进出从 12 月 24 日开始记录。')}</p>`);
    },
    sum(p, g) {
      const w = E.worth(g), day = E.made(g) - (g.eve || E.made(g)), track = [...g.track.w.slice(-60), E.made(g)], odd = bossOdd(p), home = C.homes.find(h => h.id === g.home), t = bossTime(p);
      return `<div class="bosshero num"><small>${L('Total worth', '总身家')}</small><b>${usd(w)}</b><span class="${cls(day)}">${L('Today ', '今天 ')}${signed(day)}</span></div>` + duo(`${coLine(track)}<p class="soft">${L(`Last ${track.length} days, debt paid back counted in`, `最近 ${track.length} 天，已算进还掉的债`)}</p>`,
        bossTiles([g.job ? bossTile(L('Bank rank', '银行职级'), bossOf(g.desk.rank + 1, C.desk.ranks.length), tr(C.desk.ranks[g.desk.rank])) : bossTile(L('Bank rank', '银行职级'), L('No job yet', '还没有工作')), bossTile(L('Credit rating', '信用评级'), E.grade(g)), bossTile(L('Home', '家'), home ? tr(home.name) : L('Rented room', '租屋')), p.two ? bossTile(L('Last saved', '上次存档'), bossAt(p.at)) : boss.today ? bossTile(L('Played today', '今天玩了'), bossLong(t.now), L(`Average ${bossLong(t.avg)} a day`, `平均每天 ${bossLong(t.avg)}`)) : bossTile(L('Friends', '朋友'), int(p.friends))]))
        + `<div class="bossodd${odd.length ? ' bad' : ''}"><b>${odd.length ? L('Worth a look', '值得看一下') : L('No sign of cheating found', '没有发现作弊跡象')}</b>${ten(odd.map(x => `<p>${x}</p>`))}${tenMore(odd.length)}</div>${srcBox(g)}<h3>${L('Where the money is', '钱在哪里')}</h3>${bossBars(bossHas(g))}`;
    },
    // Exactly the page the player reads in their own bank: the same function draws it, with their save in place of yours.
    paper(p, g) { const own = s; s = g; try { return `<div class="ktabs banktabs" role="group">${[['ring', L('Profit and loss', '盈亏')], ['paper', L('Weekly statement', '每周账单')]].map(([k, n]) => `<button type="button" data-act="boss-paper" data-v="${k}" aria-pressed="${(boss.page || 'ring') === k}">${n}</button>`).join('')}</div>` + ((boss.page || 'ring') === 'ring' ? srcBox(g) : paperPage(boss.week, 'boss-week')); } finally { s = own; } },
    // The bank test: how it goes now, and the last three. The same picture the player sees
    test(g) {
      const tr1 = g.desk.trial, old = [...(g.desk.tests || [])].reverse(), T = E.T, paid = g.book.filter(b => b.k === 'test' && b.n < 0).length, pc = (v, z) => `${v > 0 ? '+' : ''}${(v / z * 100).toFixed(1)}%`;
      const facts = (l, z, end) => `<p class="soft num testfacts"><span>${end ? L('Result ', '结果 ') : L('Now ', '目前 ')}<b class="${cls(l[l.length - 1])}">${pc(l[l.length - 1], z)}</b></span><span>${L('Best ', '最高 ')}${pc(Math.max(...l), z)}</span><span>${L('Lowest ', '最低 ')}${pc(Math.min(...l), z)}</span><span>${L(`${l.length - 1} rounds`, `猜了 ${l.length - 1} 次`)}</span></p>`;
      const now = tr1 ? `<p><b>${L(`Taking it now: day ${T.trialDays - (tr1.end - g.day)} of ${T.trialDays}`, `正在考：第 ${T.trialDays - (tr1.end - g.day)} 天，共 ${T.trialDays} 天`)}</b></p><div class="testpic">${trialChart(tr1.line, E.deskSize(g))}</div>${facts(tr1.line, E.deskSize(g))}` : '', END = { pass: L('Passed, hired', '合格，录取了'), drop: L('Hit the floor, failed', '碰到底线，不合格'), late: L('Out of time, failed', '时间到，没达标') };
      const past = old.map(x => bossFold(`${END[x.s]} <small class="soft num">${L(`Day ${x.f} to ${x.d}`, `第 ${x.f} 至 ${x.d} 天`)}${x.at ? ', ' + bossWhen(x.at) : ''}</small>`, `<div class="testpic">${trialChart(x.l, x.z)}</div>${facts(x.l, x.z, true)}`, !tr1 && x === old[0])).join('');
      const lost = Math.max(0, paid - old.length - (tr1 ? 1 : 0)); // tests from before the lines were kept
      return `<h3>${L('Bank test', '银行考试')}</h3>${now}${past}${lost ? `<p class="soft">${L(`Took it ${lost} times before, the line was not kept then.`, `考过 ${lost} 次，之前的走势没有记下。`)}</p>` : now || past ? '' : `<p class="soft">${L('Not taken yet.', '还没考过。')}</p>`}`;
    },
    bank(p, g) {
      const runs = bossShifts(g), moves = [...(g.desk.moves || [])].reverse(), ups = moves.filter(m => m.up).length, won = runs.filter(r => r.p !== undefined);
      const x = E.statement(g, E.weekOf(g.day)), pay = [...(x.got || []), ...(x.spent || [])].filter(z => z.k === 'desk').reduce((n, z) => n + z.n, 0), best = bossBest(g), of = C.desk.ranks.length, at = g.job ? g.desk.rank + 1 : 0;
      return duo(`<div class="bossrank"><small>${L('Job at the bank', '银行职位')}</small><b>${g.job ? L('Rank ', '第 ') + bossOf(at, of) + L('', ' 级') : L('No job yet', '还没有工作')}</b><div class="steps" aria-hidden="true">${C.desk.ranks.map((_, i) => `<i class="${i < at ? 'on' : ''}"></i>`).join('')}</div><span>${g.job ? tr(C.desk.ranks[g.desk.rank]) : ''}</span></div>${bossTiles([bossTile(L('Times promoted', '升职次数'), int(ups), '', ups ? 'up' : ''), bossTile(L('Times demoted', '降职次数'), int(moves.length - ups), '', moves.length > ups ? 'down' : ''), bossTile(L('Average result', '平均每次赚赔'), won.length ? signed(Math.round(won.reduce((n, r) => n + r.p, 0) / won.length)) : '-', won.length ? L(`last ${won.length} times at work`, `最近 ${won.length} 次上班`) : ''), bossTile(L('Bank pay this week', '这星期银行工资'), usd(pay))])}
        ${g.job && !(g.desk.tests || []).length ? '' : BOSSTABS.test(g)}<h3>${L('Promoted and demoted', '升职和降职')}</h3>${ten(moves.map(m => `<div class="bossmove"><i class="${m.up ? 'up' : 'down'}" aria-hidden="true">${m.up ? '▲' : '▼'}</i><span><b>${m.up ? L('Up to rank ', '升到第 ') : L('Down to rank ', '降到第 ')}${bossOf(m.r + 1, of)}${L('', ' 级')}</b><small>${tr(C.desk.ranks[m.r])}${m.idle ? L(', stayed away from work', '，太久没上班') : ''}</small></span><span class="when num"><b>${bossWhen(m.at)}</b><small>${L('Day ', '第 ') + m.d + L('', ' 天')}</small></span></div>`))}${tenMore(moves.length)}<p class="soft">${moves.length ? L('Counted from 23 December.', '从 12 月 23 日开始记录。') : L('Nothing yet. Counted from 23 December.', '暂时没有。从 12 月 23 日开始记录。')}</p>`,
        `<h3>${L('Each time at work', '每次上班')}</h3>${zoneLine()}${runs.length ? `<table class="bosstab num"><thead><tr><th>${L('Day', '日子')}</th><th>${L('Result', '赚赔')}</th><th>${L('Place', '名次')}</th><th>${L('Pay', '工资')}</th></tr></thead><tbody>${runs.map(r => `<tr><td>${L('Day ', '第 ') + r.d + L('', ' 天')}${r.at ? `<small>${bossWhen(r.at)}</small>` : ''}</td><td class="${cls(r.p || 0)}">${r.p === undefined ? '-' : signed(r.p)}</td><td>${r.n || '-'}</td><td>${usd(r.g)}</td></tr>`).join('')}</tbody></table>` : `<p class="soft">${L('Nothing yet.', '目前没有。')}</p>`}
        <h3>${L('Bank account', '银行账户')}</h3>${bossRow(L('Credit rating', '信用评级'), E.grade(g))}${bossRow(L('Bank plans', '银行定期存款'), usd(E.locked(g)))}${bossRow(L('Home loan', '房贷'), usd(g.mort ? g.mort.loan : 0))}${bossRow(L('Debt', '债务'), usd(g.debt))}${best ? bossRow(L(`Best day: day ${best.d}`, `赚最多那天：第 ${best.d} 天`), `${signed(best.n)} (+${Math.round(best.c * 100)}%)`, 'up') : ''}`);
    },
    life(p, g) {
      if (!p.two) askTalks(p.key);
      const t = bossTime(p), au = g.auto, meals = au && (au.food || au.drink), cups = C.achievements.filter(a => g.ach[a.id]).sort((a, b) => g.ach[b.id] - g.ach[a.id]), left = C.achievements.filter(a => !g.ach[a.id]);
      const cup = a => `<div class="bossrow"><span>${esc(tr(a.name))}<small class="soft">${esc(tr(a.text))}</small></span><b>${g.ach[a.id] ? L('Day ' + g.ach[a.id], '第 ' + g.ach[a.id] + ' 天') : '-'}</b></div>`;
      return (boss.today ? `<h3>${L('Time played', '游玩时间')}</h3>${p.time.length ? `${bossRow(L('Average on days they play', '有玩的日子平均玩多久'), bossLong(t.avg))}${bossRow(L('Days played, last 30 days', '最近 30 天有几天玩'), int(t.days))}<table class="bosstab num"><thead><tr><th>${L('Date', '日期')}</th><th>${L('Time', '时间')}</th><th>${L('Visits', '上线次数')}</th></tr></thead><tbody>${p.time.slice(0, 7).map(z => `<tr><td>${bossDay(z.date)}</td><td>${bossLong(+z.secs)}</td><td>${int(+z.visits)}</td></tr>`).join('')}</tbody></table>` : ''}<p class="soft">${L('About right, counted from 23 December. Over 5 minutes without doing anything is not counted.', '大约的数字，从 12 月 23 日开始计算。超过 5 分钟没有动作就不算。')}</p>` : '') + `<div class="bosstiles num">${bossMore(L('Friends', '朋友'), int(p.friends), talkFriends(p))}${bossMore(L('Messages, 30 days', '30 天消息'), int(p.sent), talkBoxes(p))}`
        + bossMore(L('Meals', '吃饭'), meals ? L('Automatic', '自动') : L('By hand', '自己吃'), autoRows(au).join('') || `<p class="soft">${L('No daily routine set.', '还没设定每日日常。')}</p>`)
        + bossMore(L('Achievements', '成就'), cups.length + '/' + C.achievements.length, `${cups.map(cup).join('')}${left.length ? `<h4>${L('Not yet', '还没拿到')}</h4>${left.map(cup).join('')}` : ''}`) + `</div>`
        + duo(bossWears(g), `<h3>${L('Abilities', '能力')}</h3>${Object.keys(C.skills).map(k => bossRow(tr(C.skills[k].name), g.skills[k] + L('', ' 级'))).join('')}${Object.keys(C.traits).map(k => bossRow(tr(C.traits[k].name), E.traitLevel(g, k) + L('', ' 级'))).join('')}`);
    } };
  // How many people came each day: the newest on the right.
  function bossDays() {
    const l = boss.days.slice(0, 7).reverse(), top = Math.max(1, ...l.map(d => +d.people)); if (!l.length) return `<p class="soft">${L('Nothing yet.', '目前没有。')}</p>`;
    return `<div class="bosscols num" role="group" aria-label="${L('People each day', '每天多少人玩')}">${l.map(d => `<button type="button" data-hours="${esc(d.date)}" aria-pressed="false"><b>${int(+d.people)}</b><i style="--h:${Math.max(3, Math.round(100 * d.people / top))}%"></i><small>${bossDay(d.date)}</small></button>`).join('')}</div><p class="soft">${L('Tap a day to see it hour by hour.', '点一天，看那天每小时多少人玩。')}</p><div data-hourbox></div>`
      + `<h3>${L('Exact numbers', '详细数字')}</h3><table class="bosstab num"><thead><tr><th>${L('Date', '日期')}</th><th>${L('People', '人数')}</th><th>${L('New', '新玩家')}</th><th>${L('Guests', '没登录')}</th><th>${L('Minutes', '分钟')}</th></tr></thead><tbody class="five">${boss.days.map(d => `<tr data-hours="${esc(d.date)}"><td>${bossDay(d.date)}</td><td>${int(+d.people)}</td><td>${int(+d.fresh)}</td><td>${int(+d.guests)}</td><td>${int(Math.round(+d.minutes))}</td></tr>`).join('')}</tbody></table>${boss.days.length > 5 ? `<button type="button" class="btn line2 tenmore" data-act="more-all">${L(`Show all ${boss.days.length} days`, `显示全部 ${boss.days.length} 天`)}</button>` : ''}<p class="soft">${L('One name counts as one person, on any phone or computer, from the first trade on. You count too. The day changes at midnight in the UK. Minutes: the average.', '一个名字算一个人，换手机换电脑都一样，买卖过才算，你自己也算在内。英国时间半夜十二点换日。分钟是平均数。')}</p>`;
  }
  // The lights of the players, asked every second while the page is open. Somebody on an old version sends none: then the last save has to do
  const bossLit = p => { const x = (boss.lit || {})[p.key]; return x && x.beat && (x.st !== 'off' || new Date(p.at) - new Date(x.beat) < 90000) ? x : null; };
  const bossByLight = () => { const n = p => !bossOn(p) ? 2 : bossIdle(p) ? 1 : 0; return [...boss.all].sort((a, b) => n(a) - n(b) || new Date(bossLast(b)) - new Date(bossLast(a))); }; // playing first, then open, then who was here last
  const bossMood = p => { const w = bossOn(p) && { on: L('Online', '在线'), hide: L('Invisible', '隐身'), busy: L('Do not disturb', '请勿打扰'), idle: L('Away', '离开') }[(bossLit(p) || {}).mood]; return w ? `<i class="bossmood m-${bossLit(p).mood}">${w}</i>` : ''; }; // the status they chose. Friends see an invisible one as offline, the owner does not
  const bossDev = p => { let x = (boss.lit || {})[p.key]; if (!x || !x.dev) x = window.SG_MET && p.g && p.g.me && window.SG_MET(p.g.me.name); if (!x || !x.dev) return ''; const d = { phone: L('Phone', '手机'), pc: L('Computer', '电脑'), 'Android tablet': L('Android tablet', 'Android 平板'), Windows: L('Windows PC', 'Windows 电脑'), Linux: L('Linux PC', 'Linux 电脑'), Other: L('Other device', '其他') }[x.dev] || String(x.dev); return `<span class="bossdev">${esc(d)}${L(', ', '，')}${{ yue: L('Cantonese', '广东话'), tw: L('Chinese (Taiwan)', '台湾中文'), cn: L('Chinese (Simplified)', '简体中文'), en: L('English', '英文') }[x.lang] || esc(String(x.lang || ''))}</span>`; };
  window.SG_SEEN = name => { const p = boss.all && boss.all.find(q => q.g && q.g.me && q.g.me.name === name); return p ? { on: bossOn(p), ago: (Date.now() - new Date(bossLast(p))) / 1000 } : null; };
  let litBusy = false, guestAt = 0; setInterval(async () => { if (litBusy || boss.noLit || !cloud || !boss.all || !sheet.open || !openSheet || openSheet.of !== bossSheet || document.visibilityState !== 'visible') return; litBusy = true;
    const now = () => JSON.stringify([boss.guests, boss.all.map(p => [bossOn(p), (bossLit(p) || {}).st, (bossLit(p) || {}).mood])]);
    try { const was = now(); if (Date.now() - guestAt > 15000 && window.SG_GUESTS) { guestAt = Date.now(); window.SG_GUESTS(cloud).then(n => { boss.guests = n; }, () => {}); } const r = await cloud.admin('here'); boss.lit = r || {}; if (boss.told !== now() || was !== now()) { boss.told = now(); if (sheet.querySelector('[data-visits]')) document.dispatchEvent(new Event('sg-lights')); else if (!sheet.contains(document.activeElement && document.activeElement.closest('input, textarea, select'))) reopen(); } } catch (e) { if (e.status === 404) boss.noLit = true; } litBusy = false; }, 1000);
  const bossOn = p => { const x = bossLit(p); return x ? x.st !== 'off' : bossSaved(p); }, bossIdle = p => (bossLit(p) || {}).st === 'idle', bossLast = p => { const x = bossLit(p); return x ? new Date(Math.max(new Date(x.beat), new Date(p.at))) : p.at; }, bossSaved = p => Date.now() - new Date(p.at) <= 120000, bossNow = () => boss.all.filter(bossOn).length; // no light, an old version: saved in the last 2 minutes
  // The version of the game somebody has: from the last save or the last sign of life, whichever is newer
  const bossVerOf = p => Math.max(+(p.g && p.g.ver) || 0, +((window.SG_MET && p.g && p.g.me && window.SG_MET(p.g.me.name)) || {}).ver || 0), bossVer = p => { const v = bossVerOf(p); return `<i class="gamever${v >= (window.SG_VER || 0) ? ' new' : ''}">${v ? 'v' + v : L('before v268', 'v268 之前')}</i>`; };
  const bossVers = () => { const up = boss.all.filter(p => bossVerOf(p) >= (window.SG_VER || 0)).length; return `<p class="soft num bossvers">${L(`Newest v${window.SG_VER}: ${up} have it, ${boss.all.length - up} not yet`, `最新 v${window.SG_VER}：${up} 个已更新，${boss.all.length - up} 个还没`)}</p>`; };
  // How long somebody has left it open: from the last sign of life, which stops as soon as he is away (5 minutes untouched, or another window on a computer)
  const idleFor = t => L('Idle ', '挂机 ') + bossLong(Math.max(1, (Date.now() - t) / 1000));
  setInterval(() => { if (sheet.open) for (const n of sheet.querySelectorAll('[data-idle]')) { const w = idleFor(+n.dataset.idle); if (n.textContent !== w) n.textContent = w; } }, 5000);
  const bossWho = p => { const day = p.g ? E.made(p.g) - (p.g.eve || E.made(p.g)) : 0, t = bossTime(p); return `<button type="button" class="bosscard${bossOn(p) ? ' on' : ''}" data-act="boss-who" data-k="${esc(p.key)}"><span class="top"><b>${bossName(p)}${bossVer(p)}</b><b class="num">${p.g ? usd(E.worth(p.g)) : '?'}</b></span><span class="low"><span>${p.g ? L('Day ', '第 ') + p.g.day + L('', ' 天') + L(', ', '，') : ''}${bossOn(p) ? `<span class="bosson${bossIdle(p) ? ' idle' : ''}"${bossIdle(p) ? ` data-idle="${+new Date(bossLit(p).beat)}"` : ''}>${bossIdle(p) ? idleFor(+new Date(bossLit(p).beat)) : L('Playing now', '正在玩')}</span>${bossMood(p)}` : bossAt(bossLast(p))}</span>${p.g ? `<span class="num ${cls(day)}">${signed(day)}</span>` : ''}</span>${boss.today ? `<span class="low"><span>${bossSit(p).join(L(': ', '：'))}</span>${bossDev(p)}</span>` : ''}${boss.today ? `<span class="low bosstime">${p.time.length ? `<span>${L(`Played today: ${bossLong(t.now)}`, `今天玩：${bossLong(t.now)}`)}</span><span>${L(`Average a day: ${bossLong(t.avg)}`, `平均每天：${bossLong(t.avg)}`)}</span>` : `<span>${L('Play time: not counted yet', '游玩时间：还没有记录')}</span>`}</span>` : ''}${bossOdd(p).length ? `<em class="bossflag">${L('Worth a look', '值得看一下')}</em>` : ''}</button>`; };
  const bossHome = () => { const now = boss.days[0], seven = boss.days.slice(0, 7), heads = seven.reduce((n, d) => n + +d.people, 0), week = heads ? seven.reduce((n, d) => n + +d.people * +d.minutes, 0) / heads : 0, flags = boss.all.filter(p => bossOdd(p).length); const mine = boss.days.find(d => String(d.date) === boss.today), signed = mine ? +mine.people - +mine.guests : 0; return bossTiles([bossTile(L('Registered players today', '今天有登录的玩家'), int(signed), L(`${int(boss.count)} registered in all`, `一共注册了 ${int(boss.count)} 个`)), now ? bossTile(L('Played on ', '玩过的人，') + bossDay(now.date), int(+now.people), L(`${int(+now.fresh)} new`, `${int(+now.fresh)} 个新玩家`)) : '', bossTile(L('Playing now', '目前在线'), int(bossNow() + (boss.guests || 0)), L(`${bossNow()} signed in, ${boss.guests || 0} ${boss.guests === 1 ? 'guest' : 'guests'}`, `${bossNow()} 个已登录，${boss.guests || 0} 个访客`), bossNow() + (boss.guests || 0) ? 'up' : ''), bossTile(L('Average each, ', '每人平均玩，') + (now ? bossDay(now.date) : ''), now ? bossLong(+now.minutes * 60 || 0) : '-', L(`7 days: ${bossLong(week * 60)} a day`, `最近 7 天：每天 ${bossLong(week * 60)}`))])
    + duo(`<h3>${L('People each day', '每天多少人玩')}</h3>${bossDays()}`, `${srcAll()}<h3>${L('Worth a look', '值得看一下')}</h3>${flags.length ? ten(flags.map(bossWho)) + tenMore(flags.length) : `<p class="soft">${L('Nobody. No sign of cheating found.', '没有人。没发现作弊跡象。')}</p>`}`); };
  // A bookmark on the computer at home, for the owner only. Without electricity it opens from Settings instead.
  const bossPage = inner => sitePage(inner, L('back-office / players', '后台 / 玩家'));
  // Why somebody is on the rich list or not. The list itself says who is really on it
  const bossRich = (g, two) => { const m = g.me; return `<p class="soft">${L('Rich list: ', '富豪榜：')}${!m || !m.name ? L('no name yet, so not on it', '还没取名，不能上榜') : (board || []).some(r => r.name === m.name) ? L('on it', '已上榜') : m.two ? L('life 2 is on it', '人生 2 在榜上') : m.show ? L('said yes, not sent yet', '同意上榜，但还没传上去') : m.show === false ? L('chose to stay off', '自己选了不上榜') : two ? L('this life was not put on it', '没有选这个人生上榜') : L('has not seen the notice (must open the new version)', '还没看到上榜通知（要重开新版游戏）')}</p>`; };
  // Life 2 of a player, fetched when somebody looks at that player. See account/back-office-life-2.sql
  async function askLife2(k) {
    const l = boss.two || (boss.two = {}); if (!cloud || l[k] && (l[k].busy || Date.now() - l[k].at < 60000)) return; l[k] = { ...l[k], busy: true };
    try { const r = await cloud.admin('life2', { p_key: k }); let g = null; try { g = r && E.parse(r.data); } catch (e) { /* unreadable */ } l[k] = { at: Date.now(), p: r ? { key: k + '-2', two: true, at: r.at, g, odd: [], friends: 0, sent: 0, time: [], last: null } : null }; }
    catch (e) { l[k] = { at: Date.now(), p: null, bad: e.status === 404 }; }
    if (sheet.open && openSheet && openSheet.of === bossSheet && boss.who === k) reopen();
  }
  const lifePick = k => { const x = (boss.two || {})[k], has = x && x.p; return `<div class="lifepick" role="group">${[1, 2].map(n => `<button type="button" data-act="boss-life" data-n="${n}" aria-pressed="${(boss.life2 && has ? 2 : 1) === n}" ${n === 2 && !has ? 'disabled' : ''}>${L('Life ' + n, '人生 ' + n)}</button>`).join('')}${x && !x.busy && !has ? `<small>${x.bad ? L('Run back-office-life-2.sql first', '要先运行 back-office-life-2.sql') : L('No life 2', '没有人生 2')}</small>` : ''}</div>`; };
  function bossSheet() {
    const p1 = boss.who && (boss.all || []).find(p => p.key === boss.who); if (p1) askLife2(p1.key); const x2 = p1 && (boss.two || {})[p1.key], p = p1 && boss.life2 && x2 && x2.p || p1;
    if (p) return bossPage(`<button type="button" class="bossback" data-act="boss-back"><span aria-hidden="true">‹</span> ${L('All players', '所有玩家')}</button><div class="bosstop"><h2>${bossName(p)}${bossVer(p)}</h2>${lifePick(p1.key)}</div><p class="soft num">${p.g ? L('Day ', '第 ') + p.g.day + L('', ' 天') + L(', ', '，') : ''}${bossOn(p) ? `<span class="bosson${bossIdle(p) ? ' idle' : ''}"${bossIdle(p) ? ` data-idle="${+new Date(bossLit(p).beat)}"` : ''}>${bossIdle(p) ? idleFor(+new Date(bossLit(p).beat)) : L('Playing now', '正在玩')}</span>${bossMood(p)}`   : L('played ', '上次玩：') + bossAt(bossLast(p))}</p><p class="soft num bossnow"><span>${bossSit(p).join(L(': ', '：'))}</span>${bossDev(p)}</p>` + (p.g ? bossRich(p.g, p.two) + bossNav('boss-part', boss.part, [['sum', L('Overview', '概览')], ['paper', L('Statement', '账单')], ['bank', L('Bank', '银行')], ['exch', L('Exchange', '交易所')], ['life', L('Life', '生活')]]) + BOSSTABS[boss.part](p, p.g) : `<p>${L('This save cannot be read.', '这个存档读不出来。')}</p>`));
    const body = { all: bossHome, who: () => { const rest = boss.all.filter(p => bossOn(p) && bossIdle(p)).length, on = boss.all.filter(bossOn).length - rest; return `<p class="bosssum"><b>${L(`${int(boss.all.length)} players`, `${int(boss.all.length)} 个玩家`)}</b><span class="${on ? 'bosson' : rest ? 'bosson idle' : ''}">${on || rest ? [on ? L(`${on} playing now`, `${on} 个正在玩`) : '', rest ? L(`${rest} idle`, `${rest} 个挂机`) : ''].filter(Boolean).join(L(', ', '，')) : L('Nobody playing now', '目前没人在玩')}</span></p>${bossVers()}<div class="bosscards ten">${bossByLight().map(bossWho).join('')}</div>${tenMore(boss.all.length)}`; }, play: bossPlay, stop: () => '<div class="bossx" data-visits></div>', say: () => '<div class="bossx" data-says></div>' }; // the last two are filled by js/visits.js and js/feedback.js
    return bossPage(`<div class="bosshead"><h2>${L('Back office', '后台')}</h2><button type="button" class="btn line2" data-act="boss-load">${L('Look again', '更新')}</button></div>` + (!boss.all ? `<p class="soft">${boss.down ? L('No connection. Try again later.', '连不上网，晚点再试。') : L('One moment', '等一下')}</p>` : bossNav('boss-tab', boss.tab, [['all', L('Overview', '概览')], ['who', L('Players', '玩家')], ['stop', L('Stopped', '停在哪')], ['say', L('Feedback', '意见')], ['play', L('Actions', '行为')]]) + body[boss.tab]()));
  }
  /* ---------- Vivian, the listing manager of the exchange. She writes; you answer. What she knows comes from s.viv in the engine ---------- */
  const VIVLOOK = 'f|suit||specs|4||', vivDot = () => !!s.viv && s.viv.new > 0, vivWaits = () => vivDot() || !!(s.co && (s.co.ask || s.co.news)), sgn = n => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n) + '%';
  const vivFace = () => { const w = readLook(VIVLOOK); return `<span class="vivface is-f" aria-hidden="true">${model(w.on, '-27 100 54 54', id => w.hue[id])}</span>`; };
  // What she asks, and what both answers do. k as in T.co.ask
  const VASK = {
    fund: x => ({ ask: L('A big overseas fund wants in, but cheaper. They bring many orders. They also like to sell on day one.', '有个海外大基金想认购，不过要便宜一点。他们下单很大，但第一天通常会卖一批。'), yes: L('Let them in', '答应他们'), no: L('No, thanks', '不用了'), does: L(`Orders ${sgn(x.n[0])}. You get ${-x.n[1]}% less per share, and the first day jumps ${Math.round(E.T.co.dump * 100)}% less.`, `订单 ${sgn(x.n[0])}。每股少收 ${-x.n[1]}%，第一天少涨 ${Math.round(E.T.co.dump * 100)}%。`) }),
    tv: x => ({ ask: L('I can get you on TV tonight. Good interviews sell shares. Bad ones become a joke.', '我可以安排你今晚上电视。讲得好，大家抢着买；讲得差，就变笑话。'), yes: L('Go on TV', '上电视'), no: L('Stay home', '不上'), does: L(`Costs ${usd(x.n[2])}. 60%: orders ${sgn(x.n[0])}. 40%: orders ${sgn(E.T.co.tvBad)}.`, `要付 ${usd(x.n[2])}。六成机会订单 ${sgn(x.n[0])}，四成机会 ${sgn(E.T.co.tvBad)}。`) }),
    greed: x => ({ ask: L('Last night. The book looks strong, so we could ask for a higher price. Some people will walk away.', '最后一晚。订单很漂亮，可以试着加价，不过会吓跑一些人。'), yes: L('Raise the price', '加价'), no: L('Keep it', '不加'), does: L(`You get ${x.n[1]}% more per share. Orders ${sgn(x.n[0])}, so a smaller jump on day one.`, `每股多收 ${x.n[1]}%。订单 ${sgn(x.n[0])}，第一天会涨得少一点。`) }),
    cut: x => ({ ask: L('Last night, and I am worried. We may not have enough orders. A lower price would help.', '最后一晚，我有点担心，订单未必够。便宜一点就稳很多。'), yes: L('Lower the price', '降价'), no: L('Keep it', '不降'), does: L(`Orders ${sgn(x.n[0])}. You get ${-x.n[1]}% less per share.`, `订单 ${sgn(x.n[0])}。每股少收 ${-x.n[1]}%。`) })
  };
  /* Breaking news about your company: the headline, then for each pick the button and what came of it. The numbers are in C.conews. */
  const VNEWS = {
    roach: () => [L(`Cockroach in a cup of your milk tea. 2 million people saw the video.`, `奶茶喝出蟑螂，视频 200 万人看过。`), [[L(`Say sorry and pay`, `道歉赔钱`), [L(`People liked that you said sorry. The queue is back.`, `大家觉得你有诚意，又开始排队了。`)]], [L(`Say nothing`, `装没事`), [L(`A cat fell into a piano. Everybody forgot about you.`, `有只猫掉进钢琴，大家去看猫，忘了你。`), L(`Somebody found a second one. It has a name now.`, `有人喝到第二只，还给它取了名字。`)]], [L(`Blame your rival`, `怪对手`), [L(`It really was the rival. Even I did not expect that.`, `原来真的是对手放的，连我都没想到。`), L(`The shop has cameras. It was your own staff. The watchdog called.`, `店里有监控，是你自己的员工。监管单位打来了。`)]]]],
    star: () => [L(`A film star was photographed with your milk tea.`, `有明星拿着你的奶茶被拍到。`), [[L(`Make them the face of the brand`, `请来代言`), [L(`The poster was stolen from every bus stop. Good sign.`, `全城公交站的海报都被偷走，好兆头。`), L(`Next day the star was seen with the rival's tea.`, `第二天就被拍到喝对手的。`)]], [L(`Sell some while it is high`, `趁高卖一点`), [L(`Sold. Cash is cash.`, `卖了，落袋为安。`)]], [L(`Do nothing`, `什么都不做`), [L(`The star forgot you by lunch.`, `到了中午，明星已经忘了你。`)]]]],
    stairs: () => [L(`40 of your robots blocked the door of a hospital. They were waiting for a lift.`, `你 40 台机器人堵住医院门口，说在等电梯。`), [[L(`Call them all back and fix them`, `全部召回修理`), [L(`Fixed. They now say "excuse me".`, `修好了，现在会说“不好意思借过”。`)]], [L(`Say it is a new feature`, `说是新功能`), [L(`The hospital bought 100. As guards.`, `医院买了 100 台，当保安。`), L(`Nobody believed it. The robots did not either.`, `没人相信，连机器人都不信。`)]], [L(`Send flowers to the hospital`, `送花到医院`), [L(`The robots delivered them. On time, for once.`, `由机器人送去，难得准时。`), L(`The robots delivered them to the wrong hospital.`, `机器人送错到另一家医院。`)]]]],
    order: () => [L(`A supermarket chain wants 5,000 of your robots.`, `有家连锁超市想订 5,000 台机器人。`), [[L(`Take it and build a bigger factory`, `接单，建更大的工厂`), [L(`All delivered. The robots even stack the shelves.`, `全部送到，还会帮忙上架。`), L(`The factory is ready. The supermarket is not.`, `工厂建好了，超市却反悔。`)]], [L(`Sell some while it is high`, `趁高卖一点`), [L(`Sold. Somebody else can worry about the factory.`, `卖了。工厂让别人去烦恼。`)]], [L(`Take a small part of the order`, `只接小单`), [L(`500 robots, no drama.`, `送了 500 台，风平浪静。`)]]]],
    bug: () => [L(`A bug in your game gives everybody free diamonds. Forever.`, `你的游戏有 bug，人人可以无限拿钻石。`), [[L(`Fix it and give everybody a gift`, `修好，全员送补偿`), [L(`They came for the gift and stayed for the game.`, `为了补偿回来，结果又玩了起来。`)]], [L(`Say it was a present`, `说是故意送的`), [L(`"The kindest company in the world." Your words, their headline.`, `头条说你是“全世界最有良心的公司”。`), L(`Diamonds are worth nothing now. So is the shop.`, `钻石现在一文不值，也没人充值了。`)]], [L(`Ban everybody who took them`, `全部封号`), [L(`The honest players clapped. Both of them.`, `老实的玩家都鼓掌了，两个都是。`), L(`You banned 80% of your players. And your mum.`, `你封了八成玩家，包括你妈。`)]]]],
    viral: () => [L(`Every child in the city is playing your game. Teachers are not happy.`, `全城小孩都在玩你的游戏，老师很生气。`), [[L(`Sell gold hats in the game`, `推出付费帽子`), [L(`The gold hat costs more than a real hat. They love it.`, `金帽子比真的帽子还贵，他们爱死了。`), L(`Parents saw the bill. All of them, on the same evening.`, `家长看到账单，全在同一晚。`)]], [L(`Sell some while it is high`, `趁高卖一点`), [L(`Sold, at the best price of the month.`, `卖了，这个月最好的价钱。`)]], [L(`Do nothing`, `什么都不做`), [L(`By Friday they play something else.`, `到星期五，他们已经在玩别的。`)]]]],
    rumour: () => [L(`Somebody online says you are leaving the city with the money.`, `网上有人说你准备卷款潜逃。`), [[L(`Open the books for everybody`, `公开账目`), [L(`They checked. It is the most boring company in town. Perfect.`, `他们查完，发现是全城最无聊的公司。完美。`)]], [L(`Buy shares yourself`, `自己买回股票`), [L(`If the CEO buys, people stop talking.`, `CEO 自己都买，大家马上安静了。`)]], [L(`Ignore it`, `不理他`), [L(`The rumour found somebody more interesting.`, `谣言找到更有趣的对象了。`), L(`You were seen buying a suitcase. Bad timing.`, `你刚好被拍到买行李箱，时机真差。`)]]]],
    poach: () => [L(`A rival offered your best three people a new job.`, `对手出价挖你最强的三个员工。`), [[L(`Pay them more`, `加薪留人`), [L(`They stay. One of them cried. It was me.`, `他们留下了。有人哭了，那个人是我。`)]], [L(`Let them go`, `让他们走`), [L(`The new people are better. Do not tell the old ones.`, `新来的更强，别告诉旧员工。`), L(`Nobody knows the wifi password any more.`, `现在没人知道 wifi 密码。`)]]]],
    bid: () => [L(`A rival wants to buy 10% of your company, above the price.`, `对手想高价买你公司 10%。`), [[L(`Sell them 10%`, `卖 10% 给他`), [L(`Good money. People wonder why you sold.`, `收到好价钱，不过大家在猜你为什么要卖。`)]], [L(`Say no`, `拒绝`), [L(`They came back with flowers. The price went up.`, `他们带着花回来求你，股价涨了。`), L(`They built the same shop next door.`, `他们在隔壁开了一家一模一样的。`)]]]],
    pearls: () => [L(`A shop put 500 pearls in one cup. People queue just to count them.`, `有家分店一杯放了 500 颗珍珠，大家排队来数。`), [[L(`Make it a real menu item`, `正式放上菜单`), [L(`The "500" is sold out by noon every day.`, `“500 颗”每天不到中午就卖完。`), L(`Four straws broke. One tooth too.`, `断了四根吸管，还有一颗牙。`)]], [L(`Sell some while it is high`, `趁高卖一点`), [L(`Sold. You counted the money, not the pearls.`, `卖了。别人数珍珠，你数钱。`)]], [L(`Say it was a mistake`, `说是手误`), [L(`"Sorry" was the least fun word of the week.`, `一句“不好意思”，全城扫兴。`)]]]],
    sugar: () => [L(`A newspaper counted the sugar: 14 spoons in one cup.`, `报纸踢爆：你一杯饮料有 14 匙糖。`), [[L(`Start a "less sugar" line`, `推出少糖系列`), [L(`Everybody says "less sugar" and orders two.`, `大家都点少糖，然后点两杯。`)]], [L(`"Yes, and it is delicious"`, `“对啊，所以才好喝”`), [L(`The most honest advert of the year.`, `年度最诚实广告。`), L(`The dentists sent a letter. All of them.`, `全城牙医联名写信来。`)]], [L(`Ask who counted the spoons`, `问是谁数的`), [L(`It was a child. For a school project. Now you look mean.`, `原来是小学生做功课。现在显得你很小气。`)]]]],
    ice: () => [L(`Hottest week in 30 years. Your shops run out of ice by lunch.`, `30 年来最热的一周，你的分店不到中午就没冰了。`), [[L(`Rent every ice machine in town`, `租下全城的制冰机`), [L(`You own the summer.`, `这个夏天是你的。`), L(`The rain came the same evening.`, `当晚就下大雨。`)]], [L(`Sell it warm`, `改卖热饮`), [L(`"Hot tea on a hot day" is a trend. Nobody knows why.`, `“大热天喝热饮”变成潮流，没人知道为什么。`), L(`Nobody wanted it. Not even you.`, `没人想喝，连你都不想。`)]], [L(`Close early`, `提早打烊`), [L(`The staff thanked you. The shareholders did not.`, `员工感谢你，股东没有。`)]]]],
    straw: () => [L(`Your new paper straws melt before the drink is finished.`, `你的新纸吸管，还没喝完就烂了。`), [[L(`Buy better straws`, `买好一点的吸管`), [L(`They survive a full cup. Science wins.`, `终于撑到喝完一整杯，科学万岁。`)]], [L(`Give people a spoon`, `送客人一支勺子`), [L(`"Soup tea" has its own fan club.`, `“勺子奶茶”有了粉丝团。`), L(`They wanted a drink, not a job.`, `他们想喝饮料，不是想做工。`)]]]],
    line: () => [L(`The queue is so long that it now goes through the shoe shop next door.`, `队伍长到穿过隔壁的鞋店。`), [[L(`Rent the shoe shop`, `把鞋店也租下来`), [L(`Twice the space. You also sell shoes now.`, `地方大一倍，还顺便卖鞋。`), L(`Without the queue, nobody noticed the shop.`, `没了队伍，就没人注意到这家店。`)]], [L(`Give the shoe shop free tea`, `送鞋店免费饮料`), [L(`They are your best customers now.`, `他们现在是你最好的客人。`)]]]],
    ring: () => [L(`A customer found a diamond ring in her cup. It is not yours.`, `有客人在杯子里喝到一枚钻戒，但不是你放的。`), [[L(`Find the owner`, `找到失主`), [L(`They got engaged in your shop. Everybody cried.`, `那对情侣在你店里求婚成功，全店都哭了。`), L(`Eleven people said it was theirs.`, `有 11 个人说是自己的。`)]], [L(`"Win a ring in every cup!"`, `“每杯都有机会中戒指！”`), [L(`Best week ever. People buy five cups each.`, `史上最旺，每人买五杯。`), L(`There was only one ring. The watchdog can count.`, `只有一枚戒指，监管单位会算数。`)]]]],
    typo: () => [L(`A typing error in the app: every drink costs 10 cents.`, `app 打错字，所有饮料卖一毛钱。`), [[L(`Honour every order`, `照单全收`), [L(`"They kept their word." 80,000 new customers.`, `“这家公司讲信用。”多了八万个新客。`)]], [L(`Cancel them all`, `全部取消`), [L(`Most people understood. You sent a sad cat picture.`, `大部分人都理解，因为你附了一张哭哭的猫。`), L(`People remember 10 cents for a long time.`, `为了一毛钱，大家可以记一辈子。`)]]]],
    milk: () => [L(`The price of milk doubled overnight.`, `牛奶一夜之间涨了一倍。`), [[L(`Raise your prices`, `跟着涨价`), [L(`Nobody noticed. Or everybody is too thirsty.`, `没人发现，或是太口渴了。`), L(`One person noticed. She has a million followers.`, `只有一个人发现，但她有一百万粉丝。`)]], [L(`Buy your own cows`, `自己买牛`), [L(`The cows are on the cups now. Sales are up.`, `把牛印上杯子，生意更好。`), L(`The cows got out. They like the motorway.`, `牛跑出来了，它们很喜欢高速公路。`)]], [L(`Use oat milk`, `改用燕麦奶`), [L(`Half of them love it. The other half do not know.`, `一半人很喜欢，另一半还没发现。`)]]]],
    cat: () => [L(`A street cat sleeps on your counter every day. It has 300,000 fans.`, `有只街猫每天睡在你的收银台，有 30 万粉丝。`), [[L(`Make it the manager`, `升它当店长`), [L(`It has never missed a shift. It sleeps through all of them.`, `它从不缺勤，全程睡觉。`), L(`The manager knocked over 40 cups. On purpose.`, `店长打翻了 40 杯，故意的。`)]], [L(`Find it a good home`, `帮它找个家`), [L(`You took it home. The staff visit on Sundays.`, `结果是你收养了它，员工每周日来探望。`)]]]],
    copy: () => [L(`A shop with almost your name opened across the street.`, `对面开了一家店，名字跟你只差一个字。`), [[L(`Take them to court`, `告他`), [L(`You won. Their sign came down at noon.`, `告赢了，对面中午就拆招牌。`), L(`The judge likes their tea better.`, `法官觉得他们那家比较好喝。`)]], [L(`Put up a sign: "The real one"`, `挂个牌子：“正宗的这家”`), [L(`They put up a sign too: "The other one".`, `对面也挂牌：“另外那家”。`), L(`You spelled "real" wrong.`, `你的“宗”字写错了。`)]]]],
    exam: () => [L(`Exam season: students sit in your shops for nine hours with one cup.`, `考试季，学生买一杯就坐满九小时。`), [[L(`Add a two-hour rule`, `限坐两小时`), [L(`They leave on time. And come back with another cup.`, `他们准时离开，然后再买一杯回来坐。`), L(`"The shop that hates students." Good luck.`, `“讨厌学生的奶茶店”，祝你好运。`)]], [L(`Give free refills to anyone with a book`, `带书就免费续杯`), [L(`A student passed because of you. Her mother bought 200 cups.`, `有学生因为你及格了，她妈妈买了 200 杯。`)]]]],
    giant: () => [L(`Your staff want to make the biggest milk tea in the world. In a swimming pool.`, `你的员工想做全世界最大杯的奶茶，用游泳池装。`), [[L(`Do it`, `做！`), [L(`World record. The pearls were footballs.`, `破了世界纪录，珍珠比足球还大。`), L(`Somebody jumped in.`, `有人跳了进去。`)]], [L(`Make a very small one instead`, `改做最小的一杯`), [L(`One drop, one tiny pearl. A museum wants it.`, `一滴奶茶，一颗迷你珍珠，博物馆说想要。`), L(`A customer drank it by accident.`, `有个客人不小心喝掉了。`)]], [L(`Back to work`, `回去工作`), [L(`They are sad. The tea tastes sad.`, `他们很难过，奶茶喝起来也很难过。`)]]]],
    cake: () => [L(`A robot took a birthday cake to the police. The police ate it.`, `有台机器人把生日蛋糕送到警察局，警察把它吃了。`), [[L(`Send the child a bigger cake`, `送小朋友一个更大的蛋糕`), [L(`The police came to the party too.`, `警察也来参加生日会了。`)]], [L(`"The robot reported a crime"`, `“机器人是去报案的”`), [L(`The crime: no candles. People laughed.`, `案情：没有蜡烛。大家都笑了。`), L(`It took the next cake to the fire station.`, `下一个蛋糕，它送到了消防局。`)]]]],
    rain: () => [L(`It rained. 600 robots stopped and stood there like statues.`, `下雨了。600 台机器人全停下来，像雕像一样。`), [[L(`Make them waterproof`, `全部做防水`), [L(`They now also deliver umbrellas.`, `现在还会送伞。`)]], [L(`Give each one a raincoat`, `每台穿一件雨衣`), [L(`Too cute. People order just to see one.`, `太可爱了，大家为了看它而叫外卖。`), L(`They cannot see through the hood.`, `帽子挡住了，什么都看不到。`)]], [L(`Wait for the sun`, `等出太阳`), [L(`The sun came out. So did the robots.`, `太阳出来了，机器人也出来了。`), L(`It rained for a week.`, `下了整整一周。`)]]]],
    love: () => [L(`A film of your robot and a drinks machine is everywhere. People say they are in love.`, `你的机器人和饮料售货机的视频爆红，大家说它们在谈恋爱。`), [[L(`Hold a wedding`, `帮它们办婚礼`), [L(`The machine said yes. It dropped a can.`, `售货机答应了，还掉了一罐汽水出来。`), L(`The robot did not come. It had a delivery.`, `机器人没到，它要送货。`)]], [L(`Sell some while it is high`, `趁高卖一点`), [L(`Sold. Love is not for sale. Shares are.`, `卖了。爱情不能卖，股票可以。`)]], [L(`Move the robot to another street`, `把机器人调到别条街`), [L(`The whole city hates you now.`, `全城都讨厌你了。`)]]]],
    race: () => [L(`Teenagers ride your robots and race them at night.`, `年轻人晚上骑着你的机器人比赛。`), [[L(`Hold a real race`, `办一场正式比赛`), [L(`30,000 people came. The winner was a food order.`, `三万人来看，冠军是一张外卖单。`), L(`Number 7 did not stop. It is still going.`, `7 号没停下来，到现在还在跑。`)]], [L(`Put a speed limit in them`, `装上限速`), [L(`Very safe. Very slow. Very cold soup.`, `很安全，很慢，汤都冷了。`)]], [L(`Call their parents`, `打给他们家长`), [L(`The parents were faster than the robots.`, `家长跑得比机器人还快。`), L(`One of the parents was racing too.`, `有个家长自己也在比。`)]]]],
    typhoon: () => [L(`A big storm. Everything is closed. Only your robots still deliver.`, `台风来袭，全都停摆，只有你的机器人还在送。`), [[L(`Deliver for free today`, `今天免费送`), [L(`The city will not forget this.`, `全城都会记得。`), L(`Forty robots flew away. One reached an island.`, `40 台被风吹走，有一台到了小岛。`)]], [L(`Triple the price`, `收三倍价钱`), [L(`People paid. They were very hungry.`, `大家照付，因为太饿了。`), L(`"The company that loves storms."`, `“最喜欢台风的公司”。`)]], [L(`Bring them home`, `叫它们回来`), [L(`Safe. Dry. Nobody remembers you.`, `安全，干爽，没人记得你。`)]]]],
    warm: () => [L(`The batteries get warm. One robot cooked the pizza it was carrying.`, `电池会发烫，有台机器人把自己送的披萨烤熟了。`), [[L(`Change every battery`, `全部换电池`), [L(`Expensive, fast and right. The papers were kind.`, `贵，但又快又对。报纸也称赞你。`)]], [L(`"Our food arrives hot"`, `“我们的外卖够热”`), [L(`Best slogan of the year. The pizza was perfect.`, `年度最佳标语，披萨还刚刚好。`), L(`The next one was carrying ice cream.`, `下一台在送冰淇淋。`)]], [L(`Say it was the cheese`, `说是芝士的问题`), [L(`The cheese company answered. With lawyers.`, `芝士公司回应了，用律师函。`)]]]],
    opera: () => [L(`Somebody changed the voice. All your robots now sing opera.`, `有人改了声音，你所有机器人现在都在唱歌剧。`), [[L(`Give them singing lessons`, `帮它们报名声乐课`), [L(`They sold out the city hall.`, `它们在音乐厅开唱，全场爆满。`), L(`They sing at 5 in the morning. Every morning.`, `它们早上五点唱，天天唱。`)]], [L(`Turn the sound off`, `关掉声音`), [L(`Quiet. A few old ladies are very sad.`, `安静了，有几位奶奶很难过。`)]]]],
    parking: () => [L(`Your robots got 900 parking tickets in one night.`, `你的机器人一晚收了 900 张罚单。`), [[L(`Pay them all`, `全部付清`), [L(`The city said thank you. It never says that.`, `政府跟你说谢谢，从来没有过。`)]], [L(`"They were not parked. They were thinking."`, `“它们不是停车，是在思考”`), [L(`The judge laughed, and that was that.`, `法官笑了，事情就这样算了。`), L(`900 more tickets. For thinking.`, `又多了 900 张，罪名是思考。`)]], [L(`Teach them to run from the police`, `教它们看到警察就跑`), [L(`They are very good at it. That is the problem.`, `它们很会跑，问题就在这里。`)]]]],
    dogs: () => [L(`Every dog in the city chases your robots.`, `全城的狗都追着你的机器人跑。`), [[L(`Let the robots carry biscuits`, `让机器人发狗饼干`), [L(`Each robot now has a team of six dogs.`, `现在每台机器人后面都跟着六只狗。`)]], [L(`Paint them like dogs`, `把它们漆成像狗`), [L(`Children love it. Dogs are confused.`, `小孩很喜欢，狗很困惑。`), L(`Now the cats run away too. With the food.`, `现在连猫都跑了，还带走外卖。`)]]]],
    ban: () => [L(`The city may ban robots from the pavement. They vote tonight.`, `政府考虑禁止机器人走人行道，今晚投票。`), [[L(`Let the old people test them`, `请长辈们试用`), [L(`200 grandmothers went to the city hall. The law was gone by nine.`, `200 位奶奶去了市政府，九点前法案就撤回了。`), L(`The robots brought the wrong grandmothers.`, `机器人带错了另一群奶奶。`)]], [L(`Send a robot to speak`, `派一台机器人去演讲`), [L(`It said one word: "Please." They voted no.`, `它只说了一句“拜托”，法案就否决了。`), L(`It said: "I know where you live." It meant the pizza.`, `它说：“我知道你们住哪里。”其实是讲披萨。`)]]]],
    granny: () => [L(`A robot found a lost old lady and waited with her for three hours.`, `有台机器人遇到走失的奶奶，陪她等了三小时。`), [[L(`Teach all robots to do it`, `教所有机器人这样做`), [L(`The hospital, the police and one robot got a medal.`, `医院、警方和那台机器人都得了奖章。`)]], [L(`Sell some while it is high`, `趁高卖一点`), [L(`Sold. You feel a little bad about it.`, `卖了，但有一点内疚。`)]], [L(`Send the family a bill for three hours`, `跟她家人收三小时的钱`), [L(`Why would you do that?`, `你为什么要这样？`)]]]],
    hack: () => [L(`A hacker made all robots dance at noon. In the middle of the road.`, `有黑客让所有机器人中午跳舞，还是在马路中间。`), [[L(`Hire the hacker`, `聘请那个黑客`), [L(`She is 16 and better than your whole team.`, `她才 16 岁，比你整队人都厉害。`), L(`Her first job: they now dance twice a day.`, `她的第一件工作，是改成一天跳两次。`)]], [L(`Say it was a show`, `说是表演`), [L(`People threw coins.`, `大家还丢硬币打赏。`), L(`The bus driver did not clap.`, `公交车司机没有鼓掌。`)]], [L(`Switch them all off`, `全部关机`), [L(`Now 2,000 robots are asleep in the road.`, `现在有 2,000 台机器人在马路上睡觉。`)]]]],
    prize: () => [L(`Your game won "Game of the Year". You were in the toilet when they called your name.`, `你的游戏得了年度大奖，叫到你名字时你在厕所。`), [[L(`Sell a gold version`, `推出黄金版`), [L(`It is the same game, but yellow. They bought it twice.`, `同一款游戏，只是变成黄色，大家又买一次。`), L(`It is the same game, but yellow. They noticed.`, `同一款游戏，只是变成黄色，大家发现了。`)]], [L(`Sell some while it is high`, `趁高卖一点`), [L(`Sold. The prize now holds the door open.`, `卖了，奖座现在用来挡门。`)]], [L(`Thank your mum on TV`, `上电视感谢妈妈`), [L(`She has called everybody she knows.`, `她已经打给所有认识的人了。`)]]]],
    server: () => [L(`The servers broke on Saturday night. Four million people are bored.`, `周六晚上服务器挂了，四百万人很无聊。`), [[L(`Buy twice as many servers`, `买多一倍服务器`), [L(`Back in one hour. People cheered. At a computer.`, `一小时搞定，大家对着电脑欢呼。`)]], [L(`Tell them to go outside`, `叫他们出去走走`), [L(`They saw the sun. They have questions.`, `他们看到太阳，有很多问题想问。`), L(`They went outside. To your office.`, `他们出去了，去了你公司楼下。`)]], [L(`Turn it off and on again`, `关机再重开`), [L(`It worked. Do not tell anybody.`, `真的可以，别告诉别人。`), L(`It did not turn on again.`, `关了之后开不起来。`)]]]],
    part2: () => [L(`Fans want part 2. They stand in front of your office with drums.`, `粉丝要求出第二集，打着鼓站在你公司楼下。`), [[L(`Start on part 2`, `开始做第二集`), [L(`The first picture broke the internet.`, `第一张图一出，网站就塞爆。`), L(`It is late already. You started yesterday.`, `昨天才开工，今天已经延期了。`)]], [L(`Say "Soon"`, `说“快了”`), [L(`"Soon" is a great word. It costs nothing.`, `“快了”真是好词，不用钱。`), L(`You said "soon" last year too.`, `你去年也是这样说。`)]]]],
    boss: () => [L(`Nobody can beat the last boss. Not even your own team.`, `没人打得赢最后的魔王，连你自己的团队都不行。`), [[L(`Make it easier`, `调简单一点`), [L(`Now everybody wins. Your team pretends they always could.`, `现在人人都能过关，你的团队假装一直都可以。`)]], [L(`Prize for the first to win`, `第一个打赢的有奖`), [L(`A retired teacher did it. With one hand.`, `有个退休老师打赢了，用一只手。`), L(`Still nobody. People now think there is no ending.`, `还是没人过关，大家开始说根本没有结局。`)]], [L(`Make it harder`, `调得更难`), [L(`Pain sells.`, `越虐越多人玩。`), L(`A player sent you his broken keyboard. By post.`, `有玩家把打坏的键盘寄给你。`)]]]],
    catsuit: () => [L(`Players spend all day dressing the cat. Nobody plays the game any more.`, `玩家整天帮猫穿衣服，没人玩游戏了。`), [[L(`Sell 200 more cat clothes`, `加 200 款猫衣服`), [L(`The cat earns more than you.`, `那只猫赚得比你多。`), L(`People want trousers. Cats do not have the legs for it.`, `大家想要裤子，但猫没有那种腿。`)]], [L(`Take the cat out`, `把猫拿掉`), [L(`You took the CAT out?`, `你把猫拿掉了？？`)]], [L(`Leave it as it is`, `顺其自然`), [L(`The cat looks happy.`, `猫看起来很开心。`)]]]],
    ending: () => [L(`The ending is on the internet, one week before it comes out.`, `还有一周才推出，结局就被放上网了。`), [[L(`Make a second ending`, `再做一个结局`), [L(`Nobody saw it coming. This time really.`, `这次真的没人猜到。`), L(`It was all a dream. They hate dreams.`, `原来全是梦，大家最讨厌这种。`)]], [L(`Say it is not the real one`, `说那个是假的`), [L(`Now they are not sure of anything.`, `现在他们什么都不敢确定。`), L(`It was the real one. They have eyes.`, `明明是真的，大家有眼睛。`)]]]],
    stars: () => [L(`50,000 one-star reviews in one night. All of them say "nice shoes".`, `一晚多了五万个一星评价，全都写“鞋子很好看”。`), [[L(`Find out who sent them`, `查是谁做的`), [L(`A rival. Who also sells shoes.`, `是对手，他还兼卖鞋。`), L(`It was one very bored man.`, `原来是一个很无聊的人。`)]], [L(`Buy 50,000 good ones`, `买五万个好评`), [L(`Nobody asked questions.`, `没人过问。`), L(`All of yours said "nice shoes" too.`, `你买的那些也写“鞋子很好看”。`)]], [L(`Answer every single one`, `逐一回复`), [L(`"Thank you, they are new." 50,000 times.`, `“谢谢，新买的。”回了五万次。`), L(`You fell asleep at number 212.`, `回到第 212 个，你睡着了。`)]]]],
    asleep: () => [L(`A famous player played your game for 30 hours and fell asleep live. 2 million people watched him sleep.`, `有个主播连玩你的游戏 30 小时，直播睡着了，200 万人看他睡觉。`), [[L(`Send him a pillow with your logo`, `送他一个印有你标志的枕头`), [L(`The pillow sells better than the game.`, `枕头卖得比游戏还好。`), L(`He woke up and played something else.`, `他醒来之后，去玩别的了。`)]], [L(`Sell some while it is high`, `趁高卖一点`), [L(`Sold, while they slept.`, `趁他们睡着，卖了。`)]], [L(`Say "Please sleep, everybody"`, `说“大家早点睡”`), [L(`Parents like you now. That is new.`, `家长喜欢你了，真新鲜。`), L(`They did. For a week.`, `他们听话，睡了一周。`)]]]],
    sausage: () => [L(`A translation error: every sword in the game is now called "sausage".`, `翻译出错，游戏里所有的剑都变成“香肠”。`), [[L(`Keep it`, `就这样留着`), [L(`"The Sausage of Destiny" is a legend.`, `“命运之香肠”成为传说。`), L(`The story is very sad. Until somebody pulls out a sausage.`, `故事本来很感人，直到有人拔出香肠。`)]], [L(`Fix it tonight`, `今晚马上改回来`), [L(`It is a sword again. Some people cry.`, `变回剑了，有些人哭了。`)]]]],
    cheats: () => [L(`Cheaters everywhere. One player won a race before it started.`, `到处都是作弊的人，有个玩家还没起跑就赢了。`), [[L(`Build a tool to catch them`, `做一个抓作弊的工具`), [L(`60,000 cheaters gone. One of them works for you.`, `抓了六万个，其中一个是你的员工。`)]], [L(`Put all cheaters in one game together`, `把他们全关在一起玩`), [L(`They all won. They are all very angry.`, `每个人都赢，每个人都很生气。`), L(`They love it. It is their favourite game now.`, `他们爱死了，说是最好玩的。`)]], [L(`Sell the cheat yourself`, `自己卖插件`), [L(`That is not how this works.`, `不是这样玩的。`)]]]],
    judge: () => [L(`A judge was caught playing your game in court.`, `有法官开庭时玩你的游戏，被拍到。`), [[L(`"So good, it is a crime"`, `“好玩到犯法”`), [L(`On every bus in the city. The judge has one too.`, `全城公交车都贴了，连法官也有一张。`), L(`The judge does not have a sense of humour.`, `那个法官没什么幽默感。`)]], [L(`Add a "boss is coming" button`, `加一个“老板来了”按钮`), [L(`It shows a very boring table. Used 9 million times.`, `一按就变成很无聊的表格，被用了 900 万次。`)]]]],
    pets: () => [L(`The new update deleted everybody's pets.`, `新版本把所有人的宠物都删掉了。`), [[L(`Bring every pet back, with a hat`, `全部救回来，还送一顶帽子`), [L(`Tears. Hats. Five stars.`, `泪水，帽子，五颗星。`)]], [L(`Say they are on holiday`, `说它们去旅行了`), [L(`You sent postcards from each pet. Good save.`, `你还帮每只宠物寄明信片，救回来了。`), L(`"When do they come back?" You have no answer.`, `“它们什么时候回来？”你答不出来。`)]]]],
    papers: () => [L(`The tax office wants to see your papers. All of them. Tomorrow.`, `税务局要看你的帐，全部，明天就要。`), [[L(`Hire three accountants tonight`, `今晚请三个会计师`), [L(`Clean. The tax man said "nice folders".`, `干干净净，税务官还称赞你的文件夹漂亮。`)]], [L(`Give them 90 boxes in the wrong order`, `给他们 90 箱乱掉的文档`), [L(`They gave up at box four.`, `他们看到第四箱就放弃了。`), L(`They love boxes.`, `他们最喜欢箱子。`)]]]],
    copier: () => [L(`Your secret plan for next year was left on a copier. The rival has it.`, `你明年的秘密计划忘在复印机上，被对手捡到了。`), [[L(`Make a new plan`, `想一个新计划`), [L(`The new one is better. The old one was not very good.`, `新的更好，旧的其实普通。`), L(`The new one is the old one with a new date.`, `新计划跟旧的一样，只改了日期。`)]], [L(`Say it was a trap`, `说是故意引他上当`), [L(`The rival spent a million on your worst idea.`, `对手花了一百万，做你最烂的那个点子。`), L(`It was not a trap. It had your lunch order on it.`, `明明不是，上面还写着你的午餐。`)]], [L(`Take the copier out`, `搬走复印机`), [L(`Toby from the bank came to say goodbye to it.`, `银行的 Toby 特地来跟它道别。`)]]]],
    happy: () => [L(`You won "Best place to work". Nobody in the office voted.`, `你得了“最佳雇主”，但公司没人投过票。`), [[L(`Give everybody a day off`, `全部放一天假`), [L(`Now they would vote.`, `现在他们真的会投了。`)]], [L(`Ask who voted`, `问是谁投的`), [L(`It was the cleaner. Give her a rise.`, `是清洁阿姨，快帮她加薪。`), L(`It was you. From your own computer.`, `是你自己，还用公司电脑投。`)]]]],
    flood: () => [L(`A pipe broke. Your office has a river now.`, `水管爆了，你的公司现在有一条河。`), [[L(`Move to a better office`, `搬到更好的办公室`), [L(`Big windows. Dry feet. Good news.`, `有大窗户，脚又干，好消息。`), L(`The new one is next to a drum school.`, `新办公室隔壁是打鼓学校。`)]], [L(`Buy boots for everybody`, `买雨鞋给所有人`), [L(`The picture of your team in boots is famous.`, `你的团队穿雨鞋的照片红了。`), L(`The river has fish now. The fish have views on the budget.`, `河里有鱼了，鱼还对预算有意见。`)]]]],
    friend: () => [L(`An old classmate says the whole idea was his.`, `有个老同学说，整个点子是他想的。`), [[L(`Pay him and shake hands`, `付钱给他，握手言和`), [L(`He bought your shares with the money.`, `他拿了那笔钱，买了你的股票。`)]], [L(`Show your old notebook`, `拿出旧笔记本`), [L(`Page one: your idea. Page two: his bad drawing of you.`, `第一页是你的点子，第二页是他把你画得很丑的那张。`), L(`Page one: "Idea from my friend."`, `第一页写着：“朋友提议的。”`)]], [L(`Say you never met him`, `说不认识他`), [L(`He has 200 photos of you two.`, `他有 200 张跟你的合照。`)]]]],
    dump: () => [L(`The big overseas fund sold all its shares in one night.`, `那个海外大基金，一晚全部卖光。`), [[L(`Buy some of them yourself`, `自己接一点`), [L(`The CEO is buying. The others stopped selling.`, `CEO 自己都买，其他人马上停手。`)]], [L(`Call Percy and ask why`, `打给 Percy 问原因`), [L(`They need the cash for a boat. It is not about you.`, `他们等钱买船，跟你无关。`), L(`"No reason," he said. That is the worst reason.`, `他说“没有原因”，这才最糟糕。`)]], [L(`Do nothing`, `什么都不做`), [L(`The price came back by itself.`, `股价自己涨回来了。`), L(`Others followed the fund out of the door.`, `其他人跟着基金一起走。`)]]]],
    song: () => [L(`Your company song is a hit. It was meant to be a joke.`, `你们公司的歌红了，本来是开玩笑的。`), [[L(`Make a video with dancing`, `拍 MV，还要跳舞`), [L(`Taxi drivers know every word.`, `出租车司机都会唱。`), L(`You danced. That was the mistake.`, `你也跳了，错就错在这里。`)]], [L(`Let people sing it for free`, `让大家免费唱`), [L(`It is now played at weddings. Nobody knows why.`, `现在大家结婚都放这首，没人知道为什么。`)]]]],
    intern: () => [L(`The new intern wrote "I hate Mondays" on the company account. To 3 million people.`, `新来的实习生用公司账号发了“我讨厌星期一”，300 万人看到。`), [[L(`Give the intern the account`, `把整个账号交给他`), [L(`The funniest company in the world. Run by a 19-year-old.`, `全世界最好笑的公司，由一个 19 岁的人经营。`), L(`Tuesday's post was worse.`, `星期二那句更糟。`)]], [L(`Delete it quickly`, `赶快删掉`), [L(`Gone in a minute.`, `一分钟就不见了。`), L(`Everybody has a picture of it.`, `大家都已经截图了。`)]], [L(`Close the company on Mondays`, `星期一全公司放假`), [L(`5,000 people asked for a job.`, `有五千人想来上班。`)]]]],
    school: () => [L(`A class of six-year-olds wants to visit. They have questions.`, `有一班六岁小朋友想来参观，还有问题想问。`), [[L(`Show them everything`, `什么都给他们看`), [L(`One asked: "Why is it so expensive?" You lowered the price. Sales doubled.`, `有个问：“为什么这么贵？”你降了价，生意多了一倍。`), L(`One of them found the big red button.`, `有个小朋友找到了红色大按钮。`)]], [L(`Too busy this week`, `这周太忙`), [L(`They drew you. You are not smiling in the picture.`, `他们画了你，画里的你没有笑。`)]]]],
    lunch: () => [L(`Your staff will not work until lunch is free.`, `你的员工说，没有免费午餐就不上班。`), [[L(`Free lunch for all`, `全部包午餐`), [L(`They work harder. Mostly before lunch.`, `工作更努力了，主要是吃饭前。`)]], [L(`Cook it yourself`, `你亲自下厨`), [L(`Your curry is a secret weapon.`, `你的咖喱原来是秘密武器。`), L(`They went home. Two went to the doctor.`, `他们都回家了，有两个去看医生。`)]], [L(`Eat in front of them`, `在他们面前吃`), [L(`Very brave. Very wrong.`, `很勇敢，很错。`)]]]] };
  // The fund owns a milk tea chain, a robot factory and a game studio. The news says which one it is about
  const newsShop = id => { const x = E.newsOf(id), k = x && x.kind; return k ? ' · ' + (k === 'tea' ? L('your fund owns this milk tea chain', '你的基金旗下的手摇饮店') : k === 'robot' ? L('your fund owns this robot maker', '你的基金旗下的机器人公司') : L('your fund owns this game studio', '你的基金旗下的游戏公司')) : ''; };
  const pcs = n => (n > 0 ? '+' : n < 0 ? '−' : '') + Math.abs(n) + '%';
  // What a pick does, written from the numbers, so the words can never say something else
  const pickSay = p => [p.back ? L(`Costs ${usd(E.pickCost(s, p))}, you own ${p.back}% more.`, `付 ${usd(E.pickCost(s, p))}，多持有 ${p.back}%。`) : p.cost ? L(`Costs ${usd(E.pickCost(s, p))}.`, `付 ${usd(E.pickCost(s, p))}。`) : p.sell ? L(`Sell ${p.sell}% now for ${usd(E.pickCash(s, p))}.`, `马上卖 ${p.sell}%，收 ${usd(E.pickCash(s, p))}。`) : '',
    p.out.length > 1 ? p.out.map(o => L(`${o[0]}%: price ${pcs(o[1])}`, `${o[0]}% 机会股价 ${pcs(o[1])}`) + (o[2] ? L(`, watchdog ${pcs(o[2])}`, `，监管注意 ${pcs(o[2])}`) : '')).join(L(`; `, `；`)) : L(`Price ${pcs(p.out[0][1])}.`, `股价 ${pcs(p.out[0][1])}。`)].filter(Boolean).join(L(' ', ''));
  const vivSay = x => { const n = x.n, X = E.T.co, q = VASK[x.k]; if (q) return [q(x).ask + L(' ', '') + L(`Without this I expect about ${n[3]}% in total.`, `如果什么都不做，我估计最后大约有 ${n[3]}%。`)];
    switch (x.k) {
      case 'hello': return [L('Hi, I am Vivian from the exchange. From today I look after your fund, so you do not have to come here every day.', '你好，我是交易所上市部的 Vivian。从今天起你的基金由我负责，你不用天天跑过来。'), L(`You put in ${usd(n[0])}, and all of it is yours. Next we sell a part of it to the public, that is an IPO. Tell me how much, and at what price.`, `你放了 ${usd(n[0])}，现在全部是你的。下一步是卖一部分给公众，也就是 IPO。告诉我卖多少、卖什么价。`)];
      case 'here': return [L('Hi, I am Vivian from the exchange. I look after your company now. I will write when something happens.', '你好，我是交易所上市部的 Vivian。从现在起我负责你的公司，有事发生就会找你。')];
      case 'open': return [L(`The book is open: ${n[0]}% of the company${n[1] ? ', ' + Math.abs(n[1]) + '% ' + (n[1] < 0 ? 'under' : 'over') + ' the real price' : ', at the real price'}. People place orders for 3 nights. Under ${X.enough}%, no listing. Over 100%, the price jumps on day one.`, `开始招股了：卖 ${n[0]}%，${n[1] < 0 ? '便宜卖' : n[1] ? '卖贵一点' : '合理价'}。大家有 3 晚下单。少于 ${X.enough}% 就上不了市；超过 100%，第一天就会涨。`)];
      case 'night': return [L(`Last night brought ${n[0]}%. We are at <b>${n[1]}%</b>, ${n[1] >= X.enough ? 'enough to get listed' : (X.enough - n[1]) + '% short'}. ${n[2]} ${n[2] === 1 ? 'night' : 'nights'} left.`, `昨晚多了 ${n[0]}%，现在有 <b>${n[1]}%</b>，${n[1] >= X.enough ? '已经够上市' : '还差 ' + (X.enough - n[1]) + '%'}。还有 ${n[2]} 晚。`)];
      case 'yes': return [n[0] === 'tv' ? n[2] > 0 ? L(`You were great! Orders ${sgn(n[2])}, now <b>${n[1]}%</b>.`, `你讲得很好！订单 ${sgn(n[2])}，现在 <b>${n[1]}%</b>。`) : L(`You called the host "mum". It is a joke now. Orders ${sgn(n[2])}, now <b>${n[1]}%</b>.`, `你叫了主持人“妈”，现在到处都是你的视频。订单 ${sgn(n[2])}，现在 <b>${n[1]}%</b>。`) : L(`Done. Orders ${sgn(n[2])}, now <b>${n[1]}%</b>.`, `好了。订单 ${sgn(n[2])}，现在 <b>${n[1]}%</b>。`)];
      case 'no': return [L('OK, nothing changes. Go to the next day and I will write again.', '好，那就照旧。过了今天，我明早再找你。')];
      case 'late': return [L('You did not answer, so I changed nothing.', '你没回复，所以我什么都没改。')];
      case 'live': return [L(`We did it! You are listed. You sold ${n[0]}% and got <b>${usd(n[1])}</b>. First day: <b>${n[2] < 0 ? '−' : '+'}${Math.abs(n[2])}%</b>. You still own ${n[3]}%.`, `成功上市！你卖了 ${n[0]}%，收到 <b>${usd(n[1])}</b>。第一天 <b>${n[2] < 0 ? '−' : '+'}${Math.abs(n[2])}%</b>，你手上还有 ${n[3]}%。`), L('Your own office is ready: second floor, big window, four screens. Trade there for 60 seconds, 3 sessions a day. Trade well and your share climbs. Trade badly and everybody sees it. I write when somebody pays well for your shares.', '你的办公室准备好了：2 楼，大窗，四个屏幕。每个时段 60 秒，一天 3 个。打得好，股价就涨；打得差，全世界都看得到。有人出好价买你的股份，我会找你。')];
      case 'flop': return [L(`I am sorry. Only ${n[0]}%, and we needed ${X.enough}%. No listing, and the company lost 10% of its value. Try a lower price or sell a smaller part. You can start again today.`, `对不起，只有 ${n[0]}%，要 ${X.enough}% 才够。这次上不了市，公司跌了一成。下次试试便宜一点，或者卖少一点。今天就可以再试。`)];
      case 'buyer': return [L(`Good offer today: ${C.buyers[n[0]] ? tr(C.buyers[n[0]].name) : ''} wants ${n[1]}% and pays <b>${n[2]}% over the price</b>, ${usd(n[3])}. Only today.`, `今天有好价：${C.buyers[n[0]] ? tr(C.buyers[n[0]].name) : ''}想买 ${n[1]}%，出价<b>高于市价 ${n[2]}%</b>，也就是 ${usd(n[3])}。只限今天。`)];
      case 'stop': return [L(`The watchdog came. The fine is ${usd(n[0])}, and nobody can buy for ${n[1]} days. Please, less of that.`, `监管单位来过。罚了 ${usd(n[0])}，停牌 ${n[1]} 天。下次收敛一点吧。`)];
      case 'news': return VNEWS[n[0]] ? [VNEWS[n[0]]()[0], L(`What do we do? Tell me today. If we say nothing, the price moves another ${pcs(E.newsOf(n[0]).idle)} tonight.`, `我们该怎么做？今天要回答。如果没有回应，今晚股价会再 ${pcs(E.newsOf(n[0]).idle)}。`)] : [];
      case 'act': return VNEWS[n[0]] ? [`${VNEWS[n[0]]()[1][n[1]][1][n[2]]} <b class="${n[3] < 0 ? 'down' : 'up'}">${L(`Price ${pcs(n[3])}`, `股价 ${pcs(n[3])}`)}</b>${n[4] ? L(', cash ', '，现金 ') + (n[4] > 0 ? '+' : '−') + usd(Math.abs(n[4])) : ''}`] : [];
      case 'idle': return [L(`We said nothing, and people thought the worst. Price ${pcs(n[1])}.`, `我们没出声，大家就越想越糟。股价 ${pcs(n[1])}。`)];
      case 'bye': return [L(`All sold. You put in ${usd(n[0])} and got ${usd(n[1])} back. In ${n[2]} days you can start a new one. Call me.`, `全卖掉了。你放了 ${usd(n[0])}，拿回 ${usd(n[1])}。${n[2]} 天后可以再开新公司，到时找我。`)];
    } return []; };
  const vivMine = x => x.k === 'act' ? VNEWS[x.n[0]] ? VNEWS[x.n[0]]()[1][x.n[1]][0] : '' : x.k === 'yes' || x.k === 'no' ? VASK[x.n[0]]({ n: [0, 0, 0, 0] })[x.k] : ''; // your own answer, as your bubble
  const vivRow = () => { if (!s.viv || !s.viv.m.length) return ''; const last = vivSay(s.viv.m[s.viv.m.length - 1]); return `<div class="friend vivrow"><button type="button" data-act="open-viv">${vivFace()}<b>Vivian</b> <em>${L('Listing manager', '上市经理')}</em>${s.viv.new ? `<i class="num">${s.viv.new}</i>` : ''}<small>${(last[last.length - 1] || '').replace(/<[^>]*>/g, '')}</small></button></div>`; };
  function vivSheet() {
    const c = s.co, asks = c && c.st === 'book' && c.ask, m = s.viv ? s.viv.m : [], x = asks && [...m].reverse().find(z => z.k === c.ask), q = x && VASK[x.k](x); let day = 0;
    const lines = m.map(z => { const top = z.d !== day ? `<p class="vday num">${L('Day ', '第 ')}${day = z.d}${L('', ' 天')}</p>` : '', mine = vivMine(z); return top + (mine ? `<p class="mine"><span>${mine}</span></p>` : '') + vivSay(z).map((t, i) => z.k === 'news' && !i ? `<div class="vnews ${z.n[1] < 0 ? 'down' : 'up'}"><small>${L(`BREAKING NEWS`, `突发消息`)}${newsShop(z.n[0])}</small><b>${t}</b><em class="num">${L(`Price ${pcs(z.n[1])}`, `股价 ${pcs(z.n[1])}`)}</em></div>` : `<p><span>${t}</span></p>`).join(''); }).join('');
    const poor = q && c.ask === 'tv' && s.cash < E.coTv(s);
    const hot = c && c.st === 'live' && c.news && E.newsOf(c.news);
    const foot = hot && VNEWS[hot.id] ? `<div class="vivask">${hot.picks.map((p, i) => { const why = E.newsCan(s, i); return `<button type="button" class="btn cowide${i ? ' line2' : ''}" data-act="news-pick" data-i="${i}" ${why ? 'disabled' : ''}>${VNEWS[hot.id]()[1][i][0]}<small class="num">${why ? tr(why) : pickSay(p)}</small></button>`; }).join('')}</div>` : q ? `<div class="vivask"><div class="cobar"><i style="width:${Math.min(100, c.orders)}%"></i><u style="left:${E.T.co.enough}%"></u></div><p class="num soft">${L(`Orders now ${c.orders}%. The line is the ${E.T.co.enough}% you need.`, `现在订单 ${c.orders}%。那条线是上市需要的 ${E.T.co.enough}%。`)}</p><button type="button" class="btn cowide" data-act="co-answer" data-y="1" ${poor ? 'disabled' : ''}>${q.yes}<small class="num">${poor ? tr('Not enough cash.') : q.does}</small></button><button type="button" class="btn line2 cowide" data-act="co-answer">${q.no}<small>${L('Nothing changes', '照旧，什么都不变')}</small></button></div>`
      : c && c.st === 'new' ? `<button type="button" class="btn cowide" data-act="co-desk">${L('Choose how to list it', '选择怎样上市')}</button>` : c && c.st === 'live' && c.come.some(z => z.st < 2) ? `<button type="button" class="btn cowide" data-act="co-buyers">${L(`See today's buyers`, `看今天的买家`)}</button>` : c && c.st === 'book' ? `<p class="soft">${L('Nothing more to do today. Go to the next day.', '今天没有要做的了，去下一天吧。')}</p>` : '';
    return `<div class="chathead viv"><button type="button" class="tophone" data-act="phone-chat">‹ ${L('Messages', '消息')}</button><span class="vivname">${vivFace()}<span><b>Vivian</b><small>${L('Listing manager', '上市经理')}</small></span></span><button type="button" class="soft" data-act="close-sheet">${L('Close', '关闭')}</button></div><div id="chatmsgs" class="chatmsgs viv" role="log" aria-live="polite">${lines}</div>${foot}`;
  }
  function openViv() { E.vivRead(s); save(); openWith(vivSheet); drawPhone(); chatDown(); }
  const WIPE = { run: () => [L('Delete this run?', '删除这局？'), `${L('Day ' + s.day, '第 ' + s.day + ' 天')}${L(', ', '，')}${usd(E.worth(s))}${L('. All of it will be gone', '。全部会不见')}${online.user ? L(', on your other devices too', '，你另一台设备也一样') : ''}${L('.', '。')}`], net: () => [L('Delete your online save and account?', '删除网上存档和账户？'), L('Your phone and computer will not follow each other any more. The run on this device stays.', '手机和电脑以后不会再互相跟上。这台设备那局会留下。')] };
  const wipePop = (k, last) => { const [title, what] = WIPE[k](); return `<p class="who">${last ? L('SECOND AND LAST CHECK', '第二次确认，最后一次') : L('FIRST CHECK', '第一次确认')}</p><h2>${title}</h2><p>${what}</p><p>${L('It cannot be undone.', '不能复原。')}</p>${last ? `<label for="wipe-day">${L(`Type ${s.day} to delete`, `输入“${s.day}”才能删除`)}</label><input id="wipe-day" class="num" inputmode="numeric" autocomplete="off" maxlength="6">` : ''}<button class="btn" data-act="close-pop">${L('Keep it', '不删，继续玩')}</button><button class="btn line2" ${last ? `id="wipe-go" data-act="wipe-go" disabled` : 'data-act="ask-wipe-2"'} data-k="${k}">${last ? L('Delete for good', '永久删除') : L('I want to delete it', '我想删除')}</button>`; };
  const phoneSheet = () => `<div class="phone"><div class="pbar num"><b>${L('Day ', '第 ')}${s.day}${L('', ' 天')} · ${E.night(s) ? L('PM', '晚上') : L('AM', '白天')}</b><span class="pbtns">${Apps.on ? `<button type="button" class="x" data-act="apps-reset">${L('Reset', '还原')}</button><button type="button" class="x done" data-act="apps-edit">${L('Done', '完成')}</button>` : `<button type="button" class="x" data-act="apps-edit">${L('Edit', '编辑')}</button><button type="button" class="x" data-act="close-sheet">${L('Put away', '收起')}</button>`}</span></div>
    <div class="ptop"><p class="pcash num"><small>${L('Cash', '现金')}</small>${usd(s.cash)}</p>${Apps.on ? '' : here.chip('phone')}</div>
    ${Apps.on ? `<p class="appshint">${L('Hold an app and drag it where you want it.', '按住 app，拖到你想要的位置。')}</p>` : ''}<div class="apps${Apps.on ? ' editing' : ''}">${Apps.sort(APPS()).map(([k, c, name, act, dot, soon, glows]) => `<button type="button" class="${glows && !Apps.on ? 'glows' : ''}" data-app="${k}"${Apps.on ? '' : ` data-act="${act}"${soon ? ` data-id="${soon}"` : ''}`}><span class="icon${soon ? ' soon' : ''}" style="background:${c}"><svg viewBox="0 0 48 48" aria-hidden="true">${ICON[k]}</svg>${dot ? `<i${dot > 0 && dot !== true ? ' class=\"many num\"' : ''} title=\"${L('Needs you', '要你处理')}\">${dot > 0 && dot !== true ? few(dot) : ''}</i>` : ''}</span>${name}${soon ? `<small>${L('Not open yet', '未开放')}</small>` : ''}</button>`).join('')}</div></div>`;
  /* ---------- messages: real players, see account/chat.sql. Only friends who said yes can write. ---------- */
  const chatOn = !!(window.ONLINE_TEST || ONLINE).chat, CHAT = 'system-game-chat2'; // 2: since the notice that the owner can see messages. Everybody says yes once more
  let chatAsk = 0; // 1: the server was asked if they said yes on another phone
  let chat = { code: '', list: null, who: null, msgs: null, draft: '', add: '', down: false, busy: false };
  const chatYes = () => { try { return !!account.user && localStorage.getItem(CHAT) === account.user.id; } catch (e) { return false; } };
  const chatWas = () => { try { return chatYes() || !!account.user && localStorage.getItem('system-game-chat') === account.user.id; } catch (e) { return false; } }; // said yes to messages at any time: trading with friends goes on
  const chatErr = e => toast({ PT404: L('Nobody has this code.', '没人用这个号码。'), PT409: L('That is your own code.', '这是你自己的号码。'), PT422: L('That is not allowed.', '这些字不能用。'), PT429: L('Too fast. Wait a moment.', '太快了，等一下。'), PT403: L('You are not friends any more.', '你们已经不是朋友。') }[e && e.code] || L('No connection. Try again later.', '连不上网，晚点再试。'));
  const chatTold = () => { try { return chatYes() || !chatWas() || !!localStorage.getItem(CHAT + '-seen'); } catch (e) { return true; } }; // used messages before and has not met the new notice yet: a plain dot
  const chatNew = () => (chat.list || []).reduce((n, f) => n + (f.state === 'asks' ? 1 : +f.unread || 0), 0) + (s.viv && s.viv.new || 0), few = n => n > 99 ? '99+' : n; // friends' messages, friend requests and Vivian
  const chatClock = at => new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
  const chatDay = at => { const d = new Date(at), ago = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(d).setHours(0, 0, 0, 0)) / 864e5); return ago === 0 ? L('Today', '今天') : ago === 1 ? L('Yesterday', '昨天') : `${d.getDate()}/${d.getMonth() + 1}`; };
  // A tap on anything you hold: js/holding.js
  const hold = Holding({ E, s: () => s, usd: c => usd(c), price: c => price(c), tr: x => tr(x), esc: x => esc(x), pop, show, pct, dt, opt, fund: id => mkFind(id), real: () => realNow(), skip: () => acts['to-evening'](), page: (k, id) => k === 't' ? acts['open-trade']({ t: id }) : acts[{ idx: 'open-index', fund: 'open-fund', mk: 'who-fund', dt: 'dt-open', opt: 'opt-open' }[k]]({ id }),
    mk: { ready: () => mkReady() && !!mk.funds, sync: async () => { if (mkSee()) await mkSync(); }, buy: (id, n) => { mk.sum = n; return mkActs['mk-buy']({ id }); }, sell: (id, p) => { const was = mk.cut; mk.cut = p; return Promise.resolve(mkActs['mk-sell']({ id })).finally(() => { mk.cut = was; }); } },
    trade: (k, side, id, n, p) => { const from = s.cash, long = k === 't' && s.pos[id] && s.pos[id].qty > 0, won = k === 'fund' ? Math.round(fundWon(s.fund) * n / s.fund.v) : 0, r = k === 't' ? side === 'sell' ? E.close(s, id, n) : long ? E.buy(s, id, n) : E.short(s, id, n) : k === 'idx' ? side === 'sell' ? E.idxCut(s, p / 100) : E.idxAdd(s, n) : side === 'sell' ? E.fundTake(s, n) : E.fundPut(s, s.fund.mix, n); after(r, side === 'buy' ? L('Added', '已加仓') : ''); if (r.ok && side === 'sell') cashIn(k === 'fund' ? won : r.profit, from, s.cash); },
    closeAll: async on => { const from = s.cash; let won = 0; if (on.includes('stock')) { const r = E.closeAll(s); if (!r.ok) { after(r); return; } won += r.profit; cashQuiet = true; after(r); cashQuiet = false; } if (on.includes('fund') && s.fund) { won += fundWon(s.fund); E.fundTake(s, s.fund.v); } save(); draw(); if (on.includes('real')) return realClose(from, won); cashIn(won, from, s.cash); } });
  const lotSheet = () => sitePage(lotto.html(), L('lottery', '彩票'));
  const lotto = Lotto({ E, s: () => s, ready: () => mkReady() && SLOT < 2, gate: () => mkReady() && SLOT < 2 ? '' : `<p>${L('The pool is shared by real players, so sign in first. It belongs to life 1.', '奖池由所有真人玩家共用，请先登录。彩票属于人生 1。')}</p>`, call: (f, b) => cloud.market(f, b), save: () => save(), draw: only => only ? reopen() : draw(), show, toast, play: k => Sound.play(k), open: () => sheet.open && openSheet === lotSheet, quiet: () => Fund.busy || pop.open });
  const here = Here({ told: () => { if (mk.lampMe === 'yes') lampGet(true); }, ready: () => chatOn && !!cloud && !!account.user && !!s, friends: () => SLOT < 2 && chatYes() && !!s.me && !!chat.code, call: b => cloud.chat('here', b), last: b => cloud.last('chat_here', b),
    draw: now => { if (chatOpen() && !chat.who || sheet.open && sheet.querySelector('.phone') && !Apps.on) { if (now || !sheet.querySelector('.hmenu')) chatDraw(); } else if (chatOpen()) { const e = sheet.querySelector('.hwho'); if (e) e.innerHTML = hereWho(); } } });
  const hereWho = () => here.light(chat.who) + here.name(chat.who);
  const chatLine = f => `<div class="friend"><button type="button" data-act="chat-with" data-k="${esc(f.code)}"><b>${esc(f.name)}${here.light(f.code)}</b>${f.last && f.at ? `<time class="num">${chatDay(f.at) === chatDay(Date.now()) ? chatClock(f.at) : chatDay(f.at)}</time>` : ''}${+f.unread ? `<i class="num">${int(+f.unread)}</i>` : ''}<small>${f.last ? esc(f.last) : L('Say hello', '打声招呼')}</small></button></div>`;
  function chatSheet() {
    const asks = (chat.list || []).filter(f => f.state === 'asks').length, ready = cloud && SLOT < 2 && account.user && s.me && chatYes() && chat.list, open = ready && (chat.adding === undefined ? !chat.list.some(f => f.state === 'friend') : chat.adding);
    const title = head(L('Message', '消息'), '', ready ? `<button type="button" class="x addf" data-act="chat-adding" aria-expanded="${!!open}"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="8" r="4"/><path d="M2.500 20c.4-4.600 3.300-7 7.500-7s7.100 2.400 7.500 7M19 6v6M16 9h6"/></svg>${L('Add friend', '加好友')}${asks ? `<i class="num">${asks}</i>` : ''}</button>` : '') + (ready ? here.chip('chat') : '') + vivRow();
    if (!cloud) return title + `<p>${L('Messages only work in Life 1, on the game website.', '消息只在人生 1，而且要在游戏网站才能用。')}</p>`;
    if (SLOT > 1) return title + `<p>${L('Friends and the fund market belong to life 1. Switch to it in Settings.', '朋友和基金市场属于人生 1。请到「设置」切换回去。')}</p>`;
    if (!account.user) return title + `<p>${L('Sign in first, so your friends can find you.', '先登录，朋友才找得到你。')}</p><button type="button" class="btn" style="width:100%" data-act="acct-in">${L('Sign in with Google', '用 Google 登录')}</button>`;
    if (!s.me) return title + `<p>${L('Pick a name first.', '先改个名字。')}</p><button type="button" class="btn" style="width:100%" data-act="open-me">${L('Pick a name', '改名')}</button>`;
    if (!chatYes()) return title + `<h3 class="notice">${L('Privacy notice', '隐私通知')}</h3><p>${L('<b>The system stores messages sent here, and a moderator can see them.</b> Records are deleted automatically after 30 days.', '<b>后台会看到这里的消息</b>，30 天后会自动删除记录。')}</p><p>${L('Do not send passwords, addresses or phone numbers.', '请不要发送密码、地址和电话号码。')}</p><button type="button" class="btn" style="width:100%" data-act="chat-start">${L('OK, continue', '明白，继续')}</button><button type="button" class="btn line2" style="width:100%;margin-top:8px" data-act="close-sheet">${L('Not now', '暂时不用消息')}</button><p class="soft" style="font-size:14px">${L('You can play without it. You just cannot send messages. ', '不用也可以照常玩，只是不能发消息。')}<a href="privacy.html" target="_blank" rel="noopener">${L('Privacy page', '隐私页面')}</a></p>`;
    const of = k => (chat.list || []).filter(f => f.state === k);
    if (chat.who) { const f = of('friend').find(f => f.code === chat.who); if (f) { const bg = s.wear.on.talk, pic = talkPic(bg); return `<div class="talkpg${pic ? ` tk-${E.wearOf(bg).pic}" data-talk="1` : ''}">${pic ? `<style>#sheet:has(.talkpg[data-talk]) { background-image: url("${pic}"); }</style>` : ''}<div class="chathead"><button type="button" class="tophone" data-act="chat-back">‹ ${L('All messages', '所有消息')}</button><b>${esc(f.name)}${here.on() ? `<small class="hwho">${hereWho()}</small>` : ''}</b><button type="button" class="soft" data-act="chat-more">${L('Remove', '删除')}</button></div><div id="chatmsgs" class="chatmsgs" role="log" aria-live="polite">${chatMsgs(f)}</div><div class="chatbox"><input id="chat-in" maxlength="200" autocomplete="off" enterkeyhint="send" aria-label="${L('Message', '消息')}" placeholder="${L('Write a message', '输入消息')}" value="${esc(chat.draft)}"><button type="button" class="btn" data-act="chat-send">${L('Send', '传送')}</button></div></div>`; } }
    return title + (chat.down && !chat.list ? `<p>${L('No connection. Try again later.', '连不上网，晚点再试。')}</p>` : !chat.list ? `<p class="soft">${L('One moment', '等一下')}</p>` : `<div class="addbox" ${open ? '' : 'hidden'}><div class="mycode"><span>${L('Your friend code', '你的朋友号码')}<b class="num">${esc(chat.code)}</b></span><button type="button" class="btn line2" data-act="chat-copy">${L('Copy', '复制')}</button></div>
      <div class="chatbox"><input id="chat-add" maxlength="6" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="done" aria-label="${L("A friend's code", '朋友的号码')}" placeholder="${L("A friend's code", '朋友的号码')}" value="${esc(chat.add)}"><button type="button" class="btn" data-act="chat-add">${L('Add', '加朋友')}</button></div></div>
      ${of('asks').map(f => `<div class="friend asks"><p><b>${esc(f.name)}</b> ${L('wants to be your friend', '想加你为朋友')}</p><div><button type="button" class="btn" data-act="chat-yes" data-k="${esc(f.code)}">${L('Yes', '答应')}</button><button type="button" class="btn line2" data-act="chat-no" data-k="${esc(f.code)}">${L('No', '不要')}</button><button type="button" class="btn line2" data-act="chat-block" data-k="${esc(f.code)}">${L('Block', '封锁')}</button></div></div>`).join('')}
      ${here.sum(of('friend'))}${here.sort(of('friend')).map(chatLine).join('') || (of('asks').length ? '' : `<p class="soft">${L('No friends yet. Send your code to a friend, or type theirs.', '还没有朋友。把你的号码给朋友，或输入他们的。')}</p>`)}
      ${of('asked').map(f => `<div class="friend wait"><span>${esc(f.name)}<small>${L('Has not answered yet', '还没答应')}</small></span><button type="button" class="soft" data-act="chat-no" data-k="${esc(f.code)}">${L('Take back', '取消')}</button></div>`).join('')}
      ${chat.blocked && chat.blocked.length ? `<button type="button" class="blkbtn" data-act="chat-blocked" aria-expanded="${!!chat.blkOpen}">${L('Blocked', '已拉黑')} <b class="num">${chat.blocked.length}</b><i aria-hidden="true">${chat.blkOpen ? '▴' : '▾'}</i></button>${chat.blkOpen ? chat.blocked.map(f => `<div class="friend wait"><span>${esc(f.name)}</span><button type="button" class="soft" data-act="chat-unblock" data-k="${esc(f.code)}">${L('Unblock', '解除拉黑')}</button></div>`).join('') : ''}` : ''}`);
  }
  const chatMsgs = f => !chat.msgs ? `<p class="soft">${L('One moment', '等一下')}</p>` : chat.msgs.map((m, i) => (i && chatDay(chat.msgs[i - 1].at) === chatDay(m.at) ? '' : `<div class="chatday num">${chatDay(m.at)}</div>`) + `<p class="${m.mine ? 'mine' + bubOf(s.wear.on.bub) : bubOf(f.bub)}"><span>${esc(m.body)}</span><small class="num">${chatClock(m.at)}</small></p>`).join('') || `<p class="soft">${L('Say hello', '打声招呼')}</p>`;
  function drawPhone() { const ph = $('phone'); ph.hidden = s.phase !== 'free'; $('bar').classList.toggle('four', !ph.hidden); ph.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 2h10v20H7z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M10.500 18.500h3" stroke="currentColor" stroke-width="2"/></svg>${vivWaits() && !s.viv.new ? L(`Reply`, `未回复`) : L('Phone', '电话')}${chatNew() ? `<i class="many num">${few(chatNew())}</i>` : s.power.on && !vivWaits() && chatTold() ? '' : '<i></i>'}`; ph.classList.toggle('glows', vivWaits()); ph.classList.toggle('onglow', !!ph.querySelector('i')); } // red while something in the phone waits for you
  const chatOpen = () => sheet.open && openSheet && openSheet.chat;
  function chatDraw() { // keeps what you are typing
    drawPhone(); if (!chatOpen()) { if (sheet.open && sheet.querySelector('.phone')) reopen(); return; }
    const id = document.activeElement && document.activeElement.id, at = id && document.activeElement.selectionStart; reopen(); chatDown();
    if (id === 'chat-in' || id === 'chat-add') { const el = $(id); if (el) { el.focus({ preventScroll: true }); el.setSelectionRange(at, at); } }
  }
  const chatDown = () => { const el = $('chatmsgs'); if (el) el.scrollTop = el.scrollHeight; };
  async function chatLoad(quiet) { // the list, and the open conversation
    if (!chatOn || !cloud || !chatYes() || !s.me || chat.busy) return;
    chat.busy = true; const who = chat.who, was = JSON.stringify([chat.list, chat.msgs, chat.code, chat.down, chat.blocked]);
    try {
      if (!chat.code || chat.name !== s.me.name) { chat.code = await cloud.chat('open', { p_name: s.me.name }); chat.name = s.me.name; }
      const msgs = who ? await cloud.chat('read', { p_code: who }) : null; chat.list = await cloud.chat('list', {}) || [];
      if (!chat.blocked && chatOpen()) try { chat.blocked = await cloud.chat('blocked', {}) || []; } catch (e) { chat.blocked = []; }
      const bub = s.wear.on.bub, told = localStorage.getItem(CHAT + '-bub') || ''; // friends see your bubble, so the server has to know it
      if (bub !== told) try { await cloud.chat('bubble', { p_id: bub }); localStorage.setItem(CHAT + '-bub', bub); } catch (e) { /* the next time */ }
      if (who === chat.who) { chat.msgs = msgs; if (who && !chat.list.some(f => f.code === who && f.state === 'friend')) chat.who = null; }
      chat.down = false;
    } catch (e) { chat.down = true; if (e.code === 'PT403') { chat.who = null; chat.msgs = null; } if (!quiet) chatErr(e); }
    chat.busy = false; if (JSON.stringify([chat.list, chat.msgs, chat.code, chat.down, chat.blocked]) !== was) chatDraw(); else drawPhone();
    if (who !== chat.who) chatLoad(true); // you opened another one meanwhile
  }
  async function chatDo(fn, body, then) { // one tap, one request
    if (chat.acting) return; chat.acting = true;
    try { const r = await cloud.chat(fn, body); if (then) then(r); } catch (e) { chatErr(e); }
    chat.acting = false; chatLoad(true);
  }
  function chatKnow() { if (!chatYes() && cloud && account.user && !chatAsk) { chatAsk = 1; cloud.chat('agree', { p_yes: false }).then(yes => { if (yes === true) { localStorage.setItem(CHAT, account.user.id); if (chatOpen()) chatGo(); else chatLoad(true); } }).catch(() => { chatAsk = 0; }); } }
  function chatGo() { chatKnow(); try { localStorage.setItem(CHAT + '-seen', '1'); } catch (e) { /* the dot stays */ } drawPhone(); openWith(chatSheet); openSheet.chat = true; chatDown(); chatLoad(); }
  if (chatOn) { let n = 0; setInterval(() => { n++; if (document.visibilityState === 'visible' && (chatOpen() ? chat.who || n % 2 === 0 : n === 1 || n % 12 === 0)) { if (n === 1) chatKnow(); chatLoad(true); } }, 5000); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') chatLoad(true); }); }
  const DISHES = { rbun: '<ellipse cx="32" cy="50" rx="25" ry="5" fill="#0002"/><path d="M9 40q0-20 23-20t23 20q0 9-23 9T9 40z" fill="#e59a3a"/><path d="M11 34q3-14 21-14t21 14q-21 7-42 0z" fill="#ffd35c"/><path d="M20 23l-4 11M29 20l-2 16M38 20l2 16M46 24l4 10M14 29q18 6 37 0" stroke="#d98f1f" stroke-width="1.800" fill="none"/><path d="M8 40h48v5H8z" fill="#fff3c0"/><path d="M10 45q22 9 44 0v2q-22 10-44 0z" fill="#c97a26"/>',
    coffee: '<ellipse cx="32" cy="57" rx="15" ry="4" fill="#0002"/><path d="M19 18h26l-4 38q-9 3-18 0z" fill="#cfe6f2"/><path d="M20 27h24l-3 28q-9 3-18 0z" fill="#8a5a3a"/><path d="M20 27h24l-.7 7q-11 4-22.600 0z" fill="#d9b48a"/><path d="M25 37h7v7h-7zM33 43h6v6h-6z" fill="#fff" opacity=".4"/><path d="M17 14h30v5H17z" fill="#fff"/><path d="M35 14l5-10" stroke="#e2433f" stroke-width="3" stroke-linecap="round"/>',
    sweet: '<ellipse cx="32" cy="54" rx="22" ry="5" fill="#0002"/><path d="M7 32h50q-1 21-25 21T7 32z" fill="#e8eef6"/><path d="M7 32h50q0 4-1 7H8q-1-3-1-7z" fill="#4b86c9"/><ellipse cx="32" cy="32" rx="25" ry="8" fill="#fff"/><ellipse cx="32" cy="32" rx="22" ry="6.500" fill="#2b2a33"/><circle cx="24" cy="31" r="5" fill="#fff"/><circle cx="35" cy="29" r="5" fill="#fff"/><circle cx="41" cy="33" r="4.500" fill="#ffd9e4"/><path d="M22 18q-4-5 0-9M32 16q-4-5 0-9M42 18q-4-5 0-9" stroke="#b9c2cf" stroke-width="2" fill="none" stroke-linecap="round"/>',
    chicken: '<ellipse cx="32" cy="55" rx="22" ry="5" fill="#0002"/><path d="M7 30h50q-1 24-25 24T7 30z" fill="#2f7f79"/><ellipse cx="32" cy="30" rx="25" ry="9" fill="#3d9a94"/><ellipse cx="32" cy="30" rx="22" ry="7" fill="#fbf6ea"/><path d="M13 29q4-9 13-8l-1 11q-8 1-12-3z" fill="#58b983"/><path d="M26 23l14-3 2 5-15 4zM27 29l15-4 1 5-15 4z" fill="#e8b06a"/><path d="M29 24l1 4M34 23l1 4M39 22l1 4" stroke="#b5773a" stroke-width="1.500"/><circle cx="48" cy="28" r="6" fill="#fff"/><circle cx="48" cy="28" r="3" fill="#ffb02e"/>',
    shake: '<ellipse cx="32" cy="58" rx="17" ry="4" fill="#0002"/><path d="M38 20L45 3" stroke="#e2574c" stroke-width="4" stroke-linecap="round"/><path d="M17 20h30l-4 37H21z" fill="#e7f0f6"/><path d="M19 25h26l-3 30H22z" fill="#8a5a3c"/><path d="M19 25h26l-1 9q-6 5-12 1t-12 2z" fill="#f6dc8a"/><path d="M15 17q4-11 17-11t17 11z" fill="#fff"/><path d="M14 16h36v6H14z" fill="#f0b429"/><path d="M22 14q3-7 11-6" stroke="#6b432b" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M44 34q15-2 15-15l3-1q3 23-19 24z" fill="#ffd35c"/><path d="M59 19l1-4 3 1-1 3z" fill="#7a5a2a"/>',
    wagyu: '<ellipse cx="32" cy="54" rx="26" ry="4" fill="#0002"/><path d="M6 24h52v28H6z" fill="#23262f"/><path d="M9 27h29v22H9z" fill="#fbf6ea"/><path d="M41 27h14v10H41z" fill="#58b983"/><path d="M41 39h14v10H41z" fill="#ffd35c"/><path d="M10 30l26-2v7l-26 2zM10 39l26-2v8l-26 2z" fill="#c8303f"/><path d="M13 32l7 2 6-4 8 2M13 42l6-2 8 3 7-3" stroke="#ffd9d9" stroke-width="1.800" fill="none"/><path d="M4 22h56v4H4z" fill="#c9a24a"/>' };
  const dishPic = id => `<svg class="dishpic" viewBox="0 0 64 64" aria-hidden="true">${DISHES[id] || ''}</svg>`;
  const deliverySheet = () => { const left = E.riderLeft(s), free = E.riderFree(s), got = (s.tally.order || 0) % E.T.riderFree, n = E.T.riderFree - 1 - got, bar = (name, v, low) => `<span class="${low ? 'down' : ''}">${name}<b class="num">${v}</b><i><u style="width:${v}%;${heat(v)}"></u></i></span>`;
    return head(L('Food delivery', '外卖'), left ? L(`${left} more ${left === 1 ? 'delivery' : 'deliveries'} today`, `今天还可以叫 ${E.riderLeft(s)} 次`) : L('No more today. Come back tomorrow', '今天的外卖叫完了，明天再来')) + `<div class="ridebars">${bar(L('Food', '饱足'), s.food, E.hunger(s))}${bar(BNAME.e(), s.body.e, lowBody('e'))}${bar(BNAME.m(), s.body.m, lowBody('m'))}</div>
      <div class="stamps"><b>${L('Stamps', '集点')}</b><span aria-hidden="true">${Array.from({ length: E.T.riderFree }, (_, i) => `<i class="${i < got ? 'on' : ''}${i === E.T.riderFree - 1 ? ' gift' : ''}">${i === E.T.riderFree - 1 ? L('Free', '免费') : i < got ? '✓' : ''}</i>`).join('')}</span><small>${free ? L('This one is free!', '这次免费！') : L(`${n} more and the next one is free`, `再叫 ${n} 次就送一餐`)}</small></div>
      <div class="dishes">${E.RIDER.map(x => { const p = E.riderPrice(s, x), best = (E.riderPick(s) || {}).id === x.id; return `<button type="button" class="rdish${best ? ' best' : ''}" data-act="order" data-id="${x.id}" ${!left || s.cash < p || !E.playing(s) || s.phase !== 'free' ? 'disabled' : ''}>${dishPic(x.id)}<span><b>${tr(x.name)}</b><small class="num">${riderGain(x)}</small></span><em class="num">${free ? L('Free', '免费') : usd(p)}</em></button>`; }).join('')}</div><p class="soft">${L('During the day only a delivery gives energy back, and it is quick for spirit too. The better dishes at the cafe and at home train Elegance and Fitness.', '白天只有外卖能补体力，精神也补得快。茶餐厅和家里的贵餐则加气质、体能。')}</p>`; };
  // The phone book. Somebody you do not know yet is simply not in it: no lock, no question mark
  // Colleagues answer from the rank with your own office on. Below it, say when, and which rank you are now.
  const mateRank = E.T.ownRoom, hasMates = () => s.phase === 'free' && !!s.job && s.desk.rank >= mateRank;
  const mateBox = () => hasMates() ? `<div class="cmates"><h3>${L('Colleagues: how right are they today?', '同事：今天谁准？')}</h3>${callList()}<p class="soft" style="font-size:14px">${L('A low number helps too: do the opposite of what they say.', '数字低也有用：跟他说的反着买。')}</p></div>`
    : s.job ? `<p><b>${L('Colleagues', '银行同事')}</b><br>${LOCK} ${L(`They answer your calls from rank ${mateRank + 1}, "${tr(C.desk.ranks[mateRank])}". You are rank ${s.desk.rank + 1} of ${C.desk.ranks.length} now, "${tr(C.desk.ranks[s.desk.rank])}".`, `升到第 ${mateRank + 1} 级“${tr(C.desk.ranks[mateRank])}”，他们才会接你电话。你现在是第 ${s.desk.rank + 1} 级“${tr(C.desk.ranks[s.desk.rank])}”，共 ${C.desk.ranks.length} 级。`)}</p>` : '';
  const proBox = () => { const them = pros(); return (them ? `<h3>${L('Professionals: they work for a fee', '专业人士：付钱就帮你做事')}</h3>${them}` : '') + nextFace(); };
  const callSheet = () => head(L('Calls', '打电话'), '') + `<div class="calls">${mateBox()}${proBox()}</div>`;
  // The small pictures on the list. Somebody who shows no page has only the first letter of the name
  const smallPic = k => { const r = k[0] === 'p' && (board || []).find(x => 'p' + x.place === k), line = k[0] === 'c' ? CASTLOOK[+k.slice(1)] : k === 'me' ? lookLine() : ((looks || []).find(x => 'p' + x.place === k) || {}).look;
    return `<i class="pfp" aria-hidden="true">${facePic(line, k === 'me' ? myPlace() : r ? +r.place : 0) || Portrait.draw({ frame: r ? TOP3[r.place] : '' }, `<b>${esc([...String(r ? r.name : '?')][0] || '?')}</b>`, r && TOP3[r.place] ? 'top3 ' + TOP3[r.place] : '')}</i>`; };
  const richSheet = () => head(mkOn ? L('Leaderboards', '排行榜') : L('Rich list', '富豪榜')) + `<div class="richapp">${$('board').innerHTML.replace(/<h2>.*?<\/h2>/, '').replace(/ hidden=""/g, '').replace(/<i class="pfp" data-k="(\w+)"><\/i>/g, (all, k) => smallPic(k)) || `<p>${L('No connection.', '连不上网。')}</p>`}</div>`;

  /* ---------- sheets ---------- */
  const duo = (a, b) => `<div class="duo"><div>${a}</div><div>${b}</div></div>`; // side by side on a computer, one under the other on a phone
  function openWith(fn) {
    openSheet = () => (onPhone && fn !== phoneSheet ? `<button type="button" class="tophone" data-act="open-phone">‹ ${L('Phone', '电话')}</button>` : '') + fn(); openSheet.of = fn; sheet.innerHTML = openSheet(); readAll(sheet);
    if (!sheet.open) sheet.showModal();
    sheet.scrollTop = 0;
  }
  /* iPhone: the keyboard can go away and leave the buttons at the bottom hanging in the middle of the screen. So a window that closes puts the keyboard away first, and after typing the bar is laid out anew. */
  const typing = () => { const a = document.activeElement; return !!a && /^(INPUT|TEXTAREA)$/.test(a.tagName) && a.type !== 'range' && a.type !== 'checkbox'; };
  const settle = () => { if (typing()) return; const b = $('bar'), x = window.scrollX, y = window.scrollY; b.style.display = 'none'; void b.offsetHeight; b.style.display = ''; window.scrollTo(x, y > 0 ? y - 1 : 1); window.scrollTo(x, y); };
  if (matchMedia('(pointer: coarse)').matches) {
    const soon = () => { for (const t of [80, 400, 900]) setTimeout(settle, t); }; let tall = window.visualViewport ? visualViewport.height : 0;
    document.addEventListener('focusout', e => { if (/^(INPUT|TEXTAREA)$/.test(e.target.tagName) && e.target.type !== 'range') soon(); });
    if (window.visualViewport) visualViewport.addEventListener('resize', () => { const h = visualViewport.height; if (h > tall + 100) soon(); tall = h; });
    for (const w of [sheet, pop]) { const shut = w.close.bind(w); w.close = v => { if (typing() && w.contains(document.activeElement)) document.activeElement.blur(); shut(v); }; }
  }
  sheet.addEventListener('close', () => { if (sheet.open) return; openSheet = null; onPhone = false; document.body.appendChild(toastEl); if (s) lessons.due(); });
  sheet.addEventListener('click', e => { if (e.target === sheet) { const b = sheet.getBoundingClientRect(); if (e.clientY < b.top || e.clientX < b.left || e.clientX > b.right) sheet.close(); } });
  const cashLine = () => `<div class="hcash num">${L('Cash to trade', '可用现金')} <b>${usd(s.cash)}</b></div>`;
  // The sound button: top right of the page, of the computer and of the trading desk
  const sndWord = () => Sound.on ? L('Turn sound off', '关掉音效') : L('Turn sound on', '打开音效');
  const sndIcon = () => `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M2 7.500h3.500L10 3.500v13l-4.500-4H2z" fill="currentColor"/><path d="${Sound.on ? 'M12.800 7.200a4 4 0 0 1 0 5.600M15 4.800a7.400 7.400 0 0 1 0 10.400' : 'M13 7.500l5 5M18 7.500l-5 5'}" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round"/></svg>`;
  const sndBtn = () => `<button type="button" class="snd" data-act="sound" title="${sndWord()}" aria-label="${sndWord()}">${sndIcon()}</button>`;
  const head = (title, sub, more = '') => `<div class="head"><div><h2>${title}</h2>${sub ? `<div class="soft num">${sub}</div>` : ''}</div>${more}<button type="button" autofocus class="x" data-act="close-sheet">${L('Close', '关闭')}</button></div>`;

  /* Line charts: the price of a stock (key = its ticker) or your own worth (key = 'me').
     Slide along the line, or use the arrow keys, to read any past day. */
  const points = v => v.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const indexSheet = () => { // the three companies together
    const h = E.index(s), n = h.length;
    return head(L('Market index', '大盘指数'), points(h[n - 1]) + (n > 1 ? ' ' + pct(h[n - 2], h[n - 1]) : '') + cashLine()) + `<div class="ixg${s.idx ? ' on' : ''}"><div class="ixbet">${idxBox()}</div><div class="ixsee">` + climCard() + chart('IDX') + `<ul class="running num">${E.COMPANIES.map(t => { const k = s.hist[t]; return `<li><span><b>${t}</b> ${tr(C.stocks[t].name)}${E.known3(s).includes(t) ? '' : L(' (after your debt)', '（还清债务才能买）')}</span><b class="${k.length > 1 ? cls(k[k.length - 1] - k[k.length - 2]) : ''}">${k.length > 1 ? pct(k[k.length - 2], k[k.length - 1]) : L('New', '新')}</b></li>`; }).join('')}</ul>
      <p class="soft" style="margin-top:12px">${L('Every company counts for 20%. It moves slower than they do: when all five go up 1% together, the index goes up 0.6%. It started at 1,000 on day 1. Over a long time it slowly rises, but bad weeks happen.', '五只各占 20%。大盘动得比它们慢：五只一起涨 1%，大盘就涨 0.6%。第 1 天是 1,000 点。长期会慢慢涨，但中间会有跌市。')}</p></div></div>`;
  };
  // The bet on the index: up or down, how many times, how much
  let iDir = 1; const iLev = 1; // no leverage any more
  const idxWord = x => (x.dir > 0 ? L('up', '买涨') : L('down', '买跌')) + (x.lev > 1 ? ` ×${x.lev}` : ''); // a bet from before v298 keeps its times until it is closed
  function idxBox() {
    const x = s.idx, why = E.canTrade(s), v = E.idxValue(s), off = why || E.shut(s) || !E.playing(s) ? 'disabled' : '';
    if (s.phase !== 'free') return `<p class="soft">${L('You can bet on the index once your debt is cleared.', '还清债务之后，就可以买指数。')}</p>`;
    if (x) return `<div class="terms num" style="--n:3"><span>${idxWord(x)}<b>${usd(x.stake)}</b></span><span>${L('Worth now', '现在值')}<b>${usd(v)}</b></span><span>${L('Unrealised P&amp;L', '未实现盈亏')}<b class="${cls(v - x.stake)}">${signed(v - x.stake)}</b></span></div>${idxOut()}`;
    if (!E.idxFree(s)) return `<h3>${LOCK} ${L('Bet on the whole market', '买大盘')}</h3><p>${L(`Be "${tr(C.desk.ranks[E.topRank])}" at the bank once and you can bet on the index. It stays open, even if you lose the rank.`, `在银行当过一次“${tr(C.desk.ranks[E.topRank])}”，就可以买大盘指数，之后降职也照样能买。`)}</p><p class="soft num">${s.job || s.desk.best > 0 ? L(`Your best rank so far: ${s.desk.best + 1} of ${C.desk.ranks.length}.`, `你目前最高到过第 ${s.desk.best + 1} 级，共 ${C.desk.ranks.length} 级。`) : L('You have never worked at the bank.', '你还没在银行工作过。')}</p>`;
    const max = E.idxMax(s), pick = (act, k, on, w, sub, no) => `<button type="button" class="btn line2" data-act="${act}" data-k="${k}" aria-pressed="${on}" ${no ? 'disabled' : ''}>${w}${sub ? `<small class="num">${sub}</small>` : ''}</button>`;
    return `<h3>${L('Bet on the whole market', '买大盘')}</h3>${why ? `<p class="warn">${tr(why)}</p>` + answerBtn() : ''}<div class="three two parts">${pick('idx-dir', 1, iDir > 0, L('It rises', '买涨'))}${pick('idx-dir', -1, iDir < 0, L('It falls', '买跌'))}</div>
      <p class="num" style="margin:10px 0">${iDir > 0 ? L('The index rises 1%, you win 1% of what you put in. It falls 1%, you lose 1%.', '指数涨 1%，你就赚投入金额的 1%。跌 1%，就亏 1%。') : L('The index falls 1%, you win 1% of what you put in. It rises 1%, you lose 1%.', '指数跌 1%，你就赚投入金额的 1%。涨 1%，就亏 1%。')}</p>
      ${dullNote()}<div class="${iDir < 0 ? 'falls' : 'rises'}">${cashBar('idx-open', max, 1000, !!off)}</div>${capUp('idx')}`;
  }
  // The portfolio: a ready mix or your own, in steps of 10%
  let fMix = C.mixes[0].mix.slice();
  const FCOL = ['#3f6fb5', '#2f9e8f', '#d9a441', '#c4527a'];
  /* One picture instead of sums: every mix on the same line, in dollars, for one week with your money.
     Red = what a bad week loses, green = what a good week makes, the dot = the average. */
  let fOpen = false, fWas = null; // the sliders of your own mix, and the mix before the last change
  const isMix = m => C.mixes.find(x => x.mix.join() === m.join());
  const three3 = v => Math.round(+(v / 100).toPrecision(3)) * 100;
  const week = (m, n) => { const x = E.fundWeek(m); return { low: three3(n * x.low), mean: three3(n * x.mean), high: three3(n * x.high) }; };
  // The fork: today is one point on the left, one week later it opens up to the highest and down to the worst. All mixes share one ruler.
  function fork(all, now, n, H) {
    const pad = 16, lo = Math.min(0, ...all.map(m => m.w.low)), hi = Math.max(1, ...all.map(m => m.w.high)), y = v => pad + (hi - v) / (hi - lo) * (H - 2 * pad), p = v => y(v).toFixed(1), z = p(0), w = now.w;
    const tri = (c, d, k) => `<polygon class="${k}" points="0,${z} 100,${p(c)} 100,${p(d)}"/>`, line = (v, k) => `<line class="${k}" x1="0" y1="${z}" x2="100" y2="${p(v)}"/>`;
    // Labels sit at their own height, but never on top of each other.
    const at = [y(w.high), y(w.mean), y(w.low)], half = [23, 10, 20];
    at[0] = Math.max(half[0], Math.min(at[0], H - 2 * (half[1] + half[2]) - half[0]));
    at[2] = Math.min(H - half[2], Math.max(at[2], at[0] + half[0] + 2 * half[1] + half[2]));
    at[1] = Math.max(at[0] + half[0] + half[1], Math.min(at[1], at[2] - half[2] - half[1]));
    const tie = (v, i) => `<line class="tie" x1="0" y1="${p(v)}" x2="100" y2="${at[i].toFixed(1)}"/>`;
    return `<div class="fork" role="img" aria-label="${L(`One week later: at the highest about ${signed(w.high)}, on average ${signed(w.mean)}, at the worst about ${signed(w.low)}`, `一个星期后：最高约 ${signed(w.high)}，平均 ${signed(w.mean)}，最差约 ${signed(w.low)}`)}" style="height:${H}px">
      <svg viewBox="0 0 100 ${H}" preserveAspectRatio="none" aria-hidden="true">${all.filter(m => m !== now).map(m => line(m.w.high, 'ghost') + line(m.w.low, 'ghost')).join('')}${tri(w.high, Math.max(0, w.low), 'win')}${w.low < 0 ? tri(Math.min(0, w.high), w.low, 'lose') : ''}<line class="base" x1="0" y1="${z}" x2="100" y2="${z}"/>${line(w.mean, 'mid')}${line(w.high, 'hi')}${line(w.low, w.low < 0 ? 'lo' : 'hi')}</svg>
      <svg viewBox="0 0 100 ${H}" preserveAspectRatio="none" aria-hidden="true">${tie(w.high, 0)}${tie(w.mean, 1)}${tie(w.low, 2)}</svg>
      <div class="says num${signed(w.high).length > 13 ? ' huge' : ''}"><span class="most${signed(w.high).length > 11 ? ' long' : ''}" style="top:${at[0].toFixed(1)}px">${L('Highest, about', '最高约')}<b>${signed(w.high)}</b></span><span class="avg" style="top:${at[1].toFixed(1)}px">${L('Average ', '平均 ')}<b>${signed(w.mean)}</b></span><span class="least" style="top:${at[2].toFixed(1)}px">${L('Worst, about', '最差约')}<b class="${cls(w.low)}">${signed(w.low)}</b></span></div>
    </div><div class="forkday"><span>${L('Today: ', '今天：')}${usd(n)}</span><span>${L('In 7 days', '7 天后')}</span></div>`;
  }
  function fundPlot(cash, mine) { // mine: the mix you are building, next to its buttons
    const f = s.fund, n = f ? f.v : cash >= E.T.fundMin ? cash : 10000000, own = !isMix(fMix), all = C.mixes.map(m => ({ ...m, w: week(m.mix, n), on: m.mix.join() === fMix.join() }));
    if (own) all.push({ id: '', w: week(fMix, n), on: true });
    const chart = fork(all, all.find(m => m.on), n, mine ? 160 : 210);
    if (mine) {
      let then = '';
      if (fWas) { const a = week(fWas, n), b = week(fMix, n), d = b.high - a.high, e = b.low - a.low; then = `<p class="then" role="status">${L('That change: ', '你刚刚改了：')}${L(`the highest is ${d < 0 ? 'down' : 'up'} `, d < 0 ? '最高少赚 ' : '最高多赚 ')}<b class="${cls(d)}">${usd(Math.abs(d))}</b>${L(`, the worst is ${e < 0 ? 'lower' : 'higher'} by `, e < 0 ? '，最差那边变差 ' : '，最差那边变好 ')}<b class="${cls(e)}">${usd(Math.abs(e))}</b></p>`; }
      return `<h3>${own ? L('Your own mix', '自己搭配') : L('Now: ', '现在：') + tr(isMix(fMix).name)}</h3>${chart}${then}`;
    }
    const row = m => `<button type="button" data-act="fund-mix" data-k="${m.id}" aria-pressed="${m.on}" class="week"><b>${tr(m.name)}</b><span>${L('Worst, about', '最差约')}<b class="${cls(m.w.low)}">${signed(m.w.low)}</b></span><span>${L('Highest, about', '最高约')}<b class="up">${signed(m.w.high)}</b></span></button>`;
    return `<h3>${f ? L(`Your ${usd(n)}, one week from now`, `你的 ${usd(n)}，一个星期之后`) : L(`Put in ${usd(n)}, one week later`, `投入 ${usd(n)}，一个星期之后`)}</h3><div class="weeks num">${all.filter(m => m.id).map(row).join('')}</div>${fOpen || own ? '' : chart}
      <p class="num">${L('Cash into your pocket every night: about ', '其中每晚发现金：约 ')}<b class="up">${usd(E.fundPays(fMix, n))}</b></p>`;
  }
  const fundWon = f => f.v - f.put + f.paid; // price change and dividends together
  function fundSheet() {
    const f = s.fund, same = f && f.mix.join() === fMix.join(), max = Math.max(0, Math.floor((s.cash - E.rentNow(s)) / 100) * 100);
    const take = (n, w) => `<button type="button" class="btn line2" data-act="fund-take" data-n="${n}">${w}<small class="num">${usd(n)}</small></button>`;
    return head(L('Portfolio', '投资组合'), L('Cash ', '现金 ') + usd(s.cash)) + (f ? `<div class="terms num" style="--n:3"><span>${L('Worth now', '现在值')}<b>${usd(f.v)}</b></span><span>${L('Paid to you', '已派息')}<b class="up">+${usd(f.paid)}</b></span><span>${L('Total result', '总盈亏')}<b class="${cls(fundWon(f))}">${signed(fundWon(f))}</b></span></div><p class="soft" style="font-size:14px">${L('The total is the price change plus the cash paid to you.', '总盈亏 = 涨跌 + 已经发给你的现金。')}</p>` : `<p>${L('Your money goes into four ETFs. Every night they pay you cash. You can take the money out at any time.', '你的钱会分到四只 ETF，每晚自动发现金给你。随时可以拿出来。')}</p>`) + `
      <div class="duo"><div><div id="weeks">${fundPlot(cents(max, picked['fund-put']))}</div></div><div>
      <button type="button" class="btn line2" style="width:100%;margin-bottom:12px" data-act="fund-own" aria-expanded="${fOpen || !isMix(fMix)}">${fOpen || !isMix(fMix) ? L('Use a ready mix', '改回现成方案') : L('Change it myself', '自己改比例')}</button>
      ${fOpen || !isMix(fMix) ? `<div id="mine">${fundPlot(cents(max, picked['fund-put']), true)}</div><p class="soft" style="font-size:14px">${L('More of one takes from the biggest other one. The picture changes at once.', '多加一只，就会自动从最多的那只减。上面的图马上变。')}</p><div class="mixbar" aria-hidden="true">${fMix.map((w, i) => w ? `<i style="flex:${w};background:${FCOL[i]}"></i>` : '').join('')}</div>
      ${C.funds.map((x, i) => `<div class="fund"><i style="background:${FCOL[i]}"></i><span><b>${tr(x.name)}</b><small class="soft">${tr(x.text)}</small></span><button type="button" data-act="fund-step" data-i="${i}" data-d="-10" aria-label="${tr(x.name)} -10%" ${fMix[i] ? '' : 'disabled'}>−</button><b class="num">${fMix[i]}%</b><button type="button" data-act="fund-step" data-i="${i}" data-d="10" aria-label="${tr(x.name)} +10%" ${fMix[i] < 100 ? '' : 'disabled'}>+</button></div>`).join('')}` : ''}
      ${f && !same ? `<button type="button" class="btn" style="width:100%;margin-bottom:12px" data-act="fund-save">${L('Change to this mix', '换成这个组合')}</button>` : ''}
      <h3>${L('Put money in', '放钱进去')}</h3>${cashBar('fund-put', max, E.T.fundMin, false)}
      <p class="soft" style="font-size:14px">${L('Not a hard limit: about 1 week in 20 is even better, and 1 in 20 is even worse.', '不是上限：大约 20 个星期有 1 个会赚更多，有 1 个会更差。')}</p>
      ${f ? `<h3>${L('Take money out', '把钱拿出来')}</h3><div class="three two">${take(Math.ceil(f.v / 2), L('Half', '一半'))}${take(f.v, L('All', '全部'))}</div>` : ''}</div></div>`;
  }
  const fundRow = () => s.fund ? `<button type="button" class="own" data-act="hold-open" data-k="fund"><span><b>${L('Portfolio', '投资组合')}</b><small class="soft">${L('Pays about ', '每天发约 ')}${usd(E.fixed(s, E.fundPays(s.fund.mix, s.fund.v)))}${L(' a day', '')}</small></span><span class="r"><b>${usd(s.fund.v)}</b><small class="${cls(fundWon(s.fund))}">${pct(s.fund.put || 1, (s.fund.put || 1) + fundWon(s.fund))}</small></span></button>`
    : E.fundOpen(s) ? `<button type="button" class="own" data-act="open-fund"><span><b>${L('Portfolio', '投资组合')}</b><small class="soft">${L('ETFs that pay you every night', '一篮子 ETF，每晚发钱给你')}</small></span><span class="r"><b>${L('Start', '开始')}</b></span></button>`
    : s.phase === 'free' ? `<p class="soft">${L(`Portfolio: opens when you are worth ${usd(E.T.fundAt)}.`, `投资组合：身家到 ${usd(E.T.fundAt)} 解锁。`)}</p>` : '';
  let span = 30; // days shown in your own chart, and on the page of somebody else
  const spanBtns = () => `<div class="spans">${[[7, L('7 days', '7 天')], [30, L('30 days', '30 天')], [59, L('Longest', '最长')]].map(([d, w]) => `<button type="button" data-act="span" data-n="${d}" aria-pressed="${span === d}">${w}</button>`).join('')}</div>`;
  function series(key) {
    if (key === 'IDX' || E.COMPANIES.includes(key)) { // candles: the last 30 days
      const all = key === 'IDX' ? E.index(s) : s.hist[key], n = Math.min(30, all.length), at = all.length - n, k = s.k[key], u = key === 'IDX' ? 100 : 1;
      const c = Array.from({ length: n }, (_, i) => { const j = at + i, x = k[k.length - all.length + j], was = all[Math.max(0, j - 1)]; return x ? { o: x[0] / u, hi: x[1] / u, lo: x[2] / u, vol: x[3] } : { o: was, hi: Math.max(was, all[j]), lo: Math.min(was, all[j]), vol: 0 }; });
      const avg = all.map((_, j) => { const a = all.slice(Math.max(0, j - 9), j + 1); return a.reduce((p, q) => p + q, 0) / a.length; });
      return { h: all.slice(at), c, avg: avg.slice(at), prev: at ? all[at - 1] : 0, from: s.day - n + 1, money: key === 'IDX' ? points : price };
    }
    if (key === 'who') return { ...whoCut(whoData()), money: usd };
    if (key !== 'me') return { h: s.hist[key], from: s.day - s.hist[key].length + 1, money: price };
    const h = s.track.w.slice(); // the last point is live
    h[h.length - 1] = E.made(s);
    const m = E.market(s), n = Math.min(h.length, m.length, span + 1), mine = h.slice(-n), mk = m.slice(-n); // the market line starts at the same money as yours
    return { h: mine, m: mk.map(v => mine[0] * v / mk[0]), from: s.day - n + 1, money: usd };
  }
  const level = (h, v) => { const lo = Math.min(...h), hi = Math.max(...h); return hi === lo ? 50 : 6 + (hi - v) / (hi - lo) * 88; };
  // Candles. Full = more shares than usual changed hands, hollow = fewer. The thin line is the 10-day average.
  /* What you can read from a chart, learned at the bank. One for every promotion. */
  const TOOLN = { ma: () => L('10-day line (MA10)', '10 日线（MA10）'), vol: () => L('Trading volume', '交易量'), rsi: () => L('Overbought or oversold (RSI)', '超买超卖（RSI）'), vwap: () => L('Average paid today (VWAP)', '今天平均成交价（VWAP）'), macd: () => L('Speed (MACD)', '力道（MACD）'), fair: () => L('Fair price line', '合理价线'), mood: () => L('Market mood', '大盘气氛'), sum: () => L('All together', '综合判断') };
  const TOOLW = { ma: () => L('See if the price is strong or weak.', '看股价偏强还是偏弱。'), vol: () => L('See if a rise is likely to go on or turn.', '看涨势会继续还是掉头。'), rsi: () => L('See when a stock was bought or sold too much. For ZAP, GLM and AUR.', '看股票有没有炒过头。适合 ZAP、GLM、AUR。'), vwap: () => L('See if buyers or sellers are winning today. For the trading desk.', '看今天是买家还是卖家占上风。交易台专用。'), macd: () => L('See if a price is gaining or losing strength.', '看股价是越来越有力，还是没力了。'), fair: () => L('See if a stock is cheap or dear.', '看股票现在便宜还是贵。'), mood: () => L('See if it is a good or a bad time for the whole market.', '看整个大盘景气好不好。'), sum: () => L('Adds up everything you can read, in one answer.', '把你会的全部加起来，直接给一个答案。') };
  const SAYS = {
    ma: x => x.v > 0 ? L('Above its 10-day average: strong', '高于 10 日平均：偏强') : L('Below its 10-day average: weak', '低于 10 日平均：偏弱'),
    vol: x => x.rose ? x.full ? L('Rose with many buyers: tends to go on', '很多人买着涨：偏向继续涨') : L('Rose with few buyers: may turn', '没什么人买也涨：小心掉头') : x.full ? L('Fell with many sellers: tends to go on', '很多人卖着跌：偏向继续跌') : L('Fell with few sellers: may bounce', '没什么人卖也跌：有机会反弹'),
    rsi: x => x.off ? L('Says little about calm ones like this', '这只太稳了，看 RSI 没用') : x.v < 0 ? L(`${x.r}: overbought, may fall back`, `${x.r} 分，超买：炒得太热，小心回跌`) : x.v > 0 ? L(`${x.r}: oversold, may bounce`, `${x.r} 分，超卖：跌得太惨，有机会反弹`) : L(`${x.r}: normal`, `${x.r} 分：正常，看不出来`),
    macd: x => x.off ? L('Needs 20 days of prices first', '要有 20 天股价才能算') : x.v > 0 ? x.cross ? L('Golden cross just now: getting stronger', '刚刚黄金交叉：开始转强') : L('Quick line above slow line: strong', '快线高于慢线：有力') : x.cross ? L('Death cross just now: getting weaker', '刚刚死亡交叉：开始转弱') : L('Quick line below slow line: weak', '快线低于慢线：没力'),
    fair: x => { const k = Math.round(Math.abs(x.d) * 100); return L(`Fair price ${price(x.at)}, now ${k}% ${x.d > 0 ? 'dearer' : 'cheaper'}`, `合理价 ${price(x.at)}，现在${x.d > 0 ? '贵' : '便宜'}了 ${k}%`) + (x.v < 0 ? L(': may fall back', '：小心回跌') : x.v > 0 ? L(': may climb back', '：有机会涨回') : L(': about right', '：差不多')); },
    mood: x => x.gold ? x.v > 0 ? L('Bear market: worried people buy gold', '熊市：大家担心，买黄金避险') : L('Bull market: few people want gold', '牛市：没什么人想买黄金') : x.v > 0 ? L('Bull market: most things slowly rise', '牛市：多数股票会慢慢涨') : L('Bear market: most things slowly fall', '熊市：多数股票会慢慢跌'),
    sum: x => x.v > 0 ? L('Added up: leans up', '合起来算：看涨') : x.v < 0 ? L('Added up: leans down', '合起来算：看跌') : L('Added up: no clear answer', '合起来算：看不出来，不要勉强') };
  // The same things for somebody who has never seen a chart
  const TOOLX = {
    ma: () => L('The average price of the last 10 days. When today is above the orange line, people now pay more than they did, and that tends to go on. It is slow: after a sharp turn it notices late.', '过去 10 天的平均价。现在的价钱高于橙线，就是大家肯付得比之前贵，通常会继续。它反应慢，突然转向会晚几天才知道。'),
    vol: () => L('How many shares changed hands, like the number of people in a shop. A rise with a crowd is solid. A rise with nobody there falls back easily.', '今天有多少股换手，就像店里的人潮。很多人买着涨，涨得稳。没什么人也涨，就很容易跌回来。'),
    rsi: () => L('A score from 0 to 100 for the last 14 days. Over 70 is overbought: like a rubber band pulled too far, it tends to snap back. Under 30 is oversold: the same, the other way.', '0 到 100 分，算最近 14 天。超过 70 叫超买，像橡皮筋拉到底，通常会弹回来。低于 30 叫超卖，道理一样，方向相反。'),
    vwap: () => L('The average price everybody paid today. Above it, today\'s buyers are winning and tend to keep buying. Below it, sellers are in charge. Day traders look at this line first.', '今天所有人成交的平均价。价钱高于它，就是今天买的人有赚，通常会继续买。低于它，就是卖家当家。日内交易员第一个看的就是这条线。'),
    macd: () => L('Two lines that show speed. Blue crossing above orange is a golden cross: the price gains strength. Crossing below is a death cross: it loses strength. Taller bars, more strength.', '用两条线看力道。蓝色快线往上穿过橙色慢线，叫黄金交叉，就是开始有力。往下穿过就叫死亡交叉，就是开始没力。柱子越高，力道越大。'),
    fair: () => L('What the company is really worth, more or less. A price far away from it is slowly pulled back. Slowly: it can take weeks.', '公司大约值多少钱。股价离开太远，会慢慢被拉回来。是慢慢，可能要等几个星期。'),
    mood: () => L('A bull market lifts nearly everything, a bear market pulls nearly everything down. Good stocks fall in a bear market too. Only AUR, the gold mine, tends to go the other way.', '牛市的时候，几乎每只都涨。熊市的时候，好股票也会跟着跌。只有 AUR 金矿通常相反。'),
    sum: () => L('Counts all the signs together. More of them agree, more likely it is right. It can still be wrong.', '把所有信号加起来算。越多信号说同一件事，越可信。但还是会有错。') };
  // Switches, like a real chart: what is drawn. Kept on this device.
  const SWITCH = { ma: 'MA10', vol: ['Volume', '交易量'], rsi: 'RSI', macd: 'MACD', fair: ['Fair price', '合理价'] };
  let chartOn; try { chartOn = JSON.parse(localStorage.getItem('system-game-charts2')); } catch (e) {} if (!chartOn || typeof chartOn !== 'object') chartOn = { ma: true, vol: true, rsi: true, macd: true, fair: true };
  const drawn = k => E.knows(s, k) && !!chartOn[k];
  const switches = key => E.learned(s) ? `<div class="switches" role="group" aria-label="${L('Lines on the chart', '图表显示什么')}">${Object.keys(SWITCH).filter(k => k !== 'fair' || key !== 'IDX').map(k => { const n = Array.isArray(SWITCH[k]) ? L(...SWITCH[k]) : SWITCH[k], ok = E.knows(s, k); return `<span><button type="button" data-act="chart-sw" data-k="${k}" ${ok ? `aria-pressed="${!!chartOn[k]}"` : 'class="shut"'}>${ok ? '' : LOCK}${n}</button>${quest(n, TOOLX[k]() + lessons.link(k))}</span>`; }).join('')}</div>` : '';
  function panes(key, n) { // the small charts under the big one
    const all = key === 'IDX' ? E.index(s) : s.hist[key], f = v => v.toFixed(2), X = i => (i + .5) * 100 / n; let out = '';
    if (drawn('macd')) {
      if (all.length < E.T.macdFrom) out += `<p class="soft">MACD: ${L('Needs 20 days of prices first', '要有 20 天股价才能算')}</p>`;
      else { const m = E.macd(all), a = m.line.slice(-n), b = m.sig.slice(-n), g = m.gap.slice(-n), top = Math.max(1e-9, ...a.concat(b, g).map(Math.abs)), y = v => 50 - v / top * 44, l = z => z.map((v, i) => f(X(i)) + ',' + f(y(v))).join(' ');
        out += `<div class="pane${drew === 'macd' ? ' draw' : ''}"><p><b>MACD</b></p><div class="in"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path class="edge" d="M0 50H100"/>${g.map((v, i) => `<rect class="${v >= 0 ? 'u' : 'd'}" x="${f(X(i) - 32 / n)}" width="${f(64 / n)}" y="${f(Math.min(50, y(v)))}" height="${f(Math.max(.6, Math.abs(y(v) - 50)))}"/>`).join('')}<polyline class="w" points="${l(b)}"/><polyline class="q" points="${l(a)}"/></svg></div></div>`; }
    }
    if (drawn('rsi')) {
      const r = all.map((_, i) => E.rsi(all.slice(0, i + 1))).slice(-n), y = v => 4 + (100 - v) * .92, now = r[n - 1], word = E.CALM.includes(key) || key === 'IDX' ? L('of little use here, too calm', '这只太稳了，不适用') : now > 70 ? L('overbought', '超买') : now < 30 ? L('oversold', '超卖') : L('normal', '正常');
      out += `<div class="pane${drew === 'rsi' ? ' draw' : ''}"><p><b>RSI ${now}</b> ${word}</p><div class="in"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path class="band" d="M0 ${y(70)}H100V${y(30)}H0z"/><path class="edge" d="M0 ${y(70)}H100M0 ${y(30)}H100"/><polyline class="q" points="${r.map((v, i) => f(X(i)) + ',' + f(y(v))).join(' ')}"/></svg></div></div>`;
    }
    return out;
  }
  /* Analyst ratings: all a beginner has, and no loss when they go. */
  const rateCls = v => v > 0 ? 'up' : v < 0 ? 'down' : 'flat'; // buy green, sell red, hold grey
  const RATE = v => v === 2 ? L('Strong buy', '强烈买进') : v === 1 ? L('Buy', '买进') : v === 0 ? L('Hold', '持有') : L('Sell', '卖出');
  const REASON = [['The logo is very nice.', '标志很漂亮。'], ['His mother owns some too.', '他妈妈也有买。'], ['He wrote this before lunch and was hungry.', '午餐前写的，他好饿。'], ['He tossed a coin. Twice, to be sure.', '他掷过硬币。掷了两次，很稳。'], ['The name sounds like money.', '名字听起来很有钱。'], ['He said the same yesterday. And last year.', '他昨天也是这么说。去年也是。'], ['He read half of the report. The half with pictures.', '他看了半份报告。有图的那半。'], ['His horoscope agrees.', '他今天的星座也是这么说。'], ['The other analysts said it first.', '其他分析师也是这么说。'], ['He meant another company, but it is printed now.', '他其实在讲另一间公司，不过印出来了。']];
  const rateLine = t => { const a = E.analyst(s, t); return a ? `<div class="ratecard ${rateCls(a.v)}"><svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="24" fill="currentColor"/>${a.v > 0 ? '<path d="M24 12 36 26h-7v10H19V26h-7z" fill="#fff"/>' : a.v < 0 ? '<path d="M24 36 12 22h7V12h10v10h7z" fill="#fff"/>' : '<path d="M12 17h24v5H12zM12 27h24v5H12z" fill="#fff"/>'}</svg><div><small>${L('Analysts say', '分析师说')}</small><b>${RATE(a.v)}</b><q>${L(...REASON[a.why])}</q></div></div><button type="button" class="rateup" data-act="go-skill" data-k="instinct"><span>${L('Half of these ratings are wrong.', '他也是靠猜的，只有一半机会准。')}<br>${L('Market Instinct 1 shows the real chance for tomorrow', '市场直觉升到 1 级，就看得到明天上涨的概率')}</span><b>${L('Raise it', '去升级')}</b></button>` : ''; };
  // The day the ratings go: what you had, and what you have now
  function noMoreAnalysts(old) {
    const all = E.COMPANIES.filter(x => old[x] && E.instinct(s, x) !== null), t = all.find(x => old[x].v > 0 ? E.instinct(s, x) < 45 : E.instinct(s, x) > 60) || all[0]; if (!t) return; // best shown with one they got wrong
    show({ html: `<p class="who">${L('MARKET INSTINCT, LEVEL 1', '市场直觉 1 级')}</p><h2>${L('Goodbye, analysts', '以后不用看分析师')}</h2><div class="swap num"><span><small>${L(`${t} before`, `${t} 之前`)}</small><s>${RATE(old[t].v)}</s></span><i>→</i><span><small>${L(`${t} now`, `${t} 现在`)}</small><b>${L(`${E.instinct(s, t)}% to rise`, `${E.instinct(s, t)}% 概率涨`)}</b></span></div><p>${L('The ratings are gone for good. They were mostly guesses. Now you see your own number for tomorrow, usually within ±18%. It gets sharper with every level.', '分析师评级已经换掉，不会再看到。他们本来就是靠猜。现在你直接看到明天上涨的概率，通常准到 ±18%，再升级会更准。')}</p><button class="btn" data-act="close-pop">${L('Much better', '好非常多')}</button>` });
  }
  const likely = v => v >= 50 ? L(`${v}% chance to rise tomorrow`, `${v}% 概率明天涨`) : L(`${100 - v}% chance to fall tomorrow`, `${100 - v}% 概率明天跌`); // the bigger side, the same way the reports say it
  const gutCls = v => v > 50 ? 'up' : v < 50 ? 'down' : '';
  function gutLine(t, pro) { // the number is only the gut. What the chart adds is said in words, and only next to the lines
    const odds = E.instinct(s, t); if (odds === null) return rateLine(t);
    if (s.today.sense && s.today.sense.t === t && (odds === 0 || odds === 100)) return `<p class="gut sixth"><b class="${gutCls(odds)}">${odds ? L(`Sixth sense: ${t} goes up tomorrow, 100% sure`, `第六感：${t} 明天一定涨，100% 准`) : L(`Sixth sense: ${t} goes down tomorrow, 100% sure`, `第六感：${t} 明天一定跌，100% 准`)}</b><small>${L('Sure about the way, not about how far.', '方向一定对，但是涨跌多少就不知道。')}</small></p>`;
    if (s.today.ball && s.today.ball.t === t) return ballLine();
    if (E.aideOn(s)) return `<p class="gut"><b class="${gutCls(odds)}">${L('Your assistant: ', '助手算过：')}${likely(odds)}</b><small>${L('All news and charts are in this number.', '已经算进所有新闻和图表。')}</small></p>`;
    const way = pro ? E.sway(s, t) : 0, more = E.known(s, t) || (s.today.wire && s.today.wire.t === t && s.today.wire.read) ? L('The news is already in this number.', '已经算进今天的消息。') : !pro ? L('This is only your gut. The chart is not in it.', '这只是你的直觉，还没算图表。') : way > 0 ? L('This is only your gut. The chart looks strong, so a rise is likelier than that.', '这只是你的直觉。图表偏强，就是涨的概率再高一点。') : way < 0 ? L('This is only your gut. The chart looks weak, so a fall is likelier than that.', '这只是你的直觉。图表偏弱，就是跌的概率再高一点。') : L('This is only your gut. The chart gives no clear answer.', '这只是你的直觉。图表就看不出来。');
    return `<p class="gut"><b class="${gutCls(odds)}">${L('Your gut: ', '你的直觉：')}${likely(odds)}</b><small>${more}</small></p>`;
  }
  function toolBox(key, sg) {
    const n = E.learned(s), next = E.TOOLS.find(k => E.TOOLAT[k] === n + 1), mark = v => `<em class="${v > 0 ? 'yes' : v < 0 ? 'no' : ''}">${v > 0 ? L('▲ Up', '▲ 看涨') : v < 0 ? L('▼ Down', '▼ 看跌') : L('– Unclear', '– 看不出来')}</em>`;
    const list = E.TOOLS.filter(k => sg[k]).sort((a, b) => (b === 'sum') - (a === 'sum')).map(k => `<li class="${k}"><b>${(DNAME[k] || TOOLN[k])()}</b>${quest(TOOLN[k](), `<strong>${SAYS[k](sg[k])}</strong>${TOOLX[k]()}${lessons.link(k)}`)}${mark(sg[k].v)}</li>`).join('');
    const news = list && s.today.news && s.today.news.t === key ? `<p class="hot">${L(`The public news is about ${key} today. It moves the price more than any chart. Read it on the Stocks page.`, `今天的公开新闻在讲 ${key}，影响比图表大。去“股市”那页看。`)}</p>` : list && s.today.big[key] && E.known(s, key) ? `<p class="hot">${L(`You have a tip about ${key}. It moves the price more than any chart.`, `你收到 ${key} 的消息。消息的影响比图表大。`)}</p>` : s.today.wire && s.today.wire.t === key ? `<p class="hot">${L(`Today's bank research is about ${key}: ${E.wireSure(s)}% ${s.today.wire.up ? 'up' : 'down'}. It has read these lines already, so trust the report, not one line alone.`, `今天的银行研究快报在讲 ${key}：${E.wireSure(s)}% ${s.today.wire.up ? '涨' : '跌'}。它已经算进下面的图表，信快报，不要只信一条线。`)}</p>` : '';
    return `<div class="tools">${list ? `<h4>${L('What the chart says about tomorrow', '图表怎么看明天')}</h4>${news}<ul>${list}</ul>` : ''}${next ? `<p class="soft">${LOCK} ${L(`Next skill: ${TOOLN[next]()}. Reach ${C.desk.ranks[n + 1]} at the bank.`, `下一项技能：${TOOLN[next]()}。银行升到“${tr(C.desk.ranks[n + 1])}”就会。`)}<br>${TOOLW[next]()}</p>` : ''}</div>`;
  }
  function candles(key, pro) { // pro: inside the bank's software, with every line you learned. Anywhere else: only the candles
    const sg = pro ? E.signs(s, key) : {}, know = k => pro && drawn(k), { h, c, avg, from, money } = series(key), n = h.length, seen = c.flatMap(x => [x.hi, x.lo]), fair = know('fair') && sg.fair && sg.fair.at < Math.max(...seen) * 1.4 && sg.fair.at > Math.min(...seen) / 1.4 ? sg.fair.at : 0, all = fair ? seen.concat(fair) : seen, deep = know('vol') ? .76 : .97, Y = v => level(all, v) * deep, w = 100 / n, cw = Math.min(6, w * .64), top = Math.max(1, ...c.map(x => x.vol)), f = v => v.toFixed(2);
    const bars = c.map((x, i) => { const up = h[i] >= x.o, a = Y(Math.max(x.o, h[i])), b = Y(Math.min(x.o, h[i])), full = !know('vol') || !x.vol || E.busy(key, x.vol), mid = (i + .5) * w, k = `${up ? 'u' : 'd'}${full ? '' : ' hollow'}`;
      return `<g class="${k}"><path d="M${f(mid)} ${f(Y(x.hi))}V${f(a)}M${f(mid)} ${f(b)}V${f(Y(x.lo))}"/><rect x="${f(mid - cw / 2)}" width="${f(cw)}" y="${f(a)}" height="${f(Math.max(.8, b - a))}"/>${x.vol && know('vol') ? `<rect class="vol" x="${f(mid - cw / 2)}" width="${f(cw)}" y="${f(100 - x.vol / top * 18)}" height="${f(x.vol / top * 18)}"/>` : ''}</g>`; }).join('');
    // Arrows where the trend turned: the price through its average, or the quick MACD line through the slow one
    const price0 = key === 'IDX' ? E.index(s) : s.hist[key], spot = (i, up, t) => `<i class="ar ${up ? 'up' : 'down'}${drew === t ? ' draw' : ''}" style="left:${f((i + .5) * w)}%;top:${f(up ? Y(c[i].lo) : Y(c[i].hi))}%">${up ? '▲' : '▼'}</i>`;
    const cross = (a, t) => a.map((v, i) => i && (v >= 0) !== (a[i - 1] >= 0) ? i : 0).filter(Boolean).slice(-3).map(i => spot(i, a[i] >= 0, t)).join('');
    const arrows = !pro ? '' : know('macd') && price0.length >= E.T.macdFrom ? cross(E.macd(price0).gap.slice(-n), 'macd') : know('ma') ? cross(h.map((v, i) => v - avg[i]), 'ma') : '', heat = pro && know('rsi') && n > 14 ? price0.map((_, i) => i < price0.length - n ? 50 : E.rsi(price0.slice(0, i + 1))).slice(-n).map((v, i) => v > 70 || v < 30 ? `<rect class="heat ${v > 70 ? 'd' : 'u'}${drew === 'rsi' ? ' draw' : ''}" x="${f(i * w)}" width="${f(w)}" y="0" height="${f(deep * 100)}"/>` : '').join('') : '';
    return `<div class="chart num${pro ? ' pro' : ''}">${pro ? '<div class="draws">' + switches(key) : ''}<div class="read"></div><div class="plot candles" tabindex="0" role="slider" aria-label="${key === 'IDX' ? L('Market index history', '大盘指数走势') : L(key + ' price history', key + ' 过去股价')}" aria-valuemin="${from}" aria-valuemax="${s.day}" data-key="${key}" data-i="${n - 1}"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${know('vol') ? '<path class="grid" d="M0 79H100"/>' : ''}${heat}${bars}${fair ? `<path class="fairline" d="M0 ${f(Y(fair))}H100"/>` : ''}${know('ma') ? `<polyline pathLength="100" class="avg${drew === 'ma' ? ' draw' : ''}" points="${avg.map((v, i) => f((i + .5) * w) + ',' + f(Math.max(0, Math.min(deep * 100 + 2, Y(v))))).join(' ')}"/>` : ''}</svg>${arrows}<i class="hair"></i></div>${pro ? panes(key, n) : ''}
      <div class="axis soft"><span>${L('Day ' + from, '第 ' + from + ' 天')}</span><span>${L('Today', '今天')}</span></div>
      ${know('ma') || fair || know('vol') ? `<p class="candkey soft">${know('ma') ? `<i class="k-ma"></i>${L('10-day average', '10 日平均')}` : ''}${fair ? ` <i class="k-fair"></i>${L('Fair price', '合理价')}` : ''}${know('vol') ? ` <i></i>${L('Many\u00a0trades', '很多人买卖')} <i class="hollow"></i>${L('Few\u00a0trades', '很少人买卖')}` : ''}</p>` : ''}${pro ? '</div>' + toolBox(key, sg) : proNote(key)}</div>`;
  }
  const BANKLOGO = '<svg class="glm" viewBox="0 0 40 40" aria-hidden="true"><path d="M0 0h40v40H0z" fill="#0f3d5c"/><path d="M20 6 5 14v3h30v-3z" fill="#ffd23f"/><path d="M8 19h4v10H8zM18 19h4v10h-4zM28 19h4v10h-4zM5 31h30v3H5z" fill="#fff"/></svg>';
  const proNote = key => s.phase !== 'free' ? '' : E.canLogin(s) ? `<button type="button" class="supplier" data-act="bank-app" data-t="${key}">${BANKLOGO}<span>${L('Read this chart in the bank app, with every tool you learned', '用银行软件看这张图，有你学会的所有指标')}</span></button>`
    : `<p class="soft">${LOCK} ${E.learned(s) ? L('MA and the other lines are in the bank app. You need a job at the bank to log in.', 'MA 这些线在银行软件里看。要在银行上班才能登录。') : L(`MA and the other lines are in the bank app. You can log in from ${C.desk.ranks[1]}.`, `MA 这些线在银行软件里看。升到“${tr(C.desk.ranks[1])}”就能登录。`)}</p>`;
  function chart(key) {
    if (s.hist.BRD.length > 1 && (key === 'IDX' || E.COMPANIES.includes(key))) return candles(key);
    const { h, m, from, money } = series(key), n = h.length, flat = key === 'who' && n ? h.map(() => h[0]) : null, title = key === 'who' ? L('Worth, day by day', '每天的身家') : key === 'IDX' ? L('Market index history', '大盘指数走势') : L(key + ' price history', key + ' 过去股价'), all = m ? h.concat(m) : h;
    if (n < 2) return `<p class="soft">${key === 'me' || key === 'who' ? key === 'who' ? L('The line starts tomorrow.', '明天开始有线。') : L('Your line starts tomorrow.', '明天开始有你的线。') : L('The price chart starts tomorrow.', '明天开始有股价图。')}</p>`;
    const X = i => i / (n - 1) * 100, line = a => a.map((v, i) => X(i).toFixed(2) + ',' + level(all, v).toFixed(2)).join(' '), pts = line(h);
    // Green between the lines where you are ahead of the market, red where you are behind. The colour changes at the crossing.
    const between = (side, m) => { let d = ''; for (let i = 1; i < n; i++) { const a = side * (h[i - 1] - m[i - 1]), b = side * (h[i] - m[i]); if (a <= 0 && b <= 0) continue; const k = a * b < 0 ? a / (a - b) : null, c = k === null ? null : [X(i - 1 + k), level(all, h[i - 1] + (h[i] - h[i - 1]) * k)], L0 = [[X(i - 1), level(all, h[i - 1])], [X(i - 1), level(all, m[i - 1])]], R0 = [[X(i), level(all, m[i])], [X(i), level(all, h[i])]];
      d += 'M' + (k === null ? [...L0, ...R0] : a > 0 ? [...L0, c] : [c, ...R0]).map(p => p.map(v => v.toFixed(2)).join(' ')).join('L') + 'Z'; } return d; };
    const than = m || flat, win = than ? between(1, than) : '', lose = than ? between(-1, than) : ''; // no market line for somebody else: their first day instead
    let ends = ''; // at the right end of each line: who it is, and how much it grew
    if (m) {
      let a = level(all, h[n - 1]), b = level(all, m[n - 1]); const zero = level(all, h[0]), gap = 32;
      if (Math.abs(a - b) < gap) { const mid = Math.max(gap / 2 + 8, Math.min(92 - gap / 2, (a + b) / 2)), up = h[n - 1] >= m[n - 1] ? -1 : 1; a = mid + up * gap / 2; b = mid - up * gap / 2; }
      ends = `<em class="me" style="top:${a}%">${L('You', '你')}<b class="${cls(h[n - 1] - h[0])}">${grewShort(h)}</b></em><em style="top:${b}%">${L('Market', '大盘')}<b>${grewShort(m)}</b></em><hr style="top:${zero}%">`;
    }
    return `<div class="chart num"><div class="read"></div>
      <div class="plot${m ? ' cmp' : ''}" tabindex="0" role="slider" aria-label="${key === 'me' ? L('Your worth, day by day', '你每天的身家') : title}" aria-valuemin="${from}" aria-valuemax="${s.day}" data-key="${key}" data-i="${n - 1}">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${win ? `<path class="win" d="${win}"/>` : ''}${lose ? `<path class="lose" d="${lose}"/>` : ''}<path class="grid" d="M0 6H100M0 94H100"/>${than ? `<polyline class="mkt" points="${line(than)}"/>` : ''}<polyline points="${pts}"/></svg>${ends}<i class="hair"></i><i class="dot"></i></div>
      <div class="axis soft"><span>${L('Day ' + from, '第 ' + from + ' 天')}</span>${m ? '' : `<span>${L('Low ', '最低 ')}${money(Math.min(...h))}${L(', high ', '，最高 ')}${money(Math.max(...h))}</span>`}<span>${L('Today', '今天')}</span></div></div>`;
  }
  function readChart(el, i) {
    if (!el) return;
    const me = el.dataset.key === 'me', { h, m, c, prev, from, money } = series(el.dataset.key), n = h.length;
    i = Math.max(0, Math.min(n - 1, i));
    const day = from + i, when = i === n - 1 ? L('Today', '今天') : L('Day ' + day, '第 ' + day + ' 天');
    const base = me ? h[0] : i ? h[i - 1] : prev, change = (i || prev) && base ? pct(base, h[i]) : ''; // worth is compared to the start, a price to the day before
    el.dataset.i = i;
    el.style.setProperty('--x', (c ? (i + .5) / n : i / (n - 1)) * 100 + '%');
    if (!c) el.style.setProperty('--y', level(m ? h.concat(m) : h, h[i]) + '%');
    el.setAttribute('aria-valuenow', day);
    el.setAttribute('aria-valuetext', `${when} ${money(h[i])} ${change}`);
    const vs = m && i ? `<br>${L('You ', '你 ')}<b class="s ${cls(h[i] - h[0])}">${grew(h, i)}</b>${L(', market ', '，大盘 ')}<b class="s">${grew(m, i)}</b> <span class="tagged ${h[i] >= m[i] ? 'up' : 'down'}">${h[i] >= m[i] ? L('Ahead', '赢过大盘') : L('Behind', '输给大盘')}</span>` : m ? `<br><span class="soft">${L('Both lines start here', '两条线从这里开始算')}</span>` : '';
    el.parentElement.querySelector('.read').innerHTML = `${when} <b>${money(h[i])}</b> ${change && !me ? `<span class="${cls(h[i] - base)}">${change}</span>` : ''}${vs}` + (c ? `<small>${L('Open ', '开 ')}${money(c[i].o)}${L(', high ', '　高 ')}${money(c[i].hi)}${L(', low ', '　低 ')}${money(c[i].lo)}${c[i].vol && el.closest('.pro') && drawn('vol') ? L(', volume ', '　量 ') + (el.dataset.key === 'IDX' ? c[i].vol + '%' : c[i].vol + 'k') : ''}</small>` : '');
  }
  // Growth since the first day of the chart, like +114% or -2.3%
  const grewShort = a => { const k = a[a.length - 1] / a[0]; return k >= 100 ? L(`${Math.round(k).toLocaleString('en-US')}x`, `${Math.round(k).toLocaleString('en-US')} 倍`) : grew(a); }; // +13,670% does not fit beside the chart: 138x
  const grew = (a, i = a.length - 1) => { const v = (a[i] / a[0] - 1) * 100; return (v > 0 ? '+' : v < 0 ? '-' : '') + (Math.abs(v) >= 100 ? Math.round(Math.abs(v)).toLocaleString('en-US') : Math.abs(v).toFixed(1)) + '%'; };
  const readAll = box => box.querySelectorAll('.plot').forEach(el => readChart(el, 9999));
  const scrub = e => {
    const el = e.target.closest && e.target.closest('.plot');
    if (!el) return;
    const b = el.getBoundingClientRect();
    { const z = series(el.dataset.key), x = (e.clientX - b.left) / b.width; readChart(el, z.c ? Math.floor(x * z.h.length) : Math.round(x * (z.h.length - 1))); }
  };
  document.addEventListener('pointerdown', scrub);
  document.addEventListener('pointermove', scrub);
  document.addEventListener('pointerout', e => { const el = e.target.closest && e.target.closest('.plot'); if (el && !el.contains(e.relatedTarget)) readChart(el, 9999); }); // back to today when you let go
  sheet.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'pay-own') { e.preventDefault(); acts['repay-own'](); } });
  document.addEventListener('keydown', e => {
    const step = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, Home: -9999, End: 9999 }[e.key];
    if (!step || !e.target.classList || !e.target.classList.contains('plot')) return;
    e.preventDefault(); readChart(e.target, +e.target.dataset.i + step);
  });
  function drawPerf() {
    $('perf').innerHTML = `<h2>${L('Your performance', '你的表现')}</h2><div class="list">${s.track.w.length > 1 ? spanBtns() : ''}${chart('me')}${s.track.w.length > 1 ? `<p class="soft">${L('Dashed: the same money in the market index.', '虚线：同一笔钱买大盘指数。')}</p>` : ''}${s.stats.repaid ? `<p class="soft">${L(`Includes ${usd(s.stats.repaid)} of debt you paid back.`, `已经算进你还掉的 ${usd(s.stats.repaid)} 债。`)}</p>` : ''}</div>`;
    readAll($('perf'));
  }

  // What Nerve lets you put in at most, and the next level that lets you put in more. w: a company, or 'idx'
  const capAt = (w, n) => { const g = { ...s, skills: { ...s.skills, nerve: n } }; return w === 'idx' ? E.idxCap(g) : E.capShare(g, w); };
  const capNext = w => { const now = capAt(w, s.skills.nerve); for (let n = s.skills.nerve + 1; n <= E.T.skillMax; n++) { const c = capAt(w, n); if (p100(c) !== p100(now)) return { now, c, n }; } return null; };
  const capWord = x => L(`At most ${p100(x.now)} of your worth, then ${p100(x.c)}`, `上限身家 ${p100(x.now)} → ${p100(x.c)}`);
  const capUp = w => { const x = capNext(w); return x ? `<button type="button" class="capup num" data-act="cap-up" data-w="${w}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20V5M5 12l7-7 7 7" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg><span><b>${L(`Nerve: level ${x.n}`, `胆量升到 ${x.n} 级`)}</b><small>${capWord(x)}</small></span></button>` : ''; };
  const capPop = w => { const x = capNext(w), cost = E.skillCost(s, 'nerve'), lv = s.skills.nerve; if (!x) return ''; return `<p class="who">${tr(C.skills.nerve.name)}</p><h2>${L(`Level ${lv} → ${lv + 1}?`, `${lv} 级升 ${lv + 1} 级？`)}</h2><p class="num">${capWord(x)}${x.n > lv + 1 ? L(` at level ${x.n}`, `（${x.n} 级）`) : ''}</p><button type="button" class="btn" data-act="cap-go" ${cost === null || s.cash < cost || !E.playing(s) ? 'disabled' : ''}>${L('Upgrade', '升级')} ${cost === null ? '' : bigUsd(cost)}${s.cash < cost ? `<small class="num">${L('You have ', '你有 ')}${usd(s.cash)}</small>` : ''}</button><button type="button" class="btn line2" data-act="go-skill" data-k="nerve">${L('See all abilities', '看所有能力')}</button><button type="button" class="btn line2" data-act="close-pop">${L('Not now', '晚点再说')}</button>`; };
  // Under the bar: what stands in the way of more, and what to do about it
  function moreRoom(t, byCash) {
    if (byCash) { const l = worthList(E.worth(s)).filter(x => x[1] > 0 && x[2]).sort((a, b) => b[1] - a[1]).slice(0, 2); return (l.length ? `<p class="soft moreroom">${L('Sell to buy more: ', '卖掉就能买更多：')}${l.map(x => `${x[0]} <b class="num">${usd(x[1])}</b>`).join(L(', ', '、'))}</p>` : '') + capUp(t); }
    return capUp(t);
  }
  /* The amount bar. Its full width is everything you own. The grey end is out of reach. */
  function amountBar(t, act, max) {
    const p = s.pos[t], w = E.worth(s), pr = s.price[t], share = ofWorth;
    const all = Math.max(1, max, Math.floor(w / pr)), tight = max > 0 && max < all * .15, total = tight ? max : all, mx = act === 'buy' ? xOf(t) : 1, byCash = mx === 1 ? max === Math.floor(s.cash / pr) : max >= Math.floor(s.cash * mx / pr) - 2;
    const why = max < 1
      ? (byCash ? L('Not enough cash for one share.', '现金不够买一股。') : L('You are at your Nerve limit.', '已经到了胆量上限。'))
      : byCash ? L('Grey: more than your cash.', '灰色：超出你的现金。') : tight ? L('The end of the bar is your Nerve limit.', '滑块拉到底就是胆量上限。') : L('Grey: over your Nerve limit.', '灰色：超出胆量上限。');
    const held = p ? L(` You already have ${share(Math.abs(p.qty) * pr)} of your worth in ${t}.`, `你已经有 ${share(Math.abs(p.qty) * pr)} 身家在 ${t}。`) : '';
    const n = Math.min(1, max), dis = max < 1 ? 'disabled' : '';
    return `<div class="amount" data-t="${t}" data-act2="${act}" data-max="${max}" data-total="${total}" style="--at:${n / total};--ok:${max / total}">
      <div class="sellstep"><button type="button" class="btn line2" data-act="nudge" data-n="-1" aria-label="${L('One share less', '少一股')}" ${dis}>−</button><input class="howmany num" inputmode="numeric" autocomplete="off" maxlength="15" value="${int(n)}" aria-label="${L('How many shares, type a number', '买几股，可以输入数字')}" ${dis}><button type="button" class="btn line2" data-act="nudge" data-n="1" aria-label="${L('One share more', '多一股')}" ${dis}>+</button></div>
      <input type="range" class="range" min="0" max="${total}" step="1" value="${n}" aria-label="${L('How many shares', '买几股')}" ${dis}>
      <div class="ends soft num"><span>0%</span><span>${tight ? L('Most: ', '最多 ') + usd(max * pr) : L('100% of your worth', '100% 身家')}</span></div>
      ${max < 1 ? `<p class="soft">${why}</p>` : `<p class="keys num"><span class="k1">${L('You pick', '你选的')}</span>${n < max || max > 1 ? `<span class="k2">${L('You can still buy', '还能买')}</span>` : ''}${max < total ? `<span class="k3">${byCash ? L('Not enough cash', '钱不够') : L(`Over your limit of ${Math.round(E.capShare(s, t) * 100)}%`, `超过上限 ${Math.round(E.capShare(s, t) * 100)}%`)}</span>` : ''}</p>`}${act === 'buy' && max < all ? moreRoom(t, byCash) : ''}${held ? `<p class="soft">${held}</p>` : ''}
      <p class="rentnote down">${rentNote(t, n)}</p>
      <button type="button" class="btn go" data-act="${act}" data-t="${t}" data-n="${n}" ${dis}>${amountText(t, act, n)}</button></div>`;
  }
  // One bar for both ways, for a narrow box. Each button stops at its own most.
  const duoText = (t, act, n) => `${act === 'buy' ? L('Buy ', '买 ') : L('Short ', '做空 ')}${n < 1 ? '' : shares(n)}<small class="num">${n < 1 ? '-' : price(n * s.price[t])}</small>`;
  function duoBar(t, ways) { // ways: [act, most]
    const max = Math.max(...ways.map(w => w[1])), n = Math.min(1, max), dis = max < 1 ? 'disabled' : '', cap = E.level(s, 'nerve') >= E.T.shortLevel && ways.some(w => w[0] === 'short');
    return `<div class="amount duo" data-t="${t}" data-act2="${ways[0][0]}" data-max="${max}" data-total="${Math.max(1, max)}" style="--at:${n / Math.max(1, max)};--ok:1.2"><div class="sellstep"><button type="button" class="btn line2" data-act="nudge" data-n="-1" aria-label="${L('One share less', '少一股')}" ${dis}>−</button><input class="howmany num" inputmode="numeric" autocomplete="off" maxlength="15" value="${int(n)}" aria-label="${L('How many shares, type a number', '几股，可以输入数字')}" ${dis}><button type="button" class="btn line2" data-act="nudge" data-n="1" aria-label="${L('One share more', '多一股')}" ${dis}>+</button></div><input type="range" class="range" min="0" max="${Math.max(1, max)}" step="1" value="${n}" aria-label="${L('How many shares', '几股')}" ${dis}>
      <p class="soft num">${max < 1 ? L('No room for one more share.', '一股都加不了。') : L(`Most ${usd(max * s.price[t])}.`, `最多 ${usd(max * s.price[t])}。`)}${cap ? L(' A short can lose only what you put in.', '做空最多赔光你投入的钱。') : ''}</p><p class="rentnote down">${rentNote(t, n)}</p>${ways.some(w => w[0] === 'buy') ? capUp(t) : ''}
      <div class="gos">${ways.map(([act, m]) => `<button type="button" class="btn go ${act}" data-act="${act}" data-t="${t}" data-cap="${m}" data-n="${Math.min(n, m)}" ${m < 1 ? 'disabled' : ''}>${duoText(t, act, Math.min(n, m))}</button>`).join('')}</div></div>`;
  }
  const ofWorth = c => { const k = c / E.worth(s) * 100; return c > 0 && k < 1 ? (k < .1 ? L('under 0.1%', '不到 0.1%') : k.toFixed(1) + '%') : Math.round(k) + '%'; };
  function amountText(t, act, n) {
    const c = n * s.price[t], word = act === 'buy' ? L('Buy ', '买 ') : L('Short ', '做空 ');
    return n < 1 ? L('Type a number or drag the bar', '输入数字，或拉动横条')
      : `${word}${shares(n)}<small class="num">${price(c)}${act === 'buy' && xOf(t) > 1 ? L(', you pay ', '，自己付 ') + usd(c - lentOf(t, n)) : ''}${L(', ', '，')}${L(ofWorth(c) + ' of your worth', '占身家 ' + ofWorth(c))}</small>`;
  }
  // Warns while the bar moves, when the purchase would eat the rent money.
  function rentNote(t, n) {
    const left = s.cash - n * s.price[t] + lentOf(t, n), due = E.rentNow(s);
    return n > 0 && left < due ? L(`Leaves ${usd(left)} cash. ${bill()} is ${usd(due)}, ${days(E.dueIn(s))}.`, `之后剩下 ${usd(left)} 现金。${days(E.dueIn(s))}要付${bill()} ${usd(due)}。`) : '';
  }
  // The same bar for an amount of money: 1% steps of the most you may put in. say(cents) = the words under it.
  const picked = { 'idx-open': 25, 'fund-put': 25, 'fund-add': 25, 'co-cash': 25 }, SAY = {
    'co-cash': n => { const c = s.co, k = Math.max(.1, Math.ceil(n / c.v * 1000 - 1e-6) / 10); return L(`You get ${usd(Math.floor(n * E.coPays(s)))} (${p100(1 - E.coPays(s))} fee), ${usd(Math.floor(c.v * (c.own - k) / 100))} of your own stays`, L('', `收到 ${usd(Math.floor(n * E.coPays(s)))}（扣 ${p100(1 - E.coPays(s))}），自己还有 ${usd(Math.floor(c.v * (c.own - k) / 100))}`)); },
    'fund-add': n => L(`Your own money: ${usd(E.coValue(s))} → ${usd(E.coValue(s) + n)}`, `你自己放了 ${usd(E.coValue(s))} → ${usd(E.coValue(s) + n)}`),
    'idx-open': n => { const x = usd(Math.round(n * Math.min(1, iLev * E.T.idxNight) / 100) * 100); return L(`A usual night: win or lose about ${x}`, `平常一晚：赚或赔约 ${x}`); },
    'fund-put': n => L(`Average after a week: ${signed(week(fMix, n).mean)}`, `一个星期平均赚 ${usd(week(fMix, n).mean)}`) };
  const cents = (max, k) => k >= 100 ? max : Math.floor(max * k / 10000) * 100;
  const cashText = (act, n) => `${act === 'idx-open' ? iDir > 0 ? L('Bet up: ', '买涨 ') : L('Bet down: ', '买跌 ') : act === 'co-cash' ? L('Take out ', '拿走 ') : L('Put in ', '放 ')}${usd(n)}<small class="num">${SAY[act](n)}</small>`;
  function cashBar(act, max, min, off) {
    const k = picked[act], n = cents(max, k), dis = off || max < min ? 'disabled' : '';
    return `<div class="amount cash" data-act2="${act}" data-max="${max}" data-min="${min}" data-off="${off ? 1 : ''}" style="--at:${k / 100};--ok:1"><div class="nudge"><button type="button" class="btn line2" data-act="nudge" data-n="-1" aria-label="${L('Less', '少一点')}" ${dis}>−</button><input type="range" class="range" min="0" max="100" step="1" value="${k}" aria-label="${L('How much', '投入多少')}" ${dis}><button type="button" class="btn line2" data-act="nudge" data-n="1" aria-label="${L('More', '多一点')}" ${dis}>+</button></div>
      <div class="ends soft num"><span>$0</span><span>${L('Most: ', '最多 ')}${usd(max)}</span></div><button type="button" class="btn go" data-act="${act}" data-n="${n}" ${dis || n < min ? 'disabled' : ''}>${cashText(act, n)}</button></div>`;
  }
  function setCash(box, k) {
    const d = box.dataset, go = box.querySelector('.go'); k = Math.max(0, Math.min(100, k)); picked[d.act2] = k;
    const n = cents(+d.max, k); box.querySelector('.range').value = k; box.style.setProperty('--at', k / 100); go.dataset.n = n; go.disabled = !!d.off || n < +d.min; go.innerHTML = cashText(d.act2, n);
    if (d.act2 === 'fund-put' && !s.fund && $('weeks')) { $('weeks').innerHTML = fundPlot(n); if ($('mine')) $('mine').innerHTML = fundPlot(n, true); } // the bars follow your thumb
  }
  function setAmount(box, n, typed) { // typed: the number as it stands in the box is left alone, unless it is more than you can have
    const many = box.querySelector('.howmany'), want = n; // box: with shorts unlocked there are two bars, or one bar with two buttons
    const d = box.dataset;
    n = Math.max(0, Math.min(+d.max, n || 0)); if (many && (!typed || want > +d.max)) many.value = int(n);
    box.querySelector('.range').value = n; // springs back when dragged into the grey part
    box.style.setProperty('--at', n / d.total);
    box.querySelector('.rentnote').textContent = rentNote(d.t, n); const ll = sheet.querySelector('.lentline'); if (ll && d.act2 === 'buy') ll.textContent = lentLine(d.t, n);
    for (const go of box.querySelectorAll('.go')) { const m = Math.min(n, +(go.dataset.cap || n)); go.dataset.n = m; go.disabled = m < 1; go.innerHTML = go.dataset.cap ? duoText(d.t, go.dataset.act, m) : amountText(d.t, d.act2, m); }
  }
  sheet.addEventListener('input', e => { if (e.target.className === 'range') (e.target.closest('.cash') ? setCash : setAmount)(e.target.closest('.amount'), +e.target.value); });

  sheet.addEventListener('input', e => { if (e.target.classList.contains('howmany')) setAmount(e.target.closest('.amount'), +e.target.value.replace(/\D/g, ''), true); });
  sheet.addEventListener('focusin', e => { if (e.target.classList.contains('howmany')) e.target.select(); });
  sheet.addEventListener('focusout', e => { if (e.target.classList.contains('howmany')) { const b = e.target.closest('.amount'); if (b) setAmount(b, +b.querySelector('.range').value); } });
  // Sell any number of shares: type it, or step by one. Opens on what the next bill still needs
  let sellN = { t: '', n: 0 };
  const partBack = (t, n) => { const have = Math.abs(s.pos[t].qty), v = E.posValue(s, t); return n >= have ? v : Math.floor(v * n / have); };
  const partNeed = t => { const gap = E.rentNow(s) - s.cash, have = Math.abs(s.pos[t].qty), v = E.posValue(s, t); if (gap <= 0 || v < gap) return 0; let n = Math.min(have, Math.ceil(gap * have / v)); while (n < have && partBack(t, n) < gap) n++; return n; };
  function partText(t, n) {
    const p = s.pos[t];
    return n < 1 ? L('Type a number', '输入股数') : `${p.qty > 0 ? L('Sell ', '卖 ') : L('Close ', '平仓 ')}${shares(n)}<small class="num">${L('Get ', '拿回 ')}${price(partBack(t, n))}</small>`;
  }
  function partBar(t) {
    const have = Math.abs(s.pos[t].qty), need = partNeed(t); if (sellN.t !== t) sellN = { t, n: need || 1 }; const n = sellN.n = Math.max(1, Math.min(have, sellN.n)), step = (d, w, x) => `<button type="button" class="btn line2" data-act="part-step" data-n="${d}" aria-label="${w}">${x}</button>`;
    return `<div class="sellbar" data-t="${t}"><div class="sellstep">${step(-1, L('One share less', '少一股'), '−')}<input class="many num" inputmode="numeric" autocomplete="off" maxlength="12" value="${int(n)}" aria-label="${L('How many shares to sell', '卖几股')}">${step(1, L('One share more', '多一股'), '+')}</div><button type="button" class="btn go" data-act="sell" data-t="${t}" data-n="${n}">${partText(t, n)}</button>${need ? `<button type="button" class="needs num" data-act="part-need" data-n="${need}">${L(`${bill()} ${usd(E.rentNow(s))}, ${days(E.dueIn(s))}. You need to sell <b>${shares(need)}</b>`, `${days(E.dueIn(s))}要缴${bill()} ${usd(E.rentNow(s))}，卖 <b>${shares(need)}</b> 就够`)}</button>` : ''}</div>`;
  }
  function setPart(box, n, typed) {
    const t = box.dataset.t, have = Math.abs(s.pos[t].qty), go = box.querySelector('.go'), el = box.querySelector('.many'); n = Math.max(typed ? 0 : 1, Math.min(have, n || 0)); sellN = { t, n };
    if (!typed || el.value.replace(/\D/g, '') !== String(n)) el.value = n ? int(n) : ''; go.dataset.n = n; go.disabled = n < 1; go.innerHTML = partText(t, n);
  }
  sheet.addEventListener('input', e => { if (e.target.classList.contains('many')) setPart(e.target.closest('.sellbar'), +e.target.value.replace(/\D/g, ''), true); });
  sheet.addEventListener('focusin', e => { if (e.target.classList.contains('many')) e.target.select(); });

  // The order ticket: what you hold, buy, sell, short. The stock page and the bank's own trading page use the same one.
  const tint = (kind, name, v, sub = '', c = '') => `<span class="tint ${kind}"><small>${name}</small><b class="${c}">${v}</b>${sub ? `<em>${sub}</em>` : ''}</span>`;
  /* Margin: the bank lends a part of what a purchase costs. gearX: how many times your own money, for the stock you look at. */
  let gearX = { t: '', x: 1 };
  const avgOf = p => (p.cost + (p.loan || 0)) / Math.abs(p.qty), xOf = t => gearX.t === t && s.phase === 'free' && gearX.x <= E.marginTop(s) ? gearX.x : 1;
  const lentOf = (t, n) => { const v = n * s.price[t]; return v - Math.ceil(v / xOf(t)); };
  const week3 = () => p100(E.marginRate(s));
  function gears(t) {
    const top = E.marginTop(s), g = E.grade(s), x = xOf(t); if (s.phase !== 'free') return '';
    return `<div class="gears"><p><b>${L('Borrow from the bank', '融资：向银行借钱买')}</b><span>${L('Credit ', '信用评级 ')}${g}${top > 1 ? L(`, up to ${top}×`, `，最多 ${top} 倍`) : ''}</span></p>${top > 1 ? `<div role="group">${[...E.T.margin.steps.filter(k => k <= Math.max(2, top)), ...(top > 2 ? [top] : [])].slice(top > 2 ? -6 : 0).map((k, i) => i || top <= 2 ? k : 1).map(k => `<button type="button" class="num" data-act="gear" data-t="${t}" data-k="${k}" aria-pressed="${k === x}" ${k > top ? 'disabled' : ''}>${k === 1 ? L('Own', '自己钱') : k + '×'}</button>`).join('')}</div>` : `<p class="soft">${L('The bank lends you nothing at this rating.', '这个评级银行不会借钱给你。')}</p>`}<p class="soft num lentline${x > 1 ? ' two' : ''}">${lentLine(t, 0)}</p></div>`;
  }
  const lentLine = (t, n) => { const x = xOf(t), l = lentOf(t, n), p = s.pos[t]; if (x === 1) return L('Gains and losses both get bigger.', '赚和亏都会放大。'); if (n < 1) return L(`Interest ${week3()} a week`, `利息每周 ${week3()}`); const q = { qty: n + (p ? p.qty : 0), loan: l + (p && p.loan || 0) }; return L(`The bank lends ${usd(l)}, ${week3()} a week. Sold by the bank under ${price(E.marginOut(q))}`, `银行借 ${usd(l)}，每周 ${week3()} 利息。跌破 ${price(E.marginOut(q))} 会被强制卖出`); };
  const owed = (t, p) => p && p.loan ? `<p class="owed num"><span>${L('Borrowed', '借了')}<b>${usd(p.loan)}</b></span><span>${L('Interest a night', '每晚利息')}<b>${usd(Math.ceil(p.loan * E.marginRate(s) / 7))}</b></span><span>${L('Bank sells under', '跌破就强制卖出')}<b>${price(E.marginOut(p))}</b></span></p>` : '';
  function ticket(t, brief) { // brief: the narrow box on the bank's page, one bar and short words
    const p = s.pos[t], why = E.canTrade(s), up = E.maxAdd(s, t, 1, xOf(t)), dn = E.maxAdd(s, t, -1), have = p ? Math.abs(p.qty) : 0;
    const b = (act, n, label, sub, line) => `<button type="button" class="btn ${line ? 'line2' : ''}" data-act="${act}" data-t="${t}" data-k="${label}" data-n="${n}" ${n < 1 ? 'disabled' : ''}>${L(label, BUTTONS[label])}<small class="num">${sub}</small></button>`;
    const g = p ? E.posValue(s, t) - p.cost : 0, gainNow = p ? usd(E.posValue(s, t)) + (g > 0 ? L(', gain ', '，赚 ') : g < 0 ? L(', loss ', '，赔 ') : L(', even', '，打平')) + (g ? price(Math.abs(g)) : '') : '';
    const slide = (act, max) => `<div class="slide">${amountBar(t, act, max)}${b(act, max, act === 'buy' ? 'Buy max' : 'Short max', shares(max), 1)}</div>`;
    const won = p ? E.posValue(s, t) - p.cost : 0; // cash and what is in this stock, side by side
    let h = `<div class="inpos num"><span>${L('Cash', '现金')}<b>${usd(s.cash)}</b></span><span>${p && p.qty < 0 ? L(`Short ${t}, to buy back`, `做空 ${t}，要买回`) : L(`In ${t} now`, `你的 ${t} 现在值`)}<b>${usd(p ? have * s.price[t] : 0)}</b></span>${p ? `<span>${L('Unrealised P&amp;L', '未实现盈亏')}<b class="${cls(won)}">${signed(won)}</b></span><small>${shares(have)}${L(', average ', '，均价 ')}${price(avgOf(p))}</small>` : ''}</div>${owed(t, p)}`;
    if (!brief) h = `<div class="tints num">${tint('cash', L('Cash', '现金'), usd(s.cash))}${p ? tint('hold', p.qty < 0 ? L(`Short ${t}`, `做空 ${t}`) : L('You hold', '你持有'), usd(have * s.price[t]), `${shares(have)}${L(', average ', '，均价 ')}${price(avgOf(p))}`) + tint(won < 0 ? 'lose' : 'win', L('Unrealised P&amp;L', '未实现盈亏'), signed(won), '', cls(won)) : tint('hold none', L('You hold', '你持有'), L('None yet', '还没买'))}</div>${owed(t, p)}`;
    if (why) return h + `<p class="warn">${tr(why)}</p>` + answerBtn();
    if (E.shut(s)) return h + shutBox();
    if (!p || p.qty > 0) h += dullNote();
    if (brief) {
      const can = E.level(s, 'nerve') >= E.T.shortLevel, ways = [...(!p || p.qty > 0 ? [['buy', up]] : []), ...(can && (!p || p.qty < 0) ? [['short', dn]] : [])], half = Math.floor(have / 2), long = p && p.qty > 0;
      return h + (ways.some(w => w[0] === 'buy') ? gears(t) : '') + duoBar(t, ways) + (p ? `${partBar(t)}<div class="two">${b('sell', half, long ? 'Sell half' : 'Close half', shares(half), 1)}${b('sell', have, long ? 'Sell all' : 'Close all', shares(have), 1)}</div>` : !can ? `<p class="soft">${L(`Shorting needs Nerve ${E.T.shortLevel}.`, `做空要胆量 ${E.T.shortLevel} 级。`)}</p>` : '');
    }
    if (!p || p.qty > 0) h += gears(t) + slide('buy', up);
    if (p && p.qty > 0) h += `<div class="exits">${partBar(t)}<div class="two" style="margin-bottom:8px">${b('sell', Math.floor(have / 2), 'Sell half', shares(Math.floor(have / 2)), 1)}${b('sell', have, 'Sell all', gainNow, 1)}</div></div>`;
    if (E.level(s, 'nerve') >= E.T.shortLevel && (!p || p.qty < 0)) h += slide('short', dn);
    if (p && p.qty < 0) h += `<div class="exits">${partBar(t)}<div class="two" style="margin-bottom:8px">${b('sell', Math.floor(have / 2), 'Close half', shares(Math.floor(have / 2)), 1)}${b('sell', have, 'Close all', gainNow, 1)}</div></div>`;
    const side = E.level(s, 'nerve') < E.T.shortLevel ? '' /* the button below */
      : !p ? '' : p.qty > 0 ? L(`Want to short ${t}? Sell all of it first. Owning and shorting the same stock cancel each other out.`, `想做空 ${t}？先全部卖掉。同一只股票又买又做空，盈亏会互相抵销。`) : L(`Want to buy ${t}? Close your short first.`, `想买 ${t}？先全部平仓。`);
    if (E.level(s, 'nerve') < E.T.shortLevel) h += `<button type="button" class="lockrow" data-act="go-skill" data-k="nerve"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2" fill="currentColor"/><path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="2.400"/></svg><span>${L(`Shorting: needs Nerve ${E.T.shortLevel}`, '做空未开：要胆量 3 级')}</span><b>${L('Raise Nerve', '去升胆量')}</b></button>`;
    if (side) h += `<p class="soft" style="margin:6px 0 0;font-size:14px">${side}</p>`;
    if (E.level(s, 'nerve') >= E.T.shortLevel && (!p || p.qty < 0)) h += `<p class="soft" style="margin:6px 0 0;font-size:14px">${L(' A short can lose only what you put in.', '做空最多赔光你投入的钱。')}</p>`;
    return h;
  }
  const LOGOS = () => ({ BRD: BRDLOGO, ZAP: ZAPLOGO, GLM: GLMLOGO, HOM: HOMLOGO, AUR: AURLOGO });
  const tradeSheet = t => () => {
    const h = head(`<span class="tkhead">${LOGOS()[t]}<span><b>${t}</b><small>${tr(C.stocks[t].name)}</small></span><i class="kd ${t}">${tr(C.stocks[t].kind)}</i></span>`, '') + (s.hist[t].length > 1 ? '' : `<div class="dayone num">${price(s.price[t])}</div>`);
    const more = t === 'BRD' ? `<p class="supplier">${BRDLOGO}<span>${L('They run the cafe in town too. You can eat and work there', '街上的 BRD 茶餐厅也是它开的。可以去吃饭和上班')}</span></p>` : t === 'HOM' ? `<p class="supplier">${HOMLOGO}<span>${L('They run HOM Homes in town too. You can buy and sell homes there', '街上那家 HOM 地产也是他们开的。可以去买房卖房')}</span></p>` : t === 'GLM' ? `<button type="button" class="supplier" data-act="open-power">${GLMLOGO}<span>${s.power.on ? L('They power your home too. See your contract', '你家的电也是它供应的。看合约') : L('They can power your home. See the contract', '它可以供电给你家。看合约')}</span></button>` : '';
    return h + `<div class="ixg"><div class="ixbet">${ticket(t)}${more}</div><div class="ixsee">${chart(t)}${gutLine(t)}</div></div>`;
  };

  // What a level gives you. The first five are in content.js, the rest is worked out here.
  const p100 = v => +(v * 100).toFixed(1) + '%';
  // The gains after level 5, in the player's own money: [what, how much]. The engine is asked, as if the level was already there.
  const gains = (k, v) => {
    const g = { ...s, skills: { ...s.skills, [k]: v }, food: 100, body: { e: 100, m: 100 } }, gap = E.senseGap(g), tax = E.taxBill({ ...g, skills: { ...g.skills, tongue: 0 } }) - E.taxBill(g);
    return { instinct: () => [[L('Sixth sense: 100% sure about one company', '第六感：100% 看穿一间公司'), gap ? L(`every ${gap} days`, `每 ${gap} 天`) : L('no', '还没有')], [L('Daily mission money', '每日任务奖金'), '+' + p100(E.T.skillPay * E.big(v))], ...(s.phase === 'free' ? [[L('Spirit for the first deal of a day', '每天第一次买卖，精神'), E.bodyOf(g, 'trade').m]] : [])],
      nerve: () => [...(s.phase === 'free' ? [[L('Most on the index', '大盘指数最多下注'), L(`${p100(E.idxCap(g))} of worth`, `身家 ${p100(E.idxCap(g))}`)], [L('Bank money you trade', '银行给你操盘的钱'), usd(E.deskSize(g))], [L('Energy for a shift', '上班，体力'), E.bodyOf(g, 'work').e], ...(s.skills.nerve > 18 ? [[L('Activities a day', '每天活动'), E.dayHours(g) + L('', ' 项')]] : [])] : [])],
      tongue: () => [[L('Loan interest', '贷款利息'), '-' + p100(E.talkLoan(g))], [L('Your tenants pay', '租客付租金'), '+' + p100(E.talkLet(g))], [L('Electricity, management fee, wealth tax', '电费、管理费、富豪税'), '-' + p100(E.talkBill(g))], ...(tax ? [[L('Wealth tax saved a week', '富豪税每星期省'), usd(tax)]] : []), [L('Your part of bank winnings', '银行分红'), p100(E.deskShare(g))], ...(s.co ? [[L('Customers of your exchange', '交易所客人'), '+' + p100(.015 * (first5(v) + E.big(v)))], [L('A haggle works', '讲价成功率'), p100(E.coTalk(g))]] : []), ...(s.phase === 'free' ? [[L('Food each night', '每晚，饱足'), -E.foodNight(g)], ...(s.skills.tongue > 18 ? [[L('Deliveries a day', '每天外卖'), E.riderDay(g) + L('', ' 次')]] : [])] : [])] }[k]();
  };
  // What each ability does on the market of real players: [what, how much]
  const realGains = (k, v) => { const g = { ...s, skills: { ...s.skills, [k]: v }, food: 100, body: { e: 100, m: 100 } }, see = (at, w) => [w, v >= at ? '✓' : L('Level ' + at, at + ' 级')];
    return { instinct: () => [see(2, L('Floor and ceiling of the price', '看到支撑与压力')), see(4, L('What came after a rise or fall', '涨跌之后通常怎么走')), see(6, L('A stop-loss that fits', '止损参考')), see(10, L('Worst fall ever', '历来最大跌幅')), [L('A sudden fall in your own session', '自己开盘遇到急跌的几率'), p100(E.fundEyes(g).calm * (s.co ? [.3, .35, .4][E.fundN(s.co) - 1] : .35))], ...(s.co || v > 18 ? [[L('Told before the fall', '急跌前提醒你'), E.fundEyes(g).warn ? L(`${E.fundEyes(g).warn} s before`, `早 ${E.fundEyes(g).warn} 秒`) : '–']] : [])],
      nerve: () => [[L('Bonus on a winning sale', '卖股票赚钱，再加'), '+' + p100(E.mkBonus(g))], [L(`Most you put in, worth under ${usd(E.T.mk.free)}`, `身家不到 ${usd(E.T.mk.free)}，最多放`), E.mkPart(g) + '%'], [L('New money in your own stock is locked', '加钱到自己公司，要锁'), E.fundLock(g) ? E.fundLock(g) + L(E.fundLock(g) === 1 ? ' day' : ' days', ' 天') : L('no', '不用')], ...(v > 18 ? [[L('Losing sessions of your fund that count half', '自己基金亏损，跌幅只算一半'), L(`${E.halfDay(g)} a day`, `每天 ${E.halfDay(g)} 次`)]] : [])],
      tongue: () => [[L('Fee when you sell your own stock', '卖自己股票的手续费'), p100(1 - E.coPays(g))], [L('CEO bonus, more by', 'CEO 奖金，再加'), '+' + p100(E.ceoMore(g))]] }[k](); };
  const realTable = (k, v, more) => { const a = realGains(k, v), b = more ? realGains(k, v + 1) : null; return `<div class="realg"><b>${L('Fund market', '基金市场')}</b><table class="gains num"><tr><th></th><th>${L('Now', '现在')}</th>${b ? `<th>${L('Level ' + (v + 1), (v + 1) + ' 级')}</th>` : ''}</tr>${a.map(([w, n], i) => `<tr><td>${w}</td><td>${n}</td>${b ? `<td class="${b[i][1] === n ? 'soft' : 'up'}">${b[i][1]}</td>` : ''}</tr>`).join('')}</table></div>`; };
  const whatOf = (k, v) => v <= 5 ? tr(C.skills[k].what[v]) : gains(k, v).map(([a, b]) => a + L(': ', '：') + b).join(L('. ', '。')) + L('.', '。');
  const NEW6 = { instinct: () => L('From level 6: every few days you are 100% sure about one company. Level 20: you choose which', '6 级开始：每隔几天 100% 看穿一家公司。20 级：自己选看穿哪一家'), nerve: () => L('From level 6: more bank money to trade, a bigger prize when you sell a fund with a gain. Level 20: borrow more', '6 级开始：银行给你操盘的钱更多，卖基金赚钱再加更多。20 级：融资额度更高'), tongue: () => L('From level 6: cheaper loans, tax and electricity, tenants pay more. Level 20: half the interest on borrowed money', '6 级开始：利息、富豪税、电费更便宜，租客付更多。20 级：融资利息减半') };
  const NEXT = { instinct: () => ({ 20: L('the sixth sense comes every 3 days and you choose the company', '第六感每 3 天一次，还能自己选看哪家公司'), 25: L('false rises are marked when you run your fund', '自己开盘时，假涨会标明'), 30: L('you are told 1 second before a sudden fall in your session', '自己开盘，急跌前 1 秒提醒你'), 40: L('you are told 2 seconds before a sudden fall', '急跌前 2 秒提醒你'), 50: L('the sixth sense comes every 2 days', '第六感每 2 天一次'), 60: L('you are told 3 seconds before a sudden fall', '急跌前 3 秒提醒你') }), nerve: () => ({ 20: L('borrow 0.2× more when you buy with margin', '融资可以多借 0.2 倍'), 25: L('once a day, a losing session of your fund counts only half', '每天一次，自己基金亏损，跌幅只算一半'), 30: L('money you put into your own stock is never locked', '加钱到自己公司，不用再锁'), 40: L('a losing session counts half, twice a day', '亏损只算一半，每天两次'), 50: L('borrow 0.5× more when you buy with margin', '融资可以多借 0.5 倍') }), tongue: () => ({ 20: L('interest on borrowed money for stocks is cut in half', '融资利息减半'), 25: L('no fee when you sell your own stock', '卖自己的股票，不收手续费'), 30: L('CEO bonus 10% bigger at once', 'CEO 奖金立刻多 10%'), 35: L('tenants give hearts twice as fast, so more ability points', '租客给爱心快一倍，能力点存得更快'), 40: L('wealth tax another 10% lower', '富豪税再减 10%'), 50: L('CEO bonus another 10% bigger', 'CEO 奖金再多 10%'), 80: L('CEO bonus another 10% bigger', 'CEO 奖金再多 10%') }) }; // what only these levels open
  const next20 = (k, lv) => { const a = NEXT[k](), at = Object.keys(a).map(Number).filter(n => n > lv).slice(0, 3), own = Object.keys(a).map(Number).filter(n => n <= lv).slice(-1); return s.phase === 'free' && at.length ? `<ol class="peaks">${[...own, ...at].map(n => `<li class="${n <= lv ? 'got' : n === at[0] ? 'nxt' : ''}"><b class="num">${n}</b><span>${a[n]}</span></li>`).join('')}</ol>` : ''; };
  const eyeRow = () => E.extra(s, 'instinct') ? `<div class="eyerow"><b>${L('Sixth sense looks at', '第六感看哪间？')}</b><div role="group">${['', ...E.known3(s)].map(t => `<button type="button" data-act="set-eye" data-t="${t}" aria-pressed="${(s.eye || '') === t}">${t || L('Any', '随机')}</button>`).join('')}</div></div>` : '';
  const gainTable = (k, v, more) => { const a = gains(k, v), b = more ? gains(k, v + 1) : null; return `<table class="gains num"><tr><th></th><th>${L('Now', '现在')}</th>${b ? `<th>${L('Level ' + (v + 1), (v + 1) + ' 级')}</th>` : ''}</tr>${(b || a).map(([w, n], i) => { const was = (a.find(x => x[0] === w) || [w, '–'])[1]; return `<tr><td>${w}</td><td>${was}</td>${b ? `<td class="${n === was ? 'soft' : 'up'}">${n}</td>` : ''}</tr>`; }).join('')}</table>`; };
  const bigUsd = c => { const n = c / 100; return n < 1e8 ? usd(c) : L('$' + (n >= 1e12 ? +(n / 1e12).toFixed(2) + 'T' : n >= 1e9 ? +(n / 1e9).toFixed(1) + 'B' : +(n / 1e6).toFixed(0) + 'M'), '$' + (n >= 1e12 ? +(n / 1e12).toFixed(2) + ' 万亿' : +(n / 1e8).toFixed(1) + ' 亿')); }; // long prices, so they fit on the button
  const senseLine = () => { const x = s.today.sense, n = E.senseIn(s); return x ? `<p class="sense"><b>${x.up ? L(`Today you are sure: ${x.t} goes up tomorrow`, `今天看穿了：${x.t} 明天一定涨`) : L(`Today you are sure: ${x.t} goes down tomorrow`, `今天看穿了：${x.t} 明天一定跌`)}</b></p>` : n ? `<p class="soft" style="font-size:14px;margin:6px 0 0">${L(`Next sixth sense: in ${n} ${n === 1 ? 'day' : 'days'}`, `下次第六感：${n} 天后`)}</p>` : ''; };
  const senseNext = lv => { const x = E.T.senseGap.find(([at]) => at > lv + 1 && at < 20); return x ? `<p class="soft" style="font-size:14px;margin:6px 0 0">${L(`Level ${x[0]}: every ${x[1]} days`, `升到 ${x[0]} 级：第六感每 ${x[1]} 天一次`)}</p>` : ''; };
  // Selling short is the big thing Nerve opens, so it has its own row. Selling what you own never needs a level
  const shortRow = lv => { const need = E.T.shortLevel, ok = lv >= need; return `<div class="shortrow${ok ? ' ok' : ''}"><svg viewBox="0 0 48 40" aria-hidden="true"><path d="M4 7l13 11 8-6 17 18M42 19v11H31" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg><span><b>${ok ? L('Short selling is open', '做空已解锁') : L(`Level ${need}: opens short selling`, `升到 ${need} 级：解锁做空`)}</b><small>${L('The price falls, you earn.', '股价跌，你也能赚钱。')}${ok ? '' : L(' Selling your own shares needs no level.', '卖自己手上的股票不用等级。')}</small></span></div>`; };
  const shortOpen = (k, v) => { if (k === 'nerve' && v === E.T.shortLevel) show({ html: `<p class="who">${L('UNLOCKED', '解锁')}</p><h2>${L('You can sell short now', '你可以做空了')}</h2><p>${L('Open a stock and press Short when you think it will fall. It falls, you earn. It rises, you lose, but never more than you put in.', '觉得股票会跌，就进去按「做空」。跌就赚，涨就亏，最多亏掉放进去的钱。')}</p><button class="btn" data-act="close-pop">${L('Got it', '知道了')}</button>` }); };
  const skillSheet = () => head(L('Abilities', '能力'), L('Cash ' + usd(s.cash) + '. Permanent.', '现金 ' + usd(s.cash) + '。永久有效。')) + (E.dull(s) ? `<p class="warn">${L('Low spirit: Market Instinct works 1 level lower and one deal takes half the stake. Sleep, a delivery or a bath helps.', '没精神：市场直觉暂时低 1 级，每次下注上限减半。睡觉、外卖或泡澡就会恢复。')}</p>` : '') + (E.hunger(s) ? `<p class="warn">${foodWord()}</p>` : '') + tenBar() + Object.keys(C.skills).map(k => {
    const x = C.skills[k], lv = s.skills[k], cost = E.skillCost(s, k), on = lv ? (lv - 1) % 5 + 1 : 0;
    return `<div class="skill"><div><b>${tr(x.name)}</b><span class="pips t${tier(lv - 1)}" role="img" aria-label="${L('Level ' + lv, lv + ' 级')}">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= on ? 'on' : ''}"></i>`).join('')}</span> <span class="num">${L('Lv ' + lv, lv + ' 级')}</span> ${title(lv)}
      ${k === 'instinct' && s.phase === 'free' ? `<div class="soft" style="font-size:14px">${L('(Also sets how exact the chances are at the bank trading desk)', '（银行交易台看到的概率，都是靠这个能力，级数越高越准）')}</div>` : ''}${k === 'tongue' && s.phase === 'free' ? `<div class="soft" style="font-size:14px">${L('(At the bank: 2% more of your winnings per level, 1% after level 5. Level 3 opens the chairman\'s office before you get the rank for it)', '（银行也有用：每级分红多 2%，5 级之后每级多 1%。3 级就不用等升职，也能进主席办公室）')}</div>` : ''}
      ${lv < 5 ? `<div style="font-size:14px">${lv ? L('Now: ', '现在：') : ''}${esc(whatOf(k, lv))}</div><div class="soft" style="font-size:14px">${L('Next: ', '下一级：')}${esc(whatOf(k, lv + 1))}</div>${k === 'nerve' ? shortRow(lv) : ''}<div class="six">${NEW6[k]()}</div>` : ''}</div>
      ${cost === null ? `<b style="text-align:center">${L('Max', '满级')}</b>` : `<button type="button" class="btn" data-act="upgrade" data-k="${k}" ${s.cash < cost || !E.playing(s) ? 'disabled' : ''}>${bigUsd(cost)}<small>${L('Level ' + (lv + 1), (lv + 1) + ' 级')}</small></button>`}${tenUse(k)}${lv < 5 ? s.phase === 'free' ? `<div class="wide">${realTable(k, lv, cost !== null)}</div>` : '' : `<div class="wide">${gainTable(k, lv, cost !== null)}${k === 'instinct' ? eyeRow() + senseLine() + senseNext(lv) : ''}${next20(k, lv)}${s.phase === 'free' ? realTable(k, lv, cost !== null) : ''}</div>`}</div>`;
  }).join('');

  const debtSheet = () => {
    const most = Math.min(s.cash, s.debt), task = s.daily.find(d => d.id === 'repay' && !d.done);
    const goal = task ? Math.min(s.debt, task.target * 100 - s.log.repaid) : 0; // what is left of today's mission
    const b = (n, label) => `<button type="button" class="btn ${label === 'Pay all' ? '' : 'line2'}" data-act="repay" data-k="${label}" data-n="${n}" ${n < 1 || n > most || !E.playing(s) ? 'disabled' : ''}>${L(label, BUTTONS[label])}</button>`;
    return head(L('Debt ', '债务 ') + usd(s.debt), L('Cash ', '现金 ') + usd(s.cash)) + `<p>${L('Clear it to finish Chapter 1. You do not have to pay every week, but every 7 days 5% interest is added.', '还清就完成第一章。不用每星期都还，但是每 7 天会加 5% 利息。')}</p>
      ${s.debt ? `<p>${L(`Next interest: <b>+${usd(E.interestNow(s))}</b>, ${days(s.rentIn)}. Paying $1,000 before then saves $50 every week. Paid money does not come back, so keep enough for rent.`, `下次利息：<b>+${usd(E.interestNow(s))}</b>，${days(s.rentIn)}。先还 $1,000，每星期就省 $50。还了的钱拿不回来，记得留够钱交房租。`)}</p>` : ''}
      ${goal > 0 ? `<button type="button" class="btn" style="width:100%;margin-bottom:8px" data-act="repay" data-k="goal" data-n="${goal}" ${goal > most || !E.playing(s) ? 'disabled' : ''}>${L('Pay ', '还 ')}${usd(goal)}<small>${goal > most ? tr('Not enough cash') : L('Completes the daily mission', '完成每日任务')}</small></button>` : ''}
      <label for="pay-own">${L('Pay your own amount', '自己输入金额')}</label>
      <div class="payown"><input id="pay-own" inputmode="numeric" autocomplete="off" maxlength="9" placeholder="${L('For example 135', '例如 135')}"><button type="button" class="btn" data-act="repay-own" ${most < 1 || !E.playing(s) ? 'disabled' : ''}>${L('Pay', '还')}</button></div>
      <div class="three">${b(10000, 'Pay $100')}${b(100000, 'Pay $1,000')}${b(Math.floor(most / 2), 'Pay half')}</div>
      <button type="button" class="btn" style="width:100%" data-act="repay" data-k="all" data-n="${most}" ${most < 1 || !E.playing(s) ? 'disabled' : ''}>${s.debt > 0 && s.cash >= s.debt ? L('Clear the debt', '还清债务') : L('Pay all your cash', '用全部现金还')}<small class="num">${usd(most)}</small></button>`;
  };

  /* Investment plans take the place of the debt button once the debt is cleared. */
  const planName = id => tr(C.plans.find(x => x.id === id).name);
  const part = n => Math.round(Math.abs(n) * 100) + '%';
  function planOdds(x) {
    if (x.p === 1) return L(`Always +${part(x.win)}.`, `稳赚 ${part(x.win)}。`);
    return L(`${part(x.p)} chance: +${part(x.win)}. ${part(1 - x.p)} chance: -${part(x.lose)}.`, `${part(x.p)} 概率赚 ${part(x.win)}，${part(1 - x.p)} 概率赔 ${part(x.lose)}。`);
  }
  const share = () => Math.round(E.deskShare(s) * 100) + '%';
  const jobCard = () => `<div class="skill"><div><b>${tr(C.desk.ranks[s.desk.rank])}</b><div style="font-size:14px">${L(`${usd(E.deskBase(s))} a shift, plus ${share()} of what you win for the bank.`, `每班 ${usd(E.deskBase(s))}，帮银行赚到钱再分 ${share()}。`)}</div><div class="soft" style="font-size:14px">${s.job ? L('Go to the trading desk to work.', '去交易台上班。') : s.desk.trial ? L('You are taking the test now.', '你正在考试。') : s.day < s.desk.back ? L(`Next test from day ${s.desk.back}.`, `第 ${s.desk.back} 天才能再考。`) : L('Pass a test and you are hired. Ask the manager.', '考试及格就录用你。去找经理。')}</div></div>
    ${s.job ? `<b style="text-align:center">${L('Hired', '已录用')}</b>` : '<span></span>'}</div>`;
  /* The bank test. The line starts in the middle: green above, red below, and two lines you must not or want to reach. */
  const trialPart = (v, size) => { const p = v / size * 100; return `<b class="${cls(v)}">${v > 0 ? '+' : v < 0 ? '-' : ''}${Math.abs(p).toFixed(1)}%</b>`; };
  const trialLeft = () => { const n = s.desk.trial.end - s.day + (E.night(s) ? 0 : 1); return n === 1 ? L('1 day left', '还有 1 天') : L(n + ' days left', '还有 ' + n + ' 天'); };
  function trialChart(line, size) {
    const W = 320, H = 172, top = 24, bot = 144, mid = (top + bot) / 2, max = E.T.trialDays * E.T.deskSlots;
    const goal = size * E.T.trialGoal, x = i => (6 + i / max * (W - 12)).toFixed(1), y = v => Math.max(top - 4, Math.min(bot + 4, mid - v / goal * (mid - top))).toFixed(1), last = line[line.length - 1], n = line.length - 1;
    const pts = line.map((v, i) => x(i) + ',' + y(v)).join(' '), area = `M${x(0)} ${mid}L${pts.replace(/ /g, 'L').replace(/,/g, ' ')}L${x(n)} ${mid}z`;
    const text = (ty, a, b, c) => `<text x="6" y="${ty}" fill="${c}">${a}</text><text x="${W - 6}" y="${ty}" text-anchor="end" fill="${c}">${b}</text>`;
    return `<svg class="trial" viewBox="0 0 ${W} ${H}" role="img" aria-label="${L(`Bank test. Start ${usd(size)}, now ${usd(size + last)}, goal ${usd(size + goal)}, floor ${usd(size - goal)}.`, `银行考试。起始 ${usd(size)}，现在 ${usd(size + last)}，目标 ${usd(size + goal)}，底线 ${usd(size - goal)}。`)}">
      <defs><clipPath id="t-up"><path d="M0 0h${W}v${mid}H0z"/></clipPath><clipPath id="t-dn"><path d="M0 ${mid}h${W}v${H - mid}H0z"/></clipPath></defs>
      <path d="M0 ${top}h${W}v${mid - top}H0z" fill="#4fe39a" opacity=".1"/><path d="M0 ${mid}h${W}v${bot - mid}H0z" fill="#ff8a96" opacity=".1"/>
      ${Array.from({ length: E.T.trialDays - 1 }, (_, i) => `<path d="M${x((i + 1) * E.T.deskSlots)} ${top}v${bot - top}" stroke="#2b3a47"/>`).join('')}
      <path d="M0 ${top}h${W}" stroke="#4fe39a" stroke-width="2"/><path d="M0 ${mid}h${W}" stroke="#a9b8c4" stroke-width="1.500" stroke-dasharray="4 4"/><path d="M0 ${bot}h${W}" stroke="#d3273e" stroke-width="3"/>
      ${n ? `<path d="${area}" fill="#4fe39a" opacity=".35" clip-path="url(#t-up)"/><path d="${area}" fill="#ff8a96" opacity=".35" clip-path="url(#t-dn)"/><g fill="none" stroke-width="2.500" stroke-linejoin="round"><polyline points="${pts}" stroke="#4fe39a" clip-path="url(#t-up)"/><polyline points="${pts}" stroke="#ff8a96" clip-path="url(#t-dn)"/></g>` : ''}
      <circle cx="${x(n)}" cy="${y(last)}" r="5" fill="${last < 0 ? '#ff8a96' : '#4fe39a'}" stroke="#0f1a24" stroke-width="2"/>
      ${text(top - 8, L('Goal: hired', '目标：录用你') + ' +' + Math.round(E.T.trialGoal * 100) + '%', usd(size + goal), '#e8eef2')}${text(mid - 6, '', L('Start ', '起始资金 ') + usd(size), '#c3ced7')}${text(bot + 21, L('Max drawdown: failed', '最大回撤：不及格') + ' -' + Math.round(E.T.trialDrop * 100) + '%', usd(size - size * E.T.trialDrop), '#e8eef2')}</svg>`;
  }
  function trialBox(x) {
    const v = x.line[x.line.length - 1], win = x.state === 'pass';
    return `<div class="desk"><p class="who">${win ? L('PASSED', '及格') : x.state === 'on' ? L('CLOSED 16:00', '16:00 收盘') : L('FAILED', '不及格')}</p>${trialChart(x.line, x.size)}
      <div class="total num">${trialPart(v, x.size)}</div>
      <p>${win ? L(`"You start tomorrow." The bank hired you and gave back your ${usd(E.T.trialFee)}.`, `“明天来上班。”银行录用你了，还退回 ${usd(E.T.trialFee)} 报名费。`)
        : x.state === 'on' ? L('Come back tomorrow morning. ', '明天白天再来。') + trialLeft() + L('.', '。')
        : (x.state === 'drop' ? L('You hit the red line. The test stops here.', '你碰到红线，考试马上结束。') : L('The week is over and you did not reach the goal.', '一个星期到了，没有达到目标。')) + ' ' + L(`The ${usd(E.T.trialFee)} fee is gone. Try again from day ${s.desk.back}.`, `${usd(E.T.trialFee)} 报名费不能退。第 ${s.desk.back} 天可以再考。`)}</p></div>`;
  }
  /* The bank desk: a second market, open in the daytime, with the bank's money. */
  const HOURS = ['9:30', '11:00', '13:30', '15:00', '16:00'];
  const GROWS = () => L(`Your bank money grows now: what you win stays in for the next shift, what you lose comes off. Up to ${usd(E.T.deskTop)}. Drop a rank and it starts from ${usd(E.deskFlat(s, E.topRank))} again.`, `从现在起，本金会越滚越大：每班赚到的钱会加入本金，赔了就扣掉。最多到 ${usd(E.T.deskTop)}。一降级就从 ${usd(E.deskFlat(s, E.topRank))} 重新开始。`);
  let shiftEnd = null; // the result of the shift that just ended
  // The red box when you drop a rank: why, what is gone, what stays, and the way back. The yellow one is for moving up
  function dropBox(r) { // r: size = the bank money you had, top = the closing list, none when you stayed away too long
    const to = s.desk.rank, from = to + 1, T = E.T, gone = [], wage = k => usd(E.deskBase(s, k));
    if (PLAYS[from]) gone.push(`<b>${PLAYS[from].n()}</b>${L(' at the trading desk', '（交易台玩法）')}`);
    if (from === 1 && !E.access(s, 'r')) gone.push(L('<b>Research</b>: the door is locked for you', '<b>研究部</b>：进不去'));
    if (from === 2 && !E.access(s, 'c')) gone.push(L("<b>The chairman's office</b>: the door is locked for you", '<b>主席办公室</b>：进不去'));
    if (from === T.insideRank) gone.push(L('<b>Inside tips</b>: nobody tells you things any more', '<b>内幕消息</b>：没人再告诉你'));
    if (from === T.ownRoom) gone.push(L('<b>Your own office</b>, and the phone in it', '<b>自己的办公室</b>，和里面的电话'));
    if (from === T.homeRank) gone.push(L('<b>Working from home</b>: you have to go to the bank again', '<b>在家上班</b>：要亲自去银行'));
    if (from === E.topRank) gone.push(L(`<b>The money you built up</b>: back at the top you start from ${usd(E.deskFlat(s, from))}`, `<b>滚大了的本金</b>：升回来从 ${usd(E.deskFlat(s, from))} 重新开始`));
    for (const id of s.pals) if (E.PALS[id] === from) gone.push(L(`<b>${PAL[id]()[1]}</b>: does not answer your calls until you are back up`, `<b>${PAL[id]()[1]}</b>：升回职之前，不再接你电话`));
    return `<div class="promo drop" role="alert"><b>${L('Demoted!', '降职！')}</b><p>${r.strikes && !r.top ? L(`Why: ${r.strikes} warnings. The last one: ${T.deskRest} days without work.`, `原因：吃满 ${r.strikes} 个警告。最后一个是连续 ${T.deskRest} 天没上班。`) : r.strikes ? L(`Why: ${r.strikes} warnings. Today you ended in place ${r.top.me.n}, below place ${r.top.keep.n}.`, `原因：吃满 ${r.strikes} 个警告。今天收盘排第 ${r.top.me.n}，低于第 ${r.top.keep.n} 名。`) : r.top ? L(`Why: you ended in place ${r.top.me.n} of 100. Below place ${r.top.keep.n} you drop a rank.`, `原因：你收盘排第 ${r.top.me.n}，低于第 ${r.top.keep.n} 名就会降职。`) : L(`Why: you did not come to work for ${T.deskRest} days in a row.`, `原因：你连续 ${T.deskRest} 天没上班。`)}</p>
      <p>${tr(C.desk.ranks[from])} → <b>${tr(C.desk.ranks[to])}</b></p><p class="num">${L('Bank money', '本金')} ${usd(r.size)} → <b>${usd(E.deskSize(s))}</b><br>${L('Pay for a day', '每班底薪')} ${wage(from)} → <b>${wage(to)}</b></p>
      ${gone.length ? `<p><b>${L('You lose:', '你失去了：')}</b></p><ul>${gone.map(x => `<li>${x}</li>`).join('')}</ul>` : ''}${from === 5 || from === T.ownRoom ? '' : `<p>${L('Your seat now: ', '现在坐：')}${SEAT[to]()}${L('.', '。')}</p>`}
      <p>${L('You keep every chart skill you learned.', '学会的看图技能，全部保留。')}</p><p><b>${L(`The way back: end one full day in the top ${T.fieldTop[to]} of 100, with a profit.`, `怎样升回去：做满一天，收盘排进前 ${T.fieldTop[to]} 名，又有赚钱。`)}</b></p></div>`;
  }
  function shiftBox(r) {
    if (r.trial) return trialBox(r.trial) + `<div class="desk" style="margin-top:10px">${tradeLog(r.duel, true)}${scoreBox(r.score)}</div>`;
    return `<div class="desk"><p class="who">${L('CLOSED 16:00', '16:00 收盘')}</p><div class="total num ${cls(r.pnl)}">${signed(r.pnl)}</div>
      ${r.demoted ? dropBox(r) : guardEnd(r)}
      <p>${r.pnl > 0 ? L('Made for the bank.', '帮银行赚了。') : r.pnl < 0 ? L('Lost for the bank. It is not your money.', '帮银行赔了。不用你赔。') : L('Nothing won, nothing lost.', '没赚没赔。')}</p>
      <p class="num">${L('Your pay ', '你拿到 ')}<b>+${usd(r.base + r.bonus)}</b>${r.bonus ? L(` (${usd(r.base)} and a ${usd(r.bonus)} bonus)`, `（底薪 ${usd(r.base)}，分红 ${usd(r.bonus)}）`) : ''}${r.weak ? ` <b class="down">${L('You were tired: 20% less.', '你很累，少了两成。')}</b>` : ''}</p>
      ${r.rank === E.topRank && !r.demoted ? `<p class="num grown">${L('Bank money next time', '下次上班本金')} ${usd(r.size)} → <b class="${cls(E.deskSize(s) - r.size)}">${usd(E.deskSize(s))}</b></p>` : ''}
      ${r.promoted ? `<div class="promo"><b>${L('Promoted!', '升职了！')}</b>${(r.skills || []).map(k => `<p><b>${L('New chart skill: ', '学会新技能：')}${TOOLN[k]()}</b><br>${TOOLW[k]()} ${k === 'vwap' ? L('See it at the trading desk.', '在交易台就看得到。') : k === 'fair' ? L('See it in the bank app on your computer.', '回家在电脑登录银行软件就看得到。') : L('See it at the trading desk, and in the bank app at home.', '在交易台和家里的银行软件都看得到。')}</p>`).join('')}${(r.skills || []).length && PLAYS[s.desk.rank] ? `<p><b>${L('New way to play: ', '新玩法：')}${PLAYS[s.desk.rank].n()}</b><br>${PLAYS[s.desk.rank].w()}</p>` : ''}<p>${L('You are now ', '你现在是')}${tr(C.desk.ranks[s.desk.rank])}${L('.', '。')}</p>${newSeat(s.desk.rank)}${s.desk.rank === 1 ? `<p><b>${L(`Come to work at least once every ${E.T.deskRest} days, or you drop a rank.`, `从现在起，连续 ${E.T.deskRest} 天没上班，就会降一级。`)}</b></p>` : ''}<p class="num">${L('Bank money', '本金')} ${usd(r.size)} → <b>${usd(E.deskSize(s))}</b></p>${s.desk.rank === E.topRank ? `<p><b>${GROWS()}</b></p>` : ''}<p>${s.desk.rank === 1 ? L('You may now enter Research.', '以后能进研究部。') : s.desk.rank === 3 ? L('You share a room with one person from Research now.', '你现在和研究部一个同事共用一间办公室。') : s.desk.rank === 2 ? L('You may now enter the chairman\'s office.', '以后能进主席办公室。') : s.desk.rank === E.T.ownRoom ? L('You have your own office now, with a phone in it. People inside companies also start telling you things: open the bank app on your computer.', '你有自己的办公室了，里面还有电话。以后也会有人给你内幕消息，按电脑上面的“银行软件”。') : s.desk.rank === E.T.insideRank ? L('People start telling you things now. Open the bank app on your computer.', '以后会有人给你内幕消息。按电脑上面的“银行软件”。') : s.desk.rank === E.T.homeRank ? L('You may work from home now. Open the bank app on your computer.', '以后可以在家上班。按电脑上面的“银行软件”。') : L('Bigger money, bigger bonus.', '本金大了，分红也大了。')}</p></div>` : ''}${!r.places ? '' : career({ rank: r.rank, past: r.past, places: r.places, top: r.top, when: 'end' })}${tradeLog(r.duel, true)}${scoreBox(r.score)}</div>`;
  }
  /* The desk chart: real candles, six for every hour. Your stop-loss and take-profit are lines you can hold and drag. */
  let deskNew = false; // the last six candles come in one by one, once
  const lineTag = (v, take) => `${take ? L('Profit +', '止盈 +') : L('Stop -', '止损 -')}${(v * 100).toFixed(1)}%`;
  const zoneCash = (c, take) => { const v = c / 100; return (take ? '+$' : '-$') + (v >= 1e6 ? (v / 1e6).toFixed(1) + 'M' : v >= 1e4 ? Math.round(v / 1e3) + 'K' : v >= 1e3 ? (v / 1e3).toFixed(1) + 'K' : Math.round(v)); }; // short, it has to fit in the box
  const DESKN = E.T.deskOld + (E.T.deskSlots - 1) * E.T.bars; /* always this many candles, so the picture is full from the first hour on */ function deskChart(x, i, name) {
    const W = innerWidth < 700 ? 364 : 450, H = 156, NW = 42, PR = x.pos[i] && E.canPlay(s, 'stop') && ((x.stop || [])[i] || (x.take || [])[i]) ? L(94, 78) : 48, all = x.k[i], n = Math.min(all.length, DESKN), old = Math.max(0, n - E.deskShown(x)), k = all.slice(-n), w = (W - PR - NW) / n, now = x.price[i], dir = x.pos[i], can = dir && E.canPlay(s, 'stop'), stop = can && (x.stop || [])[i] || 0, take = can && (x.take || [])[i] || 0;
    const pic = E.deskSigns(s, i).shape, know = deskOnly(E.deskSigns(s, i)), lines = {}, pop = t => drew === t ? ' draw' : ''; // only what you switched on is drawn
    if (know.ma) lines.ma = all.map((c, q) => { const a = all.slice(Math.max(0, q - E.T.deskMa + 1), q + 1); return a.reduce((t, v) => t + v[3], 0) / a.length; }).slice(-n);
    if (know.vwap) lines.vwap = E.vwap(k.slice(old)); // it starts with the day, not with the picture
    const o = x.step && x.out && x.out[i], seen = k.flatMap(c => [c[1], c[2]]).concat(...Object.values(lines), o ? [o.sl, o.tp].filter(Boolean) : [], can ? [now * (1 + Math.max(.03, dir > 0 ? take + .01 : stop + .01)), now * (1 - Math.max(.03, dir > 0 ? stop + .01 : take + .01))] : []);
    const lo = Math.min(...seen), hi = Math.max(...seen), T0 = pic ? 24 : 8, B0 = H - 34, y = v => T0 + (hi - v) / (hi - lo || 1) * (B0 - T0), X = q => q * w, f = v => v.toFixed(1), top = Math.max(...k.map(c => c[4])), first = n - x.step * E.T.bars, vols = !!know.vol, fresh = n - E.T.bars;
    const bars = k.map((c, q) => { const up = c[3] >= c[0], m = X(q + .5), a = y(Math.max(c[0], c[3])), b = y(Math.min(c[0], c[3])); return `<g class="${up ? 'u' : 'd'}${deskNew && x.step && q >= fresh ? ' new' : ''}"${deskNew && x.step && q >= fresh ? ` style="animation-delay:${(q - fresh) * 170}ms"` : ''}><path d="M${f(m)} ${f(y(c[1]))}V${f(y(c[2]))}"/><rect x="${f(X(q) + w * .16)}" y="${f(a)}" width="${f(w * .68)}" height="${f(Math.max(1, b - a))}"/>${vols ? `<rect class="v${q >= fresh ? ' last' : ''}${pop('vol')}" x="${f(X(q) + w * .16)}" y="${f(H - 14 - c[4] / top * 16)}" width="${f(w * .68)}" height="${f(c[4] / top * 16)}"/>` : ''}</g>`; }).join('');
    const line = (a, cl, t) => `<polyline pathLength="100" class="${cl}${pop(t)}" points="${a.map((v, q) => f(X(n - a.length + q + .5)) + ',' + f(y(v))).join(' ')}"/>`, nx = X(n), nw = NW, at = v => E.lineAt(now, dir, v), pt = v => E.lineAt(now, dir, v, true);
    // What each tool sees, drawn on the price itself
    const tri = (q, up, t) => { const m = X(q + .5), a = up ? y(k[q][2]) + 4 : y(k[q][1]) - 4, d = up ? 8 : -8; return `<path class="sig ${up ? 'su' : 'sd'}${pop(t)}" d="M${f(m)} ${f(a)}l5 ${d}h-10z"/>`; };
    const turns = (a, t) => a.map((v, q) => q && (v >= 0) !== (a[q - 1] >= 0) ? q : 0).filter(Boolean).slice(-3).map(q => tri(q, a[q] >= 0, t)).join('');
    const mist = know.mood && know.mood.v ? `<rect class="mist ${know.mood.v > 0 ? 'mu' : 'md'}${pop('mood')}" x="0" y="${T0 - 6}" width="${W - PR}" height="${f(B0 - T0 + 10)}"/>` : '';
    const side = know.vwap ? `<g class="gap${pop('vwap')}">${k.map((c, q) => { if (q <= old) return ''; const va = lines.vwap[q - 1 - old], vb = lines.vwap[q - old], a = k[q - 1][3] - va, b = c[3] - vb; return `<path class="${a + b >= 0 ? 'gu' : 'gd'}" d="M${f(X(q - .5))} ${f(y(k[q - 1][3]))}L${f(X(q + .5))} ${f(y(c[3]))}V${f(y(vb))}L${f(X(q - .5))} ${f(y(va))}z"/>`; }).join('')}</g>` : '';
    const marks = (know.macd ? turns(E.macd(all.map(c => c[3])).gap.slice(-n), 'macd') : '') + (know.rsi && know.rsi.v ? `<circle class="hot${pop('rsi')}" cx="${f(X(n - .5))}" cy="${f(y(now))}" r="9"/>` : '');
    const drawn = pic ? `<g class="pic ${pic.v > 0 ? 'su' : 'sd'}"><polyline points="${pic.at.map(([q, v]) => f(X(n - q - .5)) + ',' + f(y(v))).join(' ')}"/>${pic.at.slice(1, -1).map(([q, v]) => `<circle cx="${f(X(n - q - .5))}" cy="${f(y(v))}" r="3"/>`).join('')}<text x="2" y="12">${pic.v > 0 ? '▲' : '▼'} ${PICS[pic.kind]()}</text></g>` : '';
    const lean = E.deskChance(E.deskSigns(s, i)) - .5, ax = X(n) + 3, ay = y(now), bx = ax + nw * .8, by = Math.max(T0, Math.min(B0, ay - lean * 130)), an = Math.atan2(by - ay, bx - ax), tip = (o, r) => `${f(bx + Math.cos(an + o) * r)} ${f(by + Math.sin(an + o) * r)}`;
    const aim = Math.abs(lean) < .03 || stop || take ? '' : `<g class="aim ${lean > 0 ? 'su' : 'sd'}${drew ? ' draw' : ''}"><path class="shaft" d="M${f(ax)} ${f(ay)}L${f(bx)} ${f(by)}"/><path class="head" d="M${tip(0, 5)}L${tip(2.4, 9)}L${tip(-2.4, 9)}z"/></g>`;
    const stake = dir ? E.deskStake(s, E.chipsOf(x, i)) : 0, box = (v, t) => { const a = y(now), b = y(t ? pt(v) : at(v)), h = Math.abs(a - b); return `<g class="zone ${t ? 'ztp' : 'zsl'}"><rect x="${f(nx)}" width="${f(nw)}" y="${f(Math.min(a, b))}" height="${f(h)}"/><text class="zt" x="${f(nx + nw / 2)}" y="${f((a + b) / 2 + 3.5)}" text-anchor="middle"${h < 13 ? ' visibility="hidden"' : ''}>${zoneCash(stake * v, t)}</text></g>`; };
    const was = o ? `<g class="was"><path class="e" d="M${f(X(fresh))} ${f(y(o.from))}H${f(X(n))}"/>${o.sl ? `<path class="sl" d="M${f(X(fresh))} ${f(y(o.sl))}H${f(X(n))}"/>` : ''}${o.tp ? `<path class="tp" d="M${f(X(fresh))} ${f(y(o.tp))}H${f(X(n))}"/>` : ''}${o.bar >= 0 ? (c => `<circle class="${c}" cx="${f(X(fresh + o.bar + .5))}" cy="${f(y(x.hit[i] === 1 ? o.sl : o.tp))}" r="5"/>`)(x.hit[i] === 1 ? 'sl' : 'tp') : ''}</g>` : '';
    const grab = (v, t) => `<div class="ln ${t ? 'tp' : 'sl'}" role="slider" tabindex="0" data-i="${i}" data-take="${+t}" aria-label="${name} ${t ? L('take-profit', '止盈') : L('stop-loss', '止损')}" aria-valuemin="${E.T.stopMin * 100}" aria-valuemax="${E.T.stopMax * 100}" aria-valuenow="${(v * 100).toFixed(1)}" style="top:${(y(t ? pt(v) : at(v)) / H * 100).toFixed(2)}%"><b>${lineTag(v, t)}</b></div>`;
    return `<div class="dc" style="aspect-ratio:${W}/${H}" data-lo="${lo}" data-hi="${hi}" data-now="${now}" data-dir="${dir}" data-top="${T0 / H}" data-bot="${B0 / H}" data-stake="${stake}"><svg class="dchart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${L(`${name}: lowest ${price(Math.min(...k.map(c => c[2])))}, highest ${price(Math.max(...k.map(c => c[1])))}, now ${price(now)}`, `${name}：最低 ${price(Math.min(...k.map(c => c[2])))}，最高 ${price(Math.max(...k.map(c => c[1])))}，现在 ${price(now)}`)}">
      <path class="open" d="M${f(X(first))} 4V${H - 13}"/><text x="${f(X(first))}" y="${H - 2}" text-anchor="middle">9:30</text>${x.step ? `<text x="${f(nx)}" y="${H - 2}" text-anchor="middle">${HOURS[x.step]}</text>` : ''}<text x="${f(nx + nw)}" y="${H - 2}" text-anchor="middle">${HOURS[x.step + 1] || ''}</text>
      ${mist}${side}${take ? box(take, true) : ''}${stop ? box(stop, false) : ''}${bars}${lines.ma ? line(lines.ma, 'lma', 'ma') : ''}${lines.vwap ? line(lines.vwap, 'lvw', 'vwap') : ''}${drawn}${marks}${was}${aim}<path class="now" d="M0 ${f(y(now))}H${W - PR + 4}"/>${stop || take ? '' : `<text class="p" x="${W}" y="${f(y(now) + 4)}" text-anchor="end">${price(now)}</text>`}</svg>${take ? grab(take, true) : ''}${stop ? grab(stop, false) : ''}</div>`;
  }
  // Hold a line and pull it. The number under the chart follows when you let go.
  { let g = null;
    const move = e => { if (!g) return; const d = g.box.dataset, b = g.box.getBoundingClientRect(), t = ((e.clientY - b.top) / b.height - d.top) / (d.bot - d.top), p = +d.hi - t * (d.hi - d.lo), away = (p / d.now - 1) * d.dir * (g.take ? 1 : -1);
      g.v = Math.round(Math.max(E.T.stopMin, Math.min(E.T.stopMax, away)) * 1000) / 1000; const at = E.lineAt(+d.now, +d.dir, g.v, g.take), q = Math.max(0, Math.min(1, (d.hi - at) / (d.hi - d.lo)));
      g.el.style.top = (+d.top + q * (d.bot - d.top)) * 100 + '%'; g.el.querySelector('b').textContent = lineTag(g.v, g.take);
      const z = g.box.querySelector(g.take ? '.ztp' : '.zsl'), H = g.box.querySelector('svg').viewBox.baseVal.height, Y = v => (+d.top + Math.max(0, Math.min(1, (d.hi - v) / (d.hi - d.lo))) * (d.bot - d.top)) * H, a = Y(+d.now), c = Y(at), rc = z.querySelector('rect'), tx = z.querySelector('text'); // the box grows with your finger
      rc.setAttribute('y', Math.min(a, c)); rc.setAttribute('height', Math.abs(a - c)); tx.setAttribute('y', (a + c) / 2 + 3.5); tx.setAttribute('visibility', Math.abs(a - c) < 13 ? 'hidden' : 'visible'); tx.textContent = zoneCash(d.stake * g.v, g.take); };
    document.addEventListener('pointerdown', e => { const el = e.target.closest && e.target.closest('.ln'); if (!el) return; e.preventDefault(); g = { el, box: el.closest('.dc'), take: el.dataset.take === '1', v: null }; el.classList.add('held'); try { el.setPointerCapture(e.pointerId); } catch (x) { /* a mouse without capture still works */ } });
    document.addEventListener('pointermove', move);
    document.addEventListener('pointerup', () => { if (!g) return; const o = g; g = null; o.el.classList.remove('held'); if (o.v !== null) after(E.setStop(s, +o.el.dataset.i, o.v, o.take)); });
    document.addEventListener('pointercancel', () => { if (g) { g = null; after({ ok: true }); } });
    document.addEventListener('keydown', e => { const el = e.target.classList && e.target.classList.contains('ln') ? e.target : null, k = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key]; if (!el || !k) return; e.preventDefault(); const i = +el.dataset.i, t = el.dataset.take, x = s.desk.shift, v = x[t === '1' ? 'take' : 'stop'][i]; after(E.setStop(s, i, Math.max(E.T.stopMin, Math.min(E.T.stopMax, v + k * .001)), t === '1')); const again = document.querySelector(`.ln[data-i="${i}"][data-take="${t}"]`); if (again) again.focus(); });
  }
  /* The tools at the desk. All are on at first; tap one to hide its drawing, for all three stocks. Remembered on this device. The number below never changes with them. */
  let deskOn, drew = ''; try { deskOn = JSON.parse(localStorage.getItem('system-game-desk2')); } catch (e) {} if (!deskOn || typeof deskOn !== 'object') deskOn = {};
  const deskSee = k => deskOn[k] !== false, deskOnly = g => { const o = {}; for (const k in g) if (k === 'shape' || deskSee(k)) o[k] = g[k]; return o; };
  const workWarn = () => s.desk.rank === E.topRank && (s.desk.warn || 0) + 1 < E.T.warnMost ? E.mustWork(s) ? L('Work at the bank today, or you get a warning tonight.', '今天再不回银行上班，今晚就吃 1 个警告。') : L(`You skipped work yesterday. Stay away ${E.workLeft(s)} more days and you get a warning.`, `你昨天没上班。再 ${E.workLeft(s)} 天不回银行，就吃 1 个警告。`) : E.mustWork(s) ? L('Last day: work at the bank today, or you drop a rank tonight.', '最后一天：今天再不去银行上班，今晚就降一级。') : L(`You skipped work yesterday. Stay away ${E.workLeft(s)} more days and you drop a rank.`, `你昨天没上班。再 ${E.workLeft(s)} 天不去银行，就降一级。`);
  const quest = (name, text) => `<button type="button" class="q" aria-label="${L('What is ', '什么是 ')}${name}">?</button><span class="qtip" role="tooltip"><b>${name}</b>${text}</span>`; // point at it or tap it
  const heatSay = r => r >= 80 ? L('far overbought', '严重超买') : r > 70 ? L('overbought', '超买') : r <= 20 ? L('far oversold', '严重超卖') : r < 30 ? L('oversold', '超卖') : L('normal', '正常');
  const pushSay = g => { const n = g.length, up = g[n - 1] >= 0, fresh = g.slice(-4).some(v => v >= 0 !== up); return up ? fresh ? L('turning up', '涨势开始') : L('rising', '涨势中') : fresh ? L('turning down', '跌势开始') : L('falling', '跌势中'); }; // the golden cross, in plain words
  const strip = (k, n, hs) => { // the narrow chart of one tool
    const f = v => v.toFixed(1), X = i => (i + .5) * 100 / n, put = (b, t) => `<div class="strip${drew === k ? ' draw' : ''}"><b><span>${t.replace('<i', '</span><i')}</b><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${b}</svg></div>`;
    if (k === 'macd') { const g = E.macd(hs).gap.slice(-n), top = Math.max(1e-9, ...g.map(Math.abs)); return put(`<path class="edge" d="M0 50H100"/>` + g.map((v, i) => `<rect class="${v >= 0 ? 'u' : 'd'}" x="${f(X(i) - 32 / n)}" width="${f(64 / n)}" y="${f(v >= 0 ? 50 - v / top * 46 : 50)}" height="${f(Math.max(2, Math.abs(v) / top * 46))}"/>`).join(''), `${L('MACD <u>trend</u>', 'MACD 涨跌势<u>表</u>')}<i>${pushSay(g)}</i>`); }
    const r = hs.map((_, i) => i < hs.length - n ? 0 : E.rsi(hs.slice(0, i + 1))).slice(-n); return put(`<path class="band" d="M0 30H100V70H0z"/><path class="edge" d="M0 30H100M0 70H100"/><polyline pathLength="100" points="${r.map((v, i) => f(X(i)) + ',' + f(100 - v)).slice(Math.max(0, n + 8 - hs.length)).join(' ')}"/>`, `${L('RSI heat', 'RSI 超买超卖<u>表</u>')}<i${r[n - 1] > 70 || r[n - 1] < 30 ? '' : ' class="calm"'}>${heatSay(r[n - 1])}</i>`);
  };
  /* What the tools say, in plain words. Only the ones you have learned. */
  const DSAY = {
    ma: x => x.v > 0 ? L('Price above the average: strong', '价钱高于平均线：偏强') : L('Price below the average: weak', '价钱低于平均线：偏弱'),
    vol: x => x.rose ? x.full ? L('A crowd is buying: goes on', '很多人追着买：会继续') : L('Rose, but nobody follows', '涨了，但没人跟') : x.full ? L('A crowd is selling: goes on', '很多人在卖：会继续') : L('Fell, but nobody follows', '跌了，但没人跟'),
    rsi: x => x.v < 0 ? L(`${x.r}: too hot, about to fall`, `${x.r} 分：涨过头，快要回跌`) : x.v > 0 ? L(`${x.r}: too cold, about to bounce`, `${x.r} 分：跌过头，快要反弹`) : L(`${x.r}: normal`, `${x.r} 分：正常`),
    vwap: x => x.v > 0 ? L('Buyers are winning today', '今天买家占上风') : L('Sellers are winning today', '今天卖家占上风'),
    mood: x => x.v > 0 ? L('People like it today', '今天大家看好') : x.v < 0 ? L('People avoid it today', '今天大家看坏') : L('Nobody cares today', '今天没什么人理'),
    macd: x => x.v > 0 ? L('Getting stronger', '越来越有力') : L('Running out of strength', '越来越没力') };
  const PICS = { w: () => L('Double bottom (W): held twice, often rises', '双底（W 底）：两次跌不破，通常会涨'), m: () => L('Double top (M): stopped twice, often falls', '双顶（M 头）：两次涨不过，通常会跌'), up: () => L('Higher and higher waves: often rises on', '一浪高过一浪：涨势，通常会再涨'), dn: () => L('Lower and lower waves: often falls on', '一浪低过一浪：跌势，通常会再跌') };
  const DNAME = { ma: () => L('Average', '平均线'), vol: () => L('Volume', '交易量'), rsi: () => 'RSI', vwap: () => 'VWAP', mood: () => L('Mood', '气氛'), macd: () => 'MACD' };
  const DTIP = { ma: () => L('The orange line is the average price of the last few hours. Above it is strong, below it is weak.', '橙色线是最近几个小时的平均价。高于它偏强，低于它偏弱。'), macd: () => L('It feels the push behind the price. An arrow marks every turn. The strongest tool.', '看价钱背后的力道。每次转向，图上会有箭头。是最强的工具。'), mood: () => L('How people feel about this stock today. Green light: they like it. Red: they avoid it.', '今天大家对这只股票的感觉。图泛绿是看好，泛红是看坏。'), vwap: () => L('The average price everybody paid today. Green: buyers are winning. Red: sellers are winning.', '今天所有人的平均成交价。绿色那块是买家占上风，红色是卖家占上风。'), rsi: () => L('0 to 100. Over 70: too hot, it often falls back. Under 30: too cold, it often bounces. When it speaks, ignore the others.', '0 到 100 分。超过 70 是涨过头，通常会跌回来。低于 30 是跌过头，通常会弹回来。它出声的时候，不用理其他的。'), vol: () => L('How many shares changed hands. A move with a crowd goes on. A move with nobody turns back.', '有多少人买卖。多人跟的涨跌会继续，没人跟就会掉头。') };
  function deskTools(i) {
    const all = E.deskSigns(s, i), g = deskOnly(all), keys = E.TOOLS.filter(k => all[k]), x = s.desk.shift, hs = x.k[i].map(c => c[3]), n = Math.min(hs.length, DESKN);
    return `<div class="dt">${g.macd || g.rsi ? `<div class="strips">${['macd', 'rsi'].filter(k => g[k]).map(k => strip(k, n, hs)).join('')}</div>` : ''}<div class="dchips">${keys.map(k => { const v = g[k] ? g[k].v : 0; return `<span class="${g[k] ? 'on' : ''}"><button type="button" data-act="desk-tool" data-k="${k}" aria-pressed="${!!g[k]}">${DNAME[k]()}${g[k] ? ` <em class="${v > 0 ? 'up' : v < 0 ? 'down' : ''}">${v > 0 ? '▲' : v < 0 ? '▼' : '–'}</em>` : ''}</button>${quest(DNAME[k](), (g[k] ? `<strong>${DSAY[k](g[k])}</strong>` : '') + DTIP[k]() + lessons.link(k))}</span>`; }).join('')}</div></div>`;
  }
  function deskHelp() { // what the next promotion teaches you
    const n = E.learned(s), next = E.TOOLS.find(k => k !== 'fair' && k !== 'sum' && E.TOOLAT[k] > n);
    return next ? `<section class="panel dhelp"><p class="soft">${LOCK} ${L(`Next tool: ${DNAME[next]()}, at ${C.desk.ranks[E.TOOLAT[next]]}.`, `下一样工具：${DNAME[next]()}，升到“${tr(C.desk.ranks[E.TOOLAT[next]])}”解锁。`)}</p></section>` : '';
  }
  // The trade log: the last hour first. For each stock what it did, who was right about it, and what your bet made
  function tradeLog(duel, all) {
    if (!duel || !duel.length) return '';
    const mark = v => `<i class="${v ? 'up' : 'down'}">${v ? '✓' : '✗'}</i>`, hour = (v, i) => { const sum = v.got[0].reduce((a, b) => a + b, 0);
      return `<h4 class="num">${HOURS[i]} → ${HOURS[i + 1]}<b class="${cls(sum)}">${sum ? signed(sum) : '$0'}</b></h4><ul class="num">${C.desk.stocks.map((c, k) => { const d = v.pos[0][k], g = v.got[0][k], m = v.move ? v.move[k] : 0, t = (v.told || []).find(x => x.t === k && x.ok !== null);
        return `<li><b>${c.t}</b>${v.move ? `<span class="${cls(m)}">${m > 0 ? '▲' : m < 0 ? '▼' : ''} ${Math.abs(m / 100).toFixed(1)}%</span>` : '<span></span>'}<span>${d ? `${d > 0 ? L('You: rise', '你买涨') : L('You: fall', '你买跌')} ${g ? mark(g > 0) : ''}` : `<em>${L('No bet', '没买')}</em>`}</span><b class="${cls(g)}">${d || g ? g ? signed(g) : '$0' : ''}</b>${v.hit && v.hit[k] ? `<small>${v.hit[k] === 1 ? L('Out at your stop-loss', '碰到止损线，出场了') : L('Out at your take-profit', '碰到止盈线，入袋了')}</small>` : ''}${t ? `<small>${tr(C.desk.sources[t.src].name)} ${mark(t.ok)}</small>` : ''}</li>`; }).join('')}</ul>`; };
    const rows = duel.map(hour).reverse();
    return `<div class="tlog"><h3>${L('Trade log', '交易纪录')}</h3>${all ? rows.join('') : rows[0] + (rows[1] ? `<details><summary>${L('Earlier today', '之前时段')}</summary>${rows.slice(1).join('')}</details>` : '')}</div>`;
  }
  // Two numbers side by side: the person with the tip, and the tools you learned. The price follows both together.
  const chanceBox = (name, p, none) => { const up = p >= .5, q = Math.round(100 * Math.max(p, 1 - p)), flat = p !== null && q < 53; return `<p class="both num ${p === null || flat ? '' : up ? 'up' : 'down'}"><span>${name}</span><b>${p === null ? none : flat ? L('50/50', '各一半') : up ? L(`▲ ${q}% to rise`, `▲ ${q}% 概率涨`) : L(`▼ ${q}% to fall`, `▼ ${q}% 概率跌`)}</b></p>`; };
  function bothLine(i) {
    const t = s.desk.shift.tips.find(k => k.t === i), q = t && s.today.met[t.src] ? s.desk.right[t.src] : null, a = q === null ? null : t.up ? q : 1 - q, b = E.deskChance(E.deskSigns(s, i)), way = v => v === null || Math.abs(v - .5) < .025 ? 0 : Math.sign(v - .5);
    return `<div class="sums">${t ? chanceBox(tr(C.desk.sources[t.src].name), a, L('Not asked yet', '还没问过')) : ''}${chanceBox(L('Chart tools', '技术指标'), b)}</div>${way(a) && way(b) ? `<p class="agree">${way(a) === way(b) ? L('Both say the same: the real chance is higher than either number.', '两边看法一样：真正的概率比这两个数字都高。') : L('They disagree: the real chance is somewhere in between.', '两边看法相反：真正的概率在两个数字中间。')}</p>` : ''}`;
  }
  const heard = (x, i) => { const v = x.step && (x.told || []).find(k => k.t === i); return !v || v.ok === null ? '' : `<p class="heard ${v.ok ? 'up' : 'down'}">${v.ok ? '✓' : '✗'} ${L('Last time: ', '上一轮：')}${tr(C.desk.sources[v.src].name)}${v.ok ? L(' was right', '说对了') : L(' was wrong', '说错了')}</p>`; };
  // Working from home: phone the three people instead of looking for them in the bank
  const callList = () => C.desk.sources.map((c, i) => `<div class="src">${World.face(i)}<b>${tr(c.name)}</b>${s.today.met[i] ? `<span class="num ${s.desk.right[i] >= .55 ? 'up' : s.desk.right[i] <= .45 ? 'down' : ''}">${L(`right ${rightNow(i)}%`, `${rightNow(i)}% 准`)}</span>` : `<button type="button" class="call" data-act="call-src" data-i="${i}" aria-label="${L('Phone ', '打电话给')}${tr(c.name)}">${L('Phone', '打电话')}</button>`}</div>`).join('');
  const labHint = () => { // who you have not asked yet today
    if (view !== 'shop' && E.canHome(s)) return s.today.met.every(Boolean) ? '' : `<section class="panel mb"><h3>${L('How right are they today?', '今天谁准？')}</h3>${callList()}</section>`;
    const lost = !(s.today.met[1] && s.today.met[2]), out = [];
    if (!s.today.met[0]) out.push(E.access(s, 'r') ? L('Research tells you its own number. Look in there first.', '研究部今天准不准，进去问一下就知道。') : L('Research opens when you are promoted, or at Market Instinct 3.', '研究部要升职，或市场直觉 3 级才能进。'));
    if (lost) out.push(L('Toby from the printer (yellow shirt) and Jasper (dark glasses) stand somewhere else every day. Find them in the bank to see how often they are right.', '复印机旁的 Toby（黄衣服）和 Jasper（戴墨镜）每天站不同的位置。在银行找到他们，才知道今天有多准。'));
    return out.length ? `<div class="hint ask1"><span>${L('Who is right today? Ask them first', '今天谁说得准？进场前先问问他们')}</span>${quest(L('Who is right today?', '今天谁准？'), out.join('<br>'))}</div>` : '';
  };
  const scoreBox = a => a ? `<p class="num">${L('Tips that came true today: ', '今天小道消息说中：')}${a.map((v, i) => `${tr(C.desk.sources[i].name)} ${v[0]}/${v[1]}`).join(L(', ', '，'))}</p>` : '';
  /* The promotion chart: your place among 100 players, 1 on top. End a day in the green and you move up. */
  const place = a => a && a.length ? a[a.length - 1] : '-';
  // The head trader: warnings so far, and the days in the top ten that take one away
  const guardBox = () => { const w = s.desk.warn || 0, c = s.desk.clean || 0, T = E.T, dots = (n, of, k) => `<i class="gdots ${k}" aria-hidden="true">${Array.from({ length: of }, (_, i) => `<u class="${i < n ? 'on' : ''}"></u>`).join('')}</i>`;
    return `<div class="guard num"><div><b>${L('Warnings', '警告')} ${w} / ${T.warnMost}</b>${dots(w, T.warnMost, 'bad')}</div><small>${L(`End below the line, or ${T.deskRest} days without work: 1 warning. ${T.warnMost} and you drop a rank.`, `收盘低于线，或连续 ${T.deskRest} 天没上班，都吃 1 个。满 ${T.warnMost} 个就降职。`)}</small>${w ? `<div><b>${L(`Top ${T.warnTop}`, `前 ${T.warnTop} 名`)} ${c} / ${T.warnClean}</b>${dots(c, T.warnClean, 'ok')}</div>` : ''}<small>${L(`Top ${T.warnTop} with a profit, ${T.warnClean} times: 1 warning less.`, `赚钱又进前 ${T.warnTop} 名，满 ${T.warnClean} 次就消 1 个警告。`)}</small></div>`; };
  const guardEnd = r => r.warned ? `<div class="promo drop" role="alert"><b>${L(`Warning ${r.warned} of ${E.T.warnMost}`, `警告 ${r.warned} / ${E.T.warnMost}`)}</b><p>${!r.top ? L(`No work at the bank for ${E.T.deskRest} days. You keep your rank.`, `连续 ${E.T.deskRest} 天没回银行。这次还没降职。`) : L(`You ended in place ${r.top.me.n}, below place ${r.top.keep.n}. You keep your rank.`, `你收盘排第 ${r.top.me.n}，低于第 ${r.top.keep.n} 名。这次还没降职。`)}${r.warned === E.T.warnMost - 1 ? ` <b>${L('One more and you drop a rank.', '再吃 1 个就降职。')}</b>` : ''}</p></div>` : r.clean ? `<div class="promo"><b>${r.cleared ? L('One warning is gone', '消掉 1 个警告') : L(`Top ${E.T.warnTop}: ${r.clean} of ${E.T.warnClean}`, `进了前 ${E.T.warnTop} 名：${r.clean} / ${E.T.warnClean}`)}</b><p>${r.cleared && !r.left ? L('No warnings now.', '现在没有警告了。') : r.cleared ? L(`${r.left} left.`, `还有 ${r.left} 个。`) : L(`${E.T.warnClean - r.clean} more and a warning goes away.`, `再进 ${E.T.warnClean - r.clean} 次就消 1 个警告。`)}</p></div>` : '';
  function careerChart(past, live, top, drop, guard) { // drop: the last safe place, 0 when there is no rank to lose
    const W = 340, H = live.length ? 172 : 156, y0 = 24, y1 = 132, y = v => +(y0 + (v - 1) / 99 * (y1 - y0)).toFixed(1), old = past.slice(-10), R = W - 12, cut = !live.length ? R : old.length ? 118 : 0; // today always ends at the right edge at 16:00, earlier shifts stand on the left
    const x = i => +(i < old.length ? old.length < 2 ? (live.length ? 40 : 170) : 34 + i * ((live.length ? cut - 14 : R) - 34) / (old.length - 1) : (cut || 20) + 18 + (i - old.length) * (R - (cut || 20) - 18) / Math.max(1, E.T.deskSlots - 1)).toFixed(1), now = live.length ? live[live.length - 1] : old[old.length - 1];
    const a = old.map((v, i) => x(i) + ' ' + y(v)), from = old.length, b = live.map((v, i) => x(from + i) + ' ' + y(v)), good = top ? now <= top : !drop || now <= drop, col = good ? '#4fe39a' : '#ffd93b', gy = y(top + .5);
    return `<svg class="career" viewBox="0 0 ${W} ${H}" role="img" aria-label="${now ? L(`Your place: ${now} of 100.`, `你排第 ${now}，共 100 人。`) : L('Your place among 100', '你在 100 人中的名次')}">
      ${top ? `<path d="M0 0h${W}v${gy}H0z" fill="#4fe39a" opacity=".18"/><path d="M0 ${gy}h${W}" stroke="#4fe39a" stroke-width="2"/>` : ''}${[25, 50, 75, 100].map(v => `<path d="M0 ${y(v)}h${W}" stroke="#1f2c38"/><text x="4" y="${y(v) - 3}" fill="#8ea1b0">${v}</text>`).join('')}
      ${live.length ? `${cut ? `<path d="M${cut} 0V${y1}" stroke="#4a5d6c" stroke-dasharray="3 3"/>` : ''}${HOURS.slice(1).map((h, i, k) => `<text x="${x(from + i) + (i === k.length - 1 ? 8 : 0)}" y="${y1 + 15}" text-anchor="${i === k.length - 1 ? 'end' : 'middle'}" fill="#8ea1b0">${h}</text>`).join('')}` : ''}
      ${drop ? `<path d="M0 ${y(drop)}h${W}v${+(y1 - y(drop)).toFixed(1)}H0z" fill="#ff7b86" opacity=".18"/><path d="M0 ${y(drop)}h${W}" stroke="#ff7b86" stroke-width="2"/><text x="30" y="${y1 - 6}" fill="#ffb3ba">${guard ? L(`Below ${drop}: a warning`, `低于第 ${drop} 名：吃警告`) : L(`Below ${drop}: demoted`, `低于第 ${drop} 名：降级`)}</text>` : ''}
      ${top ? `<text x="30" y="${gy - 8}" fill="#8ff0bf">${guard ? L(`Top ${top}: clears warnings`, `前 ${top} 名：消警告`) : L(`Top ${top}: promoted`, `前 ${top} 名：升职`)}</text>` : ''}<text x="8" y="${H - 6}" fill="#8ea1b0">${past.length ? L('Grey: earlier shifts, at the close. Bright: today.', '灰线：之前每班收盘排名。亮色：今天。') : L('Your place, 1 to 100. The others are virtual.', '你的名次，1 到 100。对手是虚拟玩家。')}</text>
      ${a.length > 1 ? `<polyline points="${a.join(' ')}" fill="none" stroke="#8ea1b0" stroke-width="2"/>` : ''}${old.map((v, i) => `<circle cx="${x(i)}" cy="${y(v)}" r="3" fill="#8ea1b0"/>`).join('')}
      ${b.length > 1 ? `<polyline points="${b.join(' ')}" fill="none" stroke="${col}" stroke-width="3" stroke-linejoin="round"/>` : ''}${live.length ? `<circle cx="${x(from + live.length - 1)}" cy="${y(now)}" r="5.500" fill="${col}" stroke="#0b1118" stroke-width="2"/><text x="${x(from + live.length - 1) + (live.length > 2 ? 6 : 10)}" y="${live.length > 2 ? y(now) > 60 ? y(now) - 11 : y(now) + 20 : Math.max(16, y(now) + 5)}" text-anchor="${live.length > 2 ? 'end' : 'start'}" fill="${col}">${L('No. ' + now, '第 ' + now)}</text>` : ''}</svg>`;
  }
  // The board: the ten best results, you, and the red line you must stay above
  const topNow = x => x.step && x.field ? { ...E.deskTop(x.pnl, x.field, s.desk.trial ? 0 : E.deskKeep(s), E.deskSize(s)), pct: s.desk.rank === E.topRank } : null; // pct: the head traders compare their return, not their money
  const gain = (v, size) => `${v > 0 ? '+' : v < 0 ? '-' : ''}${Math.abs(v / size * 100).toFixed(2)}%`;
  const rankText = t => t ? `${t.me.n} / ${t.of}` : '-';
  function topBox(t, when) {
    if (!t) return '';
    const sum = v => t.pct ? Math.max(.01, v / t.size * 100).toFixed(2) + '%' : usd(v), money = v => t.pct ? `<b class="${cls(v)}">${gain(v, t.size)}</b>` : `<b class="${cls(v)}">${v ? signed(v) : '$0'}</b><small>${v > 0 ? '+' : ''}${(v / t.size * 100).toFixed(1)}%</small>`, me = r => `<li class="me"><i>${r.n}</i><span>${L('You', '你')}</span>${money(r.v)}</li>`;
    const line = t.keep ? `<li class="cut"><i>${t.keep.n}</i><span>${t.pct ? L('Warning line', '警告线') : L('Demotion line', '降级线')}</span>${money(t.keep.v)}</li>` : '', low = t.keep && t.me.n > t.keep.n, up = Math.max(t.need, 1) - t.me.v, over = when ? '' : 1;
    return `<div class="top10${t.pct ? ' pct' : ''}"><h4>${when === 'last' ? L('Your last shift', '你上一班的排行榜') : when === 'end' ? L('Final ranking', '收盘排行榜') : L('Ranking right now', '现在的排行榜')}<small>${t.pct ? L('by return', '比回报率') : L(`${t.of} different results`, `${t.of} 个不同成绩`)}</small></h4><ol class="num">${t.rows.map(r => r.id ? `<li><i>${r.n}</i><span>${L('Trader ', '交易员 ') + String(r.id).padStart(2, '0')}</span>${money(r.v)}</li>` : me(r)).join('')}${t.me.n > 10 ? low ? line + me(t.me) : me(t.me) + line : line}</ol>
      ${!t.pct && (t.me.n > 10 || t.me.v <= 0) ? `<p class="num">${over ? L(`${sum(up)} more puts you in the top 10.`, `再多赚 ${sum(up)} 就进前 10 名。`) : L(`You were ${sum(up)} short of the top 10.`, `你差 ${sum(up)} 才进前 10 名。`)}</p>` : ''}
      ${!t.keep ? '' : low ? `<p class="num down">${over && t.pct ? L(`You are ${sum(t.keep.v - t.me.v)} below the red line. End the day here and ${(s.desk.warn || 0) + 1 >= E.T.warnMost ? 'you drop a rank' : 'you get a warning'}.`, `你低于红线 ${sum(t.keep.v - t.me.v)}。收盘还是这样就${(s.desk.warn || 0) + 1 >= E.T.warnMost ? '降职' : '吃 1 个警告'}。`) : over ? L(`You are ${sum(t.keep.v - t.me.v)} below the red line. End the day here and you drop a rank.`, `你低于红线 ${sum(t.keep.v - t.me.v)}。收盘还是这样就降级。`) : L(`You ended ${sum(t.keep.v - t.me.v)} below the red line.`, `你收盘低于红线 ${sum(t.keep.v - t.me.v)}。`)}</p>` : over ? `<p class="num soft">${L(`You are ${sum(t.me.v - t.keep.v)} above the red line.`, `你高于红线 ${sum(t.me.v - t.keep.v)}。`)}</p>` : ''}</div>`;
  }
  // The chart with its words: how to move up, and what you get.
  function career(o = {}) {
    const rank = o.rank === undefined ? s.desk.rank : o.rank, past = o.past || s.desk.places || [], live = o.places || [], top = E.T.fieldTop[rank], next = C.desk.ranks[rank + 1], rec = s.desk.recent || [];
    return `<section class="panel"><h3>${next ? L(`Road to ${tr(next)}`, `升为${tr(next)}`) : L('Top rank. Defend it.', '最高职级，守住它。')}<span class="num">${L(`Rank ${rank + 1} of ${C.desk.ranks.length}`, `第 ${rank + 1} 级，共 ${C.desk.ranks.length} 级`)}</span></h3>
      ${topBox(o.top || (o.short || o.places ? null : s.desk.last), o.top ? o.when : 'last')}
      ${careerChart(past, live, rank === E.topRank ? s.desk.warn ? E.T.warnTop : 0 : top || 10, rank ? o.top && o.top.keep ? o.top.keep.n : Math.round(E.deskKeep(s, rank)) : 0, rank === E.topRank)}${rank === E.topRank && s.desk.rank === rank ? guardBox() : ''}
      ${next ? `<p class="num grow">${L(`End one day in the top ${top}, with a profit, and you move up.`, `单日收盘排进前 ${top} 名，又有赚钱，马上升职。`)}<br>${L('Bank money', '本金')} <b>${usd(E.deskFlat(s, rank))}</b> → <b class="up">${usd(E.deskFlat(s, rank + 1))}</b>${rank + 1 === 5 ? L(', in the same office', '，照坐自己的办公室') : L(', and you sit at ', '，还会坐') + SEAT[rank + 1]()}</p>` : ''}
      ${rank === E.topRank && !o.short ? `<p class="num grow">${L('Bank money', '本金')} <b class="up">${usd(E.deskSize(s))}</b><br>${GROWS()}</p>` : ''}
      ${rec.length && !o.short ? `<p class="recent num"><span>${L('Last shifts', '最近几班')}</span>${rec.map(v => `<b class="${cls(v)}">${v ? signed(v) : '$0'}</b>`).join('')}</p>` : ''}</section>`;
  }
  // A long sum in a narrow place: $124.5M, or $1.24 億. The full number stands lower on the page.
  const brief = (v, plus) => { const a = Math.abs(v) / 100, cut = (n, w) => '$' + (n >= 100 ? n.toFixed(0) : n >= 10 ? n.toFixed(1) : n.toFixed(2)) + w; return a < 1e6 ? plus ? signed(v) : usd(v) : (v < 0 ? '-' : plus ? '+' : '') + L(cut(a / 1e6, 'M'), a >= 1e8 ? cut(a / 1e8, ' 亿') : cut(a / 1e4, ' 万')); };
  // The trading screen. The same frame before, during and after a shift. step: which hour is lit, -1 = not open yet.
  function shell({ step, pnl, top = null, rank = rankText(top), side, main, foot, trial = s.desk.trial, level = s.desk.rank, size = E.deskSize(s) }) { // level: the rank you had during this shift
    const kpi = (k, v) => `<div><small>${k}</small><b class="num">${v}</b></div>`;
    return `<div class="desk term"><header class="tbar"><b>${trial ? L('Bank test', '银行考试') : tr(C.desk.ranks[level])}</b><ol class="num">${HOURS.map((h, i) => `<li${i === step ? ' aria-current="step"' : i < step ? ' class="done"' : ''}>${h}</li>`).join('')}</ol>${sndBtn()}<button type="button" autofocus class="x" data-act="close-sheet">${L('Close', '关闭')}</button></header>
      <div class="tsum"><div class="pnl"><small>${L('P&amp;L today', '今天盈亏')}</small><b class="num ${cls(pnl)}">${pnl ? brief(pnl, true) : '$0'}</b><i class="num ${cls(pnl)}">${pnl > 0 ? '+' : ''}${(pnl / size * 100).toFixed(2)}%</i></div>${kpi(L('Bank money', '本金'), brief(size))}${kpi(L('Rank today', '今天排名'), rank)}${trial ? kpi(L('Time', '时间'), s.desk.trial ? trialLeft() : '-') : kpi(level === E.topRank ? L('Warning below', '警告线') : L('Demoted below', '降级线'), !level ? L('None', '没有') : top && top.keep ? `<span class="down">${top.pct ? gain(top.keep.v, top.size) : top.keep.v ? brief(top.keep.v, true) : '$0'}</span>` : L(`No. ${Math.round(E.deskKeep(s, level))}`, `第 ${Math.round(E.deskKeep(s, level))} 名`))}</div>
      <div class="tgrid${side ? '' : ' one'}${step >= 0 ? ' live' : ''}">${side ? `<div class="tside">${side}</div>` : ''}<div class="tmain">${main}</div></div>
      <div class="tgo">${foot}</div></div>`;
  }
  // The colour of the trading screens, apart from the colour of the web pages. Dark ones only: green and red numbers must stay easy to read.
  const DSKINS = [['night', '#1c2b38', 'Night blue', '夜蓝色'], ['black', '#26262b', 'Black', '黑色'], ['wine', '#5a1a2e', 'Wine red', '酒红色'], ['navy', '#1c3a78', 'Navy blue', '深蓝色'], ['green', '#1a4a39', 'Dark green', '墨绿色']];
  let deskSkin = 'night';
  try { deskSkin = (DSKINS.find(x => x[0] === localStorage.getItem('system-game-deskskin')) || DSKINS[0])[0]; } catch (e) { /* night */ }
  document.body.dataset.desk = deskSkin;
  const deskSkins = () => `<div class="skins dskins" role="group" aria-label="${L('Trading page colour', '交易版面颜色')}"><b>${L('Page colour', '版面颜色')}</b>${DSKINS.map(([id, c, en, yue]) => `<button type="button" data-act="desk-skin" data-id="${id}" style="--c:${c}" aria-label="${L(en, yue)}" title="${L(en, yue)}" aria-pressed="${deskSkin === id}"></button>`).join('')}</div>`;
  // Before the bell: the same screen, waiting for you to start
  function deskWait() {
    const why = E.noShift(s), trial = s.desk.trial;
    return shell({ step: -1, pnl: 0, rank: '-',
      side: trial ? `<section class="panel"><h3>${L('Test result so far', '考试表现')}</h3>${trialChart(trial.line, E.deskSize(s))}</section>` : career(),
      main: `${why ? `<p class="hint"><b>${tr(why)}</b></p>` : ''}${answerBtn()}<section class="panel"><h3>${L('Who to believe today', '今天信谁？')}</h3>${C.desk.sources.map((c, i) => `<div class="src">${World.face(i)}<b>${tr(c.name)}</b>${s.today.met[i] ? `<span class="num ${s.desk.right[i] >= .55 ? 'up' : s.desk.right[i] <= .45 ? 'down' : ''}">${L(`right ${rightNow(i)}%`, `${rightNow(i)}% 准`)}</span>` : `<span class="soft">${i ? L('not found yet', '还没找到') : L('not asked yet', '还没问')}</span>`}</div>`).join('')}<p class="soft">${L('Every day one of them is right most of the time. A low number helps too: do the opposite.', '每天总有一个很准。数字低也有用：反着买。')}</p>${labHint()}</section>
        ${C.desk.stocks.map(c => `<div class="hk panel"><div><b>${c.t}</b><small>${tr(c.name)}</small></div><div class="r"><small>${L('Opens 9:30', '9:30 开盘')}</small></div></div>`).join('')}
        ${deskSkins()}<section class="panel rules"><h3>${L('The rules', '规则')}</h3><p>${L('Four decisions a day, 9:30 to 16:00.', '9:30 到 16:00，一天决定四次。')}</p>${s.desk.rank === E.topRank && !trial ? '' : `<p>${L(`Come to work at least once every ${E.T.deskRest} days. Stay away longer and you drop a rank.`, `至少每 ${E.T.deskRest} 天上一次班。连续 ${E.T.deskRest} 天没上班，就降一级。`)}</p>`}${[1, 2, 3].filter(k => k <= s.desk.rank && !trial).map(k => `<p><b>${PLAYS[k].n()}</b>${L(': ', '：')}${PLAYS[k].w()}</p>`).join('')}<p>${L('Every candle is about 15 minutes. Green went up, red went down. The thin line shows how far the price went in between.', '每根 K 线大约 15 分钟。绿色涨，红色跌。细线是中间到过的最高和最低价。')}</p>${s.desk.rank === E.topRank && !trial ? guardBox() : ''}<p class="num">${trial ? L('Make 10% and you are hired. Lose 10% at any moment and you fail.', '赚到 10% 就录用你。任何时候赔到 10% 就不及格。') : s.desk.rank === E.topRank ? L(`Win, and ${share()} is yours. The line is place ${Math.round(E.deskKeep(s))}, also if you did nothing.`, `赚到分你 ${share()}。警告线是第 ${Math.round(E.deskKeep(s))} 名，没下注也一样计。`) : L(`Win, and ${share()} is yours. ${s.desk.rank ? `End the day below place ${Math.round(E.deskKeep(s))} and you drop one rank at once, also if you did nothing. The higher your rank, the stricter the line.` : 'You are at the lowest rank, so you cannot drop now. From rank 2 on there is a red line.'}`, `赚到分你 ${share()}。${s.desk.rank ? `收盘排名低于第 ${Math.round(E.deskKeep(s))} 名，马上降一级，没下注也一样。职级越高，线越严。` : '你现在是最低级，不能再降。从第 2 级开始就有降级线。'}`)}</p></section>`,
      foot: `<button type="button" class="btn go" data-act="desk-start" ${why ? 'disabled' : ''}>${trial ? L('Start today\'s shift', '开始今天') : L('Start the shift', '上班')}${trial ? '' : `<small>+${usd(E.deskBase(s))}</small>`}</button>` });
  }
  const betWas = (x, i) => { const d = x.duel && x.duel.length === x.step ? x.duel[x.step - 1].pos[0][i] : 0; return d ? L(d > 0 ? ' (rises)' : ' (falls)', d > 0 ? '买涨' : '买跌') : ''; };
  /* What each new rank adds to the desk. The number is the rank. */
  const PLAYS = {
    1: { n: () => L('Bet size', '下注大小'), w: () => L('The bank\'s money is now 6 parts. Put up to 4 on the stock you trust most.', '银行本金分成 6 份，由你分配。最有把握的那只，最多可以下 4 份。') },
    2: { n: () => L('Stop-loss and take-profit', '止损止盈线'), w: () => L('Two lines on the chart that you can drag. The price touches one and you are out at once, at that price.', '图上有两条线，可以按住拖。价钱一碰到，马上在那个价出场。') },
    3: { n: () => L('Breaking news', '突发新闻'), w: () => L('On most days the price of one stock suddenly jumps. Decide at once: out, stay or add.', '大部分日子会有一只股票突然跳价，要马上决定出场、留着还是加仓。') }
  };
  const WIRE = [() => L('Stock exchange notice', '交易所公告'), () => L('QuikWire', '快讯社'), () => L('Forum rumour', '讨论区传闻')];
  const chipBar = () => { const left = E.chipsLeft(s), n = E.T.chips; return `<div class="chipbar num" role="img" aria-label="${L(`${left} of ${n} parts left`, `还有 ${left} 份，一共 ${n} 份`)}"><span>${L('Bank money', '银行本金')}</span><i aria-hidden="true">${Array.from({ length: n }, (_, i) => `<u class="${i < n - left ? 'used' : ''}"></u>`).join('')}</i><b>${left ? L(`${left} left`, `还有 ${left} 份`) : L('All in use', '用完了')}</b></div>`; };
  function lineRows(x, i, t, money) {
    const row = take => { const v = (x[take ? 'take' : 'stop'] || [])[i] || 0, name = take ? L('Take-profit', '止盈') : L('Stop-loss', '止损'), b = (to, w, a) => `<button type="button" data-act="desk-stop" data-i="${i}" data-take="${+take}" data-v="${to}" aria-label="${t} ${name} ${a}" ${to < 0 || to > E.T.stopMax + 1e-9 ? 'disabled' : ''}>${w}</button>`, d = n => Math.max(0, Math.round((v + n) * 1000) / 1000);
      return v ? `<div class="stake lines num ${take ? 'tp' : 'sl'}">${b(0, name + ' ✕', L('off', '取消'))}${b(d(-.005) < E.T.stopMin ? 0 : d(-.005), '−', '-0.5%')}<b>${take ? '+' : '-'}${(v * 100).toFixed(1)}%<small>${take ? L(`Take ${usd(money * v)}`, `赚到 ${usd(money * v)} 就出场`) : L(`Lose ${usd(money * v)} at most`, `最多赔 ${usd(money * v)}`)}</small></b>${b(d(.005), '+', '+0.5%')}</div>` : ''; };
    const add = take => (x[take ? 'take' : 'stop'] || [])[i] ? '' : `<button type="button" class="addl ${take ? 'tp' : 'sl'}" data-act="desk-stop" data-i="${i}" data-take="${+take}" data-v="${take ? .04 : .02}">+ ${take ? L('Take-profit line', '止盈线') : L('Stop-loss line', '止损线')}</button>`, adds = add(false) + add(true);
    return row(false) + row(true) + (adds ? `<div class="addls">${adds}</div>` : '') + (adds.split('<button').length < 3 ? `<p class="soft hold">${L('Hold a line on the chart to drag it.', '按住图上的线，可以上下拖。')}</p>` : '');
  }
  function stakeRow(x, i) { // only under a bet: how much, and where to stop
    if (!x.pos[i]) return '';
    const n = E.chipsOf(x, i), stop = (x.stop || [])[i] || 0, t = C.desk.stocks[i].t;
    return (E.canPlay(s, 'size') ? `<div class="stake num"><span>${L('Size', '下注大小')}</span><button type="button" data-act="desk-size" data-i="${i}" data-n="${n - 1}" aria-label="${t} -1" ${n > 1 ? '' : 'disabled'}>−</button><b>${L(`${n} ${n === 1 ? 'part' : 'parts'}`, n + ' 份')}<small>${usd(E.deskStake(s, n))}</small></b><button type="button" data-act="desk-size" data-i="${i}" data-n="${n + 1}" aria-label="${t} +1" ${n < E.T.chipMax && E.chipsLeft(s) ? '' : 'disabled'}>+</button></div>` : '')
      + (E.canPlay(s, 'stop') ? lineRows(x, i, t, E.deskStake(s, n)) : '');
  }
  // Breaking news: the hour stops, one stock has jumped
  function flashBoard(x) {
    const f = x.flash, c = C.desk.stocks[f.t], p = x.pos[f.t], b = (k, w, sub, cl = '') => `<button type="button" class="${cl}" data-act="flash" data-k="${k}"><b>${w}</b><small>${sub}</small></button>`, n = E.chipsOf(x, f.t), side = p > 0 ? L('rises', '买涨') : L('falls', '买跌');
    return shell({ step: x.step, pnl: x.pnl, top: topNow(x), side: '',
      main: `<section class="panel flash" role="alert"><h3>${L('BREAKING NEWS', '突发新闻')}<span>${WIRE[f.kind]()}</span></h3><p class="line">${tr(c[f.up ? 'up' : 'down'][f.line])}</p>
        <div class="split num"><b>${c.t} <small>${tr(c.name)}</small></b><b class="${f.up ? 'up' : 'down'}">${price(f.was)} → ${price(x.price[f.t])} ${pct(f.was, x.price[f.t])}</b></div>
        <p class="num">${p ? L(`Your bet: ${side}, ${n} ${n === 1 ? 'part' : 'parts'}. This jump: `, `你买了：${side}，${n} 份。这一跳：`) + `<b class="${cls(f.got)}">${signed(f.got)}</b>` : L('You have no bet on it.', '你没买到这只。')}</p>${p && ((x.stop || [])[f.t] || (x.take || [])[f.t]) ? `<p class="soft">${L('Your lines move along with the new price.', '你的止损止盈线会跟着新价移动。')}</p>` : ''}</section>
        <h3 class="ask">${p ? L('Quick: what do you do?', '马上决定，怎么做？') : L('Do you want to jump in?', '要不要追？')}</h3>
        <div class="picks num">${p ? b('out', L('Out', '出场'), L('Close it at this price', '这个价平仓')) + b('keep', L('Stay', '留'), L('Change nothing', '什么都不动')) + b('add', L('Add', '加仓'), L(`2 more parts, ${usd(E.deskStake(s, 2))}`, `加 2 份，${usd(E.deskStake(s, 2))}`))
          : b('down', L('Falls', '买跌'), f.up ? L('It turns back', '会打回头') : L('It goes on', '会继续跌')) + b('skip', L('Skip', '不碰'), L('Just watch', '先看着')) + b('up', L('Rises', '买涨'), f.up ? L('It goes on', '会继续涨') : L('It turns back', '会打回头'))}</div>
        <p class="soft">${L('Exchange notices mostly go on the same way. Forum rumours mostly turn back. QuikWire is in between.', '交易所公告多半继续走。讨论区传闻多半打回头。快讯社就在中间。')}</p>`,
      foot: `<p class="soft" style="margin:0;text-align:center">${L('The market waits for your answer.', '等你决定。')}</p>` });
  }
  const flashWas = (x, i) => { const f = x.flash; return f && f.done && f.t === i && f.at === x.step - 1 ? `<p class="heard ${f.went ? 'up' : 'down'}">${WIRE[f.kind]()}${L(': ', '：')}${f.went ? L('it went on the same way', '之后继续走') : L('it turned back', '之后打回头')}</p>` : ''; };
  function deskGo(r) {
    if (r.done) { shiftEnd = r.done; Sound.play(r.done.promoted ? 'up' : r.done.demoted ? 'down' : r.done.pnl > 0 ? 'good' : r.done.pnl < 0 ? 'bad' : 'ok'); } else if (r.flash) Sound.play('news');
    deskNew = !r.done && !r.flash; after(r.done ? { ok: true, missions: r.done.missions } : r); deskNew = false; sheet.scrollTop = 0;
  }
  let deskTab = 0; // which stock you are looking at
  const deskTabs = x => `<div class="dtabs num" role="tablist">${C.desk.stocks.map((c, i) => { const h = x.hist[i], n = h.length, d = x.pos[i]; return `<button type="button" role="tab" data-act="desk-tab" data-i="${i}" aria-selected="${i === deskTab}"><b>${c.t}</b><span>${price(x.price[i])}${x.step ? ` <i class="${cls(h[n - 1] - h[n - 2])}">${pct(h[n - 2], h[n - 1])}</i>` : ''}</span><small class="${d > 0 ? 'up' : d < 0 ? 'down' : ''}">${d > 0 ? L('▲ You: rise', '▲ 买了涨') : d < 0 ? L('▼ You: fall', '▼ 买了跌') : L('No bet', '还没下注')}</small></button>`; }).join('')}</div>`;
  function deskBoard() { // the trading screen
    if (s.desk.shift.flash && !s.desk.shift.flash.done) { deskTab = s.desk.shift.flash.t; return flashBoard(s.desk.shift); } // after the news you see that stock
    const x = s.desk.shift, trial = s.desk.trial, size = E.deskSize(s), bet = [[-1, L('Falls', '买跌')], [0, L('Skip', '不碰')], [1, L('Rises', '买涨')]];
    return shell({ step: x.step, pnl: x.pnl, top: topNow(x), side: `${x.duel && x.duel.length ? `<section class="panel mb">${tradeLog(x.duel)}${scoreBox(x.score)}</section>` : ''}${trial ? `<section class="panel"><h3>${L('Test result so far', '考试表现')}</h3>${trialChart(trial.line, size)}</section>` : career({ places: x.places, short: true, top: topNow(x) })}`,
      main: `${labHint()}${E.canPlay(s, 'size') ? chipBar() : ''}${deskTabs(x)}${C.desk.stocks.map((c, i) => {
        if (i !== deskTab) return '';
        const odds = E.deskBoth(s, i) === null ? E.deskOdds(s, i) : null, t = x.tips.find(k => k.t === i);
        return `<div class="hk panel one" role="tabpanel">
          ${deskChart(x, i, c.t)}${x.step && x.hit && x.hit[i] ? `<p class="heard ${x.hit[i] === 1 ? 'down' : 'up'}">${x.hit[i] === 1 ? L('The price touched your stop-loss: you were out', '价钱碰到止损线，马上出场了') : L('The price touched your take-profit: money taken', '价钱碰到止盈线，先入袋了')}</p>` : ''}${deskTools(i)}${t ? `<p class="tip">${World.face(t.src)}<b>${tr(C.desk.sources[t.src].name)}${s.today.met[t.src] ? `<small class="num">${L(`right ${Math.round(s.desk.right[t.src] * 100)}% today`, `今天 ${Math.round(s.desk.right[t.src] * 100)}% 准`)}</small>` : ''}</b>${tr(c[t.up ? 'up' : 'down'][t.line])}</p>` : ''}${heard(x, i)}${bothLine(i)}
          <div class="bets" role="group" aria-label="${c.t}">${bet.map(([d, w]) => `<button type="button" data-act="desk-set" data-i="${i}" data-d="${d}" aria-pressed="${x.pos[i] === d}">${w}</button>`).join('')}</div>${stakeRow(x, i)}${flashWas(x, i)}
          ${odds === null && !x.last[i] ? '' : `<p class="num">${odds === null ? '' : L('Your gut: ', '你的直觉：') + (odds >= 56 ? L('it rises', '会涨') : odds <= 44 ? L('it falls', '会跌') : L('not sure', '不确定'))}${x.last[i] ? ` ${L('Last hour', '上个时段')}${betWas(x, i)} <b class="${cls(x.last[i])}">${signed(x.last[i])}</b>` : ''}</p>`}</div>`;
      }).join('')}${deskHelp()}
      <p class="fineprint num">${E.canPlay(s, 'size') ? L(`One part is ${usd(E.deskStake(s, 1))}. Everything is closed at 16:00.`, `一份是 ${usd(E.deskStake(s, 1))}。16:00 自动全部平仓。`) : L(`Each choice puts ${usd(E.deskPart(s))} of the bank's money in. Everything is closed at 16:00.`, `每只用银行 ${usd(E.deskPart(s))}。16:00 自动全部平仓。`)}</p>`,
      foot: `<button type="button" class="btn go" data-act="desk-next">${x.step === E.T.deskSlots - 1 ? L('Close the market', '等收盘') : L('Go to ', '到 ') + HOURS[x.step + 1]}</button>` });
  }
  /* The bank's own software, on your computer at home: log in, read charts with every line you learned, hear the news.
     From homeRank on you also work from here and people tell you things. */
  let bankIn = 0, appKey = 'GLM'; // logged in on this day
  const INFO = [() => L('Toby, the printer guy', 'Toby，复印机同事'), () => L("The chairman's driver", '主席的司机'), () => L("Jasper, the boss's nephew", 'Jasper，老板的侄子')];
  const INSIDE = {
    BRD: { up: [['I just printed the menu for 40 new Breadwin shops.', '我刚刚印好包赢 40 间新店的菜单。'], ['Breadwin signs with every school tomorrow. Keep it quiet.', '包赢明天跟全港学校签约。不要说出去。']], down: [['Breadwin will say tomorrow that the flour is late. Again.', '包赢明天会公布面粉又迟到。'], ['Breadwin is closing 12 shops. The letters are still warm.', '包赢要关 12 间店。信还热腾腾的。']] },
    ZAP: { up: [['Zapp gets its scooters into the airport. Tomorrow, 9 o\'clock.', 'Zapp 滑板车进机场了。明天九点公布。'], ['A big buyer wants all of Zapp. They met in my car.', '有大买家想买下整间 Zapp。他们在车里谈。']], down: [['Zapp will call back 9,000 scooters. The brakes only work on Mondays.', 'Zapp 要召回 9,000 辆滑板车。刹车只有星期一才能用。'], ['The Zapp boss sold his own scooter. Think about it.', 'Zapp 老板卖掉了自己的滑板车。你想想看。']] },
    GLM: { up: [['Glimmer will light the whole harbour. The paper is signed.', '微光会包下整个海港的灯。文件签好了。'], ['Glimmer found a lamp that never breaks. They tell the press tomorrow.', '微光做出一盏永远不会坏的灯。明天告诉记者。']], down: [['The Glimmer test failed. The room is still dark.', '微光的测试失败了。房间现在比墨还黑。'], ['Glimmer lost its biggest customer. The chairman said it on the phone.', '微光最大的客户走了。主席在电话里说的。']] },
    HOM: { up: [['The government sells Brickwell the land by the sea. Signed.', '政府把海边那块地卖给砖头地产了，已经签约。'], ['Brickwell sold two towers to one family. A big family.', '砖头地产把两栋楼卖给同一家人。很大的一家人。']], down: [['Brickwell must rebuild a tower. It leans, but only on windy days.', '砖头地产有栋楼要重建。它只在刮大风时才歪。'], ['Brickwell will stop building for a year. The cranes are for sale.', '砖头地产会停工一年。连吊车都在卖。']] },
    AUR: { up: [['Aurora hit gold so big that the lift got stuck.', '曙光挖到的金块大到电梯都卡住。'], ['Three banks swap their money for Aurora gold tomorrow.', '明天有三家银行会把钱全换成曙光的黄金。']], down: [['The new Aurora mine is empty. They found an old car.', '曙光的新矿坑是空的，只找到一辆旧车。'], ['A big bank sells all its gold tomorrow. All of it.', '有家大银行明天会卖掉所有黄金。真的是全部。']] } };
  // The bank's own research: only staff see it, on the trading page. The line changes with the day, so one comes back after eight.
  const WIRES = {
    BRD: { up: [['Our flour desk says prices fall next week. Breadwin will keep the difference.', '本行面粉组说下星期会降价，省下的钱全部进包赢的口袋。'], ['Breadwin\'s ovens ran all night. We counted the smoke.', '包赢的烤箱开了通宵。我们数过烟。'], ['A supermarket chain is about to double its Breadwin order.', '有间连锁超市快要把包赢的订单加倍。'], ['Breadwin\'s rent goes down in nine shops. The landlord likes buns.', '包赢有九间店降房租。房东爱吃面包。'], ['Queues at Breadwin are four people longer than last month.', '包赢的队伍，平均比上个月长四个人。'], ['Breadwin paid its suppliers early. Companies only do that when they are happy.', '包赢提早付钱给供应商。公司开心才会这样做。'], ['The new Breadwin toast sells out before ten every day.', '包赢新出的吐司，天天十点前卖光。'], ['Our analyst gained two kilos visiting Breadwin. A strong sign.', '本行分析师去包赢考察，胖了两公斤。很强的信号。']], down: [['Breadwin returned a delivery van. It could not pay for the fuel.', '包赢退掉一辆送货车。它付不起油钱。'], ['Butter is up again. Breadwin has not told anybody yet.', '黄油又涨价。包赢还没跟人说。'], ['Two Breadwin bakers asked us for a job. In banking.', '有两个包赢师傅来我们银行面试。'], ['Breadwin\'s afternoon sales are soft. So are the biscuits.', '包赢下午生意很差。饼也不脆。'], ['A new bakery opened next to nine Breadwin shops. On purpose.', '有间新饼店开在九间包赢旁边。是故意的。'], ['Breadwin cut its buns by one centimetre. Customers have rulers.', '包赢的面包小了一厘米。客人带了尺。'], ['Unsold bread at closing time: up by a third.', '打烊时卖剩的面包，多了三分之一。'], ['Breadwin\'s fridge contract ends on Friday. Nobody signed a new one.', '包赢冰箱的合约星期五到期。还没人签新约。']] },
    ZAP: { up: [['Zapp rides are up 20% this week. We borrowed their data. Politely.', 'Zapp 这星期多了两成人骑。数据是我们很有礼貌地借来的。'], ['A delivery company is testing 500 Zapp scooters behind our building.', '有间快递公司在我们大楼后面试用 500 台 Zapp。'], ['Zapp\'s new battery costs half as much to make.', 'Zapp 的新电池，成本便宜了一半。'], ['Zapp hired a lawyer who has never lost to a city.', 'Zapp 请了一位律师，跟市政府打官司没输过。'], ['Petrol goes up on Monday. Scooters do not drink petrol.', '星期一油价上涨。滑板车不用加油。'], ['Fewer Zapp scooters were found in trees this month.', '这个月在树上找到的 Zapp 变少了。'], ['Zapp\'s repair shop is empty. That is good news for once.', 'Zapp 维修部没事做。难得是好消息。'], ['Tourists are asking our front desk where to find a Zapp.', '有游客走进银行，问哪里有 Zapp。']], down: [['Insurance for Zapp riders will cost double. The letter is on our desk.', 'Zapp 车主的保险会贵一倍。信就在我们桌上。'], ['Zapp ordered fewer wheels. A scooter needs two.', 'Zapp 少订了轮子。一辆车要两个啊。'], ['Zapp\'s boss moved a meeting with us three times.', 'Zapp 老板跟我们开会，改了三次时间。'], ['The city is painting new signs. They show a scooter with a red line.', '市政府在印新路牌，上面有辆滑板车，画了一条红线。'], ['Zapp\'s app was down for six hours. People discovered walking.', 'Zapp 的 app 挂了六个小时。大家发现原来会走路。'], ['Zapp needs a loan. It asked us. We are still thinking.', 'Zapp 想借钱，找上我们。我们还在想。'], ['Half of Zapp\'s scooters are waiting to be charged.', 'Zapp 有一半的车等着充电。'], ['A rival gives the first ride free. And the second.', '对手第一趟免费。第二趟也是。']] },
    GLM: { up: [['Glimmer\'s factory booked a night shift. Somebody ordered a lot of lamps.', '微光的工厂开夜班。有人下了大单。'], ['Our engineer opened a Glimmer lamp and said "oh, clever".', '本行工程师拆开微光灯，说了一句“咦，好厉害哦”。'], ['A hotel group will change all its lamps to Glimmer.', '有个酒店集团会把全部的灯换成微光。'], ['Glimmer renewed its patent for ten years. The fee was tiny.', '微光的专利再续十多年。费用少到想笑。'], ['Glimmer\'s stock room is empty. For the right reason.', '微光的仓库清空了。是好的那种清空。'], ['Three rivals of Glimmer asked for its price list in one week.', '一个星期内，有三个对手跟微光要价目表。'], ['Glimmer won back a customer it lost last year. He likes light.', '微光找回去年走掉的客户。对方还是想有灯。'], ['The power company pays Glimmer a bonus this month.', '电网公司这个月会发奖金给微光。']], down: [['Glimmer asked for more time to pay us. We noticed.', '微光说想晚点还钱给我们。我们注意到了。'], ['Glimmer\'s best salesman now sells candles.', '微光最厉害的业务员，现在去卖蜡烛。'], ['The glass for Glimmer\'s lamps is stuck at sea.', '微光灯的玻璃，还困在海上。'], ['Glimmer moved its results to a Friday night. Nobody does that with good news.', '微光把业绩改到星期五晚上才公布。好消息不会这样做。'], ['A large order for Glimmer was cancelled at lunch.', '有张微光的大单，午餐时间被人取消了。'], ['Glimmer\'s new lab is late. The old one is full.', '微光新实验室又延迟。旧的那间已经挤爆。'], ['Schools say the Glimmer lamps are too bright for sleeping.', '学校投诉微光的灯太亮，睡不着。'], ['Glimmer cancelled its office party. The cake too.', '微光取消了公司派对。连蛋糕也取消。']] },
    HOM: { up: [['Brickwell rents went up in every building. We checked the doorbells.', '砖头地产每栋楼都涨租了。我们每个门铃都按过。'], ['More people asked us for a home loan this week.', '这周来问房贷的人变多了。'], ['Brickwell paid for its bricks early.', '砖头地产提早付了砖头的钱。'], ['There is a queue outside the Brickwell show flat. With chairs.', '砖头地产的样板房外面有人排队，还带椅子。'], ['Cement is cheaper this month.', '这个月水泥便宜了。'], ['Brickwell fixed all its lifts. Tenants cried.', '砖头地产修好了所有电梯。租客感动落泪。'], ['Two rivals of Brickwell stopped building.', '砖头地产有两个对手停工了。'], ['Brickwell has no empty flats on our list.', '我们的名单上，砖头地产没有空房。']], down: [['Brickwell asked for a second loan. For the same bricks.', '砖头地产来借第二次钱。同一批砖。'], ['Fewer people visit Brickwell flats. The guard is lonely.', '看砖头地产房子的人变少了。保安很寂寞。'], ['Home loans cost more from Monday.', '星期一起房贷加息。'], ['Brickwell offers a free sofa with every flat.', '砖头地产买房送沙发。'], ['A Brickwell crane has not moved for a week.', '砖头地产的吊车一周没动了。'], ['Brickwell cut its prices at night, when nobody looks.', '砖头地产半夜偷偷降价。'], ['Tenants moved out of two Brickwell floors.', '砖头地产有两层楼的租客搬走了。'], ['The Brickwell boss rents his own home from a rival.', '砖头地产的老板自己租对手的房子住。']] },
    AUR: { up: [['Worried clients asked us for gold bars today.', '今天有担心的客户来问金条。'], ['Aurora trucks leave the mine heavier than last week.', '曙光的卡车离开矿坑时，比上周更重。'], ['Jewellers ordered twice as much gold.', '金店订了两倍的黄金。'], ['Aurora hired forty miners and one dentist.', '曙光请了四十位矿工和一位牙医。'], ['Our gold room is almost empty.', '我们的金库快空了。'], ['Aurora found a cheaper way to wash gold.', '曙光找到更便宜的洗金方法。'], ['People stopped trusting the market. They trust shovels.', '大家不信股市，信铲子。'], ['The Aurora boss smiled at us. With gold teeth.', '曙光的老板对我们笑，露出整排金牙。']], down: [['Aurora asked us to buy some gold back.', '曙光问我们能不能买回一些黄金。'], ['Jewellers sent gold back this week.', '这周金店退回了一些黄金。'], ['Aurora trucks leave the mine very fast. They are empty.', '曙光的卡车开得很快，因为是空的。'], ['Clients sold their gold to buy shares.', '客户卖掉黄金去买股票。'], ['The Aurora mine lost its light. They dig by smell.', '曙光的矿坑没灯了，现在靠鼻子挖。'], ['Aurora moved its results to a Friday night.', '曙光把业绩改到星期五晚上公布。'], ['Diesel for the Aurora machines costs more.', '曙光机器用的柴油涨价了。'], ['Aurora sells tickets to its mine. Never a good sign.', '曙光开始卖门票让人参观矿坑。不是好兆头。']] }
  };
  let appOpen = false; // the order box over the bottom of the chart page
  const appTop = inside => `<header class="abar">${BANKLOGO}<span><b>${L('THE BANK', '银行')}</b><small>${L('Staff trading desk', '内部交易平台')}</small></span>${inside ? `<span class="acash num"><small>${L('Cash to trade', '可用现金')}</small><b>${usd(s.cash)}</b></span><span class="who2"><b>${esc((s.me && s.me.name) || L('Player', '玩家'))}</b><small>${tr(C.desk.ranks[s.desk.rank])}</small></span>` : ''}<button type="button" class="x" data-act="close-sheet"><i aria-hidden="true">✕</i> ${L('Close', '关闭')}</button></header>`;
  function bankApp() {
    if (s.desk.shift) return deskBoard(); if (shiftEnd) return jobSheet();
    if (bankIn !== s.day) return `<div class="desk term app login">${appTop()}<div class="lbox">${BANKLOGO}<h2>${L('Staff log in', '员工登录')}</h2><p class="field"><small>${L('Name', '姓名')}</small><b>${esc((s.me && s.me.name) || L('Player', '玩家'))}</b></p><p class="field"><small>${L('Position', '职位')}</small><b>${tr(C.desk.ranks[s.desk.rank])}</b></p><button type="button" class="btn go" data-act="bank-login">${L('Log in', '登录')}</button><p class="soft">${L('No password. The bank knows your face.', '不用密码，银行认得你的脸。')}</p></div></div>`;
    const key = appKey, home = E.canHome(s), hears = E.hears(s), why = E.noShift(s), tip = hears ? s.today.inside : null, n = s.today.wire;
    const tab = t => { const h = t === 'IDX' ? E.index(s) : s.hist[t], now = h[h.length - 1], was = h[h.length - 2] || now; return `<button type="button" role="tab" data-act="app-key" data-t="${t}" aria-selected="${t === key}"><b>${t === 'IDX' ? L('Index', '大盘') : t}</b><span>${t === 'IDX' ? points(now) : price(now)}</span><small class="${cls(now - was)}">${pct(was, now)}</small></button>`; };
    const next = L(C.desk.ranks[E.T.homeRank], tr(C.desk.ranks[E.T.homeRank]));
    return `<div class="desk term app">${appTop(true)}<div class="agrid"><div class="aside">
      <section class="panel wire"><h3>${L('Bank research, staff only', '银行研究快报，员工才看得到')}<span>${n ? n.t : ''}</span></h3>${n ? `<p class="big">${esc(L(...WIRES[n.t][n.up ? 'up' : 'down'][s.day % 8]))}</p><p class="num"><b class="${n.up ? 'up' : 'down'}">${n.up ? L(`▲ ${n.t} should rise tomorrow`, `▲ 看好 ${n.t} 明天涨`) : L(`▼ ${n.t} should fall tomorrow`, `▼ 看坏 ${n.t} 明天跌`)}</b> <span class="soft">${L(`${E.wireSure(s)}% sure, charts included`, `${E.wireSure(s)}% 准，已经算进图表`)}</span></p>${s.today.eye && s.today.eye.t === n.t && s.today.eye.up !== n.up ? `<p class="hot">${L('Your detective looked again after this report and found the opposite. Trust the detective.', '你的侦探在快报之后再查过，结果相反。信侦探的。')}</p>` : ''}` : `<p class="soft">${L('A new report comes every morning. The first one is here tomorrow.', '每天早上有一份新报告。第一份明天到。')}</p>`}</section>
      <section class="panel secret${hears ? '' : ' lockd'}"><h3>${L('Inside information', '内幕消息')}<span>${tip ? tip.t : ''}</span></h3>${!hears ? `<p class="soft">${LOCK} ${L(`Opens at ${C.desk.ranks[E.T.insideRank]}`, `升到“${tr(C.desk.ranks[E.T.insideRank])}”解锁`)}</p>` : tip ? `<p class="big">${L('“', '「')}${L(...INSIDE[tip.t][tip.up ? 'up' : 'down'][tip.line])}${L('”', '」')}</p><p class="num soft">${INFO[tip.who]()}${L(', always right', '，100% 准')}</p><p class="${tip.up ? 'up' : 'down'}"><b>${tip.up ? L(`${tip.t} goes up tomorrow, by ${E.T.tipMin[tip.t]}% or more`, `${tip.t} 明天一定涨，最少 ${E.T.tipMin[tip.t]}%`) : L(`${tip.t} goes down tomorrow, by ${E.T.tipMin[tip.t]}% or more`, `${tip.t} 明天一定跌，最少 ${E.T.tipMin[tip.t]}%`)}</b></p>` : `<p class="soft">${L('Nobody called today. Tips are rare, about one a week, but then the price jumps.', '今天没人打来。大约一个星期一次，但一来就是大涨大跌。')}</p>`}</section>${deskSkins()}</div>
      <section class="panel amain"><div class="atabs num${E.known3(s).length > 3 ? ' six' : ''}" role="tablist">${['IDX', ...E.known3(s)].map(tab).join('')}</div>${s.hist.BRD.length > 1 ? candles(key, true) : ''}${key === 'IDX' ? '' : gutLine(key, true)}
        <div class="tkt low"><button type="button" class="btn go" data-act="app-ticket" aria-expanded="${appOpen}">${appOpen ? L('Close the order box ▾', '收起下单 ▾') : key === 'IDX' ? L('Bet on the index', '买卖大盘指数') : L(`Trade ${key}`, `买卖 ${key}`)}</button>${appOpen ? `<div class="tin">${key === 'IDX' ? idxBox() : ticket(key)}</div>` : ''}</div></section>
      ${E.night(s) ? '' : `<section class="panel awork${home ? '' : ' lockd'}"><h3>${L('Work from home', '在家上班')}<span class="num">${home ? usd(E.deskSize(s)) : ''}</span></h3>${!home ? `<p class="soft">${LOCK} ${L(`Opens at ${next}`, `升到“${next}”解锁`)}</p>` : `<p>${L('The same shift as at the bank, without the walk.', '跟在银行上班一样，不用走过去。')}</p>${callList()}${why ? `<p class="hint"><b>${tr(why)}</b></p>${answerBtn()}` : ''}<button type="button" class="btn line2" data-act="desk-start" ${why ? 'disabled' : ''}>${L('Start the shift', '上班')}<small class="num">+${usd(E.deskBase(s))}</small></button>`}</section>`}</div></div>`;
  }
  const lessons = Lessons({ E, en: () => lang === 'en', show, pop, play: k => Sound.play(k), save: () => save(), s: () => s });
  const tests = TestPages({ s: () => s, E, C, usd, signed, cls, tr, hours: HOURS, en: () => lang === 'en', answer: () => answerBtn(), chart: (x, i, n) => deskChart(x, i, n) });
  const jobSheet = () => {
    if (s.desk.trial && s.desk.shift) return tests.board(); if (s.desk.shift) return deskBoard();
    if (shiftEnd && shiftEnd.trial) return tests.done(shiftEnd); if (!shiftEnd && s.desk.trial) return tests.wait(); if (!shiftEnd && !s.job) return tests.intro();
    const title = head(s.job || shiftEnd || s.desk.trial ? L('Trading desk', '交易台') : L('Bank manager', '银行经理'), L('Your cash ', '你的现金 ') + usd(s.cash), sndBtn());
    if (shiftEnd) return shell({ level: shiftEnd.rank === undefined ? s.desk.rank : shiftEnd.rank, size: shiftEnd.size || (shiftEnd.trial ? shiftEnd.trial.size : E.deskSize(s)), trial: !!shiftEnd.trial, step: E.T.deskSlots, pnl: shiftEnd.pnl, top: shiftEnd.top, rank: `${place(shiftEnd.places)} / 100`, side: '', main: shiftBox(shiftEnd), foot: `<button type="button" class="btn go" data-act="close-sheet">${L('Done for the day', '下班')}</button>` });
    return deskWait();
  };
  // The cafe remembers how often you came: five jobs, more pay each time
  const BRDJOB = () => [L('New hand', '新人'), L('Regular', '熟手'), L('Shift leader', '领班'), L('Deputy manager', '副店长'), L('Manager', '店长')];
  const brdRow = () => { const k = E.brdRank(s), B = E.T.brd, n = s.brd || 0, nx = B[k + 1], from = B[k][0]; return `<div class="brdjob num"><div><b>${BRDJOB()[k]}</b><span>${L('Pay ×', '工资 ×')}${B[k][1]}</span></div><div class="track"><i style="width:${nx ? (n - from) / (nx[0] - from) * 100 : 100}%"></i></div><small>${nx ? L(`${nx[0] - n} more ${nx[0] - n === 1 ? 'shift' : 'shifts'}: ${BRDJOB()[k + 1]}, pay ×${nx[1]}`, `再上班 ${nx[0] - n} 次升${BRDJOB()[k + 1]}，工资 ×${nx[1]}`) : L('The top job here', '已是最高职位')}</small></div>`; };
  const brdUp = k => show({ html: `<p class="who">${L('BRD CAFE', 'BRD 茶餐厅')}</p><h2>${L('Promoted: ', '升职了！')}${BRDJOB()[k]}</h2><p>${L('The boss sees how hard you work.', '老板记得你有多勤劳。')}</p><div class="payup num"><span>×${E.T.brd[k - 1][1]}</span><svg viewBox="0 0 40 24" aria-hidden="true"><path d="M3 12h31M24 3l10 9-10 9" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg><b>${L('Pay ×', '工资 ×')}${E.T.brd[k][1]}</b></div><button class="btn" data-act="close-pop">${L('Thank you', '知道了')}</button>` });
  const cafeSheet = () => {
    const why = E.noShift(s);
    return head(L('BRD Cafe', 'BRD 茶餐厅'), L('Cash ', '现金 ') + usd(s.cash)) + brandBar('BRD') + brdLine() + `<p>${s.today.worked ? s.today.tired ? L('Good shift. Go home, you can trade tonight.', '今天做得好。晚上回家，可以买卖股票。') : tr(why) : why ? tr(why) : L('The boss looks at your shoes. "You start now."', '老板看看你的鞋子：“马上上班。”')}</p>
      ${brdRow()}<p class="soft">${L('After work you can still trade at home in the evening.', '下班后，晚上一样可以买卖股票。')}</p>
      ${answerBtn()}<button type="button" class="btn" style="width:100%" data-act="work" ${why ? 'disabled' : ''}>${L('Work a shift', '上班')}<small>+${usd(E.cafePay(s))}${E.tired(s) ? L(' (tired: 30% less)', '（累，少三成）') : ''}</small></button>`;
  };
  let viewing = null; // the home opened on the property site
  let dealing = false; // you sit with the agent. Only the agent buys and sells homes, everywhere else you just look
  const KIND = { lot: () => L('Lottery', '彩票'), food: () => L('Food and drinks', '吃饭喝东西'), fund: () => L('Portfolio', '投资组合'), trade: () => L('Stocks, bought and sold', '买卖股票'), plan: () => L('Put into ', '存入'), back: () => L('Back from ', '到期：'), let: () => L('Rent from ', '租客付租金：'), rent: () => L('Rent', '交房租'), power: () => L('Electricity', '电费'), fee: () => L('Management fee', '物业管理费'), tax: () => L('Wealth tax', '富豪税'), loan: () => L('Home loan', '房贷／还房贷'), ride: () => L('Cars and motorcycles', '车和摩托车'), wear: () => L('Clothes', '买衣服'), home: () => L('Home', '房屋买卖'), cafe: () => L('Cafe shift', '茶餐厅工资'), desk: () => L('Bank pay', '银行工资'), test: () => L('Bank test fee', '银行考试费'), tip: () => L('Paid on the phone', '打电话找人帮忙'), lab: () => L('Failed experiments', '实验失败品'), co: () => L('Your company', '自己的公司'), peer: () => L('Shares of friends', '朋友股票'), debt: () => L('Debt paid back', '还债'), skill: () => L('Skill upgrade', '升级能力'), mission: () => L('Mission rewards', '任务奖金'), event: () => L('Things that happened', '突发事件'), gig: () => L('Odd jobs while away', '离线工作'), other: () => L('Other', '其他') };
  const bookName = b => (b.k === 'let' && !b.x ? L('Rent from tenants', '租客付租金') : KIND[b.k]()) + (b.x && b.k !== 'home' ? C.plans.some(p => p.id === b.x) ? planName(b.x) : homeName(b.x) : '');
  /* Away in real life: what you did meanwhile. In order, so none comes back before all have been seen. */
  const GIGS = [
    ["You folded 300 paper boxes for a cake shop.", '你帮饼店折了三百个纸盒。'],
    ["You threaded beads for a jewellery stall. Two rolled under the sofa.", '你帮饰品摊串珠子。有两颗滚到沙发底下。'],
    ["You stuffed envelopes for a lawyer. You did not read them. Mostly.", '你帮律师装信封。你没看内容。基本上没有。'],
    ["You walked six dogs. One of them walked you.", '你遛了六只狗。其中一只是它遛你。'],
    ["You gave out leaflets at the station. People took them to be kind.", '你在车站发传单。别人是可怜你才拿。'],
    ["You knitted three scarves and sold two. You kept the ugly one.", '你织了三条围巾，卖了两条。最丑的那条自己留。'],
    ["You dressed up as a giant fish ball. Children cried. You were paid.", '你扮了一整天大鱼丸。小朋友都哭了，但是有钱收。'],
    ["You washed cups at the BRD Cafe. 412 of them.", '你在 BRD 茶餐厅洗杯子。洗了 412 个。'],
    ["You queued for new shoes for somebody else.", '你帮人排队买球鞋。'],
    ["You helped a neighbour set up a printer. It took all the hours.", '你帮邻居装打印机。所有时间都花在这里。'],
    ["You painted a fence. The birds have already reviewed it.", '你漆了一道围栏。小鸟已经给了评语。'],
    ["You glued eyes on 500 toy bears.", '你帮五百只玩具熊黏眼睛。'],
    ["You fed a cat for a week's holiday. The cat did not say thank you.", '主人去旅行，你帮忙喂猫。猫没说谢谢。'],
    ["You collected cardboard and sold it by weight.", '你收纸箱，秤重卖掉。'],
    ["You typed up an old man's life story. Chapter 1 is about soup.", '你帮老伯打自传。第一章讲喝汤。'],
    ["You wrapped presents in a shopping mall. You ran out of tape twice.", '你在商场包礼物。胶带用完两次。'],
    ["You delivered newspapers. Nobody reads them, but they pay.", '你送报纸。没人看，但有人付钱。'],
    ["You tested a mattress for a shop. Hardest job so far.", '你帮店家试床垫。到目前最辛苦的工作。'],
    ["You peeled garlic for a restaurant. You smell like success.", '你帮餐厅剥大蒜。全身都是成功的味道。'],
    ["You clapped in the audience of a TV show.", '你去电视台当观众，负责鼓掌。'],
    ["You sewed buttons back on 60 shirts.", '你帮六十件衬衫缝回纽扣。'],
    ["You minded a flower stall. You are allergic to flowers.", '你帮忙看花摊。原来你对花过敏。'],
    ["You wrote other people's birthday cards. You cried at one.", '你帮人写生日卡片。有一张写到哭。'],
    ["You taught an auntie how to send stickers. She has not stopped.", '你教阿姨传表情包。她现在停不下来。']
  ];
  const RICHGIGS = [
    ["You gave a speech about waking up early. You had slept until noon.", '你去演讲，讲早起的好处。那天你睡到十二点。'],
    ["You sat on a company board. You said \"interesting\" four times.", '你去当董事开会。说了四次“挺有意思”。'],
    ["You cut a ribbon at a new hotel. They let you keep the scissors.", '你帮新酒店剪彩。剪刀送给你了。'],
    ["A magazine rented your living room for photos.", '有杂志租你的客厅拍照。'],
    ["You judged a cake contest. You ate everything.", '你当蛋糕比赛评审。全部吃光。'],
    ["You advised a start-up. Your advice was to stop.", '你帮创业公司当顾问。你的意见是收手。'],
    ["You sold your signature on 200 photos.", '你签了二百张照片，卖光了。'],
    ["You let a film crew borrow your doorbell.", '有剧组跟你借门铃拍戏。'],
    ["You rented your parking space to a man with two boats.", '你把车位租给一个有两艘船的人。'],
    ["You played golf with a client. You lost on purpose. Probably.", '你陪客户打高尔夫。你是故意输的。应该是。'],
    ["You were the voice of a lift. \"Doors closing.\"", '你帮电梯录音：“请勿靠近车门。”'],
    ["You looked at a painting and nodded. The gallery paid you for the nod.", '你看着画点头。画廊付钱买你这个点头。'],
    ["You wrote a book called 'Be Rich'. It has nine pages.", '你出了一本书叫《要有钱》。只有九页。'],
    ["You taught a class for young traders. Lesson one: sleep.", '你教年轻人炒股。第一课：睡觉。'],
    ["You lent your name to a noodle shop. The noodles are fine.", '你借名字给一间面店用。面还算能吃。'],
    ["You had lunch with a billionaire. He forgot his wallet, then paid you back double.", '你跟亿万富豪吃饭。对方忘了带钱包，之后加倍还给你。']
  ];
  const offTime = h => { const m = Math.floor(h * 60), d = Math.floor(m / 1440), q = Math.floor(m % 1440 / 60), r = m % 60; return d ? L(`${d} day${d > 1 ? 's' : ''}${q ? ` ${q} h` : ''}`, `${d} 天${q ? ` ${q} 小时` : ''}`) : q ? L(`${q} h ${r} min`, `${q} 小时${r ? ` ${r} 分钟` : ''}`) : L(`${r} min`, `${r} 分钟`); };
  let backBusy = false;
  async function welcome() { // paid only after the online copy was looked at, so it never looks like a second run
    if (backBusy || document.hidden || !s) return; backBusy = true;
    try { if (sync) await sync.start(); } catch (e) { /* offline: this device's own time counts */ }
    backBusy = false; if (leaving || document.hidden || (sync && sync.state === 'choose')) return;
    if (s.did.thrback !== undefined) { const v = s.did.thrback; delete s.did.thrback; toast(L(`THR has left the market. You got ${usd(v)} in cash for yours.`, `THR 已下架，你的 THR 用今天的价格换回现金：${usd(v)}`)); save(); }
    if (s.back > 0 && !s.did.back) { s.did.back = true; toast(L(`Abilities after level 15 are cheaper now. You get ${s.back} ability points back. Use them in Abilities.`, `15 级之后的能力变便宜了，退还 ${s.back} 点能力点给你，到“能力”使用。`)); }
    const r = E.comeBack(s, Date.now()); save(); if (!r) return;
    const list = r.rich ? RICHGIGS : GIGS; draw();
    show({ html: `<p class="who">${L('WELCOME BACK', '欢迎回来')}</p><h2>${L(`You were away for ${offTime(r.hours)}`, `你离开了 ${offTime(r.hours)}`)}</h2><p>${L(...list[r.line % list.length])}</p><p class="offpay num"><b class="up">+${usd(r.cash)}</b></p><div class="offbar"><i style="width:${Math.max(2, r.part * 100)}%"></i></div><p class="soft num">${r.full ? L(`Full: ${E.T.offRate * 100}% of what you own. It stops after ${E.T.offHours} hours.`, `满了：身家的 ${E.T.offRate * 100}%。过了 ${E.T.offHours} 小时就不会再加。`) : L(`${E.T.offHours} hours away earns ${E.T.offRate * 100}% of what you own. That is the most.`, `离开满 ${E.T.offHours} 小时，赚身家的 ${E.T.offRate * 100}%，最多就这么多。`)}</p><button class="btn go" data-act="close-pop">${L('Take it', '领钱')}</button>` });
  }
  let paper = null; // the week being read. Nothing chosen: this week
  const bracket = n => n < 0 ? `(${signed(-n).slice(1)})` : signed(n); // the way a bank writes a loss
  // Which one it was, in a few words. Ids are looked up here and never shown as they are
  const EVN = { hotel: ["Haunted hotel", "闹鬼酒店"], film: ["Film about a lift", "电梯电影"], horse: ["Racehorse", "买赛马"], judge: ["TV judge", "当电视评委"], yacht: ["Yacht club", "游艇俱乐部"], wing: ["Museum wing", "博物馆新馆"], double: ["A fund with your name", "抄你名字的基金"], nephews: ["Forty nephews", "四十个侄子"], diary: ["Stolen diary", "被偷的日记"], airline: ["Small airline", "小航空公司"], satellite: ["Satellite in a field", "卫星掉进田里"], bridge: ["City bridge", "盖桥收费"], exchange: ["Head of the exchange", "交易所主席"], rescue: ["A bank in trouble", "银行求救"], harbour: ["Half a harbour", "半个港口"], moon: ["Land on the moon", "月球土地"], noodle: ["Last noodle", "最后一包泡面"], cafe: ["Cafe needs cover", "茶餐厅代班"], tutor: ["Private lesson", "当家教"], phone: ["Cracked phone", "手机屏幕碎裂"], leak: ["Leaking ceiling", "天花板漏水"], loan: ["Friend borrowed money", "朋友借钱"], guru: ["Stock \"guru\"", "股市大师卖消息"], wallet: ["Found a wallet", "捡到钱包"], grandma: ["Money from Grandma", "外婆寄钱"], cat: ["Cat on the keyboard", "猫踩键盘"], exam: ["Finance exam", "金融考试"], vending: ["Vending machine", "售货机多掉一包"], group: ["Group project", "小组作业"], coin: ["Coin flip", "抛硬币"], gym: ["Gym fee", "健身房扣款"], protest: ["Protest", "实验室外抗议"], testride: ["Scooter test", "试骑滑板车"], queue: ["Bakery queue", "面包店排队"], couch: ["Stranger on the couch", "陌生人借宿"], jeans: ["Money in old jeans", "旧牛仔裤里有钱"], parcel: ["Parcel text message", "包裹短信"], collector: ["Debt collector", "讨债电话"], update: ["Brain update", "大脑更新"], busstop: ["Tomorrow's newspaper", "明天的报纸"], library: ["Library fine", "图书馆罚款"], follow: ["THR follows you", "THR 关注你"], reply: ["THR \"insider\"", "卖 THR 内幕"], party: ["Party upstairs", "楼上开派对"], power: ["Power cut", "停电"], host: ["Neighbour in the lift", "电梯里的邻居"], why: ["A question from the Night Owl", "夜猫问你"], lasthost: ["Old classmate", "老同学"], tooth: ["Dentist", "牙痛看牙医"], grant: ["Hardship grant", "困难补助金"], suit: ["Bank dinner", "银行晚宴"], tax: ["Tax office letter", "税务局来信"], teashop: ["Milk tea shop", "合伙开奶茶店"], gala: ["Charity dinner", "慈善晚宴"], painting: ["Art auction", "拍卖会买画"], startup: ["Student start-up", "学生创业"], slip: ["Injury claim", "摔倒索赔"], cover: ["Magazine cover", "杂志封面"], private: ["Private banker", "私人银行"], island: ["Small island", "买小岛"], club: ["Football club", "买球队"], copy: ["Copying your trades", "有人跟单"], ferry: ["Banker on the ferry", "船上的银行家"], surety: ["Loan guarantee", "帮人担保"], mule: ["Money through your account", "借账户转账"], oldcard: ["Old credit card", "旧信用卡债"], income: ["Income check", "银行查收入"], sofa: ["Sofa in 48 parts", "分期买沙发"], probe: ["Compliance visit", "合规部调查"] };
  const GEARN = { clock: () => L('Time capsule', '时间胶囊'), ball: () => L('Crystal ball', '水晶球'), spray: () => L('Memory spray', '失忆喷雾'), portal: () => L('Portal door', '任意门') };
  // Older lines kept only the price. A price that fits one level is sure, and between two sure ones the levels go up one by one
  function skillAt(b, k) {
    const l = s.book.filter(x => x.k === 'skill' && typeof x.y === 'string' && x.y.split(':')[0] === k), i = l.findIndex(x => x === b || x.d === b.d && x.n === b.n), fit = x => { const n = +x.y.split(':')[1]; if (n) return n; const a = Array.from({ length: E.T.skillMax }, (_, q) => q + 1).filter(q => E.skillCost({ skills: { [k]: q - 1 } }, k) === -x.n); return a.length === 1 ? a[0] : 0; }; if (i < 0) return fit(b);
    let p = i, q = i; while (p >= 0 && !fit(l[p])) p--; while (q < l.length && !fit(l[q])) q++; if (p === i) return fit(l[i]); const end = q < l.length ? fit(l[q]) : s.skills[k] + 1, up = p < 0 ? 0 : fit(l[p]) + i - p, dn = end - (q - i); return up ? up < end ? up : 0 : dn > 0 ? dn : 0;
  }
  function whichOne(b) {
    const y = typeof b.y === 'string' ? b.y : '', own = (o, k) => Object.prototype.hasOwnProperty.call(o, k), of = (list, id) => { const x = list.find(z => z.id === id); return x && tr(x.name); }, say = (en, zh, n) => n ? L(en, zh) + n : '';
    if (b.k === 'home' && C.homes.some(h => h.id === b.x)) return say(...(b.n < 0 ? ['Bought: ', '买房：'] : ['Sold: ', '卖房：']), homeName(b.x));
    if (!y && b.k === 'ride') { const x = C.rides.find(z => z.price * 100 === -b.n); return x && !(x.id === 'zapp' && s.rides.own.includes('bike')) ? whichOne({ ...b, y: x.id }) : ''; } // from before the names were kept. 800 can also be the fee of the motorcycle
    if (!y) return '';
    if (b.k === 'event') return own(EVN, y) ? say('Event: ', '突发事件：', L(...EVN[y])) : '';
    if (b.k === 'mission') { const d = y.slice(0, 2) === 'd:' && y.slice(2), n = d === 'all' ? L('All three done', '三个都完成') : d === 'repay' ? L('Pay back debt', '还债') : d ? of(C.daily, d) : of(C.missions, y) || of(C.missions2, y); return say('Mission: ', '任务：', n && n.replace(/\$\{\d+\}/g, '')); }
    if (b.k === 'tip') { const [who, t] = y.split(':'); return own(PAL, who) ? say('Called: ', '打电话：', PAL[who]()[0 + 1] + (E.COMPANIES.includes(t) ? L(` (${t})`, `（${t}）`) : '')) : ''; }
    if (b.k === 'lab') return y.slice(0, 2) === 'g:' ? (own(GEARN, y.slice(2)) ? say('Lab shop: ', '实验室：', GEARN[y.slice(2)]()) : '') : say('Experiment: ', '实验品：', of(C.odd, y) || of(C.lab, y));
    if (b.k === 'food') return y === 'tea' ? L('Tea for somebody', '请喝茶') : say('Food: ', '吃饭：', of(C.food, y));
    if (b.k === 'wear') return say('Clothes: ', '买衣服：', of(C.wear, y));
    if (b.k === 'skill') { const [k, l] = y.split(':'); if (!own(C.skills, k)) return ''; const at = l ? +l : skillAt(b, k); return L('Upgrade: ', '升级：') + tr(C.skills[k].name) + (at ? L(` to level ${at}`, `，升到 ${at} 级`) : ''); } // older lines: the price tells the level
    if (b.k === 'gig') { const min = parseInt(y, 10); return min > 0 ? KIND.gig() + L(': ', '：') + L('Away ', '离开了 ') + offTime(min / 60) : ''; }
    if (b.k === 'ride') return y === 'fee' ? L('Vehicle maintenance', '车：保养费') : y[1] === ':' ? say(...(y[0] === 's' ? ['Sold: ', '卖车：'] : ['Paid off: ', '还车贷：']), of(C.rides, y.slice(2))) : say('Bought: ', '买车：', of(C.rides, y));
    return '';
  }
  // One day of the statement. Buying is money spent, not lost, so cash is plain and only a result has a colour
  const DEAL = { m: () => L('Bought, with borrowed money', '融资买入'), k: () => L('Sold by the bank', '被银行强制卖出'), d: () => L('Weekly payout from', '收到派息'), b: () => L('Bought', '买入'), s: () => L('Sold', '卖出'), x: () => L('Short', '做空'), c: () => L('Closed short', '平空仓'), f: () => L('Short closed itself', '空仓被自动平仓'), i: () => L('Bet', '下注'), e: () => L('Closed', '平仓'), z: () => L('Closed itself', '自动平仓'), n: () => L('Held overnight', '持有过夜') };
  const cashWord = n => `<span class="cashw"><small>${n < 0 ? L('Paid', '付出') : L('Got', '收回')}</small> ${usd(Math.abs(n))}</span>`;
  const wonWord = n => `<b class="${cls(n)}">${n ? (n > 0 ? L('Won ', '赚 ') : L('Lost ', '亏 ')) + usd(Math.abs(n)) : L('Even', '打平')}</b>`;
  function dealRow([t, how, q, n, won], friend) {
    const idx = t === 'IDX' && !friend, name = idx ? L('Market index', '大盘指数') : esc(t), done = 'scfezkd'.includes(how), night = how === 'n';
    const what = friend ? '' : idx ? `${q > 0 ? L('up', '买涨') : L('down', '买跌')}${Math.abs(q) > 1 ? ` ×${Math.abs(q)}` : ''}` + (how === 'e' && n > won && q ? L(`, put in ${usd(n - won)}, index `, `，放了 ${usd(n - won)}，指数 `) + (won < 0 === q > 0 ? '−' : '+') + Math.abs(won / (n - won) / q * 100).toFixed(2) + '%' : '') : `${Math.abs(q).toLocaleString('en-US')} ${L('shares', '股')}` + (night || how === 'f' || how === 'k' || how === 'd' || !q ? '' : how === 'm' ? ` @ ${price(Math.round(Math.abs((-n + won) / q)))}${L(', borrowed ', '，借了 ')}${usd(won)}` : how === 'b' || how === 's' ? ` @ ${price(Math.round(Math.abs(n / q)))}` : '');
    return `<li class="deal ${night ? 'night' : ''}"><span><b>${DEAL[how]()} ${name}</b>${what ? `<small>${what}${night ? L(', not sold yet', '，还没卖，账面') : how === 'z' ? L(', the whole bet is gone', '，整注赔光') : ''}</small>` : ''}</span><span class="r">${night ? wonWord(won) : (n ? cashWord(n) : '') + (done ? wonWord(won) : '')}</span></li>`;
  }
  // An option or a day trade on the statement: which one, how many, bought at, sold at
  function fundTicket([t, how, , n, won], o) {
    const m = v => '$' + (v / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), q = o.q ? o.q.toLocaleString('en-US', { maximumFractionDigits: o.q < 100 ? 2 : 0 }) : '', opt = o.t === 'opt', buy = how === 'b', C = L(', ', '，');
    const name = o.b ? L('Day trade bonus', '日内奖金') : opt ? buy ? L('Bought option', '买入期权') : o.e ? L('Option ended', '期权到期') : L('Sold option', '卖出期权') : buy ? L('Day trade, bought', '日内买入') : o.e ? L('Day trade, day over', '日内自动平仓') : L('Day trade, sold', '日内卖出');
    const l = o.b ? [`${L('20% of ', '整天赚 ')}${usd(o.w)}${L(' won that day', '的 20%')}`] : o.r1 ? [L('Not bought, money back', '未买入，退回')] : opt ? [(o.put ? L('Put', '买跌') : L('Call', '买涨')) + C + L('strike ', '行权价 ') + m(o.k) + C + o.r + L(o.r === 1 ? ' session' : ' sessions', ' 个时段'), q && `${q}${L('', ' 份')} @ ${m(o.p)}`, buy ? '' : !n ? L('Worth nothing at the end', '到期没有价值') : `${o.e ? L('Paid each ', '到期每份值 ') : L('Sold at ', '卖出 @ ')}${m(o.z)}${o.s ? C + L('share price ', '当时股价 ') + m(o.s) : ''}`] : [o.p ? `${q}${L(' shares', ' 股')} @ ${m(o.p)}` : L('At the next opening price', '等下个时段开盘价'), buy || !o.z ? '' : L('Sold at ', '卖出 @ ') + m(o.z)];
    return `<li class="deal"><span><b>${name} ${esc(t)}</b>${l.filter(Boolean).map(x => `<small>${x}</small>`).join('')}</span><span class="r">${n ? cashWord(n) : ''}${buy || o.r1 ? '' : wonWord(won)}</span></li>`;
  }
  const SIDE = { co: (n, x) => x === 'bonus' ? L('Bonus from your shareholders', '股东分红') : n < 0 ? L('Put into your company', '把钱放进自己的公司') : L('Taken from your company', '从自己的公司拿钱'), fund: n => n < 0 ? L('Put into the portfolio', '把钱放进投资组合') : L('Back from the portfolio', '从投资组合收回'), peer: n => n < 0 ? L('Bought shares of friends', '买朋友的股票') : L('Sold shares of friends', '卖朋友的股票') };
  const twoLines = b => { // what it was, and under it which one
    if (b.k === 'let' && !b.x) { const z = s.book.find(q => q.k === 'let' && q.x && q.n === b.n); if (z) b = { ...b, x: z.x }; } // older lines: the same rent is the same home
    if (['let', 'plan', 'back', 'fee'].includes(b.k) && b.x) { const own = b.k === 'let' || b.k === 'fee', n = own ? homeName(b.x) + (b.k === 'let' && Tenants.WHO[b.x] ? L(', ', '，') + Tenants.WHO[b.x].name : '') : planName(b.x), t = own ? bookName({ k: b.k }) : KIND[b.k]().replace(/[：:\s]+$/, ''); return `<b>${t}</b><small>${n}</small>`; }
    const w = whichOne(b) || bookName(b), m = w.match(/^(.+?)(?:：|: )([^]+)$/); return m ? `<b>${esc(m[1])}</b>${m[2].split('\n').map(x => `<small>${esc(x)}</small>`).join('')}` : `<b>${esc(w)}</b>${!b.m && ['event', 'mission', 'gig', 'ride'].includes(b.k) ? `<small>${L('No details were kept then', '当时还没有记下详情')}</small>` : ''}`; };
  // The real time of a line, in the small print. With the date when that game day took more than one real day
  const clockOf = m => new Date(m * 6e4).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }), dateOf = m => { const d = new Date(m * 6e4); return `${d.getDate()}/${d.getMonth() + 1}`; };
  const daysOf = list => [...new Set(list.flatMap(b => [b.m, ...b.t || []]).filter(m => m > 0).sort((a, b) => a - b).map(dateOf))];
  const timed = (li, m, long) => { if (!(m > 0)) return li; const w = `<i class="when">${long ? dateOf(m) + ' ' : ''}${clockOf(m)}</i>`, i = li.indexOf('</span>'), k = li.indexOf('<small>'); return k > 0 && k < i ? li.slice(0, k + 7) + w + li.slice(k + 7) : li.slice(0, i) + `<small>${w}</small>` + li.slice(i); };
  function dayList(list) {
    const good = b => Array.isArray(b.a) ? b.a.filter(a => Array.isArray(a) && DEAL[a[1]] && a.slice(2).every(Number.isFinite)) : [];
    const long = daysOf(list).length > 1, rows = list.map(b => {
      const a = good(b), at = z => b.t && b.t.length === b.a.length ? b.t[b.a.indexOf(z)] : 0; if (b.k === 'trade') {
        if (!a.length) return b.n ? `<li class="deal"><span><b>${b.n < 0 ? L('Stocks: bought more than sold', '买卖股票：买入多过卖出') : L('Stocks: sold more than bought', '买卖股票：卖出多过买入')}</b><small>${L('No single deals were kept that day.', '那天还没有逐笔记录。')}</small></span><span class="r">${cashWord(b.n)}</span></li>` : '';
        const rest = b.n - a.reduce((n, z) => n + z[3], 0); return [...a.filter(z => z[1] !== 'n'), ...a.filter(z => z[1] === 'n')].map(z => timed(dealRow(z), at(z), long)).join('') + (rest ? `<li class="deal"><span><b>${L('Other deals', '其他买卖')}</b></span><span class="r">${cashWord(rest)}</span></li>` : '');
      }
      if (b.k === 'peer' && a.length) return timed(b.o && b.o.t ? fundTicket(a[0], b.o) : dealRow(a[0], true), b.m, long);
      return timed(SIDE[b.k] ? `<li class="deal"><span>${SIDE[b.k](b.n, b.x)}</span><span class="r">${cashWord(b.n)}</span></li>` : `<li class="deal"><span>${twoLines(b)}</span><b class="${cls(b.n)}">${bracket(b.n)}</b></li>`, b.m, long);
    });
    return `<ul class="running num">${rows.join('')}</ul>`;
  }
  /* Income and spending. What an investment won is income, what it lost is spending. Money put into your own company is still yours: it counts together with what the company became */
  function paperTwo(x) {
    const amount = n => `<b class="${cls(n)}">${bracket(n)}</b>`, co = l => l.filter(z => z.k === 'co').reduce((a, z) => a + z.n, 0), flow = x.parts ? co(x.got) + co(x.spent) : 0, keep = l => l.filter(z => !(x.parts && z.k === 'co')).map(z => ({ w: bookName({ k: z.k }), n: z.n }));
    const inv = x.sums.inv === null ? [] : !x.parts ? [{ w: L('Investments', '投资盈亏'), n: x.sums.inv, i: 1 }] : [...x.parts.filter(z => z.k !== 'co').map(z => ({ w: partName(z.k), n: z.n, i: 1 })), { w: L('Your own company', '自己的公司'), n: co(x.parts) + flow, i: 1 }, { w: x.since > x.from ? L('Homes, loans and earlier days', '房子、贷款和之前几天') : partName('rest'), n: x.rest || 0, i: 1 }].filter(z => z.n);
    const all = [...keep(x.got), ...keep(x.spent), ...inv], side = (name, l) => `<h3><span>${name}</span>${amount(l.reduce((a, z) => a + z.n, 0))}</h3><ul>${l.sort((a, b) => Math.abs(b.n) - Math.abs(a.n)).map(z => `<li><span>${z.w}${z.i ? `<i class="invtag">${L('invested', '投资')}</i>` : ''}</span>${amount(z.n)}</li>`).join('')}</ul>`;
    return side(L('Income', '收入'), all.filter(z => z.n > 0)) + side(L('Spending', '支出'), all.filter(z => z.n < 0));
  }
  const paperPage = (week, act) => { // one page a week, all the way back to day 1. The result first, then where it came from. The owner's page draws other players with it too
    const now = E.weekOf(s.day), m = week === null ? now : Math.min(now, week), x = E.statement(s, m);
    const list = s.book.filter(b => E.weekOf(b.d) === m).reverse(), dates = [...new Set(list.map(b => b.d))], T = E.T.weekDays;
    const turn = (to, word, off) => `<button type="button" data-act="${act}" data-m="${to}" ${off ? 'disabled' : ''}>${word}</button>`;
    return `
      <div class="bankbar"><b>${L('Candle Bank', '蓝筹银行')}</b><span>${L('Weekly statement', '每周账单')}</span></div>
      <div class="months">${turn(m - 1, L('‹ Before', '‹ 上星期'), m < 1)}<select id="${act}-week" class="num" aria-label="${L('Choose a week', '选星期')}">${Array.from({ length: now + 1 }, (_, i) => now - i).map(i => `<option value="${i}" ${i === m ? 'selected' : ''}>${L(`Day ${i * T + 1} to ${Math.min(s.day, i * T + T)}`, `第 ${i * T + 1} 到 ${Math.min(s.day, i * T + T)} 天`)}</option>`).join('')}</select>${turn(m + 1, L('Next ›', '下星期 ›'), m >= now)}</div>
      ${x.total === null ? '' : `<div class="overall num ${x.total < 0 ? 'lost' : 'won'}"><span>${m === now ? L('This week so far you ', '这星期到现在总共') : L('That week you ', '那星期总共')}${x.total < 0 ? L('lost', '赔了') : L('made', '赚了')}</span><b>${bracket(x.total)}</b></div>`}
      ${x.close === undefined ? `<p class="none">${L('The bank did not keep the details yet.', '那时候银行还没开始记明细。')}</p>` : `<div class="paper num">${paperTwo(x)}
        <p class="line end"><span>${m === now ? L('Cash now', '现在现金') : L(`Cash after day ${x.last}`, `第 ${x.last} 天结束时有现金`)}</span><b>${usd(x.close)}</b></p></div>`}
      ${m === now && s.plans.length ? `<h3>${L('Locked now', '现在锁住中')}</h3><ul class="running num">${s.plans.slice().sort((a, b) => a.day - b.day).map(k => `<li><span><b>${planName(k.id)}</b> ${usd(k.amount)}</span><span>${L(`back day ${k.day}`, `第 ${k.day} 天回来`)}</span></li>`).join('')}</ul>` : ''}
      ${m === now && s.phase === 'free' ? creditCard() : ''}
      ${dates.length ? `<details class="daily"><summary>${L('Cash in and out, day by day', '逐日看现金进出')}</summary><p class="soft">${L('"Paid" is money you used to buy something. It is not a loss. The real result is written below it: green won, red lost.', '「付出」是买东西用掉的钱，不是亏钱。真正赚亏写在下面，绿色赚，红色亏。')}</p>${dates.map(d => { const l = list.filter(b => b.d === d), z = daysOf(l); return `<h3 class="dayhead"><span>${L('Day ' + d, '第 ' + d + ' 天')}</span>${z.length ? `<small class="num">${z[0]}${z.length > 1 ? L(' to ', ' 至 ') + z[z.length - 1] : ''}</small>` : ''}</h3>${dayList(l)}`; }).join('')}</details>` : ''}`;
  };
  let bankPart = 'ring';
  const bankSheet = () => site(`<div class="ktabs banktabs" role="group">${[['ring', L('Profit and loss', '盈亏')], ['paper', L('Weekly statement', '每周账单')]].map(([k, n]) => `<button type="button" data-act="bank-part" data-v="${k}" aria-pressed="${bankPart === k}">${n}</button>`).join('')}</div>` + (bankPart === 'ring' ? `<div class="mysrc">${srcBox(s)}</div>` : paperPage(paper, 'paper')), L('my-bank / statement', '我的银行 / 账单'));
  const site = (...a) => sitePage(...a);
  const sitePage = (inner, url = L('nest-finder / homes', '找房网 / 待售房屋')) => { const k = view === 'pc' && !onPhone && Object.keys(WEB).find(x => url.startsWith(WEB[x][0]) || url.startsWith(WEB[x][1])); return k ? `<div class="web">${chrome(k, L(url.split(' / ')[1] || '', ''))}<div class="site">${inner}</div></div>` : `<div class="site"><div class="url"><i></i><i></i><i></i><span>${url}</span><button type="button" data-act="close-sheet">${L('Close', '关闭')}</button></div>${inner}</div>`; };
  // What each home gives you, best thing first
  const PERKS = {
    walkup: () => [[L('Your own home', '自己的房子'), L('no landlord ever again', '以后不用再交房租给房东')], [L('Kitchen and bath', '厨房和浴缸'), L('good food trains Fitness, a bath trains Calm', '吃好一点练体能，泡澡练定力')]],
    sea: () => [[L('A deck over the water', '阳台面对大海'), L('two sunbeds, trains Calm', '两张躺椅，练定力')], [L('Sofa and big TV', '沙发和大电视'), L('trains Calm too', '一样练得到定力')], [L('Next door to the bank', '旁边就是银行'), L(`${sec(Town.trip('sea', 'bank'))} to work on foot`, `走 ${sec(Town.trip('sea', 'bank'))}就到公司`)], [L('Kitchen and bath', '厨房和浴缸'), L('with room to dance', '还大到可以跳舞')]],
    peak: () => [[L('Private pool', '私人泳池'), L('trains Fitness, you get hungry slower', '练体能，没那么快饿')], [L('Grand piano', '三角钢琴'), L('trains Charm, the bank pays you more', '练气质，银行分红多一点')], [L('Bar and big TV', '酒吧和大电视'), L('trains Calm, harder to be demoted', '练定力，在银行没那么容易降级')], [L('The top of the city', '全城最高'), L('and a golden bull', '还有一只金牛')]]
  };
  const sec = n => L(n.toFixed(1) + ' seconds', n.toFixed(1) + ' 秒');
  // The one reason to buy it, in big letters
  const STAR = {
    walkup: () => [L('The cheapest way in', '最便宜的入门房'), L(`Yours from ${usd(E.homeTerms(s, 'walkup').least)} now. No more rent.`, `首付 ${usd(E.homeTerms(s, 'walkup').least)} 就有自己的房子，不用再交房租`)],
    sea: () => [L('Sea view, next door to the bank', '无敌海景，超级近银行'), L(`${sec(Town.trip('sea', 'bank'))} to work on foot, water outside your window`, `走 ${sec(Town.trip('sea', 'bank'))}就到公司，窗外就是海`)],
    peak: () => [L('Pool and grand piano', '有泳池，有钢琴'), L('Swim at home, with the whole city below you', '在家就能游泳，整个城市在你脚下')]
  };
  const star = id => { const [a, b] = E.canLet(s, id) || s.lets.includes(id) ? [L('Rent every day', '天天收租'), L(`A tenant pays you ${usd(E.letPay(s, id))} a day`, `租客每天付 ${usd(E.letPay(s, id))} 给你`)] : STAR[id](); return `<span class="star num"><b>${a}</b><span>${b}</span></span>`; };
  // How long it takes to get to the bank from every home, so you can compare at a glance
  const commute = id => { const mine = E.ownRide(s), all = ['rent', ...C.homes.map(h => h.id)].map(h => [h, Town.trip(h, 'bank', mine ? mine.faster : E.gift(s) ? 0 : -1)]), max = Math.max(...all.map(a => a[1]));
    return `<div class="commute num"><b>${L('Time to the bank', '去银行要多久')}${mine ? L(`, by ${tr(mine.name)}`, `（${tr(mine.name)}）`) : ''}</b>${all.map(([h, t]) => `<div class="${h === id ? 'on' : ''}"><span>${h === 'rent' ? L('Rented room', '租屋') : tr(C.homes.find(x => x.id === h).name)}</span><i><u style="width:${t / max * 100}%"></u></i><span>${sec(t)}${h === 'peak' && !mine && E.gift(s) ? L(' by car', '（开车）') : ''}</span></div>`).join('')}</div>`; };
  const perkOut = x => [L('Rent it out later', '之后可以出租'), L(`${usd(E.letRent(x.id))} every day, and 5% more each day until it is double`, `每天收 ${usd(E.letRent(x.id))}，每天加 5%，加到两倍为止`)];
  // The vehicle site. A purchase or a sale asks once more on the button itself.
  let sure = '', ridePick = '';
  const rideArrow = (d, act, id) => `<button type="button" class="cargo ${d < 0 ? 'prev' : 'next'}" data-act="${act}" data-id="${id}" aria-label="${d < 0 ? L('The one before', '上一个') : L('The next one', '下一个')}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d < 0 ? 'M15 4l-8 8 8 8' : 'M9 4l8 8-8 8'}" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></button>`;
  const rowSee = () => requestAnimationFrame(() => { const row = document.querySelector('#sheet .carrow'), on = row && row.querySelector('[aria-pressed="true"]'); if (on) row.scrollLeft += on.getBoundingClientRect().left - row.getBoundingClientRect().left - (row.clientWidth - on.offsetWidth) / 2; }); // keeps the chosen one in view
  /* The garage of the penthouse: a place for every vehicle there is. Tap one to drive it, tap an empty place to buy */
  const garageSheet = () => { const r = s.rides, now = E.riding(s), gift = E.gift(s) && !r.own.includes('sports'), has = v => r.own.includes(v.id) || v.id === 'sports' && gift, list = [...C.rides].sort((a, b) => (b.kind === 'car') - (a.kind === 'car') || b.price - a.price), n = C.rides.filter(has).length;
    const bay = (v, i) => { const own = has(v), on = !!now && now.id === v.id;
      return `<button type="button" class="bay${v.kind === 'car' ? ' wide' : ''}${own ? ' full' : ''}${on ? ' on' : ''}" data-act="bay" data-id="${v.id}" data-k="${!own ? 'buy' : r.own.includes(v.id) ? 'use' : 'gift'}"${own ? ` aria-pressed="${on}"` : ''}${own && r.off ? ' disabled' : ''}><i class="tube" aria-hidden="true"></i><span class="lot" aria-hidden="true">${Showroom.picture(v.id)}<em class="num">${i + 1}</em></span><span class="btag"><b>${own ? tr(v.name) : L('Empty', '空车位')}</b><small class="num">${own ? on ? L('Driving', '使用中') : L('Use this one', '开这辆') : tr(v.name) + ' ' + usd(v.price * 100)}</small></span></button>`; };
    return head(L('Garage', '车库'), L(`${n} of ${C.rides.length} places taken`, `${n} / ${C.rides.length} 个车位停了车`)) + `${r.off ? `<p class="down"><b>${L('Your vehicles are parked. Pay the bill first.', '车都停用了，先交车费才能开。')}</b></p>` : ''}<div class="garage">${list.map(bay).join('')}</div><p class="soft">${L('Tap a vehicle to drive it. An empty place takes you to the shop.', '点车子就能开它。点空车位会去买车网。')}</p>`; };
  const rideSheet = lot => { // lot: one side of the ZAP shop, two wheels or cars. Without it, the whole site on the phone or computer
    const stock = C.rides.filter(x => !lot || (x.kind === 'car') === (lot === 'car')), page = (html, path) => lot ? head(lot === 'car' ? L('Cars', '汽车') : L('Scooters and motorcycles', '滑板车和摩托车'), L('ZAP shop', 'ZAP 车行')) + html : site(html, path);
    const r = s.rides, from = homeSpot(), now = E.riding(s), kind = { scooter: L('Scooter', '滑板车'), motor: L('Motorcycle', '摩托车'), car: L('Car', '汽车') }, foot = Town.trip(from, 'bank', -1);
    // One vehicle on the stage, the others in a row underneath to choose from
    const x = stock.find(v => v.id === ridePick) || stock.find(v => r.use === v.id) || [...stock].reverse().find(v => s.cash >= v.price * 100) || stock[0]; ridePick = x.id;
    const own = r.own.includes(x.id), using = own && !r.off && r.use === x.id, price = x.price * 100, ask = sure === x.id, poor = s.cash < price, n = own ? E.rideBack(s, x.id) : 0, back = usd(Math.abs(n)), lent = r.loans[x.id], t = E.rideTerms(s, x.id), askLoan = sure === x.id + '+', fast = v => +v.faster.toFixed(1);
    const state = v => !r.own.includes(v.id) ? '' : r.off ? L('Parked', '停放中') : r.use === v.id ? L('Riding', '使用中') : L('Yours', '你的'), step = d => stock[(stock.indexOf(x) + d + stock.length) % stock.length].id;
    const thumb = v => `<button type="button" class="carpick" data-act="ride-pick" data-id="${v.id}" aria-pressed="${v === x}">${Showroom.picture(v.id)}<b>${tr(v.name)}</b><small class="num${state(v) ? ' ours' : ''}">${state(v) || usd(v.price * 100)}</small></button>`;
    const loanBox = lent ? `<div class="carloan num"><span>${L(`Loan left ${usd(lent.left)}. Interest ${weekRate(lent.rate)} every 7 days.`, `车贷还欠 ${usd(lent.left)}，每 7 天利息 ${weekRate(lent.rate)}。`)}</span><button type="button" class="btn line2" data-act="ride-clear" data-id="${x.id}" ${s.cash < lent.left ? 'disabled' : ''}>${L('Pay it all off', '一次付清')}</button></div>`
      : !own && price >= E.T.rideLoanFrom ? `<div class="carloan num">${t.can ? `<button type="button" class="btn${askLoan ? ' go' : ' line2'}" data-act="ride-loan" data-id="${x.id}" ${s.cash < t.down || r.off || !E.playing(s) ? 'disabled' : ''}>${askLoan ? L(`Yes, pay ${usd(t.down)} and borrow`, `确定付 ${usd(t.down)}，其余贷款`) : L(`Borrow, ${usd(t.down)} now`, `贷款买，先付 ${usd(t.down)}`)}</button>` : ''}<span>${t.can ? L(`On credit: then ${usd(t.first)} the first time and a bit less each time, ${E.T.rideParts} payments, one every 7 days. Interest ${weekRate(t.loan.rate)} every 7 days. Maintenance is extra.`, `贷款买：之后每 7 天缴一次，第一次 ${usd(t.first)}，之后越还越少，共缴 ${E.T.rideParts} 次。每 7 天利息 ${weekRate(t.loan.rate)}，保养费另计。`) : L(`On credit: your total worth must be ${usd(price)} or more.`, `贷款买：总身家要有 ${usd(price)}。`)}</span></div>` : '';
    const full = !own && E.rideFull(s), mine = full && tr(E.rideOf(r.use || r.own[0]).name);
    const show = `<div class="carlot"><div class="carstage">${Showroom.picture(x.id)}<em>${state(x) || kind[x.kind]}</em>${rideArrow(-1, 'ride-pick', step(-1))}${rideArrow(1, 'ride-pick', step(1))}</div>
      <div class="carrow" role="group" aria-label="${L('All vehicles', '所有车輛')}">${stock.map(thumb).join('')}</div>
      <div class="carinfo"><div class="carname"><h2>${tr(x.name)}</h2><b class="num">${usd(price)}</b></div><p class="soft">${tr(x.text)}</p>
        <div class="carfacts num"><span>${L('Speed', '速度')}<b>×${fast(x)}</b><i><u style="width:${x.faster * 10}%"></u></i></span><span>${L('To the bank', '去银行')}<b>${sec(Town.trip(from, 'bank', x.faster))}</b><small>${L(`on foot ${sec(foot)}`, `走路 ${sec(foot)}`)}</small></span><span>${L('Every 7 days', '每 7 天保养')}<b>${usd(E.rideCost(s, x.id))}</b><small>${L(`at your worth ×${E.rideTimes(s)}`, `你的身家 ×${E.rideTimes(s)}`)}</small></span></div>
        <div class="carbtns">${own ? (r.off ? '' : `<button type="button" class="btn${using ? ' line2' : ''}" data-act="ride-use" data-id="${using ? '' : x.id}">${using ? L('Leave it at home', '停放') : L('Use this one', '用这辆')}</button>`) + `<button type="button" class="btn line2" data-act="ride-sell" data-id="${x.id}" ${s.cash + n < 0 ? 'disabled' : ''}>${n < 0 ? ask ? L(`Yes, pay ${back} and sell`, `确定补 ${back} 卖掉`) : L(`Sell: you pay ${back}`, `卖了：要补 ${back}`) : ask ? L(`Yes, sell: +${back}`, `确定卖掉：+${back}`) : L(`Sell: +${back}`, `卖了：+${back}`)}</button>`
          : full ? `<button type="button" class="btn" data-act="ride-old">${L(`Sell your ${mine} first`, `去卖${mine}`)}</button>` : `<button type="button" class="btn${ask ? ' go' : ''}" data-act="ride-buy" data-id="${x.id}" ${poor || r.off || !E.playing(s) ? 'disabled' : ''}>${poor ? L(`${usd(price - s.cash)} short`, `还差 ${usd(price - s.cash)}`) : ask ? L(`Yes, pay ${usd(price)}`, `确定付 ${usd(price)}`) : L('Buy', '买')}</button>`}</div>${full ? `<p class="nogar">${L(`Without a garage you can keep one vehicle. Sell your ${mine} to get another. The Peak penthouse has a garage for all of them.`, `你没有车库，只能停一辆。想换车，要先卖掉${mine}。买下山顶豪宅就有车库，几辆都行。`)}</p>` : loanBox}</div></div>`;
    rowSee();
    return page(`${lot ? '' : `<h2>${L('Get there faster', '去哪里都快一点')}</h2>`}<p class="soft num">${L(`You have ${usd(s.cash)}. Right now: ${now ? tr(now.name) : 'on foot'}.`, `你有 ${usd(s.cash)}。现在：${now ? tr(now.name) : '走路'}。`)}</p>
      ${r.off ? `<div class="parked"><b>${L('Your vehicles are parked', '车子停放中')}</b><p>${L('There was not enough cash for the bill.', '之前现金不够付车贷。')}${E.rideOwe(s) ? L(` Pay within ${r.in} days, or the bank takes the vehicle you still owe money on.`, `${r.in} 天内不付，银行就会收走你还没还完的那辆。`) : ''}</p><button type="button" class="btn" data-act="ride-fix" ${s.cash < E.rideDue(s) ? 'disabled' : ''}>${L('Pay ', '付 ')}${usd(E.rideDue(s))}</button></div>` : ''}
      ${show}
      ${r.own.length || E.gift(s) ? `<div class="terms num" style="--n:2"><span>${E.rideOwe(s) ? L('Maintenance and loans', '保养费加车贷') : L('Maintenance, all vehicles', '所有车的保养费')}<b>${usd(E.rideDue(s))}</b></span><span>${L('Next bill', '下次付')}<b>${days(r.in)}</b></span></div>` : ''}
      ${E.gift(s) && lot !== 'two' ? `<div class="parked carhigh"><b>${L('The red sports car of your penthouse', '豪宅送的红色跑车')}</b><p class="num">${L(`The car was a gift. The garage is not: ${usd(E.rideCost(s, 'sports'))} every 7 days, even when you use another one. Hand it back and you never pay for it again.`, `车是送的，保养就不送：每 7 天 ${usd(E.rideCost(s, 'sports'))}，就算你开另一辆也要付。退掉它以后就不用付。`)}</p><button type="button" class="btn line2" data-act="ride-gift">${sure === 'gift' ? L('Yes, hand it back for good', '确定退掉，拿不回来') : L('Hand it back', '退掉车子')}</button></div>` : ''}
      <p class="soft num">${L(`The richer you are, the more the garage asks. You pay ×${E.rideTimes(s)} now.`, `越有钱，保养费越贵。你现在是 ×${E.rideTimes(s)}。`)} ${(n => n ? L(`From ${usd(n[0])} it is ×${n[1]}.`, `身家到 ${usd(n[0])} 就 ×${n[1]}。`) : '')(E.T.rideRich.find(v => v[1] > E.rideTimes(s)))}</p>
      <p class="soft">${L('A vehicle only makes you faster on the map. It does not count in your total worth, and sells for half. A vehicle loan is taken off your worth.', '车只会让你在街上走得快一点。它不算进总身家，卖掉只拿回半价。车贷会从总身家扣。')}</p>`, L('motor-town / cars', '买车网 / 全部'));
  };
  /* ---------- clothes ---------- */
  const LEGS = { tee: ['#3d5a80', '#4a6c98'], shirt: ['#3b3f4c', '#4a4f5e'], hawaii: ['#b9a274', '#cdb88a'], leather: ['#1d1f27', '#2b2e3a'], gold: ['#b98524', '#d9a636'] };
  // The colours of an outfit. hueOf(id) = the number of the colour that piece has.
  const wearVars = (on, hueOf) => {
    const tint = Iso(0, 0, 1).shade, col = id => id && E.wearOf(id).hue !== undefined ? C.hues[hueOf(id)] : '', v = {}, top = on.top === 'gold' ? '#f0b93a' : col(on.top), legs = on.top === 'suit' ? [tint(top, .8), tint(top, .92)] : LEGS[on.top];
    if (top && top !== C.hues[0]) Object.assign(v, { '--wa': top, '--wb': tint(top, .89), '--wc': tint(top, .84), '--wd': tint(top, 1.06) }); // yellow is the colour of the drawing itself
    if (legs) Object.assign(v, { '--wk': legs[0], '--wl': legs[1] });
    if (col(on.hat)) v['--wh'] = col(on.hat); if (col(on.shoe)) v['--ws'] = col(on.shoe); if (on.shoe && SOLEMARK[on.sole]) v['--wm'] = SOLEMARK[on.sole]; if (col(on.ext)) v['--wt'] = col(on.ext);
    return v;
  };
  function getDressed() {
    const b = document.body, v = wearVars(s.wear.on, id => E.wearHue(s, id));
    for (const k of ['top', 'hat', 'ext', 'shoe']) b.dataset[k] = s.wear.on[k]; Scene.feet = E.feet(s); b.style.setProperty('--wm', s.wear.on.shoe && SOLEMARK[s.wear.on.sole] || 'transparent'); b.style.setProperty('--feet', Math.min(1.8, Scene.feet));
    for (const k of ['a', 'b', 'c', 'd', 'k', 'l', 'h', 't', 's']) if (v['--w' + k]) b.style.setProperty('--w' + k, v['--w' + k]); else b.style.removeProperty('--w' + k);
  }
  let fitAt = 'top', fitOn = null, fitHue = {}; // the open rail, what you are trying on, and the colours you are looking at
  const fitHueOf = id => fitHue[id] === undefined ? E.wearHue(s, id) : fitHue[id];
  const model = (on, box = '-46 78 92 140', hueOf = fitHueOf) => `<svg viewBox="${box}" class="model" style="--wa:initial;--wb:initial;--wc:initial;--wd:initial;--wk:initial;--wl:initial;--wh:initial;--wt:initial;--ws:initial;--wm:initial;${Object.entries(wearVars(on, hueOf)).map(([k, v]) => `${k}:${v}`).join(';')}" aria-hidden="true">${dressed(Object.values(on))}</svg>`;
  const HUES = () => [L('Yellow', '黄色'), L('Red', '红色'), L('Blue', '蓝色'), L('Green', '绿色'), L('Purple', '紫色'), L('White', '白色'), L('Black', '黑色'), L('Pink', '粉红色')];
  /* Everything you try on stays on, across all the shelves. The bill at the end lists it: cross out what you do not want, pay the rest at once. */
  let fitTry = {}, crossOff = []; // slot: id, and the lines crossed out on the bill
  const fitNew = () => Object.values(fitTry).filter(id => !E.hasWear(s, id)), fitPaid = () => fitNew().filter(id => !crossOff.includes(id)), fitSum = l => l.reduce((n, id) => n + E.wearOf(id).price * 100, 0);
  const fitWorn = cut => ({ ...s.wear.on, ...Object.fromEntries(Object.entries(fitTry).filter(([, id]) => !cut || !crossOff.includes(id))) });
  const fitThumb = id => { const x = E.wearOf(id), c = x.hue === undefined ? '' : C.hues[fitHueOf(id)]; return x.slot === 'talk' ? talkCard(id) : x.slot === 'bub' ? bubCard(id) : x.slot === 'page' ? `<span class="pgcard" style='background-image: url("${Scenes.url(id)}")'></span>` : ['bg', 'edge', 'frame'].includes(x.slot) ? `<span class="pfcard is-${s.me && s.me.look === 'f' ? 'f' : 'm'}">${portrait({ ...bareOn, [x.slot]: id }, fitHueOf, 0)}</span>` : Rail.picture(id, c); };
  const talkPic = id => { const x = id && E.wearOf(id); return x && x.pic ? `icons/talk-${x.pic}.svg` : ''; }, bubOf = id => { const x = id && E.wearOf(id); return x && x.slot === 'bub' ? ' b-' + x.id.slice(1) : ''; };
  const talkCard = id => `<span class="pgcard tkcard" style='background-image: url("${talkPic(id)}")'></span>`, bubCard = id => `<span class="bbcard chatmsgs"><p class="${bubOf(id)}"><span>${L('Hello', '你好')}</span></p><p class="mine${bubOf(id)}"><span>${L('Hi', 'Hi')}</span></p></span>`;
  const bareOn = { top: 'hoodie', hat: '', ext: '', shoe: '', sole: '', bg: '', edge: '', frame: '', page: '' };
  function fitBill() {
    const all = fitNew(), pay = fitPaid(), sum = fitSum(pay), on = fitWorn(true), left = s.cash - sum, shut = E.canWear(s), f = s.me && s.me.look === 'f' ? 'f' : 'm';
    return `<div class="fitbill"><div class="billlook is-${f}"${on.page ? ` style='background-image: url("${Scenes.url(on.page)}")'` : ''}><div class="billbody">${model(on)}</div><div class="billpf">${portrait(on, fitHueOf, myPlace())}</div></div>
      <div class="billpaper num"><h2>${L('FIT CHECK', '买衣网')}</h2><p class="soft">${L(`Day ${s.day}. Tap a line to cross it out`, `第 ${s.day} 天．不要哪件就点掉它`)}</p>
      ${all.map(id => { const x = E.wearOf(id), cut = crossOff.includes(id); return `<button type="button" class="billrow${cut ? ' cut' : ''}" data-act="bill-cut" data-id="${id}" aria-pressed="${!cut}"><i aria-hidden="true">${fitThumb(id)}</i><span>${tr(x.name)}</span><b>${usd(x.price * 100)}</b><em aria-hidden="true">${cut ? '+' : '×'}</em></button>`; }).join('')}
      <div class="billsum"><span>${L(`${pay.length} ${pay.length === 1 ? 'item' : 'items'}`, `${pay.length} 件`)}</span><b>${usd(sum)}</b></div><p class="soft billleft">${left < 0 ? `<b class="down">${L(`${usd(-left)} short. Cross something out.`, `还差 ${usd(-left)}，点掉几件吧。`)}</b>` : L(`Cash left ${usd(left)}`, `付完还有现金 ${usd(left)}`)}</p>
      ${left >= 0 && left < E.rentNow(s) && sum ? `<p class="soft billleft"><b class="down">${L(`${bill()} is ${usd(E.rentNow(s))}, ${days(E.dueIn(s))}.`, `${days(E.dueIn(s))}要缴${bill()} ${usd(E.rentNow(s))}。`)}</b></p>` : ''}</div>
      <div class="billpay"><button class="btn" data-act="bill-pay" ${shut || !pay.length || left < 0 ? 'disabled' : ''}>${shut ? L('After the debt is paid', '还清债务才能买') : L(`Pay ${usd(sum)}`, `付 ${usd(sum)}`)}</button><button class="btn line2" data-act="close-pop">${L('Keep looking', '回去再挑')}</button></div></div>`;
  }
  // Shoes: first the style, then what they are made of. The material is yours for every pair
  const SOLEMARK = { rubber: '#5d6475', hide: '#c07a45', foam: '#6cc3ee', carbon: '#0d0e12', glim: '#39e6b0' };
  function soleBox(on) {
    const now = on.sole, card = w => { const k = w ? w.id : '', own = !w || E.hasWear(s, k), sel = now === k; return `<button type="button" class="solecard" data-act="sole-pick" data-id="${k}" aria-pressed="${sel}">${Rail.picture(k || 'cloth')}<span><b>${w ? tr(w.name) : L('Cloth', '布料')}</b><em>${w ? L(`+${Math.round((w.walk - 1) * 100)}%`, `走快 ${Math.round((w.walk - 1) * 100)}%`) : L('Normal', '正常速度')}</em><small class="num${own ? ' ours' : ''}">${own ? sel ? L('Using it', '使用中') : w ? L('Yours', '你的') : L('Free', '免费') : (sel ? '✓ ' : '') + usd(w.price * 100)}</small></span></button>`; };
    return `<div class="solebox"><h3>${L('Material', '材质')}</h3><div class="solerow">${[null, ...C.wear.filter(w => w.slot === 'sole')].map(card).join('')}</div><p class="soft">${L('Buy a material once and it fits all your shoes. It makes you faster indoors; on the street you still need a car.', '材质买一次，每双鞋都能用。室内会走快一点，在街上想快就要买车。')}</p></div>`;
  }
  const wearSheet = () => {
    const on = fitWorn(), basket = fitNew(), prize = fitAt === 'frame' ? C.wear.find(w => w.place && w.place === myPlace()) : null, id = fitOn || fitTry[fitAt] || (prize ? prize.id : s.wear.on[fitAt]), x = id && E.wearOf(id), own = x && E.hasWear(s, x.id), worn = x && s.wear.on[x.slot] === x.id, price = x ? x.price * 100 : 0;
    const rails = [['top', L('Tops', '衣服')], ['hat', L('Hats', '帽子')], ['ext', L('Extras', '配件')], ['shoe', L('Shoes', '鞋子')], ['bg', L(`Backdrop`, `背景`)], ['edge', L(`Border`, `边线`)], ['frame', L(`Frame`, `相框`)], ['page', L(`Page`, `个人页`)], ['talk', L('Chat background', '聊天背景')], ['bub', L('Chat bubble', '对话框')]], pic = ['bg', 'edge', 'frame'].includes(fitAt), wide = fitAt === 'page', chatty = ['talk', 'bub'].includes(fitAt), scene = wide && on.page ? ` style='background: url("${Scenes.url(on.page)}") center / cover'` : '', rank = w => prize && w.id === prize.id ? 0 : w.place ? 4 : s.wear.on[w.slot] === w.id ? 1 : E.hasWear(s, w.id) ? 2 : 3, stock = C.wear.filter(w => w.slot === fitAt).sort((a, b) => rank(a) - rank(b)), at = stock.findIndex(w => w.id === id);
    const state = w => w.place ? myPlace() === w.place ? L(`Yours now`, `现在是你的`) : L(`Not for sale`, `买不到`) : !E.hasWear(s, w.id) ? '' : s.wear.on[w.slot] === w.id ? chatty ? L('Using it', '使用中') : L('Wearing', '穿着中') : L('Yours', '你的'), paint = w => w.hue === undefined ? '' : C.hues[fitHueOf(w.id)];
    const card = w => `<button type="button" class="carpick fitcard" data-act="wear-pick" data-id="${w.id}" aria-pressed="${id === w.id}">${chatty ? fitThumb(w.id) : wide ? `<span class="pgcard" style='background-image: url("${Scenes.url(w.id)}")'></span>` : pic ? `<span class="pfcard is-${s.me && s.me.look === 'f' ? 'f' : 'm'}">${portrait({ ...on, bg: w.slot === 'bg' ? w.id : on.bg, edge: w.slot === 'edge' ? w.id : w.slot === 'bg' ? '' : on.edge, frame: w.slot === 'frame' && !w.place ? w.id : '' }, fitHueOf, w.place || 0)}</span>` : Rail.picture(w.id, paint(w))}<b>${tr(w.name)}</b><small class="num${w.place && myPlace() !== w.place ? ' no' : state(w) ? ' ours' : ''}">${state(w) || (fitTry[w.slot] === w.id ? '✓ ' : '') + usd(w.price * 100)}</small></button>`;
    const button = !x || x.place ? '' : own ? worn && x.id === 'hoodie' ? '' : `<button type="button" class="btn${worn ? ' line2' : ''}" data-act="wear-on" data-id="${x.id}">${chatty ? worn ? L('Stop using it', '不用') : L('Use it', '用这个') : worn ? L('Take it off', '脱下') : L('Put it on', '穿上')}</button>`
      : fitTry[x.slot] === x.id ? `<button type="button" class="btn line2" data-act="wear-off" data-k="${x.slot}">${L('Take it off', '脱下它')}</button>` : '';
    const go = d => stock[at < 0 ? d < 0 ? stock.length - 1 : 0 : (at + d + stock.length) % stock.length].id; rowSee();
    return sitePage(`<div class="carlot fit"><div class="carstage fitroom${chatty ? ` tkroom${on.talk ? ' tk-' + E.wearOf(on.talk).pic : ''}` : ''}${pic ? ` pfroom is-${s.me && s.me.look === 'f' ? 'f' : 'm'}` : ''}${wide ? ` pgroom is-${s.me && s.me.look === 'f' ? 'f' : 'm'}${scene ? '' : ' none'}` : ''}"${chatty && on.talk ? ` style='background-image: url("${talkPic(on.talk)}")'` : scene}>${chatty ? `<div class="chatmsgs tkmock"><p class="${bubOf(on.bub)}"><span>${L('Is your fund open today?', '你的基金今天开不开市？')}</span><small class="num">21:04</small></p><p class="mine${bubOf(on.bub)}"><span>${L('Later. I am going for the next rank', '晚点开，我在升银行职级')}</span><small class="num">21:05</small></p></div>` : wide ? `<div class="pgmock"><b>${esc(s.me ? s.me.name : L(`You`, `你`))}</b><div>${portrait(on, fitHueOf, myPlace())}<svg viewBox="0 0 150 74" aria-hidden="true"><path d="M4 60L24 52 40 57 60 38 78 44 98 24 118 30 146 8V70H4z" fill="#62e39f" opacity=".22"/><path d="M4 60L24 52 40 57 60 38 78 44 98 24 118 30 146 8" fill="none" stroke="#62e39f" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/></svg></div></div>` : pic ? portrait(on, fitHueOf, x && x.place || 0) : Rail.back + model(on)}${x ? `<em>${state(x) || L('Trying it on', '试穿中')}</em>` : ''}${rideArrow(-1, 'wear-pick', go(-1))}${rideArrow(1, 'wear-pick', go(1))}</div>
      <div class="fitshop"><div class="seg fitseg" role="group" aria-label="${L('Kind', '种類')}">${rails.map(([k, w]) => `<button type="button" data-act="wear-tab" data-k="${k}" aria-pressed="${fitAt === k}">${w}</button>`).join('')}</div><div class="carrow">${stock.map(card).join('')}</div></div>
      <div class="carinfo fitinfo">${x ? `<div class="carname"><h2>${tr(x.name)}</h2><b class="num">${own || x.place ? '' : usd(price)}</b></div><p class="soft">${tr(x.text)}${x.slot === 'talk' ? L(' Only you see this background.', '这个背景只有你自己看得到。') : x.slot === 'bub' ? L(' Friends you talk to see this bubble too.', '跟你聊天的朋友也会看到这个对话框。') : ''}</p>${x.place ? `<p class="soft">${L(`Nobody can buy this one. Get to this place on the rich list, and it goes around your picture by itself. Lose the place, and it goes to the next player.`, `这个买不到。登上富豪榜这个名次，它就会自动围住你的照片；掉下来，就会换到下一位玩家那里。`)}</p>` : ''}${x.hue === undefined ? '' : `<div class="hues" role="group" aria-label="${L('Colour', '颜色')}">${C.hues.map((c, i) => `<button type="button" data-act="wear-hue" data-id="${x.id}" data-n="${i}" style="--c:${c}" aria-label="${HUES()[i]}" title="${HUES()[i]}" aria-pressed="${fitHueOf(x.id) === i}"></button>`).join('')}</div>`}${x.slot === 'shoe' ? soleBox(on) : ''}${button}` : `<div class="carname"><h2>${L('Try something on', '试试看')}</h2></div><p class="soft">${L('Tap anything. Trying is free.', '按哪件就试哪件。试穿不用钱。')}</p>`}
        <p class="soft num fitnote">${L(`You have ${usd(s.cash)}. Clothes only change how you look, shoes also make you walk faster indoors. Nothing can be sold back. Colours are free.`, `你有 ${usd(s.cash)}。衣服只改变外表，鞋子会让你在室内走快一点。买了不能卖回，换色免费。`)}</p></div>${basket.length ? `<div class="fitbar num"><span><b>${L(`Trying ${basket.length} new ${basket.length === 1 ? 'thing' : 'things'}`, `试穿 ${basket.length} 件`)}</b><small>${usd(fitSum(basket))}</small></span><button type="button" class="btn" data-act="open-bill">${L('See the bill', '看帐单结帐')}</button></div>` : ''}</div>`, L('fit-check / clothes', '买衣服网 / 新装'));
  };
  /* The wardrobe at home: your clothes on their rails, what you do not have yet behind a lock. Tap your own to wear it, tap a locked one to try it on and buy it here */
  const closetSheet = () => { const on = fitWorn(), basket = fitNew(), RAILS = [['top', L('Tops', '上衣')], ['hat', L('Hats', '帽子')], ['ext', L('Extras', '配饰')], ['shoe', L('Shoes', '鞋子')]], all = C.wear.filter(x => RAILS.some(q => q[0] === x.slot)), mine = all.filter(x => E.hasWear(s, x.id)).length;
    const piece = x => { const own = E.hasWear(s, x.id), worn = s.wear.on[x.slot] === x.id && !fitTry[x.slot], trying = fitTry[x.slot] === x.id;
      return `<button type="button" class="hang${own ? '' : ' shutup'}${worn ? ' worn' : ''}${trying ? ' trying' : ''}" data-act="closet-tap" data-id="${x.id}" aria-pressed="${worn || trying}"><span>${Rail.picture(x.id, x.hue === undefined ? '' : C.hues[fitHueOf(x.id)])}${own ? '' : '<i><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 7V5a4 4 0 0 1 8 0v2" fill="none" stroke="currentColor" stroke-width="2"/><rect x="2.500" y="7" width="11" height="8" rx="1.500" fill="currentColor"/></svg></i>'}</span><b>${tr(x.name)}</b><small class="num">${worn ? L('Wearing', '穿着') : trying ? L('Trying on', '试穿中') : own ? L('Wear it', '穿这件') : usd(x.price * 100)}</small></button>`; };
    const rail = ([k, name]) => { const l = all.filter(x => x.slot === k), rank = x => s.wear.on[k] === x.id ? 0 : E.hasWear(s, x.id) ? 1 : 2; return `<section class="crail"><h3>${name} <small class="soft num">${l.filter(x => E.hasWear(s, x.id)).length} / ${l.length}</small></h3><div class="hangs">${l.sort((a, b) => rank(a) - rank(b) || a.price - b.price).map(piece).join('')}</div>${k === 'shoe' && on.shoe ? soleBox(on) : ''}</section>`; };
    return head(L('Wardrobe', '衣帽间'), L(`${mine} of ${all.length} are yours`, `${mine} / ${all.length} 件是你的`)) + `<div class="closet"><div class="mirror is-${s.me && s.me.look === 'f' ? 'f' : 'm'}">${model(on)}</div><div class="crails">${RAILS.map(rail).join('')}</div></div><p class="soft">${L('Tap something in colour to put it on. Locked things are not yours yet: tap one to try it on, and buy it here.', '点彩色的就能换上。锁住的还没买，点了可以试穿，喜欢就在这里买。')}</p><button type="button" class="btn line2 wide" data-act="browse-wear">${L('Picture frames, page and chat', '相框、个人页和对话框')}</button>${basket.length ? `<div class="fitbar num"><span><b>${L(`Trying ${basket.length} new ${basket.length === 1 ? 'thing' : 'things'}`, `试穿中 ${basket.length} 件`)}</b><small>${usd(fitSum(basket))}</small></span><button type="button" class="btn" data-act="open-bill">${L('See the bill', '看帐单结帐')}</button></div>` : ''}`; };
  const wearDone = (r, msg) => { sure = ''; if (r.ok) { fitOn = null; getDressed(); sendLook(); } after(r, msg); };
  const rideDone = (r, msg) => { sure = ''; if (r.ok) drawRoom(); after(r, msg); };
  let keepOld = false; // rent out the old home instead of trading it in
  let part1 = 'least'; // how much of the price to pay now: least, half or cost
  const weekRate = r => (r * 100).toFixed(2) + '%';
  const agentSheet = () => {
    const value = E.homeValue(s), worse = x => x.price * 100 < value;
    const tag = x => s.home === x.id ? L('Yours', '你家') : s.lets.includes(x.id) ? L('Rented out', '出租中') : worse(x) ? L('Buy to rent out', '可以买来出租') : L('For sale', '放售中');
    const shop = view === 'shop' && shopAt === 'agent', site = (html, dir) => sitePage(html, !shop ? dir : dealing ? L('agent / deals', '中介 / 买卖') : L('HOM Homes / model flat', 'HOM 地产 / 样板房'));
    const ask = dealing ? '' : `<button type="button" class="btn" style="width:100%;margin-top:12px" data-act="see-agent">${s.lets.length ? L('See the agent to buy or sell', '找中介买房或卖房') : L('See the agent to buy', '找中介买房')}</button>`;
    if (!viewing) return site(`${shop && s.phase === 'free' ? brandBar('HOM') : ''}<h2>${L('Find your nest', '找个窝')}</h2><p class="soft num">${dealing ? L('No agent fee. Pay a part now, the rest every day. You have ', '免佣金。先付首付，之后每天还。你有 ') : L('Just looking here. Only the agent at HOM Homes can buy or sell for you. You have ', '这里只能看房。买卖要去 HOM 地产找中介。你有 ')}${usd(s.cash)}${L('.', '。')}</p><div class="homes">` + C.homes.map(x => `
      <button type="button" class="listing" data-act="home-view" data-id="${x.id}"><span class="pic">${Room.picture(lookOf(x.id))}<em>${tag(x)}</em></span>${star(x.id)}<span class="info"><b>${tr(x.name)}</b><b class="num">${usd(x.price * 100)}</b><small class="soft num">${E.canLet(s, x.id) ? L(`Rent +${usd(E.letPay(s, x.id))} a day`, `每天收租 +${usd(E.letPay(s, x.id))}`) : x.price * 100 <= value ? '&nbsp;' : L(`From ${usd(E.homeTerms(s, x.id).least)} now`, `首付 ${usd(E.homeTerms(s, x.id).least)} 起`)}</small></span><span class="tags">${PERKS[x.id]().slice(0, 3).map(k => `<i>${k[0]}</i>`).join('')}</span></button>`).join('') + '</div>' + (s.mort ? `<h2 style="margin-top:18px">${L('Pay back your home loan', '还房贷')}</h2>` + loanCard() : '') + ask);
    const x = C.homes.find(k => k.id === viewing), top = `<button type="button" class="back" data-act="home-view" data-id="">${L('← All homes', '← 所有房子')}</button><div class="pic big">${Room.picture(lookOf(x.id))}</div>
      <div class="info"><h2>${tr(x.name)}</h2><b class="num">${usd(x.price * 100)}</b></div>${star(x.id)}<p>${tr(x.text)}</p>${commute(x.id)}<ul class="perks num">${[...PERKS[x.id](), ...(x.id === 'peak' ? [] : [perkOut(x)]), ...([[L(`Electricity ${usd(E.powerBill(s, x.id))}, management fee ${usd(E.homeFee(s, x.id))}`, `电费 ${usd(E.powerBill(s, x.id))}，管理费 ${usd(E.homeFee(s, x.id))}`), L(`Every ${E.T.powerEvery} days if you live here. If you rent it out, the tenant pays both.`, `自己住就每 ${E.T.powerEvery} 天付一次。出租的话，两样都由租客付。`)]])].map(k => `<li><b>${k[0]}</b><span>${k[1]}</span></li>`).join('')}</ul>`;
    if (s.home === x.id) return site(top + (s.mort ? loanCard() : `<p>${L('You live here. It is all yours.', '你现在住在这间。贷款已经还清。')}</p>${x.id === 'peak' ? '' : `<p class="num">${L(`Buy a bigger home and you can keep this one. Tenants pay ${usd(E.letRent(x.id))} every day.`, `买一间大一点的，这间可以留着出租。租客每天付 ${usd(E.letRent(x.id))}。`)}</p>`}` + (x.id === 'walkup' ? '' : `<p>${L('Want to live somewhere smaller? Open a home you rent out and press Move in. You can sell this one then.', '想搬去小一点的房子？选一间你正在出租的，按“搬进来”，就可以卖掉这间。')}</p>`)));
    if (s.lets.includes(x.id)) return site(top + `<div class="terms num"><span>${L('Rent every day', '每天收租')}<b class="up">+${usd(E.letPay(s, x.id))}</b></span><span>${L('Tomorrow', '明天')}<b>${L('comes by itself', '自动入账')}</b></span></div>` + (ask || `<button type="button" class="btn line2" style="width:100%" data-act="sell-let" data-id="${x.id}">${L('Sell this home', '卖掉这间')}<small class="num">+${usd(x.price * 100)}</small></button><p style="margin:14px 0 6px"><b>${L('Live here yourself', '搬进来自己住')}</b></p>${E.canStay(s) ? `<button type="button" class="btn line2" style="width:100%" data-act="ask-move" data-id="${x.id}" data-k="1">${L(`Move in, rent out the ${homeName(s.home)}`, `搬进来，${homeName(s.home)}出租`)}<small class="num">+${usd(E.letPay(s, s.home))}${L(' a day', ' / 天')}</small></button>` : ''}<button type="button" class="btn line2" style="width:100%" data-act="ask-move" data-id="${x.id}">${L(`Move in, sell the ${homeName(s.home)}`, `搬进来，卖掉${homeName(s.home)}`)}<small class="num">+${usd(value - (s.mort ? s.mort.loan : 0))}</small></button>`));
    if (E.canLet(s, x.id)) { const price = x.price * 100, gap = price - s.cash; return site(top + `<p style="margin-bottom:6px"><b>${L('Buy it to rent it out', '买来出租')}</b></p><p>${L('You keep living in your own home. A tenant moves in here and pays you every day.', '你继续住现在那间。这间马上有租客，每天付租金给你。')}</p>
      <div class="terms num"><span>${L('Rent every day', '每天收租')}<b class="up">+${usd(E.letPay(s, x.id))}</b></span><span>${L('Paid back after', '多久回本')}<b>${L(`${Math.ceil(price / E.letPay(s, x.id))} days`, `${Math.ceil(price / E.letPay(s, x.id))} 天`)}</b></span></div>
      <p class="soft num">${gap > 0 ? L(`You need ${usd(gap + 99)} more in cash. Stocks do not count.`, `还差 ${usd(gap + 99)} 现金。股票不算。`) : L('Paid all at once, no loan. You can sell it for the same price any day.', '要一次付清，不能贷款。随时可以原价卖掉。')}</p>` + (ask || `<button type="button" class="btn" style="width:100%" data-act="buy-let" data-id="${x.id}" ${gap > 0 || s.debt ? 'disabled' : ''}>${L('Buy and rent it out', '买来出租')}<small class="num">${usd(price)}</small></button>`)); }
    const canKeep = !!s.home && !s.mort, stay = canKeep && keepOld;
    const o = E.homeTerms(s, x.id, undefined, stay), sums = { least: o.least, half: Math.round((o.least + o.cost) / 200) * 100, cost: o.cost }, pay = sums[part1], t = E.homeTerms(s, x.id, pay, stay), short = pay - s.cash, open = s.phase === 'free' && !s.debt;
    if (!dealing) { const l = E.homeTerms(s, x.id); return site(top + `<div class="terms num"><span>${L('Pay now, at least', '最低首付')}<b>${usd(l.least)}</b></span><span>${L('Every day', '每天还')}<b>${usd(l.each)}</b></span><span>${L('Interest a week', '每星期利率')}<b>${weekRate(l.rate)}</b></span></div>${ask}${l.loan ? saveTip(l.loan, l.rate, x.id, l.least) : ''}`); }
    const pickBtn = (k, w) => `<button type="button" class="btn line2" data-act="home-part" data-k="${k}" aria-pressed="${part1 === k}">${w}<small class="num">${usd(sums[k])}</small></button>`;
    const note = !open ? tr('Clear the debt first.') : short > 0 ? L(`You need ${usd(short + 99)} more in cash. Stocks do not count.`, `还差 ${usd(short + 99)} 现金。股票不算。`) : L(`You keep ${usd(-short)} in cash.`, `之后还有 ${usd(-short)} 现金。`);
    const oldBtn = (k, w, sub) => `<button type="button" class="btn line2" data-act="old-home" data-k="${k}" aria-pressed="${stay === !!k}">${w}<small class="num">${sub}</small></button>`;
    return site(top + `${canKeep ? `<p style="margin-bottom:6px"><b>${L('Your old home', '旧的那间怎么办？')}</b></p><div class="three two parts">${oldBtn('', L('Trade it in', '换入'), '-' + usd(value))}${oldBtn('1', L('Rent it out', '留着出租'), '+' + usd(E.letRent(s.home)) + L(' a day', ' / 天'))}</div>` : s.home ? `<p class="num">${L(`Your home is taken in for ${usd(value)}${s.mort ? ', and its loan is paid off' : ''}.`, `你的房子当 ${usd(value)} 换成${s.mort ? '，旧贷款会还清' : ''}。`)}</p>` : ''}
      <p style="margin-bottom:6px"><b>${L('Pay now', '现在付多少？')}</b></p><div class="three parts">${pickBtn('least', L('Least', '最低首付'))}${pickBtn('half', L('More', '多付一点'))}${pickBtn('cost', L('All of it', '一次付清'))}</div>
      <div class="terms num">${t.loan ? `<span>${L('The bank lends', '银行借你')}<b>${usd(t.loan)}</b></span><span>${L('Every day', '每天还')}<b>${usd(t.each)}</b></span><span>${L('Interest a week', '每星期利率')}<b>${weekRate(t.rate)}</b></span>` : `<span>${L('No loan', '不用借')}<b>$0</b></span><span>${L('Every day', '每天还')}<b>$0</b></span>`}</div>
      <p class="soft num">${note}${t.loan ? L(` ${x.pays} days to pay it off. Miss ${E.T.mortMiss} days in a row and the bank sells it.`, ` 缴 ${x.pays} 天就还完。连续 ${E.T.mortMiss} 天没还，银行就会收回房子。`) : ''}</p>
      <button type="button" class="btn" style="width:100%" data-act="buy-home" data-id="${x.id}" data-n="${pay}" ${open && short <= 0 ? '' : 'disabled'}>${t.loan ? L('Pay the down payment', '付首付，买这间') : L('Buy this home', '买这间')}<small class="num">${usd(pay)}</small></button>
      ${t.loan ? `<p class="soft" style="font-size:14px;margin:10px 0 0">${L('A bank job cuts the down payment. Silver Tongue cuts the interest.', '在银行上班，首付少一点。口才高，利率就低一点。')}</p>${saveTip(t.loan, t.rate, x.id, o.least)}` : ''}`);
  };
  // What locking money at the bank would take off this loan, in money a day
  function saveTip(loan, rate, id, down) {
    const now = E.creditScore(s), base = now - E.T.creditLock.reduce((n, [need, add]) => E.locked(s) >= need ? add : n, 0), cur = E.gradeOf(now);
    const save = cut => { const run = r => loanRun({ loan, rate: r, pay: E.dayPay(loan, r, id) }).all; return Math.max(0, run(rate) - run(E.mortRate(s, cut))); };
    const ups = E.T.creditLock.filter(x => x[0] > E.locked(s)).map(([need, add]) => [need, E.gradeOf(Math.min(100, base + add))]).filter(([, g], k, a) => g[2] > cur[2] && (!k || a[k - 1][1] !== g));
    return `<div class="save num"><b>${L(`Your credit rating: ${cur[1]} (${now} of 100)`, `你的信用评级：${cur[1]}（${now} / 100 分）`)}</b><div><span>${L('This loan', '这笔贷款')}</span><b>${gradeWord(cur)}</b></div>${ups.map(([need, g]) => `<div><span>${L(`Lock ${usd(need)}: ${g[1]}`, `锁够 ${usd(need)}：${g[1]}`)}</span><b>${gradeWord(g)}${save(g[2]) ? L(`, saves ${usd(save(g[2]))}`, `，省 ${usd(save(g[2]))}`) : ''}</b></div>`).join('')}</div>`;
  }
  const gradeWord = g => (g[2] === 1 ? L('no interest', '免息') : g[2] > 0 ? L(`interest -${g[2] * 100}%`, `利率减 ${g[2] * 100}%`) : g[2] < 0 ? L(`interest +${-g[2] * 100}%`, `利率加 ${-g[2] * 100}%`) : L('normal interest', '正常利率')) + (g[3] < 1 ? L(', half the first payment', '，首付减半') : g[3] > 1 ? L(`, first payment +${Math.round((g[3] - 1) * 100)}%`, `，首付加 ${Math.round((g[3] - 1) * 100)}%`) : '') + (g[1] === 'D' ? L(', no car loan', '，不能办车贷') : '');
  // Why the rating moved, in a few words
  const CREV = { surety: () => L('your cousin\'s loan', '帮表哥担保'), mule: () => L('the stranger\'s money', '陌生人过账'), oldcard: () => L('the forgotten card', '忘记了的信用卡'), income: () => L('what you said you earn', '向银行报收入'), sofa: () => L('the sofa', '分期买沙发'), probe: () => L('Compliance at the door', '合规部上门') };
  const crWhy = x => ({ event: () => L('Your choice: ', '你选的：') + (CREV[x.x] ? CREV[x.x]() : L('an event', '特别事件')), tax: () => L('Wealth tax paid', '有付富豪税'), taxbad: () => L('Caught hiding tax', '逃税被抓到'), ride: () => L('Vehicle bill paid', '准时还车贷'), ridebad: () => L('Vehicle bill not paid', '没还车贷'), loan: () => L('Home loan paid', '准时还房贷'), loanbad: () => L('Home loan missed', '没还房贷'), law: () => L('Your lawyer helped', '律师帮忙了'), lock: () => L('Money locked at the bank', '把钱锁在银行'), unlock: () => L('Locked money came back, its bonus ended', '锁住的钱到期，加分没了'), hall: () => L('Upstairs at the exchange', '交易所楼上') })[x.k]();
  const crPts = x => `<b class="${x.n < 0 ? 'down' : 'up'}">${x.n > 0 ? '+' : '-'}${Math.abs(x.n)}</b>`;
  const worse = (a, b) => 'AAA AA A B C D'.split(' ').indexOf(b) > 'AAA AA A B C D'.split(' ').indexOf(a);
  // The rating on its own card: where you are, what each grade does, what moves it
  const creditCard = () => {
    const n = E.creditScore(s), cur = E.gradeOf(n), lock = n - s.credit;
    return `<div class="credit g-${cur[1]}"><div class="split"><b>${L('Credit rating', '信用评级')}</b><b class="grade">${cur[1]}</b></div><div class="track num"><i style="width:${n}%"></i></div><p class="num">${L(`${n} of 100`, `${n} / 100 分`)}${lock ? L(` (${lock} from locked money, until it comes back)`, `（锁钱加了 ${lock} 分，到期就没有）`) : ''}</p>${s.cr.length ? `<div class="crlog num"><b>${L('Why it changed', '为什么有变')}</b>${s.cr.slice().reverse().map(x => `<div><span class="soft">${L('Day ' + x.d, '第 ' + x.d + ' 天')}</span><span>${crWhy(x)}${x.a !== x.b ? ` <b>${x.a} → ${x.b}</b>` : ''}</span>${crPts(x)}</div>`).join('')}</div>` : ''}
      ${E.T.grades.map(g => `<div class="gline num${g === cur ? ' on' : ''}"><b>${g[1]}</b><span>${g[0]}+</span><span>${gradeWord(g)}</span></div>`).join('')}
      <p class="soft crways">${L(`<span><b class="up">Up:</b> pay loans, cars and tax on time, choose well in events, or lock money (${E.T.creditLock.map(([a, b]) => usd(a) + ' +' + b).join(', ')}).</span><span><b class="down">Down:</b> missed payments, bad choices, and locked money that comes back.</span><span>With C or D the bank may ask you questions, and send you home from work.</span>`, `<span><b class="up">升：</b>准时还房贷、车贷和税，特别事件选对，或把钱锁住（${E.T.creditLock.map(([a, b]) => usd(a) + ' +' + b).join('、')}）。</span><span><b class="down">降：</b>没还款、选错，或锁住的钱到期。</span><span>到 C 或 D，银行可能会查你，还会叫你停职。</span>`)}</p></div>`;
  };
  function loanCard() {
    const m = s.mort, left = m.loan, b = (n, w) => `<button type="button" class="btn line2" data-act="pay-loan" data-n="${n}" ${n < 1 || n > s.cash ? 'disabled' : ''}>${w}<small class="num">${usd(n)}</small></button>`;
    return `<div class="terms num"><span>${L('Left to pay', '还欠')}<b>${usd(left)}</b></span><span>${L('Next: ', '下期：')}${days(E.dueIn(s))}<b>${usd(E.rentNow(s))}</b></span><span>${L('Interest a week', '每星期利率')}<b>${weekRate(m.rate)}</b></span></div>
      ${m.missed ? `<p class="warn">${missLine()}</p>` : ''}
      <p class="soft num">${L(`Pay it off early and you save interest. You have ${usd(s.cash)}.`, `早点还就省利息。你有 ${usd(s.cash)}。`)}</p>
      <div class="three">${b(Math.min(left, 100000), L('A bit', '还一点'))}${b(Math.round(left / 200) * 100, L('Half', '还一半'))}${b(left, L('All', '全部还清'))}</div>${!m.missed && E.mortRate(s) < m.rate ? `<button type="button" class="btn line2" style="width:100%;margin-top:8px" data-act="ask-refi">${L('Switch to cheaper interest', '换成低一点的利率')}<small class="num">${weekRate(m.rate)} → ${weekRate(E.mortRate(s))}</small></button>` : ''}${saveTip(m.loan, E.mortRate(s), s.home)}`;
  }
  // The new loan as a contract, worked out on a copy. Nothing changes until you accept.
  const loanRun = m => { let left = m.loan, n = 0, all = 0; while (left > 0 && n < 999) { const i = E.dayInterest({ loan: left, rate: m.rate }), pay = Math.min(m.pay, left + i); left += i - pay; all += pay; n++; } return { n, all }; };
  function refiPaper() {
    const g = E.parse(E.serialize(s)); if (!g || !g.mort || !E.refinance(g).ok) return '';
    const a = s.mort, b = g.mort, x = loanRun(a), y = loanRun(b), row = (w, o, n) => `<tr><th scope="row">${w}</th><td>${o}</td><td><b>${n}</b></td></tr>`, more = y.all - x.all;
    return `<div class="contract"><p class="bank">${L('CITY BANK', '城市银行')}</p><h2>${L('Home loan: change of interest', '房贷转利率合约')}</h2><p class="num">${tr(C.homes.find(h => h.id === s.home).name)}<br>${L('Day ', '第 ')}${s.day}${L('', ' 天')}</p>
      <table class="num"><tr><td></td><th scope="col">${L('Now', '现在')}</th><th scope="col">${L('New', '换了')}</th></tr>${row(L('Interest a week', '每星期利率'), weekRate(a.rate), weekRate(b.rate))}${row(L('Every day', '每天还'), usd(a.pay), usd(b.pay))}${row(L('Payments left', '还需还'), x.n + L('', ' 期'), y.n + L('', ' 期'))}${row(L('Total to pay', '总共要还'), usd(x.all), usd(y.all))}</table>
      <ol><li>${L(`You still owe ${usd(a.loan)}. That does not change today, and there is no fee.`, `你还欠 ${usd(a.loan)}，今天不会变，也没有手续费。`)}</li><li>${L(`The loan starts again: ${y.n} payments from now.`, `贷款从头算过，再还 ${y.n} 期。`)}</li><li>${L('This interest stays the same until you change it again.', '这个利率不会自己变，除非你再换。')}</li><li>${L('You can pay it off early at any time, with no fine.', '你随时可以提早还，不会罚钱。')}</li><li>${L(`Miss ${E.T.mortMiss} days in a row and the bank sells the home.`, `连续 ${E.T.mortMiss} 天没还，银行就会收回房子。`)}</li></ol>
      <p class="sum num">${more > 0 ? L(`Smaller payments, but ${usd(more)} more in total.`, `每期还少一点，但总共要多还 ${usd(more)}。`) : more < 0 ? L(`You save ${usd(-more)} in total.`, `总共省下 ${usd(-more)}。`) : L('The total stays the same.', '总数一样。')}</p>
      <button class="btn" data-act="refinance">${L('Accept', '接受')}</button><button class="btn line2" data-act="close-pop">${L('Not now', '晚点再说')}</button></div>`;
  }
  // Accepted: the bank's stamp comes down on the bottom right corner, then the paper goes away. The deal itself is already done.
  /* ---------- electricity ---------- */
  const USES = { rent: () => L('One lamp, one computer', '一盏灯、一台电脑'), walkup: () => L('Air con, fridge, trading computer', '空调、冰箱、炒股电脑'), sea: () => L('Air con in every room, big TV, a few servers', '全屋空调、大电视、几台服务器'), peak: () => L('Heated pool, bar, a whole server room', '恒温泳池、酒吧、整间服务器室') };
  const powerTable = () => `<table class="num"><tr><th>${s.home ? homeName(s.home) : L('Rented room', '租屋')}</th><th>${L(`For ${E.T.powerEvery} days`, `${E.T.powerEvery} 天`)}</th></tr>${E.powerList(s).map(({ id, due }) => `<tr><td>${id === 'fee' ? L('Management fee', '物业管理费') : L('Electricity', '电费')}<small>${id === 'fee' ? L(`${E.T.feePart[s.home] * 100}% of your money, at most ${usd(E.T.feeMost[s.home])}. The value of your homes does not count.`, `身家的 ${E.T.feePart[s.home] * 100}%，最多 ${usd(E.T.feeMost[s.home])}。房价不算进身家。`) : USES[s.home || 'rent']()}</small></td><td>${usd(due)}</td></tr>`).join('')}<tr class="all"><td>${L('All together', '全部加起来')}</td><td>${usd(E.powerSum(s))}</td></tr></table><p class="sum"><small>${s.home ? L('The richer you are, the more the building does for you: guards, gardeners, a man for the lift.', '你越有钱，大楼就请越多人服侍你：保全、园丁、专人按电梯。') : ''}${s.lets.length ? ' ' + L('Your tenants pay the electricity and the fee of the homes you rent out.', '出租的房子，电费和管理费都是租客自己付。') : ''}</small></p>`;
  // The company behind the contract is the GLM you trade: its lamp, its ticker and its price of today
  const ZAPLOGO = '<svg class="glm" viewBox="0 0 40 40" aria-hidden="true"><path d="M0 0h40v40H0z" fill="#1766c2"/><path d="M23 9h5l3 16M12 28h11c0-5 3-8 7-8" fill="none" stroke="#fff" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"/><circle cx="11" cy="29" r="3.600" fill="#ffd93b"/><circle cx="31" cy="29" r="3.600" fill="#ffd93b"/></svg>';
  const HOMLOGO = '<svg class="glm" viewBox="0 0 40 40" aria-hidden="true"><path d="M0 0h40v40H0z" fill="#1f7a6d"/><path d="M8 33V15l9-6v24z" fill="#fff6e0"/><path d="M17 33V17h15v16z" fill="#f0b46a"/><path d="M11 17h3M11 22h3M11 27h3M21 21h3M26 21h3M21 26h3M26 26h3" stroke="#1f7a6d" stroke-width="2.600"/><path d="M5 33h30" stroke="#fff" stroke-width="2.400"/></svg>';
  const AURLOGO = '<svg class="glm" viewBox="0 0 40 40" aria-hidden="true"><path d="M0 0h40v40H0z" fill="#3a2350"/><path d="M20 6v5M8 11l3.500 3.500M32 11l-3.500 3.500" stroke="#ffcf4a" stroke-width="2.400" stroke-linecap="round"/><path d="M12 22a8 8 0 0 1 16 0z" fill="#ffcf4a"/><path d="M9 33l3-8h7l2 8zM20 33l2-8h6l3 8z" fill="#ffb51f"/><path d="M12 25h7l1 3H11zM22 25h6l1 3h-8z" fill="#ffe08a"/></svg>';
  const GLMLOGO = '<svg class="glm" viewBox="0 0 40 40" aria-hidden="true"><path d="M0 0h40v40H0z" fill="#15161c"/><path d="M20 7a10 10 0 0 0-6 18c1.500 1.200 2 2.200 2 4h8c0-1.800.5-2.800 2-4a10 10 0 0 0-6-18z" fill="#ffd93b"/><path d="M22 11l-5 8h3.500l-1.500 6 5.500-8H21z" fill="#15161c"/><path d="M16 31h8M17.500 34h5" stroke="#fff" stroke-width="2"/></svg>';
  const BRDLOGO = '<svg class="glm" viewBox="0 0 40 40" aria-hidden="true"><path d="M0 0h40v40H0z" fill="#c8303f"/><path d="M7 21a13 11 0 0 1 26 0v2H7z" fill="#e9a84c"/><path d="M13 14l5 7M20 11.500l5 9M11 20l8-8M19 21l8-8" stroke="#b9742a" stroke-width="1.500"/><path d="M6 24h28v3H6z" fill="#fff6e0"/><path d="M8 28h24q0 5-5 5H13q-5 0-5-5z" fill="#e9a84c"/></svg>';
  const brdLine = () => `<p style="font-size:15px;font-weight:700">${L('Run by the same BRD you see on the stock market.', '就是股市里那只 BRD 开的店。')}</p>`;
  const brandBar = t => { const h = s.hist[t], n = h.length; return `<div class="glmbar">${LOGOS()[t]}<span><b>${tr(C.stocks[t].name)}</b><small>${L('Stock: ', '股票：')}${t}</small></span>${spark(h)}<span class="r num"><b>${price(s.price[t])}</b><small class="${n > 1 ? cls(h[n - 1] - h[n - 2]) : ''}">${n > 1 ? pct(h[n - 2], h[n - 1]) : L("Today's price", '今天股价')}</small></span></div>`; };
  const powerPaper = () => `<div class="contract">${brandBar('GLM')}<p style="font-size:15px;font-weight:700">${L('The same GLM you see on the stock market. It also supplies the power to your home.', '就是股市里那只 GLM。你家的电，也是它供应。')}</p><h2>${L('Electricity contract', '供电合约')}</h2><p>${L('Supplier: Glimmer Labs (GLM)', '供电公司：微光实验室（GLM）')}<br>${L('Customer: ', '客户：')}${s.me ? esc(s.me.name) : L('You', '你')}<br>${L('Day ', '第 ')}${s.day}${L('', ' 天')}</p>
    ${powerTable()}${powerAsk()}<button class="btn line2" data-act="no-power">${L('Not now', '先不接受')}</button><ol><li>${L(`This contract lasts ${E.T.powerEvery} days. After that a new one comes, at the new price.`, `这份合约用 ${E.T.powerEvery} 天。到期会出新合约，用新价钱算。`)}</li><li>${L('You pay when you accept. Not enough cash: your index bet and stocks are sold for it. Your portfolio only if nothing else is left.', '接受时才扣钱。现金不够，会自动卖掉你的大盘指数和股票。其他都没有了，才会动用投资组合。')}</li><li>${L('Not accepted: no computer and no TV. Without a computer you cannot trade.', '不接受就没电：电脑和电视都不能用，没电脑就不能买卖股票。')}</li></ol></div>`;
  function powerAsk() { // what accepting does to your money
    const due = E.powerDue(s), x = E.powerTry(s);
    if (!due) return `<p class="num"><b>${L(`Your first ${E.T.powerEvery} days are free.`, `前 ${E.T.powerEvery} 天免费。`)}</b></p><button class="btn" data-act="sign-power">${L('Accept', '接受')}</button>`;
    if (!x) return `<p class="down"><b>${L(`You cannot pay ${usd(due)} now. You have ${usd(s.cash)} in cash. A shift at the cafe pays ${usd(E.shiftPay(s))}.`, `你现在付不起 ${usd(due)}。你只有 ${usd(s.cash)} 现金，去茶餐厅上一班有 ${usd(E.shiftPay(s))}。`)}</b></p>`;
    return `${x.sold.length ? `<p class="down"><b>${L('Not enough cash. Accepting sells: ', '现金不够。接受就会卖：')}${x.sold.map(k => k === 'fund' ? L('portfolio', '投资组合') : k === 'IDX' ? L('index', '大盘指数') : k).join(L(', ', '、'))}</b></p>` : ''}<button class="btn num" data-act="sign-power">${L(`Accept and pay ${usd(due)}`, `接受，付 ${usd(due)}`)}</button>`;
  }
  // The wealth tax: what you pay next, and how it is counted
  const taxWhen = () => s.tax.in === 1 ? L('tonight', '今晚收') : L(`in ${s.tax.in} nights`, `还有 ${s.tax.in} 晚`);
  const taxTable = () => { const v = E.taxed(s), B = E.T.tax, part = i => Math.max(0, Math.min(v, i + 1 < B.length ? B[i + 1][0] : v) - B[i][0]);
    const row = (w, r, n, on) => `<tr${on ? ' style="font-weight:700"' : ''}><td>${w}</td><td>${r}</td><td>${n ? usd(n) : '-'}</td></tr>`;
    return `<table class="num"><tr><th>${L('Part of your money', '身家哪一段')}</th><th>${L('Rate', '税率')}</th><th>${L('You pay', '你要付')}</th></tr>${row(L('First ', '前 ') + usd(B[0][0]), '0%', 0)}${B.map(([from, rate], i) => row(L('Above ', '超过 ') + usd(from), rate * 100 + '%', Math.floor(part(i) * rate / 100) * 100, part(i))).join('')}</table>`; };
  const soldLine = a => a && a.length ? ' ' + L('Not enough cash, so this was sold for you: ', '现金不够，自动帮你卖了：') + a.map(k => k === 'fund' ? L('portfolio', '投资组合') : k === 'IDX' ? L('index bet', '大盘指数') : k === 'co' ? L('part of your company', '一部分自己的公司') : k).join(L(', ', '、')) + L('.', '。') : '';
  /* The failed experiment: nine squares, a light runs over them and stops. What it did is decided and saved before the light starts. */
  // Each room at the lab sells the one thing it builds. The counter only sells the mystery box.
  const GEAR = { clock: '<circle cx="24" cy="26" r="17" fill="#fff" stroke="#ffc93b" stroke-width="4"/><path d="M24 15v11l8 5" fill="none" stroke="#2a2360" stroke-width="3.500" stroke-linecap="round"/><path d="M19 4h10v5H19z" fill="#6a5bd0"/>', ball: '<circle cx="24" cy="21" r="16" fill="#8d73f0"/><circle cx="19" cy="15" r="5" fill="#fff" opacity=".8"/><path d="M14 27l6-6 4 3 9-9" fill="none" stroke="#fff" stroke-width="3"/><path d="M12 36h24l4 8H8z" fill="#ffd66b"/>', spray: '<path d="M15 18h18v26H15z" fill="#ff6f91"/><path d="M19 8h10v10H19z" fill="#2a2360"/><path d="M15 26h18v9H15z" fill="#fff"/><path d="M33 9h5M34 4l5-2M34 14l5 2" stroke="#59f0ff" stroke-width="3" stroke-linecap="round"/>' };
  const labTalk = (id, who, lines) => { deed('talk-glm'); say(who, lines, `<button type="button" class="btn" data-act="gear-one" data-k="${id}">${L('What is it?', '是什么啊？')}</button>`); };
  let gearAt = 'clock';
  const gearSheet = () => {
    const G = E.T.gear, x = s.today.ball, buy = (id, word) => { const why = E.gearNo(s, id); return `<button type="button" class="btn" data-act="gear-buy" data-k="${id}" ${why ? 'disabled' : ''}>${why && why !== 'Not enough cash.' ? tr(why) : `${word}<small class="num">${usd(E.gearFee(s, id))}</small>`}</button>${why === 'Not enough cash.' ? `<p class="down">${tr(why)}</p>` : ''}`; };
    const card = (id, name, text, body) => `<div class="gear" data-k="${id}"><svg viewBox="0 0 48 48" aria-hidden="true">${GEAR[id]}</svg><div><b>${name}</b><p>${text}</p></div><div class="do">${body}</div></div>`, rest = (s.gear.ball || 0) - s.day;
    const all = { clock: () => card('clock', L('Time capsule', '时间胶囊'), L(`${G.clock.hours} more activities today: more swimming, piano or baths.`, `今天可以多做 ${G.clock.hours} 项活动，例如多游泳、多弹琴。`), s.today.clock ? `<p class="up num"><b>✓ ${L(`Working. ${E.hoursLeft(s)} activities left today`, `已经生效。今天还可以做 ${E.hoursLeft(s)} 项活动`)}</b></p>` : buy('clock', L('Buy and swallow', '买来马上吃'))),
      ball: () => card('ball', L('Crystal ball', '水晶球'), L(`Shows if one company goes up or down tomorrow. 100% right. It only sees quiet nights: the price moves 1% to 3%.`, `告诉你一间公司明天涨还是跌，100% 准。它只看得到平静的晚上，所以涨跌只有 1% 到 3%。`), x ? ballLine() : rest > 0 ? `<p class="soft num">${L(`The ball rests until day ${s.gear.ball}.`, `水晶球要休息，第 ${s.gear.ball} 天才能再用。`)}</p>` : `<p class="num">${L('Pick a company: ', '选一间公司：')}<b>${usd(E.gearFee(s, 'ball'))}</b></p><div class="three">${E.COMPANIES.map(t => { const why = E.gearNo(s, 'ball', t); return `<button type="button" class="btn line2" data-act="gear-buy" data-k="ball" data-t="${t}" ${why ? 'disabled' : ''}>${t}${why && why !== 'Not enough cash.' ? `<small>${tr(why)}</small>` : ''}</button>`; }).join('')}</div>${s.cash < E.gearFee(s, 'ball') ? `<p class="down">${tr('Not enough cash.')}</p>` : ''}`),
      spray: () => card('spray', L('Memory spray', '失忆喷雾'), L('Somebody at your door wants something? One spray and they forget what, even the people from Compliance.', '有人上门烦你？喷一下，对方马上忘了来做什么，连合规部查你都行。'), `<p class="num">${L(`In your bag: ${s.gear.spray} of ${G.spray.most}`, `你包包里：${s.gear.spray} / ${G.spray.most} 瓶`)}</p>${buy('spray', L('Buy one', '买一瓶'))}`) };
    return head(L('Glimmer Labs', '微光实验室'), L('Cash ', '现金 ') + usd(s.cash)) + all[gearAt]();
  };
  const ballLine = () => { const x = s.today.ball; return `<p class="gut sixth"><b class="${x.up ? 'up' : 'down'}">${x.up ? L(`Crystal ball: ${x.t} goes up tomorrow, 100% sure`, `水晶球：${x.t} 明天一定涨，100% 准`) : L(`Crystal ball: ${x.t} goes down tomorrow, 100% sure`, `水晶球：${x.t} 明天一定跌，100% 准`)}</b><small>${L('A quiet night: between 1% and 3%.', '平静的一晚：涨跌 1% 到 3%。')}</small></p>`; };
  /* ---------- your tenants: one talk a day, hearts, ability points ---------- */
  const tenDot = id => E.tenNew(s, id) ? `<i class="tendot" title="${L('Wants to talk', '想跟你聊天')}"></i>` : '', isLent = id => Object.prototype.hasOwnProperty.call(Tenants.WHO, id) && s.lets.includes(id);
  const heartRow = (h, fresh = 0) => `<div class="hearts" role="img" aria-label="${L(`${h} of ${E.T.tenant.hearts} hearts`, `${h} 颗心，要 ${E.T.tenant.hearts} 颗`)}">${Array.from({ length: E.T.tenant.hearts }, (_, i) => `<svg class="${i < h ? 'on' : ''}${i < h && i >= h - fresh ? ' fresh' : ''}" viewBox="0 0 32 29" aria-hidden="true"><path d="M16 28C2 18 1 12 1 8.500a7.500 7.500 0 0 1 15-2 7.500 7.500 0 0 1 15 2C31 12 30 18 16 28z"/></svg>`).join('')}<span>${L('Full: 1 ability point', '集满送 1 点能力点')}</span></div>`;
  const tenHead = (id, line, look) => { const w = Tenants.WHO[id]; return `<div class="tenhead">${World.face(w.face)}<p class="who">${w.name}<small>${L(`Your tenant, ${homeName(id)}`, `${homeName(id)}房客`)}</small></p></div><h2>${line}</h2>`; };
  function tenTalk(id) {
    const x = E.tenOf(s, id); if (!E.tenNew(s, id)) return show({ html: tenHead(id, Tenants.idle(id, s.day)) + heartRow(x.h) + `<p class="soft">${L('Something new tomorrow.', '明天有新话题。')}</p><button type="button" class="btn" data-act="close-pop">${L('Bye', '再见')}</button>` });
    const k = Tenants.talk(id, x.n); show({ html: tenHead(id, k.say) + heartRow(x.h) + `<div class="tensay">${k.answers.map((a, i) => `<button type="button" class="btn line2" data-act="ten-say" data-id="${id}" data-i="${i}">${a}</button>`).join('')}</div>` });
  }
  function tenSaid(id, i) {
    const k = Tenants.talk(id, E.tenOf(s, id).n), r = E.tenSay(s, id, i === k.best); if (!r.ok) return pop.close(); save(); draw(); drawRoom(); pop.close(); Sound.play(r.point ? 'level' : 'coin');
    show({ html: tenHead(id, k.back[i]) + (r.point ? `<div class="tenpoint"><b class="num">+1</b><span>${L('Ability point', '能力点')}<small>${L(`You have ${r.pts}. Use them in Abilities`, `你现在有 ${r.pts} 点，到「能力」使用`)}</small></span></div>` : '') + heartRow(r.h, Math.min(r.h, r.got)) + (r.point ? `<button type="button" class="btn" data-act="open-skills">${L('Use it now', '马上使用')}</button><button type="button" class="btn line2" data-act="close-pop">${L('Later', '晚点再说')}</button>` : `<p class="soft">${i === k.best ? L('He liked that. +2 hearts', '他很喜欢这句，+2 颗心') : L('+1 heart', '+1 颗心')}</p><button type="button" class="btn" data-act="close-pop">${L('Bye', '再见')}</button>`) });
  }
  const tenBar = () => E.tenPts(s) || s.lets.length ? `<div class="tenbar"><b class="num">${E.tenPts(s)}</b><span>${L('Ability points', '能力点')}<small>${tenSay2()}${E.tenPts(s) && s.back ? `<em>${L(`Levels after 15 are cheaper now: ${s.back} points back. Tap Free to use them.`, `15 级之后变便宜了，退还 ${s.back} 点给你。按“免费”就能用。`)}</em>` : ''}</small></span></div>` : '';
  const tenSay2 = () => { const p = E.tenPts(s), l = Object.keys(C.skills).map(k => [k, E.skillPts(s, k)]).filter(x => x[1]).sort((a, b) => a[1] - b[1])[0]; return !l ? '' : p >= l[1] ? L('Tap a purple button below: that level costs no money.', '按下面的紫色按钮，不用钱就升一级。') : L(`Raises an ability for free. The next level takes ${l[1]} points: ${l[1] - p} to go. Your tenants give them.`, `用来免费升能力。升下一级要 ${l[1]} 点，还差 ${l[1] - p} 点。跟租客聊天就能攒。`); };
  const tenUse = k => { const n = E.skillPts(s, k), p = E.tenPts(s), ok = p >= n; return n && p && E.playing(s) ? `<button type="button" class="btn tenuse" data-act="ten-up" data-k="${k}" ${ok ? '' : 'disabled'}>${ok ? L('Free', '免费升级') : `${p} / ${n}`}<small>${ok ? L(`${n} ${n === 1 ? 'point' : 'points'}`, `用 ${n} 点`) : L('points', '能力点')}</small></button>` : ''; };

  /* ---------- the portal: bought once at the counter of Glimmer Labs, then a button on every place ---------- */
  let gating = false;
  // Only the bank and the exchange shut at night. The cafe, HOM Homes, the car shop and the lab stay open
  const SHUTS = ['bank', 'intv', 'exch'];
  const noEntry = to => { // why you cannot walk into this place now, or ''. The front doors and the portal ask the same
    if (to === 'exch' && !E.coOpen(s)) return L('Locked. The exchange is for people with more money.', '尚未解锁。身家够才能进交易所。');
    if (E.night(s) && SHUTS.includes(to)) return L('Closed for the night. Come back in the daytime.', '晚上关门了，明天白天再来。');
    if (s.phase !== 'free' && ['glm', 'bank'].includes(to)) return L('Not for people in debt.', '不招待欠债的人。'); return ''; };
  // Where it goes: [key, the building, the spot inside, name, what is there]
  const GATES = () => [
    ['home', homeSpot(), '', L('Home', '家'), s.home ? homeName(s.home) : L('Your room', '你的房间')],
    ...(s.job && E.access(s, 'd') ? [['desk', 'bank', 'd', L('Your bank desk', '银行：你的位子'), tr(C.desk.ranks[s.desk.rank])]] : []),
    ['bank', 'bank', 'door', L('Bank', '银行'), L('The lobby', '大厅')],
    ['cafe', 'cafe', 'door', L('BRD Cafe', 'BRD 茶餐厅'), L('Eat, work, meet people', '吃饭、打工、认识人')],
    ...(E.floorOpen(s, 2) ? [['fund', 'exch', '2', L('Your trading room', '你的操盘室'), L('Exchange, floor 2', '交易所 2 楼')]] : []),
    ['exch', 'exch', 'door', L('Exchange', '交易所'), L('The listing hall', '上市大厅')],
    ...(E.floorOpen(s, 3) ? [['hall', 'exch', '3', L('The top table', '权贵厅'), L('Exchange, floor 3', '交易所 3 楼')]] : []),
    ['agent', 'agent', 'door', L('HOM Homes', 'HOM 地产'), L('Buy and sell homes', '买房卖房')],
    ...s.lets.filter(isLent).map(id => [id, id, 'door', homeName(id) + tenDot(id), Tenants.WHO[id].name + (E.tenNew(s, id) ? L(' wants to talk', ' 想跟你聊聊') : L(' lives here', ' 住在这里'))]),
    ['zap', 'zap', 'door', L('ZAP Cars', 'ZAP 车行'), L('Cars and motorcycles', '汽车和机车')],
    ['glm', 'glm', 'door', L('Glimmer Labs', '微光实验室'), L('Where the portal was made', '传送门就是这里做的')]];
  const gateHere = ([k, to]) => view === 'home' ? k === 'home' : view === 'shop' && (k === 'fund' ? shopAt === 'exch' && storey === 2 : k === 'hall' ? shopAt === 'exch' && storey === 3 : k === 'exch' ? shopAt === 'exch' && storey === 1 : k !== 'desk' && k !== 'home' && shopAt === to);
  const gatePanel = () => `<div class="gatepop"><button type="button" class="gatex" data-act="close-pop" aria-label="${L('Close', '关闭')}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg></button><div class="gatehead">${Portal.picture()}<div><p class="who">${L('PORTAL', '传送门')}</p><h2>${L('Where to?', '要去哪里？')}</h2><p>${L('One step and you are there.', '走一步就到。')}</p></div></div><div class="gates">${GATES().map((g, i) => [g, (gateHere(g) || g[0] !== 'home' && noEntry(g[1]) ? 100 : 0) + i]).sort((a, b) => a[1] - b[1]).map(([g]) => { const [k, to, , name, sub] = g, why = k === 'home' ? '' : noEntry(to), here = gateHere(g); return `<button type="button" class="gateto" data-act="portal-go" data-to="${k}" ${why || here ? 'disabled' : ''}><i style='${Town.tile(to, E.night(s))}'></i><span><b>${name}</b><small>${here ? L('You are here', '你在这里') : why || sub}</small></span></button>`; }).join('')}</div><button class="btn line2" data-act="close-pop">${L('Stay here', '先不去')}</button></div>`;
  const gateBox = () => $(view === 'map' ? 'town' : view === 'shop' ? 'shop' : 'room');
  async function gateGo(k) {
    const g = GATES().find(x => x[0] === k); if (!g || gating || !s.gear.portal || k !== 'home' && noEntry(g[1])) return; const [, to, spot] = g, stage = gateBox, flash = (el, k) => { document.querySelectorAll('.gateflash').forEach(x => x.remove()); el.insertAdjacentHTML('beforeend', `<i class="gateflash ${k}" aria-hidden="true"></i>`); };
    if (pop.open) pop.close(); if (sheet.open) sheet.close(); if (view === 'pc') { go('home'); drawRoom(); Room.put('pc'); }
    const box = stage(); if (box.classList.contains('walking')) return toast(L('Stop walking first.', '先站好。')); gating = true; document.body.classList.add('gating'); window.scrollTo(0, 0); Sound.play('portal');
    try {
      await Portal.leave(box); flash(box, 'in'); await new Promise(f => setTimeout(f, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 70)); Portal.clear(box); box.classList.remove('sat', 'left'); // out of the chair at the bank, or you have no legs in the next room
      if (k === 'home') { go('home'); drawRoom(); Room.put('mid'); } else { shopAt = to; storey = +spot || 1; go('shop'); drawRoom(); Town.put(to); inside().put(spot === 'd' ? 'd' : storey === 2 ? 'b' : 'door'); }
      document.body.classList.add('gating'); drawGate(); flash(stage(), 'out'); Sound.play('portal'); await Portal.arrive(stage());
    } finally { gating = false; document.body.classList.remove('gating'); document.querySelectorAll('.gateflash').forEach(x => x.remove()); Portal.clear(stage()); drawGate(); }
    if (k === 'home') news(); else if (to === 'exch' && storey === 1) exchHello();
  }
  function drawGate() { const old = $('gate'), box = gateBox(); if (old) old.remove(); if (s.gear.portal && E.playing(s) && view !== 'pc') (box.querySelector('.frame') || (getComputedStyle($('stage')).display === 'contents' ? box : $('stage'))).insertAdjacentHTML('beforeend', `<button type="button" id="gate" data-act="portal-open">${Portal.picture()}<span>${L('Portal', '传送门')}</span></button>`); }
  const gateShop = () => { const why = E.portalNo(s); return `<div class="gatesale">${Portal.picture()}<div><p class="who">${L('NEW FROM THE LAB', '实验室新产品')}</p><h2>${L('The portal', '传送门')}</h2><p>${L('Go from any place to any place in one step. Yours for good, no charge per trip.', '从任何地方，一步到任何地方。买一次用一辈子，每次发送不再收费。')}</p>${s.gear.portal ? `<button type="button" class="btn" data-act="portal-open">${L('Open the portal', '打开传送门')}</button>` : `<button type="button" class="btn" data-act="portal-buy" ${why ? 'disabled' : ''}>${sure === 'portal' ? L(`Yes, pay ${usd(E.T.portal)}`, `确定付 ${usd(E.T.portal)}`) : L(`Buy for ${usd(E.T.portal)}`, `购买：${usd(E.T.portal)}`)}</button>${why === 'Not enough cash.' ? `<p class="gateless num">${L(`${usd(E.T.portal - s.cash)} to go`, `还差 ${usd(E.T.portal - s.cash)}`)}</p>` : ''}`}</div></div>`; };
  let labGot = null, labRun = 0;
  const LABS = { zap: '<path d="M27 5 11 27h11l-3 16 18-24H26z" fill="#ffd23f"/>', joy: '<circle cx="24" cy="24" r="17" fill="#ff8fb3"/><path d="M15 27q9 11 18 0" fill="none" stroke="#5a1433" stroke-width="3"/><circle cx="18" cy="19" r="2.500" fill="#5a1433"/><circle cx="30" cy="19" r="2.500" fill="#5a1433"/>', full: '<path d="M7 23h34c0 10-6 17-17 17S7 33 7 23z" fill="#fff"/><path d="M10 23q14-14 28 0z" fill="#ffe3a0"/>', odds: '<path d="M4 24q20-24 40 0-20 24-40 0z" fill="#fff"/><circle cx="24" cy="24" r="8" fill="#2b5fd0"/><circle cx="24" cy="24" r="3.500" fill="#0c0c14"/>', back: '<circle cx="18" cy="30" r="11" fill="#e0a21c"/><circle cx="29" cy="18" r="12" fill="#ffd23f"/><path d="M29 11v14M33 14q-8-3-8 1t8 4-8 4" fill="none" stroke="#7a5600" stroke-width="2.500"/>', fit: '<path d="M4 19h6v10H4zM10 14h7v20h-7zM17 21h14v6H17zM31 14h7v20h-7zM38 19h6v10h-6z" fill="#8fe6ff"/>', sick: '<circle cx="24" cy="24" r="17" fill="#8fbf5a"/><path d="M15 34q9-9 18 0M15 17l6 5M21 17l-6 5M27 17l6 5M33 17l-6 5" fill="none" stroke="#25380f" stroke-width="3"/>', bill: '<path d="M11 5h26v38l-5-4-4 4-4-4-4 4-4-4-5 4z" fill="#fff"/><path d="M17 14h14M17 21h14M17 28h8" stroke="#c8303f" stroke-width="3"/>' };
  const labSheet = () => site((s.gear.portal ? '' : `<button type="button" class="gatead" data-act="close-sheet">${Portal.picture()}<span><b>${L('New: the portal', '新产品：传送门')}</b><small>${L(`One step to anywhere. ${usd(E.T.portal)}, at the counter of Glimmer Labs.`, `一步到任何地方。${usd(E.T.portal)}，到实验室柜台购买。`)}</small></span></button>`) + labBox(), L('glimmer-labs / oops', '微光实验室 / 失败品'));
  const labCounter = () => head(L('Glimmer Labs', '微光实验室'), L('Cash ', '现金 ') + usd(s.cash)) + gateShop() + labBox() + `<p class="soft">${L('The time capsule, crystal ball and memory spray are sold in the three rooms behind.', '时间胶囊、水晶球和失忆喷雾，进后面三个房间才买得到。')}</p>`;
  const labBox = () => {
    const fee = E.labFee(s), done = s.today.lab, x = labGot, o = done && C.odd.find(k => k.id === done), k = done && C.lab.find(v => v.id === (o ? 'odd' : done)), hit = done && !labRun ? k.id : '';
    return `<div class="duo lab2"><div><h2>${L('Failed experiment', '实验失败品')}</h2><p class="soft">${L('Glimmer Labs sells what went wrong. Nobody knows which one is in the box.', '微光实验室把做坏的东西拿出来卖。盒子里是哪款，没人知道。')}</p>
      <div class="nine">${C.lab.map(v => `<div class="cell${v.id === hit ? ' on' : ''}${v.id === 'odd' ? ' ask' : ['sick', 'bill'].includes(v.id) ? ' bad' : ''}" data-id="${v.id}">${v.id === 'odd' ? '<b class="mark">?</b>' : `<svg viewBox="0 0 48 48" aria-hidden="true">${LABS[v.id]}</svg>`}<span>${v.id === 'odd' ? L('Nobody knows', '没人知道') : tr(v.name)}</span><small class="num">${v.p}%</small></div>`).join('')}</div>
      </div><div><div role="status">${done && !labRun ? `<div class="labres${o ? ' odd' : ''}"><b>${tr(o ? o.name : k.name)}</b>${o ? `<p>${tr(o.text)}</p>` : ''}${x && x.cash > 0 ? `<p class="up num">+${usd(x.cash)}</p>` : ''}${x && x.first ? `<p>${L('New find!', '新发现！')}</p>` : ''}</div>` : ''}</div>
      <button type="button" class="btn" style="width:100%" data-act="lab-go" ${done || labRun || s.cash < fee || !E.playing(s) ? 'disabled' : ''}>${done ? L('Next box tomorrow', '明天才有下一盒') : L(`Open one: ${usd(fee)}`, `开一盒：${usd(fee)}`)}</button>${!done && s.cash < fee ? `<p class="down">${tr('Not enough cash.')}</p>` : ''}
      <p class="soft num">${L(`What the question mark did so far: ${s.lab.length} of ${C.odd.length}`, `问号开出过的东西：${s.lab.length} / ${C.odd.length}`)}</p><p class="finds">${C.odd.map(v => `<span class="${s.lab.includes(v.id) ? 'got' : ''}">${s.lab.includes(v.id) ? tr(v.name) : '？'}</span>`).join('')}</p></div></div>`;
  };
  function labGo() {
    const r = E.tryLab(s); if (!r.ok) return toast(tr(r.msg));
    labGot = r; save(); const end = C.lab.findIndex(v => v.id === r.id), ring = [0, 1, 2, 5, 8, 7, 6, 3, 4], stop = ring.indexOf(end) + 18; let n = 0; labRun = calm ? 0 : 1; draw(); if (calm) return;
    const step = () => { const cells = sheet.querySelectorAll('.nine .cell'); if (!sheet.open || !cells.length) { labRun = 0; return draw(); } cells.forEach((c, i) => c.classList.toggle('on', i === ring[n % 9])); if (n++ === stop) return setTimeout(() => { labRun = 0; draw(); }, 450); setTimeout(step, 45 + Math.pow(n / stop, 4) * 260); };
    step();
  }
  // The phone in your own room at the bank. The detective from the first private office on, the accountant only on the chairman's phone.
  // The second group on the phone: people you pay. The same cards at the office phone and in the phone's Calls app.
  const PAL = { aide: () => ['📰', L('Mia, assistant', 'Mia，助手'), L('"I read every newspaper before breakfast. Somebody should pay me for it."', '“我今天早上还没吃早餐就看完所有报纸。应该有人付我工资才对。”')], books: () => ['🧮', L('Norman, accountant', 'Norman，会计师'), L('"You pay how much wealth tax? No, no. Sit down."', '“你说你付多少富豪税？不会吧。坐下慢慢说。”')], law: () => ['⚖️', L('Ms Yip, lawyer', '叶律师'), L('"I did not hear that. Now say it again, slower."', '“刚刚那句我没听到。你再说一次，说慢一点。”')], sleuth: () => ['🔍', L('Private detective', '私家侦探'), L('"You had noodles yesterday. I know, I was in your bin."', '“你昨天吃了面。我知道，我翻过你的垃圾桶。”')], nobody: () => ['🕶️', L('A man called "Nobody"', '一个叫“没人”的人'), L('"Nobody is calling you. That is my name."', '“没人打来。对，我就叫没人。”')] };
  const palJob = { aide: () => L('Makes the chances you see much more accurate.', '让你看到的涨跌概率准很多。'), books: () => L('Makes your wealth tax lower, the legal way.', '合法帮你省富豪税。'), law: () => L('Helps when the bank suspends you or your credit rating is low.', '被银行停职，或信用评级低，就找他。'), sleuth: () => L('Finds out where a stock goes tonight.', '帮你查一只股票今晚涨还是跌。'), nobody: () => L('Makes tax disappear. Sometimes he gets caught.', '让税消失。不过有时会被抓到。') };
  function palPop() {
    const id = E.palHere(s); if (!id) return; const [icon, name, line] = PAL[id](), known = s.pals.includes(id);
    show({ html: `<p class="who">${icon} ${name}</p><h2>${line}</h2><p>${palJob[id]()}</p>${known ? `<p class="up"><b>✓ ${L('You have the number. Phone, then Calls.', '你有他的电话。按手机，再按“打电话”就找得到他。')}</b></p>` : `<button type="button" class="btn" data-act="meet-pal" ${s.cash < E.PAL_TEA ? 'disabled' : ''}>${L('Buy a milk tea, get the number', '请喝奶茶，拿电话')}<small class="num">${usd(E.PAL_TEA)}</small></button>`}<button type="button" class="btn${known ? '' : ' line2'}" data-act="close-pop">${L('Bye', '再见')}</button>` });
  }
  function pros() {
    const T = E.T, D = T.sleuth, X = T.dodge, wait = (s.sleuth || 0) - s.day, fee = E.sleuthFee(s), due = E.taxBill(s), top = s.desk.rank === E.topRank, pc = v => +(v * 100).toFixed(1) + '%', eye = s.today.eye;
    const card = (icon, name, job, body, off) => `<div class="caller${off ? ' off' : ''}"><i aria-hidden="true">${icon}</i><b>${name}${s.today.pal && name === PAL[s.today.pal]()[1] ? ` <span class="newtag">${L('New', '新')}</span>` : ''}</b><p>${job}</p>${body}</div>`, wallet = f => s.cash < f ? `<p class="down">${tr('Not enough cash.')}</p>` : '', state = t => `<p class="num soft">${t}</p>`, done = t => `<p class="num"><b class="up">✓ ${t}</b></p>`;
    const go = (act, f, word) => `<button type="button" class="btn line2" data-act="${act}" ${s.cash < f ? 'disabled' : ''}>${word}<small class="num">${usd(f)}</small></button>${wallet(f)}`;
    const taxed = s.tax.book ? L('The accountant is on this bill.', '这期的税单，会计师在处理。') : s.tax.dodge ? L('"Nobody" is on this bill.', '这期的税单，“没人”在处理。') : '';
    const has = (id, html) => !s.pals.includes(id) ? '' : E.palOk(s, id) ? html : card(PAL[id]()[0], PAL[id]()[1], `${LOCK} ${L(`Answers again when you are "${tr(C.desk.ranks[E.PALS[id]])}" at the bank.`, `要在银行升回“${tr(C.desk.ranks[E.PALS[id]])}”，他才会接你电话。`)}`, '', true);
    return has('aide', card('📰', L('Mia, assistant', 'Mia，助手'), L(`Reads all the news and charts for you. For ${T.aide.days} days the chances you see have everything in them.`, `帮你看完新闻和图表。${T.aide.days} 天内，你看到的概率会算进所有消息，准很多。`), E.aideOn(s) ? done(L(`At work until day ${s.aide}`, `工作中，做到第 ${s.aide} 天`)) : go('hire-aide', E.aideFee(s), L('Hire', '请他'))))
      + has('sleuth', card('🔍', L('Private detective', '私家侦探'), L(`"Pick a company. I look through its bins and tell you where the price goes tonight." Right ${pc(D.right)} of the time.`, `“选一间公司，我去翻他们的垃圾桶，告诉你今晚涨还是跌。”${pc(D.right)} 准。`), `${eye ? `<p class="num"><b class="${eye.up ? 'up' : 'down'}">${eye.up ? L(`▲ ${eye.t} should rise tonight`, `▲ ${eye.t} 今晚看涨`) : L(`▼ ${eye.t} should fall tonight`, `▼ ${eye.t} 今晚看跌`)}</b></p>` : ''}${wait > 0 ? state(L(`Next job on day ${s.sleuth}.`, `第 ${s.sleuth} 天才再接案。`)) : `<p class="num">${L(`Fee ${usd(fee)}, one job every ${D.rest} days.`, `收费 ${usd(fee)}，每 ${D.rest} 天接一案。`)}</p><div class="three">${E.known3(s).map(t => `<button type="button" class="btn line2" data-act="sleuth" data-t="${t}" ${s.cash < fee ? 'disabled' : ''}>${t}</button>`).join('')}</div>${wallet(fee)}`}`))
      + has('books', card('🧮', L('Norman, accountant', 'Norman，会计师'), L(`Does your tax the legal way. The next wealth tax bill is ${pc(T.book.cut)} lower, for sure.`, `合法帮你整理账目。下张富豪税一定便宜 ${pc(T.book.cut)}，不会被抓。`), taxed ? s.tax.book ? done(taxed) : state(taxed) : !due ? state(L('You have no wealth tax to pay now.', '你现在没有富豪税要付。')) : `<p class="num">${L(`You save about ${usd(due * T.book.cut - E.bookFee(s))} after the fee.`, `扣掉他的收费，大约省 ${usd(due * T.book.cut - E.bookFee(s))}。`)}</p>${go('hire-books', E.bookFee(s), L('Hire', '请他'))}`))
      + has('law', card('⚖️', L('Ms Yip, lawyer', '叶律师'), L(`Ends a suspension at once, lifts your credit rating, and nobody from the bank asks questions for ${T.law.rest} days.`, `停职马上复工，信用评级升回一点，${T.law.rest} 天内银行不会查你。`), s.day < (s.law || 0) ? done(L(`You are covered until day ${s.law}`, `正在帮你，到第 ${s.law} 天`)) : E.needLaw(s) ? go('hire-law', E.lawFee(s), L('Hire', '请他')) : state(L(`Your rating is ${E.grade(s)}. You do not need one now.`, `你的评级是 ${E.grade(s)}，现在不用找他。`))))
      + has('nobody', card(top ? '🕶️' : LOCK, L('A man called "Nobody"', '一个叫“没人”的人'), !top ? L(`He only talks to a "${tr(C.desk.ranks[E.topRank])}".`, `他只跟“${tr(C.desk.ranks[E.topRank])}”谈。`) : L(`"Your money was never here. I was never here." Your next wealth tax is cut by ${pc(X.cut)}. But ${pc(X.caught)} of the time you get caught: then you pay all of it and ${pc(X.fine)} more.`, `“你的钱从来没在这里，我也是。”下张富豪税减 ${pc(X.cut)}。但是有 ${pc(X.caught)} 概率被抓到，到时要付全额，还要多罚 ${pc(X.fine)}。`),
        !top ? '' : s.tax.dodge ? `<p><b>${L('He is working on it. Wait for the bill.', '他在处理，等税单到就知道。')}</b></p>` : taxed ? state(taxed) : !due ? state(L('You have no wealth tax to pay now.', '你现在没有富豪税要付。')) : `<p class="num">${L(`Next bill about ${usd(due)}.`, `下张单大约 ${usd(due)}。`)}</p>${go('dodge', E.dodgeFee(s), L('Let him try', '拚一把'))}`, !top));
  }
  // Where the next number comes from. Say so, or people think the phone is broken
  const nextFace = () => {
    const all = Object.keys(E.PALS), no = id => !s.pals.includes(id), top = s.job && s.desk.rank === E.topRank, own = E.phoneOn(s); if (!all.some(no)) return '';
    const say = E.phoneWaits(s).length ? `<b class="up">${L('The phone in your office is ringing.', '你办公室的电话在响。')}</b> ${L('Go to the bank and tap "Phone".', '去银行，按“电话”接听。')}`
      : E.palNext(s) ? `<b class="up">${L('A detective is in the BRD Cafe.', '有个侦探在 BRD 茶餐厅。')}</b> ${L(`Go there, tap "New face" and buy a milk tea (${usd(E.PAL_TEA)}). Then you have the number.`, `去那里按“新面孔”，请喝奶茶（${usd(E.PAL_TEA)}），就拿到他的电话。`)}`
      : !own ? L(`As "${tr(C.desk.ranks[E.T.ownRoom])}" you get your own office. Its phone brings you an assistant, and a detective comes to the BRD Cafe.`, `升到“${tr(C.desk.ranks[E.T.ownRoom])}”就有自己的办公室。接起电话会认识助理，BRD 茶餐厅会有个侦探。`)
      : !top && (no('law') || no('nobody')) ? L(`As "${tr(C.desk.ranks[E.topRank])}" you sit in the chairman's room. Its phone brings you a lawyer and "Nobody".`, `升到“${tr(C.desk.ranks[E.topRank])}”，在主席办公室接起电话，会认识律师和“没人”。`)
      : no('books') ? L('When you have wealth tax to pay, an accountant calls your office.', '等你要交富豪税，会计师会打到你的办公室。') : L('The next time you pick up your office phone, you meet somebody new.', '下次接起你办公室的电话，就会认识新的人。');
    return `<div class="nextface"><p><b class="num">${L(`Professionals you know: ${s.pals.length} of ${all.length}`, `认识的专业人士：${s.pals.length} / ${all.length}`)}</b><br>${say}</p></div>`;
  };
  // You pick up the phone in your room. Whoever has waited for you there is in your phone book from now on
  function officePick() {
    const { ids, missions } = E.pickUp(s); if (!ids.length) return show({ html: officeCall() }); save(); draw(); Sound.play('news');
    show({ html: `<p class="who">${L('NEW CONTACT', '新联系人')}</p><h2>${ids.length === 1 ? L(`${PAL[ids[0]]()[1]} calls you`, `${PAL[ids[0]]()[1]}打来找你`) : L(`${ids.length} new people call you`, `你认识了 ${ids.length} 个新朋友`)}</h2>${ids.map(id => `<div class="caller"><i aria-hidden="true">${PAL[id]()[0]}</i><b>${PAL[id]()[1]}</b><p>${PAL[id]()[2]}</p><p class="soft">${palJob[id]()}</p></div>`).join('')}<button type="button" class="btn" data-act="close-pop">${L('Saved', '记下了')}</button>` });
    missionPops(missions); show({ html: officeCall() });
  }
  const officeCall = () => `<h2>${s.desk.rank === E.topRank ? L("The chairman's phone", '主席的电话') : L('Your office phone', '你办公室的电话')}</h2>${mateBox()}${proBox()}<button type="button" class="btn" data-act="close-pop">${L('Hang up', '挂电话')}</button>`;
  // After a call: draw the card again, wherever it was opened
  const called = r => { if (!r.ok) return toast(tr(r.msg)); save(); draw(); if (pop.open && pop.querySelector('.caller, .cmates')) { const y = pop.scrollTop; pop.innerHTML = officeCall(); pop.scrollTop = y; } };
  // Electricity and the wealth tax are pages of the browser, like the bank: click another bookmark and you are there. Nothing to close.
  // Newest first. Electricity and the management fee of one day are one bill.
  const paidBills = (g, k, most) => { const by = {}; for (const b of g.book) if (b.k === k || (k === 'power' && b.k === 'fee')) by[b.d] = { d: b.d, n: (by[b.d] ? by[b.d].n : 0) + b.n }; return Object.values(by).sort((a, b) => b.d - a.d).slice(0, most); };
  const bills = k => { const list = paidBills(s, k, 5); return `<h3>${L('Paid before', '之前付过')}</h3>${list.length ? `<ul class="running num">${list.map(b => `<li><span>${L('Day ' + b.d, '第 ' + b.d + ' 天')}</span><b>${usd(-b.n)}</b></li>`).join('')}</ul>` : `<p class="soft">${L('Nothing yet.', '还没付过。')}</p>`}`; };
  const taxPage = () => site(`<div class="billpage tax"><div class="bankbar"><b>${L('Tax office', '税务局')}</b><span>${L('Wealth tax', '富豪税')}</span></div>
    <div class="bleft"><div class="due num"><span>${L('Next bill', '下张单')}</span><b>${usd(E.taxBill(s))}</b><small>${L('Taken ', '')}${taxWhen()}${L('. It changes with your money.', '。会跟着你的身家升降。')}</small></div>${taxTable()}</div>
    <div class="bright"><ul class="rules"><li>${L('Every 7 days, once you have more than $1,000,000.', '身家超过 $1,000,000 就要付，每 7 天一次。')}</li><li>${L('The homes you own do not count.', '你买的房子不算。')}</li><li>${L('Cash goes first. Not enough? Your index bet and stocks are sold, then money comes out of your company. Your portfolio is touched only if all of that is not enough.', '先扣现金。不够就自动卖大盘指数和股票，再不够就从你的公司拿钱。全部都不够，才会动用投资组合。')}</li></ul>${bills('tax')}</div></div>`, L('tax-office / wealth', '税务局 / 富豪税'));
  const powerPage = () => site(`<div class="billpage power">${brandBar('GLM')}
    <div class="bleft"><div class="due num"><span>${L('New contract', '新合约')}</span><b>${usd(E.powerSum(s))}</b><small>${s.power.in === 1 ? L('Yours ends tonight. The new one comes in the morning.', '合约今晚到期，明天早上会出新合约。') : L(`Yours ends in ${s.power.in} nights. This is the price today.`, `合约还有 ${s.power.in} 晚到期。这是今天续约的价钱。`)}</small></div>${bills('power')}</div>
    <div class="bright">${powerTable()}</div></div>`, L('glimmer-power / contract', '微光电力 / 合约'));
  // Once, for people who signed when electricity was cheap
  function askPower() { if (E.playing(s) && !s.power.on && !s.power.asked) show({ html: powerPaper(), run() { if (s.power.on) return pop.close(); pop.innerHTML = powerPaper(); } }); } // written again when it opens: by then you have a name

  function stamp(who = L('CITY BANK', '城市银行'), word = L('APPROVED', '已批核')) {
    const paper = pop.querySelector('.contract'); if (!paper) return pop.close();
    Sound.play('stamp'); paper.classList.add('signed'); for (const b of paper.querySelectorAll('button')) b.disabled = true;
    paper.insertAdjacentHTML('beforeend', `<div class="stamp" role="status"><small>${who}</small><b>${word}</b><small class="num">${L('Day ', '第 ')}${s.day}${L('', ' 天')}</small></div>`);
    setTimeout(() => { if (paper.isConnected && pop.open) pop.close(); }, 1500);
  }
  const ownsHome = first => `<p class="who">${first ? L('YOUR FIRST HOME', '第一套房子') : L('ALL YOURS', '贷款还清了')}</p><h2>${L('This one is yours.', '这间是你的。')}</h2><p>${L(`Day ${s.day}. No landlord. No rent. I am a little proud.`, `第 ${s.day} 天。没有房东，没有房租。我有一点点为你骄傲。`)}</p>${s.home !== 'peak' ? `<p class="num">${L(`New: buy a bigger home and rent this one out. ${usd(E.letRent(s.home))} every day.`, `新玩法：再买一间大一点的，这间就可以出租，每天收 ${usd(E.letRent(s.home))}。`)}</p>` : ''}<button class="btn" data-act="next-chapter">${L('Go home', '回家')}</button>`;
  const movedIn = () => `<p class="who">${L('MOVING DAY', '收回房子')}</p><h2>${L('You have the keys.', '你拿到钥匙了。')}</h2><p>${L(`The bank still owns ${usd(s.mort.loan)} of it. Pay ${usd(E.rentNow(s))} every day, in cash. The first one is tomorrow night.`, `不过还欠银行 ${usd(s.mort.loan)}。每天还 ${usd(E.rentNow(s))}，只收现金。明晚开始。`)}</p><button class="btn" data-act="close-pop">${L('Go home', '回家')}</button>`;
  function paidOff(moved) { // the home is really yours: once per chapter, and after each loan
    if (!settled()) return;
    const first = !s.did.own; s.did.own = true; save();
    if (first || moved) show({ html: ownsHome(first) });
  }
  let typed = ''; // survives the redraw after each investment
  const typedMoney = () => { const x = typed.replace(/[$,\s]/g, ''); return /^\d+$/.test(x) ? +x * 100 : 0; };
  function planBack(x) { // what comes back for the typed amount
    const n = typedMoney(), day = L(`Day ${s.day + x.days}: `, `第 ${s.day + x.days} 天收回 `), end = k => { const v = Math.round(n * (1 + k)); return `<b class="${cls(v - n)}">${n < 100000 ? price(v) : usd(v)}</b>`; };
    if (n < E.T.planMin) return L(`Locked for ${x.days} days.`, `锁 ${x.days} 天。`);
    return day + (x.p === 1 ? end(x.win) : end(x.win) + L(' or ', ' 或 ') + end(x.lose));
  }
  const avg = x => ((x.p * x.win + (1 - x.p) * x.lose) * 700 / x.days).toFixed(1);
  const planNotes = () => { $('plan-note').innerHTML = planNote(); for (const x of C.plans) { const el = $('back-' + x.id); if (el) el.innerHTML = planBack(x); } };
  function planNote() {
    const n = typedMoney(), left = s.cash - n, due = E.rentNow(s);
    if (!n) return settled() ? '&nbsp;' : L(`${bill()}: ${usd(due)}, ${days(E.dueIn(s))}. Locked money cannot pay it.`, `下次${bill()} ${usd(due)}，${days(E.dueIn(s))}。锁住的钱不能用来付。`);
    if (left < 0) return `<span class="down">${tr('Not enough cash.')}</span>`;
    if (n > E.planRoom(s)) return `<span class="down">${L(`You can lock ${usd(E.planRoom(s))} more at most.`, `最多可以再放 ${usd(E.planRoom(s))}。`)}</span>`;
    return `${L(`Leaves ${usd(left)} in cash.`, `剩下 ${usd(left)} 现金。`)} ${settled() ? '' : left < due ? `<span class="down">${L(`${bill()} is ${usd(due)}, ${days(E.dueIn(s))}. Not enough yet.`, `${bill()} ${usd(due)}，${days(E.dueIn(s))}，还不够付。`)}</span>` : L(`Enough for the next ${usd(due)}.`, `够付下次${bill()} ${usd(due)}。`)}`;
  }
  // The deposit or fund as a contract. No money moves until you accept.
  function planPaper(x, n) {
    const cash = c => c % 100 || n < 100000 ? price(c) : usd(c), end = k => Math.round(n * (1 + k)), back = s.day + x.days, win = end(x.win), lose = end(x.lose), left = s.cash - n, due = E.rentNow(s), sure = x.p === 1;
    const row = (w, v) => `<tr><th scope="row">${w}</th><td><b>${v}</b></td></tr>`, pct = Math.round(x.p * 100);
    return `<div class="contract"><p class="bank">${L('CITY BANK', '城市银行')}</p><h2>${tr(x.name)}${L(' contract', '合约')}</h2>
      <table class="num">${row(L('You put in', '你投入'), cash(n))}${row(L('Start', '开始'), L('Day ', '第 ') + s.day + L('', ' 天'))}${row(L('Money back', '收回钱'), L('Day ', '第 ') + back + L('', ' 天'))}${sure ? row(L('You get back', '到期收回'), cash(win)) : row(L(`${pct} in 100: you get`, `${pct}% 概率收回`), `<span class="up">${cash(win)}</span>`) + row(L(`${100 - pct} in 100: you get`, `${100 - pct}% 概率收回`), `<span class="down">${cash(lose)}</span>`)}</table>
      <ol><li>${sure ? L(`It runs for ${x.days} days. You may break it early: you get your own money back, without the profit.`, `为期 ${x.days} 天。可以提早拿回，但是只有本金，没有利息。`) : L(`Locked for ${x.days} days. You cannot take it out early.`, `锁 ${x.days} 天，中途拿不回来。`)}</li><li>${L('Locked money cannot pay rent, a home loan or anything else.', '锁住的钱不能用来交房租、还房贷或买东西。')}</li><li>${L('It goes back into your cash by itself.', '到期会自动回到你的现金。')}</li><li>${sure ? L(`The profit is fixed at ${cash(win - n)}.`, `利率固定是 ${cash(win - n)}。`) : L(`This is not a deposit. You can lose ${cash(n - lose)}.`, `这不是定期存款，有机会赔 ${cash(n - lose)}。`)}</li></ol>
      <p class="sum num">${L(`Leaves ${usd(left)} in cash.`, `之后剩下 ${usd(left)} 现金。`)}${due > 0 && left + (E.dueIn(s) >= x.days ? lose : 0) < due ? ' ' + L(`${bill()} is ${usd(due)}, ${days(E.dueIn(s))}. That is not enough yet.`, `${bill()} ${usd(due)}，${days(E.dueIn(s))}，还不够付。`) : ''}</p>
      <button class="btn" data-act="invest" data-id="${x.id}" data-n="${n}">${L('Accept', '接受')}</button><button class="btn line2" data-act="close-pop">${L('Not now', '晚点再说')}</button></div>`;
  }
  const GOOD = { deposit: () => L('Never loses. The only one you can break early.', '一定不会赔，还是唯一可以中途拿回本金的。'), bond: () => L('More than a deposit, for a small risk.', '赚得比定期存款多，风险小。'), gamble: () => L('The most, if you can stand a bad week.', '赚得最多，但要撑得住赔一次。') };
  const investSheet = () => {
    const spare = Math.max(0, Math.min(s.cash - E.rentNow(s), E.planRoom(s))), q = (n, label) => `<button type="button" class="btn line2" data-act="plan-amount" data-n="${Math.floor(n / 100)}" ${n < E.T.planMin ? 'disabled' : ''}>${label}</button>`;
    return head(L('Bank', '银行'), L('Cash ', '现金 ') + usd(s.cash) + (s.plans.length ? L(', locked ', '，锁着 ') + usd(E.locked(s)) : '')) + `<div class="invg"><div>
      ${s.debt ? `<button type="button" class="btn" style="width:100%;margin-bottom:12px" data-act="open-debt">${L('You owe money again. Pay it: ', '你又欠人钱。去还：')}${usd(s.debt)}</button>` : ''}
      ${E.fundOpen(s) ? `<div class="list">${fundRow()}</div>` : ''}<p>${L('Lock some cash away. It comes back by itself when the time is up.', '把现金锁一段时间，时间到会自动回来。')} ${L(`At most 40% of your worth: ${usd(E.planRoom(s))} more now.`, `最多锁身家四成，现在还可以放 ${usd(E.planRoom(s))}。`)}</p>
      <label for="plan-own">${L('How much?', '投入多少？')}</label>
      <input id="plan-own" inputmode="numeric" autocomplete="off" maxlength="12" value="${esc(typed)}" placeholder="${L('At least 10', '最少 10')}">
      <div class="three" style="margin-top:8px">${q(spare / 4, L('A quarter', '四分之一'))}${q(spare / 2, L('Half', '一半'))}${q(spare, L('Most', '最多'))}</div>
      <p class="num" id="plan-note" role="status">${planNote()}</p>` + C.plans.map(x => {
        const on = s.plans.filter(k => k.id === x.id).sort((a, b) => a.day - b.day);
        return `<div class="skill"><div><b>${tr(x.name)}</b><div style="font-size:14px">${planOdds(x)}</div><div style="font-size:14px">${GOOD[x.id]()}</div>${x.p < 1 ? `<div class="soft num" style="font-size:14px">${L('Average over many tries: ', '玩很多次，平均每 7 天赚 ')}${avg(x)}%${L(' every 7 days', '')}</div>` : ''}<div class="soft num" style="font-size:14px"><span id="back-${x.id}">${planBack(x)}</span></div></div>
          <button type="button" class="btn" data-act="ask-invest" data-id="${x.id}" ${E.playing(s) && s.plans.length < E.T.planMax ? '' : 'disabled'}>${L('Lock in', '放进去')}</button>${on.length ? `<ul class="running num">${on.map(k => `<li><span>${usd(k.amount)}</span><span>${L(`in day ${k.day - x.days}, back day ${k.day}`, `第 ${k.day - x.days} 天放，第 ${k.day} 天回来`)}</span>${x.id === 'deposit' && E.playing(s) ? `<button type="button" class="btn line2" data-act="ask-break" data-i="${s.plans.indexOf(k)}">${L('Break it', '提早拿回')}</button>` : ''}</li>`).join('')}</ul>` : ''}</div>`;
      }).join('') + '</div><div>' + creditCard() + (s.mort ? `<h2 style="margin-top:16px">${L('Your home loan', '房屋贷款')}</h2>` + loanCard() : '') + jobCard() + '</div></div>';
  };
  sheet.addEventListener('input', e => { if (e.target.id === 'plan-own') { typed = e.target.value; planNotes(); } });


  /* ---------- the nightly reveal ---------- */
  function reveal(r) {
    const flat = r.moves.every(m => !m.qty) && !r.idx;
    let h = `<p class="who">${L('NIGHT ' + r.day, '第 ' + r.day + ' 晚')}</p><div class="nightly">`; if (r.idle) h += r.idle.warned ? guardEnd(r.idle) : dropBox(r.idle); // first, so nobody misses it
    for (const m of r.moves) {
      if (m.t === 'THR' || !E.known3(s).includes(m.t)) continue; // left the game
      h += `<div class="move step num"><b>${m.t}</b><span class="${cls(m.to - m.from)}">${price(m.to)} ${pct(m.from, m.to)}</span><span class="${cls(m.pnl)}">${m.qty ? signed(m.pnl) : ''}</span></div>`;
    }
    if (r.idx) h += `<div class="move step num"><b>${L('Index', '大盘')}</b><span>${idxWord(r.idx)}</span><span class="${cls(r.idx.pnl)}">${signed(r.idx.pnl)}</span></div>${r.idx.out ? `<p class="step down">${L('The index went too far the wrong way. Your bet closed itself.', '大盘走反方向太多，你的仓位被自动平仓。')}</p>` : ''}`;
    if (r.fund) h += `<div class="move step num"><b>${L('ETFs', '组合')}</b><span class="${cls(r.fund.move + r.fund.pay)}">${signed(r.fund.move + r.fund.pay)}</span><span class="soft fundsum">${L('price ', '涨跌 ')}${signed(r.fund.move)}<br>${L('paid ', '派息 ')}+${usd(r.fund.pay)}</span></div>`;
    const all = r.sum ? r.sum.all : r.pnl, PART = { stocks: L('Stocks', '股票'), idx: L('Index', '大盘'), fund: L('Portfolio', '投资组合'), co: L('Company value', '公司市值'), let: L('Rent from tenants', '房租收入'), work: L('Work', '上班'), daily: L('Missions', '任务奖金'), plan: L('Bank plans', '定存利息'), event: L('Events', '事件'), ride: L('Vehicles', '车费'), tax: L('Wealth tax', '富豪税'), rest: L('Everything else', '其他收支') };
    h += `<p class="soft step sumhead">${L('Tonight, all together', '今晚总共')}</p><div class="total step num ${cls(all)}" data-total>${all ? `<span data-count="${all}" data-from="0" data-kind="cash">${signed(all)}</span>` : '$0'}</div>
      <p class="soft step">${all > 0 ? L('You are worth more tonight.', '今晚身家增加了。') : all < 0 ? L('You are worth less tonight.', '今晚身家减少了。') : L('Not a cent moved.', '身家没变。')}${flat ? L(' You held no stocks.', '你没有持股。') : ''}</p>`;
    { const c = E.climate(s); h += `<p class="climline step ${c.k}"><span class="beast">${BEAST[c.k]}</span><b>${climWord(c.k)}</b> <span class="num">${climDay(c)}</span></p>`; }
    if (r.sum && r.sum.parts.length > 1) h += `<div class="sumparts step num">${r.sum.parts.map(([k, n]) => `<span>${PART[k]}<b class="${cls(n)}">${signed(n)}</b></span>`).join('')}</div>`;
    for (const t of r.closed) h += `<p class="step down">${L(t + ' jumped. Your short closed itself.', t + ' 大涨。你的空头仓位被自动平仓。')}</p>`;
    for (const x of r.called || []) h += `<p class="step down">${L(`${x.t} fell too far. The bank sold your borrowed shares and you got ${usd(x.back)} back.`, `${x.t} 跌太多，银行强制卖出你的融资股票，你收回 ${usd(x.back)}。`)}</p>`;
    for (const x of r.payout || []) h += `<p class="step num">${tr(C.stocks[x.t].name)}${L(' paid you ', '派息 ')}<b class="up">+${usd(x.n)}</b></p>`;
    if (r.margin) h += `<p class="step num soft">${L('Interest on borrowed money: ', '融资利息：')}${usd(r.margin)}</p>`;
    for (const x of r.later) h += `<p class="step">${esc(tr(x.text))}${x.cash ? ` <b class="up">+${usd(x.cash)}</b>` : ''}</p>`;
    if (r.weary) h += `<p class="step down">${L('You had no energy left yesterday: work, rent, dividends and daily missions paid 30% less.', '你昨天没体力：薪水、房租、分红和每日任务都少了三成。')}</p>`;
    for (const x of r.lets || []) h += `<p class="step num">${homeName(x.id)}${L(': your tenant paid the rent ', '：租客付了租金 ')}<b class="up">+${usd(x.cash)}</b></p>`;
    for (const x of r.plans) h += `<p class="step num">${esc(planName(x.id))}${L(' ended: ', '到期：')}${usd(x.amount)} → ${usd(x.back)} <b class="${cls(x.back - x.amount)}">${signed(x.back - x.amount)}</b></p>`;
    for (const d of r.early) h += `<p class="step">${L('Daily mission: ', '每日任务：')}${esc(dailyName(d))} <b class="up">+$${int(d.reward)}</b> <small>${L('(already paid today)', '（白天已经收了）')}</small></p>`;
    for (const d of r.daily) h += `<p class="step">${L('Daily mission: ', '每日任务：')}${esc(dailyName(d))} <b class="up">+$${int(d.reward)}</b></p>`;
    const quit = r.trial || (r.shift && r.shift.trial);
    if (quit && quit.state !== 'on') h += `<p class="step ${quit.state === 'pass' ? 'up' : 'down'}"><b>${L('Bank test: ', '银行考试：')}${quit.state === 'pass' ? L('passed. You are hired.', '及格，录用你了。') : L('failed.', '不及格。')}</b> ${quit.state === 'late' ? L('The week is over.', '一个星期到了。') : ''}</p>`;
    if (r.shift && !r.shift.trial) h += `<p class="step num">${L('You left the bank early. Your pay: ', '银行的班你早退了。收到：')}<b class="up">+${usd(r.shift.base + r.shift.bonus)}</b></p>${r.shift.demoted ? dropBox(r.shift) : guardEnd(r.shift)}`;
    if (r.auto && (r.auto.ate.length || Object.keys(r.auto.did).length || r.auto.skip)) h += `<p class="step num">${L('Daily routine: ', '每日日常：')}${[...r.auto.ate.map(id => tr(foodOf(id).name)), ...Object.keys(r.auto.did).map(k => ({ pool: L('swim', '游泳'), piano: L('piano', '弹琴'), bath: L('bath', '泡澡') })[k] + ' ×' + r.auto.did[k])].join(L(', ', '、')) || L('nothing', '没做事')}${r.auto.cost ? ` <b class="down">-${usd(r.auto.cost)}</b>` : ''}${r.auto.skip ? `<br><small>${r.auto.skip === 'full' ? L('You were still full, so no meal.', '还很饱，没吃饭。') : L('Not enough cash for everything.', '现金不够，有些没做。')}</small>` : ''}</p>`;
    if (s.today.sense) h += senseLine();
    if (r.hungry) h += `<p class="step down">${foodWord()}${L('. Eat something.', '。吃点东西吧。')}</p>`;
    if (r.interest) h += `<p class="step down">${L(`Debt interest: +${usd(r.interest)}.`, `债务利息：+${usd(r.interest)}。`)}</p>`;
    if (r.mort) h += r.mort.lost ? `<p class="step down"><b>${L(`${r.mort.missed} days missed. The bank sold your home.`, `连续 ${r.mort.missed} 天没还。银行收回了你的房子。`)}</b> ${r.mort.back ? L(`After the loan you got ${usd(r.mort.back)}. `, `还清贷款之后，你拿回 ${usd(r.mort.back)}。`) : L('Nothing was left after the loan. ', '还清贷款之后，一块钱都不剩。')}${L('You are renting again.', '你又要租房子了。')}</p>`
      : r.mort.paid ? `<p class="step">${L(`Home loan paid: ${usd(r.mort.due)}. `, `还了房贷：${usd(r.mort.due)}。`)}${r.mort.left ? L(`${usd(r.mort.left)} to go.`, `还欠 ${usd(r.mort.left)}。`) : L('That was the last one!', '最后一期了！')}</p>`
      : `<p class="step down"><b>${L(`Home loan missed: ${usd(r.mort.due)}.`, `没还房贷：${usd(r.mort.due)}。`)}</b> ${L('A 10% fee was added.', '加了一成罚款。')}${missLine()}</p>`;
    if (r.rent) h += r.rent.paid ? `<p class="step">${L('Rent paid: ' + usd(r.rent.due) + '. You keep the roof.', '交了房租：' + usd(r.rent.due) + '。保住这个窝。')}</p>${!s.home ? `<div class="rentup step num"><span>${usd(r.rent.due)}</span><svg viewBox="0 0 40 24" aria-hidden="true"><path d="M3 12h31M24 3l10 9-10 9" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></svg><b>${L('Next: ', '下次 ')}${usd(E.rentNow(s))}</b><small>${L('The landlord adds $25 a week', '房东每星期加 $25')}</small>${s.skills.tongue < 5 ? `<button type="button" data-act="go-skill" data-k="tongue">${L(`Raise Silver Tongue: ${Math.round(E.T.rentCut[s.skills.tongue + 1] * 100)}% off`, `升口才，便宜 ${Math.round(E.T.rentCut[s.skills.tongue + 1] * 100)}%`)}</button>` : ''}</div>` : ''}`
      : `<p class="step down"><b>${L('Rent missed: ' + usd(r.rent.due) + '.', '没交房租：' + usd(r.rent.due) + '。')}</b> ${r.over ? L('That was the second time.', '已经是第二次。') : L('It goes on your debt with a $25 fee. This is your only warning.', '房租加 $25 罚款进了债务。只会警告你这一次。')}</p>`;
    if (E.workLeft(s)) h += `<p class="step down"><b>${workWarn()}</b></p>`;
    if (r.grade) h += `<p class="step num ${worse(r.grade.from, r.grade.to) ? 'down' : 'up'}"><b>${L(`Credit rating: ${r.grade.from} → ${r.grade.to}.`, `信用评级：${r.grade.from} → ${r.grade.to}。`)}</b> ${r.grade.why.map(x => `${crWhy(x)} ${crPts(x)}`).join(L(', ', '、'))}</p>`;
    if (r.power) h += `<p class="step">${L('Your electricity contract ended. A new one is waiting for you.', '供电合约到期。有份新合约在等你。')}</p>`;
    if (r.ride && r.ride.gift) h += `<p class="step"><b>${L('Your red sports car needs maintenance too.', '你的红色跑车以后都要付保养费。')}</b> ${L(`${usd(r.ride.due)} every 7 days. You can hand it back on the car site.`, `每 7 天 ${usd(r.ride.due)}。不想付，可以在买车网退掉它。`)}</p>`;
    else if (r.ride && r.ride.taken) h += `<p class="step down"><b>${L(`The bank took: ${r.ride.taken.map(k => tr(E.rideOf(k).name)).join(', ')}.`, `银行收走了：${r.ride.taken.map(k => tr(E.rideOf(k).name)).join('、')}。`)}</b> ${r.ride.due ? L(`It sold for half. You paid ${usd(r.ride.due)} of the rest.`, `车子以半价卖出，你再补了 ${usd(r.ride.due)}。`) : ''}</p>`;
    else if (r.ride && r.ride.warn) h += `<p class="step down"><b>${L(`Pay ${usd(r.ride.due)} for your vehicles. In ${r.ride.warn} days the bank takes the one you owe money on.`, `快点付清 ${usd(r.ride.due)} 车贷。还有 ${r.ride.warn} 天，银行就会收走还没还完的那辆。`)}</b></p>`;
    else if (r.ride) h += `<p class="step${r.ride.paid ? '' : ' down'}">${r.ride.paid ? L(`Vehicle bill paid: ${usd(r.ride.due)}.`, `还了车贷：${usd(r.ride.due)}。`) + (r.ride.cleared.length ? ` <b class="up">${L('One vehicle is fully paid off.', '有辆车的贷款还清了。')}</b>` : '') : r.ride.off ? `<b>${L('Not enough cash for your vehicles.', '现金不够还车贷。')}</b> ${L(`Your vehicles stay parked until you pay ${usd(r.ride.due)}.`, `付清 ${usd(r.ride.due)} 之前，车子要停着不能开。`)}${r.ride.lent ? L(' After 7 days the bank takes the one you owe money on.', '7 天不付，银行就收走还没还完的那辆。') : ''}` : L(`Vehicle bill tonight: ${usd(r.ride.due)}. You do not have enough cash yet.`, `今晚要还车贷 ${usd(r.ride.due)}，你的现金不够。`)}</p>`;
    if (r.co) h += `<p class="step ${r.co.done === 'flop' || r.co.move < 0 || r.co.hall && r.co.hall.caught ? 'down' : 'up'}"><b>${esc(r.co.name)}${L(': ', '：')}${r.co.done === 'flop' ? L('not enough orders. It was not listed.', '订单不够，上市失败。') : r.co.done ? L('listed on the exchange!', '上市成功！') : r.co.st === 'book' ? L(`orders for ${r.co.orders}% so far.`, `已经有 ${r.co.orders}% 订单。`) : coPct(r.co.move)}</b> ${r.co.done === 'flop' ? L('The company lost 10% of its value. You can try again.', '公司市值跌了一成。你可以再试。') : r.co.done ? L(`You sold ${r.co.sold}% and got ${usd(r.co.cash)}. First day: ${coPct(r.co.pop)}. Buyers wait for you at the exchange.`, `你卖了 ${r.co.sold}%，收到 ${usd(r.co.cash)}。第一天 ${coPct(r.co.pop)}。有客人在交易所等你。`) : r.co.st === 'book' ? L(`${r.co.left} more nights.`, `还有 ${r.co.left} 晚。`) + L(' ', '') + L(`Vivian has a question for you: Phone, Message.`, `Vivian 有事问你：手机 → 消息。`) : r.co.hall && r.co.hall.caught ? L(`The watchdog caught you! Fine: ${usd(r.co.hall.fine)}. Trading stopped for ${r.co.hall.days} days.`, `监管处抓到你！罚款 ${usd(r.co.hall.fine)}，停牌 ${r.co.hall.days} 天。`) : r.co.st === 'live' ? (r.co.news ? L(`Breaking news! Vivian needs you: Phone, Message. `, `突发消息！Vivian 急着找你：手机 → 消息。`) : '') + (r.co.hall ? L('The newspaper owner hid a bad story for you. ', '报社老板帮你压下了一则坏消息。') : '') + (s.co && !s.co.come.length ? L('Trading is stopped.', '停牌中。') : L('3 buyers wait at the exchange.', '有 3 个客人在交易所等你。')) : L('Not listed yet.', '未上市。')}</p>`;
    if (r.tax) h += r.tax.paid ? `<p class="step down"><b>${L(`Wealth tax paid: ${usd(r.tax.due)}.`, `付了富豪税：${usd(r.tax.due)}。`)}</b>${r.tax.trick === 'book' ? L(` Your accountant saved you ${usd(r.tax.full - r.tax.due)}.`, `会计师帮你省了 ${usd(r.tax.full - r.tax.due)}。`) : r.tax.trick === 'ok' ? L(` "Nobody" saved you ${usd(r.tax.full - r.tax.due)}.`, `“没人”帮你省了 ${usd(r.tax.full - r.tax.due)}。`) : r.tax.trick ? L(' You were caught. The fine is in this bill.', '你被抓到了，罚款已经算进去。') : ''}${soldLine(r.tax.sold)}</p>`
      : r.tax.first ? `<p class="step down"><b>${L('You are rich now, so you pay wealth tax.', '你现在是有钱人，要付富豪税。')}</b> ${L(`First bill ${taxWhen()}: about ${usd(r.tax.due)}. See "Wealth tax" on your computer.`, `第一张单${taxWhen()}，大约 ${usd(r.tax.due)}。电脑里有“富豪税”可以看。`)}</p>`
      : `<p class="step down"><b>${L(`Wealth tax tonight: about ${usd(r.tax.due)}.`, `今晚收富豪税，大约 ${usd(r.tax.due)}。`)}</b> ${L('Keep that much in cash, or your things are sold for you.', '记得留够现金，不然就会自动卖你的东西。')}</p>`;
    h += `</div><button class="btn" data-act="close-pop">${r.over ? L('See the damage', '看看有多惨') : L('Day ' + (r.day + 1), '第 ' + (r.day + 1) + ' 天')}</button>`;

    show({ html: h, run() {
      const steps = [...pop.querySelectorAll('.step')], timers = [];
      let raf = 0, drawn = false, rung = false;
      const ring = () => { if (rung) return; rung = true; const k = r.over || r.idle || r.shift && r.shift.demoted ? 'down' : all > 0 ? 'good' : all < 0 ? 'bad' : ''; if (k) Sound.play(k); }; // with the total, never before it
      const text = (el, v) => el.dataset.kind === 'int' ? int(Math.round(v)) : signed(Math.round(v));
      const flash = () => { ring(); pop.classList.add(all > 0 ? 'win-flash' : all < 0 ? 'loss-flash' : 'even'); };
      const finish = () => {
        ring();
        timers.forEach(clearTimeout); cancelAnimationFrame(raf);
        steps.forEach(x => x.classList.add('on', 'done'));
        pop.querySelectorAll('[data-count]').forEach(el => { el.textContent = text(el, +el.dataset.count); });
        pop.removeEventListener('pointerdown', skip);
        if (!drawn) { drawn = true; draw(); window.scrollTo(0, 0); }
      };
      const skip = e => { if (!e.target.closest('button')) finish(); };
      pop.stop = finish;
      if (calm) return finish();
      pop.addEventListener('pointerdown', skip);
      let at = 120;
      for (const el of steps) {
        const num = el.querySelector('[data-count]');
        timers.push(setTimeout(() => {
          el.classList.add('on');
          if (!num) return;
          const end = +num.dataset.count, t0 = performance.now(), len = 650;
          const tick = now => {
            const k = Math.min(1, (now - t0) / len), v = end * (1 - Math.pow(1 - k, 3));
            num.textContent = text(num, v);
            if (k < 1) raf = requestAnimationFrame(tick);
            else { el.classList.add('done'); if ('total' in el.dataset) flash(); }
          };
          raf = requestAnimationFrame(tick);
        }, at));
        at += num ? 760 : 170;
      }
      timers.push(setTimeout(finish, at + 100));
    } });
    if (r.over) show({ html: summary(false) });
  }

  const played = (k, n = 1) => document.dispatchEvent(new CustomEvent('played', { detail: { k, n } })); // for js/stats.js: things that happen without a button
  function goNext(sure) {
    if (!E.playing(s)) return show({ html: summary(s.phase === 'won') });
    if (s.today.event && !s.today.event.done) { if (view === 'map' || view === 'shop') return acts.answer(); $('feed').scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'center' }); return toast('Answer the Night Owl first.'); }
    if (!sure && E.dueIn(s) === 1 && E.shortOf(s) > 0) {
      const due = E.rentNow(s), plan = E.rentPlan(s), list = plan.map(x => shares(x.n) + ' ' + x.t).join(L(' and ', '、'));
      const miss = s.mort ? L(`Miss it and a 10% fee goes on the loan. Miss ${E.T.mortMiss} days in a row and the bank sells your home.`, `不付会加一成罚款进债务。连续 ${E.T.mortMiss} 天不付，银行就会收回房子。`) + missLine() : s.strikes ? L('You already missed once. Missing it again ends the run.', '你之前有一次没付。这次再不付就会结束。') : L('Miss it and it goes on your debt with a $25 fee.', '不付的话，房租加 $25 罚款会加进债务。');
      const help = plan.length ? L('You can still sell stock to pay it.', '你还可以卖股票来付。')
        : E.worth(s) - E.tied(s) > s.cash ? L('Even selling everything would not cover it.', '就算卖掉所有股票也不够。') : L('You have no stock to sell.', '你没有股票可以卖。');
      return show({ html: `<p class="who">${s.mort ? L('HOME LOAN IS DUE TONIGHT', '今晚要还房贷') : L('RENT IS TONIGHT', '今晚要交房租')}</p><h2>${L('Not enough cash.', '现金不够。')}</h2>
        <p>${L(`${bill()} is ${usd(due)}. You have ${usd(s.cash)} in cash.`, `${bill()} ${usd(due)}。你只有 ${usd(s.cash)} 现金。`)} ${help}</p><p>${miss}</p>${vivBed()}
        ${plan.length ? `<button class="btn" data-act="sell-rent">${s.mort ? L('Sell stock and pay', '卖股票还房贷') : L('Sell stock and pay rent', '卖股票交房租')}<small class="num">${L('Sells ', '会卖 ')}${list}${L(' for ', '，套现 ')}${usd(plan.reduce((n, x) => n + x.back, 0))}</small></button>` : ''}
        <button class="btn ${plan.length ? 'line2' : ''}" data-act="close-pop">${s.today.lock ? L('Go back', '回去') : L('Go back and choose myself', '回去自己选')}</button>
        <button class="btn line2" data-act="next-sure">${L('Do not pay', '不付')}</button>` });
    }
    if (!sure && !(E.dueIn(s) === 1 && E.shortOf(s) > 0)) { // one tap must never cost a day
      const due = E.rentNow(s);
      return show({ html: `<p class="who">${L('BEDTIME', '睡觉')}</p><h2>${L(`Sleep until day ${s.day + 1}?`, `睡到第 ${s.day + 1} 天？`)}</h2>${vivBed()}
        ${s.desk.shift ? `<p class="warn">${L('Your bank shift is not over. If you sleep now, the bank closes it at this price.', '银行还没下班。现在睡，银行会马上帮你平仓。')}</p>` : ''}${E.mustWork(s) ? `<p class="warn">${workWarn()}</p>` : ''}<p>${L('Prices move overnight. You cannot come back to today.', '股价过夜就会变，回不到今天。')}${E.dueIn(s) === 1 && due ? ' ' + L(`${bill()} of ${usd(due)} is paid tonight.`, `今晚会付${bill()} ${usd(due)}。`) : ''}${s.power.on && s.power.in === 1 ? ' ' + L(`Your electricity contract ends tonight. A new one costs about ${usd(E.powerDue(s))}.`, `供电合约今晚到期，明天早上续约大约 ${usd(E.powerDue(s))}。`) : ''}${E.taxBill(s) && s.tax.in === 1 ? ' ' + L(`Wealth tax of about ${usd(E.taxBill(s))} is paid tonight.`, `今晚会收富豪税，大约 ${usd(E.taxBill(s))}。`) : ''}</p>${E.taxBill(s) && s.tax.in === 1 && s.cash < E.taxBill(s) ? `<p class="warn">${L('Not enough cash for the tax. Your index bet or stocks are sold, then a part of your company.', '现金不够交税，会自动卖大盘指数和股票，再不够就从你的公司拿钱。')}</p>` : ''}
        ${vivBed() ? `<button class="btn" data-act="bed-viv">${L(`Answer Vivian`, `回复 Vivian`)}</button>` : ''}<button class="btn${vivBed() ? ' line2' : ''}" data-act="next-sure">${vivBed() ? L(`Sleep without answering`, `不回复，直接睡`) : L('Sleep', '确定睡觉')}</button>
        <button class="btn line2" data-act="close-pop">${L('Not yet', '还没')}</button>` });
    }
    const x = E.nextDay(s), did = x.ok && x.report.auto; if (did) { played('auto-food', did.ate.length); played('auto-habit', Object.values(did.did).reduce((a, b) => a + b, 0)); }
    if (!x.ok) return toast(x.msg);
    Sound.play('sleep');
    save(); // the screen behind is redrawn when the reveal ends, so it cannot spoil the result
    if (s.peer && (s.peer.own || s.peer.buys.length)) peerSync(); if (mkOn && (s.co || s.mk && s.mk.id)) mkSync();
    if (sheet.open) sheet.close();
    const from = view;
    go('home'); Room.zoom(false); // the night always starts and ends in the room
    if (from !== 'home') Room.put(from === 'pc' ? 'pc' : 'door');
    Room.sleep(() => { reveal(x.report); if (x.report.turn) show(climPop(x.report.turn)); missionPops(x.report.missions); morning(); askPower(); if (x.report.mort && x.report.mort.paid && !x.report.mort.left) paidOff(true); });
  }

  function newRun() {
    dropQueue();
    if (pop.open) pop.close();
    if (sheet.open) sheet.close();
    go('home');
    try { localStorage.removeItem(LOST); } catch (e) { /* nothing kept */ }
    const { me, ach, wear } = s; s = TEST ? testGame() : E.newGame(freshSeed()); if (me) s.me = me; if (ach) s.ach = ach; if (wear) s.wear = wear; // the same person in the same clothes, a new run. Achievements stay
    save(); draw(); window.scrollTo(0, 0); intro(() => { if (!s.me) askMe(); askPower(); });
  }
  /* ---------- who you are: a name and a look ---------- */
  let look = 'm';
  function askMe() {
    look = s.me ? s.me.look : 'm';
    const one = (k, w) => `<button type="button" class="look is-${k}" data-act="pick-look" data-k="${k}" aria-pressed="${k === look}"><svg viewBox="-34 98 68 114" aria-hidden="true">${HERO}</svg>${w}</button>`;
    show({ html: `<p class="who">${L('WHO ARE YOU', '你是谁')}</p><h2>${s.me ? L('Change your name or look', '改名或改造型') : L('What should I call you?', '我该怎么称呼你？')}</h2>
      <div class="looks">${one('m', L('Man', '男'))}${one('f', L('Woman', '女'))}</div>
      <label for="me-name">${L(`Your name, ${E.NAME_MAX} letters at most`, `你的名字，最多 ${E.NAME_MAX} 个字`)}</label><input id="me-name" maxlength="24" autocomplete="off" enterkeyhint="done" value="${s.me ? esc(s.me.name) : ''}">
      <p class="soft" style="font-size:14px">${L('The owner of the game can see this name. Once you sign in it is also public on the rich list (you can leave it). Do not use your real name.', '后台会看到你的游戏名。登录后，富豪榜会公开这个名字（可以退出）。请不要用真名。')}</p><button class="btn" data-act="save-me">${L('Done', '好了')}</button>${s.me ? `<button class="btn line2" data-act="close-pop">${L('Cancel', '取消')}</button>` : ''}` });
  }
  // A new player sees the film, gives a name, then follows the arrow. Somebody who has played before starts at once.
  function intro(then) {
    if (s.me || !E.playing(s) || s.day > 1) { if (then) then(); return; }
    Opening.play({ langs: TONGUES.map(x => [x[0], { yue: '廣', tw: '繁', cn: '简', en: 'EN' }[x[0]]]), login: canSave && !signedIn(),
      onLang: k => { try { localStorage.setItem('system-game-lang', k); sessionStorage.setItem('system-game-hello', '1'); } catch (e) { return; } save(); leaving = true; location.reload(); },
      onLogin: () => { Opening.stop(); acts['acct-in'](); }, done: () => { s.did.coach = 1; save(); draw(); if (then) then(); coach.start(); } });
  }

  /* ---------- taps ---------- */
  let hadCash = 0; // your cash when you tapped: more or less of it now decides the sound
  function after(r, okMsg) {
    if (!r.ok) { Sound.play('no'); return toast(r.msg); }
    Sound.play(s.cash > hadCash ? 'coin' : s.cash < hadCash ? 'pay' : 'ok'); save(); draw();
    if (okMsg && !(r.missions && r.missions.length)) toast(okMsg);
    if (s.phase === 'won' && sheet.open) sheet.close();
    missionPops(r.missions);
  }
  // The game changed to a new version while you were out: back to the same place, once. Closed by now: the street in front of it
  window.SG_SCENE = () => { try { sessionStorage.setItem('system-game-scene', JSON.stringify([view, view === 'shop' ? shopAt === 'intv' ? 'bank' : shopAt : view === 'map' ? Town.at : '', storey, Date.now()])); } catch (e) { /* starts in the room */ } };
  function backTo() {
    let x = null; try { x = JSON.parse(sessionStorage.getItem('system-game-scene')); sessionStorage.removeItem('system-game-scene'); } catch (e) { /* starts in the room */ }
    if (!Array.isArray(x) || Date.now() - x[3] > 60000 || !E.playing(s)) return; const [v, to, n] = x;
    try {
      if (v === 'shop' && SHOPS[to] && !noEntry(to)) { shopAt = to; storey = to === 'exch' && (n === 1 || E.floorOpen(s, n)) ? n : 1; go('shop'); drawRoom(); Town.put(to); inside().put('door'); }
      else if (v === 'map' || v === 'shop') { go('map'); drawRoom(); Town.put(Town.at === to || document.querySelector(`#town [data-to="${CSS.escape(String(to))}"]`) ? to : homeSpot()); }
    } catch (e) { go('home'); drawRoom(); Room.put('mid'); }
  }
  const coach = Coach({ s: () => s, place: () => shopAt, E, home: () => homeSpot(), view: () => view, save: () => save(), en: () => lang === 'en', busy: () => Room.busy || !!document.querySelector('#room.sleep') });
  function goHome() { const from = view === 'pc' ? 'pc' : 'door'; go('home'); drawRoom(); Room.put(from); Room.walk('mid'); news(); }
  // Daytime in chapter 2: nothing can be traded at home, so nobody ends the day by accident.
  const shutBox = () => `<div class="shutbox"><p class="who">${L('MARKET CLOSED', '美股还没开市')}</p><p>${L('It opens in the evening. The bank and the cafe are open now.', '晚上才开。现在银行和茶餐厅开着。')}</p><button type="button" class="btn go" data-act="to-evening">${L('Wait until evening', '等到晚上')}<small>${L('Only the cafe stays open', '只有茶餐厅还开着')}</small></button></div>`;
  const acts = {
    'next-chapter': () => { pop.close(); setTimeout(news); },
    'open-fund': () => { if (pop.open) pop.close(); if (view === 'map') return toast(L('Use your computer at home, or go to the bank in the daytime.', '回家用电脑，或白天去银行。')); fMix = s.fund ? s.fund.mix.slice() : fMix; openWith(fundSheet); },
    'fund-mix': d => { fMix = C.mixes.find(x => x.id === d.k).mix.slice(); fWas = null; draw(); },
    'fund-own': () => { if (fOpen || !isMix(fMix)) { fOpen = false; if (!isMix(fMix)) fMix = (s.fund && isMix(s.fund.mix) ? s.fund.mix : C.mixes[0].mix).slice(); } else fOpen = true; fWas = null; draw(); },
    'fund-step': d => { // always adds up to 100%: the biggest other one gives, the safest other one takes
      const i = +d.i, up = +d.d > 0, was = fMix.slice(), rest = fMix.map((v, k) => k).filter(k => k !== i), j = up ? rest.reduce((a, k) => fMix[k] > fMix[a] ? k : a) : rest[0];
      if (up ? fMix[i] >= 100 : fMix[i] <= 0) return; fMix[i] += up ? 10 : -10; fMix[j] += up ? -10 : 10; fWas = was; draw();
    },
    'fund-save': () => after(E.fundMix(s, fMix), L('Mix changed', '组合改好了')),
    'fund-put': d => after(E.fundPut(s, fMix, +d.n), L('Put in ', '投入 ') + usd(+d.n)),
    'fund-take': d => after(E.fundTake(s, +d.n), L('Taken out: ', '拿回 ') + usd(+d.n)),
    'to-evening': () => show({ html: `<p class="who">${L('MARKET CLOSED', '美股还没开市')}</p><h2>${L('Skip to the evening?', '直接到晚上？')}</h2><p>${s.today.worked ? L('You have worked today. The bank will close. The other shops stay open.', '你今天上过班了。银行会关门，其他店照常营业。') : L('You have not worked today. There is no work at night, so there is no pay today. The other shops stay open.', '你今天还没上班。晚上没班上，今天就没工资。其他店照常营业。')}</p><button class="btn line2" data-act="close-pop">${L('Stay in the daytime', '留在白天')}</button><button class="btn" data-act="evening-sure">${L('Go to the evening', '确定到晚上')}</button>` }),
    'evening-sure': () => { pop.close(); const r = E.toEvening(s); after(r, L('The market is open.', '开市了。')); if (r.ok && sheet.open) openWith(openSheet); },
    'open-index': () => toPc(() => openWith(indexSheet)),
    'gear': d => { gearX = { t: d.t, x: +d.k }; reopen(); },
    'open-trade': d => toPc(() => openWith(tradeSheet(d.t))),
    'open-skills': () => openWith(skillSheet),
    'open-invest': () => openWith(investSheet), 'open-debt': (d, b) => openWith(s.phase === 'free' && !s.debt && b.id === 'debt' ? investSheet : debtSheet),
    'plan-amount': d => { typed = d.n; $('plan-own').value = typed; planNotes(); },
    'ask-invest': d => { const n = typedMoney(), r = E.invest(E.parse(E.serialize(s)), d.id, n); if (r.ok) show({ html: planPaper(C.plans.find(x => x.id === d.id), n) }); else toast(r.msg); },
    'invest': d => {
      const n = +d.n, r = E.invest(s, d.id, n); if (r.ok) stamp(); else pop.close();
      if (r.ok) typed = '';
      after(r, L(`${usd(n)} locked in: `, `已投入 ${usd(n)}：`) + planName(d.id));
    },
    'ask-break': d => { const x = s.plans[+d.i]; if (x) show({ html: `<h2>${L('Break this deposit?', '提早拿回这笔定期存款？')}</h2><p class="num">${L(`You get ${usd(x.amount)} back today, without the profit. If you wait until day ${x.day}, the profit is ${usd(Math.round(x.amount * (x.v ? C.plans[0].win : C.plans[0].was[0])))}.`, `今天拿回 ${usd(x.amount)}，没有利息。等到第 ${x.day} 天，就有 ${usd(Math.round(x.amount * (x.v ? C.plans[0].win : C.plans[0].was[0])))} 利息。`)}</p><button class="btn" data-act="close-pop">${L('Keep it', '继续放着')}</button><button class="btn line2" data-act="break-plan" data-i="${+d.i}">${L('Take it out', '拿回本金')}</button>` }); },
    'break-plan': d => { const gw = E.grade(s), r = E.breakPlan(s, +d.i); pop.close(); after(r, r.ok ? L(`${usd(r.got)} is back in your cash.`, `${usd(r.got)} 已经回到现金。`) + (gw !== E.grade(s) ? L(` Credit rating ${gw} → ${E.grade(s)}.`, `信用评级 ${gw} → ${E.grade(s)}。`) : '') : ''); },
    'close-sheet': () => sheet.close(), 'web-home': () => { sheet.close(); window.scrollTo(0, 0); }, 'web-out': () => { if (sheet.open) sheet.close(); goHome(); },
    'web-jump': d => { const e = $(d.id), top = document.querySelector('#web .wurl').getBoundingClientRect().bottom; window.scrollTo({ top: e.getBoundingClientRect().top + window.scrollY - top - 8, behavior: calm ? 'auto' : 'smooth' }); },
    'close-pop': () => pop.close(),
    'next': () => { if (!pop.open) goNext(false); },
    'next-sure': () => { pop.close(); goNext(true); },
    'sell-rent': () => { const r = E.sellForRent(s); pop.close(); if (!r.ok) return toast(r.msg); goNext(true); missionPops(r.missions); },
    'use-pc': () => Room.walk('pc', () => { if (!s.power.on) return acts['open-power'](); go('pc'); drawRoom(); }),
    'co-pick': d => { const k = $('co-name'); if (k) coPick.name = k.value; if (d.k === 'kind') coKeep(d.v); else coPick[d.k] = +d.v; draw(); },
    'co-start': async () => { if (mkReady()) try { const h = Math.ceil(+await cloud.market('wait', {}) / 3600); if (h > 0) return toast(L(`You closed two funds. The next one can start in ${h} hours.`, `你已结束过两只基金，还要等 ${h} 小时才能开新的。`)); } catch (e) { /* not known: go on */ } if (!$('co-name') || !coPick.kind) return; const r = E.coStart(s, coPick.kind, coPick.part, $('co-name').value.trim() || firmShort(coPick.kind)); if (!r.ok) return toast(tr(r.msg)); played('co-start:' + coPick.kind); coPick.name = ''; coKeep(''); save(); draw(); openViv(); toast(L(`New contact: Vivian`, `新联系人：Vivian`)); },
    'co-list': () => { const r = E.coList(s, coPick.sell, coPick.price); if (!r.ok) return toast(tr(r.msg)); save(); draw(); openViv(); },
    'croc-call': crocCall,
    'lift': d => { const n = +d.n; pop.close(); if (!E.floorOpen(s, n) || n === storey || Shop.busy) return; played('lift:' + n); Shop.ride(() => { storey = n; drawRoom(); Shop.put(n === 1 ? 'l' : 'door'); }); },
    'hall-move': d => { const r = E.hallMove(s, d.k, d.who); coDid(r, L('The price moved ', '股价动了 ') + coPct(r.move || 0)); },
    'hall-dine': d => { const r = E.dine(s, +d.i); coDid(r, L('+1 favour', '人情 +1')); if (r.ok && r.ask) { sheet.close(); show({ html: askPop() }); } },
    'hall-ask': d => { const r = E.hallAsk(s, !!d.y); pop.close(); coDid(r, d.y ? L('+1 favour. Watchdog +25%', '人情 +1，监管注意 +25%') : L('You said no', '你推了它')); },
    'hall-use': d => coDid(E.useFav(s, +d.i), L('Done. One favour less.', '好了。人情 −1。')),
    'fund-go': fundPlay, 'fund-test': fundTry, 'fund-up': () => { sheet.close(); if (storey === 2) return openWith(deskSheet); Shop.ride(() => { storey = 2; drawRoom(); Shop.put('door'); }); },
    'fund-name': d => { if (!d.go) { show({ html: namePop() }); const i = $('fund-newname'); if (i) i.focus(); return; } const x = E.cleanName(($('fund-newname') || {}).value); if (!x || x === s.co.name) return toast(L('Type a new name first.', '先输入新名称。'));
      if ((mk.funds || []).some(f => !f.mine && f.firm.trim().toLowerCase() === x.toLowerCase())) return toast(L('Another company has that name.', '已经有人用这个名称。'));
      const r = E.fundName(s, x); pop.close(); mkSync(); coDid(r, r.ok ? L(`Your company is now ${x}`, `公司改名为「${x}」`) : ''); },
    'fund-kind': d => { if (!d.k) return show({ html: kindPop() }); const r = E.fundKind(s, d.k); pop.close(); mkSync(); coDid(r, r.ok ? L(`Now a ${tr(firmOf(d.k).name).toLowerCase()}`, `现在是${tr(firmOf(d.k).name)}`) : ''); },
    'fund-add': () => { const r = E.fundAdd(s, picked['fund-add']); mkSync(); coDid(r, r.ok ? L(`Added ${usd(r.cash)} of your own`, `自己加了 ${usd(r.cash)}`) : ''); }, 'team-price': () => { pop.close(); openWith(priceSheet); }, 'team-news': () => { pop.close(); openWith(newsSheet); },
    ...peerActs, ...mkActs, ...opt.acts, ...dt.acts, ...live.acts, ...here.acts, ...lotto.acts, 'clim-info': () => show({ html: climInfo() }), ...hold.acts, 'hold-open': d => { const go = () => hold.open(d.k, d.id); return d.k === 't' || d.k === 'idx' ? toPc(go) : go(); }, 'lot-open': () => { if (pop.open) pop.close(); openWith(lotSheet); lotto.sync(); }, 'co-buyers': () => openWith(buyerSheet), 'co-desk': () => openWith(coSheet),
    'co-sell': d => { coName(); const r = E.coSell(s, +d.i); if (r.ok) mkSync(); coDid(r, r.ok ? L(`Sold ${r.n}% for ${usd(r.cash)}`, `卖了 ${r.n}%，收到 ${usd(r.cash)}`) : ''); },
    'co-cash': d => { const r = E.coCash(s, +d.n); if (r.ok) { Sound.play('coin'); mkSync(); } coDid(r, r.ok ? L(`Took out ${usd(r.cash)}`, `拿走了 ${usd(r.cash)}`) : ''); },
    'co-haggle': d => { const r = E.coHaggle(s, +d.i); coDid(r, r.up ? L('"Fine. A bit more."', '“好吧，加一点点。”') : L('The buyer left.', '客人走了。')); },
    'co-quit': d => { const c = s.co; if (!c) return; if (!d.sure) return show({ html: `<p class="who">${esc(c.name)}</p><h2>${L('Sell all of it now?', '真的马上卖掉？')}</h2><p class="num">${L(`You get ${usd(Math.floor(E.coValue(s) * E.coPays(s)))}, ${p100(1 - E.coPays(s))} under the price. A new company is possible in ${E.T.co.rest} days.`, `${usd(Math.floor(E.coValue(s) * E.coPays(s)))}（−${p100(1 - E.coPays(s))}）。要等 ${E.T.co.rest} 天才能再开新公司。`)}</p><button type="button" class="btn" data-act="close-pop">${L('Keep it', '留着')}</button><button type="button" class="btn line2" data-act="co-quit" data-sure="1">${L('Sell it all', '卖掉')}</button>` }); pop.close(); coName(); coDid(E.coQuit(s)); },
    'meet-pal': () => { const r = E.meetPal(s); if (!r.ok) return toast(tr(r.msg)); save(); draw(); pop.close(); palPop(); },
    'sleuth': d => called(E.sleuth(s, d.t)), 'dodge': () => called(E.dodge(s)), 'hire-aide': () => called(E.aide(s)), 'hire-law': () => called(E.lawyer(s)), 'hire-books': () => called(E.books(s)),
    'open-tax': () => openWith(taxPage), 'open-power': () => s.power.on ? openWith(powerPage) : show({ html: powerPaper() }), // no power yet: the contract to sign
    'sign-power': () => { const r = E.signPower(s); if (!r.ok) return toast(r.msg); stamp(L('GLIMMER LABS · GLM', '微光实验室 · GLM'), L('POWER ON', '已通电')); after(r); },
    'no-power': () => { s.power.asked = true; save(); pop.close(); draw(); toast(L('No power. Tap the computer to sign any day.', '没电用。随时按电脑都可以补签。')); },
    'use-bed': () => goNext(false),
    'span': d => { span = +d.n; drawPerf(); if (whoOpen()) { draw(); const b = sheet.querySelector('.spans [aria-pressed=true]'); if (b) b.focus({ preventScroll: true }); } },
    'src-week': d => { srcWeek = +d.m; reopen(); },
    'src-rule': d => { srcRule = +d.v; reopen(); },
    'src-side': d => { srcSide = d.k; reopen(); },
    'bank-part': d => { bankPart = d.v; openWith(bankSheet); }, 'browse-bank': () => { paper = null; srcWeek = null; bankPart = 'ring'; openWith(bankSheet); }, paper: d => { paper = +d.m; openWith(bankSheet); },
    'bank-app': d => {
      if (!E.canLogin(s)) return show({ html: `<h2>${L('The bank app', '银行软件')}</h2><p>${E.learned(s) ? L('Only for staff. You need a job at the bank to log in.', '员工专用。要在银行上班才能登录。') : L(`Staff can log in from ${C.desk.ranks[1]}. You read charts there with MA, MACD and RSI.`, `银行升到“${tr(C.desk.ranks[1])}”就能登录。里面看得到 MA、MACD 和 RSI 图表。`)}</p><button class="btn" data-act="close-pop">${L('OK', '知道')}</button>` });
      if (!s.did.app) { s.did.app = true; save(); draw(); } if (d.t === 'IDX' || E.COMPANIES.includes(d.t)) appKey = d.t;
      shiftEnd = null; if (bankIn === s.day) { E.readInside(s); E.readWire(s); save(); draw(); } openWith(bankApp); sheet.scrollTop = 0;
    },
    'desk-skin': d => { deskSkin = document.body.dataset.desk = d.id; try { localStorage.setItem('system-game-deskskin', d.id); } catch (e) { /* lasts until reload */ } document.querySelectorAll('.dskins button').forEach(b => b.setAttribute('aria-pressed', b.dataset.id === d.id)); },
    'bank-login': () => { bankIn = s.day; E.readInside(s); E.readWire(s); save(); draw(); sheet.scrollTop = 0; },
    'app-ticket': () => { appOpen = !appOpen; draw(); },
    'app-key': d => { appKey = d.t; draw(); },
    'call-src': d => called(E.meet(s, +d.i)),
    'desk-tab': d => { deskTab = +d.i; draw(); const b = sheet.querySelector('.dtabs [aria-selected=true]'); if (b) b.focus({ preventScroll: true }); },
    'desk-tool': d => {
      deskOn[d.k] = !deskSee(d.k);
      try { localStorage.setItem('system-game-desk2', JSON.stringify(deskOn)); } catch (e) {}
      drew = deskOn[d.k] ? d.k : ''; draw(); drew = '';
    },
    'chart-sw': d => { if (!E.knows(s, d.k)) return toast(L(`Reach ${C.desk.ranks[E.TOOLAT[d.k]]} at the bank to learn this.`, `银行升到“${tr(C.desk.ranks[E.TOOLAT[d.k]])}”就会用。`)); chartOn[d.k] = !chartOn[d.k]; try { localStorage.setItem('system-game-charts2', JSON.stringify(chartOn)); } catch (e) {} drew = chartOn[d.k] ? d.k : ''; draw(); drew = ''; },
    'browse-soon': d => openWith(() => { const [, url, title, text, art] = SOON[d.id](); return site(`<div class="soon"><svg viewBox="0 0 320 150" aria-hidden="true"><path d="M0 0h320v150H0z" fill="#2b2f3b"/><path d="M0 134h320v16H0z" fill="#1d2029"/>${art}<path d="M148 88v-9a12 12 0 0 1 24 0v9" fill="none" stroke="#fff" stroke-width="5"/><path d="M140 88h40v30h-40z" fill="#ffd93b"/><path d="M160 98v9" stroke="#15161c" stroke-width="5" stroke-linecap="round"/></svg><h2>${title}</h2><p class="soft">${text}</p></div>`, url); }),
    'sound': () => { Sound.flip(); draw(); toast(Sound.on ? L('Sound is on', '音效已打开') : L('Sound is off', '音效已关掉')); },
    'dark': () => { // a white page turns black with the rest, and back. A colour you picked stays.
      dark = !dark; document.body.dataset.dark = +dark; try { localStorage.setItem('system-game-dark', +dark); } catch (e) { /* lasts until reload */ }
      E.tally(s, 'switch'); save();
      if (skin === (dark ? 'white' : 'black')) setSkin(dark ? 'black' : 'white');
      draw();
    },
    'skin': d => { setSkin(d.id); drawRoom(); toast(L('Page colour: ', '网页底色：') + L(...SKINS.find(x => x[0] === skin).slice(2))); },
    'ach-group': d => { achAt = d.k; const x = sheet.querySelector('.achg'), at = x ? x.scrollLeft : 0; reopen(); const y = sheet.querySelector('.achg'), on = y && y.querySelector('[aria-pressed="true"]'); if (y) { y.scrollLeft = at; y.scrollLeft += Math.max(0, on.getBoundingClientRect().right - y.getBoundingClientRect().right + 60) - Math.max(0, y.getBoundingClientRect().left - on.getBoundingClientRect().left + 60); } },
    'open-ach': () => { openWith(achSheet); askCups(); },
    'browse-wear': () => { sure = ''; fitOn = null; fitAt = 'top'; openWith(wearSheet); },
    'wear-tab': d => { sure = ''; fitAt = d.k; fitOn = null; reopen(); },
    'wear-pick': d => { // tap to try on, tap again to take it off. Everything else you are trying stays on
      const x = E.wearOf(d.id); sure = ''; fitOn = d.id; crossOff = [];
      if (x.place) { /* only to look at */ } else if (fitTry[x.slot] === x.id) { delete fitTry[x.slot]; fitOn = null; } else if (s.wear.on[x.slot] === x.id) delete fitTry[x.slot]; else fitTry[x.slot] = x.id; reopen(); },
    'sole-pick': d => { // a material you own goes on at once; a new one is tried on and goes on the bill
      crossOff = []; const was = s.wear.on.sole;
      if (!d.id) { delete fitTry.sole; if (was) E.useWear(s, was); } else if (E.hasWear(s, d.id)) { delete fitTry.sole; if (was !== d.id) E.useWear(s, d.id); } else if (fitTry.sole === d.id) delete fitTry.sole; else fitTry.sole = d.id;
      getDressed(); save(); reopen(); },
    'wear-off': d => { delete fitTry[d.k]; fitOn = null; reopen(); },
    'open-bill': () => { crossOff = []; if (fitNew().length) show({ html: fitBill() }); },
    'bill-cut': d => { crossOff = crossOff.includes(d.id) ? crossOff.filter(id => id !== d.id) : [...crossOff, d.id]; const at = pop.scrollTop; pop.innerHTML = fitBill(); pop.scrollTop = at; const b = pop.querySelector(`.billrow[data-id="${d.id}"]`); if (b) b.focus({ preventScroll: true }); },
    'bill-pay': () => {
      const l = fitPaid(); if (!l.length || E.canWear(s) || fitSum(l) > s.cash) return; const sum = fitSum(l); let n = 0, r = null;
      for (const id of l) { r = E.buyWear(s, id, fitHue[id]); if (!r.ok) break; n++; delete fitHue[id]; }
      for (const id of Object.values(fitTry)) if (E.hasWear(s, id) && s.wear.on[E.wearOf(id).slot] !== id) E.useWear(s, id); // from your own wardrobe, tried on with the rest
      played('wear-buy', n); fitTry = {}; crossOff = []; pop.close(); wearDone(r, L(`Paid ${usd(sum)}. ${n} new ${n === 1 ? 'thing' : 'things'} on you.`, `付了 ${usd(sum)}，${n} 件新东西立刻穿上。`)); },
    'wear-hue': d => { const n = +d.n; if (E.hasWear(s, d.id)) { delete fitHue[d.id]; const r = E.dyeWear(s, d.id, n); if (r.ok) { getDressed(); save(); sendLook(); } } else fitHue[d.id] = n; reopen(); },
    'wear-on': d => { const x = E.wearOf(d.id); delete fitTry[x.slot]; const off = s.wear.on[x.slot] === x.id; wearDone(E.useWear(s, d.id), ['talk', 'bub'].includes(x.slot) ? off ? L('Not using it now.', '已经不用了。') : L('Using: ', '使用中：') + tr(x.name) : off ? L('Taken off.', '脱下了。') : L('Looking good: ', '穿上了：') + tr(x.name)); },
    'browse-rides': () => { sure = ''; openWith(rideSheet); },
    'closet-tap': d => { const x = E.wearOf(d.id), at = [...sheet.querySelectorAll('.hangs')].map(n => n.scrollLeft); requestAnimationFrame(() => sheet.querySelectorAll('.hangs').forEach((n, i) => { n.scrollLeft = at[i] || 0; })); // the rails stay where you pushed them
      if (E.hasWear(s, d.id)) { delete fitTry[x.slot]; return acts['wear-on'](d); } if (fitTry[x.slot] === d.id) delete fitTry[x.slot]; else fitTry[x.slot] = d.id; crossOff = crossOff.filter(k => k !== d.id); reopen(); },
    'bay': d => { if (d.k === 'buy') { sure = ''; ridePick = d.id; return openWith(rideSheet); } if (d.k === 'gift') { if (!s.rides.off && s.rides.use) rideDone(E.useRide(s, '')); return; } rideDone(E.useRide(s, s.rides.use === d.id ? '' : d.id)); },
    'ride-old': () => { sure = ''; ridePick = s.rides.use || s.rides.own[0]; openSheet && openWith(rideSheet); },
    'ride-pick': d => { sure = ''; ridePick = d.id; reopen(); },
    'ride-buy': d => { if (sure !== d.id) { sure = d.id; return reopen(); } rideDone(E.buyRide(s, d.id), L('Yours: ', '到手：') + tr(E.rideOf(d.id).name)); },
    'ride-loan': d => { if (sure !== d.id + '+') { sure = d.id + '+'; return reopen(); } rideDone(E.buyRide(s, d.id, true), L('Yours, on credit: ', '贷款到手：') + tr(E.rideOf(d.id).name)); },
    'ride-clear': d => rideDone(E.clearRide(s, d.id), L('Loan paid off.', '车贷还清。')),
    'ride-gift': () => { if (sure !== 'gift') { sure = 'gift'; return reopen(); } rideDone(E.returnGift(s), L('The car is gone. No more bills for it.', '车子退掉了，以后不用再付。')); },
    'ride-sell': d => { if (sure !== d.id) { sure = d.id; return reopen(); } rideDone(E.sellRide(s, d.id), L('Sold: ', '卖了：') + tr(E.rideOf(d.id).name)); },
    'ride-use': d => rideDone(E.useRide(s, d.id)), 'ride-fix': () => rideDone(E.fixRides(s), L('Paid. Your vehicles are back.', '付清了。车子可以开了。')),
    'browse-homes': () => { viewing = null; dealing = false; openWith(agentSheet); },
    'open-lives': () => openWith(livesSheet),
    'to-life': async d => { const n = +d.n; if (n === SLOT || !(n >= 1 && n <= LIVES) || !(open('life' + n) || peekLife(n))) return; save(); if (sync && online.user) await Promise.race([sync.push(), new Promise(f => setTimeout(f, 2500))]); if (leaving) return; if (!peekLife(n) && !far[n] && n === 2 && google && !signedIn()) return; leaving = true; try { if (far[n] && !localStorage.getItem(keyOf(n))) localStorage.setItem(keyOf(n), far[n]); localStorage.setItem('system-game-slot', n); sessionStorage.removeItem(VIEW); } catch (e) { leaving = false; return; } location.reload(); },
    'open-routine': () => { auto = null; openWith(lifeSheet); const x = $('routine'); if (x) sheet.scrollTop += x.getBoundingClientRect().top - sheet.getBoundingClientRect().top - 12 - (sheet.querySelector('.head') || { offsetHeight: 0 }).offsetHeight; },
    'open-life': () => { auto = null; openWith(lifeSheet); },
    'auto-step': d => { auto[d.k] = Math.max(0, Math.min(E.T.traitDay, auto[d.k] + +d.d)); draw(); },
    'auto-save': () => after(E.setAuto(s, auto), L('Saved. Starts tonight.', '保存了，今晚开始。')),
    'auto-stop': () => { const r = E.setAuto(s, null); auto = null; after(r, L('Routine stopped', '日常停了')); },
    'apps-edit': () => { Apps.edit(!Apps.on); reopen(); }, 'apps-reset': () => { Apps.reset(); reopen(); },
    'open-phone': () => { Apps.edit(false); onPhone = true; openWith(phoneSheet); },
    'open-viv': openViv, 'news-pick': d => { const r = E.newsPick(s, +d.i); if (!r.ok) return toast(tr(r.msg)); save(); draw(); openViv(); Sound.play(r.move < 0 ? 'bad' : 'good'); }, 'bed-viv': () => { pop.close(); openViv(); }, 'exch-start': () => { pop.close(); openWith(coSheet); }, 'co-answer': d => { const r = E.coAnswer(s, !!d.y); if (!r.ok) return toast(tr(r.msg)); save(); draw(); openViv(); Sound.play(r.moved < 0 && r.k === 'tv' ? 'bad' : 'coin'); },
    'phone-chat': () => { chat.who = null; chatGo(); }, 'chat-back': () => { chat.who = null; chat.msgs = null; chatGo(); }, 'chat-with': d => { chat.who = d.k; chat.msgs = null; chat.draft = ''; chatGo(); },
    'chat-adding': () => { const now = sheet.querySelector('.addf'); chat.adding = !(now && now.getAttribute('aria-expanded') === 'true'); reopen(); if (chat.adding && matchMedia('(pointer: fine)').matches && $('chat-add')) $('chat-add').focus(); },
    'chat-start': async () => { try { if (await cloud.chat('agree', { p_yes: true }) !== true) throw 0; localStorage.setItem(CHAT, account.user.id); } catch (e) { return toast(L('No connection. Try again later.', '连不上线，晚点再试。')); } chat.list = null; chatGo(); },
    'chat-copy': async () => { try { await navigator.clipboard.writeText(chat.code); toast(L('Copied. Send it to your friend.', '复制了，传给朋友吧。')); } catch (e) { toast(chat.code); } },
    'chat-add': () => { const code = $('chat-add').value.trim().toUpperCase(); if (!/^[A-Z0-9]{6}$/.test(code)) return toast(L('A code has 6 letters or numbers.', '号码是 6 个英文字母或数字。')); chatDo('add', { p_code: code }, r => { chat.add = ''; $('chat-add') && ($('chat-add').value = ''); toast(r === 'friends' ? L('You are friends now.', '你们是朋友了。') : L('Asked. Wait for a yes.', '已经问了，等对方答应。')); }); },
    'chat-yes': d => chatDo('add', { p_code: d.k }, () => toast(L('You are friends now.', '你们是朋友了。'))), 'chat-no': d => chatDo('remove', { p_code: d.k, p_block: false }), 'chat-block': d => chatDo('remove', { p_code: d.k, p_block: true }, () => { chat.who = null; pop.close(); chat.blocked = null; toast(L('Blocked. You can undo it at the bottom of Messages.', '已拉黑。在消息页最底可以解除。')); }),
    'chat-blocked': () => { chat.blkOpen = !chat.blkOpen; reopen(); }, 'chat-unblock': d => chatDo('unblock', { p_code: d.k }, () => { chat.blocked = null; toast(L('Unblocked. Add them again to be friends.', '已解除。要再做朋友，请重新加一次。')); }),
    'chat-gone': d => chatDo('remove', { p_code: d.k, p_block: false }, () => { chat.who = null; pop.close(); }),
    'chat-more': () => { const f = chat.list.find(f => f.code === chat.who); show({ html: `<p class="who">${esc(f.name)}</p><h2>${L('Remove this friend?', '删除这个朋友？')}</h2><p>${L('All your messages are deleted for both of you.', '你们所有消息，两边都会删除。')}</p><button class="btn" data-act="chat-gone" data-k="${esc(f.code)}">${L('Remove', '删除')}</button><button class="btn line2" data-act="chat-block" data-k="${esc(f.code)}">${L('Remove and block', '删除和封锁')}</button><button class="btn line2" data-act="close-pop">${L('Keep', '不删')}</button>` }); },
    'chat-send': () => { const body = $('chat-in').value.trim(), who = chat.who; if (!body) return $('chat-in').focus(); chatDo('send', { p_code: who, p_body: body }, () => { chat.draft = ''; if ($('chat-in')) { $('chat-in').value = ''; $('chat-in').focus(); } }); },
    'phone-food': () => openWith(deliverySheet), 'phone-lab': () => { labGot = null; openWith(labSheet); }, 'lab-go': labGo, 'phone-calls': () => openWith(callSheet), 'phone-rich': () => { openWith(richSheet); loadBoard(); loadPages(); },
    'order': d => { const x = foodOf(d.id), gain = riderGain(x), r = E.order(s, d.id); if (!r.ok) return toast(tr(r.msg)); after(r, [L('Delivered', '外卖到了') + L(': ', '：') + tr(x.name), r.free ? L('Free', '免费') : '-' + usd(r.price), gain].join(L('. ', '。'))); },
    'cafe-chat': () => { sheet.close(); SHOPS.cafe.talk(); },
    'eat': d => {
      const x = foodOf(d.id), gain = riderGain(x), r = E.eat(s, d.id); if (!r.ok) return toast(tr(r.msg));
      sheet.close(); const got = r.missions; r.missions = got.filter(m => !m.daily); after(r); const done = [dailyLine(got), tr(x.name), '-' + usd(r.price), gain, foodWord(), gained(r.train), ...r.gains.map(gained)].filter(Boolean).join(L('. ', '。'));
      const ups = () => [r.train, ...r.gains].filter((t, i, a) => t && t.up && a.findIndex(x => x && x.up && x.k === t.k) === i).forEach(titleUp);
      if (eatAt === 'cafe') { SHOPS.cafe.talk(`<p class="num">${done}</p>`); return ups(); }
      Room.use(eatAt, k => { toast(k ? L('Cooking.', '在煮了。') : done); if (!k) ups(); });
    },
    'use-thing': d => {
      if (d.to === 'closet') return Room.walk('closet', () => { fitTry = {}; crossOff = []; fitOn = null; openWith(closetSheet); });
      if (d.to === 'garage') return Room.walk('garage', () => openWith(garageSheet));
      if (d.to === 'tv' && !s.power.on) return Room.walk('tv', acts['open-power']);
      if (s.phase === 'free' && (d.to === 'cook' || d.to === 'bar')) return Room.walk(d.to, () => { eatAt = d.to; openWith(foodSheet); });
      if (s.phase === 'free' && E.HABITS.includes(d.to) && !d.go) return Room.walk(d.to, () => { habitAt = d.to; openWith(habitSheet); });
      if (E.takesHour(s, d.to)) {
        if (!E.hoursLeft(s) && E.tired(s)) return toast(L('You are tired: 2 activities less today. A delivery brings your energy back.', '你累了，今天少了 2 项活动。叫外卖补体力吧。'));
        if (!E.hoursLeft(s)) return toast(L('No activities left today. Sleep first.', '今天的活动做完了，睡醒再说吧。'));
        if (!d.sure && !E.noShift(s) && E.hoursLeft(s) === E.T.shiftHours) return show({ html: `<p class="who">${L('TIME', '时间')}</p><h2>${L('Skip work today?', '今天不上班？')}</h2><p>${L(`You have ${E.T.shiftHours} activities left, just enough for a shift. Use one here and there is no work today.`, `你只剩 ${E.T.shiftHours} 项活动，刚好够上一班。用掉一项，今天就不能上班。`)}</p><button class="btn" data-act="close-pop">${L('Keep it for work', '留着去上班')}</button><button class="btn line2" data-act="use-sure" data-to="${d.to}">${L('Skip work', '不上班')}</button>` });
      }
      const x = THINGS[d.to](), t = E.train(s, d.to), list = E.deed(s, 'use-' + d.to), extra = dailyLine(list); if (t || list.length) save(); const g0 = gained(t), g = extra && g0 ? extra + L('. ', '。') + g0 : extra || g0; if (g) { draw(); missionPops(list.filter(m => !m.daily)); }
      if (g) return Room.use(d.to, () => { toast((g ? g + (E.HABITS.includes(d.to) ? L(`. ${E.hoursLeft(s)} activities left today. `, `，今天还可以做 ${E.hoursLeft(s)} 项活动。`) + BODYSAY(d.to) : L('. ', '。') + BODYSAY(d.to)) : '') + x[1 + s.day % (x.length - 1)]); titleUp(t); });
      Room.use(d.to, k => toast(k ? L('Water on, noodles in.', '烧水，下面。') : x[1 + s.day % (x.length - 1)]));
    },
    'use-sure': d => { pop.close(); acts['use-thing']({ to: d.to, sure: true, go: true }); },
    'do-habit': d => { sheet.close(); acts['use-thing']({ to: d.to, go: true }); },
    'use-door': () => Room.walk('door', () => { go('map'); drawRoom(); Town.put(homeSpot()); }),
    'visit': d => d.to === 'exch' && !E.coOpen(s) ? show({ html: exchSign() }) : Town.walk(d.to, () => {
      if (d.to === homeSpot()) return goHome();
      if (d.to === 'rent') return toast(L('You used to live here. Someone else pays the rent now.', '你以前住在这里。现在换别人交房租。'));
      if (isLent(d.to)) { shopAt = d.to; storey = 1; go('shop'); drawRoom(); Shop.put('door'); return; }
      const flat = C.homes.find(x => x.id === d.to);
      if (flat) return toast(L(`${flat.name}: ${usd(flat.price * 100)}. Buy it from the agent at HOM Homes to get in.`, `${homeName(flat.id)}：${usd(flat.price * 100)}。先去 HOM 地产找中介买了才能进。`));
      if (E.night(s) && SHUTS.includes(d.to)) return toast(L('Closed for the night. Come back in the daytime.', '晚上关门了。明天白天再来。'));
      if (d.to === 'glm' && s.phase !== 'free') return toast(L('Glimmer Labs sells only to people without debt. Clear it first.', '实验室不卖东西给欠钱的人。先还清债务。'));
      if (d.to === 'bank' && s.phase !== 'free') return toast(L('The bank does not serve people in debt. Clear it first.', '银行不接待欠钱的人。先还清债务。'));
      shopAt = d.to; storey = 1; go('shop'); drawRoom(); inside().put('door'); if (shopAt === 'exch') exchHello(); if (shopAt === 'bank' && !s.job && !s.did.ivg && !s.did.coach) { s.did.coach = 5; save(); coach.start(); } else if (shopAt === 'bank' && s.job && !s.desk.best && !s.did.coach && !s.did.seat) { s.did.coach = 8; save(); coach.start(); }
    }),
    'shop-use': d => {
      const me = SHOPS[shopKey()]; if (d.to !== 'door' && !me[d.to]) return; // nobody stands there
      if (shopAt === 'bank' && /^(d|r|c|o|t\d)$/.test(d.to) && !E.access(s, d.to[0] === 't' ? 'd' : d.to)) return Bank.walk('rco'.includes(d.to) && E.access(s, 'd') ? d.to + '-door' : 'gate', () => toast(lockedWhy(d.to[0] === 't' ? 'd' : d.to)));
      inside().walk(d.to, () => d.to === 'door' && !me.door ? acts['leave-pc']() : me[d.to]());
    },
    'leave-pc': () => { if (view !== 'shop') return goHome(); go('map'); drawRoom(); Town.put(shopAt === 'intv' ? 'bank' : shopAt); },
    'work': () => { const r = E.work(s); after(r, r.ok && L('Shift done: +', '下班了：+') + usd(r.pay)); if (r.ok && r.up) brdUp(r.up); },
    'desk-start': () => { shiftEnd = null; deskTab = 0; after(E.startShift(s)); },
    'desk-set': d => after(E.setDesk(s, +d.i, +d.d)),
    'desk-size': d => after(E.setSize(s, +d.i, +d.n)),
    'desk-stop': d => after(E.setStop(s, +d.i, +d.v, d.take === '1')),
    'desk-next': () => deskGo(E.deskNext(s)),
    flash: d => deskGo(E.flashPick(s, d.k)),
    'start-trial': () => { shiftEnd = null; const r = E.startTrial(s); after(r); if (r.ok) acts['iv-room'](); },
    'iv-room': () => { if (pop.open) pop.close(); if (sheet.open) sheet.close(); shopAt = 'intv'; storey = 1; go('shop'); drawRoom(); Interview.put('door'); },
    'iv-home': () => { shiftEnd = null; if (sheet.open) sheet.close(); goHome(); },
    'iv-hall': () => { shiftEnd = null; sheet.close(); shopAt = 'bank'; storey = 1; go('shop'); drawRoom(); Bank.put('gate'); if (!s.did.coach) { s.did.coach = 8; save(); coach.start(); } },
    ...lessons.acts,
    'iv-ask': d => { const r = E.meet(s, +d.i); if (!r.ok) return toast(r.msg); Sound.play('ok'); save(); drawRoom(); draw(); deed('talk-mate'); },
    'iv-try': () => { tests.start(); openWith(tests.practice); }, 'iv-show': () => { tests.show(); Sound.play('good'); draw(); sheet.scrollTop = 0; }, 'iv-tried': () => { s.did.ivtry = true; save(); tests.start(); openWith(jobSheet); },
    'iv-start': () => { tests.start(); shiftEnd = null; if (s.did.coach === 5) { coach.passed(5); delete s.did.coach; s.did.ivg = true; } after(E.startShift(s)); sheet.scrollTop = 0; },
    'iv-pick': d => { const r = E.setDesk(s, +d.i, +d.d); if (!r.ok) return toast(r.msg); tests.set(+d.i, +d.d); Sound.play('ok'); save(); draw(); sheet.scrollTop = 0; }, 'iv-tpick': d => { tests.set(+d.i, +d.d); Sound.play('ok'); draw(); sheet.scrollTop = 0; },
    'iv-tab': d => { if (sheet.querySelector('.ivlist')) tests.back(+d.i); else tests.tab(+d.i); draw(); }, 'iv-back': d => { tests.back(+d.i); draw(); },
    'todo': () => show({ html: todoPop() }),
    'to-bank': () => { pop.close(); s.did.coach = 5; save(); coach.start(); },
    'home-view': d => { viewing = d.id || null; openWith(agentSheet); },
    'see-agent': () => { // in the shop: over to the desk. From anywhere else: the way there
      const there = view === 'shop' && shopAt === 'agent';
      pop.close(); sheet.close(); if (there) return acts['shop-use']({ to: 'b' });
      if (view !== 'map') { const from = view === 'shop' ? shopAt === 'intv' ? 'bank' : shopAt : homeSpot(); go('map'); drawRoom(); Town.put(from); } acts.visit({ to: 'agent' });
    },
    'to-site': () => { pop.close(); dealing = true; viewing = null; openWith(agentSheet); },
    'old-home': d => { keepOld = !!d.k; draw(); },
    'buy-let': d => { if (!dealing) return; const r = E.buyLet(s, d.id); after(r, r.ok && L('Yours. The first rent comes tomorrow morning.', '买了。明天早上开始有租金收。')); },
    'sell-let': d => dealing && after(E.sellLet(s, d.id), L('Sold', '卖掉')),
    'ask-move': d => { if (!dealing || !s.lets.includes(d.id)) return; const old = homeName(s.home), to = homeName(d.id), left = E.homeValue(s) - (s.mort ? s.mort.loan : 0);
      show({ html: `<h2>${L(`Move to the ${to}?`, `搬去${to}？`)}</h2><p class="num">${d.k ? L(`The ${old} gets a tenant and pays you ${usd(E.letPay(s, s.home))} a day.`, `${old}会出租，每天收 ${usd(E.letPay(s, s.home))}。`) : L(`The ${old} is sold. You get ${usd(left)} in cash.`, `${old}会卖掉，你收到 ${usd(left)} 现金。`)}</p><p class="num">${L(`The tenant of the ${to} moves out, so its rent of ${usd(E.letPay(s, d.id))} a day stops.`, `${to}的租客会搬走，每天少收 ${usd(E.letPay(s, d.id))} 房租。`)}</p>${s.home === 'peak' ? `<p>${L(`You leave the pool, the piano${E.gift(s) ? ' and the free sports car' : ''} behind.`, `游泳池${E.gift(s) ? '、钢琴和送的那台跑车' : '和钢琴'}就没有了。`)}</p>` : ''}<button class="btn" data-act="do-move" data-id="${d.id}" data-k="${d.k || ''}">${L('Move', '搬')}</button><button class="btn line2" data-act="close-pop">${L('Stay here', '先不搬')}</button>` }); },
    'do-move': d => { if (!dealing) return; const r = E.moveHome(s, d.id, !!d.k); pop.close(); if (!r.ok) return toast(tr(r.msg)); viewing = null; sheet.close(); after(r, L(`Welcome to the ${homeName(s.home)}`, `搬进${homeName(s.home)}了`)); goHome(); },
    'ask-refi': () => { const html = refiPaper(); if (html) show({ html }); },
    'refinance': () => { const r = E.refinance(s); if (r.ok) stamp(); else pop.close(); after(r, L('Your interest is lower now', '利率降低了')); },
    'home-part': d => { part1 = d.k; draw(); },
    'buy-home': d => { if (!dealing) return; const r = E.buyHome(s, d.id, +d.n, keepOld && !!s.home && !s.mort); if (!r.ok) return toast(r.msg); viewing = null; part1 = 'least'; keepOld = false; sheet.close(); after(r); goHome(); if (s.mort) show({ html: movedIn() }); else paidOff(true); },
    'pay-loan': d => { const r = E.payLoan(s, +d.n); after(r, L('Paid ', '还了 ') + usd(+d.n)); if (r.ok) paidOff(true); },
    'answer': () => show({ html: answerPop() }),
    'portal-buy': () => { if (sure !== 'portal') { sure = 'portal'; return draw(); } sure = ''; const r = E.buyPortal(s); after(r, r.ok && L('It is yours. Look for the glowing button.', '传送门是你的了。找找画面上发光的按钮。')); if (r.ok) { Sound.play('portal'); drawGate(); if (sheet.open) reopen(); } },
    'portal-open': () => { if (gating) return; if (sheet.open) sheet.close(); show({ html: gatePanel() }); }, 'portal-go': d => gateGo(d.to),
    'gear-one': d => { gearAt = d.k; pop.close(); sheet.open ? draw() : openWith(gearSheet); }, 'gear-buy': d => { const r = E.buyGear(s, d.k, d.t); after(r, r.ok && (d.k === 'clock' ? L(`Today is ${E.T.gear.clock.hours} hours longer`, `今天长了 ${E.T.gear.clock.hours} 个小时`) : d.k === 'spray' ? L('In your bag', '放进包包了') : L('The ball has spoken', '水晶球开口了'))); },
    'spray': () => { const r = E.useSpray(s); if (r.ok && pop.open && pop.querySelector('.answer')) { pop.innerHTML = answerPop(); pop.scrollTop = 0; } after(r, r.ok && L('Psst.', '嘘——')); },
    'choose': d => { const r = E.choose(s, +d.i); if (r.ok && pop.open && pop.querySelector('.answer')) { pop.innerHTML = answerPop(); pop.scrollTop = 0; } after(r); },
    'buy': d => atPc() && after(E.buy(s, d.t, +d.n, xOf(d.t)), L('Bought ' + shares(+d.n) + ' of ' + d.t, '买了 ' + shares(+d.n) + ' ' + d.t)),
    'short': d => atPc() && after(E.short(s, d.t, +d.n), L('Shorted ' + shares(+d.n) + ' of ' + d.t, '做空了 ' + shares(+d.n) + ' ' + d.t)),
    'idx-dir': d => { iDir = +d.k; draw(); },
    'idx-open': d => atPc() && after(E.idxOpen(s, iDir, iLev, +d.n), L('Bought the index', '买了大盘指数')),
    'idx-close': () => { if (!atPc()) return; const from = s.cash, r = E.idxClose(s), to = s.cash; after(r); if (r.ok) cashIn(r.profit, from, to); },
    'close-all': () => { if (!atPc()) return; const own = E.TICKERS.filter(t => s.pos[t]).concat(s.idx ? 'IDX' : []), gain = paperGain();
      show({ html: `<p class="who">${L('CLOSE ALL', '全部平仓')}</p><h2>${L(own.length === 1 ? 'Close 1 position?' : `Close all ${own.length} positions?`, `平掉 ${own.length} 个仓位？`)}</h2><p class="num">${own.map(t => t === 'IDX' ? L('Market index', '大盘指数') : t).join(L(', ', '、'))}<br>${L('Cash back: ', '收回现金：')}<b>${usd(own.reduce((a, t) => a + (t === 'IDX' ? E.idxValue(s) : E.posValue(s, t)), 0))}</b><br>${L('Profit or loss: ', '盈亏：')}<b>${signed(gain)}</b></p><button class="btn" data-act="close-all-sure">${L('Close all', '全部平仓')}</button><button class="btn line2" data-act="close-pop">${L('Keep them', '先不平仓')}</button>` }); },
    'close-all-sure': () => { pop.close(); if (!atPc()) return; const from = s.cash, r = E.closeAll(s), to = s.cash; after(r); if (r.ok) cashIn(r.profit, from, to); },
    'sell': d => { if (!atPc()) return; const from = s.cash, r = E.close(s, d.t, +d.n), to = s.cash; after(r); if (r.ok) cashIn(r.profit, from, to); },
    'more-all': (d, b) => { for (const k of b.previousElementSibling.querySelectorAll('.five > *')) k.classList.add('shown'); b.remove(); },
    'more-ten': (d, b) => { const x = b.previousElementSibling, box = x.matches('.ten') ? x : x.querySelector('.ten'), n = (+box.dataset.n || 10) + 10; box.dataset.n = n; [...box.children].forEach((k, i) => k.classList.toggle('shown', i < n)); const left = box.children.length - n; if (left > 0) b.textContent = b.textContent.replace(/\d+/, left); else b.remove(); },
    'part-step': (d, b) => { const x = b.closest('.sellbar'); setPart(x, sellN.n + +d.n); },
    'part-need': (d, b) => setPart(b.closest('.sellbar'), +d.n),
    'nudge': (d, b) => { const box = b.closest('.amount'); (box.matches('.cash') ? setCash : setAmount)(box, +box.querySelector('.range').value + +d.n); },
    'repay': d => after(E.repay(s, +d.n), L('Paid ', '还了 ') + usd(+d.n)),
    'repay-own': () => {
      const x = $('pay-own').value.replace(/[$,\s]/g, '');
      if (!/^\d+$/.test(x) || +x < 1) return toast(L('Type a whole number, like 135.', '输入整数，例如 135。'));
      after(E.repay(s, +x * 100), L('Paid $', '还了 $') + int(+x));
    },
    'set-eye': d => after(E.setEye(s, d.t)),
    'cap-up': d => { if (capNext(d.w)) show({ html: capPop(d.w) }); }, 'cap-go': () => { pop.close(); acts.upgrade({ k: 'nerve' }); },
    'go-skill': d => { if (pop.open) pop.close(); openWith(skillSheet); const el = [...sheet.querySelectorAll('.skill')].find(x => x.querySelector(`[data-act="upgrade"][data-k="${d.k}"]`)); if (el) el.scrollIntoView({ block: 'center' }); },
    'due-pay': () => { pop.close(); acts['open-debt'](); }, 'due-off': () => { s.did.nodue = true; save(); pop.close(); },
    'upgrade': d => { const old = d.k === 'instinct' && !s.skills.instinct ? Object.fromEntries(E.known3(s).map(t => [t, E.analyst(s, t)])) : null, r = E.upgrade(s, d.k), v = s.skills[d.k], name = tr(C.skills[d.k].name); after(r, milestone(v) ? '' : L(`${name}: level ${v}`, `${name}升到 ${v} 级`)); if (r.ok && old) noMoreAnalysts(old); else if (r.ok && milestone(v)) levelUp(name, v, whatOf(d.k, v)); if (r.ok) shortOpen(d.k, v); },
    'ten-say': d => tenSaid(d.id, +d.i), 'ten-up': d => { const r = E.upFree(s, d.k), v = s.skills[d.k], name = tr(C.skills[d.k].name); after(r, r.ok && !milestone(v) ? L(`${name}: level ${v}`, `${name}升到 ${v} 级`) : ''); if (r.ok && milestone(v)) levelUp(name, v, whatOf(d.k, v)); if (r.ok) shortOpen(d.k, v); },
    'open-acct': () => openWith(acctSheet),
    'acct-in': async () => { save(); if (await sync.signIn() === false) toast(L('No connection. Try again later.', '连不上网，晚点再试。')); },
    'acct-push': () => sync.push(), 'acct-choose': () => { sheet.close(); sync.choose(); },
    'acct-out': async () => { save(); if (!await sync.signOut()) toast(L('Not signed out: your last progress is not online yet.', '不能退出登录：你最新的进度还没存到网上。')); },
    'two-look': d => { two.k = d.k; drawTwo(); const b = pop.querySelector('.tworuns [aria-checked="true"]'); if (b) b.focus(); },
    'pick-run': () => { const f = askDone; askDone = null; pop.close(); if (f) f(two.k); },
    'open-me': askMe,
    'board-tab': d => { boardPick = d.k; mk.firmAsk = false; drawBoard(); if (d.k === 'firm') { if (mkSee()) mkSync(); } else loadBoard(); },
    'board-ask': () => ruOf() ? s.me ? show({ html: `<p class="who">${L('RICHEST PLAYERS', '排行榜')}</p><h2>${L('Show yourself to everybody?', '让所有人看到你？')}</h2><p>${L('Everybody can see: ', '人人都会看到：')}<b>${esc(s.me.name)}</b>${L(', your total worth and your day.', '、你的总身家，和玩到第几天。')}${pagesOn ? L(' Also your page: your look and clothes, the last 30 days as a chart, home, ride, job, company and achievements. You can hide the page in Settings.', '还有你的个人页：造型、最近 30 天走势图、家、车、职位、公司和成就。个人页可以在“设置”藏起来。') : ''}</p>${held() ? '' : `<p><b>${L(`One account has one life on the list. Life ${heldBy()} goes off it, and this one takes its place.`, `每个账户只能有一个人生上榜。按“上榜”后，人生 ${heldBy()} 会下榜，换成现在这个。`)}</b></p>`}<p>${L('Never your Google name or email. You can leave at any time.', '不会看到你的 Google 名字和电子邮件。你随时可以退出。')}</p><button class="btn" data-act="board-join">${L('Put me on it', '上榜')}</button><button class="btn line2" data-act="close-pop">${L('No', '不上榜')}</button>` }) : askMe() : openWith(acctSheet),
    'board-join': async () => {
      pop.close(); s.me.page = true; const r = await joinBoard(); if (r === true) { return toast(L('You are on it.', '上榜了。')); }
      toast(r.status === 422 ? L('Please pick another name first.', '这个名字不能用，先改一个。') : L('That did not work. Try again later.', '上不了榜，晚点再试。'));
    },
    'mk-boss': d => { const from = mkOpen() ? null : openSheet; richWho = 'f' + d.id; whoFrom = from && from.of !== whoSheet && sheet.open ? from.of : null; openWith(whoSheet); loadPages(!pages); }, 'who-back': () => { if (whoFrom) openWith(whoFrom); else { openWith(mkSheet); mkSync(); } }, 'lamp-set': async d => { if (pop.open) pop.close(); try { await cloud.market('light', { p_yes: !!d.v }); mk.lampMe = d.v ? 'yes' : 'no'; lampGet(true); if (whoOpen()) reopen(); } catch (e) { toast(L('No connection. Try again later.', '连不上线，请稍后再试。')); } },
    'who-fund': d => { openWith(mkSheet); mk.pick = d.id; reopen(); mkSync(); }, 'rich-who': d => { richWho = d.k; openWith(whoSheet); if (mkOn && Date.now() - (mk.at || 0) > 20000) mkSync().then(() => { if (whoOpen()) { reopen(); readAll(sheet); } }); if (d.k[0] === 'p') loadPages(); }, 'bond-add': bondAdd,
    'page-show': () => setPage(!s.me.page), 'page-yes': () => pop.close(), 'page-no': () => { s.me.page = false; save(); pop.close(); draw(); },
    'board-no': () => { s.me.show = false; save(); pop.close(); drawBoard(); },
    'board-leave': async () => { try { await rcOf().leave(); } catch (e) { return toast(L('No connection. Try again later.', '连不上网，晚点再试。')); } s.me.show = false; delete s.me.page; boardSent = ''; save(); await loadBoard(true); if (sheet.open) sheet.close(); toast(L('You are off it.', '退出了。')); },
    'pick-look': d => { look = d.k; for (const b of pop.querySelectorAll('.look')) b.setAttribute('aria-pressed', b.dataset.k === look); },
    'save-me': () => { const name = E.cleanName($('me-name').value); if (!name) { $('me-name').focus(); return toast(L('Type a name first.', '先输入名字。')); } s.me = { ...s.me, name, look }; save(); draw(); pop.close(); sendLook(); },
    'take-code': () => { if (!arriving.me && s.me) arriving.me = s.me; s = arriving; save(); try { sessionStorage.removeItem(VIEW); } catch (e) { /* starts in the room */ } location.reload(); },
    'boss-phone': () => { boss.who = null; openWith(bossSheet); bossLoad(); loadBoard(true); },
    'boss-name': d => { const p = boss.all.find(p => p.g && p.g.me && p.g.me.name === d.n); if (!p) return toast(L('No online save under this name.', '找不到这个名字的在线存档。')); acts['boss-who']({ k: p.key }); },
    'boss-paper': d => { boss.page = d.v; openWith(bossSheet); },
    'open-boss': () => { const f = () => { boss.who = null; openWith(bossSheet); bossLoad(); }; if (!s.power.on) return f(); if (sheet.open && view !== 'pc') sheet.close(); toPc(f); }, 'boss-life': d => { boss.life2 = d.n === '2'; srcWeek = null; boss.week = null; openWith(bossSheet); }, 'boss-who': d => { srcWeek = null; boss.life2 = false; boss.who = d.k; boss.part = 'sum'; boss.week = null; openWith(bossSheet); }, 'boss-back': () => { boss.who = null; openWith(bossSheet); }, 'boss-load': () => bossLoad(), 'boss-tab': d => { boss.tab = d.v; openWith(bossSheet); }, 'boss-week': d => { boss.week = +d.m; openWith(bossSheet); }, 'boss-part': d => { boss.part = d.v; openWith(bossSheet); },
    'open-settings': () => openWith(settingsSheet), 'open-keys': () => Keys.open(), 'ask-wipe': d => show({ html: wipePop(d.k, false) }),
    'ask-wipe-2': d => { pop.close(); show({ html: wipePop(d.k, true) }); },
    'wipe-go': async d => { const box = $('wipe-day'); if (!box || box.value.trim() !== String(s.day)) return; pop.close(); if (d.k === 'run') return newRun(); toast(await sync.removeOnline() ? L('Deleted.', '删除了。') : L('Not deleted. Try again.', '删除不了，再试一次。')); if (sheet.open && openSheet === settingsSheet) draw(); },
    'new-run': newRun,
    'lang': () => show({ html: `<h2>${L('Language', '语言')}</h2>${tongues()}<button class="btn line2" data-act="close-pop">${L('Close', '关闭')}</button>` }),
    'set-lang': d => { // the save stays the same, only the words change
      const old = lang, hello = pop.open && pop.querySelector('.hello'); if (d.k === old) return hello ? 0 : pop.close();
      try { localStorage.setItem('system-game-lang', d.k); } catch (e) { return; } // nowhere to remember it
      if ([old, d.k].some(k => k === 'tw' || k === 'cn')) { save(); leaving = true; try { if (hello) sessionStorage.setItem('system-game-hello', '1'); } catch (e) { /* no greeting */ } return location.reload(); } // another copy of the words
      lang = d.k; draw(); if (!pop.open) return; if (!hello) return pop.close(); pop.close();
    },
    'keep': () => { E.keepPlaying(s); save(); draw(); pop.close(); chapterTwo(); }
  };
  document.addEventListener('click', e => {
    // On the way: another place turns you around at once, everything else waits. Nothing makes you jump there, or a car, shoes and a home near the bank would be worth nothing. Only waiting (sleep, a lift) can be cut short
    const way = [Town, inside(), Room].find(x => x.busy && x.at !== 'mid' && x.box().classList.contains('walking')); if (way) { const q = e.target.closest('[data-act]'), act = q && !q.disabled && q.dataset.act; if (act && way !== Room && act === (way === Town ? 'visit' : 'shop-use') && q.dataset.to !== way.at) { Sound.play('tap'); acts[act](q.dataset, q); } else if (act) toast(L('On the way', '正在走，快到了')); return; }
    if (Town.busy) return Town.skip();
    if (inside().busy) return inside().skip();
    if (Room.busy) { // a tap during a walk skips to the end of it. Walking back to the middle never eats the tap.
      const back = Room.at === 'mid';
      Room.skip();
      if (!back) return;
    }
    const b = e.target.closest('[data-act]');
    if (b && !b.disabled && acts[b.dataset.act]) { hadCash = s.cash; Sound.begin(); Sound.play('tap'); try { acts[b.dataset.act](b.dataset, b); } finally { Sound.end(); } }
  });

  document.addEventListener('input', e => { if (e.target.id === 'wipe-day') $('wipe-go').disabled = e.target.value.trim() !== String(s.day); if (e.target.id === 'chat-in') chat.draft = e.target.value; if (e.target.id === 'chat-add') chat.add = e.target.value; });
  document.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.isComposing && e.target.id === 'me-name') { e.preventDefault(); return acts['save-me'](); }
    if (e.key === 'Enter' && !e.isComposing && (e.target.id === 'chat-in' || e.target.id === 'chat-add')) { e.preventDefault(); return played(e.target.id === 'chat-in' ? 'chat-send' : 'chat-add'), acts[e.target.id === 'chat-in' ? 'chat-send' : 'chat-add'](); }
  });
  // Another tab saved: follow it, so two tabs cannot overwrite each other.
  window.addEventListener('storage', e => {
    if (e.key !== KEY && e.key !== null) return;
    const other = E.parse(read() || '');
    if (!other) return;
    s = other; dropQueue();
    if (pop.open) pop.close();
    if (sheet.open) sheet.close();
    draw();
  });

  /* ---------- start ---------- */
  const raw = read(), newRunYet = g => g.day === 1 && g.phase === 'play' && g.cash === E.T.startCash && !g.done.length;
  s = raw ? E.parse(raw) : null;
  // A save this page cannot read is never thrown away. Often the page is an old copy the browser kept: get the new one, once.
  if (raw && !s) {
    try { localStorage.setItem(LOST, raw); localStorage.removeItem(KEY + '-account'); } catch (e) { /* full */ } // without the account note, a new run can never replace the online copy
    let again = false; try { again = /^http/.test(location.protocol) && !sessionStorage.getItem('system-game-again'); sessionStorage.setItem('system-game-again', '1'); } catch (e) { again = false; }
    if (again) { leaving = true; Promise.allSettled([...document.scripts].map(x => x.src).filter(Boolean).concat(location.href.split('#')[0]).map(u => fetch(u, { cache: 'reload' }))).then(() => location.reload()); return; }
  } else if (raw) { // readable again: put it back, over a run that never started or an earlier day of the same run
    let old = null; try { old = E.parse(localStorage.getItem(LOST) || ''); } catch (e) { /* none */ }
    if (old && !newRunYet(s) && !(old.seed === s.seed && old.day > s.day)) { try { localStorage.removeItem(LOST); } catch (e) { /* later */ } }
    else if (old) { s = old; try { localStorage.removeItem(LOST); localStorage.removeItem(KEY + '-account'); } catch (e) { /* later */ } save(); }
  }
  if (s) medal(E.awards(s)); // what an old save already reached
  if (s) {
    lessons.due(); // notes what you know already
    if (view === 'pc' && !s.power.on) go('home');
    draw(); if (view === 'pc') Room.put('pc'); backTo();
    if (!E.playing(s)) show({ html: summary(s.phase === 'won') });
    chapterTwo(); news();
    try { sessionStorage.removeItem('system-game-hello'); } catch (e) { /* no greeting */ }
    if (!s.me && E.playing(s)) { if (fromGoogle) toast(L('Getting your progress', '正在读取你的进度')); else intro(askMe); } // back from Google: the name may be online already
    if ((!fromGoogle || s.me) && !Opening.on) askPower(); coach.start();
  } else {
    if (TEST) { s = testGame(); save(); draw(); return toast(L('Test game: first day at the bank', '测试局：银行第一天上班')); }
    s = E.newGame(freshSeed()); save(); draw(); intro(() => { askMe(); askPower(); });
    if (raw) toast(L('Your save could not be read. A copy is kept. New run started.', '读不到你的存档，已经留下一份。暂时开新的一局。'));
  }
  // Opened from a "move your progress" link
  const arrive = () => { if (!/^#s=./.test(location.hash)) return; const c = location.hash; history.replaceState(null, '', location.pathname + location.search); dropQueue(); if (pop.open) pop.close(); fromCode(c).then(askLoad); };
  window.addEventListener('hashchange', arrive); arrive();
  startAccount();
  welcome();
  let touched = Date.now();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) welcome(); });
  document.addEventListener('pointerdown', () => { const now = Date.now(); if (now - touched > E.T.offMin * 36e5) welcome(); touched = now; }, true); // left open and not touched counts as away too
})();
