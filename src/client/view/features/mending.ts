// The moment when half of the ruined market rebuilds itself: light that gathers in Wim, sparks and stones that fly to where they belong, the rest of the city as a ghost of light, and the lights that stay in the old machines.
// The city itself changes in market/market.ts, stone by stone, by the time in market/mend.ts. The rules are in rules/features/mending.ts.
import { hands } from '../../hands';
import * as THREE from 'three';
import { GATE, MENDS } from '../../../rules/features/mending';
import { fromMarket } from '../../../rules/market';
import { between as smooth } from '../../../rules/numbers';
import { companionOf } from '../../companion';
import type { Game } from '../../game';
import { isMended, mendsFor, mendStageOf } from '../../mending';
import scene from '../market/mend-scene.json';
import ghostly from '../market/pictures-divided/ghost.webp';
import { MEND, reaches, WAVE } from '../market/mend';
import { heightAt } from '../mountain/ground';
import { LOOK_FROM, RIGHT, UP } from '../ruin/picture';
import type { Lamp } from '../sky';
import type { FeatureView, Near, Scene } from './scene';
import { shardScene } from './shard';
import { PAINT } from './wim';

const SIN = LOOK_FROM.y, FACES = { uR: { value: RIGHT }, uU: { value: UP } };
/** How far from the gate all of it is drawn, and how many of the lights light up what is around them. */
const SEEN = 60, LAMPS = 9;
/** Only adds light. */
const LIGHT = { ...PAINT, blendDst: THREE.OneFactor } as const;
/** What the sparks fly to first: right, down and up from the middle, and when they leave, in seconds. */
const TO = [[0, -17, 13, 5.5], [-4, -17, 12, 7], [3, -14, 9, 8], [-12.3, -13.7, 6, 5], [-20.4, 14.8, 5, 7], [0, 18.6, 1.6, 6], [-10.4, -21.9, 7, 8.4], [-10.2, 30.8, 3, 9]] as const;
const spread = (from: number, to: number) => from + Math.random() * (to - from);
const attribute = (values: readonly number[], size: number) => new THREE.InstancedBufferAttribute(new Float32Array(values), size);
function many(shape: THREE.BufferGeometry, count: number, attributes: Record<string, THREE.InstancedBufferAttribute>, paint: THREE.ShaderMaterialParameters) {
  const all = new THREE.InstancedBufferGeometry(); all.index = shape.index; all.instanceCount = count;
  for (const name of ['position', 'normal']) all.setAttribute(name, shape.getAttribute(name));
  for (const [name, values] of Object.entries(attributes)) all.setAttribute(name, values);
  const mesh = new THREE.Mesh(all, new THREE.ShaderMaterial(paint)); mesh.frustumCulled = false; return mesh;
}

/** Sparks. Of three kinds: 0 rises where the wave passes, 1 flies from Wim to what is being rebuilt, 2 gathers in Wim before. */
function sparks(uFrom: THREE.IUniform, uFeel: THREE.IUniform) {
  const at: number[] = [], own: number[] = [], add = (r: number, u: number, y: number, when: number, kind: number) => { const { x, z } = fromMarket(r, u); at.push(x, y, z); own.push(when, Math.random(), kind); };
  const count = hands.touch ? 700 : 1500;
  for (let i = 0; i < count; i++) { const a = Math.random() * 6.283, far = 2 + 27 * Math.sqrt(Math.random()), r = Math.sin(a) * far, u = -4 + Math.cos(a) * far, { x, z } = fromMarket(r, u); add(r, u, heightAt(x, z) + 0.1, reaches(x, z) + Math.random() * 3.2, 0); }
  for (const [r, u, y, from] of TO) for (let i = 0; i < 70; i++) add(r + spread(-0.7, 0.7), u + spread(-0.7, 0.7), y + spread(-0.5, 0.5), from + i * 0.028, 1);
  for (let i = 0; i < 240; i++) { const a = Math.random() * 6.283, far = 3 + 6 * Math.random(), r = Math.sin(a) * far, u = Math.cos(a) * far, { x, z } = fromMarket(r, u); add(r, u, heightAt(x, z) + 0.1, 0.4 + 5.4 * Math.sqrt(Math.random()), 2); }
  const mesh = many(new THREE.PlaneGeometry(2, 2), own.length / 3, { aAt: attribute(at, 3), aOwn: attribute(own, 3) }, {
    ...LIGHT, uniforms: { uMend: MEND.uMend, uFeel, uFrom, ...FACES },
    vertexShader: /* glsl */`in vec3 aAt, aOwn; uniform float uMend, uFeel; uniform vec3 uFrom, uR, uU; out vec2 vAt; flat out vec4 vC;
void main() { float q = aOwn.z > 1.5 ? (uFeel - aOwn.x)/1.6 : (uMend - aOwn.x)/(aOwn.z > .5 ? 1.7 : 2.2 + aOwn.y*1.6), size = .08 + .1*aOwn.y; vec3 p = aAt; vAt = position.xy;
  if (q <= 0. || q >= 1. || (aOwn.z < 1.5 && uMend < 0.)) { vC = vec4(0.); gl_Position = vec4(9., 9., 9., 1.); return; }
  if (aOwn.z > 1.5) { p = mix(aAt, uFrom, q*q); p.y += sin(3.1416*q)*(.6 + aOwn.y); float w = q*5. + aOwn.y*6.28; p += vec3(cos(w), 0., sin(w))*sin(3.1416*q)*.7; size = .11; }
  else if (aOwn.z > .5) { float e = q*q*(3. - 2.*q); p = mix(uFrom, aAt, e); p.y += sin(3.1416*e)*(3. + aOwn.y); float w = q*7. + aOwn.y*6.28; p += vec3(cos(w), .3*sin(w*1.3), sin(w))*sin(3.1416*q)*.45; size = .16; }
  else { float w = aOwn.y*40. + q*4.; p += vec3(cos(w), 0., sin(w))*(.3 + q*.7); p.y += q*(2.2 + 4.*aOwn.y); }
  vC = vec4(aOwn.y > .82 ? vec3(1., .82, .5) : aOwn.y > .6 ? vec3(.72, .62, 1.) : vec3(.42, .82, 1.), sin(3.1416*q)); gl_Position = projectionMatrix*viewMatrix*vec4(p + (uR*vAt.x + uU*vAt.y)*size, 1.); }`,
    fragmentShader: /* glsl */`in vec2 vAt; flat in vec4 vC; out vec4 o; void main() { float d = length(vAt); if (d > 1.) discard; float k = 1. - d; o = vec4(vC.rgb*(k*k*.6 + smoothstep(.6, .75, k)*.7)*vC.a, 0.); }`,
  });
  mesh.renderOrder = 8; return mesh;
}
/** Stones that lift off the ground around their place, and fly to it just as it is rebuilt. */
function stones() {
  const at: number[] = [], own: number[] = [], color: number[] = [];
  for (const [r, u, y, size, paint] of scene.pieces as [number, number, number, number, number][]) {
    const { x, z } = fromMarket(r, u), dull = new THREE.Color().setHex(paint, THREE.NoColorSpace), pale = 0.45 + 0.3 * Math.random();
    at.push(x, y, z); own.push(reaches(x, z) + Math.max(0, y) * WAVE.high + 0.5, Math.random(), Math.min(0.55, size * 0.4)); color.push(dull.r * (1 - pale) + 0.86 * pale, dull.g * (1 - pale) + 0.82 * pale, dull.b * (1 - pale) + 0.72 * pale);
  }
  return many(new THREE.BoxGeometry(1, 0.62, 0.8), own.length / 3, { aAt: attribute(at, 3), aOwn: attribute(own, 3), aColor: attribute(color, 3) }, {
    glslVersion: THREE.GLSL3, uniforms: { uMend: MEND.uMend },
    vertexShader: /* glsl */`in vec3 aAt, aOwn, aColor; uniform float uMend; out vec3 vN, vC;
void main() { float q = (uMend - aOwn.x)/(1.5 + aOwn.y*.6) + 1., a = aOwn.y*6.283; vN = normal; vC = aColor; if (q <= 0. || q >= 1. || uMend < 0.) { gl_Position = vec4(9., 9., 9., 1.); return; }
  float e = q*q*(3. - 2.*q), turn = (1. - e)*(4. + 5.*aOwn.y), c = cos(turn), s = sin(turn); mat3 spin = mat3(c, 0., -s, 0., 1., 0., s, 0., c)*mat3(1., 0., 0., 0., c, s, 0., -s, c); vN = spin*normal;
  vec3 from = aAt + vec3(cos(a), 0., sin(a))*(2. + 3.*fract(aOwn.y*7.)); from.y = min(aAt.y, .3); vec3 p = mix(from, aAt, e); p.y += sin(3.1416*e)*(1. + 1.6*aOwn.y);
  gl_Position = projectionMatrix*viewMatrix*vec4(p + spin*position*aOwn.z*min(1., q*5.), 1.); }`,
    fragmentShader: /* glsl */`in vec3 vN, vC; out vec4 o; void main() { float d = dot(normalize(vN), normalize(vec3(-.45, .8, .4))); o = vec4(vC*(d > .45 ? 1. : d > 0. ? .8 : .62) + vec3(.03, .09, .14), 1.); }`,
  });
}
/** A glow around what has power again. */
function glows(uShow: THREE.IUniform, uT: THREE.IUniform) {
  const at: number[] = [], own: number[] = [];
  for (const [r, u, y, size] of scene.flames as [number, number, number, number][]) { const { x, z } = fromMarket(r, u); at.push(x, y, z); own.push(size / 2, reaches(x, z) + Math.max(0, y) * WAVE.high + 1); }
  const mesh = many(new THREE.PlaneGeometry(2, 2), own.length / 2, { aAt: attribute(at, 3), aOwn: attribute(own, 2) }, {
    ...LIGHT, depthTest: false, uniforms: { uMend: MEND.uMend, uShow, uT, ...FACES },
    vertexShader: /* glsl */`in vec3 aAt; in vec2 aOwn; uniform float uMend, uT; uniform vec3 uR, uU; out vec2 vAt; flat out float vK; void main() { vAt = position.xy; vK = smoothstep(0., 1., uMend - aOwn.y)*(.86 + .14*sin(uT*2.3 + aAt.x*3.)); gl_Position = projectionMatrix*viewMatrix*vec4(aAt + (uR*vAt.x + uU*vAt.y)*aOwn.x*vK, 1.); }`,
    fragmentShader: /* glsl */`in vec2 vAt; flat in float vK; uniform float uShow; out vec4 o; void main() { float d = 1. - length(vAt); if (d < 0.) discard; o = vec4(vec3(.3, .7, 1.)*d*d*d*uShow*vK, 0.); }`,
  });
  mesh.renderOrder = 6; return mesh;
}

/** The picture of the rest of the city, which nobody rebuilds yet: its middle on the screen, in tiles, and its size. */
const GHOST = { r: 0, s: 2, size: 64 };
/** It shows for a moment as the last stones lie: from the ground up, and then it flickers and goes. uGhost: how far up, and how bright. */
function ghosts(uGhost: THREE.IUniform) {
  const { r, s, size } = GHOST, h = size / 2, shape = new THREE.BufferGeometry(), picture = new THREE.TextureLoader().load(ghostly);
  picture.colorSpace = THREE.NoColorSpace;
  shape.setAttribute('position', new THREE.Float32BufferAttribute([[r - h, s - h], [r + h, s - h], [r + h, s + h], [r - h, s + h]].flatMap(([a, b]) => { const at = fromMarket(a!, -b! / SIN); return [at.x, 0, at.z]; }), 3));
  shape.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); shape.setIndex([0, 1, 2, 0, 2, 3]);
  const mesh = new THREE.Mesh(shape, new THREE.ShaderMaterial({
    ...LIGHT, depthTest: false, side: THREE.DoubleSide, uniforms: { uPicture: { value: picture }, uGhost },
    vertexShader: /* glsl */`out vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix*viewMatrix*vec4(position, 1.); }`,
    fragmentShader: /* glsl */`in vec2 vUv; uniform sampler2D uPicture; uniform vec2 uGhost; out vec4 o; void main() { float line = uGhost.x*1.3 - vUv.y - .03*sin(vUv.x*31.); o = vec4(texture(uPicture, vUv).rgb*smoothstep(0., .22, line)*(1. + 1.4*exp(-line*line*90.))*uGhost.y*smoothstep(.5, .4, abs(vUv.x - .5))*smoothstep(.5, .42, abs(vUv.y - .5)), 0.); }`,
  }));
  mesh.frustumCulled = false; mesh.renderOrder = 7; return mesh;
}

function live(game: Game): Scene {
  const group = new THREE.Group(), lamps: Lamp[] = [], uFrom = { value: new THREE.Vector3() }, uFeel = { value: -1 }, uShow = { value: 0 }, uT = { value: 0 }, uGhost = { value: new THREE.Vector2() };
  const lights = (scene.flames as [number, number, number, number][]).map(([r, u, y, size]) => { const { x, z } = fromMarket(r, u); return { x, y: y + 0.2, z, wide: 2.4 + size * 0.7, when: reaches(x, z) + 1 }; });
  let glow: THREE.Mesh | null = null, flies: THREE.Mesh[] = [];
  const clear = () => { for (const mesh of flies) { group.remove(mesh); mesh.geometry.dispose(); (mesh.material as THREE.Material).dispose(); } flies = []; };
  return {
    group, grounded: true, lamps,
    frame(now: number, _elapsed: number, near?: Near) {
      const ms = mendsFor(game, now), done = isMended(game), here = near?.(GATE.x, GATE.z, SEEN) ?? true;
      // The last stone lies before the rules say that all of it is done.
      MEND.soon = mendStageOf(game) === 'ready'; MEND.runs = ms !== null && !(done && ms > MENDS.wakes + MENDS.builds + MENDS.fades); MEND.done = done && !MEND.runs;
      MEND.uMend.value = ms === null || MEND.done ? -1 : (ms - MENDS.wakes) / 1000;
      lamps.length = 0; group.visible = here && (done || ms !== null);
      if (!group.visible) { clear(); return; }
      glow ??= group.add(glows(uShow, uT)).children.at(-1) as THREE.Mesh;
      const wave = ms === null ? 999 : (ms - MENDS.wakes) / 1000; uT.value = now / 1000;
      // The glow of what shines is in the pictures too, so by day only a little comes on top.
      uShow.value = 0.42;
      const { x, z } = game.position;
      for (const { when, ...lamp } of lights.map(l => ({ ...l, far: Math.hypot(l.x - x, l.z - z) })).filter(l => wave > l.when && l.far < 16).sort((a, b) => a.far - b.far).slice(0, LAMPS)) lamps.push({ x: lamp.x, y: lamp.y, z: lamp.z, wide: lamp.wide * smooth(when, when + 1, wave), color: [0.3, 0.72, 1.1] });
      if (ms === null) { clear(); (glow.material as THREE.ShaderMaterial).uniforms.uMend = { value: 999 }; return; }
      (glow.material as THREE.ShaderMaterial).uniforms.uMend = MEND.runs ? MEND.uMend : { value: 999 };
      if (!flies.length) { flies = [sparks(uFrom, uFeel), stones(), ghosts(uGhost)]; group.add(...flies); }
      const from = MENDS.builds / 1000 - 2.6, end = (MENDS.builds + MENDS.fades) / 1000;
      uGhost.value.set(smooth(from, from + 2.6, wave), wave < from ? 0 : (1 - smooth(end - 1.5, end, wave)) * (wave > end - 1.6 ? 0.75 + 0.25 * Math.sin(wave * 34) : 1));
      const { at } = companionOf(game); uFrom.value.set(at.x, at.y, at.z); uFeel.value = ms / 1000;
    },
  };
}
/** Where that power comes from, up on the mountain, is drawn with it. */
function both(game: Game): Scene {
  const city = live(game), shard = shardScene(game), group = new THREE.Group(), lamps: Lamp[] = [];
  group.add(city.group, shard.group);
  return { group, grounded: true, early: true, lamps, frame(now, elapsed, near) { city.frame!(now, elapsed, near); shard.frame(now); lamps.length = 0; lamps.push(...city.lamps ?? [], ...shard.lamps); } };
}
export const mending = { shapes: { old_city: { look: () => null, draw: () => ({}) } }, live: both } satisfies FeatureView;
