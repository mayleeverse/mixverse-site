// Copied unchanged from the game (js/menu3d) for the website, except where marked "(website".
// The main menu's words, standing in the meadow as solid letters: each letter is cut from the game's own display face
// (Titan One, read from its outlines) and extruded with a small bevel, like an extruded title in an edit. They are lit
// flat: the face takes its colour as it is and the extruded side is a darker tone of the same colour, so they read as
// a stylised graphic in 3D, not as plastic. Every word turns into depth at its own angle, staggered and tilted.
// Every letter is its own piece, so the words build in letter by letter, each word its own way (dropping in, flipping
// up, swinging round, popping, sliding), and the chosen word lights up in candy colours, swings round toward the lens
// and moves its own way (a hop running through it, a rock, a beat pulse, a squash, a lean); the rest go pastel and
// quiet. A solid pink ribbon slides behind the chosen word. Nothing is warped: letters only move, turn and scale whole.
// Step 6 (detail): each word has its 3D icon on its left (js/menu3d/icons.js: bobbing, tilting, turning a little, popping
// bigger on the chosen word with a starburst ring behind it and a burst of little stars), a swooshy gradient ribbon trail
// sweeping in behind it with sparkle dust along it, a twinkling sticker at its end, and its Japanese name on a pink tag.
import * as THREE from 'three';
import { loadFaces, makeText, animLetters, measure as measureEm, tones, toneFlat, crisp, slab as slabMesh, CANDY, INK, WHITE } from './text3d.js';
import { loadIcons } from './icons.js';
export const measureJp = (t) => measureEm(t, 'jp');

const D = Math.PI / 180;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const SIZE = 0.3;   // letter em size in metres before a word's own scale

export function createWords(opts = {}) {
  const group = new THREE.Group();
  const list = [];
  let ICONS = null;
  const ready = Promise.all([loadFaces(opts.base || ''), loadIcons(opts.base || '').then((I) => { ICONS = I; })]);
  // (the swoosh: a curved strip from a thin tail far out on the left, sweeping up behind the word to a round end past its
  // right end; its own colour runs along it (pastel when quiet, candy pink to gold when chosen), on a white rim)
  const SW_VS = /* glsl */`attribute float aT; varying float vT; void main(){ vT = aT; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
  const SW_FS = /* glsl */`uniform vec3 uA0, uB0, uA1, uB1; uniform float uSel, uRim; varying float vT;
    void main(){ vec3 c = mix(mix(uA0, uB0, vT), mix(uA1, uB1, vT), uSel); c = mix(c, vec3(1.0), uRim); gl_FragColor = vec4(c, 2.0); }`;
  const lc = (h) => new THREE.Color(h);
  function swooshGeo(W, wid, rim) {
    const P0 = new THREE.Vector2(-W / 2 - 2.4, -0.62), P1 = new THREE.Vector2(-W / 2 - 0.5, -0.5), P2 = new THREE.Vector2(0.1, -0.12), P3 = new THREE.Vector2(W / 2 + 0.42, 0.16);
    const curve = new THREE.CubicBezierCurve(P0, P1, P2, P3), N = 44, pos = [], tt = [], idx = [];
    for (let i = 0; i <= N; i++) { const t = i / N, p = curve.getPoint(t), d = curve.getTangent(t), n = new THREE.Vector2(-d.y, d.x);
      const w = (0.03 + wid * Math.pow(Math.min(1, t / 0.78), 1.3)) * Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, (t - 0.9) / 0.1), 2))) + rim;
      pos.push(p.x - P3.x + n.x * w / 2, p.y - P3.y + n.y * w / 2, 0, p.x - P3.x - n.x * w / 2, p.y - P3.y - n.y * w / 2, 0); tt.push(t, t); }
    for (let i = 0; i < N; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aT', new THREE.Float32BufferAttribute(tt, 1)); g.setIndex(idx);
    g.userData.pts = (k) => { const out = []; for (let i = 0; i < k; i++) { const t = 0.15 + 0.8 * ((i * 0.618) % 1), p = curve.getPoint(t); out.push([p.x - P3.x, p.y - P3.y, t]); } return out; };
    return g;
  }
  // (a little four-point star, the sparkle dust and the burst)
  const starGeo = (() => { const s = new THREE.Shape(); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.28 : 1; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } s.closePath();
    return new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: false }); })();
  const dustMats = ['#ffffff', '#fff3a6', '#ffd1ea'].map(c => [crisp(new THREE.MeshBasicMaterial({ color: c })), crisp(new THREE.MeshBasicMaterial({ color: '#c9a6ff' }))]);
  // (the chosen word's starburst ring: a white ring with eight rays round its icon, turning slowly)
  const burstRing = (() => { const g = new THREE.Group(), m = [crisp(new THREE.MeshBasicMaterial({ color: '#fff7c2' })), crisp(new THREE.MeshBasicMaterial({ color: '#ffb3d6' }))];
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.02, 48), m[0]); g.add(ring);
    for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, ray = new THREE.Mesh(starGeo, m[i % 2]); ray.position.set(Math.cos(a) * 1.18, Math.sin(a) * 1.18, -0.02); ray.scale.set(0.13, 0.24, 0.2); ray.rotation.z = a - Math.PI / 2; g.add(ray); }
    g.traverse(o => { o.renderOrder = 8; }); return g; })();
  const ICON = { 'MUSIC': 'music', 'CHARACTERS': 'chars', 'SETTINGS': 'settings', 'WORLD': 'world', 'PROFILE': 'profile', 'TRAILER': 'star', 'DOWNLOAD': 'heart' };   // (website: TRAILER and DOWNLOAD use the star and heart)
  const STICK = ['star', 'heart', 'sparkle', 'star', 'sparkle', 'heart'];

  // (the ribbon behind the chosen word: a slanted solid slab, pink face on a white rim, darker side)
  const slab = (w, h, sk) => { const s = new THREE.Shape(); s.moveTo(-w / 2 + sk, h / 2); s.lineTo(w / 2 + sk * 0.4, h / 2 - 0.02); s.lineTo(w / 2 - sk, -h / 2); s.lineTo(-w / 2 - sk * 0.4, -h / 2 + 0.03); s.closePath();
    return new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.008, bevelSegments: 2, curveSegments: 4 }); };
  const ribbon = new THREE.Group();
  const rbRim = new THREE.Mesh(slab(1.05, 1.16, 0.06), [crisp(new THREE.MeshBasicMaterial({ color: 0xffffff })), crisp(new THREE.MeshBasicMaterial({ color: 0xd9c6e6 }))]); rbRim.position.z = -0.03;
  const rbFace = new THREE.Mesh(slab(1, 1, 0.06), [crisp(new THREE.MeshBasicMaterial({ color: 0xff4fa0 })), crisp(new THREE.MeshBasicMaterial({ color: 0xb81e66 }))]);
  ribbon.add(rbRim, rbFace); group.add(ribbon);
  const RB = { p: new THREE.Vector3(), w: 1, on: 0 };

  function measure(text, s = 1) { return measureEm(text) * SIZE * s; }

  function clear() {
    for (const w of list) { for (const T of [w.T, w.J]) if (T) T.setText(''); group.remove(w.g); w.swGeo?.dispose(); w.rimGeo?.dispose(); w.swMat?.dispose(); w.rimMat?.dispose(); w.tag?.geometry.dispose(); w.tagRim?.geometry.dispose(); }
    list.length = 0;
  }
  function build(items, layout) {
    clear();
    items.forEach((it, wi) => {
      const text = typeof it === 'string' ? it : it.en, L = layout[wi] || layout[layout.length - 1];
      const g = new THREE.Group(); group.add(g);
      // (cut-out letters: white with a thick ink rim and a pastel drop when quiet; lit, candy letters on a white rim over an ink drop)
      const cand = (i) => new THREE.Color(CANDY[(i + wi * 2) % CANDY.length]);
      const T = makeText(text, { size: (L.s ?? 1) * SIZE, seed: wi, ransom: true,
        color: (i) => ({ fi: new THREE.Color('#fffafd'), fs: cand(i), si: INK.clone(), ss: WHITE.clone() }),
        drop: (i) => [cand(i + 1).lerp(WHITE, 0.3), INK.clone().multiplyScalar(0.7)] }); g.add(T.group);
      // (the small Japanese name tucked after the word, solid too)
      let J = null;
      // (sized with the word, half its letters, so the pair keeps its proportions at any fitted size)
      const em = (L.s ?? 1) * SIZE;
      let tag = null, tagRim = null;
      if (it.jp) { J = makeText(it.jp, { face: 'jp', size: 0.4 * em, align: 'left', color: () => toneFlat('#ffffff', '#3a1450') }); J.group.position.set(T.width / 2 - 0.1 * em, -0.52 * em, 0.14 * em); J.group.rotation.z = 0.05; g.add(J.group);
        // (its pink tag: a little candy slab on a white rim, tilted with it)
        const tw = J.width + 0.26 * em, th = 0.5 * em; tag = slabMesh(tw, th, '#ff4fa0', '#b81e66', { depth: 0.1 * em, bevel: 0.025 * em, r: 0.2 * em, sk: 0.06 * em }); tagRim = slabMesh(tw + 0.1 * em, th + 0.1 * em, '#ffffff', INK, { depth: 0.08 * em, bevel: 0.02 * em, r: 0.24 * em, sk: 0.06 * em });
        for (const [m, z] of [[tag, 0.02], [tagRim, -0.06]]) { m.position.set(J.group.position.x + J.width / 2, J.group.position.y + 0.02 * em, J.group.position.z + z * em - 0.12 * em); m.rotation.z = 0.05; g.add(m); } }
      // (the swoosh behind it, on a white rim, with sparkle dust along it)
      const Wem = T.width / em, sw = new THREE.Group(); sw.position.set(T.width / 2 + 0.42 * em, 0.16 * em, -0.78 * em); sw.scale.setScalar(em); g.add(sw);
      const swGeo = swooshGeo(Wem, 0.62, 0), rimGeo = swooshGeo(Wem, 0.62, 0.14), cols = [['#ffe1f0', '#e9dcff'], ['#ff4fa0', '#ffc21f']];
      const swMat = new THREE.ShaderMaterial({ uniforms: { uA0: { value: lc(cols[0][0]) }, uB0: { value: lc(cols[0][1]) }, uA1: { value: lc(wi % 2 ? '#a46bff' : '#ff4fa0') }, uB1: { value: lc(wi % 2 ? '#ff7ec2' : '#ffc21f') }, uSel: { value: 0 }, uRim: { value: 0 } }, vertexShader: SW_VS, fragmentShader: SW_FS, side: THREE.DoubleSide });
      const rimMat = swMat.clone(); rimMat.uniforms = { ...swMat.uniforms, uRim: { value: 1 } };
      const swM = new THREE.Mesh(swGeo, swMat), rimM = new THREE.Mesh(rimGeo, rimMat); rimM.position.z = -0.03; swM.renderOrder = rimM.renderOrder = 8; sw.add(rimM, swM);
      const dust = swGeo.userData.pts(7).map(([x, y, t], k) => { const m = new THREE.Mesh(starGeo, dustMats[k % 3]); m.position.set(x + (k % 2 ? 0.12 : -0.1), y + (k % 3 - 1) * 0.36, 0.06); m.userData = { s: 0.07 + 0.08 * ((k * 0.37) % 1), ph: k * 1.7, t }; m.renderOrder = 9; sw.add(m); return m; });
      // (its icon on the left and a sticker at its top right end)
      let icon = null, stick = null;
      if (ICONS) { icon = new THREE.Group(); const ic = ICONS.get(ICON[text] || 'sparkle', 1.75 * em); icon.add(ic); icon.position.set(-T.width / 2 - 0.95 * em, 0.02 * em, 0.12 * em); g.add(icon); icon.userData.inner = ic;
        stick = ICONS.get(STICK[wi % 6], 0.62 * em); stick.position.set(T.width / 2 + 0.28 * em, 0.5 * em, 0.08 * em); g.add(stick); }
      g.position.fromArray(L.p); g.quaternion.copy(L.q);
      list.push({ g, T, J, L, adv: T.width, width: T.width, sel: 0, yaw: L.yaw ?? 0, yv: 0, inAt: L.delay ?? wi * 0.08, kIn: 0, em, icon, stick, sw, swGeo, rimGeo, swMat, rimMat, dust, tag, tagRim, pop: 1, pv: 0, burstT: -9 });
    });
  }

  const e = new THREE.Euler(), qy = new THREE.Quaternion();
  // per frame: k = how far the words are in (0 gone .. 1 in; going out plays it backwards), sel = chosen index
  function update(t, dt, k, sel, beat) {
    list.forEach((w, wi) => {
      const on = wi === sel ? 1 : 0; w.sel += (on - w.sel) * (1 - Math.exp(-dt * 11));
      const kIn = clamp((k * 1.35 - w.inAt) / 0.85, 0, 1); w.kIn = kIn;
      // the word's own turn into depth; the chosen one swings round toward the lens (a spring, a little overshoot) and sways
      const yt = on ? (w.L.yaw ?? 0) * 0.28 + 5 * D * Math.sin(t * 1.4 + wi) : (w.L.yaw ?? 0);
      w.yv += ((yt - w.yaw) * 90 - w.yv * 13) * dt; w.yaw += w.yv * dt;
      qy.setFromEuler(e.set(0, w.yaw, 0)); w.g.quaternion.copy(w.L.q).multiply(qy);
      w.g.position.fromArray(w.L.p); if (w.L.fwd) w.g.position.addScaledVector(w.L.fwd, 0.16 * w.sel);
      w.T.inner.scale.setScalar((w.L.s ?? 1) * SIZE * (1 + 0.16 * w.sel));
      animLetters(w.T, t, kIn, w.L.kind ?? wi % 5, w.L.hl ?? wi % 5, w.sel, beat);
      if (w.J) { const kj = clamp((kIn - 0.6) / 0.4, 0, 1); animLetters(w.J, t, kj, 3, -1, 0, beat); w.J.group.scale.setScalar(0.85 + 0.15 * w.sel); for (const m of [w.tag, w.tagRim]) if (m) { m.visible = kj > 0.02; m.scale.set(Math.max(0.01, kj), Math.max(0.01, kj), 1); } }
      // (the swoosh sweeps out to the left as the word builds in; it takes the word's candy colours when chosen)
      const ks = clamp((kIn - 0.1) / 0.6, 0, 1), kse = ks * ks * (3 - 2 * ks); w.sw.visible = ks > 0.01; w.sw.scale.set(w.em * Math.max(0.01, kse), w.em * (0.7 + 0.3 * kse), w.em);
      w.swMat.uniforms.uSel.value = w.sel; w.sw.position.y = (0.16 + 0.03 * Math.sin(t * 1.3 + wi)) * w.em;
      w.dust.forEach((m) => { const u = m.userData, k = 0.45 + 0.55 * Math.pow(0.5 + 0.5 * Math.sin(t * 3.1 + u.ph), 2); m.scale.setScalar(u.s * k * (1 + 0.4 * w.sel) * (ks > u.t * 0.9 ? 1 : 0.001)); m.rotation.z = t * 0.8 + u.ph; });
      // (the icon: pops in, bobs and tilts, turns a little; chosen, it grows with a spring, a quick turn and a burst)
      if (w.icon) {
        const ki = clamp((kIn - 0.05) / 0.5, 0, 1), x = ki - 1, eb = ki <= 0 ? 0 : x * x * (2.7 * x + 1.7) + 1;
        if (on && !w.wasOn) w.burstT = t; w.wasOn = !!on;
        w.pv += ((1 + 0.32 * on - w.pop) * 160 - w.pv * 14) * dt; w.pop += w.pv * dt;
        const bt = t - w.burstT, spin = bt >= 0 && bt < 0.55 ? Math.sin(bt / 0.55 * Math.PI) * 0.7 : 0;
        w.icon.scale.setScalar(Math.max(0.001, eb * w.pop));
        w.icon.rotation.set(0.12 * Math.sin(t * 1.1 + wi), 0.32 * Math.sin(t * 0.7 + wi * 1.9) + spin, 0.1 * Math.sin(t * 1.6 + wi * 0.7));
        w.icon.position.y = (0.02 + 0.07 * Math.sin(t * 2.0 + wi * 1.3) + 0.06 * on * Math.pow(Math.max(Math.sin(beat * Math.PI), 0), 4)) * w.em;
      }
      if (w.stick) { const kk = clamp((kIn - 0.7) / 0.3, 0, 1); w.stick.scale.setScalar(Math.max(0.001, kk * (0.8 + 0.25 * Math.sin(t * 2.6 + wi * 2.0) + 0.25 * w.sel))); w.stick.rotation.set(0, 0.4 * Math.sin(t * 0.9 + wi), 0.25 * Math.sin(t * 1.7 + wi)); }
    });
    // (the chosen word's starburst ring behind its icon, and the burst of little stars when it's newly chosen)
    const C = list[sel];
    if (C?.icon && C.kIn > 0.5) { if (burstRing.parent !== C.g) C.g.add(burstRing); burstRing.visible = true; burstRing.position.copy(C.icon.position).setZ(C.icon.position.z - 0.5 * C.em);
      const bt = t - C.burstT, bk = bt >= 0 && bt < 0.4 ? 1 + 0.5 * Math.sin(bt / 0.4 * Math.PI) : 1; burstRing.scale.setScalar(C.em * 1.0 * clamp(C.sel, 0.001, 1) * bk * (1 + 0.05 * Math.sin(t * 3))); burstRing.rotation.z = t * 0.6;
      if (!C.burst) { C.burst = Array.from({ length: 8 }, (_, k) => { const m = new THREE.Mesh(starGeo, dustMats[k % 3]); m.renderOrder = 9; C.g.add(m); return m; }); }
      C.burst.forEach((m, k) => { const u = clamp((t - C.burstT) / 0.5, 0, 1), a = k / 8 * Math.PI * 2 + 0.3, rr = (0.5 + 1.3 * (1 - Math.pow(1 - u, 3))) * C.em; m.visible = u < 1;
        m.position.set(C.icon.position.x + Math.cos(a) * rr, C.icon.position.y + Math.sin(a) * rr, C.icon.position.z + 0.1 * C.em); m.scale.setScalar(Math.max(0.001, (1 - u) * 0.16 * C.em)); m.rotation.z = a + u * 3; }); }
    else burstRing.visible = false;
    const S = list[sel];
    if (S) {
      const tw = S.width * 1.08 + 0.2, s = (S.L.s ?? 1);
      RB.p.lerp(S.g.position, 1 - Math.exp(-dt * 14)); RB.w += (tw - RB.w) * (1 - Math.exp(-dt * 12));
      ribbon.position.copy(RB.p); ribbon.quaternion.copy(S.g.quaternion); ribbon.rotateZ(-0.035);
      // (the slab sits wholly behind the letters' back faces, at any word size, so it can never cover the chosen word)
      ribbon.translateZ(-0.2 * s); ribbon.translateY(-0.03 * s);
      ribbon.scale.set(RB.w, 0.31 * s, s);
      const on = clamp((S.kIn - 0.6) / 0.4, 0, 1); ribbon.visible = on > 0.02; rbFace.scale.set(1, 1, Math.max(on, 0.01)); rbRim.scale.set(1, Math.max(on, 0.01), Math.max(on, 0.01));
    }
  }
  function snapRibbon(sel) { const S = list[sel]; if (!S) return; RB.p.copy(S.g.position); RB.w = S.width * 1.08 + 0.2; }
  // which word is under a ray (for the mouse)
  const ray = new THREE.Raycaster(), inv = new THREE.Matrix4(), lp = new THREE.Vector3(), pl = new THREE.Plane(), hit = new THREE.Vector3(), n = new THREE.Vector3(), wp = new THREE.Vector3();
  function pick(ndc, camera) {
    ray.setFromCamera(ndc, camera); let best = -1, bd = 1e9;
    list.forEach((w, i) => { if (w.kIn < 0.9) return; w.g.updateMatrixWorld(); pl.setFromNormalAndCoplanarPoint(n.set(0, 0, 1).transformDirection(w.g.matrixWorld), w.g.getWorldPosition(wp));
      if (!ray.ray.intersectPlane(pl, hit)) return; inv.copy(w.g.matrixWorld).invert(); lp.copy(hit).applyMatrix4(inv);
      if (lp.x > -w.adv / 2 - (w.icon ? 1.4 * w.em : 0.05) && lp.x < w.adv / 2 + 0.05 && Math.abs(lp.y) < 0.21 * (w.L.s ?? 1)) { const d = hit.distanceTo(ray.ray.origin); if (d < bd) { bd = d; best = i; } } });
    return best;
  }
  return { group, ready, build, update, pick, snapRibbon, list, measure, measureJp, ribbon };
}
