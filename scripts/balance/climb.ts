// "npm run balance:climb": how long each level up to the highest takes somebody who fights nonstop, alone and as four, and what they fight meanwhile.
// They always go where the most XP is for the time that the way, the rest and the fight take, as in balance:xp, in areas and camps up to their own level, and a shrine is a walk of a minute. Camps fill up again at nightfall.
// CAMPS=0 leaves the big camps out. CURVE=before is the way to level 10 before there were 16, with the area levels and XP of that time. STORM=3500 is the XP at which they beat the Tollstorm. TAKES=60,130,… tries other levels.
// Nobody fights nonstop: puzzles, ways, sewing and building come on top, so compare two curves and not the minutes with a clock. Fights are played with the boards of levels 4, 7 and 10. Above 10 each pocket makes people a little stronger (`GROWS`), as whole boards came out.
import { Adventure, NEW_ADVENTURE } from '../../src/rules/adventure';
import { WALK_SPEED } from '../../src/rules/config';
import { nextNight } from '../../src/rules/daytime';
import { CAMPS } from '../../src/rules/features/camp-grounds';
import { CLEARED } from '../../src/rules/features/camp-grounds/stage';
import { densOf } from '../../src/rules/features/combat';
import type { Den } from '../../src/rules/features/dens';
import type { ImpKind } from '../../src/rules/features/kinds';
import { lastsAt } from '../../src/rules/features/kinds/lasting';
import { powerOf } from '../../src/rules/features/kinds/ranks';
import { NUMBERS, XP } from '../../src/rules/features/levels';
import { dangerOf, stormAt, homeXp } from '../../src/rules/features/tier-spread';
import { levelThere, stepOf } from '../../src/rules/hard-places';
import { LANDS, WORLDS } from '../../src/rules/lands';
import { far } from '../../src/rules/numbers';
import { World } from '../../src/rules/world';
import { fight, GEAR, mean, quiet, random } from './camp-fight';
import high16 from './high-homes.json';
import { rested, restFor, WAY } from './resting';

const { env } = process, before = env.CURVE === 'before', takes = env.TAKES ? env.TAKES.split(',').map(Number) : (before ? NUMBERS.find(n => n.note === 'levels:gentler') : NUMBERS.at(-1))!.takes, STORM = Number(env.STORM ?? 3500), AROUND = 1.25, PAUSE = 1.5, SPARE = 0.15, SHRINE = 60;
/** The homes of the high mountain after the Tollstorm as `STORM=1 npm run balance:homelands` played them, because the players of camp-fight.ts get hurt far too much there alone: the part of fights that were won, seconds and the health that one cost, alone and as four, with the boards of some levels. */
const PLAYED = high16 as unknown as Record<string, Record<string, readonly [number, number, number]>>;
const playedAt = (g: Spot, level: number, people: number) => { const near = PLAYED[`${g.x.toFixed(0)},${g.z.toFixed(0)} ${[10, 11, 13, 16].reduce((a, b) => (Math.abs(b - level) < Math.abs(a - level) ? b : a))}`]?.[people]; return near && { seconds: near[1] || 20, hurt: near[0] < 0.6 ? 9 : Math.min(0.8, near[2]), most: 200 }; };
/** AREA_XP='8=2,high 13=1.4' gives so many times the XP in areas by their level. */
const areaXp = new Map((env.AREA_XP ?? '').split(',').filter(Boolean).map(one => { const [name, by] = one.split('=') as [string, string]; return [name, Number(by)] as const; }));
/** So much shorter and lighter fights get from level 10 to 16. */
const GROWS = 0.3;
/** A big camp: seconds, the part of their health it costs, and XP of its enemies on top of what clearing it gives. Roughly from balance:crowds. */
const CAMP = { seconds: 90, hurt: 0.6, foes: 60 };
/** The levels of camps before. */
const WAS: Record<number, number> = { 6: 5, 10: 7, 13: 9, 15: 10, 16: 10 };
/** Camps that average people alone rarely win. */
const NOT_ALONE = ['quiet', 'lamps', 'beds', 'shields', 'court', 'barracks', 'larder'];
type Spot = { readonly x: number; readonly z: number };
type Goal = Spot & { readonly den?: Den; readonly level: number; readonly xp: number; readonly name: string; readonly foes?: readonly { kind: ImpKind; rank: number; lasts: number }[] };
const land = LANDS[WORLDS.divided](), levelOf = (at: Spot) => levelThere({ map: land } as never, at.x, at.z) ?? 1;
const STAGES = [{ to: 3, gear: 'starter', days: 1 }, { to: 6, gear: 'level 4', days: 5 }, { to: 9, gear: 'level 7', days: 12 }, { to: 99, gear: 'level 10', days: 20 }] as const;
const made = new Map<string, ReturnType<typeof make>>();
function make(stage: (typeof STAGES)[number], storm: boolean) {
  const adventure = new Adventure(new World(land as never), NEW_ADVENTURE, { now: () => 1e12, random: random(7004), ...quiet() } as never, true, true);
  adventure.remember('guide:step', 99); for (const note of ['seamantis:back', ...(storm ? ['bellwether:back'] : [])]) adventure.remember(note, 1);
  adventure.remember('tiers:days', [stage.days, 0]); if (storm) adventure.remember('late:open', true);
  const dens = densOf(adventure).finish(), inner = dens as unknown as { size(den: Den): number; fromStart(den: Den): number };
  const homes = dens.all.map((den): Goal => {
    const strong = dens.strong(den), up = stormAt(adventure, den), here = levelOf(den);
    const foes = dens.ranksOf(den, inner.size(den), true).map((rank, i) => { const kind = strong?.[i]?.[0] ?? den.crew?.[i % den.crew.length] ?? den.kind; return { kind, rank, lasts: lastsAt(kind, dangerOf(adventure, den, inner.fromStart(den)), rank, !!strong) }; });
    const level = before ? (up ? 7 + up : stepOf(here)) : up ? 9 + up * 2 : here;
    const name = `${up ? 'high ' : ''}${level}`;
    return { x: den.x, z: den.z, den, foes, level, name, xp: (areaXp.get(name) ?? 1) * foes.reduce((n, f) => n + Math.round((f.kind === 'bellstilt' ? XP.bellstilt : XP.enemy) * powerOf(f.kind, f.rank).worth * (before ? [1, 1.8, 2.2, 2.6][up]! : homeXp(adventure, den))), 0) };
  });
  return { dens, homes };
}
if (env.AREAS) {
  // What each area gives somebody of that level who hunts only there.
  for (const people of (env.PEOPLE ?? '1,4').split(',').map(Number)) for (const level of (env.AREAS === '1' ? '5,6,8,10,11,13,15,16' : env.AREAS).split(',').map(Number)) {
    const stage = STAGES.find(s => level <= s.to)!, { homes, dens } = make(stage, level >= 10), grown = 1 - GROWS * Math.max(0, level - 10) / 6, cells: string[] = [];
    for (const [name, all] of Map.groupBy(homes, h => h.name)) {
      if (all[0]!.level > level + 0.5) continue;
      const known = new Map<Goal, { seconds: number; hurt: number; most: number }>();
      for (const g of all) { const near = playedAt(g, level, people); if (near && g.name.startsWith('high')) { known.set(g, near); continue; } const r = [1, 2].map(n => fight(g.foes as never, people, GEAR[stage.gear]!.pieces, n)); known.set(g, { seconds: mean(r.map(x => x.seconds)) * grown, hurt: mean(r.map(x => x.hurt)) * grown, most: r[0]!.health }); }
      const rates = all.filter((_, i) => i % Math.ceil(all.length / 4) === 0).map(start => {
        let t = 0, xp = 0, health = 1, at: Spot = start; const due = new Map<Goal, number>();
        while (t < 2400) { let best: Goal | null = null, most = 0, when = 0;
          for (const g of all) { const f = known.get(g)!; if (f.hurt > 0.85) continue; const there = Math.max(t + far(g, at) * AROUND / WALK_SPEED, due.get(g) ?? 0, t + restFor(health, Math.min(1, f.hurt + SPARE), f.most, WAY)), worth = g.xp / (there - t + f.seconds + PAUSE); if (worth > most) { most = worth; best = g; when = there; } }
          if (!best) break; const f = known.get(best)!; health = Math.max(0, rested(health, when - t, f.most, WAY) - f.hurt); t = when + f.seconds + PAUSE; at = best; xp += best.xp; due.set(best, dens.isCamp(best.den!) ? nextNight(t * 1000) / 1000 : t + dens.backOf(best.den!) / 1000); }
        return t ? xp / t * 60 : 0; });
      cells.push(`${name} (${all.filter(g => known.get(g)!.hurt <= 0.85).length}/${all.length}) ${mean(rates).toFixed(0)}`);
    }
    console.log(`${people}p level ${level}: ${cells.sort().join(', ')}`);
  }
  process.exit(0);
}
function worldAt(level: number, storm: boolean) { const stage = STAGES.find(s => level <= s.to)!, id = `${stage.gear} ${storm}`; let world = made.get(id); if (!world) made.set(id, world = make(stage, storm)); return world; }
for (const people of (env.PEOPLE ?? '1,4').split(',').map(Number)) {
  const known = new Map<string, { seconds: number; hurt: number; most: number }>();
  let t = 0, xp = 0, health = 1, at: Spot = { x: 0, z: 0 }, level = 1, started = 0;
  const due = new Map<string, number>(), key = (g: Spot) => `${g.x.toFixed(0)},${g.z.toFixed(0)}`, rows: string[] = [];
  const total = takes.reduce((a, b) => a + b, 0), from = new Map<string, number>(); let sum = 0;
  const camps = env.CAMPS === '0' ? [] : (land as unknown as { camps: readonly (Spot & { id: keyof typeof CAMPS })[] }).camps.filter(s => people > 1 || !NOT_ALONE.includes(s.id)).map((s): Goal => { const camp = CAMPS[s.id]; return { x: s.x, z: s.z, level: before ? WAS[camp.level]! : camp.level, xp: (camp.xp ?? CLEARED[camp.level]) + CAMP.foes, name: 'camps' }; });
  while (xp < total && t < 3600 * 40) {
    const stage = STAGES.find(s => level <= s.to)!, storm = xp >= STORM, world = worldAt(level, storm);
    if (!t) { at = world.homes.reduce((a, b) => (a.level <= b.level ? a : b)); }
    const grown = 1 - GROWS * Math.max(0, level - 10) / 6, fought = (g: Goal) => {
      if (!g.foes) return { seconds: CAMP.seconds * grown, hurt: CAMP.hurt * grown, most: 200 };
      const near = g.name.startsWith('high') && playedAt(g, before ? 10 : level, people); if (near) return near;
      const k = stage.gear + g.foes.map(f => f.kind + f.rank + ':' + f.lasts.toFixed(1)).sort().join(' '); let had = known.get(k);
      if (!had) { const all = [1, 2].map(n => fight(g.foes as never, people, GEAR[stage.gear]!.pieces, n)); known.set(k, had = { seconds: mean(all.map(r => r.seconds)), hurt: mean(all.map(r => r.hurt)), most: all[0]!.health }); }
      return { seconds: had.seconds * grown, hurt: had.hurt * grown, most: had.most };
    };
    let best: Goal | null = null, most = 0, when = 0;
    for (const g of [...world.homes, ...(storm || level >= 5 ? camps : [])]) {
      if (g.level > level + 0.5 || (g.den && far(g, at) > 160) || far(g, at) > 400) continue;
      const f = fought(g); if (f.hurt > 0.85) continue;
      const there = Math.max(t + far(g, at) * AROUND / WALK_SPEED, due.get(key(g)) ?? 0, t + restFor(health, Math.min(1, f.hurt + SPARE), f.most, WAY)), worth = g.xp / (there - t + f.seconds + PAUSE);
      if (worth > most) { most = worth; best = g; when = there; }
    }
    if (!best) { rows.push(`  nothing to fight at level ${level}`); break; }
    const f = fought(best); health = Math.max(0, rested(health, when - t, f.most, WAY) - f.hurt); t = when + f.seconds + PAUSE; at = best; xp += best.xp;
    from.set(best.name, (from.get(best.name) ?? 0) + best.xp);
    due.set(key(best), !best.den || world.dens.isCamp(best.den) ? nextNight(t * 1000) / 1000 : t + world.dens.backOf(best.den) / 1000);
    while (level <= takes.length && xp >= sum + takes[level - 1]!) {
      sum += takes[level - 1]!; t += SHRINE; const all = [...from.values()].reduce((a, b) => a + b, 0);
      rows.push(`  ${level}-${level + 1}: ${((t - started) / 60).toFixed(0).padStart(3)} min, ${(all / (t - started) * 60).toFixed(0).padStart(3)} XP a minute, from ${[...from].sort((a, b) => b[1] - a[1]).map(([n, x]) => `${n} ${Math.round(x / all * 100)}%`).join(', ')}`);
      level++; started = t; from.clear();
      // Nobody sees from the meadows that the high mountain gives more, so they go there once a part of it is for them.
      const up = level >= (before ? 8 : 11) && worldAt(level, xp >= STORM).homes.filter(h => h.name.startsWith('high') && h.level === level)[0];
      if (up && env.MOUNTAIN !== '0') { t += Math.min(150, far(up, at) * AROUND / WALK_SPEED); at = up; }
    }
  }
  console.log(`${people}p ${before ? 'before, to 10' : `to ${takes.length + 1}`}${camps.length ? '' : ', no camps'}: ${(t / 3600).toFixed(1)} hours for ${total} XP\n${rows.join('\n')}`);
}
process.exit(0);
