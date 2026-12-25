/* Labels in the rooms, the shops and the town. Their buttons are big and lie on top of each other, so a tap goes to the label nearest to the finger,
   and labels that stand too close together move apart. */
(() => {
  const ROOMS = ['room', 'town', 'shop'].map(id => document.getElementById(id)).filter(Boolean), NEED = 44, GAP = 6; let own = false;
  const seen = b => !b.hidden && !b.disabled && b.getClientRects().length > 0 && getComputedStyle(b).visibility !== 'hidden' && getComputedStyle(b).pointerEvents !== 'none', label = b => { const s = b.querySelector('span'); return s && s.textContent.trim() && s.getClientRects().length ? s.getBoundingClientRect() : b.getBoundingClientRect(); };
  const far = (r, x, y) => Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom));
  function aim(root, x, y) { // the button meant by a finger here
    let best = null, near = 1e9; for (const b of root.querySelectorAll('.spot')) { if (!seen(b)) continue; const l = label(b), r = b.getBoundingClientRect(), d = far(l, x, y); if (d > 14 && !(x >= r.left && x <= r.right && y >= r.top && y <= r.bottom)) continue; const score = d + Math.hypot((l.left + l.right) / 2 - x, (l.top + l.bottom) / 2 - y) * .01; if (score < near) { near = score; best = b; } } return best;
  }
  const clear = root => { for (const b of root.querySelectorAll('.spot.hit')) b.classList.remove('hit'); };
  for (const root of ROOMS) {
    root.addEventListener('pointerdown', e => { clear(root); const b = aim(root, e.clientX, e.clientY); if (b) b.classList.add('hit'); }, true);
    for (const k of ['pointerup', 'pointercancel', 'pointerleave']) root.addEventListener(k, () => setTimeout(() => clear(root), 160));
    root.addEventListener('click', e => { // a drag never comes this far, and a keyboard sends no place
      if (own || !e.detail || !e.clientX && !e.clientY || e.target.closest('button') && !e.target.closest('.spot')) return; const b = aim(root, e.clientX, e.clientY), was = e.target.closest('.spot'); if (!b || b === was) return;
      e.stopPropagation(); e.preventDefault(); own = true; try { b.click(); } finally { own = false; }
    });
  }

  // Labels closer than a finger: the one above goes up, the one below goes down, only as far as needed
  function spread(root) {
    const l = [...root.querySelectorAll('.spot')].filter(seen).map(b => b.querySelector('span')).filter(s => s && s.textContent.trim() && s.getClientRects().length); for (const s of l) s.style.translate = '';
    const box = l.map(s => { const r = s.getBoundingClientRect(); return { s, x: (r.left + r.right) / 2, y: (r.top + r.bottom) / 2, w: r.width, h: Math.max(NEED - 8, r.height), dy: 0 }; });
    for (let n = 0; n < 14; n++) { let moved = false; for (let i = 0; i < box.length; i++) for (let j = i + 1; j < box.length; j++) { const a = box[i], b = box[j], over = (a.h + b.h) / 2 + GAP - Math.abs(a.y + a.dy - b.y - b.dy); if (Math.abs(a.x - b.x) >= (a.w + b.w) / 2 + GAP || over <= .5) continue; const up = a.y + a.dy <= b.y + b.dy ? a : b, down = up === a ? b : a; up.dy = Math.max(-40, up.dy - over / 2); down.dy = Math.min(40, down.dy + over / 2); moved = true; } if (!moved) break; }
    for (const b of box) if (Math.abs(b.dy) > .5) b.s.style.translate = `0 ${b.dy.toFixed(1)}px`;
  }
  let due = 0; const soon = () => { if (!due) due = requestAnimationFrame(() => { due = 0; for (const r of ROOMS) if (r.getClientRects().length) spread(r); }); };
  for (const r of ROOMS) new MutationObserver(l => { if (l.some(m => m.type === 'childList' || m.type === 'characterData' || m.attributeName === 'hidden')) soon(); }).observe(r, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['hidden'] });
  addEventListener('resize', soon); new ResizeObserver(soon).observe(document.getElementById('stage') || document.body); soon();
})();
