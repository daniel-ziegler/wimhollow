// "npm run balance:farm": how well each kind of enemy can be hunted in the world that everyone plays in, alone and with four. For each kind it looks for the best round:
// computer players walk from home to home of it, always to the one that gives the most for the time, and wait where nothing has come back yet.
// Nobody goes into a fight with less health than it usually takes: they rest first, as fast as HERO in combat.ts heals who is out of a fight. They have no food and heal in no other way.
// The fights are real ones on open grass (camp-fight.ts) and the ways are straight lines and a bit, so compare the numbers with each other and not with people.
// "npm run balance:farm -- whirl,hive" does only those. SEEDS=3 looks at three worlds. SCARY=1 measures it with the Elites of kinds/dread.ts.
import { useDread } from '../../src/rules/features/kinds/dread';
import { isWildMild } from '../../src/rules/features/kinds/dread';
import { lastsAt } from '../../src/rules/features/kinds/lasting';
import { Adventure, NEW_ADVENTURE } from '../../src/rules/adventure';
import { WALK_SPEED } from '../../src/rules/config';
import { densOf, HERO } from '../../src/rules/features/combat';
import type { Den } from '../../src/rules/features/dens';
import { nextNight, ROUND_MS } from '../../src/rules/daytime';
import { IMP_KIND_IDS, type ImpKind } from '../../src/rules/features/kinds';
import { tierOf } from '../../src/rules/features/kinds/ranks';
import { prizeOf, STRONGHOLD } from '../../src/rules/features/hunts';
import { RARE_ODDS } from '../../src/rules/features/rarer';
import { silkOf } from '../../src/rules/features/silk';
import { dangerOf, ranksFor } from '../../src/rules/features/tier-spread';
import { LANDS, WORLDS } from '../../src/rules/lands';
import { World } from '../../src/rules/world';
import { fight, GEAR, mean, quiet, random } from './camp-fight';

const [, , only = ''] = process.argv, SEEDS = Number(process.env.SEEDS ?? 1), PEOPLE = [1, 4] as const;
/** People win a rare drop from one of each tier this often, from 0 to 1. The tiers that aren't here have none. */
const RARE: Readonly<Record<string, number | undefined>> = RARE_ODDS;
/** Ways are longer than a straight line, and after a fight people look around for a moment, in seconds. */
const AROUND = 1.25, PAUSE = 1.5, SPARE = 0.15, FROM = ROUND_MS / 60_000, MINUTES = FROM * 3, /** How much Pale silk a Violet one is worth. */ VIOLET = 16, REACH = 160;
const { pieces } = GEAR['level 7']!, land = LANDS[WORLDS.divided]();
type Foe = { kind: ImpKind; rank: number; lasts?: number };
const known = new Map<string, { seconds: number; hurt: number }>();
/** How long a fight takes, by who is there. */
function lasts(foes: readonly Foe[], people: number) {
  const key = `${people} ${foes.map(f => f.kind + tierOf(f.rank) + (f.lasts ?? '')).sort().join(' ')}`, had = known.get(key);
  if (had) return had;
  const all = [1, 2].map(n => fight(foes, people, pieces, n)), made = { seconds: mean(all.map(r => r.seconds)), hurt: mean(all.map(r => r.hurt)) };
  known.set(key, made);
  return made;
}

/** Seconds until somebody has this much of their health back. */
const restFor = (part: number) => (part <= 0 ? 0 : HERO.rest / 1000 + part / HERO.heals * HERO.heal / 1000);

type Row = { perMinute: number; /** For each person, counted in Pale silk. */ silk: number; rare: number; /** Beaten a day. */ strongs: number; hurt: number; round: number; at: Den; homes: number };
useDread(process.env.SCARY === '1');
for (let seed = 1; seed <= SEEDS; seed++) {
  let now = 1e12;
  const luck = random(seed * 7001 + 3), adventure = new Adventure(new World(land as never), NEW_ADVENTURE, { now: () => now, random: luck, ...quiet() } as never, true, true);
  // Two of the three big bosses are beaten and some days have gone by: half of what makes homes harder late in a game.
  adventure.remember('guide:step', 99); adventure.remember('seamantis:back', 1); adventure.remember('bellwether:back', 1); adventure.remember('tiers:days', [16, 0]);
  const dens = densOf(adventure).finish(), inner = dens as unknown as { size(den: Den): number; fromStart(den: Den): number }
  /** Who is in a home when it fills up. */
  const fill = (den: Den): Foe[] => { const strong = dens.strong(den), ranks = dens.ranksOf(den, inner.size(den), true); return ranks.map((rank, i) => ({ kind: strong?.[i]?.[0] ?? den.crew?.[i % den.crew.length] ?? den.kind, rank })).map(f => ({ ...f, lasts: lastsAt(f.kind, dangerOf(adventure, den, inner.fromStart(den)), f.rank, !!strong, isWildMild(f.kind, f.rank)) })); };
  /** How many rare drops each person gets on average for a home, asked many times because high tiers are rare. */
  const odds = new Map<string, number>(), rareIn = (den: Den, kind: ImpKind) => {
    const key = `${den.x},${den.z},${kind}`, had = odds.get(key), times = 60 * (dens.strong(den) && !process.env.OLD ? 1 / STRONGHOLD.rare : 1);
    if (had !== undefined) return had;
    let wins = 0; for (let i = 0; i < 60; i++) for (const f of fill(den)) if (f.kind === kind) wins += RARE[tierOf(f.rank)] ?? 0;
    odds.set(key, wins / times); return wins / times;
  };
  const hunt = (kind: ImpKind, start: Den, all: readonly Den[], people: number): Row => {
    const near = all.filter(d => Math.hypot(d.x - start.x, d.z - start.z) < REACH).map(den => ({ den, due: 0, foes: fill(den), last: -1 })), rounds: number[] = [], used = new Set<Den>();
    let t = 0, health = 1, at: { x: number; z: number } = start, kills = 0, hurt = 0, silk = 0, strongs = 0, rares = 0;
    while (t < MINUTES * 60) {
      let best: (typeof near)[number] | null = null, most = -1, when = 0;
      for (const home of near) {
        const many = home.foes.filter(f => f.kind === kind).length, next = lasts(home.foes, people), there = Math.max(t + Math.hypot(home.den.x - at.x, home.den.z - at.z) * AROUND / WALK_SPEED, home.due, t + restFor(Math.min(1, next.hurt + SPARE) - health)), worth = next.hurt > 0.9 ? 0 : many / (there - t + next.seconds + PAUSE);
        if (worth > most) { most = worth; best = home; when = there; }
      }
      if (!best || most <= 0) break;
      const { seconds, hurt: lost } = lasts(best.foes, people), counts = when > FROM * 60;
      health = Math.max(0, Math.min(1, health + Math.max(0, when - t - HERO.rest / 1000) * HERO.heals / (HERO.heal / 1000)) - lost); t = when + seconds + PAUSE; at = best.den;
      if (counts) { used.add(best.den); hurt += lost; rares += rareIn(best.den, kind); for (const f of best.foes) { if (f.kind === kind) kills++; silk += silkOf(tierOf(f.rank)) * (dens.strong(best.den) ? STRONGHOLD.silk : 1); } if (dens.strong(best.den)) { silk += VIOLET * (process.env.OLD ? 1 : prizeOf(dens.strong(best.den)!).reduce((n, item) => n + (item === 'violet_silk' ? 1 : 1 / 4), 0)); strongs++; } if (best.last >= 0) rounds.push(t - best.last); }
      best.last = t; best.due = process.env.OLD ? t + (dens.strong(best.den) ? 360 : best.den.hunt ? 60 : 180) : dens.isCamp(best.den) ? nextNight(t * 1000) / 1000 : t + dens.backOf(best.den) / 1000; best.foes = fill(best.den);
    }
    const minutes = MINUTES - FROM, rare = rares;
    return { perMinute: kills / minutes, silk: silk / minutes, rare: rare / minutes, strongs: strongs / (minutes / FROM), hurt: hurt / minutes, round: mean(rounds), at: start, homes: used.size };
  };
  const report = (r: Row) => `${r.perMinute.toFixed(1).padStart(5)} a min, rare for each after ${r.rare ? String(Math.round(1 / r.rare)).padStart(4) : '   -'} min, ${String(r.homes).padStart(2)} homes, silk ${r.silk.toFixed(1).padStart(4)} a min, back after ${String(Math.round(r.round)).padStart(3)} s, loses ${String(Math.round(r.hurt * 100)).padStart(3)}% health a min, ${r.strongs.toFixed(1)} strongholds a day`;
  for (const kind of IMP_KIND_IDS) {
    if (only && !only.split(',').includes(kind)) continue;
    // Mixed homes count too: whoever hunts one kind goes wherever it lives.
    const all = dens.all.filter(d => d.kind === kind || d.crew?.slice(0, 3).includes(kind)), tries = all.filter(d => all.filter(o => Math.hypot(o.x - d.x, o.z - d.z) < 40).length >= 1).sort((a, b) => all.filter(o => Math.hypot(o.x - b.x, o.z - b.z) < 45).length - all.filter(o => Math.hypot(o.x - a.x, o.z - a.z) < 45).length).slice(0, 10);
    for (const people of PEOPLE) {
      const best = tries.map(start => hunt(kind, start, all, people)).reduce((a, b) => (b.perMinute > a.perMinute ? b : a));
      console.log(`${seed} ${kind.padEnd(9)} ${people}p ${(best.at.region?.id ?? (best.at.onMountain ? 'mountain' : 'wild')).padEnd(8)} ${`${Math.round(best.at.x)},${Math.round(best.at.z)}`.padEnd(9)} ${report(best)}`);
    }
  }
}
