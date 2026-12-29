// A small dry garden beside a path, for pages made to try a rainy day: SHOW=rain with WORLD=gear.
import type { Adventure } from '../adventure';
import { CROPS, RIPE, type CropId } from '../crops';
import type { Player } from '../world';
import { morningOf } from './rain-chain';

export function tryRain(adventure: Adventure, player: Player) {
  const { x, z } = { x: Math.round(player.x), z: Math.round(player.z) - 4 }, { now } = adventure;
  for (let dx = -3; dx <= 5; dx += 2) for (let dz = -4; dz <= 2; dz += 2) adventure.clearGround(x + dx, z + dz);
  const grows = (crop: CropId, stage: number) => ({ crop, stage, until: now + CROPS[crop].grows / RIPE });
  const bed = adventure.add('planter', x - 1.5, z - 1.5, { turn: 0, ...grows('dewberry', 2) }).id;
  adventure.change(adventure.things.get(bed)!, { bed });
  adventure.add('planter', x - 1.5, z - 0.5, { turn: 1, bed, ...grows('starberry', 2) });
  adventure.add('planter', x - 0.5, z - 0.5, { turn: 2, bed, ...grows('bellsquash', 1) });
  adventure.add('planter', x - 0.5, z - 1.5, { turn: 3, bed, ...grows('cloudberry', 2) });
  adventure.add('rain_chain', x - 1, z - 1, { bed, day: morningOf(adventure.moment) });
  adventure.give(player, { rain_chain: 1, garden_plot: 1 });
  adventure.add('planter', x + 1.5, z - 1.5, grows('starberry', 1));
  adventure.add('planter', x + 3.5, z - 1.5, grows('bellsquash', 2));
}
