// "npm run balance:grind": one group of four goes the whole way from the Tollstorm to the Midnight Seamantis. They hunt on the land as it is then, clear camps once a night, get the XP, silk and patches that the rules give, sew better boards from them, and try each boss.
// Every fight with a boss is played out (allies.ts). WHO=good or average. FIRST=8 lets them try the first boss at that level already. SEED.
// Not played out: ways are straight lines times AROUND, a patch that they don't know is replaced by another of its worth, a camp takes as long as `balance:places` measured, and materials other than silk are taken as found. Nobody pauses, cooks, sews or talks, so real evenings are longer.
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { KITS } from '../../src/client/allies/kits';
import { Adventure, NEW_ADVENTURE } from '../../src/rules/adventure';
import { WALK_SPEED } from '../../src/rules/config';
import { nextNight, ROUND_MS } from '../../src/rules/daytime';
import { densOf, HERO } from '../../src/rules/features/combat';
import type { Den } from '../../src/rules/features/dens';
import { STRONGHOLD } from '../../src/rules/features/hunts';
import type { ImpKind } from '../../src/rules/features/kinds';
import { lastsAt } from '../../src/rules/features/kinds/lasting';
import { levelOfChampion, powerOf, tierOf } from '../../src/rules/features/kinds/ranks';
import { lift, XP, xpUpTo } from '../../src/rules/features/levels';
import { silkFor } from '../../src/rules/features/silk';
import { trickle } from '../../src/rules/features/teaching';
import { dangerOf, stormXp } from '../../src/rules/features/tier-spread';
import { levelThere } from '../../src/rules/hard-places';
import { THREAD, threadOf, TOP_THREAD } from '../../src/rules/golden-thread';
import { RECIPES, recipesOf, type ItemId } from '../../src/rules/items';
import { isPatch } from '../../src/rules/patchwork';
import { LANDS, WORLDS } from '../../src/rules/lands';
import { World } from '../../src/rules/world';
import { fight, GEAR, mean, quiet, random } from './camp-fight';

const { WHO = 'good', SEED = '1', FIRST = '10' } = process.env, PEOPLE = 4, AROUND = 1.25, PAUSE = 1.5, SPARE = 0.15, NIGHT = ROUND_MS / 1000;
const AWAKE = WHO === 'good' ? 0.8 : 0.5, ROLES = ['Tank', 'Healer', 'Sword', 'Archer'] as const;
/** The camp that such a group clears each night on its way round, with what they gave each person and how long one took with the way there. The two late ones come before their bosses. */
const CAMPS = { count: 1, xp: 350, late: 550, seconds: 150 + 90 };
/** What the best boards need on top of the good ones of level 10 (best_tank and so on in feel-try.ts). */
const BEST: Record<(typeof ROLES)[number], ItemId[]> = {
  Tank: ['lightning_patch', 'quick_feather', 'life_patch', 'full_moon', 'bramble_thorn', 'acorn_rattle'], Healer: ['hand_mirror', 'rainbow_ribbon', 'tinderbox', 'acorn_cup', 'lightning_patch', 'bramble_thorn'],
  Sword: ['lucky_penny', 'bramble_thorn', 'seedling', 'acorn_cup'], Archer: ['pinwheel', 'fairy_ring', 'gem_heart', 'quilted_heart', 'puffcap'],
};
const recipeOf = (item: ItemId) => recipesOf(true).find(id => RECIPES[id].makes === item);
const WORTH: Record<string, number> = { pale_silk: 1, blue_silk: 4, violet_silk: 16, golden_silk: 64 };
/** What a patch costs in Pale silk, with the patches it is made of. */
const costs = (item: ItemId): number => { const id = recipeOf(item); return id ? Object.entries(RECIPES[id].needs).reduce((n, [need, many]) => n + (WORTH[need] ?? (isPatch(need as ItemId) ? costs(need as ItemId) : 0)) * many, 0) : 0; };
const patches = (level: 7 | 10, role: (typeof ROLES)[number]) => KITS[level][role]!.map(([item]) => item).filter(isPatch);

const land = LANDS[WORLDS.divided](), luck = random(Number(SEED) * 7001 + 3);
let clock = 1e12;
const adventure = new Adventure(new World(land as never), NEW_ADVENTURE, { now: () => clock, random: luck, ...quiet() } as never, true, true);
adventure.remember('guide:step', 99); for (const note of ['seamantis:back', 'bellwether:back']) adventure.remember(note, 1); adventure.remember('tiers:days', [16, 0]); adventure.remember('late:open', true);
const people = ROLES.map((role, i) => {
  const p = adventure.world.join(`P${i}`, 0); adventure.joined(p); lift(adventure, p, 7);
  // Their board of level 7, and about half of the other patches from puzzles and enemies on the way.
  for (const item of patches(7, role)) { const id = recipeOf(item); if (id) adventure.learnFor(p, id); }
  for (const id of recipesOf(true)) if (isPatch(RECIPES[id].makes) && luck() < 0.5) adventure.learnFor(p, id);
  return { p, role, silk: 0, threads: 0, has: new Set<ItemId>(patches(7, role)), xp: xpUpTo(7) };
});
let t = 0, level = 7, kit: 7 | 10 | 'best' = 7, beaten = 0;
const say = (text: string) => console.log(`${String(Math.floor(t / 3600)).padStart(2)}:${String(Math.floor(t / 60) % 60).padStart(2, '0')}  ${text}`);
const earn = (xp: number) => { for (const one of people) one.xp += xp; while (level < 10 && people[0]!.xp >= xpUpTo(level + 1)) { level++; for (const { p } of people) lift(adventure, p, level); say(`level ${level}`); } };
/** Everyone sews what their next board needs, the cheapest first, as far as they know it and have the silk. */
function sew() {
  const aims = (one: (typeof people)[number]) => (kit === 7 ? patches(10, one.role) : BEST[one.role]);
  for (const one of people) for (const item of aims(one).filter(i => !one.has.has(i)).sort((a, b) => costs(a) - costs(b))) {
    const id = recipeOf(item), knows = !id || adventure.hasLearned(one.p, id), other = knows ? item : recipesOf(true).map(r => RECIPES[r].makes).find(o => isPatch(o) && !one.has.has(o) && !aims(one).includes(o) && adventure.hasLearned(one.p, recipeOf(o)!) && costs(o) >= costs(item) * 0.7);
    // What they don't know yet, another one of about the same worth stands in for.
    if (other && one.silk >= costs(other)) { one.silk -= costs(other); one.has.add(item).add(other); }
  }
  // Then Golden Threads, which each fight counts as many of as the one with the fewest has.
  if (kit === 'best' && THREAD.on) for (const one of people) if (!aims(one).some(i => !one.has.has(i))) for (let next = costs(threadOf(one.threads + 1)); one.threads < TOP_THREAD && one.silk >= next; next = costs(threadOf(one.threads + 1))) { one.silk -= next; one.threads++; }
  const done = people.filter(one => aims(one).filter(i => !one.has.has(i)).length <= 1).length;
  if (kit !== 'best' && level >= 10 && done >= 3) { kit = kit === 7 ? 10 : 'best'; say(`the group's boards are ${kit === 'best' ? 'the best there are' : 'good ones of level 10'}`); sew(); }
}
const dens = densOf(adventure).finish(), inner = dens as unknown as { size(den: Den): number; fromStart(den: Den): number };
interface Home { den: Den; foes: { kind: ImpKind; rank: number; lasts: number }[]; xp: number; strong: boolean }
const homes: Home[] = dens.all.map(den => {
  const strong = dens.strong(den), foes = dens.ranksOf(den, inner.size(den), true).map((rank, i) => { const kind = strong?.[i]?.[0] ?? den.crew?.[i % den.crew.length] ?? den.kind; return { kind, rank, lasts: lastsAt(kind, dangerOf(adventure, den, inner.fromStart(den)), rank, !!strong) }; });
  return { den, foes, strong: !!strong, xp: foes.reduce((n, f) => n + Math.round((f.kind === 'bellstilt' ? XP.bellstilt : XP.enemy) * powerOf(f.kind, f.rank).worth * stormXp(adventure, den)), 0) };
}).filter(h => (levelThere(adventure.land, h.den.x, h.den.z) ?? 1) >= 4);
const known = new Map<string, { seconds: number; hurt: number }>(), due = new Map<Den, number>();
const fought = (h: Home) => {
  const gear = kit === 7 ? 'level 7' : 'level 10', key = gear + h.foes.map(f => f.kind + f.rank + ':' + f.lasts.toFixed(1)).sort().join(' '); let had = known.get(key);
  if (!had) { const all = [1, 2].map(n => fight(h.foes, PEOPLE, GEAR[gear]!.pieces, n, AWAKE)); known.set(key, had = { seconds: mean(all.map(r => r.seconds)), hurt: mean(all.map(r => r.hurt)) }); }
  return had;
};
let at: { x: number; z: number } = homes[0]!.den, health = 1, camped = -1, hunted = 0;
const restFor = (part: number) => (part <= 0 ? 0 : HERO.rest / 1000 + part / HERO.heals * HERO.heal / 1000);
function camps() { const night = Math.floor(t / NIGHT); if (night === camped) return; camped = night; t += CAMPS.count * CAMPS.seconds; earn(CAMPS.count * (level >= 9 ? CAMPS.late : CAMPS.xp)); }
function hunt(until: () => boolean, most: number) {
  const end = t + most;
  while (t < end && !until()) {
    camps();
    let best: Home | null = null, worthy = 0, when = 0;
    for (const home of homes) {
      const way = Math.hypot(home.den.x - at.x, home.den.z - at.z); if (way > 160) continue;
      const f = fought(home); if (f.hurt > 0.85) continue;
      const there = Math.max(t + way * AROUND / WALK_SPEED, due.get(home.den) ?? 0, t + restFor(Math.min(1, f.hurt + SPARE) - health)), worth = home.xp / (there - t + f.seconds + PAUSE);
      if (worth > worthy) { worthy = worth; best = home; when = there; }
    }
    if (!best) { say('nothing left to hunt'); t += 60; continue; }
    const f = fought(best), was = t;
    health = Math.max(0, Math.min(1, health + Math.max(0, when - t - HERO.rest / 1000) * HERO.heals / (HERO.heal / 1000)) - f.hurt); t = when + f.seconds + PAUSE; hunted += t - was; at = best.den; clock = 1e12 + t * 1000;
    due.set(best.den, dens.isCamp(best.den) ? nextNight(t * 1000) / 1000 : t + dens.backOf(best.den) / 1000);
    earn(best.xp);
    for (const foe of best.foes) { beaten++; for (const one of people) { trickle(adventure, one.p); for (const s of silkFor(adventure, one.p, tierOf(foe.rank), levelOfChampion(foe.rank), best.strong ? STRONGHOLD.silk : 1)) one.silk += WORTH[s]!; } }
    sew();
  }
}

let tries = 0;
const fewest = () => Math.min(...people.map(o => o.threads));
/** One try, played out. */
function attempt(boss: 'knightshift' | 'snufferer' | 'midnight'): { won: boolean; seconds: number } {
  const env: NodeJS.ProcessEnv = { ...process.env, ONLY: boss === 'midnight' ? 'seamantis' : boss, WHO, RUNS: '1', LOSE: '1', MOST: '1500', SEED: String(Number(SEED) * 1000 + tries++), LIFT: String(level), THREADS: String(fewest()) };
  delete env.KIT; if (kit !== 'best') env.KIT = String(kit); if (boss === 'midnight') { env.FIERCE = '1'; env.LAST = '1'; }
  const said = execFileSync('node', [join(process.cwd(), 'scripts/balance/run.mjs'), '--allies'], { env, encoding: 'utf8' }), [, won, seconds] = /(\d)\/1 in (\d+) s/.exec(said) ?? [];
  if (seconds === undefined) throw new Error(said);
  return { won: won === '1', seconds: Number(seconds) };
}
say(`${WHO} players after the Tollstorm, level 7. A board of level 10 costs ${ROLES.map(r => `${patches(10, r).filter(i => !patches(7, r).includes(i)).reduce((n, i) => n + costs(i), 0)}`).join(', ')} Pale silk, the best one ${ROLES.map(r => BEST[r].reduce((n, i) => n + costs(i), 0)).join(', ')} more`);
hunt(() => level >= Number(FIRST), 40 * 3600);
const report: string[] = [];
for (const boss of ['knightshift', 'snufferer', 'midnight'] as const) {
  let n = 0, night = -1;
  while (n < 40) {
    // The camp in front of the door stands again each night. The last Seamantis has none.
    if (boss !== 'midnight' && night !== Math.floor(t / NIGHT)) { night = Math.floor(t / NIGHT); t += CAMPS.seconds + 150; earn(CAMPS.late); }
    n++; const { won, seconds } = attempt(boss); t += seconds + 60;
    say(`${boss}, try ${n} with ${kit === 'best' ? 'the best boards' : `boards of level ${kit}`}: ${won ? 'WON' : 'lost'} after ${seconds} s`);
    if (won) break;
    if (n % 3 === 0) { hunt(() => false, 40 * 60); say(`hunted 40 minutes: level ${level}, silk ${people.map(o => o.silk).join('/')}, Golden Threads ${people.map(o => o.threads).join('/')}, still missing ${people.map(o => (kit === 7 ? patches(10, o.role) : BEST[o.role]).filter(i => !o.has.has(i)).map(i => `${i}${recipeOf(i) && !adventure.hasLearned(o.p, recipeOf(i)!) ? '?' : ''}`).join('+') || '-').join(' / ')}`); }
  }
  report.push(`${boss} ${(t / 3600).toFixed(1)} h, ${n} tries`);
}
say(`${report.join('; ')}. ${beaten} enemies beaten, ${(hunted / 3600).toFixed(1)} h of it hunting`);
