// What an element makes of a slash that leaves the blade and flies on (the right click of the Silver Sword, `Flight` in view/wind/wind.ts), and what that leaves on its way.
// Fire is the slash itself, out of the same living fire as on the blade (one-flame.ts). Only its front flies. Each spot that the front passed goes on burning there for a moment and rises, as behind a swing (blaze.ts). Both have the same grain, long streaks along the slash, so that it reads as one cut. So nothing in it is a picture that is moved along. It throws sparks and drips flames. The others are drawn over its air with the drawing that their swings have (TRAIL in edge.ts).
import * as THREE from 'three';
import { clamp, mix, smooth } from '../../rules/numbers';
import { tuned } from '../tune';
import type { FlameBox } from '../view/flame-box';
import { fades, fewer, share } from '../others';
import { aboveYou } from '../view/mountain/ground';
import type { FlyingRow } from '../view/wind/wind';
import type { Element } from './look';
import type { OneFlame } from './one-flame';
import { UNDER } from './one-flame';

export const FLOWN = tuned('moonsliver', 'The element on the slash that flies', { wake: 120, sparks: 0.5, drips: 1, burns: 700, stays: 2600, others: 1, across: 0, inner: 0 }, {
  wake: ['How long the air burns behind the slash, ms', 30, 400], sparks: ['How many sparks fly off', 0, 3], drips: ['How much it leaves on its way', 0, 3], burns: ['How long most flames burn on the ground, ms', 100, 2000], stays: ['How long a few of them burn, ms', 300, 5000], others: ['How strong the other elements are on it', 0, 1.5],
  across: ['Grain of the fire: 0 along the slash, 1 across it', 0, 1], inner: ['Brightest: 0 at the front, 1 on the inside', 0, 1],
});
/** Every so many tiles of its way a spark flies off its fire, and every so many flames on the ground one burns on for longer. */
const SPARKS = 0.17, STAYS = 4;
/** Every so many tiles of its way something comes off it. */
const EACH: Record<Element, number> = { fire: 0.22, lightning: 0.85, frost: 0.6, wind: 0.5, shadow: 0.45, radiance: 0.5, life: 0.45 };

const AIR: { readonly [E in Element]?: number } = { lightning: 0.45, life: 0.5, wind: 0.7, radiance: 0.8 };

const ROWS = 160, ACROSS = 4, AHEAD = 0.22;
/** vAt: tiles along the slash, tiles from its front edge backward, and how broad its body is there. */
export const FLYING_VERTEX = /* glsl */`${UNDER} in vec3 aWay; out vec3 vAt; void main() { vAt = aWay; vec4 v = viewMatrix*vec4(position, 1.); gl_Position = projectionMatrix*v; vUnder = under(position.y, 0.); }`;
/** The grain of its fire, the same in the front and in the air behind it, so that both are one piece. Long streaks lie along the slash, as they do behind a swing, and it gets darker from the front toward the inside. s: tiles along it. d: tiles behind the front. w: where that is on its way. inside: from 0 at the front to 1 where it ends. */
const GRAIN = /* glsl */`float grained(float h, float s, float d, float w, float inside) {
  if (h <= 0.) return h; float T = uTime;
  float along = ns(vec2(s*.8 + T*1.4, d*4.6 - T*5.))*.7 + ns(vec2(s*2. - T*2., d*9. - T*8. + 40.))*.3, across = ns(vec2(s*8.5 + 4., w*1.5 - T*3.));
  float n = (mix(along, across, uAcross) - .5)*1.5, light = .06 - .5*mix(inside, 1. - inside, uInner) + .55*uInner*inside;
  return max(min(h, .07), h + (n + light)*smoothstep(.05, .45, h));
}`;
/** The front. What tears it lies still in the world, and the front runs through it: uCame is how far it has come. So its flames are others in every moment. */
export const FLYING_FIRE = /* glsl */`in vec3 vAt; in float vUnder; uniform float uFrom, uTo, uCame, uAcross, uInner;
${GRAIN}
void main() {
  float s = vAt.x, y = vAt.y, B = vAt.z, T = uTime, gone = 1. - uLeft, ends = clamp(min(s - uFrom, uTo - s)/1.5, 0., 1.), full = ends*(2. - ends);
  float far = B*(.1 + full*(.75 + .4*ns(vec2(s*1.1 + T*1.2, 4.)))), front = y + .07*ns(vec2(s*1.6 - T*2., T*1.5))*full;
  float h = min(min(front/.13, (far - y)/(.2 + .4*B)), 1.) - .1 - (1. - full)*.5 - gone*(.5 + .7*ns(vec2(s*1.3, 30.)));
  h = grained(h, s, y, uCame - y, clamp(y/max(.1, B)*.5, 0., 1.));
  // It ends by itself before the shape that it is drawn on does.
  h = min(h, min(min(y + ${AHEAD.toFixed(2)}, B*1.2 - y), min(s - uFrom, uTo - s) + .02)/.08 - .1);
  heat(h, uSolid, vUnder);
}`;
/** aWay: tiles along the slash, how far the front had come when it was here, and how much of its time is over since then. */
export const WAKE_VERTEX = /* glsl */`${UNDER} in vec3 aWay; out vec3 vAt; void main() { vAt = aWay; gl_Position = projectionMatrix*viewMatrix*vec4(position, 1.); vUnder = under(position.y, 0.); }`;
export const WAKE_FIRE = /* glsl */`in vec3 vAt; in float vUnder; uniform float uFrom, uTo, uCame, uAcross, uInner;
${GRAIN}
void main() {
  float s = vAt.x, w = vAt.y, old = vAt.z, T = uTime; if (old >= 1. || w < 0.) discard;
  // It goes out from the back, a little sooner in some places than in others, so its inner side ends in a few broad tongues. It never opens a gap.
  float ends = pow(sin(3.1416*clamp((s - uFrom)/max(.01, uTo - uFrom), 0., 1.)), .9), lasts = (.2 + .24*smoothstep(.15, .85, ns(vec2(s*1.05 + 5., w*.12 + T*.8))))*ends;
  float h = min(.75, (lasts - old)*4.);
  h = grained(h, s, uCame - w, w, clamp(old/max(.05, lasts), 0., 1.));
  h = min(h, min(min(s - uFrom, uTo - s), min(w, (1. - old)*1.5))/.12 - .1);
  heat(h, uSolid, vUnder);
}`;
/** A drop of fire: aCard is a place on its card, aHow how much it is drawn out, how much of its time is over, and a number of its own. */
export const DROP_VERTEX = /* glsl */`${UNDER} in vec2 aCard; in vec3 aHow; out vec2 vCard; flat out vec3 vHow; void main() { vCard = aCard; vHow = aHow; gl_Position = projectionMatrix*viewMatrix*vec4(position, 1.); vUnder = under(position.y, 0.); }`;
export const DROP_FIRE = /* glsl */`in vec2 vCard; in float vUnder; flat in vec3 vHow;
void main() {
  // Round below, with one tongue above that wavers and gets shorter as it burns out.
  vec2 p = vCard; float T = uTime, old = vHow.y, up = clamp(p.y/1.7, 0., 1.); p.x += (ns(vec2(p.y*1.5 - T*5., vHow.z)) - .5)*1.1*up;
  float lies = 1. - vHow.x, tall = mix(.55, 1.75, ns(vec2(T*3.5, vHow.z + 7.)))*(1. - .5*old*lies), r = .55*(1. - old*old)*(1. + .35*lies), wide = r*(1. - pow(clamp(p.y/tall, 0., 1.), mix(1.2, .75, lies))), low = mix(1., 2.4, lies), h = (wide - abs(p.x))/.5; if (p.y < 0.) h = (r - length(vec2(p.x, p.y*low)))/.5;
  // A lower tongue beside the first, on the ground.
  float beside = (fract(vHow.z*3.7) < .5 ? -1. : 1.)*r*.75, half1 = r*.6*(1. - clamp(p.y/(tall*.55), 0., 1.)); if (p.y > 0. && lies > .5) h = max(h, (half1 - abs(p.x - beside*(1. - .3*up)))/.5);
  h = min(h - .3*up - .25*old, min(1. - abs(vCard.x), min(vCard.y + .8, 2.1 - vCard.y))/.15 - .1); heat(h, uSolid, vUnder);
}`;

/** Two young leaves with a bud of light, which shoot up where the slash was and fold again. They have room on their card for when they shoot up too far. */
export const SPROUT = /* glsl */`in vec2 vCard; in float vUnder; flat in vec3 vHow;
void main() {
  float old = vHow.y, g = min(1., old/.16)*(1. + .25*exp(-pow((old - .2)/.05, 2.)))*(1. - smoothstep(.72, 1., old)); if (g < .05) discard; vec2 p = (vCard + vec2(0., .62))*1.35/g, r = vec2(-1., 0.);
  for (int k = 0; k < 2; k++) { float side = k == 0 ? -1. : 1.; vec2 q = rot(side*(.62 + .2*fract(vHow.z*(2.3 + float(k)))))*p; float t = q.y/1.35; if (t > 0. && t < 1.) { float d = .36*sin(3.1416*pow(t, .8)) - abs(q.x); r = over(r, vec2(d, d < .09 ? .1 : abs(q.x) < .05 ? .3 : q.x*side > 0. ? .62 : .45)); } }
  float bud = .2 - length(p - vec2(0., 1.25)); r = over(r, vec2(bud, bud < .05 ? .5 : 1.)); float stem = min(.06 - abs(p.x), min(p.y, 1.15 - p.y)); if (r.x <= 0.) r = vec2(stem, .15);
  if (r.x <= 0.) discard; paint(r.y);
}`;

interface Drop { e: Element; x: number; y: number; z: number; vx: number; vy: number; vz: number; size: number; seed: number; /** How long it has burned on the ground, in seconds, or -1 while it falls. */ lies: number; lasts: number; /** It goes out in the air. */ spark?: boolean }
interface Slash { e: Element; mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; shown: boolean; came: number; sparked: number }
/** Where the front of a slash was at one moment: from and to along it, and COLS places evenly between them. */
interface Moment { ms: number; came: number; from: number; to: number; at: Float32Array }
/** What burns behind a slash. It goes on when the slash is gone. */
interface Wake { mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; moments: Moment[] }
/** What comes off the slash somewhere: at is the place, from which it falls or stays. */
export type Leaves = (e: Element, at: THREE.Vector3, dir: number) => void;
/** A ring of an element that runs out over the ground from someone's feet, once. It is the same slash, bent all the way around, so it has the same fire, bolts and leaves. */
interface Ring { es: readonly Element[]; x: number; z: number; far: number; at: number; turn: number; grown: number }
export const RINGS = tuned('leather_boots', 'The ring where a dash ends', { runs: 300, goes: 240, wide: 0.62, loses: 2 }, {
  runs: ['How long the ring is on its way, ms', 100, 900], goes: ['How long it takes to go out, ms', 50, 900], wide: ['How wide it is, in tiles', 0.2, 1.5], loses: ['How much it leaves on its way', 0, 6],
});
/** Leaves are thin and green on green, so theirs is broader. */
const SPROUTS = 7; // for each tile that it reaches
const BROADER: { readonly [E in Element]?: number } = { life: 1.6 };
/** How large it is at first, how high its front runs, how far its two ends lie over each other, so that nobody sees where it begins, all in tiles, and how many parts it has. */
const ROUND = { from: 0.35, high: 0.3, lap: 1.5, parts: 132 };

const COLS = 48, STEPS = 18, DROPS = 110, back = new THREE.Vector3(), way = new THREE.Vector3(), side = new THREE.Vector3(), at = new THREE.Vector3(), GRAVITY = 15;
const list = (size: number, points: number) => new THREE.BufferAttribute(new Float32Array(points * size), size).setUsage(THREE.DynamicDrawUsage);
function strip() {
  const shape = new THREE.BufferGeometry(), index: number[] = []; for (let i = 0; i < ROWS - 1; i++) for (let k = 0; k < ACROSS - 1; k++) { const a = i * ACROSS + k, b = a + ACROSS; index.push(a, a + 1, b + 1, a, b + 1, b); }
  shape.setAttribute('position', list(3, ROWS * ACROSS)); shape.setAttribute('aWay', list(3, ROWS * ACROSS)); shape.setIndex(index); return shape;
}
function sheet() {
  const shape = new THREE.BufferGeometry(), index: number[] = []; for (let i = 0; i < STEPS - 1; i++) for (let k = 0; k < COLS - 1; k++) { const a = i * COLS + k, b = a + COLS; index.push(a, a + 1, b + 1, a, b + 1, b); }
  shape.setAttribute('position', list(3, STEPS * COLS)); shape.setAttribute('aWay', list(3, STEPS * COLS)); shape.setIndex(index); return shape;
}
function cards() {
  const shape = new THREE.BufferGeometry(), index: number[] = []; for (let i = 0; i < DROPS; i++) index.push(i * 4, i * 4 + 1, i * 4 + 3, i * 4, i * 4 + 3, i * 4 + 2);
  for (const [name, size] of [['position', 3], ['aCard', 2], ['aHow', 3]] as const) shape.setAttribute(name, list(size, DROPS * 4)); shape.setIndex(index); return shape;
}

export class FlyingSlashes {
  readonly group = new THREE.Group();
  leaves: Leaves | null = null;
  /** Lets these elements go through the plants around a place, once there is land. */
  kindles: ((es: readonly Element[], x: number, z: number, reach: number) => void) | null = null;
  private rings: Ring[] = []; private readonly keys = new WeakMap<Ring, object[]>();
  private readonly all = new Map<object, Slash>(); private readonly wakes = new Map<object, Wake>(); private readonly drops: Drop[] = []; private left = 0; private readonly rains: readonly (readonly [Element, THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>])[];
  private readonly bound = (box: FlameBox) => {
    for (const { e, mesh } of this.all.values()) if (e === 'fire') { const p = mesh.geometry.getAttribute('position'), n = mesh.geometry.drawRange.count / 6 / (ACROSS - 1) + 1; for (let i = 0; i < n * ACROSS; i++) box.add(p.getX(i), p.getY(i), p.getZ(i), 0.1); }
    for (const { mesh } of this.wakes.values()) { const p = mesh.geometry.getAttribute('position'); for (let i = 0; i < p.count; i += 5) box.add(p.getX(i), p.getY(i), p.getZ(i), 0.3); }
    for (const d of this.drops) if (d.e === 'fire') box.add(d.x, d.y, d.z, d.size * 3);
  };
  /** paint: the material of an element, a new one each time. */
  constructor(private readonly fire: OneFlame, private readonly paint: (e: Element) => THREE.ShaderMaterial, private readonly burnt: THREE.ShaderMaterial, drops: Record<'fire' | 'life', THREE.ShaderMaterial>, private readonly tune: (m: THREE.ShaderMaterial, e: Element, now: number, left: number) => void) {
    this.rains = (['fire', 'life'] as const).map(e => { const mesh = new THREE.Mesh(cards(), drops[e]); mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 8; (e === 'fire' ? fire.scene : this.group).add(mesh); return [e, mesh] as const; });
  }
  /** How much of its air is seen under an element, which draws the rest. */
  airOf(e: Element) { return AIR[e] ?? 1; }
  /** One of each, to be made ready before the first one flies. */
  ready(): THREE.Object3D[] { return [...(['fire', 'lightning', 'life', 'wind', 'shadow', 'radiance'] as const).map(e => new THREE.Mesh(strip(), this.paint(e))), new THREE.Mesh(sheet(), this.burnt), ...this.rains.map(([, mesh]) => new THREE.Mesh(mesh.geometry, mesh.material))]; }
  clear() { this.rings = []; for (const key of [...this.all.keys()]) this.drop(key); for (const { mesh } of this.wakes.values()) { mesh.removeFromParent(); mesh.geometry.dispose(); } this.wakes.clear(); this.drops.length = 0; }
  private drop(key: object) { const s = this.all.get(key)!; s.mesh.removeFromParent(); s.mesh.geometry.dispose(); s.mesh.material.dispose(); this.all.delete(key); }

  /** Sends out a ring that ends `far` tiles from here. Of several elements each has a ring of its own, one right behind the other. */
  ring(es: readonly Element[], x: number, z: number, far: number, at: number) { this.rings.push({ es, x, z, far, at, turn: Math.random() * 6.283, grown: 0 }); }
  private round(r: Ring, now: number): boolean {
    let goes = false;
    r.es.forEach((e, nth) => {
      const t = now - r.at - nth * 70, over = clamp((t - RINGS.runs * 0.8) / RINGS.goes); if (over >= 1) return; goes = true; if (t < 0) return;
      const all = 6.283 + ROUND.lap / r.far, radius = mix(ROUND.from, r.far, 1 - (1 - clamp(t / RINGS.runs)) ** 2.2), broad = Math.min(RINGS.wide * (BROADER[e] ?? 1), radius * 0.8), rows: FlyingRow[] = [];
      for (let i = 0; i < ROUND.parts; i++) {
        const s = i / (ROUND.parts - 1) * all, a = r.turn + s, out = radius * (1 + 0.03 * Math.sin(3 * a + r.at) + 0.02 * Math.sin(5 * a)), sin = Math.sin(a), cos = Math.cos(a), x = r.x + sin * out, z = r.z + cos * out, x2 = x - sin * broad, z2 = z - cos * broad;
        rows.push({ edge: new THREE.Vector3(x, aboveYou(x, z) + ROUND.high, z), inner: new THREE.Vector3(x2, aboveYou(x2, z2) + ROUND.high, z2), gone: s * r.far });
      }
      // Leaves would hardly show as a thin line on grass. So sprouts come up all around, just behind the front.
      if (e === 'life') for (const many = Math.round(r.far * SPROUTS); r.grown < many && t > RINGS.runs * (0.45 + 0.5 * r.grown / many); r.grown++) {
        const a = r.turn + r.grown * 2.4, out = r.far * (0.8 + 0.12 * Math.sin(r.grown * 5)); this.grows(new THREE.Vector3(r.x + Math.sin(a) * out, 0, r.z + Math.cos(a) * out));
      }
      let key = this.keys.get(r); if (!key) this.keys.set(r, key = r.es.map(() => ({}))); this.show(key[nth]!, e, rows, radius - ROUND.from, over, null, now);
    });
    return goes;
  }

<<<<<<< HEAD
  /** Shows the slash in this picture. dir: which way it flies, or null for a ring, which goes out to all sides. rows: from its first end to its last. came: how far it has flown, in tiles. over: from 0 to 1 as it goes. also: other elements that it carries, which only leave their own things behind. loses: how much it leaves on its way. Returns whether it is all there is to see of it, without any air. */
  show(key: object, e: Element, rows: readonly FlyingRow[], came: number, over: number, dir: number | null, now: number, also: readonly Element[] = [], loses = dir === null ? RINGS.loses : FLOWN.drips): boolean {
=======
  /** Shows the slash in this picture. dir: which way it flies, or null for a ring, which goes out to all sides. rows: from its first end to its last. came: how far it has flown, in tiles. over: from 0 to 1 as it goes. also: other elements that it carries, which only leave their own things behind. loses: how much it leaves, 1 for as much as usual. Returns whether it is all there is to see of it, without any air. */
  show(key: object, e: Element, rows: readonly FlyingRow[], came: number, over: number, dir: number | null, now: number, also: readonly Element[] = [], loses = 1): boolean {
    loses *= share();
>>>>>>> c6f9e9421
    if (rows.length < 2) return e === 'fire';
    let s = this.all.get(key);
    if (!s) { const mesh = new THREE.Mesh(strip(), this.paint(e)); mesh.frustumCulled = false; mesh.renderOrder = 8; this.all.set(key, s = { e, mesh, shown: true, came: 0, sparked: 0 }); (e === 'fire' ? this.fire.scene : this.group).add(mesh); }
    const { mesh } = s, place = mesh.geometry.getAttribute('position') as THREE.BufferAttribute, to = mesh.geometry.getAttribute('aWay') as THREE.BufferAttribute, n = Math.min(ROWS, rows.length), burns = e === 'fire', u = mesh.material.uniforms;
    if (dir !== null) back.set(-Math.sin(dir), 0.22, -Math.cos(dir)); let broadest = 0;
    for (let i = 0; i < n; i++) {
      const { edge, inner, gone } = rows[Math.round(i * (rows.length - 1) / (n - 1))]!, broad = edge.distanceTo(inner); side.subVectors(inner, edge); if (broad > 1e-4) side.divideScalar(broad); broadest = Math.max(broadest, broad);
      // Once it flies, fire goes back along its way, and no longer toward the hand.
      if (burns && dir !== null) side.lerp(back, 0.85 * smooth(clamp(came / 0.9))).normalize();
      for (let k = 0; k < ACROSS; k++) {
        const y = burns ? [-AHEAD, 0, broad * 0.6, broad * 1.2][k]! : mix(-0.75, 1.02, k / (ACROSS - 1));
        at.copy(edge).addScaledVector(side, y);
        place.setXYZ(i * ACROSS + k, at.x, Math.max(aboveYou(at.x, at.z) + 0.03, at.y), at.z); to.setXYZ(i * ACROSS + k, gone, y, broad);
      }
    }
    place.needsUpdate = to.needsUpdate = true; mesh.geometry.setDrawRange(0, (n - 1) * (ACROSS - 1) * 6); mesh.visible = s.shown = true;
    this.tune(mesh.material, e, now, 1 - over); u.uFrom!.value = rows[0]!.gone; u.uTo!.value = rows.at(-1)!.gone;
    if (burns) { u.uCame!.value = came; u.uSolid!.value = 1; u.uAcross!.value = FLOWN.across; u.uInner!.value = FLOWN.inner; this.passes(key, rows, came, now); } else { u.uCame!.value = came; u.uWide!.value = broadest; u.uSolid!.value = Math.min(1, u.uSolid!.value * FLOWN.others * Math.min(1, 2 * (1 - over))); }
    if (this.kindles && over < 0.8) for (let i = 0; i < n; i += 3) { const { edge } = rows[Math.round(i * (rows.length - 1) / (n - 1))]!; this.kindles([e, ...also], edge.x, edge.z, 0.75); }
    // What it loses comes from anywhere along it but its very ends.
<<<<<<< HEAD
    const each = EACH[e] / Math.max(0.01, loses);
=======
    const each = EACH[e] / Math.max(0.01, (dir === null ? RINGS.loses : FLOWN.drips) * loses);
>>>>>>> c6f9e9421
    for (; s.came + each < came; s.came += each) {
      const { edge, inner } = rows[Math.floor((0.1 + 0.8 * Math.random()) * (rows.length - 1))]!; at.lerpVectors(edge, inner, Math.random()); const out = dir ?? Math.atan2(edge.x - inner.x, edge.z - inner.z); if (dir !== null) at.addScaledVector(back, came - s.came - each);
      this.loses(e, at, out); for (const other of also) if (Math.random() < EACH[e] / EACH[other]) this.loses(other, at, out);
    }
    if (burns && FLOWN.sparks > 0.01) for (const each1 = SPARKS / FLOWN.sparks; s.sparked + each1 < came; s.sparked += each1) if (fewer(1)) { const { edge, inner } = rows[Math.floor(Math.random() * rows.length)]!; this.sparks(edge, dir ?? Math.atan2(edge.x - inner.x, edge.z - inner.z)); }
    return burns;
  }
  /** Remembers where the front is. */
  private passes(key: object, rows: readonly FlyingRow[], came: number, now: number) {
    let wake = this.wakes.get(key); if (!wake) { const mesh = new THREE.Mesh(sheet(), fades(this.burnt.clone(), 'whole')); mesh.frustumCulled = false; mesh.renderOrder = 8; this.fire.scene.add(mesh); this.wakes.set(key, wake = { mesh, moments: [] }); }
    const last = wake.moments.at(-1); if (last && now <= last.ms) return;
    const from = rows[0]!.gone, to = rows.at(-1)!.gone, m: Moment = { ms: now, came, from, to, at: new Float32Array(COLS * 3) }; let k = 0;
    for (let i = 0; i < COLS; i++) {
      const s = mix(from, to, i / (COLS - 1)); while (k < rows.length - 2 && rows[k + 1]!.gone < s) k++;
      const p = rows[k]!, q = rows[k + 1]!; at.lerpVectors(p.edge, q.edge, clamp((s - p.gone) / Math.max(1e-6, q.gone - p.gone))).toArray(m.at, i * 3);
    }
    wake.moments.push(m);
  }
  /** Lays the fire over the last part of the way of a front. Returns whether any still burns. */
  private burns({ mesh, moments }: Wake, now: number): boolean {
    const lasts = Math.max(1, FLOWN.wake); while (moments.length > 1 && moments[1]!.ms < now - lasts) moments.shift();
    const newest = moments.at(-1)!; if (newest.ms < now - lasts) return false;
    const place = mesh.geometry.getAttribute('position') as THREE.BufferAttribute, to = mesh.geometry.getAttribute('aWay') as THREE.BufferAttribute, oldest = Math.max(moments[0]!.ms, now - lasts), of = (m: Moment, s: number, out: THREE.Vector3) => {
      const x = clamp((s - m.from) / Math.max(1e-6, m.to - m.from)) * (COLS - 1), i = Math.min(COLS - 2, Math.floor(x)); return out.fromArray(m.at, i * 3).lerp(way.fromArray(m.at, i * 3 + 3), x - i);
    };
    let k = moments.length - 1;
    for (let j = 0; j < STEPS; j++) {
      const t = mix(newest.ms, oldest, j / (STEPS - 1)); while (k > 0 && moments[k - 1]!.ms >= t) k--;
      const q = moments[k]!, p = moments[Math.max(0, k - 1)]!, u = q === p ? 1 : clamp((t - p.ms) / (q.ms - p.ms)), old = clamp((now - t) / lasts), came = mix(p.came, q.came, u);
      for (let i = 0; i < COLS; i++) {
        // It rises as it burns out.
        const s = mix(newest.from, newest.to, i / (COLS - 1)), n = j * COLS + i; of(p, s, at).lerp(of(q, s, side), u); place.setXYZ(n, at.x, Math.max(aboveYou(at.x, at.z) + 0.03, at.y) + 0.4 * old ** 1.4, at.z); to.setXYZ(n, s, came, old);
      }
    }
    place.needsUpdate = to.needsUpdate = true; const u = mesh.material.uniforms; this.tune(mesh.material, 'fire', now, 1); u.uFrom!.value = newest.from; u.uTo!.value = newest.to; u.uSolid!.value = 1; u.uCame!.value = newest.came; u.uAcross!.value = FLOWN.across; u.uInner!.value = FLOWN.inner;
    return true;
  }
  private sparks({ x, y, z }: THREE.Vector3, dir: number) {
    const on = 3 + 9 * Math.random(), off = (Math.random() - 0.5) * 7;
    this.drops.push({ e: 'fire', x, y, z, vx: Math.sin(dir) * on + Math.cos(dir) * off, vy: 1 + 3.5 * Math.random(), vz: Math.cos(dir) * on - Math.sin(dir) * off, size: 0.07 + 0.06 * Math.random(), seed: Math.random() * 90, lies: -1, lasts: 0.22 + 0.3 * Math.random(), spark: true });
  }
  private loses(e: Element, at: THREE.Vector3, dir: number) { if (e === 'fire') this.drips(at, dir); else if (e === 'life') this.grows(at); this.leaves?.(e, at, dir); }
  private grows({ x, z }: THREE.Vector3) { this.drops.push({ e: 'life', x, y: aboveYou(x, z) + 0.05, z, vx: 0, vy: 0, vz: 0, size: 0.23 + 0.12 * Math.random(), seed: Math.random() * 90, lies: 0, lasts: 0.8 + 0.5 * Math.random() }); }
  private drips({ x, y, z }: THREE.Vector3, dir: number) {
    if (this.drops.length >= DROPS) this.drops.shift();
    const long = ++this.left % STAYS === 0, on = 1 + 2.5 * Math.random(), off = (Math.random() - 0.5) * 1.2, size = long ? 0.23 + 0.05 * Math.random() : 0.11 + 0.12 * Math.random();
    this.drops.push({ e: 'fire', x, y, z, vx: Math.sin(dir) * on + Math.cos(dir) * off, vy: 0.5 * Math.random(), vz: Math.cos(dir) * on - Math.sin(dir) * off, size, seed: Math.random() * 90, lies: -1, lasts: (long ? FLOWN.stays * (0.75 + 0.5 * Math.random()) : FLOWN.burns * (0.55 + 0.9 * Math.random())) / 1000 });
  }
  /** Once in each picture. */
  frame(now: number, seconds: number) {
    this.rings = this.rings.filter(r => this.round(r, now));
    for (const [key, s] of [...this.all]) if (s.shown) s.shown = false; else this.drop(key);
    for (const [key, wake] of [...this.wakes]) if (!this.burns(wake, now)) { wake.mesh.removeFromParent(); wake.mesh.geometry.dispose(); wake.mesh.material.dispose(); this.wakes.delete(key); }
    const { fire } = this;
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i]!, ground = aboveYou(d.x, d.z) + 0.05;
      if (d.spark && (d.lasts -= seconds) <= 0) { this.drops.splice(i, 1); continue; }
      if (d.lies < 0) { d.vy -= GRAVITY * seconds; d.x += d.vx * seconds; d.y += d.vy * seconds; d.z += d.vz * seconds; if (d.y <= ground) { d.y = ground; if (d.spark) this.drops.splice(i, 1); else d.lies = 0; } } else if ((d.lies += seconds) >= d.lasts) this.drops.splice(i, 1);
    }
    for (const [e, rain] of this.rains) this.cards(e, rain, this.drops.filter(d => d.e === e).slice(-DROPS), now);
    if (this.rains[0]![1].visible || this.wakes.size) fire.burning.add(this.bound); else fire.burning.delete(this.bound);
  }
  private cards(e: Element, rain: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>, drops: readonly Drop[], now: number) {
    const { fire } = this, place = rain.geometry.getAttribute('position') as THREE.BufferAttribute, card = rain.geometry.getAttribute('aCard') as THREE.BufferAttribute, how = rain.geometry.getAttribute('aHow') as THREE.BufferAttribute;
    drops.forEach(({ x, y, z, vx, vy, vz, size, seed, lies, lasts, spark }, i) => {
      // A falling one trails its tongue behind it. On the ground it stands up, and is a little bigger as it splashes.
      const falls = lies < 0; if (falls) way.set(-vx, -vy, -vz); else way.set(0, 1, 0); way.addScaledVector(fire.eye, -way.dot(fire.eye)); if (way.lengthSq() < 1e-6) way.set(0, 1, 0); way.normalize(); side.crossVectors(way, fire.eye).normalize();
      const big = size * (spark ? Math.min(1, lasts / 0.16) : 1) * (falls ? 0.8 : 1 + 0.45 * smooth(clamp(lies / 0.07))), old = falls ? 0 : lies / lasts;
      for (let k = 0; k < 4; k++) { const cx = k % 2 ? 1 : -1, cy = k < 2 ? -0.8 : 2.1, n = i * 4 + k; at.set(x, y + 0.3 * big, z).addScaledVector(side, cx * big).addScaledVector(way, cy * big).addScaledVector(fire.eye, 0.12); place.setXYZ(n, at.x, at.y, at.z); card.setXY(n, cx, cy); how.setXYZ(n, falls ? 1 : 0, old, seed); }
    });
    rain.visible = drops.length > 0; rain.geometry.setDrawRange(0, drops.length * 6); place.needsUpdate = card.needsUpdate = how.needsUpdate = true;
    if (rain.visible) { this.tune(rain.material, e, now, 1); rain.material.uniforms.uSolid!.value = 1; }
  }
}
