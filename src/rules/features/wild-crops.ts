// Crops that grow wild, in worlds with gear: a few of each in its own part of the world. Picking one gives fruit and a seed for the farm, and then it is gone for good.
import { givesMore, underMoon } from './fed';
import type { Adventure } from '../adventure';
import { chance } from '../forest';
import { bestSickle, CROPS, PLANTER_SEEDS, SICKLES, WILD, WILD_KINDS, wildCrop, type CropId, type WildKind } from '../crops';
import type { ItemId } from '../items';
import type { Land } from '../land';
import { fromMountain } from '../mountain';
import { HOMES } from '../planters';
import { FARM_ONLY, FEW_NEAR_START, hasPlenty, PICKED } from '../plenty';
import { FIND_TEACHES } from '../professions';
import type { Thing } from '../things';
import { far } from '../numbers';
import type { Player } from '../world';
import { isIntro } from './guide-steps';
import { justFound } from './bag';
import { tellReap } from './farming';
import { findPage } from './cooking';
import { found, haulOf } from './found';
import { anyoneCooks } from './cook-stage';
import { farmStep } from './farm-steps';
import type { Feature } from './feature';
import { behindGrand, closedWithGear, hides } from './gathering';
import { AMOUNTS, placeOf, shareSlowly } from './area-mix';
import { isOut, upThere } from './gathering-wide';
import { inHollow, NEAR, open, spread, spreadSlowly, vineCovers, type Spot } from './gathering-spots';
import { gainXp, XP } from './levels';
import { forgetDue, picked } from './sprouts';

/** How often a page of a recipe lies beside a wild plant, until all pages of that place are found. */
const PAGE = 0.08;
const MOST = 12, APART = 11, ROOM = 0.8;
/** Work that rests again and again, so that it can be spread over many steps of the world. */
type Slowly<T> = Generator<void, T>;
/** On a wide land each area has its own amount. It rests after each area. */
function* pickFrom(land: Land, kind: keyof typeof AMOUNTS, spots: Spot[], salt: number, clear: (s: Spot) => boolean, most = MOST): Slowly<Spot[]> {
  if (!land.map.places) return spread(spots, most, most === MOST ? APART : 22, salt, clear);
  const there = new Map<string, Spot[]>(), found: Spot[] = [], behind = behindGrand(land), seen = (s: Spot) => !land.beyond(s.x, s.z) && clear(s) && !behind(s);
  for (const [i, spot] of spots.entries()) { if (i % 300 === 299) yield; const place = placeOf(land, spot), list = there.get(place); if (list) list.push(spot); else there.set(place, [spot]); }
  for (const [place, amount] of Object.entries(AMOUNTS[kind])) { yield; found.push(...yield* shareSlowly(land, there.get(place) ?? [], { [place]: amount }, salt, seen)); }
  yield;
  // Some near the start too, so that people meet them soon after the first trail.
  const { near, from, to, apart } = CLOSE, more = near[kind as WildKind], close = more ? yield* spreadSlowly(spots.filter(s => { const out = far(s, land.map.spawn); return out > from && out < to; }), more, apart, salt + 5, s => seen(s) && found.every(f => far(f, s) > apart)) : [];
  const all: Spot[] = [];
  for (const [i, middle] of [...found, ...close].entries()) { if (i % 3 === 2) yield; all.push(...patch(middle, salt + i, seen)); }
  return all;
}
/** On a wide land crops grow beside the paths, because a plant far off was hardly ever found: how far from a path at most, how often one has a second or even a third beside it, and how far apart those are, all in tiles. Becca wants people to find mostly one at a time. */
const PATCH = { path: 8, second: 0.18, third: 0.04, near: 1.3, far: 2.1 } as const;
/** And how many patches of the first crops are this close to the start. */
const CLOSE = { near: { wild_dewberry: 4, wild_starberry: 2, wild_unicorn_carrot: 1 } as { readonly [K in WildKind]?: number }, from: 22, to: 85, apart: 20 } as const;
/** Raise it after a change to where they grow: worlds that people play in then get them anew, also those that were picked for good. Saved as a note. */
const PATCHES = 5, PATCHES_NOTE = 'farming:wild:patches';
/** A plant, sometimes with one or two more of its kind around it, unevenly. */
function patch(middle: Spot, salt: number, clear: (s: Spot) => boolean): Spot[] {
  const all = [middle], luck = chance(middle.x, middle.z, salt + 7), many = luck < PATCH.third ? 3 : luck < PATCH.second ? 2 : 1, turn = chance(middle.x, middle.z, salt + 8) * Math.PI * 2;
  for (let i = 0; i < 9 && all.length < many; i++) {
    const way = turn + i * 2.4, out = PATCH.near + (PATCH.far - PATCH.near) * chance(middle.x + i, middle.z, salt + 9), next = { x: Math.round((middle.x + Math.sin(way) * out) * 100) / 100, z: Math.round((middle.z + Math.cos(way) * out) * 100) / 100 };
    if (all.every(o => far(o, next) >= PATCH.near) && clear(next)) all.push(next);
  }
  return all;
}
/** On the mountain, in its own tiles, on level ground in the meadows. */
const MEADOWS = [[13.6, 9.2], [-7.8, -8.3], [9.2, 0.4], [-9.6, 11], [7.8, 11.8], [-18.6, -21], [11.2, -6.6], [-1.8, 0.8], [0.2, 28], [-2.2, -20.2], [-6.7, 3.1], [-11.7, 32.4]] as const;
/** One spot in every few tiles that this part of the land has, somewhere in there. It rests after each row. */
function* scattered(land: Land, salt: number, fits: (spot: Spot) => boolean): Slowly<Spot[]> {
  const { size } = land.map, spots: Spot[] = [];
  for (let z = 0; z < size; z += 2) {
    for (let x = 0; x < size; x += 2) { const spot = { x: x + chance(x, z, salt) * 2, z: z + chance(x, z, salt + 1) * 2 }; if (fits(spot)) spots.push(spot); }
    yield;
  }
  return spots;
}
/** Many kinds share the forest and the Hollow, so there are fewer of each of these. In the forest they grow anywhere, also far from the paths. */
const FEWER = 8;
const SPOTS: Record<WildKind, (adventure: Adventure) => Slowly<Spot[]>> = {
  wild_dewberry: a => forest(a, 'wild_dewberry', 101, 3, 40),
  // Beside the paths, where people come by.
  wild_bellsquash: a => forest(a, 'wild_bellsquash', 104, 1.8, 4),
  // Near the paths, a little further in.
  wild_starberry: a => forest(a, 'wild_starberry', 113, 2.2, 9),
  wild_moonmorel: a => hollow(a, 'wild_moonmorel', 107),
  *wild_cloudberry(a) {
    const closed = closedWithGear(a);
    if (a.land.map.places) return upThere(a.land, closed, 'cloudberry', 0.5);
    return a.land.map.mountain ? MEADOWS.map(([u, v]) => fromMountain(u, v)).filter(({ x, z }) => a.land.isFree(x, z, 0.5) && !closed.some(g => Math.hypot(g.x - x, g.z - z) < g.radius + 0.5)) : [];
  },
  wild_elderberry: a => forest(a, 'wild_elderberry', 121, 3, Infinity, FEWER),
  wild_unicorn_carrot: a => forest(a, 'wild_unicorn_carrot', 130, 3, Infinity, FEWER),
  wild_lantern_gourd: a => forest(a, 'wild_lantern_gourd', 133, 1.8, Infinity, FEWER),
  wild_acorn_squash: a => forest(a, 'wild_acorn_squash', 136, 1.8, Infinity, FEWER),
  wild_bilberry: a => hollow(a, 'wild_bilberry', 139, FEWER),
  wild_buckwheat: a => hollow(a, 'wild_buckwheat', 142, FEWER),
  wild_button_squash: a => hollow(a, 'wild_button_squash', 148, FEWER),
  wild_heartbeet: a => hollow(a, 'wild_heartbeet', 154, FEWER),
  wild_moon_truffle: a => hollow(a, 'wild_moon_truffle', 157, FEWER / 2),
};
/** Not where something else stands already, and a few steps from every other crop, so that no part of the land turns into a field. */
const apart = (a: Adventure) => { const things = [...a.things.values()].map(t => ({ x: t.x, z: t.z, room: wildCrop(t) ? 6 : 1.2 })); return (s: Spot) => !things.some(t => Math.abs(t.x - s.x) < t.room && Math.abs(t.z - s.z) < t.room && Math.hypot(t.x - s.x, t.z - s.z) < t.room); };
/** Whether none of this kind belongs anywhere on a wide land, so that nobody has to look over all of it for them. */
const nowhere = ({ land }: Adventure, kind: keyof typeof AMOUNTS) => land.map.places !== undefined && !Object.keys(AMOUNTS[kind]).length;
/** On open ground in the Mushroom Hollow. */
function* hollow(a: Adventure, kind: keyof typeof AMOUNTS, salt: number, most = MOST): Slowly<Spot[]> {
  if (nowhere(a, kind)) return [];
  const alone = most === MOST ? () => true : apart(a), { land } = a, { wild } = land.map, free = open(land, closedWithGear(a), hides), covered = vineCovers(land);
  if (!wild?.hollow) return [];
  const spots = yield* scattered(land, salt, s => { if (inHollow(land, s) !== 1) return false; const path = wild.path(s.x, s.z); return path > 1.2 && (!land.map.places || path < PATCH.path) && wild.shore(s.x, s.z) > 1; });
  return yield* pickFrom(land, kind, spots, salt + 2, s => land.isFree(s.x, s.z, ROOM) && alone(s) && free(s) && !covered(s), most);
}
/** On open grass in the forest, this far from a path. */
function* forest(a: Adventure, kind: keyof typeof AMOUNTS, salt: number, from: number, to: number, most = MOST): Slowly<Spot[]> {
  if (nowhere(a, kind)) return [];
  const alone = most === MOST ? () => true : apart(a), { land } = a, { wild, spawn } = land.map, free = open(land, closedWithGear(a), (tree, x, z) => hides({ ...tree, size: tree.size * 1.35 }, x, z));
  if (!wild) return [];
  // What is quick to say comes first.
  const fits = (s: Spot) => { if (inHollow(land, s) !== 0 || (land.map.places ? !isOut(land, s) : Math.hypot(s.x - spawn.x, s.z - spawn.z) >= NEAR)) return false; const path = wild.path(s.x, s.z); return path > (land.map.places ? Math.min(from, 1.8) : from) && path < (land.map.places ? PATCH.path : to) && wild.shore(s.x, s.z) > 1.2; };
  const spots = yield* scattered(land, salt, fits);
  return yield* pickFrom(land, kind, spots, salt + 2, s => land.isFree(s.x, s.z, ROOM) && alone(s) && free(s), most);
}

const foundNote = (adventure: Adventure, player: Player, crop: CropId) => `farming:found:${crop}:${adventure.key(player)}`;
/** Whether they have picked this in the wild before. */
export const hasFound = (adventure: Adventure, player: Player, crop: CropId) => adventure.recall(foundNote(adventure, player, crop)) === true;
export function pick(adventure: Adventure, player: Player, plant: Thing, swung = false) {
  const crop = wildCrop(plant)!, { fruit, seed } = CROPS[crop], note = foundNote(adventure, player, crop), first = !adventure.recall(note);
  const sickle = bestSickle(adventure.bag(player)), { seed: extra, more } = sickle ? SICKLES[sickle] : { seed: 0, more: 0 };
  if (sickle) tellReap(adventure, player, sickle, plant, [plant], swung);
  if (!extras.get(adventure)?.has(plant.id)) picked(adventure, plant);
  adventure.remove(plant);
  if (plant.kind === LAST) adventure.remember(LAST_NOTE, [[plant.x, plant.z], ...lastPicked(adventure)].slice(0, SPARE.many));
  // On land with areas some give only their seed, and what a sickle adds is for the harvest at home.
  const plenty = hasPlenty(adventure.land.map), bare = plenty && FARM_ONLY.includes(crop);
  const fruits = bare ? {} : underMoon(adventure, player, haulOf(adventure, player, { [fruit]: (plenty ? PICKED.crop : WILD.fruit + more) + Number(givesMore(adventure, player)) }, 'plant', crop));
  adventure.give(player, { ...fruits, [seed]: 1 + Number(adventure.random() < extra) });
  found(adventure, player, crop, FIND_TEACHES.plant);
  justFound(adventure, player, bare ? seed : fruit);
  gainXp(adventure, player, XP.gather, 'gather');
  if (adventure.random() < PAGE && (!HOMES.mountain.loves.includes(crop) || !findPage(adventure, 'mountain', player))) findPage(adventure, inHollow(adventure.land, plant) === 1 ? 'hollow' : 'forest', player);
  if (!first) return;
  adventure.remember(note, true);
  adventure.news('bag', { got: seed }, player);
}

/** Worlds where some are still missing, and the kind whose places are being looked for. That goes over the whole land, which would stop the world for up to a second, so it goes on by a few rows in each step. */
const missing = new WeakMap<Adventure, { kinds: WildKind[]; now: { kind: WildKind; work: Slowly<Spot[]> } | null }>(), ROWS = 6;
const isWild = (what: string) => (WILD_KINDS as readonly string[]).includes(what);
export const noteOf = (kind: WildKind) => `farming:wild:${kind.slice('wild_'.length)}`;
function put(adventure: Adventure, kind: WildKind, spots: readonly Spot[]) {
  if (!spots.length) return;
  for (const { x, z } of spots) { adventure.clearGround(x, z); adventure.add(kind, x, z); }
  adventure.remember(noteOf(kind), true);
  thinOut(adventure, kind);
}
/** Takes away what is too much near the start (FEW_NEAR_START), the closest first. Also in worlds that people already play in, each time they start. */
function thinOut(adventure: Adventure, kind: WildKind) {
  const few = FEW_NEAR_START[kind], { map } = adventure.land;
  if (!few || !hasPlenty(map)) return;
  const near = [...adventure.thingsOf(kind)].map(t => ({ t, out: far(t, map.spawn) })).filter(({ out }) => out < few.within).sort((a, b) => b.out - a.out);
  for (const { t } of near.slice(few.most)) adventure.remove(t);
}
/** Until somebody has been taught by the cook in the Mushroom Hollow, only star berries grow in the forest around the start. Becca asked for one kind there, because all of them at once were too much right after the Seamantis. */
const FOREST: readonly WildKind[] = ['wild_dewberry', 'wild_bellsquash', 'wild_elderberry', 'wild_unicorn_carrot', 'wild_lantern_gourd', 'wild_acorn_squash'];
const waits = (adventure: Adventure, kind: WildKind) => FOREST.includes(kind) && !anyoneCooks(adventure);
/** All at once, for a world that nobody is in yet. */
function plant(adventure: Adventure, kind: WildKind) {
  const work = SPOTS[kind](adventure);
  for (;;) { const { done, value } = work.next(); if (done) { put(adventure, kind, value); return; } }
}
/** A few rows further. Says whether anything is left to do. */
function plantOn(adventure: Adventure, left: { kinds: WildKind[]; now: { kind: WildKind; work: Slowly<Spot[]> } | null }): boolean {
  if (!left.now) { const next = left.kinds.findIndex(kind => !waits(adventure, kind)), [kind] = next < 0 ? [] : left.kinds.splice(next, 1); if (!kind) return left.kinds.length > 0; left.now = { kind, work: SPOTS[kind](adventure) }; }
  const { kind, work } = left.now;
  const { done, value } = adventure.goOn(work, ROWS);
  if (done) { left.now = null; put(adventure, kind, value); }
  return true;
}
/** Glowcaps lie in the Hollow as they always did, and edelweiss on the mountain. Taking one gives a spore for the farm. */
const SPORES: { readonly [I in ItemId]?: CropId } = { glowcap: 'glowcap', edelweiss: 'edelweiss' };
export function sporeFrom(adventure: Adventure, player: Player, item: ItemId) {
  const crop = SPORES[item];
  if (!crop || !adventure.gear) return;
  const note = foundNote(adventure, player, crop), first = !adventure.recall(note), { seed } = CROPS[crop];
  adventure.give(player, { [seed]: 1 });
  if (!first) return;
  adventure.remember(note, true);
  adventure.news('bag', { got: seed }, player);
}

/** The one exception: everyone cooks their first dish by themselves, also a friend who comes when all of this is picked. So while the whole world has fewer dewberries than this left and somebody here still needs some for that dish, or their first seed, one is back every `rests` milliseconds where the last ones grew. */
const LAST = 'wild_dewberry', LAST_NOTE = 'farming:wild:last', SPARE = { many: 3, rests: 2 * 60_000 } as const;
const lastPicked = (adventure: Adventure) => (adventure.recall(LAST_NOTE) as [x: number, z: number][] | undefined) ?? [];
const spared = new WeakMap<Adventure, number>();
/** Those that came back this way. No other sprouts for them, or there would be more and more. */
const extras = new WeakMap<Adventure, Set<number>>();
function needsOne(adventure: Adventure, player: Player): boolean {
  const step = farmStep(adventure, player), bag = adventure.bag(player);
  return step === 'cook' ? (bag.dewberry ?? 0) < 3 : (step === 'pick' || step === 'plant') && !PLANTER_SEEDS.some(seed => bag[seed]);
}
/** One more of this plant on free ground, as close to a place as there is room. It stands for itself: no other sprouts once it is picked. */
export function plantNear(adventure: Adventure, kind: WildKind, [midX, midZ]: readonly [number, number], from = 0): boolean {
  const things = [...adventure.things.values()];
  for (let i = 0; i < 200; i++) {
    const r = from + Math.sqrt(i) * 0.6, x = Math.round((midX + Math.sin(i * 2.4) * r) * 100) / 100, z = Math.round((midZ + Math.cos(i * 2.4) * r) * 100) / 100;
    if (!adventure.land.isFree(x, z, ROOM) || things.some(t => far(t, { x, z }) < PATCH.near)) continue;
    adventure.clearGround(x, z);
    extras.set(adventure, (extras.get(adventure) ?? new Set()).add(adventure.add(kind, x, z).id));
    return true;
  }
  return false;
}
function spareOne(adventure: Adventure) {
  const { now } = adventure, spots = lastPicked(adventure);
  if (!spots.length || now - (spared.get(adventure) ?? -Infinity) < SPARE.rests || adventure.thingsOf(LAST).filter(t => !t.state.gone).length >= SPARE.many || ![...adventure.players.values()].some(p => needsOne(adventure, p))) return;
  spared.set(adventure, now);
  // Somebody may have built there since, so a little further away will do.
  for (const spot of spots) if (plantNear(adventure, LAST, spot)) return;
}

export const wildCrops: Feature = {
  gear: true,
  open(adventure) {
    // They come later on the longer first trail.
    if (isIntro(adventure)) {
      missing.set(adventure, { kinds: [...WILD_KINDS], now: null });
      for (const thing of [...adventure.things.values()]) if (wildCrop(thing)) adventure.remove(thing);
      for (const kind of WILD_KINDS) adventure.remember(noteOf(kind), false);
      adventure.remember(PATCHES_NOTE, PATCHES);
      return;
    }
    // Laid anew while people play, a little at a time.
    if (adventure.land.map.places && adventure.recall(PATCHES_NOTE) !== PATCHES) {
      const lived = WILD_KINDS.some(kind => adventure.recall(noteOf(kind)));
      adventure.remember(PATCHES_NOTE, PATCHES);
      if (lived) {
        forgetDue(adventure, isWild);
        for (const thing of [...adventure.things.values()]) if (wildCrop(thing)) adventure.remove(thing);
        for (const kind of WILD_KINDS) adventure.remember(noteOf(kind), false);
        missing.set(adventure, { kinds: [...WILD_KINDS], now: null });
        return;
      }
    }
    for (const kind of WILD_KINDS) thinOut(adventure, kind);
    // Laid before there was a cook, in a world where nobody has begun to cook.
    if (!anyoneCooks(adventure)) for (const kind of FOREST) if (adventure.recall(noteOf(kind))) { for (const plant of adventure.thingsOf(kind)) adventure.remove(plant); adventure.remember(noteOf(kind), false); }
    const kinds = WILD_KINDS.filter(kind => !adventure.recall(noteOf(kind)));
    // A world that people already play in gets new kinds while they play.
    if (kinds.length < WILD_KINDS.length) missing.set(adventure, { kinds, now: null });
    else { for (const kind of kinds) if (!waits(adventure, kind)) plant(adventure, kind); missing.set(adventure, { kinds: kinds.filter(kind => waits(adventure, kind)), now: null }); }
  },
  step(adventure) {
    const left = missing.get(adventure);
    if (left && !isIntro(adventure) && !plantOn(adventure, left)) missing.delete(adventure);
    spareOne(adventure);
    // Picked before they were gone for good: those come back one last time.
    for (const thing of adventure.things.values()) if (thing.state.gone && wildCrop(thing) && adventure.now >= Number(thing.state.until)) adventure.change(thing, { gone: false, until: 0 });
  },
  use: Object.fromEntries(WILD_KINDS.map(kind => [kind, (adventure: Adventure, player: Player, plant: Thing) => pick(adventure, player, plant)])),
};
