// Sliders for gathering on /?test=craft. They move the numbers of the rules themselves, because the page runs those too, so the light, the time for a good blow and what falls out all go along.
import { AXE_IDS, AXES, PACE, WOODS, type Wood } from '../../../rules/chopping';
import { TIERS, TIMES } from '../../../rules/hardness';
import { ITEMS, listItems } from '../../../rules/items';
import { BLOW, ORES, PICK_IDS, PICKS, type Ore } from '../../../rules/mining';
import { knobsFor, type Words } from '../../tune';

const TREES: Record<Wood, string> = { birch: 'Green trees', oak: 'Purple trees', redwood: 'White birches', golden: 'Golden Tree', moon: 'Moon Tree', ember: 'Ember Pine' };
const SHARED: { [K in 'eases']: Words } = { eases: ['Time for a good blow', 0.3, 3] };
const levels = [...AXE_IDS.map(id => ({ id, on: 'axe_stone', level: AXES[id].level }) as const), ...PICK_IDS.map(id => ({ id, on: 'pick_stone', level: PICKS[id].level }) as const)];
const gives = (items: object) => Object.fromEntries(listItems(items).map(([item]) => [item, [`Gives ${ITEMS[item].name.toLowerCase()}`, 0, 20] as Words]));

export function craftKnobs() {
  knobsFor('axe_stone', 'The light', PACE.quick, { shortest: ['Quickest light, in ms', 250, 590] });
  knobsFor('axe_stone', 'The slow light', PACE.big, { longest: ['Slowest light, in ms', 940, 2000], hard: ['How hard its blow is', 1, 8] });
  for (const wood of Object.keys(WOODS) as Wood[]) { knobsFor('axe_stone', TREES[wood], WOODS[wood], { ...SHARED, hides: ['How often something falls out', 0, 20] }); knobsFor('axe_stone', TREES[wood], WOODS[wood].gives, gives(WOODS[wood].gives)); }
  knobsFor('pick_stone', 'The blow', BLOW, { sweet: ['How long to hold, in ms', 350, 2000], quicker: ['How much is left after each good one', 0.5, 1], right: ['Time for a good blow, in ms', 20, 300], perfect: ['Time for a perfect one, in ms', 10, 150], keeps: ['How much of a row a bad one leaves', 0, 1] });
  for (const ore of Object.keys(ORES) as Ore[]) { const { name, hides, gives: got } = ORES[ore]; knobsFor('pick_stone', name, ORES[ore], SHARED); knobsFor('pick_stone', name, hides, { rare: ['How often something rare is in it', 0, 20] }); knobsFor('pick_stone', name, got, gives(got)); }
  // The table of times is one for trees and rocks, so the same number shows at both. A tool that bounces off has no slider.
  const all = [...Object.entries(WOODS).map(([wood, { tier }]) => ({ on: 'axe_stone', tier, name: TREES[wood as Wood] })), ...Object.values(ORES).map(({ name, tier }) => ({ on: 'pick_stone', tier, name }))];
  for (const tier of TIERS) for (const { id, on, level } of levels) {
    const names = all.filter(a => a.on === on && a.tier === tier).map(a => a.name), row = TIMES[tier] as readonly (number | null)[];
    if (names.length && row[level - 1] != null) knobsFor(on, `Seconds for: ${names.join(', ')}`, row as unknown as Record<string, number>, { [level - 1]: [ITEMS[id].name, 1, 60] });
  }
}
