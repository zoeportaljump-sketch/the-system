/* The investor's contract: signed once for each fund, before the first order. Server side: account/investor-contract.sql.
   Up to 20% of what you put in stands behind the calls that other players buy. Only the paper lives here, the money is counted by the table. */
const Contract = (() => {
  const LANG = window.SG_LANG || 'yue', L = (en, yue, tw, cn) => ({ en, yue, tw, cn })[LANG], PART = .2, STEPS = [-.06, 0, .04, .16];
  const usd = c => '$' + Math.round(c / 100).toLocaleString('en-US'), sg = c => (Math.round(c / 100) > 0 ? '+' : Math.round(c / 100) < 0 ? '−' : '') + usd(Math.abs(c));
  /* What the paper promises, worked out with the option price of this moment: 3 sessions, one step above the price. All 20% sold */
  function rows(cost, t) {
    const s = +t.s, sd = Math.max(+t.sd, +t.left ? .03 : .006), b = Options.trend(false, +t.b || 0), k = Options.strikes(false, s, sd, 3, 0, 2)[1] || s * 1.05, p = Options.sum(false, s, k, sd, b, 3).p;
    return STEPS.map(m => { const hold = cost * m, sell = hold + cost * PART * (p - Math.max(0, s * (1 + m) - k)) / s; return { m, hold, sell }; });
  }
  const pc = m => { const v = Math.abs(m * 100); return m < 0 ? L(`Falls ${v}%`, `跌 ${v}%`, `跌 ${v}%`, `跌 ${v}%`) : m > 0 ? L(`Rises ${v}%`, `升 ${v}%`, `漲 ${v}%`, `涨 ${v}%`) : L('No change', '冇郁', '沒有變', '没有变'); };
  // x: { firm, boss, me, day, cost, t: the terms from the table }
  function html(x) {
    const li = (n, t) => `<li><b aria-hidden="true">${n}</b><span>${t}</span></li>`, N = LANG === 'en' ? ['1', '2', '3', '4'] : ['一', '二', '三', '四'];
    return `<div class="vow num"><div><p class="dk">${L('Fund market', '基金市場', '基金市場', '基金市场')}</p><h2>${L('Investment contract', '投資合約', '投資合約', '投资合约')}</h2><p class="dn">${L(`Day ${x.day}`, `第 ${x.day} 日`, `第 ${x.day} 天`, `第 ${x.day} 天`)}</p>
      <dl><div><dt>${L('Fund', '基金', '基金', '基金')}</dt><dd>${x.firm}</dd></div><div><dt>${L('CEO', 'CEO', 'CEO', 'CEO')}</dt><dd>${x.boss}</dd></div><div><dt>${L('Into the money pool', '放入資金池', '放入資金池', '放入资金池')}</dt><dd>${usd(x.cost)}</dd></div></dl>
      <ol>${li(N[0], L('Up to <strong>20%</strong> of your part sells options to other players. <strong>What they pay goes to you at once.</strong>', '你份錢最多 <strong>20%</strong> 會賣期權俾其他玩家，<strong>期權金即刻歸你</strong>。', '你的錢最多 <strong>20%</strong> 會賣選擇權給其他玩家，<strong>權利金立刻歸你</strong>。', '你的钱最多 <strong>20%</strong> 会卖期权给其他玩家，<strong>期权金立刻归你</strong>。'))}
      ${li(N[1], L('In a big rise, the buyers get what that 20% gains above the strike. <strong>The other 80% keeps rising.</strong>', '如果爆升，嗰 20% 升過行使價嘅部分歸買家。<strong>其餘 80% 照升。</strong>', '如果大漲，那 20% 漲過履約價的部分歸買家。<strong>其餘 80% 照漲。</strong>', '如果大涨，那 20% 涨过行权价的部分归买家。<strong>其余 80% 照涨。</strong>'))}
      ${li(N[2], L('Leave when you like. Options still open are settled at their price then.', '想走隨時得。未到期嘅期權，用當時價錢計清。', '隨時可以離開。未到期的選擇權，用當時價格結清。', '随时可以离开。未到期的期权，用当时价格结清。'))}
      ${li(N[3], L('The CEO gets a part of your profit. A loss costs nothing.', 'CEO 由你賺到嘅錢按比例分，蝕錢唔使俾。', 'CEO 從你賺到的錢按比例分，賠錢不用付。', 'CEO 从你赚到的钱按比例分，亏钱不用付。'))}</ol>
      <h3>${L('What you win or lose after 3 sessions', '3 個時段後，你賺蝕幾多', '3 個時段後，你賺賠多少', '3 个时段后，你赚亏多少')}</h3>
      <table><thead><tr><th>${L('Price', '股價', '股價', '股价')}</th><th>${L('Hold only', '淨係揸', '只持有', '只持有')}</th><th>${L('Hold + sell options<small>this contract</small>', '揸 + 賣期權<small>呢份合約</small>', '持有 + 賣選擇權<small>這份合約</small>', '持有 + 卖期权<small>这份合约</small>')}</th></tr></thead><tbody>${rows(x.cost, x.t).map(r => `<tr><td>${pc(r.m)}</td><td>${sg(r.hold)}</td><td>${sg(r.sell)}</td></tr>`).join('')}</tbody></table>
      <p class="dn2">${L('An example, with the whole 20% sold. If nobody buys, it is the same as holding.', '例子，當嗰 20% 全部賣出。冇人買，就同淨係揸一樣。', '例子，假設那 20% 全部賣出。沒人買，就和只持有一樣。', '例子，假设那 20% 全部卖出。没人买，就和只持有一样。')}${+x.t.left ? ' ' + L(`Options open after ${+x.t.left} more sessions of the CEO.`, `CEO 開多 ${+x.t.left} 個時段，先有期權賣。`, `CEO 再開 ${+x.t.left} 個時段，才有選擇權。`, `CEO 再开 ${+x.t.left} 个时段，才有期权。`) : ''}</p>
      <div class="dsig"><div><i>${x.me}</i><small>${L('Investor', '投資者簽名', '投資者簽名', '投资者签名')}</small></div><span class="dseal" aria-hidden="true">${L('FUND<br>MARKET', '基金<br>市場', '基金<br>市場', '基金<br>市场')}</span></div>
      <button type="button" class="dbtn"><b>${L('Hold to sign', '撳住簽名', '按住簽名', '按住签名')}</b><small>${L(`Put ${usd(x.cost)} into the pool`, `放 ${usd(x.cost)} 入資金池`, `放 ${usd(x.cost)} 進資金池`, `放 ${usd(x.cost)} 进资金池`)}</small></button><button type="button" class="dback" data-act="close-pop">${L('Back', '返去', '返回', '返回')}</button></div></div>`;
  }
  /* The finger stays on the button for a second while the name is written. Let go early and nothing is signed. A keyboard or a screen reader signs with one press */
  function run(box, done) {
    const b = box.querySelector('.dbtn'), d = box.querySelector('.vow'); let t = 0, over = false; const end = () => { if (over) return; over = true; d.classList.remove('on'); d.classList.add('done'); b.disabled = true; setTimeout(done, 750); };
    b.addEventListener('pointerdown', e => { if (over || e.button) return; e.preventDefault(); d.classList.add('on'); clearTimeout(t); t = setTimeout(end, 1000); });
    for (const k of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(k, () => { clearTimeout(t); if (!over) d.classList.remove('on'); });
    b.addEventListener('contextmenu', e => e.preventDefault()); b.addEventListener('click', e => { if (!e.detail) end(); });
  }
  return { html, run, rows };
})();
if (typeof module !== 'undefined') module.exports = Contract;
