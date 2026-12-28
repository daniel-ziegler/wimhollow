// What the Helping Hand does besides the healing that is part of the Wooden Staff's beam and the Silver Wand's light: the Silver Staff's last hit and its bolts, and a little for whoever has no friend near. Its numbers are in rules/helping.ts.
import type { Adventure } from '../adventure';
import { aidBy, aidFrom, HELPING, sweepHeals } from '../helping';
import { itemInfo } from '../items';
import { far as gap } from '../numbers';
import type { Player } from '../world';
import { aidOf, endAids, giveAid } from './aid';
import { buildOf, FOR_NOW, type Build, type SlotBuild } from './build';
import { alongLine, grandOf, isDown, STRUCK, SWUNG, WEAPONS, type Weapon } from './combat';
import type { Feature } from './feature';
import { heal, HEALED, isHurt, staffOf } from './healing';
import { wrap } from './imps';

const powerOf = (piece: SlotBuild) => piece.stronger * (piece.twice ? 1.5 : 1) * (piece.friends ?? 0);
function mend(adventure: Adventure, player: Player, friend: Player, piece: SlotBuild, much: number, pulse: number) {
  const got = heal(adventure, player, friend, much * powerOf(piece), 'helping', piece);
  for (const heard of HEALED) heard(adventure, { player, friend, much: got, pulse });
}
const STAFF: Weapon = WEAPONS.storm_staff, LAST = STAFF.moves.length - 1;

/** The Silver Staff's last hit heals the friends it goes through. */
SWUNG.push((adventure, { player, dir, move }) => {
  const piece = buildOf(adventure, player).slots.weapon;
  if (!piece?.friends || piece.item !== 'storm_staff' || move !== LAST) return;
  const blow = STAFF.moves[LAST]!, grand = grandOf(adventure, player), reach = (blow.reach ?? STAFF.reach) * piece.bigger * grand.reach + HELPING.wide;
  for (const friend of adventure.players.values()) {
    if (friend === player || isDown(adventure, friend) || gap(friend, player) > reach || Math.abs(wrap(Math.atan2(friend.x - player.x, friend.z - player.z) - dir)) > (blow.arc ?? STAFF.arc)) continue;
    mend(adventure, player, friend, piece, HELPING.twirl * grand.power, LAST);
  }
});
/** A bolt heals every friend who is hurt on its way from one spot to the next, and flies on. healed: whom this press healed already. */
export function mendOnWay(adventure: Adventure, player: Player, piece: SlotBuild, from: { x: number; z: number }, to: { x: number; z: number }, size: number, charge: number, healed: Set<Player>) {
  if (!piece.friends) return;
  const long = gap(from, to), dir = Math.atan2(to.x - from.x, to.z - from.z), reach = size + HELPING.wide, [quick, full] = HELPING.bolt;
  for (const friend of adventure.players.values()) {
    if (friend === player || healed.has(friend) || isDown(adventure, friend) || !isHurt(adventure, friend)) continue;
    const { on, off } = alongLine(friend.x - from.x, friend.z - from.z, dir);
    if (on < -reach || on > long + reach || off > reach) continue;
    healed.add(friend);
    mend(adventure, player, friend, piece, quick + (full - quick) * charge, LAST);
  }
}

/** Whether each has been without a friend near for a while, and since when that is about to change. Nobody near the edge flickers, because it waits both ways. */
const lonely = new WeakMap<Player, { alone: boolean; since: number | null; told: string }>();
const isLifted = (player: Player) => !!HELPING.lifts && !!lonely.get(player)?.alone;
const hasFriend = (adventure: Adventure, player: Player) => [...adventure.players.values()].some(p => p !== player && !isDown(adventure, p) && gap(p, player) <= HELPING.near);
function watch(adventure: Adventure, player: Player) {
  const alone = !hasFriend(adventure, player), had = lonely.get(player) ?? { alone, since: null, told: '' };
  lonely.set(player, had);
  if (alone === had.alone) had.since = null;
  else if (adventure.now >= (had.since ??= adventure.now) + HELPING.waits) { had.alone = alone; had.since = null; }
  const helps = buildOf(adventure, player).slots.weapon?.friends ? (isLifted(player) ? 'alone' : 'helps') : 'none';
  if (helps !== had.told) { had.told = helps; adventure.news('healing', { hand: helps }, player); }
}

/** Boards of people who are stronger or faster for now, so that each is made only once. */
const lits = new WeakMap<Build, Map<string, Build>>();
FOR_NOW.push((adventure, player, build) => {
  const { weapon } = build.slots;
  if (!weapon) return build;
  const [strong, quick] = [aidOf(adventure, player, 'strong'), aidOf(adventure, player, 'quick')], full = weapon.friends && isLifted(player) ? weapon.full ?? 1 : 1;
  if (!strong && !quick && full === 1) return build;
  const key = `${strong} ${quick} ${full}`, made = lits.get(build) ?? lits.set(build, new Map()).get(build)!, old = made.get(key);
  if (old) return old;
  const next: Build = { ...build, slots: { ...build.slots, weapon: { ...weapon, stronger: weapon.stronger * (1 + strong) * full, quicker: weapon.quicker * (1 + quick), ...(weapon.friends && { friends: weapon.friends / full }) } } };
  made.set(key, next);
  return next;
});

/** The last hit of a sword, a hammer, a shield or the spear helps every friend around, whether it meets an enemy or not. */
SWUNG.push((adventure, { player, move }) => {
  const piece = buildOf(adventure, player).slots.weapon, aid = piece?.friends && aidFrom(piece.item);
  if (!aid || itemInfo(piece.item).bow || move !== WEAPONS[piece.item as keyof typeof WEAPONS].moves.length - 1) return;
  for (const friend of adventure.players.values()) if (friend !== player && !isDown(adventure, friend) && gap(friend, player) <= aidBy(piece.item, aid).tiles) giveAid(adventure, friend, piece.item, aid, 1, piece.efficacy);
});
/** An arrow makes every friend faster whom it passes on its way from one spot to the next, and flies on. passed: whom it met already. */
export function aidOnWay(adventure: Adventure, player: Player, from: { x: number; z: number }, to: { x: number; z: number }, passed: Set<Player>) {
  const piece = buildOf(adventure, player).slots.weapon, aid = piece?.friends && aidFrom(piece.item);
  if (!aid) return;
  const long = gap(from, to), dir = Math.atan2(to.x - from.x, to.z - from.z), reach = HELPING.wide;
  for (const friend of adventure.players.values()) {
    if (friend === player || passed.has(friend) || isDown(adventure, friend)) continue;
    const { on, off } = alongLine(friend.x - from.x, friend.z - from.z, dir);
    if (on < -reach || on > long + reach || off > reach) continue;
    passed.add(friend); giveAid(adventure, friend, piece.item, aid, 1, piece.efficacy);
  }
}

/** What a whole combo heals. */
const comboOf = (piece: SlotBuild) => staffOf(piece.item)?.pulses.reduce((sum, p) => sum + p.heals, 0) ?? (piece.item === 'harvest_sickle' ? sweepHeals() : HELPING.twirl);
/** So that a hit on several enemies counts once. */
const helped = new WeakMap<Player, number>();
STRUCK.push((adventure, { player, move }) => {
  const piece = buildOf(adventure, player).slots.weapon;
  if (HELPING.lifts || !piece?.friends || helped.get(player) === adventure.now) return;
  const last = (piece.item === 'bloom_staff' ? staffOf(piece.item)!.pulses.length : piece.item in WEAPONS ? WEAPONS[piece.item as keyof typeof WEAPONS].moves.length : 0) - 1;
  if (move !== last || hasFriend(adventure, player)) return;
  helped.set(player, adventure.now);
  const aid = aidFrom(piece.item);
  if (aid) { giveAid(adventure, player, piece.item, aid, HELPING.alone, piece.efficacy); return; }
  heal(adventure, player, player, comboOf(piece) * HELPING.alone * powerOf(piece) * grandOf(adventure, player).power, 'helping', piece);
});

export const helping: Feature = { gear: true, left(_, player) { endAids(player); lonely.delete(player); }, step(adventure) { for (const player of adventure.players.values()) watch(adventure, player); } };
