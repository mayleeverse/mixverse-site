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

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const D = Math.PI / 180;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const lerp = (a, b, k) => a + (b - a) * k;
const sm = (u) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
const eio = (u) => { u = clamp(u, 0, 1); return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; };
const SP = (u, w = 11, z = 7) => (u <= 0 ? 0 : 1 - Math.exp(-z * u) * Math.cos(w * u));   // (a spring 0 -> 1 with one small overshoot)
const toon = (() => { const d = new Uint8Array([90, 170, 255]); const t = new THREE.DataTexture(d, 3, 1, THREE.RedFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
const toonM = (c, o = {}) => new THREE.MeshToonMaterial({ color: c, gradientMap: toon, ...o });
const R_DISC = 7, Y_TOP = 0.14, DAIS_Y = Y_TOP + 0.45;
const CANDY = ['#ff4fa0', '#33b6ff', '#ffc83a', '#b46ef0', '#2fd29a', '#ff8a3d'];
const lighten = (c, k = 0.35) => '#' + new THREE.Color(c).lerp(new THREE.Color('#ffffff'), k).getHexString();

export function createSite(opts) {
  const canvas = opts.canvas, reduce = opts.reduceMotion, mobile = opts.mobile;
  const R = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  R.outputColorSpace = THREE.SRGBColorSpace; R.setClearColor('#f7cfe2');
  let pr = Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 1.75);
  const scene = new THREE.Scene(); scene.fog = new THREE.Fog('#f9d6e8', 30, 130);
  const cam = new THREE.PerspectiveCamera(34, 16 / 9, 0.05, 600);
  const hud = new THREE.Scene(), hcam = new THREE.PerspectiveCamera(30, 16 / 9, 0.1, 50);
  scene.add(new THREE.HemisphereLight(0xfff2fa, 0xd8c6ff, 1.35));
  const sun = new THREE.DirectionalLight(0xffffff, 1.9); sun.position.set(-6, 12, 10); scene.add(sun);
  const rimL = new THREE.DirectionalLight(0xffd0ea, 0.9); rimL.position.set(8, 5, -10); scene.add(rimL);
  const clock = { t: 0 };
  let portrait = false;

  // ---------------------------------------------------------------- sky
  const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uT: { value: 0 } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uT; varying vec3 vP;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main(){ float y = vP.y; vec3 top = vec3(0.6, 0.53, 0.98), mid = vec3(1.0, 0.75, 0.87), low = vec3(1.0, 0.93, 0.9);
        vec3 c = mix(mid, top, smoothstep(0.05, 0.75, y)); c = mix(low, c, smoothstep(-0.25, 0.12, y));
        float g = pow(max(dot(vP, normalize(vec3(-0.35, 0.18, -0.92))), 0.0), 18.0); c += vec3(1.0, 0.86, 0.7) * g * 0.55;
        float bow = smoothstep(0.035, 0.0, abs(length(vP.xy - vec2(0.0, -0.55)) - 0.95)) * step(-0.2, vP.z * -1.0) * smoothstep(0.0, 0.3, y);
        vec3 rb = 0.5 + 0.5 * cos(6.2831 * (length(vP.xy - vec2(0.0, -0.55)) * 9.0 + vec3(0.0, 0.33, 0.67)));
        c = mix(c, rb, bow * 0.28);
        vec2 sp = floor(vec2(atan(vP.z, vP.x) * 160.0, y * 160.0)); float s = step(0.996, h(sp)) * smoothstep(0.35, 0.8, y) * (0.6 + 0.4 * sin(uT * 2.0 + h(sp + 3.0) * 40.0));
        gl_FragColor = vec4(c + s * 0.6, 1.0); }` });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(400, 48, 24), skyMat));

  // ---------------------------------------------------------------- the cloud sea
  const clouds = new THREE.Group(); scene.add(clouds);
  { const n = mobile ? 200 : 380, im = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), toonM('#ffffff', { emissive: '#ffe6f1', emissiveIntensity: 0.35 }), n), m = new THREE.Matrix4(), q = new THREE.Quaternion();
    let k = 0, s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const puff = (cx, cy, cz, size, parts) => { for (let i = 0; i < parts && k < n; i++, k++) { const a = r() * 6.28, d = r() * size, sc = size * (0.45 + r() * 0.5);
      m.compose(V(cx + Math.cos(a) * d * 1.4, cy + r() * size * 0.35, cz + Math.sin(a) * d * 0.8), q, V(sc * 1.25, sc * 0.8, sc)); im.setMatrixAt(k, m); im.setColorAt(k, new THREE.Color().setHSL(0.93 + r() * 0.06, 0.6, 0.93 + r() * 0.05)); } };
    for (let i = 0; i < 30; i++) { const a = r() * 6.28, d = 12 + r() * 55; puff(Math.cos(a) * d, -7 - r() * 5, Math.sin(a) * d - 8, 3 + r() * 4, 8); }
    for (let i = 0; i < 10; i++) { const a = (-0.6 + r() * 1.2) + Math.PI, d = 40 + r() * 40; puff(Math.sin(a) * d * 1.3, 4 + r() * 14, Math.cos(a) * d, 4 + r() * 5, 9); }
    for (let i = 0; i < 8; i++) { const a = r() * 6.28, d = 16 + r() * 10; puff(Math.cos(a) * d, -2.5 - r() * 2, Math.sin(a) * d * 0.6 - 4, 1.6 + r(), 5); }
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
        float tr = step(0.5, fract(r * 0.62 + 0.15)) * 0.0; c = mix(c, c * 0.92, tr);
        c += vec3(1.0, 0.95, 1.0) * pow(abs(sin(a + 0.6)), 24.0) * band * 0.35 + vec3(0.9, 0.95, 1.0) * pow(abs(sin(a * 2.0 - 1.1)), 60.0) * band * 0.18;
        float wr = length(vW.xz - uWave.xy); c = mix(c, uKey + 0.2, smoothstep(0.45, 0.0, abs(wr - uWave.z)) * (1.0 - smoothstep(0.0, 10.0, uWave.z)) * 0.9);
        c += vec3(1.0, 0.8, 0.95) * uBeat * 0.08 * band;
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }` });
  { const top = new THREE.Mesh(new THREE.CircleGeometry(R_DISC, 160), recMat); top.rotation.x = -Math.PI / 2; top.position.y = Y_TOP; record.add(top);
    record.add(new THREE.Mesh(new THREE.CylinderGeometry(R_DISC, R_DISC * 0.985, 0.28, 160, 1, true), toonM('#d2448f')));
    const under = new THREE.Mesh(new THREE.CircleGeometry(R_DISC * 0.985, 96), toonM('#b33a7c')); under.rotation.x = Math.PI / 2; under.position.y = -0.14; record.add(under);
    const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d');
    const lt = new THREE.CanvasTexture(c); lt.colorSpace = THREE.SRGBColorSpace; lt.anisotropy = 8;
    const paint = () => { x.fillStyle = '#fff4fa'; x.beginPath(); x.arc(512, 512, 512, 0, 7); x.fill(); x.fillStyle = '#ffd0e7'; x.beginPath(); x.arc(512, 512, 470, 0, 7); x.fill();
      x.fillStyle = '#fff4fa'; x.beginPath(); x.arc(512, 512, 395, 0, 7); x.fill(); x.font = '62px "Titan One", sans-serif'; x.fillStyle = '#5a1f4f'; x.textAlign = 'center'; x.textBaseline = 'middle';
      const w = 'MiXVERSE ★ RHYTHM ★ MUSIC ★ YOUR WORLD ★ ', N = w.length * 2;
      for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2; x.save(); x.translate(512 + Math.cos(a) * 433, 512 + Math.sin(a) * 433); x.rotate(a + Math.PI / 2); x.fillText(w[i % w.length], 0, 0); x.restore(); } lt.needsUpdate = true; };
    paint(); document.fonts?.load('62px "Titan One"').then(paint);
    const label = new THREE.Mesh(new THREE.CircleGeometry(3.05, 96), new THREE.MeshBasicMaterial({ map: lt })); label.rotation.x = -Math.PI / 2; label.position.y = Y_TOP + 0.004; record.add(label); }
  const leds = new THREE.InstancedMesh(new THREE.SphereGeometry(0.075, 10, 8), new THREE.MeshBasicMaterial(), 72);
  { const m = new THREE.Matrix4(); for (let i = 0; i < 72; i++) { const a = i / 72 * Math.PI * 2; m.makeTranslation(Math.cos(a) * (R_DISC + 0.02), 0.0, Math.sin(a) * (R_DISC + 0.02)); leds.setMatrixAt(i, m); leds.setColorAt(i, new THREE.Color('#fff')); } record.add(leds); }
  // the dais (it doesn't spin), with a rim of tiny lights and a scalloped trim
  const daisLeds = new THREE.InstancedMesh(new THREE.SphereGeometry(0.045, 8, 6), new THREE.MeshBasicMaterial(), 48);
  { const b = new THREE.Mesh(new THREE.CylinderGeometry(2.55, 2.7, 0.45, 80), toonM('#fff7fb')); b.position.y = Y_TOP + 0.225; scene.add(b);
    const t = new THREE.Mesh(new THREE.CylinderGeometry(2.45, 2.45, 0.04, 80), toonM('#ffc2df')); t.position.y = DAIS_Y; scene.add(t);
    const ring2 = new THREE.Mesh(new THREE.RingGeometry(1.7, 1.78, 80), new THREE.MeshBasicMaterial({ color: '#ffffff' })); ring2.rotation.x = -Math.PI / 2; ring2.position.y = DAIS_Y + 0.025; scene.add(ring2);
    const band = new THREE.Mesh(new THREE.TorusGeometry(2.62, 0.06, 10, 96), toonM('#ff4fa0')); band.rotation.x = Math.PI / 2; band.position.y = Y_TOP + 0.36; scene.add(band);
    const band2 = new THREE.Mesh(new THREE.TorusGeometry(2.69, 0.06, 10, 96), toonM('#7cc9f5')); band2.rotation.x = Math.PI / 2; band2.position.y = Y_TOP + 0.12; scene.add(band2);
    const sc = new THREE.InstancedMesh(new THREE.SphereGeometry(0.16, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), toonM('#ffffff'), 40), m = new THREE.Matrix4(), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0));
    for (let i = 0; i < 40; i++) { const a = i / 40 * Math.PI * 2; m.compose(V(Math.cos(a) * 2.47, DAIS_Y - 0.02, Math.sin(a) * 2.47), new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI, -a + Math.PI / 2, 0)), V(1, 1, 0.6)); sc.setMatrixAt(i, m); } scene.add(sc);
    const mm = new THREE.Matrix4(); for (let i = 0; i < 48; i++) { const a = i / 48 * Math.PI * 2; mm.makeTranslation(Math.cos(a) * 2.63, Y_TOP + 0.24, Math.sin(a) * 2.63); daisLeds.setMatrixAt(i, mm); daisLeds.setColorAt(i, new THREE.Color('#fff')); } scene.add(daisLeds); }

  // ---------------------------------------------------------------- the tonearm, the speakers, the beams
  const arm = new THREE.Group(); arm.position.set(8.4, Y_TOP, -3.6); scene.add(arm);
  const armPivot = new THREE.Group(); armPivot.position.y = 1.15; arm.add(armPivot);
  { const base = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.9, 0.5, 40), toonM('#fff7fb')); base.position.y = 0.25; arm.add(base);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.9, 24), toonM('#d9c6e6')); post.position.y = 0.75; arm.add(post);
    armPivot.add(new THREE.Mesh(new THREE.SphereGeometry(0.34, 24, 16), toonM('#ff8cc6')));
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 6.2, 16), toonM('#ffffff')); rod.rotation.x = Math.PI / 2; rod.position.z = 3.1; armPivot.add(rod);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.28, 0.9), toonM('#ff4fa0')); head.position.set(0, -0.12, 6.25); armPivot.add(head);
    const cw = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.5, 24), toonM('#5a1f4f')); cw.rotation.x = Math.PI / 2; cw.position.z = -0.6; armPivot.add(cw); }
  const ARM_REST = -0.15, ARM_PLAY = -0.62; armPivot.rotation.set(-0.08, ARM_REST, 0);
  // speaker stacks either side, cones pumping on the kick
  const cones = [];
  for (const sx of [-1, 1]) {
    const st = new THREE.Group(); st.position.set(sx * 11.2, -1.2, -2.5); st.rotation.y = -sx * 0.45; scene.add(st);
    const box = (w, h, d, c, y) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), toonM(c)); m.position.y = y; st.add(m); return m; };
    box(2.6, 4.6, 2.0, '#fff4fa', 2.3); box(2.75, 0.22, 2.15, '#ff4fa0', 4.7); box(2.75, 0.22, 2.15, '#7cc9f5', -0.05);
    for (const [y, r] of [[3.35, 0.78], [1.25, 0.95]]) { const g = new THREE.Group(); g.position.set(0, y, 1.01); st.add(g);
      const rimC = new THREE.Mesh(new THREE.TorusGeometry(r, 0.12, 12, 40), toonM('#ff8cc6')); g.add(rimC);
      const cone = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.92, r * 0.25, 0.3, 36, 1, true), toonM('#5a1f4f', { side: THREE.DoubleSide })); cone.rotation.x = Math.PI / 2; cone.position.z = -0.05; g.add(cone);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(r * 0.28, 20, 12), toonM('#ff4fa0')); cap.scale.z = 0.6; g.add(cap); cones.push(g); }
    const tw = new THREE.Mesh(new THREE.SphereGeometry(0.26, 16, 10), toonM('#ffc83a')); tw.position.set(0, 4.2, 1.0); tw.scale.z = 0.5; st.add(tw);
  }
  // stage beams: soft cones of light from behind the cast, sweeping the sky on the beat
  const beams = [], beamMat = (c) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false, uniforms: { uC: { value: new THREE.Color(c) }, uK: { value: 0.5 } },
    vertexShader: 'varying float vY; varying vec3 vN, vV; void main(){ vY = uv.y; vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = -mv.xyz; vN = normalMatrix * normal; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform vec3 uC; uniform float uK; varying float vY; varying vec3 vN, vV; void main(){ float e = abs(dot(normalize(vN), normalize(vV))); gl_FragColor = vec4(uC * uK * pow(e, 2.0) * smoothstep(0.0, 0.25, vY) * (1.0 - vY) * 0.5, 1.0); }' });
  ['#ff8cc6', '#7cc9f5', '#ffd23f', '#c9a6ff'].forEach((c, i) => { const g = new THREE.Group(); g.position.set((i - 1.5) * 2.2, -0.2, -3.6); scene.add(g);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 0.12, 26, 24, 1, true), beamMat(c)); m.position.y = 13; g.add(m); beams.push({ g, m, i }); });

  // ---------------------------------------------------------------- the logo, floating over the cast as a stack of stickers
  const logo = new THREE.Group(); logo.position.set(0, 3.6, -1.3); scene.add(logo);
  new THREE.TextureLoader().load('assets/logo.webp', (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const w = 3.7, h = w * 636 / 1400, g = new THREE.PlaneGeometry(w, h);
    for (const [z, col, off, front] of [[0, '#ffffff', 0, 1], [-0.06, '#5a1f4f', 0.07, 0], [-0.12, '#ff8cc6', 0.14, 0]]) {
      const m = new THREE.MeshBasicMaterial({ map: t, alphaTest: 0.4, color: front ? 0xffffff : col, fog: false });
      if (!front) m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n diffuseColor.rgb = diffuse;'); };
      const p = new THREE.Mesh(g, m); p.position.set(off, -off, z); logo.add(p); } });

  const floaters = [], keys = [], clickables = [], confetti = [];
  const KEYPOS = (i, n) => { if (portrait) { const row = i < 3 ? 0 : 1, a = (row ? (i - 3.5) * 17 : (i - 1) * 15) * D, r = row ? 4.4 : 5.9; return { p: V(Math.sin(a) * r, Y_TOP + 0.65 + row * 0.25, Math.cos(a) * r - 0.2), yaw: a * 0.85 }; }
    const x = (i - (n - 1) / 2); return { p: V(x * 1.78, Y_TOP + 0.65 + Math.abs(x) * 0.06, 5.75 - x * x * 0.12), yaw: -x * 0.07 }; };

  // ---------------------------------------------------------------- the cast
  const CAST_AT = { syaski: [0, 0.55, 0], alki: [-1.1, 0.0, 14], r1nner: [1.1, 0.0, -14], neezoo: [-1.95, -0.7, 26], carson: [1.95, -0.7, -26] };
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
    // the game's own stickers floating round the stage
    const F = [['NOTE', 1.4], ['HEART', 1.1], ['STAR', 1.5], ['SPARKLE', 1.6], ['NOTE2', 1.2], ['PIXHEART', 1.5], ['BOW', 0.9], ['VINYL', 1.1], ['HEART_GING', 1.0], ['STAR', 1.2], ['SPARKLE_Y', 1.7], ['NOTE', 1.2], ['CROWN', 1.0], ['HEART_S', 2.2], ['VINYL', 0.9], ['SPARKLE', 1.3], ['NOTE2', 1.0], ['STAR_S', 2.4]];
    F.forEach(([nm, s], i) => { const o = new THREE.Group(), p = piece(nm); p.scale.setScalar(s); o.add(p); o.userData = { a: i / F.length * Math.PI * 2 + 0.3, d: 3.8 + (i % 4) * 1.3, y: 1.9 + (i % 5) * 0.6, ph: i * 1.7, k: 1 }; scene.add(o); floaters.push(o); });
    // the orbit ring round the logo, a metronome by the tonearm, a bunny sitting on the dais
    { const rb = piece('RING_BACK'), rf = piece('RING_FRONT'); for (const r of [rb, rf]) { r.scale.setScalar(1.25); logo.add(r); } rb.position.z = -0.2; rf.position.z = 0.15; logo.userData.ring = [rb, rf];
      const met = piece('METRONOME'); met.scale.setScalar(2.6); met.position.set(9.6, Y_TOP + 1.7, -5.6); met.rotation.y = -0.5; scene.add(met); logo.userData.met = met;
      const bun = plushBunny(); bun.position.set(-3.7, Y_TOP, 2.2); bun.rotation.y = 0.55; bun.userData.y0 = Y_TOP; scene.add(bun); logo.userData.bun = bun; }
    buildHud(); S.ready = true; resize(true);
    // (the pictures the pages use, loaded now so no frame ever shows empty)
    ['assets/cover_syaski.webp', 'assets/cover_alki.webp', 'assets/shot_garage.webp', 'assets/shot_garage2.webp', 'assets/trailer_poster.jpg', 'assets/trailer_poster_v.jpg'].forEach(src => texOf(src));
  });

  // ---------------------------------------------------------------- a plush bunny sitting on the dais (a stage prop, toon shaded)
  function plushBunny() {
    const g = new THREE.Group(), fur = toonM('#fff7fb'), pinkIn = toonM('#ffb8d6'), blush = new THREE.MeshBasicMaterial({ color: '#ff9cc8', transparent: true, opacity: 0.85 }), ink = toonM('#3a1450'), shine = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    const ball = (r, m, x, y, z, sx = 1, sy = 1, sz = 1, par = g) => { const o = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 24), m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); par.add(o); return o; };
    const body = new THREE.Group(); g.add(body); ball(0.34, fur, 0, 0.3, 0, 1, 0.92, 0.95, body);
    ball(0.17, pinkIn, 0, 0.3, 0.27, 1, 1.15, 0.5, body);   // (tummy patch)
    for (const sx of [-1, 1]) { ball(0.11, fur, sx * 0.17, 0.06, 0.2, 1.2, 0.8, 1.4, body); ball(0.05, pinkIn, sx * 0.17, 0.05, 0.33, 1, 0.8, 0.5, body);   // (feet, pink toe beans)
      ball(0.09, fur, sx * 0.29, 0.33, 0.14, 0.9, 1.3, 0.9, body); }   // (paws)
    ball(0.09, fur, 0, 0.18, -0.32, 1, 1, 1, body);   // (tail)
    const head = new THREE.Group(); head.position.y = 0.72; g.add(head);
    ball(0.3, fur, 0, 0, 0, 1.12, 0.95, 1, head); ball(0.12, fur, 0, -0.08, 0.24, 1.4, 0.8, 0.8, head);   // (head, muzzle)
    ball(0.03, pinkIn, 0, -0.03, 0.33, 1.3, 1, 1, head);   // (nose)
    const eyes = []; for (const sx of [-1, 1]) { const e = ball(0.055, ink, sx * 0.12, 0.04, 0.25, 0.9, 1.15, 0.6, head); ball(0.018, shine, sx * 0.12 - 0.015, 0.07, 0.29, 1, 1, 0.5, head); eyes.push(e);
      const b = new THREE.Mesh(new THREE.CircleGeometry(0.05, 20), blush); b.position.set(sx * 0.2, -0.06, 0.255); b.rotation.y = sx * 0.55; b.scale.y = 0.6; head.add(b); }
    const ears = []; for (const sx of [-1, 1]) { const e = new THREE.Group(); e.position.set(sx * 0.12, 0.22, -0.02); head.add(e);
      ball(0.09, fur, 0, 0.24, 0, 0.85, 2.9, 0.55, e); ball(0.055, pinkIn, 0, 0.24, 0.035, 0.75, 2.5, 0.35, e); ears.push(e); }
    // (a pink bow on her right ear)
    const bow = new THREE.Group(); bow.position.set(-0.13, 0.28, 0.06); head.add(bow); const bm = toonM('#ff4fa0');
    for (const sx of [-1, 1]) { const w = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.14, 16), bm); w.rotation.z = sx * Math.PI / 2; w.position.x = sx * 0.07; bow.add(w); } ball(0.035, bm, 0, 0, 0.01, 1, 1, 1, bow);
    g.scale.setScalar(1.1); g.userData = { body, head, ears, eyes }; return g;
  }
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
  const HERO = () => portrait ? { p: V(0, 4.4, 18.5), l: V(0, 2.0, 0.5), fov: 48 } : { p: V(0, 3.5, 12.8), l: V(0, 1.45, 0.6), fov: 36 };
  const camS = { p: V(0, 18, 26), l: V(0, 0, 0), fov: 40 };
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
    recMat.uniforms.uKey.value.set(sec.color); recMat.uniforms.uWave.value.set(key ? key.g.position.x : 0, key ? key.g.position.z : 4, 0);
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
    let spinRate = 0.16;
    if (S.mode === 'title') { spinRate = 0; const a = t * 0.05; camS.p.set(Math.sin(a) * 22, 16 + Math.sin(t * 0.2) * 0.6, Math.cos(a) * 22); camS.l.set(0, 0.5, 0); camS.fov = 40; }
    else if (S.mode === 'intro') {
      const u = t - S.t0, Hh = HERO(), k = eio(u / 3.6); if (S.a0 == null) S.a0 = Math.atan2(camS.p.x, camS.p.z);
      const aa = lerp(S.a0, 0, k), r = lerp(22, Hh.p.z, k);
      camS.p.set(Math.sin(aa) * r, lerp(16, Hh.p.y, eio(u / 3.2)), Math.cos(aa) * r); camS.l.lerpVectors(V(0, 0.5, 0), Hh.l, k); camS.fov = lerp(40, Hh.fov, k);
      armPivot.rotation.y = lerp(ARM_REST, ARM_PLAY, eio((u - 0.2) / 1.0)); armPivot.rotation.x = -0.08 + 0.08 * sm((u - 1.2) / 0.3);
      spinRate = 0.16 * sm((u - 1.3) / 1.0);
      if (u > 1.3 && !S.dropped) { S.dropped = true; burst(V(4.6, 1.0, 2.4), 20); }
      if (u > (reduce ? 0.05 : 4.0)) { S.mode = 'menu'; Object.assign(camS, HERO()); opts.onMenu?.(); }
    } else { armPivot.rotation.y = ARM_PLAY + Math.sin(t * 0.7) * 0.004; armPivot.rotation.x = 0; }
    const su = t - S.scratch; let scr = 0; if (su >= 0 && su < 1.3) scr = Math.sin(Math.min(su / 0.9, 1) * Math.PI) * 6 - (su > 0.9 ? Math.sin((su - 0.9) / 0.4 * Math.PI) * 3 : 0);
    S.spin += (spinRate + scr) * dt; record.rotation.y = -S.spin;
    recMat.uniforms.uBeat.value = pulse; skyMat.uniforms.uT.value = t;
    { const w = recMat.uniforms.uWave.value; if (w.z < 12) w.z += dt * 10; }
    { const b = Math.floor(A.beat * 2); for (let i = 0; i < 72; i++) { const on = ((i + b * 3) % 12) < 3; _c.set(on ? CANDY[(i >> 2) % 6] : '#ffffff'); if (!on) _c.lerp(_w, 0.4); leds.setColorAt(i, _c); } leds.instanceColor.needsUpdate = true;
      const b2 = Math.floor(A.beat); for (let i = 0; i < 48; i++) { _c.set((i + b2) % 2 ? '#ffffff' : CANDY[(b2 + (i >> 3)) % 6]); daisLeds.setColorAt(i, _c); } daisLeds.instanceColor.needsUpdate = true; }
    cones.forEach((g, i) => { const s = 1 + kick * (i % 2 ? 0.12 : 0.08); g.scale.set(s, s, 1 + kick * 0.6); });
    beams.forEach(({ g, m, i }) => { g.rotation.z = Math.sin(t * 0.5 + i * 1.6) * 0.5 + (i - 1.5) * 0.18; g.rotation.x = -0.25 + Math.sin(t * 0.35 + i) * 0.15; m.material.uniforms.uK.value = (S.mode === 'title' ? 0.25 : 0.45) + kick * 0.6; });
    clouds.rotation.y = t * 0.004; clouds.position.y = Math.sin(t * 0.15) * 0.3;
    logo.visible = S.mode !== 'sec' || !!S.trans; logo.position.y = 3.6 + Math.sin(t * 1.1) * 0.08 + pulse * 0.05; logo.rotation.set(Math.sin(t * 0.7) * 0.05, Math.sin(t * 0.45) * 0.12, Math.sin(t * 0.9) * 0.03);
    if (logo.userData.ring) { for (const r of logo.userData.ring) r.rotation.z = Math.sin(t * 0.6) * 0.08 - 0.08; logo.userData.met.rotation.z = Math.sin(A.beat * Math.PI) * 0.18; logo.userData.met.visible = S.mode !== 'sec'; { const B = logo.userData.bun, hop = Math.pow(Math.abs(Math.sin(A.beat * Math.PI)), 3); B.position.y = B.userData.y0 + hop * 0.07; B.userData.body.scale.set(1 + (1 - hop) * 0.04, 1 - (1 - hop) * 0.05, 1 + (1 - hop) * 0.04);
      B.userData.head.rotation.z = Math.sin(t * 1.3) * 0.08; B.userData.ears.forEach((e, i) => { e.rotation.z = (i ? -1 : 1) * (0.25 + hop * 0.18) + Math.sin(t * 2.1 + i) * 0.05; e.rotation.x = -0.15 - hop * 0.2; });
      const bl = (t % 3.7) < 0.12; B.userData.eyes.forEach(e => { e.scale.y = bl ? 0.12 : 1; }); } }
    { const fk = S.mode === 'sec' ? 0 : 1; floaters.forEach((o) => { const u = o.userData; u.k += (fk - u.k) * 0.08; o.visible = u.k > 0.02; o.scale.setScalar(Math.max(0.001, u.k) * (1 + pulse * 0.06));
      o.position.set(Math.cos(u.a + t * 0.05) * u.d, u.y + Math.sin(t * 0.8 + u.ph) * 0.25, Math.sin(u.a + t * 0.05) * u.d - 0.5); o.rotation.set(Math.sin(t * 0.6 + u.ph) * 0.3, Math.sin(t * 0.5 + u.ph) * 0.8, Math.sin(t * 0.4 + u.ph) * 0.3); }); }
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
    if (!skipDraw) { R.autoClear = true; R.render(scene, cam); R.autoClear = false; R.clearDepth(); R.render(hud, hcam); }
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
