// What an element makes of a slash that leaves the blade and flies on (the right click of the Silver Sword, `Flight` in view/wind/wind.ts), and what that leaves on its way.
// Fire is the slash itself: a crescent of the same living fire as on the blade (one-flame.ts), whose tongues stream back as it flies, and which drips. The others are drawn over its air with the drawing that their swings have (TRAIL in edge.ts).
import * as THREE from 'three';
import { clamp, mix, smooth } from '../../rules/numbers';
import { tuned } from '../tune';
import type { FlameBox } from '../view/flame-box';
import { aboveYou } from '../view/mountain/ground';
import type { FlyingRow } from '../view/wind/wind';
import type { Element } from './look';
import type { OneFlame } from './one-flame';
import { UNDER } from './one-flame';

export const FLOWN = tuned('moonsliver', 'The element on the slash that flies', { tongues: 1, drips: 1, burns: 520, others: 1 }, {
  tongues: ['How long the fire streams back, in tiles', 0, 2.5], drips: ['How much it leaves on its way', 0, 3], burns: ['How long a drop of fire burns on the ground, ms', 100, 2000], others: ['How strong the other elements are on it', 0, 1.5],
});
/** Every so many tiles of its way something comes off it. */
const EACH: Record<Element, number> = { fire: 0.3, lightning: 0.85, frost: 0.6, wind: 0.5, shadow: 0.45, radiance: 0.5, life: 0.45 };

const AIR: { readonly [E in Element]?: number } = { lightning: 0.45, life: 0.7, wind: 0.7, radiance: 0.8 };

const ROWS = 160, ACROSS = 4, AHEAD = 0.22;
/** vAt: tiles along the slash, tiles from its front edge backward, and how broad its body is there. */
export const FLYING_VERTEX = /* glsl */`${UNDER} in vec3 aWay; out vec3 vAt; void main() { vAt = aWay; vec4 v = viewMatrix*vec4(position, 1.); gl_Position = projectionMatrix*v; vUnder = under(position.y, 0.); }`;
export const FLYING_FIRE = /* glsl */`in vec3 vAt; in float vUnder; uniform float uFrom, uTo, uTongue;
void main() {
  float s = vAt.x, y = vAt.y, B = vAt.z, T = uTime, gone = 1. - uLeft, ends = clamp(min(s - uFrom, uTo - s)/1.1, 0., 1.), full = ends*(2. - ends);
  // Tongues with round valleys between them, that stream back along the way. Each hangs together with the body.
  float lick = ns(vec2(s*3.1, y*.9 - T*5.)), small = ns(vec2(s*6.4 + 9., y*1.9 - T*8.)), tongue = smoothstep(.22, .85, lick*.72 + small*.28);
  float far = B*(.22 + .2*full) + uTongue*full*(.06 + 1.15*tongue*tongue)*(1. - .4*gone), front = y + .07*(ns(vec2(s*4.6 + T*3., 3.)) - .3)*full;
  float h = min(front/.13, (far - y)/(.24 + .5*uTongue*tongue + .25*B)); h = min(h, 1.05) - (1. - full)*.75;
  // It goes out from its tongues inward and is torn on the way, not evenly like a picture that fades.
  h -= gone*(.35 + .9*ns(vec2(s*2.3 + 5., y*2.6 - T*2.)) + .5*smoothstep(0., 1., y/max(.1, far)));
  float streak = ns(vec2(s*7.5 + 4., y*1.7 - T*6.)); if (h > 0.) h = max(min(h, .07), h + (streak - .55)*1.1*smoothstep(.1, .5, h) - .42*smoothstep(.12, .8, y/max(.1, far)));
  // It ends by itself before the shape that it is drawn on does.
  h = min(h, min(min(y + ${AHEAD.toFixed(2)}, B + uTongue*1.25 - y), min(s - uFrom, uTo - s) + .02)/.08 - .1);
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

/** A star of light that hangs where the slash was, opens and closes again. */
export const STAR_LIGHT = /* glsl */`in vec2 vCard; in float vUnder; flat in vec3 vHow;
void main() { float old = vHow.y, big = .95*sin(3.1416*pow(old, .55)); if (big < .02) discard; vec2 p = abs(vec2(vCard.x, (vCard.y - .65)/1.45))/big; float d = 1. - sqrt(p.x*1.25) - sqrt(p.y); if (d <= 0.) discard; paint(.2 + 1.6*d); }`;

/** Two young leaves with a bud of light, which shoot up where the slash was and fold again. */
export const SPROUT = /* glsl */`in vec2 vCard; in float vUnder; flat in vec3 vHow;
void main() {
  float old = vHow.y, g = min(1., old/.16)*(1. + .25*exp(-pow((old - .2)/.05, 2.)))*(1. - smoothstep(.72, 1., old)); if (g < .05) discard; vec2 p = (vCard + vec2(0., .62))/g, r = vec2(-1., 0.);
  for (int k = 0; k < 2; k++) { float side = k == 0 ? -1. : 1.; vec2 q = rot(side*(.62 + .2*fract(vHow.z*(2.3 + float(k)))))*p; float t = q.y/1.35; if (t > 0. && t < 1.) { float d = .36*sin(3.1416*pow(t, .8)) - abs(q.x); r = over(r, vec2(d, d < .09 ? .1 : abs(q.x) < .05 ? .3 : q.x*side > 0. ? .62 : .45)); } }
  float bud = .2 - length(p - vec2(0., 1.25)); r = over(r, vec2(bud, bud < .05 ? .5 : 1.)); float stem = min(.06 - abs(p.x), min(p.y, 1.15 - p.y)); if (r.x <= 0.) r = vec2(stem, .15);
  if (r.x <= 0.) discard; paint(r.y);
}`;

interface Drop { e: Element; x: number; y: number; z: number; vx: number; vy: number; vz: number; size: number; seed: number; /** How long it has burned on the ground, in seconds, or -1 while it falls. */ lies: number; lasts: number }
interface Slash { e: Element; mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>; shown: boolean; came: number; seed: number }
/** What comes off the slash somewhere: at is the place, from which it falls or stays. */
export type Leaves = (e: Element, at: THREE.Vector3, dir: number) => void;

const DROPS = 60, back = new THREE.Vector3(), way = new THREE.Vector3(), side = new THREE.Vector3(), at = new THREE.Vector3(), GRAVITY = 15;
const list = (size: number, points: number) => new THREE.BufferAttribute(new Float32Array(points * size), size).setUsage(THREE.DynamicDrawUsage);
function strip() {
  const shape = new THREE.BufferGeometry(), index: number[] = []; for (let i = 0; i < ROWS - 1; i++) for (let k = 0; k < ACROSS - 1; k++) { const a = i * ACROSS + k, b = a + ACROSS; index.push(a, a + 1, b + 1, a, b + 1, b); }
  shape.setAttribute('position', list(3, ROWS * ACROSS)); shape.setAttribute('aWay', list(3, ROWS * ACROSS)); shape.setIndex(index); return shape;
}
function cards() {
  const shape = new THREE.BufferGeometry(), index: number[] = []; for (let i = 0; i < DROPS; i++) index.push(i * 4, i * 4 + 1, i * 4 + 3, i * 4, i * 4 + 3, i * 4 + 2);
  for (const [name, size] of [['position', 3], ['aCard', 2], ['aHow', 3]] as const) shape.setAttribute(name, list(size, DROPS * 4)); shape.setIndex(index); return shape;
}

export class FlyingSlashes {
  readonly group = new THREE.Group();
  leaves: Leaves | null = null;
  private readonly all = new Map<object, Slash>(); private readonly drops: Drop[] = []; private readonly rains: readonly (readonly [Element, THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>])[];
  private readonly bound = (box: FlameBox) => {
    for (const { e, mesh } of this.all.values()) if (e === 'fire') { const p = mesh.geometry.getAttribute('position'), n = mesh.geometry.drawRange.count / 6 / (ACROSS - 1) + 1; for (let i = 0; i < n * ACROSS; i++) box.add(p.getX(i), p.getY(i), p.getZ(i), 0.1); }
    for (const d of this.drops) if (d.e === 'fire') box.add(d.x, d.y, d.z, d.size * 3);
  };
  /** paint: the material of an element, a new one each time. */
  constructor(private readonly fire: OneFlame, private readonly paint: (e: Element) => THREE.ShaderMaterial, drops: Record<'fire' | 'radiance' | 'life', THREE.ShaderMaterial>, private readonly tune: (m: THREE.ShaderMaterial, e: Element, now: number, left: number) => void) {
    this.rains = (['fire', 'radiance', 'life'] as const).map(e => { const mesh = new THREE.Mesh(cards(), drops[e]); mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 8; (e === 'fire' ? fire.scene : this.group).add(mesh); return [e, mesh] as const; });
  }
  /** How much of its air is seen under an element, which draws the rest. */
  airOf(e: Element) { return AIR[e] ?? 1; }
  /** One of each, to be made ready before the first one flies. */
  ready(): THREE.Object3D[] { return [...(['fire', 'lightning', 'life', 'wind', 'shadow', 'radiance'] as const).map(e => new THREE.Mesh(strip(), this.paint(e))), ...this.rains.map(([, mesh]) => new THREE.Mesh(mesh.geometry, mesh.material))]; }
  clear() { for (const key of [...this.all.keys()]) this.drop(key); this.drops.length = 0; }
  private drop(key: object) { const s = this.all.get(key)!; s.mesh.removeFromParent(); s.mesh.geometry.dispose(); s.mesh.material.dispose(); this.all.delete(key); }

  /** Shows the slash in this picture. rows: from its first end to its last. came: how far it has flown, in tiles. over: from 0 to 1 as it goes. also: other elements that it carries, which only leave their own things behind. Returns whether it is all there is to see of it, without any air. */
  show(key: object, e: Element, rows: readonly FlyingRow[], came: number, over: number, dir: number, now: number, also: readonly Element[] = []): boolean {
    if (rows.length < 2) return e === 'fire';
    let s = this.all.get(key);
    if (!s) { const mesh = new THREE.Mesh(strip(), this.paint(e)); mesh.frustumCulled = false; mesh.renderOrder = 8; this.all.set(key, s = { e, mesh, shown: true, came: 0, seed: Math.random() }); (e === 'fire' ? this.fire.scene : this.group).add(mesh); }
    const { mesh } = s, place = mesh.geometry.getAttribute('position') as THREE.BufferAttribute, to = mesh.geometry.getAttribute('aWay') as THREE.BufferAttribute, n = Math.min(ROWS, rows.length), burns = e === 'fire', u = mesh.material.uniforms;
    // On the blade the tongues lie close, and they stream out as it takes off.
    const tongue = FLOWN.tongues * (0.3 + 0.7 * smooth(clamp(came / 1.4))) * (1 - 0.5 * over); back.set(-Math.sin(dir), 0.22, -Math.cos(dir)); let broadest = 0;
    for (let i = 0; i < n; i++) {
      const { edge, inner, gone } = rows[Math.round(i * (rows.length - 1) / (n - 1))]!, broad = edge.distanceTo(inner); side.subVectors(inner, edge); if (broad > 1e-4) side.divideScalar(broad); broadest = Math.max(broadest, broad);
      for (let k = 0; k < ACROSS; k++) {
        const y = burns ? [-AHEAD, 0, broad, broad + tongue * 1.25][k]! : mix(-0.75, 1.02, k / (ACROSS - 1));
        at.copy(edge).addScaledVector(side, burns ? Math.min(y, broad) : y); if (burns && y > broad) at.addScaledVector(back, y - broad);
        place.setXYZ(i * ACROSS + k, at.x, Math.max(aboveYou(at.x, at.z) + 0.03, at.y), at.z); to.setXYZ(i * ACROSS + k, gone, y, broad);
      }
    }
    place.needsUpdate = to.needsUpdate = true; mesh.geometry.setDrawRange(0, (n - 1) * (ACROSS - 1) * 6); mesh.visible = s.shown = true;
    this.tune(mesh.material, e, now, 1 - over); u.uFrom!.value = rows[0]!.gone; u.uTo!.value = rows.at(-1)!.gone;
    if (burns) { u.uTongue!.value = tongue; u.uSolid!.value = 1; } else { u.uWide!.value = broadest; u.uSolid!.value = Math.min(1, u.uSolid!.value * FLOWN.others * Math.min(1, 2 * (1 - over))); }
    // What it loses comes from anywhere along it but its very ends.
    const each = EACH[e] / Math.max(0.01, FLOWN.drips);
    for (; s.came + each < came; s.came += each) {
      const { edge, inner } = rows[Math.floor((0.1 + 0.8 * Math.random()) * (rows.length - 1))]!; at.lerpVectors(edge, inner, Math.random()).addScaledVector(back, came - s.came - each);
      this.loses(e, at, dir); for (const other of also) if (Math.random() < EACH[e] / EACH[other]) this.loses(other, at, dir);
    }
    return burns;
  }
  private loses(e: Element, at: THREE.Vector3, dir: number) { if (e === 'fire') this.drips(at, dir); else if (e === 'radiance') this.hangs(at); else if (e === 'life') this.grows(at); this.leaves?.(e, at, dir); }
  private grows({ x, z }: THREE.Vector3) { this.drops.push({ e: 'life', x, y: aboveYou(x, z) + 0.05, z, vx: 0, vy: 0, vz: 0, size: 0.17 + 0.09 * Math.random(), seed: Math.random() * 90, lies: 0, lasts: 0.8 + 0.5 * Math.random() }); }
  private hangs({ x, y, z }: THREE.Vector3) { this.drops.push({ e: 'radiance', x, y: Math.max(0.35, y * 0.7), z, vx: 0, vy: 0, vz: 0, size: 0.16 + 0.14 * Math.random(), seed: 0, lies: 0, lasts: 0.5 + 0.4 * Math.random() }); }
  private drips({ x, y, z }: THREE.Vector3, dir: number) {
    if (this.drops.length >= DROPS) this.drops.shift();
    const on = 1 + 2.5 * Math.random(), off = (Math.random() - 0.5) * 1.2, size = 0.12 + 0.12 * Math.random();
    this.drops.push({ e: 'fire', x, y, z, vx: Math.sin(dir) * on + Math.cos(dir) * off, vy: 0.5 * Math.random(), vz: Math.cos(dir) * on - Math.sin(dir) * off, size, seed: Math.random() * 90, lies: -1, lasts: FLOWN.burns / 1000 * (0.55 + 0.9 * Math.random()) });
  }
  /** Once in each picture. */
  frame(now: number, seconds: number) {
    for (const [key, s] of [...this.all]) if (s.shown) s.shown = false; else this.drop(key);
    const { fire } = this;
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i]!, ground = aboveYou(d.x, d.z) + 0.05;
      if (d.lies < 0) { d.vy -= GRAVITY * seconds; d.x += d.vx * seconds; d.y += d.vy * seconds; d.z += d.vz * seconds; if (d.y <= ground) { d.y = ground; d.lies = 0; } } else if ((d.lies += seconds) >= d.lasts) this.drops.splice(i, 1);
    }
    for (const [e, rain] of this.rains) this.cards(e, rain, this.drops.filter(d => d.e === e).slice(-DROPS), now);
    if (this.rains[0]![1].visible || [...this.all.values()].some(s => s.e === 'fire')) fire.burning.add(this.bound); else fire.burning.delete(this.bound);
  }
  private cards(e: Element, rain: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>, drops: readonly Drop[], now: number) {
    const { fire } = this, place = rain.geometry.getAttribute('position') as THREE.BufferAttribute, card = rain.geometry.getAttribute('aCard') as THREE.BufferAttribute, how = rain.geometry.getAttribute('aHow') as THREE.BufferAttribute;
    drops.forEach(({ x, y, z, vx, vy, vz, size, seed, lies, lasts }, i) => {
      // A falling one trails its tongue behind it. On the ground it stands up, and is a little bigger as it splashes.
      const falls = lies < 0; if (falls) way.set(-vx, -vy, -vz); else way.set(0, 1, 0); way.addScaledVector(fire.eye, -way.dot(fire.eye)); if (way.lengthSq() < 1e-6) way.set(0, 1, 0); way.normalize(); side.crossVectors(way, fire.eye).normalize();
      const big = size * (falls ? 0.8 : 1 + 0.45 * smooth(clamp(lies / 0.07))), old = falls ? 0 : lies / lasts;
      for (let k = 0; k < 4; k++) { const cx = k % 2 ? 1 : -1, cy = k < 2 ? -0.8 : 2.1, n = i * 4 + k; at.set(x, y + 0.3 * big, z).addScaledVector(side, cx * big).addScaledVector(way, cy * big).addScaledVector(fire.eye, 0.12); place.setXYZ(n, at.x, at.y, at.z); card.setXY(n, cx, cy); how.setXYZ(n, falls ? 1 : 0, old, seed); }
    });
    rain.visible = drops.length > 0; rain.geometry.setDrawRange(0, drops.length * 6); place.needsUpdate = card.needsUpdate = how.needsUpdate = true;
    if (rain.visible) { this.tune(rain.material, e, now, 1); rain.material.uniforms.uSolid!.value = 1; }
  }
}
