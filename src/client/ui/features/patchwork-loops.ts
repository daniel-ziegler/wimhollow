// The places on gear where patches connect (rules/patch-spots.ts). Nothing counts them or marks one as used: a patch that is connected is part of the weapon there, and that is all one sees. Two ways to draw it are on trial in the lab (spots-try.ts).
import { STRONG } from '../../../rules/strong-edge';
import { cellsOf, edgeOf, elementOf, FIELD, spotsAt, strongAt, WAYS, wornIn, type Cell, type Placed, type Working } from '../../../rules/patchwork';
import { SLOT_COLORS } from '../kinds';
import { clothFor, dark, gearCloth, LINE } from './patchwork-cloth';

/** fits: a cut in the edge, and the patch has a tab that fills it. cloth: the cloth of the weapon reaches out, and runs on below the patch. */
export type Joins = 'fits' | 'cloth';
export const isJoins = (value: unknown): value is Joins => value === 'fits' || value === 'cloth';
export const JOINS: { as: Joins } = { as: 'fits' };

const Q = 64, GOLD = '#ffc93d';
/** free: nothing there. invites: what is in hand would work there. shut: something else is in the way. joined: a patch is connected. */
type State = 'free' | 'invites' | 'shut' | 'joined';
interface Place { readonly x: number; readonly y: number; readonly way: number; readonly state: State }
/** Drawn around the middle of the edge there, with the weapon at the left and the patch at the right. */
const put = ({ x, y, way, state }: Place, html: string) => (html ? `<g class="place ${state}" transform="translate(${(x + 0.5 + WAYS[way]![0] / 2) * Q} ${(y + 0.5 + WAYS[way]![1] / 2) * Q}) rotate(${way * 90})">${html}</g>` : '');

// ---- fits ----
/** A round tab with a neck, as on a puzzle piece. */
const tab = (from: number) => `M${from} -7H-1.500C-3.500 -7.500 -4 -11 -9 -11A11 11 0 0 0 -9 11C-4 11 -3.500 7.500 -1.500 7H${from}`;
const CUT: Readonly<Record<State, string>> = {
  free: `<path d="${tab(3)}" fill="#efe8da"/><path d="M-19 -4A11 11 0 0 1 -9 -11C-4 -11 -3.500 -7.500 -1.500 -7H3V-3.500H-2.500C-5 -4 -5 -7 -9 -7A8 8 0 0 0 -16.500 -2.500Z" fill="#c2b193"/><path d="${tab(3)}" fill="none" stroke="${LINE}" stroke-width="2.6" stroke-linejoin="round"/>`,
  invites: `<path d="${tab(3)}" fill="#ffe9a6" stroke="${GOLD}" stroke-width="8" stroke-linejoin="round"/><path d="${tab(3)}" fill="#fff3c9" stroke="${LINE}" stroke-width="2.6" stroke-linejoin="round"/>`,
  shut: `<path d="${tab(0)}" fill="#3a2f45" fill-opacity=".34"/><path d="${tab(0)}" fill="none" stroke="${LINE}" stroke-opacity=".7" stroke-width="2.200"/>`,
  joined: '',
};
// ---- cloth ----
const reach = (far: number, wide: number) => `M-6 ${-wide}H${far - 9}Q${far} ${-wide} ${far} ${-wide + 9}V${wide - 9}Q${far} ${wide} ${far - 9} ${wide}H-6`;
const flap = (color: string, invites: boolean) => { const far = invites ? 24 : 15, wide = 19; return `${invites ? `<path d="${reach(far, wide)}" fill="none" stroke="${GOLD}" stroke-width="9" stroke-linejoin="round"/>` : ''}<path d="${reach(far, wide)}" fill="${color}" stroke="${dark(color, 0.5)}" stroke-width="2.600" stroke-linejoin="round"/><path d="M-2 ${-wide + 5}H${far - 11}Q${far - 5} ${-wide + 5} ${far - 5} ${-wide + 11}V${wide - 11}Q${far - 5} ${wide - 5} ${far - 11} ${wide - 5}H-2" fill="none" stroke="#ffe3c4" stroke-width="2.200" stroke-dasharray="5 4.500" stroke-linecap="round"/>`; };

/** What is drawn for the places of a board or a piece: below all pieces, below the arrows, and how far the arrow of each connected patch goes on into the weapon. */
export interface Drawn { readonly below: string; readonly over: string; readonly moves: ReadonlyMap<number, number>; /** Gear with places, which shows no dots. */ readonly has: ReadonlySet<number> }
const NONE: Drawn = { below: '', over: '', moves: new Map(), has: new Set() };
const colorOf = (p: Placed) => SLOT_COLORS[wornIn(p.item)!];

// ---- the strong place ----
const STAR = 'M0 -6.500L1.900 -2.100L6.600 -1.700L3 1.400L4.100 6L0 3.500L-4.100 6L-3 1.400L-6.600 -1.700L-1.900 -2.100Z';
/** A golden notch with a star, so that one sees at a glance where a patch works twice as well. Once it is filled, the patch has a golden tab there. */
const gold = (fill: string, star: string) => `<path d="${tab(3)}" fill="${fill}" stroke="${LINE}" stroke-width="2.6" stroke-linejoin="round"/><path d="${STAR}" transform="translate(-10 0) scale(.95)" fill="${star}" stroke="${LINE}" stroke-width="1.200" stroke-linejoin="round"/>`;
const NOTCH: Readonly<Record<State, string>> = {
  free: gold('#c99a2e', '#fff0b8'), shut: gold('#8d7f6a', '#cfc4ad'), joined: gold(GOLD, '#fffbe6'),
  invites: `<path d="${tab(3)}" fill="none" stroke="#fff3c9" stroke-width="10" stroke-linejoin="round"/>${gold(GOLD, '#fffbe6')}`,
};
/** On trial (rules/strong-edge.ts): the cloth of each piece of gear grows below all patches that do something for it, and its strong place is a golden notch. */
function strongOnes(pieces: readonly Placed[], does: Working, good: ReadonlySet<number>, owner: (c: Cell) => number | undefined): Drawn {
  const below: string[] = [], over: string[] = [];
  const helps = (from: number, to: number) => does.arrows.some(a => a.from === from && a.to === to && a.state === 'on') || does.currents.some(c => c.from === from && c.to === to);
  pieces.forEach((piece, id) => {
    const s = strongAt(piece);
    if (!s) return;
    for (const [n, p] of pieces.entries()) if (!wornIn(p.item) && helps(n, id)) below.push(gearCloth([...cellsOf(piece), ...cellsOf(p)], colorOf(piece)));
    const outside: Cell = [s.x + WAYS[s.way]![0], s.y + WAYS[s.way]![1]], there = s.edge < 0 ? undefined : owner(outside);
    const state: State = does.strong.get(id) === there && there !== undefined ? 'joined' : s.edge < 0 || there !== undefined ? 'shut' : good.has(outside[1] * FIELD + outside[0]) ? 'invites' : 'free';
    over.push(put({ x: s.x, y: s.y, way: s.way, state }, NOTCH[state]));
  });
  return { below: below.join(''), over: over.join(''), moves: new Map(), has: new Set() };
}

/** Those of a piece that lies nowhere yet. */
export function loopsAlone(placed: Placed): { below: string; over: string } {
  if (STRONG.on) { const s = strongAt(placed); return { below: '', over: s ? put({ x: s.x, y: s.y, way: s.way, state: 'free' }, NOTCH.free) : '' }; }
  const places = (spotsAt(placed) ?? []).map(({ x, y, way }): Place => ({ x, y, way, state: 'free' }));
  return JOINS.as === 'cloth' ? { below: places.map(p => put(p, flap(colorOf(placed), false))).join(''), over: '' } : { below: '', over: places.map(p => put(p, CUT.free)).join('') };
}
/** good: the squares where what is in hand would work. */
export function loopsOf(pieces: readonly Placed[], does: Working, good: ReadonlySet<number>, owner: (c: Cell) => number | undefined): Drawn {
  if (STRONG.on) return strongOnes(pieces, does, good, owner);
  if (!pieces.some(p => spotsAt(p))) return NONE;
  const below: string[] = [], over: string[] = [], moves = new Map<number, number>(), has = new Set<number>();
  pieces.forEach((piece, id) => {
    const spots = spotsAt(piece);
    if (!spots) return;
    has.add(id);
    const used = new Map(does.arrows.filter(a => a.to === id && a.state === 'on').map(a => [edgeOf(a.x, a.y, a.way), a.from]));
    const places = spots.flatMap((s): Place[] => {
      const outside: Cell = [s.x + WAYS[s.way]![0], s.y + WAYS[s.way]![1]], there = s.edge < 0 ? undefined : owner(outside), joined = used.has(s.edge);
      // An element only has to touch, and its arrow lies there.
      if (there !== undefined && elementOf(pieces[there]!.item) && !joined) return [];
      return [{ x: s.x, y: s.y, way: s.way, state: joined ? 'joined' : s.edge < 0 || there !== undefined ? 'shut' : good.has(outside[1] * FIELD + outside[0]) ? 'invites' : 'free' }];
    });
    const color = colorOf(piece);
    if (JOINS.as === 'cloth') {
      const own = spots.flatMap(s => used.get(s.edge) ?? []);
      below.push(places.filter(p => p.state === 'free' || p.state === 'invites').map(p => put(p, flap(color, p.state === 'invites'))).join(''));
      if (own.length) below.push(gearCloth([...cellsOf(piece), ...[...new Set(own)].flatMap(n => cellsOf(pieces[n]!))], color));
    } else {
      over.push(places.map(p => put(p, p.state === 'joined' ? `<path d="${tab(9)}" fill="${clothFor(wornIn(piece.item))}" stroke="${LINE}" stroke-width="2.600" stroke-linejoin="round"/>` : CUT[p.state])).join(''));
      for (const s of spots) if (used.has(s.edge)) moves.set(s.edge, 12.5);
    }
  });
  return { below: below.join(''), over: over.join(''), moves, has };
}
