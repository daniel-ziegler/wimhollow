// What to work toward, on trial in the lab (`&choice`): which three ideas somebody is offered, and the goal that picking one brings. The rules are in rules/features/builds.ts, and the moving pictures in client/ui/features/next-patch.ts.
import { IDEAS, STITCHES, type Idea, type IdeaId } from '../rules/builds';
import { ITEMS } from '../rules/items';
import { buildsNow, wide } from './builds';
import type { Game } from './game';
import type { Goal } from './goals';

export type Named = Idea & { readonly id: IdeaId };
const ALL: readonly Named[] = IDEAS;
export const ideaOf = (id: IdeaId): Named => ALL.find(i => i.id === id)!;
export const madeOf = (id: IdeaId) => buildsNow.made[id] ?? 0;
const hasIt = (game: Game, { patches }: Idea) => patches.every(p => game.bag[p]);
/** Three ideas: first one that goes with a patch they have, and then others. skip: so many turns further, for whoever likes none of them. why: that patch. */
export function offersOf(game: Game, turn: number): { idea: Named; why: string | null }[] {
  const open = ALL.filter(i => !hasIt(game, i)), suited = open.flatMap(idea => { const p = idea.suits?.find(p => game.bag[p]); return p ? [{ idea, why: ITEMS[p].name }] : []; });
  const first = suited[turn % Math.max(1, suited.length)], rest = open.filter(i => i !== first?.idea).map(idea => ({ idea, why: null })), from = turn * 2 % Math.max(1, rest.length);
  return [...(first ? [first] : []), ...rest.slice(from), ...rest.slice(0, from)].slice(0, 3);
}
/** One goal: the nearest camp whose chest is shut, or in the home of the idea where that isn't much further. */
export function workGoals(game: Game): Goal[] {
  const { choice, work } = buildsNow;
  if (!choice || !work) return [];
  const idea = ideaOf(work), { x, z } = game.position, far = (t: { x: number; z: number }) => Math.hypot(t.x - x, t.z - z);
  return [{
    text: `Beat camps for your ${ITEMS[idea.patches.at(-1)!].name}`, names: { [ITEMS[idea.patches.at(-1)!].name]: idea.patches.at(-1)! }, done: false, id: `work-${work}`, chosen: true, count: `${madeOf(work)}/${STITCHES.needs}`, reached: () => hasIt(game, idea),
    places: () => { const near = [...game.land.things.values()].filter(t => t.kind === 'camp_chest' && !t.state.open).sort((a, b) => far(a) - far(b))[0]; return near ? [{ x: near.x, z: near.z, ...wide }] : []; },
  }];
}
