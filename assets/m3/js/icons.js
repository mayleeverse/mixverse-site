// Copied unchanged from the game (js/menu3d) for the website, except where marked "(website".
// The menu's ready-made 3D icons (assets/menu/menu_icons.glb, modelled in the user's Blender): ICON_music, ICON_chars,
// ICON_settings, ICON_world, ICON_profile, ICON_star, ICON_heart, ICON_sparkle. Their MX_* materials become flat
// crisp toon materials of the same colours: a two-tone shade, a sharp highlight and slightly deeper edges from a light
// of their own, so they keep their 3D look but the scene's light never touches them (the menu UI is never lit). MX_ink
// parts are inverted-hull outlines: plain ink, single-sided. Every get() is a fresh clone sharing geometry and materials.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const TOON_VS = /* glsl */`varying vec3 vN, vV; void main(){ vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = -mv.xyz; gl_Position = projectionMatrix * mv; }`;
const TOON_FS = /* glsl */`
uniform vec3 uC; uniform float uA, uGlow;
varying vec3 vN, vV;
void main(){
  vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; vec3 v = normalize(vV), L = normalize(vec3(-0.45, 0.68, 0.58));
  float w = dot(n, L) * 0.5 + 0.5;
  vec3 c = uC * (0.74 + 0.32 * smoothstep(0.25, 0.7, w));
  c = mix(c, vec3(1.0), smoothstep(0.93, 0.965, dot(reflect(-L, n), v)) * 0.6);
  c = mix(c, c * 0.8, pow(1.0 - max(dot(n, v), 0.0), 3.0) * 0.45);
  c += uC * uGlow;
  gl_FragColor = vec4(c, uA);
  #include <colorspace_fragment>
}`;
const MATS = {};
export function toonMat(hex, key) {
  const k = key || String(hex); if (MATS[k]) return MATS[k];
  const c = hex.isColor ? hex.clone() : new THREE.Color(hex);
  return (MATS[k] = new THREE.ShaderMaterial({ uniforms: { uC: { value: c }, uA: { value: 2.0 }, uGlow: { value: 0 } }, vertexShader: TOON_VS, fragmentShader: TOON_FS }));
}
function inkMat(c) {
  if (MATS.__ink) return MATS.__ink;
  const m = new THREE.MeshBasicMaterial({ color: c, side: THREE.FrontSide });
  m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\n\tgl_FragColor.a = 2.0;'); }; m.customProgramCacheKey = () => 'mx-crisp-ink';
  return (MATS.__ink = m);
}

let P = null;
export function loadIcons(base = '') {
  if (P) return P;
  P = new GLTFLoader().loadAsync(base + 'assets/menu/menu_icons.glb').then((g) => {
    const root = g.scene, icons = {};
    root.traverse((o) => {
      if (!o.isMesh) return;
      const m = o.material, nm = m?.name || '';
      o.material = /ink/i.test(nm) ? inkMat(m.color) : toonMat(m.color, nm);
      o.renderOrder = 9; o.frustumCulled = false;
    });
    for (const c of [...root.children]) if (/^ICON_/.test(c.name)) {
      c.position.set(0, 0, 0); c.updateMatrixWorld(true);
      const b = new THREE.Box3().setFromObject(c), ctr = b.getCenter(new THREE.Vector3()), sz = b.getSize(new THREE.Vector3());
      icons[c.name.slice(5)] = { node: c, ctr, size: Math.max(sz.x, sz.y) };
    }
    return {
      names: Object.keys(icons),
      // a clone of one icon, centred, scaled so its larger side is 'h' units
      get(name, h = 1) {
        const I = icons[name] || icons.sparkle; if (!I) return new THREE.Group();
        const outer = new THREE.Group(), inner = I.node.clone(true); inner.position.copy(I.ctr).multiplyScalar(-1);
        const s = new THREE.Group(); s.scale.setScalar(h / I.size); s.add(inner); outer.add(s); return outer;
      },
    };
  }).catch((e) => { console.warn('menu icons:', e); return { names: [], get: () => new THREE.Group() }; });
  return P;
}
