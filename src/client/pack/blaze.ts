// The fire that a burning weapon leaves behind when it is swung. There is no drawing of a swing in it: it remembers where the weapon in the hand really was, and each spot that it passed goes on burning for a moment.
// So it begins in the flames on the blade, is as long as the blade was fast, closes to a ring in a spin, and tears into tongues and embers as it goes out.
// It knows nothing about swings or weapons, so another element can have the same with a drawing of its own: add it to `WAKES` in edge.ts.
import * as THREE from 'three';
import { tuned } from '../tune';
import type { FlameBox } from '../view/flame-box';
import { UNDER } from './one-flame';
import { clamp } from '../../rules/numbers';

/** lasts: how long a spot burns, in milliseconds. slow and fast: how quickly the tip has to move to leave any fire, and all of it, in tiles a second. */
export const BLAZE = tuned('fire_pendant', 'Fire behind a swing', { lasts: 300, wide: 0.96, carry: 0.2, torn: 1, licks: 0.16, embers: 0, slow: 7, fast: 20 }, {
  lasts: ['How long it burns, ms', 40, 900], wide: ['How much of the blade leaves fire', 0.1, 1], carry: ['Flies on with the blade', 0, 0.8], torn: ['How torn it is', 0, 2.5], licks: ['Tongues past the tip', 0, 0.6], embers: ['Embers', 0, 2], slow: ['Slowest swing that leaves fire', 0, 80], fast: ['Swing that leaves all of it', 5, 150],
});

/** What the weapon and the look of its element make of it, each as a part of the game's own value, so 1 everywhere is as in the game.
 * full: how long it burns before it starts to go out. out: how long that takes. licks: how far tongues reach past the tip. thick: how full it is. many: how many embers. */
export interface Swung { wide: number; full: number; out: number; strong: number; licks: number; thick: number; torn: number; rises: number; embers: number; many: number }
/** How much of its time is over when it starts to go out. */
const FULL = 0.42;
/** How long the air takes to hold fire back, in milliseconds. */
const HELD = 90;
/** How much of someone's own way the fire goes along with. The blow gives it its shape, and walking or a dash only bends it: at 0 they would draw it out into lines. */
const RIDES = 0.65;
/** How much sooner it goes out once the blade no longer feeds it, for each millisecond since then. */
const STARVES = 8;
/** Over how many tiles it runs out to a point where it begins or stops. */
const RUNS_OUT = 0.6;

const VERTEX = /* glsl */`${UNDER} in vec4 aWay; in float aEnd; out vec4 vWay; out float vEnd; void main() { vWay = aWay; vEnd = aEnd; vec4 v = viewMatrix*vec4(position, 1.); v.z -= .2; gl_Position = projectionMatrix*v; vUnder = under(position.y, -.2); }`;
/** vWay: tiles along the way of the tip, tiles from the tip toward the hand, how much of its time is over, and how strong it is. */
const FIRE = /* glsl */`in vec4 vWay; in float vUnder, vEnd; uniform float uLong, uTorn, uLicks, uEmbers, uMany, uFuller, uTaper;
void main() {
  float s = vWay.x, y = vWay.y, old = clamp(vWay.z, 0., 1.), T = uTime; float strong = vWay.w; if (strong <= .01) discard;
  // Long streaks that lie along the way, with finer ones in them. They give it its colors.
  float streak = ns(vec2(s*1.5*uGrain + T*1.1, y*6.5*uGrain + 3.)), fine = ns(vec2(s*4.2*uGrain + T*3.4, y*11.*uGrain + 40.)), n = streak*.68 + fine*.32;
  float lick = ns(vec2(s*3.2 + T*2.4, 4.)), outer = y + uLicks*lick*(.1 + 1.35*old), inner = uLong*(1. - .55*uTaper*pow(old, .6) + .34*uTorn*(ns(vec2(s*1.3 - T*.5, 8.)) - .5)*smoothstep(0., .4, old)) - y - .05; inner = min(inner, vEnd - y - .02); // It ends by itself before the shape that it is drawn on does.
  float edge = min(outer/.13, inner/.3), row = ns(vec2(y*2.4*uGrain + 3., s*.22 + T*.4)), h = min(1.05, edge) + uFuller*clamp(edge, 0., 1.) - old*1.05 - (1. - strong)*1.1;
  // It goes out from its far end toward the blade, in some rows earlier than in others, which makes long tongues. A row never goes out in its middle first. So nothing ever comes off the fire.
  h -= 2.8*smoothstep(0., .4, old - (.52 - .3*min(uTorn, 1.5)*(1. - 1.5*row)));
  // The streaks only show inside of it, and never open a gap.
  if (h > 0.) h = max(min(h, .07), h + (n - .5)*1.5*uTorn*(.3 + old)*smoothstep(.05, .5, h));
  // What is left of it at the end: a few embers.
  vec3 c = cell(vec2(s*4.6 - T*.4, y*6.)); float big = .3*uEmbers*smoothstep(.3, .55, old)*(1. - smoothstep(.7, 1., old))*step(1. - .19*uMany, c.z); big = min(big, 6.*min(y + uLicks*1.45, vEnd - y)); float d = big - length((c.xy - vec2(s*4.6 - T*.4, y*6.))*vec2(1., .8));
  if (d > 0. && h <= 0. && y < uLong) h = .27 + 2.*d;
  heat(h*.95, uSolid, vUnder);
}`;
export const BLAZE_SHADER = { vertex: VERTEX, fragment: FIRE };

/** Where the weapon was at one moment. All but `ms` and `strong` in tiles in the world. */
interface Moment { ms: number; strong: number; along: number; pivot: THREE.Vector3; /** How fast the tip and the lower end go, in tiles a millisecond. */ goes: THREE.Vector3; goesLow: THREE.Vector3; /** From the pivot to where the fire begins, and to the tip. */ low: THREE.Vector3; tip: THREE.Vector3 }
const STEPS = 96, MOST = 400, low = new THREE.Vector3(), tip = new THREE.Vector3(), pivot = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), turn = new THREE.Quaternion(), none = new THREE.Quaternion(), part = new THREE.Quaternion();
/** Between two pictures a fast blade goes a quarter turn, and it went around the body and not straight. */
function around(from: THREE.Vector3, to: THREE.Vector3, t: number, out: THREE.Vector3) {
  const l = from.length(), m = to.length(); if (l < 1e-3 || m < 1e-3) return out.lerpVectors(from, to, t);
  turn.setFromUnitVectors(a.copy(from).divideScalar(l), b.copy(to).divideScalar(m)); part.slerpQuaternions(none.identity(), turn, t);
  return out.copy(from).applyQuaternion(part).multiplyScalar(1 + (m / l - 1) * t);
}

export class Blaze {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly at = new THREE.BufferAttribute(new Float32Array((STEPS + 1) * 6), 3); private readonly way = new THREE.BufferAttribute(new Float32Array((STEPS + 1) * 8), 4);
  private readonly end = new THREE.BufferAttribute(new Float32Array((STEPS + 1) * 2), 1);
  private all: Moment[] = [];
  constructor(paint: THREE.ShaderMaterial) {
    const shape = new THREE.BufferGeometry(), index: number[] = []; for (let i = 0; i < STEPS; i++) index.push(i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2);
    this.at.setUsage(THREE.DynamicDrawUsage); this.way.setUsage(THREE.DynamicDrawUsage); this.end.setUsage(THREE.DynamicDrawUsage);
    shape.setAttribute('position', this.at); shape.setAttribute('aWay', this.way); shape.setAttribute('aEnd', this.end); shape.setIndex(index);
    this.mesh = new THREE.Mesh(shape, paint); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 8;
  }
  /** Which part of the picture it needs. */
  bound(box: FlameBox) { if (this.mesh.visible) for (let i = 0; i < this.at.count; i += 2) box.add(this.at.getX(i), this.at.getY(i), this.at.getZ(i), 0.2), box.add(this.at.getX(i + 1), this.at.getY(i + 1), this.at.getZ(i + 1), 0.2); }
  clear() { this.all.length = 0; this.mesh.visible = false; }
  /** Call once for each picture, with where the weapon is now. ms: a clock that stands still while the blow does. much: how well it burns, from 0 to 1. how: what the weapon and the element change about it. eye: the way toward whoever looks. Returns how strong the newest fire is. */
  frame(ms: number, body: THREE.Vector3, from: THREE.Vector3, to: THREE.Vector3, much: number, how: Swung, eye: THREE.Vector3): number {
    const full = BLAZE.lasts * FULL * how.full, out = Math.max(1, BLAZE.lasts * (1 - FULL) * how.out), lasts = full + out, part = BLAZE.wide * how.wide;
    // Wider than the game's own goes toward the hand slower and slower, and never gets there.
    const wide = part <= BLAZE.wide ? part : 1 - (1 - BLAZE.wide) * Math.exp(-(how.wide - 1)), licks = BLAZE.licks * how.licks * Math.sqrt(how.wide), { all } = this, last = all.at(-1);
    if (last && (last.pivot.distanceToSquared(body) > 4 || ms - last.ms > 150)) all.length = 0; // They were taken somewhere else, or nothing was drawn for a while.
    const was = all.at(-1);
    if (!was || ms > was.ms) {
      const next: Moment = { ms, strong: 0, along: 0, goes: new THREE.Vector3(), goesLow: new THREE.Vector3(), pivot: body.clone(), low: from.clone().sub(body), tip: to.clone().sub(body) };
      if (was) {
        const far = was.tip.angleTo(next.tip) * (was.tip.length() + next.tip.length()) / 2 + Math.abs(was.tip.length() - next.tip.length()), fast = far / (ms - was.ms) * 1000;
        const ms1 = ms - was.ms; next.goes.subVectors(next.tip, was.tip).divideScalar(ms1).lerp(was.goes, 0.35); next.goesLow.subVectors(next.low, was.low).divideScalar(ms1).lerp(was.goesLow, 0.35);
        next.along = was.along + far; next.strong = much * how.strong * clamp((fast - BLAZE.slow) / Math.max(1, BLAZE.fast - BLAZE.slow));
      }
      all.push(next);
    } else if (ms === was.ms) { was.pivot.copy(body); was.low.copy(from).sub(body); was.tip.copy(to).sub(body); } // The clock of a blow stops at a hit, while the blade goes on for one more picture. Without this the trail would come loose from it.
    while (all.length > MOST || (all.length > 2 && all[1]!.ms < ms - lasts)) all.shift();
    const newest = all.at(-1)!; this.mesh.visible = all.length > 1 && all.some(m => m.strong > 0.01);
    if (!this.mesh.visible) { if (newest.along > 100) all.length = 0; return 0; }
    const oldOf = (age: number) => Math.min(1, age < full ? FULL * age / full : FULL + (1 - FULL) * (age - full) / out), long = newest.low.distanceTo(newest.tip), first = Math.max(all[0]!.ms, ms - lasts), lick = licks * 1.45 + 0.02; let k = 0;
    for (let i = 0; i <= STEPS; i++) {
      const t = first + (ms - first) * i / STEPS; while (k < all.length - 2 && all[k + 1]!.ms < t) k++;
      const p = all[k]!, q = all[k + 1]!, u = clamp((t - p.ms) / (q.ms - p.ms)), age = ms - t, old = oldOf(age), strong = p.strong + (q.strong - p.strong) * u, along = p.along + (q.along - p.along) * u;
      pivot.lerpVectors(p.pivot, q.pivot, u).lerp(body, RIDES); around(p.low, q.low, u, low); around(p.tip, q.tip, u, tip);
      // It goes on with the blade for a moment, and the air soon holds it back. So it stays closer behind a blade that is fast, and runs past one that stops.
      const on = BLAZE.carry * HELD * (1 - Math.exp(-age / HELD)); low.addScaledVector(b.lerpVectors(p.goesLow, q.goesLow, u), on); tip.addScaledVector(b.lerpVectors(p.goes, q.goes, u), on);
      // From a little past the tip down to where the blade begins. Fire rises as it goes out.
      const own = Math.max(0.05, low.distanceTo(tip)), up = 0.3 * how.rises * old ** 1.5, k0 = i * 2;
      a.copy(tip).addScaledVector(b.subVectors(tip, low), lick / own).add(pivot);
      this.at.setXYZ(k0, a.x, Math.max(0.03, a.y + up), a.z); low.add(pivot); this.at.setXYZ(k0 + 1, low.x, Math.max(0.03, low.y + up), low.z);
      this.way.setXYZW(k0, along, -lick, old, strong); this.way.setXYZW(k0 + 1, along, own, old, strong); this.end.setX(k0, own); this.end.setX(k0 + 1, own);
    }
    // Where the blade goes straight at the eye or away from it, or along itself, its way is only a thin line in the picture. No fire is better there than a spike.
    const { at, way } = this; let was1 = 1;
    for (let i = 0; i <= STEPS; i++) {
      const k = Math.max(0, i - 2) * 2, l = Math.min(STEPS, i + 2) * 2, j = i * 2;
      a.set(at.getX(l) + at.getX(l + 1) - at.getX(k) - at.getX(k + 1), at.getY(l) + at.getY(l + 1) - at.getY(k) - at.getY(k + 1), at.getZ(l) + at.getZ(l + 1) - at.getZ(k) - at.getZ(k + 1));
      b.set(at.getX(j) - at.getX(j + 1), at.getY(j) - at.getY(j + 1), at.getZ(j) - at.getZ(j + 1)).cross(a); const size = b.length();
      if (size > 1e-6) { const flat = clamp((Math.abs(b.dot(eye)) / size - 0.2) / 0.3), way1 = Math.sqrt(Math.max(1e-12, a.lengthSq() - a.dot(eye) ** 2)), own = Math.hypot(at.getX(j) - at.getX(j + 1), at.getY(j) - at.getY(j + 1), at.getZ(j) - at.getZ(j + 1)); const seen = Math.abs(b.dot(eye)) / way1; was1 = flat * clamp((seen / Math.max(own, 0.05) - 0.18) / 0.27) * clamp((seen - 0.14) / 0.2); }
      way.setW(j, way.getW(j) * was1); way.setW(j + 1, way.getW(j + 1) * was1);
    }
    // Where fire begins or stops along the way, it runs out to a point. It would end there in a straight line as long as the blade otherwise. Its newest end stays, because it joins the fire on the blade.
    const runOut = (i: number, from: number) => { const most = way.getW(from * 2) + Math.abs(way.getX(i * 2) - way.getX(from * 2)) / RUNS_OUT; if (way.getW(i * 2) > most) { way.setW(i * 2, most); way.setW(i * 2 + 1, most); } };
    way.setW(0, 0); way.setW(1, 0); for (let i = 1; i <= STEPS; i++) runOut(i, i - 1); for (let i = STEPS - 1; i >= 0; i--) runOut(i, i + 1);
    // What no longer hangs together with the fire on the blade isn't fed any more, and goes out much sooner. So a trail never leaves patches in the air.
    for (let i = STEPS, more = 0, gap = true; i >= 0; i--) { const age = (ms - first) * (1 - i / STEPS), burns = way.getW(i * 2) > 0.12; if (burns && gap) more = age * STARVES; gap = !burns; if (more > 0) { const old = oldOf(age + more); way.setZ(i * 2, old); way.setZ(i * 2 + 1, old); } }
    this.at.needsUpdate = this.way.needsUpdate = this.end.needsUpdate = true;
    const u = this.mesh.material.uniforms; u.uLong!.value = long * wide; u.uTorn!.value = BLAZE.torn * how.torn; u.uLicks!.value = licks; u.uEmbers!.value = BLAZE.embers * how.embers; u.uMany!.value = how.many; u.uTaper!.value = 1 / Math.max(1, how.wide); u.uFuller!.value = Math.log2(how.thick) * 0.3;
    return newest.strong;
  }
}
