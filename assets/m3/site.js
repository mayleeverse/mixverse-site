// mixverserhythm.com: the MiXVERSE turntable. A giant pastel record floats over a sea of clouds, flanked by speaker
// stacks that pump on the kick and stage beams that sweep the sky; the cast (the game's own VRM models) dance on its
// centre label to Syaski's menu song. Every control is built from the game's own sculpted UI pieces (ui.js): the
// sections are glossy plates floating over the record's front edge. Hit one: it slams down, the record scratch-spins, a
// ring of colour runs across the vinyl, confetti bursts, and the section pops up out of the record as a cluster of the
// game's pieces (titles in its 3D letters, pill plates, keycaps, cards, frames, buttons), each springing up on its own.
import * as THREE from 'three';
import { loadFaces, makeText, animLetters, INK } from './js/text3d.js';
import { loadIcons } from './js/icons.js';
import { loadChar } from './chars.js';
import { loadUI, piece, pill, text, textWidth, framed, PLUM, glint } from './ui.js';
import { SECTIONS, charPage, ORDER } from './content.js';
import { createEnv } from './env.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const D = Math.PI / 180;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const lerp = (a, b, k) => a + (b - a) * k;
const sm = (u) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
const eio = (u) => { u = clamp(u, 0, 1); return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; };
const SP = (u, w = 11, z = 7) => (u <= 0 ? 0 : 1 - Math.exp(-z * u) * Math.cos(w * u));   // (a spring 0 -> 1 with one small overshoot)
const toon = (() => { const d = new Uint8Array([90, 170, 255]); const t = new THREE.DataTexture(d, 3, 1, THREE.RedFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
const toonM = (c, o = {}) => new THREE.MeshToonMaterial({ color: c, gradientMap: toon, ...o });
let Y_TOP = 0, DAIS_Y = 0.82;
const CANDY = ['#ff4fa0', '#33b6ff', '#ffc83a', '#b46ef0', '#2fd29a', '#ff8a3d'];
const lighten = (c, k = 0.35) => '#' + new THREE.Color(c).lerp(new THREE.Color('#ffffff'), k).getHexString();

export function createSite(opts) {
  const canvas = opts.canvas, reduce = opts.reduceMotion, mobile = opts.mobile;
  const R = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  R.outputColorSpace = THREE.SRGBColorSpace; R.setClearColor('#f7cfe2');
  let pr = Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 1.75);
  const ENV = createEnv(R, { mobile }), scene = ENV.scene; Y_TOP = ENV.groundY; DAIS_Y = ENV.deckY;
  const cam = new THREE.PerspectiveCamera(34, 16 / 9, 0.05, 1500);
  const hud = new THREE.Scene(), hcam = new THREE.PerspectiveCamera(30, 16 / 9, 0.1, 50);
  const clock = { t: 0 };
  let portrait = false;

  const SZ = ENV.stageZ;
  const floaters = [], keys = [], clickables = [], confetti = [];
  const KEYPOS = (i, n) => { if (portrait) { const row = i < 3 ? 0 : 1, a = (row ? (i - 3.5) * 17 : (i - 1) * 15) * D, r = row ? 4.4 : 5.9; return { p: V(Math.sin(a) * r, Y_TOP + 0.65 + row * 0.25, Math.cos(a) * r - 0.2), yaw: a * 0.85 }; }
    const x = (i - (n - 1) / 2); return { p: V(x * 1.78, Y_TOP + 0.65 + Math.abs(x) * 0.06, 5.75 - x * x * 0.12), yaw: -x * 0.07 }; };

  // ---------------------------------------------------------------- the cast
  const CAST_AT = { syaski: [0, -0.45, 0], alki: [-1.25, -0.95, 12], r1nner: [1.25, -0.95, -12], neezoo: [-2.5, -1.55, 22], carson: [2.5, -1.55, -22] };
  const cast = {}, castG = new THREE.Group(); scene.add(castG);
  const castReady = Promise.all(Object.keys(CAST_AT).map(async (id, i) => {
    await new Promise(r => setTimeout(r, i * 150));
    try { const ch = await loadChar(id); const [x, z, yaw] = CAST_AT[id]; ch.scene.position.set(x, DAIS_Y, z); ch.scene.rotation.y = yaw * D;
      ch.pop = clock.t; castG.add(ch.scene); cast[id] = ch;
      const hit = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.7, 12), new THREE.MeshBasicMaterial({ visible: false })); hit.position.set(x, DAIS_Y + 0.85, z); hit.userData = { act: 'char:' + id, hoverK: 0 }; scene.add(hit); clickables.push(hit); ch.hit = hit;
    } catch (e) { console.warn('cast', id, e); } }));

  // ---------------------------------------------------------------- the UI kit in, then the keys, the stickers and the HUD
  const S = { mode: 'title', sec: null, sel: 0, hover: null, hoverObj: null, t0: 0, trans: null, who: 'syaski', ready: false, kick: 0, muted: false, scratch: -9, spin: 0, kbd: false };
  let ICONS = null;
  const ready = Promise.all([loadFaces('assets/m3/'), loadIcons('assets/m3/').then(I => { ICONS = I; }), loadUI()]).then(() => {
    SECTIONS.forEach((sec, i) => {
      const g = new THREE.Group(); scene.add(g); const inner = new THREE.Group(); g.add(inner);
      const tw = textWidth(sec.en, 0.62), w = Math.max(2.3, tw + 0.75);
      const plate = pill(w, 0.52, sec.color); inner.add(plate);
      const T = text(sec.en, 0.62, ['#ffffff'], { lod: 'hi', rims: true, shadow: PLUM, rimCols: [sec.dark ? PLUM : '#ffffff', PLUM] }); if (sec.dark) T.traverse(o => { if (o.isMesh && o.material.uniforms?.uTint.value.getHexString() === 'ffffff' && o.position.z === 0) o.material = o.material; });
      T.position.set(0, 0.05, 0.2); inner.add(T);
      const J = makeText(sec.jp, { size: 0.2, face: 'jp', color: () => ({ fi: new THREE.Color('#ffffff'), si: new THREE.Color(PLUM), fs: new THREE.Color('#fff'), ss: new THREE.Color(PLUM) }) });
      const jt = pill(J.width + 0.35, 0.22, PLUM); const jg = new THREE.Group(); jg.add(jt); J.group.position.z = 0.12; jg.add(J.group); jg.position.set(w * 0.22, -0.52, 0.15); jg.rotation.z = 0.06; inner.add(jg);
      const icon = ICONS.get(sec.icon, 0.85); icon.position.set(-w / 2 + 0.15, 0.55, 0.3); inner.add(icon);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.07, 8, 64), new THREE.MeshBasicMaterial({ color: sec.color, transparent: true, opacity: 0.8 })); ring.rotation.x = -Math.PI / 2; scene.add(ring);
      const hit = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, 1.8, 0.8), new THREE.MeshBasicMaterial({ visible: false })); hit.position.y = 0.1; inner.add(hit); hit.userData = { act: 'sec:' + sec.id }; clickables.push(hit);
      keys.push({ id: sec.id, sec, g, inner, icon, ring, hover: 0, press: -9, up: 0, i, w });
    });
    buildHud(); S.ready = true; resize(true);
    // (the pictures the pages use, loaded now so no frame ever shows empty)
    ['assets/cover_syaski.webp', 'assets/cover_alki.webp', 'assets/shot_garage.webp', 'assets/shot_garage2.webp', 'assets/trailer_poster.jpg', 'assets/trailer_poster_v.jpg'].forEach(src => texOf(src));
  });

  // ---------------------------------------------------------------- confetti (the game's little stickers, bursting)
  function burst(at, n = 26) { if (reduce) return; for (let i = 0; i < n; i++) { const nm = ['HEART_S', 'STAR_S', 'SPARKLE', 'SPARKLE_Y', 'PIXHEART'][i % 5], o = piece(nm); o.scale.setScalar(0.9 + Math.random() * 0.8);
    const a = Math.random() * Math.PI * 2, up = 4 + Math.random() * 4; o.position.copy(at); o.userData = { v: V(Math.cos(a) * (1.5 + Math.random() * 2.5), up, Math.sin(a) * (1.5 + Math.random() * 2.5) * 0.6 + 1), r: V(Math.random() * 6, Math.random() * 6, Math.random() * 6), t0: clock.t };
    scene.add(o); confetti.push(o); } }

  // ---------------------------------------------------------------- the HUD (the game's pieces, in their own scene)
  const H = {}, hudHits = [];
  const hit = (g, w, h, act) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ visible: false })); m.position.z = 0.3; m.userData.act = act; g.add(m); hudHits.push(m); return m; };
  function hudPill(label, col, act, ic, w0 = 0, dark = false) {
    const g = new THREE.Group(), T = text(label, 0.36, [dark ? PLUM : '#ffffff'], { lod: 'hi', rims: true, rimCols: [dark ? '#ffffff' : PLUM, PLUM] }), w = w0 || T.userData.w + (ic ? 1.0 : 0.6);
    g.add(pill(w, 0.42, col)); T.position.set(ic ? 0.28 : 0, 0.02, 0.16); g.add(T);
    if (ic) { const p = piece(ic); p.scale.setScalar(1.25); p.position.set(-w / 2 + 0.36, 0.02, 0.2); g.add(p); g.userData.ic = p; }
    g.userData.T = T; g.userData.w = w; hit(g, w + 0.3, 0.8, act); hud.add(g); return g;
  }
  function buildHud() {
    H.home = new THREE.Group(); hud.add(H.home);
    H.home.add(pill(3.2, 0.62, '#ffffff'));
    new THREE.TextureLoader().load('assets/mark.webp', (t) => { t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.81), new THREE.MeshBasicMaterial({ map: t, alphaTest: 0.4 })); m.position.set(-1.25, 0.1, 0.22); H.home.add(m); });
    const ht = text('MIXVERSE', 0.42, ['#ff4fa0', '#ff8cc6', '#ff4fa0', '#33b6ff', '#ffc83a', '#ff4fa0', '#b46ef0', '#ff4fa0'], { lod: 'hi', rims: true, shadow: PLUM }); ht.position.set(0.25, 0.12, 0.2); H.home.add(ht);
    const hs = pill(1.5, 0.16, PLUM); hs.position.set(0.25, -0.32, 0.22); H.home.add(hs); const hst = text('PRE-ALPHA', 0.18, ['#ffffff'], { rims: false }); hst.position.set(0.25, -0.32, 0.3); H.home.add(hst);
    const cr = piece('CROWN'); cr.scale.setScalar(0.9); cr.position.set(-1.25, 0.62, 0.3); cr.rotation.z = 0.3; H.home.add(cr);
    hit(H.home, 3.4, 1.0, 'home');
    H.sign = hudPill('SIGN IN', '#ffc83a', 'signin', 'COIN', 0, true);
    H.back = hudPill('BACK', '#ffffff', 'back', 'ARROW', 0, true);
    H.music = hudPill('MUSIC ON', PLUM, 'music', 'VINYL', 3.3);
    H.eq = [0, 1, 2].map(i => { const b = piece('EQ_BAR'); b.position.set(1.2 + i * 0.2, 0, 0.25); H.music.add(b); return b; });
    H.music.userData.T.position.x = -0.05;
    H.prev = new THREE.Group(); H.next = new THREE.Group();
    for (const [g, d, act] of [[H.prev, -1, 'prev'], [H.next, 1, 'next']]) { const a = piece('ARROW', { a: '#ff4fa0' }); a.scale.set(-d * 2.2, 2.2, 2.2); g.add(a); hit(g, 1.2, 1.3, act); hud.add(g); }
    H.dots = new THREE.Group(); hud.add(H.dots);
    H.press = text('CLICK TO START', 0.62, CANDY, { lod: 'hi', rims: true, shadow: PLUM }); hud.add(H.press);
    H.load = new THREE.Group(); hud.add(H.load);
    layoutHud();
  }
  function setLoad(str) { if (H.load.userData.s === str) return; H.load.userData.s = str; H.load.clear(); const T = text(str, 0.24, [PLUM], { rims: false }); const p = pill(T.userData.w + 0.5, 0.28, '#ffffff'); H.load.add(p); T.position.z = 0.16; H.load.add(T); }
  function setDots(n, i, c) { const k = n + '|' + i + '|' + c; if (H.dots.userData.k === k) return; H.dots.userData.k = k; H.dots.clear(); for (let j = 0; j < n; j++) { const h = piece('HEART_S', { a: j === i ? c : '#d9c6e6' }); h.scale.setScalar(j === i ? 1.6 : 1.2); h.position.x = (j - (n - 1) / 2) * 0.45; H.dots.add(h); } }
  function layoutHud() {
    if (!H.home) return; const d = 12, hh = d * Math.tan(hcam.fov * D / 2), hw = hh * hcam.aspect, m = hw * 0.035 + 0.2, s = portrait ? Math.min(0.85, hw / 3.9) : Math.min(1, hw / 9);
    for (const k of [H.home, H.sign, H.back, H.music, H.prev, H.next, H.dots, H.load]) k.scale.setScalar(s);
    H.home.position.set(-hw + m + 1.7 * s, hh - m - 0.45 * s, -d); H.sign.position.set(hw - m - H.sign.userData.w / 2 * s, hh - m - 0.35 * s, -d);
    H.back.position.set(-hw + m + H.back.userData.w / 2 * s, -hh + m + 0.35 * s, -d); H.music.position.set(hw - m - H.music.userData.w / 2 * s, -hh + m + 0.35 * s, -d);
    const py = portrait ? -hh + m + 1.3 * s : -hh + m + 0.45 * s;
    H.prev.position.set(-1.9 * s, py, -d); H.next.position.set(1.9 * s, py, -d); H.dots.position.set(0, py, -d);
    H.press.position.set(0, -hh * 0.55, -d); H.press.scale.setScalar(Math.min(1, hw / 6)); H.load.position.set(0, -hh * 0.55 - 0.85 * Math.min(1, hw / 6), -d);
  }

  // ---------------------------------------------------------------- a section's page: the game's pieces, flowed into rows
  const TEX = new Map(), tload = new THREE.TextureLoader();
  const texOf = (src) => { if (!TEX.has(src)) { const t = tload.load(src); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; TEX.set(src, t); } return TEX.get(src); };
  let video = null, vidTex = null;
  function item(it, sec) {   // -> { g, w, h, act }
    const g = new THREE.Group(); let w = 1, h = 1;
    const C = it.c || sec?.color || '#ff4fa0';
    switch (it.k) {
      case 'title': { const s = it.small ? 0.62 : 0.86, T = text(it.s, s, it.cols || CANDY, { lod: 'hi', rims: true, shadow: PLUM }); g.add(T); w = T.userData.w; h = 0.62 * s + 0.35;
        if (it.mascot) { const m = piece(it.mascot); const sc = { CLOUD: 0.45, BUNNY: 1.1, METRONOME: 1.6, NOTE2: 1.7, BADGE: 1.5, COIN: 1.7, BUBBLE: 1.6, HEART_GING: 1.5, SPARKLE_Y: 2.2, STAR: 2.0, MARK_X: 1.6, MARK_BOLT: 1.6, MARK_DIAMOND: 1.6 }[it.mascot] || 1.5;
          m.scale.setScalar(sc); m.position.set(w / 2 + 0.25, 0.45 * s, 0.2); m.userData.bob = 1; g.add(m); w += 0.7; g.children[0].position.x -= 0.35; m.position.x -= 0.35; } break; }
      case 'line': { const T = text(it.s, 0.32, [it.c ? it.c : PLUM], { rims: false }); w = T.userData.w + 0.6 + (it.icon ? 0.45 : 0); h = 0.56;
        g.add(pill(w, 0.36, '#ffffff')); T.position.set(it.icon ? 0.22 : 0, 0, 0.16); g.add(T);
        if (it.icon) { const p = piece(it.icon); p.scale.setScalar(0.85); p.position.set(-w / 2 + 0.38, 0, 0.2); g.add(p); } break; }
      case 'kicker': { const T = text(it.s, 0.22, ['#ffffff'], { rims: false }); w = T.userData.w + 0.4; h = 0.38; g.add(pill(w, 0.22, PLUM)); T.position.z = 0.14; g.add(T); break; }
      case 'chip': { const T = text(it.s, 0.3, ['#ffffff'], { lod: 'hi', rims: 'r1', rimCols: [PLUM] }); w = T.userData.w + 0.55 + (it.icon ? 0.42 : 0); h = 0.56;
        g.add(pill(w, 0.34, C)); T.position.set(it.icon ? 0.2 : 0, 0, 0.16); g.add(T);
        if (it.icon) { const p = piece(it.icon, { a: '#ffffff', body: '#ffffff' }); p.scale.setScalar(it.icon === 'PLAY_TRI' ? 1.1 : 0.9); p.position.set(-w / 2 + 0.36, 0, 0.2); g.add(p); } break; }
      case 'btn': { const s = it.big ? 1.25 : 1, jp = /[^\x20-\x7e]/.test(it.s);
        let T; if (jp) { const M = makeText(it.s, { size: 0.36, face: 'mv', color: () => ({ fi: new THREE.Color('#ffffff'), si: new THREE.Color(PLUM), fs: new THREE.Color('#fff'), ss: new THREE.Color(PLUM) }) }); T = M.group; T.userData.w = M.width; }
        else T = text(it.s, 0.4, [it.dark ? PLUM : '#ffffff'], { lod: 'hi', rims: true, shadow: PLUM, rimCols: [it.dark ? '#ffffff' : PLUM, PLUM] });
        w = (T.userData.w + 1.15) * s; h = 0.95 * s;
        const b = piece('PLAYBTN', { a: C, b: lighten(C, 0.4) }); b.scale.set(w / 2.05, 0.78 * s / 0.77, 1); g.add(b);
        T.scale.multiplyScalar(s); T.position.set(0.28 * s, jp ? -0.12 * s : 0.02, 0.18); g.add(T);
        if (it.icon) { const p = piece(it.icon, { a: '#ffffff', body: '#ffffff' }); p.scale.setScalar((it.icon === 'PLAY_TRI' ? 1.3 : 1.1) * s); p.position.set(-w / 2 + 0.45 * s, 0, 0.22); g.add(p); }
        g.userData.act = it.act; break; }
      case 'key': case 'space': { const sp = it.k === 'space', kc = sp ? pill(1.9, 0.5, '#ffd0e7') : piece('KEYCAP'); if (!sp) kc.scale.setScalar(1.55); g.add(kc); w = sp ? 2.0 : 0.78; h = 0.85;
        let T; if (!sp && it.s === ';') { const M = makeText(';', { size: 0.5, face: 'display', color: () => ({ fi: new THREE.Color(PLUM), si: new THREE.Color(PLUM), fs: new THREE.Color(PLUM), ss: new THREE.Color(PLUM) }) }); T = M.group; T.position.y = 0.0; }
        else T = text(sp ? 'SPACE' : it.s, sp ? 0.34 : 0.44, [PLUM], { lod: 'hi', rims: 'r1', rimCols: ['#ffffff'] });
        T.position.z = 0.2; g.add(T); if (sp) { const hh = piece('HEART_S'); hh.scale.setScalar(1.3); hh.position.set(0.82, 0.18, 0.25); g.add(hh); } g.userData.keyCap = 1; break; }
      case 'diff': { const c = piece('DIFF_CARD', { a: C }); c.scale.setScalar(1.25); g.add(c); w = 1.4; h = 1.05;
        const L = text(it.s, 0.2, ['#ffffff'], { lod: 'hi', rims: 'r1', rimCols: [PLUM] }); L.position.set(0, 0.28, 0.16); g.add(L);
        const N = text(String(it.n), 0.5, [C], { lod: 'hi', rims: true, rimCols: ['#ffffff', PLUM] }); N.position.set(0, -0.12, 0.18); g.add(N); break; }
      case 'judge': { const T = text(it.s, 0.5, [C], { lod: 'hi', rims: true, shadow: PLUM }); g.add(T); w = T.userData.w + 0.1; h = 0.6; T.userData.wob = 1; break; }
      case 'cover': { const f = framed(texOf(it.src), 2.3, 2.3, C); g.add(f); w = 2.45; h = 2.45; const hs = piece('HEART'); hs.scale.setScalar(0.8); hs.position.set(1.0, 1.0, 0.25); g.add(hs); break; }
      case 'shot': { const f = framed(texOf(it.src), 3.4, 1.95, C); g.add(f); w = 3.55; h = 2.1; break; }
      case 'video': { const vw = portrait ? 2.6 : 5.6, vh = portrait ? 4.6 : 3.15; const f = framed(texOf(portrait ? 'assets/trailer_poster_v.jpg' : 'assets/trailer_poster.jpg'), vw, vh, C); g.add(f); w = vw + 0.1; h = vh + 0.15;
        if (!video) { video = document.createElement('video'); video.playsInline = true; video.preload = 'metadata'; video.crossOrigin = 'anonymous'; }
        const src = portrait ? 'assets/trailer_v.mp4' : 'assets/trailer.mp4'; if (!video.src.endsWith(src)) video.src = src;
        vidTex ||= new THREE.VideoTexture(video); vidTex.colorSpace = THREE.SRGBColorSpace;
        const vm = new THREE.Mesh(new THREE.PlaneGeometry(vw * 0.84, vh * 0.84), new THREE.MeshBasicMaterial({ map: vidTex, toneMapped: false })); vm.position.z = 0.1; vm.visible = false; g.add(vm); g.userData.vm = vm; g.userData.act = 'video'; break; }
      case 'feat': { const p = piece(it.icon, it.icon === 'PLUSBTN' ? { a: '#2fd29a' } : null); p.scale.setScalar(it.icon === 'CROWN' || it.icon === 'BUBBLE' ? 2.1 : 2.3); p.position.y = 0.35; p.userData.bob = 1; g.add(p);
        const T = text(it.s, 0.28, ['#ffffff'], { lod: 'hi', rims: 'r1', rimCols: [PLUM] }), pw = T.userData.w + 0.5; const pl = pill(pw, 0.3, CANDY[(it.s.length) % 5]); pl.position.y = -0.55; g.add(pl); T.position.set(0, -0.55, 0.15); g.add(T);
        w = Math.max(1.9, pw + 0.2); h = 1.75; g.position.y = 0; break; }
      case 'car': { const T = text(it.s, 0.38, [PLUM], { lod: 'lo', rims: 'r1', rimCols: ['#ffffff'] }), W2 = text(it.who, 0.26, ['#ffffff'], { lod: 'hi', rims: 'r1', rimCols: [PLUM] });
        const cw = W2.userData.w + (it.coin ? 0.85 : 0.5); w = T.userData.w + cw + 0.95; h = 0.7;
        g.add(pill(w, 0.42, '#ffffff')); T.position.set(-w / 2 + 0.38 + T.userData.w / 2, 0, 0.16); g.add(T);
        const ch = pill(cw, 0.28, C); ch.position.set(w / 2 - cw / 2 - 0.12, 0, 0.12); g.add(ch); W2.position.set(w / 2 - cw / 2 - 0.12 + (it.coin ? 0.18 : 0), 0, 0.22); g.add(W2);
        if (it.coin) { const c = piece('COIN'); c.scale.setScalar(0.75); c.position.set(w / 2 - cw - 0.0, 0, 0.26); g.add(c); } break; }
      case 'step': { const kc = piece('KEYCAP'); kc.scale.setScalar(1.3); const N = text(it.n, 0.4, ['#ff4fa0'], { lod: 'hi', rims: true }); N.position.z = 0.2;
        const T = text(it.s, 0.3, [PLUM], { rims: false }), lw = T.userData.w + 0.6; w = 0.9 + lw; h = 0.72;
        kc.position.x = -w / 2 + 0.33; N.position.x = kc.position.x; g.add(kc, N); const p = pill(lw, 0.34, '#ffffff'); p.position.x = w / 2 - lw / 2; g.add(p); T.position.set(w / 2 - lw / 2, 0, 0.16); g.add(T); break; }
      case 'arrow': { const a = piece('ARROW', { a: C }); a.scale.set(-it.dir * 2.0, 2.0, 2.0); g.add(a); w = 1.1; h = 1.1; g.userData.act = it.act; break; }
      case 'dots': { for (let j = 0; j < it.n; j++) { const p = piece('HEART_S', { a: j === it.i ? C : '#d9c6e6' }); p.scale.setScalar(j === it.i ? 1.7 : 1.25); p.position.x = (j - (it.n - 1) / 2) * 0.42; g.add(p); } w = it.n * 0.42 + 0.2; h = 0.6; break; }
      case 'col': case 'row': { const parts = it.items.map(x => item(x, sec)); const gap = 0.2;
        if (it.k === 'col') { w = Math.max(...parts.map(p => p.w)); h = parts.reduce((a, p) => a + p.h, 0) + gap * (parts.length - 1); let y = h / 2;
          for (const p of parts) { p.g.position.set(0, y - p.h / 2, 0); y -= p.h + gap; g.add(p.g); } }
        else { w = parts.reduce((a, p) => a + p.w, 0) + gap * (parts.length - 1); h = Math.max(...parts.map(p => p.h)); let x = -w / 2;
          for (const p of parts) { p.g.position.set(x + p.w / 2, 0, 0); x += p.w + gap; g.add(p.g); } }
        return { g, w, h, sub: parts }; }
    }
    return { g, w, h };
  }
  // flow a page's items into rows; each item gets a pivot at its own foot so it can spring up out of the record
  const page = { g: new THREE.Group(), hinge: new THREE.Group(), flip: new THREE.Group(), items: [], hits: [], w: 1, h: 1, open: 0, flipT: -9, flipTo: null, flipDir: 1, n: 1, i: 0, pages: [], sec: null };
  scene.add(page.g); page.g.add(page.hinge); page.hinge.add(page.flip);
  const unclick = (h) => { const i = clickables.indexOf(h); if (i >= 0) clickables.splice(i, 1); };
  function buildPage(sec, i) {
    page.hits.forEach(unclick); page.hits = []; page.items = []; page.flip.clear(); page.vm = null;
    const items = sec.id === 'chars' ? charPage(S.who) : sec.pages[i]; page.n = sec.id === 'chars' ? 1 : sec.pages.length; page.i = i; page.sec = sec;
    const maxW = portrait ? 5.6 : 10.5, gapX = 0.28, gapY = 0.3, rows = []; let row = [], rw = 0;
    for (const it of items) { if (it.k === 'brk') { if (row.length) rows.push(row); row = []; rw = 0; continue; }
      const b = item(it, sec); if (row.length && rw + gapX + b.w > maxW) { rows.push(row); row = []; rw = 0; } row.push(b); rw += (row.length > 1 ? gapX : 0) + b.w; }
    if (row.length) rows.push(row);
    // (a row too wide for the page - a big title on a phone - is scaled down to fit)
    const H0 = rows.reduce((a, r) => a + Math.max(...r.map(b => b.h)), 0) + gapY * (rows.length - 1); let y = H0, n = 0; page.w = 0;
    for (const r of rows) { const rh = Math.max(...r.map(b => b.h)), w = r.reduce((a, b) => a + b.w, 0) + gapX * (r.length - 1), k = Math.min(1, maxW / w); let x = -w * k / 2;
      for (const b of r) { const piv = new THREE.Group(); piv.position.set(x + b.w * k / 2, y - rh / 2 - b.h * k / 2 * 0, 0); piv.scale.setScalar(k); b.g.position.y = 0; piv.add(b.g); page.flip.add(piv);
        const seed = n * 1.7; piv.userData = { idx: n++, rz: Math.sin(seed * 3.1) * 0.035, base: piv.position.clone() }; page.items.push({ piv, b });
        const act = b.g.userData.act || null; if (act) { const hm = new THREE.Mesh(new THREE.PlaneGeometry(b.w, b.h), new THREE.MeshBasicMaterial({ visible: false })); hm.position.z = 0.35; hm.userData = { act, g: b.g, hoverK: 0 }; b.g.add(hm); clickables.push(hm); page.hits.push(hm); }
        for (const sb of b.sub || []) { const sa = sb.g.userData.act; if (sa) { const hm = new THREE.Mesh(new THREE.PlaneGeometry(sb.w, sb.h), new THREE.MeshBasicMaterial({ visible: false })); hm.position.z = 0.35; hm.userData = { act: sa, g: sb.g, hoverK: 0 }; sb.g.add(hm); clickables.push(hm); page.hits.push(hm); } }
        if (b.g.userData.vm) page.vm = b.g.userData.vm;
        x += (b.w + gapX) * k; }
      page.w = Math.max(page.w, w * Math.min(1, maxW / w)); y -= rh + gapY; }
    page.h = H0; page.flip.position.y = 0; page.items.forEach(({ piv }) => { piv.position.y += 0.2; piv.userData.base.y = piv.position.y; });
    page.born = clock.t;
  }
  const US = () => portrait ? 0.48 : 0.4;   // (metres per kit unit)
  const PAGE_AT = () => { if (S.sec === 'chars') { const c = CAST_AT[S.who]; return portrait ? { p: V(c[0], DAIS_Y, c[1] + 1.4), yaw: 0, s: 0.3 } : { p: V(c[0] + 2.05, DAIS_Y, c[1] + 0.7), yaw: -0.22, s: 0.3 }; }
    return portrait ? { p: V(0, Y_TOP + 0.05, 4.3), yaw: 0, s: US() } : { p: V(2.5, Y_TOP + 0.05, 4.5), yaw: -0.2, s: US() }; };
  function pageShot() {
    const B = PAGE_AT(), n = V(Math.sin(B.yaw), 0, Math.cos(B.yaw)), w = page.w * B.s, h = page.h * B.s, c = B.p.clone().add(V(0, h / 2 + 0.1, 0));
    const fov = portrait ? 46 : 34, vf = fov * D / 2, hf = Math.atan(Math.tan(vf) * cam.aspect);
    const d = Math.max((h + 1.1) / 2 / Math.tan(vf), (w + 0.9) / 2 / Math.tan(hf)) * 1.03;
    if (S.sec === 'chars') { const ch = CAST_AT[S.who], mid = portrait ? V(ch[0], DAIS_Y + 1.05, ch[1] + 0.6) : V(ch[0] + 1.0, DAIS_Y + 0.95, ch[1] + 0.35);
      return { p: mid.clone().add(portrait ? V(0, 0.55, 6.8) : V(0, 0.45, 5.7)), l: mid, fov }; }
    // (wide screens: the page sits right of centre and the cast stands to its left, like the game's select screens)
    const left = V(-Math.cos(B.yaw), 0, Math.sin(B.yaw)), sh = portrait ? 0 : w * 0.24;
    return { p: c.clone().addScaledVector(n, d * (portrait ? 1 : 1.12)).addScaledVector(left, sh).add(V(0, 0.45, 0)), l: c.clone().addScaledVector(left, sh), fov };
  }

  // ---------------------------------------------------------------- the camera
  const HERO = () => portrait ? { p: V(0.6, 2.2, 15.5), l: V(0, 2.3, SZ), fov: 48 } : { p: V(1.4, 1.85, 11.5), l: V(0, 2.15, SZ), fov: 34 };
  const camS = { p: V(0, 18, 26), l: V(0, 0, 0), fov: 40, f: null };
  let move = null;
  function moveTo(to, dur = 1.3, lift = 0.6) { move = { from: { p: camS.p.clone(), l: camS.l.clone(), fov: camS.fov }, to, t0: clock.t, dur: reduce ? 0.01 : dur, lift }; }
  function camFrame() { if (!move) return; const u = (clock.t - move.t0) / move.dur, k = eio(u);
    camS.p.lerpVectors(move.from.p, move.to.p, k).add(V(0, Math.sin(k * Math.PI) * move.lift, 0)); camS.l.lerpVectors(move.from.l, move.to.l, eio(u * 1.1)); camS.fov = lerp(move.from.fov, move.to.fov ?? move.from.fov, k);
    if (u >= 1) move = null; }

  // ---------------------------------------------------------------- the flow
  function start() { if (S.mode !== 'title') return; S.mode = 'intro'; S.t0 = clock.t; }
  function openSec(id) {
    const sec = SECTIONS.find(s => s.id === id); if (!sec || S.trans || S.mode === 'title' || S.mode === 'intro') return;
    if (S.mode === 'sec' && S.sec === id) return;
    const key = keys.find(k => k.id === id);
    S.trans = { kind: S.mode === 'sec' ? 'swap' : 'in', t0: clock.t, id }; S.sel = SECTIONS.indexOf(sec);
    if (key && S.mode !== 'sec') { key.press = clock.t; burst(key.g.position.clone().add(V(0, 0.6, 0))); }
    video?.pause(); opts.onSection?.(id);
  }
  function home() { if (S.mode !== 'sec' || S.trans) return; S.trans = { kind: 'out', t0: clock.t }; video?.pause(); opts.onSection?.(null); }
  function nextPage(dir) { if (S.mode !== 'sec' || S.trans || page.n < 2 || clock.t - page.flipT < 0.7) return; video?.pause(); page.flipT = clock.t; page.flipDir = dir; page.flipTo = (page.i + dir + page.n) % page.n; }
  function pickChar(id) {
    if (S.mode === 'sec' && S.sec === 'chars') { if (S.who === id || S.trans) return; S.trans = { kind: 'charswap', t0: clock.t, to: id }; }
    else if (S.mode === 'menu') { S.who = id; openSec('chars'); }
  }
  function transFrame() {
    const T = S.trans; if (!T) return; const u = clock.t - T.t0;
    if (T.kind === 'charswap') { page.open = u < 0.35 ? 1 - sm(u / 0.35) : 1;
      if (u >= 0.35 && !T.built) { T.built = true; S.who = T.to; buildPage(SECTIONS.find(s => s.id === 'chars'), 0); moveTo(pageShot(), 0.9, 0.3); burst(V(CAST_AT[S.who][0], DAIS_Y + 1.6, CAST_AT[S.who][1] + 0.3), 14); }
      if (u > 1.4) S.trans = null; return; }
    if (T.kind === 'in' || T.kind === 'swap') {
      if (T.kind === 'swap' && u < 0.4) { page.open = 1 - sm(u / 0.4); return; }
      if (!T.built) { T.built = true; S.sec = T.id; S.mode = 'sec'; S.scratch = clock.t; buildPage(SECTIONS.find(s => s.id === T.id), 0); page.open = 0; moveTo(pageShot(), 1.35, 0.9); T.tb = clock.t; }
      const v = clock.t - T.tb; page.open = v < 0.7 ? 0 : 1; if (v >= 0.7 && !T.popped) { T.popped = true; page.born = clock.t; }
      if (v > 1.9) S.trans = null;
    } else if (T.kind === 'out') {
      page.open = 1 - sm(u / 0.4); page.closing = true;
      if (u > 0.2 && !T.moved) { T.moved = true; moveTo(HERO(), 1.25, 0.7); }
      if (u > 1.3) { S.mode = 'menu'; S.sec = null; S.trans = null; page.open = 0; page.closing = false; page.hits.forEach(unclick); page.hits = []; }
    }
  }

  // ---------------------------------------------------------------- size
  let vw = 0, vh = 0;
  function resize(force) {
    const w = window.innerWidth, h = window.innerHeight; if (!force && w === vw && h === vh) return; vw = w; vh = h;
    R.setPixelRatio(pr); R.setSize(w, h, false); cam.aspect = hcam.aspect = w / h; cam.updateProjectionMatrix(); hcam.updateProjectionMatrix();
    const was = portrait; portrait = w / h < 0.9; layoutHud();
    keys.forEach((k, i) => { k.home = KEYPOS(i, keys.length); });
    if (S.mode === 'menu' && !move) Object.assign(camS, HERO());
    if (S.mode === 'sec' && !S.trans) { if (was !== portrait) buildPage(page.sec, page.i); Object.assign(camS, pageShot()); }
  }
  window.addEventListener('resize', () => resize());

  // ---------------------------------------------------------------- the mouse
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const shown = (o) => { let p = o; while (p) { if (!p.visible) return false; p = p.parent; } return true; };
  function pick(x, y) {
    ndc.set(x / vw * 2 - 1, -(y / vh) * 2 + 1);
    ray.setFromCamera(ndc, hcam); const hh = ray.intersectObjects(hudHits.filter(shown), false)[0]; if (hh) return hh.object;
    if (S.mode !== 'menu' && S.mode !== 'sec') return null;
    ray.setFromCamera(ndc, cam); return ray.intersectObjects(clickables.filter(shown), false)[0]?.object || null;
  }

  // ---------------------------------------------------------------- the frame
  let last = performance.now(), slow = 0, frames = 0, skipDraw = false;
  const _c = new THREE.Color(), _w = new THREE.Color('#ffd0e7');
  function frame(now, fixed) {
    if (!opts.manual) requestAnimationFrame(frame);
    if (document.hidden && !fixed) { last = now; return; }
    const dt = fixed || Math.min(0.05, (now - last) / 1000); last = now; clock.t += dt; const t = clock.t;
    frames++; if (!fixed && frames > 40 && frames < 220) { slow = slow * 0.95 + (dt > 1 / 36 ? 0.05 : 0); if (slow > 0.6 && pr > 0.7) { pr *= 0.75; resize(true); slow = 0; } }
    const A = opts.audio?.() || { beat: t / 0.4317, spb: 0.4317, kick: 0 }; S.kick = A.kick;
    const bf = ((A.beat % 1) + 1) % 1, pulse = S.muted ? 0 : Math.pow(1 - bf, 4), kick = S.muted ? 0 : Math.max(A.kick, pulse * 0.6);

    // the opening: the camera spirals down from over the clouds, the needle drops, the record starts, the keys rise
    if (S.mode === 'title') { const a = t * 0.05; camS.p.set(Math.sin(a) * 22, 16 + Math.sin(t * 0.2) * 0.6, Math.cos(a) * 22); camS.l.set(0, 0.5, 0); camS.fov = 40; }
    else if (S.mode === 'intro') {
      const u = t - S.t0, Hh = HERO(), k = eio(u / 3.6); if (S.a0 == null) S.a0 = Math.atan2(camS.p.x, camS.p.z);
      const aa = lerp(S.a0, 0, k), r = lerp(22, Hh.p.z, k);
      camS.p.set(Math.sin(aa) * r, lerp(16, Hh.p.y, eio(u / 3.2)), Math.cos(aa) * r); camS.l.lerpVectors(V(0, 0.5, 0), Hh.l, k); camS.fov = lerp(40, Hh.fov, k);
      if (u > (reduce ? 0.05 : 4.0)) { S.mode = 'menu'; Object.assign(camS, HERO()); opts.onMenu?.(); }
    }
    for (let i = confetti.length - 1; i >= 0; i--) { const o = confetti[i], u = o.userData, a = t - u.t0; u.v.y -= 9 * dt; o.position.addScaledVector(u.v, dt); o.rotation.x += u.r.x * dt; o.rotation.y += u.r.y * dt; if (a > 2.2) { o.removeFromParent(); confetti.splice(i, 1); } }

    // the keys: rise in the opening, hover lifts them, a hit slams them down, in a section they sink into the record
    const keysUp = (S.mode === 'menu' && !S.trans) || S.mode === 'intro' ? 1 : 0;
    keys.forEach((k, i) => {
      const P = k.home || KEYPOS(i, keys.length), iu = S.mode === 'intro' ? clamp((t - S.t0 - 2.6 - i * 0.12) / 0.7, 0, 1) : 1;
      if (S.mode === 'intro') k.up = SP(iu * 1.2); else if (S.mode === 'title') k.up = 0; else { const tg = keysUp; k.up += (tg - k.up) * (1 - Math.exp(-dt * (tg > k.up ? 4 : 6))); }
      const hv = S.hover === 'sec:' + k.id || (S.kbd && S.sel === i && S.mode === 'menu') ? 1 : 0; k.hover += (hv - k.hover) * (1 - Math.exp(-dt * 12));
      const pu = t - k.press, slam = pu >= 0 && pu < 0.5 ? Math.sin(Math.min(pu / 0.12, 1) * Math.PI / 2) * (1 - sm((pu - 0.12) / 0.38)) : 0;
      const sc = (portrait ? 0.46 : Math.min(0.44, 0.44 * 3.3 / Math.max(3.3, k.w * 0.44 * 3.3 / 1.6)));
      k.g.visible = k.up > 0.01; k.g.position.set(P.p.x, P.p.y - (1 - k.up) * 1.4 + k.hover * 0.16 - slam * 0.3 + Math.sin(t * 1.6 + i) * 0.03 + pulse * 0.03, P.p.z);
      k.g.rotation.set(-0.18 + Math.sin(t * 1.1 + i * 0.8) * 0.03, P.yaw + Math.sin(t * 0.7 + i) * 0.04, Math.sin(t * 0.9 + i * 1.3) * 0.035);
      k.g.scale.setScalar(Math.max(0.001, sc * (0.6 + 0.4 * k.up) * (1 + k.hover * 0.1)));
      k.icon.rotation.y = t * 0.8 + i; k.icon.position.y = 0.55 + Math.sin(t * 2 + i) * 0.06 + k.hover * 0.12;
      k.ring.position.set(P.p.x, Y_TOP + 0.02, P.p.z + 0.25); k.ring.scale.setScalar(sc * (0.95 + k.hover * 0.3 + pulse * 0.1 + slam * 0.7)); k.ring.material.opacity = (0.35 + 0.5 * k.hover) * k.up; k.ring.visible = k.up > 0.02;
    });

    // the cast
    for (const [id, ch] of Object.entries(cast)) {
      const pk = clamp((t - ch.pop) / 0.5, 0, 1), solo = S.mode === 'sec' && S.sec === 'chars' && S.who !== id, sel = 1;
      // (in CHARACTERS the picked one has the stage: the others hop off and come back after)
      ch.off = (ch.off || 0) + ((solo ? 1 : 0) - (ch.off || 0)) * (1 - Math.exp(-dt * 7)); if (solo && !ch.wasOff) burst(ch.scene.position.clone().add(V(0, 1, 0)), 8); ch.wasOff = solo;
      ch.scene.scale.setScalar(Math.max(0.001, (pk < 1 ? SP(pk) : 1) * (1 - ch.off))); ch.scene.visible = ch.off < 0.98; ch.hit.visible = !solo;
      try { ch.update(A.beat, A.spb, t, dt, sel); } catch (e) { console.warn(e); delete cast[id]; continue; }
      const hk = S.hover === 'char:' + id ? 1 : 0; ch.hit.userData.hoverK += (hk - ch.hit.userData.hoverK) * 0.2; ch.scene.position.y = DAIS_Y + ch.hit.userData.hoverK * 0.05;
    }

    // the page: each piece springs up out of the record on its own, staggered; pages flip round; closing folds them down
    transFrame();
    { const B = PAGE_AT(); page.g.position.copy(B.p); page.g.rotation.y = B.yaw; page.g.scale.setScalar(B.s); page.g.visible = !!S.sec && (page.open > 0.002 || S.trans?.kind === 'charswap');
      const fu = (t - page.flipT) / 0.7;
      if (fu >= 0 && fu < 1) { page.flip.rotation.y = (fu < 0.5 ? eio(fu * 2) : eio((fu - 0.5) * 2) - 1) * Math.PI / 2 * -page.flipDir; page.flip.position.y = Math.sin(fu * Math.PI) * 0.6;
        if (fu >= 0.5 && page.flipTo != null) { buildPage(page.sec, page.flipTo); page.flipTo = null; page.born = t - 0.5; } }
      else { page.flip.rotation.y = 0; page.flip.position.y = 0; }
      for (const { piv, b } of page.items) { const u = piv.userData;
        const pu = page.closing ? page.open : SP(clamp((t - page.born - u.idx * 0.045) / 0.6, 0, 1) * 1.15), k = page.open > 0 ? pu : 0;
        piv.visible = k > 0.003; piv.position.set(u.base.x, u.base.y * clamp(k, 0, 1.2) , u.base.z + (1 - clamp(k, 0, 1)) * -0.3);
        piv.rotation.set((1 - clamp(k, 0, 1)) * -1.4, 0, u.rz + Math.sin(t * 1.3 + u.idx) * 0.012); piv.scale.setScalar(Math.max(0.001, clamp(k, 0, 1.15)) * (piv.userData.k0 ?? (piv.userData.k0 = piv.scale.x)) / (piv.userData.k0 ? 1 : 1));
        const hk = page.hits.find(h => h.userData.g === b.g) || null; if (hk) { const on = S.hoverObj === hk ? 1 : 0; hk.userData.hoverK += (on - hk.userData.hoverK) * 0.25; b.g.scale.setScalar(1 + 0.07 * hk.userData.hoverK - (t - (hk.userData.pressed || -9) < 0.15 ? 0.06 : 0)); }
        b.g.traverse((o) => { if (o.userData.bob) o.position.y += Math.sin(t * 2.2 + u.idx) * 0.002; if (o.userData.wob) o.rotation.z = Math.sin(t * 3 + u.idx) * 0.05; });
        if (b.g.userData.keyCap) b.g.position.y = -Math.pow(Math.max(0, Math.sin((A.beat + u.idx * 0.25) * Math.PI)), 12) * 0.08; }
      if (page.vm) page.vm.visible = !!video && (!video.paused || video.currentTime > 0.05); }

    // the HUD
    if (H.home) {
      const on = S.mode === 'menu' || S.mode === 'sec' ? 1 : S.mode === 'intro' ? sm((t - S.t0 - 3.2) / 0.6) : 0;
      for (const o of [H.home, H.sign, H.music]) { o.visible = on > 0.01; o.rotation.set(0, (1 - on) * 1.4, 0); }
      const bk = S.mode === 'sec' && S.trans?.kind !== 'out' ? 1 : 0; H.back.userData.k = (H.back.userData.k || 0) + (bk - (H.back.userData.k || 0)) * 0.15; H.back.visible = H.back.userData.k > 0.02; H.back.rotation.y = (1 - H.back.userData.k) * -1.5;
      const pg = S.mode === 'sec' && !S.trans && page.n > 1; H.prev.visible = H.next.visible = H.dots.visible = pg; if (pg) setDots(page.n, page.i, page.sec.color);
      H.prev.children[0].position.x = -Math.pow(Math.max(0, Math.sin(t * 3)), 6) * 0.08; H.next.children[0].position.x = Math.pow(Math.max(0, Math.sin(t * 3)), 6) * 0.08;
      H.press.visible = S.mode === 'title'; H.press.userData.letters.forEach((L, i) => { L.g.position.y = Math.max(0, Math.sin(t * 4 - i * 0.45)) ** 3 * 0.12; });
      const nc = Object.keys(cast).length; H.load.visible = S.mode === 'title'; if (H.load.visible) setLoad(nc < 5 ? `LOADING THE CAST ${nc}/5` : 'SOUND ON: SYASKI\'S SONG PLAYS');
      if (H.music.userData.lab !== S.muted) { H.music.userData.lab = S.muted; H.music.remove(H.music.userData.T); const T = text(S.muted ? 'MUSIC OFF' : 'MUSIC ON', 0.36, ['#ffffff'], { lod: 'hi', rims: true, rimCols: [PLUM, PLUM] }); T.position.set(-0.05, 0.02, 0.16); H.music.add(T); H.music.userData.T = T; }
      H.music.userData.ic.rotation.z = -t * (S.muted ? 0 : 2.5); H.eq.forEach((b, i) => { b.scale.y = S.muted ? 0.3 : 0.4 + (i === 1 ? kick : pulse) * 0.9 + 0.1 * Math.sin(t * 9 + i * 2); });
      H.sign.userData.ic.rotation.y = t * 2;
      for (const [o, act] of [[H.sign, 'signin'], [H.back, 'back'], [H.music, 'music'], [H.prev, 'prev'], [H.next, 'next'], [H.home, 'home']]) { const hk = S.hover === act ? 1 : 0; o.userData.hk = (o.userData.hk || 0) + (hk - (o.userData.hk || 0)) * 0.25; o.position.z = -12 + o.userData.hk * 0.5; }
    }

    camFrame();
    const hand = reduce ? 0 : 1;
    cam.position.copy(camS.p).add(V(Math.sin(t * 0.37) * 0.03, Math.sin(t * 0.53 + 1) * 0.02, 0).multiplyScalar(hand));
    cam.lookAt(camS.l); cam.fov = camS.fov - (S.mode === 'menu' ? kick * 0.3 * hand : 0); cam.updateProjectionMatrix();
    ENV.update(t, dt, cam, A.beat, kick, cam.position.distanceTo(camS.f || camS.l));
    if (window.__noUI) { keys.forEach(k => { k.g.visible = false; k.ring.visible = false; }); }
    if (!skipDraw) { ENV.render(cam, t); R.autoClear = false; R.clearDepth(); if (!window.__noUI) R.render(hud, hcam); R.autoClear = true; }
  }
  if (!opts.manual) requestAnimationFrame(frame);
  window.__site = { S, cam, R, page, step(sec, draws = 1) { const n = Math.max(1, Math.round(sec / 0.05)); for (let i = 0; i < n; i++) { skipDraw = i < n - draws; frame(performance.now(), sec / n); } skipDraw = false; } };
  resize(true);

  return {
    S, ready, castReady, start, openSec, home, nextPage, pickChar,
    hover(x, y) { const o = pick(x, y); S.hover = o?.userData?.act || null; S.hoverObj = o; if (o) S.kbd = false; return !!o; },
    click(x, y) { const o = pick(x, y); const a = o?.userData?.act; if (!a) return null; o.userData.pressed = clock.t; if (a === 'soon') burst(o.getWorldPosition(V()), 10); return a; },
    setMuted(m) { S.muted = m; },
    video: () => video,
  };
}
