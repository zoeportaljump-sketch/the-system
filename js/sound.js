/* Short sounds, made by the browser itself: no sound files. The button at the top right turns them off, and this device remembers it.
   A tap plays one sound only. While an action runs (begin ... end) everything it asks for is collected, and the most important one is played. */
const Sound = (() => {
  const KEY = 'system-game-sound', RANK = ['tap', 'chok', 'pay', 'ok', 'coin', 'no', 'door', 'news', 'stamp', 'sleep', 'bad', 'good', 'win', 'cup', 'portal', 'odd', 'sad', 'dun', 'down', 'up'];
  const TRIM = { chok: .62, dun: .6, sad: .66, odd: .85 }; // as loud as the other sounds
  let on = true, ctx = null, out = null, open = false, want = '', last = ''; try { on = localStorage.getItem(KEY) !== '0'; } catch (e) { /* on */ }
  function ready() { // browsers only allow sound after a tap
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return false;
    if (!ctx) { ctx = new A(); out = ctx.createGain(); out.gain.value = 1; out.connect(ctx.destination); }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {}); return true;
  }
  function tone(at, hz, long, loud, kind = 'sine', to = hz) {
    const t = ctx.currentTime + .01 + at, o = ctx.createOscillator(), g = ctx.createGain(); o.type = kind; o.frequency.setValueAtTime(hz, t); if (to !== hz) o.frequency.exponentialRampToValueAtTime(to, t + long);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(loud, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + long); o.connect(g).connect(out); o.start(t); o.stop(t + long + .03);
  }
  function hiss(at, long, loud, hz, to = hz) { // wind, doors, paper
    const t = ctx.currentTime + .01 + at, n = Math.ceil(ctx.sampleRate * long), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); src.buffer = b; f.type = 'bandpass'; f.Q.value = .8; f.frequency.setValueAtTime(hz, t); f.frequency.exponentialRampToValueAtTime(to, t + long);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(loud, t + long * .3); g.gain.exponentialRampToValueAtTime(.0001, t + long); src.connect(f).connect(g).connect(out); src.start(t);
  }
  const PLAY = {
    // The blind box: one wooden knock for every box the light jumps to (v: 0 at the start, 1 at the last one), then what is in it
    chok: (v = 0) => { hiss(0, .03, .5 + v * .25, 1500 + v * 700); tone(0, 520 + v * 420, .055, .3 + v * .1, 'triangle', 300 + v * 240); },
    dun: () => { [0, .15, .32].forEach((at, i) => { tone(at, 170, i === 2 ? .3 : .13, .42, 'sine', 62); hiss(at, .05, .22, 900); }); for (const f of [196, 294, 392]) { tone(0, f, .13, .13, 'triangle'); tone(.15, f, .13, .13, 'triangle'); } for (const f of [262, 392, 523, 659, 784]) tone(.32, f, 1, .13, 'triangle'); [1047, 1319, 1568, 2093].forEach((f, i) => tone(.5 + i * .07, f, .45, .06)); },
    sad: () => { [0, .26, .56].forEach((at, i) => tone(at, 130, i === 2 ? .5 : .18, .34, 'sine', 48)); [[311, 370], [294, 349], [262, 311]].forEach((c, i) => { for (const f of c) tone([0, .26, .56][i], f, i === 2 ? 1.1 : .24, .17, 'triangle', i === 2 ? f * .84 : f); }); tone(.56, 131, 1.1, .16, 'triangle', 104); },
    odd: () => { [0, .17, .36].forEach((at, i) => { const f = [294, 370, 466][i]; tone(at, 150, .14, .28, 'sine', 70); tone(at, f, i === 2 ? .9 : .15, .16, 'triangle', i === 2 ? f * 1.06 : f); tone(at, f * 1.26, i === 2 ? .9 : .15, .1, 'triangle', i === 2 ? f * 1.34 : f * 1.26); }); [1661, 1397, 1865].forEach((f, i) => tone(.6 + i * .11, f, .35, .05)); },
    tap: () => tone(0, 620, .05, .12, 'triangle', 480),
    ok: () => { tone(0, 523, .09, .16, 'triangle'); tone(.07, 784, .14, .16, 'triangle'); },
    no: () => { tone(0, 196, .12, .2, 'triangle', 165); tone(.12, 165, .16, .2, 'triangle', 131); },
    coin: () => { tone(0, 988, .08, .16, 'triangle'); tone(.07, 1319, .3, .16, 'triangle'); },
    pay: () => { hiss(0, .07, .22, 2600); tone(.05, 440, .12, .16, 'triangle', 330); },
    door: () => { hiss(0, .32, .22, 500, 1500); tone(.26, 150, .08, .2, 'sine', 90); },
    portal: () => { hiss(0, .7, .2, 300, 2400); tone(0, 180, .7, .16, 'sine', 720); tone(.12, 270, .6, .08, 'triangle', 1080); [1175, 1568, 2093].forEach((f, i) => tone(.5 + i * .06, f, .3, .06)); },
    news: () => { tone(0, 880, .09, .13, 'square'); tone(.13, 880, .09, .13, 'square'); },
    stamp: () => { tone(0, 120, .16, .5, 'sine', 55); hiss(0, .08, .4, 900); },
    sleep: () => { tone(0, 523, .4, .14); tone(.24, 392, .45, .14); tone(.5, 262, .8, .14); },
    good: () => [523, 659, 784].forEach((f, i) => tone(i * .09, f, .2, .16, 'triangle')),
    bad: () => [392, 330, 262].forEach((f, i) => tone(i * .13, f, .24, .17, 'triangle')),
    win: () => [659, 784, 988, 1319].forEach((f, i) => tone(i * .07, f, .22, .14, 'triangle')),
    cup: () => [523, 659, 784, 1047].forEach((f, i) => { tone(i * .1, f, i === 3 ? .6 : .18, .16, 'triangle'); tone(i * .1, f * 2, i === 3 ? .5 : .14, .05); }),
    up: () => { [392, 523, 659, 784].forEach((f, i) => tone(i * .12, f, .2, .17, 'triangle')); for (const f of [523, 659, 784, 1047]) tone(.5, f, .8, .09, 'triangle'); },
    down: () => [330, 311, 294, 220].forEach((f, i) => tone(i * .17, f, i === 3 ? .6 : .2, .18, 'triangle'))
  };
  function play(k, v) {
    if (!PLAY[k]) return; if (open) { if (RANK.indexOf(k) > RANK.indexOf(want)) want = k; return; }
    last = k; if (!on || document.hidden) return; try { if (ready()) { out.gain.value = TRIM[k] || 1; PLAY[k](v); } } catch (e) { /* the game goes on without sound */ }
  }
  return { play, begin() { open = true; want = ''; }, end() { open = false; const k = want; want = ''; if (k) play(k); }, flip(to = !on) { on = to; try { localStorage.setItem(KEY, on ? '1' : '0'); } catch (e) { /* until reload */ } }, get on() { return on; }, get last() { return last; }, names: Object.keys(PLAY) };
})();
