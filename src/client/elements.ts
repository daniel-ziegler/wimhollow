// What this browser knows about elements, in worlds with gear: what each blade is made of, and what each enemy goes through.
// view/features/elements.ts keeps it up to date. The fight and the enemies look things up here.
import type { Blade, Game, More } from './game';
import type { Element, Stuff } from './pack/look';
import type { Element as PatchElement } from '../rules/patchwork';
import type { WeaponName } from '../rules/features/combat';
import type { Effects } from './pack/fx';
import type { Wears } from './pack/worn';
import type { Stance } from './view/features/combat';
import { carry, keeps } from './others';

/** What an enemy goes through because of an element, by this browser's clock. A stun is a state of its own. */
export interface Ail { /** A small shock, which stops nothing. */ twitch: number; /** It came from somebody else, so the body stays still under it. */ still?: boolean; burn: number; burnt: number }

const lifes = () => keeps<(effects: Effects) => void>(carry), draws = () => keeps<{ element: Stuff; ms: number; /** Which color a hot fire has (pack/heat.ts). */ hue?: number; draw: (effects: Effects) => void }>(d => ({ ...d, draw: carry(d.draw) }));

export class Elements {
  /** All that everyone's weapon is made of. Nobody without an element is in it. */
  readonly made = new Map<number, readonly Element[]>();
  /** Every element that anything of yours puts on enemies: your weapon, your boots and the rest of your gear, and your patches. What shows on an enemy goes by these. */
  yours: readonly PatchElement[] = [];
  /** The first of them, for what can show only one. */
  readonly edges = new Map<number, Element>();
  /** Whose blade is only light. */
  readonly ethereal = new Set<number>();
  /** By the id of the enemy. */
  readonly ails = new Map<number, Ail>();
  /** What the stacks on each enemy look like on its body, by its id, or 0 for a boss. view/features/stacks.ts keeps it up to date. */
  readonly wears = new Map<number, Wears>();
  /** Lets a ring of Radiance run out from a spot, as from whoever bursts, but only to look at. many: how many stars it has. view/features/stacks.ts sets it. */
  shines: ((x: number, z: number, reach: number, many: number) => void) | null = null;
  /** How many stacks of what each enemy has, by its id, or 0 for a boss. until: when they are gone, by this browser's clock. */
  stacks: ReadonlyMap<number, { readonly has: readonly { readonly element: PatchElement; readonly many: number; readonly most: number; readonly until: number; readonly level: number; readonly gusts?: readonly number[] }[] }> = new Map();
  /** The cuts that began since the last picture, and the stance that each began in. */
  cuts: { who: number; weapon: WeaponName; move: number; from: Stance; fromBlade: Blade; /** Its own way of moving, if it has one. */ moves: ((ms: number) => { stance: Stance; blade: Blade; spin?: number; hop: number; more?: More | null }) | null }[] = [];

  /** What others want drawn with the effects of life, such as a healer's beam. It ends by itself. */
  life = lifes();
  /** The same with the effects of any element, which go on being drawn for `ms`. */
  drawn = draws();

  /** Whether this person's blows neither push nor stop an enemy. The rules say the same in combat.ts. */
  calm(who: number) { const all = this.made.get(who); return !!all?.includes('fire') || !!all?.includes('lightning') || this.ethereal.has(who); }
  /** Whether the one who hit it last strikes with lightning. Any other blow that stuns only leaves it dizzy. */
  shocks(imp: { hitBy?: number }): boolean { return !!this.made.get(imp.hitBy ?? -1)?.includes('lightning'); }
  ail(id: number): Ail { return this.ails.get(id) ?? this.ails.set(id, { twitch: -1e9, burn: -1e9, burnt: -1e9 }).get(id)!; }
  /** From now on someone's weapon is made of these. */
  turn(who: number, elements: readonly Element[]) { const [first] = elements; if (first) { this.made.set(who, elements); this.edges.set(who, first); } else { this.made.delete(who); this.edges.delete(who); } }
  /** One of all that their weapon is made of, in turns, for hits: what it breaks into shows one and the pieces that fly off the next, so that two of them are both there each time. */
  nth(who: number, n: number): Element | undefined { const all = this.made.get(who); return all?.[n % all.length]; }
  clear() { this.yours = []; this.edges.clear(); this.made.clear(); this.ethereal.clear(); this.ails.clear(); this.wears.clear(); this.cuts = []; this.life = lifes(); this.drawn = draws(); }
}

const all = new WeakMap<Game, Elements>();
export const elementsOf = (game: Game): Elements => all.get(game) ?? all.set(game, new Elements()).get(game)!;
