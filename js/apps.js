/* The order of the apps on the in-game phone. Kept on this device only. The game itself does not know about it. */
const Apps = (() => {
  const KEY = 'system-game-apps'; let on = false, held = null;
  const read = () => { try { const l = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(l) ? l.filter(k => typeof k === 'string') : []; } catch (e) { return []; } };
  const write = l => { try { if (l) localStorage.setItem(KEY, JSON.stringify(l)); else localStorage.removeItem(KEY); } catch (e) { /* no storage: the usual order */ } };
  // Your own order first. An app that is new since then comes after the one it normally follows.
  function sort(list) {
    const by = Object.fromEntries(list.map(x => [x[0], x])), out = read().filter((k, i, a) => by[k] && a.indexOf(k) === i);
    list.forEach((x, i) => { if (!out.includes(x[0])) out.splice(i ? out.indexOf(list[i - 1][0]) + 1 : 0, 0, x[0]); });
    return out.map(k => by[k]);
  }
  const keep = grid => write([...grid.children].map(b => b.dataset.app));
  // Moves one app to a new place. The others slide there
  function place(grid, el, at, still) {
    const kids = [...grid.children], from = kids.indexOf(el); at = Math.max(0, Math.min(kids.length - 1, at)); if (at === from) return false;
    const was = new Map(kids.map(b => [b, b.getBoundingClientRect()]));
    grid.insertBefore(el, at > from ? kids[at].nextSibling : kids[at]);
    if (!still) for (const b of kids) { if (b === el || !b.animate) continue; const a = was.get(b), z = b.getBoundingClientRect(); if (a.left !== z.left || a.top !== z.top) b.animate([{ transform: `translate(${a.left - z.left}px, ${a.top - z.top}px)` }, { transform: 'none' }], { duration: 180, easing: 'ease-out' }); }
    keep(grid); return true;
  }
  const calm = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function follow() { // the held app stays under the finger, wherever its own place is now
    const h = held; if (!h) return; h.el.style.transform = ''; const r = h.el.getBoundingClientRect(); h.el.style.transform = `translate(${h.x - h.dx - r.left}px, ${h.y - h.dy - r.top}px) scale(1.12)`;
  }
  function drop() { const h = held; if (!h) return; held = null; h.el.style.transform = ''; h.el.classList.remove('held'); cancelAnimationFrame(h.raf); }
  function roll() { // near the top or bottom edge the phone scrolls by itself
    const h = held; if (!h) return; if (!h.el.isConnected) return drop();
    const r = h.box.getBoundingClientRect(), up = h.y - Math.max(0, r.top), down = Math.min(innerHeight, r.bottom) - h.y, by = up < 60 ? -7 : down < 60 ? 7 : 0;
    if (by) { const was = h.box.scrollTop; h.box.scrollTop += by; if (h.box.scrollTop !== was) follow(); }
    h.raf = requestAnimationFrame(roll);
  }
  document.addEventListener('pointerdown', e => {
    const el = on && e.isPrimary && e.button === 0 && e.target.closest && e.target.closest('.apps.editing > button'); if (!el) return;
    drop(); const r = el.getBoundingClientRect(); held = { el, grid: el.parentNode, box: el.closest('dialog') || document.scrollingElement, id: e.pointerId, x: e.clientX, y: e.clientY, dx: e.clientX - r.left, dy: e.clientY - r.top, raf: 0 };
    try { el.setPointerCapture(e.pointerId); } catch (x) { /* already let go */ } el.classList.add('held'); follow(); held.raf = requestAnimationFrame(roll); e.preventDefault(); el.focus({ preventScroll: true });
  });
  document.addEventListener('pointermove', e => {
    const h = held; if (!h || e.pointerId !== h.id) return; if (!h.el.isConnected) return drop(); h.x = e.clientX; h.y = e.clientY; follow();
    const g = h.grid.getBoundingClientRect(), x = h.x - g.left + h.grid.offsetLeft, y = h.y - g.top + h.grid.offsetTop; // the places themselves, not the apps still sliding over them
    const at = [...h.grid.children].findIndex(b => b !== h.el && x > b.offsetLeft && x < b.offsetLeft + b.offsetWidth && y > b.offsetTop && y < b.offsetTop + b.offsetHeight);
    if (at >= 0 && place(h.grid, h.el, at, calm())) follow();
  });
  for (const k of ['pointerup', 'pointercancel']) document.addEventListener(k, e => { if (held && e.pointerId === held.id) drop(); });
  document.addEventListener('contextmenu', e => { if (on && e.target.closest && e.target.closest('.apps.editing')) e.preventDefault(); }); // a long press is a drag here
  document.addEventListener('keydown', e => { // the arrow keys move the chosen app too
    const el = on && e.target.closest && e.target.closest('.apps.editing > button'); if (!el) return; const grid = el.parentNode, at = [...grid.children].indexOf(el), row = getComputedStyle(grid).gridTemplateColumns.split(' ').length;
    const by = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -row, ArrowDown: row }[e.key]; if (!by) return; e.preventDefault(); e.stopPropagation(); place(grid, el, at + by, calm()); el.focus();
  }, true);
  return { sort, get on() { return on; }, edit(v) { drop(); on = !!v; }, reset: () => write(null) };
})();
