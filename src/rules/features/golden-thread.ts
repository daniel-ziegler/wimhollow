// Golden Thread is what silk is for once the best patches are sewn: each one makes its owner a little stronger for good, in small steps, so that a group can work its way up to the late bosses.
// It is an item from the workbench, used up from the bag like the Rose Quartz Binding. How many someone has used is remembered for each person, and the most is THREAD.most.
import type { Adventure } from '../adventure';
import { THREAD } from '../golden-thread';
import type { Player } from '../world';
import type { Build, SlotBuild } from './build';
import type { Feature } from './feature';

/** To one person: how many they have used. now: they have just used one. */
export interface ThreadNews { used: number; now?: true }

const noteOf = (adventure: Adventure, player: Player) => `thread:${adventure.key(player)}`, known = new WeakMap<Player, number>();
/** How many someone has used, whether or not it is switched on. */
export function threadsOf(adventure: Adventure, player: Player): number {
  const has = known.get(player); if (has !== undefined) return has;
  const saved = Number(adventure.recall(noteOf(adventure, player))), used = Number.isInteger(saved) ? Math.max(0, Math.min(THREAD.most, saved)) : 0;
  known.set(player, used);
  return used;
}
/** What health, damage and healing are multiplied by. */
export const threadedBy = (adventure: Adventure, player: Player): number => (THREAD.on ? 1 + THREAD.each * threadsOf(adventure, player) : 1);
export function setThreads(adventure: Adventure, player: Player, used: number, now?: true) {
  known.set(player, used); adventure.remember(noteOf(adventure, player), used);
  adventure.news('thread', { used, ...(now && { now }) } satisfies ThreadNews, player);
}
/** A build with it. Weapons, spells and healing all go by `stronger`. */
export function threaded(build: Build, by: number): Build {
  if (by === 1) return build;
  const more = (slot: SlotBuild | null) => slot && { ...slot, stronger: Math.round(slot.stronger * by * 1000) / 1000 }, { weapon, offhand, boots, pendant } = build.slots;
  return { ...build, slots: { weapon: more(weapon), offhand: more(offhand), boots: more(boots), pendant: more(pendant) } };
}

export const thread: Feature = {
  gear: true,
  joined(adventure, player) { if (THREAD.on) adventure.news('thread', { used: threadsOf(adventure, player) } satisfies ThreadNews, player); },
  /** { sew }: uses one up. Nothing happens, and it stays in the bag, once they have used the most. */
  ask(adventure, player, { sew }) {
    const used = threadsOf(adventure, player);
    if (sew === true && THREAD.on && used < THREAD.most && adventure.take(player, { golden_thread: 1 })) setThreads(adventure, player, used + 1, true);
  },
};
