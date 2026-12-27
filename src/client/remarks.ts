// What Wim has to say about whatever you stand next to: a puzzle, a tree while you have an axe, the ruins. The words are the `near.…` lines of rules/wim-lines.ts.
import { bestAxe, treesOf } from '../rules/chopping';
import { cropOf, isRipe } from '../rules/crops';
import type { GuideStep } from '../rules/features/guide-steps';
import { reachOf } from '../rules/features/puzzle-board';
import { madeAt } from '../rules/features/wim';
import { holds, RECIPES } from '../rules/items';
import { bestPick } from '../rules/mining';
import type { WimLineId } from '../rules/wim-lines';
import { FENCINGS } from './fencing';
import type { Game } from './game';
import { pettingIn } from './petting';

/** How close you have to be, in tiles. */
const BY = 2.6, TREE = 2.4, RUIN = 5.5, GARDEN = 7, HOG = 3, LIES = 1.6;

export interface Remark { line: WimLineId; /** The steps of the longer first trail that it is about, so that Wim needs to say nothing else of them here. */ about: readonly GuideStep[] }
const about = (line: WimLineId, ...steps: GuideStep[]): Remark => ({ line, about: steps });

/** The first of these that fits where you are, what you have and where the trail is. */
export function remarkOn(game: Game, step: GuideStep | null): Remark | null {
  const { bag, position: { x, z }, land } = game, far = (at: { x: number; z: number }) => Math.hypot(at.x - x, at.z - z);
  const things = [...land.things.values()].filter(t => far(t) < RUIN).sort((a, b) => far(a) - far(b)), by = (kind: string, near = BY) => things.find(t => t.kind === kind && far(t) < near && !t.state.gone);
  const garden = FENCINGS.find(f => f.open && far(f.garden) < reachOf(f.garden) + GARDEN);
  if (garden && !garden.solved) return about('near.puzzle', 'puzzle', 'garden2', 'garden3');
  if (by('ore_rock')) return bestPick(bag) ? about('near.rock.pick', 'rock') : about('near.rock');
  const recipe = step && madeAt(step), planter = by('planter');
  if (by('workbench')) { if (recipe && holds(bag, RECIPES[recipe].needs)) return about('near.ready', step); if (!planter) return about('near.bench'); }
  if (planter) return cropOf(planter) === null ? about('near.planter', 'seed') : isRipe(planter) ? about('near.ripe') : about('near.grows');
  if (by('storage_chest')) return about('near.chest');
  if (pettingIn(game).nearest(x, z, HOG)) return about('near.hog');
  const axe = bestAxe(bag);
  for (const tree of treesOf(land).values()) if (Math.abs(tree.x - x) < 4 && far(tree) < TREE + tree.wide && !land.felled.has(tree.id)) return axe ? about('near.tree.axe', 'wood') : about('near.tree');
  const lies = things.find(t => t.kind === 'pickup' && far(t) < LIES && !t.state.gone)?.state.item;
  if (lies === 'branch') return about('near.stick');
  if (lies === 'stone') return about('near.stone');
  if (garden) return about('near.solved');
  if (by('ruin', RUIN)) return about('near.ruin');
  return null;
}
