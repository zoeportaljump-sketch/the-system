/* The bank, 1 against 1: the bar with both faces, the road to the next rank, and the end of the day. Only the screen; the rules are in js/engine.js (duo...).
   A computer player always says so. */
const Duopage = X => { // X: { E, s, me: () => html, face: line => html, usd, rank: k => name, signed }
  const LANG = window.SG_LANG || 'yue', L = (en, yue, tw, cn) => ({ en, yue, tw, cn })[LANG], E = X.E, HARD = 3;
  const NAMES = [['Kit', '阿傑'], ['Mei', '美儀'], ['Ho', '阿豪'], ['Ling', '小玲'], ['Bo', '阿寶'], ['Wing', '詠琪'], ['Fai', '阿輝'], ['Sze', '思思'], ['Ming', '阿明'], ['Yan', '欣欣'], ['Lok', '樂仔'], ['Kay', '阿琪'], ['Tak', '德哥'], ['Nga', '雅雯'], ['Chun', '阿俊'], ['Suki', '淑儀'], ['Ray', '阿威'], ['Joey', '祖兒'], ['Sam', '阿森'], ['Fong', '芳姐'], ['Ken', '阿健'], ['Ivy', '綺雯'], ['Leo', '阿龍'], ['Pui', '佩佩']];
  const name = f => f.bot === undefined ? f.n : L(NAMES[f.bot][0], NAMES[f.bot][1], NAMES[f.bot][1], NAMES[f.bot][1].replace('傑', '杰').replace('儀', '仪').replace('寶', '宝').replace('詠', '咏').replace('輝', '辉').replace('樂', '乐').replace('兒', '儿').replace('綺', '绮').replace('龍', '龙'));
  // Always the same clothes and face for the same computer player
  const line = i => { const at = (l, k) => l[(i * k + (i >> 2)) % l.length], girl = i % 2, F = Face.LIST, o = { shape: at(F.shape, 3), skin: (i * 5 + 1) % Face.SKIN.length, eyes: at(F.eyes, 5), iris: i % Face.IRIS.length, brows: at(F.brows, 3), nose: at(F.nose, 5), mouth: at(F.mouth, 7), ears: 'none', hair: girl ? ['bob', 'long', 'wavy', 'buns', 'pony'][(i >> 1) % 5] : F.hair.filter(h => !['bob', 'long', 'wavy', 'buns', 'pony'].includes(h))[(i >> 1) % 5], dye: (i * 3) % Math.min(5, Face.DYE.length), extra: [] };
    return [girl ? 'f' : 'm', at(['shirt', 'tee', 'hoodie', 'suit'], 3), '', i % 3 === 1 ? 'specs' : '', '', '', '', '', '', 'glow', '', '', '', '', '', Face.code(o)].join('|'); };
  const pic = (f, cl) => `<span class="duopic ${cl}">${f ? X.face(f.bot === undefined ? f.look : line(f.bot)) || `<b>${name(f)[0]}</b>` : '<b>?</b>'}</span>`, mine = () => `<span class="duopic me">${X.me()}</span>`;
  const pct = (v, d = 1) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v * 100).toFixed(d)}%`, near = (a, b) => pct(a) === pct(b) && Math.round(a * 1e4) !== Math.round(b * 1e4) ? 2 : 1; // two decimals only when one cannot tell them apart
  const top = () => E.topRank, tag = f => f.bot === undefined ? '' : `<i class="duobot">${L('Computer', '電腦', '電腦', '电脑')}</i>`;
  // What winning and losing means today. Up to rank 4 one round decides, from there two more wins than losses
  function stake(rank = X.s().desk.rank, lead = X.s().desk.lead || 0) {
    const hard = rank >= HARD, up = hard ? 2 - lead : 1, dn = hard ? 2 + lead : 1, next = X.rank(Math.min(top(), rank + 1));
    return [rank === top() ? L('Win and stay on top', '贏咗就守住最高職級', '贏了就守住最高職級', '赢了就守住最高职级') : up === 1 ? L(`Win: <b>${next}</b>`, `贏咗升做 <b>${next}</b>`, `贏了升為 <b>${next}</b>`, `赢了升为 <b>${next}</b>`) : L(`${up} more wins: <b>${next}</b>`, `再贏 ${up} 場升 <b>${next}</b>`, `再贏 ${up} 場升 <b>${next}</b>`, `再赢 ${up} 场升 <b>${next}</b>`),
      !rank ? L('Lose: nothing happens', '輸咗唔會降職', '輸了不會降職', '输了不会降职') : dn === 1 ? L('Lose: one rank down', '輸咗降一級', '輸了降一級', '输了降一级') : L(`${dn} more defeats: one rank down`, `再輸 ${dn} 場降一級`, `再輸 ${dn} 場降一級`, `再输 ${dn} 场降一级`)];
  }
  function bar(me, his, foe, low) {
    const d = foe ? near(me, his) : 1, w = foe ? Math.max(12, Math.min(88, 50 + (me - his) * 600)) : 50, sub = low || stake();
    return `<div class="bout num"><div class="duobar">${mine()}<span class="duon"><small>${L('You', '你', '你', '你')}</small><b>${pct(me, d)}</b></span><i class="duovs">VS</i><span class="duon foe"><small>${foe ? X.esc(name(foe)) + tag(foe) : L('Who will it be?', '會係邊個？', '會是誰？', '会是谁？')}</small><b>${foe ? pct(his, d) : '?'}</b></span>${pic(foe, 'foe')}</div><div class="duocut" aria-hidden="true"><u style="width:${w}%"></u></div><div class="duosub"><span>${sub[0]}</span><span>${sub[1]}</span></div></div>`;
  }
  const live = x => { const f = x.duo.foe, n = Math.min(x.step, f.line.length - 1); return bar(x.pnl / E.deskSize(X.s()), f.line[n], f); };
  // Four dots around the middle: how far you are from a new rank or a lower one
  function pips(rank, lead) {
    if (rank < HARD) return '';
    return `<div class="duopips" role="img" aria-label="${L(`Lead ${lead}`, `淨勝 ${lead} 場`, `淨勝 ${lead} 場`, `净胜 ${lead} 场`)}"><em class="down">${L('Down', '降', '降', '降')}</em>${[-2, -1, 0, 1, 2].map(k => `<i class="${k === lead ? 'at' : ''} ${k < 0 ? 'bad' : k > 0 ? 'ok' : ''}"></i>`).join('')}<em class="up">${L('Up', '升', '升', '升')}</em></div>`;
  }
  const record = () => { const w = X.s().big.duo || [0, 0]; return `<p class="num duorec"><b class="up">${w[0]}${L(' won', ' 勝', ' 勝', ' 胜')}</b><b class="down">${w[1]}${L(' lost', ' 負', ' 負', ' 负')}</b></p>`; };
  const pow = () => { const t = E.gearAll(X.s()), l = [['gambler', L('Gambler: the last hour counts', '賭徒：最後時段賺蝕', '賭徒：最後時段賺虧', '赌徒：最后时段赚亏'), v => '+' + v.toFixed(1) + '%', 100], ['owl', L('Night owl: one hour more, it counts', '夜貓：加時到 17:00，賺蝕計', '夜貓：加時到 17:00，賺虧算', '夜猫：加时到 17:00，赚亏算'), v => v.toFixed(1) + '%', 100], ['croc', L('Crocodile: at the end', '大鱷：收市再加', '大鱷：收盤再加', '大鳄：收盘再加'), v => '+' + v.toFixed(1) + '%', 1]].filter(z => t.power[z[0]] > 0); return l.length ? `<ul class="duopow num">${l.map(([k, w, f, m]) => `<li><span>${w}</span><b>${f(t.power[k] * m)}</b></li>`).join('')}</ul>` : ''; };
  function road() {
    const s = X.s(), r = s.desk.rank;
    return `<section class="panel duoroad"><h3>${r < top() ? L(`Road to ${X.rank(r + 1)}`, `升做${X.rank(r + 1)}`, `升為${X.rank(r + 1)}`, `升为${X.rank(r + 1)}`) : L('Top rank. Defend it.', '最高職級，守住佢。', '最高職級，守住它。', '最高职级，守住它。')}<span class="num">${L(`Rank ${r + 1} of ${top() + 1}`, `第 ${r + 1} 級，共 ${top() + 1} 級`, `第 ${r + 1} 級，共 ${top() + 1} 級`, `第 ${r + 1} 级，共 ${top() + 1} 级`)}</span></h3>${pips(r, s.desk.lead || 0)}${record()}
      <p>${L('1 against 1 on the same charts. The better return wins.', '1 對 1，玩同一日嘅圖，邊個回報高就贏。', '1 對 1，玩同一天的圖，誰回報高就贏。', '1 对 1，玩同一天的图，谁回报高就赢。')}</p><p class="soft">${r < HARD ? L('One round decides up to rank 4.', '頭 3 級，一場定升降。', '前 3 級，一場定升降。', '前 3 级，一场定升降。') : L('From rank 4: two more wins than defeats to go up, two more defeats to go down.', '由第 4 級起，淨贏 2 場先升，淨輸 2 場先降。', '從第 4 級起，淨贏 2 場才升，淨輸 2 場才降。', '从第 4 级起，净赢 2 场才升，净输 2 场才降。')}</p>${pow()}</section>`;
  }
  const wait = () => bar(0, 0, null);
  function chart(a, b, foe) {
    const n = Math.max(a.length, b.length), W = 340, H = 150, all = [...a, ...b, 0], hi = Math.max(...all, .005), lo = Math.min(...all, -.005), x = i => 14 + i * (W - 84) / Math.max(1, n - 1), y = v => 14 + (hi - v) / (hi - lo) * (H - 28), pts = l => l.map((v, i) => x(i).toFixed(1) + ',' + y(v).toFixed(1)).join(' '), end = l => [x(l.length - 1), y(l[l.length - 1])], [ax, ay] = end(a), [bx, by] = end(b), gap = Math.abs(ay - by) < 18 && Math.abs(ax - bx) < 40 ? (18 - Math.abs(ay - by)) / 2 * (ay <= by ? 1 : -1) : 0;
    return `<svg class="duochart" viewBox="0 0 ${W} ${H}" aria-hidden="true"><path d="M14 ${y(0).toFixed(1)}H${W - 70}" stroke="#4a5866" stroke-dasharray="3 5"/><polyline class="b" points="${pts(b)}"/><polyline class="a" points="${pts(a)}"/><circle class="b" cx="${bx}" cy="${by}" r="5"/><circle class="a" cx="${ax}" cy="${ay}" r="5"/><text class="a" x="${ax + 10}" y="${ay + 5 - gap}">${L('You', '你', '你', '你')}</text><text class="b" x="${bx + 10}" y="${by + 5 + gap}">${X.esc(name(foe)).slice(0, 8)}</text></svg>`;
  }
  // The end of the day: who won, both lines, and what it does to your rank
  function end(r) {
    const v = r.vs, now = X.s().desk.rank, w = v.won > 0 ? 'won' : v.won < 0 ? 'lost' : 'even';
    return `<div class="duoend ${w}"><h2>${v.won > 0 ? L('You win!', '你贏咗！', '你贏了！', '你赢了！') : v.won < 0 ? L('You lose', '你輸咗', '你輸了', '你输了') : L('A draw', '打和', '平手', '平手')}</h2>${v.full ? '' : `<p>${L('You left before the end.', '你未到收市就走咗。', '你還沒收盤就走了。', '你还没收盘就走了。')}</p>`}${chart(v.line, v.foe.line, v.foe)}
      ${r.promoted || r.demoted ? '' : `<p>${v.won === 0 ? L('Nothing changes.', '職級唔變。', '職級不變。', '职级不变。') : now === top() && v.won > 0 ? L('You keep the top rank.', '守住咗最高職級。', '守住了最高職級。', '守住了最高职级。') : now < HARD ? L('You keep your rank.', '職級唔變。', '職級不變。', '职级不变。') : ''}</p>${pips(now, v.lead)}<p class="duonext">${stake(now, v.lead).join('<br>')}</p>`}${v.croc ? `<p class="num duocroc">${L('Crocodile set: ', '大鱷套裝：', '大鱷套裝：', '大鳄套装：')}<b class="up">+${X.usd(v.croc)}</b></p>` : ''}</div>`;
  }
  const endBar = r => bar(r.vs.me, r.vs.his, r.vs.foe, r.promoted ? [L(`Now <b>${X.rank(X.s().desk.rank)}</b>`, `升咗做 <b>${X.rank(X.s().desk.rank)}</b>`, `升為 <b>${X.rank(X.s().desk.rank)}</b>`, `升为 <b>${X.rank(X.s().desk.rank)}</b>`), ''] : r.demoted ? ['', L(`Now <b>${X.rank(X.s().desk.rank)}</b>`, `降咗做 <b>${X.rank(X.s().desk.rank)}</b>`, `降為 <b>${X.rank(X.s().desk.rank)}</b>`, `降为 <b>${X.rank(X.s().desk.rank)}</b>`)] : undefined);
  const bets = (foe, i) => { const b = foe && foe.bets && foe.bets[i]; return b ? `<p class="duobets num"><span>${X.esc(name(foe))}</span>${b.map((d, k) => `<i class="${d > 0 ? 'up' : d < 0 ? 'down' : ''}">${E.C.desk.stocks[k].t} ${d > 0 ? '▲' : d < 0 ? '▼' : '–'}</i>`).join('')}</p>` : ''; };
  const see = x => x.see ? `<div class="gpnight"><div class="gptip"><b class="${x.see.up ? 'up' : 'down'}">${L(`You see: ${E.C.desk.stocks[x.see.t].t} ${x.see.up ? 'goes up' : 'goes down'} this hour`, `預知：${E.C.desk.stocks[x.see.t].t} 呢個時段會${x.see.up ? '升' : '跌'}`, `預知：${E.C.desk.stocks[x.see.t].t} 這個時段會${x.see.up ? '漲' : '跌'}`, `预知：${E.C.desk.stocks[x.see.t].t} 这个时段会${x.see.up ? '涨' : '跌'}`)}</b><span class="num">${L(`${(x.see.right * 100).toFixed(1)}% sure`, `${(x.see.right * 100).toFixed(1)}% 機會啱`, `${(x.see.right * 100).toFixed(1)}% 機會對`, `${(x.see.right * 100).toFixed(1)}% 机会对`)}</span></div></div>` : '';
  const why = r => L(`Why: you lost against ${name(r.vs.foe)}.`, `點解：你輸咗俾${name(r.vs.foe)}。`, `原因：你輸給了${name(r.vs.foe)}。`, `原因：你输给了${name(r.vs.foe)}。`);
  return { live, wait, road, end, endBar, bets, see, why, stake, name };
};
