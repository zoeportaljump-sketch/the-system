/* Background music, written for this game (six pieces in the music folder). One piece for each place; it fades over when you go somewhere else.
   Every piece comes to an end, rests for a few seconds and starts again. Only the minute of a round is cut to the clock.
   Browsers allow music only after a tap. The switch and the volume are behind the sound button (volume.js) and in Settings; this device remembers them. */
const Music = (() => {
  const KEY = 'system-game-music', LONG = { home: 120.36841, story: 115, croc: 101.69565, night: 123.27025, desk: 109.92306, shop: 87.18181, cafe: 83.34481, lab: 85.51694, club: 122.56522, ceo: 60 }, FADE = 1.4, V = 1;
  // How loud each file is played. Measured (LUFS), for headphones and for the small speaker of a phone, which has no bass: every piece ends near -25, half as loud as a song in a music app. The results are 3 louder
  const GAIN = { home: 0.556, story: 0.481, croc: 0.414, night: 0.534, desk: 0.493, shop: 0.53, cafe: 0.444, lab: 0.484, club: 0.556, ceo: 0.495, win: 0.389, great: 0.391, lose: 0.479 };
  let vol = 50, out = null, on = true, ctx = null, now = null, want = () => '', clock = () => 0, asked = '', since = 0, tapped = false, still = null, last = 0; const box = {}, place = { story: 24 }; /* the melody comes in at 24: the opening film is short */ try { const m = localStorage.getItem(KEY); on = m ? m !== '0' : Sound.on; /* who had all sound off before there was music, gets no music */ const v = localStorage.getItem(KEY + '-vol'); if (v !== null && +v >= 0 && +v <= 100) vol = +v; } catch (e) { /* on */ }
  /* What was playing when you left, and how far it was: the next visit begins with it, on the cover already, and goes on in the game until you go somewhere that has other music */
  const LAST = KEY + '-at'; let kept = '', carry = '', scene0 = null, ahead = {}; try { const v = JSON.parse(localStorage.getItem(LAST)); if (Array.isArray(v) && LONG[v[0]] && v[0] !== 'ceo') { kept = v[0]; if (v[1] >= 0 && v[1] < LONG[kept] - 18) place[kept] = v[1]; } } catch (e) { /* from the beginning */ }
  const wish = () => { if (!carry) return want(); if (scene0 === null) return carry; if (want() === scene0) return carry; carry = ''; scene0 = null; return want(); };
  function keep() { if (Opening.on) return; const k = still ? '' : wish(); if (!k || k === 'ceo') return; const p = now && now.k === k ? at(now) % LONG[k] : place[k] || 0; try { localStorage.setItem(LAST, JSON.stringify([k, +p.toFixed(2)])); } catch (e) { /* not kept */ } }
  const level = () => (vol / 50) ** 1.5; // 50 is the measured volume, 100 is 9 dB more
  const url = k => `music/${k}.mp3?v=${V}`, live = () => on && tapped && !document.hidden;
  const at = n => n.from + (ctx.currentTime - n.t0) % LONG[n.k]; // seconds into the piece
  function fade(n, long = FADE) { if (!n || n.gone) return; n.gone = true; if (n.k !== 'ceo') { const p = at(n) % LONG[n.k]; place[n.k] = p > LONG[n.k] - 18 ? 0 : p; } const t = ctx.currentTime; n.g.gain.cancelScheduledValues(t); n.g.gain.setValueAtTime(n.g.gain.value, t); n.g.gain.linearRampToValueAtTime(0, t + long); try { n.src.stop(t + long + .05); } catch (e) { /* over already */ } }
  const read = async k => { const r = await fetch(url(k)); if (!r.ok) throw 0; const raw = await r.arrayBuffer(); return new Promise((ok, no) => { const p = ctx.decodeAudioData(raw, ok, no); if (p && p.catch) p.catch(no); }); };
  async function start(k) {
    asked = k; since = Date.now(); const old = now; now = null; fade(old); if (!k) return;
    try {
      const buf = await (ahead[k] || read(k)); delete ahead[k]; if (asked !== k || !live()) { if (asked === k) asked = ''; return; }
      const src = ctx.createBufferSource(), g = ctx.createGain(), L = LONG[k], from = k === 'ceo' ? Math.max(0, Math.min(L - .3, clock())) : /* a round: the music is exactly where the clock is */ place[k] || 0; src.buffer = buf; src.loop = true; src.loopStart = .2; src.loopEnd = .2 + L; src.connect(g).connect(out);
      const t = ctx.currentTime; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(GAIN[k], t + (k === 'ceo' ? .25 : FADE)); src.start(t, .25 + from); now = { k, src, g, from, t0: t };
    } catch (e) { setTimeout(() => { if (asked === k && !now) asked = ''; }, 20000); /* no net: try again later */ }
  }
  /* The result of a trade: great, win or lose. The music stops, a few seconds are played, then it is quiet until open() says the result is closed. False: no music here, so the page plays its own small sound */
  let jingle = null;
  const load = k => box[k] || (box[k] = fetch(url(k)).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(raw => new Promise((ok, no) => { const p = ctx.decodeAudioData(raw, ok, no); if (p && p.catch) p.catch(no); })).catch(() => { delete box[k]; return null; }));
  function sting(k, open) {
    if (!live() || !ctx || ctx.state !== 'running') return false; still = open; const old = now; now = null; asked = ''; fade(old, .25); if (Date.now() - last < 15000) return true; last = Date.now();
    load(k).then(b => { if (!b || !still || !still() || !live()) return; const src = ctx.createBufferSource(), g = ctx.createGain(); src.buffer = b; g.gain.value = GAIN[k]; src.connect(g).connect(out); src.start(); jingle = { src, g }; src.onended = () => { if (jingle && jingle.src === src) jingle = null; }; }); return true;
  }
  function make() { if (ctx) return true; const A = window.AudioContext || window.webkitAudioContext; if (!A) return false; ctx = new A(); out = ctx.createGain(); out.gain.value = level(); const lid = ctx.createDynamicsCompressor(); lid.threshold.value = -14; lid.knee.value = 6; lid.ratio.value = 12; lid.attack.value = .003; lid.release.value = .2; const trim = ctx.createGain(); trim.gain.value = .413; out.connect(lid).connect(trim).connect(ctx.destination); /* the lid itself adds 7.7 dB: taken off again */ return true; } // the lid: whatever happens, nothing can jump out of the speaker
  function look() {
    if (!live()) { if (now || asked) { asked = ''; const old = now; now = null; if (ctx) fade(old, .3); } return; }
    if (!make()) return;
    if (ctx.state !== 'running') { ctx.resume().then(() => { if (ctx.state === 'running') look(); }).catch(() => {}); return; }
    if (still && !still()) { still = null; if (jingle) { const j = jingle; jingle = null; const t = ctx.currentTime; j.g.gain.setValueAtTime(j.g.gain.value, t); j.g.gain.linearRampToValueAtTime(0, t + .4); try { j.src.stop(t + .5); } catch (e) { /* over */ } } }
    const k = still ? '' : wish(); if (k !== asked) start(k);
  }
  for (const e of ['pointerup', 'keydown', 'touchend']) addEventListener(e, () => { tapped = true; look(); }, true);
  addEventListener('pagehide', keep); setInterval(keep, 4000);
  document.addEventListener('visibilitychange', () => { if (document.hidden) keep(); look(); if (ctx && document.hidden) setTimeout(() => { if (document.hidden && ctx) ctx.suspend().catch(() => {}); }, 500); });
  setInterval(look, 400);
  return { // the cover of somebody who comes back: read the piece now, so that it is there with the first tap. Where the browser allows music without a tap, it begins at once
    again() { carry = ['croc', 'cafe', 'lab', 'club', 'shop'].includes(kept) ? kept : ''; /* the others follow from the run itself: story, day, night, desk. It may have come from another device */ scene0 = null; if (!on || !make()) return; const k = wish(); if (k && !ahead[k]) { ahead[k] = read(k); ahead[k].catch(() => { delete ahead[k]; }); } if (ctx.state === 'running') { tapped = true; look(); } },
    inside() { if (carry) scene0 = want(); }, // you are in: it goes on until the place asks for another piece
    from(f, c) { want = f; clock = c; }, sting, duck(ms) { if (!out) return; const t = ctx.currentTime; out.gain.cancelScheduledValues(t); out.gain.setTargetAtTime(level() * .22, t, .08); out.gain.setTargetAtTime(level(), t + ms / 1000, .5); }, /* quieter for a moment */ get vol() { return vol; }, set(v) { vol = Math.max(0, Math.min(100, v)); if (out) out.gain.setTargetAtTime(level(), ctx.currentTime, .05); try { localStorage.setItem(KEY + '-vol', String(vol)); } catch (e) { /* until reload */ } }, warm(k) { if (on) fetch(url(k)).catch(() => {}); if (ctx && live()) for (const j of ['win', 'great', 'lose']) load(j); }, flip(to = !on) { on = to; try { localStorage.setItem(KEY, on ? '1' : '0'); } catch (e) { /* until reload */ } look(); }, get on() { return on; }, get now() { return now ? now.k : ''; } };
})();
