/* The first day, shown with an arrow: job, first share, sleep, then the daily missions. It only points. Every other button still works. */
const Coach = X => {
  const LANG = window.SG_LANG || 'yue', L = (en, yue, tw, cn) => (X.en() ? en : LANG === 'tw' ? tw : LANG === 'cn' ? cn : yue);
  const sheet = document.getElementById('sheet'), pop = document.getElementById('pop'), $$ = q => { for (const k of q.split(' | ')) for (const e of document.querySelectorAll(k)) { const b = e.getBoundingClientRect(); if (b.width && b.height && !e.disabled && b.left > -8 && b.right < innerWidth + 8) return e; } return null; }; // the first one that is really on the screen from side to side: the map is wider than a phone
  const box = document.createElement('div'); box.id = 'coach'; box.setAttribute('role', 'status');
  let shown = '', timer = 0;
  const go = () => X.s() && X.s().did.coach;
  // What to tap now: [selector, words, small words, which of the four parts]
  function step() {
    const s = X.s(), E = X.E; let n = go(); if (!n || !E.playing(s) || pop.open || document.body.classList.contains('filming') || X.busy()) return null;
    const own = Object.keys(s.pos).length > 0;
    if (n === 1 && (s.today.worked || s.day > 1)) n = 2; if (n === 2 && (own || s.day > 1)) n = 3; if (n === 3 && s.day > 1) n = 4;
    if (n !== s.did.coach) { s.did.coach = n; X.save(); }
    const rate = t => { const a = E.analyst(s, t); return a ? a.v : 0; }, best = E.COMPANIES.reduce((m, t) => rate(t) > rate(m) ? t : m); // never point at one the analysts want sold
    const v = X.view(), open = sheet.open, shut = ['#sheet .x', L('Close this', '撳「關閉」', '按「關閉」', '按“关闭”'), ''];
    const home = v === 'shop' ? ['#shop .chip[data-to="door"] | #shop [data-to="door"]', L('Leave', '撳度門走', '按門離開', '按门离开'), ''] : v === 'map' ? ['#town .chip[data-to="' + X.home() + '"] | #town [data-to="' + X.home() + '"]', L('Go home', '返屋企', '回家', '回家'), L('Shares are bought at home', '返屋企先買到股票', '回家才能買股票', '回家才能买股票')] : null;
    if (n === 1) return [...(open ? (v === 'shop' ? ['#sheet [data-act="work"]', L('Work a shift', '撳「開工」', '按「開工」', '按“开工”'), L('Your first pay', '賺第一份人工', '賺第一份薪水', '赚第一份工资')] : shut)
      : v === 'pc' ? ['#web .wout', L('Leave the computer', '離開電腦', '離開電腦', '离开电脑'), ''] : v === 'home' ? ['[data-act="use-door"]', L('Tap the door', '撳「出街」', '按「出門」', '按“出门”'), L('Find a job at the cafe', '去茶餐廳搵份工', '去茶餐廳找份工作', '去茶餐厅找份工作')]
      : v === 'map' ? ['#town .chip[data-to="cafe"] | #town [data-to="cafe"]', L('Tap the cafe', '撳茶餐廳', '按茶餐廳', '按茶餐厅'), 'BRD'] : ['#shop .chip[data-to="b"] | #shop [data-to="b"]', L('Tap "Work"', '撳「開工」', '按「開工」', '按“开工”'), L('The boss needs help', '老細等緊人', '老闆正缺人', '老板正缺人')]), 1];
    const bar = document.querySelector('#sheet .amount .range'), still = bar && !bar.disabled && +bar.value <= 1 && +((bar.closest('.amount') || {}).dataset || {}).max > 1; // not moved yet: first the bar, then the button. The words never lie on top of it
    if (n === 2) return [...(open && v === 'pc' && still ? ['#sheet .amount .bar, #sheet .amount .range', L('Drag this bar', '拉呢條線', '拉這條線', '拉这条线'), L('Choose how many shares', '揀買幾多股', '選要買幾股', '选要买几股')] : open && v === 'pc' && $$('#sheet [data-act="buy"]') ? ['#sheet .amount [data-act="buy"] | #sheet [data-act="buy"]', L('Now tap Buy', '撳「買」', '按「買」', '按“买”'), L('Your first shares', '你第一批股票', '你的第一批股票', '你的第一批股票')] : open ? shut
      : home || (v === 'home' ? ['[data-act="use-pc"]', L('Tap the computer', '撳「電腦」', '按「電腦」', '按“电脑”'), L('Buy your first share', '買你第一股', '買你的第一股', '买你的第一股')] : [`#market [data-act="open-trade"][data-t="${best}"]`, L('Tap ' + best, '撳 ' + best, '按 ' + best, '按 ' + best), rate(best) > 0 ? L('The analysts like it today', '分析師今日睇好佢', '分析師今天看好它', '分析师今天看好它') : L('A good one to start with', '啱新手試', '適合新手', '适合新手')])), 2];
    if (n === 3) return [...(open ? shut : home || (v === 'pc' ? ['#web .wout', L('Leave the computer', '離開電腦', '離開電腦', '离开电脑'), ''] : ['[data-act="use-bed"]', L('Tap the bed', '撳「瞓覺」', '按「睡覺」', '按“睡觉”'), L('On to the next day', '去下一日', '到下一天', '到下一天')])), 3];
    return open || v !== 'home' ? null : ['#daily', L('3 missions every day', '每日有 3 個任務', '每天有 3 個任務', '每天有 3 个任务'), L('Do them, get paid', '做完就有獎金', '完成就有獎金', '完成就有奖金'), 4];
  }
  function draw() {
    const x = step(), el = x && $$(x[0]);
    if (!el) { if (box.isConnected) box.remove(); shown = ''; return; }
    const at = sheet.open ? sheet : document.body, key = x[0] + at.id, bar = document.getElementById('bar'), low = innerHeight - (sheet.open || !bar ? 0 : bar.offsetHeight);
    let r = el.getBoundingClientRect(); if (shown !== key && (r.top < 90 || r.bottom > low - 20)) { el.scrollIntoView({ block: 'center' }); r = el.getBoundingClientRect(); }
    if (box.parentNode !== at) at.append(box);
    const pad = x[3] === 4 ? 4 : 8, l = Math.max(4, r.left - pad), t = r.top - pad, w = Math.min(innerWidth - 4, r.right + pad) - l, h = r.height + 2 * pad, mid = l + w / 2, up = t > 170, tw = Math.min(260, innerWidth - 24);
    const html = `<div class="cring"></div><div class="ctip ${up ? 'above' : 'below'}"><b>${x[1]}</b>${x[2] ? `<small>${x[2]}</small>` : ''}${x[3] === 4 ? `<button type="button" data-coach="done">${L('Got it', '明白', '明白', '明白')}</button>` : ''}<svg viewBox="0 0 40 54" aria-hidden="true"><path d="M20 3v42M6 31l14 15 14-15" fill="none" stroke="currentColor" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/></svg></div><div class="cfoot"><span aria-hidden="true">${[1, 2, 3, 4].map(i => `<i class="${i <= x[3] ? 'on' : ''}"></i>`).join('')}</span><button type="button" data-coach="skip">${L('Skip', '跳過教學', '跳過教學', '跳过教学')}</button></div>`;
    if (shown !== key) { box.innerHTML = html; shown = key; }
    const st = box.style; st.setProperty('--l', l + 'px'); st.setProperty('--t', t + 'px'); st.setProperty('--w', w + 'px'); st.setProperty('--h', h + 'px'); st.setProperty('--tw', tw + 'px'); st.setProperty('--tl', Math.max(12, Math.min(innerWidth - tw - 12, mid - tw / 2)) + 'px'); st.setProperty('--ax', (mid - Math.max(12, Math.min(innerWidth - tw - 12, mid - tw / 2))) + 'px');
    box.classList.toggle('low', t + h > innerHeight - 150);
  }
  const end = () => { const s = X.s(); delete s.did.coach; s.did.taught = true; X.save(); box.remove(); shown = ''; stop(); };
  box.addEventListener('click', e => { if (e.target.closest('[data-coach]')) { e.stopPropagation(); end(); } });
  function stop() { clearInterval(timer); timer = 0; removeEventListener('scroll', draw, true); removeEventListener('resize', draw); }
  return { start() { if (timer || !go()) return; timer = setInterval(() => (go() ? draw() : (box.remove(), stop())), 200); addEventListener('scroll', draw, true); addEventListener('resize', draw); }, get on() { return !!go(); } };
};
