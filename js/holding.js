/* A small window for anything you hold: add to it or sell a part, without leaving the page. And one window that closes everything.
   Kinds: t = a company, idx = the index, mk = shares of a player's fund, opt = an option, dt = a day trade, fund = the portfolio. */
const Holding = X => { // X: { E, s, usd, price, tr, esc, pop, show, pct, dt, opt, fund(id), mk: { buy, sell, sync, ready }, close(kind, ...), after, page, skip }
  const LANG = window.SG_LANG || 'yue', L = (en, yue, tw, cn) => ({ en, yue, tw, cn })[LANG], int = n => Math.round(n).toLocaleString('en-US'), usd = c => X.usd(c), sg = c => (c < 0 ? '−' : c > 0 ? '+' : '') + usd(Math.abs(c)), cls = v => v > 0 ? 'up' : v < 0 ? 'down' : '';
  let w = null, off = {}; const STEPS = [25, 50, 75, 100];
  const down100 = c => Math.floor(c / 100) * 100;
  // What there is to know about it now. buy / sell: { max, off: why not, unit(cents) => what the button says }. Null: you do not hold it any more
  function look() {
    const E = X.E, s = X.s(); if (!w) return null;
    if (w.k === 't') {
      const p = s.pos[w.id]; if (!p) return null; const q = Math.abs(p.qty), v = E.posValue(s, w.id), pr = s.price[w.id], long = p.qty > 0, no = E.shut(s) ? 'shut' : E.canTrade(s) ? X.tr(E.canTrade(s)) : '', most = E.maxAdd(s, w.id, long ? 1 : -1), nb = Math.max(most ? 1 : 0, Math.floor(most * w.pct / 100)), ns = Math.max(1, Math.round(q * w.pct / 100));
      return { name: X.tr(X.E.C.stocks[w.id].name), tag: w.id, kind: `${int(q)} ${L(q === 1 ? 'share' : 'shares', '股', '股', '股')}${long ? '' : L(', short', '・沽空', '・放空', '・做空')} · ${X.price(pr)}${long && E.T.payout[w.id] ? ' · ' + L('pays ', '派息 ', '配息 ', '派息 ') + +(E.payRate(p, w.id) * 100).toFixed(1) + '%' : ''}`, v, cost: p.cost, no,
        buy: { off: most < 1 ? L('No cash or no room for one more share.', '現金或者上限唔夠買多一股。', '現金或上限不夠再買一股。', '现金或上限不够再买一股。') : '', n: nb, text: `${long ? L('Buy', '買入', '買進', '买入') : L('Short', '沽空', '放空', '做空')} ${int(nb)} ${L('shares', '股', '股', '股')}`, sub: '−' + usd(nb * pr) },
        sell: { n: ns, text: `${long ? L('Sell', '賣出', '賣出', '卖出') : L('Close', '平倉', '平倉', '平仓')} ${int(ns)} ${L('shares', '股', '股', '股')}`, sub: `+${usd(ns >= q ? v : Math.floor(v * ns / q))}` } };
    }
    if (w.k === 'idx') {
      const x = s.idx; if (!x) return null; const v = E.idxValue(s), no = E.shut(s) ? 'shut' : E.canTrade(s) ? X.tr(E.canTrade(s)) : '', most = E.idxMore(s), nb = down100(most * w.pct / 100);
      return { name: L('Market index', '大市指數', '大盤指數', '大盘指数'), kind: (x.dir > 0 ? L('Bet up', '買升', '買漲', '买涨') : L('Bet down', '買跌', '買跌', '买跌')) + (x.lev > 1 ? ` ×${x.lev}` : ''), v, cost: x.stake, no,
        buy: { off: x.lev > 1 ? L('This old bet cannot grow any more.', '呢個舊倉唔可以再加。', '這個舊倉不能再加。', '这个旧仓不能再加。') : nb < 1000 ? L('No cash, or at your Nerve limit.', '現金唔夠，或者到咗膽量上限。', '現金不夠，或已到膽量上限。', '现金不够，或已到胆量上限。') : '', n: nb, text: L('Put in ', '加碼 ', '加碼 ', '加仓 ') + usd(nb), sub: '' },
        sell: { n: w.pct, text: L('Close ', '平倉 ', '平倉 ', '平仓 ') + w.pct + '%', sub: '+' + usd(Math.floor(v * w.pct / 100)) } };
    }
    if (w.k === 'fund') {
      const f = s.fund; if (!f) return null; const most = down100(Math.max(0, s.cash - E.rentNow(s))), nb = down100(most * w.pct / 100), ns = w.pct >= 100 ? f.v : Math.max(1, Math.floor(f.v * w.pct / 100));
      return { name: L('Portfolio', '投資組合', '投資組合', '投资组合'), kind: L('ETFs, pays every day', 'ETF，每日派息', 'ETF，每天配息', 'ETF，每天派息'), v: f.v, cost: f.v - (f.v - f.put + f.paid), no: '', buy: { off: nb < E.T.fundMin ? L('At least $1,000.', '最少 $1,000。', '最少 $1,000。', '最少 $1,000。') : '', n: nb, text: L('Put in ', '加碼 ', '加碼 ', '加仓 ') + usd(nb), sub: '' }, sell: { n: ns, text: L('Take out ', '攞返 ', '拿回 ', '取回 ') + usd(ns), sub: '' } };
    }
    const f = X.fund(w.id), wait = !X.mk.ready() || !f ? L('One moment, connecting.', '等陣，連緊線。', '請稍候，正在連線。', '请稍候，正在连接。') : '';
    if (w.k === 'mk') {
      const l = (s.mk ? s.mk.buys : []).filter(b => b.shop === w.id), own = l.filter(b => !b.wait), free = own.filter(b => b.ok && b.ask === undefined && !b.from); if (!l.length) return null; const v = own.reduce((n, b) => n + E.mkNow(b), 0), fv = free.reduce((n, b) => n + E.mkNow(b), 0), why = E.mkCan(s, 100), most = E.mkMost(s), nb = down100(most * w.pct / 100), ns = w.pct >= 100 ? fv : Math.floor(fv * w.pct / 100), late = f && f.busy ? L('at the closing price', '收市價成交', '收盤價成交', '收盘价成交') : '';
      return { name: X.esc(l[0].firm), kind: `${L('Shares', '股票', '股票', '股票')}${f ? ' · ' + X.price(+f.price) : ''}`, v: v || l.reduce((n, b) => n + b.cost, 0), cost: (v ? own : l).reduce((n, b) => n + b.cost, 0), no: wait,
        buy: { off: why ? X.tr(why) : nb < E.T.mk.least ? L('Not enough cash.', '現金唔夠。', '現金不夠。', '现金不够。') : '', n: nb, text: L('Buy ', '買入 ', '買進 ', '买入 ') + usd(nb), sub: late },
        sell: { off: free.length ? '' : L('Waiting for the CEO to close.', '等緊 CEO 收市。', '正在等 CEO 收盤。', '正在等 CEO 收盘。'), n: ns, text: L('Sell ', '賣出 ', '賣出 ', '卖出 ') + usd(ns), sub: late } };
    }
    if (w.k === 'dt') {
      const l = (s.dt ? s.dt.l : []).filter(o => o.shop === w.id && o.pay === undefined); if (!l.length) return null; const val = o => o.now === undefined ? o.cost : o.now, v = l.reduce((n, o) => n + val(o), 0), on = !!(f && f.busy), most = E.optMost(s), nb = down100(most * w.pct / 100), part = on ? w.pct : 100;
      return { short: !!l[0].short, name: X.esc(l[0].firm), kind: l[0].short ? L('Day trade, short', '即日鮮沽空', '當沖放空', '日内做空') : L('Day trade', '即日鮮', '當沖', '日内交易'), v, cost: l.reduce((n, o) => n + o.cost, 0), no: wait, whole: !on,
        buy: { off: !on ? L('Buy more when the CEO opens.', 'CEO 開市先可以加。', 'CEO 開盤才能加碼。', 'CEO 开盘才能加仓。') : nb < 1e4 ? L('Not enough cash.', '現金唔夠。', '現金不夠。', '现金不够。') : '', n: nb, text: (l[0].short ? L('Short ', '沽空 ', '放空 ', '做空 ') : L('Buy ', '買入 ', '買進 ', '买入 ')) + usd(nb), sub: L('at the price of this second', '用即刻個價', '用當下價格', '用当下价格') },
        sell: { n: part, text: l[0].short ? part >= 100 ? L('Close all', '全部平倉', '全部平倉', '全部平仓') : L('Close ', '平倉 ', '平倉 ', '平仓 ') + part + '%' : part >= 100 ? L('Sell all', '全部賣出', '全部賣出', '全部卖出') : L('Sell ', '賣出 ', '賣出 ', '卖出 ') + part + '%', sub: L('about ', '大約收 ', '大約收 ', '大约收 ') + usd(v * part / 100) } };
    }
    const o = E.optOf(s, w.id); if (!o) return null; const v = o.now === undefined ? o.cost : o.now;
    return { name: X.esc(o.firm), kind: `${o.put ? L('Put', '買跌期權', '買跌選擇權', '买跌期权') : L('Call', '買升期權', '買漲選擇權', '买涨期权')} · ${L('strike ', '行使價 ', '履約價 ', '行权价 ')}${X.price(o.k)}${o.left === undefined ? '' : ` · ${L(`${o.left} left`, `仲有 ${o.left} 個時段`, `還有 ${o.left} 個時段`, `还有 ${o.left} 个时段`)}`}`, v, cost: o.cost, no: X.mk.ready() ? '' : wait, whole: true, buy: { go: L('Choose a new option', '去揀多張期權', '去選新的選擇權', '去选新的期权') }, sell: { off: o.ok ? '' : wait || L('One moment.', '等陣。', '請稍候。', '请稍候。'), n: 100, text: L('Sell it', '賣出', '賣出', '卖出'), sub: L('about ', '大約收 ', '大約收 ', '大约收 ') + usd(v * .98) } };
  }
  const goText = x => `${x.text}${x.sub ? `<small class="num">${x.sub}</small>` : ''}`;
  function body() {
    const d = look(); if (!d) return ''; const won = d.v - d.cost, x = d[w.side], sell = w.side === 'sell', no = x.off || d.no, slide = !x.go && !x.off && !d.no && !(d.whole && sell);
    return `<div class="hw"><header><div><h2>${d.tag ? `<em>${d.tag}</em> ` : ''}${d.name}</h2><p class="num">${d.kind}</p></div><button type="button" class="hwx" data-act="close-pop" aria-label="${L('Close', '關閉', '關閉', '关闭')}">✕</button></header>
      <div class="hwsum num"><span><small>${L('Worth now', '而家值', '目前價值', '目前价值')}</small><b>${usd(d.v)}</b></span><span><small>${L('Won or lost', '賺蝕', '損益', '盈亏')}</small><b class="${cls(won)}">${sg(won)}</b><i class="${cls(won)}">${d.cost ? X.pct(d.cost, d.v) : ''}</i></span></div>
      <div class="hwtabs" role="group">${[['buy', L('Add', '加碼', '加碼', '加仓')], ['sell', d.short || w.k === 't' && X.s().pos[w.id].qty < 0 ? L('Close', '平倉', '平倉', '平仓') : L('Sell', '賣出', '賣出', '卖出')]].map(([k, n]) => `<button type="button" class="${k}" data-act="hold-side" data-k="${k}" aria-pressed="${w.side === k}">${n}</button>`).join('')}</div>
      ${d.no === 'shut' ? `<p class="hwno">${L('The market opens in the evening.', '夜晚先開市。', '晚上才開盤。', '晚上才开盘。')}</p><button type="button" class="hwgo eve" data-act="hold-eve">${L('Wait until evening', '等到夜晚', '等到晚上', '等到晚上')}</button>` : x.go ? `<button type="button" class="hwgo buy" data-act="hold-page">${x.go}</button>` : no ? `<p class="hwno">${no}</p>` : `${slide ? `<div class="hwpct num"><b>${w.pct}%</b><small>${sell ? L('of what you hold', '持倉', '持倉', '持仓') : L('of the most you can add', '最多可加', '最多可加', '最多可加')}</small></div><input type="range" class="hwrange" min="1" max="100" step="1" value="${w.pct}" style="--at:${(w.pct - 1) / .99}%" aria-label="${L('How much', '幾多', '多少', '多少')}"><div class="hwsteps num">${STEPS.map(p => `<button type="button" data-act="hold-pct" data-n="${p}" aria-pressed="${w.pct === p}">${p === 100 ? L('All', '全部', '全部', '全部') : p + '%'}</button>`).join('')}</div>` : ''}<button type="button" class="hwgo ${w.side}" data-act="hold-go">${goText(x)}</button>`}
      <button type="button" class="hwmore" data-act="hold-page">${L('Chart and details', '睇圖表同詳情', '看圖表與詳情', '看图表与详情')} ›</button></div>`;
  }
  const paint = () => { const box = X.pop.open && X.pop.querySelector('.hw'); if (!box || !w) return; const h = body(); if (h) box.outerHTML = h; else X.pop.close(); };
  function slid(v) { // the bar moves the words, not the window
    w.pct = v; const d = look(), box = X.pop.querySelector('.hw'); if (!d || !box) return; const x = d[w.side]; if (x.off) return paint(); box.querySelector('.hwpct b').textContent = v + '%'; box.querySelector('.hwrange').style.setProperty('--at', (v - 1) / .99 + '%'); box.querySelector('.hwgo').innerHTML = goText(x); for (const b of box.querySelectorAll('.hwsteps button')) b.setAttribute('aria-pressed', +b.dataset.n === v);
  }
  X.pop.addEventListener('input', e => { if (w && e.target.classList.contains('hwrange')) slid(+e.target.value); });
  function open(k, id) { w = { k, id, side: 'sell', pct: 50 }; const h = body(); if (!h) return; X.show({ html: h, closed: () => { w = null; } }); if (['mk', 'opt', 'dt'].includes(k)) X.mk.sync().then(paint); }
  function go() {
    const d = look(); if (!d || d.no) return; const x = d[w.side], { k, id, side } = w, n = x.n; if (x.off || !(n > 0)) return; const p = w.pct; X.pop.close();
    if (k === 't' || k === 'idx' || k === 'fund') return X.trade(k, side, id, n, p);
    if (k === 'mk') return side === 'buy' ? X.mk.buy(id, n) : X.mk.sell(id, p);
    if (k === 'opt') return X.opt.acts['opt-sell']({ id });
    return side === 'buy' ? X.dt.add(id, n) : X.dt.cut(id, n);
  }
  /* Everything at once. Every kind can be left out */
  function kinds() {
    const E = X.E, s = X.s(), out = [], real = X.real(), st = E.TICKERS.filter(t => s.pos[t]);
    if (st.length || s.idx) out.push({ k: 'stock', name: L('Stocks and index', '股票同大市', '股票與大盤', '股票与大盘'), sub: [...st, ...(s.idx ? [L('Index', '大市', '大盤', '大盘')] : [])].join(L(', ', '、', '、', '、')), v: st.reduce((n, t) => n + E.posValue(s, t), 0) + E.idxValue(s), no: E.shut(s) ? L('Opens in the evening', '夜晚先開市', '晚上才開盤', '晚上才开盘') : E.canTrade(s) ? X.tr(E.canTrade(s)) : '' });
    if (real.n) out.push({ k: 'real', name: L('Fund market', '基金市場', '基金市場', '基金市场'), sub: L(`${real.n} positions`, `${real.n} 個倉`, `${real.n} 個倉`, `${real.n} 个仓`), v: real.sum, no: X.mk.ready() ? '' : L('One moment, connecting', '等陣，連緊線', '正在連線', '正在连接') });
    if (s.fund) out.push({ k: 'fund', name: L('Portfolio', '投資組合', '投資組合', '投资组合'), sub: 'ETF', v: s.fund.v, no: '' }); return out;
  }
  const allBody = () => { const l = kinds(), on = l.filter(x => !x.no && !off[x.k]), sum = on.reduce((n, x) => n + x.v, 0); return `<div class="hw hwall"><header><div><h2>${L('Close everything', '全部平倉', '全部平倉', '全部平仓')}</h2><p>${L('Untick what you want to keep.', '想留返嘅就撳走個剔。', '想留下的就取消勾選。', '想留下的就取消勾选。')}</p></div><button type="button" class="hwx" data-act="close-pop" aria-label="${L('Close', '關閉', '關閉', '关闭')}">✕</button></header>
    <div class="hwlist num">${l.map(x => `<button type="button" data-act="hold-tick" data-k="${x.k}" role="checkbox" aria-checked="${!x.no && !off[x.k]}" ${x.no ? 'disabled' : ''}><i aria-hidden="true"></i><span><b>${x.name}</b><small>${x.no || x.sub}</small></span><b>${usd(x.v)}</b></button>`).join('')}</div><button type="button" class="hwgo sell" data-act="hold-all-go" ${on.length ? '' : 'disabled'}>${L('Close now', '即刻平倉', '立刻平倉', '立刻平仓')}<small class="num">${L('about ', '大約收 ', '大約收 ', '大约收 ')}${usd(sum)}</small></button></div>`; };
  const any = () => kinds().length > 0;
  return { open, any, acts: { 'hold-side': d => { w.side = d.k; paint(); }, 'hold-pct': d => { w.pct = +d.n; paint(); }, 'hold-go': go, 'hold-page': () => { const x = w; X.pop.close(); if (x) X.page(x.k, x.k === 'opt' ? (X.E.optOf(X.s(), x.id) || {}).shop : x.id); }, 'hold-eve': () => { X.pop.close(); X.skip(); },
    'hold-all': () => { off = {}; w = null; X.show({ html: allBody() }); }, 'hold-tick': d => { off[d.k] = !off[d.k]; const b = X.pop.querySelector('.hw'); if (b) b.outerHTML = allBody(); }, 'hold-all-go': () => { const on = kinds().filter(x => !x.no && !off[x.k]).map(x => x.k); X.pop.close(); if (on.length) X.closeAll(on); } } };
};
