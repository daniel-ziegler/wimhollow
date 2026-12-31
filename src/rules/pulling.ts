// What grows in the ground has to be pulled out of it, which takes a moment. Whatever only lies there, such as twigs and stones, is taken at once.
// The world itself knows whether it is so, so that everyone in it gets the same: it is on in every world with gear, unless a saved note says otherwise. Only the test pages save one (features/yard-try.ts).
import type { Adventure } from './adventure';
import { wildCrop } from './crops';
import { isItemId, type ItemId } from './items';
import type { Thing } from './things';

/** takes: how long one pull is, in milliseconds. late: their last steps arrive this much later. slips: whoever is further than this from where they began has let go, in tiles. */
export const PULL = { takes: 2000, late: 400, slips: 0.2 } as const;
/** Of what lies around by itself, these grow there. Everything else only lies there, and so does whatever somebody dropped. */
const ROOTED: ReadonlySet<ItemId> = new Set<ItemId>(['glowcap', 'reed', 'brook_flax', 'moon_moss', 'edelweiss']);
/** Whether it sits in the ground: wild crops, and those above. What people grow in planters is harvested as always. */
export const isRooted = (thing: Thing): boolean => wildCrop(thing) !== null || (thing.kind === 'pickup' && isItemId(thing.state.item) && ROOTED.has(thing.state.item));

const NOTE = 'pulls';
export const isPulling = (adventure: Adventure) => { const note = adventure.recall(NOTE); return typeof note === 'boolean' ? note : adventure.gear; };
/** Only for features/pulling.ts, which tells everyone. */
export const notePulling = (adventure: Adventure, on: boolean) => adventure.remember(NOTE, on);
