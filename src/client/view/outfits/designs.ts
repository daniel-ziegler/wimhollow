// The shapes of the outfits, which are Becca's designs. Each is a wide coat from the neck to the ground, so that it never shows the outline of a chest or legs.
// They have the parts of `explorer`, in the same units and with the hands in the same place, so that anyone wearing one can walk, fight and hold things.
import * as THREE from 'three';
import type { OutfitId } from '../../../rules/features/outfits';
import { along, ball, face, FIST, lathe, lined, melt, mixed, outfitOf, sleeve, type Outline, type Part, type Three } from '../explorer';
import { COLORS } from '../palette';
import { bare, join, part, put } from '../shapes';

type Shape = THREE.BufferGeometry;
export type Shapes = Record<Part | 'armSword', Shape>;
/** The face that every outfit is made with. wear.ts gives it the colors of whoever wears it. */
export const PLAIN_FACE = outfitOf(COLORS.cloaks[0]);

const TAU = Math.PI * 2, BOOTS = 0x46362f, NONE: Three = [0, 0, 0];
const solid = (shape: Shape, color: number, at = NONE, turn = NONE, size: Three | number = 1) => lined(part(put(shape, at, turn, size), color));
/** A round rod through these points. */
const rod = (points: Three[], radii: number[], color: number) => lined(part(sleeve(points, radii), color));
const both = (make: (side: number) => Shape | Shape[]) => [-1, 1].flatMap(make);

/** Slim, and only a little wider at the hem: how far out, and how high. */
const COAT: Outline = [[7.9, 3.8], [7.85, 4.2], [7, 10], [6.3, 16], [5.6, 21.5], [4.4, 25], [3.2, 27], [0, 28]], FOLDS = 5, DEEP = 0.04, ROUND = 112;
const fold = (a: number, y: number) => { const k = Math.max(0, 1 - (y - 3) / 19); return [1 + Math.sin(a * FOLDS) * DEEP * k, k] as const; };
/** A place on the coat: at an angle, 0 in front, a height, and so far out from it. */
const onCoat = (a: number, y: number, out = 0): Three => { const [f, k] = fold(a, y), r = along(COAT, y) * f + out; return [Math.sin(a) * r, y, Math.cos(a) * r * 0.9 - k]; };
function coat(): Shape {
  const rows = COAT.flatMap(([r, y], i): Outline => { const next = COAT[i + 1]; return next && next[1] - y > 2 ? [0, 1, 2, 3].map(k => [r + (next[0] - r) * k / 4, y + (next[1] - y) * k / 4] as const) : [[r, y]]; });
  const shape = lathe(rows, ROUND), p = shape.getAttribute('position');
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), [f, k] = fold(Math.atan2(p.getX(i), p.getZ(i)), y); p.setXYZ(i, p.getX(i) * f, y, p.getZ(i) * 0.9 * f - k); }
  return shape;
}
/** A band around the coat near the ground. */
function border(): Shape {
  const shape = lathe([[0, 0], [1, 0], [1, 1], [0, 1]], ROUND), p = shape.getAttribute('position');
  for (let i = 0; i < p.count; i++) p.setXYZ(i, ...onCoat(Math.atan2(p.getX(i), p.getZ(i)), 3.5 + p.getY(i) * 1.5, Math.hypot(p.getX(i), p.getZ(i)) > 0.5 ? 0.3 : -0.9));
  return shape;
}
/** A flat thing that hangs down from its top, with a ridge along its middle. wide(t): how wide it is there, from 0 to 1. */
function flat(long: number, wide: (t: number) => number, thick: number, rows: number): Shape {
  const at: number[] = [], index: number[] = [];
  for (let i = 0; i <= rows; i++) { const t = i / rows, w = Math.max(0.02, wide(t)) / 2, y = -long * t; at.push(-w, y, 0, 0, y, thick, w, y, 0, 0, y, -thick * 0.5); }
  for (let i = 0; i < rows; i++) for (let k = 0; k < 4; k++) { const a = i * 4 + k, b = i * 4 + ((k + 1) % 4); index.push(a, b + 4, b, a, a + 4, b + 4); }
  const e = rows * 4;
  index.push(0, 1, 2, 0, 2, 3, e, e + 2, e + 1, e, e + 3, e + 2);
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); shape.setIndex(index);
  return shape;
}
/** Leaves around the neck, six in front and six behind them in the gaps, each so broad that it lies a little over the next. */
function leafCollar(front: number, back: number): Shape[] {
  const count = 6, broad = (t: number) => 5.8 * (t < 0.5 ? 0.74 + 0.26 * Math.sin(Math.PI * t) : 1 - ((t - 0.5) / 0.5) ** 1.7);
  return [0, 1].flatMap(k => Array.from({ length: count }, (_, i) => {
    const a = (i + k / 2 + 0.25) / count * TAU, y = 25 - k * 0.1, lean = -Math.atan((along(COAT, y - 1) - along(COAT, y + 1)) / 2);
    return solid(flat(6.2 + k * 0.7, broad, 0.7, 14), k ? back : front, onCoat(a, y, 0.9 - k * 0.35), [lean - 0.4 + k * 0.06, a, 0]);
  }));
}
/** A ring of soft balls around the neck. */
const fur = (color: number) => Array.from({ length: 10 }, (_, i) => { const a = i / 10 * TAU; return solid(ball(1.9 * (0.9 + 0.2 * ((i * 7) % 5) / 5), 10, 8), color, [Math.sin(a) * 4.4, 24.4 - Math.cos(a) * 0.5, Math.cos(a) * 4.4 * 0.9 + 0.4]); });
/** tip: how far the hood is drawn out behind, up to 1. */
function hood(color: number, tip = 1): Shape {
  const shape = ball(1, 40, 30), p = shape.getAttribute('position');
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = Math.max(0, -z * 0.8 + y * 0.5) ** 2.6 * tip; p.setXYZ(i, x * 8.4 * (1 - k * 0.32), (y + k * 0.3) * 8.2, Math.min((z - k * 1.05) * 7.8, 4.6)); }
  return solid(shape, color);
}

function arm(side: number, color: number, trim: number, wide: number): Shape {
  // The sleeve ends well before the hand, so that a weapon only ever touches the fist.
  const [hx, hy, hz] = [side * FIST[0], FIST[1], FIST[2]], mid: Three = [hx * 0.36 - side * 0.7, hy * 0.42 + 1, hz * 0.26], way = new THREE.Vector3(hx, hy, hz).sub(new THREE.Vector3(...mid)).normalize(), w = wide * 0.76, skin = PLAIN_FACE.skin;
  const back = (k: number): Three => [hx - way.x * k, hy - way.y * k, hz - way.z * k], turn = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), way), 'YXZ');
  return join([melt(rod([[-side * 3.8, 2.4, -1.4], [-side * 1.7, 1, -0.8], mid, back(3.1)], [1.9, 2.3, 2.3, w], color), side, COAT, 3), solid(new THREE.TorusGeometry(w - 0.15, 0.6, 8, 26), trim, back(3.1), [turn.x, turn.y, turn.z]),
    rod([back(4), back(2), back(0.4)], [1.25, 1.2, 1.3], skin), solid(ball(1.75), skin, [hx, hy, hz], NONE, [1, 0.92, 1]), solid(ball(0.8, 12, 8), skin, [hx - side * 0.9, hy + 1.1, hz + 0.9])]);
}
interface Design { color: number; trim: number; /** How wide the sleeves are. */ wide: number; body: Shape[]; head: Shape[]; rim: number }
function made({ color, trim, wide, body, head, rim }: Design): Shapes {
  const boot = () => join([solid(ball(1), BOOTS, [0, 1.8, 0.8], NONE, [2.4, 2.2, 3.7]), solid(new THREE.CylinderGeometry(1.9, 1.9, 4, 14), BOOTS, [0, 3.6, -0.4])]), left = arm(-1, color, trim, wide);
  return {
    left: boot(), right: boot(), armL: left, armSword: left, armR: arm(1, color, trim, wide),
    tail: join([bare(part(ball(0.1, 4, 3), color, -2.4, -4, 4.6))]), // They have no scarf. people.ts hides this.
    body: join([solid(coat(), color), ...body]), head: join([...head, solid(new THREE.TorusGeometry(6.3, 1.1, 10, 40), rim, [0, -0.6, 4.6]), ...face(PLAIN_FACE)]),
  };
}

export const DESIGNS: Record<OutfitId, () => Shapes> = {
  forest_warden() {
    const moss = 0x4f5f45, olive = 0x74805a, bark = 0x6b4f3d;
    return made({ color: moss, trim: bark, wide: 3.4, rim: bark, body: [solid(border(), bark), ...leafCollar(olive, mixed(olive, moss, 0.3))],
      head: [hood(moss), ...both(s => [rod([[s * 3.8, 5.4, -1], [s * 6.2, 8.4, -1.8], [s * 6.8, 12, -1.5]], [1.05, 0.85, 0.4], bark), rod([[s * 5.9, 8, -1.7], [s * 8.4, 9.8, -1.2]], [0.7, 0.35], bark)])] });
  },
  mushroom_sage() {
    const cream = 0xcbbfa8, red = 0x8a4a3c, earth = 0x5d463b;
    const cap = lathe(([[0, 3], [10.6, 3.4], [12.4, 3.8], [12.6, 5], [11.4, 8.2], [8.6, 11.4], [4.6, 13.6], [0, 14.4]] as const).map(([r, y]) => [r * 0.7, 3 + (y - 3) * 0.7] as const));
    return made({ color: cream, trim: earth, wide: 3.7, rim: earth, body: [solid(new THREE.TorusGeometry(4.4, 2, 12, 32), earth, [0, 25.4, 0.4], [Math.PI / 2 - 0.12, 0, 0], [1, 1, 0.95])],
      head: [hood(cream, 0.2), put(solid(cap, red), [0, 2.7, -1.6], [-0.44, 0, -0.05])] });
  },
  moonmoth() {
    const sand = 0xb5a591, dusk = 0x7d6a70, down = 0xe0d6c4, feeler = (t: number) => 2.4 * Math.sin(Math.PI * Math.min(1, t * 0.88 + 0.06));
    return made({ color: sand, trim: dusk, wide: 3.6, rim: down, body: [solid(border(), dusk), ...fur(down)],
      head: [hood(sand, 0.35), ...both(s => solid(flat(6.4, feeler, 0.6, 20), dusk, [s * 2.8, 6, 1.6], [-0.55, 0, Math.PI - s * 0.6]))] });
  },
};
