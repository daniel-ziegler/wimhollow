// The spell of the fire pendant: whoever wears one throws a fireball. The server flies it and decides what it hits.
import type { Adventure } from '../adventure';
import { STEP_MS } from '../config';
import type { Worn } from '../items';
import type { Player } from '../world';
import { buildOf, used, type Element } from './build';
import { blast, enemiesNear, isDown, touched } from './combat';
import { scorch } from './elements';
import { TWICE } from './way-numbers';
import type { Feature } from './feature';
import { wornBy } from './gear';
import { balm } from './healing';
import { wrap } from './imps';
import { round } from '../numbers';

/** Next to it, a cut of the sword does 6 damage and 5 stagger, and its last one 12 and 20. */
export const FIREBALL = {
  /** From one to the next, in milliseconds. */
  every: 4000,
  /** Tiles a second, how far it goes, and how wide it is. */
  speed: 16, range: 9, radius: 0.25,
  /** It turns toward an enemy that is no further to the side of its way than `wide`, by at most `turns` in a second. Both are angles. */
  seeks: { wide: 0.75, turns: 7 },
  /** It flies on into whatever it meets before it bursts: to the middle, but no further than this. */
  into: 0.55,
  /** `damage` is for what it hits first, and `near` for whatever else is within `blast` of there. */
  damage: 14, near: 8, stagger: 10, push: 3, blast: 1.5,
  /** How wide one is that never turns, so that a step to the side isn't enough to get away. */
  straight: 0.45,
} as const;
/** How far in front of someone it begins. */
const START = 0.45;
/** A press can arrive a little early. */
const EARLY = 150;

/** Whether someone who wears this can throw it. */
export const hasFireball = (worn: Worn): boolean => worn.pendant === 'fire_pendant';

export type FireballNews =
  | { t: 'ball'; id: number; by: number; x: number; z: number; way: number; far: number; /** Whom it turns to, as x and z. */ to?: [number, number]; /** A patch threw it: it never turns, and `to` is where it was aimed. */ flung?: true }
  | { t: 'burst'; id: number; x: number; z: number }
  /** It went around a bend: every spot on its way, x and z by turns, where it flies now, and whom it turns to. */
  | { t: 'bend'; id: number; path: number[]; way: number; to?: [number, number] }
  /** Only to whoever threw it, where a board can make this quicker: ready again in so many milliseconds. */
  | { t: 'ready'; ms: number };

interface Ball { id: number; by: Player; x: number; z: number; way: number; left: number; radius: number; /** Whom it turns to. */ to: ReturnType<typeof enemiesNear>[number] | null; /** Whom it is flying into. */ meets: ReturnType<typeof touched>; /** How strong it is. */ part: number; /** What it is made of besides fire. */ own: readonly Element[]; /** How strong its fire is, see soak(). */ might: number; /** It never turns. */ flung: boolean }
interface Spells { next: number; balls: Ball[]; ready: Map<string, number>; later: { at: number; run: () => void }[] }
const worlds = new WeakMap<Adventure, Spells>();
const spellsIn = (adventure: Adventure): Spells => worlds.get(adventure) ?? worlds.set(adventure, { next: 1, balls: [], ready: new Map(), later: [] }).get(adventure)!;
const tell = (adventure: Adventure, news: FireballNews, to?: Player) => { adventure.news('fireball', { ...news }, to); };

function burst(adventure: Adventure, ball: Ball, first: ReturnType<typeof touched>) {
  // Something else may have beaten them on its last bit of the way.
  if (first && 'kind' in first && first.state === 'dead') first = null;
  tell(adventure, { t: 'burst', id: ball.id, x: round(ball.x), z: round(ball.z) });
  if (adventure.gear) scorch(adventure, ball.by, ball, ball.way, first, ball.part, ball.own, ball.might); else blast(adventure, ball.by, ball, ball.way, first, FIREBALL);
}

/** The angle from where it flies to somebody. */
export const besides = (ball: { x: number; z: number; way: number }, who: { x: number; z: number }) => wrap(Math.atan2(who.x - ball.x, who.z - ball.z) - ball.way);
/** Whom it follows now. It stays with the same one until they are beaten or it is past them. */
function follows(adventure: Adventure, ball: Ball) {
  const near = enemiesNear(adventure, ball, ball.left + 1), gap = (who: { x: number; z: number }) => Math.hypot(who.x - ball.x, who.z - ball.z);
  if (ball.to && near.includes(ball.to) && Math.abs(besides(ball, ball.to)) < Math.PI / 2) return ball.to;
  // Whoever it was thrown at comes before someone who is only closer.
  return near.map(who => ({ who, off: Math.abs(besides(ball, who)) })).filter(o => o.off < FIREBALL.seeks.wide && adventure.land.canShoot(ball, o.who, 0.12))
    .sort((a, b) => gap(a.who) * (0.3 + a.off) - gap(b.who) * (0.3 + b.off))[0]?.who ?? null;
}

const at = ({ to }: Ball): { to?: [number, number] } => (to ? { to: [round(to.x), round(to.z)] } : {});
/** Moves it for one step. Returns whether it goes on. */
function fly(adventure: Adventure, ball: Ball, far: number, turns = true): boolean {
  // In small pieces, so that it can't pass through a thin wall or a small enemy.
  const parts = Math.ceil(far / 0.2), path: number[] = [], most = (FIREBALL.seeks.turns * far) / FIREBALL.speed / parts, was = ball.way;
  const bent = () => { if (ball.way !== was) tell(adventure, { t: 'bend', id: ball.id, path, way: round(ball.way), ...at(ball) }); };
  if (turns && !ball.meets && !ball.flung) ball.to = follows(adventure, ball);
  for (let i = 0; i < parts; i++) {
    if (ball.to && !ball.meets) ball.way = wrap(ball.way + Math.max(-most, Math.min(most, besides(ball, ball.to))));
    const long = Math.min(far / parts, ball.left), x = ball.x + Math.sin(ball.way) * long, z = ball.z + Math.cos(ball.way) * long;
    if (adventure.land.stopsShot(x, z, 0.12)) { bent(); burst(adventure, ball, ball.meets); return false; }
    ball.x = x; ball.z = z; ball.left -= long; path.push(round(x), round(z));
    if (!ball.meets) {
      const who = ball.meets = touched(adventure, ball, ball.radius);
      // As far as it comes nearest to their middle.
      if (who) ball.left = Math.max(0, Math.min(FIREBALL.into, (who.x - ball.x) * Math.sin(ball.way) + (who.z - ball.z) * Math.cos(ball.way)));
    }
    if (ball.left <= 0.001) { bent(); burst(adventure, ball, ball.meets); return false; }
  }
  bent();
  return true;
}

/** One ball. An enemy or a wall right in front of them stops it at once. aimed: a patch throws it, straight to there, or straight on for null. */
export function send(adventure: Adventure, player: Player, way: number, bigger: number, part: number, own: readonly Element[] = [], aimed?: { x: number; z: number } | null, might = 1) {
  const spells = spellsIn(adventure), far = FIREBALL.range * bigger, flung = aimed !== undefined, ball: Ball = { id: spells.next++, by: player, x: player.x, z: player.z, way, left: far, radius: (flung ? FIREBALL.straight : FIREBALL.radius) * bigger, to: null, meets: null, part, own, might, flung };
  if (!flung) ball.to = follows(adventure, ball);
  tell(adventure, { t: 'ball', id: ball.id, by: player.id, x: round(ball.x + Math.sin(way) * START), z: round(ball.z + Math.cos(way) * START), way: round(way), far: round(far), ...at(ball), ...(flung && { flung }), ...(aimed && { to: [round(aimed.x), round(aimed.z)] }) });
  if (fly(adventure, ball, START, false)) spells.balls.push(ball);
}

/** Makes the next one ready this much sooner, in milliseconds. */
export function fireballSooner(adventure: Adventure, player: Player, ms: number) {
  const { ready } = spellsIn(adventure), key = adventure.key(player), left = Math.max(0, (ready.get(key) ?? 0) - adventure.now - ms);
  ready.set(key, adventure.now + left); tell(adventure, { t: 'ready', ms: left }, player);
}

export const fireball: Feature = {
  step(adventure) {
    const spells = spellsIn(adventure), due = spells.later.filter(o => o.at <= adventure.now);
    if (due.length) { spells.later = spells.later.filter(o => o.at > adventure.now); for (const o of due) o.run(); }
    if (spells.balls.length) spells.balls = spells.balls.filter(ball => fly(adventure, ball, FIREBALL.speed * STEP_MS / 1000));
  },
  ask(adventure, player, { cast }) {
    if (typeof cast !== 'number' || !Number.isFinite(cast)) return;
    const spells = spellsIn(adventure), { now } = adventure, key = adventure.key(player), ready = spells.ready.get(key) ?? 0, piece = adventure.gear ? buildOf(adventure, player).slots.pendant : null;
    if (!hasFireball(wornBy(adventure, player)) || isDown(adventure, player) || now < ready - EARLY) return;
    const { quicker = 1, bigger = 1, twice = false, mends = false } = piece ?? {}, every = FIREBALL.every / quicker, way = wrap(cast);
    spells.ready.set(key, Math.max(now, ready) + every);
    if (piece) tell(adventure, { t: 'ready', ms: every }, player);
    send(adventure, player, way, bigger, 1);
    if (twice) spells.later.push({ at: now + TWICE.after, run: () => { if (adventure.players.has(player.id) && !isDown(adventure, player)) send(adventure, player, way, bigger, TWICE.part); } });
    if (mends) balm(adventure, player);
    if (piece) used(adventure, player, 'pendant');
  },
};
