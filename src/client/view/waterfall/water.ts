// The water of the stream and the falls, the foam and rings where it lands, and the lily pads. water.json has its shape, worked out ahead by scripts/rocks/falls.js.
import * as THREE from 'three';
import { fallsAt } from '../../../rules/waterfall';
import { chance } from '../../../rules/forest';
import { INK_VALUES, marks, SOLID } from '../ink';
import { MOST_PEOPLE } from '../forest/plants';
import { STYLE } from '../forest/style';
import type { Shift } from './bank';
import { GRAIN_GLSL, SKY_GLSL } from '../sky';
import shape from './water.json';

type Uniforms = Record<string, THREE.IUniform>;
const color = (hex: number) => ({ value: new THREE.Color(hex) }), w = STYLE.water;
const COLORS = { uShallow: color(w.shallow), uMiddle: color(w.middle), uDeep: color(w.deep), uGlint: color(w.glint), uWhite: color(0xf2fbf2) };
const HEAD = /* glsl */`${GRAIN_GLSL}precision highp float; uniform sampler2D uMap; uniform vec4 uMapBox; uniform vec3 uToSun, uShallow, uMiddle, uDeep, uGlint, uWhite; uniform float uTime;${SKY_GLSL}
vec4 shown(vec3 c, float a) { c = clamp(c, 0., 1.); return vec4(mix(c*12.92, 1.055*pow(max(c, 1e-4), vec3(1./2.4)) - .055, step(.0031, c)) + GRAIN, a); }
float hash(vec2 p) { return fract(sin(dot(mod(p, 289.), vec2(12.9898, 78.233)))*43758.5453); }
float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
float over(float v, float at) { float a = fwidth(v)*.7 + 1e-5; return smoothstep(at - a, at + a, v); }
/** One color turns into the next over a narrow soft edge in the middle of the way. */
float blend(float a, float b, float v) { float m = (a + b)*.5, h = (b - a)*.055; return smoothstep(m - h, m + h, v); }
/** What sun, shade and the time of day make of a color there. */
vec4 lit(vec3 c, vec3 at, float a) { vec2 p = (at.xz - uMapBox.xy)*uMapBox.zw; return shown(inMist(inLight(c*mix(vec3(.55, .7, .82), vec3(1.04), sunOn(p, texture(uMap, p).r, (ns(at.xz*5.) - .5)*.18, .4, .46)), lightOn(at)), mistOn(at)), a); }
`;
const make = (more: Uniforms, vertexShader: string, fragmentShader: string, extra: THREE.ShaderMaterialParameters) => new THREE.ShaderMaterial({
  glslVersion: THREE.GLSL3, uniforms: { ...INK_VALUES, ...COLORS, ...more }, vertexShader, fragmentShader: `${HEAD}out vec4 o;${fragmentShader}`, ...extra });
const show = (form: THREE.BufferGeometry, paint: THREE.Material, order = 0) => { const mesh = new THREE.Mesh(form, paint); mesh.renderOrder = order; mesh.frustumCulled = false; return mesh; };

/** The running water, from the spring down to the pond. */
export function stream(uTime: THREE.IUniform, uPeople: THREE.IUniform, by: Shift) {
  const { rows, across } = shape, text = atob(shape.sheet), data = new DataView(Uint8Array.from(text, c => c.charCodeAt(0)).buffer), count = rows * across, middle = fallsAt(0, 0), x = middle.x + by.x, z = middle.z + by.z;
  const at = new Float32Array(count * 3), flow = new Float32Array(count * 4), rock = new Float32Array(count * 4), more = new Float32Array(count * 3), index: number[] = [];
  let from = 0;
  const word = () => { from += 2; return data.getInt16(from - 2, true); }, small = () => data.getUint8(from++) / 255;
  for (let i = 0; i < count; i++) {
    at.set([x + word() / 1500, word() / 1500, z + word() / 1500], i * 3);
    const time = word() / 1000, side = word() / 10000, down = word() / 1000;
    flow.set([time, side, small(), small()], i * 4); rock.set([small(), small(), small(), small()], i * 4); more.set([small() * 2, down, small() * 2], i * 3);
    if (i >= across && i % across) index.push(i, i - 1, i - across, i - 1, i - across - 1, i - across);
  }
  const form = new THREE.BufferGeometry();
  for (const [name, list, size] of [['position', at, 3], ['aFlow', flow, 4], ['aRock', rock, 4], ['aMore', more, 3]] as const) form.setAttribute(name, new THREE.BufferAttribute(list, size));
  form.setIndex(index);
  // vFlow: how many seconds the water took to get here, across, how steep, foam. vMore: how far to the edge, how far from where it starts, how far past where it lands.
  // vRock: how far to a rock, how much the water runs straight at it, foam it sheds, how sheltered the water is behind it.
  return show(form, make({ uTime, uPeople }, /* glsl */`in vec4 aFlow, aRock; in vec3 aMore; out vec4 vFlow, vRock; out vec3 vAt, vMore; void main() { vRock = aRock; vAt = position; vFlow = aFlow; vMore = aMore; gl_Position = projectionMatrix*viewMatrix*vec4(position, 1.); gl_Position.z += projectionMatrix[2][2]*.07; }`, /* glsl */`
in vec4 vFlow, vRock; in vec3 vAt, vMore; uniform vec2 uPeople[${MOST_PEOPLE}];
void main() { float t = vFlow.y, steep = clamp(vFlow.z, 0., 1.), foam = vFlow.w, run = vFlow.x - uTime, side = sign(t)*7., m = vMore.y;
  // The banks stand still. Only the water between them moves.
  float edge = vMore.x + (ns(vec2(m*1.7, side)) - .5)*.2 + (ns(vec2(m*6., side + 3.)) - .5)*.05;
  if (edge < .05 || m < .5 + .5*ns(vec2(t*4., 2.)) || vMore.z > .16) discard;
  // Long strands along the way it runs, which part around rocks and join again below them.
  float bend = (ns(vec2(t*1.3, m*.5 + 3.)) - .5)*.12, a = ns(vec2((t + bend)*6., run*.7)), b = ns(vec2((t + bend)*13., run*1.1 + 20.)), strand = a*.6 + b*.4, shallow = .27 + (ns(vec2(m*1.1, side + 9.)) - .5)*.16;
  vec3 calm = mix(uShallow, uMiddle, blend(shallow - .2, shallow + .16, edge)); calm = mix(calm, uDeep, blend(shallow, shallow + .55, edge)*.8*smoothstep(.4, 1.1, m));
  // Open water is smooth: broad, soft changes of tone that drift along.
  float swell = ns(vec2((t + bend)*3.6, run*.9))*.65 + ns(vec2((t + bend)*8., run*1.9 + 50.))*.35; calm = mix(calm, uShallow, blend(.45, .85, swell)*.6); calm *= 1.04 - .05*(1. - blend(.2, .55, swell));
  calm = mix(calm, uMiddle*.86, vRock.w*smoothstep(.25, .75, vRock.w + (a - .5)*.3));
  // The same water bends over an edge. As it gets steeper, its strands show one by one, each from a place of its own, so no line runs across.
  float falls = smoothstep(.12, .62, steep + (b - .5)*.3), late = (1. - falls)*.55; vec3 c = calm;
  c = mix(c, mix(uMiddle, uShallow, .6), over(strand, .46 + late)); c = mix(c, uShallow*1.05, over(strand, .61 + late)); c = mix(c, uGlint, over(strand, .73 + late));
  // The shadow of the bank, and beside it a thin line of light that breaks up as the water passes.
  float lap = abs(edge - .15 - .012*sin(m*5. - uTime*2.)); c = mix(c, uGlint, (1. - over(lap, .016))*over(ns(vec2(run*1.7, side)), .36)); c = mix(c, uDeep*.8, (1. - smoothstep(.05, .13, edge))*(1. - falls)*.8); c = mix(c, uGlint, (1. - over(edge + (b - .5)*.08, .085))*falls);
  // White only where the water hits something: a ledge, the pond, or the side of a rock that it runs into.
  float churn = (ns(vec2(t*8., run*2.3)) - .5)*.72 + (ns(vec2(t*19. + uTime*.8, run*8.)) - .5)*.3, f = foam + (churn + (strand - .5)*.3)*smoothstep(.02, .3, foam); c = mix(c, uGlint, over(f, .36)); c = mix(c, uWhite, over(f, .54));
  // Against a rock it piles up in a cushion that swells and sinks. Along the sides only a thin line is left.
  float beat = .8 + .2*sin(uTime*3.1 + t*9.) + churn*.5, hit = vRock.y, wide = mix(.03, .25, hit)*beat*(1. - .6*falls*smoothstep(.6, 1., t)); c = mix(c, uGlint, 1. - over(vRock.x, wide)); c = mix(c, uWhite, (1. - over(vRock.x, wide*.66))*step(.12, hit));
  // What it sheds trails off both sides, breaks up and closes behind the rock.
  float trail = vRock.z*(1. - .75*falls), shed = trail + churn*.75*smoothstep(.0, .3, trail); c = mix(c, uGlint, over(shed, .5)); c = mix(c, uWhite, over(shed, .74));
  for (int i = 0; i < ${MOST_PEOPLE}; i++) c = mix(c, uWhite, smoothstep(.04, .02, abs(length(vAt.xz - uPeople[i]) - .33 - .03*sin(uTime*3.)))*.9);
  o = lit(c, vAt, 1.); }`, { side: THREE.DoubleSide, ...marks(SOLID) }));
}

interface Foot { x: number; z: number; foot: readonly number[] }
interface Landing { x: number; z: number; hard: number }
const landings = (list: readonly number[][]) => list.map(([x, y, z, hard]) => ({ x: x!, y: y!, z: z!, hard: hard! }));
/** The same things where the waterfall stands. */
export const moved = <T extends { x: number; z: number }>(list: readonly T[], by: Shift): T[] => list.map(l => ({ ...l, x: l.x + by.x, z: l.z + by.z }));
export const LANDED = landings(shape.landed), HITS = landings(shape.hits);
/** Foam, rings and the wet edge of stones on still water. A small map says how far each point is from a stone and from where water lands or wells up. */
export function surface(uTime: THREE.IUniform, middle: { x: number; z: number }, rocks: readonly Foot[], landed: readonly Landing[], foam: boolean) {
  const SIDE = 200, REACH = 5, data = new Uint8Array(SIDE * SIDE * 4);
  for (let j = 0; j < SIDE; j++) for (let i = 0; i < SIDE; i++) {
    const x = middle.x - REACH + (i + 0.5) / SIDE * REACH * 2, z = middle.z - REACH + (j + 0.5) / SIDE * REACH * 2;
    let stone = 2.5, landing = 5;
    for (const r of rocks) { const dx = x - r.x, dz = z - r.z, far = Math.hypot(dx, dz); if (far - 1.6 > stone) continue; const a = (Math.atan2(dz, dx) / 6.2832 + 1) % 1 * 40, k = Math.floor(a), p = r.foot[k % 40]!, q = r.foot[(k + 1) % 40]!; stone = Math.min(stone, far - p - (q - p) * (a - k)); }
    for (const l of landed) landing = Math.min(landing, Math.hypot(x - l.x, z - l.z) / (0.45 + 0.55 * l.hard));
    const o = (j * SIDE + i) * 4; data[o] = Math.max(0, stone + 0.5) / 3 * 255; data[o + 1] = landing / 5 * 255;
  }
  const map = new THREE.DataTexture(data, SIDE, SIDE); map.minFilter = map.magFilter = THREE.LinearFilter; map.needsUpdate = true;
  const mean = (of: (l: Landing) => number) => landed.reduce((sum, l) => sum + of(l), 0) / landed.length;
  return show(new THREE.PlaneGeometry(REACH * 2, REACH * 2).rotateX(-Math.PI / 2).translate(middle.x, 0.008, middle.z), make({ uTime, uFar: { value: map }, uFarBox: { value: new THREE.Vector3(middle.x - REACH, middle.z - REACH, 0.5 / REACH) }, uLanding: { value: new THREE.Vector2(mean(l => l.x), mean(l => l.z)) } },
    'out vec3 vAt; void main() { vAt = position; gl_Position = projectionMatrix*viewMatrix*vec4(vAt, 1.); }', /* glsl */`
uniform vec2 uLanding; uniform sampler2D uFar; uniform vec3 uFarBox; in vec3 vAt;
void main() { vec2 p = vAt.xz; float shore = texture(uMap, (p - uMapBox.xy)*uMapBox.zw).a*8. - 4.; if (shore > -.1) discard;
  vec2 q = vec2(dot(p, vec2(.743, -.669)), dot(p, vec2(.669, .743))); float rough = (ns(p*4. + uTime*.2) - .5)*.1 + (ns(p*11.) - .5)*.04;
  vec2 far = texture(uFar, (p - uFarBox.xy)*uFarBox.z).rg*vec2(3., 5.); float d = far.x - .5 + rough*.5, s = far.y;
  // A stone darkens the water around and below it, most at its foot.
  float tear = (ns(vec2(q.x*1.5, q.y*16.)) - .5)*.34, under = min(d, texture(uFar, (p + vec2(-.669, -.743)*(.3 + tear) - uFarBox.xy)*uFarBox.z).r*3. - .5);
  vec4 c = vec4(uDeep*.62, (1. - blend(-.12, .34, under))*.72);
  float line = (1. - over(abs(d - .055), .022))*step(.38, ns(p*2.3 + uTime*.15)); c = mix(c, vec4(uWhite, .92), line);
  // Rings run out from where water lands, torn and thinner the further they go.
  float torn = ns(p*2.2 - uTime*.2), k = s + rough*1.2, ring = fract(k*1.55 - uTime*.35), thin = .2*(1. - s/2.7);
  c = mix(c, vec4(uGlint, .85), step(.6, k)*(1. - over(abs(ring - .5), max(thin, .001)))*step(s, 2.6)*over(torn, .27 + s*.1));
#ifdef FOAM
  // White water boils up where it lands, is carried outward, breaks into pieces and dissolves.
  vec2 e = p - uLanding; float way = atan(e.y, e.x), out_ = length(e);
  float lumps = ns(vec2(way*5., out_*3.6 - uTime*1.15))*.55 + ns(vec2(way*13. + 5., out_*8. - uTime*1.7))*.3 + ns(p*9. + vec2(sin(uTime*1.3), cos(uTime*1.1))*.5)*.15, beat = .06*sin(uTime*2.1 + way*3.) + .05*sin(uTime*3.4 - way*5.);
  float gone = smoothstep(.05, 1.25 + beat*2., s); c = mix(c, vec4(uShallow, .85), over(lumps - gone*.62, .06)*step(s, 1.5)); c = mix(c, vec4(uGlint, .95), over(lumps - gone*.85, .1)); c = mix(c, vec4(uWhite, 1.), over(lumps - gone*1.05, .2));
#endif
  if (c.a < .02) discard; o = lit(c.rgb, vAt, c.a); }`, { transparent: true, depthWrite: false, defines: foam ? { FOAM: '' } : {} }), -0.5);
}
export const FEET = { falls: shape.falls as readonly Foot[], spring: shape.spring as readonly Foot[] };

/** Foam that wells up in lumps where water lands, and drops that jump out of it. Each lump and drop lives a moment and then begins again. */
export function splash(uTime: THREE.IUniform, by: Shift) {
  const spots: number[] = [], own: number[] = [], every = (list: typeof LANDED, n: number, big: number) => { for (let i = 0; i < n && list.length; i++) { const l = list[Math.floor((i + chance(i, 1, 41)) / n * list.length)]!; spots.push(l.x, l.y, l.z, big * (0.55 + 0.75 * chance(i, 2, 41)) * (0.6 + 0.4 * l.hard)); own.push(chance(i, 3, 41), i % 3 === 2 ? 1 : 0); } };
  every(moved(LANDED, by), 130, 0.2); every(moved(HITS, by), Math.min(40, Math.floor(HITS.length / 2)), 0.085);
  const form = new THREE.InstancedBufferGeometry(), out = fallsAt(0, 1), from = fallsAt(0, 0);
  form.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); form.setIndex([0, 1, 2, 0, 2, 3]); form.instanceCount = own.length / 2;
  form.setAttribute('aSpot', new THREE.InstancedBufferAttribute(new Float32Array(spots), 4)); form.setAttribute('aOwn', new THREE.InstancedBufferAttribute(new Float32Array(own), 2));
  return show(form, make({ uTime, uOut: { value: new THREE.Vector2(out.x - from.x, out.z - from.z) } }, /* glsl */`in vec4 aSpot; in vec2 aOwn; uniform float uTime; uniform vec2 uOut; out vec2 vUv; out vec3 vAt; out float vSeed; float h(float n) { return fract(sin(n*91.7)*4375.5); }
void main() { float drop = aOwn.y, beat = uTime*(drop > .5 ? 1.5 : .8 + .5*h(aOwn.x)) + aOwn.x*7., turn = floor(beat), life = fract(beat); vSeed = h(aOwn.x*13. + mod(turn, 97.)); vUv = position.xy;
  float turnTo = (vSeed - .5)*2.2, big = aSpot.w*(drop > .5 ? .2*(1. - life*.6) : pow(sin(3.1416*pow(life, .6)), .8)); vec2 way = mat2(cos(turnTo), sin(turnTo), -sin(turnTo), cos(turnTo))*uOut;
  vec3 at = aSpot.xyz; at.xz += way*(drop > .5 ? life*(.35 + .5*h(vSeed)) : life*.4 + (vSeed - .5)*.16); at.y += drop > .5 ? life*(1. - life)*(1.1 + 1.3*vSeed)*(aSpot.w*4.) : big*.35; vAt = at;
  vec4 eye = viewMatrix*vec4(at, 1.); eye.xy += position.xy*big*vec2(1.15, .85); gl_Position = projectionMatrix*eye; }`, /* glsl */`in vec2 vUv; in vec3 vAt; in float vSeed;
void main() { float a = atan(vUv.y, vUv.x), r = length(vUv) + .09*sin(a*3. + vSeed*40.) + .06*sin(a*5. - vSeed*70.); if (r > .88) discard;
  o = lit(mix(uGlint, uWhite, over(vUv.y*.8 + vUv.x*-.35 + .25*sin(vUv.x*4. + vSeed*20.), -.22)), vAt, 1.); }`, marks(SOLID)));
}

/** Lily pads: every part between two veins is a shallow fold with a lit and a shaded half. The rim turns up, and each pad throws a shadow on the water. */
export function pads(uTime: THREE.IUniform, list: readonly { x: number; z: number }[]) {
  const all = [1, 0].flatMap(shadow => list.map(({ x, z }, i) => ({ pad: [x, z, 0.29 + 0.11 * chance(i, 2, 9), chance(i, 3, 9) * 6.28], own: [chance(i, 4, 9), shadow] }))), form = new THREE.InstancedBufferGeometry();
  form.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, -1, 0, 1, 1, 0, 1, 1, 0, -1], 3)); form.setIndex([0, 1, 2, 0, 2, 3]); form.instanceCount = all.length;
  form.setAttribute('aPad', new THREE.InstancedBufferAttribute(new Float32Array(all.flatMap(a => a.pad)), 4)); form.setAttribute('aOwn', new THREE.InstancedBufferAttribute(new Float32Array(all.flatMap(a => a.own)), 2));
  return show(form, make({ uTime }, /* glsl */`in vec4 aPad; in vec2 aOwn; uniform float uTime; out vec2 vIn; out vec3 vAt; flat out vec3 vOwn; void main() { vIn = position.xz*1.08; vOwn = vec3(aPad.w + .05*sin(uTime*.6 + aOwn.x*9.), aOwn);
  vec2 drift = vec2(sin(uTime*.5 + aOwn.x*20.), cos(uTime*.43 + aOwn.x*31.))*.012; vAt = vec3(aPad.x + drift.x, .03, aPad.y + drift.y) + vec3(vIn.x, 0., vIn.y)*aPad.z; if (aOwn.y > .5) vAt += vec3(.075, -.012, .012); gl_Position = projectionMatrix*viewMatrix*vec4(vAt, 1.); }`, /* glsl */`in vec2 vIn; in vec3 vAt; flat in vec3 vOwn;
void main() { float r = length(vIn), a = mod(atan(vIn.y, vIn.x) - vOwn.x + 9.4248, 6.2832), notch = min(a, 6.2832 - a), rim = .97 + .018*sin(a*5. + vOwn.y*30.) + .012*sin(a*11.), cut = (notch - .2)*r - .015;
  float inside = min(rim - r, cut), soft = fwidth(r)*.8 + 1e-4, whole = smoothstep(-soft, soft, inside); if (whole < .01) discard;
  if (vOwn.z > .5) { o = lit(uDeep*.55, vAt, .5*whole); return; }
  const float VEINS = 9.; float k = (a - .2)/(6.2832 - .4)*VEINS, f = fract(k), near = min(f, 1. - f)*r*(5.88/VEINS); vec2 sun = normalize(vec2(-.52, -.12)), way = vIn/max(r, .01); float facing = dot(way, sun);
  vec3 leaf = mix(vec3(.105, .345, .1), vec3(.16, .43, .1), step(.5, vOwn.y)), dark = leaf*vec3(.68, .77, .9), deep = leaf*vec3(.42, .54, .78), light = leaf*vec3(1.36, 1.2, 1.08);
  // Which way each half of a fold leans.
  float lean = dot(vec2(-way.y, way.x), sun)*(f < .5 ? 1. : -1.) + (ns(vIn*3. + vOwn.y*40.) - .5)*.5; vec3 c = lean > .42 ? light : lean > -.28 ? leaf : dark;
  // It dips toward the middle, and the far side of the dip catches the light.
  float dip = r + (ns(vIn*5. + 7.) - .5)*.12; if (dip < .34) c = facing > .1 ? deep : dark; if (dip < .12) c = deep;
  // The rim turns up: lit outside on the sun's side, and shaded within on the other.
  float edge = rim - r + (ns(vec2(a*3., 2.)) - .5)*.05; if (edge < .15) c = facing > .25 ? light*1.12 : facing < -.25 ? dark : c; if (edge < .06 && facing < .2) c = light;
  c = mix(c, light*1.12, (1. - over(near, .014*(1.25 - r)))*step(.08, r)*step(r, .88)*step(.25, k)*step(k, VEINS - .25)); c = mix(c, deep*.8, 1. - over(inside, .028));
  o = lit(c, vAt, whole); }`, { transparent: true, depthWrite: false }), -0.4);
}
