// The Flit of the White Spirit Pendant: Shift gives the boots one more dash and shortens the wait for each (boots.ts). It hurts nobody by itself. Only with an element from the board do these dashes leave something: the stacks of that element on everyone they go through, once for each dash. What starts and ends it is in release.ts, its numbers are in RELEASES (rules/spirit.ts).
import { RUN, STEP_MS } from '../config';
import type { Adventure } from '../adventure';
import { clamp, round } from '../numbers';
import type { Element } from '../patchwork';
import { RELEASES, SPIRIT } from '../spirit';
import type { Player } from '../world';
import { buildOf } from './build';
import { enemiesNear, isDown } from './combat';
import { addAll } from './elements';
import type { Feature } from './feature';
import { kindOf } from './kinds';
import { flits, LET_GO } from './release';

type Enemy = ReturnType<typeof enemiesNear>[number];
const wideOf = (who: Enemy) => ('kind' in who ? kindOf(who).target : who.radius);
/** Whom a dash with an element went through, all at once. */
export type FlitNews = { by: number; dir: number; /** x and z of each. */ at: number[][]; element: Element };
/** Where they were a step ago, which dash or run this is, until when it goes on, and whom it has met already. */
interface Way { x: number; z: number; dashes: number; runs: number; until: number; met: Set<Enemy> }
const ways = new WeakMap<Player, Way>();
/** A dash counts for so long after its last step, in which steps that came together are still taken. */
const AFTER = 2 * STEP_MS;
// From the press on, because the first dash may begin in the very next step.
LET_GO.push((_, player, kind) => { if (kind === 'white') ways.set(player, { x: player.x, z: player.z, dashes: player.dashes, runs: player.run.count, until: 0, met: new Set() }); });

/** Puts the element on everyone between these two places whom this dash hasn't met yet. */
function touch(adventure: Adventure, player: Player, way: Way) {
  const { x, z, met } = way, dx = player.x - x, dz = player.z - z, far = Math.hypot(dx, dz), piece = buildOf(adventure, player).slots.pendant, element = piece?.elements[0];
  if (!piece || !element || far < 0.05) return;
  const { wide } = RELEASES.white;
  const found = enemiesNear(adventure, { x: x + dx / 2, z: z + dz / 2 }, far / 2 + wide + 2).filter(who => {
    if (met.has(who)) return false;
    const on = clamp(((who.x - x) * dx + (who.z - z) * dz) / far ** 2);
    return Math.hypot(who.x - x - dx * on, who.z - z - dz * on) <= wide + wideOf(who);
  });
  if (!found.length) return;
  for (const who of found) met.add(who);
  adventure.news('flit', { by: player.id, dir: round(Math.atan2(dx, dz)), at: found.map(who => [round(who.x), round(who.z)]), element } satisfies FlitNews);
  addAll(adventure, player, piece.elements, found, 0, piece.efficacy, piece.might);
}

export const flit: Feature = {
  gear: true,
  left(_, player) { ways.delete(player); },
  step(adventure) {
    if (!SPIRIT.on) return;
    for (const player of adventure.players.values()) {
      const way = ways.get(player);
      if (!way) continue;
      const { dashes, run: { count: runs } } = player, { now } = adventure, on = flits(adventure, player);
      // A dash that began in time is still one of the Flit when that ends on its way.
      if (way.dashes !== dashes || way.runs !== runs) { way.until = on ? now + (way.runs !== runs ? RUN.steps * STEP_MS : 0) + AFTER : 0; way.met.clear(); way.dashes = dashes; way.runs = runs; }
      else if (player.dash > 0 && way.until) way.until = now + AFTER;
      const goes = now < way.until && !isDown(adventure, player);
      if (goes) touch(adventure, player, way);
      way.x = player.x; way.z = player.z;
      if (!goes && !on) ways.delete(player);
    }
  },
};
