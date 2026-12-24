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
  function nice(lo, hi) { const raw = (hi - lo) / 4 || 1, p = 10 ** Math.floor(Math.log10(raw)), s = [1, 2, 2.5, 5, 10].map(x => x * p).find(x => x >= raw), out = []; for (let v = Math.ceil(lo / s) * s; v <= hi; v += s) out.push(v); return out; }
  function html(all, tf, words, wide) {
    const W = wide ? 640 : 360, H = wide ? 300 : 236, R = wide ? 62 : 56, B = 22, T = 12, most = wide ? 64 : 40, bars = all.slice(-most), n = bars.length; now = { bars, words, tf }; if (!n) return '';
    let lo = Math.min(...bars.map(b => b.l)), hi = Math.max(...bars.map(b => b.h)); const pad = (hi - lo) * .07 || hi * .02; lo = Math.max(0, lo - pad); hi += pad;
    const Y = p => T + (1 - (p - lo) / (hi - lo)) * (H - T - B), slot = Math.min(wide ? 26 : 20, (W - R) / Math.max(n, 1)), X = i => (i + .5) * slot + 2, w = Math.max(2.5, slot * .64), last = bars[n - 1], ly = Y(last.c), f = x => x.toFixed(1); Object.assign(now, { slot, W, R });
    const grid = nice(lo, hi).map(v => `<path class="kg" d="M0 ${f(Y(v))}H${W - R}"/>${Math.abs(Y(v) - ly) > 13 && Y(v) > 9 && Y(v) < H - B - 2 ? `<text class="kt" x="${W - R + 6}" y="${f(Y(v) + 4)}">${px(v)}</text>` : ''}`).join('');
    const gap = Math.max(1, Math.ceil((wide ? 62 : 54) / slot)), labels = bars.map((b, i) => { if (i % gap || X(i) + 24 > W - R && i) return ''; const s = when(b, tf, i, n), d = tf === 'm30' && (!i || new Date(bars[i - gap] ? bars[i - gap].t : 0).getDate() !== new Date(b.t).getDate()); return `<text class="kt" x="${f(Math.max(i ? 0 : 2, X(i) - (i ? 13 : 8)))}" y="${H - 6}">${d ? day(new Date(b.t)) : s}</text>`; }).join('');
    const c = bars.map((b, i) => { const k = b.c >= b.o ? 'up' : 'dn', a = Y(Math.max(b.o, b.c)), z = Y(Math.min(b.o, b.c)); return `<path class="${k}" d="M${f(X(i))} ${f(Y(b.h))}V${f(Y(b.l))}"/><rect class="${k}" x="${f(X(i) - w / 2)}" y="${f(z - a < 2 ? a - 1 : a)}" width="${f(w)}" height="${f(Math.max(2, z - a))}" rx=".6"/>`; }).join('');
    return `<div class="kline"><p class="kread num" aria-live="off">${read(n - 1)}</p><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${words.label}">${grid}<path class="kl" d="M0 ${f(ly)}H${W - R}"/>${c}<path class="kx" d="M-9 ${T - 6}V${H - B}"/><rect class="ktag ${last.c >= last.o ? 'up' : 'dn'}" x="${W - R + 1}" y="${f(ly - 10)}" width="${R - 2}" height="20" rx="3"/><text class="klast" x="${W - R + 6}" y="${f(ly + 4.5)}">${px(last.c)}</text>${labels}</svg></div>`;
  }
  function point(e) {
    const svg = e.target.closest && e.target.closest('.kline svg'); if (!svg || !now) return; const r = svg.getBoundingClientRect(), i = Math.max(0, Math.min(now.bars.length - 1, Math.floor(((e.clientX - r.left) / r.width * now.W - 2) / now.slot)));
    svg.parentNode.querySelector('.kread').innerHTML = read(i); const x = svg.querySelector('.kx'); x.setAttribute('d', x.getAttribute('d').replace(/^M[-\d.]+/, 'M' + ((i + .5) * now.slot + 2).toFixed(1)));
  }
  document.addEventListener('pointerdown', point); document.addEventListener('pointermove', point);
  document.addEventListener('pointerout', e => { const svg = e.target.closest && e.target.closest('.kline svg'); if (!svg || !now || e.relatedTarget && svg.contains(e.relatedTarget)) return; svg.parentNode.querySelector('.kread').innerHTML = read(now.bars.length - 1); const x = svg.querySelector('.kx'); x.setAttribute('d', x.getAttribute('d').replace(/^M[-\d.]+/, 'M-9')); });
  return { html, merge, steps };
})();
