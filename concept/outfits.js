// Outfits for the main character, each with a weapon. Every one is a wide coat from the neck to the ground, so that no chest or legs show.
// Each returns the same parts as the designs in designs.js, and `glow` for what shines by itself. Lengths are in the figure's own units: it is 42 tall and its feet are at 0.
import * as THREE from 'three';
import { COLORS } from '../src/client/view/palette';
import { bare, boulder, crystal, join, part, put } from '../src/client/view/shapes';
import { onEgg } from '../src/client/view/face';
import { TOOLS } from './designs.js';

const { ball, lathe, mixed, smooth, along, tube, lined, even, both, mark, ribbons, FACES, FACE, SHOULDER, melt } = TOOLS;
const { golds, teals, corals, violets, plums, leaves, woods, stones, pinks, roses, skin, iron } = COLORS;
const TAU = Math.PI * 2, UP = new THREE.Vector3(0, 1, 0), AHEAD = new THREE.Vector3(0, 0, 1);
/** The turn, as `put` wants it, that brings one direction to another. */
const toward = (from, to) => { const e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(from, new THREE.Vector3(...to).normalize()), 'YXZ'); return [e.x, e.y, e.z]; };
const solid = (shape, color, at = [0, 0, 0], turn = [0, 0, 0], size = 1) => lined(part(put(shape, at, turn, size), color));
/** A round rod through these points. */
const rod = (points, radii, color) => lined(part(tube(points, radii), color));

/** Slim, and only a little wider at the hem. */
const COAT = [[7.9, 3.8], [7.85, 4.2], [7, 10], [6.3, 16], [5.6, 21.5], [4.4, 25], [3.2, 27], [0, 28]];
/** A coat with `n` folds, `deep` at the hem. `on` finds its surface: at an angle, 0 in front, and a height. */
function coat(points = COAT, n = 7, deep = 0.06) {
  const fold = (a, y) => { const k = Math.max(0, 1 - (y - 3) / 19); return [1 + Math.sin(a * n) * deep * k, k]; };
  const rows = points.flatMap(([r, y], i) => { const next = points[i + 1]; return next && next[1] - y > 2 ? [0, 1, 2, 3].map(k => [r + (next[0] - r) * k / 4, y + (next[1] - y) * k / 4]) : [[r, y]]; });
  const round = n > 10 ? 192 : 112, shape = lathe(rows, round), p = shape.getAttribute('position');
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), a = Math.atan2(p.getX(i), p.getZ(i)), [f, k] = fold(a, y); p.setXYZ(i, p.getX(i) * f, y, p.getZ(i) * 0.9 * f - k); }
  const on = (a, y, out = 0) => { const [f, k] = fold(a, y), r = along(points, y) * f + out; return [Math.sin(a) * r, y, Math.cos(a) * r * 0.9 - k]; };
  const lean = y => -Math.atan((along(points, y - 1) - along(points, y + 1)) / 2);
  /** A ring around the coat at a height, like a hem. */
  const band = (y, tall, thick) => { const g = lathe([[0, 0], [1, 0], [1, 1], [0, 1]], round), q = g.getAttribute('position'); for (let i = 0; i < q.count; i++) { const r = Math.hypot(q.getX(i), q.getZ(i)), a = Math.atan2(q.getX(i), q.getZ(i)), h = y + q.getY(i) * tall; q.setXYZ(i, ...on(a, h, r > 0.5 ? thick : -0.9)); } return g; };
  /** A ring of `m` flames that lick up the coat from `y`, all one piece. */
  const flames = (y, m, tall, thick, shift = 0) => { const g = lathe([[0, 0], [1, 0], ...Array.from({ length: 9 }, (_, i) => [1, (i + 1) / 9])], m * 16), q = g.getAttribute('position');
    for (let i = 0; i < q.count; i++) { const inside = Math.hypot(q.getX(i), q.getZ(i)) < 0.5, t = q.getY(i), a = Math.atan2(q.getX(i), q.getZ(i)), u = ((a / TAU + 1) * m + shift) % 1, which = Math.floor((a / TAU + 1) * m + shift) % m, peak = (1 - Math.abs(2 * u - 1)) ** 1.35, high = tall * (0.22 + peak * (0.62 + 0.3 * ((which * 5) % 3) / 2));
      q.setXYZ(i, ...on(a + t * t * peak * 0.09, y + t * high, inside ? -0.9 : thick * (1 - t * 0.75))); } return g; };
  return { shape, on, lean, band, flames, points };
}
/** A flat thing that hangs down from its top, with a ridge along its middle. wide(t): how wide it is there, from 0 to 1. */
function flat(long, wide, thick = 0.7, rows = 10, bend = 0) {
  const at = [], index = [];
  for (let i = 0; i <= rows; i++) { const t = i / rows, w = Math.max(0.02, wide(t)) / 2, y = -long * t, z = bend * t * t; at.push(-w, y, z, 0, y, z + thick, w, y, z, 0, y, z - thick * 0.5); }
  for (let i = 0; i < rows; i++) for (let k = 0; k < 4; k++) { const a = i * 4 + k, b = i * 4 + ((k + 1) % 4); index.push(a, b + 4, b, a, a + 4, b + 4); }
  index.push(0, 1, 2, 0, 2, 3); const e = rows * 4; index.push(e, e + 2, e + 1, e, e + 3, e + 2);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setIndex(index); return g;
}
const LEAF = w => t => w * Math.sin(Math.PI * Math.min(1, t * 0.82 + 0.16)) ** 0.8, FEATHER = w => t => w * (t < 0.75 ? 0.75 + t * 0.33 : Math.sqrt(Math.max(0, 1 - ((t - 0.75) / 0.25) ** 2))), SPIKE = w => t => w * (1 - t) ** 0.8, FLAME = w => t => w * Math.sin(Math.PI * Math.min(1, t * 0.72 + 0.28)) ** 1.25;
/** A row of hanging things around a coat. */
function row(c, y, n, make, { shift = 0, out = 0.25, flip = false, lift = 0.1 } = {}) {
  return Array.from({ length: n }, (_, i) => { const a = (i + shift) / n * TAU, { shape, color, dy = 0, turn = 0 } = make(i, a); return lined(part(put(put(shape, [0, 0, 0], [0, 0, (flip ? Math.PI : 0) + turn]), c.on(a, y + dy, out), [c.lean(y + dy) * (flip ? 1 : 1) - (flip ? 0 : lift), a, 0]), color)); });
}
/** A flat star, or a sun with more points. */
function star(r, points = 5, inner = 0.45, thick = 0.5) {
  const s = new THREE.Shape(Array.from({ length: points * 2 }, (_, i) => { const a = i / points * Math.PI, q = i % 2 ? r * inner : r; return new THREE.Vector2(Math.sin(a) * q, Math.cos(a) * q); }));
  return new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false }).translate(0, 0, -thick / 2);
}
/** A crescent lying in the picture's plane, open to the right. */
function crescent(r, bite = 0.62, thick = 0.9) {
  const s = new THREE.Shape(), a = 0.75; s.absarc(0, 0, r, a, TAU - a, false);
  const x = Math.cos(a) * r, y = Math.sin(a) * r, c = r * bite, q = Math.hypot(x - c, y); s.absarc(c, 0, q, Math.atan2(-y, x - c) + TAU, Math.atan2(y, x - c), true);
  return new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: true, bevelSize: 0.3, bevelThickness: 0.35, bevelSegments: 1, curveSegments: 28 }).translate(0, 0, -thick / 2);
}
const fluff = (points, r, color) => points.map(([x, y, z], i) => lined(part(put(ball(r * (0.9 + 0.2 * ((i * 7) % 5) / 5), 10, 8), [x, y, z]), color)));
const around = (n, f) => Array.from({ length: n }, (_, i) => f(i / n * TAU, i));

const HOOD = (color, tip = 1) => { const g = ball(1, 40, 30), q = g.getAttribute('position'); for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i), k = Math.max(0, -z * 0.8 + y * 0.5) ** 2.6 * tip; q.setXYZ(i, x * 8.4 * (1 - k * 0.32), (y + k * 0.3) * 8.2, Math.min((z - k * 1.05) * 7.8, 4.6)); } return lined(part(g, color)); };
const RIM = color => lined(part(new THREE.TorusGeometry(6.3, 1.1, 10, 40), color, 0, -0.6, 4.6));
const face = () => even([bare(part(put(ball(1, 32, 24), FACE.at, [0, 0, 0], FACE.size), skin)), ...FACES.nose()]);

/** Where the hand with the weapon is, and the free one. Seen from the shoulder. */
const HOLD = [4.4, -6.6, 6.4], FREE = [-1, -9.6, 3.2];
function arm(s, c, color, trim, { hand = s > 0 ? HOLD : FREE, wide = 3.7, extra = [], glove = skin } = {}) {
  // The sleeve ends well before the hand, so that a weapon only ever touches the fist.
  const [hx, hy, hz] = hand, start = [-s * 3.8, 2.4, -1.4], mid = [hx * 0.36 - s * 0.7, hy * 0.42 + 1, hz * 0.26], way = new THREE.Vector3(hx, hy, hz).sub(new THREE.Vector3(...mid)).normalize(), w = wide * 0.76;
  const back = k => [hx - way.x * k, hy - way.y * k, hz - way.z * k], end = back(3.1);
  return join([melt(rod([start, [-s * 1.7, 1, -0.8], mid, end], [1.9, 2.3, 2.3, w], color), s, c.points, 3), solid(new THREE.TorusGeometry(w - 0.15, 0.6, 8, 26), trim, end, toward(AHEAD, way.toArray())), rod([back(4), back(2), back(0.4)], [1.25, 1.2, 1.3], glove), solid(ball(1.75), glove, hand, [0, 0, 0], [1, 0.92, 1]), solid(ball(0.8, 12, 8), glove, [hx - s * 0.9, hy + 1.1, hz + 0.9]), ...extra]);
}
/** Puts a weapon, made with its grip at 0, into the hand. */
const grip = (parts, turn = [0, 0, -0.08]) => parts.map(p => put(p, HOLD, turn));

const outfit = ({ c, color, trim, body = [], head, tail, sleeve = color, cuff = trim, weapon = [], shine = [], lean, wide, glow = {}, collar, glove, offhand = [], free, boots, hoodless }) => ({
  left: boot(boots), right: boot(boots), tail: tail ? ribbons(tail) : join([bare(part(ball(0.1, 4, 3), color, -2.4, -4, 4.6))]),
  body: join([lined(part(c.shape, color)), ...(collar ? [solid(new THREE.TorusGeometry(4.4, 2, 12, 32), collar, [0, 25.4, 0.4], [Math.PI / 2 - 0.12, 0, 0], [1, 1, 0.95])] : []), ...body]),
  armL: arm(-1, c, sleeve, cuff, { wide, glove, extra: offhand, ...(free ? { hand: free } : {}) }), armR: arm(1, c, sleeve, cuff, { wide, glove, extra: grip(weapon, lean) }), head: join([...head, ...(hoodless ? [] : face())]),
  glow: { ...(shine.length ? { armR: join(grip(shine, lean)) } : {}), ...Object.fromEntries(Object.entries(glow).map(([k, v]) => [k, join(v)])) },
});
const boot = (color = iron) => join([solid(ball(1), color, [0, 1.8, 0.8], [0, 0, 0], [2.4, 2.2, 3.7]), solid(new THREE.CylinderGeometry(1.9, 1.9, 4, 14), color, [0, 3.6, -0.4])]);

function forest() {
  const c = coat(COAT, 5, 0.04), tones = [leaves[1], leaves[2], leaves[1], mixed(leaves[1], leaves[2], 0.5)], bright = [leaves[2], leaves[3], mixed(leaves[2], leaves[3], 0.5)];
  const sprig = (x, y, z, turn, color = leaves[2], size = 3) => solid(flat(size, LEAF(size * 0.6), 0.35), color, [x, y, z], turn);
  const antler = s => [rod([[s * 4, 5.6, -1], [s * 6.4, 9.2, -2], [s * 7.4, 13.5, -1.6]], [0.95, 0.75, 0.35], woods[1]), rod([[s * 6.3, 9, -2], [s * 9.2, 10.4, -1.4], [s * 10.6, 12.6, -1]], [0.65, 0.55, 0.3], woods[1]), sprig(s * 7.4, 13, -1.4, [0, 0, s * 2.4], leaves[3]), sprig(s * 9.4, 10.6, -1, [0.3, 0, s * 1.2], leaves[2], 2.6)];
  const flower = (x, y, z, color, r) => [...around(5, a => solid(ball(1, 10, 8), color, [x + Math.sin(a) * r, y + Math.cos(a) * r, z], [0, 0, 0], [r * 0.72, r * 0.72, r * 0.35])), solid(ball(r * 0.5, 10, 8), golds[1], [x, y, z + r * 0.35])];
  const limb = s => rod([[0, 0, 0], [2.6, s * 5, 0], [0.8, s * 10.5, 0], [-4.4, s * 14, 0], [-4.4, s * 16.2, 0]], [1.05, 1, 0.85, 0.6, 0.35], woods[2]);
  return outfit({ c, color: leaves[0], trim: woods[2], tail: leaves[3], sleeve: leaves[1], wide: 3.4,
    body: [...row(c, 10.4, 13, i => ({ shape: flat(8, LEAF(5), 0.7), color: tones[i % 4], dy: (i % 3) * 0.4 })), ...row(c, 15.6, 11, i => ({ shape: flat(7.4, LEAF(4.8), 0.7), color: bright[i % 3], dy: (i % 2) * 0.5 }), { shift: 0.5 }), ...row(c, 20.6, 10, i => ({ shape: flat(6.6, LEAF(4.6), 0.7), color: tones[(i + 1) % 4] })), ...row(c, 25, 9, i => ({ shape: flat(4.6, LEAF(4), 0.7), color: bright[(i + 1) % 3] }), { shift: 0.5, out: 0.9, lift: 0.5 })],
    head: [HOOD(leaves[1]), RIM(woods[2]), ...both(antler), ...flower(-5.6, 4.6, 5.4, pinks[3], 1.5), ...flower(-3, 6.8, 5, 0xfff3e0, 1.15), sprig(-7.2, 3.4, 5, [0, -0.3, -0.7], leaves[3], 3.4)],
    weapon: [...[-1, 1].map(limb), solid(new THREE.CylinderGeometry(1.25, 1.25, 3.6, 12), woods[0], [0.15, 0, 0]), solid(new THREE.CylinderGeometry(0.16, 0.16, 29, 6), 0xf6efdc, [-4.4, 0, 0]), sprig(2, 7, 0.6, [0, 0, 1.9], leaves[3], 3.4), sprig(2.2, 6, 0.6, [0, 0, 0.9], leaves[2], 2.8), sprig(1.6, -8, 0.6, [0, 0, 1.3], leaves[3], 3), ...flower(-1.6, 10.2, 1.1, pinks[3], 0.95).map(p => put(p, [0, 0, 0], [0, Math.PI, 0]))], lean: [0, Math.PI - 0.2, 0.1],
  });
}

function wizard() {
  const blue = 0x3d4596, c = coat(COAT, 7, 0.07), gold = golds[1];
  const stars = [[-0.5, 9, 1.5], [0.35, 7, 1.2], [0.05, 13, 1.25], [-0.95, 14.5, 1], [0.8, 12.6, 1.5], [1.45, 8.4, 1.4], [-1.3, 8.4, 1.3], [0.45, 17.6, 0.9], [-0.35, 18.4, 1], [2.2, 10, 1.6], [2.9, 15, 1.4], [-2.3, 9, 1.5], [-2.9, 7.4, 1.2], [3.6, 9.4, 1.4]];
  const hat = lathe([[0, 5.6], [11.8, 4.2], [12.1, 4.8], [7.6, 6.6], [6.6, 9], [4.7, 14.4], [2.9, 19.4], [1.4, 23], [0, 24.4]]), p = hat.getAttribute('position');
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = Math.max(0, y - 11) / 13, a = Math.atan2(p.getX(i), p.getZ(i)), brim = Math.max(0, Math.hypot(p.getX(i), p.getZ(i)) - 7.6) / 4.5; p.setXYZ(i, p.getX(i) - k * k * 5, y - k * k * 2.2 + brim * (Math.cos(a) * 1.4 + Math.sin(a * 3 + 1) * 0.7), p.getZ(i) - k * 3); }
  const TILT = [-0.42, 0, 0.04], onHat = shape => put(shape, [0, -0.6, -1.8], TILT);
  return outfit({ c, color: blue, trim: gold, tail: violets[2], collar: violets[1],
    body: [solid(c.band(3.5, 2, 0.35), gold), ],
    head: [HOOD(violets[0], 0.25), RIM(violets[2]), onHat(lined(part(hat, blue))), onHat(solid(new THREE.CylinderGeometry(6.9, 7.7, 2, 40), gold, [0, 7.8, 0])), ],
    glow: { body: stars.map(([a, y, r]) => solid(star(r), golds[2], c.on(a, y, 0.35), [c.lean(y), a, 0])), head: [[2.3, [0, 9.6, 7.1], [-0.28, 0, 0]], [1.1, [-3.4, 14, 4], [-0.2, -0.5, 0]], [0.9, [1.4, 16, 3.4], [-0.2, 0.3, 0]]].map(([r, at, turn]) => onHat(solid(star(r), golds[2], at, turn))) },
    weapon: [rod([[0.4, -14.4, 0], [-0.3, -4, 0], [0.3, 6, 0], [0, 16, 0]], [0.85, 1, 0.9, 1.05], woods[1]), solid(new THREE.CylinderGeometry(1.4, 1.2, 1.4, 12), gold, [0, 15.6, 0])],
    shine: [solid(crescent(5.4), golds[2], [0.6, 21.4, 0], [0, 0, 0.6]), solid(new THREE.OctahedronGeometry(2, 0), 0xbfd4ff, [2, 22.6, 0], [0, 0.5, 0], [0.9, 1.3, 0.9])], lean: [0, -0.15, -0.05],
  });
}

function mushroom() {
  const cream = 0xe9dcc0, c = coat(COAT, 16, 0.05), red = corals[1], cap = lathe([[0, 3], [10.6, 3.4], [12.4, 3.8], [12.6, 5], [11.4, 8.2], [8.6, 11.4], [4.6, 13.6], [0, 14.4]]);
  const TILT = [-0.44, 0, -0.05], onCap = s => put(s, [0, 0, -1.8], TILT), dot = (a, y, r) => { const q = along([[12.6, 5], [11.4, 8.2], [8.6, 11.4], [4.6, 13.6], [0, 14.4]], y); return onCap(solid(ball(1, 14, 10), 0xfff3e0, [Math.sin(a) * q, y, Math.cos(a) * q], toward(UP, [Math.sin(a) * q, (y - 2) * 1.2, Math.cos(a) * q]), [r, r * 0.28, r])); };
  return outfit({ c, color: cream, trim: plums[2], tail: plums[1], collar: plums[2],
    body: [solid(c.band(3.5, 1.7, 0.3), plums[2]), ...[[0.1, 8, 1.5], [-0.42, 12, 1.1], [0.5, 12.6, 1.3], [-0.75, 7.6, 1.3], [0.95, 8.2, 1.4], [0.05, 16.4, 0.9], [1.7, 11, 1.5], [2.5, 7.4, 1.5], [3.2, 12, 1.6], [3.9, 7.6, 1.4], [-1.6, 11, 1.5]].map(([a, y, r]) => solid(ball(1, 16, 10), corals[1], c.on(a, y, 0), [c.lean(y), a, 0], [r, r * 1.1, 0.55]))],
    head: [HOOD(cream, 0.2), RIM(plums[2]), onCap(lined(part(cap, red))), dot(0.1, 9.4, 2.1), dot(-0.75, 7, 1.7), dot(0.85, 6.6, 1.5), dot(-0.4, 12.2, 1.3), dot(1.3, 10.4, 1.8), dot(-1.5, 10, 1.9), dot(2.3, 8, 2.1), dot(-2.4, 7.4, 1.9), dot(3.2, 11, 1.8)],
    weapon: [rod([[0, -5, 0], [0.2, 0, 0], [-0.3, 6, 0], [0.2, 12, 0]], [1.3, 1.05, 1.2, 1.7], 0xf3e6cd), solid(new THREE.TorusGeometry(1.8, 0.55, 8, 20), plums[3], [0.1, 9, 0], [Math.PI / 2, 0, 0]), solid(ball(1.5), plums[2], [0, -5.4, 0])],
    shine: [solid(lathe([[0, 11.4], [5.2, 11], [5.6, 11.8], [4.8, 14.4], [2.8, 16.4], [0, 17.2]]), teals[3], [0.2, 0, 0]), ...[[0.2, 14.4, 1.2], [-0.9, 13, 0.9], [1.1, 13.2, 0.9], [0.5, 16.3, 0.7]].map(([a, y, r]) => solid(ball(r, 10, 8), 0xf0fff6, [0.2 + Math.sin(a) * 4.5 * (y > 16 ? 0.55 : 1), y, Math.cos(a) * 4.5 * (y > 16 ? 0.55 : 1)]))], lean: [0.1, 0, -0.3],
  });
}

function ember() {
  const dark = 0x573049, c = coat(COAT, 7, 0.07), fire = [corals[2], golds[1], corals[3]];
  const wave = (long, w) => { const g = flat(long, SPIKE(w), 0.8, 16), p = g.getAttribute('position'); for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + Math.sin(-p.getY(i) * 0.75) * 0.75 * smooth(0, 4, -p.getY(i))); return g; };
  const blade = put(wave(21, 5), [0, 2.6, 0], [0, 0, Math.PI]), core = put(wave(16, 2.6), [0, 2.8, 0.45], [0, 0, Math.PI]);
  const crest = [[0, 8, 0.6, 9.5, 0, corals[2]], [-3.4, 7, 0.4, 7, 0.4, corals[2]], [3.4, 7, 0.4, 7, -0.4, corals[2]], [0, 7.6, 1.7, 6, 0, golds[2]], [-2.6, 7, 1.5, 4.4, 0.35, golds[1]], [2.6, 7, 1.5, 4.4, -0.35, golds[1]]].map(([x, y, z, long, turn, color]) => { const g = flat(long, FLAME(long * 0.62), 0.9, 14), p = g.getAttribute('position'); for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + Math.sin(-p.getY(i) * 0.7) * 0.5); return solid(g, color, [x, y - 1.4, z], [-0.35, 0, Math.PI + turn]); });
  return outfit({ c, color: dark, trim: golds[1], tail: corals[2], collar: corals[2], sleeve: dark,
    body: [solid(c.flames(3.4, 11, 13, 0.35), corals[0]), solid(c.flames(3.4, 11, 9.6, 0.65, 0.4), corals[2]), solid(c.flames(3.4, 11, 5.6, 0.95, 0.1), golds[1]), solid(star(1.7, 4, 0.5, 0.9), golds[1], c.on(0, 20.4, 0.7), [c.lean(20), 0, 0])],
    head: [HOOD(dark), RIM(golds[1])],
    weapon: [solid(new THREE.CylinderGeometry(0.8, 0.8, 5, 12), plums[0], [0, -0.4, 0]), solid(ball(1.25), golds[1], [0, -3.4, 0]), solid(new THREE.CapsuleGeometry(0.8, 6, 6, 12), golds[1], [0, 2.4, 0], [0, 0, Math.PI / 2])],
    shine: [solid(blade, corals[2]), bare(solid(core, golds[2]))], glow: { head: crest }, lean: [0.12, 0.1, -0.32],
  });
}

function frost() {
  const ice = 0xa9d6e8, deep = 0x5f9cc4, white = 0xf4f8f6, c = coat(COAT, 6, 0.04), shard = (x, y, z, r, tall, turn) => solid(crystal(r, tall), 0xd3f0f6, [x, y, z], turn);
  return outfit({ c, color: deep, trim: white, tail: ice, cuff: white, sleeve: ice, wide: 3.5,
    body: [...row(c, 21.5, 12, i => ({ shape: flat(i % 2 ? 12.6 : 9.6, t => 4.4 * (t < 0.6 ? 0.8 + t * 0.35 : (1 - t) / 0.4), 0.8), color: i % 2 ? ice : 0xcfeaf2 }), { out: 0.3 }), ...fluff(around(38, (a, i) => c.on(a, 4.4 + (i % 3) * 0.3, 0.1)), 1.75, white), ...fluff(around(15, (a) => [Math.sin(a) * 5.6, 24.6 + Math.cos(a) * -0.5, Math.cos(a) * 5 + 0.4]), 2.1, white)],
    head: [HOOD(ice, 0.8), ...fluff(around(28, (a, i) => [Math.sin(a) * (6.4 + (i % 2) * 0.5), Math.cos(a) * (6.4 + (i % 2) * 0.5) - 0.6, 4.6]), 1.6, white), shard(0, 7, 1.4, 1.5, 7.4, [-0.25, 0, 0]), ...both(s => [shard(s * 3.4, 6.4, 0.8, 1.25, 5.4, [-0.25, 0, -s * 0.3]), shard(s * 6, 4.6, 0.2, 1, 3.9, [-0.2, 0, -s * 0.65])])],
    weapon: [solid(new THREE.CylinderGeometry(0.75, 0.75, 32, 10), 0x8fa9d0, [0, 1.6, 0]), solid(new THREE.CylinderGeometry(1.3, 1, 2, 10), white, [0, 16.4, 0]), solid(new THREE.ConeGeometry(0.9, 2.4, 8), white, [0, -14.8, 0], [Math.PI, 0, 0])],
    shine: [solid(new THREE.OctahedronGeometry(1, 0), 0x8fd4ee, [0, 22.6, 0], [0, 0.6, 0], [2.3, 6.6, 1.5]), ...both(s => [solid(new THREE.OctahedronGeometry(1, 0), 0xc4eefa, [s * 2.4, 18.6, 0], [0, 0.5, -s * 0.6], [1, 3.4, 0.9])])], lean: [0, 0, -0.06],
  });
}

function moth() {
  const cream = 0xf0e2cf, c = coat(COAT, 6, 0.05), brown = 0x8b6a7a;
  const wing = (s, long, wide, turn, z, spot) => { const at = [s * 2.5, 24, z], g = t => wide * smooth(-0.15, 0.62, t) * (t < 0.62 ? 1 : Math.sqrt(Math.max(0, 1 - ((t - 0.62) / 0.38) ** 2))), edge = put(flat(long, g, 0.4, 30), [0, 0, 0], [0, 0, 0]), inner = put(flat(long * 0.88, t => g(t) * 0.8, 0.5, 30), [0, -0.6, 0.6]);
    const spots = [...[[2.4, plums[2]], [1.6, golds[2]], [0.8, plums[0]]].map(([r, color], i) => solid(ball(1, 18, 12), color, [0, -long * spot, 1.1 + i * 0.25], [0, 0, 0], [r, r, 0.4]))];
    const behind = [solid(inner.clone(), 0xe7c9d6), ...spots.map(p => p.clone())].map(p => put(p, [0, 0, 0], [0, Math.PI, 0]));
    return [solid(edge, plums[3]), solid(inner, 0xe7c9d6), ...spots, ...behind].map(p => put(p, at, [0.12, 0, turn * s])); };
  const feeler = s => { const at = [s * 2.8, 5.6, 1.6], turn = [-0.55, 0, Math.PI - s * 0.6]; return [solid(flat(12.5, t => 4.4 * Math.sin(Math.PI * Math.min(1, t * 0.88 + 0.06)), 0.5, 20), golds[2], at, turn), solid(flat(11, t => 0.9 * (1 - t * 0.7), 0.9, 10), brown, at, turn)]; };
  return outfit({ c, color: cream, trim: plums[3], wide: 3.6,
    body: [solid(c.band(3.5, 1.5, 0.3), plums[3]), ...both(s => [...wing(s, 25, 14, 1.02, -6.4, 0.52), ...wing(s, 21, 12, 0.42, -7.4, 0.56)]), ...fluff(around(13, a => [Math.sin(a) * 5.2, 24.4 - Math.cos(a) * 0.6, Math.cos(a) * 4.7 + 0.5]), 2.3, 0xfff6e8), ...fluff([[-1.8, 21.6, 6], [1.8, 21.6, 6], [0, 20, 6.7]], 2, 0xfff6e8), ...[-0.42, 0, 0.42].map((a, i) => solid(ball(1, 14, 10), i === 1 ? golds[2] : plums[3], c.on(a, 11, 0.1), [c.lean(11), a, 0], [1.3, 1.9, 0.4]))],
    head: [HOOD(0xe7c9d6, 0.35), RIM(0xfff6e8), ...both(feeler)],
    weapon: [solid(new THREE.CylinderGeometry(0.75, 0.75, 11, 10), plums[1], [0, 0, 0]), ...[-1, 1].map(s => solid(ball(1.25), golds[1], [0, s * 5.6, 0]))],
    shine: [solid(crescent(8.4, 0.42, 0.7), 0xe9ecff, [6, 0, 0], [0, Math.PI, 0])], lean: [0, -0.2, -0.25],
  });
}

function tide() {
  const sea = 0x2b8a94, c = coat([[6.6, 3.8], [6.5, 4.2], [6.2, 10], [6, 16], [5.6, 21.5], [4.6, 25], [3.2, 27], [0, 28]], 6, 0.03), foam = 0xeaf8f0;
  const tier = (top, bottom, flare, color, n, turn) => { // a skirt of waves with a rim of foam
    const r0 = along(c.points, top) - 0.2, r1 = along(c.points, bottom) + flare, shapeOf = (list, wavy) => { const g = lathe(list), p = g.getAttribute('position'); for (let i = 0; i < p.count; i++) { const y = p.getY(i), a = Math.atan2(p.getX(i), p.getZ(i)), k = wavy(y); p.setXYZ(i, p.getX(i) * (1 + 0.05 * k * Math.sin(a * n + turn)), y + k * 1.1 * Math.cos(a * n + turn), p.getZ(i) * 0.92 * (1 + 0.05 * k * Math.sin(a * n + turn)) - k * 0.8); } return g; }, k = y => smooth(top, bottom, y) || Math.max(0, Math.min(1, (top - y) / (top - bottom)));
    return [solid(shapeOf([[r0 - 0.6, bottom + 1.4], [r1 - 0.7, bottom + 0.2], [r1, bottom], [r1 - 0.2, bottom + 0.5], [(r0 + r1) / 2 - 0.25, (top + bottom) / 2], [r0, top]], k), color), solid(shapeOf([[r1 - 0.8, bottom - 0.4], [r1 + 0.35, bottom - 0.3], [r1 + 0.45, bottom + 0.7], [r1 - 0.7, bottom + 0.9]], () => 1), foam)]; };
  const fin = solid(flat(13, t => 5.4 * Math.sin(Math.PI * Math.min(1, t * 0.8 + 0.12)), 0.5), teals[3], [0, 10.4, -1.4], [1.15, Math.PI / 2, 0]);
  const shell = [...around(7, (a, i) => { const q = (i - 3) * 0.36; return solid(new THREE.CapsuleGeometry(0.62, 2.6, 4, 8), i % 2 ? 0xffe3cf : pinks[3], [Math.sin(q) * 2, 6.2 + Math.cos(q) * 2, 5.6], [0, 0, -q]); })], coral = corals[2];
  const branch = (points, r = 0.85) => [rod(points, [r, r * 0.95, r * 0.8], coral), solid(ball(r * 1.05, 10, 8), corals[3], points[points.length - 1])];
  return outfit({ c, color: sea, trim: foam, tail: teals[3], collar: teals[3], sleeve: sea,
    body: [...tier(11.5, 4.4, 2.1, 0x226f86, 7, 0), ...tier(17, 9.8, 1.5, sea, 7, 1.4), ...tier(22.4, 15.4, 1.1, 0x46a9a6, 6, 0.6), ...[-0.5, 0, 0.5].map(a => solid(ball(0.95), 0xfff6e8, [Math.sin(a) * 6.2, 22.4 + Math.abs(a), Math.cos(a) * 6.6]))],
    head: [HOOD(sea, 0.7), RIM(foam), ...shell],
    weapon: [rod([[0, -14.6, 0], [0.3, -4, 0], [-0.3, 6, 0], [0, 15, 0]], [0.9, 0.9, 0.95, 1.1], corals[1]), ...branch([[0, 14, 0], [0.2, 19, 0], [0, 25, 0]], 1), ...both(s => branch([[0, 14.4, 0], [s * 4, 16.4, 0], [s * 4.3, 22.6, 0]])), ...both(s => branch([[s * 4.1, 18.4, 0], [s * 5.4, 19.4, 0.3], [s * 6.2, 20.8, 0.4]], 0.55))],
    shine: [solid(ball(1.7), 0xf4fbff, [0, 14.6, 1.1])], lean: [0, -0.1, -0.07],
  });
}

function crow() {
  const night = 0x39406f, mid = 0x4a5590, c = coat(COAT, 5, 0.03), tones = [night, mid, 0x424b80];
  const blade = (() => { const s = new THREE.Shape(); s.moveTo(1.4, 1.6); s.quadraticCurveTo(-7, 5.6, -15.5, -3.6); s.quadraticCurveTo(-8, 0.8, 1.4, -1.8); return new THREE.ExtrudeGeometry(s, { depth: 0.5, bevelEnabled: true, bevelSize: 0.25, bevelThickness: 0.3, bevelSegments: 1, curveSegments: 20 }).translate(0, 0, -0.25); })();
  return outfit({ c, color: 0x2c3158, trim: violets[2], sleeve: night, cuff: violets[1], wide: 3.5,
    body: [...row(c, 11, 14, i => ({ shape: flat(9, FEATHER(3.8), 0.6), color: tones[i % 3], dy: (i % 2) * 0.7 })), ...row(c, 16.4, 13, i => ({ shape: flat(8.6, FEATHER(3.8), 0.6), color: tones[(i + 1) % 3], dy: (i % 2) * 0.6 }), { shift: 0.5 }), ...row(c, 21.4, 11, i => ({ shape: flat(8, FEATHER(3.8), 0.6), color: tones[(i + 2) % 3] })), ...row(c, 25.6, 11, i => ({ shape: flat(5.4, FEATHER(3.4), 0.6), color: i % 2 ? violets[1] : violets[2] }), { shift: 0.5, out: 1.2, lift: 0.55 })],
    head: [HOOD(night, 0.9), RIM(night), solid(new THREE.ConeGeometry(2.3, 6, 24), golds[1], [0, 6.8, 7.6], [Math.PI / 2 + 0.2, 0, 0], [1, 1, 0.75]), ...both(s => [solid(ball(1, 14, 10), golds[2], [s * 4.2, 7, 3], [0, s * 0.6, 0], [1.25, 1.25, 0.9]), bare(part(put(ball(0.62, 10, 8), [s * 4.55, 7.2, 3.8]), 0x1d1830))]), ...[-0.5, 0, 0.5].map(a => solid(flat(6, FEATHER(2.4), 0.5), a ? mid : violets[1], [a * 4, 7.4, -1], [-0.7, 0, Math.PI - a]))],
    weapon: [rod([[0.6, -14.4, 0], [-0.4, -4, 0], [0.4, 8, 0], [0, 19.4, 0]], [0.85, 0.95, 0.9, 0.95], plums[0]), solid(new THREE.CylinderGeometry(1.45, 1.45, 3.4, 12), violets[2], [0, 18.6, 0]), solid(blade, 0xd5dcf0, [-0.6, 19, 0], [0, Math.PI, 0]), ...[-0.5, 0.1].map((a, i) => solid(flat(5.4 - i, FEATHER(1.9), 0.4), i ? violets[1] : mid, [-1.2, 17.4, 0.5], [0, 0, -0.45 - a]))], lean: [0, -0.2, -0.02],
  });
}

function sun() {
  const white = 0xf6ead0, c = coat(COAT, 7, 0.06), gold = golds[1];
  const ray = (a, i, r, z) => solid(flat(i % 2 ? 4.4 : 6.6, SPIKE(i % 2 ? 2 : 2.8), 0.7), i % 2 ? corals[3] : gold, [Math.sin(a) * r, 2.5 + Math.cos(a) * r, z], [0, 0, Math.PI - a]);
  const panel = Array.from({ length: 1 }, () => { const g = flat(16.2, t => 5 + t * 3.3, 0.3, 12), p = g.getAttribute('position'); for (let i = 0; i < p.count; i++) { const y = 22 + p.getY(i), x = p.getX(i), a = x / along(c.points, y), q = c.on(a, y, 0.8 + (i % 4 === 3 ? -0.9 : 0)); p.setXYZ(i, ...q); } return solid(g, corals[2]); });
  return outfit({ c, color: white, trim: gold, tail: corals[2], collar: corals[2],
    body: [solid(c.band(3.5, 2, 0.35), gold), ...panel, solid(star(2.6, 8, 0.55), golds[2], c.on(0, 13.4, 1.4), [c.lean(13), 0, 0]), solid(ball(1, 16, 10), corals[3], c.on(0, 13.4, 1.6), [c.lean(13), 0, 0], [1.1, 1.1, 0.5])],
    head: [HOOD(white, 0.35), RIM(gold), solid(new THREE.TorusGeometry(10.4, 0.8, 10, 48), gold, [0, 2.5, -3.6]), ...around(16, (a, i) => ray(a, i, 10.8, -3.6))],
    weapon: [solid(new THREE.CylinderGeometry(0.85, 0.85, 22, 12), woods[0], [0, 2, 0]), solid(ball(1.4), gold, [0, -9.4, 0]), solid(new THREE.CylinderGeometry(1.5, 1.2, 2, 14), gold, [0, 10.6, 0]), solid(new THREE.TorusGeometry(4.3, 0.7, 10, 32), gold, [0, 15.6, 0]), ...around(10, (a, i) => solid(new THREE.ConeGeometry(1, 3, 8), gold, [Math.sin(a) * 5.9, 15.6 + Math.cos(a) * 5.9, 0], [0, 0, -a]))],
    shine: [solid(ball(3.4, 20, 16), golds[2], [0, 15.6, 0])], lean: [0, 0, -0.2],
  });
}

// Warriors: metal over the same wide coats.
const STEEL = [0x6f7ba0, 0x9aa8c6, 0xc6d1e2, 0xe9eff6], IRON = [0x3d3f5c, 0x575b7d, 0x7d83a4], BRONZE = [0x8f5a35, 0xc48a45, 0xe6b665];
const PLATE = (w, end = 1.12, round = 0.12) => t => w * (1 + (end - 1) * t) * (t < 1 - round ? 1 : 0.55 + 0.45 * Math.sqrt(Math.max(0, 1 - ((t - 1 + round) / round) ** 2)));
/** A round helmet, open for the face, with a ridge over the top. */
const helm = (color, edge, ridge = edge) => [HOOD(color, 0.12), solid(new THREE.TorusGeometry(6.4, 1.35, 10, 40), edge, [0, -0.6, 4.5]), solid(new THREE.TorusGeometry(8.4, 0.75, 8, 30, Math.PI * 0.7), ridge, [0, 0.2, -0.6], [0, Math.PI / 2, 0.35])];
/** Plates that lie over each other on a shoulder. */
const shoulder = (s, color, edge, size = 1) => [[0.3, -0.4, 1.12], [-0.5, 2, 0.98], [-1.2, 4.1, 0.8]].flatMap(([x, y, k]) => { const dome = new THREE.SphereGeometry(1, 26, 10, 0, TAU, 0, Math.PI * 0.5), rim = new THREE.TorusGeometry(1, 0.09, 8, 30), at = [s * (6.6 + x), 19.8 + y, 0.7], turn = [0, 0, -s * 0.42], q = size * k * 0.84; return [put(solid(dome, color, [0, 0, 0], [0, 0, 0], [5.1 * q, 4.4 * q, 5.4 * q]), at, turn), put(solid(rim, edge, [0, 0, 0], [Math.PI / 2, 0, 0], [5.1 * q, 5.4 * q, 5]), at, turn)]; });
/** A wide metal collar that rests on the shoulders, so that nothing under it shows. */
const mantle = (color, edge) => [solid(lathe([[8.2, 18.6], [8.5, 18.9], [7.6, 21.6], [6.4, 24], [5.6, 25.6], [4.6, 26]]).scale(0.78, 1, 0.9), color, [0, 0, 0.4]), solid(new THREE.TorusGeometry(8.35, 0.5, 8, 44), edge, [0, 18.8, 0.4], [Math.PI / 2, 0, 0], [0.78, 0.9, 1])];
/** A blade standing up from its foot. bend: how far its tip leans to one side. */
const blade = (long, w, thick = 1, bend = 0, point = 0.16) => { const g = flat(long, t => w * (t < 1 - point ? 1 : (1 - t) / point), thick, 24), p = g.getAttribute('position'); for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + bend * (p.getY(i) / long) ** 2); return put(g, [0, 0, 0], [0, 0, Math.PI]); };

function knight() {
  const red = 0xb8433f, c = coat(COAT, 7, 0.06), [low, mid, high, light] = STEEL;
  const kite = w => flat(w * 1.45, t => w * (t < 0.36 ? 0.94 + t * 0.17 : Math.sqrt(Math.max(0, 1 - ((t - 0.36) / 0.64) ** 2)) ** 1.1), 1.6, 26), hang = [-4.9, 0.6, 7.6], turn = [-0.12, -0.28, 0.04];
  return outfit({ c, color: red, trim: golds[1], sleeve: mid, cuff: high, glove: low, wide: 3.5, free: [-3.4, -8.2, 4.6],
    body: [solid(c.band(3.5, 1.8, 0.35), golds[1]), ...row(c, 13.6, 11, () => ({ shape: flat(7.6, PLATE(4.4, 1.2), 0.8), color: mid }), { out: 0.5, shift: 0.5 }), ...row(c, 18.6, 11, () => ({ shape: flat(7, PLATE(4.3, 1.2), 0.8), color: high }), { out: 0.6 }), ...mantle(high, golds[1]), ...both(s => shoulder(s, high, golds[1]))],
    head: [...helm(high, mid, golds[1]), ...[[0, 9.4, 5.2, 0.5], [0, 10.8, 2, 0.1], [0, 11, -1.8, -0.4], [0, 9.8, -5.4, -0.9], [0, 7, -8.6, -1.35], [0, 3.4, -10.4, -1.7]].map(([x, y, z, a], i) => solid(ball(1, 14, 10), i % 2 ? corals[2] : corals[1], [x, y, z], [a, 0, 0], [1.6, 2.7, 2.9])), ...both(s => solid(ball(0.8, 12, 8), golds[1], [s * 7.5, 0, 3]))],
    weapon: [solid(blade(22, 3.2, 0.9), light, [0, 3.2, 0]), solid(blade(15, 0.9, 1.15), high, [0, 3.2, 0]), solid(new THREE.CapsuleGeometry(0.85, 8, 6, 12), golds[1], [0, 2.7, 0], [0, 0, Math.PI / 2]), solid(new THREE.CylinderGeometry(0.75, 0.75, 5, 12), woods[0], [0, -0.4, 0]), solid(ball(1.35), golds[1], [0, -3.6, 0])], lean: [0.1, -0.15, -0.26],
    offhand: [solid(kite(11.8), golds[1], hang, turn), solid(kite(10), red, [hang[0], hang[1] - 1, hang[2] + 0.55], turn), solid(star(3, 4, 0.36, 0.9), golds[2], [hang[0] - 0.55, hang[1] - 7.4, hang[2] + 2.9], turn)],
  });
}

function valkyrie() {
  const c = coat(COAT, 6, 0.035), [low, mid, high] = BRONZE, cream = 0xf6ead0, blue = 0x35608f;
  const wing = s => [0, 1, 2, 3].map(i => solid(flat(13.5 - i * 2.4, FEATHER(3.4), 0.6), i % 2 ? 0xe3d3b4 : cream, [s * 7.6, 1.6 - i * 1.3, 0.8 - i * 0.3], [-0.55, 0, Math.PI - s * (0.32 + i * 0.3)]));
  const axe = s => { const h = new THREE.Shape(); h.moveTo(0, 1.7); h.quadraticCurveTo(3, 2.2, 5.2, 5.6); h.quadraticCurveTo(8.2, 0, 5.2, -5.6); h.quadraticCurveTo(3, -2.2, 0, -1.7); const edge = new THREE.Shape(); edge.moveTo(5.2, 5.6); edge.quadraticCurveTo(8.2, 0, 5.2, -5.6); edge.quadraticCurveTo(6.6, 0, 5.2, 5.6);
    const cut = (shape, d) => new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false, curveSegments: 20 }).translate(0, 0, -d / 2), at = [s * 0.5, 14.6, 0], turn = [0, s > 0 ? 0 : Math.PI, 0]; return [solid(cut(h, 0.9), high, at, turn), solid(cut(edge, 1.2), 0xf3f0e6, at, turn)]; };
  return outfit({ c, color: low, trim: cream, sleeve: blue, cuff: high, glove: low, wide: 3.5,
    body: [...[7.2, 10.2, 13.2, 16.2, 19.2, 22].flatMap((y, k) => row(c, y, 17 - k, i => ({ shape: flat(4.6, FEATHER(3.35), 0.7, 8), color: (i + k) % 5 === 0 ? high : k % 2 ? mid : mixed(mid, high, 0.4) }), { shift: (k % 2) / 2, out: 0.3, lift: 0.16 })), solid(c.band(3.4, 1.2, 0.4), blue), ...mantle(high, cream).map(p => p), ...both(s => shoulder(s, high, cream, 0.92)), solid(new THREE.OctahedronGeometry(1.5), teals[3], [0, 21.4, 8.2], [0, 0, 0], [1, 1.3, 0.6])],
    head: [...helm(high, mid, cream), ...both(wing), solid(new THREE.OctahedronGeometry(1.5), teals[3], [0, 6.6, 6.6], [-0.4, 0, 0], [0.9, 1.3, 0.6])],
    weapon: [solid(new THREE.CylinderGeometry(0.85, 0.85, 34, 12), woods[1], [0, 2.4, 0]), ...both(axe), solid(new THREE.CylinderGeometry(1.35, 1.35, 4.4, 12), low, [0, 14.6, 0]), solid(new THREE.ConeGeometry(1.1, 4, 10), high, [0, 20.6, 0]), solid(ball(1.2), high, [0, -14.6, 0])], lean: [0, -0.1, -0.08],
  });
}

function crescentGuard() {
  const c = coat(COAT, 5, 0.025), navy = 0x2f3a66, cord = 0xc8483f, silver = STEEL[2];
  const guard = (r, y) => solid(new THREE.LatheGeometry([[r - 0.4, y], [r + 2.2, y - 2.6], [r + 2.4, y - 2.1], [r, y + 0.5], [r - 0.4, y]].map(p => new THREE.Vector2(...p)), 40, 1.15, TAU - 2.3), y > -2 ? navy : IRON[1]);
  return outfit({ c, color: 0x232a4a, trim: cord, sleeve: 0x44507f, cuff: cord, glove: IRON[0], wide: 3.6,
    body: [...[[9.4, 13], [13.8, 12], [18.2, 11], [22.4, 10]].flatMap(([y, n], k) => [...row(c, y, n, () => ({ shape: flat(5.6, PLATE(3.7, 1.1), 0.7, 8), color: k % 2 ? IRON[1] : navy }), { shift: (k % 2) / 2, out: 0.5, lift: 0.12 }), solid(c.band(y - 1.4, 0.8, 1.55), cord)]), solid(c.band(3.4, 1.3, 0.3), cord),
      ...both(s => [solid(flat(10, PLATE(9, 1.06, 0.06), 0.7, 14), navy), ...[-1, -3.8, -6.6].map(y => solid(new THREE.CapsuleGeometry(0.42, 7.6, 4, 8), cord, [0, y, 0.45], [0, 0, Math.PI / 2])), ...[-2.4, -5.2, -8].map(y => solid(new THREE.BoxGeometry(8.4, 1.5, 0.5), IRON[1], [0, y, 0.45]))].map(p => put(p, [s * 7.6, 24, 1.2], [-0.42, s * 1.45, 0]))), solid(new THREE.TorusGeometry(4.6, 1.5, 12, 32), cord, [0, 25.4, 0.4], [Math.PI / 2 - 0.12, 0, 0])],
    head: [guard(8, 0.5), guard(8.8, -2.6), HOOD(navy, 0.1), solid(new THREE.TorusGeometry(6.4, 1.3, 10, 40), cord, [0, -0.6, 4.5]), rod([[0, 5.6, 1], [0, 6.6, 3], [0, 6.2, 4.6]], [1, 1, 1], golds[1]), solid(lathe([[0, 0], [1.7, 0], [1.2, 0.9], [0, 1.4]], 20), golds[1], [0, 8, -1]), ...around(8, a => solid(ball(0.45, 8, 6), golds[1], [Math.sin(a) * 6, 6, Math.cos(a) * 5.4 - 0.8]))],
    glow: { head: [solid(crescent(6, 0.34, 0.5), golds[2], [0, 11, 4.4], [-0.32, 0, Math.PI / 2])] },
    weapon: [solid(blade(25, 1.9, 0.7, 3.2, 0.1), STEEL[3], [0, 3.4, 0]), solid(new THREE.CylinderGeometry(1.9, 1.9, 0.6, 20), golds[1], [0, 3, 0]), solid(new THREE.CylinderGeometry(0.75, 0.8, 7.4, 12), 0x232a4a, [0, -0.8, 0]), ...[-3, -1.4, 1.4].map(y => solid(new THREE.TorusGeometry(0.8, 0.22, 6, 16), cord, [0, y, 0], [Math.PI / 2, 0, 0])), solid(ball(0.95), golds[1], [0, -4.5, 0])], lean: [0.1, 0, -0.34],
  });
}

function briar() {
  const c = coat(COAT, 7, 0.05), [dark, iron_, light] = IRON, wine = 0x6d2347, vine = leaves[1];
  const rose = (x, y, z, r, turn = [0, 0, 0]) => [...around(5, a => solid(ball(1, 12, 8), roses[2], [Math.sin(a) * r * 0.62, Math.cos(a) * r * 0.62, 0], [0, 0, 0], [r * 0.62, r * 0.62, r * 0.42])), ...around(3, a => solid(ball(1, 10, 8), roses[3], [Math.sin(a + 0.5) * r * 0.27, Math.cos(a + 0.5) * r * 0.27, r * 0.3], [0, 0, 0], [r * 0.38, r * 0.38, r * 0.3])), solid(ball(r * 0.2, 8, 6), roses[1], [0, 0, r * 0.62]), solid(flat(r * 1.9, LEAF(r * 1.1), 0.4), leaves[2], [r * 0.6, -r * 0.4, -0.2], [0, 0, 0.9]), solid(flat(r * 1.7, LEAF(r), 0.4), leaves[1], [-r * 0.6, -r * 0.3, -0.2], [0, 0, -0.9])].map(p => put(p, [x, y, z], turn));
  const spike = (at, way, size = 1, color = light) => solid(new THREE.ConeGeometry(0.75 * size, 3.2 * size, 8), color, at, toward(UP, way));
  // A briar that winds up around the coat, with thorns.
  const wind = t => c.on(0.6 + t * 7.4, 6 + t * 13, 1.5), steps = Array.from({ length: 23 }, (_, i) => wind(i / 22)), curve = new THREE.CatmullRomCurve3(steps.map(p => new THREE.Vector3(...p)));
  const cane = new THREE.TubeGeometry(curve, 110, 0.55, 8); const thorns = Array.from({ length: 24 }, (_, i) => { const t = (i + 0.5) / 24, p = curve.getPoint(t), a = Math.atan2(p.x, p.z); return solid(new THREE.ConeGeometry(0.42, 1.7, 6), vine, [p.x + Math.sin(a) * 0.8, p.y + 0.3, p.z + Math.cos(a) * 0.8], toward(UP, [Math.sin(a), 0.5, Math.cos(a)])); });
  const ballAt = [8.4, 3.4, 0], links = new THREE.CatmullRomCurve3([[0, 11.6, 0], [2.4, 13.4, 0], [5.6, 12.4, 0], [7.8, 9.4, 0], [8.4, 6.6, 0]].map(p => new THREE.Vector3(...p)));
  return outfit({ c, color: wine, trim: light, sleeve: dark, cuff: light, glove: dark, wide: 3.5,
    body: [solid(c.band(3.4, 1.5, 0.35), dark), ...row(c, 12.6, 10, i => ({ shape: flat(8.4, t => 4.8 * (t < 0.55 ? 1 + t * 0.15 : 1.08 * (1 - t) / 0.45), 0.9), color: i % 2 ? iron_ : mixed(dark, iron_, 0.5) }), { out: 0.4 }), solid(c.band(11.8, 1.2, 0.8), light), solid(cane, vine), ...thorns, ...mantle(iron_, light), ...both(s => [...shoulder(s, iron_, light), spike([s * 9.6, 23.2, 0.7], [s * 0.8, 1, 0], 1.15), spike([s * 7, 25.4, 0.7], [s * 0.35, 1, 0], 1)]), ...rose(3.6, 20.6, 8.2, 2.5, [-0.3, 0.3, 0])],
    head: [...helm(iron_, light, light), ...[-2, -1, 0, 1, 2].map(i => spike([Math.sin(i * 0.4) * 7.6, Math.cos(i * 0.4) * 7.6 + 0.6, 2.4], [Math.sin(i * 0.4), Math.cos(i * 0.4) * 1.1, 0.1], i ? 1.15 : 1.5)), ...rose(-6, 4.6, 5.8, 2.1, [-0.2, -0.3, 0]), ...rose(-7.6, 1, 4.8, 1.4, [-0.1, -0.6, 0])],
    weapon: [solid(new THREE.CylinderGeometry(0.8, 0.9, 15, 12), woods[0], [0, 3.6, 0]), solid(new THREE.CylinderGeometry(1.2, 1.2, 1.8, 12), light, [0, 11, 0]), solid(ball(1.2), light, [0, -4.2, 0]), ...Array.from({ length: 8 }, (_, i) => { const p = links.getPoint((i + 0.5) / 8), way = links.getTangent((i + 0.5) / 8); return solid(new THREE.TorusGeometry(0.85, 0.27, 6, 14), light, [p.x, p.y, p.z], [i % 2 ? Math.PI / 2 : 0, 0, Math.atan2(way.y, way.x)], [1.2, 0.8, 1]); }), solid(ball(3.1, 20, 16), iron_, ballAt), ...[[1, 0, 0], [-1, 0, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1], [0.7, 0.7, 0.3], [-0.7, 0.7, 0.3], [0.7, -0.7, 0.4], [-0.7, -0.7, 0.4], [0.5, 0.2, 0.9], [-0.5, 0.2, 0.9]].map(v => { const n = new THREE.Vector3(...v).normalize(); return spike([ballAt[0] + n.x * 3.9, ballAt[1] + n.y * 3.9, n.z * 3.9], [n.x, n.y, n.z], 0.85, roses[2]); })], lean: [0.05, -0.1, -0.12],
  });
}

export const OUTFITS = { forest, wizard, mushroom, ember, frost, moth, tide, crow, sun, knight, valkyrie, crescent: crescentGuard, briar };

/** For the looks in styles.js. */
export const KIT = { TAU, UP, AHEAD, toward, solid, rod, coat, COAT, flat, LEAF, FEATHER, SPIKE, row, star, crescent, around, outfit, blade, fluff, HOOD, RIM, FLAME, PLATE, helm, shoulder, mantle };
