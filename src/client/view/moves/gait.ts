// How everyone walks, stops and dashes, since 28 December 2026. ?test=moves shows it beside the way from before.
// Walking is a cycle with weight on it: the foot in the air goes ahead, the body sinks on each step and leans over the foot that stands, and the arms go against the legs.
// Starting, stopping and landing push springs, which settle by themselves. The dash has drawn poses.
import * as THREE from 'three';
import type { Part } from '../explorer';
import { tuned } from '../../tune';
import { PIVOT } from '../../fight';
import { curve, type Point } from './poses';

interface Spring { at: number; v: number }
/** Goes after `to`. quick: in 1/seconds. firm: 1 never swings past. */
function follow(s: Spring, to: number, seconds: number, quick: number, firm: number) {
  for (let left = seconds; left > 0; left -= 0.004) { const t = Math.min(left, 0.004); s.v += ((to - s.at) * quick * quick - 2 * firm * quick * s.v) * t; s.at += s.v * t; }
  return s.at;
}

const STEP = { ahead: 6.4, side: 2.4, lift: 3.6, toes: 0.5 };
const WALK = { lean: 0.11, twist: 0.2, sway: 1.1, tip: 0.075, up: 2.4, press: 0.075 };
/** arms: how far they swing, in radians. wobble: how much of WALK's turning, swaying, tipping and bobbing is left. Tobias wanted both calm. */
export const CALM_WALK = tuned('leather_boots', 'Walking', { arms: 0.46, wobble: 0.5 }, { arms: ['How far the arms swing', 0, 1.2], wobble: ['How much the body wobbles', 0, 1.5] });
/** How hard setting off presses the body together, in lengths each second. Stopping pushes nothing: everything comes to rest in one soft movement and never swings past it, because Tobias didn't want them to rock back and forth. */
const PUSH = 1.6;
/** A run, next to walking. lean: how much further they lean. arms and reach: how much further arms and feet go. quick: how much faster the steps are. */
export const RUNS = { lean: 0.24, arms: 1, reach: 0.3, quick: 0.35 } as const;

/** A dash in poses. Everything is on top of standing or walking, and `ahead` is the way they dash. */
const DASH_KEYS = [
  { at: 28, lean: 0.4, drop: 3.6, give: 0.2, hop: 0, arms: 0.7, near: 1, far: -3, head: -0.2 },
  { at: 80, lean: 0.98, drop: 0, give: -0.2, hop: 3, arms: 1.75, near: -4, far: -9, head: -0.6 },
  { at: 165, lean: 0.86, drop: 0, give: -0.13, hop: 2.6, arms: 1.6, near: 2, far: -8, head: -0.55 },
  { at: 215, lean: 0.38, drop: 3.6, give: 0.15, hop: 0, arms: 0.5, near: 7, far: -4, head: -0.2 },
  { at: 300, lean: 0.12, drop: 1.4, give: 0.04, hop: 0, arms: 0.12, near: 4, far: -2, head: -0.05 },
  { at: 430, lean: 0, drop: 0, give: 0, hop: 0, arms: 0, near: 0, far: 0, head: 0 },
] as const;
type DashPart = Exclude<keyof (typeof DASH_KEYS)[number], 'at'>;
const DASH_PARTS: readonly DashPart[] = ['lean', 'drop', 'give', 'hop', 'arms', 'near', 'far', 'head'];
const DASH_WAYS = Object.fromEntries(DASH_PARTS.map(part => [part, DASH_KEYS.map(k => ({ at: k.at, v: k[part], stops: false }))])) as unknown as Record<DashPart, Point[]>;
/** The arms and the head come a little after the body. */
const LATE: Partial<Record<DashPart, number>> = { arms: 22, head: 14 };
/** How long a dash takes to turn into a strike, in milliseconds. */
const INTO = 170;
const OVER = DASH_KEYS.at(-1)!.at + 30;

/** So much less they lean in a dash that carries them backward, as after turning around in it: otherwise they would lie on their back in the air. */
const BACKWARD = 0.45;
const NONE = [0, 0] as const;
const leaning = new THREE.Quaternion(), across = new THREE.Vector3();
export class Gait {
  private readonly lean: Spring = { at: 0, v: 0 };
  private readonly give: Spring = { at: 0, v: 0 };
  private much = 0;
  private walked = false;
  private dashing = Infinity;

  /** Since a strike came out of the dash, in milliseconds. */
  private struck = Infinity;

  /** They run in place of a dash (Dashing.runs), and how much of that shows by now, from 0 to 1. */
  runs = false; run = 0;

  dash() { this.dashing = 0; this.struck = Infinity; }
  /** The dash turns into a strike: the body goes on into that, and nobody has to land first. */
  strikes() { if (this.dashing < OVER && this.struck === Infinity) this.struck = 0; }

  /** After the usual pose. ahead and side: the way they go, seen from the way they look. calm: how much of it a fight leaves to walking, from 0 to 1. still: how far the body keeps out of it, as an archer's does while they shoot. hop: how high a jump of their swing has them, which the feet go along with. arms: whether both hands are free. raised: how far a punch or anything else holds up the left and the right arm, from 0 to 1, which walking then leaves alone. step: how far a punch sets the left foot ahead and the right one back. */
  put({ up, parts }: { up: THREE.Group; parts: Record<Part, THREE.Group> }, { seconds, walking, stride, ahead, side, calm, still = 0, hop = 0, arms, raised = NONE, step = 0 }: { seconds: number; walking: boolean; stride: number; ahead: number; side: number; calm: number; still?: number; hop?: number; arms: boolean; raised?: readonly [number, number]; step?: number }) {
    calm *= 1 - still;
    const { wobble } = CALM_WALK, wobbles = wobble * calm;
    this.dashing += seconds * 1000; this.struck += seconds * 1000;
    const gone = this.struck < 1e6 ? Math.min(1, this.struck / INTO) : 0, stays = 1 - gone * gone * (3 - 2 * gone);
    const dashes = this.dashing < OVER;
    if (walking !== this.walked) { this.walked = walking; if (!dashes && walking) this.give.v += PUSH; }
    this.much += ((walking ? 1 : 0) - this.much) * (1 - Math.exp(-seconds * (walking ? 16 : 11)));
    this.run += ((this.runs && walking ? 1 : 0) - this.run) * (1 - Math.exp(-seconds * 12));
    const lean = follow(this.lean, walking ? WALK.lean + RUNS.lean * this.run : 0, seconds, 13, 1), press = follow(this.give, 0, seconds, 24, 1);
    const d = (part: DashPart) => (dashes ? curve(DASH_WAYS[part], 0, Math.max(0, this.dashing - (LATE[part] ?? 0))) * stays : 0), air = d('hop');
    // A dash has steps of its own. The feet leave the last one within a few pictures.
    const much = this.much * (dashes ? Math.min(1, Math.max(0, 1 - this.dashing / 60, (this.dashing - 230) / (OVER - 230))) : 1) * (1 - Math.min(1, hop / 5)), swing = Math.sin(stride) * much, lift = Math.cos(stride) * much;
    [parts.left, parts.right].forEach((foot, i) => {
      const way = i ? -1 : 1, reach = d(i ? 'far' : 'near'), high = Math.max(0, lift * way);
      foot.position.x = (i ? 3.2 : -3.2) + swing * way * side * STEP.side + reach * side;
      foot.position.y = high * STEP.lift + air + hop;
      foot.position.z = swing * way * ahead * STEP.ahead * (1 + RUNS.reach * this.run) + reach * ahead + step * way;
      // The heel comes up behind and the toes come up in front.
      foot.rotation.x = -swing * way * ahead * STEP.toes * (0.4 + high) + air * 0.22 + 0.6 * Math.min(1, hop / 5);
    });
    // Between a strike and a dash, either way round, the body only leans and ducks as far as the further one of the two. Both together had it stand up and dive again within a tenth of a second, or pushed the hand into the ground. Only a strike that leans forward counts: one that leans back, such as the spin of the Silver Greatsword, would be tipped over by it.
    const leans = Math.max(0, d('lean') * (PIVOT.on ? 1 - BACKWARD * Math.max(0, -ahead) : 1) - Math.max(0, up.rotation.x) * Math.max(0, ahead)), ducks = Math.max(0, d('drop') + Math.min(0, up.position.y));
    const over = lean * (1 - still) + leans, sinks = Math.sin(stride - 0.35) ** 2 * much, give = Math.max(-0.3, Math.min(0.3, press + d('give') + (sinks - 0.45 * much) * WALK.press * wobble));
    up.position.y += air - ducks + (1 - 2 * Math.abs(Math.sin(stride))) * 0.5 * WALK.up * wobble * much - Math.abs(swing) * 1.6;
    up.position.x += lift * WALK.sway * wobbles;
    up.rotation.x += -0.07 * much * ahead; up.rotation.z += -lift * WALK.tip * wobbles - swing * 0.05;
    up.rotation.y += -swing * WALK.twist * ahead * wobbles;
    // The whole of it leans the way they go, whichever way they look. Leaning forward and to the side one after the other would throw the body around while it turns.
    const goes = Math.hypot(ahead, side); if (goes > 0.01) up.quaternion.premultiply(leaning.setFromAxisAngle(across.set(ahead / goes, 0, -side / goes), over * goes));
    const wide = 1 / Math.sqrt(1 - give); up.scale.x *= wide; up.scale.y *= 1 - give; up.scale.z *= wide;
    if (arms) for (const [arm, way, held] of [[parts.armL, 1, raised[0]], [parts.armR, -1, raised[1]]] as const) {
      // Against the legs, a little behind them, and out to the sides as they catch themselves.
      const back = d('arms'), late = Math.sin(stride - 0.5) * much;
      arm.rotation.x += (late * way * ahead * CALM_WALK.arms * (1 + RUNS.arms * this.run) + back - press * 0.8 - arm.rotation.x) * (1 - held);
      arm.rotation.z += (-way * (0.07 * much + Math.max(0, -back) * 0.5 + Math.abs(press) * 1.4) - arm.rotation.z) * (1 - held);
    }
    parts.head.rotation.x += -over * 0.45 + d('head') - press * 0.7; parts.head.rotation.y += swing * WALK.twist * ahead * wobbles * 0.8; parts.head.rotation.z += lift * WALK.tip * 0.7 * wobbles;
  }
}
/** Who walks this way, by their number. */
export const gaits = new Map<number, Gait>();
/** on: off only to compare it with the way from before. */
export const GAITS = { on: true };
/** Gives everyone who is here a walk of their own, and forgets those who left. */
export function walkAll(people: ReadonlyMap<number, unknown>) {
  if (!GAITS.on) return;
  for (const id of people.keys()) if (!gaits.has(id)) gaits.set(id, new Gait());
  for (const id of gaits.keys()) if (!people.has(id)) gaits.delete(id);
}
