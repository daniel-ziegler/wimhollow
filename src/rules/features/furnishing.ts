// Furnishing a home: buying packs of furniture from Ondalo, and setting pieces down, moving them and putting them away. What each takes and where it fits is in ../furniture.ts.
// Everyone has their own packs. A piece is made of stones, branches and plants right as it is set down. Put away, it is kept for that person, who sets it down again for nothing.
import type { Adventure } from '../adventure';
import { USE_SLACK } from '../config';
import { canHave, costOf, hangs, into, isHeld, isLittle, isPack, isPieceId, outOf, PACKS, PACK_IDS, refusalOf, standsOf, type Closed, type Pack, type PieceId, type Stands } from '../furniture';
import { holds } from '../items';
import type { Land } from '../land';
import type { Spot } from '../spots';
import { storyOf } from '../flights';
import type { Thing } from '../things';
import { arrivalOn } from '../waterfall';
import type { Player } from '../world';
import { CAIRNS_REACH } from './cairns';
import { isDown } from './combat';
import type { Feature } from './feature';
import { keepOut } from './gathering';
import { inCombat } from './in-combat';
import { besideTrader } from './trader';

/** What one person has: their packs, and how many of each piece they have put away. */
export type Furnished = { packs: Pack[]; kept: { [piece: string]: number } };
/** To everyone: a piece was set down, or went away, there. */
export type FurnishingNews = Furnished | { x: number; z: number; gone: boolean };

/** From how far away people set things down, in tiles. */
export const FURNISH_REACH = 13;
/** Room for several full houses. Everything here is sent to each person who arrives. */
const MOST_PIECES = 500;
/** How often to look whether a wall is gone that something hung on, in milliseconds. */
const LOOKS = 700;

const START_ROOM = 2, RUIN_ROOM = 4.8, ROCK_ROOM = 1;
/** The ground that stays free, for the server and for the browser that shows it. */
export function closedOn(land: Land): Closed[] {
  const all: Closed[] = keepOut({ land }).map(({ x, z, radius }) => ({ x, z, radius, why: 'Too close to a puzzle or its path' })), { boss, arena, mantis, ram } = land.map;
  for (const open of [boss, arena, mantis, ram]) if (open) all.push({ ...open, radius: open.radius + 0.5, why: 'A big fight needs this place' });
  all.push({ ...arrivalOn(land.map), radius: START_ROOM, why: 'This is where everyone arrives' });
  for (const { x, z, state } of land.ofKind('cairns')) if (!state.free) all.push({ x, z, radius: CAIRNS_REACH, why: 'Too close to a puzzle or its path' });
  for (const { x, z } of land.ofKind('ruin')) all.push({ x, z, radius: RUIN_ROOM, why: 'Too close to the ruin' });
  // A rock that was mined comes back.
  for (const { x, z, state } of land.ofKind('ore_rock')) if (!state.loose) all.push({ x, z, radius: ROCK_ROOM, why: 'A rock grows back here' });
    else if (!state.gone) all.push({ x, z, radius: 0.7, why: 'A rock is in the way. You can mine it' });
  for (const { x, z } of land.ofKind('rare_tree')) all.push({ x, z, radius: 1.5, why: 'Too close to a rare tree' });
  return all;
}

const noteOf = (adventure: Adventure, player: Player) => `furnishing:${adventure.key(player)}`;
export function furnishedBy(adventure: Adventure, player: Player): Furnished {
  const note = adventure.recall(noteOf(adventure, player)) as { packs?: unknown; kept?: unknown } | undefined;
  const packs = Array.isArray(note?.packs) ? note.packs.filter(isPack) : [], kept = Object.entries((note?.kept ?? {}) as Record<string, unknown>).filter((e): e is [PieceId, number] => isPieceId(e[0]) && Number(e[1]) > 0);
  return { packs, kept: Object.fromEntries(kept) };
}
function write(adventure: Adventure, player: Player, has: Furnished) {
  const note = { packs: [...has.packs], kept: { ...has.kept } };
  adventure.remember(noteOf(adventure, player), note);
  adventure.news('furnishing', note, player);
}
const keep = (adventure: Adventure, player: Player, piece: PieceId, more: number) => { const has = furnishedBy(adventure, player); write(adventure, player, { ...has, kept: { ...has.kept, [piece]: (has.kept[piece] ?? 0) + more } }); };
/** Only for pages made for trying: every pack at once. */
export const giveAllPacks = (adventure: Adventure, player: Player) => write(adventure, player, { ...furnishedBy(adventure, player), packs: PACK_IDS });

const onTop = (adventure: Adventure, table: Thing) => adventure.thingsOf('furniture').filter(t => t.state.on === table.id);
const near = (player: Spot, at: Spot) => Math.hypot(at.x - player.x, at.z - player.z) <= FURNISH_REACH + USE_SLACK;
/** Reads a place out of a message, which can hold anything. */
function placeIn(piece: PieceId, { x, z, way, on }: Readonly<Record<string, unknown>>): Stands | null {
  if (typeof x !== 'number' || typeof z !== 'number' || !(Math.hypot(x, z) < 1e5) || typeof way !== 'number' || !Number.isInteger(way) || way < 0 || way > 7) return null;
  return { piece, x, z, way, on: isLittle(piece) && typeof on === 'number' && Number.isSafeInteger(on) && on > 0 ? on : 0 };
}
const fits = (adventure: Adventure, at: Stands, story: number, but?: ReadonlySet<number>) => refusalOf(adventure.land.on(story), adventure.players.values(), closedOn(adventure.land), at, but) === null;
const stateOf = ({ piece, way, on }: Stands, story: number) => ({ piece, way, on, ...(story && { story }) });

function buy(adventure: Adventure, player: Player, pack: Pack) {
  const has = furnishedBy(adventure, player);
  if (has.packs.includes(pack) || !besideTrader(adventure, player) || !adventure.take(player, PACKS[pack].price)) return;
  write(adventure, player, { ...has, packs: [...has.packs, pack] });
}
function put(adventure: Adventure, player: Player, at: Stands) {
  const { packs, kept } = furnishedBy(adventure, player), { piece } = at, { story = 0 } = player, has = (kept[piece] ?? 0) > 0;
  if (!has && (!canHave(packs, piece) || !holds(adventure.bag(player), costOf(piece)))) return;
  if (adventure.thingsOf('furniture').length >= MOST_PIECES || !fits(adventure, at, story)) return;
  if (has) keep(adventure, player, piece, -1); else if (!adventure.take(player, costOf(piece))) return;
  if (!story) adventure.clearGround(at.x, at.z);
  adventure.add('furniture', at.x, at.z, stateOf(at, story));
  adventure.news('furnishing', { x: at.x, z: at.z, gone: false });
}
/** story: where the person who moves it is. They can carry it up or down the stairs. */
function move(adventure: Adventure, thing: Thing, was: Stands, to: Stands, story: number) {
  const kids = onTop(adventure, thing);
  if (to.on === thing.id || !fits(adventure, to, story, new Set([thing.id, ...kids.map(t => t.id)]))) return;
  if (!story) adventure.clearGround(to.x, to.z);
  // Things can't move, so it is set down anew, with a new number that whatever stands on it goes by.
  adventure.remove(thing);
  const { id } = adventure.add('furniture', to.x, to.z, stateOf(to, story));
  for (const kid of kids) {
    const at = standsOf(kid)!, spot = outOf(to, into(was, at));
    adventure.remove(kid);
    adventure.add('furniture', spot.x, spot.z, { piece: at.piece, way: (at.way + to.way - was.way + 8) % 8, on: id, ...(story && { story }) });
  }
  adventure.news('furnishing', { x: to.x, z: to.z, gone: false });
}
function away(adventure: Adventure, player: Player, thing: Thing) {
  for (const t of [...onTop(adventure, thing), thing]) { const at = standsOf(t); adventure.remove(t); if (at) keep(adventure, player, at.piece, 1); }
  adventure.news('furnishing', { x: thing.x, z: thing.z, gone: true });
}

const looked = new WeakMap<Adventure, number>();
export const furnishing: Feature = {
  gear: true,
  joined(adventure, player) { adventure.news('furnishing', furnishedBy(adventure, player), player); },
  /** { buy: a pack }, { put: a piece, x, z, way, on }, { move: the number of one, x, z, way, on }, or { away: the number of one }. The browser shows what fits, so a no needs no words. */
  ask(adventure, player, ask) {
    if (isDown(adventure, player)) return;
    if (isPack(ask.buy)) { buy(adventure, player, ask.buy); return; }
    if (inCombat(adventure, player)) return;
    if (isPieceId(ask.put)) { const at = placeIn(ask.put, ask); if (at && near(player, at)) put(adventure, player, at); return; }
    const id = ask.move ?? ask.away, thing = typeof id === 'number' ? adventure.things.get(id) : undefined, was = thing?.kind === 'furniture' ? standsOf(thing) : null;
    if (!thing || !was) return;
    if (ask.away !== undefined) { if (near(player, thing) && storyOf(thing) === (player.story ?? 0)) away(adventure, player, thing); return; }
    const to = placeIn(was.piece, ask);
    if (to && near(player, to)) move(adventure, thing, was, to, player.story ?? 0);
  },
  step(adventure) {
    if (Math.abs(adventure.now - (looked.get(adventure) ?? -Infinity)) < LOOKS) return;
    looked.set(adventure, adventure.now);
    // What hung on a wall that is gone goes to whoever is nearest, and it is most likely they who took it down.
    for (const thing of adventure.thingsOf('furniture')) {
      const at = standsOf(thing);
      if (!at || !hangs(at.piece) || isHeld(adventure.land.on(storyOf(thing)), at)) continue;
      const by = [...adventure.players.values()].sort((a, b) => Math.hypot(a.x - at.x, a.z - at.z) - Math.hypot(b.x - at.x, b.z - at.z))[0];
      if (by) away(adventure, by, thing);
    }
  },
};
