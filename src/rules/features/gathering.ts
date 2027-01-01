// Items lying in the world. Branches, stones and whatever else nobody can grow come back after a while. What people can plant is gone for good.
import { campCircles } from '../camps-land';
import { smallRuinsOn } from '../small-ruins';
import { CAVE_ROOM } from '../cave';
import type { Adventure } from '../adventure';
import { GROWS_BACK_MS } from '../config';
import { glowcapSpots } from '../hollow';
import { partsOf } from '../hollow-wide';
import { isGathered, isItemId, type ItemId } from '../items';
import type { Land } from '../land';
import { tileAt, type Scenery } from '../map';
import { CROP_IDS, CROPS, isGrown, WILD_KINDS, wildCrop } from '../crops';
import { ACORNS, hasPlenty, PICKED } from '../plenty';
import { FIND_TEACHES } from '../professions';
import type { Thing } from '../things';
import { hasTaken, justFound } from './bag';
import { hasRoom } from './storage';
import { GRANDS } from '../areas-map';
import { CAIRNS_REACH } from './cairns';
import { keyTaken } from './chest';
import { acornSpots, behindVine, truffleSpots } from './crow';
import { isIntro } from './guide-steps';
import type { Feature } from './feature';
import { branchSpots, inHollow, mossSpots, mountainSpots, reedSpots, stoneSpots, type Spot } from './gathering-spots';
import { SPREAD } from './area-mix';
import { CALM, calmDown, clearExtraStones, hasStonesEnough, isCalmed, layAtPonds, layForGroup, mayReturn, POND_BACK_MS, returnsAt, tookExtra } from './gathering-more';
import { isOut, WIDE_LYING } from './gathering-wide';
import { bramblesOn, toGrove, trailFrom } from './grove';
import { GARDENS, reachOf, type Garden } from './puzzle-board';
import { gardensLaid } from './puzzle-places';
import { givesMore, underMoon } from './fed';
import { found, haulOf } from './found';
import { pickedCaps } from './mender-caps';
import { forgetDue, forgetGroups, hasGroups, layGlowcaps, picked } from './sprouts';
import { noteOf, sporeFrom } from './wild-crops';

/** What teaches gathering when people pick it up. */
export const RARE_LYING: ReadonlySet<ItemId> = new Set<ItemId>(['golden_acorn', 'moon_moss', 'edelweiss']), COMMON_LYING: ReadonlySet<ItemId> = new Set<ItemId>(['glowcap', 'reed']);
/** How long after it was taken an item lies there again. Items that aren't listed are gone for good, like something an enemy dropped. In worlds with planters so is whatever grows there (`isGrown`), and then this only says that it lies around: see `backAfter`. */
export const BACK_AFTER_MS: { readonly [I in ItemId]?: number } = { gem_seed: GROWS_BACK_MS, branch: GROWS_BACK_MS, stone: GROWS_BACK_MS, glowcap: GROWS_BACK_MS, golden_acorn: GROWS_BACK_MS, reed: GROWS_BACK_MS, moon_moss: GROWS_BACK_MS, edelweiss: GROWS_BACK_MS, cloud_wool: GROWS_BACK_MS };

/** How long until this lies here again, or 0 for never. */
function backAfter(adventure: Adventure, thing: Thing): number {
  const item = thing.state.item as ItemId;
  if (adventure.gear && isGrown(item)) return 0;
  if (item === 'golden_acorn' && hasPlenty(adventure.land.map)) return ACORNS.back;
  // Stones at ponds come back soon only until the Seamantis was beaten.
  if (thing.state.pond) return hasStonesEnough(adventure) ? BACK_AFTER_MS[item] ?? 0 : POND_BACK_MS;
  return isCalmed(adventure, thing) ? CALM.back : BACK_AFTER_MS[item] ?? 0;
}

/** What grew where it lies: the fruit of crops, acorns and reeds. */
const CROP_FRUITS: ReadonlySet<ItemId> = new Set<ItemId>(CROP_IDS.map(id => CROPS[id].fruit)), PLANTS: ReadonlySet<ItemId> = new Set<ItemId>([...CROP_FRUITS, 'golden_acorn', 'reed']);

/** Low items that tall grass would hide. Seeds and reeds are taller, and look better standing in it. */
const LOW: readonly string[] = ['moon_moss', 'branch', 'stone', 'glowcap', 'golden_acorn'] satisfies ItemId[];

/** What lies where others lay that left the game: golden acorns among the mushrooms of the Hollow, for the crow there, and tufts of cloud wool in the snow. Worlds are saved with these names, as notes and in area-mix.ts. */
const INSTEAD = { rose_truffle: 'golden_acorn', ice_shard: 'cloud_wool' } as const satisfies Record<string, ItemId>;
export type Lying = ItemId | keyof typeof INSTEAD;
const itemOf = (lying: string) => (Object.hasOwn(INSTEAD, lying) ? INSTEAD[lying as keyof typeof INSTEAD] : lying) as ItemId;
/** Golden acorns lie in the forest and in the Hollow, and each has its own round. */
const isLying = (thing: Thing, lying: string, land: Land) => thing.state.item === itemOf(lying) && (thing.state.item !== 'golden_acorn' || (lying === 'rose_truffle') === inHollow(land, thing) > 0);
/** Where each item lies in a new world. An older world gets the items that it never had. */
const LYING: { [I in Lying]?: (adventure: Adventure) => Spot[] } = {
  gem_seed: seedSpots, branch: a => branchSpots(a.land, keepOut(a)), stone: a => stoneSpots(a.land, keepOut(a)),
  golden_acorn: a => acornSpots(a.land, [...keepOut(a), ...a.thingsOf('ruin').map(({ x, z }) => ({ x, z, radius: 6 })), ...a.thingsOf('pickup').map(({ x, z }) => ({ x, z, radius: 0.4 }))], hides), rose_truffle: a => truffleSpots(a.land, hides),
  glowcap: ({ land }) => {
    const isFree = (x: number, z: number) => land.isFree(x, z, 0.35);
    return partsOf(land.map.wild).flatMap(({ at, families }) => glowcapSpots(at, isFree, families));
  },
};
/** The same for the items that only worlds with gear have. */
const GEAR_LYING: typeof LYING = {
  // Some seeds near the first garden too, because it teaches the sword, which takes gem fruit. The others lie behind the brambles.
  gem_seed: a => [...firstSeeds(a), ...seedSpots(a)],
  reed: a => reedSpots(a.land, closedWithGear(a), hides), moon_moss: a => mossSpots(a.land, closedWithGear(a), hides),
  edelweiss: a => mountainSpots(a.land, closedWithGear(a), 'edelweiss'), ice_shard: a => mountainSpots(a.land, closedWithGear(a), 'ice_shard'),
};

/** Whether a treetop or bush stands between a spot and the camera, which looks at the land turned by 42 degrees. */
export function hides({ kind, x, z, size }: Scenery, spotX: number, spotZ: number) {
  const dx = x - spotX, dz = z - spotZ, nearer = dx * 0.669 + dz * 0.743, aside = Math.abs(dx * 0.743 - dz * 0.669);
  return kind === 'oak' || kind === 'hollowtree' ? nearer > -1 && nearer < 6.5 * size && aside < 2.6 * size : nearer > 0 && nearer < 2 * size && aside < 1.3 * size;
}

/** The same for the painted things of the large areas, such as giant flowers and stumps, which stand far higher. */
const grands = new WeakMap<Land['map'], readonly { x: number; z: number; deep: number; wide: number }[]>();
export function behindGrand({ map }: Land): (spot: Spot) => boolean {
  const tall = grands.get(map) ?? map.scenery.filter(s => s.kind === 'grand').map(({ x, z, look }) => ({ x, z, deep: GRANDS[look!]!.tall * 0.95, wide: Math.max(GRANDS[look!]!.room * 0.75, 0.8) }));
  grands.set(map, tall);
  return ({ x, z }) => tall.some(s => { const dx = s.x - x, dz = s.z - z, nearer = dx * 0.669 + dz * 0.743; return nearer > 0 && nearer < s.deep && Math.abs(dx * 0.743 - dz * 0.669) < s.wide; });
}

/** How many tiles wide the squares are by which `hidden` finds what stands near. */
const SQUARE = 8;
const hiders = new WeakMap<Land['map'], Map<string, Scenery[]>>();
/** Whether anything that stands hides a spot. While someone places a thing, their browser asks for many spots with every step, so it never looks through the whole land. */
export function hidden({ map, felled }: Pick<Land, 'map' | 'felled'>, x: number, z: number): boolean {
  let squares = hiders.get(map);
  if (!squares) {
    hiders.set(map, squares = new Map());
    for (const s of map.scenery) {
      const far = 7.1 * s.size, [x0, x1, z0, z1] = [s.x - far, s.x + far, s.z - far, s.z + far].map(v => Math.floor(v / SQUARE)) as [number, number, number, number];
      for (let b = z0; b <= z1; b++) for (let a = x0; a <= x1; a++) { const key = `${a},${b}`, all = squares.get(key); if (all) all.push(s); else squares.set(key, [s]); }
    }
  }
  return squares.get(`${Math.floor(x / SQUARE)},${Math.floor(z / SQUARE)}`)?.some(s => !felled.has(s.id) && hides(s, x, z)) ?? false;
}

const SEEDS = 10, SEED_GAP = 1.6;
/** A garden, with some room around it. */
const aroundGarden = (g: Garden) => ({ x: g.x, z: g.z, radius: Math.max(reachOf(g) + 0.7, g.cave ? CAVE_ROOM : 0) });
/** Without those that everyone has solved, where people may build. */
export const gardensOn = (land: Land) => { const free = new Set([...land.ofKind('garden')].flatMap(t => (t.state.free ? [t.state.board] : []))); return gardensLaid(land).filter(g => !free.has(g.id)).map(aroundGarden); };
/** Also out of the brambles, and off the path between them. */
export const keepOut = ({ land }: Pick<Adventure, 'land'>) => [...gardensOn(land), ...bramblesOn(land).map(b => ({ x: b.x, z: b.z, radius: 0.6 })), ...['first', 'pen'].flatMap(gate => trailFrom(land.map, gate)).map(({ x, z }) => ({ x, z, radius: 1.5 }))];
/** With gear: also away from the cairns, the ruin, the boss, and whatever else lies around. And from the camps, which clear their ground once, when they are built: what is laid there before that is lost, and what comes later lies in the fight. */
export const closedWithGear = (a: Adventure) => [...keepOut(a), ...campCircles(a.land.map), ...smallRuinsOn(a.land.map).map(({ x, z, wide }) => ({ x, z, radius: wide })), ...[...a.things.values()].flatMap(({ kind, x, z }) => { const radius = kind === 'cairns' ? CAIRNS_REACH : kind === 'ruin' ? 6 : kind === 'bramble' ? 0 : 0.6; return radius ? [{ x, z, radius }] : []; }), ...[a.land.map.boss, a.land.map.arena].flatMap(b => (b ? [{ x: b.x, z: b.z, radius: b.radius + 1 }] : []))];
const firstChest = (adventure: Adventure) => adventure.thingsOf('chest').find(c => c.state.recipe === 'builders_wand');
/** In a world saved before the first chest moved, the seeds still lie round its old place. */
function seedsLeftBehind(adventure: Adventure) {
  const chest = firstChest(adventure), seeds = adventure.thingsOf('pickup').filter(t => t.state.item === 'gem_seed');
  return chest && seeds.every(s => Math.hypot(s.x - chest.x, s.z - chest.z) > 10) ? seeds : [];
}
/** On open grass around the first chest and along the path to it, nearest first, and never in a garden. */
function seedSpots(adventure: Adventure): Spot[] {
  const { land } = adventure, found: Spot[] = [], chest = firstChest(adventure), gardens = GARDENS.map(aroundGarden);
  if (!chest) return found;
  // A spiral out from the chest, so seeds lie on every side of it that has room.
  for (let i = 0; i < 1300 && found.length < SEEDS; i++) {
    const far = 1.7 + i * 0.02, turn = i * 2.4, x = chest.x + Math.sin(turn) * far, z = chest.z + Math.cos(turn) * far;
    if (tileAt(land.map, x, z) !== 'grass' || !land.isFree(x, z, 0.6) || toGrove(land.map, { x, z }) > -0.9) continue;
    if (gardens.some(g => Math.hypot(g.x - x, g.z - z) < g.radius)) continue;
    if (land.map.scenery.some(s => hides(s, x, z))) continue;
    if (found.every(s => Math.hypot(s.x - x, s.z - z) >= SEED_GAP)) found.push({ x, z });
  }
  return found;
}

const FIRST_SEEDS = 4;
/** On open grass around the first garden, a few steps apart. */
const firstSeeds = (adventure: Adventure) => nearFirstGarden(adventure, FIRST_SEEDS);
function nearFirstGarden(adventure: Adventure, most: number): Spot[] {
  const { land } = adventure, { x: midX, z: midZ } = GARDENS[0]!, closed = closedWithGear(adventure), found: Spot[] = [];
  for (let i = 0; i < 400 && found.length < most; i++) {
    const far = reachOf(GARDENS[0]!) + 1.5 + i * 0.02, turn = i * 2.4, x = midX + Math.sin(turn) * far, z = midZ + Math.cos(turn) * far;
    if (tileAt(land.map, x, z) !== 'grass' || !land.isFree(x, z, 0.6) || closed.some(g => Math.hypot(g.x - x, g.z - z) < g.radius) || land.map.scenery.some(s => hides(s, x, z))) continue;
    if (found.every(s => Math.hypot(s.x - x, s.z - z) >= SEED_GAP * 2)) found.push({ x, z });
  }
  return found;
}

/** The amounts in area-mix.ts are new to this world: what lies out in the open goes, and everything is laid once more. What is behind the hedge at the start stays, and so do the reeds that the first trail put beside its first imps (guide.ts), because it does that only once. */
function layAgain(adventure: Adventure, items: readonly string[]) {
  const [x, z] = adventure.land.map.places!.firstImps, ofTrail = (t: Thing) => t.state.item === 'reed' && Boolean(adventure.recall('guide:stop')) && Math.hypot(t.x - x, t.z - z) < 8;
  for (const thing of adventure.thingsOf('pickup')) if (items.some(item => isLying(thing, item, adventure.land)) && isOut(adventure.land, thing) && !ofTrail(thing)) adventure.remove(thing);
  for (const thing of [...adventure.things.values()]) if (wildCrop(thing)) adventure.remove(thing);
  forgetDue(adventure, () => true); forgetGroups(adventure);
  for (const item of items) adventure.remember(`gathering:${item}`, false);
  for (const kind of WILD_KINDS) adventure.remember(noteOf(kind), false);
  adventure.remember('gathering:ponds', false);
  adventure.remember('gathering:spread', SPREAD);
}

/** There are fewer golden acorns now, so a world from before gets them anew, once. */
function layAcornsAgain(adventure: Adventure) {
  for (const thing of adventure.thingsOf('pickup')) if (thing.state.item === 'golden_acorn' && isOut(adventure.land, thing)) adventure.remove(thing);
  for (const item of ['golden_acorn', 'rose_truffle']) adventure.remember(`gathering:${item}`, false);
  adventure.remember('gathering:acorns', ACORNS.round);
}

/** Worlds where something waits for the end of the longer first trail. */
const waiting = new WeakSet<Adventure>();
/** What is still being laid while people play, one item in each step. All of it at once would stop the world for everyone. */
const laying = new WeakMap<Adventure, Generator<void, void>>();
/** Lays everything that a world still lacks. It rests after each item. */
function* lay(adventure: Adventure): Generator<void, void> {
  // Glowcaps grow only in the Hollow. Some used to grow around the first puzzles, and saved worlds still have those.
  for (const thing of adventure.thingsOf('pickup')) if (thing.state.item === 'glowcap' && inHollow(adventure.land, thing) === 0) adventure.remove(thing);
  // Amber only comes out of rocks, see mining.ts. It lay under oaks once, and saved worlds still have that.
  for (const thing of adventure.thingsOf('pickup')) if (thing.state.item === 'amber') adventure.remove(thing);
  for (const thing of adventure.thingsOf('pickup')) if (Object.hasOwn(INSTEAD, String(thing.state.item))) adventure.change(thing, { item: itemOf(String(thing.state.item)) });
  const left = adventure.land.map.places ? [] : seedsLeftBehind(adventure);
  if (left.length) { left.forEach(seed => adventure.remove(seed)); adventure.remember('gathering:gem_seed', false); }
  const { places } = adventure.land.map, lying: typeof LYING = { ...LYING, ...(adventure.gear && GEAR_LYING) };
  if (places && adventure.recall('gathering:spread') !== SPREAD) layAgain(adventure, Object.keys(lying));
  if (places && adventure.recall('gathering:acorns') !== ACORNS.round) layAcornsAgain(adventure);
  if (places) for (const [item, spots] of Object.entries(WIDE_LYING)) lying[item as Lying] = a => spots(a.land, closedWithGear(a), hides);
  // Those in groups are laid at the end. A world from before that gets all edelweiss back too, once, because nothing would sprout for what was picked.
  const plenty = adventure.gear && hasPlenty(adventure.land.map), regroup = plenty && !hasGroups(adventure);
  if (plenty) delete lying.glowcap;
  if (regroup) { for (const thing of adventure.thingsOf('pickup')) if (thing.state.item === 'edelweiss') adventure.remove(thing); adventure.remember('gathering:edelweiss', false); }
  // Gem seeds come later on the longer first trail.
  if (isIntro(adventure)) { waiting.add(adventure); delete lying.gem_seed; for (const thing of adventure.thingsOf('pickup')) if (thing.state.item === 'gem_seed') adventure.remove(thing); adventure.remember('gathering:gem_seed', false); }
  const kept = places ? adventure.thingsOf('pickup') : [];
  for (const [item, spots] of Object.entries(lying)) {
    const key = `gathering:${item}`;
    const had = adventure.recall(key);
    if (had && item !== 'rose_truffle') continue;
    // Some of those in the Hollow came later, and one used to lie out of sight. So a world that has its first ones gets those that are missing.
    const there = had ? adventure.thingsOf('pickup').filter(t => isLying(t, item, adventure.land)) : [];
    // Finding their places takes longer than all else when a world wakes. So the note says how many belong here, and a world that has them all doesn't look.
    if (typeof had === 'number' && there.length >= had && !there.some(t => behindVine(adventure.land, t, hides))) continue;
    for (const t of [...there]) if (behindVine(adventure.land, t, hides)) { adventure.remove(t); there.splice(there.indexOf(t), 1); }
    // Behind the hedge at the start, a saved world only gets as many as it lacks.
    const beside = (at: { x: number; z: number }) => !isOut(adventure.land, at), lies = kept.filter(t => isLying(t, item, adventure.land) && beside(t));
    const all = adventure.gear ? spots(adventure).filter(s => !adventure.thingsOf('cairns').some(c => Math.hypot(c.x - s.x, c.z - s.z) < CAIRNS_REACH)) : spots(adventure);
    let inside = all.filter(beside).length - lies.length;
    const found = all.filter(s => there.every(t => Math.hypot(t.x - s.x, t.z - s.z) > 4) && (!lies.length || !beside(s) || (lies.every(t => Math.hypot(t.x - s.x, t.z - s.z) > 2) && inside-- > 0))).slice(0, Math.max(0, all.length - there.length));
    if (item === 'rose_truffle' && found.length + there.length > 0) adventure.remember(key, all.length);
    if (!found.length) { yield; continue; }
    for (const { x, z } of found) { if (LOW.includes(itemOf(item))) adventure.clearGround(x, z); adventure.add('pickup', x, z, { item: itemOf(item) }); }
    if (item !== 'rose_truffle') adventure.remember(key, true);
    yield;
  }
  if (regroup) { layGlowcaps(adventure); yield; }
  if (!adventure.recall('gathering:ponds')) { layAtPonds(adventure, closedWithGear(adventure), (x, z) => hidden(adventure.land, x, z)); adventure.remember('gathering:ponds', true); }
}
export const gathering: Feature = {
  open(adventure) { clearExtraStones(adventure, Infinity); laying.delete(adventure); for (const work = lay(adventure); !work.next().done;); calmDown(adventure); },
  step(adventure) {
    if (waiting.has(adventure) && !isIntro(adventure)) { waiting.delete(adventure); laying.set(adventure, lay(adventure)); }
    const more = laying.get(adventure);
    if (more && adventure.goOn(more).done) laying.delete(adventure);
    for (const thing of adventure.things.values())
      if (thing.kind === 'pickup' && thing.state.gone && adventure.now >= returnsAt(adventure, thing) && mayReturn(adventure, thing)) adventure.change(thing, { gone: false, until: 0 });
    calmDown(adventure);
    layForGroup(adventure, () => closedWithGear(adventure), (x, z) => hidden(adventure.land, x, z));
  },
  use: {
    pickup(adventure, player, thing) {
      const { item } = thing.state;
      if (!isItemId(item) || !hasRoom(adventure, player, item)) return;
      hasTaken(adventure, player);
      // Twigs, stones, ice and gem seeds aren't worth a harvest moon.
      // It is never less than what lies there. Twigs and stones lie everywhere and teach nothing.
      const teaches = isGathered(item) ? RARE_LYING.has(item) ? FIND_TEACHES.rare : COMMON_LYING.has(item) ? FIND_TEACHES.common : 0 : 0, rare = (item === 'glowcap' || item === 'edelweiss') && hasPlenty(adventure.land.map) ? PICKED[item] : 0;
      const haul = isGathered(item) ? haulOf(adventure, player, { [item]: rare || 1 }, rare ? 'plant' : 'ground', teaches ? item : null) : { [item]: 1 };
      adventure.give(player, PLANTS.has(item) ? underMoon(adventure, player, haul) : haul);
      if (item === 'glowcap') pickedCaps(adventure, player, thing, haul.glowcap ?? 0);
      if (teaches) found(adventure, player, item, teaches);
      if (CROP_FRUITS.has(item) && givesMore(adventure, player)) adventure.give(player, { [item]: 1 });
      justFound(adventure, player, item);
      sporeFrom(adventure, player, item);
      if (item === 'chest_key') keyTaken(adventure, player);
      const wait = backAfter(adventure, thing);
      if (wait) adventure.change(thing, { gone: true, until: adventure.now + wait }); else { tookExtra(adventure, thing); picked(adventure, thing); adventure.remove(thing); }
    },
  },
};
