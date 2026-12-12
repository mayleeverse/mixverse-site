// mixverserhythm.com: the MiXVERSE turntable. A giant pastel record floats in the sky; the cast (the game's own VRM models)
// dance on its centre label to Syaski's menu song; the sections are big 3D note keys floating over its front edge.
// Hit one: the key slams down, the record scratch-spins, a ring of colour runs across the vinyl and the section pops up
// out of the record like a pop-up book page, as a solid board. Its pages flip round; BACK folds it back into the record.
// Everything on screen is 3D - the boards, buttons, titles and the corner controls (a HUD scene of their own).
import * as THREE from 'three';
import { loadFaces, makeText, animLetters, slab, INK, CANDY } from './js/text3d.js';
import { loadIcons } from './js/icons.js';
import { loadChar } from './chars.js';
import { SECTIONS, CHARS, imgEvents } from './content.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const D = Math.PI / 180;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const lerp = (a, b, k) => a + (b - a) * k;
const sm = (u) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
const eio = (u) => { u = clamp(u, 0, 1); return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; };
const eob = (u) => { u = clamp(u, 0, 1); const c = 1.9, x = u - 1; return 1 + (c + 1) * x * x * x + c * x * x; };   // (ease out, overshooting)
const toon = (() => { const d = new Uint8Array([90, 170, 255]); const t = new THREE.DataTexture(d, 3, 1, THREE.RedFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
const toonM = (c, o = {}) => new THREE.MeshToonMaterial({ color: c, gradientMap: toon, ...o });
const R_DISC = 7, Y_TOP = 0.14, DAIS_Y = Y_TOP + 0.45;
const DROPS = ['#ffb3d6', '#b8e4ff', '#ffe59a', '#d8c2ff'];

export function createSite(opts) {
  const canvas = opts.canvas, reduce = opts.reduceMotion, mobile = opts.mobile;
  const R = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  R.outputColorSpace = THREE.SRGBColorSpace; R.setClearColor('#f7cfe2');
  let pr = Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 1.75);
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog('#f9d6e8', 26, 120);
  const cam = new THREE.PerspectiveCamera(34, 16 / 9, 0.05, 600);
  const hud = new THREE.Scene(), hcam = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 50);
  scene.add(new THREE.HemisphereLight(0xfff2fa, 0xd8c6ff, 1.35));
  const sun = new THREE.DirectionalLight(0xffffff, 1.9); sun.position.set(-6, 12, 10); scene.add(sun);
  const rimL = new THREE.DirectionalLight(0xffd0ea, 0.9); rimL.position.set(8, 5, -10); scene.add(rimL);
  const clock = { t: 0 };
  let portrait = false;

  // ---------------------------------------------------------------- the sky: a pastel dome, a low warm glow, faint stars up top
  const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uT: { value: 0 } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uT; varying vec3 vP;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main(){ float y = vP.y; vec3 top = vec3(0.62, 0.55, 0.98), mid = vec3(1.0, 0.76, 0.87), low = vec3(1.0, 0.93, 0.9);
        vec3 c = mix(mid, top, smoothstep(0.05, 0.75, y)); c = mix(low, c, smoothstep(-0.25, 0.12, y));
        float g = pow(max(dot(vP, normalize(vec3(-0.35, 0.18, -0.92))), 0.0), 18.0); c += vec3(1.0, 0.86, 0.7) * g * 0.55;
        vec2 sp = floor(vec2(atan(vP.z, vP.x) * 160.0, y * 160.0)); float s = step(0.996, h(sp)) * smoothstep(0.35, 0.8, y) * (0.6 + 0.4 * sin(uT * 2.0 + h(sp + 3.0) * 40.0));
        gl_FragColor = vec4(c + s * 0.6, 1.0); }` });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(400, 48, 24), skyMat));

  // ---------------------------------------------------------------- the cloud sea under the record, and a few clouds round it
  const clouds = new THREE.Group(); scene.add(clouds);
  { const n = mobile ? 170 : 320, im = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), toonM('#ffffff', { emissive: '#ffe6f1', emissiveIntensity: 0.35 }), n), m = new THREE.Matrix4(), q = new THREE.Quaternion();
    let k = 0, s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const puff = (cx, cy, cz, size, parts) => { for (let i = 0; i < parts && k < n; i++, k++) { const a = r() * 6.28, d = r() * size, sc = size * (0.45 + r() * 0.5);
      m.compose(V(cx + Math.cos(a) * d * 1.4, cy + r() * size * 0.35, cz + Math.sin(a) * d * 0.8), q, V(sc * 1.25, sc * 0.8, sc)); im.setMatrixAt(k, m); im.setColorAt(k, new THREE.Color().setHSL(0.93 + r() * 0.06, 0.6, 0.93 + r() * 0.05)); } };
    for (let i = 0; i < 26; i++) { const a = r() * 6.28, d = 12 + r() * 55; puff(Math.cos(a) * d, -7 - r() * 5, Math.sin(a) * d - 8, 3 + r() * 4, 8); }
    for (let i = 0; i < 9; i++) { const a = (-0.6 + r() * 1.2) + Math.PI, d = 40 + r() * 40; puff(Math.sin(a) * d * 1.3, 4 + r() * 14, Math.cos(a) * d, 4 + r() * 5, 9); }
    for (let i = 0; i < 6; i++) { const a = r() * 6.28, d = 16 + r() * 10; puff(Math.cos(a) * d, -2.5 - r() * 2, Math.sin(a) * d * 0.6 - 4, 1.6 + r(), 5); }
    im.count = k; clouds.add(im); }

  // ---------------------------------------------------------------- the record
  const record = new THREE.Group(); scene.add(record);
  const recMat = new THREE.ShaderMaterial({ uniforms: { uBeat: { value: 0 }, uWave: { value: V(0, 0, 99) }, uKey: { value: new THREE.Color('#ff4fa0') } },
    vertexShader: 'varying vec2 vP; varying vec3 vW; void main(){ vP = position.xy; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform float uBeat; uniform vec3 uWave, uKey; varying vec2 vP; varying vec3 vW;
      void main(){ float r = length(vP), a = atan(vP.y, vP.x);
        vec3 base = vec3(1.0, 0.55, 0.78), dark = vec3(0.86, 0.36, 0.62);
        float gr = smoothstep(0.35, 0.5, abs(fract(r * 9.0) - 0.5)) * 0.6 + 0.4 * smoothstep(0.42, 0.5, abs(fract(r * 2.2 + 0.3) - 0.5));
        vec3 c = mix(base, dark, gr * 0.55);
        float band = smoothstep(2.9, 3.05, r) * (1.0 - smoothstep(6.75, 6.85, r));
        c = mix(vec3(1.0, 0.92, 0.96), c, band);
        c += vec3(1.0, 0.95, 1.0) * pow(abs(sin(a + 0.6)), 24.0) * band * 0.35;
        float wr = length(vW.xz - uWave.xy); c = mix(c, uKey + 0.2, smoothstep(0.45, 0.0, abs(wr - uWave.z)) * (1.0 - smoothstep(0.0, 10.0, uWave.z)) * 0.9);
        c += vec3(1.0, 0.8, 0.95) * uBeat * 0.08 * band;
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }` });
  { const top = new THREE.Mesh(new THREE.CircleGeometry(R_DISC, 160), recMat); top.rotation.x = -Math.PI / 2; top.position.y = Y_TOP; record.add(top);
    record.add(new THREE.Mesh(new THREE.CylinderGeometry(R_DISC, R_DISC * 0.985, 0.28, 160, 1, true), toonM('#d2448f')));
    const under = new THREE.Mesh(new THREE.CircleGeometry(R_DISC * 0.985, 96), toonM('#b33a7c')); under.rotation.x = Math.PI / 2; under.position.y = -0.14; record.add(under);
    // (the label: MiXVERSE's words printed round it)
    const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d');
    const lt = new THREE.CanvasTexture(c); lt.colorSpace = THREE.SRGBColorSpace; lt.anisotropy = 8;
    const paint = () => { x.fillStyle = '#fff4fa'; x.beginPath(); x.arc(512, 512, 512, 0, 7); x.fill(); x.fillStyle = '#ffd0e7'; x.beginPath(); x.arc(512, 512, 470, 0, 7); x.fill();
      x.fillStyle = '#fff4fa'; x.beginPath(); x.arc(512, 512, 395, 0, 7); x.fill(); x.font = '62px "Titan One", sans-serif'; x.fillStyle = '#3a1450'; x.textAlign = 'center'; x.textBaseline = 'middle';
      const w = 'MiXVERSE ★ RHYTHM ★ MUSIC ★ YOUR WORLD ★ ', N = w.length * 2;
      for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2; x.save(); x.translate(512 + Math.cos(a) * 433, 512 + Math.sin(a) * 433); x.rotate(a + Math.PI / 2); x.fillText(w[i % w.length], 0, 0); x.restore(); } lt.needsUpdate = true; };
    paint(); document.fonts?.load('62px "Titan One"').then(paint);
    const label = new THREE.Mesh(new THREE.CircleGeometry(3.05, 96), new THREE.MeshBasicMaterial({ map: lt })); label.rotation.x = -Math.PI / 2; label.position.y = Y_TOP + 0.004; record.add(label); }
  // (lights round the rim that chase on the beat)
  const leds = new THREE.InstancedMesh(new THREE.SphereGeometry(0.075, 10, 8), new THREE.MeshBasicMaterial(), 72);
  { const m = new THREE.Matrix4(); for (let i = 0; i < 72; i++) { const a = i / 72 * Math.PI * 2; m.makeTranslation(Math.cos(a) * (R_DISC + 0.02), 0.0, Math.sin(a) * (R_DISC + 0.02)); leds.setMatrixAt(i, m); leds.setColorAt(i, new THREE.Color('#fff')); } record.add(leds); }
  // the stage the cast stands on: a candy dais over the spindle (it doesn't spin)
  { const b = new THREE.Mesh(new THREE.CylinderGeometry(2.55, 2.7, 0.45, 80), toonM('#fff7fb')); b.position.y = Y_TOP + 0.225; scene.add(b);
    const t = new THREE.Mesh(new THREE.CylinderGeometry(2.45, 2.45, 0.04, 80), toonM('#ffc2df')); t.position.y = DAIS_Y; scene.add(t);
    const band = new THREE.Mesh(new THREE.TorusGeometry(2.62, 0.06, 10, 96), toonM('#ff4fa0')); band.rotation.x = Math.PI / 2; band.position.y = Y_TOP + 0.36; scene.add(band);
    const band2 = new THREE.Mesh(new THREE.TorusGeometry(2.69, 0.06, 10, 96), toonM('#7cc9f5')); band2.rotation.x = Math.PI / 2; band2.position.y = Y_TOP + 0.12; scene.add(band2); }

  // ---------------------------------------------------------------- the tonearm (it drops the needle in the opening)
  const arm = new THREE.Group(); arm.position.set(8.4, Y_TOP, -3.6); scene.add(arm);
  const armPivot = new THREE.Group(); armPivot.position.y = 1.15; arm.add(armPivot);
  { const base = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.9, 0.5, 40), toonM('#fff7fb')); base.position.y = 0.25; arm.add(base);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.9, 24), toonM('#d9c6e6')); post.position.y = 0.75; arm.add(post);
    armPivot.add(new THREE.Mesh(new THREE.SphereGeometry(0.34, 24, 16), toonM('#ff8cc6')));
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 6.2, 16), toonM('#ffffff')); rod.rotation.x = Math.PI / 2; rod.position.z = 3.1; armPivot.add(rod);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.28, 0.9), toonM('#ff4fa0')); head.position.set(0, -0.12, 6.25); armPivot.add(head);
    const cw = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.5, 24), toonM('#3a1450')); cw.rotation.x = Math.PI / 2; cw.position.z = -0.6; armPivot.add(cw); }
  const ARM_REST = -0.15, ARM_PLAY = -0.62;
  armPivot.rotation.set(-0.08, ARM_REST, 0);

  // ---------------------------------------------------------------- the logo, floating over the cast as a stack of stickers
  const logo = new THREE.Group(); logo.position.set(0, 3.55, -1.3); scene.add(logo);
  new THREE.TextureLoader().load('assets/logo.webp', (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const w = 3.7, h = w * 636 / 1400, g = new THREE.PlaneGeometry(w, h);
    for (const [z, col, off, front] of [[0, '#ffffff', 0, 1], [-0.06, '#3a1450', 0.07, 0], [-0.12, '#ff8cc6', 0.14, 0]]) {
      const m = new THREE.MeshBasicMaterial({ map: t, alphaTest: 0.4, color: front ? 0xffffff : col, fog: false });
      if (!front) m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb = diffuse;'); };
      const p = new THREE.Mesh(g, m); p.position.set(off, -off, z); logo.add(p); } });

  const floaters = [], keys = [], clickables = [];
  const KEYPOS = (i, n) => { if (portrait) { const row = i < 3 ? 0 : 1, a = (row ? (i - 3.5) * 16 : (i - 1) * 14) * D, r = row ? 4.35 : 5.9; return { p: V(Math.sin(a) * r, Y_TOP + 0.55 + row * 0.25, Math.cos(a) * r - 0.2), yaw: a * 0.85 }; }
    const a = (i - (n - 1) / 2) * 17 * D, r = 5.6; return { p: V(Math.sin(a) * r, Y_TOP + 0.55, Math.cos(a) * r - 0.2), yaw: a * 0.85 }; };

  // ---------------------------------------------------------------- the cast
  const CAST_AT = { syaski: [0, 0.55, 0], alki: [-1.1, 0.0, 14], r1nner: [1.1, 0.0, -14], neezoo: [-1.95, -0.7, 26], carson: [1.95, -0.7, -26] };
  const cast = {}, castG = new THREE.Group(); scene.add(castG);
  const castReady = Promise.all(Object.keys(CAST_AT).map(async (id, i) => {
    await new Promise(r => setTimeout(r, i * 150));
    try { const ch = await loadChar(id); const [x, z, yaw] = CAST_AT[id]; ch.scene.position.set(x, DAIS_Y, z); ch.scene.rotation.y = yaw * D;
      ch.pop = clock.t; castG.add(ch.scene); cast[id] = ch;
      const hit = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 1.7, 12), new THREE.MeshBasicMaterial({ visible: false })); hit.position.set(x, DAIS_Y + 0.85, z); hit.userData = { act: 'char:' + id, hoverK: 0 }; scene.add(hit); clickables.push(hit); ch.hit = hit;
      opts.onCast?.(Object.keys(cast).length);
    } catch (e) { console.warn('cast', id, e); } }));

  // ---------------------------------------------------------------- fonts and icons, then the keys, stickers and HUD
  const S = { mode: 'title', sec: null, sel: 0, hover: null, t0: 0, trans: null, who: 'syaski', ready: false, kick: 0, muted: false, scratch: -9, spin: 0, kbd: false };
  let ICONS = null;
  const ready = Promise.all([loadFaces('assets/m3/'), loadIcons('assets/m3/').then(I => { ICONS = I; })]).then(() => {
    SECTIONS.forEach((sec, i) => {
      const g = new THREE.Group(); scene.add(g); const inner = new THREE.Group(); g.add(inner);
      const col = sec.color, w = 1.95, h = 0.78, dark = sec.ink === 'dark';
      inner.add(slab(w, h, col, new THREE.Color(col).multiplyScalar(0.62).lerp(INK, 0.3), { depth: 0.5, r: 0.2, bevel: 0.05 }));
      const rimS = slab(w + 0.12, h + 0.12, '#ffffff', '#ffffff', { depth: 0.38, r: 0.25, bevel: 0.02 }); rimS.position.z = -0.08; inner.add(rimS);
      const ink = slab(w + 0.24, h + 0.24, INK, INK, { depth: 0.3, r: 0.3, bevel: 0.01 }); ink.position.z = -0.14; inner.add(ink);
      const T = makeText(sec.en, { size: 0.36, face: 'display', color: () => ({ fi: new THREE.Color(dark ? '#3a1450' : '#ffffff'), si: new THREE.Color(dark ? '#ffffff' : '#3a1450'), fs: new THREE.Color('#ffffff'), ss: INK.clone() }) });
      T.group.position.set(0, 0.06, 0.32); inner.add(T.group); if (T.width > w - 0.25) T.inner.scale.multiplyScalar((w - 0.25) / T.width);
      const J = makeText(sec.jp, { size: 0.15, face: 'jp', color: () => ({ fi: new THREE.Color(dark ? '#3a1450' : '#fff3f9'), si: INK.clone(), fs: new THREE.Color('#fff'), ss: INK.clone() }) });
      J.group.position.set(0, -0.24, 0.29); inner.add(J.group);
      const icon = ICONS.get(sec.icon, 0.62); icon.position.set(0, 0.78, 0); inner.add(icon);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.06, 8, 64), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.8 })); ring.rotation.x = -Math.PI / 2; scene.add(ring);
      const hit = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, h + 1.2, 0.8), new THREE.MeshBasicMaterial({ visible: false })); hit.position.y = 0.3; inner.add(hit); hit.userData = { act: 'sec:' + sec.id }; clickables.push(hit);
      keys.push({ id: sec.id, sec, g, inner, icon, ring, hover: 0, press: -9, up: 0, i });
    });
    ['heart', 'star', 'sparkle', 'music', 'heart', 'star', 'sparkle', 'heart', 'star', 'music', 'sparkle', 'heart', 'star', 'sparkle'].forEach((nm, i) => {
      const o = ICONS.get(nm, 0.35 + (i % 3) * 0.12);
      o.userData = { a: i / 14 * Math.PI * 2 + 0.3, d: 3.6 + (i % 4) * 1.15, y: 2.0 + (i % 5) * 0.55, ph: i * 1.7 }; scene.add(o); floaters.push(o); });
    buildHud(); S.ready = true; resize(true);
  });

  // ---------------------------------------------------------------- the HUD (3D, in its own scene over everything)
  const H = {}, hudHits = [];
  const flatTone = (f, s = INK) => () => ({ fi: new THREE.Color(f), si: new THREE.Color(s), fs: new THREE.Color(f), ss: new THREE.Color(s) });
  function hudKey(label, col, ink, w, act, h = 0.36, size = 0.15) {
    const g = new THREE.Group(); g.add(slab(w, h, col, new THREE.Color(col).multiplyScalar(0.6).lerp(INK, 0.3), { depth: 0.18, r: 0.12, bevel: 0.025 }));
    const back = slab(w + 0.07, h + 0.07, INK, INK, { depth: 0.12, r: 0.14, bevel: 0.01 }); back.position.set(0.03, -0.045, -0.06); g.add(back);
    const T = makeText(label, { size, face: 'display', color: flatTone(ink) }); T.group.position.set(0, 0, 0.13); g.add(T.group); g.userData.T = T;
    const hit = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.1, h + 0.1), new THREE.MeshBasicMaterial({ visible: false })); hit.position.z = 0.15; hit.userData.act = act; g.add(hit); hudHits.push(hit);
    hud.add(g); return g;
  }
  function buildHud() {
    H.home = new THREE.Group(); hud.add(H.home);
    new THREE.TextureLoader().load('assets/mark.webp', (t) => { t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.44), new THREE.MeshBasicMaterial({ map: t, alphaTest: 0.4 })); m.position.set(-0.47, 0, 0.12); H.home.add(m); });
    H.home.add(slab(1.42, 0.52, '#ffffff', '#d9c6e6', { depth: 0.16, r: 0.16, bevel: 0.02 })); const hb = slab(1.49, 0.59, INK, INK, { depth: 0.1, r: 0.18, bevel: 0.01 }); hb.position.set(0.03, -0.05, -0.06); H.home.add(hb);
    const ht = makeText('MiXVERSE', { size: 0.17, face: 'display', align: 'left', color: flatTone('#ff4fa0') }); ht.group.position.set(-0.26, 0.07, 0.12); H.home.add(ht.group);
    const hs = makeText('PRE-ALPHA', { size: 0.09, face: 'alt', align: 'left', color: flatTone('#3a1450') }); hs.group.position.set(-0.25, -0.12, 0.11); H.home.add(hs.group);
    const hh = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.62), new THREE.MeshBasicMaterial({ visible: false })); hh.position.z = 0.15; hh.userData.act = 'home'; H.home.add(hh); hudHits.push(hh);
    H.sign = hudKey('SIGN IN', '#ffc21f', '#3a1450', 1.1, 'signin');
    H.back = hudKey('BACK', '#ffffff', '#3a1450', 0.95, 'back');
    H.music = hudKey('MUSIC ON', '#3a1450', '#ffffff', 1.4, 'music', 0.36, 0.12); H.music.userData.T.group.position.x = 0.1;
    H.eq = [0, 1, 2].map(i => { const b = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.2, 0.04), new THREE.MeshBasicMaterial({ color: '#ff8cc6' })); b.position.set(-0.53 + i * 0.075, 0, 0.14); H.music.add(b); return b; });
    H.prev = hudKey('PREV', '#ffffff', '#3a1450', 0.8, 'prev', 0.34, 0.13); H.next = hudKey('NEXT', '#ff4fa0', '#ffffff', 0.8, 'next', 0.34, 0.13);
    H.page = makeText(' ', { size: 0.11, face: 'display', color: flatTone('#ffffff') }); hud.add(H.page.group);
    H.press = makeText('CLICK TO START', { size: 0.2, face: 'display', ransom: true, seed: 3, color: (i) => ({ fi: new THREE.Color('#ffffff'), si: INK.clone(), fs: new THREE.Color(CANDY[i % 6]), ss: new THREE.Color('#fff') }), drop: (i) => [new THREE.Color(DROPS[i % 4]), INK.clone()] }); hud.add(H.press.group);
    H.load = makeText(' ', { size: 0.075, face: 'alt', color: flatTone('#3a1450', '#ffffff') }); hud.add(H.load.group);
    hud.traverse(o => { if (o.material) [].concat(o.material).forEach(m => { m.fog = false; }); });
    layoutHud();
  }
  function layoutHud() {
    if (!H.home) return; const d = 4, hh = d * Math.tan(hcam.fov * D / 2), hw = hh * hcam.aspect, m = Math.min(0.12, hw * 0.05), s = portrait ? Math.min(0.46, hw / 2.9) : Math.min(0.46, hw / 5.2);
    for (const k of [H.home, H.sign, H.back, H.music, H.prev, H.next]) k.scale.setScalar(s);
    H.home.position.set(-hw + m + 0.75 * s, hh - m - 0.3 * s, -d); H.sign.position.set(hw - m - 0.58 * s, hh - m - 0.22 * s, -d);
    H.back.position.set(-hw + m + 0.52 * s, -hh + m + 0.22 * s, -d); H.music.position.set(hw - m - 0.73 * s, -hh + m + 0.22 * s, -d);
    const py = portrait ? -hh + m + 0.75 * s : -hh + m + 0.22 * s;
    H.prev.position.set(-0.95 * s, py, -d); H.next.position.set(0.95 * s, py, -d); H.page.group.position.set(0, py, -d); H.page.group.scale.setScalar(s);
    H.press.group.position.set(0, -hh * 0.62, -d); H.load.group.position.set(0, -hh * 0.62 - 0.34 * Math.min(1, cam.aspect / 1.2), -d); H.load.group.scale.setScalar(Math.min(1, hw / 2.2));
  }

  // ---------------------------------------------------------------- section boards: a solid card that pops up out of the record
  // (pages are laid out and split by content.js into a canvas on the board's face; their buttons become 3D keys on it)
  const board = { g: new THREE.Group(), hinge: new THREE.Group(), flip: new THREE.Group(), w: 4.6, h: 2.85, pages: [], page: 0, btns: [], title: null, open: 0, flipT: -9, flipTo: null, flipDir: 1 };
  scene.add(board.g); board.g.add(board.hinge); board.hinge.add(board.flip); board.canvas = null;
  const PXM = 470;   // (canvas pixels per metre of board)
  const pageCanvas = document.createElement('canvas'); let pageTex = new THREE.CanvasTexture(pageCanvas); pageTex.colorSpace = THREE.SRGBColorSpace; pageTex.anisotropy = 8;
  let video = null, vidTex = null;
  const unclick = (h) => { const i = clickables.indexOf(h); if (i >= 0) clickables.splice(i, 1); };
  function buildBoard(sec) {
    board.btns.forEach(b => b.hit && unclick(b.hit)); board.btns = []; board.flip.clear();
    const dim = sec.board ? sec.board[portrait ? 1 : 0] : (portrait ? [2.75, 4.0] : [3.9, 2.5]); const [w, h] = dim; board.w = w; board.h = h;
    const face = slab(w, h, '#fffdfb', INK, { depth: 0.14, r: 0.2, bevel: 0.03 }); face.position.y = h / 2; board.flip.add(face);
    const rimB = slab(w + 0.1, h + 0.1, INK, INK, { depth: 0.1, r: 0.24, bevel: 0.01 }); rimB.position.set(0, h / 2, -0.04); board.flip.add(rimB);
    const drop = slab(w, h, sec.color, INK, { depth: 0.1, r: 0.24, bevel: 0.01 }); drop.position.set(0.16, h / 2 - 0.16, -0.16); board.flip.add(drop);
    board.canvas = pageCanvas; const cw = Math.round((w - 0.08) * PXM), ch = Math.round((h - 0.08) * PXM);
    if (cw !== pageCanvas.width || ch !== pageCanvas.height) { pageCanvas.width = cw; pageCanvas.height = ch; pageTex.dispose(); pageTex = new THREE.CanvasTexture(pageCanvas); pageTex.colorSpace = THREE.SRGBColorSpace; pageTex.anisotropy = 8; }
    const fp = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.08, h - 0.08), new THREE.MeshBasicMaterial({ map: pageTex, transparent: true })); fp.position.set(0, h / 2, 0.118); board.flip.add(fp);
    const title = sec.id === 'chars' ? CHARS[S.who].name : sec.title;
    const T = makeText(title, { size: Math.min(0.46, w * 0.1), face: 'display', ransom: true, seed: title.length, color: (i) => ({ fi: new THREE.Color('#ffffff'), si: INK.clone(), fs: new THREE.Color(CANDY[(i + 1) % 6]), ss: new THREE.Color('#fff') }), drop: (i) => [new THREE.Color(DROPS[i % 4]), INK.clone()] });
    if (T.width > w * 0.95) T.inner.scale.multiplyScalar(w * 0.95 / T.width);
    T.group.position.set(-w / 2 + 0.2 + Math.min(T.width, w * 0.95) / 2, h + 0.3, 0.14); T.group.rotation.z = 0.035; board.flip.add(T.group); board.title = T;
    board.pages = opts.layout(sec, pageCanvas.width, pageCanvas.height, S.who); drawPage(0);
  }
  function drawPage(i) {
    const P = board.pages[i]; if (!P) return; board.page = i;
    board.btns.forEach(b => { b.g.removeFromParent(); b.hit && unclick(b.hit); }); board.btns = [];
    const x = pageCanvas.getContext('2d'); x.clearRect(0, 0, pageCanvas.width, pageCanvas.height); P.draw(x); pageTex.needsUpdate = true;
    const toW = (px, py, z) => V(-(board.w - 0.08) / 2 + px / PXM, board.h - 0.04 - py / PXM, z);
    if (P.video) { video = P.video.el; vidTex ||= new THREE.VideoTexture(video); vidTex.colorSpace = THREE.SRGBColorSpace; const r = P.video.rect;
      const vm = new THREE.Mesh(new THREE.PlaneGeometry(r.w / PXM, r.h / PXM), new THREE.MeshBasicMaterial({ map: vidTex })); vm.position.copy(toW(r.x + r.w / 2, r.y + r.h / 2, 0.122)); board.flip.add(vm);
      const hit = new THREE.Mesh(new THREE.PlaneGeometry(r.w / PXM, r.h / PXM), new THREE.MeshBasicMaterial({ visible: false })); hit.position.z = 0.01; hit.userData = { act: 'video', hoverK: 0 }; vm.add(hit); clickables.push(hit);
      board.btns.push({ g: vm, hit }); board.vm = vm; } else board.vm = null;
    for (const B of P.buttons) {
      const bw = B.w / PXM, bh = B.h / PXM, g = new THREE.Group(); g.position.copy(toW(B.x + B.w / 2, B.y + B.h / 2, 0.13));
      const col = B.c || '#ff4fa0', inkT = B.dark ? '#3a1450' : '#ffffff';
      const cap = slab(bw, bh, col, new THREE.Color(col).multiplyScalar(0.6).lerp(INK, 0.3), { depth: 0.12, r: Math.min(0.1, bh * 0.4), bevel: 0.02 }); cap.position.z = 0.07; g.add(cap);
      const bk = slab(bw + 0.05, bh + 0.05, INK, INK, { depth: 0.08, r: Math.min(0.12, bh * 0.45), bevel: 0.01 }); bk.position.set(0.02, -0.03, 0.02); g.add(bk);
      const T = makeText(B.label, { size: Math.min(bh * 0.42, 0.2), face: /[぀-ヿ一-鿿]/.test(B.label) ? 'jp' : 'display', color: flatTone(inkT) });
      if (T.width > bw * 0.86) T.inner.scale.multiplyScalar(bw * 0.86 / T.width); T.group.position.z = 0.16; g.add(T.group);
      const hit = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), new THREE.MeshBasicMaterial({ visible: false })); hit.position.z = 0.17; hit.userData = { act: B.act, hoverK: 0, g }; g.add(hit);
      board.flip.add(g); clickables.push(hit); board.btns.push({ g, hit, B, pressed: -9 });
    }
    H.page?.setText(board.pages.length > 1 ? `${i + 1} / ${board.pages.length}` : ' ');
  }
  imgEvents.addEventListener('load', () => { const P = board.pages[board.page]; if (S.sec && P) { P.draw(pageCanvas.getContext('2d')); pageTex.needsUpdate = true; } });
  const BOARD_AT = () => portrait ? { p: V(0, Y_TOP + 0.02, 4.1), yaw: 0 } : { p: V(1.35, Y_TOP + 0.02, 3.95), yaw: -0.14 };
  const charBoardAt = (id) => { const c = CAST_AT[id]; return portrait ? { p: V(c[0], DAIS_Y - 0.02, c[1] + 1.2), yaw: 0, s: 0.62 } : { p: V(c[0] + 1.75, DAIS_Y - 0.02, c[1] + 0.6), yaw: -0.22, s: 0.82 }; };
  const charShot = (id) => { const c = CAST_AT[id]; return portrait ? { p: V(c[0], DAIS_Y + 1.7, c[1] + 7.2), l: V(c[0], DAIS_Y + 1.25, c[1]), fov: 46 } : { p: V(c[0] + 1.0, DAIS_Y + 1.35, c[1] + 6.4), l: V(c[0] + 1.05, DAIS_Y + 1.0, c[1]), fov: 34 }; };
  function boardShot() {
    const B = BOARD_AT(), n = V(Math.sin(B.yaw), 0, Math.cos(B.yaw)), c = B.p.clone().add(V(0, board.h / 2 + 0.25, 0));
    const fov = portrait ? 46 : 34, vf = fov * D / 2, hf = Math.atan(Math.tan(vf) * cam.aspect);
    const d = Math.max((board.h + 1.9) / 2 / Math.tan(vf), (board.w + 1.1) / 2 / Math.tan(hf)) * 1.04;
    return { p: c.clone().addScaledVector(n, d).add(V(0, 0.5, 0)), l: c.clone().add(V(0, 0.15, 0)), fov };
  }

  // ---------------------------------------------------------------- the camera
  const HERO = () => portrait ? { p: V(0, 4.4, 18.5), l: V(0, 2.0, 0.5), fov: 48 } : { p: V(0, 3.5, 12.8), l: V(0, 1.45, 0.6), fov: 36 };
  const camS = { p: V(0, 18, 26), l: V(0, 0, 0), fov: 40 };
  let move = null;
  function moveTo(to, dur = 1.3, lift = 0.6) { move = { from: { p: camS.p.clone(), l: camS.l.clone(), fov: camS.fov }, to, t0: clock.t, dur: reduce ? 0.01 : dur, lift }; }
  function camFrame() {
    if (!move) return; const u = (clock.t - move.t0) / move.dur, k = eio(u);
    camS.p.lerpVectors(move.from.p, move.to.p, k).add(V(0, Math.sin(k * Math.PI) * move.lift, 0)); camS.l.lerpVectors(move.from.l, move.to.l, eio(u * 1.1)); camS.fov = lerp(move.from.fov, move.to.fov ?? move.from.fov, k);
    if (u >= 1) move = null;
  }

  // ---------------------------------------------------------------- the flow
  function start() { if (S.mode !== 'title') return; S.mode = 'intro'; S.t0 = clock.t; }
  function openSec(id) {
    const sec = SECTIONS.find(s => s.id === id); if (!sec || S.trans || S.mode === 'title' || S.mode === 'intro') return;
    if (S.mode === 'sec' && S.sec === id) return;
    const key = keys.find(k => k.id === id);
    S.trans = { kind: S.mode === 'sec' ? 'swap' : 'in', t0: clock.t, id }; S.sel = SECTIONS.indexOf(sec);
    if (key && S.mode !== 'sec') key.press = clock.t;
    recMat.uniforms.uKey.value.set(sec.color); recMat.uniforms.uWave.value.set(key ? key.g.position.x : 0, key ? key.g.position.z : 4, 0);
    video?.pause(); opts.onSection?.(id);
  }
  function home() { if (S.mode !== 'sec' || S.trans) return; S.trans = { kind: 'out', t0: clock.t }; video?.pause(); opts.onSection?.(null); }
  function nextPage(dir) { if (S.mode !== 'sec' || S.trans || board.pages.length < 2 || clock.t - board.flipT < 0.6) return; board.flipT = clock.t; board.flipDir = dir; board.flipTo = (board.page + dir + board.pages.length) % board.pages.length; }
  function pickChar(id) {
    if (!CHARS[id]) return; if (S.mode === 'sec' && S.sec === 'chars') { if (S.who === id || S.trans) return; S.trans = { kind: 'charswap', t0: clock.t, to: id }; moveTo(charShot(id), 1.0, 0.3); }
    else { S.who = id; openSec('chars'); }
  }
  function transFrame() {
    const T = S.trans; if (!T) return; const u = clock.t - T.t0;
    if (T.kind === 'charswap') { board.open = u < 0.35 ? 1 - sm(u / 0.35) : sm((u - 0.6) / 0.5);
      if (u >= 0.35 && !T.built) { T.built = true; S.who = T.to; buildBoard(SECTIONS.find(s => s.id === 'chars')); }
      if (u > 1.1) { board.open = 1; S.trans = null; } return; }
    if (T.kind === 'in' || T.kind === 'swap') {
      if (T.kind === 'swap' && u < 0.4) { board.open = 1 - sm(u / 0.4); return; }
      if (!T.built) { T.built = true; S.sec = T.id; S.mode = 'sec'; S.scratch = clock.t; buildBoard(SECTIONS.find(s => s.id === T.id)); board.open = 0;
        moveTo(T.id === 'chars' ? charShot(S.who) : boardShot(), 1.35, 0.9); T.tb = clock.t; }
      const v = clock.t - T.tb; board.open = v < 0.75 ? 0 : eob((v - 0.75) / 0.6);
      if (v > 1.4) { board.open = 1; S.trans = null; }
    } else if (T.kind === 'out') {
      board.open = 1 - sm(u / 0.45);
      if (u > 0.2 && !T.moved) { T.moved = true; moveTo(HERO(), 1.25, 0.7); }
      if (u > 1.3) { S.mode = 'menu'; S.sec = null; S.trans = null; board.open = 0; board.btns.forEach(b => b.hit && unclick(b.hit)); }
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
    if (was !== portrait && S.mode === 'sec' && !S.trans) { buildBoard(SECTIONS.find(s => s.id === S.sec)); Object.assign(camS, S.sec === 'chars' ? charShot(S.who) : boardShot()); }
    else if (S.mode === 'sec' && !S.trans && S.sec !== 'chars') Object.assign(camS, boardShot());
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
    const pulse = S.muted ? 0 : Math.pow(1 - (((A.beat % 1) + 1) % 1), 4);

    // the opening: the camera spirals down from high over the clouds, the needle drops, the record starts, the keys rise
    let spinRate = 0.16;
    if (S.mode === 'title') { spinRate = 0; const a = t * 0.05; camS.p.set(Math.sin(a) * 22, 16 + Math.sin(t * 0.2) * 0.6, Math.cos(a) * 22); camS.l.set(0, 0.5, 0); camS.fov = 40; }
    else if (S.mode === 'intro') {
      const u = t - S.t0, Hh = HERO(), k = eio(u / 3.6), a = lerp(Math.atan2(camS.p.x, camS.p.z) * (u < 0.05 ? 1 : 0) + (u < 0.05 ? 0 : S.a0 ?? 0), 0, k); if (u < 0.05) S.a0 = Math.atan2(camS.p.x, camS.p.z);
      const aa = lerp(S.a0 ?? 0, 0, k), r = lerp(22, Hh.p.z, k);
      camS.p.set(Math.sin(aa) * r, lerp(16, Hh.p.y, eio(u / 3.2)), Math.cos(aa) * r); camS.l.lerpVectors(V(0, 0.5, 0), Hh.l, k); camS.fov = lerp(40, Hh.fov, k);
      armPivot.rotation.y = lerp(ARM_REST, ARM_PLAY, eio((u - 0.2) / 1.0)); armPivot.rotation.x = -0.08 + 0.08 * sm((u - 1.2) / 0.3);
      spinRate = 0.16 * sm((u - 1.3) / 1.0);
      if (u > (reduce ? 0.05 : 4.0)) { S.mode = 'menu'; Object.assign(camS, HERO()); opts.onMenu?.(); }
    } else { armPivot.rotation.y = ARM_PLAY + Math.sin(t * 0.7) * 0.004; armPivot.rotation.x = 0; }
    // the scratch: a fast spin forward, a little rock back, then the steady spin again
    const su = t - S.scratch; let scr = 0; if (su >= 0 && su < 1.3) scr = Math.sin(Math.min(su / 0.9, 1) * Math.PI) * 6 - (su > 0.9 ? Math.sin((su - 0.9) / 0.4 * Math.PI) * 3 : 0);
    S.spin += (spinRate + scr) * dt; record.rotation.y = -S.spin;
    recMat.uniforms.uBeat.value = pulse; skyMat.uniforms.uT.value = t;
    { const w = recMat.uniforms.uWave.value; if (w.z < 12) w.z += dt * 10; }
    { const b = Math.floor(A.beat * 2); for (let i = 0; i < 72; i++) { const on = ((i + b * 3) % 12) < 3; _c.set(on ? CANDY[(i >> 2) % 6] : '#ffffff'); if (!on) _c.lerp(_w, 0.4); leds.setColorAt(i, _c); } leds.instanceColor.needsUpdate = true; }
    clouds.rotation.y = t * 0.004; clouds.position.y = Math.sin(t * 0.15) * 0.3;
    logo.visible = S.mode !== 'sec' || !!S.trans; logo.position.y = 3.55 + Math.sin(t * 1.1) * 0.08 + pulse * 0.04; logo.rotation.set(Math.sin(t * 0.7) * 0.05, Math.sin(t * 0.45) * 0.12, Math.sin(t * 0.9) * 0.03);
    const fk = S.mode === 'sec' ? 0 : 1; floaters.forEach((o) => { const u = o.userData; u.k = (u.k ?? 1) + (fk - (u.k ?? 1)) * 0.08; o.visible = u.k > 0.02; o.scale.setScalar(Math.max(0.001, u.k)); o.position.set(Math.cos(u.a + t * 0.05) * u.d, u.y + Math.sin(t * 0.8 + u.ph) * 0.25, Math.sin(u.a + t * 0.05) * u.d - 0.5); o.rotation.set(Math.sin(t * 0.6 + u.ph) * 0.4, t * 0.5 + u.ph, Math.sin(t * 0.4 + u.ph) * 0.3); });

    // the keys: rise in the opening, hover lifts them, a hit slams them down, in a section they sink into the record
    const keysUp = (S.mode === 'menu' && !S.trans) || S.mode === 'intro' ? 1 : 0;
    keys.forEach((k, i) => {
      const P = k.home || KEYPOS(i, keys.length), iu = S.mode === 'intro' ? clamp((t - S.t0 - 2.6 - i * 0.12) / 0.6, 0, 1) : 1;
      if (S.mode === 'intro') k.up = eob(iu); else if (S.mode === 'title') k.up = 0; else { const tg = keysUp; k.up += (tg - k.up) * (1 - Math.exp(-dt * (tg > k.up ? 4 : 6))); }
      const hv = S.hover === 'sec:' + k.id || (S.kbd && S.sel === i && S.mode === 'menu') ? 1 : 0; k.hover += (hv - k.hover) * (1 - Math.exp(-dt * 12));
      const pu = t - k.press, slam = pu >= 0 && pu < 0.5 ? Math.sin(Math.min(pu / 0.12, 1) * Math.PI / 2) * (1 - sm((pu - 0.12) / 0.38)) : 0;
      const sc = portrait ? 0.56 : 0.66;
      k.g.visible = k.up > 0.01; k.g.position.set(P.p.x, P.p.y - (1 - k.up) * 1.4 + k.hover * 0.14 - slam * 0.28 + Math.sin(t * 1.6 + i) * 0.03 + pulse * 0.03, P.p.z);
      k.g.rotation.set(-0.22 + Math.sin(t * 1.1 + i * 0.8) * 0.03, P.yaw + Math.sin(t * 0.7 + i) * 0.04, Math.sin(t * 0.9 + i * 1.3) * 0.03);
      k.g.scale.setScalar(Math.max(0.001, sc * (0.6 + 0.4 * k.up) * (1 + k.hover * 0.08)));
      k.icon.rotation.y = t * 0.8 + i; k.icon.position.y = 0.78 + Math.sin(t * 2 + i) * 0.05 + k.hover * 0.1;
      k.ring.position.set(P.p.x, Y_TOP + 0.02, P.p.z + 0.25); k.ring.scale.setScalar(sc * (0.9 + k.hover * 0.25 + pulse * 0.08 + slam * 0.6)); k.ring.material.opacity = (0.35 + 0.5 * k.hover) * k.up; k.ring.visible = k.up > 0.02;
    });

    // the cast: dancing to the song; in CHARACTERS the picked one dances full out and the rest calm down
    for (const [id, ch] of Object.entries(cast)) {
      const pk = clamp((t - ch.pop) / 0.5, 0, 1), sel = S.mode === 'sec' && S.sec === 'chars' ? (S.who === id ? 1 : 0.5) : 1;
      ch.scene.scale.setScalar(pk < 1 ? Math.max(0.001, eob(pk)) : 1);
      try { ch.update(A.beat, A.spb, t, dt, sel); } catch (e) { console.warn(e); delete cast[id]; continue; }
      const hk = S.hover === 'char:' + id ? 1 : 0; ch.hit.userData.hoverK += (hk - ch.hit.userData.hoverK) * 0.2; ch.scene.position.y = DAIS_Y + ch.hit.userData.hoverK * 0.05;
    }

    // the board: popping up on its hinge out of the record, pages flipping round, its buttons growing out of it
    transFrame();
    { const B = S.sec === 'chars' ? charBoardAt(S.who) : BOARD_AT(); board.g.position.copy(B.p); board.g.rotation.y = B.yaw; board.g.scale.setScalar(B.s || 1);
      board.g.visible = board.open > 0.002 && !!S.sec; board.hinge.rotation.x = (1 - board.open) * -Math.PI / 2;
      const fu = (t - board.flipT) / 0.6;
      if (fu >= 0 && fu < 1) { board.flip.rotation.y = (fu < 0.5 ? eio(fu * 2) : eio((fu - 0.5) * 2) - 1) * Math.PI / 2 * -board.flipDir; board.flip.position.y = Math.sin(fu * Math.PI) * 0.22;
        if (fu >= 0.5 && board.flipTo != null) { drawPage(board.flipTo); board.flipTo = null; } }
      else { board.flip.rotation.y = 0; board.flip.position.y = 0; }
      if (board.vm) board.vm.visible = !!video && (!video.paused || video.currentTime > 0.05);
      if (board.title) animLetters(board.title, t, clamp(board.open * 1.2 - 0.2, 0, 1), 0, 2, 1, A.beat);
      for (const b of board.btns) { if (!b.B) continue; const bu = clamp((board.open - 0.5) * 2, 0, 1), hk = S.hoverObj === b.hit ? 1 : 0; b.hit.userData.hoverK += (hk - b.hit.userData.hoverK) * 0.25;
        b.g.scale.setScalar(Math.max(0.001, eob(bu) * (1 + 0.06 * b.hit.userData.hoverK))); b.g.position.z = 0.13 + b.hit.userData.hoverK * 0.06 - (t - b.pressed < 0.15 ? 0.06 : 0); } }

    // the HUD
    if (H.home) {
      const on = S.mode === 'menu' || S.mode === 'sec' ? 1 : S.mode === 'intro' ? sm((t - S.t0 - 3.2) / 0.6) : 0;
      for (const o of [H.home, H.sign, H.music]) { o.visible = on > 0.01; o.rotation.set(0, (1 - on) * 1.4, 0); }
      const bk = S.mode === 'sec' && S.trans?.kind !== 'out' ? 1 : 0; H.back.userData.k = (H.back.userData.k || 0) + (bk - (H.back.userData.k || 0)) * 0.15; H.back.visible = H.back.userData.k > 0.02; H.back.rotation.y = (1 - H.back.userData.k) * -1.5;
      const pg = S.mode === 'sec' && !S.trans && board.pages.length > 1 && board.open > 0.9; H.prev.visible = H.next.visible = H.page.group.visible = pg;
      H.press.group.visible = S.mode === 'title'; animLetters(H.press, t, 1, 0, 2, 0.6 + 0.4 * Math.sin(t * 3), t * 2);
      H.press.group.scale.setScalar(Math.min(1, cam.aspect / 1.9) * (1 + Math.sin(t * 3) * 0.03));
      const nc = Object.keys(cast).length; H.load.group.visible = S.mode === 'title'; H.load.setText(nc < 5 ? `LOADING THE CAST ${nc}/5` : 'SOUND ON: SYASKI\'S SONG PLAYS');
      H.music.userData.T.setText(S.muted ? 'MUSIC OFF' : 'MUSIC ON'); H.eq.forEach((b, i) => { b.scale.y = S.muted ? 0.25 : 0.3 + (i === 1 ? A.kick : pulse) * 0.9 + 0.1 * Math.sin(t * 9 + i * 2); });
      for (const [o, act] of [[H.sign, 'signin'], [H.back, 'back'], [H.music, 'music'], [H.prev, 'prev'], [H.next, 'next'], [H.home, 'home']]) { const hk = S.hover === act ? 1 : 0; o.userData.hk = (o.userData.hk || 0) + (hk - (o.userData.hk || 0)) * 0.25; o.position.z = -4 + o.userData.hk * 0.15; }
    }

    camFrame();
    const hand = reduce ? 0 : 1;
    cam.position.copy(camS.p).add(V(Math.sin(t * 0.37) * 0.03, Math.sin(t * 0.53 + 1) * 0.02, 0).multiplyScalar(hand));
    cam.lookAt(camS.l); cam.fov = camS.fov - (S.mode === 'menu' ? S.kick * 0.25 * hand : 0); cam.updateProjectionMatrix();
    if (!skipDraw) { R.autoClear = true; R.render(scene, cam); R.autoClear = false; R.clearDepth(); R.render(hud, hcam); }
  }
  if (!opts.manual) requestAnimationFrame(frame);
  window.__site = { S, cam, R, board, step(sec, draws = 1) { const n = Math.max(1, Math.round(sec / 0.05)); for (let i = 0; i < n; i++) { skipDraw = i < n - draws; frame(performance.now(), sec / n); } skipDraw = false; } };
  resize(true);

  return {
    S, ready, castReady, start, openSec, home, nextPage, pickChar,
    hover(x, y) { const o = pick(x, y); S.hover = o?.userData?.act || null; S.hoverObj = o; if (o) S.kbd = false; return !!o; },
    click(x, y) { const o = pick(x, y); const a = o?.userData?.act; if (!a) return null; const b = board.btns.find(b => b.hit === o); if (b) b.pressed = clock.t; return a; },
    setMuted(m) { S.muted = m; },
    video: () => video,
  };
}
