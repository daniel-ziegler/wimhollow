// Shadow on one enemy (rules/element-tricks.ts): your shadow reaches over the ground to your target and spreads out under it, further and darker with each stack, and draws back as they fade.
// When a big blow lands while much of it is there, the figure draws it up into itself, grows, and cuts through the enemy (slash below). The figure that strikes along is drawn by echoes.ts.
import * as THREE from 'three';
import { clamp } from '../../../rules/numbers';
import { NOISE } from '../flames';

/** How far the pool reaches beyond the enemy, in tiles for the stacks to this power, and at most. draws: how much of it goes up into the figure for a big blow. It is not used up by that, so only a little. follows: how fast it grows and draws back, in milliseconds. beats: how long a new stack shows. */
const POOL = { first: 0.12, each: 0.17, power: 0.78, most: 1.9, draws: 0.12, grows: 90, goes: 260, beats: 240, comes: 160 } as const;
/** From so many stacks on a big blow bursts, and with so many it is at its largest. bigger: so many times your usual blow is a big one, and the most that counts. lasts: in milliseconds. */
const BURST = { from: 3.5, full: 20, bigger: 1.3, most: 2.6, lasts: 620, again: 220 } as const;

const FLAT = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } as const;
/** From outside to inside: a thin bright edge, violet, and then nearly black. */
const TONES = /* glsl */`vec4 ink(float in1, float soft, float dark, float lit) {
  if (in1 <= 0.) return vec4(0.);
  vec3 c = in1 < soft ? mix(vec3(.72, .42, 1.), vec3(.97, .88, 1.), lit) : in1 < soft*2.6 ? mix(vec3(.36, .13, .62), vec3(.66, .34, 1.), lit) : vec3(.07, .03, .15);
  float a = (in1 < soft*2.6 ? 1. : dark)*smoothstep(0., soft*.5, in1); return vec4(c*a, a); }`;
const ground = () => new THREE.ShaderMaterial({
  ...FLAT, uniforms: { uHalf: { value: 1 }, uWide: { value: 1 }, uMuch: { value: 0 }, uBeat: { value: 0 }, uBurst: { value: 0 }, uShow: { value: 0 }, uClock: { value: 0 }, uTo: { value: new THREE.Vector2() } },
  vertexShader: 'varying vec2 vAt; uniform float uHalf; void main() { vAt = position.xz*uHalf; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
  fragmentShader: /* glsl */`precision highp float; varying vec2 vAt; uniform float uWide, uMuch, uBeat, uBurst, uShow, uClock; uniform vec2 uTo; ${NOISE} ${TONES}
void main() {
  float r = length(vAt), far = uWide + uBurst; vec2 way = vAt/max(r, .001);
  // Its edge runs out in long tongues, which creep around slowly.
  float tongue = ns(way*3.4 + vec2(uClock*.16, 4.)), fine = ns(way*8. - vec2(uClock*.3, r*.8)), edge = far*(.74 + .5*tongue*tongue + .12*fine + uBurst*.25*fine);
  float pool = edge - r;
  // And it hangs together with the feet of the one who casts it.
  float on = clamp(dot(vAt, uTo)/max(dot(uTo, uTo), .01), 0., 1.), arm = mix(.34, .2, on)*(.7 + .5*uMuch) + .1*(ns(vAt*3. + uClock*.4) - .5) - length(vAt - uTo*on);
  float k = .35, h = clamp(.5 + .5*(pool - arm)/k, 0., 1.), in1 = mix(arm, pool, h) + k*h*(1. - h);
  in1 = mix(in1 - 1.2, in1, uShow);
  vec4 c = ink(in1, .035 + .03*uBeat + .05*uBurst, .5 + .42*uMuch, max(uBeat, uBurst));
  // Inside something is pulled to the middle, in thin curved streaks.
  float turn = atan(way.x, way.y) + 1.4*r/max(far, .1), streak = smoothstep(.66, .8, ns(vec2(turn*3.2, r*1.6 + uClock*1.1)))*smoothstep(.12, .4, in1)*(.18 + .5*uMuch + .6*uBurst);
  c.rgb += vec3(.42, .17, .72)*streak*c.a*.7;
  if (c.a < .01) discard; gl_FragColor = c;
}` });
/** The cut of the figure when it has drawn all of the shadow up into itself: one wide blow from over its head down through the enemy. */
const cut = () => new THREE.ShaderMaterial({
  // The mark PERSON can't keep it off people, because small enemies have it too, and then nothing of it shows. So it ends over the enemy, before it gets to whoever stands in front.
  ...FLAT, uniforms: { uAge: { value: 0 }, uSeed: { value: 0 }, uSide: { value: 1 } },
  vertexShader: 'varying vec2 vAt; void main() { vAt = position.xy; vec4 w = modelMatrix*vec4(0., 0., 0., 1.); vec3 side = normalize(vec3(viewMatrix[0][0], 0., viewMatrix[2][0])), off = normalize(vec3(viewMatrix[0][2], 0., viewMatrix[2][2])); float big = length(modelMatrix[0].xyz); w.xyz += side*position.x*big + off*length(modelMatrix[2].xyz); w.y += position.y*big; gl_Position = projectionMatrix*viewMatrix*w; }',
  fragmentShader: /* glsl */`precision highp float; varying vec2 vAt; uniform float uAge, uSeed, uSide; ${NOISE} ${TONES}
void main() {
  // Around the shoulder of the figure: 0 is straight up, and it grows toward the enemy and down.
  vec2 p = vec2(vAt.x*uSide, vAt.y) - vec2(.6, .2); float r = length(p), turn = atan(-p.x, p.y), head = mix(-.5, 1.8, 1. - pow(1. - min(1., uAge*7.), 2.)), tail = mix(-.5, 1.8, smoothstep(.1, .8, uAge)), u = (turn - tail)/max(head - tail, .01);
  if (u < 0. || u > 1.) discard;
  float body = pow(u, .55)*pow(1. - u, .2)*1.15, streak = ns(vec2(r*26. + uSeed, turn*1.3 - uAge*2.)), torn = fb(vec2(r*9. + uSeed, turn*2.2 - uAge*3.));
  float outer = .74 - r + .012*(streak - .5), inner = r - (.74 - .36*body*(1. - .55*smoothstep(.2, 1., uAge))) - .16*streak*streak;
  float in1 = min(outer, inner*.8) - smoothstep(.15, 1., uAge)*.16*torn;
  float flash = exp(-uAge*9.); vec4 c = ink(in1, .011 + .014*flash, .96, flash); c *= smoothstep(-.02, .05, vAt.y);
  if (c.a < .01) discard; gl_FragColor = c;
}` });
const SHEET = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), UP = new THREE.PlaneGeometry(2.1, 1).translate(0.1, 0.48, 0), RIGHT = new THREE.Vector3();

export interface Casts { readonly x: number; readonly y: number; readonly z: number; /** Of the enemy, in tiles. */ readonly wide: number; readonly many: number; /** Where the figure stands. */ readonly from: { readonly x: number; readonly z: number }; /** How much of it the figure has drawn up into itself for a big blow, from 0 to 1. */ readonly drawn: number }
/** One person's shadow over the ground. */
export class ShadowPool {
  readonly group = new THREE.Group();
  private readonly flat = ground(); private readonly sharp = cut();
  private readonly pool = new THREE.Mesh(SHEET, this.flat); private readonly slash = new THREE.Mesh(UP, this.sharp);
  private many = 0; private show = 0; private beat = 0; private clock = Math.random() * 40; private told = 0; private usual = 0; private age = Infinity; private power = 0; private at: Casts | null = null;
  constructor() { this.pool.renderOrder = 1; this.slash.renderOrder = 2.6; for (const mesh of [this.pool, this.slash]) { mesh.frustumCulled = false; mesh.visible = false; this.group.add(mesh); } this.slash.onBeforeRender = (_r, _s, camera) => { RIGHT.setFromMatrixColumn(camera.matrixWorld, 0); }; }
  get gone() { return this.show < 0.01 && this.age > 1; }
  /** Its figure struck for this much. Returns how strongly it bursts, from 0 to 1. */
  strikes(much: number): number {
    const more = this.usual ? much / this.usual : 1; this.usual = this.usual ? this.usual + (much - this.usual) * 0.18 : much;
    if (more < BURST.bigger || this.many < BURST.from || this.age * BURST.lasts < BURST.again) return 0;
    this.power = (clamp((this.many - BURST.from) / (BURST.full - BURST.from)) ** 0.6 * 0.7 + 0.3) * clamp(0.7 + 0.3 * (more - BURST.bigger) / (BURST.most - BURST.bigger)); this.age = 0; this.sharp.uniforms.uSeed!.value = Math.random() * 20;
    return this.power;
  }
  frame(casts: Casts | null, elapsedMs: number) {
    const ms = Math.min(100, elapsedMs), to = (from: number, until: number, takes: number) => from + (until - from) * (1 - Math.exp(-ms / takes));
    if (casts) { if (casts.many > this.told) this.beat = 1; this.told = casts.many; this.at = casts; } else this.told = 0;
    const many = casts?.many ?? 0; this.many = to(this.many, many, many > this.many ? POOL.grows : POOL.goes); this.show = to(this.show, casts ? 1 : 0, casts ? POOL.comes : POOL.goes);
    this.beat = Math.max(0, this.beat - ms / POOL.beats); this.age += ms / BURST.lasts; this.clock += ms / 1000 * (1 + this.many * 0.04);
    const { at } = this, { pool, slash } = this; pool.visible = !!at && this.show > 0.01; slash.visible = !!at && this.age < 1; if (!at) return;
    const wide = (at.wide + POOL.first + Math.min(POOL.most, POOL.each * this.many ** POOL.power) + 0.1 * this.beat) * (1 - POOL.draws * (casts?.drawn ?? 0)), burst = this.age < 1 ? this.power * (1 - Math.exp(-this.age * 30)) * (1 - this.age) ** 2 : 0, dx = at.from.x - at.x, dz = at.from.z - at.z, half = Math.max(wide * 1.45 + 1.6 * burst, Math.hypot(dx, dz) + 0.6), u = this.flat.uniforms;
    pool.position.set(at.x, at.y + 0.05, at.z); pool.scale.set(half, 1, half);
    u.uHalf!.value = half; u.uWide!.value = wide; u.uMuch!.value = clamp(this.many / 20) ** 0.6; u.uBeat!.value = this.beat; u.uBurst!.value = burst; u.uShow!.value = this.show; u.uClock!.value = this.clock; (u.uTo!.value as THREE.Vector2).set(dx, dz);
    // It faces the camera, and begins on the side where the figure stands.
    if (slash.visible) { const big = 1.25 + at.wide * 0.9 + 2.5 * this.power, v = this.sharp.uniforms; slash.position.set(at.x, at.y, at.z); slash.scale.set(big, big, at.wide * 0.8); v.uAge!.value = this.age; if (this.age < 0.05) v.uSide!.value = RIGHT.x * dx + RIGHT.z * dz < 0 ? -1 : 1; }
  }
  dispose() { this.flat.dispose(); this.sharp.dispose(); this.group.removeFromParent(); }
}
