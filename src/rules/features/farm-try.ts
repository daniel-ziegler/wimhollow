// A small garden for pages made to try farming: SHOW=farm with WORLD=gear.
import type { Adventure } from '../adventure';
import { CROP_IDS, CROPS, RIPE, WATER } from '../crops';
import type { Player } from '../world';
import { farming } from './farming';

export function tryFarm(adventure: Adventure, player: Player) {
  const { x, z } = { x: Math.round(player.x), z: Math.round(player.z) }, { now } = adventure;
  for (let dx = -4; dx <= 4; dx += 2) for (let dz = -4; dz <= 4; dz += 2) adventure.clearGround(x + dx, z + dz);
  const crop = (i: number) => CROP_IDS[i % CROP_IDS.length]!, until = now + 600_000;
  const bed = adventure.add('planter', x - 1.5, z - 2.5, { turn: 0, crop: crop(0), stage: RIPE }).id;
  adventure.change(adventure.things.get(bed)!, { bed });
  adventure.add('planter', x - 1.5, z - 1.5, { turn: 1, bed, crop: crop(1), stage: 2, until });
  adventure.add('planter', x - 0.5, z - 1.5, { turn: 2, bed, crop: crop(2), stage: 1, until });
  adventure.add('planter', x - 0.5, z - 2.5, { turn: 3, bed });
  adventure.add('planter', x + 1.5, z - 1.5, { crop: crop(3), stage: 2, until, wet: now + WATER.lasts, days: 1 });
  adventure.add('planter', x + 2.5, z - 1.5, { crop: 'starberry', stage: RIPE });
  adventure.add('planter', x + 2.5, z + 0.5);
  adventure.give(player, { pail: 1, starberry: 5, planter: 1, garden_plot: 1, ...Object.fromEntries(CROP_IDS.map(id => [CROPS[id].seed, 4])) });
  farming.joined!(adventure, player);
}
