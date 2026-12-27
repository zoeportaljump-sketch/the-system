/* The live line: who opens a round, the price every second, and "you have mail". Only the database speaks on it (account/live.sql), players listen.
   It is a plain web socket. When it does not work, nothing breaks: the game asks every few seconds, as before. */
const Live = X => { // X: what the game lends, see ui.js
  const LANG = window.SG_LANG || 'yue', L = (en, yue, tw, cn) => ({ en, yue, tw, cn })[LANG], S = {}, seats = {}, topics = new Map(), off = new Set(); const again = {}; let ws = null, ref = 0, beat = 0, tries = 0, next = 0, hid = 0, opening = false, passAt = 0;
  const esc = X.esc, secs = r => r.phase === 'soon' ? Math.max(0, Math.ceil((r.t - Date.now()) / 1000)) : Math.max(0, Math.ceil(60 - (Date.now() - r.t0) / 1000));
  const send = (topic, event, payload) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify({ topic, event, payload, ref: String(++ref), join_ref: topics.get(topic.slice(9)) || null })); };
  let pass = '';
  function join(t) { if (topics.has(t) || !ws || ws.readyState !== 1) return; const n = String(ref + 1); topics.set(t, n); ref++; ws.send(JSON.stringify({ topic: 'realtime:' + t, event: 'phx_join', payload: { config: { broadcast: { ack: false, self: false }, presence: { key: '' }, postgres_changes: [], private: true }, access_token: pass }, ref: n, join_ref: n })); }
  function leave(t) { if (!topics.has(t)) return; send('realtime:' + t, 'phx_leave', {}); topics.delete(t); }
  async function connect() {
    if (ws || opening || !X.on() || document.visibilityState !== 'visible' || Date.now() < next) return; opening = true;
    try { const p = await X.pass(); pass = p.token; passAt = Date.now(); const w = new WebSocket(`${p.url.replace(/^http/, 'ws')}/realtime/v1/websocket?apikey=${encodeURIComponent(p.key)}&vsn=1.0.0`); ws = w; topics.clear(); for (const k in again) delete again[k]; // refused: the first caller of the day comes before the server is ready, so ask again
      w.onopen = () => { join('cc:market'); join('cc:user:' + X.uid()); for (const id in S) join('cc:fund:' + id); clearInterval(beat); beat = setInterval(() => send('phoenix', 'heartbeat', {}), 25000); };
      w.onmessage = e => { let m; try { m = JSON.parse(e.data); } catch (x) { return; } const t = String(m.topic).replace(/^realtime:/, ''); if (m.event === 'phx_reply' && m.payload && m.ref === topics.get(t)) { if (m.payload.status === 'ok') { tries = 0; delete again[t]; if (t === 'cc:market') ready(); } else { topics.delete(t); const n = again[t] = (again[t] || 0) + 1; if (n < 6) setTimeout(() => { if (ws === w) join(t); }, 1500 * n); } } else if (m.event === 'broadcast' && m.payload) heard(t, m.payload.event, m.payload.payload || {}); };
      w.onclose = w.onerror = () => { if (ws !== w) return; ws = null; clearInterval(beat); topics.clear(); next = Date.now() + Math.min(60000, 2000 * 2 ** tries++); try { w.close(); } catch (x) { /* closed */ } };
    } catch (e) { next = Date.now() + Math.min(60000, 5000 * 2 ** tries++); } opening = false;
  }
  function hang() { const w = ws; ws = null; clearInterval(beat); topics.clear(); if (w) try { w.close(); } catch (e) { /* closed */ } }
  async function ready() { try { for (const x of await X.market('now', {})) { const r = room(x.id, x); r.phase = 'on'; r.t0 = Date.now() - x.s * 1000; r.p = +x.now; if (r.line.length < 2) r.line.push([x.s, r.p]); follow(x.id); } show(); X.changed(); } catch (e) { /* the next bell */ } }
  const room = (id, x) => S[id] || (S[id] = { id, firm: x.firm || '', who: x.who || '', p0: +x.p, p: +x.p, line: [[0, +x.p]], phase: '', t0: Date.now(), t: 0 });
  const wants = id => X.pinned(id) || X.watching() === id, follow = id => { if (wants(id)) join('cc:fund:' + id); };
  function heard(t, ev, d) {
    if (ev === 'mail') return X.mail(); if (ev === 'deal') return X.deal(d); if (ev === 'here' || ev === 'mood') return X.here(ev, d); if (ev === 'seats') { seats[t.slice(8)] = { n: +d.n || 0, who: Array.isArray(d.who) ? d.who.map(String) : [] }; return; } const id = String(d.id || ''); if (!id) return;
    if (ev === 'soon') { delete S[id]; off.delete(id); const r = room(id, d); r.phase = 'soon'; r.t = Date.now() + (+d.left || 10) * 1000; follow(id); if (wants(id)) X.play('ok'); }
    else if (ev === 'start') { const r = room(id, d); r.quiet = false; r.firm = d.firm || r.firm; r.phase = 'on'; r.t0 = Date.now(); r.p0 = r.p = +d.p; r.line = [[0, r.p]]; follow(id); X.start(id); }
    else if (ev === 'px') { const quiet = !S[id], r = room(id, quiet ? { p: d.was || d.p } : d); if (quiet) r.quiet = true; r.phase = 'on'; r.t0 = Date.now() - d.s * 1000; r.p = +d.p; r.line.push([+d.s, r.p]); X.price(id, r.p); }
    else if (ev === 'end') { const r = S[id]; if (r) { r.phase = 'end'; r.p = +d.p; r.line.push([60, r.p]); r.t = Date.now() + 6000; } X.end(id); }
    show();
  }

  /* ---------- the strip above the buttons: only somebody you pinned or hold ---------- */
  const el = document.createElement('div'); el.id = 'livebar'; el.hidden = true; document.body.append(el);
  const pct = r => { const c = r.p / r.p0 - 1; return `<em class="${c < 0 ? 'down' : 'up'}">${c < 0 ? '−' : '+'}${Math.abs(c * 100).toFixed(1)}%</em>`; };
  function wave(r, W, H) { const v = r.line.map(x => x[1]), lo = Math.min(r.p0, ...v), hi = Math.max(r.p0, ...v), R = hi - lo || r.p0 * .004, X0 = s => 3 + Math.min(60, s) / 60 * (W - 9), Y = p => 4 + (hi - p) / R * (H - 8), z = r.line[r.line.length - 1]; return `<svg class="lwave ${r.p < r.p0 ? 'dn' : 'up'}" viewBox="0 0 ${W} ${H}" aria-hidden="true"><path class="lz" d="M3 ${Y(r.p0).toFixed(1)}H${W - 3}"/><path d="M${r.line.map(x => `${X0(x[0]).toFixed(1)} ${Y(x[1]).toFixed(1)}`).join('L')}"/><circle cx="${X0(z[0]).toFixed(1)}" cy="${Y(z[1]).toFixed(1)}" r="3.4"/></svg>`; }
  function show() {
    for (const id in S) { const r = S[id]; if (r.phase === 'end' && Date.now() > r.t || r.phase === 'on' && Date.now() - r.t0 > 75000 || r.phase === 'soon' && Date.now() - r.t > 20000) { delete S[id]; if (X.watching() !== id) leave('cc:fund:' + id); } }
    const l = Object.values(S).filter(r => !r.quiet && X.pinned(r.id) && !off.has(r.id) && X.watching() !== r.id).sort((a, b) => (a.phase === 'end') - (b.phase === 'end') || (a.phase === 'soon') - (b.phase === 'soon')), r = l[0], host = X.host(); if (!r || !host) { el.hidden = true; return; }
    if (el.parentNode !== host) host.append(el); el.hidden = false; el.classList.toggle('insheet', host !== document.body); const n = secs(r), key = r.id + r.phase + n + r.p + l.length; if (el.dataset.key === key) return; el.dataset.key = key;
    el.innerHTML = `${X.chip(r.id)}<span class="lwho"><b>${esc(r.firm)}${l.length > 1 ? `<i>+${l.length - 1}</i>` : ''}</b><small class="num">${r.phase === 'soon' ? n ? L(`Opens in ${n} s`, `${n} 秒後開市`, `${n} 秒後開盤`, `${n} 秒后开盘`) : L('Opening', '開市喇', '開盤了', '开盘了') : r.phase === 'on' ? L(`${n} s left `, `仲有 ${n} 秒 `, `還有 ${n} 秒 `, `还有 ${n} 秒 `) + pct(r) : L('Closed ', '收市 ', '收盤 ', '收盘 ') + pct(r)}</small></span>${r.phase === 'soon' ? '<span></span>' : wave(r, 76, 34)}<button type="button" class="lgo" data-act="live-go" data-id="${r.id}">${r.phase === 'end' ? L('See', '睇', '查看', '查看') : L('Go in', '入去', '進去', '进去')}</button><button type="button" class="lx" data-act="live-off" data-id="${r.id}" aria-label="${L('Hide', '收埋', '收起', '收起')}">×</button><u style="width:${r.phase === 'soon' ? n * 10 : r.phase === 'on' ? n / 60 * 100 : 0}%"></u>`;
  }
  setInterval(() => { if (document.visibilityState === 'hidden') { hid = hid || Date.now(); if (Date.now() - hid > 60000 && ws) hang(); return; } hid = 0; if (!X.on()) { if (ws) hang(); return; } connect(); if (ws && Date.now() - passAt > 6e5) { passAt = Date.now(); X.pass().then(p => { pass = p.token; for (const t of topics.keys()) send('realtime:' + t, 'access_token', { access_token: pass }); }).catch(() => {}); } }, 2000);
  setInterval(() => { if (!el.hidden || Object.keys(S).length) show(); }, 250);
  setInterval(() => X.glow(Object.values(S).some(r => r.phase !== 'end' && X.pinned(r.id))), 1000); // the market button glows while one of yours trades document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { next = 0; tries = 0; connect(); } });
  // Somebody looks at one fund: its price comes every second, and the owner sees the name
  function sit(id) { join('cc:fund:' + id); if (S[id]) X.market('sit', { p_fund: id, p_who: X.name() }).catch(() => {}); }
  return { sit, stand: id => { if (!S[id] || !X.pinned(id)) leave('cc:fund:' + id); }, of: id => S[id] || null, secs, wave, seats: id => { join('cc:fund:' + id); return seats[id] || { n: 0, who: [] }; }, fresh: id => { delete seats[id]; join('cc:fund:' + id); }, ok: () => !!ws && ws.readyState === 1, hear: heard, acts: { 'live-go': d => { const r = S[d.id]; X.enter(d.id, r); }, 'live-off': d => { off.add(d.id); show(); } } };
};
