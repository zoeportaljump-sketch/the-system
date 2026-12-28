/* Background music, written for this game (six pieces in the music folder). One piece for each place; it fades over when you go somewhere else.
   Every piece comes to an end, rests for a few seconds and starts again. Only the minute of a round is cut to the clock.
   Browsers allow music only after a tap. The switch is in Settings and this device remembers it. The sound button at the top mutes everything. */
const Music = (() => {
  const KEY = 'system-game-music', LONG = { home: 120.36841, story: 115, croc: 101.69565, night: 123.27025, desk: 109.92306, ceo: 60 }, LOUD = .42, FADE = 1.4, V = 1;
  let on = true, ctx = null, now = null, want = () => '', clock = () => 0, asked = '', since = 0, tapped = false; const place = { story: 24 }; /* the melody comes in at 24: the opening film is short */ try { on = localStorage.getItem(KEY) !== '0'; } catch (e) { /* on */ }
  const url = k => `music/${k}.mp3?v=${V}`, live = () => on && tapped && Sound.on && !document.hidden;
  const at = n => n.from + (ctx.currentTime - n.t0) % LONG[n.k]; // seconds into the piece
  function fade(n, long = FADE) { if (!n || n.gone) return; n.gone = true; if (n.k !== 'ceo') { const p = at(n) % LONG[n.k]; place[n.k] = p > LONG[n.k] - 18 ? 0 : p; } const t = ctx.currentTime; n.g.gain.cancelScheduledValues(t); n.g.gain.setValueAtTime(n.g.gain.value, t); n.g.gain.linearRampToValueAtTime(0, t + long); try { n.src.stop(t + long + .05); } catch (e) { /* over already */ } }
  async function start(k) {
    asked = k; since = Date.now(); const old = now; now = null; fade(old); if (!k) return;
    try {
      const r = await fetch(url(k)); if (!r.ok) throw 0; const raw = await r.arrayBuffer(); if (asked !== k) return;
      const buf = await new Promise((ok, no) => { const p = ctx.decodeAudioData(raw, ok, no); if (p && p.catch) p.catch(no); }); if (asked !== k || !live()) { if (asked === k) asked = ''; return; }
      const src = ctx.createBufferSource(), g = ctx.createGain(), L = LONG[k], from = k === 'ceo' ? Math.max(0, Math.min(L - .3, clock())) : /* a round: the music is exactly where the clock is */ place[k] || 0; src.buffer = buf; src.loop = true; src.loopStart = .2; src.loopEnd = .2 + L; src.connect(g).connect(ctx.destination);
      const t = ctx.currentTime; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(LOUD, t + (k === 'ceo' ? .25 : FADE)); src.start(t, .25 + from); now = { k, src, g, from, t0: t };
    } catch (e) { setTimeout(() => { if (asked === k && !now) asked = ''; }, 20000); /* no net: try again later */ }
  }
  function look() {
    if (!live()) { if (now || asked) { asked = ''; const old = now; now = null; if (ctx) fade(old, .3); } return; }
    if (!ctx) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ctx = new A(); } if (ctx.state !== 'running') { ctx.resume().catch(() => {}); return; }
    const k = want(); if (k !== asked) start(k);
  }
  for (const e of ['pointerup', 'keydown', 'touchend']) addEventListener(e, () => { tapped = true; look(); }, true);
  document.addEventListener('visibilitychange', () => { look(); if (ctx && document.hidden) setTimeout(() => { if (document.hidden && ctx) ctx.suspend().catch(() => {}); }, 500); });
  setInterval(look, 400);
  return { from(f, c) { want = f; clock = c; }, warm(k) { if (on && Sound.on) fetch(url(k)).catch(() => {}); }, flip() { on = !on; try { localStorage.setItem(KEY, on ? '1' : '0'); } catch (e) { /* until reload */ } look(); }, get on() { return on; }, get now() { return now ? now.k : ''; } };
})();
