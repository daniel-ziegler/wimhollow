// Sliders for gathering on /?test=craft. They move the numbers of the rules themselves, because the page runs those too, so the light, the time for a good blow and what falls out all go along.
import { PACE, WOODS, type Wood } from '../../../rules/chopping';
import { ITEMS, listItems } from '../../../rules/items';
import { BLOW, ORES, type Ore } from '../../../rules/mining';
import { knobsFor, type Words } from '../../tune';

const TREES: Record<Wood, string> = { birch: 'Green trees', oak: 'Purple trees', redwood: 'White birches', golden: 'Golden Tree', moon: 'Moon Tree', ember: 'Ember Pine' };
const SHARED: { [K in 'tough' | 'eases']: Words } = { eases: ['Time for a good blow', 0.3, 3], tough: ['How much work it is', 0.1, 4] };
const gives = (items: object) => Object.fromEntries(listItems(items).map(([item]) => [item, [`Gives ${ITEMS[item].name.toLowerCase()}`, 0, 20] as Words]));

export function craftKnobs() {
  knobsFor('axe_stone', 'The light', PACE.quick, { shortest: ['Quickest light, in ms', 250, 590] });
  knobsFor('axe_stone', 'The slow light', PACE.big, { longest: ['Slowest light, in ms', 940, 2000], hard: ['How hard its blow is', 1, 8] });
  for (const wood of Object.keys(WOODS) as Wood[]) { knobsFor('axe_stone', TREES[wood], WOODS[wood], { ...SHARED, hides: ['How often something falls out', 0, 20] }); knobsFor('axe_stone', TREES[wood], WOODS[wood].gives, gives(WOODS[wood].gives)); }
  knobsFor('pick_stone', 'The blow', BLOW, { sweet: ['How long to hold, in ms', 350, 2000], quicker: ['How much is left after each good one', 0.5, 1], right: ['Time for a good blow, in ms', 20, 300], perfect: ['Time for a perfect one, in ms', 10, 150] });
  for (const ore of Object.keys(ORES) as Ore[]) { const { name, hides, gives: got } = ORES[ore]; knobsFor('pick_stone', name, ORES[ore], SHARED); knobsFor('pick_stone', name, hides, { rare: ['How often something rare is in it', 0, 20] }); knobsFor('pick_stone', name, got, gives(got)); }
}
