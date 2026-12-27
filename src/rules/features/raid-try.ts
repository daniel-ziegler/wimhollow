// A small base that is ready at once, for trying the raid alone. A server never calls this.
import type { Adventure } from '../adventure';
import { RIPE } from '../crops';
import type { Spot } from '../spots';
import type { Thing } from '../things';
import type { Player } from '../world';
import { gardenAt, gardensIn } from './imps';
import { restart } from './waves';

/** From the button to the first imps. */
const SECONDS = 8;
/** What was built last time, which goes away first. */
const built = new WeakMap<Adventure, Thing[]>();

/** wide, back, front: how many tiles to each side of it, up and down the screen have to be free. The middle tile of open ground, as near as there is, where no tree hides the fight. On the screen, down is towards more x and more z. */
export function openGround({ land, things }: Adventure, from: Spot, wide = 2, back = 2, front = 3): Spot | null {
  const oaks = land.map.scenery.filter(s => s.kind === 'oak' && !land.felled.has(s.id)), gardens = gardensIn(things.values());
  let best: Spot | null = null, least = Infinity;
  for (let dz = -30; dz <= 30; dz++) for (let dx = -30; dx <= 30; dx++) {
    const x = Math.floor(from.x) + dx + 0.5, z = Math.floor(from.z) + dz + 0.5;
    const hidden = oaks.filter(s => { const down = (s.x - x + s.z - z) * Math.SQRT1_2, side = (s.x - x - s.z + z) * Math.SQRT1_2; return Math.abs(side) < 6 && down > -3 && down < 11; }).length, cost = hidden * 12 + Math.hypot(dx, dz);
    if (cost >= least || gardenAt(gardens, { x, z })) continue;
    let free = true;
    for (let tz = -back; free && tz <= front; tz++) for (let tx = -wide; tx <= wide; tx++) if (!land.isFree(x + tx, z + tz, 0.5)) { free = false; break; }
    if (free) { best = { x, z }; least = cost; }
  }
  return best;
}

export function tryRaid(adventure: Adventure, player: Player) {
  for (const thing of built.get(adventure) ?? []) if (adventure.things.has(thing.id)) adventure.remove(thing);
  const at = openGround(adventure, player);
  if (!at) { adventure.say(player, 'There’s no open ground near here. Walk on a little.'); return; }
  const { x, z } = at, made: Thing[] = [];
  for (let tz = -2; tz <= 3; tz++) for (let tx = -2; tx <= 2; tx++) adventure.clearGround(x + tx, z + tz);
  const wall = adventure.add('wall', x, z - 1.5, { turn: 0 });
  made.push(wall);
  for (const i of [-1, 0, 1]) {
    if (i) made.push(adventure.add('wall', x + i, z - 1.5, { turn: 0 }));
    made.push(adventure.add('wall', x - 1.5, z + i, { turn: 1 }), adventure.add('wall', x + 1.5, z + i, { turn: 1 }));
    made.push(i ? adventure.add('wall', x + i, z + 1.5, { turn: 0 }) : adventure.add('door', x, z + 1.5, { turn: 0, open: true }));
  }
  for (const side of [-0.9, 0.9]) made.push(adventure.gear ? adventure.add('planter', x + side, z + 0.2, { crop: 'dewberry', stage: RIPE }) : adventure.add('gem_plant', x + side, z + 0.2, { stage: 3, until: 0 }));
  made.push(adventure.add('storage_chest', x, z - 0.8, { branch: 12, stone: 8, glow_gem: 3 }));
  built.set(adventure, made);
  adventure.moveTo(player, x, z + 2.5);
  const { builders_wand, leather_boots, branch = 0 } = adventure.bag(player);
  adventure.give(player, { ...(!builders_wand && { builders_wand: 1 }), ...(!leather_boots && { leather_boots: 1 }), ...(branch < 20 && { branch: 20 - branch }) });
  restart(adventure, wall, SECONDS);
}
