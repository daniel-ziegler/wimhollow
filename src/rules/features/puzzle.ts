// The first puzzle: draw a fence through the garden beside the road, so that no mouse can reach a seed.
// Everyone sees the same fence. Finishing it well opens the chest. See puzzle-board.ts for its rules.
import type { Adventure } from '../adventure';
import type { Thing } from '../things';
import type { Player } from '../world';
import { openChest } from './chest';
import type { Feature } from './feature';
import { fenceText, GARDEN, isFence, isFinished, raids, readFence, THICKET, toLand } from './puzzle-board';

/** What everyone hears: someone is drawing, or a finished fence let mice through. */
export type PuzzleNews = { drawing: number[]; by: number } | { raid: number[] };

const REACH = 9; // tiles from the middle of the garden
const HOLD_MS = 2500; // how long one person's hand keeps others from drawing, after its last move
const hands = new WeakMap<Adventure, { by: number; until: number }>();
const gardenIn = (adventure: Adventure): Thing | undefined => adventure.thingsOf('garden')[0];
/** The chest that this garden locks. */
const chestOf = (adventure: Adventure) => adventure.thingsOf('chest').find(c => c.state.lock === 'garden');

function show(adventure: Adventure, garden: Thing, to?: Player) {
  adventure.news('puzzle', { drawing: readFence(THICKET, garden.state.fence), by: 0 }, to);
}

export const puzzle: Feature = {
  open(adventure) {
    // The spot was picked for this land. Another land needs a spot of its own.
    if (gardenIn(adventure) || adventure.land.map.size !== 128) return;
    adventure.add('garden', GARDEN.x, GARDEN.z, { fence: fenceText([THICKET.start]) });
    const [x, y] = THICKET.at[THICKET.end]!, chest = toLand([x + 62, y]);
    adventure.add('chest', chest.x, chest.z, { lock: 'garden', recipe: 'builders_wand' });
    for (let across = -40; across <= 1040; across += 135) for (let down = -40; down <= 1040; down += 135) {
      if (Math.hypot(across - 500, down - 500) > 510) continue;
      const at = toLand([across, down]);
      adventure.clearGround(at.x, at.z);
    }
  },
  left(adventure, player) {
    const garden = gardenIn(adventure);
    if (garden && hands.get(adventure)?.by === player.id) { hands.delete(adventure); show(adventure, garden); }
  },
  /** { fence, done }: where the fence goes now, and whether the hand let go of it. */
  ask(adventure, player, { fence, done }) {
    const garden = gardenIn(adventure), hand = hands.get(adventure);
    if (!garden || garden.state.solved || !isFence(THICKET, fence) || Math.hypot(player.x - garden.x, player.z - garden.z) > REACH) return;
    if (hand && hand.by !== player.id && adventure.now < hand.until) { if (done === true) show(adventure, garden, player); return; }
    if (done !== true) {
      hands.set(adventure, { by: player.id, until: adventure.now + HOLD_MS });
      adventure.news('puzzle', { drawing: fence, by: player.id });
      return;
    }
    hands.delete(adventure);
    const text = fenceText(fence), finished = isFinished(THICKET, fence), solved = finished && raids(THICKET, fence).length === 0;
    if (text !== garden.state.fence) adventure.change(garden, { fence: text, solved });
    else show(adventure, garden);
    if (solved) { const chest = chestOf(adventure); if (chest) openChest(adventure, chest); }
    else if (finished) adventure.news('puzzle', { raid: fence });
  },
};
