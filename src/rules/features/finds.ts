// Hiding places out in the wild, off the paths, in worlds with gear on land with areas: huge buds between the giant flowers, hollow logs in the woods and toppled caps in the Hollow.
// Whoever looks inside finds a crop of that place with a seed for the farm, and something else. They fill up again.
import type { Adventure } from '../adventure';
import { AREAS_WITH_BUDS, HIDEAWAY, type HideawayLook } from '../hideaways';
import { chance } from '../forest';
import { CROPS, type CropId } from '../crops';
import type { ItemId } from '../items';
import { far } from '../numbers';
import type { Player } from '../world';
import { placeOf, share, type Place } from './area-mix';
import { findPage } from './cooking';
import { luckyFind } from './drops';
import type { Feature } from './feature';
import { behindGrand, closedWithGear, hidden } from './gathering';
import { isOut } from './gathering-wide';
import { inHollow, open, type Spot } from './gathering-spots';
import { isIntro } from './guide-steps';
import { gainXp, XP } from './levels';

/** Raise it after a change to where they are: worlds that people play in then get them anew. Saved as a note. */
const ROUND = 1, NOTE = 'finds:round';
/** How many are in each place. Most are between the giant flowers, where people looked around and found little. */
const MANY: { readonly [P in Place]?: number } = { meadow: 16, flowers: 16, giants: 7, birches: 7, brook: 6, hollow: 8, caps: 7, glow: 6, shelves: 6, puffs: 7 };
/** What can be in one of each place: a crop that grows there, and one of the other things. */
const HOLDS: { readonly [P in Place]?: { readonly crops: readonly CropId[]; readonly things: readonly { readonly [I in ItemId]?: number }[] } } = {
  meadow: { crops: ['dewberry', 'starberry', 'bellsquash', 'acorn_squash'], things: [{ golden_acorn: 1 }, { branch: 4 }, { soft_fur: 1 }] },
  flowers: { crops: ['bellsquash', 'bell_oats', 'unicorn_carrot'], things: [{ beeswax: 2 }, { gem_seed: 2 }, { glow_gem: 3 }, { golden_acorn: 1 }] },
  giants: { crops: ['elderberry', 'acorn_squash'], things: [{ golden_acorn: 2 }, { soft_fur: 2 }] },
  birches: { crops: ['dewberry', 'crook_barley'], things: [{ whirl_feather: 1 }, { golden_acorn: 1 }] },
  brook: { crops: ['lantern_gourd'], things: [{ reed: 3 }, { wobble_stone: 1 }] },
  hollow: { crops: ['bilberry', 'buckwheat', 'heartbeet'], things: [{ glowcap: 3 }, { moon_moss: 1 }] },
  caps: { crops: ['bilberry', 'button_squash'], things: [{ wobble_stone: 1 }, { rose_truffle: 1 }] },
  glow: { crops: ['dusk_gourd', 'moonmorel'], things: [{ glowcap: 4 }, { bell_petal: 1 }] },
  shelves: { crops: ['braided_rye', 'heartbeet'], things: [{ moon_moss: 2 }, { thistle_tuft: 2 }] },
  puffs: { crops: ['moonmorel', 'buckwheat'], things: [{ whirl_feather: 1 }, { glowcap: 3 }] },
};
/** In tiles: how finely spots are tried, how far off the paths and from the start they are, and how near people share what one holds. */
const WHERE = { fine: 4, path: 3.2, start: 45, shares: 8 } as const;
/** How often there is a page of a recipe in one too, or a lucky find that this person doesn't have. */
const PAGE = 0.2, LUCKY = 0.1;
/** What each person finds on top in the first of each look. */
const FIRST: { readonly [I in ItemId]?: number } = { golden_acorn: 1 };

const lookFor = (adventure: Adventure, at: Spot): HideawayLook => (inHollow(adventure.land, at) > 0.5 ? 'cap' : AREAS_WITH_BUDS.some(p => p === placeOf(adventure.land, at)) ? 'bud' : 'log');

/** Goes over the whole land, so it rests after a few rows and after each place, or everyone would notice. All of them come at once at the end, so a world that closes in between has either the old ones or the new ones. */
function* lay(adventure: Adventure): Generator<void, void> {
  const { land } = adventure, { size, wild, spawn } = land.map, spots = new Map<Place, Spot[]>(), { fine } = WHERE;
  for (let z = 0; z < size; z += fine) {
    if (z % (fine * 6) === 0) yield;
    for (let x = 0; x < size; x += fine) {
      const spot = { x: Math.round((x + chance(x, z, 971) * fine) * 100) / 100, z: Math.round((z + chance(x, z, 972) * fine) * 100) / 100 };
      if (land.beyond(spot.x, spot.z) || wild!.path(spot.x, spot.z) < WHERE.path || wild!.shore(spot.x, spot.z) < 1.5 || far(spot, spawn) < WHERE.start || !isOut(land, spot)) continue;
      const place = placeOf(land, spot), there = spots.get(place);
      if (there) there.push(spot); else if (MANY[place]) spots.set(place, [spot]);
    }
  }
  const free = open(land, closedWithGear(adventure), () => false), behind = behindGrand(land), chosen: Spot[] = [];
  for (const [place, there] of spots) {
    yield;
    const others = [...adventure.things.values()], clear = (s: Spot) => land.isFree(s.x, s.z, 1) && !hidden(land, s.x, s.z) && free(s) && !behind(s) && others.every(t => Math.abs(t.x - s.x) > 2 || Math.abs(t.z - s.z) > 2);
    chosen.push(...share(land, there, { [place]: MANY[place]! }, 973, clear, 60));
  }
  for (const old of [...adventure.thingsOf('hideaway')]) adventure.remove(old);
  for (const { x, z } of chosen) { adventure.clearGround(x, z); adventure.add('hideaway', x, z, { look: lookFor(adventure, { x, z }) }); }
  adventure.remember(NOTE, ROUND);
}
/** Worlds where they are being laid right now. */
const laying = new WeakMap<Adventure, Generator<void, void>>();

/** One of these, by chance. */
const oneOf = <T>(adventure: Adventure, list: readonly T[]): T => list[Math.min(list.length - 1, Math.floor(adventure.random() * list.length))]!;
function find(adventure: Adventure, player: Player, look: string, gives: { readonly [I in ItemId]?: number }) {
  const note = `finds:first:${look}:${adventure.key(player)}`, first = !adventure.recall(note), lucky = adventure.random() < LUCKY ? luckyFind(adventure, player) : null, all: { [I in ItemId]?: number } = { ...gives };
  for (const [item, count] of Object.entries({ ...(first && FIRST), ...(lucky && { [lucky]: 1 }) })) all[item as ItemId] = (all[item as ItemId] ?? 0) + count!;
  if (first) adventure.remember(note, true);
  adventure.give(player, all);
  gainXp(adventure, player, XP.gather, 'gather');
  adventure.news('bag', { got: lucky ?? (Object.keys(gives)[0] as ItemId) }, player);
}

export const finds: Feature = {
  gear: true,
  step(adventure) {
    for (const thing of adventure.things.values()) if (thing.kind === 'hideaway' && thing.state.open && adventure.now >= Number(thing.state.until)) adventure.change(thing, { open: false, until: 0 });
    // Nothing for later lies around on the longer first trail.
    if (!adventure.land.map.places || !adventure.land.map.wild?.area || adventure.recall(NOTE) === ROUND || isIntro(adventure)) return;
    const work = laying.get(adventure) ?? lay(adventure);
    laying.set(adventure, work);
    if (work.next().done) laying.delete(adventure);
  },
  use: {
    hideaway(adventure, _player, thing) {
      if (thing.state.open) return;
      const holds = HOLDS[placeOf(adventure.land, thing)] ?? HOLDS[inHollow(adventure.land, thing) > 0.5 ? 'hollow' : 'meadow']!, { fruit, seed } = CROPS[oneOf(adventure, holds.crops)], gives = { [seed]: 1, [fruit]: 2, ...oneOf(adventure, holds.things) };
      adventure.change(thing, { open: true, until: adventure.now + HIDEAWAY.back });
      for (const one of adventure.players.values()) if (far(one, thing) < WHERE.shares) find(adventure, one, String(thing.state.look), gives);
      if (adventure.random() < PAGE) findPage(adventure, inHollow(adventure.land, thing) > 0.5 ? 'hollow' : 'forest');
    },
  },
};
