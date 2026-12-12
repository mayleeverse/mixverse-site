// Copied unchanged from the game (js/menu3d) for the website, except where marked "(website".
// The meadow's golden-hour scenery (menu revamp step 6): a big cherry blossom tree framing the menu picture's top left
// (the low sun behind its blossoms), a few more blossom trees out in the field, round green trees on the far hills,
// pink and white cosmos flowers (a carpet in the field, tall ones right at the lenses, soft in the blur), cherry petals
// drifting and tumbling in the wind (and falling out of the big tree), a dreamy pastel town far off on the horizon with
// a great ring floating over its spires, and a waterfall pouring off a cliff on the right. Everything is lit by the
// meadow's own sun, sky and haze (meadow.U), and everything that moves is moved on the graphics card from one clock.
import * as THREE from 'three';
import { COMMON } from './meadow.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
const lin = (hex) => new THREE.Color(hex).convertSRGBToLinear();

// where things stand (her spot is the origin; the menu lens looks down -z from (1.05, 1.6, 3.75))
export const TREE = { x: -6.6, z: -12.5, s: 1.7 };                 // (the big tree: the top left of the menu picture)
export const TOWN = { x: 22, z: -300 };                           // (the town: on the horizon right of her, clear of the sun's glare)
export const FALL = { x: 57, z: -148, face: -2.78 };              // (the waterfall: the right edge of the menu picture)
// (no tall flowers where the characters stand, walk, sit or where a board / the settings sheet comes up)
const KEEP = [[0, 0, 1.4], [1.2, 0.3, 1.2], [2.35, 0.55, 1.6], [1.51, 0.87, 1.7], [4.86, 0.39, 1.7], [1.98, -0.2, 2.1], [-4.5, -2.6, 3.4], [-3.2, -0.6, 2.2], [-5.6, -4.4, 2.2]];
const kept = (x, z) => KEEP.some(([a, b, r]) => (x - a) ** 2 + (z - b) ** 2 < r * r);

// ---------------------------------------------------------------------------------------------- bark
const BARK_VS = /* glsl */`
uniform float uT, uGust; uniform vec2 uWind; attribute float aSway; varying vec3 vW, vN; varying float vY;
void main(){ vec3 p = position; float s = aSway * uGust; p.xz += uWind * s * (0.03 + 0.02 * sin(uT * 1.3 + p.y)); vec4 wp = modelMatrix * vec4(p, 1.0); vW = wp.xyz; vN = normalize(mat3(modelMatrix) * normal); vY = position.y; gl_Position = projectionMatrix * viewMatrix * wp; }`;
const BARK_FS = COMMON + /* glsl */`
varying vec3 vW, vN; varying float vY;
void main(){
  vec3 vd = normalize(vW - cameraPosition); float d = length(vW - cameraPosition);
  float st = vn(vec2(atan(vN.z, vN.x) * 3.0, vW.y * 5.0)) * 0.6 + vn(vec2(atan(vN.z, vN.x) * 9.0, vW.y * 14.0)) * 0.4;
  vec3 alb = mix(vec3(0.075, 0.042, 0.045), vec3(0.2, 0.12, 0.11), st);   // (dark plum bark, rough streaks)
  float ndl = max(dot(vN, uSun), 0.0), up = vN.y * 0.5 + 0.5;
  vec3 c = alb * (uSky * (0.55 + 0.45 * up) + uSunC * ndl * 0.9);
  c += uSunC * pow(1.0 - max(dot(vN, -vd), 0.0), 3.0) * pow(max(dot(vd, uSun), 0.0), 2.0) * 0.55;   // (the low sun rims the trunk)
  // (Alki's fire: the bark chars black, cracks glowing along its length; lit from the fires below)
  if (uFire.x > 0.001 || uBurn.z >= 0.0) {
    vec3 bu = burnAt(vW.xz); float k = bu.x * (1.0 - smoothstep(0.3, 0.85, bu.y));
    c += alb * FIREL * uFire.x * 2.2 * (1.0 - smoothstep(0.0, 4.0, vY));
    float cr = emberNet(vec2(atan(vN.z, vN.x) * 2.2, vW.y * 3.4), uT * (1.0 - 0.55 * uFire.z));
    vec3 cb = COAL * (uSky * 1.4 + 0.25) + EMBER * cr * smoulder(bu.z) * 1.8 + alb * FIREL * uFire.x * 1.5;
    c = mix(c, cb, k);
  }
  if (uWld.z >= 0.0) { vec2 wq = wldAt2(vW.xz); float gy = wGy(wq.x), ws = wWs(wq.x);
    vec3 dw = mix(sl(vec3(0.42, 0.36, 0.31)), sl(vec3(0.72, 0.66, 0.58)), st) * (1.0 - 0.45 * smoothstep(0.62, 0.8, vn(vec2(atan(vN.z, vN.x) * 7.0, vW.y * 2.0))));   // (sun-bleached grey wood, split along its grain)
    c = mix(c, dw * (uSky * (0.55 + 0.45 * up) + uSunC * ndl * 0.95) + uSunC * pow(1.0 - max(dot(vN, -vd), 0.0), 3.0) * 0.35, ws);
    c = mix(c, c * 0.8 + sl(vec3(1.0, 0.45, 0.8)) * pow(1.0 - max(dot(vN, -vd), 0.0), 2.0) * 0.5 + sl(vec3(1.0, 0.8, 0.9)) * discoSpeck(vW) * 1.2, gy); }
  gl_FragColor = vec4(fogMix(c, d, vd), 1.0);
}`;

// ---------------------------------------------------------------------------------------------- blossom clouds
// (each clump of blossom is a handful of camera-facing cards with a ragged, speckled cloud of petals painted in the
// shader; lit by its clump's own round normal, glowing pink-gold where the low sun shines through the thin edges)
const BLOS_VS = COMMON + /* glsl */`
attribute vec4 iA, iB, iC; varying vec2 vUv; varying vec3 vN, vW; varying float vV, vSeed;
void main(){
  vec3 c = iA.xyz; float wa = windAt(c.xz);
  c.xz += uWind * wa * 0.06 * iC.x + vec2(sin(uT * 1.7 + iB.w * 30.0), cos(uT * 1.3 + iB.w * 21.0)) * 0.025 * iC.x * uGust;
  vec3 cr = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), cu = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
  float a = iB.w * 6.283, ca = cos(a), sa = sin(a); vec2 q = vec2(ca * position.x - sa * position.y, sa * position.x + ca * position.y);
  vec3 p = c + (cr * q.x + cu * q.y) * iA.w;
  vUv = position.xy; vN = iB.xyz; vV = iC.y; vSeed = iB.w; vW = p;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;
const BLOS_FS = COMMON + /* glsl */`
uniform vec3 uPk1, uPk2, uPk3; varying vec2 vUv; varying vec3 vN, vW; varying float vV, vSeed;
void main(){
  vec2 s = vUv * 1.6 + vSeed * 37.0;
  float n = vn(s * 1.7) * 0.55 + vn(s * 4.1) * 0.3 + vn(s * 9.3) * 0.15;
  float shape = 1.0 - length(vUv) + (n - 0.5) * 1.05;
  vec2 wq = wldAt2(vW.xz); float gy = wGy(wq.x), ws = wWs(wq.x);   // (step 10: the west strips the trees bare, the blossom crumbling away)
  if (shape < 0.32 + ws * 0.95) discard;
  vec3 vd = normalize(vW - cameraPosition); float d = length(vW - cameraPosition);
  float sp = vn(s * 13.0 + 3.7), sp2 = vn(s * 23.0 - 1.3);
  vec3 alb = mix(uPk1, uPk2, smoothstep(0.25, 0.75, n + vV * 0.3));
  alb = mix(alb, uPk3, smoothstep(0.62, 0.86, sp) * 0.85);                 // (single blossoms catching the light)
  alb *= 0.82 + 0.18 * smoothstep(0.3, 0.7, sp2);
  float ndl = dot(vN, uSun), wrap = clamp(ndl * 0.55 + 0.45, 0.0, 1.0);
  float edge = 1.0 - smoothstep(0.32, 0.6, shape), back = pow(max(dot(vd, uSun), 0.0), 8.0);
  vec3 c = alb * (uSky * (0.62 + 0.25 * (vN.y * 0.5 + 0.5)) + uSunC * (0.18 + 0.42 * wrap));
  c *= mix(0.84, 1.0, smoothstep(0.32, 0.75, shape) * 0.5 + wrap * 0.5);   // (shade deep inside the clump)
  c += uSunC * vec3(1.0, 0.62, 0.72) * back * (0.06 + 0.5 * edge);          // (the sun through the thin petals)
  // (Alki's fire: the crown goes dark, its blossoms smouldering orange-red, the edges glowing where they still burn)
  if (uFire.x > 0.001 || uBurn.z >= 0.0) {
    vec3 bu = burnAt(vW.xz); float k = bu.x * (1.0 - smoothstep(0.3, 0.85, bu.y)), sm = smoulder(bu.z), cm = 1.0 - 0.55 * uFire.z;
    vec3 dark = mix(vec3(0.045, 0.012, 0.014), vec3(0.11, 0.025, 0.02), smoothstep(0.25, 0.75, n)) * (uSky * 1.2 + 0.3);
    float fl = smoothstep(0.7, 0.93, sp) * (0.5 + 0.5 * sin(uT * 2.4 * cm + sp * 30.0 + vSeed * 20.0));
    vec3 cb = dark + mix(vec3(1.2, 0.1, 0.025), EMBER * 0.7, smoothstep(0.85, 0.97, sp)) * fl * sm * 0.9 + vec3(0.9, 0.12, 0.03) * edge * sm * 0.12 * smoothstep(0.4, 0.8, sp2);
    cb += alb * FIREL * uFire.x * 0.12;
    c = mix(c, cb, k);
  }
  if (gy > 0.001) {   // (gyaru: hot pink blossom, gold glitter twinkling all through it, the disco specks)
    vec3 pa = mix(sl(vec3(1.0, 0.18, 0.55)), sl(vec3(1.0, 0.55, 0.8)), smoothstep(0.25, 0.75, n + vV * 0.3)) * 0.55;
    vec3 cg = pa * (uSky * 0.8 + uSunC * (0.25 + 0.5 * wrap)) * mix(0.8, 1.0, smoothstep(0.32, 0.75, shape)) + uSunC * vec3(1.0, 0.6, 0.8) * back * (0.1 + 0.5 * edge);
    float gs = smoothstep(0.8, 0.95, sp) * pow(max(sin(uT * (2.0 + sp * 6.0) + sp2 * 60.0 + vSeed * 30.0), 0.0), 6.0);
    cg += sl(vec3(1.0, 0.8, 0.35)) * smoothstep(0.75, 0.9, sp2) * 0.2 + vec3(1.1, 0.85, 0.4) * gs + sl(vec3(1.0, 0.8, 0.92)) * discoSpeck(vW) * 0.7;
    c = mix(c, cg, gy);
  }
  gl_FragColor = vec4(fogMix(c, d, vd), 1.0);
}`;

function tubeGeo(tubes) {
  const pos = [], nrm = [], sw = [], idx = []; const R = 7;
  const a = V(), b = V(), t = V(), up = V(0, 1, 0), side = V(), bin = V();
  for (const nodes of tubes) {
    const base = pos.length / 3;
    nodes.forEach((nd, i) => {
      t.subVectors(nodes[Math.min(i + 1, nodes.length - 1)].p, nodes[Math.max(i - 1, 0)].p).normalize();
      side.crossVectors(t, Math.abs(t.y) > 0.95 ? a.set(1, 0, 0) : up).normalize(); bin.crossVectors(side, t).normalize();
      for (let k = 0; k <= R; k++) { const th = k / R * Math.PI * 2, cx = Math.cos(th), sx = Math.sin(th);
        b.copy(side).multiplyScalar(cx).addScaledVector(bin, sx);
        pos.push(nd.p.x + b.x * nd.r, nd.p.y + b.y * nd.r, nd.p.z + b.z * nd.r); nrm.push(b.x, b.y, b.z); sw.push(clamp(nd.p.y / 6, 0, 1)); }
    });
    for (let i = 0; i < nodes.length - 1; i++) for (let k = 0; k < R; k++) { const p0 = base + i * (R + 1) + k, p1 = p0 + R + 1; idx.push(p0, p1, p0 + 1, p0 + 1, p1, p1 + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('aSway', new THREE.Float32BufferAttribute(sw, 1)); g.setIndex(idx); g.computeBoundingSphere(); return g;
}
// a cherry tree: a short thick trunk splitting into wide, rising limbs that spread out into an umbrella of blossom
function growTree(seed, S, o = {}) {
  const r = rng(seed), tubes = [], clumps = [], MAXD = o.maxd ?? 3;
  function branch(p, dir, len, rad, depth) {
    const n = 5, seg = len / n, nodes = [{ p: p.clone(), r: rad * (depth === 0 ? 1.45 : 1) }]; const d = dir.clone();
    for (let i = 1; i <= n; i++) {
      d.add(V((r() - 0.5) * 0.38, (r() - 0.5) * 0.18 + (depth >= 2 ? -(o.droop ?? 0.07) : 0.03), (r() - 0.5) * 0.38)).normalize();
      p = p.clone().addScaledVector(d, seg); nodes.push({ p, r: rad * (1 - 0.45 * i / n) });
    }
    tubes.push(nodes);
    if (depth < MAXD) {
      const kids = depth === 0 ? 4 : 2 + (r() < 0.55 ? 1 : 0), a0 = r() * 6.283;
      for (let k = 0; k < kids; k++) {
        const ni = depth === 0 ? n : Math.max(2, n - Math.floor(r() * 3)), base = nodes[ni];
        const az = a0 + (k / kids) * Math.PI * 2 + (r() - 0.5) * 0.7, out = V(Math.cos(az), 0, Math.sin(az));
        const nd = d.clone().multiplyScalar(depth === 0 ? 0.2 : 0.55).addScaledVector(out, 0.9).add(V(0, depth === 0 ? (o.rise ?? 0.62) : (o.rise2 ?? 0.2), 0)).normalize();
        branch(base.p, nd, len * (o.lk ?? (0.6 + 0.16 * r())), base.r * 0.74, depth + 1);
      }
    }
    if (depth >= MAXD - 1) for (let i = 2; i <= n; i++) if (i === n || r() < 0.55) clumps.push({ c: nodes[i].p.clone().add(V((r() - 0.5) * 0.3 * S, 0.12 * S, (r() - 0.5) * 0.3 * S)), rad: (0.5 + r() * 0.5) * S * (o.clump ?? 1) });
  }
  branch(V(0, -0.2, 0), V(0.1, 1, 0.06).normalize(), (o.trunk ?? 2.5) * S, 0.3 * S, 0);
  // (the crown's own round shape, for the light: each clump leans its normal out from the middle of the crown)
  const mid = V(); clumps.forEach(c => mid.add(c.c)); mid.multiplyScalar(1 / Math.max(1, clumps.length)); mid.y -= 0.8 * S;
  return { tubes, clumps, mid };
}

// ---------------------------------------------------------------------------------------------- cosmos flowers
const COS_VS = COMMON + /* glsl */`
attribute vec4 iA, iB; varying vec2 vUv; varying float vD, vK, vV; varying vec3 vVd, vCol; uniform vec3 uCs[5];
varying float vChar, vAge, vGem;
void main(){
  vec2 w = iA.xz; float wa = windAt(w), H = iA.w;
  // (Alki's fire: they burn right out, stems blackened and bowed; the regrowth pops them open again)
  vec3 bu = burnAt(w); float green = step(0.34, bu.y), pop = smoothstep(0.4, 1.0, bu.y); vChar = bu.x * (1.0 - green); vAge = bu.z;
  float hsz = mix(1.0 - smoothstep(0.0, 0.36, bu.y), pop * (1.0 + 0.35 * sin(pop * 3.14159)), green);
  H *= mix(1.0, 0.78, vChar) * mix(1.0, 0.3 + 0.7 * smoothstep(0.32, 0.7, bu.y), green);
  vec2 bend = uWind * wa * 0.28 + vec2(sin(uT * 1.9 + iB.y * 20.0), cos(uT * 1.6 + iB.y * 13.0)) * 0.04 + vec2(cos(iB.w), sin(iB.w)) * 0.08;
  if (uBedX.z > 0.0) { vec2 bo; float bs = bedSd(w, bo), e = uBedX.z * (1.0 - smoothstep(0.0, 0.4, bs)); bend = mix(bend, bo * 0.9, e); H *= (1.0 - 0.55 * e) * (1.0 - uBedX.z * step(bs, 0.02)); }
  bend += vec2(cos(iB.y * 40.0), sin(iB.y * 40.0)) * 0.3 * vChar;
  { vec2 wq = wldAt2(w); float gy = wGy(wq.x), ws = wWs(wq.x); vGem = step(0.5 + 0.45 * fract(iB.y * 5.3), gy);
    hsz *= (1.0 + 0.2 * vGem + 0.5 * vGem * exp(-12.0 * max(gy - 0.5, 0.0))) * (1.0 - ws); H *= 1.0 - 0.85 * ws; }
  vec3 top = vec3(w.x + bend.x * H, iA.y + H, w.y + bend.y * H);
  vCol = uCs[int(iB.z)]; vV = iB.y;
  vec3 cr = normalize(cross(vec3(0.0, 1.0, 0.0), normalize(cameraPosition - top) + vec3(0.001))), up = normalize(cross(normalize(cameraPosition - top), cr));
  vec3 p; vUv = position.xy;
  if (position.z > 0.5) { float a = iB.y * 6.283 + uT * 0.2 * (iB.y - 0.5); vec2 q = vec2(cos(a) * position.x - sin(a) * position.y, sin(a) * position.x + cos(a) * position.y); p = top + (cr * q.x + up * q.y) * iB.x * hsz; vK = 1.0; }
  else { float y = position.y; p = mix(vec3(w.x, iA.y, w.y), top, y) + vec3(bend.x, 0.0, bend.y) * H * (y * y - y) * 0.5 + cr * position.x * (0.0035 + 0.002 * iB.x * 20.0); vK = 0.0; }
  vec4 wp = modelMatrix * vec4(p, 1.0); vVd = normalize(wp.xyz - cameraPosition); vD = length(wp.xyz - cameraPosition);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;
const COS_FS = COMMON + /* glsl */`
uniform vec3 uG2; varying vec2 vUv; varying float vD, vK, vV; varying vec3 vVd, vCol;
varying float vChar, vAge, vGem;
void main(){
  vec3 c;
  if (vK > 0.5 && vGem > 0.5) {   // (step 10: a rhinestone)
    vec3 gc = vV < 0.34 ? sl(vec3(1.0, 0.35, 0.7)) : vV < 0.52 ? sl(vec3(0.72, 0.92, 1.0)) : vV < 0.7 ? sl(vec3(1.0, 0.82, 0.38)) : vV < 0.86 ? sl(vec3(0.85, 0.6, 1.0)) : vec3(0.95);
    vec4 g = gemPaint(vUv, step(0.5, fract(vV * 7.3)), gc, vV, vVd); if (g.a < 0.5) discard;
    c = g.rgb * 0.6 * (uSky * 0.7 + uSunC * 0.75) + sl(vec3(1.0, 0.8, 0.92)) * discoSpeck(cameraPosition + vVd * vD) * 0.7;
  } else if (vK > 0.5) {
    vec2 q = vUv; float r = length(q), a = atan(q.y, q.x), pa = a * 4.0 / 3.14159;   // (8 petals)
    float f = fract(pa + 0.5) - 0.5, lobe = 1.0 - f * f * 2.2, notch = 0.12 * pow(max(cos(f * 6.283 * 3.0), 0.0), 8.0) * smoothstep(0.7, 1.0, r);
    float edge = 0.95 * lobe - notch;
    // (burning out: each petal eaten from its tip by a ragged glowing edge, until only the black hub is left)
    float eat = vChar * (1.25 + 0.35 * vn(vec2(floor(pa + 0.5) * 7.3 + vV * 40.0, r * 5.0)));
    edge = mix(edge, 0.17, clamp(eat, 0.0, 1.0));
    if (r > edge || (r > 0.2 && abs(f) > 0.46)) discard;
    float crease = 1.0 - 0.18 * (1.0 - smoothstep(0.0, 0.08, abs(f))) * smoothstep(0.25, 0.8, r);
    vec3 pc = vCol * (0.78 + 0.32 * r) * crease, hub = mix(vec3(1.0, 0.82, 0.2), vec3(0.85, 0.42, 0.08), smoothstep(0.05, 0.16, r));
    c = mix(pc, hub, 1.0 - smoothstep(0.15, 0.19, r));
    c = mix(c, c * vec3(0.92, 0.55, 0.72), (1.0 - smoothstep(0.18, 0.34, r)) * 0.5 * step(0.19, r));   // (the darker ring round the middle)
    c *= uSky * 0.58 + uSunC * 0.7;
    c += vCol * uSunC * pow(max(dot(vVd, uSun), 0.0), 3.0) * 0.8;   // (backlit: the petals glow)
    if (vChar > 0.001) { float sm = smoulder(vAge), rim = smoothstep(edge - 0.16, edge - 0.01, r) * step(0.19, edge);
      vec3 cb = COAL * (uSky * 1.5 + 0.35) + mix(EMBER, EMBER_HOT, rim * 0.4) * rim * rim * sm * (0.8 + 0.4 * sin(uT * 3.2 * (1.0 - 0.55 * uFire.z) + vV * 60.0));
      c = mix(c, cb, smoothstep(0.0, 0.6, vChar)); }
  } else { c = uG2 * 0.55 * (uSky * 0.8 + uSunC * 0.6) + uSunC * pow(max(dot(vVd, uSun), 0.0), 4.0) * 0.12; c = mix(c, COAL * (uSky + 0.3), vChar); }
  gl_FragColor = vec4(fogMix(c, vD, vVd), 1.0);
}`;
function cosmosGeo() {
  const g = new THREE.BufferGeometry(), p = [], idx = [];
  for (let i = 0; i <= 5; i++) { const y = i / 5; p.push(-1, y, 0, 1, y, 0); } for (let i = 0; i < 5; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const o = p.length / 3; p.push(-1, -1, 1, 1, -1, 1, -1, 1, 1, 1, 1, 1); idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx); return g;
}

// ---------------------------------------------------------------------------------------------- petals in the air
const PET_VS = COMMON + /* glsl */`
attribute vec4 iA, iB; uniform vec3 uCam, uBox, uOrg; uniform float uFall; varying vec2 vUv; varying vec3 vN, vW; varying float vV;
mat3 rotA(vec3 a, float t){ float c = cos(t), s = sin(t), k = 1.0 - c; return mat3(c + a.x*a.x*k, a.y*a.x*k + a.z*s, a.z*a.x*k - a.y*s, a.x*a.y*k - a.z*s, c + a.y*a.y*k, a.z*a.y*k + a.x*s, a.x*a.z*k + a.y*s, a.y*a.z*k - a.x*s, c + a.z*a.z*k); }
void main(){
  vec3 c = iA.xyz; float sp = 0.7 + 0.6 * iB.w;
  c.xz += uWind * uT * 0.55 * sp + vec2(sin(uT * 0.6 + iB.x * 6.0), cos(uT * 0.45 + iB.x * 4.0)) * 0.5;
  c.y -= uT * uFall * sp;
  vec3 ctr = uFall > 0.0 && uOrg.y < 0.5 ? vec3(uCam.x, 0.0, uCam.z) : uOrg;
  c = ctr + mod(c - ctr + uBox * 0.5, uBox) - uBox * 0.5; c.y = (uOrg.y < 0.5 ? 0.05 : uOrg.y - uBox.y * 0.5) + mod(c.y, uBox.y);
  vec3 ax = normalize(vec3(sin(iB.x * 7.1), cos(iB.x * 3.3) + 0.3, sin(iB.x * 5.7))); mat3 R = rotA(ax, uT * (1.3 + 2.6 * iB.y) + iB.x * 10.0);
  vec3 p = c + R * vec3(position.x * 0.62, position.y, 0.0) * iA.w;
  vN = R * vec3(0.0, 0.0, 1.0); vUv = position.xy; vW = p; vV = iB.z;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}`;
const PET_FS = COMMON + /* glsl */`
uniform vec3 uPk1, uPk3; varying vec2 vUv; varying vec3 vN, vW; varying float vV;
void main(){
  vec2 q = vUv; float e = q.x * q.x / 0.42 + (q.y + 0.08) * (q.y + 0.08) / 0.92; if (e > 1.0) discard;
  if (q.y > 0.62 && abs(q.x) < (q.y - 0.62) * 0.55) discard;   // (the little notch at the tip)
  vec3 vd = normalize(vW - cameraPosition); float d = length(vW - cameraPosition);
  vec3 alb = mix(uPk1, uPk3, vV * 0.7 + 0.3 * (1.0 - e));
  float ndl = abs(dot(vN, uSun)), back = pow(max(dot(vd, uSun), 0.0), 3.0);
  vec3 c = alb * (uSky * 0.6 + uSunC * (0.25 + 0.6 * ndl)) + uSunC * vec3(1.0, 0.75, 0.8) * back * 0.9;
  if (uWld.z >= 0.0) { float k = wldAt2(vW.xz).x; if (wWs(k) > 0.3 + 0.6 * vV) discard;
    c = mix(c, mix(sl(vec3(1.0, 0.3, 0.65)), sl(vec3(1.0, 0.82, 0.4)), step(0.7, vV)) * 0.5 * (uSky * 0.6 + uSunC * (0.3 + 0.7 * ndl)) + vec3(1.5, 1.3, 1.2) * pow(ndl, 24.0), wGy(k)); }
  // (Alki's fire: the drifting petals burn - curled dark with a glowing rim, some of them a live ember all through)
  if (uFire.x > 0.001) {
    float k = uFire.x * smoothstep(0.1, 0.6, burnAt(vW.xz).x + 0.35 * step(0.0, uBurn.z)), hot = step(0.72, vV), fl = 0.6 + 0.4 * sin(uT * 4.0 * (1.0 - 0.55 * uFire.z) + vV * 70.0);
    vec3 cb = mix(vec3(0.05, 0.012, 0.012) * (uSky + 0.3) + EMBER * smoothstep(0.55, 0.95, e) * fl * 1.5, mix(EMBER, EMBER_HOT, 1.0 - e) * fl * 1.2, hot);
    c = mix(c, cb, k);
  }
  gl_FragColor = vec4(fogMix(c, d, vd), 1.0);
}`;

// ---------------------------------------------------------------------------------------------- the far scenery (lit solids)
const SOL_VS = /* glsl */`
attribute vec3 aCol; attribute float aBase, aDel; uniform float uRise, uT, uSink; varying vec3 vW, vN, vC; varying float vH, vE;
void main(){
  vec4 wp = modelMatrix * vec4(position, 1.0); float k = clamp((uRise * 1.7 - aDel) / 0.7, 0.0, 1.0) * (1.0 - clamp(uSink * 1.6 - aDel * 0.6, 0.0, 1.0)), x = k - 1.0, e = x * x * (2.4 * x + 1.4) + 1.0;
  vH = wp.y - aBase; wp.y = aBase + vH * e; vW = wp.xyz; vN = normalize(mat3(modelMatrix) * normal); vC = aCol; vE = step(1.5, aCol.r + aCol.g + aCol.b) * step(2.9, aCol.r + aCol.g + aCol.b);
  gl_Position = projectionMatrix * viewMatrix * wp; }`;
const SOL_FS = COMMON + /* glsl */`
uniform float uHaze, uGlowK, uTF; varying vec3 vW, vN, vC; varying float vH, vE;
void main(){
  vec3 vd = normalize(vW - cameraPosition); float d = length(vW - cameraPosition);
  float ndl = max(dot(vN, uSun), 0.0), up = vN.y * 0.5 + 0.5;
  vec3 c = vC * (uSky * (0.55 + 0.4 * up) + uSunC * ndl * 0.75);
  c += uSunC * pow(1.0 - max(dot(vN, -vd), 0.0), 3.0) * pow(max(dot(vd, uSun), 0.0), 2.0) * 0.5;
  c += vC * vE * uGlowK * (1.0 - uTF);   // (glowing parts: the ring's inner edge, the spire tips)
  // (Alki's fire: the far trees scorched; the town dark against its own fires - windows lit orange, flickering, the
  // streets glowing up its walls)
  if (uFire.x > 0.001 || uBurn.z >= 0.0) { vec3 bu = burnAt(vW.xz); float k = bu.x * (1.0 - smoothstep(0.3, 0.85, bu.y)) * (1.0 - step(0.5, uTF));
    c = mix(c, vC * 0.12 * (uSky + 0.2) + EMBER * smoulder(bu.z) * step(0.7, vn(vW.xz * 0.9 + vW.y)) * 0.6, k * 0.9); }
  if (uTF > 0.001) { vec2 g = vec2(dot(vW.xz, vec2(0.7, 0.7)) * 0.55, vW.y * 0.42); float wnd = step(0.62, hs(floor(g))) * step(0.2, fract(g.x)) * step(0.25, fract(g.y));
    float fl = 0.55 + 0.45 * sin(uT * 5.0 + hs(floor(g)) * 40.0);
    c = mix(c, c * 0.18, uTF) + (EMBER * wnd * fl * 0.9 + FIREL * 1.6 * exp(-max(vH, 0.0) * 0.09)) * uTF; }
  float k = 1.0 - exp(-max(d - 6.0, 0.0) * 0.0042 * uHaze); float sg = max(dot(vd, uSun), 0.0);
  vec3 fc = uFogC + uSunC * (0.22 * pow(sg, 3.0) + 0.55 * pow(sg, 12.0));
  c = mix(c, fc, clamp(k, 0.0, 0.9)); c = mix(c, fc, (1.0 - smoothstep(0.0, 14.0, vH)) * 0.35);   // (mist round the feet)
  if (uWk.y > 0.001 && uWk.x < 1.5) c = mix(c, c * vec3(0.75, 0.45, 0.95) + sl(vec3(0.6, 0.12, 0.42)) * 0.25, uWk.y * 0.8);   // (step 10: far hills under the club light)
  gl_FragColor = vec4(c, 1.0);
}`;
// a merged mesh of lit solids, each piece with its own colour, ground height and grow-in delay
function solids() {
  const pos = [], nrm = [], col = [], base = [], del = [];
  const S = { add(geo, M, hex, b = 0, dl = 0) { const g = geo.index ? geo.toNonIndexed() : geo.clone(); g.applyMatrix4(M); const p = g.attributes.position.array, n = g.attributes.normal.array, c = typeof hex === 'number' || typeof hex === 'string' ? lin(hex) : hex;
      for (let i = 0; i < p.length; i++) { pos.push(p[i]); nrm.push(n[i]); } for (let i = 0; i < p.length / 3; i++) { col.push(c.r, c.g, c.b); base.push(b); del.push(dl); } },
    geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); g.setAttribute('aCol', new THREE.Float32BufferAttribute(col, 3));
      g.setAttribute('aBase', new THREE.Float32BufferAttribute(base, 1)); g.setAttribute('aDel', new THREE.Float32BufferAttribute(del, 1)); g.computeBoundingSphere(); return g; } };
  return S;
}
const M4 = (x, y, z, ry = 0, sx = 1, sy = 1, sz = 1, rx = 0) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, 0, 'YXZ')), V(sx, sy, sz));
// the dreamy town: slim pastel towers with pointed spires, round domes, a tall middle tower, arches between them and a
// great ring floating over the middle (centre, the way it faces the viewer, seed); 'rise' = grows up out of the ground
export function buildTown(meadow, centre, toward, o = {}) {
  const U = meadow.U, r = rng(o.seed || 5), S = solids(), d = V(toward.x - centre.x, 0, toward.z - centre.z).normalize(), s = V(d.z, 0, -d.x), sc = o.scale || 1;
  const at = (lat, dep) => V(centre.x, 0, centre.z).addScaledVector(s, lat * sc).addScaledVector(d, -dep * sc);
  const cyl = new THREE.CylinderGeometry(0.5, 0.5, 1, 16), cone = new THREE.ConeGeometry(0.5, 1, 16), sph = new THREE.SphereGeometry(0.5, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), box = new THREE.BoxGeometry(1, 1, 1);
  const WALL = ['#fbefff', '#f3e3ff', '#ffe9f3', '#ece6ff', '#fff4fb'], ROOF = ['#ff8cc6', '#b892ff', '#ff6fae', '#9f86ff', '#ffb0d6'], GOLD = '#ffe9a6';
  const tower = (lat, dep, h, w, dl) => { const c = at(lat, dep), gy = meadow.groundH(c.x, c.z) - 3, wc = WALL[Math.floor(r() * 5)], rc = ROOF[Math.floor(r() * 5)];
    S.add(cyl, M4(c.x, gy + h / 2, c.z, 0, w, h, w), wc, gy, dl);
    S.add(cyl, M4(c.x, gy + h * 0.82, c.z, 0, w * 1.18, h * 0.04, w * 1.18), rc, gy, dl);   // (a balcony band)
    const kind = r();
    if (kind < 0.62) { const sh = w * (2.2 + r() * 2.5); S.add(cone, M4(c.x, gy + h + sh / 2, c.z, 0, w * 1.25, sh, w * 1.25), rc, gy, dl); S.add(cyl, M4(c.x, gy + h + sh + 2.5 * sc, c.z, 0, 0.35 * sc, 5 * sc, 0.35 * sc), '#fffdf6', gy, dl); }
    else if (kind < 0.85) { S.add(sph, M4(c.x, gy + h, c.z, 0, w * 1.3, w * 1.1, w * 1.3), rc, gy, dl); S.add(cone, M4(c.x, gy + h + w * 0.55 + 2 * sc, c.z, 0, 0.9 * sc, 4 * sc, 0.9 * sc), GOLD, gy, dl); }
    else { S.add(box, M4(c.x, gy + h + w * 0.3, c.z, r() * 3, w * 1.1, w * 0.6, w * 1.1), rc, gy, dl); }
    return [c, gy, h]; };
  const T = [];
  for (let i = 0; i < (o.n || 34); i++) { const lat = (r() * 2 - 1) * 70 * (0.3 + 0.7 * r()), dep = -18 + r() * 60, mid = Math.exp(-(lat * lat) / (2 * 30 * 30));
    T.push(tower(lat, dep, (12 + 30 * mid * (0.5 + r())) * sc, (3 + 4 * r()) * sc, Math.min(1, Math.abs(lat) / 80 + r() * 0.25))); }
  // (the tall middle tower and its needle spire)
  { const c = at(-4, 12), gy = meadow.groundH(c.x, c.z) - 3; S.add(cyl, M4(c.x, gy + 38 * sc, c.z, 0, 9 * sc, 76 * sc, 9 * sc), '#fff3fb', gy, 0.04); S.add(sph, M4(c.x, gy + 76 * sc, c.z, 0, 12 * sc, 9 * sc, 12 * sc), '#c7a8ff', gy, 0.04);
    S.add(cone, M4(c.x, gy + 94 * sc, c.z, 0, 4 * sc, 34 * sc, 4 * sc), '#ff9ccd', gy, 0.04); S.add(cyl, M4(c.x, gy + 116 * sc, c.z, 0, 0.6 * sc, 12 * sc, 0.6 * sc), '#ffffff', gy, 0.04); }
  // (round halls with domes)
  for (const [lat, dep, w] of [[24, 4, 26], [-30, 16, 20], [48, 26, 16]]) { const c = at(lat, dep), gy = meadow.groundH(c.x, c.z) - 3; S.add(cyl, M4(c.x, gy + 7 * sc, c.z, 0, w * sc, 14 * sc, w * sc), '#f8ecff', gy, 0.3); S.add(sph, M4(c.x, gy + 14 * sc, c.z, 0, w * 1.02 * sc, w * 0.8 * sc, w * 1.02 * sc), '#ffb3d9', gy, 0.3); }
  // (arches between towers)
  const arch = new THREE.TorusGeometry(1, 0.06, 8, 24, Math.PI);
  for (let i = 0; i < 5; i++) { const a = T[i * 3]?.[0], b = T[i * 3 + 1]?.[0]; if (!a || !b) continue; const m = a.clone().add(b).multiplyScalar(0.5), L = a.distanceTo(b) / 2, gy = meadow.groundH(m.x, m.z) - 3;
    S.add(arch, M4(m.x, gy + 10 * sc, m.z, Math.atan2(b.x - a.x, b.z - a.z) + Math.PI / 2, L, L * 0.8, L * 0.6), '#fff6fc', gy, 0.5); }
  // (the great ring floating over the town, tipped toward the viewer, a glowing inner rim)
  const rc = at(2, 10), rgy = meadow.groundH(rc.x, rc.z) - 3, RY = Math.atan2(d.x, d.z), ring = new THREE.Group();
  { const R = 46 * sc, g1 = new THREE.TorusGeometry(R, 2.4 * sc, 12, 96), g2 = new THREE.TorusGeometry(R - 2.3 * sc, 0.8 * sc, 8, 96), g3 = new THREE.TorusGeometry(R + 2.6 * sc, 0.6 * sc, 8, 96);
    const R4 = new THREE.Matrix4().makeRotationX(Math.PI / 2 - 0.36);
    for (const [g, c] of [[g1, '#f4dcff'], [g2, '#ffffff'], [g3, '#ffa8d8']]) S.add(g, new THREE.Matrix4().compose(V(rc.x, rgy + 62 * sc, rc.z), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), RY), V(1, 1, 1)).multiply(R4), c, rgy + 40 * sc, 0.75);
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, P = V(Math.cos(a) * R, 0, Math.sin(a) * R).applyMatrix4(R4).applyAxisAngle(V(0, 1, 0), RY);
      S.add(new THREE.SphereGeometry(1.8 * sc, 10, 8), M4(rc.x + P.x, rgy + 62 * sc + P.y, rc.z + P.z), '#ffffff', rgy + 40 * sc, 0.8); } }
  const mat = new THREE.ShaderMaterial({ uniforms: { ...U, uSink: { value: 0 }, uRise: { value: o.rise ? 0 : 1 }, uHaze: { value: o.haze ?? 0.62 }, uGlowK: { value: 0.55 }, uTF: { value: 0 } }, vertexShader: SOL_VS, fragmentShader: SOL_FS });
  const mesh = new THREE.Mesh(S.geo(), mat); mesh.frustumCulled = false;
  const group = new THREE.Group(); group.add(mesh); ring.position.copy(rc);
  return { group, mat, mesh, frame(t, k) { mat.uniforms.uRise.value = k; group.visible = k > 0.001; } };
}
// a cliff of pale rock on a hill with a waterfall pouring off its face, foam and mist at its foot
const FALLW_VS = /* glsl */`varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 wp = modelMatrix * vec4(position, 1.0); vW = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`;
const FALLW_FS = COMMON + /* glsl */`
varying vec2 vUv; varying vec3 vW;
void main(){
  vec3 vd = normalize(vW - cameraPosition); float d = length(vW - cameraPosition);
  float x = vUv.x, y = vUv.y, w = smoothstep(0.0, 0.18, x) * smoothstep(1.0, 0.82, x);
  float s1 = vn(vec2(x * 22.0, y * 3.0 + uT * 1.6)), s2 = vn(vec2(x * 47.0 + 3.0, y * 6.0 + uT * 2.7));
  float a = w * (0.55 + 0.45 * s1) + (1.0 - smoothstep(0.0, 0.14, y)) * 0.8; if (a < 0.42) discard;
  vec3 c = mix(vec3(0.62, 0.78, 0.95), vec3(1.0, 0.98, 1.0), smoothstep(0.4, 0.85, s1 * 0.6 + s2 * 0.4));
  c = mix(c, vec3(1.0), 1.0 - smoothstep(0.0, 0.16, y));
  c *= uSky * 0.8 + uSunC * 0.45; c += uSunC * pow(max(dot(vd, uSun), 0.0), 3.0) * 0.4;
  float k = 1.0 - exp(-max(d - 6.0, 0.0) * 0.0042 * 0.8); c = mix(c, uFogC + uSunC * 0.12, clamp(k, 0.0, 0.85));
  gl_FragColor = vec4(c, 1.0);
}`;
const MIST_FS = /* glsl */`uniform float uT, uA; uniform vec3 uFogC, uSunC; varying vec2 vUv; varying vec3 vW;
float hs(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hs(i), hs(i + vec2(1.0, 0.0)), f.x), mix(hs(i + vec2(0.0, 1.0)), hs(i + vec2(1.0, 1.0)), f.x), f.y); }
void main(){ vec2 q = vUv * 2.0 - 1.0; float r = length(q * vec2(1.0, 1.6)), n = vn(vUv * 4.0 + vec2(uT * 0.15, -uT * 0.25)); float a = (1.0 - smoothstep(0.2, 1.0, r)) * (0.55 + 0.45 * n) * uA;
  gl_FragColor = vec4((uFogC * 0.5 + vec3(0.55) + uSunC * 0.1) * a, a); }`;
export function buildFall(meadow, at, face, o = {}) {
  const U = meadow.U, S = solids(), r = rng(o.seed || 3), sc = o.scale || 1;
  const gy = meadow.groundH(at.x, at.z) - 2, H = 30 * sc, R = 22 * sc;
  // (the cliff: a lumpy round block, flat on top, its face toward the viewer)
  { const g = new THREE.CylinderGeometry(R * 0.86, R, H, 28, 8, false); const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), rr = Math.hypot(x, z); if (rr < 1) continue;
      const k = 1 + 0.08 * Math.sin(a * 7 + y * 0.3) + 0.05 * Math.sin(a * 17 + y * 0.9) + 0.04 * (r() - 0.5); p.setXYZ(i, x * k, y + (y > H / 2 - 0.1 ? 0 : 0.6 * Math.sin(a * 5) * sc), z * k); }
    g.computeVertexNormals(); S.add(g, M4(at.x, gy + H / 2, at.z, face), '#7a6a88', gy, 0.2); }
  S.add(new THREE.CylinderGeometry(R * 0.9, R * 0.86, 2.4 * sc, 28), M4(at.x, gy + H + 0.6 * sc, at.z, face), '#6fae4c', gy, 0.2);   // (grass on top)
  S.add(new THREE.CylinderGeometry(R * 1.3, R * 1.6, 6 * sc, 24), M4(at.x, gy + 1, at.z, face), '#7fae58', gy, 0.2);   // (the slope at its foot)
  // (a few blossom-pink bushes on the top edge)
  for (let i = 0; i < 9; i++) { const a = face + (r() - 0.5) * 2.4, rr = R * (0.55 + 0.3 * r()); S.add(new THREE.IcosahedronGeometry(1, 1), M4(at.x + Math.sin(a) * rr, gy + H + 2.5 * sc, at.z + Math.cos(a) * rr, 0, (3 + 3 * r()) * sc, (2.4 + 2 * r()) * sc, (3 + 3 * r()) * sc), i % 3 ? '#5e9c48' : '#ffadd2', gy, 0.2); }
  const mat = new THREE.ShaderMaterial({ uniforms: { ...U, uSink: { value: 0 }, uRise: { value: 1 }, uHaze: { value: 0.55 }, uGlowK: { value: 0 } }, vertexShader: SOL_VS, fragmentShader: SOL_FS });
  const group = new THREE.Group(), rock = new THREE.Mesh(S.geo(), mat); rock.frustumCulled = false; group.add(rock);
  // (the water: a sheet down the face toward the viewer, and the foam / mist at the foot)
  const fw = new THREE.Mesh(new THREE.PlaneGeometry(9 * sc, H + 2 * sc), new THREE.ShaderMaterial({ uniforms: U, vertexShader: FALLW_VS, fragmentShader: FALLW_FS, side: THREE.DoubleSide }));
  const fd = V(Math.sin(face), 0, Math.cos(face)); fw.position.set(at.x + fd.x * (R * 0.93), gy + H / 2 + 1, at.z + fd.z * (R * 0.93)); fw.rotation.y = face; fw.rotation.x = -0.06; fw.frustumCulled = false; group.add(fw);
  const mist = new THREE.Mesh(new THREE.PlaneGeometry(20 * sc, 12 * sc), new THREE.ShaderMaterial({ uniforms: { uT: U.uT, uFogC: U.uFogC, uSunC: U.uSunC, uA: { value: 0.75 } }, vertexShader: FALLW_VS, fragmentShader: MIST_FS, transparent: true, depthWrite: false }));
  mist.position.set(at.x + fd.x * (R * 1.08), gy + 4 * sc, at.z + fd.z * (R * 1.08)); mist.rotation.y = face; mist.renderOrder = 3; group.add(mist);
  if (o.rise) mat.uniforms.uRise.value = 0;
  // (rising with WORLD's town: the rock grows up, then the water starts pouring)
  return { group, mat, frame(t, k) { mat.uniforms.uRise.value = k; const w = Math.max(0, Math.min(1, (k - 0.55) / 0.45)); fw.visible = mist.visible = w > 0.01; fw.scale.y = Math.max(0.01, w); fw.position.y = gy + H + 1 - (H + 2 * sc) * w / 2; },
    sink(k) { mat.uniforms.uSink.value = k; fw.visible = mist.visible = k < 0.25; } };
}

// ---------------------------------------------------------------------------------------------- it all
export function createScenery(meadow, opts = {}) {
  const U = meadow.U, scene = meadow.scene, groundH = meadow.groundH, group = new THREE.Group(); scene.add(group);
  const PK = { uPk1: { value: lin('#f58fc0') }, uPk2: { value: lin('#ffcfe5') }, uPk3: { value: lin('#fff6fa') } };
  const r = rng(77);
  // ---- the cherry trees (the big one, and smaller ones out in the field), their bark merged into one mesh and their
  // blossom cards into one instanced mesh
  const tubes = [], cards = []; let groves = null;
  function plant(x, z, s, seed, o = {}) {
    const T = growTree(seed, s, o), gy = groundH(x, z), rot = r() * 6.283, cs = Math.cos(rot), sn = Math.sin(rot);
    const tf = (p) => V(x + p.x * cs - p.z * sn, gy + p.y, z + p.x * sn + p.z * cs);
    for (const nodes of T.tubes) tubes.push(nodes.map(nd => ({ p: tf(nd.p), r: nd.r })));
    const mid = tf(T.mid), per = o.cards ?? 15, size = o.size ?? 1;
    for (const c of T.clumps) { const cc = tf(c.c);
      for (let k = 0; k < per; k++) { const u = V(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1); if (u.lengthSq() > 1) { k--; continue; }
        const p = cc.clone().addScaledVector(u, c.rad); p.y += 0.25 * c.rad * u.y;
        const n = p.clone().sub(cc).normalize().multiplyScalar(0.55).add(p.clone().sub(mid).normalize().multiplyScalar(0.45)).normalize();
        cards.push([p.x, p.y, p.z, (0.4 + r() * 0.32) * c.rad * 1.6 * size, n.x, n.y, n.z, r(), clamp(p.y / 7, 0.2, 1), r()]); } }
    return T;
  }
  plant(TREE.x, TREE.z, TREE.s, 11, { cards: 17, trunk: 1.55, rise: 0.3, rise2: 0.06, droop: 0.12, lk: 0.78 });   // (low and wide: its crown spreads over the top left of the menu picture)
  // (more blossom trees out in the field and on the near hills: one on the right of the menu picture like the reference)
  for (const [x, z, s, sd] of [[26, -34, 1.05, 21], [38, -58, 0.9, 22], [-30, -40, 1.1, 23], [-46, -18, 0.95, 24], [18, 28, 1.0, 25], [-22, 34, 1.0, 26], [52, 6, 1.15, 27], [-58, -70, 1.2, 28], [70, -88, 1.3, 29], [12, -62, 0.85, 30]])
    plant(x, z, s, sd, { cards: 9, size: 1.45, maxd: 2, clump: 1.35 });
  const bark = new THREE.Mesh(tubeGeo(tubes), new THREE.ShaderMaterial({ uniforms: U, vertexShader: BARK_VS, fragmentShader: BARK_FS })); group.add(bark);
  {
    const n = cards.length, A = new Float32Array(n * 4), B = new Float32Array(n * 4), C = new Float32Array(n * 4);
    cards.forEach((c, i) => { A.set([c[0], c[1], c[2], c[3]], i * 4); B.set([c[4], c[5], c[6], c[7]], i * 4); C.set([c[8], c[9], 0, 0], i * 4); });
    const q = new THREE.PlaneGeometry(2, 2), g = new THREE.InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.getAttribute('position'));
    g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(B, 4)); g.setAttribute('iC', new THREE.InstancedBufferAttribute(C, 4)); g.instanceCount = n; g.boundingSphere = new THREE.Sphere(V(0, 4, 0), 140);
    group.add(new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...U, ...PK }, vertexShader: BLOS_VS, fragmentShader: BLOS_FS, side: THREE.DoubleSide })));
  }
  // ---- round green trees in groves on the far hills (and a few blossom-pink ones among them)
  {
    const S = solids(), ico = new THREE.IcosahedronGeometry(1, 2);
    for (let i = 0; i < 260; i++) { const a = r() * 6.283, rad = 70 + Math.pow(r(), 0.8) * 230, x = Math.cos(a) * rad, z = Math.sin(a) * rad;
      if (Math.sin(a * 5 + 1.1) * Math.sin(a * 2.3 + rad * 0.02) < -0.1 && r() < 0.8) continue;   // (groves, not an even spread)
      const s = (1.6 + r() * 2.2) * (rad / 200 + 0.5), gy = groundH(x, z), pink = r() < 0.12;
      S.add(ico, M4(x, gy + s * 0.9, z, r() * 6, s, s * (1.0 + r() * 0.4), s), pink ? '#ffb6d8' : ['#3f7d36', '#4f8f3c', '#356f33'][i % 3], gy, 0);
      S.add(new THREE.CylinderGeometry(0.12, 0.18, 1, 6), M4(x, gy + s * 0.15, z, 0, s * 1.2, s * 0.6, s * 1.2), '#4a3530', gy, 0); }
    const m = new THREE.Mesh(S.geo(), new THREE.ShaderMaterial({ uniforms: { ...U, uSink: { value: 0 }, uRise: { value: 1 }, uHaze: { value: 0.5 }, uGlowK: { value: 0 } }, vertexShader: SOL_VS, fragmentShader: SOL_FS })); m.frustumCulled = false; group.add(m);
    groves = m;
  }
  // ---- the dreamy town on the horizon and the waterfall on the right
  const town = buildTown(meadow, TOWN, V(0, 0, 0), { seed: 5, haze: 0.34, scale: 0.4 }); group.add(town.group);
  const fall = buildFall(meadow, FALL, FALL.face, { scale: 0.62 }); group.add(fall.group);
  // ---- cosmos: a carpet of them through the field (in drifts), and tall ones right in front of the lenses
  const cosU = { ...U, uCs: { value: ['#ff7eb9', '#ffc0dd', '#fff5fa', '#e2449a', '#c79bff'].map(lin) } };
  const cosMat = new THREE.ShaderMaterial({ uniforms: cosU, vertexShader: COS_VS, fragmentShader: COS_FS, side: THREE.DoubleSide });
  function cosmos(list, bound) {
    const n = list.length, A = new Float32Array(n * 4), B = new Float32Array(n * 4);
    list.forEach((c, i) => { A.set([c[0], groundH(c[0], c[1]) - 0.01, c[1], c[2]], i * 4); B.set([c[3], r(), c[4], r() * 6.283], i * 4); });
    const geo = cosmosGeo(), g = new THREE.InstancedBufferGeometry(); g.index = geo.index; g.setAttribute('position', geo.getAttribute('position'));
    g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(B, 4)); g.instanceCount = n; g.boundingSphere = bound;
    const m = new THREE.Mesh(g, cosMat); scene.add(m); return m;
  }
  { const L = [], N = opts.cosmos ?? 1300;
    for (let i = 0; i < N * 3 && L.length < N; i++) { const rad = 1.2 + Math.pow(r(), 1.1) * 30, a = r() * 6.283, x = Math.cos(a) * rad, z = Math.sin(a) * rad;
      const dr = Math.sin(x * 0.31 + 1.0) * Math.sin(z * 0.27 + 2.2) + 0.45 * Math.sin(x * 0.9 - z * 0.7); if (dr < 0.2 || kept(x, z)) continue;
      const col = r() < 0.7 ? Math.floor((Math.sin(x * 0.17 - z * 0.13) * 0.5 + 0.5) * 3.99) : Math.floor(r() * 5);
      L.push([x, z, 0.38 + r() * 0.5, 0.032 + r() * 0.03, Math.min(col, 4)]); }
    cosmos(L, new THREE.Sphere(V(0, 0, 0), 34)); }
  // (the lens cosmos: tall heads rising into the bottom corners of a shot, big and soft in the blur)
  function lensCosmos(spots) { return cosmos(spots.map(([x, z, h]) => [x, z, h, 0.05 + r() * 0.035, Math.floor(r() * 5)]), new THREE.Sphere(V(spots[0][0], 0, spots[0][1]), 40)); }
  // ---- petals: drifting round wherever the lens is, and falling out of the big tree
  const petU = { ...U, ...PK, uCam: { value: V() }, uBox: { value: V(26, 7, 26) }, uOrg: { value: V(0, 0, 0) }, uFall: { value: 0.32 } };
  function petals(n, box, org, sz) {
    const A = new Float32Array(n * 4), B = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { A.set([(r() - 0.5) * box.x, r() * box.y, (r() - 0.5) * box.z, sz * (0.75 + r() * 0.5)], i * 4); B.set([r(), r(), r(), r()], i * 4); }
    const q = new THREE.PlaneGeometry(2, 2), g = new THREE.InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.getAttribute('position'));
    g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(B, 4)); g.instanceCount = n;
    const u = { ...petU, uBox: { value: box }, uOrg: { value: org } }; u.uCam = petU.uCam;
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, vertexShader: PET_VS, fragmentShader: PET_FS, side: THREE.DoubleSide })); m.frustumCulled = false; scene.add(m); return m;
  }
  petals(opts.petals ?? 900, V(26, 7, 26), V(0, 0, 0), 0.011);
  petals(420, V(12, 7.5, 12), V(TREE.x, groundH(TREE.x, TREE.z) + 4.2, TREE.z), 0.013);
  function update(t, dt, cam) { if (cam) petU.uCam.value.copy(cam.position); }
  return { group, update, lensCosmos, town, fall, cosMat, get groves() { return groves; } };
}
