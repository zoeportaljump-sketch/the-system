/* The division of a listed fund: the share price decides, never the size of the company. Every share starts at $100.
   The badges are casino chips, because that is where the name blue chip comes from. Prices in cents. */
const Ranks = (() => {
  const LIST = ['new', 'penny', 'small', 'mid', 'blue', 'king'], FROM = { penny: 0, small: 5000, mid: 20000, blue: 100000 }, PLACE = 5, TOP = 10;
  const INK = { new: ['#7f8aa3', '#cfd6e4', '#5c667d'], penny: ['#6b5a4c', '#a08c78', '#493c32'], small: ['#a4653a', '#eab98f', '#6f3f1f'], mid: ['#8d98a8', '#f2f5f9', '#5b6675'], blue: ['#2456c4', '#dfe9ff', '#173a8a'], king: ['#15161c', '#ffd93b', '#000'] };
  const of = (price, rounds, top = true) => rounds < PLACE ? 'new' : price < FROM.small ? 'penny' : price < FROM.mid ? 'small' : price < FROM.blue || !top ? 'mid' : 'blue';
  // Blue chip has ten seats: the ten dearest shares of the market, and none under its line. Dearest first
  const tops = funds => (funds || []).filter(f => of(+f.price, f.rounds) === 'blue').sort((a, b) => b.price - a.price || b.rounds - a.rounds || (a.id < b.id ? -1 : 1)).slice(0, TOP);
  // The king is the dearest blue chip of all. Only one, and nobody when there is no blue chip
  const king = funds => tops(funds)[0] || null;
  // The next step up and the edge below, and how far between them
  const road = (k, price) => { const i = ['penny', 'small', 'mid', 'blue'].indexOf(k); if (i < 0) return null; const up = ['small', 'mid', 'blue'][i], lo = FROM[['penny', 'small', 'mid', 'blue'][i]], hi = up ? FROM[up] : null; return { up, lo, hi, at: hi ? Math.max(0, Math.min(1, (price - lo) / (hi - lo))) : 1 }; };
  let uid = 0;
  function chip(k, size = 54, played = 0) {
    const [a, b, c] = INK[k], id = 'rk' + uid++, gold = '#e9b93a', rim = k === 'blue' || k === 'king' ? gold : b; let o = '';
    const wing = (n, col) => { let w = ''; for (let i = 0; i < n; i++) { const y = 66 + i * 13, l = 30 - i * 5; w += `<path d="M24 ${y}Q${8 - l * .4} ${y - 10} ${2 - l * .35} ${y - 24 + i * 4}Q14 ${y - 13 + i * 2} 30 ${y - 9}z" fill="${col}"/>`; } return w + `<g transform="matrix(-1 0 0 1 120 0)">${w}</g>`; };
    if (k === 'mid') o += wing(2, '#aab4c2'); if (k === 'blue') o += wing(3, gold); if (k === 'king') o += wing(4, '#ffd93b');
    o += `<defs><linearGradient id="${id}" x2="1" y2="1"><stop stop-color="${b}"/><stop offset=".5" stop-color="${a}"/><stop offset="1" stop-color="${c}"/></linearGradient><clipPath id="${id}k"><circle cx="60" cy="62" r="38"/></clipPath></defs><ellipse cx="60" cy="106" rx="30" ry="5" opacity=".16"/><circle cx="60" cy="65" r="38" fill="${c}"/><circle cx="60" cy="62" r="38" fill="${a}"/><g clip-path="url(#${id}k)">${[0, 1, 2, 3, 4, 5, 6, 7].map(i => `<path d="M54 22h12l-2.500 14h-7z" fill="${rim}" transform="rotate(${i * 45} 60 62)"/>`).join('')}</g><circle cx="60" cy="62" r="38" fill="none" stroke="${rim}" stroke-width="2.500"/><circle cx="60" cy="62" r="25" fill="url(#${id})" stroke="${rim}" stroke-width="2.500"/>`;
    const L = d => `<path d="${d}" fill="none" stroke="#fff" stroke-width="4.500" stroke-linecap="round" stroke-linejoin="round"/>`; if (k !== 'king') o += `<circle cx="60" cy="62" r="23.500" fill="${c}" opacity=".45"/>`;
    if (k === 'new') o += [0, 1, 2, 3, 4].map(i => `<circle cx="${(60 + 13 * Math.sin(i * 1.2566)).toFixed(1)}" cy="${(62 - 13 * Math.cos(i * 1.2566)).toFixed(1)}" r="4.200" fill="${i < played ? '#fff' : 'none'}" stroke="#fff" stroke-width="2"/>`).join('');
    if (k === 'penny') o += L('M47 53l9 9 5-5 11 14') + L('M72 62v9h-9') + '<path d="M74 27l-7 12 6 4-5 9" fill="none" stroke="#2b221b" stroke-width="3"/>'; if (k === 'small') o += L('M46 68l9-8 7 5 12-13'); if (k === 'mid') o += L('M46 70l8-9 7 5 13-16') + L('M65 50h9v9');
    if (k === 'blue') o += '<path d="M60 44l5.300 11 12 1.600-8.800 8.300 2.200 12L60 71l-10.700 5.900 2.200-12-8.800-8.300 12-1.600z" fill="#fff"/>';
    if (k === 'king') o += '<circle cx="60" cy="62" r="23.500" fill="#15161c"/><path d="M60 46l5 10 11 1.500-8 7.500 2 11-10-5.500L50 76l2-11-8-7.500L55 56z" fill="#ffd93b"/><path d="M40 28l-4-20 13 9L60 2l11 15 13-9-4 20z" fill="#ffd93b" stroke="#8a6200" stroke-width="2" stroke-linejoin="round"/><circle cx="60" cy="19" r="3.500" fill="#d3273e"/><circle cx="47" cy="22" r="2.500" fill="#2f66d8"/><circle cx="73" cy="22" r="2.500" fill="#2f66d8"/>';
    return `<svg class="rkchip" width="${size}" height="${Math.round(size * 120 / 148)}" viewBox="-14 -4 148 120" aria-hidden="true">${o}</svg>`;
  }
  return { LIST, FROM, PLACE, TOP, of, tops, king, road, chip };
})();
