// What the figures of the bosses after the Wartlock share: parts that light up when hit, and red where something hides them.
import * as THREE from 'three';
import type { Wears } from '../../pack/worn';
import type { Core } from './cores';
import type { Crown } from './boss-stunned';
import { fuse } from '../fused';
import { Batch } from '../ink';
import { tube as bent, v, type P } from '../model';
import { BOSS_LINE, BossLight } from './lit';
import { bare, part, put } from '../shapes';
import { ease } from '../../../rules/numbers';
import { Settle } from '../settle';

export { v, type P };
export const ball = (wide = 20, high = 14) => new THREE.SphereGeometry(1, wide, high);
export const blob = (at: P, size: P, color: number, turn: P = [0, 0, 0]) => part(put(ball(), at, turn, size), color);
/** A round bar between two points. */
export function bar(a: P, b: P, from: number, to: number, color: number, sides = 10) {
  const way = v(b).sub(v(a)), shape = new THREE.CylinderGeometry(to, from, way.length(), sides);
  shape.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.clone().normalize()));
  return part(shape, color, ...v(a).addScaledVector(way, 0.5).toArray());
}
/** A tube through points, as thick as `thick` says along the way. */
export const tube = (points: readonly P[], thick: (t: number) => number, color: number, rows = 24, sides = 10) => part(bent(points, thick, rows, sides), color);
/** A thin line on a surface, for a mouth. */
export const stroke = (points: readonly P[], thick: number, color: number) => bare(tube(points, t => thick * Math.sin(Math.PI * (0.08 + 0.84 * t)) ** 0.6, color, 16, 6));

export const lerp = THREE.MathUtils.lerp;
/** 0 before `from`, 1 after `to`. */
export const over = (t: number, from: number, to: number) => ease((t - from) / (to - from));

/** Follows a number like something on a spring: late at first, and then a little too far. */
export class Springy {
  speed = 0;
  constructor(public at = 0, private readonly stiff = 130, private readonly damp = 9) {}
  to(goal: number, seconds: number) { for (let left = Math.min(seconds, 0.1); left > 0; left -= 0.016) { const s = Math.min(left, 0.016); this.speed += ((goal - this.at) * this.stiff - this.speed * this.damp) * s; this.at += this.speed * s; } return this.at; }
}

/** Joins one move to the next. When `key` changes, all numbers go on from where they are, as fast as they were going, and meet the new move soon after. */
export class Joined {
  private key = ''; private shown: number[] | null = null; private readonly pace: number[] = []; private readonly off: number[] = []; private readonly drift: number[] = [];
  /** `quick`: how soon they meet, about 3 / quick seconds. `angle`: which number is an angle, for which a whole turn is nothing. */
  to(key: string, goal: readonly number[], seconds: number, quick: number, angle = -1): number[] {
    const { off, drift, pace, shown } = this;
    if (!shown) { this.key = key; for (let i = 0; i < goal.length; i++) off[i] = drift[i] = pace[i] = 0; return this.shown = [...goal]; }
    if (key !== this.key) {
      this.key = key;
      goal.forEach((g, i) => { const d = shown[i]! - g; off[i] = i === angle ? Math.atan2(Math.sin(d), Math.cos(d)) : d; drift[i] = Math.max(-6, Math.min(6, pace[i]!)); });
    }
    const fade = Math.exp(-quick * seconds);
    return this.shown = goal.map((g, i) => {
      const c = drift[i]! + quick * off[i]!;
      off[i] = (off[i]! + c * seconds) * fade; drift[i] = (drift[i]! - quick * c * seconds) * fade;
      const at = g + off[i]!; if (seconds > 0.001) pace[i] = i === angle ? 0 : (at - shown[i]!) / seconds;
      return at;
    });
  }
}

/** Faster than this, in tiles a second, nobody runs on their legs. */
const RUNS = 9;
/** Most of the way from one move into the next takes so long, in milliseconds. */
const SETTLES = 34;

export abstract class BossFigure {
  /** Put it where the boss is. */
  readonly group = new THREE.Group();
  /** Everything that moves with the body. */
  protected readonly whole = new THREE.Group();
  private readonly light = new BossLight();
  protected readonly joined = new Joined();
  /** How much a blow still shakes it. */
  protected jolt = 0; protected time = 0; protected stride = 0; protected going = 0; /** How fast it goes, in tiles a second. */ protected pace = 0;
  /** How fast it turns, softened: more than 0 to its left. And how high it is in the air, from 0 to 1 and back, and how much of the way is behind it. */
  /** Which side its swing begins on, 1 or -1. Each goes the other way from the last. */
  protected swings = 1; private swung = { act: '', age: 0 };
  /** The leap that it is in. */
  private leap: { act: string; air: [number, number]; age: number } | null = null;
  protected turning = 0; protected high = 0; protected flown = 0;
  private looked = 0;
  private settle: Settle | null = null;
  /** Where arrows and knives stick. */
  abstract readonly core: Core;
  /** Where stars go around while it is stunned. */
  abstract readonly crown: Crown;
  constructor() { this.group.add(this.whole); }

  protected joint(to: THREE.Object3D, at: P = [0, 0, 0]) { const g = new THREE.Group(); g.position.set(...at); to.add(g); return g; }
  protected add(to: THREE.Object3D, shape: THREE.BufferGeometry, bright = false) {
    const all = new THREE.Group();
    if (bright) { const b = new Batch(shape, true, BOSS_LINE); b.place([new THREE.Matrix4()]); all.add(b.group); }
    else this.light.add(all, shape);
    to.add(all);
    return all;
  }
  /** A part of see-through light. The caller adds its paint, see spirit-light.ts. */
  protected addClear(to: THREE.Object3D, shape: THREE.BufferGeometry) { this.light.add(to, shape, true); }
  /** Draws all of its parts at once. Call it when they are all there. */
  fuse() { fuse(this.group); return this; }
  /** Without any red: asleep, or beaten. */
  protected calm(on: boolean) { this.light.shows(!on); }
  /** A blow landed. strong: 1 for most. bright: how white it gets. */
  hurt(strong: number, bright: number, /** Not for the blows of others, see others.ts. */ jolts = true) { if (jolts) this.jolt = strong; this.light.hurt(strong, bright); }
  /** Goes on while the picture holds still. */
  shine(ms: number) { this.light.shine(ms); }
  /** The paint that lights it up when it is hit. */
  get flash() { return this.light.flash; }
  /** How white the last blow still makes it, for what has a paint of its own. */
  protected get white() { return this.light.white; }
  /** What elements leave on it. */
  wears(what: Wears | undefined, now: number) { this.light.worn.frame(what, this.group.rotation.y, now); }
  pose(act: string, age: number, moved: number, seconds: number, more: Record<string, unknown>) {
    // A leap or a dash is no walk: nobody takes steps in the air, and legs that went along with it would shake the whole body ten times a second.
    const pace = seconds > 0 ? moved / seconds : 0, leaps = !!more.air || pace > RUNS;
    this.time += seconds; this.stride += Math.min(moved, RUNS * seconds) * 2.6 * (leaps ? 0.3 : 1);
    if (seconds > 0) this.going += ((leaps ? 0 : Math.min(1, pace / 1.1)) - this.going) * Math.min(1, seconds * (leaps ? 16 : 8));
    if (seconds > 0) this.pace += ((leaps ? 0 : pace) - this.pace) * Math.min(1, seconds * 10);
    this.jolt *= Math.exp(-seconds * 8);
    const turn = this.group.rotation.y - this.looked; this.looked = this.group.rotation.y;
    if (seconds > 0) this.turning += (Math.max(-4, Math.min(4, Math.atan2(Math.sin(turn), Math.cos(turn)) / seconds)) - this.turning) * Math.min(1, seconds * 7);
    // News of the landing can be here a little before the move has come to it. Until then it is still in the air, or it would stand up straight for a few pictures in between.
    const told = more.air as [number, number] | null | undefined, last = this.leap;
    this.leap = told ? { act, air: told, age } : last && last.act === act && age >= last.age && age < last.air[1] ? { ...last, age } : null;
    const air = this.leap?.air;
    this.flown = air ? Math.min(1, Math.max(0, (age - air[0]) / (air[1] - air[0]))) : 0; this.high = 4 * this.flown * (1 - this.flown);
    if (act === 'swing' && (this.swung.act !== 'swing' || age < this.swung.age - 0.2)) this.swings = -this.swings;
    this.swung.act = act; this.swung.age = age;
    // Stunned or beaten in the middle of a blow, it would otherwise lie there from one picture to the next.
    (this.settle ??= new Settle(this.group, false)).pose(act, age * 1000, SETTLES, seconds, () => { this.move(act, age, seconds, more); });
  }
  /** Whether its last swing went to the other side. */
  get swungBack() { return this.swings < 0; }
  protected abstract move(act: string, age: number, seconds: number, more: Record<string, unknown>): void;
}
