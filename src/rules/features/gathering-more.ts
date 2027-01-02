// More to pick up where it is needed: extra sticks, stones and gem seeds while several people play, and stones that every pond always has. And fewer around the start once the Seamantis is beaten.
// The extra stones are for the first tools and walls, so they end once the Seamantis was beaten.
import type { Adventure } from '../adventure';
import { GROWS_BACK_MS } from '../config';
import { chance } from '../forest';
import type { Land } from '../land';
import { tileAt } from '../map';
import { far } from '../numbers';
import type { Thing } from '../things';
import { placeOf } from './area-mix';
import { backAt } from './bosses/boss';
import { spread, type Spot } from './gathering-spots';
import { pondsOn, startPond } from './gathering-wide';
import { hasReached, isOnOwn, wasMantisBeaten } from './guide-steps';

/** What there is more of in a group, because everyone needs it for their first tools. Not reeds: Tobias wants at most two around a pond. */
const SHARED: readonly unknown[] = ['branch', 'stone', 'gem_seed', 'brook_flax'];
/** For each further person who plays, this share of what lies there gets one more beside it. Up to MOST people count. */
const SHARE = 0.6, MOST = 4;
/** Fewer sticks and stones: with more, Becca found far too many lying around in a group. Of brook flax all of it, because friends who start together all want their first bags at once. */
const SHARES: { readonly [item: string]: number | undefined } = { branch: 0.3, stone: 0.3, brook_flax: 1 };
const shareOf = (item: unknown) => SHARES[String(item)] ?? SHARE;
/** Whether the one lying there gets an extra one for this many people. Always the same answer, so a smaller share only takes some of them away. */
const getsExtra = (item: unknown, id: number, group: number) => chance(id, group, 337) < shareOf(item);
/** An extra stick or stone from when there were more of them. */
const isTooMany = ({ state }: Thing) => (state.item === 'branch' || state.item === 'stone') && Number(state.group) > 1 && !getsExtra(state.item, Number(state.of), Number(state.group));
/** The extra ones come where nobody is this close, in tiles. */
const UNSEEN = 14;
/** How often to look, and how many come at once, so that a group arriving isn't hundreds of messages in one moment. */
const EVERY_MS = 2000, AT_ONCE = 8;

/** No extra stone is laid where this many lie within CROWDED.within tiles already, or they cover the ground around the start for a group of four. */
export const CROWDED = { most: 12, within: 12 };

/** Whether this world has beaten the Seamantis, ever. Tobias: from then on there are far too many stones. So nobody gets extra ones any more, and those at ponds take as long as everything else. */
export const hasStonesEnough = (adventure: Adventure) => adventure.recall(backAt('seamantis')) !== undefined;
const isExtraStone = ({ state }: Thing) => state.item === 'stone' && Number(state.group) > 1;
/** Takes extra stones away again once there are enough, and always the extra sticks and stones that are too many. Only `layForGroup` lays those. What people drop or put down is `loot` and stays. A few at a time where nobody sees it, or all at once while a world opens. */
export function clearExtra(adventure: Adventure, most = AT_ONCE) {
  const people = [...adventure.players.values()], enough = hasStonesEnough(adventure);
  for (const thing of adventure.thingsOf('pickup').filter(t => ((enough && isExtraStone(t)) || isTooMany(t)) && people.every(p => far(p, t) >= UNSEEN)).slice(0, most)) adventure.remove(thing);
}

type Closed = readonly (Spot & { radius: number })[];
type Hidden = (x: number, z: number) => boolean;
const isClear = (land: Land, closed: Closed, hidden: Hidden, s: Spot) =>
  land.isFree(s.x, s.z, 0.35) && !land.inMarket(s.x, s.z) && far(s, land.map.spawn) > 3 && tileAt(land.map, s.x, s.z) !== 'path' && !closed.some(g => far(g, s) < g.radius + 0.5) && !hidden(s.x, s.z);

/** A few steps from one that lies there, with free ground all the way between them, so that nobody has to look for a way to it. */
function beside(land: Land, closed: Closed, hidden: Hidden, thing: Thing, group: number): Spot | null {
  const place = placeOf(land, thing), from = chance(thing.id, group, 331) * 6.28;
  for (let i = 0; i < 24; i++) {
    const r = 1.6 + i * 0.09, s = { x: thing.x + Math.cos(from + i * 2.4) * r, z: thing.z + Math.sin(from + i * 2.4) * r };
    if (isClear(land, closed, hidden, s) && placeOf(land, s) === place && [0.25, 0.5, 0.75].every(t => land.isFree(thing.x + (s.x - thing.x) * t, thing.z + (s.z - thing.z) * t, 0.25))) return s;
  }
  return null;
}

/** Whether something taken may lie there again now. Extra ones only while enough people play, and out of sight. */
export function mayReturn(adventure: Adventure, { x, z, state }: Thing): boolean {
  if (Number(state.group) <= 1) return true;
  if (Number(state.group) > adventure.players.size) return false;
  for (const p of adventure.players.values()) if (far(p, { x, z }) < UNSEEN) return false;
  return true;
}

// ---- the start after the Seamantis ----
/** Until she is beaten, everyone needs a lot there for their first tools. After that Becca wants only a few to be seen at once. reach: how far around the start that is. apart: two of the same kind lie no closer than this. back: when one is there again, and onTrail: while somebody here still makes their first tools, such as a friend who came later. */
export const CALM = { reach: 60, apart: { branch: 11, stone: 11 }, back: 16 * 60_000, onTrail: 60_000 } as const;
/** Whether this lies around the start of a world where that is over. */
export function isCalmed(adventure: Adventure, { x, z, state }: Pick<Thing, 'x' | 'z' | 'state'>): boolean {
  const { map } = adventure.land;
  return (state.item === 'branch' || state.item === 'stone') && adventure.intro && far(map.spawn, { x, z }) < CALM.reach && (map.wild?.start?.(x, z) ?? true) && hasReached(adventure, 'sew') && wasMantisBeaten(adventure);
}
/** Nobody shall come to an empty brook: while fewer than this many flax plants stand there for each person who plays, picked ones are back after `back` milliseconds. */
const FLAX = { each: 3, back: 2 * 60_000 } as const;
const scarce = new WeakMap<Adventure, { at: number; is: boolean }>();
function isFlaxScarce(adventure: Adventure): boolean {
  const known = scarce.get(adventure);
  if (known && adventure.now - known.at < EVERY_MS) return known.is;
  const is = adventure.thingsOf('pickup').filter(t => t.state.item === 'brook_flax' && !t.state.gone).length < FLAX.each * Math.min(MOST, Math.max(1, adventure.players.size));
  scarce.set(adventure, { at: adventure.now, is });
  return is;
}
/** When something taken is there again. */
export function returnsAt(adventure: Adventure, thing: Thing): number {
  const until = Number(thing.state.until);
  if (thing.state.item === 'brook_flax' && isFlaxScarce(adventure)) return until - GROWS_BACK_MS + FLAX.back;
  return !thing.state.pond && isCalmed(adventure, thing) && [...adventure.players.values()].some(p => isOnOwn(adventure, p)) ? until - CALM.back + CALM.onTrail : until;
}
const calmedAt = new WeakMap<Adventure, number>();
/** Takes away what is too much around the start by then, where nobody sees it. The stones that belong to a pond stay. It always finds the same ones to keep, so nothing about it needs saving. */
export function calmDown(adventure: Adventure) {
  if (adventure.now - (calmedAt.get(adventure) ?? -EVERY_MS) < EVERY_MS) return;
  calmedAt.set(adventure, adventure.now);
  const lying = adventure.thingsOf('pickup').filter(t => isCalmed(adventure, t)), own = (t: Thing) => Number(t.state.group) <= 1, kept: Thing[] = [], people = [...adventure.players.values()];
  let gone = 0;
  for (const thing of lying.sort((a, b) => Number(b.state.pond && own(b)) - Number(a.state.pond && own(a)) || a.id - b.id)) {
    const item = thing.state.item as keyof typeof CALM.apart;
    if (own(thing) && (thing.state.pond || kept.every(k => k.state.item !== item || far(k, thing) >= CALM.apart[item]))) { kept.push(thing); continue; }
    // All at once while nobody is there, and otherwise a few at a time.
    if ((people.length && gone >= AT_ONCE) || (!thing.state.gone && people.some(p => far(p, thing) < UNSEEN))) continue;
    adventure.remove(thing); gone++;
  }
}

/** Extra ones that are gone for good, so that they aren't laid once more. */
const TOOK = 'gathering:took';
const tookBefore = (adventure: Adventure) => (adventure.recall(TOOK) as string[] | undefined) ?? [];
export function tookExtra(adventure: Adventure, { state }: Thing) { if (Number(state.group) > 1) adventure.remember(TOOK, [...tookBefore(adventure), `${state.of}:${state.group}`]); }

const looked = new WeakMap<Adventure, number>();
/** Where there was no room beside one, so that nobody looks there every two seconds. Tried again when the world starts. */
const full = new WeakMap<Adventure, Set<string>>();
/** Lays the extra ones for as many people as play now, those closest to somebody first. They stay when people leave, but once taken they only come back for a group. */
export function layForGroup(adventure: Adventure, closed: () => Closed, hidden: Hidden) {
  const people = [...adventure.players.values()], many = Math.min(people.length, MOST);
  if (!many || adventure.now - (looked.get(adventure) ?? -EVERY_MS) < EVERY_MS) return;
  looked.set(adventure, adventure.now);
  clearExtra(adventure);
  if (many < 2) return;
  let none = full.get(adventure);
  if (!none) full.set(adventure, none = new Set());
  const enough = hasStonesEnough(adventure), lying = adventure.thingsOf('pickup').filter(t => SHARED.includes(t.state.item) && !(enough && t.state.item === 'stone')), have = new Set([...tookBefore(adventure), ...lying.filter(t => Number(t.state.group) > 1).map(t => `${t.state.of}:${t.state.group}`)]);
  const wanted: { thing: Thing; group: number; key: string; near: number }[] = [];
  for (const thing of lying) {
    if (Number(thing.state.group) > 1 || isCalmed(adventure, thing)) continue;
    const near = Math.min(...people.map(p => far(p, thing)));
    // Whatever is a few steps from it has to be out of sight too.
    if (near < UNSEEN + 4) continue;
    for (let group = 2; group <= many; group++) {
      const key = `${thing.id}:${group}`;
      if (getsExtra(thing.state.item, thing.id, group) && !have.has(key) && !none.has(key)) wanted.push({ thing, group, key, near });
    }
  }
  if (!wanted.length) return;
  const shut = [...closed()], stones: Spot[] = lying.filter(t => t.state.item === 'stone');
  for (const { thing, group, key } of wanted.sort((a, b) => a.near - b.near).slice(0, AT_ONCE)) {
    const at = beside(adventure.land, shut, hidden, thing, group);
    if (!at || (thing.state.item === 'stone' && stones.filter(s => far(s, at) < CROWDED.within).length >= CROWDED.most)) { none.add(key); continue; }
    if (thing.state.item === 'stone') stones.push(at);
    if (thing.state.item !== 'gem_seed') adventure.clearGround(at.x, at.z);
    adventure.add('pickup', at.x, at.z, { item: thing.state.item!, group, of: thing.id, pond: thing.state.pond ?? false });
    shut.push({ ...at, radius: 0.6 });
  }
}

/** A stone beside a pond lies there again after this long, much sooner than anything else, because Becca wants a couple there always. */
export const POND_BACK_MS = 2 * 60_000;
/** Two stones at each pond, and three at one with this many tiles of water. Those that lie there already count. */
const LARGE = 40;
export function layAtPonds(adventure: Adventure, closed: Closed, hidden: Hidden) {
  const { land } = adventure, { wild, size } = land.map, shut = [...closed];
  if (!wild) return;
  const stones = adventure.thingsOf('pickup').filter(t => t.state.item === 'stone');
  const ponds = pondsOn(land), start = startPond(land).filter(pond => !ponds.some(p => p.includes(pond[0]!)));
  for (const pond of [...start, ...ponds]) {
    const around = [-2, -1, 0, 1, 2], tiles = new Set(pond.flatMap(at => around.flatMap(dz => around.map(dx => at + dz * size + dx)))), most = pond.length < LARGE ? 2 : 3;
    const there = stones.filter(s => tiles.has(Math.floor(s.z) * size + Math.floor(s.x)) && wild.shore(s.x, s.z) < 2).slice(0, most);
    for (const stone of there) if (!stone.state.pond) adventure.change(stone, { pond: true });
    const spots = [...tiles].flatMap(at => [0, 1, 2, 3].map(i => { const x = at % size, z = Math.floor(at / size); return { x: x + (i % 2 + chance(x, z, 341 + i)) / 2, z: z + (Math.floor(i / 2) + chance(x, z, 351 + i)) / 2 }; }))
      .filter(s => { const off = wild.shore(s.x, s.z); return off > 0.5 && off < 1.5; });
    // Where trees stand close around a pond, at last under a treetop, which opens for whoever walks there.
    for (const covers of [hidden, () => false]) for (let apart = 8; apart > 1.4 && there.length < most; apart *= 0.7)
      for (const { x, z } of spread(spots, most - there.length, apart, 361, s => there.every(t => far(t, s) >= apart) && isClear(land, shut, covers, s))) {
        adventure.clearGround(x, z);
        const stone = adventure.add('pickup', x, z, { item: 'stone', pond: true });
        there.push(stone); stones.push(stone); shut.push({ x, z, radius: 0.6 });
      }
  }
}
