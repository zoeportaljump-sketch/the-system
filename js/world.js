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
  return { folk, html, label, face, TIPSTER };
})();

const Town = (function () {
  const I = Iso(360, 130, 20), { at, box, flat, shadow, faceY, faceX, poly, shade } = I, folk = World.folk(I);
  const CAM = { w: 920, h: 600, vw: 400, vh: 350 };
  // The dearer the home, the shorter the trip to work. The Peak comes with a car.
  const NODE = { peak: [8.6, 4.4], bank: [14.6, 9], cafe: [24.4, 9], sea: [21, 9], walkup: [5.9, 10.9], rent: [2.2, 9.7], agent: [21.4, 10.9] };
  const PLACE = Object.fromEntries(Object.entries(NODE).map(([k, [x, y]]) => [k, at(x, y)]));
  const roadX = k => k === 'peak' ? 8.9 : NODE[k][0];
  const route = (a, b) => a !== 'peak' && NODE[a][1] === NODE[b][1] ? [] : [at(roadX(a), 9.9), at(roadX(b), 9.9)];
  // Milliseconds for each step of the picture: on foot is slow on purpose, so a car is worth having
  const scene = Scene('town', PLACE, 'rent', () => scene.box().classList.contains('driving') ? 3 : 12, { route, cam: CAM });
  const area = (x, y, w, d, h, low = 0) => { const l = at(x, y + d)[0], r = at(x + w, y)[0], t = at(x, y, h)[1], b = at(x + w, y + d, low)[1]; return [l, t, r - l, b - t]; };
  const RECT = { peak: area(.7, .6, 4.4, 3.8, 52, 20), bank: area(12.6, 5, 3.4, 3, 50), cafe: area(23.1, 5.6, 2.6, 2.4, 34), sea: area(19.7, 5.3, 2.7, 2.6, 122, 20), walkup: area(4.6, 12.4, 2.5, 2.6, 38), rent: area(.9, 12.4, 2.6, 2.6, 48), agent: area(19.9, 12, 2.8, 2.6, 25) };
  // Drawn over the legs of the driver, only when you live on the Peak
  const CAR = '<g class="ride"><g class="flip"><ellipse cx="0" cy="205" rx="62" ry="9" fill="#120c1c" opacity=".35"/><path d="M-60 180q4-12 24-14h40l16-20 5 2-10 19q32 1 42 9 6 6 5 20h-122z" fill="#d3273e"/><path d="M-60 180q4-12 24-14h40l-2 5h-38q-16 2-24 9z" fill="#f0596c"/><path d="M50 176h10v6H50z" fill="#fff1b8"/><circle cx="-34" cy="197" r="11" fill="#15161c"/><circle cx="36" cy="197" r="11" fill="#15161c"/><circle cx="-34" cy="197" r="4.500" fill="#c9ccd6"/><circle cx="36" cy="197" r="4.500" fill="#c9ccd6"/></g></g>';
  const tree = (x, y, s = 1) => { const [X, Y] = at(x, y); return shadow(x - .35, y - .3, 1, .9) + `<g transform="translate(${X} ${Y}) scale(${s})"><path d="M0 1v-13" stroke="#6b4a35" stroke-width="4"/><circle cy="-21" r="12" fill="#3d9a68"/><path d="M4-32a12 12 0 0 1 0 22q7-11 0-22z" fill="#2c7a51"/><circle cx="-4" cy="-25" r="4.500" fill="#69c993"/></g>`; };
  function art(night) {
    const pane = (n, rows, seed, w = 7, gap = 12, dy = 14, day = '#8fc3e0') => Array.from({ length: n * rows }, (_, i) => `<rect x="${5 + i % n * gap}" y="${7 + Math.floor(i / n) * dy}" width="${w}" height="8" fill="${night ? (i * 7 + seed * 5) % 11 < 5 ? '#ffe39a' : '#262c4d' : day}"/>`).join('');
    // A block with windows on both sides you can see
    const tower = (x, y, w, d, h, col, seed, day) => { const r = Math.floor((h - 10) / 14); return shadow(x, y, w + .5, d + .5) + box(x, y, 0, w, d, h, col) + faceY(x, y + d, h, pane(Math.floor(w * 20 / 12), r, seed, 7, 12, 14, day)) + faceX(x + w, y + d, h, pane(Math.floor(d * 20 / 12), r, seed + 3, 7, 12, 14, day)); };
    const car = (x, y, dx, dy, col, time, wait) => { const [X, Y] = at(dx, dy), [A, B] = at(0, 0), along = dx !== 0; return `<g class="drive" style="--dx:${X - A}px;--dy:${Y - B}px;--t:${time}s;animation-delay:-${wait}s">${along ? box(x, y, 2, 1.1, .5, 6, col) + box(x + .25, y + .06, 8, .6, .4, 5, '#dff0fa') : box(x, y, 2, .5, 1.1, 6, col) + box(x + .06, y + .25, 8, .4, .6, 5, '#dff0fa')}</g>`; };
    const w1 = night ? '#1b2a5c' : '#4f9fc4', w2 = night ? '#2a3d7a' : '#7cc3dd';
    let o = `<svg viewBox="0 0 ${CAM.w} ${CAM.h}" aria-hidden="true"><defs><linearGradient id="t-sky" x2="0" y2="1"><stop stop-color="${night ? '#0d1233' : '#8cc4e8'}"/><stop offset="1" stop-color="${night ? '#5a4684' : '#f6dcc2'}"/></linearGradient><linearGradient id="t-sea" x2="0" y2="1"><stop stop-color="${w2}"/><stop offset="1" stop-color="${w1}"/></linearGradient><radialGradient id="t-glow"><stop stop-color="#ffd27a" stop-opacity=".75"/><stop offset="1" stop-color="#ffd27a" stop-opacity="0"/></radialGradient></defs><rect width="920" height="600" fill="url(#t-sea)"/><rect width="920" height="150" fill="url(#t-sky)"/>`;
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
    // the peak: a low green hill, a drive up, and a modern house with a pool
    const up = (x, y, z, k) => { const [X, Y] = at(x, y, z); return `<g transform="translate(${X} ${Y}) scale(${k})"><path d="M0 0v-6" stroke="#6b4a35" stroke-width="3"/><circle cy="-13" r="10" fill="#3d9a68"/><path d="M3-22a10 10 0 0 1 0 18q6-9 0-18z" fill="#2c7a51"/></g>`; };
    const glassY = (w, h) => `<rect width="${w}" height="${h}" fill="${night ? '#ffe39a' : '#9fd3ea'}"/><path d="M${w / 3} 0v${h}M${w * 2 / 3} 0v${h}" stroke="#39404f" stroke-width="1.500"/>${night ? '' : `<path d="M4 ${h}L${h + 2} 0h7L11 ${h}z" fill="#fff" opacity=".35"/>`}`;
    o += box(0, 0, 0, 7.2, 8.2, 10, '#79b86b') + box(0, 0, 10, 6, 7, 10, '#86c477');
    o += poly([at(7.6, 5, 0), at(5.8, 5, 0), at(5.8, 5, 20)], '#8d8a86') + poly([at(7.6, 4, 0), at(7.6, 5, 0), at(5.8, 5, 20), at(5.8, 4, 20)], '#c9c6c0') + flat(4.4, 4, 1.4, 1, '#c9c6c0', '', 20);
    o += up(.5, 6.4, 20, .9) + up(5.4, .5, 20, .9) + up(.3, .3, 20, 1.1);
    o += flat(.7, .7, 4, 5.6, '#e7e2d8', '', 20) + shadow(0, 0, 0, 0) + box(.9, .9, 20, 3.4, 2.6, 15, '#f4f5f7') + faceY(1.05, 3.5, 33, glassY(44, 12)) + faceX(4.3, 3.35, 33, glassY(44, 12));
    o += box(.8, .8, 35, 3.6, 2.8, 2, '#39404f') + box(1.7, .9, 37, 2.9, 1.9, 13, '#f4f5f7') + faceY(1.9, 2.8, 48, glassY(28, 9)) + `${faceY(3.5, 2.8, 50, '<rect width="21" height="13" fill="#a8703f"/><path d="M4 0v13M8 0v13M12 0v13M16 0v13" stroke="#8a5a30" stroke-width="1.200"/>')}` + faceX(4.6, 2.6, 48, glassY(30, 9)) + box(1.6, .8, 50, 3.1, 2.1, 2, '#39404f');
    o += flat(1.1, 4.2, 2.6, 1.6, night ? '#35b9dc' : '#5fd0e8', 'stroke="#fff" stroke-width="2.500"', 20) + box(4, 5.3, 20, .5, .9, 2, '#fff') + up(5.4, 6.3, 20, .8) + tree(6.6, 1.2, .8) + tree(6.6, 7.4, .8) + tree(2.5, 7.7, .7);
    // downtown and the bank
    o += tower(10.8, .6, 2.3, 2.4, 134, '#5b7fa8', 1) + box(11.5, 1.3, 134, .8, .8, 14, '#46658a') + tower(13.9, .8, 2.2, 2.2, 96, '#c98a6a', 2) + tower(10.9, 3.3, 1.6, 1.2, 40, '#8fa8a0', 5);
    o += shadow(12.4, 4.8, 4.2, 3.6) + box(12.4, 4.8, 0, 3.8, 3.4, 5, '#d8d2c4') + box(12.6, 5, 5, 3.4, 3, 42, '#efe6d2') + box(12.4, 4.8, 47, 3.8, 3.4, 6, '#d8d2c4') + box(13.2, 5.5, 53, 2.2, 1.9, 9, '#c9a24a') +
      faceY(12.6, 8, 47, '<path d="M6 0v42M17 0v42M51 0v42M62 0v42" stroke="#fffaf0" stroke-width="5"/><rect x="26" y="14" width="18" height="28" fill="#3b3f5c"/><path d="M35 14v28" stroke="#efe6d2" stroke-width="1.500"/>') + faceX(16, 8, 47, '<path d="M8 0v42M21 0v42M34 0v42M50 0v42" stroke="#c9bfa9" stroke-width="5"/>');
    o += `<g class="shut">${faceY(14, 8.2, 28, '<rect width="19" height="15" rx="2" fill="#1c1826"/><path d="M5 0v-4a4.500 4.500 0 0 1 9 0v4" fill="none" stroke="#1c1826" stroke-width="3.500"/><circle cx="9.500" cy="7.500" r="2" fill="#ffd27a"/>')}</g>` + tree(11.2, 7.7, .8);
    // across from the bank: the sea view tower, then the cafe
    o += tower(23.2, .8, 2.2, 2.2, 74, '#7fa89a', 6) + tower(19.8, .8, 2.2, 1.8, 60, '#9a8fb8', 4);
    o += tower(19.7, 5.3, 2.7, 2.6, 122, '#e9f1f5', 8, '#5fb0d8') + box(19.6, 5.2, 122, 2.9, 2.8, 4, '#2f7f79') + box(20.4, 6, 126, 1, 1, 8, '#e9f1f5');
    o += shadow(23.1, 5.6, 3, 2.8) + box(23.1, 5.6, 0, 2.6, 2.4, 30, '#d9614c') + box(23, 5.5, 30, 2.8, 2.6, 4, '#f6efdc') + faceY(23.1, 8, 30, '<rect x="5" y="12" width="24" height="12" fill="#ffe3a0"/><rect x="36" y="9" width="11" height="21" fill="#3b2a30"/><path d="M0 0h52v8H0z" fill="#f6efdc"/><path d="M0 0h9v8H0zM18 0h9v8h-9zM36 0h9v8h-9z" fill="#0f8a57"/>') + box(24.1, 6.4, 34, 1, .9, 9, '#f6efdc') + box(25, 6.7, 37, .3, .3, 4, '#f6efdc');
    // cars and people on the road
    o += car(0, 9.1, 25, 0, '#e0524a', 13, 2) + car(0, 9.1, 25, 0, '#ffc93b', 17, 11) + car(25, 10.2, -25, 0, '#4b86c9', 15, 5) + car(8.15, 0, 0, 15, '#58b983', 12, 4) + car(18.2, 15, 0, -15, '#f6efdc', 14, 8);
    o += folk(11, 8.7, '#5a78b8', '#2a1c18', { size: .3, go: [4.5, 0], time: 14 }) + folk(26 - 2, 8.75, '#8a6fb0', '#d8d4cc', { size: .3, go: [-3, 0], time: 16 }) + folk(16.5, 11.1, '#c8303f', '#5a3420', { size: .3, go: [-5, 0], time: 19 });
    // front row, kept low so that it never hides the road: the rented block at the far end, then the walk-up
    o += tower(.9, 12.4, 2.6, 2.6, 48, '#a49aa8', 9) + box(.8, 12.3, 48, 2.8, 2.8, 4, '#7d7484') + box(1.3, 12.8, 52, .8, .8, 9, '#8d8494') + faceX(3.5, 15, 48, '<rect x="36" y="30" width="11" height="18" fill="#74543f"/>') + tree(4, 15.5, .7);
    o += tower(4.6, 12.4, 2.5, 2.6, 38, '#d6b48a', 7) + box(4.5, 12.3, 38, 2.7, 2.8, 4, '#a8835c') + faceY(4.6, 15, 38, '<rect x="34" y="18" width="11" height="20" fill="#3b2a30"/><path d="M2 20h14" stroke="#c8303f" stroke-width="3"/>') + faceX(7.1, 15, 32, '<rect x="4" y="2" width="9" height="20" fill="#c8303f"/>');
    // park with a big wheel
    o += flat(10.9, 12, 2.6, 1.7, '#5fb0d8', 'stroke="#f6efdc" stroke-width="3"') + tree(10.9, 14.6) + tree(12.3, 15.3, .8) + tree(15.9, 11.9, .8);
    const [wx, wy] = at(14.6, 14.6, 46);
    o += shadow(13.6, 14.4, 2.4, .8) + `<path d="M${wx - 16} ${wy + 48}L${wx} ${wy}l16 48" fill="none" stroke="#f6efdc" stroke-width="4"/><g transform="translate(${wx} ${wy})"><g class="wheel"><circle r="36" fill="none" stroke="#e0524a" stroke-width="4"/><path d="M-36 0h72M0-36v72M-25-25l50 50M25-25l-50 50" stroke="#f6efdc" stroke-width="2"/>${[0, 45, 90, 135, 180, 225, 270, 315].map((a, i) => `<circle cx="${(36 * Math.cos(a * Math.PI / 180)).toFixed(1)}" cy="${(36 * Math.sin(a * Math.PI / 180)).toFixed(1)}" r="6" fill="${['#ffc93b', '#4b86c9', '#58b983', '#e88f76'][i % 4]}"/>`).join('')}</g><circle r="6" fill="#f6efdc"/></g>`;
    // property shop and a ball court
    o += shadow(19.9, 12, 3.2, 3) + box(19.9, 12, 0, 2.8, 2.6, 21, '#4b86c9') + box(19.8, 11.9, 21, 3, 2.8, 4, '#f6efdc') + faceY(19.9, 14.6, 21, '<rect x="5" y="5" width="28" height="12" fill="#e7f3ff"/><path d="M8 8h5v6H8zM17 8h5v6h-5zM26 8h5v6h-5z" fill="#ffc93b"/><rect x="40" y="4" width="10" height="17" fill="#22314f"/>') + faceX(22.7, 14.6, 21, '<rect x="6" y="5" width="38" height="12" fill="#cfe2f5"/>');
    const [hx, hy] = at(21.3, 13.3, 25);
    o += `<g transform="translate(${hx} ${hy})"><path d="M-11-9L0-19 11-9v11h-22z" fill="#ffc93b"/><path d="M-3-7h6v9h-6z" fill="#8a5a00"/></g>`;
    o += flat(23.4, 11.8, 2.2, 3.6, '#c96a4a') + flat(23.6, 12, 1.8, 3.2, 'none', 'stroke="#fff" stroke-width="2"') + poly([at(23.6, 13.6), at(25.4, 13.6)], 'none', 'stroke="#fff" stroke-width="2"') + folk(24.2, 12.6, '#ffc93b', '#1c1826', { size: .3, go: [.6, 1.8], time: 4 });
    // pier and ferry
    o += box(8.1, 16, -10, 1.6, 2.8, 8, '#9c7350') + `<g class="ferry">${box(10.5, 17.2, -8, 3, 1.1, 9, '#2f8a63') + box(10.9, 17.35, 1, 2.1, .8, 8, '#f6efdc') + box(11.6, 17.5, 9, .4, .4, 8, '#c8303f')}</g>`;
    if (night) { // darken everything, then light the lamps and the shop fronts
      o += '<rect width="920" height="600" fill="#0b0f2e" opacity=".42"/>';
      for (const [x, y, r] of [[24.4, 8.4, 46], [21.4, 15, 44], [21, 8.4, 36], [5.9, 15.2, 34], [14.6, 8.6, 50], [2.6, 3.6, 60]]) { const [X, Y] = at(x, y, y < 4 ? 30 : 14); o += `<ellipse cx="${X}" cy="${Y}" rx="${r}" ry="${r * .7}" fill="url(#t-glow)"/>`; }
      for (const x of [1.2, 4.4, 7.4, 10.4, 13.4, 16.4, 19.4, 22.6, 25.4]) for (const y of [8.7, 11.1]) { const [X, Y] = at(x, y); o += `<ellipse cx="${X}" cy="${Y}" rx="24" ry="13" fill="url(#t-glow)"/><path d="M${X} ${Y}v-22" stroke="#1c1f3a" stroke-width="2.500"/><circle cx="${X}" cy="${Y - 23}" r="3" fill="#ffe9b0"/>`; }
    }
    return o + `<g class="who"><g transform="scale(.36) translate(0 -204)">${PERSON}${CAR}</g></g></svg>`;
  }
  let shown = null;
  scene.draw = ({ words, locked, bankOpen, night, home }) => {
    const el = scene.box();
    if (night !== shown) {
      const first = shown === null; shown = night;
      el.innerHTML = World.html(art(night), CAM, RECT, 'visit'); scene.look();
      scene.put(first ? home : scene.at);
    }
    World.label(el, words, locked, 'visit', [home, 'bank', 'cafe', 'agent']);
    el.classList.toggle('closed', !bankOpen); el.classList.toggle('driving', home === 'peak');
  };
  return scene;
})();

/* The bank: an open lobby, and three rooms behind glass that most people never get into. */
const Bank = (function () {
  const I = Iso(318, 112, 22), { at, poly, box, flat, shadow, faceY, faceX, shade } = I, folk = World.folk(I), H = 100;
  const CAM = { w: 812, h: 530, vw: 400, vh: 350 };
  const NODE = { door: [1.3, 10.9], a: [4.2, 5], b: [6.3, 3.8], gate: [8.2, 10.2], d: [11.9, 11], r: [11.7, 3.6], c: [18, 4], 'r-door': [11.7, 7], 'c-door': [18, 7], t1: [13.4, 12.8], t2: [19.5, 7.7] };
  // Six places where the printer guy and the nephew may stand: [where they are, where you stop, the way there]
  const HIDE = [[[11.6, 12.5], [13.4, 12.8], [[9.6, 10.2]]], [[20.7, 7.3], [19.5, 7.7], [[9.6, 10.2], [10.3, 7.7]]], [[8, 11.7], [6.9, 11.5], []], [[1.3, 8.7], [2.6, 8.9], []], [[9.7, 6.8], [10.4, 7.8], [[9.6, 10.2]]], [[21.3, 10.7], [20, 10.8], [[9.6, 10.2], [10, 11]]]];
  const PLACE = Object.fromEntries(Object.entries(NODE).map(([k, [x, y]]) => [k, at(x, y)]));
  const G = [9.6, 10.2], K = [10.3, 7.7], TRAIL = { d: [G], t1: [G], t2: [G, K], 'r-door': [G, K], 'c-door': [G, K], r: [G, K, [11.7, 7.7]], c: [G, K, [18, 7.7]] };
  const route = (a, b) => { const p = TRAIL[a] || [], q = TRAIL[b] || []; let n = 0; while (n < p.length && n < q.length && p[n] === q[n]) n++; return [...p.slice(n).reverse(), ...q.slice(n)].map(([x, y]) => at(x, y)); };
  const scene = Scene('shop', PLACE, 'door', 6, { route, cam: CAM });
  const area = (x, y, w, d, h) => { const l = at(x, y + d)[0], r = at(x + w, y)[0], t = at(x, y, h)[1], b = at(x + w, y + d)[1]; return [l, t, r - l, b - t]; };
  const RECT = { door: area(0, 9.6, 1.6, 2.6, 70), a: area(1, 2.4, 2.4, 5, 50), b: area(4.8, .8, 2.8, 2.4, 70), d: area(10, 8.4, 3.6, 3, 50), r: area(9.6, .4, 4.6, 3.8, 60), c: area(16.2, .4, 5, 4, 60) };
  const tie = c => `<path d="M-3 150h6l-1 16-2 3-2-3z" fill="${c}"/>`;
  const plant = (x, y) => { const [X, Y] = at(x, y); return shadow(x - .3, y - .3, .9, .9) + `<g transform="translate(${X} ${Y})"><path d="M-8-12h16l-2 14q-6 3-12 0z" fill="#e8dcc6"/><path d="M0-12q-18-6-16-24 12 4 16 20-2-22 6-32 8 14-3 32 5-13 16-14 0 14-19 18z" fill="#3d9a68"/><path d="M0-12q-2-22 6-36 8 14-3 32z" fill="#58b983"/></g>`; };
  // Everything a room of this size covers on the screen, so a dark sheet can hide it
  const cover = (x, y, w, d, h) => [at(x, y, h), at(x + w, y, h), at(x + w, y), at(x + w, y + d), at(x, y + d), at(x, y + d, h)];
  const glass = (a, b, h = 72) => { let o = poly([at(...a), at(...b), at(...b, h), at(...a, h)], '#bfe6f2', 'opacity=".16"') + poly([at(...a, h), at(...b, h), at(...b, h + 4), at(...a, h + 4)], '#c9a24a');
    const n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 1.6); for (let i = 0; i <= n; i++) { const x = a[0] + (b[0] - a[0]) * i / n, y = a[1] + (b[1] - a[1]) * i / n; o += poly([at(x, y), at(x, y, h)], 'none', 'stroke="#e8dcc0" stroke-width="1.800" opacity=".8"'); } return o; };
  const screens = (x, y) => shadow(x, y, 2.3, 1.2) + box(x, y, 0, 2.1, 1, 24, '#4a5672') + box(x - .05, y - .05, 24, 2.2, 1.1, 3, '#667494') + [0, .7, 1.4].map((a, i) => box(x + a + .05, y + .2, 27, .58, .1, 15, '#151b2c') + faceY(x + a + .1, y + .3, 41, `<rect width="11" height="11" fill="#0d1f19"/><path class="blink" style="animation-delay:-${i * .7 + x % 2}s" d="M1 8l3-${3 + i} 3 2 3-4" fill="none" stroke="${(x + i) % 3 < 1 ? '#ff8a96' : '#5cf0a6'}" stroke-width="1.600"/>`)).join('');
  const TIE = { 1: tie('#33446b'), 2: World.TIPSTER[2][2] + '<path d="M12 168h9l-1.500 12h-6z" fill="#fff"/>' };
  function art(places) {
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
    o += faceX(0, 12, 78, '<rect x="-5" y="-5" width="48" height="83" fill="#4a3423"/><rect width="38" height="78" fill="#6b4a30"/><rect x="5" y="7" width="12" height="44" fill="#bfe0f2"/><rect x="21" y="7" width="12" height="44" fill="#bfe0f2"/><path d="M19 0v78" stroke="#4a3423" stroke-width="2"/>');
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
    o += folk(19.1, 1, '#2a2436', '#e6e2da', { flip: true, extra: tie('#c9a24a') }) + shadow(17.8, 1.5, 3, 1.4) + box(17.8, 1.5, 0, 2.6, 1.1, 23, '#3e2219') + box(17.7, 1.4, 23, 2.8, 1.3, 4, '#c9a24a') + box(20.9, 3.4, 0, .9, 2, 16, '#3e2219') + box(20.9, 3.4, 16, .9, 2, 22, '#5fb0d8') + `<g class="blink">${faceX(21.8, 5.2, 34, '<path d="M8 8l6 3-6 3zM14 11q5-5 9 0-4 5-9 0zM26 4l5 2-5 3zM31 6q4-4 7 0-3 4-7 0z" fill="#ffc93b"/>')}</g>`;
    // research: boards, papers, someone who never stops walking
    o += faceY(9.7, 0, 88, '<rect width="66" height="40" fill="#fbfbf6"/><path d="M6 32l10-9 9 4 12-14 8 5 13-11" fill="none" stroke="#c8303f" stroke-width="2.400"/><path d="M6 8h20M6 14h14" stroke="#33446b" stroke-width="2.400"/><rect x="74" y="4" width="34" height="32" fill="#e3d6a8"/><path d="M79 10h10v8H79zM94 12h9v7h-9zM82 24h9v8h-9z" fill="#fff"/><path d="M84 14l14 2-11 12" fill="none" stroke="#c8303f" stroke-width="1.500"/>');
    o += shadow(12.9, 2, 2, 2.4) + box(12.8, 2, 0, 1.7, 2.2, 21, '#c2cbd1') + box(13, 2.3, 21, .8, .8, 4, '#fff') + box(13.4, 3.2, 21, .7, .7, 9, '#fff') + folk(10.1, 1.6, ...World.TIPSTER[0].slice(0, 2), { go: [2, 0], time: 5 });
    o += glass([15, 0], [15, 6]) + `<g class="veil r">${poly(cover(9, 0, 6, 6, H), '#0c1126', 'opacity=".72"')}</g><g class="veil c">${poly(cover(15, 0, 7, 6, H), '#0c1126', 'opacity=".66"')}<ellipse class="glow" cx="${vx}" cy="${vy}" rx="34" ry="34" fill="url(#b-gold)"/></g>`;
    // wall between the back rooms and the trading floor: two doorways and the running board
    for (const [a, b] of [[9, 11], [12.4, 17.3], [18.7, 22]]) o += glass([a, 6], [b, 6]);
    o += `<g class="veil r c-r">${lock(11.7, 6)}</g><g class="veil c">${lock(18, 6)}</g>`;
    o += faceY(9, 6, 94, '<rect width="286" height="17" fill="#0a0f1c"/><svg width="286" height="17"><g class="ticker" font-family="ui-monospace, monospace" font-size="12" font-weight="700"><text y="13" fill="#5cf0a6">TEA +2.1   <tspan fill="#ff8a96">LIFT -1.4</tspan>   DIM +0.8   <tspan fill="#ff8a96">TEA -0.6</tspan>   LIFT +3.2   DIM +1.9   TEA +2.1   <tspan fill="#ff8a96">LIFT -1.4</tspan>   DIM +0.8</text></g></svg>');
    // trading floor
    o += folk(13.6, 7.7, '#f6efdc', '#1c1826', { go: [7, 0], time: 11, extra: tie('#c8303f') });
    for (const [x, y, c, h] of [[14.4, 8.8, '#c8303f', '#2a1c18'], [17.2, 8.8, '#58b983', '#8a5a34'], [19.8, 8.8, '#5a78b8', '#1c1826']]) o += folk(x + 1, y - .35, c, h, { extra: tie('#fff') }) + screens(x, y);
    o += seat(1) + seat(4) + seat(5);
    o += screens(10.8, 9.4) + box(10.95, 10, 27, .25, .25, 9, '#ffc93b');
    for (const [x, y, c, h] of [[14.4, 11.8, '#6fa39a', '#5a3420'], [17.2, 11.8, '#b5655f', '#2a1c18'], [19.8, 11.8, '#4b86c9', '#d8d4cc']]) o += folk(x + 1, y - .35, c, h, { extra: tie('#fff') }) + screens(x, y);
    o += shadow(9.6, 12.3, 1.5, 1.3) + box(9.5, 12.2, 0, 1.3, 1.1, 24, '#e9edf0') + box(9.5, 12.2, 24, 1.3, 1.1, 4, '#b9c3cc') + flat(9.7, 12.4, .8, .7, '#bfe6f2', '', 28) + box(10.8, 12.4, 14, .5, .7, 2, '#fff') + seat(0);
    o += `<g class="veil d">${poly(cover(9, 6, 13, 8, 60), '#0c1126', 'opacity=".6"')}</g>` + glass([9, 0], [9, 9.4]) + glass([9, 11], [9, 14]) + `<g class="veil d">${lock(9, 10.2)}</g>`;
    return o + `<g class="who"><g transform="scale(.7) translate(0 -204)">${PERSON}</g></g></svg>`;
  }
  function lock(x, y) { const [X, Y] = at(x, y, 30); return `<g transform="translate(${X} ${Y})"><rect x="-13" y="-9" width="26" height="20" rx="3" fill="#c9a24a"/><path d="M-7-9v-6a7 7 0 0 1 14 0v6" fill="none" stroke="#c9a24a" stroke-width="4"/><circle cy="1" r="3.500" fill="#3e2a20"/></g>`; }
  scene.draw = (words, locked, places) => {
    const el = scene.box();
    if (el.dataset.shown !== 'bank' + places) { el.dataset.shown = 'bank' + places;
      places.forEach((n, i) => { const [[x, y], stand, way] = HIDE[n], k = 't' + (i + 1); PLACE[k] = at(...stand); TRAIL[k] = way; RECT[k] = area(x - .8, y - .8, 1.6, 1.6, 80); });
      el.innerHTML = World.html(art(places), CAM, RECT, 'shop-use'); scene.look(); scene.put('door'); }
    World.label(el, words, locked, 'shop-use', ['door', 'a', 'b', 'd', 'r', 'c']);
    for (const k of ['d', 'r', 'c']) el.classList.toggle('open-' + k, !locked[k]);
  };
  return scene;
})();
