// The magic bolts of the Silver Staff's right click. Without an element it is one plain bolt that bursts at the first enemy. Each element makes something else of it: a cone of flames, a garden, a whirlwind, a hole that pulls, a small sun.
// BOLTS describes all of them by what they do, and the rest of this file only knows those words. A new one is a line there, and so is a change to one.
// The staff itself, and how it is charged, is in storm-staff.ts. How they look is in client/view/features/magic-bolts.ts.
import type { Adventure } from '../adventure';
import { STEP_MS } from '../config';
import { far as gap, round } from '../numbers';
import { SPIRIT } from '../spirit';
import { TENDS } from '../patch-touch';
import type { Player } from '../world';
import { buildOf, type Element, type SlotBuild } from './build';
import { enemiesNear, harm, isDown, STRUCK, SWUNG, WEAPONS, wield, type Foe } from './combat';
import { heal } from './healing';
import { wrap, type Imp } from './imps';
import { soak } from './stacks';
import { tellTier } from './tier-news';
import { afterMeeting, meets, metOf } from './meeting';
import { slowly } from './simmer';
import { dealsAs } from './sources';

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
  /** With `through`: it takes whoever it meets along with it, hits them again and again, and throws them out where it ends. part: of each of those hits. */
  carries?: { every: number; part: number };
  /** Nothing flies. It pours out of the staff for so long, in a cone that goes along with whoever holds it. far: in tiles. half: how wide to each side, in radians. part: of all its hits on the nearest enemy together. */
  pours?: { lasts: number; every: number; far: Grows; half: Grows; part: number } & Spares;
  /** Stays where it hits or ends, or where the mouse points if that is nearer, and does something again and again to everyone so close by. */
  stays?: Stays;
  /** It takes so many times as long as a plain one until the next. */
  waits?: number;
}
/** What hits many again and again can be hard on one of them, the nearest or whoever the bolt hit, and spare the rest. others: how much of the damage everyone else gets, also of what bursts at the end. stacks, more: how many stacks of its element that one gets, and everyone else. What hits them after that leaves no more, doesn't renew them, and does nothing that stacks do with a hit. */
interface Spares { others: number; stacks: Grows; more: Grows }
/** part: of all that it does to one enemy together. pulls: toward its middle. heals: friends in it, this much each time. shoots: small bolts that look for an enemy up to so far away, one at a time, instead of hitting everyone. */
export interface Stays extends Partial<Spares> { lasts: number; every: Grows; wide: Grows; part: number; pulls?: true; heals?: Grows; shoots?: { speed: number; size: number } }
/** How many times as wide a full charge makes what bursts, and what drags. What is drawn goes by the same width as what is hit. */
export const CHARGED = { bursts: 3 };
/** null: it is there at once and jumps on from enemy to enemy, see storm-staff.ts. */
export const BOLTS: Record<Element | 'none', BoltWay | null> = {
  none: { speed: 34, size: [0.28, 0.45], part: 1, push: [1, 5], bursts: { wide: 1, part: 0.5 } },
  // Its Burn is a fixed amount, so all in all slightly more than a plain bolt, on one enemy and on six.
  fire: { speed: 0, size: [0, 0], part: 1, push: [0, 0], pours: { lasts: 1750, every: 250, far: [3.6, 6.5], half: [0.38, 0.62], part: 0.4, others: 0.4, stacks: [2, 3], more: [1, 2] }, waits: 2.4 },
  lightning: null,
  life: { speed: 29, size: [0.3, 0.45], part: 0.4, push: [0, 0], seeks: 6, stays: { lasts: 4000, every: [500, 500], wide: [1.7, 3.2], part: 0.7, heals: [1.2, 2.4] }, waits: 2.7 },
  wind: { speed: 11, size: [0.8, 1.5], part: 0.3, push: [6, 11], through: true, carries: { every: 250, part: 0.14 }, waits: 1.4 },
  shadow: { speed: 29, size: [0.35, 0.5], part: 0.4, push: [0, 0], stays: { lasts: 1500, every: [250, 250], wide: [2.4, 4.6], part: 0.5, pulls: true, others: 0.75, stacks: [3, 5], more: [1, 2] }, bursts: { wide: 1.2, part: 0.3 }, waits: 1.8 },
  radiance: { speed: 34, size: [0.42, 0.6], part: 0.4, push: [0, 0], stays: { lasts: 2000, every: [400, 200], wide: [4.5, 6], part: 1.1, shoots: { speed: 16, size: 0.3 } }, waits: 1.8 },
};
/** One of a pair of numbers, by how far it was charged. */
export const grown = ([quick, full]: Grows, charge: number) => quick + (full - quick) * charge;
/** How far around it bursts, in tiles. 0 if it doesn't. */
export const widthOf = ({ bursts }: BoltWay, charge: number) => (bursts ? bursts.wide * grown([1, CHARGED.bursts], charge) : 0);
/** With lightning, a full charge leaves so many Charges more than the one of its hit. With that many they go off at once. */
export const SPARKS = { more: 4 };
/** How far ahead of the middle of whoever throws it a ball begins to fly: where the end of the staff is in front of them. */
export const TIP = 1.9;
/** Where it leaves the staff, how fast an enemy that is dragged has to be to go one tile, and how far ahead and to the side one that seeks looks. */
export const START = 0.5;
const TILE = 8, SEES = { far: 6, wide: 1.2 };
const LAST = WEAPONS.storm_staff.moves.length - 1;

type Enemy = Imp | Foe;
/** What a press sent out: one bolt, and whatever comes of it. heard: those whose first hit counted as one of the staff. All others only put on what its element does. */
interface Press { by: Player; piece: SlotBuild; damage: number; stagger: number; charge: number; heard: Set<Enemy>; struck: boolean; /** How many stacks a cone has put on each so far. */ stacks: Map<Enemy, number>; /** A patch threw it, so it is no blow of the weapon and sets nothing off. */ flung?: true; /** This part of it jumps on to the nearest other enemy, once. */ jumps?: number }
/** met: whom it doesn't hit again. */
interface Orb { id: number; press: Press; way: BoltWay; x: number; z: number; dir: number; left: number; size: number; part: number; small: boolean; met: Set<Enemy>; next: number; /** It is still on the staff until then. lead: what it has to go at once as it leaves, along the staff. */ starts: number; lead: number }
/** What pours out of a staff, or stays somewhere. */
interface Lasting { /** Whom the bolt hit that brought it. */ first?: Enemy | null; press: Press; way: BoltWay; x: number; z: number; /** Which way it began to pour. */ dir?: number; from: number; next: number; count: number }
interface State { next: number; orbs: Orb[]; lasting: Lasting[] }
const states = new WeakMap<Adventure, State>();
const stateOf = (adventure: Adventure): State => states.get(adventure) ?? states.set(adventure, { next: 1, orbs: [], lasting: [] }).get(adventure)!;
const wideOf = (who: Enemy) => ('radius' in who ? who.radius : 0.3);
const wayTo = (from: { x: number; z: number }, to: { x: number; z: number }) => Math.atan2(to.x - from.x, to.z - from.z);

function send(adventure: Adventure, press: Press, way: BoltWay, from: { x: number; z: number }, dir: number, far: number, size: number, part: number, small = false, met = new Set<Enemy>(), rest = 0, lead = 0) {
  const state = stateOf(adventure), orb: Orb = { id: state.next++, press, way, x: from.x, z: from.z, dir, left: far, size, part, small, met, next: 0, starts: adventure.now + rest, lead };
  state.orbs.push(orb);
  tellTier(adventure, { t: 'orb', by: press.by.id, x: round(from.x), z: round(from.z), id: orb.id, element: press.piece.element, dir: round(dir), far: round(far), speed: way.speed, size: round(size), power: round(press.charge), small, ...(press.flung && { flung: true as const }), ...(rest > 0 && { in: Math.round(rest) }) });
}
/** One press of someone's staff. stagger and damage: of a full hit. far: how far it can fly. to: how far away the mouse points, if it does. rest: for how long it is still on the staff, in milliseconds. */
export function shoot(adventure: Adventure, by: Player, piece: SlotBuild, way: BoltWay, dir: number, far: number, damage: number, stagger: number, charge: number, to: number | null = null, rest = 0) {
  const press: Press = { by, piece, damage, stagger, charge, heard: new Set(), struck: false, stacks: new Map() };
  if (way.pours) {
    stateOf(adventure).lasting.push({ press, way, x: by.x, z: by.z, dir, from: adventure.now, next: adventure.now, count: 0 });
    tellTier(adventure, { t: 'pours', by: by.id, x: round(by.x), z: round(by.z), element: piece.element, dir: round(dir), power: round(charge), ...coneOf(way.pours, piece, charge), lasts: way.pours.lasts });
    return;
  }
  // Nobody shoots through a wall right in front of them.
  const free = !adventure.land.stopsShot(by.x + Math.sin(dir) * START, by.z + Math.cos(dir) * START, 0.06), start = free ? START : 0;
  send(adventure, press, way, { x: by.x + Math.sin(dir) * start, z: by.z + Math.cos(dir) * start }, dir, way.stays && to !== null ? Math.max(0.1, Math.min(far, to - start)) : far, grown(way.size, charge) * piece.bigger, way.part, false, new Set(), rest, TIP - start);
}
/** The plain bolt that a patch throws (casts.ts). It throws nobody back, as with its Fireball. */
export function flingBolt(adventure: Adventure, by: Player, dir: number, damage: number, own: readonly Element[], might = 1) {
  const { weapon } = buildOf(adventure, by).slots, way = BOLTS.none!;
  if (!weapon) return;
  const piece: SlotBuild = { ...weapon, elements: own, element: own[0] ?? null, might, bigger: 1 }, start = adventure.land.stopsShot(by.x + Math.sin(dir) * START, by.z + Math.cos(dir) * START, 0.06) ? 0 : START;
  send(adventure, { by, piece, damage, stagger: 0, charge: 0, heard: new Set(), struck: false, stacks: new Map(), flung: true, jumps: buildOf(adventure, by).tends.bolt.jumps ?? 0 }, way, { x: by.x + Math.sin(dir) * start, z: by.z + Math.cos(dir) * start }, dir, 9, way.size[1], way.part);
}
const coneOf = ({ far, half }: NonNullable<BoltWay['pours']>, piece: SlotBuild, charge: number) => ({ far: round(grown(far, charge) * piece.bigger), half: round(grown(half, charge)) });
/** soft: it neither pushes nor stops them. stacks: how many hits of a press leave a stack of its element. Any other element on the staff leaves one, with the first. Only the first hit of a press on somebody counts as one of the staff, or a cone of flames would set off everything seven times. */
function strike(adventure: Adventure, press: Press, who: Enemy, dir: number, part: number, push: number, { drag = false, soft = false, stacks = Infinity } = {}) {
  const { by: player, heard, piece } = press, damage = round(press.damage * part), move = heard.size ? 0 : LAST;
  if (press.flung) dealsAs('ability', () => { harm(adventure, player, who, damage); }); else if (soft) dealsAs('ability', () => { slowly(adventure, player, who, damage, much => { harm(adventure, player, who, much); }); }); else wield(adventure, player, who, dir, { damage, stagger: press.stagger * part, push, ...(!push && { still: true }), ...(drag && push > 0 && { drag }) });
  if (press.flung) { if (piece.elements.length) soak(adventure, player, piece.elements, [{ who, damage }], false, piece.might); return; }
  const has = press.stacks.get(who) ?? 0; press.stacks.set(who, has + 1);
  if (heard.has(who)) { if (SPIRIT.on && has < stacks) soak(adventure, player, piece.elements.slice(0, 1), [{ who, damage }]); return; }
  heard.add(who);
  for (const hears of STRUCK) hears(adventure, { player, who, damage, dir, move });
}
/** What counts as the end of the swing, once for each press. */
function counts(adventure: Adventure, press: Press) {
  if (press.struck || press.flung) return;
  press.struck = true;
  for (const heard of SWUNG) heard(adventure, { player: press.by, damage: press.damage, dir: press.by.facing, move: LAST + 1 });
}
/** Everyone whom something so wide around here reaches, the nearest first. */
const within = (adventure: Adventure, at: { x: number; z: number }, wide: number) => enemiesNear(adventure, at, wide + 2).filter(who => gap(who, at) - wideOf(who) <= wide);
/** What the browser calls it when it asks where the drawn one is (meeting.ts). */
export const shotOf = ({ id }: { id: number }) => `orb ${id % 40}`;
/** It hit somebody or got to its end, and does all that it does there. */
function ends(adventure: Adventure, orb: Orb, first: Enemy | null) {
  const { press, way, dir, part, small } = orb, { charge, piece, by } = press, { stays, carries } = way;
  // Around the middle of whoever it hit, not where it touched them. Taken before the blow throws them.
  const at = first ? { x: first.x, z: first.z } : { x: orb.x, z: orb.z };
  // What stays bursts only once it is over.
  const wide = small || stays ? 0 : widthOf(way, charge) * piece.bigger, near = wide ? within(adventure, at, wide).filter(who => who !== first) : [];
  const lasts = small ? null : stays, hits = () => {
    if (first) strike(adventure, press, first, dir, part, grown(way.push, charge), { soft: small });
    for (const who of near) strike(adventure, press, who, wayTo(at, who), part * way.bursts!.part, grown(way.push, charge));
    const next = first && press.jumps ? enemiesNear(adventure, first, TENDS.jumps.hits).find(who => who !== first && !('aside' in who && who.aside)) : undefined;
    if (next) send(adventure, { ...press, damage: press.damage * press.jumps!, jumps: 0, heard: new Set(), stacks: new Map() }, { ...way, seeks: 9, size: [0.18, 0.18], bursts: { wide: 0, part: 0 } }, at, wayTo(at, next), gap(at, next) + 1.5, 0.18, part, true, new Set([first!]));
    if (carries) for (const who of within(adventure, at, orb.size)) strike(adventure, press, who, wayTo(at, who), carries.part, grown(way.push, charge));
    tellTier(adventure, { t: 'spent', by: by.id, x: round(at.x), z: round(at.z), id: orb.id, wide: round(lasts ? grown(lasts.wide, charge) * piece.bigger : wide), hits: near.length + (first ? 1 : 0), met: first && ('kind' in first ? first.id : 0), lasts: lasts?.lasts ?? 0, ends: round(lasts ? widthOf(way, charge) * piece.bigger : 0) });
  };
  // Everything that one hit does shows in the picture in which the drawn ball touches them.
  if (first) meets(adventure, by, shotOf(orb), metOf(first), hits); else hits();
  if (lasts) stateOf(adventure).lasting.push({ press, way, first, ...at, from: adventure.now, next: adventure.now + grown(lasts.every, charge), count: 0 });
  if (first) afterMeeting(adventure, by, () => { counts(adventure, press); }); else counts(adventure, press);
}
/** Moves it for one step. Returns whether it goes on. */
function fly(adventure: Adventure, orb: Orb): boolean {
  const { way, press, met } = orb, { carries } = way;
  if (adventure.now < orb.starts) return true;
  // It goes along with whoever still has it on their staff, and is at the staff's end as it leaves.
  const { lead } = orb, far = way.speed * STEP_MS / 1000 + lead;
  if (lead) { orb.lead = 0; orb.x = press.by.x + Math.sin(orb.dir) * (TIP - lead); orb.z = press.by.z + Math.cos(orb.dir) * (TIP - lead); }
  if (way.seeks) {
    const to = enemiesNear(adventure, orb, SEES.far).find(who => !met.has(who) && Math.abs(wrap(wayTo(orb, who) - orb.dir)) < SEES.wide), most = way.seeks * STEP_MS / 1000;
    if (to) { const turn = Math.max(-most, Math.min(most, wrap(wayTo(orb, to) - orb.dir))); if (Math.abs(turn) > 0.01) { orb.dir = wrap(orb.dir + turn); tellTier(adventure, { t: 'bends', by: press.by.id, x: round(orb.x), z: round(orb.z), id: orb.id, dir: round(orb.dir) }); } }
  }
  // In small pieces, so that it can't pass through a thin wall or a small enemy.
  for (let parts = Math.ceil(far / 0.2), i = 0; i < parts; i++) {
    const long = Math.min(far / parts, orb.left), x = orb.x + Math.sin(orb.dir) * long, z = orb.z + Math.cos(orb.dir) * long;
    if (adventure.land.stopsShot(x, z, 0.1)) { ends(adventure, orb, null); return false; }
    orb.x = x; orb.z = z; orb.left -= long;
    const touching = within(adventure, orb, orb.size).filter(who => !met.has(who));
    if (way.through) { for (const who of touching) { met.add(who); meets(adventure, press.by, shotOf(orb), metOf(who), () => { strike(adventure, press, who, orb.dir, orb.part, grown(way.push, press.charge)); }); } if (touching.length) counts(adventure, press); }
    else if (touching.length) { ends(adventure, orb, touching[0]!); return false; }
    if (orb.left <= 0.001) { ends(adventure, orb, null); return false; }
  }
  if (carries && adventure.now >= orb.next) {
    orb.next = adventure.now + carries.every;
    // To where its middle will be by the next time.
    const on = way.speed * carries.every / 1000, to = { x: orb.x + Math.sin(orb.dir) * on, z: orb.z + Math.cos(orb.dir) * on };
    for (const who of within(adventure, orb, orb.size)) if (press.heard.has(who)) strike(adventure, press, who, wayTo(who, to), carries.part, gap(who, to) * TILE, { drag: true });
  }
  return true;
}
/** Whether trunks or walls stand between two spots. */
export function covered({ land }: Adventure, from: { x: number; z: number }, to: { x: number; z: number }) {
  const all = gap(from, to);
  for (let on = 0.4; on < all - 0.4; on += 0.15) if (land.stopsShot(from.x + (to.x - from.x) * on / all, from.z + (to.z - from.z) * on / all, 0.06)) return true;
  return false;
}
/** What one of its hits does to whoever it is meant for, and to everyone else: which part of the damage, and up to how many stacks. */
const sparing = ({ others = 1, stacks, more }: Partial<Spares>, main: boolean, charge: number) => { const many = main ? stacks : more; return { much: main ? 1 : others, stacks: many ? Math.round(grown(many, charge)) : Infinity }; };
/** What pours or stays does its next bit. Returns whether it goes on. */
function goesOn(adventure: Adventure, one: Lasting): boolean {
  const { press, way, from } = one, { by, piece, charge } = press, { now } = adventure, { pours, stays, bursts } = way;
  if (pours) {
    if (isDown(adventure, by)) return false;
    if (now < one.next) return true;
    one.next += pours.every; one.count++;
    const { far, half } = coneOf(pours, piece, charge), many = Math.round(pours.lasts / pours.every);
    // It gets out to its end within the first moments, as it is drawn.
    const out = Math.min(far, far * (0.55 + 0.45 * one.count / 2));
    // Without a mouse they look where they walk, so it goes on toward whom it was meant for until they do.
    const faces = by.face === null && one.dir !== undefined && gap(one, by) < 0.1 ? one.dir : by.facing;
    let hits = 0;
    for (const who of within(adventure, by, out)) {
      const away = gap(who, by), off = Math.abs(wrap(wayTo(by, who) - faces));
      if (off > half + Math.asin(Math.min(1, wideOf(who) / Math.max(0.01, away))) || covered(adventure, by, who)) continue;
      const { much, stacks } = sparing(pours, !hits, charge);
      strike(adventure, press, who, wayTo(by, who), pours.part * much / many, 0, { soft: true, stacks }); hits++;
    }
    if (hits) counts(adventure, press);
    return one.count < many;
  }
  if (!stays) return false;
  const every = grown(stays.every, charge), many = Math.round(stays.lasts / every), wide = grown(stays.wide, charge) * piece.bigger;
  const sharesFor = (near: Enemy[]) => { const main = one.first && near.includes(one.first) ? one.first : near[0]; return near.map(who => ({ who, ...sparing(stays, who === main, charge) })); };
  if (one.count < many && now >= one.next) {
    one.next += every; one.count++;
    const near = within(adventure, one, wide), part = stays.part / many;
    if (stays.shoots) {
      // One after the other, so that all of them get some.
      const who = near.filter(o => !covered(adventure, one, o)), to = who[one.count % Math.max(1, who.length)];
      if (to) send(adventure, press, { speed: stays.shoots.speed, size: [stays.shoots.size, stays.shoots.size], part, push: [0, 0], seeks: 9 }, one, wayTo(one, to), gap(one, to) + 1.5, stays.shoots.size, part, true);
    } else for (const { who, much, stacks } of sharesFor(near)) {
      if (stays.pulls) strike(adventure, press, who, wayTo(who, one), part * much, Math.max(0, gap(who, one) - 0.4) * TILE * 0.45, { drag: true, stacks });
      else strike(adventure, press, who, wayTo(one, who), part * much, 0, { soft: true, stacks });
    }
    if (stays.heals) for (const friend of adventure.players.values()) if (!isDown(adventure, friend) && gap(friend, one) <= wide) heal(adventure, by, friend, grown(stays.heals, charge) * piece.efficacy, 'staff', piece);
  }
  if (now < from + stays.lasts) return true;
  if (bursts) for (const { who, much, stacks } of sharesFor(within(adventure, one, widthOf(way, charge) * piece.bigger))) strike(adventure, press, who, wayTo(one, who), bursts.part * much, 5, { stacks });
  return false;
}
export function stepBolts(adventure: Adventure) {
  const state = stateOf(adventure), { orbs, lasting } = state;
  if (!orbs.length && !lasting.length) return;
  // Those that begin in this step go on from the next one.
  state.orbs = []; state.lasting = [];
  const on = orbs.filter(orb => fly(adventure, orb)), stay = lasting.filter(one => goesOn(adventure, one));
  state.orbs.unshift(...on); state.lasting.unshift(...stay);
}
/** Someone left. */
export function clearBolts(adventure: Adventure, player: Player) { const state = stateOf(adventure); state.orbs = state.orbs.filter(o => o.press.by !== player); state.lasting = state.lasting.filter(o => o.press.by !== player); }
