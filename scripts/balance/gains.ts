// "npm run balance:gains": what each person gains in an hour, silk and rare drops of any kind: alone at usual homes, in a group there, and in a group that goes to the strongholds too (rules/features/hunts.ts).
// A group is played by the allies of the lab, with a tank and a healer, because groups without those don't win against the scary Elites (kinds/dread.ts), which are on here. CALM=1 leaves them off.
// Everyone always goes where the most is to gain for the time that the way, the rest and the fight take. SEEDS=2 looks at more worlds, WHO=alone,three,good,average,nohealer at some groups, and AIM=xp has them go for XP, GEARED='level 5' changes what whoever is alone wears, RARE=3 or PRIZE=2 tries other rewards of the strongholds, SCARIES=2 fewer Elites there, and SLOW=2 has people take twice as long there as the allies do.
import './tries';
import { Adventure, NEW_ADVENTURE } from '../../src/rules/adventure';
import { WALK_SPEED } from '../../src/rules/config';
import { nextNight, ROUND_MS } from '../../src/rules/daytime';
import { densOf, HERO } from '../../src/rules/features/combat';
import type { Den } from '../../src/rules/features/dens';
import { STRONGHOLD } from '../../src/rules/features/hunts';
import type { ImpKind } from '../../src/rules/features/kinds';
import { useDread } from '../../src/rules/features/kinds/dread';
import { isWildMild } from '../../src/rules/features/kinds/dread';
import { lastsAt } from '../../src/rules/features/kinds/lasting';
import { XP } from '../../src/rules/features/levels';
import { powerOf, tierOf } from '../../src/rules/features/kinds/ranks';
import { RARE_ODDS } from '../../src/rules/features/rarer';
import { silkOf } from '../../src/rules/features/silk';
import { dangerOf } from '../../src/rules/features/tier-spread';
import { LANDS, WORLDS } from '../../src/rules/lands';
import { World } from '../../src/rules/world';
import { fight, GEAR, mean, quiet, random } from './camp-fight';
import { partyFight, PARTIES } from './party-fight';

const { SEEDS = '1', WHO = 'alone,three,good,average,nohealer', CALM, AIM = 'silk', GEARED = 'level 7', RARE, PRIZE, SCARIES, SLOW = '1' } = process.env, ODDS: Readonly<Record<string, number | undefined>> = RARE_ODDS;
if (RARE) STRONGHOLD.rare = Number(RARE);
if (SCARIES) STRONGHOLD.scary = Number(SCARIES);
if (PRIZE) STRONGHOLD.prize = Array(Number(PRIZE)).fill('violet_silk');
/** Ways are longer than a straight line, and after a fight people look around for a moment, in seconds. A Violet silk is 16 Pale, and a rare drop counts as much as one for deciding where to go. */
const AROUND = 1.25, PAUSE = 1.5, VIOLET = 16, DAY = ROUND_MS / 1000, DAYS = 4;
type Foe = { kind: ImpKind; rank: number; lasts: number };
interface Fought { seconds: number; /** How much health they lack afterwards. */ lacks: number; falls: number; lost: boolean }
const land = LANDS[WORLDS.divided](), known = new Map<string, Fought>();
function fought(foes: readonly Foe[], who: string, strong: boolean): Fought {
  const key = `${who} ${foes.map(f => f.kind + f.rank + ':' + f.lasts).join(' ')}`, had = known.get(key);
  if (had) return had;
  const seeds = strong ? [1, 2, 3, 4] : [1];
  let made: Fought;
  if (who === 'alone') { const all = seeds.map(n => fight(foes, 1, GEAR[GEARED]!.pieces, n)), lacks = mean(all.map(r => r.hurt)); made = { seconds: mean(all.map(r => r.seconds)), lacks, falls: 0, lost: lacks > 0.9 }; }
  else { const all = seeds.map(n => partyFight(foes, who, n)); made = { seconds: mean(all.map(r => r.seconds)) * (strong ? Number(SLOW) : 1), lacks: mean(all.map(r => r.lacks)), falls: mean(all.map(r => r.falls)), lost: all.filter(r => !r.done).length > all.length / 2 }; }
  known.set(key, made);
  return made;
}
const restFor = (part: number) => (part <= 0 ? 0 : HERO.rest / 1000 + part / HERO.heals * HERO.heal / 1000);

useDread(!CALM);
for (let seed = 1; seed <= Number(SEEDS); seed++) {
  const adventure = new Adventure(new World(land as never), NEW_ADVENTURE, { now: () => 1e12, random: random(seed * 7001 + 3), ...quiet() } as never, true, true);
  // As in farm.ts: two of the three big bosses are beaten and some days have gone by.
  adventure.remember('guide:step', 99); adventure.remember('seamantis:back', 1); adventure.remember('bellwether:back', 1); adventure.remember('tiers:days', [16, 0]);
  const dens = densOf(adventure).finish(), inner = dens as unknown as { size(den: Den): number; fromStart(den: Den): number };
  const homes = dens.all.map(den => {
    const strong = dens.strong(den), foes = dens.ranksOf(den, inner.size(den), true).map((rank, i): Foe => { const kind = strong?.[i]?.[0] ?? den.crew?.[i % den.crew.length] ?? den.kind; return { kind, rank, lasts: lastsAt(kind, dangerOf(adventure, den, inner.fromStart(den)), rank, !!strong, isWildMild(kind, rank)) }; });
    const silk = foes.reduce((n, f) => n + silkOf(tierOf(f.rank)), 0) * (strong ? STRONGHOLD.silk : 1) + (strong ? VIOLET * STRONGHOLD.prize.length : 0), rare = foes.reduce((n, f) => n + (ODDS[tierOf(f.rank)] ?? 0), 0) * (strong ? STRONGHOLD.rare : 1);
    const xp = foes.reduce((n, f) => n + Math.round((f.kind === 'bellstilt' ? XP.bellstilt : XP.enemy) * powerOf(f.kind, f.rank).worth), 0);
    return { den, strong: !!strong, foes, silk, rare, xp };
  });
  const walk = (who: string, withStrong: boolean, start: { x: number; z: number }) => {
    const due = new Map<Den, number>(), got = { xp: 0, silk: 0, rare: 0, strongs: 0, falls: 0, homes: 0, there: 0, thereSilk: 0, thereRare: 0 };
    let t = 0, health = 1, at = start;
    while (t < DAY * (DAYS + 1)) {
      let best: (typeof homes)[number] | null = null, most = 0, when = 0;
      for (const home of homes) {
        if ((home.strong && !withStrong) || Math.hypot(home.den.x - at.x, home.den.z - at.z) > 220) continue;
        const f = fought(home.foes, who, home.strong);
        if (f.lost) continue;
        const there = Math.max(t + Math.hypot(home.den.x - at.x, home.den.z - at.z) * AROUND / WALK_SPEED, due.get(home.den) ?? 0, t + restFor(who === 'alone' ? Math.min(1, f.lacks + 0.15) - health : 0.75 - health)), worth = (AIM === 'xp' ? home.xp : home.silk + VIOLET * home.rare) / (there - t + f.seconds + PAUSE);
        if (worth > most) { most = worth; best = home; when = there; }
      }
      if (!best) break;
      const f = fought(best.foes, who, best.strong), counts = t > DAY, from = t;
      health = Math.max(0, Math.min(1, health + Math.max(0, when - t - HERO.rest / 1000) * HERO.heals / (HERO.heal / 1000)) - f.lacks); t = when + f.seconds + PAUSE; at = best.den;
      if (counts) { got.xp += best.xp; got.silk += best.silk; got.rare += best.rare; got.falls += f.falls; got.homes++; if (best.strong) { got.strongs++; got.there += t - from; got.thereSilk += best.silk; got.thereRare += best.rare; } }
      due.set(best.den, dens.isCamp(best.den) ? nextNight(t * 1000) / 1000 : t + dens.backOf(best.den) / 1000);
    }
    const hours = (t - DAY) / 3600;
    return { xp: got.xp / hours, silk: got.silk / hours, rare: got.rare / hours, strongs: got.strongs / DAYS, falls: got.falls / hours, homes: got.homes / hours, thereSilk: got.there ? got.thereSilk / got.there * 3600 : 0, thereRare: got.there ? got.thereRare / got.there * 3600 : 0 };
  };
  const starts = homes.filter(h => h.strong).map(h => h.den), n = (x: number, d = 0) => x.toFixed(d).padStart(5);
  for (const who of WHO.split(',')) for (const withStrong of who === 'alone' ? [false] : [false, true]) {
    const all = starts.map(s => walk(who, withStrong, s)), b = all.reduce((a, r) => ((AIM === 'xp' ? r.xp > a.xp : r.silk + VIOLET * r.rare > a.silk + VIOLET * a.rare) ? r : a));
    console.log(`${seed} ${who.padEnd(8)} ${withStrong ? 'with strongholds' : 'usual homes     '} an hour for each: ${n(b.xp)} XP, ${n(b.silk)} Pale silk, ${n(b.rare, 1)} rare drops, ${n(b.homes)} homes, ${n(b.falls, 1)} falls${withStrong ? `, ${n(b.strongs, 1)} strongholds a day. Only at those: ${n(b.thereSilk)} silk, ${n(b.thereRare, 1)} rare` : ''}`);
  }
  for (const who of WHO.split(',')) if (who in PARTIES) console.log(`${seed} ${who.padEnd(8)} ${homes.filter(h => h.strong).map(h => { const f = fought(h.foes, who, true); return `${h.den.region?.id ?? h.den.kind} ${f.lost ? 'LOST' : `${f.seconds.toFixed(0)}s`} ${f.falls.toFixed(1)}f`; }).join(', ')}`);
}
