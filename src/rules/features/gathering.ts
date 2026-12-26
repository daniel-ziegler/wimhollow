// Items lying in the world that come back after a while: gem seeds, branches, stones, glowcaps.
import type { Adventure } from '../adventure';
import { glowcapSpots } from '../hollow';
import { partsOf } from '../hollow-wide';
import { isItemId, type ItemId } from '../items';
import { tileAt, type Scenery } from '../map';
import { hasTaken } from './bag';
import { keyTaken } from './chest';
import { acornSpots, behindVine, truffleSpots } from './crow';
import type { Feature } from './feature';
import { branchSpots, stoneSpots, type Spot } from './gathering-spots';
import { bramblesOn, toGrove, trailFrom } from './grove';
import { GARDENS, reachOf } from './puzzle-board';

/** How long after it was taken an item lies there again. Items that aren't listed are gone for good, like something an enemy dropped. */
export const BACK_AFTER_MS: { readonly [I in ItemId]?: number } = { gem_seed: 30_000, branch: 60_000, stone: 60_000, glowcap: 60_000, golden_acorn: 5 * 60_000, rose_truffle: 5 * 60_000 };

/** Low items that tall grass would hide. Seeds are taller, and look better standing in it. */
const LOW: readonly string[] = ['branch', 'stone', 'glowcap', 'golden_acorn', 'rose_truffle'] satisfies ItemId[];

/** Where each item lies in a new world. An older world gets the items that it never had. */
const LYING: { readonly [I in ItemId]?: (adventure: Adventure) => Spot[] } = {
  gem_seed: seedSpots, branch: a => branchSpots(a.land, keepOut(a)), stone: a => stoneSpots(a.land, keepOut(a)),
  golden_acorn: a => acornSpots(a.land, [...keepOut(a), ...a.thingsOf('ruin').map(({ x, z }) => ({ x, z, radius: 6 }))], hides), rose_truffle: a => truffleSpots(a.land, hides),
  glowcap: ({ land }) => {
    const isFree = (x: number, z: number) => land.isFree(x, z, 0.35);
    return partsOf(land.map.wild).flatMap(({ at, families }) => glowcapSpots(at, isFree, families));
  },
};

/** Whether a treetop or bush stands between a spot and the camera, which looks at the land turned by 42 degrees. */
export function hides({ kind, x, z, size }: Scenery, spotX: number, spotZ: number) {
  const dx = x - spotX, dz = z - spotZ, nearer = dx * 0.669 + dz * 0.743, aside = Math.abs(dx * 0.743 - dz * 0.669);
  return kind === 'oak' || kind === 'hollowtree' ? nearer > -1 && nearer < 6.5 * size && aside < 2.6 * size : nearer > 0 && nearer < 2 * size && aside < 1.3 * size;
}

const SEEDS = 10, SEED_GAP = 1.6;
/** The gardens, with some room around them. */
export const KEEP_OUT = GARDENS.map(g => ({ x: g.x, z: g.z, radius: reachOf(g) + 0.7 }));
/** Also out of the brambles, and off the path between them. */
export const keepOut = ({ land }: Pick<Adventure, 'land'>) => [...KEEP_OUT, ...bramblesOn(land).map(b => ({ x: b.x, z: b.z, radius: 0.6 })), ...['first', 'pen'].flatMap(trailFrom).map(({ x, z }) => ({ x, z, radius: 1.5 }))];
const firstChest = (adventure: Adventure) => adventure.thingsOf('chest').find(c => c.state.recipe === 'builders_wand');
/** In a world saved before the first chest moved, the seeds still lie round its old place. */
function seedsLeftBehind(adventure: Adventure) {
  const chest = firstChest(adventure), seeds = adventure.thingsOf('pickup').filter(t => t.state.item === 'gem_seed');
  return chest && seeds.every(s => Math.hypot(s.x - chest.x, s.z - chest.z) > 10) ? seeds : [];
}
/** On open grass around the first chest and along the path to it, nearest first, and never in a garden. */
function seedSpots(adventure: Adventure): Spot[] {
  const { land } = adventure, found: Spot[] = [], chest = firstChest(adventure);
  if (!chest) return found;
  // A spiral out from the chest, so seeds lie on every side of it that has room.
  for (let i = 0; i < 1300 && found.length < SEEDS; i++) {
    const far = 1.7 + i * 0.02, turn = i * 2.4, x = chest.x + Math.sin(turn) * far, z = chest.z + Math.cos(turn) * far;
    if (tileAt(land.map, x, z) !== 'grass' || !land.isFree(x, z, 0.6) || toGrove({ x, z }) > -0.9) continue;
    if (KEEP_OUT.some(g => Math.hypot(g.x - x, g.z - z) < g.radius)) continue;
    if (land.map.scenery.some(s => hides(s, x, z))) continue;
    if (found.every(s => Math.hypot(s.x - x, s.z - z) >= SEED_GAP)) found.push({ x, z });
  }
  return found;
}

export const gathering: Feature = {
  open(adventure) {
    const left = seedsLeftBehind(adventure);
    if (left.length) { left.forEach(seed => adventure.remove(seed)); adventure.remember('gathering:gem_seed', false); }
    for (const [item, spots] of Object.entries(LYING)) {
      const key = `gathering:${item}`;
      if (adventure.recall(key) && item !== 'rose_truffle') continue;
      // Some truffles came later, and one used to lie out of sight. So a world that has its first ones gets those that are missing.
      const lying = adventure.recall(key) ? adventure.thingsOf('pickup').filter(t => t.state.item === item) : [];
      for (const t of [...lying]) if (behindVine(adventure.land, t, hides)) { adventure.remove(t); lying.splice(lying.indexOf(t), 1); }
      const all = spots(adventure), found = all.filter(s => lying.every(t => Math.hypot(t.x - s.x, t.z - s.z) > 4)).slice(0, Math.max(0, all.length - lying.length));
      if (!found.length) continue;
      for (const { x, z } of found) { if (LOW.includes(item)) adventure.clearGround(x, z); adventure.add('pickup', x, z, { item }); }
      adventure.remember(key, true);
    }
  },
  step(adventure) {
    for (const thing of adventure.things.values())
      if (thing.kind === 'pickup' && thing.state.gone && adventure.now >= Number(thing.state.until)) adventure.change(thing, { gone: false, until: 0 });
  },
  use: {
    pickup(adventure, player, thing) {
      const { item } = thing.state;
      if (!isItemId(item)) return;
      hasTaken(adventure, player);
      adventure.give(player, { [item]: 1 });
      if (item === 'chest_key') keyTaken(adventure, player);
      const wait = BACK_AFTER_MS[item];
      if (wait) adventure.change(thing, { gone: true, until: adventure.now + wait }); else adventure.remove(thing);
    },
  },
};
