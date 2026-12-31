// What makes one kind of enemy different from another. Each kind has a file of its own here, and a line in index.ts.
// imps.ts runs them all: it lets them grow, wander, chase, wind up, pounce, rest, get hurt and die by these numbers.
import type { Adventure } from '../../adventure';
import type { Player } from '../../world';
import type { Imp, ImpState } from '../imps';
import type { Power } from './ranks';
import type { Throw } from './thrown';

type Spot = { x: number; z: number };

/** One hit. far: with something thrown, such as fire. */
/** soft: it only makes the enemy flinch, see Blow in combat.ts. */
export interface Hit { readonly damage: number; readonly push: number; readonly far: boolean; readonly soft?: boolean; /** The beam of a staff, which stops no attack. */ readonly light?: 'light' | 'last' | undefined }
/** The last blow of a combo, fire, or another enemy that flies into it. */
export const isHeavy = ({ push, far }: Hit) => far || push >= 2;

/** Whether someone stands in the fan of ground that a swing goes over: `far` out from `from`, and `arc` to each side of a direction. */
export function inFan(from: Spot, dir: number, { far, arc }: { far: number; arc: number }, p: Spot): boolean {
  const dx = p.x - from.x, dz = p.z - from.z, off = Math.atan2(dx, dz) - dir;
  return Math.hypot(dx, dz) < far && Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) < arc;
}

/** Where a kind makes its homes, and how many live together in one. */
export interface Habit {
  /** How common its homes are, next to those of the other kinds there. */
  share: number;
  /** How often one, two, three and so on live together, next to each other. [1] is always alone. */
  group: readonly number[];
  /** At least this far from where people start. */
  nearest: number;
  /** Closer to the start than this, no more than two live together. */
  few?: number;
  /** At least this far from the next home of its own kind. */
  alone?: number;
  /** Only in open meadows, away from deep woods. */
  glade?: boolean;
  /** Only by the water. */
  shore?: boolean;
  /** Kinds that never live within DENS.shuns of it, because together they would be too much. */
  shuns?: readonly string[];
}

/** Distances are in tiles, times in milliseconds, speeds in tiles per second. */
export interface Kind {
  /** For messages: "imp", "imps" and "An imp". */
  one: string; many: string; some: string;
  /** radius: how much room it takes. target: how wide it is for weapons, which is more, so that a near miss still hits. */
  /** hp and damage: more for the Hollow's kinds in worlds with gear, see strength.ts. */
  hp: number; radius: number; target: number; speed: number; stroll: number;
  /** How near someone may come before it goes for them by itself. 0: it leaves people alone until one hits it. */
  sight: number;
  /** It goes for them until they are this far away or knocked out. */
  lose: number;
  /** How far from its home people can be before it gives up, see LEASH in imps.ts. */
  roam: number;
  sprout: number;
  /** What its step on the ladder makes of it, see ranks.ts. Only in what `kindOf` gives for one above a Grunt, and never in a kind's own file. */
  power?: Power;
  /** So many times the health on top of that, see dread.ts. */
  sturdy?: number;
  /** So many times as much harm by every blow (dread.ts). */
  fierce?: number;
  /** What one blow takes at most, if not MOST_BLOW (strength.ts). */
  heavy?: number | undefined;
  /** Within `range` it winds up for `wind` and stops turning for the last `lock` of that. Then it jumps `leap` tiles in `pounce`, and rests for `tired`. */
  range: number; wind: number; lock: number; pounce: number; leap: number; tired: number;
  /** How near a jump has to pass to hurt someone, and what it takes from their health. */
  bite: number; damage: number;
  hurt: number; dead: number;
  /**
   * This many hits in a row make it mad, from one person or several: it is thrown back, shakes that off, and attacks. Hits
   * still hurt it then, but nothing stops it until it has attacked. So nobody can keep it from doing anything by hitting it
   * again and again. 2 for everyone, or Infinity for a kind that has its own answer to that.
   */
  temper: number; madPush: number; killPush: number;
  /** While it rests is the time to hit it, so no tier makes that shorter. */
  opens?: true;
  /** The state that begins its attack once it is mad. Usually `wind`. */
  strikesBack?: ImpState;
  /** A hit doesn't turn it around at once to whoever dealt it. */
  keepsLooking?: boolean;
  /** In these states lightning hurts it as ever but doesn't stun it. What people stun it with on purpose still does. */
  finishes?: ReadonlySet<ImpState>;
  /** How many of its kind may attack the same person at once. */
  together: number;
  /** Whether people who beat it can get a thistle tuft. */
  tufts: boolean;
  /** It walks over walls, doors and fences, but not through trees or water. */
  overWalls?: boolean;
  /** For one that is wider than people: how far its middle stays from walls, trees and everything else, as they are drawn. */
  room?: number;
  /** How it lives in the forest, see dens.ts. null: only where something calls it. */
  forest: Habit | null;
  /** The same for the Mushroom Hollow, wherever the land has one. */
  hollow?: Habit;
  /** The same for the mountain. Only worlds with gear have anyone living there. */
  mountain?: Habit;
  /** One whose home is in the Hollow never leaves it, and gives up on people who do. */
  staysInHollow?: boolean;
  /** For one that is made of parts: what it begins with. Its drawing gets this number, and it may change. */
  form?: number;
  /** What else is different about one of this rank, besides what its step makes of the numbers. */
  ofRank?(rank: number): Partial<Kind>;
  /** Its health when nothing has hurt it, for one whose parts can be gone. Otherwise `hp`. */
  full?(imp: { readonly form: number }): number;
  /** How large it is in this form, next to its `radius` and `target`, for one that grows or has small parts. */
  bodyOf?(form: number): number;
  /** A part that it only called up: it brings nothing, and doesn't have to be beaten too. Such a part goes by itself once the rest is beaten. */
  extra?(imp: { readonly form: number }): boolean;
  /** Whether it is out of reach even for what harms without a blow, such as a burn. */
  covered?(imp: Imp): boolean;
  /** Whether hits don't stop it just now. */
  steady?(imp: Imp): boolean;
  /**
   * Behavior of its own. Called on every step while it isn't growing, hurt or dead. Return true when it has done its step,
   * or false to let it do what every kind does in this state. So a kind can change one state and leave the rest.
   */
  think?(imp: Imp, step: KindStep): boolean;
  /** Calls think() while it is hurt too, for one that can do something about being hit again and again. */
  thinksHurt?: boolean;
  /** Someone hit it, `angle` is the way they hit it, and it lives. Return the state it goes to, true to go on with what it was doing, or null for what every kind does: it is thrown back and goes to `hurt`. gear: whether the world has gear. full: its health when nothing has hurt it. */
  struck?(imp: Imp, angle: number, was: ImpState, blow: Hit, gear: boolean, full: number): ImpState | true | null;
  /** For one that every hit throws just as far, whatever it was doing: how far this one does, or null for a hit that doesn't. The browser asks too, so it may look only at the hit. See thrown.ts. */
  thrown?(hit: Pick<Hit, 'push' | 'soft'>): Throw | null;
  /** How much of a hit it feels, for one with something that protects it. 0 when the hit bounces off. The browser asks too, so it may look only at what is in `imp`. */
  takes?(imp: { readonly state: ImpState; readonly form: number; readonly facing: number }, angle: number, hit: Hit): number;
}

/** What a kind's think() can see and do. */
export interface KindStep {
  readonly adventure: Adventure;
  /** Milliseconds since it entered its state, a little faster or slower with its tier, see paceOf in index.ts. */
  readonly t: number;
  /** Who it goes for. null: nobody, or they got away. */
  readonly who: Player | null;
  /** What it was sent to, such as a plant in a raid. */
  readonly goal: Spot | null;
  /** Whether someone looks its way: where they walk, or where they just punched. */
  faces(player: Player): boolean;
  /** The browsers draw it by its state, so use the ones there are: `wind` before an attack, `pounce` for the attack, `tired` after it. A new one goes at the end of IMP_STATES. */
  set(state: ImpState): void;
  /** How fast this one is next to others of its kind. `go` counts it already, so this is only for what sets vx and vz itself. */
  readonly quick: number;
  /** Its health when nothing has hurt it, with its tier and everything. */
  readonly full: number;
  /** How big it is next to others of its kind, for an attack that reaches further then. */
  readonly size: number;
  /** How much further its attacks reach and how much faster they come than others of its kind, with its tier. `t` counts the faster wind-up already, so `haste` is only for what has a time of its own. */
  readonly reach: number; readonly haste: number;
  /** Speeds up towards an angle, or slows down. It is moved after think(). */
  go(speed: number, angle: number): void;
  slow(rate: number): void;
  turn(angle: number, rate: number): void;
  to(at: Spot): number;
  far(at: Spot): number;
  /** Whether it may hurt someone: not while they are knocked out, just hurt, or at a fence puzzle. */
  may(player: Player): boolean;
  /** Whether their blow has landed on their screen already, and only the news of it is still on its way here. Then it counts before a touch. */
  strikes(player: Player): boolean;
  /** Whether someone is still where it goes after people, and not too far from its home. */
  keeps(player: Player): boolean;
  /** Whether no wall or tree stands between them. */
  sees(at: Spot): boolean;
  /** What a blow of this one takes that does this much by the numbers of its kind. hurt() counts it already, so this is for what flies, or comes up later. */
  blow(damage: number): number;
  /** Takes health from someone and pushes them away from it. Some take more than the number here, see strength.ts. Returns false if they are safe just now. */
  hurt(player: Player, damage: number, push?: number): boolean;
  /** The other living parts of this one, see split(). */
  readonly kin: readonly Imp[];
  /** Makes a part of it an enemy of its own, thrown out where it stands: it begins in `tumble`. Counts as the same one when a new one may grow. */
  split(form: number): Imp | null;
  /** Takes this one away without a drop, because another part took it in. */
  leave(): void;
  /** Every other enemy, also dead ones. */
  readonly others: Iterable<Imp>;
  /** How wide another one is for weapons. */
  wide(other: Imp): number;
  /** Hits another enemy, as a blow from whoever it goes for. Nothing happens when nobody is there to have done it. */
  bowl(other: Imp, damage: number, push: number, angle: number): void;
  /** Stuns it, or this one itself, for a moment and without harm. A longer stun goes on, and this one doesn't keep the next real one away. */
  daze(other: Imp, ms: number): void;
}
/** A mad one winds up in this part of its usual time. */
export const QUICK = 0.7;
