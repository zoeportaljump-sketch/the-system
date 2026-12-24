/* The feedback box: players write what is wrong or boring, with one picture if they like. The owner reads it in the Back office.
   It adds its own button to the bookmarks of the computer and to Settings, so no other file has to know about it.
   The button stays away until account/feedback.sql ran in Supabase. */
(function () {
  const server = window.FEEDBACK_TEST || (/\.github\.io$/.test(location.hostname) && ONLINE.url ? ONLINE : null);
  if (!server || window.top !== window || !window.HTMLDialogElement) return;
  const LANG = window.SG_LANG || 'yue', at = { en: 0, yue: 1, tw: 2, cn: 3 }[LANG] || 0, T = (...w) => w[at];
  const W = {
    name: T('Feedback', '意見箱', '意見箱', '意见箱'), sub: T('Good or bad, tell me', '好玩定悶，話我知', '好玩還是無聊，告訴我', '好玩还是无聊，告诉我'),
    close: T('Close', '關閉', '關閉', '关闭'), what: T('What is it about?', '關於咩？', '關於什麼？', '关于什么？'),
    kinds: { bug: T('Bug', '有 bug', '有 bug', '有 bug'), boring: T('Boring', '好悶', '無聊', '无聊'), confusing: T('Confusing', '睇唔明', '看不懂', '看不懂'), idea: T('Idea', '有提議', '有建議', '有建议'), other: T('Other', '其他', '其他', '其他') },
    say: T('Tell me more', '講多少少', '多說一點', '多说一点'), hint: T('What happened, and what were you trying to do?', '發生咩事？你嗰陣想做咩？', '發生什麼事？你當時想做什麼？', '发生什么事？你当时想做什么？'),
    who: T('Your name (optional)', '你個名（可以唔填）', '你的名字（可不填）', '你的名字（可不填）'),
    add: T('Add a picture', '加張相', '加一張圖', '加一张图'), change: T('Change the picture', '換過張相', '換一張圖', '换一张图'), drop: T('Remove', '唔要呢張', '移除', '移除'), pic: T('Your picture', '你張相', '你的圖片', '你的图片'),
    note: T('Only the owner of the game can read it. Your game day, language and type of device go with it. Do not send private things.', '淨係遊戲主人睇到。會連埋你玩到第幾日、語言同部機類型一齊送。唔好傳私人嘢。', '只有遊戲主人看得到。會一起送出你玩到第幾天、語言和裝置類型。不要傳私人的東西。', '只有游戏主人看得到。会一起送出你玩到第几天、语言和设备类型。不要传私人的东西。'),
    send: T('Send', '送出', '送出', '送出'), busy: T('Sending...', '送緊…', '傳送中…', '发送中…'), thanks: T('Got it. Thank you!', '收到，多謝你！', '收到，謝謝你！', '收到，谢谢你！'),
    empty: T('Write a few words first.', '寫返幾個字先。', '先寫幾個字。', '先写几个字。'), bad: T('This picture cannot be opened. Try a screenshot.', '呢張相開唔到，試下用 screenshot。', '這張圖打不開，試試用截圖。', '这张图打不开，试试用截图。'),
    many: T('That is a lot of feedback. Try again in an hour.', '太多喇，一個鐘後再試。', '太多了，一小時後再試。', '太多了，一小时后再试。'), fail: T('Not sent. Your words are still here, try again.', '送唔到。你寫嘅嘢仲喺度，再試一次。', '沒送出。你寫的還在，再試一次。', '没送出。你写的还在，再试一次。'),
    none: T('Nothing yet.', '暫時冇。', '暫時沒有。', '暂时没有。'), wait: T('One moment', '等陣', '稍等', '稍等'), off: T('No connection. Try again later.', '連唔到線，遲啲再試。', '連不上，晚點再試。', '连不上，晚点再试。'),
    tick: T('Ask Claude to do this', '叫 Claude 整呢個', '叫 Claude 做這個', '叫 Claude 做这个'), ticked: T('Ticked. Tap to undo', '已經剔咗，撳多次取消', '已勾選，再按取消', '已勾选，再按取消'), fixed: T('Done: ', '整好：', '完成：', '完成：'), skipped: T('Not done: ', '未整：', '未做：', '未做：'), again: T('Ask again', '再叫一次', '再叫一次', '再叫一次'),
    old: T('Has a picture. Open it in Supabase.', '有相，要去 Supabase 睇。', '有圖，要去 Supabase 看。', '有图，要去 Supabase 看。'), nobody: T('No name', '冇留名', '沒留名', '没留名'), day: n => T('Day ' + n, '第 ' + n + ' 日', '第 ' + n + ' 天', '第 ' + n + ' 天')
  };
  const css = `#fb { margin: auto; background: var(--card); color: var(--ink); max-height: 90dvh; overflow: auto; overscroll-behavior: contain; padding: 16px 16px calc(16px + env(safe-area-inset-bottom)); }
    #fb h2 { font-size: 20px; margin: 0; } #fb p { margin: 0 0 12px; } #fb .head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; margin-bottom: 10px; } #fb .x { min-height: 44px; min-width: 60px; text-align: right; color: var(--soft); }
    #fb label, #fb legend { display: block; font-weight: 600; margin: 12px 0 6px; padding: 0; } #fb fieldset { border: 0; margin: 0; padding: 0; min-width: 0; } #fb .kinds { display: flex; flex-wrap: wrap; gap: 8px; } #fb .kinds .btn { min-height: 44px; padding: 8px 14px; }
    #fb textarea, #fb input[type=text] { box-sizing: border-box; width: 100%; padding: 10px; border: 1.5px solid var(--ink); background: var(--card); font-size: 16px; } #fb textarea { min-height: 110px; resize: vertical; }
    :is(#fb, .bossx) .btn.wide { width: 100%; margin: 12px 0 0; } #fb .shot { display: flex; align-items: center; gap: 12px; margin-top: 12px; } #fb .shot img { width: 84px; height: 84px; object-fit: cover; border: 1px solid var(--line); } :is(#fb, .bossx) .fbnote { font-size: 13px; color: var(--soft); margin: 14px 0 0; } :is(#fb, .bossx) .say { font-weight: 600; margin: 12px 0 0; } :is(#fb, .bossx) .say:empty { display: none; }
    .bossx[data-says] article:first-child { border-top: 0; padding-top: 0; } :is(#fb, .bossx) article { border-top: 1px solid var(--line); padding: 12px 0; } :is(#fb, .bossx) article p { white-space: pre-wrap; overflow-wrap: anywhere; margin: 4px 0; } :is(#fb, .bossx) article small { color: var(--soft); } :is(#fb, .bossx) article img { max-width: 100%; max-height: 60vh; display: block; margin-top: 8px; } #fb [hidden] { display: none !important; }`;
  const ID = 'system-game-feedback', store = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* lasts until reload */ } } };
  const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter(k => k !== null)); return n; };
  const rpc = async (fn, body) => { const r = await fetch(server.url + '/rest/v1/rpc/' + fn, { method: 'POST', body: JSON.stringify(body), headers: { apikey: server.key, 'Content-Type': 'application/json' } }); if (!r.ok) throw Object.assign(new Error('feedback ' + r.status), { status: r.status }); return r; };
  const button = (text, more, click) => { const b = el('button', { type: 'button', className: 'btn' + more, textContent: text }); b.onclick = click; return b; };
  let me = null; const device = () => me = me || store.get(ID) || (crypto.randomUUID ? crypto.randomUUID() : '00000000-0000-4000-8000-' + String(Date.now()).slice(-12).padStart(12, '0'));

  /* Drawn again and saved as a small JPEG. That also drops the place and time a phone hides inside a photo. */
  async function shrink(file) {
    const url = URL.createObjectURL(file), img = new Image();
    try {
      await new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = url; });
      for (const [side, q] of [[1400, .78], [1200, .7], [1000, .62], [800, .55], [600, .45]]) {
        const k = Math.min(1, side / Math.max(img.naturalWidth, img.naturalHeight)), c = el('canvas', { width: Math.max(1, Math.round(img.naturalWidth * k)), height: Math.max(1, Math.round(img.naturalHeight * k)) }), g = c.getContext('2d');
        g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
        const out = c.toDataURL('image/jpeg', q); if (/^data:image\/jpeg/.test(out) && out.length <= 400000) return out;
      }
      throw new Error('too big');
    } finally { URL.revokeObjectURL(url); }
  }
  function info() {
    let day = 0; try { const n = +store.get('system-game-slot'); day = +JSON.parse(store.get('system-game-v1' + (n > 1 && n <= 5 ? '-' + n : ''))).day || 0; } catch (e) { /* no game yet */ }
    const ua = navigator.userAgent, v = document.querySelector('link[href*="?v="]');
    return { day, lang: LANG, on: /iPhone|iPad/.test(ua) ? 'iPhone' : /Android/.test(ua) ? 'Android' : matchMedia('(pointer: coarse)').matches ? 'Tablet' : 'Computer', screen: innerWidth + 'x' + innerHeight, v: v ? v.getAttribute('href').split('=')[1] : '' };
  }

  document.head.append(el('style', { textContent: css }));
  const box = el('dialog', { id: 'fb' }); box.setAttribute('aria-label', W.name); document.body.append(box);
  let photo = null, kind = 'bug', busy = false, form = null;
  const top = () => { const x = el('button', { type: 'button', className: 'x', textContent: W.close }); x.onclick = () => box.close(); return el('div', { className: 'head' }, el('div', {}, el('h2', { textContent: W.name }), el('div', { className: 'soft', textContent: W.sub })), x); };

  function makeForm() {
    photo = null; kind = 'bug';
    const say = el('p', { className: 'say' }); say.setAttribute('role', 'status');
    const kinds = el('div', { className: 'kinds' }, ...Object.entries(W.kinds).map(([k, name]) => { const b = button(name, ' line2', () => { kind = k; [...kinds.children].forEach(x => x.setAttribute('aria-pressed', x === b)); }); b.setAttribute('aria-pressed', k === kind); return b; }));
    const text = el('textarea', { id: 'fb-text', maxLength: 1000, placeholder: W.hint }), who = el('input', { id: 'fb-who', type: 'text', maxLength: 40, autocomplete: 'off' });
    const file = el('input', { type: 'file', accept: 'image/*', hidden: true }), pick = button(W.add, ' line2 wide', () => file.click()), img = el('img', { alt: W.pic }), shot = el('div', { className: 'shot', hidden: true }, img, button(W.drop, ' line2', () => { photo = null; shot.hidden = true; pick.textContent = W.add; }));
    file.onchange = async () => { const f = file.files[0]; file.value = ''; if (!f) return; say.textContent = W.wait; try { photo = await shrink(f); img.src = photo; shot.hidden = false; pick.textContent = W.change; say.textContent = ''; } catch (e) { say.textContent = W.bad; } };
    const go = button(W.send, ' wide', async () => {
      if (busy) return; if (!text.value.trim()) { say.textContent = W.empty; text.focus(); return; }
      busy = go.disabled = true; go.textContent = W.busy; say.textContent = '';
      try { const id = device(); store.set(ID, id); await rpc('send_feedback', { p_device: id, p_kind: kind, p_body: text.value.trim(), p_who: who.value.trim(), p_info: info(), p_photo: photo }); form = null; box.replaceChildren(top(), el('p', { textContent: W.thanks }), button(W.close, ' wide', () => box.close())); }
      catch (e) { say.textContent = e.status === 429 ? W.many : W.fail; }
      busy = go.disabled = false; go.textContent = W.send;
    });
    return el('div', {}, el('fieldset', {}, el('legend', { textContent: W.what }), kinds), el('label', { htmlFor: 'fb-text', textContent: W.say }), text, el('label', { htmlFor: 'fb-who', textContent: W.who }), who, pick, file, shot, say, go, el('p', { className: 'fbnote', textContent: W.note }));
  }

  /* The owner's side. The online table checks who asks, so this button alone opens nothing. */
  const owner = () => store.get('system-game-session') && typeof OnlineCloud === 'function' ? OnlineCloud(server, localStorage, '') : null;
  function tickRow(f) { // stays away until account/feedback-2.sql ran
    if (f.ticked === undefined) return null;
    const note = el('p', { className: 'say' }), b = button('', ' line2 wide', async () => {
      const on = f.done || !f.ticked; b.disabled = true; note.textContent = '';
      try { await owner().admin('tick', { p_id: f.id, p_on: on }); f.ticked = on; f.done = false; f.note = ''; draw(); } catch (e) { note.textContent = W.off; }
      b.disabled = false;
    }), draw = () => { note.textContent = f.done ? (f.fixed ? W.fixed : W.skipped) + (f.note || '') : ''; b.textContent = f.done ? W.again : f.ticked ? '✓ ' + W.ticked : W.tick; b.setAttribute('aria-pressed', f.ticked && !f.done); };
    draw(); return el('div', {}, note, b);
  }
  async function readAll(list) {
    list.replaceChildren(el('p', { textContent: W.wait }));
    try {
      const all = await owner().admin('feedback');
      const more = all.length - 10, next = button(({ yue: `睇多啲（仲有 ${more} 個）`, tw: `顯示更多（還有 ${more} 個）`, cn: `显示更多（还有 ${more} 个）` })[window.SG_LANG] || `Show more (${more})`, ' line2 tenmore', () => {}); next.dataset.act = 'more-ten';
      list.replaceChildren(...(all.length ? [el('div', { className: 'ten' }, ...all.map(f => { const i = f.info || {}, safe = typeof f.photo === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(f.photo);
        return el('article', {}, el('b', { textContent: (W.kinds[f.kind] || f.kind) + ' · ' + (f.who || W.nobody) }), el('p', { textContent: f.body }), el('small', { textContent: [new Date(f.at).toLocaleString(), i.day ? W.day(i.day) : '', i.on, i.lang, i.screen].filter(Boolean).join(' · ') }), safe ? el('img', { src: f.photo, alt: W.pic }) : f.had ? el('p', { className: 'soft', textContent: W.old }) : null, tickRow(f)); })), more > 0 ? next : ''] : [el('p', { textContent: W.none })]));
    } catch (e) { list.replaceChildren(el('p', { textContent: W.off })); }
  }
  async function open() {
    form = form || makeForm(); box.replaceChildren(top(), form); if (!box.open) box.showModal(); box.scrollTop = 0;
  }
  box.addEventListener('click', e => { if (e.target !== box) return; const b = box.getBoundingClientRect(); if (e.clientY < b.top || e.clientY > b.bottom || e.clientX < b.left || e.clientX > b.right) box.close(); });

  /* The game draws these places again and again, so the button is put back whenever it is missing. */
  function place() {
    const marks = document.querySelector('#web .wmarks'), sets = document.querySelector('#sheet .sets');
    if (marks && !marks.querySelector('[data-fb]')) { const b = el('button', { type: 'button' }); b.dataset.fb = ''; b.innerHTML = '<svg class="fav" viewBox="0 0 18 18" aria-hidden="true"><path d="M0 0h18v18H0z" fill="#d9480f"/><path d="M3 4h12v8H8l-3 3v-3H3z" fill="none" stroke="#fff" stroke-width="1.700" stroke-linejoin="round"/></svg>'; b.append(W.name); b.onclick = open; marks.append(b); }
    if (sets && !sets.querySelector('[data-fb]')) { const b = button(W.name, ' line2 wide', open); b.dataset.fb = ''; b.append(el('small', { textContent: W.sub })); sets.prepend(b); }
    const says = document.querySelector('#sheet [data-says]:empty'); if (says && owner()) readAll(says); // the Feedback tab of the Back office
  }
  function start() { const see = new MutationObserver(place); ['web', 'sheet'].forEach(id => { const n = document.getElementById(id); if (n) see.observe(n, { childList: true, subtree: true }); }); place(); }
  rpc('feedback_open', {}).then(start, () => { /* not set up yet, or offline: no button */ });
})();
