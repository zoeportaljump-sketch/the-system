/* Which hours people play: one line per browser per hour, with the same random number and the same off switch as js/stats.js.
   Never a name, email or account. The owner taps a day in the Back office to see it. Nothing is kept until account/hours.sql ran. */
(function () {
  const server = window.FEEDBACK_TEST || (/\.github\.io$/.test(location.hostname) && ONLINE.url ? ONLINE : null);
  if (!server || window.top !== window) return;
  const off = () => { try { return localStorage.getItem('system-game-nostats') === '1' || navigator.globalPrivacyControl === true || navigator.doNotTrack === '1'; } catch (e) { return true; } };
  let last = Date.now(), done = '', dead = false;
  function send() {
    let id = ''; try { id = (JSON.parse(localStorage.getItem('system-game-stats')) || {}).id; } catch (e) { /* not counted */ }
    const hour = new Date().toISOString().slice(0, 13); if (dead || off() || !id || done === hour || document.visibilityState !== 'visible' || Date.now() - last > 60000) return;
    done = hour;
    fetch(server.url + '/rest/v1/rpc/log_hour', { method: 'POST', body: JSON.stringify({ p_device: id }), keepalive: true, headers: { apikey: server.key, 'Content-Type': 'application/json' } }).then(r => { if (r.status === 404) dead = true; else if (r.status >= 500) done = ''; }, () => { done = ''; });
  }
  document.addEventListener('click', () => { last = Date.now(); }, true);
  setTimeout(send, 9000); setInterval(send, 15000);

  /* ---------- the owner's chart ---------- */
  const at = { en: 0, yue: 1, tw: 2, cn: 3 }[window.SG_LANG] || 0, T = (...w) => w[at], el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter(k => k)); return n; };
  const z = n => String(n).padStart(2, '0'), short = date => { const [, m, d] = date.split('-'); return `${+d}/${+m}`; };
  const css = `.bosscols [data-hours], .bosstab [data-hours] { cursor: pointer; } .bosscols button[aria-pressed="true"] small, .bosstab tr[aria-current] td { color: var(--ink); font-weight: 750; } .bosscols button[aria-pressed="true"] small { box-shadow: inset 0 -2px var(--ink); } .bosscols button:not([aria-pressed="true"]) i { opacity: var(--dim, 1); } .bosscols:has([aria-pressed="true"]) { --dim: .45; }
    .hours { margin: 16px 0; padding: 14px 12px; background: rgba(128, 128, 128, .1); } .hours h4 { margin: 0; font-size: 17px; } .hours p { margin: 4px 0 0; } .hours .hcols { display: grid; grid-template-columns: repeat(24, minmax(0, 1fr)); gap: 2px; height: 130px; margin-top: 10px; } .hours .hcols > div { display: flex; flex-direction: column; justify-content: flex-end; align-items: center; min-width: 0; } .hours .hcols b { font-size: 11px; line-height: 1.3; } .hours .hcols i { flex: 0 1 var(--h); width: 100%; max-width: 24px; background: var(--up); border-radius: 3px 3px 0 0; } .hours .hcols .hzero i { flex: 0 0 2px; background: var(--line); } .hours .hcols .hoff i { visibility: hidden; }
    .hours .haxis { display: grid; grid-template-columns: repeat(24, minmax(0, 1fr)); gap: 2px; margin-top: 4px; padding-top: 4px; border-top: 1px solid var(--line); font-size: 12px; color: var(--soft); } .hours .haxis span { white-space: nowrap; } .hours .haxis span:last-child { justify-self: end; }`;
  function draw(date, r) {
    const got = r.hours || {}, since = String(r.since || ''), now = String(r.now || ''), n = [...Array(24)].map((_, h) => +got[h] || 0), top = Math.max(...n), title = el('h4', { textContent: short(date) + T(', people playing each hour', '，每個鐘幾多人玩', '，每小時多少人玩', '，每小时多少人玩') });
    if (!since || date < since.slice(0, 10)) return [title, el('p', { className: 'soft', textContent: T('No record by the hour for this day. Counting started later.', '呢日冇記低每個鐘嘅人數，之後先開始記。', '這天沒有記錄每小時的人數，之後才開始記。', '这天没有记录每小时的人数，之后才开始记。') })];
    const from = date === since.slice(0, 10) ? +since.slice(11, 13) : 0, to = date === now.slice(0, 10) ? +now.slice(11, 13) : 23, best = n.indexOf(top);
    return [title, top ? el('p', { textContent: T(`Busiest: ${z(best)}:00 to ${z(best)}:59, ${top} ${top > 1 ? 'people' : 'person'}`, `最多人：${z(best)}:00 至 ${z(best)}:59，${top} 人`, `最多人：${z(best)}:00 至 ${z(best)}:59，${top} 人`, `最多人：${z(best)}:00 至 ${z(best)}:59，${top} 人`) }) : el('p', { textContent: T('Nobody yet.', '暫時冇人。', '暫時沒人。', '暂时没人。') }),
      (() => { const c = el('div', { className: 'hcols num' }, ...n.map((k, h) => { const i = el('i'); i.style.setProperty('--h', Math.max(3, Math.round(100 * k / Math.max(1, top))) + '%'); return el('div', { className: h < from || h > to ? 'hoff' : k ? '' : 'hzero', title: `${z(h)}:00-${z(h)}:59: ${k}` }, k ? el('b', { textContent: k }) : null, i); })); c.setAttribute('role', 'img'); c.setAttribute('aria-label', n.map((k, h) => k ? `${z(h)}:00 ${k}` : '').filter(Boolean).join(', ') || '0'); return c; })(),
      el('div', { className: 'haxis num', ariaHidden: 'true' }, ...[0, 6, 12, 18, 23].map(h => { const s = el('span', { textContent: h === 23 ? '23:59' : z(h) + ':00' }); s.style.gridRow = 1; s.style.gridColumn = h === 23 ? '21 / 25' : `${h + 1} / span 4`; return s; })),
      el('p', { className: 'soft', textContent: T('UK time. Somebody who plays for three hours is counted in all three.', '英國時間。一個人玩咗三個鐘，三個鐘都會計佢。', '英國時間。一個人玩了三小時，三小時都會算他。', '英国时间。一个人玩了三小时，三小时都会算他。') + (from ? T(` Counted from ${since.slice(11)} on this day.`, `呢日由 ${since.slice(11)} 開始記。`, `這天從 ${since.slice(11)} 開始記。`, `这天从 ${since.slice(11)} 开始记。`) : '') })];
  }
  const sheet = document.getElementById('sheet'); if (!sheet) return;
  document.head.append(el('style', { textContent: css }));
  sheet.addEventListener('click', async e => {
    const b = e.target.closest('[data-hours]'), box = b && sheet.querySelector('[data-hourbox]'); if (!box) return;
    const date = b.dataset.hours, open = box.dataset.date === date;
    sheet.querySelectorAll('[data-hours]').forEach(n => { const on = !open && n.dataset.hours === date; if (n.tagName === 'BUTTON') n.setAttribute('aria-pressed', on); else n.toggleAttribute('aria-current', on); });
    if (open) { box.dataset.date = ''; box.replaceChildren(); return; } // tap the same day again: close it
    box.dataset.date = date; const card = el('div', { className: 'hours' }, el('p', { textContent: T('One moment', '等陣', '稍等', '稍等') })); box.replaceChildren(card);
    let kids; try { kids = draw(date, await OnlineCloud(server, localStorage, '').admin('hours', { p_date: date })); } catch (err) { kids = [el('p', { textContent: T('Not ready. Run hours.sql in Supabase first, or try again later.', '未開到。去 Supabase 行咗 hours.sql 先，或者遲啲再試。', '還沒準備好。先在 Supabase 執行 hours.sql，或稍後再試。', '还没准备好。先在 Supabase 执行 hours.sql，或稍后再试。') })]; }
    if (box.dataset.date !== date || !card.isConnected) return;
    card.replaceChildren(...kids); card.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  });
})();
