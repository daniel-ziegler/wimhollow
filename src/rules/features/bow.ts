// The Thistle Bow and the Spool Quiver: a pair for damage from afar. The Silver Bow, the bow of the second tier, shoots one arrow, then two side by side, and then a slow one that goes through everybody.
// - The bow: two quick shots, then a longer draw that looses three in a fan. Each arrow stops in the first enemy it meets and stays there, or in the ground. None of them pushes anybody.
// - The quiver: right click winds all of them back at once, out of whoever they are stuck in and through whoever stands in between. Your next shot then looses them all.
// So enemies and the ground fill up with arrows while you shoot, and the question is where you stand when you call them.
import type { Adventure, Note } from '../adventure';
import type { ItemId } from '../items';
import type { Player } from '../world';
import { ABILITIES, type Ability } from './abilities';
import { buildOf, type Element, type SlotBuild } from './build';
import { borrow } from './buckle';
import { CASTS, enemiesNear, kinOf,  foesIn, harm, healthOf, impsIn, isDown, moveIn, STRUCK, stun, SWUNG, WEAPONS, weaponOf, zap, type Foe } from './combat';
import type { Feature } from './feature';
import { wornBy } from './gear';
import { glowOf } from './glow';
import { heal, neediest } from './healing';
import { wrap, type Imp } from './imps';
import { far as gap, round } from '../numbers';

/** Distances in tiles, times in milliseconds, speeds in tiles for each second. */
export const BOW = {
  reach: 6.8, speed: 32, wide: 0.3,
  /** Which way the three of the long draw go, in radians. */
  fan: [-0.2, 0, 0.2],
  /** What each further arrow of the same shot does to the same enemy. */
  again: 0.4,
  /** The two of the Silver Bow fly this far apart. */
  beside: 0.34,
  /** Without a quiver they are gone this long after they came down. */
  fades: 1500,
} as const;
export const QUIVER = {
  /** The most that lie around, and for how long. */
  most: 10, lies: 10_000,
  /** The way back. They tremble for a moment first. `again` is what each further one does to the same enemy. */
  damage: 7, again: 0.35, speed: 20, wide: 0.45, trembles: 130, caught: 0.45, wait: 4500,
  /** So many through one enemy stun it. */
  stitch: 3, stun: 1000,
  /** The shot after that: how long you can keep them, how wide the fan is at most, and when it is loosed. */
  holds: 5000, volley: { damage: 11, again: 0.25, each: 0.11, widest: 0.95, contact: 110 },
  /** With another main hand it throws this many when none lie around. */
  throws: 3,
  /** Fire: what each burning arrow does around it. Lightning: what the lines between arrows do. Life: health for each hit on the way back, and the most. */
  every: 500, burn: 1, burnNear: 0.75, burnMost: 3, line: 2.5, lineFar: 4.5, lineWide: 0.3, heals: 1, healsMost: 10,
} as const;

type Enemy = Imp | Foe;
export type BowNews =
  /** far: where each comes down. lies: how long it stays there. n: arrows in this shot. */
  | { t: 'shot'; by: number; arrows: readonly (readonly [id: number, x: number, z: number, dir: number, far: number])[]; lies: number; kind: 'quick' | 'fan' | 'twin' | 'ray' | 'volley' | 'throw'; element: Element | null; /** How many enemies each goes through. */ through?: number }
  | { t: 'back'; by: number; ids: readonly number[] }
  | { t: 'gone'; ids: readonly number[] }
  /** Someone's next shot looses this many, until so long from now. 0 when they are gone. */
  | { t: 'nocked'; by: number; count: number }
  /** An arrow stopped in somebody, whose middle is here. imp: the number of a small enemy. turn: which way the arrow points, measured from the way that enemy faces. */
  | { t: 'stuck'; id: number; imp: number | null; x: number; z: number; turn: number }
  /** Whoever it was in is beaten, and it falls down here. */
  | { t: 'fell'; id: number; x: number; z: number; lies: number }
  /** An arrow hit somebody. n: how many of this shot so far. back: on its way back, when they go through everyone. */
  | { t: 'pierced'; by: number; x: number; z: number; dir: number; n: number; back: boolean; stitched: boolean };

/** What arrows that were loosed together share, so that ten of them don't do ten times the damage to one enemy. */
interface Shot { hits: Map<Enemy, number>; move: number | null; swung: boolean; healed: number }
interface Arrow { id: number; by: Player; x: number; z: number; dir: number; left: number; damage: number; again: number; shot: Shot; hit: Set<Enemy>; until: number; state: 'flies' | 'lies' | 'stuck' | 'back'; /** How many more it goes through. */ through: number; from: number; in: Enemy | null }
interface State { arrows: Arrow[]; nocked: Map<Player, { count: number; until: number }>; later: { at: number; by: Player; /** Which way, where the browser said so shortly before. */ aim?: number; run: (aim?: number) => void }[]; next: number; ticks: number; coming: Map<Player, number> }
const states = new WeakMap<Adventure, State>();
const stateOf = (adventure: Adventure): State => states.get(adventure) ?? states.set(adventure, { arrows: [], nocked: new Map(), later: [], next: 1, ticks: 0, coming: new Map() }).get(adventure)!;
const tell = (adventure: Adventure, news: BowNews) => adventure.news('bow', news as unknown as Note);
const tenth = (n: number) => Math.round(n * 10) / 10;
const alive = (adventure: Adventure, who: Enemy) => ('kind' in who ? who.hp > 0 && who.state !== 'dead' && impsIn(adventure).has(who.id) : foesIn(adventure).has(who));
const might = (adventure: Adventure, player: Player, piece: SlotBuild | null | undefined) => (piece ? piece.stronger * (piece.twice ? 1.5 : 1) : 1) * glowOf(adventure, player);
const quiverOf = (adventure: Adventure, player: Player) => { const piece = buildOf(adventure, player).slots.offhand; return piece?.item === 'spool_quiver' ? piece : null; };
const newShot = (move: number | null): Shot => ({ hits: new Map(), move, swung: false, healed: 0 });

function loose(adventure: Adventure, player: Player, dirs: readonly number[], what: { damage: number; again: number; reach: number; move: number | null; kind: Extract<BowNews, { t: 'shot' }>['kind']; element: Element | null; through?: number; /** All of them go the same way, this far apart. */ beside?: number }) {
  const state = stateOf(adventure), { land } = adventure, lies = quiverOf(adventure, player) ? QUIVER.lies : BOW.fades, shot = newShot(what.move);
  const arrows = dirs.map((dir, i): Arrow => {
    const aside = (i - (dirs.length - 1) / 2) * (what.beside ?? 0), x = player.x + Math.cos(dir) * aside, z = player.z - Math.sin(dir) * aside;
    // Walls and trunks don't move, so everyone knows from the start where it comes down.
    let far = 0;
    while (far < what.reach && !land.stopsShot(x + Math.sin(dir) * (far + 0.1), z + Math.cos(dir) * (far + 0.1), 0.06)) far += 0.1;
    return { id: state.next++, by: player, x, z, dir, left: far, damage: what.damage, again: what.again, shot, hit: new Set(), until: 0, state: 'flies', through: what.through ?? 0, from: 0, in: null };
  });
  state.arrows.push(...arrows);
  tell(adventure, { t: 'shot', by: player.id, arrows: arrows.map(a => [a.id, round(a.x), round(a.z), round(a.dir), round(a.left)] as const), lies, kind: what.kind, element: what.element, ...(what.through && { through: what.through }) });
}

const LAST = WEAPONS.willow_bow.moves.length - 1;
CASTS.willow_bow = CASTS.ramhorn_bow = (adventure, player, _at, quick, dir, move) => {
  const state = stateOf(adventure), nocked = state.nocked.get(player), many = nocked?.count ?? 0;
  if (many) { state.nocked.delete(player); tell(adventure, { t: 'nocked', by: player.id, count: 0 }); }
  const name = weaponOf(wornBy(adventure, player)), contact = many ? QUIVER.volley.contact : moveIn(name, move).contact;
  // It is loosed also when someone dashes meanwhile. Only a fall ends it.
  state.later.push({ at: adventure.now + contact / quick, by: player, run: (aimed = dir) => {
    const dir = aimed, { weapon, offhand } = buildOf(adventure, player).slots, power = might(adventure, player, weapon), { damage, reach: own = WEAPONS[name].reach } = moveIn(name, move), reach = own * (weapon?.bigger ?? 1), element = offhand?.item === 'spool_quiver' && offhand.element || weapon?.element || null;
    if (weaponOf(wornBy(adventure, player)) !== name) return;
    if (many) {
      const { volley } = QUIVER, wide = Math.min(volley.widest, volley.each * (many - 1));
      loose(adventure, player, Array.from({ length: many }, (_, i) => dir + (many > 1 ? (i / (many - 1) - 0.5) * wide : 0)), { damage: volley.damage * power, again: volley.again, reach: WEAPONS[name].reach * (weapon?.bigger ?? 1), move, kind: 'volley', element });
    } else if (name === 'ramhorn_bow' && move) {
      if (move === LAST) loose(adventure, player, [dir], { damage: damage * power, again: 1, reach, move, kind: 'ray', element, through: 99 });
      else loose(adventure, player, [dir, dir], { damage: damage * power, again: 1, reach, move, kind: 'twin', element, beside: BOW.beside });
    } else loose(adventure, player, move === LAST ? BOW.fan.map(a => dir + a) : [dir], { damage: damage * power, again: BOW.again, reach, move, kind: move === LAST ? 'fan' : 'quick', element });
  } });
};

/** Someone's arrow stays where it is for so long. */
const staysFor = (adventure: Adventure, a: Arrow) => (quiverOf(adventure, a.by) ? QUIVER.lies : BOW.fades);
/** An arrow on its way out meets somebody and stays in them. */
function strike(adventure: Adventure, a: Arrow, who: Enemy) {
  const n = a.shot.hits.get(who) ?? 0, damage = tenth(a.damage * (n ? a.again : 1)), { move } = a.shot, player = a.by;
  a.hit.add(who); a.shot.hits.set(who, n + 1);
  tell(adventure, { t: 'pierced', by: player.id, x: round(who.x), z: round(who.z), dir: round(a.dir), n: n + 1, back: false, stitched: false });
  zap(adventure, player, who, a.dir, { damage, stagger: n ? 2 : 5, push: 0, still: true });
  a.until = adventure.now + staysFor(adventure, a);
  if (a.through) a.through--;
  else if (alive(adventure, who)) { a.state = 'stuck'; a.in = who; tell(adventure, { t: 'stuck', id: a.id, imp: 'kind' in who ? who.id : null, x: round(who.x), z: round(who.z), turn: round('kind' in who ? a.dir - who.facing : a.dir) }); }
  else fall(adventure, a);
  if (move === null) return;
  // Only the first that lands counts as the last blow of the combo, or a fan would end it three times.
  const first = !a.shot.swung; a.shot.swung = true;
  for (const heard of STRUCK) heard(adventure, { player, who, damage, dir: a.dir, move: first ? move : 0 });
  if (first) for (const heard of SWUNG) heard(adventure, { player, damage, dir: a.dir, move });
}
function fall(adventure: Adventure, a: Arrow) {
  a.state = 'lies'; a.in = null;
  tell(adventure, { t: 'fell', id: a.id, x: round(a.x), z: round(a.z), lies: a.until - adventure.now });
}
/** And one on its way back. It goes through everyone, first of all through whoever it was in. */
function sew(adventure: Adventure, a: Arrow, who: Enemy) {
  const n = a.shot.hits.get(who) ?? 0, player = a.by, piece = quiverOf(adventure, player), stitched = n + 1 === QUIVER.stitch;
  a.hit.add(who); a.shot.hits.set(who, n + 1);
  tell(adventure, { t: 'pierced', by: player.id, x: round(who.x), z: round(who.z), dir: round(a.dir), n: n + 1, back: true, stitched });
  if (stitched) stun(adventure, who, QUIVER.stun);
  harm(adventure, player, who, tenth(QUIVER.damage * might(adventure, player, piece) * (n ? QUIVER.again : 1)), piece);
  if (piece?.element === 'life' && a.shot.healed < QUIVER.healsMost) {
    a.shot.healed += QUIVER.heals;
    const share = (p: Player) => { const { health, most } = healthOf(adventure, p); return health / most; }, friend = neediest(adventure, player, 9, [player]);
    heal(adventure, player, friend && share(friend) < share(player) ? friend : player, QUIVER.heals * piece.stronger, 'lent', piece);
  }
}

const wind: Ability = {
  wait: QUIVER.wait,
  use(adventure, player, { dir }, piece) {
    const state = stateOf(adventure), mine = state.arrows.filter(a => a.by === player && a.state !== 'back');
    if (!mine.length) {
      if (kinOf(weaponOf(wornBy(adventure, player))) === 'willow_bow') return false;
      loose(adventure, player, Array.from({ length: QUIVER.throws }, (_, i) => dir + (i - (QUIVER.throws - 1) / 2) * 0.2), { damage: QUIVER.damage * might(adventure, player, piece), again: QUIVER.again, reach: BOW.reach * piece.bigger, move: null, kind: 'throw', element: piece.element });
      // They can be called as soon as they lie there.
      return false;
    }
    const shot = newShot(null);
    for (const a of mine) { a.state = 'back'; a.in = null; a.from = adventure.now + QUIVER.trembles; a.until = adventure.now + 3000; a.shot = shot; a.hit = new Set(); }
    state.coming.set(player, 0);
    tell(adventure, { t: 'back', by: player.id, ids: mine.map(a => a.id) });
    borrow(adventure, player, 'offhand', player, dir);
    return true;
  },
};
Object.assign(ABILITIES as { [I in ItemId]?: Ability }, { spool_quiver: wind });

/** How far a spot is from the line between two others. */
function offLine(p: { x: number; z: number }, a: { x: number; z: number }, b: { x: number; z: number }) {
  const dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(p.x - a.x - dx * t, p.z - a.z - dz * t);
}
/** Which of someone's lying arrows lightning runs between: each to the closest one that came down before it. */
export function linesOf<T extends { x: number; z: number }>(lying: readonly T[]): [T, T][] {
  return lying.flatMap((a, i): [T, T][] => { const to = lying.slice(0, i).map(b => ({ b, far: gap(a, b) })).filter(o => o.far <= QUIVER.lineFar && o.far > 0.2).sort((p, q) => p.far - q.far)[0]; return to ? [[a, to.b]] : []; });
}
/** What arrows with a pendant do while they lie there or are stuck in somebody. */
function smoulder(adventure: Adventure, player: Player, lying: readonly Arrow[]) {
  const piece = quiverOf(adventure, player);
  if (!piece || (piece.element !== 'fire' && piece.element !== 'lightning')) return;
  const power = might(adventure, player, piece), lines = piece.element === 'lightning' ? linesOf(lying) : [];
  for (const who of enemiesNear(adventure, player, 14)) {
    const wide = 'radius' in who ? who.radius : 0.3;
    const damage = piece.element === 'fire' ? Math.min(QUIVER.burnMost, lying.filter(a => gap(a, who) < QUIVER.burnNear * piece.bigger + wide).length) * QUIVER.burn : lines.some(([a, b]) => offLine(who, a, b) < QUIVER.lineWide * piece.bigger + wide) ? QUIVER.line : 0;
    if (damage) harm(adventure, player, who, tenth(damage * power), piece);
  }
}

export const bow: Feature = {
  gear: true,
  left(adventure, player) { const s = stateOf(adventure); s.arrows = s.arrows.filter(a => a.by !== player); s.later = s.later.filter(l => l.by !== player); s.nocked.delete(player); s.coming.delete(player); },
  /** A long draw goes on following the mouse, and this is where it ended up. */
  ask(adventure, player, { aim }) {
    const shot = stateOf(adventure).later.find(l => l.by === player);
    if (shot && typeof aim === 'number' && Number.isFinite(aim)) shot.aim = wrap(aim);
  },
  step(adventure) {
    const state = stateOf(adventure), { now } = adventure, due = state.later.filter(l => l.at <= now + 1);
    if (due.length) { state.later = state.later.filter(l => !due.includes(l)); for (const { by, aim, run } of due) if (!isDown(adventure, by)) run(aim); }
    for (const [player, { until }] of state.nocked) if (now >= until || isDown(adventure, player)) { state.nocked.delete(player); tell(adventure, { t: 'nocked', by: player.id, count: 0 }); }
    if (!state.arrows.length) return;
    const gone = new Set<Arrow>(), PART = 0.19;
    for (const a of state.arrows) {
      if (a.state === 'flies') {
        for (let go = BOW.speed / 20; go > 0 && a.left > 0 && a.state === 'flies'; go -= PART) {
          const part = Math.min(PART, go, a.left); a.x += Math.sin(a.dir) * part; a.z += Math.cos(a.dir) * part; a.left -= part;
          const who = enemiesNear(adventure, a, BOW.wide).find(o => !a.hit.has(o) && alive(adventure, o));
          if (who) strike(adventure, a, who);
        }
        if (a.state === 'flies' && a.left <= 0.001) {
          a.state = 'lies'; a.until = now + staysFor(adventure, a);
          // A shot into thin air still ends the combo.
          if (a.shot.move !== null && !a.shot.swung) { a.shot.swung = true; for (const heard of SWUNG) heard(adventure, { player: a.by, damage: a.damage, dir: a.dir, move: a.shot.move }); }
        }
      } else if (a.state === 'lies') { if (now >= a.until) gone.add(a); }
      else if (a.state === 'stuck') { if (now >= a.until) gone.add(a); else if (!alive(adventure, a.in!)) fall(adventure, a); else { a.x = a.in!.x; a.z = a.in!.z; } }
      else if (now >= a.from) {
        for (let go = QUIVER.speed / 20; go > 0; go -= PART) {
          const left = gap(a, a.by), part = Math.min(PART, go);
          if (left <= QUIVER.caught) { gone.add(a); state.coming.set(a.by, (state.coming.get(a.by) ?? 0) + 1); break; }
          a.dir = Math.atan2(a.by.x - a.x, a.by.z - a.z); a.x += Math.sin(a.dir) * part; a.z += Math.cos(a.dir) * part;
          for (const who of enemiesNear(adventure, a, QUIVER.wide * (quiverOf(adventure, a.by)?.bigger ?? 1))) if (!a.hit.has(who) && alive(adventure, who)) sew(adventure, a, who);
        }
        if (now >= a.until) gone.add(a);
      }
    }
    if (gone.size) state.arrows = state.arrows.filter(a => !gone.has(a));
    const lost = [...gone].filter(a => a.state !== 'back').map(a => a.id);
    for (const player of new Set(state.arrows.map(a => a.by))) {
      const lying = state.arrows.filter(a => a.by === player && (a.state === 'lies' || a.state === 'stuck'));
      for (const a of lying.slice(0, Math.max(0, lying.length - QUIVER.most))) { state.arrows.splice(state.arrows.indexOf(a), 1); lost.push(a.id); }
      if (state.ticks % (QUIVER.every / 50) === 0) smoulder(adventure, player, lying);
    }
    state.ticks++;
    if (lost.length) tell(adventure, { t: 'gone', ids: lost });
    // Once the last one is back they are all on the string.
    for (const [player, count] of state.coming) if (!state.arrows.some(a => a.by === player && a.state === 'back')) {
      state.coming.delete(player);
      if (!count || kinOf(weaponOf(wornBy(adventure, player))) !== 'willow_bow') continue;
      state.nocked.set(player, { count: Math.min(QUIVER.most, count), until: now + QUIVER.holds });
      tell(adventure, { t: 'nocked', by: player.id, count: Math.min(QUIVER.most, count) });
    }
  },
};
