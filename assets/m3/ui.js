// The game's own sculpted UI, for the website: the pieces the user built in Blender for MiXVERSE's character and music
// selects (assets/m3/ui: csel_kit.glb - pills, stitched card, cloud, bunny, stars, hearts, crown, coin, bubble, bow,
// wings, orbit ring, arrows...; msel_kit.glb - jacket frame, difficulty card, keycap, play button, vinyl, notes, padlock,
// metronome, clock, EQ bar) and its glossy 3D letters (csel_glyphs.glb + csel_metrics.json). The light is baked into
// every vertex in Blender (shade, gloss, rim shadow), so pieces are tinted, never lit: the same shader as the game.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export const PLUM = '#5a1f4f';
const VS = `attribute vec4 shd; varying vec4 vS; varying float vY; void main(){ vS = shd; vY = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const FS = `uniform vec3 uTint; uniform float uFace, uGl, uOp; varying vec4 vS; varying float vY;
void main(){ vec3 c = uTint * vS.x; c = mix(c, uTint * 0.42, vS.z * 0.7);
  float g = vS.y + uFace * vS.w * smoothstep(0.36, 0.58, vY) * 0.3; g += uGl * (0.25 + 0.75 * vS.y);
  c = mix(c, vec3(1.0), clamp(g, 0.0, 1.0)); gl_FragColor = vec4(c, uOp);
  #include <colorspace_fragment>
}`;
const MATS = new Map(), GLINT = { value: 0 };
export function kmat(hex, face = false) {
  const k = hex + (face ? '|g' : ''); let m = MATS.get(k); if (m) return m;
  m = new THREE.ShaderMaterial({ uniforms: { uTint: { value: new THREE.Color(hex) }, uFace: { value: face ? 1 : 0 }, uGl: GLINT, uOp: { value: 1 } }, vertexShader: VS, fragmentShader: FS });
  MATS.set(k, m); return m;
}
const prep = (geo) => { if (!geo.getAttribute('shd')) { geo.setAttribute('shd', geo.getAttribute('color')); geo.deleteAttribute('color'); } return geo; };

let KIT = null, G = null, MET = null;
export function loadUI(base = 'assets/m3/ui/') {
  const L = () => new GLTFLoader();
  return Promise.all([L().loadAsync(base + 'csel_kit.glb'), L().loadAsync(base + 'msel_kit.glb'), L().loadAsync(base + 'csel_glyphs.glb'), fetch(base + 'csel_metrics.json').then(r => r.json())]).then(([a, b, g, m]) => {
    KIT = {};
    for (const k of [a, b]) k.scene.traverse((ob) => { if (!ob.isMesh) return; const mm = /^(.+)__(.+)$/.exec(ob.name); if (!mm) return;
      (KIT[mm[1]] ||= []).push({ geo: prep(ob.geometry), z: ob.position.z, layer: mm[2], role: ob.userData.role || 'fixed', col: ob.userData.col || ('#' + ob.material.color.getHexString()) }); });
    const ord = (p) => (p.layer === 'rim_o' ? 0 : p.layer === 'rim_w' ? 1 : p.layer === 'body' ? 2 : 3);
    for (const n in KIT) KIT[n].sort((x, y) => ord(x) - ord(y));
    G = { hi: new Map(), lo: new Map(), r1: new Map(), r2: new Map() };
    g.scene.traverse((ob) => { if (!ob.isMesh) return; const mm = /^(Ghi|Glo|R1|R2)_([0-9A-F]{4})$/.exec(ob.name); if (!mm) return;
      G[{ Ghi: 'hi', Glo: 'lo', R1: 'r1', R2: 'r2' }[mm[1]]].set(String.fromCharCode(parseInt(mm[2], 16)), prep(ob.geometry)); });
    MET = m;
  });
}
export const glint = (v) => { GLINT.value = v; };

// a kit piece, tinted by role or layer ({ a, b, c, d, body, pill, ... })
export function piece(name, tint = null) {
  const g = new THREE.Group();
  for (const p of KIT?.[name] || []) { const c = (tint && (tint[p.layer] ?? (p.role !== 'fixed' ? tint[p.role] : null))) || p.col;
    const m = new THREE.Mesh(p.geo, kmat(c)); m.position.z = p.z; m.frustumCulled = false; g.add(m); }
  return g;
}
// a pill w x h (Blender's 9-slice: the round caps keep their shape, the middle stretches)
export function pill(w, h, body = '#ffffff', outline = PLUM) {
  const g = new THREE.Group(), k = h / 0.22, kz = Math.min(k, 2.2), cap = 0.18 * k, mid = Math.max(0.001, w - 2 * cap);
  for (const [part, ox, sx] of [['PILL_L', -w / 2 + cap, k], ['PILL_M', 0, mid], ['PILL_R', w / 2 - cap, k]]) for (const p of KIT?.[part] || []) {
    const m = new THREE.Mesh(p.geo, kmat(p.layer === 'body' ? body : outline)); m.position.set(ox, 0, p.z * kz); m.scale.set(sx, k, kz); m.frustumCulled = false; g.add(m); }
  return g;
}
// glossy 3D words, letter by letter (hi: the big capitals; lo: every letter). cols cycle per letter. Unknown letters: a heart.
const adv = (ch) => MET?.adv[ch] ?? MET?.adv[ch.toUpperCase()] ?? 0.3, kern = (a, b) => (b ? MET?.kern[a + b] || 0 : 0);
export function textWidth(str, s) { if (!str) return 0; let w = 0; for (let i = 0; i < str.length - 1; i++) w += (str[i] === ' ' ? 0.24 : adv(str[i])) + kern(str[i], str[i + 1]); return (w + adv(str[str.length - 1]) * 0.9) * s; }
export function text(str, s, cols = ['#ffffff'], o = {}) {
  const lod = o.lod || 'lo', rims = o.rims ?? true, rimCols = o.rimCols || ['#ffffff', PLUM], g = new THREE.Group(), letters = [];
  let pen = 0, n = 0;
  if (lod === 'hi') str = str.toUpperCase();
  for (let i = 0; i < str.length; i++) {
    const ch = str[i]; if (ch === ' ') { pen += 0.24 * s; continue; }
    const geo = G[lod].get(ch) || G.lo.get(ch), col = cols[n % cols.length]; n++;
    const L = new THREE.Group(), inner = new THREE.Group(); L.add(inner); g.add(L);
    if (geo) { const a = adv(ch); L.position.set(pen + a * s / 2, 0, 0); L.scale.setScalar(s); inner.position.x = -a / 2;
      const add = (gm, c, x, y, z, face) => { const m = new THREE.Mesh(gm, kmat(c, face)); m.position.set(x, y, z); m.frustumCulled = false; inner.add(m); };
      add(geo, col, 0, 0, 0, true);
      if (rims && G.r1.get(ch)) { add(G.r1.get(ch), rimCols[0], 0, 0, -0.06); if (rims !== 'r1' && G.r2.get(ch)) { add(G.r2.get(ch), rimCols[1], 0, 0, -0.09); if (o.shadow) add(G.r2.get(ch), o.shadow, 0.03, -0.06, -0.12); } }
      letters.push({ g: L, x: pen + a * s / 2 }); pen += a * s + kern(ch, str[i + 1]) * s;
    } else { const h = piece('HEART_S', { a: col === '#ffffff' ? '#ff5fa8' : col }); h.scale.setScalar(s * 2.1); h.position.set(pen + 0.3 * s, 0.3 * s, 0); L.add(h); letters.push({ g: L, x: pen + 0.3 * s }); pen += 0.62 * s; }
  }
  const w = Math.max(pen, 0.01); g.children.forEach(c => { c.position.x -= w / 2; });   // (centred on its own middle)
  g.position.y = -0.31 * s;   // (cap height centred on the group's origin)
  const outer = new THREE.Group(); outer.add(g); outer.userData = { w, letters };
  return outer;
}
// a picture in a frame piece (the jacket frame, stretched to the picture's shape)
export function framed(tex, w, h, col = '#ff4fa0') {
  const g = new THREE.Group(), f = piece('JACKET_FRAME', { a: col }); f.scale.set(w / 1.08, h / 1.08, 1); g.add(f);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.84, h * 0.84), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false })); m.position.z = 0.09; g.add(m); g.userData.pic = m;
  return g;
}
export const ready = () => !!KIT;
