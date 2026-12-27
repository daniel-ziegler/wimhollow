// The fire that a burning weapon leaves behind when it is swung. There is no drawing of a swing in it: it remembers where the weapon in the hand really was, and each spot that it passed goes on burning for a moment.
// So it begins in the flames on the blade, is as long as the blade was fast, closes to a ring in a spin, and tears into tongues and embers as it goes out.
// It knows nothing about swings or weapons, so another element can have the same with a drawing of its own: add it to `WAKES` in edge.ts.
import * as THREE from 'three';
import { tuned } from '../tune';
import { clamp } from '../../rules/numbers';

/** lasts: how long a spot burns, in milliseconds. slow and fast: how quickly the tip has to move to leave any fire, and all of it, in tiles a second. */
export const BLAZE = tuned('fire_pendant', 'Fire behind a swing', { lasts: 270, wide: 0.72, torn: 1, licks: 0.16, embers: 1, slow: 7, fast: 20 }, {
  lasts: ['How long it burns, ms', 40, 900], wide: ['How much of the blade leaves fire', 0.1, 1], torn: ['How torn it is', 0, 2.5], licks: ['Tongues past the tip', 0, 0.6], embers: ['Embers', 0, 2], slow: ['Slowest swing that leaves fire', 0, 80], fast: ['Swing that leaves all of it', 5, 150],
});

/** What the weapon and the look of its element make of it, each as a part of the game's own value, so 1 everywhere is as in the game.
 * full: how long it burns before it starts to go out. out: how long that takes. licks: how far tongues reach past the tip. thick: how full it is. many: how many embers. */
export interface Swung { wide: number; full: number; out: number; strong: number; licks: number; thick: number; torn: number; rises: number; embers: number; many: number }
/** How much of its time is over when it starts to go out. */
const FULL = 0.42;

const VERTEX = /* glsl */`in vec4 aWay; out vec4 vWay; out vec3 vSeen; void main() { vWay = aWay; vec4 v = viewMatrix*vec4(position, 1.); vSeen = v.xyz; gl_Position = projectionMatrix*v; }`;
/** vWay: tiles along the way of the tip, tiles from the tip toward the hand, how much of its time is over, and how strong it is. */
const FIRE = /* glsl */`in vec4 vWay; in vec3 vSeen; uniform float uLong, uTorn, uLicks, uEmbers, uMany, uFuller;
void main() {
  float s = vWay.x, y = vWay.y, old = clamp(vWay.z, 0., 1.), T = uTime;
  // Where the blade goes straight at the eye or away from it, its way is only a thin line in the picture. No fire is better there than a spike.
  vec3 flat1 = cross(dFdx(vSeen), dFdy(vSeen)); float strong = vWay.w*smoothstep(.2, .5, abs(flat1.z)/max(1e-9, length(flat1))); if (strong <= .01) discard;
  // Long streaks that lie along the way, with finer ones in them. Each goes out in its own time, so it comes apart into tongues.
  float streak = ns(vec2(s*1.5*uGrain + T*1.1, y*6.5*uGrain + 3.)), fine = ns(vec2(s*4.2*uGrain + T*3.4, y*11.*uGrain + 40.)), n = streak*.68 + fine*.32;
  float lick = ns(vec2(s*3.2 + T*2.4, 4.)), outer = y + uLicks*lick*(.35 + 1.1*old), inner = uLong*(1. - .72*pow(old, .7)) - y;
  float edge = min(outer/.13, inner/.3), h = min(1.05, edge) + uFuller*clamp(edge, 0., 1.) + (n - .5)*1.5*uTorn*(.3 + old) - old*1.12 - (1. - strong)*1.1;
  vec2 r = vec2(h, .1 + h*.95);
  // What is left of it at the end: a few embers.
  vec3 c = cell(vec2(s*4.6 - T*.4, y*6.)); float big = .3*uEmbers*smoothstep(.3, .55, old)*(1. - smoothstep(.7, 1., old))*step(1. - .38*uMany, c.z), d = big - length((c.xy - vec2(s*4.6 - T*.4, y*6.))*vec2(1., .8));
  if (d > 0. && r.x <= 0. && y < uLong) r = vec2(d, .35 + 2.*d);
  if (r.x <= 0.) discard; paint(r.y);
}`;
export const BLAZE_SHADER = { vertex: VERTEX, fragment: FIRE };

/** Where the weapon was at one moment. All but `ms` and `strong` in tiles in the world. */
interface Moment { ms: number; strong: number; along: number; pivot: THREE.Vector3; /** From the pivot to where the fire begins, and to the tip. */ low: THREE.Vector3; tip: THREE.Vector3 }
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
  private all: Moment[] = [];
  constructor(paint: THREE.ShaderMaterial) {
    const shape = new THREE.BufferGeometry(), index: number[] = []; for (let i = 0; i < STEPS; i++) index.push(i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2);
    this.at.setUsage(THREE.DynamicDrawUsage); this.way.setUsage(THREE.DynamicDrawUsage);
    shape.setAttribute('position', this.at); shape.setAttribute('aWay', this.way); shape.setIndex(index);
    this.mesh = new THREE.Mesh(shape, paint); this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.renderOrder = 8;
  }
  clear() { this.all.length = 0; this.mesh.visible = false; }
  /** Call once for each picture, with where the weapon is now. ms: a clock that stands still while the blow does. much: how well it burns, from 0 to 1. how: what the weapon and the element change about it. Returns how strong the newest fire is. */
  frame(ms: number, body: THREE.Vector3, from: THREE.Vector3, to: THREE.Vector3, much: number, how: Swung): number {
    const full = BLAZE.lasts * FULL * how.full, out = Math.max(1, BLAZE.lasts * (1 - FULL) * how.out), lasts = full + out, part = BLAZE.wide * how.wide;
    // Wider than the game's own goes toward the hand slower and slower, and never gets there.
    const wide = part <= BLAZE.wide ? part : 1 - (1 - BLAZE.wide) * Math.exp(-(how.wide - 1)), licks = BLAZE.licks * how.licks * Math.sqrt(how.wide), { all } = this, last = all.at(-1);
    if (last && (last.pivot.distanceToSquared(body) > 4 || ms - last.ms > 150)) all.length = 0; // They were taken somewhere else, or nothing was drawn for a while.
    const was = all.at(-1);
    if (!was || ms > was.ms) {
      const next: Moment = { ms, strong: 0, along: 0, pivot: body.clone(), low: from.clone().sub(body), tip: to.clone().sub(body) };
      if (was) {
        const far = was.tip.angleTo(next.tip) * (was.tip.length() + next.tip.length()) / 2 + Math.abs(was.tip.length() - next.tip.length()), fast = far / (ms - was.ms) * 1000;
        next.along = was.along + far; next.strong = much * how.strong * clamp((fast - BLAZE.slow) / Math.max(1, BLAZE.fast - BLAZE.slow));
      }
      all.push(next);
    }
    while (all.length > MOST || (all.length > 2 && all[1]!.ms < ms - lasts)) all.shift();
    const newest = all.at(-1)!; this.mesh.visible = all.length > 1 && all.some(m => m.strong > 0.01);
    if (!this.mesh.visible) { if (newest.along > 100) all.length = 0; return 0; }
    const long = newest.low.distanceTo(newest.tip), first = Math.max(all[0]!.ms, ms - lasts), lick = licks * 1.45 + 0.02; let k = 0;
    for (let i = 0; i <= STEPS; i++) {
      const t = first + (ms - first) * i / STEPS; while (k < all.length - 2 && all[k + 1]!.ms < t) k++;
      const p = all[k]!, q = all[k + 1]!, u = clamp((t - p.ms) / (q.ms - p.ms)), age = ms - t, old = age < full ? FULL * age / full : FULL + (1 - FULL) * (age - full) / out, strong = p.strong + (q.strong - p.strong) * u, along = p.along + (q.along - p.along) * u;
      pivot.lerpVectors(p.pivot, q.pivot, u); around(p.low, q.low, u, low); around(p.tip, q.tip, u, tip);
      // From a little past the tip down to where the blade begins. Fire rises as it goes out.
      const own = Math.max(0.05, low.distanceTo(tip)), up = 0.16 * how.rises * old * old, k0 = i * 2;
      a.copy(tip).addScaledVector(b.subVectors(tip, low), lick / own).add(pivot);
      this.at.setXYZ(k0, a.x, Math.max(0.03, a.y + up), a.z); low.add(pivot); this.at.setXYZ(k0 + 1, low.x, Math.max(0.03, low.y + up), low.z);
      this.way.setXYZW(k0, along, -lick, old, strong); this.way.setXYZW(k0 + 1, along, own, old, strong);
    }
    this.at.needsUpdate = this.way.needsUpdate = true;
    const u = this.mesh.material.uniforms; u.uLong!.value = long * wide; u.uTorn!.value = BLAZE.torn * how.torn; u.uLicks!.value = licks; u.uEmbers!.value = BLAZE.embers * how.embers; u.uMany!.value = how.many; u.uFuller!.value = Math.log2(how.thick) * 0.3;
    return newest.strong;
  }
}
