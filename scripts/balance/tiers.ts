// "npm run balance:tiers": one computer player against one enemy of each tier, with a sword to begin with and a good one. It says how long each
// takes and how much it hurts. The player swings whenever something is in reach and steps aside from some attacks, so compare the numbers with each other and not with people.
// With NEW=off in front it takes the older versions of enemies (kinds/remade.ts).
// "npm run balance:tiers -- imp,cub 12 0.6 deadly" does only those kinds, twelve times each, with someone who sees 60% of attacks coming, and with these traits on top.
import { Adventure, NEW_ADVENTURE } from '../../src/rules/adventure';
import { STEP_MS } from '../../src/rules/config';
import { FEATURES } from '../../src/rules/features';
import { healthOf, impsIn, isDown, spawnFoe, WEAPONS, type Weapon } from '../../src/rules/features/combat';
import { boardFor, provoke, type Choice } from '../../src/rules/features/offhands-try';
import { grudgesOf } from '../../src/rules/features/grudges';
import { IMP_KIND_IDS, IMP_KINDS, kindOf, threatOf, type ImpKind } from '../../src/rules/features/kinds';
import { useRemade } from '../../src/rules/features/kinds/remade';
import { rankOf, TIER_IDS, TIERS, type TraitId } from '../../src/rules/features/kinds/ranks';
import { lay, liftPockets } from '../../src/rules/features/patchwork';
import { LANDS } from '../../src/rules/lands';
import { World } from '../../src/rules/world';

const valley = LANDS['valley-1'](), OPEN = { ...valley, tiles: valley.tiles.map(() => 'grass' as const), scenery: [], empty: true };
const random = (seed: number) => { let n = seed; return () => (n = (n * 48271) % 2147483647) / 2147483647; };
const [, , only = '', times = '8', skill = '0.6', more = ''] = process.argv;

useRemade(process.env.NEW !== 'off');

interface Result { seconds: number; won: boolean; hurt: number }
/** The states in which something is about to land. */
const COMES = new Set(['wind', 'pounce', 'slash', 'bounce', 'crouch', 'spring', 'snarl', 'snap', 'slap', 'rush', 'blow']);
function duel(kind: ImpKind, rank: number, weapon: 'thorn_sword' | 'moonsliver', seed: number): Result {
  let now = 1e12, hurt = 0;
  const luck = random(seed * 7919 + 13), will = random(seed * 104729 + 7), skip = () => {}, world = new World(OPEN as never);
  const adventure: Adventure = new Adventure(world, NEW_ADVENTURE, { now: () => now, random: luck, cleared: skip, tell: skip, keep: { thing: skip, thingGone: skip, bag: skip, recipe: skip, note: skip } } as never, FEATURES);
  adventure.gear = true;
  const you = world.join('You', 0), { spawn } = OPEN;
  adventure.joined(you);
  adventure.give(you, { [weapon]: 1, leather_boots: 1, needle: 1 });
  liftPockets(adventure, you, 11); lay(adventure, you, boardFor({ weapon, offhand: null, pendant: null, patch: null } as Choice));
  adventure.moveTo(you, spawn.x, spawn.z);
  const foe = spawnFoe(adventure, kind, spawn.x + 4, spawn.z, null, rank)!;
  foe.hitBy.add(adventure.key(you)); grudgesOf(adventure).add(you, foe.id, 1);
  const { reach }: Weapon = WEAPONS[weapon];
  let seq = 0, had = healthOf(adventure, you).health, sees = false, state = '', seconds = 180;
  for (let t = 0; t < 180_000; t += STEP_MS) {
    now += STEP_MS;
    const all = [...impsIn(adventure).values()].filter(i => i.state !== 'dead'), near = all.sort((a, b) => Math.hypot(a.x - you.x, a.z - you.z) - Math.hypot(b.x - you.x, b.z - you.z))[0];
    if (!near) { seconds = t / 1000; break; }
    if (!isDown(adventure, you)) for (const i of all) if (i.state === 'idle') provoke(adventure, you, i);
    const dx = near.x - you.x, dz = near.z - you.z, gap = Math.hypot(dx, dz), way = Math.atan2(dx, dz);
    if (near.state !== state) { state = near.state; if (COMES.has(state)) sees = will() < Number(skill); }
    const away = COMES.has(state) && sees && gap < 3.4, go = away ? way + 1.75 : way, wants = away || gap > reach + kindOf(near).target * 0.6;
    if (!isDown(adventure, you)) {
      if (wants) world.receive(you, ++seq, [{ dx: Math.sin(go), dz: Math.cos(go) }], way); else world.look(you, way);
      if (!away && gap < reach + kindOf(near).target) FEATURES.combat.ask!(adventure, you, { punch: way, seen: now - 100 });
    }
    world.step(STEP_MS); adventure.step();
    // Nobody falls: a fight that began again would say nothing about how long one takes. `hurt` says how many times over it would have been.
    const hero = healthOf(adventure, you) as { health: number; most: number };
    if (hero.health < had) hurt += had - hero.health;
    had = hero.health = hero.most;
  }
  return { seconds, won: seconds < 180, hurt };
}

const mean = (numbers: number[]) => numbers.reduce((a, b) => a + b, 0) / numbers.length, traits = more.split('.').filter(Boolean) as TraitId[];
for (const kind of only ? only.split(',') as ImpKind[] : IMP_KIND_IDS) for (const tier of TIER_IDS) {
  const rank = rankOf(tier, traits), told = (['thorn_sword', 'moonsliver'] as const).map(weapon => {
    const runs = Array.from({ length: Number(times) }, (_, i) => duel(kind, rank, weapon, i + 1)), won = runs.filter(r => r.won);
    return `${weapon.padEnd(11)} ${won.length ? `${mean(won.map(r => r.seconds)).toFixed(1).padStart(5)} s` : '      –'}  hurt ${String(Math.round(mean(runs.map(r => r.hurt)))).padStart(4)}${won.length < runs.length ? `  (${runs.length - won.length} not over in 3 min)` : ''}`;
  });
  console.log(`${`${TIERS[tier].name} ${IMP_KINDS[kind].one}`.padEnd(24)} threat ${String(threatOf({ kind, rank }, true)).padStart(4)}  ${told.join('   |  ')}`);
}
