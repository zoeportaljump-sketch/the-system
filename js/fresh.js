/* Somebody who leaves the game open for hours keeps an old version. This looks every two minutes if there is a new one, gets it ready in the background,
   and changes over at a moment when nobody notices: at every change of scene (street, bank, exchange and its floors, home, computer), when a new day has begun, when you come back to the page,
   or when you have not touched anything for a minute. No message. Never while a round, a shift or a question is open, or something is half written.
   The run is saved in the browser at every step, and the game comes back in the same place, see SG_SCENE in ui.js. */
(function () {
  const own = +((document.currentScript && document.currentScript.src.match(/[?&]v=(\d+)/)) || [])[1]; window.SG_VER = own || 0; if (!own || window.top !== window || !/^https?:$/.test(location.protocol)) return;
  const TRIED = 'system-game-fresh', place = () => document.body.className.split(' ')[0]; let next = 0, last = Date.now() - 90000, busy = false, away = 0, touched = Date.now();
  const tries = () => { try { const [v, n, t] = String(sessionStorage.getItem(TRIED) || '').split(':').map(Number); return { v, n: n || 1, t: t || 0 }; } catch (e) { return { v: 0 }; } };
  const may = v => { const x = tries(); return x.v !== v || x.n < 4 && Date.now() - x.t > 600000; }; // the old page came back: again after ten minutes, four times at most, so it never goes round in circles
  async function look(now, gap = 120000) {
    if (next || busy || document.visibilityState !== 'visible' || !now && Date.now() - last < gap) return; last = Date.now(); busy = true;
    try {
      const r = await fetch(location.pathname, { cache: 'reload' }), v = r.ok ? Math.max(0, ...[...(await r.text()).matchAll(/fresh\.js\?v=(\d+)/g)].map(m => +m[1])) : 0;
      if (v > own && may(v)) {
        const files = [...document.scripts].map(x => x.src).concat([...document.querySelectorAll('link[rel="stylesheet"]')].map(x => x.href)).filter(u => u.startsWith(location.origin) && /[?&]v=\d+/.test(u)).map(u => u.replace(/v=\d+/, 'v=' + v));
        await Promise.all(files.map(u => fetch(u).then(x => x.blob()))); next = v;
      }
    } catch (e) { /* no connection: later */ }
    busy = false;
  }
  // long: nobody has touched the game for five minutes, then a page that was left open may close too
  // scene: you just came in somewhere, so the first steps inside do not count as walking
  function change(long, scene) {
    const open = [...document.querySelectorAll('dialog[open]')], sheet = document.getElementById('sheet');
    if (!next || document.visibilityState !== 'visible' || open.some(d => !long || d !== sheet || d.querySelector('.term, .odlive, [data-live]')) || !['home', 'pc', 'map', 'shop'].includes(place()) || document.body.classList.contains('filming') || document.body.classList.contains('gating') || !scene && document.querySelector(':is(#room, #town, #shop):is(.walking, .posing, .sleeping)')) return;
    const a = document.activeElement; if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && !(long && !a.value) || [...document.querySelectorAll('textarea, input[type="text"]')].some(x => x.value && x.getClientRects().length)) return;
    try { const x = tries(); sessionStorage.setItem(TRIED, [next, x.v === next ? x.n + 1 : 1, Date.now()].join(':')); } catch (e) { return; } if (window.SG_SCENE) window.SG_SCENE(); location.reload();
  }
  for (const k of ['pointerdown', 'keydown', 'wheel', 'touchstart']) document.addEventListener(k, () => { touched = Date.now(); }, { passive: true, capture: true });
  // A new scene: change at once if the new version is ready. If not, look now; when that is quick and nothing was touched yet, it still happens here
  const shop = document.getElementById('shop'), scene = () => place() + (place() === 'shop' && shop ? ' ' + shop.dataset.shown : '');
  let at = scene(), soon = 0; const moved = () => { clearTimeout(soon); soon = setTimeout(async () => { const now = scene(); if (now === at) return; at = now; if (next) return change(false, true); const t = Date.now(); await look(false, 20000); if (next && Date.now() - t < 1500 && touched <= t && scene() === now) change(false, true); }, 60); };
  new MutationObserver(moved).observe(document.body, { attributes: true, attributeFilter: ['class'] }); if (shop) new MutationObserver(moved).observe(shop, { attributes: true, attributeFilter: ['data-shown'] });
  const pop = document.getElementById('pop'), day = document.getElementById('day'); let begun = day ? day.textContent.replace(/ ·.*/, '') : ''; // the morning report is closed: a new day, nothing going on yet
  if (pop) pop.addEventListener('close', () => setTimeout(() => { const d = day.textContent.replace(/ ·.*/, ''); if (d === begun || document.querySelector('dialog[open]')) return; begun = d; change(); }, 250));
  document.addEventListener('visibilitychange', async () => { if (document.visibilityState === 'hidden') { away = Date.now(); return; } const back = Date.now(), long = away && back - away > 60000; if (long) change(); await look(long); if (long && touched < back) change(); });
  setInterval(() => { look(); const still = Date.now() - touched; if (still > 60000) change(still > 300000); }, 15000);
})();
