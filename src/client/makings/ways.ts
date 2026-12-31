// How each blow of a weapon goes through whoever it hits. What the weapon is made of is in matter.ts.
import { kinOf, type WeaponName } from '../../rules/features/combat';
import { fromRight, LAID, LAY } from '../../rules/features/blows';
import { makingOf } from './mix';

/** The second tier, whose combos go their own ways. The last of a shield is its throw. */
const ACROSS: { readonly [W in WeaponName]?: readonly (1 | -1 | 0 | null)[] } = { nightglass_daggers: [1, -1, 1, -1, 1, 1, 0, 0, -1, -1], moonsliver: [0, -1, 1, -1, 0, 1], frostfang: [-1, 1, -1, null, 1], nightglass_halberd: [0, 1, -1, 0, 0, null, 1], bellringer: [1, -1, null], edelweiss_spear: [0, 0, 0, 0, 0, 0, 0], storm_staff: [-1, 1, -1, 1, 1, 0], cloud_staff: [1, -1], moonwood_lantern: [1, -1, null], acorn_shield: [0, 0, 0, 1], silver_shield: [1, -1, 1, -1, 1, 1, 1, 1], nightglass_shield: [1, -1, 0, 1, 1, 0] };
/** Which way a blow goes across whoever it hits: 1 and -1 for a cut from side to side, 0 for one that goes straight in, and null for one that comes down from above. */
export function acrossOf(weapon: WeaponName, move: number, /** It comes from the other side (rules/features/turned.ts). */ turned = false): 1 | -1 | 0 | null {
  const laid = weapon === LAID ? LAY.chain?.[move] : undefined; if (laid) return laid.blow === 'slam' ? null : laid.blow === 'stab' ? 0 : fromRight(move) !== turned ? 1 : -1;
  if (weapon === LAID && LAY.chain) return 1;
  if (turned) { const across = acrossOf(weapon, move); return across === 1 ? -1 : across === -1 ? 1 : across; }
  const own = ACROSS[weapon]; if (own) return own[move] ?? 0;
  if (kinOf(weapon) === 'acorn_maul') return null;
  if (kinOf(weapon) === 'thorn_sword') return move === 2 ? null : move ? -1 : 1;
  if (kinOf(weapon) === 'greatsword') return move >= 3 ? null : move === 1 ? -1 : 1;
  if (weapon === 'harvest_sickle') return move === 1 || move > 2 ? -1 : 1;
  return 0;
}

/** It cuts along, goes in, hits flat, or is only light. */
export type Way = 0 | 1 | 2 | 3;
export const CUT = 0, STAB = 1, BLUNT = 2, LIGHT = 3;
/** A sword cuts, but its stab goes in. */
export function wayOf(weapon: WeaponName, across: ReturnType<typeof acrossOf>): Way {
  const { way } = makingOf(weapon);
  // A shield cuts with its rim, and bashes with its whole face.
  if ((weapon === 'acorn_shield' || weapon === 'nightglass_shield') && across === 0) return BLUNT;
  return way === 'magic' ? LIGHT : way === 'blunt' ? BLUNT : way === 'arrow' || across === 0 ? STAB : CUT;
}
