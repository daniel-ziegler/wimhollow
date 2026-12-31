// Picking a knack at each big jump of a profession, and swapping it later. What each does is where that work is done, such as chopping, farming and food. It also tells people their farming and gathering levels. The list is in rules/professions.ts.
import type { Adventure } from '../adventure';
import { isKnack, KNACK, KNACKS, levelAt, needsOf, NO_FLOW, SWAP, type Flow, type KnackId } from '../professions';
import type { Player } from '../world';
import type { Feature } from './feature';
import { far } from '../numbers';
import { wildCrop } from '../crops';
import { isItemId } from '../items';
import { roomOf } from './bag';
import { isDown } from './combat';
import { endOuting, flowOf, paceOf } from './found';
import { askGathering, isTrying } from './gather-try';
import { gathering, isSought } from './gathering';
import { stepHunt, tellMark } from './hunt';
import { hasKnack, isOpen } from './skills';
import { isGathering } from '../gathers';
import { pick as pluck } from './wild-crops';
import { keepPicked, pickedBy, pointsOf, tellLearned } from './skills';

/** To each person: all that they have picked. */
export interface KnackNews { picked: KnackId[] }
/** To each person: how fast they walk from now on. Their browser walks with it too, or it would be put right again and again. */
export interface PaceNews { pace: number }
/** To each person: what they are in the middle of. */
export interface FlowNews { flow: Flow }
const tell = (adventure: Adventure, player: Player) => adventure.news('knacks', { picked: pickedBy(adventure, player) }, player);

const told = new WeakMap<Player, Flow>();
/** Picks a wild plant that they run past, one in each step. */
function inPassing(adventure: Adventure, player: Player) {
  const x = Math.floor(player.x), z = Math.floor(player.z);
  for (let b = z - 1; b <= z + 1; b++) for (let a = x - 1; a <= x + 1; a++) for (const thing of adventure.land.thingsOn(a, b)) {
    if (thing.state.gone || far(thing, player) > KNACK.run.reach) continue;
    if (wildCrop(thing)) { pluck(adventure, player, thing); return; }
    if (isSought(thing) && isItemId(thing.state.item) && roomOf(adventure, player, thing.state.item) > 0) { gathering.use!.pickup!(adventure, player, thing); return; }
  }
}

export const knacks: Feature = {
  gear: true,
  joined(adventure, player) { told.delete(player); if (isGathering(adventure)) adventure.news('knacks', { trial: true }, player); tellMark(adventure, player); player.quick = paceOf(adventure, player); adventure.news('knacks', { pace: player.quick }, player); tell(adventure, player); tellLearned(adventure, player, 'farming'); if (isGathering(adventure)) tellLearned(adventure, player, 'gathering'); },
  step(adventure) {
    for (const player of adventure.players.values()) {
      const pace = paceOf(adventure, player), flow = flowOf(adventure, player), was = told.get(player) ?? NO_FLOW;
      if (pace !== player.quick) { player.quick = pace; adventure.news('knacks', { pace }, player); }
      if (flow.chain !== was.chain || flow.run !== was.run || flow.kinds !== was.kinds || flow.out !== was.out) { told.set(player, flow); adventure.news('knacks', { flow: { ...flow } }, player); }
      if (flow.out && isDown(adventure, player)) endOuting(adventure, player);
      stepHunt(adventure, player);
      if (flow.run >= KNACK.run.full && hasKnack(adventure, player, 'on_the_go') && !isDown(adventure, player)) inPassing(adventure, player);
    }
  },
  /** { pick } with the id of a knack. The first at each level is free, and a swap costs something. */
  ask(adventure, player, { pick, ...tries }) {
    if (pick === undefined && isTrying(adventure)) { askGathering(adventure, player, tries); tell(adventure, player); return; }
    if (!isKnack(pick) || !isOpen(adventure, KNACKS[pick].craft)) return;
    const { craft, at } = KNACKS[pick], had = pickedBy(adventure, player), other = had.find(id => KNACKS[id].craft === craft && KNACKS[id].at === at);
    const needs = needsOf(pick);
    if ((needs && !had.includes(needs)) || other === pick || levelAt(craft, pointsOf(adventure, player, craft)) < at || (other && !adventure.take(player, SWAP))) return;
    keepPicked(adventure, player, [...had.filter(id => id !== other), pick]);
    tell(adventure, player);
  },
};
