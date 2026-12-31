// How the shadows of people fight in the last fight: like clones of them. They run after whoever they belong to, faster than anybody walks, dash when they are left behind, and strike with the whole combo of the weapon that their person holds, in that weapon's own times.
// Nothing shows on the ground. What tells of a blow is the figure itself, which draws back before each one, longest before the first.
import { kinOf, moveIn, WEAPONS, type Weapon, type WeaponName } from '../combat';
import { LIGHT } from './boss';
import type { Mark, Spot } from './marks';

/** runs: tiles a second, where people walk 4.4. slower: so many times as long as its person takes for each blow. ready: at least so long it draws back before the first blow, and locks: so long before each one it stops turning, both in seconds. closes: how fast it comes closer in the middle of a combo, as a part of `runs`. rests: from one combo to the next.
 * hurts: what a whole combo does, shared among its blows as their damage is, and most: what one of them does at most.
 * dash: when its person is at least `from` away, it dashes `long` tiles in `lasts` seconds, and not again for `every`. shot: with a bow or a staff it stays about `keeps` away, and what it shoots flies `range` tiles, `speed` a second.
 * flinch: one blow that takes this part of its health breaks off its combo. apart: how close two of them get to each other. */
export const CLONE = {
  runs: 5.5, slower: 1.2, ready: 0.5, locks: 0.14, closes: 0.6, rests: 0.8, hurts: LIGHT * 1.9, most: LIGHT * 0.95,
  dash: { from: 3.2, long: 2.6, lasts: 0.2, every: 3.5 }, shot: { keeps: 4.5, range: 8, speed: 13, wide: 0.3 }, flinch: 0.4, apart: 1.05,
};
/** Whether it shoots from afar: bows and staffs. */
export const shoots = (weapon: WeaponName) => ['willow_bow', 'bloom_staff'].includes(kinOf(weapon));
const known = new Map<string, { lands: number; lasts: number; hurts: number }>();
/** One blow of its combo. lands, lasts: in seconds from its beginning. The browser poses it by the same. */
export function cloneBlow(weapon: WeaponName, move: number) {
  const key = `${weapon}${move}`; let blow = known.get(key);
  if (!blow) {
    const { contact, time, damage } = moveIn(weapon, move), { moves }: Weapon = WEAPONS[weapon], lands = Math.max(contact / 1000 * CLONE.slower, move ? 0 : CLONE.ready);
    known.set(key, blow = { lands, lasts: lands + (time - contact) / 1000 * CLONE.slower, hurts: Math.min(CLONE.most, CLONE.hurts * damage / moves.reduce((sum, m) => sum + m.damage, 0)) });
  }
  return blow;
}
/** How far it reaches with this blow. */
export function cloneReach(weapon: WeaponName, move: number) { const { reach, ahead = 0 }: Weapon = WEAPONS[weapon], own = moveIn(weapon, move); return (own.reach ?? reach) + (own.ahead ?? ahead) * 0.6; }
/** What this blow hits, from where it stands: a cut around it, a stab ahead, or a spot in front of it, as with the weapon. */
export function cloneMark(weapon: WeaponName, move: number, { x, z }: Spot, way: number): Mark {
  const own = moveIn(weapon, move), kind: Weapon = WEAPONS[weapon], radius = own.reach ?? kind.reach, line = own.line ?? kind.line ?? 0, ahead = own.ahead ?? kind.ahead ?? 0;
  if (line) return { shape: 'lane', x, z, way, long: radius, wide: line };
  if (ahead) return { shape: 'spot', x: x + Math.sin(way) * ahead, z: z + Math.cos(way) * ahead, radius };
  return { shape: 'wedge', x, z, way, radius, arc: Math.min(Math.PI, own.arc ?? kind.arc) };
}
