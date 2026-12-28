// A small garden for pages made to try farming: SHOW=farm with WORLD=gear.
import type { Adventure } from '../adventure';
import { CROP_IDS, CROPS, RIPE, WATER } from '../crops';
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
  const bed = adventure.add('planter', x - 1.5, z - 2.5, { turn: 0, crop: crop(0), stage: RIPE }).id;
  adventure.change(adventure.things.get(bed)!, { bed });
  adventure.add('planter', x - 1.5, z - 1.5, { turn: 1, bed, crop: crop(1), stage: 2, until });
  adventure.add('planter', x - 0.5, z - 1.5, { turn: 2, bed, crop: crop(2), stage: 1, until });
  adventure.add('planter', x - 0.5, z - 2.5, { turn: 3, bed });
  adventure.add('planter', x + 1.5, z - 1.5, { crop: crop(3), stage: 2, until, wet: now + WATER.lasts, days: 1 });
  adventure.add('planter', x + 2.5, z - 1.5, { crop: 'starberry', stage: RIPE });
  adventure.add('planter', x + 2.5, z + 0.5);
  // With the first thing in it raiders come, because the plants count too.
  adventure.add('storage_chest', x + 0.5, z + 0.5);
  // A sword that teaches no recipe, whose card would lie over the garden.
  adventure.give(player, { moonsliver: 1, pail: 1, starberry: 5, planter: 1, garden_plot: 1, ...Object.fromEntries(CROP_IDS.map(id => [CROPS[id].seed, 4])) });
  farming.joined!(adventure, player);
  // A little hurt, so that a star berry shows what it does.
  hurtPlayer(adventure, player, 60, 0, 0);
}

/** SHOW=planters: sketches of upgraded planters for the proposal. */
export function tryPlanters(adventure: Adventure, player: Player) {
  const rows: readonly (readonly [string, (typeof CROP_IDS)[number]])[][] = [
    [['forest/1/sun', 'dewberry'], ['hollow/1/tortoise', 'button_squash'], ['mountain/1/butterfly', 'cloudberry']],
    [['forest/2/dandelion/melon', 'acorn_squash'], ['hollow/2/moon/star', 'heartbeet'], ['mountain/2/bell/egg', 'cloudberry']],
  ];
  const { land } = adventure, seen = open(land, closedWithGear(adventure), hides);
  const from = (s: { x: number; z: number }, right: number, down: number) => ({ x: s.x + (right + down) / Math.SQRT2, z: s.z + (down - right) / Math.SQRT2 });
  const spots = [-2, 0, 2.4, 5].flatMap(d => [-3, -1.5, 0, 1.5, 3].map(r => [r, d] as const));
  let best = { x: player.x, z: player.z }, most = -1;
  for (let far = 0; far < 60 && most < spots.length; far += 2) for (let a = 0; a < 6.28; a += 2 / Math.max(2, far)) {
    const s = { x: player.x + Math.sin(a) * far, z: player.z + Math.cos(a) * far }, room = spots.filter(([r, d]) => { const at = from(s, r, d); return seen(at) && land.isFree(at.x, at.z, 0.6) && (land.map.wild?.shore(at.x, at.z) ?? 9) > 0.8; }).length;
    if (room > most) { best = s; most = room; }
  }
  for (let r = -6; r <= 6; r += 1) for (let d = -4; d <= 7; d += 1) { const at = from(best, r, d); adventure.clearGround(at.x, at.z); }
  rows.forEach((row, j) => row.forEach(([style, crop], i) => { const at = from(best, (i - 1) * 2.5, j * 2.7 - 1.5); adventure.add('planter', at.x, at.z, { style, crop, stage: RIPE }); }));
  const plain = from(best, -1.7, 4.3), lit = from(best, 0.3, 4.3), you = from(best, 2.7, 3.8);
  adventure.add('planter', plain.x, plain.z, { crop: 'dewberry', stage: RIPE }); adventure.add('planter', lit.x, lit.z, { style: 'forest/1/star/lit', crop: 'dewberry', stage: RIPE });
  adventure.moveTo(player, you.x, you.z);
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
  CROP_IDS.forEach((crop, i) => { const [r, d] = spots[i]!, { x, z } = from(best, r, d); adventure.add('planter', x, z, { crop, stage: RIPE }); });
  const left = from(best, -1.8, 0), empty = from(best, 1.8, 0);
  adventure.add('planter', left.x, left.z, { crop: 'button_squash', stage: RIPE - 1, until }); adventure.add('planter', empty.x, empty.z);
  adventure.moveTo(player, best.x, best.z);
  adventure.give(player, { pail: 1, starberry: 3, elderberry_seed: 4, button_squash_seed: 4, buckwheat_seed: 4 });
  farming.joined!(adventure, player);
}
