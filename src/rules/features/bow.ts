// The Wooden Bow, for damage from afar: two quick shots, then a longer draw that looses three in a fan. Each arrow stops in the first enemy it meets and stays there for a moment, or in the ground. None of them pushes anybody.
// The Birch Bow, the bow of the second tier, shoots one arrow, then two side by side, and then a slow one that goes through everybody.
import type { Adventure, Note } from '../adventure';
import type { Player } from '../world';
import { buildOf, type Element, type SlotBuild } from './build';
import { BROKEN, CASTS, enemiesNear, foesIn, grandOf, impsIn, isDown, moveIn, STRUCK, SWUNG, WEAPONS, weaponOf, wield, type Foe } from './combat';
import type { Feature } from './feature';
import { wornBy } from './gear';
import { glowOf } from './glow';
import { wrap, type Imp } from './imps';
import { round } from '../numbers';
import { dealsAs } from './sources';

/** Distances in tiles, times in milliseconds, speeds in tiles for each second. */
export const BOW = {
  reach: 8.8, speed: 41.6, wide: 0.3,
  /** Which way the three of the long draw go, in radians. */
  fan: [-0.2, 0, 0.2],
  /** What each further arrow of the same shot does to the same enemy. */
  again: 0.4,
  /** The two of the Birch Bow fly this far apart. */
  beside: 0.34,
  /** The Wooden Bow's one heavy arrow: how fast it is, and how far beside its way it still hits. It flies straight on and fades at the end. */
  heavy: { speed: 62, wide: 0.55 },
  /** They are gone this long after they came down. */
  fades: 1500,
} as const;

/** The Emberwood Crossbow. last: which move is the huge bolt. wide: how far it bursts, in tiles, and part: how much of its damage that does to the others. */
export const HUGE = { last: WEAPONS.emberwood_crossbow.moves.length - 1, wide: 2, part: 0.8 };

type Enemy = Imp | Foe;
export type BowNews =
  /** far: where each comes down. lies: how long it stays there. n: arrows in this shot. */
  | { t: 'shot'; by: number; arrows: readonly (readonly [id: number, x: number, z: number, dir: number, far: number])[]; lies: number; kind: 'quick' | 'fan' | 'twin' | 'ray'; element: Element | null; /** The Wooden Bow's one big arrow. */ heavy?: true; /** How many enemies each goes through. */ through?: number }
  | { t: 'gone'; ids: readonly number[] }
  /** An arrow stopped in somebody, whose middle is here. imp: the number of a small enemy. turn: which way the arrow points, measured from the way that enemy faces. */
  | { t: 'stuck'; id: number; imp: number | null; x: number; z: number; turn: number }
  /** Whoever it was in is beaten, and it falls down here. */
  | { t: 'fell'; id: number; x: number; z: number; lies: number }
  /** An arrow hit somebody. n: how many of this shot so far. */
  | { t: 'pierced'; by: number; x: number; z: number; dir: number; n: number }
  /** The crossbow's huge bolt bursts here, over everyone within `wide` tiles. */
  | { t: 'bursts'; id: number; by: number; x: number; z: number; wide: number; element: Element | null };

/** What arrows that were loosed together share, so that three of them don't do three times the damage to one enemy. */
interface Shot { hits: Map<Enemy, number>; move: number; swung: boolean }
interface Bursts { wide: number; part: number }
interface Arrow { id: number; by: Player; x: number; z: number; dir: number; left: number; damage: number; again: number; shot: Shot; hit: Set<Enemy>; until: number; state: 'flies' | 'lies' | 'stuck'; /** How many more it goes through. */ through: number; push: number; heavy: boolean; in: Enemy | null; /** It bursts where it ends: so far, in tiles, and with this part of its damage. */ bursts: Bursts | null; /** From a right click. */ right: boolean }
interface State { arrows: Arrow[]; later: { at: number; by: Player; /** Which way, where the browser said so shortly before. */ aim?: number; run: (aim?: number) => void }[]; next: number }
const states = new WeakMap<Adventure, State>();
const stateOf = (adventure: Adventure): State => states.get(adventure) ?? states.set(adventure, { arrows: [], later: [], next: 1 }).get(adventure)!;
const tell = (adventure: Adventure, news: BowNews) => adventure.news('bow', news as unknown as Note);
const tenth = (n: number) => Math.round(n * 10) / 10;
const alive = (adventure: Adventure, who: Enemy) => ('kind' in who ? who.hp > 0 && who.state !== 'dead' && impsIn(adventure).has(who.id) : foesIn(adventure).has(who));
export const might = (adventure: Adventure, player: Player, piece: SlotBuild | null | undefined) => (piece ? piece.stronger * (piece.twice ? 1.5 : 1) : 1) * glowOf(adventure, player);

export function loose(adventure: Adventure, player: Player, dirs: readonly number[], what: { damage: number; again: number; reach: number; move: number; kind: Extract<BowNews, { t: 'shot' }>['kind']; element: Element | null; through?: number; push?: number; heavy?: true; bursts?: Bursts; right?: true; /** All of them go the same way, this far apart. */ beside?: number }) {
  const state = stateOf(adventure), { land } = adventure, shot: Shot = { hits: new Map(), move: what.move, swung: false };
  const arrows = dirs.map((dir, i): Arrow => {
    const aside = (i - (dirs.length - 1) / 2) * (what.beside ?? 0), x = player.x + Math.cos(dir) * aside, z = player.z - Math.sin(dir) * aside;
    // Walls and trunks don't move, so everyone knows from the start where it comes down.
    let far = 0;
    while (far < what.reach && !land.stopsShot(x + Math.sin(dir) * (far + 0.1), z + Math.cos(dir) * (far + 0.1), 0.06)) far += 0.1;
    return { id: state.next++, by: player, x, z, dir, left: far, damage: what.damage, again: what.again, shot, hit: new Set(), until: 0, state: 'flies', through: what.through ?? 0, push: what.push ?? 0, heavy: !!what.heavy, in: null, bursts: what.bursts ?? null, right: !!what.right };
  });
  state.arrows.push(...arrows);
  tell(adventure, { t: 'shot', by: player.id, arrows: arrows.map(a => [a.id, round(a.x), round(a.z), round(a.dir), round(a.left)] as const), lies: BOW.fades, kind: what.kind, element: what.element, ...(what.heavy && { heavy: true }), ...(what.through && { through: what.through }) });
}

const LAST = WEAPONS.willow_bow.moves.length - 1;
/** The Wooden Bow's right click: one arrow through everybody, which throws them back. It counts as the end of a combo. */
export const shootHeavy = (adventure: Adventure, player: Player, dir: number, { damage, push, reach, element }: { damage: number; push: number; reach: number; element: Element | null }) =>
  loose(adventure, player, [dir], { damage, again: 1, reach, move: LAST, kind: 'ray', element, through: 99, push, heavy: true });
CASTS.willow_bow = CASTS.ramhorn_bow = CASTS.emberwood_crossbow = (adventure, player, _at, quick, dir, move, into) => {
  const state = stateOf(adventure), name = weaponOf(wornBy(adventure, player)), grand = grandOf(adventure, player), { contact } = moveIn(name, move, grand.finale);
  // It is loosed also when someone dashes meanwhile. Only a fall ends it.
  state.later.push({ at: adventure.now + (contact - into) / quick, by: player, run: (aimed = dir) => {
    const dir = aimed, { weapon } = buildOf(adventure, player).slots, power = might(adventure, player, weapon) * grand.power, { damage, reach: own = WEAPONS[name].reach } = moveIn(name, move), reach = own * (weapon?.bigger ?? 1) * grand.reach, element = weapon?.element ?? null;
    if (weaponOf(wornBy(adventure, player)) !== name) return;
    if (name === 'emberwood_crossbow') loose(adventure, player, [dir], { damage: damage * power, again: 1, reach, move, kind: move === HUGE.last ? 'ray' : 'quick', element, ...(move === HUGE.last && { bursts: { wide: HUGE.wide * (weapon?.bigger ?? 1) * grand.reach, part: HUGE.part } }) });
    else if (name === 'ramhorn_bow' && move) {
      if (move === LAST) loose(adventure, player, [dir], { damage: damage * power, again: 1, reach, move, kind: 'ray', element, through: 99 });
      else loose(adventure, player, [dir, dir], { damage: damage * power, again: 1, reach, move, kind: 'twin', element, beside: BOW.beside });
    } else loose(adventure, player, move === LAST ? BOW.fan.map(a => dir + a) : [dir], { damage: damage * power, again: BOW.again, reach, move, kind: move === LAST ? 'fan' : 'quick', element });
  } });
};

BROKEN.push((adventure, player) => { const state = stateOf(adventure), had = state.later.length; state.later = state.later.filter(l => l.by !== player); return state.later.length < had; });

/** An arrow on its way out meets somebody and stays in them. */
function strike(adventure: Adventure, a: Arrow, who: Enemy) {
  const n = a.shot.hits.get(who) ?? 0, damage = tenth(a.damage * (n ? a.again : 1)), { move } = a.shot, player = a.by;
  a.hit.add(who); a.shot.hits.set(who, n + 1);
  tell(adventure, { t: 'pierced', by: player.id, x: round(who.x), z: round(who.z), dir: round(a.dir), n: n + 1 });
  dealsAs(a.heavy || a.right ? 'ability' : 'swing', () => { wield(adventure, player, who, a.dir, { damage, stagger: a.push ? WEAPONS.willow_bow.special.stagger : n ? 2 : 5, push: a.push, still: true }); });
  a.until = adventure.now + BOW.fades;
  if (a.through) a.through--;
  else if (alive(adventure, who)) { a.state = 'stuck'; a.in = who; tell(adventure, { t: 'stuck', id: a.id, imp: 'kind' in who ? who.id : null, x: round(who.x), z: round(who.z), turn: round('kind' in who ? a.dir - who.facing : a.dir) }); }
  else fall(adventure, a);
  // Only the first that lands counts as the last blow of the combo, or a fan would end it three times.
  const first = !a.shot.swung; a.shot.swung = true;
  for (const heard of STRUCK) heard(adventure, { player, who, damage, dir: a.dir, move: first ? move : 0 });
  if (first) for (const heard of SWUNG) heard(adventure, { player, damage, dir: a.dir, move });
  burst(adventure, a, who);
}
/** Whoever stands around the end of its way gets a part of it. met: who has had all of it. */
function burst(adventure: Adventure, a: Arrow, met: Enemy | null) {
  if (!a.bursts) return;
  const { wide, part } = a.bursts, { x, z } = met ?? a;
  a.bursts = null;
  tell(adventure, { t: 'bursts', id: a.id, by: a.by.id, x: round(x), z: round(z), wide: round(wide), element: buildOf(adventure, a.by).slots.weapon?.element ?? null });
  for (const who of enemiesNear(adventure, { x, z }, wide)) if (who !== met && alive(adventure, who)) dealsAs('swing', () => { wield(adventure, a.by, who, Math.atan2(who.x - x, who.z - z), { damage: tenth(a.damage * part), stagger: 8, push: 0, still: true }); });
}
function fall(adventure: Adventure, a: Arrow) {
  a.state = 'lies'; a.in = null;
  tell(adventure, { t: 'fell', id: a.id, x: round(a.x), z: round(a.z), lies: a.until - adventure.now });
}

export const bow: Feature = {
  gear: true,
  left(adventure, player) { const s = stateOf(adventure); s.arrows = s.arrows.filter(a => a.by !== player); s.later = s.later.filter(l => l.by !== player); },
  /** A long draw goes on following the mouse, and this is where it ended up. */
  ask(adventure, player, { aim }) {
    const shot = stateOf(adventure).later.find(l => l.by === player);
    if (shot && typeof aim === 'number' && Number.isFinite(aim)) shot.aim = wrap(aim);
  },
  step(adventure) {
    const state = stateOf(adventure), { now } = adventure, due = state.later.filter(l => l.at <= now + 1);
    if (due.length) { state.later = state.later.filter(l => !due.includes(l)); for (const { by, aim, run } of due) if (!isDown(adventure, by)) run(aim); }
    if (!state.arrows.length) return;
    const gone = new Set<Arrow>(), PART = 0.19;
    for (const a of state.arrows) {
      if (a.state === 'flies') {
        for (let go = (a.heavy ? BOW.heavy.speed : BOW.speed) / 20; go > 0 && a.left > 0 && a.state === 'flies'; go -= PART) {
          const part = Math.min(PART, go, a.left); a.x += Math.sin(a.dir) * part; a.z += Math.cos(a.dir) * part; a.left -= part;
          const who = enemiesNear(adventure, a, a.heavy ? BOW.heavy.wide : BOW.wide).find(o => !a.hit.has(o) && alive(adventure, o));
          if (who) strike(adventure, a, who);
        }
        if (a.state === 'flies' && a.left <= 0.001) {
          a.state = 'lies'; a.until = now + BOW.fades;
          burst(adventure, a, null);
          // A shot into thin air still ends the combo.
          if (!a.shot.swung) { a.shot.swung = true; for (const heard of SWUNG) heard(adventure, { player: a.by, damage: a.damage, dir: a.dir, move: a.shot.move }); }
        }
      } else if (a.state === 'lies') { if (now >= a.until) gone.add(a); }
      else if (a.state === 'stuck') { if (now >= a.until) gone.add(a); else if (!alive(adventure, a.in!)) fall(adventure, a); else { a.x = a.in!.x; a.z = a.in!.z; } }
    }
    if (gone.size) state.arrows = state.arrows.filter(a => !gone.has(a));
    const lost = [...gone].map(a => a.id);
    if (lost.length) tell(adventure, { t: 'gone', ids: lost });
  },
};
