/* The new server: who plays there, and recordings to play against somebody who is not here. Nothing happens until account/new-server.sql ran; the game then uses computer players.
   X: { on, net() -> the online storage or null, s(), E, look() } */
const Duels = X => {
  const CODE = 9e14; // the table has one number for everybody: CODE plus the share price in cents, or 0 without a company
  const KEY = 'system-game-duels', E = X.E, box = {}, asked = {}; let list = null, told = '', toldAt = 0, listAt = 0;
  const seen = () => { try { const l = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(l) ? l.filter(Number.isSafeInteger) : []; } catch (e) { return []; } };
  const mark = id => { try { localStorage.setItem(KEY, JSON.stringify([...seen().filter(x => x !== id), id].slice(-300))); } catch (e) { /* may come again */ } };
  const call = async (fn, body) => { const net = X.on ? X.net() : null; if (!net) return null; return net.fresh(fn, body); };
  const hidden = () => !!X.s().did.nolist;
  // Looks for recordings once in a while, never while somebody waits for it
  async function pull(kind, r) { const k = kind + r; if (!X.on || (box[k] || []).length || Date.now() - (asked[k] || 0) < 60000) return; asked[k] = Date.now(); try { const l = await call('duel_get', { p_kind: kind, p_r: r, p_skip: seen() }); if (Array.isArray(l)) box[k] = l; } catch (e) { /* computer players */ } }
  const take = (kind, r, ok) => { const l = box[kind + r] || []; while (l.length) { const x = l.shift(), c = { id: x.id, n: x.n, look: x.look, r: x.r, ...x.d }; if (c.e === E.ERA && ok(c)) { mark(x.id); return c; } } return null; };
  // The bank: about two days in three, if there is somebody
  let day = 0; function bank() { const s = X.s(); if (!X.on || !E.duoCan(s)) return false; const r = s.desk.rank; pull('b', r); if (day === s.day || !(box['b' + r] || []).length) return false; day = s.day; if (Math.random() > .67) return false; const c = take('b', r, E.recOk); return !!c && E.duoSet(s, c).ok; }
  const fundOk = n => c => typeof c.n === 'string' && Number.isInteger(c.seed) && c.seed >= 0 && c.seed < 4294967296 && c.calm > 0 && c.calm <= 1 && Array.isArray(c.line) && c.line.length >= 61 && c.line.length <= 71 && c.line.every(v => Number.isFinite(v) && v > 0 && v < 60);
  const fund = n => { const px = E.fundPx(X.s().co), far = x => Math.abs(Math.log((x.d && x.d.px > 0 ? x.d.px : 100) / px)); (box[n + '0'] || []).sort((a, b) => far(a) - far(b)); const c = Math.random() < .67 ? take(String(n), 0, fundOk(n)) : null; setTimeout(() => pull(String(n), 0), 0); return c; };
  async function put(kind, r, d) { if (!X.on || hidden() || !d) return; try { await call('duel_put', { p_kind: kind, p_r: r, p_data: { ...d, e: E.ERA } }); } catch (e) { /* this one is not kept */ } }
  async function tell() { const s = X.s(); if (!X.on || hidden() || !s.me) return; const b = { p_name: s.me.name, p_look: [X.look().replace(/~/g, ''), s.me.cc || '', ...(s.big && s.big.duo || [0, 0]), s.co && s.co.st === 'live' ? encodeURIComponent(s.co.name.replace(/~/g, '')) : '', E.ERA].join('~'), p_worth: s.co && s.co.st === 'live' ? CODE + Math.round(100 * E.fundPx(s.co)) : 0, p_day: s.day, p_rank: s.job ? s.desk.rank : 0, p_net: s.job ? E.netTotal(s) : 0, p_job: !!s.job }, t = JSON.stringify(b); if (t === told || Date.now() - toldAt < 45000) return; toldAt = Date.now(); try { await call('new_tell', b); told = t; } catch (e) { /* next time */ } }
  async function board(now) { if (!X.on || !now && Date.now() - listAt < 120000) return false; listAt = Date.now(); try { const l = await call('new_board', {}); if (!Array.isArray(l)) return false; list = l.filter(x => x && typeof x.n === 'string' && Number.isInteger(x.r) && x.r >= 0 && x.r <= E.topRank && +String(x.look || '').split('~')[5] === E.ERA).map(x => ({ ...x, net: +x.net || 0, px: +x.worth > CODE && +x.worth < CODE + 1e9 ? +x.worth - CODE : 0 })); return true; } catch (e) { return false; } }
  async function leave() { told = ''; try { await call('new_leave', {}); } catch (e) { /* nothing was there */ } }
  return { bank, fund, pull, put, tell, board, leave, hidden, get list() { return list || []; } };
};
