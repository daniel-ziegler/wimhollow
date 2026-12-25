// The Grumblehive's honey: it flies over walls, splats where someone stood, and leaves a puddle that slows people down.
// Land.stride in land.ts does the slowing, on both sides. Puddles aren't saved.
import type { Adventure, Note } from '../adventure';
import type { Player } from '../world';
import { hurtPlayer, isDown } from './combat';
import type { Feature } from './feature';
import { gardenAt, gardensIn } from './imps';

/** Distances are in tiles, times in milliseconds. A plain heart is 20. */
export const HONEY = {
  /** It throws at people between these two. Closer than that it can't. */
  nearest: 2.2, farthest: 7,
  /** In the air. The spot is marked all that time, and it doesn't follow you. */
  flies: 900,
  /** What it does to anyone on the spot, and how far around that. */
  damage: 10, splash: 0.75,
  /** The puddle. STICKY in config.ts is how much it slows. */
  radius: 1.25, lasts: 6000,
  /** The oldest puddle goes when there would be more. */
  most: 12,
} as const;

/** What the browser hears. `left` is how much longer a puddle stays, in milliseconds. */
export type HoneyNews =
  | { t: 'fling'; id: number; x: number; z: number; to: [x: number, z: number] }
  | { t: 'puddle'; id: number; x: number; z: number; left: number; splat: boolean }
  | { t: 'dry'; id: number };

interface Spot { x: number; z: number }
interface Pots { next: number; flying: { id: number; to: Spot; from: Spot; at: number }[]; ends: Map<number, number> }
// One server can run several worlds, so each has honey of its own.
const pots = new WeakMap<Adventure, Pots>();
const potsIn = (adventure: Adventure) => pots.get(adventure) ?? pots.set(adventure, { next: 1, flying: [], ends: new Map() }).get(adventure)!;
const tell = (adventure: Adventure, news: HoneyNews, to?: Player) => adventure.news('honey', news as unknown as Note, to);
const round = (n: number) => Math.round(n * 100) / 100;
const far = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);

/** The closest person that honey can reach from here, also behind walls. Nobody who thinks at a fence puzzle, or is knocked out. */
export function honeyTarget(adventure: Adventure, from: Spot): Player | null {
  const gardens = gardensIn(adventure.thingsOf('garden'));
  return [...adventure.players.values()]
    .filter(p => far(p, from) >= HONEY.nearest && far(p, from) <= HONEY.farthest && !isDown(adventure, p) && !gardenAt(gardens, p))
    .sort((a, b) => far(a, from) - far(b, from))[0] ?? null;
}

/** Flings honey from one spot to another. It lands there whatever stands between. */
export function flingHoney(adventure: Adventure, from: Spot, to: Spot) {
  const mine = potsIn(adventure), id = mine.next++, spot = { x: round(to.x), z: round(to.z) };
  mine.flying.push({ id, from: { x: from.x, z: from.z }, to: spot, at: adventure.now + HONEY.flies });
  tell(adventure, { t: 'fling', id, x: round(from.x), z: round(from.z), to: [spot.x, spot.z] });
}

function dry(adventure: Adventure, { ends }: Pots, id: number) {
  ends.delete(id); adventure.land.puddles.delete(id);
  tell(adventure, { t: 'dry', id });
}

export const honey: Feature = {
  joined(adventure, player) {
    for (const [id, end] of potsIn(adventure).ends) { const { x, z } = adventure.land.puddles.get(id)!; tell(adventure, { t: 'puddle', id, x, z, left: end - adventure.now, splat: false }, player); }
  },
  step(adventure) {
    const mine = potsIn(adventure), { now, land } = adventure;
    for (const [id, end] of [...mine.ends]) if (now >= end) dry(adventure, mine, id);
    const landed = mine.flying.filter(f => now >= f.at);
    if (!landed.length) return;
    mine.flying = mine.flying.filter(f => now < f.at);
    for (const { id, from, to } of landed) {
      for (const p of adventure.players.values()) if (far(p, to) < HONEY.splash) hurtPlayer(adventure, p, HONEY.damage, Math.atan2(to.x - from.x, to.z - from.z), 0);
      if (mine.ends.size >= HONEY.most) dry(adventure, mine, mine.ends.keys().next().value!);
      mine.ends.set(id, now + HONEY.lasts);
      land.puddles.set(id, { ...to, radius: HONEY.radius });
      tell(adventure, { t: 'puddle', id, ...to, left: HONEY.lasts, splat: true });
    }
  },
};
