// What the Pandragon's big attacks do to the ground before they hit. None of it is a red shape: what comes shows by itself, exactly where the rules have it.
// breath: the grass and the air of the place that it is about to blow over stream into its mouth. star: a falling star of wind, and the whirl that waits for it on the ground. shade: its own shadow, where it comes down.
// turf: pieces of the ground tremble and come loose, and then all of them leap. storm: leaves race around the whole field, but not where it stays calm.
import * as THREE from 'three';
import type { Mark } from '../../../rules/features/bosses/marks';
import { clamp, mix, smooth } from '../../../rules/numbers';
import type { ForestView } from '../forest/forest';
import { Batch, ON_GROUND } from '../ink';
import { aboveYou } from '../mountain/ground';
import { join } from '../shapes';
import { Orbs } from '../../pack/orb';
import { leafShape } from '../wind/breath';
import { sod, SODS } from './pandragon-shapes';

const KINDS = ['breath', 'star', 'shade', 'turf', 'storm', 'splat'] as const;
export type Sign = typeof KINDS[number];
const isSign = (look: string): look is Sign => (KINDS as readonly string[]).includes(look);

const FRAGMENT = /* glsl */`varying vec2 vP; uniform float uShare, uShow, uAge, uR, uArc, uHole, uN, uOut; uniform vec3 uCalm[3];
float h1(float n) { return fract(sin(n*91.7 + 3.1)*43758.5); }
float wave(float a, float n) { return .5*sin(a*3. + n) + .3*sin(a*5. + n*2.3) + .2*sin(a*9. + n*4.1); }
/** One long stroke of a brush after another along v, thick behind its head. */
float stroke(float side, float v, float thick) { float f = fract(v), t = smoothstep(0., .07, f)*(1. - smoothstep(.12, .8, f)); return smoothstep(thick*t, thick*t*.55, abs(side))*step(.02, t); }
void main() {
  float l = length(vP), turn = atan(vP.x, vP.y), s = uShare; vec3 c = vec3(0.); float a = 0.;
#if KIND == 0
  float off = abs(turn) - uArc, d = max(l - uR, l*sin(min(off, 1.57))) + .16*wave(l*1.4 + turn*4., uN); if (d > 0.) discard;
  float soft = smoothstep(0., -.45, d);
  if (uOut >= 0.) {
    // All of it bursts out again as one rolling cloud of air with a scalloped front, torn into long wisps behind.
    float k = min(1., uOut/.3), front = uR*(1. - pow(1. - k, 2.2)), b = turn*uR*.42, bump = .55*abs(sin(b + uN)) + .3*abs(sin(b*2.1 + uN*3. + uOut*6.)), e = front - 1. + bump*min(1., front*.25) - l; if (e < 0.) discard;
    float wisps = smoothstep(.1, .75, .5 + .5*sin(turn*uR*.9 + .7*sin(l*.7 - uOut*9. + uN))), long_ = mix(2.2, 6.5, wisps), body = 1. - smoothstep(long_*.25, long_, e);
    float lip = 1. - smoothstep(.1, .55 + .3*bump, e); c = mix(vec3(.80, .93, .80), vec3(.98, 1., .95), max(lip, .6*wisps)); a = soft*body*mix(.62, .92, lip)*(1. - smoothstep(.26, .5, uOut)); gl_FragColor = vec4(pow(c, vec3(2.2)), a); return;
  }
  // Strokes that run to its mouth, faster and faster. Near it there is only room for some.
  float n = floor(uR*uArc*2.*.55), at = (turn/uArc*.5 + .5)*n + .28*sin(l*.8 + uN), id = floor(at), me = h1(id + uN), v = l*.12 + uAge*(.6 + 1.*s) + me*7.;
  float room = l*uArc*2./n, line = stroke((fract(at) - .5)*room, v, .13 + .09*me)*step(h1(id + 9.), l/uR*1.5 + .05);
  float dark = mod(id, 3.) < .5 ? 1. : 0.;
  c = vec3(.10, .24, .13); a = soft*(.07 + .12*s);
  float much = line*soft*smoothstep(.6, 2., l); c = mix(c, mix(vec3(.90, .96, .80), vec3(.07, .2, .1), dark), much); a = mix(a, mix(.5, .42, dark)*(.55 + .45*s), much);
#elif KIND == 1
  // Air whirls together where a star comes down, in bent strokes that run inward, faster and brighter. All of the place is darker at once, so that its edge is clear from the beginning.
  float d = l - uR + .07*wave(turn*2. + uAge*2., uN); if (d > 0.) discard; float px = fwidth(l)*1.5;
  float arm = turn/6.2832*6. + 1.5*log(l + .25) - uAge*(.35 + .5*s), id = mod(floor(arm), 6.), me = h1(id + uN), v = l/uR*.9 + uAge*(.9 + 1.3*s) + me*5.;
  float line = stroke((fract(arm) - .5)*l*1.047, v, .05 + .17*(.5 + me)*l/uR*(.6 + .6*s))*smoothstep(0., -.12, d);
  float lit = s*s*exp(-l*l*1.6), edge = smoothstep(-.17 - px, -.1, d)*smoothstep(0., -px, d)*(.55 + .45*sin(turn*3. - uAge*7. + uN));
  c = vec3(.05, .17, .2); a = smoothstep(0., -px, d)*mix(.24, .4, s);
  c = mix(c, vec3(.55, .95, .85), lit); a = max(a, lit*.85);
  c = mix(c, mix(vec3(.74, 1., .9), vec3(1., .93, .62), step(.66, me)), line); a = max(a, line*mix(.6, .95, s));
  c = mix(c, vec3(.86, 1., .93), edge); a = max(a, edge*mix(.5, .9, s));
#elif KIND == 2
  // All of the place at once, and in it the shadow itself, which grows until it fills it.
  float d = l - uR, px = fwidth(l)*1.5, grown = uR*mix(.3, 1., s*s); if (d > 0.) discard;
  c = vec3(.07, .12, .16); a = smoothstep(0., -px, d)*mix(.2, .3, s);
  a = max(a, (1. - smoothstep(grown*mix(.55, .9, s), grown, l))*mix(.34, .62, s));
#elif KIND == 3
  // The turf tears into pieces, each with its own outline, and soil shows between them, wider and wider. Some tip a little, so that they catch the light in another way.
  float d = max(l - uR, uHole - l) + .1 + .1*wave(turn*2., uN); if (d > 0.) discard;
  vec2 q = vP/1.55 + uN, base = floor(q), at = fract(q), near = vec2(0.), cell = vec2(0.); float best = 9., gap = 9.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(float(x), float(y)), p = g + .5 + .42*vec2(sin(h1(dot(base + g, vec2(7.3, 31.1)))*6.28), cos(h1(dot(base + g, vec2(13.7, 5.9)))*6.28)) - at; float e = dot(p, p); if (e < best) { best = e; near = p; cell = base + g; } }
  for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) { vec2 g = vec2(float(x), float(y)), p = g + .5 + .42*vec2(sin(h1(dot(base + g, vec2(7.3, 31.1)))*6.28), cos(h1(dot(base + g, vec2(13.7, 5.9)))*6.28)) - at; if (dot(p - near, p - near) > .0001) gap = min(gap, dot(.5*(p + near), normalize(p - near))); }
  float me = h1(dot(cell, vec2(3.1, 17.7))), late = smoothstep(.72, 1., s), open_ = mix(.012, .035, s)*(.5 + me) + .11*late, soil = 1. - smoothstep(open_, open_ + .05, gap + .025*sin(vP.x*9. + me*6.)*sin(vP.y*8.));
  float lit = dot(near, vec2(sin(me*6.28), cos(me*6.28)))*s; c = mix(vec3(.11, .2, .07), vec3(.85, .95, .5), step(0., lit)); a = (.16 + .1*me)*s + abs(lit)*.22;
  c = mix(c, mix(vec3(.13, .25, .09), vec3(.27, .17, .1), late), soil); a = mix(a, mix(.34, .92, late), soil)*smoothstep(0., -.18, d);
#elif KIND == 4
  float d = l - uR, safe = 1e3; for (int i = 0; i < 3; i++) if (uCalm[i].z > 0.) safe = min(safe, length(vP - uCalm[i].xy) - uCalm[i].z);
  if (d > 0.) discard; float px = fwidth(l)*1.5, out_ = smoothstep(0., .22, safe);
  float row = l*.4, id = floor(row), me = h1(id + uN), v = (turn + uAge*(.5 + .9*s)*(6./(l + 3.)))*(1.2 + l*.2)/6.283*3. + me*5.;
  float line = stroke((fract(row) - .5)/.4, v, .12 + .16*me)*out_*step(.25, h1(floor(v) + id*5.)), gold = step(.5, h1(id*3. + uN));
  c = vec3(.09, .17, .15); a = out_*mix(.16, .46, s)*smoothstep(0., -1.5, d);
  c = mix(c, mix(vec3(.93, .95, .82), vec3(.93, .68, .28), gold), line); a = max(a, line*.5*smoothstep(0., -1.5, d));
  // Where it is calm the sun shines.
  float rim = smoothstep(-.2 - px, -.2, safe)*(1. - smoothstep(-px, 0., safe)); if (safe < 0.) { c = vec3(1., .95, .66); a = .3 + .1*s; }
  c = mix(c, vec3(1., .98, .84), rim); a = max(a, rim*.9);
#else
  // The star is torn apart: its wind rushes outward in curls and thins out behind.
  float k = 1. - pow(1. - min(1., s*1.5), 2.4), bend = turn + 1.1*l/uR, front = uR*k - .34 + .24*abs(sin(bend*3. + uN)) + .14*abs(sin(bend*5.5 + uN*2.)), e = front - l; if (e < 0. || l > uR*1.08) discard;
  float curl = smoothstep(.2, .8, .5 + .5*sin(bend*9. + uN + 2.*sin(l*2.))), body = 1. - smoothstep(.15, mix(.5, 1.7, curl), e), core = exp(-l*l*2.5)*(1. - smoothstep(0., .45, s));
  float lip = 1. - smoothstep(.06, .24, e); c = mix(vec3(.45, .86, .78), vec3(.97, 1., .9), max(lip, core)); c = mix(c, vec3(1., .9, .55), .6*curl*(1. - lip)*(1. - core)); a = max(body*mix(.7, .95, lip), core);
#endif
  gl_FragColor = vec4(pow(c, vec3(2.2)), a*uShow);
  #include <colorspace_fragment>
}`;
const PLANE = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
/** One piece of turf. way: how it tips. late: how long after the others it leaps. */
interface Sod { x: number; z: number; turn: number; tips: number; size: number; late: number }
interface Coming { kind: Sign; mark: Mark; ground: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>; age: number; lands: number; off: number; sods: Sod[]; /** Whether it was taken back before it came. */ gone?: boolean }
/** How long each kind is still there after it has hit, and how long its ground takes to fade. */
const STAYS: Readonly<Record<Sign, number>> = { breath: 0.5, star: 0.1, shade: 0.12, turf: 0.9, storm: 0.4, splat: 0.01 };
const LEAPS = 0.5, /** How long a star can be seen falling, from how high, and how far beside its place it sets off. */ FALLS = 0.62, FROM = 13, ASIDE = 5.5, PIECES = 9, LEAVES = 300, BITS = 420;
const TAU = Math.PI * 2, chance = (n: number) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5; return s - Math.floor(s); };
const kindOf = (s: Sod) => Math.floor(chance(s.turn * 3) * SODS);
const STORM = [0xe7a13d, 0xf2c55c, 0xc96f35, 0x9cc24a, 0xf6dfa0].map(c => new THREE.Color(c));
/** The leaves that a star carries along, made of its light. */
const LIGHT = [0xd9fff0, 0xffeeb0, 0x9fe8d2, 0xffffff].map(c => new THREE.Color(c));
/** Which way the camera looks, as in forest.ts. */
const FACING = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(50), THREE.MathUtils.degToRad(42)), new THREE.Vector3(), new THREE.Vector3(0, 1, 0)));

export class PandaSigns {
  readonly group = new THREE.Group();
  readonly all = new Map<number, Coming>();
  private readonly turf = Array.from({ length: SODS }, (_, n) => new Batch(join(sod(n))));
  private readonly orbs = new Orbs(); private readonly bits = new THREE.InstancedMesh(leafShape(), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), BITS);
  /** Pieces of ground that leap by themselves, and stars that have burst. */
  private readonly loose: (Sod & { age: number })[] = []; private readonly burst: { x: number; z: number; age: number }[] = [];
  private readonly leaves = new THREE.InstancedMesh(leafShape(), new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), LEAVES);
  private readonly one = new THREE.Object3D(); private next = -1; private pulled = 0; private blows = 0;

  constructor() {
    STORM.length && this.leaves.setColorAt(0, STORM[0]!); for (let i = 0; i < LEAVES; i++) this.leaves.setColorAt(i, STORM[i % STORM.length]!);
    for (let i = 0; i < BITS; i++) this.bits.setColorAt(i, LIGHT[i % LIGHT.length]!);
    for (const mesh of [this.leaves, this.bits]) { mesh.count = 0; mesh.frustumCulled = false; }
    this.group.add(this.leaves, this.bits, this.orbs.group, ...this.turf.map(b => b.group));
  }

  add(id: number, mark: Mark, lands: number, look: string) {
    const kind: Sign = isSign(look) ? look : 'shade', radius = mark.shape === 'lane' ? mark.long : mark.radius, hole = mark.shape === 'ring' && kind !== 'storm' ? mark.safe?.[0]?.radius ?? 0 : 0;
    const calm = [0, 1, 2].map(i => { const s = kind === 'storm' && mark.shape === 'ring' ? mark.safe?.[i] : undefined; return new THREE.Vector3(s ? s.x - mark.x : 0, s ? s.z - mark.z : 0, s?.radius ?? 0); });
    const paint = new THREE.ShaderMaterial({
      transparent: true, ...ON_GROUND, defines: { KIND: KINDS.indexOf(kind) }, fragmentShader: FRAGMENT,
      vertexShader: 'varying vec2 vP; void main() { vP = position.xz*vec2(length(modelMatrix[0].xyz), length(modelMatrix[2].xyz)); gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
      uniforms: { uShare: { value: 0 }, uShow: { value: 0 }, uAge: { value: 0 }, uOut: { value: -1 }, uR: { value: radius }, uArc: { value: mark.shape === 'wedge' ? mark.arc : 0 }, uHole: { value: hole }, uN: { value: Math.abs(id) * 1.7 % 37 }, uCalm: { value: calm } },
    });
    const ground = new THREE.Mesh(PLANE, paint); ground.renderOrder = kind === 'storm' ? -5 : -4; ground.frustumCulled = false; ground.scale.set(radius, 1, radius); ground.position.set(mark.x, 0.045, mark.z); if ('way' in mark) ground.rotation.y = mark.way;
    const sods: Sod[] = [];
    if (kind === 'turf') {
      // In rings from the inside out, each piece a little off its place, so that they fill it without rows.
      const from = hole ? hole + 0.6 : 0.55, rows = Math.max(1, Math.round((radius - 0.6 - from) / 1.5));
      for (let r = 0; r <= rows; r++) { const far = mix(from, radius - 0.6, r / rows), many = Math.max(1, Math.round(far * TAU / 1.9)); for (let i = 0; i < many; i++) { const k = id * 7 + r * 131 + i, a = (i + (r % 2) / 2 + 0.7 * (chance(k) - 0.5)) / many * TAU, d = Math.min(radius - 0.6, Math.max(from, far + 0.9 * (chance(k + 5) - 0.5))); sods.push({ x: mark.x + Math.sin(a) * d, z: mark.z + Math.cos(a) * d, turn: chance(k + 1) * TAU, tips: (chance(k + 2) - 0.5) * 1.7, size: 0.5 + 0.75 * chance(k + 3) ** 1.4, late: (d - from) * 0.018 + 0.03 * chance(k + 4) }); } }
    }
    this.group.add(ground); this.all.set(id, { kind, mark, ground, age: 0, lands, off: -1, sods });
  }
  /** A star bursts: its wind over the ground, and leaves of light that fly off. */
  splat(x: number, z: number, radius: number) {
    const was = [...this.all.values()].find(c => c.kind === 'star' && Math.hypot(c.mark.x - x, c.mark.z - z) < 0.3); if (was && was.off < 0) was.off = 0;
    this.burst.push({ x, z, age: 0 }); this.add(--this.next, { shape: 'spot', x, z, radius }, 0.5, 'splat');
  }
  /** One piece of ground leaps without having trembled before. */
  heave(x: number, z: number, size = 1, late = 0) { if (this.loose.length < 60) this.loose.push({ x, z, turn: Math.random() * TAU, tips: (Math.random() - 0.5) * 1.8, size, late, age: 0 }); }
  off(ids: readonly number[]) { for (const id of ids) { const c = this.all.get(id); if (c && c.off < 0) { c.off = 0; c.sods = []; c.gone = true; } } }
  clear() { for (const id of [...this.all.keys()]) this.drop(id); this.loose.length = this.burst.length = 0; this.leaves.count = this.bits.count = 0; this.orbs.tidy(); for (const b of this.turf) b.place([]); }
  private drop(id: number) { const c = this.all.get(id)!; this.group.remove(c.ground); c.ground.material.dispose(); this.all.delete(id); }
  /** Where it breathes in from now, for the leaves and the air that go along. */
  get breath() { for (const c of this.all.values()) if (c.kind === 'breath' && c.off < 0 && c.mark.shape === 'wedge') return { way: c.mark.way, arc: c.mark.arc, far: c.mark.radius, age: c.age, share: Math.min(1, c.age / c.lands) }; return null; }

  frame(seconds: number, land: ForestView | null, calm: boolean) {
    const sods = this.turf.map(() => [] as THREE.Matrix4[]), { one, bits } = this, now = performance.now(); let many = 0;
    /** One leaf of light. */
    const bit = (x: number, y: number, z: number, t: number, size: number) => { if (many >= BITS) return; one.position.set(x, y, z); one.rotation.set(t * 1.3, t, t * 0.9); one.scale.setScalar(size); one.updateMatrix(); bits.setMatrixAt(many++, one.matrix); };
    const put = (x: number, y: number, z: number, tip: number, turn: number, lean: number, size: number, squash = 1) => { one.position.set(x, y + aboveYou(x, z), z); one.rotation.set(tip, turn, lean, 'YXZ'); one.scale.set(size * (2 - squash), size * squash, size * (2 - squash)); one.updateMatrix(); return one.matrix.clone(); };
    /** up: how far it is through its leap, in seconds. */
    const leaps = (s: Sod, t: number) => { if (t > LEAPS + 0.35) return; const k = clamp(t / LEAPS), high = Math.sin(Math.PI * k ** 0.8), sinks = smooth(clamp((t - LEAPS) / 0.35)); sods[kindOf(s)]!.push(put(s.x, 0.1 + 1.7 * (0.5 + 0.7 * chance(s.turn)) * high - 0.6 * sinks, s.z, s.tips * high, s.turn + s.tips * k, s.tips * 0.6 * high, s.size * (1 - 0.4 * sinks))); };
    let storm: Coming | null = null, breath: Coming | null = null;
    for (const [id, c] of this.all) {
      c.age += seconds; if (c.off >= 0) c.off += seconds; else if (c.age >= c.lands) c.off = 0;
      if (c.off > STAYS[c.kind]) { this.drop(id); continue; }
      const share = clamp(c.age / c.lands), left = c.lands - c.age, u = c.ground.material.uniforms, { x, z } = c.mark;
      u.uShare!.value = share; u.uAge!.value = c.age; u.uShow!.value = c.kind === 'splat' ? 1 - smooth(clamp((share - 0.35) / 0.65)) : clamp(c.age / 0.12) * (c.off < 0 ? 1 : 1 - clamp(c.off / Math.min(0.45, STAYS[c.kind])));
      if (c.kind === 'splat') c.ground.scale.setScalar(u.uR!.value * (0.55 + 0.45 * smooth(clamp(c.age / 0.09))));
      if (c.kind === 'breath') { if (c.off < 0) breath = c; else if (!c.gone) { u.uOut!.value = c.off; c.ground.position.y = 0.045 + 0.5 * clamp(c.off * 8); } }
      if (c.kind === 'storm') storm = c;
      if (c.kind === 'star' && left < FALLS && c.off < 0) {
        // It comes down on a slant out of the sky, always from the same side, so that one glance at it says where it goes. Leaves of light spiral along behind it.
        const q = clamp(left / FALLS), floor = aboveYou(x, z), from = { x: ASIDE * 0.67, y: FROM, z: -ASIDE * 0.74 }, l = Math.hypot(from.x, from.y, from.z), on = Math.min(1, (1 - q) * 6);
        this.orbs.show('wind', { x: x + from.x * q, y: floor + 0.55 + from.y * q, z: z + from.z * q }, { x: -from.x / l, y: -from.y / l, z: -from.z / l }, 0.62 * mix(0.6, 1, 1 - q), now, FACING, { tail: on, solid: on, light: 1.6 });
        for (let k = 0; k < 9; k++) { const b = q + 0.02 + k * 0.032, a = now / 70 + k * 1.1 + id, out = 0.35 + k * 0.05; if (b < 1) bit(x + from.x * b + Math.sin(a) * out, floor + 0.55 + from.y * b, z + from.z * b + Math.cos(a) * out, a, 0.62 * on * (1 - k / 11)); }
      }
      // The ground itself shows that they come loose. Just before they leap they lift out of it a little, trembling.
      for (const s of c.sods) if (c.off < 0 || c.off < s.late) { if (left > 0.3) continue; const on = smooth(clamp(1 - left / 0.3)), shakes = calm ? 0 : on * 0.06; sods[kindOf(s)]!.push(put(s.x, -0.25 + 0.33 * on + shakes * Math.abs(Math.sin(c.age * 21 + s.turn * 9)), s.z, s.tips * 0.2 * on + shakes * Math.sin(c.age * 27 + s.turn * 5), s.turn, s.tips * 0.1 * on, s.size * mix(0.7, 1, on))); } else leaps(s, c.off - s.late);
    }
    for (let i = this.loose.length - 1; i >= 0; i--) { const s = this.loose[i]!; if ((s.age += seconds) > LEAPS + 0.35 + s.late) this.loose.splice(i, 1); else if (s.age > s.late) leaps(s, s.age - s.late); }
    for (let i = this.burst.length - 1; i >= 0; i--) {
      const b = this.burst[i]!, t = b.age += seconds; if (t > 0.8) { this.burst.splice(i, 1); continue; }
      // They are flung out, turn with the wind, and go out while they still float.
      for (let k = 0; k < PIECES; k++) { const own = chance(b.x * 3 + k), far = 0.3 + (1.9 + 1.3 * chance(b.z * 5 + k)) * (1 - (1 - t / 0.8) ** 2.2), a = (k + 0.6 * own) / PIECES * TAU + t * 1.6; bit(b.x + Math.sin(a) * far, aboveYou(b.x, b.z) + 0.3 + (0.9 + 1.5 * own) * Math.sin(Math.PI * Math.min(1, t / 0.7) * 0.7), b.z + Math.cos(a) * far, t * 9 + k, 0.75 * (1 - smooth(clamp((t - 0.35) / 0.45)))); }
    }
    bits.count = many; bits.instanceMatrix.needsUpdate = true; this.orbs.tidy();
    this.turf.forEach((b, i) => b.place(sods[i]!));
    this.pulls(seconds, land, breath); this.whirls(seconds, storm, calm);
  }
  /** The grass leans towards its mouth, in just the place that it will blow over. */
  private pulls(seconds: number, land: ForestView | null, c: Coming | null) {
    if (!c || !land || c.mark.shape !== 'wedge' || (this.pulled += seconds) < 0.07) return;
    this.pulled = 0; const { x, z, way, arc, radius } = c.mark, power = mix(2.4, 5.5, clamp(c.age / c.lands)), sin = Math.sin(way), cos = Math.cos(way), least = Math.cos(arc);
    land.gust(x, z, radius, (dx, dz, away) => { if (away < 1.5 || (dx * sin + dz * cos) / away < least) return null; const k = -power * (0.75 + 0.25 * Math.sin(away * 1.6 + c.age * 14)) / away; return [dx * k, dz * k]; });
  }
  /** Leaves race around it, low at first, and part around each place where it stays calm. */
  private whirls(seconds: number, c: Coming | null, calm: boolean) {
    const mesh = this.leaves; if (!c || c.mark.shape !== 'ring') { mesh.count = 0; return; }
    const { x, z, radius, safe = [] } = c.mark, share = clamp(c.age / c.lands), hit = c.off < 0 ? 0 : 1, many = Math.round(LEAVES * (hit || mix(0.35, 0.85, smooth(share)))), { one } = this;
    this.blows += seconds * (calm ? 0.4 : 1) * (hit ? 3.4 : mix(0.8, 1.7, share));
    for (let i = 0; i < many; i++) {
      const own = chance(i), far = 2.4 + (radius - 3) * Math.sqrt(chance(i + 400)), a = own * TAU - this.blows * 7.5 / (far + 4) * (0.8 + 0.4 * chance(i + 90)); let px = x + Math.sin(a) * far, pz = z + Math.cos(a) * far;
      for (const s of safe) { const d = Math.hypot(px - s.x, pz - s.z), edge = s.radius + 0.25 + 0.5 * own; if (d < edge) { const k = edge / Math.max(0.01, d); px = s.x + (px - s.x) * k; pz = s.z + (pz - s.z) * k; } }
      const t = this.blows * (2 + 2 * own) + own * 9, size = (0.62 + 0.5 * chance(i + 7)) * clamp(c.age * 3) * (hit ? 1 - clamp(c.off / STAYS.storm) ** 2 : 1);
      one.position.set(px, aboveYou(px, pz) + 0.25 + (hit ? 1.5 : mix(0.35, 0.9, share)) * (0.5 + 0.5 * Math.sin(t)), pz); one.rotation.set(t * 1.3, a + Math.PI / 2, t * 0.9); one.scale.setScalar(size); one.updateMatrix(); mesh.setMatrixAt(i, one.matrix);
    }
    mesh.count = many; mesh.instanceMatrix.needsUpdate = true;
  }
}
