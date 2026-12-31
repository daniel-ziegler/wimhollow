// Combos that begin from the side where the weapon is. When a round ends on one side and the next would begin on the other, the whole next round is turned around: the same blows at the same moments, as seen in a mirror.
// The browser of whoever swings decides it from where their blade is drawn (`punch` in client/fight.ts), and tells the server, because hits come in the order in which the blade gets there, and friends see it too. Nothing else about a blow changes.
import type { WeaponName } from './combat';

/** On in the whole game since 31 December 2026. on: off only to compare it with how it was, in the lab. near: so far to the other side the blade has to point, in radians from straight ahead. waits: for so long after a swing its blade counts as still there, in milliseconds. */
export const TURNED = { on: true, near: 0.9, waits: 900 };
/** The Nightglass Shield comes to rest nearer to the middle. */
const NEAR: { readonly [W in WeaponName]?: number } = { nightglass_shield: 0.6 };
/** On which side the usual round begins: -1 for their right and 1 for their left. Only these weapons can be turned around. How they look then is in client/view/features/combat.ts (`OTHERS`). */
export const BEGINS: { readonly [W in WeaponName]?: 1 | -1 } = { thorn_sword: -1, moonsliver: -1, greatsword: -1, harvest_sickle: -1, frostfang: 1, bellringer: -1, silver_shield: -1, nightglass_shield: -1 };
/** Whether a round that begins now is turned around. yaw: which way the blade points, from the way they face. */
export const beginsOver = (weapon: WeaponName, yaw: number): boolean => TURNED.on && Math.abs(yaw) > (NEAR[weapon] ?? TURNED.near) && Math.sign(yaw) === -(BEGINS[weapon] ?? 0);
