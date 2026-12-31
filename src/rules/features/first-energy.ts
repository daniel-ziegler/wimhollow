// The first steps with spirit energy: letting a pendant go for the first time, and connecting the first patch that needs energy. Signs, goals and Wim go by this, and each comes only until someone has done it.
import type { Adventure, Note } from '../adventure';
import { energyIn, listItems, type ItemId } from '../items';
import { drawOf, isDry, pieceOf, work, type Board } from '../patchwork';
import { SPIRIT, type Energy } from '../spirit';
import type { Player } from '../world';
import type { Feature } from './feature';
import { wornBy } from './gear';
import { boardOf } from './patchwork';

/** used: the kinds of energy that they ever let go. dry: a patch without a connection, until they have ever connected one. beads: they have a connector for it. */
export interface FirstEnergy { used: Energy[]; linked: boolean; dry: ItemId | null; beads: boolean }
const usedNote = (adventure: Adventure, player: Player, kind: Energy) => `energy:used:${kind}:${adventure.key(player)}`;
const linkedNote = (adventure: Adventure, player: Player) => `energy:linked:${adventure.key(player)}`;
/** They let this kind go, all the way: a Surge counts once a right click took it. */
export function hasUsed(adventure: Adventure, player: Player, kind: Energy) { const note = usedNote(adventure, player, kind); if (!adventure.recall(note)) adventure.remember(note, true); }

/** For test pages, which show it only where it is what people try: whether they count as someone who has connected a patch before. */
export function setLinked(adventure: Adventure, player: Player, linked: boolean) { adventure.remember(linkedNote(adventure, player), linked); }

/** What lies on each board. A board stays the same object until something on it changes. */
const seen = new WeakMap<Player, { board: Board; dry: ItemId | null; flows: boolean }>();
export function firstEnergy(adventure: Adventure, player: Player): FirstEnergy {
  const board = boardOf(adventure, player), last = seen.get(player), note = linkedNote(adventure, player);
  let now = last;
  if (!now || now.board !== board) {
    const does = work(board), draws = board.pieces.flatMap(({ item }, id) => (drawOf(item) ? [{ item, dry: isDry(does, id) }] : []));
    seen.set(player, now = { board, dry: draws.find(d => d.dry)?.item ?? null, flows: does.flows.some(f => f.draws) });
  }
  if (now.flows && !adventure.recall(note)) adventure.remember(note, true);
  const linked = adventure.recall(note) === true, pendant = energyIn(wornBy(adventure, player).pendant) !== null;
  return {
    used: (['yellow', 'blue', 'white'] as const).filter(kind => adventure.recall(usedNote(adventure, player, kind)) === true), linked,
    dry: linked || !pendant ? null : now.dry, beads: listItems(adventure.bag(player)).some(([item]) => pieceOf(item)?.conducts),
  };
}

const told = new WeakMap<Player, string>();
export const firstEnergyFeature: Feature = {
  gear: true,
  joined(_, player) { told.delete(player); },
  step(adventure) {
    if (!SPIRIT.on) return;
    for (const player of adventure.players.values()) {
      const first = firstEnergy(adventure, player), text = JSON.stringify(first);
      if (text !== told.get(player)) { told.set(player, text); adventure.news('spirit', { first } as unknown as Note, player); }
    }
  },
};
