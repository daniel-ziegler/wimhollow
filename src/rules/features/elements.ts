// What a pendant adds to a weapon that it touches on the board, and what the pendants throw by themselves. Only in worlds with gear.
// The server decides all of it. The browsers hear once for each blow what it set off, and draw that (client/view/features/elements.ts).
import type { Adventure, Note } from '../adventure';
import type { Player } from '../world';
import { ABILITIES, type Ability } from './abilities';
import { buildOf, type Element, type SlotBuild } from './build';
import { enemiesNear, harm, heal, healthOf, isDown, STRUCK, stun, touched, WEAPONS, weaponOf, type Foe, type Struck } from './combat';
import type { Feature } from './feature';
import { wornBy } from './gear';
import { glowOf } from './glow';
import { HEALED, heal as healWith, isLast, neediest, SICKLE, staffOf } from './healing';
import type { Imp } from './imps';
import { soak } from './stacks';
import { SPIRIT } from '../spirit';
import { far, round } from '../numbers';
import { dealsAs } from './sources';
import { TWICE } from './way-numbers';

/** Distances in tiles, times in milliseconds. */
export const LIGHTNING = {
  /** A blow jumps to so many more enemies, each within `reach` of the one before, for this part of its damage. */
  jumps: 2, reach: 3, part: 0.35,
  /** From one enemy to the next. */
  gap: 45,
  /** The third blow calls a bolt from the sky onto the nearest enemy that it hits, and stuns all that it hits. */
  bolt: 6, stun: 1300,
} as const;
export const FIRE = {
  /** A blow burns for this part of its damage, in so many bites. */
  part: 0.3, bites: 3, every: 320,
  /** The third blow does this much more to the enemy it hits first. */
  third: 6,
} as const;
export const LIFE = {
  /** A main hand steals life: this part of what a blow does to everyone it hits comes back as health, and never more than `most` in a second. */
  steal: { part: 0.15, most: 4 },
  /** Elsewhere it blooms, and gives back 1 health every `every`, so many times. */
  health: 4, every: 1000,
  /** How far a friend can be. */
  reach: 7,
  /** What the pendant's own spell gives at once, before it blooms. It comes when the beam gets there. */
  heals: 6, lands: 210,
} as const;
/** What every pendant throws. `near` is for the others that it gets to. */
export const THROW = { every: 4000, range: 9, radius: 0.3, damage: 14, near: 8, blast: 1.6, stagger: 10 } as const;
/** What the patches of Wind, Shadow and Radiance cast onto the nearest enemy. Each puts one stack on all that it hits. near: what everyone else within `reach` tiles of that enemy gets. */
export const CALLS = {
  whirlwind: { element: 'wind', damage: 9, near: 9, reach: 2.6 },
  claw: { element: 'shadow', damage: 30, near: 0, reach: 0 },
  sunbeam: { element: 'radiance', damage: 14, near: 10, reach: 2 },
} as const satisfies Record<string, { element: Element; damage: number; near: number; reach: number }>;
export type Call = keyof typeof CALLS;
/** Whether this is the last move of their weapon's combo, which sets off the big thing. */

/** An enemy or a place: its id, or 0 for a boss or for nobody, and where it was. */
export type Mark = readonly [id: number, x: number, z: number];
export type ElementNews =
  /** What someone's weapon is made of now. */
  | { t: 'edge'; who: number; elements: readonly Element[]; /** The blade is only light. */ ethereal?: true }
  /** Only for whoever it is about: every element that anything of theirs puts on enemies, from their weapon, their other gear or a patch. */
  | { t: 'yours'; elements: readonly Element[] }
  /** Lightning goes from the first to each of the others in turn. With a blow it begins when that one lands. */
  | { t: 'jump'; by: number; path: Mark[]; /** It isn't from a blow, so it begins at once. */ soon?: true }
  /** It comes down on `at`. */
  | { t: 'bolt'; by: number; at: Mark }
  /** They burn for a while. big: twice as brightly. */
  | { t: 'burn'; by: number; who: Mark[]; big: boolean }
  /** Someone's blow healed these people. */
  | { t: 'steal'; by: number; to: number[]; big: boolean }
  /** A flower of light opens at `at`, and goes over to these people. */
  | { t: 'bloom'; by: number; at: Mark; to: number[] }
  /** A pendant's spell gets to the first, and from there to the others. */
  | { t: 'throw'; by: number; dir: number; path: Mark[] }
  /** A spell of Wind, Shadow or Radiance comes down on `at`. */
  | { t: 'call'; by: number; call: Call; dir: number; at: Mark }
  /** The Life Pendant's spell goes to somebody, or stays with whoever cast it. */
  | { t: 'mend'; by: number; to: number; dir: number };

type Enemy = Imp | Foe;
interface World {
  /** The blows since the last step, by who struck them. */
  blows: Map<Player, Struck[]>;
  later: { at: number; run: () => void }[];
  edges: Map<number, { elements: readonly Element[]; ethereal: boolean }>;
  /** What each person was told last of all their elements. */
  yours: WeakMap<Player, string>;
  /** Who gets health back bit by bit, how often still, and when next. */
  growing: Map<Player, { left: number; next: number }>;
  /** How much life each person could steal at that moment. It fills up again within a second. */
  stolen: Map<Player, { room: number; at: number }>;
}
const worlds = new WeakMap<Adventure, World>();
const worldOf = (adventure: Adventure): World => worlds.get(adventure) ?? worlds.set(adventure, { blows: new Map(), later: [], edges: new Map(), yours: new WeakMap(), growing: new Map(), stolen: new Map() }).get(adventure)!;
const tell = (adventure: Adventure, news: ElementNews, player?: Player) => { adventure.news('elements', news as unknown as Note, player); };
const tenth = (n: number) => Math.round(n * 10) / 10;
const markOf = (who: Enemy): Mark => ['kind' in who ? who.id : 0, round(who.x), round(who.z)];
/** The Efficacy of someone's main hand. */
const efficacyOf = (adventure: Adventure, player: Player) => buildOf(adventure, player).slots.weapon?.efficacy ?? 1;
const NONE: readonly Element[] = [];
const elementsIn = (adventure: Adventure, player: Player) => buildOf(adventure, player).slots.weapon?.elements ?? NONE;

/** The enemies that lightning gets to from this one, one after the other. It doesn't go through walls or trees. */
function chain(adventure: Adventure, from: Enemy, but: ReadonlySet<Enemy>): Enemy[] {
  const found: Enemy[] = [];
  let last = from;
  while (found.length < LIGHTNING.jumps) {
    const next = enemiesNear(adventure, last, LIGHTNING.reach).find(o => o !== from && !but.has(o) && !found.includes(o) && adventure.land.canShoot(last, o, 0.05));
    if (!next) break;
    found.push(last = next);
  }
  return found;
}
function jump(adventure: Adventure, player: Player, path: readonly Enemy[], damage: number, wait: number) {
  path.forEach((who, i) => worldOf(adventure).later.push({ at: adventure.now + wait + (i + 1) * LIGHTNING.gap, run: () => dealsAs('lightning', () => harm(adventure, player, who, tenth(damage))) }));
}

/** Until when each enemy burns. */
const burning = new WeakMap<Enemy, number>();
export const isBurning = (adventure: Adventure, who: Enemy) => (burning.get(who) ?? 0) > adventure.now;
/** A burn goes on for a moment after a blow. */
function burn(adventure: Adventure, player: Player, who: Enemy, damage: number) {
  burning.set(who, adventure.now + (FIRE.bites + 1) * FIRE.every);
  for (let i = 1; i <= FIRE.bites; i++) worldOf(adventure).later.push({ at: adventure.now + i * FIRE.every, run: () => dealsAs('fire', () => harm(adventure, player, who, tenth(damage / FIRE.bites))) });
}
/** The friend who is the closest to somebody. */
const friendOf = (adventure: Adventure, player: Player): Player | null => {
  const gap = (o: Player) => Math.hypot(o.x - player.x, o.z - player.z);
  return [...adventure.players.values()].filter(o => o !== player && !isDown(adventure, o) && gap(o) < LIFE.reach).sort((a, b) => gap(a) - gap(b))[0] ?? null;
};
/** How much health comes back bit by bit, with this Efficacy. */
export const grows = (efficacy: number) => Math.round(LIFE.health * efficacy);
/** Health that comes back bit by bit. More of it only makes it last longer, so it never adds up. */
function grow(adventure: Adventure, who: Player, efficacy: number) {
  const { growing } = worldOf(adventure), now = growing.get(who);
  growing.set(who, { left: Math.max(now?.left ?? 0, grows(efficacy)), next: now?.next ?? adventure.now + LIFE.every });
}

/** The first two blows are decided when someone presses, and land a little later. */
function landsIn(adventure: Adventure, player: Player, move: number): number {
  const blow = WEAPONS[weaponOf(wornBy(adventure, player))].moves[move];
  return blow && !('charges' in blow) ? blow.contact : 0;
}
/** What one blow sets off, once all that it hit is known. The first is the nearest. */
const BLOWS: { readonly [E in Element]?: (adventure: Adventure, player: Player, hit: readonly Struck[]) => void } = {
  lightning(adventure, player, hit) {
    const { who, damage, move } = hit[0]!, third = isLast(adventure, player, move), next = chain(adventure, who, new Set(hit.map(o => o.who)));
    const wait = landsIn(adventure, player, move);
    if (third) { dealsAs('lightning', () => harm(adventure, player, who, tenth(LIGHTNING.bolt * efficacyOf(adventure, player)))); tell(adventure, { t: 'bolt', by: player.id, at: markOf(who) }); }
    if (next.length) { jump(adventure, player, next, damage * LIGHTNING.part, wait); tell(adventure, { t: 'jump', by: player.id, path: [who, ...next].map(markOf) }); }
  },
  fire(adventure, player, hit) {
    const { who: first, move } = hit[0]!, third = isLast(adventure, player, move);
    for (const { who, damage: much } of hit) burn(adventure, player, who, much * FIRE.part);
    tell(adventure, { t: 'burn', by: player.id, who: hit.map(o => markOf(o.who)), big: third });
    if (third) dealsAs('fire', () => harm(adventure, player, first, tenth(FIRE.third * efficacyOf(adventure, player))));
  },
  life(adventure, player, hit) {
    // An ethereal blade gives and doesn't take.
    if (!buildOf(adventure, player).slots.weapon?.ethereal) steal(adventure, player, hit, LIFE.steal.part);
  },
};
/** Gives back this part of what a blow did as health. Everything that steals life shares one limit for each second. */
export function steal(adventure: Adventure, player: Player, hit: readonly Struck[], part: number) {
  const { move } = hit[0]!, { stolen, later } = worldOf(adventure), most = LIFE.steal.most * efficacyOf(adventure, player), had = stolen.get(player), room = had ? Math.min(most, had.room + (adventure.now - had.at) / 1000 * most) : most;
  const much = Math.min(room, hit.reduce((sum, o) => sum + o.damage, 0) * part), big = isLast(adventure, player, move);
  if (much < 0.05) return;
  stolen.set(player, { room: room - much, at: adventure.now });
  // It comes when the blow lands.
  later.push({ at: adventure.now + landsIn(adventure, player, move), run: () => {
    const piece = buildOf(adventure, player).slots.weapon;
    if (!adventure.players.has(player.id) || isDown(adventure, player)) return;
    // The sickle is for healing friends too, so it shares.
    const friend = piece?.item === 'harvest_sickle' ? neediest(adventure, player, SICKLE.reach, [player]) : null;
    const to = [player, friend].filter(o => !!o).filter(o => healWith(adventure, player, o, much, 'steal', piece) > 0);
    if (to.length) tell(adventure, { t: 'steal', by: player.id, to: to.map(o => o.id), big });
  } });
}
/** Sets these on fire, each for so much damage in all. */
export function ignite(adventure: Adventure, player: Player, hit: readonly { who: Enemy; damage: number }[], big = false) {
  for (const { who, damage } of hit) burn(adventure, player, who, damage);
  if (hit.length) tell(adventure, { t: 'burn', by: player.id, who: hit.map(o => markOf(o.who)), big });
}
/** A bolt from the sky onto one enemy. jumps: it goes on from there, as a blow does. */
export function callBolt(adventure: Adventure, player: Player, who: Enemy, damage: number, jumps: boolean) {
  tell(adventure, { t: 'bolt', by: player.id, at: markOf(who) });
  if (jumps) add(adventure, player, 'lightning', [who], damage);
  dealsAs('lightning', () => harm(adventure, player, who, tenth(damage)));
}
/** The small thing that an element does, for hits that aren't a weapon's own: a move that the Buckle lends, or the burst of the Clover Boots. The first is the nearest. */
export function add(adventure: Adventure, player: Player, element: Element, hit: readonly Enemy[], damage: number, efficacy = 1) {
  const first = hit[0]!;
  if (element === 'fire') { for (const who of hit) burn(adventure, player, who, damage * FIRE.part); tell(adventure, { t: 'burn', by: player.id, who: hit.map(markOf), big: false }); }
  else if (element === 'lightning') { const next = chain(adventure, first, new Set(hit)); if (next.length) { jump(adventure, player, next, damage * LIGHTNING.part, 0); tell(adventure, { t: 'jump', by: player.id, path: [first, ...next].map(markOf), soon: true }); } }
  else { const to = [player, friendOf(adventure, player)].filter(o => o !== null); for (const o of to) grow(adventure, o, efficacy); tell(adventure, { t: 'bloom', by: player.id, at: markOf(first), to: to.map(o => o.id) }); }
}
/** The same for everything that something is made of. */
export function addAll(adventure: Adventure, player: Player, elements: readonly Element[], hit: readonly Enemy[], damage: number, efficacy = 1, might = 1) {
  if (SPIRIT.on) { soak(adventure, player, elements, hit.map(who => ({ who, damage })), false, might); return; }
  if (hit.length) for (const element of elements) add(adventure, player, element, hit, damage, efficacy);
}
STRUCK.push((adventure, struck) => {
  const elements = elementsIn(adventure, struck.player);
  // With the newer gear they put stacks on whoever is hit instead, see stacks.ts.
  if (!elements.length || SPIRIT.on) return;
  // At once, before the blow throws it back.
  if (elements.includes('lightning') && isLast(adventure, struck.player, struck.move)) stun(adventure, struck.who, LIGHTNING.stun * efficacyOf(adventure, struck.player));
  const { blows } = worldOf(adventure), mine = blows.get(struck.player);
  if (mine) mine.push(struck); else blows.set(struck.player, [struck]);
});

// The last pulse of a staff on somebody blooms. Only one with a Life Pendant gets here, because no other heals.
HEALED.push((adventure, { player, friend, pulse }) => {
  const piece = buildOf(adventure, player).slots.weapon;
  const staff = staffOf(piece?.item);
  if (!staff || !piece?.elements.includes('life') || pulse !== staff.pulses.length - 1) return;
  grow(adventure, friend, piece.efficacy); tell(adventure, { t: 'bloom', by: player.id, at: [0, round(friend.x), round(friend.z)], to: [friend.id] });
});

/** The first enemy on a straight line, or where the line ends. */
function along(adventure: Adventure, from: { x: number; z: number }, dir: number, range: number, radius: number): { who: Enemy | null; x: number; z: number } {
  const at = { x: from.x, z: from.z }, piece = 0.2;
  for (let far = 0; far < range; far += piece) {
    const x = at.x + Math.sin(dir) * piece, z = at.z + Math.cos(dir) * piece;
    if (adventure.land.stopsShot(x, z, 0.05)) break;
    at.x = x; at.z = z;
    const who = touched(adventure, at, radius);
    if (who) return { who, x: who.x, z: who.z };
  }
  return { who: null, ...at };
}

/** Harm from a spell. It throws nobody back. A boss feels the first hit as it feels a fireball. */
function strike(adventure: Adventure, player: Player, who: Enemy, damage: number, dir: number, by: Element, stagger = 0) {
  dealsAs(by, () => { if ('kind' in who) harm(adventure, player, who, tenth(damage)); else who.hit(player, tenth(damage), dir, stagger, true); });
}
/** One throw of the Lightning Pendant, for this part of its damage. */
export function cast(adventure: Adventure, player: Player, dir: number, part: number, bigger: number, own: readonly Element[] = NONE, might = 1) {
  part *= glowOf(adventure, player);
  const first = along(adventure, player, dir, THROW.range * bigger, THROW.radius * bigger), { who } = first, others = who ? chain(adventure, who, new Set()) : [];
  if (who) strike(adventure, player, who, THROW.damage * part, dir, 'lightning', THROW.stagger * part);
  jump(adventure, player, others, THROW.near * part, 0);
  tell(adventure, { t: 'throw', by: player.id, dir: round(dir), path: [who ? markOf(who) : [0, round(first.x), round(first.z)], ...others.map(markOf)] });
  if (who) addAll(adventure, player, SPIRIT.on ? [...new Set<Element>([...own, 'lightning'])] : own.filter(e => e !== 'lightning'), [who], THROW.damage * part, 1, might);
}
/** What a patch of Wind, Shadow or Radiance casts: onto the nearest enemy that it can see, and whoever stands around that one. */
export function callElement(adventure: Adventure, player: Player, call: Call, power: number, own: readonly Element[], might = 1) {
  const { element, damage, near, reach } = CALLS[call], much = power * glowOf(adventure, player), first = enemiesNear(adventure, player, THROW.range).find(o => adventure.land.canShoot(player, o, 0.05));
  if (!first) return;
  const dir = Math.atan2(first.x - player.x, first.z - player.z), at = { x: first.x, z: first.z }, others = reach ? enemiesNear(adventure, at, reach).filter(o => o !== first && adventure.land.canShoot(at, o, 0.05)) : [];
  tell(adventure, { t: 'call', by: player.id, call, dir: round(dir), at: markOf(first) });
  strike(adventure, player, first, damage * much, dir, element, THROW.stagger * power);
  for (const who of others) strike(adventure, player, who, near * much, dir, element);
  addAll(adventure, player, [...new Set<Element>([...own, element])], [first, ...others], near ? near * much : damage * much, 1, might);
}
const isHurt = (adventure: Adventure, who: Player) => { const { health, most } = healthOf(adventure, who); return !isDown(adventure, who) && most - health >= 0.1; };
/** What a patch heals: whoever near them needs it most. Null if nobody is hurt. */
export const hurtNear = (adventure: Adventure, player: Player) => patient(adventure, player, null, THROW.range);
/** Whom the Life Pendant heals: whoever they point at, or else the one with the least of their health left, themselves included. Null if nobody in reach is hurt. */
function patient(adventure: Adventure, player: Player, who: Player | null, reach: number): Player | null {
  if (who && isHurt(adventure, who) && far(who, player) <= reach) return who;
  const most = neediest(adventure, player, reach, []);
  return most && isHurt(adventure, most) ? most : null;
}
/** The Life Pendant only heals. part: how much of its health it gives, 1 for all. */
export function mend(adventure: Adventure, player: Player, to: Player, part: number) {
  tell(adventure, { t: 'mend', by: player.id, to: to.id, dir: round(to === player ? player.facing : Math.atan2(to.x - player.x, to.z - player.z)) });
  worldOf(adventure).later.push({ at: adventure.now + LIFE.lands, run: () => {
    if (!adventure.players.has(to.id) || isDown(adventure, to)) return;
    healWith(adventure, player, to, LIFE.heals * part, 'pendant', buildOf(adventure, player).slots.pendant);
    grow(adventure, to, buildOf(adventure, player).slots.pendant?.efficacy ?? 1);
  } });
}
/** What the Fire Pendant's ball does where it bursts, in worlds with gear. It burns, and throws nobody back. first: what it hit. */
export function scorch(adventure: Adventure, player: Player, at: { x: number; z: number }, dir: number, first: Enemy | null, part = 1, own: readonly Element[] = NONE, might = 1) {
  // A pendant with energy has nothing to do with it.
  const { stronger = 1, bigger = 1 } = (!SPIRIT.on && buildOf(adventure, player).slots.pendant) || {}, others = enemiesNear(adventure, at, THROW.blast * bigger).filter(o => o !== first);
  const much = part * stronger * glowOf(adventure, player);
  if (first) strike(adventure, player, first, THROW.damage * much, dir, 'fire', THROW.stagger * part);
  for (const who of others) strike(adventure, player, who, THROW.near * much, dir, 'fire');
  const all = first ? [first, ...others] : others;
  if (all.length) tell(adventure, { t: 'burn', by: player.id, who: all.map(markOf), big: false });
  addAll(adventure, player, SPIRIT.on ? [...new Set<Element>([...own, 'fire'])] : own.filter(e => e !== 'fire'), all, THROW.near * much, 1, might);
}
/** The second time of a piece that does everything twice. */
const again = (adventure: Adventure, player: Player, run: () => void) => { worldOf(adventure).later.push({ at: adventure.now + TWICE.after, run: () => { if (adventure.players.has(player.id) && !isDown(adventure, player)) run(); } }); };
const lightningPendant: Ability = {
  wait: THROW.every,
  use(adventure, player, { dir }, { stronger, bigger, twice }) {
    cast(adventure, player, dir, stronger, bigger);
    if (twice) again(adventure, player, () => { cast(adventure, player, dir, stronger * TWICE.part, bigger); });
    return true;
  },
};
const lifePendant: Ability = {
  wait: THROW.every,
  use(adventure, player, { who }, { stronger, bigger, twice }) {
    const reach = THROW.range * bigger, to = patient(adventure, player, who, reach);
    // It stays ready for when somebody needs it.
    if (!to) { adventure.say(player, 'Nobody near you is hurt.'); return false; }
    mend(adventure, player, to, stronger);
    if (twice) again(adventure, player, () => { mend(adventure, player, patient(adventure, player, to, reach) ?? to, stronger * TWICE.part); });
    return true;
  },
};
/** Throws lightning or heals without a press, see chains.ts. power: how strong, besides what the piece has. */
export function castFree(adventure: Adventure, player: Player, dir: number, { item, stronger, bigger }: SlotBuild, power: number) {
  if (item === 'lightning_pendant') { cast(adventure, player, dir, stronger * power, bigger); return; }
  const to = item === 'life_pendant' ? patient(adventure, player, null, THROW.range * bigger) : null;
  if (to) mend(adventure, player, to, stronger * power);
}
Object.assign(ABILITIES, { lightning_pendant: lightningPendant, life_pendant: lifePendant });

/** Every element that something of theirs puts on enemies. */
function allOf(adventure: Adventure, player: Player): Element[] {
  const { slots, chains } = buildOf(adventure, player);
  return [...new Set([...Object.values(slots).flatMap(piece => [...(piece?.elements ?? []), ...(piece?.embers ?? [])]), ...chains.flatMap(link => link.elements)])];
}

export const elements: Feature = {
  gear: true,
  joined(adventure, player) { worldOf(adventure).yours.delete(player); for (const [who, { elements, ethereal }] of worldOf(adventure).edges) if (elements.length) tell(adventure, { t: 'edge', who, elements, ...(ethereal && { ethereal }) }, player); },
  left(adventure, player) { const world = worldOf(adventure); world.edges.delete(player.id); world.blows.delete(player); world.growing.delete(player); world.stolen.delete(player); },
  step(adventure) {
    const world = worldOf(adventure), { now } = adventure, due = world.later.filter(o => o.at <= now);
    if (due.length) { world.later = world.later.filter(o => o.at > now); for (const o of due) o.run(); }
    for (const [player, hit] of world.blows) for (const element of elementsIn(adventure, player)) BLOWS[element]?.(adventure, player, hit);
    world.blows.clear();
    for (const [who, o] of world.growing) if (now >= o.next) { heal(adventure, who, 1); o.next += LIFE.every; if (--o.left <= 0 || isDown(adventure, who)) world.growing.delete(who); }
    for (const player of adventure.players.values()) {
      const own = allOf(adventure, player), said = own.join();
      if (said !== (world.yours.get(player) ?? '')) { world.yours.set(player, said); tell(adventure, { t: 'yours', elements: own }, player); }
      const elements = elementsIn(adventure, player), ethereal = !!buildOf(adventure, player).slots.weapon?.ethereal, had = world.edges.get(player.id);
      if (elements.join() === (had?.elements ?? NONE).join() && ethereal === !!had?.ethereal) continue;
      world.edges.set(player.id, { elements, ethereal });
      tell(adventure, { t: 'edge', who: player.id, elements, ...(ethereal && { ethereal }) });
    }
  },
};
