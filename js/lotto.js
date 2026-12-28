/* The lottery: one pool of all players, one winner takes all of it at 22:00 Hong Kong time. The game adds nothing and takes nothing. Server side: account/lottery.sql.
   The table counts the tickets and draws. Paying for them and getting the prize happens in the run (E.lotBuy, E.lotWin). s.lot = { id, n: tickets paid, end, got: prizes already paid out } */
const Lotto = X => { // X: { E, s, ready, gate, call, save, draw, show, toast, play, open, quiet }
  const LANG = window.SG_LANG || 'yue', L = (en, yue, tw, cn) => ({ en, yue, tw, cn })[LANG], TICKET = 1e6, MOST = 1000;
  const usd = c => '$' + Math.round(c / 100).toLocaleString('en-US'), int = n => n.toLocaleString('en-US'), esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const HUE = ['#5fc8ff', '#ff8f6b', '#b79bff', '#57d99a', '#ff7eb0', '#9fb0c8'], MINE = '#ffcf5a';
  let d = null, at = 0, n = 1, busy = false, off = false, syncing = false, first = true;
  const left = () => d ? Math.max(0, d.left - (Date.now() - at) / 1000) : 0, total = () => d.who.reduce((a, w) => a + w.n, 0), room = () => Math.max(0, Math.min(MOST - d.mine, Math.floor(X.s().cash / TICKET)));
  const clock = () => { const t = Math.ceil(left()), p = v => String(v).padStart(2, '0'); return `${p(Math.floor(t / 3600))}:${p(Math.floor(t / 60) % 60)}:${p(t % 60)}`; };
  const when = ms => new Date(ms).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  const pc = v => v >= 1 ? '100%' : v <= 0 ? '0%' : v < .001 ? L('under 0.1%', '唔夠 0.1%', '不到 0.1%', '不到 0.1%') : +(v * 100).toFixed(1) + '%';
  const win = (id, prize) => X.show({ html: `<div class="lotwin"><p>${L('LOTTERY', '彩票', '彩票', '彩票')}</p><h2>${L('You won!', '你中咗！', '你中獎了！', '你中奖了！')}</h2><b class="num">+${usd(prize)}</b><p>${L('The whole pool is yours. It is in your cash.', '成個獎池都係你嘅，已經入咗現金。', '整個獎池都是你的，已經進到現金。', '整个奖池都是你的，已经进到现金。')}</p><button class="btn" data-act="close-pop">${L('Thank you', '多謝晒', '太好了', '太好了')}</button></div>` });
  const lost = l => X.show({ html: `<div class="lotwin no"><p>${L('LOTTERY', '彩票', '彩票', '彩票')}</p><h2>${L(`${esc(l.name)} won the pool`, `${esc(l.name)} 中咗獎池`, `${esc(l.name)} 中了獎池`, `${esc(l.name)} 中了奖池`)}</h2><b class="num">${usd(l.total * TICKET)}</b><p>${L(`With a chance of ${pc(l.n / l.total)}. A new pool is open.`, `佢有 ${pc(l.n / l.total)} 機會。新一期已經開始。`, `他有 ${pc(l.n / l.total)} 的機會。新一期已經開始。`, `他有 ${pc(l.n / l.total)} 的机会。新一期已经开始。`)}</p><button class="btn" data-act="lot-open">${L('See the new pool', '睇新一期', '看新一期', '看新一期')}</button><button class="btn line2" data-act="close-pop">${L('Close', '關閉', '關閉', '关闭')}</button></div>` });
  async function take(r) { // what the table says, put right in the run
    d = r; at = Date.now(); const s = X.s(), end = Math.round((at + d.left * 1000) / 6e4) * 6e4, was = JSON.stringify(s.lot), mine = s.lot && s.lot.id !== d.id && s.lot.n ? d.last.find(l => l.id === s.lot.id) : null; let said = false;
    for (const w of d.due) { if (X.E.lotWin(s, w.id, w.total * TICKET).ok) { X.save(); X.draw(); X.play('win'); win(w.id, w.total * TICKET); said = true; } await X.call('lot_paid', { p_id: w.id }); }
    if (mine && !mine.me && !said) lost(mine);
    X.E.lotSee(s, d.id, d.mine, end); if (JSON.stringify(s.lot) !== was) X.save();
  }
  async function sync() {
    if (syncing || off || !X.ready()) return; syncing = true; try { await take(await X.call('lotto', {})); } catch (e) { if (e.status === 404) off = true; } syncing = false; first = false; paint();
  }
  const paint = () => { if (X.open()) X.draw(true); };
  async function buy() {
    if (busy || !d || n < 1 || n > room()) return; busy = true; paint(); const s = X.s(), k = n;
    try { const r = await X.call('lot_buy', { p_n: k, p_name: s.me ? s.me.name : '?' }); X.E.lotBuy(s, r.id, k); X.save(); X.play('coin'); await take(r); X.toast(L(`${int(k)} tickets are yours`, `買咗 ${int(k)} 張彩票`, `買了 ${int(k)} 張彩票`, `买了 ${int(k)} 张彩票`)); n = Math.max(1, Math.min(n, room())); }
    catch (e) { X.toast(L('That did not work. Try again.', '買唔到，再試一次。', '沒有成功，請再試一次。', '没有成功，请再试一次。')); busy = false; await sync(); }
    busy = false; X.draw(); paint();
  }
  const ring = () => { // everybody's part of the pool
    const all = total(); if (!all) return '<circle cx="110" cy="110" r="92" fill="none" stroke="#ffffff1c" stroke-width="20"/>'; const C = 2 * Math.PI * 92, gap = d.who.length > 1 ? 5 : 0; let a = 0;
    return d.who.map((w, i) => { const len = w.n / all * C, x = `<circle cx="110" cy="110" r="92" fill="none" stroke="${w.me ? MINE : HUE[i % HUE.length]}" stroke-width="${w.me ? 26 : 18}" stroke-dasharray="${Math.max(2, len - gap)} ${C}" stroke-dashoffset="${-a}" transform="rotate(-90 110 110)"/>`; a += len; return x; }).join('');
  };
  const buyText = () => { const all = total(); return `${L(`Buy ${int(n)} for ${usd(n * TICKET)}`, `買 ${int(n)} 張，${usd(n * TICKET)}`, `買 ${int(n)} 張，${usd(n * TICKET)}`, `买 ${int(n)} 张，${usd(n * TICKET)}`)}<small class="num">${all > d.mine ? L('Your chance becomes ', '中獎機會變 ', '中獎機會變成 ', '中奖机会变成 ') + pc((d.mine + n) / (all + n)) : L('Drawn when one more player is in', '多一個人買就會開獎', '再有一個人買就會開獎', '再有一个人买就会开奖')}</small>`; };
  function html() {
    const no = X.gate(); if (no) return `<div class="lot"><h2>${L('Lottery', '彩票', '彩票', '彩票')}</h2>${no}</div>`;
    if (off) return `<div class="lot"><h2>${L('Lottery', '彩票', '彩票', '彩票')}</h2><p>${L('Opens soon.', '就快開。', '即將開放。', '即将开放。')}</p></div>`;
    if (!d) return `<div class="lot"><h2>${L('Lottery', '彩票', '彩票', '彩票')}</h2><p>${L('One moment.', '等一等。', '請稍等。', '请稍等。')}</p></div>`;
    const s = X.s(), all = total(), max = room(), why = s.phase !== 'free' || !X.E.playing(s) ? L('Clear your debt first.', '還清債先可以買。', '還清債務才能買。', '还清债务才能买。') : d.mine >= MOST ? L(`You have all ${int(MOST)} tickets one player may have.`, `每人最多 ${int(MOST)} 張，你買滿喇。`, `每人最多 ${int(MOST)} 張，你已買滿。`, `每人最多 ${int(MOST)} 张，你已买满。`) : max < 1 ? L('Not enough cash for one ticket.', '現金唔夠買一張。', '現金不夠買一張。', '现金不够买一张。') : ''; n = Math.max(1, Math.min(n, Math.max(1, max)));
    return `<div class="lot"><header><h2>${L('Lottery', '彩票', '彩票', '彩票')}</h2><p>${L('One pool. One winner takes everything.', '一個獎池，一個人贏晒。', '一個獎池，一個人全拿。', '一个奖池，一个人全拿。')}</p></header>
      <div class="lotpool"><svg viewBox="0 0 220 220" aria-hidden="true">${ring()}</svg><div><small>${L('In the pool', '獎池', '獎池', '奖池')}</small><b class="num">${usd(all * TICKET)}</b><span class="num" data-lotleft>${clock()}</span><small>${L('Draw at ', '', '', '')}${when(at + d.left * 1000)}${L('', ' 開獎', ' 開獎', ' 开奖')}</small></div></div>
      <p class="lotme">${d.mine === all && all ? L(`You have <b>${int(all)}</b> tickets. One more player and there is a draw`, `你有 <b>${int(all)}</b> 張。多一個人買就會開獎`, `你有 <b>${int(all)}</b> 張。再有一個人買就會開獎`, `你有 <b>${int(all)}</b> 张。再有一个人买就会开奖`) : d.mine ? L(`You have <b>${int(d.mine)}</b> tickets, a <b>${pc(d.mine / all)}</b> chance`, `你有 <b>${int(d.mine)}</b> 張，<b>${pc(d.mine / all)}</b> 機會中`, `你有 <b>${int(d.mine)}</b> 張，<b>${pc(d.mine / all)}</b> 機會中獎`, `你有 <b>${int(d.mine)}</b> 张，<b>${pc(d.mine / all)}</b> 机会中奖`) : L('You have no ticket yet', '你未有彩票', '你還沒有彩票', '你还没有彩票')}</p>
      <div class="lotbuy">${why ? `<p>${why}</p>` : `<div class="lotstep"><button type="button" data-act="lot-n" data-n="${n - 1}" aria-label="${L('One less', '少一張', '少一張', '少一张')}">−</button><b class="num">${int(n)}<small>${L('tickets', '張', '張', '张')}</small></b><button type="button" data-act="lot-n" data-n="${n + 1}" aria-label="${L('One more', '多一張', '多一張', '多一张')}">+</button></div><div class="lotset num">${[1, 10, 100].filter(k => k <= max).map(k => `<button type="button" data-act="lot-n" data-n="${k}" aria-pressed="${n === k}">${k}</button>`).join('')}<button type="button" data-act="lot-n" data-n="${max}" aria-pressed="${n === max && ![1, 10, 100].includes(max)}">${L('Most ', '最多 ', '最多 ', '最多 ')}${int(max)}</button></div><button type="button" class="lotgo" data-act="lot-buy" ${busy ? 'disabled' : ''}>${buyText()}</button>`}<small class="num">${L('Cash ', '現金 ', '現金 ', '现金 ')}${usd(s.cash)}${L('. A ticket is ', '。每張 ', '。每張 ', '。每张 ')}${usd(TICKET)}</small></div>
      ${d.who.length ? `<h3>${L('Who is in', '邊個買咗', '誰買了', '谁买了')}</h3><ul class="lotwho num">${d.who.map((w, i) => `<li class="${w.me ? 'me' : ''}"><i style="background:${w.me ? MINE : HUE[i % HUE.length]}"></i><b>${esc(w.name)}</b><span>${int(w.n)}${L(w.n === 1 ? ' ticket' : ' tickets', ' 張', ' 張', ' 张')}</span><em>${pc(w.n / all)}</em></li>`).join('')}</ul>` : ''}
      ${d.last.length ? `<h3>${L('Last winners', '之前邊個中', '之前的得主', '之前的得主')}</h3><ul class="lotwho num">${d.last.map(l => `<li class="${l.me ? 'me' : ''}"><i class="cup"></i><b>${esc(l.name)}</b><span>${new Date(l.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'numeric' })} · ${pc(l.n / l.total)}</span><em>${usd(l.total * TICKET)}</em></li>`).join('')}</ul>` : ''}
      <p class="lotfair">${L('All of the pool comes from players and all of it goes back to one of them. More tickets, more chance, but on average nobody gains. With only one player in, the pool waits for the next evening.', '獎池全部係玩家嘅錢，全數俾返中獎嗰個。買得多機會就大，但平均嚟講冇人著數。如果得一個人買，就留到第二晚先開。', '獎池全部是玩家的錢，全數給中獎的人。買得多機會就大，但平均來說沒有人佔便宜。如果只有一個人買，就留到隔天晚上再開。', '奖池全部是玩家的钱，全数给中奖的人。买得多机会就大，但平均来说没有人占便宜。如果只有一个人买，就留到第二天晚上再开。')}</p></div>`;
  }
  setInterval(() => { for (const e of document.querySelectorAll('[data-lotleft]')) { const t = clock(); if (e.textContent !== t) e.textContent = t; } if (d && X.open() && left() <= 0 && Date.now() - at > 3000 && !syncing) { at = Date.now() - d.left * 1000; sync(); } }, 500);
  setInterval(() => { const s = X.s(); if (document.visibilityState !== 'visible' || X.quiet() || !X.ready()) return; if (first || s.lot && s.lot.n && s.lot.end < Date.now() - 2000 || X.open()) sync(); }, 15000);
  return { html, sync, off: () => off, acts: { 'lot-n': b => { n = Math.max(1, Math.min(Math.max(1, room()), +b.n || 1)); X.draw(true); }, 'lot-buy': buy } };
};
