// The website's world: the game's own menu meadow (meadow.js, scenery.js, post.js from js/menu3d - the long grass rolling
// in the wind, cosmos, cherry trees, petals, the dreamy town on the horizon, the golden-hour lens) with the festival
// stage modelled in Blender (assets/m3/stage/stage.glb) standing in it. The grass lies flat under the stage's footprint.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { createMeadow, SUN } from './js/meadow.js';
import { createScenery } from './js/scenery.js';
import { createPost } from './js/post.js';

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export function createEnv(R, o = {}) {
  const Q = o.mobile ? { near: 50000, mid: 22000, stalks: 400, flowers: 1100, orbs: 24, cosmos: 500, petals: 350 } : { near: 140000, mid: 60000, cosmos: 1100, petals: 700 };
  const meadow = createMeadow(Q), scenery = createScenery(meadow, Q), post = createPost(R), scene = meadow.scene;
  const SX = 0, SZ = -1.2, groundY = meadow.groundH(SX, SZ), deckY = groundY + 0.82;
  // (the stage's footprint: the grass lies flat under it and round its steps)
  meadow.U.uBed.value.set(SX, SZ + 0.5, 6.0, 3.2); meadow.U.uBedX.value.set(1, 0, 1, 0);
  const stage = new THREE.Group(); stage.position.set(SX, groundY, SZ); scene.add(stage);
  const toon = (() => { const d = new Uint8Array([110, 185, 255]); const t = new THREE.DataTexture(d, 3, 1, THREE.RedFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
  const glow = [], U = { uT: { value: 0 }, uBeat: { value: 0 }, uKick: { value: 0 }, tLogo: { value: null } };
  new THREE.TextureLoader().load('assets/logo.webp', (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; U.tLogo.value = t; });
  // the LED wall: a grid of round LEDs showing the logo over a beat-driven equaliser and sweeping candy colours
  const screenMat = new THREE.ShaderMaterial({ uniforms: U,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uT, uBeat, uKick; uniform sampler2D tLogo; varying vec2 vUv;
      vec3 candy(float x){ return 0.6 + 0.4 * cos(6.2831 * (x + vec3(0.0, 0.33, 0.67))); }
      void main(){ vec2 uv = 1.0 - vUv, g = vec2(160.0, 75.0), c = (floor(uv * g) + 0.5) / g, f = fract(uv * g) - 0.5;
        float dot = smoothstep(0.5, 0.32, length(f));
        vec3 bg = mix(vec3(0.16, 0.05, 0.2), candy(c.x * 0.6 + uT * 0.05) * 0.35, 0.6);
        float bars = 16.0, bi = floor(c.x * bars), h = 0.18 + 0.55 * abs(sin(bi * 1.7 + uT * 2.3)) * (0.55 + 0.45 * uKick) + 0.08 * sin(uT * 7.0 + bi);
        vec3 col = bg; if (c.y < h * 0.62 && fract(c.x * bars) > 0.12) col = candy(bi / bars + uT * 0.1) * (0.9 + 0.3 * step(h * 0.62 - 0.03, c.y));
        float wf = 0.46 + 0.015 * uBeat, hf = wf * 2.14 / 2.2; vec2 lu = vec2((c.x - 0.5) / wf + 0.5, (c.y - 0.6) / hf + 0.5);
        vec4 L = (lu.x > 0.0 && lu.x < 1.0 && lu.y > 0.0 && lu.y < 1.0) ? texture2D(tLogo, vec2(1.0 - lu.x, lu.y)) : vec4(0.0);
        col = mix(col, L.rgb * (1.0 + uBeat * 0.25), L.a);
        gl_FragColor = vec4(col * dot * (1.2 + uBeat * 0.4) + vec3(0.03, 0.0, 0.04), 2.0);
      }` });
  const ready = new Promise((res) => {
    const L = new GLTFLoader(); L.setMeshoptDecoder(MeshoptDecoder);
    L.load('assets/m3/stage/stage.glb', (g) => {
      const MATS = new Map();
      g.scene.traverse((m) => { if (!m.isMesh) return; m.castShadow = false;
        if (m.name === 'SCREEN') { m.material = screenMat; return; }
        const src = m.material, key = src.name; let nm = MATS.get(key);
        if (!nm) { const emit = /_E$/.test(key); nm = emit ? new THREE.MeshBasicMaterial({ color: src.color }) : new THREE.MeshToonMaterial({ color: src.color, gradientMap: toon }); if (emit) glow.push(nm); MATS.set(key, nm); }
        m.material = nm; });
      stage.add(g.scene); res();
    }, undefined, (e) => { console.warn('stage', e); res(); });
  });
  const _sp = new THREE.Vector3(), _fw = new THREE.Vector3();
  function update(t, dt, cam, beat, kick, focus) {
    meadow.U.uPress.value.set(SX, SZ + 2.4, 0.0, 0.0);
    meadow.update(t, dt); scenery.update(t, dt, cam);
    U.uT.value = t; U.uBeat.value = Math.pow(1 - (((beat % 1) + 1) % 1), 4); U.uKick.value = kick;
    glow.forEach((m, i) => { const base = m.userData.base || (m.userData.base = m.color.clone()); m.color.copy(base).multiplyScalar(0.85 + 0.35 * Math.max(0, Math.sin(beat * Math.PI * 0.5 + i))); });
    post.P.focus = Math.max(0.5, focus ?? 8);
    _sp.copy(cam.position).addScaledVector(SUN, 800).project(cam); cam.getWorldDirection(_fw);
    const k = clamp((_fw.dot(SUN) - 0.42) / 0.4, 0, 1), vis = _sp.z < 1 ? k * k * (3 - 2 * k) : 0; post.P.sun.set(_sp.x * 0.5 + 0.5, _sp.y * 0.5 + 0.5, vis);
  }
  const render = (cam, t, over) => post.render(scene, cam, t, over);
  return { scene, meadow, post, stage, ready, groundY, deckY, stageZ: SZ, update, render };
}
