// Water that is poured in a high arc: a round jet that runs from a mouth to the ground, with light and shade on it, lines that run along with it and gaps where it tears apart,
// a crown of water that keeps jumping up where it lands, and its shadow on the ground. The Drizzlepot's (tending.ts).
import * as THREE from 'three';
import { clamp } from '../../../rules/numbers';
import { ON_GROUND } from '../ink';

/** In tiles: how high the arc rises over the straight way, at least and more for each tile of it, and how thick it is at the mouth and where it lands. FAST: how fast the water runs, in tiles a second. ENDS: seconds until the last of it has come down. */
const RISES = 0.55, STEEP = 0.17, THIN = 0.12, THICK = 0.25, FAST = 8.5, ENDS = 0.34, LONG = 48, ROUND = 14;
const NOISE = /* glsl */`
float h1(float n) { return fract(sin(n*127.1)*43758.5453); }
float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7)))*43758.5453); }
/** Goes around without a seam: n cells around, any number along. */
float round2(vec2 p, float n) { vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); float a = mod(i.x, n), b = mod(i.x + 1., n); return mix(mix(h2(vec2(a, i.y)), h2(vec2(b, i.y)), f.x), mix(h2(vec2(a, i.y + 1.)), h2(vec2(b, i.y + 1.)), f.x), f.y); }`;
/** Where it is at t, and which way it runs. */
const WAY = /* glsl */`uniform vec3 uA, uB; uniform float uRise, uFat;
vec3 way(float t) { vec3 p = mix(uA, uB, t); p.y += uRise*4.*t*(1. - t); return p; }`;

function tubeShape() {
  const g = new THREE.BufferGeometry(), at: number[] = [], index: number[] = [];
  for (let i = 0; i <= LONG; i++) for (let k = 0; k <= ROUND; k++) { at.push(i / LONG, k / ROUND, 0); if (i < LONG && k < ROUND) { const a = i * (ROUND + 1) + k, b = a + ROUND + 1; index.push(a, b, a + 1, a + 1, b, b + 1); } }
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setIndex(index);
  return g;
}
const JET_VERTEX = /* glsl */`${WAY}
uniform float uTime, uLong; varying vec2 vP; varying vec3 vN;
${NOISE}
void main() {
  float t = position.x, a = position.y*6.2831853, s = t*uLong;
  vec3 p = way(t), ahead = normalize(way(t + .01) - way(t - .01)), side = normalize(cross(ahead, vec3(0., 1., 0.))), up = cross(side, ahead);
  // Swells run down along it, and it gets wider and rougher the further it falls.
  float r = mix(${THIN}, ${THICK}, t*t*.6 + t*.4)*(1. + .17*sin(s*5.5 - uTime*${(FAST * 5.5).toFixed(1)}) + (.25 + .75*t)*(round2(vec2(position.y*5., s*2.2 - uTime*${(FAST * 2.2).toFixed(1)}), 5.) - .5))*uFat;
  vN = side*cos(a) + up*sin(a); vP = vec2(position.y, t);
  gl_Position = projectionMatrix*modelViewMatrix*vec4(p + vN*r, 1.);
}`;
const JET_FRAGMENT = /* glsl */`uniform float uTime, uLong, uHead, uTail; varying vec2 vP; varying vec3 vN;
${NOISE}
void main() {
  float t = vP.y, s = t*uLong - uTime*${FAST.toFixed(1)};
  // Its first and its last end are ragged.
  float rag = (round2(vec2(vP.x*7., s*3.), 7.) - .5)*.9/uLong;
  if (t > uHead + rag || t < uTail + rag) discard;
  // It tears into strands and drops toward the end.
  float tear = round2(vec2(vP.x*7., s*1.15), 7.);
  if (tear < .46*smoothstep(.5, 1., t)) discard;
  float lit = dot(normalize(vN), normalize(vec3(-.35, .85, .4)));
  vec3 c = mix(vec3(.16, .50, .64), vec3(.36, .76, .84), smoothstep(-.35, -.25, lit)); c = mix(c, vec3(.60, .90, .94), smoothstep(.55, .63, lit));
  // Long pale lines that run along with the water.
  float line = round2(vec2(vP.x*9., s*.62), 9.); c = mix(c, vec3(.93, 1., .99), smoothstep(.7, .74, line)*(.35 + .55*step(-.2, lit)));
  c = mix(c, vec3(1.), smoothstep(.93, .95, lit)*.8);
  // Pale where it is torn, as foam is.
  c = mix(c, vec3(.92, .99, .99), (1. - smoothstep(0., .07, tear - .46*smoothstep(.5, 1., t)))*smoothstep(.45, .6, t));
  gl_FragColor = vec4(c, .95);
  #include <colorspace_fragment>
}`;

/** The crown: a ring of water that jumps up, opens outward and falls, again and again. Two of them take turns. */
function crownShape() {
  const g = new THREE.BufferGeometry(), at: number[] = [], index: number[] = [], n = 60;
  for (let ring = 0; ring < 2; ring++) for (let i = 0; i <= n; i++) for (const v of [0, 0.5, 1]) { at.push(i / n, v, ring); }
  for (let ring = 0; ring < 2; ring++) for (let i = 0; i < n; i++) for (const v of [0, 1]) { const a = (ring * (n + 1) + i) * 3 + v, b = a + 3; index.push(a, b, a + 1, a + 1, b, b + 1); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setIndex(index);
  return g;
}
const CROWN_VERTEX = /* glsl */`uniform float uTime, uBig; varying vec3 vP; varying float vHigh;
${NOISE}
void main() {
  float beat = uTime*2.3 + position.z*.5, q = fract(beat), n = floor(beat)*2. + position.z, a = position.x*6.2831853, v = position.y;
  float cell = position.x*11., tooth = 1. - abs(fract(cell) - .5)*2., tall = (.35 + .65*h1(mod(floor(cell), 11.) + n*17.));
  float up = sin(3.14159*pow(q, .7)), high = up*(.16 + .5*tooth*tall)*v, r = mix(.16, .62, 1. - (1. - q)*(1. - q)) + v*(.06 + .22*q);
  vP = vec3(position.x, v, q); vHigh = high;
  gl_Position = projectionMatrix*modelViewMatrix*vec4(vec3(sin(a)*r, high, cos(a)*r)*uBig, 1.);
}`;
const CROWN_FRAGMENT = /* glsl */`uniform float uShow; varying vec3 vP; varying float vHigh;
void main() {
  float a = (1. - smoothstep(.75, 1., vP.z))*uShow; if (a < .02) discard;
  vec3 c = mix(vec3(.38, .78, .85), vec3(.70, .94, .96), smoothstep(.2, .3, vP.y)); c = mix(c, vec3(.97, 1., 1.), smoothstep(.62, .7, vP.y));
  gl_FragColor = vec4(c, a*.95);
  #include <colorspace_fragment>
}`;
const SHADE_VERTEX = /* glsl */`${WAY} varying vec2 vP;
void main() { float t = position.x, s = position.y*2. - 1.; vec3 p = mix(uA, uB, t), w = normalize(cross(vec3(uB.x - uA.x, 0., uB.z - uA.z), vec3(0., 1., 0.))); vP = vec2(t, s); float high = way(t).y;
  // It falls away from the light, further the higher the water is.
  gl_Position = projectionMatrix*modelViewMatrix*vec4(p.x + w.x*s*.24*uFat + high*.16, .035, p.z + w.z*s*.24*uFat - high*.1, 1.); }`;
const SHADE_FRAGMENT = /* glsl */`uniform float uHead, uTail; varying vec2 vP;
void main() { float a = (1. - smoothstep(.35, 1., abs(vP.y)))*step(uTail, vP.x)*step(vP.x, uHead); gl_FragColor = vec4(.10, .16, .28, a*.3); }`;

const shapes = () => ({ jet: tubeShape(), crown: crownShape(), shade: (() => { const g = new THREE.PlaneGeometry(1, 1, 16, 1); g.translate(0.5, 0.5, 0); return g; })() });
let made: ReturnType<typeof shapes> | null = null;

export class Pour {
  readonly group = new THREE.Group();
  private readonly u = { uA: { value: new THREE.Vector3() }, uB: { value: new THREE.Vector3() }, uRise: { value: 1 }, uTime: { value: 0 }, uLong: { value: 1 }, uHead: { value: 0 }, uTail: { value: 0 }, uShow: { value: 0 }, uBig: { value: 1 }, uFat: { value: 1 } };
  private readonly crown: THREE.Mesh; private readonly paints: THREE.ShaderMaterial[];
  private head = 0; private ends = -1;
  constructor() {
    const { u } = this, s = made ??= shapes(), paint = (vertexShader: string, fragmentShader: string, more: THREE.ShaderMaterialParameters = {}) => new THREE.ShaderMaterial({ uniforms: u, vertexShader, fragmentShader, transparent: true, side: THREE.DoubleSide, ...more });
    this.paints = [paint(JET_VERTEX, JET_FRAGMENT), paint(CROWN_VERTEX, CROWN_FRAGMENT), paint(SHADE_VERTEX, SHADE_FRAGMENT, { ...ON_GROUND })];
    const mesh = (g: THREE.BufferGeometry, i: number) => { const m = new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(g, this.paints[i]!); m.frustumCulled = false; this.group.add(m); return m; }, jet = mesh(s.jet, 0), crown = mesh(s.crown, 1), shade = mesh(s.shade, 2);
    jet.renderOrder = 5; crown.renderOrder = 4; shade.renderOrder = -8; this.crown = crown; this.group.visible = false;
  }
  /** Whether water comes down on the ground right now. */
  get lands() { return this.head >= 1 && (this.ends < 0 || this.ends < ENDS); }
  /** Lets go of the mouth: what is in the air still comes down. */
  stop() { if (this.ends < 0) this.ends = 0; }
  /** from: the mouth. to: on the ground. head: how much of the way it has come. rise: how much higher than its ends the middle is, if not as usual. fat: how many times as thick. tail: how much of the way its end has come, for water that is thrown and doesn't run on. Returns false once nothing is left of it. */
  frame(seconds: number, from: THREE.Vector3 | null, to: { x: number; y: number; z: number }, head: number, big: number, { rise, fat = 1, tail: own }: { rise?: number; fat?: number; tail?: number } = {}): boolean {
    const { u } = this;
    if (from && this.ends < 0) u.uA.value.copy(from);
    u.uB.value.set(to.x, to.y, to.z); this.head = Math.max(this.head, head);
    if (this.ends >= 0) this.ends += seconds;
    const gap = Math.max(0.3, Math.hypot(to.x - u.uA.value.x, to.z - u.uA.value.z)), tail = own !== undefined && this.ends < 0 ? own : this.ends < 0 ? -0.2 : clamp(this.ends / ENDS) * 1.2;
    u.uTime.value += seconds; u.uFat.value = fat; u.uRise.value = rise ?? RISES + STEEP * gap; u.uLong.value = Math.hypot(gap, u.uA.value.y) + u.uRise.value; u.uHead.value = this.head >= 1 ? 1.2 : this.head; u.uTail.value = tail; u.uBig.value = big;
    this.crown.position.set(to.x, to.y, to.z); u.uShow.value = clamp(u.uShow.value + seconds * (this.lands ? 12 : -7));
    this.group.visible = this.head > 0;
    return this.ends < ENDS + 0.2;
  }
  /** Only the crown, once and as large as this: water that bursts up all around a spot. age: in seconds. Returns false once it is over. */
  bursts(age: number, at: { x: number; z: number }, wide: number): boolean {
    const { u } = this, big = wide / 0.84;
    u.uTime.value = Math.min(age, 0.42); u.uHead.value = u.uTail.value = -9; u.uShow.value = 1; u.uBig.value = big;
    this.crown.position.set(at.x, 0.05, at.z); this.group.visible = age < 0.42;
    return this.group.visible;
  }
  free() { for (const p of this.paints) p.dispose(); }
}
