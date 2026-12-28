// What the Helping Hand does besides the healing that is part of the Wooden Staff's beam and the Silver Wand's light: the Silver Staff's last hit and its bolts, and a little for whoever has no friend near. Its numbers are in rules/helping.ts.
import type { Adventure } from '../adventure';
import { HELPING } from '../helping';
import { far as gap } from '../numbers';
import type { Player } from '../world';
import { buildOf, type SlotBuild } from './build';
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

/** What a whole combo heals. */
const comboOf = (piece: SlotBuild) => staffOf(piece.item)?.pulses.reduce((sum, p) => sum + p.heals, 0) ?? HELPING.twirl;
/** So that a hit on several enemies counts once. */
const helped = new WeakMap<Player, number>();
STRUCK.push((adventure, { player, move }) => {
  const piece = buildOf(adventure, player).slots.weapon;
  if (!piece?.friends || helped.get(player) === adventure.now) return;
  const last = (piece.item === 'bloom_staff' ? staffOf(piece.item)!.pulses.length : piece.item in WEAPONS ? WEAPONS[piece.item as keyof typeof WEAPONS].moves.length : 0) - 1;
  if (move !== last || [...adventure.players.values()].some(p => p !== player && !isDown(adventure, p) && gap(p, player) <= HELPING.near)) return;
  helped.set(player, adventure.now);
  heal(adventure, player, player, comboOf(piece) * HELPING.alone * powerOf(piece) * grandOf(adventure, player).power, 'helping', piece);
});

export const helping: Feature = { gear: true };
