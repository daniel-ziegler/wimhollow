// The one switch for the rarer drops of Veterans, Elites, Champions and beaten bosses: with it they drop, and the strongest gear and patches take one each.
// `RARER.on` here says whether it is on when a world or a page starts. A page for trying it calls useRarer. The two go together, so that nobody finds what nothing takes, or needs what nothing drops.
import { RECIPES, type ItemId, type Items, type RecipeId } from '../items';

/** on: whether they drop (drops.ts) and the strongest recipes take them. useRarer turns both on and off while a page runs. elite, champion: how often one drops its rarer thing, from 0 to 1. The first Elite of a kind always does for each person, because there are only three to six homes of each kind on the mountain. */
export const RARER = { on: false, elite: 0.35, champion: 1 };
/** One special thing for each, with a story that fits, and each thing in only one recipe. All of these are learned once the way to the mountain is open, because before that Elites are too rare to hunt. */
export const RARE_NEEDS: { readonly [R in RecipeId]?: ItemId } = {
  frostfang: 'mountain_heart', bellringer: 'golden_clapper', ramhorn_bow: 'whole_horn', cloud_staff: 'golden_fleece', edelweiss_spear: 'shear_blade', storm_staff: 'whirl_eye', silver_shield: 'steady_stone',
  clover_boots: 'golden_mane', knife_patch: 'imp_thorn', magpie_nest: 'whole_bell', queen_bee: 'royal_honey', gem_heart: 'golden_wart',
};
export const rarePart = (id: RecipeId): Items => { const item = RARER.on ? RARE_NEEDS[id] : undefined; return item ? { [item]: 1 } : {}; };

/** How often one drops its rarer thing for each person who fought it, from 0 to 1. Tobias set these, and that not even the first one is sure. boss: the same for a boss that someone beats again. They replace `elite` and `champion` in RARER, which nothing reads anymore and which go once this and the lab are one. */
export const RARE_ODDS = { veteran: 0.01, elite: 0.02, champion: 0.1, boss: 0.2 };

export function useRarer(on: boolean) {
  RARER.on = on;
  for (const id of Object.keys(RARE_NEEDS) as RecipeId[]) {
    const recipe = RECIPES[id] as { needs: Items }, { [RARE_NEEDS[id]!]: _, ...needs } = recipe.needs;
    recipe.needs = { ...needs, ...rarePart(id) };
  }
}
useRarer(RARER.on);
