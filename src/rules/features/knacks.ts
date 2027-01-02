// Picking a knack at each big jump of a profession, and swapping it later. What each does is where that work is done, see found.ts. It also tells people their levels. The list is in rules/professions.ts.
import type { Adventure } from '../adventure';
import { CRAFT_IDS, isKnack, KNACKS, levelAt, NO_FLOW, pickedWith, SWAP, type Flow, type KnackId } from '../professions';
import type { Player } from '../world';
import { fromHome } from './fed';
import type { Feature } from './feature';
import { flowOf, growsOf, paceOf } from './found';
import { keepPicked, learnedOf, lostSight, pickedBy, showsAll, tellLearned } from './skills';

/** To each person: all that they have picked. all: they see every profession, also those that they never tried (showsAll in skills.ts). Only when they come in. lost: once, that finds no longer show on their map without the Treasure map (lostSight there). */
export interface KnackNews { picked: KnackId[]; all?: boolean; lost?: true }
/** To each person: how fast they walk from now on. Their browser walks with it too, or it would be put right again and again. */
export interface PaceNews { pace: number }
/** To each person: what they are in the middle of. */
export interface FlowNews { flow: Flow }
/** To everyone: a Shockwave went out from there. */
export interface WaveNews { wave: { by: number; x: number; z: number } }
const tell = (adventure: Adventure, player: Player) => adventure.news('knacks', { picked: pickedBy(adventure, player) }, player);
const told = new WeakMap<Player, Flow>();
/** With what they took along from their house, which also counts in a fight. */
const quickOf = (adventure: Adventure, player: Player) => paceOf(adventure, player) * (1 + fromHome(player).walks);

export const knacks: Feature = {
  gear: true,
  joined(adventure, player) {
    told.delete(player); player.quick = quickOf(adventure, player); adventure.grow(player, growsOf(adventure, player));
    adventure.news('knacks', { pace: player.quick }, player);
    adventure.news('knacks', { picked: pickedBy(adventure, player), all: showsAll(adventure, player), ...(lostSight(adventure, player) && { lost: true }) }, player);
    for (const craft of CRAFT_IDS) if (craft !== 'cooking') tellLearned(adventure, player, craft);
  },
  step(adventure) {
    for (const player of adventure.players.values()) {
      const pace = quickOf(adventure, player), flow = flowOf(adventure, player), was = told.get(player) ?? NO_FLOW;
      if (pace !== player.quick) { player.quick = pace; adventure.news('knacks', { pace }, player); }
      if (flow.chain !== was.chain || flow.net !== was.net || flow.beat !== was.beat) { told.set(player, flow); adventure.news('knacks', { flow: { ...flow } }, player); }
      adventure.grow(player, growsOf(adventure, player));
    }
  },
  /** { pick } with the id of a knack. free: for the pick of the last level. The first in each place costs nothing, and a swap does. */
  ask(adventure, player, { pick, free }) {
    if (!isKnack(pick)) return;
    const { craft } = KNACKS[pick], next = pickedWith(pick, free === true, levelAt(craft, learnedOf(adventure, player, craft)), pickedBy(adventure, player));
    if (!next || (next.swaps && !adventure.take(player, SWAP))) return;
    keepPicked(adventure, player, next.picked);
    adventure.grow(player, growsOf(adventure, player));
    tell(adventure, player);
  },
};
