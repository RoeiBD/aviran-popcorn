/*! film-sequence.js — scroll-scrubbed WebP frame sequence (reference implementation, no deps, ~8 KB)
 * Changes from the reference pack: resize redraws in the same frame, onFrame() hook, poster preferred at t≈0,
 * stats() does not allocate the full set,
 * the intro waits for its own full frames so it never plays from the 320px set.
 * Usage:
 *   import { createFilm } from './assets/js/film-sequence.js';
 *   createFilm({ story, stage, card, canvas, poster, manifest, base:'assets/' });
 * Contract with the markup/CSS:
 *   story  = tall section (its height sets the scroll distance), stage = position:sticky; top:0; height:100svh
 *   card   = the rounded film window inside the stage; the engine writes CSS vars on story:
 *            --e (0..1 card expansion), --s (0..1 scroll progress), --t (0..1 film time), --end (0..1 cream hand-off)
 *   poster = <img> of frame 0 (LCP element) sitting under the canvas
 */
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const seg = (v, a, b) => clamp((v - a) / (b - a));
const sm = x => x * x * (3 - 2 * x);
const MACHINE = { x: 500, y: 10, w: 920, h: 1060 };   // machine bounding box in 1920x1080 source space
const FRAME_BG = '#0e0907';

export function createFilm(o) {
  const { story, stage, card, canvas, poster, manifest, base = '' } = o;
  const ctx = canvas.getContext('2d', { alpha: false });
  const mqMobile = matchMedia('(max-width: 820px), (orientation: portrait)');
  const conn = navigator.connection || {};
  const lite = o.lite ?? (conn.saveData || /(^|-)2g$/.test(conn.effectiveType || '') || matchMedia('(prefers-reduced-motion: reduce)').matches);
  const segs = manifest.segments, tA = segs.A[1];
  let setName = mqMobile.matches ? 'mobile' : 'desktop';
  const tiny = mkSet('tiny'), sets = { mobile: null, desktop: null };
  const full = () => sets[setName] || (sets[setName] = mkSet(setName));
  let introT = 0, introOn = !lite && scrollY < 4, introStart = 0, dirty = true, lastKey = '', fullStarted = false;
  let W = 0, H = 0, dpr = 1, sTarget = 0, padB = 0;

  function mkSet(name) {
    const m = manifest.sets[name];
    return { name, m, blobs: new Array(m.count), bmps: new Map(), state: new Uint8Array(m.count), // 0 none 1 loading 2 blob 3 failed
             url: i => base + m.path.replace('{i}', String(i).padStart(m.pad, '0')) };
  }
  const nearestIdx = (set, t) => { const a = set.m.t; let lo = 0, hi = a.length - 1;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; (a[mid] < t ? lo = mid : hi = mid); }
    return Math.abs(a[lo] - t) <= Math.abs(a[hi] - t) ? lo : hi; };

  // ---------- loading: tiny set first, then full set ordered by distance to the current frame ----------
  async function fetchOne(set, i, pri) {
    if (set.state[i]) return; set.state[i] = 1;
    try {
      const r = await fetch(set.url(i), { priority: pri });   // Priority Hints; ignored where unsupported
      if (!r.ok) throw 0;
      set.blobs[i] = await r.blob(); set.state[i] = 2;
      if (set === tiny) { set.bmps.set(i, await decode(set.blobs[i])); dirty = true; }
      else if (Math.abs(i - curIdx(set)) < 3) want(set, i);
    } catch (e) { set.state[i] = 3; }
  }
  const decode = blob => ('createImageBitmap' in self) ? createImageBitmap(blob)   // decodes off the main thread
    : new Promise((res, rej) => { const im = new Image(); im.src = URL.createObjectURL(blob); im.decode().then(() => res(im), rej); });
  function pump(set, conc) {
    let active = 0;
    const next = () => {
      while (active < conc) {
        const c = curIdx(set); let best = -1, bd = 1e9;
        for (let i = 0; i < set.m.count; i++) if (!set.state[i]) { const d = Math.abs(i - c) + (i < c ? 0.5 : 0); if (d < bd) { bd = d; best = i; } }
        if (best < 0) return;
        active++; fetchOne(set, best, bd < 6 ? 'high' : 'low').finally(() => { active--; next(); });
      }
    };
    next(); return next;
  }
  const curIdx = set => nearestIdx(set, curT());
  // decoded-bitmap LRU (decoded frames are big: never keep the whole set decoded)
  const LRU = () => setName === 'mobile' ? 14 : 22;
  const pending = new Set();
  function want(set, i) {
    if (set.bmps.has(i) || pending.has(set.name + i) || set.state[i] !== 2) return;
    pending.add(set.name + i);
    decode(set.blobs[i]).then(b => {
      pending.delete(set.name + i); set.bmps.set(i, b); dirty = true;
      const c = curIdx(set);
      while (set.bmps.size > LRU()) { let far = -1, fd = -1; for (const k of set.bmps.keys()) { const d = Math.abs(k - c); if (d > fd) { fd = d; far = k; } }
        const bm = set.bmps.get(far); bm.close && bm.close(); set.bmps.delete(far); }
    }, () => pending.delete(set.name + i));
  }

  // ---------- timeline ----------
  function scrollS() {
    const r = story.getBoundingClientRect(); const dist = story.offsetHeight - innerHeight;
    return dist > 0 ? clamp(-r.top / dist) : 0;
  }
  function curT() { return introOn && sTarget < 0.002 ? introT * tA : tA + (1 - tA) * sm(seg(sTarget, 0.04, 0.96)) ; }

  // ---------- layout: view rect in 1920x1080 source space ----------
  function viewRect(e) {
    const asp = W / H;
    // start: fit the machine above padB (room for the buttons that float on the card) -> end: cover the frame
    const s0 = Math.min(W / MACHINE.w, (H - padB) / MACHINE.h);
    const fw = W / s0, fh = H / s0, fy = MACHINE.y + MACHINE.h / 2 + padB / 2 / s0;
    const cw = Math.min(1920, 1080 * asp), ch = cw / asp;
    const k = sm(e), w = fw + (cw - fw) * k, h = fh + (ch - fh) * k;
    const cx = 960, cy = fy * (1 - k) + 540 * k;
    return { x: cx - w / 2, y: cy - h / 2, w, h };
  }
  function drawImg(img, set, V) {
    const c = set ? set.m.srcCrop1080p : [0, 0, 1920, 1080];
    const iw = img.width, ih = img.height, sx = iw / (c[2] - c[0]), sy = ih / (c[3] - c[1]);
    // intersect V with the image's coverage, map both ways
    const x0 = Math.max(V.x, c[0]), y0 = Math.max(V.y, c[1]), x1 = Math.min(V.x + V.w, c[2]), y1 = Math.min(V.y + V.h, c[3]);
    if (x1 <= x0 || y1 <= y0) return;
    const kx = W * dpr / V.w, ky = H * dpr / V.h;
    ctx.drawImage(img, (x0 - c[0]) * sx, (y0 - c[1]) * sy, (x1 - x0) * sx, (y1 - y0) * sy,
                  (x0 - V.x) * kx, (y0 - V.y) * ky, (x1 - x0) * kx, (y1 - y0) * ky);
  }
  function pickFrame(t) {
    const f = full(), i = nearestIdx(f, t);
    if (f.state[i] === 2) want(f, i);
    [1, 2, -1].forEach(d => { if (f.state[i + d] === 2) want(f, i + d); });
    if (f.bmps.has(i)) return [f.bmps.get(i), f, 'f' + i];
    let best = null, bd = 0.025;                                     // nearby decoded full frame
    for (const [k, b] of f.bmps) { const d = Math.abs(f.m.t[k] - t); if (d < bd) { bd = d; best = [b, f, 'f' + k]; } }
    if (best) return best;
    const still = () => [poster, { m: { srcCrop1080p: posterCrop() } }, 'p'];
    const posterReady = poster && poster.complete && poster.naturalWidth;
    if (posterReady && t < 0.008) return still();
    let ti = nearestIdx(tiny, t), tb = null, td = 9;                 // nearest decoded tiny frame
    for (const [k, b] of tiny.bmps) { const d = Math.abs(tiny.m.t[k] - t); if (d < td) { td = d; tb = [b, tiny, 't' + k]; } }
    if (tb) return tb;
    return posterReady ? still() : null;
  }
  const posterCrop = () => poster.naturalWidth / poster.naturalHeight < 1.2 ? [480, 0, 1440, 1080] : [0, 0, 1920, 1080];

  function frame(now) {
    requestAnimationFrame(frame);
    if (introOn && introStart) { introT = clamp((now - introStart) / 2400); if (introT >= 1) introOn = false; dirty = true; }
    if (dirty) render();
  }
  function render() {
    dirty = false;
    const s = sTarget, e = sm(seg(s, 0, 0.28)), t = curT(), end = sm(seg(t, segs.END[0], 1));
    story.style.setProperty('--s', s.toFixed(4)); story.style.setProperty('--e', e.toFixed(4));
    story.style.setProperty('--t', t.toFixed(4)); story.style.setProperty('--end', end.toFixed(4));
    if (o.onFrame) o.onFrame({ s, e, t, end });
    if (lite || !W || !H) return;
    const p = pickFrame(t); if (!p) return;
    const V = viewRect(e), key = p[2] + '|' + W + '|' + V.w.toFixed(1) + V.y.toFixed(1);
    if (key === lastKey) return; lastKey = key;
    ctx.fillStyle = FRAME_BG; ctx.fillRect(0, 0, canvas.width, canvas.height);
    drawImg(p[0], p[1].m ? p[1] : null, V);
    canvas.classList.add('on');
  }
  function resize() {
    const r = card.getBoundingClientRect(); dpr = Math.min(devicePixelRatio || 1, 2);
    if (Math.abs(r.width - W) < 1 && Math.abs(r.height - H) < 1) return;
    W = r.width; H = r.height; canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); padB = parseFloat(getComputedStyle(card).getPropertyValue('--pad-b')) || 0; lastKey = ''; render();
  }
  function startFull() {
    if (fullStarted || lite) return; fullStarted = true;
    const f = full(), tinyDone = () => tiny.state.every(x => x >= 2), t0 = performance.now();
    // give the tiny set a head start (max 1.2 s) so it never competes with the big frames
    if (!tinyDone()) { const w = () => (tinyDone() || performance.now() - t0 > 1200) ? go() : setTimeout(w, 80); fullStarted = true; return w(); }
    go();
    function go() { const n = pump(f, mqMobile.matches ? 4 : 6); addEventListener('scroll', n, { passive: true }); }
  }
  // the pop & fill plays sharp: its full frames are fetched right after load, ahead of the rest of the set
  const introFrames = set => set.m.t.filter(t => t <= tA + 1e-4).length;
  function loadIntro() {
    if (!introOn) return;
    if (!tiny.state.every(x => x >= 2)) return void setTimeout(loadIntro, 100);
    const f = full(), n = introFrames(f); let next = 0;
    const one = () => { if (next < n && introOn) fetchOne(f, next++, 'low').then(one); };
    for (let k = 0; k < 4; k++) one();
  }
  addEventListener('scroll', () => { sTarget = scrollS(); dirty = true; if (sTarget > 0.002) introOn = false; startFull(); }, { passive: true });
  new ResizeObserver(() => { resize(); }).observe(card);
  mqMobile.addEventListener('change', () => { const old = sets[setName]; if (old) { old.bmps.forEach(b => b.close && b.close()); old.bmps.clear(); } setName = mqMobile.matches ? 'mobile' : 'desktop'; if (fullStarted) { fullStarted = false; startFull(); } dirty = true; });
  sTarget = scrollS(); resize(); requestAnimationFrame(frame);
  const api = { lite, get s() { return sTarget; }, get t() { return curT(); },
    stats: () => ({ set: setName, tiny: tiny.bmps.size, blobs: sets[setName] ? sets[setName].state.filter(x => x === 2).length : 0, decoded: sets[setName] ? sets[setName].bmps.size : 0 }) };
  if (lite) { story.classList.add('film-lite'); return api; }
  // tiny set right after first paint; full set after load+idle, or at first scroll, whichever comes first
  requestAnimationFrame(() => pump(tiny, 4));
  // full set: on the first interaction, or 2.5 s after the load event (keeps the pre-load transfer tiny)
  ['touchstart', 'pointerdown', 'wheel', 'keydown'].forEach(ev => addEventListener(ev, startFull, { once: true, passive: true }));
  const idle = cb => ('requestIdleCallback' in self) ? requestIdleCallback(cb, { timeout: 1500 }) : setTimeout(cb, 300);
  const afterLoad = () => { idle(loadIntro); setTimeout(() => idle(startFull), 2500); };
  document.readyState === 'complete' ? afterLoad() : addEventListener('load', afterLoad, { once: true });
  // intro (pop & fill) autoplays once its full frames are in (the poster holds until then); any scroll cancels it instantly
  const iv = setInterval(() => { const f = sets[setName]; const ok = f && f.bmps.size >= 3 && f.state.slice(0, introFrames(f)).every(x => x >= 2);
    if (!introOn) clearInterval(iv); else if (ok) { introStart = performance.now(); clearInterval(iv); } }, 120);
  return api;
}
