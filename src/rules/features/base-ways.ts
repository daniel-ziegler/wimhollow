// On trial in the lab (/?test=element-bases, WAYS in ../base-elements.ts): what Fire, Shadow and Radiance do in their really different versions.
// Fire: a Finisher lights the ground where it lands. Shadow: a dash through the clone's target brings your last Finisher once more. Radiance: lights fall out of glowing enemies, for anyone to fetch.
import type { Adventure, Note } from '../adventure';
import { BASES, BONFIRE, LIGHT, LIGHTS, THROUGH, WAYS } from '../base-elements';
import { VERBS } from '../element-verbs';
import { far, round } from '../numbers';
import type { Player } from '../world';
import { buildOf } from './build';
import { enemiesNear, isDown, KILLED, STRUCK, type Struck } from './combat';
import type { Feature } from './feature';
import { isLast } from './healing';
import { kindOf } from './kinds';
import { rulesFor } from '../elementals';
import { clone, cloneBeside, fresh, handOn, lastLight, markOf, ring, type Enemy, type Mark } from './stacks';

interface Fire { id: number; by: Player; x: number; z: number; reach: number; heat: number; until: number; next: number }
interface Light { id: number; by: Player; x: number; z: number; /** Where it came from. */ of: { x: number; z: number }; damage: number; born: number }
/** ready: the Finisher that the clone can still repeat, and until when. seen: their dashes so far. going: one is on its way. */
interface Dancer { ready: { hit: Struck; until: number } | null; seen: number; going: boolean; x: number; z: number; told: string }
interface World { fires: Fire[]; lights: Light[]; people: Map<Player, Dancer>; hits: Struck[]; next: number; told: string }
const worlds = new WeakMap<Adventure, World>();
const worldOf = (adventure: Adventure): World => worlds.get(adventure) ?? worlds.set(adventure, { fires: [], lights: [], people: new Map(), hits: [], next: 1, told: '' }).get(adventure)!;

export type BaseWaysNews =
  /** All fires and lights that are there. Times in milliseconds: how long a fire still burns, and since when a light is there. */
  | { t: 'all'; fires: { id: number; x: number; z: number; reach: number; heat: number; ms: number }[]; lights: { id: number; x: number; z: number; from: [x: number, z: number]; age: number }[] }
  /** A Finisher lit or fed the ground here. */
  | { t: 'lit'; x: number; z: number; reach: number }
  /** Somebody fetched this light. */
  | { t: 'got'; id: number; by: number }
  /** Only for whoever it is about: the clone at this one waits for a dash, or nobody's does. */
  | { t: 'ready'; at: Mark | null }
  /** They went through it. */
  | { t: 'through'; by: number; at: Mark };
const tell = (adventure: Adventure, news: BaseWaysNews, player?: Player) => { adventure.news('baseWays', news as unknown as Note, player); };

const has = (adventure: Adventure, player: Player, element: 'fire' | 'shadow') => { const { elements = [], embers = [] } = buildOf(adventure, player).slots.weapon ?? {}; return elements.includes(element) || embers.includes(element); };
/** How hot whoever stands here burns. */
export function heatAt(adventure: Adventure, at: { x: number; z: number }): number {
  return worldOf(adventure).fires.reduce((most, f) => (far(f, at) <= f.reach ? Math.max(most, f.heat) : most), BONFIRE.outside);
}
/** How far the edge of an enemy is from its middle, in tiles. */
const wide = (who: Enemy) => ('kind' in who ? kindOf(who).target * 0.6 : 1.3);

STRUCK.push((adventure, struck) => { if (VERBS.on && (BASES.fire || BASES.shadow) && isLast(adventure, struck.player, struck.move)) worldOf(adventure).hits.push(struck); });

const out = new WeakSet<Enemy>();
KILLED.push((adventure, player, imp) => {
  if (!VERBS.on || !BASES.radiance || WAYS.radiance !== 'lights' || out.has(imp)) return;
  const damage = lastLight(adventure, player, imp); if (damage !== null) { out.add(imp); fallsFrom(adventure, player, imp, damage); }
});

/** A Finisher feeds the fire that it lands in, or lights a new one. */
function light(adventure: Adventure, player: Player, at: { x: number; z: number }) {
  const world = worldOf(adventure), { now } = adventure, there = world.fires.filter(f => far(f, at) <= f.reach + 0.3).sort((a, b) => far(a, at) - far(b, at))[0];
  if (there) { there.reach = Math.min(BONFIRE.widest, there.reach + BONFIRE.wider); there.heat = Math.min(BONFIRE.hottest, there.heat + BONFIRE.hotter); there.until = now + BONFIRE.lasts; }
  else {
    const own = world.fires.filter(f => f.by === player);
    if (own.length >= BONFIRE.most) { const [old] = own.sort((a, b) => a.until - b.until); world.fires = world.fires.filter(f => f !== old); }
    world.fires.push({ id: world.next++, by: player, x: round(at.x), z: round(at.z), reach: BONFIRE.reach, heat: BONFIRE.heat, until: now + BONFIRE.lasts, next: now });
  }
  const f = there ?? world.fires.at(-1)!; tell(adventure, { t: 'lit', x: f.x, z: f.z, reach: round(f.reach) });
}
function burn(adventure: Adventure) {
  const world = worldOf(adventure), { now } = adventure;
  world.fires = world.fires.filter(f => now < f.until);
  for (const f of world.fires) {
    if (now < f.next) continue;
    f.next = now + BONFIRE.every;
    const from = fresh(adventure, f.by); from.fed.set(f.by, now + BONFIRE.every * 2);
    const { most } = rulesFor('fire', buildOf(adventure, f.by).bends);
    for (const who of enemiesNear(adventure, f, f.reach)) handOn(adventure, 'fire', from, who, 1, most);
  }
}

/** A light falls out of this enemy, a few steps away, where people can walk. */
export function fallsFrom(adventure: Adventure, player: Player, who: Enemy, damage: number) {
  const world = worldOf(adventure), from = { x: round(who.x), z: round(who.z) }; let at = from;
  for (let tries = 0; tries < 10; tries++) { const a = adventure.random() * Math.PI * 2, x = round(who.x + Math.sin(a) * (LIGHTS.far + wide(who) - 0.5)), z = round(who.z + Math.cos(a) * (LIGHTS.far + wide(who) - 0.5)); if (adventure.land.isFree(x, z)) { at = { x, z }; break; } }
  world.lights.push({ id: world.next++, by: player, ...at, of: from, damage, born: adventure.now });
}
function goesOff(adventure: Adventure, l: Light, fetched: Player | null) {
  const world = worldOf(adventure), reach = fetched ? LIGHTS.reach : LIGHT.near * 0.6;
  world.lights = world.lights.filter(o => o !== l);
  if (fetched) tell(adventure, { t: 'got', id: l.id, by: fetched.id });
  ring(adventure, l.by, [{ at: [-1, l.x, l.z], damage: l.damage * (fetched ? LIGHTS.times : LIGHTS.alone), reach, near: enemiesNear(adventure, l, reach), from: fresh(adventure, l.by) }], p => !!fetched && (p === fetched || far(p, l) <= LIGHT.near));
}
function fetch(adventure: Adventure) {
  const { now } = adventure, all = [...worldOf(adventure).lights];
  for (const [i, l] of all.entries()) {
    if (now < l.born + LIGHTS.lands) continue;
    const by = [...adventure.players.values()].filter(p => !isDown(adventure, p) && far(p, l) <= LIGHTS.near).sort((a, b) => far(a, l) - far(b, l))[0];
    if (by) goesOff(adventure, l, by); else if (now >= l.born + LIGHTS.lasts || i < all.length - LIGHTS.most) goesOff(adventure, l, null);
  }
}

/** How close the way from a to b comes to somebody. */
function passes(a: { x: number; z: number }, b: { x: number; z: number }, who: { x: number; z: number }): number {
  const dx = b.x - a.x, dz = b.z - a.z, long = dx * dx + dz * dz, u = long ? Math.max(0, Math.min(1, ((who.x - a.x) * dx + (who.z - a.z) * dz) / long)) : 0;
  return Math.hypot(a.x + dx * u - who.x, a.z + dz * u - who.z);
}
function dance(adventure: Adventure, player: Player) {
  const { people } = worldOf(adventure), { now } = adventure, d = people.get(player) ?? people.set(player, { ready: null, seen: player.dashes, going: false, x: player.x, z: player.z, told: '' }).get(player)!;
  if (d.seen !== player.dashes) { d.seen = player.dashes; d.going = true; }
  if (d.ready && now >= d.ready.until) d.ready = null;
  const who = d.ready && cloneBeside(adventure, player);
  if (d.going && d.ready && who && passes(d, player, who) <= wide(who) + THROUGH.near) {
    // From where they came, so that the enemy is between them and their clone.
    const way = Math.atan2(d.x - who.x, d.z - who.z); tell(adventure, { t: 'through', by: player.id, at: markOf(who) });
    clone(adventure, player, [{ ...d.ready.hit, who, dir: way + Math.PI }], way, THROUGH.part); d.ready = null;
  }
  if (player.dash === 0) d.going = false;
  d.x = player.x; d.z = player.z;
  const at = d.ready && who ? markOf(who) : null, told = at ? String(at[0]) : '';
  if (told !== d.told) { d.told = told; tell(adventure, { t: 'ready', at }, player); }
}

export const baseWays: Feature = {
  gear: true,
  left(adventure, player) { const world = worldOf(adventure); world.people.delete(player); world.fires = world.fires.filter(f => f.by !== player); world.lights = world.lights.filter(l => l.by !== player); },
  step(adventure) {
    const world = worldOf(adventure), { now } = adventure, hits = world.hits.splice(0);
    if (!VERBS.on && !world.fires.length && !world.lights.length && !world.told) return;
    const fire = VERBS.on && BASES.fire && WAYS.fire === 'bonfire', shadow = VERBS.on && BASES.shadow && WAYS.shadow === 'through';
    for (const player of new Set(hits.map(h => h.player))) {
      // Several that one blow hits count once, for the one that took the most.
      const [most] = hits.filter(h => h.player === player).sort((a, b) => b.damage - a.damage);
      if (fire && has(adventure, player, 'fire')) light(adventure, player, most!.who);
      if (shadow && has(adventure, player, 'shadow')) { const d = world.people.get(player); if (d) d.ready = { hit: most!, until: now + THROUGH.keeps }; }
    }
    if (fire) burn(adventure); else world.fires = [];
    if (WAYS.radiance === 'lights') fetch(adventure); else world.lights = [];
    if (shadow) for (const player of adventure.players.values()) dance(adventure, player);
    else for (const [player, d] of world.people) { if (d.told) tell(adventure, { t: 'ready', at: null }, player); world.people.delete(player); }
    const told = [...world.fires.map(f => [f.id, f.reach, f.until]), ...world.lights.map(l => l.id)].join();
    if (told !== world.told) { world.told = told; tell(adventure, { t: 'all', fires: world.fires.map(f => ({ id: f.id, x: f.x, z: f.z, reach: round(f.reach), heat: round(f.heat / BONFIRE.hottest), ms: f.until - now })), lights: world.lights.map(l => ({ id: l.id, x: l.x, z: l.z, from: [l.of.x, l.of.z], age: now - l.born })) }); }
  },
};
