// "npm run balance:camps": computer players against the camps and packs that really live in the world `wide`, alone and in pairs, with the gear people have
// by the time they get there and with much less. Compare the numbers with each other and not with people (see tiers.ts).
// "npm run balance:camps -- mountain 6 0.6" does only the homes there, six fights each, with players who see 60% of attacks coming. EACH=1 lists every fight.
import { Adventure, NEW_ADVENTURE } from '../../src/rules/adventure';
import { campSize, evenOut } from '../../src/rules/features/camps';
import { densOf } from '../../src/rules/features/combat';
import type { Den } from '../../src/rules/features/dens';
import { isWildMild } from '../../src/rules/features/kinds/dread';
import { MOST_FOR } from '../../src/rules/features/kinds/for-few';
import { lastsAt } from '../../src/rules/features/kinds/lasting';
import { rankText } from '../../src/rules/features/kinds/ranks';
import { dangerAt, ranksAt } from '../../src/rules/features/tier-spread';
import { LANDS, WORLDS } from '../../src/rules/lands';
import { World } from '../../src/rules/world';
import { fight, GEAR, mean, quiet, random, type Result } from './camp-fight';

const round = (n: number) => Math.round(n * 10) / 10;
const [, , only = '', times = '3', skill = '0.6'] = process.argv;

type Home = { zone: string; way: number; den: Den; size: (danger: number, luck: () => number) => number };
/** Every home of a new world, and how many live there. */
function homesOf(seed: number): Home[] {
  const land = LANDS[WORLDS.wide](), luck = random(seed * 7001 + 3), adventure = new Adventure(new World(land as never), NEW_ADVENTURE, { now: () => 1e12, random: luck, ...quiet() } as never, true, true);
  const dens = densOf(adventure), inner = dens as unknown as { size(den: Den): number; fromStart(den: Den): number };
  return dens.all.map(den => {
    const way = inner.fromStart(den) + (den.onMountain ? 300 : den.inHollow ? 60 : 0);
    return { zone: den.onMountain ? 'mountain' : den.inHollow ? 'hollow' : way < 200 ? 'near' : way < 400 ? 'further' : 'far', way, den, size: (danger, roll) => (den.crew && !den.group ? campSize(danger, roll) : inner.size(den)) };
  });
}

const told = new Map<string, Result[]>(), homes = homesOf(1), listed: { line: string; hurt: number; seconds: number }[] = [];
if (!only) for (const zone of ['near', 'further', 'far', 'hollow', 'mountain']) { const here = homes.filter(h => h.zone === zone); console.log(`${zone.padEnd(9)} ${here.length} homes, ${here.filter(h => h.den.crew).length} of them camps`); }
for (const home of homes) if (!only || home.zone === only) for (const [gear, { pieces, late }] of Object.entries(GEAR)) for (const people of [1, 2]) for (let n = 0; n < Number(times); n++) {
  const luck = random(Math.round(home.way * 97) + n * 31 + people), { den } = home, danger = dangerAt(home.way, late), most = home.size(danger, luck), many = people === 1 ? Math.min(MOST_FOR.home, most) : most;
  const rolled = ranksAt(danger, many, luck), ranks = den.crew && people > 1 ? evenOut(den.crew[0]!, rolled, !!den.group) : rolled, foes = ranks.map((rank, i) => ({ kind: den.crew?.[i % den.crew.length] ?? den.kind, rank })).map(f => ({ ...f, lasts: lastsAt(f.kind, danger, f.rank, false, isWildMild(f.kind, f.rank)) })), result = fight(foes, people, pieces, n + 1, Number(skill), 'home');
  const key = `${home.zone.padEnd(9)} ${gear.padEnd(8)} ${people}p ${den.crew ? 'camp' : 'pack'}`;
  told.set(key, [...(told.get(key) ?? []), result]);
  listed.push({ line: `${key} ${foes.map(f => f.kind + (f.rank ? `.${rankText(f.rank)}` : '')).join(',')}`, hurt: result.hurt, seconds: result.seconds });
}
const share = (list: Result[], is: (r: Result) => boolean) => `${Math.round(list.filter(is).length / list.length * 100)}%`.padStart(4);
for (const [key, list] of [...told].sort(([a], [b]) => a.localeCompare(b))) console.log(`${key}  ${String(round(mean(list.map(r => r.seconds)))).padStart(5)} s  health lost ${String(Math.round(mean(list.map(r => r.hurt)) * 100)).padStart(4)}%  would fall ${share(list, r => r.hurt >= 1)}  unhurt ${share(list, r => r.hurt < 0.03)}  over 45 s ${share(list, r => r.seconds > 45)}  at once ${Math.max(...list.map(r => r.most))}`);
if (process.env.EACH) for (const l of listed.sort((a, b) => b.hurt - a.hurt)) console.log(`${String(Math.round(l.hurt * 100)).padStart(4)}% ${String(round(l.seconds)).padStart(5)} s  ${l.line}`);
