// Glowcaps that friends pick near the Mender count for everyone she has asked for some. Only a few grow there, and they take hours to come back, so a group could never find enough for each.
import type { Adventure } from '../adventure';
import { FAVOR, hasMender, MENDER_AT } from '../mender';
import { far } from '../numbers';
import { sproutsAfter } from '../plenty';
import type { Player } from '../world';

/** Who picked how many, and when. Saved with the world, so never rename it. */
type Pick = [who: string, many: number, at: number];
const PICKS = 'mender-caps';
/** In tiles around her. In milliseconds: a while longer than they take to grow back, so that nobody loses what counted for them before there are new ones. And how many picks are kept. */
const AROUND = 100, COUNTS_MS = sproutsAfter('glowcap') * 1.5, KEPT = 40;
const picksIn = (adventure: Adventure): Pick[] => { const all = adventure.recall(PICKS); return Array.isArray(all) ? (all as Pick[]).filter(([, , at]) => adventure.now - at < COUNTS_MS) : []; };
/** Worlds where somebody has picked some since the others were told. */
const fresh = new WeakSet<Adventure>();
export const hasFreshCaps = (adventure: Adventure) => fresh.delete(adventure);

/** Somebody has picked glowcaps here. It counts whether she has asked them or not, so that it also helps whoever comes late. */
export function pickedCaps(adventure: Adventure, player: Player, at: { x: number; z: number }, many: number) {
  if (many <= 0 || !hasMender(adventure.land.map) || far(at, MENDER_AT) > AROUND) return;
  adventure.remember(PICKS, [...picksIn(adventure), [adventure.key(player), many, adventure.now] satisfies Pick].slice(-KEPT));
  fresh.add(adventure);
}
/** How many of those that she asks for friends have picked for this person. Their own are in their bag. */
export function capsOfFriends(adventure: Adventure, player: Player): number {
  const key = adventure.key(player);
  return Math.min(FAVOR.glowcap, picksIn(adventure).reduce((sum, [who, many]) => sum + (who === key ? 0 : many), 0));
}
