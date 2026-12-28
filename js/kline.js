/* The price chart of the player market: candles with a price scale and a time line. Drag it sideways to see older candles, tap or hold to read one. */
const Kline = (() => {
  let now = null, at = { key: '', off: 0 }; // the chart on the screen, and how many candles it is scrolled back
  const px = c => (c / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const LONG = { day: 1, week: 7, month: 30 };
  // Rows of one game day, [day, open, high, low, close], put together as weeks of 7 and months of 30 days in the game
  function merge(rows, tf) {
    const out = [], n = LONG[tf];
    for (const r of rows) { const [d, o, h, l, c] = r.map(Number), at = Math.floor((d - 1) / n) * n + 1, last = out[out.length - 1]; if (last && last.d === at) { last.h = Math.max(last.h, h); last.l = Math.min(last.l, l); last.c = c; last.to = d; } else out.push({ d: at, to: d, o, h, l, c }); }
    return out;
  }
  const steps = k => k.slice(1).map((c, i) => ({ d: 0, o: +k[i], h: Math.max(+k[i], +c), l: Math.min(+k[i], +c), c: +c })); // every change of price, without a time
  /* The hour chart: which day in the owner's game every candle belongs to, and its hour between 9:00 and 16:00. The day candles know the closing price of each day, so this goes back from today:
     a day begins after the last candle that closed at yesterday's price. At most one move in the night (9:00) and three rounds a day. A day that cannot be found keeps no time. */
  function hours(all, days) {
    const rows = (days || []).map(r => r.map(Number)), out = all.map(b => ({ ...b })); let e = out.length - 1;
    for (let q = rows.length - 1; q >= 0 && e >= 0; q--) {
      const was = q ? rows[q - 1][4] : null; let j = e; if (was === null) j = -1; else while (j >= 0 && j > e - 12 && Math.abs(out[j].c - was) > 2) j--;
      if (was !== null && (j < 0 && Math.abs(out[0].o - was) > 2 || j === e - 12)) break;
      const l = out.slice(j + 1, e + 1), at = l.length > 4 ? l.map((_, i) => 9 + Math.floor(i * 6 / (l.length - 1))) : [9, 11, 13, 15]; l.forEach((b, i) => { b.d = rows[q][0]; b.t = at[i]; b.first = !i; }); e = j;
    }
    return out;
  }
  const when = (b, tf, i, n, long) => b.t ? long ? `${now.words.days(b.d, b.d)} ${b.t}:00` : `${b.t}:00` : !b.d ? long ? now.words.step(now.from + i + 1, now.all.length) : `${now.from + i + 1}` : long ? now.words.days(b.d, b.to) : `${b.d}`;
  function read(i) {
    const { bars, words, tf } = now, b = bars[i], up = b.c >= b.o, ch = b.c / b.o - 1;
    return `<b>${when(b, tf, i, bars.length, true)}</b><span class="${up ? 'up' : 'down'}">${ch >= 0 ? '+' : '−'}${Math.abs(ch * 100).toFixed(1)}%</span><i>${words.o} ${px(b.o)}</i><i>${words.h} ${px(b.h)}</i><i>${words.l} ${px(b.l)}</i><i>${words.c} ${px(b.c)}</i>`;
  }
  // MA5 and MA10: the average close of the last 5 and 10 candles. VWAP: the average price since the first candle, live chart only. There is no volume here, so every candle weighs the same
  function lines(all, tf) {
    let sum = 0, k = 0; const ma = (i, n) => i < n - 1 ? null : all.slice(i - n + 1, i + 1).reduce((a, b) => a + b.c, 0) / n;
    return all.map((b, i) => { let v = null; if (tf === 'live') { sum += (b.h + b.l + b.c) / 3; v = sum / ++k; } return { ...b, a: ma(i, 5), z: ma(i, 10), v }; });
  }
  // Your own purchases and sales, { p: price, cost: money, d: the owner's day, if it is known, won: only for a sale }, put on their candle. Not sure which candle: no mark
  function mark(all, tf, buys, sells) {
    const out = all.map(b => ({ ...b, buy: [], sell: [] }));
    const find = x => {
      if (tf !== 'live') return x.d ? out.findIndex(b => x.d >= b.d && x.d < b.d + LONG[tf]) : -1;
      for (let near = 0; near <= (x.near || 0); near++) for (let i = out.length - 1; i >= 0; i--) if (Math.abs(out[i].c - x.p) <= near) return i; // the last candle that closed at this price
      return out.length && out[0].o === x.p ? 0 : -1;
    };
    for (const [l, k] of [[buys, 'buy'], [sells, 'sell']]) for (const x of l) { const i = find(x); if (i >= 0) out[i][k].push(x); }
    return out;
  }
  const trend = b => b.a === null || b.z === null ? '' : b.a > b.z && b.c >= b.z ? 'up' : b.a < b.z && b.c <= b.z ? 'down' : 'flat';
  function legend(b, touched) { // one line, always, so the chart does not jump under the finger
if (touched && (b.buy.length || b.sell.length)) return `<p class="klines num">${[['B', b.buy], ['S', b.sell]].filter(x => x[1].length).map(([k, l]) => { const c = l.reduce((n, x) => n + x.cost, 0), n = l.reduce((n, x) => n + x.cost / x.p, 0); return `<span class="kdeal"><b class="k${k}">${k}</b> ${now.words.deal(c, c / n, k === 'S' ? l.reduce((n, x) => n + (x.won || 0), 0) : null, b.buy.length && b.sell.length)}</span>`; }).join('')}</p>`;
    const w = now.words, t = trend(b), one = (k, n, v) => v === null ? '' : `<i class="${k}">${n} ${px(v)}</i>`;
    return `<p class="klines num">${t ? `<b class="${t}">${t === 'up' ? '▲' : t === 'down' ? '▼' : '◆'} ${w[t]}</b>` : ''}${one('la', 'MA5', b.a)}${one('lz', 'MA10', b.z)}${one('lv', 'VWAP', b.v)}</p>`;
  }
  function cloud(bars, X, Y) { // green while the short line is above the long one, red while it is under it
    let up = '', dn = ''; const f = x => x.toFixed(1), add = (g, l) => { const d = 'M' + l.map(p => `${f(p[0])} ${f(p[1])}`).join('L') + 'Z'; if (g) up += d; else dn += d; };
    for (let i = 1; i < bars.length; i++) {
      const p = bars[i - 1], q = bars[i]; if (p.z === null || q.z === null) continue; const x0 = X(i - 1), x1 = X(i), d0 = p.a - p.z, d1 = q.a - q.z;
      if (d0 * d1 >= 0) add(d0 + d1 >= 0, [[x0, Y(p.a)], [x1, Y(q.a)], [x1, Y(q.z)], [x0, Y(p.z)]]);
      else { const m = d0 / (d0 - d1), c = [x0 + (x1 - x0) * m, Y(p.a + (q.a - p.a) * m)]; add(d0 > 0, [[x0, Y(p.a)], c, [x0, Y(p.z)]]); add(d1 > 0, [c, [x1, Y(q.a)], [x1, Y(q.z)]]); }
    }
    return `<path class="cu" d="${up}"/><path class="cd" d="${dn}"/>`;
  }
  const line = (bars, k, X, Y) => { let d = ''; bars.forEach((b, i) => { if (b[k] !== null) d += `${!d || bars[i - 1] && bars[i - 1][k] === null ? 'M' : 'L'}${X(i).toFixed(1)} ${Y(b[k]).toFixed(1)}`; }); return d; };
  function nice(lo, hi) { const raw = (hi - lo) / 4 || 1, p = 10 ** Math.floor(Math.log10(raw)), s = [1, 2, 2.5, 5, 10].map(x => x * p).find(x => x >= raw), out = []; for (let v = Math.ceil(lo / s) * s; v <= hi; v += s) out.push(v); return out; }
  // The frame. draw() fills it, and fills it again while you drag
  function html(all, tf, words, wide, mine = {}) {
    if (!all.length) { now = null; return ''; } const key = (mine.key || '') + tf; if (at.key !== key) at = { key, off: 0, sel: undefined };
    now = { all: lines(mark(all, tf, mine.buys || [], mine.sells || []), tf), words, tf, avg: mine.avg || 0, wide, most: tf === 'live' && all.some(b => b.t) ? wide ? 32 : 20 : wide ? 64 : 40 };
    const inner = draw(), k = at.sel === undefined ? -1 : at.sel - now.from, held = k >= 0 && k < now.bars.length, i = held ? k : now.bars.length - 1; // the page was drawn again: the candle you were reading stays
    return `<div class="kline"><div class="kinfo"><p class="kread num">${read(i)}</p>${legend(now.bars[i], held)}</div><svg viewBox="0 0 ${now.W} ${now.H}" role="img" tabindex="0" aria-label="${words.label}">${held ? inner.replace('class="kx" d="M-9', `class="kx" d="M${((i + .5) * now.slot + 2).toFixed(1)}`) : inner}</svg></div>`;
  }
  // Under the hour chart: a line where each day begins, the hours, and the day below them
  function dayLine(bars, X, slot, W, H, T, f) {
    const l = []; bars.forEach((b, i) => { const g = l[l.length - 1]; if (g && g.d === (b.d || 0)) g.z = i; else l.push({ d: b.d || 0, a: i, z: i, first: b.first }); }); let end = -9, dayEnd = -9;
    return l.map(g => { if (!g.d) return ''; const x = X(g.a) - slot / 2, x1 = Math.min(W, X(g.z) + slot / 2), w = x1 - x, one = bars[g.a].t + ':00', two = bars[g.z].t + ':00', name = now.words.day(g.d), nw = [...name].reduce((n, c) => n + (c.charCodeAt(0) > 255 ? 11.5 : 6.6), 0); let out = g.a && g.first ? `<path class="kday" d="M${f(x)} ${T - 6}V${H - 12}"/>` : '';
      if (x + 3 > end + 3) { out += `<text class="kt" x="${f(x + 3)}" y="${H - 25}">${one}</text>`; end = x + 3 + one.length * 6.4; }
      if (g.z > g.a && x1 - two.length * 6.4 - 2 > end + 5) { out += `<text class="kt" x="${f(x1 - 3)}" y="${H - 25}" text-anchor="end">${two}</text>`; end = x1 - 3; }
      if (x + 3 > dayEnd + 4 && x + 3 + nw < W + 40) { out += `<text class="kt kd" x="${f(x + 3)}" y="${H - 10}">${name}</text>`; dayEnd = x + 3 + nw; }
      return out; }).join('');
  }
  function draw() {
    const { all, tf, words, wide, most } = now, W = wide ? 640 : 360, H = (wide ? 314 : 254) + (tf === 'live' && all.some(b => b.t) ? 14 : 0), R = wide ? 62 : 56, timed = tf === 'live' && all.some(b => b.t), B = timed ? 40 : 26, T = 12; at.off = Math.max(0, Math.min(all.length - most, at.off)); if (all.length <= most) at.off = 0;
    const from = Math.max(0, all.length - most - at.off), bars = all.slice(from, from + most), n = bars.length; Object.assign(now, { bars, from, H });
    const mid = bars.flatMap(b => [b.a, b.z]).filter(x => x !== null); let lo = Math.min(...bars.map(b => b.l), ...mid), hi = Math.max(...bars.map(b => b.h), ...mid); const avg = now.avg, span = hi - lo || hi * .04, lo0 = lo, hi0 = hi, fits = v => v && v > lo0 - span * .15 && v < hi0 + span * .15, take = v => { lo = Math.min(lo, v); hi = Math.max(hi, v); }; // only the candles set the scale: a cost or a VWAP far away would flatten them
    const near = fits(avg), vs = bars.map(b => b.v).filter(v => v !== null), vnear = vs.length && vs.every(fits); if (near) take(avg); if (vnear) vs.forEach(take);
    const pad = (hi - lo) * .07 || hi * .02; lo = Math.max(0, lo - pad - (bars.some(b => b.buy.length) ? (hi - lo) * .1 : 0)); hi += pad + (bars.some(b => b.sell.length) ? (hi - lo) * .08 : 0);
    const Y = p => T + (1 - (p - lo) / (hi - lo)) * (H - T - B), slot = Math.min(wide ? 26 : 20, (W - R) / Math.max(n, 1)), X = i => (i + .5) * slot + 2, w = Math.max(2.5, slot * .64), last = all[all.length - 1], ly = Math.max(T, Math.min(H - B, Y(last.c))), f = x => x.toFixed(1); Object.assign(now, { slot, W, R });
    const grid = nice(lo, hi).map(v => `<path class="kg" d="M0 ${f(Y(v))}H${W - R}"/>${Math.abs(Y(v) - ly) > 13 && Y(v) > 9 && Y(v) < H - B - 2 ? `<text class="kt" x="${W - R + 6}" y="${f(Y(v) + 4)}">${px(v)}</text>` : ''}`).join('');
    const gap = Math.max(1, Math.ceil((wide ? 62 : 54) / slot)), labels = timed ? dayLine(bars, X, slot, W - R, H, T, f) : bars.map((b, i) => { if (i % gap || X(i) + 24 > W - R && i) return ''; return `<text class="kt" x="${f(Math.max(i ? 0 : 2, X(i) - (i ? 9 : 5)))}" y="${H - 10}">${when(b, tf, i, n)}</text>`; }).join('');
    const c = bars.map((b, i) => { const k = b.c >= b.o ? 'up' : 'dn', a = Y(Math.max(b.o, b.c)), z = Y(Math.min(b.o, b.c)); return `<path class="${k}" d="M${f(X(i))} ${f(Y(b.h))}V${f(Y(b.l))}"/><rect class="${k}" x="${f(X(i) - w / 2)}" y="${f(z - a < 2 ? a - 1 : a)}" width="${f(w)}" height="${f(Math.max(2, z - a))}" rx=".6"/>`; }).join('');
    const dots = bars.map((b, i) => { const x = X(i), dot = (y, k, tip) => `<path class="k${k}" d="${tip}"/><circle class="k${k}" cx="${f(x)}" cy="${f(y)}" r="7.5"/><text class="k${k}t" x="${f(x)}" y="${f(y + 3.6)}">${k}</text>`, low = Math.min(H - B - 9, Y(b.l) + 13), high = Math.max(9, Y(b.h) - 13);
      return (b.buy.length ? dot(low, 'B', `M${f(x)} ${f(low - 11)}l4 5h-8z`) : '') + (b.sell.length ? dot(high, 'S', `M${f(x)} ${f(high + 11)}l4 -5h-8z`) : ''); }).join(''); // bought under the candle, sold above it
    const cw = String(words.cost).length * (/[a-z]/i.test(words.cost) ? 6 : 11.5) + px(avg).length * 6.6 + 14, under = avg < lo, cy = near ? Y(avg) : under ? H - B - 10 : T + 9, cost = avg && !near ? `<rect class="kcb" x="3" y="${f(cy - 9)}" width="${f(cw + 13)}" height="18" rx="3"/><text class="kct" x="8" y="${f(cy + 4)}">${words.cost} ${px(avg)} ${under ? '↓' : '↑'}</text>` : near ? `<path class="kc" d="M0 ${f(cy)}H${W - R}"/><rect class="kcb" x="3" y="${f(cy - 9)}" width="${f(cw)}" height="18" rx="3"/><text class="kct" x="8" y="${f(cy + 4)}">${words.cost} ${px(avg)}</text>` : '';
    // More on the left or right: a bar shows where you are, one button goes to your older purchase, one back to today
    const len = W - R - 4, bar = all.length > most ? `<rect class="kbar" x="2" y="${H - 5}" width="${len}" height="3" rx="1.5"/><rect class="kthumb" x="${f(2 + len * from / all.length)}" y="${H - 5}" width="${f(len * n / all.length)}" height="3" rx="1.5"/>` : '', older = all.slice(0, from).map((b, i) => b.buy.length || b.sell.length ? i : -1).filter(i => i >= 0).pop(), sign = older === undefined ? '' : '‹ ' + (all[older].buy.length ? 'B' : 'S');
    const go = (x, w, to, word) => `<g class="kgo" data-to="${to}"><rect x="${x}" y="${H - B - 24}" width="${w}" height="20" rx="10"/><text x="${x + w / 2}" y="${H - B - 10}">${word}</text></g>`, wide2 = t => 18 + [...t].reduce((a, c) => a + (c.charCodeAt(0) > 255 ? 11.5 : 6.3), 0);
    const back = older === undefined ? '' : go(5, wide2(sign), older, sign).replace('class="kgo"', `class="kgo"${near && Math.abs(cy - (H - B - 14)) < 22 ? ` transform="translate(0 ${f(cy - H + B - 10)})"` : ''}`), end = at.off ? go(W - R - wide2(words.now) - 4, wide2(words.now), 'end', words.now) : '';
    return `${grid}${cloud(bars, X, Y)}<path class="kl" d="M0 ${f(ly)}H${W - R}"/>${c}<path class="kn lz" d="${line(bars, 'z', X, Y)}"/><path class="kn la" d="${line(bars, 'a', X, Y)}"/>${vnear ? `<path class="kn lv" d="${line(bars, 'v', X, Y)}"/>` : ''}${cost}${dots}<path class="kx" d="M-9 ${T - 6}V${H - B}"/><rect class="ktag ${last.c >= last.o ? 'up' : 'dn'}" x="${W - R + 1}" y="${f(ly - 10)}" width="${R - 2}" height="20" rx="3"/><text class="klast" x="${W - R + 6}" y="${f(ly + 4.5)}">${px(last.c)}</text>${labels}${bar}${back}${end}`;
  }
  const show = (svg, i, touched) => { svg.parentNode.querySelector('.kinfo').innerHTML = `<p class="kread num">${read(i)}</p>${legend(now.bars[i], touched)}`; };
  const cross = (svg, i) => { const x = svg.querySelector('.kx'); if (x) x.setAttribute('d', x.getAttribute('d').replace(/^M[-\d.]+/, 'M' + (i < 0 ? '-9' : ((i + .5) * now.slot + 2).toFixed(1)))); };
  const clear = svg => { at.sel = undefined; show(svg, now.bars.length - 1); cross(svg, -1); };
  // The same chart with a newer last candle: the finger, the place and the candle being read stay as they are
  function update(svg, all, mine) {
    if (!svg || !now || !all.length) return; const back = at.off && all.length > now.all.length ? all.length - now.all.length : 0, sel = at.sel; at.off += back;
    now.all = lines(mark(all, now.tf, mine.buys || [], mine.sells || []), now.tf); now.avg = mine.avg || 0; svg.innerHTML = draw(); const i = sel === undefined ? -1 : sel - now.from; if (i >= 0 && i < now.bars.length) { show(svg, i, true); cross(svg, i); at.sel = sel; } else clear(svg);
  }
  const redraw = svg => { svg.innerHTML = draw(); clear(svg); };
  function point(svg, x) { const r = svg.getBoundingClientRect(), i = Math.max(0, Math.min(now.bars.length - 1, Math.floor(((x - r.left) / r.width * now.W - 2) / now.slot))); show(svg, i, true); cross(svg, i); at.sel = now.from + i; }
  // One finger: sideways pulls the chart, a tap or a hold reads a candle. A mouse reads by itself and pulls while pressed
  let g = null; const on = e => now && e.target.closest ? e.target.closest('.kline:not(.iday) svg') : null;
  document.addEventListener('pointerdown', e => {
    const svg = on(e); if (!svg || !e.isPrimary || e.button) return; const to = e.target.closest('.kgo');
    if (to) { at.off = to.dataset.to === 'end' ? 0 : now.all.length - Math.round(now.most / 2) - +to.dataset.to; redraw(svg); if (to.dataset.to !== 'end') { const i = +to.dataset.to - now.from; show(svg, i, true); cross(svg, i); } return; }
    g = { svg, id: e.pointerId, x: e.clientX, off: at.off, mode: '', hold: setTimeout(() => { if (g && !g.mode) { g.mode = 'read'; point(svg, g.last); } }, 220), last: e.clientX }; try { svg.setPointerCapture(e.pointerId); } catch (x) { /* gone already */ }
  });
  document.addEventListener('pointermove', e => {
    if (!g || e.pointerId !== g.id) { const svg = on(e); if (svg && e.pointerType === 'mouse') point(svg, e.clientX); return; }
    if (!g.svg.isConnected) return stop(); g.last = e.clientX; const d = e.clientX - g.x; if (!g.mode && Math.abs(d) > 6) { g.mode = now.all.length > now.most ? 'pull' : 'read'; clearTimeout(g.hold); }
    if (g.mode === 'read') return point(g.svg, e.clientX); if (g.mode !== 'pull') return;
    const was = at.off; at.off = g.off + Math.round(d / (g.svg.getBoundingClientRect().width / now.W * now.slot)); at.off = Math.max(0, Math.min(now.all.length - now.most, at.off)); if (at.off !== was) redraw(g.svg);
  });
  function stop() { if (g) clearTimeout(g.hold); g = null; }
  document.addEventListener('pointerup', e => { if (g && e.pointerId === g.id) { if (!g.mode && g.svg.isConnected) point(g.svg, e.clientX); stop(); } });
  document.addEventListener('pointercancel', e => { if (g && e.pointerId === g.id) stop(); });
  document.addEventListener('pointerout', e => { const svg = on(e); if (svg && !g && e.pointerType === 'mouse' && !(e.relatedTarget && svg.contains(e.relatedTarget))) clear(svg); });
  let roll = 0; document.addEventListener('wheel', e => { const svg = on(e), d = e.shiftKey ? e.deltaY : e.deltaX; if (!svg || !d || !e.shiftKey && Math.abs(e.deltaX) <= Math.abs(e.deltaY) || now.all.length <= now.most) return; e.preventDefault(); roll += d; const n = Math.trunc(roll / 12); if (n) { roll -= n * 12; at.off -= n; redraw(svg); } }, { passive: false });
  document.addEventListener('keydown', e => { const svg = on(e), by = { ArrowLeft: 5, ArrowRight: -5 }[e.key]; if (!svg || !by || now.all.length <= now.most) return; e.preventDefault(); e.stopPropagation(); at.off += by; redraw(svg); }, true);
  return { html, update, merge, steps, hours, get held() { return !!g; } };
})();
