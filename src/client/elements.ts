// What this browser knows about elements, in worlds with gear: what each blade is made of, and what each enemy goes through.
// view/features/elements.ts keeps it up to date. The fight and the enemies look things up here.
import type { Blade, Game, More } from './game';
import type { Element } from './pack/look';
import type { WeaponName } from '../rules/features/combat';
import type { Effects } from './pack/fx';
import type { Stance } from './view/features/combat';

/** What an enemy goes through because of an element, by this browser's clock. A stun is a state of its own. */
export interface Ail { /** A small shock, which stops nothing. */ twitch: number; burn: number; burnt: number }

export class Elements {
  /** What everyone's weapon is made of. Nobody without an element is in it. */
  readonly edges = new Map<number, Element>();
  /** Whose blade is only light. */
  readonly ethereal = new Set<number>();
  /** By the id of the enemy. */
  readonly ails = new Map<number, Ail>();
  /** The cuts that began since the last picture, and the stance that each began in. */
  cuts: { who: number; weapon: WeaponName; move: number; from: Stance; fromBlade: Blade; /** Its own way of moving, if it has one. */ moves: ((ms: number) => { stance: Stance; blade: Blade; spin?: number; hop: number; more?: More | null }) | null }[] = [];

  /** What others want drawn with the effects of life, such as a healer's beam. It ends by itself. */
  life: ((effects: Effects) => void)[] = [];
  /** The same with the effects of any element, which go on being drawn for `ms`. */
  drawn: { element: Element; ms: number; draw: (effects: Effects) => void }[] = [];
  /** Enemies that a whirl holds up in the air. */
  readonly lifts = new Map<number, { from: number; ms: number; high: number }>();
  /** How high over the ground an enemy is because of that. */
  lifted(id: number, now: number): number { const l = this.lifts.get(id), q = l ? (now - l.from) / l.ms : 1; return l && q > 0 && q < 1 ? l.high * Math.sin(Math.PI * q ** 0.7) : 0; }

  /** Whether this person's blows neither push nor stop an enemy. The rules say the same in combat.ts. */
  calm(who: number) { const e = this.edges.get(who); return e === 'fire' || e === 'lightning' || this.ethereal.has(who); }
  /** Whether the one who hit it last strikes with lightning. Any other blow that stuns only leaves it dizzy. */
  shocks(imp: { hitBy?: number }): boolean { return this.edges.get(imp.hitBy ?? -1) === 'lightning'; }
  ail(id: number): Ail { return this.ails.get(id) ?? this.ails.set(id, { twitch: -1e9, burn: -1e9, burnt: -1e9 }).get(id)!; }
  clear() { this.edges.clear(); this.ethereal.clear(); this.ails.clear(); this.cuts = []; this.life = []; this.drawn = []; this.lifts.clear(); }
}

const all = new WeakMap<Game, Elements>();
export const elementsOf = (game: Game): Elements => all.get(game) ?? all.set(game, new Elements()).get(game)!;
