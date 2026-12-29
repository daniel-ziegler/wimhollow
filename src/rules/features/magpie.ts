// The magpie of a Magpie Pie, in worlds with gear. It comes along with whoever ate the pie, and every now and then it fetches a small find and drops it at their feet.
import type { Adventure, Note } from '../adventure';
import type { ItemId } from '../items';
import { round } from '../numbers';
import type { Player } from '../world';
import { isDown } from './combat';
import type { Feature } from './feature';
import { fedOf } from './fed';
import { drop } from './storage';

/** every: how long it looks for the next find. first: the same for the first one, so that people soon see what it does. swoops: how long it takes from its place down to the ground. shiny: how often it is something that glitters, and rare: how often something better. In milliseconds, and as chances. */
export const MAGPIE = { every: 120_000, first: 20_000, swoops: 700, shiny: 0.4, rare: 0.08 } as const;
/** What it picks up: things that help in the garden and the workshop, which are also found without it. */
const FINDS = {
  usual: ['dewberry_seed', 'starberry_seed', 'unicorn_carrot_seed', 'acorn_squash_seed', 'bellsquash_seed', 'cloudberry_seed', 'golden_acorn', 'beeswax', 'whirl_feather', 'soft_fur'],
  shiny: ['amber', 'amber', 'glow_gem', 'gem_seed', 'wobble_stone', 'ice_shard'],
  rare: ['owl_feather', 'blue_egg', 'clover', 'golden_leaf', 'blue_amber'],
} as const satisfies Record<string, readonly ItemId[]>;
/** It drops this there. */
export interface MagpieNews { by: number; x: number; z: number; item: ItemId }

interface Bird { next: number; drops: { at: number; x: number; z: number; item: ItemId } | null }
const states = new WeakMap<Adventure, Map<Player, Bird>>();
const birds = (adventure: Adventure) => states.get(adventure) ?? states.set(adventure, new Map()).get(adventure)!;

function find(adventure: Adventure): ItemId {
  const luck = adventure.random(), from = luck < MAGPIE.rare ? FINDS.rare : luck < MAGPIE.rare + MAGPIE.shiny ? FINDS.shiny : FINDS.usual;
  return from[Math.floor(adventure.random() * from.length)]!;
}
/** A free place a step away from them, or where they stand. */
function spot(adventure: Adventure, { x, z }: Player) {
  const turn = adventure.random() * Math.PI * 2;
  for (let i = 0; i < 8; i++) { const a = turn + i * Math.PI / 4, at = { x: x + Math.sin(a) * 1.1, z: z + Math.cos(a) * 1.1 }; if (adventure.land.isFree(at.x, at.z, 0.3) && adventure.land.canShoot({ x, z }, at, 0.1)) return at; }
  return { x, z };
}

export const magpie: Feature = {
  gear: true,
  left(adventure, player) { const bird = birds(adventure).get(player); if (bird?.drops) land(adventure, bird); birds(adventure).delete(player); },
  step(adventure) {
    const all = birds(adventure), { now } = adventure;
    for (const player of adventure.players.values()) {
      let bird = all.get(player);
      if (bird?.drops && now >= bird.drops.at) land(adventure, bird);
      if (!fedOf(player).magpie) { if (bird && !bird.drops) all.delete(player); continue; }
      if (!bird) all.set(player, bird = { next: now + MAGPIE.first, drops: null });
      if (now < bird.next || isDown(adventure, player)) continue;
      const at = spot(adventure, player), item = find(adventure);
      bird.next = now + MAGPIE.every;
      bird.drops = { at: now + MAGPIE.swoops, ...at, item };
      adventure.news('magpie', { by: player.id, x: round(at.x), z: round(at.z), item } satisfies MagpieNews as unknown as Note);
    }
  },
};
function land(adventure: Adventure, bird: Bird) {
  const { x, z, item } = bird.drops!;
  bird.drops = null;
  drop(adventure, x, z, item, 1);
}
