// "npm run balance:elites": one to four computer players, some with a shield or a Wooden Staff among them, against an Elite and its helpers, as they are in the game and as scary as kinds/dread.ts makes them.
// Whoever falls is out for the rest of the fight, and once everybody has fallen it is lost. They leave clouds and step aside from what they see coming, so compare the numbers with each other and not with people.
// "-- bellstilt.elite,imp*3 20 0.6" does that fight 20 times each, with players who see 60% of what comes. SET=bloom.petal.speed=8 tries another number. ONLY="shield sword staff" fights with that group alone. GEAR=4 takes the boards of level 4 (1, 4, 7 or 10), and enemies last as long as where people have those.
import { Adventure, NEW_ADVENTURE } from '../../src/rules/adventure';
import { STEP_MS } from '../../src/rules/config';
import { FEATURES } from '../../src/rules/features';
import { cloudsIn, inCloud } from '../../src/rules/features/bellstilt-cloud';
import { buildOf } from '../../src/rules/features/build';
import { healthOf, impsIn, isDown, spawnFoe, WEAPONS } from '../../src/rules/features/combat';
import { crowdOf } from '../../src/rules/features/feel-try';
import { grudgesOf } from '../../src/rules/features/grudges';
import { kindOf } from '../../src/rules/features/kinds';
import * as dread from '../../src/rules/features/kinds/dread';
import { lastsAt, PARTS } from '../../src/rules/features/kinds/lasting';
import { provoke } from '../../src/rules/features/offhands-try';
import { isRaised } from '../../src/rules/features/shield';
import { refill } from '../../src/rules/features/spirit';
import { LANDS } from '../../src/rules/lands';
import { SPIRIT } from '../../src/rules/spirit';
import { World } from '../../src/rules/world';
import boards from './boards.mjs';
import { mean, quiet, random } from './camp-fight';
import { equip, type Pieces } from './fight';

SPIRIT.on = true;
const [, , whom = 'bellstilt.elite,imp*3', times = '16', skill = '0.6'] = process.argv, level = process.env.GEAR ?? '7', all = boards as unknown as Record<string, Pieces>;
for (const part of (process.env.SET ?? '').split(',').filter(Boolean)) { const [path, value] = part.split('='), keys = path!.split('.'), last = keys.pop()!; let at = dread as any; keys.forEach((k, i) => { at = at[i ? k : k.toUpperCase()]; }); at[last] = Number(value); }
const valley = LANDS['valley-1'](), OPEN = { ...valley, tiles: valley.tiles.map(() => 'grass' as const), scenery: [], empty: true }, MOST = 180_000;
type Role = 'sword' | 'shield' | 'staff';
const BOARD: Record<Role, string> = { sword: 'damage', shield: 'tank', staff: 'healer' };
const COMES = new Set(['wind', 'pounce', 'slash', 'bounce', 'crouch', 'spring', 'snarl', 'snap', 'slap', 'rush', 'blow', 'peek', 'brace', 'emerge', 'swell']);
interface Result { won: boolean; seconds: number; falls: number; lost: number; healed: number }

function fight(roles: readonly Role[], seed: number): Result {
  let now = 1e12, falls = 0, lost = 0, seconds = MOST / 1000, won = false, healed = 0;
  const luck = random(seed * 7919 + 13), will = random(seed * 104729 + 7), world = new World(OPEN as never), { spawn } = OPEN;
  const adventure = new Adventure(world, NEW_ADVENTURE, { now: () => now, random: luck, ...quiet() } as never, true, true);
  const bots = roles.map((role, i) => {
    const p = world.join(`P${i}`, 0 as never);
    adventure.joined(p); equip(adventure, p, all[`${BOARD[role]}${level}`]!); adventure.moveTo(p, spawn.x + i * 1.2, spawn.z);
    return { p, role, seq: 0, had: 0, down: false, states: new Map<number, string>(), sees: new Map<number, boolean>(), petals: new Map<number, boolean>(), dash: 0, dashAt: 0, side: i % 2 ? 1 : -1 };
  });
  for (let i = 0; i < 24; i++) { now += STEP_MS; world.step(STEP_MS); adventure.step(); }
  for (const b of bots) { refill(adventure, b.p, 1000); const hero = healthOf(adventure, b.p) as { health: number; most: number }; b.had = hero.health = hero.most; }
  crowdOf(whom)!.foes.forEach(({ kind, rank }, i) => {
    const a = i * 2.4, foe = spawnFoe(adventure, kind, spawn.x + 7 + Math.sin(a) * (i ? 2 : 0), spawn.z + Math.cos(a) * (i ? 2 : 0), null, rank, lastsAt(kind, +level > 5 ? PARTS.late : +level > 2 ? PARTS.middle : 0, rank)), who = bots[i % bots.length]!.p;
    if (foe) { foe.hitBy.add(adventure.key(who)); grudgesOf(adventure).add(who, foe.id, 1); }
  });
  for (let t = 0; t < MOST; t += STEP_MS) {
    now += STEP_MS;
    const left = [...impsIn(adventure).values()].filter(f => f.state !== 'dead'), up = bots.filter(b => !b.down);
    if (!left.length) { won = true; seconds = t / 1000; break; }
    if (!up.length) { seconds = t / 1000; break; }
    const clouds = cloudsIn(adventure);
    for (const bot of up) {
      const { p, role } = bot, gapTo = (f: { x: number; z: number }) => Math.hypot(f.x - p.x, f.z - p.z), poisoned = (f: { x: number; z: number }) => clouds.all.some(c => c.opens <= now + 400 && inCloud(adventure.land, c, f, Math.max(0, now - c.opens) + 300));
      for (const f of left) { if (f.state === 'idle') provoke(adventure, p, f); if (bot.states.get(f.id) !== f.state) { bot.states.set(f.id, f.state); if (COMES.has(f.state)) bot.sees.set(f.id, will() < +skill); } }
      // Whoever is out of the poison first, then whoever is closest.
      const near = [...left].sort((a, b) => Number(poisoned(a)) * 20 + gapTo(a) - Number(poisoned(b)) * 20 - gapTo(b))[0]!, gap = gapTo(near), aim = Math.atan2(near.x - p.x, near.z - p.z), staff = role === 'staff', weapon = WEAPONS[staff ? 'bloom_staff' : 'thorn_sword'] as { reach: number }, body = kindOf(near).target;
      const danger = left.find(f => COMES.has(f.state) && f.kind !== 'bellstilt' && bot.sees.get(f.id) && now - f.since > 200 && gapTo(f) < 3.6);
      const petal = clouds.petals.find(q => { const dx = p.x - q.x, dz = p.z - q.z, along = dx * Math.sin(q.dir) + dz * Math.cos(q.dir), aside = Math.abs(dx * Math.cos(q.dir) - dz * Math.sin(q.dir)); if (along < 0 || along > 5 || aside > 1.1) return false; if (!bot.petals.has(q.id)) bot.petals.set(q.id, will() < +skill); return bot.petals.get(q.id)!; });
      const cloud = clouds.all.filter(c => c.opens <= now + 500 && inCloud(adventure.land, c, p, Math.max(0, now - c.opens) + 500)).sort((a, b) => gapTo(a) - gapTo(b))[0], comes = danger ? Math.atan2(danger.x - p.x, danger.z - p.z) : petal ? petal.dir + Math.PI : null;
      if (role === 'shield') { const wants = comes !== null && !cloud; if (wants !== isRaised(adventure, p)) FEATURES.abilities.ask!(adventure, p, { press: 'offhand', dir: comes ?? aim, up: wants }); if (wants) { world.look(p, comes); continue; } }
      let go: number | null = null, hurry = false;
      if (comes !== null) { go = comes + 1.75 * bot.side; hurry = true; }
      else if (cloud) { go = Math.atan2(p.x - cloud.x, p.z - cloud.z); hurry = gapTo(cloud) < 2.5; }
      else if (staff) { if (gap < 3.6) go = aim + Math.PI - 0.5 * bot.side; else if (gap > 6) go = aim; }
      else if (gap > weapon.reach + body * 0.5) go = poisoned(near) ? null : aim;
      if (hurry && !bot.dash && p.charge >= 1 && now > bot.dashAt) { bot.dash = 1; bot.dashAt = now + 1000; }
      const dash = go !== null ? bot.dash : 0; if (bot.dash) bot.dash = bot.dash < 4 ? bot.dash + 1 : 0;
      if (go !== null) world.receive(p, ++bot.seq, [{ dx: Math.sin(go), dz: Math.cos(go), ...(dash && { dash }) }], aim); else world.look(p, aim);
      if (dash) continue;
      if (staff) {
        const share = (o: (typeof bots)[number]) => { const h = healthOf(adventure, o.p); return h.health / h.most; }, weak = up.filter(o => o !== bot && gapTo(o.p) < 7 && share(o) < 0.95).sort((a, b) => share(a) - share(b))[0], at = weak?.p ?? near;
        FEATURES.combat.ask!(adventure, p, { punch: Math.atan2(at.x - p.x, at.z - p.z), seen: now - 100, at: [at.x, at.z] } as never);
      } else if (gap < weapon.reach + body) FEATURES.combat.ask!(adventure, p, { punch: aim, seen: now - 100 });
      if (buildOf(adventure, p).slots.pendant && gap < 5) FEATURES.abilities.ask!(adventure, p, { press: 'pendant', dir: aim });
    }
    const before = new Map(left.map(f => [f.id, f.mended ?? 0]));
    world.step(STEP_MS); adventure.step();
    for (const f of impsIn(adventure).values()) healed += Math.max(0, (f.mended ?? 0) - (before.get(f.id) ?? f.mended ?? 0));
    for (const b of up) { const { health, most } = healthOf(adventure, b.p); if (health < b.had) lost += (b.had - health) / most; b.had = health; if (isDown(adventure, b.p)) { b.down = true; falls++; adventure.moveTo(b.p, spawn.x - 25, spawn.z); } }
    // They wake up again after a while, but don't come back.
    for (const b of bots) if (b.down) adventure.moveTo(b.p, spawn.x - 25, spawn.z + 3);
  }
  return { won, seconds, falls, lost: lost / roles.length, healed };
}
const PARTIES: Role[][] = [['sword'], ['sword', 'sword'], ['sword', 'staff'], ['shield', 'staff'], ['sword', 'sword', 'sword'], ['shield', 'sword', 'sword'], ['sword', 'sword', 'staff'], ['shield', 'sword', 'staff'], ['sword', 'sword', 'sword', 'sword'], ['shield', 'sword', 'sword', 'staff']];
console.log(`${whom}, boards of level ${level}, sees ${skill}`);
for (const party of PARTIES.filter(p => !process.env.ONLY || process.env.ONLY.split(',').includes(p.join(' ')))) {
  const told = [false, true].map(on => { dread.useDread(on); const runs = Array.from({ length: +times }, (_, i) => fight(party, i + 1)); return `${on ? 'new' : 'now'} won ${String(Math.round(runs.filter(r => r.won).length / runs.length * 100)).padStart(3)}% ${mean(runs.map(r => r.seconds)).toFixed(0).padStart(3)} s falls ${mean(runs.map(r => r.falls)).toFixed(1)} lost ${(mean(runs.map(r => r.lost)) * 100).toFixed(0).padStart(3)}% mended ${mean(runs.map(r => r.healed)).toFixed(1)}`; });
  console.log(`${`${party.length}: ${party.join(' ')}`.padEnd(30)} ${told.join('   |   ')}`);
}
