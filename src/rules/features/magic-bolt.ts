// The magic bolts of the Silver Staff's right click. Without an element it is one plain bolt that bursts at the first enemy. Each element makes another one of it.
// BOLTS describes all of them by what they do, and the rest of this file only knows those words. A new one is a line there, and so is a change to one.
// The staff itself, and how it is charged, is in storm-staff.ts. How they look is in client/view/features/magic-bolts.ts.
import type { Adventure } from '../adventure';
import { STEP_MS } from '../config';
import { far as gap, round } from '../numbers';
import type { Player } from '../world';
import type { Element, SlotBuild } from './build';
import { enemiesNear, STRUCK, SWUNG, WEAPONS, zap, type Foe } from './combat';
import { heal, neediest } from './healing';
import { mendOnWay } from './helping';
import { wrap, type Imp } from './imps';
import { tellTier } from './tier-news';

/** Two numbers: for a quick press, and for a full charge. Distances in tiles. */
type Grows = readonly [quick: number, full: number];
/** speed: tiles a second. size: how far to each side it hits. part: of the staff's damage. push: how hard it throws whoever it hits. */
export interface BoltWay {
  speed: number; size: Grows; part: number; push: Grows;
  /** Goes through everyone on its way. */
  through?: true;
  /** Bends toward the nearest enemy ahead by so much, in radians a second. */
  seeks?: number;
  /** Bursts where it hits or ends: hits everyone so close by, for this part of its damage. wide: for a quick press. CHARGED says how it grows. */
  bursts?: { wide: number; part: number };
  /** Drags everyone so close by together where it hits or ends, also for a quick press. */
  drags?: { wide: number };
  /** Splits where it hits or ends: into so many small ones that fly on for `far` tiles, spread over `fan` radians to each side, and look for others. */
  splits?: { into: Grows; far: number; fan: number; part: number };
  /** Whoever is hurt the most within `reach` of where it hit gets so much health. */
  heals?: { much: Grows; reach: number };
}
/** How many times as wide a full charge makes what bursts, and what drags. What is drawn goes by the same width as what is hit. */
export const CHARGED = { bursts: 2.5, drags: 2 };
/** null: it is there at once and jumps on from enemy to enemy, see storm-staff.ts. */
export const BOLTS: Record<Element | 'none', BoltWay | null> = {
  none: { speed: 17, size: [0.28, 0.45], part: 1, push: [1, 5], bursts: { wide: 1, part: 0.5 } },
  fire: { speed: 9, size: [0.35, 0.5], part: 1, push: [1, 3], bursts: { wide: 1.6, part: 0.7 } },
  lightning: null,
  life: { speed: 11, size: [0.3, 0.45], part: 0.8, push: [0, 1], seeks: 5, heals: { much: [6, 14], reach: 9 } },
  wind: { speed: 21, size: [0.8, 1.2], part: 0.7, push: [6, 11], through: true },
  shadow: { speed: 6.5, size: [0.35, 0.5], part: 0.8, push: [0, 0], drags: { wide: 2.4 }, bursts: { wide: 1.2, part: 0.5 } },
  radiance: { speed: 14, size: [0.42, 0.6], part: 0.8, push: [0, 2], splits: { into: [4, 7], far: 4.5, fan: 2.3, part: 0.4 } },
};
/** One of a pair of numbers, by how far it was charged. */
export const grown = ([quick, full]: Grows, charge: number) => quick + (full - quick) * charge;
/** How far around it reaches where it hits or ends, in tiles. 0 if it does nothing there. */
export const widthOf = ({ bursts, drags }: BoltWay, charge: number) => Math.max(bursts ? bursts.wide * grown([1, CHARGED.bursts], charge) : 0, drags ? drags.wide * grown([1, CHARGED.drags], charge) : 0);
/** Where it leaves the staff, how fast an enemy that is dragged has to be to go one tile, and how far ahead and to the side one that seeks looks. */
const START = 0.5, TILE = 8, SEES = { far: 6, wide: 1.2 };
const LAST = WEAPONS.storm_staff.moves.length - 1;

type Enemy = Imp | Foe;
/** What a press sent out: one bolt, and whatever it splits into. */
interface Press { by: Player; piece: SlotBuild; damage: number; stagger: number; charge: number; met: Set<Enemy>; /** Friends whom a Helping Hand healed with it. */ healed: Set<Player>; struck: boolean }
interface Orb { id: number; press: Press; way: BoltWay; x: number; z: number; dir: number; left: number; size: number; part: number; small: boolean }
interface State { next: number; orbs: Orb[] }
const states = new WeakMap<Adventure, State>();
const stateOf = (adventure: Adventure): State => states.get(adventure) ?? states.set(adventure, { next: 1, orbs: [] }).get(adventure)!;
const wideOf = (who: Enemy) => ('radius' in who ? who.radius : 0.3);
const wayTo = (from: { x: number; z: number }, to: { x: number; z: number }) => Math.atan2(to.x - from.x, to.z - from.z);

function send(adventure: Adventure, press: Press, way: BoltWay, from: { x: number; z: number }, dir: number, far: number, size: number, part: number, small = false) {
  const state = stateOf(adventure), orb: Orb = { id: state.next++, press, way, x: from.x, z: from.z, dir, left: far, size, part, small };
  state.orbs.push(orb);
  tellTier(adventure, { t: 'orb', by: press.by.id, x: round(from.x), z: round(from.z), id: orb.id, element: press.piece.element, dir: round(dir), far: round(far), speed: way.speed, size: round(size), power: round(press.charge), small });
}
/** One bolt from someone's staff. stagger and damage: of a full hit. */
export function shoot(adventure: Adventure, by: Player, piece: SlotBuild, way: BoltWay, dir: number, far: number, damage: number, stagger: number, charge: number) {
  const press: Press = { by, piece, damage, stagger, charge, met: new Set(), healed: new Set(), struck: false };
  // Nobody shoots through a wall right in front of them.
  const free = !adventure.land.stopsShot(by.x + Math.sin(dir) * START, by.z + Math.cos(dir) * START, 0.06), start = free ? START : 0;
  send(adventure, press, way, { x: by.x + Math.sin(dir) * start, z: by.z + Math.cos(dir) * start }, dir, far, grown(way.size, charge) * piece.bigger, way.part);
}
function strike(adventure: Adventure, { press }: Orb, who: Enemy, dir: number, part: number, push: number, drag = false) {
  const { by: player, met } = press, damage = round(press.damage * part), move = met.size ? 0 : LAST;
  met.add(who);
  zap(adventure, player, who, dir, { damage, stagger: press.stagger * part, push, ...(!push && { still: true }), ...(drag && push > 0 && { drag }) });
  for (const heard of STRUCK) heard(adventure, { player, who, damage, dir, move });
}
/** What counts as the end of the swing, once for each press. */
function counts(adventure: Adventure, { press }: Orb) {
  if (press.struck) return;
  press.struck = true;
  for (const heard of SWUNG) heard(adventure, { player: press.by, damage: press.damage, dir: press.by.facing, move: LAST + 1 });
}
/** It hit somebody or got to its end, and does all that it does there. */
function ends(adventure: Adventure, orb: Orb, first: Enemy | null) {
  const { press, way, x, z, dir, part, small } = orb, { charge, piece, by } = press, at = { x, z };
  const wide = small ? 0 : widthOf(way, charge) * piece.bigger;
  const near = wide ? enemiesNear(adventure, at, wide + 2).filter(who => who !== first && !press.met.has(who) && gap(who, at) - wideOf(who) <= wide) : [];
  if (first) strike(adventure, orb, first, dir, part, grown(way.push, charge));
  for (const who of near) {
    if (way.drags) strike(adventure, orb, who, wayTo(who, at), part * (way.bursts?.part ?? 1), Math.max(0, gap(who, at) - 0.5) * TILE, true);
    else strike(adventure, orb, who, wayTo(at, who), part * (way.bursts?.part ?? 1), grown(way.push, charge));
  }
  let mended = 0;
  if (way.heals && first) {
    const to = neediest(adventure, at, way.heals.reach, []);
    if (to && heal(adventure, by, to, grown(way.heals.much, charge) * piece.efficacy, 'staff', piece)) mended = to.id;
  }
  tellTier(adventure, { t: 'spent', by: by.id, x: round(x), z: round(z), id: orb.id, wide: round(wide), hits: near.length + (first ? 1 : 0), met: first && 'kind' in first ? first.id : 0, mended });
  if (way.splits && !small) {
    const { into, far, fan, part: less } = way.splits, many = Math.round(grown(into, charge));
    for (let i = 0; i < many; i++) send(adventure, press, { ...way, seeks: 3 }, at, wrap(dir + (many > 1 ? i / (many - 1) * 2 - 1 : 0) * fan), far * piece.bigger, orb.size * 0.6, part * less, true);
  }
  counts(adventure, orb);
}
/** Moves it for one step. Returns whether it goes on. */
function fly(adventure: Adventure, orb: Orb): boolean {
  const { way, press: { met } } = orb, far = way.speed * STEP_MS / 1000;
  if (way.seeks) {
    const to = enemiesNear(adventure, orb, SEES.far).find(who => !met.has(who) && Math.abs(wrap(wayTo(orb, who) - orb.dir)) < SEES.wide), most = way.seeks * STEP_MS / 1000;
    if (to) { const turn = Math.max(-most, Math.min(most, wrap(wayTo(orb, to) - orb.dir))); if (Math.abs(turn) > 0.01) { orb.dir = wrap(orb.dir + turn); tellTier(adventure, { t: 'bends', by: orb.press.by.id, x: round(orb.x), z: round(orb.z), id: orb.id, dir: round(orb.dir) }); } }
  }
  // In small pieces, so that it can't pass through a thin wall or a small enemy.
  for (let parts = Math.ceil(far / 0.2), i = 0; i < parts; i++) {
    const long = Math.min(far / parts, orb.left), x = orb.x + Math.sin(orb.dir) * long, z = orb.z + Math.cos(orb.dir) * long;
    if (adventure.land.stopsShot(x, z, 0.1)) { ends(adventure, orb, null); return false; }
    mendOnWay(adventure, orb.press.by, orb.press.piece, orb, { x, z }, orb.size, orb.press.charge, orb.press.healed);
    orb.x = x; orb.z = z; orb.left -= long;
    const touching = enemiesNear(adventure, orb, orb.size + 2).filter(who => !met.has(who) && gap(who, orb) - wideOf(who) <= orb.size);
    if (way.through) { for (const who of touching) strike(adventure, orb, who, orb.dir, orb.part, grown(way.push, orb.press.charge)); if (touching.length) counts(adventure, orb); }
    else if (touching.length) { ends(adventure, orb, touching[0]!); return false; }
    if (orb.left <= 0.001) { ends(adventure, orb, null); return false; }
  }
  return true;
}
export function stepBolts(adventure: Adventure) {
  const state = stateOf(adventure), all = state.orbs;
  if (!all.length) return;
  // Those that one splits into begin with the next step.
  state.orbs = [];
  const on = all.filter(orb => fly(adventure, orb));
  state.orbs.unshift(...on);
}
/** Someone left. */
export function clearBolts(adventure: Adventure, player: Player) { const state = stateOf(adventure); state.orbs = state.orbs.filter(o => o.press.by !== player); }
