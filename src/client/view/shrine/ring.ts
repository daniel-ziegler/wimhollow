// The stones of a shrine: the ring, the stones that lie before it, and where each of them is at every moment.
// They break and are painted like the stones of the ruin, ahead and as the camera sees them. After any change to a shape or to how one lies, run "node scripts/rocks/paint.mjs ring".
import * as THREE from 'three';
import { seeded } from '../../../rules/map';
import { Dice, finish } from '../ruin/breaking';
import { RIGHT, UP } from '../ruin/picture';
import { wedge } from '../ruin/ruin';
import { broken, solidOf, type Laid, type RuinStone } from '../ruin/stones';
import type { Three } from '../soft';

/** The ring: how many stones, how far their middles are from its own, and how high that is. It always faces the camera. */
export const STONES = 12, WIDE = 0.93, HIGH = 1.19, FACES = THREE.MathUtils.degToRad(42);
const THICK = 0.36, DEEP = 0.38, TAU = Math.PI * 2;
/** In seconds after a level-up: the ring opens and turns once, and then its upper stones fall. By OVER all is still. */
export const TURNS = 1.7, FALLS = 1.75, OVER = 3.4;
/** Where the upper stones lie once the light has left them: place and turn. The other seven stay up. */
const LYING: Record<number, readonly [Three, Three]> = { 4: [[-1.02, 0.13, 0.5], [0.1, 0.5, 0.08]], 5: [[-0.44, 0.14, 0.74], [0, 1.2, 0]], 6: [[0.36, 0.13, 0.64], [0, -0.3, 0.05]], 7: [[1.02, 0.13, 0.5], [0.05, 0.9, 0]], 8: [[1.36, 0.13, 0.02], [0, 0.2, 0.05]] };

export const smooth = (a: number, b: number, x: number) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
const spot = new THREE.Vector3(), low = new THREE.Vector3(), turn = new THREE.Quaternion(), flat = new THREE.Quaternion(), euler = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), facing = new THREE.Matrix4().makeRotationY(FACES);
/** How far one stone has fallen, from 0 to 1, or a little more while it settles. */
const fallOf = (i: number, since: number) => (since - FALLS - 0.05 * Math.abs(i - 6)) / 0.5;
/** Where one stone of the ring is. age: seconds since the level-up, or null before it. t: for floating. */
export function poseOf(i: number, age: number | null, t: number, ready: boolean): THREE.Matrix4 {
  const since = age ?? 0, floats = i > 2 && i < 10, opens = smooth(0, 0.5, since) * (1 - smooth(1.2, TURNS, since)), spin = age === null ? 0 : TAU * smooth(0.1, TURNS, since), a = i / STONES * TAU + Math.PI + spin;
  const r = WIDE * (1 + 0.14 * opens + (floats && age === null ? (ready ? 0.05 : 0.025) : 0)), bob = floats && since < FALLS ? (ready ? 0.022 : 0.012) * Math.sin(t * 1.3 + i * 1.7) : 0;
  spot.set(-Math.sin(a) * r, HIGH + 0.14 * opens + bob + Math.cos(a) * r, 0); turn.setFromEuler(euler.set(0, 0, a, 'YXZ'));
  const lies = LYING[i], fell = fallOf(i, since);
  if (lies && since > FALLS) {
    // It falls faster and faster, and hops once.
    const k = Math.min(1, Math.max(0, fell)), hop = fell >= 1 ? 0.09 * Math.max(0, Math.sin(Math.PI * Math.min(1, (fell - 1) * 0.5 / 0.24))) : 0;
    low.set(...lies[0]); turn.slerp(flat.setFromEuler(euler.set(...lies[1], 'YXZ')), k * k);
    spot.set(spot.x + (low.x - spot.x) * k, spot.y + (low.y - spot.y) * k * k + hop, spot.z + (low.z - spot.z) * k);
  }
  return new THREE.Matrix4().compose(spot, turn, one).premultiply(facing);
}

/** One picture of a stone, and the way it is turned there. */
interface View { readonly pose: THREE.Matrix4; readonly cell: readonly [column: number, row: number, wide: number] }
export interface RingStone { readonly stone: RuinStone; /** As it stands, and as it lies later. */ readonly views: readonly View[]; /** Its number in the ring, or null for those below. */ readonly at: number | null; /** Where its mark is on its front. */ readonly mark: THREE.Matrix4 | null }
/** The sheet of pictures: how wide a cell is in tiles, and how many there are. The lower half has the same stones again with the blue moss of the Hollow. */
export const CELL = 0.86, COLUMNS = 6, ROWS = 8, SHARP = 190;

/** Breaks the stones. The same every time, because their paint relies on that. */
export function ringStones(): RingStone[] {
  const dice = new Dice(seeded(4242)), laid: Laid[] = [], poses: THREE.Matrix4[] = [], none = new THREE.Quaternion(), step = TAU / STONES;
  // Far above the ground, because `broken` sinks what lies low.
  const lay = (shape: THREE.BufferGeometry, pose: THREE.Matrix4, damage: Laid['damage']) => { laid.push({ shape, tone: dice.between(0, 1), spot: new THREE.Vector3(0, 9, 0), turn: none, damage: { split: 0, ...damage } }); poses.push(pose); };
  for (let i = 0; i < STONES; i++) lay(wedge(WIDE - THICK / 2, THICK, DEEP, step), poseOf(i, null, 0, false), { half: i % 3 === 1 ? 0.8 : 0, worn: 0.6 });
  // The sill, and five flat stones around its front.
  lay(new THREE.BoxGeometry(1.3, 0.24, 0.66), new THREE.Matrix4().makeTranslation(0, 0.07, 0.02).premultiply(facing), { half: 0, worn: 0.55 });
  for (let i = 0; i < 5; i++) {
    const a = -0.95 + 0.475 * i, k = Math.sin(i * 12.9) * 0.5, out = 0.98 + 0.05 * k;
    lay(new THREE.BoxGeometry(0.46 + 0.08 * k, 0.16, 0.36), new THREE.Matrix4().compose(new THREE.Vector3(Math.sin(a) * out, 0.03 + 0.025 * k, Math.cos(a) * out), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.05 * k, a + 0.12 * k, 0.04 * k, 'YXZ')), one).premultiply(facing), { half: 0, worn: 1 });
  }
  return [...broken(laid, dice)].map((whole, i): RingStone => {
    const ring = i < STONES, stone = { ...whole, spot: whole.spot.clone().setY(whole.spot.y - 9), look: { ...whole.look, moss: ring ? [0.3, 0.25, 0.34, 0.28][i % 4]! : 0.33 } };
    const views: View[] = [{ pose: poses[i]!, cell: ring ? [i % COLUMNS, Math.floor(i / COLUMNS), 1] : i === STONES ? [4, 3, 2] : i === STONES + 5 ? [5, 2, 1] : [i - STONES - 1, 3, 1] }];
    if (ring && LYING[i]) views.push({ pose: poseOf(i, OVER, 0, false), cell: [i - 4, 2, 1] });
    return { stone, views, at: ring ? i : null, mark: ring ? markOn(stone) : null };
  });
}
/** The spot on the front of a stone where a line out of its middle leaves it, facing as the stone does there. */
function markOn({ cut, spot: middle }: RuinStone) {
  const front = cut.planes.filter(p => p[2] > 0.3).reduce((a, b) => (b[3] / b[2] < a[3] / a[2] ? b : a)), out = new THREE.Vector3(front[0], front[1], front[2]);
  return new THREE.Matrix4().compose(middle.clone().add(new THREE.Vector3(0, 0, front[3] / front[2])), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), out), one);
}
/** The shape of a mark: a drop, like the end of a flame. Its tip points out of the ring. */
export function markShape(size = 1) {
  const s = new THREE.Shape(), k = 0.056 * size;
  s.moveTo(0, k * 1.5); s.bezierCurveTo(k * 0.25, k * 0.7, k * 0.95, k * 0.2, k * 0.8, -k * 0.5); s.bezierCurveTo(k * 0.6, -k * 1.2, -k * 0.6, -k * 1.2, -k * 0.8, -k * 0.5); s.bezierCurveTo(-k * 0.95, k * 0.2, -k * 0.25, k * 0.7, 0, k * 1.5);
  return s;
}

/** The shapes that carry the pictures are this much wider than the stones. */
export const WIDER = 0.018;
/** All stones as one shape, which `move` puts where they are. */
export class RingShape {
  readonly shape = new THREE.BufferGeometry();
  private readonly parts: { at: number; from: number; points: Float32Array; views: Float32Array[]; shown: number; /** Where it was put last. */ pose: THREE.Matrix4 | null }[] = [];
  private readonly spots: THREE.BufferAttribute; private readonly uv: THREE.BufferAttribute;
  constructor(stones: readonly RingStone[]) {
    const spots: number[] = [], uv: number[] = [], p = new THREE.Vector3(), c = new THREE.Vector3();
    for (const { stone, views, at } of stones) {
      const points = solidOf(stone, WIDER).flatMap(t => t.points), maps = views.map(({ pose, cell: [column, row, wide] }) => {
        c.copy(stone.spot).applyMatrix4(pose);
        return new Float32Array(points.flatMap(q => { p.copy(q).applyMatrix4(pose).sub(c); return [(column + wide / 2 + p.dot(RIGHT) / CELL) / COLUMNS, 1 - (row + 0.5 - p.dot(UP) / CELL) / ROWS]; }));
      });
      if (at !== null) this.parts.push({ at, from: spots.length / 3, points: Float32Array.from(points.flatMap(q => q.toArray())), views: maps, shown: 0, pose: null });
      for (const q of points) { p.copy(q).applyMatrix4(views[0]!.pose); spots.push(p.x, p.y, p.z); }
      uv.push(...maps[0]!);
    }
    this.spots = new THREE.BufferAttribute(new Float32Array(spots), 3); this.uv = new THREE.BufferAttribute(new Float32Array(uv), 2);
    this.shape.setAttribute('position', this.spots); this.shape.setAttribute('uv', this.uv);
    // Room for its shadow and for the ring while it is open.
    this.shape.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 4);
  }
  /** poses: where each stone of the ring is. */
  move(poses: readonly THREE.Matrix4[], age: number | null) {
    const to = this.spots.array;
    for (const part of this.parts) {
      const pose = poses[part.at]!, { points } = part;
      // Many stones of the ring stand still.
      if (!part.pose?.equals(pose)) {
        const [a, b, c, , d, e, f, , g, h, i, , x, y, z] = pose.elements as unknown as number[] as [number, number, number, number, number, number, number, number, number, number, number, number, number, number, number], from = part.from * 3;
        for (let k = 0; k < points.length; k += 3) {
          const px = points[k]!, py = points[k + 1]!, pz = points[k + 2]!;
          to[from + k] = a * px + d * py + g * pz + x; to[from + k + 1] = b * px + e * py + h * pz + y; to[from + k + 2] = c * px + f * py + i * pz + z;
        }
        (part.pose ??= new THREE.Matrix4()).copy(pose);
        this.spots.needsUpdate = true;
      }
      const shown = part.views.length > 1 && fallOf(part.at, age ?? 0) > 0.6 ? 1 : 0;
      if (shown !== part.shown) { this.uv.array.set(part.views[shown]!, part.from * 2); this.uv.needsUpdate = true; part.shown = shown; }
    }
  }
}
const GRAY = new THREE.Color(0x9c918f);
/** The stones below the ring, a little smaller than their pictures, so that they only show by their white line and as something solid. */
export const under = (stones: readonly RingStone[]) => stones.filter(s => s.at === null).flatMap(({ stone, views }) => finish(solidOf(stone, -0.012).map(t => ({ ...t, color: GRAY })))?.applyMatrix4(views[0]!.pose) ?? []);
