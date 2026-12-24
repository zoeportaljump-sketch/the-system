/* The portal of Glimmer Labs: the drawing, and how somebody goes in at one place and comes out at another. No game rules in here. */
const Portal = (() => {
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches, wait = ms => new Promise(f => setTimeout(f, ms));
  let n = 0;
  // Drawn around 0,0 in the middle: 100 wide, 160 high. A tall hexagon, like the honeycomb on everything the lab makes
  function art() {
    const id = 'gate' + n++, hex = k => [[0, -80], [48, -46], [48, 46], [0, 80], [-48, 46], [-48, -46]].map(([x, y]) => `${(x * k).toFixed(1)} ${(y * k).toFixed(1)}`).join('L');
    const arm = a => `<path d="M0 0C14-6 26-2 30 12S20 40-2 42-42 22-44-6" fill="none" stroke="#c9fff0" stroke-width="3" stroke-linecap="round" opacity=".55" transform="rotate(${a})"/>`;
    return `<defs><radialGradient id="${id}a"><stop stop-color="#f4fffb"/><stop offset=".22" stop-color="#8dffdf"/><stop offset=".6" stop-color="#16a58a"/><stop offset="1" stop-color="#06302f"/></radialGradient><radialGradient id="${id}b"><stop stop-color="#5affd2" stop-opacity=".55"/><stop offset="1" stop-color="#5affd2" stop-opacity="0"/></radialGradient><clipPath id="${id}c"><path d="M${hex(.92)}Z"/></clipPath></defs>
      <ellipse rx="92" ry="118" fill="url(#${id}b)"/><path d="M${hex(1)}Z" fill="#06302f"/><g clip-path="url(#${id}c)"><path d="M${hex(1)}Z" fill="url(#${id}a)"/><g transform="scale(1 1.600)"><g class="spin">${[0, 90, 180, 270].map(arm).join('')}</g></g></g>
      <path d="M${hex(.97)}Z" fill="none" stroke="#5affd2" stroke-width="6" stroke-linejoin="round"/><path d="M${hex(.97)}Z" fill="none" stroke="#fff" stroke-width="1.800" stroke-linejoin="round"/><path class="run" d="M${hex(1.09)}Z" fill="none" stroke="#b9ffee" stroke-width="2.500" stroke-linejoin="round" stroke-dasharray="26 40" pathLength="396"/>
      ${[[0, -92], [58, -40], [-58, 40], [58, 44], [-58, -42], [0, 94]].map(([x, y], i) => `<path class="bit" style="--i:${i}" d="M${x} ${y - 5}l4.300 2.500v5l-4.300 2.500-4.300-2.500v-5z" fill="#eafff8"/>`).join('')}`;
  }
  const picture = (more = '') => `<svg class="gatepic ${more}" viewBox="-66 -104 132 208" aria-hidden="true">${art()}</svg>`;
  // Opens behind the person in this scene. The person stands on 0,0 of the group .who
  function put(box) {
    const who = box.querySelector('.who'); if (!who) return null; box.querySelectorAll('.gate').forEach(g => g.remove());
    const m = /scale\(([\d.]+)/.exec(who.firstElementChild.getAttribute('transform') || ''), k = m ? +m[1] : .7, g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    g.setAttribute('class', 'gate'); g.style.transform = who.style.transform; g.innerHTML = `<g transform="scale(${k}) translate(0 -66)"><ellipse cy="66" rx="58" ry="17" fill="#5affd2" opacity=".35"/><g class="gatebox">${art()}</g></g>`; who.before(g); return { g, body: who.firstElementChild, ring: g.querySelector('.gatebox') };
  }
  const run = (el, frames, ms, easing = 'ease-in-out') => el.animate(frames, { duration: ms, easing, fill: 'forwards' }).finished.catch(() => {});
  const shut = { scale: '0 .6', opacity: 0 }, open = { scale: '1 1', opacity: 1 }, thin = { scale: '0 .92', translate: '0 -8px', opacity: 1 }, whole = { scale: '1 1', translate: '0 0', opacity: 1 };
  async function leave(box) {
    const p = put(box); if (!p || calm()) return; await run(p.ring, [shut, { scale: '1.150 1.060', opacity: 1, offset: .7 }, open], 480); await wait(120);
    await run(p.body, [whole, { scale: '1.120 .96', translate: '0 0', opacity: 1, offset: .25 }, thin], 380, 'ease-in'); p.body.style.visibility = 'hidden'; await run(p.ring, [open, { scale: '1.200 1.080', opacity: 1, offset: .35 }, shut], 300, 'ease-in');
  }
  // Hidden until the portal is open, so nobody is seen before they arrive
  async function arrive(box) {
    const p = put(box); if (!p) return; if (calm()) { p.g.remove(); return; } p.body.style.visibility = 'hidden';
    await run(p.ring, [shut, { scale: '1.150 1.060', opacity: 1, offset: .7 }, open], 420); p.body.style.visibility = ''; const a = p.body.animate([thin, { scale: '1.120 .96', translate: '0 0', opacity: 1, offset: .75 }, whole], { duration: 380, easing: 'ease-out' });
    await a.finished.catch(() => {}); await wait(160); await run(p.ring, [open, shut], 300, 'ease-in'); p.g.remove();
  }
  function clear(box) { box.querySelectorAll('.gate').forEach(g => g.remove()); const w = box.querySelector('.who'); if (w) { w.firstElementChild.style.visibility = ''; w.firstElementChild.getAnimations().forEach(a => a.cancel()); } }
  return { art, picture, leave, arrive, clear };
})();
