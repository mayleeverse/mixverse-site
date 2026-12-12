// Real dancing: motion-captured clips (Meshy's library of studio mocap, rigged and retargeted offline onto the VRM
// humanoid's normalized bones: the legs solved so the feet land where the dancer's did) played on her body, each one
// locked to the song: the clip's own beats are stretched onto the song's beats, so every step and hit lands on the music.
// A song's choreography is a list of segments (which clip, from which of its beats, mirrored or not); the clips cross-
// fade into each other over a beat, and she stays on her mark facing you however far the dancer travelled or turned.
import * as THREE from 'three';

export const BONES = ['hips', 'spine', 'chest', 'upperChest', 'neck', 'head',
  'leftShoulder', 'leftUpperArm', 'leftLowerArm', 'leftHand', 'rightShoulder', 'rightUpperArm', 'rightLowerArm', 'rightHand',
  'leftUpperLeg', 'leftLowerLeg', 'leftFoot', 'leftToes', 'rightUpperLeg', 'rightLowerLeg', 'rightFoot', 'rightToes'];
const NB = BONES.length, BI = Object.fromEntries(BONES.map((b, i) => [b, i]));
const MIRROR = BONES.map(b => BI[b.startsWith('left') ? 'right' + b.slice(4) : b.startsWith('right') ? 'left' + b.slice(5) : b]);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const smooth = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };

// ---- the clips (assets/mocap/<name>.json, made by the retarget tool)
const CACHE = new Map();
const b64 = (s) => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer;
export function loadClip(name) {
  if (String(name).startsWith('studio:')) { if (!CACHE.has(name)) CACHE.set(name, import('./studio/player.js').then(m => m.projectClip(name.slice(7))).catch(e => { CACHE.delete(name); throw e; })); return CACHE.get(name); }   // (a dance made in MiXVERSE Studio)
  if (!CACHE.has(name)) CACHE.set(name, fetch(`assets/mocap/${name}.json`).then(r => r.json()).then(decode).catch(e => { CACHE.delete(name); throw e; }));
  return CACHE.get(name);
}
export async function loadClips(names) { const out = {}; await Promise.all([...new Set(names)].map(async n => { out[n] = await loadClip(n); })); return out; }
function decode(J) {
  const q = new Int16Array(b64(J.q)), hp = new Int16Array(b64(J.hp)), c = new Uint8Array(b64(J.c));
  const nb = J.bones.length, n = J.n;
  // (into the global bone order, as floats, once)
  const map = J.bones.map(b => BI[b]);
  const Q = new Float32Array(n * NB * 4); for (let f = 0; f < n; f++) for (let k = 0; k < NB; k++) Q[(f * NB + k) * 4 + 3] = 1;
  for (let f = 0; f < n; f++) for (let j = 0; j < nb; j++) { const d = (f * NB + map[j]) * 4, s = (f * nb + j) * 4; Q[d] = q[s] / 32767; Q[d + 1] = q[s + 1] / 32767; Q[d + 2] = q[s + 2] / 32767; Q[d + 3] = q[s + 3] / 32767; }
  const H = new Float32Array(hp.length); for (let i = 0; i < hp.length; i++) H[i] = hp[i] / 10000;
  const C = new Float32Array(c.length); for (let i = 0; i < c.length; i++) C[i] = c[i] / 255;
  return { name: J.name, fps: J.fps, n, Q, H, C, beat: J.beat, phase: J.phase || 0, dur: (n - 1) / J.fps, loop: (J.loopErr ?? 99) < 4 };
}

// ---- a pose: every bone's local rotation, the hips' offset from rest (metres), how planted each foot is
export const newPose = () => ({ q: Float32Array.from({ length: NB * 4 }, (_, i) => (i % 4 === 3 ? 1 : 0)), hp: new Float32Array(3), c: new Float32Array(2) });
const cr = (a, b, c, d, u) => 0.5 * ((2 * b) + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (-a + 3 * b - 3 * c + d) * u * u * u);
const _f = new Float32Array(16);
// the clip at time tc (its own seconds; a looping clip wraps, others hold their ends), smoothly between its frames
export function sample(C, tc, mirror, out) {
  const N = C.n - 1;
  let f = tc * C.fps; if (C.loop) f = ((f % N) + N) % N; else f = clamp(f, 0, N - 1e-4);
  const i1 = Math.floor(f), u = f - i1;
  const ix = C.loop ? [(i1 - 1 + N) % N, i1, (i1 + 1) % N, (i1 + 2) % N] : [Math.max(0, i1 - 1), i1, Math.min(N, i1 + 1), Math.min(N, i1 + 2)];
  for (let k = 0; k < NB; k++) {
    for (let m = 0; m < 4; m++) { const o = (ix[m] * NB + k) * 4; for (let a = 0; a < 4; a++) _f[m * 4 + a] = C.Q[o + a]; }
    for (let m = 0; m < 4; m++) if (m !== 1) { const d = _f[m * 4] * _f[4] + _f[m * 4 + 1] * _f[5] + _f[m * 4 + 2] * _f[6] + _f[m * 4 + 3] * _f[7]; if (d < 0) for (let a = 0; a < 4; a++) _f[m * 4 + a] = -_f[m * 4 + a]; }
    let x = cr(_f[0], _f[4], _f[8], _f[12], u), y = cr(_f[1], _f[5], _f[9], _f[13], u), z = cr(_f[2], _f[6], _f[10], _f[14], u), w = cr(_f[3], _f[7], _f[11], _f[15], u);
    const L = Math.hypot(x, y, z, w) || 1; x /= L; y /= L; z /= L; w /= L;
    const d = (mirror ? MIRROR[k] : k) * 4;
    if (mirror) { out.q[d] = x; out.q[d + 1] = -y; out.q[d + 2] = -z; out.q[d + 3] = w; }   // (her left and right swapped: a reflection through her middle)
    else { out.q[d] = x; out.q[d + 1] = y; out.q[d + 2] = z; out.q[d + 3] = w; }
  }
  for (let a = 0; a < 3; a++) out.hp[a] = cr(C.H[ix[0] * 3 + a], C.H[ix[1] * 3 + a], C.H[ix[2] * 3 + a], C.H[ix[3] * 3 + a], u);
  if (mirror) out.hp[0] = -out.hp[0];
  for (let s = 0; s < 2; s++) out.c[mirror ? 1 - s : s] = C.C[ix[1] * 2 + s] * (1 - u) + C.C[ix[2] * 2 + s] * u;
  return out;
}
// a toward b by w (per bone, shortest way round)
export function blend(a, b, w, out = a) {
  if (w <= 0) { if (out !== a) copyPose(a, out); return out; }
  if (w >= 1) { if (out !== b) copyPose(b, out); return out; }
  for (let k = 0; k < NB; k++) { const o = k * 4; let d = a.q[o] * b.q[o] + a.q[o + 1] * b.q[o + 1] + a.q[o + 2] * b.q[o + 2] + a.q[o + 3] * b.q[o + 3]; const s = d < 0 ? -1 : 1;
    let x = a.q[o] + (s * b.q[o] - a.q[o]) * w, y = a.q[o + 1] + (s * b.q[o + 1] - a.q[o + 1]) * w, z = a.q[o + 2] + (s * b.q[o + 2] - a.q[o + 2]) * w, ww = a.q[o + 3] + (s * b.q[o + 3] - a.q[o + 3]) * w;
    const L = Math.hypot(x, y, z, ww) || 1; out.q[o] = x / L; out.q[o + 1] = y / L; out.q[o + 2] = z / L; out.q[o + 3] = ww / L; }
  for (let a2 = 0; a2 < 3; a2++) out.hp[a2] = a.hp[a2] + (b.hp[a2] - a.hp[a2]) * w;
  for (let s = 0; s < 2; s++) out.c[s] = a.c[s] + (b.c[s] - a.c[s]) * w;
  return out;
}
export function copyPose(a, out) { out.q.set(a.q); out.hp.set(a.hp); out.c.set(a.c); return out; }

// turn a pose about the vertical by -yaw and move its hips by -(cx, cz): so a dancer who travelled or turned is
// brought back onto her mark, facing front (the turns inside the dance are kept)
const _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion(), _v = new THREE.Vector3(), _Y = new THREE.Vector3(0, 1, 0);
function recentre(P, yaw, cx, cz) {
  _qa.setFromAxisAngle(_Y, -yaw); _qb.set(P.q[0], P.q[1], P.q[2], P.q[3]).premultiply(_qa); P.q[0] = _qb.x; P.q[1] = _qb.y; P.q[2] = _qb.z; P.q[3] = _qb.w;
  _v.set(P.hp[0] - cx, P.hp[1], P.hp[2] - cz).applyQuaternion(_qa); P.hp[0] = _v.x; P.hp[2] = _v.z;
}
const yawOf = (P) => { _qb.set(P.q[0], P.q[1], P.q[2], P.q[3]); _v.set(0, 0, 1).applyQuaternion(_qb); return Math.atan2(_v.x, _v.z); };

// ---- a choreography (assets/mocap/plan_<song>.json, made by the choreographer tool): segments
//   { t0, clip, tc0, rate, mirror, cx, cz, yaw, xf, act, stutter }: from song time t0 the clip plays from its own time
//   tc0 at rate (worked out so its hits land on the song's beats), recentred by (cx, cz, yaw) onto her mark facing
//   front; it takes over from the one before across xf beats centred on t0. act: a lyric's own acting (the hand
//   gestures leave it alone); stutter: every n beats the clip jumps back and repeats a sliver (no song uses it now:
//   her body popping read as a glitch)
// The hand-over: the incoming dance moves her from the start of the window, carrying an offset on every joint (and on
// her hips) that begins as the difference between the outgoing dance and the incoming one, changing as fast as that
// difference was changing (so nothing about her speed jumps), and dies away smoothly by the end of the window. Unlike a
// crossfade between the two dances it can't flip round the other way when the two face opposite ways mid-turn (a
// crossfade did, by 38 degrees in one frame), and it costs one clip pose a frame instead of two. Worked out once per
// hand-over from the plan alone, so any song time gives the same pose (seeking, restarts, the recorder).
const _e = new Float32Array(4);
function qlog(x, y, z, w, out, o) {   // (a unit quaternion's rotation vector; no hemisphere forcing: continuity is the caller's)
  const s = Math.hypot(x, y, z);
  if (s < 1e-9) { out[o] = 2 * x; out[o + 1] = 2 * y; out[o + 2] = 2 * z; return; }
  const a = 2 * Math.atan2(s, w) / s; out[o] = x * a; out[o + 1] = y * a; out[o + 2] = z * a;
}
const _l0 = new Float32Array(3), _l1 = new Float32Array(3);
export function makeChoreo(plan, clips, song) {
  const BEAT = song.beat;
  const segs = plan.map((s) => clips[s.clip] ? { ...s, C: clips[s.clip], xfT: (s.xf ?? 1) * BEAT } : null).filter(Boolean);
  function clipTime(S, t) {
    let tau = t - S.t0;
    if (S.stutter && tau > 0) {
      const P = S.stutter * BEAT, blk = Math.floor(tau / P), loc = tau - blk * P, h = P / 2;
      tau = blk * P + (loc < h ? loc : (loc - h) % (h / 2));
    }
    return S.tc0 + S.rate * tau;
  }
  function segPose(S, t, out) { sample(S.C, clipTime(S, t), S.mirror, out); recentre(out, S.yaw, S.cx, S.cz); return out; }
  const OUT = newPose(), TMP = Array.from({ length: 5 }, () => [newPose(), newPose(), newPose(), newPose()]);
  const segAt = (t) => { let lo = 0, hi = segs.length - 1, k = 0; while (lo <= hi) { const m = (lo + hi) >> 1; if (segs[m].t0 <= t) { k = m; lo = m + 1; } else hi = m - 1; } return k; };
  // the offsets at the start of hand-over i (into segs[i] from segs[i - 1]): rotation vectors per joint and their rates,
  // the hips' offset and its velocity, and how planted her feet were
  function handover(i, depth) {
    const S = segs[i]; if (S._ho) return S._ho;
    const tS = S.t0 - S.xfT / 2, h = 1 / 120, T = TMP[depth];
    const A0 = poseOf(i - 1, tS, T[0], depth + 1), A1 = poseOf(i - 1, tS - h, T[1], depth + 1), B0 = segPose(S, tS, T[2]), B1 = segPose(S, tS - h, T[3]);
    const H = { x0: new Float32Array(NB * 3), v0: new Float32Array(NB * 3), p0: new Float32Array(3), pv: new Float32Array(3), c0: Float32Array.from(A0.c) };
    for (let k = 0; k < NB; k++) {
      const o = k * 4;
      // (offset = outgoing * incoming^-1, the short way round now; a moment earlier on the same side, for its rate)
      const qd = (A, B) => { const ax = A.q[o], ay = A.q[o + 1], az = A.q[o + 2], aw = A.q[o + 3], bx = -B.q[o], by = -B.q[o + 1], bz = -B.q[o + 2], bw = B.q[o + 3];
        _e[0] = aw * bx + ax * bw + ay * bz - az * by; _e[1] = aw * by - ax * bz + ay * bw + az * bx; _e[2] = aw * bz + ax * by - ay * bx + az * bw; _e[3] = aw * bw - ax * bx - ay * by - az * bz; };
      qd(A0, B0); if (_e[3] < 0) for (let a = 0; a < 4; a++) _e[a] = -_e[a];
      const q0 = [_e[0], _e[1], _e[2], _e[3]]; qlog(q0[0], q0[1], q0[2], q0[3], _l0, 0);
      qd(A1, B1); if (_e[0] * q0[0] + _e[1] * q0[1] + _e[2] * q0[2] + _e[3] * q0[3] < 0) for (let a = 0; a < 4; a++) _e[a] = -_e[a];
      qlog(_e[0], _e[1], _e[2], _e[3], _l1, 0);
      let vx = (_l0[0] - _l1[0]) / h, vy = (_l0[1] - _l1[1]) / h, vz = (_l0[2] - _l1[2]) / h; const vm = Math.hypot(vx, vy, vz);
      if (vm > 8) { vx *= 8 / vm; vy *= 8 / vm; vz *= 8 / vm; }   // (at most ~460 degrees a second carried over)
      H.x0.set(_l0, k * 3); H.v0[k * 3] = vx; H.v0[k * 3 + 1] = vy; H.v0[k * 3 + 2] = vz;
    }
    for (let a = 0; a < 3; a++) { const p0 = A0.hp[a] - B0.hp[a], p1 = A1.hp[a] - B1.hp[a]; H.p0[a] = p0; H.pv[a] = clamp((p0 - p1) / h, -3, 3); }
    return (S._ho = H);
  }
  // segment j's own pose at t, with its hand-over's offset while that's still dying away
  function poseOf(j, t, out, depth = 0) {
    const S = segs[j]; segPose(S, t, out);
    if (j < 1 || depth > 4) return out;
    const u = (t - (S.t0 - S.xfT / 2)) / S.xfT; if (u < 0 || u >= 1) return out;
    const H = handover(j, depth), Tw = S.xfT, h0 = (2 * u - 3) * u * u + 1, h1 = ((u - 2) * u + 1) * u * Tw;   // (Hermite: from the offset at its rate, to nothing at rest)
    for (let k = 0; k < NB; k++) {
      const a = k * 3, vx = H.x0[a] * h0 + H.v0[a] * h1, vy = H.x0[a + 1] * h0 + H.v0[a + 1] * h1, vz = H.x0[a + 2] * h0 + H.v0[a + 2] * h1;
      const th = Math.hypot(vx, vy, vz); if (th < 1e-7) continue;
      const s = Math.sin(th / 2) / th, ex = vx * s, ey = vy * s, ez = vz * s, ew = Math.cos(th / 2);
      const o = k * 4, bx = out.q[o], by = out.q[o + 1], bz = out.q[o + 2], bw = out.q[o + 3];
      out.q[o] = ew * bx + ex * bw + ey * bz - ez * by; out.q[o + 1] = ew * by - ex * bz + ey * bw + ez * bx; out.q[o + 2] = ew * bz + ex * by - ey * bx + ez * bw; out.q[o + 3] = ew * bw - ex * bx - ey * by - ez * bz;
    }
    for (let a = 0; a < 3; a++) out.hp[a] += H.p0[a] * h0 + H.pv[a] * h1;
    const cs = smooth(u); for (let s2 = 0; s2 < 2; s2++) out.c[s2] = H.c0[s2] + (out.c[s2] - H.c0[s2]) * cs;
    return out;
  }
  // (while she sings, a turn away from you is eased partway back, so her face and lips stay with you; a full spin is
  // left as the dancer did it)
  const LINES = (song.lines || []).filter(L => L.sec !== 'sample').map(L => [L.t0, L.t1]);
  const sungW = (t) => { let w = 0; for (const [a, b] of LINES) { if (t < a - 0.5 || t > b + 0.5) continue; w = Math.max(w, smooth((t - (a - 0.45)) / 0.4) * (1 - smooth((t - (b + 0.1)) / 0.4))); } return w; };
  function faceAssist(P, t) {
    const w = sungW(t); if (w < 0.01) return;
    const y = yawOf(P), ay = Math.abs(y) * 180 / Math.PI;
    if (ay < 22) return;
    const keep = 1 - smooth((ay - 100) / 40);   // (past ~120 degrees it's a spin: leave it)
    const tgt = Math.sign(y) * (22 + (ay - 22) * 0.4) * Math.PI / 180, d = (tgt - y) * w * keep;
    if (Math.abs(d) < 1e-4) return;
    _qa.setFromAxisAngle(_Y, d); _qb.set(P.q[0], P.q[1], P.q[2], P.q[3]).premultiply(_qa); P.q[0] = _qb.x; P.q[1] = _qb.y; P.q[2] = _qb.z; P.q[3] = _qb.w;
    _v.set(P.hp[0], 0, P.hp[2]).applyQuaternion(_qa); P.hp[0] = _v.x; P.hp[2] = _v.z;
  }
  return {
    segs,
    // the pose at song time t (null outside the plan)
    at(t) {
      if (!segs.length || t < segs[0].t0 - segs[0].xfT / 2) return null;
      let i = segAt(t);
      // (each hand-over is centred on its segment's start: the next one is already taking over half a window early)
      if (i + 1 < segs.length && t >= segs[i + 1].t0 - segs[i + 1].xfT / 2) i++;
      poseOf(i, t, OUT);
      faceAssist(OUT, t);
      // (keep her on her mark: whatever travel is left, softly limited)
      const R = 0.3; for (const a of [0, 2]) OUT.hp[a] = R * Math.tanh(OUT.hp[a] / R);
      return OUT;
    },
    // the segment playing at t (and how far into its own acting, for the gesture layer)
    segAt: (t) => segs[segAt(t)],
    // how much a lyric's acting clip owns her arms at t (0..1, eased at its ends)
    actAt(t) {
      if (!segs.length) return 0;
      const i = segAt(t), S = segs[i], N = segs[i + 1];
      let w = S.act ? smooth((t - (S.t0 - S.xfT / 2)) / S.xfT) : 0;
      if (S.act && N && t > N.t0 - N.xfT / 2) w *= 1 - smooth((t - (N.t0 - N.xfT / 2)) / N.xfT);
      if (!S.act && N?.act && t > N.t0 - N.xfT / 2) w = smooth((t - (N.t0 - N.xfT / 2)) / N.xfT);
      return w;
    },
  };
}
export async function loadPlan(songId) {
  const plan = await fetch(`assets/mocap/plan_${songId}.json`).then(r => r.ok ? r.json() : null).catch(() => null);
  if (!plan) return null;
  const clips = await loadClips(plan.map(s => s.clip));
  const keyed = KEYED[songId] ? await loadKeyed(songId).catch(e => { console.warn('keyed dance', e); return null; }) : null;
  return { plan, clips, keyed };
}
// ---- a song's own hand-keyed dance (made in Blender on Syaski's skeleton, setx: /tmp/wr12/bl/dance.py), played as one
// segment from the song's start: a pure function of the song time. Only for the characters it was made on; anyone
// else dances the song's motion capture as before. Its fingers come with it (per frame: 4 curls, 4 spreads, thumb)
// (none in use: BAKA!! 2.0's hand-keyed dance, assets/anim/t01_dance.json, is kept but off, the user prefers her motion-captured dancing)
const KEYED = {};   // (BAKA!! 2.0's hand-keyed dances are kept in assets/anim but off: the user prefers her motion-captured dancing)
async function loadKeyed(songId) {
  const K = KEYED[songId], J = await fetch(K.file).then(r => r.json()), C = decode(J);
  const fb = Uint8Array.from(atob(J.fingers), c => c.charCodeAt(0));
  const fingers = (t, side) => {
    const f = clamp(t * J.fps, 0, J.n - 1.001), i = Math.floor(f), u = f - i, o = side === 'left' ? 0 : 9, at = (k) => fb[(i * 18) + o + k] * (1 - u) + fb[((i + 1) * 18) + o + k] * u;
    return { c: [0, 1, 2, 3].map(k => at(k) / 255), s: [4, 5, 6, 7].map(k => at(k) - 128), th: at(8) / 255 };
  };
  return { plan: [{ t0: 0, clip: J.name, tc0: 0, rate: 1, mirror: false, cx: 0, cz: 0, yaw: 0, xf: 1, act: 0, stutter: 0 }], clips: { [J.name]: C }, chars: K.chars, fingers };
}

// ---- onto the model: every bone's local rotation and the hips (from where they rest)
export function applyPose(vrm, P, hipsRest, w = 1, bones = null) {
  const H = vrm.humanoid;
  for (let k = 0; k < NB; k++) {
    if (bones && !bones.has(BONES[k])) continue;
    const b = H.getNormalizedBoneNode(BONES[k]); if (!b) continue;
    const o = k * 4; _qb.set(P.q[o], P.q[o + 1], P.q[o + 2], P.q[o + 3]);
    if (w >= 1) b.quaternion.copy(_qb); else b.quaternion.slerp(_qb, w);
  }
  if (!bones || bones.has('hips')) { const h = H.getNormalizedBoneNode('hips'); _v.set(hipsRest.x + P.hp[0], hipsRest.y + P.hp[1], hipsRest.z + P.hp[2]); if (w >= 1) h.position.copy(_v); else h.position.lerp(_v, w); }
}
