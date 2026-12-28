// A swing of the sickle harvests whatever is ripe in front of it, without E: everything in the planters that it reaches, and what grows wild.
import { isRipe, wildCrop } from '../crops';
import type { Feature } from './feature';
import { SWUNG, weaponOf } from './combat';
import { inSwath, pick } from './farming';
import { wornBy } from './gear';
import { pick as pickWild } from './wild-crops';

SWUNG.push((adventure, { player, dir }) => {
  if (weaponOf(wornBy(adventure, player)) !== 'harvest_sickle') return;
  const far = ({ x, z }: { x: number; z: number }) => Math.hypot(x - player.x, z - player.z), reached = [...adventure.things.values()].filter(t => inSwath(player, dir, t));
  // One pick goes on through all planters in reach.
  const planter = reached.filter(isRipe).sort((a, b) => far(a) - far(b))[0];
  if (planter) pick(adventure, player, planter, dir, true);
  for (const plant of reached) if (wildCrop(plant) && !plant.state.gone) pickWild(adventure, player, plant, true);
});

export const reaping: Feature = { gear: true };
