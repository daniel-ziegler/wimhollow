// The Helping Hand, a patch: the main hand that it points at also helps friends, and hits enemies less hard. What it does for a friend depends on the weapon. Staffs heal.
// These are its numbers and which weapons take it. The staffs do it themselves (features/healing.ts, cloud-staff.ts, storm-staff.ts), and the rest is in features/helping.ts.
import type { ItemId } from './items';

/** weaker: this part less damage to enemies. alone: with no friend within `near` tiles, whoever holds it gets this part of the healing, once for each combo that hits.
 * life: how many times as much a staff heals that has Life too and so could heal anyway. wide: how much further a blow or a bolt reaches for a friend, in tiles.
 * aims: a beam goes to a friend who is hurt unless an enemy is nearer to the pointer by more than this. twirl: what the last hit of the Silver Staff heals. bolt: what its bolt heals, for a quick press and for a full charge. */
export const HELPING = { weaker: 0.35, alone: 0.25, near: 8, life: 1.5, wide: 0.7, aims: 1, twirl: 10, bolt: [6, 14] as [number, number] };
/** What takes it so far. */
const TAKES: ReadonlySet<ItemId> = new Set<ItemId>(['bloom_staff', 'cloud_staff', 'storm_staff']);
export const canHelp = (item: ItemId) => TAKES.has(item);
