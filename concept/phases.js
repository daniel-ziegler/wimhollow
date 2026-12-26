// Three phases of the same armor for eight outfits. The middle one is the outfit in library.js; here are the simpler one before it (p1_<name>) and the grander one after it (p3_<name>).
// Phase 1 keeps the colors and one sign of what it will become. Phase 3 adds layers, shoulders, something on the back, and light.
import * as THREE from 'three';
import { COLORS } from '../src/client/view/palette';
import { crystal, part, put } from '../src/client/view/shapes';
import { TOOLS } from './designs.js';
import { KIT } from './outfits.js';
import { HEADS } from './styles.js';
import LOOKS from './library.json';

const { ball, lathe, mixed, both } = TOOLS, { TAU, UP, toward, solid, rod, coat, COAT, flat, LEAF, FEATHER, SPIKE, FLAME, row, star, crescent, around, outfit, fluff, HOOD, RIM, helm, shoulder, mantle } = KIT, { patch, round, ringY } = HEADS;
const BLACK = 0x2c2a30, BONE = 0xd9ccb0, UMBER = 0x46362f, STEEL = 0xbfc3c8, BROWN = 0x6b4f3d;
const pole = (from, to, color, r = 0.8) => solid(new THREE.CylinderGeometry(r, r, to - from, 12), color, [0, (from + to) / 2, 0]);
const knob = (y, color, r = 1.2) => solid(ball(r), color, [0, y, 0]);
const guard = (y, wide, color, r = 0.75) => solid(new THREE.CapsuleGeometry(r, wide, 6, 12), color, [0, y, 0], [0, 0, Math.PI / 2]);
const fur = (n, r, y, wide, color) => fluff(around(n, a => [Math.sin(a) * wide, y - Math.cos(a) * 0.5, Math.cos(a) * wide * 0.9 + 0.4]), r, color);
const belt = (c, y, color, tall = 1.5) => solid(c.band(y, tall, 0.6), color);
/** A cloak on the back, wider than the coat, whose hem has `n` points. */
const WIDER = coat(COAT.map(([r, y]) => [y < 27 ? r + 1.3 : r, y]), 5, 0.05);
const cape = (color, { to = 4, n = 5, deep = 2.4, half = 1.25, top = 25.4 } = {}) => solid(patch(WIDER, Math.PI - half, Math.PI + half, top, q => to + deep * Math.abs(Math.sin(q * Math.PI * n)), 1.3, { rows: 18, cols: n * 12 }), color);
/** Things that stand up from a shoulder and lean out. */
const onShoulder = (s, list) => list.map(([shape, color, x, y, lean, z = 0.4]) => solid(shape, color, [s * x, y, z], [0, 0, -s * lean]));
const up = shape => put(shape, [0, 0, 0], [0, 0, Math.PI]);
/** A tongue of fire that stands up and waves. */
const lick = (long, w) => { const g = flat(long, SPIKE(w), 0.8, 16), p = g.getAttribute('position'); for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + Math.sin(-p.getY(i) * 0.6) * 0.6 * Math.min(1, -p.getY(i) / 5)); return up(g); };
const limb = (s, k, color) => rod([[0, 0, 0], [2.6 * k, s * 5 * k, 0], [0.8 * k, s * 10.5 * k, 0], [-4.4 * k, s * 14.4 * k, 0]], [1.05, 1, 0.8, 0.4], color);
const mothWing = (long, wide) => flat(long, t => wide * Math.min(1, 0.12 + t * 1.5) * (t < 0.62 ? 1 : Math.sqrt(Math.max(0, 1 - ((t - 0.62) / 0.38) ** 2))), 0.5, 30);
const feeler = (long, wide) => flat(long, t => wide * Math.sin(Math.PI * Math.min(1, t * 0.88 + 0.06)), 0.6, 20);
const shroomCap = (k, tall = 1) => lathe([[0, 3], [10.6, 3.4], [12.4, 3.8], [12.6, 5], [11.4, 8.2], [8.6, 11.4], [4.6, 13.6], [0, 14.4]].map(([r, y]) => [r * k, 3 + (y - 3) * k * tall]));
/** A small mushroom, with its foot at 0. */
const shroom = (k, stem, cap) => [solid(new THREE.CylinderGeometry(0.8 * k, 1.1 * k, 4 * k, 12), stem, [0, 2 * k, 0]), solid(lathe([[0, 0], [3, -0.3], [3.3, 0.4], [2.6, 2], [1.4, 3], [0, 3.3]].map(([r, y]) => [r * k, y * k])), cap, [0, 3.4 * k, 0])];
const shell = (r, color, ridge) => [solid(new THREE.SphereGeometry(1, 28, 12, 0, TAU, 0, Math.PI / 2), color, [0, 0, 0], [0, 0, 0], [r, r * 0.8, r * 1.05]), ...[-0.9, -0.45, 0, 0.45, 0.9].map(a => put(solid(new THREE.TorusGeometry(1, 0.05, 6, 24, Math.PI), ridge, [0, 0, 0], [0, Math.PI / 2, 0], [r * 1.05, r * 0.82, r]), [0, 0, 0], [0, a, 0]))];
const place = (parts, at, turn = [0, 0, 0]) => parts.map(p => put(p, at, turn));

const make = {
  forest: [([moss, olive, bark]) => {
    const c = coat(COAT, 5, 0.04);
    return outfit({ c, color: moss, trim: bark, wide: 3.4, boots: UMBER, body: [solid(c.band(3.5, 1.5, 0.3), bark), ...row(c, 25, 7, () => ({ shape: flat(4.6, LEAF(4.6), 0.7), color: olive }), { shift: 0.5, out: 0.9, lift: 0.4 })],
      head: [HOOD(moss), RIM(bark), ...both(s => rod([[s * 4, 5.6, -1], [s * 5.6, 8.6, -1.6]], [0.9, 0.5], bark))],
      weapon: [limb(1, 0.74, bark), limb(-1, 0.74, bark), solid(new THREE.CylinderGeometry(0.14, 0.14, 21.2, 6), BONE, [-3.2, 0, 0])], lean: [0, Math.PI - 0.2, 0.1] });
  }, ([moss, olive, bark]) => {
    const c = coat(COAT, 5, 0.04), light = 0xc9d68e, bright = mixed(olive, 0xa9b56a, 0.5), leaf = (x, y, z, turn, long = 4.4, color = olive) => solid(flat(long, LEAF(long * 0.6), 0.5), color, [x, y, z], turn), tips = [[7.6, 17.4, -2.4], [12.4, 14.6, -1.4], [10.4, 9, -0.6], [3.6, 14.6, -2.2]];
    const antler = s => [rod([[s * 3.8, 5.6, -1], [s * 6.8, 9, -2.2], [s * 8.4, 13.4, -2.6], [s * 7.6, 18, -2.2]], [1.2, 1.05, 0.8, 0.35], bark), rod([[s * 7, 9.4, -2.2], [s * 10.6, 11.4, -1.8], [s * 12.6, 15, -1.2]], [0.85, 0.7, 0.3], bark), rod([[s * 5.6, 7.6, -1.6], [s * 8.4, 7.6, -0.8], [s * 10.6, 9.4, -0.4]], [0.75, 0.6, 0.3], bark), rod([[s * 7.8, 11.6, -2.4], [s * 5.2, 13, -2.4], [s * 3.6, 15.2, -2]], [0.7, 0.5, 0.3], bark), leaf(s * 8.2, 12.6, -1.4, [0, 0, s * 1.9], 4, bright), leaf(s * 10.2, 11.2, -1, [0, 0, s * 0.9], 3.6)];
    return outfit({ c, color: moss, trim: bark, wide: 3.6, boots: UMBER,
      body: [cape(mixed(moss, BLACK, 0.25), { to: 1.6, n: 6, deep: 2.6 }), ...row(c, 10.6, 10, i => ({ shape: flat(8.4, LEAF(6.4), 0.7), color: i % 2 ? moss : mixed(moss, BLACK, 0.18) }), { out: 0.3 }), ...row(c, 16.6, 9, i => ({ shape: flat(8.2, LEAF(6.2), 0.7), color: i % 2 ? olive : mixed(moss, olive, 0.5) }), { shift: 0.5, out: 0.5 }), ...row(c, 25.2, 9, i => ({ shape: flat(7, LEAF(5.4), 0.7), color: i % 2 ? bright : olive }), { out: 1.1, lift: 0.5 }),
        ...both(s => [[8.6, 25, 1.05, 9], [8, 26, 0.7, 8]].map(([x, y, a, long], i) => solid(flat(long, LEAF(long * 0.68), 0.9), i ? bright : olive, [s * (x - 3.4), y, 0.6], [0, s * 0.4, s * a]))), solid(c.band(3.5, 1.3, 0.35), bark)],
      head: [HOOD(moss), solid(new THREE.TorusGeometry(6.4, 1.35, 10, 40), bark, [0, -0.6, 4.5]), ...both(antler), ...[-0.9, -0.45, 0, 0.45, 0.9].map(a => leaf(Math.sin(a) * 6.6, 5 + Math.cos(a) * 1.8, 5.2, [-0.3, 0, Math.PI - a * 0.9], 4.2, a % 0.9 ? olive : bright))],
      glow: { head: both(s => tips.map(([x, y, z]) => solid(ball(0.95, 12, 8), light, [s * x, y + 0.6, z]))), body: [solid(star(2, 4, 0.4, 0.8), light, c.on(0, 20.6, 1.9), [0, 0, 0])] },
      weapon: [limb(1, 1.04, bark), limb(-1, 1.04, bark), solid(new THREE.CylinderGeometry(1.45, 1.45, 4, 12), UMBER, [0.15, 0, 0]), ...both(s => [leaf(2.2, s * 6.4, -0.8, [0, 0, s > 0 ? 2.2 : 0.9], 5.4, bright), leaf(0.6, s * 10.8, -0.8, [0, 0, s > 0 ? 2.5 : 0.6], 4.6, bright)])], shine: [solid(new THREE.CylinderGeometry(0.22, 0.22, 29.8, 6), light, [-4.5, 0, 0])], lean: [0, Math.PI - 0.2, 0.1] });
  }],
  mushroom: [([cream, red, earth]) => {
    const c = coat(COAT, 5, 0.04), on = s => put(s, [0, 2.7, -1.6], [-0.44, 0, -0.05]);
    return outfit({ c, color: cream, trim: earth, collar: earth, boots: UMBER, head: [HOOD(cream, 0.2), RIM(earth), on(solid(shroomCap(0.7), red))],
      weapon: [rod([[0, -5, 0], [0.2, 0, 0], [-0.2, 6, 0], [0.1, 10, 0]], [1, 0.9, 0.95, 1.1], cream), solid(lathe([[0, 9.6], [3, 9.4], [3.3, 10], [2.6, 11.8], [0, 13]]), red)], lean: [0.1, 0, -0.3] });
  }, ([cream, red, earth]) => {
    const c = coat(COAT, 10, 0.045), light = 0xf1dfae, deep = mixed(red, BLACK, 0.3), on = s => put(s, [0, 0, -1.8], [-0.44, 0, -0.05]), K = 1.22, spot = (a, y, q, r) => on(solid(ball(1, 14, 10), light, [Math.sin(a) * q * K, 3 + (y - 3) * K, Math.cos(a) * q * K], toward(UP, [Math.sin(a) * q, (y - 2) * 1.2, Math.cos(a) * q]), [r, r * 0.3, r]));
    const ruffle = (y, tall, out, color) => solid(patch(WIDER, -Math.PI, Math.PI, y, q => y - tall - 0.6 * Math.sin(q * TAU * 10), out, { rows: 6, cols: 120 }), color);
    return outfit({ c, color: cream, trim: earth, collar: earth, wide: 3.8, boots: UMBER,
      body: [ruffle(8.4, 4.4, 0.4, red), ruffle(12.6, 4.6, 0.1, cream), belt(c, 14, earth), ...both(s => [...place([solid(lathe([[0, -0.4], [4.8, -0.8], [5.3, 0], [4.4, 2.6], [2.4, 4.2], [0, 4.7]]), red)], [s * 7, 21.6, 0.6], [0, 0, -s * 0.5]), ...place(shroom(0.72, cream, deep), [s * 6.6, 25, -1.6], [0, 0, -s * 0.35])])],
      head: [HOOD(cream, 0.2), RIM(earth), on(solid(shroomCap(K), red)), on(solid(lathe([[13.2, 3.9], [15.5, 4], [15.7, 4.6], [13.4, 4.7], [13.2, 3.9]], 64), cream)), ...place(shroom(1.15, cream, deep), [-4.6, 13.6, -5], [-0.35, 0, 0.35]), ...place(shroom(0.85, cream, red), [3.6, 14.4, -6], [-0.4, 0, -0.2]), ...place(shroom(0.65, cream, deep), [6.8, 12, -4], [-0.2, 0, -0.55])],
      glow: { head: [spot(0.15, 9, 10.7, 2.6), spot(-0.95, 7.4, 11.7, 2.2), spot(1.3, 8, 11.4, 2.3), spot(2.7, 9, 10.7, 2.6), spot(-2.4, 8.4, 11.2, 2.3), spot(0.75, 6, 12.2, 1.3), spot(-0.4, 5.8, 12.3, 1.2)], body: both(s => put(solid(ball(1, 12, 8), light), [s * 9.4, 24, 3.2], [0, 0, -s * 0.8], [1.2, 0.4, 1.2])) },
      weapon: [rod([[0.3, -14, 0], [-0.4, -5, 0], [0.3, 4, 0], [-0.2, 13, 0]], [1, 1.1, 1.15, 1.6], cream), rod([[0, 7, 0], [2.6, 8.6, 0.4], [3.6, 11.6, 0.6]], [0.7, 0.6, 0.6], cream), solid(lathe([[0, 11.2], [2.4, 11], [2.6, 11.6], [1.8, 13], [0, 13.8]]), deep, [3.6, 0, 0.6]), solid(lathe([[0, 12.4], [6.6, 11.8], [7, 12.8], [6, 16], [3.4, 18.6], [0, 19.6]]), red)],
      shine: [[0.1, 16, 5.9, 1.5], [-1.1, 14.4, 6.6, 1.2], [1.2, 15, 6.3, 1.3], [0.5, 18.2, 4, 0.9]].map(([a, y, q, r]) => solid(ball(1, 12, 8), light, [Math.sin(a) * q, y, Math.cos(a) * q], [0, 0, 0], [r, r, r * 0.6])), lean: [0.06, 0, -0.14] });
  }],
  ember: [([coal, rust, fire]) => {
    const c = coat(COAT, 6, 0.05);
    return outfit({ c, color: coal, trim: rust, collar: rust, boots: BLACK, body: [solid(c.band(3.5, 1.8, 0.3), rust)], head: [HOOD(coal), RIM(rust)], glow: { head: [solid(flat(5, FLAME(3.2), 0.9, 14), fire, [0, 6.8, 0.8], [-0.35, 0, Math.PI])] },
      weapon: [pole(-2.6, 2.2, BLACK), guard(2.2, 3, coal)], shine: [solid(lick(11, 3.4), fire, [0, 2.4, 0])], lean: [0.12, 0.1, -0.32] });
  }, ([coal, rust, fire]) => {
    const c = coat(COAT, 6, 0.05), gold = 0xe3a45a, tongue = (long, w = 0.6) => flat(long, FLAME(long * w), 0.9, 14);
    return outfit({ c, color: coal, trim: rust, collar: rust, wide: 3.7, boots: BLACK,
      body: [cape(mixed(coal, rust, 0.45), { to: 0.8, n: 5, deep: 5 }), solid(c.flames(3.4, 9, 14.5, 0.35), rust), solid(c.flames(3.4, 9, 10, 0.7, 0.5), fire), ...both(s => shoulder(s, coal, rust, 1.05).slice(0, 2)), belt(c, 18.4, rust)],
      head: [HOOD(coal), solid(new THREE.TorusGeometry(6.4, 1.35, 10, 40), rust, [0, -0.6, 4.5])],
      glow: { head: [[0, 14, 0], [-3.4, 11, 0.32], [3.4, 11, -0.32], [-6.2, 8, 0.7], [6.2, 8, -0.7]].flatMap(([x, long, turn]) => [solid(tongue(long, 0.5), fire, [x, 6.6 - Math.abs(x) * 0.35, 0.4], [-0.35, 0, Math.PI + turn]), solid(tongue(long * 0.55, 0.5), gold, [x, 6.4 - Math.abs(x) * 0.35, 1.5], [-0.35, 0, Math.PI + turn])]),
        body: [solid(c.flames(3.4, 9, 5.4, 1.05), gold), ...both(s => onShoulder(s, [[up(tongue(8.4)), fire, 7.4, 23, 0.45], [up(tongue(6.4)), fire, 9.4, 21.6, 0.95], [up(tongue(5)), gold, 7.8, 23, 0.6, 1.6]])), solid(star(2.2, 4, 0.5, 0.9), gold, c.on(0, 19, 1.2), [c.lean(19), 0, 0]), ...[[-12, 17, 2], [12.4, 29, -2], [-10, 31, -3], [-13.4, 25, 0]].map(([x, y, z], i) => solid(new THREE.OctahedronGeometry(0.8 - i * 0.08), i % 2 ? gold : fire, [x, y, z]))] },
      weapon: [pole(-5, 2.4, BLACK, 0.95), guard(2.8, 8.6, coal, 1), ...both(s => solid(new THREE.ConeGeometry(1.2, 4, 10), rust, [s * 5.4, 4, 0], [0, 0, -s * 0.5])), knob(-5.4, rust, 1.6)], shine: [solid(lick(27, 7), fire, [0, 3, 0]), solid(lick(20, 3.4), gold, [0, 3, 0.7]), ...both(s => solid(tongue(9, 0.4), fire, [s * 2.4, 3, 0], [0, 0, Math.PI - s * 0.42]))], lean: [0.12, 0.1, -0.3] });
  }],
  frost: [([ice, snow, deep]) => {
    const c = coat(COAT, 5, 0.03);
    return outfit({ c, color: ice, trim: snow, wide: 3.5, boots: deep, body: [solid(c.band(3.5, 1.9, 0.35), snow), belt(c, 13.6, deep)], head: [HOOD(ice, 0.7), ...fluff(around(17, a => [Math.sin(a) * 6.5, Math.cos(a) * 6.5 - 0.6, 4.5]), 1.6, snow)],
      weapon: [pole(-12, 11, deep, 0.75)], shine: [solid(new THREE.OctahedronGeometry(1, 0), 0xc3d6dc, [0, 13.4, 0], [0, 0.6, 0], [1.6, 3.8, 1.1])], lean: [0, 0, -0.06] });
  }, ([ice, snow, deep]) => {
    const c = coat(COAT, 5, 0.03), light = 0xd3ecf3, shard = (long, w) => crystal(w, long), oct = (x, y, z, size, turn = [0, 0.6, 0]) => solid(new THREE.OctahedronGeometry(1, 0), light, [x, y, z], turn, size);
    return outfit({ c, color: ice, trim: snow, wide: 3.7, boots: deep,
      body: [cape(deep, { to: 1.2, n: 5, deep: 4.4 }), solid(patch(c, -0.34, 0.34, 21, 6.6, 0.5), deep), ...fur(20, 2.3, 4.8, 7.6, snow), ...fur(12, 3, 24.6, 5.8, snow), belt(c, 13.4, snow), ...both(s => solid(ball(1, 20, 14), ice, [s * 6.8, 21.4, 0.5], [0, 0, -s * 0.4], [4.6, 3.4, 4.8]))],
      head: [HOOD(ice, 0.7), ...fluff(around(17, a => [Math.sin(a) * 6.8, Math.cos(a) * 6.8 - 0.6, 4.5]), 2.15, snow)],
      glow: { head: [[0, 14, 2], [-3.4, 11, 1.7], [3.4, 11, 1.7], [-6.2, 8, 1.4], [6.2, 8, 1.4]].map(([x, long, w]) => solid(shard(long, w), light, [x, 6.8 - Math.abs(x) * 0.34, 0.4], [-0.25, 0, -x * 0.09])),
        body: [...both(s => onShoulder(s, [[shard(9, 1.7), light, 7, 22.8, 0.45], [shard(6.6, 1.4), light, 9.2, 21.6, 0.95], [shard(6, 1.2), light, 5.4, 23.4, 0.15, -2.2]])), ...around(3, a => solid(new THREE.CapsuleGeometry(0.32, 5.4, 4, 8), light, c.on(0, 17, 1.4), [c.lean(17), 0, a / 2]))] },
      weapon: [pole(-13, 17, deep, 0.85), ringY(1.5, 0.55, 15.6, snow), ringY(1.4, 0.5, -11.6, snow)], shine: [oct(0, 24, 0, [3.1, 9, 1.8]), ...both(s => oct(s * 2.9, 19, 0, [1.4, 4.6, 1.1], [0, 0, -s * 0.75])), oct(0, -14, 0, [1.4, 3.4, 1.1])], lean: [0, 0, -0.06] });
  }],
  moth: [([sand, dusk, down]) => {
    const c = coat(COAT, 5, 0.04);
    return outfit({ c, color: sand, trim: dusk, wide: 3.6, boots: UMBER, body: [solid(c.band(3.5, 1.5, 0.3), dusk), ...fur(10, 1.9, 24.4, 4.4, down)], head: [HOOD(sand, 0.35), RIM(down), ...both(s => solid(feeler(6.4, 2.4), dusk, [s * 2.8, 6, 1.6], [-0.55, 0, Math.PI - s * 0.6]))],
      weapon: [pole(-3.6, 3.6, UMBER, 0.75)], shine: [solid(crescent(5.4, 0.42, 0.7), 0xd6d5d2, [4, 0, 0], [0, Math.PI, 0])], lean: [0, -0.2, -0.25] });
  }, ([sand, dusk, down]) => {
    const c = coat(COAT, 5, 0.04), light = 0xe9e4f5, violet = mixed(dusk, 0x6a5a8c, 0.5), dark = mixed(dusk, BLACK, 0.45);
    const wing = (s, long, wide, turn, z) => { const eye = (side, r, color, k) => solid(ball(1, 20, 12), color, [0, -long * 0.62, side * k], [0, 0, 0], [r, r, 0.4]), at = [s * 2.4, 24, z], w = [0.12, 0, turn * s];
      return { solid: [solid(mothWing(long, wide), dark), ...[1, -1].map(side => solid(mothWing(long * 0.88, wide * 0.8), violet, [0, -0.4, side * 0.42])), eye(1, 3, dark, 1), eye(-1, 3, dark, 0.8)].map(p => put(p, at, w)), glow: [eye(1, 1.9, light, 1.35), eye(-1, 1.9, light, 1.1)].map(p => put(p, at, w)) }; };
    const wings = both(s => [wing(s, 32, 18, 1.32, -6.4), wing(s, 26, 15, 0.62, -7.6)]).flat(), plume = s => [rod([[s * 2.6, 5.6, 1.4], [s * 5.4, 10.6, 0.6], [s * 9.6, 14.4, 0.4]], [0.6, 0.5, 0.25], dark), ...[0.2, 0.36, 0.52, 0.68, 0.84].flatMap((t, i) => [-1, 1].map(k => solid(flat(4.6 - i * 0.55, FEATHER(1.2), 0.35), violet, [s * (2.6 + t * 7), 5.8 + t * 8.8 + Math.sin(t * 3) * 0.7, 0.9], [0, 0, Math.PI - s * (0.65 + k * 0.95)])))];
    return outfit({ c, color: sand, trim: dusk, wide: 3.8, boots: UMBER,
      body: [...wings.flatMap(w => w.solid), ...row(c, 11.4, 9, i => ({ shape: flat(8.4, FEATHER(6), 0.7), color: i % 2 ? dusk : violet }), { out: 0.4 }), ...row(c, 17, 9, () => ({ shape: flat(7.6, FEATHER(5.6), 0.7), color: sand }), { shift: 0.5, out: 0.7 }), ...fur(12, 3.2, 24.2, 5.8, down), ...both(s => fluff([[s * 7.4, 22, 0.6], [s * 8.8, 20, 0.8]], 2.6, down)).flat()],
      head: [HOOD(sand, 0.35), solid(new THREE.TorusGeometry(6.4, 1.4, 10, 40), down, [0, -0.6, 4.5]), ...both(plume)], glow: { body: wings.flatMap(w => w.glow), head: [solid(crescent(3.6, 0.4, 0.5), light, [0, 9.6, 5], [-0.3, 0, Math.PI / 2])] },
      weapon: [pole(-9, 9, UMBER, 0.85), knob(-9.4, violet, 1.5), knob(9.4, violet, 1.5)], shine: [solid(crescent(10.4, 0.42, 0.8), light, [7.2, 0, 0], [0, Math.PI, 0])], lean: [0, -0.2, -0.22] });
  }],
  tide: [([sea, shoal, foam]) => {
    const c = coat(COAT, 6, 0.04);
    return outfit({ c, color: sea, trim: foam, collar: shoal, boots: BLACK, body: [solid(round(c, q => 7 + 0.7 * Math.sin(q * TAU * 6), 3.6, 0.4), shoal)], head: [HOOD(sea, 0.7), RIM(foam)],
      weapon: [rod([[0, -12, 0], [0.3, -3, 0], [-0.2, 6, 0], [0, 12, 0]], [0.8, 0.85, 0.85, 0.9], BROWN), solid(new THREE.ConeGeometry(1.2, 6, 10), foam, [0, 14.6, 0]), rod([[0, 12.6, 0], [2, 12.8, 0], [2.4, 15, 0]], [0.6, 0.5, 0.25], foam)], lean: [0, -0.1, -0.07] });
  }, ([sea, shoal, foam]) => {
    const c = coat(COAT, 6, 0.04), light = 0xbfe6df, coral = 0xc98472, wave = (y, u) => q => y + 1.1 * Math.sin(q * TAU * 6 + u), tier = (y, u, color, out) => [solid(round(c, wave(y, u), wave(y - 5.4, u), out), color), solid(round(c, wave(y - 4.9, u), wave(y - 6.1, u), out + 0.35, 2), foam)];
    const branch = (s, k) => [rod([[s * 3.4 * k, 6.4, 0.6], [s * 5 * k, 10, 0], [s * 5.4 * k, 14, -0.4]], [0.95, 0.8, 0.45], coral), rod([[s * 4.8 * k, 9.4, 0], [s * 7.4 * k, 11, 0], [s * 8 * k, 13.4, 0]], [0.7, 0.6, 0.4], coral), rod([[s * 5 * k, 11, 0], [s * 3.2 * k, 13, 0]], [0.6, 0.4], coral)];
    return outfit({ c, color: sea, trim: foam, collar: shoal, wide: 3.8, boots: BLACK,
      body: [cape(shoal, { to: 1.4, n: 4, deep: 3 }), ...tier(10.4, 0, shoal, 0.4), ...tier(15.4, 2, mixed(sea, shoal, 0.4), 0.8), ...tier(20.4, 4, sea, 1), ...both(s => place(shell(5.4, foam, shoal), [s * 7.2, 20.6, 0.7], [0, 0, -s * 0.5]))],
      head: [HOOD(sea, 0.7), solid(new THREE.TorusGeometry(6.4, 1.4, 10, 40), foam, [0, -0.6, 4.5]), ...both(s => branch(s, 1)).flat(), ...place(shell(3, foam, shoal), [0, 7, 4.2], [0.75, 0, 0]), ...both(s => [0, 1, 2].map(i => solid(flat(8 - i * 1.6, SPIKE(3.4), 0.5), shoal, [s * 7.2, 1.4 - i * 2.2, 0], [0, s * 0.4, Math.PI - s * (1.05 + i * 0.4)])))],
      glow: { body: around(7, (a, i) => solid(ball(i ? 0.9 : 1.5, 12, 8), light, [Math.sin((i - 3) * 0.32) * 6.8, 22 - Math.cos((i - 3) * 0.5) * 1.6, Math.cos((i - 3) * 0.32) * 6.6 + 0.4])), head: [solid(ball(1.3, 14, 10), light, [0, 8.6, 6.4])] },
      weapon: [rod([[0, -15, 0], [0.3, -4, 0], [-0.3, 6, 0], [0, 15, 0]], [1, 1, 1.05, 1.3], foam), rod([[0, 16, 0], [0, 22, 0], [0, 30, 0]], [1.2, 1.1, 0.3], foam), ...both(s => [rod([[0, 14.6, 0], [s * 5.2, 16.6, 0], [s * 6.2, 21, 0], [s * 5, 27, 0]], [1.2, 1.1, 0.95, 0.3], foam), rod([[s * 5.8, 19, 0], [s * 8.2, 20.4, 0], [s * 8.6, 23, 0]], [0.7, 0.55, 0.25], foam)]), ringY(1.6, 0.6, 12, sea), ringY(1.5, 0.55, -13, sea)], shine: [solid(ball(2.2, 20, 14), light, [0, 17, 1])], lean: [0, -0.1, -0.24] });
  }],
  sun: [([linen, earth, gold]) => {
    const c = coat(COAT, 6, 0.05);
    return outfit({ c, color: linen, trim: earth, collar: earth, boots: UMBER, body: [solid(c.band(3.5, 1.6, 0.3), earth), belt(c, 13.4, earth)], head: [HOOD(linen, 0.35), RIM(earth), solid(star(2.3, 8, 0.6), gold, [0, 7, 5.4], [-0.5, 0, 0])],
      weapon: [pole(-7, 8, UMBER, 0.8)], shine: [solid(ball(2.6, 20, 16), 0xd8b469, [0, 9.8, 0])], lean: [0, 0, -0.2] });
  }, ([linen, earth, gold]) => {
    const c = coat(COAT, 6, 0.05), light = 0xf3d98f, back = -4, ray = (r, long, w) => a => solid(flat(long, SPIKE(w), 0.8), gold, [Math.sin(a) * r, 2.5 + Math.cos(a) * r, back], [0, 0, Math.PI - a]);
    return outfit({ c, color: linen, trim: gold, collar: earth, wide: 3.8, boots: UMBER,
      body: [cape(earth, { to: 1.2, n: 4, deep: 2 }), solid(c.band(3.5, 2.2, 0.35), gold), solid(c.band(6.6, 0.9, 0.35), earth), solid(patch(c, -0.36, 0.36, 21, 6, 0.6), earth), ...both(s => solid(patch(c, s * 0.36 - 0.06, s * 0.36 + 0.06, 21, 6, 0.8, { cols: 3 }), gold)), ...mantle(gold, earth), ...both(s => shoulder(s, gold, earth, 1.1)).flat()],
      head: [HOOD(linen, 0.35), solid(new THREE.TorusGeometry(6.4, 1.35, 10, 40), gold, [0, -0.6, 4.5]), solid(new THREE.TorusGeometry(11.4, 0.95, 10, 56), gold, [0, 2.5, back]), ...around(8, ray(12, 9, 4)), ...around(8, a => ray(12, 5.4, 2.6)(a + TAU / 16))],
      glow: { head: [solid(new THREE.TorusGeometry(9.6, 0.5, 8, 56), light, [0, 2.5, back + 0.3]), solid(star(2.6, 8, 0.55, 0.9), light, [0, 7.2, 5.6], [-0.5, 0, 0])], body: [solid(star(3.4, 12, 0.62, 0.9), light, c.on(0, 13.6, 1.4), [c.lean(14), 0, 0])] },
      weapon: [pole(-14, 14, UMBER, 0.95), ringY(1.6, 0.6, 11.6, gold), ringY(1.5, 0.55, -12, gold), solid(new THREE.TorusGeometry(5.8, 0.95, 10, 40), gold, [0, 20, 0]), ...around(12, a => solid(flat(a % (TAU / 6) < 0.1 ? 5 : 3.4, SPIKE(2.4), 0.8), gold, [Math.sin(a) * 6.2, 20 + Math.cos(a) * 6.2, 0], [0, 0, Math.PI - a]))], shine: [solid(ball(4.2, 24, 18), light, [0, 20, 0])], lean: [0, 0, -0.3] });
  }],
  valkyrie: [([bronze, hide, plume]) => {
    const c = coat(COAT, 5, 0.04), h = new THREE.Shape(); h.moveTo(0, 1.5); h.quadraticCurveTo(2.6, 2, 4.6, 4.4); h.quadraticCurveTo(6.6, 0, 4.6, -4.4); h.quadraticCurveTo(2.6, -2, 0, -1.5);
    return outfit({ c, color: hide, trim: bronze, glove: hide, wide: 3.5, boots: UMBER, body: [solid(c.band(3.5, 1.5, 0.3), bronze), belt(c, 13.6, bronze), ...mantle(mixed(hide, bronze, 0.4), bronze)], head: [HOOD(hide, 0.12), solid(new THREE.TorusGeometry(6.4, 1.3, 10, 40), bronze, [0, -0.6, 4.5]), ...both(s => solid(flat(7.4, FEATHER(3.2), 0.7), plume, [s * 7.4, 1.6, 0.8], [-0.55, 0, Math.PI - s * 0.45]))],
      weapon: [pole(-8, 11, UMBER, 0.8), solid(new THREE.ExtrudeGeometry(h, { depth: 0.9, bevelEnabled: false, curveSegments: 20 }).translate(0, 0, -0.45), STEEL, [0.4, 8, 0])], lean: [0, -0.1, -0.12] });
  }, ([bronze, hide, plume]) => {
    const c = coat(COAT, 5, 0.04), light = 0xf2dda6, gold = mixed(bronze, 0xd9a85a, 0.55), h = new THREE.Shape(); h.moveTo(0, 2.2); h.quadraticCurveTo(4, 3, 7.4, 8); h.quadraticCurveTo(11, 0, 7.4, -8); h.quadraticCurveTo(4, -3, 0, -2.2);
    const wing = s => [[30, 6, 2.5], [28, 6, 2.2], [25, 5.8, 1.9], [21, 5.6, 1.58], [17, 5.2, 1.25]].flatMap(([long, w, a], i) => [solid(flat(long, FEATHER(w), 0.8), i % 2 ? mixed(plume, bronze, 0.22) : plume, [s * (3 + i * 0.3), 22.6 - i * 0.9, -6.6 - i * 0.3], [0, 0, s * a]), solid(flat(long * 0.42, FEATHER(w * 0.9), 0.8), gold, [s * (3 + i * 0.3), 22.8 - i * 0.9, -5.9 - i * 0.3], [0, 0, s * a])]);
    return outfit({ c, color: hide, trim: gold, glove: hide, wide: 3.7, boots: UMBER,
      body: [...both(wing), ...row(c, 10.8, 11, i => ({ shape: flat(8, FEATHER(4.8), 0.7), color: i % 2 ? hide : mixed(hide, bronze, 0.3) }), { out: 0.4 }), ...row(c, 15, 11, () => ({ shape: flat(7.4, FEATHER(4.8), 0.7), color: mixed(hide, bronze, 0.65) }), { shift: 0.5, out: 0.6 }), ...row(c, 19.2, 10, () => ({ shape: flat(7, FEATHER(4.9), 0.7), color: gold }), { out: 0.7 }), ...mantle(gold, hide), ...both(s => shoulder(s, gold, hide, 1.16)).flat()],
      head: [...helm(gold, hide, gold), ...both(s => [0, 1, 2, 3, 4].map(i => solid(flat(19 - i * 3, FEATHER(4.6), 0.8), i % 2 ? mixed(plume, bronze, 0.2) : plume, [s * 7.6, 2.4 - i * 1.3, 0.8 - i * 0.3], [-0.55, 0, Math.PI - s * (0.26 + i * 0.32)]))), ...both(s => solid(ball(2, 18, 12), gold, [s * 7.8, 0.4, 1.4], [0, 0, 0], [0.7, 1, 1]))],
      glow: { head: [solid(new THREE.OctahedronGeometry(1, 0), light, [0, 6.8, 6.2], [-0.4, 0, 0], [1.3, 2.1, 0.9])], body: [solid(new THREE.OctahedronGeometry(1, 0), light, [0, 21.6, 7.4], [-0.3, 0, 0], [1.5, 2, 0.9])] },
      weapon: [pole(-15, 19, UMBER, 0.95), ...both(s => solid(new THREE.ExtrudeGeometry(h, { depth: 1, bevelEnabled: false, curveSegments: 20 }).translate(0, 0, -0.5), STEEL, [s * 0.6, 14, 0], [0, s > 0 ? 0 : Math.PI, 0])), ringY(1.5, 0.6, 5, gold), solid(new THREE.ConeGeometry(1.4, 5, 10), gold, [0, 21.4, 0]), ringY(1.6, 0.6, -13, gold)], shine: [solid(ball(1.9, 18, 12), light, [0, 14, 0.4])], lean: [0, -0.1, -0.34] });
  }],
};
const number = c => parseInt(c.slice(1), 16);
export const PHASED = Object.keys(make);
export const PHASES = Object.fromEntries(Object.entries(make).flatMap(([name, [first, third]]) => [[`p1_${name}`, first], [`p3_${name}`, third]].map(([id, f]) => [id, () => f(LOOKS[name].colors.map(number))])));
