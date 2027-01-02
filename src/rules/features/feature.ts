import type { Adventure } from '../adventure';
import type { PuzzleBoard } from '../attempts';
import type { ItemId } from '../items';
import type { Thing, ThingKind, ThingState } from '../things';
import type { Player } from '../world';

/**
 * One feature's rules. They run on the server, or in the page with &alone. Leave out what you don't need.
 * Change the world only through the Adventure: it saves and tells everyone by itself.
 */
export interface Feature {
  /** Runs each time the world starts, before anyone is in it. Things are saved, so add yours only if they aren't there yet. */
  open?(adventure: Adventure): void;
  /** Runs 20 times a second while anyone plays. Keep it quick. */
  step?(adventure: Adventure): void;
  /** Someone arrived. Send them your news here, such as where the enemies are. */
  joined?(adventure: Adventure, player: Player): void;
  left?(adventure: Adventure, player: Player): void;
  /** How one of your things is for this person, where that isn't the same for everyone. Their browser gets this in place of its state. Call `adventure.show` when it changes. */
  seen?: { readonly [K in ThingKind]?: (adventure: Adventure, player: Player, thing: Thing) => ThingState };
  /** Someone pressed Use on anything. Return true if it takes a while first, and call `adventure.useNow` once it is time. */
  before?(adventure: Adventure, player: Player, thing: Thing): boolean;
  /** Someone pressed Use on one of your things. They are close enough, and its use() in things.ts gave a word. */
  use?: { readonly [K in ThingKind]?: (adventure: Adventure, player: Player, thing: Thing) => void };
  /** Someone just used a thing, whoever it belongs to, and that is done. For what only listens, such as XP. */
  used?(adventure: Adventure, player: Player, thing: Thing): void;
  /** Someone used an item from their bag on the ground. They have one and are close enough. Taking it is up to you. way: how they rotated it, in eighths of a turn, for those in `ROTATES` (placing.ts). */
  useItem?: { readonly [I in ItemId]?: (adventure: Adventure, player: Player, spot: { x: number; z: number }, way?: number) => void };
  /** Your own message from the browser, for anything that Use can't say. It can hold anything at all, so check every field. */
  ask?(adventure: Adventure, player: Player, ask: Readonly<Record<string, unknown>>): void;
  /** Someone's message to any feature was just dealt with. For what only listens, such as tips. It can hold anything at all. */
  asked?(adventure: Adventure, player: Player, feature: string, ask: Readonly<Record<string, unknown>>): void;
  /** For a puzzle: its boards that are open and not solved, so that attempts at them are written down, see attempts.ts. */
  boards?(adventure: Adventure): PuzzleBoard[];
  /** Only in test worlds. */
  testing?: true;
  /** Only in worlds with gear, see ADVENTURES in lands.ts. */
  gear?: true;
}
