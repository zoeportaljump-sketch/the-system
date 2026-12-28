/* The AUR gold shop: the desk where you buy and sell gold. It is the AUR stock at the price of today, the same as on the computer, but this shop is open in the daytime too.
   What it is for: AUR mostly rises when the rest of the market falls. The lottery is only a small desk in the corner (js/lotto.js). */
const Gold = X => { // X: { E, s, usd, price, pct, tr, share, spark, after, cashIn, root, isOpen, reopen }
  const LANG = window.SG_LANG || 'yue', L = (en, yue, tw, cn) => ({ en, yue, tw, cn })[LANG], st = { part: 25 };
  const held = () => X.s().pos.AUR, most = () => X.E.maxAdd(X.s(), 'AUR', 1), px = () => X.s().price.AUR, cls = v => v > 0 ? 'up' : v < 0 ? 'down' : '';
  // Your own pile, ten bars at most: one for every 2% of what you own
  const bar = (x, y, on) => `<g transform="translate(${x} ${y})"${on ? '' : ' class="no"'}><path d="M8 0h36l8 20H0z" fill="${on ? '#f5b52e' : 'none'}"/><path d="M8 0h36l3 7H5z" fill="${on ? '#ffe39a' : 'none'}"/><path d="M8 0h36l8 20H0z" class="ol"/></g>`;
  const pile = n => { const spots = []; for (let r = 0; r < 4; r++) for (let i = 0; i < 4 - r; i++) spots.push([10 + r * 28 + i * 56, 72 - r * 23]); return `<svg class="pile" viewBox="0 0 240 96" aria-hidden="true">${spots.map(([x, y], i) => bar(x, y, i < n)).join('')}</svg>`; };
  const row = (name, v) => `<div class="gr"><span>${name}</span><i><em class="${v < 0 ? 'dn' : 'up'}" style="--w:${Math.abs(v) / 14 * 50}%"></em></i><b class="${v < 0 ? 'down' : 'up'}">${v > 0 ? '+' : '−'}${Math.abs(v)}%</b></div>`;
  function html() {
    const s = X.s(), p = held(), own = p && p.qty > 0 ? X.E.posValue(s, 'AUR') : 0, part = own / Math.max(1, X.E.worth(s)), n = own ? Math.max(1, Math.min(10, Math.round(part * 50))) : 0, c = X.E.climate(s), bear = c.k === 'bear', h = s.hist.AUR, was = h[h.length - 2] || h[0], can = most(), cents = can * px(), k = Math.max(1, Math.floor(can * st.part / 100)), gain = p ? own - p.cost : 0;
    const no = X.E.canTrade(s) ? X.tr(X.E.canTrade(s)) : p && p.qty < 0 ? L('Close your AUR short first, on the computer.', '你沽緊 AUR，去電腦平倉先。', '你正在放空 AUR，先到電腦平倉。', '你正在做空 AUR，先到电脑平仓。') : can < 1 ? L('Not enough cash, or at your limit.', '現金唔夠，或者已經買到上限。', '現金不夠，或已達上限。', '现金不够，或已达上限。') : '';
    return `<div class="goldshop"><header><div><h2>${L('AUR Gold', 'AUR 金舖', 'AUR 金店', 'AUR 金店')}</h2><p class="num"><b>${X.price(px())}</b> <span class="${cls(px() - was)}">${X.pct(was, px())}</span></p></div>${X.spark(h)}</header>
      <section class="goldmine">${pile(n)}<div><small>${L('Your gold', '你啲金', '你的黃金', '你的黄金')}</small><b class="num">${X.usd(own)}</b><small class="num">${own ? `${(part * 100).toFixed(1)}% ${L('of your worth', '身家', '身家', '身家')} · <span class="${cls(gain)}">${gain > 0 ? '+' : gain < 0 ? '−' : ''}${X.usd(Math.abs(gain))}</span>` : L('None yet', '未有', '還沒有', '还没有')}</small></div></section>
      <section class="goldwhy${bear ? ' now' : ''}"><h3>${bear ? L(`Bear market, day ${c.day}. This is what gold is for.`, `熊市第 ${c.day} 日，而家正正需要金`, `熊市第 ${c.day} 天，現在正需要黃金`, `熊市第 ${c.day} 天，现在正需要黄金`) : L('Your shield for a bear market', '熊市嘅保險', '熊市的保險', '熊市的保险')}</h3>${row(L('Index', '大市', '大盤', '大盘'), -11)}${row('AUR', 14)}
        <p>${L('The middle result of a bear market in test runs. AUR rose in 3 of 4. In a bull market it mostly falls about 5%.', '一次熊市嘅中位數，模擬計出嚟。4 次有 3 次 AUR 會升。牛市就多數跌 5% 左右。', '一次熊市的中位數，模擬得出。4 次有 3 次 AUR 上漲。牛市則多半跌 5% 左右。', '一次熊市的中位数，模拟得出。4 次有 3 次 AUR 上涨。牛市则多半跌 5% 左右。')}</p></section>
      ${no ? `<p class="goldno">${no}</p>` : Stake.html('gold', st.part, cents, X.usd)}
      <div class="goldgo"><button type="button" class="b" data-act="gold-buy" data-n="${k}" ${no ? 'disabled' : ''}>${L('Buy gold', '買金', '買黃金', '买黄金')}${no ? '' : `<small class="num">${X.usd(k * px())}</small>`}</button></div>
      ${own ? `<div class="goldsell num"><span>${L('Sell', '賣金', '賣出', '卖出')}</span>${[25, 50, 100].map(q => `<button type="button" data-act="gold-sell" data-n="${Math.max(1, Math.floor(p.qty * q / 100))}" ${X.E.canTrade(s) ? 'disabled' : ''}>${q === 100 ? L('All', '全部', '全部', '全部') : q + '%'}</button>`).join('')}</div>` : ''}
      <p class="goldfine">${L('Gold here is the AUR stock, at the same price as on your computer. The market opens in the evening, this shop is open all day.', '呢度買嘅金就係 AUR 股票，同電腦一個價。股市夜晚先開，金舖日頭都買賣到。', '這裡的黃金就是 AUR 股票，和電腦同價。股市晚上才開，金店白天也能買賣。', '这里的黄金就是 AUR 股票，和电脑同价。股市晚上才开，金店白天也能买卖。')}</p></div>`;
  }
  return { html, wire: () => Stake.on('gold', v => { st.part = v; Stake.swap(X.root(), html(), ['.goldgo']); }, () => { if (X.isOpen()) X.reopen(); }), acts: {
    'gold-buy': d => { const n = +d.n, r = X.E.goldBuy(X.s(), n); X.after(r, r.ok ? L(`Bought ${X.usd(n * px())} of gold`, `買咗 ${X.usd(n * px())} 金`, `買了 ${X.usd(n * px())} 黃金`, `买了 ${X.usd(n * px())} 黄金`) : ''); },
    'gold-sell': d => { const from = X.s().cash, r = X.E.goldSell(X.s(), +d.n); X.after(r); if (r.ok) X.cashIn(r.profit, from, X.s().cash); } } };
};
