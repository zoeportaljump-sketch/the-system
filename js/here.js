/* Who of your friends is here, and the light you show them: on, away, do not disturb, hidden. The server tells friends the moment it changes, see account/online.sql.
   Closed or put away: the light goes off at once. A phone that loses its signal goes off after about a minute. */
const Here = X => { // X: what the game lends, see ui.js
  const LANG = window.SG_LANG || 'yue', L = (en, yue, tw, cn) => ({ en, yue, tw, cn })[LANG], TAB = crypto.randomUUID(), PHONE = matchMedia('(hover: none) and (pointer: coarse)').matches, REST = 3e5;
  let mood = '', of = {}, menu = '', off = false, busy = false, again = false, touched = Date.now(), away = false, want = null, turn = 0, told = false;
  const NAME = { on: L('Online', '上線', '線上', '在线'), idle: L('Away', '離開', '離開', '离开'), busy: L('Do not disturb', '請勿打擾', '請勿打擾', '请勿打扰'), hide: L('Invisible', '隱身', '隱形', '隐身'), off: L('Offline', '離線', '離線', '离线') };
  const SAY = { on: '', idle: '', busy: L('No sound when a fund opens', '基金開市唔會響', '基金開盤不會響', '基金开盘不会响'), hide: L('Everybody sees you as offline', '其他人見到你離線', '其他人看到你離線', '其他人看到你离线') };
  const UA = navigator.userAgent, SMALL = Math.min(screen.width, screen.height) < 600, DEV = /iPhone|iPod/.test(UA) || /Macintosh/.test(UA) && navigator.maxTouchPoints > 1 && SMALL ? 'iPhone' : /iPad/.test(UA) || /Macintosh/.test(UA) && navigator.maxTouchPoints > 1 ? 'iPad' : /Android/.test(UA) ? /Mobile/.test(UA) ? 'Android' : 'Android tablet' : /Windows/.test(UA) ? 'Windows' : /Macintosh/.test(UA) ? 'Mac' : /CrOS/.test(UA) ? 'Chromebook' : /Linux/.test(UA) ? 'Linux' : 'Other';
  window.SG_DEV = DEV;
  const dot = st => `<span class="hdot h-${st === 'hide' ? 'off' : st}" role="img" aria-label="${NAME[st]}" title="${NAME[st]}"></span>`;
  const ready = () => !off && X.ready();
  async function tell(on = true) { // one call at a time, the newest one wins
    if (!ready()) return; if (busy) { again = true; return; } busy = true; const n = ++turn, m = want; want = null;
    try { const r = await X.call({ p_tab: TAB, p_on: on, p_away: away, p_mood: m, p_dev: DEV, p_lang: LANG }); told = true; if (n === turn && r) { mood = want || r.mood || ''; of = Object.fromEntries(r.friends.map(f => [f.code, f.st])); X.draw(); } } catch (e) { if (e.status === 404) off = true; else if (m && !want) want = m; }
    busy = false; if (again) { again = false; tell(); }
  }
  const awake = () => { touched = Date.now(); if (away && document.visibilityState === 'visible') { away = false; tell(); } };
  for (const k of ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart']) document.addEventListener(k, awake, { passive: true, capture: true });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { touched = Date.now(); away = false; tell(); } else if (PHONE) gone(); else { away = true; tell(); } });
  const gone = () => { if (ready() && told) { turn++; X.last({ p_tab: TAB, p_on: false, p_away: false, p_mood: null }); } }; // the page is going away: a request that outlives it
  addEventListener('pagehide', gone); addEventListener('pageshow', e => { if (e.persisted) tell(); });
  setInterval(() => { if (document.visibilityState === 'hidden' && PHONE) return; if (!away && Date.now() - touched > REST) away = true; tell(); }, 25000);
  setInterval(() => { if (!told && document.visibilityState === 'visible') tell(); }, 2000); // the first time, as soon as the sign-in is there
  document.addEventListener('click', e => { if (menu && !(e.target.closest && e.target.closest('.hchip'))) { menu = ''; for (const m of document.querySelectorAll('.hmenu')) m.remove(); for (const b of document.querySelectorAll('.hchip > button')) b.setAttribute('aria-expanded', 'false'); } });

  // The button with your own light. where: the page it stands on
  const chip = where => !mood || !ready() || !X.friends() ? '' : `<div class="hchip"><button type="button" data-act="here-menu" data-k="${where}" aria-haspopup="true" aria-expanded="${menu === where}" aria-label="${L('Your status: ', '你嘅狀態：', '你的狀態：', '你的状态：')}${NAME[mood]}">${dot(mood)}<b>${NAME[mood]}</b><i aria-hidden="true">▾</i></button>${menu === where ? `<div class="hmenu" role="menu">${['on', 'idle', 'busy', 'hide'].map(k => `<button type="button" role="menuitemradio" aria-checked="${k === mood}" data-act="here-set" data-k="${k}">${dot(k)}<span><b>${NAME[k]}</b>${SAY[k] ? `<small>${SAY[k]}</small>` : ''}</span></button>`).join('')}</div>` : ''}</div>`;
  const st = code => of[code] || 'off', light = code => mood ? dot(st(code)) : '', count = l => l.filter(f => st(f.code) !== 'off').length;
  return { dot, word: k => NAME[k], chip, light, st, name: code => mood ? NAME[st(code)] : '', on: () => !!mood, quiet: () => mood === 'busy', count, sum: l => { const n = count(l); return !mood || !l.length ? '' : `<p class="hsum num">${n ? dot('on') : dot('off')}${n ? L(`${n} online`, `${n} 個朋友上線`, `${n} 位朋友在線`, `${n} 位朋友在线`) : L('No friends online', '未有朋友上線', '沒有朋友在線', '没有朋友在线')}</p>`; },
    sort: l => !mood ? l : [...l].map((f, i) => [f, (+f.unread ? 2 : 0) + (st(f.code) !== 'off' ? 1 : 0), i]).sort((a, b) => b[1] - a[1] || a[2] - b[2]).map(x => x[0]),
    hear: (ev, d) => { if (ev === 'here' && d.code) { of[d.code] = String(d.st); X.draw(); } else if (ev === 'mood' && NAME[d.mood] && !want && !busy) { mood = d.mood; X.draw(); } }, fresh: () => tell(),
    acts: { 'here-menu': d => { menu = menu === d.k ? '' : d.k; X.draw(true); }, 'here-set': d => { mood = want = d.k; menu = ''; away = false; X.draw(true); tell().then(() => X.told && X.told()); } } };
};
