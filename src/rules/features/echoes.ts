// Strikes that nobody swings themselves: an echo of someone's hit, or a piece of gear that a patch uses for free. A ghost of them steps out and does it (client/view/features/echoes.ts). Only in worlds with gear.
// Whatever acts for free calls strike() and says which move, with which element, at whom, and what it does. Nothing else has to know how that looks. The blow lands when the ghost's weapon does.
import type { Adventure, Note } from '../adventure';
import type { ItemId, WearSlot } from '../items';
import { round } from '../numbers';
import type { Player } from '../world';
import type { Element } from './build';
import { isWeapon, WEAPONS } from './combat';
import type { Feature } from './feature';

/** In milliseconds. lead: from a ghost's first moment until it strikes. gap: the next one comes at least this much later, so that many go off like a ripple. most: but none waits longer than this. shows: how many ghosts one strike shows, only for trying how many look. */
export const ECHO = { lead: 230, gap: 75, most: 450, shows: 1 };

/** What the browser hears. x, z, dir: where they stood and which way it goes. to: whom it is for. slot: which piece it uses, and move: which of its moves. wait: until it begins. beside: it stays at their side and goes the same way. */
export interface EchoNews { by: number; x: number; z: number; dir: number; to: { x: number; z: number } | null; item: ItemId; slot: WearSlot; move: number; element: Element | null; wait: number; lead: number; beside?: true }
export interface Strike { item: ItemId; slot: WearSlot; /** Without one, the moves of a combo take turns. */ move?: number; element: Element | null; dir: number; to: { x: number; z: number } | null; /** It stays at their side and goes the same way, instead of around whom it strikes. */ beside?: true }

interface World { due: { at: number; player: Player; run: () => void }[]; people: Map<Player, { free: number; turn: number }> }
const worlds = new WeakMap<Adventure, World>();
const worldOf = (adventure: Adventure): World => worlds.get(adventure) ?? worlds.set(adventure, { due: [], people: new Map() }).get(adventure)!;

/** A ghost of someone does this. run: what it does, once its weapon is there. */
export function strike(adventure: Adventure, player: Player, { item, slot, move, element, dir, to, beside }: Strike, run: () => void) {
  const { due, people } = worldOf(adventure), { now } = adventure, mine = people.get(player) ?? people.set(player, { free: 0, turn: 0 }).get(player)!;
  const show = () => {
    const at = Math.min(Math.max(now, mine.free), now + ECHO.most), wait = at - now;
    mine.free = at + ECHO.gap;
    adventure.news('echoes', { by: player.id, x: round(player.x), z: round(player.z), dir: round(dir), to: to && { x: round(to.x), z: round(to.z) }, item, slot, move: move ?? (isWeapon(item) ? mine.turn++ % WEAPONS[item].moves.length : 0), element, wait: Math.round(wait), lead: ECHO.lead, ...(beside && { beside }) } satisfies EchoNews as unknown as Note);
    return wait;
  };
  due.push({ at: now + show() + ECHO.lead, player, run });
  for (let more = 1; more < ECHO.shows; more++) show();
}

export const echoes: Feature = {
  gear: true,
  left(adventure, player) { const world = worldOf(adventure); world.people.delete(player); world.due = world.due.filter(d => d.player !== player); },
  step(adventure) {
    const world = worldOf(adventure);
    if (!world.due.length) return;
    const now = world.due.filter(d => d.at <= adventure.now);
    world.due = world.due.filter(d => d.at > adventure.now);
    for (const { run } of now) run();
  },
};
