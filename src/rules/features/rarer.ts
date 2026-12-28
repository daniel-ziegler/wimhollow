// The one switch for the rarer drops of Elites, Champions and beaten bosses: with it they drop, and the strongest gear and patches take one each.
// `RARER.on` in drops.ts says whether it is on when a world or a page starts. A page for trying it calls useRarer. The two go together, so that nobody finds what nothing takes, or needs what nothing drops.
import { RECIPES, type ItemId, type Items, type RecipeId } from '../items';
import { RARER } from './drops';

/** One special thing for each, with a story that fits, and each thing in only one recipe. All of these are learned once the way to the mountain is open, because before that Elites are too rare to hunt. */
export const RARE_NEEDS: { readonly [R in RecipeId]?: ItemId } = {
  frostfang: 'mountain_heart', bellringer: 'golden_clapper', ramhorn_bow: 'whole_horn', cloud_staff: 'golden_fleece', edelweiss_spear: 'shear_blade', storm_staff: 'whirl_eye', silver_shield: 'steady_stone',
  clover_boots: 'golden_mane', knife_patch: 'imp_thorn', magpie_nest: 'whole_bell', queen_bee: 'royal_honey', gem_heart: 'golden_wart',
};
export const rarePart = (id: RecipeId): Items => { const item = RARER.on ? RARE_NEEDS[id] : undefined; return item ? { [item]: 1 } : {}; };

export function useRarer(on: boolean) {
  RARER.on = on;
  for (const id of Object.keys(RARE_NEEDS) as RecipeId[]) {
    const recipe = RECIPES[id] as { needs: Items }, { [RARE_NEEDS[id]!]: _, ...needs } = recipe.needs;
    recipe.needs = { ...needs, ...rarePart(id) };
  }
}
useRarer(RARER.on);
