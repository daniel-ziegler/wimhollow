// Golden Threads are what silk is for once the best patches are sewn: each makes its owner a little stronger for good, so that a group can work its way up to the late bosses, and nobody ever has the last one.
// Each level needs the thread of that level, one after the other. Which level someone has is remembered for each person. How they use one, which takes a moment, is in thread-sewing.ts.
import type { Adventure } from '../adventure';
import { savedThreads, THREAD, threadNote } from '../golden-thread';
import type { Player } from '../world';
import type { Build, SlotBuild } from './build';

/** To one person: which level they have. To everyone: `who` begins to use the thread of a level, stops before it is done, or has it now. */
export type ThreadNews = { used: number } | { who: number; sews: number } | { who: number; stops: true } | { who: number; sewn: number };

const known = new WeakMap<Player, number>();
/** Which level someone has, whether or not it is switched on. */
export function threadsOf(adventure: Adventure, player: Player): number {
  const has = known.get(player); if (has !== undefined) return has;
  const used = savedThreads(adventure.recall(threadNote(adventure.key(player))));
  known.set(player, used);
  return used;
}
/** What health, damage and healing are multiplied by. Every level adds the same, and they don't multiply each other. */
export const threadedBy = (adventure: Adventure, player: Player): number => (THREAD.on ? 1 + THREAD.each * threadsOf(adventure, player) : 1);
export function setThreads(adventure: Adventure, player: Player, used: number) {
  known.set(player, used); adventure.remember(threadNote(adventure.key(player)), used);
  adventure.news('thread', { used } satisfies ThreadNews, player);
}
/** A build with it. Weapons, spells and healing all go by `stronger`. */
export function threaded(build: Build, by: number): Build {
  if (by === 1) return build;
  const more = (slot: SlotBuild | null) => slot && { ...slot, stronger: Math.round(slot.stronger * by * 1000) / 1000 }, { weapon, offhand, boots, pendant } = build.slots;
  return { ...build, slots: { weapon: more(weapon), offhand: more(offhand), boots: more(boots), pendant: more(pendant) } };
}
