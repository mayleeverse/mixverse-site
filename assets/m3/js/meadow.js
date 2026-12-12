// Copied unchanged from the game (js/menu3d) for the website, except where marked "(website".
// The menu meadow: an open field of long wild grass in the middle of nowhere, under a soft afternoon sky. The grass
// rolls in the wind in big waves with each blade fluttering on top, the low sun shines through the blade tips, tall seed
// stalks stand up out of the lawn (they drift past the lens as soft foreground), little pastel flowers dot it, and
// round bokeh orbs and pollen float in the air. Everything that moves is moved on the graphics card from one clock.
// The grass near the middle is dense and drawn in slices round the middle, so only the slices in view are drawn.
import * as THREE from 'three';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const sm = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

// the lie of the land: flat round the middle (where the menus happen), then soft rolling rises out to far hills
export function groundH(x, z) {
  const r = Math.hypot(x, z), a = Math.atan2(z, x);
  const near = 0.18 * Math.sin(x * 0.21 + 0.7) * Math.sin(z * 0.17 + 1.9) + 0.1 * Math.sin(x * 0.53 - z * 0.41);
  const roll = 2.2 * Math.sin(x * 0.034 + 1.3) * Math.sin(z * 0.029 + 0.4) + 1.3 * Math.sin(x * 0.061 - z * 0.047 + 2.0);
  const far = 7 + 6 * Math.sin(a * 3 + 0.8) + 4 * Math.sin(a * 7 + 2.1) + 2.5 * Math.sin(a * 13);
  // (soft rolling hills in the middle distance, one behind another, so the horizon is layered like a real valley)
  const hills = 4.2 * Math.pow(0.5 + 0.5 * Math.sin(a * 2 + 0.9 + 0.4 * Math.sin(r * 0.02)), 2) + 3.0 * Math.pow(0.5 + 0.5 * Math.sin(a * 5 - 1.3 + r * 0.013), 2) + 1.5 * Math.sin(x * 0.045 + z * 0.03);
  return near * (1 - sm(10, 30, r)) + roll * sm(8, 45, r) + hills * sm(35, 110, r) + far * sm(110, 360, r);
}

export const SUN = V(-0.2, 0.118, -0.973).normalize();   // (golden hour: the sun low behind her, top left of the menu picture, just over the hills)

export const COMMON = /* glsl */`
uniform float uT, uGust; uniform vec2 uWind; uniform vec3 uSun, uSunC, uSky, uFogC; uniform vec4 uPress;
uniform vec4 uBed, uBedX;   // (the settings sheet's bed: centre x z, half width, half depth; its x axis on the ground, how hard it presses)
float hs(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hs(i), hs(i + vec2(1.0, 0.0)), f.x), mix(hs(i + vec2(0.0, 1.0)), hs(i + vec2(1.0, 1.0)), f.x), f.y); }
// (the wind: long waves rolling across the field, gusts drifting through them, a quicker ripple on top)
float windAt(vec2 w){ vec2 wd = normalize(uWind + 1e-4); float wave = 0.5 + 0.5 * sin(uT * 1.7 - dot(w, wd) * 0.42); float g = vn(w * 0.05 - wd * uT * 0.7);
  float rp = sin(uT * 3.1 - dot(w, wd) * 1.6 + vn(w * 0.3) * 5.0); return (0.25 + 0.75 * wave * wave) * (0.35 + 0.9 * g) * (1.0 + 0.25 * rp) * uGust; }
// (signed distance from w to the sheet's bed, negative under it, and the way out from under it at the nearest edge)
float bedSd(vec2 w, out vec2 o){ vec2 d = w - uBed.xy, u = uBedX.xy, v = vec2(-u.y, u.x); vec2 l = vec2(dot(d, u), dot(d, v)), q = abs(l) - uBed.zw;
  o = q.x > q.y ? u * sign(l.x) : v * sign(l.y); return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0); }
vec3 fogMix(vec3 c, float d, vec3 vd){ float k = 1.0 - exp(-max(d - 8.0, 0.0) * 0.003); float sg = max(dot(vd, uSun), 0.0); vec3 fc = uFogC + uSunC * (0.08 * pow(sg, 4.0) + 0.3 * pow(sg, 28.0)); return mix(c, fc, clamp(k, 0.0, 0.88)); }
// (step 8, Alki's fire - js/menu3d/fire.js drives these; off while uBurn.z < 0, so nothing changes for anyone else)
// uBurn: centre x z, seconds since it caught (-1: none), seconds since the meadow began to grow back (-1: none)
// uFire: heat 0..1, ash blown away 0..1, calm (Reduce Motion: 1), seconds since it caught
uniform vec4 uBurn, uFire; uniform float uFlame;   // (uFire.x: the look's heat - sky, light, grade - rising over ~1 s; uFlame: the fire's own, up at once as it catches)
// the burn front reaches radius r at 1.6 s * (r / 180 m)^(1/2.4): a burst round her feet that races off across the field;
// the green comes back the same way, a little quicker
float burnT(float r){ return 1.6 * pow(max(r, 0.0) / 180.0, 0.41667); }
float growT(float r){ return 1.3 * pow(max(r, 0.0) / 60.0, 0.6); }
// x: char 0..1 (it works down from the tips over 0.6 s), y: the regrowth 0..1, z: seconds since the front passed here
// (negative: not yet). The front's edge is ragged: tongues of it run ahead, pockets lag behind
vec3 burnAt(vec2 w){
  if (uBurn.z < 0.0) return vec3(0.0, 0.0, -9.0);
  vec2 d = w - uBurn.xy; float r = length(d);
  float rb = r + (vn(w * 0.37 + 3.1) - 0.5) * (0.7 + r * 0.14) + (vn(w * 1.9 + 1.7) - 0.5) * 0.4;
  float age = rb > 165.0 ? -9.0 : uBurn.z - burnT(rb), g = 0.0;   // (it burns out to the far field; the hills beyond, and the menu's horizon, never catch)
  if (uBurn.w >= 0.0) { float rg = r + (vn(w * 0.45 + 9.7) - 0.5) * (0.6 + r * 0.1) + (vn(w * 2.3 + 4.0) - 0.5) * 0.35; g = clamp((uBurn.w - growT(rg)) / 0.55, 0.0, 1.0); }
  return vec3(clamp(age / 0.6, 0.0, 1.0), g, age);
}
// how hard it still smoulders here: hot right behind the front, settling to a low glow; all of it goes with the heat
float smoulder(float age){ return uFlame * (0.32 + 0.68 * exp(-max(age, 0.0) / 2.4)); }
// where the fire keeps going in patches and lines (fire.js plants its flames on the same field): 0..1
float fireField(vec2 w){ float a = sin(w.x * 0.29 + 1.3) * sin(w.y * 0.23 + 0.4) + 0.55 * sin(w.x * 0.11 - w.y * 0.13 + 2.2) + 0.3 * sin(w.x * 0.71 + w.y * 0.53);
  return smoothstep(0.35, 1.25, a); }
// glowing cracks: a network of thin lines (ridges of a noise) that crawls and pulses
float emberNet(vec2 p, float t){ p += (vec2(vn(p * 0.61 + 2.3), vn(p * 0.57 - 4.1)) - 0.5) * 2.4;   // (warped, so the cracks wander instead of ringing)
  float a = 1.0 - abs(vn(p + vec2(0.0, t * 0.05)) * 2.0 - 1.0), b = 1.0 - abs(vn(p * 2.3 + 5.1 - vec2(t * 0.04, 0.0)) * 2.0 - 1.0);
  float m = smoothstep(0.5, 0.78, vn(p * 0.37 + 11.0)), m2 = smoothstep(0.35, 0.7, vn(p * 1.3 - 3.0));   // (broken up: only here and there)
  return (pow(a, 22.0) * 0.9 * m + pow(b, 26.0) * 0.6 * m2) * (0.4 + 0.6 * m); }
const vec3 EMBER = vec3(2.7, 0.62, 0.09), EMBER_HOT = vec3(5.0, 2.6, 0.7), COAL = vec3(0.022, 0.018, 0.016), FIREL = vec3(1.0, 0.34, 0.07);
// (step 10: NEEZOO's gyaru world and CARSON's wild west - js/menu3d/worlds.js drives these; off while uWld.z < 0)
// uWld: centre x z, seconds since it began to come (-1: none), seconds since it began to leave (-1: none)
// uWk: which (1 gyaru, 2 west), its look 0..1 (sky, light), calm (Reduce Motion), the beat's pulse; uDisco: the ball, its turn
uniform vec4 uWld, uWk, uDisco;
vec3 sl(vec3 c){ return c * c * (c * 0.3 + 0.7); }   // (an sRGB colour, near enough in linear)
float wldT(float r){ return 1.25 * pow(clamp(r, 0.0, 380.0) / 180.0, 0.45); }
// x: how far it has turned here 0..1 (it runs out from their feet, ragged; leaving, the meadow comes back the same way),
// y: the wave right at the front
vec2 wldAt2(vec2 w){
  if (uWld.z < 0.0) return vec2(0.0);
  float r = length(w - uWld.xy), rb = r + (vn(w * 0.31 + 5.3) - 0.5) * (0.6 + r * 0.12) + (vn(w * 1.7 + 2.1) - 0.5) * 0.35;
  float d = uWld.z - wldT(rb), a = clamp(d / 0.3, 0.0, 1.0), band = exp(-d * d / 0.014) * (uWld.w < 0.0 ? 1.0 : 0.0);
  if (uWld.w >= 0.0) a *= 1.0 - clamp((uWld.w - growT(rb)) / 0.45, 0.0, 1.0);
  return vec2(a, band);
}
float wGy(float k){ return uWk.x > 0.5 && uWk.x < 1.5 ? k : 0.0; }
float wWs(float k){ return uWk.x > 1.5 ? k : 0.0; }
// the disco ball's mirror tiles throw specks of light over everything; they wheel round as it turns
float discoSpeck(vec3 p){
  vec3 d = normalize(p - uDisco.xyz); float c = cos(uDisco.w), s = sin(uDisco.w); d.xz = vec2(c * d.x - s * d.z, s * d.x + c * d.z);
  vec2 g = vec2(atan(d.z, d.x), acos(clamp(d.y, -1.0, 1.0))) * 64.0, id = floor(g), f = fract(g) - 0.5;
  float h = hs(id + 7.0); vec2 o = (vec2(hs(id + 1.3), hs(id + 4.1)) - 0.5) * 0.5;
  return step(0.6, h) * smoothstep(0.2, 0.07, length(f - o)) * (0.55 + 0.45 * sin(uT * (2.0 + h * 4.0) + h * 30.0));
}
// a rhinestone (heart or brilliant) painted on a card: rgb lit + mask
float dot2(vec2 v){ return dot(v, v); }
float sdHeart(vec2 p){ p.x = abs(p.x); if (p.y + p.x > 1.0) return sqrt(dot2(p - vec2(0.25, 0.75))) - 0.35355; return sqrt(min(dot2(p - vec2(0.0, 1.0)), dot2(p - 0.5 * max(p.x + p.y, 0.0)))) * sign(p.x - p.y); }
vec4 gemPaint(vec2 q, float heart, vec3 col, float seed, vec3 vd){
  float sd, ang = atan(q.y, q.x), r = length(q);
  if (heart > 0.5) sd = sdHeart(vec2(q.x * 0.95, q.y * 0.95 + 0.62)) * 0.9; else { vec2 a = abs(q); sd = max(a.x * 0.866 + a.y * 0.5, a.y) - 0.8; }
  if (sd > 0.0) return vec4(0.0);
  float ring = smoothstep(-0.16, -0.12, sd), sec = floor((ang + 3.14159) / 6.28318 * 8.0), inner = step(0.42, r);
  float fb = 0.55 + 0.45 * hs(vec2(sec + inner * 8.0, seed * 13.0));                 // (each facet its own brightness)
  vec3 c = col * mix(0.5 + 0.7 * fb, 1.2, 1.0 - inner) * (1.0 - 0.25 * ring) + vec3(1.0) * ring * 0.55;   // (table, facets, a bright girdle)
  float tw = pow(max(sin(uT * (2.2 + seed * 3.0) + seed * 40.0), 0.0), 18.0);
  c += vec3(1.6) * (exp(-abs(q.x) * 26.0) + exp(-abs(q.y) * 26.0)) * exp(-r * 2.5) * tw;   // (a star glint across it now and then)
  c += vec3(1.0) * pow(max(dot(normalize(vec3(q, 0.8)), -vd), 0.0), 30.0) * 0.6;
  return vec4(c, 1.0);
}
`;
// (the same field in JS, for planting the flames where the ground glows)
export function fireField(x, z) { const a = Math.sin(x * 0.29 + 1.3) * Math.sin(z * 0.23 + 0.4) + 0.55 * Math.sin(x * 0.11 - z * 0.13 + 2.2) + 0.3 * Math.sin(x * 0.71 + z * 0.53); return sm(0.35, 1.25, a); }
export const burnT = (r) => 1.6 * Math.pow(Math.max(r, 0) / 180, 0.41667), growT = (r) => 1.3 * Math.pow(Math.max(r, 0) / 60, 0.6);

// ---------------------------------------------------------------------------------------------- grass blades
function bladeGeo(N) {
  // (three verts across: the two edges and a raised midrib, so each blade is folded down its middle and catches light)
  const g = new THREE.BufferGeometry(), p = [], idx = [];
  for (let i = 0; i <= N; i++) { const y = i / N, w = 0.5 * Math.pow(1 - y, 0.75); p.push(-w, y, 0, 0, y, 1, w, y, 0); }
  for (let i = 0; i < N; i++) { const a = i * 3; idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4, a + 1, a + 4, a + 2, a + 2, a + 4, a + 5); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx); return g;
}
const BLADE_VS = COMMON + /* glsl */`
attribute vec4 iA, iB;   // root x, y, z, facing; height, width, own colour (0..1), stiffness
varying float vY, vV, vD, vWv, vSide; varying vec3 vN, vVd; varying vec2 vW;
varying float vChar, vAge, vGy, vWs, vBand;
void main(){
  float y = position.y; vec2 w = iA.xz; vW = w; vSide = position.x;
  vec2 dir = vec2(cos(iA.w), sin(iA.w));
  float wa = windAt(w); vWv = wa;
  // (Alki's fire: charred blades are shorter, curled over and stiff in the wind; the regrowth crumbles them to nothing,
  // then the green rises back out of the soil with a little spring)
  vec3 bu = burnAt(w); float crumble = smoothstep(0.0, 0.36, bu.y), rise = smoothstep(0.32, 1.0, bu.y), green = step(0.34, bu.y);
  vChar = bu.x * (1.0 - green); vAge = bu.z;
  float hk = mix(mix(1.0, 0.56 + 0.22 * fract(iB.z * 13.1), vChar) * (1.0 - crumble), rise * (1.0 + 0.14 * sin(rise * 3.14159)), green);
  wa *= 1.0 - 0.7 * vChar;
  // (step 10: the west - dry scrub in clumps with bare dirt between, short, stiff, curling out; gyaru - glitter blades
  // standing a touch straighter; the wave front ducks them as it passes)
  vec2 wq = wldAt2(w); vGy = wGy(wq.x); vWs = wWs(wq.x); vBand = wq.y;
  if (uWld.z >= 0.0) { float keep = step(0.66, vn(w * 1.15 + 3.0) + 0.3 * fract(iB.z * 7.9)); hk *= mix(1.0, keep * (0.4 + 0.35 * fract(iB.z * 5.1)), vWs) * (1.0 - 0.3 * vBand); wa *= 1.0 - 0.6 * vWs - 0.25 * vGy; }
  vec2 wd = normalize(uWind + 1e-4), side = vec2(-wd.y, wd.x);
  float fl = sin(uT * (2.6 + 2.0 * iB.z) + iB.z * 41.0 + w.x * 1.7 + w.y * 1.3), fl2 = sin(uT * (4.7 + 2.9 * iB.z) + iB.z * 17.0 - w.y * 2.1);
  vec2 flut = (wd * fl * 0.16 + side * fl2 * 0.11) * (0.35 + 0.65 * wa) * uGust;
  // (pressed aside round her feet)
  vec2 dp = w - uPress.xy; float pk = (1.0 - smoothstep(uPress.z * 0.4, uPress.z, length(dp))) * uPress.w;
  vec2 bend = (uWind * wa * 0.75 + flut * (1.0 - 0.8 * vChar)) * (1.15 - iB.w) + dir * (0.1 + 0.32 * fract(iB.z * 7.7) + 0.42 * vChar + 0.3 * vWs) + normalize(dp + 1e-4) * pk * 1.4;
  float H = iB.x * (1.0 - 0.45 * pk) * hk, yy = y * y;
  if (uBedX.z > 0.0) { vec2 bo; float bs = bedSd(w, bo), e = uBedX.z * (1.0 - smoothstep(0.0, 0.42 + 0.2 * fract(iB.z * 3.1), bs));
    bend = mix(bend, bend * 0.4 + bo * (0.8 + 0.6 * fract(iB.z * 5.3)), e); H *= (1.0 - 0.25 * e) * (1.0 - 0.96 * uBedX.z * step(bs, 0.0)); }
  float bw = iB.y * (1.0 + clamp((length(cameraPosition.xz - w) - 7.0) * 0.06, 0.0, 3.0));   // (wider far off, so a far blade still reads)
  vec3 p; p.xz = w + vec2(-dir.y, dir.x) * position.x * bw + dir * position.z * bw * 0.25 + bend * (yy * 0.7 + yy * y * 0.45) * H;
  p.y = iA.y + y * H * (1.0 - 0.35 * min(dot(bend, bend), 1.0) * yy);
  vec4 wp = modelMatrix * vec4(p, 1.0);
  vN = normalize(vec3(-dir.y, 0.35, dir.x) * sign(position.x + 1e-4) + vec3(0.0, 0.6, 0.0));
  vVd = normalize(wp.xyz - cameraPosition); vD = length(wp.xyz - cameraPosition);
  vY = y; vV = iB.z;
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;
const BLADE_FS = COMMON + /* glsl */`
uniform vec3 uG1, uG2, uG3, uStraw;
varying float vY, vV, vD, vWv, vSide; varying vec3 vN, vVd; varying vec2 vW;
varying float vChar, vAge, vGy, vWs, vBand;
void main(){
  float n = vn(vW * 0.07) * 0.6 + vn(vW * 0.31) * 0.4;
  vec3 alb = mix(uG1, uG2, smoothstep(0.3, 0.7, n));
  alb = mix(alb, uG3, smoothstep(0.55, 0.85, vn(vW * 0.023 + 3.1)) * 0.7);
  alb *= mix(vec3(0.86, 1.0, 0.92), vec3(1.08, 1.03, 0.82), vV);   // (every blade its own green, some cool, some warm)
  float dry = step(0.93, fract(vV * 7.31));                       // (a few have dried to straw)
  alb = mix(alb, uStraw * (0.85 + 0.3 * vV), dry * 0.6);
  vec3 tip = mix(alb * vec3(1.06, 1.12, 0.84), uStraw, 0.1);        // (sun-bleached tips)
  vec3 a = mix(alb * vec3(0.22, 0.3, 0.2), alb, smoothstep(0.0, 0.45, vY));
  a = mix(a, tip, smoothstep(0.5, 1.0, vY));
  a = mix(a, alb * 0.95, smoothstep(8.0, 30.0, vD) * 0.6);          // (far off the field settles into one even colour)
  float ndl = max(dot(vN, uSun) * 0.5 + 0.5, 0.0);
  float back = pow(max(dot(vVd, uSun), 0.0), 4.0) * vY * vY;         // (the low sun shines through the tips)
  float ao = mix(0.45, 1.0, smoothstep(0.0, 0.7, vY));
  vec3 c = a * (uSky * ao + uSunC * (0.25 + 0.75 * ndl) * ao);
  c += a * vec3(0.85, 1.0, 0.55) * uSunC * back * 0.95 + uSunC * vec3(0.9, 1.0, 0.5) * back * 0.04;
  c += a * uSunC * pow(1.0 - abs(dot(vN, -vVd)), 3.0) * 0.12 * vY;   // (a warm rim on every blade edge)
  c *= 1.0 + 0.28 * (vWv - 0.55) * vY;                              // (a pale sheen runs across the field with each gust)
  c *= 1.0 - 0.06 * step(vSide, 0.0);
  if (uFire.x > 0.001 || vChar > 0.001) {
    // the fire's light from below, strongest where it keeps burning
    c += a * FIREL * uFire.x * (0.18 + 0.9 * fireField(vW)) * (1.0 - 0.6 * vY) * 0.55;
    if (vChar > 0.001) {
      // charred from the tips down: the char line comes down the blade, glowing where it is still eating in; above it
      // charcoal with ember edges that crawl and pulse; just under it the green is scorched brown
      float cm = 1.0 - 0.55 * uFire.z, sm = smoulder(vAge);
      float line = 1.0 - vChar * 1.08 + (hs(vec2(vV * 91.0, 3.0)) - 0.5) * 0.16;
      float burnt = smoothstep(line - 0.015, line + 0.015, vY);
      float edgeK = abs(vSide) / max(0.5 * pow(1.0 - vY, 0.75), 1e-3);
      vec3 coal = COAL * (0.7 + 0.7 * vV) * (uSky * 1.6 + uSunC * 0.5 * ndl) + COAL * FIREL * uFire.x * 2.0;
      float crawl = smoothstep(0.58, 0.92, vn(vec2(vY * 26.0 - uT * 1.5 * cm, vV * 63.0 + vSide * 2.0))), pulse = 0.6 + 0.4 * sin(uT * 3.3 * cm + vV * 41.0);
      vec3 em = EMBER * smoothstep(0.62, 0.98, edgeK) * crawl * pulse * sm * 1.1 * step(0.45, fract(vV * 5.7));
      em += EMBER * step(0.9, fract(vV * 17.3)) * pow(vn(vec2(vY * 9.0 + uT * 0.6 * cm, vV * 13.0)), 4.0) * sm * 1.6;   // (a few blades with a hot patch)
      float band = exp(-pow((vY - line) / 0.04, 2.0)) * sm * step(0.02, vChar) * (1.0 - step(0.999, vChar) * 0.6);
      vec3 cb = coal + em + mix(EMBER, EMBER_HOT, band) * band * 1.6;
      c = mix(c * mix(1.0, 0.42, smoothstep(line - 0.3, line, vY) * vChar), cb, burnt);
      c = mix(c, coal, step(0.999, vChar) * (1.0 - burnt) * 0.85);   // (burnt right through: charcoal to the root)
    }
  }
  if (vGy + vWs + vBand > 0.001) {
    // (step 10) the west: sun-bleached dry scrub, straw to tan, a few still olive, glowing gold where the low sun is behind
    if (vWs > 0.001) { float h2 = fract(vV * 13.7);
      vec3 dry = mix(sl(vec3(0.66, 0.53, 0.32)), sl(vec3(0.82, 0.72, 0.48)), h2); dry = mix(dry, sl(vec3(0.5, 0.46, 0.27)), step(0.78, fract(vV * 3.3)) * 0.8);
      dry = mix(dry * vec3(0.5, 0.42, 0.34), mix(dry, sl(vec3(0.96, 0.9, 0.74)), 0.4), smoothstep(0.0, 0.85, vY));
      vec3 cw = dry * (uSky * ao + uSunC * (0.3 + 0.7 * ndl) * ao) + dry * uSunC * back * 1.2 + uSunC * pow(1.0 - abs(dot(vN, -vVd)), 3.0) * 0.1 * vY;
      c = mix(c, cw, vWs); }
    // gyaru: glossy pink glitter blades - hot pink, candy pink, violet, a few gold and white - that twinkle, with the disco
    // ball's specks wheeling over them
    if (vGy > 0.001) { float h3 = fract(vV * 17.3);
      vec3 pk = h3 < 0.42 ? sl(vec3(1.0, 0.3, 0.66)) : h3 < 0.72 ? sl(vec3(1.0, 0.6, 0.84)) : h3 < 0.86 ? sl(vec3(0.74, 0.3, 1.0)) : h3 < 0.95 ? sl(vec3(1.0, 0.8, 0.36)) : vec3(0.95);
      pk *= 0.4; vec3 gp = mix(pk * 0.3, pk, smoothstep(0.0, 0.5, vY));
      vec3 hv = normalize(uSun - vVd); float sx = clamp(abs(dot(normalize(vN), hv)), 0.0, 1.0), s2 = sx * sx, s8 = s2 * s2 * s2 * s2, spec = s8 * s8 * s8 * s8 * s8 * vY;   // (x^40 by products: pow() blew up on some drivers)
      vec3 cg = gp * (uSky * ao * 1.2 + uSunC * (0.3 + 0.7 * ndl) * ao) + uSunC * spec * 0.35 + pk * uSunC * back * 0.8;
      float tc = hs(floor(vec2(vV * 911.0, vY * 9.0))), gl = step(0.93, tc) * pow(max(sin(uT * (2.5 + tc * 5.0) * (1.0 - 0.5 * uWk.z) + tc * 300.0), 0.0), 14.0);
      cg += vec3(1.2, 0.95, 1.1) * gl * vY * (1.0 - smoothstep(6.0, 25.0, vD));
      cg += sl(vec3(1.0, 0.78, 0.92)) * discoSpeck(cameraPosition + vVd * vD) * 0.9 * vY;
      c = mix(c, cg, vGy); }
    // the wave right at the front: a flash of glitter (gyaru), a puff of dust (west)
    c += (uWk.x < 1.5 ? sl(vec3(1.0, 0.62, 0.9)) * 1.4 * vY : -c * 0.45 + sl(vec3(0.72, 0.56, 0.38)) * uSunC * 0.5) * vBand;
    c = clamp(c, 0.0, 6.0);
  }
  gl_FragColor = vec4(fogMix(c, vD, vVd), 1.0);
}`;

// ---------------------------------------------------------------------------------------------- seed stalks
// (tall wild oat stems with a drooping seed head: a few per square metre, they rise above the lawn)
function stalkGeo() {
  const g = new THREE.BufferGeometry(), p = [], t = [], idx = [];
  const N = 6; for (let i = 0; i <= N; i++) { const y = i / N * 0.8; p.push(-0.5, y, 0, 0.5, y, 0); t.push(0, y, 0, y); }   // the stem (t.x 0 = stem)
  for (let i = 0; i < N; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  // the head: little spikelets hanging off the top 20%, each a small diamond card
  const S = 9; for (let s = 0; s < S; s++) { const y = 0.8 + (s / S) * 0.2, side = s % 2 ? 1 : -1, o = p.length / 3;
    p.push(0, y, 0, side * 3.2, y - 0.03, 0.4, side * 4.4, y - 0.075, 0.2, side * 3.0, y - 0.06, -0.5); for (let k = 0; k < 4; k++) t.push(1, y, side, 0);
    idx.push(o, o + 1, o + 3, o + 1, o + 2, o + 3); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('part', new THREE.Float32BufferAttribute(t, 4)); g.setIndex(idx); return g;
}
const STALK_VS = COMMON + /* glsl */`
attribute vec4 iA, iB; attribute vec4 part;
varying float vY, vD, vHead, vV; varying vec3 vVd; varying vec2 vW;
varying float vChar, vAge, vGy, vWs;
void main(){
  vec2 w = iA.xz; vW = w; float y = position.y, H = iB.x;
  vec3 bu = burnAt(w); float green = step(0.34, bu.y), rise = smoothstep(0.32, 1.0, bu.y); vChar = bu.x * (1.0 - green); vAge = bu.z;
  H *= mix(mix(1.0, 0.7, vChar) * (1.0 - smoothstep(0.0, 0.36, bu.y)), rise * (1.0 + 0.1 * sin(rise * 3.14159)), green);
  vec2 wq = wldAt2(w); vGy = wGy(wq.x); vWs = wWs(wq.x); H *= 1.0 - 0.35 * vWs * step(0.5, fract(iB.z * 9.1));
  float wa = windAt(w) * (1.0 - 0.7 * vChar); vec2 wd = normalize(uWind + 1e-4);
  float sw = sin(uT * (1.6 + iB.z) + iB.z * 30.0) * 0.5 + sin(uT * 3.7 + iB.z * 11.0) * 0.18;
  vec2 bend = (uWind * wa * 0.55 + wd * sw * 0.22 * uGust) * 0.38 + vec2(cos(iA.w), sin(iA.w)) * 0.06;   // (tall stems are stiff: they sway, they don't fold)
  vec2 dir = vec2(cos(iA.w), sin(iA.w));
  if (uBedX.z > 0.0) { vec2 bo; float bs = bedSd(w, bo), e = uBedX.z * (1.0 - smoothstep(0.1, 0.8, bs)); bend = mix(bend, bo * 1.1, e); H *= (1.0 - 0.6 * e) * (1.0 - uBedX.z * step(bs, 0.05)); }
  vec3 p; float yy = y * y;
  p.xz = w + vec2(-dir.y, dir.x) * position.x * iB.y + dir * position.z * iB.y + bend * yy * H;
  p.y = iA.y + y * H * (1.0 - 0.3 * yy * min(dot(bend, bend), 1.0));
  vHead = part.x; vY = y; vV = iB.z;
  vec4 wp = modelMatrix * vec4(p, 1.0); vVd = normalize(wp.xyz - cameraPosition); vD = length(wp.xyz - cameraPosition);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;
const STALK_FS = COMMON + /* glsl */`
uniform vec3 uStraw, uG2, uG3;
varying float vY, vD, vHead, vV; varying vec3 vVd; varying vec2 vW;
varying float vChar, vAge, vGy, vWs;
void main(){
  vec3 a = mix(uG2 * 0.9, mix(uG2, uG3, 0.6), smoothstep(0.3, 0.85, vY) * (0.55 + 0.45 * vV));
  a = mix(a, mix(uG3, uStraw, 0.35), vHead);
  float back = pow(max(dot(vVd, uSun), 0.0), 3.0);
  vec3 c = a * (uSky * 0.8 + uSunC * 0.55) + a * uSunC * back * (0.4 + 0.5 * vHead);
  if (uFire.x > 0.001 || vChar > 0.001) {
    c += a * FIREL * uFire.x * (0.2 + 0.8 * fireField(vW)) * 0.45;
    // (burnt stems: charcoal; the seed heads smoulder like little fuses)
    float sm = smoulder(vAge), line = 1.0 - vChar * 1.1, burnt = smoothstep(line - 0.02, line + 0.02, vY);
    vec3 cb = COAL * (uSky * 1.5 + 0.3) + EMBER * (vHead * (0.5 + 0.5 * sin(uT * 2.7 * (1.0 - 0.55 * uFire.z) + vV * 30.0)) * 1.4 + exp(-pow((vY - line) / 0.03, 2.0)) * 1.5) * sm;
    c = mix(c, cb, burnt * step(0.001, vChar));
  }
  if (vGy + vWs > 0.001) {
    vec3 sw = mix(sl(vec3(0.7, 0.58, 0.36)), sl(vec3(0.9, 0.8, 0.56)), vY) * (uSky * 0.8 + uSunC * 0.6) + sl(vec3(1.0, 0.8, 0.5)) * uSunC * back * 0.6;
    vec3 sg = mix(sl(vec3(1.0, 0.45, 0.75)), sl(vec3(1.0, 0.82, 0.4)), vHead) * 0.45 * (uSky * 0.8 + uSunC * 0.6) + vec3(0.9, 0.7, 0.5) * vHead * pow(max(sin(uT * 3.1 + vV * 90.0), 0.0), 12.0);
    c = mix(mix(c, sw, vWs), sg, vGy);
  }
  gl_FragColor = vec4(fogMix(c, vD, vVd), 1.0);
}`;

// ---------------------------------------------------------------------------------------------- flowers
// (small pastel wild flowers: a stem and a round head that always half-faces up; 5 petal colours)
const FLOWER_VS = COMMON + /* glsl */`
attribute vec4 iA, iB; varying vec2 vUv; varying float vD, vK, vPn; varying vec3 vVd, vCol;
varying float vChar, vAge, vSeed, vGem;
uniform vec3 uFl[5];
void main(){
  vec2 w = iA.xz; float wa = windAt(w);
  vec2 bend = uWind * wa * 0.35 + vec2(sin(uT * 2.3 + iB.z * 20.0), cos(uT * 1.9 + iB.z * 13.0)) * 0.05;
  float H = iB.x;
  // (the fire: heads curl and droop as they burn; the regrowth pops them open again)
  vec3 bu = burnAt(w); float green = step(0.34, bu.y), pop = smoothstep(0.4, 1.0, bu.y); vChar = bu.x * (1.0 - green); vAge = bu.z; vSeed = iB.z;
  float hs2 = mix(mix(1.0, 0.72, vChar) * (1.0 - smoothstep(0.0, 0.36, bu.y)), pop * (1.0 + 0.35 * sin(pop * 3.14159)), green);
  H *= mix(1.0, 0.82, vChar) * mix(1.0, 0.3 + 0.7 * smoothstep(0.32, 0.7, bu.y), green); bend += vec2(cos(iB.z * 40.0), sin(iB.z * 40.0)) * 0.25 * vChar;
  if (uBedX.z > 0.0) { vec2 bo; float bs = bedSd(w, bo), e = uBedX.z * (1.0 - smoothstep(0.0, 0.35, bs)); bend = mix(bend, bo * 0.9, e); H *= (1.0 - 0.5 * e) * (1.0 - uBedX.z * step(bs, 0.02)); }
  // (step 10: in the gyaru world each one turns into a rhinestone heart or gem as the wave reaches it, with a little pop;
  // in the west they wither away)
  vec2 wq = wldAt2(w); float gy = wGy(wq.x), ws = wWs(wq.x); vGem = step(0.5 + 0.45 * fract(iB.z * 5.3), gy);
  hs2 *= (1.0 + 0.35 * vGem + 0.5 * vGem * exp(-12.0 * max(gy - 0.5, 0.0))) * (1.0 - ws); H *= 1.0 - 0.8 * ws;
  vec3 top = vec3(w.x + bend.x * H, iA.y + H, w.y + bend.y * H);
  vCol = uFl[int(iB.w)]; vPn = step(0.55, fract(iB.z * 3.7));
  vec3 cr = normalize(cross(vec3(0.0, 1.0, 0.0), normalize(cameraPosition - top) + vec3(0.001)));
  vec3 up = normalize(cross(normalize(cameraPosition - top), cr));
  vec3 p; vUv = position.xy;
  if (position.z > 0.5) { p = top + (cr * position.x + up * position.y) * iB.y * hs2; vK = 1.0; }   // the head (a camera-facing card)
  else { p = mix(vec3(w.x, iA.y, w.y), top, position.y) + cr * position.x * 0.004; vK = 0.0; } // the stem
  vec4 wp = modelMatrix * vec4(p, 1.0); vVd = normalize(wp.xyz - cameraPosition); vD = length(wp.xyz - cameraPosition);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;
const FLOWER_FS = COMMON + /* glsl */`
uniform vec3 uG2; varying vec2 vUv; varying float vD, vK, vPn; varying vec3 vVd, vCol;
varying float vChar, vAge, vSeed, vGem;
void main(){
  vec3 c;
  if (vK > 0.5 && vGem > 0.5) {   // (step 10: a rhinestone heart or gem)
    vec3 gc = vSeed < 0.3 ? sl(vec3(1.0, 0.35, 0.7)) : vSeed < 0.5 ? sl(vec3(0.72, 0.92, 1.0)) : vSeed < 0.68 ? sl(vec3(1.0, 0.82, 0.38)) : vSeed < 0.84 ? sl(vec3(0.85, 0.6, 1.0)) : vec3(0.95);
    vec4 g = gemPaint(vUv, vPn, gc, vSeed, vVd); if (g.a < 0.5) discard;
    c = g.rgb * 0.6 * (uSky * 0.7 + uSunC * 0.75) + sl(vec3(1.0, 0.8, 0.92)) * discoSpeck(cameraPosition + vVd * vD) * 0.7;
  } else if (vK > 0.5) {
    vec2 q = vUv; float r = length(q), a = atan(q.y, q.x);
    float np = vPn > 0.5 ? 8.0 : 5.0, ca = cos(a * np), petal = (vPn > 0.5 ? 0.66 + 0.34 * pow(abs(cos(a * np * 0.5)), 0.6) - 0.1 * pow(max(ca, 0.0), 14.0) : 0.72 + 0.28 * ca);
    // (burning: the petals curl in from ragged, glowing edges)
    petal *= 1.0 - vChar * (0.3 + 0.3 * vn(vec2(a * 2.5 + vSeed * 31.0, r * 6.0)));
    if (r > petal) discard;
    float core = 1.0 - smoothstep(0.17, 0.25, r);
    c = mix(vCol * (0.8 + 0.3 * (1.0 - r)) * (0.92 + 0.08 * cos(a * np * 2.0 + 1.0)), mix(vec3(1.0, 0.78, 0.25), vec3(0.95, 0.55, 0.1), smoothstep(0.0, 0.2, r)), core);
    c *= uSky * 0.62 + uSunC * 0.72;
    c += vCol * uSunC * pow(max(dot(vVd, uSun), 0.0), 3.0) * 0.55;   // (backlit petals glow)
    if (vChar > 0.001) { float sm = smoulder(vAge), rim = smoothstep(petal - 0.12, petal - 0.01, r); rim *= rim;
      vec3 cb = COAL * (uSky * 1.5 + 0.4) + EMBER * rim * sm * (0.55 + 0.35 * sin(uT * 3.0 * (1.0 - 0.55 * uFire.z) + vSeed * 50.0));
      c = mix(c, cb, smoothstep(0.0, 0.7, vChar)); }
  } else { c = uG2 * 0.7 * (uSky * 0.8 + uSunC * 0.6); c = mix(c, COAL * (uSky + 0.3), vChar); }
  gl_FragColor = vec4(fogMix(c, vD, vVd), 1.0);
}`;
function flowerGeo() {
  const g = new THREE.BufferGeometry(), p = [], idx = [];
  p.push(-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0); idx.push(0, 1, 2, 1, 3, 2);                    // stem strip
  p.push(-1, -1, 1, 1, -1, 1, -1, 1, 1, 1, 1, 1); idx.push(4, 5, 6, 5, 7, 6);                // head card
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx); return g;
}

// ---------------------------------------------------------------------------------------------- sky
const SKY_VS = /* glsl */`varying vec3 vP; void main(){ vec4 wp = modelMatrix * vec4(position, 1.0); vP = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; gl_Position.z = gl_Position.w; }`;
const SKY_FS = /* glsl */`
uniform vec3 uSun, uSunC, uZen, uMid, uHor, uGlow; uniform float uT; uniform vec4 uFire; uniform vec3 uTownD;
uniform vec4 uWk;   // (step 10: which world (1 gyaru, 2 west), its look 0..1, calm, the beat's pulse)
varying vec3 vP;
float hs(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hs(i), hs(i + vec2(1.0, 0.0)), f.x), mix(hs(i + vec2(0.0, 1.0)), hs(i + vec2(1.0, 1.0)), f.x), f.y); }
float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++){ s += a * vn(p); p = p * 2.03 + 7.1; a *= 0.5; } return s; }
void main(){
  vec3 d = normalize(vP - cameraPosition);
  float h = d.y, sd = max(dot(d, uSun), 0.0);
  // (golden hour: peach-pink at the horizon, lilac above, a clear blue-violet overhead; the sun's side of the sky warms to gold)
  vec3 c = mix(uHor, uMid, smoothstep(-0.02, 0.24, h));
  c = mix(c, uZen, smoothstep(0.2, 0.85, h));
  c = mix(c, uGlow, pow(sd, 4.0) * (1.0 - smoothstep(-0.05, 0.45, h)) * 0.75);
  // (big puffy clouds: lit gold-pink on the sun's side with a bright silver edge, lilac in their own shade)
  if (h > -0.03) {
    vec2 q = d.xz / (h + 0.16) * 1.15 + vec2(uT * 0.005, uT * 0.0015);
    float n = fbm(q * 0.75), m = smoothstep(0.47, 0.72, n) * smoothstep(0.0, 0.16, h) * (1.0 - smoothstep(0.62, 0.95, h));
    float ln = fbm(q * 0.75 + normalize(uSun.xz + 1e-4) * 0.09), lit = clamp((n - ln) * 7.0 + 0.55, 0.0, 1.0);
    vec3 cc = mix(vec3(0.66, 0.58, 0.86), vec3(1.0, 0.9, 0.9), lit) * mix(vec3(1.0), uGlow * 1.1, pow(sd, 3.0) * 0.6);
    cc += uSunC * pow(sd, 6.0) * (1.0 - smoothstep(0.5, 0.75, n)) * 1.6;   // (silver lining near the sun)
    c = mix(c, cc, m * 0.92);
    // (thin high streaks)
    float st = smoothstep(0.58, 0.82, fbm(q * vec2(0.25, 1.9) + 3.0)) * smoothstep(0.05, 0.4, h) * 0.3;
    c = mix(c, vec3(1.0, 0.94, 0.96), st);
  }
  // (the sun: a wide warm glow, a hot halo and a bright disc - over the clouds, so it shines through their edges)
  c += uSunC * (pow(sd, 12.0) * 0.14 + pow(sd, 64.0) * 0.4 + pow(sd, 420.0) * 1.6 + pow(sd, 2600.0) * 16.0) * smoothstep(-0.12, 0.03, h);
  c = mix(c, uHor * 1.02, 1.0 - smoothstep(-0.15, 0.03, h));
  // (Alki's fire: the sky goes to smoke - dark crimson overhead, the haze along the horizon glowing from the fires below,
  // rolling smoke clouds lit orange underneath and rimmed where the blood-red sun is behind them; the town burns)
  if (uFire.x > 0.001) {
    vec3 hor = vec3(0.62, 0.11, 0.03), mid = vec3(0.16, 0.026, 0.02), zen = vec3(0.025, 0.007, 0.012);
    vec3 f = mix(hor, mid, smoothstep(-0.02, 0.22, h)); f = mix(f, zen, smoothstep(0.2, 0.8, h));
    float rl = fbm(vec2(atan(d.z, d.x) * 9.0, h * 6.0 - uT * 0.05));
    f += vec3(1.1, 0.24, 0.035) * exp(-max(h, 0.0) * 16.0) * (0.45 + 0.75 * rl);
    if (h > -0.03) {
      vec2 q = d.xz / (h + 0.16) * 1.05 + vec2(uT * 0.014, uT * 0.005);
      float n = fbm(q * 0.85), m = smoothstep(0.36, 0.62, n) * smoothstep(0.0, 0.08, h);
      float ln = fbm(q * 0.85 + normalize(uSun.xz + 1e-4) * 0.08), rim = clamp((n - ln) * 6.0, 0.0, 1.0);
      vec3 sc = vec3(0.03, 0.011, 0.011) * (0.7 + 0.6 * fbm(q * 3.1));
      sc += vec3(1.5, 0.16, 0.03) * pow(sd, 5.0) * (1.0 - smoothstep(0.4, 0.66, n)) * (0.6 + rim) * 1.3;   // (backlit edges round the sun)
      sc += vec3(0.42, 0.075, 0.015) * (1.0 - smoothstep(0.0, 0.32, h)) * (1.2 - n);                     // (lit from the fires below)
      f = mix(f, sc, m * 0.94);
      // (plumes of smoke rising off the horizon)
      float pl = smoothstep(0.5, 0.8, fbm(vec2(atan(d.z, d.x) * 5.0 + uT * 0.01, h * 2.2 - uT * 0.03))) * (1.0 - smoothstep(0.05, 0.4, h));
      f = mix(f, vec3(0.035, 0.012, 0.01), pl * 0.8);
    }
    f += vec3(1.0, 0.045, 0.012) * (pow(sd, 40.0) * 0.35 + pow(sd, 500.0) * 2.2 + pow(sd, 3800.0) * 9.0) * smoothstep(-0.12, 0.03, h);   // (a blood-red sun)
    float tw = max(dot(normalize(d.xz + 1e-4), uTownD.xz), 0.0); f += vec3(1.6, 0.36, 0.05) * pow(tw, 600.0) * exp(-max(h, 0.0) * 22.0) * 1.4;   // (the town alight)
    f = mix(f, hor * 0.7, 1.0 - smoothstep(-0.15, 0.03, h));
    c = mix(c, f, uFire.x);
  }
  // (step 10) gyaru: a club sky - hot pink at the horizon through violet to a deep indigo overhead, a haze of party
  // light low down, sparkle bokeh and tiny stars twinkling (the sun is the disco ball now: worlds.js)
  if (uWk.y > 0.001 && uWk.x < 1.5) {
    vec3 g = mix(vec3(1.0, 0.16, 0.45), vec3(0.36, 0.06, 0.62), smoothstep(-0.02, 0.2, h)); g = mix(g, vec3(0.03, 0.012, 0.09), smoothstep(0.16, 0.7, h));
    float an = atan(d.z, d.x);
    g += vec3(0.9, 0.2, 0.55) * exp(-max(h, 0.0) * 9.0) * (0.55 + 0.45 * fbm(vec2(an * 6.0 + uT * 0.02, h * 3.0)));
    vec2 sq = vec2(an * 60.0, h * 60.0), si = floor(sq), sf = fract(sq) - 0.5; float sh = hs(si);
    g += vec3(1.0, 0.85, 1.0) * step(0.93, sh) * smoothstep(0.12, 0.0, length(sf)) * (0.4 + 0.6 * sin(uT * (1.5 + sh * 3.0) + sh * 50.0)) * smoothstep(0.05, 0.3, h) * 1.5;
    vec2 bq = vec2(an * 9.0, h * 9.0), bi = floor(bq), bf = fract(bq) - 0.5; float bh = hs(bi + 3.0), br = length(bf - (vec2(hs(bi + 1.0), hs(bi + 2.0)) - 0.5) * 0.5);
    vec3 bc = bh < 0.5 ? vec3(1.0, 0.4, 0.75) : bh < 0.8 ? vec3(1.0, 0.75, 0.35) : vec3(0.7, 0.5, 1.0);
    g += bc * step(0.72, bh) * (smoothstep(0.24, 0.2, br) * 0.22 + smoothstep(0.24, 0.215, br) * smoothstep(0.19, 0.23, br) * 0.25) * (0.7 + 0.3 * sin(uT * 0.7 + bh * 20.0)) * smoothstep(-0.02, 0.15, h);
    g = mix(g, vec3(0.5, 0.06, 0.25), 1.0 - smoothstep(-0.15, 0.03, h));
    c = mix(c, g * 0.75, uWk.y);
  }
  // west: a hot amber-orange sunset - gold-white at the horizon, burnt orange, a dusty rose-violet overhead, long thin dust
  // streaks lit from below, a big low sun, dust hanging in the air
  if (uWk.y > 0.001 && uWk.x > 1.5) {
    vec3 g = mix(vec3(1.25, 0.62, 0.2), vec3(0.95, 0.3, 0.08), smoothstep(-0.02, 0.16, h)); g = mix(g, vec3(0.32, 0.12, 0.2), smoothstep(0.14, 0.75, h));
    g += vec3(1.4, 0.5, 0.12) * pow(sd, 5.0) * (1.0 - smoothstep(-0.05, 0.4, h)) * 1.3;
    if (h > -0.03) { vec2 q = d.xz / (h + 0.12) * 0.9 + vec2(uT * 0.004, 0.0); float st = smoothstep(0.55, 0.8, fbm(q * vec2(0.18, 2.4) + 1.7)) * smoothstep(0.02, 0.2, h) * (1.0 - smoothstep(0.4, 0.7, h));
      g = mix(g, mix(vec3(1.2, 0.55, 0.22), vec3(0.6, 0.22, 0.22), smoothstep(0.05, 0.35, h)), st * 0.65); }
    g += vec3(1.6, 0.75, 0.25) * (pow(sd, 90.0) * 0.6 + pow(sd, 900.0) * 2.5 + pow(sd, 5200.0) * 14.0) * smoothstep(-0.12, 0.02, h);
    g += vec3(0.55, 0.32, 0.16) * exp(-max(h, 0.0) * 14.0) * (0.6 + 0.4 * fbm(vec2(atan(d.z, d.x) * 7.0 + uT * 0.03, h * 4.0)));   // (dust hanging low)
    g = mix(g, vec3(0.7, 0.36, 0.18), 1.0 - smoothstep(-0.15, 0.03, h));
    c = mix(c, g, uWk.y);
  }
  gl_FragColor = vec4(c, 1.0);
}`;

// ---------------------------------------------------------------------------------------------- ground
const GROUND_VS = /* glsl */`varying vec3 vP; varying vec3 vNrm; void main(){ vec4 wp = modelMatrix * vec4(position, 1.0); vP = wp.xyz; vNrm = normal; gl_Position = projectionMatrix * viewMatrix * wp; }`;
const GROUND_FS = COMMON + /* glsl */`
uniform vec3 uG1, uG2, uG3, uStraw; varying vec3 vP; varying vec3 vNrm;
void main(){
  vec2 w = vP.xz; float d = length(vP - cameraPosition); vec3 vd = normalize(vP - cameraPosition);
  float n = vn(w * 0.07) * 0.6 + vn(w * 0.31) * 0.4;
  vec3 alb = mix(uG1, uG2, smoothstep(0.3, 0.7, n));
  alb = mix(alb, uG3, smoothstep(0.55, 0.85, vn(w * 0.023 + 3.1)) * 0.7);
  float r = length(w);
  // (near the middle the ground is the dark floor under the blades; far off it IS the field, seen as a whole: lighter,
  // streaked by the wind's sheen rolling across it)
  float field = smoothstep(14.0, 40.0, r);
  float wa = windAt(w);
  vec3 under = alb * vec3(0.3, 0.36, 0.26);
  vec3 top = mix(alb, uStraw, 0.22) * (0.95 + 0.25 * (wa - 0.5));
  top *= 0.9 + 0.2 * vn(w * vec2(0.8, 3.0));
  vec3 a = mix(under, top, field);
  { float pr = (1.0 - smoothstep(uPress.z * 0.45, uPress.z * 1.25, length(w - uPress.xy))) * uPress.w; float st = 0.65 + 0.35 * vn(vec2(dot(w, vec2(0.8, 0.6)) * 30.0, dot(w, vec2(-0.6, 0.8)) * 3.0)); a = mix(a, mix(alb, uStraw, 0.18) * 0.82 * st, pr * 0.8); }
  if (uBedX.z > 0.0) { vec2 bo; float bs = bedSd(w, bo), e = uBedX.z * (1.0 - smoothstep(-0.05, 0.55, bs)); vec2 bv = vec2(-bo.y, bo.x);
    float st = 0.6 + 0.4 * vn(vec2(dot(w, bv) * 40.0, dot(w, bo) * 3.0)); a = mix(a, mix(alb, uStraw, 0.3) * 0.62 * st, e); }
  float ndl = max(dot(normalize(vNrm), uSun), 0.0);
  vec3 c = a * (uSky * 0.95 + uSunC * (0.35 + 0.65 * ndl));
  c += a * uSunC * pow(max(dot(vd, uSun), 0.0), 5.0) * 0.6 * field;
  // (Alki's fire: burnt black ground and ash, a web of glowing cracks that crawls and pulses, white-hot right behind the
  // front; the fire's own light pooling round where it keeps burning; green again under the regrowth)
  if (uFire.x > 0.001 || uBurn.z >= 0.0) {
    vec3 bu = burnAt(w); float ff = fireField(w);
    c += a * FIREL * uFire.x * (0.15 + 0.8 * ff);
    float k = bu.x * (1.0 - smoothstep(0.3, 0.85, bu.y));
    if (k > 0.001) {
      float sm = smoulder(bu.z), cm = 1.0 - 0.55 * uFire.z;
      vec3 ash = mix(COAL * 1.4, vec3(0.075, 0.07, 0.066), smoothstep(0.35, 0.8, vn(w * 3.3)) * (1.0 - smoothstep(10.0, 40.0, r)));
      ash = ash * (uSky * 1.3 + uSunC * 0.25 * ndl) + ash * FIREL * uFire.x * (0.6 + 2.5 * ff);
      float cr = emberNet(w * 3.4, uT * cm) * (1.0 - smoothstep(12.0, 40.0, r)), pulse = 0.65 + 0.35 * sin(uT * 2.1 * cm + vn(w * 0.7) * 9.0);
      vec3 e = EMBER * cr * sm * pulse * (1.2 + 2.0 * ff) + EMBER_HOT * exp(-pow(max(bu.z, 0.0) / 0.22, 2.0)) * step(0.0, bu.z) * uFlame * 0.7;
      c = mix(c, ash + e, k);
    }
  }
  if (uWld.z >= 0.0) {
    vec2 wq = wldAt2(w); float gy = wGy(wq.x), ws = wWs(wq.x);
    // (step 10) the west: cracked red-orange dirt - dried mud plates with dark cracks between, pebbles, sand drifts
    if (ws > 0.001) {
      vec2 q = w * 1.45, id = floor(q), f = fract(q); float d1 = 9.0, d2 = 9.0;
      for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(float(i), float(j)), o = vec2(hs(id + g), hs(id + g + 3.7)); float dd = length(g + o - f); if (dd < d1) { d2 = d1; d1 = dd; } else if (dd < d2) d2 = dd; }
      float crack = (1.0 - smoothstep(0.02, 0.07 + 0.04 * vn(w * 2.0), d2 - d1)) * (1.0 - smoothstep(9.0, 30.0, d)) * smoothstep(0.35, 0.6, vn(w * 0.21 + 1.0) + 0.25);
      vec3 dirt = mix(sl(vec3(0.7, 0.34, 0.17)), sl(vec3(0.86, 0.55, 0.3)), vn(w * 0.45) * 0.7 + vn(w * 2.7) * 0.3);
      dirt = mix(dirt, sl(vec3(0.9, 0.7, 0.45)), smoothstep(0.55, 0.85, vn(w * 0.09 + 4.0)) * 0.6);   // (pale sand drifts)
      dirt *= (0.86 + 0.24 * vn(w * 9.0)) * (1.0 - 0.18 * smoothstep(0.75, 0.95, hs(floor(w * 14.0))));   // (pebbles)
      dirt = mix(dirt, sl(vec3(0.28, 0.12, 0.07)), crack * 0.9);
      vec3 cd = dirt * (uSky * 0.85 + uSunC * (0.4 + 0.6 * ndl)) + dirt * uSunC * pow(max(dot(vd, uSun), 0.0), 5.0) * 0.35;
      c = mix(c, cd, ws);
    }
    // gyaru: deep magenta under the blades, candy pink out on the field, glitter twinkling in it, the disco specks
    if (gy > 0.001) {
      vec3 gg = mix(sl(vec3(0.5, 0.1, 0.34)), sl(vec3(1.0, 0.5, 0.78)), field) * 0.32;
      vec2 gi = floor(w * 48.0); float sp = step(0.9, hs(gi)) * pow(max(sin(uT * (2.0 + 3.0 * hs(gi + 5.0)) + hs(gi + 2.0) * 40.0), 0.0), 10.0) * (1.0 - smoothstep(4.0, 20.0, d));
      vec3 cg = gg * (uSky * 0.95 + uSunC * (0.35 + 0.65 * ndl)) + vec3(1.0, 0.8, 0.95) * sp + sl(vec3(1.0, 0.78, 0.92)) * discoSpeck(vP) * 0.9;
      c = mix(c, cg, gy);
    }
    c += (uWk.x < 1.5 ? sl(vec3(1.0, 0.6, 0.88)) * 0.9 : -c * 0.35 + sl(vec3(0.8, 0.6, 0.4)) * uSunC * 0.35) * wq.y;
  }
  gl_FragColor = vec4(fogMix(c, d, vd), 1.0);
}`;
function groundGeo() {
  // (polar: fine rings near the middle, wider out to the horizon)
  const SEG = 160, RINGS = 110, p = [], idx = [];
  const rad = (i) => i === 0 ? 0 : 0.35 * Math.pow(1.072, i) - 0.3 + i * 0.12;
  for (let i = 0; i <= RINGS; i++) { const r = rad(i); for (let s = 0; s <= SEG; s++) { const a = s / SEG * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r; p.push(x, groundH(x, z) - 0.02, z); } }
  for (let i = 0; i < RINGS; i++) for (let s = 0; s < SEG; s++) { const a = i * (SEG + 1) + s, b = a + SEG + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals();
  g.userData.R = rad(RINGS); return g;
}

// ---------------------------------------------------------------------------------------------- air: bokeh orbs + pollen
const ORB_VS = /* glsl */`
uniform float uT; attribute vec4 iA, iB; varying vec2 vUv; varying vec3 vCol; varying float vA;
uniform vec3 uOrbC[6];
void main(){
  vec3 c = iA.xyz + vec3(sin(uT * 0.21 + iB.z * 9.0) * 0.6, sin(uT * 0.33 + iB.z * 5.0) * 0.35 + mod(uT * 0.05 * iB.w, 1.0) * 0.0, cos(uT * 0.17 + iB.z * 7.0) * 0.6);
  vec4 mv = viewMatrix * modelMatrix * vec4(c, 1.0);
  mv.xy += position.xy * iA.w;
  vUv = position.xy; vCol = uOrbC[int(iB.x)];
  vA = iB.y * (0.75 + 0.25 * sin(uT * (0.7 + iB.z) + iB.z * 20.0));
  gl_Position = projectionMatrix * mv;
}`;
const ORB_FS = /* glsl */`
varying vec2 vUv; varying vec3 vCol; varying float vA;
void main(){ float r = length(vUv); if (r > 1.0) discard;
  float disc = 1.0 - smoothstep(0.82, 1.0, r), rim = smoothstep(0.6, 0.93, r) * disc;
  float a = (disc * 0.55 + rim * 0.45) * vA;
  gl_FragColor = vec4(vCol * a * 1.6, a); }`;

const POLLEN_VS = /* glsl */`
uniform float uT; uniform vec2 uWind; uniform vec3 uSun; attribute vec4 iA, iB; varying vec2 vUv; varying vec3 vCol; varying float vA;
uniform vec3 uOrbC[6];
void main(){
  vec3 c = vec3(mod(iA.x + uT * uWind.x * 0.7 + 12.0, 24.0) - 12.0, iA.y + sin(uT * 0.8 + iB.z * 30.0) * 0.25, mod(iA.z + uT * uWind.y * 0.7 + 12.0, 24.0) - 12.0);
  vec4 mv = viewMatrix * modelMatrix * vec4(c, 1.0); mv.xy += position.xy * iA.w;
  float sg = pow(max(dot(normalize(c - cameraPosition), uSun), 0.0), 5.0);   // (motes in the sun's path catch the light)
  vUv = position.xy; vCol = mix(uOrbC[4], vec3(1.0, 0.78, 0.45), sg); vA = iB.y * (0.5 + 0.5 * sin(uT * 2.0 + iB.z * 40.0)) * (0.45 + 2.2 * sg);
  gl_Position = projectionMatrix * mv;
}`;

export function createMeadow(opts = {}) {
  const Q = { near: opts.near ?? 180000, mid: opts.mid ?? 70000, stalks: opts.stalks ?? 1100, flowers: opts.flowers ?? 2600, orbs: opts.orbs ?? 46, far: opts.far ?? 50000, ...opts };
  const scene = new THREE.Scene();
  const U = {
    uT: { value: 0 }, uGust: { value: 1 }, uWind: { value: new THREE.Vector2(0.62, -0.5) },   // (from her front-right: her hair streams back, off her face)
    uSun: { value: SUN.clone() }, uSunC: { value: new THREE.Color(1.0, 0.84, 0.62).multiplyScalar(1.38) }, uSky: { value: new THREE.Color(0.74, 0.71, 0.93) },
    uFogC: { value: new THREE.Color(0.97, 0.84, 0.9) }, uPress: { value: new THREE.Vector4(0, 0, 0.55, 1) },
    uBed: { value: new THREE.Vector4(0, 0, 1, 1) }, uBedX: { value: new THREE.Vector4(1, 0, 0, 0) },   // (the settings sheet's bed: off while uBedX.z is 0)
    uBurn: { value: new THREE.Vector4(0, 0, -1, -1) }, uFire: { value: new THREE.Vector4(0, 0, 0, 0) }, uFlame: { value: 0 },   // (step 8: Alki's fire, js/menu3d/fire.js; off while uBurn.z < 0)
    uWld: { value: new THREE.Vector4(0, 0, -1, -1) }, uWk: { value: new THREE.Vector4(0, 0, 0, 0) }, uDisco: { value: new THREE.Vector4(0, 60, -200, 0) },   // (step 10: the worlds, js/menu3d/worlds.js; off while uWld.z < 0)
    uG1: { value: new THREE.Color(0x2f8a36) }, uG2: { value: new THREE.Color(0x5cba44) }, uG3: { value: new THREE.Color(0x9ccf55) }, uStraw: { value: new THREE.Color(0xe6dc8c) },
  };
  const lin = (c) => c.convertSRGBToLinear();
  for (const k of ['uSunC', 'uSky', 'uFogC', 'uG1', 'uG2', 'uG3', 'uStraw']) lin(U[k].value);

  // sky
  const skyU = { uSun: U.uSun, uSunC: U.uSunC, uT: U.uT, uZen: { value: lin(new THREE.Color(0x5a86ec)) }, uMid: { value: lin(new THREE.Color(0xb7acf4)) }, uHor: { value: lin(new THREE.Color(0xffcfd2)) }, uGlow: { value: lin(new THREE.Color(0xffc27e)) },
    uFire: U.uFire, uTownD: { value: new THREE.Vector3(0.073, 0, -0.997) }, uWk: U.uWk };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), new THREE.ShaderMaterial({ uniforms: skyU, vertexShader: SKY_VS, fragmentShader: SKY_FS, side: THREE.BackSide, depthWrite: false }));
  sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky);
  // ground
  const ground = new THREE.Mesh(groundGeo(), new THREE.ShaderMaterial({ uniforms: U, vertexShader: GROUND_VS, fragmentShader: GROUND_FS }));
  scene.add(ground);

  // grass: rings cut into slices (each its own instanced mesh with its own bounds, so slices out of view aren't drawn)
  const r = rng(7);
  const bladeMat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: BLADE_VS, fragmentShader: BLADE_FS, side: THREE.DoubleSide });
  const grass = new THREE.Group(); scene.add(grass);
  function ring(n, r0, r1, slices, segs, h0, h1, w0, w1, pw) {
    const geo = bladeGeo(segs), per = Math.ceil(n / slices);
    for (let s = 0; s < slices; s++) {
      const A = new Float32Array(per * 4), B = new Float32Array(per * 4), a0 = s / slices * Math.PI * 2, a1 = (s + 1) / slices * Math.PI * 2;
      let cx = 0, cz = 0;
      for (let i = 0; i < per; i++) {
        // (clumps: blades gather round clump centres, so the lawn has tufts and gaps like a real field)
        const u = r(), rad = Math.sqrt(r0 * r0 + (r1 * r1 - r0 * r0) * Math.pow(u, pw)), ang = a0 + (a1 - a0) * r();
        let x = Math.cos(ang) * rad, z = Math.sin(ang) * rad;
        // (clumps: thinned where a patchy noise is low, so the lawn has tufts and thin spots, never rows)
        const cl = Math.sin(x * 2.3 + Math.sin(z * 1.7) * 2.0) * Math.sin(z * 2.1 + Math.sin(x * 1.3) * 2.0);
        if (cl < -0.55 && r() < 0.6) { const a2 = r() * 6.283, d2 = 0.15 + r() * 0.2; x += Math.cos(a2) * d2; z += Math.sin(a2) * d2; }
        const tall = r() < 0.08, patch = 0.85 + 0.3 * Math.sin(x * 0.37 + 1.1) * Math.sin(z * 0.29 + 0.3);
        A.set([x, groundH(x, z) - 0.01, z, r() * Math.PI * 2], i * 4);
        B.set([(h0 + (h1 - h0) * r()) * (tall ? 1.35 : 1) * patch, w0 + r() * (w1 - w0), r(), r() * 0.5], i * 4);
        cx += x; cz += z;
      }
      const g = new THREE.InstancedBufferGeometry(); g.index = geo.index; g.setAttribute('position', geo.getAttribute('position'));
      g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(B, 4)); g.instanceCount = per;
      // (bounds: the slice's own box, padded for the blades' lean)
      const mid = V(cx / per, 0, cz / per); let R = 0; for (let i = 0; i < per; i++) R = Math.max(R, Math.hypot(A[i * 4] - mid.x, A[i * 4 + 2] - mid.z)); mid.y = groundH(mid.x, mid.z);
      g.boundingSphere = new THREE.Sphere(mid, R + h1 * 1.6 + 1.5);
      const m = new THREE.Mesh(g, bladeMat); grass.add(m);
    }
  }
  ring(Q.near * 0.45, 0, 7, 12, 5, 0.2, 0.46, 0.011, 0.02, 1.0);
  ring(Q.near * 0.55, 7, 20, 18, 4, 0.21, 0.48, 0.012, 0.022, 1.0);
  ring(Q.mid, 20, 75, 20, 3, 0.2, 0.46, 0.016, 0.028, 0.8);
  ring(Q.far, 75, 170, 24, 2, 0.28, 0.55, 0.03, 0.05, 0.7);   // (the hills keep real blades, wide and simple, fading into the haze)

  // tall seed stalks
  {
    const n = Q.stalks, A = new Float32Array(n * 4), B = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { const rad = 0.8 + Math.pow(r(), 1.4) * 30, ang = r() * Math.PI * 2, x = Math.cos(ang) * rad, z = Math.sin(ang) * rad;
      A.set([x, groundH(x, z) - 0.01, z, r() * Math.PI * 2], i * 4); B.set([0.55 + r() * 0.45, 0.007 + r() * 0.003, r(), 0], i * 4); }
    const geo = stalkGeo(), g = new THREE.InstancedBufferGeometry(); g.index = geo.index; g.setAttribute('position', geo.getAttribute('position')); g.setAttribute('part', geo.getAttribute('part'));
    g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(B, 4)); g.instanceCount = n; g.boundingSphere = new THREE.Sphere(V(0, 0, 0), 34);
    scene.add(new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: U, vertexShader: STALK_VS, fragmentShader: STALK_FS, side: THREE.DoubleSide })));
  }
  // flowers
  {
    const n = Q.flowers, A = new Float32Array(n * 4), B = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { const rad = 0.6 + Math.pow(r(), 1.2) * 34, ang = r() * Math.PI * 2, x = Math.cos(ang) * rad, z = Math.sin(ang) * rad;
      // (they grow in drifts: kept where a slow noise is high)
      const dr = Math.sin(x * 0.4 + 2.0) * Math.sin(z * 0.33 + 0.5) + 0.4 * Math.sin(x * 1.1 - z * 0.9);
      if (dr < 0.25 && r() < 0.93) { i--; continue; }
      // (a drift is mostly one colour, with a few strays)
      const col = r() < 0.75 ? Math.floor((Math.sin(x * 0.21 + z * 0.17) * 0.5 + 0.5) * 4.99) : Math.floor(r() * 5);
      A.set([x, groundH(x, z) - 0.01, z, 0], i * 4); B.set([0.22 + r() * 0.26, 0.016 + r() * 0.02, r(), col], i * 4); }
    const geo = flowerGeo(), g = new THREE.InstancedBufferGeometry(); g.index = geo.index; g.setAttribute('position', geo.getAttribute('position'));
    g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(B, 4)); g.instanceCount = n; g.boundingSphere = new THREE.Sphere(V(0, 0, 0), 38);
    const fl = [0xffffff, 0xff9fcf, 0xff5fae, 0xc9a6ff, 0xffe68a].map(c => lin(new THREE.Color(c)));
    scene.add(new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...U, uFl: { value: fl } }, vertexShader: FLOWER_VS, fragmentShader: FLOWER_FS, side: THREE.DoubleSide })));
  }
  // bokeh orbs (pastel, floating slowly through the air between the lens and the hills)
  const orbU = { uT: U.uT, uOrbC: { value: [0xffc2e0, 0xe2c8ff, 0xffe2a8, 0xffd0e8, 0xfff4e0, 0xffc890].map(c => lin(new THREE.Color(c))) } };
  {
    const n = Q.orbs, A = new Float32Array(n * 4), B = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { const rad = 2 + Math.pow(r(), 0.9) * 22, ang = r() * Math.PI * 2, x = Math.cos(ang) * rad, z = Math.sin(ang) * rad;
      A.set([x, groundH(x, z) + 0.5 + r() * 3.2, z, 0.03 + r() * 0.09], i * 4); B.set([Math.floor(r() * 6), 0.35 + r() * 0.5, r(), r()], i * 4); }
    const q = new THREE.PlaneGeometry(2, 2), g = new THREE.InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.getAttribute('position'));
    g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(B, 4)); g.instanceCount = n; g.boundingSphere = new THREE.Sphere(V(0, 2, 0), 30);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: orbU, vertexShader: ORB_VS, fragmentShader: ORB_FS, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }));
    m.renderOrder = 5; scene.add(m);
  }
  // (pollen and fluff: tiny bright motes drifting with the wind)
  {
    const n = 700, A = new Float32Array(n * 4), B = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { const x = (r() - 0.5) * 24, z = (r() - 0.5) * 24; A.set([x, 0.2 + r() * 3.4, z, 0.005 + r() * 0.009], i * 4); B.set([4, 0.5 + r() * 0.5, r(), 1], i * 4); }
    const q = new THREE.PlaneGeometry(2, 2), g = new THREE.InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.getAttribute('position'));
    g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(B, 4)); g.instanceCount = n; g.boundingSphere = new THREE.Sphere(V(0, 1.5, 0), 20);
    const mat = new THREE.ShaderMaterial({ uniforms: { ...orbU, uWind: U.uWind, uSun: U.uSun }, vertexShader: POLLEN_VS, fragmentShader: ORB_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const m = new THREE.Mesh(g, mat); m.renderOrder = 6; scene.add(m);
  }

  // light for the characters (MToon): a warm key from the front-left, sky from above, warm bounce off the field, and
  // the sun behind as a rim
  const hemi = new THREE.HemisphereLight(0xeadcff, 0x93a868, 0.66); scene.add(hemi);
  const key = new THREE.DirectionalLight(0xffe6d2, 2.05); key.position.set(1.3, 2.1, 2.6); scene.add(key); scene.add(key.target);
  const rim = new THREE.DirectionalLight(0xffb878, 1.7); rim.position.copy(SUN).multiplyScalar(5); scene.add(rim);

  // tall stalks right in front of a lens spot (they rise into the bottom corners of the picture, soft in the blur)
  const lensMat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: STALK_VS, fragmentShader: STALK_FS, side: THREE.DoubleSide });
  function lensGrass(spots) {
    const n = spots.length, A = new Float32Array(n * 4), B = new Float32Array(n * 4);
    spots.forEach(([x, z, h], i) => { A.set([x, groundH(x, z) - 0.01, z, r() * Math.PI * 2], i * 4); B.set([h, 0.011 + r() * 0.004, r(), 0], i * 4); });
    const geo = stalkGeo(), g = new THREE.InstancedBufferGeometry(); g.index = geo.index; g.setAttribute('position', geo.getAttribute('position')); g.setAttribute('part', geo.getAttribute('part'));
    g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(B, 4)); g.instanceCount = n; g.computeBoundingSphere(); g.boundingSphere = new THREE.Sphere(V(spots[0][0], 0, spots[0][1]), 40);
    const m = new THREE.Mesh(g, lensMat); scene.add(m); return m;
  }
  function update(t, dt) {
    U.uT.value = t;
    // (gusts: the wind rises and falls on a slow cycle, never fully still)
    U.uGust.value = 0.75 + 0.3 * Math.sin(t * 0.37) + 0.15 * Math.sin(t * 0.91 + 1.3);
    sky.position.set(0, 0, 0);
  }
  // how hard the wind blows right now at (x, z): the same waves as the grass, for hair and clothes
  function windAt(x, z, t) {
    const W = U.uWind.value, L = Math.hypot(W.x, W.y), wx = W.x / L, wz = W.y / L;
    const wave = 0.5 + 0.5 * Math.sin(t * 1.7 - (x * wx + z * wz) * 0.42);
    return (0.25 + 0.75 * wave * wave) * U.uGust.value;
  }
  return { scene, U, update, windAt, groundH, lensGrass, lights: { hemi, key, rim }, grass, sky, skyU };
}
