// The page "Patchwork" in the bag, in worlds with gear: pockets, and the pieces that people lay in them and beside them.
// Drag a piece with the mouse or a finger, or tap it and then a spot. It shows what would change before you let go. bag.ts gives the page its place.
import { AREA_SAYS } from '../../../rules/area-patches';
import { IDEAS, strengthsOn } from '../../../rules/patch-ideas';
import { hands } from '../../hands';
import { newItems } from '../new-items';
import { NOT_NOW } from '../../../rules/features/in-combat';
import type { PatchworkNews } from '../../../rules/features/patchwork';
import { buildFrom, type SlotBuild } from '../../../rules/features/build';
import { isFor, regeared, type Layouts } from '../../../rules/refit';
import { energyIn, ITEMS, listItems, wearOf, type ItemId } from '../../../rules/items';
import { elementOf, cellsOf, coveredBy, drawOf, edgeOf, FIELD, fits, inField, isDry, isMet as isPleased, isPatch, keyOf, mostOf, MOST_POCKETS, NEW_BOARD, pack, pieceOf, pocketsFit, pocketsIn, sameBoard, settle, squaresOf, TAG_IDS, unpack, WAYS, withAllPockets, within, work, wornIn, wornOn, lightOf, zoneOf, type Area, type Board, type Cell, type Element as Kind, type Placed, type Shown, type Spot, type Working } from '../../../rules/patchwork';
import { percent } from '../stats';
import { attachedOn, onceEach, changes, rowsOf, shinesOn, levelsOf, shoneOn, stoppedBy, sumOf, whyNot, numbersTable, type Attached, drawsOn, dudLines, dudsOn, type Dud } from '../board-text';
import { clothUrl, pictureUrl } from '../pictures';
import { colorOfKind, nameOfKind, whereIn } from '../kind-text';

import { aside, row, type Tone } from '../rows';
import { TOUCH } from '../../../rules/patch-touch';
import { nameHere, touchHere, touchingGear } from '../touch-text';
import { gainsOf } from '../gains';
import { shapedArt } from '../shaped-art';
import { stripAt } from '../sideways';
import { wearsAtOnce } from '../quick-gear';
import { PATCHES, statsWith } from '../stats';
import { itemEffects } from '../item-effects';
import { chainHere, chainRow, chainsOn, namesAfter, patchesAfter, patchesBefore, startOf, triggeredBy } from '../chain-text';
import { JOINS, loopsAlone, loopsOf } from './patchwork-loops';
import { symbolAt } from '../stack-symbols';
import { likeBadge, likeHere, likeLine, likeOf, nextHeart } from '../like-text';
import { PLACES } from '../../../rules/patch-places';
import { RESTING } from '../../../rules/patch-ways';
import { SPOTS, spotsIn } from '../../../rules/patch-spots';
import { around } from '../kinds';
import { INSTEAD, isAside, kindLine, MORE_TIPS, partsOf, patchLines, PICTURE, PINS, stayCalm, tipText, weaponText } from '../tip';
import { effectLines } from '../effect';
import { isWait, stateEffects } from '../effects';
import { RATE } from '../rate';
import { numbersOf } from '../numbers';
import { wheelTurns } from '../wheel';
import { underlined } from '../words';
import { newPocket } from '../../new-pocket';
import { hearBoard } from '../../sewing';
import './patchwork.css';
import { SPIRIT, type Energy } from '../../../rules/spirit';
import { WITH_PENDANT } from '../../../rules/teaches';
import { spiritOf } from '../../spirit';
import { batteryOf, batteryOver, cellBack, isCell, isSip, sipBack } from './patchwork-battery';
import { TANK } from '../../../rules/tank-trial';
import { ordersOf } from './patchwork-order';
import { FIND, found } from './patchwork-find';
import { leadCard } from './lead-card';
import { pickCard } from './pick-card';
import { strengthCard, strengthSaid } from './strength-card';
import { inGroups, MANY, ROLE_ROW, type Role } from '../patch-groups';
import { BORDERS, widthsOf } from './patchwork-widths';
import { appears, auras, back, bridge, connector, edgeLit, LAYERS, GROUND, halo, LINE, linen, MOTES, picks, seam, torn, veil, type Helps } from './patchwork-cloth';
import { allOf, clothAt, clothsOf, clusterAt, framed, handleOf, inGroup, joined, placeGroup, toggled } from './patchwork-group';
import { mostLogical, OTHERWISE, SNAP, type Spot as Near } from './patchwork-snap';
import { backAgain, between, fliers, SWAPS, play, showWay, swapMark, swapped, swapWays, type Swap } from './patchwork-swap';
import { dusk, powers, roomForPiece, roomForPocket, ShowsHow, TINT, tints, verdict, whyNoRoom, withPockets } from './patchwork-place';
import { stepsTip, sumCards } from './patchwork-sum';
import { GEAR_LOOK } from '../gear-moments';
import type { StartScreen } from './screen';
import { drawnIn } from '../drawn';
import { isLooped, loop, paleRails } from './patchwork-loop';
import { isWire, wireAlone, wireGrip, wireLit, wireOn } from '../wire';

/** One square of the board in its drawing. */
const Q = 64;
/** How far a turn may push a piece aside when there is no room for it, in squares. */
const NUDGE = 2.3;
/** Whether a piece looks the same whichever way it lies: one square or four, without an arrow. */
/** A gray arrow whose way is taken by one that works and comes from there. It would lie on top of that one, and nothing could go against it anyway. */
const isMet = (a: Shown, all: readonly Shown[]) => a.state === 'off' && !a.back && all.some(b => b.state === 'on' && !b.back && b.way === (a.way + 2) % 4 && b.x === a.x + WAYS[a.way]![0] && b.y === a.y + WAYS[a.way]![1]);
const isEven = (item: ItemId) => { const { cells, arrows, points } = pieceOf(item)!; return !points && !arrows.length && zoneOf(item)?.shape !== 'line' && (cells.length === 1 || cells.length === 4 && cells.every(([x, y]) => x < 2 && y < 2)); };
/** How far a press moves before it is a drag, in pixels. With the mouse, what is pressed is lifted at once and follows from the first pixel on. This is only how far a click may slip and still be a click. */
const DRAG = 7, SLIPS = 4;
const INK = '#1d1830';
const ELEMENT_COLORS: Record<Kind, string> = { fire: '#ff8a3c', lightning: '#6cc8ff', life: '#93dc78', wind: '#a5efda', shadow: '#b06ae6', radiance: '#fff0a6' };

/** What is in hand: a piece, or one of the pockets, which only ever move about on the board. from: its place in the board's list, or -1 for a piece that isn't on the board. */
type Held = { what: 'piece'; item: ItemId; from: number; over: boolean } | { what: 'space'; from: number } | Group;
/** Several things at once, by their squares (patchwork-group.ts). at: the square that the pointer has, around which it turns. */
interface Group { what: 'group'; cells: Cell[]; at: Cell }
interface Try { board: Board; /** The squares it would cover. */ cells: Cell[]; ok: boolean; placed: Placed | null; /** Where a group then is. */ group?: Group; /** Its pocket comes along, because there is none. */ carries?: true; /** What made room for it. */ swap?: Swap; /** The same for a group, which moves things aside. */ pushes?: Swap }

/** The page itself, for the bag. Null where there is no gear. */
export interface BoardPage { readonly element: HTMLElement; show(open: boolean): void; /** You just got your needle: the first time you see the board, it is sewn on. */ begin(): void; /** A small picture of the board as it was before a new level, with the square where the pocket goes that came with it (ui/level-up.ts). Null until the server has said where. */ small(level: number): string | null; /** A small picture of the main hand with this patch beside it, for the moment when people get their first one (first-role.ts). Null until the server has said where both lie. */ first(patch: ItemId): string | null; key(code: string, again?: boolean): boolean; /** Ctrl or Cmd with this key. */ control(code: string, shift: boolean): boolean; /** Escape in the search: empties it. Returns whether there was anything in it. */ clears(): boolean }
let page: BoardPage | null = null;
export const boardPage = () => page;
let current: () => Board | null = () => null;
/** What is on this person's board. */
export const boardNow = () => current();

function art(placed: Placed): string {
  if (isWire(placed.item)) return '';
  const cells = cellsOf(placed), xs = cells.map(c => c[0]), ys = cells.map(c => c[1]), left = Math.min(...xs), top = Math.min(...ys), wide = Math.max(...xs) - left + 1, tall = Math.max(...ys) - top + 1;
  const x = (left + wide / 2) * Q, y = (top + tall / 2) * Q, url = clothUrl(placed.item), long = Math.max(wide, tall) === 3 && Math.min(wide, tall) === 1;
  const shaped = shapedArt(placed, cells, Q);
  if (shaped) return shaped;
  if (url && cells.length === 3 && !long) {
    // On an L, over the square where its arms meet.
    const [mx, my] = [0, 1].map(i => cells.reduce((n, c) => n + c[i]! + 0.5, 0) / 3 * Q) as [number, number];
    return `<image href="${url}" x="${mx - Q * 0.62}" y="${my - Q * 0.62}" width="${Q * 1.24}" height="${Q * 1.24}"/>`;
  }
  if (url) {
    const size = Math.min(wide, tall) * Q * (cells.length === 1 ? 0.58 : 0.74);
    // A hammer's loops are around its head, so its picture turns with them. Shields are the same on all sides.
    const turns = placed.turn && spotsIn(placed.item) && wearOf(placed.item) === 'weapon' && !placed.item.endsWith('_shield') ? ` transform="rotate(${placed.turn * 90} ${x} ${y})"` : '';
    return `<image href="${url}" x="${x - size / 2}" y="${y - size / 2}" width="${size}" height="${size}"${turns}/>`;
  }
  // The middle of an L is where its squares meet.
  const words = ITEMS[placed.item].name.split(' '), upright = tall > wide && wide === 1 && tall > 1, room = (upright ? tall : wide) * Q - 18, font = Math.min(15, ...words.map(w => room / (w.length * 0.56)));
  const at = cells.length > 2 && !long ? cells.reduce((a, c) => [a[0]! + (c[0] + 0.5) / cells.length, a[1]! + (c[1] + 0.5) / cells.length], [0, 0]) : [left + wide / 2, top + tall / 2];
  const [cx, cy] = [at[0]! * Q, at[1]! * Q];
  return `<text x="${cx}" y="${cy}" font-size="${font}" ${upright ? `transform="rotate(-90 ${cx} ${cy})"` : ''}>${words.map((w, i) => `<tspan x="${cx}" y="${cy + (i - (words.length - 1) / 2) * font * 1.05 + font * 0.34}">${w}</tspan>`).join('')}</text>`;
}
/** Red for a penalty, and teal for the piece that triggers it. */
const BACK = { pays: '#e5322d', sets: '#4fc4b0' } as const;
/** into: how much further it goes on than the edge of its patch. */
function arrow({ x, y, way, state, element, back, from, to }: Pick<Shown, 'x' | 'y' | 'way' | 'state' | 'element' | 'back'> & { from?: number; to?: number | null }, into = 0): string {
  const small = into ? ' scale(.8)' : '';
  if (back) {
    const [bx, by] = WAYS[way]!, fill = state === 'on' ? BACK[back] : '#a9a493';
    return `<g transform="translate(${(x + 0.5 + bx * 0.45) * Q + bx * into} ${(y + 0.5 + by * 0.45) * Q + by * into}) rotate(${way * 90})${small}" ${from === undefined ? '' : `data-arrow="${from}" data-to="${to ?? ''}" data-back`} class="arrow ${state}"><path d="${back === 'pays' ? 'M-8 -13 L12 0 L-8 13 Z' : 'M9 -11 L-8 0 L9 11 Z'}" fill="${fill}" stroke="${LINE}" stroke-width="2.6" stroke-linejoin="round"/></g>`;
  }
  const [dx, dy] = WAYS[way]!, cx = (x + 0.5 + dx * 0.44) * Q + dx * into, cy = (y + 0.5 + dy * 0.44) * Q + dy * into, fill = state === 'on' ? (element ? ELEMENT_COLORS[element] : '#ffc93d') : '#a9a493';
  return `<g transform="translate(${cx} ${cy}) rotate(${way * 90})${small}" ${from === undefined ? '' : `data-arrow="${from}" data-to="${to ?? ''}"`} class="arrow ${state}"><path d="M-7 -11 L10 0 L-7 11 Z" fill="${fill}" stroke="${LINE}" stroke-width="2.6" stroke-linejoin="round"/></g>`;
}
/** For one that points: where it helps, and its other sides, where it harms. */
const pointing = (item: ItemId, [x, y]: Cell, turn: number, sides = true): string => (pieceOf(item)!.points || TANK.cat && item === 'black_cat' || TANK.areas && AREA_SAYS[item] ? [0, ...(sides && pieceOf(item)!.points ? [1, 2, 3] : [])].map(way => arrow({ x, y, way: (way + turn) % 4, state: 'on', element: null, ...(way && { back: 'pays' as const }) })).join('') : '');
/** To the middle of the seam that an arrow crosses, with the piece it points at to the right. */
const over = ({ x, y, way }: Pick<Shown, 'x' | 'y' | 'way'>) => { const [dx, dy] = WAYS[way]!; return `translate(${(x + 0.5 + dx * 0.5) * Q} ${(y + 0.5 + dy * 0.5) * Q}) rotate(${way * 90})`; };
/** Which way it is turned over: more grudge or less. */
const side = (placed: Placed) => { if (!pieceOf(placed.item)!.over) return ''; const [x, y] = cellsOf(placed)[0]!; return `<g transform="translate(${x * Q + 15} ${y * Q + 15})"><circle r="10" fill="${placed.over ? '#93dc78' : '#ff9a7a'}" stroke="${INK}" stroke-width="3"/><path d="M-5 0H5${placed.over ? '' : 'M0 -5V5'}" stroke="${INK}" stroke-width="3" stroke-linecap="round"/></g>`; };
/** The mark at the back of a patch that lies between two pieces. */
function behind(item: ItemId, cells: readonly Cell[], turn: number): string {
  const rear = behindOf(item);
  return rear ? arrow({ x: cells[0]![0], y: cells[0]![1], way: (turn + rear.way) % 4, state: 'on', element: null, back: rear.tone }) : '';
}
/** Which way that mark looks before it is turned, and what it is for. Null without one. */
function behindOf(item: ItemId): { way: number; tone: 'pays' | 'sets' } | null {
  if (TOUCH.on) return null;
  const { sewn, chain, shades } = pieceOf(item)!;
  if (chain?.does) return { way: 2, tone: 'sets' };
  if (shades) return { way: 2, tone: 'pays' };
  return !sewn || 'spread' in sewn || 'area' in sewn ? null : { way: 'push' in sewn ? 3 : 2, tone: 'moment' in sewn || 'hurries' in sewn ? 'sets' : 'pays' };
}
/** The area of a patch: a glow over every square it reaches, brighter while the patch is pointed at and brightest where it finds something, and red where it stops patches. A line has a small arrow on each of its squares. */
function areaOf(placed: Placed, { from, cells, feels }: Area, pieces: readonly Placed[]): string {
  const { sewn, counts } = pieceOf(placed.item)!, hearts = !!sewn && 'spread' in sewn, gives = sewn && 'area' in sewn ? sewn : null, of = counts?.of ?? (gives && gives.to !== 'gear' && gives.to !== 'patch' && gives.to !== 'all' ? gives.to : null);
  const near = new Set((gives?.smothers ? within(placed, 1) : lightOf(placed)).map(c => keyOf(...c))), color = hearts ? '#ff9db0' : of ? colorOfKind(of) : gives?.change.efficacy ? '#ffc93d' : gives?.change.quicker ? '#6fd3c4' : '#ff9a4a';
  const has = new Set(feels.flatMap(id => cellsOf(pieces[id]!)).map(c => keyOf(...c))), zone = zoneOf(placed.item), way = zone?.shape === 'line' ? ((zone.way ?? 0) + placed.turn) % 4 : null;
  const square = ([x, y]: Cell) => { const k = keyOf(x, y), tone = near.has(k) ? BACK.pays : color; return `<rect ${has.has(k) ? 'class="has"' : ''} x="${x * Q + 3}" y="${y * Q + 3}" width="${Q - 6}" height="${Q - 6}" rx="10" fill="${tone}" stroke="${tone}"/>${way === null || has.has(k) ? '' : `<path transform="translate(${(x + 0.5) * Q} ${(y + 0.5) * Q}) rotate(${way * 90})" d="M-6 -11L6 0L-6 11" fill="none" stroke="${tone}"/>`}`; };
  return `<g class="area ${hearts ? 'quiet' : ''}" data-area="${from}">${cells.map(square).join('')}</g>`;
}
/** How much Efficacy a piece has, on a small sun at its upper right corner. */
function sunny(cells: readonly Cell[], much: number, says?: string): string {
  if (much <= 1 && !says) return '';
  const [x, y] = cells.reduce((a, c) => (c[1] < a[1] || (c[1] === a[1] && c[0] > a[0]) ? c : a)), text = says ?? `+${percent(much - 1)}`, wide = text.length * 8 + 12;
  return `<g class="sunny" transform="translate(${(x + 1) * Q - wide / 2 * (says ? 0.8 : 1) + 3} ${y * Q + 5})${says ? ' scale(.8)' : ''}"><path d="${Array.from({ length: 8 }, (_, i) => { const a = i / 8 * Math.PI * 2; return `M${(Math.cos(a) * (wide / 2 + 1)).toFixed(1)} ${(Math.sin(a) * 11).toFixed(1)}L${(Math.cos(a) * (wide / 2 + 5)).toFixed(1)} ${(Math.sin(a) * 15).toFixed(1)}`; }).join('')}" stroke="#ffc93d" stroke-width="4" stroke-linecap="round"/><rect x="${-wide / 2}" y="-10" width="${wide}" height="20" rx="10" fill="#ffc93d" stroke="${LINE}" stroke-width="2.2"/><text y="5" font-size="14" font-weight="800" text-anchor="middle" fill="#5a3410" stroke="none">${text}</text></g>`;
}
/** Over a patch that something else stops. */
/** Spirit energy on its way: light in its color that runs along the edge of all that is connected to the pendant, and over from one to the next. A chain without energy has the same line, but pale. Whatever has an element has the light of that instead, also without a pendant, so that people see how far it goes. */
function currents(pieces: readonly Placed[], does: Working): string {
  const { flows, currents, cores } = does, kind = cores.pendant && energyIn(cores.pendant.item), pale = paleRails(pieces, flows, Q);
  const lit = new Map<number, Kind>(currents.flatMap(c => [[c.to, c.element] as const, ...c.by.map(id => [id, c.element] as const)]));
  // All dark edges first, then all of the light: so the line has no seams where it goes over from one to the next.
  const same = (a: { from: number; to: number }, b: { from: number; to: number }) => a.from === b.from && a.to === b.to || a.from === b.to && a.to === b.from;
  const ways = [...flows, ...currents.filter(c => !flows.some(f => same(f, c))).map(c => ({ ...c, draws: 0 }))], isEnd = (id: number) => isWire(pieces[id]!.item) || !!elementOf(pieces[id]!.item);
  const rails = (kind ? ways : ways.slice(flows.length)).filter(f => !isEnd(f.from) && !isEnd(f.to)).map(f => ({ ...f, e: currents.find(c => same(c, f))?.element })), on = [...new Set([...(kind ? flows.map(f => f.to) : []), ...lit.keys()])];
  // The pendant keeps the color of its energy, and the connector says that it has an element.
  if (kind) lit.delete(cores.pendant!.placed);
  const colored = (e: Kind | undefined, d: string) => (e ? `<g class="of-element" style="--flow:${ELEMENT_COLORS[e]};--lit:#fffbe8">${d}</g>` : d);
  const light = on.length ? `<g class="flows ${kind || ''}">${LAYERS.map(c => on.map(id => colored(lit.get(id), isWire(pieces[id]!.item) ? wireLit(pieces, ways, id, Q, c) : edgeLit(pieces[id]!.item, cellsOf(pieces[id]!), c))).join('') + rails.map(f => colored(f.e, `<g transform="${over(f)}">${bridge(c)}</g>`)).join('')).join('')}</g>` : '';
  return light || pale ? `<g class="runs-over">${pale && `<g class="pale">${pale}</g>`}${light}</g>` : '';
}
/** From an element patch into each thing that it changes: a strap in its color over the seam, which ends in an arrow. Where a chain goes on over the same seam, its own arrow is there already. */
function connectors({ currents, arrows }: Working, pieces: readonly Placed[]): string {
  return currents.filter(c => !isWire(pieces[c.to]!.item) && !arrows.some(a => a.x === c.x && a.y === c.y && a.way === c.way)).map(c => `<g class="connector" data-connects="${c.by.join(' ')}" data-to="${c.to}" transform="${over(c)} scale(.82)">${connector(ELEMENT_COLORS[c.element])}</g>`).join('');
}
/** A connection that does nothing: a small cross where its arrow is. An element has no arrow of its own, so that gets a gray one here. */
function crossed({ arrows }: Working, duds: readonly Dud[]): string {
  const cross = 'M-6.5 -6.5L6.5 6.5M6.5 -6.5L-6.5 6.5';
  return duds.map(d => { const has = arrows.some(a => a.x === d.x && a.y === d.y && a.way === d.way), [dx, dy] = WAYS[d.way]!, by = has ? 0.44 : 0.5; return `<g class="dud" data-dud="${d.from}" data-to="${d.to}">${has ? '' : `<g transform="${over(d)} scale(.82)">${connector('#a9a493')}</g>`}<g transform="translate(${(d.x + 0.5 + dx * by) * Q} ${(d.y + 0.5 + dy * by) * Q})"><path d="${cross}" stroke="${LINE}" stroke-width="8.5" stroke-linecap="round"/><path d="${cross}" stroke="${BACK.pays}" stroke-width="4.6" stroke-linecap="round"/></g></g>`; }).join('');
}
/** The lower right square of a piece, where its badge is. */
const cornerOf = (cells: readonly Cell[]) => cells.reduce((a, c) => (c[1] > a[1] || (c[1] === a[1] && c[0] > a[0]) ? c : a));
/** For the trial of where patches lie (rules/patch-places.ts): what each patch likes, and a stitch to it where they touch. */
function likings(pieces: readonly Placed[], does: Working): { stitches: string; badges: string } {
  const all = [...does.likes];
  return {
    stitches: all.flatMap(([id, { by }]) => by.map(o => { const mine = cellsOf(pieces[id]!), other = new Set(cellsOf(pieces[o]!).map(c => keyOf(...c))); const at = mine.flatMap(([x, y]) => WAYS.flatMap(([dx, dy]): [number, number, number, number][] => (x + dx >= 0 && x + dx < FIELD && other.has(keyOf(x + dx, y + dy)) ? [[x, y, dx, dy]] : [])))[0]; if (!at) return ''; const [x, y, dx, dy] = at, cx = (x + 0.5 + dx * 0.5) * Q, cy = (y + 0.5 + dy * 0.5) * Q, line = [-16, 0, 16].map(n => `M${cx + dy * n - dx * 8} ${cy + dx * n - dy * 8}L${cx + dy * n + dx * 8} ${cy + dx * n + dy * 8}`).join(''); return `<path d="${line}" fill="none" stroke="${LINE}" stroke-width="8" stroke-linecap="round"/><path d="${line}" fill="none" stroke="#ffc93d" stroke-width="4.4" stroke-linecap="round"/>`; })).join(''),
    badges: all.map(([id, liking]) => { const [x, y] = cornerOf(cellsOf(pieces[id]!)); return likeBadge(liking, (x + 1) * Q - 2, (y + 1) * Q - 2, does.much.get(id) ?? 1); }).join(''),
  };
}
/** The level of the element on a piece: one to three small signs of it, such as flames. On a patch they are at the lower left corner. top: on gear they are at the upper left, because the dots for its patches are below, and beside the handle of a pocket if that is there. */
function levelMark(cells: readonly Cell[], level: number, element: Kind, top: boolean, handles: readonly (readonly [number, number])[]): string {
  const [x, y] = cells.reduce((a, c) => ((top ? c[1] < a[1] : c[1] > a[1]) || (c[1] === a[1] && c[0] < a[0]) ? c : a)), aside = handles.some(h => h[0] === x && h[1] === (top ? y : y + 1)) ? 13 : 0;
  return `<g class="level" transform="translate(${x * Q + 5 + aside} ${top ? y * Q + 4 : (y + 1) * Q - 23})">${Array.from({ length: level }, (_, i) => symbolAt(element, ELEMENT_COLORS[element], i * 15, 0, 18)).join('')}</g>`;
}
/** The order in which chains go off, above the light and the arrows. */
function chainNumbers(pieces: readonly Placed[], does: Working): string {
  // On the pages for the tank the card beside it shows the order, with pictures.
  const orders = does.chains.length && !TANK.on ? ordersOf(pieces, does, chainsOn({ spaces: [], pieces: [...pieces] }, does)) : '';
  return orders && `<g class="runs-over">${orders}</g>`;
}
/** A patch that uses energy and isn't connected: a drop with nothing in it. */
const dry = (cells: readonly Cell[]) => { const x = cells.reduce((n, c) => n + c[0] + 0.5, 0) / cells.length * Q, y = cells.reduce((n, c) => n + c[1] + 0.5, 0) / cells.length * Q; return `<g class="dry" transform="translate(${x} ${y})"><circle r="19" fill="#fff3da" stroke="${LINE}" stroke-width="3"/><path d="M0 -12C5 -5 9 -1 9 4A9 9 0 0 1 -9 4C-9 -1 -5 -5 0 -12Z" fill="none" stroke="#8d8398" stroke-width="3.4" stroke-linejoin="round"/><path d="M-11 11L11 -11" stroke="${BACK.pays}" stroke-width="4.6" stroke-linecap="round"/></g>`; };
const stopped = (cells: readonly Cell[]) => { const x = cells.reduce((n, c) => n + c[0] + 0.5, 0) / cells.length * Q, y = cells.reduce((n, c) => n + c[1] + 0.5, 0) / cells.length * Q; return `<g class="stopped" transform="translate(${x} ${y})"><path d="M-13 -13L13 13M13 -13L-13 13" stroke="${LINE}" stroke-width="12" stroke-linecap="round"/><path d="M-13 -13L13 13M13 -13L-13 13" stroke="${BACK.pays}" stroke-width="7" stroke-linecap="round"/></g>`; };
/** The energy of the pendant on the board, or of the last one there. */
let energy: Energy = 'yellow';
/** A piece as it lies, before anything says what it helps. A patch that gives energy looks like a cell of the pendant's battery everywhere. */
const plainBack = (item: ItemId, cells: readonly Cell[], thick = 1) => (isWire(item) ? wireGrip(cells, Q) + wireAlone(cells, Q, energy, thick) : isCell(item) ? cellBack(cells, energy, true) : isSip(item) ? sipBack(cells, energy) : back(item, cells) + loop(item, cells, Q, energy));
/** A piece by itself, for the pieces beside the board. */
function alone(item: ItemId, turn = 0, over = false, least = 2): string {
  const placed: Placed = { item, x: 0, y: 0, turn, ...(over && { over: true as const }) }, cells = cellsOf(placed), wide = Math.max(...cells.map(c => c[0])) + 1, tall = Math.max(...cells.map(c => c[1])) + 1, size = Math.max(wide, tall, least), places = loopsAlone(placed);
  const free = pieceOf(item)!.arrows.map(([cell, way]) => { const [x, y] = cells[cell]!; return arrow({ x, y, way: (way + turn) % 4, state: 'on', element: pieceOf(item)!.turns ?? null }); }).join('') + behind(item, cells, turn) + pointing(item, cells[0]!, turn), like = likeOf(item), [bx, by] = cornerOf(cells), badge = like ? likeBadge({ like, by: [], adds: 0 }, (bx + 1) * Q - 2, (by + 1) * Q - 2, 1) : '';
  return `<svg viewBox="${(wide - size) / 2 * Q - 4} ${(tall - size) / 2 * Q - 4} ${size * Q + 8} ${size * Q + 8}" aria-hidden="true">${places.below}${plainBack(item, cells, Math.min(size / 1.25, 2))}${art(placed)}${side(placed)}${free}${places.over}${badge}</svg>`;
}
/** A piece as it hangs at the pointer, as large as on the board. hangs: the square of it that the pointer has. */
function hanging(item: ItemId, turn: number, over: boolean, hangs: number): string {
  const placed: Placed = { item, x: 0, y: 0, turn, ...(over && { over: true as const }) }, cells = cellsOf(placed), [x, y] = cells[hangs]!, places = loopsAlone(placed);
  const arrows = pieceOf(item)!.arrows.map(([cell, way]) => { const [ax, ay] = cells[cell]!; return arrow({ x: ax, y: ay, way: (way + turn) % 4, state: 'on', element: pieceOf(item)!.turns ?? null }); }).join('') + behind(item, cells, turn) + pointing(item, cells[0]!, turn);
  return `<svg viewBox="${(x - 0.5) * Q} ${(y - 0.5) * Q} ${Q * 2} ${Q * 2}">${places.below}${plainBack(item, cells)}${art(placed)}${side(placed)}${arrows}${places.over}<g class="cant">${verdict(cells, 'no')}</g></svg>`;
}
/** The square closest to the middle of a piece, by which it hangs when it comes from the list. */
function middleOf(item: ItemId): number {
  const { cells } = pieceOf(item)!, [mx, my] = [0, 1].map(i => cells.reduce((n, c) => n + c[i]!, 0) / cells.length) as [number, number], far = cells.map(([x, y]) => Math.hypot(x - mx, y - my));
  return far.indexOf(Math.min(...far));
}

/** How a patch works, drawn beside its text: the patch with its arrows, and the squares it reaches. An up arrow stands where something gets better, a down arrow where something pays, and a flash where the trigger comes from. Null if it reaches nothing. */
function shapeOf(item: ItemId): string | null {
  const info = pieceOf(item);
  if (!info || info.free && !info.joins || info.conducts) return null;
  const placed: Placed = { item, x: 3, y: 3, turn: 0 }, cells = cellsOf(placed), zone = info.sewn && 'spread' in info.sewn ? null : zoneOf(item), own = new Set(cells.map(c => keyOf(...c)));
  const arrows = info.arrows.map(([cell, way]) => ({ x: cells[cell]![0], y: cells[cell]![1], way, tone: 'gains' as Tone })), rear = behindOf(item);
  if (rear) arrows.push({ x: cells[0]![0], y: cells[0]![1], ...rear });
  if (info.points) arrows.push(...[0, 1, 2, 3].map(way => ({ x: cells[0]![0], y: cells[0]![1], way, tone: way ? 'pays' as const : 'gains' as const })));
  if (!arrows.length && !zone) return null;
  const reach = (zone ? squaresOf(placed, zone) : []).filter(c => !own.has(keyOf(...c))), at = (a: { x: number; y: number; way: number }): Cell => [a.x + WAYS[a.way]![0], a.y + WAYS[a.way]![1]];
  const all = [...cells, ...reach, ...arrows.map(at)], left = Math.min(...all.map(c => c[0])), top = Math.min(...all.map(c => c[1])), wide = Math.max(...all.map(c => c[0])) - left + 1, tall = Math.max(...all.map(c => c[1])) - top + 1;
  const square = ([x, y]: Cell, fill: string, line: string, inside: string) => `<rect x="${x * Q + 4}" y="${y * Q + 4}" width="${Q - 8}" height="${Q - 8}" rx="11" fill="${fill}" stroke="${line}" stroke-width="3" stroke-dasharray="7 5"/><g transform="translate(${(x + 0.5) * Q} ${(y + 0.5) * Q})">${inside}</g>`;
  const LOOKS: Record<Tone, readonly [string, string, string]> = { gains: ['#fff1bf', '#d99a1f', 'M0 -13L12 1H5V13H-5V1H-12Z'], pays: ['#ffd9d2', BACK.pays, 'M0 13L12 -1H5V-13H-5V-1H-12Z'], sets: ['#d8f5ef', '#2f9c8c', 'M3 -15L-10 3H-1L-3 15L10 -3H1Z'] };
  // Where a patch needs light, a red square says that nothing may lie there.
  const free = lightOf(placed), dark = new Set(free.map(c => keyOf(...c)));
  const counts = !!info.counts, body = free.map(c => square(c, LOOKS.pays[0], LOOKS.pays[1], `<path d="M-9 -9L9 9M9 -9L-9 9" stroke="${LOOKS.pays[1]}" stroke-width="5" stroke-linecap="round"/>`)).join('') + reach.filter(c => !dark.has(keyOf(...c))).map(c => square(c, '#ece4ff', '#9a86d8', counts ? '<circle r="6" fill="#9a86d8"/>' : `<path d="${LOOKS.gains[2]}" fill="#9a86d8"/>`)).join('') + arrows.map(a => { const [fill, line, d] = LOOKS[a.tone]; return square(at(a), fill, line, `<path d="${d}" fill="${line}"/>`); }).join('');
  const marks = arrows.map(a => arrow({ ...a, state: 'on', element: a.tone === 'gains' ? info.turns ?? null : null, ...(a.tone !== 'gains' && { back: a.tone }) })).join('');
  return `<svg class="shape" style="--wide:${wide};--tall:${tall}" viewBox="${left * Q - 3} ${top * Q - 3} ${wide * Q + 6} ${tall * Q + 6}" aria-hidden="true">${body}${plainBack(item, cells)}${art(placed)}${marks}</svg>`;
}

/** The first time: the needle sews the board onto the page, once around its edge, and the board comes to light behind it. */
const SEWS_MS = 2000;
function sewOn(field: HTMLElement) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const size = FIELD * Q, edge = `M26 6H${size - 26}Q${size - 6} 6 ${size - 6} 26V${size - 26}Q${size - 6} ${size - 6} ${size - 26} ${size - 6}H26Q6 ${size - 6} 6 ${size - 26}V26Q6 6 26 6Z`;
  const over = document.createElement('div');
  over.className = 'sews';
  over.innerHTML = `<svg viewBox="-6 -6 ${size + 12} ${size + 12}" aria-hidden="true"><mask id="sewn" maskUnits="userSpaceOnUse" x="-6" y="-6" width="${size + 12}" height="${size + 12}"><path d="${edge}" fill="none" stroke="#fff" stroke-width="16"/></mask>
    <rect class="dark" x="-1" y="-1" width="${size + 2}" height="${size + 2}" rx="24" fill="#1c1838"/><path d="${edge}" fill="none" stroke="#ffdf9a" stroke-width="5" stroke-dasharray="13 8" stroke-linecap="round" mask="url(#sewn)"/><image href="${pictureUrl('needle')}" width="84" height="84"/></svg>`;
  field.append(over);
  const line = over.querySelector<SVGPathElement>('mask path')!, dark = over.querySelector<SVGElement>('.dark')!, needle = over.querySelector('image')!, long = line.getTotalLength(), began = performance.now();
  line.style.strokeDasharray = `${long}`;
  const step = () => {
    if (!over.isConnected) return;
    const t = Math.min(1, (performance.now() - began) / SEWS_MS), at = t * t * (3 - 2 * t) * long, { x, y } = line.getPointAtLength(at), { x: ax, y: ay } = line.getPointAtLength(Math.min(long, at + 8));
    line.style.strokeDashoffset = `${long - at}`;
    dark.style.opacity = String(1 - Math.max(0, t - 0.35) / 0.65);
    // In its picture the point is at the bottom left. It leads.
    needle.setAttribute('transform', `translate(${x} ${y}) rotate(${(at < long - 8 ? Math.atan2(ay - y, ax - x) : -Math.PI / 2) * 180 / Math.PI + POINTS}) translate(-26 -74)`);
    if (t < 1) { requestAnimationFrame(step); return; }
    over.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 450, delay: 250, fill: 'forwards' }).finished.then(() => over.remove(), () => over.remove());
  };
  step();
}
/** How far to turn the needle's picture so that its point leads, in degrees. */
const POINTS = 236;

/** Which patches a piece of gear triggers, and by what: "Dash: triggers the Queen Bee". Chains are told step by step instead. */
const triggers = (all: readonly Attached[], id: number, item: ItemId, nameOf: (id: number) => string) => {
  const names = [...new Set(all.filter(a => a.tone === 'sets' && a.to === id && !a.quiet).map(a => nameOf(a.from)))];
  return names.length ? row('sets', startOf(item), `triggers ${names.map((n, i) => `${i ? i === names.length - 1 ? ' and ' : ', ' : ''}the ${n}`).join('')}`) : '';
};
/** What a patch of a chain does where it lies: all steps for one that starts it, and for any other what triggers it, what it does and what comes next. */
const chainLines = (board: Board, id: number, does: Working): string[] => {
  const info = pieceOf(board.pieces[id]!.item)!.chain, chain = info?.starts && chainsOn(board, does).find(c => c.from.includes(id));
  return !info ? [] : chain ? [chainRow(chain, namesAfter(board, id, does))] : chainHere(board, id, does);
};
/** Numbers of a worn weapon that its strip shows for each hit, and all those that are about the left click. */
const IN_STRIP: readonly string[] = ['damage', 'healing'], OF_CLICKS: readonly string[] = [...IN_STRIP, 'jumps', 'speed', 'range', 'steals', 'crits', 'finales', 'opens', 'mirrors', 'brims', 'plates', 'finishes'];
/** What a patch does where it is: the bonus, and then the penalty. What triggers it is left to its green arrow. */
const ORDER: readonly Tone[] = ['gains', 'pays'];
const doesHere = (all: readonly Attached[]) => [...new Set(all.filter(a => a.tone !== 'sets').map(a => (a.onTrigger ? { ...a, effects: a.effects.map(({ when, ...e }) => (when && when !== 'trigger' ? { ...e, when } : e)) } : a)).sort((a, b) => ORDER.indexOf(a.tone) - ORDER.indexOf(b.tone)).flatMap(a => rowsOf(a.tone, ITEMS[a.item].name, a.effects)))];
/** What patches do to one piece of gear: numbers first, then what happens On Hit, and then the Finisher and the rest. Which patch it comes from stands behind it. */
const MOMENTS = [undefined, 'hit', 'finisher'] as readonly unknown[];
const gearLines = (all: readonly Attached[], piece: SlotBuild) => {
  const combo = wearOf(piece.item) === 'weapon' ? numbersOf(piece).deals?.length ?? 0 : 0, place = (a: Attached) => (MOMENTS.indexOf(a.effects[0]?.when) + MOMENTS.length + 1) % (MOMENTS.length + 1);
  // Of a cooldown it shows only how long that is now, which the numbers above and the button below say.
  const waits = !!numbersOf(piece).wait;
  return onceEach(all).sort((a, b) => place(a) - place(b)).map(a => effectLines(a.effects.filter(e => !isWait(e) && !(waits && e.does.k === 'stat' && e.does.stat === 'speed')), { combo, by: ITEMS[a.patch].name })).join('');
};
const CURL = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5L4 10L9 15M4.5 10H14.5A5 5 0 0 1 14.5 20H10" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
/** Takes hold of a whole cloth with all that lies on it: arrows in all four directions on a button at its corner. */
const handle = (cloth: readonly Cell[], [x, y]: readonly [number, number], i: number) => `<g class="handle" data-handle="${i}"><g class="edge">${picks(cloth)}</g><g transform="translate(${x * Q} ${y * Q})"><circle r="26" fill="transparent"/><g class="grip"><circle class="knob" r="16" fill="#ffc93d" stroke="${LINE}" stroke-width="3"/><path d="M0 -9V9M-9 0H9M-3 -6.5L0 -9.5L3 -6.5M-3 6.5L0 9.5L3 6.5M-6.5 -3L-9.5 0L-6.5 3M6.5 -3L9.5 0L6.5 3" fill="none" stroke="#5a3410" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></g></g></g>`;
/** What the line below the field says while the mouse is on a handle. */
const GRABS = 'Drag this to move the cloth with everything on it. To move only some pieces, draw a frame around them.';
/** How long a finger rests on something to pick it, in milliseconds. */
const RESTS = 420;
export const patchwork: StartScreen = app => {
  const { game } = app;
  if (!game.gear) return {};
  const element = document.createElement('div');
  element.className = 'patchwork';
  element.innerHTML = `<div class="pieces"><div class="steps-back"><button type="button" data-back="undo" aria-label="Undo" title="Undo (Ctrl+Z)">${CURL}</button><button type="button" data-back="redo" aria-label="Redo" title="Redo (Ctrl+Y)">${CURL}</button></div>${FIND}${ROLE_ROW}<div class="tray" role="group" aria-label="Pieces in your bag"></div></div>
    <div class="field"><div class="magic" aria-hidden="true"><svg viewBox="-6 -6 ${FIELD * Q + 12} ${FIELD * Q + 12}">${GROUND}</svg>${MOTES}</div><div class="auras" aria-hidden="true"><svg viewBox="-6 -6 ${FIELD * Q + 12} ${FIELD * Q + 12}"></svg></div><svg class="cloths" viewBox="-6 -6 ${FIELD * Q + 12} ${FIELD * Q + 12}" role="group" aria-label="Your patchwork"></svg><div class="frame" hidden></div><p class="foot" role="status" hidden></p></div>
    <div class="told"><div class="now" role="status"></div><div class="does"><button type="button" data-does="turn">Turn</button><button type="button" data-does="over">Turn over</button><button type="button" data-does="off">Take off</button></div></div>
    <div class="sum"></div>${BORDERS}`;
  const part = <E extends Element>(selector: string) => element.querySelector<E & HTMLElement>(selector)!;
  const tray = part('.tray'), svg = element.querySelector<SVGSVGElement>('.cloths')!, glows = element.querySelector<SVGSVGElement>('.auras svg')!, now = part('.now'), foot = part('.foot'), sum = part('.sum'), does = part('.does');
  leadCard(element.querySelector('.roles') ?? tray);
  const drawPicks = pickCard(app, element.querySelector('.roles') ?? tray);
  const ghost = document.createElement('div');
  ghost.id = 'piece'; ghost.hidden = true;
  document.getElementById('hud')!.append(ghost);

  let board: Board = NEW_BOARD, pockets = NEW_BOARD.spaces.length, fights = false, open = false, touch = hands.touch;
  /** What is in hand, by a tap or while it is dragged. grab: which of its squares the pointer has. turned: the person chose its turn themselves. */
  let held: Held | null = null, turn = 0, grab = 0, turned = false, hover: Cell | null = null;
  /** Where exactly the pointer is, in squares, and what was found out for this spot already. */
  let aim: readonly [number, number] | null = null, tries = new Map<string, { tried: Try; worth: number }>(), triedOn: Board | null = null, triedFor: Held | null = null;
  let drag: { id: number; x: number; y: number; moving: boolean; click: Held | null; again: boolean; /** The square of the board that was pressed. */ home?: string | undefined; /** With Shift, or after a finger rested: a tap picks one more. */ adds?: boolean; /** Where a frame began, what was picked before it, and the squares it touches. */ frame?: { from: Cell; had: Cell[]; to: Cell } | undefined } | null = null;
  /** Earlier boards, and those that were taken back. */
  let past: Board[] = [], future: Board[] = [], rests = 0, clicked: { at: string; when: number } | null = null;
  /** Squares where what is in hand would do something, and whether they were worked out for it already. */
  let good: Set<number> | null = null;

  /** How pieces in the list beside the board were turned there. They go onto the board that way. */
  const turns = new Map<ItemId, number>();
  /** Those that were turned over there. */
  const overs = new Set<ItemId>();
  /** What the mouse points at, if F would turn it over, and what the line below the field says otherwise. */
  let flips: ItemId | null = null, said = '';
  /** The mouse is on the handle of a cloth. */
  let grabs = false;
  /** They have put on a patch at some time, so nobody has to show them how. */
  /** The bag and gear that the board was last drawn for. */
  let seen: { bag?: unknown; worn?: unknown } = {};
  let everPlaced = true;
  /** Where the mouse is, so that R and F turn what it points at. Null for a finger. */
  let mouse: { clientX: number; clientY: number } | null = null;
  /** What R turned last. It goes on with that until the mouse moves, also where the piece had to make way and no longer lies under it. */
  let again: { h: Held; pivot: number } | null = null;
  /** Why the last turn didn't work, until the mouse moves on or something else happens. */
  let sorry = '';
  /** What the very first patch does, right after somebody put it on. */
  let praise = '';
  /** The patch that was put on last, while nothing else has been done: if it does nothing, the board says why. */
  let newest: Placed | null = null;
  /** What makes room right now for what is held, and what was just let go. */
  /** How the board was with other gear, see regeared(), and the last one worked out for a piece in hand. */
  let layouts: Layouts = [], regears: { on: Board; item: ItemId; tried: Try | null } | null = null;
  let made: Swap | undefined, dropped: { swap: Swap; placed: Placed | null } | null = null;
  const asItLies = (p: Placed) => `${plainBack(p.item, cellsOf(p))}${art(p)}${side(p)}`;
  const how = new ShowsHow(element);
  /** The boards that were sent and not answered yet. */
  let sent: string[] = [];
  /** The piece that the mouse points at. It and everything that is attached to it, or that it is attached to, stay bright. */
  let pointed: number | null = null;
  /** The whole tooltip of what is on the board, with only what counts there. */
  const cardOf = (item: ItemId, id: number): string | null => {
    const placed = board.pieces[id];
    // One that waits beside the board says what it would add to those that are on it.
    if (placed?.item !== item) { const next = likeOf(item) === 'cloth' ? nextHeart(board, work(board)) : ''; return next ? `<div class="tip-text"><h2>${ITEMS[item].name}</h2><p class="kind"><span><b>${kindLine(item)}</b></span></p>${patchLines(item).replace(likeLine(item), '')}${next}${likeLine(item)}</div>` : null; }
    const named = (o: number) => ITEMS[board.pieces[o]!.item].name, all = attachedOn(board), slot = wornIn(item), why = whyNot(board, id), head = `<h2>${nameHere(board, id, work(board))}</h2><p class="kind"><span><b>${kindLine(item)}</b></span></p>`;
    // How many of its patches are there, as the last of what it always has.
    if (slot) { const core = work(board).cores[slot], room = core?.placed === id && !spotsIn(item) && !TOUCH.on ? `<div><dt>${PATCHES}</dt><dd>${core.used} of ${core.links}</dd></div>` : '', withRoom = (table: string) => (!room ? table : table ? table.replace(/<\/dl>$/, `${room}</dl>`) : `<dl class="stats">${room}</dl>`);
      const piece = buildFrom(board, game.worn).slots[slot]!; const facts = (sumOf(board).slots.find(s => s.slot === slot)?.facts ?? []).filter(f => slot !== 'weapon' || !IN_STRIP.includes(f.sort) || f.changed), more = touchingGear(board, id, work(board)) ?? `${gearLines(all.filter(a => a.to === id && a.tone !== 'sets' && !a.quiet), piece)}${triggers(all, id, item, named)}${chainsOn(board).filter(c => c.by === slot).map(c => chainRow(c)).join('')}`;
      return `<div class="tip-text">${head}${slot === 'weapon' ? weaponText(item, piece, withRoom(numbersTable(facts.filter(f => !OF_CLICKS.includes(f.sort)))), numbersTable(facts.filter(f => OF_CLICKS.includes(f.sort))), more) : `${withRoom(numbersTable(facts))}${effectLines(itemEffects(item, piece))}${more}${partsOf(item)}`}</div>`; }
    // What it does right here. The general text is for patches that do nothing yet, or that have an area.
    const does = work(board), touching = why ? null : touchHere(board, id, does);
    if (touching) return `<div class="tip-text">${head}${touching}</div>`;
    const lines = pieceOf(item)!.chain && !why ? [...chainLines(board, id, does), ...levelsOf(id, does)] : [...(why ? [] : triggeredBy(board, id, does)), ...doesHere(all.filter(a => a.from === id))];
    const area = does.areas.find(a => a.from === id), sewn = pieceOf(item)!.sewn;
    if (area && sewn && 'spread' in sewn) lines.push(row('gains', 'You', `+${Math.round(Math.max(sewn.least, sewn.spread - sewn.near * area.feels.length) * (does.much.get(id) ?? 1))} health`), ...(area.feels.length ? [row('pays', area.feels.length === 1 ? 'Another heart is close' : `${area.feels.length} hearts are close`, `−${Math.min(sewn.spread - sewn.least, sewn.near * area.feels.length)} health`)] : []));
    const { counts } = pieceOf(item)!;
    if (area && counts && !why) lines.push(...(does.healths.get(id) ? [row('gains', 'You', `+${does.healths.get(id)} health`)] : []), aside(`It counts ${area.feels.length} ${nameOfKind(counts.of)}${(TAG_IDS as readonly string[]).includes(counts.of) ? ' Tag' : ''}${area.feels.length === 1 ? '' : 's'} ${whereIn(counts.zone)}.`));
    if (area && pieceOf(item)!.raises) lines.push(...area.feels.map(o => row('gains', named(o), 'counts as a greater one')));
    const sun = why ? undefined : does.areas.find(a => pieceOf(board.pieces[a.from]!.item)!.raises && a.feels.includes(id));
    if (sun) lines.push(aside(`${named(sun.from)}: it counts as a greater one.`));
    lines.push(...shinesOn(board, id, does));
    // An element is told whole, because what its stacks do is what people came to read.
    const turns = elementOf(item);
    if (turns && !why && lines.length) lines.push(effectLines(stateEffects(turns, RATE.bends()).slice(1)));
    for (const [o, by] of does.off) if (by === id && o !== id) lines.push(row('pays', ITEMS[board.pieces[o]!.item].name, 'stops working'));
    const drawn = why ? null : drawsOn(board, id, does);
    if (drawn) lines.push(aside(drawn));
    if (!why && does.likes.has(id)) { if (!lines.length && does.likes.get(id)!.like !== 'cloth') lines.push(patchLines(item).replace(likeLine(item), '')); lines.push(likeHere(board, id, does)); }
    const shone = why ? null : shoneOn(board, id, does);
    if (shone) { if (!lines.length) lines.push(patchLines(item)); lines.push(`<p class="none">${shone}</p>`); }
    if (!why && lines.length) lines.push(...dudLines(board, id, does).map(t => `<p class="none part">${t}</p>`));
    return lines.length || why ? `<div class="tip-text">${head}${why ? `<p class="none why">${why}</p>${patchLines(item)}` : lines.join('')}</div>` : null;
  };
  PICTURE.of = shapeOf;
  INSTEAD.push(item => cardOf(item, wornIn(item) ? board.pieces.findIndex(p => p.item === item) : pointed ?? -1));
  statsWith(() => buildFrom(board, game.worn));
  current = () => board;
  /** For a phone, which has little room. */
  const chosenText = (item: ItemId, from: number) => cardOf(item, from) ?? tipText(item);

  const onBoard = (item: ItemId) => board.pieces.filter(p => p.item === item).length;
  /** Everything in the bag that could still go on the board, and how many of it. */
  const spare = () => listItems(game.bag).flatMap(([item, n]) => { const left = pieceOf(item) ? Math.min(n, mostOf(item)) - onBoard(item) : 0; return left > 0 ? [{ item, left }] : []; })
    .sort((a, b) => rank(a.item) - rank(b.item));
  /** The list beside the board: everything you have that is made for it, also what is on it already. So nothing moves when you put something on. left: how many could still go on. */
  const owned = () => listItems(game.bag).flatMap(([item, n]) => { const on = onBoard(item); return pieceOf(item) && !(PLACES.basics && !on && RESTING.has(item)) ? [{ item, n: Math.max(n, on), on, left: Math.min(n, mostOf(item)) - on }] : []; })
    .sort((a, b) => rank(a.item) - rank(b.item));
  /** Patches in the bag that don't fit on the board, because one of that kind is all it takes. */
  const extra = () => listItems(game.bag).flatMap(([item, n]) => (isPatch(item) && n > mostOf(item) ? [{ item, n: n - mostOf(item) }] : []));
  const rank = (item: ItemId) => { const info = pieceOf(item)!; return wornIn(item) ? 4 : info.charm || info.sewn ? 1 : info.health ? 3 : 2; };
  const settled = (b: Board) => settle(b, game.bag, wornOn(b), pockets);

  /** The board without what is in hand. Another piece for the same slot makes room too. */
  const without = (h: Held): Board => (h.what === 'group' ? { ...board, pieces: board.pieces.filter(p => !inGroup(h.cells, p)) } : h.what !== 'piece' ? { ...board, spaces: board.spaces.filter((_, i) => i !== h.from) }
    : { ...board, pieces: board.pieces.filter((p, i) => i !== h.from && !(wornIn(h.item) && wornIn(p.item) === wornIn(h.item))) });
  /** What comes of letting go of it there, with the square that was grabbed at this spot. */
  function attempt(h: Held, [hx, hy]: Cell, way: number, grabbed: number): Try {
    if (h.what === 'group') {
      const found = placeGroup(board, h.cells, h.at, [hx, hy], way), after = found && settled(found.board);
      // Nothing may get lost only because something was moved.
      if (!found || !after || after.pieces.length < board.pieces.length || after.spaces.length < board.spaces.length) return { board, cells: h.cells, ok: false, placed: null };
      const { moves } = between(board.pieces.filter(p => !inGroup(h.cells, p)), after.pieces.filter(p => !inGroup(found.cells, p)));
      return { board: after, cells: found.cells, ok: true, placed: null, ...(moves.length && { pushes: { board: after, moves, bags: [] } }), group: { what: 'group', cells: found.cells, at: found.pivot } };
    }
    const shape = h.what === 'piece' ? pieceOf(h.item)!.cells : [[0, 0] as const], at = coveredBy(shape, { x: 0, y: 0, turn: way })[grabbed]!, spot: Spot = { x: hx - at[0], y: hy - at[1], turn: way };
    const cells = coveredBy(shape, spot), base = without(h);
    if (h.what === 'piece') {
      const placed: Placed = { item: h.item, ...spot, ...(h.over && { over: true as const }) }, ok = fits(base, placed), pieces = [...base.pieces];
      if (ok) pieces.splice(h.from < 0 ? pieces.length : Math.min(h.from, pieces.length), 0, placed);
      return { board: ok ? settled({ ...base, pieces }) : board, cells, ok, placed };
    }
    if (!pocketsFit(board, cells, pocketsIn(base))) return { board, cells, ok: false, placed: null };
    // A patch of one square goes along with the pocket below it.
    const was = board.spaces[h.from]!, on = (p: Placed) => { const own = cellsOf(p); return own.length === 1 && !pieceOf(p.item)!.free && keyOf(...own[0]!) === keyOf(...was); };
    const pieces = board.pieces.map(p => (on(p) ? { ...p, x: cells[0]![0], y: cells[0]![1] } : p));
    const spaces = board.spaces.map((s, i) => (i === h.from ? cells[0]! : s));
    return { board: settled({ spaces, pieces }), cells, ok: true, placed: null };
  }
  /** The same for a patch that is dragged to where a pocket is missing: its own comes along. Null where that can't be, or where it needs none. */
  function carried(h: Held, [hx, hy]: Cell, way: number, grabbed: number): Try | null {
    if (h.what !== 'piece' || h.from < 0 || pieceOf(h.item)!.free) return null;
    const [dx, dy] = coveredBy(pieceOf(h.item)!.cells, { x: 0, y: 0, turn: way })[grabbed]!, placed: Placed = { item: h.item, x: hx - dx, y: hy - dy, turn: way, ...(h.over && { over: true as const }) };
    const base = without(h), spaces = withPockets(base, board.pieces[h.from]!, placed);
    if (!spaces) return null;
    const pieces = [...base.pieces]; pieces.splice(h.from, 0, placed);
    const after = settled({ spaces, pieces });
    return after.pieces.length === board.pieces.length && after.spaces.length === board.spaces.length ? { board: after, cells: cellsOf(placed), ok: true, placed, carries: true } : null;
  }
  /** In the turn that does the most there, unless the person turned it themselves. */
  function carrying(h: Held, at: Cell, grabbed: number): Try | null {
    let found: Try | null = null, most = -Infinity;
    for (let t = 0; t < (turned || h.what === 'piece' && isEven(h.item) ? 1 : 4); t++) { const tried = carried(h, at, turn + t & 3, grabbed), much = tried ? working(tried.board) : 0; if (tried && much > most) { found = tried; most = much; } }
    return found;
  }
  /** How much works there. What a patch hurts counts against it, except where it can't do without. */
  const working = (b: Board) => {
    const { arrows, areas, off, likes } = work(b), sharp = (a: Shown) => { const { sewn, shades } = pieceOf(b.pieces[a.from]!.item)!; return a.back === 'pays' && (!!shades || !!sewn && 'push' in sewn); };
    return arrows.reduce((n, a) => n + (a.state !== 'on' ? 0 : sharp(a) ? -0.5 : 1), 0) + areas.reduce((n, a) => n + (zoneOf(b.pieces[a.from]!.item) ? a.feels.length : -a.feels.length), 0) + [...likes.values()].reduce((n, l) => n + l.adds + (l.health ?? 0) / 28, 0) - off.size;
  };
  /** Lets what is in hand change places with what lies there: with as little as possible back in the bag, and best by the square that was grabbed. */
  function swap(h: Held, at: Cell): Try | null {
    if (h.what !== 'piece') return null;
    const gone = new Set(board.pieces.flatMap((p, i) => (i !== h.from && wornIn(h.item) && wornIn(p.item) === wornIn(h.item) ? [i] : [])));
    let found: Try | null = null, most = -Infinity;
    for (let t = 0; t < 4; t++) for (let g = 0; g < pieceOf(h.item)!.cells.length; g++) {
      if (t && turned) continue;
      const way = turn + t & 3, [dx, dy] = coveredBy(pieceOf(h.item)!.cells, { x: 0, y: 0, turn: way })[g]!, placed: Placed = { item: h.item, x: at[0] - dx, y: at[1] - dy, turn: way, ...(h.over && { over: true as const }) };
      const swaps = swapped(board, placed, h.from, gone, working);
      if (!swaps) continue;
      const after = settled(swaps.board), much = working(after) + (t ? 0 : 0.25) + (g === grab ? 50 : 0) - swaps.bags.length * 100;
      if (much > most && after.pieces.length === swaps.board.pieces.length && after.spaces.length === board.spaces.length) { most = much; found = { board: after, cells: cellsOf(placed), ok: true, placed, swap: swaps }; }
    }
    return found;
  }
  /** Gear from the list, right over what is worn in its slot, takes its place. The patchwork around it stays as whole as it can, as when it is put on anywhere else. */
  function regear(h: Held, at: Cell): Try | null {
    const slot = h.what === 'piece' && h.from < 0 && !turned ? wornIn(h.item) : null, old = slot && board.pieces.find(p => wornIn(p.item) === slot);
    if (h.what !== 'piece' || !old || !cellsOf(old).some(c => c[0] === at[0] && c[1] === at[1])) return null;
    if (regears?.on === board && regears.item === h.item) return regears.tried;
    const pieces = [...board.pieces.filter(p => p !== old), { ...old, item: h.item }], after = settled(regeared(board, layouts, wornOn({ ...board, pieces })).board), placed = after.pieces.find(p => p.item === h.item), { moves, bags } = between(board.pieces.filter(p => isPatch(p.item)), after.pieces.filter(p => isPatch(p.item)));
    regears = { on: board, item: h.item, tried: placed ? { board: after, cells: cellsOf(placed), ok: true, placed, ...((moves.length || bags.length) && { pushes: { board: after, moves, bags } }) } : null };
    return regears.tried;
  }
  /** What the swap does, in words. */
  const swapText = ({ moves, bags }: Swap, h: Held) => {
    const names = (all: readonly Placed[]) => all.map(p => ITEMS[p.item].name).join(' and '), away = bags.length ? `${names(bags)} ${bags.length > 1 ? 'go' : 'goes'} back to your patches` : '';
    if (!moves.length) return `Let go: ${away}`;
    return `Let go ${'from' in h && h.from < 0 ? `to move ${names(moves.map(m => m.from))} over` : `to swap with ${names(moves.map(m => m.from))}`}${away && `. ${away}`}`;
  };
  /** What comes of letting go there: where there is no room, it changes places with what is in the way. */
  function best(h: Held, at: Cell): Try {
    const key = `${at.join()} ${aim?.join()} ${turn} ${turned} ${grab}`;
    // On the square where it was picked up it stays, so that nothing jumps away the moment it is lifted.
    if (lately?.on !== board || lately.h !== h || lately.key !== key) lately = { on: board, h, key, is: drag?.moving && !turned && at.join() === drag.home ? attempt(h, at, turn, grab) : works(h, at) };
    return lately.is;
  }
  /** The last one, because every step asks twice: whether anything changed, and to draw it. */
  let lately: { on: Board; h: Held; key: string; is: Try } | null = null;
  function works(h: Held, at: Cell): Try {
    const other = regear(h, at);
    if (other) return other;
    const fit = fitting(h, at), plain = fit.ok ? fit : carrying(h, at, grab) ?? fit, near = snapped(h, at, plain);
    if (plain.ok) return near ?? plain;
    // Right on something, they change places. Closer to its edge, a free spot beside it comes first.
    const clearly = !near || Math.max(...at.map((n, i) => Math.abs(aim![i]! - n - 0.5))) < SNAP.over;
    const other_ = (clearly ? swap(h, at) : null) ?? near;
    if (other_) return other_;
    // By another of its squares it may still fit, such as a long one close to the edge.
    if (h.what === 'piece') for (let g = 0; g < pieceOf(h.item)!.cells.length; g++) { const tried = g === grab ? null : carrying(h, at, g); if (tried) return tried; }
    return plain;
  }
  /** How much works, and for what only passes energy on, how much of that. A pocket counts where it is of use. */
  const worthOf = (h: Held, { board: b, cells }: Try) => (h.what === 'space' ? +(good ??= lights(h)).has(keyOf(...cells[0]!)) : working(b) + (h.what === 'piece' && pieceOf(h.item)!.conducts ? work(b).flows.filter(f => [f.from, f.to].some(i => b.pieces[i]!.item === h.item && cellsOf(b.pieces[i]!).some(c => cells.some(o => keyOf(...o) === keyOf(...c))))).length : 0));
  /** The clearly best free spot close to the pointer, or null. */
  function snapped(h: Held, at: Cell, plain: Try): Try | null {
    if (!aim || !SNAP.pull) return null;
    if (triedOn !== board || triedFor !== h) { tries = new Map(); triedOn = board; triedFor = h; }
    const look = (c: Cell, t: number, g: number) => { const key = `${c.join()} ${t} ${g}`; let known = tries.get(key); if (!known) { const tried = attempt(h, c, t, g); tries.set(key, known = { tried, worth: tried.ok ? worthOf(h, tried) : 0 }); } return known; };
    const lies = (cells: readonly Cell[]) => cells.map(c => keyOf(...c)).sort((a, b) => a - b).join(), old = h.what === 'piece' && h.from >= 0 ? lies(cellsOf(board.pieces[h.from]!)) : h.what === 'group' ? lies(h.cells) : '';
    const ways = turned || h.what === 'space' || h.what === 'group' || (h.what === 'piece' && isEven(h.item)) ? [turn] : [0, 1, 2, 3], squares = h.what === 'piece' && !plain.ok ? pieceOf(h.item)!.cells.map((_, i) => i) : [grab], spots: Near<Try>[] = [], wide = Math.ceil(SNAP.pull);
    const others = h.what === 'group' ? JSON.stringify(board.pieces.filter(p => !inGroup(h.cells, p))) : '';
    for (let y = at[1] - wide; y <= at[1] + wide; y++) for (let x = at[0] - wide; x <= at[0] + wide; x++) {
      const away = Math.hypot(x + 0.5 - aim[0], y + 0.5 - aim[1]);
      if (away > SNAP.pull || x < 0 || y < 0 || x >= FIELD || y >= FIELD) continue;
      for (const t of ways) for (const g of squares) {
        const far = away + (t === turn ? 0 : OTHERWISE) + (g === grab ? 0 : OTHERWISE), { tried, worth } = look([x, y], t, g);
        // It is never pulled back to where it came from, and a group is never pulled to where something would have to make way.
        if (!tried.ok || lies(tried.cells) === old || (h.what === 'group' && JSON.stringify(tried.board.pieces.filter(p => !inGroup(tried.cells, p))) !== others)) continue;
        spots.push({ cells: tried.cells, far, worth, is: tried });
      }
    }
    return mostLogical(spots, plain.ok ? worthOf(h, plain) : null);
  }
  /** In the turn that connects the most there, unless the person turned it themselves. */
  function fitting(h: Held, at: Cell): Try {
    const asIs = attempt(h, at, turn, grab);
    if (turned && !asIs.ok && h.what === 'piece') for (let g = 0; g < pieceOf(h.item)!.cells.length; g++) { const other = attempt(h, at, turn, g); if (other.ok) return other; }
    if (turned || (h.what === 'piece' && isEven(h.item)) || h.what === 'space' || h.what === 'group') return asIs;
    let most = asIs.ok ? working(asIs.board) : -1, found = asIs;
    if (h.what === 'piece') for (let t = 0; t < 4; t++) if (t !== turn) { const other = attempt(h, at, t, grab), score = other.ok ? working(other.board) : -1; if (score > most) { most = score; found = other; } }
    // Where it doesn't fit by the square that was grabbed, it may by another one.
    if (!found.ok && h.what === 'piece') for (let t = 0; t < 4; t++) for (let g = 0; g < pieceOf(h.item)!.cells.length; g++) { const other = attempt(h, at, (turn + t) % 4, g); if (other.ok) return other; }
    return found;
  }
  /** Lights up where it would do something: for a charm where its arrow helps, for a pocket the squares beside what you wear. */
  function lights(h: Held): Set<number> {
    const squares = new Set<number>(), liked = new Set<number>(), all = Array.from({ length: FIELD * FIELD }, (_, i): Cell => [i % FIELD, Math.floor(i / FIELD)]);
    if (h.what === 'piece') {
      const info = pieceOf(h.item)!, base = working(settled(without(h)));
      if (info.links) return squares;
      for (const at of all) for (let t = 0; t < 4; t++) { if (t && isEven(h.item)) break; const fit = attempt(h, at, t, 0), a = fit.ok ? fit : carried(h, at, t, 0) ?? fit; if (a.ok && (info.conducts ? work(a.board).flows.some(f => a.board.pieces[f.to]!.item === h.item && cellsOf(a.board.pieces[f.to]!).some(c => keyOf(...c) === keyOf(...at))) : info.arrows.length || zoneOf(h.item) || drawOf(h.item) ? working(a.board) > base : true)) { const pleased = PLACES.on !== 'off' && !info.arrows.length && a.placed && isPleased(work(a.board).likes.get(a.board.pieces.findIndex(p => p.item === h.item && p.x === a.placed!.x && p.y === a.placed!.y))); for (const c of a.cells) { squares.add(keyOf(...c)); if (pleased) liked.add(keyOf(...c)); } } }
      // What works anywhere shows where it works better.
      return liked.size ? liked : squares;
    }
    const worn = new Set(board.pieces.filter(p => pieceOf(p.item)!.links).flatMap(cellsOf).map(c => keyOf(...c)));
    if (h.what === 'space') for (const [x, y] of all) if (attempt(h, [x, y], 0, 0).ok && WAYS.some(([dx, dy]) => x + dx >= 0 && x + dx < FIELD && worn.has(keyOf(x + dx, y + dy)))) squares.add(keyOf(x, y));
    return squares;
  }

  /** The squares that have room for what is in hand. Null for a group, which makes room for itself. */
  function roomFor(h: Held): Set<number> | null {
    const way = turned ? turn : -1;
    if (rooms?.on !== board || rooms.h !== h || rooms.way !== way) rooms = { on: board, h, way, is: roomOf(h) };
    return rooms.is;
  }
  let rooms: { on: Board; h: Held; way: number; is: Set<number> | null } | null = null;
  function roomOf(h: Held): Set<number> | null {
    const base = without(h), ways = turned ? [turn] : [0, 1, 2, 3];
    if (h.what === 'group') return null;
    // A patch of the board can go almost anywhere, with its pocket. Only where it would do something is worth showing then.
    if (h.what === 'piece') return new Set([...roomForPiece(base, h.item, ways), ...h.from >= 0 && !pieceOf(h.item)!.free ? good ??= lights(h) : []]);
    return roomForPocket(board, pocketsIn(base));
  }
  const reasonOf = (h: Held, cells: readonly Cell[]) => (h.what === 'group' ? 'No room for all of it here' : whyNoRoom(without(h), h.what === 'piece' ? h.item : null, cells, h.what === 'piece' && h.from >= 0));
  /** The first patch that somebody has, and where it does the most. Null once they have ever put one on, which the world remembers. */
  function firstPatch(): { item: ItemId; at: Cell; turn: number } | null {
    if (everPlaced || fights || board.pieces.some(p => isPatch(p.item))) return null;
    for (const { item } of spare()) if (isPatch(item)) {
      const h: Held = { what: 'piece', item, from: -1, over: false };
      let most = 0, found: { item: ItemId; at: Cell; turn: number } | null = null;
      for (const k of roomForPiece(board, item, [0, 1, 2, 3])) for (let t = 0; t < 4; t++) { const at: Cell = [k % FIELD, Math.floor(k / FIELD)], tried = attempt(h, at, t, 0), much = tried.ok ? working(tried.board) : 0; if (much > most) { most = much; found = { item, at, turn: t }; } }
      if (found) return found;
    }
    return null;
  }

  // ---- the pocket of a new level (ui/level-up.ts) ----
  /** The one that came last, and the one that shines on the page until there is a patch on it. */
  let came: Cell | null = null, latest: Cell | null = null, heardOf = false;
  const hasPocket = (c: Cell) => pocketsIn(board).has(keyOf(...c));
  /** Cut to what is on it, with a little room around. */
  function first(patch: ItemId): string | null {
    const on = board.pieces.find(p => p.item === patch), hand = board.pieces.find(p => wornIn(p.item) === 'weapon');
    if (!on || !hand) return null;
    const all = [...board.spaces, ...cellsOf(hand), ...cellsOf(on)], xs = all.map(c => c[0]), ys = all.map(c => c[1]), left = Math.min(...xs), top = Math.min(...ys), wide = Math.max(...xs) - left + 1, tall = Math.max(...ys) - top + 1, m = 34;
    const x = left * Q - m, y = top * Q - m, w = wide * Q + 2 * m, h = tall * Q + 2 * m, piece = (p: Placed) => `${plainBack(p.item, cellsOf(p))}${art(p)}`;
    return `<svg viewBox="${x - 6} ${y - 6} ${w + 12} ${h + 12}" aria-hidden="true"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="30" fill="#4b478c" stroke="${INK}" stroke-width="7"/><rect x="${x + 11}" y="${y + 11}" width="${w - 22}" height="${h - 22}" rx="21" fill="none" stroke="#ffdf9a" stroke-width="3.4" stroke-dasharray="10 8" stroke-linecap="round"/>`
      + `${linen(board.spaces)}${piece(hand)}<g class="comes-on">${piece(on)}</g><path class="lit-edge" pathLength="100" d="${around(cellsOf(on), Q, 0, 14)}"/></svg>`;
  }
  function small(level: number): string | null {
    const at = came;
    if (!at || !hasPocket(at) || pockets < Math.min(MOST_POCKETS, 1 + level)) return null;
    const all = [...board.spaces, ...board.pieces.flatMap(cellsOf)], xs = all.map(c => c[0]), ys = all.map(c => c[1]), left = Math.min(...xs), top = Math.min(...ys), wide = Math.max(...xs) - left + 1, tall = Math.max(...ys) - top + 1, m = 34;
    const x = left * Q - m, y = top * Q - m, w = wide * Q + 2 * m, h = tall * Q + 2 * m, edge = around([at], Q, 0, 14);
    const pieces = board.pieces.filter(p => !isWire(p.item)).map(p => `${plainBack(p.item, cellsOf(p))}${art(p)}`).join('');
    return `<svg viewBox="${x - 6} ${y - 6} ${w + 12} ${h + 12}" aria-hidden="true"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="30" fill="#4b478c" stroke="${INK}" stroke-width="7"/><rect x="${x + 11}" y="${y + 11}" width="${w - 22}" height="${h - 22}" rx="21" fill="none" stroke="#ffdf9a" stroke-width="3.4" stroke-dasharray="10 8" stroke-linecap="round"/>`
      + `${linen(board.spaces.filter(c => keyOf(...c) !== keyOf(...at)))}<path class="to-come" d="${edge}" fill="none" stroke="#a2f3e0" stroke-width="3" stroke-dasharray="7 7"/><g class="comes-on">${linen([at])}</g>${pieces}<path class="lit-edge" pathLength="100" d="${edge}"/></svg>`;
  }
  /** What a pendant is for, until somebody has ever connected a patch that needs its energy, which the world remembers. pendant: its squares. patch: the one to put beside it, and what lies there then. Null patch: they have none to put there. swap: what makes room for it, only where nothing else works. move: where the pendant goes first, because no pocket beside it is free but another one is. */
  interface Goes { item: ItemId; at: Cell; turn: number; cells: readonly Cell[] }
  interface Energizes { pendant: readonly Cell[]; patch: Goes & { swap?: Swap } | null; move?: Goes & { free: boolean } }
  let energized: { on: Board; owns: string; is: Energizes | null } | null = null;
  function energizes(): Energizes | null {
    const first = SPIRIT.on && !fights ? spiritOf(game).first : null;
    if (!first || first.linked || firstPatch()) return null;
    const has = held && energized?.on === board ? null : spare().filter(({ item }) => isPatch(item) && drawOf(item)).map(({ item }) => item), owns = has?.join() ?? energized!.owns;
    if (energized?.on !== board || energized.owns !== owns) energized = { on: board, owns, is: energizesNow(has!) };
    return energized.is;
  }
  function energizesNow(has: readonly ItemId[]): Energizes | null {
    const { cores, flows } = work(board), id = cores.pendant?.placed, worn = id === undefined ? undefined : board.pieces[id];
    if (!worn || !energyIn(worn.item) || flows.some(f => f.draws)) return null;
    const pendant = cellsOf(worn), beside = pendant.flatMap(([x, y]) => WAYS.map(([dx, dy]): Cell => [x + dx, y + dy])).filter(c => inField(c) && !pendant.some(p => keyOf(...p) === keyOf(...c)));
    /** How much works on a board where this patch gets energy and does something, or null. */
    const muchOn = (b: Board, at: number) => { const does = work(b); return does.flows.some(f => f.to === at && f.draws) && !whyNot(b, at, does) ? working(b) : null; };
    // Those that came with the pendant first.
    const items = [...has].sort((a, b) => +(WITH_PENDANT as readonly ItemId[]).includes(b) - +(WITH_PENDANT as readonly ItemId[]).includes(a));
    const beside_ = (item: ItemId, swaps: boolean): Energizes['patch'] => {
      const h: Held = { what: 'piece', item, from: -1, over: false };
      let most = -Infinity, patch: Energizes['patch'] = null;
      for (const at of beside) for (const tried of swaps ? [swap(h, at)] : [0, 1, 2, 3].map(t => attempt(h, at, t, 0))) {
        if (!tried?.ok || !tried.placed) continue;
        const { placed, board: after } = tried, much = muchOn(after, after.pieces.findIndex(p => p.item === item && p.x === placed.x && p.y === placed.y));
        if (much !== null && much - (tried.swap?.bags.length ?? 0) * 100 > most) { most = much - (tried.swap?.bags.length ?? 0) * 100; patch = { item, at: tried.cells[0]!, turn: placed.turn, cells: tried.cells, ...(tried.swap && { swap: tried.swap }) }; }
      }
      return patch;
    };
    /** Where the pendant would touch a pocket that this patch fits in. off: a patch that would make way for it, or -1 for free pockets only. */
    const moved = (item: ItemId, off: number): { much: number; to: Goes } | null => {
      const pieces = board.pieces.filter((_, i) => i !== id && i !== off), base = { ...board, pieces };
      let found: { much: number; to: Goes } | null = null;
      for (const k of roomForPiece(base, item, [0])) for (let turn = 0; turn < 4; turn++) {
        const patch: Placed = { item, x: k % FIELD, y: Math.floor(k / FIELD), turn };
        if (!fits(base, patch)) continue;
        const full = { ...base, pieces: [...pieces, patch] };
        for (const [x, y] of cellsOf(patch)) for (const [dx, dy] of WAYS) {
          const placed: Placed = { ...worn, x: x + dx, y: y + dy };
          if (!fits(full, placed)) continue;
          // As close to where it lies as it can stay.
          const much = muchOn({ ...full, pieces: [...full.pieces, placed] }, pieces.length), score = much === null ? -Infinity : much - Math.hypot(placed.x - worn.x, placed.y - worn.y) / 100;
          if (score > (found?.much ?? -Infinity)) { const cells = cellsOf(placed); found = { much: score, to: { item: worn.item, at: cells[0]!, turn: worn.turn, cells } }; }
        }
      }
      return found;
    };
    // Nobody should wonder whether they lose a patch, so a free pocket comes first, also where the pendant has to move for it.
    for (const item of items) { const patch = beside_(item, false); if (patch) return { pendant, patch }; }
    for (const item of items) { const to = moved(item, -1)?.to; if (to) return { pendant, patch: null, move: { ...to, free: true } }; }
    for (const item of items) { const patch = beside_(item, true); if (patch) return { pendant, patch }; }
    for (const item of items) { const best = board.pieces.flatMap((p, i) => (isPatch(p.item) ? moved(item, i) ?? [] : [])).sort((a, b) => b.much - a.much)[0]; if (best) return { pendant, patch: null, move: { ...best.to, free: false } }; }
    return { pendant, patch: null };
  }

  // ---- drawing ----
  /** The line below the field. While nothing is in hand, it says what F does to the patch that the mouse is on. */
  function tell() {
    const line = about?.line && !held && !fights ? about.line : grabs && !held && !fights ? GRABS : flips && !held && !fights && !sorry ? `F turns the ${ITEMS[flips].name} over.` : said;
    if (now.innerHTML !== line) now.innerHTML = line;
  }
  let linked: [number, number][] = [];
  /** Each patch that does nothing because of something else on the board, with that. */
  let blamed: [number, number][] = [];
  /** With the mouse a click on a piece only keeps its tooltip open. It moves by dragging. */
  /** Letting go there would change nothing: it is back where it was. */
  const isHome = (h: Held, { ok, placed, cells }: Try): boolean => {
    if (!ok || !('from' in h ? h.from >= 0 : true)) return false;
    if (h.what === 'piece') { const was = board.pieces[h.from]!; return placed!.x === was.x && placed!.y === was.y && placed!.turn === was.turn && !!was.over === h.over; }
    return h.what === 'space' ? keyOf(...cells[0]!) === keyOf(...board.spaces[h.from]!) : turn % 4 === 0 && cells.every((c, i) => keyOf(...c) === keyOf(...h.cells[i]!));
  };
  const reads = (h: Held | null): boolean => h?.what === 'piece' && h.from >= 0 && !touch && !drag?.moving;
  /** What the mouse points at in the list, if some of it is on the board: that shines there. */
  let finds: ItemId | null = null;
  /** What a line beside the board is about, while the mouse is on it. */
  let about: { on: number[]; line: string } | null = null;
  /** What each patch does to its pieces, for the color of their light: a penalty is red, and what sets something off is teal, as their arrows. */
  let tones: Attached[] = [];
  function light() {
    const id = pointed, found = about ? about.on : finds && !held ? board.pieces.flatMap((p, i) => (p.item === finds ? [i] : [])) : [], on = new Set(found.length ? found : id === null ? [] : linked.filter(l => l.includes(id)).flat()), one = on.size > 1 || !!found.length;
    // Teal is what triggers the patch under the mouse, and gold what it passes on to.
    const before = new Set(id === null || held ? [] : patchesBefore(work(board), id));
    const toneOf = (other: number) => { if (id !== null && !found.length && blamed.some(([a, b]) => (a === id && b === other) || (b === id && a === other))) return 'pays'; if (id !== null && !found.length && before.has(other)) return 'sets'; const all = found.length || id === null ? [] : tones.filter(a => (a.from === id && a.to === other) || (a.to === id && a.from === other)).map(a => a.tone); return all.includes('gains') || !all.length ? '' : all[0]!; };
    svg.classList.toggle('links', one);
    svg.querySelectorAll<HTMLElement>('.area').forEach(a => a.classList.toggle('on', Number(a.dataset.area) === id));
    // As classes and not as :has() in the styles, with which the browser looks at the whole page again after every change.
    svg.classList.toggle('one-area', svg.querySelector('.area.on') !== null); svg.classList.toggle('tells-one', svg.querySelector('.asked') !== null);
    svg.querySelectorAll<HTMLElement>('.piece').forEach(p => { const n = Number(p.dataset.piece), tone = one && on.has(n) ? toneOf(n) : ''; p.classList.toggle('linked', one && on.has(n)); p.classList.toggle('pays', tone === 'pays'); p.classList.toggle('sets', tone === 'sets'); });
    // The arrows of the patch that is pointed at move, so that it shows what each of them reaches, and so do those that reach it. What they give stands in the tooltip and below the board: words on the board covered it.
    svg.querySelectorAll<HTMLElement>('.arrow').forEach(a => a.classList.toggle('goes', !found.length && id !== null && (Number(a.dataset.arrow) === id || a.dataset.to === String(id))));
    // A seam steps back with its pieces.
    svg.querySelectorAll<HTMLElement>('.seam').forEach(s => s.classList.toggle('back', one && !s.dataset.seam!.split(' ').every(n => on.has(Number(n)))));
    // A line of the panel also shows which gear there it is about.
    const lists = (e: HTMLElement) => about ? e.classList.contains('worn') && about.on.includes(Number(e.dataset.to)) : id !== null && (e.dataset.from?.split(' ').includes(String(id)) || e.dataset.to === String(id));
    sum.querySelectorAll<HTMLElement>('[data-from]').forEach(e => e.classList.toggle('linked', lists(e)));
  }
  /** How tall each card on the right was when the drag began. */
  let tallest: number[] = [];
  /** Whether next steps are only numbers, because all of the panel wouldn't fit without scrolling. */
  let brief = false, fitted = '', opened = false;
  /** Looks whether everything fits. Not while something is held, so that nothing jumps then, and otherwise only after the picture with the change is there: the browser has to place the whole panel for it, and nobody should wait for that. */
  let fitting_ = 0, newestCards: ((short: boolean) => string) | null = null;
  function makeFit(cards: (short: boolean) => string) {
    newestCards = cards;
    if (held || fitting_) return;
    if (!fitted || opened) { fitNow(); return; }
    fitting_ = requestAnimationFrame(() => setTimeout(() => { fitting_ = 0; if (open && !held && fitNow()) light(); }));
  }
  /** Returns whether it drew the panel again. */
  function fitNow(): boolean {
    const cards = newestCards!, all = cards(false), key = `${widths.key()} ${all}`; let wrote = false;
    if (!sum.clientHeight) return false;
    const anew = opened; opened = false;
    // Opened again with nothing changed: everything is still as it fitted then. Trying it out again took up to 0.2 seconds.
    if (key === fitted) return false;
    if (anew) widths.begin();
    fitted = key;
    widths.settle(short => { brief = short; const html = short ? cards(true) : all; if (html !== drawnSum) { sum.innerHTML = drawnSum = html; wrote = true; } }, board.pieces.length, all.length, brief);
    return wrote;
  }
  const widths = widthsOf(element, () => { fitted = ''; if (open) draw(); }, () => open && !held);
  /** What is looked for in the list. */
  let search = '';
  const find = part<HTMLInputElement>('.finds input');
  /** Whose patches the list shows. The search looks through everything, so each of the two ends the other. */
  let role: Role | null = null;
  const roles = part('.roles');
  find.addEventListener('input', () => { search = find.value; role = null; tray.scrollTop = tray.scrollLeft = 0; draw(); });
  roles.addEventListener('click', e => { const of = (e.target as Element).closest<HTMLElement>('[data-role]')?.dataset.role as Role | undefined; if (!of) return; role = role === of ? null : of; search = find.value = ''; tray.scrollTop = tray.scrollLeft = 0; draw(); });
  // In some windows the list is a strip that scrolls sideways.
  new ResizeObserver(() => { tray.classList.toggle('strip', getComputedStyle(tray).display === 'flex'); }).observe(tray);
  for (const tag of TAG_IDS) MORE_TIPS.set(`steps-${tag}`, () => stepsTip(gainsOf(board).tags.find(t => t.tag === tag)));
  /** You have a needle now and haven't seen the board yet. */
  let begins = false;
  const field = part('.field');
  /** What you wore when you last saw the patchwork. The copy of anything newer appears while you watch. */
  let copied: Set<ItemId> | null = null;
  function greet() {
    const worn = board.pieces.filter(p => !isPatch(p.item)), before = copied;
    copied = new Set(worn.map(p => p.item));
    if (!before || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    for (const p of worn) {
      if (before.has(p.item) || held?.what === 'piece' && held.item === p.item) continue;
      const over = document.createElement('div');
      over.className = 'appears';
      over.innerHTML = `<svg viewBox="-6 -6 ${FIELD * Q + 12} ${FIELD * Q + 12}" aria-hidden="true">${appears(cellsOf(p))}</svg>`;
      field.append(over); setTimeout(() => over.remove(), 1700);
      svg.querySelector(`[data-piece="${board.pieces.indexOf(p)}"]`)?.animate([{ opacity: 0 }, { opacity: 1 }], 800);
    }
  }
  /** The cloths that have a handle, in the order of their handles. */
  let grips: Cell[][] = [];
  let drawnLights = '', drawnSum = '';
  // The pulse goes on where it was, although a new square begins its own.
  const cloth = drawnIn(svg, node => { if (node.classList.contains('rooms')) (node as SVGElement).style.setProperty('--since', `${-(performance.now() % TINT.beat)}ms`); }), list = drawnIn(tray);
  /** What lies above the pieces. It is a drawing of its own, so that only what changed in it is drawn again. */
  let above: { on: Element; is: ReturnType<typeof drawnIn> } | null = null;
  /** The pictures in the list, which only change when somebody turns one, or when the battery on the board has another element. */
  const pictures = new Map<string, string>(), pictureOf = (item: ItemId) => { const key = `${SPOTS.on} ${PLACES.on} ${JOINS.as} ${item} ${turns.get(item)} ${overs.has(item)} ${isCell(item) || isSip(item) || isWire(item) || isLooped(item) ? energy : ''}`; let is = pictures.get(key); if (is === undefined) pictures.set(key, is = alone(item, turns.get(item), overs.has(item), 1.25)); return is; };
  /** A swap moved pieces about in the drawing, so it has to be drawn anew. That happens once they have landed, so that the next drag doesn't wait for it. */
  let moved = false, tidies = 0;
  /** Writes the numbers beside the board, if that hasn't happened yet for the last drawing. Returns whether anything changed. */
  let numbers: (() => boolean) | null = null, numbersSoon = 0, wasMoving = false;
  function tellNumbers(): boolean { const tells = numbers; numbers = null; numbersSoon = 0; return !!tells && open && tells(); }
  function draw() {
    // What it was about may lie somewhere else now.
    if (held) about = null;
    const sewn = board.pieces.some(p => isPatch(p.item));
    hearBoard(game, board);
    if (sewn) everPlaced = true;
    if (!open) return;
    if (latest && (board.pieces.some(p => cellsOf(p).some(c => keyOf(...c) === keyOf(...latest!))) || !hasPocket(latest))) latest = null;
    const h = held, preview = h && hover && !fights ? best(h, hover) : null, shown = preview?.ok ? preview.board : board, does_ = work(shown);
    const moving = !!drag?.moving, home = moving && !!preview && isHome(h!, preview);
    good ??= h ? lights(h) : new Set();
    const first = firstPatch(), lesson = energizes(), shows = first ?? lesson?.patch ?? lesson?.move, filled = new Set(board.pieces.flatMap(cellsOf).map(c => keyOf(...c))), empties = board.spaces.filter(c => !filled.has(keyOf(...c))).length;
    const button = (x: number, y: number, used: boolean) => `<g transform="translate(${x} ${y})"><circle r="5.6" fill="${used ? '#ffc93d' : '#fbf3dc'}" stroke="${LINE}" stroke-width="2"/>${used ? `<path d="M-1.7 1.7L1.7 -1.7" stroke="#8a4b1c" stroke-width="2.4" stroke-linecap="round"/>` : `<circle r="1.5" fill="#cdbb95"/>`}</g>`;
    // Dots only where nothing says better what has room: on the open field they looked like places for patches.
    const grid = h?.what !== 'group' ? '' : Array.from({ length: FIELD * FIELD }, (_, i) => `<circle cx="${(i % FIELD + 0.5) * Q}" cy="${(Math.floor(i / FIELD) + 0.5) * Q}" r="2.6" fill="#a7a2e6"/>`).join('');
    const room = h && !reads(h) && roomFor(h);
    const spaces = `<g class="linen">${linen(shown.spaces)}</g>`, places = room ? `<g class="rooms">${tints(room, good, pocketsIn(shown), h.what === 'piece' && h.from < 0 && !!first)}</g>` : '';
    const lies = new Map(shown.pieces.flatMap((p, id) => cellsOf(p).map((c): [number, number] => [keyOf(...c), id])));
    const joins = loopsOf(shown.pieces, does_, good!, c => lies.get(keyOf(...c)));
    const pips = (id: number) => { if (TOUCH.on || joins.has.has(id)) return ''; const core = Object.values(does_.cores).find(c => c.placed === id); if (!core) return ''; const cells = cellsOf(shown.pieces[id]!), [x, y] = cells.reduce((a, c) => (c[1] > a[1] || (c[1] === a[1] && c[0] > a[0]) ? c : a)); return Array.from({ length: core.links }, (_, i) => button((x + 1) * Q - 14 - i % 4 * 12, (y + 1) * Q - 13 - Math.floor(i / 4) * 12, i >= core.links - core.used)).join(''); };
    /** What a patch helps, for the color of its thread. */
    const helps = (p: Placed, id: number, steps = 0): Helps => { const to = does_.arrows.find(a => a.from === id && !a.back && a.state === 'on' && a.to !== null)?.to; return to != null ? wornIn(shown.pieces[to]!.item) ?? (steps < 9 ? helps(shown.pieces[to]!, to, steps + 1) : null) : pieceOf(p.item)!.health || (pieceOf(p.item)!.sewn && !pieceOf(p.item)!.arrows.length) || pieceOf(p.item)!.grows || pieceOf(p.item)!.guards || ['bursts', 'echoes'].includes(pieceOf(p.item)!.chain?.does ?? '') ? 'you' : null; };
    /** The piece that an arrow touches, which passes it on when it isn't gear. */
    const next = ({ x, y, way }: Shown) => { const [dx, dy] = WAYS[way]!; return shown.pieces.find(p => cellsOf(p).some(c => c[0] === x + dx && c[1] === y + dy)); };
    const mine = (p: Placed) => (h?.what === 'group' ? inGroup(preview?.ok ? preview.cells : h.cells, p) : h?.what === 'piece' && (preview?.ok ? p.item === h.item && p.x === preview.placed!.x && p.y === preview.placed!.y : board.pieces[h.from] !== undefined && p === board.pieces[h.from]));
    const makesRoom = preview?.ok ? preview.swap ?? preview.pushes : undefined, lands = (p: Placed) => !!makesRoom?.moves.some(m => m.to.item === p.item && m.to.x === p.x && m.to.y === p.y);
    const battery = TOUCH.on ? null : batteryOf(shown.pieces, does_), charged = new Set(battery?.pieces), hollow = new Set(battery?.empty);
    if (battery) energy = battery.kind;
    const drawn = shown.pieces.map((p, id) => `<g class="piece ${whyNot(shown, id, does_) ? 'loose' : ''} ${mine(p) ? (moving && (!preview?.ok || home) ? 'lifted' : 'held') : ''} ${lands(p) ? 'lands' : ''} ${makesRoom && mine(p) ? 'raised' : ''}" ${makesRoom && (mine(p) || lands(p)) ? `style="--lift:${SWAPS.lift};--wait:${SWAPS.wait}ms"` : ''} data-piece="${id}" data-cells="${cellsOf(p).map(c => c.join()).join(' ')}" ${touch ? '' : `data-tip="${p.item}"`} tabindex="0" role="button" aria-label="${nameHere(shown, id, does_)}">${h?.what === 'group' && mine(p) ? '' : halo(cellsOf(p))}${battery && id !== battery.pieces[0] && (charged.has(id) || hollow.has(id)) ? cellBack(cellsOf(p), battery.kind, hollow.has(id)) : isWire(p.item) ? wireOn(shown.pieces, does_.flows, id, Q) : isSip(p.item) ? sipBack(cellsOf(p), energy) : back(p.item, cellsOf(p), helps(p, id)) + loop(p.item, cellsOf(p), Q)}${mine(p) && h?.what !== 'group' && !isWire(p.item) ? cellsOf(p).map(([x, y]) => `<rect x="${x * Q + 7}" y="${y * Q + 7}" width="${Q - 14}" height="${Q - 14}" rx="11" fill="#fff" opacity=".45"/>`).join('') : ''}${art(p)}${side(p)}${isWire(p.item) ? '' : veil(cellsOf(p))}</g>`);
    // What is held lies on top, and below it whatever makes room for it slides out.
    const pieces = makesRoom ? [...drawn.filter((_, id) => !mine(shown.pieces[id]!)), `<g>${fliers(makesRoom, asItLies)}</g>`, ...drawn.filter((_, id) => mine(shown.pieces[id]!))] : drawn;
    /** How many patches do nothing. */
    const idle = (b: Board, does = work(b)) => b.pieces.filter((_, i) => whyNot(b, i, does)).length;
    // Where it doesn't fit, it still shows under the pointer, with a cross: in between the squares (follow), or on them as it was before.
    const rests = !!preview?.ok && (!!preview.placed && whyNot(shown, shown.pieces.findIndex(p => p.item === preview.placed!.item && p.x === preview.placed!.x && p.y === preview.placed!.y), does_) || h!.what === 'group' && idle(shown, does_) > idle(board));
    // A group and a pocket have their line already.
    const yes = preview?.ok ? (rests || h!.what === 'piece' ? verdict(preview.cells, rests ? 'idle' : 'fits') : '') + (makesRoom ? `<g class="ways" style="--wait:${SWAPS.wait}ms">${swapWays(makesRoom)}${preview.swap ? swapMark(preview.cells) : ''}</g>` : '') : '';
    const chosen = h?.what === 'space' ? [board.spaces[h.from]!] : h?.what === 'group' ? h.cells : [], ring = h && h.what !== 'piece' && preview?.ok ? preview.cells : chosen, ringed = !ring.length ? '' : `<g class="chosen">${picks(ring, ring === chosen && !drag?.moving)}</g>`;
    grips = drag?.moving || drag?.frame && !frame.hidden || fights ? [] : clothsOf(shown).filter(c => c.length > 2 || shown.pieces.some(p => inGroup(c, p)));
    const wrapped = (html: string) => html && `<g>${html}</g>`;
    if (moved) { moved = false; cloth.forget(); }
    const news = cloth.draw([h?.what === 'piece' && !reads(h) ? dusk(!pieceOf(h.item)!.free && h.from < 0) : '', wrapped(grid), spaces, places, wrapped(joins.below), ...pieces, '<g class="upper"></g>']), over_ = svg.querySelector(':scope > .upper')!;
    if (above?.on !== over_) above = { on: over_, is: drawnIn(over_) };
    const liking = likings(shown.pieces, does_);
    const lines = above.is.draw(([
      yes,
      does_.arrows.map(a => { const from = shown.pieces[a.from]!, beside = a.state === 'on' && next(a); return beside && !(battery?.pieces.includes(a.from) && battery.pieces.includes(shown.pieces.indexOf(beside))) ? `<g class="seam" data-seam="${a.from} ${shown.pieces.indexOf(beside)}" transform="${over(a)}">${a.hurts ? torn() : seam(helps(from, a.from), wornIn(from.item), wornIn(beside.item))}</g>` : ''; }),
      battery ? batteryOver(shown.pieces, battery) + [...charged].map(id => side(shown.pieces[id]!)).join('') : '',
      does_.areas.map(a => areaOf(shown.pieces[a.from]!, a, shown.pieces)),
      // The arrows lie on top of the light, so that people still see which way a chain goes.
      currents(shown.pieces, does_),
      connectors(does_, shown.pieces),
      joins.over,
      TOUCH.on ? shown.pieces.map(p => pointing(p.item, cellsOf(p)[0]!, p.turn, false)) : does_.arrows.filter(a => !isMet(a, does_.arrows)).map(a => arrow(a, (a.state === 'on' && joins.moves.get(edgeOf(a.x, a.y, a.way))) || 0)),
      shown.pieces.map((_, id) => pips(id)).join(''),
      crossed(does_, dudsOn(shown, does_)),
      shown.pieces.map((p, id) => sunny(cellsOf(p), IDEAS.on && !wornIn(p.item) ? 1 : does_.likes.get(id)?.adds ? 1 : Object.values(does_.cores).find(c => c.placed === id)?.efficacy ?? does_.much.get(id) ?? 1)),
      IDEAS.on ? [...strengthsOn(does_)].map(([id, much]): [number, string] => [id, [Math.abs(much - 1) > 0.005 ? percent(much) : '', does_.chains.some(l => l.from === id && l.twice) ? '×2' : ''].filter(Boolean).join(' ')]).filter(([id, text]) => text && shown.pieces[id]!.item !== 'pinwheel').map(([id, text]) => sunny(cellsOf(shown.pieces[id]!), 1, text)) : '',
      liking.stitches, liking.badges,
      [...does_.levels].map(([id, level]) => { const of = does_.currents.find(c => c.to === id)?.element; return of ? levelMark(cellsOf(shown.pieces[id]!), level, of, !!wornIn(shown.pieces[id]!.item), grips.map(c => handleOf(shown, c))) : ''; }),
      chainNumbers(shown.pieces, does_),
      // An element that lost one thing may still work on another. Only without any it is crossed out as a whole.
      [...new Set([...does_.off.keys(), ...[...does_.crowded.keys()].filter(id => !does_.currents.some(c => c.by.includes(id)))])].map(id => (isDry(does_, id) ? dry : stopped)(cellsOf(shown.pieces[id]!))).join(''),
      latest && !shows ? `<g class="new-pocket"><path d="${around([latest], Q, 1, 14)}"/></g>` : '',
      lesson && !(moving && preview?.ok) ? powers([lesson.pendant, ...[lesson.patch ?? lesson.move].flatMap(to => (to ? [to.cells] : []))]) : '',
      // What is picked shows above everything that is sewn, and only the handles above that.
      ringed,
      grips.map((c, i) => handle(c, handleOf(shown, c), i)).join(''),
    ] as (string | string[])[]).flat().map(wrapped)), lights_ = auras(shown.pieces);
    for (const [name, to] of [['--beat', `${TINT.beat / 2}ms`], ['--faint', String(1 - TINT.pulse)]] as const) if (svg.style.getPropertyValue(name) !== to) svg.style.setProperty(name, to);
    const find = (p: Placed) => { const id = shown.pieces.findIndex(o => o.item === p.item && o.x === p.x && o.y === p.y); return id < 0 ? null : svg.querySelector<SVGGElement>(`[data-piece="${id}"]`); };
    if (dropped) { const { swap, placed } = dropped; dropped = null; moved = true; clearTimeout(tidies); tidies = window.setTimeout(() => { if (moved && open && !held && !drag) draw(); }, SWAPS.time * 1.7); play(svg, swap, placed && find(placed), find, asItLies); }
    else if (made && !makesRoom && (news || lines)) backAgain(made, find);
    showWay(svg, makesRoom);
    made = makesRoom;
    if (lights_ !== drawnLights) glows.innerHTML = drawnLights = lights_;
    if (!moving) drawPicks();
    greet(); element.classList.toggle('fights', fights); element.classList.toggle('moving', moving);

    const before = sumOf(board), after = sumOf(shown), all = attachedOn(shown, does_);
    blamed = shown.pieces.flatMap((_, id) => stoppedBy(shown, id, does_).map((by): [number, number] => [id, by]));
    linked = [...blamed, ...does_.chains.flatMap(l => patchesAfter(does_, l.from).map((to): [number, number] => [l.from, to])), ...all.map((a): [number, number] => [a.from, a.to]), ...does_.shines.map((s): [number, number] => [s.from, s.to]), ...[...does_.likes].flatMap(([id, l]) => l.by.map((by): [number, number] => [id, by])), ...does_.areas.flatMap(a => a.feels.map((f): [number, number] => [a.from, f])), ...does_.flows.map((f): [number, number] => [f.from, f.to]), ...does_.currents.flatMap(c => c.by.map((by): [number, number] => [by, c.to])), ...does_.arrows.flatMap((a): [number, number][] => (a.state === 'on' && a.to !== null && (pieceOf(shown.pieces[a.from]!.item)!.passes || pieceOf(shown.pieces[a.from]!.item)!.chain || does_.kindles.has(a.from)) ? [[a.from, a.to]] : []))];
    tones = all;
    const inHand = preview?.placed && preview.ok ? shown.pieces.findIndex(p => p.item === preview.placed!.item && p.x === preview.placed!.x && p.y === preview.placed!.y) : h?.what === 'piece' && h.from >= 0 && !preview ? h.from : -1;
    if (h) pointed = inHand < 0 ? null : inHand;
    /** What letting go would do: what the patch does for the piece it gets to, and every number that changes. */
    const says = () => { const touching = inHand < 0 ? null : touchHere(shown, inHand, does_, true); if (touching) return touching; const mine = all.filter(a => a.from === inHand), shines = inHand < 0 ? [] : shinesOn(shown, inHand, does_); const others = changes(before, after), more = touch ? others : [], chained = inHand < 0 || does_.off.size ? [] : chainLines(shown, inHand, does_); if (chained.length) return [...chained, ...shines].join(''); if (shines.length) return [...shines, ...more].join('<br>'); if (mine.length && !wornIn(mine[0]!.patch) && !does_.off.size) return `${triggeredBy(shown, inHand, does_).join('')}${doesHere(mine).join('')}${[drawsOn(shown, inHand, does_)].flatMap(t => (t ? [aside(t)] : [])).join('')}`; const why = inHand < 0 ? null : whyNot(shown, inHand, does_), lines = [...all.filter(a => a.from === inHand).map(a => `<b>${a.text}.</b>`), ...more]; const drawn = why || inHand < 0 ? null : drawsOn(shown, inHand, does_); if (drawn) lines.unshift(drawn); return why ? [why, ...lines].join('<br>') : lines.join('<br>') || (others.length ? '' : 'Nothing changes.'); };
    const comes = () => { const is = says(), not = inHand < 0 ? [] : dudLines(shown, inHand, does_); return !not.length ? is : `${is}${is && !is.endsWith('</p>') ? '<br>' : ''}${not.join('<br>')}`; };
    // The one that was just put on comes first.
    const isNew = (p: Placed) => p.item === newest?.item && p.x === newest.x && p.y === newest.y, loose = shown.pieces.flatMap((p, id) => { const why = whyNot(shown, id, does_); return why ? [{ text: `<b>${ITEMS[p.item].name}</b><br>${why}`, is: isNew(p) }] : []; }).sort((a, b) => +b.is - +a.is).map(l => l.text);
    const line = fights ? NOT_NOW : sorry ? sorry
      : preview && h!.what === 'group' ? preview.ok ? changes(before, after).join('<br>') || 'Everything keeps working as it did.' : 'There is no room for all of it here.'
      : preview ? preview.ok ? `${preview.swap ? `<b>${swapText(preview.swap, h!)}.</b><br>` : preview.pushes?.bags.length ? `<b>No room with it: ${preview.pushes.bags.map(p => ITEMS[p.item].name).join(' and ')}.</b><br>` : preview.carries ? `<b>Its ${preview.cells.length > 1 ? 'pockets come' : 'pocket comes'} along.</b><br>` : ''}${comes()}` : `${reasonOf(h!, preview.cells)}.`
      : praise ? praise
      : h?.what === 'group' && moving && !preview ? 'Let go here, and it all goes back to where it was.'
      : h?.what === 'group' ? `<b>${picked(h)} picked.</b> ${touch ? 'Drag to move them together. Tap others to add them.' : 'Drag to move them together. R turns them, Shift-click adds more.'}`
      : h?.what === 'piece' && reads(h) ? `Drag it to move it. ${isEven(h.item) ? '' : `R turns it${pieceOf(h.item)!.over ? ', F turns it over' : ''}. `}Delete takes it off.`
      : h && room && !room.size && !(h.what === 'piece' && h.from >= 0) ? h.what === 'piece' && !pieceOf(h.item)!.free ? `There is no room for the ${ITEMS[h.item].name}. Drop it on another patch to swap the two.` : 'There is no room for it.'
      : h?.what === 'piece' && h.from < 0 && first ? 'Put it on a square with a plus.'
      : h?.what === 'piece' && h.from < 0 && lesson?.patch?.item === h.item ? 'Put it beside your pendant, where it glows.'
      : h ? h.what === 'piece' ? touch ? underlined(chosenText(h.item, h.from)) : `The ${ITEMS[h.item].name} goes on ${pieceOf(h.item)!.free ? 'the purple field, beside your pockets' : 'an empty pocket'}. ${isEven(h.item) ? '' : `The scroll wheel or R turns it${pieceOf(h.item)!.over ? ', and ' : '.'}`}${pieceOf(h.item)!.over ? 'F turns it over.' : ''}` : 'The pocket goes on any tinted square.'
      : first ? `<b>Drag the ${ITEMS[first.item].name} into a white pocket.</b>`
      : !shown.pieces.some(p => isPatch(p.item)) ? `<b>Your patchwork is magic cloth. It copies what you wear.</b><br>${spare().some(({ item }) => isPatch(item)) ? 'Put a patch in a pocket beside a copy, and your real gear gets its power.' : 'Craft a patch and put it in a pocket to give your gear more power.'}`
      : lesson?.patch ? `<b>Drag the ${ITEMS[lesson.patch.item].name} beside your pendant.</b><br>${lesson.patch.swap?.bags.length ? `You keep the ${lesson.patch.swap.bags.map(p => ITEMS[p.item].name).join(' and the ')}: it goes back to your patches.` : 'It runs on your pendant’s energy.'}`
      : lesson?.move ? `<b>Drag your pendant beside ${!lesson.move.free ? 'your patches' : empties > 1 ? 'an empty pocket' : 'the empty pocket'}.</b><br>It powers patches that touch it.`
      : latest ? '<b>This pocket is new.</b> Put one more patch in it.'
      : loose.length ? loose[0]!
      : lesson ? `<b>Your pendant powers patches that touch it.</b><br>Craft a ${WITH_PENDANT.map(id => ITEMS[id].name).join(' or a ')}.`
      : '';
    // Why a patch does nothing stands on the field itself, where people look. Fingers have the numbers below the edge of the screen while they drag, so what letting go would gain or lose stands there too.
    const dull = !moving && loose.length > 0 && (line === loose[0] || touch && !fights && !sorry), vain = moving && touch && inHand >= 0 ? whyNot(shown, inHand, does_) : null;
    const atFoot = dull ? loose[0]! : vain ? vain : moving && touch && preview?.ok && !fights ? strengthSaid(board, shown) : '';
    if (foot.innerHTML !== atFoot) foot.innerHTML = atFoot;
    foot.hidden = !atFoot;
    said = dull && line === loose[0] ? '' : line; tell();
    does.hidden = !h || moving || fights;
    const show = (what: string, on: boolean) => { does.querySelector<HTMLElement>(`[data-does="${what}"]`)!.hidden = !on; };
    show('turn', !!h && (h.what === 'group' || (h.what === 'piece' && h.from >= 0))); show('over', h?.what === 'piece' && !!pieceOf(h.item)!.over); show('off', h?.what === 'group' ? board.pieces.some(p => inGroup(h.cells, p)) : h?.what === 'piece' && h.from >= 0); show('drop', h?.what === 'piece' && isPatch(h.item));
    for (const [what, all] of [['undo', past], ['redo', future]] as const) element.querySelector<HTMLButtonElement>(`[data-back="${what}"]`)!.disabled = !all.length || fights;

    // Something that is dragged off the patchwork shows what goes with it.
    const gone = !preview && moving && h?.what === 'piece' && h.from >= 0 ? settled(without(h)) : null, would = gone ?? shown;
    const on = board;
    numbers = () => {
      const gained = gainsOf(would), was = preview || gone ? gainsOf(on) : gained, compares = !!(preview?.ok || gone), head = strengthCard(compares ? on : null, would), cards = (short: boolean) => head + sumCards(was, gained, would, gone ? work(gone) : does_, compares, short, compares ? { board: on, does: work(on) } : null);
      makeFit(cards);
      const panel = cards(brief);
      if (panel === drawnSum) return false;
      sum.innerHTML = drawnSum = panel; if (moving) sum.querySelectorAll<HTMLElement>('section').forEach((s, i) => { if (tallest[i]) s.style.minHeight = `${tallest[i]}px`; });
      return true;
    };
    // What is dragged comes first. The numbers beside the board follow with the next picture.
    if (!drawnSum || !(moving || wasMoving)) tellNumbers(); else numbersSoon ||= requestAnimationFrame(() => { numbersSoon = window.setTimeout(() => { if (tellNumbers()) light(); }); });
    wasMoving = moving;

    light(); PINS.changed();

    const chosenItem = h?.what === 'piece' && h.from < 0 ? h.item : null;
    const bagged = new Set(preview?.swap?.bags.map(p => p.item));
    const have = owned(), many = have.filter(({ item }) => isPatch(item)).length >= MANY, looks = !!search.trim();
    if (!many) role = null;
    roles.hidden = !many; roles.querySelectorAll<HTMLElement>('[data-role]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.role === role)));
    // What is searched for stands in the order of the search.
    const brandNew = have.filter(({ item, left }) => left > 0 && firsts.has(item)), parts = looks ? [{ name: '', some: found(have, search) }] : [...(brandNew.length && !role ? [{ name: 'New', some: brandNew }] : []), ...inGroups(role ? have : have.filter(h => !brandNew.includes(h)), role)], buttons = parts.flatMap(({ name: heading, some }) => [many && heading ? `<h3>${heading}</h3>` : '', ...some.map(({ item, n, on, left }) => {
      const { name } = ITEMS[item], free = `${n - on} of ${n} free`, note = `${free}.${on ? ` ${n === 1 ? 'It is' : on === n ? 'All are' : on === 1 ? '1 is' : `${on} are`} on your patchwork.` : ''}${left > 0 || on === n ? '' : ` Only ${mostOf(item) === 1 ? 'one' : mostOf(item)} of these can be on it.`}`, inside = `${pictureOf(item)}<span>${name}</span><b class="count">${n - on}/${n}</b>`;
      return left > 0 ? `<button type="button" data-spare="${item}" aria-label="${name}, ${free}" ${touch ? '' : `data-tip="${item}" data-note="${note}"`}>${inside}</button>`
        : `<button type="button" class="used" data-used="${item}" aria-disabled="true" aria-label="${name}, ${free}" data-tip="${item}" data-note="${note}">${inside}</button>`;
    })]), more = search.trim() ? [] : extra();
    list.draw([...buttons.length ? buttons : [search.trim() ? '<p>Nothing here has these words.</p>' : '<p>Every piece you can use is on the patchwork.</p>'],
      more.length ? `<p class="extra"><b>Only one of each fits.</b> You also have: ${more.length > 2 ? `${more.reduce((sum, { n }) => sum + n, 0)} more patches` : more.map(({ item, n }) => `${n} × ${ITEMS[item].name}`).join(', ')}.</p>` : '']);
    follow();
    // Not as a part of the button, because taking away the button that was just pressed makes the browser place the whole page first.
    for (const b of tray.querySelectorAll<HTMLElement>('[data-spare], [data-used]')) { const item = (b.dataset.spare ?? b.dataset.used) as ItemId, spare = !!b.dataset.spare; b.classList.toggle('on', spare && chosenItem === item); if (newItems.has(item)) b.dataset.new = item; else delete b.dataset.new; b.classList.toggle('gets', bagged.has(item)); b.classList.toggle('first', spare && shows?.item === item && !h); b.classList.toggle('powered', spare && !first && shows?.item === item && !h); }
    if (shows && !h) showHow(shows); else how.hide();
  }
  /** Gear that stands first in the list while the window is open: what is new, and what begins the way of fighting that you picked. Otherwise it would be at the very end, below all patches. */
  let firsts = new Set<ItemId>(), opens = false;
  const findFirsts = () => { firsts = new Set(spare().flatMap(({ item }) => (wornIn(item) && newItems.has(item) ? [item] : []))); };
  /** The board is still being sewn on, until then. */
  let sewnAt = 0;
  function showHow(first: NonNullable<ReturnType<typeof firstPatch>>) {
    // A pendant that moves starts from where it lies.
    const lies = isPatch(first.item) ? -1 : board.pieces.findIndex(p => p.item === first.item), button = lies < 0 ? tray.querySelector<HTMLElement>(`[data-spare="${first.item}"]`) : svg.querySelector<SVGGElement>(`[data-piece="${lies}"]`), box = svg.getBoundingClientRect(), one = box.width / (FIELD * Q + 12);
    if (!button) { how.hide(); return; }
    if (!box.width) return;
    const [x, y] = first.at.map(n => 6 + (n + 0.5) * Q) as [number, number];
    // The patch may be further down in the list. Only the list scrolls to it.
    const list = tray.getBoundingClientRect(), its = button.getBoundingClientRect(), beyond = (from: number, to: number, a: number, b: number) => (to > b ? to - b : from < a ? from - a : 0);
    if (lies < 0) tray.scrollBy(beyond(its.left, its.right, list.left, list.right), beyond(its.top, its.bottom, list.top, list.bottom));
    how.show(alone(first.item, first.turn), button.getBoundingClientRect(), { x: box.left + x * one, y: box.top + y * one }, Q * 2 * one, Math.max(300, sewnAt - performance.now()));
  }
  new ResizeObserver(() => { if (!open || held) return; const first = firstPatch() ?? (e => e?.patch ?? e?.move)(energizes()); if (first) showHow(first); }).observe(field);

  // ---- doing ----
  const take = (h: Held | null, square?: number) => {
    again = null; newest = null; lately = null;
    held = h; grab = square ?? (h?.what === 'piece' && h.from < 0 ? middleOf(h.item) : 0); good = null; hover = null; sorry = '';
    const chosen = h?.what === 'piece' && h.from < 0 ? turns.get(h.item) : undefined;
    turned = chosen !== undefined; turn = chosen ?? (h?.what === 'piece' && h.from >= 0 ? board.pieces[h.from]!.turn : 0);
  };
  function change(to: Board) {
    if (sameBoard(to, board)) return;
    past = [...past.slice(-60), board]; future = [];
    sends(to);
  }
  function sends(to: Board) {
    // Before a new level there was a pocket less, and Undo doesn't take it off.
    board = to = withAllPockets(to, pockets); sent.push(JSON.stringify(pack(to))); app.ask('patchwork', { board: pack(to) });
  }
  /** Goes back to the board before the last change, or forward again. */
  function step(back: boolean) {
    const from = back ? past : future, to = from.at(-1);
    if (!to || fights || drag?.moving) return;
    from.pop(); (back ? future : past).push(board);
    take(null); sends(settled(to)); draw();
  }
  /** How many things are in a group, in words: patches and gear, or pockets if it has nothing else. */
  const picked = ({ cells }: Group) => { const n = board.pieces.filter(p => inGroup(cells, p)).length; return n ? `${n} ${n === 1 ? 'piece' : 'pieces'}` : `${cells.length} ${cells.length === 1 ? 'pocket' : 'pockets'}`; };
  const groupOf = (cells: Cell[], at: Cell = cells[0]!): Group | null => (cells.length ? { what: 'group', cells, at } : null);
  /** What a frame, Shift or a resting finger has picked so far. */
  const had = (): Cell[] => (held?.what === 'group' ? held.cells : held?.what === 'piece' && held.from >= 0 ? cellsOf(board.pieces[held.from]!) : []);
  /** The picture of a group at the pointer. */
  function groupArt({ cells, at }: Group, turn: number): string {
    const pockets = pocketsIn(board), cloth = cells.filter(c => pockets.has(keyOf(...c))), all = board.pieces.filter(p => inGroup(cells, p));
    return `<svg viewBox="${(at[0] - 0.5) * Q} ${(at[1] - 0.5) * Q} ${Q * 2} ${Q * 2}" style="overflow:visible"><g transform="rotate(${turn * 90} ${(at[0] + 0.5) * Q} ${(at[1] + 0.5) * Q})">${cloth.length ? linen(cloth) : ''}${all.map(p => `${plainBack(p.item, cellsOf(p))}${art(p)}${side(p)}`).join('')}${picks(cells)}<g class="cant">${verdict(cells, 'no')}</g></g></svg>`;
  }
  /** Keeps hold of the piece where it now lies, so that it can be turned or moved on. */
  function put(tried: Try, keep: boolean) {
    const h = held!, first = h.what === 'piece' && isPatch(h.item) && firstPatch(), lesson = h.what === 'piece' && energizes();
    change(tried.board);
    const swap = tried.swap ?? tried.pushes;
    if (swap) dropped = { swap, placed: tried.placed };
    if (h.what === 'group') { take(tried.group!); return; }
    if (h.what === 'piece') { turns.delete(h.item); overs.delete(h.item); }
    const again = keep && h.what === 'piece' ? board.pieces.findIndex(p => p.item === h.item && p.x === tried.placed!.x && p.y === tried.placed!.y) : -1;
    take(again >= 0 && h.what === 'piece' && !first && !lesson ? { ...h, from: again } : null);
    if (h.what === 'piece') { newest = tried.placed; accuse(board.pieces.findIndex(p => p.item === h.item && p.x === tried.placed!.x && p.y === tried.placed!.y)); }
    if (first) {
      const id = board.pieces.findIndex(p => p.item === first.item), does = doesHere(attachedOn(board).filter(a => a.from === id)).join('');
      praise = does ? `<b>Your first patch is on!</b>${does}` : '';
    }
    else if (lesson) {
      // The next step has a hand of its own.
      if (lesson.move) how.opens();
      const id = work(board).flows.find(f => f.draws)?.to;
      if (id !== undefined) praise = `<b>Connected! Your pendant powers the ${ITEMS[board.pieces[id]!.item].name}.</b><br>${whyNot(board, id) ?? ''}`;
    }
  }
  /** A patch was put on that does nothing because of something else: for a moment a thread runs from it to that, with a ring around it. */
  function accuse(id: number) {
    const by = id < 0 ? [] : stoppedBy(board, id);
    if (!by.length) return;
    // What the line below the board says about it can be read first.
    if (mouse) stayCalm(2200, mouse);
    const middle = (o: number) => { const cells = cellsOf(board.pieces[o]!); return [0, 1].map(i => cells.reduce((n, c) => n + c[i]! + 0.5, 0) / cells.length * Q).join(' '); };
    const over = document.createElement('div'); over.className = 'accuses';
    over.innerHTML = `<svg viewBox="-6 -6 ${FIELD * Q + 12} ${FIELD * Q + 12}" aria-hidden="true">${by.map(o => `<path class="thread" d="M${middle(id)}L${middle(o)}"/><path class="ring" d="${around(cellsOf(board.pieces[o]!), Q, 3, 14)}"/>`).join('')}</svg>`;
    field.append(over); setTimeout(() => over.remove(), 2200);
  }
  /** A small shake, and why. */
  function refuse(h: Held, why: string) {
    sorry = why; draw();
    const on = !ghost.hidden ? ghost : drag?.moving ? svg.querySelector('.held') : h.what === 'group' ? svg.querySelector('.chosen') : h.what === 'piece' ? h.from < 0 ? tray.querySelector(`[data-spare="${h.item}"] svg`) : svg.querySelector(`[data-piece="${h.from}"]`) : null;
    on?.animate([0, -6, 6, -4, 4, 0].map(x => ({ transform: `translateX(${x}px)` })), 260);
  }
  /** Turns something by a quarter, clockwise or with by = -1 the other way: in hand, in the list, or where it lies. There it goes to the nearest place that has room for it. */
  function rotate(h: Held, pivot?: number, by: 1 | -1 = 1) {
    if (h.what === 'space') return;
    sorry = '';
    const name = h.what === 'piece' ? ITEMS[h.item].name : '';
    if (fights) { refuse(h, ''); return; }
    if (h.what === 'piece' && isEven(h.item)) { refuse(h, `The ${name} is the same whichever way it lies.`); return; }
    if (drag?.moving) {
      turn = ((hover ? best(h, hover).placed?.turn : null) ?? turn) + by & 3; turned = true;
      draw(); return;
    }
    if (h.what === 'piece' && h.from < 0) {
      const next = (turns.get(h.item) ?? 0) + by & 3;
      turns.set(h.item, next);
      if (held && same(held, h)) { turn = next; turned = true; }
      draw(); return;
    }
    if (h.what === 'group') {
      const tried = attempt(h, h.at, by & 3, 0);
      if (!tried.ok) { refuse(h, 'There is no room to turn all of it.'); return; }
      change(tried.board); take(tried.group!); draw(); return;
    }
    // It turns around the square that the mouse is on, or else its middle one, which stays where it is if it can.
    const own = cellsOf(board.pieces[h.from]!), from = board.pieces[h.from]!.turn, middle = pivot ?? own.length >> 1, [mx, my] = own[middle]!;
    const spots = Array.from({ length: FIELD * FIELD }, (_, i): Cell => [i % FIELD, Math.floor(i / FIELD)]).map(at => ({ at, far: Math.hypot(at[0] - mx, at[1] - my) })).filter(s => s.far <= NUDGE).sort((a, b) => a.far - b.far);
    for (let t = 1; t < 4; t++) for (const { at } of spots) {
      const tried = attempt(h, at, from + t * by & 3, middle);
      // Nothing may fall off the board only because something was turned.
      if (!tried.ok || tried.board.pieces.length < board.pieces.length) continue;
      change(tried.board); good = null;
      if (held && same(held, h)) turn = from + t * by & 3;
      draw(); return;
    }
    refuse(h, `There is no room to turn the ${name}.`);
  }
  /** What R, F and the scroll wheel turn: what is in hand, or else the piece that the mouse points at. */
  function toTurn(): { h: Held; pivot?: number } | null {
    if (drag?.moving || held?.what === 'group') return held && { h: held };
    if (again && (!held || same(held, again.h))) return again;
    const target = mouse && document.elementFromPoint(mouse.clientX, mouse.clientY), found = target && element.contains(target) ? under({ ...mouse!, target }) : null;
    if (found && (!held || same(held, found.h))) return again = { h: found.h, pivot: found.square };
    return held && { h: held };
  }
  /** Turns a patch over, wherever it is: in hand, in the list, or where it lies. It keeps its shape, so it always fits. */
  function flip() {
    const on = toTurn(), h = on?.h;
    if (h?.what !== 'piece') return;
    sorry = '';
    if (fights) { refuse(h, ''); return; }
    if (!pieceOf(h.item)!.over) { refuse(h, `The ${ITEMS[h.item].name} can't be turned over.`); return; }
    const next = { ...h, over: !h.over };
    if (h.from < 0) { if (next.over) overs.add(h.item); else overs.delete(h.item); }
    // What is dragged only changes the board once it is let go.
    else if (!drag?.moving) change({ ...board, pieces: board.pieces.map((p, i) => { if (i !== h.from) return p; const { over: _, ...rest } = p; return next.over ? { ...rest, over: true } : rest; }) });
    if (held && same(held, h)) held = next;
    if (again) again = { ...again, h: next };
    draw();
  }
  /** Puts one of the patch in hand on the ground, for whoever takes it: a spare one if there is any, and else the one on the board comes off. */
  function dropOne() {
    if (held?.what !== 'piece' || !isPatch(held.item) || fights) return;
    const { item } = held;
    take(null); app.ask('bag', { drop: item, count: 1 }); sorry = `You dropped one ${ITEMS[item].name}. Anyone can pick it up.`; draw();
  }
  function off() { if ((held?.what === 'group' || held?.what === 'piece' && held.from >= 0) && !fights) { const base = without(held); take(null); change(settled(base)); } draw(); }

  // ---- pressing ----
  /** Where the board is, while something is dragged: asking anew after each change makes the browser place everything first. */
  let box: DOMRect | null = null;
  addEventListener('resize', () => { box = null; });
  /** margin: how far beside the board still counts as its edge, in squares. */
  const exactly = (e: Pick<MouseEvent, 'clientX' | 'clientY'>) => { const { left, top, width } = box ?? svg.getBoundingClientRect(), one = width / (FIELD * Q + 12); return [((e.clientX - left) / one - 6) / Q, ((e.clientY - top) / one - 6) / Q] as const; };
  const square = (e: Pick<MouseEvent, 'clientX' | 'clientY'>, margin = 0) => inside(exactly(e), margin);
  const inside = (at: readonly [number, number], margin: number): Cell | null => {
    const [x, y] = at.map(Math.floor) as [number, number];
    const near = (n: number) => Math.min(FIELD - 1, Math.max(0, n));
    return x >= -margin && y >= -margin && x < FIELD + margin && y < FIELD + margin ? [near(x), near(y)] : null;
  };
  /** The square below the middle of the one that hangs at the pointer. A group that is dragged a little past the edge stays at the edge. */
  const hovers = (e: PointerEvent) => { const [x, y] = exactly(e); aim = [x - slips[0], y - slips[1]]; return inside(aim, held?.what === 'group' ? 2 : 0); };
  /** What would come of letting go now, to see whether anything changed since the last move. */
  const outcome = () => { if (!held || !hover || fights) return ''; const { cells, placed, ok, swap: s } = best(held, hover); return JSON.stringify(ok ? [cells, placed, !!s] : reasonOf(held, cells)); };
  let shows = '';
  const redraws = (was: Cell | null) => { const now = outcome(); if (now === shows && !was === !hover) return false; shows = now; return true; };
  /** What hangs at the pointer, drawn anew only when it changes. slips: how far the pointer is from the middle of the square it has, in squares, so that nothing jumps when it is lifted. */
  let hung = '', slips: readonly [number, number] = [0, 0], lifted: Element | null = null;
  function hang(h: Held, way: number, square: number) {
    const now = JSON.stringify([h, way, square]);
    if (now === hung) return;
    hung = now;
    ghost.innerHTML = h.what === 'group' ? groupArt(h, way) : h.what === 'piece' ? hanging(h.item, way, h.over, square) : `<svg viewBox="${-Q / 2} ${-Q / 2} ${Q * 2} ${Q * 2}">${linen([[0, 0]])}<g class="cant">${verdict([[0, 0]], 'no')}</g></svg>`;
  }
  const moves = ({ clientX, clientY }: Pick<MouseEvent, 'clientX' | 'clientY'>) => { const one = (drag ? box ??= svg.getBoundingClientRect() : svg.getBoundingClientRect()).width / (FIELD * Q + 12) * Q; ghost.style.setProperty('--wide', `${one * 2}px`); ghost.style.translate = `${clientX - slips[0] * one}px ${clientY - slips[1] * one}px`; };
  /** It hangs at the pointer wherever it can't go, and until it leaves its own place. Where it fits, it lies on the board. */
  function follow() {
    const h = held, moving = !!drag?.moving;
    // What was clicked in the list hangs there only over the board.
    if (!h || !(moving || mouse && hover && 'from' in h && h.from < 0)) { if (!drag || moving) ghost.hidden = true; return; }
    const tried = hover && !fights ? best(h, hover) : null;
    if (tried?.ok && !isHome(h, tried)) { ghost.hidden = true; return; }
    hang(h, turn, grab); ghost.classList.toggle('no', !!tried && !tried.ok);
    if (!moving && mouse) moves(mouse);
    ghost.hidden = false;
  }
  const heldAt = (id: number): Held => { const { item, over } = board.pieces[id]!; return { what: 'piece', item, from: id, over: !!over }; };
  /** What a press is on, and which of its squares. */
  function under(e: Pick<MouseEvent, 'clientX' | 'clientY' | 'target'>): { h: Held; square: number } | null {
    const on = (e.target as Element).closest<HTMLElement>('[data-spare]'), at = square(e);
    if (on) { const item = on.dataset.spare as ItemId; return { h: { what: 'piece', item, from: -1, over: overs.has(item) }, square: middleOf(item) }; }
    const grip = (e.target as Element).closest<HTMLElement>('[data-handle]'), cloth = grip && grips[Number(grip.dataset.handle)], by = cloth && square(e, 1);
    // A handle is on a corner, so the square under the pointer is often beside the cloth. The cloth then hangs on its closest one.
    if (cloth && by) return { h: { what: 'group', cells: cloth, at: [...cloth].sort((a, b) => Math.hypot(a[0] - by[0], a[1] - by[1]) - Math.hypot(b[0] - by[0], b[1] - by[1]))[0]! }, square: 0 };
    if (!at || !svg.contains(e.target as Node)) return null;
    if (held?.what === 'group' && held.cells.some(c => keyOf(...c) === keyOf(...at))) return { h: { ...held, at }, square: 0 };
    const same = (c: Cell) => c[0] === at[0] && c[1] === at[1], id = board.pieces.findIndex(p => cellsOf(p).some(same));
    if (id >= 0) return { h: heldAt(id), square: cellsOf(board.pieces[id]!).findIndex(same) };
    const space = board.spaces.findIndex(same);
    return space >= 0 ? { h: { what: 'space', from: space }, square: 0 } : null;
  }
  const same = (a: Held | null, b: Held) => !!a && (a.what === 'group' && b.what === 'group' ? JSON.stringify(a.cells) === JSON.stringify(b.cells) : JSON.stringify(a) === JSON.stringify(b));
  element.addEventListener('pointerdown', e => {
    if (e.button !== 0 || drag) return;
    praise = '';
    const was = touch;
    touch = e.pointerType !== 'mouse';
    if (was !== touch) draw();
    // A tap on an underlined word explains it (tip.ts), and what is in hand stays there.
    if ((e.target as Element).closest('.does, .now u, .sum u, .steps-back, .finds')) return;
    // A finger on the texts scrolls them, and what is picked stays picked.
    if (touch && (e.target as Element).closest('.now, .sum')) return;
    // The buttons of the cards above the pieces get their click. With something in hand, the press below would keep it for the board, and the button would do nothing.
    if ((e.target as Element).closest('.picks button')) { if (held) { take(null); draw(); } return; }
    const found = under(e), at = svg.contains(e.target as Node) ? square(e) : null, adds = e.shiftKey && !!at;
    if (!found && !held && !at) return;
    // What a finger touched is drawn again while it moves, and its moves would go away with the old drawing.
    element.setPointerCapture(e.pointerId);
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moving: false, home: (found?.h.what === 'group' ? found.h.at : at)?.join(), click: found?.h ?? null, again: !!found && same(held, found.h), adds, frame: at && !found && !fights ? { from: at, had: adds ? had() : [], to: at } : undefined };
    if (!touch && found && !adds && !fights && !(at && held && 'from' in held && held.from < 0)) lift(e, found);
    // A finger that rests on something begins to pick, and then each tap picks one more.
    clearTimeout(rests);
    if (touch && found && at && !fights && held?.what !== 'group') rests = window.setTimeout(() => { if (!drag || drag.moving) return; take(groupOf(toggled(board, [], at), at)); drag.click = held; drag.again = false; drag.adds = false; navigator.vibrate?.(12); draw(); }, RESTS);
  });
  /** The moment it is pressed, it hangs at the pointer, exactly where it lay. All else waits until it is clear that this is no click. */
  function lift(e: PointerEvent, { h, square: its }: { h: Held; square: number }) {
    box = svg.getBoundingClientRect();
    const from = 'from' in h ? h.from : 0, shown = from < 0 && (e.target as Element).closest('button')?.querySelector('svg')?.getBoundingClientRect(), at = from < 0 ? null : exactly(e), its_ = h.what === 'group' ? h.at : at?.map(Math.floor);
    slips = at ? [at[0] - its_![0]! - 0.5, at[1] - its_![1]! - 0.5] : [0, 0];
    hang(h, h.what !== 'piece' ? 0 : from < 0 ? turns.get(h.item) ?? 0 : board.pieces[from]!.turn, its);
    ghost.classList.remove('no'); moves(e); ghost.hidden = false; document.body.append(grabbing);
    if (h.what === 'piece' && from >= 0) { lifted = svg.querySelector(`[data-piece="${from}"]`); lifted?.classList.add('lifted'); }
    // Out of the list it comes from its picture there.
    const wide = box.width / (FIELD * Q + 12) * Q * 2;
    if (shown && wide && !matchMedia('(prefers-reduced-motion: reduce)').matches) ghost.firstElementChild!.animate([{ transform: `translate(${shown.x + shown.width / 2 - e.clientX}px, ${shown.y + shown.height / 2 - e.clientY}px) scale(${shown.width / wide})` }, { transform: 'none' }], { duration: 90, easing: 'ease-out' });
  }
  /** Every line beside the board lights up the patches that it comes from. */
  function lineAt(target: Element): typeof about {
    const line = target.closest<HTMLElement>('.sum [data-from]'), places = line ? `${line.dataset.from} ${line.dataset.to ?? ''}`.split(' ').filter(Boolean).map(Number) : [];
    return line && places.length ? { on: places, line: line.dataset.parts ? `From ${line.dataset.parts}` : '' } : null;
  }
  // On trial (gear-moments.ts): the looks of what gear does.
  sum.addEventListener('click', e => { const look = (e.target as Element).closest<HTMLElement>('[data-look]')?.dataset.look; if (!look) return; GEAR_LOOK.look = look as typeof GEAR_LOOK.look; drawnSum = ''; draw(); });
  // A finger can't point, so it taps the line, and once more to let go of it.
  sum.addEventListener('click', e => { if (!touch || held || (e.target as Element).closest('u')) return; const on = lineAt(e.target as Element); about = on && JSON.stringify(on) !== JSON.stringify(about) ? on : null; light(); tell(); });
  // Pointing at a patch shows which piece it is attached to, and the other way round. A line beside the board does the same.
  element.addEventListener('pointerover', e => {
    if (e.pointerType !== 'mouse' || held || drag) return;
    const on = (e.target as Element).closest<HTMLElement>('.piece'), id = on ? Number(on.dataset.piece) : null, was = about, of = (e.target as Element).closest<HTMLElement>('.tray button')?.dataset, find = (of?.used ?? of?.spare ?? null) as ItemId | null;
    about = lineAt(e.target as Element);
    if (was?.line !== about?.line) tell();
    if (id !== pointed || find !== finds || was || about) { pointed = id; finds = find; light(); }
    const found = under(e), item = found?.h.what === 'piece' && pieceOf(found.h.item)!.over ? found.h.item : null;
    if (item !== flips) { flips = item; tell(); }
    const grip = !!(e.target as Element).closest('[data-handle]');
    if (grip !== grabs) { grabs = grip; tell(); }
  });
  element.addEventListener('pointerleave', () => { if (finds || about) { finds = about = null; light(); tell(); } if (flips || grabs) { flips = null; grabs = false; tell(); } });
  /** A frame that is drawn over the board from where nothing lies: everything that it touches is picked. */
  const frame = part('.frame');
  function frames(e: PointerEvent) {
    const f = drag!.frame!, { left, top, width, height } = field.getBoundingClientRect(), within = (n: number, most: number) => Math.min(most, Math.max(0, n)), x = [drag!.x - left, e.clientX - left].map(n => within(n, width)).sort((a, b) => a - b), y = [drag!.y - top, e.clientY - top].map(n => within(n, height)).sort((a, b) => a - b);
    // Its style is in parts of the board, because the bag is drawn larger on some screens.
    Object.assign(frame.style, { left: `${x[0]! / width * 100}%`, top: `${y[0]! / height * 100}%`, width: `${(x[1]! - x[0]!) / width * 100}%`, height: `${(y[1]! - y[0]!) / height * 100}%` });
    const at = square({ clientX: within(e.clientX - left, width - 12) + left, clientY: within(e.clientY - top, height - 12) + top }), first = frame.hidden;
    frame.hidden = false;
    if (!at || !first && at.join() === f.to.join()) return;
    f.to = at; take(groupOf(joined(f.had, framed(board, f.from, at)))); draw();
  }
  // Lies over the whole page while something is dragged, for the closed hand. As a style for everything on the page, it made the browser style all of it again when a drag begins and ends.
  const grabbing = document.createElement('div');
  grabbing.className = 'grabbing';
  grabbing.addEventListener('contextmenu', e => e.preventDefault());
  let grabbed = 0, begun = false;
  element.addEventListener('pointerdown', e => { grabbed = under(e)?.square ?? 0; }, true);
  addEventListener('pointermove', e => {
    const still = mouse?.clientX === e.clientX && mouse.clientY === e.clientY;
    mouse = e.pointerType === 'mouse' ? { clientX: e.clientX, clientY: e.clientY } : null;
    if (!still) again = null;
    if (sorry && !still) { sorry = ''; draw(); }
    // What was clicked in the list shows where it would go, as if it were dragged.
    if (!drag && open && mouse && held && 'from' in held && held.from < 0) { const was = hover; hover = field.contains(e.target as Node) ? hovers(e) : null; if (redraws(was)) draw(); else if (!ghost.hidden) moves(e); }
    if (drag?.id !== e.pointerId) return;
    if (!ghost.hidden) moves(e);
    if (!drag.moving) {
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < (touch || drag.frame ? DRAG : SLIPS) || !(drag.click || drag.frame) || fights) return;
      clearTimeout(rests);
      if (drag.frame) { frames(e); return; }
      // With Shift, all of the cloth comes along.
      const from = square({ clientX: drag.x, clientY: drag.y }), whole = drag.adds && from && drag.click!.what !== 'group' ? clothAt(board, from) : [];
      take((from && groupOf(whole, from)) ?? drag.click, grabbed); drag.moving = true; begun = true;
      // While something is dragged, no card gets smaller, so that those below it stay where they are.
      tallest = [...sum.querySelectorAll<HTMLElement>('section')].map(s => s.offsetHeight);
      box = svg.getBoundingClientRect();
      // Letting go of the pressed piece now is quick. Once the drawing has changed, the browser would place the whole page for it.
      const pressed = document.activeElement; if (pressed instanceof SVGElement && svg.contains(pressed)) pressed.blur();
      // A finger covers what is under it, so there it hangs a little higher.
      if (touch) slips = [0, 0.95];
      document.body.classList.add('dragging'); document.body.append(grabbing);
    }
    const was = hover, first = begun;
    begun = false;
    hover = hovers(e);
    moves(e);
    // Most moves change nothing.
    if (redraws(was) || first) draw();
  });
  const stop = () => { drag = box = null; hung = ''; slips = [0, 0]; lifted?.classList.remove('lifted'); lifted = null; grabbing.remove(); clearTimeout(rests); ghost.hidden = frame.hidden = true; document.body.classList.remove('dragging'); };
  addEventListener('pointerup', e => {
    if (drag?.id !== e.pointerId) return;
    const { moving, click, again, adds } = drag, at = square(e), to = moving ? hovers(e) : null;
    if (!moving) aim = exactly(e);
    const framing = !frame.hidden;
    stop();
    if (framing) { draw(); return; }
    // Two quick clicks pick all that hangs together, with the gear. The browser's own double click doesn't come, because each click draws the board anew.
    const twice = !moving && !adds && !!at && clicked?.at === at.join() && e.timeStamp - clicked.when < 350, all = twice && !fights && !touch ? groupOf(clusterAt(board, at!), at!) : null;
    clicked = moving || twice || !at ? null : { at: at.join(), when: e.timeStamp };
    if (all) { take(all); draw(); return; }
    if (moving && !at && held?.what === 'piece' && held.from < 0 && isPatch(held.item) && document.elementFromPoint(e.clientX, e.clientY)?.className === 'behind') dropOne();
    else if (moving && held) {
      const tried = to && !fights ? best(held, to) : null;
      // Let go beside the board, a group goes back to where it was: only its button takes it off, so that nobody clears half a board by accident.
      if (tried?.ok) put(tried, touch); else if (held.what === 'group') turn = 0; else if (!to && ( held.what === 'piece' && held.from >= 0)) off(); else { const why = tried && !fights ? `${reasonOf(held, tried.cells)}.` : ''; take(null); sorry = why; }
    } else if (!moving && at && (adds || touch && held?.what === 'group' && click)) {
      // One more for the group, or one less. A finger that just picked the first one only lets go.
      if (adds || click !== held) take(groupOf(toggled(board, had(), at), at));
    } else if (!moving && held?.what === 'group' && !(click?.what === 'piece' && click.from >= 0 && !again)) {
      take(null);
    } else if (!moving) {
      // A tap: first on what to move, then on where it goes. Another piece that is in the way is chosen instead.
      // On some test links, gear beside the board goes on with one click.
      if (click?.what === 'piece' && click.from < 0 && wornIn(click.item) && wearsAtOnce(app, click.item)) { take(null); draw(); return; }
      // With the mouse, a piece on the board was only picked to read about it.
      const tried = held && !reads(held) && at && !fights && !again && !(click?.what === 'piece' && click.from >= 0 && !(held.what === 'piece' && held.from < 0)) ? best(held, at) : null;
      if (tried?.ok) put(tried, touch);
      // A wrong square says why, and what was taken from the list stays in hand.
      else if (tried && held && held.what !== 'group' && 'from' in held && held.from < 0 && !(click && 'from' in click && click.from < 0)) { refuse(held, `${reasonOf(held, tried.cells)}.`); return; }
      // Whoever only read about a piece is done with it, and picks up no pocket by that.
      else take(again || reads(held) && click?.what !== 'piece' ? null : click);
    }
    draw();
  });
  // A click anywhere else lets go of what was only picked to read about it, but not one on its tooltip.
  addEventListener('pointerdown', e => { if (open && reads(held) && !element.contains(e.target as Node) && !(e.target as Element).closest?.('#tip') && !isAside(e.target)) { take(null); draw(); } }, true);
  PINS.of = () => {
    if (!open || touch || drag?.moving || held?.what !== 'piece') return null;
    // What was clicked in the list keeps its tooltip while the mouse isn't over the board, where it shows what it would do.
    return held.from >= 0 ? svg.querySelector<HTMLElement>(`[data-piece="${held.from}"]`) : hover ? null : tray.querySelector<HTMLElement>(`[data-spare="${held.item}"]`);
  };
  element.querySelector('.steps-back')!.addEventListener('click', e => { const what = (e.target as Element).closest<HTMLElement>('[data-back]')?.dataset.back; if (what) step(what === 'undo'); });
  addEventListener('pointercancel', e => { if (drag?.id === e.pointerId) { stop(); take(null); draw(); } });
  element.addEventListener('contextmenu', e => {
    e.preventDefault();
    // While something is dragged, the press of the right button below turns it.
    if (touch || drag?.moving) return;
    const on = under(e);
    if (on) rotate(on.h, on.square);
  });
  addEventListener('mousedown', e => { if (drag?.moving && e.button === 2) { e.preventDefault(); if (held) rotate(held); } }, true);
  // While something is in hand, the wheel turns it and nothing else hears it. Over the texts it scrolls them, unless something is dragged.
  const turnsOf = wheelTurns();
  addEventListener('wheel', e => {
    // The list beside the board scrolls sideways in a small window (sideways.ts).
    if (!drag?.moving && tray.contains(e.target as Node) && stripAt(e.target)) return;
    if (!open || !held || (!drag?.moving && !(element.contains(e.target as Node) && !sum.contains(e.target as Node)))) return;
    e.preventDefault(); e.stopPropagation();
    const by = turnsOf(e), on = by ? toTurn() : null;
    if (by && on) rotate(on.h, on.pivot, by);
  }, { passive: false, capture: true });
  does.insertAdjacentHTML('beforeend', '<button type="button" data-does="drop" title="Puts one on the ground, for a friend">Drop one</button>');
  does.addEventListener('click', e => { const what = (e.target as HTMLElement).closest<HTMLElement>('[data-does]')?.dataset.does; if (what === 'turn') { if (held) rotate(held); } else if (what === 'over') flip(); else if (what === 'off') off(); else if (what === 'drop') dropOne(); });
  element.addEventListener('keydown', e => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const { piece, spare: item } = (e.target as HTMLElement).dataset;
    if (piece === undefined && !item) return;
    const h: Held = item ? { what: 'piece', item: item as ItemId, from: -1, over: overs.has(item as ItemId) } : heldAt(Number(piece));
    e.preventDefault(); take(same(held, h) ? null : h); draw();
  });

  page = {
    element, small, first,
    show(value) { open = value; if (open) { if (!opens) { opens = true; findFirsts(); } opened = true; how.opens(); if (newPocket.waits) { latest = came && hasPocket(came) ? came : board.spaces.at(-1) ?? null; newPocket.mark(false); } } else { opens = false; latest = null; stop(); search = find.value = ''; role = null; take(null); praise = ''; how.hide(); PINS.changed(); } const sews = open && begins; if (sews) { begins = false; sewnAt = performance.now() + SEWS_MS + 700; } draw(); if (sews) sewOn(field); },
    begin() { begins = true; },
    clears() { const had = !!search; search = find.value = ''; if (had) draw(); return had; },
    control(code, shift) {
      if (!open) return false;
      if (code === 'KeyZ') step(!shift); else if (code === 'KeyY') step(false); else if (code === 'KeyA') { take(groupOf(allOf(board))); draw(); } else return false;
      return true;
    },
    key(code, repeated = false) {
      if (!open) return false;
      if (code === 'KeyR') { const on = repeated ? null : toTurn(); if (on) rotate(on.h, on.pivot); return true; }
      if (code === 'KeyF') { flip(); return true; }
      if ((code === 'Delete' || code === 'Backspace') && held) { off(); return true; }
      if (code === 'Escape' && held) { stop(); take(null); draw(); return true; }
      return false;
    },
  };
  return {
    welcome() { board = NEW_BOARD; past = []; future = []; pockets = NEW_BOARD.spaces.length; fights = false; latest = came = null; heardOf = false; turns.clear(); overs.clear(); sent = []; stop(); take(null); },
    changed() {
      // Most changes are things out in the world, which the board doesn't show.
      const { bag, worn } = game;
      if (seen.bag === bag && seen.worn === worn) return;
      seen = { bag, worn };
      good = lately = null; if (held?.what === 'piece' && held.from < 0 && !game.bag[held.item]) take(null); draw();
    },
    news(news) {
      const m = news as PatchworkNews;
      if ('fights' in m) { fights = m.fights; if (fights) { stop(); take(null); } draw(); return; }
      const next = unpack(m.board);
      if (!next) return;
      const heard = pockets !== m.pockets || everPlaced !== m.placed;
      // The one that a new level brought is last in the list.
      if (heardOf && m.pockets > pockets) { came = next.spaces.at(-1) ?? null; if (open) latest = came; }
      heardOf = true; pockets = m.pockets; everPlaced = m.placed;
      // The answer to one's own change is what is shown already. After quick changes, the answers to the earlier ones are out of date.
      const answers = sent.indexOf(JSON.stringify(pack(next)));
      sent = answers < 0 ? [] : sent.slice(answers + 1);
      if (sent.length) { if (heard) draw(); return; }
      const ways = JSON.stringify(layouts.map(pack));
      layouts = m.layouts.flatMap(b => unpack(b) ?? []);
      // It is drawn like this already.
      if (answers >= 0 && !heard && sameBoard(next, board) && JSON.stringify(layouts.map(pack)) === ways) return;
      if (!sameBoard(next, board)) {
        // They put on something else, here or in the bag. That can be undone like any other change.
        if (board.pieces.length && !isFor(board, wornOn(next))) { past = [...past.slice(-60), board]; dropped = { swap: { board: next, ...between(board.pieces.filter(p => isPatch(p.item)), next.pieces.filter(p => isPatch(p.item))) }, placed: null }; } else past = [];
        board = next; future = []; take(null);
      }
      draw();
    },
  };
};
