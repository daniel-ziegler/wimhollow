// The fire that a burning weapon leaves behind when it is swung. There is no drawing of a swing in it: it remembers where the weapon in the hand really was, and each spot that it passed goes on burning for a moment.
// So it begins in the flames on the blade, is as long as the blade was fast, closes to a ring in a spin, and tears into tongues and embers as it goes out.
// It knows nothing about swings or weapons, so another element can have the same with a drawing of its own: add it to `WAKES` in edge.ts.
import * as THREE from 'three';
import { tuned } from '../tune';
import type { FlameBox } from '../view/flame-box';
import { UNDER } from './one-flame';
import { clamp } from '../../rules/numbers';

/** lasts: how long the first spot of a swing burns, in milliseconds. order: how much longer the later ones do, as a part of that, so that the trail goes out in the order in which it appeared. slow and fast: how quickly the tip has to move to leave any fire, and all of it, in tiles a second. */
export const BLAZE = tuned('fire_pendant', 'Fire behind a swing', { lasts: 260, order: 1.5, wide: 0.96, carry: 0.2, torn: 1, licks: 0.16, embers: 0, slow: 7, fast: 20 }, {
  lasts: ['How long it burns, ms', 40, 900], order: ['How much longer its end burns than its start', 0, 2], wide: ['How much of the blade leaves fire', 0.1, 1], carry: ['Flies on with the blade', 0, 0.8], torn: ['How torn it is', 0, 2.5], licks: ['Tongues past the tip', 0, 0.6], embers: ['Embers', 0, 2], slow: ['Slowest swing that leaves fire', 0, 80], fast: ['Swing that leaves all of it', 5, 150],
});

/** What the weapon and the look of its element make of it, each as a part of the game's own value, so 1 everywhere is as in the game.
 * full: how long it burns before it starts to go out. out: how long that takes. licks: how far tongues reach past the tip. thick: how full it is. many: how many embers. */
export interface Swung { wide: number; full: number; out: number; strong: number; licks: number; thick: number; torn: number; rises: number; embers: number; many: number }
/** How much of its time is over when it starts to go out. */
const FULL = 0.42;
/** How long the air takes to hold fire back, in milliseconds. */
const HELD = 90;
/** For how long fire still grows after the blade was there, in milliseconds. After that it only gets less. */
const YOUNG = 50;
/** How much of someone's own way the fire goes along with once the blow is over. During one it goes along with all of it, so the blow alone gives it its shape: always the same smooth arc, whatever the feet do. All of it moves as one piece, or steps would bend it. */
const RIDES = 0.65;
/** After how much of a turn its fire burns longest, in radians: a little more than half around. The very first of it burns half as long, so drawing back for a blow leaves next to nothing. */
const LONGEST = 3.7;
/** How far behind the blade fire starts to go out sooner, in radians, and how much sooner for each one more, in milliseconds. So a weapon that keeps turning leaves about one ring and not several. */
const BEHIND = 5, SOONER = 60;
/** How much sooner the fire of an earlier swing goes out once the next one begins, for each millisecond since then. So a fast combo doesn't pile up. */
const HURRIES = 1.2;
/** Which part of the steps that the arc is drawn in goes by how far the blade came, and not by time. A fast blade needs many of them, or its arc would have corners. */
const BY_WAY = 0.65;
/** Over how much time the way of the blade is evened out on either side, as a part of the time between two pictures, and at most, in milliseconds. */
const EVEN = 1.1, EVEN_MOST = 36;
/** Over how many tiles it runs out to a point where it begins or stops. */
const RUNS_OUT = 0.6; // Three times as many for the oldest, so that a trail that hangs alone in the air has a soft end.

/** A blow is one smooth curve only while the blade is quick. As it slows down the arm draws it in and the wrist turns, so its way gets a corner. Fire gets less from the first of these parts of the blow's highest speed on, and at the second the arc is over, until the next blow. */
const SLOWS = 0.6, OVER = 0.4;
/** A blade that a hit holds up for less than this, in milliseconds, and that then goes on the same way, is still in the same blow, so its arc isn't cut in two. */
const HELD_UP = 110;
/** How much sooner the arc goes out once it is over, for each millisecond since then, so that it doesn't hang in the air long after the blade has left it. */
const LETS_GO = 0.25;

/** How long a piece away from the blade has to be to go on burning, in tiles, and from which part of its time on nothing is seen of it. */
const SCRAP = 0.8, GONE = 0.62;

const VERTEX = /* glsl */`${UNDER} in vec4 aWay; in float aEnd; out vec4 vWay; out float vEnd; void main() { vWay = aWay; vEnd = aEnd; vec4 v = viewMatrix*vec4(position, 1.); v.z -= .2; gl_Position = projectionMatrix*v; vUnder = under(position.y, -.2); }`;
/** vWay: tiles along the way of the tip, tiles from the tip toward the hand, how much of its time is over, and how strong it is. */
const FIRE = /* glsl */`in vec4 vWay; in float vUnder, vEnd; uniform float uLong, uTorn, uLicks, uEmbers, uMany, uFuller, uTaper;
void main() {
  float s = vWay.x, y = vWay.y, old = clamp(vWay.z, 0., 1.), T = uTime; float strong = vWay.w; if (strong <= .01) discard;
  // Long streaks that lie along the way, with finer ones in them. They give it its colors.
  float streak = ns(vec2(s*1.5*uGrain + T*1.1, y*6.5*uGrain + 3.)), fine = ns(vec2(s*4.2*uGrain + T*3.4, y*11.*uGrain + 40.)), n = streak*.68 + fine*.32;
  float lick = ns(vec2(s*3.2 + T*2.4, 4.)), outer = y + uLicks*lick*(.1 + 1.35*old), inner = uLong*(1. - .55*uTaper*pow(old, .6) + .34*uTorn*(ns(vec2(s*1.3 - T*.5, 8.)) - .5)*smoothstep(0., .4, old)) - y - .05; inner = min(inner, vEnd - y - .02); // It ends by itself before the shape that it is drawn on does.
  float edge = min(outer/.13, inner/.3), row = ns(vec2(y*3.*uGrain + 3., s*.45 + 7.)), h = min(1.05, edge) + uFuller*clamp(edge, 0., 1.) - old*1.05 - (1. - strong)*1.1;
  // It goes out in the order in which it appeared, in some rows a little earlier than in others, which makes tongues. The last rows go out together, or a thin line would hang in the air at the end. A row never goes out in its middle first. So nothing ever comes off the fire.
  h -= 2.8*smoothstep(0., .4, old - (.6 - .46*min(uTorn, 1.5)*(1. - min(1., 1.5*row))));
  // A narrow band, as behind a hammer, would only be a thin line by then, so it goes out sooner.
  h -= 4.*max(0., .72 - uLong)*smoothstep(.2, .5, old);
  // The streaks only show inside of it, and never open a gap.
  if (h > 0.) h = max(min(h, .07), h + (n - .5)*1.5*uTorn*(.3 + old)*smoothstep(.05, .5, h));
  // What is left of it at the end: a few embers.
  vec3 c = cell(vec2(s*4.6 - T*.4, y*6.)); float big = .3*uEmbers*smoothstep(.3, .55, old)*(1. - smoothstep(.7, 1., old))*step(1. - .19*uMany, c.z); big = min(big, 6.*min(y + uLicks*1.45, vEnd - y)); float d = big - length((c.xy - vec2(s*4.6 - T*.4, y*6.))*vec2(1., .8));
  if (d > 0. && h <= 0. && y < uLong) h = .27 + 2.*d;
  heat(h*.95, uSolid, vUnder);
}`;
export const BLAZE_SHADER = { vertex: VERTEX, fragment: FIRE };

/** Where the weapon was at one moment. All but `ms` and `strong` in tiles in the world. */
interface Moment { ms: number; strong: number; along: number; /** How far the blade has turned in this swing, in radians, where a slow part counts less, and when the swing began. */ since: number; began: number; /** The highest speed of this blow so far, in tiles a second, how much of its fire is still allowed, and the slowest that the blade has been since the arc was over. */ peak: number; may: number; least: number; /** When the arc was over, and how far the blade went on while its clock stood still, in tiles. */ ended: number; extra: number; /** How strong it would be without that, and how well the weapon burnt. */ whole: number; much: number; /** How much of its time is over, and how strong it can still be. Neither ever goes back, or fire that has gone out would flash up again. */ old: number; most: number; pivot: THREE.Vector3; /** How fast the tip and the lower end go, in tiles a millisecond. */ goes: THREE.Vector3; goesLow: THREE.Vector3; /** From the pivot to where the fire begins, and to the tip. */ low: THREE.Vector3; tip: THREE.Vector3 }
const STEPS = 200, MOST = 400, low = new THREE.Vector3(), tip = new THREE.Vector3(), pivot = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), turn = new THREE.Quaternion(), none = new THREE.Quaternion(), part = new THREE.Quaternion();
/** Between two pictures a fast blade goes a quarter turn, and it went around the body and not straight. */
function around(from: THREE.Vector3, to: THREE.Vector3, t: number, out: THREE.Vector3) {
  const l = from.length(), m = to.length(); if (l < 1e-3 || m < 1e-3) return out.lerpVectors(from, to, t);
  turn.setFromUnitVectors(a.copy(from).divideScalar(l), b.copy(to).divideScalar(m)); part.slerpQuaternions(none.identity(), turn, t);
  return out.copy(from).applyQuaternion(part).multiplyScalar(1 + (m / l - 1) * t);
}

/** The way of the blade as seen from the body, for each step: where to and how far from it. */
class Way {
  private readonly raw = new Float32Array((STEPS + 1) * 4); private readonly even = new Float32Array((STEPS + 1) * 4);
  set(i: number, v: THREE.Vector3) { const l = v.length(), k = i * 4, m = Math.max(1e-6, l); this.raw[k] = v.x / m; this.raw[k + 1] = v.y / m; this.raw[k + 2] = v.z / m; this.raw[k + 3] = l; }
  /** Rounds off what a new picture, a turn or a step makes of it. It evens out directions and lengths each by themselves, so an arc keeps its size. Both ends stay where they are, and the newest one is on the blade. */
  smooth(times: Float32Array, over: number) {
    const { raw, even } = this, first = times[0]!, last = times[STEPS]!;
    for (let i = 0; i <= STEPS; i++) {
      const t = times[i]!, half = Math.min(over, last - t, t - first), k = i * 4; if (half < 0.5) { for (let n = 0; n < 4; n++) even[k + n] = raw[k + n]!; continue; }
      let x = 0, y = 0, z = 0, l = 0, all = 0;
      for (const way of [-1, 1]) for (let j = way < 0 ? i : i + 1; j >= 0 && j <= STEPS; j += way) {
        const off = (times[j]! - t) / half; if (Math.abs(off) >= 1) break;
        const w = (1 - off * off) * (times[Math.min(STEPS, j + 1)]! - times[Math.max(0, j - 1)]!), m = j * 4; x += raw[m]! * w; y += raw[m + 1]! * w; z += raw[m + 2]! * w; l += raw[m + 3]! * w; all += w;
      }
      const long = Math.hypot(x, y, z); if (all < 1e-6 || long < all * 0.05) { for (let n = 0; n < 4; n++) even[k + n] = raw[k + n]!; continue; }
      even[k] = x / long; even[k + 1] = y / long; even[k + 2] = z / long; even[k + 3] = l / all;
    }
  }
  get(i: number, out: THREE.Vector3) { const { even } = this, k = i * 4, l = even[k + 3]!; return out.set(even[k]! * l, even[k + 1]! * l, even[k + 2]! * l); }
}

export class Blaze {
  private readonly times = new Float32Array(STEPS + 1); private readonly tips = new Way(); private readonly lows = new Way();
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
    const full = BLAZE.lasts * FULL * how.full, out = Math.max(1, BLAZE.lasts * (1 - FULL) * how.out), short = full + out, lasts = short * (1 + BLAZE.order), part = BLAZE.wide * how.wide;
    // Wider than the game's own goes toward the hand slower and slower, and never gets there.
    const wide = part <= BLAZE.wide ? part : 1 - (1 - BLAZE.wide) * Math.exp(-(how.wide - 1)), licks = BLAZE.licks * how.licks * Math.sqrt(how.wide), { all } = this, last = all.at(-1);
    if (last && (last.pivot.distanceToSquared(body) > 4 || ms - last.ms > 150)) all.length = 0; // They were taken somewhere else, or nothing was drawn for a while.
    const was = all.at(-1);
    if (was) { a.subVectors(body, was.pivot).multiplyScalar(was.strong > 0.05 ? 1 : RIDES); for (const m of all) m.pivot.add(a); }
    if (!was || ms > was.ms) {
      const next: Moment = { ms, strong: 0, along: 0, since: 0, began: ms, peak: 0, may: 1, least: 0, ended: 0, extra: 0, whole: 0, much, old: 0, most: 1, goes: new THREE.Vector3(), goesLow: new THREE.Vector3(), pivot: body.clone(), low: from.clone().sub(body), tip: to.clone().sub(body) };
      if (was) {
        const far = was.tip.angleTo(next.tip) * (was.tip.length() + next.tip.length()) / 2 + Math.abs(was.tip.length() - next.tip.length()) + was.extra, fast = far / (ms - was.ms) * 1000;
        const ms1 = ms - was.ms; next.goes.subVectors(next.tip, was.tip).divideScalar(ms1).lerp(was.goes, 0.35); next.goesLow.subVectors(next.low, was.low).divideScalar(ms1).lerp(was.goesLow, 0.35);
        // Once the arc is over, only a blade that sets off again begins another. Until then nothing it does on its way back leaves fire.
        const burnt = was.much > 0.05, over = burnt && was.may === 0, least = over ? Math.min(was.least, fast) : 0, again = over && fast > Math.max(BLAZE.slow, least * 1.6);
        next.peak = again || !burnt ? fast : Math.max(was.peak, fast); // Drawing back can be faster than the blow, but it leaves no fire.
        next.least = again ? 0 : over ? least : fast;
        next.may = again || next.peak < BLAZE.slow ? 1 : over ? 0 : Math.min(burnt ? was.may : 1, clamp((fast / next.peak - OVER) / (SLOWS - OVER)));
        next.ended = next.may > 0 ? 0 : was.ended || ms;
        next.along = was.along + far; next.whole = much * how.strong * clamp((fast - BLAZE.slow) / Math.max(1, BLAZE.fast - BLAZE.slow)); next.strong = next.whole * next.may;
        if (again && ms - was.ended < HELD_UP) {
          const before = all.findLast(m => m.may > 0)!; // The last one before it was held up.
          if (before.goes.angleTo(next.goes) < 1) { next.peak = before.peak; for (let i = all.length - 1; i >= 0 && all[i]!.may < 1; i--) { const m = all[i]!; m.may = m.most = 1; m.ended = 0; m.strong = Math.max(m.strong, Math.min(before.strong, next.whole)); m.since = before.since; m.began = before.began; } was.strong = Math.max(was.strong, 0.06); }
        }
        if (was.strong > 0.05 && next.goes.dot(was.goes) >= 0) { next.since = was.since + was.tip.angleTo(next.tip) * next.strong; next.began = was.began; } // Drawing back is not yet the swing.
      }
      all.push(next);
    } else if (ms === was.ms) { was.extra += was.tip.angleTo(a.copy(to).sub(body)) * was.tip.length(); was.pivot.copy(body); was.low.copy(from).sub(body); was.tip.copy(to).sub(body); } // The clock of a blow stops at a hit, while the blade goes on for one more picture. Without this the trail would come loose from it.
    while (all.length > MOST || (all.length > 2 && all[1]!.ms < ms - lasts)) all.shift();
    const newest = all.at(-1)!; this.mesh.visible = all.length > 1 && all.some(m => m.strong > 0.01);
    if (!this.mesh.visible) { if (newest.along > 100) all.length = 0; return 0; }
    const latest = all.findLast(m => m.strong > 0.05), swing = latest?.began ?? ms, ended = newest.ended ? (ms - newest.ended) * LETS_GO : 0, far = latest?.since ?? 0, oldOf = (age: number) => Math.min(1, age < full ? FULL * age / full : FULL + (1 - FULL) * (age - full) / out), long = newest.low.distanceTo(newest.tip), first = Math.max(all[0]!.ms, ms - lasts), lick = licks * 1.45 + 0.02; let k = 0;
    for (const m of all) {
      const age = ms - m.ms, x = m.since / LONGEST, hurry = m.began < swing ? (ms - swing) * HURRIES : Math.max(0, far - m.since - BEHIND) * SOONER;
      m.old = Math.max(m.old, oldOf(age / ((0.5 + 0.5 * Math.min(1, m.since)) * (1 + BLAZE.order * x * Math.exp(1 - x))) + hurry + ended));
    }
    // How far each step is into the time and the way of the blade.
    const { times, tips, lows } = this, start = all[0]!.ms >= first || all.length < 2 ? all[0]!.along : all[0]!.along + (all[1]!.along - all[0]!.along) * clamp((first - all[0]!.ms) / (all[1]!.ms - all[0]!.ms)), whole = newest.along - start, byWay = whole > 0.01 ? BY_WAY : 0;
    const share = (m: Moment) => Math.max(0, (m.ms - first) / Math.max(1e-6, ms - first)) * (1 - byWay) + (byWay && Math.max(0, m.along - start) / whole * byWay);
    for (let i = 0; i <= STEPS; i++) {
      const s = i / STEPS; while (k < all.length - 2 && share(all[k + 1]!) < s) k++;
      const p = all[k]!, q = all[k + 1]!, s0 = share(p), t0 = Math.max(first, p.ms), t = i === STEPS ? ms : t0 + (q.ms - t0) * clamp((s - s0) / Math.max(1e-9, share(q) - s0)), u = clamp((t - p.ms) / (q.ms - p.ms)), age = Math.max(0, ms - t);
      times[i] = t - first; around(p.low, q.low, u, low); around(p.tip, q.tip, u, tip);
      // It goes on with the blade for a moment, and the air soon holds it back. So it stays closer behind a blade that is fast, and runs past one that stops.
      const on = BLAZE.carry * HELD * (1 - Math.exp(-age / HELD)); lows.set(i, low.addScaledVector(b.lerpVectors(p.goesLow, q.goesLow, u), on)); tips.set(i, tip.addScaledVector(b.lerpVectors(p.goes, q.goes, u), on));
    }
    const even = Math.min(EVEN_MOST, (ms - all[0]!.ms) / (all.length - 1) * EVEN); tips.smooth(times, even); lows.smooth(times, even); k = 0;
    for (let i = 0; i <= STEPS; i++) {
      const t = first + times[i]!; while (k < all.length - 2 && all[k + 1]!.ms < t) k++;
      const p = all[k]!, q = all[k + 1]!, u = clamp((t - p.ms) / (q.ms - p.ms)), old = p.old + (q.old - p.old) * u, strong = p.strong + (q.strong - p.strong) * u, along = p.along + (q.along - p.along) * u;
      pivot.lerpVectors(p.pivot, q.pivot, u); lows.get(i, low); tips.get(i, tip);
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
    k = 0; for (let i = 0; i <= STEPS; i++) {
      const t = first + times[i]!; while (k < all.length - 2 && all[k + 1]!.ms < t) k++;
      const p = all[k]!, q = all[k + 1]!, most = p.most + (q.most - p.most) * clamp((t - p.ms) / (q.ms - p.ms)); if (way.getW(i * 2) > most) { way.setW(i * 2, most); way.setW(i * 2 + 1, most); }
    }
    // Where fire begins or stops along the way, it runs out to a point. It would end there in a straight line as long as the blade otherwise. Its newest end stays, because it joins the fire on the blade.
    const runOut = (i: number, from: number) => { const most = way.getW(from * 2) + Math.abs(way.getX(i * 2) - way.getX(from * 2)) / (RUNS_OUT * (1 + 2 * way.getZ(i * 2))); if (way.getW(i * 2) > most) { way.setW(i * 2, most); way.setW(i * 2 + 1, most); } };
    way.setW(0, 0); way.setW(1, 0); for (let i = 1; i <= STEPS; i++) runOut(i, i - 1); for (let i = STEPS - 1; i >= 0; i--) runOut(i, i + 1);
    // A scrap that is left of a trail goes out at once. Only a longer piece still reads as the trail, and the newest one belongs to the blade.
    const burns = (i: number) => way.getW(i * 2) > 0.12 && way.getZ(i * 2) < GONE;
    for (let i = STEPS, end = -1; i >= 0; i--) {
      if (burns(i)) { if (end < 0) end = i; if (i > 0 && burns(i - 1)) continue; }
      if (end < 0) continue;
      const left = Math.abs(way.getX(end * 2) - way.getX(i * 2)), rest = end === STEPS ? 1 : clamp((left - SCRAP) / SCRAP);
      if (rest < 1) for (let j = i * 2; j <= end * 2 + 1; j++) way.setW(j, way.getW(j) * rest);
      end = -1;
    }
    let i = 0; for (const m of all) if (ms - m.ms > YOUNG && m.ms >= first) { const t = m.ms - first; while (i < STEPS - 1 && times[i + 1]! < t) i++; m.most = Math.min(m.most, way.getW(i * 2) + (way.getW(i * 2 + 2) - way.getW(i * 2)) * clamp((t - times[i]!) / Math.max(1e-6, times[i + 1]! - times[i]!))); }
    this.at.needsUpdate = this.way.needsUpdate = this.end.needsUpdate = true;
    const u = this.mesh.material.uniforms; u.uLong!.value = long * wide; u.uTorn!.value = BLAZE.torn * how.torn; u.uLicks!.value = licks; u.uEmbers!.value = BLAZE.embers * how.embers; u.uMany!.value = how.many; u.uTaper!.value = 1 / Math.max(1, how.wide); u.uFuller!.value = Math.log2(how.thick) * 0.3;
    return newest.strong;
  }
}
