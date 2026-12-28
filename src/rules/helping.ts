// The Helping Hand, a patch: the main hand that it points at also helps friends, and hits enemies less hard. What it does for a friend depends on the weapon. Staffs and the sickle heal, swords and shields protect, hammers make stronger, and bows and the spear make faster.
// These are its numbers and which weapons take it. The staffs do it themselves (features/healing.ts, cloud-staff.ts, storm-staff.ts), and the rest is in features/helping.ts and aid.ts.
import { isShield, type ItemId } from './items';

/** weaker: this part less damage to enemies. alone: with no friend within `near` tiles, whoever holds it gets this part of the healing, once for each combo that hits.
 * lifts: 1 and whoever has no friend near does full damage and gets nothing for themselves, 0 and they keep the cost and get `alone`. waits: a friend has to be there or gone for so long, in milliseconds, before that changes.
 * life: how many times as much a staff heals that has Life too and so could heal anyway. wide: how much further a blow or a bolt reaches for a friend, in tiles.
 * aims: a beam goes to a friend who is hurt unless an enemy is nearer to the pointer by more than this. sweep: what the last hit of the Wooden Sickle heals, for the friend who needs it most. twirl: what the last hit of the Silver Staff heals. bolt: what its bolt heals, for a quick press and for a full charge. raised: 1 and the sickle, the spear and shields help as much as OWN says, 0 and only as much as before that. */
export const HELPING = { weaker: 0.35, alone: 0.25, near: 8, lifts: 1, waits: 3000, life: 1.5, wide: 0.7, aims: 1, sweep: 14, twirl: 18, bolt: [6, 14] as [number, number], raised: 1 };
export const AID_IDS = ['guard', 'strong', 'quick'] as const;
export type AidId = (typeof AID_IDS)[number];
/** What friends get for a while. much: this part less damage taken, more damage, or more Speed. lasts: in milliseconds, long enough that whoever goes on fighting keeps it up. */
export const AIDS: Record<AidId, { much: number; lasts: number }> = { guard: { much: 0.4, lasts: 4000 }, strong: { much: 0.3, lasts: 5000 }, quick: { much: 0.25, lasts: 4000 } };
/** How far around someone their last hit helps friends, in tiles. */
export const AID_REACH = { tiles: 4 };
/** What the spear and shields give instead of AIDS, and how far, and what the sickle's last hit heals instead of `sweep`. They also lose only `cost.weaker` of their damage: in simulated fights no amount of help made up for the whole of HELPING.weaker with only two players. */
export const OWN = { cost: { weaker: 0.15 }, spear: { much: 0.5, lasts: 6000, tiles: 6 }, shield: { much: 0.5, lasts: 6000, tiles: 6 }, sickle: { heals: 28 } };
/** What takes it so far, by the kind of weapon, and what a friend gets from it. passes: from every arrow that passes them, and not from the last hit of a combo. */
export const HELPERS = {
  staff: { items: ['bloom_staff', 'cloud_staff', 'storm_staff'], gives: 'heals' },
  sickle: { items: ['harvest_sickle'], gives: 'heals' },
  sword: { items: ['thorn_sword', 'greatsword', 'moonsliver', 'frostfang'], gives: 'guard' },
  shield: { items: ['acorn_shield', 'silver_shield'], gives: 'guard' },
  hammer: { items: ['acorn_maul', 'bellringer'], gives: 'strong' },
  spear: { items: ['edelweiss_spear'], gives: 'quick' },
  bow: { items: ['willow_bow', 'ramhorn_bow'], gives: 'quick', passes: true },
} as const satisfies { readonly [kind: string]: { readonly items: readonly ItemId[]; readonly gives: AidId | 'heals'; readonly passes?: true } };
export type HelperId = keyof typeof HELPERS;
const TAKES: { readonly [I in ItemId]?: AidId | 'heals' } = Object.fromEntries(Object.values(HELPERS).flatMap(({ items, gives }) => items.map(item => [item, gives] as const)));
/** With Life these heal friends anyway, so they heal `life` times as much with a Helping Hand. */
export const LIVELY: readonly ItemId[] = ['bloom_staff', 'cloud_staff'];
export const helpOf = (item: ItemId): AidId | 'heals' | null => TAKES[item] ?? null;
/** What this weapon gives friends for a while. Null for a staff, which heals. */
export const aidFrom = (item: ItemId): AidId | null => { const help = helpOf(item); return help === 'heals' ? null : help; };
/** How much of it this weapon gives, for how long, and to whom within how many tiles. An arrow has no use for the last. */
export function aidBy(item: ItemId, aid: AidId): { much: number; lasts: number; tiles: number } {
  const own = !HELPING.raised ? null : item === 'edelweiss_spear' ? OWN.spear : isShield(item) ? OWN.shield : null;
  return own ?? { ...AIDS[aid], tiles: AID_REACH.tiles };
}
/** What part of its damage to enemies this weapon loses. */
export const weakerOf = (item: ItemId) => (HELPING.raised && (item === 'harvest_sickle' || item === 'edelweiss_spear' || isShield(item)) ? OWN.cost.weaker : HELPING.weaker);
/** What the last hit of the Wooden Sickle heals. */
export const sweepHeals = () => (HELPING.raised ? OWN.sickle.heals : HELPING.sweep);
export const canHelp = (item: ItemId) => helpOf(item) !== null;
