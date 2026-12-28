// What the board makes of a dash, in worlds with gear: how soon it is ready again, the trail of the Leather Boots, and the burst of the Clover Boots. Without a pendant, both only dash.
import { DASH } from '../config';
import type { Adventure } from '../adventure';
import { itemInfo, type Dashing } from '../items';
import { shortestOf } from '../patchwork';
import type { Player } from '../world';
import { borrow, showSweeps } from './buckle';
import { buildOf, used, type SlotBuild } from './build';
import { enemiesNear, harm, isDown } from './combat';
import { addAll, showTrail } from './elements';
import type { Feature } from './feature';
import { glowOf } from './glow';
import { balm } from './healing';

/** Tiles and milliseconds. */
export const TRAIL = { damage: 6, wide: 0.6, lasts: 1500 } as const;
export const CLOVER = { damage: 6, reach: 3 } as const;

interface Trail { by: Player; x: number; z: number; dir: number; far: number; ends: number; damage: number; wide: number; piece: SlotBuild; met: Set<unknown> }
interface Run { x: number; z: number; seen: number; going: boolean }
interface Boots { trails: Trail[]; runs: WeakMap<Player, Run>; told: WeakMap<Player, string> }
const all = new WeakMap<Adventure, Boots>();
const bootsIn = (adventure: Adventure): Boots => all.get(adventure) ?? all.set(adventure, { trails: [], runs: new WeakMap(), told: new WeakMap() }).get(adventure)!;

/** What boots let someone do, with what the board adds. */
function dashWith(piece: SlotBuild | null, speed = 0): Dashing | null {
  const plain = piece && itemInfo(piece.item).dash;
  return plain ? { ...plain, charges: plain.charges + (piece.twice ? 1 : 0), recharge: Math.round(Math.max(shortestOf(plain.recharge, 'boots'), plain.recharge / piece.quicker)), ...(speed && { pace: Math.round((plain.pace ?? 1) * (1 + speed) * 1000) / 1000 }) } : null;
}

/** A dash is over. from: where it began. */
function landed(adventure: Adventure, player: Player, from: { x: number; z: number }) {
  const piece = buildOf(adventure, player).slots.boots;
  if (!piece || isDown(adventure, player)) return;
  const { elements, stronger, bigger } = piece, dx = player.x - from.x, dz = player.z - from.z, far = Math.hypot(dx, dz), dir = far > 0.1 ? Math.atan2(dx, dz) : player.facing;
  if (elements.length && piece.item === 'clover_boots') {
    const reach = CLOVER.reach * bigger;
    // `heals` keeps it from sounding like a blow.
    showSweeps(adventure, { by: player.id, x: player.x, z: player.z, dir, reach, arc: Math.PI, heals: true }, elements);
    const found = enemiesNear(adventure, player, reach), damage = Math.round(CLOVER.damage * stronger * glowOf(adventure, player) * 10) / 10;
    for (const who of found) harm(adventure, player, who, damage, piece);
    addAll(adventure, player, elements, found, damage, piece.efficacy);
  } else if (elements.length && far > 0.5) {
    bootsIn(adventure).trails.push({ by: player, ...from, dir, far, ends: adventure.now + TRAIL.lasts, damage: TRAIL.damage * stronger * glowOf(adventure, player), wide: TRAIL.wide * bigger, piece, met: new Set() });
    for (const element of elements) showTrail(adventure, player, element, from, dir, far);
  }
  if (piece.mends) balm(adventure, player);
  // Stopped by a wall, it began where it ends.
  const left = far > 0.5 ? from : undefined;
  borrow(adventure, player, 'boots', player, dir, left);
  used(adventure, player, 'boots', left);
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
      const { slots, speed } = buildOf(adventure, player), dash = dashWith(slots.boots, speed), text = JSON.stringify(dash);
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
