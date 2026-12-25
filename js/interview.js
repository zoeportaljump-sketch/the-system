/* The bank test has its own room. Until you pass, the rest of the bank stays shut: you meet the manager, two helpers and one desk. */
const Interview = (function () {
  const I = Iso(232, 120, 27), { at, poly, box, flat, shadow, faceY, faceX } = I, folk = World.folk(I), H = 108, size = .8;
  const CAM = { w: 516, h: 392, vw: 400, vh: 350 };
  const NODE = { door: [1.1, 6.5], b: [2.9, 3.7], d: [7, 4.3], t1: [7, 6.5], t2: [3.6, 6.4] }, PLACE = Object.fromEntries(Object.entries(NODE).map(([k, p]) => [k, at(...p)]));
  const scene = Scene('shop', PLACE, 'door', 7, { route: (a, b) => a === b ? [] : [at(4.9, 5.1)], cam: CAM });
  const area = (x, y, w, d, h) => { const l = at(x, y + d)[0], r = at(x + w, y)[0], t = at(x, y, h)[1], b = at(x + w, y + d)[1]; return [l, t, r - l, b - t]; };
  const RECT = { door: area(0, 5.4, .8, 2, 76), b: area(1.5, .7, 2.8, 2, 72), d: area(5.6, 1.7, 3.1, 1.6, 58), t1: area(8, 5.4, 1.3, 1.3, 84), t2: area(3.2, 6.9, 1.4, 1, 84) };
  const tie = c => `<path d="M-3 150h6l-1 16-2 3-2-3z" fill="${c}"/>`;
  function art() {
    const wall = (a, b, col, lo = 0, hi = H) => poly([at(...a, lo), at(...b, lo), at(...b, hi), at(...a, hi)], col);
    const plant = (x, y) => { const [X, Y] = at(x, y); return shadow(x - .3, y - .3, .8, .8) + `<g transform="translate(${X} ${Y})"><path d="M-9-13h18l-2 15q-7 3-14 0z" fill="#fff"/><path d="M0-13q-18-6-16-26 12 4 16 21-2-23 6-34 8 15-3 34 5-14 16-15 0 15-19 20z" fill="#2f9566"/><path d="M0-13q-2-23 6-38 8 15-3 34z" fill="#58b983"/></g>`; };
    const screen = (x, y, z, w, col, path, d) => box(x, y, z, w / 27, .1, 25, '#151b2c') + faceY(x, y + .11, z + 23, `<rect x="1.500" y="1" width="${w - 3}" height="20" fill="#0d1f2c"/><path class="blink" style="animation-delay:-${d}s" d="${path}" fill="none" stroke="${col}" stroke-width="2.200"/>`);
    let o = `<svg viewBox="0 0 ${CAM.w} ${CAM.h}" aria-hidden="true"><defs><linearGradient id="iv-sky" x2="0" y2="1"><stop stop-color="#8fd0f2"/><stop offset="1" stop-color="#fbe3c0"/></linearGradient><radialGradient id="iv-spot"><stop stop-color="#ffe9a6" stop-opacity=".95"/><stop offset="1" stop-color="#ffe9a6" stop-opacity="0"/></radialGradient></defs><rect width="${CAM.w}" height="${CAM.h}" fill="#1c2440"/>`;
    // floor: wood, laid in long boards
    o += box(0, 0, -10, 10, 8, 10, '#8a6a4c') + flat(0, 0, 10, 8, '#dcb98c');
    for (let y = 0; y < 8; y++) o += flat(0, y, 10, .5, '#d3ad7e') + poly([at(0, y), at(10, y)], 'none', 'stroke="#c0996a" stroke-width="1"') + poly([at((y * 3.7) % 9 + .5, y), at((y * 3.7) % 9 + .5, y + 1)], 'none', 'stroke="#c0996a" stroke-width="1"');
    // walls with wooden panels under them
    o += wall([0, 8], [0, 0], '#c3cfe0') + wall([0, 0], [10, 0], '#e2e8f2') + wall([0, 8], [0, 0], '#6d4a34', 0, 34) + wall([0, 0], [10, 0], '#855b3f', 0, 34) + poly([at(0, 8, 34), at(0, 0, 34), at(10, 0, 34)], 'none', 'stroke="#e8c66a" stroke-width="2.400"').replace('Z"', '"');
    for (let x = 1; x < 10; x++) o += poly([at(x, 0, 4), at(x, 0, 30)], 'none', 'stroke="#6d4a34" stroke-width="1.600"');
    o += poly([at(0, 8, H), at(0, 0, H), at(10, 0, H), at(10, -.25, H), at(-.25, -.25, H), at(-.25, 8, H)], '#fff7e2');
    // the way out, a clock, a framed certificate
    o += faceX(0, 7.3, 80, I.front(44, 80, '#6b4a30'));
    o += faceX(0, 4.6, 92, '<circle cx="20" cy="18" r="17" fill="#e8c66a"/><circle cx="20" cy="18" r="13.500" fill="#fff"/><path d="M20 9v9l6 5" fill="none" stroke="#2b3350" stroke-width="2.600" stroke-linecap="round"/>') + faceX(0, 2.8, 90, '<rect width="46" height="34" fill="#c9a24a"/><rect x="4" y="4" width="38" height="26" fill="#fffdf3"/><path d="M10 11h26M14 17h18" stroke="#8a8172" stroke-width="2.200"/><circle cx="23" cy="24" r="4" fill="#c8303f"/>');
    // a wide window over the harbour, then the board where the last results still hang
    o += faceY(.8, 0, 98, '<rect x="-4" y="-4" width="106" height="60" fill="#fff"/><rect width="98" height="52" fill="url(#iv-sky)"/><circle cx="76" cy="17" r="7" fill="#fff6d8"/><path d="M0 44V24h10V13h12v13h9V6h13v20h10V17h11v11h12V21h9v8h12v15z" fill="#6f8fb5"/><path d="M0 44V33h14v-7h11v9h15v-11h10v12h18v-8h13v8h17v8z" fill="#4c6c94"/><path d="M0 43h98v9H0z" fill="#5fb0d8"/><path d="M10 48h14M44 47h20M76 49h12" stroke="#d8f0fa" stroke-width="1.600"/><path d="M48 0v52" stroke="#fff" stroke-width="3"/>');
    o += faceY(5.6, 0, 98, '<rect x="-4" y="-4" width="104" height="58" fill="#5d4532"/><rect width="96" height="50" fill="#12241d"/><path d="M0 12h96M0 40h96" stroke="#2c4a3d" stroke-width="1.200"/><path d="M4 12h88" stroke="#5cf0a6" stroke-width="2" stroke-dasharray="5 4"/><path d="M4 41h88" stroke="#ff8a96" stroke-width="2" stroke-dasharray="5 4"/><path class="blink" d="M4 29l12 4 12-9 12 6 13-13 12 5 13-9" fill="none" stroke="#ffd93b" stroke-width="3.200" stroke-linejoin="round" stroke-linecap="round"/>');
    // carpet
    o += flat(2.1, 2.9, 6, 3.7, '#33507f') + flat(2.35, 3.15, 5.5, 3.2, 'none', 'stroke="#e8c66a" stroke-width="1.800"');
    // Ms Tam at her table
    o += folk(2.7, 1, '#3b3f5c', '#8a8590', { size, extra: tie('#ffc93b') }) + shadow(1.6, 1.6, 2.8, 1.2) + box(1.6, 1.5, 0, 2.6, 1.1, 24, '#6b4a30') + box(1.5, 1.4, 24, 2.8, 1.3, 4, '#94693f') + box(1.8, 1.7, 28, .7, .5, 2, '#fff') + box(3.6, 1.8, 28, .28, .28, 8, '#c8303f');
    // the test desk, lit from above
    { const [X, Y] = at(7, 3); o += `<ellipse class="glow" cx="${X}" cy="${Y + 4}" rx="78" ry="40" fill="url(#iv-spot)"/>`; }
    o += shadow(5.7, 2, 3, 1.2) + box(5.7, 1.9, 0, 2.7, 1.1, 24, '#2f3b5c') + box(5.6, 1.8, 24, 2.9, 1.3, 3, '#ffd63a') + screen(5.75, 2, 28, 24, '#5cf0a6', 'M3 17l5-4 4 2 8-10', 0) + screen(6.65, 2, 28, 24, '#ff8a96', 'M3 5l6 5 4-2 8 9', .6) + screen(7.55, 2, 28, 24, '#ffd93b', 'M3 12l5-5 5 7 7-5', 1.1);
    // Toby and his printer
    o += shadow(8.7, 4.3, 1.2, 1.2) + box(8.6, 4.2, 0, 1.2, 1.1, 30, '#eef2f5') + box(8.6, 4.2, 30, 1.2, 1.1, 5, '#aab6c2') + box(8.75, 5.3, 16, .8, .35, 2, '#fff') + faceY(8.7, 5.31, 27, '<rect width="26" height="5" fill="#33415c"/><circle cx="22" cy="2.500" r="1.600" fill="#5cf0a6"/>') + folk(8.6, 6, ...World.TIPSTER[1].slice(0, 2), { size, flip: true, extra: tie('#33446b') });
    o += plant(9.3, .8) + plant(.8, 7.5);
    // a sofa, and Jasper who does not sit on it
    o += shadow(1.6, 7, 2.6, .9) + folk(3.8, 7.3, ...World.TIPSTER[2].slice(0, 2), { size, extra: World.TIPSTER[2][2] + '<path d="M12 168h9l-1.500 12h-6z" fill="#fff"/>' }) + plant(6.6, 7.4);
    return o + `<g class="who"><g transform="scale(${size}) translate(0 -204)">${HERO}</g></g></svg>`;
  }
  scene.draw = words => {
    const el = scene.box(); if (el.dataset.shown !== 'intv') { el.dataset.shown = 'intv'; el.classList.remove('sat'); el.innerHTML = World.html(art(), CAM, RECT, 'shop-use'); scene.look(); scene.put('door'); }
    World.label(el, words, {}, 'shop-use', ['d', 't1', 't2', 'b', 'door']);
  };
  return scene;
})();

/* The pages of the test: what it is, one try that does not count, the board, the end of a day. X gives what the page itself already has. */
const TestPages = X => {
  const LANG = window.SG_LANG || 'yue', L = (en, yue, tw, cn) => (X.en() ? en : LANG === 'tw' ? tw : LANG === 'cn' ? cn : yue);
  const { E, C, usd, signed, cls } = X, G = '#2fd07f', R = '#ff6b76', T = E.T, S = () => X.s(), names = C.desk.stocks.map(x => x.t);
  const WHO = [L => L('Research', '研究部', '研究部', '研究部'), () => 'Toby', () => 'Jasper'], who = i => WHO[i](L);
  const UP = () => L('Up', '升', '漲', '涨'), DOWN = () => L('Down', '跌', '跌', '跌'), dirWord = d => d > 0 ? UP() : d < 0 ? DOWN() : L('Skipped', '跳過', '跳過', '跳过');
  const CASH = '<svg viewBox="0 0 84 66" aria-hidden="true"><rect x="8" y="14" width="68" height="40" rx="5" fill="#2f9e5f"/><circle cx="42" cy="34" r="12" fill="#e9f7ee"/><path d="M42 26v16M46 29c-2-2-8-2-8 1.500s8 2 8 5.500-6 4-8.500 1.500" stroke="#2f9e5f" stroke-width="2.600" fill="none" stroke-linecap="round"/><path d="M14 58h60M80 20v36" stroke="#1f7a47" stroke-width="4" stroke-linecap="round"/></svg>';
  const UD = `<svg viewBox="0 0 84 66" aria-hidden="true"><path d="M22 54V16M8 30l14-15 14 15" fill="none" stroke="${G}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/><path d="M62 12v38M48 36l14 15 14-15" fill="none" stroke="${R}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const BADGE = '<svg viewBox="0 0 84 66" aria-hidden="true"><path d="M30 2l12 18L54 2" fill="none" stroke="#4b86c9" stroke-width="6"/><rect x="18" y="18" width="48" height="44" rx="6" fill="#fff"/><circle cx="42" cy="34" r="8" fill="#f2c7a5"/><path d="M29 54q0-12 13-12t13 12z" fill="#4b86c9"/></svg>';
  const TAM = '<svg class="ivtam" viewBox="-27 98 54 54" aria-hidden="true"><path d="M-27 98h54v54h-54z" fill="#33425a"/>' + World.paint('#3b3f5c', '#8a8590') + '</svg>';
  const frame = (main, foot, top = '') => `<div class="desk term iv"><header class="ivtop">${top || '<span></span>'}<button type="button" autofocus class="x" data-act="close-sheet">${L('Close', '關閉', '關閉', '关闭')}</button></header><div class="ivmain">${main}</div>${foot ? `<div class="ivfoot">${foot}</div>` : ''}</div>`;
  const go = (act, words, small = '', more = '') => `<button type="button" class="ivgo" data-act="${act}" ${more}>${words}${small ? `<small class="num">${small}</small>` : ''}</button>`, link = (act, words, more = '') => `<button type="button" class="ivlink" data-act="${act}" ${more}>${words}</button>`;
  const day = () => T.trialDays - (S().desk.trial.end - S().day), goal = () => E.deskSize(S()) * T.trialGoal;
  // How right somebody is today, said as what to do
  const verdict = q => Math.round(q * 100) >= 60 ? [1, L('Follow', '跟佢', '跟他', '跟他')] : Math.round(q * 100) <= 40 ? [-1, L('Do the opposite', '買相反', '反著買', '反着买')] : [0, L('Ignore', '唔好理佢', '別理他', '别理他')];
  const col = v => v > 0 ? 'up' : v < 0 ? 'down' : 'flat';
  const ask = i => { const s = S(), q = s.desk.right[i], met = s.today.met[i], v = verdict(q); return `<div class="ivsrc">${World.face(i)}<div><b>${who(i)}</b><span>${met ? L(`Right ${Math.round(q * 10)} times out of 10`, `十次啱${Math.round(q * 10)}次`, `十次對${Math.round(q * 10)}次`, `十次对${Math.round(q * 10)}次`) : L('Not asked today', '今日未問', '今天還沒問', '今天还没问')}</span></div>${met ? `<em class="num ${col(v[0])}">${Math.round(q * 100)}%<small>${v[1]}</small></em>` : `<button type="button" class="ivask" data-act="iv-ask" data-i="${i}">${L('Ask', '問佢', '問他', '问他')}</button>`}</div>`; };

  function intro() { // Ms Tam in the hall
    const s = S(), wait = s.day < s.desk.back, size = E.deskSize(s), g = usd(size * T.trialGoal), fee = usd(T.trialFee), poor = s.cash < T.trialFee, row = (pic, a, b) => `<div class="ivrow">${pic}<div><b>${a}</b><span>${b}</span></div></div>`;
    return frame(`<div class="ivhero">${TAM}<div><h2>${L('Job test: bank trader', '見工：銀行交易員', '應徵：銀行交易員', '应聘：银行交易员')}</h2><p>${wait ? L('"You again. Give me a few days."', '「又係你？俾我冷靜幾日先。」', '「又是你？讓我冷靜幾天。」', '“又是你？让我冷静几天。”') : L(`"Play for ${T.trialDays} days. Do well and you are in."`, `「試玩 ${T.trialDays} 日，得就請你。」`, `「試玩 ${T.trialDays} 天，行就請你。」`, `“试玩 ${T.trialDays} 天，行就请你。”`)}</p></div></div>
      ${row(CASH, L(`The bank lends you ${usd(size)}`, `銀行借你 ${usd(size)}`, `銀行借你 ${usd(size)}`, `银行借你 ${usd(size)}`), L('Losses are not yours to pay', '蝕咗唔使你賠', '虧了不用你賠', '亏了不用你赔'))}
      ${row(UD, L('Guess 3 stocks: up or down', '估 3 隻股票升定跌', '猜 3 檔股票漲或跌', '猜 3 只股票涨还是跌'), L(`${T.deskSlots} times a day`, `一日估 ${T.deskSlots} 次`, `一天猜 ${T.deskSlots} 次`, `一天猜 ${T.deskSlots} 次`))}
      ${row(BADGE, L(`Win ${g} and you are hired`, `賺到 ${g} 就請你`, `賺到 ${g} 就錄取`, `赚到 ${g} 就录取`), L(`Lose ${g} and you fail`, `蝕到 ${g} 就唔合格`, `虧到 ${g} 就不合格`, `亏到 ${g} 就不合格`))}
      <p class="ivfee">${L(`The fee of ${fee} comes back if you pass. No pay during the test.`, `報名費 ${fee}，合格退返。考試期間冇人工。`, `報名費 ${fee}，合格就退。考試期間沒有薪水。`, `报名费 ${fee}，合格就退。考试期间没有工资。`)}</p>`,
      go('start-trial', wait ? L(`Try again from day ${s.desk.back}`, `第 ${s.desk.back} 日先可以再考`, `第 ${s.desk.back} 天才能再考`, `第 ${s.desk.back} 天才能再考`) : L('Go to the interview room', '去面試房', '去面試室', '去面试室'), wait ? '' : poor ? L('Not enough cash', '現金唔夠', '現金不夠', '现金不够') : L('Fee ', '報名費 ', '報名費 ', '报名费 ') + fee, wait || poor || s.debt ? 'disabled' : ''));
  }
  const boxes = (done, now) => `<ol class="ivdays num" aria-label="${L('The days of the test', '考試日子', '考試日子', '考试日子')}">${Array.from({ length: T.trialDays }, (_, i) => `<li class="${i < done ? 'ok' : i === now ? 'now' : ''}">${i < done ? '✓' : i + 1}</li>`).join('')}</ol>`;
  const standing = (v, size = E.deskSize(S())) => { const g = size * T.trialGoal; return `<div class="ivsum num"><span>${L('Won for the bank so far', '而家幫銀行賺咗', '目前幫銀行賺了', '目前帮银行赚了')}</span><b class="${cls(v)}">${v ? signed(v) : '$0'}</b><div class="ivbar"><i class="${v < 0 ? 'low' : ''}" style="width:${Math.min(50, Math.abs(v) / g * 50)}%"></i></div><p><span class="down">-${usd(g)}<small>${L('Fail', '唔合格', '不合格', '不合格')}</small></span><span>$0</span><span class="up">+${usd(g)}<small>${L('Hired', '請你', '錄取', '录取')}</small></span></p></div>`; };

  function wait() { // at the desk in the interview room, before the first bell or after the last
    const s = S(), why = E.noShift(s), n = day(), v = E.trialPnl(s);
    if (why) { const over = !!s.today.worked, bed = E.night(s) || over;
      return frame(`<h2>${over ? L('Done for today. Come back tomorrow', '今日考完，聽日再嚟', '今天考完，明天再來', '今天考完，明天再来') : E.night(s) ? L('Closed for the night', '夜晚收咗工', '晚上下班了', '晚上下班了') : L('Not now', '而家考唔到', '現在不能考', '现在不能考')}</h2><p>${over ? L('One round a day. No need to wait here.', '一日考一次。唔使喺度等。', '一天考一次，不用在這裡等。', '一天考一次，不用在这里等。') : X.tr(why)}</p>${boxes(over ? n : n - 1, over ? n : n - 1)}${standing(v)}${X.answer()}`, bed ? go('iv-home', L('Go home', '返屋企', '回家', '回家')) : go('close-sheet', 'OK')); }
    const first = s.desk.trial.line.length === 1, lost = !s.today.met[1] || !s.today.met[2];
    return frame(`<h2>${L(`Test day ${n} of ${T.trialDays}`, `考試第 ${n} 日，共 ${T.trialDays} 日`, `考試第 ${n} 天，共 ${T.trialDays} 天`, `考试第 ${n} 天，共 ${T.trialDays} 天`)}</h2>${boxes(n - 1, n - 1)}${first ? '' : standing(v)}
      <h3>${L('First: who is right today?', '開始之前：今日信邊個？', '開始之前：今天信誰？', '开始之前：今天信谁？')}</h3><p>${L('They tell you which stock goes up. How right they are changes every day.', '佢哋會話你知股票升定跌，不過日日準唔準都唔同。', '他們會說股票漲還是跌，但每天準不準都不同。', '他们会说股票涨还是跌，但每天准不准都不同。')}</p>${ask(1)}${ask(2)}`,
      (first && !s.did.ivtry ? go('iv-try', L('Try once, it does not count', '先試一次，唔計分', '先試一次，不計分', '先试一次，不计分')) + link('iv-start', L('Start the test now', '直接開始考試', '直接開始考試', '直接开始考试')) : go('iv-start', L('Start today', '開始今日考試', '開始今天的考試', '开始今天的考试'), lost ? L('You have not asked everybody yet', '你仲未問晒佢哋', '你還沒問完他們', '你还没问完他们') : '') + link('iv-try', L('Practise once', '試玩一次', '練習一次', '练习一次'))));
  }

  /* One hour: three stocks, one after the other. You cannot go on before you said something about each of them. */
  let at = 0, set = [], key = '';
  const fresh = k => { if (key !== k) { key = k; set = []; at = 0; } };
  const tabs = said => `<div class="ivtabs" role="tablist">${names.map((n, i) => `<button type="button" role="tab" data-act="iv-tab" data-i="${i}" aria-selected="${i === at && said.length < 3}" class="${said[i] !== undefined ? 'ok' : ''}"><b>${n}</b><small>${said[i] !== undefined ? '✓ ' + dirWord(said[i]) : i === at ? L('Your turn', '估緊', '正在猜', '正在猜') : L('Not yet', '未估', '還沒猜', '还没猜')}</small></button>`).join('')}</div>`;
  const count = a => a.filter(v => v !== undefined).length;
  // What somebody says, and what that is worth today
  function tip(src, up, q, line) {
    const v = q === null ? null : verdict(q), d = !v || !v[0] ? 0 : v[0] > 0 === up ? 1 : -1;
    return `<div class="ivtip ${v ? col(d) : 'flat'}"><div>${World.face(src)}<div><b>${who(src)}${L(' says: ', src ? ' 話：' : '話：', src ? ' 說：' : '說：', src ? ' 说：' : '说：')}${up ? L('up', '會升', '會漲', '会涨') : L('down', '會跌', '會跌', '会跌')}</b><span>${line}</span></div></div><p class="num">${v ? `${L(`Right ${Math.round(q * 100)}% today`, `今日 ${Math.round(q * 100)}% 準`, `今天 ${Math.round(q * 100)}% 準`, `今天 ${Math.round(q * 100)}% 准`)}<b>→ ${d ? v[1] + L(': ', '，', '，', '，') + dirWord(d) : L('Nobody knows', '唔使理佢', '不用理他', '不用理他')}</b>` : src ? `${L('How right today?', '今日準唔準？', '今天準不準？', '今天准不准？')}<button type="button" data-act="iv-ask" data-i="${src}">${L('Ask', '問佢', '問他', '问他')} ${who(src)}</button>` : L('Only staff know how right Research is. Better skip.', '研究部準唔準，合格先問到。跳過就最穩陣。', '研究部準不準，合格後才問得到。跳過最穩。', '研究部准不准，合格后才问得到。跳过最稳。')}</p></div>`;
  }
  function hour({ head, said, chart, says, last = '', act, foot, stake }) {
    const all = count(said) === 3, n = names[at];
    return frame(`${last}${tabs(said)}${all ? `<div class="ivlist"><h3>${L('Your guesses', '你估咗', '你猜的', '你猜的')}</h3>${names.map((x, i) => `<button type="button" data-act="iv-back" data-i="${i}"><b>${x}</b><span class="${col(said[i])}">${dirWord(said[i])}</span><small>${L('Change', '改', '改', '改')}</small></button>`).join('')}</div><p>${L('Tap the button below and the prices move. You see at once if you were right.', '撳下面掣，股價就會郁，即刻知估啱未。', '按下面的按鈕，股價就會動，馬上知道猜對沒有。', '按下面的按钮，股价就会动，马上知道猜对没有。')}</p>`
      : `<div class="ivchart">${chart(at)}</div>${says(at)}<h3 class="ivq">${L(`Where does ${n} go next?`, `${n} 之後會點？`, `${n} 接下來會怎樣？`, `${n} 接下来会怎样？`)}</h3><div class="ivbets"><button type="button" class="dn" data-act="${act}" data-i="${at}" data-d="-1">${DOWN()}<small class="num">${stake}</small></button><button type="button" class="upb" data-act="${act}" data-i="${at}" data-d="1">${UP()}<small class="num">${stake}</small></button></div>${link(act, L('Not sure, skip this one', '唔肯定，跳過呢隻', '不確定，跳過這檔', '不确定，跳过这只'), `data-i="${at}" data-d="0"`)}`}`,
      all ? foot : `<button type="button" class="ivgo" disabled>${L(`${3 - count(said)} left to guess`, `仲有 ${3 - count(said)} 隻未估`, `還有 ${3 - count(said)} 檔沒猜`, `还有 ${3 - count(said)} 只没猜`)}</button>`, `<div class="ivhead num">${head}</div>`);
  }
  const result = (title, rows, sum) => `<div class="ivres num"><h3>${title}<b class="${cls(sum)}">${sum ? signed(sum) : '$0'}</b></h3><div>${rows.map(([n, d, went, got]) => `<span class="${!d ? 'flat' : got > 0 ? 'up' : 'down'}"><b>${!d ? '–' : got > 0 ? '✓' : '✗'} ${n}</b><small>${went > 0 ? L('went up', '升咗', '漲了', '涨了') : L('went down', '跌咗', '跌了', '跌了')}</small></span>`).join('')}</div></div>`;
  function board() {
    const s = S(), x = s.desk.shift, was = x.duel && x.duel.length === x.step ? x.duel[x.step - 1] : null; fresh(s.day + '-' + x.step);
    const next = X.hours[x.step + 1], v = E.trialPnl(s);
    return hour({ said: set, act: 'iv-pick', stake: L('Bet ', '落 ', '下 ', '下 ') + usd(E.deskPart(s)),
      head: `<span><b>${L(`Day ${day()}`, `第 ${day()} 日`, `第 ${day()} 天`, `第 ${day()} 天`)}</b><small>${X.hours[x.step]}</small></span><span><b>${L(`Round ${x.step + 1} of ${T.deskSlots}`, `第 ${x.step + 1} 次，共 ${T.deskSlots} 次`, `第 ${x.step + 1} 次，共 ${T.deskSlots} 次`, `第 ${x.step + 1} 次，共 ${T.deskSlots} 次`)}</b><small>${L('Total ', '總數 ', '總共 ', '总共 ')}<i class="${cls(v)}">${v ? signed(v) : '$0'}</i> / ${usd(goal())}</small></span>`,
      last: was && !count(set) ? result(L('Last round ', '上一次 ', '上一次 ', '上一次 '), names.map((n, i) => [n, was.pos[0][i], was.move ? was.move[i] : 0, was.got[0][i]]), was.got[0].reduce((a, b) => a + b, 0)) : '',
      chart: i => X.chart(x, i, names[i]), says: i => { const t = x.tips.find(k => k.t === i); return t ? tip(t.src, t.up, s.today.met[t.src] ? s.desk.right[t.src] : null, X.tr(C.desk.stocks[i][t.up ? 'up' : 'down'][t.line])) : ''; },
      foot: go('desk-next', x.step === T.deskSlots - 1 ? L('Show me: close the market', '開估，等收市', '揭曉，等收盤', '揭晓，等收盘') : L('Show me', '開估', '揭曉', '揭晓'), x.step === T.deskSlots - 1 ? '16:00' : L('Go to ', '去到 ', '到 ', '到 ') + next) });
  }
  /* One try that does not count. It teaches the three answers: believe, turn around, skip. Nothing here touches the run. */
  const TRY = [[1, true, .8, [46, 52, 44, 58, 50, 63, 56, 68, 74, 66, 79, 72, 84]], [2, true, .2, [80, 74, 84, 70, 76, 64, 70, 58, 63, 52, 57, 46, 50]], [0, true, null, [60, 66, 58, 64, 57, 65, 59, 67, 60, 63, 58, 64, 61]]], WENT = [1, -1, -1];
  let shown = false; const mini = i => { const a = TRY[i][3], w = 26; return `<svg viewBox="0 0 364 150" role="img" aria-label="${names[i]}"><rect width="364" height="150" fill="#0b1118"/>${a.slice(1).map((c, k) => { const o = a[k], y = v => 150 - v * 1.45, up = c > o, X0 = 12 + k * w, f = up ? G : R; return `<path d="M${X0 + 8} ${y(Math.max(o, c) + 5)}V${y(Math.min(o, c) - 5)}" stroke="${f}" stroke-width="2"/><rect x="${X0}" y="${y(Math.max(o, c))}" width="16" height="${Math.abs(c - o) * 1.45}" fill="${f}"/>`; }).join('')}<text x="334" y="86" fill="#fff" font-size="30" font-weight="800">?</text></svg>`; };
  const WHY = () => [L('Toby is right 80% today: follow him.', 'Toby 今日 80% 準：跟佢。', 'Toby 今天 80% 準：跟他。', 'Toby 今天 80% 准：跟他。'), L('Jasper is wrong most of the time today: do the opposite.', 'Jasper 今日成日錯：買相反。', 'Jasper 今天常常錯：反著買。', 'Jasper 今天常常错：反着买。'), L('You do not know if Research is right: skip.', '研究部唔知準唔準：跳過。', '不知道研究部準不準：跳過。', '不知道研究部准不准：跳过。')];
  function practice() {
    fresh('try'); const label = `<span><b>${L('Practice', '試玩', '試玩', '试玩')}</b><small>${L('Does not count', '唔計分', '不計分', '不计分')}</small></span>`;
    if (shown) { const best = [1, -1, 0], good = set.filter((d, i) => d === best[i]).length;
      return frame(`<h2>${good === 3 ? L('You got the trick', '你識玩喇！', '你會玩了！', '你会玩了！') : L('Now you know the trick', '原來係咁玩', '原來是這樣玩', '原来是这样玩')}</h2>${names.map((n, i) => `<div class="ivrow lesson"><span class="mark ${set[i] === best[i] ? 'up' : 'down'}">${set[i] === best[i] ? '✓' : '✗'}</span><div><b>${n} ${WENT[i] > 0 ? L('went up', '升咗', '漲了', '涨了') : L('went down', '跌咗', '跌了', '跌了')}<small>${L('You: ', '你估：', '你猜：', '你猜：')}${dirWord(set[i])}</small></b><span>${WHY()[i]}</span></div></div>`).join('')}<p>${L('So ask Toby and Jasper every morning, before you start.', '所以每朝開始之前，記住問咗 Toby 同 Jasper 先。', '所以每天開始之前，記得先問 Toby 和 Jasper。', '所以每天开始之前，记得先问 Toby 和 Jasper。')}</p>`, go('iv-tried', L('I am ready', '明白，去考試', '明白，去考試', '明白，去考试')) + link('iv-try', L('Once more', '再試一次', '再試一次', '再试一次')), `<div class="ivhead">${label}</div>`); }
    return hour({ said: set, act: 'iv-tpick', stake: L('Practice', '試玩', '試玩', '试玩'), head: label, chart: mini, says: i => tip(TRY[i][0], TRY[i][1], TRY[i][2], X.tr(C.desk.stocks[i].up[0])), foot: go('iv-show', L('Show me', '開估', '揭曉', '揭晓')) });
  }
  function done(end) { // 16:00
    const s = S(), x = end.trial, v = x.line[x.line.length - 1], win = x.state === 'pass', on = x.state === 'on', n = s.desk.trial ? day() : 0;
    if (win) return frame(`<div class="ivwin">${BADGE}<h2>${L('You are hired!', '請咗你喇！', '你被錄取了！', '你被录取了！')}</h2><p>${X.tr(C.desk.ranks[0])}</p></div><div class="ivrow">${CASH}<div><b>${L(`${usd(E.deskBase(s))} a shift`, `每更 ${usd(E.deskBase(s))}`, `每班 ${usd(E.deskBase(s))}`, `每班 ${usd(E.deskBase(s))}`)}</b><span>${L(`plus part of what you win. The fee of ${usd(T.trialFee)} is back.`, `幫銀行賺到錢，仲有分紅。報名費 ${usd(T.trialFee)} 已經退返。`, `幫銀行賺到錢還有分紅。報名費 ${usd(T.trialFee)} 已退回。`, `帮银行赚到钱还有分红。报名费 ${usd(T.trialFee)} 已退回。`)}</span></div></div><div class="ivrow"><svg viewBox="0 0 84 66" aria-hidden="true"><rect x="22" y="28" width="40" height="32" rx="5" fill="#ffd63a"/><path d="M30 28v-8a12 12 0 0 1 23-4" fill="none" stroke="#ffd63a" stroke-width="6" stroke-linecap="round"/><circle cx="42" cy="43" r="5" fill="#15161c"/></svg><div><b>${L('The staff area is open', '職員區開咗俾你', '職員區為你開放', '职员区为你开放')}</b><span>${L('Your own desk waits for you from tomorrow', '聽日開始，你有自己張枱', '明天開始，你有自己的位子', '明天开始，你有自己的座位')}</span></div></div>`, go('iv-hall', L('Look at my desk', '去睇下我張枱', '去看我的位子', '去看我的座位')));
    if (on) return frame(`<h2>${L('Done for today. Come back tomorrow', '今日考完，聽日再嚟', '今天考完，明天再來', '今天考完，明天再来')}</h2><p>${L('One round a day. No need to wait here.', '一日考一次。唔使喺度等。', '一天考一次，不用在這裡等。', '一天考一次，不用在这里等。')}</p>${boxes(n, n)}<p class="ivday num">${L('Today ', '今日 ', '今天 ', '今天 ')}<b class="${cls(end.pnl)}">${end.pnl ? signed(end.pnl) : '$0'}</b></p>${standing(v, x.size)}<p class="ivnote">${L('In the evening you can trade with your own money at home.', '夜晚可以返屋企，用自己錢買賣股票。', '晚上可以回家，用自己的錢買賣股票。', '晚上可以回家，用自己的钱买卖股票。')}</p>`, go('iv-home', L('Go home', '返屋企', '回家', '回家')));
    return frame(`<h2>${L('Not this time', '今次唔合格', '這次不合格', '这次不合格')}</h2><p>${x.state === 'drop' ? L('The losses reached the limit, so the test stopped.', '蝕到上限，考試即刻完。', '虧到上限，考試立刻結束。', '亏到上限，考试立刻结束。') : L('The week is over and the goal was not reached.', '七日夠鐘，未去到目標。', '七天到了，還沒達到目標。', '七天到了，还没达到目标。')}</p>${standing(v, x.size)}<p class="ivnote">${L(`Try again from day ${s.desk.back}. Ask Toby and Jasper first every day: with their help most people pass.`, `第 ${s.desk.back} 日可以再考。每日記得問咗 Toby 同 Jasper 先，跟住佢哋嘅準確度買，多數會合格。`, `第 ${s.desk.back} 天可以再考。每天先問 Toby 和 Jasper，照他們的準確度買，多半會合格。`, `第 ${s.desk.back} 天可以再考。每天先问 Toby 和 Jasper，照他们的准确度买，多半会合格。`)}</p>`, go('iv-home', L('Go home', '返屋企', '回家', '回家')));
  }
  // The research room, for staff: three people, how right each is today, and what to do with it
  const people = () => `<div class="ivpop"><h2>${L('Who is right today?', '今日信邊個？', '今天信誰？', '今天信谁？')}</h2><p>${L('These 3 tell you if a stock goes up or down. It changes every day.', '佢哋 3 個會話你知股票升定跌，日日準唔準都唔同。', '這 3 個人會說股票漲還是跌，每天準不準都不同。', '这 3 个人会说股票涨还是跌，每天准不准都不同。')}</p>${[0, 1, 2].map(i => { const s = S(), q = s.desk.right[i], v = verdict(q), met = s.today.met[i]; return `<div class="ivsrc">${World.face(i)}<div><b>${who(i)}</b><span>${met ? L(`Right ${Math.round(q * 10)} times out of 10`, `十次啱${Math.round(q * 10)}次`, `十次對${Math.round(q * 10)}次`, `十次对${Math.round(q * 10)}次`) : L('Walks around in the bank', '喺銀行入面周圍行', '在銀行裡走來走去', '在银行里走来走去')}</span></div><em class="num ${met ? col(v[0]) : 'flat'}">${met ? Math.round(q * 100) + '%' : '?'}<small>${met ? v[1] : L('Go and ask', '去搵佢', '去找他', '去找他')}</small></em></div>`; }).join('')}<button class="btn" data-act="close-pop">${L('Got it', '明白', '明白', '明白')}</button></div>`;
  const nextOpen = () => { const i = [0, 1, 2].find(k => set[k] === undefined); if (i !== undefined) at = i; };
  return {
    intro, wait, board, practice, done, people,
    words: () => { const s = S(), m = i => who(i) + (s.today.met[i] ? ` ${Math.round(s.desk.right[i] * 100)}%` : ''); return { d: L('Test desk', '考試枱', '考試桌', '考试桌'), t1: m(1), t2: m(2), b: L('Manager', '經理', '經理', '经理'), door: L('Back', '返大堂', '回大廳', '回大厅') }; },
    room: () => L('Interview', '面試房', '面試室', '面试室'),
    set(i, d) { set[i] = d; nextOpen(); }, tab(i) { at = i; }, back(i) { delete set[i]; set = set.slice(); if (set[i] === undefined) delete set[i]; at = i; }, start() { key = ''; shown = false; }, show() { shown = true; }
  };
};
