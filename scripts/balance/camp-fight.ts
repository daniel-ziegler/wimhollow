// Computer players against any handful of enemies on open grass, for camps.ts and farm.ts. Compare the numbers with each other and not with people (see tiers.ts).
import { Adventure, NEW_ADVENTURE } from '../../src/rules/adventure';
import { STEP_MS } from '../../src/rules/config';
import { FEATURES } from '../../src/rules/features';
import { healthOf, impsIn, spawnFoe, WEAPONS, type Weapon } from '../../src/rules/features/combat';
import { grudgesOf } from '../../src/rules/features/grudges';
import { kindOf, type ImpKind } from '../../src/rules/features/kinds';
import { fitTo, MOST_FOR, type Place } from '../../src/rules/features/kinds/for-few';
import { provoke } from '../../src/rules/features/offhands-try';
import { LANDS } from '../../src/rules/lands';
import { World } from '../../src/rules/world';
import boards from './boards.mjs';
import { equip, type Pieces } from './fight';

const valley = LANDS['valley-1'](), OPEN = { ...valley, tiles: valley.tiles.map(() => 'grass' as const), scenery: [], empty: true };
export const random = (seed: number) => { let n = seed; return () => (n = (n * 48271) % 2147483647) / 2147483647; };
export const quiet = () => { const skip = () => {}; return { cleared: skip, tell: skip, keep: { thing: skip, thingGone: skip, bag: skip, recipe: skip, note: skip } }; };
export const mean = (numbers: number[]) => numbers.reduce((a, b) => a + b, 0) / Math.max(1, numbers.length);

const all = boards as unknown as Record<string, Pieces>, plain = all.alone1!.filter(([item]) => item === 'thorn_sword' || item === 'acorn_shield' || item === 'leather_boots');
const better = (pieces: Pieces): Pieces => pieces.map(([item, ...rest]) => [item === 'thorn_sword' ? 'moonsliver' : item!, ...rest]);
/** late: how far the group has come (lateIn in tier-spread.ts). */
export const GEAR: Record<string, { pieces: Pieces; late: number }> = { starter: { pieces: plain, late: 0.05 }, 'level 4': { pieces: all.alone4!, late: 0.25 }, 'level 7': { pieces: better(all.alone7!), late: 0.5 }, 'level 10': { pieces: better(all.alone10!), late: 0.85 } };

const COMES = new Set(['wind', 'pounce', 'slash', 'bounce', 'crouch', 'spring', 'snarl', 'snap', 'slap', 'rush', 'blow']);
export interface Result { seconds: number; /** Of all their health, for each person. */ hurt: number; most: number; /** Of the first of them, all of it. */ health: number }
export function fight(foes: readonly { kind: ImpKind; rank: number; lasts?: number }[], people: number, pieces: Pieces, seed: number, skill = 0.6, /** What they are made easier as for one or two people (kinds/for-few.ts). */ made: Place | null = null): Result {
  let now = 1e12, most = 0, seconds = 150;
  const luck = random(seed * 7919 + 13), will = random(seed * 104729 + 7), world = new World(OPEN as never), { spawn } = OPEN;
  const adventure = new Adventure(world, NEW_ADVENTURE, { now: () => now, random: luck, ...quiet() } as never, true, true);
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
  foes.slice(0, made === 'strong' ? MOST_FOR.strong[people] : undefined).forEach(({ kind, rank, lasts }, i) => {
    const a = i * 2.4, foe = spawnFoe(adventure, kind, spawn.x + 5 + Math.sin(a) * (i ? 2 : 0), spawn.z + Math.cos(a) * (i ? 2 : 0), null, rank, lasts), who = bots[i % people]!.p;
    if (foe && made) fitTo(foe, made, Math.min(3, people));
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
        if (bot.states.get(i.id) !== i.state) { bot.states.set(i.id, i.state); if (COMES.has(i.state)) bot.sees.set(i.id, will() < skill); }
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
  return { seconds, hurt: mean(hurt), most, health: healthOf(adventure, bots[0]!.p).most };
}
