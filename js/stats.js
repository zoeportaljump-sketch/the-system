/* Counts how the game is played, so it can be made better. Guests count too. See account/stats.sql.
   Sent: a random number for this browser, minutes, day, worth, chapter, home, how often each button was used, and which answer was picked.
   Never sent: your name, your email, your account. Turn it off on the privacy page. */
(function () {
  const ID = 'system-game-stats', OFF = 'system-game-nostats', KEY = 'system-game-v1' + (() => { try { const n = +localStorage.getItem('system-game-slot') || (localStorage.getItem('system-game-v1') ? 1 : 6); return n > 1 && n <= 6 ? '-' + n : ''; } catch (e) { return ''; } })(); // the life being played
  const server = window.STATS_TEST || (/\.github\.io$/.test(location.hostname) && ONLINE.url ? ONLINE : null);
  const off = () => { try { return localStorage.getItem(OFF) === '1' || navigator.globalPrivacyControl === true || navigator.doNotTrack === '1'; } catch (e) { return true; } };
  if (!server || window.top !== window || !crypto.randomUUID) return;
  const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/London' });
  const PLACED = ['visit', 'use-thing'], SKIP = /^(close|creator|plan-amount|span|nudge|pick|desk-(set|next)|home-part)/;
  const PICKS = { choose: d => d.ev + ':' + d.i, guess: d => d.d, upgrade: d => d.k, buy: d => d.t, short: d => d.t }; // which one was picked, next to the plain count
  let sent = '', last = Date.now(), ticks = 0;
  function mine() { // today's line, kept in the browser so a refresh does not start over
    let x = null; try { x = JSON.parse(localStorage.getItem(ID)); } catch (e) { /* new */ }
    if (!x || !x.id) x = { id: crypto.randomUUID() };
    if (x.date !== today()) x = { id: x.id, date: today(), secs: 0, acts: {} };
    return x;
  }
  const keep = x => { try { localStorage.setItem(ID, JSON.stringify(x)); } catch (e) { /* not counted */ } };
  function send() {
    if (off()) return;
    const x = mine(); let s; try { s = Engine.parse(localStorage.getItem(KEY)); } catch (e) { return; } // parse also brings old saves up to date
    if (!s || !s.day) return;
    if (!Engine.traded(s)) return keep(x); // a player counts from the first trade
    keep(x); // the random number has to stay, or somebody who taps nothing is counted again each time
    const body = JSON.stringify({ p_device: x.id, p_date: x.date, p: { minutes: Math.min(1440, Math.round(x.secs / 60)), day: s.day, worth: Math.max(0, Math.min(1e11, Math.round(Engine.worth(s)))), chapter: s.phase === 'free' && !s.debt ? 2 : 1, home: s.home || '', signed: !!localStorage.getItem('system-game-session'), phone: matchMedia('(pointer: coarse)').matches, lang: localStorage.getItem('system-game-lang') === 'en' ? 'en' : 'yue', acts: x.acts } });
    if (body === sent) return;
    sent = body;
    fetch(server.url + '/rest/v1/rpc/log_play', { method: 'POST', body, keepalive: true, headers: { apikey: server.key, 'Content-Type': 'application/json' } }).catch(() => { sent = ''; });
  }
  document.addEventListener('click', e => {
    last = Date.now(); if (off()) return;
    const b = e.target.closest('[data-act]'); if (!b || b.disabled || SKIP.test(b.dataset.act)) return;
    const x = mine(), k = b.dataset.act + (PLACED.includes(b.dataset.act) && b.dataset.to ? ':' + b.dataset.to : '');
    if (k.length > 30 || (!x.acts[k] && Object.keys(x.acts).length >= 110)) return;
    x.acts[k] = (x.acts[k] || 0) + 1;
    const p = PICKS[k] ? k + ':' + PICKS[k](b.dataset) : '';
    if (p && p.length <= 30 && (x.acts[p] || Object.keys(x.acts).length < 60)) x.acts[p] = (x.acts[p] || 0) + 1;
    keep(x);
  }, true);
  document.addEventListener('played', e => { // things that happen without a button, like the meals of the daily routine
    const { k, n } = e.detail; if (off() || !(n > 0)) return;
    const x = mine(); if (!x.acts[k] && Object.keys(x.acts).length >= 110) return;
    x.acts[k] = (x.acts[k] || 0) + n; keep(x);
  });
  setInterval(() => {
    if (document.visibilityState !== 'visible' || Date.now() - last > 60000 || off()) return;
    const x = mine(); x.secs += 15; keep(x);
    if (++ticks % 8 === 0) send(); // every two minutes of play
  }, 15000);
  setTimeout(send, 5000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') send(); });
})();
