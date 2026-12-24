/* The price chart of the player market: candles with a price scale and a time line. Touch or point at it to read one candle. */
const Kline = (() => {
  let now = null; // the chart on the screen: { bars, words, tf }
  const two = n => String(n).padStart(2, '0'), px = c => (c / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  // Rows of 30 minutes, [seconds, open, high, low, close], put together as days, weeks (from Monday) or months in the time of this device
  function merge(rows, tf) {
    const out = [];
    for (const r of rows) {
      const [t, o, h, l, c] = r.map(Number), d = new Date(t * 1000);
      if (tf !== 'm30') d.setHours(0, 0, 0, 0); if (tf === 'week') d.setDate(d.getDate() - (d.getDay() + 6) % 7); if (tf === 'month') d.setDate(1);
      const at = +d, last = out[out.length - 1]; if (last && last.t === at) { last.h = Math.max(last.h, h); last.l = Math.min(last.l, l); last.c = c; } else out.push({ t: at, o, h, l, c });
    }
    return out;
  }
  const steps = k => k.slice(1).map((c, i) => ({ t: 0, o: +k[i], h: Math.max(+k[i], +c), l: Math.min(+k[i], +c), c: +c })); // every change of price, without a time
  const day = d => `${d.getDate()}/${d.getMonth() + 1}`;
  function when(b, tf, i, n, long) {
    if (!b.t) return long ? now.words.step(i + 1, n) : `${i + 1}`; const d = new Date(b.t);
    return tf === 'month' ? `${d.getMonth() + 1}/${d.getFullYear()}` : tf === 'm30' ? (long ? `${day(d)} ` : '') + `${two(d.getHours())}:${two(d.getMinutes())}` : day(d) + (long && tf === 'week' ? now.words.from : '');
  }
  function read(i) {
    const { bars, words, tf } = now, b = bars[i], up = b.c >= b.o, ch = b.c / b.o - 1;
    return `<b>${when(b, tf, i, bars.length, true)}</b><span class="${up ? 'up' : 'down'}">${ch >= 0 ? '+' : '−'}${Math.abs(ch * 100).toFixed(1)}%</span><i>${words.o} ${px(b.o)}</i><i>${words.h} ${px(b.h)}</i><i>${words.l} ${px(b.l)}</i><i>${words.c} ${px(b.c)}</i>`;
  }
  // MA5 and MA10: the average close of the last 5 and 10 candles. VWAP: the average price since midnight, 30-minute chart only. There is no volume here, so every candle weighs the same
  function lines(all, tf) {
    let day = '', sum = 0, k = 0; const ma = (i, n) => i < n - 1 ? null : all.slice(i - n + 1, i + 1).reduce((a, b) => a + b.c, 0) / n;
    return all.map((b, i) => { let v = null; if (tf === 'm30') { const d = new Date(b.t).toDateString(); if (d !== day) { day = d; sum = k = 0; } sum += (b.h + b.l + b.c) / 3; v = sum / ++k; } return { ...b, a: ma(i, 5), z: ma(i, 10), v, fresh: tf === 'm30' && k === 1 }; });
  }
  const trend = b => b.a === null || b.z === null ? '' : b.a > b.z && b.c >= b.z ? 'up' : b.a < b.z && b.c <= b.z ? 'down' : 'flat';
  function legend(b) {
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
  const line = (bars, k, X, Y, cut) => { let d = ''; bars.forEach((b, i) => { if (b[k] !== null) d += `${!d || cut && b.fresh || bars[i - 1] && bars[i - 1][k] === null ? 'M' : 'L'}${X(i).toFixed(1)} ${Y(b[k]).toFixed(1)}`; }); return d; };
  function nice(lo, hi) { const raw = (hi - lo) / 4 || 1, p = 10 ** Math.floor(Math.log10(raw)), s = [1, 2, 2.5, 5, 10].map(x => x * p).find(x => x >= raw), out = []; for (let v = Math.ceil(lo / s) * s; v <= hi; v += s) out.push(v); return out; }
  function html(all, tf, words, wide) {
    const W = wide ? 640 : 360, H = wide ? 310 : 250, R = wide ? 62 : 56, B = 22, T = 12, most = wide ? 64 : 40, bars = lines(all, tf).slice(-most), n = bars.length; now = { bars, words, tf }; if (!n) return '';
    const mid = bars.flatMap(b => [b.a, b.z, b.v]).filter(x => x !== null); let lo = Math.min(...bars.map(b => b.l), ...mid), hi = Math.max(...bars.map(b => b.h), ...mid); const pad = (hi - lo) * .07 || hi * .02; lo = Math.max(0, lo - pad); hi += pad;
    const Y = p => T + (1 - (p - lo) / (hi - lo)) * (H - T - B), slot = Math.min(wide ? 26 : 20, (W - R) / Math.max(n, 1)), X = i => (i + .5) * slot + 2, w = Math.max(2.5, slot * .64), last = bars[n - 1], ly = Y(last.c), f = x => x.toFixed(1); Object.assign(now, { slot, W, R });
    const grid = nice(lo, hi).map(v => `<path class="kg" d="M0 ${f(Y(v))}H${W - R}"/>${Math.abs(Y(v) - ly) > 13 && Y(v) > 9 && Y(v) < H - B - 2 ? `<text class="kt" x="${W - R + 6}" y="${f(Y(v) + 4)}">${px(v)}</text>` : ''}`).join('');
    const gap = Math.max(1, Math.ceil((wide ? 62 : 54) / slot)), labels = bars.map((b, i) => { if (i % gap || X(i) + 24 > W - R && i) return ''; const s = when(b, tf, i, n), d = tf === 'm30' && (!i || new Date(bars[i - gap] ? bars[i - gap].t : 0).getDate() !== new Date(b.t).getDate()); return `<text class="kt" x="${f(Math.max(i ? 0 : 2, X(i) - (i ? 13 : 8)))}" y="${H - 6}">${d ? day(new Date(b.t)) : s}</text>`; }).join('');
    const c = bars.map((b, i) => { const k = b.c >= b.o ? 'up' : 'dn', a = Y(Math.max(b.o, b.c)), z = Y(Math.min(b.o, b.c)); return `<path class="${k}" d="M${f(X(i))} ${f(Y(b.h))}V${f(Y(b.l))}"/><rect class="${k}" x="${f(X(i) - w / 2)}" y="${f(z - a < 2 ? a - 1 : a)}" width="${f(w)}" height="${f(Math.max(2, z - a))}" rx=".6"/>`; }).join('');
    return `<div class="kline"><div class="kinfo"><p class="kread num">${read(n - 1)}</p>${legend(last)}</div><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${words.label}">${grid}${cloud(bars, X, Y)}<path class="kl" d="M0 ${f(ly)}H${W - R}"/>${c}<path class="kn lz" d="${line(bars, 'z', X, Y)}"/><path class="kn la" d="${line(bars, 'a', X, Y)}"/><path class="kn lv" d="${line(bars, 'v', X, Y, true)}"/><path class="kx" d="M-9 ${T - 6}V${H - B}"/><rect class="ktag ${last.c >= last.o ? 'up' : 'dn'}" x="${W - R + 1}" y="${f(ly - 10)}" width="${R - 2}" height="20" rx="3"/><text class="klast" x="${W - R + 6}" y="${f(ly + 4.5)}">${px(last.c)}</text>${labels}</svg></div>`;
  }
  const show = (svg, i) => { svg.parentNode.querySelector('.kinfo').innerHTML = `<p class="kread num">${read(i)}</p>${legend(now.bars[i])}`; };
  function point(e) {
    const svg = e.target.closest && e.target.closest('.kline svg'); if (!svg || !now) return; const r = svg.getBoundingClientRect(), i = Math.max(0, Math.min(now.bars.length - 1, Math.floor(((e.clientX - r.left) / r.width * now.W - 2) / now.slot)));
    show(svg, i); const x = svg.querySelector('.kx'); x.setAttribute('d', x.getAttribute('d').replace(/^M[-\d.]+/, 'M' + ((i + .5) * now.slot + 2).toFixed(1)));
  }
  document.addEventListener('pointerdown', point); document.addEventListener('pointermove', point);
  document.addEventListener('pointerout', e => { const svg = e.target.closest && e.target.closest('.kline svg'); if (!svg || !now || e.relatedTarget && svg.contains(e.relatedTarget)) return; show(svg, now.bars.length - 1); const x = svg.querySelector('.kx'); x.setAttribute('d', x.getAttribute('d').replace(/^M[-\d.]+/, 'M-9')); });
  return { html, merge, steps };
})();
