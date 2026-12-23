/* Where players stop: how far each browser got, its money, and the last things it did. The owner reads it in the Back office.
   Same random number and the same off switch as js/stats.js. Never a name, email or account. Nothing is kept until account/visits.sql ran. */
(function () {
  const server = window.FEEDBACK_TEST || (/\.github\.io$/.test(location.hostname) && ONLINE.url ? ONLINE : null);
  if (!server || window.top !== window) return;
  const STATS = 'system-game-stats', OWN = 'system-game-visits', BOSS = 'system-game-owner', DAY = 86400;
  const get = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* not counted */ } };
  const off = () => { try { return localStorage.getItem('system-game-nostats') === '1' || localStorage.getItem(BOSS) === '1' || navigator.globalPrivacyControl === true || navigator.doNotTrack === '1'; } catch (e) { return true; } };
  const slot = () => { const n = +get('system-game-slot'); return n > 1 && n <= 5 ? n : 1; }, saveKey = n => 'system-game-v1' + (n > 1 ? '-' + n : '');
  let last = Date.now(), sent = '', dead = false;
  const life = () => { const all = get(OWN) || {}, k = slot(); return [all, all[k] = all[k] || { secs: 0, acts: [] }]; };
  const QUIET = /^(close|creator|span|nudge|pick-|skin|chart-sw|chat|acct|boss|wipe|save-me|plan-amount|leave-pc|web-home)/;

  // The owner is never counted. Signed in: ask once if this is the owner. If so, take out what this browser left as a guest and stop counting here.
  let known = false, asking = false;
  async function ask() {
    if (asking) return; asking = true;
    try { const c = OnlineCloud(server, localStorage, ''); if (await c.admin('me') === true) { await c.admin('visits', { p_device: (get(STATS) || {}).id }); put(BOSS, 1); } known = true; } catch (e) { /* asked again next time */ }
    asking = false; if (known) send();
  }
  function send() {
    const id = (get(STATS) || {}).id; if (dead || off() || !id) return;
    if (!known && localStorage.getItem('system-game-session')) { if (document.visibilityState === 'visible') ask(); return; }
    let s; try { s = Engine.parse(localStorage.getItem(saveKey(slot()))); } catch (e) { return; } if (!s || !s.day) return;
    const me = life()[1], pop = document.getElementById('pop'), title = pop && pop.open && pop.querySelector('h2'), w = [...s.track.w.slice(-4), Engine.made(s)].map(n => Math.round(n / 100));
    const p = { day: s.day, phase: s.phase, cash: Math.round(s.cash / 100), worth: Math.round(Engine.worth(s) / 100), debt: Math.round(s.debt / 100), days: w, strikes: s.strikes, job: s.job ? s.desk.rank + 1 : 0, home: s.home || '', secs: me.secs, acts: me.acts.slice(-8), at: document.body.className.split(' ')[0].slice(0, 12), pop: title ? title.textContent.slice(0, 60) : '',
      lang: (window.SG_LANG || 'yue'), phone: matchMedia('(pointer: coarse)').matches, signed: !!localStorage.getItem('system-game-session') }; // signed: yes or no, so guests can be looked at apart
    const body = JSON.stringify({ p_device: id, p_life: slot(), p }); if (body === sent) return; sent = body;
    fetch(server.url + '/rest/v1/rpc/log_stop', { method: 'POST', body, keepalive: true, headers: { apikey: server.key, 'Content-Type': 'application/json' } }).then(r => { if (r.status === 404) dead = true; else if (!r.ok) sent = ''; }, () => { sent = ''; });
  }
  document.addEventListener('click', e => {
    last = Date.now(); if (off()) return;
    const b = e.target.closest('[data-act]'); if (!b || b.disabled || QUIET.test(b.dataset.act)) return;
    const d = b.dataset, [all, me] = life(), more = /^(buy|sell|short|trade|open-trade|visit|to-site|use-thing|upgrade|guess|buy-home|ride-buy)$/.test(d.act) ? d.t || d.to || d.k || d.d || d.id || '' : '', a = (d.act + (more ? ':' + more : '')).slice(0, 30), prev = me.acts[me.acts.length - 1];
    if (prev && prev[0] === a) prev[1]++; else me.acts.push([a, 1]); me.acts = me.acts.slice(-8); put(OWN, all);
  }, true);
  let ticks = 0; setInterval(() => { if (document.visibilityState !== 'visible' || Date.now() - last > 60000 || off()) return; const [all, me] = life(); me.secs += 15; put(OWN, all); if (++ticks % 3 === 0) send(); }, 15000);
  setTimeout(send, 9000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') send(); });

  /* ---------- the owner's page ---------- */
  const at = { en: 0, yue: 1, tw: 2, cn: 3 }[window.SG_LANG] || 0, T = (...w) => w[at], el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter(k => k)); return n; };
  const num = n => Number.isFinite(+n) ? +n : 0, usd = n => (num(n) < 0 ? '-$' : '$') + Math.abs(num(n)).toLocaleString('en-US'), mins = n => num(n) < 60 ? T('under 1 min', '少過 1 分鐘', '不到 1 分鐘', '不到 1 分钟') : T(`${Math.round(n / 60)} min`, `${Math.round(n / 60)} 分鐘`, `${Math.round(n / 60)} 分鐘`, `${Math.round(n / 60)} 分钟`);
  const ago = n => n < 120 ? T('now', '啱啱', '剛剛', '刚刚') : n < 5400 ? T(`${Math.round(n / 60)} min ago`, `${Math.round(n / 60)} 分鐘前`, `${Math.round(n / 60)} 分鐘前`, `${Math.round(n / 60)} 分钟前`) : n < 2 * DAY ? T(`${Math.round(n / 3600)} h ago`, `${Math.round(n / 3600)} 個鐘前`, `${Math.round(n / 3600)} 小時前`, `${Math.round(n / 3600)} 小时前`) : T(`${Math.round(n / DAY)} days ago`, `${Math.round(n / DAY)} 日前`, `${Math.round(n / DAY)} 天前`, `${Math.round(n / DAY)} 天前`);
  const DID = { next: ['Next day', '下一日', '下一天', '下一天'], buy: ['Bought', '買入', '買入', '买入'], sell: ['Sold', '賣出', '賣出', '卖出'], short: ['Bet on a fall', '沽空', '放空', '做空'], trade: ['Traded', '買賣', '買賣', '买卖'], 'open-trade': ['Looked at a stock', '睇股票', '看股票', '看股票'], 'open-debt': ['Opened the debt', '開還債', '開還債', '开还债'], repay: ['Paid debt', '還債', '還債', '还债'], 'open-skills': ['Opened abilities', '開能力', '開能力', '开能力'], upgrade: ['Trained', '升能力', '升能力', '升能力'], choose: ['Answered an event', '揀事件', '選事件', '选事件'], guess: ['Guessed THR', '估 THR', '猜 THR', '猜 THR'], eat: ['Ate', '食嘢', '吃東西', '吃东西'], order: ['Ordered food', '叫外賣', '叫外賣', '叫外卖'], work: ['Worked', '返工', '上班', '上班'], visit: ['Went to', '去', '去', '去'], 'use-thing': ['Used', '用', '用', '用'], 'web-out': ['Left the computer', '離開電腦', '離開電腦', '离开电脑'], 'open-settings': ['Opened settings', '開設定', '開設定', '开设置'], 'open-phone': ['Opened the phone', '開電話', '開電話', '开手机'], 'open-index': ['Looked at the market', '睇大市', '看大盤', '看大盘'], 'idx-open': ['Traded the market', '買大市', '買大盤', '买大盘'], 'start-trial': ['Started the bank test', '考銀行試', '考銀行試', '考银行试'], 'desk-start': ['Started a bank shift', '銀行開工', '銀行上班', '银行上班'], 'desk-next': ['Bank shift, next hour', '銀行開工中', '銀行上班中', '银行上班中'], 'buy-home': ['Bought a home', '買樓', '買房', '买房'], 'sign-power': ['Signed for power', '簽電力合約', '簽電力合約', '签电力合约'], 'set-lang': ['Changed language', '轉語言', '換語言', '换语言'], lang: ['Opened languages', '開語言', '開語言', '开语言'], 'new-run': ['Started again', '重新開局', '重新開始', '重新开始'], 'next-chapter': ['Next chapter', '下一章', '下一章', '下一章'], spray: ['Spray', '用噴霧', '用噴霧', '用喷雾'] };
  const did = x => { const [k, d] = String(x && x[0]).split(':'), n = num(x && x[1]); return (DID[k] ? DID[k][at] : k) + (d ? ' ' + d : '') + (n > 1 ? ' ×' + n : ''); };
  /* What stands out at the end. A sign, not proof: nobody was asked why they left. */
  function signs(p) {
    const w = Array.isArray(p.days) ? p.days.map(num) : [], out = []; let from = 0, to = 0; w.forEach((v, i) => w.slice(0, i).forEach(b => { if (b - v > from - to) { from = b; to = v; } })); const drop = from > 0 ? (from - to) / from : 0;
    if (p.phase === 'lost') out.push(['lost', T('Lost the game over rent', '冇交租，輸咗', '沒付房租，輸了', '没付房租，输了')]);
    if (num(p.day) === 1 && num(p.secs) < 90) out.push(['start', T('Left before really starting', '未真正開始就走', '還沒真正開始就走', '还没真正开始就走')]);
    if (drop >= .2 && from - to >= 50) out.push(['loss', T('Big loss just before', '啱啱蝕咗大錢', '剛剛虧了大錢', '刚刚亏了大钱'), usd(to - from) + ' (-' + Math.round(drop * 100) + '%)']);
    if (p.phase === 'play' && num(p.strikes) > 0) out.push(['rent', T('Had missed rent', '試過冇交租', '有一次沒付房租', '有一次没付房租')]);
    if (p.phase === 'play' && num(p.cash) < 50 && num(p.day) > 1) out.push(['broke', T('Almost no cash', '就快冇現金', '快沒現金', '快没现金')]);
    if (p.phase === 'won') out.push(['won', T('Stopped after clearing the debt', '還清債就停咗', '還清債就停了', '还清债就停了')]);
    if (p.pop) out.push(['pop', T('A window was open', '停喺一個視窗', '停在一個視窗', '停在一个窗口'), '"' + p.pop + '"']);
    return out.length ? out : [['none', T('Nothing special', '冇特別跡象', '沒有特別跡象', '没有特别迹象')]];
  }
  const css = `.bossx .vnow { margin-top: 0; font-size: 18px; } #sheet .bossx .vlive { border-left: 4px solid var(--up); padding-left: 12px; margin-bottom: 8px; border-top: 0; padding-top: 2px; padding-bottom: 2px; } .vseg { margin: 0 0 18px; } #sheet .vseg button { min-height: 44px; font-size: 15px; } @media (max-width: 480px) { #sheet .bossnav button { font-size: 14px; padding-left: 0; padding-right: 0; min-width: 0; letter-spacing: 0; } } .bossx .vbar { display: grid; grid-template-columns: 92px 1fr 34px; gap: 8px; align-items: center; margin: 6px 0; font-size: 14px; } .bossx .vbar.long { grid-template-columns: minmax(130px, 45%) 1fr 34px; } .bossx .vbar i { display: block; height: 16px; background: var(--line); } .bossx .vbar u { display: block; height: 100%; background: var(--up); } .bossx .vbar b { text-align: right; } .bossx h3 { font-size: 16px; margin: 18px 0 6px; } .bossx .vtag { display: inline-block; background: #ffd93b; color: #15161c; font-size: 13px; font-weight: 600; padding: 3px 8px; margin: 4px 6px 0 0; }`;
  // Who did something in the last five minutes: the day, the money and the last action. The page sends it every 45 seconds of play.
  function online(rows) {
    const now = rows.filter(r => num(r.ago) <= 300);
    return [el('h3', { className: 'vnow', textContent: T(`Playing now: ${now.length}`, `而家喺度玩：${now.length} 人`, `現在在玩：${now.length} 人`, `现在在玩：${now.length} 人`) }), el('p', { className: 'fbnote', textContent: now.length ? T('The last 5 minutes. Tap "Look again" for the newest.', '最近 5 分鐘。撳「更新」睇最新。', '最近 5 分鐘。點「更新」看最新。', '最近 5 分钟。点“更新”看最新。') : T('Nobody in the last 5 minutes. Tap "Look again" for the newest.', '最近 5 分鐘冇人。撳「更新」睇最新。', '最近 5 分鐘沒人。點「更新」看最新。', '最近 5 分钟没人。点“更新”看最新。') }),
      ...now.map(r => { const p = r.p, a = Array.isArray(p.acts) ? p.acts.slice(-3).reverse() : []; return el('article', { className: 'vlive' }, el('b', { textContent: T(`Day ${num(p.day)}`, `第 ${num(p.day)} 日`, `第 ${num(p.day)} 天`, `第 ${num(p.day)} 天`) + ' · ' + (a.length ? did(a[0]) : T('nothing yet', '未做嘢', '還沒動作', '还没动作')) }), el('p', { textContent: T('Cash ', '現金 ', '現金 ', '现金 ') + usd(p.cash) + T(', debt ', '，欠債 ', '，欠債 ', '，欠债 ') + usd(p.debt) + (a.length > 1 ? T('. Before that: ', '。之前：', '。之前：', '。之前：') + a.slice(1).map(did).join(T(', ', '、', '、', '、')) : '') }), el('small', { textContent: [ago(num(r.ago)), T('played ', '玩咗 ', '玩了 ', '玩了 ') + mins(p.secs), p.phone ? T('phone', '電話', '手機', '手机') : T('computer', '電腦', '電腦', '电脑')].join(' · ') })); })];
  }
  // Guests and signed-in players apart. Lines from before this was written down are a third group, until those browsers come back.
  let pick = '';
  function view(all) {
    const ok = all.filter(r => r.p && typeof r.p === 'object'), G = [['guest', T('Guests', '遊客', '訪客', '访客'), ok.filter(r => r.p.signed === false)], ['in', T('Signed in', '有登入', '有登入', '已登录'), ok.filter(r => r.p.signed === true)], ['old', T('Not known', '未分到', '未分類', '未分类'), ok.filter(r => typeof r.p.signed !== 'boolean')]].filter(g => g[0] !== 'old' || g[2].length);
    const now = G.find(g => g[0] === pick) || G[0], box = el('div', { className: 'vwho' }), fill = g => box.replaceChildren(...(g[0] === 'old' ? [el('p', { className: 'fbnote', textContent: T('Early records, from before the game wrote down who is signed in. They move to the right group when the person plays again.', '早期紀錄，嗰陣未有記有冇登入。佢哋再玩就會自動分返去啱嗰邊。', '早期紀錄，當時還沒記有沒有登入。他們再玩就會自動分到正確的一邊。', '早期记录，当时还没记有没有登录。他们再玩就会自动分到正确的一边。') })] : []), ...draw(g[2]));
    const nav = el('div', { className: 'seg vseg' }, ...G.map(g => { const b = el('button', { type: 'button', textContent: `${g[1]} ${g[2].length}` }); b.setAttribute('aria-pressed', g === now); b.onclick = () => { pick = g[0]; nav.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); fill(g); }; return b; }));
    nav.setAttribute('role', 'group'); nav.setAttribute('aria-label', T('Who to look at', '睇邊種人', '看哪種人', '看哪种人')); fill(now); return [nav, box];
  }
  function draw(all) {
    const rows = all.filter(r => r.p && typeof r.p === 'object'), gone = rows.filter(r => r.ago > 3600), n = rows.length;
    if (!n) return [el('p', { textContent: T('Nobody yet. It counts from now on, not the people who played before.', '暫時冇人。由而家開始計，之前玩過嘅人計唔返。', '暫時沒人。從現在開始算，之前玩過的不算。', '暂时没人。从现在开始算，之前玩过的不算。') })];
    const bar = (name, k, of, long) => el('div', { className: 'vbar' + (long ? ' long' : '') }, el('span', { textContent: name }), el('i', {}, (() => { const u = el('u'); u.style.width = (of ? Math.round(100 * k / of) : 0) + '%'; return u; })()), el('b', { textContent: k }));
    const G = [[1, 1], [2, 3], [4, 7], [8, 14], [15, 30], [31, 60], [61, 1e9]], where = G.map(([a, b]) => [b > 1e8 ? T(`Day ${a}+`, `第 ${a} 日後`, `第 ${a} 天後`, `第 ${a} 天后`) : a === b ? T(`Day ${a}`, `第 ${a} 日`, `第 ${a} 天`, `第 ${a} 天`) : T(`Day ${a}-${b}`, `第 ${a}-${b} 日`, `第 ${a}-${b} 天`, `第 ${a}-${b} 天`), gone.filter(r => num(r.p.day) >= a && num(r.p.day) <= b).length]);
    const why = {}; gone.forEach(r => signs(r.p).forEach(([k, name]) => { why[k] = why[k] || [name, 0]; why[k][1]++; })); const ends = {}; gone.forEach(r => { const a = Array.isArray(r.p.acts) && r.p.acts[r.p.acts.length - 1]; if (a) { const k = did([a[0], 1]); ends[k] = (ends[k] || 0) + 1; } });
    const secs = rows.map(r => num(r.p.secs)).sort((a, b) => a - b), box = (title, list, long) => list.length ? [el('h3', { textContent: title }), ...list.map(([a, b]) => bar(a, b, gone.length, long))] : [];
    return [...online(rows), el('h3', { textContent: T('Everybody so far', '到而家為止所有人', '到目前為止所有人', '到目前为止所有人') }), el('p', {}, el('b', { textContent: T(`${n} players`, `${n} 個玩家`, `${n} 個玩家`, `${n} 个玩家`) }), T(`, ${gone.length} have been away for over an hour. Half of them played longer than ${mins(secs[secs.length >> 1])}.`, `，${gone.length} 個走咗超過一個鐘。一半人玩咗超過 ${mins(secs[secs.length >> 1])}。`, `，${gone.length} 個離開超過一小時。一半的人玩了超過 ${mins(secs[secs.length >> 1])}。`, `，${gone.length} 个离开超过一小时。一半的人玩了超过 ${mins(secs[secs.length >> 1])}。`)),
      ...box(T('The day they stopped', '停喺第幾日', '停在第幾天', '停在第几天'), gone.length ? where : []), ...box(T('Signs just before', '走之前有咩跡象', '離開前的跡象', '离开前的迹象'), Object.values(why).sort((a, b) => b[1] - a[1]), true), ...box(T('The last thing they did', '最尾做嘅嘢', '最後做的事', '最后做的事'), Object.entries(ends).sort((a, b) => b[1] - a[1]).slice(0, 6), true),
      el('p', { className: 'fbnote', textContent: T('Signs, not proof. Nobody was asked why they left, and some may come back.', '只係跡象，唔係證據。冇問過佢哋點解走，有啲人可能會返嚟。', '只是跡象，不是證據。沒問過他們為什麼離開，有些人可能會回來。', '只是迹象，不是证据。没问过他们为什么离开，有些人可能会回来。') }),
      el('h3', { textContent: T('One by one, newest first', '逐個睇，最新先', '逐一查看，最新在前', '逐一查看，最新在前') }), ...rows.slice(0, 100).map(one)];
  }
  const one = r => { const p = r.p, w = Array.isArray(p.days) ? p.days : [], d = w.length > 1 ? num(w[w.length - 1]) - num(w[w.length - 2]) : 0;
        return el('article', {}, el('b', { textContent: T(`Day ${num(p.day)}`, `第 ${num(p.day)} 日`, `第 ${num(p.day)} 天`, `第 ${num(p.day)} 天`) + ' · ' + mins(p.secs) }), el('p', { textContent: T('Worth ', '身家 ', '身家 ', '身家 ') + usd(p.worth) + T(', cash ', '，現金 ', '，現金 ', '，现金 ') + usd(p.cash) + T(', debt ', '，欠債 ', '，欠債 ', '，欠债 ') + usd(p.debt) + (w.length > 1 ? T('. Last day ', '。最後一日 ', '。最後一天 ', '。最后一天 ') + (d > 0 ? '+' : '') + usd(d) : '') }),
          Array.isArray(p.acts) && p.acts.length ? el('p', { textContent: T('Last: ', '最尾：', '最後：', '最后：') + p.acts.slice(-5).map(did).join(' → ') }) : null, el('div', {}, ...signs(p).map(([, name, more]) => el('span', { className: 'vtag', textContent: name + (more ? ' ' + more : '') }))), el('small', { textContent: [ago(num(r.ago)), p.phone ? T('phone', '電話', '手機', '手机') : T('computer', '電腦', '電腦', '电脑'), p.lang, num(r.life) > 1 ? T('life ', '人生 ', '人生 ', '人生 ') + r.life : ''].filter(Boolean).join(' · ') })); };
  const wait = T('One moment', '等陣', '稍等', '稍等'), down = T('Not ready. Run visits.sql in Supabase first, or try again later.', '未開到。去 Supabase 行咗 visits.sql 先，或者遲啲再試。', '還沒準備好。先在 Supabase 執行 visits.sql，或稍後再試。', '还没准备好。先在 Supabase 执行 visits.sql，或稍后再试。');
  async function show(list) {
    list.replaceChildren(el('p', { textContent: wait }));
    try { const all = await OnlineCloud(server, localStorage, '').admin('visits', { p_device: (get(STATS) || {}).id || '00000000-0000-4000-8000-000000000000' }); put(BOSS, 1); list.replaceChildren(...view(all)); } // this browser is the owner's: not counted from now on
    catch (e) { list.replaceChildren(el('p', { textContent: down })); }
  }
  const sheet = document.getElementById('sheet'); if (!sheet) return;
  document.head.append(el('style', { textContent: css }));
  new MutationObserver(() => { const n = sheet.querySelector('[data-visits]:empty'); if (n) show(n); }).observe(sheet, { childList: true, subtree: true });
})();
