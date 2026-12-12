// Copied unchanged from the game (js/menu3d) for the website, except where marked "(website".
// Solid 3D lettering for the meadow menus: every letter is cut from a font's own outlines and extruded with a small
// bevel, lit flat (the face its colour, the extruded side a darker tone of it). One geometry per character per face is
// shared by every word on screen. The faces are listed once in FACES: swapping the menu's font is one line there.
// Letters are separate pieces, so a line of text can build in letter by letter and move letter by letter (only
// moving, turning and scaling whole letters: nothing is warped).
import * as THREE from 'three';
import { TTFLoader } from 'three/addons/loaders/TTFLoader.js';
import { Font } from 'three/addons/loaders/FontLoader.js';

// the faces (paths from the game folder). display: every menu word, label and number; jp: the small Japanese names
export const FACES = {
  display: 'fonts/TitanOne-Regular.ttf',
  jp: 'fonts/MPLUSRounded1c-Black-sub.ttf',
  alt: 'fonts/LilitaOne-Regular.ttf',
  mv: 'fonts/MVJP-Black.ttf',   // (website: the song title 待ってください)   // (the menu words' cut-out letters mix the three faces, ransom-note style)
};
const LOADED = {}, GEO = {};
let BASE = '';
export function loadFaces(base = '') {
  BASE = base;
  return Promise.all(Object.entries(FACES).map(async ([k, url]) => {
    if (LOADED[k]) return;
    const buf = await (await fetch(base + url)).arrayBuffer();
    LOADED[k] = new Font(new TTFLoader().parse(buf)); GEO[k] = new Map();
  }));
}
export const face = (k = 'display') => LOADED[k];

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const eob = (t, s = 1.7) => { t = clamp(t, 0, 1) - 1; return t * t * ((s + 1) * t + s) + 1; };
const eio = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
export const INK = new THREE.Color('#3a1450'), WHITE = new THREE.Color('#ffffff');
export const CANDY = ['#ff4fa0', '#33b6ff', '#ffc21f', '#a46bff', '#2fd29a', '#ff8a3d'];

// (the lens pass keeps a hard edge on anything marked crisp: the scene's alpha is set to 2 where it draws)
export function crisp(m) { m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\n\tgl_FragColor.a = 2.0;'); }; m.customProgramCacheKey = () => 'mx-crisp'; return m; }

const EXT = { depth: 0.2, curveSegments: 18, bevelEnabled: true, bevelThickness: 0.035, bevelSize: 0.022, bevelOffset: 0, bevelSegments: 4 };
// (the menu words' bold cut: a shallower letter, and the same outline grown 0.092 em all round as a deep solid block behind
// it - the thick ink rim and chunky side - and again as the coloured drop)
const EXTB = { depth: 0.12, curveSegments: 14, bevelEnabled: true, bevelThickness: 0.022, bevelSize: 0.014, bevelOffset: 0, bevelSegments: 3 };
const EXTG = { depth: 0.3, curveSegments: 14, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0, bevelOffset: 0.092, bevelSegments: 1 };
// one letter at 1 em: { geo (centred on its own advance, baseline lifted to the middle), ha (advance) }; v: '' the normal
// letter, 'bold' the menu words' letter, 'grow' its rim block (front just behind the bold letter's face)
export function glyph(ch, k = 'display', v = '') {
  const F = LOADED[k], C = GEO[k]; if (!F) return { geo: null, ha: 0.6 };
  const key = v + '|' + ch; if (C.has(key)) return C.get(key);
  const g = F.data.glyphs[ch] || F.data.glyphs['?'], ha = (g?.ha || 500) / F.data.resolution;
  let geo = null;
  if (ch.trim()) {
    const shapes = F.generateShapes(ch, 1);
    if (shapes.length) {
      const E = v === 'bold' ? EXTB : v === 'grow' ? EXTG : EXT;
      geo = new THREE.ExtrudeGeometry(shapes, E);
      geo.translate(-ha / 2, -0.36, v === 'grow' ? 0.05 - E.depth - E.bevelThickness : -E.depth / 2); geo.computeBoundingBox();
    }
  }
  const r = { geo, ha }; C.set(key, r); return r;
}
export function measure(text, k = 'display') { let a = 0; for (const ch of text) a += glyph(ch, k).ha; return a; }

// the colours of one letter: face/side when lit up (s) and when quiet (i)
export function tones(hex, quiet = 0.5) { const c = new THREE.Color(hex); return { fs: c.clone(), ss: c.clone().multiplyScalar(0.5).lerp(INK, 0.3), fi: c.clone().lerp(WHITE, quiet), si: c.clone().multiplyScalar(0.6).lerp(INK, 0.38) }; }
export function toneFlat(face, side) { const f = new THREE.Color(face), s = new THREE.Color(side); return { fs: f, ss: s, fi: f, si: s }; }

// a line of solid text. o: { size (world units per em), face, color(i) -> tones, align 'left'|'center'|'right', crisp }
export function makeText(str, o = {}) {
  const T = { group: new THREE.Group(), inner: new THREE.Group(), letters: [], str: null, width: 0, o, sel: 0, kIn: 1 };
  T.group.add(T.inner); T.inner.scale.setScalar(o.size || 1);
  T.setText = (s) => {
    s = String(s ?? ''); if (s === T.str) return T; T.str = s;
    for (const L of T.letters) { L.mesh.material.forEach(m => m.dispose()); if (L.R) { L.R.out.material.dispose(); L.R.drop.material.dispose(); } T.inner.remove(L.piv); }
    T.letters.length = 0;
    const k = o.face || 'display', P = o.ransom ? ransomPlan(s, o.seed || 0) : null;
    const adv = P ? P.reduce((a, p) => a + p.adv, 0) : measure(s, k); T.adv = adv; T.width = adv * (o.size || 1);
    let x = o.align === 'left' ? 0 : o.align === 'right' ? -adv : -adv / 2;
    [...s].forEach((ch, i) => {
      const p = P?.[i], { geo, ha } = glyph(ch, p ? p.k : k, p ? 'bold' : ''), a = p ? p.adv : ha, cx = x + a / 2; x += a;
      if (!geo) return;
      const C = o.color ? o.color(T.letters.length, ch) : toneFlat('#ffffff', '#3a1450');
      const mk = (c) => { const m = new THREE.MeshBasicMaterial({ color: c.clone(), transparent: !!o.fade, depthWrite: true }); return o.crisp === false ? m : crisp(m); };
      const mesh = new THREE.Mesh(geo, [mk(C.fi), mk(C.si)]); mesh.renderOrder = o.order ?? 9;
      const piv = new THREE.Group(); piv.position.set(cx, 0, 0); piv.add(mesh); T.inner.add(piv);
      const Lt = { piv, mesh, C, cx, i: T.letters.length, r: Math.abs(Math.sin(i * 12.9898 + (o.seed || 0) * 78.233) * 43758.5453) % 1 };
      if (p) {
        // (the cut-out letter: its own size, tilt and lift, the ink rim block behind it and the coloured drop behind that)
        const gg = glyph(ch, p.k, 'grow').geo, D = o.drop ? o.drop(Lt.i) : [INK, INK];
        const out = new THREE.Mesh(gg, mk(INK)), drop = new THREE.Mesh(gg, mk(D[0])); out.renderOrder = drop.renderOrder = mesh.renderOrder;
        drop.position.set(0.065, -0.095, -0.07); piv.add(out, drop);
        Lt.B = p; Lt.R = { out, drop, dq: new THREE.Color(D[0]), ds: new THREE.Color(D[1]) };
      }
      T.letters.push(Lt);
    });
    return T;
  };
  T.setText(str);
  return T;
}

// (the menu words' cut-out letters: a bigger first letter set a touch low, the rest each their own size, tilt and lift,
// some in a second or third face, packed a little tighter so the rims overlap like letters cut out and stuck down)
function ransomPlan(s, seed) {
  const SC = [0.82, 1.1, 0.9, 1.2, 0.86, 1.04];
  return [...s].map((ch, i) => {
    const h = (n) => Math.abs(Math.sin((i + 1) * 12.9898 + seed * 78.233 + n * 37.719) * 43758.5453) % 1, j = i + seed;
    const k = i === 0 ? 'display' : j % 4 === 2 ? 'alt' : j % 5 === 3 ? 'jp' : 'display';
    const sc = i === 0 ? 1.38 : SC[(i + seed * 2) % 6] * (0.95 + 0.1 * h(1));
    return { k, sc, oy: i === 0 ? -0.06 : (h(2) - 0.5) * 0.12, rz: i === 0 ? -0.14 : (h(3) - 0.5) * 0.42, z: i * 0.012, adv: glyph(ch, k, 'bold').ha * sc * (ch.trim() ? 0.92 : 1) };
  });
}

// letter motion: kIn 0..1 how far built in, kind = how it builds in, hl = how it moves when lit (h 0..1), beat
export function animLetters(T, t, kIn, kind, hl, h, beat, opacity = 1) {
  const N = T.letters.length;
  for (const Lt of T.letters) {
    const i = Lt.i, p = clamp(kIn * (1 + N * 0.09) - i * 0.09, 0, 1), pe = eob(p), pi = eio(p);
    let ox = 0, oy = 0, oz = 0, rx = 0, ry = 0, rz = 0, s = 1, sx = 1, sy = 1;
    if (kind === 0) { oy = (1 - pi) * 1.4; rz = (1 - pi) * (Lt.r - 0.5) * 0.9; s = 0.6 + 0.4 * pe; }        // drop in
    else if (kind === 1) { rx = (1 - pe) * Math.PI / 2; }                                                   // flip up
    else if (kind === 2) { ry = (1 - pi) * -1.3; oz = (1 - pi) * 1.0; }                                      // swing round
    else if (kind === 3) { s = pe; rz = (1 - pi) * 0.5; }                                                    // pop
    else { ox = (1 - pi) * 3.0; rz = (1 - pi) * -0.35; oy = Math.sin(pi * Math.PI) * 0.25; }                 // slide in
    const ph = t * 5 - i * 0.55;
    if (hl === 0) oy += h * Math.pow(Math.max(Math.sin(ph), 0), 3) * 0.22;                                  // a hop runs through it
    else if (hl === 1) rz += h * Math.sin(t * 4 + i * 1.7) * 0.12;                                          // rock
    else if (hl === 2) s *= 1 + h * 0.12 * Math.pow(Math.max(Math.sin(beat * Math.PI), 0), 4);               // beat pulse
    else if (hl === 3) { const q = h * Math.sin(ph) * 0.09; sx = 1 - q; sy = 1 + q; oy += Math.max(q, 0) * 0.2; }  // squash
    else if (hl === 4) { rz += h * 0.08 * Math.sin(t * 2); ox += h * Math.sin(ph * 0.6) * 0.04; }            // lean
    const B = Lt.B; if (B) { oy += B.oy; rz += B.rz; oz += B.z; s *= B.sc; }
    Lt.piv.position.set(Lt.cx + ox, oy, oz); Lt.piv.rotation.set(rx, ry, rz); Lt.piv.scale.set(s * sx, s * sy, s);
    Lt.piv.visible = p > 0.001 && opacity > 0.01;
    Lt.mesh.material[0].color.copy(Lt.C.fi).lerp(Lt.C.fs, h); Lt.mesh.material[1].color.copy(Lt.C.si).lerp(Lt.C.ss, h);
    if (Lt.R) {
      // (lit, it turns inside out: candy letters on a white rim, the drop goes ink and twitches apart on the beat)
      Lt.R.out.material.color.copy(Lt.C.si).lerp(Lt.C.ss, h); Lt.R.drop.material.color.copy(Lt.R.dq).lerp(Lt.R.ds, h);
      const jit = h * Math.pow(Math.max(Math.sin(beat * Math.PI), 0), 6) * 0.06 * (i % 2 ? 1 : -1);
      Lt.R.drop.position.set(0.065 + jit, -0.095 - Math.abs(jit) * 0.5, -0.07);
    }
    if (Lt.mesh.material[0].transparent) { Lt.mesh.material[0].opacity = Lt.mesh.material[1].opacity = opacity; }
  }
}

// a solid slab (a rounded, slightly slanted card) for chips and panels: w x h units, r corner radius, sk slant
export function slabGeo(w, h, r = 0.1, sk = 0, depth = 0.08, bevel = 0.012) {
  const s = new THREE.Shape(), x0 = -w / 2, y0 = -h / 2, x1 = w / 2, y1 = h / 2; r = Math.min(r, w / 2, h / 2);
  const P = (x, y) => [x + sk * (y / h), y];
  s.moveTo(...P(x0 + r, y0)); s.lineTo(...P(x1 - r, y0)); s.quadraticCurveTo(...P(x1, y0), ...P(x1, y0 + r)); s.lineTo(...P(x1, y1 - r)); s.quadraticCurveTo(...P(x1, y1), ...P(x1 - r, y1));
  s.lineTo(...P(x0 + r, y1)); s.quadraticCurveTo(...P(x0, y1), ...P(x0, y1 - r)); s.lineTo(...P(x0, y0 + r)); s.quadraticCurveTo(...P(x0, y0), ...P(x0 + r, y0));
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel * 0.8, bevelSegments: 3, curveSegments: 10 });
  g.translate(0, 0, -depth / 2); return g;
}
export function slab(w, h, faceHex, sideHex, o = {}) {
  const m = new THREE.Mesh(slabGeo(w, h, o.r ?? Math.min(w, h) * 0.3, o.sk || 0, o.depth ?? 0.08, o.bevel ?? 0.012), [crisp(new THREE.MeshBasicMaterial({ color: faceHex })), crisp(new THREE.MeshBasicMaterial({ color: sideHex }))]);
  m.renderOrder = o.order ?? 8; return m;
}
