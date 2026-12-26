// The spell of the fire pendant: whoever wears one throws a fireball. The server flies it and decides what it hits.
import type { Adventure } from '../adventure';
import { STEP_MS } from '../config';
import type { Worn } from '../items';
import type { Player } from '../world';
import { blast, isDown, touched } from './combat';
import { scorch } from './elements';
import type { Feature } from './feature';
import { wornBy } from './gear';
import { wrap } from './imps';

/** Next to it, a cut of the sword does 6 damage and 5 stagger, and its last one 12 and 20. */
export const FIREBALL = {
  /** From one to the next, in milliseconds. */
  every: 4000,
  /** Tiles a second, how far it goes, and how wide it is. */
  speed: 10, range: 9, radius: 0.25,
  /** `damage` is for what it hits first, and `near` for whatever else is within `blast` of there. */
  damage: 14, near: 8, stagger: 10, push: 3, blast: 1.5,
} as const;
/** How far in front of someone it begins. */
const START = 0.45;
/** A press can arrive a little early. */
const EARLY = 150;

/** Whether someone who wears this can throw it. */
export const hasFireball = (worn: Worn): boolean => worn.pendant === 'fire_pendant';

export type FireballNews =
  | { t: 'ball'; id: number; by: number; x: number; z: number; way: number }
  | { t: 'burst'; id: number; x: number; z: number };

interface Ball { id: number; by: Player; x: number; z: number; way: number; left: number }
interface Spells { next: number; balls: Ball[]; ready: Map<string, number> }
const worlds = new WeakMap<Adventure, Spells>();
const spellsIn = (adventure: Adventure): Spells => worlds.get(adventure) ?? worlds.set(adventure, { next: 1, balls: [], ready: new Map() }).get(adventure)!;
const tell = (adventure: Adventure, news: FireballNews) => { adventure.news('fireball', { ...news }); };
const round = (n: number) => Math.round(n * 100) / 100;

function burst(adventure: Adventure, ball: Ball, first: ReturnType<typeof touched>) {
  tell(adventure, { t: 'burst', id: ball.id, x: round(ball.x), z: round(ball.z) });
  if (adventure.gear) scorch(adventure, ball.by, ball, ball.way, first); else blast(adventure, ball.by, ball, ball.way, first, FIREBALL);
}

/** Moves it for one step. Returns whether it goes on. */
function fly(adventure: Adventure, ball: Ball, far: number): boolean {
  // In small pieces, so that it can't pass through a thin wall or a small enemy.
  for (let parts = Math.ceil(far / 0.2), i = 0; i < parts; i++) {
    const long = Math.min(far / parts, ball.left), x = ball.x + Math.sin(ball.way) * long, z = ball.z + Math.cos(ball.way) * long;
    if (adventure.land.stopsShot(x, z, 0.12)) { burst(adventure, ball, null); return false; }
    ball.x = x; ball.z = z; ball.left -= long;
    const first = touched(adventure, ball, FIREBALL.radius);
    if (first || ball.left <= 0.001) { burst(adventure, ball, first); return false; }
  }
  return true;
}

export const fireball: Feature = {
  step(adventure) {
    const spells = spellsIn(adventure);
    if (spells.balls.length) spells.balls = spells.balls.filter(ball => fly(adventure, ball, FIREBALL.speed * STEP_MS / 1000));
  },
  ask(adventure, player, { cast }) {
    if (typeof cast !== 'number' || !Number.isFinite(cast)) return;
    const spells = spellsIn(adventure), { now } = adventure, key = adventure.key(player), ready = spells.ready.get(key) ?? 0;
    if (!hasFireball(wornBy(adventure, player)) || isDown(adventure, player) || now < ready - EARLY) return;
    spells.ready.set(key, Math.max(now, ready) + FIREBALL.every);
    const ball: Ball = { id: spells.next++, by: player, x: player.x, z: player.z, way: wrap(cast), left: FIREBALL.range };
    tell(adventure, { t: 'ball', id: ball.id, by: player.id, x: round(ball.x + Math.sin(ball.way) * START), z: round(ball.z + Math.cos(ball.way) * START), way: round(ball.way) });
    // An enemy or a wall right in front of them stops it at once.
    if (fly(adventure, ball, START)) spells.balls.push(ball);
  },
};
