/* Two places bigger than the screen: the town and the bank. The camera follows the person, and you can drag to look around.
   Drawing only. Who may enter what is decided in engine.js. */
const World = (function () {
  const shade = Iso(0, 0, 1).shade;
  // Other people: the same drawing in other clothes. Give them a path [dx, dy] and they walk up and down it.
  const folk = I => (x, y, shirt, hair, { size = .7, flip = false, go = null, time = 9, extra = '' } = {}) => {
    const [X, Y] = I.at(x, y), [X2, Y2] = go ? I.at(x + go[0], y + go[1]) : [X, Y];
    const body = paint(shirt, hair);
    const inner = `<g transform="scale(${flip ? -size : size} ${size}) translate(0 -204)">${body}${extra}</g>`;
    return go ? `<g transform="translate(${X} ${Y})"><g class="pace walking" style="--dx:${X2 - X}px;--dy:${Y2 - Y}px;--t:${time}s"><g class="${X2 < X ? 'turn rev' : 'turn'}">${inner}</g></g></g>` : `<g transform="translate(${X} ${Y})">${inner}</g>`;
  };
  // The three who give tips at the trading desk, in the order of content.js: the same clothes in the bank and on the desk.
  const TIPSTER = [['#e9edf0', '#7a3a22', ''], ['#e0a850', '#5a3420', ''], ['#8a6fb0', '#1c1826', '<path d="M-6 127h9v6h-9zM6 127h9v6H6zM3 129h3" fill="#15161c" stroke="#15161c"/>']];
  const paint = (shirt, hair) => PERSON.replace('class="flip"', '').replace(/#ffc93b/g, shirt).replace(/#e5a81c/g, shade(shirt, .82)).replace(/#dba514/g, shade(shirt, .72)).replace(/#ffd766/g, shade(shirt, 1.12)).replace(/#33231f/g, hair).replace(/#6b4a3e/g, shade(hair, 1.4));
  const face = i => `<svg class="face" viewBox="-27 98 54 54" aria-hidden="true"><path d="M-27 98h54v54h-54z" fill="#2a3a4c"/>${paint(TIPSTER[i][0], TIPSTER[i][1])}${TIPSTER[i][2]}</svg>`;
  // The place on the page: a window (frame) onto a bigger picture (world), then a row of shortcuts.
  const html = (svg, cam, rects, act) => `<div class="frame" style="aspect-ratio:${cam.vw}/${cam.vh}"><div class="world" style="width:${cam.w / cam.vw * 100}%">${svg}${Object.entries(rects).map(([k, [x, y, w, h]]) =>
    `<button type="button" class="spot at-${k}" data-act="${act}" data-to="${k}" style="left:${x / cam.w * 100}%;top:${y / cam.h * 100}%;width:${w / cam.w * 100}%;height:${h / cam.h * 100}%"><span></span></button>`).join('')}</div></div><div class="chips"></div>`;
  function label(el, words, locked, act, here) {
    for (const k in words) { const b = el.querySelector('.spot.at-' + k); if (!b) continue; b.classList.toggle('locked', !!locked[k]); b.setAttribute('aria-label', (words[k] || '?').replace(/<[^>]*>/g, ' ')); b.firstChild.innerHTML = words[k] + (locked[k] ? `<small>${locked[k]}</small>` : ''); }
    el.querySelector('.chips').style.setProperty('--n', here.length > 4 ? 3 : 4);
    el.querySelector('.chips').innerHTML = here.map(k => `<button type="button" class="chip${locked[k] ? ' locked' : ''}" data-act="${act}" data-to="${k}">${words[k]}</button>`).join('');
  }
  /* Sliding glass doors in the gaps of walls that run along x: { key: [x, y, width] }. One opens by itself when somebody who may come in walks up to it,
     and shuts again behind them. It slides along the wall, on a rail above and a groove in the floor. The box says who may: class open-key. */
  const sliders = (I, DOORS) => {
    const { at, poly } = I; let off = {}, watching = false;
    const door = (k, h = 58) => {
      const [x, y, w] = DOORS[k], O = at(0, 0), D = at(w * .94, 0), on = (u, v) => at(x + w * u, y, h * v), part = (l, col, more = '') => poly(l.map(c => on(...c)), col, more), all = [[0, 0], [1, 0], [1, 1], [0, 1]];
      return part([[0, 0], [1.94, 0]], 'none', 'stroke="#c9d6de" stroke-width="2" opacity=".6"') + `<g class="slider ${k}" style="--sx:${(D[0] - O[0]).toFixed(1)}px;--sy:${(D[1] - O[1]).toFixed(1)}px">${part(all, '#9fdcf0', 'opacity=".42"') + part([[.2, .06], [.42, .06], [.8, .94], [.58, .94]], '#fff', 'opacity=".4"') // the pane and the light on it
        + part(all, 'none', 'stroke="#e9f7fc" stroke-width="2.400" stroke-linejoin="round"') + part([[0, 0], [1, 0], [1, .07], [0, .07]], '#c9d6de') + part([[.14, .34], [.14, .66]], 'none', 'stroke="#ffd66b" stroke-width="3.200" stroke-linecap="round"')}</g>` + part([[-.04, 1], [1.98, 1], [1.98, 1.07], [-.04, 1.07]], '#dfe8ee');
    };
    // The doors look at where you are, many times a second, for as long as you walk
    const floor = el => { const m = new DOMMatrixReadOnly(getComputedStyle(el.querySelector('.who')).transform), O = at(0, 0), X = at(1, 0), Y = at(0, 1), a = X[0] - O[0], b = X[1] - O[1], c = Y[0] - O[0], d = Y[1] - O[1], p = m.e - O[0], q = m.f - O[1], n = a * d - b * c; return [(p * d - q * c) / n, (a * q - b * p) / n]; };
    function look(el, still) {
      const [x, y] = floor(el);
      for (const k in DOORS) { const [dx, dy, w] = DOORS[k], far = Math.abs(y - dy), before = off[k], near = Math.abs(x - dx - w / 2) < 1.3 && el.classList.contains('open-' + k), coming = before !== undefined && far < before - .001; off[k] = far; // coming closer: open early. Through it: shut soon
        const pane = el.querySelector('.slider.' + k); if (pane) pane.classList.toggle('go', near && far < (still ? .5 : coming ? 2.6 : 1.1)); }
    }
    function follow(scene) {
      if (!scene.busy || watching) return; watching = true;
      const go = () => { const el = scene.box(); if (!el.querySelector('.slider.' + Object.keys(DOORS)[0])) { watching = false; off = {}; return; } look(el, !scene.busy); if (scene.busy) requestAnimationFrame(go); else { watching = false; off = {}; } }; go();
    }
    return { door, follow };
  };
  return { folk, html, label, face, TIPSTER, sliders };
})();

const Town = (function () {
  const I = Iso(360, 130, 20), { at, box, flat, shadow, faceY, faceX, poly, shade } = I, folk = World.folk(I);
  const CAM = { w: 920, h: 600, vw: 400, vh: 350 };
  // The dearer the home, the shorter the trip to work. The Peak comes with a car.
  // On foot you keep to the pavement and cross at the stripes. By car you take the road.
  const UP = 8.7, DOWN = 11.15, CROSS = [7.45, 10.35, 16.45, 19.35];
  const FOOT = { peak: [7.6, 8.6], bank: [21.2, UP], cafe: [14.6, UP], sea: [24.4, UP], walkup: [5.9, DOWN], rent: [2.2, DOWN], agent: [21.4, DOWN], zap: [24.6, DOWN], exch: [16.45, 4.3], glm: [11.4, UP] };
  const NODE = { peak: [5.35, 6.5, 20], bank: [21.2, 9.3], cafe: [14.6, 9.3], sea: [24.4, 9.3], walkup: [5.9, 10.5], rent: [2.2, 10.5], agent: [21.4, 10.5], zap: [24.6, 10.5], exch: [17.5, 4.6], glm: [11.4, 9.3] };
  let car = false; const PLACE = {}, place = () => { for (const k in NODE) PLACE[k] = at(...(car ? NODE : FOOT)[k]); }; place();
  const roadX = k => k === 'peak' ? 8.9 : NODE[k][0];
  // The road up is a U: one arm up the side of the hill, a round bend at the back, the other arm to the front of the house.
  const bend = (r, n = 10) => Array.from({ length: n + 1 }, (_, i) => [6.4 + r * Math.cos(Math.PI * i / n), 2.6 - r * Math.sin(Math.PI * i / n), 10]);
  const HILL = [[8.8, 8.9], [8.3, 8.5], [7.7, 8.2], [7.45, 7.7], ...bend(1.05), [5.35, 6.2, 20]], climb = HILL.map(p => at(...p));
  const drive = (a, b) => a === b || a !== 'peak' && b !== 'peak' && NODE[a][1] === NODE[b][1] ? [] : [...(a === 'peak' ? climb.slice().reverse() : []), at(roadX(a), 9.9), at(roadX(b), 9.9), ...(b === 'peak' ? climb : [])];
  function stroll(a, b) {
    const corner = k => k === 'exch' ? [16.45, UP] : FOOT[k], [p, q] = [corner(a), corner(b)], mid = [];
    if (p[1] !== q[1]) { const x = CROSS.reduce((m, c) => Math.abs(c - p[0]) + Math.abs(c - q[0]) < Math.abs(m - p[0]) + Math.abs(m - q[0]) ? c : m); mid.push([x, p[1]], [x, q[1]]); }
    if (a === 'exch') mid.unshift(p); if (b === 'exch') mid.push(q); // up the side street, between the cafe and the bank
    return mid.map(z => at(...z));
  }
  const route = (a, b) => a === b ? [] : car ? drive(a, b) : stroll(a, b);
  // Milliseconds for each step of the picture: on foot is slow on purpose, so a car is worth having
  const DRIVE = 5.4, WALK = 18; let fast = WALK / DRIVE; // how many times as fast as walking the thing you ride is
  const scene = Scene('town', PLACE, 'rent', () => scene.box().classList.contains('driving') ? WALK / fast : WALK, { route, cam: CAM });
  // Seconds from a home to a place, from the same roads and speeds as the real trip. The property site shows this.
  scene.trip = (home, to, own = 0) => { // own: the speed of your own ride
    const was = car; car = own > 0 || home === 'peak' && own !== -1; place();
    const p = [PLACE[home], ...route(home, to), PLACE[to]], ms = p.slice(1).reduce((n, q, i) => n + Math.hypot(q[0] - p[i][0], q[1] - p[i][1]), 0) * (car ? WALK / (own || scene.faster) : WALK);
    car = was; place(); return ms / 1000;
  };
  scene.faster = WALK / DRIVE;
  const area = (x, y, w, d, h, low = 0) => { const l = at(x, y + d)[0], r = at(x + w, y)[0], t = at(x, y, h)[1], b = at(x + w, y + d, low)[1]; return [l, t, r - l, b - t]; };
  const RECT = { peak: area(.7, .6, 4.4, 3.8, 52, 20), bank: area(19.2, 5, 3.4, 3, 50), cafe: area(13.3, 5.6, 2.6, 2.4, 34), sea: area(23, 5.3, 2.7, 2.6, 122, 20), walkup: area(4.6, 12.4, 2.5, 2.6, 38), rent: area(.9, 12.4, 2.6, 2.6, 48), agent: area(19.9, 12, 2.8, 2.6, 25), zap: area(23.3, 12, 2.5, 2.6, 25), exch: area(13.7, .8, 2.6, 2.6, 194, 40), glm: area(10.2, 4.8, 1.9, 2.9, 62) };
  // Drawn over the legs of the driver. leg = the rider's own leg, left out in the shop pictures
  const wheel = (x, r, hub = '#c9ccd6') => `<circle cx="${x}" cy="${205 - r}" r="${r}" fill="#15161c"/><circle cx="${x}" cy="${205 - r}" r="${r * .42}" fill="${hub}"/>`;
  const under = rx => `<ellipse cx="0" cy="205" rx="${rx}" ry="8" fill="#120c1c" opacity=".35"/>`;
  const leg = '<path class="rleg" d="M-4 178l15 6-3 16" fill="none" stroke="#3a4570" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/><path class="rleg" d="M6 203h9" stroke="#f0ead6" stroke-width="6" stroke-linecap="round"/>';
  const motor = (col, light, dark, r, nose) => under(56) + wheel(-37, r) + wheel(39, r) + `<path d="M39 ${205 - r}L27 158" stroke="#8f98a8" stroke-width="5" stroke-linecap="round"/><path d="M-37 ${205 - r}l24-8h22l14-12" fill="none" stroke="#3a3f4d" stroke-width="7" stroke-linejoin="round"/><path d="M-12 188h22v11h-22z" fill="#5b6172"/><path d="M-46 174q16-4 28 2l16 2 12-12 20-2-6 18q-14 10-30 8-26-2-40-14z" fill="${col}"/><path d="M-46 174q16-4 28 2l16 2-2 5q-26 2-42-9z" fill="${dark}"/><path d="M10 166l20-2-3 8q-10 0-17-6z" fill="${light}"/><path d="M20 157h13" stroke="#15161c" stroke-width="5" stroke-linecap="round"/><path d="M-52 194h26" stroke="#c9ccd6" stroke-width="5" stroke-linecap="round"/>${nose}` + leg;
  const RIDES = {
    zapp: under(36) + '<path d="M-6 178v18" stroke="#2b3350" stroke-width="10" stroke-linecap="round" class="rleg"/><path d="M6 178v18" stroke="#3a4570" stroke-width="10" stroke-linecap="round" class="rleg"/><path d="M-30 197h54l8-46h-10" fill="none" stroke="#7a3cf0" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/><circle cx="31" cy="160" r="4.500" fill="#d9ff3f"/><path d="M-14 197h22" stroke="#d9ff3f" stroke-width="3"/>' + wheel(-31, 7, '#d9ff3f') + wheel(27, 7, '#d9ff3f'),
    moped: under(52) + wheel(-32, 11) + wheel(36, 11) + '<path d="M36 192l-9-36" stroke="#8f98a8" stroke-width="5" stroke-linecap="round"/><path d="M-46 186q0-14 16-14h26v18h20l4-28h12l6 26q-8-2-14 6h-18l-6 6h-22q-2-14-24-14z" fill="#3fa9a0"/><path d="M-38 166h34v7h-34z" fill="#3b2a30"/><path d="M-58 138h26v28h-26z" fill="#ff8a3c"/><path d="M-52 147h14v9h-14z" fill="#fff3d6"/><circle cx="33" cy="164" r="4.500" fill="#fff1b8"/><path d="M20 155h12" stroke="#15161c" stroke-width="5" stroke-linecap="round"/>' + leg,
    hatch: under(58) + '<path d="M-54 200q-6-22 2-34 8-4 30-4l2 6h26l12-14 5 2-6 15q28 2 34 10 4 6 3 19z" fill="#6fa8d6"/><path d="M-54 178h105v6h-107z" fill="#4c82ae"/><path d="M-50 188h9v7h-9z" fill="#b98a5c"/><path d="M44 178h9v7h-9z" fill="#fff1b8"/>' + wheel(-32, 11) + wheel(34, 11),
    bike: motor('#2f3a52', '#8fb4e8', '#1c2333', 15, '<circle cx="32" cy="166" r="6" fill="#fff1b8" stroke="#8f98a8" stroke-width="2"/>'),
    racer: motor('#e8412f', '#fff', '#8f1f1a', 15, '<path d="M20 172l8-18q12 2 20 18l-8 14q-14 0-20-14z" fill="#e8412f"/><path d="M27 156q9 2 14 11l-12 1z" fill="#bfe6f2" opacity=".8"/><path d="M40 172l7 1-5 5z" fill="#fff1b8"/><path d="M-22 184l18 3" stroke="#fff" stroke-width="4"/>'),
    hyper: under(68) + '<path d="M-68 158h20v5h-7l3 12h-6l-3-12h-7z" fill="#15161c"/><path d="M-66 198q-2-20 12-26l32-4h34l16-14 6 2-8 14q38 6 46 20 2 4 1 8z" fill="#e8b92e"/><path d="M-62 178q6-6 40-8l-2 6q-22 2-40 8z" fill="#fff0a8"/><path d="M-20 184h34l-6 12h-22z" fill="#8a6b1e"/><path d="M52 180l14 5-12 1z" fill="#fff"/><path d="M-66 194h138v5h-138z" fill="#15161c"/>' + wheel(-40, 13, '#e8b92e') + wheel(44, 13, '#e8b92e')
  };
  RIDES.sports = '<ellipse cx="0" cy="205" rx="62" ry="9" fill="#120c1c" opacity=".35"/><path d="M-60 180q4-12 24-14h40l16-20 5 2-10 19q32 1 42 9 6 6 5 20h-122z" fill="#d3273e"/><path d="M-60 180q4-12 24-14h40l-2 5h-38q-16 2-24 9z" fill="#f0596c"/><path d="M50 176h10v6H50z" fill="#fff1b8"/><circle cx="-34" cy="197" r="11" fill="#15161c"/><circle cx="36" cy="197" r="11" fill="#15161c"/><circle cx="-34" cy="197" r="4.500" fill="#c9ccd6"/><circle cx="36" cy="197" r="4.500" fill="#c9ccd6"/>';
  scene.rideArt = id => RIDES[id].replace(/<path[^>]*class="rleg"[^>]*>/g, ''); // without the rider's legs, for the shop floor
  scene.picture = id => `<svg class="ridepic" viewBox="-80 128 160 90" aria-hidden="true">${RIDES[id]}</svg>`;
  const tree = (x, y, s = 1) => { const [X, Y] = at(x, y); return shadow(x - .35, y - .3, 1, .9) + `<g transform="translate(${X} ${Y}) scale(${s})"><path d="M0 1v-13" stroke="#6b4a35" stroke-width="4"/><circle cy="-21" r="12" fill="#3d9a68"/><path d="M4-32a12 12 0 0 1 0 22q7-11 0-22z" fill="#2c7a51"/><circle cx="-4" cy="-25" r="4.500" fill="#69c993"/></g>`; };
  function art(night) {
    const pane = (n, rows, seed, w = 7, gap = 12, dy = 14, day = '#8fc3e0') => Array.from({ length: n * rows }, (_, i) => `<rect x="${5 + i % n * gap}" y="${7 + Math.floor(i / n) * dy}" width="${w}" height="8" fill="${night ? (i * 7 + seed * 5) % 11 < 5 ? '#ffe39a' : '#262c4d' : day}"/>`).join('');
    // A block with windows on both sides you can see
    const tower = (x, y, w, d, h, col, seed, day) => { const r = Math.floor((h - 10) / 14); return shadow(x, y, w + .5, d + .5) + box(x, y, 0, w, d, h, col) + faceY(x, y + d, h, pane(Math.floor(w * 20 / 12), r, seed, 7, 12, 14, day)) + faceX(x + w, y + d, h, pane(Math.floor(d * 20 / 12), r, seed + 3, 7, 12, 14, day)); };
    const car = (x, y, dx, dy, col, time, wait) => { const [X, Y] = at(dx, dy), [A, B] = at(0, 0), along = dx !== 0; return `<g class="drive" style="--dx:${X - A}px;--dy:${Y - B}px;--t:${time}s;animation-delay:-${wait}s">${along ? box(x, y, 2, 1.1, .5, 6, col) + box(x + .25, y + .06, 8, .6, .4, 5, '#dff0fa') : box(x, y, 2, .5, 1.1, 6, col) + box(x + .06, y + .25, 8, .4, .6, 5, '#dff0fa')}</g>`; };
    const w1 = night ? '#1b2a5c' : '#4f9fc4', w2 = night ? '#2a3d7a' : '#7cc3dd';
    let o = `<svg viewBox="0 0 ${CAM.w} ${CAM.h}" aria-hidden="true"><defs><linearGradient id="t-sky" x2="0" y2="1"><stop stop-color="${night ? '#0d1233' : '#8cc4e8'}"/><stop offset="1" stop-color="${night ? '#5a4684' : '#f6dcc2'}"/></linearGradient><linearGradient id="t-sea" x2="0" y2="1"><stop stop-color="${w2}"/><stop offset="1" stop-color="${w1}"/></linearGradient><radialGradient id="t-glow"><stop stop-color="#ffd27a" stop-opacity=".75"/><stop offset="1" stop-color="#ffd27a" stop-opacity="0"/></radialGradient><radialGradient id="t-lab"><stop stop-color="#7ff0ff" stop-opacity=".9"/><stop offset="1" stop-color="#7ff0ff" stop-opacity="0"/></radialGradient></defs><rect width="920" height="600" fill="url(#t-sea)"/><rect width="920" height="150" fill="url(#t-sky)"/>`;
    // the other side of the harbour
    o += `<path d="M0 150v-22h30v-18h22v26h18v-44h16v36h26v-20h20v28h40v-50h14v42h30v-26h24v40h60v-16h30v-30h18v40h50v-24h26v-34h12v46h40v-18h34v24h44v-52h18v40h30v-22h26v34h60v-28h22v-22h16v44h40v-20h28v26h46v-38h20v32h50v18z" fill="${night ? '#1a1d45' : '#a9c4d6'}"/>`;
    if (night) o += '<path d="M40 122h3M78 104h3M78 114h3M176 98h3M176 110h3M350 112h3M440 92h3M440 104h3M566 96h3M566 108h3M712 110h3M812 112h3M860 122h3M236 122h3M620 120h3" stroke="#ffe39a" stroke-width="3"/><path d="M842 26a19 19 0 1 0 16 29 16 16 0 0 1-16-29z" fill="#fff3c4"/><path d="M40 30h2M132 52h2M300 24h2M470 40h2M610 20h2M740 60h2M220 66h2" stroke="#fff" stroke-width="2"/>';
    else o += '<circle cx="840" cy="46" r="20" fill="#fff3c4"/><g fill="#fff" opacity=".85"><path class="drift" d="M100 60q4-16 20-12 8-14 22-2 16-2 14 14z"/><path class="drift slow" d="M560 44q4-16 20-12 8-14 22-2 16-2 14 14z"/></g>';
    o += Array.from({ length: 26 }, (_, i) => `<path d="M${(i * 137) % 900} ${170 + (i * 83) % 420}h${14 + i % 3 * 8}" stroke="#fff" stroke-width="2" opacity=".3"/>`).join('');
    // land and roads
    o += box(0, 0, -14, 26, 16, 14, '#a39a92') + flat(0, 0, 26, 16, '#d9d3c6') + flat(0, 0, 7.6, 8.6, '#7fb76f') + flat(10.4, 11.4, 6, 4.4, '#8cc27a');
    o += flat(0, 9, 26, 1.8, '#565b70') + flat(8, 0, 1.8, 16, '#565b70') + flat(17, 0, 1.8, 16, '#565b70');
    for (let i = 0; i < 26; i += 1.3) if (![7.8, 9.1, 16.9, 18.2].includes(Math.round(i * 10) / 10)) o += flat(i + .2, 9.86, .7, .09, '#ffd27a');
    for (const x of [8.86, 17.86]) for (const y of [.4, 1.7, 3, 4.3, 5.6, 6.9, 11.6, 12.9, 14.2]) o += flat(x, y, .09, .7, '#ffd27a');
    for (const x of [7.2, 10.1, 16.2, 19.1]) for (let i = 0; i < 5; i++) o += flat(x, 9.12 + i * .34, .5, .17, '#fff');
    for (const y of [8.45, 10.92]) for (const x of [8.12, 17.12]) for (let i = 0; i < 5; i++) o += flat(x + i * .34, y, .17, .5, '#fff'); // across the side roads
    // the peak: a low green hill, a drive up, and a modern house with a pool
    const up = (x, y, z, k) => { const [X, Y] = at(x, y, z); return `<g transform="translate(${X} ${Y}) scale(${k})"><path d="M0 0v-6" stroke="#6b4a35" stroke-width="3"/><circle cy="-13" r="10" fill="#3d9a68"/><path d="M3-22a10 10 0 0 1 0 18q6-9 0-18z" fill="#2c7a51"/></g>`; };
    const glassY = (w, h) => `<rect width="${w}" height="${h}" fill="${night ? '#ffe39a' : '#9fd3ea'}"/><path d="M${w / 3} 0v${h}M${w * 2 / 3} 0v${h}" stroke="#39404f" stroke-width="1.500"/>${night ? '' : `<path d="M4 ${h}L${h + 2} 0h7L11 ${h}z" fill="#fff" opacity=".35"/>`}`;
    o += box(0, 0, 0, 6.9, 8.2, 10, '#79b86b') + box(0, 0, 10, 4.75, 7, 10, '#86c477');
    const TAR = '#565b70', side = '#8d8a86', dash = (x, y0, z0, y1, z1) => poly([at(x, y0, z0), at(x, y1, z1)], 'none', 'stroke="#ffd27a" stroke-width="1.600" stroke-dasharray="7 6"').replace('Z"', '"'), rail = (...p) => poly(p.map(q => at(...q)), 'none', 'stroke="#fff" stroke-width="1.800" opacity=".9"').replace('Z"', '"');
    const q = (pts, fill) => poly(pts.map(p => at(...p)), fill), out = bend(1.6), inn = bend(.5), mid = bend(1.05);
    // walls under the bend, where it hangs over the edge of the hill
    for (let i = 0; i < 5; i++) o += q([out[i], out[i + 1], [out[i + 1][0], out[i + 1][1], 0], [out[i][0], out[i][1], 0]], shade(side, .8 + i * .02));
    o += q([...out, ...inn.slice().reverse()], TAR);
    // the arm to the house, then the arm down to the street
    o += q([[5.9, 2.6, 10], [5.9, 6.2, 20], [5.9, 7, 20], [5.9, 7, 10]], shade(side, .8)) + q([[4.75, 7, 20], [5.9, 7, 20], [5.9, 7, 10], [4.75, 7, 10]], side) + q([[4.8, 2.6, 10], [5.9, 2.6, 10], [5.9, 6.2, 20], [5.9, 7, 20], [4.7, 7, 20], [4.7, 6.2, 20]], TAR) + dash(5.35, 2.9, 10.8, 6.2, 20) + rail([5.9, 2.6, 10], [5.9, 6.2, 20], [5.9, 7, 20], [4.7, 7, 20]);
    o += q([[8, 7.9], [8, 2.6, 10], [8, 2.6]], shade(side, .8)) + q([[6.9, 7.9], [8, 7.9], [8, 2.6, 10], [6.9, 2.6, 10]], TAR) + q([[6.9, 7.9], [8, 7.9], [8.35, 8.1], [8.35, 9.1], [7.7, 8.9], [6.9, 8.4]], TAR) + dash(7.45, 7.7, .4, 2.9, 9.4) + rail(...inn, [5.9, 2.6, 10]) + rail([6.9, 7.6, .6], [6.9, 2.6, 10]) + rail([8, 7.6, .6], ...out, [4.8, 3, 11]);
    o += poly(mid.slice(1, -1).map(p => at(...p)), 'none', 'stroke="#ffd27a" stroke-width="1.600" stroke-dasharray="7 6"').replace('Z"', '"');
    o += up(.5, 6.4, 20, .9) + up(5.4, .5, 20, .9) + up(.3, .3, 20, 1.1);
    o += flat(.7, .7, 4, 5.6, '#e7e2d8', '', 20) + shadow(0, 0, 0, 0) + box(.9, .9, 20, 3.4, 2.6, 15, '#f4f5f7') + faceY(1.05, 3.5, 33, glassY(44, 12)) + faceX(4.3, 3.35, 33, glassY(44, 12));
    o += box(.8, .8, 35, 3.6, 2.8, 2, '#39404f') + box(1.7, .9, 37, 2.9, 1.9, 13, '#f4f5f7') + faceY(1.9, 2.8, 48, glassY(28, 9)) + `${faceY(3.5, 2.8, 50, '<rect width="21" height="13" fill="#a8703f"/><path d="M4 0v13M8 0v13M12 0v13M16 0v13" stroke="#8a5a30" stroke-width="1.200"/>')}` + faceX(4.6, 2.6, 48, glassY(30, 9)) + box(1.6, .8, 50, 3.1, 2.1, 2, '#39404f');
    o += flat(1.1, 4.2, 2.6, 1.6, night ? '#35b9dc' : '#5fd0e8', 'stroke="#fff" stroke-width="2.500"', 20) + box(4, 5.3, 20, .5, .7, 2, '#fff') + up(6.4, .35, 10, .8) + tree(5.6, 7.7, .7) + tree(2.5, 7.7, .7);
    // downtown and the cafe
    o += tower(10.8, .6, 2.3, 2.4, 134, '#5b7fa8', 1) + box(11.5, 1.3, 134, .8, .8, 14, '#46658a');
    // the stock exchange, not open yet: the tallest and newest tower in town. Three glass steps, light lines up the sides, prices running around it
    { const glass = (x, y, z, w, d, h, c) => { const W = w * 20, D = d * 20, bars = (n, k) => Array.from({ length: k - 1 }, (_, i) => `M${n * (i + 1) / k} 0v${h}`).join(''), rows = n => Array.from({ length: Math.floor(h / 9) }, (_, i) => `M0 ${i * 9 + 5}h${n}`).join('');
        return box(x, y, z, w, d, h, c) + faceY(x, y + d, z + h, `<path d="${rows(W)}" stroke="#bff3ff" stroke-width="1.200" opacity=".35"/><path d="${bars(W, 4)}" stroke="#0d2b4a" stroke-width="1" opacity=".5"/><path d="M1.200 0v${h}M${W - 1.2} 0v${h}" stroke="#59f0ff" stroke-width="2"/><path d="M${W * .2} ${h}L${W * .75} 0h${W * .16}L${W * .36} ${h}z" fill="#fff" opacity=".16"/>`) + faceX(x + w, y + d, z + h, `<path d="${rows(D)}" stroke="#bff3ff" stroke-width="1.200" opacity=".22"/><path d="${bars(D, 4)}" stroke="#0d2b4a" stroke-width="1" opacity=".5"/><path d="M${D - 1.2} 0v${h}" stroke="#59f0ff" stroke-width="2"/>`); };
      const ring = (x, y, z, w, d) => box(x - .08, y - .08, z, w + .16, d + .16, 9, '#10142a') + faceY(x, y + d + .08, z + 9, `<path d="M3 6l5-3 5 4 6-5 6 3 5-3 6 4 6-4" fill="none" stroke="#2fe08f" stroke-width="1.800"/>`) + faceX(x + w + .08, y + d, z + 9, '<path d="M3 3l6 3 6-2 6 3 6-4 6 3 6-2" fill="none" stroke="#ff6464" stroke-width="1.800"/>');
      const [sx, sy] = at(15, 2.1, 196);
      o += shadow(13.7, .8, 3, 3) + glass(13.7, .8, 0, 2.6, 2.6, 74, '#2f6fa8') + ring(13.7, .8, 74, 2.6, 2.6) + glass(13.95, 1.05, 83, 2.1, 2.1, 62, '#3a86c0') + ring(13.95, 1.05, 145, 2.1, 2.1) + glass(14.25, 1.35, 154, 1.5, 1.5, 40, '#58a9dc') + `<path d="M${sx} ${sy}v-30" stroke="#dff6ff" stroke-width="2.600"/><circle class="blink" cx="${sx}" cy="${sy - 31}" r="3.500" fill="#ff5a5a"/>`; }
    // Glimmer Labs: a white lab with a light under its glass dome
    const sign = (x, y, z, w, col, ink, text) => faceY(x, y, z, `<rect width="${w}" height="13" fill="${col}"/><text x="${w / 2}" y="10.500" font-family="system-ui, sans-serif" font-weight="800" font-size="11" text-anchor="middle" fill="${ink}">${text}</text>`);
    const [lx, ly] = at(11.15, 6.2, 44); o += shadow(10.3, 4.9, 2.2, 3) + box(10.2, 4.8, 0, 1.9, 2.9, 36, '#eef3fb') + box(10.1, 4.7, 36, 2.1, 3.1, 4, '#6a5bd0') + sign(10.25, 7.7, 34, 36, '#2a2360', '#b9f3ff', 'GLM') + faceY(10.2, 7.7, 18, '<rect x="4" width="8" height="8" fill="#8fe6ff"/><rect x="26" width="8" height="8" fill="#8fe6ff"/><rect x="15" y="1" width="9" height="17" fill="#2a2360"/>') + faceX(12.1, 7.7, 30, '<rect x="5" y="2" width="46" height="9" fill="#8fe6ff"/><rect x="5" y="16" width="46" height="5" fill="#8fe6ff" opacity=".6"/>') + `<ellipse class="glow" cx="${lx}" cy="${ly - 10}" rx="34" ry="28" fill="url(#t-lab)"/><path d="M${lx - 17} ${ly}a17 19 0 0 1 34 0q-17 9-34 0z" fill="#b9f3ff" opacity=".85" stroke="#fff" stroke-width="1.500"/><circle class="blink" cx="${lx}" cy="${ly - 5}" r="5" fill="#fff6b8"/>`;
    o += shadow(13.3, 5.6, 3, 2.8) + box(13.3, 5.6, 0, 2.6, 2.4, 30, '#d9614c') + box(13.2, 5.5, 30, 2.8, 2.6, 4, '#f6efdc') + faceY(13.3, 8, 30, '<rect x="5" y="12" width="24" height="12" fill="#ffe3a0"/><rect x="36" y="9" width="11" height="21" fill="#3b2a30"/><path d="M0 0h52v8H0z" fill="#f6efdc"/><path d="M0 0h9v8H0zM18 0h9v8h-9zM36 0h9v8h-9z" fill="#0f8a57"/>') + box(14.3, 6.4, 34, 1, .9, 9, '#f6efdc') + box(15.2, 6.7, 37, .3, .3, 4, '#f6efdc') + sign(13.6, 8.05, 49, 40, '#c8303f', '#ffe3a0', 'BRD');
    // across the road: the bank, then the sea view tower right beside it at the water
    o += tower(23.2, .8, 2.2, 2.2, 74, '#7fa89a', 6) + tower(19.8, 1.4, 2.2, 1.8, 60, '#9a8fb8', 4);
    o += shadow(19, 4.8, 4.2, 3.6) + box(19, 4.8, 0, 3.8, 3.4, 5, '#d8d2c4') + box(19.2, 5, 5, 3.4, 3, 42, '#efe6d2') + box(19, 4.8, 47, 3.8, 3.4, 6, '#d8d2c4') + box(19.8, 5.5, 53, 2.2, 1.9, 9, '#c9a24a') +
      faceY(19.2, 8, 47, '<path d="M6 0v42M17 0v42M51 0v42M62 0v42" stroke="#fffaf0" stroke-width="5"/><rect x="26" y="14" width="18" height="28" fill="#3b3f5c"/><path d="M35 14v28" stroke="#efe6d2" stroke-width="1.500"/>') + faceX(22.6, 8, 47, '<path d="M8 0v42M21 0v42M34 0v42M50 0v42" stroke="#c9bfa9" stroke-width="5"/>');
    o += `<g class="shut">${faceY(20.6, 8.2, 28, '<rect width="19" height="15" rx="2" fill="#1c1826"/><path d="M5 0v-4a4.500 4.500 0 0 1 9 0v4" fill="none" stroke="#1c1826" stroke-width="3.500"/><circle cx="9.500" cy="7.500" r="2" fill="#ffd27a"/>')}</g>`;
    o += tower(23, 5.3, 2.7, 2.6, 122, '#e9f1f5', 8, '#5fb0d8') + box(22.9, 5.2, 122, 2.9, 2.8, 4, '#2f7f79') + box(23.7, 6, 126, 1, 1, 8, '#e9f1f5');
    // cars and people on the road
    o += car(0, 9.1, 25, 0, '#e0524a', 13, 2) + car(0, 9.1, 25, 0, '#ffc93b', 17, 11) + car(25, 10.2, -25, 0, '#4b86c9', 15, 5) + car(8.15, 0, 0, 15, '#58b983', 12, 4) + car(18.2, 15, 0, -15, '#f6efdc', 14, 8);
    o += folk(11, 8.7, '#5a78b8', '#2a1c18', { size: .3, go: [4.5, 0], time: 14 }) + folk(26 - 2, 8.75, '#8a6fb0', '#d8d4cc', { size: .3, go: [-3, 0], time: 16 }) + folk(16.5, 11.1, '#c8303f', '#5a3420', { size: .3, go: [-5, 0], time: 19 });
    // Zapp scooters: two on the road, three waiting at the kerb
    const zapp = (x, y, dir) => { const [X, Y] = at(x, y); return `<g transform="translate(${X} ${Y}) scale(${dir} 1)"><path d="M-9 0h15l4-19h-5" fill="none" stroke="#7a3cf0" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/><circle cx="-10" cy="2" r="3.400" fill="#15161c"/><circle cx="8" cy="2" r="3.400" fill="#15161c"/><circle cx="8" cy="-13" r="1.800" fill="#d9ff3f"/></g>`; };
    const rider = (x, y, go, shirt, hair, time, wait) => { const [A, B] = at(0, 0), [X, Y] = at(go, 0); return `<g class="drive" style="--dx:${X - A}px;--dy:${Y - B}px;--t:${time}s;animation-delay:-${wait}s"><g transform="translate(0 -3)">${folk(x, y, shirt, hair, { size: .3, flip: go < 0 })}</g>${zapp(x, y, go < 0 ? -1 : 1)}</g>`; };
    o += rider(0, 9.55, 25, '#d9ff3f', '#2a1c18', 11, 5) + rider(25, 10.5, -25, '#7a3cf0', '#5a3420', 12, 9);
    o += [16.1, 15.5, 14.9].map(x => zapp(x, 11.25, 1)).join('') + sign(14.5, 11.7, 12, 36, '#7a3cf0', '#d9ff3f', 'ZAP');
    // front row, kept low so that it never hides the road: the rented block at the far end, then the walk-up
    o += tower(.9, 12.4, 2.6, 2.6, 48, '#a49aa8', 9) + box(.8, 12.3, 48, 2.8, 2.8, 4, '#7d7484') + box(1.3, 12.8, 52, .8, .8, 9, '#8d8494') + faceX(3.5, 15, 48, '<rect x="36" y="30" width="11" height="18" fill="#74543f"/>') + tree(4, 15.5, .7);
    o += tower(4.6, 12.4, 2.5, 2.6, 38, '#d6b48a', 7) + box(4.5, 12.3, 38, 2.7, 2.8, 4, '#a8835c') + faceY(4.6, 15, 38, '<rect x="34" y="18" width="11" height="20" fill="#3b2a30"/><path d="M2 20h14" stroke="#c8303f" stroke-width="3"/>') + faceX(7.1, 15, 32, '<rect x="4" y="2" width="9" height="20" fill="#c8303f"/>');
    // park with a big wheel
    o += flat(10.9, 12, 2.6, 1.7, '#5fb0d8', 'stroke="#f6efdc" stroke-width="3"') + tree(10.9, 14.6) + tree(12.3, 15.3, .8);
    const [wx, wy] = at(14.6, 14.6, 46);
    o += shadow(13.6, 14.4, 2.4, .8) + `<path d="M${wx - 16} ${wy + 48}L${wx} ${wy}l16 48" fill="none" stroke="#f6efdc" stroke-width="4"/><g transform="translate(${wx} ${wy})"><g class="wheel"><circle r="36" fill="none" stroke="#e0524a" stroke-width="4"/><path d="M-36 0h72M0-36v72M-25-25l50 50M25-25l-50 50" stroke="#f6efdc" stroke-width="2"/>${[0, 45, 90, 135, 180, 225, 270, 315].map((a, i) => `<circle cx="${(36 * Math.cos(a * Math.PI / 180)).toFixed(1)}" cy="${(36 * Math.sin(a * Math.PI / 180)).toFixed(1)}" r="6" fill="${['#ffc93b', '#4b86c9', '#58b983', '#e88f76'][i % 4]}"/>`).join('')}</g><circle r="6" fill="#f6efdc"/></g>`;
    // property shop and a ball court
    o += shadow(19.9, 12, 3.2, 3) + box(19.9, 12, 0, 2.8, 2.6, 21, '#4b86c9') + box(19.8, 11.9, 21, 3, 2.8, 4, '#f6efdc') + faceY(19.9, 14.6, 21, '<rect x="5" y="5" width="28" height="12" fill="#e7f3ff"/><path d="M8 8h5v6H8zM17 8h5v6h-5zM26 8h5v6h-5z" fill="#ffc93b"/><rect x="40" y="4" width="10" height="17" fill="#22314f"/>') + faceX(22.7, 14.6, 21, '<rect x="6" y="5" width="38" height="12" fill="#cfe2f5"/>');
    const [hx, hy] = at(21.3, 13.3, 25);
    o += `<g transform="translate(${hx} ${hy})"><path d="M-11-9L0-19 11-9v11h-22z" fill="#ffc93b"/><path d="M-3-7h6v9h-6z" fill="#8a5a00"/></g>`;
    // the ZAP shop beside it: a glass front with a car behind it, and scooters outside
    o += shadow(23.3, 12, 2.9, 3) + box(23.3, 12, 0, 2.5, 2.6, 21, '#7a3cf0') + box(23.2, 11.9, 21, 2.7, 2.8, 4, '#2a2360') + faceY(23.3, 14.6, 21, '<rect x="3" y="4" width="31" height="15" fill="#dff6ff"/><path d="M7 17q0-5 6-5l4-4h7l3 4q5 0 5 5z" fill="#d3273e"/><circle cx="13" cy="17" r="2.200" fill="#15161c"/><circle cx="26" cy="17" r="2.200" fill="#15161c"/><rect x="37" y="4" width="10" height="17" fill="#1c1440"/>') + faceX(25.8, 14.6, 21, '<rect x="5" y="5" width="40" height="12" fill="#cfe9f5"/><path d="M8 15l10-9M14 15l10-9" stroke="#fff" stroke-width="1.500"/>');
    o += sign(23.75, 14, 39, 32, '#7a3cf0', '#d9ff3f', 'ZAP') + zapp(23.7, 15.2, 1) + zapp(24.4, 15.2, 1);
    // pier and ferry
    o += box(8.1, 16, -10, 1.6, 2.8, 8, '#9c7350') + `<g class="ferry">${box(10.5, 17.2, -8, 3, 1.1, 9, '#2f8a63') + box(10.9, 17.35, 1, 2.1, .8, 8, '#f6efdc') + box(11.6, 17.5, 9, .4, .4, 8, '#c8303f')}</g>`;
    if (night) { // darken everything, then light the lamps and the shop fronts
      o += '<rect width="920" height="600" fill="#0b0f2e" opacity=".42"/>';
      for (const [x, y, r] of [[24.4, 8.4, 46], [21.4, 15, 44], [24.6, 15, 44], [21, 8.4, 36], [5.9, 15.2, 34], [14.6, 8.6, 50], [2.6, 3.6, 60]]) { const [X, Y] = at(x, y, y < 4 ? 30 : 14); o += `<ellipse cx="${X}" cy="${Y}" rx="${r}" ry="${r * .7}" fill="url(#t-glow)"/>`; }
      for (const x of [1.2, 4.4, 7.4, 10.4, 13.4, 16.4, 19.4, 22.6, 25.4]) for (const y of [8.7, 11.1]) { const [X, Y] = at(x, y); o += `<ellipse cx="${X}" cy="${Y}" rx="24" ry="13" fill="url(#t-glow)"/><path d="M${X} ${Y}v-22" stroke="#1c1f3a" stroke-width="2.500"/><circle cx="${X}" cy="${Y - 23}" r="3" fill="#ffe9b0"/>`; }
    }
    return o + `<g class="who"><g transform="scale(.36) translate(0 -204)">${HERO}<g class="ride"><g class="flip"></g></g></g></g></svg>`;
  }
  let shown = null;
  scene.draw = ({ words, locked, bankOpen, night, home, ride }) => { // ride: what you go around on, or null on foot
    const el = scene.box(), rides = !!ride, moved = rides !== car;
    if (moved) { car = rides; place(); if (shown !== null) scene.put(scene.at); }
    if (night !== shown) {
      const first = shown === null; shown = night;
      el.innerHTML = World.html(art(night), CAM, RECT, 'visit'); scene.look();
      scene.put(first ? home : scene.at);
    }
    World.label(el, words, locked, 'visit', [home, 'bank', 'cafe', 'agent', 'zap', 'glm', 'exch']);
    el.classList.toggle('closed', !bankOpen); el.classList.toggle('driving', rides);
    if (ride) { fast = ride.faster; const g = el.querySelector('.ride .flip'); if (g.dataset.id !== ride.id) { g.dataset.id = ride.id; g.innerHTML = RIDES[ride.id]; } }
  };
  return scene;
})();

/* The bank: an open lobby, and three rooms behind glass that most people never get into. */
const Bank = (function () {
  const I = Iso(318, 112, 22), { at, poly, box, flat, shadow, faceY, faceX, shade } = I, folk = World.folk(I), H = 100;
  const CAM = { w: 812, h: 530, vw: 400, vh: 350 };
  const NODE = { door: [1.3, 10.9], a: [4.2, 5], b: [6.3, 3.8], gate: [8.2, 10.2], d: [11.9, 11], r: [11.7, 3.6], c: [18, 4], 'r-door': [11.7, 7], 'c-door': [18, 7], t1: [13.4, 12.8], t2: [19.5, 7.7], p: [18.1, 13], o: [18.3, 12.5], 'o-door': [18.1, 10.4] };
  // Six places where the printer guy and the nephew may stand: [where they are, where you stop]
  const HIDE = [[[11.6, 12.5], [13.4, 12.8]], [[20.7, 7.3], [19.5, 7.7]], [[8, 11.7], [6.9, 11.5]], [[1.3, 8.7], [2.6, 8.9]], [[9.7, 6.8], [10.4, 7.8]], [[16, 10.7], [14.8, 10.6]]];
  /* Where you sit, by rank: the small table by the copier, the back row, the front row, the research room for two, your own office (for two ranks),
     and at last the chairman's own desk. Then the chairman gets the small table. */
  const SEATS = [[[11.9, 11], [10, 8.4, 3.6, 3, 50]], [[15.4, 13.3], [14.2, 11, 2.8, 2.2, 50]], [[20.7, 10.3], [19.4, 8, 2.6, 2.2, 50]], [[10.2, 5.4], [9, 3.2, 2.6, 2.2, 50]], [[18.3, 12.5], [17.6, 11.4, 3.8, 2.2, 58]], [[18.3, 12.5], [17.6, 11.4, 3.8, 2.2, 58]], [[19, 3.5], [16.2, .4, 5, 4, 60]]];
  const PLACE = Object.fromEntries(Object.entries(NODE).map(([k, [x, y]]) => [k, at(x, y)]));
  // Everything you cannot walk through: [x, y, width, depth]. Walls first, then the furniture.
  const SOLID = [[8.95, 0, .1, 9.4], [8.95, 11, .1, 3], [9, 5.95, 2, .1], [12.4, 5.95, 4.9, .1], [18.7, 5.95, 3.3, .1], [14.95, 0, .1, 6], [1.9, 2.5, 1.2, 5], [4.9, 1.2, 2.9, 1.4], [4.6, 12.5, 2.4, 1.1], [12.8, 2, 1.7, 2.2], [17.7, 1.4, 2.8, 1.3], [20.9, 3.4, .9, 2], [9.5, 12.2, 1.8, 1.1], ...[[10.8, 9.4], [14.4, 8.8], [17.2, 8.8], [19.8, 8.8], [14.4, 11.8]].map(([x, y]) => [x - .05, y - .6, 2.2, 1.7]), [16.75, 10.9, .1, 3.1], [16.8, 10.85, .7, .1], [18.8, 10.85, 3.2, .1], [19, 11.7, 2.4, 1.3], [9.2, 3.5, 2, 1.4], [15.4, 3.6, 1, 1], [16.95, 12.75, .8, .9]]; // the private office, then the desks in the research room and in the chairman's room
  // Does the straight line from p to q touch a block?
  const hits = (p, q, [x, y, w, d], m) => { let a = 0, b = 1; for (const [s, e, lo, hi] of [[p[0], q[0], x - m, x + w + m], [p[1], q[1], y - m, y + d + m]]) { const v = e - s; if (Math.abs(v) < 1e-9) { if (s <= lo || s >= hi) return false; } else { const t = [(lo - s) / v, (hi - s) / v].sort((i, j) => i - j); a = Math.max(a, t[0]); b = Math.min(b, t[1]); if (a >= b) return false; } } return true; };
  const free = (p, q) => !SOLID.some(k => hits(p, q, k, .15));
  const BENDS = SOLID.flatMap(([x, y, w, d]) => [[x - .35, y - .35], [x + w + .35, y - .35], [x - .35, y + d + .35], [x + w + .35, y + d + .35]]).filter(p => p[0] > .3 && p[0] < 21.7 && p[1] > .3 && p[1] < 13.7 && !SOLID.some(([x, y, w, d]) => p[0] > x - .2 && p[0] < x + w + .2 && p[1] > y - .2 && p[1] < y + d + .2));
  // The shortest way there: straight if nothing is in between, else around the corners.
  const route = (a, b) => {
    const pts = [NODE[a], NODE[b], ...BENDS], best = pts.map(() => Infinity), from = [], done = []; best[0] = 0;
    for (;;) { let i = -1; best.forEach((v, k) => { if (!done[k] && v < Infinity && (i < 0 || v < best[i])) i = k; }); if (i < 0) return []; if (i === 1) break; done[i] = true;
      pts.forEach((p, k) => { const v = best[i] + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]); if (!done[k] && v < best[k] && free(pts[i], p)) { best[k] = v; from[k] = i; } }); }
    const way = []; for (let k = from[1]; k; k = from[k]) way.unshift(at(...pts[k])); return way;
  };
  const scene = Scene('shop', PLACE, 'door', 6, { route, cam: CAM });
  const area = (x, y, w, d, h) => { const l = at(x, y + d)[0], r = at(x + w, y)[0], t = at(x, y, h)[1], b = at(x + w, y + d)[1]; return [l, t, r - l, b - t]; };
  const RECT = { door: area(0, 9.6, 1.6, 2.6, 70), a: area(1, 2.4, 2.4, 5, 50), b: area(4.8, .8, 2.8, 2.4, 70), d: area(10, 8.4, 3.6, 3, 50), r: area(9.6, .4, 4.6, 3.8, 60), c: area(16.2, .4, 5, 4, 60), o: area(17.6, 11.4, 3.8, 2.2, 58), p: area(16.9, 12.6, 1.1, 1.1, 44) };
  const tie = c => `<path d="M-3 150h6l-1 16-2 3-2-3z" fill="${c}"/>`;
  const plant = (x, y) => { const [X, Y] = at(x, y); return shadow(x - .3, y - .3, .9, .9) + `<g transform="translate(${X} ${Y})"><path d="M-8-12h16l-2 14q-6 3-12 0z" fill="#e8dcc6"/><path d="M0-12q-18-6-16-24 12 4 16 20-2-22 6-32 8 14-3 32 5-13 16-14 0 14-19 18z" fill="#3d9a68"/><path d="M0-12q-2-22 6-36 8 14-3 32z" fill="#58b983"/></g>`; };
  // Everything a room of this size covers on the screen, so a dark sheet can hide it
  const cover = (x, y, w, d, h) => [at(x, y, h), at(x + w, y, h), at(x + w, y), at(x + w, y + d), at(x, y + d), at(x, y + d, h)];
  const glass = (a, b, h = 72) => { let o = poly([at(...a), at(...b), at(...b, h), at(...a, h)], '#bfe6f2', 'opacity=".16"') + poly([at(...a, h), at(...b, h), at(...b, h + 4), at(...a, h + 4)], '#c9a24a');
    const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.6)); for (let i = 0; i <= n; i++) { const x = a[0] + (b[0] - a[0]) * i / n, y = a[1] + (b[1] - a[1]) * i / n; o += poly([at(x, y), at(x, y, h)], 'none', 'stroke="#e8dcc0" stroke-width="1.800" opacity=".8"'); } return o; };
  const screens = (x, y) => shadow(x, y, 2.3, 1.2) + box(x, y, 0, 2.1, 1, 24, '#4a5672') + box(x - .05, y - .05, 24, 2.2, 1.1, 3, '#667494') + [0, .7, 1.4].map((a, i) => box(x + a + .05, y + .2, 27, .58, .1, 15, '#151b2c') + faceY(x + a + .1, y + .3, 41, `<rect width="11" height="11" fill="#0d1f19"/><path class="blink" style="animation-delay:-${i * .7 + x % 2}s" d="M1 8l3-${3 + i} 3 2 3-4" fill="none" stroke="${(x + i) % 3 < 1 ? '#ff8a96' : '#5cf0a6'}" stroke-width="1.600"/>`)).join('');
  const TIE = { 1: tie('#33446b'), 2: World.TIPSTER[2][2] + '<path d="M12 168h9l-1.500 12h-6z" fill="#fff"/>' };
  const bigDesk = () => shadow(17.8, 1.5, 3, 1.4) + box(17.8, 1.5, 0, 2.6, 1.1, 23, '#3e2219') + box(17.7, 1.4, 23, 2.8, 1.3, 4, '#c9a24a'), goldDesk = () => shadow(19.1, 11.8, 2.4, 1.3) + box(19.1, 11.8, 0, 2.2, 1.1, 24, '#3e2219') + box(19, 11.7, 24, 2.4, 1.3, 3, '#c9a24a') + [0, .72, 1.44].map((a, i) => [27, 43].map(z => box(19.15 + a, 11.95, z, .66, .1, 15, '#151b2c') + faceY(19.2 + a, 12.05, z + 14, `<rect width="12" height="12" fill="#0d1f19"/><path class="blink" style="animation-delay:-${i + z / 20}s" d="M1 9l3-${3 + i} 3 2 4-5" fill="none" stroke="#5cf0a6" stroke-width="1.600"/>`)).join('')).join('');
  const tank = () => box(20.9, 3.4, 0, .9, 2, 16, '#3e2219') + box(20.9, 3.4, 16, .9, 2, 22, '#5fb0d8') + `<g class="blink">${faceX(21.8, 5.2, 34, '<path d="M8 8l6 3-6 3zM14 11q5-5 9 0-4 5-9 0zM26 4l5 2-5 3zM31 6q4-4 7 0-3 4-7 0z" fill="#ffc93b"/>')}</g>`; // the fish, in front of the chairman's desk
  // The big chairs of the two private rooms: leather, a high back with buttons, arms, five small wheels. The one who sits is drawn over it.
  const throne = (x, y, c, trim, h) => { const back = (d, fill, line) => faceY(x - .72, y - .3 - d, 13 + h, `<rect width="32" height="${h}" rx="9" fill="${fill}" stroke="${line}" stroke-width="2.200"/>`);
    return shadow(x - .7, y - .3, 1.5, 1) + box(x - .45, y - .1, 0, .9, .4, 3, '#1c1826') + box(x - .08, y, 3, .16, .16, 8, '#8a8590') + [.24, .16, .08].map(d => back(d, shade(c, .7), shade(c, .7))).join('') + back(0, c, trim)
      + faceY(x - .72, y - .3, 13 + h, `<g fill="${trim}">${[9, 16, 23].map((a, k) => `<circle cx="${a}" cy="${k % 2 ? 17 : 11}" r="1.500"/>`).join('')}</g>`) + box(x - .66, y - .25, 11, 1.32, .7, 6, c) + box(x - .8, y - .2, 16, .2, .65, 7, trim) + box(x + .6, y - .2, 16, .2, .65, 7, trim); };
  // The chair behind each desk, and the desk itself, in the order of SEATS
  const CHAIRS = [[[11.6, 9.2], () => smallDesk(10.8, 9.6)], [[15.4, 11.45], () => screens(14.4, 11.8)], [[20.8, 8.45], () => screens(19.8, 8.8)], [[10.3, 3.5], () => screens(9.3, 3.9)], [[20.2, 11.4], goldDesk], [[20.2, 11.4], goldDesk], [[19.1, 1], () => bigDesk() + tank()]];
  // A child's table: low, bright, with crayons and a toy laptop
  const smallDesk = (x, y) => shadow(x, y, 1.9, 1.1) + box(x, y, 0, 1.6, .9, 12, '#e8a33d') + box(x - .08, y - .08, 12, 1.76, 1.06, 2.5, '#ffd23f') + box(x + .2, y + .25, 14.5, .6, .4, 2, '#5fb0d8') + box(x + .2, y + .2, 16.5, .6, .08, 9, '#ff8a96') + ['#c8303f', '#3d9a68', '#5a78b8'].map((c, i) => box(x + 1 + i * .16, y + .5, 14.5, .08, .3, 1.6, c)).join('') + box(x + 1.15, y + .1, 14.5, .3, .25, 7, '#b5835a');
  // A phone on its own little table
  const phone = (x, y) => shadow(x, y, 1, 1) + box(x, y, 0, .8, .9, 22, '#6b4a30') + box(x - .05, y - .05, 22, .9, 1, 3, '#c9a24a') + box(x + .12, y + .2, 25, .55, .5, 5, '#c8303f') + box(x + .02, y + .32, 31, .75, .22, 4, '#e2474f');
  const DOORS = { r: [11, 6, 1.4], c: [17.3, 6, 1.4], o: [17.5, 10.9, 1.3] }, slide = World.sliders(I, DOORS), door = slide.door;
  function art(places, rank) {
    const seat = n => { const i = places.indexOf(n) + 1; return i ? folk(...HIDE[n][0], ...World.TIPSTER[i].slice(0, 2), { flip: ![3, 4].includes(n), extra: TIE[i] }) : ''; }; // whoever is there today
    let o = `<svg viewBox="0 0 ${CAM.w} ${CAM.h}" aria-hidden="true"><defs><radialGradient id="b-gold"><stop stop-color="#ffd66b" stop-opacity=".9"/><stop offset="1" stop-color="#ffd66b" stop-opacity="0"/></radialGradient></defs><rect width="${CAM.w}" height="${CAM.h}" fill="#1c2440"/>`;
    // floors
    o += box(0, 0, -10, 22, 14, 10, '#8a8172') + flat(0, 0, 9, 14, '#e2dccf');
    for (let i = 0; i < 9; i++) for (let j = i % 2; j < 14; j += 2) o += flat(i, j, 1, 1, '#cfc7b6');
    o += flat(9, 6, 13, 8, '#303b57') + flat(9, 0, 6, 6, '#4a5a66') + flat(15, 0, 7, 6, '#4f3227');
    for (let y = 7; y < 14; y++) o += poly([at(9, y), at(22, y)], 'none', 'stroke="#28324b" stroke-width="1.400"');
    for (let y = 1; y < 6; y++) o += poly([at(15, y), at(22, y)], 'none', 'stroke="#432920" stroke-width="1.400"');
    // outer walls
    const wall = (a, b, col) => poly([at(...a), at(...b), at(...b, H), at(...a, H)], col), low = (a, b, col, h) => poly([at(...a), at(...b), at(...b, h), at(...a, h)], col);
    o += wall([0, 14], [0, 0], '#c9c2b2') + low([0, 14], [0, 0], '#6b4f35', 30) + wall([0, 0], [9, 0], '#e6decb') + low([0, 0], [9, 0], '#7a5a3c', 30) + wall([9, 0], [15, 0], '#8fa5b0') + low([9, 0], [15, 0], '#6f8590', 8) + wall([15, 0], [22, 0], '#5a2438') + low([15, 0], [22, 0], '#3e2a20', 36);
    o += poly([at(0, 14, H), at(0, 0, H), at(22, 0, H), at(22, -.25, H), at(-.25, -.25, H), at(-.25, 14, H)], '#fff7e2');
    // lobby
    o += faceX(0, 12, 78, I.front(38, 78, '#6b4a30'));
    o += faceX(0, 8, 90, '<rect x="-3" y="-3" width="118" height="42" fill="#5d4532"/><rect width="112" height="36" fill="#12241d"/><path class="blink" d="M6 28l14-7 12 4 16-14 14 7 14-10 26 5" fill="none" stroke="#5cf0a6" stroke-width="2.600"/>');
    o += faceY(1.6, 0, 92, '<circle cx="22" cy="22" r="20" fill="#c9a24a"/><circle cx="22" cy="22" r="15" fill="#e8c66a"/><path d="M22 12v20M27 16q-10-4-10 1t10 5-10 5" fill="none" stroke="#8a6b1e" stroke-width="2.800"/>');
    o += plant(.7, .8) + folk(1.2, 4.6, '#5a78b8', '#2a1c18', { extra: tie('#c8303f') }) + shadow(2.1, 2.7, 1.3, 5) + box(2, 2.6, 0, .95, 4.8, 26, '#8a6544') + box(1.9, 2.5, 26, 1.15, 5, 4, '#efe6d2');
    o += folk(6.4, .8, '#3b3f5c', '#8a8590', { flip: true, extra: tie('#ffc93b') }) + shadow(5, 1.4, 3, 1.5) + box(5, 1.3, 0, 2.7, 1.2, 23, '#7a5638') + box(4.9, 1.2, 23, 2.9, 1.4, 4, '#94693f') + box(5.2, 1.5, 27, .7, .5, 3, '#fff');
    o += flat(3.2, 6.4, 4.4, 5.6, '#9c3442') + flat(3.45, 6.65, 3.9, 5.1, 'none', 'stroke="#e8c66a" stroke-width="1.600"');
    for (const [x, y] of [[3.4, 13], [7.8, 13.2]]) o += plant(x, y);
    o += shadow(4.6, 12.5, 2.4, 1.2) + box(4.6, 12.5, 0, 2.4, 1, 11, '#2f6f68') + box(4.6, 13.3, 11, 2.4, .25, 14, '#285e58') + folk(5.3, 7.4, '#58b983', '#5a3420', { go: [0, 3.6], time: 12 }) + seat(3) + seat(2);
    // chairman: a window, a vault door with light around it, a fish tank
    const [vx, vy] = at(16.3, 0, 44);
    o += `<ellipse class="glow" cx="${vx}" cy="${vy}" rx="62" ry="62" fill="url(#b-gold)"/>` + faceY(15.4, 0, 72, '<circle cx="22" cy="30" r="27" fill="#6d7688"/><circle cx="22" cy="30" r="21" fill="#aab3c4"/><circle cx="22" cy="30" r="8" fill="#6d7688"/><path d="M22 14v32M6 30h32M11 19l22 22M33 19L11 41" stroke="#6d7688" stroke-width="3"/>');
    o += faceY(18.2, 0, 90, '<rect x="-3" y="-3" width="66" height="46" fill="#c9a24a"/><rect width="60" height="40" fill="#8cc4e8"/><path d="M0 40V26h8V14h10v14h8V8h11v20h8V18h9v22z" fill="#5b7fa8"/>') + flat(16.4, 2.2, 4, 3, '#7a2f52') + flat(16.6, 2.4, 3.6, 2.6, 'none', 'stroke="#e8c66a" stroke-width="1.600"');
    o += throne(19.05, .95, '#9c2f42', '#e8c66a', 52) + (rank < 6 ? folk(19.1, 1, '#2a2436', '#e6e2da', { flip: true, extra: tie('#c9a24a') }) : '') + bigDesk() + tank();
    o += phone(15.4, 3.6);
    // research: boards, papers, someone who never stops walking
    o += faceY(9.7, 0, 88, '<rect width="66" height="40" fill="#fbfbf6"/><path d="M6 32l10-9 9 4 12-14 8 5 13-11" fill="none" stroke="#c8303f" stroke-width="2.400"/><path d="M6 8h20M6 14h14" stroke="#33446b" stroke-width="2.400"/><rect x="74" y="4" width="34" height="32" fill="#e3d6a8"/><path d="M79 10h10v8H79zM94 12h9v7h-9zM82 24h9v8h-9z" fill="#fff"/><path d="M84 14l14 2-11 12" fill="none" stroke="#c8303f" stroke-width="1.500"/>');
    o += shadow(12.9, 2, 2, 2.4) + box(12.8, 2, 0, 1.7, 2.2, 21, '#c2cbd1') + box(13, 2.3, 21, .8, .8, 4, '#fff') + box(13.4, 3.2, 21, .7, .7, 9, '#fff') + folk(10.1, 1.6, ...World.TIPSTER[0].slice(0, 2), { go: [2, 0], time: 5 }) + (rank === 3 ? '' : folk(10.3, 3.5, '#6fa39a', '#2a1c18', { extra: tie('#fff') })) + screens(9.3, 3.9);
    o += glass([15, 0], [15, 6]) + `<g class="veil r">${poly(cover(9, 0, 6, 6, H), '#0c1126', 'opacity=".72"')}</g><g class="veil c">${poly(cover(15, 0, 7, 6, H), '#0c1126', 'opacity=".66"')}<ellipse class="glow" cx="${vx}" cy="${vy}" rx="34" ry="34" fill="url(#b-gold)"/></g>`;
    // wall between the back rooms and the trading floor: two doorways and the running board
    for (const [a, b] of [[9, 11], [12.4, 17.3], [18.7, 22]]) o += glass([a, 6], [b, 6]);
    o += door('r') + door('c');
    o += `<g class="veil r c-r">${lock(11.7, 6)}</g><g class="veil c">${lock(18, 6)}</g>`;
    o += faceY(9, 6, 94, '<rect width="286" height="17" fill="#0a0f1c"/><svg width="286" height="17"><g class="ticker" font-family="ui-monospace, monospace" font-size="12" font-weight="700"><text y="13" fill="#5cf0a6">TEA +2.1   <tspan fill="#ff8a96">LIFT -1.4</tspan>   DIM +0.8   <tspan fill="#ff8a96">TEA -0.6</tspan>   LIFT +3.2   DIM +1.9   TEA +2.1   <tspan fill="#ff8a96">LIFT -1.4</tspan>   DIM +0.8</text></g></svg>');
    // trading floor
    o += folk(13.6, 7.7, '#f6efdc', '#1c1826', { go: [7, 0], time: 11, extra: tie('#c8303f') });
    for (const [x, y, c, h] of [[14.4, 8.8, '#c8303f', '#2a1c18'], [17.2, 8.8, '#58b983', '#8a5a34'], [19.8, 8.8, '#5a78b8', '#1c1826']]) o += (rank === 2 && x > 19 ? '' : folk(x + 1, y - .35, c, h, { extra: tie('#fff') })) + screens(x, y);
    o += seat(1) + seat(4) + seat(5);
    o += (rank === 6 ? folk(11.6, 9.2, '#2a2436', '#e6e2da', { extra: tie('#c9a24a') }) : rank ? folk(11.6, 9.2, '#ffc93b', '#5a3420', { size: .5 }) : '') + smallDesk(10.8, 9.6);
    for (const [x, y, c, h] of [[14.4, 11.8, '#6fa39a', '#5a3420']]) o += (rank === 1 ? '' : folk(x + 1, y - .35, c, h, { extra: tie('#fff') })) + screens(x, y);
    o += shadow(9.6, 12.3, 1.5, 1.3) + box(9.5, 12.2, 0, 1.3, 1.1, 24, '#e9edf0') + box(9.5, 12.2, 24, 1.3, 1.1, 4, '#b9c3cc') + flat(9.7, 12.4, .8, .7, '#bfe6f2', '', 28) + box(10.8, 12.4, 14, .5, .7, 2, '#fff') + seat(0);
    // the private office: wood floor, gold screens, a sofa's worth of plants, a glass wall with a doorway
    o += flat(16.8, 10.9, 5.2, 3.1, '#5a3a26') + flat(17.4, 11.6, 4, 2, '#7a2f52') + flat(17.6, 11.8, 3.6, 1.6, 'none', 'stroke="#e8c66a" stroke-width="1.600"') + glass([16.8, 10.9], [17.5, 10.9], 60) + glass([18.8, 10.9], [22, 10.9], 60) + plant(21.5, 11.4);
    o += door('o') + phone(16.95, 12.75) + throne(20.2, 11.4, '#3a4d85', '#e8c66a', 52) + goldDesk() + glass([16.8, 10.9], [16.8, 14], 60) + `<g class="veil o">${poly(cover(16.8, 10.9, 5.2, 3.1, 60), '#0c1126', 'opacity=".62"')}${lock(18.1, 10.9)}</g>`;
    o += `<g class="veil d">${poly(cover(9, 6, 13, 8, 60), '#0c1126', 'opacity=".6"')}</g>` + glass([9, 0], [9, 9.4]) + glass([9, 11], [9, 14]) + `<g class="veil d">${lock(9, 10.2)}</g>`;
    return o + `<g class="who"><g transform="scale(.7) translate(0 -204)">${HERO}</g></g><g class="mine">${CHAIRS[rank][1]()}</g></svg>`;
  }
  function lock(x, y) { const [X, Y] = at(x, y, 30); return `<g transform="translate(${X} ${Y})"><rect x="-13" y="-9" width="26" height="20" rx="3" fill="#c9a24a"/><path d="M-7-9v-6a7 7 0 0 1 14 0v6" fill="none" stroke="#c9a24a" stroke-width="4"/><circle cy="1" r="3.500" fill="#3e2a20"/></g>`; }
  const CHAIR = [NODE.c, RECT.c], PHONE = [NODE.p, RECT.p], walk = scene.walk, put = scene.put, stand = () => scene.box().classList.remove('sat'); let rankNow = 0;
  scene.walk = (to, done) => { if (!scene.busy && scene.box().classList.contains('sat')) { stand(); put('d'); } walk(to, done); slide.follow(scene); };
  scene.put = to => { stand(); put(to); };
  scene.sit = () => { const [x, y] = at(...CHAIRS[rankNow][0]), el = scene.box(); el.classList.remove('left'); el.classList.add('sat'); el.querySelector('.who').style.transform = `translate(${x}px, ${y}px)`; }; // you have arrived: into the chair, behind the desk
  scene.draw = (words, locked, places, rank = 0) => {
    rankNow = rank;
    const el = scene.box();
    if (el.dataset.shown !== 'bank' + places + '/' + rank) { el.dataset.shown = 'bank' + places + '/' + rank;
      const sit = (k, node, rect) => { NODE[k] = node; PLACE[k] = at(...node); RECT[k] = rect; }, mine = SEATS[rank]; sit('d', mine[0], area(...mine[1])); if (rank === 6) sit('c', SEATS[0][0], area(...SEATS[0][1])); else sit('c', ...CHAIR); if (rank === 6) sit('p', [16.9, 4.9], area(15.2, 3.4, 1.2, 1.2, 44)); else sit('p', ...PHONE);
      places.forEach((n, i) => { const [[x, y], stand] = HIDE[n], k = 't' + (i + 1); NODE[k] = stand; PLACE[k] = at(...stand); RECT[k] = area(x - .8, y - .8, 1.6, 1.6, 80); });
      el.innerHTML = World.html(art(places, rank), CAM, Object.fromEntries(Object.entries(RECT).filter(([k]) => words[k] || k === 't1' || k === 't2')), 'shop-use'); scene.look(); scene.put('door'); } // the two who hide have no name yet, but you must be able to press them
    World.label(el, words, locked, 'shop-use', ['door', 'a', 'b', 'd', 'r', 'c', 'o', 'p'].filter(k => words[k]));
    for (const k of ['d', 'r', 'c', 'o']) el.classList.toggle('open-' + k, !locked[k]);
  };
  return scene;
})();

/* Glimmer Labs: a bright hall with a counter, and three glass rooms where they build the things they sell. */
const Lab = (function () {
  const I = Iso(252, 118, 24), { at, poly, box, flat, shadow, faceY, faceX } = I, folk = World.folk(I), H = 104, size = .74;
  const CAM = { w: 624, h: 440, vw: 400, vh: 350 }, ROOMS = { t: 2.5, b: 7.5, m: 12.5 };
  const DOORS = { t: [1.8, 4, 1.4], b: [6.8, 4, 1.4], m: [11.8, 4, 1.4] }, slide = World.sliders(I, DOORS);
  const NODE = { door: [1.1, 7.3], a: [11.4, 9], t: [2.5, 2.7], b: [7.5, 2.9], m: [12.5, 2.7] }, PLACE = Object.fromEntries(Object.entries(NODE).map(([k, p]) => [k, at(...p)]));
  const route = (a, b) => { // along the hall, through the doors, and round the counter
    if (a === b) return []; const way = []; if (ROOMS[a]) way.push([ROOMS[a], 5.2]); if (a === 'a' || b === 'a') { if (ROOMS[a] || ROOMS[b]) { if (a === 'm') way.push([8.7, 5.4]); way.push([8.7, 8.8]); if (b === 'm') way.push([8.7, 5.4]); } } if (ROOMS[b]) way.push([ROOMS[b], 5.2]);
    return way.map(p => at(...p));
  };
  const scene = Scene('shop', PLACE, 'door', 7, { route, cam: CAM });
  const area = (x, y, w, d, h) => { const l = at(x, y + d)[0], r = at(x + w, y)[0], t = at(x, y, h)[1], b = at(x + w, y + d)[1]; return [l, t, r - l, b - t]; };
  const RECT = { door: area(0, 6.3, .8, 1.8, 70), t: area(1.2, .9, 3, 2.6, 56), b: area(6.2, .9, 3, 2.6, 56), m: area(11.2, .9, 3, 2.6, 56), a: area(9.4, 6.4, 4.4, 1.6, 44) };
  const CYAN = '#59f0ff', coat = '<path d="M-2 146v34" stroke="#b9c8d6" stroke-width="2"/>';
  function art() {
    const wall = (a, b, col, lo = 0, hi = H) => poly([at(...a, lo), at(...b, lo), at(...b, hi), at(...a, hi)], col), line = (a, b, z, col = CYAN, w = 2.4) => poly([at(...a, z), at(...b, z)], 'none', `stroke="${col}" stroke-width="${w}"`), glow = (x, y, z, rx, ry) => { const [X, Y] = at(x, y, z); return `<ellipse class="glow" cx="${X}" cy="${Y}" rx="${rx}" ry="${ry}" fill="url(#l-glow)"/>`; };
    const glass = (a, b, h = 74) => { let o = poly([at(...a), at(...b), at(...b, h), at(...a, h)], '#bff3ff', 'opacity=".15"') + poly([at(...a, h), at(...b, h), at(...b, h + 4), at(...a, h + 4)], '#f4fbff') + line(a, b, h + 4, CYAN, 1.6); const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.8)); for (let i = 0; i <= n; i++) { const p = [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]; o += poly([at(...p), at(...p, h)], 'none', 'stroke="#fff" stroke-width="1.600" opacity=".75"'); } return o; };
    // a round glass tube with a lit foot and a lit cap
    const tube = (x, y, r, h, inner) => { const [X, Y] = at(x, y), e = r * .5; return `<g transform="translate(${X} ${Y})"><ellipse cy="2" rx="${r + 7}" ry="${e + 5}" fill="#120c1c" opacity=".28"/><path d="M${-r - 4} -8v7a${r + 4} ${e + 3} 0 0 0 ${2 * r + 8} 0v-7z" fill="#2a2360"/><ellipse cy="-8" rx="${r + 4}" ry="${e + 3}" fill="#6a5bd0"/><ellipse cy="-8" rx="${r}" ry="${e}" fill="${CYAN}"/>${inner}<path d="M${-r} -8v${-h}a${r} ${e} 0 0 1 ${2 * r} 0v${h}a${r} ${e} 0 0 1 ${-2 * r} 0z" fill="#bff3ff" opacity=".26"/><path d="M${-r * .6} ${-14}v${-h + 10}" stroke="#fff" stroke-width="3" opacity=".7"/><path d="M${-r - 3} ${-h - 8}v-7a${r + 3} ${e + 2} 0 0 1 ${2 * r + 6} 0v7a${r + 3} ${e + 2} 0 0 1 ${-2 * r - 6} 0z" fill="#2a2360"/><ellipse cy="${-h - 15}" rx="${r + 3}" ry="${e + 2}" fill="#6a5bd0"/></g>`; };
    const desk = (x, y, w, d, h = 24) => shadow(x, y, w + .3, d + .3) + box(x, y, 0, w, d, h, '#e6eef7') + box(x - .06, y - .06, h, w + .12, d + .12, 3, '#fff') + line([x, y + d], [x + w, y + d], 6);
    const screen = (x, y, z, w, col, path) => faceY(x, y, z, `<rect width="${w}" height="30" rx="3" fill="#0b1430"/><rect x="1.500" y="1.500" width="${w - 3}" height="27" rx="2" fill="none" stroke="${col}" stroke-width="1.500"/><path class="blink" d="${path}" fill="none" stroke="${col}" stroke-width="2"/>`);
    let o = `<svg viewBox="0 0 ${CAM.w} ${CAM.h}" aria-hidden="true"><defs><radialGradient id="l-glow"><stop stop-color="#7ff0ff" stop-opacity=".75"/><stop offset="1" stop-color="#7ff0ff" stop-opacity="0"/></radialGradient><radialGradient id="l-ball" cx=".35" cy=".3"><stop stop-color="#fff"/><stop offset=".45" stop-color="#b99cff"/><stop offset="1" stop-color="#4a34b8"/></radialGradient></defs><rect width="${CAM.w}" height="${CAM.h}" fill="#141a3c"/>`;
    // a white floor with lines of light, and three floors in their own colour
    o += box(0, 0, -10, 15, 10, 10, '#7f8fb0') + flat(0, 0, 15, 10, '#e9f0f8') + flat(0, 0, 5, 4, '#cfeaf5') + flat(5, 0, 5, 4, '#ddd5f8') + flat(10, 0, 5, 4, '#d3f2e4');
    for (let x = 1; x < 15; x++) o += poly([at(x, 4), at(x, 10)], 'none', 'stroke="#d3dfec" stroke-width="1.200"'); for (let y = 5; y < 10; y++) o += poly([at(0, y), at(15, y)], 'none', 'stroke="#d3dfec" stroke-width="1.200"');
    o += poly([at(.9, 7.3), at(2.5, 5.3), at(12.5, 5.3)], 'none', `stroke="${CYAN}" stroke-width="3" opacity=".8"`).replace('Z"', '"') + poly([at(1.1, 7.6), at(8.6, 9), at(12.6, 9)], 'none', `stroke="${CYAN}" stroke-width="3" opacity=".8"`).replace('Z"', '"');
    // walls
    o += wall([0, 10], [0, 0], '#c5d3e6') + wall([0, 0], [5, 0], '#dcebf5') + wall([5, 0], [10, 0], '#d9d2f2') + wall([10, 0], [15, 0], '#d5eee3') + line([0, 10], [0, 0], 14) + line([0, 0], [15, 0], 14) + line([0, 10], [0, 0], 96) + line([0, 0], [15, 0], 96) + poly([at(0, 10, H), at(0, 0, H), at(15, 0, H), at(15, -.25, H), at(-.25, -.25, H), at(-.25, 10, H)], '#fff');
    o += faceX(0, 8.1, 78, I.front(40, 78, '#8fa2c4'));
    // room one: time
    o += faceY(.6, 0, 90, `<circle cx="17" cy="17" r="16" fill="#fff" stroke="#2a2360" stroke-width="3"/><path d="M17 7v10l7 5" fill="none" stroke="#2a2360" stroke-width="3"/><path d="M42 8h38M42 17h30M42 26h34" stroke="#7a93b8" stroke-width="3"/>`);
    o += folk(1.1, 1.5, '#f6fafd', '#33231f', { size, extra: coat }) + glow(3.7, 1.5, 40, 44, 50) + tube(3.7, 1.5, 19, 58, `<g transform="translate(0 -40)"><circle r="14" fill="#fff" stroke="#ffc93b" stroke-width="3"/><g class="wheel"><path d="M0 0v-10" stroke="#2a2360" stroke-width="2.600" stroke-linecap="round"/></g><path d="M0 0l6 4" stroke="#2a2360" stroke-width="2.600" stroke-linecap="round"/></g>`);
    // room two: the ball
    o += faceY(5.5, 0, 90, `<rect width="96" height="36" rx="4" fill="#1b1444"/><path class="blink" d="M6 26l12-6 9 3 13-13 11 7 14-10 11 5 14-8" fill="none" stroke="#c9b3ff" stroke-width="2.600"/>`);
    { const [X, Y] = at(8.4, 1.4); o += folk(6, 1.7, '#f6fafd', '#8a8590', { size, extra: coat }) + shadow(7.7, .8, 1.7, 1.6) + box(7.9, .9, 0, 1, 1, 22, '#4a3aa0') + box(7.8, .8, 22, 1.2, 1.2, 4, '#ffd66b') + glow(8.4, 1.4, 44, 46, 42) + `<g transform="translate(${X} ${Y - 45})"><circle r="19" fill="url(#l-ball)"/><path class="blink" d="M-10 6l6-7 5 4 8-10" fill="none" stroke="#fff" stroke-width="2.600"/><ellipse cx="-7" cy="-9" rx="5" ry="3" fill="#fff" opacity=".85"/></g>`; }
    // room three: the spray, and somebody who forgot why they came in
    o += faceY(10.5, 0, 90, `<rect width="90" height="34" fill="#fff"/><path d="M8 24q-4-14 8-15 8-6 14 2 9 1 6 11-3 8-13 5-10 5-15-3z" fill="#ffb3c6"/><path d="M46 17h12M54 12l6 5-6 5" fill="none" stroke="#2a2360" stroke-width="3"/><text x="76" y="26" font-family="system-ui, sans-serif" font-weight="800" font-size="25" text-anchor="middle" fill="#2a2360">?</text>`);
    { const can = (x, y, z, c) => box(x, y, z, .28, .28, 13, c) + box(x + .07, y + .07, z + 13, .14, .14, 4, '#2a2360'), [X, Y] = at(11, 1.4); o += folk(11, 1.4, '#ffb36b', '#5a3420', { size }) + `<text class="blink" x="${X}" y="${Y - 82}" font-family="system-ui, sans-serif" font-weight="800" font-size="20" text-anchor="middle" fill="#2a2360">?</text>` + desk(12.9, .8, 1.7, 1) + can(13.1, 1, 27, '#ff6f91') + can(13.6, 1.1, 27, '#36c98f') + can(14.1, 1, 27, '#ffc93b'); }
    // the glass between and in front of them, and the sliding doors
    o += glass([5, 0], [5, 4]) + glass([10, 0], [10, 4]); for (const [a, b] of [[0, 1.8], [3.2, 6.8], [8.2, 11.8], [13.2, 15]]) o += glass([a, 4], [b, 4]);
    for (const k in DOORS) o += slide.door(k, 60);
    // the hall: a bench, a plant in a tube, a robot that sweeps the floor, a visitor
    o += tube(.9, 5, 11, 40, '<path d="M0-10q-9-6-8-16 7 3 8 12-1-14 4-20 5 9-2 21 4-8 9-8 0 8-11 11z" fill="#2fae78"/>') + shadow(3.4, 8.9, 2.8, .9) + box(3.4, 8.8, 0, 2.6, .8, 9, '#6a5bd0') + box(3.4, 8.8, 9, 2.6, .8, 3, '#fff') + folk(6.9, 8.6, '#4b86c9', '#d8d4cc', { size });
    { const [A, B] = at(0, 0), [C, D] = at(0, 3); o += `<g class="pace" style="--dx:${C - A}px;--dy:${D - B}px;--t:9s">${shadow(7.1, 6, .8, .8) + box(7.1, 6, 1, .7, .7, 7, '#2a2360') + box(7.05, 5.95, 8, .8, .8, 3, '#fff') + box(7.35, 6.25, 11, .2, .2, 4, CYAN)}</g>`; }
    // the counter: long, white and lit, with the mystery boxes on top
    o += folk(11.5, 6.4, '#f6fafd', '#2a1c18', { size, extra: '<path d="M-14 124h13v7h-13zM1 124h13v7H1zM-2 126h4" fill="#59f0ff" stroke="#2a2360" stroke-width="1.500"/>' }) + shadow(9.4, 7, 4.8, 1.2) + box(9.4, 7, 0, 4.4, .9, 25, '#dfe9f5') + faceY(9.4, 7.9, 25, `<rect y="4" width="105" height="16" fill="#2a2360"/><text x="52" y="16.500" font-family="system-ui, sans-serif" font-weight="800" font-size="13" letter-spacing="2" text-anchor="middle" fill="${CYAN}">GLIMMER</text>`) + box(9.3, 6.9, 25, 4.6, 1.1, 3, '#fff') + line([9.3, 8], [13.9, 8], 26);
    for (const [x, c] of [[9.7, '#6a5bd0'], [11, '#ff6f91'], [12.5, '#6a5bd0']]) o += box(x, 7.1, 28, .8, .7, 11, c) + faceY(x, 7.8, 39, '<text x="9.500" y="10" font-family="system-ui, sans-serif" font-weight="800" font-size="11" text-anchor="middle" fill="#fff">?</text>'); // mystery boxes
    return o + `<g class="who"><g transform="scale(${size}) translate(0 -204)">${HERO}</g></g></svg>`;
  }
  const { walk } = scene; scene.walk = (to, done) => { walk(to, done); slide.follow(scene); };
  scene.draw = words => {
    const el = scene.box(); if (el.dataset.shown !== 'glm') { el.dataset.shown = 'glm'; el.classList.remove('sat'); el.innerHTML = World.html(art(), CAM, RECT, 'shop-use'); scene.look(); scene.put('door'); for (const k in DOORS) el.classList.add('open-' + k); }
    World.label(el, words, {}, 'shop-use', Object.keys(words));
  };
  return scene;
})();
