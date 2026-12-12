// Copied unchanged from the game (js/menu3d) for the website, except where marked "(website".
// The menu meadow's camera lens: the scene is drawn into a high-range picture (4x multisampled, with its depth), then a
// real-lens depth of field (soft round blur that grows with distance from the focus, near things blurring over what's
// behind them), a soft glow round the bright sun-lit edges, motion blur along the camera's movement (on bass hits),
// a gentle highlight roll-off and warm pastel grade, a soft vignette, a touch of lens fringe at the edges and fine grain.
// The blurs run at half and quarter size, so the whole chain costs a few full-screen passes.
// Golden hour (step 6): god rays streaming from the low sun through the gaps in the blossom (a radial blur of the sky
// seen past everything near, at quarter size), a big warm glow round the sun, an anamorphic streak and ghost flares that
// dim when branches cover the sun, warm light leaks drifting at the frame's edges. None of it - nor the bloom, the grade,
// the grain, the vignette or the blurs - touches anything marked crisp (the menu words): those keep their own colours.
// A barrel (fisheye) warp for the one shot that asks for it.
import * as THREE from 'three';

const QUAD_VS = /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

// half size: colour + signed circle of confusion (px at half size; negative = nearer than the focus)
const PREP_FS = /* glsl */`
uniform sampler2D tCol, tDep; uniform vec2 uTexel; uniform float uNear, uFar, uFocus, uAperture, uMaxR, uBand;
varying vec2 vUv;
float viewZ(float d){ return (uNear * uFar) / ((uFar - uNear) * d - uFar); }
void main(){
  vec3 c = (texture2D(tCol, vUv + uTexel * vec2(-0.5, -0.5)).rgb + texture2D(tCol, vUv + uTexel * vec2(0.5, -0.5)).rgb + texture2D(tCol, vUv + uTexel * vec2(-0.5, 0.5)).rgb + texture2D(tCol, vUv + uTexel * vec2(0.5, 0.5)).rgb) * 0.25;
  if (!(c.r >= 0.0 && c.g >= 0.0 && c.b >= 0.0 && c.r < 6e4 && c.g < 6e4 && c.b < 6e4)) c = vec3(0.0);   // (a bad pixel would spread into a black disc)
  float z = -viewZ(texture2D(tDep, vUv).x);
  float c0 = (z - uFocus) / max(z, 1e-3) * uAperture; float coc = clamp(sign(c0) * max(abs(c0) - uBand, 0.0), -uMaxR, uMaxR);   // (a band round the focus stays fully sharp)
  float crisp = step(1.5, texture2D(tCol, vUv).a);   // (marked as crisp UI in the scene: the words keep a hard edge)
  gl_FragColor = vec4(min(c, vec3(24.0)), mix(coc, 0.0, crisp) + crisp * 100.0);   // (crisp UI is treated as in focus: it never spreads a blur)
}`;
// half size: gather the blur (golden-angle taps); a tap only spreads onto here if its own circle reaches this far, and
// things behind only as far as this pixel's own circle, so a sharp subject never gets haloed by the blurred background
const GATHER_FS = /* glsl */`
uniform sampler2D tPrep; uniform vec2 uTexel; uniform float uMaxR, uSoft;
varying vec2 vUv;
void main(){
  vec4 c0 = texture2D(tPrep, vUv); float crisp = step(50.0, c0.a); c0.a -= crisp * 100.0; float a0 = abs(c0.a);
  vec3 acc = c0.rgb; float wsum = 1.0, nearW = 0.0, backW = 0.0;
  const int N = 28;
  for (int i = 1; i < N; i++){
    float fi = float(i), r = sqrt(fi / float(N)) * uMaxR, th = fi * 2.39996;
    vec2 o = vec2(cos(th), sin(th)) * r;
    vec4 s = texture2D(tPrep, vUv + o * uTexel); s.a -= step(50.0, s.a) * 100.0;
    float behind = step(c0.a + 0.5, s.a);
    float reach = mix(abs(s.a), min(abs(s.a), max(a0, uSoft * (1.0 - crisp) * step(a0 + 3.0, s.a))), behind);   // (the background reaches a little way over a sharp edge: a lens's soft falloff, no cut-out)
    float w = clamp(reach - r + 1.0, 0.0, 1.0);
    acc += s.rgb * w; wsum += w;
    nearW += w * step(s.a, -1.0) * step(s.a, c0.a - 0.5); backW += w * step(a0 + 3.0, s.a);   // (only a real jump to the background softens an edge, not her own curves)
  }
  float cover = clamp(nearW / float(N) * 3.0, 0.0, 1.0);
  float edge = clamp(backW / float(N) * 2.5, 0.0, 1.0) * 0.55 * (1.0 - crisp);
  gl_FragColor = vec4(acc / wsum, max(max(clamp((a0 - 0.6) / 1.4, 0.0, 1.0), cover), edge));
}`;
const BRIGHT_FS = /* glsl */`
uniform sampler2D tSrc; uniform vec2 uTexel; varying vec2 vUv;
void main(){ vec3 c = vec3(0.0); for (int i = 0; i < 4; i++){ vec2 o = vec2(float(i % 2) - 0.5, float(i / 2) - 0.5) * uTexel; c += texture2D(tSrc, vUv + o).rgb; } c *= 0.25;
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); gl_FragColor = vec4(c * smoothstep(0.95, 2.4, l), 1.0); }`;
const BLUR_FS = /* glsl */`
uniform sampler2D tSrc; uniform vec2 uDir; varying vec2 vUv;
void main(){ vec3 c = texture2D(tSrc, vUv).rgb * 0.227;
  c += (texture2D(tSrc, vUv + uDir * 1.385).rgb + texture2D(tSrc, vUv - uDir * 1.385).rgb) * 0.316;
  c += (texture2D(tSrc, vUv + uDir * 3.231).rgb + texture2D(tSrc, vUv - uDir * 3.231).rgb) * 0.07;
  gl_FragColor = vec4(c, 1.0); }`;
// quarter size: what can shine rays - the sky and the far haze seen past everything near, weighted toward the sun
const RMASK_FS = /* glsl */`
uniform sampler2D tSrc, tDep; uniform vec2 uTexel; uniform float uNear, uFar, uAsp; uniform vec3 uSunP;
varying vec2 vUv;
float viewZ(float d){ return (uNear * uFar) / ((uFar - uNear) * d - uFar); }
void main(){
  vec3 c = vec3(0.0); float sky = 0.0;
  for (int i = 0; i < 4; i++){ vec2 o = vec2(float(i % 2) - 0.5, float(i / 2) - 0.5) * uTexel; c += texture2D(tSrc, vUv + o).rgb; sky += smoothstep(180.0, 700.0, -viewZ(texture2D(tDep, vUv + o).x)); }
  c *= 0.25; sky *= 0.25;
  float r = length((vUv - uSunP.xy) * vec2(uAsp, 1.0)), l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  gl_FragColor = vec4(min(c, vec3(8.0)) * sky * smoothstep(0.9, 2.6, l) * (0.08 + 0.92 * exp(-r * 3.2)), 1.0);
}`;
// quarter size: march toward the sun, summing what shines (two passes, the second finer)
const RBLUR_FS = /* glsl */`
uniform sampler2D tSrc; uniform vec3 uSunP; uniform float uLen, uDecay;
varying vec2 vUv;
void main(){
  vec2 uv = vUv, st = (uSunP.xy - vUv) * uLen / 18.0; vec3 acc = vec3(0.0); float w = 1.0, ws = 0.0;
  for (int i = 0; i < 18; i++){ acc += texture2D(tSrc, clamp(uv, 0.001, 0.999)).rgb * w; ws += w; w *= uDecay; uv += st; }
  gl_FragColor = vec4(acc / ws, 1.0);
}`;
// 1x1: how much of the sun is uncovered (the share of taps round it that see the sky), so the flares dim behind branches
const OCC_FS = /* glsl */`
uniform sampler2D tDep; uniform float uNear, uFar, uAsp; uniform vec3 uSunP;
varying vec2 vUv;
float viewZ(float d){ return (uNear * uFar) / ((uFar - uNear) * d - uFar); }
void main(){
  float v = 0.0;
  for (int i = 0; i < 24; i++){ float fi = float(i), r = sqrt((fi + 0.5) / 24.0) * 0.022, th = fi * 2.39996; vec2 uv = uSunP.xy + vec2(cos(th) / uAsp, sin(th)) * r;
    float inside = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
    v += mix(1.0, smoothstep(180.0, 700.0, -viewZ(texture2D(tDep, uv).x)), inside); }
  gl_FragColor = vec4(v / 24.0, 0.0, 0.0, 1.0);
}`;
// full size: sharp vs blurred by the circle, glow, rays, flares, leaks, roll-off, grade (the crisp UI untouched)
const COMP_FS = /* glsl */`
uniform sampler2D tCol, tDep, tBlur, tBloom, tRays, tOcc, tHaze; uniform float uNear, uFar, uFocus, uAperture, uBloom, uExpo, uSat, uBand, uRays, uFlare, uLeak, uT, uAsp, uHaze, uHot;
uniform vec3 uLift, uGain, uSunP, uSunC;
varying vec2 vUv;
float disc(vec2 p, vec2 c, float r, float soft){ return 1.0 - smoothstep(r * (1.0 - soft), r, length((p - c) * vec2(uAsp, 1.0))); }
float viewZ(float d){ return (uNear * uFar) / ((uFar - uNear) * d - uFar); }
float hh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float vnz(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hh(i), hh(i + vec2(1.0, 0.0)), f.x), mix(hh(i + vec2(0.0, 1.0)), hh(i + vec2(1.0, 1.0)), f.x), f.y); }
void main(){
  // (step 8: the heat shimmer over Alki's fires - the picture wavers where the haze mask says the hot air is, rising; a
  // pixel marked crisp neither moves nor is pulled from)
  vec2 uv = vUv;
  if (uHaze > 0.001 && texture2D(tCol, vUv).a < 1.5) { float hm = texture2D(tHaze, vUv).r;
    if (hm > 0.002) { vec2 o = vec2(vnz(vUv * vec2(46.0, 26.0) + vec2(0.0, -uT * 2.6)) + 0.5 * vnz(vUv * vec2(97.0, 61.0) + vec2(3.1, -uT * 4.1)), vnz(vUv * vec2(39.0, 31.0) + vec2(7.3, -uT * 3.0))) - vec2(0.75, 0.5);
      o *= min(hm, 1.0) * uHaze * vec2(0.0042, 0.006); if (texture2D(tCol, vUv + o).a < 1.5) uv = vUv + o; } }
  vec3 s = texture2D(tCol, uv).rgb;
  float z = -viewZ(texture2D(tDep, uv).x);
  float coc = max(abs((z - uFocus) / max(z, 1e-3) * uAperture) - uBand, 0.0);
  vec4 b = texture2D(tBlur, uv);
  float k = max(clamp((coc - 0.6) / 1.4, 0.0, 1.0), b.a) * (1.0 - step(1.5, texture2D(tCol, vUv).a));   // (the words stay sharp at any distance)
  vec3 c = mix(s, b.rgb, k);
  float ck = step(1.5, texture2D(tCol, vUv).a), nk = 1.0 - ck;   // (crisp UI: no light laid over it)
  c += texture2D(tBloom, vUv).rgb * uBloom * nk;
  // the low sun: rays, a big warm glow, an anamorphic streak and ghosts along the line through the middle (all dimmed by
  // how much of the sun the branches cover), and warm leaks drifting at the edges
  float S = uSunP.z * texture2D(tOcc, vec2(0.5)).r;
  vec3 L = texture2D(tRays, vUv).rgb * uRays * uSunP.z;
  vec2 d0 = (vUv - uSunP.xy) * vec2(uAsp, 1.0); float r0 = length(d0);
  vec3 fl = uSunC * (exp(-r0 * 3.4) * 0.07 + exp(-r0 * 12.0) * 0.32);
  fl += vec3(1.0, 0.55, 0.78) * exp(-abs(d0.y) * 110.0) * exp(-abs(d0.x) * 1.6) * 0.7;
  vec2 ax = vec2(0.5) - uSunP.xy;
  fl += vec3(1.0, 0.45, 0.7) * disc(vUv, uSunP.xy + ax * 0.55, 0.045, 0.5) * 0.1;
  fl += vec3(1.0, 0.8, 0.35) * disc(vUv, uSunP.xy + ax * 0.95, 0.085, 0.35) * 0.06;
  fl += vec3(0.7, 0.55, 1.0) * disc(vUv, uSunP.xy + ax * 1.3, 0.028, 0.4) * 0.14;
  fl += vec3(0.5, 0.85, 1.0) * disc(vUv, uSunP.xy + ax * 2.05, 0.06, 0.6) * 0.07;
  fl += vec3(1.0, 0.6, 0.3) * disc(vUv, uSunP.xy - ax * 0.28, 0.032, 0.5) * 0.09;
  { float rr = length((vUv - (uSunP.xy + ax * 1.6)) * vec2(uAsp, 1.0)); fl += vec3(0.8, 0.6, 1.0) * smoothstep(0.03, 0.0, abs(rr - 0.2)) * 0.035; }   // (a faint halo ring)
  L += fl * uFlare * S;
  vec2 p1 = vec2(-0.04, 0.78 + 0.12 * sin(uT * 0.11)), p2 = vec2(1.05, 0.22 + 0.16 * sin(uT * 0.083 + 2.0)), p3 = vec2(0.28 + 0.22 * sin(uT * 0.05), 1.07);
  vec3 lk = vec3(1.0, 0.48, 0.22) * exp(-length((vUv - p1) * vec2(uAsp, 1.0)) * 3.6) + vec3(1.0, 0.36, 0.62) * exp(-length((vUv - p2) * vec2(uAsp, 1.0)) * 4.2) + vec3(1.0, 0.72, 0.36) * exp(-length((vUv - p3) * vec2(uAsp, 1.0)) * 4.6);
  L += lk * uLeak * (0.8 + 0.2 * sin(uT * 0.7));
  c += L * nk;
  c *= mix(uExpo, 1.0, ck);
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722)), kn = 0.78;
  if (l > kn) { float lm = kn + (l - kn) / (1.0 + (l - kn) / (1.6 - kn)); c *= lm / l; c = mix(c, vec3(lm), clamp((l - kn) * 0.45, 0.0, 0.22)); }   // (bright skin rolls toward white like film, not toward red)
  c = mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, uSat);
  c = c * uGain + uLift * (1.0 - c);
  // (step 8, Alki's fire: a hot, contrasty grade - deeper blacks, an S-curve, shadows pushed to oxblood, highlights to amber)
  if (uHot > 0.001) { vec3 h = clamp(c, 0.0, 1.6); float L = dot(h, vec3(0.2126, 0.7152, 0.0722));
    h = mix(vec3(L), h, 1.18); h = max(h - 0.012, 0.0) * 1.04; vec3 sc = clamp(h, 0.0, 1.0); h = mix(h, sc * sc * (3.0 - 2.0 * sc) + max(h - 1.0, 0.0), 0.5);
    h *= mix(vec3(1.0, 0.8, 0.76), vec3(1.06, 0.97, 0.88), smoothstep(0.0, 0.55, L)); h += vec3(0.012, 0.0, 0.002) * (1.0 - smoothstep(0.0, 0.25, L));
    c = mix(c, h, uHot); }
  c = mix(c, s, ck);
  gl_FragColor = vec4(max(c, 0.0), ck);
}`;
// to the screen: motion blur, lens fringe, vignette, grain
const FINAL_FS = /* glsl */`
uniform sampler2D tSrc; uniform vec2 uMB, uRes; uniform float uT, uVig, uCA, uGrain, uFade, uKB, uFish; uniform vec3 uFadeC;
varying vec2 vUv;
float hs(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){
  vec2 uv = vUv, d = uv - 0.5;
  // (the fisheye shot: a barrel warp - the middle swells, the edges bow - scaled so the corners stay filled)
  if (uFish > 0.001) { vec2 a = vec2(uRes.x / uRes.y, 1.0), q = d * a; float r2 = dot(q, q), m2 = dot(a * 0.5, a * 0.5); uv = 0.5 + d * (1.0 + uFish * r2) / (1.0 + uFish * m2); d = uv - 0.5; }
  vec4 s0 = texture2D(tSrc, uv); float ck = step(0.5, s0.a);
  vec3 c;
  float mbl = length(uMB * uRes);
  if (mbl > 0.6 && ck < 0.5) { c = vec3(0.0); for (int i = 0; i < 8; i++){ float f = float(i) / 7.0 - 0.5; c += texture2D(tSrc, uv + uMB * f).rgb; } c /= 8.0; }
  else c = s0.rgb;
  // (the kick: a soft full-frame gaussian that hits on the kick and eases off; skip double-blurring when motion blur is already active)
  if (uKB > 0.05 && mbl <= 0.6 && ck < 0.5) { vec2 px = uKB / 720.0 * vec2(uRes.y / uRes.x, 1.0); vec3 g = c * 0.2;
    for (int i = 0; i < 8; i++) { float a = float(i) * 0.7854; vec2 o = vec2(cos(a), sin(a)) * px; g += texture2D(tSrc, uv + o).rgb * 0.06 + texture2D(tSrc, uv + o * 0.5).rgb * 0.04; }
    c = g; }
  float r2 = dot(d, d);
  if (uCA + uFish * 2.0 > 0.0 && ck < 0.5) { vec2 o = d * r2 * (uCA + uFish * 2.5) * 0.012; c.r = mix(c.r, texture2D(tSrc, uv - o).r, 0.85); c.b = mix(c.b, texture2D(tSrc, uv + o).b, 0.85); }
  c *= mix(vec3(1.0), vec3(mix(1.0, smoothstep(0.95, 0.15, r2 * 1.6), uVig + uFish * 0.4)) * vec3(1.0, 0.985, 0.975), 1.0 - ck);
  c = mix(c, uFadeC, uFade);
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
  gl_FragColor.rgb += (hs(vUv * uRes + fract(uT) * 91.7) - 0.5) * uGrain * (1.0 - ck);
}`;

export function createPost(renderer) {
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), qs = new THREE.Scene(); quad.frustumCulled = false; qs.add(quad);
  const mk = (fs, u) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: QUAD_VS, fragmentShader: fs, depthTest: false, depthWrite: false });
  const HF = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
  let W = 0, H = 0, rtScene, rtPrep, rtBlur, rtB1, rtB2, rtComp, rtR1, rtR2, rtOcc, rtH;
  const P = { focus: 4, aperture: 6, maxR: 14, band: 2.5, soft: 3, bloom: 0.3, expo: 0.92, sat: 1.0, mb: new THREE.Vector2(), vig: 0.55, ca: 0.6, grain: 0.012, fade: 0, fadeC: new THREE.Color(1, 1, 1), lift: new THREE.Vector3(0.012, 0.004, 0.018), gain: new THREE.Vector3(1.0, 0.985, 0.97), samples: 4,
    sun: new THREE.Vector3(0.5, 1.2, 0), sunC: new THREE.Color(1.0, 0.78, 0.55), rays: 0.3, flare: 0.9, leak: 0.07, fish: 0,
    hot: 0, haze: 0, hazeScene: null };   // (step 8: Alki's fire - the hot grade, and the shimmer over the fires: a scene of haze cards drawn as a mask)
  const U = {
    prep: { tCol: { value: null }, tDep: { value: null }, uTexel: { value: new THREE.Vector2() }, uNear: { value: 0.1 }, uFar: { value: 1000 }, uFocus: { value: 4 }, uAperture: { value: 6 }, uMaxR: { value: 14 }, uBand: { value: 0 } },
    gather: { tPrep: { value: null }, uTexel: { value: new THREE.Vector2() }, uMaxR: { value: 14 }, uSoft: { value: 1 } },
    bright: { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() } },
    blur: { tSrc: { value: null }, uDir: { value: new THREE.Vector2() } },
    comp: { tCol: { value: null }, tDep: { value: null }, tBlur: { value: null }, tBloom: { value: null }, tRays: { value: null }, tOcc: { value: null }, uNear: { value: 0.1 }, uFar: { value: 1000 }, uFocus: { value: 4 }, uAperture: { value: 6 }, uBloom: { value: 0.35 }, uExpo: { value: 1 }, uSat: { value: 1.06 }, uBand: { value: 0 }, uLift: { value: P.lift }, uGain: { value: P.gain }, tHaze: { value: null }, uHaze: { value: 0 }, uHot: { value: 0 },
      uRays: { value: 0.5 }, uFlare: { value: 1 }, uLeak: { value: 0.1 }, uT: { value: 0 }, uAsp: { value: 16 / 9 }, uSunP: { value: P.sun }, uSunC: { value: P.sunC } },
    rmask: { tSrc: { value: null }, tDep: { value: null }, uTexel: { value: new THREE.Vector2() }, uNear: { value: 0.1 }, uFar: { value: 1000 }, uAsp: { value: 16 / 9 }, uSunP: { value: P.sun } },
    rblur: { tSrc: { value: null }, uSunP: { value: P.sun }, uLen: { value: 0.9 }, uDecay: { value: 0.955 } },
    occ: { tDep: { value: null }, uNear: { value: 0.1 }, uFar: { value: 1000 }, uAsp: { value: 16 / 9 }, uSunP: { value: P.sun } },
    final: { tSrc: { value: null }, uMB: { value: new THREE.Vector2() }, uRes: { value: new THREE.Vector2() }, uT: { value: 0 }, uVig: { value: 0.55 }, uCA: { value: 0.6 }, uGrain: { value: 0.012 }, uFade: { value: 0 }, uKB: { value: 0 }, uFish: { value: 0 }, uFadeC: { value: P.fadeC } },
  };
  const M = { prep: mk(PREP_FS, U.prep), gather: mk(GATHER_FS, U.gather), bright: mk(BRIGHT_FS, U.bright), blur: mk(BLUR_FS, U.blur), comp: mk(COMP_FS, U.comp), final: mk(FINAL_FS, U.final), rmask: mk(RMASK_FS, U.rmask), rblur: mk(RBLUR_FS, U.rblur), occ: mk(OCC_FS, U.occ) };
  const sz = new THREE.Vector2();
  let warmedPost = false;
  function warmPost() {
    if (warmedPost || !renderer.compileAsync) return; warmedPost = true;
    const prev = renderer.getRenderTarget();
    try {
      for (const [k, rt] of [['prep', rtPrep], ['gather', rtBlur], ['bright', rtB1], ['blur', rtB2], ['rmask', rtR1], ['rblur', rtR2], ['occ', rtOcc], ['comp', rtComp], ['final', null]]) {
        quad.material = M[k]; renderer.setRenderTarget(rt); renderer.compileAsync(qs, cam).catch(() => {});
      }
    } catch (e) {} finally { renderer.setRenderTarget(prev); }
  }
  function ensure() {
    renderer.getDrawingBufferSize(sz); const w = Math.max(2, sz.x | 0), h = Math.max(2, sz.y | 0);
    const msaa = renderer.getPixelRatio() > 1.35 ? Math.min(P.samples, 2) : P.samples;
    if (w === W && h === H && rtScene && rtScene.samples === msaa) return; W = w; H = h;
    for (const rt of [rtScene, rtPrep, rtBlur, rtB1, rtB2, rtComp, rtR1, rtR2, rtOcc, rtH]) rt?.dispose();
    rtScene = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: msaa, depthBuffer: true });
    rtScene.depthTexture = new THREE.DepthTexture(W, H); rtScene.depthTexture.type = THREE.UnsignedIntType;
    const hw = Math.max(1, W >> 1), hh = Math.max(1, H >> 1), qw = Math.max(1, W >> 2), qh = Math.max(1, H >> 2);
    // (rtPrep is nearest-filtered: a filtered tap would blend the crisp flag (+100) into its neighbours and halo the words)
    rtPrep = new THREE.WebGLRenderTarget(hw, hh, { ...HF, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); rtBlur = new THREE.WebGLRenderTarget(hw, hh, HF);
    rtB1 = new THREE.WebGLRenderTarget(qw, qh, HF); rtB2 = new THREE.WebGLRenderTarget(qw, qh, HF);
    rtComp = new THREE.WebGLRenderTarget(W, H, HF);
    rtR1 = new THREE.WebGLRenderTarget(qw, qh, HF); rtR2 = new THREE.WebGLRenderTarget(qw, qh, HF); rtOcc = new THREE.WebGLRenderTarget(1, 1, { ...HF, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    rtH = new THREE.WebGLRenderTarget(qw, qh, HF);
    warmPost();
  }
  function pass(m, target) { quad.material = m; renderer.setRenderTarget(target); renderer.render(qs, cam); }
  // scale: the blur sizes are given for a 1280-wide picture and scaled to the real one
  const overCam = new THREE.PerspectiveCamera(), _cc = new THREE.Color();
  function render(scene, camera, t = 0, over = null) {
    ensure();
    const k = W / 1280, prevAuto = renderer.autoClear; renderer.autoClear = true;
    renderer.setRenderTarget(rtScene); renderer.clear(); renderer.render(scene, camera);
    // (things drawn over the finished scene, e.g. the menu words: drawn through the same lens with their depth squeezed into
    // the nearest quarter of the depth range, so nothing in the scene can cut them while they still sort among themselves;
    // the scene's own depth stays as it was for the focus blur, and they are marked crisp, so they never blur or spread one)
    if (over) { overCam.copy(camera, false); const e = overCam.projectionMatrix.elements; for (let c = 0; c < 4; c++) e[c * 4 + 2] = 0.25 * e[c * 4 + 2] - 0.75 * e[c * 4 + 3];
      overCam.projectionMatrixInverse.copy(overCam.projectionMatrix).invert(); renderer.autoClear = false; renderer.render(over, overCam); renderer.autoClear = true; }
    const maxR = Math.min(P.maxR * k * 0.5, 24);
    Object.assign(U.prep.uTexel.value.set(1 / W, 1 / H), {}); U.prep.tCol.value = rtScene.texture; U.prep.tDep.value = rtScene.depthTexture;
    U.prep.uNear.value = U.comp.uNear.value = camera.near; U.prep.uFar.value = U.comp.uFar.value = camera.far;
    U.prep.uFocus.value = U.comp.uFocus.value = P.focus; U.prep.uAperture.value = P.aperture * k * 0.5; U.comp.uAperture.value = P.aperture * k; U.prep.uMaxR.value = U.gather.uMaxR.value = maxR; U.prep.uBand.value = P.band * k * 0.5; U.comp.uBand.value = P.band * k; U.gather.uSoft.value = P.soft * k * 0.5;
    pass(M.prep, rtPrep);
    U.gather.tPrep.value = rtPrep.texture; U.gather.uTexel.value.set(1 / rtPrep.width, 1 / rtPrep.height); pass(M.gather, rtBlur);
    U.bright.tSrc.value = rtPrep.texture; U.bright.uTexel.value.set(1 / rtPrep.width, 1 / rtPrep.height); pass(M.bright, rtB1);
    for (let i = 0; i < 2; i++) { U.blur.tSrc.value = rtB1.texture; U.blur.uDir.value.set((1 + i) / rtB1.width, 0); pass(M.blur, rtB2); U.blur.tSrc.value = rtB2.texture; U.blur.uDir.value.set(0, (1 + i) / rtB1.height); pass(M.blur, rtB1); }
    // (the sun's rays: only when the sun is anywhere near the picture)
    const asp = W / H; U.comp.uAsp.value = U.rmask.uAsp.value = U.occ.uAsp.value = asp; U.comp.uT.value = t;
    if (P.sun.z > 0.002) {
      U.occ.tDep.value = U.rmask.tDep.value = rtScene.depthTexture; U.occ.uNear.value = U.rmask.uNear.value = camera.near; U.occ.uFar.value = U.rmask.uFar.value = camera.far; pass(M.occ, rtOcc);
      U.rmask.tSrc.value = rtPrep.texture; U.rmask.uTexel.value.set(1 / rtPrep.width, 1 / rtPrep.height); pass(M.rmask, rtR1);
      U.rblur.tSrc.value = rtR1.texture; U.rblur.uLen.value = 0.85; U.rblur.uDecay.value = 0.96; pass(M.rblur, rtR2);
      U.rblur.tSrc.value = rtR2.texture; U.rblur.uLen.value = 0.22; U.rblur.uDecay.value = 0.99; pass(M.rblur, rtR1);
    }
    U.comp.tRays.value = rtR1.texture; U.comp.tOcc.value = rtOcc.texture; U.comp.uRays.value = P.sun.z > 0.002 ? P.rays : 0; U.comp.uFlare.value = P.sun.z > 0.002 ? P.flare : 0; U.comp.uLeak.value = P.leak;
    Object.assign(U.comp, {}); U.comp.tCol.value = rtScene.texture; U.comp.tDep.value = rtScene.depthTexture; U.comp.tBlur.value = rtBlur.texture; U.comp.tBloom.value = rtB1.texture;
    // (the heat shimmer's mask: the haze cards over the fires, at quarter size, each tested against the scene's depth in its own shader)
    const hz = P.haze > 0.001 && P.hazeScene;
    if (hz) { const hs = P.hazeScene, hu = hs.userData.U; if (hu) { hu.tDep.value = rtScene.depthTexture; hu.uRes.value.set(rtH.width, rtH.height); hu.uNear.value = camera.near; hu.uFar.value = camera.far; }
      renderer.getClearColor(_cc); const ca = renderer.getClearAlpha(); renderer.setRenderTarget(rtH); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(hs, camera); renderer.setClearColor(_cc, ca); }
    U.comp.tHaze.value = rtH.texture; U.comp.uHaze.value = hz ? P.haze : 0; U.comp.uHot.value = P.hot || 0;
    U.comp.uBloom.value = P.bloom; U.comp.uExpo.value = P.expo; U.comp.uSat.value = P.sat; pass(M.comp, rtComp);
    U.final.tSrc.value = rtComp.texture; U.final.uMB.value.copy(P.mb); U.final.uRes.value.set(W, H); U.final.uT.value = t; U.final.uVig.value = P.vig; U.final.uCA.value = P.ca; U.final.uGrain.value = P.grain; U.final.uFade.value = P.fade; U.final.uKB.value = P.kb || 0; U.final.uFish.value = P.fish || 0;
    pass(M.final, null);
    renderer.autoClear = prevAuto;
  }
  function dispose() { for (const rt of [rtScene, rtPrep, rtBlur, rtB1, rtB2, rtComp, rtR1, rtR2, rtOcc, rtH]) rt?.dispose(); W = H = 0; }
  return { P, render, dispose, get size() { return [W, H]; }, get rt() { ensure(); return rtScene; }, get rtH() { return rtH; } };   // (rt: the scene target, for building shaders ahead)
}
