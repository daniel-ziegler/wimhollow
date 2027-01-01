// "npm run balance:strongholds": how the strongholds of the hunting grounds (rules/features/hunts.ts) go for one, three and four people, with the gear of the time when people meet each. Over 100% of their health lost means that somebody falls.
// Somebody alone should mostly lose there and three or four people win with some wounds. ONLY=bells looks at one, LASTS=off leaves out the health of lasting.ts, FIGHTS says how many fights each, and SCARY=1 fights the Elites of kinds/dread.ts.
// First, because it loads the whole game in its usual order. Beginning at one kind's file, the list of kinds is asked for before it is there.
import { fight, GEAR, mean } from './camp-fight';
import { useDread } from '../../src/rules/features/kinds/dread';
import { HUNTS, PEAKS, strongholdAt } from '../../src/rules/features/hunts';
import { LASTING, lastsAt } from '../../src/rules/features/kinds/lasting';
import { rankOf } from '../../src/rules/features/kinds/ranks';
import { dangerAt, SPREAD } from '../../src/rules/features/tier-spread';
import { levelThere } from '../../src/rules/hard-places';
import { LANDS, WORLDS } from '../../src/rules/lands';

useDread(process.env.SCARY === '1');
const { ONLY, LASTS, FIGHTS = '5' } = process.env, land = LANDS[WORLDS.divided]();
const places = [...(land.places?.regions ?? []).flatMap(({ id, x, z }) => (HUNTS[id]?.big ? [{ id, x, z, big: HUNTS[id]!.big! }] : [])), ...PEAKS.flatMap(p => (p.big ? [{ id: p.area as string, x: p.x, z: p.z, big: p.big }] : []))];
for (const { id, x, z, big } of places) {
  if (ONLY && !ONLY.split(',').includes(id)) continue;
  const level = levelThere({ map: land } as never, x, z) ?? 1;
  for (const [name, { pieces, late }] of Object.entries(GEAR)) {
    const danger = dangerAt(SPREAD.near + (SPREAD.far - SPREAD.near) * (level - 1) / 6, late), who = strongholdAt(big, danger);
    if (!who || (level > 4 && late < 0.5)) continue;
    const foes = who.map(([kind, tier]) => ({ kind, rank: rankOf(tier), lasts: LASTING.on && LASTS !== 'off' ? lastsAt(kind, danger, rankOf(tier), true) : 1 }));
    const says = (process.env.PEOPLE ?? '1,2,3,4').split(',').map(Number).map(people => { const all = Array.from({ length: Number(FIGHTS) }, (_, n) => fight(foes, people, pieces, n + 1, 0.6, 'strong')); return `${people}p ${mean(all.map(r => r.seconds)).toFixed(0).padStart(3)} s ${(mean(all.map(r => r.hurt)) * 100).toFixed(0).padStart(4)}%`; });
    console.log(`${id.padEnd(8)} ${name.padEnd(8)} danger ${danger.toFixed(2)}  ${says.join('   ')}   ${who.map(([kind, tier]) => `${tier} ${kind}`).join(', ')}`);
  }
}
console.log('full again each night');
