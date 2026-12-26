// Wood for the river gorge: an arched footbridge, a fallen tree and driftwood. And lily pads for every pond.
import * as THREE from 'three';
import { INK_VALUES, inkFill, inkLine, marks, shadow, SOLID } from '../src/client/view/ink';
import { block, fine, join, part, put } from '../src/client/view/shapes';
import { GRAIN_GLSL } from '../src/client/view/sky';
import { chance } from '../src/rules/forest';
import { COLOR, HEAD, TIME } from './water.js';

const fill = inkFill(marks(SOLID)), line = inkLine(marks(SOLID));
const show = parts => { const shape = fine(join(parts)), group = new THREE.Group(); for (const paint of [fill, line, shadow]) { const mesh = new THREE.Mesh(shape, paint); mesh.frustumCulled = false; group.add(mesh); } return group; };
const DECK = [0xa9805c, 0x9a7252, 0xb48b64], RAIL = 0x8a6148, BEAM = 0xc9bd9e, BEAM_DARK = 0xa99c84;

/** From one place to another, both on the ground at height y. It rises gently, and an arch of pale beams carries it. */
export function bridge({ from, to, y, wide = 1.15, rise = .55, deep = 1.5 }) {
  const long = Math.hypot(to.x - from.x, to.z - from.z), n = Math.round(long / .3), parts = [], h = s => rise * Math.sin(Math.PI * s), beam = (a, b, thick, tall, z, color) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); parts.push(put(part(block(l + .04, tall, thick, .015), color), [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z], [0, 0, Math.atan2(b[1] - a[1], b[0] - a[0])])); };
  for (let i = 0; i < n; i++) { const s = (i + .5) / n; parts.push(put(part(block(long / n - .035, .07, wide + .06 * chance(i, 1, 9), .012), DECK[i * 7 % 3]), [(s - .5) * long, h(s), 0], [0, 0, Math.atan2(h(s + .01) - h(s - .01), .02 * long)])); }
  const bays = Math.round(long / 1.25), arch = s => h(s) - .16 - deep * (2 * Math.abs(s - .5)) ** 2;
  for (const side of [-1, 1]) { const z = side * wide * .47;
    for (let i = 0; i < 26; i++) { const a = i / 26, b = (i + 1) / 26; beam([(a - .5) * long, h(a) - .1], [(b - .5) * long, h(b) - .1], .09, .1, z, BEAM); beam([(a - .5) * long * .96, arch(a)], [(b - .5) * long * .96, arch(b)], .11, .15, z, BEAM); for (const up of [.3, .56]) beam([(a - .5) * long, h(a) + up], [(b - .5) * long, h(b) + up], .06, .07, z, RAIL); }
    for (let i = 0; i <= bays; i++) { const s = i / bays, x = (s - .5) * long; beam([x, h(s) - .05], [x, h(s) + .66], .1, .09, z, RAIL); if (i && i < bays) beam([x * .98, arch(s)], [x, h(s) - .1], .07, .07, z, BEAM_DARK); } }
  const group = show(parts); group.position.set((from.x + to.x) / 2, y, (from.z + to.z) / 2); group.rotation.y = -Math.atan2(to.z - from.z, to.x - from.x); return group;
}

/** A trunk or branch between two points in the world, a little crooked, with stubs. */
export function log(a, b, r, { color = 0xcdb796, end = 0xe2cfa8, seed = 1, stubs = 3 } = {}) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), way = B.clone().sub(A), long = way.length(), n = 7, parts = [], q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.clone().normalize());
  const geo = new THREE.CylinderGeometry(r * .72, r, long, 10, n), p = geo.getAttribute('position'); for (let i = 0; i < p.count; i++) { const k = p.getY(i) / long + .5, bend = Math.sin(k * 3.1 + seed) * r * .5; p.setXYZ(i, p.getX(i) + bend, p.getY(i), p.getZ(i) + Math.cos(k * 4.3 + seed) * r * .3); }
  parts.push(part(geo, color), part(new THREE.CylinderGeometry(r * .5, r * .5, .02, 10), end, Math.sin(seed) * r * .5, -long / 2 - .008, Math.cos(seed) * r * .3));
  for (let i = 0; i < stubs; i++) { const k = .25 + .6 * (i + chance(i, seed, 5)) / stubs, a_ = chance(i, seed, 6) * 6.28, l = r * (2 + 3 * chance(i, seed, 7)); parts.push(put(part(new THREE.CylinderGeometry(r * .16, r * .32, l, 7), color), [Math.cos(a_) * (r + l * .3), (k - .5) * long, Math.sin(a_) * (r + l * .3)], [Math.sin(a_) * .9, 0, -Math.cos(a_) * .9])); }
  const group = show(parts); group.quaternion.copy(q); group.position.copy(A).add(B).multiplyScalar(.5); return group;
}

/** Lily pads: every part between two veins is a shallow fold with a lit and a shaded half. The rim turns up, and each pad throws a shadow on the water. */
export function pads(list, level = 0) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, -1, 0, 1, 1, 0, 1, 1, 0, -1], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const all = [1, 0].flatMap(shadow => list.map(p => [p.x, p.z, p.wide, p.turn, p.own, shadow])); g.instanceCount = all.length;
  g.setAttribute('aPad', new THREE.InstancedBufferAttribute(new Float32Array(all.flatMap(a => a.slice(0, 4))), 4)); g.setAttribute('aOwn', new THREE.InstancedBufferAttribute(new Float32Array(all.flatMap(a => a.slice(4))), 2));
  const paint = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...INK_VALUES, ...COLOR, uTime: TIME, uLevel: { value: level } }, transparent: true, depthWrite: false,
    vertexShader: `in vec4 aPad; in vec2 aOwn; uniform float uTime, uLevel; out vec2 vIn; out vec3 vAt; flat out vec3 vOwn; void main() { vIn = position.xz*1.08; vOwn = vec3(aPad.w + .05*sin(uTime*.6 + aOwn.x*9.), aOwn);
      vec2 drift = vec2(sin(uTime*.5 + aOwn.x*20.), cos(uTime*.43 + aOwn.x*31.))*.012; vAt = vec3(aPad.x + drift.x, uLevel + .03, aPad.y + drift.y) + vec3(vIn.x, 0., vIn.y)*aPad.z; if (aOwn.y > .5) vAt += vec3(.075, -.012, .012); gl_Position = projectionMatrix*viewMatrix*vec4(vAt, 1.); }`,
    fragmentShader: `${GRAIN_GLSL}${HEAD} in vec2 vIn; in vec3 vAt; flat in vec3 vOwn; out vec4 o;
void main() { float r = length(vIn), a = mod(atan(vIn.y, vIn.x) - vOwn.x + 9.4248, 6.2832), notch = min(a, 6.2832 - a), rim = .97 + .018*sin(a*5. + vOwn.y*30.) + .012*sin(a*11.), cut = (notch - .2)*r - .015;
  float inside = min(rim - r, cut), soft = fwidth(r)*.8 + 1e-4, shape = smoothstep(-soft, soft, inside); if (shape < .01) discard;
  if (vOwn.z > .5) { o = vec4(screen(inMist(inLight(uDeep*.55, lightOn(vAt)), mistOn(vAt))), .5*shape); return; }
  const float VEINS = 9.; float k = (a - .2)/(6.2832 - .4)*VEINS, f = fract(k), near = min(f, 1. - f)*r*(5.88/VEINS);
  vec2 sun2 = normalize(vec2(-.52, -.12)), way = vIn/max(r, .01); float facing = dot(way, sun2);
  vec3 leaf = mix(vec3(.105, .345, .1), vec3(.16, .43, .1), step(.5, vOwn.y)), dark = leaf*vec3(.68, .77, .9), deep = leaf*vec3(.42, .54, .78), light = leaf*vec3(1.36, 1.2, 1.08);
  // Which way each half of a fold leans.
  float side = f < .5 ? 1. : -1., lean = dot(vec2(-way.y, way.x), sun2)*side + (ns(vIn*3. + vOwn.y*40.) - .5)*.5; vec3 c = lean > .42 ? light : lean > -.28 ? leaf : dark;
  // It dips toward the middle, and the far side of the dip catches the light.
  float dip = r + (ns(vIn*5. + 7.) - .5)*.12; if (dip < .34) c = facing > .1 ? deep : dark; if (dip < .12) c = deep;
  // The rim turns up: lit outside on the sun's side, and shaded within on the other.
  float edge = rim - r + (ns(vec2(a*3., 2.)) - .5)*.05; if (edge < .15) c = facing > .25 ? light*1.12 : facing < -.25 ? dark : c; if (edge < .06 && facing < .2) c = light;
  c = mix(c, light*1.12, (1. - over(near, .014*(1.25 - r)))*step(.08, r)*step(r, .88)*step(.25, k)*step(k, VEINS - .25));
  c = mix(c, deep*.8, 1. - over(inside, .028));
  vec3 lit = mix(vec3(.62, .77, .88), vec3(1.05), sun(vAt.xz)); o = vec4(screen(inMist(inLight(c*lit, lightOn(vAt)), mistOn(vAt))), shape); }` });
  const mesh = new THREE.Mesh(g, paint); mesh.frustumCulled = false; mesh.renderOrder = -.4; return mesh;
}

/** A root along points in the world, thick where it begins and thin at its end. */
export function root(points, r, color = 0x7d5a47) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))), rows = 26, sides = 9, frames = curve.computeFrenetFrames(rows), at = [], index = [], v = new THREE.Vector3();
  for (let i = 0; i <= rows; i++) { const t = i / rows, o = curve.getPointAt(t), wide = r * (1 - .78 * t) * (1 + .1 * Math.sin(t * 17 + r * 40)); for (let j = 0; j < sides; j++) { const a = j / sides * 6.2832; v.copy(frames.normals[i]).multiplyScalar(Math.cos(a) * wide).addScaledVector(frames.binormals[i], Math.sin(a) * wide).add(o); at.push(v.x, v.y, v.z); if (i < rows) { const p = i * sides + j, q = i * sides + (j + 1) % sides; index.push(p, q, q + sides, p, q + sides, p + sides); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setIndex(index); g.computeVertexNormals();
  // Bark in long strips, some lighter and some darker.
  const bark = part(g, color), c = bark.getAttribute('color'); for (let i = 0; i < c.count; i++) { const k = [1, .8, 1.12, .9, 1.2, .84, 1.05, .74, .95][Math.floor(i / 6) % sides]; c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k); }
  return show([bark]);
}

/** The dark inside of a hollow, seen from the front, a little lighter toward its floor. */
export function den({ x, z }, y, wide, tall, turn) {
  const shape = new THREE.Shape(); shape.moveTo(-wide, 0); shape.bezierCurveTo(-wide, tall * .9, -wide * .5, tall, 0, tall); shape.bezierCurveTo(wide * .5, tall, wide, tall * .9, wide, 0);
  const inner = new THREE.Mesh(new THREE.ShapeGeometry(shape, 24), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: { uTall: { value: tall } }, vertexShader: 'out vec2 vIn; void main() { vIn = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
    fragmentShader: 'precision highp float; uniform float uTall; in vec2 vIn; out vec4 o; void main() { float h = vIn.y/uTall + .03*sin(vIn.x*4.); o = vec4(h < .28 ? vec3(.12, .2, .25) : h < .55 ? vec3(.085, .125, .18) : vec3(.06, .08, .13), 1.); }' }));
  inner.position.set(x, y, z); inner.rotation.y = turn; inner.frustumCulled = false; return inner;
}
