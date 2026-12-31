// The Grumblehive's honey: it flies over walls, splats where someone stood, and leaves a puddle that slows people down.
// One that is crowded drops a bigger, stickier puddle right under itself.
// Land.stride in land.ts does the slowing, on both sides. Puddles aren't saved.
import type { Adventure, Note } from '../adventure';
import type { Player } from '../world';
import { hurtPlayer, isDown } from './combat';
import type { Feature } from './feature';
import { STUNNED } from './stopped';
import { gardenAt, gardensIn } from './imps';
import { far, round } from '../numbers';

/** Distances are in tiles, times in milliseconds. A plain heart is 20. */
export const HONEY = {
  /** It throws at people between these two. Closer than that only at whoever hits it, see CROWDED in kinds/hive.ts. */
  nearest: 2.2, farthest: 8,
  /** In the air. The spot is marked all that time, and it doesn't follow you. */
  flies: 400,
  /** What it does to anyone on the spot, and how far around that. */
  damage: 10, splash: 0.9,
  /** The puddle. STICKY in config.ts is how much it slows. */
  radius: 1.5, lasts: 6000,
  /** The deep puddle that a crowded one drops. It hurts nobody. VERY_STICKY in config.ts is how much it slows. */
  deep: { radius: 2.4, lasts: 4500 },
  /** The oldest puddle goes when there would be more. */
  most: 12,
} as const;

/** What the browser hears. `left` is how much longer a puddle stays, in milliseconds. */
export type HoneyNews =
  | { t: 'fling'; id: number; /** Which enemy threw it. */ by: number; x: number; z: number; to: [x: number, z: number]; /** In the air, in milliseconds. */ flies: number; /** How big it is next to a Grunt's. */ size: number }
  /** A deep puddle comes here in `takes` milliseconds. */
  | { t: 'brew'; id: number; x: number; z: number; takes: number; size: number }
  | { t: 'puddle'; id: number; x: number; z: number; left: number; splat: boolean; deep: boolean; radius: number }
  /** The puddle is gone, or it never comes. */
  | { t: 'dry'; id: number };

interface Spot { x: number; z: number }
/** `goes`: whether a deep one still comes. Something in the air always lands. */
interface Coming { id: number; damage: number; size: number; to: Spot; from: Spot; at: number; lasts?: number; goes?: () => boolean; /** The enemy that a deep one comes from. */ by?: number | undefined }
interface Pots { next: number; flying: Coming[]; ends: Map<number, number> }
// One server can run several worlds, so each has honey of its own.
const pots = new WeakMap<Adventure, Pots>();
const potsIn = (adventure: Adventure) => pots.get(adventure) ?? pots.set(adventure, { next: 1, flying: [], ends: new Map() }).get(adventure)!;
const tell = (adventure: Adventure, news: HoneyNews, to?: Player) => adventure.news('honey', news as unknown as Note, to);

/** The closest person that honey can reach from here, also behind walls. Nobody who thinks at a puzzle, or is knocked out. */
export function honeyTarget(adventure: Adventure, from: Spot): Player | null {
  const gardens = gardensIn(adventure.things.values());
  return [...adventure.players.values()]
    .filter(p => far(p, from) >= HONEY.nearest && far(p, from) <= HONEY.farthest && !isDown(adventure, p) && !gardenAt(gardens, p))
    .sort((a, b) => far(a, from) - far(b, from))[0] ?? null;
}

/** Flings honey from one spot to another. It lands there whatever stands between. */
export function flingHoney(adventure: Adventure, from: Spot & { id?: number }, to: Spot, damage: number = HONEY.damage, size = 1, { flies = HONEY.flies, lasts }: { flies?: number; /** How long its puddle stays. */ lasts?: number } = {}) {
  const mine = potsIn(adventure), id = mine.next++, spot = { x: round(to.x), z: round(to.z) };
  mine.flying.push({ id, damage, size, from: { x: from.x, z: from.z }, to: spot, at: adventure.now + flies, ...(lasts !== undefined && { lasts }) });
  tell(adventure, { t: 'fling', id, by: from.id ?? 0, x: round(from.x), z: round(from.z), to: [spot.x, spot.z], flies, size });
}

/** Marks a spot, and drops deep honey there a moment later if `goes` still says so. */
export function brewHoney(adventure: Adventure, at: Spot & { id?: number }, takes: number, goes: () => boolean, size = 1) {
  const mine = potsIn(adventure), id = mine.next++, spot = { x: round(at.x), z: round(at.z) };
  mine.flying.push({ id, damage: 0, size, from: spot, to: spot, at: adventure.now + takes, goes, by: at.id });
  tell(adventure, { t: 'brew', id, ...spot, takes, size });
}

function dry(adventure: Adventure, { ends }: Pots, id: number) {
  ends.delete(id); adventure.land.puddles.delete(id);
  tell(adventure, { t: 'dry', id });
}

STUNNED.push((adventure, { id }) => {
  const mine = potsIn(adventure), off = mine.flying.filter(f => f.goes && f.by === id);
  if (off.length) mine.flying = mine.flying.filter(f => !off.includes(f));
  for (const f of off) tell(adventure, { t: 'dry', id: f.id });
});

export const honey: Feature = {
  joined(adventure, player) {
    for (const [id, end] of potsIn(adventure).ends) { const { x, z, radius, deep = false } = adventure.land.puddles.get(id)!; tell(adventure, { t: 'puddle', id, x, z, left: end - adventure.now, splat: false, deep, radius }, player); }
  },
  step(adventure) {
    const mine = potsIn(adventure), { now, land } = adventure;
    for (const [id, end] of [...mine.ends]) if (now >= end) dry(adventure, mine, id);
    for (const f of mine.flying) if (f.goes?.() === false) tell(adventure, { t: 'dry', id: f.id });
    mine.flying = mine.flying.filter(f => f.goes?.() !== false);
    const landed = mine.flying.filter(f => now >= f.at);
    if (!landed.length) return;
    mine.flying = mine.flying.filter(f => now < f.at);
    for (const { id, damage, size, from, to, goes, lasts: own } of landed) {
      // In deep water it sinks. On a bridge it stays, as on the ground.
      const sinks = !land.beyond(to.x, to.z) && !land.dry(to.x, to.z);
      const deep = goes !== undefined, { radius: usual, lasts: long } = deep ? HONEY.deep : HONEY, lasts = own ?? long, radius = round(usual * size);
      if (!deep) for (const p of adventure.players.values()) if (far(p, to) < HONEY.splash * size) hurtPlayer(adventure, p, damage, Math.atan2(to.x - from.x, to.z - from.z), 0);
      if (sinks) { tell(adventure, { t: 'dry', id }); continue; }
      if (mine.ends.size >= HONEY.most) dry(adventure, mine, mine.ends.keys().next().value!);
      mine.ends.set(id, now + lasts);
      land.puddles.set(id, { ...to, radius, deep });
      tell(adventure, { t: 'puddle', id, ...to, left: lasts, splat: true, deep, radius });
    }
  },
};
