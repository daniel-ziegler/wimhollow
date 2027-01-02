// Planters, garden plots and the pail, in worlds with gear. What grows in them, and how water helps, is in rules/crops.ts.
// A garden plot is four planters with the same `bed`, and a row is three or six: one pour waters all of it, and one pick takes everything that is ready.
import { givesMore } from './fed';
import { begins, isAlike, moreWater, planterOf, reaps, shareOf, starsOf, wholeOf } from './garden';
import { KNACK } from '../professions';
import { hasKnack } from './skills';
import type { Adventure } from '../adventure';
import { USE_REACH, USE_SLACK } from '../config';
import { ROUND_MS } from '../daytime';
import { bedOf, bestSickle, CROPS, CUT_TO, type Crop, cropFrom, type CropId, cropInfo, cropOf, fasterOf, grownAt, growsHere, grownIn, isCovered, isRipe, isWet, lovesShade, PAIL, pailOf, PAILS, PLANTER_SEEDS, RIPE, seedsIn, SICKLES, type SickleId, starlitChance, WATER, whyNotGrows, soilOf } from '../crops';
import { isItemId, itemInfo, listItems, type ItemId, type Items } from '../items';
import type { Land } from '../land';
import { CLOVER, LUCKY } from '../mining';
import { canHang, DOWN_ROW, FITS, fittedOn, fitting, halfOf, hangsOn, HEIRLOOM, isSide, isTrinket, itemOf, type PlanterChange, ROW_IDS, ROWS, type RowId, type Side, TRINKETS } from '../planters';
import { HARVEST, hasPlenty } from '../plenty';
import { spotFor, type Spot } from '../spots';
import { thingInfo, type Thing } from '../things';
import { arrivalOn } from '../waterfall';
import type { Named, Player } from '../world';
import { hasPlaced, inHand } from './bag';
import { CAIRNS_REACH } from './cairns';
import { isDown } from './combat';
import { isIntro, isOnOwn } from './guide-steps';
import type { Feature } from './feature';
import { fedOf } from './fed';
import { wornBy } from './gear';
import { hidden, keepOut } from './gathering';
import { gainHarvestXp } from './levels';
import { chainOver, chainSpot, morningOf, stepChains } from './rain-chain';

/** What goes onto a planter that stands there, or beside a plant in it. */
export const goesOver = (item: ItemId) => item === 'shade_cover' || item === 'heirloom_seed' || item === 'starlit_fruit' || FITS.includes(item);
/** Gem seeds too, in worlds that have planters. */
export const needsPlanter = (item: ItemId, gear: boolean) => goesOver(item) || (PLANTER_SEEDS as readonly ItemId[]).includes(item) || (gear && item === 'gem_seed');

/** To everyone, because they see it in someone's hand: how many waterings are in whose pail, and whether they fill it right now. */
/** lily: their pail is the Lily Pail. */
export interface FarmingNews { who: number; water: number; fills?: true; lily?: true }
/** To everyone, before it is gone: someone cuts these plants with this sickle, at this spot. swung: with a swing of the weapon, which is through already. */
export interface ReapNews { reaps: SickleId; who: number; x: number; z: number; cut: number[]; swung?: true }
export const isReap = (news: unknown): news is ReapNews => typeof (news as Partial<ReapNews>).reaps === 'string';
export const tellReap = (adventure: Adventure, player: Player, reaps: SickleId, { x, z }: Spot, cut: readonly Thing[], swung: boolean) => adventure.news('farming', { reaps, who: player.id, x, z, cut: cut.map(t => t.id), ...(swung && { swung }) } satisfies ReapNews);
/** To everyone: which sickle someone has at its best, because a sharper one looks different. */
export interface SharpNews { who: number; sharp: SickleId | null }
export const isSharp = (news: unknown): news is SharpNews => (news as Partial<SharpNews>).sharp !== undefined;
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
  const things = [...land.things.values()].filter(t => !t.state.free), closed = keepOut({ land }), start = arrivalOn(land.map), { boss, arena, mantis } = land.map;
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
/** Which ways a row may go from the square where it begins, the better one first. Only people turn it: way, in eighths of a turn, says whether it lies along x or z. It goes away from whoever stands at its end, and otherwise always to the same side. */
export function rowWays(from: Spot, at: Spot, way: number): [x: number, z: number][] {
  const dx = at.x - from.x, dz = at.z - from.z, down = way % 4 >= 2, [on, off] = down ? [dz, dx] : [dx, dz], sign = Math.abs(on) > Math.abs(off) && on < 0 ? -1 : 1;
  return down ? [[0, sign], [0, -sign]] : [[sign, 0], [-sign, 0]];
}
/** How a row is turned that goes this way, in radians. */
export const rowAngle = ([x, z]: readonly [x: number, z: number]) => Math.atan2(-z, x);
/** Where a row goes that begins at this spot, or null. turned: how someone rotated it, in eighths of a turn. way: how it lies then, in radians. */
export function rowSpot(land: Land, people: Iterable<Spot>, from: Spot, x: number, z: number, item: RowId, turned: number): (Spot & { way: number; squares: Spot[] }) | null {
  const at = { x: Math.floor(x) + 0.5, z: Math.floor(z) + 0.5 }, room = roomOn(land, [...people]);
  if (!room(at)) return null;
  for (const [wx, wz] of rowWays(from, at, turned)) {
    const squares = Array.from({ length: ROWS[item] }, (_, i) => ({ x: at.x + wx * i, z: at.z + wz * i }));
    if (squares.slice(1).every(room)) return { ...at, way: rowAngle([wx, wz]), squares };
  }
  return null;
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
  if (FITS.includes(item)) { const fit = fitting(here, item); return fit && 'why' in fit ? fit.why : null; }
  if (item === 'heirloom_seed') return !crop ? 'plant something here first' : here.state.golden ? 'this plant is golden already' : null;
  if (item === 'starlit_fruit') return !crop ? 'plant something here first' : isRipe(here) ? 'this plant is ripe already' : null;
  if (item === 'shade_cover') return isCovered(here) ? 'it has a cover already' : crop && !lovesShade(crop) ? 'what grows here needs the sun' : null;
  const from = cropFrom(item);
  return from && !crop ? whyNotGrows(here, from) : null;
}
/** The planter at this spot that a frame, an arch or a trinket goes on. */
export const fitSpot = (land: Land, x: number, z: number, item: ItemId): Thing | null => planterAt(land, x, z, t => { const fit = fitting(t, item); return fit !== null && 'change' in fit; });
/** The planter at this spot with a plant that an heirloom seed can turn golden. */
export const goldenSpot = (land: Land, x: number, z: number): Thing | null => planterAt(land, x, z, t => cropOf(t) !== null && !t.state.golden);
/** The planter at this spot with a plant that a Starlit Fruit can make ripe. */
export const growingSpot = (land: Land, x: number, z: number): Thing | null => planterAt(land, x, z, t => cropOf(t) !== null && !isRipe(t));
/** To everyone: a Starlit Fruit has just made this plant ripe. */
export interface StarredNews { starred: number }

// ---- planting and picking ----
const around = (adventure: Adventure, planter: Thing) => bedOf(adventure.things.values(), planter);
/** On the longer first trail gem plants grow this many times faster, and one pick is enough for the wand and the sword, so that nobody has to wait for them. */
const ON_TRAIL = { faster: 5, fruit: 6 } as const;
const isTrail = (adventure: Adventure, player: Player) => isIntro(adventure) || isOnOwn(adventure, player);
/** Also for a friend who is past it, so that their pick doesn't slow down the plant of someone who isn't. */
const paceOf = (adventure: Adventure, player: Player, crop: string) => (crop === 'gem' && (isTrail(adventure, player) || [...adventure.players.values()].some(p => isOnOwn(adventure, p))) ? ON_TRAIL.faster : 1);
/** Puts a seed from someone's bag into an empty planter. */
export function sow(adventure: Adventure, player: Player, planter: Thing, seed: ItemId): boolean {
  const crop = cropFrom(seed), { now } = adventure;
  if (!crop || cropOf(planter) || !growsHere(planter, crop) || !adventure.take(player, { [seed]: 1 })) return false;
  const mine = begins(adventure, player), soil = { ...soilOf({ ...planter, state: { ...planter.state, ...mine } }, crop), days: isWet(planter, now) ? 1 : 0 };
  const faster = paceOf(adventure, player, crop);
  adventure.change(planter, { ...mine, crop, stage: 0, days: soil.days, faster, until: grownAt(now, CROPS[crop].grows / RIPE / faster, soil) });
  hasPlaced(adventure, player, seed);
  if (crop !== 'gem' && adventure.recall(grownNote(adventure, player)) !== true) adventure.remember(grownNote(adventure, player), planter.id);
  return true;
}
/** What they planted last, until they have harvested something they can cook, and then true. Gem fruit doesn't count, because everyone harvests it on the first trail. */
const grownNote = (adventure: Adventure, player: Player) => `farming:grown:${adventure.key(player)}`;
/** Whether they have ever harvested something they can cook. */
export const hasHarvested = (adventure: Adventure, player: Player): boolean => adventure.recall(grownNote(adventure, player)) === true;
/** Whether what they planted is ripe and would be their first harvest. */
export function waitsRipe(adventure: Adventure, player: Player): boolean {
  const note = adventure.recall(grownNote(adventure, player)), planter = typeof note === 'number' ? adventure.things.get(note) : undefined;
  return planter?.kind === 'planter' && isRipe(planter) && cropOf(planter) !== 'gem';
}
/** What a ripe plant gives, and whether it stays, which `again` always does. One that stays keeps its own seed. player: null for the ghost of someone who is away. share: how many times as much fruit whoever harvests gets, and keeps: it stays in any case. */
function harvestOf(adventure: Adventure, player: Player | null, who: Named, planter: Thing, sickle: SickleId | null, share: number, keeps = false): { got: Items; stays: boolean } {
  const { fruit, seed, gives: [few, many], back, again } = cropInfo(cropOf(planter)!);
  if (player && cropOf(planter) === 'gem' && isTrail(adventure, player)) return { got: { glow_gem: ON_TRAIL.fruit }, stays: true };
  const { stays: odds, seed: extra, more } = sickle ? SICKLES[sickle] : { stays: 0, seed: 0, more: 0 }, stays = keeps || !!again || !!planter.state.golden || adventure.random() < odds;
  const count = few + more + Math.floor(adventure.random() * (many - few + 1)), seeds = Number((again || !stays) && adventure.random() < back) + Number(adventure.random() < extra);
  // A huge plant doesn't also get the luck of the Giant Melon.
  const giant = planter.state.giant ? KNACK.farm.huge : hangsOn(planter, 'giant_melon') && adventure.random() < TRINKETS.giant_melon.chance ? TRINKETS.giant_melon.more : 1, twice = hangsOn(planter, 'tortoise') ? TRINKETS.tortoise.more : 1;
  const fewer = cropOf(planter) !== 'gem' && hasPlenty(adventure.land.map);
  const got: Items = { [fruit]: wholeOf(adventure, who, fruit, count * giant * twice * share * (fewer ? HARVEST.first : 1), fewer && player ? HARVEST.least : 1), ...(seeds && { [seed]: seeds }), ...(planter.state.lit && { starlit_fruit: 1 }) }, guest = hangsOn(planter, 'butterfly') ? besides(adventure, planter) : null;
  if (guest) got[guest.fruit] = guest.gives[0];
  if (adventure.random() < heirloomChance(adventure, player, planter, sickle)) got.heirloom_seed = 1;
  return { got, stays };
}
/** Another kind that grows right beside this one, at random, for the Butterfly. */
function besides(adventure: Adventure, planter: Thing): Crop | null {
  const own = cropOf(planter), kinds = [...new Set(adventure.thingsOf('planter').filter(t => Math.hypot(t.x - planter.x, t.z - planter.z) < TRINKETS.butterfly.reach).map(cropOf))].filter(crop => crop !== null && crop !== own) as CropId[];
  return kinds.length ? cropInfo(kinds[Math.floor(adventure.random() * kinds.length)]!) : null;
}
/** Gem plants are ready so soon that each has only a small part of the chance. */
function heirloomChance(adventure: Adventure, player: Player | null, planter: Thing, sickle: SickleId | null): number {
  const { grows, again = grows } = cropInfo(cropOf(planter)!);
  return HEIRLOOM[sickle ?? 'hand'] * starsOf(adventure, planter) * (player && wornBy(adventure, player).boots === LUCKY ? CLOVER : 1) * (1 + (player ? fedOf(player).luck ?? 0 : 0)) * Math.min(1, again / ROUND_MS);
}
const EMPTY = { crop: '', stage: 0, until: 0, days: 0, faster: 1, lit: 0, golden: 0, by: '', quick: 0, giant: 0 } as const;
/** Whether a plant that gets ripe now has a Starlit Fruit. */
const isLit = (adventure: Adventure, planter: Thing) => adventure.random() < starlitChance(planter) * starsOf(adventure, planter);
/** It is back at this stage and grows on, as good as whoever planted it is by now. much: until the next stage. */
function growsOn(adventure: Adventure, planter: Thing, stage: number, much: number, faster: number, more: Thing['state'] = {}) {
  adventure.change(planter, { ...begins(adventure, planterOf(planter)), ...more, stage, lit: 0, faster });
  adventure.change(planter, { until: grownAt(adventure.now, much, soilOf(planter)) });
}
/** A ghost harvests this for whoever planted it, who may be away, and plants the same again. Its seed is the one that comes out of the plant. It teaches nothing, or people would reach the last level asleep. */
export function ghostPicks(adventure: Adventure, who: Named, planter: Thing): Items {
  const crop = cropOf(planter)!, { again, grows, seed } = cropInfo(crop), player = [...adventure.players.values()].find(p => adventure.key(p) === adventure.key(who as Player)) ?? null;
  const { got, stays } = harvestOf(adventure, player, who, planter, player && bestSickle(adventure.bag(player)), shareOf(adventure, who, isAlike(adventure, planter)) * KNACK.farm.ghost);
  if (!stays) { got[seed] = (got[seed] ?? 0) - 1; if (got[seed]! <= 0) delete got[seed]; }
  growsOn(adventure, planter, again ? RIPE - 1 : stays ? CUT_TO : 0, again ?? grows / RIPE, 1, stays ? {} : { days: isWet(planter, adventure.now) ? 1 : 0 });
  return got;
}
/** How far a sickle cuts from whoever holds it, in tiles, how far to each side of where they look, in radians, and how near a plant is cut wherever they look. */
const SWATH = { reach: 1.9, side: 1.75, near: 0.7 } as const;
/** Whether one swing that way goes through what grows at this spot. */
export function inSwath({ x, z }: Spot, dir: number, at: Spot): boolean {
  const dx = at.x - x, dz = at.z - z, far = Math.hypot(dx, dz), way = Math.atan2(dx, dz) - dir;
  return far <= SWATH.near || (far <= SWATH.reach && Math.abs(Math.atan2(Math.sin(way), Math.cos(way))) <= SWATH.side);
}
/** By hand one pick takes what is ready in one planter or plot. A sickle goes on through every planter it reaches, however many squares each has. */
export function pick(adventure: Adventure, player: Player, planter: Thing, dir = Math.atan2(planter.x - player.x, planter.z - player.z), swung = false) {
  const got: Items = {}, sickle = bestSickle(adventure.bag(player)), all = new Set(around(adventure, planter));
  if (sickle) for (const other of adventure.thingsOf('planter')) if (!all.has(other) && isRipe(other) && inSwath(player, dir, other)) for (const one of around(adventure, other)) all.add(one);
  const ripe = [...all].filter(isRipe);
  if (ripe.some(one => cropOf(one) !== 'gem') && adventure.recall(grownNote(adventure, player)) !== true) adventure.remember(grownNote(adventure, player), true);
  if (sickle) tellReap(adventure, player, sickle, planter, ripe, swung);
  const same = new Map(ripe.map(one => [one, isAlike(adventure, one)]));
  const before = ripe.map(one => ({ ...one, state: { ...one.state } }));
  for (const one of ripe) {
    const back = hasKnack(adventure, player, 'right_back') && adventure.random() < KNACK.farm.again;
    const { again, grows } = cropInfo(cropOf(one)!), faster = paceOf(adventure, player, cropOf(one)!), { got: from, stays } = harvestOf(adventure, player, player, one, sickle, shareOf(adventure, player, same.get(one)!), back);
    for (const [item, count] of listItems(from)) got[item] = (got[item] ?? 0) + count;
    const [first] = listItems(from);
    if (first && givesMore(adventure, player)) got[first[0]]!++;
    if (back) adventure.change(one, { stage: RIPE, giant: 0, lit: isLit(adventure, one) ? 1 : 0 }); else if (again || stays) growsOn(adventure, one, again ? RIPE - 1 : CUT_TO, (again ?? grows / RIPE) / faster, faster); else adventure.change(one, EMPTY);
    gainHarvestXp(adventure, player, one.id);
  }
  reaps(adventure, player, before, got);
  adventure.give(player, got);
  for (const item of ['heirloom_seed', 'starlit_fruit'] as const) if (got[item]) { adventure.news('bag', { got: item }, player); break; }
}
/** What everyone was last told about someone's sickle. */
const sharps = new WeakMap<Player, SickleId | null>();

/** Changes something about a planter that decides how fast things grow there, such as its cover. What grows there keeps how far it is, and goes on at the new pace. */
function alter(adventure: Adventure, planter: Thing, change: PlanterChange & { cover?: 0 | 1 }) {
  const { now } = adventure, left = cropOf(planter) && !isRipe(planter) ? grownIn(now, Math.max(now, Number(planter.state.until)), soilOf(planter)) : null;
  adventure.change(planter, { ...change });
  if (left !== null) adventure.change(planter, { until: grownAt(now, left, soilOf(planter)) });
}

/** What grows here is this part of its whole time further. */
export function hurry(adventure: Adventure, planter: Thing, part: number, note: Thing['state'] = {}) {
  const crop = cropOf(planter), { now } = adventure;
  if (!crop || isRipe(planter)) return;
  const soil = soilOf(planter), left = grownIn(now, Math.max(now, Number(planter.state.until)), soil) - CROPS[crop].grows * part / fasterOf(planter);
  // More than was left of this stage counts for the next one, which step begins at `until`.
  adventure.change(planter, { ...note, until: left > 0 ? grownAt(now, left, soil) : now + left });
}

/** The word for taking back a planter or what is in it. A cover comes off first. */
export const planterWord = (planter: Thing) => (isCovered(planter) ? 'Take off cover' : cropOf(planter) ? 'Dig up' : 'Pack up');
/** Digging up gives the seed back. Packing up takes the whole plot, with a seed and the cover of everything in it, its frame and its trinkets. Nothing that is ready is lost. */
export function takeBack(adventure: Adventure, player: Player, planter: Thing) {
  if (isCovered(planter)) { alter(adventure, planter, { cover: 0 }); adventure.give(player, { shade_cover: 1 }); return; }
  const got: Items = {}, whole = cropOf(planter) === null, all = whole ? around(adventure, planter) : [planter];
  const add = (items: Items) => { for (const [item, count] of listItems(items)) got[item] = (got[item] ?? 0) + count; };
  for (const one of all) {
    const crop = cropOf(one);
    if (crop) { if (isRipe(one)) add({ [CROPS[crop].fruit]: CROPS[crop].gives[0], ...(one.state.lit && { starlit_fruit: 1 }) }); add({ [CROPS[crop].seed]: 1, ...(one.state.golden && { heirloom_seed: 1 }) }); }
    if (whole && isCovered(one)) add({ shade_cover: 1 });
    if (whole) adventure.remove(one); else adventure.change(one, EMPTY);
  }
  if (whole) add(fittedOn(planter));
  const chain = whole ? chainOver(adventure.things.values(), planter) : null;
  if (chain) { adventure.remove(chain); add({ rain_chain: 1 }); }
  if (whole) add({ [itemOf(planter)]: 1 });
  adventure.give(player, got);
}

/** A raider bit into a plant: it goes back one stage and grows on from there. Its seed is safe, so nobody has to plant it again. */
export function biteCrop(adventure: Adventure, planter: Thing) {
  const crop = cropOf(planter), stage = Number(planter.state.stage);
  if (crop && stage > 0) adventure.change(planter, { stage: stage - 1, lit: 0, until: grownAt(adventure.now, CROPS[crop].grows / RIPE, soilOf(planter)) });
}

/** Hangs this trinket from their bag at one corner, or nothing. What hung there goes into the bag. */
function hang(adventure: Adventure, player: Player, planter: Thing, side: Side, to: ItemId | null) {
  const was = planter.state[side], other = planter.state[side === 'left' ? 'right' : 'left'];
  if (!canHang(planter, side) || was === to || (to ? !isTrinket(to) || other === to || !adventure.take(player, { [to]: 1 }) : !was)) return;
  for (const one of around(adventure, planter)) alter(adventure, one, { [side]: to ?? '' });
  if (isTrinket(was)) adventure.give(player, { [was]: 1 });
  if (to) hasPlaced(adventure, player, to);
}

// ---- water ----
const pailNote = (adventure: Adventure, player: Player) => `farming:water:${adventure.key(player)}`;
const wateredNote = (adventure: Adventure, player: Player) => `farming:watered:${adventure.key(player)}`;
/** Whether they have ever watered a plant. */
export const hasWatered = (adventure: Adventure, player: Player) => adventure.recall(wateredNote(adventure, player)) === true;
const waterOf = (adventure: Adventure, player: Player) => Number(adventure.recall(pailNote(adventure, player)) ?? 0);
const lily = (adventure: Adventure, who: Player) => pailOf(adventure.bag(who)) === 'pail_lily' && { lily: true as const };
const tellWater = (adventure: Adventure, who: Player, to?: Player) => adventure.news('farming', { who: who.id, water: waterOf(adventure, who), ...lily(adventure, who) } satisfies FarmingNews, to);
function setWater(adventure: Adventure, player: Player, water: number, fills = false) {
  adventure.remember(pailNote(adventure, player), water);
  if (fills) adventure.news('farming', { who: player.id, water, fills, ...lily(adventure, player) } satisfies FarmingNews); else tellWater(adventure, player);
}
/** Whether water would help here: something still grows and the soil is dry. */
export const isThirsty = (bed: readonly Thing[], now: number) => bed.some(p => cropOf(p) && !isRipe(p) && !isWet(p, now));
/** One planter gets water, also at a moment that has passed while nobody played. */
export function soak(adventure: Adventure, planter: Thing, now = adventure.now) {
  const wet = now + WATER.lasts;
  if (!cropOf(planter)) { adventure.change(planter, { wet }); return; }
  growTo(adventure, planter, now);
  const damp = { wet, days: Math.min(WATER.most, Number(planter.state.days) + 1) }, before = soilOf(planter);
  adventure.change(planter, isRipe(planter) ? damp : { ...damp, until: grownAt(now, grownIn(now, Number(planter.state.until), before), { ...before, ...damp }) });
}
/** Brings what grows in a planter up to a moment. */
export function growTo(adventure: Adventure, planter: Thing, now: number) {
  const crop = cropOf(planter);
  if (!crop || isRipe(planter) || now < Number(planter.state.until)) return;
  let stage = Number(planter.state.stage), until = Number(planter.state.until);
  // More than one stage may have passed while nobody played.
  for (; stage < RIPE && now >= until; until = grownAt(until, CROPS[crop].grows / RIPE / fasterOf(planter), soilOf(planter))) stage++;
  adventure.change(planter, { stage, until, ...(stage >= RIPE && isLit(adventure, planter) && { lit: 1 }) });
}
function pour(adventure: Adventure, player: Player, planter: Thing) {
  const bed = around(adventure, planter), water = waterOf(adventure, player), { now } = adventure;
  if (water <= 0 || !isThirsty(bed, now)) return;
  // One pour of theirs may reach every dry planter around them.
  const all = new Set(bed);
  if (hasKnack(adventure, player, 'cloud_pail')) for (const one of adventure.thingsOf('planter')) if (Math.hypot(one.x - player.x, one.z - player.z) <= KNACK.farm.pours && isThirsty([one], now)) all.add(one);
  for (const one of all) soak(adventure, one);
  setWater(adventure, player, water - 1);
  if (!hasWatered(adventure, player)) adventure.remember(wateredNote(adventure, player), true);
}

export const farming: Feature = {
  gear: true,
  /** Growing times got shorter since some of these were planted: none waits longer for its next stage than one planted now. */
  open(adventure) {
    const { now } = adventure;
    for (const planter of adventure.thingsOf('planter')) {
      const crop = cropOf(planter);
      if (!crop || isRipe(planter)) continue;
      const { grows, again } = cropInfo(crop), latest = grownAt(now, (again && Number(planter.state.stage) === RIPE - 1 ? again : grows / RIPE) / fasterOf(planter), soilOf(planter));
      if (Number(planter.state.until) > latest) adventure.change(planter, { until: latest });
    }
  },
  joined(adventure, player) {
    tellWater(adventure, player);
    for (const other of adventure.players.values()) if (other !== player) { tellWater(adventure, other, player); if (sharps.get(other)) adventure.news('farming', { who: other.id, sharp: sharps.get(other)! } satisfies SharpNews, player); }
  },
  step(adventure) {
    for (const player of adventure.players.values()) {
      const sharp = bestSickle(adventure.bag(player));
      if (sharp === (sharps.get(player) ?? null)) continue;
      sharps.set(player, sharp);
      adventure.news('farming', { who: player.id, sharp } satisfies SharpNews);
    }
    // Whoever comes with a full pail while the rain has watered everything has nothing left to pour on, and their goal would wait for a dry day.
    for (const player of adventure.players.values()) if (waterOf(adventure, player) > 0 && !hasWatered(adventure, player)) {
      const growing = [...adventure.thingsOf('planter')].filter(p => cropOf(p) && !isRipe(p));
      if (growing.length && !isThirsty(growing, adventure.now)) adventure.remember(wateredNote(adventure, player), true);
    }
    // First the rain chains, because their water may have come while something still grew.
    stepChains(adventure);
    const { now } = adventure;
    for (const planter of adventure.things.values()) growTo(adventure, planter, now);
  },
  useItem: {
    ...Object.fromEntries(ROW_IDS.map(item => [item, (adventure: Adventure, player: Player, { x, z }: Spot, way = 0) => {
      const spot = rowSpot(adventure.land, adventure.players.values(), player, x, z, item, way);
      if (!spot) { adventure.say(player, `There’s no room for a ${itemInfo(item).name.toLowerCase()} here.`); return; }
      if (!adventure.take(player, { [item]: 1 })) return;
      const squares = spot.squares.toSorted((a, b) => a.x - b.x || a.z - b.z), long = squares.length, turn = squares[0]!.x === squares[1]!.x ? DOWN_ROW : 0;
      let bed = 0;
      squares.forEach((at, nth) => {
        adventure.clearGround(at.x, at.z);
        const made = adventure.add('planter', at.x, at.z, { turn, bed, long, nth });
        if (!bed) { bed = made.id; adventure.change(made, { bed }); }
      });
      hasPlaced(adventure, player, item);
    }])),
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
      alter(adventure, planter, { cover: 1 });
      hasPlaced(adventure, player, 'shade_cover');
    },
    ...Object.fromEntries(FITS.map(item => [item, (adventure: Adventure, player: Player, { x, z }: Spot) => {
      const planter = fitSpot(adventure.land, x, z, item), why = whyNotHere(adventure.land, x, z, item), name = itemInfo(item).name, fit = planter && fitting(planter, item);
      if (!planter || !fit || 'why' in fit) { adventure.say(player, why ? `The ${name} can’t go here: ${why}.` : `The ${name} goes on a planter or a garden plot.`); return; }
      if (!adventure.take(player, { [item]: fit.takes })) { adventure.say(player, `This planter takes ${fit.takes} of these.`); return; }
      for (const one of around(adventure, planter)) alter(adventure, one, fit.change);
      if (listItems(fit.back).length) adventure.give(player, fit.back);
      hasPlaced(adventure, player, item);
    }])),
    heirloom_seed(adventure, player, { x, z }) {
      const planter = goldenSpot(adventure.land, x, z), why = whyNotHere(adventure.land, x, z, 'heirloom_seed');
      if (!planter) { adventure.say(player, why ? `The seed can’t go here: ${why}.` : 'Put it beside a plant in a planter, and that plant turns golden.'); return; }
      if (!adventure.take(player, { heirloom_seed: 1 })) return;
      adventure.change(planter, { golden: 1 });
      hasPlaced(adventure, player, 'heirloom_seed');
    },
    starlit_fruit(adventure, player, { x, z }) {
      const planter = growingSpot(adventure.land, x, z), why = whyNotHere(adventure.land, x, z, 'starlit_fruit');
      if (!planter) { adventure.say(player, why ? `The fruit can’t go here: ${why}.` : 'Put it on a growing plant, and that plant is ripe at once.'); return; }
      if (!adventure.take(player, { starlit_fruit: 1 })) return;
      // Its light goes into the plant, which so never has a Starlit Fruit of its own this time. Otherwise a golden plant of the best farmer would bring back more than it takes, forever.
      adventure.change(planter, { stage: RIPE, lit: 0 });
      hasPlaced(adventure, player, 'starlit_fruit');
      adventure.news('farming', { starred: planter.id } satisfies StarredNews);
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
    rain_chain(adventure, player, { x, z }) {
      const spot = chainSpot(adventure.land, adventure.players.values(), x, z);
      if (!spot) { adventure.say(player, 'It goes over a garden plot.'); return; }
      if (!adventure.take(player, { rain_chain: 1 })) return;
      adventure.add('rain_chain', spot.x, spot.z, { bed: spot.bed, day: morningOf(adventure.moment) });
      hasPlaced(adventure, player, 'rain_chain');
    },
  },
  use: {
    planter(adventure, player, planter) {
      if (isRipe(planter)) { pick(adventure, player, planter); return; }
      if (cropOf(planter)) return;
      const held = inHand(player), seeds = seedsIn(adventure.bag(player), planter), seed = held && seeds.includes(held) ? held : seeds[0];
      if (!seed) adventure.say(player, isCovered(planter) ? 'You have no spores. Only mushrooms grow under a cover.' : 'You have no seeds to plant.');
      else if (seed === held || seeds.length === 1) sow(adventure, player, planter, seed);
      else adventure.news('farming', { choose: planter.id } satisfies ChooseNews, player);
    },
  },
  /** { plant, seed } with the number of a planter, and { half } of its bed to fill all that is empty there, { hang, side, trinket } with a planter, one of its corners and what goes there or nothing, { fill } at the water, { pour } with the number of a planter, and { grow } from the test tools. */
  ask(adventure, player, { plant, seed, half, fill, pour: id, grow, hang: at, side, trinket }) {
    if (grow === true && adventure.testing) for (const t of adventure.thingsOf('planter')) if (cropOf(t) && !isRipe(t)) adventure.change(t, { stage: RIPE, ...(isLit(adventure, t) && { lit: 1 }) });
    if (isDown(adventure, player)) return;
    const near = (id: unknown) => { const t = typeof id === 'number' ? adventure.things.get(id) : undefined; return t?.kind === 'planter' && Math.hypot(t.x - player.x, t.z - player.z) <= USE_REACH + USE_SLACK && adventure.land.reaches(player, t) ? t : null; };
    const empty = near(plant);
    // For a half, any square of the bed will do, because the others can be out of reach.
    if (empty && isItemId(seed)) for (const one of half === 0 || half === 1 ? around(adventure, empty).filter(p => halfOf(p) === half) : [empty]) sow(adventure, player, one, seed);
    const hangs = near(at);
    if (hangs && isSide(side)) hang(adventure, player, hangs, side, isItemId(trinket) ? trinket : null);
    const pail = pailOf(adventure.bag(player));
    if (!pail) return;
    if (fill === true && byWater(adventure.land, player)) setWater(adventure, player, PAILS[pail] + moreWater(adventure, player), true);
    const planter = near(id);
    if (planter) pour(adventure, player, planter);
  },
};
