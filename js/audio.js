/* DOS LLAVES — audio */
const Au = (() => {
  const cache = {};
  let cur = null, muted = false;
  const SRC = n => 'assets/audio/' + n + '.mp3';
  function get(n) {
    if (!cache[n]) {
      const a = new Audio();
      a.src = SRC(n);
      a.preload = 'auto';
      cache[n] = a;
    }
    return cache[n];
  }
  function sfx(n, v) {
    if (muted || !n) return;
    try {
      const a = get(n);
      a.volume = Math.max(0, Math.min(1, v === undefined ? 0.85 : v));
      try { a.currentTime = 0; } catch (e) {}
      const p = a.play();
      if (p && p.catch) p.catch(() => {});
    } catch (e) {}
  }
  function music(n) {
    if (cur === n) { if (n && !muted) { const a = get(n); if (a.paused) { const p = a.play(); if (p && p.catch) p.catch(() => {}); } } return; }
    if (cur) { try { get(cur).pause(); } catch (e) {} }
    cur = n || null;
    if (!cur || muted) return;
    try {
      const a = get(cur);
      a.loop = true;
      a.volume = 0.42;
      const p = a.play();
      if (p && p.catch) p.catch(() => {});
    } catch (e) {}
  }
  function toggle() {
    muted = !muted;
    if (muted) { for (const k in cache) { if (k.indexOf('bgm_') === 0) { try { cache[k].pause(); } catch (e) {} } } }
    else if (cur) { const a = get(cur); const p = a.play(); if (p && p.catch) p.catch(() => {}); }
    return muted;
  }
  return { sfx, music, toggle, isMuted: () => muted };
})();
