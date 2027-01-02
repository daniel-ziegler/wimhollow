// Hair and beard that turn into light: white and solid where they grow, then light, and at the ends whole locks come loose and drift off while the strand grows out again.
// One strand is one shape from root to end, and all of it (color, softness, how clear it is) changes a little at every point, so no edge shows anywhere.
import * as THREE from 'three';
import { INK_VALUES, MAN, marks, PERSON, SOLID } from './ink';

const uT = { value: 0 }, V = (p: readonly number[]) => new THREE.Vector3(p[0], p[1], p[2]);
type P = readonly [number, number, number];
export interface Strand { points: readonly P[]; thick: number; /** Where along it the light begins, and where it begins to fade, from 0 to 1. */ light: number; fades: number; clear?: number; shade?: number; sway?: number; /** Whether its end keeps coming loose. */ sheds?: boolean; root?: number; seed?: number }

const SWAY = /* glsl */`uniform float uT;
vec3 sway(float t, float by, float seed) { float k = pow(t, 1.5)*by, a = t*7. - uT*2.3 + seed*6.28; return k*vec3(sin(a) + .35*sin(a*1.9 + 1.), .3*sin(a*.8 + 2.), .8*cos(a*.9 + seed*3.)); }
vec3 screen(vec3 c) { c = clamp(c, 0., 1.); return mix(c*12.92, 1.055*pow(max(c, 1e-4), vec3(1./2.4)) - .055, step(.0031, c)); }
const vec3 WHITE = vec3(.93, .89, .80), PALE = vec3(1., .86, .46), LIGHT = vec3(1., .72, .17), GOLD = vec3(1., .47, .03);`;
// A strand grows, gets a neck, and from there on its end leaves as a lock of its own. aPiece: how wide it is here, and 0 for the strand itself, 1 or 2 for a lock that has come loose.
const HAIR_V = /* glsl */`in vec4 aFlow; in vec4 aMore; in vec2 aPiece; in vec4 aWay; out vec3 vN, vAt; out vec4 vFlow, vMore; out vec2 vLoose; ${SWAY}
// Where his head was a moment ago, and a moment before that: the further out along a strand, the longer it takes to follow.
uniform mat4 uSoon, uLate; uniform vec4 uBody; uniform float uTall, uStir;
vec3 out_of(vec3 p, float held) { vec2 d = p.xz - uBody.xz; float l = length(d), near = max(0., held - l)*smoothstep(uBody.y - .35, uBody.y, p.y)*(1. - smoothstep(uTall, uTall + .3, p.y)); return vec3(d.x, 0., d.y)/max(l, .02)*near; }
void main() {
  float t = aFlow.x, seed = aMore.z, neck = aMore.w, w = aPiece.x, age = 0.; vec3 mid = position - normal*w, off = vec3(0.);
  if (neck > 0.) {
    float beat = uT/(2.7 + 1.6*fract(seed*7.7)) + seed*13.;
    if (aPiece.y < .5) { float grown = fract(beat), e = mix(neck + .13, 1.3, 1. - pow(1. - grown, 1.6)); w *= 1. - smoothstep(e - .3, e, t); w *= 1. - .62*smoothstep(.55, 1., grown)*exp(-pow((t - neck)/.075, 2.)); }
    else {
      float turn = (beat + aPiece.y)*.5, id = floor(turn), c = fract(id*.618 + seed*5.3 + aPiece.y*.37)*6.28; age = fract(turn);
      // The end leads and the rest is drawn after it, so the lock keeps the bend of the beard it came from and slowly uncurls.
      float len = length(aWay.xyz); vec3 way = aWay.xyz/len; mid -= way*(t - neck)*len*.6*smoothstep(0., .4, age); way = normalize(mat3(modelMatrix)*way);
      float go = age*2.9 + age*(t - 1.)*.35, far = go*go*.32 + go*.34, wave = t*6. - uT*2.6 + c;
      // The wind lifts it, also what hung down.
      off = way*far*(1. - .35*age) + vec3(.30, .62 - .35*way.y, .10)*far*far*.8 + age*vec3(.17*sin(wave) + .22*sin(c), .10*sin(wave*.8 + 2.) + .10*cos(c*2.), .16*cos(wave*.9) + .15*cos(c));
      float along = clamp((t - neck + .15)/(1.15 - neck), 0., 1.), belly = pow(max(0., sin(3.1416*pow(along, .8))), .8);
      w = mix(w*smoothstep(neck - .15, neck + .05, t), aPiece.x*.35 + aWay.w*.66*belly, smoothstep(0., .22, age)); w *= smoothstep(0., .1, along)*(1. - smoothstep(.93, 1., along)*.9)*(1. - .45*smoothstep(.5, 1., age));
      if (t < neck - .16) w = 0.;
    }
  }
  vec4 at = modelMatrix*vec4(mid + normal*w, 1.);
  // Brows hardly move, a moustache a little, and locks as much as they can. What has come loose is no longer pulled.
  float soft = smoothstep(.012, .06, aMore.y), first = 2.3*pow(t, 1.5)*(1. - .82*t)*soft, second = pow(t, 2.4)*soft; vec4 m = vec4(mid, 1.);
  vec3 here = (modelMatrix*m).xyz, pull = ((uSoon*m).xyz - here)*first + ((uLate*m).xyz - here)*second; float a = t*5.2 - uT*4.1 + seed*1.6;
  pull += vec3(sin(a), .35*sin(a*.7 + 1.), cos(a*.8 + .6))*uStir*pow(t, 1.7)*soft;
  // Nothing goes deeper into his chest than it hangs anyway.
  pull += out_of(here + pull, min(uBody.w, length(here.xz - uBody.xz)))*soft; pull.y = max(pull.y, uBody.y - .9 - here.y);
  at.xyz += sway(t, aMore.y, seed) + off + pull*(1. - .7*age); vAt = at.xyz; vN = normalize(mat3(modelMatrix)*normal); vFlow = aFlow; vMore = aMore; vLoose = vec2(aPiece.y, age); gl_Position = projectionMatrix*viewMatrix*at; }`;
const HAIR_F = /* glsl */`precision highp float; in vec3 vN, vAt; in vec4 vFlow, vMore; in vec2 vLoose; out vec4 o; uniform vec3 uToSun, uLook; uniform float uHeld, uWhite, uLow;${SWAY}
void main() {
  float t = vFlow.x, seed = vMore.z*6.28, age = vLoose.y, shine = smoothstep(vFlow.y - .46, vFlow.y + .3, t + age*.25), ahead = abs(dot(normalize(vN), uLook)), a = vFlow.w;
  bool whole = vFlow.w > .99, loose = vLoose.x > .5;
if (uHeld > .5 && (loose || vAt.y < uLow)) discard;
if (loose) a *= smoothstep(vMore.w - .15, vMore.w + .1, t);
#ifdef SOLID_PART
  if (!whole || loose || t > vFlow.z - .13) discard;
#else
  if (whole && !loose && t <= vFlow.z - .13) discard;
  // Light has no outline: its sides get soft, and a loose lock thins out as it goes.
  float airy = smoothstep(vFlow.z - .13, vFlow.z + .25, t);
  a *= mix(1., smoothstep(.02, .8, ahead), airy*(whole ? .85 : 1.))*mix(1., whole ? .86 : 1. - smoothstep(vFlow.z, 1.02, t), airy)*(1. - smoothstep(.38, .98, age + .07*sin(t*23. + seed))); if (a < .03) discard;
#endif
  float day = smoothstep(-.35, .75, dot(normalize(vN), uToSun)), rim = smoothstep(.5, .05, ahead);
  vec3 hair = WHITE*mix(vec3(.62, .64, .78), vec3(1.), day)*(1. - vMore.x*.16)*(1. - rim*.28);
  float band = .5 + .5*sin(t*11. - uT*3.4 + seed), warm = min(1., t + age*.3);
  vec3 light = mix(mix(PALE, LIGHT, smoothstep(vFlow.y, 1., warm)), GOLD, smoothstep(.5, 1., warm)*.6); light = mix(light, vec3(1., .94, .66), band*.22*(1. - .5*rim))*mix(.93, 1.04, day);
  o = vec4(mix(screen(mix(hair, light, shine)), vec3(1., .97, .88), uWhite), a);
}`;
const uLook = { value: new THREE.Vector3(0, 0, 1) }, /** 1 while only what still hangs on somebody counts, for the light around them. */
uHeld = { value: 0 }, uSoon = { value: new THREE.Matrix4() }, uLate = { value: new THREE.Matrix4() }, uBody = { value: new THREE.Vector4(0, -99, 0, 0) }, uTall = { value: 0 }, uStir = { value: 0 }, uWhite = { value: 0 }, /** How high the ground is where he stands. */ uLow = { value: -99 }, uniforms = { uT, uLook, uLow, uHeld, uSoon, uLate, uBody, uTall, uStir, uWhite, uToSun: INK_VALUES.uToSun };
/** For the outline that the light around him comes from: what is under the ground gives none. */
export { uLow };
export const heldOnly = (on: boolean) => { uHeld.value = on ? 1 : 0; };
/** Something that goes after a place and a turn on springs: late, too far, and back. */
class After {
  readonly at = new THREE.Vector3(NaN); readonly turn = new THREE.Quaternion(); private readonly speed = new THREE.Vector3(); private readonly spin = new THREE.Vector3();
  /** most: how far behind it can be, in tiles and in radians. */
  constructor(private readonly stiff: number, private readonly damp: number, private readonly most: readonly [number, number]) {}
  to(at: THREE.Vector3, turn: THREE.Quaternion, seconds: number) {
    // Whoever is suddenly somewhere else has his hair with him.
    if (!(this.at.distanceTo(at) < 4)) { this.at.copy(at); this.turn.copy(turn); this.speed.set(0, 0, 0); this.spin.set(0, 0, 0); return; }
    for (let left = Math.min(seconds, 0.1); left > 1e-6; left -= 0.008) {
      const s = Math.min(left, 0.008), { stiff, damp } = this;
      this.speed.addScaledVector(gap.subVectors(at, this.at), stiff * s).multiplyScalar(Math.max(0, 1 - damp * s)); this.at.addScaledVector(this.speed, s);
      this.spin.addScaledVector(turned(this.turn, turn, gap), stiff * s).multiplyScalar(Math.max(0, 1 - damp * s)); this.turn.premultiply(small(gap.copy(this.spin).multiplyScalar(s))).normalize();
    }
    const far = gap.subVectors(this.at, at).length(); if (far > this.most[0]) { this.at.copy(at).addScaledVector(gap, this.most[0] / far); this.speed.multiplyScalar(0.8); }
    const off = turned(turn, this.turn, gap).length(); if (off > this.most[1]) { this.turn.copy(turn).premultiply(small(gap.multiplyScalar(this.most[1] / off))); this.spin.multiplyScalar(0.8); }
  }
}
const gap = new THREE.Vector3(), step = new THREE.Quaternion();
/** The turn from a to b, as an axis as long as its angle. */
const turned = (a: THREE.Quaternion, b: THREE.Quaternion, out: THREE.Vector3) => { step.copy(a).invert().premultiply(b); const s = step.w < 0 ? -1 : 1, l = Math.hypot(step.x, step.y, step.z), k = l < 1e-6 ? 2 : 2 * Math.atan2(l, step.w * s) / l; return out.set(step.x, step.y, step.z).multiplyScalar(s * k); };
const small = (axis: THREE.Vector3) => { const l = axis.length(); return l < 1e-8 ? step.identity() : step.setFromAxisAngle(axis.divideScalar(l), l); };
/** Makes hair and beard go after a head, so that they trail as it moves, swing on when it stops, and lift with `lift`. */
export class HairSwing {
  private readonly soon = new After(150, 8.5, [0.42, 0.75]); private readonly late = new After(80, 5.2, [0.85, 1.25]); private readonly at = new THREE.Vector3(); private readonly turn = new THREE.Quaternion(); private readonly size = new THREE.Vector3(); private readonly goal = new THREE.Vector3(); private stir = 0;
  /** head: what the hair hangs on. body: the middle of his chest on the ground, from there to his shoulders, and how wide it is. lift: how far the wind of a blow takes it up, in tiles. white: how much a blow lights it up. */
  frame(head: THREE.Object3D, body: { x: number; z: number; low: number; high: number; wide: number }, lift: THREE.Vector3, white: number, seconds: number) {
    head.matrixWorld.decompose(this.at, this.turn, this.size);
    this.soon.to(this.goal.copy(this.at).addScaledVector(lift, 0.4), this.turn, seconds); this.late.to(this.goal.copy(this.soon.at).addScaledVector(lift, 0.6), this.soon.turn, seconds);
    const fast = Math.min(1, this.late.at.distanceTo(this.at) * 1.6); this.stir += (0.045 + 0.09 * fast - this.stir) * Math.min(1, seconds * 6);
    uSoon.value.compose(this.soon.at, this.soon.turn, this.size); uLate.value.compose(this.late.at, this.late.turn, this.size); uStir.value = this.stir; uWhite.value = white;
    uBody.value.set(body.x, body.low, body.z, body.wide); uTall.value = body.high;
  }
}
const paint = (vertexShader: string, fragmentShader: string, more: THREE.ShaderMaterialParameters = {}) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms, vertexShader, fragmentShader, ...more });
const thin = { transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true } as const;
const HAIR = paint(HAIR_V, HAIR_F, { defines: { SOLID_PART: 1 }, side: THREE.DoubleSide, ...marks(PERSON | SOLID | MAN) }), AIRY = paint(HAIR_V, HAIR_F, { ...thin, ...marks(MAN) });

let made = 0;
const chance = (n: number) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
/** The shape of one strand. It can still be moved and turned like any other. */
export function strandOf({ points, thick, light, fades, clear = 1, shade = 0, sway = 0.06, sheds = false, root = 0.55, seed }: Strand) {
  const curve = new THREE.CatmullRomCurve3(points.map(V)), n = sheds ? 26 : 24, m = thick > 0.05 ? 9 : 6, frames = curve.computeFrenetFrames(n), s = seed ?? chance(++made), at: number[] = [], normal: number[] = [], flow: number[] = [], more: number[] = [], piece: number[] = [], way: number[] = [], index: number[] = [];
  const wide = (t: number) => thick * Math.min(1, root + (1 - root) * Math.sin(Math.min(1, t / 0.32) * Math.PI / 2)) * (1 - Math.max(0, (t - 0.3) / 0.7) ** 1.7) + 0.002, neck = sheds ? Math.min(0.7, Math.max(0.52, fades + 0.14)) : 0, end = curve.getTangentAt(0.92), long = curve.getLength();
  for (let copy = 0; copy <= (sheds ? 2 : 0); copy++) { const from = at.length / 3, first = copy ? Math.max(0, Math.floor((neck - 0.17) * n)) : 0;
    for (let i = first; i <= n; i++) { const t = i / n, p = curve.getPointAt(t), w = wide(t);
      for (let k = 0; k < m; k++) { const g = k / m * Math.PI * 2, d = frames.normals[i]!.clone().multiplyScalar(Math.cos(g)).addScaledVector(frames.binormals[i]!, Math.sin(g)); at.push(p.x + d.x * w, p.y + d.y * w, p.z + d.z * w); normal.push(d.x, d.y, d.z); flow.push(t, light, fades, clear); more.push(shade, sway, s, neck); piece.push(w, copy); way.push(end.x * long, end.y * long, end.z * long, thick); } }
    for (let i = 0; i < n - first; i++) for (let k = 0; k < m; k++) { const a = from + i * m + k, b = from + i * m + (k + 1) % m; index.push(a, b, a + m, b, b + m, a + m); } }
  const hair = new THREE.BufferGeometry(), set = (g: THREE.BufferGeometry, name: string, list: number[], size: number) => g.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
  set(hair, 'position', at, 3); set(hair, 'normal', normal, 3); set(hair, 'aFlow', flow, 4); set(hair, 'aMore', more, 4); set(hair, 'aPiece', piece, 2); set(hair, 'aWay', way, 4); hair.setIndex(index);
  return hair;
}
/** Any plain shape as hair that doesn't move, such as what the strands grow from. */
export function hairOf(shape: THREE.BufferGeometry, shade = 0) {
  const n = shape.attributes.position!.count, flow = new Float32Array(n * 4), more = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { flow.set([0, 2, 2, 1], i * 4); more[i * 4] = shade; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', shape.attributes.position!.clone()); if (shape.index) g.setIndex(shape.index.clone()); g.computeVertexNormals();
  g.setAttribute('aFlow', new THREE.BufferAttribute(flow, 4)); g.setAttribute('aMore', new THREE.BufferAttribute(more, 4)); g.setAttribute('aPiece', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); g.setAttribute('aWay', new THREE.BufferAttribute(new Float32Array(n * 4), 4)); return g;
}
const joined = (shapes: readonly THREE.BufferGeometry[], names: readonly string[]) => {
  const all = new THREE.BufferGeometry(), index: number[] = []; let from = 0;
  for (const s of shapes) { const n = s.attributes.position!.count, i = s.index; if (i) for (let k = 0; k < i.count; k++) index.push(i.getX(k) + from); else for (let k = 0; k < n; k++) index.push(k + from); from += n; }
  for (const name of names) { const list = shapes.map(s => s.attributes[name]!), out = new Float32Array(from * list[0]!.itemSize); let k = 0; for (const a of list) { out.set(a.array as Float32Array, k); k += a.count * a.itemSize; } all.setAttribute(name, new THREE.BufferAttribute(out, list[0]!.itemSize)); }
  all.setIndex(index); return all;
};
/** Everything of one joint that flows. */
export function flowing(hair: readonly THREE.BufferGeometry[]) {
  const group = new THREE.Group(), add = (g: THREE.BufferGeometry, p: THREE.Material, order: number) => { const o = new THREE.Mesh(g, p); o.frustumCulled = false; o.renderOrder = order; group.add(o); return o; };
  const g = joined(hair, ['position', 'normal', 'aFlow', 'aMore', 'aPiece', 'aWay']); add(g, HAIR, 0).onBeforeRender = (_r, _s, camera) => { uT.value = performance.now() / 1000 % 600; camera.getWorldDirection(uLook.value); };
  // What is clear shows whatever was drawn before it, so what is in front has to come last. There is one order for when it is seen from ahead and above, and one from behind.
  // Lock by lock, so that one lies over the other as a whole, and loose ones over all: sorted by triangle alone, two that touch cut teeth into each other.
  const i = g.index!.array, at = g.attributes.position!, more = g.attributes.aMore!, piece = g.attributes.aPiece!, whose = (n: number) => more.getZ(n) * 10 + piece.getY(n);
  const sorted = (front: 1 | -1) => {
    const deep = (n: number) => at.getZ(n) * 0.72 * front + at.getY(n) * 0.69, sums = new Map<number, [number, number]>(), all: [number, number, number][] = [];
    for (let k = 0; k < i.length; k += 3) { const n = i[k]!, id = whose(n), sum = sums.get(id) ?? [0, 0]; if (sum[1] < 8) { sum[0] += at.getZ(n) * front + at.getY(n) * 0.35 + (piece.getY(n) ? 2 : 0); sum[1]++; } sums.set(id, sum); }
    for (let k = 0; k < i.length; k += 3) { const sum = sums.get(whose(i[k]!))!; all.push([k, sum[0] / sum[1], deep(i[k]!) + deep(i[k + 1]!) + deep(i[k + 2]!)]); }
    all.sort((a, b) => a[1] - b[1] || a[2] - b[2]); const out = new THREE.BufferGeometry(); for (const [name, a] of Object.entries(g.attributes)) out.setAttribute(name, a);
    out.setIndex(all.flatMap(([k]) => [i[k]!, i[k + 1]!, i[k + 2]!])); return out;
  };
  const ahead = add(sorted(1), AIRY, 5), behind = add(sorted(-1), AIRY, 5), to = new THREE.Vector3(), look = new THREE.Vector3();
  /** Call it once it is in its place. look: the way that the camera looks. */
  return Object.assign(group, { turnTo(camera: THREE.Vector3) { const front = look.setFromMatrixColumn(group.matrixWorld, 2).dot(to.copy(camera)) <= 0; ahead.visible = front; behind.visible = !front; } });
}
export type Flowing = ReturnType<typeof flowing>;
/** The way that the camera looked last. */
export const lookedAt = uLook.value;
