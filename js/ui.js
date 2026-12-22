/* Screen code. Reads the game, draws it, sends taps to the engine. */
(function () {
  const E = Engine, C = E.C, KEY = 'system-game-v1';
  const $ = id => document.getElementById(id);
  const sheet = $('sheet'), pop = $('pop'), toastEl = $('toast');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let s, openSheet = null, saveWarned = false, lang = 'yue';
  try { lang = localStorage.getItem('system-game-lang') || lang; } catch (e) { /* keep Cantonese */ }

  /* ---------- language ---------- */
  const L = (en, yue) => lang === 'yue' ? yue : en;                 // words written in this file
  const tr = x => lang === 'yue' && SG_YUE.map[x] || x;             // words from content.js and engine.js
  const sayWhy = x => tr(x).replace(/^Needs Silver Tongue (\d)$/, (m, n) => L(m, '要口才 ' + n + ' 級'));
  const BUTTONS = { 'Buy 1': '買 1 股', 'Buy half': '買一半', 'Buy max': '買到盡', 'Sell half': '賣一半', 'Sell all': '全部賣', 'Short 1': '沽空 1 股', 'Short half': '沽空一半', 'Short max': '沽空到盡', 'Close half': '平一半', 'Close all': '全部平倉', 'Pay $100': '還 $100', 'Pay $1,000': '還 $1,000', 'Pay half': '還一半' };

  /* ---------- words and numbers ---------- */
  const esc = x => String(x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const int = n => n.toLocaleString('en-US');
  const usd = c => (c < 0 ? '-$' : '$') + int(Math.floor(Math.abs(c) / 100));
  const price = c => '$' + (c / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const signed = c => (c > 0 ? '+' : c < 0 ? '-' : '') + (Math.abs(c) < 10000 ? price(Math.abs(c)) : usd(Math.abs(c)));
  const cls = n => n > 0 ? 'up' : n < 0 ? 'down' : '';
  const pct = (a, b) => { const v = (b / a - 1) * 100; return (v > 0 ? '▲ ' : v < 0 ? '▼ ' : '') + Math.abs(v).toFixed(1) + '%'; };
  const days = n => n === 1 ? L('tonight', '今晚') : L('in ' + n + ' days', n + ' 日後');
  const shares = n => int(n) + L(n === 1 ? ' share' : ' shares', ' 股');

  /* ---------- saving ---------- */
  let leaving = false; // the page is about to load another save: this one must not write over it
  function save() {
    if (leaving) return;
    try { localStorage.setItem(KEY, E.serialize(s)); if (sync) sync.changed(); }
    catch (e) { if (!saveWarned) { saveWarned = true; toast(L('This browser blocks saving. Progress will be lost.', '呢個瀏覽器唔俾存檔。進度會冇咗。')); } }
  }
  /* ---------- Google sign-in: the same progress on every device ---------- */
  const canSign = !!(window.ONLINE_TEST || ONLINE.url) && /^http/.test(location.protocol) && window.top === window;
  let sync = null, cloud = null, account = { state: 'guest', user: null, savedAt: null }, askDone = null;
  const saveWords = () => ({ saved: L('Saved online', '進度已經存上網'), waiting: L('Saving soon', '就快存上網'), offline: L('Not saved online. It will try again.', '未存到上網，陣間會再試'), choose: L('Two runs. Pick one.', '有兩局，要揀一局') })[account.state] || '';
  function drawAccount() { const b = $('acct'); b.hidden = !canSign; if (canSign) b.innerHTML = account.user ? `${L('Signed in', '已登入')}<small>${saveWords()}</small>` : `${L('Sign in with Google', '用 Google 登入')}<small>${L('Same progress on your phone and computer', '電話同電腦自動同一個進度')}</small>`; }
  const acctSheet = () => account.user ? head(L('Your account', '你個帳戶'), esc(account.user.name)) + `<p><b>${saveWords()}</b></p>${account.state === 'choose' ? `<button type="button" class="btn" style="width:100%" data-act="acct-choose">${L('Pick one', '揀一局')}</button>` : account.state === 'offline' || account.state === 'waiting' ? `<button type="button" class="btn" style="width:100%" data-act="acct-push">${L('Save now', '即刻存')}</button>` : ''}
    <p>${L('Sign in with the same Google account on your other device, and you go on from here.', '喺另一部機用同一個 Google 帳戶登入，就會由呢度繼續。')}</p><button type="button" class="btn line2" style="width:100%;margin-top:8px" data-act="acct-out">${L('Sign out', '登出')}</button>
    <button type="button" class="btn line2" style="width:100%;margin-top:8px" data-act="ask-forget">${L('Delete my online save and account', '刪除網上存檔同帳戶')}</button>`
    : head(L('Sign in with Google', '用 Google 登入')) + `<p>${L('Your progress is saved online. Phone and computer follow each other.', '進度會存上網，電話同電腦會自動跟住。')}</p><p class="fine" style="margin:0 0 12px">${L('Google will show a long address ending in supabase.co. That is normal. It is where the game keeps your progress.', '等陣 Google 會顯示一串 supabase.co 網址。正常㗎，係遊戲存進度嘅地方。')}</p><button type="button" class="btn" style="width:100%" data-act="acct-in">${L('Go to Google', '去 Google 登入')}</button>
    <p class="soft" style="margin-top:12px">${L('Kept online: your game, and the name, email and picture address of your Google account. Only you can open your save. You can delete it all here at any time.', '網上會存：你嘅遊戲進度，同你 Google 帳戶嘅名、電郵同頭像網址。你個存檔淨係你自己開到，隨時可以喺度刪走。')} <a href="privacy.html" target="_blank" rel="noopener">${L('Privacy', '私隱說明')}</a></p>`;
  // Two different runs: nothing is touched until you pick
  const pickRun = (mine, online) => new Promise(done => { askDone = done; const row = (w, x, k) => `<button class="btn${k === 'online' ? '' : ' line2'}" data-act="pick-run" data-k="${k}">${w}<small class="num">${L('Day ', '第 ')}${x.day}${L(', ', ' 日，')}${usd(x.worth)}</small></button>`;
    show({ html: `<p class="who">${L('TWO RUNS', '有兩局')}</p><h2>${L('Which one do you keep?', '留邊一局？')}</h2><p>${L('The other one will be gone.', '另一局會冇咗。')}</p>${row(L('The online one', '網上嗰局'), online, 'online')}${row(L('The one on this device', '呢部機嗰局'), mine, 'mine')}<button class="btn line2" data-act="close-pop">${L('Decide later', '遲啲先揀')}</button>`, closed: () => { askDone = null; done(null); } }); });
  function startAccount() {
    drawAccount(); if (!canSign) return;
    cloud = OnlineCloud(window.ONLINE_TEST || ONLINE, localStorage, location.origin + location.pathname);
    sync = AccountSync.create({ store: localStorage, cloud, ask: pickRun, now: Date.now, later: (f, ms) => setTimeout(f, ms), stopLater: t => clearTimeout(t),
      game: { key: KEY, info: t => { const g = E.parse(t || ''); return g ? { day: g.day, worth: E.worth(g), fresh: g.day === 1 && g.phase === 'play' && g.cash === E.T.startCash && !g.done.length } : null; } },
      onChange: a => { account = { ...a }; drawAccount(); if (sheet.open && openSheet === acctSheet) draw(); },
      onReplace: () => { leaving = true; try { sessionStorage.removeItem(VIEW); } catch (e) { /* starts in the room */ } location.reload(); } });
    cloud.back().then(ok => { if (ok === false) toast(L('The sign-in did not work. Try again.', '登入唔成功，再試一次。')); return sync.start(); });
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') sync.push(); else sync.start(); });
    window.addEventListener('online', () => sync.push());
    // Played on the phone while this page stayed open: look for newer progress when you pause, and when you come back
    let last = Date.now(); const HALF = 30 * 60000;
    document.addEventListener('pointerdown', () => { if (Date.now() - last > HALF) sync.start(); last = Date.now(); }, true);
    setInterval(() => { const quiet = Date.now() - last; if (document.visibilityState === 'visible' && quiet > 20000 && quiet < HALF) sync.start(); }, 30000);
  }
  /* Your whole save as one line of text, to carry to another phone or computer. "1" = packed small, "0" = plain. */
  const pipe = async (data, how) => new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(how)).arrayBuffer());
  async function toCode() {
    const plain = new TextEncoder().encode(E.serialize(s)), small = window.CompressionStream ? await pipe(plain, new CompressionStream('deflate-raw')) : plain;
    return (small === plain ? '0' : '1') + btoa(String.fromCharCode(...small)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  async function fromCode(text) { // a healthy game, or null
    try {
      const code = text.replace(/\s/g, '').replace(/^.*#s=/, ''), bytes = Uint8Array.from(atob(code.slice(1).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
      return E.parse(new TextDecoder().decode(code[0] === '1' ? await pipe(bytes, new DecompressionStream('deflate-raw')) : bytes));
    } catch (e) { return null; }
  }
  // The code travels inside a link to the game on the web. A copy on this computer or inside Claude links there too.
  const own = location.protocol === 'https:' && window.top === window && !/claude/.test(location.hostname), SITE = own ? location.href.replace(/[?#].*$/, '') : 'https://zoeportaljump-sketch.github.io/the-system/';
  let myCode = '', arriving = null;
  const moveSheet = () => head(L('Move your progress', '搬進度去另一部機'), L('Day ', '第 ') + s.day + L(', ', ' 日，') + usd(E.worth(s))) + `
    <h3>${L('1. On this device', '1. 呢部機')}</h3><p>${L('Copy the link and send it to yourself. Open it on the other device.', '複製條 link，傳俾自己，喺另一部機開。')}</p>
    <textarea id="code-out" rows="3" readonly aria-label="${L('Your code', '你個進度碼')}">${esc(myCode)}</textarea><button type="button" class="btn" style="width:100%;margin-top:8px" data-act="copy-code">${L('Copy', '複製')}</button>
    <h3 style="margin-top:22px">${L('2. On the other device', '2. 另一部機')}</h3><p>${L('Opening the link is enough. If the game is already open there, paste the link here and load it.', '開條 link 就得。如果嗰邊已經開咗隻遊戲，就喺下面貼上條 link，再撳載入。')}</p>
    <textarea id="code-in" rows="3" aria-label="${L('Paste a code', '貼上進度碼')}" placeholder="${L('Paste here', '喺度貼上')}"></textarea><button type="button" class="btn line2" style="width:100%;margin-top:8px" data-act="load-code">${L('Load', '載入')}</button>
    <p class="soft" style="margin-top:12px">${L('This is a copy. The two devices do not follow each other afterwards.', '呢個係複製一份。之後兩部機會各玩各，唔會自動同步。')}</p>`;
  function askLoad(g) {
    if (!g) return toast(L('That code does not work. Copy all of it again.', '呢個進度碼用唔到。試下成段再複製一次。'));
    arriving = g;
    show({ html: `<p class="who">${L('MOVE PROGRESS', '搬進度')}</p><h2>${L(`Continue from day ${g.day}?`, `由第 ${g.day} 日繼續？`)}</h2><p class="num">${L('Worth ', '身家 ')}${usd(E.worth(g))}${L('.', '。')}</p><p>${L(`The run on this device (day ${s.day}, ${usd(E.worth(s))}) will be replaced.`, `呢部機而家嗰局（第 ${s.day} 日，${usd(E.worth(s))}）會俾佢取代。`)}</p><button class="btn" data-act="take-code">${L('Load it', '載入')}</button><button class="btn line2" data-act="close-pop">${L('Keep this one', '唔使，留返呢局')}</button>` });
  }
  function read() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function freshSeed() { return Math.floor(Math.random() * 4294967296); }

  function toast(msg) {
    const el = toastEl;
    // A modal dialog hides everything outside it, so the message moves inside the open one.
    (pop.open ? pop : sheet.open ? sheet : document.body).appendChild(el);
    el.textContent = sayWhy(msg); el.classList.add('on');
    clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), 2200);
  }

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
  pop.addEventListener('cancel', e => { if (!pop.querySelector('[data-act="close-pop"]')) e.preventDefault(); });

  // Text of a daily mission. Its dollar goal was fixed in the morning.
  const dailyName = d => tr(C.daily.find(x => x.id === d.id).name).replace(/\$\{\d+\}/, '$' + int(d.target));
  function missionPops(list) {
    const day = (list || []).filter(m => m.daily);
    if (day.length) toast(L('Daily mission done: ', '每日任務完成：') + day.map(m => `${dailyName(m)} +$${int(m.reward)}`).join(L(', ', '，')));
    for (const m of list || []) {
      if (m.daily) continue;
      if (m.id === 'debt') continue; // the win screen covers it
      show({ html: `<p class="who">${L('MISSION COMPLETE', '任務完成')}</p><h2>${esc(tr(m.name))}</h2><p class="cash num">+$${m.reward}</p><button class="btn" data-act="close-pop">${L('Take it', '收錢')}</button>` });
    }
    if (s.phase === 'won') show({ html: summary(true) });
  }

  function summary(won) {
    const st = s.stats;
    const why = won ? L('The debt is gone. The voice is not.', '條數清咗。把聲仲喺度。') : L('You missed rent twice. The locks are new. The System moves on.', '你兩次冇交租。門鎖換咗。系統搵下一個。');
    return `<p class="who">${won ? L('CHAPTER 1 COMPLETE', '第一章完成') : L('RUN OVER', '呢局完咗')}</p>
      <h2>${won ? L('Debt cleared on day ' + s.end.day + '.', '第 ' + s.end.day + ' 日還清債務。') : L('Evicted on day ' + s.end.day + '.', '第 ' + s.end.day + ' 日俾人趕走。')}</h2><p>${why}</p>
      <dl class="num"><dt>${L('Left over', '剩返')}</dt><dd>${usd(s.end.worth)}</dd>
      <dt>${L('Debt left', '仲爭')}</dt><dd>${usd(s.debt)}</dd>
      <dt>${L('Most you ever had', '最高身家')}</dt><dd>${usd(st.peak)}</dd>
      <dt>${L('Trading profit', '買賣盈虧')}</dt><dd class="${cls(st.trading)}">${signed(st.trading)}</dd>
      <dt>${L('Best night', '最好一晚')}</dt><dd>${st.best ? signed(st.best) + L(' (day ' + st.bestDay + ')', '（第 ' + st.bestDay + ' 日）') : L('None', '冇')}</dd>
      <dt>${L('Worst night', '最差一晚')}</dt><dd>${st.worst ? signed(st.worst) + L(' (day ' + st.worstDay + ')', '（第 ' + st.worstDay + ' 日）') : L('None', '冇')}</dd>
      <dt>${L('Rent paid', '交咗租金')}</dt><dd>${usd(st.rentPaid)}</dd>
      <dt>${L('THR guesses right', '估中 THR')}</dt><dd>${st.guessesRight} / ${st.guesses}</dd>
      <dt>${L('Missions', '任務')}</dt><dd>${s.done.filter(x => C.missions.some(m => m.id === x)).length} / ${C.missions.length}</dd></dl>
      ${s.creator ? `<p class="soft">${L('Creator panel was used in this run.', '呢局用過創作者面板。')}</p>` : ''}
      <button class="btn" data-act="new-run">${L('New run', '開新一局')}</button>
      ${won ? `<button class="btn line2" data-act="keep">${L('Keep playing', '繼續玩')}<small>${L('Chapter 2', '第二章')}</small></button>` : ''}`;
  }

  /* ---------- two places: the room, and the computer in it ---------- */
  const VIEW = 'system-game-view';
  let view = 'home';
  try { if (sessionStorage.getItem(VIEW) === 'pc') view = 'pc'; } catch (e) { /* start in the room */ }
  // The colour behind the pages of the in-game browser. Kept on this device.
  const SKINS = [['white', '#ffffff', 'White', '白色'], ['black', '#0b0c10', 'Black', '黑色'], ['wine', '#5a1a2e', 'Wine red', '酒紅色'], ['navy', '#1c3260', 'Navy blue', '深藍色'], ['green', '#1a4a39', 'Dark green', '墨綠色']];
  let skin = 'white';
  try { skin = (SKINS.find(x => x[0] === localStorage.getItem('system-game-skin')) || SKINS[0])[0]; } catch (e) { /* white */ }
  document.body.dataset.skin = skin;
  let dark = false;
  try { dark = localStorage.getItem('system-game-dark') === '1'; } catch (e) { /* light */ }
  document.body.dataset.dark = +dark;
  const setSkin = id => { skin = document.body.dataset.skin = id; try { localStorage.setItem('system-game-skin', id); } catch (e) { /* lasts until reload */ } };
  // Web shops that are not built yet: you can look in, nothing to buy
  const LOCK = '<svg class="lock" viewBox="0 0 11 13" aria-hidden="true"><path d="M2.500 6V4a3 3 0 0 1 6 0v2" fill="none" stroke="currentColor" stroke-width="1.600"/><path d="M0 6h11v7H0z" fill="currentColor"/></svg>';
  const SOON = {
    cars: () => [L('Cars', '買車網'), L('motor-town / cars', '買車網 / 新車'), L('The showroom is locked', '車行未開門'), L('This part is not built yet. The cars are still under a sheet.', '呢度未整好。啲車仲冚住塊布。'), '<path d="M62 118q4-26 34-30 22-30 62-30t58 28q38 2 42 32z" fill="#8f98a8"/><path d="M96 88q24-4 58 0t62-2M120 72q-8 22-6 46M190 66q10 24 8 52" fill="none" stroke="#737c8d" stroke-width="3"/><circle cx="102" cy="120" r="15" fill="#23262f"/><circle cx="216" cy="120" r="15" fill="#23262f"/><circle cx="102" cy="120" r="6" fill="#c9ced8"/><circle cx="216" cy="120" r="6" fill="#c9ced8"/>'],
    clothes: () => [L('Clothes', '買衫網'), L('fit-check / clothes', '買衫網 / 新裝'), L('The clothes shop is locked', '時裝店未開門'), L('This part is not built yet. For now you own one yellow hoodie.', '呢度未整好。暫時得件黃色衫著住先。'), '<path d="M50 34h220" stroke="#8f98a8" stroke-width="5" stroke-linecap="round"/>' + [['#ffc93b', 96], ['#c8303f', 160], ['#3a86c8', 224]].map(([c, x]) => `<path d="M${x} 34v10l-20 12h40l-20-12" fill="none" stroke="#c9ced8" stroke-width="3"/><path d="M${x - 14} 54h28l20 16-10 14-8-5v45h-32V79l-8 5-10-14z" fill="${c}"/>`).join('')]
  };
  function go(to) {
    Room.mark();
    view = to;
    try { sessionStorage.setItem(VIEW, to); } catch (e) { /* only lasts until reload */ }
    document.body.className = to; window.scrollTo(0, 0);
  }
  const lookOf = id => 2 + C.homes.findIndex(x => x.id === id);
  const homeName = id => tr(C.homes.find(x => x.id === id).name);
  // Things in the homes you buy: a name, then what happens. Just for fun, no money in it.
  const THINGS = {
    cook: () => [L('Kitchen', '廚房'), L('Instant noodles, two eggs. Fine dining.', '公仔麵加雙蛋。高級餐廳級數。'), L('One fried egg on top. You earned it.', '加隻煎蛋。今日應得嘅。')],
    bath: () => [L('Bathroom', '浴室'), L('Hot water, all yours. No queue.', '有熱水，成間都係你嘅，唔使排隊。'), L('Best ideas come in the bath. This one was about lunch.', '浸浴諗到最好嘅點子。今次諗到食咩。')],
    tv: () => [L('TV', '電視'), L('A finance expert is shouting. You turn the sound off. Better.', '有個財經專家喺度嗌。你熄咗聲，好睇好多。'), L('One episode. It is now four episodes later.', '話睇一集。而家睇咗四集。')],
    air: () => [L('Balcony', '露台'), L('Sea wind. Your phone is inside. Perfect.', '海風吹吓。部手機喺屋入面。正。'), L('A ferry goes past. Someone waves. You wave back.', '有架渡輪經過。有人同你揮手，你揮返。')],
    bar: () => [L('Bar', '酒吧'), L('You make a lemon tea in a very expensive glass.', '你用隻好貴嘅杯，沖咗杯凍檸茶。'), L('Forty bottles. You drink water.', '四十支酒。你飲水。')],
    piano: () => [L('Piano', '鋼琴'), L('You play the one song you know. Twice.', '你識彈一首歌。彈咗兩次。'), L('It is out of tune. Or you are.', '唔知係部琴走音，定係你走音。')],
    pool: () => [L('Pool', '泳池'), L('You swim one length. That counts as sport.', '你游咗一個塘。當做咗運動。'), L('The whole city below, and you are in swimming goggles.', '成個城市喺腳下，而你戴住副泳鏡。')]
  };
  const homeSpot = () => s.home || 'rent', inside = () => shopAt === 'bank' ? Bank : Shop;
  const bankLocks = () => Object.fromEntries(['d', 'r', 'c'].filter(x => !E.access(s, x)).map(x => [x, L('Staff only', '職員專用')]));
  const lockedWhy = x => x === 'd' ? L('Staff only. Pass the bank test first: ask the manager.', '職員專用。考試合格先入得，去搵經理。')
    : x === 'r' ? L(`Only for the rank of ${C.desk.ranks[1]}, or Market Instinct 3.`, `要升到「${tr(C.desk.ranks[1])}」，或者市場直覺 3 級先入得。`)
    : L(`Only for the rank of ${C.desk.ranks[2]}, or Silver Tongue 3.`, `要升到「${tr(C.desk.ranks[2])}」，或者口才 3 級先入得。`);
  function drawRoom() {
    document.body.className = view;
    $('web').innerHTML = `<button type="button" aria-current="page">${L('Stocks', '股市')}</button>${s.phase === 'free' ? `<button type="button" data-act="browse-homes">${L('Nest finder', '搵屋網')}</button><button type="button" data-act="browse-bank">${L('My bank', '銀行戶口')}</button>${['cars', 'clothes'].map(x => `<button type="button" class="shutweb" data-act="browse-soon" data-id="${x}">${SOON[x]()[0]}${LOCK}</button>`).join('')}` : ''}<div class="skins" role="group" aria-label="${L('Page colour', '網頁底色')}"><b>${L('Page colour', '網頁底色')}</b>${SKINS.map(([id, c, en, yue]) => `<button type="button" data-act="skin" data-id="${id}" style="--c:${c}" aria-label="${L(en, yue)}" title="${L(en, yue)}" aria-pressed="${skin === id}"></button>`).join('')}</div>`;
    if (view === 'shop') shopAt === 'bank' ? Bank.draw(SHOPS.bank.words(), bankLocks(), E.hiding(s)) : Shop.draw(shopAt, SHOPS[shopAt].words());
    const here = homeSpot(), deed = L('Owners only', '業主專用');
    Town.draw({ words: { rent: L('Old block', '舊樓'), walkup: homeName('walkup'), sea: homeName('sea'), peak: homeName('peak'), [here]: L('Home', '屋企'), bank: L('Bank', '銀行'), cafe: L('Cafe', '茶餐廳'), agent: L('Flats', '地產舖') },
      locked: Object.fromEntries(['walkup', 'sea', 'peak'].filter(x => x !== here).map(x => [x, deed]).concat(E.night(s) ? ['bank', 'cafe', 'agent'].map(x => [x, L('Closed', '閂咗門')]) : [])), home: here, bankOpen: s.phase === 'free', night: E.night(s) });
    Room.draw({ words: { ...Object.fromEntries(Object.keys(THINGS).map(x => [x, THINGS[x]()[0]])), pc: L('Computer', '電腦'), bed: L('Sleep', '瞓覺'), door: L('Go out', '出街'), out: L('← Leave', '← 離開電腦') },
      using: view === 'pc', shut: E.shut(s), night: E.night(s), look: s.home ? lookOf(s.home) : s.phase === 'free' || s.phase === 'won' ? 1 : 0, alert: !!s.today.event && !s.today.event.done && E.playing(s), trend: s.eve ? E.made(s) - s.eve : 0 });
  }

  const researchPop = () => { const list = (title, a) => `<p style="margin:12px 0 4px"><b>${title}</b></p>` + a.slice().sort((x, y) => y.right - x.right).map(x => `<div class="row"><span>${tr(x.name)}</span><b class="num">${x.usual ? `<small class="soft">${L('usually ', '平時 ')}${Math.round(x.usual * 100)}%</small> ` : ''}${Math.round(x.right * 100)}%</b></div>`).join('');
    return `<p class="who">${L('RESEARCH', '研究部')}</p><h2>${L('How often is each source right?', '邊個講得準？')}</h2>${list(L('Evening news', '夜晚新聞'), C.sources)}${list(L('Trading desk tips, today only', '交易枱貼士，淨係計今日'), [{ name: C.desk.sources[0].name, right: s.desk.right[0] }])}<p>${L('The printer guy and the nephew never stand in the same place. Find them in the bank, and they will tell you their own number.', '影印機同事同老細個姪仔，日日企唔同位。喺銀行搵到佢哋，就知佢哋今日幾準。')}</p><p class="soft">${L('Under 50% means: do the opposite.', '低過 50% 即係：反轉嚟做就啱。')} ${L('The desk numbers change every day, and today they are shown next to each tip.', '交易枱嘅準確度日日都變。今日嘅會寫喺每個貼士旁邊。')}</p><button class="btn" data-act="close-pop">${L('Got it', '記住咗')}</button>`; };
  /* Inside a shop: a = left, b = right. Talk lines change with the day and give away nothing secret. */
  const say = (who, lines, more = '') => show({ html: `<p class="who">${who}</p><h2>${lines[s.day % lines.length]}</h2>${more}<button class="btn" data-act="close-pop">${L('Bye', '拜拜')}</button>`.replace('class="btn" data-act="close-pop"', more ? 'class="btn line2" data-act="close-pop"' : 'class="btn" data-act="close-pop"') });
  // No name over their heads until you have found them today
  const rightNow = i => Math.round(s.desk.right[i] * 100), found = i => s.today.met[i] ? `${tr(C.desk.sources[i].name)} ${rightNow(i)}%` : '';
  function meet(i, hot, cold) {
    const m = E.meet(s, i), k = rightNow(i);
    if (!m.ok) return say(L('BANK STAFF', '銀行職員'), [L('"Busy. Do you work here?"', '「好忙呀。你係咪喺度返工㗎？」')]);
    save(); drawRoom();
    show({ html: `<p class="who">${World.face(i)}${tr(C.desk.sources[i].name)}</p><h2>${k >= 70 ? hot : cold}</h2><p class="num">${L('Right today: ', '今日準確度：')}<b>${k}%</b></p><p>${k >= 70 ? L('Worth listening to today. Follow the tips.', '今日信得過。跟佢買。') : k <= 45 ? L('Mostly wrong today. Do the opposite.', '今日多數錯。同佢買相反。') : L('Close to a coin flip today. Better skip.', '今日差唔多擲銀仔。唔跟好過。')}</p><button class="btn" data-act="close-pop">${L('Got it', '知道')}</button>` });
  }
  const SHOPS = {
    bank: { words: () => ({ a: L('Plans', '投資'), b: L('Manager', '經理'), d: L('Trading desk', '交易枱'), r: L('Research', '研究部'), c: L('Chairman', '主席房'), door: L('Leave', '出街'), t1: found(1), t2: found(2) }), a: () => openWith(investSheet),
      b: () => { if (!s.job && !s.desk.trial) { shiftEnd = null; return openWith(jobSheet); } say(L('BANK MANAGER', '銀行經理'), s.job ? [L('"Your desk is on the trading floor. The tea is not free."', '「你張枱喺交易大堂。杯茶就唔包。」'), L('"The bosses watch how much you lose, not only what you win."', '「上頭唔止睇你賺幾多，仲睇你蝕幾多。」')] : [L('"Your test desk is on the trading floor. Go."', '「你張考試枱喺交易大堂。去啦。」')], s.job ? `<p class="num">${L('Your rank: ', '你職級：')}${tr(C.desk.ranks[s.desk.rank])}<br>${L('Warnings: ', '警告：')}${s.desk.warn} / ${E.T.deskOut}</p>${rankBar()}` : ''); },
      t1: () => meet(1, L('"I saw a page I should not have seen."', '「我影印嗰陣，見到張唔應該見到嘅紙。」'), L('"Paper jam. I read nothing today."', '「今日卡紙。咩都睇唔到。」')),
      t2: () => meet(2, L('"I had dinner with my uncle. Say nothing."', '「尋晚同阿叔食飯，收到風。唔好同人講。」'), L('"Trust me. I have a feeling."', '「信我啦。我有感覺。」')),
      d: () => { shiftEnd = null; openWith(jobSheet); }, r: () => { const r = E.seeLab(s); if (!r.ok) return toast(r.msg); save(); draw(); show({ html: researchPop() }); missionPops(r.missions); },
      c: () => { const r = E.meetChair(s); if (!r.ok) return toast(r.msg); save(); draw(); say(L('THE CHAIRMAN', '主席'), r.first ? [L('"Nobody walks in here by luck. I will remember your face."', '「冇人靠運氣入到嚟。我記得你個樣。」')] : [L('"What is behind that door? The reason I sleep here."', '「嗰道門後面係乜？係我要瞓喺度嘅原因。」'), L('"I also started with a debt. Mine was bigger."', '「我都係由爭人錢開始。我爭嗰筆仲大。」'), L('"Buy when you can wait. Sell when you cannot sleep."', '「等得起先好買。瞓唔著就要賣。」')], r.first ? `<p>${L('From now on, a new home loan costs you 0.1 points less every week.', '以後新做嘅樓宇貸款，每個禮拜息口平 0.1 點。')}</p>` : ''); missionPops(r.missions); } },
    cafe: { words: () => ({ a: L('Chat', '傾偈'), b: L('Work', '開工'), door: L('Leave', '出街') }), b: () => openWith(cafeSheet),
      a: () => say(L('A REGULAR', '街坊'), [
        L('"Breadwin never made me rich. It never made me cry either."', '「麵包易從來冇令我發達，不過亦冇令我喊過。」'),
        L('"I put it all in one stock once. Now I order the small tea."', '「我試過一次過晒冷一隻股票。而家飲細杯奶茶。」'),
        L('"Rent day comes every week. Funny how it surprises me."', '「個個禮拜都交租，但係我次次都嚇親。」'),
        L('"Some people shout news all day. Listen to who is right, not who is loud."', '「有啲人成日大聲爆料。要聽邊個準，唔係聽邊個大聲。」')]) },
    agent: { words: () => ({ a: L('Model flat', '示範單位'), b: L('Agent', '經紀'), door: L('Leave', '出街') }), a: () => { viewing = null; openWith(agentSheet); },
      b: () => say(L('THE AGENT', '經紀'), s.home ? [L('"Best customer I ever had. The only one, too."', '「你係我最好嘅客。亦都係唯一一個。」')] : [
        L('"Rent goes up every week. The price on that model does not."', '「租金個個禮拜加，嗰個單位個價就唔會。」'),
        L('"Pay a part now and the rest every week. Just do not miss two."', '「俾首期就搬得入去，之後每個禮拜供。千祈唔好漏兩期。」'),
        L('"Big window. You can watch other people pay rent."', '「大窗嚟㗎，可以望住人哋交租。」')], `<button class="btn" data-act="to-site">${L('Show me homes', '睇樓盤')}</button>`) }
  };
  let shopAt = 'cafe';

  // Chapter 2 opens with this card, once.
  function clockCard() { // once, for runs already in chapter 2 when the day was split
    if (s.phase !== 'free' || s.did.clock) return;
    s.did.clock = true; save();
    show({ html: `<p class="who">${L('NEW', '新嘢')}</p><h2>${L('A day has two halves now.', '一日而家分兩半。')}</h2>
      <p>${L('Daytime: trade Hong Kong stocks at the bank, or take a shift at the cafe.', '日頭：去銀行玩港股，或者去茶餐廳開工。')}</p>
      <p>${L('Evening: the shops close. Trade your own money at home. After the cafe you are too tired for that.', '夜晚：舖頭閂門，返屋企用自己錢玩美股。不過去咗茶餐廳就會攰到要瞓，買賣唔到。')}</p>
      <button class="btn" data-act="close-pop">${L('Got it', '明白')}</button>` });
  }
  function chapterTwo() {
    if (s.phase !== 'free') return;
    if (s.did.ch2) return clockCard();
    s.did.ch2 = s.did.clock = true; save();
    show({ html: `<p class="who">${L('CHAPTER 2', '第二章')}</p><h2>${L('No debt. Same flat.', '冇債一身輕。屋都係嗰間。')}</h2>
      <p>${L('Nobody bangs on the door for money now, so the landlord finally fixed the window and the leak.', '冇人再嚟拍門追數，業主終於肯整返好個窗同漏水。')}</p>
      <p><b>${L(`Goal: buy your own flat for ${usd(C.homes[0].price * 100)}. Then you never pay rent again. The bank can lend you most of it.`, `目標：買返間 ${usd(C.homes[0].price * 100)} 嘅樓，供完就唔使再交租。首期唔使好多。`)}</b></p>
      <p>${L('Tap the door to go out. The bank is open to you now. Pass its test and you can work there in the daytime, then trade your own money in the evening.', '撳度門出街。銀行而家肯招呼你。考試合格就請你：日頭返銀行，夜晚用自己錢買賣。')}</p>
      <button class="btn" data-act="close-pop">${L('Start Chapter 2', '開始第二章')}</button>` });
  }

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
    return `<span class="num">${p.qty < 0 ? L('Short ', '沽空 ') : ''}${shares(Math.abs(p.qty))} <span class="${cls(gain)}">${signed(gain)}</span></span>`;
  }

  /* What you own now. Realised = already sold and in your cash. Unrealised = only on paper. */
  const paperGain = () => E.TICKERS.reduce((n, t) => n + (s.pos[t] ? E.posValue(s, t) - s.pos[t].cost : 0), 0);
  function drawHold() {
    const own = E.TICKERS.filter(t => s.pos[t]), paper = paperGain(), real = s.stats.trading - paper;
    const rows = own.map(t => {
      const p = s.pos[t], q = Math.abs(p.qty), gain = E.posValue(s, t) - p.cost;
      return `<button type="button" class="own" data-act="open-trade" data-t="${t}"><span><b>${t}</b> ${p.qty < 0 ? L('short ', '沽空 ') : ''}${shares(q)}<small class="soft">${L('Average ', '均價 ')}${price(p.cost / q)}${L(', now ', '，現價 ')}${price(s.price[t])}</small></span>
        <span class="r ${cls(gain)}"><b>${signed(gain)}</b><small>${pct(p.cost, p.cost + gain)}</small></span></button>`;
    }).join('');
    $('hold').innerHTML = `<div class="holdtop"><h2>${L('Your holdings', '你嘅持倉')}</h2>${own.length ? `<button type="button" data-act="close-all" ${E.canTrade(s) || E.shut(s) ? 'disabled' : ''}>${L('Close all', '全部平倉')}</button>` : ''}</div><div class="list num">${rows || `<p class="soft">${L('You own no stock now.', '你而家冇揸股票。')}</p>`}
      <div class="sum"><span>${L('Unrealised', '未實現賺蝕')}<b class="${cls(paper)}">${signed(paper)}</b></span><span>${L('Realised', '已實現賺蝕')}<b class="${cls(real)}">${signed(real)}</b></span></div></div>`;
  }

  /* The moment you sell: the profit counts up and the cash runs to its new number. Never blocks a tap. */
  function cashIn(profit, from, to) {
    document.querySelectorAll('.cashin').forEach(x => x.remove());
    const el = document.createElement('div'), up = profit > 0;
    el.className = 'cashin num ' + (up ? 'win' : profit < 0 ? 'lose' : 'even');
    el.setAttribute('role', 'status');
    el.innerHTML = `<small>${up ? L('REALISED PROFIT', '實現盈利') : profit < 0 ? L('REALISED LOSS', '實現虧損') : L('BROKE EVEN', '打和')}</small><b></b><span></span>` +
      (up && !calm ? Array.from({ length: 12 }, (_, i) => `<i style="--dx:${Math.round(Math.cos(i / 12 * 6.283) * 150)}px;--dy:${Math.round(Math.sin(i / 12 * 6.283) * 80)}px" aria-hidden="true">$</i>`).join('') : '');
    const big = el.querySelector('b'), cash = el.querySelector('span');
    const put = k => { big.textContent = signed(Math.round(profit * k)); cash.textContent = L('Cash ', '現金 ') + usd(Math.round(from + (to - from) * k)); };
    (pop.open ? pop : sheet.open ? sheet : document.body).appendChild(el);
    setTimeout(() => el.remove(), 2600);
    if (calm) return put(1);
    const t0 = performance.now();
    const tick = now => { const k = Math.min(1, Math.max(0, now - t0) / 900); put(1 - Math.pow(1 - k, 3)); if (k < 1 && el.isConnected) requestAnimationFrame(tick); else if (k === 1) el.classList.add('done'); };
    put(0); requestAnimationFrame(tick);
  }

  const settled = () => !!s.home && !s.mort; // nothing due on rent day
  const bill = () => s.mort ? L('Home loan', '供樓') : L('Rent', '租金');
  const payBill = () => s.mort ? L('The home loan', '供樓') : L('Rent', '交租');
  // Rent takes cash only. Says so before it hurts, and shouts when it is close.
  function rentLine() {
    const due = E.rentNow(s), gap = due - s.cash, stocks = E.worth(s) - E.tied(s) > s.cash;
    if (settled()) return '';
    const late = s.mort && s.mort.missed ? L(' You missed one payment. Miss the next and the bank takes the home.', '你漏咗一期。下期再冇交，銀行就會收樓。') : '';
    if (gap <= 0) return `<div class="rent ${late ? 'down' : 'soft'}">${payBill()}${L(' is paid in cash. You have enough for now.', '只收現金。你而家夠交。')}${late}</div>`;
    const need = usd(Math.ceil(gap / 100) * 100);
    return `<div class="${s.rentIn <= 3 ? 'warn' : 'rent down'}">${payBill()}${L(` is paid in cash. Stocks do not count. You need ${need} more ${s.rentIn === 1 ? 'tonight' : 'within ' + s.rentIn + ' days'}.`, `只收現金，股票唔計。${s.rentIn === 1 ? '今晚之前' : s.rentIn + ' 日內'}仲差 ${need}。`)}${late}${!stocks ? '' : s.rentIn === 1 ? L(' Sell some stock, or tap Next Day and I will help.', '你可以賣股票，或者撳「下一日」，我會幫你賣。') : L(' Sell some stock.', '記得賣啲股票。')}</div>`;
  }

  function drawStats() {
    const w = E.worth(s), left = s.debt, moved = s.eve ? E.made(s) - s.eve : 0; // since last evening, repaid debt is not a loss
    $('day').textContent = L('Day ' + s.day, '第 ' + s.day + ' 日') + (E.playing(s) ? ' · ' + (E.night(s) ? L('PM', '夜晚') : L('AM', '日頭')) : '');
    // Chapter 2 and on: the bank job, then a home, then a bigger one.
    const free = s.phase === 'free' && !left, next = C.homes.find(x => x.price * 100 > E.homeValue(s)), tr1 = s.desk.trial;
    const goal = next ? next.price * 100 : w, gap = Math.ceil((goal - w) / 100) * 100, near = next && free && s.cash >= E.homeTerms(s, next.id).least;
    const goalText = tr1 ? L(`Bank test: ${trialPart(E.trialPnl(s), E.deskSize(s))}, `, `銀行考試：${trialPart(E.trialPnl(s), E.deskSize(s))}，`) + trialLeft()
      : s.mort ? L(`${usd(s.mort.loan)} left on your home loan`, `層樓仲欠銀行 ${usd(s.mort.loan)}`)
      : !next ? L('You own the best home in town.', '全城最正嗰間係你嘅。') : gap <= 0 ? L(`You can afford: ${homeName(next.id)}`, `你買得起${homeName(next.id)}喇`)
      : near ? L(`Down payment ready: ${homeName(next.id)}`, `夠首期買${homeName(next.id)}喇`) : L(`${usd(gap)} until: ${homeName(next.id)}`, `仲差 ${usd(gap)} 買到${homeName(next.id)}`);
    $('stats').innerHTML = `
      <div class="soft" style="font-size:14px">${L(s.eve ? 'Total worth, change since yesterday' : 'Total worth', s.eve ? '總身家，同尋日比' : '總身家')}</div><div class="worth num ${cls(moved)}">${usd(w)}${s.eve ? ` <small>(${moved > 0 ? '+' : moved < 0 ? '-' : ''}${Math.abs(moved / s.eve * 100).toFixed(1)}%)</small>` : ''}</div>
      <div class="split num"><span>${L('Cash', '現金')} ${usd(s.cash)}${L(', stocks ', '，股票 ')}${usd(w - s.cash - E.tied(s))}${s.plans.length ? L(', locked ', '，鎖住 ') + usd(E.locked(s)) : ''}${s.home ? L(', flat ', '，層樓 ') + usd(E.homeValue(s) + E.letsValue(s)) + (s.mort ? L(', loan ', '，欠 ') + usd(s.mort.loan) : '') : ''}</span><span>${free ? L('Chapter 2', '第二章') : L('Debt', '債務') + ' ' + usd(left)}</span></div>
      <div class="track" title="${free ? L('Your worth compared to the next goal', '你身家同下個目標比較') : L('Your worth compared to your debt', '你身家同債務比較')}"><i style="width:${tr1 ? Math.max(0, Math.min(100, 50 + E.trialPnl(s) / E.deskSize(s) / E.T.trialGoal * 50)) : s.mort ? 100 - s.mort.loan / E.homeValue(s) * 100 : free ? Math.min(100, w / goal * 100) : left ? Math.min(100, w / left * 100) : 100}%"></i></div>
      <div class="split num"><span>${free ? goalText : w >= left ? L('You could clear it today.', '你今日就還得清。') : L(usd(Math.ceil((left - w) / 100) * 100) + ' to go', '仲差 ' + usd(Math.ceil((left - w) / 100) * 100))}</span>
      <span class="${s.rentIn <= 2 && s.cash < E.rentNow(s) ? 'down' : ''}">${settled() ? L('No rent', '唔使交租') : `${bill()} ${usd(E.rentNow(s))}${L(' ', '，')}${days(s.rentIn)}`}</span></div>
      ${rentLine()}
      ${E.playing(s) && E.broke(s) && !s.today.worked ? `<div class="warn">${L('Almost broke. Tap the door and take a shift at the cafe.', '就嚟破產。撳度門出街，去茶餐廳開工賺返啲。')}</div>` : ''}
      ${left ? `<div class="rent soft">${L(`Debt interest is 5% a week. Next: +${usd(E.interestNow(s))}, ${days(s.rentIn)}.`, `債務每星期計 5% 利息。${days(s.rentIn)} +${usd(E.interestNow(s))}。`)}</div>` : ''}
      ${s.strikes ? `<div class="warn">${L('You missed rent once. Miss it again and the run is over.', '你冇交過一次租。再有一次就完。')}</div>` : ''}`;
  }

  // One line above the choices, so nobody mistakes them for a survey. Read from the outcomes, never typed by hand.
  function stakes(ev) {
    const out = ev.choices.filter(c => !(c.tongue > s.skills.tongue)).flatMap(c => c.out), any = f => out.some(f);
    const list = [
      any(o => o.cash > 0 || (o.later && o.later.cash > 0)) && L('gain money', '賺錢'),
      any(o => o.cash < 0) && L('lose money', '蝕錢'),
      any(o => o.debt) && L('change your debt', '債務有變'),
      any(o => o.rent) && L('change your rent', '租金有變'),
      any(o => o.lock) && L('lose a day of trading', '今日冇得買賣'),
      any(o => o.tip || o.odds || o.peek) && L('get a market tip', '收到股市貼士')
    ].filter(Boolean);
    return L('Your choice counts. You may ', '你揀嘅嘢會影響呢局。可能會：') + list.join(L(' or ', '、')) + L('.', '。');
  }

  // What the System asks today, then what came of it
  function eventPart() {
    const ev = E.eventOf(s), te = s.today.event;
    let h = '';
    if (ev) {
      h += `<div class="part"><p class="who">${L('TODAY', '今日')}</p><p class="big">${esc(E.fill(s, tr(ev.text)))}</p>`;
      if (!te.done) {
        h += `<p class="stakes">${stakes(ev)}</p><div class="choices">` + ev.choices.map((c, i) => {
          const st = E.choiceState(s, c);
          return `<button type="button" data-act="choose" data-i="${i}" ${st.ok ? '' : 'disabled'}>${esc(E.fill(s, tr(c.label)))}${st.ok ? (st.borrow ? `<small>${L('Not enough cash. Borrow ' + usd(st.borrow) + ': debt +' + usd(st.owe), '現金唔夠。借 ' + usd(st.borrow) + '，債務 +' + usd(st.owe))}</small>` : '') : `<small>${esc(sayWhy(st.why))}</small>`}</button>`;
        }).join('') + '</div>';
      } else if (te.result) {
        const r = te.result;
        const got = [r.cash ? (r.cash > 0 ? '+' : '-') + usd(Math.abs(r.cash)) : '', r.debt ? L('debt ', '債務 ') + (r.debt > 0 ? '+' : '-') + usd(Math.abs(r.debt)) : ''].filter(Boolean).join(', ');
        if (r.text) h += `<p class="result">${esc(tr(r.text))}${got ? ` (${got})` : ''}</p>`;
      }
      h += '</div>';
    }
    return h;
  }
  const unanswered = () => E.playing(s) && s.today.event && !s.today.event.done;
  // The same question in a window, so you can answer it wherever you are
  const answerPop = () => `<div class="sys answer">${eventPart()}</div><button class="btn${unanswered() ? ' line2' : ''}" data-act="close-pop">${unanswered() ? L('Later', '遲啲先') : L('Carry on', '繼續')}</button>`;
  const answerBtn = () => unanswered() ? `<button type="button" class="btn go" style="width:100%;margin-bottom:10px" data-act="answer">${L('Answer the System here', '喺度覆系統')}</button>` : '';
  function drawFeed() {
    const n = s.today.news;
    let h = `<div class="sys"><div class="part"><p class="who">${L('NEWS, ', '新聞・')}${esc(tr(n.src))}</p><p class="big">${esc(tr(n.text))}</p></div>` + eventPart();
    if (s.today.lock) h += `<div class="part"><p class="result">${tr('No trading today.')}</p></div>`;
    $('feed').innerHTML = h + '</div>';
  }

  function drawMarket() {
    $('shut').innerHTML = E.shut(s) ? shutBox() : '';
    const ix = E.index(s), i1 = ix[ix.length - 1], i0 = ix[ix.length - 2];
    $('market').innerHTML = `<h2>${L('Market', '股市')}</h2><button type="button" class="row index" data-act="open-index"><span><b>${L('Market index', '大市指數')}</b><small>BRD + ZAP + GLM</small></span>${spark(ix)}<span class="r num"><b>${points(i1)}</b><small class="${i0 ? cls(i1 - i0) : ''}">${i0 ? pct(i0, i1) : L('New', '新')}</small></span></button>${!E.playing(s) || E.shut(s) || E.night(s) && !s.today.tired ? '' : `<p class="soft" style="margin:0 0 8px;font-size:14px">${s.today.tired ? tr(E.canTrade(s)) : L('Your first trade ends the daytime. No work after that today.', '一落盤就入夜，今日就返唔到工。')}</p>`}<div class="list">` + E.COMPANIES.map(t => {
      const h = s.hist[t], odds = E.instinct(s, t), c = C.stocks[t], prev = h.length > 1 ? h[h.length - 2] : h[0];
      return `<button type="button" class="row" data-act="open-trade" data-t="${t}">
        <span><b>${t}</b> <span class="soft">${tr(c.kind)}</span><small>${s.pos[t] ? holding(t) : tr(c.name)}</small>
        ${odds === null ? '' : `<small class="odds ${odds >= 55 ? 'up' : odds <= 45 ? 'down' : ''}">${L(odds + '% chance to rise', odds + '% 機會升')}</small>`}</span>
        ${spark(h)}<span class="r num"><b>${price(s.price[t])}</b><small class="${cls(s.price[t] - prev)}">${h.length > 1 ? pct(prev, s.price[t]) : L('New', '新')}</small></span></button>`;
    }).join('') + '</div>';
  }

  function drawThr() {
    const p = s.thr.post, v = s.thr.viewers;
    const step = (k, title) => `<h3>${L('Step ' + k + '. ', '第 ' + k + ' 步：')}${title}</h3>`;
    let find, hint = '';
    if (p.custom) find = `<p>${L('Set in the Creator panel. No clue in this one.', '喺創作者面板設定。呢個冇線索。')}</p>`;
    else if (p.scan === null) find = `<p>${L('Some posts hide a clue in one line. Which line looks odd? You can check only one.', '有啲帖喺其中一行藏咗線索。邊行最古怪？每個帖只可以檢查一行。')}</p>
      <div class="three">${p.lines.map((l, i) => `<button type="button" class="btn line2" data-act="scan" data-i="${i}">${L('Line ' + (i + 1), '第 ' + (i + 1) + ' 行')}</button>`).join('')}</div>`;
    else find = p.found ? `<p><b>${L('Clue found: ', '搵到線索：')}</b>${esc(tr(E.clueText(s)))}</p>`
      : `<p>${L('You checked line ' + (p.scan + 1) + '. No clue there.', '你檢查咗第 ' + (p.scan + 1) + ' 行。呢行冇線索。')}</p>`;
    if (p.peek) { // the hint is about tonight's viewers. Say what that means next to the last post.
      const [lo, hi] = p.viewers < 200 ? [0, 199] : p.viewers <= 500 ? [200, 500] : [501, Infinity];
      const range = hi < 200 ? L('Under 200 people will look at this post tonight.', '今晚睇呢個帖嘅人會少過 200。') : lo > 500 ? L('Over 500 people will look at this post tonight.', '今晚睇呢個帖嘅人會多過 500。') : L('200 to 500 people will look at this post tonight.', '今晚會有 200 至 500 人睇呢個帖。');
      const so = hi < v ? L(`The last one had ${int(v)}, so it is fewer.`, `上個帖有 ${int(v)}，即係少過。`) : lo > v ? L(`The last one had ${int(v)}, so it is more.`, `上個帖有 ${int(v)}，即係多過。`) : L(`The last one had ${int(v)}, so it can still go both ways.`, `上個帖有 ${int(v)}，所以多過定少過都仲有可能。`);
      hint = `<p><b>${L('System hint:', '系統提示：')}</b> ${range} ${so}</p>`;
    }
    const guess = (d, icon, word) => `<button type="button" class="btn line2" data-act="guess" data-d="${d}" aria-pressed="${s.thr.guess === d}">${icon} ${word}</button>`;

    $('thr').innerHTML = `<h2>${L('THR, the strange one', 'THR，最怪嗰隻')}</h2><div class="thr">
      <div class="top"><div><div class="price num">${price(s.price.THR)}${s.hist.THR.length > 1 ? spark(s.hist.THR) : ''}</div><div class="num">${L(int(v) + ' viewers on the last post', '上個帖有 ' + int(v) + ' 人睇')}</div>${s.pos.THR ? holding('THR') : ''}</div>
      <div class="count">${L('Next result', '下次結果')}<b class="num">${s.thr.count === 1 ? L('Tonight', '今晚') : s.thr.count + L(' days', ' 日')}</b></div></div>
      <div class="post"><span class="soft">${L("Today's post", '今日個帖')}</span> <span class="tag">${p.custom ? L('CREATOR TEST', '創作者測試') : L('TEST DATA', '測試數據')}</span>
      <p>${p.lines.map(l => esc(tr(l))).join('<br>')}</p></div>
      <div class="act">
      <div>${step(1, L('Look for a clue (optional)', '搵線索（可以跳過）'))}${find}</div>
      <div>${step(2, L('Guess tonight', '估今晚人數'))}<p>${L(`Will this post get more or fewer than ${int(v)} viewers? Only a guess. It does not buy anything.`, `今日個帖會多過定少過 ${int(v)} 人睇？只係估，唔會買賣。`)}</p>${hint}
      <div class="two">${guess('up', '▲', L('More', '多過'))}${guess('down', '▼', L('Fewer', '少過'))}</div></div>
      <div>${step(3, L('Use your guess', '用錢落注'))}<p>${L('More viewers, higher price. Fewer viewers, lower price.', '多人睇，股價升。少人睇，股價跌。')}</p>
      <button type="button" class="btn" style="width:100%" data-act="open-trade" data-t="THR">${L('Trade THR', '買賣 THR')}</button></div></div></div>`;
  }

  function drawMissions() {
    const act = E.activeMissions(s);
    const now = { buy: s.log.bought, calm: s.log.trades === 0, safe: s.cash >= E.rentNow(s), three: E.TICKERS.filter(t => s.pos[t] && s.pos[t].qty > 0).length >= 3 };
    const note = d => d.done ? L('Done, money received', '完成咗，錢已收') : d.id === 'repay' ? L('Paid today: ', '今日還咗：') + usd(s.log.repaid) : d.id === 'predict' ? (s.thr.guess ? L('Guess set. Result tonight.', '已經估咗。今晚有結果。') : L('Use step 2 of THR', '去 THR 第 2 步估')) : now[d.id] ? L('On track. Checked tonight.', '暫時達標。今晚結算。') : C.daily.find(x => x.id === d.id).night ? L('Checked tonight', '今晚結算') : L('Today only', '限今日');
    const daily = s.daily.length ? `<h2>${L('Daily missions', '每日任務')}</h2><div>` + s.daily.map(d => `<div class="mission${d.done ? ' soft' : ''}"><span>${d.done ? '✓ ' : ''}${esc(dailyName(d))}<br><small class="soft num">${note(d)}</small></span><b>+$${int(d.reward)}</b></div>`).join('') + '</div>' : '';
    const list = E.missionList(s), got = list.filter(m => s.done.includes(m.id)).length, two = s.phase === 'free', of = (v, n) => Math.min(n, v) + ' / ' + n, up = (v, n) => usd(Math.max(0, Math.min(v, n))) + ' / ' + usd(n);
    $('daily').innerHTML = daily;
    $('missions').innerHTML = `<h2>${two ? L(`Chapter 2 missions (${got} of ${list.length} done)`, `第二章任務（完成 ${got} / ${list.length}）`) : L(`Missions (${got} of ${list.length} done)`, `任務（完成 ${got} / ${list.length}）`)}</h2><div>` + (act.length ? act.map(m => {
      let x = '';
      if (m.id === 'plan') x = L('Daytime: go out, bank, plans. From $10', '日頭出街，去銀行撳投資。最少 $10');
      if (m.id === 'pass') x = s.desk.trial ? L('You are taking it now', '你考緊') : L('Daytime: go out, bank, manager', '日頭出街，去銀行搵經理');
      if (m.id === 'w5') x = up(E.worth(s), 500000);
      if (m.id === 'w50') x = up(E.worth(s), 5000000);
      if (m.id === 'run5') x = L('Days in a row: ', '連續日數：') + of(s.stats.streak, 5);
      if (m.id === 'desk') x = L('Bank profit of ', '幫銀行賺 ') + usd(E.deskSize(s) * .02) + L(' in one shift', '，一更之內');
      if (m.id === 'lab') x = L('Trader rank, or Market Instinct 3', '升職，或者市場直覺 3 級');
      if (m.id === 'chair') x = L('Head trader rank, or Silver Tongue 3', '升到最高職級，或者口才 3 級');
      if (m.id === 'rank') x = s.job ? up(s.desk.profit, E.T.deskUp[1]) : L('Work at the bank first', '要先入到銀行做');
      if (m.id === 'key') x = L('Flats shop: a down payment is enough', '去地產舖，俾首期就得');
      if (m.id === 'free') x = s.mort ? L('Left: ', '仲欠：') + usd(s.mort.loan) : L('Buy a home first', '要先買樓');
      if (m.id === 'p100') x = L('Profit so far: ', '暫時賺蝕：') + signed(s.stats.trading);
      if (m.id === 'streak') x = L('Days in a row: ', '連續日數：') + Math.min(3, s.stats.streak) + ' / 3';
      if (m.id === 'three') x = L('Owned now: ', '而家揸住：') + E.TICKERS.filter(t => s.pos[t] && s.pos[t].qty > 0).length + ' / 3';
      if (m.id === 'predict') x = s.thr.guess ? L('Guess set. Result tonight.', '已經估咗。今晚有結果。') : L('Use step 2 of THR', '去 THR 第 2 步估');
      if (m.id === 'short') x = s.skills.nerve < 3 ? L('Needs Nerve 3', '要膽量 3 級') : L('Close a short for a gain', '平沽空倉時有錢賺');
      return `<div class="mission"><span>${esc(tr(m.name))}${x ? `<br><small class="soft num">${x}</small>` : ''}</span><b>${m.reward ? '+$' + m.reward : L('Chapter 1', '第一章')}</b></div>`;
    }).join('') : `<div class="mission">${L('All done. The System is almost proud.', '全部做晒。系統差啲為你自豪。')}</div>`) + '</div>';
  }

  function draw() {
    const a = document.activeElement, back = a && a.dataset && a.dataset.act ? { ...a.dataset } : null;
    document.documentElement.lang = L('en', 'zh-HK');
    document.title = L('The System', '系統');
    $('lang').textContent = L('中', 'EN'); $('lang').setAttribute('aria-label', L('廣東話', 'English')); $('lang').title = L('廣東話', 'English');
    $('dark').title = dark ? L('Light mode', '淺色模式') : L('Dark mode', '深色模式'); $('dark').setAttribute('aria-label', $('dark').title);
    $('dark').innerHTML = dark ? '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="4" fill="currentColor"/><path d="M10 1v3M10 16v3M1 10h3M16 10h3M3.600 3.600l2.100 2.100M14.300 14.300l2.100 2.100M3.600 16.400l2.100-2.100M14.300 5.700l2.100-2.100" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>' : '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M17 12.500A7.500 7.500 0 0 1 7.500 3 7.500 7.500 0 1 0 17 12.500z" fill="currentColor"/></svg>';
    drawAccount(); $('reset').textContent = L('Reset', '重玩'); $('move').textContent = L('Play on another phone or computer', '搬進度去電話或者另一部機');
    $('skills').textContent = L('Abilities', '能力');
    $('debt').textContent = s.phase === 'free' && !s.debt ? L('Invest', '投資') : L('Debt', '還債');
    $('privacy').textContent = L('Privacy', '私隱說明'); $('fine').textContent = L('Virtual money only. Nothing here can be bought or cashed out. All THR posts and viewer numbers are test data.', '全部係虛擬錢，唔可以用真錢買，亦唔可以提現。所有 THR 帖同觀看人數都係測試數據。');
    drawRoom(); drawStats(); drawHold(); drawPerf(); drawFeed(); drawMarket(); drawThr(); drawMissions();
    const wait = s.today.event && !s.today.event.done;
    $('next').textContent = E.playing(s) ? (wait ? L('Answer first', '覆咗先') : L('Next Day', '下一日')) : L('Run summary', '睇總結');
    $('next').classList.toggle('wait', !!wait && E.playing(s));
    if (openSheet && sheet.open) { sheet.innerHTML = openSheet(); readAll(sheet); }
    if (back) { // keep keyboard focus after the redraw
      const same = [...document.querySelectorAll(`[data-act="${back.act}"]`)].find(x => Object.keys(back).every(k => x.dataset[k] === back[k]) && !x.disabled);
      if (same) same.focus({ preventScroll: true });
    }
  }

  /* ---------- sheets ---------- */
  function openWith(fn) {
    openSheet = fn; sheet.innerHTML = fn(); readAll(sheet);
    if (!sheet.open) {
      const top = $('stats').offsetTop + $('stats').offsetHeight + 14; // at the computer the room stays in sight above the sheet
      if (view === 'pc' && window.scrollY < top) window.scrollTo(0, top);
      sheet.showModal();
    }
    sheet.scrollTop = 0;
  }
  sheet.addEventListener('close', () => { if (sheet.open) return; openSheet = null; document.body.appendChild(toastEl); });
  sheet.addEventListener('click', e => { if (e.target === sheet) { const b = sheet.getBoundingClientRect(); if (e.clientY < b.top || e.clientX < b.left || e.clientX > b.right) sheet.close(); } });
  const head = (title, sub) => `<div class="head"><div><h2>${title}</h2>${sub ? `<div class="soft num">${sub}</div>` : ''}</div><button type="button" class="x" data-act="close-sheet">${L('Close', '關閉')}</button></div>`;

  /* Line charts: the price of a stock (key = its ticker) or your own worth (key = 'me').
     Slide along the line, or use the arrow keys, to read any past day. */
  const points = v => v.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const indexSheet = () => { // the three companies together
    const h = E.index(s), n = h.length;
    return head(L('Market index', '大市指數'), points(h[n - 1]) + (n > 1 ? ' ' + pct(h[n - 2], h[n - 1]) : '')) + chart('IDX') + `<ul class="running num">${E.COMPANIES.map(t => { const k = s.hist[t]; return `<li><span><b>${t}</b> ${tr(C.stocks[t].name)}</span><b class="${k.length > 1 ? cls(k[k.length - 1] - k[k.length - 2]) : ''}">${k.length > 1 ? pct(k[k.length - 2], k[k.length - 1]) : L('New', '新')}</b></li>`; }).join('')}</ul>
      <p class="soft" style="margin-top:12px">${L('BRD, ZAP and GLM count for a third each. It started at 1,000 on day 1. THR is left out, because its price only follows viewers and would shake the whole line. You cannot buy the index.', 'BRD、ZAP、GLM 各佔三分一，第 1 日係 1,000 點。THR 唔計，因為佢淨係跟人數升跌，會搞到條線亂跳。指數淨係俾你睇，唔可以買。')}</p>`;
  };
  let span = 30; // days shown in your own chart
  function series(key) {
    if (key === 'IDX') { const h = E.index(s); return { h, from: s.day - h.length + 1, money: points }; }
    if (key !== 'me') return { h: s.hist[key], from: s.day - s.hist[key].length + 1, money: price };
    const h = s.track.w.slice(); // the last point is live
    h[h.length - 1] = E.made(s);
    const m = E.market(s), n = Math.min(h.length, m.length, span + 1), mine = h.slice(-n), mk = m.slice(-n); // the market line starts at the same money as yours
    return { h: mine, m: mk.map(v => mine[0] * v / mk[0]), from: s.day - n + 1, money: usd };
  }
  const level = (h, v) => { const lo = Math.min(...h), hi = Math.max(...h); return hi === lo ? 50 : 6 + (hi - v) / (hi - lo) * 88; };
  function chart(key) {
    const { h, m, from, money } = series(key), n = h.length, title = key === 'IDX' ? L('Market index history', '大市指數走勢') : L(key + ' price history', key + ' 過往股價'), all = m ? h.concat(m) : h;
    if (n < 2) return `<p class="soft">${key === 'me' ? L('Your line starts tomorrow.', '聽日開始有你條線。') : L('The price chart starts tomorrow.', '聽日開始有股價圖。')}</p>`;
    const X = i => i / (n - 1) * 100, line = a => a.map((v, i) => X(i).toFixed(2) + ',' + level(all, v).toFixed(2)).join(' '), pts = line(h);
    // Green between the lines where you are ahead of the market, red where you are behind. The colour changes at the crossing.
    const between = side => { let d = ''; for (let i = 1; i < n; i++) { const a = side * (h[i - 1] - m[i - 1]), b = side * (h[i] - m[i]); if (a <= 0 && b <= 0) continue; const k = a * b < 0 ? a / (a - b) : null, c = k === null ? null : [X(i - 1 + k), level(all, h[i - 1] + (h[i] - h[i - 1]) * k)], L0 = [[X(i - 1), level(all, h[i - 1])], [X(i - 1), level(all, m[i - 1])]], R0 = [[X(i), level(all, m[i])], [X(i), level(all, h[i])]];
      d += 'M' + (k === null ? [...L0, ...R0] : a > 0 ? [...L0, c] : [c, ...R0]).map(p => p.map(v => v.toFixed(2)).join(' ')).join('L') + 'Z'; } return d; };
    const win = m ? between(1) : '', lose = m ? between(-1) : '';
    let ends = ''; // at the right end of each line: who it is, and how much it grew
    if (m) {
      let a = level(all, h[n - 1]), b = level(all, m[n - 1]); const zero = level(all, h[0]), gap = 32;
      if (Math.abs(a - b) < gap) { const mid = Math.max(gap / 2 + 8, Math.min(92 - gap / 2, (a + b) / 2)), up = h[n - 1] >= m[n - 1] ? -1 : 1; a = mid + up * gap / 2; b = mid - up * gap / 2; }
      ends = `<em class="me" style="top:${a}%">${L('You', '你')}<b class="${cls(h[n - 1] - h[0])}">${grew(h)}</b></em><em style="top:${b}%">${L('Market', '大市')}<b>${grew(m)}</b></em><hr style="top:${zero}%">`;
    }
    return `<div class="chart num"><div class="read"></div>
      <div class="plot${m ? ' cmp' : ''}" tabindex="0" role="slider" aria-label="${key === 'me' ? L('Your worth, day by day', '你每日嘅身家') : title}" aria-valuemin="${from}" aria-valuemax="${s.day}" data-key="${key}" data-i="${n - 1}">
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${win ? `<path class="win" d="${win}"/>` : ''}${lose ? `<path class="lose" d="${lose}"/>` : ''}<path class="grid" d="M0 6H100M0 94H100"/>${m ? `<polyline class="mkt" points="${line(m)}"/>` : ''}<polyline points="${pts}"/></svg>${ends}<i class="hair"></i><i class="dot"></i></div>
      <div class="axis soft"><span>${L('Day ' + from, '第 ' + from + ' 日')}</span>${m ? '' : `<span>${L('Low ', '最低 ')}${money(Math.min(...h))}${L(', high ', '，最高 ')}${money(Math.max(...h))}</span>`}<span>${L('Today', '今日')}</span></div></div>`;
  }
  function readChart(el, i) {
    if (!el) return;
    const me = el.dataset.key === 'me', { h, m, from, money } = series(el.dataset.key), n = h.length;
    i = Math.max(0, Math.min(n - 1, i));
    const day = from + i, when = i === n - 1 ? L('Today', '今日') : L('Day ' + day, '第 ' + day + ' 日');
    const base = me ? h[0] : h[i - 1], change = i && base ? pct(base, h[i]) : ''; // worth is compared to the start, a price to the day before
    el.dataset.i = i;
    el.style.setProperty('--x', i / (n - 1) * 100 + '%');
    el.style.setProperty('--y', level(m ? h.concat(m) : h, h[i]) + '%');
    el.setAttribute('aria-valuenow', day);
    el.setAttribute('aria-valuetext', `${when} ${money(h[i])} ${change}`);
    const vs = m && i ? `<br>${L('You ', '你 ')}<b class="s ${cls(h[i] - h[0])}">${grew(h, i)}</b>${L(', market ', '，大市 ')}<b class="s">${grew(m, i)}</b> <span class="tagged ${h[i] >= m[i] ? 'up' : 'down'}">${h[i] >= m[i] ? L('Ahead', '跑贏大市') : L('Behind', '跑輸大市')}</span>` : m ? `<br><span class="soft">${L('Both lines start here', '兩條線由呢度開始計')}</span>` : '';
    el.parentElement.querySelector('.read').innerHTML = `${when} <b>${money(h[i])}</b> ${change && !me ? `<span class="${cls(h[i] - base)}">${change}</span>` : ''}${vs}`;
  }
  // Growth since the first day of the chart, like +114% or -2.3%
  const grew = (a, i = a.length - 1) => { const v = (a[i] / a[0] - 1) * 100; return (v > 0 ? '+' : v < 0 ? '-' : '') + (Math.abs(v) >= 100 ? Math.round(Math.abs(v)).toLocaleString('en-US') : Math.abs(v).toFixed(1)) + '%'; };
  const readAll = box => box.querySelectorAll('.plot').forEach(el => readChart(el, 9999));
  const scrub = e => {
    const el = e.target.closest && e.target.closest('.plot');
    if (!el) return;
    const b = el.getBoundingClientRect();
    readChart(el, Math.round((e.clientX - b.left) / b.width * (series(el.dataset.key).h.length - 1)));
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
    $('perf').innerHTML = `<h2>${L('Your performance', '你嘅表現')}</h2><div class="list">${s.track.w.length > 1 ? `<div class="spans">${[[7, L('7 days', '7 日')], [30, L('30 days', '30 日')], [59, L('Longest', '最長')]].map(([d, w]) => `<button type="button" data-act="span" data-n="${d}" aria-pressed="${span === d}">${w}</button>`).join('')}</div>` : ''}${chart('me')}${s.track.w.length > 1 ? `<p class="soft">${L('Dashed line: the same money spread over BRD, ZAP and GLM.', '虛線：同一筆錢平均買 BRD、ZAP、GLM。')}</p>` : ''}${s.stats.repaid ? `<p class="soft">${L(`Includes ${usd(s.stats.repaid)} of debt you paid back.`, `已計埋你還咗嘅 ${usd(s.stats.repaid)} 債。`)}</p>` : ''}</div>`;
    readAll($('perf'));
  }

  /* The amount bar. Its full width is everything you own. The grey end is out of reach. */
  function amountBar(t, act, max) {
    const p = s.pos[t], w = E.worth(s), pr = s.price[t], share = c => Math.round(c / w * 100) + '%';
    const total = Math.max(1, max, Math.floor(w / pr)), byCash = max === Math.floor(s.cash / pr);
    const why = max < 1
      ? (byCash ? L('Not enough cash for one share.', '現金唔夠買一股。') : L('You are at your Nerve limit.', '已經到咗膽量上限。'))
      : byCash ? L('Grey: more than your cash.', '灰色：超出你嘅現金。') : L('Grey: over your Nerve limit.', '灰色：超出膽量上限。');
    const held = p ? L(` You already have ${share(Math.abs(p.qty) * pr)} of your worth in ${t}.`, `你已經有 ${share(Math.abs(p.qty) * pr)} 身家喺 ${t}。`) : '';
    const n = Math.min(1, max), dis = max < 1 ? 'disabled' : '';
    return `<div class="amount" data-t="${t}" data-act2="${act}" data-max="${max}" data-total="${total}" style="--at:${n / total};--ok:${max / total}">
      <div class="nudge"><button type="button" class="btn line2" data-act="nudge" data-n="-1" aria-label="${L('One share less', '少一股')}" ${dis}>−</button>
      <input type="range" class="range" min="0" max="${total}" step="1" value="${n}" aria-label="${L('How many shares', '買幾多股')}" ${dis}>
      <button type="button" class="btn line2" data-act="nudge" data-n="1" aria-label="${L('One share more', '多一股')}" ${dis}>+</button></div>
      <div class="ends soft num"><span>0%</span><span>${L('100% of your worth', '100% 身家')}</span></div>
      <p class="soft">${why}${held}</p>
      <p class="rentnote down">${rentNote(t, n)}</p>
      <button type="button" class="btn go" data-act="${act}" data-t="${t}" data-n="${n}" ${dis}>${amountText(t, act, n)}</button></div>`;
  }
  function amountText(t, act, n) {
    const c = n * s.price[t], word = act === 'buy' ? L('Buy ', '買 ') : L('Short ', '沽空 ');
    return n < 1 ? L('Drag the bar to pick an amount', '拉條滑桿揀數量')
      : `${word}${shares(n)}<small class="num">${price(c)}${L(', ', '，')}${L(Math.round(c / E.worth(s) * 100) + '% of your worth', '佔身家 ' + Math.round(c / E.worth(s) * 100) + '%')}</small>`;
  }
  // Warns while the bar moves, when the purchase would eat the rent money.
  function rentNote(t, n) {
    const left = s.cash - n * s.price[t], due = E.rentNow(s);
    return n > 0 && left < due ? L(`Leaves ${usd(left)} cash. ${bill()} is ${usd(due)}, ${days(s.rentIn)}.`, `之後剩返 ${usd(left)} 現金。${days(s.rentIn)}要交${bill()} ${usd(due)}。`) : '';
  }
  function setAmount(box, n) { // box: with shorts unlocked there are two bars
    const d = box.dataset, go = box.querySelector('.go');
    n = Math.max(0, Math.min(+d.max, n));
    box.querySelector('.range').value = n; // springs back when dragged into the grey part
    box.style.setProperty('--at', n / d.total);
    box.querySelector('.rentnote').textContent = rentNote(d.t, n);
    go.dataset.n = n; go.disabled = n < 1; go.innerHTML = amountText(d.t, d.act2, n);
  }
  sheet.addEventListener('input', e => { if (e.target.className === 'range') setAmount(e.target.closest('.amount'), +e.target.value); });

  const tradeSheet = t => () => {
    const p = s.pos[t], why = E.canTrade(s), up = E.maxAdd(s, t, 1), dn = E.maxAdd(s, t, -1), have = p ? Math.abs(p.qty) : 0;
    const b = (act, n, label, sub, line) => `<button type="button" class="btn ${line ? 'line2' : ''}" data-act="${act}" data-t="${t}" data-k="${label}" data-n="${n}" ${n < 1 ? 'disabled' : ''}>${L(label, BUTTONS[label])}<small class="num">${sub}</small></button>`;
    const g = p ? E.posValue(s, t) - p.cost : 0, gainNow = p ? usd(E.posValue(s, t)) + (g > 0 ? L(', gain ', '，賺 ') : g < 0 ? L(', loss ', '，蝕 ') : L(', even', '，打和')) + (g ? price(Math.abs(g)) : '') : '';
    const slide = (act, max) => amountBar(t, act, max) + b(act, max, act === 'buy' ? 'Buy max' : 'Short max', shares(max), 1);
    let h = head(`${t} ${price(s.price[t])}`, t === 'THR' ? L(`${int(s.thr.viewers)} viewers. New price ${days(s.thr.count)}.`, `${int(s.thr.viewers)} 人睇。${days(s.thr.count)}有新價。`) : tr(C.stocks[t].name) + L('. ', '。') + tr(C.stocks[t].kind) + L('.', '。'));
    h += chart(t);
    const odds = E.instinct(s, t);
    if (odds !== null) h += `<p><b>${odds}%</b> ${L('chance to rise tomorrow.', '機會聽日升。')}</p>`;
    h += `<p class="num">${L('Cash', '現金')} ${usd(s.cash)}${L('. ', '。')}${p ? L('You hold: ', '你揸住：') + holding(t) + L(', average ', '，均價 ') + price(p.cost / have) : L('You hold none.', '你冇揸到。')}</p>`;
    if (why) return h + `<p class="warn">${tr(why)}</p>` + answerBtn();
    if (E.shut(s)) return h + shutBox();
    if (!p || p.qty > 0) h += slide('buy', up);
    if (p && p.qty > 0) h += `<div class="two" style="margin-bottom:8px">${b('sell', Math.floor(have / 2), 'Sell half', shares(Math.floor(have / 2)), 1)}${b('sell', have, 'Sell all', gainNow, 1)}</div>`;
    if (s.skills.nerve >= E.T.shortLevel && (!p || p.qty < 0)) h += slide('short', dn);
    if (p && p.qty < 0) h += `<div class="two" style="margin-bottom:8px">${b('sell', Math.floor(have / 2), 'Close half', shares(Math.floor(have / 2)), 1)}${b('sell', have, 'Close all', gainNow, 1)}</div>`;
    const side = s.skills.nerve < E.T.shortLevel ? L(`Shorting (winning when ${t} falls) is locked. It needs Nerve ${E.T.shortLevel}, you have ${s.skills.nerve}.`, `沽空（跌就賺）未開。要膽量 ${E.T.shortLevel} 級，你而家 ${s.skills.nerve} 級。`)
      : !p ? '' : p.qty > 0 ? L(`Want to short ${t}? Sell all of it first. Owning and shorting the same stock cancel each other out.`, `想沽空 ${t}？先全部賣晒。同一隻股票又買又沽，賺蝕會互相抵銷。`) : L(`Want to buy ${t}? Close your short first.`, `想買 ${t}？先全部平倉。`);
    if (side) h += `<p class="soft" style="margin:6px 0 0;font-size:14px">${side}</p>`;
    h += `<p class="soft" style="margin:6px 0 0;font-size:14px">${L(`Nerve limit: ${Math.round(E.capShare(s, t) * 100)}% of your worth in ${t}.`, `膽量上限：${t} 最多佔你身家 ${Math.round(E.capShare(s, t) * 100)}%。`)}${t === 'THR' ? L(' THR has a smaller limit because it can move several times over in one night. $100 is always allowed.', 'THR 一晚可以升跌幾倍，所以上限細啲。$100 以內一定買得。') : ''}${s.skills.nerve >= 3 ? L(' A short closes itself before it can cost more than you put in.', '沽空會自動平倉，最多蝕晒你放低嘅錢。') : ''}</p>`;
    return h;
  };

  const skillSheet = () => head(L('Abilities', '能力'), L('Cash ' + usd(s.cash) + '. Permanent.', '現金 ' + usd(s.cash) + '。永久有效。')) + Object.keys(C.skills).map(k => {
    const x = C.skills[k], lv = s.skills[k], cost = E.skillCost(s, k);
    return `<div class="skill"><div><b>${tr(x.name)}</b><span class="pips" role="img" aria-label="${L('Level ' + lv + ' of 5', lv + ' 級，最高 5 級')}">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= lv ? 'on' : ''}"></i>`).join('')}</span>
      ${k === 'instinct' && s.phase === 'free' ? `<div class="soft" style="font-size:14px">${L('(Also sets how exact the chances are at the bank trading desk)', '（銀行交易枱見到嘅機率，都係靠呢個能力，級數越高越準）')}</div>` : ''}${k === 'tongue' && s.phase === 'free' ? `<div class="soft" style="font-size:14px">${L('(At the bank: 2% more of your winnings per level. Level 3 opens the chairman\'s office before you reach the top rank)', '（銀行都有用：每級分紅多 2%。3 級就唔使等升到最高職級，都入得主席房）')}</div>` : ''}
      <div style="font-size:14px">${lv ? L('Now: ', '而家：') : ''}${esc(tr(x.what[lv]))}</div>${lv < 5 ? `<div class="soft" style="font-size:14px">${L('Next: ', '下一級：')}${esc(tr(x.what[lv + 1]))}</div>` : ''}</div>
      ${cost === null ? `<b style="text-align:center">${L('Max', '滿級')}</b>` : `<button type="button" class="btn" data-act="upgrade" data-k="${k}" ${s.cash < cost || !E.playing(s) ? 'disabled' : ''}>${usd(cost)}<small>${L('Level ' + (lv + 1), (lv + 1) + ' 級')}</small></button>`}</div>`;
  }).join('');

  const debtSheet = () => {
    const most = Math.min(s.cash, s.debt), task = s.daily.find(d => d.id === 'repay' && !d.done);
    const goal = task ? Math.min(s.debt, task.target * 100 - s.log.repaid) : 0; // what is left of today's mission
    const b = (n, label) => `<button type="button" class="btn ${label === 'Pay all' ? '' : 'line2'}" data-act="repay" data-k="${label}" data-n="${n}" ${n < 1 || n > most || !E.playing(s) ? 'disabled' : ''}>${L(label, BUTTONS[label])}</button>`;
    return head(L('Debt ', '債務 ') + usd(s.debt), L('Cash ', '現金 ') + usd(s.cash)) + `<p>${L('Clear it to finish Chapter 1. You do not have to pay every week, but every 7 days 5% interest is added.', '還清就完成第一章。唔使每星期都還，但係每 7 日會加 5% 利息。')}</p>
      ${s.debt ? `<p>${L(`Next interest: <b>+${usd(E.interestNow(s))}</b>, ${days(s.rentIn)}. Paying $1,000 before then saves $50 every week. Paid money does not come back, so keep enough for rent.`, `下次利息：<b>+${usd(E.interestNow(s))}</b>，${days(s.rentIn)}。之前還 $1,000，每星期就慳 $50。還咗嘅錢攞唔返，記得留夠錢交租。`)}</p>` : ''}
      ${goal > 0 ? `<button type="button" class="btn" style="width:100%;margin-bottom:8px" data-act="repay" data-k="goal" data-n="${goal}" ${goal > most || !E.playing(s) ? 'disabled' : ''}>${L('Pay ', '還 ')}${usd(goal)}<small>${goal > most ? tr('Not enough cash') : L('Completes the daily mission', '完成每日任務')}</small></button>` : ''}
      <label for="pay-own">${L('Pay your own amount', '自己打銀碼')}</label>
      <div class="payown"><input id="pay-own" inputmode="numeric" autocomplete="off" maxlength="9" placeholder="${L('For example 135', '例如 135')}"><button type="button" class="btn" data-act="repay-own" ${most < 1 || !E.playing(s) ? 'disabled' : ''}>${L('Pay', '還')}</button></div>
      <div class="three">${b(10000, 'Pay $100')}${b(100000, 'Pay $1,000')}${b(Math.floor(most / 2), 'Pay half')}</div>
      <button type="button" class="btn" style="width:100%" data-act="repay" data-k="all" data-n="${most}" ${most < 1 || !E.playing(s) ? 'disabled' : ''}>${s.debt > 0 && s.cash >= s.debt ? L('Clear the debt', '還清債務') : L('Pay all your cash', '用晒現金還')}<small class="num">${usd(most)}</small></button>`;
  };

  /* Investment plans take the place of the debt button once the debt is cleared. */
  const planName = id => tr(C.plans.find(x => x.id === id).name);
  const part = n => Math.round(Math.abs(n) * 100) + '%';
  function planOdds(x) {
    if (x.p === 1) return L(`Always +${part(x.win)}.`, `穩賺 ${part(x.win)}。`);
    return L(`${part(x.p)} chance: +${part(x.win)}. ${part(1 - x.p)} chance: -${part(x.lose)}.`, `${part(x.p)} 機會賺 ${part(x.win)}，${part(1 - x.p)} 機會蝕 ${part(x.lose)}。`);
  }
  const share = () => Math.round(E.deskShare(s) * 100) + '%';
  const jobCard = () => `<div class="skill"><div><b>${tr(C.desk.ranks[s.desk.rank])}</b><div style="font-size:14px">${L(`${usd(E.deskBase(s))} a shift, plus ${share()} of what you win for the bank.`, `每更 ${usd(E.deskBase(s))}，幫銀行賺到錢再分 ${share()}。`)}</div><div class="soft" style="font-size:14px">${s.job ? L('Go to the trading desk to work.', '去交易枱開工。') : s.desk.trial ? L('You are taking the test now.', '你考緊試。') : s.day < s.desk.back ? L(`Next test from day ${s.desk.back}.`, `第 ${s.desk.back} 日先可以再考。`) : L('Pass a test and you are hired. Ask the manager.', '考試合格就請你。去搵經理。')}</div></div>
    ${s.job ? `<b style="text-align:center">${L('Hired', '已受聘')}</b>` : '<span></span>'}</div>`;
  /* The bank test. The line starts in the middle: green above, red below, and two lines you must not or want to reach. */
  const trialPart = (v, size) => { const p = v / size * 100; return `<b class="${cls(v)}">${v > 0 ? '+' : v < 0 ? '-' : ''}${Math.abs(p).toFixed(1)}%</b>`; };
  const trialLeft = () => { const n = s.desk.trial.end - s.day + (E.night(s) ? 0 : 1); return n === 1 ? L('1 day left', '仲有 1 日') : L(n + ' days left', '仲有 ' + n + ' 日'); };
  function trialChart(line, size) {
    const W = 320, H = 172, top = 24, bot = 144, mid = (top + bot) / 2, max = E.T.trialDays * E.T.deskSlots;
    const goal = size * E.T.trialGoal, x = i => (6 + i / max * (W - 12)).toFixed(1), y = v => Math.max(top - 4, Math.min(bot + 4, mid - v / goal * (mid - top))).toFixed(1), last = line[line.length - 1], n = line.length - 1;
    const pts = line.map((v, i) => x(i) + ',' + y(v)).join(' '), area = `M${x(0)} ${mid}L${pts.replace(/ /g, 'L').replace(/,/g, ' ')}L${x(n)} ${mid}z`;
    const text = (ty, a, b, c) => `<text x="6" y="${ty}" fill="${c}">${a}</text><text x="${W - 6}" y="${ty}" text-anchor="end" fill="${c}">${b}</text>`;
    return `<svg class="trial" viewBox="0 0 ${W} ${H}" role="img" aria-label="${L(`Bank test. Start ${usd(size)}, now ${usd(size + last)}, goal ${usd(size + goal)}, floor ${usd(size - goal)}.`, `銀行考試。起始 ${usd(size)}，而家 ${usd(size + last)}，目標 ${usd(size + goal)}，底線 ${usd(size - goal)}。`)}">
      <defs><clipPath id="t-up"><path d="M0 0h${W}v${mid}H0z"/></clipPath><clipPath id="t-dn"><path d="M0 ${mid}h${W}v${H - mid}H0z"/></clipPath></defs>
      <path d="M0 ${top}h${W}v${mid - top}H0z" fill="#4fe39a" opacity=".1"/><path d="M0 ${mid}h${W}v${bot - mid}H0z" fill="#ff8a96" opacity=".1"/>
      ${Array.from({ length: E.T.trialDays - 1 }, (_, i) => `<path d="M${x((i + 1) * E.T.deskSlots)} ${top}v${bot - top}" stroke="#2b3a47"/>`).join('')}
      <path d="M0 ${top}h${W}" stroke="#4fe39a" stroke-width="2"/><path d="M0 ${mid}h${W}" stroke="#a9b8c4" stroke-width="1.500" stroke-dasharray="4 4"/><path d="M0 ${bot}h${W}" stroke="#d3273e" stroke-width="3"/>
      ${n ? `<path d="${area}" fill="#4fe39a" opacity=".35" clip-path="url(#t-up)"/><path d="${area}" fill="#ff8a96" opacity=".35" clip-path="url(#t-dn)"/><g fill="none" stroke-width="2.500" stroke-linejoin="round"><polyline points="${pts}" stroke="#4fe39a" clip-path="url(#t-up)"/><polyline points="${pts}" stroke="#ff8a96" clip-path="url(#t-dn)"/></g>` : ''}
      <circle cx="${x(n)}" cy="${y(last)}" r="5" fill="${last < 0 ? '#ff8a96' : '#4fe39a'}" stroke="#0f1a24" stroke-width="2"/>
      ${text(top - 8, L('Goal: hired', '目標：請你') + ' +' + Math.round(E.T.trialGoal * 100) + '%', usd(size + goal), '#e8eef2')}${text(mid - 6, '', L('Start ', '起始資金 ') + usd(size), '#c3ced7')}${text(bot + 21, L('Max drawdown: failed', '最大回撤：唔合格') + ' -' + Math.round(E.T.trialDrop * 100) + '%', usd(size - size * E.T.trialDrop), '#e8eef2')}</svg>`;
  }
  function trialBox(x) {
    const v = x.line[x.line.length - 1], win = x.state === 'pass';
    return `<div class="desk"><p class="who">${win ? L('PASSED', '合格') : x.state === 'on' ? L('CLOSED 16:00', '16:00 收市') : L('FAILED', '唔合格')}</p>${trialChart(x.line, x.size)}
      <div class="total num">${trialPart(v, x.size)}</div>
      <p>${win ? L(`"You start tomorrow." The bank hired you and gave back your ${usd(E.T.trialFee)}.`, `「聽日返工。」銀行請咗你，仲退返 ${usd(E.T.trialFee)} 報名費。`)
        : x.state === 'on' ? L('Come back tomorrow morning. ', '聽日日頭再嚟。') + trialLeft() + L('.', '。')
        : (x.state === 'drop' ? L('You hit the red line. The test stops here.', '你掂到條紅線，考試即刻完。') : L('The week is over and you did not reach the goal.', '一個禮拜夠鐘，未去到目標。')) + ' ' + L(`The ${usd(E.T.trialFee)} fee is gone. Try again from day ${s.desk.back}.`, `${usd(E.T.trialFee)} 報名費冇得退。第 ${s.desk.back} 日可以再考。`)}</p></div>`;
  }
  /* The bank desk: a second market, open in the daytime, with the bank's money. */
  const HOURS = ['9:30', '11:00', '13:30', '15:00', '16:00'];
  let shiftEnd = null; // the result of the shift that just ended
  function shiftBox(r) {
    if (r.trial) return trialBox(r.trial) + (r.mates ? `<div class="desk" style="margin-top:10px"><p>${L('Today against the next desks', '今日同隔籬枱比較')}</p>${matesBox(r.pnl, r.mates, r.duel)}${scoreBox(r.score)}</div>` : '');
    return `<div class="desk"><p class="who">${L('CLOSED 16:00', '16:00 收市')}</p><div class="total num ${cls(r.pnl)}">${signed(r.pnl)}</div>
      <p>${r.pnl > 0 ? L('Made for the bank.', '幫銀行賺咗。') : r.pnl < 0 ? L('Lost for the bank. It is not your money.', '幫銀行蝕咗。唔使你賠。') : L('Nothing won, nothing lost.', '冇賺冇蝕。')}</p>
      ${matesBox(r.pnl, r.mates, r.duel)}${scoreBox(r.score)}<p class="num">${L('Your pay ', '你收 ')}<b>+${usd(r.base + r.bonus)}</b>${r.bonus ? L(` (${usd(r.base)} and a ${usd(r.bonus)} bonus)`, `（底薪 ${usd(r.base)}，分紅 ${usd(r.bonus)}）`) : ''}</p>
      ${r.promoted ? `<div class="promo"><b>${L('Promoted!', '升職喇！')}</b><p>${L('You are now ', '你而家係')}${tr(C.desk.ranks[s.desk.rank])}${L('.', '。')}</p><p class="num">${L('Bank money', '本金')} ${usd(E.T.desk[s.desk.rank - 1])} → <b>${usd(E.deskSize(s))}</b></p><p>${s.desk.rank === 1 ? L('You may now enter Research.', '以後入得研究部。') : L('You may now enter the chairman\'s office.', '以後入得主席房。')}</p></div>` : ''}${r.fired || !r.line ? '' : career({ rank: r.rank, line: r.line, start: r.start, today: Math.max(0, r.line.length - 1 - E.T.deskSlots) })}${r.fired ? `<p class="bad"><b>${L('You are fired.', '你俾人炒咗。')}</b> ${L(`They hire again on day ${s.desk.back}.`, `第 ${s.desk.back} 日先再請人。`)}</p>` : r.warned ? `<p class="bad">${L(`Warning ${r.warn} of ${E.T.deskOut}. That was too much to lose.`, `警告 ${r.warn} / ${E.T.deskOut}。蝕得太多。`)}</p>` : ''}</div>`;
  }
  function deskChart(h, step, name) { // the hours before, then a line where your day starts
    const W = 320, H = 92, lo = Math.min(...h), hi = Math.max(...h), n = E.T.deskPast + E.T.deskSlots, from = h.length - 1 - step, x = i => 4 + (i + E.T.deskPast - from) * (W - 92) / n, y = v => 14 + (hi - v) / (hi - lo || 1) * (H - 32);
    const pts = h.map((v, i) => x(i).toFixed(1) + ' ' + y(v).toFixed(1)), end = h[h.length - 1], col = end >= h[from] ? '#4fe39a' : '#ff8a96', ex = x(h.length - 1), ox = x(from);
    return `<svg class="dchart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${L(`${name}: lowest ${price(lo)}, highest ${price(hi)}, now ${price(end)}`, `${name}：最低 ${price(lo)}，最高 ${price(hi)}，而家 ${price(end)}`)}">
      <path d="M0 ${y(hi)}h${W - 82}M0 ${y(lo)}h${W - 82}" stroke="#2b3a47"/><path d="M${ox} 6v${H - 20}" stroke="#a9b8c4" stroke-dasharray="3 3"/><text x="${ox}" y="${H - 3}" text-anchor="middle" fill="#a9b8c4">9:30</text>
      <text x="${W}" y="${y(hi) + 4}" text-anchor="end" fill="#a9b8c4">${L('High ', '高 ')}${price(hi)}</text>${hi > lo ? `<text x="${W}" y="${y(lo) + 4}" text-anchor="end" fill="#a9b8c4">${L('Low ', '低 ')}${price(lo)}</text>` : ''}
      <polyline points="${pts.slice(0, from + 1).join(' ')}" fill="none" stroke="#8ea1b0" stroke-width="2" stroke-linejoin="round"/><polyline points="${pts.slice(from).join(' ')}" fill="none" stroke="${col}" stroke-width="2.500" stroke-linejoin="round"/><circle cx="${ex}" cy="${y(end)}" r="4.500" fill="${step ? col : '#e8eef2'}" stroke="#0f1a24" stroke-width="2"/></svg>`;
  }
  // The next desks, best first. Tap one to see that desk's day: the money line, and every bet.
  let mateAt = null;
  const MATES = () => [[L('You', '你'), L('Your own bets.', '你自己落嘅注。')], [L('Trend fan', '跟風嗰位'), L('Just went up? Buys. Just went down? Bets on a fall.', '頭先升就買升，頭先跌就買跌。')], [L('Always buys', '乜都買升'), L('Buys everything, every time.', '次次三隻都買升。')], [L('Nephew fan', '信姪仔嗰位'), L("Only follows the nephew's tip.", '淨係跟老細個姪仔嘅貼士。')]];
  function matesBox(mine, mates, duel) {
    if (!mates) return '';
    const who = MATES(), can = !!(duel && duel.length), list = [mine, ...mates].map((v, i) => [who[i][0], v, i]).sort((a, b) => b[1] - a[1] || a[2] - b[2]), tag = can ? 'button' : 'div';
    return `<div class="mates num" role="group" aria-label="${L('Today against the next desks', '今日同隔籬枱比較')}">${list.map(([w, v, m], i) => `<${tag}${can ? ` type="button" data-act="see-mate" data-m="${m}" aria-pressed="${mateAt === m}"` : ''} class="${m ? '' : 'me'}"><small>${i + 1}. ${w}</small><b class="${cls(v)}">${v ? signed(v) : '$0'}</b></${tag}>`).join('')}</div>${!can ? '' : mateAt === null ? `<p class="soft tapme">${L('Tap a desk to see its chart and every bet.', '撳其中一位，睇佢張圖同每次點買。')}</p>` : mateDay(duel, mateAt)}`;
  }
  function mateDay(duel, m) {
    const line = k => duel.reduce((a, v) => a.concat(a[a.length - 1] + v.got[k].reduce((x, y) => x + y, 0)), [0]), a = line(m), you = m ? line(0) : null, all = a.concat(you || []), hi = Math.max(...all), lo = Math.min(...all), W = 320, H = 118, n = E.T.deskSlots;
    const x = i => 18 + i * (W - 108) / n, y = v => 14 + (hi - v) / (hi - lo || 1) * (H - 42), pts = l => l.map((v, i) => x(i).toFixed(1) + ' ' + y(v).toFixed(1)).join(' '), end = a.length - 1, col = a[end] < 0 ? '#ff8a96' : '#4fe39a', w = MATES()[m];
    let ya = y(a[end]) + 4, yb = you ? y(you[end]) + 4 : 0; if (you && Math.abs(ya - yb) < 15) { const mid = Math.max(18, Math.min(H - 30, (ya + yb) / 2)), up = a[end] >= you[end] ? -1 : 1; ya = mid + up * 7.5; yb = mid - up * 7.5; }
    const tag = (t, v, yy, c) => `<text x="${x(end) + 10}" y="${yy}" fill="${c}">${t} ${v ? signed(v) : '$0'}</text>`;
    return `<div class="mateday"><h3>${w[0]}<span class="num ${cls(a[end])}">${a[end] ? signed(a[end]) : '$0'}</span></h3><p>${w[1]}</p>
      <svg class="dchart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${w[0]} ${a.map((v, i) => HOURS[i] + ' ' + (v ? signed(v) : '$0')).join(', ')}"><path d="M8 ${y(0)}H${x(n)}" stroke="#a9b8c4" stroke-dasharray="3 3"/>${HOURS.slice(0, n + 1).map((h, i) => `<text x="${x(i)}" y="${H - 4}" text-anchor="middle" fill="#a9b8c4">${h}</text>`).join('')}
      ${you ? `<polyline points="${pts(you)}" fill="none" stroke="#ffd93b" stroke-width="2" stroke-dasharray="6 4"/>${tag(L('You', '你'), you[end], yb, '#ffd93b')}` : ''}<polyline points="${pts(a)}" fill="none" stroke="${col}" stroke-width="3" stroke-linejoin="round"/><circle cx="${x(end)}" cy="${y(a[end])}" r="4.500" fill="${col}" stroke="#0f1a24" stroke-width="2"/>${tag(m ? L('This desk', '佢') : L('You', '你'), a[end], ya, col)}</svg>
      <table class="num"><thead><tr><th scope="col">${L('Time', '時間')}</th>${C.desk.stocks.map(c => `<th scope="col">${c.t}</th>`).join('')}</tr></thead><tbody>${duel.map((v, i) => `<tr><th scope="row">${HOURS[i]}</th>${v.pos[m].map((d, k) => `<td>${d ? `${d > 0 ? L('▲ Rise', '▲ 買升') : L('▼ Fall', '▼ 買跌')}<b class="${cls(v.got[m][k])}">${v.got[m][k] ? signed(v.got[m][k]) : '$0'}</b>` : `<span class="soft">${L('No bet', '冇買')}</span>`}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  }
  // What a tip is worth once you have seen today's numbers in Research: 80% right and good news = about 80% to rise. 30% right = it is more likely to fall.
  function tipMeans(t) {
    if (!s.today.met[t.src]) return '';
    const q = Math.round(s.desk.right[t.src] * 100), rise = t.up ? q : 100 - q, k = Math.max(rise, 100 - rise);
    return `<span class="means num ${Math.abs(rise - 50) < 5 ? '' : rise > 50 ? 'up' : 'down'}">${Math.abs(rise - 50) < 5 ? L('So: close to a coin flip', '即係：差唔多擲銀仔') : rise > 50 ? L(`So: about ${k}% to rise`, `即係：約 ${k}% 機會升`) : L(`So: about ${k}% to fall`, `即係：約 ${k}% 機會跌`)}</span>`;
  }
  const heard = (x, i) => { const v = x.step && (x.told || []).find(k => k.t === i); return !v || v.ok === null ? '' : `<p class="heard ${v.ok ? 'up' : 'down'}">${v.ok ? '✓' : '✗'} ${L('Last time: ', '上一輪：')}${tr(C.desk.sources[v.src].name)}${v.ok ? L(' was right', '講啱咗') : L(' was wrong', '講錯咗')}</p>`; };
  const labHint = () => { // who you have not asked yet today
    const lost = !(s.today.met[1] && s.today.met[2]), out = [];
    if (!s.today.met[0]) out.push(E.access(s, 'r') ? L('Research tells you its own number. Look in there first.', '研究部今日準唔準，入去問下就知。') : L('Research opens when you are promoted, or at Market Instinct 3.', '研究部要升職，或者市場直覺 3 級先入得。'));
    if (lost) out.push(L('The printer guy (yellow shirt) and the nephew (dark glasses) stand somewhere else every day. Find them in the bank to see how often they are right.', '影印機同事（黃衫）同老細個姪仔（戴黑超）日日企唔同位。喺銀行搵到佢哋，先知今日幾準。'));
    return out.length ? `<p class="hint">${out.join('<br>')}</p>` : '';
  };
  const scoreBox = a => a ? `<p class="num">${L('Tips that came true today: ', '今日貼士講中：')}${a.map((v, i) => `${tr(C.desk.sources[i].name)} ${v[0]}/${v[1]}`).join(L(', ', '，'))}</p>` : '';
  /* The promotion chart. Green line on top: get over it and you are promoted. Red line: end the day under it and you get a warning. */
  function careerChart(line, rank, start, size, today) { // today = the point where this shift began
    const W = 340, H = 150, from = E.T.deskUp[rank], goal = E.T.deskUp[rank + 1], red = start - size * E.T.deskWarn, last = line[line.length - 1];
    const hi = Math.max(goal || 0, ...line, from + size * .03), lo = Math.min(red, from, ...line), top = 26, bot = 126, y = v => +(bot - (v - lo) / (hi - lo) * (bot - top)).toFixed(1), n = Math.max(line.length + 3, 9), x = i => +(8 + i / (n - 1) * (W - 16)).toFixed(1);
    const pts = line.map((v, i) => x(i) + ' ' + y(v)), good = last >= start, col = good ? '#4fe39a' : '#ff8a96', gy = goal ? y(goal) : top, ry = y(red), end = line.length - 1, tx = x(today);
    const t = (ty, a, b, c) => `<text x="8" y="${ty}" fill="${c}">${a}</text><text x="${W - 8}" y="${ty}" text-anchor="end" fill="${c}">${b}</text>`;
    return `<svg class="career" viewBox="0 0 ${W} ${H}" role="img" aria-label="${goal ? L(`Promotion chart. You made ${usd(last)} for the bank. The promotion line is ${usd(goal)}.`, `升職圖。你幫銀行賺咗 ${usd(last)}，升職線係 ${usd(goal)}。`) : L(`You made ${usd(last)} for the bank.`, `你幫銀行賺咗 ${usd(last)}。`)}">
      ${goal ? `<path d="M0 0h${W}v${gy}H0z" fill="#4fe39a" opacity=".16"/>` : ''}<path d="M${tx} ${ry}H${W}V${H}H${tx}z" fill="#ff8a96" opacity=".16"/><path d="M${tx} ${gy}V${H}" stroke="#5f7282" stroke-dasharray="2 4"/>
      ${[1, 2, 3].map(i => `<path d="M0 ${(gy + (ry - gy) * i / 4).toFixed(1)}h${W}" stroke="#1f2c38"/>`).join('')}
      ${goal ? `<path d="M0 ${gy}h${W}" stroke="#4fe39a" stroke-width="2"/>` : ''}<path d="M${tx} ${ry}H${W}" stroke="#ff5f70" stroke-width="2" stroke-dasharray="5 4"/>
      ${end ? `<path d="M${pts[0]}L${pts.join('L')}L${x(end)} ${H}L${x(0)} ${H}z" fill="${col}" opacity=".14"/><polyline points="${pts.join(' ')}" fill="none" stroke="${col}" stroke-width="2.500" stroke-linejoin="round"/>` : ''}
      <circle cx="${x(end)}" cy="${y(last)}" r="5" fill="${col}" stroke="#0b1118" stroke-width="2"/>
      ${goal ? t(gy - 8, L('Promotion line', '升職線'), usd(goal), '#8ff0bf') : ''}<text x="${W - 8}" y="${Math.min(H - 6, ry + 16)}" text-anchor="end" fill="#ffb3bb">${L('Warning ', '警告線 ')}${usd(red).replace('$-', '-$')}</text></svg>`;
  }
  // The chart with its words: what you get when you cross the line, and your last shifts.
  function career(o = {}) {
    const rank = o.rank === undefined ? s.desk.rank : o.rank, line = o.line || E.deskLog(s), start = o.start === undefined ? s.desk.profit : o.start, size = E.T.desk[rank], goal = E.T.deskUp[rank + 1], left = goal - line[line.length - 1], rec = s.desk.recent || [];
    return `<section class="panel"><h3>${goal ? L(`Road to ${tr(C.desk.ranks[rank + 1])}`, `升做${tr(C.desk.ranks[rank + 1])}`) : L('Your profit for the bank', '你幫銀行賺嘅錢')}<span class="num">${goal ? left > 0 ? L(`${usd(left)} to go`, `仲差 ${usd(left)}`) : L('Over the line!', '過咗線！') : usd(line[line.length - 1])}</span></h3>
      ${careerChart(line, rank, start, size, o.today === undefined ? line.length - 1 : o.today)}
      ${goal ? `<p class="num grow">${L('Bank money you trade', '你玩嘅本金')} <b>${usd(size)}</b> → <b class="up">${usd(E.T.desk[rank + 1])}</b></p>` : ''}
      ${rec.length && !o.short ? `<p class="recent num"><span>${L('Last shifts', '最近幾更')}</span>${rec.map(v => `<b class="${cls(v)}">${v ? signed(v) : '$0'}</b>`).join('')}</p>` : ''}</section>`;
  }
  function rankBar(plus = 0) { // how far to the next rank
    const r = s.desk.rank, need = E.T.deskUp[r + 1], from = E.T.deskUp[r], now = Math.max(from, s.desk.profit + plus);
    if (!s.job) return '';
    if (!need) return `<div class="rank"><b>${L('Top rank: ', '最高職級：')}${tr(C.desk.ranks[r])}</b></div>`;
    return `<div class="rank num"><b>${L(`Next rank: ${tr(C.desk.ranks[r + 1])}`, `下一級：${tr(C.desk.ranks[r + 1])}`)}</b><span>${usd(now)} / ${usd(need)}</span><i><u style="width:${Math.min(100, Math.max(0, (now - from) / (need - from) * 100))}%"></u></i>
      <small>${L(`Total profit made for the bank. Losses take it back. Then you trade ${usd(E.T.desk[r + 1])}${r ? ' and may enter the chairman\'s office' : ' and may enter Research'}.`, `計你幫銀行賺嘅總數，蝕咗會扣返。升咗會用 ${usd(E.T.desk[r + 1])} 買賣，${r ? '仲入得主席房' : '仲入得研究部'}。`)}</small></div>`;
  }
  // The trading screen. The same frame before, during and after a shift. step: which hour is lit, -1 = not open yet.
  function shell({ step, pnl, rank, side, main, foot, trial = s.desk.trial, level = s.desk.rank }) { // level: the rank you had during this shift
    const size = E.T.desk[level], kpi = (k, v) => `<div><small>${k}</small><b class="num">${v}</b></div>`;
    return `<div class="desk term"><header class="tbar"><b>${trial ? L('Bank test', '銀行考試') : tr(C.desk.ranks[level])}</b><ol class="num">${HOURS.map((h, i) => `<li${i === step ? ' aria-current="step"' : i < step ? ' class="done"' : ''}>${h}</li>`).join('')}</ol><button type="button" class="x" data-act="close-sheet">${L('Close', '關閉')}</button></header>
      <div class="tsum"><div class="pnl"><small>${L('P&amp;L today', '今日 P&amp;L')}</small><b class="num ${cls(pnl)}">${pnl ? signed(pnl) : '$0'}</b><i class="num ${cls(pnl)}">${pnl > 0 ? '+' : ''}${(pnl / size * 100).toFixed(2)}%</i></div>${kpi(L('Bank money', '本金'), usd(size))}${kpi(L('Against desks', '同事排名'), rank)}${trial ? kpi(L('Time', '時間'), s.desk.trial ? trialLeft() : '-') : kpi(L('Warnings', '警告'), `${s.desk.warn} / ${E.T.deskOut}`)}</div>
      <div class="tgrid${side ? '' : ' one'}">${side ? `<div class="tside">${side}</div>` : ''}<div class="tmain">${main}</div></div>
      <div class="tgo">${foot}</div></div>`;
  }
  // Before the bell: the same screen, waiting for you to start
  function deskWait() {
    const why = E.noShift(s), trial = s.desk.trial;
    return shell({ step: -1, pnl: 0, rank: '-',
      side: trial ? `<section class="panel"><h3>${L('Test result so far', '考試表現')}</h3>${trialChart(trial.line, E.deskSize(s))}</section>` : career(),
      main: `${why ? `<p class="hint"><b>${tr(why)}</b></p>` : ''}${answerBtn()}<section class="panel"><h3>${L('Who to believe today', '今日信邊個？')}</h3>${C.desk.sources.map((c, i) => `<div class="src">${World.face(i)}<b>${tr(c.name)}</b>${s.today.met[i] ? `<span class="num ${s.desk.right[i] >= .55 ? 'up' : s.desk.right[i] <= .45 ? 'down' : ''}">${L(`right ${rightNow(i)}%`, `${rightNow(i)}% 準`)}</span>` : `<span class="soft">${i ? L('not found yet', '未搵到') : L('not asked yet', '未問')}</span>`}</div>`).join('')}<p class="soft">${L('Every day one of them is right most of the time. A low number helps too: do the opposite.', '每日總有一個好準。數字低都有用：同佢買相反。')}</p>${labHint()}</section>
        ${C.desk.stocks.map(c => `<div class="hk panel"><div><b>${c.t}</b><small>${tr(c.name)}</small></div><div class="r"><small>${L('Opens 9:30', '9:30 開市')}</small></div></div>`).join('')}
        <section class="panel rules"><h3>${L('The rules', '規則')}</h3><p>${L('Four decisions a day, 9:30 to 16:00.', '9:30 到 16:00，一日決定四次。')}</p><p>${L('High and Low on a chart are the top and bottom of the line so far. The price can break through either one.', '圖上面嘅「高」同「低」，係條線到而家為止嘅最高同最低位。價錢隨時可以穿。')}</p><p class="num">${trial ? L('Make 10% and you are hired. Lose 10% at any moment and you fail.', '賺到 10% 就請你。任何時候蝕到 10% 就唔合格。') : L(`Win, and ${share()} is yours. Lose more than ${usd(E.deskSize(s) * E.T.deskWarn)} in a shift, and you get a warning. ${E.T.deskOut} warnings and you are out.`, `賺到分你 ${share()}。一更蝕多過 ${usd(E.deskSize(s) * E.T.deskWarn)} 就警告一次，夠 ${E.T.deskOut} 次就炒。`)}</p></section>`,
      foot: `<button type="button" class="btn go" data-act="desk-start" ${why ? 'disabled' : ''}>${trial ? L('Start today\'s shift', '開始今日') : L('Start the shift', '開工')}${trial ? '' : `<small>+${usd(E.deskBase(s))}</small>`}</button>` });
  }
  const betWas = (x, i) => { const d = x.duel && x.duel.length === x.step ? x.duel[x.step - 1].pos[0][i] : 0; return d ? L(d > 0 ? ' (rises)' : ' (falls)', d > 0 ? '買升' : '買跌') : ''; };
  function deskBoard() { // the trading screen
    const x = s.desk.shift, trial = s.desk.trial, size = E.deskSize(s), bet = [[-1, L('Falls', '買跌')], [0, L('Skip', '唔掂')], [1, L('Rises', '買升')]];
    const rank = 1 + (x.mates || [0, 0, 0]).filter(v => v > x.pnl).length;
    return shell({ step: x.step, pnl: x.pnl, rank: x.step ? `${rank} / 4` : '-', side: `${trial ? `<section class="panel"><h3>${L('Test result so far', '考試表現')}</h3>${trialChart(trial.line, size)}</section>` : career({ line: E.deskLog(s).concat((x.line || [0, x.pnl]).slice(1, x.step + 1).map(v => s.desk.profit + v)), today: E.deskLog(s).length - 1, short: true })}
        <section class="panel mb"><h3>${L('Next desks', '隔籬枱同事')}</h3>${matesBox(x.pnl, x.mates || [0, 0, 0], x.duel)}</section>`,
      main: `${labHint()}${C.desk.stocks.map((c, i) => {
        const h = x.hist[i], odds = E.deskOdds(s, i), t = x.tips.find(k => k.t === i), moved = x.step > 0;
        return `<div class="hk panel"><div><b>${c.t}</b><small>${tr(c.name)}</small></div><div class="r num"><b>${price(x.price[i])}</b><small class="${moved ? cls(h[h.length - 1] - h[h.length - 2]) : ''}">${moved ? pct(h[h.length - 2], h[h.length - 1]) : L('Open', '開市')}</small></div>
          ${deskChart(h, x.step, c.t)}${t ? `<p class="tip">${World.face(t.src)}<b>${tr(C.desk.sources[t.src].name)}${s.today.met[t.src] ? `<small class="num">${L(`right ${Math.round(s.desk.right[t.src] * 100)}% today`, `今日 ${Math.round(s.desk.right[t.src] * 100)}% 準`)}</small>` : ''}</b>${tr(c[t.up ? 'up' : 'down'][t.line])}${tipMeans(t)}</p>` : ''}${heard(x, i)}
          <div class="bets" role="group" aria-label="${c.t}">${bet.map(([d, w]) => `<button type="button" data-act="desk-set" data-i="${i}" data-d="${d}" aria-pressed="${x.pos[i] === d}">${w}</button>`).join('')}</div>
          ${odds === null && !x.last[i] ? '' : `<p class="num">${odds === null ? '' : L(`${odds}% chance to rise`, `${odds}% 機會升`)}${x.last[i] ? ` ${L('Last hour', '上個時段')}${betWas(x, i)} <b class="${cls(x.last[i])}">${signed(x.last[i])}</b>` : ''}</p>`}</div>`;
      }).join('')}
      <p class="fineprint num">${L(`Each choice puts ${usd(E.deskPart(s))} of the bank's money in. Everything is closed at 16:00.`, `每隻落銀行 ${usd(E.deskPart(s))}。16:00 自動平晒倉。`)}</p>`,
      foot: `<button type="button" class="btn go" data-act="desk-next">${x.step === E.T.deskSlots - 1 ? L('Close the market', '等收市') : L('Go to ', '去到 ') + HOURS[x.step + 1]}</button>` });
  }
  const jobSheet = () => {
    if (s.desk.shift) return deskBoard();
    const title = head(s.job || shiftEnd || s.desk.trial ? L('Trading desk', '交易枱') : L('Bank manager', '銀行經理'), L('Your cash ', '你現金 ') + usd(s.cash));
    if (shiftEnd) return shell({ level: shiftEnd.rank === undefined ? s.desk.rank : shiftEnd.rank, trial: !!shiftEnd.trial, step: E.T.deskSlots, pnl: shiftEnd.pnl, rank: shiftEnd.mates ? `${1 + shiftEnd.mates.filter(v => v > shiftEnd.pnl).length} / 4` : '-', side: '', main: shiftBox(shiftEnd), foot: `<button type="button" class="btn go" data-act="close-sheet">${L('Done for the day', '收工')}</button>` });
    if (s.desk.trial) return deskWait();
    if (!s.job) {
      const wait = s.day < s.desk.back, size = E.deskSize(s), fee = usd(E.T.trialFee), poor = s.cash < E.T.trialFee;
      return title + `<p>${wait ? L('"You again. Give me a few days."', '「又係你？俾我冷靜幾日先。」') : L('"Everyone says they can trade. Take the test."', '「個個都話自己識炒。考個試先啦。」')}</p>
        <div class="desk">${trialChart([0], size)}</div>
        <p style="margin-top:12px">${L(`You get ${usd(size)} of the bank's money for ${E.T.trialDays} days. Make 10% and you are hired. Lose 10% at any moment and you fail.`, `銀行俾 ${usd(size)} 你玩 ${E.T.trialDays} 日。賺到 10% 就請你。任何時候蝕到 10% 就唔合格。`)}</p>
        <p>${L(`The test costs ${fee}. Pass and you get it back. Fail and it is gone, and you wait ${E.T.trialWait} days.`, `報名費 ${fee}。合格退返俾你。唔合格就冇咗，仲要等 ${E.T.trialWait} 日先再考。`)}</p>
        <p class="soft">${L('Miss a day and you lose that day. The test has no pay.', '有一日唔嚟，嗰日就蝕咗。考試期間冇人工。')}</p>
        <button type="button" class="btn" style="width:100%" data-act="start-trial" ${wait || poor || s.debt ? 'disabled' : ''}>${wait ? L(`Try again from day ${s.desk.back}`, `第 ${s.desk.back} 日先可以再考`) : L('Take the test', '報名考試')}<small class="num">${poor && !wait ? tr('Not enough cash.') : fee}</small></button>`;
    }
    return deskWait();
  };
  const cafeSheet = () => {
    const why = E.noShift(s);
    return head(L('Cafe', '茶餐廳'), L('Cash ', '現金 ') + usd(s.cash)) + `<p>${s.today.worked ? s.today.tired ? L('Good shift. You are too tired to trade. Go home and sleep.', '今日辛苦晒。攰到買賣唔到，返屋企瞓啦。') : tr(why) : why ? tr(why) : L('The boss looks at your shoes. "You start now."', '老細望一望你對鞋：「即刻開工。」')}</p>
      <p class="soft">${L('Safe money, but hard work. After a shift you are too tired to trade that evening.', '穩陣，但係好攰。開完工，嗰晚就冇力買賣，要瞓覺。')}</p>
      ${answerBtn()}<button type="button" class="btn" style="width:100%" data-act="work" ${why ? 'disabled' : ''}>${L('Work a shift', '開工')}<small>+${usd(E.shiftPay(s))}</small></button>`;
  };
  let viewing = null; // the home opened on the property site
  const KIND = { trade: () => L('Stocks, bought and sold', '買賣股票'), plan: () => L('Put into ', '存入'), back: () => L('Back from ', '到期：'), let: () => L('Rent from ', '租客交租：'), rent: () => L('Rent', '交租'), loan: () => L('Home loan', '供樓／還樓債'), home: () => L('Home', '樓宇買賣'), cafe: () => L('Cafe shift', '茶餐廳人工'), desk: () => L('Bank pay', '銀行人工'), test: () => L('Bank test fee', '銀行考試費'), debt: () => L('Debt paid back', '還債'), skill: () => L('Skill upgrade', '升級能力'), mission: () => L('Mission rewards', '任務獎金'), event: () => L('Things that happened', '突發事'), other: () => L('Other', '其他') };
  const bookName = b => KIND[b.k]() + (b.x && b.k !== 'home' ? C.plans.some(p => p.id === b.x) ? planName(b.x) : homeName(b.x) : '');
  const bankSheet = () => { // the last 30 days, kept up to date
    const list = s.book.filter(b => b.d > s.day - 30).reverse(), sum = f => list.filter(f).reduce((a, b) => a + b.n, 0), dates = [...new Set(list.map(b => b.d))];
    return `<div class="site"><div class="url"><i></i><i></i><i></i><span>${L('my-bank / statement', '我的銀行 / 月結單')}</span><button type="button" data-act="close-sheet">${L('Close', '關閉')}</button></div>
      <h2>${L('Statement', '月結單')}</h2><p class="soft num">${L(`Day ${Math.max(1, s.day - 29)} to day ${s.day}. Updated all the time.`, `第 ${Math.max(1, s.day - 29)} 日至第 ${s.day} 日，每日更新。`)}</p>
      <div class="terms num"><span>${L('Cash now', '而家現金')}<b>${usd(s.cash)}</b></span><span>${L('Money in', '收入')}<b class="up">+${usd(sum(b => b.n > 0))}</b></span><span>${L('Money out', '支出')}<b class="down">-${usd(-sum(b => b.n < 0))}</b></span></div>
      <h3>${L('Deposits and funds', '存款同基金')}</h3>${s.plans.length ? `<ul class="running num">${s.plans.slice().sort((a, b) => a.day - b.day).map(k => `<li><span><b>${planName(k.id)}</b> ${usd(k.amount)}</span><span>${L(`in day ${k.day - C.plans.find(p => p.id === k.id).days}, back day ${k.day}`, `第 ${k.day - C.plans.find(p => p.id === k.id).days} 日放，第 ${k.day} 日返`)}</span></li>`).join('')}</ul>` : `<p class="soft">${L('Nothing locked now.', '而家冇鎖住嘅錢。')}</p>`}
      ${dates.map(d => `<h3>${L('Day ' + d, '第 ' + d + ' 日')}</h3><ul class="running num">${list.filter(b => b.d === d).map(b => `<li><span>${bookName(b)}</span><b class="${cls(b.n)}">${signed(b.n)}</b></li>`).join('')}</ul>`).join('') || `<p class="soft">${L('No records yet. They start from today.', '未有記錄，由今日開始記。')}</p>`}</div>`;
  };
  const site = (inner, url = L('nest-finder / homes', '搵屋網 / 放盤')) => `<div class="site"><div class="url"><i></i><i></i><i></i><span>${url}</span><button type="button" data-act="close-sheet">${L('Close', '關閉')}</button></div>${inner}</div>`;
  let keepOld = false; // rent out the old home instead of trading it in
  let part1 = 'least'; // how much of the price to pay now: least, half or cost
  const weekRate = r => (r * 100).toFixed(2) + '%';
  const agentSheet = () => {
    const value = E.homeValue(s), worse = x => x.price * 100 < value;
    const tag = x => s.home === x.id ? L('Yours', '你屋企') : s.lets.includes(x.id) ? L('Rented out', '放緊租') : worse(x) ? L('Smaller than yours', '細過你間') : L('For sale', '放售中');
    if (!viewing) return site(`<h2>${L('Find your nest', '搵返個竇')}</h2><p class="soft num">${L('No agent fee. Pay a part now, the rest every week. You have ', '免佣。俾首期先，之後每星期供。你有 ')}${usd(s.cash)}${L('.', '。')}</p><div class="homes">` + C.homes.map(x => `
      <button type="button" class="listing" data-act="home-view" data-id="${x.id}"><span class="pic">${Room.picture(lookOf(x.id))}<em>${tag(x)}</em></span><span class="info"><b>${tr(x.name)}</b><b class="num">${usd(x.price * 100)}</b><small class="soft num">${x.price * 100 <= value ? '&nbsp;' : L(`From ${usd(E.homeTerms(s, x.id).least)} now`, `首期 ${usd(E.homeTerms(s, x.id).least)} 起`)}</small></span></button>`).join('') + '</div>' + (s.mort ? `<h2 style="margin-top:18px">${L('Pay back your home loan', '還樓債')}</h2>` + loanCard() : ''));
    const x = C.homes.find(k => k.id === viewing), top = `<button type="button" class="back" data-act="home-view" data-id="">${L('← All homes', '← 所有樓盤')}</button><div class="pic big">${Room.picture(lookOf(x.id))}</div>
      <div class="info"><h2>${tr(x.name)}</h2><b class="num">${usd(x.price * 100)}</b></div><p>${tr(x.text)}</p>`;
    if (s.home === x.id) return site(top + (s.mort ? loanCard() : `<p>${L('You live here. It is all yours.', '你而家住緊呢間。已經供晒。')}</p><p class="num">${L(`Buy a bigger home and you can keep this one. Tenants pay ${usd(E.letRent(x.id))} every 7 days.`, `買間大啲嘅，呢間可以留低放租。租客每 7 日交 ${usd(E.letRent(x.id))}。`)}</p>`));
    if (s.lets.includes(x.id)) return site(top + `<div class="terms num"><span>${L('Rent every 7 days', '每 7 日收租')}<b class="up">+${usd(E.letRent(x.id))}</b></span><span>${L('Next rent', '下次收租')}<b>${L('Day ', '第 ')}${(Math.floor(s.day / 7) + 1) * 7}${L('', ' 日')}</b></span></div><button type="button" class="btn line2" style="width:100%" data-act="sell-let" data-id="${x.id}">${L('Sell this home', '賣咗呢間')}<small class="num">+${usd(x.price * 100)}</small></button>`);
    if (worse(x)) return site(top + `<p class="soft">${tr('You already own this or better.')}</p>`);
    const canKeep = !!s.home && !s.mort, stay = canKeep && keepOld;
    const o = E.homeTerms(s, x.id, undefined, stay), sums = { least: o.least, half: Math.round((o.least + o.cost) / 200) * 100, cost: o.cost }, pay = sums[part1], t = E.homeTerms(s, x.id, pay, stay), short = pay - s.cash, open = s.phase === 'free' && !s.debt;
    const pickBtn = (k, w) => `<button type="button" class="btn line2" data-act="home-part" data-k="${k}" aria-pressed="${part1 === k}">${w}<small class="num">${usd(sums[k])}</small></button>`;
    const note = !open ? tr('Clear the debt first.') : short > 0 ? L(`You need ${usd(short + 99)} more in cash. Stocks do not count.`, `仲差 ${usd(short + 99)} 現金。股票唔計。`) : L(`You keep ${usd(-short)} in cash.`, `之後仲有 ${usd(-short)} 現金。`);
    const oldBtn = (k, w, sub) => `<button type="button" class="btn line2" data-act="old-home" data-k="${k}" aria-pressed="${stay === !!k}">${w}<small class="num">${sub}</small></button>`;
    return site(top + `${canKeep ? `<p style="margin-bottom:6px"><b>${L('Your old home', '舊嗰間點算？')}</b></p><div class="three two parts">${oldBtn('', L('Trade it in', '換入'), '-' + usd(value))}${oldBtn('1', L('Rent it out', '留低放租'), '+' + usd(E.letRent(s.home)) + L(' / 7 days', ' / 7 日'))}</div>` : s.home ? `<p class="num">${L(`Your home is taken in for ${usd(value)}${s.mort ? ', and its loan is paid off' : ''}.`, `你間屋當 ${usd(value)} 換入${s.mort ? '，舊貸款會還清' : ''}。`)}</p>` : ''}
      <p style="margin-bottom:6px"><b>${L('Pay now', '而家俾幾多？')}</b></p><div class="three parts">${pickBtn('least', L('Least', '最少首期'))}${pickBtn('half', L('More', '俾多啲'))}${pickBtn('cost', L('All of it', '一次過'))}</div>
      <div class="terms num">${t.loan ? `<span>${L('The bank lends', '銀行借你')}<b>${usd(t.loan)}</b></span><span>${L('Every 7 days', '每 7 日供')}<b>${usd(t.week)}</b></span><span>${L('Interest a week', '每星期利息')}<b>${weekRate(t.rate)}</b></span>` : `<span>${L('No loan', '唔使借')}<b>$0</b></span><span>${L('Every 7 days', '每 7 日供')}<b>$0</b></span>`}</div>
      <p class="soft num">${note}${t.loan ? L(' Miss two payments in a row and the bank sells it.', ' 連續兩期冇供，銀行就會收樓。') : ''}</p>
      <button type="button" class="btn" style="width:100%" data-act="buy-home" data-id="${x.id}" data-n="${pay}" ${open && short <= 0 ? '' : 'disabled'}>${t.loan ? L('Pay the down payment', '俾首期，買呢間') : L('Buy this home', '買呢間')}<small class="num">${usd(pay)}</small></button>
      ${t.loan ? `<p class="soft" style="font-size:14px;margin:10px 0 0">${L('A bank job cuts the down payment. Silver Tongue and money locked at the bank cut the interest.', '喺銀行返工，首期少啲。口才高，或者喺銀行鎖多啲錢，利息就平啲。')}</p>` : ''}`);
  };
  function loanCard() {
    const m = s.mort, left = m.loan, b = (n, w) => `<button type="button" class="btn line2" data-act="pay-loan" data-n="${n}" ${n < 1 || n > s.cash ? 'disabled' : ''}>${w}<small class="num">${usd(n)}</small></button>`;
    return `<div class="terms num"><span>${L('Left to pay', '仲欠')}<b>${usd(left)}</b></span><span>${L('Next: ', '下期：')}${days(s.rentIn)}<b>${usd(E.rentNow(s))}</b></span><span>${L('Interest a week', '每星期利息')}<b>${weekRate(m.rate)}</b></span></div>
      ${m.missed ? `<p class="warn">${L('You missed one payment. Miss the next and the bank sells the home.', '你漏咗一期。下期再冇交，銀行就會收樓。')}</p>` : ''}
      <p class="soft num">${L(`Pay it off early and you save interest. You have ${usd(s.cash)}.`, `早啲還就慳返利息。你有 ${usd(s.cash)}。`)}</p>
      <div class="three">${b(Math.min(left, 100000), L('A bit', '還少少'))}${b(Math.round(left / 200) * 100, L('Half', '還一半'))}${b(left, L('All', '還晒'))}</div>${!m.missed && E.mortRate(s) < m.rate ? `<button type="button" class="btn line2" style="width:100%;margin-top:8px" data-act="ask-refi">${L('Switch to cheaper interest', '轉做平啲嘅利息')}<small class="num">${weekRate(m.rate)} → ${weekRate(E.mortRate(s))}</small></button>` : ''}`;
  }
  // The new loan as a contract, worked out on a copy. Nothing changes until you accept.
  const loanRun = m => { let left = m.loan, n = 0, all = 0; while (left > 0 && n < 999) { const i = Math.round(left * m.rate), pay = Math.min(m.pay, left + i); left += i - pay; all += pay; n++; } return { n, all }; };
  function refiPaper() {
    const g = E.parse(E.serialize(s)); if (!g || !g.mort || !E.refinance(g).ok) return '';
    const a = s.mort, b = g.mort, x = loanRun(a), y = loanRun(b), row = (w, o, n) => `<tr><th scope="row">${w}</th><td>${o}</td><td><b>${n}</b></td></tr>`, more = y.all - x.all;
    return `<div class="contract"><p class="bank">${L('CITY BANK', '城市銀行')}</p><h2>${L('Home loan: change of interest', '樓按轉息合約')}</h2><p class="num">${tr(C.homes.find(h => h.id === s.home).name)}<br>${L('Day ', '第 ')}${s.day}${L('', ' 日')}</p>
      <table class="num"><tr><td></td><th scope="col">${L('Now', '而家')}</th><th scope="col">${L('New', '轉咗')}</th></tr>${row(L('Interest a week', '每星期利息'), weekRate(a.rate), weekRate(b.rate))}${row(L('Every 7 days', '每 7 日供'), usd(a.pay), usd(b.pay))}${row(L('Payments left', '仲要供'), x.n + L('', ' 期'), y.n + L('', ' 期'))}${row(L('Total to pay', '總共要還'), usd(x.all), usd(y.all))}</table>
      <ol><li>${L(`You still owe ${usd(a.loan)}. That does not change today, and there is no fee.`, `你仲欠 ${usd(a.loan)}，今日唔會變，亦冇手續費。`)}</li><li>${L(`The loan starts again: ${y.n} payments from now.`, `貸款由頭計過，再供 ${y.n} 期。`)}</li><li>${L('This interest stays the same until you change it again.', '呢個利息唔會自己變，除非你再轉。')}</li><li>${L('You can pay it off early at any time, with no fine.', '你隨時可以提早還，唔會罰錢。')}</li><li>${L('Miss two payments in a row and the bank sells the home.', '連續兩期冇供，銀行就會收樓。')}</li></ol>
      <p class="sum num">${more > 0 ? L(`Smaller payments, but ${usd(more)} more in total.`, `每期供少啲，但總共要還多 ${usd(more)}。`) : more < 0 ? L(`You save ${usd(-more)} in total.`, `總共慳返 ${usd(-more)}。`) : L('The total stays the same.', '總數一樣。')}</p>
      <button class="btn" data-act="refinance">${L('Accept', '接受')}</button><button class="btn line2" data-act="close-pop">${L('Not now', '遲啲先')}</button></div>`;
  }
  // Accepted: the bank's stamp comes down on the bottom right corner, then the paper goes away. The deal itself is already done.
  function stamp() {
    const paper = pop.querySelector('.contract'); if (!paper) return pop.close();
    paper.classList.add('signed'); for (const b of paper.querySelectorAll('button')) b.disabled = true;
    paper.insertAdjacentHTML('beforeend', `<div class="stamp" role="status"><small>${L('CITY BANK', '城市銀行')}</small><b>${L('APPROVED', '已批核')}</b><small class="num">${L('Day ', '第 ')}${s.day}${L('', ' 日')}</small></div>`);
    setTimeout(() => { if (paper.isConnected && pop.open) pop.close(); }, 1500);
  }
  const ownsHome = first => `<p class="who">${first ? L('CHAPTER 2 COMPLETE', '第二章完成') : L('ALL YOURS', '供完喇')}</p><h2>${L('This one is yours.', '呢間係你嘅。')}</h2><p>${L(`Day ${s.day}. No landlord. No rent. I am a little proud.`, `第 ${s.day} 日。冇業主，冇租交。我有少少為你自豪。`)}</p>${s.home !== 'peak' ? `<p class="num">${L(`New: buy a bigger home and rent this one out. ${usd(E.letRent(s.home))} every 7 days.`, `新玩法：再買間大啲嘅，呢間就可以放租，每 7 日收 ${usd(E.letRent(s.home))}。`)}</p>` : ''}<button class="btn" data-act="close-pop">${L('Go home', '返屋企')}</button>`;
  const movedIn = () => `<p class="who">${L('MOVING DAY', '收樓')}</p><h2>${L('You have the keys.', '你攞到鎖匙喇。')}</h2><p>${L(`The bank still owns ${usd(s.mort.loan)} of it. Pay ${usd(E.rentNow(s))} every 7 days, in cash.`, `不過仲欠銀行 ${usd(s.mort.loan)}。每 7 日供 ${usd(E.rentNow(s))}，只收現金。`)}</p><button class="btn" data-act="close-pop">${L('Go home', '返屋企')}</button>`;
  function paidOff(moved) { // the home is really yours: once per chapter, and after each loan
    if (!settled()) return;
    const first = !s.did.own; s.did.own = true; save();
    if (first || moved) show({ html: ownsHome(first) });
  }
  let typed = ''; // survives the redraw after each investment
  const typedMoney = () => { const x = typed.replace(/[$,\s]/g, ''); return /^\d+$/.test(x) ? +x * 100 : 0; };
  function planBack(x) { // what comes back for the typed amount
    const n = typedMoney(), day = L(`Day ${s.day + x.days}: `, `第 ${s.day + x.days} 日收返 `), end = k => { const v = Math.round(n * (1 + k)); return `<b class="${cls(v - n)}">${n < 100000 ? price(v) : usd(v)}</b>`; };
    if (n < E.T.planMin) return L(`Locked for ${x.days} days.`, `鎖 ${x.days} 日。`);
    return day + (x.p === 1 ? end(x.win) : end(x.win) + L(' or ', ' 或者 ') + end(x.lose));
  }
  const avg = x => ((x.p * x.win + (1 - x.p) * x.lose) * 700 / x.days).toFixed(1);
  const planNotes = () => { $('plan-note').innerHTML = planNote(); for (const x of C.plans) { const el = $('back-' + x.id); if (el) el.innerHTML = planBack(x); } };
  function planNote() {
    const n = typedMoney(), left = s.cash - n, due = E.rentNow(s);
    if (!n) return settled() ? '&nbsp;' : L(`${bill()}: ${usd(due)}, ${days(s.rentIn)}. Locked money cannot pay it.`, `下次${bill()} ${usd(due)}，${days(s.rentIn)}。鎖住咗嘅錢唔可以用嚟交。`);
    if (left < 0) return `<span class="down">${tr('Not enough cash.')}</span>`;
    return `${L(`Leaves ${usd(left)} in cash.`, `剩返 ${usd(left)} 現金。`)} ${settled() ? '' : left < due ? `<span class="down">${L(`${bill()} is ${usd(due)}, ${days(s.rentIn)}. Not enough yet.`, `${bill()} ${usd(due)}，${days(s.rentIn)}，未夠交。`)}</span>` : L(`Enough for the next ${usd(due)}.`, `夠交下次${bill()} ${usd(due)}。`)}`;
  }
  // The deposit or fund as a contract. No money moves until you accept.
  function planPaper(x, n) {
    const cash = c => c % 100 || n < 100000 ? price(c) : usd(c), end = k => Math.round(n * (1 + k)), back = s.day + x.days, win = end(x.win), lose = end(x.lose), left = s.cash - n, due = E.rentNow(s), sure = x.p === 1;
    const row = (w, v) => `<tr><th scope="row">${w}</th><td><b>${v}</b></td></tr>`, pct = Math.round(x.p * 100);
    return `<div class="contract"><p class="bank">${L('CITY BANK', '城市銀行')}</p><h2>${tr(x.name)}${L(' contract', '合約')}</h2>
      <table class="num">${row(L('You put in', '你放入'), cash(n))}${row(L('Start', '開始'), L('Day ', '第 ') + s.day + L('', ' 日'))}${row(L('Money back', '收返錢'), L('Day ', '第 ') + back + L('', ' 日'))}${sure ? row(L('You get back', '到期收返'), cash(win)) : row(L(`${pct} in 100: you get`, `${pct}% 機會收返`), `<span class="up">${cash(win)}</span>`) + row(L(`${100 - pct} in 100: you get`, `${100 - pct}% 機會收返`), `<span class="down">${cash(lose)}</span>`)}</table>
      <ol><li>${L(`Locked for ${x.days} days. You cannot take it out early.`, `鎖 ${x.days} 日，中途攞唔返。`)}</li><li>${L('Locked money cannot pay rent, a home loan or anything else.', '鎖住嘅錢唔可以用嚟交租、供樓或者買嘢。')}</li><li>${L('It goes back into your cash by itself.', '到期會自動入返你現金。')}</li><li>${sure ? L(`The profit is fixed at ${cash(win - n)}.`, `利息固定係 ${cash(win - n)}。`) : L(`This is not a deposit. You can lose ${cash(n - lose)}.`, `呢個唔係定期，有機會蝕 ${cash(n - lose)}。`)}</li></ol>
      <p class="sum num">${L(`Leaves ${usd(left)} in cash.`, `之後剩返 ${usd(left)} 現金。`)}${due > 0 && left + (s.rentIn >= x.days ? lose : 0) < due ? ' ' + L(`${bill()} is ${usd(due)}, ${days(s.rentIn)}. That is not enough yet.`, `${bill()} ${usd(due)}，${days(s.rentIn)}，未夠交。`) : ''}</p>
      <button class="btn" data-act="invest" data-id="${x.id}" data-n="${n}">${L('Accept', '接受')}</button><button class="btn line2" data-act="close-pop">${L('Not now', '遲啲先')}</button></div>`;
  }
  const investSheet = () => {
    const spare = Math.max(0, s.cash - E.rentNow(s)), q = (n, label) => `<button type="button" class="btn line2" data-act="plan-amount" data-n="${Math.floor(n / 100)}" ${n < E.T.planMin ? 'disabled' : ''}>${label}</button>`;
    return head(L('Bank', '銀行'), L('Cash ', '現金 ') + usd(s.cash) + (s.plans.length ? L(', locked ', '，鎖住 ') + usd(E.locked(s)) : '')) + `
      ${s.debt ? `<button type="button" class="btn" style="width:100%;margin-bottom:12px" data-act="open-debt">${L('You owe money again. Pay it: ', '你又爭人錢。去還：')}${usd(s.debt)}</button>` : ''}
      <p>${L('Lock some cash away. It comes back by itself when the time is up, not before.', '將現金鎖一段時間。夠鐘會自動返嚟，中途攞唔返。')}</p>
      <label for="plan-own">${L('How much?', '放幾多？')}</label>
      <input id="plan-own" inputmode="numeric" autocomplete="off" maxlength="12" value="${esc(typed)}" placeholder="${L('At least 10', '最少 10')}">
      <div class="three" style="margin-top:8px">${q(s.cash / 4, L('A quarter', '四分一'))}${q(s.cash / 2, L('Half', '一半'))}${q(spare, settled() ? L('All', '全部') : s.mort ? L('Keep the loan money', '留起供樓錢') : L('All but rent', '留起租金'))}</div>
      <p class="num" id="plan-note" role="status">${planNote()}</p>` + C.plans.map(x => {
        const on = s.plans.filter(k => k.id === x.id).sort((a, b) => a.day - b.day);
        return `<div class="skill"><div><b>${tr(x.name)}</b><div style="font-size:14px">${planOdds(x)}</div>${x.p < 1 ? `<div class="soft num" style="font-size:14px">${L('Average over many tries: ', '玩好多次，平均每 7 日賺 ')}${avg(x)}%${L(' every 7 days', '')}</div>` : ''}<div class="soft num" style="font-size:14px"><span id="back-${x.id}">${planBack(x)}</span></div></div>
          <button type="button" class="btn" data-act="ask-invest" data-id="${x.id}" ${E.playing(s) && s.plans.length < E.T.planMax ? '' : 'disabled'}>${L('Lock in', '放入去')}</button>${on.length ? `<ul class="running num">${on.map(k => `<li><span>${usd(k.amount)}</span><span>${L(`in day ${k.day - x.days}, back day ${k.day}`, `第 ${k.day - x.days} 日放，第 ${k.day} 日返`)}</span></li>`).join('')}</ul>` : ''}</div>`;
      }).join('') + `<div class="perk"><b>${L('Locked money makes home loans cheaper', '鎖住嘅錢夠多，按揭就平啲')}</b>${E.T.mortSave.map(([need, off]) => `<div class="num${E.locked(s) >= need ? ' on' : ''}"><span>${usd(need)}</span><span>${L('interest a week ', '每星期利息 ')}-${(off * 100).toFixed(2)}%</span></div>`).join('')}<small class="num">${L(`You have ${usd(E.locked(s))} locked now.`, `你而家鎖住 ${usd(E.locked(s))}。`)}</small></div>` + (s.mort ? `<h2 style="margin-top:16px">${L('Your home loan', '樓宇貸款')}</h2>` + loanCard() : '') + jobCard();
  };
  sheet.addEventListener('input', e => { if (e.target.id === 'plan-own') { typed = e.target.value; planNotes(); } });

  const creatorSheet = () => head(L('Creator panel', '創作者面板'), L('Test tool. Replaces the live post and sets its result.', '測試工具。取代而家嘅帖，並設定結果。')) + `
    <p class="num">${L('Result shows ' + days(s.thr.count) + '. Price = 5 × √viewers.', days(s.thr.count) + '公佈結果。股價 = 5 × √觀看人數。')}</p>
    <label for="c-text">${L('Post text', '帖文內容')}</label><textarea id="c-text" rows="3" maxlength="1000"></textarea>
    <label for="c-views">${L('Viewers in the first 24 hours', '頭 24 小時觀看人數')}</label><input id="c-views" inputmode="numeric" autocomplete="off" placeholder="246">
    <p class="num" id="c-out" style="margin-top:8px">&nbsp;</p>
    <button type="button" class="btn" style="width:100%" data-act="creator-set">${L('Set next THR result', '設定下次 THR 結果')}</button>`;
  const typedViews = () => { const x = $('c-views').value.replace(/[,\s]/g, ''); return /^\d+$/.test(x) ? Number(x) : NaN; };
  sheet.addEventListener('input', e => {
    if (e.target.id !== 'c-views') return;
    const v = typedViews();
    $('c-out').textContent = v >= 1 && v <= 1e8 ? int(v) + L(' viewers = ', ' 人睇 = ') + price(E.thrPrice(v)) : '\u00a0';
  });
  function toggleCreator() {
    if (pop.open || !E.playing(s)) return;
    if (sheet.open) { sheet.close(); return; }
    openWith(creatorSheet);
    openSheet = null; // never redraw over typing
  }

  /* ---------- the nightly reveal ---------- */
  function reveal(r) {
    const flat = r.moves.every(m => !m.qty);
    let h = `<p class="who">${L('NIGHT ' + r.day, '第 ' + r.day + ' 晚')}</p>`;
    for (const m of r.moves) {
      if (m.t === 'THR') continue; // THR has its own box, so the count-up is not spoiled
      h += `<div class="move step num"><b>${m.t}</b><span class="${cls(m.to - m.from)}">${price(m.to)} ${pct(m.from, m.to)}</span><span class="${cls(m.pnl)}">${m.qty ? signed(m.pnl) : ''}</span></div>`;
    }
    if (r.thr) {
      const x = r.thr, mine = r.moves.find(m => m.t === 'THR');
      h += `<div class="thrbox step"><div class="soft">"${esc(tr(x.lines[0]))}" <span class="tag">${x.custom ? L('CREATOR TEST', '創作者測試') : L('TEST DATA', '測試數據')}</span></div>
        <div class="v num"><span data-count="${x.viewers}" data-from="0" data-kind="int">${int(x.viewers)}</span> ${L('viewers', '人睇')}</div>
        <div class="num">${L('Last post had ' + int(x.was) + '.', '上個帖有 ' + int(x.was) + ' 人。')}</div>
        <div class="late num"><span class="${cls(mine.to - mine.from)}">THR ${price(mine.to)} ${pct(mine.from, mine.to)}</span>${mine.qty ? ` <b class="${cls(mine.pnl)}">${signed(mine.pnl)}</b>` : ''}</div>
        ${x.right === null ? '' : `<div class="late ${x.right ? 'up' : 'down'}">${x.right ? L('You called it.', '你估中咗。') : L('You guessed wrong.', '你估錯咗。')}</div>`}</div>`;
    }
    h += `<div class="total step num ${cls(r.pnl)}" data-total>${flat ? '$0' : `<span data-count="${r.pnl}" data-from="0" data-kind="cash">${signed(r.pnl)}</span>`}</div>
      <p class="soft step">${flat ? L('You held nothing. Nothing happened. Safe. Slow.', '你冇揸貨。冇事發生。安全。好慢。') : r.pnl > 0 ? L('Profit tonight.', '今晚賺咗。') : r.pnl < 0 ? L('Loss tonight.', '今晚蝕咗。') : L('Not a cent moved.', '一蚊都冇郁過。')}</p>`;
    for (const t of r.closed) h += `<p class="step down">${L(t + ' jumped. Your short closed itself.', t + ' 急升。你個沽空倉自動平咗。')}</p>`;
    for (const x of r.later) h += `<p class="step">${esc(tr(x.text))}${x.cash ? ` <b class="up">+${usd(x.cash)}</b>` : ''}</p>`;
    for (const x of r.lets || []) h += `<p class="step num">${homeName(x.id)}${L(': rent from your tenant ', '：租客交租 ')}<b class="up">+${usd(x.cash)}</b></p>`;
    for (const x of r.plans) h += `<p class="step num">${esc(planName(x.id))}${L(' ended: ', '到期：')}${usd(x.amount)} → ${usd(x.back)} <b class="${cls(x.back - x.amount)}">${signed(x.back - x.amount)}</b></p>`;
    for (const d of r.early) h += `<p class="step">${L('Daily mission: ', '每日任務：')}${esc(dailyName(d))} <b class="up">+$${int(d.reward)}</b> <small>${L('(already paid today)', '（日頭已經收咗）')}</small></p>`;
    for (const d of r.daily) h += `<p class="step">${L('Daily mission: ', '每日任務：')}${esc(dailyName(d))} <b class="up">+$${int(d.reward)}</b></p>`;
    const quit = r.trial || (r.shift && r.shift.trial);
    if (quit && quit.state !== 'on') h += `<p class="step ${quit.state === 'pass' ? 'up' : 'down'}"><b>${L('Bank test: ', '銀行考試：')}${quit.state === 'pass' ? L('passed. You are hired.', '合格，請咗你。') : L('failed.', '唔合格。')}</b> ${quit.state === 'late' ? L('The week is over.', '一個禮拜夠鐘。') : ''}</p>`;
    if (r.shift && !r.shift.trial) h += `<p class="step num">${L('You left the bank early. Your pay: ', '銀行份工你早走咗。收到：')}<b class="up">+${usd(r.shift.base + r.shift.bonus)}</b>${r.shift.fired ? ` <b class="down">${L('And you are fired.', '仲俾人炒埋。')}</b>` : r.shift.warned ? ` <span class="down">${L(`Warning ${r.shift.warn} of ${E.T.deskOut}.`, `警告 ${r.shift.warn} / ${E.T.deskOut}。`)}</span>` : ''}</p>`;
    if (r.interest) h += `<p class="step down">${L(`Debt interest: +${usd(r.interest)}.`, `債務利息：+${usd(r.interest)}。`)}</p>`;
    if (r.mort) h += r.mort.lost ? `<p class="step down"><b>${L('Second payment missed. The bank sold your home.', '連續兩期冇供。銀行收咗你層樓。')}</b> ${r.mort.back ? L(`After the loan you got ${usd(r.mort.back)}. `, `還清貸款之後，你收返 ${usd(r.mort.back)}。`) : L('Nothing was left after the loan. ', '還清貸款之後，一蚊都冇得剩。')}${L('You are renting again.', '你又要租樓喇。')}</p>`
      : r.mort.paid ? `<p class="step">${L(`Home loan paid: ${usd(r.mort.due)}. `, `供咗樓：${usd(r.mort.due)}。`)}${r.mort.left ? L(`${usd(r.mort.left)} to go.`, `仲欠 ${usd(r.mort.left)}。`) : L('That was the last one!', '最後一期喇！')}</p>`
      : `<p class="step down"><b>${L(`Home loan missed: ${usd(r.mort.due)}.`, `冇供樓：${usd(r.mort.due)}。`)}</b> ${L('A 10% fee was added. Miss the next one and the bank sells your home.', '加咗一成罰款。下期再唔交，銀行就會收樓。')}</p>`;
    if (r.rent) h += r.rent.paid ? `<p class="step">${L('Rent paid: ' + usd(r.rent.due) + '. You keep the roof.', '交咗租：' + usd(r.rent.due) + '。保住個竇。')}</p>`
      : `<p class="step down"><b>${L('Rent missed: ' + usd(r.rent.due) + '.', '冇交租：' + usd(r.rent.due) + '。')}</b> ${r.over ? L('That was the second time.', '已經係第二次。') : L('It goes on your debt with a $25 fee. This is your only warning.', '租金加 $25 罰款入咗條債度。只會警告你呢一次。')}</p>`;
    h += `<button class="btn" data-act="close-pop">${r.over ? L('See the damage', '睇下有幾傷') : L('Day ' + (r.day + 1), '第 ' + (r.day + 1) + ' 日')}</button>`;

    show({ html: h, run() {
      const steps = [...pop.querySelectorAll('.step')], timers = [];
      let raf = 0, drawn = false;
      const text = (el, v) => el.dataset.kind === 'int' ? int(Math.round(v)) : signed(Math.round(v));
      const flash = () => pop.classList.add(r.pnl > 0 ? 'win-flash' : r.pnl < 0 ? 'loss-flash' : 'even');
      const finish = () => {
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

  function goNext(sure) {
    if (!E.playing(s)) return show({ html: summary(s.phase === 'won') });
    if (s.today.event && !s.today.event.done) { if (view === 'map' || view === 'shop') return acts.answer(); $('feed').scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'center' }); return toast('Answer the System first.'); }
    if (!sure && s.rentIn === 1 && s.cash < E.rentNow(s)) {
      const due = E.rentNow(s), plan = E.rentPlan(s), list = plan.map(x => shares(x.n) + ' ' + x.t).join(L(' and ', '、'));
      const miss = s.mort ? s.mort.missed ? L('You already missed one. Miss this one and the bank sells your home.', '你已經漏咗一期。今期再唔交，銀行就會收樓。') : L('Miss it and a 10% fee goes on the loan. Miss two in a row and the bank sells your home.', '唔交會加一成罰款入條數度。連續兩期唔交，銀行就會收樓。') : s.strikes ? L('You already missed once. Missing it again ends the run.', '你之前冇交過一次。今次再唔交就會完局。') : L('Miss it and it goes on your debt with a $25 fee.', '唔交嘅話，租金加 $25 罰款會入落條債度。');
      const help = plan.length ? L('You can still sell stock to pay it.', '你仲可以賣股票嚟交。')
        : E.worth(s) - E.tied(s) > s.cash ? L('Even selling everything would not cover it.', '就算賣晒啲股票都唔夠。') : L('You have no stock to sell.', '你冇股票可以賣。');
      return show({ html: `<p class="who">${s.mort ? L('HOME LOAN IS DUE TONIGHT', '今晚要供樓') : L('RENT IS TONIGHT', '今晚要交租')}</p><h2>${L('Not enough cash.', '現金唔夠。')}</h2>
        <p>${L(`${bill()} is ${usd(due)}. You have ${usd(s.cash)} in cash.`, `${bill()} ${usd(due)}。你得 ${usd(s.cash)} 現金。`)} ${help}</p><p>${miss}</p>
        ${plan.length ? `<button class="btn" data-act="sell-rent">${s.mort ? L('Sell stock and pay', '賣股票供樓') : L('Sell stock and pay rent', '賣股票交租')}<small class="num">${L('Sells ', '會賣 ')}${list}${L(' for ', '，套現 ')}${usd(plan.reduce((n, x) => n + x.back, 0))}</small></button>` : ''}
        <button class="btn ${plan.length ? 'line2' : ''}" data-act="close-pop">${s.today.lock ? L('Go back', '返去') : L('Go back and choose myself', '返去自己揀')}</button>
        <button class="btn line2" data-act="next-sure">${L('Do not pay', '唔交')}</button>` });
    }
    if (!sure && !(s.rentIn === 1 && s.cash < E.rentNow(s))) { // one tap must never cost a day
      const due = E.rentNow(s);
      return show({ html: `<p class="who">${L('BEDTIME', '瞓覺')}</p><h2>${L(`Sleep until day ${s.day + 1}?`, `瞓到第 ${s.day + 1} 日？`)}</h2>
        ${s.desk.shift ? `<p class="warn">${L('Your bank shift is not over. If you sleep now, the bank closes it at this price.', '銀行份工未收工。而家瞓，銀行會即刻幫你平倉。')}</p>` : ''}<p>${L('Prices move overnight. You cannot come back to today.', '股價過咗夜就會變，返唔到今日。')}${s.rentIn === 1 && due ? ' ' + L(`${bill()} of ${usd(due)} is paid tonight.`, `今晚會交${bill()} ${usd(due)}。`) : ''}</p>
        <button class="btn" data-act="next-sure">${L('Sleep', '確定瞓覺')}</button>
        <button class="btn line2" data-act="close-pop">${L('Not yet', '未住')}</button>` });
    }
    const x = E.nextDay(s);
    if (!x.ok) return toast(x.msg);
    save(); // the screen behind is redrawn when the reveal ends, so it cannot spoil the result
    if (sheet.open) sheet.close();
    const from = view;
    go('home'); Room.zoom(false); // the night always starts and ends in the room
    if (from !== 'home') Room.put(from === 'pc' ? 'pc' : 'door');
    Room.sleep(() => { reveal(x.report); missionPops(x.report.missions); if (x.report.mort && x.report.mort.paid && !x.report.mort.left) paidOff(true); });
  }

  function newRun() {
    dropQueue();
    if (pop.open) pop.close();
    if (sheet.open) sheet.close();
    go('home');
    s = E.newGame(freshSeed()); save(); draw(); window.scrollTo(0, 0); intro();
  }
  function intro() {
    show({ html: `<p class="who">${L('SYSTEM AWAKE. 03:14.', '系統啟動。03:14。')}</p><h2>${L('Hello. You owe $10,000.', '你好。你爭人 $10,000。')}</h2>
      <p>${L('You are a student with $500 and one good chair. I live in your head now.', '你係學生，得 $500 同一張似樣嘅凳。我而家住喺你個腦度。')}</p>
      <p>${L('Tap the computer to read the news and trade. Tap the bed to sleep until the next day. Rent is due every 7 days, in cash, so do not put everything in stocks. Miss it twice and we are done. The debt also grows 5% that day.', '撳部電腦就可以睇新聞同買賣。撳張床瞓覺，就去下一日。每 7 日交一次租，只收現金，所以唔好買到一蚊都冇。兩次冇交，我哋就玩完。條債同一日會加 5% 利息。')}</p>
      <p>${L("There is also THR. Its price follows how many people see one person's daily post. Do not ask me who.", '仲有 THR。佢個股價，睇一個人每日嘅帖有幾多人睇。唔好問我係邊個。')}</p>
      <button class="btn" data-act="close-pop">${L('Fine', '好啦')}</button>
      <button class="btn line2" data-act="open-move">${L('I have a progress code', '我有進度碼，接住玩')}</button>
      <button class="btn line2" data-act="lang">${L('廣東話', 'English')}</button>` });
  }

  /* ---------- taps ---------- */
  function after(r, okMsg) {
    if (!r.ok) return toast(r.msg);
    save(); draw();
    if (okMsg && !(r.missions && r.missions.length)) toast(okMsg);
    if (s.phase === 'won' && sheet.open) sheet.close();
    missionPops(r.missions);
  }
  function goHome() { const from = view === 'pc' ? 'pc' : 'door'; go('home'); drawRoom(); Room.put(from); Room.walk('mid'); }
  // Daytime in chapter 2: nothing can be traded at home, so nobody ends the day by accident.
  const shutBox = () => `<div class="shutbox"><p class="who">${L('MARKET CLOSED', '美股未開市')}</p><p>${L('It opens in the evening. The bank and the cafe are open now.', '夜晚先開。而家銀行同茶餐廳開緊門。')}</p><button type="button" class="btn go" data-act="to-evening">${L('Wait until evening', '等到夜晚')}<small>${L('The shops will close', '舖頭會閂門')}</small></button></div>`;
  const acts = {
    'to-evening': () => show({ html: `<p class="who">${L('MARKET CLOSED', '美股未開市')}</p><h2>${L('Skip to the evening?', '直接去到夜晚？')}</h2><p>${s.today.worked ? L('You have worked today. The bank and the cafe will close.', '你今日返咗工。銀行同茶餐廳會閂門。') : L('You have not worked today. The bank and the cafe will close, so there is no pay today.', '你今日未返工。銀行同茶餐廳會閂門，今日就冇得返。')}</p><button class="btn line2" data-act="close-pop">${L('Stay in the daytime', '留喺日頭')}</button><button class="btn" data-act="evening-sure">${L('Go to the evening', '確定去夜晚')}</button>` }),
    'evening-sure': () => { pop.close(); const r = E.toEvening(s); after(r, L('The market is open.', '開市喇。')); if (r.ok && sheet.open) openWith(openSheet); },
    'open-index': () => openWith(indexSheet),
    'open-trade': d => openWith(tradeSheet(d.t)),
    'open-skills': () => openWith(skillSheet),
    'open-debt': (d, b) => openWith(s.phase === 'free' && !s.debt && b.id === 'debt' ? investSheet : debtSheet),
    'plan-amount': d => { typed = d.n; $('plan-own').value = typed; planNotes(); },
    'ask-invest': d => { const n = typedMoney(), r = E.invest(E.parse(E.serialize(s)), d.id, n); if (r.ok) show({ html: planPaper(C.plans.find(x => x.id === d.id), n) }); else toast(r.msg); },
    'invest': d => {
      const n = +d.n, r = E.invest(s, d.id, n); if (r.ok) stamp(); else pop.close();
      if (r.ok) typed = '';
      after(r, L(`${usd(n)} locked in: `, `已放入 ${usd(n)}：`) + planName(d.id));
    },
    'close-sheet': () => sheet.close(),
    'close-pop': () => pop.close(),
    'next': () => { if (!pop.open) goNext(false); },
    'next-sure': () => { pop.close(); goNext(true); },
    'sell-rent': () => { const r = E.sellForRent(s); pop.close(); if (!r.ok) return toast(r.msg); goNext(true); missionPops(r.missions); },
    'use-pc': () => Room.walk('pc', () => { go('pc'); drawRoom(); }),
    'use-bed': () => goNext(false),
    'span': d => { span = +d.n; drawPerf(); },
    'browse-bank': () => openWith(bankSheet),
    'browse-soon': d => openWith(() => { const [, url, title, text, art] = SOON[d.id](); return site(`<div class="soon"><svg viewBox="0 0 320 150" aria-hidden="true"><path d="M0 0h320v150H0z" fill="#2b2f3b"/><path d="M0 134h320v16H0z" fill="#1d2029"/>${art}<path d="M148 88v-9a12 12 0 0 1 24 0v9" fill="none" stroke="#fff" stroke-width="5"/><path d="M140 88h40v30h-40z" fill="#ffd93b"/><path d="M160 98v9" stroke="#15161c" stroke-width="5" stroke-linecap="round"/></svg><h2>${title}</h2><p class="soft">${text}</p></div>`, url); }),
    'dark': () => { // a white page turns black with the rest, and back. A colour you picked stays.
      dark = !dark; document.body.dataset.dark = +dark; try { localStorage.setItem('system-game-dark', +dark); } catch (e) { /* lasts until reload */ }
      if (skin === (dark ? 'white' : 'black')) setSkin(dark ? 'black' : 'white');
      draw();
    },
    'skin': d => { setSkin(d.id); drawRoom(); toast(L('Page colour: ', '網頁底色：') + L(...SKINS.find(x => x[0] === skin).slice(2))); },
    'browse-homes': () => { viewing = null; openWith(agentSheet); },
    'use-thing': d => { const x = THINGS[d.to](); Room.use(d.to, k => toast(k ? L('Water on, noodles in.', '煲水，落麵。') : x[1 + s.day % (x.length - 1)])); },
    'use-door': () => Room.walk('door', () => { go('map'); drawRoom(); Town.put(homeSpot()); }),
    'visit': d => Town.walk(d.to, () => {
      if (d.to === homeSpot()) return goHome();
      if (d.to === 'rent') return toast(L('You used to live here. Someone else pays the rent now.', '你以前住呢度。而家輪到第二個交租。'));
      const flat = C.homes.find(x => x.id === d.to);
      if (flat) return toast(L(`${flat.name}: ${usd(flat.price * 100)}. Buy it at the flats shop to get in.`, `${homeName(flat.id)}：${usd(flat.price * 100)}。去地產舖買咗先入得。`));
      if (E.night(s)) return toast(L('Closed for the night. Come back in the daytime.', '夜晚閂咗門。聽日日頭再嚟。'));
      if (d.to === 'bank' && s.phase !== 'free') return toast(L('The bank does not serve people in debt. Clear it first.', '銀行唔招呼爭緊錢嘅人。還清債務先。'));
      shopAt = d.to; go('shop'); drawRoom(); inside().put('door');
    }),
    'shop-use': d => {
      if (shopAt === 'bank' && /^(d|r|c|t\d)$/.test(d.to) && !E.access(s, d.to[0] === 't' ? 'd' : d.to)) return Bank.walk('rc'.includes(d.to) && E.access(s, 'd') ? d.to + '-door' : 'gate', () => toast(lockedWhy(d.to[0] === 't' ? 'd' : d.to)));
      inside().walk(d.to, () => d.to === 'door' ? acts['leave-pc']() : SHOPS[shopAt][d.to]());
    },
    'leave-pc': () => { if (view !== 'shop') return goHome(); go('map'); drawRoom(); Town.put(shopAt); },
    'work': () => { const r = E.work(s); after(r, r.ok && L('Shift done: +', '開完工：+') + usd(r.pay)); },
    'see-mate': d => { mateAt = mateAt === +d.m ? null : +d.m; draw(); },
    'desk-start': () => { shiftEnd = null; mateAt = null; after(E.startShift(s)); },
    'desk-set': d => after(E.setDesk(s, +d.i, +d.d)),
    'desk-next': () => {
      const r = E.deskNext(s);
      if (r.done) { shiftEnd = r.done; mateAt = null; }
      after(r.done ? { ok: true, missions: r.done.missions } : r); sheet.scrollTop = 0;
    },
    'start-trial': () => { shiftEnd = null; after(E.startTrial(s)); },
    'home-view': d => { viewing = d.id || null; openWith(agentSheet); },
    'to-site': () => { pop.close(); viewing = null; openWith(agentSheet); },
    'old-home': d => { keepOld = !!d.k; draw(); },
    'sell-let': d => after(E.sellLet(s, d.id), L('Sold', '賣咗')),
    'ask-refi': () => { const html = refiPaper(); if (html) show({ html }); },
    'refinance': () => { const r = E.refinance(s); if (r.ok) stamp(); else pop.close(); after(r, L('Your interest is lower now', '利息平咗喇')); },
    'home-part': d => { part1 = d.k; draw(); },
    'buy-home': d => { const r = E.buyHome(s, d.id, +d.n, keepOld && !!s.home && !s.mort); if (!r.ok) return toast(r.msg); viewing = null; part1 = 'least'; keepOld = false; sheet.close(); after(r); goHome(); if (s.mort) show({ html: movedIn() }); else paidOff(true); },
    'pay-loan': d => { const r = E.payLoan(s, +d.n); after(r, L('Paid ', '還咗 ') + usd(+d.n)); if (r.ok) paidOff(true); },
    'answer': () => show({ html: answerPop() }),
    'choose': d => { const r = E.choose(s, +d.i); if (r.ok && pop.open && pop.querySelector('.answer')) { pop.innerHTML = answerPop(); pop.scrollTop = 0; } after(r); },
    'scan': d => after(E.scan(s, +d.i)),
    'guess': d => after(E.guess(s, d.d)),
    'buy': d => after(E.buy(s, d.t, +d.n), L('Bought ' + shares(+d.n) + ' of ' + d.t, '買咗 ' + shares(+d.n) + ' ' + d.t)),
    'short': d => after(E.short(s, d.t, +d.n), L('Shorted ' + shares(+d.n) + ' of ' + d.t, '沽空咗 ' + shares(+d.n) + ' ' + d.t)),
    'close-all': () => { const own = E.TICKERS.filter(t => s.pos[t]), gain = paperGain();
      show({ html: `<p class="who">${L('CLOSE ALL', '全部平倉')}</p><h2>${L(own.length === 1 ? 'Close 1 position?' : `Close all ${own.length} positions?`, `平晒 ${own.length} 隻股票？`)}</h2><p class="num">${own.join(L(', ', '、'))}<br>${L('Cash back: ', '收返現金：')}<b>${usd(own.reduce((a, t) => a + E.posValue(s, t), 0))}</b><br>${L('Profit or loss: ', '賺蝕：')}<b>${signed(gain)}</b></p><button class="btn" data-act="close-all-sure">${L('Close all', '全部平倉')}</button><button class="btn line2" data-act="close-pop">${L('Keep them', '唔平住')}</button>` }); },
    'close-all-sure': () => { pop.close(); const from = s.cash, r = E.closeAll(s), to = s.cash; after(r); if (r.ok) cashIn(r.profit, from, to); },
    'sell': d => { const from = s.cash, r = E.close(s, d.t, +d.n), to = s.cash; after(r); if (r.ok) cashIn(r.profit, from, to); },
    'nudge': (d, b) => { const box = b.closest('.amount'); setAmount(box, +box.querySelector('.range').value + +d.n); },
    'repay': d => after(E.repay(s, +d.n), L('Paid ', '還咗 ') + usd(+d.n)),
    'repay-own': () => {
      const x = $('pay-own').value.replace(/[$,\s]/g, '');
      if (!/^\d+$/.test(x) || +x < 1) return toast(L('Type a whole number, like 135.', '打個整數，例如 135。'));
      after(E.repay(s, +x * 100), L('Paid $', '還咗 $') + int(+x));
    },
    'upgrade': d => after(E.upgrade(s, d.k), tr(C.skills[d.k].name) + L(' is stronger.', '變強咗。')),
    'creator-set': () => {
      const r = E.setCreatorPost(s, $('c-text').value, typedViews());
      if (!r.ok) return toast(r.msg);
      sheet.close(); after(r, L('Next THR result is set.', '下次 THR 結果已設定。'));
    },
    'open-acct': () => openWith(acctSheet),
    'acct-in': async () => { save(); if (await sync.signIn() === false) toast(L('No connection. Try again later.', '連唔到線，遲啲再試。')); },
    'acct-push': () => sync.push(), 'acct-choose': () => { sheet.close(); sync.choose(); },
    'acct-out': async () => { save(); if (!await sync.signOut()) toast(L('Not signed out: your last progress is not online yet.', '未登出到：你最新嘅進度仲未存上網。')); },
    'ask-forget': () => show({ html: `<p class="who">${L('DELETE', '刪除')}</p><h2>${L('Delete your online save and account?', '刪除網上存檔同帳戶？')}</h2><p>${L('It cannot be undone. The run on this device stays.', '冇得還原。呢部機嗰局會留低。')}</p><button class="btn" data-act="close-pop">${L('Keep it', '唔刪')}</button><button class="btn line2" data-act="acct-forget">${L('Delete', '刪除')}</button>` }),
    'acct-forget': async () => { pop.close(); toast(await sync.removeOnline() ? L('Deleted.', '刪除咗。') : L('Not deleted. Try again.', '刪除唔到，再試一次。')); },
    'pick-run': d => { const f = askDone; askDone = null; pop.close(); if (f) f(d.k); },
    'open-move': async () => { const c = await toCode(); myCode = SITE + '#s=' + c; if (pop.open) { dropQueue(); pop.close(); } openWith(moveSheet); },
    'copy-code': async () => { const el = $('code-out'); el.focus(); el.select(); try { await navigator.clipboard.writeText(myCode); toast(L('Copied', '複製咗')); } catch (e) { toast(document.execCommand('copy') ? L('Copied', '複製咗') : L('Hold the text to copy it', '撳住段字嚟複製')); } },
    'load-code': async () => askLoad(await fromCode($('code-in').value)),
    'take-code': () => { s = arriving; save(); try { sessionStorage.removeItem(VIEW); } catch (e) { /* starts in the room */ } location.reload(); },
    'ask-reset': () => show({ html: `<p class="who">${L('RESET', '重新開始')}</p><h2>${L('Erase this run?', '刪除呢局？')}</h2><p>${L('Day ' + s.day, '第 ' + s.day + ' 日')}${L(', ', '，')}${usd(E.worth(s))}${L('. It cannot be undone.', '。冇得還原。')}</p><button class="btn" data-act="close-pop">${L('Keep playing', '繼續玩')}</button><button class="btn line2" data-act="new-run">${L('Erase and restart', '刪除再嚟過')}</button>` }),
    'new-run': newRun,
    'lang': () => { // the save stays the same, only the words change
      lang = L('yue', 'en');
      try { localStorage.setItem('system-game-lang', lang); } catch (e) { /* lasts until reload */ }
      draw();
      if (pop.open) { pop.close(); intro(); }
    },
    'keep': () => { E.keepPlaying(s); save(); draw(); pop.close(); chapterTwo(); }
  };
  document.addEventListener('click', e => {
    if (Town.busy) return Town.skip();
    if (inside().busy) return inside().skip();
    if (Room.busy) { // a tap during a walk skips to the end of it. Walking back to the middle never eats the tap.
      const back = Room.at === 'mid';
      Room.skip();
      if (!back) return;
    }
    const b = e.target.closest('[data-act]');
    if (b && !b.disabled && acts[b.dataset.act]) acts[b.dataset.act](b.dataset, b);
  });

  let taps = [];
  $('logo').addEventListener('click', () => {
    const now = Date.now();
    taps = taps.filter(t => now - t < 2500); taps.push(now);
    if (taps.length >= 5) { taps = []; toggleCreator(); }
  });
  document.addEventListener('keydown', e => {
    if (e.key !== '`' || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return;
    e.preventDefault(); toggleCreator();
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
  const raw = read();
  s = raw ? E.parse(raw) : null;
  if (s) {
    draw(); if (view === 'pc') Room.put('pc');
    if (!E.playing(s)) show({ html: summary(s.phase === 'won') });
    chapterTwo();
  } else {
    s = E.newGame(freshSeed()); save(); draw(); intro();
    if (raw) toast(L('Your save was damaged. New run started.', '你個存檔壞咗。已開新一局。'));
  }
  // Opened from a "move your progress" link
  const arrive = () => { if (!/^#s=./.test(location.hash)) return; const c = location.hash; history.replaceState(null, '', location.pathname + location.search); dropQueue(); if (pop.open) pop.close(); fromCode(c).then(askLoad); };
  window.addEventListener('hashchange', arrive); arrive();
  startAccount();
})();
