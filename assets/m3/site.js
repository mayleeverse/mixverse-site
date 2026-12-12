// The website's main menu: the game's own menu meadow (js/menu3d: meadow, scenery, lens, solid menu words and icons),
// run on its own in the page. The page's sections are the menu words; choosing one swings the camera round her to that
// section's shot while the words fold away, then its panel flies in (the panels themselves are page markup, index.html).
import * as THREE from 'three';
import { createMeadow, SUN } from './js/meadow.js';
import { createScenery } from './js/scenery.js';
import { createPost } from './js/post.js';
import { createWords } from './js/words.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const D = Math.PI / 180;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const lerp = (a, b, k) => a + (b - a) * k;
const eio = (u) => { u = clamp(u, 0, 1); return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; };
const eio5 = (u) => { u = clamp(u, 0, 1); return u < 0.5 ? 16 * u ** 5 : 1 - Math.pow(-2 * u + 2, 5) / 2; };

// the game's shots (js/menu3d/index.js SHOTS); the panel shots keep her on the left of the picture, the panel on the right
const HER = V(0, 0, 0);
const SHOTS = {
  title: { p: V(-0.95, 1.62, 4.1), l: V(0.5, 1.22, 0), fov: 31, f: V(0, 1.4, 0), roll: -1.2 },
  menu: { p: V(1.05, 1.6, 3.75), l: V(0.85, 1.2, 0), fov: 31.5, f: V(0, 1.4, 0), roll: 1.0 },
  music: { p: V(-0.7, 1.66, 4.6), l: V(1.15, 1.15, 0.2), fov: 33, f: V(0, 1.36, 0), roll: -0.6 },
  chars: { p: V(-0.26, 1.52, 3.88), l: V(1.11, 1.1, 0.27), fov: 32.9, f: V(0, 1.36, 0), roll: 0.0 },
  // (WORLD: off her right shoulder, out over the field to the dreamy town on the horizon, left of the panel)
  world: { p: V(1.3, 1.85, 3.2), l: V(17.0, 2.9, -44.5), fov: 35, f: V(9, 3, -120), roll: 0.0 },
  trailer: { p: V(0.25, 1.72, 5.4), l: V(0.35, 1.18, 0), fov: 33, f: V(0, 1.4, 0), roll: 0.0 },
  download: { p: V(-1.6, 1.7, 3.3), l: V(1.0, 1.2, 0.5), fov: 34, f: V(0, 1.36, 0), roll: 0.8 },
};
// the opening film (the game's, landing on the menu shot)
const INTRO = { dur: 6.6, keys: [
  [0.0, V(7.5, 7.8, 20), V(-6, 6.2, -40)],
  [1.6, V(5.2, 5.0, 14.5), V(-3, 2.4, -20)],
  [3.2, V(2.8, 2.3, 8.6), V(0.4, 1.2, -2)],
  [4.7, V(1.2, 1.72, 5.6), V(0.5, 1.15, 0)],
  [6.6, SHOTS.menu.p, SHOTS.menu.l],
] };

export const ITEMS = [
  { id: 'music', en: 'MUSIC', jp: 'ミュージック' },
  { id: 'chars', en: 'CHARACTERS', jp: 'キャラクター' },
  { id: 'world', en: 'WORLD', jp: 'ワールド' },
  { id: 'trailer', en: 'TRAILER', jp: 'トレーラー' },
  { id: 'download', en: 'DOWNLOAD', jp: 'ダウンロード' },
];

export function createSite(opts) {
  const canvas = opts.canvas, mobile = opts.mobile, reduce = opts.reduceMotion;
  const R = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false });
  R.outputColorSpace = THREE.SRGBColorSpace;
  let pr = Math.min(window.devicePixelRatio || 1, mobile ? 1 : 1.5);
  const Q = mobile ? { near: 50000, mid: 22000, stalks: 400, flowers: 1100, orbs: 24, cosmos: 500, petals: 350 } : { near: 140000, mid: 60000, cosmos: 1100, petals: 700 };
  const meadow = createMeadow(Q);
  const scenery = createScenery(meadow, Q);
  const post = createPost(R);
  const words = createWords({ base: 'assets/m3/' }), over = new THREE.Scene(); over.add(words.group);
  const cam = new THREE.PerspectiveCamera(30, 16 / 9, 0.05, 1500);

  // ---- her: the character render standing in the grass, turned to the lens, a soft shadow under her feet
  const herG = new THREE.Group(); herG.position.set(HER.x, meadow.groundH(HER.x, HER.z) - 0.02, HER.z); meadow.scene.add(herG);
  const herMat = new THREE.MeshBasicMaterial({ transparent: true, alphaTest: 0.35, depthWrite: true, color: new THREE.Color(0.93, 0.86, 0.86), toneMapped: false });
  const her = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), herMat); herG.add(her);
  const herB = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), herMat.clone()); herB.material.opacity = 0; herB.visible = false; herG.add(herB);
  const TEX = {}, LOADER = new THREE.TextureLoader();
  // (the site's line-up renders: crouched in the flowers, R1NNER sat in the grass, Carson stood; heights in metres)
  const H = { syaski: 1.2, alki: 1.2, r1nner: 0.92, carl: 1.3 };
  function tex(id) {
    return TEX[id] || (TEX[id] = new Promise((res) => LOADER.load(`assets/line_${id}.webp`, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; res(t); }, undefined, () => res(null))));
  }
  function fitPlane(m, t, id) { const h = H[id] || 1.62, w = h * t.image.width / t.image.height; m.scale.set(w, h, 1); m.position.y = h / 2; }
  const W = { who: 'syaski', swapT: -9 };
  tex('syaski').then((t) => { if (!t) return; herMat.map = t; herMat.needsUpdate = true; fitPlane(her, t, 'syaski'); });
  // (a character switch: the old one spins away edge-on while the new one spins in, like the game's character select)
  async function setWho(id) {
    if (id === W.who || !H[id]) return; const t = await tex(id); if (!t) return;
    W.who = id; W.next = { t, id }; W.swapT = clockT;
  }
  { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 4, 64, 64, 62);
    g.addColorStop(0, 'rgba(0,0,0,0.7)'); g.addColorStop(0.45, 'rgba(0,0,0,0.35)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, color: 0x1a2a10 }));
    m.rotation.x = -Math.PI / 2; m.position.set(HER.x, meadow.groundH(HER.x, HER.z) + 0.015, HER.z); meadow.scene.add(m); }

  // ---- the words, laid out in the menu shot's view (the game's layout: a staggered, tilted stack on the right)
  const L = (() => {
    const c = new THREE.PerspectiveCamera(SHOTS.menu.fov, 16 / 9, 0.05, 100); c.position.copy(SHOTS.menu.p); c.lookAt(SHOTS.menu.l); c.updateMatrixWorld(true);
    const n = ITEMS.length, th = Math.tan(SHOTS.menu.fov * D / 2), herD = -SHOTS.menu.f.clone().applyMatrix4(c.matrixWorldInverse).z;
    const ROLL = [-5, 4, -3.5, 5.5, -4.5, 3], YAW = [-30, -13, -38, 9, -22, -7];
    const step = Math.min(0.26, 1.5 / Math.max(5, n));
    return ITEMS.map((it, i) => {
      const d = herD * 0.56, hh = th * d, sp = step * hh * 2 * (1 - 2 * (40 / 640) * 1.15) * 0.5;
      const fy = ((n - 1) / 2 - i) * sp / hh;
      const p = V(hh * 16 / 9 * 0.3, fy * hh, -d).applyMatrix4(c.matrixWorld);
      const q = c.quaternion.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, ROLL[i] * D)));
      return { p: p.toArray(), q, yaw: YAW[i] * D, fwd: V(0, 0, 1).applyQuaternion(c.quaternion), s: 0.6, kind: [0, 1, 2, 3, 4][i], hl: [0, 1, 2, 3, 4][i], delay: i * 0.07 };
    });
  })();
  // (measured, not guessed, as in the game: each word with its Japanese name projected through the menu shot, chosen and
  // not, then sized and moved so the stack fills the free column on the right inside a safe margin, right ends stepping)
  const FIT = { x0: 600, x1: 1240 - 24, y0: 100, y1: 600, step: [0, 74, 22, 100, 36] };
  function fitWords() {
    const c = new THREE.PerspectiveCamera(SHOTS.menu.fov, 16 / 9, 0.05, 100); c.position.copy(SHOTS.menu.p); c.lookAt(SHOTS.menu.l); c.updateMatrixWorld(true); c.updateProjectionMatrix();
    const box = new THREE.Box3(), v = V(), right = V(1, 0, 0).applyQuaternion(c.quaternion), up = V(0, 1, 0).applyQuaternion(c.quaternion), fwd = V(0, 0, -1).applyQuaternion(c.quaternion);
    const grow = (b, o) => { if (!o || !o.visible) return; box.setFromObject(o); if (box.isEmpty()) return;
      for (let i = 0; i < 8; i++) { v.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).project(c); const x = (v.x * 0.5 + 0.5) * 1280, y = (0.5 - v.y * 0.5) * 720; b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y); } };
    const measure = () => words.list.map((w, i) => { const b = [1e9, 1e9, -1e9, -1e9], y0 = w.L.yaw ?? 0;
      for (const [sel, yaw] of [[0, y0], [1, y0 * 0.28 - 7 * D], [1, y0 * 0.28 + 7 * D]]) {
        w.sel = sel; w.yaw = yaw; w.yv = 0; words.update(0, 0, 1, sel ? i : -1, 0); if (sel) { words.snapRibbon(i); words.update(0, 0, 1, i, 0); }
        w.g.updateMatrixWorld(true); grow(b, w.T.group); grow(b, w.J?.group); grow(b, w.icon);
      }
      w.sel = 0; w.yaw = y0; w.yv = 0; return b; });
    const n = ITEMS.length, slot = (FIT.y1 - FIT.y0) / n;
    for (let pass = 0; pass < 3; pass++) {
      const B = measure();
      const SZ = B.map((b, i) => (L[i].s ?? 1) * Math.min((FIT.x1 - FIT.step[i] - FIT.x0) / (b[2] - b[0]), slot * 1.22 / (b[3] - b[1])));
      L.forEach((l, i) => { const b = B[i], s1 = SZ[i], sc = s1 / (l.s ?? 1), cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2, hw = (b[2] - b[0]) * sc / 2;
        const d = V().fromArray(l.p).sub(c.position).dot(fwd), mpp = 2 * d * Math.tan(SHOTS.menu.fov * Math.PI / 360) / 720;
        const tx = FIT.x1 - FIT.step[i] - hw, ty = FIT.y0 + slot * (i + 0.5);
        l.p = V().fromArray(l.p).addScaledVector(right, (tx - cx) * mpp).addScaledVector(up, -(ty - cy) * mpp).toArray(); l.s = s1; });
      words.build(ITEMS, L);
    }
    words.update(0, 0, 0, -1, 0);
  }
  const ready = words.ready.then(() => { words.build(ITEMS, L); fitWords(); });

  // ---- the camera: shots, the swing round her between them (the game's move), a handheld drift and a push on the kicks
  const camS = { p: SHOTS.menu.p.clone(), l: SHOTS.menu.l.clone(), fov: 31.5, f: SHOTS.menu.f.clone(), roll: 1 };
  const snap = (s) => ({ p: s.p.clone(), l: s.l.clone(), fov: s.fov, f: s.f.clone(), roll: s.roll || 0 });
  let move = null, clockT = 0;
  const cyl = (p) => ({ a: Math.atan2(p.x - HER.x, p.z - HER.z), r: Math.hypot(p.x - HER.x, p.z - HER.z), y: p.y });
  function moveTo(name, dur = 1.35) { move = { from: snap(camS), to: snap(SHOTS[name]), t0: clockT, dur: reduce ? 0.01 : dur }; }
  function moveFrame() {
    const m = move, u = (clockT - m.t0) / m.dur, k = eio5(u), A = cyl(m.from.p), B = cyl(m.to.p);
    let da = B.a - A.a; da = Math.atan2(Math.sin(da), Math.cos(da));
    const a = A.a + da * k, r = lerp(A.r, B.r, k) - Math.sin(k * Math.PI) * 0.25, y = lerp(A.y, B.y, k) + Math.sin(k * Math.PI) * 0.12;
    camS.p.set(HER.x + Math.sin(a) * r, y, HER.z + Math.cos(a) * r);
    camS.l.lerpVectors(m.from.l, m.to.l, eio(u * 1.08)); camS.f.lerpVectors(m.from.f, m.to.f, k);
    camS.fov = lerp(m.from.fov, m.to.fov, k); camS.roll = lerp(m.from.roll, m.to.roll, k) + Math.sin(k * Math.PI) * 2.0 * Math.sign(da || 1);
    if (u >= 1) move = null;
  }
  // the opening film: eased through its keys (Catmull-Rom through the lens and look points)
  const film = { on: false, t0: 0 };
  const cr = (keys, idx, u) => { const P = (i) => keys[clamp(i, 0, keys.length - 1)]; const p0 = P(idx - 1), p1 = P(idx), p2 = P(idx + 1), p3 = P(idx + 2), u2 = u * u, u3 = u2 * u;
    return V().addScaledVector(p0, -0.5 * u3 + u2 - 0.5 * u).addScaledVector(p1, 1.5 * u3 - 2.5 * u2 + 1).addScaledVector(p2, -1.5 * u3 + 2 * u2 + 0.5 * u).addScaledVector(p3, 0.5 * u3 - 0.5 * u2); };
  function filmAt(t) {
    const K = INTRO.keys, T = K.map(k => k[0]), tt = clamp(eio(t / INTRO.dur) * INTRO.dur, 0, INTRO.dur - 1e-4);
    let i = 0; while (i < K.length - 2 && tt > T[i + 1]) i++;
    const u = (tt - T[i]) / (T[i + 1] - T[i]);
    camS.p.copy(cr(K.map(k => k[1]), i, u)); camS.l.copy(cr(K.map(k => k[2]), i, u));
    const k = clamp(t / INTRO.dur, 0, 1); camS.fov = lerp(44, SHOTS.menu.fov, eio(k)); camS.roll = lerp(-4, SHOTS.menu.roll, eio(k));
    camS.f.lerpVectors(V(0, 2, -30), SHOTS.menu.f, eio(clamp((t - 2.4) / 3.6, 0, 1)));
  }

  // ---- state the page drives
  const S = { mode: 'title', sel: 0, hover: -1, wordsK: 0, wordsOn: false, beat: 0, kick: 0, panelShot: null, portrait: false };
  function start() { if (S.mode !== 'title') return; S.mode = 'intro'; film.on = true; film.t0 = clockT; if (reduce) film.t0 -= INTRO.dur; }
  function open(id) { S.wordsOn = false; S.mode = 'panel'; moveTo(id in SHOTS ? id : 'trailer', 1.4); }
  function home() { S.mode = 'menu'; moveTo('menu', 1.3); setTimeout(() => { if (S.mode === 'menu') S.wordsOn = true; }, reduce ? 0 : 650); }

  // ---- size: the picture keeps the game's 16:9 framing across, taller screens zoom out to keep it; phones stand her mid-picture
  let vw = 0, vh = 0;
  function resize() {
    const w = window.innerWidth, h = window.innerHeight; if (w === vw && h === vh) return; vw = w; vh = h;
    R.setPixelRatio(pr); R.setSize(w, h, false); cam.aspect = w / h; S.portrait = w / h < 1.05; cam.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize); resize();
  const fovFor = (f) => { const a = cam.aspect; if (a >= 16 / 9) return f; const hf = 2 * Math.atan(Math.tan(f * D / 2) * (16 / 9)) / D; return 2 * Math.atan(Math.tan(hf * D / 2) / a) / D; };

  // ---- the mouse on the words
  const ndc = new THREE.Vector2();
  function pickAt(x, y) { if (S.mode !== 'menu' || S.wordsK < 0.9 || S.portrait) return -1; ndc.set(x / vw * 2 - 1, -(y / vh) * 2 + 1); return words.pick(ndc, cam); }

  // ---- the frame
  const _sp = V(), _fw = V(), _lk = V(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
  let last = performance.now(), slow = 0, frames = 0, stopped = false, skipDraw = false;
  function frame(now, fixed) {
    if (stopped) return; if (!opts.manual) requestAnimationFrame(frame);
    if (document.hidden && !fixed) { last = now; return; }
    const dt = fixed || Math.min(0.05, (now - last) / 1000); last = now; clockT += dt; const t = clockT;
    // (a slow machine drops its resolution once, rather than stutter)
    frames++; if (!fixed && frames > 30 && frames < 150) { slow = slow * 0.95 + (dt > 1 / 38 ? 1 : 0) * 0.05; if (slow > 0.6 && pr > 0.6) { pr *= 0.72; vw = 0; resize(); slow = 0; } }
    const A = opts.audio?.() || { beat: 0, kick: 0 }; S.beat = A.beat; S.kick = A.kick;

    if (S.mode === 'title') {   // (before the click: the film's first key, drifting slowly over the field)
      const k = 0.5 + 0.5 * Math.sin(t * 0.08); camS.p.copy(INTRO.keys[0][1]).add(V(Math.sin(t * 0.11) * 1.2, k * 0.6, -t * 0.05 % 3)); camS.l.copy(INTRO.keys[0][2]); camS.fov = 44; camS.roll = -4; camS.f.set(0, 2, -30);
    } else if (film.on) {
      const ft = t - film.t0; filmAt(ft);
      if (ft >= INTRO.dur) { film.on = false; Object.assign(camS, snap(SHOTS.menu)); S.mode = 'menu'; S.wordsOn = true; opts.onMenu?.(); }
    } else if (move) moveFrame();

    // the words: in when on, folding out backwards when not
    const wt = S.wordsOn && !S.portrait ? 1 : 0; S.wordsK = wt ? Math.min(1, S.wordsK + dt / 1.1) : Math.max(0, S.wordsK - dt / 0.5);
    words.group.visible = S.wordsK > 0.001;
    if (words.list.length) words.update(t, dt, S.wordsK, S.hover >= 0 ? S.hover : S.sel, S.beat);

    // her: turned to the lens (about her own upright), a little sway, a lift on the kick; a switch spins her round
    { const yaw = Math.atan2(cam.position.x - herG.position.x, cam.position.z - herG.position.z);
      const st = t - W.swapT; let spin = 0;
      if (st >= 0 && st < 0.62 && W.next) { const u = st / 0.62; spin = u < 0.5 ? eio(u * 2) * Math.PI / 2 : -Math.PI / 2 * (1 - eio((u - 0.5) * 2));
        if (u >= 0.5 && W.next) { herMat.map = W.next.t; herMat.needsUpdate = true; fitPlane(her, W.next.t, W.next.id); W.nextDone = true; } }
      if (st >= 0.62 && W.next) W.next = null;
      herG.rotation.set(0, yaw + spin, 0); her.rotation.z = Math.sin(t * 1.3) * 0.012; her.position.x = Math.sin(t * 1.3) * 0.006;
      her.position.y = her.scale.y / 2 + S.kick * 0.012 + (st >= 0 && st < 0.62 ? Math.sin(st / 0.62 * Math.PI) * 0.08 : 0); }

    // the lens: shot + a slow handheld drift + a push on the kicks
    const hand = reduce ? 0 : 1;
    cam.position.copy(camS.p).add(V(Math.sin(t * 0.37) * 0.018, Math.sin(t * 0.53 + 1) * 0.012, Math.sin(t * 0.29 + 2) * 0.014).multiplyScalar(hand));
    // (phones: a closer lens on her, looking a little below her so she stands in the top half, clear of the words and panels)
    const pk = S.portrait && S.mode !== 'title' ? 1 : 0;
    if (pk) { const toHer = V(HER.x, 0.9, HER.z).sub(cam.position); cam.position.addScaledVector(toHer, 0.22); _lk.copy(camS.l).lerp(V(HER.x, 0.9, HER.z), 0.75); _lk.y -= 0.55; cam.lookAt(_lk); }
    else cam.lookAt(camS.l); _q.setFromEuler(_e.set(0, 0, (camS.roll + Math.sin(t * 0.41) * 0.25 * hand) * D)); cam.quaternion.multiply(_q);
    cam.fov = pk ? (camS.fov - S.kick * 0.35 * hand) * 1.55 : fovFor(camS.fov - S.kick * 0.35 * hand * (S.mode === 'menu' ? 1 : 0.4)); cam.updateProjectionMatrix();
    post.P.focus = Math.max(0.5, cam.position.distanceTo(camS.f));
    _sp.copy(cam.position).addScaledVector(SUN, 800).project(cam); cam.getWorldDirection(_fw);
    { const k = clamp((_fw.dot(SUN) - 0.42) / 0.4, 0, 1), vis = _sp.z < 1 ? k * k * (3 - 2 * k) : 0; post.P.sun.set(_sp.x * 0.5 + 0.5, _sp.y * 0.5 + 0.5, vis); }

    meadow.U.uPress.value.set(HER.x, HER.z, 0.32, 0.55);
    meadow.update(t, dt); scenery.update(t, dt, cam);
    if (!skipDraw) post.render(meadow.scene, cam, t, over);
  }
  if (!opts.manual) requestAnimationFrame(frame);
  // (tests: ?test steps the clock by hand - __site.step(seconds, frames drawn) - with the draw loop stopped)
  window.__site = { S, cam, post, R, step(sec, draws = 1) { const n = Math.max(1, Math.round(sec / 0.05)); for (let i = 0; i < n; i++) { const d = i >= n - draws; if (!d) skipDraw = true; frame(performance.now(), sec / n); skipDraw = false; } } };
  return { ready, S, start, open, home, setWho, pickAt, words, stop() { stopped = true; }, cam };
}
