/* How many people played, for the Back office. One list for every number, so that no two pages disagree.
   A person is a name, not a browser: the same name on a phone, a computer and as a guest is one. Counted from the first trade on. The owner counts too, through the online save. */
const Heads = (() => {
  const DEAL = /^(buy|sell|short|trade|idx-open)(:|$)/, SURE = Date.parse('2026-12-24T03:21:00Z'); // from this moment on the game itself only writes a line after a first trade
  const num = n => Number.isFinite(+n) ? +n : 0, key = name => 'n:' + String(name).trim().toLowerCase(), uk = t => new Date(t).toLocaleDateString('en-CA', { timeZone: 'Europe/London' });
  const played = r => !!String(r.name || '').trim() && (r.traded === true || num(r.day) > 1 || Date.parse(r.last_at) >= SURE || (Array.isArray(r.acts) && r.acts.some(a => DEAL.test(String(a && a[0])))));
  // rows: one line per browser, life and day. saves: the signed-in players [{ name, key, at, time: [{ date, secs }], traded }]
  function days(rows, saves) {
    const all = {}, first = {}, put = (date, who, signed, secs) => { const d = all[date] = all[date] || {}, x = d[who] = d[who] || { signed: false, net: 0, own: 0 }; x.signed = x.signed || signed; if (signed === 'save') x.net += secs; else x.own += secs; if (!first[who] || date < first[who]) first[who] = date; };
    const old = {}; for (const r of [...rows].sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0)) { // the clock of a life runs on from day to day: today is what came on top
      const k = r.who + '/' + r.life, had = old[k], secs = had === undefined ? num(r.secs) : Math.max(0, num(r.secs) - had); old[k] = num(r.secs); if (played(r)) put(String(r.date), key(r.name), r.signed === true, Math.min(86400, secs)); }
    for (const p of saves) if (p.traded) { const who = p.name ? key(p.name) : 'k:' + p.key; for (const t of p.time) put(String(t.date), who, 'save', num(t.secs)); const at = uk(p.at); if (!(all[at] || {})[who]) put(at, who, 'save', 0); }
    return Object.keys(all).sort().reverse().map(date => { const l = Object.entries(all[date]); return { date, people: l.length, fresh: l.filter(([w]) => first[w] === date).length, guests: l.filter(([, x]) => !x.signed).length, minutes: l.reduce((n, [, x]) => n + Math.max(x.net, x.own), 0) / l.length / 60 }; });
  }
  // Playing now: a save in the last five minutes, or a guest seen in the last five minutes
  const now = (visits, saves) => new Set([...saves.filter(p => Date.now() - new Date(p.at) <= 300000).map(p => p.name ? key(p.name) : 'k:' + p.key), ...visits.filter(r => r.p && num(r.ago) <= 300 && played({ ...r.p, last_at: 0 })).map(r => key(r.p.name))]).size;
  // The newest line of every person
  const once = l => { const seen = new Set(); return [...l].sort((a, b) => num(a.ago) - num(b.ago)).filter(r => { const k = key(r.p.name); return !seen.has(k) && seen.add(k); }); };
  return { days, now, once };
})();
