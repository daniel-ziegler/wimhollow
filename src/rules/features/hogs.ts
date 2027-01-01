// Thistlehogs: small friendly animals that wander the forest. They harm nobody and nothing harms them.
// Whoever gives one a treat gets something that it digs up. They live only in memory, because they move all the time. After a restart there are new ones.
import type { Adventure } from '../adventure';
import { PLAYER_RADIUS, STEP_MS, USE_SLACK, WALK_SPEED } from '../config';
import { CROP_IDS, OLD_CROPS, cropInfo } from '../crops';
import { ROUND_MS } from '../daytime';
import type { ItemId } from '../items';
import { arrivalOn } from '../waterfall';
import type { Player } from '../world';
import { CLIMB_HOGS } from '../climb';
import { fromMountain } from '../mountain';
import { placeOf } from './area-mix';
import { areDensPlanned, densOf, isDown, isOnGround } from './combat';
import type { Feature } from './feature';
import { easeOut } from './kinds/roomy';
import { drop } from './storage';
import { gardenAt, gardensOf, wrap, type GardenSpot } from './imps';
import { far, round } from '../numbers';

/** Distances are in tiles, times in milliseconds, speeds in tiles per second. */
export const HOG = {
  radius: 0.32, speed: 0.95,
  /** One lives this far from where people start, so that newcomers meet it. */
  nearest: 4, first: 6,
  /** This many more live alone, spread over the rest of the forest: this far from the start, and as far from each other as the land allows, down to `between`. Where they live, no enemies do. */
  others: 3, fromStart: 35, widest: 110, between: 30, peace: 8,
  /** How far they wander from where they began. */
  roam: 5,
  /** Someone this close is greeted for `greet`, and again after `shy`. */
  notice: 1.9, greet: 3200, shy: 9000,
  /** Someone walks right into it: it curls up for `curl`, and moves away this fast. */
  bump: PLAYER_RADIUS + 0.26, curl: 2800, away: 1.7,
  /** It keeps this far from someone who lies on the ground, who is much longer than wide. */
  beside: 1.3,
  /** Someone this close can pet it, for `pet` each time. It comes this near to the hand, at this speed. */
  reach: 1.5, pet: 2400, hand: 0.96, comes: 2.2,
  /** Petting ends when they walk this far. */
  leaves: 0.9,
  /** Whoever pets it is trusted for this long: it doesn't curl up when they walk into it. */
  trust: 120_000,
  /** With a treat it munches for `munch`, digs for `dig`, and is full for a day of the game. What it found lies this far in front of it. */
  munch: 1500, dig: 2600, full: ROUND_MS, finds: 0.55,
} as const;
/** The browser gets the place in this list, so add new ones at the end. */
export const HOG_STATES = ['walk', 'sniff', 'greet', 'curl', 'pet', 'treat'] as const;
export type HogState = (typeof HOG_STATES)[number];
/** What it takes as a treat. */
export const TREATS = ['unicorn_carrot', 'hog_biscuits', 'shining_hog_biscuits'] as const satisfies readonly ItemId[];
export const isTreat = (item: unknown): item is (typeof TREATS)[number] => TREATS.includes(item as never);
/** For a biscuit it always digs up one of these, and two for a boosted one. */
const TREASURES = ['heartbeet', 'golden_acorn'] as const satisfies readonly ItemId[];
/** What it digs up for a carrot: how often each comes. The rest are seeds of any crop that grows in a plain planter. Every number is a first guess. */
const FINDS = { root: 0.15, gems: 0.2 } as const;
const SEEDS: readonly ItemId[] = CROP_IDS.filter(id => id !== 'gem' && !OLD_CROPS.includes(id) && !cropInfo(id).only).map(id => cropInfo(id).seed);
/** What the browser hears. `at` and `since` are times on the server's clock. `by`: who pets it. `full`: 1 while it wants no treat. */
export interface HogNews { at: number; hogs: [id: number, x: number, z: number, facing: number, state: number, since: number, by: number[], full: 0 | 1][] }

export interface Hog {
  readonly id: number; readonly home: { x: number; z: number };
  x: number; z: number; facing: number;
  state: HogState; since: number; until: number;
  /** Where it walks to. */
  to: { x: number; z: number };
  /** It greets nobody before this. */
  shyUntil: number;
  /** Who pets it, until when, and where they stood as they began. It goes to the first of them. */
  readonly pets: Map<number, { until: number; x: number; z: number }>;
  /** The last treat it took. */
  treat?: ItemId;
  /** It wants no treat before this. */
  fullUntil: number;
  /** Whom it trusts, until when. */
  readonly trusts: Map<number, number>;
}

const STEP = STEP_MS / 1000, STRIDE = WALK_SPEED * STEP, SEE = 30, SHARE_EVERY = 2;

/** On the wide land two rest at the hot springs, on the mountain's own tiles, and two live by the brook. */
const SPRINGS = [[71.8, 18.6], [59, 32.4]] as const;

class Hogs {
  readonly all: Hog[] = [];
  private steps = 0;
  private spread = false;
  private gardens: GardenSpot[] = [];
  /** Who was last told that no hog is near, so they aren't told again. */
  private readonly alone = new Set<number>();
  constructor(private readonly adventure: Adventure) {}

  joined(player: Player) { this.alone.delete(player.id); }

  step() {
    this.gardens = gardensOf(this.adventure);
    if (!this.all.length) this.settle(); else if (!this.spread && areDensPlanned(this.adventure)) this.spreadOut();
    for (const hog of this.all) this.live(hog);
    if (++this.steps % SHARE_EVERY === 0) this.share();
  }

  /** Whether one may live or walk here. The Mushroom Hollow has none. */
  private may(at: { x: number; z: number }) {
    const { land } = this.adventure;
    return land.isFree(at.x, at.z, HOG.radius) && !gardenAt(this.gardens, at) && !((land.map.wild?.hollow?.(at.x, at.z) ?? 0) > 0);
  }

  /** One more, at home in this spot. */
  begin(spot: { x: number; z: number }, facing: number) {
    const { now } = this.adventure;
    this.all.push({ id: this.all.length + 1, home: spot, ...spot, facing, state: 'sniff', since: now, until: now + 1000, to: spot, shyUntil: 0, fullUntil: 0, pets: new Map(), trusts: new Map() });
  }

  /** Someone reaches out to one. It always works, also on one that is curled up. */
  pet(player: Player, id: number) {
    const hog = this.all.find(h => h.id === id), { now } = this.adventure;
    if (!hog || hog.state === 'treat' || far(hog, player) > HOG.reach + USE_SLACK || !this.adventure.land.reaches(player, hog) || isDown(this.adventure, player)) return;
    hog.pets.set(player.id, { until: now + HOG.pet, x: player.x, z: player.z });
    hog.trusts.set(player.id, now + HOG.trust);
    if (hog.state !== 'pet') this.set(hog, 'pet', HOG.pet);
    hog.until = now + HOG.pet;
  }

  /** Someone holds out a treat. It takes one, unless it is full. */
  feed(player: Player, id: number, treat: ItemId) {
    const { adventure } = this, { now } = adventure, hog = this.all.find(h => h.id === id);
    if (!hog || hog.state === 'treat' || now < hog.fullUntil || far(hog, player) > HOG.reach + USE_SLACK || !adventure.land.reaches(player, hog) || isDown(adventure, player) || !adventure.take(player, { [treat]: 1 })) return;
    hog.pets.clear();
    hog.trusts.set(player.id, now + HOG.trust);
    hog.fullUntil = now + HOG.full; hog.treat = treat;
    this.set(hog, 'treat', HOG.munch + HOG.dig);
  }
  /** What it dug up lies in front of it, for whoever comes first. */
  private unearth(hog: Hog) {
    const { adventure } = this, roll = adventure.random(), ahead = { x: hog.x + Math.sin(hog.facing) * HOG.finds, z: hog.z + Math.cos(hog.facing) * HOG.finds }, { x, z } = adventure.land.isFree(ahead.x, ahead.z) ? ahead : hog;
    if (hog.treat && hog.treat !== 'unicorn_carrot') drop(adventure, x, z, TREASURES[Math.floor(roll * TREASURES.length)]!, hog.treat === 'hog_biscuits' ? 1 : 2);
    else if (roll < FINDS.root) drop(adventure, x, z, 'heartbeet', 1);
    else if (roll < FINDS.root + FINDS.gems) drop(adventure, x, z, 'gem_seed', 2);
    else drop(adventure, x, z, SEEDS[Math.floor(adventure.random() * SEEDS.length)]!, 1);
  }

  /** Tries one place for the one near the start. */
  private settle() {
    const { adventure } = this, start = arrivalOn(adventure.land.map);
    const a = adventure.random() * Math.PI * 2, r = HOG.nearest + adventure.random() * (HOG.first - HOG.nearest), spot = { x: start.x + Math.sin(a) * r, z: start.z + Math.cos(a) * r };
    if (this.may(spot)) this.begin(spot, a);
  }

  /** The others, all at once. It asks for less room between them until all have a place. */
  private spreadOut() {
    this.spread = true;
    const { adventure } = this, dens = densOf(adventure);
    let homes: { x: number; z: number }[] = [];
    for (let apart: number = HOG.widest; homes.length < HOG.others && apart >= HOG.between; apart -= 10) homes = dens.quiet(HOG.others, HOG.fromStart, apart, HOG.peace);
    if (adventure.land.map.places) homes = [
      ...homes.slice(0, 1), ...dens.quiet(2, HOG.fromStart, HOG.between, HOG.peace, at => placeOf(adventure.land, at) === 'brook'),
      ...(adventure.land.map.mountain === 'climb' ? CLIMB_HOGS : SPRINGS.map(([u, v]) => fromMountain(u, v))).filter(at => this.may(at)),
    ];
    for (const home of homes) this.begin(home, adventure.random() * Math.PI * 2);
  }

  private set(hog: Hog, state: HogState, lasts: number) { const { now } = this.adventure; hog.state = state; hog.since = now; hog.until = now + lasts; }

  private live(hog: Hog) {
    const { adventure } = this, { now } = adventure;
    let near: Player | null = null, gap = Infinity;
    for (const p of adventure.players.values()) { const g = far(p, hog); if (g < gap) { near = p; gap = g; } }
    const turn = (to: { x: number; z: number }, rate: number) => { hog.facing = wrap(hog.facing + wrap(Math.atan2(to.x - hog.x, to.z - hog.z) - hog.facing) * Math.min(1, STEP * rate)); };
    if (hog.state === 'pet') { this.petted(hog, turn); return; }
    // Nothing keeps it from its treat.
    if (hog.state === 'treat') { if (now >= hog.until) { this.set(hog, 'sniff', 1800); hog.shyUntil = now + HOG.shy; this.unearth(hog); } return; }
    const lies = near !== null && gap < HOG.beside && isOnGround(adventure, near);
    if (near && (lies || gap < HOG.bump)) {
      if (!lies && !((hog.trusts.get(near.id) ?? 0) > now)) {
        if (hog.state !== 'curl') this.set(hog, 'curl', HOG.curl);
        hog.until = Math.max(hog.until, now + HOG.curl / 2);
      }
      // It shuffles out from under them.
      const away = gap > 1e-6 ? Math.atan2(hog.x - near.x, hog.z - near.z) : hog.facing;
      this.go(hog, away, HOG.away);
      return;
    }
    if (near && gap < HOG.notice && now >= hog.shyUntil && (hog.state === 'walk' || hog.state === 'sniff')) { this.set(hog, 'greet', HOG.greet); hog.shyUntil = now + HOG.greet + HOG.shy; }
    switch (hog.state) {
      case 'greet': if (near) turn(near, 9); if (now >= hog.until || gap > HOG.notice * 1.6) this.set(hog, 'sniff', 900); break;
      case 'curl': if (now >= hog.until) this.set(hog, 'sniff', 1200); break;
      case 'sniff': {
        if (now < hog.until) break;
        const a = adventure.random() * Math.PI * 2, r = adventure.random() * HOG.roam, to = { x: hog.home.x + Math.sin(a) * r, z: hog.home.z + Math.cos(a) * r };
        if (this.may(to)) { hog.to = to; this.set(hog, 'walk', 9000); } else hog.until = now + 200;
        break;
      }
      case 'walk': {
        const { x, z } = hog;
        turn(hog.to, 5);
        this.go(hog, hog.facing, HOG.speed);
        // There, or something is in the way.
        if (far(hog, hog.to) < 0.25 || now >= hog.until || far(hog, { x, z }) < HOG.speed * STEP * 0.2) this.set(hog, 'sniff', 1500 + adventure.random() * 3500);
        break;
      }
    }
  }

  /** It comes to the hand, and stays for as long as someone pets it. */
  private petted(hog: Hog, turn: (to: { x: number; z: number }, rate: number) => void) {
    const { players, now } = this.adventure;
    for (const [id, pet] of hog.pets) {
      const player = players.get(id);
      if (!player || now >= pet.until || far(player, pet) > HOG.leaves || isDown(this.adventure, player)) hog.pets.delete(id);
    }
    const [first] = hog.pets.keys(), player = first === undefined ? undefined : players.get(first);
    if (!player) { this.set(hog, 'sniff', 1400); hog.shyUntil = now + HOG.shy; return; }
    turn(player, 9);
    const gap = far(hog, player), more = gap - HOG.hand;
    if (Math.abs(more) < 0.04) return;
    const to = gap > 1e-6 ? Math.atan2(player.x - hog.x, player.z - hog.z) : hog.facing + Math.PI;
    this.go(hog, more > 0 ? to : to + Math.PI, Math.min(HOG.comes, Math.abs(more) / STEP));
  }

  /** By the same rules as people, so trees, water and walls stop it. It also keeps out of the fence puzzles. */
  private go(hog: Hog, angle: number, speed: number) {
    const body = { x: hog.x, z: hog.z, facing: 0 }, k = (speed * STEP) / STRIDE;
    this.adventure.land.walk(body, { dx: Math.sin(angle) * k, dz: Math.cos(angle) * k });
    easeOut(this.adventure.land, body, HOG.radius, speed * STEP);
    // People may wade at the water's edge, but a hog stays dry.
    if (gardenAt(this.gardens, body) || !this.adventure.land.isFree(body.x, body.z)) return;
    hog.x = body.x; hog.z = body.z;
  }

  private share() {
    const { adventure } = this, { now } = adventure;
    for (const player of adventure.players.values()) {
      const near = this.all.filter(h => far(h, player) < SEE);
      if (!near.length && this.alone.has(player.id)) continue;
      if (near.length) this.alone.delete(player.id); else this.alone.add(player.id);
      adventure.news('hogs', { at: now, hogs: near.map(h => [h.id, round(h.x), round(h.z), round(h.facing), HOG_STATES.indexOf(h.state), h.since, [...h.pets.keys()], h.fullUntil > now ? 1 : 0]) }, player);
    }
  }
}

// One server can run several worlds, so each has hogs of its own.
const herds = new WeakMap<Adventure, Hogs>();
function hogsIn(adventure: Adventure): Hogs {
  let herd = herds.get(adventure);
  if (!herd) herds.set(adventure, herd = new Hogs(adventure));
  return herd;
}
/** The hogs of a world, for other features and tests. */
export const allHogs = (adventure: Adventure): readonly Hog[] => hogsIn(adventure).all;

/** Puts one more next to someone, with the plants there cleared away, for a page made to try them. */
export const bringHog = (adventure: Adventure, { x, z }: { x: number; z: number }) => {
  for (const s of [-1, 1]) adventure.clearGround(x + s, z - s);
  for (let i = 0; i < 16; i++) { const a = 2.3 + i * 0.39, spot = { x: x + Math.sin(a) * 1.4, z: z + Math.cos(a) * 1.4 }; if (adventure.land.isFree(spot.x, spot.z, HOG.radius)) { hogsIn(adventure).begin(spot, a + Math.PI); return; } }
};

export const hogs: Feature = {
  step(adventure) { if (!adventure.land.map.empty) hogsIn(adventure).step(); },
  joined(adventure, player) { hogsIn(adventure).joined(player); },
  /** { pet } strokes that hog. { feed, treat } gives it something from the bag. */
  ask(adventure, player, { pet, feed, treat }) {
    if (typeof pet === 'number') hogsIn(adventure).pet(player, pet);
    else if (typeof feed === 'number' && isTreat(treat)) hogsIn(adventure).feed(player, feed, treat);
  },
};
