/* The sound button: at the top of the page, of the computer and of the trading desk, and on the cover. A tap opens this small box: music on or off and how loud, and sound effects on or off.
   It is a dialog of its own, so it lies on top of everything and stays there while the page behind it is drawn again. This device remembers all of it. */
const Volume = (() => {
  const LANG = window.SG_LANG || 'yue', L = (en, yue, tw, cn) => (window.SG_LANG === 'en' ? en : LANG === 'tw' ? tw : LANG === 'cn' ? cn : yue);
  let box = null, by = null, change = () => {};
  const svg = d => `<svg viewBox="0 0 20 20" aria-hidden="true">${d}</svg>`, line = d => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round"/>`;
  const speaker = on => svg(`<path d="M2 7.500h3.500L10 3.500v13l-4.500-4H2z" fill="currentColor"/>${line(on ? 'M12.800 7.200a4 4 0 0 1 0 5.600M15 4.800a7.400 7.400 0 0 1 0 10.400' : 'M13 7.500l5 5M18 7.500l-5 5')}`);
  const note = on => svg(`<g fill="currentColor"><ellipse cx="5.600" cy="15" rx="2.900" ry="2.300"/><ellipse cx="14.600" cy="13.200" rx="2.900" ry="2.300"/><path d="M6.900 5.200l10.600-2.200v10.200h-1.800V7.100l-7 1.500V15H6.900z"/></g>${on ? '' : '<path d="M2.500 2.500l15 15" stroke="var(--card)" stroke-width="4.500"/><path d="M2.500 2.500l15 15" stroke="currentColor" stroke-width="1.800" stroke-linecap="round"/>'}`);
  function paint() {
    const m = Music.on, e = Sound.on, sw = (k, on, name) => `<button type="button" class="vsw" role="switch" data-vol="${k}" aria-checked="${on}" aria-label="${name}"><i></i></button>`, music = L('Music', '音樂', '音樂', '音乐'), fx = L('Sound effects', '音效', '音效', '音效');
    box.innerHTML = `<div class="vrow${m ? '' : ' mute'}">${note(m)}<b>${music}</b>${sw('music', m, music)}</div>
      <div class="vslide${m ? '' : ' mute'}"><input type="range" min="0" max="100" step="1" value="${Music.vol}" style="--at:${Music.vol}%" aria-label="${L('Music volume', '音樂音量', '音樂音量', '音乐音量')}"><span class="num">${Music.vol}</span></div>
      <div class="vrow${e ? '' : ' mute'}">${speaker(e)}<b>${fx}</b>${sw('sound', e, fx)}</div>`;
    if (by && by.isConnected && by.dataset.film === 'sound') by.innerHTML = icon();
    change();
  }
  const icon = () => speaker(Music.on || Sound.on);
  function make() {
    box = document.createElement('dialog'); box.id = 'volbox'; box.setAttribute('aria-label', L('Sound', '聲音', '聲音', '声音')); document.body.append(box);
    box.addEventListener('click', e => { e.stopPropagation(); if (e.target === box) { const r = box.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) box.close(); return; }
      const b = e.target.closest('[data-vol]'); if (!b) return; const k = b.dataset.vol; (k === 'music' ? Music : Sound).flip(); paint(); box.querySelector(`[data-vol="${k}"]`).focus(); if (Sound.on) Sound.play('tap'); });
    box.addEventListener('keydown', e => e.stopPropagation()); // no shortcuts of the game while it is open
    box.addEventListener('input', e => { if (e.target.type !== 'range') return; const v = +e.target.value; Music.set(v); if (!Music.on) { Music.flip(); for (const x of box.querySelectorAll('.mute')) if (x.matches('.vslide') || x.querySelector('[data-vol="music"]')) x.classList.remove('mute'); const r = box.querySelector('.vrow'); r.querySelector('svg').outerHTML = note(true); r.querySelector('.vsw').setAttribute('aria-checked', 'true'); change(); } e.target.style.setProperty('--at', v + '%'); e.target.nextElementSibling.textContent = v; });
  }
  return { icon, word: () => L('Music and sound', '音樂同音效', '音樂和音效', '音乐和音效'),
    // b: the button that was tapped; f: called after every change, to draw that button again
    open(b, f) {
      if (!box) make(); if (box.open) return box.close(); by = b; change = f || (() => {}); const r = b && b.isConnected ? b.getBoundingClientRect() : { right: innerWidth - 12, bottom: 60 }; paint(); box.showModal();
      const w = box.offsetWidth, h = box.offsetHeight; box.style.left = Math.max(12, Math.min(innerWidth - w - 12, r.right - w + 6)) + 'px'; box.style.top = Math.max(8, Math.min(innerHeight - h - 8, r.bottom + 8)) + 'px';
    }, get on() { return !!box && box.open; } };
})();
