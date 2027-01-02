// The Buckle joins two of main hand, off-hand and boots on the board. Finishing a move with one of them uses the other for free, where the first one hit. Only in worlds with gear.
// Nothing here sets off another borrowed move, because these hits don't count as blows.
import { STEP_MS, WALK_SPEED } from '../config';
import type { Adventure, Note } from '../adventure';
import type { BetweenNews } from './between';
import { lacksQuiver, type ItemId, type WearSlot } from '../items';
import type { Player } from '../world';
import { buildOf, type Element, type SlotBuild } from './build';
import { twiceOf } from './way-numbers';
import { enemiesNear, isDown, stun, SWUNG, WEAPONS, weaponOf, zap } from './combat';
import { strike, type Through } from './echoes';
import { addAll } from './elements';
import type { Feature } from './feature';
import { wornBy } from './gear';
import { glowOf } from './glow';
import { CAST, heal, livens, neediest } from './healing';
import { wrap } from './imps';
import { round as tidy } from '../numbers';

/** Each of the two borrows a move this often at most, in milliseconds. */
export const BORROW = 3000;
/** Distances in tiles. arc: how far to each side it hits, and Math.PI is all around. push: about 6.5 for each tile. */
interface Hit { damage: number; reach: number; arc: number; push: number; stagger: number; daze?: number }
export const LENT = {
  hits: {
    thorn_sword: { damage: 8, reach: 1.9, arc: 1.2, push: 1.6, stagger: 6 },
    greatsword: { damage: 9, reach: 2.4, arc: 1.2, push: 2, stagger: 8 },
    acorn_maul: { damage: 8, reach: 2.2, arc: Math.PI, push: 3.5, stagger: 8 },
    moonsliver: { damage: 10, reach: 1.9, arc: 1.2, push: 1.6, stagger: 8 },
    nightglass_daggers: { damage: 10, reach: 1.7, arc: 1.2, push: 1.2, stagger: 7 },
    nightglass_halberd: { damage: 12, reach: 2.7, arc: 1.1, push: 2, stagger: 10 },
    frostfang: { damage: 12, reach: 2.4, arc: 1.2, push: 2, stagger: 10 },
    bellringer: { damage: 10, reach: 2.2, arc: Math.PI, push: 3.5, stagger: 10 },
    ramhorn_bow: { damage: 8, reach: 4.4, arc: 0.3, push: 1.4, stagger: 5 },
    emberwood_greatbow: { damage: 10, reach: 4.8, arc: 0.3, push: 1.4, stagger: 7 },
    emberwood_crossbow: { damage: 9, reach: 4.4, arc: 0.3, push: 1.4, stagger: 6 },
    storm_staff: { damage: 9, reach: 3.6, arc: 0.4, push: 1, stagger: 6 },
    edelweiss_spear: { damage: 9, reach: 2.8, arc: 0.4, push: 2, stagger: 7 },
    harvest_sickle: { damage: 5, reach: 2, arc: Math.PI, push: 1.6, stagger: 4 },
    willow_bow: { damage: 6, reach: 4, arc: 0.3, push: 1.4, stagger: 4 },
    acorn_shield: { damage: 6, reach: 1.8, arc: 1.2, push: 8, stagger: 6, daze: 500 },
    nightglass_shield: { damage: 9, reach: 1.9, arc: 1.2, push: 8, stagger: 9, daze: 500 },
    silver_shield: { damage: 9, reach: 1.9, arc: 1.2, push: 8, stagger: 9, daze: 500 },
    bloom_staff: { damage: 6, reach: 4, arc: 0.3, push: 1, stagger: 4 },
    moonwood_lantern: { damage: 10, reach: 4.4, arc: 0.4, push: 1, stagger: 5 },
    cloud_staff: { damage: 9, reach: 4.4, arc: 0.4, push: 1, stagger: 5 },
    silver_knives: { damage: 12, reach: 4, arc: 0.3, push: 1, stagger: 4 },
  } as { readonly [I in ItemId]?: Hit },
  /** With a Life Pendant attached, for the person and for the friend within `near` who needs it most. */
  heals: { bloom_staff: 4, cloud_staff: 5, moonwood_lantern: 6, harvest_sickle: 2 } as { readonly [I in ItemId]?: number }, near: 7,
  /** The leap: how far, how far away the enemy can be, and how much room it leaves. */
  leap: 2, sees: 5, room: 0.7,
} as const;

/** What the browser hears, to draw it: a burst of this shape around a spot. arc: to each side of dir. pops: it goes off as many small bangs, like a firecracker, and goes along with whoever set it off. rings: a ring of the element runs out over the ground, where a dash ends. */
export interface BuckleNews { by: number; x: number; z: number; dir: number; reach: number; arc: number; element: Element | null; heals: boolean; pops?: true; rings?: true }
export const showSweep = (adventure: Adventure, news: BuckleNews) => adventure.news('buckle', { ...news, x: tidy(news.x), z: tidy(news.z), dir: tidy(news.dir), reach: tidy(news.reach), arc: tidy(news.arc) } satisfies BuckleNews as unknown as Note);
/** The same with everything that something is made of, one over the other. */
export const showSweeps = (adventure: Adventure, news: Omit<BuckleNews, 'element'>, elements: readonly Element[]) => { for (const element of elements.length ? elements : [null]) showSweep(adventure, { ...news, element }); };

/** Pieces that lend a move of their own instead of a sweep. It does the damage in LENT.hits too, because the texts say that one. It never calls borrow(). */
export const LENDS: { [I in ItemId]?: (adventure: Adventure, player: Player, piece: SlotBuild, dir: number) => void } = {};

/** When each slot of someone can borrow again. */
const waits = new WeakMap<Adventure, Map<string, number>>();
const waitsIn = (adventure: Adventure) => waits.get(adventure) ?? waits.set(adventure, new Map()).get(adventure)!;

/** How far a borrowed move reaches. */
const reachOf = ({ item, bigger }: SlotBuild) => (LENT.hits[item]?.reach ?? 1.4) * bigger;

function leap(adventure: Adventure, player: Player) {
  const to = enemiesNear(adventure, player, LENT.sees)[0];
  if (!to) return;
  const dx = to.x - player.x, dz = to.z - player.z, gap = Math.hypot(dx, dz), far = Math.min(LENT.leap, gap - LENT.room - ('radius' in to ? to.radius : 0.3));
  if (far < 0.2) return;
  const body = { x: player.x, z: player.z, facing: 0 }, stride = WALK_SPEED * STEP_MS / 1000, parts = Math.ceil(far / stride);
  for (let i = 0; i < parts; i++) adventure.land.walk(body, { dx: dx / gap * far / parts / stride, dz: dz / gap * far / parts / stride });
  adventure.moveTo(player, body.x, body.z);
}

/** Whoever something reaches from here. */
const reached = (adventure: Adventure, at: { x: number; z: number }, reach: number) => enemiesNear(adventure, at, reach + 1.5).filter(who => Math.hypot(who.x - at.x, who.z - at.z) - ('radius' in who ? who.radius : 0.3) <= reach);
/** A small move of this piece, for free, which a ghost of them does. to: whose move it ends.
 * left: where the dash that set it off began. The ghost strikes from there if it reaches someone only from there, and otherwise where the dash ended. */
export function lend(adventure: Adventure, player: Player, piece: SlotBuild, to: WearSlot, at: { x: number; z: number }, dir: number, left?: { x: number; z: number }) {
  if (piece === buildOf(adventure, player).slots.boots) {
    if (to === 'weapon') leap(adventure, player);
    else { player.charge = player.boots?.charges ?? player.charge; adventure.news('dash', { ready: true }, player); }
    return;
  }
  const slot = (Object.entries(buildOf(adventure, player).slots) as [WearSlot, SlotBuild | null | undefined][]).find(([, worn]) => worn?.item === piece.item)?.[0] ?? 'weapon', near = at === player;
  if (left && near && !LENDS[piece.item]) {
    const reach = reachOf(piece), [there] = reached(adventure, player, reach), [first] = there ? [] : reached(adventure, left, reach), here = { x: left.x, z: left.z };
    if (first) {
      const way = Math.atan2(first.x - here.x, first.z - here.z);
      strike(adventure, player, { item: piece.item, slot, element: piece.element, dir: way, to: { x: first.x, z: first.z }, stays: here }, through => { land(adventure, player, piece, here, near, way, through); });
      return;
    }
    // Also at whoever they dashed past.
    if (there) dir = Math.atan2(there.x - player.x, there.z - player.z);
  }
  // It goes on from where they stand now, also if they walk on.
  const from = { x: at.x, z: at.z }, [first] = enemiesNear(adventure, from, LENT.sees).filter(who => near ? Math.abs(wrap(Math.atan2(who.x - from.x, who.z - from.z) - dir)) < 1.2 : true);
  strike(adventure, player, { item: piece.item, slot, element: piece.element, dir, to: first ? { x: first.x, z: first.z } : near ? null : from }, through => { land(adventure, player, piece, from, near, dir, through); });
}
/** near: it began at the person themselves. */
function land(adventure: Adventure, player: Player, piece: SlotBuild, at: { x: number; z: number }, near: boolean, dir: number, through: Through) {
  const { item, elements, stronger, twice } = piece, power = stronger * twiceOf(twice), own = LENDS[item];
  if (own && near) { own(adventure, player, piece, dir); return; }
  const hit = LENT.hits[item], heals = livens(piece) ? LENT.heals[item] : undefined;
  if (heals) {
    heal(adventure, player, player, heals * power, 'lent', piece);
    const friend = neediest(adventure, player, LENT.near, [player]);
    if (friend) heal(adventure, player, friend, heals * power, 'lent', piece);
  }
  const reach = reachOf(piece), arc = near ? hit?.arc ?? Math.PI : Math.PI;
  // The ghost shows a blow by itself.
  if (!hit) { showSweeps(adventure, { by: player.id, x: at.x, z: at.z, dir, reach, arc, heals: true }, elements); return; }
  const found = enemiesNear(adventure, at, reach + 1.5).filter(who => {
    const dx = who.x - at.x, dz = who.z - at.z, gap = Math.hypot(dx, dz) - ('radius' in who ? who.radius : 0.3);
    return gap <= reach && (gap < 0.2 || Math.abs(wrap(Math.atan2(dx, dz) - dir)) <= arc);
  });
  const damage = Math.round(hit.damage * power * glowOf(adventure, player) * 10) / 10;
  through(at, found, who => {
    const way = Math.atan2(who.x - at.x, who.z - at.z);
    // Before the blow, which could throw it out of reach.
    if (hit.daze) stun(adventure, who, hit.daze * piece.efficacy);
    zap(adventure, player, who, way, { damage, stagger: hit.stagger, push: hit.push });
  }, () => { addAll(adventure, player, elements, found, damage, piece.efficacy); });
}

/** The piece in this slot has just ended its own move. at: where, which is the person themselves unless it is a light, or the enemy that a thrown knife hit. */
export function borrow(adventure: Adventure, player: Player, slot: WearSlot, at: { x: number; z: number }, dir: number, left?: { x: number; z: number }) {
  if (!adventure.gear || isDown(adventure, player)) return;
  const { buckled, slots } = buildOf(adventure, player);
  if (!buckled?.includes(slot)) return;
  const other = buckled[0] === slot ? buckled[1] : buckled[0], piece = slots[other], all = waitsIn(adventure), key = `${adventure.key(player)}:${slot}`;
  if (!piece || (other === 'weapon' && lacksQuiver(wornBy(adventure, player))) || adventure.now < (all.get(key) ?? 0)) return;
  all.set(key, adventure.now + BORROW);
  // Shown like what every other patch sets off, see BetweenNews.
  adventure.news('between', { moment: { back: slot, front: other, item: 'buckle' } } satisfies BetweenNews as unknown as Note, player);
  lend(adventure, player, piece, slot, at, dir, left);
}

SWUNG.push((adventure, { player, dir, move }) => { if (move === WEAPONS[weaponOf(wornBy(adventure, player))].moves.length - 1) borrow(adventure, player, 'weapon', player, dir); });
CAST.push((adventure, player, dir) => { borrow(adventure, player, 'weapon', player, dir); });

export const buckle: Feature = { gear: true };
