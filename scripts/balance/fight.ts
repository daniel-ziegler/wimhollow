// Fights a boss with computer players who use the real rules: they swing, block, heal and dash as a browser would ask for it.
// They aren't clever, so compare the numbers with each other and not with people.
import { Adventure, NEW_ADVENTURE } from '../../src/rules/adventure';
import { STEP_MS } from '../../src/rules/config';
import { FEATURES } from '../../src/rules/features';
import { buildOf, type Build } from '../../src/rules/features/build';
import { heal, healthOf, isDown } from '../../src/rules/features/combat';
import { liftPockets, lay } from '../../src/rules/features/patchwork';
import { rightOf } from '../../src/rules/clicks';
import { CHASE, healthFor, SWINGS } from '../../src/rules/features/bosses/alike';
import { Bellwether } from '../../src/rules/features/bosses/bellwether';
import { ahead, inLane, isIn, outOf, type Mark } from '../../src/rules/features/bosses/marks';
import { Seamantis } from '../../src/rules/features/bosses/seamantis';
import { BOSS_IDS, grudgesOf, TOAD_ID } from '../../src/rules/features/grudges';
import { GREAT, HUNT, LOB, TOAD, toadOf, wakeToad } from '../../src/rules/features/toad';
import { useRemade } from '../../src/rules/features/kinds/remade';
import type { ItemId } from '../../src/rules/items';
import { LANDS } from '../../src/rules/lands';
import { cellsOf, isPatch, MOST_POCKETS, pieceOf, unpack } from '../../src/rules/patchwork';
import { World, type Player } from '../../src/rules/world';

// "NEW=off npm run balance" fights the older version of a boss, where there are two.
useRemade(process.env.NEW !== 'off');
// They leave a marked place by the shortest way and dash through rings and turning lightning, as people learn to. "DODGE=old" is how they were before: straight away from the boss, and blind to everything without a mark.
const CLEVER = process.env.DODGE !== 'old';
// "MORE=0.8,1.1,1.2" gives the Seamantis, the Wartlock and the Tollstorm so much more health for each further person.
export const MORE = (process.env.MORE ?? '').split(',').filter(Boolean).map(Number);
// "FIRST=on" gives the Seamantis the weaker blows of a first meeting.
const FIRST = process.env.FIRST === 'on';

// Whoever fell wakes up with a fifth of their health, and eats a star berry on the way back. EATS=0: they run straight back in.
const EATS = Number(process.env.EATS ?? 80);

const HOLDS = new Set<string>(['storm_staff']);

export type BossName = 'seamantis' | 'wartlock' | 'bellwether';
export type Pieces = readonly (readonly (string | number)[])[];
export interface Result { won: boolean; seconds: number; downs: number; /** How often nobody was left standing. */ wipes: number; stuns: number; taken: number[]; healed: number[]; aimed: number[]; dealt: number; /** The part of its health that the boss had left. */ left: number; /** How often the boss did what. */ acts: Record<string, number>; /** For each attack: the harm of all its hits, how many hits, how many people were hit at the same moment on average, and whom it knocked out. */ blame: Record<string, { harm: number; hits: number; at: number[]; downs: number }> }

const valley = LANDS['valley-1'](), OPEN = { ...valley, tiles: valley.tiles.map(() => 'grass' as const), scenery: [] };
const random = (seed: number) => { let n = seed; return () => (n = (n * 48271) % 2147483647) / 2147483647; };

/** Puts these pieces on someone's board, whatever their level. Returns what didn't fit. */
export function equip(adventure: Adventure, player: Player, pieces: Pieces): string[] {
  const board = unpack({ spaces: [], pieces })!, count: Partial<Record<ItemId, number>> = {}, bag = adventure.bag(player);
  for (const { item } of board.pieces) count[item] = (count[item] ?? 0) + 1;
  for (const [item, n] of Object.entries(count) as [ItemId, number][]) if ((bag[item] ?? 0) < n) adventure.give(player, { [item]: n - (bag[item] ?? 0) });
  // Without a patch they have no needle either, so nothing is attached to anything.
  if (board.pieces.some(p => isPatch(p.item))) adventure.give(player, { needle: 1 });
  liftPockets(adventure, player, MOST_POCKETS);
  lay(adventure, player, { ...board, spaces: board.pieces.filter(p => !pieceOf(p.item)!.free).flatMap(cellsOf) });
  const worn = buildOf(adventure, player), missing: string[] = [];
  for (const p of board.pieces) if (!adventure.bag(player)[p.item]) missing.push(p.item);
  return worn ? missing : [];
}

/** Which way leads out of all of these marks the soonest. */
function wayOut(p: { x: number; z: number }, all: readonly Mark[]): number {
  for (let long = 0.25; long < 8; long += 0.25) for (let k = 0; k < 16; k++) { const way = k / 16 * Math.PI * 2, at = { x: p.x + Math.sin(way) * long, z: p.z + Math.cos(way) * long }; if (!all.some(m => isIn(m, at))) return way; }
  return 0;
}
/** skill: how likely someone sees an attack coming in time, and how much of the time that they could hit they do. */
export function fight(roles: readonly Pieces[], { boss: which = 'wartlock' as BossName, health = 0, skill = 0.4, seed = 1, most = 300, rights = false, /** The Seamantis as at a first meeting. */ first = FIRST, /** They leave a mark by the shortest way out of all of them, and not away from the boss. */ /** So many seconds they are gone after a fall, because in the game they wake up far away. Once all are gone at the same time, the fight is lost. */ walks = 0, sidesteps = false } = {}): Result & { builds: Build[] } {
  let now = 1e12;
  const luck = random(seed * 7919 + 13), will = random(seed * 104729 + 7), skip = () => {}, { spawn } = OPEN;
  const world = new World(OPEN as never), result: Result = { won: false, seconds: most, downs: 0, wipes: 0, stuns: 0, taken: roles.map(() => 0), healed: roles.map(() => 0), aimed: roles.map(() => 0), dealt: 0, left: 0, acts: {}, blame: {} };
  interface Danger { x: number; z: number; r: number; seen: number; until: number; id: number }
  let dangers: Danger[] = [], serial = 0, lobbed = 0, doing = () => 'other';
  interface Bot { p: Player; pieces: Pieces; seq: number; health: number; minds: Map<string, boolean>; gone: number; dash: number; dashAt: number; rests: number; from: Record<string, number> }
  const bots: Bot[] = [], of = (id: number) => bots.findIndex(b => b.p.id === id);
  const adventure = new Adventure(world, NEW_ADVENTURE, {
    now: () => now, random: luck, cleared: skip, keep: { thing: skip, thingGone: skip, bag: skip, recipe: skip, note: skip },
    tell(message) {
      if (message.t !== 'news') return;
      const n = message.news as Record<string, any>, { feature } = message;
      if (feature === 'toad') {
        const add = (x: number, z: number, r: number, lasts: number, sees: number) => dangers.push({ x, z, r, seen: now + sees, until: now + lasts, id: ++serial });
        if (n.t === 'ball') add(n.to[0], n.to[1], TOAD.fire.blast, 1500, 350);
        else if (n.t === 'burst') add(n.x, n.z, TOAD.burn.radius, 4000, 0);
        else if (n.t === 'drop') { if (n.r) lobbed = now; add(n.x, n.z, n.r ?? TOAD.rain.radius, 650 + (n.burns ?? 1) * 1000, n.r ? 200 : 350); }
      }
      else if (feature === 'healing' && 'heal' in n) { const i = of(n.heal); if (i >= 0) { const got = n.got ?? n.much; result.healed[i]! += got; bots[i]!.from[n.from] = (bots[i]!.from[n.from] ?? 0) + got; } }
      else if (feature === 'combat' && 'bit' in n) { const by = result.blame[doing()] ??= { harm: 0, hits: 0, at: [], downs: 0 }; by.hits++; by.at.push(now); const hit = bots.find(b => healthOf(adventure, b.p).health === n.health); if (hit) by.harm += Math.max(0, hit.health - Number(n.health)); if (n.health === 0) { result.downs++; by.downs++; } }
    },
  }, true, true);
  roles.forEach((pieces, i) => { const p = world.join(`P${i}`, 0 as never, { x: spawn.x + (i - 1) * 1.5, z: spawn.z + 5, facing: Math.PI }); adventure.joined?.(p); equip(adventure, p, pieces); bots.push({ p, pieces, seq: 0, health: 0, minds: new Map(), gone: 0, dash: 0, dashAt: 0, rests: 0, from: {} }); });
  for (let i = 0; i < 400; i++) { now += STEP_MS; world.step(STEP_MS); adventure.step(); }
  const builds = bots.map(b => buildOf(adventure, b.p));
  for (const b of bots) b.health = healthOf(adventure, b.p).health;
  const other = which === 'wartlock' ? null : new (which === 'seamantis' ? Seamantis : Bellwether)(adventure, { x: spawn.x, z: spawn.z });
  if (other && which === 'seamantis' && first) Object.defineProperty(other, 'gentle', { get: () => true, set: () => {} });
  if (health) { if (other) Object.defineProperty(other, 'alone', { value: health }); else Object.assign(TOAD.gear, { health }); }
  if (other) { for (const { p } of bots) adventure.give(p, { golden_thimble: 1, sky_bell: 1 }); other.arrive(); } else wakeToad(adventure, spawn, true);
  let act = '', attack = 0, wiped = false;
  if (other && MORE.length) Object.defineProperty(other, 'full', { get: () => healthFor(other.alone, other.crowd, which === 'seamantis' ? MORE[0]! : MORE[2]!) });
  if (toadOf(adventure) && MORE.length) (TOAD.group as { more: number }).more = MORE[1]!;
  // What is in the air or on the ground can still hit while the boss does something else.
  let cause = ''; doing = () => cause || act;
  if (other) for (const name of ['live', 'hurtIn'] as const) { const was = (other as any)[name]?.bind(other); if (was) (other as any)[name] = (...all: any[]) => { if (name === 'live') cause = 'lambs'; else if (!cause && all[0].shape === 'spot' && all[0].radius < 2) cause = 'bolts'; const mine = cause; was(...all); if (mine) cause = ''; }; }
  for (let i = 0; i < most * 1000 / STEP_MS; i++) {
    now += STEP_MS;
    const toad = other ? null : toadOf(adventure), boss = other ?? toad;
    if (!boss) break;
    if (boss.act === 'beaten') { result.won = true; result.seconds = i * STEP_MS / 1000; break; }
    if (boss.act !== act) { act = boss.act; attack++; result.acts[act] = (result.acts[act] ?? 0) + 1; if (act === 'dizzy' || other?.stunned) result.stuns++; }
    dangers = dangers.filter(d => d.until > now);
    const none = bots.every(b => isDown(adventure, b.p)); if (walks && bots.every(b => now < b.gone)) { result.seconds = i * STEP_MS / 1000; result.wipes++; break; } if (none && !wiped) result.wipes++; wiped = none;
    const minds = grudgesOf(adventure).against(other ? BOSS_IDS[other.kind] : TOAD_ID), age = (toad?.age ?? 0) * STEP_MS / 1000, marks = other?.dangers ?? [];
    for (const [k, b] of bots.entries()) {
      const { p } = b, me = healthOf(adventure, p), { slots } = buildOf(adventure, p);
      if (me.health < b.health) { result.taken[k]! += b.health - me.health; }
      b.health = me.health;
      if (minds === p) result.aimed[k]! += STEP_MS / 1000;
      if (walks && isDown(adventure, p) && now >= b.gone) b.gone = now + walks * 1000;
      if (now < b.gone) { adventure.moveTo(p, spawn.x - 24, spawn.z + k * 2); if (now + STEP_MS >= b.gone) { adventure.moveTo(p, boss.x - 9, boss.z); if (!isDown(adventure, p)) heal(adventure, p, EATS); } }
      if (now < b.gone || isDown(adventure, p)) continue;
      const notices = (key: string) => { if (!b.minds.has(key)) b.minds.set(key, will() < skill); return b.minds.get(key)!; };
      let dx = 0, dz = 0, flees = false, hurry = false;
      const away = (at: { x: number; z: number }, much: number) => { const d = Math.hypot(p.x - at.x, p.z - at.z) || 0.01; dx += (p.x - at.x) / d * much; dz += (p.z - at.z) / d * much; flees = true; };
      for (const d of dangers) if (now >= d.seen && Math.hypot(p.x - d.x, p.z - d.z) < d.r + 0.25 && notices(`d${d.id}`)) { away(d, 2); if (now < lobbed + LOB.falls * 1000) hurry = true; }
      const gap = Math.hypot(p.x - boss.x, p.z - boss.z), dir = Math.atan2(boss.x - p.x, boss.z - p.z), staff = slots.weapon?.item === 'bloom_staff' || slots.weapon?.item === 'cloud_staff' || slots.weapon?.item === 'moonwood_lantern', bow = slots.weapon?.item === 'willow_bow' || slots.weapon?.item === 'ramhorn_bow' || slots.weapon?.item === 'emberwood_crossbow' || slots.weapon?.item === 'emberwood_greatbow';
      const comes = toad ? toad.act === 'smash' && age > 0.3 && age < TOAD.smash.lands && Math.hypot(p.x - toad.aim.x, p.z - toad.aim.z) < TOAD.smash.radius + 0.3
        || (toad.act === 'slash' && age > 0.2 && age < TOAD.slash.lands || toad.act === 'double' && age < 0.95) && gap < TOAD.slash.radius + 0.2
          || toad.act === 'swing' && age > 0.35 && age < CHASE.lands * SWINGS.wartlock.slower && gap < SWINGS.wartlock.reach + 0.2
        : marks.some(m => m.since > 0.3 && isIn(m.mark, p));
      const mark = CLEVER && other ? marks.find(m => m.since > 0.3 && isIn(m.mark, p))?.mark : undefined, storm = CLEVER && other instanceof Bellwether ? other as unknown as { rings: { x: number; z: number; radius: number }[]; wheel: { way: number; on: boolean; side: number } | null } : null;
      // A ring that is about to arrive, or an arm that is about to sweep over them.
      const sweeps = !!storm && (storm.rings.some(r => { const d = Math.hypot(p.x - r.x, p.z - r.z) - r.radius; return d > 0 && d < 0.7; }) || !!storm.wheel?.on && [0, 1, 2].some(i => { const way = storm.wheel!.way + i / 3 * Math.PI * 2 + storm.wheel!.side * 0.2, { along, aside } = inLane(boss, way, p); return along > 0 && along < 9 && Math.abs(aside) < 0.7; }));
      if (toad?.lob && toad.lob.age * STEP_MS > 350 && notices(`l${i - toad.lob.age}`)) {
        // They run away from their friends with their circle, and dash out of it once it stops.
        for (const o of bots) if (o !== b && !isDown(adventure, o.p) && Math.hypot(o.p.x - p.x, o.p.z - p.z) < LOB.radius * 2) away(o.p, 1);
        if (Math.hypot(dx, dz) < 0.05) { dx += Math.cos(dir); dz -= Math.sin(dir); flees = true; }
      }
      if (toad?.act === 'great' && age > GREAT.lands - 2 && gap < GREAT.radius && toad.fire > 40 && notices(`g${attack}`)) { away(toad, 3); hurry = age > GREAT.lands - 0.5; }
      if (toad?.act === 'hunt' && age > 0.4 && age < HUNT.aims + 0.6) {
        // Out of its lane, to the nearer side.
        const px = p.x - toad.x, pz = p.z - toad.z, sx = Math.cos(toad.facing), sz = -Math.sin(toad.facing), side = px * sx + pz * sz, on = px * Math.sin(toad.facing) + pz * Math.cos(toad.facing);
        if (on > 0 && Math.abs(side) < HUNT.wide + 0.6 && notices(`h${attack}`)) { dx += sx * (side < 0 ? -2 : 2); dz += sz * (side < 0 ? -2 : 2); flees = true; hurry = age > HUNT.aims - HUNT.locks; }
      }
      if (sidesteps && comes) {
        // Each mark is seen or missed by itself, as people do.
        const seen = marks.filter(m => m.since > 0.3 && isIn(m.mark, p)).some(m => notices(`m${attack}:${Math.round(i - m.since * 1000 / STEP_MS)}`));
        if (seen) { const out = wayOut(p, marks.map(m => m.mark)); dx = Math.sin(out); dz = Math.cos(out); flees = true; hurry = marks.some(m => m.mark.shape === 'spot' && isIn(m.mark, p)); }
      } else if (comes && notices(`a${attack}`)) { if (mark) { const to = ahead({ x: 0, z: 0 }, outOf(mark as Mark, p), 2); dx += to.x; dz += to.z; flees = true; } else away(toad?.act === 'smash' ? toad.aim : boss, 2); hurry = true; }
      else if (sweeps && notices(`s${Math.floor(now / 400)}`)) hurry = true;
      const wanted = bow ? 5.5 : staff ? 5 : slots.weapon?.item === 'acorn_shield' ? 1.9 : toad ? 3.2 : 2.8;
      if (!flees) { if (gap > wanted + 0.1) { dx = boss.x - p.x; dz = boss.z - p.z; } else if ((staff || bow) && gap < 4.2) away(boss, 1); }
      const long = Math.hypot(dx, dz);
      if (!b.dash && p.charge >= 1 && now > b.dashAt && hurry) { b.dash = 1; b.dashAt = now + 1000; }
      const face = dir, dash = b.dash;
      if (dash) { b.dash = dash < 4 ? dash + 1 : 0; if (long < 0.05) { dx = Math.cos(dir); dz = -Math.sin(dir); } }
      const l = Math.hypot(dx, dz);
      if (l > 0.05) world.receive(p, ++b.seq, [{ dx: dx / l, dz: dz / l, ...(dash && { dash }) }], face); else world.look(p, face);
      if (dash || boss.act === 'rise') continue;
      if (i % 20 === 0) b.rests = will() < skill ? 0 : 1;
      if (b.rests) continue;
      const others = bots.map(o => o.p).filter(o => o !== p && !isDown(adventure, o) && Math.hypot(o.x - p.x, o.z - p.z) < 7), share = (o: Player) => { const h = healthOf(adventure, o); return h.health / h.most; };
      const weak = [...others].sort((a, c) => share(a) - share(c))[0];
      if (staff) FEATURES.combat.ask!(adventure, p, { punch: dir, seen: now, at: weak && share(weak) > share(p) + 0.25 ? [p.x + 5 * Math.cos(dir), p.z - 5 * Math.sin(dir)] : weak ? [weak.x, weak.z] : null } as never);
      else if (gap < (bow ? 8 : 3.7)) {
        // A right click whenever one is ready, but not the kinds that people hold, which begin another way.
        if (rights && slots.pendant && rightOf(slots.weapon!.item) && !HOLDS.has(slots.weapon!.item)) FEATURES.abilities.ask!(adventure, p, { press: 'offhand', dir, x: boss.x, z: boss.z });
        FEATURES.combat.ask!(adventure, p, { punch: dir, seen: now });
      }
      if (gap < 8 && slots.pendant) { if (slots.pendant.item === 'fire_pendant') FEATURES.fireball.ask!(adventure, p, { cast: dir }); else FEATURES.abilities.ask!(adventure, p, { press: 'pendant', dir }); }
    }
    world.step(STEP_MS); adventure.step(); other?.tick();
  }
  const end = other ?? toadOf(adventure); result.left = result.won || !end ? 0 : end.health / end.full;
  return { ...result, builds };
}
