// What the builder's wand may do, for the server to decide and for the browser to show before you press. Where a storage chest may stand goes by the same rules.
import { CAVE_ROOM, risesOn } from '../cave';
import { BUILD_REACH } from '../config';
import { itemInfo, listItems, type ItemId, type Items } from '../items';
import type { Land } from '../land';
import { CAIRNS_REACH } from './cairns';
import { isOn, storyOf } from '../flights';
import { finishFor, finishOf, frameOf, isSame, PLAIN, priceOf, type Finish } from '../house';
import { hidden } from './gathering';
import { reachOf } from './puzzle-board';
import { ALL_GARDENS } from './puzzle-places';
import { covers, flightAt, pieceAt, placeOf, spotOrWhy, touches, type Place, type Spot, type WhyNot } from '../spots';
import { nearestOn, solidRadius, thingInfo, type Thing } from '../things';
import { fallOf, pastWalls, Roofs, turnsWith, whole } from '../roofs';
import { DIAGONAL, FORM_COSTS, formOf, plainOf, STRAIGHT, type Form } from '../wall-forms';
import { arrivalOn } from '../waterfall';

/** What the wand builds, what it builds only from the tray (client/ui/features/tray.ts), and what a stone wall in hand does. */
export const PIECES = ['wall', 'floor', 'door'] as const, MORE_PIECES = ['stairs', 'roof'] as const, STONE_PIECES = ['stone_wall', 'stone_gate'] as const;
export type Piece = (typeof PIECES)[number] | (typeof MORE_PIECES)[number] | (typeof STONE_PIECES)[number];
export const isStone = (value: unknown): value is (typeof STONE_PIECES)[number] => (STONE_PIECES as readonly unknown[]).includes(value);
export const isPiece = (value: unknown): value is Piece => (PIECES as readonly unknown[]).includes(value) || (MORE_PIECES as readonly unknown[]).includes(value) || isStone(value);
/** Those that can also slant or bend. */
export const isWall = (piece: unknown): piece is 'wall' | 'stone_wall' => piece === 'wall' || piece === 'stone_wall';
/** How a piece can stand: walls in every form, floors and doors straight or turned by 45 degrees, and the rest straight. */
export const formFor = (piece: unknown, form: Form): Form => (isWall(piece) || ((piece === 'floor' || piece === 'door' || piece === 'stairs' || piece === 'roof') && form === DIAGONAL) ? form : STRAIGHT);
/** Taking a piece back returns this. */
export const costOf = (piece: Piece, form: Form = STRAIGHT, finish: Finish = PLAIN): Items => (isStone(piece) ? { stone_wall: FORM_COSTS[form] } : priceOf(piece, finish, FORM_COSTS[form]));
/** What a piece still takes where another one gives back what it is made of, and what is left over. */
export function costOver(cost: Items, back: Items): { takes: Items; gives: Items } {
  const rest = (a: Items, b: Items) => Object.fromEntries(listItems(a).map(([item, of]) => [item, of - (b[item] ?? 0)] as const).filter(([, of]) => of > 0)) as Items;
  return { takes: rest(cost, back), gives: rest(back, cost) };
}
/** The wall whose place a door or gate may take. */
const WALL_OF: { readonly [P in Piece]?: Piece } = { door: 'wall', stone_gate: 'stone_wall' };
/** What needs a place in a base. A storage chest is made at a workbench and put down by hand, see storage.ts. */
export type Stands = Piece | 'storage_chest';
/** Where a piece goes: walls and doors on the nearest edge, floors and chests in the middle of the tile. */
export const placeFor = (piece: Stands, x: number, z: number, form: Form = STRAIGHT, turn = 0): Place => placeOf(piece === 'storage_chest' ? 'floor' : piece, x, z, formFor(piece, form), turn);

/** A puzzle and its chest need their ground, the Wartlock needs its own, and new people need a way out of the start. */
const GARDEN_ROOM = 1.2, START_ROOM = 1.5;
/** Plants and things to pick up keep this much room beside a wall. */
const PLANT_ROOM = 0.3;
export const NEAR_PUZZLE = 'Too close to a puzzle';
/** How much ground around it a puzzle keeps free of buildings, or 0 for anything else. */
export function puzzleRoom(land: Land, t: Thing): number {
  // Also where one has sunk, because its cave is there, until everyone is through with it.
  if (t.state.free) return 0;
  const garden = t.kind === 'garden' && ALL_GARDENS.find(g => g.id === t.state.board);
  return garden ? Math.max(reachOf(garden) + GARDEN_ROOM, risesOn(land.map) ? CAVE_ROOM : 0) : t.kind === 'cairns' ? CAIRNS_REACH : 0;
}

/** What a bag still lacks for a piece, in words, or null when it has enough. */
export function lacksFor(bag: Readonly<Items>, cost: Items): string | null {
  const short = listItems(cost).map(([item, wanted]) => [item, wanted - (bag[item] ?? 0)] as const).filter(([, left]) => left > 0);
  return short.length ? `Need ${short.map(([item, left]) => `${left} more ${left === 1 ? itemInfo(item).name.toLowerCase() : MANY[item] ?? itemInfo(item).name.toLowerCase()}`).join(' and ')}` : null;
}
const MANY: { readonly [I in ItemId]?: string } = { branch: 'branches', stone_wall: 'stone walls' };

/** Where a piece would stand. A door may take the place of a wall, and a slanting or curved wall that of the same one turned another way, which costs nothing. */
export interface Plan extends Place { instead?: Thing }

export const inReach = (from: Spot, { x, z }: Spot, slack = 0) => Math.hypot(x - from.x, z - from.z) <= BUILD_REACH + slack;

/** Null if there is no room. This doesn't look at who asks, or what they carry. form and turn say how it stands, see formFor(). */
export function planFor(land: Land, people: Iterable<Spot>, piece: Stands, x: number, z: number, form: Form = STRAIGHT, turn = 0, finish: Finish = PLAIN): Plan | null {
  const plan = planOrWhy(land, people, piece, x, z, form, turn, finish);
  return typeof plan === 'function' ? null : plan;
}
/** A window goes in a wall that is there, which keeps its own style. A wall in another style keeps its window. */
function onWalls(land: Land, x: number, z: number, form: Form, turn: number, finish: Finish): Placed | WhyNot {
  const there = pieceAt(land, 'edge', placeFor('wall', x, z, form, turn)), own = there?.kind === 'wall' ? finishOf(there.state) : null;
  if (!finish.pane) return { x, z, form, turn, finish: own?.pane && plainOf(formOf(there!.state)) === plainOf(form) ? { ...finish, pane: true, cut: own.cut, frame: frameOf(own) } : finish };
  if (!own) return () => 'This goes on a wall';
  return { x: there!.x, z: there!.z, form: formOf(there!.state), turn: Number(there!.state.turn) || 0, finish: { ...own, pane: true, cut: finish.cut, frame: finish.style } };
}
interface Placed { x: number; z: number; form: Form; turn: number; finish: Finish }
/** How a piece goes on what is there. A window goes on a wall (onWalls). For the rest: what a window or a chimney goes on: the tile of roof at a spot, with how that stands and looks. Without one it has no place. A tile in another style keeps what is on it. */
export function onOthers(land: Land, piece: Stands, x: number, z: number, form: Form, turn: number, finish: Finish): Placed | WhyNot {
  if (piece === 'wall') return onWalls(land, x, z, form, turn, finish);
  if (piece !== 'roof') return { x, z, form, turn, finish };
  if (!finish.cut) { const there = pieceAt(land, 'roof', placeFor(piece, x, z, form, turn)); return { x, z, form, turn, finish: there ? { ...finish, cut: finishOf(there.state).cut } : finish }; }
  const roofs = new Roofs([...land.ofKind('roof')].filter(t => (Number(t.state.story) || 0) === land.level)), there = roofs.over(x, z, land.level);
  if (!there) return () => 'This goes on a roof';
  if (finish.cut === 'dormer' && fallOf(roofs, there) === null) return () => 'A window needs a slope, not the ridge or a corner';
  return { x: there.x, z: there.z, form: formOf(there.state), turn: Number(there.state.turn) || 0, finish: { ...finishOf(there.state), cut: finish.cut } };
}
/** The same piece in another style, or one that may take its place: a window or door in a wall, or a raised floor for a flat one. */
function swapOf(land: Land, piece: Stands, place: Place, finish: Finish): Plan | null {
  if (piece === 'stairs') { const same = flightAt(land, place); return same && formOf(same.state) === (place.form ?? STRAIGHT) && Number(same.state.turn) === place.turn && !isSame(finishFor(piece, finish), finishOf(same.state)) ? { ...place, instead: same } : null; }
  const grid = piece === 'storage_chest' ? undefined : thingInfo(piece).grid, there = grid && !isStone(piece) && pieceAt(land, grid, place);
  if (!there || formOf(there.state) !== (place.form ?? STRAIGHT) || (grid === 'edge' && place.form && Number(there.state.turn) !== place.turn)) return null;
  const like = there.kind === piece, own = !isSame(finishFor(piece, finish), finishOf(there.state)) || (piece === 'roof' && finish.gable === true && (Number(there.state.turn) || 0) % 2 !== place.turn);
  return (like && own) || (piece === 'door' && there.kind === 'wall') ? { ...place, instead: there } : null;
}
export const ROOF_ENDS = 'A roof ends at the walls of the house';
/** The same, with the reason when there is no room. */
export function planOrWhy(land: Land, people: Iterable<Spot>, piece: Stands, x: number, z: number, form: Form = STRAIGHT, turn = 0, finish: Finish = PLAIN): Plan | WhyNot {
  if (piece === 'roof' && !finish.cut) {
    const at = placeFor(piece, x, z, form, turn), tile: Thing = { id: -1, kind: piece, x: at.x, z: at.z, state: { turn: at.turn ?? 0, form: at.form ?? STRAIGHT, story: land.level } };
    if (pastWalls([...[...land.things.values()].filter(t => t.kind !== 'roof' || t.x !== tile.x || t.z !== tile.z || storyOf(t) !== land.level), tile]).has(tile)) return () => ROOF_ENDS;
  }
  const swapped = swapOf(land, piece, placeFor(piece, x, z, form, turn), finish);
  if (swapped) return swapped;
  const place = placeFor(piece, x, z, form, turn), wall = piece === 'storage_chest' ? undefined : WALL_OF[piece], there = wall && pieceAt(land, 'edge', place);
  if (there && there.kind === wall && formOf(there.state) === (place.form ?? STRAIGHT) && (!place.form || Number(there.state.turn) === place.turn)) return { ...place, instead: there };
  const bent = place.form ? pieceAt(land, 'edge', place) : undefined, instead = bent && bent.kind === piece && plainOf(formOf(bent.state)) === plainOf(place.form!) && (formOf(bent.state) !== place.form || Number(bent.state.turn) !== place.turn) ? bent : undefined;
  const spot = spotOrWhy(land, people, piece, place.x, place.z, place.form, place.turn, instead);
  if (typeof spot === 'function') return spot;
  const { boss, arena, mantis, ram } = land.map, start = arrivalOn(land.map), stands: Thing = { id: 0, kind: piece, x: spot.x, z: spot.z, state: { turn: spot.turn ?? 0, form: spot.form ?? STRAIGHT, ...(piece === 'stairs' && { tall: true }) } };
  // Upstairs is above all of it.
  if (land.level) return instead ? { ...spot, instead } : spot;
  /** The part of it that is nearest to something. */
  const near = (to: Spot) => { const at = spot.form || piece === 'stairs' ? nearestOn(stands, to) : spot; return Math.hypot(to.x - at.x, to.z - at.z); };
  if (piece !== 'floor' && piece !== 'roof' && near(start) < START_ROOM) return () => 'This is where everyone arrives';
  for (const open of [boss, arena, mantis, ram]) if (open && near(open) < open.radius + 0.5) return () => 'This ground has to stay free';
  // Under a treetop nobody would find it again.
  if (piece === 'storage_chest' && hidden(land, spot.x, spot.z)) return () => 'A treetop would hide it';
  for (const t of land.things.values()) {
    const room = puzzleRoom(land, t);
    if (room && near(t) < room) return () => NEAR_PUZZLE;
    // A rock that was mined comes back.
    if (t.kind === 'ore_rock' && t.state.loose) { if (!t.state.gone && near(t) < 1) return () => 'A rock is in the way. You can mine it'; } else if (t.kind === 'ore_rock' && near(t) < 1.4) return () => 'Too close to a rock for mining';
    if (t.kind === 'rare_tree' && near(t) < 2.2) return () => 'Too close to a rare tree';
    if (t.kind !== 'pickup' && t.kind !== 'loot' && t.kind !== 'gem_plant') continue;
    if (piece === 'stairs' ? isOn(stands, t, 0.1) : piece === 'floor' || piece === 'roof' ? covers(stands, t) : Math.hypot(t.x - nearestOn(stands, t).x, t.z - nearestOn(stands, t).z) < PLANT_ROOM + (piece === 'storage_chest' ? solidRadius(stands) : 0)) return () => (t.state.gone ? 'Something grows back here' : `${t.kind === 'gem_plant' ? thingInfo(t.kind).name : itemInfo(t.state.item as ItemId).name} is in the way`);
  }
  return instead ? { ...spot, instead } : spot;
}

/** What changes when a whole roof becomes another kind: its tiles that look different afterwards, and what that takes from the bag and gives back. */
export interface RoofSwap { tile: Thing; all: readonly Thing[]; changes: { thing: Thing; state: { style: Finish['style']; gable: boolean; turn: number; spare: false } }[]; takes: Items; gives: Items }
/**
 * Another kind of roof over one that stands, for all of it that hangs together. Each tile keeps how it lies, whichever way the piece in hand is turned, and what is on it.
 * roofs: those that show, see pastWalls(). ridge: which way the piece in hand has its ridge, for a roof without one. turns: someone rotated it for this roof, whose ridge then goes along.
 */
export function roofSwap(roofs: Iterable<Thing>, tile: Thing, { style, gable = false }: Finish, ridge: number, turns: boolean): RoofSwap {
  const there = [...roofs], all = [...whole(new Roofs(there), [tile])], along = turns ? turnsWith(there, tile) : null, before: Items = {}, after: Items = {}, changes: RoofSwap['changes'] = [];
  const add = (to: Items, cost: Items) => { for (const [item, of] of listItems(cost)) to[item] = (to[item] ?? 0) + of; };
  for (const thing of all) {
    const own = finishOf(thing.state), way = Number(thing.state.turn) || 0, turn = gable && (!own.gable || along?.has(thing)) ? ridge % 2 : way;
    if (own.style === style && !own.gable === !gable && turn === way) continue;
    changes.push({ thing, state: { style, gable, turn, spare: false } });
    if (!thing.state.spare) add(before, costOf('roof', formOf(thing.state), own));
    add(after, costOf('roof', formOf(thing.state), { ...own, style }));
  }
  return { tile, all, changes, ...costOver(after, before) };
}

/** Where a storage chest goes near a point: the middle of its tile, or null if there is no room. */
export const chestSpot = (land: Land, people: Iterable<Spot>, x: number, z: number) => planFor(land, people, 'storage_chest', x, z);

/** A door can only shut when nobody stands in it. */
export const doorwayClear = (door: Thing, people: Iterable<Spot>) => !touches(people, door, solidRadius({ ...door, state: { ...door.state, open: false } }));
