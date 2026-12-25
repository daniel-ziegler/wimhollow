// The fence puzzles: draw a fence through a garden beside the road, so that no mouse can reach a seed.
// Two small gardens teach it, one after the other. Finishing the third opens the chest.
// Everyone sees the same fences. See puzzle-board.ts for the rules of a fence.
import type { Adventure } from '../adventure';
import type { Thing } from '../things';
import type { Player } from '../world';
import { openChest } from './chest';
import type { Feature } from './feature';
import { fenceText, GARDENS, isFence, isFinished, pulledBack, raids, reachOf, readFence, toLand, type Garden } from './puzzle-board';

/** What everyone hears: someone is drawing, or a finished fence let mice through and is about to be pulled back. */
export type PuzzleNews = { garden: string } & ({ drawing: number[]; by: number } | { raid: number[] });

const REACH = 5; // tiles from the edge of a garden
const HOLD_MS = 2500; // how long one person's hand keeps others from drawing, after its last move
type Hand = { by: number; until: number };
const allHands = new WeakMap<Adventure, Map<string, Hand>>();
function handsOf(adventure: Adventure) {
  let hands = allHands.get(adventure);
  if (!hands) allHands.set(adventure, hands = new Map());
  return hands;
}
const thingOf = (adventure: Adventure, { id }: Garden): Thing | undefined => adventure.thingsOf('garden').find(t => t.state.board === id);
/** The chest that the last garden locks. */
const chestOf = (adventure: Adventure) => adventure.thingsOf('chest').find(c => c.state.lock === 'garden');
/** Whether every garden before this one is solved. */
const isOpen = (adventure: Adventure, garden: Garden) => GARDENS.slice(0, GARDENS.indexOf(garden)).every(g => thingOf(adventure, g)?.state.solved);

function show(adventure: Adventure, { id, board }: Garden, thing: Thing, to?: Player) {
  adventure.news('puzzle', { garden: id, drawing: readFence(board, thing.state.fence), by: 0 }, to);
}
/** Puts a garden where GARDENS says. `old` is the same one from a save in which it lay elsewhere: it keeps its fence, and its chest comes along. */
function lay(adventure: Adventure, garden: Garden, old?: Thing) {
  const { id, board, wide, deep } = garden, [endX, endY] = board.at[board.end]!;
  const chestBy = (at: { x: number; z: number }) => toLand({ ...garden, x: at.x, z: at.z }, [endX + 62, endY]);
  // In a world that people have played in, something to pick up may lie here already.
  for (const lying of adventure.thingsOf('pickup')) if (Math.hypot(lying.x - garden.x, lying.z - garden.z) < reachOf(garden) + 0.5) adventure.remove(lying);
  if (old) adventure.remove(old);
  adventure.add('garden', garden.x, garden.z, old?.state ?? { board: id, fence: fenceText([board.start]) });
  if (garden.chest) {
    const was = old && chestBy(old), before = was && adventure.thingsOf('chest').find(c => Math.hypot(c.x - was.x, c.z - was.z) < 0.5), { x, z } = chestBy(garden);
    if (before) adventure.remove(before);
    adventure.add('chest', x, z, before?.state ?? { lock: 'garden', recipe: 'builders_wand' });
  }
  // Each call clears three tiles by three.
  for (let across = -0.3; across <= wide + 0.3; across += 0.9) for (let down = -0.3; down <= deep + 0.3; down += 0.9) {
    const spot = [across / wide * 1000, down / deep * 1000] as const;
    if (Math.hypot(spot[0] - 500, spot[1] - 500) > 510) continue;
    const at = toLand(garden, spot);
    adventure.clearGround(at.x, at.z);
  }
}

export const puzzle: Feature = {
  open(adventure) {
    // The spots were picked for this land. Another land needs spots of its own.
    if (adventure.land.map.size !== 128) return;
    // One by one, because a world saved earlier has only some of them, or has them in other places.
    for (const garden of GARDENS) {
      const thing = thingOf(adventure, garden);
      if (thing?.x !== garden.x || thing.z !== garden.z) lay(adventure, garden, thing);
    }
  },
  left(adventure, player) {
    const hands = handsOf(adventure);
    for (const garden of GARDENS) {
      const thing = thingOf(adventure, garden);
      if (thing && hands.get(garden.id)?.by === player.id) { hands.delete(garden.id); show(adventure, garden, thing); }
    }
  },
  /** { garden, fence, done }: where the fence goes now, and whether the hand let go of it. */
  ask(adventure, player, { garden: id, fence, done }) {
    const garden = GARDENS.find(g => g.id === id), thing = garden && thingOf(adventure, garden);
    if (!garden || !thing || thing.state.solved || !isFence(garden.board, fence) || !isOpen(adventure, garden)) return;
    if (Math.hypot(player.x - garden.x, player.z - garden.z) > reachOf(garden) + REACH) return;
    const hands = handsOf(adventure), hand = hands.get(garden.id);
    if (hand && hand.by !== player.id && adventure.now < hand.until) { if (done === true) show(adventure, garden, thing, player); return; }
    if (done !== true) {
      hands.set(garden.id, { by: player.id, until: adventure.now + HOLD_MS });
      adventure.news('puzzle', { garden: garden.id, drawing: fence, by: player.id });
      return;
    }
    hands.delete(garden.id);
    const finished = isFinished(garden.board, fence), solved = finished && raids(garden.board, fence).length === 0, wrong = finished && !solved;
    // What is saved is the fence pulled back already. Everyone hears of the raid first, and sees it pulled back once the mice have eaten.
    if (wrong) adventure.news('puzzle', { garden: garden.id, raid: fence });
    const text = fenceText(wrong ? pulledBack(fence) : fence);
    if (text !== thing.state.fence) adventure.change(thing, { fence: text, solved });
    else if (!wrong) show(adventure, garden, thing);
    if (solved && garden.chest) { const chest = chestOf(adventure); if (chest) openChest(adventure, chest); }
  },
};
