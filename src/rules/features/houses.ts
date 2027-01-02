// Houses that level up with how they are built and decorated, and what people take along when they leave home. What counts and what there is to pick is in rules/house-levels.ts.
// Someone's home is the house at the place that they chose for the Homeward Button. While there is none, it is the house that they were last in. Friends in one house share its level, and each picks for themselves.
// Whoever has been at home for a while and isn't in a fight has it ready, and it begins as they walk out. Going in and out again right away brings nothing new.
import type { Adventure } from '../adventure';
import { AWAY, buildingsIn, COMFORTS, doneBy, houseLevelAt, isBy, isComfort, isIn, lastsAt, PICKS_AT, WARM, type ComfortId, type Count, type House, type HouseLacks } from '../house-levels';
import { far } from '../numbers';
import { lacksForRoom, type Lacks } from '../rooms';
import { floorAt, type Spot } from '../spots';
import { thingInfo, type Thing } from '../things';
import type { Player } from '../world';
import { heal as giveHealth, isDown, SAVES } from './combat';
import { setFromHome } from './fed';
import type { Feature } from './feature';
import { feelAgain } from './food';
import { ate } from './healing';
import { chosenHome } from './homeward';
import { inCombat } from './in-combat';
import { hasSpirit } from '../stump-spirit';
import { builtHome, hasBuiltHome } from './stump-spirit-stage';

/** To each person, whenever something of it changed. */
export interface HouseNews {
  /** The house they live in, or null. at: where it is. */
  house: { level: number; points: number; gives: Record<Count, number>; many: Record<Count, number>; x: number; z: number } | null;
  /** They are in it, or right beside it. */
  by: boolean; inside: boolean;
  /** What the building that they stand in lacks to be a house. */
  lacks: HouseLacks | Lacks | null; tiles: number;
  /** Where a part of it has a roof or an upper floor: how many more tiles need one. */
  bare?: number;
  picks: ComfortId[];
  /** In milliseconds: until what they take along is ready, 0 once it is, and null while they are out or in a fight. */
  rest: number | null;
  /** What works for them right now. */
  on: { ids: ComfortId[]; left: number; lasts: number } | null;
  /** They have built a home once, so the old spirit sells them the Homeward Button. */
  built?: true;
  /** Their house has just reached this level. */
  rose?: number;
}
/** What is saved for someone. at: a tile of the house they were last in. until: when what they took along ends. best: the highest level they were told of. */
interface Mine { at: Spot | null; picks: ComfortId[]; on: ComfortId[]; until: number; lasts: number; best: number }
interface Now { mine: Mine; inside: boolean; rested: number; ready: boolean; told: string; warmAt: number; lacks: HouseNews['lacks']; tiles: number; bare: number; by: boolean }
/** How often to look for what was built, and where people are, in milliseconds. */
const LOOKS = 1000, STEPS = 250;
/** How far from the place they chose their house may be, and how near it its sign shows, in tiles. */
const AROUND = 8, BESIDE = 3;

const noteOf = (key: string) => `houses:${key}`;
const isSpot = (at: unknown): at is Spot => typeof at === 'object' && at !== null && Number.isFinite((at as Spot).x) && Number.isFinite((at as Spot).z);
function saved(note: unknown): Mine {
  const { at, picks, on, until, lasts, best } = (note ?? {}) as Partial<Record<keyof Mine, unknown>>, ids = (all: unknown) => (Array.isArray(all) ? all.filter(isComfort) : []);
  return { at: isSpot(at) ? { x: at.x, z: at.z } : null, picks: ids(picks), on: ids(on), until: Number(until) || 0, lasts: Number(lasts) || 1, best: Number(best) || 0 };
}
const people = new WeakMap<Player, Now>();
const nowOf = (adventure: Adventure, player: Player): Now => people.get(player) ?? people.set(player, { mine: saved(adventure.recall(noteOf(adventure.key(player)))), inside: false, rested: 0, ready: false, told: '', warmAt: 0, lacks: null, tiles: 0, bare: 0, by: false }).get(player)!;
const keep = (adventure: Adventure, player: Player, { mine }: Now) => adventure.remember(noteOf(adventure.key(player)), { ...mine, at: mine.at && { ...mine.at } });

const KINDS: readonly Thing['kind'][] = ['furniture', 'planter', 'workbench', 'cooking_fire', 'storage_chest', 'lantern', 'spirit_lamp'];
const known = new WeakMap<Adventure, { looked: number; built: string; all: House[] }>();
/** Every building of this world, worked out again only when something of it changed. */
function buildingsOf(adventure: Adventure): House[] {
  const { now, land } = adventure, last = known.get(adventure);
  if (last && Math.abs(now - last.looked) < LOOKS) return last.all;
  const things: Thing[] = [];
  let built = '';
  for (const t of adventure.things.values()) if (thingInfo(t.kind).grid || KINDS.includes(t.kind)) { things.push(t); built += `${t.id}${t.state.pane === true ? 'p' : ''}${typeof t.state.cut === 'string' ? t.state.cut : ''}${t.kind === 'furniture' ? `:${t.x},${t.z}` : ''} `; }
  const all = last?.built === built ? last.all : buildingsIn(land, things);
  known.set(adventure, { looked: now, built, all });
  return all;
}

/** Whether someone has helped to build a room with a floor, walls and a door, with or without a roof. Pieces from before January 2027 don't say whose they are, so those count for everyone. */
function hasBuilt(adventure: Adventure, player: Player): boolean {
  const all = buildingsOf(adventure), key = adventure.key(player);
  return all.length > 0 && [...adventure.things.values()].some(t => thingInfo(t.kind).grid && (!t.state.by || t.state.by === key) && all.some(h => isBy(h, t, 0.6)));
}
/** The house that someone lives in, or null. */
export function houseOf(adventure: Adventure, player: Player): House | null {
  const houses = buildingsOf(adventure).filter(h => !h.lacks), chosen = chosenHome(adventure, player), { mine } = nowOf(adventure, player);
  const there = chosen && (houses.find(h => isIn(h, chosen)) ?? houses.filter(h => isBy(h, chosen, AROUND / 2) || isBy(h, chosen, AROUND)).sort((a, b) => far(a.at, chosen) - far(b.at, chosen))[0]);
  return there ?? (mine.at && houses.find(h => isIn(h, mine.at!))) ?? null;
}
/** Of what they picked, what their house is high enough for. */
const usable = (mine: Mine, level: number) => mine.picks.filter(id => COMFORTS[id].at <= level);

/** What works for them changed. */
function feel(adventure: Adventure, player: Player, { mine }: Now) {
  const { buffs, heals, walks } = doneBy(mine.on);
  setFromHome(player, { buffs, heals, walks });
  feelAgain(adventure, player);
}
SAVES.push((adventure, player) => {
  const now = people.get(player), part = now ? doneBy(now.mine.on).saves : 0;
  if (!now || !part) return 0;
  now.mine.on = now.mine.on.filter(id => id !== 'home_calls');
  keep(adventure, player, now); feel(adventure, player, now);
  adventure.say(player, 'The thought of home keeps you on your feet.');
  return part;
});

function tell(adventure: Adventure, player: Player, now: Now, house: House | null, rose?: number) {
  const { mine, inside, ready, rested } = now, fights = inCombat(adventure, player), level = house ? houseLevelAt(house.points) : 0;
  const news: HouseNews = {
    house: house && { level, points: house.points, gives: { ...house.gives }, many: { ...house.many }, x: house.at.x, z: house.at.z },
    by: now.by, inside, lacks: now.lacks, tiles: now.tiles, ...(now.bare && { bare: now.bare }), ...(hasBuiltHome(adventure, player) && { built: true as const }), picks: [...mine.picks],
    rest: !inside || !usable(mine, level).length ? null : ready ? 0 : fights ? null : AWAY.rests - rested,
    on: mine.on.length ? { ids: [...mine.on], left: mine.until - adventure.now, lasts: mine.lasts } : null,
  };
  // Time that only goes by is nothing new: their browser counts along.
  const text = JSON.stringify({ ...news, rest: news.rest && 1, on: news.on && { ids: news.on.ids, until: mine.until } });
  if (text === now.told && !rose) return;
  now.told = text;
  adventure.news('houses', { ...news, ...(rose && { rose }) }, player);
}

function look(adventure: Adventure, player: Player, passed: number) {
  if (hasSpirit(adventure.land.map) && !hasBuiltHome(adventure, player) && hasBuilt(adventure, player)) builtHome(adventure, player);
  const now = nowOf(adventure, player), { mine } = now, at = { x: player.x, z: player.z }, all = buildingsOf(adventure), here = all.find(h => isIn(h, at));
  // Whoever goes into a house while the place they chose has none lives there from now on. For someone without any it is enough to stand beside one, as whoever has just finished its roof does.
  const moves = here && !here.lacks ? here : !mine.at || !all.some(h => !h.lacks && isIn(h, mine.at!)) ? all.find(h => !h.lacks && isBy(h, at, BESIDE)) : undefined;
  if (moves && (!mine.at || !isIn(moves, mine.at))) { mine.at = { ...moves.at }; keep(adventure, player, now); }
  const house = houseOf(adventure, player), level = house ? houseLevelAt(house.points) : 0, inside = house !== null && here === house;
  now.by = house !== null && isBy(house, at, BESIDE);
  now.tiles = here ? Math.floor(here.tiles) : 0;
  now.bare = here?.begun ? here.bare : 0;
  now.lacks = here ? here.lacks : !player.story && floorAt(adventure.land, at) ? lacksForRoom(adventure.land, at) : null;
  if (inside) {
    if (inCombat(adventure, player) || isDown(adventure, player)) now.rested = 0;
    else if (!now.ready) { now.rested += passed; now.ready = now.rested >= AWAY.rests; }
  } else if (now.inside) {
    const takes = usable(mine, level);
    // A house that is gone gives nothing, and neither does being carried off right after coming home.
    if (now.ready && takes.length) { mine.on = takes; mine.lasts = lastsAt(level); mine.until = adventure.now + mine.lasts; now.warmAt = adventure.now + WARM.every; keep(adventure, player, now); feel(adventure, player, now); }
    now.ready = false; now.rested = 0;
  }
  now.inside = inside;
  if (mine.on.length && mine.until <= adventure.now) { mine.on = []; keep(adventure, player, now); feel(adventure, player, now); }
  const { warms } = doneBy(mine.on);
  if (warms && adventure.now >= now.warmAt) {
    now.warmAt = adventure.now + WARM.every;
    for (const friend of adventure.players.values()) if (!isDown(adventure, friend) && far(friend, player) <= WARM.reach) ate(adventure, friend, giveHealth(adventure, friend, warms));
  }
  const rose = level > mine.best ? level : undefined;
  if (rose) { mine.best = rose; keep(adventure, player, now); }
  tell(adventure, player, now, house, rose);
}

const looked = new WeakMap<Adventure, number>();
export const houses: Feature = {
  gear: true,
  joined(adventure, player) { people.delete(player); const now = nowOf(adventure, player); if (now.mine.until <= adventure.now) now.mine.on = []; feel(adventure, player, now); look(adventure, player, 0); },
  left(_, player) { people.delete(player); },
  step(adventure) {
    const { now } = adventure, passed = now - (looked.get(adventure) ?? now - STEPS);
    if (passed >= 0 && passed < STEPS) return;
    looked.set(adventure, now);
    for (const player of adventure.players.values()) look(adventure, player, Math.max(0, Math.min(passed, 2 * STEPS)));
  },
  /** { pick } with the id of a comfort: theirs in place of the other one of that level, for nothing, but only at home. */
  ask(adventure, player, { pick }) {
    if (!isComfort(pick)) return;
    const now = nowOf(adventure, player), { mine } = now, house = houseOf(adventure, player), { at } = COMFORTS[pick];
    if (!house || houseLevelAt(house.points) < at || !isBy(house, player, BESIDE) || mine.picks.includes(pick)) return;
    mine.picks = PICKS_AT.flatMap(level => { const own = level === at ? pick : mine.picks.find(id => COMFORTS[id].at === level); return own ? [own] : []; });
    keep(adventure, player, now);
    tell(adventure, player, now, house);
  },
};
