// What keeps the Pandragon from moving like a puppet, whatever it does: its paws stay where they stand on the ground until it takes a step, its tail trails behind
// its body, and its back and its head swing a little past where they stop. Its poses say where it wants to be, and this says how something so heavy gets there.
import * as THREE from 'three';
import { clamp, ease } from '../../../rules/numbers';

/** No longer than this at once, in seconds, so that it comes out alike however many pictures a second there are. */
const STEP = 1 / 240;
const within = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const inSteps = (seconds: number, go: (s: number) => void) => { for (let left = Math.min(seconds, 0.1); left > 1e-5; left -= STEP) go(Math.min(left, STEP)); };

/** Numbers that go after others as something heavy does. fast: how many times a second it would swing. firm: below 1 it goes too far and comes back. ahead: how much it already goes along with how fast its goal moves, so 1 is hardly late. */
export class Heavy {
  private at: number[] | null = null; private readonly speed: number[] = []; private was: number[] = [];
  constructor(private readonly fast: number, private readonly firm: number, private readonly ahead: number) {}
  to(goal: readonly number[], seconds: number): readonly number[] {
    if (!this.at || this.at.length !== goal.length) { this.at = [...goal]; this.was = [...goal]; this.speed.length = 0; for (const _ of goal) this.speed.push(0); return this.at; }
    if (seconds <= 0) return this.at;
    const w = this.fast * Math.PI * 2, { at, speed, was, firm, ahead } = this;
    for (let i = 0; i < goal.length; i++) {
      const pace = (goal[i]! - was[i]!) / seconds; let g = was[i]!;
      inSteps(seconds, s => { g += pace * s; speed[i]! += (w * w * (g - at[i]!) + 2 * firm * w * (ahead * pace - speed[i]!)) * s; at[i]! += speed[i]! * s; });
      was[i] = goal[i]!;
    }
    return at;
  }
}

/** Where its middle is in the world and which way it looks. */
export interface Stand { x: number; y: number; z: number; way: number }
const out = (at: Stand, x: number, z: number): [number, number] => { const s = Math.sin(at.way), c = Math.cos(at.way); return [at.x + x * c + z * s, at.z - x * s + z * c]; };
const into = (at: Stand, x: number, z: number): [number, number] => { const s = Math.sin(at.way), c = Math.cos(at.way), dx = x - at.x, dz = z - at.z; return [dx * c - dz * s, dx * s + dz * c]; };

/** lead: how far ahead a paw comes down, as seconds of its way. most: and how far at most. lifts: how high it goes. swings: how long one step takes, when it goes slowly and when it runs. loose: how far it may be off while nobody walks, in tiles. */
const WALK = { lead: 0.2, most: 0.95, lifts: 0.7, swings: [0.3, 0.19], loose: 0.3, far: 1.5 };
interface Foot { /** How far from where the pose has it, in the world. */ x: number; z: number; stands: boolean; /** Where it is off to, and how far along, from 0 to 1. */ step: { x: number; z: number; t: number; lasts: number } | null; /** Where the pose had it, and how fast that moves. */ goal: [number, number] | null; vx: number; vz: number; waits: number; /** How high it is in its step, in tiles and from 0 to 1. */ high: number; up: number }

/** Its four paws. One that stands stays there, whichever way the body goes or turns, until it is too far off and takes a step. */
export class Paws {
  private readonly feet: Foot[] = [0, 1, 2, 3].map(() => ({ x: 0, z: 0, stands: false, step: null, goal: null, vx: 0, vz: 0, waits: 0, high: 0, up: 0 }));
  /** How high each is in its step, from 0 to 1, for what the body does along with it. */
  readonly up = [0, 0, 0, 0];
  /** How many came down since the last picture. */
  landed = 0;
  /** goals: where the pose has each paw, seen from `at`. grounded: whether it stands there. Gives back where each is instead, and how much higher. */
  to(at: Stand, goals: readonly (readonly [number, number])[], grounded: readonly boolean[], seconds: number): [number, number, number][] {
    this.landed = 0;
    const { feet, up } = this, now = goals.map(([x, z]) => out(at, x, z));
    feet.forEach((f, i) => {
      const [x, z] = now[i]!, was = f.goal; f.goal = [x, z]; if (!was || seconds <= 0) return;
      const dx = x - was[0], dz = z - was[1], k = 1 - Math.exp(-seconds * 14), far = Math.hypot(dx, dz);
      // Far too fast for steps: it leaps, or it was put somewhere else.
      if (far / seconds > 14 || far > 2) { f.stands = false; f.step = null; }
      f.vx += (within(dx / seconds, -7, 7) - f.vx) * k; f.vz += (within(dz / seconds, -7, 7) - f.vz) * k;
      if (!grounded[i]) { f.stands = false; f.step = null; }
      if (f.stands) { f.x -= dx; f.z -= dz; }
      else if (!f.step) { const left = Math.exp(-seconds * 16); f.x *= left; f.z *= left; if (grounded[i] && far / seconds < 9) f.stands = true; }
    });
    // Whichever is furthest off goes first. The two across from each other go nearly together, and the others wait.
    const wants = feet.map((f, i) => { const pace = Math.hypot(f.vx, f.vz), lead = Math.min(WALK.most, pace * WALK.lead), off = Math.hypot(f.x, f.z); return { f, i, pace, off, by: off / Math.max(WALK.loose, lead + 0.08) }; }).filter(w => w.f.stands).sort((a, b) => b.by - a.by);
    for (const { f, i, pace, off, by } of wants) {
      f.waits = pace < 0.4 && off > 0.12 ? f.waits + seconds : 0;
      if (by < 1 && f.waits < 0.35) continue;
      const busy = feet.some((o, k) => o.step && (k !== 3 - i || o.step.t > 0.5)); if (busy && off < WALK.far) continue;
      const k = clamp((pace - 1.5) / 4); f.stands = false; f.waits = 0;
      f.step = { x: f.x, z: f.z, t: 0, lasts: WALK.swings[0]! + (WALK.swings[1]! - WALK.swings[0]!) * k };
    }
    return feet.map((f, i) => {
      // A step that is broken off comes down softly.
      const falls = Math.exp(-seconds * 18); let high = f.high * falls, lifts = f.up * falls;
      if (f.step) {
        const { step } = f, pace = Math.hypot(f.vx, f.vz), lead = pace > 0.4 ? Math.min(WALK.most, pace * WALK.lead) / pace : 0; step.t = Math.min(1, step.t + seconds / step.lasts);
        const t = ease(step.t); f.x = step.x + (f.vx * lead - step.x) * t; f.z = step.z + (f.vz * lead - step.z) * t;
        lifts = Math.sin(Math.PI * ease(step.t)) ** 1.2; high = WALK.lifts * lifts * clamp(0.45 + Math.hypot(step.x, step.z) / 2);
        if (step.t >= 1) { f.step = null; f.stands = true; this.landed++; }
      } else { const off = Math.hypot(f.x, f.z); if (off > WALK.far + 0.2) { const k = 1 + ((WALK.far + 0.2) / off - 1) * (1 - Math.exp(-seconds * 20)); f.x *= k; f.z *= k; } }
      f.high = high; f.up = up[i] = lifts;
      const [x, z] = now[i]!; return [...into(at, x + f.x, z + f.z), high] as [number, number, number];
    });
  }
}

/** Its tail. Each spot of it goes after where the pose has it, the further back the later, and it is as heavy as it looks: it comes along with a turn or a jump only after the body, and swings out after it. */
export class Trail {
  private readonly at: THREE.Vector3[] = []; private readonly speed: THREE.Vector3[] = []; private readonly goals: THREE.Vector3[] = [];
  /** How much of it shows, from 0 to 1. */
  private share = 0;
  private readonly goal = new THREE.Vector3(); private readonly way = new THREE.Vector3(); private readonly pull = new THREE.Vector3();
  /** points: x, y and z of each spot, seen from `at`. They are changed from `first` on. stiff: 1 as usual, and more for a blow, which has to be on time. */
  to(at: Stand, points: number[], first: number, many: number, seconds: number, loose: boolean, stiff: number) {
    this.share = clamp(this.share + seconds * (loose ? 5 : -12));
    const { goal, way, pull, share } = this;
    for (let i = first; i < many; i++) {
      const n = i - first, k = (n + 1) / (many - first), j = i * 3, [x, z] = out(at, points[j]!, points[j + 2]!), y = at.y + points[j + 1]!;
      goal.set(x, y, z);
      const spot = this.at[n] ??= goal.clone(), speed = this.speed[n] ??= new THREE.Vector3(), was = this.goals[n] ??= goal.clone();
      if (share <= 0 || spot.distanceTo(goal) > 7 || seconds <= 0) { if (seconds > 0 || share <= 0) { spot.copy(goal); speed.set(0, 0, 0); } was.copy(goal); if (share <= 0) continue; }
      else {
        const w = (26 - 17 * k) * stiff, damp = 2 * (0.95 - 0.3 * k) * w, pace = way.copy(goal).sub(was).divideScalar(seconds), from = was.clone();
        inSteps(seconds, s => { from.addScaledVector(pace, s); pull.copy(from).sub(spot).multiplyScalar(w * w).addScaledVector(speed, -damp).addScaledVector(pace, damp * 0.35); speed.addScaledVector(pull, s); spot.addScaledVector(speed, s); });
        was.copy(goal);
      }
      // Each piece keeps its length, and none sinks deeper than the pose lays it.
      const b = (i - 1) * 3, [px, pz] = out(at, points[b]!, points[b + 2]!), py = at.y + points[b + 1]!, long = Math.hypot(points[j]! - this.before.x, points[j + 1]! - this.before.y, points[j + 2]! - this.before.z);
      way.set(spot.x - px, spot.y - py, spot.z - pz); const now = way.length(); if (n && now > 0.01) { const k = within(now, long * 0.9, long * 1.1) / now; if (k !== 1) spot.set(px + way.x * k, py + way.y * k, pz + way.z * k); }
      spot.y = Math.max(spot.y, Math.min(y, at.y + 0.95));
      this.before.set(points[j]!, points[j + 1]!, points[j + 2]!);
      const [lx, lz] = into(at, spot.x, spot.z), e = ease(share);
      points[j]! += (lx - points[j]!) * e; points[j + 1]! += (spot.y - at.y - points[j + 1]!) * e; points[j + 2]! += (lz - points[j + 2]!) * e;
    }
  }
  /** Where the pose had the spot before this one. */
  private readonly before = new THREE.Vector3();
}
