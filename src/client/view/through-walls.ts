// The opening in the walls and doors of a house around whoever they hide, you or Wim, as treetops have one. Everything else of them always stands. Only your own picture changes.
import * as THREE from 'three';
import type { Spot } from '../../rules/spots';
import type { Thing } from '../../rules/things';
import { pathOf } from '../../rules/wall-forms';
import { legible } from '../legible';
import { inFight } from '../others';
import { openAt, Opening } from './opening';
import type { Roofs } from '../../rules/roofs';
import { STORY, storyOf, TOP_STORY } from '../../rules/flights';
import { DOOR, TALL } from './house';
import { WALL_HOLES } from './ink';

/** How high walls and doors are, and from where on an open door hides something: only its beam and the wall over that do. */
const BEAM = [DOOR - 0.13, TALL + 0.02] as const;
/** The gate of a camp, whose beam with the sign hangs over those who fight behind it. Then it opens as a whole, and the foot of its posts stays. high: the middle of the beam. wide: how far it opens around that. near: from how far behind it you fight, in tiles, and beside: so many in front of it still count, because people step back and forth. */
const GATE = { look: 'gatearch', high: 2.6, wide: 2.2, near: 4.5, beside: 0.4 } as const;
export const isGate = ({ kind, state }: Thing) => kind === 'landmark' && state.look === GATE.look;
/** How high the lower part of a roof is, where it would hide someone behind a house. */
const EAVES = [TALL + 0.1, TALL + 0.5] as const;
/** Points of a body, in tiles to the right and up from its foot, or from Wim's middle. */
const BODY = [0.1, 0.28, 0.46, 0.64, 0.82, 1].flatMap(y => [-0.22, -0.11, 0, 0.11, 0.22].map(x => [x, y] as const));
const SPARK = [-0.2, -0.1, 0, 0.1, 0.2].flatMap(y => [-0.2, -0.1, 0, 0.1, 0.2].map(x => [x, y] as const));
/** How many of them are hidden when it begins to open and when it is all open, and how wide it is then, around you and around Wim. A sliver doesn't count, so nothing opens beside you. */
const BEGINS = 4, ALL_OPEN = 16, WIDE = [1.05, 0.65] as const;

type Place = Spot & { /** How high the ground is there, or how high Wim flies. */ y: number };
/** How many of these points a wall or door hides. story: the one that you are on. from: the way to the camera, 1 long. */
function covered(walls: readonly Thing[], roofs: Roofs, { x, z }: Spot, low: number, body: typeof BODY, story: number, from: THREE.Vector3): number {
  const flat = Math.hypot(from.x, from.z), down = { x: from.x / flat, z: from.z / flat }, climbs = from.y / flat, tops = Array.from({ length: TOP_STORY - story + 1 }, (_, i) => story + i);
  const near = (w: Thing) => { const reach = (TALL + (storyOf(w) - story) * STORY) / climbs + 2; return Math.abs(w.x - x) < reach && Math.abs(w.z - z) < reach; };
  const lines = walls.filter(near).map(w => ({ foot: (storyOf(w) - story) * STORY, beam: w.kind === 'door' && w.state.open === true, path: pathOf(w, w.state.form ? 6 : 1) }));
  return lines.length || roofs.size ? body.filter(([right, up]) => {
    const px = x + down.z * right, pz = z - down.x * right;
    if (roofs.size && tops.some(on => EAVES.some(high => { const far = (high + (on - story) * STORY - low - up) / climbs; return far > 0 && roofs.over(px + down.x * far, pz + down.z * far, on) !== undefined; }))) return true;
    return lines.some(({ foot, beam, path }) => path.some((b, i) => {
      const a = path[i - 1];
      if (!a) return false;
      // Where the way from this point to the camera crosses it, seen from above, and how high the way is there.
      const ex = b.x - a.x, ez = b.z - a.z, turn = down.x * ez - down.z * ex;
      if (Math.abs(turn) < 1e-6) return false;
      const far = ((a.x - px) * ez - (a.z - pz) * ex) / turn, along = ((a.x - px) * down.z - (a.z - pz) * down.x) / turn, high = low + up + far * climbs - foot;
      return far > 0 && along >= 0 && along <= 1 && (beam ? high > BEAM[0] && high < BEAM[1] : high > -0.05 && high < TALL);
    }));
  }).length : 0;
}

export class ThroughWalls {
  private readonly open = [new Opening(), new Opening()] as const;
  private readonly gate = new Opening();
  /** walls: those tall enough to hide someone, on your story and over it. ground: how high the land is under you. */
  frame(walls: readonly Thing[], gates: readonly Thing[], roofs: Roofs, me: Place | null, wim: Place | null, ground: number, story: number, from: THREE.Vector3, elapsed: number) {
    WALL_HOLES.uFrom.value.copy(from);
    ([me, wim] as const).forEach((at, i) => {
      const hidden = at && (walls.length || roofs.size) ? covered(walls, roofs, at, i ? at.y - ground : 0, i ? SPARK : BODY, story, from) : 0, now = this.open[i]!.frame(openAt(-hidden, -BEGINS, -ALL_OPEN), elapsed), hole = WALL_HOLES.uHoles.value[i]!;
      if (at) hole.set(at.x, i ? at.y : at.y + 0.5, at.z, 0);
      hole.w = WIDE[i]! * now;
    });
    const flat = Math.hypot(from.x, from.z), over = me && legible.you && inFight() ? gates.find(g => Math.hypot(g.x - me.x, g.z - me.z) < GATE.near && ((me.x - g.x) * from.x + (me.z - g.z) * from.z) / flat < GATE.beside) : undefined, hole = WALL_HOLES.uHoles.value[2]!;
    // A little behind the gate, so that all of it is in front of the middle.
    if (over) hole.set(over.x - from.x / flat * 0.6, ground + GATE.high - from.y / flat * 0.6, over.z - from.z / flat * 0.6, 0);
    hole.w = GATE.wide * this.gate.frame(Number(!!over), elapsed);
    WALL_HOLES.uFoot.value = ground;
  }
}
