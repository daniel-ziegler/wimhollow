// "PLACE=world npm run balance:late-camps": a full group of the computer's allies (client/allies/) in the best gear against a camp in front of a late boss, where it stands in the world.
// ONLY=larder,barracks, WHO=good or average, RUNS, SEED, KIT=10 for good ordinary boards of level 10, and SAY=1 for what happens on the way.
import { FIRST_GROUP, placesFor } from '../../src/client/allies/roles';
import { KITS } from '../../src/client/allies/kits';
import type { Skill } from '../../src/client/allies/roles';
import { trial, type Member } from './trial';

const { ONLY = 'larder,barracks', WHO = 'good', RUNS = '10', SEED = '1000', KIT, SAY } = process.env;
const four = placesFor(FIRST_GROUP), sword = placesFor({ ...FIRST_GROUP, mine: 'tank', size: 3 }).find(p => p.role === 'damage')!;
const members: Member[] = [sword, ...(['tank', 'healer', 'damage'] as const).map(role => four.find(p => p.role === role)!)].map(place => ({ role: place.role, place, rows: KITS[10][place.name] ?? KITS[10].Sword! }));
for (const camp of ONLY.split(',')) {
  const runs = Array.from({ length: Number(RUNS) }, (_, n) => { const r = trial({ camp, members, skill: WHO as Skill, seed: Number(SEED) + n, best: !KIT, say: !!SAY }); console.log(`${camp} ${SEED}+${n} ${r.end} ${r.seconds.toFixed(0)} s, falls ${r.falls.join(' ')}, ${Math.round(r.left * 100)}% left, hurt most by ${Object.entries(r.by).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([who, much]) => `${who} ${much.toFixed(1)}`).join(', ')}`); return r; });
  console.log(`${camp}, ${WHO} players, ${KIT ? 'ordinary level 10' : 'best'} gear: ${runs.filter(r => r.end === 'won').length} of ${runs.length} won; ended ${JSON.stringify(Object.fromEntries([...new Set(runs.map(r => r.end))].map(e => [e, runs.filter(r => r.end === e).length])))}`);
}
