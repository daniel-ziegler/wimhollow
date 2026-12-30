// A tree that people are cutting. client/chopping/ says how it stands and falls, and the forest draws it so, with the same trunk and treetop that it always had.
import type { Scenery } from '../../../rules/map';
import { GRANDS } from '../../../rules/areas-map';
import { chance } from '../../../rules/forest';
import { CUT, stanceOf, wideAt } from './trunks';

/** size: next to its own, while it grows back. lean: how far it has fallen, in radians, towards dir, a direction on the ground. x and z: how far it sways, for each tile of its height. rustle: how far its leaves fly about. parted: whether the trunk is cut through. off: how far it slid from its stump. */
export interface Held { size: number; lean: number; dir: number; x: number; z: number; rustle: number; parted: boolean; off: number; /** How far a rare one has faded into light, from 0 to 1. */ fade?: number; /** How far off the ground it is, and how much it is stretched. */ up?: number; wide?: number; tall?: number }

/** Where people cut a tree: how wide the trunk is there, how high that is, and how long the rest of it is. */
export interface Grip { r: number; high: number; long: number }
/** Half as wide as the painted trunks are where they are cut. */
const PAINTED: Record<string, number> = { birch1: 0.21, birch2: 0.24, birch3: 0.22, birch4: 0.26 };
/** How wide the crooked trunks of the Hollow are there. */
const CROOKED = 0.34;
export function gripOf(item: Scenery): Grip {
  const { size } = item;
  if (item.kind === 'grand') { const { key, tall } = GRANDS[item.look!]!; return { r: PAINTED[key]! * size, high: 0.52 * size, long: tall * size }; }
  if (item.kind === 'hollowtree') return { r: CROOKED * size, high: CUT * size, long: 6 * size };
  const { look, thick } = stanceOf(item); let wide = 0;
  for (let i = 0; i < 16; i++) wide += wideAt(look, CUT, i / 16 * Math.PI * 2) / 16;
  return { r: wide * size * thick, high: CUT * size, long: 6.4 * size };
}
/** How much of the violet its leaves have, for the ones that fly off. */
export const tintOf = (item: Scenery) => chance(item.id, 5, 17);
