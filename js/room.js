/* Two small 3D-looking models: the room and the town. No game rules in here.
   Everything is built from boxes: x runs down to the right, y down to the left, z up. */
const Iso = (function () {
  const shade = (hex, k) => (hex = hex.length === 4 ? hex.replace(/\w/g, '$&$&') : hex) && '#' + [1, 3, 5].map(i => Math.max(0, Math.min(255, Math.round(parseInt(hex.slice(i, i + 2), 16) * k))).toString(16).padStart(2, '0')).join('');
  const f = n => Math.round(n * 10) / 10;
  return (ox, oy, c) => {
    const at = (x, y, z = 0) => [ox + (x - y) * c, oy + (x + y) * c / 2 - z];
    const poly = (pts, fill, more = '') => `<path d="M${pts.map(p => p.map(f).join(' ')).join('L')}Z" fill="${fill}" ${more}/>`;
    // One box: floor corner x,y,z, size w (along x), d (along y), h (up)
    const box = (x, y, z, w, d, h, col) =>
      poly([at(x, y + d, z), at(x + w, y + d, z), at(x + w, y + d, z + h), at(x, y + d, z + h)], shade(col, .86)) +
      poly([at(x + w, y, z), at(x + w, y + d, z), at(x + w, y + d, z + h), at(x + w, y, z + h)], shade(col, .66)) +
      poly([at(x, y, z + h), at(x + w, y, z + h), at(x + w, y + d, z + h), at(x, y + d, z + h)], shade(col, 1.08));
    const flat = (x, y, w, d, fill, more, z = 0) => poly([at(x, y, z), at(x + w, y, z), at(x + w, y + d, z), at(x, y + d, z)], fill, more);
    const shadow = (x, y, w, d) => flat(x, y, w, d, '#120c1c', 'opacity=".28"');
    // Draw on an upright face. Local units are pixels, right and down.
    const faceY = (x, y, z, inner) => `<g transform="matrix(1 .5 0 1 ${at(x, y, z).map(f).join(' ')})">${inner}</g>`;
    const faceX = (x, y, z, inner) => `<g transform="matrix(1 -.5 0 1 ${at(x, y, z).map(f).join(' ')})">${inner}</g>`;
    // The way in from the street: two glass panes that slide into the walls. Draw it on a face; the scene opens it (class ajar on its box).
    const front = (w, h, col) => { const p = w / 2, pane = (k, x) => `<g class="leaf ${k}" style="--go:${k === 'l' ? -p + 2 : p - 2}px"><rect x="${x}" width="${p}" height="${h}" fill="#a9e0f2" opacity=".62"/><path d="M${x + 3} ${h * .62}L${x + p - 4} ${h * .16}v${h * .16}L${x + 3} ${h * .78}z" fill="#fff" opacity=".6"/><rect x="${x + .9}" y=".9" width="${p - 1.8}" height="${h - 1.8}" fill="none" stroke="#f1fafd" stroke-width="1.800"/><rect x="${x}" y="${h - 5}" width="${p}" height="5" fill="#c9d6de"/><path d="M${k === 'l' ? x + p - 4 : x + 4} ${h * .42}v${h * .2}" stroke="#ffd66b" stroke-width="2.600" stroke-linecap="round"/></g>`;
      return `<rect x="-4" y="-7" width="${w + 8}" height="${h + 7}" fill="${shade(col, .62)}"/><svg width="${w}" height="${h}" overflow="hidden"><rect width="${w}" height="${h}" fill="#cfe9f7"/><path d="M0 ${h * .3}h${w * .4}v${h * .5}H0zM${w * .55} ${h * .18}h${w * .5}v${h * .6}h-${w * .5}z" fill="#9fb8cf"/><rect y="${h * .76}" width="${w}" height="${h * .24}" fill="#aeb4c0"/>${pane('l', 0)}${pane('r', p)}</svg><rect x="-2" y="-4" width="${w + 4}" height="4" fill="#dfe8ee"/>`; };
    return { at, poly, box, flat, shadow, faceY, faceX, shade, front };
  };
})();

const PERSON = `<ellipse cx="0" cy="205" rx="21" ry="8" fill="#120c1c" opacity=".35"/><g class="flip">
  <g class="leg a"><path d="M-6 178v22" stroke="#2b3350" stroke-width="10" stroke-linecap="round"/><path d="M-9 203h9" stroke="#f0ead6" stroke-width="6" stroke-linecap="round"/></g>
  <g class="leg b"><path d="M6 178v22" stroke="#3a4570" stroke-width="10" stroke-linecap="round"/><path d="M4 203h9" stroke="#f0ead6" stroke-width="6" stroke-linecap="round"/></g>
  <g class="arm a"><path d="M-13 155l-4 19" stroke="#dba514" stroke-width="9" stroke-linecap="round"/></g>
  <path d="M-15 153q0-7 15-7t15 7l2 27q-17 6-34 0z" fill="#ffc93b"/><path d="M4 146q11 1 11 7l2 27q-6 2-10 2.500z" fill="#e5a81c"/><path d="M-10 147q10 9 20 0l-2 7q-8 5-16 0z" fill="#dba514"/>
  <g class="arm b"><path d="M13 155l4 19" stroke="#ffd766" stroke-width="9" stroke-linecap="round"/></g>
  <circle cx="0" cy="127" r="20" fill="#f2c09a"/><path d="M8 109a20 20 0 0 1 0 37q8-18 0-37z" fill="#dd9f78"/>
  <path d="M-21 130q-5-27 21-27t21 24q-7-1-10-10-9 10-24 8 0 5-8 5z" fill="#33231f"/><path d="M-10 108q7-4 14-2" stroke="#6b4a3e" stroke-width="3" fill="none" stroke-linecap="round"/>
  <ellipse cx="0" cy="131" rx="2.200" ry="3.200" fill="#33231f"/><ellipse cx="11" cy="131" rx="2.200" ry="3.200" fill="#33231f"/><path d="M4 139q2 1.500 5 0" stroke="#9c5f45" stroke-width="2" fill="none" stroke-linecap="round"/><circle cx="-5" cy="137" r="3" fill="#e88f76" opacity=".6"/>
  <g class="rear"><path d="M-21 128a21 21 0 0 1 42 0q1 13-8 18-13 5-26 0-9-5-8-18z" fill="#33231f"/><path d="M-10 108q7-4 14-2" stroke="#6b4a3e" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M-10 147q10 5 20 0v5q-10 4-20 0z" fill="#dba514"/><path class="type a" d="M-12 157l3 10 13-3" stroke="#dba514" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" fill="none"/><path class="type b" d="M13 156l10 5 10-9" stroke="#ffd766" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" fill="none"/><circle class="type b" cx="35" cy="150" r="4.500" fill="#f2c09a"/></g></g>
  <g class="sweat" fill="#8fd0f5"><path d="M24 112q6 8 0 11-6-3 0-11z"/><path d="M-26 118q5 7 0 10-5-3 0-10z"/></g>`;

/* You. The same person as everybody else, plus long hair that only shows when you picked the woman (class "lady"). */
const BUG = '<g class="bug"><path d="M0 150Q-34 112-38 142-36 164-4 160-30 164-22 182-8 190 0 164z" fill="#ff8f3f" stroke="#3a1c10" stroke-width="3"/><path d="M0 150Q34 112 38 142 36 164 4 160 30 164 22 182 8 190 0 164z" fill="#ffb45f" stroke="#3a1c10" stroke-width="3"/><path d="M0 144v32M0 145q-4-12-10-14M0 145q4-12 10-14" fill="none" stroke="#3a1c10" stroke-width="4" stroke-linecap="round"/></g>'; // you, on a bad day at Glimmer Labs
const YOU = BUG + PERSON.replace('<g class="flip">', '<g class="flip"><path class="lady" d="M-21 122q-7 26-3 43 23 9 46 0 5-18-1-43z" fill="#33231f"/>')
  .replace('<g class="rear">', '<g class="sip a"><path d="M13 155l10 8 1-6" stroke="#ffd766" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" fill="none"/><path d="M18 139h14l-2 17h-10z" fill="#e2a53a" stroke="#fff" stroke-width="1.800"/><path d="M20 143h7v5h-7z" fill="#fff" opacity=".7"/><circle cx="25" cy="156" r="4.500" fill="#f2c09a"/></g><g class="sip b"><path d="M13 155l12 1-5-9" stroke="#ffd766" stroke-width="9" stroke-linecap="round" stroke-linejoin="round" fill="none"/><g transform="rotate(-52 16 138)"><path d="M9 134h14l-2 17h-10z" fill="#e2a53a" stroke="#fff" stroke-width="1.800"/></g><circle cx="20" cy="145" r="4.500" fill="#f2c09a"/></g><g class="lady"><path d="M-21 124q-5 14-2 27 6 2 8-3-2-11 3-20z" fill="#33231f"/><path d="M-16 112l7-5M-15 106l5 7" stroke="#e2574c" stroke-width="4" stroke-linecap="round"/></g><g class="rear">')
  .replace('<path class="type a"', '<path class="lady" d="M-21 126q-5 20-2 35 23 8 46 0 3-16-2-35z" fill="#33231f"/><path class="type a"');

/* What you wear. Every piece is already in the drawing; the page shows the ones named on it (data-top, data-hat, data-ext on the body), so nothing has to be drawn again when you change.
   dressed(on, colours) gives the same person with only those pieces, for the shop. */
const HERO = (() => {
  const coat = '<path d="M-15 153q0-7 15-7t15 7l2 27q-17 6-34 0z" fill="#ffc93b"/><path d="M4 146q11 1 11 7l2 27q-6 2-10 2.500z" fill="#e5a81c"/>', skin = '#f2c09a';
  const g = (ids, inner) => `<g class="wr ${ids.split(' ').map(x => 'wr-' + x).join(' ')}">${inner}</g>`;
  const suit = `<path d="M-6 146h14l-6 20z" fill="#fbf8f0"/><path d="M0 150h4l1.500 4-3.500 12-3.500-12z" fill="#b3242f"/><path d="M-9 147l11 20M11 147L2 167v14" fill="none" stroke="#000" stroke-opacity=".35" stroke-width="2"/><circle cx="5" cy="172" r="1.300" fill="#fbf8f0"/>`;
  const flower = (x, y) => `<circle cx="${x}" cy="${y}" r="3.300" fill="#fff6d8"/><circle cx="${x}" cy="${y}" r="1.200" fill="#e58a1c"/>`;
  const tops = g('tee', coat + `<path d="M-8 146q8 9 17 0z" fill="${skin}"/>`)
    + g('shirt', coat + '<path d="M-9 146l10 8 10-8 1 6-8 5-3-3-4 3-8-5z" fill="#fff"/><path d="M-9 146l10 8 10-8" fill="none" stroke="#8b93a3" stroke-width="1.200"/><path d="M-1 154h5l-1 4 2.500 15-4 5-4-5 2.500-15z" fill="#b3242f"/>')
    + g('hawaii', coat + `<path d="M-8 146h17l-8 14z" fill="${skin}"/><path d="M1 160v22" stroke="#fff" stroke-opacity=".6" stroke-width="1.200"/>` + flower(-10, 158) + flower(-6, 171) + flower(-13, 176) + flower(8, 163) + flower(11, 175) + flower(5, 178))
    + g('leather', coat + '<path d="M-5 146h11l3 36q-8 1.500-14 .8z" fill="#f4f1ea"/><path d="M-5 146l-6 4 5 9 2-3M6 146l6 4-4 9-2-3" fill="#000" fill-opacity=".3"/><path d="M-5 158l0 24M8 158l1 24" stroke="#c9ced8" stroke-width="1.600"/><path d="M-15 176h9M10 176h7" stroke="#c9ced8" stroke-width="1.200"/>')
    + g('suit', coat + suit) + g('gold', coat + suit + '<path d="M-11 160l1.500 3 3 1.500-3 1.500-1.500 3-1.500-3-3-1.500 3-1.500zM12 156l1 2 2 1-2 1-1 2-1-2-2-1 2-1z" fill="#fff"/>')
    + g('scarf', '<path d="M8 150l8 0 2 19-9 1z" fill="var(--wt, #e2433f)"/><path d="M8 150l8 0 2 19-9 1z" fill="#000" fill-opacity=".18"/><path d="M-15 144q15 8 30 0l1 8q-16 8-32 0z" fill="var(--wt, #e2433f)"/><path d="M9 166l9-1" stroke="#fff" stroke-opacity=".7" stroke-width="2"/>')
    + g('chain', '<path d="M-9 147q10 20 21 0" fill="none" stroke="#ffd23f" stroke-width="3"/><circle cx="1.500" cy="160" r="4.500" fill="#ffd23f" stroke="#9a6b00" stroke-width="1.200"/>');
  const face = g('specs', '<circle cx="-1" cy="131" r="5.300" fill="#fff" fill-opacity=".3" stroke="#22242c" stroke-width="1.800"/><circle cx="11.500" cy="131" r="5.300" fill="#fff" fill-opacity=".3" stroke="#22242c" stroke-width="1.800"/>' + '<path d="M4.500 130.500h1.700M-6 130l-12-2" stroke="#22242c" stroke-width="1.800"/>')
    + g('shades', '<path d="M-8 126h26v5q-1 6-6 6-5 0-6-6h-2q-1 6-6 6-6 0-6-6z" fill="#15161c"/><path d="M-8 127l-11-1" stroke="#15161c" stroke-width="2.200"/><path d="M-5 129l3 0M9 129l3 0" stroke="#fff" stroke-opacity=".7" stroke-width="1.500"/>');
  const hats = g('cap', '<path d="M-21.500 119q0-21 21.500-21t21.500 21q-21-7-43 0z" fill="var(--wh, #e2433f)"/><path d="M12 113.500q16-2 23 6-12 2-23-1z" fill="var(--wh, #e2433f)"/><path d="M12 113.500q16-2 23 6-12 2-23-1z" fill="#000" fill-opacity=".28"/><circle cx="0" cy="98.500" r="2" fill="#fff" fill-opacity=".7"/>')
    + g('beanie', '<circle cx="0" cy="94" r="6" fill="#fff"/><path d="M-21.500 118q-1-22 21.500-22t21.500 22z" fill="var(--wh, #3fa66a)"/><path d="M-23 114q23-6 46 0v8q-23-6-46 0z" fill="var(--wh, #3fa66a)"/><path d="M-23 114q23-6 46 0v8q-23-6-46 0z" fill="#fff" fill-opacity=".3"/>')
    + g('straw', '<path d="M-36 115q36-12 72 0-36 12-72 0z" fill="#e3bd66"/><path d="M-18 113q1-20 18-20t18 20q-18 6-36 0z" fill="#f0d184"/><path d="M-18.300 107q18 6 36.600 0l.2 6q-18 6-37 0z" fill="#c8303f"/>')
    + g('topper', '<path d="M-29 112q29-9 58 0-29 9-58 0z" fill="#15161c"/><path d="M-16 111l-3-32q19-5 38 0l-3 32q-16 5-32 0z" fill="#2a2c38"/><path d="M-16.700 103q17 5 33.400 0l-.7 8q-16 5-32 0z" fill="#b3242f"/>')
    + g('crown', '<path d="M-18 114l-5-22 12 10L0 86l11 16 12-10-5 22q-18 6-36 0z" fill="#ffd23f" stroke="#9a6b00" stroke-width="1.600" stroke-linejoin="round"/><circle cx="0" cy="108" r="3" fill="#e2433f"/><circle cx="-11" cy="107" r="2.200" fill="#3a86c8"/><circle cx="11" cy="107" r="2.200" fill="#3a86c8"/>')
    + g('phones', '<path d="M-21 127q-1-27 21-27t21 27" fill="none" stroke="#22242c" stroke-width="4.500"/><rect x="-26" y="122" width="10" height="16" rx="4" fill="#22242c"/><rect x="17" y="122" width="8" height="16" rx="4" fill="#22242c"/><path d="M-22 126v8" stroke="#e2433f" stroke-width="2.200" stroke-linecap="round"/>');
  const sleeve = (d, col) => g('tee hawaii', `<path d="${d}" stroke="${col}" stroke-width="8" stroke-linecap="round"/>`), put = (h, a, b) => { if (h.split(a).length !== 2) throw new Error('drawing: ' + a.slice(0, 40)); return h.replace(a, () => b); };
  // Shoes: one on each leg, so they walk along. x = the middle of the leg, the toe points to the right
  const shoe = x => { const one = (d, c, o) => `<path d="${d}" fill="${c}" ${o}/>`, p = (d, c, o = '') => [one(d, c, o), x < 0 && c !== 'none' && !o ? one(d, '#000', 'fill-opacity=".2"') : ''], at = s => `<path transform="translate(${x} 0)" ` + s.slice(6), all = (...l) => l.flat().filter(Boolean).map(at).join(''), S = 'var(--ws, #e2433f)', UP = 'M-6.500 192h11.500q1 5 6.500 6.500 4 1 4 5.500H-6.500z', SOLE = 'M-7.500 203h23q1 4-2 4H-6q-2.500 0-1.500-4z', DARK = 'fill-opacity=".25"';
    const mark = `<path d="M${x - 7} 207h21.500" stroke="var(--wm, transparent)" stroke-width="2.200" stroke-linecap="round"/>`; // the colour of what they are made of
    return mark + g('slides', all(p('M-6 196h10q1 4 6 5 3 1 3 3H-6z', skin), p(SOLE, S), p('M2 197q7 1 9 7H1z', S), p('M2 197q7 1 9 7H8q-2-4-7-5z', '#000', DARK)))
      + g('canvas', all(p('M-6.500 188h11.500q1 8 6.500 10.500 4 1 4 5.500H-6.500z', S), p('M9 198q6 1 6.500 6H8q-1-3 1-6z', '#fbf8f0'), p('M1 191l4 0M2 195l5-1' , 'none', 'stroke="#fbf8f0" stroke-width="1.500"'), p(SOLE, '#fbf8f0')))
      + g('runner', all(p(UP, S), p('M-6.500 192h4l1 12h-5z', '#000', DARK), p('M2 203l4-6 0 3h4l-5 5z', '#fff'), p('M-8.500 202.500q12 2 24-.5 1.500 5-2.500 5H-6q-4 0-2.500-4.500z', '#fbf8f0'), p('M-8 205h9l-2 2h-5z', '#ffc93b')))
      + g('boots', all(p('M-7 183h13q0 12 6 15 4 1 4 6H-7z', '#7a4526'), p('M-7 183h13v3.500H-7z', '#a8683c'), p('M-7 193h13.500', 'none', 'stroke="#4a2814" stroke-width="2"'), p('M-8 203h24v2.500H1l-1 2h-8z', '#2b1a10')))
      + g('oxford', all(p('M-6.500 195h11q3 4 8 4.500 5 1 5 4.500h-24z', '#17181f'), p('M7 200q5 .5 7 2.500', 'none', 'stroke="#fff" stroke-opacity=".75" stroke-width="1.400" stroke-linecap="round"'), p('M-7.500 203.500h25v2H0l-1 2h-6.500z', '#5b3420')))
      + g('skates', all(p('M-7 184h13q0 10 6 13 4 1 4 5H-7z', S), p('M-7 184h13v3.500H-7z', '#fff'), p('M0 190l6 0M1 194l6-1', 'none', 'stroke="#fff" stroke-width="1.500"'), p('M-8 201h25v2.500H-8z', '#d5d9e2'), p('M-8 206a3 3 0 1 0 6 0a3 3 0 1 0-6 0zM10 206a3 3 0 1 0 6 0a3 3 0 1 0-6 0z', '#22242c'), p('M-6.200 206a1.200 1.200 0 1 0 2.400 0a1.200 1.200 0 1 0-2.400 0zM11.800 206a1.200 1.200 0 1 0 2.400 0a1.200 1.200 0 1 0-2.400 0z', '#ffc93b')))
      + g('rocket', all(p('M-11 199q-9 1-15 7 9 2 15 0z', '#ff8a1f', 'class="jet"'), p('M-11 201q-5 .5-9 3.500 5 1.500 9 0z', '#fff1a8', 'class="jet"'), p('M-7 194l-6 4v9h6z', '#c32134'), p('M-7 183h13q0 11 6 15 5 1 5 6H-7z', '#dfe4ee'), p('M2 183h4q0 11 6 15 5 1 5 6h-7q0-4-4-6-4-4-4-15z', '#aab4c6'), p('M-7.500 183h14v4h-14z', '#ffc93b'), p('M-8 203h25.500q.5 4-2.500 4H-6q-2.500 0-2-4z', '#3a4052'))); };
  let h = YOU; // short sleeves, then the clothes on top of the body and under the head, the face, and hats over everything
  h = put(h, '<path d="M-13 155l-4 19" stroke="#dba514" stroke-width="9" stroke-linecap="round"/>', '<path d="M-13 155l-4 19" stroke="#dba514" stroke-width="9" stroke-linecap="round"/>' + sleeve('M-15.300 166l-1.700 8', '#dd9f78'));
  h = put(h, '<path d="M13 155l4 19" stroke="#ffd766" stroke-width="9" stroke-linecap="round"/>', '<path d="M13 155l4 19" stroke="#ffd766" stroke-width="9" stroke-linecap="round"/>' + sleeve('M15.300 166l1.700 8', skin));
  h = put(h, '<path d="M-9 203h9" stroke="#f0ead6" stroke-width="6" stroke-linecap="round"/>', '<path d="M-9 203h9" stroke="#f0ead6" stroke-width="6" stroke-linecap="round"/>' + shoe(-6));
  h = put(h, '<path d="M4 203h9" stroke="#f0ead6" stroke-width="6" stroke-linecap="round"/>', '<path d="M4 203h9" stroke="#f0ead6" stroke-width="6" stroke-linecap="round"/>' + shoe(6));
  h = put(h, '<g class="arm b">', tops + '<use class="face1" href="#me-coat"/><g class="arm b">');
  h = put(h, '<circle cx="-5" cy="137" r="3" fill="#e88f76" opacity=".6"/>', '<circle cx="-5" cy="137" r="3" fill="#e88f76" opacity=".6"/>' + face);
  h = put(h, '<g class="rear">', '<g class="rear">' + coat); // from behind nobody sees the tie
  h = put(h, '</g></g>\n  <g class="sweat"', '</g>' + hats + '<use class="face1" href="#me-over"/></g>\n  <g class="sweat"');
  h = put(h, '<g class="flip">', '<g class="flip"><use class="face1" href="#me-back"/>');
  const A = '<circle cx="0" cy="127" r="20" fill="#f2c09a"/>', Z = '<circle cx="-5" cy="137" r="3" fill="#e88f76" opacity=".6"/>', i = h.indexOf(A), j = h.indexOf(Z) + Z.length, k = h.indexOf('<g class="rear">');
  h = h.slice(0, i) + '<g class="face0">' + h.slice(i, j) + '</g><use class="face1" href="#me-head"/>' + h.slice(j, k) + h.slice(k).replace(/<g class="rear">[\s\S]*?<\/g><\/g>|<g class="rear">[\s\S]*$/, r => r.replace(/#33231f/g, 'var(--hr, #33231f)').replace(/#6b4a3e/g, 'var(--hr2, #6b4a3e)'));
  h = h.replace(/#f2c09a/g, 'var(--sk, #f2c09a)').replace(/#dd9f78/g, 'var(--sk2, #dd9f78)');
  for (const [a, b] of [['#ffc93b', 'a'], ['#e5a81c', 'b'], ['#dba514', 'c'], ['#ffd766', 'd'], ['#2b3350', 'k'], ['#3a4570', 'l']]) h = h.split(a).join(`var(--w${b}, ${a})`);
  return h;
})();
// look: { face, band, sex }, see js/face.js. The same person with that face, drawn right into the picture
const faced = (look, hat) => { const o = look && { ...look.face, band: look.band, wig: look.wig }; if (!look || !look.wig && Face.plain(o)) return HERO.replace(/<use class="face1"[^>]*>/g, ''); const x = Face.draw(o, hat, look.sex === 'f'); let h = HERO.replace('<use class="face1" href="#me-back"/>', () => x.back).replace(/<g class="face0">[\s\S]*?<\/g><use class="face1" href="#me-head"\/>/, () => x.head).replace('<use class="face1" href="#me-coat"/>', () => look.coat || '').replace('<use class="face1" href="#me-over"/>', () => look.over || ''); const k = h.indexOf('<g class="rear">'); h = h.slice(0, k).replace(/<path class="lady"[^>]*>/g, '').replace(/<g class="lady">[\s\S]*?<\/g>/g, '') + h.slice(k); return h; };
const dressed = (on, look) => faced(look, on.find(x => ['cap', 'beanie', 'straw', 'topper'].includes(x))).replace(/<g class="wr ([^"]*)">([\s\S]*?)<\/g>/g, (all, ids, inner) => ids.split(' ').some(x => on.includes(x.slice(3))) ? `<g>${inner}</g>` : '');

/* A person who can walk between places. walk(place, done); a second tap skips to the end. */
function Scene(boxId, PLACE, start, speed, { route, cam } = {}) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let trail = [], names = [], at = start, timer = null, pending = null, turns = [], anims = [], eye = [0, 0];
  const box = () => document.getElementById(boxId), who = () => box().querySelector('.who'), world = () => box().querySelector('.world');
  const css = ([x, y]) => `translate(${x}px, ${y}px)`;
  // On a computer the window is as big as the page allows, and the picture fills it: you see more of the place at once. On a phone it keeps its own shape.
  const base = cam && { vw: cam.vw, vh: cam.vh }, wide = matchMedia('(min-width: 760px) and (min-height: 480px)');
  function lens() {
    const f = box().querySelector('.frame'); if (!f) return; const W = f.clientWidth, H = f.clientHeight;
    if (!wide.matches) Object.assign(cam, base); else if (W && H) { const k = Math.max(W / cam.w, H / cam.h, .9); cam.vw = W / k; cam.vh = H / k; } else return;
    f.style.aspectRatio = cam.vw + '/' + cam.vh; world().style.width = cam.w / cam.vw * 100 + '%';
  }
  let seenIn = null; const watch = cam && new ResizeObserver(() => { if (!pending && seenIn && seenIn.isConnected && who()) { lens(); see(over(PLACE[at] || PLACE[start])); } });
  // The camera: the top left corner of what you see, never past the edge of the picture
  const keep = ([x, y]) => [Math.max(0, Math.min(cam.w - cam.vw, x)), Math.max(0, Math.min(cam.h - cam.vh, y))];
  const over = ([x, y]) => keep([x - cam.vw / 2, y - cam.vh * .6]);
  const slide = ([x, y]) => `translate(${-x / cam.w * 100}%, ${-y / cam.h * 100}%)`;
  const see = p => { eye = keep(p); world().style.transform = slide(eye); };
  function put(place) { at = place; for (const a of anims) a.cancel(); anims = []; turns.forEach(clearTimeout); turns = []; who().style.transform = css(PLACE[place]); if (cam) { lens(); see(over(PLACE[place])); } }
  function finish() {
    clearTimeout(timer); timer = null;
    put(at);
    box().classList.remove('walking');
    if (at === start) box().classList.remove('left'); // faces the room again
    const done = pending; pending = null;
    if (done) done();
  }
  function walk(place, done) {
    if (pending) return turn(place, done);
    names = [at]; run([PLACE[at], ...(route ? route(at, place) : []), PLACE[place]], place, done);
  }
  /* Another place while you are on the way: turn around right here. The known ways (the one you are on, and the ways to the new place from where you began and from where you were going)
     make a small net of lines; the shortest way through it starts at your feet, so nobody ever cuts through a building. */
  function turn(place, done) {
    if (!cam || !box().classList.contains('walking') || place === at || !PLACE[place]) return false;
    const m = new DOMMatrixReadOnly(getComputedStyle(who()).transform), me = [m.e, m.f], w = world(), v = new DOMMatrixReadOnly(getComputedStyle(w).transform); names.push(at);
    const lines = [trail, ...names.map(n => [PLACE[n], ...(route && n !== place ? route(n, place) : []), PLACE[place]])], dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), P = [], id = q => { const i = P.findIndex(z => dist(z, q) < .6); return i < 0 ? P.push(q) - 1 : i; };
    const from = id(me); lines.forEach(l => l.forEach(id)); const to = id(PLACE[place]), next = P.map(() => []);
    for (const l of lines) for (let i = 1; i < l.length; i++) { const a = l[i - 1], b = l[i], d = dist(a, b); if (d < .6) continue; // every known point on this stretch, in order
      const on = P.map((q, k) => [((q[0] - a[0]) * (b[0] - a[0]) + (q[1] - a[1]) * (b[1] - a[1])) / d, k]).filter(([t, k]) => t > -.6 && t < d + .6 && Math.abs((P[k][0] - a[0]) * (b[1] - a[1]) - (P[k][1] - a[1]) * (b[0] - a[0])) / d < 1.2).sort((x, y) => x[0] - y[0]);
      for (let k = 1; k < on.length; k++) { const x = on[k - 1][1], y = on[k][1], n = dist(P[x], P[y]) * (b[2] || 1); next[x].push([y, n, b[2]]); next[y].push([x, n, b[2]]); } }
    const best = P.map(() => Infinity), back = [], seen = []; best[from] = 0;
    for (;;) { let i = -1; best.forEach((n, k) => { if (!seen[k] && n < Infinity && (i < 0 || n < best[i])) i = k; }); if (i < 0) return false; if (i === to) break; seen[i] = true; for (const [k, n, slow] of next[i]) if (best[i] + n < best[k]) { best[k] = best[i] + n; back[k] = [i, slow]; } }
    const way = []; for (let k = to; k !== from; k = back[k][0]) way.unshift(back[k][1] ? [P[k][0], P[k][1], back[k][1]] : P[k]); if (!way.length) way.push(PLACE[place]);
    clearTimeout(timer); turns.forEach(clearTimeout); turns = []; eye = keep([-v.e / w.offsetWidth * cam.w, -v.f / w.offsetHeight * cam.h]); const old = anims; anims = [];
    run([me, ...way], place, done); old.forEach(a => a.cancel()); return true;
  }
  function run(path, place, done) {
    trail = path;
    const legs = path.slice(1).map((p, i) => Math.hypot(p[0] - path[i][0], p[1] - path[i][1]) * (p[2] || 1)), far = legs.reduce((a, b) => a + b, 0), ms = calm ? 0 : far * (typeof speed === 'function' ? speed() : speed) / (box().classList.contains('driving') ? 1 : Scene.quick ? Scene.quick() : 1) / (boxId === 'town' ? 1 : Scene.feet || 1); // your shoes, indoors only: the street is what a car is for
    // Look where you are going, on every stretch of the way. The third number of a point makes that stretch slower (uphill).
    const look = i => { const dx = path[i + 1][0] - path[i][0]; if (Math.abs(dx) > 1) box().classList.toggle('left', dx < 0); };
    if (!ms) legs.forEach((l, i) => look(i)); else { let t = 0; legs.forEach((l, i) => { if (i) turns.push(setTimeout(look, t, i)); else look(0); t += l / far * ms; }); }
    pending = done || (() => {}); at = place;
    if (!ms) return finish();
    box().classList.add('walking');
    let gone = 0;
    anims = [who().animate(path.map((p, i) => ({ transform: css(p), offset: i ? Math.min(1, (gone += legs[i - 1]) / far) : 0 })), { duration: ms, fill: 'forwards' })];
    if (cam) { // starts from where you were looking, then catches up with the person
      const shots = [], from = eye; gone = 0;
      legs.forEach((l, i) => { for (let k = 0; k < 10; k++) { const t = (gone + l * k / 10) / far, on = over([0, 1].map(a => path[i][a] + (path[i + 1][a] - path[i][a]) * k / 10)), pull = Math.min(1, t * 4); shots.push({ transform: slide([0, 1].map(a => from[a] + (on[a] - from[a]) * pull)), offset: Math.min(1, t) }); } gone += l; });
      shots.push({ transform: slide(over(PLACE[place])), offset: 1 });
      anims.push(world().animate(shots, { duration: ms, fill: 'forwards' }));
    }
    if (place === start) turns.push(setTimeout(ajar, Math.max(0, ms - 420), 900));
    timer = setTimeout(finish, ms);
  }
  // Drag to look around. A drag is never a tap.
  function look() {
    const f = box().querySelector('.frame'); let grab = null, moved = false; lens(); watch.disconnect(); seenIn = f; watch.observe(f);
    f.onpointerdown = e => { grab = pending ? null : { x: e.clientX, y: e.clientY, eye }; moved = false; };
    f.onpointermove = e => { if (!grab || pending) return; const k = cam.vw / f.clientWidth, x = e.clientX - grab.x, y = e.clientY - grab.y;
      if (!moved && Math.hypot(x, y) < 7) return; if (!moved) { moved = true; try { f.setPointerCapture(e.pointerId); } catch (err) { /* pointer already gone */ } } see([grab.eye[0] - x * k, grab.eye[1] - y * k]); };
    f.onpointerup = f.onpointercancel = () => { grab = null; };
    f.addEventListener('click', e => { if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; } }, true);
    f.addEventListener('focusin', e => { if (e.target.matches('.spot:focus-visible') && !pending) { const b = e.target; see([(parseFloat(b.style.left) + parseFloat(b.style.width) / 2) / 100 * cam.w - cam.vw / 2, (parseFloat(b.style.top) + parseFloat(b.style.height) / 2) / 100 * cam.h - cam.vh / 2]); } });
  }
  // The front door slides open when you come in and when you walk out, and shuts by itself
  let shutter = null;
  const ajar = ms => { const b = box(); b.classList.add('ajar'); clearTimeout(shutter); shutter = setTimeout(() => b.classList.remove('ajar'), ms); };
  const wait = (ms, done, still) => { pending = done; if (calm && !still) finish(); else timer = setTimeout(finish, ms); };
  return { box, put: place => { put(place); if (place === start) ajar(700); }, walk, wait, look, skip: () => { if (pending) finish(); }, get busy() { return !!pending; }, get at() { return at; } };
}

const Room = (function () {
  const I = Iso(200, 108, 24), { at, poly, flat, shadow, faceY, faceX } = I;
  let SOLID = null; const box = (x, y, z, w, d, h, col) => { if (SOLID && z >= 0 && z < 30 && z + h > 6 && x >= 0 && y >= 0) SOLID.push([x, y, w, d]); return I.box(x, y, z, w, d, h, col); }; // what stands on the floor is remembered: nobody walks through it
  // Floor plans. The rented room is one box; every home you buy is bigger. The bed, door and computer never move.
  // rooms: [x, y, w, d, floor]. back and side: length of the two walls. things: [where to stand, tap area x y w d h, not used any more: the way there is worked out in way()]
  const HOME = {
    2: { back: 12, side: 11.2, rooms: [[8, 0, 4, 5], [0, 8, 4.4, 3.2, 'tile'], [4.4, 8, 5, 3.2, 'closet']], eat: [9, 3.3], things: { cook: [[9.8, 2], [8.3, 0, 3.6, 1.6, 66], []], bath: [[3.6, 9.2], [.1, 8.3, 3, 2.8, 30], [[4.2, 7.6]]], closet: [[7, 10.1], [4.6, 8.2, 4.6, 1.8, 40], [[5.2, 7.7]]] } },
    3: { back: 13, side: 11.6, rooms: [[8, 0, 5, 8], [13, 0, 3.4, 6.4, 'deck'], [0, 8, 9, 3.6, 'tile'], [9, 8, 5.4, 3.6, 'closet']], things: { tv: [[10.6, 4.1], [8.7, 0, 3.4, .9, 88], [[7.6, 3.3], [8.4, 4.05]]], air: [[14, 3.4], [13, 0, 3.4, 6.4, 20], [[7.6, 3.3], [12.4, 3.3]]], cook: [[7.7, 8.5], [5.2, 9.3, 3.4, 1.4, 34], [[5, 7.7]]], bath: [[3.7, 9.4], [.1, 8.3, 3.2, 3, 30], [[4.4, 7.8]]], closet: [[11.6, 10.3], [9.3, 8.2, 4.8, 1.8, 40], [[7.6, 7.4], [9.6, 7.4]]] } },
    4: { back: 15.4, side: 12.6, rooms: [[8, 0, 7.4, 8], [15.4, 0, 3, 8, 'deck'], [0, 8, 5.4, 4.6, 'marble'], [5.4, 8, 1.6, 4.6], [7, 8, 4.8, 4.6, 'closet'], [11.8, 8, 6.6, 4.6, 'deck'], [0, 12.6, 10.4, 5.9, 'garage', -30]], things: { tv: [[10.2, 4.1], [8.5, 0, 3.4, .9, 88], [[7.6, 3.3], [8.2, 4.05]]], bar: [[13.6, 1.9], [12.4, 0, 2.8, 1.2, 84], [[7.6, 3.3]]], piano: [[12.2, 6.9], [12.4, 3.9, 2.4, 2.2, 40], [[7.6, 3.3], [11.9, 3.3]]], air: [[16.7, 4], [15.5, .2, 2.8, 7.6, 14], [[7.6, 3.3], [15.2, 3.3]]], pool: [[12.4, 8.5], [13, 8.8, 4.6, 3.4, 8], [[6, 7.4], [11.7, 7.4]]], closet: [[8.3, 10.2], [7.3, 8.3, 4.2, 3.8, 34], [[6, 7.4], [6.2, 9.7]]], garage: [[6.2, 15.1, -30], [1.6, 14.4, 9, 4.6, 30], [[6, 7.4], [6.2, 12.4], [6.2, 14.6, -30]]], bath: [[4.5, 9.6], [.1, 8.4, 3.6, 3.8, 24], [[4.8, 7.6]]] } }
  };
  // Where you are while you do it: on the sofa, on the piano stool
  const SEAT = { 3: { tv: [10.6, 5.15, -5] }, 4: { tv: [10.2, 5.15, -5], piano: [13.75, 6.5, -2] } };
  const PLACE = { mid: at(4.7, 4.7), bed: at(4, 5.6), door: at(1.9, 1.2), pc: at(6.2, 2.7) };
  /* The shortest way through the home that is on show: straight if nothing is in between, else around the corners of the furniture. */
  const XY = { mid: [4.7, 4.7], bed: [4, 5.6], door: [1.9, 1.2], pc: [6.2, 2.7] }; let FLOOR = [[0, 0, 8, 8]], WALLS = [];
  const low = y => HOME[4].rooms.some(r => FLOOR.includes(r) && r[5]) ? Math.max(-30, Math.min(0, (12.6 - y) * 15)) : 0, spot = p => at(p[0], p[1], low(p[1])); // the stairs down to the garage
  const hits = (p, q, [x, y, w, d], m) => { let a = 0, b = 1; for (const [s, e, lo, hi] of [[p[0], q[0], x - m, x + w + m], [p[1], q[1], y - m, y + d + m]]) { const v = e - s; if (Math.abs(v) < 1e-9) { if (s <= lo || s >= hi) return false; } else { const t = [(lo - s) / v, (hi - s) / v].sort((i, j) => i - j); a = Math.max(a, t[0]); b = Math.min(b, t[1]); if (a >= b) return false; } } return true; };
  const onFloor = (x, y) => FLOOR.some(r => x >= r[0] - .01 && x <= r[0] + r[2] + .01 && y >= r[1] - .01 && y <= r[1] + r[3] + .01), inside = (p, q) => { const n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / .15); for (let i = 0; i <= n; i++) if (!onFloor(p[0] + (q[0] - p[0]) * i / (n || 1), p[1] + (q[1] - p[1]) * i / (n || 1))) return false; return true; };
  function way(a, b) {
    const A = XY[a], B = XY[b]; if (!A || !B) return []; const near = p => WALLS.filter(k => hits(p, p, k, .13)), own = new Set([...near(A), ...near(B)]), solid = WALLS.filter(k => !own.has(k)); // the chair you sit on does not stop you
    const free = (p, q) => !solid.some(k => hits(p, q, k, .12)) && inside(p, q), corners = l => l.flatMap(([x, y, w, d]) => [[x - .3, y - .3], [x + w + .3, y - .3], [x - .3, y + d + .3], [x + w + .3, y + d + .3]]);
    if (free(A, B)) return down([A, B]);
    const pts = [A, B, ...[...corners(solid), ...FLOOR.flatMap(([x, y, w, d]) => [[x + .3, y + .3], [x + w - .3, y + .3], [x + .3, y + d - .3], [x + w - .3, y + d - .3], [x - .3, y - .3], [x + w + .3, y + d + .3], [x - .3, y + d + .3], [x + w + .3, y - .3]])].filter(p => p[0] > .25 && p[1] > .25 && onFloor(p[0], p[1]) && !solid.some(k => hits(p, p, k, .12)))];
    const best = pts.map(() => Infinity), from = [], done = []; best[0] = 0;
    for (;;) { let i = -1; best.forEach((v, k) => { if (!done[k] && v < Infinity && (i < 0 || v < best[i])) i = k; }); if (i < 0) return []; if (i === 1) break; done[i] = true;
      pts.forEach((p, k) => { const v = best[i] + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]); if (!done[k] && v < best[k] && free(pts[i], p)) { best[k] = v; from[k] = i; } }); }
    const l = [B]; for (let k = from[1]; k; k = from[k]) l.unshift(pts[k]); return down([A, ...l]);
  }
  const down = l => { const o = []; l.forEach((p, i) => { if (!i) return; const q = l[i - 1]; for (const y of p[1] > q[1] ? [12.6, 14.6] : [14.6, 12.6]) if ((q[1] - y) * (p[1] - y) < -1e-6) { const t = (y - q[1]) / (p[1] - q[1]); o.push([q[0] + (p[0] - q[0]) * t, y]); } if (i < l.length - 1) o.push(p); }); return o.map(spot); };
  const scene = Scene('room', PLACE, 'mid', 8, { route: way });
  // What you see: the whole home, in the same shape of picture as the rented room
  function view(k) {
    const h = HOME[k]; if (!h) return [0, 0, 400, 312];
    const all = [[0, 0, 8, 8], ...h.rooms], l = Math.min(...all.map(r => at(r[0], r[1] + r[3])[0])) - 10, r = Math.max(...all.map(r => at(r[0] + r[2], r[1])[0])) + 10, b = Math.max(...all.map(r => at(r[0] + r[2], r[1] + r[3])[1])) + 16, t = -8;
    const w = Math.max(r - l, (b - t) * 400 / 312), H = w * 312 / 400;
    return [(l + r - w) / 2, (t + b - H) / 2, w, H].map(n => Math.round(n * 10) / 10);
  }
  const area = (x, y, w, d, h) => { const l = at(x, y + d)[0], r = at(x + w, y)[0], t = at(x, y, h)[1], b = at(x + w, y + d)[1]; return [l, t, r - l, b - t]; };
  const FONT = 'font-family="system-ui, sans-serif" font-weight="800" text-anchor="middle"';
  // Looks: 0 = in debt, 1 = debt gone and the landlord repaired things, 2 to 4 = the homes you can buy, cheapest first
  const LOOK = [
    { sky: ['#1b1830', '#3a2b4a'], left: '#6f6a78', right: '#847d86', floor: '#6b4c3c', line: '#573c2f', wood: '#7b5b45', sheet: '#cfc7b4', cover: '#4d5f8f', door: '#74543f' },
    { sky: ['#27385f', '#8a5a7a'], left: '#8a8fb0', right: '#a9aecb', floor: '#96694a', line: '#7d543a', wood: '#9c7350', sheet: '#f3ecdc', cover: '#c9584a', door: '#8c6244' },
    { sky: ['#3f7fc4', '#f7c9a0'], left: '#7fb0a8', right: '#a5cfc4', floor: '#c08d5e', line: '#a57549', wood: '#e2c49a', sheet: '#ffffff', cover: '#2f7f79', door: '#f3ecdc' },
    { sky: ['#4aa8e0', '#bfe8f7'], left: '#dfe9f0', right: '#f7fbfd', floor: '#e3cfaf', line: '#cdb592', wood: '#ffffff', sheet: '#ffffff', cover: '#3a86c8', door: '#8fc0e0', bg: '#c9e8f5' },
    { sky: ['#2b1c4a', '#f08a5c'], left: '#2c2745', right: '#3d3560', floor: '#5a3a2c', line: '#472c21', wood: '#c9a24a', sheet: '#f6efe6', cover: '#7a2f52', door: '#c9a24a', bg: '#171226' }
  ];
  function art(k, id = 'r-', night = k === 4, car = '') {
    const base = LOOK[k], c = night ? { ...base, sky: k === 0 || k === 1 || k === 4 ? base.sky : ['#141a3c', '#4d4580'] } : { ...base, sky: k === 0 ? ['#8fa9bd', '#cfd8dc'] : ['#62b4ea', '#e2f4fc'] }, wallH = 100, old = k === 0, own = k >= 2, plan = HOME[k], B = plan ? plan.back : 8, S = plan ? plan.side : 8, V = view(k), MORE = 700, full = `x="${V[0] - MORE}" y="${V[1] - MORE}" width="${V[2] + MORE * 2}" height="${V[3] + MORE * 2}"`; // MORE: what is behind the room goes on to both sides, for a wide window
    let o = `<svg viewBox="${V.join(' ')}" aria-hidden="true"><defs>
      <linearGradient id="r-sky" x2="0" y2="1"><stop stop-color="${c.sky[0]}"/><stop offset="1" stop-color="${c.sky[1]}"/></linearGradient>
      <clipPath id="r-win"><path d="M${[at(4.25, 0, 98), at(7.75, 0, 98), at(7.75, 0, 46), at(4.25, 0, 46)].map(p => p.join(' ')).join('L')}Z"/></clipPath>
      <radialGradient id="r-lamp"><stop stop-color="#ffd27a" stop-opacity=".55"/><stop offset="1" stop-color="#ffd27a" stop-opacity="0"/></radialGradient>
      <linearGradient id="r-dim" x2="0" y2="1"><stop stop-color="#120c1c" stop-opacity="${old ? .45 : .18}"/><stop offset="1" stop-color="#120c1c" stop-opacity="0"/></linearGradient></defs>
      <rect ${full} ${k < 3 ? 'class="plain"' : ''} fill="${k === 4 && !night ? '#d5e8f4' : c.bg || (old ? '#1c1826' : own ? '#dff0ea' : '#2c2f4c')}"/>`;
    // slab, floor boards, walls with a cut edge
    if (k === 3) o += `<rect x="${V[0] - MORE}" y="150" width="${V[2] + MORE * 2}" height="500" fill="#5fb0d8"/>` + Array.from({ length: 48 }, (_, i) => `<path d="M${V[0] + (i % 3 - 1) * V[2] + (i / 3 | 0) * 137 % V[2]} ${175 + i * 61 % 330}h${18 + i % 3 * 8}" stroke="#fff" stroke-width="2.500" opacity=".4"/>`).join('');
    if (k === 4) o += Array.from({ length: 41 }, (_, n) => { const i = n + 1, x = V[0] - 650 + n * 50, h = 60 + i * 47 % 90; return `<rect x="${x}" y="${190 - h}" width="40" height="1500" fill="${night ? '#231c3a' : '#a9bdd2'}"/>` + [0, 1, 2, 3].map(n => `<path d="M${x + 7 + (n + i) % 3 * 10} ${200 - h + n * 14}h5" stroke="${night ? '#ffe39a' : '#dcebf5'}" stroke-width="5" opacity=".7"/>`).join(''); }).join('');
    o += box(0, 0, -9, 8, 8, 9, I.shade(c.floor, .8)) + flat(0, 0, 8, 8, c.floor);
    for (let y = 1; y < 8; y++) o += poly([at(0, y), at(8, y)], 'none', `stroke="${c.line}" stroke-width="1.400"`);
    for (let i = 0; i < 12; i++) { const y = i % 8, x = (i * 2.7 + 1.3) % 8; o += poly([at(x, y), at(x, y + 1)], 'none', `stroke="${c.line}" stroke-width="1.400"`); }
    for (const [x, y, w, d, kind, z = 0] of plan ? plan.rooms : []) {
      const [a, b] = { tile: ['#e6f1f2', '#c3d6d9'], deck: ['#b98a5c', '#99703f'], marble: ['#ece6f0', '#cbbfd6'], garage: ['#777d8e', '#6a7081'], closet: ['#e9dcc8', '#d3c2a8'] }[kind] || [c.floor, c.line];
      if (z) { o += poly([at(x, y, -9), at(x + w, y, -9), at(x + w, y, z), at(x, y, z)], '#4a4660') + box(x, y, z - 9, w, d, 9, I.shade(a, .8)) + flat(x, y, w, d, a, '', z); continue; } // a step down, outside
      o += box(x, y, -9, w, d, 9, I.shade(a, .8)) + flat(x, y, w, d, a);
      for (let i = 1; i < d; i++) o += poly([at(x, y + i), at(x + w, y + i)], 'none', `stroke="${b}" stroke-width="1.400"`);
      if (kind !== 'deck') for (let i = 1; i < w; i += kind ? 1 : 2.3) o += poly([at(x + i, y), at(x + i, y + d)], 'none', `stroke="${b}" stroke-width="${kind ? 1.4 : .7}"`);
    }
    o += poly([at(0, S), at(0, 0), at(0, 0, wallH), at(0, S, wallH)], c.left) + poly([at(0, 0), at(B, 0), at(B, 0, wallH), at(0, 0, wallH)], c.right);
    o += poly([at(0, S, wallH), at(0, 0, wallH), at(B, 0, wallH), at(B, -.25, wallH), at(-.25, -.25, wallH), at(-.25, S, wallH)], I.shade(c.right, 1.2));
    o += poly([at(0, S), at(0, 0), at(0, 0, 7), at(0, S, 7)], I.shade(c.left, .7)) + poly([at(0, 0), at(B, 0), at(B, 0, 7), at(0, 0, 7)], I.shade(c.right, .7));
    o += poly([at(0, S), at(0, 0), at(0, 0, wallH), at(0, S, wallH)], 'url(#r-dim)') + poly([at(0, 0), at(B, 0), at(B, 0, wallH), at(0, 0, wallH)], 'url(#r-dim)');
    // window over the computer: the real street behind the wall, built from the same boxes as the town
    const fr = I.shade(c.wood, .8), Z = 10, n = (day, dark) => night ? dark : day;
    const hole = [at(4.25, 0, 98), at(7.75, 0, 98), at(7.75, 0, 46), at(4.25, 0, 46)];
    const go = (x, y, far, t, wait, inner) => { const [X, Y] = at(x, y, Z), [X2, Y2] = at(x + far, y, Z); return `<g class="drive${inner.includes('leg') ? ' walking' : ''}" style="--dx:${X2 - X}px;--dy:${Y2 - Y}px;--t:${t}s;animation-delay:-${wait}s">${inner}</g>`; };
    const wheels = (x, y) => faceY(x, y, Z + 3, '<circle cx="5" cy="1" r="2.300" fill="#15161c"/><circle cx="20" cy="1" r="2.300" fill="#15161c"/>');
    const auto = (y, col, t, wait, rev) => { const x = rev ? 6.6 : .2; return go(x, y, rev ? -6.6 : 6.6, t, wait, flat(x - .04, y + .05, 1.12, .44, '#120c1c', 'opacity=".3"', Z) + box(x, y, Z + 2, 1.05, .38, 5, col) + box(x + .25, y + .04, Z + 7, .52, .3, 5, n('#dff0fa', '#8fa3c4')) + wheels(x, y + .38) + (night ? flat(rev ? x - .9 : x + 1.05, y, .9, .4, '#ffe39a', 'opacity=".45"', Z) : '')); };
    const walker = (y, shirt, hair, t, wait, rev) => { const x = rev ? 6.4 : .6, [X, Y] = at(x, y, Z), k = .17; return go(x, y, rev ? -5.8 : 5.8, t, wait, `<g transform="translate(${X} ${Y}) scale(${rev ? -k : k} ${k}) translate(0 -204)">${PERSON.replace('class="flip"', '').replace(/<g class="rear">[\s\S]*?<\/g>/, '').replace(/<g class="sweat"[\s\S]*<\/g>/, '').replace(/#ffc93b|#e5a81c|#dba514|#ffd766/g, shirt).replace(/#33231f/g, hair)}</g>`); };
    const shop = (x, w, h, col, awn, i) => box(x, -3.7, Z, w, .8, h, n(col, I.shade(col, .5))) + faceY(x, -2.9, Z + h, `${Array.from({ length: Math.floor(w * 24 / 8) }, (_, q) => `<rect x="${3 + q * 8}" y="${h - 26}" width="4.500" height="6" fill="${n('#d6ebf5', (q + i) % 3 ? '#ffe39a' : '#2b3158')}"/>`).join('')}<rect x="2" y="${h - 13}" width="${w * 24 - 4}" height="13" fill="${n('#dff0fa', '#ffe39a')}"/><rect x="${w * 24 - 11}" y="${h - 12}" width="7" height="12" fill="#3b2a30"/><path d="M0 ${h - 16}h${w * 24}v5H0z" fill="${awn}"/>`);
    const treeOut = x => { const [X, Y] = at(x, -2.72, Z); return `<path d="M${X} ${Y}v-9" stroke="#6b4a35" stroke-width="2"/><circle cx="${X}" cy="${Y - 13}" r="6.500" fill="${n('#3d9a68', '#23594a')}"/><circle cx="${X - 2}" cy="${Y - 15}" r="2.500" fill="${n('#69c993', '#2f7560')}"/>`; };
    const back = k === 3
      ? flat(-3, -9, 14, 6.1, n('#4fa9d6', '#1f3f73'), '', Z) + [[1, -3.5], [2.6, -3.9], [4, -3.4], [.2, -4.2]].map(([x, y]) => flat(x, y, .7, .06, '#fff', 'opacity=".5"', Z)).join('') + go(.2, -3.75, 6, 26, 9, box(.2, -3.95, Z, 1.2, .4, 4, '#ffffff') + box(.5, -3.87, Z + 4, .5, .25, 5, '#e0604a')) + Array.from({ length: 16 }, (_, i) => { const [X, Y] = at(-.4 + i * .4, -2.88, Z); return `<path d="M${X} ${Y}v-7" stroke="#fff" stroke-width="1.200"/>`; }).join('') + poly([at(-.4, -2.88, Z + 7), at(6, -2.88, Z + 7)], 'none', 'stroke="#fff" stroke-width="1.500"')
      : shop(-.6, 1.7, 40, '#c98a6b', '#c8303f', 0) + shop(1.2, 1.3, 46, '#7fa3c4', '#ffc93b', 1) + shop(2.6, 1.6, 38, '#d9c08a', '#0f8a57', 2) + shop(4.3, 1.6, 44, '#a58fc0', '#e0604a', 3);
    o += `<g clip-path="url(#r-win)">${poly(hole, n('#bfe3f5', '#141a3c'))}${flat(-3, -2.95, 14, .35, n('#d9d3c6', '#5d5a70'), '', Z)}${back}${flat(-3, -2.62, 14, .94, n('#565b70', '#2a2d42'), '', Z)}${Array.from({ length: 9 }, (_, i) => flat(-1 + i * .9, -2.17, .45, .05, '#ffd27a', '', Z)).join('')}${flat(-3, -1.68, 14, 1.2, n('#d9d3c6', '#5d5a70'), '', Z)}${flat(-3, -1.72, 14, .07, n('#a39a92', '#403e52'), '', Z)}
      ${walker(-2.74, '#c8303f', '#33231f', 17, 4)}${walker(-2.7, '#58b983', '#7a3a22', 23, 15, 1)}${k === 3 ? '' : treeOut(1.4) + treeOut(3.6)}${auto(-2.6, '#e0524a', 9, 1, 1)}${auto(-2.6, '#4b86c9', 13, 8, 1)}${auto(-2.12, '#ffc93b', 8, 3)}${auto(-2.12, '#58b983', 14, 9)}${walker(-1.56, '#8a6fb0', '#1c1826', 15, 6, 1)}${walker(-1.5, '#ffc93b', '#5a3420', 20, 14)}
      ${poly([at(4.25, 0, 46), at(7.75, 0, 46), at(7.75, -.2, 46), at(4.25, -.2, 46)], I.shade(fr, 1.25))}${poly([at(4.25, 0, 98), at(4.25, 0, 46), at(4.25, -.2, 46), at(4.25, -.2, 98)], I.shade(fr, .75))}</g>`;
    o += faceY(4.25, 0, 98, `<path d="M-2-2h88v56h-88z" fill="none" stroke="${fr}" stroke-width="4"/><path d="M42 0v52" stroke="${fr}" stroke-width="2.500"/><path d="M8 0h9L3 30V11zM56 0h5L46 32V21z" fill="#fff" opacity="${n(.22, .08)}"/>` + (old ? '<path d="M50 0l7 12-5 8 8 9M57 12l9 3" fill="none" stroke="#dfe6f7" stroke-width="1.200"/>' : `<path d="M-8-5h11q3 30-5 62h-6zM92-5h-11q-3 30 5 62h6z" fill="${c.cover}"/><path d="M-11-6h106" stroke="${I.shade(c.wood, .6)}" stroke-width="3.500"/>`));
    if (old) o += faceX(0, 2.2, 96, '<path d="M0 0h42l-6 14-14 3-5 12-9-6z" fill="#57525f"/><path d="M20 26l5 14-7 9 6 13" fill="none" stroke="#4b4654" stroke-width="2"/>') + faceY(6.4, 0, 100, '<path d="M0 0q3 26 14 28t12-28z" fill="#6b646d"/>') + faceY(.2, 0, 40, '<path d="M4 0l6 12-6 8 5 12" fill="none" stroke="#6b646d" stroke-width="2"/>');
    // door
    o += faceY(1.1, 0, 76, `<rect x="-4" y="-4" width="46" height="80" fill="${I.shade(c.door, .62)}"/><rect width="38" height="76" fill="${c.door}"/><path d="M6 8h26v24H6zM6 40h26v28H6z" fill="none" stroke="${I.shade(c.door, .75)}" stroke-width="2.500"/><circle cx="33" cy="38" r="2.600" fill="#ffd27a"/>`);
    // a painting, crooked in the bad days
    o += faceX(0, 5.7, 88, `<g transform="rotate(${old ? 7 : 0} 27 0)"><rect x="-3" y="-3" width="60" height="42" fill="${k === 4 ? '#c9a24a' : old ? '#4b3a34' : '#8a6544'}"/><rect width="54" height="36" fill="${old ? '#b9b09c' : '#f6efdc'}"/><circle cx="38" cy="12" r="6" fill="${old ? '#a08a52' : '#ffc93b'}"/><path d="M0 36V26l14-11 12 12 8-6 20 13v2z" fill="${c.cover}"/></g>`);
    // rug and plants
    if (!old) o += flat(3.1, 3.4, 3.4, 3, I.shade(c.cover, own ? 1.5 : 1.15)) + flat(3.35, 3.65, 2.9, 2.5, 'none', 'stroke="#fff" stroke-width="1.500" opacity=".55"');
    const plant = (x, y, s = 1) => { const [X, Y] = at(x, y); if (SOLID) SOLID.push([x - .2, y - .2, .4, .4]); return shadow(x - .3, y - .3, .9, .9) + `<g transform="translate(${X} ${Y}) scale(${s})"><path d="M-8-12h16l-2 14q-6 3-12 0z" fill="#e8dcc6"/><path d="M2-12h6l-2 14-5 1z" fill="#c4b69c"/><path d="M0-12q-18-6-16-24 12 4 16 20-2-22 6-32 8 14-3 32 5-13 16-14 0 14-19 18z" fill="#3d9a68"/><path d="M0-12q-2-22 6-36 8 14-3 32z" fill="#58b983"/></g>`; };
    if (!old) o += plant(.6, 1);
    // bed
    o += shadow(.2, 3.9, 3.5, 3.9) + box(.15, 3.9, 0, 3.1, 3.7, 10, c.wood) + box(.15, 3.7, 0, 3.1, .22, 34, I.shade(c.wood, .9)) + box(.25, 3.95, 10, 2.9, 3.55, 9, c.sheet) + box(.7, 4.1, 19, 1.9, .85, 5, '#fbf6ea') + box(.2, 5.2, 11, 3, 2.35, 10, c.cover);
    if (old) o += flat(1.2, 6, .8, .8, '#c98a4b', 'stroke="#f0ead6" stroke-dasharray="3 2"', 21);
    const [hx, hy] = at(1.7, 4.75, 28);
    o += `<g class="asleep" transform="translate(${hx} ${hy})"><path class="lady" d="M-11-5q-9 12-4 21 9 4 14-4z" fill="#33231f"/><circle r="12" fill="#f2c09a"/><path d="M-12 1q-3-16 12-15t11 11q-10-2-14 4t-9 0z" fill="#33231f"/><path d="M-2 4q2 2 4 0M6 2q2 2 4 0" stroke="#33231f" stroke-width="1.600" fill="none"/></g>`;
    // desk and computer
    o += shadow(4.5, .3, 3.4, 1.8) + box(4.5, .2, 0, .25, 1.5, 27, I.shade(c.wood, .8)) + box(7.4, .2, 0, .25, 1.5, 27, I.shade(c.wood, .8)) + box(4.4, .15, 27, 3.4, 1.65, 4, c.wood);
    if (own) o += box(5.8, .5, 31, 1.9, .16, 32, '#23263a') + faceY(5.86, .66, 61, '<rect width="43" height="27" fill="#0d1a2a"/><path class="screen" d="M4 21l8-6 7 4 8-11 6 4 7-8" fill="none" stroke="#5cf0a6" stroke-width="2.600"/>');
    else o += box(5.85, .35, 31, 1.75, 1, 29, '#cdc3a4') + faceY(5.97, 1.35, 56, '<rect width="36" height="22" rx="2" fill="#0d1f19"/><path class="screen" d="M4 17l7-5 6 3 7-9 5 3 5-6" fill="none" stroke="#4fe39a" stroke-width="2.600"/>');
    o += box(5.8, 1.42, 31, 1.3, .3, 2, own ? '#f3f5fa' : '#b8ae90') + box(4.8, .8, 31, .28, .28, 8, own ? '#ffc93b' : '#c8303f');
    const [gx, gy] = at(6.1, 2.1, 26);
    o += `<ellipse cx="${gx}" cy="${gy}" rx="52" ry="34" fill="#5cf0a6" opacity=".09"/>`;
    const [under, rest] = chair(k); o += under + rest;
    // things on the floor
    if (old) {
      const [bx, by] = at(6.6, 5.7);
      o += shadow(6.2, 5.5, .9, .8) + `<g transform="translate(${bx} ${by})"><path d="M-11-17h22l-3 18q-8 4-16 0z" fill="#8f98a8"/><path d="M3-17h8l-3 18-5 2z" fill="#6d7585"/><ellipse cy="-17" rx="11" ry="4" fill="#5f8fc4"/></g><circle class="drip" cx="${bx}" cy="${by - 190}" r="2.800" fill="#9cc4ee"/>`;
      o += shadow(2.6, 7, 1.4, 1) + box(2.6, 6.9, 0, 1.2, .95, 3, '#d3a56c') + box(2.7, 6.95, 3, 1, .8, 3, '#c89558');
    }
    if (k === 4) { // the golden bull
      o += shadow(6.5, 4.4, 1.6, 1) + box(6.4, 4.2, 0, 1.3, .8, 12, '#23202e') + box(6.55, 4.35, 17, .95, .5, 12, '#e8c04a') + box(6.6, 4.4, 12, .18, .18, 6, '#c9a24a') + box(7.25, 4.4, 12, .18, .18, 6, '#c9a24a') + box(7.35, 4.4, 24, .4, .4, 9, '#e8c04a') + box(7.4, 4.3, 33, .1, .1, 5, '#fff') + box(7.4, 4.72, 33, .1, .1, 5, '#fff');
    }
    if (k === 2) o += shadow(7, 6.2, 1, 1.4) + box(6.9, 6, 0, .9, 1.7, 13, '#ffc93b');
    if (plan) o += rooms(k, c, plant, car);
    if (night) o += `<rect ${full} fill="#0b0f2e" opacity="${k === 4 ? .12 : old ? .22 : .34}"/>`;
    // lamp
    const [lx, ly] = at(3.6, 2.6, 118);
    o += `<g class="bulb">${night ? `<circle cx="${lx}" cy="${ly + 22}" r="125" fill="url(#r-lamp)"/>` : ''}<path d="M${lx} ${V[1] - MORE}V${ly + 6}" stroke="#120c1c" stroke-width="1.600"/>` + (old ? '' : `<path d="M${lx - 7} ${ly + 4}h14l9 13h-32z" fill="${c.cover}"/>`) + `<circle cx="${lx}" cy="${ly + (old ? 12 : 18)}" r="6" fill="${night ? '#fff1c4' : '#d9d6cc'}"/></g>`;
    o += `<g class="who${under ? ' sits' : ''}"><g transform="scale(.78) translate(0 -204)">${HERO}<g class="alert"><circle cx="0" cy="86" r="13" fill="#ffd93b"/><path d="M0 79v8M0 92v.5" stroke="#15161c" stroke-width="4.500" stroke-linecap="round"/></g></g></g><g class="rest">${rest}</g>` + (plan ? extras(k) : '');
    o += meal(k) + `<rect class="dark" ${full} fill="#0a0818"/><g class="zzz" fill="#fff" ${FONT}><text x="${hx + 18}" y="${hy - 14}" font-size="15">z</text><text x="${hx + 32}" y="${hy - 30}" font-size="21">z</text><text x="${hx + 50}" y="${hy - 50}" font-size="28">Z</text></g></svg>`;
    return o.replace(/(["#])r-(sky|lamp|dim|win)/g, '$1' + id + '$2'); // every copy on a page needs its own ids
  }
  // The seat at the computer, better in every home: wooden stool, office chair, leather boss chair. The rented room has none.
  // [seat, the back of the chair]. The back is drawn again over you while you sit.
  function chair(k) {
    const S = I.shade, wheels = col => box(5.75, 2.55, 2, .9, .12, 3, col) + box(6.14, 2.15, 2, .12, .9, 3, col) + box(6.12, 2.52, 4, .16, .16, 10, S(col, 1.3));
    if (k === 2) { const w = '#b57a45', leg = (x, y) => box(x, y, 0, .12, .12, 15, S(w, .8)); return [shadow(5.85, 2.25, .85, .85) + leg(5.88, 2.28) + leg(6.42, 2.28) + leg(5.88, 2.82) + leg(6.42, 2.82) + box(5.92, 2.86, 6, .56, .06, 2, S(w, .8)) + box(5.8, 2.2, 15, .8, .8, 4, w), '']; }
    if (k === 3) return [shadow(5.7, 2.1, 1.1, 1.1) + wheels('#8d98a6') + box(5.8, 2.2, 14, .8, .8, 5, '#3a86c8'), box(6.12, 3, 14, .16, .08, 12, '#8d98a6') + box(5.85, 3, 23, .7, .12, 20, '#3a86c8')];
    if (k === 4) return [shadow(5.6, 2, 1.3, 1.3) + wheels('#c9a24a') + box(5.7, 2.1, 13, 1, .95, 7, '#7a2f3a') + box(5.62, 2.2, 20, .12, .75, 9, '#c9a24a') + box(6.66, 2.2, 20, .12, .75, 9, '#c9a24a'), box(5.66, 3.02, 16, 1.08, .2, 36, '#7a2f3a') + box(5.66, 3.02, 52, 1.08, .2, 3, '#c9a24a') + faceY(5.66, 3.22, 48, '<path d="M9 5v24M17 5v24" stroke="#5a1f2a" stroke-width="1.500"/><g fill="#e8c04a"><circle cx="9" cy="8" r="1.500"/><circle cx="17" cy="8" r="1.500"/><circle cx="9" cy="20" r="1.500"/><circle cx="17" cy="20" r="1.500"/></g>')];
    return ['', ''];
  }
  // Steam, a pot on the stove and a bowl of noodles. Only seen while you cook or eat.
  const steam = (x, y, n = 3) => `<g class="steam" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round">${Array.from({ length: n }, (_, i) => `<path style="animation-delay:-${i * .5}s" d="M${f1(x + (i - (n - 1) / 2) * 8)} ${f1(y)}q-5-6 0-11t0-11"/>`).join('')}</g>`, f1 = v => Math.round(v * 10) / 10;
  function meal(k) {
    const pot = { 2: [10.1, .65, 29], 3: [8.45, 9.8, 29] }[k], bowl = { 2: [10, 3.3, 16], 3: [7.75, 9.85, 29] }[k];
    if (!pot) return '';
    const [px, py] = at(...pot), [bx, by] = at(...bowl);
    return `<g class="cookpot"><path d="M${px - 11} ${py - 11}v9q11 7 22 0v-9z" fill="#c8303f"/><ellipse cx="${px}" cy="${py - 11}" rx="11" ry="5" fill="#f3e2b0" stroke="#8f1f2c" stroke-width="2"/><path d="M${px + 11} ${py - 8}l9-4" stroke="#15161c" stroke-width="4" stroke-linecap="round"/>${steam(px, py - 18)}</g>
      <g class="bowl"><path d="M${bx - 11} ${by - 8}q1 11 11 11t11-11z" fill="#fff"/><path d="M${bx - 9} ${by - 3}q9 5 18 0" stroke="#c8303f" stroke-width="2" fill="none"/><ellipse cx="${bx}" cy="${by - 8}" rx="11" ry="4.500" fill="#f4c95d" stroke="#e8e8ec" stroke-width="1.500"/><circle cx="${bx - 3}" cy="${by - 8.5}" r="3" fill="#fff"/><circle cx="${bx - 3}" cy="${by - 8.5}" r="1.500" fill="#ff9d2e"/>${steam(bx, by - 14, 2)}</g>`;
  }
  // Sofa back in front of you, music from the piano, and you in the pool
  function extras(k) {
    const S = SEAT[k] || {}; let o = '';
    if (S.tv) { const x = k === 3 ? 8.8 : 8.5, col = k === 3 ? '#3a86c8' : '#f1e7da'; o += `<g class="onsofa">${box(x, 5.8, 0, 3.6, .4, 27, col)}</g>`; }
    if (S.piano) { const [X, Y] = at(13.7, 4.6, 70); o += `<g class="notes" fill="#ffd93b" ${FONT} font-size="17">${['♪', '♫', '♪'].map((n, i) => `<text x="${f1(X - 20 + i * 20)}" y="${f1(Y)}" style="animation-delay:-${i * .55}s">${n}</text>`).join('')}</g>`; }
    if (k === 4) { const a = at(13.9, 10.5), b = at(16.8, 10.5); o += `<g class="swim"><g transform="translate(${a.map(f1).join(' ')})"><g class="lap" style="--dx:${f1(b[0] - a[0])}px;--dy:${f1(b[1] - a[1])}px"><g class="turn">
      <ellipse cx="-14" cy="6" rx="27" ry="6" fill="#ffc93b" opacity=".45" transform="rotate(14 -14 6)"/><g class="kick"><path d="M-37-3l-5-7M-33-1l-1-8M-41 2l-8-4" stroke="#fff" stroke-width="3" stroke-linecap="round"/></g>
      <path class="stroke" d="M-4 2q8-16 20-8" stroke="#f2c09a" stroke-width="7" fill="none" stroke-linecap="round"/><path class="lady" d="M-10-6q-14 2-16 9 9 4 17-2z" fill="#33231f"/><circle cy="-5" r="11" fill="#f2c09a"/><path d="M-11-4q-3-15 11-14t11 9q-8-1-12 2t-10 3z" fill="#33231f"/><path d="M-2-6h13" stroke="#15161c" stroke-width="2"/><circle cx="3" cy="-5.500" r="3" fill="#2b6fd0"/><circle cx="9.500" cy="-5.500" r="2.600" fill="#2b6fd0"/>
      <path d="M-20 5q5-4 10 0t10 0 10 0 8 0" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"/></g></g></g></g>`; }
    return o;
  }
  // Everything that only the homes you buy have, from the back to the front
  function rooms(k, c, plant, car) {
    const S = I.shade, metal = '#c9d1d8', low = (x, y, w, d) => box(x, y, 0, w, d, 24, S(c.left, 1.1));
    const tv = x => shadow(x, .1, 3.4, 1.1) + box(x, .1, 0, 3.2, .8, 13, c.wood) + faceY(x + .1, 0, 84, '<rect width="74" height="44" fill="#15161c"/><rect x="3" y="3" width="68" height="37" fill="#262b3a"/><path d="M12 40L34 3h12L24 40z" fill="#fff" opacity=".07"/><g class="tvon"><rect x="3" y="3" width="68" height="37" fill="#2f6fb0"/><path class="tvline" d="M7 24l9-7 8 5 9-11 8 6 9-9" fill="none" stroke="#5cf0a6" stroke-width="2.600"/><circle cx="59" cy="17" r="6" fill="#f2c09a"/><path d="M52 16q0-8 7-8t7 8q-7-4-14 0z" fill="#33231f"/><path d="M49 33q1-9 10-9t10 9z" fill="#23263a"/><path d="M58 24h2l1 6-2 2-2-2z" fill="#e0524a"/><rect x="3" y="33" width="68" height="7" fill="#c8303f"/><path d="M8 36.500h26M40 36.500h14" stroke="#fff" stroke-width="2"/></g>');
    const sofa = (x, y, w, col) => shadow(x, y, w + .3, 2) + box(x, y, 0, .4, 1.4, 19, col) + box(x + .4, y, 0, w - .8, 1.4, 12, S(col, 1.12)) + box(x + w - .4, y, 0, .4, 1.4, 19, col) + box(x + .5, y + .9, 12, .9, .35, 11, '#ffc93b') + box(x, y + 1.4, 0, w, .4, 27, col);
    const table = (x, y, w, d, col) => shadow(x, y, w + .2, d + .2) + box(x + w / 2 - .15, y + d / 2 - .15, 0, .3, .3, 13, S(col, .7)) + box(x, y, 13, w, d, 3, col);
    const stool = (x, y, col) => shadow(x, y, .7, .7) + box(x + .2, y + .2, 0, .2, .2, 12, S(col, .7)) + box(x, y, 12, .6, .6, 4, col);
    const cook = (x, y, w, h = 26) => shadow(x, y, w + .3, 1.6) + box(x, y, 0, w, 1.3, h, k === 2 ? '#f3ecdc' : '#ffffff') + box(x - .06, y, h, w + .12, 1.4, 3, k === 2 ? '#8a6544' : '#39404f') + flat(x + .25, y + .3, .9, .7, metal, 'stroke="#8d97a1"', h + 3) + box(x + .6, y + .15, h + 3, .12, .12, 9, metal) + flat(x + 1.4, y + .25, 1, .85, '#15161c', '', h + 3) + [[1.65, .5], [2.1, .8]].map(([a, b]) => { const [X, Y] = at(x + a, y + b, h + 3); return `<ellipse cx="${X}" cy="${Y}" rx="5" ry="2.500" fill="none" stroke="#ff7b5a" stroke-width="1.400"/>`; }).join('') + Array.from({ length: Math.floor(w) }, (_, i) => faceY(x + i * w / Math.floor(w) + .1, y + 1.3, h - 4, `<rect width="${w / Math.floor(w) * 24 - 5}" height="${h - 8}" fill="none" stroke="#00000030" stroke-width="1.500"/>`)).join('');
    const fridge = (x, y, col) => shadow(x, y, 1.5, 1.5) + box(x, y, 0, 1.2, 1.3, 62, col) + faceY(x, y + 1.3, 40, '<path d="M0 0h28" stroke="#00000040" stroke-width="1.500"/><path d="M23-14v9M23 5v13" stroke="#6d7585" stroke-width="2"/>');
    const loo = y => shadow(.2, y, 1.9, 1.1) + box(.15, y, 0, .5, 1, 28, '#fff') + box(.65, y + .12, 0, 1, .76, 13, '#fff') + flat(.8, y + .24, .7, .52, '#9fd3ea', '', 13);
    const basin = y => box(.1, y, 0, .9, 1.2, 24, c.wood) + box(.05, y - .05, 24, 1, 1.3, 4, '#fff') + faceX(0, y + 1.1, 82, '<rect width="25" height="36" rx="3" fill="#d6eef6" stroke="#8d97a1" stroke-width="2"/><path d="M5 30L19 6" stroke="#fff" stroke-width="3"/>');
    // You in the bath: head on the rim, foam up to the chin, a duck
    const soak = (x, y, w, d) => { const [X, Y] = at(x + .5, y + d / 2, 21), [dx, dy] = at(x + w - .5, y + d * .45, 19), foam = [[.46, .2, 6], [.5, .85, 7], [.55, .5, 8], [.68, .25, 7], [.72, .7, 8], [.86, .5, 6]].map(([a, b, r]) => { const [p, q] = at(x + w * a, y + d * b, 20); return `<circle cx="${p}" cy="${q}" r="${r}" fill="#fff"/><circle cx="${p - 2}" cy="${q - 2}" r="${r * .5}" fill="#e3f5fc"/>`; }).join('');
      return `<g class="soak"><g class="bob"><g transform="translate(${X} ${Y - 9})"><path class="lady" d="M-12-4q-8 11-4 20 9 4 14-4z" fill="#33231f"/><circle r="13" fill="#f2c09a"/><path d="M-13 2q-4-17 12-16t13 13q-10-2-14 3t-11 0z" fill="#33231f"/><path d="M-1 3q2 2 4 0M6 3q2 2 4 0" stroke="#33231f" stroke-width="1.600" fill="none"/><path d="M2 8q2.500 2.500 5 0" stroke="#9c5f45" stroke-width="1.600" fill="none"/><path d="M-9-10q8-9 19-2l-1 4q-9-5-17 1z" fill="#fff"/></g>${foam}</g><g class="duck" transform="translate(${dx} ${dy})"><ellipse rx="7" ry="4.500" fill="#ffd93b"/><circle cx="4" cy="-6" r="4" fill="#ffd93b"/><path d="M7-6l5 1-5 2z" fill="#ff8a3c"/><circle cx="5" cy="-7" r=".9" fill="#15161c"/></g>${steam(X + 24, Y - 14)}</g>`; };
    const tub = (x, y, w, d) => shadow(x, y, w + .3, d + .3) + box(x, y, 0, w, d, 17, '#fff') + flat(x + .2, y + .2, w - .4, d - .4, '#7fd0ea', '', 17) + [[.35, .4], [.6, .55], [.75, .35]].map(([a, b]) => { const [X, Y] = at(x + w * a, y + d * b, 18); return `<circle cx="${X}" cy="${Y}" r="6" fill="#fff" opacity=".9"/>`; }).join('') + soak(x, y, w, d);
    const closet = (x, y, w, metal) => { const n = Math.floor(w / .36) - 1, cloth = ['#ffc93b', '#c8303f', '#4b86c9', '#2f7f79', '#23262f', '#f4f1ea', '#8a6fb0', '#e8703a', '#3fa66a'], shirt = (c, q) => `<path d="M0 0l5-3h4l5 3 3 11-4 1-1-4v${q}H2V8l-1 4-4-1z" fill="${c}"/><path d="M5-3l2 4 2-4" fill="none" stroke="#0005" stroke-width="1.200"/>`;
      return shadow(x + .1, y + .15, w, 1.1) + box(x + .15, y + .15, 0, w - .3, .75, 5, '#b98a5c') + Array.from({ length: Math.floor(w / .75) }, (_, i) => box(x + .35 + i * .72, y + .35, 5, .22, .42, 3, cloth[(i * 2 + 1) % 9]) + box(x + .62 + i * .72, y + .35, 5, .22, .42, 3, cloth[(i * 2 + 1) % 9])).join('') + box(x + .15, y + .45, 0, .1, .1, 46, metal) + Array.from({ length: n }, (_, i) => faceY(x + .32 + i * .36, y + .5, 42, shirt(cloth[i % 9], 20 + i % 3 * 3))).join('') + box(x + w - .25, y + .45, 0, .1, .1, 46, metal) + box(x + .15, y + .45, 45, w - .3, .1, 2.500, metal)
        + flat(x + w / 2 - .75, y + 1.55, 1.5, 1.3, c.cover, 'opacity=".55"') + shadow(x + .3, y + 1.9, .9, .9) + box(x + .3, y + 1.8, 0, .75, .75, 9, I.shade(c.cover, 1.25)); };
    // A low white fence between the house and the garage
    const fence = (a, b) => box(a, 12.5, 12, b - a, .06, 3, '#f4f1ea') + box(a, 12.5, 5, b - a, .06, 3, '#f4f1ea') + Array.from({ length: Math.round((b - a) / .45) + 1 }, (_, i) => box(a + (b - a - .12) * i / Math.round((b - a) / .45), 12.52, 0, .12, .08, 19, '#ffffff')).join('');
    // Outside, five steps down: the garage, with everything you own standing in it
    const yard = own => { const G = -30, has = own ? own.split(',') : [], CAR = [['hyper', 1.9], ['sports', 5.1], ['hatch', 8.4]], TWO = [['zapp', .95], ['moped', 2.6], ['bike', 4.35], ['racer', 8.9]], mark = (x, y, w, d) => poly([at(x, y, G), at(x, y + d, G), at(x + w, y + d, G), at(x + w, y, G)], 'none', 'stroke="#ffd93b" stroke-width="2.200"'), put = ([id, x], y, k) => { if (!has.includes(id)) return ''; const [X, Y] = at(x, y, G); return `<g transform="translate(${f1(X)} ${f1(Y)}) scale(${k}) translate(0 -205)">${Town.rideArt(id)}</g>`; };
      const lampPost = (x, y) => { const [X, Y] = at(x, y, G); return `<ellipse cx="${X}" cy="${Y + 2}" rx="42" ry="20" fill="#ffe9a6" opacity=".16"/><path d="M${X} ${Y}v-62h11" fill="none" stroke="#23262f" stroke-width="4"/><path d="M${X + 5} ${Y - 63}h13v5h-13z" fill="#fff1c4"/>`; };
      return TWO.map(v => mark(v[1] - .7, 12.95, 1.4, 1.75)).join('') + CAR.map(v => mark(v[1] - 1.5, 15.35, 3, 2.4)).join('') + lampPost(.15, 12.9)
        + [0, 1, 2, 3, 4].map(i => box(5.5, 12.6 + i * .4, G, 1.4, .4, 25 - i * 5, '#d9d3c6')).join('') + poly([at(5.45, 12.6, 18), at(5.45, 14.6, -12)], 'none', 'stroke="#f4f1ea" stroke-width="2.500"') + poly([at(5.45, 14.6, -12), at(5.45, 14.6, G)], 'none', 'stroke="#f4f1ea" stroke-width="2.500"')
        + TWO.map(v => put(v, 14.4, .72)).join('') + poly([at(6.95, 12.6, 18), at(6.95, 14.6, -12)], 'none', 'stroke="#f4f1ea" stroke-width="2.500"') + poly([at(6.95, 14.6, -12), at(6.95, 14.6, G)], 'none', 'stroke="#f4f1ea" stroke-width="2.500"')
        + CAR.map(v => put(v, 17.2, .84)).join('') + Array.from({ length: 20 }, (_, i) => poly([at(.1 + i * .51, 18.4, G), at(.36 + i * .51, 18.4, G), at(.61 + i * .51, 18.1, G), at(.35 + i * .51, 18.1, G)], i % 2 ? '#23262f' : '#ffd93b')).join('') + lampPost(10.2, 17.9); };
    const glass = (a, b) => poly([a, b].map(p => at(...p)).concat([b, a].map(p => at(...p, 24))), '#cdeefa', 'opacity=".38"') + poly([at(...a, 24), at(...b, 24)], 'none', 'stroke="#fff" stroke-width="3"');
    const lounger = (x, y, col) => shadow(x, y, 1.2, 2.5) + box(x, y, 0, 1, 2.3, 8, '#fff') + box(x + .08, y + .5, 8, .84, 1.7, 3, col) + box(x + .08, y + .1, 8, .84, .4, 15, col);
    if (k === 2) return cook(8.2, .1, 2.5) + box(8.2, 0, 66, 2.5, .6, 20, '#f3ecdc') + fridge(10.75, .1, '#e0604a') + stool(8.7, 3, '#ffc93b') + table(9.5, 2.7, 1.5, 1.4, '#e2c49a') + stool(11.15, 3.2, '#ffc93b') + low(0, 8, 2.9, .15) + basin(8.3) + loo(9.8) + tub(2.2, 9.5, 2, 1.5) + low(4.4, 8.5, .15, 2.7) + closet(5.5, 8, 3.8, '#8a6544');
    if (k === 3) return tv(8.8) + flat(8.6, 2, 3.8, 3, '#ffd98a') + table(9.7, 2.9, 1.6, .9, '#ffffff') + sofa(8.8, 4.4, 3.6, '#3a86c8') + plant(12.4, 7.2, 1)
      + glass([13, 0], [16.4, 0]) + lounger(13.4, .5, '#ffc93b') + lounger(14.9, .5, '#ffc93b') + plant(15.8, 4.6, .9) + plant(13.6, 5.7, .8) + glass([16.4, 0], [16.4, 6.4]) + glass([13, 6.4], [16.4, 6.4])
      + low(0, 8, 3, .15) + basin(8.35) + loo(10) + tub(2, 9.7, 2.5, 1.6) + low(4.9, 8.4, .15, 3.2) + fridge(5.3, 9.3, '#dfe6ec') + cook(6.6, 9.3, 2.1) + low(9, 8.5, .15, 3.1) + closet(10.1, 8, 4.2, '#c9d1d8');
    return tv(8.6) + box(12.5, 0, 0, 2.7, .8, 30, '#5a3420') + faceY(12.5, .1, 84, `<rect width="64" height="50" fill="#241a35"/><path d="M0 24h64M0 48h64" stroke="#c9a24a" stroke-width="3"/>${[4, 13, 22, 31, 40, 49].map((x, i) => `<path d="M${x} 22V11l2-5h3l2 5v11zM${x + 1} 46V34l2-5h3l2 5v12z" fill="${['#58b983', '#e0524a', '#ffc93b', '#8fc3e0'][i % 4]}"/>`).join('')}`) + box(12.4, 0, 30, 2.9, 1, 3, '#c9a24a')
      + flat(8.4, 2, 3.8, 3, '#7a2f52') + flat(8.6, 2.2, 3.4, 2.6, 'none', 'stroke="#c9a24a" stroke-width="2"') + table(9.4, 2.9, 1.7, .9, '#c9a24a') + sofa(8.5, 4.4, 3.6, '#f1e7da')
      + glass([15.4, 0], [18.4, 0]) + lounger(15.7, .4, '#c9a24a') + lounger(17.1, .4, '#c9a24a') + plant(16, 7.3, .9) + plant(17.9, 5.6, .8) + glass([18.4, 0], [18.4, 8])
      + shadow(12.6, 4.2, 2.6, 2.1) + box(12.8, 4.3, 0, .2, .2, 16, '#15161c') + box(14.4, 4.3, 0, .2, .2, 16, '#15161c') + box(12.8, 5.5, 0, .2, .2, 16, '#15161c') + box(14.4, 5.5, 0, .2, .2, 16, '#15161c') + box(12.6, 4.1, 16, 2.2, 1.7, 10, '#23202e') + flat(12.7, 5.45, 2, .32, '#fff', '', 26) + poly([at(12.6, 4.1, 27), at(14.8, 4.1, 27), at(14.8, 4.4, 58), at(12.6, 4.4, 58)], '#322d42', 'stroke="#c9a24a" stroke-width="1.500"') + stool(13.4, 6.2, '#7a2f52')
      + low(0, 8, 3.6, .15) + basin(8.4) + loo(10.2) + tub(2, 10, 2.8, 2) + low(5.3, 8.6, .15, 4)
      // the garage: a floor for one car at a time, the lift brings the others up
      + low(6.95, 10.7, .15, 1.9) + closet(7.2, 8, 4.4, '#c9a24a') + low(11.7, 8.6, .15, 4)
      + shadow(9.5, 10.3, 1.9, 1.2) + box(9.4, 10.2, 0, 1.7, 1, 15, '#8a5a3c') + flat(9.4, 10.2, 1.7, 1, '#f3e6d0', 'stroke="#c9a24a" stroke-width="1.500"', 15) + box(9.6, 10.4, 15, .5, .35, 7, '#c8303f') + box(10.4, 10.5, 15, .4, .4, 4, '#ffd23f')
      // the pool
      + flat(12.7, 8.8, 5.2, 3.3, '#f6efe6') + flat(13, 9.1, 4.6, 2.7, '#2fb4dc') + flat(13, 9.1, 4.6, .5, '#1f8fb8') + flat(13, 9.1, .5, 2.7, '#1f8fb8') + Array.from({ length: 5 }, (_, i) => { const [X, Y] = at(14 + i * .7, 10.1 + i % 3 * .55); return `<path d="M${X - 9} ${Y}q4-4 9 0t9 0" fill="none" stroke="#bff0ff" stroke-width="2"/>`; }).join('') + plant(12.3, 12, .8) + glass([18.4, 8], [18.4, 12.6]) + glass([11.8, 12.6], [18.4, 12.6])
      + fence(0, 5.4) + fence(7, 11.8) + yard(car);
  }
  let shown = '', FULL = view(0);
  const NEAR = [118, 56, 272, 182];
  let near = null, gone = null, frame = 0, end = 0;
  const mark = () => { const r = scene.box().getBoundingClientRect(); gone = r.height ? { top: r.top, h: r.height } : null; }; // where the room was before the page changes
  function zoom(on) { // at the computer the camera moves in, and it glides both ways
    const el = scene.box(), svg = el.querySelector('svg');
    el.classList.toggle('using', on); el.classList.toggle('tired', on && shown[0] === '0');
    if (near === on) return;
    const from = svg.getAttribute('viewBox').split(' ').map(Number), to = on ? NEAR : FULL, jump = near === null || !gone || matchMedia('(prefers-reduced-motion: reduce)').matches;
    near = on; svg.setAttribute('preserveAspectRatio', 'xMidYMid slice'); cancelAnimationFrame(frame); clearTimeout(end); svg.style.height = el.style.transform = '';
    const stop = () => { cancelAnimationFrame(frame); clearTimeout(end); svg.setAttribute('viewBox', to.join(' ')); svg.style.height = el.style.transform = ''; };
    if (jump) return stop();
    const r = svg.getBoundingClientRect(), up = gone.top - r.top, h0 = gone.h; gone = null;
    let last = 0, run = 0; const step = now => { run += last ? Math.min(30, now - last) : 0; last = now; const p = Math.min(1, run / 650), k = p * p * (3 - 2 * p); // a slow frame never becomes a jump
      if (p >= 1) return stop();
      svg.setAttribute('viewBox', from.map((v, i) => v + (to[i] - v) * k).join(' ')); svg.style.height = h0 + (r.height - h0) * k + 'px'; el.style.transform = `translateY(${up * (1 - k)}px)`; frame = requestAnimationFrame(step); };
    svg.setAttribute('viewBox', from.join(' ')); svg.style.height = h0 + 'px'; el.style.transform = `translateY(${up}px)`; frame = requestAnimationFrame(step); end = setTimeout(stop, 2500);
  }
  function draw({ words, alert, trend, look, night, using, shut, nopower, car = '' }) { // words come from ui.js, already in the right language
    const el = scene.box();
    if (look + ' ' + night + ' ' + car !== shown) {
      shown = look + ' ' + night + ' ' + car; FULL = view(look);
      const things = HOME[look] ? HOME[look].things : {}, pct = ([x, y, w, h]) => `left:${(x - FULL[0]) / FULL[2] * 100}%;top:${(y - FULL[1]) / FULL[3] * 100}%;width:${w / FULL[2] * 100}%;height:${h / FULL[3] * 100}%`;
      for (const x in PLACE) if (!['mid', 'bed', 'door', 'pc'].includes(x)) delete PLACE[x];
      for (const x in XY) if (!['mid', 'bed', 'door', 'pc'].includes(x)) delete XY[x];
      if (HOME[look] && HOME[look].eat) { PLACE.eat = at(...HOME[look].eat); XY.eat = HOME[look].eat; }
      for (const x in SEAT[look] || {}) PLACE[x + '-seat'] = at(...SEAT[look][x]);
      for (const x in things) { PLACE[x] = at(...things[x][0]); XY[x] = things[x][0].slice(0, 2); }
      FLOOR = [[0, 0, 8, 8], ...(HOME[look] ? HOME[look].rooms : [])]; SOLID = [];
      const fixed = HOME[look] ? { bed: area(.1, 3.7, 3.2, 3.9, 30), door: area(1, 0, 1.8, .4, 80), pc: area(4.4, .2, 3.4, 2, 62) } : {};
      el.innerHTML = art(look, 'r-', night, look === 4 ? car : '') + ['bed', 'door', 'pc'].map(x => `<button type="button" class="spot ${x}" data-act="use-${x}"${fixed[x] ? ` style="${pct(fixed[x])}"` : ''}><span></span></button>`).join('') + Object.keys(things).map(x => `<button type="button" class="spot thing" data-act="use-thing" data-to="${x}" style="${pct(area(...things[x][1]))}"><span></span></button>`).join('') + '<button type="button" class="spot out" data-act="leave-pc"><span></span></button>';
      WALLS = [...SOLID, ...(look === 4 ? [[13, 9.1, 4.6, 2.7], [5.38, 12.6, .05, 2], [7, 12.6, .05, 2]] : [])]; SOLID = null;
      near = null;
      scene.put(PLACE[scene.at] ? scene.at : 'mid');
    }
    for (const b of el.querySelectorAll('.thing')) b.firstChild.textContent = words[b.dataset.to];
    for (const x of ['bed', 'door', 'pc', 'out']) el.querySelector('.spot.' + x + ' span').textContent = words[x];
    zoom(using);
    el.classList.toggle('alerted', alert);
    el.classList.toggle('falling', trend < 0); el.classList.toggle('flat', !!shut); el.classList.toggle('nopower', !!nopower);
  }
  function sleep(done) {
    scene.walk('bed', () => {
      scene.box().classList.add('sleeping');
      scene.wait(900, () => { scene.box().classList.remove('sleeping', 'left'); scene.put('mid'); done(); });
    });
  }
  // Object.assign would freeze the live "busy" and "at" values, so the extras are added one by one.
  // Cook, then sit down and eat. Or lie in the bath. say(step) puts words on the screen. A tap skips a step.
  const pose = (name, ms, done) => { const el = scene.box(); el.classList.remove('left'); el.classList.add('posing', name); el.classList.toggle('behind', shown[0] === '3' && ['cooking', 'eating'].includes(name)); scene.wait(ms, () => { el.classList.remove('posing', 'behind', name); done(); }, true); };
  scene.use = (thing, say) => scene.walk(thing, () => {
    if (thing === 'bath') { say(0); return pose('bathing', 4200, () => {}); }
    const name = { tv: 'watching', bar: 'drinking', piano: 'playing', pool: 'swimming' }[thing];
    if (name) { // sit down first, stand up after
      say(0); const seat = thing + '-seat'; if (PLACE[seat]) scene.put(seat);
      return pose(name, name === 'swimming' ? 6400 : 5000, () => scene.put(thing));
    }
    if (thing !== 'cook') return say(0);
    say(1);
    pose('cooking', 2800, () => { const eat = () => { say(0); pose('eating', 3600, () => {}); }; PLACE.eat ? scene.walk('eat', eat) : eat(); });
  });
  scene.way = (a, b) => [XY[a], XY[b]].every(Boolean) ? [PLACE[a], ...way(a, b), PLACE[b]] : null; scene.spots = () => Object.keys(XY); scene.walls = () => WALLS;
  scene.draw = draw; scene.zoom = zoom; scene.mark = mark; scene.sleep = sleep;
  scene.picture = look => art(look, 'p' + look + '-'); scene.lent = (look, night) => art(look, 's-', night); scene.frame = view;
  return scene;
})();

/* Inside the small shops (the bank is in world.js). Each has a door and two things to use: a on the left, b on the right. */
const Shop = (function () {
  const I = Iso(200, 108, 24), { at, poly, box, flat, shadow, faceY, faceX, shade, front } = I;
  const scene = Scene('shop', { door: at(1.9, 1.2), a: at(4.1, 5.2), b: at(5.9, 3.3), c: at(5.2, 6), l: at(1.3, 6.6) }, 'door', 8);
  const FONT = 'font-family="system-ui, sans-serif" font-weight="800" text-anchor="middle"';
  // Other people are the same drawing in other clothes, and never do the walking animation.
  const npc = (x, y, shirt, hair, more = '', flip = false) => { const [X, Y] = at(x, y);
    const body = PERSON.replace(/class="[^"]*"/g, '').replace(/#ffc93b/g, shirt).replace(/#e5a81c/g, shade(shirt, .82)).replace(/#dba514/g, shade(shirt, .72)).replace(/#ffd766/g, shade(shirt, 1.12)).replace(/#33231f/g, hair).replace(/#6b4a3e/g, shade(hair, 1.4));
    return `<g transform="translate(${X} ${Y}) scale(${flip ? -.78 : .78} .78) translate(0 -204)">${body}${more}</g>`; };
  const plant = (x, y) => { const [X, Y] = at(x, y); return shadow(x - .3, y - .3, .9, .9) + `<g transform="translate(${X} ${Y})"><path d="M-8-12h16l-2 14q-6 3-12 0z" fill="#e8dcc6"/><path d="M0-12q-18-6-16-24 12 4 16 20-2-22 6-32 8 14-3 32 5-13 16-14 0 14-19 18z" fill="#3d9a68"/><path d="M0-12q-2-22 6-36 8 14-3 32z" fill="#58b983"/></g>`; };
  // Two steel doors. own: a lift that does not open with the street door
  const lift = (w, h, n, own) => { const p = w / 2, leaf = (k, x) => `<g class="leaf ${k}${own ? ' lf' : ''}" style="--go:${k === 'l' ? -p + 2 : p - 2}px"><rect x="${x}" width="${p}" height="${h}" fill="${k === 'l' ? '#c3cbd6' : '#b3bcc9'}"/><path d="M${x + p * .35} 0v${h}M${x + p * .65} 0v${h}" stroke="#d8dee6" stroke-width="1.500"/></g>`;
    return `<rect x="-4" y="-16" width="${w + 8}" height="${h + 16}" fill="#3a4152"/><rect x="${p - 13}" y="-14" width="26" height="12" fill="#0a0d18"/><text x="${p}" y="-4" ${FONT} font-size="11" fill="#ffb84d">${n}</text><svg width="${w}" height="${h}" overflow="hidden"><rect width="${w}" height="${h}" fill="#7a5c3c"/><path d="M0 ${h * .55}h${w}" stroke="#d9b56a" stroke-width="3"/>${leaf('l', 0)}${leaf('r', p)}</svg><circle cx="${w + 9}" cy="${h * .5}" r="3" fill="#ffb84d"/>`; };
  // Uncle Croc: a crocodile in a dark suit, from the desk up. 0,0 is the middle of the desk edge
  const CROC = `<path d="M-52 22q-2-46 20-56l32-9 32 9q22 10 20 56z" fill="#20222c"/><path d="M-17-42L0-10l17-32z" fill="#f4f1ea"/><path d="M-6-34h12l3 8-9 30-9-30z" fill="#c9a24a"/><path d="M-32-34l15-10L-3 0l-11 8zM32-34l-15-10L3 0l11 8z" fill="#2c2f3c"/>
    <path d="M-22-48q-8-34 4-54l10-9 8 5 8-5 10 9q12 20 4 54-22 14-44 0z" fill="#3f8f4e"/><path d="M8-106l10 9q12 20 4 54-7 5-16 6 12-30 2-69z" fill="#33773f"/><g fill="#2c6a38"><circle cx="-9" cy="-92" r="2.400"/><circle cx="0" cy="-96" r="2.400"/><circle cx="9" cy="-92" r="2.400"/></g>
    <ellipse cx="-15" cy="-107" rx="10" ry="9" fill="#4ea55f"/><ellipse cx="15" cy="-107" rx="10" ry="9" fill="#3f8f4e"/><ellipse cx="-15" cy="-107" rx="6" ry="6.500" fill="#ffe27a"/><ellipse cx="15" cy="-107" rx="6" ry="6.500" fill="#ffe27a"/><path d="M-15-113v12M15-113v12" stroke="#15161c" stroke-width="3"/><path d="M-26-112l21 3M26-112l-21 3" stroke="#2c6a38" stroke-width="4" stroke-linecap="round"/>
    <path d="M-27-62q-4-22 14-26 13-4 26 0 18 4 14 26-3 20-27 21t-27-21z" fill="#58b36a"/><path d="M13-88q18 4 14 26-3 20-27 21 18-16 13-47z" fill="#469a57"/><ellipse cx="-9" cy="-80" rx="3" ry="2.200" fill="#22512c"/><ellipse cx="9" cy="-80" rx="3" ry="2.200" fill="#22512c"/><path d="M-25-60q25 14 50 0" fill="none" stroke="#22512c" stroke-width="2.600" stroke-linecap="round"/><path d="M-20-57.500l3 7 4-5 3 7 4-6 3 7 3-7 3 7 4-6 3 7 4-7 3 5 3-9" fill="#fff" stroke="#e5e0d2" stroke-width=".8"/><path d="M11-55l3 7 4-8z" fill="#f0b93a"/>`;
  function shell({ bg, left, right, floor, line, tiles, trim, door, up }) {
    const H = 100;
    let o = `<svg viewBox="0 0 400 312" aria-hidden="true"><defs><radialGradient id="s-lamp"><stop stop-color="#ffe2a8" stop-opacity=".5"/><stop offset="1" stop-color="#ffe2a8" stop-opacity="0"/></radialGradient></defs><rect x="-700" y="-700" width="1800" height="1712" fill="${bg}"/>`;
    o += box(0, 0, -9, 8, 8, 9, shade(floor, .8)) + flat(0, 0, 8, 8, floor);
    if (tiles) for (let i = 0; i < 8; i++) for (let j = i % 2; j < 8; j += 2) o += flat(i, j, 1, 1, line);
    else for (let y = 1; y < 8; y++) o += poly([at(0, y), at(8, y)], 'none', `stroke="${line}" stroke-width="1.400"`);
    o += poly([at(0, 8), at(0, 0), at(0, 0, H), at(0, 8, H)], left) + poly([at(0, 0), at(8, 0), at(8, 0, H), at(0, 0, H)], right);
    o += poly([at(0, 8), at(0, 0), at(0, 0, 32), at(0, 8, 32)], shade(trim, .85)) + poly([at(0, 0), at(8, 0), at(8, 0, 32), at(0, 0, 32)], trim);
    o += poly([at(0, 8, H), at(0, 0, H), at(8, 0, H), at(8, -.25, H), at(-.25, -.25, H), at(-.25, 8, H)], shade(right, 1.15));
    return o + faceY(1.1, 0, 76, up ? lift(38, 76, up) : front(38, 76, door));
  }
  const close = (x = 4, y = 3, size = .78) => { const [X, Y] = at(x, y, 60); return `<circle cx="${X}" cy="${Y}" r="120" fill="url(#s-lamp)"/><g class="who"><g transform="scale(${size}) translate(0 -204)">${HERO}</g></g></svg>`; };
  // Blinds let down halfway: the city stays in sight under them
  const blinds = (w, h, c = '#f7f1e3') => { const n = Math.round(h * .5 / 5); return `<rect width="${w}" height="${n * 5 + 2}" fill="${shade(c, .6)}" opacity=".5"/>` + Array.from({ length: n }, (_, i) => `<rect x="1" y="${i * 5 + 3}" width="${w - 2}" height="3.700" fill="${c}"/><path d="M1 ${i * 5 + 6.7}h${w - 2}" stroke="${shade(c, .78)}" stroke-width=".7"/>`).join('') + `<rect width="${w}" height="3.500" fill="${shade(c, .9)}"/><rect x="1" y="${n * 5 + 3}" width="${w - 2}" height="3" fill="${shade(c, .82)}"/>` + [.14, .5, .86].map(k => `<path d="M${(w * k).toFixed(1)} 3v${n * 5 + 1}" stroke="${shade(c, .7)}" stroke-width=".9"/>`).join('') + `<path d="M${w - 5} 4v${n * 5 + 13}" stroke="${shade(c, .7)}" stroke-width="1"/><circle cx="${w - 5}" cy="${n * 5 + 18}" r="1.800" fill="${shade(c, .7)}"/>`; };
  /* The four members of the club, in the order of C.hall: suit, hair, and what they wear on it */
  const MEMBERS = [{ c: '#22304f', h: '#d8d4cc', tie: '#c9a24a' }, { c: '#6d1f3a', h: '#2a1c18', bow: '#15161c' }, { c: '#5a4630', h: '#8a8178', tie: '#2f7d4f' }, { c: '#1d1f28', h: '#33231f', bow: '#e9e4d8' }];
  const suited = ({ c, h, tie, bow, vest }) => World.paint(vest ? '#f4f1ea' : c, h).replace(/#2b3350/g, '#14151c').replace(/#3a4570/g, '#1d1f29').replace(/#f0ead6/g, '#08080b').replace(/(rx="2\.200" ry="3\.200" fill=")#\w+/g, '$1#241a17') + (vest ? `<path d="M-17 146l9 0 8 20 8-20 9 0 1 40h-36z" fill="${c}"/>` : `<path d="M-9 146l9 24 9-24z" fill="#fbfaf6"/><path d="M-10 146l10 26-6 3-8-24zM10 146L0 172l6 3 8-24z" fill="#0003"/>`) + (bow ? `<path d="M-7 147l7 3.500 7-3.500v8l-7-3.500-7 3.500z" fill="${bow}"/>` : `<path d="M-2.500 148h5l-1 4 2 13-3.500 5-3.500-5 2-13z" fill="${tie}"/>`);
  // sit: the seat in front is drawn after him and hides the legs
  const club = (x, y, m, { sit, flip, drink } = {}) => { const [X, Y] = at(x, y), k = .74; return (sit ? '' : shadow(x - .35, y - .35, .8, .8)) + `<g transform="translate(${X} ${Y + (sit ? 5 : 0)}) scale(${flip ? -k : k} ${k}) translate(0 -204)">${suited(m)}${drink ? '<path d="M15 160h9l-1 9h-7z" fill="#fff" opacity=".5"/><path d="M15.500 164h8l-.6 5h-6.800z" fill="#e09a35"/>' : ''}</g>`; };
  const chandelier = () => { const [X] = at(4, 4), Y = 34; return `<g class="chand" transform="translate(${X} ${Y})"><circle cy="2" r="56" fill="url(#s-lamp)"/><path d="M0-60V-8" stroke="#d3a94f" stroke-width="1.800"/><path d="M-27 4q27 13 54 0M-17-6q17 8 34 0" fill="none" stroke="#d3a94f" stroke-width="2.400"/>${[-27, -14, 0, 14, 27].map((x, k) => `<rect x="${x - 1.4}" y="${[-3, 1, 2.5, 1, -3][k]}" width="2.800" height="7" fill="#fff6e0"/><path d="M${x} ${[-9, -5, -3.500, -5, -9][k]}q2.600 3.200 0 5.600-2.600-2.400 0-5.600z" fill="#ffc04a"/>`).join('')}${[-22, -11, 0, 11, 22].map((x, k) => `<path d="M${x} ${[8, 11, 12, 11, 8][k]}v4" stroke="#fff" opacity=".6"/><path d="M${x} ${[12, 15, 16, 15, 12][k]}l1.800 3-1.800 3-1.800-3z" fill="#dff1ff"/>`).join('')}</g>`; };
  const ART = {
    cafe() {
      let o = shell({ bg: '#3b2a30', left: '#dcebdc', right: '#eef5e6', floor: '#f1e8d4', line: '#7fb39a', tiles: true, trim: '#2f8a63', door: '#a8433a' });
      const menu = (x, c) => `<rect x="${x}" width="17" height="46" fill="${c}"/><path d="M${x + 4} 6h9M${x + 4} 12h9M${x + 4} 18h9M${x + 4} 24h9M${x + 4} 30h9M${x + 4} 36h6" stroke="#3b2a30" stroke-width="2"/>`;
      o += faceX(0, 6.8, 92, menu(0, '#ffe3a0') + menu(22, '#fff') + menu(44, '#ffc2b0') + menu(66, '#fff') + menu(88, '#ffe3a0'));
      o += faceY(3.6, 0, 92, '<rect width="94" height="24" fill="#c8303f"/><path d="M8 7h16v7q0 5-5 5h-6q-5 0-5-5zM24 9h5v6h-5" fill="none" stroke="#fff" stroke-width="2.400"/><text x="61" y="18.500" font-family="system-ui, sans-serif" font-weight="800" font-size="18" text-anchor="middle" fill="#ffe3a0">BRD</text>');
      o += npc(6.4, .95, '#f6f1e6', '#4a4a52', '<path d="M-9 156h18v20h-18z" fill="#c8d6e8"/>', true);
      o += shadow(4.6, 1.6, 3.4, 1.4) + box(4.6, 1.4, 0, 3, 1, 27, '#c4563a') + box(4.5, 1.3, 27, 3.2, 1.2, 4, '#e9edf0') + box(4.7, 1.45, 31, .8, .75, 22, '#b9c3cc') + box(4.8, 1.55, 53, .6, .55, 4, '#8f9aa6') + box(7.1, 1.6, 31, .35, .35, 7, '#fff') + box(6.6, 1.8, 31, .35, .35, 7, '#fff');
      // booths: one regular customer
      o += shadow(.4, 3, 2.8, 4.6) + box(.3, 2.7, 0, 2.5, .8, 14, '#2f8a63') + box(.3, 2.6, 14, 2.5, .25, 20, '#267552') + npc(1.4, 3.9, '#8a6fb0', '#d8d4cc') + box(.4, 4.5, 0, 2.3, 1.2, 22, '#8a6544') + box(.3, 4.4, 22, 2.5, 1.4, 3, '#f6efdc') + box(1.8, 4.8, 25, .35, .35, 6, '#fff') + flat(.7, 4.8, .8, .6, '#e0a850', '', 26);
      o += box(.3, 6.5, 0, 2.5, .8, 14, '#2f8a63') + box(.3, 7.2, 14, 2.5, .25, 18, '#267552');
      return o + close();
    },
    // Ground floor: the listing hall. A ring of prices under the ceiling, the bell on its stage, Vivian at the desk
    exch() {
      const man = World.folk(I), tick = ['#2fe08f', '#2fe08f', '#ff5a63', '#2fe08f', '#ff5a63', '#2fe08f'];
      let o = shell({ bg: '#070b18', left: '#141d38', right: '#1a2546', floor: '#e6e9f0', line: '#d3d8e4', tiles: true, trim: '#0f1730', door: '#59c8ff' });
      const row = (x, y, w, k) => `<path d="M${x} ${y}h${w * .3}" stroke="#aebbe0" stroke-width="2.600"/><path d="M${x + w * .42} ${y}l3-3 3 2 4-5 3 3 4-4" transform="translate(0 2)" fill="none" stroke="${tick[k % 6]}" stroke-width="1.600"/><path d="M${x + w * .76} ${y}h${w * .22}" stroke="${tick[k % 6]}" stroke-width="2.600"/>`;
      // the wall of listed funds, and the lift
      o += faceX(0, 5.5, 96, `<rect width="126" height="66" fill="#050812"/><rect x="1.200" y="1.200" width="123.600" height="63.600" fill="none" stroke="#c9a24a" stroke-width="2.400"/>${Array.from({ length: 6 }, (_, r) => row(7, 11 + r * 9.200, 50, r) + row(68, 11 + r * 9.200, 50, r + 2)).join('')}<path d="M62.500 6v54" stroke="#26315a" stroke-width="1.400"/>`) + faceX(0, 7.6, 74, lift(40, 74, 1, true));
      o += faceY(3.5, 0, 96, `<rect width="104" height="30" fill="#c9a24a"/><rect x="2" y="2" width="100" height="26" fill="#0a1024"/><path d="M9 21l7-9 6 5 8-11" fill="none" stroke="#2fe08f" stroke-width="3"/><text x="66" y="21" ${FONT} font-size="18" fill="#ffe3a0">IPO</text>`);
      [2.95, 7.55].forEach(x => { o += faceY(x, 0, 99, '<rect width="9" height="99" fill="#c9a24a"/><rect x="2.500" width="4" height="99" fill="#e6c878"/>'); });
      // Vivian behind the marble desk
      const [vx, vy] = at(6.2, .95), viv = ['#8a4fd0', '#7a46b9', '#7342ae', '#965edb'];
      o += `<g class="is-f" transform="translate(${vx} ${vy}) scale(.78) translate(0 -204)" style="--wa:${viv[0]};--wb:${viv[1]};--wc:${viv[2]};--wd:${viv[3]};--wk:#2a2140;--wl:#33284d">${dressed(['suit', 'specs']).replace(/class="(leg|arm) [ab]"/g, '')}</g>`;
      o += shadow(4.6, 1.5, 3.4, 1.4) + box(4.6, 1.35, 0, 3.1, 1.05, 24, '#f3f1ec') + faceY(4.75, 2.4, 20, '<path d="M0 3h70M0 12h70" stroke="#c9a24a" stroke-width="2"/>') + box(4.5, 1.25, 24, 3.3, 1.25, 3, '#c9a24a') + box(4.85, 1.45, 27, .9, .12, 15, '#0a1024') + flat(6.2, 1.6, .8, .6, '#fff', '', 27) + box(7.25, 1.55, 27, .3, .3, 9, '#ff9ac0');
      // red carpet from the door to the stage
      o += poly([at(1.35, .3), at(2.5, .3), at(3.1, 3.5), at(1.95, 3.9)], '#a81f34') + poly([at(1.95, 3.9), at(3.1, 3.5), at(5.3, 4.9), at(4.5, 5.9)], '#a81f34');
      const [bx, by] = at(6.35, 6.05), disc = (z, rx, c, e) => `<ellipse cx="${bx}" cy="${by - z + 5}" rx="${rx}" ry="${rx / 2}" fill="${e}"/><ellipse cx="${bx}" cy="${by - z}" rx="${rx}" ry="${rx / 2}" fill="${c}"/>`;
      o += `<ellipse cx="${bx}" cy="${by + 8}" rx="62" ry="31" fill="#120c1c" opacity=".22"/>` + disc(2, 56, '#26325c', '#141b36') + disc(8, 44, '#2f3d70', '#c9a24a') + `<g transform="translate(${bx} ${by - 9})"><path d="M-26 0v-66M26 0v-66" stroke="#8a6420" stroke-width="5"/><path d="M-31-66h62" stroke="#c9a24a" stroke-width="6" stroke-linecap="round"/><path d="M-19-18q3-9 4-22 2-18 15-18t15 18q1 13 4 22z" fill="#f0b93a"/><path d="M-19-18q3-9 4-22 2-18 15-18-9 5-10 20-1 12-2 20z" fill="#ffe08a"/><path d="M-23-18h46v5h-46z" fill="#c98a1a"/><circle cy="-10" r="4.500" fill="#8a5a10"/></g>`;
      // people of the press
      o += man(1.1, 3.4, '#2b2f45', '#5a3420', { size: .72, extra: '<path d="M8 150h16v11H8z" fill="#15161c"/><circle cx="20" cy="155.500" r="4" fill="#59f0ff"/>' }) + man(1.2, 5, '#c8303f', '#1c1826', { size: .72 }) + man(3.4, 7.1, '#3d6a58', '#8a8178', { size: .72, extra: '<path d="M8 150h16v11H8z" fill="#15161c"/><circle cx="20" cy="155.500" r="4" fill="#59f0ff"/>' });
      return o + close();
    },
    // Second floor: the round table. Your partners sit around the light, the city lies behind them, and the last chair is yours
    exch2(night) {
      const man = World.folk(I), g1 = '#1fae6b', r1 = '#e5484d', ink = '#1d2433';
      let o = shell({ bg: '#1b2230', left: '#e9edf2', right: '#f4f6f9', floor: '#8d97a6', line: '#828c9c', tiles: true, trim: '#c3cad4', up: 2 });
      // the whole left side is glass: the city in the morning
      const tower = (x, w, h, c) => `<rect x="${x}" y="${84 - h}" width="${w}" height="${h}" fill="${c}"/>` + Array.from({ length: Math.floor(h / 8) }, (_, i) => `<path d="M${x + 3} ${84 - h + 6 + i * 8}h${w - 6}" stroke="${night ? '#ffd98a' : '#fff'}" stroke-width="${night ? 2 : 1.6}" ${night ? `stroke-dasharray="3 3" stroke-dashoffset="${i * 2}"` : ''} opacity="${night ? .8 : .5}"/>`).join(''), dim = c => night ? { '#a9c3d9': '#2b3568', '#86a8c6': '#38447e', '#b5cbdd': '#2f3a70', '#7499bb': '#414e8c' }[c] : c;
      o += faceX(0, 7.95, 97, `<svg width="188" height="84"><defs><linearGradient id="s-day" x2="0" y2="1"><stop stop-color="${night ? '#141c4a' : '#7db9e8'}"/><stop offset="1" stop-color="${night ? '#4a3f7a' : '#e4f2fb'}"/></linearGradient></defs><rect width="188" height="84" fill="url(#s-day)"/>${[[0, 20, 30, '#a9c3d9'], [16, 14, 52, '#86a8c6'], [34, 24, 26, '#b5cbdd'], [60, 15, 62, '#7499bb'], [79, 22, 36, '#a9c3d9'], [104, 13, 50, '#86a8c6'], [120, 24, 28, '#b5cbdd'], [146, 16, 64, '#7499bb'], [166, 24, 36, '#a9c3d9']].map(([x, w, h, c]) => tower(x, w, h, dim(c))).join('')}<path d="M0 84L46 0h20L20 84zM98 84L144 0h9l-46 84z" fill="#fff" opacity="${night ? .06 : .2}"/></svg>${blinds(188, 84)}${[0, 62, 124, 186].map(x => `<rect x="${x}" width="2.400" height="86" fill="#4b5566"/>`).join('')}<rect width="189" height="2.400" fill="#4b5566"/><rect y="83" width="189" height="4" fill="#4b5566"/>`);
      // your desk: one long top against the wall, four live screens over it and the big one above
      const scr = (x, w, d, c) => faceY(x, .75, 60, `<rect width="${w}" height="26" rx="1.500" fill="#10151f"/><rect x="2" y="2" width="${w - 4}" height="22" fill="#1a2231"/><path d="M4 9h${w - 8}M4 16h${w - 8}" stroke="#2f3a4e" stroke-width=".8"/><path d="${d}" fill="none" stroke="${c}" stroke-width="2.200" stroke-linejoin="round" stroke-linecap="round"/>`);
      o += faceY(3.3, 0, 100, `<rect width="110" height="31" rx="2" fill="#10151f"/><path d="M6 24L16 17 23 20 34 9 42 14 52 5 60 8" fill="none" stroke="#ffd93b" stroke-width="2.800" stroke-linejoin="round" stroke-linecap="round"/>${[[68, 5, 14, 10, g1, 1], [83, 5, 9, 10, r1, .9], [93, 5, 12, 10, g1, .55], [68, 16, 9, 10, r1, .55], [78, 16, 16, 10, g1, .8], [95, 16, 10, 10, r1, 1]].map(([x, y, w, h, c, a]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}" opacity="${a}"/>`).join('')}`);
      o += flat(2.9, 2.2, 4.7, 3.4, '#5f6b7d') + flat(3.05, 2.35, 4.4, 3.1, 'none', 'stroke="#76839a" stroke-width="1.400"');
      o += shadow(3.2, .5, 4.6, 1.5) + box(3.5, .6, 0, .25, 1, 25, ink) + box(7.1, .6, 0, .25, 1, 25, ink) + box(3.2, .35, 25, 4.4, 1.35, 3, '#fbfcfd');
      o += [3.9, 5, 6.1].map(x => box(x, .7, 28, .4, .12, 8, '#59657a')).join('') + scr(3.35, 25, 'M4 20l5-6 4 2 7-10', g1) + scr(4.45, 25, 'M4 8l5 4 4-2 7 10', r1) + scr(5.55, 25, 'M4 18l4-3 5 3 8-12', g1) + scr(6.65, 20, 'M4 16l4-6 3 4 5-8', '#ffd93b');
      o += flat(4.5, 1.05, 1, .32, '#2b3240', '', 28) + flat(5.7, 1.1, .25, .22, '#2b3240', '', 28) + flat(3.5, 1, .6, .4, '#fff', 'stroke="#d3dae3" stroke-width=".8"', 28) + box(6.6, 1.1, 28, .2, .2, 6, '#ffd93b');
      // the soft corner by the glass: a sofa, a low table, two colleagues in the middle of their own talk
      const sofa = '#3d4a60'; o += shadow(.5, 3.5, 1.5, 3.4) + box(.35, 3.4, 0, .45, 3.3, 24, '#33405a') + box(.35, 3.4, 0, 1.4, .35, 17, sofa) + box(.8, 3.75, 0, 1, 2.6, 11, '#4b5a74') + flat(.85, 3.8, .9, 1.2, '#5a6a87', '', 11) + flat(.85, 5.1, .9, 1.2, '#5a6a87', '', 11) + box(.35, 6.35, 0, 1.4, .35, 17, sofa) + box(.85, 4.1, 11, .3, .75, 9, '#ffd93b');
      o += shadow(2.3, 4.5, 1, 1.4) + box(2.4, 5.6, 0, .1, .1, 9, ink) + box(3, 5.6, 0, .1, .1, 9, ink) + box(3, 4.5, 0, .1, .1, 9, ink) + box(2.3, 4.4, 9, .9, 1.4, 2, '#fbfcfd') + flat(2.45, 4.6, .5, .5, '#ffd93b', '', 11) + box(2.75, 5.35, 11, .16, .16, 4, ink);
      const vest = '<path d="M-8 146l8 17 8-17z" fill="#dce8f5"/><path d="M0 163v24" stroke="#0004" stroke-width="2"/>', pass = '<path d="M-8 146l8 22 8-22" fill="none" stroke="#ffd93b" stroke-width="2.200"/><rect x="-5" y="167" width="10" height="12" rx="1.500" fill="#fff"/>';
      const mug = '<path d="M10 158h9l-1 9h-7z" fill="#fff"/>', tab = '<rect x="4" y="154" width="17" height="13" rx="1.500" fill="#10151f"/><path d="M7 163l4-4 3 2 4-4" fill="none" stroke="#3fe08f" stroke-width="1.600"/>';
      o += shadow(2.05, 6.75, .8, .8) + man(2.2, 6.9, '#33415c', '#6b4a2c', { size: .68, extra: vest + mug }) + shadow(3.75, 6.55, .8, .8) + man(3.9, 6.7, '#f2f4f7', '#2a2320', { size: .68, flip: true, extra: pass });
      // your assistant with the numbers of the morning
      o += man(7.1, 2.9, '#8fb8dc', '#4a2f22', { size: .68, flip: true, extra: tab }) + plant(.8, 1.1);
      return o + close(4, 3).replace('fill="url(#s-lamp)"', 'fill="none"');
    },
    // The basement nobody talks about: bricks, a green light, a crocodile in a suit and a steel door that stays shut
    exch0() {
      let o = shell({ bg: '#07100d', left: '#3b2524', right: '#4a2f2b', floor: '#3a3230', line: '#2c2625', trim: '#26201f', up: 'B' });
      const brick = (w, h) => Array.from({ length: Math.ceil(h / 9) }, (_, r) => `<path d="M0 ${r * 9}h${w}" stroke="#2a1918" stroke-width="1.300"/>` + Array.from({ length: Math.ceil(w / 22) }, (_, c) => `<path d="M${c * 22 + (r % 2 ? 11 : 0)} ${r * 9}v9" stroke="#2a1918" stroke-width="1.300"/>`).join('')).join('');
      o += faceX(0, 8, 99, `<svg width="190" height="66">${brick(190, 66)}</svg>`) + faceY(2.9, 0, 99, `<svg width="122" height="66">${brick(122, 66)}</svg>`);
      // the sign: a crocodile in green light
      const sign = 'M4 25q14-3 22-10 4-7 11-6 6 1 7 6 24-1 44 7 5 2 4 6H60l-5-4-5 4-5-4-5 4-5-4-5 4q-12 1-22 5z';
      o += faceY(3.5, 0, 95, `<g fill="none" stroke-linejoin="round"><path d="${sign}" stroke="#3dff9a" stroke-width="7" opacity=".22"/><path d="${sign}" stroke="#3dff9a" stroke-width="3"/><path d="${sign}" stroke="#e9fff3" stroke-width="1"/></g><circle cx="37" cy="14" r="2" fill="#e9fff3"/>`);
      // the war room: a steel door with a wheel
      o += faceX(0, 4.4, 80, '<rect width="62" height="80" fill="#59616e"/><rect x="4" y="4" width="54" height="76" fill="#87909e"/><path d="M4 4h54v76" fill="none" stroke="#aeb7c4" stroke-width="2"/><circle cx="31" cy="40" r="16" fill="#6c7583" stroke="#3b424e" stroke-width="3"/><path d="M31 22v36M13 40h36M18 27l26 26M44 27L18 53" stroke="#d3dae4" stroke-width="3.400" stroke-linecap="round"/><circle cx="31" cy="40" r="5" fill="#d3dae4"/><circle cx="50" cy="13" r="3.500" fill="#ff4a4a"/>');
      o += faceX(0, 7.4, 90, '<rect width="60" height="42" fill="#c9b48a"/><path d="M5 10l12-3 9 7 10-6 8 14 11 12" fill="none" stroke="#b3242f" stroke-width="3"/><path d="M49 26l7 9-10 1" fill="none" stroke="#b3242f" stroke-width="3"/><circle cx="26" cy="14" r="6" fill="none" stroke="#2a1918" stroke-width="2"/><path d="M8 34h22" stroke="#2a1918" stroke-width="2"/>');
      // the desk, and the one who sits behind it
      const [cx, cy] = at(6.3, 1.05); o += `<g transform="translate(${cx} ${cy - 24}) scale(.5)">${CROC}</g>`;
      o += shadow(4.7, 1.6, 3.2, 1.4) + box(4.7, 1.4, 0, 2.9, 1, 26, '#4a2c1c') + box(4.6, 1.3, 26, 3.1, 1.2, 3, '#7a4a2c') + flat(4.9, 1.5, 1.2, .8, '#1f6b4a', '', 29) + box(6.9, 1.6, 29, .3, .3, 5, '#ffd27a') + box(5.1, 1.7, 29, .5, .3, 5, '#f0b93a') + box(5.2, 1.7, 34, .5, .3, 3, '#f0b93a');
      // a card table with three empty chairs: nobody has come yet
      const chair = (x, y) => shadow(x, y, .7, .7) + box(x, y, 0, .6, .6, 13, '#2a1c18') + flat(x, y, .6, .6, '#5a3a2c', '', 13);
      o += flat(2.3, 3.1, 4.6, 4.2, '#1c3a2e') + flat(2.5, 3.3, 4.2, 3.8, 'none', 'stroke="#c9a24a" stroke-width="1.600"') + chair(3.4, 5.9) + chair(6.2, 4.4) + chair(5.8, 6.2);
      const [tx, ty] = at(4.8, 5.1, 22); o += shadow(4, 4.3, 1.7, 1.7) + box(4.7, 5, 0, .3, .3, 20, '#2a1c18') + `<ellipse cx="${tx}" cy="${ty + 4}" rx="35" ry="18" fill="#4a2c1c"/><ellipse cx="${tx}" cy="${ty}" rx="35" ry="18" fill="#7a4a2c"/><ellipse cx="${tx}" cy="${ty}" rx="30" ry="15" fill="#1f7a52"/><g stroke="#fff" stroke-width=".8"><ellipse cx="${tx - 10}" cy="${ty}" rx="5" ry="2.600" fill="#c8303f"/><ellipse cx="${tx - 10}" cy="${ty - 3}" rx="5" ry="2.600" fill="#c8303f"/><ellipse cx="${tx + 6}" cy="${ty + 4}" rx="5" ry="2.600" fill="#2f6fd8"/><ellipse cx="${tx + 10}" cy="${ty - 4}" rx="5" ry="2.600" fill="#f0b93a"/></g><circle cx="${tx}" cy="${ty - 14}" r="78" fill="#3dff9a" opacity=".07"/>`;
      return o + close(4, 3);
    },
    // Top floor: the Candle Club. Green walls, brass, a bar with light behind the bottles, leather, a grand piano, and the city far below
    exch3(night) {
      const gold = '#d3a94f', pale = '#f1d999', wood = '#4b2a1b', green = '#123a30', sit = MEMBERS;
      let o = shell({ bg: '#07090f', left: '#113029', right: green, floor: '#1a1920', line: '#232129', tiles: true, trim: wood, up: 3 });
      // thin lines of brass in the black marble
      o += [2, 4, 6].map(k => poly([at(k, 0), at(k, 8)], 'none', `stroke="${gold}" stroke-width=".7" opacity=".45"`) + poly([at(0, k), at(8, k)], 'none', `stroke="${gold}" stroke-width=".7" opacity=".45"`)).join('');
      // wooden panels below, a brass rail over them
      const panels = n => Array.from({ length: n }, (_, k) => `<rect x="${4 + k * 23.5}" y="5" width="18" height="21" fill="#5d3623" stroke="#7a4b30" stroke-width="1.200"/>`).join('');
      o += faceX(0, 8, 32, `<rect width="190" height="2.400" fill="${gold}"/>${panels(8)}`) + faceY(2.7, 0, 32, `<rect width="126" height="2.400" fill="${gold}"/>${panels(5)}`);
      // the window: the whole city, and heavy curtains
      const tower = (x, w, h, c) => `<rect x="${x}" y="${62 - h}" width="${w}" height="${h}" fill="${c}"/>` + Array.from({ length: Math.floor(h / 6) }, (_, r) => `<path d="M${x + 2} ${62 - h + 4 + r * 6}h${w - 4}" stroke="${night ? '#ffd98a' : '#fff'}" stroke-width="1.700" stroke-dasharray="2.400 2.800" stroke-dashoffset="${r * 2.3}" opacity="${night ? .95 : .5}"/>`).join('');
      const candle = (x, y, h, c) => `<path d="M${x + 3} ${y - 6}v${h + 11}" stroke="${c}" stroke-width="1.400"/><rect x="${x}" y="${y}" width="6" height="${h}" fill="${c}"/>`, T = night ? ['#1d2a52', '#26366a', '#304280'] : ['#8fb4cf', '#7aa3c4', '#a5c6db'];
      const drape = (x, w) => `<path d="M${x} 0h${w}v66h${-w}z" fill="#7a1828"/>${Array.from({ length: Math.round(w / 5) }, (_, k) => `<path d="M${x + 2.5 + k * 5} 0v66" stroke="#5a101d" stroke-width="1.800"/>`).join('')}<path d="M${x - 1} 44h${w + 2}v3.500h${-w - 2}z" fill="${gold}"/>`;
      o += faceX(0, 7.7, 95, `<svg width="152" height="66"><defs><linearGradient id="s-club" x2="0" y2="1"><stop stop-color="${night ? '#0a1440' : '#5d9fd0'}"/><stop offset="1" stop-color="${night ? '#46407e' : '#f3dfbd'}"/></linearGradient></defs><rect width="152" height="66" fill="url(#s-club)"/>${night ? '<circle cx="112" cy="13" r="5.500" fill="#fdf3cf"/>' + [[30, 9], [52, 16], [74, 7], [92, 20], [128, 9], [60, 24]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r=".9" fill="#fff"/>`).join('') : ''}${[[18, 13, 30, 0], [33, 11, 42, 1], [47, 15, 25, 0], [66, 12, 46, 2], [82, 14, 29, 0], [99, 11, 38, 1], [113, 14, 26, 0]].map(([x, w, h, k]) => tower(x, w, h, T[k])).join('')}${candle(60, 34, 24, '#2fd98a')}${candle(94, 30, 30, '#2fd98a')}${candle(127, 40, 18, '#ff5a50')}<path d="M0 62h152v4H0z" fill="${night ? '#0b1030' : '#6e8b94'}"/></svg><path d="M38 0v66M76 0v66M114 0v66" stroke="${gold}" stroke-width="1.600"/>${drape(0, 15)}${drape(137, 15)}<rect x="-3" y="-4" width="158" height="5" rx="1" fill="${gold}"/>`);
      // the bar: bottles in the light, and the sign of the house over them
      const jar = (x, y, c, k) => k % 3 === 0 ? `<path d="M${x} ${y}v-8q0-2 1.500-2.500v-3h2v3q1.500.500 1.500 2.500v8z" fill="${c}"/><path d="M${x + .8} ${y - 2}h3.400v-4h-3.400z" fill="#fff3d0" opacity=".8"/>` : k % 3 === 1 ? `<rect x="${x}" y="${y - 7}" width="5" height="7" fill="${c}"/><rect x="${x + 1.5}" y="${y - 12}" width="2" height="5" fill="${c}"/><rect x="${x}" y="${y - 5}" width="5" height="2.600" fill="#fff3d0" opacity=".8"/>` : `<circle cx="${x + 2.6}" cy="${y - 3.6}" r="3.600" fill="${c}"/><rect x="${x + 1.7}" y="${y - 11}" width="1.800" height="5" fill="${c}"/><circle cx="${x + 2.6}" cy="${y - 11.5}" r="1.500" fill="${gold}"/>`;
      const JAR = ['#c9772a', '#2f7d4f', '#e0a63a', '#8f2b34', '#d98f33', '#3f6fa8', '#b5561f'];
      o += faceY(3.75, 0, 98, `<defs><linearGradient id="s-bar" x2="0" y2="1"><stop stop-color="#ffdc8c"/><stop offset="1" stop-color="#e48f2e"/></linearGradient></defs><rect width="98" height="68" fill="${wood}"/><rect x="0" y="0" width="98" height="68" fill="none" stroke="${gold}" stroke-width="2.400"/><rect x="6" y="19" width="86" height="45" fill="url(#s-bar)"/>${[34, 49, 64].map((y, r) => `<rect x="6" y="${y}" width="86" height="1.800" fill="#5a3018"/>${Array.from({ length: 11 }, (_, k) => jar(8.5 + k * 7.7, y, JAR[(k * 3 + r * 2) % 7], k + r)).join('')}`).join('')}<path d="M34.700 19v45M63.300 19v45" stroke="#5a3018" stroke-width="2.200"/><g transform="translate(49 10)"><path d="M-7-7.500V8" stroke="#ffb3ab" stroke-width="1.200"/><rect x="-9.200" y="-4" width="4.400" height="8" fill="#ff5a50"/><path d="M7-8.500V8" stroke="#bfffe0" stroke-width="1.200"/><rect x="4.800" y="-6" width="4.400" height="11" fill="#2fd98a"/><path d="M-30 0h17M13 0h17" stroke="${gold}" stroke-width="1.600"/><circle r="1.600" fill="${gold}"/></g>`);
      // lamps on the walls
      const lamp = (g, x, y) => g(`<path d="M-4 0h8l-2 11h-4z" fill="#ffe9b0"/><path d="M0 11v5" stroke="${gold}" stroke-width="2.200"/><circle cx="0" cy="5" r="17" fill="#ffdf95" opacity=".22"/>`);
      o += lamp(t => faceY(3.25, 0, 74, t)) + lamp(t => faceY(7.85, 0, 74, t));
      const man = (x, y, k, more = {}) => club(x, y, sit[k], more);
      // behind the counter
      { const [X, Y] = at(6.3, .95); o += `<g transform="translate(${X} ${Y}) scale(.74) translate(0 -204)">${suited({ c: '#7a1828', h: '#2a1c18', bow: '#15161c', vest: true })}</g>`; }
      o += shadow(4.4, 1.5, 3.6, 1.4) + box(4.5, 1.35, 0, 3.3, .95, 27, '#3a2015') + faceY(4.62, 2.3, 24, Array.from({ length: 5 }, (_, k) => `<rect x="${k * 15}" width="12.500" height="19" fill="#512d1c" stroke="${gold}" stroke-width="1"/>`).join('')) + box(4.35, 1.2, 27, 3.6, 1.25, 3.5, '#efeae2') + faceY(4.35, 2.45, 27.5, `<rect width="86" height="1.300" fill="${gold}"/>`);
      const glass = (x, y, z, c = '#e09a35') => { const [X, Y] = at(x, y, z); return `<g transform="translate(${X} ${Y})"><path d="M-3-7h6l-.8 7h-4.400z" fill="#fff" opacity=".4"/><path d="M-2.700-4h5.400l-.5 4h-4.400z" fill="${c}"/></g>`; };
      const flute = (x, y, z) => { const [X, Y] = at(x, y, z); return `<g transform="translate(${X} ${Y})"><path d="M0 0v-5" stroke="#fff" opacity=".7"/><path d="M-2-12h4l-.7 7h-2.600z" fill="#ffe6a0"/><path d="M-2 0h4" stroke="#fff" opacity=".7"/></g>`; };
      o += glass(4.8, 2, 30.5) + glass(5.15, 1.75, 30.5, '#b33a2a') + flute(6.9, 2, 30.5) + flute(7.2, 1.9, 30.5) + flute(7.5, 1.8, 30.5);
      { const [X, Y] = at(5.75, 1.75, 30.5); o += `<g transform="translate(${X} ${Y})"><path d="M-8 0h16l-2.500 5h-11z" transform="translate(0 -5)" fill="${gold}"/><path d="M-3-5l-3-13 4-1 3 14zM3-5l4-12 3.500 1-4 11z" fill="#1f5a3c"/></g>`; }
      const stool = (x, y) => { const [X, Y] = at(x, y); return `<ellipse cx="${X}" cy="${Y}" rx="9" ry="4.500" fill="#0b0a10" opacity=".5"/><path d="M${X} ${Y - 2}v-15" stroke="${gold}" stroke-width="2.600"/><ellipse cx="${X}" cy="${Y - 1.500}" rx="7" ry="3.500" fill="${gold}"/><path d="M${X - 9} ${Y - 18.500}v-4h18v4q0 4.500-9 4.500t-9-4.500z" fill="#5a1220"/><ellipse cx="${X}" cy="${Y - 22.500}" rx="9" ry="4.500" fill="#96263a"/>`; };
      o += stool(5, 3.15) + stool(6.1, 3.15) + stool(7.2, 3.15);
      // the lounge: a rug, leather, a low table with a candle
      o += flat(.75, 2.75, 3.6, 4.7, '#5c1222') + flat(.92, 2.92, 3.26, 4.36, 'none', `stroke="${gold}" stroke-width="2"`) + flat(1.15, 3.15, 2.8, 3.9, '#701a2b') + poly([at(2.55, 3.4), at(3.6, 5.1), at(2.55, 6.8), at(1.5, 5.1)], 'none', `stroke="${gold}" stroke-width="1.300" opacity=".8"`);
      const L1 = '#6b3a20', L2 = '#824a2a'; // cognac leather
      // a long sofa by the window: two members on it, seen over its front edge
      o += shadow(.35, 3, 1.6, 3.6) + box(.35, 3, 0, .5, 3.5, 25, L1) + box(.35, 2.85, 0, 1.35, .35, 20, L2) + man(1.05, 4.05, 0, { sit: true }) + man(1.05, 5.45, 1, { sit: true }) + box(.85, 3.2, 0, .85, 3, 10, L2) + faceX(1.7, 6.2, 9, Array.from({ length: 7 }, (_, k) => `<circle cx="${6 + k * 10}" cy="5" r="1" fill="${gold}"/>`).join('')) + box(.35, 6.2, 0, 1.35, .35, 17, L2);
      { const [X, Y] = at(2.6, 4.95); o += `<ellipse cx="${X}" cy="${Y + 3}" rx="22" ry="11" fill="#0b0a10" opacity=".45"/><path d="M${X} ${Y}v-11" stroke="${gold}" stroke-width="4"/><ellipse cx="${X}" cy="${Y}" rx="10" ry="5" fill="${gold}"/><ellipse cx="${X}" cy="${Y - 11}" rx="21" ry="10.500" fill="#b9b2a6"/><ellipse cx="${X}" cy="${Y - 13}" rx="21" ry="10.500" fill="#f1ede6" stroke="${gold}" stroke-width="1.600"/><g transform="translate(${X} ${Y - 14})"><circle cy="-13" r="17" fill="#ffd98a" opacity=".25"/><rect x="-1.700" y="-9" width="3.400" height="9" fill="#fff6e0"/><path d="M0-16q3.500 4 0 7-3.500-3 0-7z" fill="#ffb02e"/></g>` + glass(2.35, 4.45, 13) + glass(2.95, 5.15, 13) + glass(2.25, 5.35, 13); }
      // one stands by the glass with a drink, one has just come from the bar
      o += man(3.75, 3.75, 2, { flip: true, drink: true }) + man(3.15, 7, 3, { flip: true, drink: true });
      // the grand piano
      o += shadow(5.45, 5, 2.4, 2.5) + [[5.75, 5.3], [7.6, 5.3], [6.65, 7]].map(([x, y]) => box(x, y, 0, .14, .14, 15, '#0d0d12')).join('');
      { const z = 15, h = 9, at = (x, y, u) => I.at(x + .45, y + .1, u), top = [[5, 5], [7.5, 5], [7.5, 5.75], [6.95, 6.35], [6.6, 7.05], [5.9, 7.35], [5, 7.2]], P = l => l.map(([x, y]) => at(x, y, z + h)), D = (a, b) => poly([at(...a, z), at(...b, z), at(...b, z + h), at(...a, z + h)], '#0f0f15');
        o += D(top[1], top[2]) + D(top[2], top[3]) + D(top[3], top[4]) + D(top[4], top[5]) + D(top[5], top[6]) + poly(P(top), '#262732') + poly(P([[5.15, 5.7], [7.3, 5.6], [6.7, 6.4], [6.4, 6.95], [5.85, 7.15], [5.15, 7]]), '#c99a45') + [0, 1, 2, 3, 4, 5].map(k => poly([at(5.3 + k * .28, 5.75, z + h), at(5.3 + k * .2, 6.95 - k * .1, z + h)], 'none', 'stroke="#8d6526" stroke-width=".8"')).join('')
          + poly(P([[5.05, 5.05], [7.45, 5.05], [7.45, 5.42], [5.05, 5.42]]), '#f7f4ec') + Array.from({ length: 13 }, (_, k) => poly(P([[5.18 + k * .175, 5.05], [5.27 + k * .175, 5.05], [5.27 + k * .175, 5.27], [5.18 + k * .175, 5.27]]), '#15161c')).join('')
          + poly([at(5, 5.6, z + h), at(5, 7.2, z + h), at(4.9, 7.1, z + h + 34), at(4.9, 5.6, z + h + 40)], '#1b1c25', `stroke="#3a3c4a" stroke-width="1.200"`); }
      return o + chandelier() + close(4, 3).replace('fill="url(#s-lamp)"', 'fill="none"');
    },
    zap() {
      let o = shell({ bg: '#1c1440', left: '#cfc4f2', right: '#e6defb', floor: '#e9ebf2', line: '#cdd2e0', tiles: true, trim: '#7a3cf0', door: '#22314f' });
      const put = (id, x, y, k) => { const [X, Y] = at(x, y); return `<g transform="translate(${X} ${Y}) scale(${k}) translate(0 -205)">${Town.rideArt(id)}</g>`; };
      const stand = (x, y, w, d) => shadow(x, y, w + .3, d + .3) + box(x, y, 0, w, d, 5, '#7a3cf0') + flat(x + .1, y + .1, w - .2, d - .2, '#f6f4ff', '', 5);
      o += faceX(0, 7.2, 92, `<rect width="142" height="42" fill="#2a2360"/><path d="M6 36h130" stroke="#d9ff3f" stroke-width="2.500"/><text x="71" y="29" ${FONT} font-size="26" text-anchor="middle" fill="#d9ff3f">ZAP</text>`);
      o += faceY(3.8, 0, 90, '<rect width="90" height="36" fill="#fff"/><path d="M8 28q0-8 10-8l6-7h12l5 7q9 0 9 8z" fill="#d3273e"/><circle cx="18" cy="28" r="4" fill="#15161c"/><circle cx="40" cy="28" r="4" fill="#15161c"/><path d="M58 11h24M58 19h24M58 27h14" stroke="#2a2360" stroke-width="3"/>');
      o += World.folk(I)(6.6, 1.1, '#7a3cf0', '#2a1c18', { size: .78 });
      o += stand(.9, 2.6, 1.9, 1.9) + `<g transform="translate(0 -5)">${put('zapp', 1.95, 3.75, .74)}</g>` + stand(.9, 5.4, 1.9, 1.9) + `<g transform="translate(0 -5)">${put('bike', 2, 6.55, .74)}</g>`;
      o += stand(4.6, 3.2, 2.9, 2.3) + `<g transform="translate(0 -5)">${put('sports', 6.25, 4.7, .86)}</g>`;
      return o + close();
    },
    // The AUR gold shop: a pile of bars under glass in the middle of the light, the price on the wall, and a small lottery desk on the right
    aur() {
      let o = shell({ bg: '#1a0f26', left: '#4a3066', right: '#5a3c7a', floor: '#efe4cc', line: '#e2d3b2', tiles: true, trim: '#2c1a3f', door: '#ffcf5a' });
      const ingot = (x, y, k = 1) => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M-22 0l6-15h32l6 15z" fill="#f0a91f"/><path d="M-16-15h32l2.500 6h-37z" fill="#ffe9a8"/><path d="M10 0l3-15h3l6 15z" fill="#c47f12"/><path d="M-9-6h13" stroke="#b87410" stroke-width="1.800"/></g>`;
      const ball = (x, y, c, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/><circle cx="${x - r * .35}" cy="${y - r * .4}" r="${r * .3}" fill="#fff" opacity=".85"/>`;
      // the gold price on the left wall
      o += faceX(0, 7.1, 95, `<rect width="146" height="50" rx="3" fill="#140b1e"/><rect x="2.500" y="2.500" width="141" height="45" rx="2" fill="none" stroke="#ffcf5a" stroke-width="2"/><path d="M10 13h126M10 25h126M10 37h126" stroke="#fff" stroke-width=".8" opacity=".14"/><path d="M10 39L27 33 40 36 58 26 74 30 92 19 108 23 134 10V42H10z" fill="#ffcf5a" opacity=".2"/><path d="M10 39L27 33 40 36 58 26 74 30 92 19 108 23 134 10" fill="none" stroke="#ffcf5a" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/><circle cx="134" cy="10" r="4" fill="#fff"/>`);
      o += faceY(3.5, 0, 95, `<rect width="98" height="42" rx="3" fill="#ffcf5a"/><rect x="3" y="3" width="92" height="36" rx="2" fill="#1d1029"/><path d="M10 31l4-10h14l4 10z" fill="#f0a91f"/><path d="M14 21h14l1.600 4H12.400z" fill="#ffe9a8"/><text x="62" y="30" ${FONT} font-size="25" fill="#ffcf5a">AUR</text>`);
      o += poly([at(1.35, .3), at(2.5, .3), at(3.6, 3.7), at(2.5, 4.3)], '#7a5aa0');
      // the small lottery desk, with its little drum
      o += npc(6.3, .95, '#3a2350', '#2a1c18', '<path d="M-9 148l9 6 9-6v10l-9-5-9 5z" fill="#ffcf5a"/>', true);
      o += shadow(4.8, 1.5, 3, 1.6) + box(4.8, 1.4, 0, 2.7, 1.3, 24, '#a81f3c') + faceY(4.8, 2.7, 21, '<rect x="5" y="2" width="54" height="13" rx="2" fill="#fff3c9"/><circle cx="14" cy="8.500" r="4" fill="#e5484d"/><circle cx="25" cy="8.500" r="4" fill="#ffb92e"/><circle cx="36" cy="8.500" r="4" fill="#3f8fe0"/><circle cx="47" cy="8.500" r="4" fill="#2fae6b"/>') + box(4.7, 1.3, 24, 2.9, 1.5, 3, '#ffcf5a');
      { const [X, Y] = at(5.4, 2.1, 27); o += `<path d="M${X - 9} ${Y + 1}l3-6h12l3 6z" fill="#b9801a"/><circle cx="${X}" cy="${Y - 17}" r="14" fill="#dff3ff" opacity=".75"/>${ball(X - 6, Y - 12, '#e5484d', 4)}${ball(X + 3, Y - 10, '#ffb92e', 4)}${ball(X + 7, Y - 18, '#3f8fe0', 4)}${ball(X - 3, Y - 20, '#2fae6b', 4)}<circle cx="${X}" cy="${Y - 17}" r="14" fill="none" stroke="#ffcf5a" stroke-width="2.400"/>`; }
      // the gold: bars in a pyramid on a dark block, under the lamp
      o += shadow(.6, 4, 3.2, 3) + box(.7, 4, 0, 2.6, 2.6, 16, '#2c1a3f') + box(.6, 3.9, 16, 2.8, 2.8, 4, '#ffcf5a') + flat(.8, 4.1, 2.4, 2.4, '#3d2558', '', 20);
      const [X, Y] = at(2, 5.3, 20); o += `<ellipse cx="${X}" cy="${Y - 26}" rx="70" ry="58" fill="url(#s-lamp)"/>` + [[-23, -16], [23, -16], [0, -8], [-46 + 23, 2], [23, 2], [0, 10]].map(([a, b]) => ingot(X + a, Y + b)).join('') + [[-12, -20], [12, -20], [0, -12]].map(([a, b]) => ingot(X + a, Y + b)).join('') + ingot(X, Y - 33) + `<path d="M${X + 22} ${Y - 58}l2.400 6.600 6.600 2.400-6.600 2.400-2.400 6.600-2.400-6.600-6.600-2.400 6.600-2.400zM${X - 34} ${Y - 38}l1.500 4 4 1.500-4 1.500-1.500 4-1.500-4-4-1.500 4-1.500z" fill="#fff"/>`;
      return o + plant(7.4, 6.8) + close();
    },
    agent() {
      let o = shell({ bg: '#12423b', left: '#bfe0d6', right: '#e2f2ec', floor: '#c9b08c', line: '#b59a74', tiles: false, trim: '#1f7a6d', door: '#22314f' });
      const card = (x, y, c) => `<rect x="${x}" y="${y}" width="22" height="19" fill="#fff"/><rect x="${x + 2}" y="${y + 2}" width="18" height="9" fill="${c}"/><path d="M${x + 3} ${y + 15}h12" stroke="#c8303f" stroke-width="2.400"/>`;
      o += faceX(0, 6.8, 94, [0, 27, 54, 81].map((x, i) => card(x, 0, ['#8fb4de', '#f0b88a', '#9ccf88', '#c9a2d0'][i]) + card(x, 24, ['#f3d27a', '#8fd0c4', '#e49a9a', '#8fb4de'][i])).join(''));
      o += faceY(3.8, 0, 92, '<path d="M4 20L24 3l20 17v20H4z" fill="#ffc93b"/><path d="M18 24h12v16H18z" fill="#8a5a00"/><rect x="50" y="8" width="74" height="30" rx="3" fill="#14574d"/><text x="87" y="31" font-family="system-ui, sans-serif" font-weight="800" font-size="23" text-anchor="middle" fill="#ffd98a">HOM</text>');
      o += plant(.6, .9) + npc(6.2, .95, '#c8303f', '#5a3420', '<path d="M-12 118h9M-1 118h9" stroke="#1c1826" stroke-width="0"/>', true);
      o += shadow(4.8, 1.5, 3, 1.5) + box(4.8, 1.4, 0, 2.7, 1.2, 24, '#e9edf0') + box(4.7, 1.3, 24, 2.9, 1.4, 3, '#1f7a6d') + box(5, 1.5, 27, 1, .12, 18, '#23263a') + box(6.7, 1.6, 27, .6, .6, 3, '#ffc93b');
      // the model flat on its table
      o += shadow(.6, 3.6, 3, 3.6) + box(.6, 3.6, 0, 2.6, 3.2, 20, '#f3f5fa') + box(.5, 3.5, 20, 2.8, 3.4, 3, '#1f7a6d') + flat(.8, 3.8, 2.2, 2.8, '#8cc27a', '', 23) + box(1.1, 4.1, 23, 1.6, 1.9, 24, '#f6efdc') + box(1, 4, 47, 1.8, 2.1, 4, '#2f7f79') +
        faceY(1.1, 6, 47, '<rect x="4" y="5" width="13" height="12" fill="#7fc0e8"/><rect x="23" y="7" width="9" height="17" fill="#8a6544"/>') + faceX(2.7, 6, 47, '<rect x="6" y="5" width="32" height="12" fill="#7fc0e8"/><path d="M22 5v12" stroke="#f6efdc" stroke-width="2"/>');
      const [tx, ty] = at(2.7, 6.4, 23);
      o += `<circle cx="${tx}" cy="${ty - 7}" r="7" fill="#3d9a68"/><circle cx="${tx - 2}" cy="${ty - 9}" r="3" fill="#69c993"/>`;
      return o + close();
    }
  };
  // The new face in the cafe: standing by the last booth, a cup in the hand
  const LOOK = { aide: ['#4b86c9', '#33231f', '<path d="M-20 158h17v14h-17z" fill="#f3f5fa"/><path d="M-17 162h11M-17 166h8" stroke="#8a93a3" stroke-width="1.600"/>'], books: ['#6d7a52', '#8a8178', '<path d="M4 154h16v20h-16z" fill="#23263a"/><path d="M7 157h10v4h-10z" fill="#9ccf88"/>'], law: ['#2b2f45', '#5a3420', '<path d="M-3 150l3 14 3-14z" fill="#c8303f"/>'], sleuth: ['#a98a5e', '#2a2226', '<path d="M-19 116q19-9 38 0l-7-3q-1-13-12-13t-12 13z" fill="#7d6340"/>'], nobody: ['#17181f', '#17181f', '<path d="M-15 125h13v8h-13zM2 125h13v8H2zM-3 127h6v2h-6z" fill="#000"/><path d="M-12 127h5M5 127h5" stroke="#8a93a3" stroke-width="1.500"/>'] };
  scene.guest = id => { // drawn in front of the room, behind the lamp and you
    const el = scene.box(), old = el.querySelector('.guest'); if ((old ? old.dataset.id : '') === (id || '')) return; if (old) old.remove(); if (!id || !LOOK[id]) return;
    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); g.setAttribute('class', 'guest'); g.dataset.id = id; g.innerHTML = shadow(5.7, 6.1, 1.1, 1.1) + World.folk(I)(6.3, 6.6, LOOK[id][0], LOOK[id][1], { size: .78, extra: LOOK[id][2] }); el.querySelector('.who').before(g);
  };
  // A home you rent out: the same rooms, with the tenant and the things he brought
  const LENT = {
    walkup: () => { const paper = (x, y) => flat(x, y, .62, .46, '#fff', 'stroke="#b9c2cf"') + flat(x + .1, y + .12, .4, .05, '#9aa5b5') + flat(x + .1, y + .26, .3, .05, '#9aa5b5');
      return paper(4.5, 3.9) + paper(6.7, 3.5) + paper(5.2, 7.2) + paper(7.3, 5.1) + shadow(3.7, 6.6, 1.9, 1.5) + box(3.7, 6.5, 0, 1.6, 1.2, 30, '#dfe5ec') + box(3.64, 6.44, 30, 1.72, 1.32, 5, '#4a5468') + faceY(3.7, 7.7, 25, '<rect x="4" y="2" width="16" height="7" fill="#223"/><circle cx="26" cy="5" r="2.400" fill="#4fe39a"/><circle cx="32" cy="5" r="2.400" fill="#ff8a96"/><rect x="4" y="13" width="30" height="8" fill="#b9c2cf"/>') + box(3.85, 6.7, 35, .8, .7, 5, '#fff'); },
    sea: () => faceX(0, 3.3, 97, '<path d="M14 92Q-4 40 14 0 32 40 14 92z" fill="#ff7a59"/><path d="M14 90V4M7 30h14M5 48h18" stroke="#fff" stroke-width="3" fill="none"/>') + [0, 1, 2, 3].map(i => box(6.8, 5.9, i * 4, 1.1, 1.1, 4, i % 2 ? '#d9b27a' : '#e8c896')).join('') + flat(7, 6.1, .7, .7, '#d3273e', '', 16) };
  const lent = (id, words, look, night) => {
    const el = scene.box(), key = 'lent-' + id + (night ? '-n' : ''); if (el.dataset.shown !== key) {
      el.dataset.shown = key; const V = Room.frame(look), t = World.TIPSTER[id === 'sea' ? 2 : 1], [X, Y] = at(6.3, 4.6), [dx, dy] = at(1.9, .5), box100 = (l, u, w, h) => `left:${(l - V[0]) / V[2] * 100}%;top:${(u - V[1]) / V[3] * 100}%;width:${w / V[2] * 100}%;height:${h / V[3] * 100}%`;
      el.innerHTML = Room.lent(look, night).replace('<g class="who', LENT[id]() + shadow(5.8, 4.2, 1.1, 1.1) + World.folk(I)(6.3, 4.6, t[0], t[1], { size: .78, extra: t[2], flip: true }) + '<g class="who') + `<button type="button" class="spot lentdoor" data-act="shop-use" data-to="door" style="${box100(dx - 30, dy - 84, 60, 96)}"><span></span></button><button type="button" class="spot lentman" data-act="shop-use" data-to="c" style="${box100(X - 44, Y - 118, 88, 130)}"><span></span></button>`;
      scene.put('door'); }
    for (const x of ['c', 'door']) el.querySelector(`[data-to="${x}"]`).firstElementChild.innerHTML = words[x];
  };
  scene.lent = lent;
  scene.ride = done => { const b = scene.box(); b.classList.add('lifting'); scene.wait(700, () => { b.classList.remove('lifting'); done(); }); };
  scene.draw = (which, words, guest, night) => {
    const el = scene.box(), key = which + (night && ['exch2', 'exch3'].includes(which) ? '-n' : ''), was = el.dataset.shown || '';
    if (was !== key) { // the bank draws in the same box
      el.dataset.shown = key;
      el.innerHTML = ART[which](night) + ['a', 'door', 'b', 'c', 'l'].map(x => `<button type="button" class="spot ${{ a: 'bed', door: 'door', b: 'pc', c: 'new', l: 'lift' }[x]}" data-act="shop-use" data-to="${x}"><span></span></button>`).join('');
      scene.put(was.replace('-n', '') === which && scene.at || 'door'); // it only got dark: you stay where you are
    }
    for (const x of ['a', 'door', 'b', 'c', 'l']) { const k = el.querySelector(`[data-to="${x}"]`); k.hidden = !words[x]; k.firstElementChild.textContent = words[x] || ''; }
    scene.guest(guest);
  };
  scene.art = (k, night) => ART[k](night);
  scene.croc = CROC;
  scene.member = i => `<svg class="member" viewBox="-29 96 58 62" aria-hidden="true"><rect x="-29" y="96" width="58" height="62" fill="#123a30"/>${suited(MEMBERS[i])}</svg>`;
  return scene;
})();

