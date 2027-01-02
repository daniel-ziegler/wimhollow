// A page to try the teacher of patches (`&ways=teacher`, client/alone.ts): someone knows all the basic patches, stands in front of the board that stands in for her, and has what some of hers are made of. A Veteran that teaches its trick waits nearby.
// Only for one person in a world of their own. Nothing here runs anywhere else.
import type { Adventure } from '../adventure';
import { isOnTrial, isRecipeId, listItems, RECIPES, type ItemId } from '../items';
import { far } from '../numbers';
import { PICKED } from '../patch-ways';
import { isPatch, PIECES } from '../patchwork';
import { WITH_NEEDLE, WITH_PENDANT } from '../teaches';
import type { Player } from '../world';
import { impsIn, spawnFoe } from './combat';
import type { Feature } from './feature';
import { hidden } from './gathering';
import { TIER_IDS } from './kinds/ranks';
import { boardOf, lay } from './patchwork';
import { hasMet } from './patch-teacher';

const KNOWS = [...WITH_NEEDLE, ...WITH_PENDANT, ...PICKED.map(p => p.patch)];
/** Materials for these are in the bag, so that there is a choice right away. */
const CAN = ['spirit_bolt', 'hedgehog', 'bead_corner', 'greater_fire'] as const;
/** lasts: the part of its health that the Veteran has, because people come with simple gear. */
const TRY = { lasts: 0.7, rests: 6000, near: [8, 11] } as const;
const trials = new WeakMap<Adventure, { due: number; foe: number | null }>();
const patches = (Object.keys(PIECES) as ItemId[]).filter(id => isPatch(id) && !isOnTrial(id));

/** Call it before they are told what they have. */
export function prepareWays(adventure: Adventure, player: Player) {
  const board = boardOf(adventure, player), note = `recipes:${adventure.key(player)}`, own = adventure.recall(note), bag = adventure.bag(player), { land } = adventure;
  lay(adventure, player, { ...board, pieces: board.pieces.filter(p => !isPatch(p.item)) });
  if (Array.isArray(own)) adventure.remember(note, own.filter(id => !patches.includes(id as ItemId)));
  for (const id of patches) if (bag[id]) adventure.take(player, { [id]: bag[id] });
  for (const id of KNOWS) { if (isRecipeId(id)) adventure.learnFor(player, id); adventure.give(player, { [id]: 1 }); }
  for (const id of CAN) for (const [item, many] of listItems(RECIPES[id].needs)) if (!isPatch(item)) adventure.give(player, { [item]: many });
  // The silk in there would teach these with a big card, in front of everything.
  for (const id of ['violet_silk', 'golden_silk'] as const) adventure.learnFor(player, id);
  const at = land.nearestFree(player.x + 1.4, player.z - 0.6);
  for (const [dx, dz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const) adventure.clearGround(at.x + dx, at.z + dz);
  adventure.add('patch_board', at.x, at.z);
  trials.set(adventure, { due: 0, foe: null });
}
export const waysTry: Feature = {
  gear: true,
  step(adventure) {
    const trial = trials.get(adventure), player = [...adventure.players.values()][0];
    if (!trial || !player || !hasMet(adventure, player) || adventure.hasLearned(player, 'domino')) return;
    const foe = trial.foe === null ? undefined : impsIn(adventure).get(trial.foe);
    if (foe && foe.state !== 'dead' && far(foe, player) < 40) { trial.due = adventure.now + TRY.rests; return; }
    if (adventure.now < trial.due) return;
    trial.due = adventure.now + TRY.rests;
    for (let i = 0; i < 40; i++) {
      const a = adventure.random() * Math.PI * 2, out = TRY.near[0] + adventure.random() * (TRY.near[1] - TRY.near[0]), x = player.x + Math.sin(a) * out, z = player.z + Math.cos(a) * out;
      if (hidden(adventure.land, x, z) || !adventure.land.isFree(x, z, 0.8)) continue;
      trial.foe = spawnFoe(adventure, 'totter', x, z, null, TIER_IDS.indexOf('veteran'), TRY.lasts)?.id ?? null;
      return;
    }
  },
};
