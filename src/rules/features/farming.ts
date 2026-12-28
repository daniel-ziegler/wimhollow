// Planters, garden plots and the pail, in worlds with gear. What grows in them, and how water helps, is in rules/crops.ts.
// A garden plot is four planters with the same `bed`: one pour waters all of it, and one pick takes everything that is ready.
import { givesMore } from './fed';
import type { Adventure } from '../adventure';
import { USE_REACH, USE_SLACK } from '../config';
import { bedOf, bestSickle, CROPS, CUT_TO, cropFrom, type CropId, cropInfo, cropOf, fasterOf, grownAt, growsHere, grownIn, isCovered, isRipe, isWet, lovesShade, PAIL, pailOf, PAILS, PLANTER_SEEDS, RIPE, seedsIn, SICKLES, type SickleId, WATER, soilOf } from '../crops';
import { isItemId, listItems, type ItemId, type Items } from '../items';
import type { Land } from '../land';
import { spotFor, type Spot } from '../spots';
import { thingInfo, type Thing } from '../things';
import { arrivalOn } from '../waterfall';
import type { Player } from '../world';
import { hasPlaced, inHand } from './bag';
import { CAIRNS_REACH } from './cairns';
import { isDown } from './combat';
import { isIntro, isOnOwn } from './guide-steps';
import type { Feature } from './feature';
import { hidden, keepOut } from './gathering';
import { gainHarvestXp } from './levels';

/** To everyone, because they see it in someone's hand: how many waterings are in whose pail, and whether they fill it right now. */
/** lily: their pail is the Lily Pail. */
export interface FarmingNews { who: number; water: number; fills?: true; lily?: true }
/** To everyone: someone cut something with this sickle, at this spot. */
export interface ReapNews { reaps: SickleId; who: number; x: number; z: number }
export const isReap = (news: unknown): news is ReapNews => typeof (news as Partial<ReapNews>).reaps === 'string';
export const tellReap = (adventure: Adventure, player: Player, reaps: SickleId, { x, z }: Spot) => adventure.news('farming', { reaps, who: player.id, x, z } satisfies ReapNews);
/** To someone who has several kinds of seeds and wants to plant: they choose one for this empty planter, and send `{ plant, seed }`. */
export interface ChooseNews { choose: number }
export const isChoose = (news: unknown): news is ChooseNews => typeof (news as Partial<ChooseNews>).choose === 'number';

// ---- where they go ----
/** The four corners of a plot around its middle, and the quarter turn that puts the boards on the outside. */
const CORNERS = [[-0.5, -0.5], [-0.5, 0.5], [0.5, 0.5], [0.5, -0.5]] as const;
/** Room around a planter, beside another thing, a plant or something to pick up, and where people arrive. */
const ROOM = 0.42, THING_GAP = 1.1, LOW_GAP = 0.8, SPAWN_ROOM = 2;
type Room = (at: Spot) => boolean;
/** What there is to look at for one spot, worked out once. */
function roomOn(land: Land, people: readonly Spot[]): Room {
  const things = [...land.things.values()], closed = keepOut({ land }), start = arrivalOn(land.map), { boss, arena, mantis } = land.map;
  const near = (a: Spot, b: Spot, gap: number) => Math.hypot(a.x - b.x, a.z - b.z) < gap;
  return at => spotFor(land, people, 'planter', at.x, at.z) !== null && land.isFree(at.x, at.z, ROOM) && !near(at, start, SPAWN_ROOM)
    && ![boss, arena, mantis].some(open => open && near(open, at, open.radius + ROOM)) && !closed.some(c => near(c, at, c.radius + ROOM))
    && !things.some(t => t.kind === 'cairns' ? near(t, at, CAIRNS_REACH) : thingInfo(t.kind).grid === undefined && near(t, at, t.kind === 'planter' ? 0.9 : t.kind === 'pickup' || t.kind === 'gem_plant' || t.kind === 'loot' ? LOW_GAP : THING_GAP))
    // Under a treetop nobody would find it again.
    && !hidden(land, at.x, at.z);
}
/** The middle of the tile for a planter near this spot, or null. The browser asks too, to show where it would go. */
export function planterSpot(land: Land, people: Iterable<Spot>, x: number, z: number): Spot | null {
  const at = { x: Math.floor(x) + 0.5, z: Math.floor(z) + 0.5 };
  return roomOn(land, [...people])(at) ? at : null;
}
/** The middle of four tiles for a garden plot, or null. */
export function plotSpot(land: Land, people: Iterable<Spot>, x: number, z: number): Spot | null {
  const at = { x: Math.round(x), z: Math.round(z) }, room = roomOn(land, [...people]);
  return CORNERS.every(([dx, dz]) => room({ x: at.x + dx, z: at.z + dz })) ? at : null;
}
/** The planter at this spot, or the nearest one that fits. */
function planterAt(land: Land, x: number, z: number, fits: (planter: Thing) => boolean): Thing | null {
  for (let tz = -1; tz <= 1; tz++) for (let tx = -1; tx <= 1; tx++) for (const t of land.thingsOn(Math.floor(x) + tx, Math.floor(z) + tz))
    if (t.kind === 'planter' && fits(t) && Math.max(Math.abs(t.x - x), Math.abs(t.z - z)) <= 0.5) return t;
  return null;
}
/** Whether someone here can fill a pail. */
export const byWater = (land: Land, { x, z }: Spot) => !land.beyond(x, z) && (land.map.wild?.shore(x, z) ?? 99) < PAIL.reach;

/** The empty planter at this spot, for a seed. */
export const emptyPlanterAt = (land: Land, x: number, z: number, crop: CropId | null = null): Thing | null => planterAt(land, x, z, t => !cropOf(t) && (!crop || growsHere(t, crop)));
/** The planter at this spot that a shade cover fits on: one without a cover, where nothing grows that needs the sun. */
export const shadeSpot = (land: Land, x: number, z: number): Thing | null => planterAt(land, x, z, t => { const crop = cropOf(t); return !isCovered(t) && (!crop || lovesShade(crop)); });
/** Why something can't go on the planter here, in words, or null where there is no planter. */
export function whyNotHere(land: Land, x: number, z: number, item: ItemId): string | null {
  const here = planterAt(land, x, z, () => true), crop = here && cropOf(here);
  if (!here) return null;
  if (item === 'shade_cover') return isCovered(here) ? 'it has a cover already' : crop && !lovesShade(crop) ? 'what grows here needs the sun' : null;
  const from = cropFrom(item);
  return from && !crop && !growsHere(here, from) ? ONLY_FUNGI : null;
}
export const ONLY_FUNGI = 'only mushrooms and truffles grow under a cover';

// ---- planting and picking ----
const around = (adventure: Adventure, planter: Thing) => bedOf(adventure.things.values(), planter);
/** On the longer first trail gem plants grow this many times faster, and one pick is enough for the wand and the sword, so that nobody has to wait for them. */
const ON_TRAIL = { faster: 5, fruit: 6 } as const;
const isTrail = (adventure: Adventure, player: Player) => isIntro(adventure) || isOnOwn(adventure, player);
const paceOf = (adventure: Adventure, player: Player, crop: string) => (crop === 'gem' && isTrail(adventure, player) ? ON_TRAIL.faster : 1);
/** Puts a seed from someone's bag into an empty planter. */
export function sow(adventure: Adventure, player: Player, planter: Thing, seed: ItemId): boolean {
  const crop = cropFrom(seed), { now } = adventure;
  if (!crop || cropOf(planter) || !growsHere(planter, crop) || !adventure.take(player, { [seed]: 1 })) return false;
  const soil = { ...soilOf(planter, crop), days: isWet(planter, now) ? 1 : 0 };
  const faster = paceOf(adventure, player, crop);
  adventure.change(planter, { crop, stage: 0, days: soil.days, faster, until: grownAt(now, CROPS[crop].grows / RIPE / faster, soil) });
  hasPlaced(adventure, player, seed);
  return true;
}
/** What a ripe plant gives, and whether it stays, which `again` always does. One that stays keeps its own seed. */
function harvestOf(adventure: Adventure, player: Player, planter: Thing, sickle: SickleId | null): { got: Items; stays: boolean } {
  const { fruit, seed, gives: [few, many], back, again } = cropInfo(cropOf(planter)!);
  if (cropOf(planter) === 'gem' && isTrail(adventure, player)) return { got: { glow_gem: ON_TRAIL.fruit }, stays: true };
  const { stays: odds, seed: extra, more } = sickle ? SICKLES[sickle] : { stays: 0, seed: 0, more: 0 }, stays = !!again || adventure.random() < odds;
  const count = few + more + Math.floor(adventure.random() * (many - few + 1)), seeds = Number((again || !stays) && adventure.random() < back) + Number(adventure.random() < extra);
  return { got: { [fruit]: count, ...(seeds && { [seed]: seeds }) }, stays };
}
const EMPTY = { crop: '', stage: 0, until: 0, days: 0, faster: 1 } as const;
function pick(adventure: Adventure, player: Player, planter: Thing) {
  const got: Items = {}, { now } = adventure, sickle = bestSickle(adventure.bag(player));
  for (const one of around(adventure, planter)) {
    if (!isRipe(one)) continue;
    const { again, grows } = cropInfo(cropOf(one)!), faster = paceOf(adventure, player, cropOf(one)!), { got: from, stays } = harvestOf(adventure, player, one, sickle);
    for (const [item, count] of listItems(from)) got[item] = (got[item] ?? 0) + count;
    adventure.change(one, again ? { stage: RIPE - 1, faster, until: grownAt(now, again / faster, soilOf(one)) } : stays ? { stage: CUT_TO, faster, until: grownAt(now, grows / RIPE / faster, soilOf(one)) } : EMPTY);
    gainHarvestXp(adventure, player, one.id);
  }
  const [first] = listItems(got);
  if (first && givesMore(adventure, player)) got[first[0]] = first[1] + 1;
  adventure.give(player, got);
  if (sickle) tellReap(adventure, player, sickle, planter);
}

/** Puts a shade cover on a planter or takes it off. What grows there keeps how far it is, and goes on in the new light. */
function setCover(adventure: Adventure, planter: Thing, cover: 0 | 1) {
  const { now } = adventure, left = cropOf(planter) && !isRipe(planter) ? grownIn(now, Math.max(now, Number(planter.state.until)), soilOf(planter)) : null;
  adventure.change(planter, { cover });
  if (left !== null) adventure.change(planter, { until: grownAt(now, left, soilOf(planter)) });
}

/** The word for taking back a planter or what is in it. A cover comes off first. */
export const planterWord = (planter: Thing) => (isCovered(planter) ? 'Take off cover' : cropOf(planter) ? 'Dig up' : 'Pack up');
/** Digging up gives the seed back. Packing up takes the whole plot, with a seed and the cover of everything in it. Nothing that is ready is lost. */
export function takeBack(adventure: Adventure, player: Player, planter: Thing) {
  if (isCovered(planter)) { setCover(adventure, planter, 0); adventure.give(player, { shade_cover: 1 }); return; }
  const got: Items = {}, whole = cropOf(planter) === null, all = whole ? around(adventure, planter) : [planter];
  const add = (items: Items) => { for (const [item, count] of listItems(items)) got[item] = (got[item] ?? 0) + count; };
  for (const one of all) {
    const crop = cropOf(one);
    if (crop) { if (isRipe(one)) add({ [CROPS[crop].fruit]: CROPS[crop].gives[0] }); add({ [CROPS[crop].seed]: 1 }); }
    if (whole && isCovered(one)) add({ shade_cover: 1 });
    if (whole) adventure.remove(one); else adventure.change(one, EMPTY);
  }
  if (whole) add(planter.state.bed ? { garden_plot: 1 } : { planter: 1 });
  adventure.give(player, got);
}

/** A raider bit into a plant: it goes back one stage and grows on from there. Its seed is safe, so nobody has to plant it again. */
export function biteCrop(adventure: Adventure, planter: Thing) {
  const crop = cropOf(planter), stage = Number(planter.state.stage);
  if (crop && stage > 0) adventure.change(planter, { stage: stage - 1, until: grownAt(adventure.now, CROPS[crop].grows / RIPE, soilOf(planter)) });
}

// ---- water ----
const pailNote = (adventure: Adventure, player: Player) => `farming:water:${adventure.key(player)}`;
const waterOf = (adventure: Adventure, player: Player) => Number(adventure.recall(pailNote(adventure, player)) ?? 0);
const lily = (adventure: Adventure, who: Player) => pailOf(adventure.bag(who)) === 'pail_lily' && { lily: true as const };
const tellWater = (adventure: Adventure, who: Player, to?: Player) => adventure.news('farming', { who: who.id, water: waterOf(adventure, who), ...lily(adventure, who) } satisfies FarmingNews, to);
function setWater(adventure: Adventure, player: Player, water: number, fills = false) {
  adventure.remember(pailNote(adventure, player), water);
  if (fills) adventure.news('farming', { who: player.id, water, fills, ...lily(adventure, player) } satisfies FarmingNews); else tellWater(adventure, player);
}
/** Whether water would help here: something still grows and the soil is dry. */
export const isThirsty = (bed: readonly Thing[], now: number) => bed.some(p => cropOf(p) && !isRipe(p) && !isWet(p, now));
function pour(adventure: Adventure, player: Player, planter: Thing) {
  const bed = around(adventure, planter), water = waterOf(adventure, player), { now } = adventure;
  if (water <= 0 || !isThirsty(bed, now)) return;
  const wet = now + WATER.lasts;
  for (const one of bed) {
    if (!cropOf(one)) { adventure.change(one, { wet }); continue; }
    const damp = { wet, days: Math.min(WATER.most, Number(one.state.days) + 1) }, before = soilOf(one);
    adventure.change(one, isRipe(one) ? damp : { ...damp, until: grownAt(now, grownIn(now, Number(one.state.until), before), { ...before, ...damp }) });
  }
  setWater(adventure, player, water - 1);
}

export const farming: Feature = {
  gear: true,
  joined(adventure, player) {
    tellWater(adventure, player);
    for (const other of adventure.players.values()) if (other !== player) tellWater(adventure, other, player);
  },
  step(adventure) {
    const { now } = adventure;
    for (const planter of adventure.things.values()) {
      const crop = cropOf(planter);
      if (!crop || isRipe(planter) || now < Number(planter.state.until)) continue;
      let stage = Number(planter.state.stage), until = Number(planter.state.until);
      // More than one stage may have passed while nobody played.
      for (; stage < RIPE && now >= until; until = grownAt(until, CROPS[crop].grows / RIPE / fasterOf(planter), soilOf(planter))) stage++;
      adventure.change(planter, { stage, until });
    }
  },
  useItem: {
    ...Object.fromEntries(PLANTER_SEEDS.map(seed => [seed, (adventure: Adventure, player: Player, { x, z }: Spot) => {
      const planter = emptyPlanterAt(adventure.land, x, z, cropFrom(seed)), why = whyNotHere(adventure.land, x, z, seed);
      if (planter) sow(adventure, player, planter, seed); else adventure.say(player, why ? `You can’t plant this here: ${why}.` : 'It grows in a planter. You craft one at a workbench.');
    }])),
    planter(adventure, player, { x, z }) {
      const spot = planterSpot(adventure.land, adventure.players.values(), x, z);
      if (!spot) { adventure.say(player, 'There’s no room for a planter here.'); return; }
      if (!adventure.take(player, { planter: 1 })) return;
      adventure.clearGround(spot.x, spot.z);
      adventure.add('planter', spot.x, spot.z);
      hasPlaced(adventure, player, 'planter');
    },
    shade_cover(adventure, player, { x, z }) {
      const planter = shadeSpot(adventure.land, x, z), why = whyNotHere(adventure.land, x, z, 'shade_cover');
      if (!planter) { adventure.say(player, why ? `The cover can’t go here: ${why}.` : 'It goes on a planter or a square of a garden plot.'); return; }
      if (!adventure.take(player, { shade_cover: 1 })) return;
      setCover(adventure, planter, 1);
      hasPlaced(adventure, player, 'shade_cover');
    },
    garden_plot(adventure, player, { x, z }) {
      const spot = plotSpot(adventure.land, adventure.players.values(), x, z);
      if (!spot) { adventure.say(player, 'There’s no room for a garden plot here.'); return; }
      if (!adventure.take(player, { garden_plot: 1 })) return;
      let bed = 0;
      CORNERS.forEach(([dx, dz], turn) => {
        adventure.clearGround(spot.x + dx, spot.z + dz);
        const made = adventure.add('planter', spot.x + dx, spot.z + dz, { turn, bed });
        // The number of the first names the plot.
        if (!bed) { bed = made.id; adventure.change(made, { bed }); }
      });
      hasPlaced(adventure, player, 'garden_plot');
    },
  },
  use: {
    planter(adventure, player, planter) {
      if (isRipe(planter)) { pick(adventure, player, planter); return; }
      if (cropOf(planter)) return;
      const held = inHand(player), seeds = seedsIn(adventure.bag(player), planter), seed = held && seeds.includes(held) ? held : seeds[0];
      if (!seed) adventure.say(player, isCovered(planter) ? 'You have no spores. Only mushrooms and truffles grow under a cover.' : 'You have no seeds to plant.');
      else if (seed === held || seeds.length === 1) sow(adventure, player, planter, seed);
      else adventure.news('farming', { choose: planter.id } satisfies ChooseNews, player);
    },
  },
  /** { plant, seed } with the number of a planter, { fill } at the water, { pour } with the number of a planter, and { grow } from the test tools. */
  ask(adventure, player, { plant, seed, fill, pour: id, grow }) {
    if (grow === true && adventure.testing) for (const t of adventure.thingsOf('planter')) if (cropOf(t)) adventure.change(t, { stage: RIPE });
    if (isDown(adventure, player)) return;
    const near = (id: unknown) => { const t = typeof id === 'number' ? adventure.things.get(id) : undefined; return t?.kind === 'planter' && Math.hypot(t.x - player.x, t.z - player.z) <= USE_REACH + USE_SLACK ? t : null; };
    const empty = near(plant);
    if (empty && isItemId(seed)) sow(adventure, player, empty, seed);
    const pail = pailOf(adventure.bag(player));
    if (!pail) return;
    if (fill === true && byWater(adventure.land, player)) setWater(adventure, player, PAILS[pail], true);
    const planter = near(id);
    if (planter) pour(adventure, player, planter);
  },
};
