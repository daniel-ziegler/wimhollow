// Healing: the Wooden Staff, the Wooden Sickle's sweep and the Balm Leaf. Only in worlds with gear.
// The staffs and the sickle heal friends by themselves (mendsWith), and more with a Life Pendant attached (livens). Whom each click is for is in rules/clicks.ts.
// Whoever gets health from a friend's weapon or light also glows for a while, see glow.ts.
import type { Adventure, Note } from '../adventure';
import { HELPING } from '../helping';
import type { ItemId } from '../items';
import type { Player } from '../world';
import { buildOf, type SlotBuild } from './build';
import { twiceOf } from './way-numbers';
import { BROKEN, CASTS, ETHEREAL, foesIn, freeAt, grandOf, heal as giveHealth, healthOf, impsIn, isDown, letGo, mindsIn, STRUCK, SWUNG, touched, WEAPONS, weaponOf, wield, type Foe, type Weapon, type WeaponName } from './combat';
import { fromHome } from './fed';
import type { Feature } from './feature';
import { wornBy } from './gear';
import { giveGlow, dimGlow, GLOW, glowLeft, glowOf } from './glow';
import { GRUDGE, grudgesOf } from './grudges';
import { wrap, type Imp } from './imps';
import { kindOf } from './kinds';
import { braked, far as gap } from '../numbers';
import { gently } from './simmer';
import { dealsAs } from './sources';

/** One cast is three pulses, at these moments. The last one gives the glow. The beam is on for as long as the button is held: until then the browser asks for one cast after the other (`channel` in client/fight.ts). */
export const STAFF = {
  pulses: [{ at: 450, heals: 4, damage: 9 }, { at: 950, heals: 4, damage: 9 }, { at: 1550, heals: 8, damage: 15 }],
  /** What part of the health you get if you heal yourself. */
  self: 0.5,
  /** Tiles. A beam that has begun holds a little further, and a mouse picks a friend this near to where it points. onto: this near, it is on them. stays: another enemy has to be this much nearer to the mouse before the beam leaves the one it is on. */
  reach: WEAPONS.bloom_staff.reach, holds: 9, aim: 3, onto: 0.8, stays: 0.8,
} as const;
type Spot = { readonly x: number; readonly z: number };
/** The enemy nearest the mouse of all that a beam from here can reach, wherever the mouse is. on: the one it is on already. big: how much further this staff reaches. The browser asks this while the mouse moves, and the server when a cast begins. */
export function snapsTo<T>(foes: readonly (Spot & { readonly who: T; readonly radius: number })[], from: Spot, mouse: Spot, on: T | null, big = 1): T | null {
  const near = foes.filter(f => gap(f, from) - f.radius <= (f.who === on ? STAFF.holds : STAFF.reach) * big).map(f => ({ who: f.who, off: gap(f, mouse) - f.radius })).sort((a, b) => a.off - b.off), [best] = near, had = near.find(f => f.who === on);
  return (had && best && had.off - best.off < STAFF.stays ? had : best)?.who ?? null;
}
/** Whether a staff without Life goes to this friend although they have full health and it heals nothing. foes: every enemy that it reaches. A friend who is hurt always comes first, which whoever asks has to see to. */
export const meansFull = (friend: Spot, mouse: Spot | null, foes: readonly (Spot & { readonly radius: number })[]): boolean =>
  !foes.length || (!!mouse && gap(friend, mouse) <= STAFF.onto && foes.every(f => gap(f, mouse) - f.radius > HELPING.clear));
/** The Silver Wand's two waves of light, see cloud-staff.ts. In tiles. wide: to each side, when it leaves and at the end. hangs: how far its sides hang back, for each tile of that. back: what its holder gets for a wave that hits an enemy. */
export const WAVES_OF_LIGHT = [
  { heals: 3.2, damage: WEAPONS.cloud_staff.moves[0].damage, back: 1.3, reach: WEAPONS.cloud_staff.reach, wide: [0.75, 1.6], hangs: 0.62 },
  { heals: 7.8, damage: WEAPONS.cloud_staff.moves[1].damage, back: 2.6, reach: WEAPONS.cloud_staff.moves[1].reach, wide: [1.3, 2.9], hangs: 0.46 },
] as const;
/** They are air, so they shoot out fast and slow down. speed: how fast they leave, in tiles each second. brakes: how hard the air holds them, see `braked`. from: how far from whoever swings the tip lets go of them. */
export const LIGHT_GOES = { speed: 30, brakes: 3.2, from: 1.2 };
/** How long one takes for all of its way, in milliseconds, and how far its front is after so many of them. The browser draws it by the same two, so what you see is what hits. */
export const lightTakes = (far: number): number => { const { speed, brakes } = LIGHT_GOES; return far / speed * 1000 * (brakes ? brakes / (1 - Math.exp(-brakes)) : 1); };
export const lightAt = (far: number, ms: number): number => { const from = Math.min(LIGHT_GOES.from, far); return from + (far - from) * braked(Math.max(0, Math.min(1, ms / lightTakes(far))), LIGHT_GOES.brakes); };
/** The Moonwood Harp's notes, see harp.ts. throws: what one bounce heals or hurts, for each swing of the combo, and hops: whom it reaches in all. self: what part of it whoever holds the harp gets. hop: how far it goes from one to the next, in tiles. speed: in tiles a second, and least: the shortest hop, in milliseconds. aside: how far beside the way they look it finds somebody, in radians, and near: or this close to the mouse. */
export const HARP = {
  throws: WEAPONS.moonwood_lantern.moves.map(({ damage }, i) => ({ damage, heals: 2.6, hops: i === 2 ? 8 : 4 })),
  self: 0.5, hop: 5, speed: 24, least: 95, aside: 0.6, near: 1.5,
};
/** What a staff does, pulse by pulse over its whole combo: `damage` to an enemy, and `heals` for a friend with a Life Pendant. Null for any other item. */
export const staffOf = (item: string | undefined): { readonly pulses: readonly { heals: number; damage: number }[] } | null => (item === 'bloom_staff' ? STAFF : item === 'cloud_staff' ? { pulses: WAVES_OF_LIGHT } : item === 'moonwood_lantern' ? { pulses: HARP.throws } : null);
/** Whether this move is the last one of the weapon's combo, its Finisher. */
export const isLast = (adventure: Adventure, player: Player, move: number): boolean => { const name = weaponOf(wornBy(adventure, player)); return move === (staffOf(name)?.pulses.length ?? WEAPONS[name].moves.length) - 1; };
/** Whether this is a weapon that heals friends: a staff or the sickle. */
export const isMending = (item: ItemId) => staffOf(item) !== null || item === 'harvest_sickle';
/** Whether this piece heals friends. A staff and the sickle do it by themselves (HELPING.bare). */
export const mendsWith = (piece: Pick<SlotBuild, 'item' | 'elements'> | null): boolean => !!piece && isMending(piece.item) && (!!HELPING.bare || piece.elements.includes('life'));
/** The same with Life on it. That also heals whoever holds it and makes friends glow. */
export const livens = (piece: Pick<SlotBuild, 'item' | 'elements'> | null): boolean => !!piece?.elements.includes('life') && isMending(piece.item);
export const isHurt = (adventure: Adventure, player: Player) => { const { health, most } = healthOf(adventure, player); return health < most; };
/** How many times as much as STAFF says the beam heals a friend. */
export const beamHeals = () => (HELPING.bare ? HELPING.beam : 1);
/** What the sickle's Finisher heals for a friend. */
export const sweepHeals = () => (HELPING.bare ? HELPING.sweep : SICKLE.heals);
/** What its Finisher heals for you with a Life Pendant, and how far away the friend can be who needs it most, in tiles. What that friend gets is HELPING.sweep. */
export const SICKLE = { heals: 2.5, reach: 5 } as const;
/** The Balm Leaf heals each time the piece it is attached to is used. wait: for a main hand, which hits all the time. */
export const BALM = { heals: 8, wait: 4000, reach: 2 } as const;

/** Called for every pulse and sweep of a weapon that heals a friend, also one with full health, and for every pulse on yourself. */
export interface Healed { player: Player; friend: Player; /** How much they really got. */ much: number; /** From 0. */ pulse: number }
export const HEALED: ((adventure: Adventure, healed: Healed) => void)[] = [];

/** Called for all health that someone gives, themselves included. */
export const GIVEN: ((adventure: Adventure, player: Player, much: number) => void)[] = [];
/** Called when someone's staff ends with its last pulse. */
export const CAST: ((adventure: Adventure, player: Player, dir: number) => void)[] = [];
/** Called for each wave of a wand, also for one that meets nobody, and for each pulse of a staff on an enemy. Their left clicks aren't in SWUNG, because they go on by themselves. */
export const WAVED: ((adventure: Adventure, wave: { player: Player; dir: number; damage: number; move: number }) => void)[] = [];
type HealFrom = 'staff' | 'sickle' | 'balm' | 'lent' | 'steal' | 'ethereal' | 'pendant' | 'food' | 'garden';
/** What the browser hears. */
export type HealingNews =
  /** Their beam goes on from whoever it is on to this one. */
  | { bends: number; to: number | null; foe: number | null }
  /** A friend's shield protects this person for a while. */
  | { guarded: number; ms: number }
  /** Someone's staff begins, at a person or at an enemy. ms: how long it takes. */
  | { beam: number; to: number | null; foe: number | null; ms: number }
  /** Someone's beam goes over to somebody else, in the middle of it. */
  | { turns: number; to: number | null; foe: number | null }
  /** It ends early. lost: whoever it was on is gone or too far away, so whoever goes on may begin anew at once. */
  | { ends: number; lost?: true }
  /** Someone was healed. much: all that was given, also when less was missing, as with damage. got: how much of it they needed, only when that is less. With 0 there is nothing but the number. from: what gave it. */
  | { heal: number; to: number; much: number; got?: number; from: HealFrom }
  /** Someone's Balm Leaf did its work for these people, also for those who had full health. */
  | { balm: number; to: number[] }
  | { glow: number; ms: number }
  /** The garden of 8 Life tags did its work around someone, for these people. */
  | { garden: number; reach: number; to: number[] }
  /** The flowers of 4 Life tags burst around someone. */
  | { flowers: number; reach: number }
  /** How everyone is, when somebody's health changed. */
  | { well: [who: number, health: number, most: number][] };

/** dashes: how many dashes they had made when it began. A newer one ends it. */
interface Cast { player: Player; dashes: number; /** Where the mouse was as it began. */ at: Spot | null; to: Player | null; foe: Imp | Foe | null; /** It went to a friend with full health, so it leaves them for whoever needs it more. */ spare: boolean; pulses: { at: number; heals: number; damage: number; nth: number }[] }
/** Whom a beam is on. It stays on a friend from one cast to the next, also while the mouse is on nobody, and on an enemy until another is clearly nearer to the mouse (`snapsTo`). A stop or losing them ends that, and pointing at somebody else moves it over (`turn`). free: when the swing of this one ends. */
interface Kept { to: Player | null; foe: Imp | Foe | null; free: number }
interface Healing { casts: Cast[]; kept: Map<Player, Kept>; /** Friends whom an ethereal blade is about to touch. */ touches: { at: number; player: Player; run: () => void }[]; balms: Map<string, number>; told: string; toldAt: number }
const all = new WeakMap<Adventure, Healing>();
const healingIn = (adventure: Adventure): Healing => all.get(adventure) ?? all.set(adventure, { casts: [], kept: new Map(), touches: [], balms: new Map(), told: '', toldAt: 0 }).get(adventure)!;
/** Whether the beam of their staff is on somebody else. */
export const beamsOn = (adventure: Adventure, player: Player): boolean => { const kept = healingIn(adventure).kept.get(player); return !!kept && (kept.to !== null || kept.foe !== null); };
const tell = (adventure: Adventure, news: HealingNews, to?: Player) => adventure.news('healing', news as Note, to);
const tidy = (n: number) => Math.round(n * 10) / 10;
const twice = (piece: SlotBuild | null) => twiceOf(piece?.twice);

/** Someone heals someone. People see all of it, but only what was missing counts for anything else, and is returned. Every enemy that is after either of them holds it against the healer, who also gets their share when it is beaten. */
export function heal(adventure: Adventure, healer: Player, to: Player, much: number, from: HealFrom, piece: SlotBuild | null): number {
  return OF_WEAPONS.has(from) ? gently(adventure, healer, to, piece, much, part => healNow(adventure, healer, to, part, from, piece)) : healNow(adventure, healer, to, much, from, piece);
}
/** What a Simmering Pot at the main hand slows down. */
const OF_WEAPONS: ReadonlySet<HealFrom> = new Set<HealFrom>(['staff', 'sickle', 'ethereal']);
/** How much more somebody heals just now, themselves included, as a part, such as while they play the Healing Song. */
export const MENDS_MORE: ((adventure: Adventure, healer: Player) => number)[] = [];
function healNow(adventure: Adventure, healer: Player, to: Player, much: number, from: HealFrom, piece: SlotBuild | null): number {
  const given = tidy(much * MENDS_MORE.reduce((all, more) => all * (1 + more(adventure, healer)), 1 + fromHome(healer).heals)), got = giveHealth(adventure, to, given);
  if (given > 0 && !isDown(adventure, to)) tell(adventure, { heal: healer.id, to: to.id, much: Math.max(given, tidy(got)), ...(tidy(got) < given && { got: tidy(got) }), from });
  if (!got) return 0;
  for (const heard of GIVEN) heard(adventure, healer, got);
  const grudges = grudgesOf(adventure), minds = (foe: number, target: number | null) => [healer.id, to.id].some(id => target === id || grudges.has(foe, id));
  const size = got * GRUDGE.heal * (piece?.grudge ?? 1);
  for (const imp of impsIn(adventure).values()) if (imp.state !== 'dead' && imp.state !== 'sprout' && !imp.returning && minds(imp.id, imp.target)) { grudges.add(healer, imp.id, size); imp.hitBy.add(adventure.key(healer)); }
  for (const { mind } of mindsIn(adventure)) if (minds(mind.id, mind.target)) { grudges.add(healer, mind.id, size); mind.hitBy.add(healer.id); }
  return got;
}
/** Shows the health that someone got from food. No enemy minds that. */
export function ate(adventure: Adventure, player: Player, got: number) { if (got) tell(adventure, { heal: player.id, to: player.id, much: tidy(got), from: 'food' }); }
/** Nobody makes themselves glow. */
export function glow(adventure: Adventure, healer: Player, to: Player) {
  if (healer === to || isDown(adventure, to)) return;
  giveGlow(adventure, to, GLOW.lasts * (buildOf(adventure, healer).slots.weapon?.efficacy ?? 1));
  tell(adventure, { glow: to.id, ms: Math.round(glowLeft(adventure, to)) });
}
/** Whoever needs it most of the people this near, and the closest of those who need it equally. */
export function neediest(adventure: Adventure, at: { x: number; z: number }, reach: number, without: readonly Player[]): Player | undefined {
  const share = (p: Player) => { const { health, most } = healthOf(adventure, p); return health / most; };
  return [...adventure.players.values()].filter(p => !without.includes(p) && !isDown(adventure, p) && gap(p, at) <= reach).sort((a, b) => share(a) - share(b) || gap(a, at) - gap(b, at))[0];
}
export const showGarden = (adventure: Adventure, player: Player, reach: number, to: readonly Player[]) => tell(adventure, { garden: player.id, reach, to: to.map(p => p.id) });
export const showFlowers = (adventure: Adventure, player: Player, reach: number) => tell(adventure, { flowers: player.id, reach });
/** The Balm Leaf: whoever uses the piece it is attached to, and friends around `at`. much: with its Efficacy. */
export function balm(adventure: Adventure, player: Player, at: { x: number; z: number } = player, much = 1) {
  const to = [...adventure.players.values()].filter(p => (p === player || gap(p, at) <= BALM.reach) && !isDown(adventure, p));
  if (!to.length) return;
  tell(adventure, { balm: player.id, to: to.map(p => p.id) });
  for (const p of to) heal(adventure, player, p, BALM.heals * much, 'balm', null);
}
/** On a main hand it waits, because that hits all the time. */
export function balmOnHit(adventure: Adventure, player: Player, at?: { x: number; z: number }) {
  const { balms } = healingIn(adventure), key = adventure.key(player);
  if (adventure.now < (balms.get(key) ?? 0)) return;
  balms.set(key, adventure.now + BALM.wait);
  balm(adventure, player, at);
}

/** Who has heard that a staff needs a Life Pendant to heal. */
const told = new WeakSet<Player>();
/** How much further a staff reaches with its board. */
const bigOf = (adventure: Adventure, player: Player) => buildOf(adventure, player).slots.weapon?.bigger ?? 1;
/** Whom a cast goes to. at: where the mouse is, or null for whatever is near. last: whom their beam was on. With nobody to be found it is themselves. */
function chosen(adventure: Adventure, player: Player, at: Spot | null, last?: Kept): Pick<Cast, 'to' | 'foe'> {
  const big = bigOf(adventure, player), reach = STAFF.reach * big, piece = buildOf(adventure, player).slots.weapon, mends = mendsWith(piece);
  // Without Life it is for enemies too, so a friend with full health doesn't take the beam away from them, nor from a friend who is hurt.
  const both = mends && !livens(piece), all = friendsNear(adventure, player, reach), needy = all.filter(p => isHurt(adventure, p)), foes = both ? foesNear(adventure, player, reach) : [];
  const friends = !mends ? [] : !both ? all : needy.length ? needy : all.filter(p => meansFull(p, at, foes));
  const { health, most } = healthOf(adventure, player), hurt = mends && health < most, self = { to: player, foe: null };
  if (!at) {
    const needs = mends ? neediest(adventure, player, reach, [player]) : undefined, to = needs && (!both || friends.includes(needs)) ? needs : undefined, foe = to || (hurt && !both) ? null : snapsTo(foesOf(adventure), player, player, null, big);
    return to ? { to, foe: null } : foe ? { to: null, foe } : self;
  }
  const kept = last && holds(adventure, player, last) && !(both && last.to && !isHurt(adventure, last.to)) ? last : null;
  // It stays on a friend until the mouse is on somebody else, see `turn`.
  if (kept?.to) return { to: kept.to, foe: null };
  // An enemy right under the mouse comes before a friend who is only near it, and so does the one it is on.
  const friend = friends.sort((a, b) => gap(a, at) - gap(b, at))[0], under = touched(adventure, at, 0.6), pointed = under && gap(player, under) - radiusOf(under) <= reach ? under : null;
  const foe = snapsTo(foesOf(adventure), player, at, kept?.foe ?? null, big), near = pointed ?? foe;
  // Without Life, a friend who is hurt and near the mouse comes first unless an enemy is clearly nearer to it.
  if (friend && gap(friend, at) <= (pointed || (kept && !both) ? STAFF.onto : STAFF.aim) && (!both || pointed || !near || gap(friend, at) <= gap(near, at) - radiusOf(near) + HELPING.aims)) return { to: friend, foe: null };
  if (pointed && !kept) return { to: null, foe: pointed };
  // Whoever points at themselves heals themselves, also in a fight. That needs Life.
  if (hurt && !both && !kept && gap(player, at) <= STAFF.onto) return self;
  if (friend && !kept && (!foe || gap(friend, at) < gap(foe, at) - radiusOf(foe))) return { to: friend, foe: null };
  return foe ? { to: null, foe } : friend ? { to: friend, foe: null } : self;
}
/** The friends that a beam from here reaches. */
const friendsNear = (adventure: Adventure, player: Player, reach: number) => [...adventure.players.values()].filter(p => p !== player && !isDown(adventure, p) && gap(p, player) <= reach);
const foesNear = (adventure: Adventure, player: Player, reach: number) => foesOf(adventure).filter(f => gap(f, player) - f.radius <= reach);
/** Whether the beam is on a friend whom it heals nothing. */
const isSpare = (adventure: Adventure, player: Player, to: Player | null) => !!to && to !== player && !livens(buildOf(adventure, player).slots.weapon) && !isHurt(adventure, to);
CASTS.bloom_staff = (adventure, player, at, quick) => {
  const mends = mendsWith(buildOf(adventure, player).slots.weapon), mine = healingIn(adventure), { now } = adventure, { to, foe } = chosen(adventure, player, at, mine.kept.get(player));
  const time = WEAPONS.bloom_staff.moves[0].time / quick;
  // Whoever tries to heal with it hears why it doesn't, once.
  if (!mends && !foe && at && !told.has(player) && [...adventure.players.values()].some(p => p !== player && gap(p, at) <= STAFF.aim)) { told.add(player); adventure.say(player, 'This staff heals only with a Life Patch beside it.'); }
  // With nobody to heal but themselves, the next cast looks again.
  mine.kept.set(player, { to: to === player ? null : to, foe, free: freeAt(adventure, player) });
  const { power } = grandOf(adventure, player);
  // Their dash is the wind-up of this one, as with every weapon, so it isn't over when that dash comes. Whatever is left of the one before is.
  mine.casts = mine.casts.filter(c => c.player !== player);
  mine.casts.push({ player, dashes: player.dashes + Number(adventure.dashComes(player)), at, to, foe, spare: isSpare(adventure, player, to), pulses: STAFF.pulses.map((p, nth) => ({ at: now + p.at / quick, heals: p.heals * power, damage: p.damage * power, nth })) });
  tell(adventure, { beam: player.id, to: to?.id ?? null, foe: idOf(foe), ms: Math.round(time) });
};
// Nobody hears that it ended: whoever holds the button has the next one at once, and whoever let go says so (`stop`).
BROKEN.push((adventure, player) => { const mine = healingIn(adventure), had = mine.casts.length; mine.casts = mine.casts.filter(c => c.player !== player); return mine.casts.length < had; });
/** What their beam does jumps on from whoever it is on to somebody else, and a smaller beam shows it. False if they have no beam there. */
export function bendBeam(adventure: Adventure, player: Player, from: { to?: Player; foe?: Imp | Foe }, next: { to?: Player; foe?: Imp | Foe }): boolean {
  const kept = healingIn(adventure).kept.get(player);
  if (!kept || (from.to ? kept.to !== from.to : kept.foe !== from.foe)) return false;
  tell(adventure, { bends: player.id, to: next.to?.id ?? null, foe: idOf(next.foe ?? null) });
  return true;
}
const idOf = (foe: Imp | Foe | null): number | null => (foe ? ('id' in foe ? foe.id : foe.mind?.id ?? null) : null);
/** The mouse is on somebody else now, or nearer to another enemy, so the beam goes over to them, with the pulses that are left. id: which enemy it is, for one that has walked on meanwhile or stands in a crowd. */
function turn(adventure: Adventure, player: Player, at: Spot, id: unknown) {
  const mine = healingIn(adventure), kept = mine.kept.get(player), cast = mine.casts.find(c => c.player === player);
  if (!kept || !cast) return;
  const piece = buildOf(adventure, player).slots.weapon, reach = STAFF.reach * bigOf(adventure, player), all = friendsNear(adventure, player, reach), needy = all.some(p => isHurt(adventure, p));
  const friends = mendsWith(piece) ? [...adventure.players.values()].filter(p => p !== player && gap(p, at) <= STAFF.onto && (livens(piece) || isHurt(adventure, p) || (!needy && meansFull(p, at, foesNear(adventure, player, reach))))) : [];
  let to = friends.sort((a, b) => gap(a, at) - gap(b, at))[0] ?? null;
  const meant = typeof id === 'number' ? impsIn(adventure).get(id) : undefined, foe = meant ?? (to ? null : touched(adventure, at, 0.6));
  if (foe) to = null;
  if ((to === kept.to && foe === kept.foe) || !holds(adventure, player, { to, foe })) return;
  cast.at = at;
  goOver(adventure, kept, cast, { to, foe });
}
function goOver(adventure: Adventure, kept: Kept, cast: Cast, { to, foe }: Pick<Cast, 'to' | 'foe'>) {
  Object.assign(kept, { to, foe }); Object.assign(cast, { to, foe, spare: isSpare(adventure, cast.player, to) });
  tell(adventure, { turns: cast.player.id, to: to?.id ?? null, foe: idOf(foe) });
}
const radiusOf = (who: Imp | Foe) => ('id' in who ? kindOf(who).target : who.radius);
/** Every enemy that a beam finds by itself. A thread in the way has to be pointed at. */
const foesOf = (adventure: Adventure) => [...[...impsIn(adventure).values()].filter(imp => imp.state !== 'dead' && imp.state !== 'sprout'), ...[...foesIn(adventure)].filter(foe => !foe.aside)].map(who => ({ who: who as Imp | Foe, x: who.x, z: who.z, radius: radiusOf(who) }));
const gone = (adventure: Adventure, who: Imp | Foe) => ('id' in who ? who.hp <= 0 || !impsIn(adventure).has(who.id) : !foesIn(adventure).has(who));

/** Whether a beam can stay on whoever it is on. */
function holds(adventure: Adventure, player: Player, { to, foe }: Pick<Cast, 'to' | 'foe'>): boolean {
  const other = to ?? foe;
  return other !== null && !(to ? isDown(adventure, to) || !adventure.players.has(to.id) : gone(adventure, foe!)) && gap(player, other) - (foe ? radiusOf(foe) : 0) <= STAFF.holds * bigOf(adventure, player);
}
/** Their beam ends, and they may begin again at once. */
function stop(adventure: Adventure, player: Player, lost = false) {
  const mine = healingIn(adventure), kept = mine.kept.get(player);
  mine.casts = mine.casts.filter(c => c.player !== player);
  if (!kept) return;
  mine.kept.delete(player); letGo(adventure, player, kept.free);
  tell(adventure, { ends: player.id, ...(lost && { lost }) });
}

function pulse(adventure: Adventure, cast: Cast, one: Cast['pulses'][number]) {
  const { player, to, foe } = cast, other = to ?? foe;
  beat(adventure, cast, one);
  if (one.nth === STAFF.pulses.length - 1) for (const heard of CAST) heard(adventure, player, other && other !== player ? Math.atan2(other.x - player.x, other.z - player.z) : player.facing);
}
function beat(adventure: Adventure, { player, to, foe }: Cast, { heals, damage: hurts, nth }: Cast['pulses'][number]) {
  const piece = buildOf(adventure, player).slots.weapon, stronger = (piece?.stronger ?? 1) * twice(piece);
  if (foe) {
    const dir = Math.atan2(foe.x - player.x, foe.z - player.z), damage = tidy(hurts * stronger * glowOf(adventure, player));
    dealsAs('swing', () => { wield(adventure, player, foe, dir, { damage, stagger: 1, push: 0, soft: nth < STAFF.pulses.length - 1, light: nth < STAFF.pulses.length - 1 ? 'light' : 'last' }); });
    for (const heard of STRUCK) heard(adventure, { player, who: foe, damage, dir, move: nth });
    for (const heard of WAVED) heard(adventure, { player, dir, damage, move: nth });
    return;
  }
  if (!to || !mendsWith(piece) || (to === player && !livens(piece))) return;
  const last = nth === STAFF.pulses.length - 1, much = heal(adventure, player, to, heals * stronger * (to === player ? STAFF.self : beamHeals()), 'staff', piece);
  // Not for a friend who needed nothing, or a Balm Leaf would heal its holder again and again beside anybody.
  if (piece?.mends && (much || livens(piece))) balmOnHit(adventure, player, to);
  for (const heard of HEALED) heard(adventure, { player, friend: to, much, pulse: nth });
  if (last && livens(piece)) glow(adventure, player, to);
}

/** Their last sweep that healed, so that one that hits several enemies heals once. */
const swept = new WeakMap<Player, number>();
STRUCK.push((adventure, { player, move }) => {
  const piece = buildOf(adventure, player).slots.weapon;
  if (piece?.mends) balmOnHit(adventure, player);
  if (piece?.item !== 'harvest_sickle' || !mendsWith(piece) || move !== WEAPONS.harvest_sickle.moves.length - 1 || swept.get(player) === adventure.now) return;
  swept.set(player, adventure.now);
  const power = piece.stronger * twice(piece) * grandOf(adventure, player).power, friend = neediest(adventure, player, SICKLE.reach, [player]);
  if (livens(piece)) heal(adventure, player, player, SICKLE.heals * power, 'sickle', piece);
  if (!friend) return;
  const got = heal(adventure, player, friend, sweepHeals() * power, 'sickle', piece);
  for (const heard of HEALED) heard(adventure, { player, friend, much: got, pulse: move });
  if (livens(piece)) glow(adventure, player, friend);
});

/** An ethereal blade heals every friend it touches, and its last blow makes them glow. The first blows are decided when someone presses, and heal when they land. */
SWUNG.push((adventure, { player, dir, move }) => {
  const piece = buildOf(adventure, player).slots.weapon;
  if (!piece?.ethereal || !(piece.item in WEAPONS)) return;
  const weapon: Weapon = WEAPONS[piece.item as WeaponName], blow = weapon.moves[move]!, grand = grandOf(adventure, player), reach = (blow.reach ?? weapon.reach) * piece.bigger * grand.reach + ETHEREAL.wide, arc = blow.arc ?? weapon.arc;
  const touch = () => {
    if (isDown(adventure, player)) return;
    const from = { x: player.x + Math.sin(dir) * (weapon.ahead ?? 0), z: player.z + Math.cos(dir) * (weapon.ahead ?? 0) };
    for (const friend of adventure.players.values()) {
      if (friend === player || isDown(adventure, friend) || gap(friend, from) > reach || (gap(friend, from) > 0.2 && Math.abs(wrap(Math.atan2(friend.x - from.x, friend.z - from.z) - dir)) > arc)) continue;
      const much = heal(adventure, player, friend, blow.damage * ETHEREAL.heals * piece.stronger * twice(piece) * grand.power, 'ethereal', piece);
      for (const heard of HEALED) heard(adventure, { player, friend, much, pulse: move });
      if (move === weapon.moves.length - 1) glow(adventure, player, friend);
    }
  };
  if (blow.charges || grand.finale) touch(); else healingIn(adventure).touches.push({ at: adventure.now + blow.contact, player, run: touch });
});

/** Not more often than this, in milliseconds. */
const WELL = 200;
/** Friends see how much health someone has, so that a healer knows who needs it. */
function share(adventure: Adventure, mine: Healing) {
  if (adventure.players.size < 2 || adventure.now - mine.toldAt < WELL) return;
  const well = [...adventure.players.values()].map(p => { const { health, most } = healthOf(adventure, p); return [p.id, Math.round(health), most] as [number, number, number]; }), text = JSON.stringify(well);
  if (text === mine.told) return;
  mine.told = text; mine.toldAt = adventure.now;
  tell(adventure, { well });
}

export const healing: Feature = {
  gear: true,
  joined(adventure, player) {
    const mine = healingIn(adventure);
    mine.told = '';
    for (const p of adventure.players.values()) { const ms = glowLeft(adventure, p); if (ms) tell(adventure, { glow: p.id, ms }, player); }
  },
  left(adventure, player) {
    const mine = healingIn(adventure);
    mine.casts = mine.casts.filter(c => c.player !== player && c.to !== player);
    mine.kept.delete(player);
    for (const [healer, { to }] of [...mine.kept]) if (to === player) stop(adventure, healer, true);
    mine.touches = mine.touches.filter(t => t.player !== player);
  },
  /** Whoever lets go stops their beam, and whoever points at somebody else moves it there. */
  ask(adventure, player, { stop: stops, turn: at, foe }) {
    if (stops === true) stop(adventure, player);
    else if (Array.isArray(at) && Number.isFinite(at[0]) && Number.isFinite(at[1])) turn(adventure, player, { x: at[0] as number, z: at[1] as number }, foe);
  },
  step(adventure) {
    const mine = healingIn(adventure), { now } = adventure;
    for (const player of adventure.players.values()) if (glowLeft(adventure, player) && isDown(adventure, player)) { dimGlow(adventure, player); tell(adventure, { glow: player.id, ms: 0 }); }
    // Whoever has something else in their hands has no beam.
    for (const player of [...mine.kept.keys()]) if (weaponOf(wornBy(adventure, player)) !== 'bloom_staff') stop(adventure, player);
    for (const cast of [...mine.casts]) if (!holds(adventure, cast.player, cast) && !isDown(adventure, cast.player)) stop(adventure, cast.player, true);
    // Whoever began before anybody was near goes over to the first who is, without waiting for the next cast. So does whoever is on a friend with full health, once somebody needs it more.
    for (const cast of mine.casts) if (cast.to === cast.player || cast.spare) {
      const kept = mine.kept.get(cast.player), next = chosen(adventure, cast.player, cast.at);
      if (kept && next.to !== cast.player && (next.to !== cast.to || next.foe !== cast.foe)) goOver(adventure, kept, cast, next);
    }
    mine.casts = mine.casts.filter(cast => {
      const { player } = cast;
      if (isDown(adventure, player) || player.dashes > cast.dashes) { tell(adventure, { ends: player.id }); return false; }
      while (cast.pulses.length && cast.pulses[0]!.at <= now) pulse(adventure, cast, cast.pulses.shift()!);
      return cast.pulses.length > 0;
    });
    const due = mine.touches.filter(t => t.at <= now);
    if (due.length) { mine.touches = mine.touches.filter(t => t.at > now); for (const t of due) t.run(); }
    share(adventure, mine);
  },
};
