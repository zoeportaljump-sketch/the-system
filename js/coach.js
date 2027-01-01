/* The first day, shown with an arrow: job, first share, sleep, then the daily missions. It only points. Every other button still works. */
const Coach = X => {
  const LANG = window.SG_LANG || 'yue', L = (en, yue, tw, cn) => (X.en() ? en : LANG === 'tw' ? tw : LANG === 'cn' ? cn : yue);
  const sheet = document.getElementById('sheet'), pop = document.getElementById('pop'), $$ = q => { for (const k of q.split(' | ')) for (const e of document.querySelectorAll(k)) { const b = e.getBoundingClientRect(); if (b.width && b.height && !e.disabled && b.left > -8 && b.right < innerWidth + 8) return e; } return null; }; // the first one that is really on the screen from side to side: the map is wider than a phone
  const box = document.createElement('div'); box.id = 'coach'; box.setAttribute('role', 'status');
  let shown = '', timer = 0, aim = null, off = '';
  /* Nobody skips a part they never finished: while the arrow is up, one tap anywhere else closes it, so a player can never get stuck. It comes back with the next step. */
  const DONE = 'system-game-taught' + (X.tag || ''), part = n => n === 10 ? 'e' : n < 5 ? 'a' : n === 5 ? 'b' : n === 8 ? 'c' : 'd', had = n => { try { return n === 7 || (localStorage.getItem(DONE) || '').includes(part(n)); } catch (e) { return false; } };
  const passed = n => { if (!had(n)) try { localStorage.setItem(DONE, (localStorage.getItem(DONE) || '') + part(n)); } catch (e) { /* shown again next time */ } };
  const fine = e => { const t = e.target; if (!aim || !box.isConnected || pop.open || !t || !t.closest) return true; if (t.closest('#coach, #sheet, #pop, header, #toast, #film, #volbox')) return true; const a = aim.closest('[data-to]'), b = t.closest('[data-to]'); return aim.contains(t) || t.contains(aim) && t !== document.body && t !== document.documentElement && t.closest('button, a') !== null || !!a && !!b && a.dataset.to === b.dataset.to; };
  const hold = e => { const t = e.target; if (!aim || !box.isConnected || pop.open || t && t.closest && t.closest('#coach, #pop, #film, #volbox') || t && aim.contains(t)) return; if (!fine(e)) { e.preventDefault(); e.stopImmediatePropagation(); } else if (t && t.closest && !t.closest('#sheet, header, #toast')) return; if (shown.startsWith('#daily') || shown.startsWith('.gp .gppair')) return got(); off = shown; box.remove(); shown = ''; };
  addEventListener('click', hold, true); addEventListener('keydown', e => { if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey && !/^(INPUT|TEXTAREA|SELECT)$/.test((e.target || {}).tagName) && box.isConnected && !sheet.open && !Volume.on) hold({ target: document.body.firstElementChild, preventDefault: () => e.preventDefault(), stopImmediatePropagation: () => e.stopImmediatePropagation() }); }, true);
  const go = () => X.s() && X.s().did.coach;
  // What to tap now: [selector, words, small words, which of the four parts]
  function step() {
    const s = X.s(), E = X.E; let n = go(); if (!n || !E.playing(s) || pop.open || document.body.classList.contains('filming') || X.busy()) return null;
    if ((n === 5 || n === 9) && (s.did.ph === 0 || s.did.ph === 1)) { // the phone comes with chapter 2: point at it once, then leave the player alone with it until it is closed
      if (s.did.ph) { if (sheet.open) return null; s.did.ph = true; X.save(); }
      else if (X.view() !== 'home') { if (n === 9) return null; }
      else if (sheet.open) { s.did.ph = 1; X.save(); return null; }
      else return ['#phone', L('You have a phone now', '你有部電話喇', '你有手機了', '你有手机了'), L('Food, homes, messages', '叫外賣、睇樓、收訊息', '叫外送、看房、收訊息', '叫外卖、看房、收消息'), 1];
    }
    if (n === 10) return gear(s);
    if (n === 9) { passed(9); delete s.did.coach; X.save(); return null; }
    if (n === 7) { // the bank app has just opened: shown on the computer, never in the way elsewhere
      if (s.did.app || !E.canLogin(s)) { delete s.did.coach; X.save(); return null; }
      return X.view() !== 'pc' || sheet.open ? null : ['#web .wapp', L('New: the bank app', '新解鎖：銀行軟件', '新解鎖：銀行軟體', '新解锁：银行软件'), L('Better charts, free for staff', '職員專用，睇到更多圖表指標', '員工專用，看得到更多圖表指標', '员工专用，看得到更多图表指标'), 4];
    }
    if (n >= 5) return bank(s, E, n);
    const own = Object.keys(s.pos).length > 0;
    if (n === 1 && (s.today.worked || s.day > 1)) n = 2; if (n === 2 && (own || s.day > 1)) n = 3; if (n === 3 && s.day > 1) n = 4;
    if (n !== s.did.coach) { s.did.coach = n; X.save(); }
    const rate = t => { const a = E.analyst(s, t); return a ? a.v : 0; }, best = E.known3(s).reduce((m, t) => rate(t) > rate(m) ? t : m); // never point at one the analysts want sold
    const v = X.view(), open = sheet.open, shut = ['#sheet .x', L('Close this', '撳「關閉」', '按「關閉」', '按“关闭”'), ''];
    const home = v === 'shop' ? ['#shop .chip[data-to="door"] | #shop [data-to="door"]', L('Leave', '撳度門走', '按門離開', '按门离开'), ''] : v === 'map' ? ['#town .chip[data-to="' + X.home() + '"] | #town [data-to="' + X.home() + '"]', L('Go home', '返屋企', '回家', '回家'), X.s().day === 1 ? L('It is evening: the market is open', '天黑喇，股市開喇', '天黑了，股市開了', '天黑了，股市开了') : L('Shares are bought at home', '返屋企先買到股票', '回家才能買股票', '回家才能买股票')] : null;
    if (n === 1) return [...(open ? (v === 'shop' ? ['#sheet [data-act="work"]', L('Work a shift', '撳「開工」', '按「開工」', '按“开工”'), L('Your first pay', '賺第一份人工', '賺第一份薪水', '赚第一份工资')] : shut)
      : v === 'pc' ? ['#web .wout', L('Leave the computer', '離開電腦', '離開電腦', '离开电脑'), ''] : v === 'home' ? ['[data-act="use-door"]', L('Tap the door', '撳「出街」', '按「出門」', '按“出门”'), L('Daytime is for work: go to the cafe', '日頭返工：去茶餐廳', '白天上班：去茶餐廳', '白天上班：去茶餐厅')]
      : v === 'map' ? ['#town .chip[data-to="cafe"] | #town [data-to="cafe"]', L('Tap the cafe', '撳茶餐廳', '按茶餐廳', '按茶餐厅'), 'BRD'] : ['#shop .chip[data-to="b"] | #shop [data-to="b"]', L('Tap "Work"', '撳「開工」', '按「開工」', '按“开工”'), L('The boss needs help', '老細等緊人', '老闆正缺人', '老板正缺人')]), 1];
    const bar = document.querySelector('#sheet .amount .range'), still = bar && !bar.disabled && +bar.value <= 1 && +((bar.closest('.amount') || {}).dataset || {}).max > 1; // not moved yet: first the bar, then the button. The words never lie on top of it
    if (n === 2) return [...(open && v === 'pc' && still ? ['#sheet .amount .bar, #sheet .amount .range', L('Drag this bar', '拉呢條線', '拉這條線', '拉这条线'), L('Choose how many shares', '揀買幾多股', '選要買幾股', '选要买几股')] : open && v === 'pc' && $$('#sheet [data-act="buy"]') ? ['#sheet .amount [data-act="buy"] | #sheet [data-act="buy"]', L('Now tap Buy', '撳「買」', '按「買」', '按“买”'), L('Your first shares', '你第一批股票', '你的第一批股票', '你的第一批股票')] : open ? shut
      : home || (v === 'home' ? ['[data-act="use-pc"]', L('Tap the computer', '撳「電腦」', '按「電腦」', '按“电脑”'), L('Buy your first share', '買你第一股', '買你的第一股', '买你的第一股')] : [`#market [data-act="open-trade"][data-t="${best}"]`, L('Tap ' + best, '撳 ' + best, '按 ' + best, '按 ' + best), rate(best) > 0 ? L('The analysts like it today', '分析師今日睇好佢', '分析師今天看好它', '分析师今天看好它') : L('A good one to start with', '啱新手試', '適合新手', '适合新手')])), 2];
    if (n === 3) return [...(open ? shut : home || (v === 'pc' ? ['#web .wout', L('Leave the computer', '離開電腦', '離開電腦', '离开电脑'), ''] : ['[data-act="use-bed"]', L('Tap the bed', '撳「瞓覺」', '按「睡覺」', '按“睡觉”'), L('On to the next day', '去下一日', '到下一天', '到下一天')])), 3];
    return open || v !== 'home' ? null : ['#daily', L('3 missions every day', '每日有 3 個任務', '每天有 3 個任務', '每天有 3 个任务'), L('Do them, get paid', '做完就有獎金', '完成就有獎金', '完成就有奖金'), 4];
  }
  // Gear, on day 2: open it, get the first item for free, wear it, and what it does
  function gear(s) {
    const v = X.view(), page = document.querySelector('#sheet .gp'), at = page && page.dataset.at, back = ['#sheet .x', L('Close this', '撳「關閉」', '按「關閉」', '按“关闭”'), '', 1];
    if (sheet.open && !page) return back; if (!sheet.open) return s.did.gear && Object.keys(s.big.on).length ? ['#skills', L('Open your gear', '睇返你嘅裝備', '看看你的裝備', '看看你的装备'), '', 4] : v === 'pc' ? null : ['#skills', L('New: gear', '新嘢：裝備', '新功能：裝備', '新功能：装备'), L('Makes you stronger. Your first one is free', '令你變強，第一件免費', '讓你變強，第一件免費', '让你变强，第一件免费'), 1];
    if ((at === 'one' || at === 'see') && page.querySelector('[data-k="open"]')) return ['.gp [data-k="open"]', L('Open an affix', '開詞條', '開詞條', '开词条'), L('One by one. Each is luck', '逐條開，每條都靠抽', '一條一條開，每條都靠抽', '一条一条开，每条都靠抽'), 3];
    if (at === 'one' || at === 'see') return ['.gp [data-k="wear"]', L('Wear it', '著住佢', '穿上它', '穿上它'), L('A higher score is better', '評分愈高愈好', '評分越高越好', '评分越高越好'), 3];
    if (at === 'home' && Object.keys(s.big.on).length) return ['.gp .gppair', L('Know tonight before it happens', '預先知道股票今晚升定跌', '預先知道股票今晚漲還是跌', '预先知道股票今晚涨还是跌'), L('Left: the chance you are told, each morning. Right: how often it is true', '左邊：每朝話你知嘅機會。右邊：講中嘅機會', '左邊：每天早上告訴你的機會。右邊：說中的機會', '左边：每天早上告诉你的机会。右边：说中的机会'), 4];
    if (at === 'home') return ['.gp .gpfoot .btn:not(.line2)', L('Go to the shop', '去 GLM 買', '去 GLM 買', '去 GLM 买'), '', 1];
    if (at === 'shop') return ['.gp [data-k="buy:1"]', L('Buy one, for free', '免費買一件', '免費買一件', '免费买一件'), L('What it can do is luck', '每件有咩能力，靠抽', '每件有什麼能力，靠抽', '每件有什么能力，靠抽'), 2];
    return ['.gp [data-k="home"] | #sheet .x', L('Go back', '返去', '返回', '返回'), '', 2];
  }
  // Chapter 2: from your room to the first day of the bank test (5), and on the first day as staff: who to ask, and where you sit (8)
  function bank(s, E, n) {
    const v = X.view(), at = X.place(), open = sheet.open, shut = ['#sheet .x', L('Close this', '撳「關閉」', '按「關閉」', '按“关闭”'), '', 1], met = s.today.met;
    const chip = (to, a, b, k) => ['#shop .chip[data-to="' + to + '"] | #shop [data-to="' + to + '"]', a, b, k], TOBY = L('Ask Toby', '問 Toby', '問 Toby', '问 Toby'), JAS = L('Ask Jasper', '問 Jasper', '問 Jasper', '问 Jasper'), WHY = L('How right is he today?', '佢今日準唔準？', '他今天準不準？', '他今天准不准？');
    if (n === 8) { if (s.desk.shift || !s.job) { if (s.job) passed(8); end(); return null; } if (at !== 'bank' || v !== 'shop') return null; if (open) { if (s.today.worked) s.did.seat = true; return null; } if (s.today.worked && s.did.seat) return null;
      return !s.today.worked && !met[0] && E.access(s, 'r') ? chip('r', L('Look in at Research', '入研究部睇吓', '去研究部看看', '去研究部看看'), L('Open to new people today', '新人今日入得', '新人今天可以進去', '新人今天可以进去'), 1) : !s.today.worked && !met[1] ? chip('t1', L('Find Toby', '搵 Toby', '找 Toby', '找 Toby'), L('He moves every day', '佢日日企唔同位', '他每天站不同地方', '他每天站不同地方'), 2) : !s.today.worked && !met[2] ? chip('t2', L('Find Jasper', '搵 Jasper', '找 Jasper', '找 Jasper'), L('Dark glasses', '戴黑超嗰個', '戴墨鏡的那個', '戴墨镜的那个'), 3) : chip('d', L('Your own desk', '你自己張枱', '你自己的位子', '你自己的座位'), s.today.worked ? L('Start tomorrow', '聽日返工', '明天上班', '明天上班') : L('Start work here', '喺度開工', '在這裡上班', '在这里上班'), 4); }
    if (s.job) { end(); return null; } if (E.night(s) || !s.desk.trial && (E.poorTrial(s) || s.day < s.desk.back) || s.today.worked) return null;
    if (v === 'home' || v === 'pc') return open ? shut : v === 'pc' ? ['#web .wout', L('Leave the computer', '離開電腦', '離開電腦', '离开电脑'), '', 1] : ['[data-act="use-door"]', L('Tap the door', '撳「出街」', '按「出門」', '按“出门”'), L('The bank is hiring', '銀行請緊人', '銀行正在徵人', '银行正在招人'), 1];
    if (v === 'map') return open ? shut : ['#town .chip[data-to="bank"] | #town [data-to="bank"]', L('Tap the bank', '撳「銀行」', '按「銀行」', '按“银行”'), L('Pay, plus part of what you win', '有人工，仲有分紅', '有薪水，還有分紅', '有工资，还有分红'), 1];
    if (at === 'intv') return open ? null : !met[1] ? chip('t1', TOBY, WHY, 3) : !met[2] ? chip('t2', JAS, WHY, 3) : chip('d', L('Sit down at the test desk', '坐低考試', '坐下考試', '坐下考试'), L('You can practise first', '可以試玩一次先', '可以先試玩一次', '可以先试玩一次'), 4);
    if (at !== 'bank') return open ? shut : chip('door', L('Leave', '撳度門走', '按門離開', '按门离开'), '', 1);
    return open ? $$('#sheet [data-act="start-trial"]') ? ['#sheet [data-act="start-trial"]', L('Sign up here', '撳呢度報名', '按這裡報名', '按这里报名'), '', 2] : shut : s.desk.trial ? chip('i', L('To the interview room', '去面試房', '去面試室', '去面试室'), '', 2) : chip('b', L('Tap "Manager"', '撳「經理」', '按「經理」', '按“经理”'), L('Ask for a job', '去見工', '去應徵', '去应聘'), 2);
  }
  function draw() {
    const x = step(), el = x && $$(x[0]);
    const at = sheet.open ? sheet : document.body, key = x ? x[0] + at.id : ''; if (key !== off && key) off = '';
    aim = el; if (!el || key === off) { aim = null; if (box.isConnected) box.remove(); shown = ''; return; }
    const bar = document.getElementById('bar'), low = innerHeight - (sheet.open || !bar ? 0 : bar.offsetHeight);
    let r = el.getBoundingClientRect(); if (shown !== key && (r.top < 90 || r.bottom > low - 20)) { el.scrollIntoView({ block: 'center' }); r = el.getBoundingClientRect(); }
    if (box.parentNode !== at) at.append(box);
    const pad = x[0] === '#daily' || x[0] === '.gp .gppair' ? 4 : 8, l = Math.max(4, r.left - pad), t = r.top - pad, w = Math.min(innerWidth - 4, r.right + pad) - l, h = r.height + 2 * pad, mid = l + w / 2, up = t > 170, tw = Math.min(260, innerWidth - 24);
    const html = `<div class="cring"></div><div class="ctip ${up ? 'above' : 'below'}"><b>${x[1]}</b>${x[2] ? `<small>${x[2]}</small>` : ''}${x[0] === '#daily' || x[0] === '.gp .gppair' ? `<button type="button" data-coach="done">${L('Got it', '明白', '明白', '明白')}</button>` : ''}<svg viewBox="0 0 40 54" aria-hidden="true"><path d="M20 3v42M6 31l14 15 14-15" fill="none" stroke="currentColor" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/></svg></div><div class="cfoot"><span aria-hidden="true">${(go() === 7 ? [] : [1, 2, 3, 4]).map(i => `<i class="${i <= x[3] ? 'on' : ''}"></i>`).join('')}</span>${had(go()) ? `<button type="button" data-coach="skip">${go() === 7 ? L('Later', '陣間先', '等一下再看', '等一下再看') : L('Skip', '跳過教學', '跳過教學', '跳过教学')}</button>` : `<small>${L('Tap anywhere to close', '撳其他地方就會閂', '按其他地方就會關閉', '点其他地方就会关闭')}</small>`}</div>`;
    if (shown !== key) { box.innerHTML = html; shown = key; }
    const st = box.style; st.zoom = ''; st.setProperty('--l', l + 'px'); st.setProperty('--t', t + 'px'); st.setProperty('--w', w + 'px'); st.setProperty('--h', h + 'px'); st.setProperty('--tw', tw + 'px'); st.setProperty('--tl', Math.max(12, Math.min(innerWidth - tw - 12, mid - tw / 2)) + 'px'); st.setProperty('--ax', (mid - Math.max(12, Math.min(innerWidth - tw - 12, mid - tw / 2))) + 'px');
    box.classList.toggle('low', t + h > innerHeight - 150);
  }
  const s7 = () => { X.s().did.app = true; };
  const end = () => { const s = X.s(); if (s.did.coach >= 5) s.did.ivg = true; delete s.did.coach; s.did.taught = true; X.save(); box.remove(); shown = ''; stop(); };
  const got = () => { passed(go() === 10 ? 10 : 1); if (go() < 5 && X.s().big && !Object.keys(X.s().big.on).length) { X.s().did.coach = 10; X.save(); shown = ''; return; } end(); };
  box.addEventListener('click', e => { const b = e.target.closest('[data-coach]'); if (b) { e.stopPropagation(); if (b.dataset.coach === 'done') return got(); if (go() === 7) s7(); end(); } });
  function stop() { clearInterval(timer); timer = 0; removeEventListener('scroll', draw, true); removeEventListener('resize', draw); }
  const skip = () => { const s = X.s(), n = go(); if (n === 7) s.did.app = true; if (n === 8) s.did.seat = true; if (s.did.ph === 0 || s.did.ph === 1) s.did.ph = true; s.did.ivg = true; delete s.did.coach; X.save(); }; // a later life has seen it all
  return { start(asked) { if (go() && X.old && !asked) return skip(); if (timer || !go()) return; timer = setInterval(() => (go() ? draw() : (box.remove(), stop())), 200); addEventListener('scroll', draw, true); addEventListener('resize', draw); }, get on() { return !!go(); }, passed };
};
