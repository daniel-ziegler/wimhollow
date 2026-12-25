// Lighting the lantern, and the three waves of imps that come to put it out.
//
// For the key (chest.ts): `adventure.recall(DEFENDED)` is `{ x, z }`, where the last imp fell, from the first win on.
// It is saved, so look at it in `step` and nothing is missed over a restart.
//
// For building.ts: this file decides when a wall or door breaks, and removes it. A shut door counts as a wall. Damage
// isn't saved and is forgotten when the attack ends, so building.ts has nothing to do for it.
import type { Adventure, Note } from '../adventure';
import { STEP_MS } from '../config';
import { solidRadius, type Thing } from '../things';
import type { Feature } from './feature';
import { listImps, removeImp, spawnImp, stepImps, swing as swingAt, type Goal, type Imp } from './waves-imps';
import { breakable, Paths } from './waves-paths';

export const DEFENDED = 'waves:defended';
export const WAVES = [3, 4, 5] as const;
/** How many hits the lantern takes. It is full again before each wave. */
export const LIGHT = 20;
const WALL_HITS = 5;
const seconds = (n: number) => Math.round((n * 1000) / STEP_MS);
const FIRST_WAIT = seconds(5), WAIT = seconds(6);
/** They appear this far from the lantern, just out of sight. */
const NEAREST = 8.5, FARTHEST = 11.5, TO_LANTERN = 1.1, TO_WALL = 1.05;

/** What the browser hears. `imps`: number, x, z, facing and what it does, ten times a second. */
export type WaveNews =
  | { t: 'attack'; lantern: number; wave: number; waves: number; light: number; full: number; left: number; seconds: number }
  | { t: 'imps'; imps: [id: number, x: number, z: number, facing: number, doing: number][] }
  | { t: 'swing'; player: number; way: number }
  | { t: 'hit'; id: number; x: number; z: number; down: boolean }
  | { t: 'thud'; x: number; z: number; broke: boolean }
  | { t: 'over'; won: boolean };

interface Attack {
  lantern: Thing; imps: Set<Imp>;
  wave: number;
  /** Steps until the wave comes. 0 while it is here. */
  wait: number;
  light: number;
  damage: Map<number, number>;
  paths: Paths;
  /** What the paths were made for. */
  walls: string;
  step: number;
}
/** Kept only while it runs. If the server restarts, the lantern goes out and can be lit again. */
const attacks = new WeakMap<Adventure, Attack>();

const tell = (adventure: Adventure, news: WaveNews, to?: Parameters<Adventure['news']>[2]) => adventure.news('waves', news as unknown as Note, to);
const round = (n: number) => Math.round(n * 100) / 100;
const progress = ({ lantern, wave, light, wait, imps }: Attack): WaveNews =>
  ({ t: 'attack', lantern: lantern.id, wave: wave + 1, waves: WAVES.length, light, full: LIGHT, left: wait ? WAVES[wave]! : imps.size, seconds: Math.ceil((wait * STEP_MS) / 1000) });
const wallsOf = (adventure: Adventure) => [...adventure.things.values()].filter(t => solidRadius(t) > 0).map(t => t.id).join() + `/${adventure.land.felled.size}`;

function light(adventure: Adventure, lantern: Thing): string | null {
  if (attacks.has(adventure)) return 'Another lantern is under attack. Help there first.';
  const paths = new Paths(adventure.land, lantern);
  if (!paths.spots(3, Infinity).length) return 'It won’t light here. It needs more open ground around it.';
  attacks.set(adventure, { lantern, imps: new Set(), wave: 0, wait: FIRST_WAIT, light: LIGHT, damage: new Map(), paths, walls: wallsOf(adventure), step: 0 });
  adventure.change(lantern, { lit: true });
  tell(adventure, progress(attacks.get(adventure)!));
  return null;
}

/** The first wave comes from one side, the second from two and the third from three, so a group has to spread out. */
function arrive(adventure: Adventure, attack: Attack) {
  const { lantern, imps, paths, wave } = attack;
  const all = paths.spots(NEAREST, FARTHEST), clear = all.filter(s => [...adventure.players.values()].every(p => Math.hypot(p.x - s.x, p.z - s.z) > 4));
  // Hemmed in by water or trees, they come from as far as there is a way.
  const far = (s: { x: number; z: number }) => Math.hypot(s.x - lantern.x, s.z - lantern.z);
  const spots = clear.length ? clear : all.length ? all : paths.spots(1.5, NEAREST).sort((a, b) => far(b) - far(a)).slice(0, 12);
  const start = adventure.random() * Math.PI * 2, sides = wave + 1;
  for (let i = 0; i < WAVES[wave]!; i++) {
    const way = start + ((i % sides) / sides) * Math.PI * 2;
    const off = (s: { x: number; z: number }) => -((s.x - lantern.x) * Math.sin(way) + (s.z - lantern.z) * Math.cos(way)) / far(s);
    spots.sort((a, b) => off(a) - off(b));
    const spot = spots.length > 1 ? spots.splice(Math.floor(adventure.random() * Math.min(8, spots.length)), 1)[0]! : spots[0]!;
    imps.add(spawnImp(adventure, spot.x, spot.z, { goal: imp => goalOf(attack, imp), hit: imp => struck(adventure, attack, imp), down: imp => fell(adventure, attack, imp) }));
  }
}

function finish(adventure: Adventure, attack: Attack, won: boolean) {
  attacks.delete(adventure);
  for (const imp of attack.imps) removeImp(adventure, imp);
  adventure.change(attack.lantern, won ? { lit: true, safe: true } : { lit: false });
  tell(adventure, { t: 'over', won });
}

function goalOf({ lantern, paths }: Attack, imp: Imp): Goal & { breaks: Thing | null } {
  if (Math.hypot(lantern.x - imp.x, lantern.z - imp.z) < TO_LANTERN) return { x: lantern.x, z: lantern.z, hit: true, breaks: null };
  const next = paths.next(imp), { breaks } = next;
  return { ...next, hit: breaks !== null && Math.hypot(breaks.x - imp.x, breaks.z - imp.z) < TO_WALL };
}

/** An imp's blow landed on the wall in its way, or on the lantern. */
function struck(adventure: Adventure, attack: Attack, imp: Imp) {
  const { lantern, damage } = attack, { hit, breaks } = goalOf(attack, imp);
  if (!hit || attacks.get(adventure) !== attack) return;
  if (!breaks) {
    attack.light--;
    tell(adventure, { t: 'thud', x: lantern.x, z: lantern.z, broke: false });
    if (attack.light > 0) tell(adventure, progress(attack)); else finish(adventure, attack, false);
    return;
  }
  // Someone may have opened or removed it a moment ago.
  if (!adventure.things.has(breaks.id) || !breakable(breaks)) return;
  const hits = (damage.get(breaks.id) ?? 0) + 1, broke = hits >= WALL_HITS;
  damage.set(breaks.id, hits);
  if (broke) { adventure.remove(breaks); look(adventure, attack); }
  tell(adventure, { t: 'thud', x: breaks.x, z: breaks.z, broke });
}

function fell(adventure: Adventure, attack: Attack, imp: Imp) {
  if (!attack.imps.delete(imp) || attacks.get(adventure) !== attack) return;
  if (!attack.imps.size) {
    if (attack.wave === WAVES.length - 1) {
      if (adventure.recall(DEFENDED) === undefined) adventure.remember(DEFENDED, { x: round(imp.x), z: round(imp.z) });
      finish(adventure, attack, true);
      return;
    }
    Object.assign(attack, { wave: attack.wave + 1, wait: WAIT, light: LIGHT });
  }
  tell(adventure, progress(attack));
}

/** Finds the ways again if someone built, opened a door or felled a tree. */
function look(adventure: Adventure, attack: Attack) {
  const walls = wallsOf(adventure);
  if (walls === attack.walls) return;
  attack.walls = walls;
  attack.paths = new Paths(adventure.land, attack.lantern);
}

export const waves: Feature = {
  open(adventure) {
    for (const lantern of adventure.thingsOf('ember_lantern')) if (lantern.state.lit && !lantern.state.safe) adventure.change(lantern, { lit: false });
  },
  joined(adventure, player) {
    const attack = attacks.get(adventure);
    if (attack) tell(adventure, progress(attack), player);
  },
  use: {
    ember_lantern(adventure, player, lantern) {
      const why = light(adventure, lantern);
      if (why) adventure.say(player, why);
    },
  },

  step(adventure) {
    const attack = attacks.get(adventure);
    if (!attack) return;
    const { lantern } = attack;
    if (!adventure.things.has(lantern.id)) { finish(adventure, attack, false); return; }
    if (attack.wait) {
      attack.wait--;
      if (!attack.wait) { arrive(adventure, attack); tell(adventure, progress(attack)); }
      return;
    }
    if (++attack.step % 10 === 0) look(adventure, attack);
    stepImps(adventure);
    if (attacks.get(adventure) !== attack) return;
    if (attack.step % 2 === 0) tell(adventure, { t: 'imps', imps: listImps(adventure) });
  },

  /** `{ swing: way }`, the way to swing in radians. It goes when combat.ts has the real one. */
  ask(adventure, player, { swing }) {
    if (attacks.has(adventure) && typeof swing === 'number' && Number.isFinite(swing)) swingAt(adventure, player, swing);
  },
};
