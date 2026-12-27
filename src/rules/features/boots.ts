// What the board makes of a dash, in worlds with gear: how soon it is ready again, the trail of the Leather Boots, and the burst of the Clover Boots.
import { DASH } from '../config';
import type { Adventure } from '../adventure';
import { itemInfo, type Dashing } from '../items';
import type { Player } from '../world';
import { borrow, showSweep } from './buckle';
import { buildOf, used, type Element, type SlotBuild } from './build';
import { enemiesNear, harm, isDown } from './combat';
import { add, showTrail } from './elements';
import type { Feature } from './feature';
import { glowOf } from './glow';
import { balm, heal } from './healing';

/** Tiles and milliseconds. */
export const TRAIL = { damage: 6, wide: 0.6, lasts: 1500 } as const;
export const CLOVER = { heals: 4, damage: 6, reach: 3 } as const;

interface Trail { by: Player; x: number; z: number; dir: number; far: number; ends: number; damage: number; wide: number; element: Element; piece: SlotBuild; met: Set<unknown> }
interface Run { x: number; z: number; seen: number; going: boolean }
interface Boots { trails: Trail[]; runs: WeakMap<Player, Run>; told: WeakMap<Player, string> }
const all = new WeakMap<Adventure, Boots>();
const bootsIn = (adventure: Adventure): Boots => all.get(adventure) ?? all.set(adventure, { trails: [], runs: new WeakMap(), told: new WeakMap() }).get(adventure)!;

/** What boots let someone do, with what the board adds. */
function dashWith(piece: SlotBuild | null): Dashing | null {
  const plain = piece && itemInfo(piece.item).dash;
  return plain ? { charges: plain.charges + (piece.twice ? 1 : 0), recharge: Math.round(plain.recharge / piece.quicker) } : null;
}

/** A dash is over. from: where it began. */
function landed(adventure: Adventure, player: Player, from: { x: number; z: number }) {
  const piece = buildOf(adventure, player).slots.boots;
  if (!piece || isDown(adventure, player)) return;
  const { element, stronger, bigger } = piece, dx = player.x - from.x, dz = player.z - from.z, far = Math.hypot(dx, dz), dir = far > 0.1 ? Math.atan2(dx, dz) : player.facing;
  if (piece.item === 'clover_boots') {
    const reach = CLOVER.reach * bigger;
    for (const p of adventure.players.values()) if (Math.hypot(p.x - player.x, p.z - player.z) <= reach && !isDown(adventure, p)) heal(adventure, player, p, CLOVER.heals * stronger, 'clover', piece);
    showSweep(adventure, { by: player.id, x: player.x, z: player.z, dir, reach, arc: Math.PI, element, heals: true });
    const found = element ? enemiesNear(adventure, player, reach) : [], damage = Math.round(CLOVER.damage * stronger * glowOf(adventure, player) * 10) / 10;
    for (const who of found) harm(adventure, player, who, damage, piece);
    if (element && found.length) add(adventure, player, element, found, damage);
  } else if (element && far > 0.5) {
    bootsIn(adventure).trails.push({ by: player, ...from, dir, far, ends: adventure.now + TRAIL.lasts, damage: TRAIL.damage * stronger * glowOf(adventure, player), wide: TRAIL.wide * bigger, element, piece, met: new Set() });
    showTrail(adventure, player, element, from, dir, far);
  }
  if (piece.mends) balm(adventure, player);
  borrow(adventure, player, 'boots', player, dir);
  used(adventure, player, 'boots');
}

/** Each enemy is hurt once by a trail. */
function burns(adventure: Adventure, t: Trail): boolean {
  for (const who of enemiesNear(adventure, t, t.far + 1.5)) {
    const x = who.x - t.x, z = who.z - t.z, along = x * Math.sin(t.dir) + z * Math.cos(t.dir), off = Math.abs(x * Math.cos(t.dir) - z * Math.sin(t.dir)), wider = 'radius' in who ? who.radius : 0;
    if (t.met.has(who) || along < -t.wide - wider || along > t.far + t.wide + wider || off > t.wide + wider) continue;
    t.met.add(who);
    harm(adventure, t.by, who, Math.round(t.damage * 10) / 10, t.piece);
  }
  return adventure.now < t.ends;
}

export const boots: Feature = {
  gear: true,
  joined(adventure, player) { bootsIn(adventure).told.delete(player); },
  left(adventure, player) { const mine = bootsIn(adventure); mine.trails = mine.trails.filter(t => t.by !== player); },
  step(adventure) {
    const mine = bootsIn(adventure);
    for (const player of adventure.players.values()) {
      const dash = dashWith(buildOf(adventure, player).slots.boots), text = JSON.stringify(dash);
      if (JSON.stringify(player.boots) !== text) player.boots = dash;
      if (mine.told.get(player) !== text) { mine.told.set(player, text); adventure.news('dash', { boots: dash && { ...dash } }, player); }
      let run = mine.runs.get(player);
      if (!run) mine.runs.set(player, run = { x: player.x, z: player.z, seen: player.dashes, going: false });
      if (run.seen !== player.dashes) { run.seen = player.dashes; run.going = true; }
      if (run.going && (player.dash === 0 || player.dash >= DASH.steps.length)) { run.going = false; landed(adventure, player, { x: run.x, z: run.z }); }
      if (!run.going) { run.x = player.x; run.z = player.z; }
    }
    mine.trails = mine.trails.filter(t => burns(adventure, t));
  },
};
