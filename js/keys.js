/* Keyboard shortcuts. One letter, one meaning: a key presses the button you can see on the screen, so every rule of that button still holds.
   Letters are for the things you do all the time, numbers are the choices in front of you from left to right. Kept on this computer only. */
const Keys = (() => {
  const at = { en: 0, yue: 1, tw: 2, cn: 3 }[window.SG_LANG] || 0, T = (...w) => w[at], KEEP = 'system-game-keys';
  // Zones: M home, streets and shops. C the computer. S a stock's page. D a shift at the trading desk. Two actions may share a key only when they share no zone
  const LIST = [
    ['every', T('Everywhere', '周圍都用得', '到處都能用', '到处都能用'), '#ffd93b', [
      ['ok', 'Enter', 'SDE', T('Confirm: next session, send the order', '確認：去下一節、落單', '確認：到下一節、下單', '确认：到下一节、下单'), ''],
      ['less', '-', 'SD', T('Less', '少啲', '減少', '减少'), ''],
      ['more', '+', 'SD', T('More', '多啲', '增加', '增加'), ''],
      ['next', 'N', 'MCSD', T('Next day, next step', '下一日、下一步', '下一天、下一步', '下一天、下一步'), '#next, [data-act="desk-next"], [data-act="desk-start"], [data-act="next-sure"], [data-act="evening-sure"]'],
      ['phone', 'P', 'MCS', T('Phone', '電話', '手機', '手机'), '#phone'],
      ['skills', 'K', 'MCS', T('Abilities', '能力', '能力', '能力'), '#skills'],
      ['money', 'I', 'MCS', T('Invest or pay debt', '投資、還債', '投資、還債', '投资、还债'), '#debt[data-act="open-debt"], [data-act="open-invest"]'],
      ['gate', 'G', 'MCS', T('Portal', '傳送門', '傳送門', '传送门'), '#gate'],
      ['routine', 'R', 'MCS', T('Daily routine', '每日日常', '每日日常', '每日日常'), '.routine[data-act]'],
      ['eat', 'E', 'MCS', T('How full you are', '飽肚同狀態', '飽足與狀態', '饱足与状态'), '.food[data-act]'],
      ['quiet', 'Q', 'MCSD', T('Sound on or off', '開聲、熄聲', '開聲音、關聲音', '开声音、关声音'), '#snd, .snd[data-act]']]],
    ['place', T('Home and town', '屋企同街', '家裡和街上', '家里和街上'), '#5fc4ff', [
      ['bed', 'B', 'M', T('Bed', '瞓覺', '睡覺', '睡觉'), '#room .spot.bed[data-act="use-bed"]'],
      ['pc', 'C', 'M', T('Computer', '電腦', '電腦', '电脑'), '#room .spot.pc[data-act="use-pc"]'],
      ['out', 'O', 'MC', T('Go out, leave', '出街、離開', '出門、離開', '出门、离开'), '#room .spot.door, #shop .spot.door, #shop .spot.at-door, #shop .chip[data-to="door"], #shop .lentdoor, .wout[data-act]'],
      ['work', 'W', 'MC', T('Work', '開工', '上班', '上班'), '#shop[data-shown="cafe"] .spot.pc, #shop[data-shown^="bank"] .spot.at-d, #shop[data-shown^="bank"] .chip[data-to="d"], [data-act="work"], .wapp[data-act]']]],
    ['trade', T('Computer and trading', '電腦同買賣', '電腦和買賣', '电脑和买卖'), '#3ddc8f', [
      ['thr', 'T', 'C', T('Trade THR', '買賣 THR', '買賣 THR', '买卖 THR'), '#thr .btn[data-act="open-trade"]'],
      ['market', 'M', 'MC', T('Player market', '真人股市', '真人股市', '真人股市'), '#debt[data-act="mk-phone"], #web [data-act="open-mk"]'],
      ['buy', 'B', 'S', T('Buy', '買', '買進', '买进'), '#sheet .btn.go[data-act="buy"]'],
      ['max', 'A', 'S', T('Buy as many as you can', '買到盡', '買到滿', '买到满'), '#sheet .btn.line2[data-act="buy"]'],
      ['sell', 'S', 'S', T('Sell', '賣', '賣出', '卖出'), '#sheet .btn.go[data-act="sell"], #sheet .mksellgo'],
      ['short', 'F', 'S', T('Short: earn when it falls', '沽空，跌就賺', '放空，跌就賺', '做空，跌就赚'), '#sheet .btn.go[data-act="short"]'],
      ['up', 'U', 'CSD', T('More, bet on a rise', '多過、買升', '多於、買漲', '多于、买涨'), '[data-act="guess"][data-d="up"], [data-act="desk-set"][data-d="1"], [data-act="flash"][data-k="up"]'],
      ['down', 'D', 'CSD', T('Less, bet on a fall', '少過、買跌', '少於、買跌', '少于、买跌'), '[data-act="guess"][data-d="down"], [data-act="desk-set"][data-d="-1"], [data-act="flash"][data-k="down"]'],
      ['hold', 'H', 'D', T('Hands off', '唔掂', '不動', '不动'), '[data-act="desk-set"][data-d="0"], [data-act="flash"][data-k="skip"]']]],
    ['pick', T('Choices on the screen, in order', '畫面上嘅選項，順次序', '畫面上的選項，按順序', '画面上的选项，按顺序'), '#c9a2ff', [1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => ['n' + n, '' + n, 'MCSD', T('Choice ', '第 ', '第 ', '第 ') + n + T('', ' 個', ' 個', ' 个'), ''])]
  ];
  const ALL = LIST.flatMap(([, , col, rows]) => rows.map(([id, key, zone, name, sel]) => ({ id, key, zone, name, sel, col }))), one = id => ALL.find(x => x.id === id);
  let mine = {}, tags = true, on = true, wait = '', said = '', box = null;
  try { const o = JSON.parse(localStorage.getItem(KEEP)) || {}; on = o.on !== false; tags = o.tags !== false; for (const a of ALL) if (/^([A-Z0-9+-]|Enter)$/.test((o.keys || {})[a.id])) mine[a.id] = o.keys[a.id]; } catch (e) { /* the usual keys */ }
  const keep = () => { try { localStorage.setItem(KEEP, JSON.stringify({ on, tags, keys: mine })); } catch (e) { /* until the page closes */ } }, keyOf = id => mine[id] || one(id).key;
  let board = matchMedia('(hover: hover) and (pointer: fine)').matches; // a phone shows nothing until a real keyboard is used
  const seen = el => !!el && !el.disabled && !el.hidden && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
  const top = () => { const d = [...document.querySelectorAll('dialog[open]')]; return d.find(x => x.id === 'fund') || d.find(x => x.id === 'keys') || d.find(x => x.id === 'pop') || d.find(x => x.id === 'sheet') || d[0] || document.getElementById('app'); };
  // The numbered choices of a screen. The way out has its own letter, so it takes no number
  function picks(root) {
    const all = q => [...root.querySelectorAll(q)].filter(seen);
    if (root.id === 'pop') { const b = all('.gateto, .btn'); return root.querySelector('input, textarea') || b.length < 2 ? [] : b.map(x => [x]); }
    if (root.id === 'sheet') return all('.apps:not(.editing) > button, [data-act="desk-tab"]').map(x => [x]);
    if (root.id !== 'app') return [];
    if (document.body.classList.contains('pc')) return all('#market .row[data-act]').map(x => [x]);
    const spots = all('#room .spot, #town .spot, #shop .spot'), chips = all('.chip'), out = one('out').sel + ', ' + one('bed').sel + ', ' + one('pc').sel;
    if (chips.length) return chips.filter(c => !c.matches(out)).map(c => [c, ...spots.filter(x => x.dataset.to === c.dataset.to)]);
    return spots.filter(x => !x.matches(out) && x.textContent.trim()).map(x => [x]);
  }
  // Plus, minus and Enter belong to one box of a page: the one you touched last, or the first. In a shift they are the size of the bet and the next session
  let touched = '';
  const kind = b => b.matches('.sellbar') ? 'sell' : 'amount', goOf = b => { let n = b; while (n && n.id !== 'sheet') { const g = [...n.querySelectorAll('.btn.go')].find(seen); if (g) return g; n = n.parentElement; } return null; };
  const boxNow = root => { const l = [...root.querySelectorAll('.sellbar, .amount')].filter(b => [...b.querySelectorAll('[data-act="part-step"], [data-act="nudge"]')].some(seen)); return l.find(b => kind(b) === touched) || l[0]; };
  function steps(root) {
    const all = q => [...root.querySelectorAll(q)].filter(seen), o = {}; if (root.id === 'pop') { const b = all('.btn:not(.line2)'); if (b.length === 1 && !root.querySelector('input, textarea')) o.ok = b[0]; return o; }
    if (root.id !== 'sheet') return o; const b = boxNow(root), cut = all('[data-act="mk-cut-step"]'), pair = all('[data-act="desk-size"]'), by = cut.length ? cut : pair.length ? pair : b ? [...b.querySelectorAll('[data-act="part-step"], [data-act="nudge"]')] : [];
    o.less = by.find(x => pair.length && !cut.length ? / -1$/.test(x.getAttribute('aria-label')) : +x.dataset.n < 0); o.more = by.find(x => pair.length && !cut.length ? / \+1$/.test(x.getAttribute('aria-label')) : +x.dataset.n > 0);
    const g = b && goOf(b); o.ok = all('[data-act="desk-next"], [data-act="desk-start"], [data-act="fund-go"], [data-act="mk-buy"], #sheet [data-act="work"]')[0] || (g && /^(buy|sell|short)$/.test(g.dataset.act) ? g : null); return o;
  }
  for (const w of ['pointerdown', 'focusin']) document.addEventListener(w, e => { const b = e.target.closest && e.target.closest('.sellbar, .amount'); if (b && kind(b) !== touched) { touched = kind(b); later(); } }, true);
  let tabbed = false; addEventListener('pointerdown', () => { tabbed = false; }, true); // walking with Tab: Enter presses what you stand on, as always
  // Which button each key presses on this screen
  function map(root) {
    const m = new Map(), put = (id, els) => { const k = keyOf(id); if (els.length && !m.has(k)) m.set(k, { id, els }); };
    if (root.id === 'fund' || root.id === 'keys' || root.querySelector('.tworuns')) return m; // no quick key where a whole run gets deleted
    const st = steps(root); for (const id of ['ok', 'less', 'more']) if (st[id]) put(id, [st[id]]);
    for (const a of ALL) if (a.sel) put(a.id, [...root.querySelectorAll(a.sel)].filter(seen));
    picks(root).slice(0, 9).forEach((els, i) => put('n' + (i + 1), els));
    return m;
  }
  /* ---------- the letter behind the name ---------- */
  const spot = el => el.querySelector(':scope.gateto b') || el.querySelector(':scope > span:not(.icon):not(.gatepic), :scope > b') || el;
  function tag(el, key) {
    let i = el.querySelector('.kyh'); if (!i) { i = document.createElement('samp'); i.className = 'kyh'; i.setAttribute('aria-hidden', 'true'); }
    if (i.textContent !== key) i.textContent = key; if (i.parentNode) return;
    const home = spot(el), word = [...home.childNodes].filter(n => n.nodeType === 3 && n.data.trim()).pop() || [...home.childNodes].find(n => n.nodeType === 1 && n.tagName === 'B');
    if (word) word.after(i); else home.append(i); el.setAttribute('aria-keyshortcuts', key);
  }
  function paint() {
    const good = new Set(), show = on && tags && board;
    if (show) for (const root of [document.getElementById('app'), ...document.querySelectorAll('dialog[open]')]) for (const [k, x] of map(root)) for (const el of x.els) if (!el.matches('.snd, .food, [data-act="nudge"], [data-act="part-step"], [data-act="desk-size"], [data-act="mk-cut-step"]') && !good.has(el)) { tag(el, k); good.add(el); }
    document.querySelectorAll('.kyh').forEach(i => { const el = i.closest('button'); if (!good.has(el)) { i.remove(); if (el) el.removeAttribute('aria-keyshortcuts'); } });
  }
  let soon = 0; const later = () => { if (!soon) soon = setTimeout(() => { soon = 0; paint(); }, 90); };
  new MutationObserver(l => { if (l.some(m => m.type === 'attributes' || [...m.addedNodes, ...m.removedNodes].some(n => !(n.classList && n.classList.contains('kyh'))))) later(); }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'open', 'hidden', 'disabled'] });
  addEventListener('resize', later); later();
  /* ---------- pressing ---------- */
  const letter = e => e.key === 'Enter' ? 'Enter' : e.key === '-' || e.key === '_' ? '-' : e.key === '+' || e.key === '=' ? '+' : /^[a-z0-9]$/i.test(e.key) ? e.key.toUpperCase() : /^(Key[A-Z]|Digit\d|Numpad\d)$/.test(e.code) ? e.code.slice(-1) : ''; // the second way is for a Chinese keyboard that is switched on
  addEventListener('keydown', e => {
    if (box && box.open && wait) { if (e.metaKey || e.ctrlKey || e.altKey) return; e.preventDefault(); e.stopPropagation(); if (e.key === 'Escape') { wait = ''; return draw(); } const k = letter(e); if (k) set(wait, k); return; }
    if (e.key === 'Tab') tabbed = true; if (!on || e.isComposing || e.metaKey || e.ctrlKey || e.altKey || e.defaultPrevented) return;
    const t = e.target, k = letter(e); if (!k || (e.repeat && !/^(less|more)$/.test((map(top()).get(k) || {}).id))) return; if (k === 'Enter' && tabbed && t.closest && t.closest('button, a, summary')) return;
    if (!(t && t.matches && t.matches('.sellbar .many') && /^(Enter|[+-])$/.test(k)) && t && (t.isContentEditable || /^(TEXTAREA|SELECT)$/.test(t.tagName) || (t.tagName === 'INPUT' && !/^(range|checkbox|radio|button)$/.test(t.type)))) return;
    if (!board) { board = true; later(); }
    const root = top(); let hit = map(root).get(k);
    // From an open page straight to another one: P, K or I close this page first. The same key again just closes it. Never in the middle of a shift
    if (!hit && root.id === 'sheet' && !root.querySelector('.term') && /^(phone|skills|money|routine|eat)$/.test((ALL.find(a => a.zone.includes('S') && keyOf(a.id) === k) || {}).id)) {
      const a = ALL.find(x => x.zone.includes('S') && keyOf(x.id) === k), x = root.querySelector('[data-act="close-sheet"]'); if (!x) return; e.preventDefault(); const same = lastOpen === a.id; x.click(); if (same) { lastOpen = ''; return; } hit = map(top()).get(k);
    }
    if (!hit) return; e.preventDefault(); if (root.id === 'app' || hit.id !== lastOpen) lastOpen = hit.id;
    const el = hit.els[0]; el.classList.add('kydown'); setTimeout(() => el.classList.remove('kydown'), 160); el.click();
  });
  let lastOpen = '';
  /* ---------- the page in Settings ---------- */
  function set(id, k) {
    const a = one(id), old = keyOf(id), other = ALL.find(x => x.id !== id && keyOf(x.id) === k && [...x.zone].some(z => a.zone.includes(z))); wait = '';
    mine[id] = k; said = ''; if (other) { mine[other.id] = old; said = T(`${k} was "${other.name}". It is ${old} now.`, `${k} 原本係「${other.name}」，已經對調做 ${old}。`, `${k} 原本是「${other.name}」，已對調為 ${old}。`, `${k} 原本是“${other.name}”，已对调为 ${old}。`);
      // the swapped key may meet a third one: give that one the first free letter
      const third = ALL.find(x => x.id !== other.id && keyOf(x.id) === old && [...x.zone].some(z => other.zone.includes(z))); if (third) { const free = [...'JLVXYZ0ABCDEFGHIKMNOPQRSTUW'].find(c => !ALL.some(x => keyOf(x.id) === c)); if (free) { mine[third.id] = free; said += T(` "${third.name}" is ${free}.`, `「${third.name}」改做 ${free}。`, `「${third.name}」改為 ${free}。`, `“${third.name}”改为 ${free}。`); } } }
    for (const x of ALL) if (mine[x.id] === x.key) delete mine[x.id]; keep(); draw(); later();
  }
  function draw() {
    if (!box) { box = document.createElement('dialog'); box.id = 'keys'; document.body.append(box); box.addEventListener('click', press); box.addEventListener('close', () => { wait = said = ''; }); box.addEventListener('cancel', e => { if (wait) e.preventDefault(); }); }
    const used = k => ALL.filter(a => keyOf(a.id) === k), cap = c => { const u = used(c); return `<span class="${u.length ? 'on' : ''}${u.some(a => a.id === wait) ? ' now' : ''}${c === 'Enter' ? ' wide' : ''}" style="${u.length ? `--k:${u[0].col}${u[1] && u[1].col !== u[0].col ? `;--k2:${u[1].col}` : ''}` : ''}" title="${u.map(a => a.name).join(T(' / ', '／', '／', '／'))}">${c === '-' ? '−' : c}</span>`; };
    const row = a => `<button type="button" class="kset${wait === a.id ? ' now' : ''}" data-id="${a.id}" style="--k:${a.col}"><span>${a.name}</span><kbd>${wait === a.id ? T('Press a key', '撳個掣', '按一個鍵', '按一个键') : keyOf(a.id).replace('-', '−')}</kbd></button>`;
    const y = box.scrollTop; box.innerHTML = `<div class="khead"><div><h2>${T('Keyboard shortcuts', '快捷鍵', '快捷鍵', '快捷键')}</h2><p>${T('Tap one, then press the key you like.', '撳一項，再撳你鍾意嘅掣就改到。', '點一項，再按你喜歡的鍵就能改。', '点一项，再按你喜欢的键就能改。')}</p></div><button type="button" class="kx" data-k="close">${T('Close', '關閉', '關閉', '关闭')}<small>Esc</small></button></div>
      <div class="kboard" aria-hidden="true">${[[...'1234567890-+'], [...'QWERTYUIOP'], [...'ASDFGHJKL', 'Enter'], [...'ZXCVBNM']].map(r => `<div>${r.map(cap).join('')}</div>`).join('')}</div><p class="ksaid" role="status">${said}</p>
      ${LIST.map(([id, name, col, rows]) => `<section style="--k:${col}"><h3>${name}</h3><div class="krows ${id}">${rows.map(r => row(one(r[0]))).join('')}</div></section>`).join('')}
      <p class="kfix">${T('In sector rotation: A, S, D and Space. Esc closes any window.', '板塊輪動入面用 A、S、D 同空白鍵。Esc 可以閂任何視窗。', '板塊輪動裡用 A、S、D 和空白鍵。Esc 可以關閉任何視窗。', '板块轮动里用 A、S、D 和空格键。Esc 可以关闭任何窗口。')}</p>
      <div class="kfoot"><button type="button" data-k="on" aria-pressed="${on}">${T('Shortcuts', '快捷鍵', '快捷鍵', '快捷键')}<b>${on ? T('On', '開', '開', '开') : T('Off', '熄', '關', '关')}</b></button><button type="button" data-k="tags" aria-pressed="${tags}">${T('Show (B) on buttons', '掣上面顯示 (B)', '按鈕上顯示 (B)', '按钮上显示 (B)')}<b>${tags ? T('On', '開', '開', '开') : T('Off', '熄', '關', '关')}</b></button><button type="button" data-k="reset">${T('Back to the usual keys', '還原預設', '還原預設', '还原默认')}</button></div>`;
    if (!box.open) box.showModal(); box.scrollTop = y;
  }
  function press(e) {
    const b = e.target.closest('button'); if (e.target === box) return box.close(); if (!b) return; if (b.dataset.id) { wait = wait === b.dataset.id ? '' : b.dataset.id; said = ''; draw(); const n = box.querySelector(`[data-id="${b.dataset.id}"]`); if (n) n.focus({ preventScroll: true }); return; }
    const k = b.dataset.k; if (k === 'close') return box.close(); wait = ''; if (k === 'on') on = !on; if (k === 'tags') tags = !tags; if (k === 'reset') { mine = {}; said = T('All keys are back to normal.', '全部還原咗。', '全部已還原。', '全部已还原。'); } keep(); draw(); later();
  }
  const button = () => board ? `<button type="button" class="btn line2 wide" data-act="open-keys">${T('Keyboard shortcuts', '快捷鍵', '快捷鍵', '快捷键')}<small>${on ? T('Choose your own keys', '改做你鍾意嘅掣', '改成你喜歡的鍵', '改成你喜欢的键') : T('Off', '熄咗', '已關閉', '已关闭')}</small></button>` : '';
  return { open: draw, button, map: () => Object.fromEntries([...map(top())].map(([k, x]) => [k, x.id])) };
})();

/* A window that opens after a tap keeps the light off its first button: an iPhone draws a blue frame around it as if you had chosen it. With a keyboard the frame stays, there it is needed. */
(() => { let touch = false; addEventListener('pointerdown', e => { touch = e.pointerType === 'touch'; }, true); addEventListener('keydown', () => { touch = false; }, true); const P = HTMLDialogElement.prototype, open = P.showModal;
  P.showModal = function () { open.call(this); if (!touch) return; this.tabIndex = -1; this.focus({ preventScroll: true }); }; })();
