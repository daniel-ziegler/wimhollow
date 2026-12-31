// The Flit of the White Spirit Pendant: Shift gives a few more dashes (`extra` in world.ts), and each of them cuts everyone on its way once, with the element of the pendant if the board gives it one. What starts and ends it is in release.ts, its numbers are in RELEASES (rules/spirit.ts).
import { RUN, STEP_MS } from '../config';
import type { Adventure } from '../adventure';
import { clamp, round } from '../numbers';
import type { Element } from '../patchwork';
import { RELEASES, SPIRIT } from '../spirit';
import type { Player } from '../world';
import { buildOf } from './build';
import { enemiesNear, isDown, zap } from './combat';
import { addAll } from './elements';
import type { Feature } from './feature';
import { glowOf } from './glow';
import { kindOf } from './kinds';
import { flits, flitted, LET_GO } from './release';
import { dealsAs } from './sources';

type Enemy = ReturnType<typeof enemiesNear>[number];
const wideOf = (who: Enemy) => ('kind' in who ? kindOf(who).target : who.radius);
/** Whom one cut went through, all at once. */
export type FlitNews = { by: number; dir: number; /** x and z of each. */ at: number[][]; element?: Element };
/** Where they were a step ago, which dash or run this is, until when it goes on, and whom it has cut already. */
interface Way { x: number; z: number; dashes: number; runs: number; until: number; met: Set<Enemy> }
const ways = new WeakMap<Player, Way>();
/** A dash counts for so long after its last step, in which steps that came together are still taken. */
const AFTER = 2 * STEP_MS;
// From the press on, because the first dash may begin in the very next step.
LET_GO.push((_, player, kind) => { if (kind === 'white') ways.set(player, { x: player.x, z: player.z, dashes: player.dashes, runs: player.run.count, until: 0, met: new Set() }); });

/** Cuts everyone between these two places whom this dash hasn't met yet. */
function cut(adventure: Adventure, player: Player, way: Way) {
  const { x, z, met } = way, dx = player.x - x, dz = player.z - z, far = Math.hypot(dx, dz), piece = buildOf(adventure, player).slots.pendant;
  if (!piece || far < 0.05) return;
  const { damage, stagger, wide } = RELEASES.white, much = Math.round(damage * piece.efficacy * glowOf(adventure, player)), dir = Math.atan2(dx, dz);
  const found = enemiesNear(adventure, { x: x + dx / 2, z: z + dz / 2 }, far / 2 + wide + 2).filter(who => {
    if (met.has(who)) return false;
    const on = clamp(((who.x - x) * dx + (who.z - z) * dz) / far ** 2);
    return Math.hypot(who.x - x - dx * on, who.z - z - dz * on) <= wide + wideOf(who);
  });
  if (!found.length) return;
  for (const who of found) { met.add(who); dealsAs(piece.elements[0] ?? 'ability', () => { zap(adventure, player, who, dir, { damage: much, stagger, push: 0, still: true }); }); }
  adventure.news('flit', { by: player.id, dir: round(dir), at: found.map(who => [round(who.x), round(who.z)]), ...(piece.elements[0] && { element: piece.elements[0] }) } satisfies FlitNews);
  if (piece.elements.length) addAll(adventure, player, piece.elements, found, much, piece.efficacy, piece.might);
}

export const flit: Feature = {
  gear: true,
  left(_, player) { ways.delete(player); },
  step(adventure) {
    if (!SPIRIT.on) return;
    for (const player of adventure.players.values()) {
      const on = flits(adventure, player), way = ways.get(player);
      // Over, or lost with the pendant or the last heart.
      if (!on) player.extra = 0;
      if (!way) continue;
      const { dashes, run: { count: runs } } = player;
      if (way.dashes !== dashes || way.runs !== runs) { way.until = player.flits ? adventure.now + (way.runs !== runs ? RUN.steps * STEP_MS : 0) + AFTER : 0; way.met.clear(); way.dashes = dashes; way.runs = runs; }
      else if (player.dash > 0 && player.flits && way.until) way.until = adventure.now + AFTER;
      const cuts = adventure.now < way.until && !isDown(adventure, player);
      if (cuts) cut(adventure, player, way);
      way.x = player.x; way.z = player.z;
      if (cuts) continue;
      if (!on) ways.delete(player); else if (player.extra === 0) { flitted(adventure, player); ways.delete(player); }
    }
  },
};
