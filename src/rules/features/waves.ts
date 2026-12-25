// The first wall brings imps a minute later. They come in three waves, for the group's plants and buildings.
//
// For the key (chest.ts): `adventure.recall(DEFENDED)` is `{ x, z }`, where the last imp fell, once all waves are beaten.
// It is saved, so look at it in `step` and nothing is missed over a restart.
//
// For building.ts and plants.ts: this file decides when an imp breaks something, and removes it. What imps come for is
// the list STUFF in waves-paths.ts. Damage isn't saved and is forgotten after each wave.
import type { Adventure, Note } from '../adventure';
import { STEP_MS } from '../config';
import { solidRadius, type Thing } from '../things';
import type { Feature } from './feature';
import { listImps, removeImp, spawnImp, stepImps, swing as swingAt, type Goal, type Imp } from './waves-imps';
import { Paths, STUFF, stuffAround, type Spot } from './waves-paths';

export const DEFENDED = 'waves:defended';
export const WAVES = [3, 4, 5] as const;
const seconds = (n: number) => Math.round((n * 1000) / STEP_MS);
/** From the first wall to the first wave, and between waves. */
const FIRST_WAIT = seconds(60), WAIT = seconds(8);
/** They appear this far from the nearest plant or building. */
const NEAREST = 7.5, FARTHEST = 11, TO_HIT = 1.05;

/** What the browser hears. `whole`: how much of the base stands, 0 to 1. `imps`: number, x, z, facing and what it does, ten times a second. */
export type WaveNews =
  | { t: 'attack'; wave: number; waves: number; whole: number; left: number; seconds: number }
  | { t: 'imps'; imps: [id: number, x: number, z: number, facing: number, doing: number][] }
  | { t: 'swing'; player: number; way: number }
  | { t: 'hit'; id: number; x: number; z: number; down: boolean }
  | { t: 'thud'; x: number; z: number; broke: boolean }
  /** An imp hit someone. */
  | { t: 'ouch'; player: number }
  /** `off`: everything was taken down before they came. */
  | { t: 'over'; how: 'won' | 'lost' | 'off' };

interface Attack {
  /** Where the first wall was built. */
  home: Spot;
  imps: Set<Imp>;
  wave: number;
  /** Steps until the wave comes. 0 while it is here. */
  wait: number;
  damage: Map<number, number>;
  /** The hits that the base could take when the wave came. */
  full: number;
  stuff: Thing[];
  paths: Paths;
  /** What the paths were made for. */
  seen: string;
  step: number;
}
/** Kept only while it runs. After a restart the minute starts again if a wall still stands. */
const attacks = new WeakMap<Adventure, Attack>();

const tell = (adventure: Adventure, news: WaveNews, to?: Parameters<Adventure['news']>[2]) => adventure.news('waves', news as unknown as Note, to);
const round = (n: number) => Math.round(n * 100) / 100;
const strength = ({ stuff, damage }: Attack) => stuff.reduce((sum, t) => sum + STUFF[t.kind]!.hits - (damage.get(t.id) ?? 0), 0);
const progress = (attack: Attack): WaveNews => {
  const { wave, wait, imps, full } = attack;
  return { t: 'attack', wave: wave + 1, waves: WAVES.length, whole: wait ? 1 : round(Math.min(1, strength(attack) / full)), left: wait ? WAVES[wave]! : imps.size, seconds: Math.ceil((wait * STEP_MS) / 1000) };
};
/** Changes when someone builds, opens a door or fells a tree. */
const sight = (adventure: Adventure) => [...adventure.things.values()].filter(t => STUFF[t.kind] || solidRadius(t) > 0).map(t => `${t.id}${solidRadius(t) > 0 ? 's' : ''}`).join() + `/${adventure.land.felled.size}`;

function begin(adventure: Adventure, { x, z }: Thing) {
  const home = { x, z }, stuff = stuffAround(adventure.land, home);
  const attack: Attack = { home, imps: new Set(), wave: 0, wait: FIRST_WAIT, damage: new Map(), full: 1, stuff, paths: new Paths(adventure.land, home, stuff), seen: sight(adventure), step: 0 };
  attacks.set(adventure, attack);
  tell(adventure, progress(attack));
}

/** The first wave comes from one side, the second from two and the third from three, so a group has to spread out. */
function arrive(adventure: Adventure, attack: Attack) {
  const { home, imps, paths, wave } = attack;
  const all = paths.spots(NEAREST, FARTHEST), clear = all.filter(s => [...adventure.players.values()].every(p => Math.hypot(p.x - s.x, p.z - s.z) > 4));
  // Hemmed in by water or trees, they come from as far as there is a way.
  const far = (s: Spot) => Math.hypot(s.x - home.x, s.z - home.z) || 1;
  const spots = clear.length ? clear : all.length ? all : paths.spots(1, NEAREST).sort((a, b) => far(b) - far(a)).slice(0, 12);
  if (!spots.length) { attack.wait = WAIT; return; }
  const start = adventure.random() * Math.PI * 2, sides = wave + 1;
  for (let i = 0; i < WAVES[wave]!; i++) {
    const way = start + ((i % sides) / sides) * Math.PI * 2;
    const off = (s: Spot) => -((s.x - home.x) * Math.sin(way) + (s.z - home.z) * Math.cos(way)) / far(s);
    spots.sort((a, b) => off(a) - off(b));
    const spot = spots.length > 1 ? spots.splice(Math.floor(adventure.random() * Math.min(8, spots.length)), 1)[0]! : spots[0]!;
    imps.add(spawnImp(adventure, spot.x, spot.z, { goal: imp => goalOf(attack, imp), hit: imp => struck(adventure, attack, imp), down: imp => fell(adventure, attack, imp) }));
  }
  attack.damage.clear();
  attack.full = strength(attack);
}

function finish(adventure: Adventure, attack: Attack, how: 'won' | 'lost' | 'off') {
  attacks.delete(adventure);
  for (const imp of attack.imps) removeImp(adventure, imp);
  tell(adventure, { t: 'over', how });
}

function goalOf({ paths }: Attack, imp: Imp): Goal & { breaks: Thing | null } {
  const next = paths.next(imp), { breaks } = next;
  return { ...next, hit: breaks !== null && Math.hypot(breaks.x - imp.x, breaks.z - imp.z) < TO_HIT };
}

/** An imp's blow landed on a plant or building. */
function struck(adventure: Adventure, attack: Attack, imp: Imp) {
  if (attacks.get(adventure) !== attack) return;
  const { hit, breaks } = goalOf(attack, imp);
  // Someone may have opened or removed it a moment ago.
  if (!hit || !breaks || !adventure.things.has(breaks.id)) return;
  const hits = (attack.damage.get(breaks.id) ?? 0) + 1, broke = hits >= STUFF[breaks.kind]!.hits;
  attack.damage.set(breaks.id, hits);
  tell(adventure, { t: 'thud', x: breaks.x, z: breaks.z, broke });
  if (broke) { adventure.remove(breaks); look(adventure, attack); }
  if (attacks.get(adventure) === attack) tell(adventure, progress(attack));
}

function fell(adventure: Adventure, attack: Attack, imp: Imp) {
  if (!attack.imps.delete(imp) || attacks.get(adventure) !== attack) return;
  if (!attack.imps.size) {
    if (attack.wave === WAVES.length - 1) {
      adventure.remember(DEFENDED, { x: round(imp.x), z: round(imp.z) });
      finish(adventure, attack, 'won');
      return;
    }
    attack.wave++;
    attack.wait = WAIT;
  }
  tell(adventure, progress(attack));
}

/** Finds the ways again if something changed. With nothing left to attack, the imps leave. */
function look(adventure: Adventure, attack: Attack) {
  const seen = sight(adventure);
  if (seen === attack.seen) return;
  attack.seen = seen;
  attack.stuff = stuffAround(adventure.land, attack.home);
  if (!attack.stuff.length) { finish(adventure, attack, attack.wave || !attack.wait ? 'lost' : 'off'); return; }
  attack.paths = new Paths(adventure.land, attack.home, attack.stuff);
}

export const waves: Feature = {
  joined(adventure, player) {
    const attack = attacks.get(adventure);
    if (attack) tell(adventure, progress(attack), player);
  },

  step(adventure) {
    const attack = attacks.get(adventure);
    if (!attack) {
      // Once beaten, they stay away. After a defeat, the next wall brings them back.
      if (adventure.recall(DEFENDED) === undefined) for (const thing of adventure.things.values()) if (thing.kind === 'wall') { begin(adventure, thing); break; }
      return;
    }
    if (++attack.step % 10 === 0) look(adventure, attack);
    if (attacks.get(adventure) !== attack) return;
    if (attack.wait) {
      attack.wait--;
      if (!attack.wait) {
        look(adventure, attack);
        if (attacks.get(adventure) !== attack) return;
        arrive(adventure, attack);
        tell(adventure, progress(attack));
      }
      return;
    }
    stepImps(adventure);
    if (attacks.get(adventure) !== attack) return;
    if (attack.step % 2 === 0) tell(adventure, { t: 'imps', imps: listImps(adventure) });
  },

  /** `{ swing: way }`, the way to swing in radians. It goes when combat.ts has the real one. */
  ask(adventure, player, { swing }) {
    if (attacks.has(adventure) && typeof swing === 'number' && Number.isFinite(swing)) swingAt(adventure, player, swing);
  },
};
