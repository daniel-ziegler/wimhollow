// "npm run balance:xp": how much XP a minute each person gets from hunting nonstop, at four stages of the game, alone and as four, and what everything that gives XP once comes to.
// Computer players always go to the home that gives the most for the time that the way, the rest and the fight take, in areas up to the level that people go to at that stage. They eat star berries in between (see resting.ts).
// Nobody hunts nonstop: whoever wants the pace of real play counts puzzles, ways, sewing and building too. SEEDS=2 looks at more worlds.
import { Adventure, NEW_ADVENTURE } from '../../src/rules/adventure';
import { WALK_SPEED } from '../../src/rules/config';
import { nextNight, ROUND_MS } from '../../src/rules/daytime';
import { climbAt } from '../../src/rules/climb';
import { densOf } from '../../src/rules/features/combat';
import type { Den } from '../../src/rules/features/dens';
import type { ImpKind } from '../../src/rules/features/kinds';
import { lastsAt } from '../../src/rules/features/kinds/lasting';
import { STRONGHOLD } from '../../src/rules/features/hunts';
import { levelOfChampion, powerOf, tierOf } from '../../src/rules/features/kinds/ranks';
import { silkOf } from '../../src/rules/features/silk';
import { XP } from '../../src/rules/features/levels';
import { dangerOf, stormAt, stormXp } from '../../src/rules/features/tier-spread';
import { levelThere } from '../../src/rules/hard-places';
import { LANDS, WORLDS } from '../../src/rules/lands';
import { puzzleXp } from '../../src/rules/puzzle-xp';
import { World } from '../../src/rules/world';
import { fight, GEAR, mean, quiet, random } from './camp-fight';
import { berriesFor, rested, restFor, WAY, WAYS, type Way } from './resting';

const { SEEDS = '1' } = process.env, AROUND = 1.25, PAUSE = 1.5, SPARE = 0.15, DAY = ROUND_MS / 1000;
/** areas: the hardest that people go to. bosses, days: how far the world has come, which makes homes harder. */
const STAGES = [
  { gear: 'starter', areas: 2.5, bosses: ['seamantis:back'], days: 1 },
  { gear: 'level 4', areas: 5, bosses: ['seamantis:back'], days: 5 },
  { gear: 'level 7', areas: 8, bosses: ['seamantis:back', 'bellwether:back'], days: 16 },
  { gear: 'level 10', areas: 15, bosses: ['seamantis:back', 'bellwether:back'], days: 30 },
] as const;
type Foe = { kind: ImpKind; rank: number; lasts: number };
const land = LANDS[WORLDS.divided]();
for (let seed = 1; seed <= Number(SEEDS); seed++) for (const { gear, areas, bosses, days } of STAGES.filter(s => !process.env.STAGE || s.gear === process.env.STAGE)) {
  const adventure = new Adventure(new World(land as never), NEW_ADVENTURE, { now: () => 1e12, random: random(seed * 7001 + 3), ...quiet() } as never, true, true);
  adventure.remember('guide:step', 99); for (const note of bosses) adventure.remember(note, 1); adventure.remember('tiers:days', [days, 0]);
  // STORM=1 looks at the high mountain as it is after the Tollstorm (`stormAt` in tier-spread.ts).
  if (process.env.STORM) adventure.remember('late:open', true);
  if (seed === 1 && gear === 'starter') {
    const puzzles = [...adventure.things.values()].filter(t => 'solved' in t.state);
    console.log(`once: ${puzzles.length} puzzles ${puzzles.reduce((n, t) => n + puzzleXp(t, XP.solved), 0)} XP`);
  }
  const dens = densOf(adventure).finish(), inner = dens as unknown as { size(den: Den): number; fromStart(den: Den): number };
  const homes = dens.all.filter(den => (levelThere(adventure.land, den.x, den.z) ?? 1) <= areas).map(den => {
    const strong = dens.strong(den), foes = dens.ranksOf(den, inner.size(den), true).map((rank, i): Foe => { const kind = strong?.[i]?.[0] ?? den.crew?.[i % den.crew.length] ?? den.kind; return { kind, rank, lasts: lastsAt(kind, dangerOf(adventure, den, inner.fromStart(den)), rank, !!strong) }; });
    return { den, foes, xp: foes.reduce((n, f) => n + Math.round((f.kind === 'bellstilt' ? XP.bellstilt : XP.enemy) * powerOf(f.kind, f.rank).worth * stormXp(adventure, den)), 0) };
  });
  for (const people of (process.env.PEOPLE ?? '1,4').split(',').map(Number)) {
    const known = new Map<string, { seconds: number; hurt: number; most: number }>(), fought = (foes: readonly Foe[]) => {
      const key = foes.map(f => f.kind + f.rank + ':' + f.lasts.toFixed(1)).sort().join(' '); let had = known.get(key);
      if (!had) { const all = [1, 2].map(n => fight(foes, people, GEAR[gear]!.pieces, n)); known.set(key, had = { seconds: mean(all.map(r => r.seconds)), hurt: mean(all.map(r => r.hurt)), most: all[0]!.health }); }
      return had;
    };
    // Silk counted in Pale silk, without what strongholds give.
    const silkFrom = (h: (typeof homes)[number]) => h.foes.reduce((n, f) => n + silkOf(tierOf(f.rank), levelOfChampion(f.rank)), 0) * (dens.strong(h.den) ? STRONGHOLD.silk : 1);
    let silk = 0;
    let waited = 0, starts: number[] = [], berries = 0, how: Way = WAY;
    const hunt = (start: Den, among = homes) => {
      silk = 0; waited = 0; starts = []; berries = 0;
      const due = new Map<Den, number>(); let t = 0, health = 1, xp = 0, at: { x: number; z: number } = start;
      while (t < DAY * 2) {
        let best: (typeof homes)[number] | null = null, most = 0, when = 0;
        for (const home of among) {
          const way = Math.hypot(home.den.x - at.x, home.den.z - at.z);
          if (way > 160) continue;
          const f = fought(home.foes);
          if (f.hurt > 0.85) continue;
          const there = Math.max(t + way * AROUND / WALK_SPEED, due.get(home.den) ?? 0, t + restFor(health, Math.min(1, f.hurt + SPARE), f.most, how)), worth = home.xp / (there - t + f.seconds + PAUSE);
          if (worth > most) { most = worth; best = home; when = there; }
        }
        if (!best) break;
        const f = fought(best.foes), counts = t > DAY / 2;
        if (counts) { waited += Math.max(0, when - Math.max(t + Math.hypot(best.den.x - at.x, best.den.z - at.z) * AROUND / WALK_SPEED, due.get(best.den) ?? 0)); xp += best.xp; silk += silkFrom(best); const now = rested(health, when - t, f.most, how); starts.push(now); berries += berriesFor(health, now, f.most, how); }
        health = Math.max(0, rested(health, when - t, f.most, how) - f.hurt); t = when + f.seconds + PAUSE; at = best.den;
        due.set(best.den, dens.isCamp(best.den) ? nextNight(t * 1000) / 1000 : t + dens.backOf(best.den) / 1000);
      }
      silk *= t > DAY / 2 ? 60 / (t - DAY / 2) : 0;
      waited *= t > DAY / 2 ? 100 / (t - DAY / 2) : 0;
      return t > DAY / 2 ? xp / (t - DAY / 2) * 60 : 0;
    };
    const ratesNow = (part: number[]) => homes.filter((_, i) => i % Math.ceil(homes.length / 8) === 0).map(h => { const rate = hunt(h.den); part.push(waited); return rate; }).sort((a, b) => a - b);
    const waits: number[] = [], rates = ratesNow(waits), can = homes.filter(h => fought(h.foes).hurt <= 0.85).length;
    const areas = Map.groupBy(homes.filter(h => h.den.onMountain && !dens.strong(h.den)), h => climbAt(land as never, h.den.x, h.den.z));
    for (const [area, all] of areas) console.log(`  ${area} ${people}p: ${all.filter(h => fought(h.foes).hurt <= 0.85).length} of ${all.length} homes can be won, mean ${mean(all.map(h => h.xp)).toFixed(0)} XP in ${mean(all.map(h => fought(h.foes).seconds)).toFixed(0)} s for ${(mean(all.map(h => fought(h.foes).hurt)) * 100).toFixed(0)}% of their health; hunting there ${hunt(all[0]!.den, all).toFixed(0)} XP a minute`);
    const high = homes.filter(h => stormAt(adventure, h.den)), low = homes.filter(h => !stormAt(adventure, h.den));
    if (high.length) for (const [name, all] of [['the high mountain', high], ['everywhere else', low]] as const) { const silks: number[] = [], from = all.filter((_, i) => i % Math.ceil(all.length / 8) === 0).map(h => { const rate = hunt(h.den, all); silks.push(silk); return rate; }).sort((a, b) => a - b); console.log(`  ${people}p ${name}: ${from[0]!.toFixed(0)} to ${from.at(-1)!.toFixed(0)} XP a minute, middle ${from[from.length >> 1]!.toFixed(0)}, on average ${mean(from).toFixed(0)}, with ${mean(silks).toFixed(1)} silk`); }
    console.log(`${seed} ${gear.padEnd(8)} ${people}p ${homes.length} homes (${can} can be won), mean ${mean(homes.map(h => h.xp)).toFixed(0)} XP a home; hunting nonstop ${rates[0]!.toFixed(0)} to ${rates.at(-1)!.toFixed(0)} XP a minute, middle ${rates[rates.length >> 1]!.toFixed(0)}; standing still to rest ${mean(waits).toFixed(0)}% of the time`);
    // RESTS=1 compares three ways to get health back, with the same fights.
    if (process.env.RESTS) for (how of WAYS) { const part: number[] = [], all = ratesNow(part), perHour = berries / (DAY * 1.5) * 3600, low = [...starts].sort((a, b) => a - b); console.log(`  ${how.padEnd(7)} middle ${all[all.length >> 1]!.toFixed(0)} XP a minute, standing still to rest ${mean(part).toFixed(0)}% of the time, into a fight with ${(mean(starts) * 100).toFixed(0)}% of their health, every tenth with less than ${(low[Math.floor(low.length / 10)]! * 100).toFixed(0)}%, ${perHour.toFixed(0)} berries an hour`); }
  }
}
