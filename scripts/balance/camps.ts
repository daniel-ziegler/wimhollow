// "npm run balance:camps": computer players against the camps and packs that really live in the world `wide`, alone and in pairs, with the gear people have
// by the time they get there and with much less. Compare the numbers with each other and not with people (see tiers.ts).
// "npm run balance:camps -- mountain 6 0.6" does only the homes there, six fights each, with players who see 60% of attacks coming. EACH=1 lists every fight.
import { Adventure, NEW_ADVENTURE } from '../../src/rules/adventure';
import { STEP_MS } from '../../src/rules/config';
import { FEATURES } from '../../src/rules/features';
import { campSize, evenOut } from '../../src/rules/features/camps';
import { densOf, healthOf, impsIn, spawnFoe, WEAPONS, type Weapon } from '../../src/rules/features/combat';
import type { Den } from '../../src/rules/features/dens';
import { grudgesOf } from '../../src/rules/features/grudges';
import { kindOf, type ImpKind } from '../../src/rules/features/kinds';
import { rankText } from '../../src/rules/features/kinds/ranks';
import { provoke } from '../../src/rules/features/offhands-try';
import { dangerAt, ranksAt } from '../../src/rules/features/tier-spread';
import { LANDS, WORLDS } from '../../src/rules/lands';
import { World } from '../../src/rules/world';
import boards from './boards.mjs';
import { equip, type Pieces } from './fight';

const valley = LANDS['valley-1'](), OPEN = { ...valley, tiles: valley.tiles.map(() => 'grass' as const), scenery: [], empty: true };
const random = (seed: number) => { let n = seed; return () => (n = (n * 48271) % 2147483647) / 2147483647; };
const mean = (numbers: number[]) => numbers.reduce((a, b) => a + b, 0) / Math.max(1, numbers.length), round = (n: number) => Math.round(n * 10) / 10;
const [, , only = '', times = '3', skill = '0.6'] = process.argv;

const all = boards as unknown as Record<string, Pieces>, plain = all.alone1!.filter(([item]) => item === 'thorn_sword' || item === 'acorn_shield' || item === 'leather_boots');
const better = (pieces: Pieces): Pieces => pieces.map(([item, ...rest]) => [item === 'thorn_sword' ? 'moonsliver' : item!, ...rest]);
/** late: how far the group has come (lateIn in tier-spread.ts). */
const GEAR: Record<string, { pieces: Pieces; late: number }> = { starter: { pieces: plain, late: 0.05 }, 'level 4': { pieces: all.alone4!, late: 0.25 }, 'level 7': { pieces: better(all.alone7!), late: 0.5 }, 'level 10': { pieces: better(all.alone10!), late: 0.85 } };
const quiet = () => { const skip = () => {}; return { cleared: skip, tell: skip, keep: { thing: skip, thingGone: skip, bag: skip, recipe: skip, note: skip } }; };

type Home = { zone: string; way: number; den: Den; size: (together: boolean, danger: number, luck: () => number) => number };
/** Every home of a new world, and how many live there. */
function homesOf(seed: number): Home[] {
  const land = LANDS[WORLDS.wide](), luck = random(seed * 7001 + 3), adventure = new Adventure(new World(land as never), NEW_ADVENTURE, { now: () => 1e12, random: luck, ...quiet() } as never, FEATURES);
  adventure.gear = true;
  const dens = densOf(adventure), inner = dens as unknown as { size(den: Den): number; fromStart(den: Den): number };
  return dens.all.map(den => {
    const way = inner.fromStart(den) + (den.onMountain ? 300 : den.inHollow ? 60 : 0);
    return { zone: den.onMountain ? 'mountain' : den.inHollow ? 'hollow' : way < 200 ? 'near' : way < 400 ? 'further' : 'far', way, den, size: (together, danger, roll) => (den.crew && !den.group ? campSize(danger, together, roll) : inner.size(den) + Number(together && roll() < 0.4)) };
  });
}

const COMES = new Set(['wind', 'pounce', 'slash', 'bounce', 'crouch', 'spring', 'snarl', 'snap', 'slap', 'rush', 'blow']);
interface Result { seconds: number; /** Of all their health, for each person. */ hurt: number; most: number }
function fight(foes: readonly { kind: ImpKind; rank: number }[], people: number, pieces: Pieces, seed: number): Result {
  let now = 1e12, most = 0, seconds = 150;
  const luck = random(seed * 7919 + 13), will = random(seed * 104729 + 7), world = new World(OPEN as never), { spawn } = OPEN;
  const adventure = new Adventure(world, NEW_ADVENTURE, { now: () => now, random: luck, ...quiet() } as never, FEATURES);
  adventure.gear = true;
  const weapon: Weapon = WEAPONS[pieces.some(([item]) => item === 'moonsliver') ? 'moonsliver' : 'thorn_sword'], hurt = Array<number>(people).fill(0);
  const bots = Array.from({ length: people }, (_, i) => {
    const p = world.join(`P${i}`, 0);
    adventure.joined(p);
    const missing = equip(adventure, p, pieces);
    if (missing.length) throw new Error(`Doesn't fit: ${missing}`);
    adventure.moveTo(p, spawn.x + i * 1.2, spawn.z);
    return { p, seq: 0, had: healthOf(adventure, p).health, states: new Map<number, string>(), sees: new Map<number, boolean>(), dash: 0, dashAt: 0 };
  });
  // The one in front notices them first, and the others come along.
  foes.forEach(({ kind, rank }, i) => {
    const a = i * 2.4, foe = spawnFoe(adventure, kind, spawn.x + 5 + Math.sin(a) * (i ? 2 : 0), spawn.z + Math.cos(a) * (i ? 2 : 0), null, rank), who = bots[i % people]!.p;
    if (foe) { foe.hitBy.add(adventure.key(who)); grudgesOf(adventure).add(who, foe.id, 1); }
  });
  for (let t = 0; t < 150_000; t += STEP_MS) {
    now += STEP_MS;
    const left = [...impsIn(adventure).values()].filter(i => i.state !== 'dead');
    if (!left.length) { seconds = t / 1000; break; }
    for (const bot of bots) {
      const { p } = bot, gapTo = (i: { x: number; z: number }) => Math.hypot(i.x - p.x, i.z - p.z), near = left.reduce((a, b) => (gapTo(b) < gapTo(a) ? b : a));
      for (const i of left) if (i.state === 'idle') provoke(adventure, p, i);
      most = Math.max(most, left.filter(i => i.target === p.id && COMES.has(i.state) && (i.state !== 'rush' || i.kind === 'whirl')).length);
      let danger: typeof near | null = null;
      for (const i of left) {
        if (bot.states.get(i.id) !== i.state) { bot.states.set(i.id, i.state); if (COMES.has(i.state)) bot.sees.set(i.id, will() < Number(skill)); }
        // A Whirligill that spins is faster than anybody walks, so people hit it when it comes and it hops back.
        if (!danger && COMES.has(i.state) && !(i.kind === 'whirl' && i.state === 'rush') && bot.sees.get(i.id) && gapTo(i) < 3.4) danger = i;
      }
      const from = danger ?? near, aim = Math.atan2(near.x - p.x, near.z - p.z), go = danger ? Math.atan2(from.x - p.x, from.z - p.z) + 1.75 : aim, body = kindOf(near).target;
      // They dash out of the way of what is close, as soon as they can again.
      if (danger && !bot.dash && p.charge >= 1 && now > bot.dashAt && now - danger.since > 250) { bot.dash = 1; bot.dashAt = now + 1000; }
      const dash = bot.dash;
      if (dash) bot.dash = dash < 4 ? dash + 1 : 0;
      if (danger || dash || gapTo(near) > weapon.reach + body * 0.6) world.receive(p, ++bot.seq, [{ dx: Math.sin(go), dz: Math.cos(go), ...(dash && { dash }) }], aim); else world.look(p, aim);
      if (!danger && !dash && gapTo(near) < weapon.reach + body) FEATURES.combat.ask!(adventure, p, { punch: aim, seen: now - 100 });
    }
    world.step(STEP_MS); adventure.step();
    // Nobody falls, as in tiers.ts.
    bots.forEach((bot, i) => { const hero = healthOf(adventure, bot.p) as { health: number; most: number }; if (hero.health < bot.had) hurt[i]! += (bot.had - hero.health) / hero.most; bot.had = hero.health = hero.most; });
  }
  return { seconds, hurt: mean(hurt), most };
}

const told = new Map<string, Result[]>(), homes = homesOf(1), listed: { line: string; hurt: number; seconds: number }[] = [];
if (!only) for (const zone of ['near', 'further', 'far', 'hollow', 'mountain']) { const here = homes.filter(h => h.zone === zone); console.log(`${zone.padEnd(9)} ${here.length} homes, ${here.filter(h => h.den.crew).length} of them camps`); }
for (const home of homes) if (!only || home.zone === only) for (const [gear, { pieces, late }] of Object.entries(GEAR)) for (const people of [1, 2]) for (let n = 0; n < Number(times); n++) {
  const luck = random(Math.round(home.way * 97) + n * 31 + people), { den } = home, danger = dangerAt(home.way, late), many = home.size(people > 1, danger, luck);
  const rolled = ranksAt(danger, many, luck), ranks = den.crew ? evenOut(den.crew[0]!, rolled, people < 2, !!den.group) : rolled, foes = ranks.map((rank, i) => ({ kind: den.crew?.[i % den.crew.length] ?? den.kind, rank })), result = fight(foes, people, pieces, n + 1);
  const key = `${home.zone.padEnd(9)} ${gear.padEnd(8)} ${people}p ${den.crew ? 'camp' : 'pack'}`;
  told.set(key, [...(told.get(key) ?? []), result]);
  listed.push({ line: `${key} ${foes.map(f => f.kind + (f.rank ? `.${rankText(f.rank)}` : '')).join(',')}`, hurt: result.hurt, seconds: result.seconds });
}
const share = (list: Result[], is: (r: Result) => boolean) => `${Math.round(list.filter(is).length / list.length * 100)}%`.padStart(4);
for (const [key, list] of [...told].sort(([a], [b]) => a.localeCompare(b))) console.log(`${key}  ${String(round(mean(list.map(r => r.seconds)))).padStart(5)} s  health lost ${String(Math.round(mean(list.map(r => r.hurt)) * 100)).padStart(4)}%  would fall ${share(list, r => r.hurt >= 1)}  unhurt ${share(list, r => r.hurt < 0.03)}  over 45 s ${share(list, r => r.seconds > 45)}  at once ${Math.max(...list.map(r => r.most))}`);
if (process.env.EACH) for (const l of listed.sort((a, b) => b.hurt - a.hurt)) console.log(`${String(Math.round(l.hurt * 100)).padStart(4)}% ${String(round(l.seconds)).padStart(5)} s  ${l.line}`);
