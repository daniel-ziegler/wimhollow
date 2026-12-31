// The opening in the walls and doors of a house around whoever they hide, you or Wim, as treetops have one. Everything else of them always stands. Only your own picture changes.
import * as THREE from 'three';
import type { Spot } from '../../rules/spots';
import type { Thing } from '../../rules/things';
import { pathOf } from '../../rules/wall-forms';
import { openAt, Opening } from './opening';
import { hasRoof, type Roofs } from '../../rules/roofs';
import { TALL } from './house';
import { WALL_HOLES } from './ink';

/** How high walls and doors are, and from where on an open door hides something: only its beam does. */
const BEAM = [TALL - 0.13, TALL + 0.02] as const;
/** How high the lower part of a roof is, where it would hide someone behind a house. */
const EAVES = [TALL + 0.1, TALL + 0.5] as const;
/** Points of a body, in tiles to the right and up from its foot, or from Wim's middle. */
const BODY = [0.1, 0.28, 0.46, 0.64, 0.82, 1].flatMap(y => [-0.22, -0.11, 0, 0.11, 0.22].map(x => [x, y] as const));
const SPARK = [-0.2, -0.1, 0, 0.1, 0.2].flatMap(y => [-0.2, -0.1, 0, 0.1, 0.2].map(x => [x, y] as const));
/** How many of them are hidden when it begins to open and when it is all open, and how wide it is then, around you and around Wim. A sliver doesn't count, so nothing opens beside you. */
const BEGINS = 4, ALL_OPEN = 16, WIDE = [1.05, 0.65] as const;

type Place = Spot & { /** How high the ground is there, or how high Wim flies. */ y: number };
/** How many of these points a wall or door hides. from: the way to the camera, 1 long. */
function covered(walls: readonly Thing[], roofs: Roofs, { x, z }: Spot, low: number, body: typeof BODY, from: THREE.Vector3): number {
  const flat = Math.hypot(from.x, from.z), down = { x: from.x / flat, z: from.z / flat }, climbs = from.y / flat, reach = TALL / climbs + 2;
  const lines = walls.filter(w => Math.abs(w.x - x) < reach && Math.abs(w.z - z) < reach).map(w => ({ beam: w.kind === 'door' && w.state.open === true, path: pathOf(w, w.state.form ? 6 : 1) }));
  return lines.length || roofs.size ? body.filter(([right, up]) => {
    const px = x + down.z * right, pz = z - down.x * right;
    if (roofs.size && EAVES.some(high => { const far = (high - low - up) / climbs; return far > 0 && hasRoof(roofs, px + down.x * far, pz + down.z * far); })) return true;
    return lines.some(({ beam, path }) => path.some((b, i) => {
      const a = path[i - 1];
      if (!a) return false;
      // Where the way from this point to the camera crosses it, seen from above, and how high the way is there.
      const ex = b.x - a.x, ez = b.z - a.z, turn = down.x * ez - down.z * ex;
      if (Math.abs(turn) < 1e-6) return false;
      const far = ((a.x - px) * ez - (a.z - pz) * ex) / turn, along = ((a.x - px) * down.z - (a.z - pz) * down.x) / turn, high = low + up + far * climbs;
      return far > 0 && along >= 0 && along <= 1 && (beam ? high > BEAM[0] && high < BEAM[1] : high < TALL);
    }));
  }).length : 0;
}

export class ThroughWalls {
  private readonly open = [new Opening(), new Opening()] as const;
  /** walls: those tall enough to hide someone. ground: how high the land is under you. */
  frame(walls: readonly Thing[], roofs: Roofs, me: Place | null, wim: Place | null, ground: number, from: THREE.Vector3, elapsed: number) {
    WALL_HOLES.uFrom.value.copy(from);
    ([me, wim] as const).forEach((at, i) => {
      const hidden = at && (walls.length || roofs.size) ? covered(walls, roofs, at, i ? at.y - ground : 0, i ? SPARK : BODY, from) : 0, now = this.open[i]!.frame(openAt(-hidden, -BEGINS, -ALL_OPEN), elapsed), hole = WALL_HOLES.uHoles.value[i]!;
      if (at) hole.set(at.x, i ? at.y : at.y + 0.5, at.z, 0);
      hole.w = WIDE[i]! * now;
    });
    WALL_HOLES.uFoot.value = ground;
  }
}
