/* The new server: who plays there, and recordings to play against somebody who is not here. Nothing happens until account/new-server.sql ran; the game then uses computer players.
   X: { on, net() -> the online storage or null, s(), E, look() } */
const Duels = X => {
  const era = () => X.s().big.era; // the season your own run belongs to
  const CODE = 9e14; // the table has one number for everybody: CODE plus the share price in cents, or 0 without a company
  const KEY = 'system-game-duels', E = X.E, box = {}, asked = {}; let list = null, told = '', toldAt = 0, listAt = 0;
  const seen = () => { try { const l = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(l) ? l.filter(Number.isSafeInteger) : []; } catch (e) { return []; } };
  const mark = id => { try { localStorage.setItem(KEY, JSON.stringify([...seen().filter(x => x !== id), id].slice(-300))); } catch (e) { /* may come again */ } };
  const call = async (fn, body) => { const net = X.on ? X.net() : null; if (!net) return null; return net.fresh(fn, body); };
  const hidden = () => !!X.s().did.nolist;
  // Looks for recordings once in a while, never while somebody waits for it
  async function pull(kind, r) { const k = kind + r; if (!X.on || (box[k] || []).length || Date.now() - (asked[k] || 0) < 60000) return; asked[k] = Date.now(); try { const l = await call('duel_get', { p_kind: kind, p_r: r, p_skip: seen() }); if (Array.isArray(l)) box[k] = l; } catch (e) { /* computer players */ } }
  const take = (kind, r, ok) => { const l = box[kind + r] || []; while (l.length) { const x = l.shift(), c = { id: x.id, n: x.n, look: String(x.look || '').split('~').slice(0, 6).join('~'), r: x.r, ...x.d }; if (c.e === era() && ok(c)) { mark(x.id); return c; } } return null; };
  // The bank: about two days in three, if there is somebody
  let day = 0; function bank() { const s = X.s(); if (!X.on || !E.duoCan(s)) return false; const r = s.desk.rank; const at = s.day * 10 + (s.today.bouts || 0); pull('b', r); if (day === at || !(box['b' + r] || []).length) return false; day = at; if (Math.random() > .67) return false; const c = take('b', r, E.recOk); return !!c && E.duoSet(s, c).ok; }
  const fundOk = n => c => typeof c.n === 'string' && Number.isInteger(c.seed) && c.seed >= 0 && c.seed < 4294967296 && c.calm > 0 && c.calm <= 1 && Array.isArray(c.line) && c.line.length >= 61 && c.line.length <= 71 && c.line.every(v => Number.isFinite(v) && v > 0 && v < 60);
  const fund = n => { const px = E.fundPx(X.s().co), far = x => Math.abs(Math.log((x.d && x.d.px > 0 ? x.d.px : 100) / px)); (box[n + '0'] || []).sort((a, b) => far(a) - far(b)); const c = Math.random() < .67 ? take(String(n), 0, fundOk(n)) : null; setTimeout(() => pull(String(n), 0), 0); return c; };
  async function put(kind, r, d) { if (!X.on || hidden() || !d) return; try { await call('duel_put', { p_kind: kind, p_r: r, p_data: { ...d, e: era() } }); } catch (e) { /* this one is not kept */ } }
  async function tell(now) { const s = X.s(); if (!X.on || hidden() || !s.me) return; let b = { p_name: s.me.name, p_look: [X.look().replace(/~/g, ''), s.me.cc || '', ...(s.big && s.big.duo || [0, 0]), s.co && s.co.st === 'live' ? encodeURIComponent(s.co.name.replace(/~/g, '')) + '|' + (s.co.n || 0) : '', era()].join('~'), p_worth: s.co && s.co.st === 'live' ? CODE + Math.round(100 * E.fundPx(s.co)) : 0, p_day: s.day, p_rank: s.job ? s.desk.rank : 0, p_net: s.job ? E.netTotal(s) : 0, p_job: !!s.job }, t = JSON.stringify(b = { ...b, p_look: b.p_look + '~' + E.vsLine(s, 476 - b.p_look.length).join('~') + '~' + X.life() + '~' + X.gear() }); if (t === told || now !== true && Date.now() - toldAt < 45000) return; toldAt = Date.now(); try { await call('new_tell', b); told = t; } catch (e) { /* next time */ } }
  async function board(now) { if (!X.on || !now && Date.now() - listAt < 120000) return false; listAt = Date.now(); try { const l = await call('new_board', {}); if (!Array.isArray(l)) return false; list = l.filter(x => x && typeof x.n === 'string' && Number.isInteger(x.r) && x.r >= 0 && x.r <= E.topRank && +String(x.look || '').split('~')[5] === era()).map(x => ({ ...x, net: +x.net || 0, px: +x.worth > CODE && +x.worth < CODE + 1e9 ? +x.worth - CODE : 0 })).map(x => { const p = String(x.look).split('~'); return { ...x, look: p.slice(0, 6).join('~'), ...E.vsRead(p[6], p[7]), life: p[8] || '', gear: p[9] || '' }; }); E.npcReal(Array.from({ length: E.NPCS }, (_, i) => list.filter(x => !x.me && x.vs[i]).reduce((a, x) => a.map((v, k) => v + x.vs[i][k]), [0, 0, 0, 0]))); return true; } catch (e) { return false; } }
  /* Three to five seconds of looking. Somebody real who looks at the same moment comes first. done gives { hit, off }: hit = { id, seed, host, mine, his } or null, off: you stopped it */
  let none = false; // the table is not there yet
  const can = () => X.on && !none && !!X.net() && !hidden() && !!X.s().me;
  const who = () => { const s = X.s(); return { n: s.me.name.slice(0, 24), look: [X.look().replace(/~/g, ''), s.me.cc || '', ...(s.big && s.big.duo || [0, 0]), s.co && s.co.st === 'live' ? encodeURIComponent(s.co.name.replace(/~/g, '')) + '|' + (s.co.n || 0) : ''].join('~').slice(0, 600), e: era() }; };
  function seek(kind, data) {
    const from = Date.now(), end = from + 3000 + Math.random() * 2000; let off = false, wake = null;
    const nap = ms => new Promise(f => { const t = setTimeout(f, ms); wake = () => { clearTimeout(t); f(); }; }), fit = m => m && m.his && m.his.e === era() && typeof m.his.n === 'string' ? m : null;
    const done = (async () => { let m = null, ask = can(); const mine = ask ? { ...who(), ...data } : null; try { while (ask && !m && !off && Date.now() < end) { m = fit(await call('live_find', { p_kind: kind, p_data: mine })); if (!m) await nap(Math.max(0, Math.min(1000, end - Date.now()))); } if (ask && !m) m = fit(await call('live_stop', {})); } catch (e) { if (e && e.status === 404) none = true; }
      if (m && off) { agree(m, false); m = null; } while (!off && Date.now() < (m ? from + 1500 : end)) await nap(Math.max(10, (m ? from + 1500 : end) - Date.now())); return { hit: m, off }; })();
    return { past: () => Date.now() - from, stop: () => { off = true; if (wake) wake(); }, done };
  }
  // Both have to say yes before a battle between two real players starts
  async function agree(hit, yes) {
    const say = l => go(hit.id, l).catch(() => null); if (!yes) { say({ no: 1 }); return false; }
    for (const end = Date.now() + 14000; Date.now() < end;) { const a = await say({ acc: 1 }), d = a && a.l; if (d && d.no) return false; if (d && (d.acc || d.l)) return true; await new Promise(f => setTimeout(f, 700)); }
    say({ no: 1 }); return false;
  }
  const go = (id, line) => call('live_go', { p_id: id, p_line: line }); // { l: his line, s: seconds since he was last here }
  // ok, asked or an error. yes: ask, or say yes to who asked you. Without it: no, or no longer
  const friend = async (id, yes) => { const r = await call('new_friend', { p_id: id, p_yes: yes }); await board(true); return r; };
  async function leave() { told = ''; try { await call('new_leave', {}); } catch (e) { /* nothing was there */ } }
  return { friend, can, seek, agree, go, bank, fund, pull, put, tell, board, leave, hidden, get list() { return list || []; } };
};
