// The cast on the website: the game's own VRM models (web copies: smaller textures, lighter bodies, the face untouched),
// each dancing to the menu song's beat with the game's dances - Syaski her hand-keyed menu dance (v6), Alki her menace
// loop, the others studio mocap locked to the beat. Fingers are shaped (never flat), eyes blink, spring bones swing.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { VRMLoaderPlugin, VRMUtils } from './lib/three-vrm.module.js';
import { loadClip, sample, newPose, applyPose } from './js/mocap.js';

const D = Math.PI / 180;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const FING = ['Index', 'Middle', 'Ring', 'Little'];
// hand shapes (the game's): curl per finger [thumb, index, middle, ring, little]
const SHAPES = { fist: [1.0, 1.45, 1.55, 1.6, 1.65], relaxed: [0.35, 0.38, 0.5, 0.62, 0.75], open: [0.08, 0.06, 0.1, 0.14, 0.2], peace: [1.15, 0.0, 0.05, 1.55, 1.6], heart: [0.05, 0.85, 0.9, 0.95, 1.0] };

// who, which model, which dance
export const CAST = {
  syaski: { file: 'assets/models/syaski.vrm', dance: { kind: 'beats', url: 'assets/anim/syaski_menudance_v6.json' } },
  alki: { file: 'assets/models/alki.vrm', dance: { kind: 'keys', url: 'assets/anim/alki_menace.json' } },
  r1nner: { file: 'assets/models/r1nner.vrm', dance: { kind: 'mocap', clip: 'a064' } },
  neezoo: { file: 'assets/models/neezoo.vrm', dance: { kind: 'mocap', clip: 'a405' } },
  carson: { file: 'assets/models/carson.vrm', dance: { kind: 'mocap', clip: 'a415' } },
};

const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder); loader.register((p) => new VRMLoaderPlugin(p));
const b2i16 = (b) => { const s = atob(b), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return new Int16Array(u.buffer); };

export async function loadChar(id, onProgress) {
  const C = CAST[id];
  const gltf = await loader.loadAsync(C.file, onProgress);
  const vrm = gltf.userData.vrm; VRMUtils.rotateVRM0(vrm); VRMUtils.removeUnnecessaryVertices?.(gltf.scene);
  vrm.scene.traverse((o) => { if (o.isMesh) { o.frustumCulled = false; o.castShadow = false; } });
  const H = vrm.humanoid, hips = H.getNormalizedBoneNode('hips'), hip0 = hips.position.clone();
  // the face's shapes by name (morphs straight, so a dance's own face shapes work on any model that has them)
  const morphs = []; vrm.scene.traverse((o) => { if (o.morphTargetDictionary) morphs.push(o); });
  const setShape = (name, v) => { for (const m of morphs) { const i = m.morphTargetDictionary[name]; if (i != null) m.morphTargetInfluences[i] = v; } };
  const hasShape = (name) => morphs.some(m => name in m.morphTargetDictionary);
  // the dance
  let DA = null, clip = null; const P = newPose();
  if (C.dance.kind === 'mocap') clip = await loadClip(C.dance.clip);
  else { DA = await (await fetch(C.dance.url)).json();
    if (DA.q16) { const q = b2i16(DA.q16), h = b2i16(DA.hips16); DA.q = Float32Array.from(q, v => v / 32767); DA.hips = Float32Array.from(h, v => v / 10000); }
    else if (Array.isArray(DA.q)) { DA.qf = DA.q.map(fr => fr.map(qq => new THREE.Quaternion(qq[0], qq[1], qq[2], qq[3]))); DA.hf = DA.hips; } }
  const e = new THREE.Euler(), qq = new THREE.Quaternion();
  const set = (n, x, y, z) => { const b = H.getNormalizedBoneNode(n); if (!b) return; e.set(x * D, y * D, z * D, 'XYZ'); b.quaternion.setFromEuler(e); };
  function hand(side, c) {
    const k = side === 'right' ? 1 : -1;
    FING.forEach((f, i) => { const q = c[i + 1]; set(side + f + 'Proximal', 0, k * 4 * (i - 1.5) * (1 - q / 1.6), k * 34 * q); set(side + f + 'Intermediate', 0, 0, k * 46 * q); set(side + f + 'Distal', 0, 0, k * 32 * q); });
    set(side + 'ThumbProximal', 0, -k * 20 * c[0], k * 8 * c[0]); set(side + 'ThumbDistal', 0, -k * 22 * c[0], 0);
  }
  const blendShapes = (w) => { const c = [0, 0, 0, 0, 0]; let tw = 0; for (const [n, v] of Object.entries(w)) { const S = SHAPES[n]; if (!S || v <= 0) continue; tw += v; for (let i = 0; i < 5; i++) c[i] += S[i] * v; } if (tw < 1e-3) return SHAPES.relaxed; return c.map(x => x / tw); };
  const cr = (a, b, c, d, k) => { const k2 = k * k, k3 = k2 * k; return (-0.5 * k3 + k2 - 0.5 * k) * a + (1.5 * k3 - 2.5 * k2 + 1) * b + (-1.5 * k3 + 2 * k2 + 0.5 * k) * c + (0.5 * k3 - 0.5 * k2) * d; };
  const seed = Math.random() * 10;
  let lastFace = {};
  // one frame: song beat (fractional beats since the song's first beat), the song's seconds per beat, clock
  function update(beat, spb, t, dt, energy = 1) {
    let face = {}, hands = null, fingers = null;
    if (clip) {   // (mocap: the clip's own beats stretched onto the song's)
      const tc = (beat * clip.beat) + (clip.phase || 0);
      sample(clip, tc, false, P); P.hp[0] = 0; P.hp[2] = 0;   // (kept on her mark)
      applyPose(vrm, P, hip0, energy);
    } else if (DA.beats) {   // (the hand-keyed beat dance, cubic between its samples)
      const N = Math.round(DA.beats * DA.spb), f = (((beat % DA.beats) + DA.beats) % DA.beats) * DA.spb, i0 = Math.floor(f) % N, i1 = (i0 + 1) % N, k = f - Math.floor(f), nb = DA.bones.length;
      const im = (i0 - 1 + N) % N, i2 = (i1 + 1) % N, Q = DA.q;
      for (let b = 0; b < nb; b++) {
        const a = (im * nb + b) * 4, c = (i0 * nb + b) * 4, d = (i1 * nb + b) * 4, f2 = (i2 * nb + b) * 4;
        const dot = (x, y) => Math.sign(Q[x] * Q[y] + Q[x + 1] * Q[y + 1] + Q[x + 2] * Q[y + 2] + Q[x + 3] * Q[y + 3]) || 1;
        const sa = dot(a, c), sd = dot(d, c), sf = dot(f2, c);
        qq.set(cr(sa * Q[a], Q[c], sd * Q[d], sf * Q[f2], k), cr(sa * Q[a + 1], Q[c + 1], sd * Q[d + 1], sf * Q[f2 + 1], k), cr(sa * Q[a + 2], Q[c + 2], sd * Q[d + 2], sf * Q[f2 + 2], k), cr(sa * Q[a + 3], Q[c + 3], sd * Q[d + 3], sf * Q[f2 + 3], k)).normalize();
        const bn = H.getNormalizedBoneNode(DA.bones[b]); if (bn) bn.quaternion.slerp(qq, energy);
      }
      const hc = (j) => cr(DA.hips[im * 3 + j], DA.hips[i0 * 3 + j], DA.hips[i1 * 3 + j], DA.hips[i2 * 3 + j], k);
      hips.position.set(hip0.x + hc(0), hip0.y + hc(1), hip0.z + hc(2));
      const cv = (v) => cr(v[im], v[i0], v[i1], v[i2], k);
      for (const [n, v] of Object.entries(DA.face || {})) face[n] = Math.max(0, cv(v));
      if (DA.hands) { hands = {}; for (const [n, v] of Object.entries(DA.hands)) hands[n] = Math.max(0, cv(v)); }
      if (DA.fingers) { const fs = 1 / (DA.fscale || 100); fingers = { L: [0, 1, 2, 3, 4].map(i => clamp(cv(DA.fingers.L[i]) * fs, 0, 1.7)), R: [0, 1, 2, 3, 4].map(i => clamp(cv(DA.fingers.R[i]) * fs, 0, 1.7)) }; }
    } else {   // (the keyed loop: its own seconds, steps on the song's half-time)
      const n = DA.samples, f = ((t / DA.loop_s) % 1) * n, i0 = Math.floor(f) % n, i1 = (i0 + 1) % n, k = f - Math.floor(f);
      DA.bones.forEach((bnN, b) => { const bn = H.getNormalizedBoneNode(bnN); if (!bn) return; qq.copy(DA.qf[i0][b]).slerp(DA.qf[i1][b], k); bn.quaternion.slerp(qq, energy); });
      const h0 = DA.hf[i0], h1 = DA.hf[i1]; hips.position.set(hip0.x + h0[0] + (h1[0] - h0[0]) * k, hip0.y + h0[1] + (h1[1] - h0[1]) * k, hip0.z + h0[2] + (h1[2] - h0[2]) * k);
      for (const [nm, v] of Object.entries(DA.face || {})) face[nm] = v[i0] + (v[i1] - v[i0]) * k;
    }
    // fingers: the dance's own curl, else its hand shapes, else softly relaxed
    if (fingers) { hand('left', fingers.L); hand('right', fingers.R); }
    else if (hands) { const hs = (s) => Object.fromEntries(Object.entries(hands).filter(([n]) => n.startsWith(s + '_')).map(([n, v]) => [n.slice(2), v])); hand('left', blendShapes(hs('L'))); hand('right', blendShapes(hs('R'))); }
    else if (!clip) { hand('left', SHAPES.relaxed); hand('right', SHAPES.relaxed); }
    else { hand('left', SHAPES.relaxed.map(x => x * 0.8)); hand('right', SHAPES.relaxed.map(x => x * 0.8)); }
    // the face: the dance's, plus blinks (unless the dance blinks itself), and a small smile for the mocap dancers
    if (clip) face = { Fcl_MTH_Fun: 0.35, Fcl_EYE_Joy: 0.1 };
    const bt = (t + seed) % 4.1, blink = !DA?.blinks ? (bt < 0.14 ? Math.sin(bt / 0.14 * Math.PI) : 0) : 0;
    for (const n of Object.keys(lastFace)) if (!(n in face)) setShape(n, 0);
    for (const [n, v] of Object.entries(face)) setShape(n, clamp(v, 0, 1));
    if (blink > 0) { if (vrm.expressionManager?.getExpression('blink')) vrm.expressionManager.setValue('blink', blink); else setShape('Fcl_EYE_Close', blink); }
    else vrm.expressionManager?.setValue?.('blink', 0);
    lastFace = face;
    vrm.update(dt);
  }
  return { id, vrm, scene: vrm.scene, update, hasShape, hip0 };
}
