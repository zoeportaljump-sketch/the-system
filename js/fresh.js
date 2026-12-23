/* Somebody who leaves the game open for hours keeps an old version. This looks now and then if there is a new one, gets it ready in the background,
   and changes over at a moment when nobody notices: when you walk back into your room, or come back to the page after a while. No message.
   Never while a window is open or somebody types. The run is saved in the browser at every step, so nothing is lost. */
(function () {
  const own = +((document.currentScript && document.currentScript.src.match(/[?&]v=(\d+)/)) || [])[1]; if (!own || window.top !== window || !/^https?:$/.test(location.protocol)) return;
  const TRIED = 'system-game-fresh', place = () => document.body.className.split(' ')[0]; let next = 0, last = Date.now(), busy = false, away = 0, was = place();
  async function look() {
    if (next || busy || document.visibilityState !== 'visible' || Date.now() - last < 240000) return; last = Date.now(); busy = true;
    try {
      const r = await fetch(location.pathname, { cache: 'reload' }), v = r.ok ? Math.max(0, ...[...(await r.text()).matchAll(/fresh\.js\?v=(\d+)/g)].map(m => +m[1])) : 0;
      if (v > own && +sessionStorage.getItem(TRIED) !== v) { // once for each version, so it can never go round in circles
        const files = [...document.scripts].map(x => x.src).concat([...document.querySelectorAll('link[rel="stylesheet"]')].map(x => x.href)).filter(u => u.startsWith(location.origin) && /[?&]v=\d+/.test(u)).map(u => u.replace(/v=\d+/, 'v=' + v));
        await Promise.all(files.map(u => fetch(u).then(x => x.blob()))); next = v;
      }
    } catch (e) { /* no connection: later */ }
    busy = false;
  }
  function change() {
    const a = document.activeElement; if (!next || document.querySelector('dialog[open]') || !['home', 'pc'].includes(place()) || (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))) return;
    try { sessionStorage.setItem(TRIED, next); } catch (e) { return; } location.reload();
  }
  new MutationObserver(() => { const now = place(); if (now === was) return; was = now; if (now === 'home') setTimeout(change, 60); }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { away = Date.now(); return; } if (away && Date.now() - away > 60000) change(); look(); });
  setInterval(look, 60000);
})();
