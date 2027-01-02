// Where wild enemies live. Homes are spread evenly over the whole land, a little by chance, and each kind has its own habits
// (`forest` and `hollow` in kinds/). Nothing here is saved: after a restart the homes are somewhere else.
// Only homes near people are lived in. The others wait, so a big land costs no more than a small one.
import { around, insideOf, livesIn, LOOSE, type Country } from '../countries';
import { campAt } from '../camps-land';
import { hasReached, isIntro, isOnOwn, needsImps } from './guide-steps';
import type { Adventure } from '../adventure';
import { climbAt, CLIMB_FREE, CLIMB_SHRINES } from '../climb';
import { fromMountain, mountainOf, onMountain } from '../mountain';
import type { ThingKind } from '../things';
import { arrivalOn } from '../waterfall';
import { cavesOn } from '../cave';
import type { Region } from '../wide-map';
import { toGrove } from './grove';
import { gardenAt, gardensIn, gardensOf, type GardenSpot, type Imp, type Imps } from './imps';
import { IMP_KIND_IDS, kindOf, type ImpKind } from './kinds';
import { isMildAt } from './kinds/dread';
import { rankOf } from './kinds/ranks';
import type { Habit } from './kinds/kind';
import { roomAt } from './kinds/roomy';
import { manyIn } from './difficulty';
import { eased } from './kinds/harder';
import { LASTING, lastsAt } from './kinds/lasting';
import { fitTo, HOLLOW_GROUP, MOST_FOR, peopleIn } from './kinds/for-few';
import { CAMPS, campSize, crewFor, evenOut } from './camps';
import { BIG_ROOM, bigOf, homesUp, HUNT_BACK, HUNTS, strongholdAt, type Big, type Hunt } from './hunts';
import { isOnHerWay } from '../mender';
import { BEATEN_RARE, QUESTS, RARE, RARE_KINDS, RARES, tierAt, turnOf, type RareKind } from './rares';
import { mistAt } from './mist';
import { levelThere } from '../hard-places';
import { LIVES, peakAt, PEAKS, placeOf } from './area-mix';
import { dangerOf, ranksFor } from './tier-spread';
import { nextNight } from '../daytime';
import { clamp, far } from '../numbers';
import { inLamplight } from '../spirit-lamp';
import { wayAround } from './way';
import { isEnding, NIGHT, nightNow } from './night';
import { spotOf, villageOf } from './villages';
import { POST, postsOf, type Post } from './map-guards';

interface Spot { x: number; z: number }
/** The way from Ondalo's gate to the moon door, where the story leads people soon after the Wartlock, also someone alone who is still level 2. The ground there is meant for level 4, and an Elite beside it beats them in seconds. */
const TO_MARKET: readonly Spot[] = [{ x: 18, z: 260 }, { x: 37, z: 278 }, { x: 37, z: 327 }, { x: 47, z: 350 }];
/** From Ondalo's gate to the shrine beyond Thistle Down, straight over the grass and by the path. People come there alone at about level 5. */
const TO_SHRINE: readonly (readonly Spot[])[] = [[{ x: 34, z: 219 }, { x: 84, z: 221 }, { x: 102, z: 221 }, { x: 117, z: 228 }], [{ x: 88, z: 256 }, { x: 101, z: 241 }, { x: 105, z: 229 }, { x: 117, z: 220 }]];
/** The way that Wim shows up the mountain, from the first bridge to the second. Everybody comes through there, also alone and at level 6. */
const UP_MOUNTAIN: readonly Spot[] = [{ x: -31.6, z: -15.5 }, { x: -24.4, z: -24.9 }, { x: -3.5, z: -46.6 }, { x: 1.5, z: -53 }, { x: 1.4, z: -64.3 }];
/** How far a spot is from such a way. */
const offWay = (way: readonly Spot[], at: Spot) => Math.min(...way.slice(1).map((b, i) => {
  const a = way[i]!, share = clamp(((at.x - a.x) * (b.x - a.x) + (at.z - a.z) * (b.z - a.z)) / ((b.x - a.x) ** 2 + (b.z - a.z) ** 2));
  return far(at, { x: a.x + share * (b.x - a.x), z: a.z + share * (b.z - a.z) });
}));
/** The strongest that lives beside the way to the market. */
const BESIDE_IT = rankOf('veteran');
/** Distances are in tiles, times in milliseconds. */
export const DENS = {
  /** From one home to the next in the forest and in the Hollow. When the Hollow got three times the ground, Becca asked for no more enemies there, only more room between them. The forest that grew around it got no more either. */
  apart: 21.5, inHollow: 26,
  /** So many homes in the whole Hollow on land with homelands, the four of its rare enemy not counted. */
  hollowMost: 68,
  /** No home is closer to the start, to the ruin, to the way to the fence gardens, to the boss or to the chest in the Hollow. `arena` is from the edge of the open ground beside the boss. */
  start: 9, ruin: 8, grove: 3, boss: 10, arena: 3, chest: 6,
  /** Nor to a beach, from its middle. Becca wants no enemies on the shore where canoes land. */
  beach: 24,
  /** Nor to where the goals send people with their first canoe: whoever has just beaten the Wartlock alone comes there. */
  river: 20,
  /** Nor do Elites and rare enemies live this close to the way from Ondalo's gate to the moon door (`TO_MARKET`). */
  market: 16,
  /** Nor does anyone live this close to the ways to the shrine beyond Thistle Down (`TO_SHRINE`), and strongholds stay further off. Only on land with homelands. */
  shrine: 11, strongShrine: 17,
  /** Nor does anyone live this close to the way up the mountain (`UP_MOUNTAIN`). */
  story: 12,
  /** Only where there is less mist than this. */
  mist: -0.5,
  /** Nor this close to anything people built. */
  built: 9,
  /** Nor this close to a waystone. Becca wants nobody to wake up in danger: this is the farthest that any kind sees (9) and strolls (5), and how far from the stone people wake (4), with a little over. */
  waystone: 20,
  /** Nor this close to the mushroom cook, because people were attacked while they talked to it. */
  cook: 24,
  /** Nor this close to a yellow leaf that leads to the old spirit: as far as any kind sees and strolls together, so that nobody is attacked on that way. */
  leaves: 15,
  /** Nor this close to the edge of a puzzle, because Becca wants nobody there to be noticed: how far from it people are at its sign (4.6), and how far any kind sees (9), strolls (3) and stands from the middle of its home (2). */
  puzzle: 18.6,
  /** The same for the first imps and those near the start, which only notice whoever bumps into them, and have to stay close. */
  mildPuzzle: 10,
  /** Treetops hide what is this close to a spot a little south of them. */
  trees: 3.6,
  /** How near the water is for a kind that lives by it, and how far a kind stays from one that it shuns. */
  shore: 8, shuns: 14,
  /** The first home in the Hollow is more than this share of the way from its middle to its edge. */
  rim: 0.5,
  /** They come when someone is this near, before anyone can see it, and go when nobody is. */
  wakes: 36, sleeps: 46,
  /** A camp that comes back at night does so only while nobody is this near, because all of them do it at the same time and people would see it. */
  unseen: 20,
  /** Once some were beaten, the home is full again after `back`, up to `strays` from the old spot, and never closer to anyone than `people`. */
  back: 180_000, strays: 5, people: 10,
  /** The first imps, while somebody still needs them: how soon after the last was beaten others come, how long until the next try when there is no way in, and how far from their home they begin to walk there. */
  soon: 12_000, again: 3000, from: 11, to: 20,
  /** How far those who live together are from the middle. */
  beside: 1.4,
  /** From the ground of a camp (camps-world.ts). */
  camps: 12,
} as const;
/** On the mountain, in its own tiles (`u` and `v` in rules/mountain.ts). Few live there, so that there is quiet ground between them. */
const MOUNTAIN = {
  homes: 6, apart: 11,
  /** Where people can walk, short of the last bridge. */
  from: { u: -21, v: -26 }, to: { u: 21, v: 17 },
  /** The clearing for a boss, the three open spots for shrines, and where the last bridge arrives. */
  quiet: [{ u: 4, v: 19, far: 9 }, { u: 3, v: -13, far: 14 }, { u: -9, v: -13, far: 7 }, { u: 13.5, v: -12.5, far: 7 }, { u: 0, v: 4, far: 7 }],
  /** From the middle of a stone puzzle. */
  cairns: 9,
  /** So much of the ground this far around has to be free, or a fight there is all corners. */
  around: 2.6, free: 0.75,
} as const;
/** On the larger mountain nobody lives this close to the boss or to a shrine. */
const CLIMB_RAM = 18, CLIMB_QUIET = 8;
/** How far the areas around it reach from their middles. */
const PEAK = { wide: 26, deep: 20 } as const;
export const BUILT: readonly ThingKind[] = ['workbench', 'wall', 'door', 'floor', 'stairs', 'roof', 'storage_chest', 'gem_plant', 'planter', 'shrine', 'waystone', 'cooking_fire', 'stone_wall', 'stone_gate', 'lantern', 'spirit_lamp', 'furniture', 'mushroom_cook', 'stump_spirit', 'mender'];
/** Those of them that also stand there by themselves, and could keep the first imps away for good. */
const WILD: readonly ThingKind[] = ['gem_plant', 'shrine', 'waystone', 'mushroom_cook', 'stump_spirit', 'mender'];
/** THICK: darts for each home that would fit in the Hollow side by side. */
const TRIES = 9000, THICK = 235, MEADOW = 0.35, AT_ONCE = 800;
/** On land with areas of their own (rules/wide-map.ts) most enemies live in those, and the ground between them is quieter. */
const WIDE = {
  apart: 31, inHollow: 35, /** From the edge of an area to the next home outside it. */ off: 12,
  /** Darts for each area, and for the rest of the land. */ tries: 700, rest: 22_000,
  /** The first imps, close to where the first trail ends. */ first: [0, 1] as readonly number[], /** Once it is over, the first goals send people back to them for more tufts (`patchGoals` in client/goals.ts). So then there are this many, and they are always back after so long, in milliseconds. */ later: 3, soon: 60_000, /** On the longer first trail nobody but the first imps lives this close to the start until it ends, so that its way stays peaceful, and those only come once the group has a sword. */ calm: 122, /** Nobody else lives this close to them, or people would meet a bear cub there with their first sword. */ around: 24,
} as const;

/** No other home is so close to the edge of a people's homeland, or to one of the small groups. same: two homes of homelands this close were one fight with both, so only the one further from a path is lived in. */
const COUNTRY = { off: 6, loose: 24, same: 13 } as const;

/** The plain imps near the start (`startImps` in wide-map.ts), so that nobody runs out of thistle tufts. `many` alone in each home, one more for every `each` people who play, and never more than `most`. Full again `back` milliseconds after the last fight. They look for a spot up to `strays` from their own, because people build around there, and no other wild home is closer than `around`. */
export const START = { many: 2, each: 2, most: 4, back: 60_000, strays: 10, around: 16 } as const;

/** Until when a stronghold stays beaten, saved for each. */
const BEATEN = 'stronghold:';

export interface Den extends Spot {
  readonly kind: ImpKind; readonly inHollow: boolean; readonly onMountain?: true;
  /** How many live there now, or will when people come. */
  left: number;
  /** The extra ones of a dangerous night: how many of them are left, and which night they came for. */
  more?: number; night?: number;
  /** When it is full again, and whether anyone of it was beaten since it last was. */
  due: number; short?: boolean;
  /** Nobody found room there, so it is tried again only then. */
  again?: number;
  /** The first imps only: when others can come for whoever still needs them. */
  soon?: number;
  /** It is one of the homes near the start: only plain imps, more of them the more people play. */
  readonly start?: true;
  /** The area it is in, on land that has some. */
  readonly region?: Region;
  /** The homeland it is in (countries.ts), or one of the small groups anywhere else in the world. */
  readonly folk?: Pick<Country, 'crews'>;
  /** How many live together there, where that isn't up to their kind: how often one, two, three and so on. */
  readonly group?: readonly number[];
  /** The hunting ground it belongs to (hunts.ts), where homes fill up again sooner. */
  readonly hunt?: Hunt;
  /** It is a stronghold there, wherever it is dangerous enough (`strongholdAt` in hunts.ts). */
  readonly big?: Big;
  /** A stronghold only: the keys of everyone who helped with it since it was last full. */
  helped?: Set<string>;
  /** For how many people it was settled when it was last full, from 1 to 3 (kinds/for-few.ts). */
  people?: number;
  /** Those who live there as a camp, the leader first, or null for a pack of `kind` (camps.ts). */
  crew?: readonly ImpKind[] | null;
  /** Whether it was lived in before. The first time it is exactly at its spot. */
  used: boolean;
  /** One of the homes of a rare enemy (rares.ts), which is in only one of them at a time. */
  readonly rare?: RareKind;
  /** They guard a puzzle that teaches a weapon (map-guards.ts), always the same ones. */
  readonly post?: Post;
  /** In a village (villages.ts), where each group has its own place, and beside a guarded puzzle. */
  readonly stays?: true;
}

/** For kinds that live nowhere by themselves and only where a homeland puts them, such as the Snare imp. */
const PLACED: Habit = { share: 0, group: [1], nearest: 0 };

export class Dens {
  readonly all: Den[] = [];
  /** The first one that people come by, on land with a first trail. */
  private first: Den | null = null;
  private readonly trees = new Map<string, Spot[]>();

  /** Whether it is too close to those who guard a puzzle. */
  private byPost(at: Spot) { return this.posts.some(d => far(d, at) < POST.room); }
  /** Those of `all` who guard a puzzle. Tens of thousands of spots are compared with them. */
  private readonly posts: Den[] = [];

  /** What is left to plan. A world that starts does it over a hundred steps or so, because at once it would stand still for seconds online. */
  private planning: Generator<void> | null;
  get planned() { return this.planning === null; }
  private goOn(atOnce = false) { if (this.planning && (atOnce ? this.planning.next() : this.adventure.goOn(this.planning)).done) { this.planning = null; this.stillBeaten(); } }
  /** Where the first canoe goes on the river. */
  private readonly landing: Spot | undefined;
  /** For whoever needs all homes now. */
  finish(): this { while (this.planning) this.goOn(true); return this; }

  constructor(private readonly adventure: Adventure, private readonly imps: Imps) {
    const { land } = adventure;
    for (const s of land.map.scenery) if (s.kind === 'oak' || s.kind === 'hollowtree') {
      if (land.felled.has(s.id)) continue;
      const key = `${s.x >> 3},${s.z >> 3}`, list = this.trees.get(key);
      if (list) list.push(s); else this.trees.set(key, [s]);
    }
    this.landing = cavesOn(land.map).find(c => c.river)?.river;
    this.planning = this.plan();
  }

  /** How far this is from the start: from its middle, or from where people arrive if that is closer. */
  private fromStart(at: Spot) { const { map } = this.adventure.land; return Math.min(far(at, map.spawn), far(at, arrivalOn(map))); }

  /** Whether whoever lives there could notice somebody at a puzzle. Those who guard one have a distance of their own (POST). */
  private byPuzzle(at: Spot, gap: number, gardens: readonly GardenSpot[] = gardensOf(this.adventure)): boolean { return gardens.some(g => far(g, at) - g.reach < gap); }

  /** The same on the mountain, which has rules of its own for where there is ground. */
  private isGoodUp(at: Spot, guards = false): boolean {
    const { land } = this.adventure, climb = land.map.mountain === 'climb', peak = !climb && land.map.places ? peakAt(at) : null;
    const { u, v } = onMountain(at.x, at.z), { from, to, quiet, around, free } = MOUNTAIN;
    if (!land.isFree(at.x, at.z, 0.85) || inLamplight(land, at)) return false;
    if (climb ? !climbAt(land.map, at.x, at.z) || far(at, land.map.ram!) < CLIMB_RAM || CLIMB_SHRINES.some(s => far(s, at) < CLIMB_QUIET) : (!peak && (u < from.u || u > to.u || v < from.v || v > to.v)) || quiet.some(q => Math.hypot(u - q.u, v - q.v) < q.far)) return false;
    if (campAt(land.map, at.x, at.z, DENS.camps) || (climb && offWay(UP_MOUNTAIN, at) < DENS.story)) return false;
    if (!guards && this.byPuzzle(at, DENS.puzzle)) return false;
    const things = [...this.adventure.things.values()];
    if (gardenAt(gardensIn(things), at) !== null || things.some(t => (t.kind === 'cairns' && far(t, at) < MOUNTAIN.cairns) || (t.kind === 'waystone' && far(t, at) < DENS.waystone))) return false;
    const up = mountainOf(this.adventure.land.map);
    let open = 0;
    for (let i = 0; i < 12; i++) { const a = i / 6 * Math.PI; if (up.hasRoom(at.x + Math.sin(a) * around, at.z + Math.cos(a) * around, 0.5)) open++; }
    return open >= 12 * free;
  }
  /** Whether something could live here. */
  private isGood(at: Spot, inHollow: boolean): boolean {
    const { land } = this.adventure, { map } = land, { wild, keyChest } = map;
    if (!land.isFree(at.x, at.z, 0.6) || land.inMarket(at.x, at.z) || inLamplight(land, at) || this.fromStart(at) < DENS.start) return false;
    if (wild) {
      const share = wild.hollow?.(at.x, at.z) ?? 0;
      // As if the mist never parted, so that nothing lives by the bridge or on the mountain.
      if (mistAt({ size: map.size }, at.x, at.z) > DENS.mist || (inHollow ? share < 1 : share > 0)) return false;
    }
    if (wild?.coast?.beaches.some(b => far(at, b) < DENS.beach)) return false;
    if (this.landing && far(at, this.landing) < DENS.river) return false;
    if (map.boss && far(at, map.boss) < DENS.boss) return false;
    if (map.arena && far(at, map.arena) < map.arena.radius + DENS.arena) return false;
    if (map.mantis && far(at, map.mantis) < map.mantis.radius + DENS.arena) return false;
    if (map.camps && campAt(map, at.x, at.z, DENS.camps)) return false;
    if (keyChest && far(at, keyChest) < DENS.chest) return false;
    // In a clearing. The camera looks from the south, so trees there would hide the fight.
    const cx = at.x >> 3, cz = at.z >> 3;
    for (let b = cz - 1; b <= cz + 1; b++) for (let a = cx - 1; a <= cx + 1; a++) for (const t of this.trees.get(`${a},${b}`) ?? []) if (Math.hypot(t.x - at.x, t.z - at.z - 1.8) < DENS.trees) return false;
    return true;
  }
  /** Whether nothing made by people, and no puzzle or ruin, is too close. The first imps of the longer first trail don't mind a workbench or a wall, because the trail can't go on without them. */
  private isLonely(at: Spot, onTrail = false, { hedged, gardens, near } = this.made(), guards = false, mild = onTrail): boolean {
    if (!guards && this.byPuzzle(at, mild ? DENS.mildPuzzle : DENS.puzzle, gardens)) return false;
    if (!onTrail && hedged && toGrove(this.adventure.land.map, at) < DENS.grove) return false;
    // Who guards a puzzle stays there, also beside that way.
    if (!onTrail && !guards && (isOnHerWay(this.adventure.land.map, at) || this.toShrine(at) < DENS.shrine)) return false;
    return gardenAt(gardens, at) === null && !near.some(t => (t.kind === 'ruin' && far(t, at) < DENS.ruin) || (t.kind === 'leaf_patch' && far(t, at) < DENS.leaves) || (BUILT.includes(t.kind) && !(onTrail && (this.adventure.intro || WILD.includes(t.kind))) && far(t, at) < (t.kind === 'waystone' ? DENS.waystone : t.kind === 'mushroom_cook' || t.kind === 'mender' ? DENS.cook : DENS.built)));
  }
  /** What `isLonely` looks at. Collected once for all the darts, because a world has thousands of things. */
  private made() {
    const things = [...this.adventure.things.values()];
    return { hedged: things.some(t => t.kind === 'bramble'), gardens: gardensIn(things), near: things.filter(t => t.kind === 'ruin' || t.kind === 'leaf_patch' || BUILT.includes(t.kind)) };
  }

  /** How far the Hollow reaches from its middle, however large it is. */
  private reach(middle: Spot): number {
    const { size, wild } = this.adventure.land.map;
    let most = 0;
    for (let i = 0; i < 16; i++) for (let r = 0; r < size; r++) if ((wild?.hollow?.(middle.x + Math.sin(i / 8 * Math.PI) * r, middle.z + Math.cos(i / 8 * Math.PI) * r) ?? 0) > 0) most = Math.max(most, r + 1);
    return most;
  }
  /** Throws darts at the land, and keeps those that are far enough from all others. After enough of them no gap is left. It rests after every `AT_ONCE` darts. */
  private *plan(): Generator<void> {
    const { adventure } = this, { map } = adventure.land, random = () => adventure.random(), spots: (Spot & { inHollow: boolean })[] = [];
    yield* this.planPosts();
    const made = this.made();
    const { places } = map, apart = places ? WIDE.apart : DENS.apart, apartInHollow = places ? WIDE.inHollow : DENS.inHollow;
    if (places) { yield* this.planAreas(places.regions); yield* this.planCountries(); }
    const offAreas = (at: Spot) => !map.countries?.some(c => insideOf(c, at.x, at.z) > -COUNTRY.off) && !(map.countries && LOOSE.some(l => far(l, at) < COUNTRY.loose)) && !this.byPost(at) && !places?.regions.some(r => { const dx = r.x - at.x, dz = r.z - at.z, off = r.radius + WIDE.off; return dx * dx + dz * dz < off * off; }) && !(this.first && far(this.first, at) < WIDE.around) && !places?.startImps?.some(([x, z]) => far({ x, z }, at) < START.around);
    const middle = map.wild?.hollowAt, widest = Math.max(...IMP_KIND_IDS.map(kind => kindOf({ kind }).room ?? 0));
    // Most darts end here, tens of thousands of them, so this only looks at the homes around, and does without Math.hypot, which is slow.
    const wide = Math.max(apart, apartInHollow), row = Math.ceil(map.size / wide) + 4, homes = new Map<number, typeof spots>(), cell = (at: Spot) => (Math.floor(at.z / wide) + 2) * row + Math.floor(at.x / wide) + 2;
    const crowded = (at: Spot, inHollow: boolean) => {
      const middle = cell(at);
      for (let b = -row; b <= row; b += row) for (let a = -1; a <= 1; a++) for (const s of homes.get(middle + a + b) ?? []) { const dx = s.x - at.x, dz = s.z - at.z, gap = inHollow && s.inHollow ? apartInHollow : apart; if (dx * dx + dz * dz < gap * gap) return true; }
      return false;
    };
    const keep = (at: (typeof spots)[number]) => { spots.push(at); const key = cell(at), list = homes.get(key); if (list) list.push(at); else homes.set(key, [at]); };
    const fits = (at: Spot, inHollow: boolean) => !crowded(at, inHollow) && offAreas(at) && this.isGood(at, inHollow) && this.isLonely(at, false, made);
    if (middle) {
      const reach = this.reach(middle);
      yield;
      const dart = () => ({ x: middle.x + (random() * 2 - 1) * reach, z: middle.z + (random() * 2 - 1) * reach });
      // The first one there has room for the widest kind, and is near the rim, so that one that shuns others leaves them the rest.
      for (let i = 0; i < 2 * TRIES && !spots.length; i++) { const at = dart(); if (far(at, middle) > reach * DENS.rim && fits(at, true) && roomAt(adventure.land, at.x, at.z) >= widest) keep({ ...at, inHollow: true }); }
      for (let i = (reach * 2 / apartInHollow) ** 2 * THICK, n = 1; i > 0; i--, n++) { const at = dart(); if (fits(at, true)) keep({ ...at, inHollow: true }); if (n % AT_ONCE === 0) yield; }
    }
    for (let i = places ? WIDE.rest * Math.max(1, (map.size / 432) ** 2) : TRIES, n = 1; i > 0; i--, n++) { const at = { x: random() * map.size, z: random() * map.size }; if (fits(at, false)) keep({ ...at, inHollow: false }); if (n % AT_ONCE === 0) yield; }
    const settle = (at: Spot & { inHollow: boolean }, kind: ImpKind) => { this.all.push({ ...at, kind, left: 0, due: 0, used: false }); };
    const rest = new Set(spots.sort((a, b) => far(a, map.spawn) - far(b, map.spawn)));
    if (places) { (yield* this.planPlaces(spots)).forEach(at => rest.delete(at)); }
    // Each kind gets a home before the rest is up to chance, so that none is ever missing. The pickiest is last in the list.
    const wild = IMP_KIND_IDS.filter(kind => { const { forest, hollow, mountain } = kindOf({ kind }); return forest || hollow || mountain; });
    for (const inHollow of [true, false]) for (const kind of [...wild].reverse()) {
      const around = [...rest].filter(s => s.inHollow === inHollow), could = around.filter(at => rest.has(at) && this.suits(kind, at, inHollow));
      // One that shuns others lives where it leaves them the most room.
      const lost = (at: Spot) => (this.habit({ kind, inHollow }).shuns ? around.filter(s => far(s, at) < DENS.shuns).length : 0);
      const least = Math.min(...could.map(lost)), best = could.filter(at => lost(at) === least), at = best[Math.floor(random() * best.length)];
      if (at) { settle(at, kind); rest.delete(at); }
      yield;
    }
    let settled = 0;
    // Becca wants no more enemies in the Hollow than there were before the homelands, so what lives in those there is missing elsewhere in it.
    let left = map.countries ? DENS.hollowMost - this.all.filter(d => d.inHollow).length : Infinity;
    for (const at of rest) { if (at.inHollow && left-- <= 0) continue; const kind = this.pick(at, at.inHollow); if (kind) settle(at, kind); if (++settled % 5 === 0) yield; }
    if (map.mountain && adventure.gear) { yield; this.planUp(); yield; }
    // Whoever has just beaten the Seamantis is on level 1, so only packs of imps live around her glade.
    const glade = map.mantis, gentle = new Set(glade && adventure.gear ? this.all.filter(den => !den.region && !den.folk && !den.hunt && !den.big && !den.post && !den.inHollow && far(den, glade) < glade.radius + WIDE.around) : []);
    for (const den of gentle) Object.assign(den, { kind: 'imp' satisfies ImpKind });
    // The first imps that people meet are only imps.
    // Every second home of a hunting ground with crews is a pack, because camps only come back at night and nobody could hunt there otherwise.
    let nth = 0;
    if (adventure.gear) for (const den of this.all) if (den !== this.first && !den.start && !den.post && !gentle.has(den)) den.crew = den.folk ? (den.folk.crews ? den.folk.crews[Math.floor(random() * den.folk.crews.length)]! : null) : den.hunt?.crews ? !den.big && nth++ % 2 ? null : den.hunt.crews[Math.floor(random() * den.hunt.crews.length)]! : crewFor(den, this.fromStart(den), roomAt(adventure.land, den.x, den.z), random);
    if (places && adventure.gear) yield* this.planRares();
  }
  /** Those who guard the puzzles come first, and all other homes keep away from them. */
  private *planPosts(): Generator<void> {
    const { land } = this.adventure, made = this.made(), isUp = (at: Spot) => !!climbAt(land.map, at.x, at.z), hollowAt = (at: Spot) => (land.map.wild?.hollow?.(at.x, at.z) ?? 0) >= 1;
    const posts = yield* postsOf(this.adventure, at => (isUp(at) ? this.isGoodUp(at, true) : this.isGood(at, hollowAt(at)) && roomAt(land, at.x, at.z) >= 1.2) && this.isLonely(at, false, made, true));
    for (const post of posts) this.posts.push({ x: post.x, z: post.z, kind: post.guard.who[0]![0], inHollow: !isUp(post) && hollowAt(post), ...(isUp(post) && { onMountain: true as const }), post, stays: true, left: 0, due: 0, used: false });
    this.all.push(...this.posts);
  }
  /** One home for each rare enemy in each of its areas, between the others, and away from camps, bosses and whatever people come there for. */
  private *planRares(): Generator<void> {
    const { adventure } = this, { land } = adventure, { map } = land, made = this.made(), others = [...this.all];
    const quests = [...adventure.things.values()].filter(t => QUESTS.has(t.kind)), bosses = [map.boss, map.mantis, map.ram].filter(b => b !== undefined);
    // Asked for thousands of spots, and again for each kind.
    const gaps = new Map<Spot, number>(), gap = (at: Spot) => { let least = gaps.get(at); if (least === undefined) { let best = Infinity, next = at; for (const d of others) { const dx = d.x - at.x, dz = d.z - at.z, off = dx * dx + dz * dz; if (off < best) { best = off; next = d; } } gaps.set(at, least = best === Infinity ? best : far(next, at)); } return least; };
    const good = (at: Spot, up: boolean, inHollow: boolean) => gap(at) >= RARE.apart && (up ? this.isGoodUp(at) : this.isGood(at, inHollow)) && this.isLonely(at, false, made) && (up || roomAt(land, at.x, at.z) >= RARE.room)
      && !this.toMarket(at) && !quests.some(t => far(t, at) < RARE.quest) && !bosses.some(b => far(b, at) < RARE.boss) && !campAt(map, at.x, at.z, RARE.camp);
    const all = this.all;
    const settle = function* (kind: RareKind, spots: readonly Spot[], inHollow: boolean, up: boolean): Generator<void> {
      let tried = 0;
      for (const { at } of spots.map(at => ({ at, off: gap(at) })).sort((a, b) => b.off - a.off)) {
        if (++tried % 10 === 0) yield;
        if (all.some(d => d.rare === kind && far(d, at) < RARE.other) || !good(at, up, inHollow)) continue;
        all.push({ x: at.x, z: at.z, kind, rare: kind, inHollow, ...(up && { onMountain: true as const }), left: 0, due: 0, used: false });
        return;
      }
    };
    for (const kind of RARE_KINDS) {
      const lives = RARES[kind];
      if ('up' in lives) { if (map.mountain === 'climb') for (const area of lives.up) { yield* settle(kind, CLIMB_FREE.get(area) ?? [], false, true); yield; } continue; }
      for (const place of lives.in) {
        // Around the homes that are in this area already, because it can be anywhere on the land and of any shape.
        const homes = others.filter(d => !d.onMountain && placeOf(land, d) === place), inHollow = homes.some(d => d.inHollow);
        if (!homes.length) continue;
        const spots = Array.from({ length: RARE.tries }, () => { const by = homes[Math.floor(adventure.random() * homes.length)]!, way = adventure.random() * Math.PI * 2, r = RARE.apart * (1 + adventure.random()); return { x: by.x + Math.sin(way) * r, z: by.z + Math.cos(way) * r }; });
        yield* settle(kind, spots.filter(at => placeOf(land, at) === place), inHollow, false);
        yield;
      }
    }
  }
  /** The homes in each area, all of one kind and close together, and the first imps, close to where the first trail ends. */
  private *planAreas(regions: readonly Region[]): Generator<void> {
    const { adventure } = this, { land } = adventure, first = land.map.places?.firstImps, made = this.made(), rest = { left: 0, due: 0, used: false };
    if (first) this.all.push(this.first = { x: first[0], z: first[1], kind: 'imp', inHollow: false, group: WIDE.first, ...rest });
    for (const [x, z] of land.map.places?.startImps ?? []) this.all.push({ x, z, kind: 'imp', inHollow: false, start: true, ...rest });
    for (const region of regions) {
      const inHollow = (land.map.wild?.hollow?.(region.x, region.z) ?? 0) >= 1, room = kindOf(region).room ?? 0, here: Spot[] = [], hunt = adventure.gear ? HUNTS[region.id] : undefined;
      const village = villageOf(adventure, region.id);
      if (village) here.push(...village.homes.map(at => spotOf(region, at)).filter(at => land.isFree(at.x, at.z, 0.6) && !inLamplight(land, at) && this.isLonely(at, false, made)));
      if (region.homes) here.push(...region.homes.flatMap(([x, z]) => around(x, z, 5).find(at => this.isGood(at, inHollow) && this.isLonely(at, false, made)) ?? []));
      for (let i = 0; i < (village || region.homes ? 0 : WIDE.tries); i++) {
        // Even over the whole of it, and a little closer together toward its middle.
        const way = adventure.random() * Math.PI * 2, r = adventure.random() ** 0.6 * region.radius, at = { x: region.x + Math.sin(way) * r, z: region.z + Math.cos(way) * r };
        if (here.some(o => far(o, at) < region.apart) || this.byPost(at) || !this.isGood(at, inHollow) || !this.isLonely(at, false, made) || (room && roomAt(land, at.x, at.z) < room)) continue;
        here.push(at);
      }
      const big = bigOf(here.filter(at => this.toShrine(at) >= DENS.strongShrine), region, hunt?.big?.homes ?? 0);
      for (const at of here) if (big.has(at) || ![...big].some(o => far(o, at) < BIG_ROOM)) this.all.push({ ...at, kind: region.kind, inHollow, region, ...(village && { stays: true as const }), group: hunt?.group ?? region.group, ...(hunt && { hunt }), ...(big.has(at) && { big: hunt!.big! }), ...rest });
      yield;
    }
  }
  /** The homes of each people in its homeland, and the small groups in the rest of the world. Those on the mountain are in `homesUp`. */
  private *planCountries(): Generator<void> {
    const { adventure } = this, { land } = adventure, { countries } = land.map, rest = { left: 0, due: 0, used: false };
    if (!countries || !adventure.gear) return;
    const made = this.made(), hollowAt = (at: Spot) => (land.map.wild?.hollow?.(at.x, at.z) ?? 0) >= 1;
    const settle = (x: number, z: number, folk: Pick<Country, 'crews'>, kind: ImpKind, group?: readonly number[]) => { const at = around(x, z, 5).find(at => this.isGood(at, hollowAt(at)) && this.isLonely(at, false, made)); if (at) this.all.push({ ...at, kind, inHollow: hollowAt(at), folk, ...(group && { group }), ...rest }); };
    const way = (at: Spot) => Math.min(land.map.wild?.path(at.x, at.z) ?? 99, land.map.wild?.earthen?.(at.x, at.z) ?? 99), homes = countries.filter(c => !c.up).flatMap(country => livesIn(country).map(([x, z]) => ({ x, z, country })));
    let settled = 0;
    for (const home of homes) if (!homes.some((o, i) => o !== home && far(o, home) < COUNTRY.same && (way(o) - way(home) || homes.indexOf(home) - i) > 0)) { settle(home.x, home.z, home.country, home.country.kind); if (++settled % 5 === 0) yield; }
    for (const { x, z, who } of LOOSE) { settle(x, z, { crews: [who] }, who[0]!, who.map((_, i) => Number(i === who.length - 1))); if (++settled % 5 === 0) yield; }
    yield;
  }
  /** The large areas have a mix of their own (LIVES in area-mix.ts): each home goes to the kind that is furthest behind its share. Returns the homes that are settled, or that have no room for anyone who lives there. */
  private *planPlaces(spots: readonly (Spot & { inHollow: boolean })[]): Generator<void, Set<Spot & { inHollow: boolean }>> {
    const { land } = this.adventure, done = new Set<Spot & { inHollow: boolean }>(), many = new Map<string, number>();
    for (const at of spots) {
      const place = placeOf(land, at), mix = LIVES[place];
      if (!mix) continue;
      done.add(at);
      if (done.size % 10 === 0) yield;
      const room = roomAt(land, at.x, at.z);
      const has = (kind: string) => many.get(`${place} ${kind}`) ?? 0;
      const kinds = IMP_KIND_IDS.filter(kind => mix[kind] && room >= (kindOf({ kind }).room ?? 0)).sort((a, b) => (has(a) + 0.5) / mix[a]! - (has(b) + 0.5) / mix[b]!), kind = kinds[0];
      if (!kind) continue;
      many.set(`${place} ${kind}`, has(kind) + 1);
      this.all.push({ ...at, kind, left: 0, due: 0, used: false });
    }
    return done;
  }
  /** The mountain's own kinds take turns, so that there are as many of each. */
  private planUp() {
    if (this.adventure.land.map.mountain === 'climb') { for (const { at, kind, hunt, big } of homesUp(at => !this.byPost(at) && this.isGoodUp(at), this.adventure.land.map.countries)) this.all.push({ ...at, kind, inHollow: false, onMountain: true, left: 0, due: 0, used: false, ...(hunt && { hunt, group: hunt.group }), ...(big && { big }) }); return; }
    const { adventure } = this, { from, to, homes, apart } = MOUNTAIN, kinds = IMP_KIND_IDS.filter(kind => kindOf({ kind }).mountain), up: Spot[] = [], first = Math.floor(adventure.random() * kinds.length);
    for (let i = 0; i < TRIES && up.length < homes; i++) {
      const at = fromMountain(from.u + adventure.random() * (to.u - from.u), from.v + adventure.random() * (to.v - from.v));
      if (up.some(o => far(o, at) < apart) || !this.isGoodUp(at)) continue;
      this.all.push({ ...at, kind: this.kindUp(at, kinds, first + up.length), inHollow: false, onMountain: true, left: 0, due: 0, used: false });
      up.push(at);
    }
    if (adventure.land.map.places) for (const peak of PEAKS) for (const kind of peak.homes) for (let i = 0; i < TRIES / 10; i++) {
      const at = fromMountain(peak.u + (adventure.random() * 2 - 1) * PEAK.wide, peak.v + (adventure.random() * 2 - 1) * PEAK.deep);
      if (peakAt(at) !== peak || up.some(o => far(o, at) < apart) || !this.isGoodUp(at)) continue;
      this.all.push({ ...at, kind, inHollow: false, onMountain: true, left: 0, due: 0, used: false });
      up.push(at);
      break;
    }
  }
  /** On land with areas each part of the mountain belongs to one kind, from the bridge to the snow. */
  private kindUp(at: Spot, kinds: readonly ImpKind[], turn: number): ImpKind {
    if (!this.adventure.land.map.places) return kinds[turn % kinds.length]!;
    const { from, to } = MOUNTAIN, share = (to.v - onMountain(at.x, at.z).v) / (to.v - from.v);
    return kinds[Math.max(0, Math.min(kinds.length - 1, Math.floor(share * kinds.length)))]!;
  }
  private habit(den: Pick<Den, 'kind' | 'inHollow' | 'onMountain'>): Habit { const own = kindOf(den); return (den.onMountain ? own.mountain : den.inHollow ? own.hollow : own.forest) ?? own.forest ?? own.hollow ?? own.mountain ?? PLACED; }

  /** Whether a kind could have a home here, next to those that are there already. */
  private suits(kind: ImpKind, at: Spot, inHollow: boolean): boolean {
    const { land } = this.adventure, { map } = land, own = kindOf({ kind }), habit = inHollow ? own.hollow : own.forest;
    if (!habit || this.fromStart(at) < habit.nearest || (own.room && roomAt(land, at.x, at.z) < own.room)) return false;
    if (habit.glade && (map.wild?.woods(at.x, at.z) ?? 0) > MEADOW) return false;
    if (habit.shore && (map.wild?.shore(at.x, at.z) ?? Infinity) > DENS.shore) return false;
    return !this.all.some(d => (d.kind === kind && far(d, at) < (habit.alone ?? 0)) || (far(d, at) < DENS.shuns && (habit.shuns?.includes(d.kind) || this.habit(d).shuns?.includes(kind))));
  }
  /** Which kind lives here: by its share, and less often the more of its kind live around there. */
  private pick(at: Spot, inHollow: boolean): ImpKind | null {
    const { adventure } = this, choices = IMP_KIND_IDS.filter(kind => this.suits(kind, at, inHollow)).map(kind => ({ kind, share: this.habit({ kind, inHollow }).share / (1 + this.all.filter(d => d.kind === kind && far(d, at) < 30).length) }));
    let roll = adventure.random() * choices.reduce((sum, c) => sum + c.share, 0);
    return choices.find(c => (roll -= c.share) < 0)?.kind ?? choices.at(-1)?.kind ?? null;
  }

  /** Someone of this home comes, as strong as is right for how many people are in the world now. */
  private lives(den: Den, at: Spot, kind: ImpKind, rolled = 0): Imp | null {
    const imp = this.born(den, at, kind, rolled);
    if (imp && this.fits(den)) { const strong = this.strong(den), early = this.isEarly(den); fitTo(imp, early ? (strong ? 'strongHollow' : 'hollow') : strong ? 'strong' : 'home', peopleIn(this.adventure), true, early && strong ? HOLLOW_GROUP : undefined); }
    return imp;
  }
  /** Whether people come to it before the Wartlock, with their first weapons: the Mushroom Hollow on land where areas have levels. */
  private isEarly(den: Den): boolean { return den.inHollow && (levelThere(this.adventure.land, den.x, den.z) ?? Infinity) <= 3; }
  /** Whether it is easier for somebody alone. Not the first imps and those near the start, which are easy enough, and not the rare ones, which live alone. */
  private fits(den: Den): boolean { return this.adventure.gear && den !== this.first && !den.start && !den.rare && !isIntro(this.adventure); }
  /** Someone of this home comes, who lasts as long as they do there. The very first imps and those near the start never last longer, and the ones in the two homes near the start also don't have what harder.ts adds, so that thistle tufts are quick to get. */
  private born(den: Den, at: Spot, kind: ImpKind, rolled = 0): Imp | null {
    const rank = this.toMarket(den) ? Math.min(rolled, BESIDE_IT) : rolled;
    if (den.start) return this.imps.spawn(at.x, at.z, null, kind, rank, eased(rank));
    if (!LASTING.on || !this.adventure.gear || den === this.first || isIntro(this.adventure)) return this.imps.spawn(at.x, at.z, null, kind, rank);
    const strong = this.strong(den) !== null;
    return this.imps.spawn(at.x, at.z, null, kind, rank, lastsAt(kind, dangerOf(this.adventure, den, this.fromStart(den)), rank, strong, isMildAt(this.adventure.land.map, kind, rank, at)));
  }
  /** How far it is from the ways to the shrine beyond Thistle Down. */
  private toShrine(at: Spot): number { return this.adventure.land.map.countries ? Math.min(...TO_SHRINE.map(way => offWay(way, at))) : Infinity; }
  /** Whether it is beside the way to the moon door. */
  private toMarket(at: Spot): boolean {
    const { beachGate, moved } = this.adventure.land.map;
    return !!beachGate && !!moved && offWay(TO_MARKET, at) < DENS.market;
  }
  /** How many live together there this time. Near the start there are more for more people, and elsewhere fewer for somebody alone. The difficulty changes it too, and never for the first imps. */
  private size(den: Den): number { if (den.rare) return 1; if (den.start) return Math.min(START.most, START.many + Math.floor(this.adventure.players.size / START.each)); const strong = this.strong(den); if (strong) return strong.length; return den === this.first ? (isIntro(this.adventure) ? this.usual(den) : WIDE.later) : manyIn(this.adventure, this.fits(den) && den.people === 1 ? Math.min(MOST_FOR.home, this.usual(den)) : this.usual(den)); }
  private usual(den: Den): number {
    if (den.crew && !den.group) return campSize(dangerOf(this.adventure, den, this.fromStart(den)), () => this.adventure.random());
    const { few } = this.habit(den), group = den.group ?? this.habit(den).group, sum = group.reduce((a, b) => a + b, 0);
    let left = this.adventure.random() * sum;
    const i = group.findIndex(share => (left -= share) < 0), many = i < 0 ? group.length : i + 1;
    if (den.crew && !den.hunt) return Math.max(CAMPS.few, many);
    return !den.group && this.fromStart(den) < (few ?? 0) ? Math.min(2, many) : many;
  }

  /** The strongholds that are really some now: below the danger RAISES they are like any other home. */
  bigOnes(): Den[] { return this.all.filter(d => this.strong(d)); }
  /** Who lives there, if it is a stronghold now. */
  strong(den: Den) { const who = den.post ? den.post.guard.who : den.big ? strongholdAt(den.big, dangerOf(this.adventure, den, this.fromStart(den))) : null, most = MOST_FOR.strong[den.people ?? 0]; return who && most ? who.slice(0, most) : who; }
  /** Whether several kinds live there together, or it is a stronghold. Tobias wants all of those whole again each night, and not after some minutes as packs of one kind. */
  isCamp(den: Den): boolean { return den !== this.first && (!!den.crew || !!den.rare || this.strong(den) !== null); }
  /** How long after one of them was beaten it is full again. */
  backOf(den: Den): number { const { moment } = this.adventure; return this.isCamp(den) ? nextNight(moment) - moment : den.hunt ? HUNT_BACK : den.start ? START.back : den === this.first ? WIDE.soon : DENS.back; }
  /** One of its enemies was beaten. */
  beaten(den: Den, extra = false) { if (extra) { den.more = Math.max(0, (den.more ?? 0) - 1); return; } den.left = Math.max(0, den.left - 1); den.short = true; den.due = this.adventure.now + this.backOf(den); den.soon = this.adventure.now + DENS.soon; if (den.rare) this.adventure.remember(BEATEN_RARE + den.rare, this.adventure.moment + this.backOf(den)); if (!den.left && this.strong(den)) this.adventure.remember(BEATEN + this.nameOf(den), this.adventure.moment + this.backOf(den)); }
  /** Where a rare enemy is now, or would be if nobody had beaten it. */
  rareHome(kind: RareKind): Den | null { const homes = this.all.filter(d => d.rare === kind); return homes[turnOf(kind, this.adventure.moment, homes.length)] ?? null; }
  /** Where it is now, or null once somebody has beaten it, until the next night. */
  rareNow(kind: RareKind): Den | null { const home = this.rareHome(kind); return home && this.isIn(home as Den & { readonly rare: RareKind }) ? home : null; }
  /** Whether it is in this one of its homes, and nobody has beaten it since the last night. */
  private isIn(den: Den & { readonly rare: RareKind }): boolean { return this.rareHome(den.rare) === den && Number(this.adventure.recall(BEATEN_RARE + den.rare) ?? 0) <= this.adventure.moment; }
  /** Which stronghold it is: its area, and the how many-th there. Its spot is another one each time the world starts. */
  private nameOf(den: Den) { return den.post ? `guards:${den.post.id}` : `${den.region?.id ?? this.adventure.land.map.mountain}:${den.kind}:${this.all.filter(d => d.big === den.big).indexOf(den)}`; }
  /** A stronghold that was beaten stays so until the night, also when the world was asleep since then, or people would only have to come back for its prize. */
  private stillBeaten() { const { adventure } = this; for (const den of this.all) if (den.big || den.post) { const until = Number(adventure.recall(BEATEN + this.nameOf(den)) ?? 0) - adventure.moment; if (until > 0) Object.assign(den, { left: 0, due: adventure.now + until, short: true }); } }

  step() {
    if (this.adventure.land.map.empty) return;
    if (this.planning) { this.goOn(); return; }
    const { players, now } = this.adventure, people = [...players.values()], living = new Map<unknown, Imp[]>();
    for (const imp of this.imps.all.values()) if (imp.troupe.band && imp.state !== 'dead') { const list = living.get(imp.troupe.band); if (list) list.push(imp); else living.set(imp.troupe.band, [imp]); }
    // Whoever comes later begins as peacefully, wherever they are.
    const learners = people.filter(p => isOnOwn(this.adventure, p)), needy = learners.filter(p => needsImps(this.adventure, p));
    const calm = isIntro(this.adventure), waits = calm && !hasReached(this.adventure, 'imps'), glade = this.adventure.land.map.mantis;
    const night = nightNow(this.adventure), ending = isEnding(this.adventure), many = peopleIn(this.adventure);
    for (const den of this.all) {
      // Nearly every home is empty and far from everyone, and nothing below would happen there.
      if (!living.has(den) && !people.some(p => far(p, den) <= DENS.wakes)) continue;
      const quiet = den !== this.first && !den.start && (calm || learners.some(p => far(p, den) < DENS.wakes)) && (this.fromStart(den) < WIDE.calm || (glade && far(den, glade) < glade.radius + WIDE.around));
      if (den === this.first || den.start ? waits : calm && quiet) continue;
      const here = living.get(den) ?? [], near = Math.min(Infinity, ...people.map(p => Math.min(far(p, den), ...here.map(imp => far(p, imp)))));
      if (here.length && near > DENS.sleeps) { for (const imp of here) this.imps.all.delete(imp.id); continue; }
      // Never while somebody still has it beside them at the home it had before nightfall.
      if (den.rare && !here.length && (!this.isIn(den as Den & { readonly rare: RareKind }) || this.all.some(d => d.rare === den.rare && living.has(d)))) continue;
      if (den.crew || den.big || den.post) this.call(here);
      if (quiet && !here.length) continue;
      const extra = here.filter(imp => imp.night);
      // Each at a time of its own (goAway in imps.ts).
      if (ending) { for (const imp of extra) imp.leaves ??= now + this.adventure.random() * NIGHT.goes.over; }
      else if (night !== null && !den.rare && !extra.length && !(calm && (den === this.first || den.start))) this.fill(den, night, people);
      // Somebody came into the world or left it: as long as nobody could see it and nobody fights there, all of them make room for as many as are right now.
      const other = this.fits(den) && den.people !== undefined && den.people !== many && !den.short && near >= DENS.unseen && here.every(imp => imp.target === null);
      if (here.length > extra.length && !other) {
        // Those who were left of a camp make room for all of them, unless somebody could see it or is in a fight with them.
        if (!den.short || now < den.due || !this.isCamp(den) || near < DENS.unseen || here.some(imp => imp.target !== null)) continue;
        for (const imp of here) if (!imp.night) this.imps.all.delete(imp.id);
      } else if (other) for (const imp of here) if (!imp.night) this.imps.all.delete(imp.id);
      if (den === this.first && now >= (den.soon ?? 0) && needy.some(p => far(p, den) < DENS.wakes) && (den.used || near < DENS.people)) { if (!this.walkIn(den, people)) den.soon = now + DENS.again; continue; }
      if (near > DENS.wakes || near < DENS.people) continue;
      // Whoever is on the way to the first imps meets those first, where the trail goes on.
      if (den.start && needy.some(p => far(p, den) < DENS.wakes)) continue;
      if (now < (den.again ?? 0)) continue;
      const fresh = now >= den.due;
      if (fresh && den.short && near < DENS.unseen && this.isCamp(den)) continue;
      if (fresh) { den.people = many; den.left = this.size(den); } else if (!den.left) continue;
      // Never by `due`: those who are left of a camp would come back as the whole camp a moment later.
      if (!this.settle(den, fresh)) den.again = now + 10_000;
    }
  }

  /** Whoever in a camp goes for somebody brings the others along. */
  private call(here: readonly Imp[]) {
    for (const imp of here) {
      const at = imp.target === null || imp.returning ? undefined : this.adventure.players.get(imp.target);
      if (at) for (const o of here) if (o.target === null && !o.returning && far(o, imp) < CAMPS.calls) this.imps.rouse(o, at);
    }
  }

  /** Brings the extra ones of the night, once for each home, while someone is near. */
  private fill(den: Den, night: number, out: readonly Spot[]) {
    const near = Math.min(Infinity, ...out.map(p => far(p, den)));
    if (near > DENS.wakes || near < DENS.people) return;
    if (den.night !== night) { den.night = night; den.more = this.size(den) * (NIGHT.times - 1); }
    if (!den.more) return;
    const { adventure } = this, ranks = ranksFor(adventure, den, this.fromStart(den), den.more, true), made = this.made();
    let grown = 0;
    for (let i = 0; i < 8 * den.more && grown < den.more; i++) {
      const way = adventure.random() * Math.PI * 2, r = NIGHT.from + adventure.random() * (NIGHT.to - NIGHT.from), at = { x: den.x + Math.sin(way) * r, z: den.z + Math.cos(way) * r };
      if (!(den.onMountain ? this.isGoodUp(at, !!den.post) : this.isGood(at, den.inHollow)) || !this.isLonely(at, false, made, !!den.post, !!den.start) || out.some(p => far(p, at) < DENS.people)) continue;
      const imp = this.lives(den, at, den.crew?.[grown % den.crew.length] ?? den.kind, ranks[grown]);
      if (imp) { imp.troupe.band = den; imp.night = true; grown++; }
    }
    den.more = grown;
  }

  /** The ranks of so many who live there, the leader first. fresh: whether all of them come. */
  ranksOf(den: Den, many: number, fresh: boolean): number[] {
    const { adventure } = this, way = this.fromStart(den), strong = this.strong(den);
    if (den.rare) return [rankOf(tierAt(dangerOf(adventure, den, way)))];
    // Of those who were left the strongest are gone, or people would beat the leader again and again.
    if (strong) return (fresh ? strong : strong.slice(-many)).map(([, tier]) => rankOf(tier));
    const rolled = ranksFor(adventure, den, way, many);
    return den.crew && fresh && den.people !== 1 ? evenOut(den.crew[0]!, rolled, !!den.group) : rolled;
  }

  /** fresh: whether all of them come, and not only those who were left. */
  private settle(den: Den, fresh: boolean): boolean {
    const { adventure } = this, { random } = { random: () => adventure.random() };
    let at: Spot | null = den.used && !den.stays ? null : den;
    for (let i = 0; i < 12; i++) {
      if (at && (den.onMountain ? this.isGoodUp(at, !!den.post) : this.isGood(at, den.inHollow)) && this.isLonely(at, den === this.first, undefined, !!den.post, den === this.first || !!den.start)) break;
      const angle = random() * Math.PI * 2, r = random() * (den.start ? START.strays : DENS.strays);
      at = i < 11 ? { x: den.x + Math.sin(angle) * r, z: den.z + Math.cos(angle) * r } : null;
    }
    if (!at) return false;
    // The first imps that people ever meet are always plain ones, and so are those near the start.
    const turn = random() * Math.PI * 2, r = den.left > 1 ? den.crew || den.big || den.post ? CAMPS.beside : DENS.beside : 0, ranks = den === this.first || den.start ? [] : this.ranksOf(den, den.left, fresh), strong = this.strong(den), who = strong ? (fresh ? strong : strong.slice(-den.left)).map(([kind]) => kind) : den.crew;
    if (fresh) { den.helped?.clear(); den.short = false; }
    if (den.crew && fresh) den.left = ranks.length;
    let grown = 0;
    for (let i = 0; i < den.left; i++) {
      const angle = turn + (i / den.left) * Math.PI * 2, x = at.x + Math.sin(angle) * r, z = at.z + Math.cos(angle) * r;
      const kind = who?.[i % who.length] ?? den.kind, imp = this.lives(den, { x, z }, kind, ranks[i]) ?? this.lives(den, at, kind, ranks[i]);
      if (imp) { imp.troupe.band = den; grown++; }
    }
    den.used = true;
    if (grown) den.left = grown;
    return grown > 0;
  }

  /** The first imps again, for whoever still needs them and may be standing right where they live. They appear some way off, never beside anyone, and walk there. */
  private walkIn(den: Den, people: readonly Spot[]): boolean {
    const { adventure } = this, { land } = adventure, made = this.made(), many = this.size(den);
    for (let i = 0; i < 40; i++) {
      const way = adventure.random() * Math.PI * 2, r = DENS.from + adventure.random() * (DENS.to - DENS.from), at = { x: den.x + Math.sin(way) * r, z: den.z + Math.cos(way) * r };
      if (people.some(p => far(p, at) < DENS.people) || !this.isGood(at, false) || !this.isLonely(at, true, made) || !this.leads(at, den)) continue;
      let grown = 0;
      for (let n = 0; n < many; n++) {
        const turn = way + n * Math.PI, imp = this.lives(den, { x: at.x + Math.sin(turn) * DENS.beside, z: at.z + Math.cos(turn) * DENS.beside }, den.kind) ?? this.lives(den, at, den.kind);
        if (imp) { imp.troupe.band = den; imp.home = { x: den.x, z: den.z }; imp.returning = true; grown++; }
      }
      if (!grown || !land.isFree(den.x, den.z)) continue;
      den.left = grown; den.used = true;
      return true;
    }
    return false;
  }
  /** Whether an enemy can walk from one place to the other without a long way round. */
  private leads(from: Spot, to: Spot): boolean {
    let at = from;
    for (let i = 0; i < 8; i++) { const next = wayAround(this.adventure.land, at, to, DENS.to + 4); if (next === to) return true; if (far(next, at) < 0.01) return false; at = next; }
    return false;
  }

  /** Quiet places in the forest, far from every home, for those who harm nobody. */
  quiet(count: number, fromStart: number, apart: number, fromDens: number, fits: (at: Spot) => boolean = () => true): Spot[] {
    const { adventure } = this, { map } = adventure.land, found: Spot[] = [];
    for (let i = 0; i < TRIES && found.length < count; i++) {
      const at = { x: adventure.random() * map.size, z: adventure.random() * map.size };
      if (this.fromStart(at) < fromStart || !fits(at) || found.some(f => far(f, at) < apart) || this.all.some(d => far(d, at) < fromDens)) continue;
      if (this.isGood(at, false) && this.isLonely(at)) found.push(at);
    }
    return found;
  }
}
