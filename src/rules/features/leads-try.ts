// A page to try how one patch leads to the next (`&leads`, client/alone.ts): someone begins with one patch of each step they have come to, a few enemies keep coming, and some of them are strong ones that teach their own trick.
// Only for one person in a world of their own. Nothing here runs anywhere else.
import type { Adventure } from '../adventure';
import { isOnTrial, isRecipeId, type ItemId } from '../items';
import { far } from '../numbers';
import { LEADS, nextLead } from '../patch-leads';
import { PATCH_STEPS, patchesOf } from '../patch-order';
import { TRICKS } from '../patch-tricks';
import { isPatch, needsPendant, PIECES } from '../patchwork';
import type { Player } from '../world';
import { impsIn, spawnFoe } from './combat';
import type { Feature } from './feature';
import { hidden } from './gathering';
import { wornBy } from './gear';
import type { ImpKind } from './kinds';
import { TIER_IDS } from './kinds/ranks';
import { boardOf, lay } from './patchwork';
import { isPatchTime, isStepOpen } from './patch-steps';
import { RARE_KINDS } from './rares';
import { tricksFor } from './teaching';

/** every: a patch after so few enemies here. lasts: the part of its health that a strong one has, because people begin with simple gear. most: so many of them at once. rests: until more come once all are gone. strong: every so many groups brings one that teaches its trick. */
const TRY = { every: 3, most: 3, lasts: 0.7, first: 4000, rests: 3500, strong: 2, /** Far enough away that nobody is in a fight, and can sew, until they walk up to them. */ near: [7, 9] } as const;
const ORDINARY: readonly ImpKind[] = ['imp', 'cub', 'imp', 'totter'];
const CHAIN: readonly ItemId[] = ['woodpecker', 'firecracker', 'glass_bead'];
interface Trial { due: number; group: number; foes: Set<number>; readonly had: Set<ItemId> }
const trials = new WeakMap<Adventure, Trial>();
const patches = (Object.keys(PIECES) as ItemId[]).filter(id => isPatch(id) && !isOnTrial(id));

/** Takes away all the patches that someone has at this stage, and gives them a few to begin with and two more weapons. Call it before they are told what they have. */
export function prepareLeads(adventure: Adventure, player: Player) {
  const board = boardOf(adventure, player), note = `recipes:${adventure.key(player)}`, own = adventure.recall(note), bag = adventure.bag(player);
  lay(adventure, player, { ...board, pieces: board.pieces.filter(p => !isPatch(p.item)) });
  if (Array.isArray(own)) adventure.remember(note, own.filter(id => !patches.includes(id as ItemId) || needsPendant(id as ItemId)));
  for (const id of patches) if (bag[id]) adventure.take(player, { [id]: bag[id] });
  LEADS.set(adventure, { every: TRY.every });
  const known = new Set<ItemId>(), { weapon } = wornBy(adventure, player);
  for (const { id } of PATCH_STEPS) {
    if (id === 'tricks' || (id === 'chains' && !isStepOpen(adventure, player, id))) continue;
    const some = patchesOf(id).filter(p => isRecipeId(p) && isPatchTime(adventure, player, p) && !Object.values(TRICKS).includes(p as never)), first = id === 'first' ? some : id === 'chains' ? CHAIN : [nextLead(some, [], weapon ?? null, known, 0)?.id];
    for (const p of first) if (p && isRecipeId(p)) { known.add(p); adventure.learnFor(player, p); adventure.give(player, { [p]: 1 }); }
  }
  // Those that a pendant brings stay, or they would all be taught again at once.
  for (const id of patches) if (needsPendant(id) && isRecipeId(id) && adventure.hasLearned(player, id)) { known.add(id); adventure.give(player, { [id]: 1 }); }
  for (const item of ['willow_bow', 'bloom_staff'] as const) if (!adventure.bag(player)[item]) adventure.give(player, { [item]: 1 });
  trials.set(adventure, { due: adventure.now + TRY.first, group: 0, foes: new Set(), had: known });
}
function send(adventure: Adventure, trial: Trial, player: Player) {
  const tricks = tricksFor(adventure, player).filter(kind => !(RARE_KINDS as readonly string[]).includes(kind)), strong = trial.group % TRY.strong === 1 && tricks.length ? tricks[Math.floor(trial.group / TRY.strong) % tricks.length] : undefined;
  const group = strong ? [strong, 'imp' as const] : Array.from({ length: TRY.most }, (_, i) => ORDINARY[(trial.group + i) % ORDINARY.length]!);
  trial.group++; trial.foes.clear();
  for (const kind of group) for (let i = 0; i < 40; i++) {
    const a = adventure.random() * Math.PI * 2, out = TRY.near[0] + adventure.random() * (TRY.near[1] - TRY.near[0]), x = player.x + Math.sin(a) * out, z = player.z + Math.cos(a) * out;
    if (hidden(adventure.land, x, z) || !adventure.land.isFree(x, z, 0.8)) continue;
    const foe = spawnFoe(adventure, kind, x, z, null, kind === strong ? TIER_IDS.indexOf('veteran') : 0, kind === strong ? TRY.lasts : 1);
    if (foe) { trial.foes.add(foe.id); break; }
  }
}
export const leadsTry: Feature = {
  gear: true,
  step(adventure) {
    const trial = trials.get(adventure), player = [...adventure.players.values()][0];
    if (!trial || !player) return;
    // Here a new patch is there at once, so that people can try where it leads without gathering for it.
    for (const id of patches) if (!trial.had.has(id) && isRecipeId(id) && adventure.hasLearned(player, id)) { trial.had.add(id); if (!adventure.bag(player)[id]) adventure.give(player, { [id]: 1 }); }
    const foes = impsIn(adventure);
    if ([...trial.foes].some(id => { const foe = foes.get(id); return foe && foe.state !== 'dead' && far(foe, player) < 30; })) { trial.due = adventure.now + TRY.rests; return; }
    if (adventure.now >= trial.due) { trial.due = adventure.now + TRY.rests; send(adventure, trial, player); }
  },
};
