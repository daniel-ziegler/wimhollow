// How fast people walk while they attack. A browser slows its own person down (`pace` in client/fight.ts). Whoever the computer plays has no browser, so `paceNow` works it out for them, from what the server knows.
import type { Adventure } from '../adventure';
import type { Player } from '../world';
import { alongLine, enemiesNear, kinOf, moveIn, swingOf, weaponOf, WEAPONS, type Weapon, type WeaponName } from './combat';
import { wideAt } from './cloud-staff';
import { beamsOn } from './healing';
import { wornBy } from './gear';

/** swing: during an attack, for every weapon that has no `walks` of its own. charging: while they charge a staff or the spear. */
export const PACES = { swing: 0.6, charging: 0.5 } as const;
/** A bow holds people back while they draw it, most of all for the big shot, and lets them go a little once the arrow is off. */
export function bowPace(weapon: WeaponName, move: number, draws: boolean): number {
  if (weapon === 'emberwood_crossbow') return draws && move === WEAPONS.emberwood_crossbow.moves.length - 1 ? 0.35 : 1;
  return move > 2 && weapon === 'willow_bow' ? 0.3 : draws ? (move === 2 ? 0.15 : 0.3) : 0.45;
}
/** Whether an enemy stands where a wave of the Silver Wand goes. */
const isLit = (adventure: Adventure, player: Player, reach: number, nth: number) => enemiesNear(adventure, player, reach).some(who => { const { on, off } = alongLine(who.x - player.x, who.z - player.z, player.facing); return on > 0 && off <= wideAt(nth, on) + 0.3; });
/** For whoever the computer plays: how fast they walk just now. They hold the button for as long as they fight, so nothing lets them go early (`loose`). */
export function paceNow(adventure: Adventure, player: Player): number {
  const swing = swingOf(adventure, player), name = weaponOf(wornBy(adventure, player)), weapon: Weapon = WEAPONS[name];
  if (!swing) return 1;
  if (kinOf(name) === 'willow_bow' && swing.move >= 0) return bowPace(name, swing.move, swing.ms < moveIn(name, swing.move).contact);
  const shines = name === 'bloom_staff' ? beamsOn(adventure, player) : name === 'cloud_staff' && swing.move >= 0 && isLit(adventure, player, weapon.moves[swing.move]!.reach ?? weapon.reach, swing.move);
  return (shines ? weapon.beams : undefined) ?? (swing.move >= 0 ? moveIn(name, swing.move).walks : undefined) ?? weapon.walks ?? PACES.swing;
}
