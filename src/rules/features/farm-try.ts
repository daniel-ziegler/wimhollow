// A small garden for pages made to try farming: SHOW=farm with WORLD=gear.
import type { Adventure } from '../adventure';
import { CROP_IDS, cropInfo, CROPS, lovesShade, RIPE, WATER } from '../crops';
import type { Player } from '../world';
import { hurtPlayer } from './combat';
import { farming } from './farming';
import { closedWithGear, hides } from './gathering';
import { open } from './gathering-spots';

export function tryFarm(adventure: Adventure, player: Player) {
  // Up and to the right of the player on the screen, so that the water beside them stays free.
  const { x, z } = { x: Math.round(player.x) + 1, z: Math.round(player.z) - 3 }, { now } = adventure;
  for (let dx = -4; dx <= 4; dx += 2) for (let dz = -4; dz <= 4; dz += 2) adventure.clearGround(x + dx, z + dz);
  const crop = (i: number) => CROP_IDS[i % CROP_IDS.length]!, until = now + 600_000;
  const grand = { home: 'forest', arch: 1, left: 'sun_catcher', right: 'butterfly' }, bed = adventure.add('planter', x - 1.5, z - 2.5, { ...grand, turn: 0, crop: crop(0), stage: RIPE }).id;
  adventure.change(adventure.things.get(bed)!, { bed });
  adventure.add('planter', x - 1.5, z - 1.5, { ...grand, turn: 1, bed, crop: crop(1), stage: 2, until });
  adventure.add('planter', x - 0.5, z - 1.5, { ...grand, turn: 2, bed, crop: crop(2), stage: 1, until });
  adventure.add('planter', x - 0.5, z - 2.5, { ...grand, turn: 3, bed });
  adventure.add('planter', x + 1.5, z - 1.5, { crop: crop(3), stage: 2, until, wet: now + WATER.lasts, days: 1 });
  adventure.add('planter', x + 2.5, z - 1.5, { crop: 'starberry', stage: RIPE });
  adventure.add('planter', x + 2.5, z + 0.5);
  // Two mushrooms, one under a cover and one that waits for the night.
  adventure.add('planter', x + 3.5, z - 1.5, { crop: 'moonmorel', stage: 2, until, cover: 1 });
  adventure.add('planter', x + 3.5, z + 0.5, { crop: 'glowcap', stage: 2, until });
  // With the first thing in it raiders come, because the plants count too.
  adventure.add('storage_chest', x + 0.5, z + 0.5);
  // A sword that teaches no recipe, whose card would lie over the garden.
  adventure.give(player, { moonsliver: 1, pail: 1, pail_lily: 1, starberry: 5, planter: 1, garden_plot: 1, rain_chain: 1, shade_cover: 2, ...Object.fromEntries(CROP_IDS.map(id => [CROPS[id].seed, 4])) });
  farming.joined!(adventure, player);
  // A little hurt, so that a star berry shows what it does.
  hurtPlayer(adventure, player, 60, 0, 0);
}

/** SHOW=crops: one of every crop, ripe and in rows, with an empty planter and a few seeds in front. On the nearest open ground that has room for them. */
export function tryCrops(adventure: Adventure, player: Player) {
  const ACROSS = 7, GAP = 1.5, rows = Math.ceil(CROP_IDS.length / ACROSS), until = adventure.now + 600_000, { land } = adventure, seen = open(land, closedWithGear(adventure), hides);
  /** Right and down on the screen, from a spot. */
  const from = (s: { x: number; z: number }, right: number, down: number) => ({ x: s.x + (right + down) / Math.SQRT2, z: s.z + (down - right) / Math.SQRT2 });
  const spots = [...CROP_IDS.map((_, i) => [(i % ACROSS - (ACROSS - 1) / 2) * GAP, (Math.floor(i / ACROSS) - rows) * GAP] as const), [-1.8, 0], [1.8, 0], [0, 0.4]] as const;
  let best = { x: player.x, z: player.z }, most = -1;
  for (let far = 0; far < 60 && most < spots.length; far += 2) for (let a = 0; a < 6.28; a += 2 / Math.max(2, far)) {
    const s = { x: player.x + Math.sin(a) * far, z: player.z + Math.cos(a) * far }, room = spots.filter(([r, d]) => { const at = from(s, r, d); return seen(at) && land.isFree(at.x, at.z, 0.6) && (land.map.wild?.shore(at.x, at.z) ?? 9) > 0.8; }).length;
    if (room > most) { best = s; most = room; }
  }
  for (let right = -6; right <= 6; right += 1.2) for (let down = -rows * GAP - 1; down <= 1; down += 1.2) { const { x, z } = from(best, right, down); adventure.clearGround(x, z); }
  CROP_IDS.forEach((crop, i) => { const [r, d] = spots[i]!, { x, z } = from(best, r, d); adventure.add('planter', x, z, { crop, stage: RIPE, cover: lovesShade(crop) ? 1 : 0, home: cropInfo(crop).only ?? '' }); });
  const left = from(best, -1.8, 0), empty = from(best, 1.8, 0);
  adventure.add('planter', left.x, left.z, { crop: 'button_squash', stage: RIPE - 1, until }); adventure.add('planter', empty.x, empty.z);
  adventure.moveTo(player, best.x, best.z);
  adventure.give(player, { pail: 1, starberry: 3, shade_cover: 2, elderberry_seed: 4, moonmorel_seed: 4, glowcap_seed: 4, buckwheat_seed: 4 });
  farming.joined!(adventure, player);
}
