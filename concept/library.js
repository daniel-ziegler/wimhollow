// The library: every design again, simpler and calmer. Each has two or three colors from library.json, a few big shapes, and hardly any small ones.
import * as THREE from 'three';
import { COLORS } from '../src/client/view/palette';
import { bare, crystal, part, put } from '../src/client/view/shapes';
import { TOOLS } from './designs.js';
import { KIT } from './outfits.js';
import { HEADS } from './styles.js';
import LOOKS from './library.json';

const { ball, lathe, mixed, both } = TOOLS, { skin } = COLORS;
const { TAU, UP, toward, solid, rod, coat, COAT, flat, LEAF, FEATHER, SPIKE, FLAME, PLATE, row, star, crescent, around, outfit, blade, fluff, HOOD, RIM, helm, shoulder, mantle } = KIT;
const { patch, round, plain, cap, lock, ringY, NECK, stripe } = HEADS;
const BLACK = 0x2c2a30, GRAY = 0x74737a, BONE = 0xd9ccb0, BROWN = 0x6b4f3d, UMBER = 0x46362f, BRASS = 0xb08f55, STEEL = 0xbfc3c8;

const pole = (from, to, color, r = 0.8) => solid(new THREE.CylinderGeometry(r, r, to - from, 12), color, [0, (from + to) / 2, 0]);
const knob = (y, color, r = 1.2) => solid(ball(r), color, [0, y, 0]);
const guard = (y, wide, color, r = 0.75) => solid(new THREE.CapsuleGeometry(r, wide, 6, 12), color, [0, y, 0], [0, 0, Math.PI / 2]);
/** Fur in a few big tufts. */
const fur = (n, r, y, wide, color) => fluff(around(n, a => [Math.sin(a) * wide, y - Math.cos(a) * 0.5, Math.cos(a) * wide * 0.9 + 0.4]), r, color);
/** Hair combed to one side over the forehead, as one soft shape. */
const swoop = (color, s = 1) => solid(ball(1, 28, 20), color, [-s * 1.6, 4.3, 4.2], [-0.5, 0, s * 0.42], [5.6, 2.2, 3]);

const make = {
  forest([moss, olive, bark]) {
    const c = coat(COAT, 5, 0.04), antler = s => rod([[s * 4, 5.6, -1], [s * 6.6, 9.4, -2], [s * 7.2, 13.6, -1.4]], [1, 0.8, 0.35], bark), twig = s => rod([[s * 6.4, 9.2, -1.9], [s * 9.4, 11.4, -1.2]], [0.65, 0.3], bark);
    const limb = s => rod([[0, 0, 0], [2.6, s * 5, 0], [0.8, s * 10.5, 0], [-4.4, s * 14.4, 0]], [1.05, 1, 0.8, 0.4], bark);
    return outfit({ c, color: moss, trim: bark, wide: 3.4, boots: UMBER,
      body: [...row(c, 13, 9, i => ({ shape: flat(9.4, LEAF(7), 0.7), color: i % 2 ? moss : mixed(moss, olive, 0.4) })), ...row(c, 25, 8, () => ({ shape: flat(6.6, LEAF(5.4), 0.7), color: olive }), { shift: 0.5, out: 0.9, lift: 0.45 })],
      head: [HOOD(moss), RIM(bark), ...both(s => [antler(s), twig(s)])],
      weapon: [limb(1), limb(-1), solid(new THREE.CylinderGeometry(1.2, 1.2, 3.6, 12), UMBER, [0.15, 0, 0]), solid(new THREE.CylinderGeometry(0.16, 0.16, 28.6, 6), BONE, [-4.3, 0, 0])], lean: [0, Math.PI - 0.2, 0.1] });
  },
  wizard([slate, ash, brass]) {
    const c = coat(COAT, 6, 0.05), hat = lathe([[0, 5.6], [11.6, 4.4], [11.9, 5], [7.4, 6.6], [6.2, 9.6], [4.2, 15], [2.4, 20], [0, 23]]), p = hat.getAttribute('position'), on = shape => put(shape, [0, -0.6, -1.8], [-0.42, 0, 0.04]);
    for (let i = 0; i < p.count; i++) { const k = Math.max(0, p.getY(i) - 11) / 12; p.setXYZ(i, p.getX(i) - k * k * 5, p.getY(i) - k * k * 2, p.getZ(i) - k * 3); }
    return outfit({ c, color: slate, trim: ash, collar: ash, boots: BLACK, body: [solid(c.band(3.5, 1.7, 0.3), ash)],
      head: [HOOD(ash, 0.25), RIM(ash), on(solid(hat, slate)), on(solid(new THREE.CylinderGeometry(6.7, 7.5, 1.8, 40), brass, [0, 7.8, 0]))],
      glow: { body: [[-0.35, 9.4, 1.5], [0.4, 13, 1.2], [2.6, 10, 1.6], [-2.4, 14, 1.3]].map(([a, y, r]) => solid(star(r), brass, c.on(a, y, 0.35), [c.lean(y), a, 0])) },
      weapon: [rod([[0.4, -14.4, 0], [-0.3, -4, 0], [0.3, 6, 0], [0, 16.6, 0]], [0.85, 1, 0.9, 1.05], BROWN)], shine: [solid(crescent(5), 0xd8c48c, [0.6, 21, 0], [0, 0, 0.6])], lean: [0, -0.15, -0.05] });
  },
  mushroom([cream, red, earth]) {
    const c = coat(COAT, 10, 0.045), on = s => put(s, [0, 0, -1.8], [-0.44, 0, -0.05]), spot = (a, y, q, r) => on(solid(ball(1, 14, 10), cream, [Math.sin(a) * q, y, Math.cos(a) * q], toward(UP, [Math.sin(a) * q, (y - 2) * 1.2, Math.cos(a) * q]), [r, r * 0.28, r]));
    return outfit({ c, color: cream, trim: earth, collar: earth, tail: earth, boots: UMBER, body: [solid(c.band(3.5, 1.7, 0.3), earth)],
      head: [HOOD(cream, 0.2), RIM(earth), on(solid(lathe([[0, 3], [10.6, 3.4], [12.4, 3.8], [12.6, 5], [11.4, 8.2], [8.6, 11.4], [4.6, 13.6], [0, 14.4]]), red)), spot(0.15, 9, 10.7, 2.3), spot(-0.95, 7.4, 11.7, 2), spot(1.3, 8, 11.4, 2.1), spot(2.7, 9, 10.7, 2.4), spot(-2.4, 8.4, 11.2, 2.1)],
      weapon: [rod([[0, -5, 0], [0.2, 0, 0], [-0.3, 6, 0], [0.2, 12, 0]], [1.3, 1.05, 1.2, 1.6], cream), solid(lathe([[0, 11.4], [5.2, 11], [5.6, 11.8], [4.8, 14.4], [2.8, 16.4], [0, 17.2]]), red)], lean: [0.1, 0, -0.3] });
  },
  ember([coal, rust, fire]) {
    const c = coat(COAT, 6, 0.05), lick = (long, w) => { const g = flat(long, SPIKE(w), 0.8, 16), p = g.getAttribute('position'); for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + Math.sin(-p.getY(i) * 0.6) * 0.6 * Math.min(1, -p.getY(i) / 5)); return put(g, [0, 2.6, 0], [0, 0, Math.PI]); };
    return outfit({ c, color: coal, trim: rust, collar: rust, tail: rust, boots: BLACK, body: [solid(c.flames(3.4, 9, 9, 0.35), rust), solid(c.flames(3.4, 9, 4.6, 0.65, 0.5), fire)],
      head: [HOOD(coal), RIM(rust)], glow: { head: [[0, 9, 0], [-3.2, 6.4, 0.4], [3.2, 6.4, -0.4]].map(([x, long, turn]) => solid(flat(long, FLAME(long * 0.6), 0.9, 14), fire, [x, 6.4, 0.6], [-0.35, 0, Math.PI + turn])) },
      weapon: [pole(-3, 2.2, BLACK), guard(2.4, 5.6, coal), knob(-3.2, coal)], shine: [solid(lick(20, 4.6), fire)], lean: [0.12, 0.1, -0.32] });
  },
  frost([ice, snow, deep]) {
    const c = coat(COAT, 5, 0.03);
    return outfit({ c, color: ice, trim: snow, wide: 3.5, boots: deep, body: [...fur(20, 2.1, 4.8, 7.4, snow), ...fur(11, 2.5, 24.4, 5.2, snow)],
      head: [HOOD(ice, 0.7), ...fluff(around(17, a => [Math.sin(a) * 6.6, Math.cos(a) * 6.6 - 0.6, 4.5]), 1.9, snow), solid(crystal(1.6, 7), snow, [0, 7, 1], [-0.25, 0, 0]), ...both(s => solid(crystal(1.3, 5), snow, [s * 3.7, 6.2, 0.6], [-0.25, 0, -s * 0.35]))],
      weapon: [pole(-14.4, 17.6, deep, 0.75)], shine: [solid(new THREE.OctahedronGeometry(1, 0), 0xc3d6dc, [0, 21.6, 0], [0, 0.6, 0], [2.4, 6.4, 1.5])], lean: [0, 0, -0.06] });
  },
  moth([sand, dusk, down]) {
    const c = coat(COAT, 5, 0.04), shape = (long, wide) => flat(long, t => wide * Math.min(1, 0.12 + t * 1.5) * (t < 0.62 ? 1 : Math.sqrt(Math.max(0, 1 - ((t - 0.62) / 0.38) ** 2))), 0.5, 30);
    const wing = (s, long, wide, turn, z) => { const spot = side => solid(ball(1, 18, 12), down, [0, -long * 0.6, side * 0.75], [0, 0, 0], [2.1, 2.1, 0.4]); return [solid(shape(long, wide), dusk), spot(1), spot(-0.4)].map(p => put(p, [s * 2.4, 24, z], [0.12, 0, turn * s])); };
    return outfit({ c, color: sand, trim: dusk, wide: 3.6, boots: UMBER, body: [solid(c.band(3.5, 1.5, 0.3), dusk), ...both(s => [...wing(s, 23, 13, 1.02, -6.4), ...wing(s, 19, 11, 0.4, -7.2)]), ...fur(10, 2.6, 24, 4.9, down)],
      head: [HOOD(sand, 0.35), RIM(down), ...both(s => solid(flat(11.5, t => 4 * Math.sin(Math.PI * Math.min(1, t * 0.88 + 0.06)), 0.6, 20), dusk, [s * 2.8, 5.6, 1.6], [-0.55, 0, Math.PI - s * 0.6]))],
      weapon: [pole(-5.6, 5.6, UMBER, 0.75), knob(-5.8, dusk), knob(5.8, dusk)], shine: [solid(crescent(8.2, 0.42, 0.7), 0xd6d5d2, [6, 0, 0], [0, Math.PI, 0])], lean: [0, -0.2, -0.25] });
  },
  tide([sea, shoal, foam]) {
    const c = coat(COAT, 6, 0.04), wave = (y, up) => q => y + 0.9 * Math.sin(q * TAU * 6 + up);
    return outfit({ c, color: sea, trim: foam, collar: shoal, tail: shoal, boots: BLACK,
      body: [solid(round(c, wave(15.4, 1), wave(8.6, 1), 0.7), shoal), solid(round(c, wave(9.1, 1), wave(7.9, 1), 1, 2), foam), solid(c.band(3.5, 1.4, 0.35), foam)],
      head: [HOOD(sea, 0.7), RIM(foam)],
      weapon: [rod([[0, -14.6, 0], [0.3, -4, 0], [-0.3, 6, 0], [0, 15, 0]], [0.9, 0.9, 0.95, 1.1], foam), rod([[0, 14, 0], [0.2, 19, 0], [0, 24.6, 0]], [1.05, 0.9, 0.35], foam), ...both(s => rod([[0, 14.2, 0], [s * 3.9, 16, 0], [s * 4.1, 22.4, 0]], [1, 0.9, 0.35], foam)), ringY(1.35, 0.5, 12.6, sea)], lean: [0, -0.1, -0.07] });
  },
  crow([night, slate, horn]) {
    const c = coat(COAT, 5, 0.03), s = new THREE.Shape(); s.moveTo(1.4, 1.6); s.quadraticCurveTo(-7, 5.6, -15.5, -3.6); s.quadraticCurveTo(-8, 0.8, 1.4, -1.8);
    const sickle = new THREE.ExtrudeGeometry(s, { depth: 0.5, bevelEnabled: true, bevelSize: 0.25, bevelThickness: 0.3, bevelSegments: 1, curveSegments: 20 }).translate(0, 0, -0.25);
    return outfit({ c, color: night, trim: slate, wide: 3.5, boots: BLACK,
      body: [...row(c, 13.4, 10, i => ({ shape: flat(10.6, FEATHER(5), 0.7), color: i % 2 ? night : mixed(night, slate, 0.45) })), ...row(c, 25.6, 9, () => ({ shape: flat(6.6, FEATHER(4.4), 0.7), color: slate }), { shift: 0.5, out: 1.2, lift: 0.5 })],
      head: [HOOD(night, 0.9), RIM(night), solid(new THREE.ConeGeometry(2.3, 6, 24), horn, [0, 6.8, 7.6], [Math.PI / 2 + 0.2, 0, 0], [1, 1, 0.75]), ...both(k => solid(ball(1, 14, 10), horn, [k * 4.2, 7, 3.4], [0, k * 0.6, 0], [1, 1, 0.7]))],
      weapon: [rod([[0.6, -14.4, 0], [-0.4, -4, 0], [0.4, 8, 0], [0, 20, 0]], [0.85, 0.95, 0.9, 1], UMBER), solid(sickle, STEEL, [-0.4, 18.6, 0], [0, Math.PI, 0])], lean: [0, -0.2, -0.02] });
  },
  sun([linen, earth, gold]) {
    const c = coat(COAT, 6, 0.05);
    return outfit({ c, color: linen, trim: earth, collar: earth, tail: earth, boots: UMBER, body: [solid(c.band(3.5, 1.9, 0.35), earth), solid(patch(c, -0.33, 0.33, 22.6, 5.2, 0.45), earth), solid(star(2.3, 8, 0.6), gold, c.on(0, 14, 1), [c.lean(14), 0, 0])],
      head: [HOOD(linen, 0.35), RIM(earth), solid(new THREE.TorusGeometry(10.2, 0.8, 10, 48), gold, [0, 2.5, -3.6]), ...around(8, a => solid(flat(5.4, SPIKE(3), 0.8), gold, [Math.sin(a) * 10.6, 2.5 + Math.cos(a) * 10.6, -3.6], [0, 0, Math.PI - a]))],
      weapon: [pole(-9.4, 12, UMBER, 0.85), solid(new THREE.TorusGeometry(4.4, 0.75, 10, 32), gold, [0, 15.6, 0])], shine: [solid(ball(3.1, 20, 16), 0xdfc484, [0, 15.6, 0])], lean: [0, 0, -0.2] });
  },
  knight([steel, dark, wine]) {
    const c = coat(COAT, 6, 0.05), kite = w => flat(w * 1.45, t => w * (t < 0.36 ? 0.94 + t * 0.17 : Math.sqrt(Math.max(0, 1 - ((t - 0.36) / 0.64) ** 2)) ** 1.1), 1.6, 26), hang = [-4.9, 0.6, 7.6], turn = [-0.12, -0.28, 0.04];
    return outfit({ c, color: dark, trim: steel, sleeve: dark, cuff: steel, glove: dark, wide: 3.5, free: [-3.4, -8.2, 4.6], boots: BLACK,
      body: [...row(c, 17.4, 9, () => ({ shape: flat(8.4, PLATE(5.4, 1.2), 0.8), color: mixed(steel, dark, 0.25) }), { out: 0.5 }), ...mantle(steel, dark), ...both(s => shoulder(s, steel, dark, 1.08).slice(0, 2))],
      head: [...helm(steel, dark, steel), rod([[0, 8.6, 5], [0, 10.6, 0], [0, 7.6, -7], [0, 1, -10.4]], [1.2, 2.3, 2.3, 0.6], wine)],
      weapon: [solid(blade(22, 3.1, 0.9), STEEL, [0, 3, 0]), guard(2.7, 7.6, dark), pole(-3, 2, UMBER, 0.75), knob(-3.5, dark)], lean: [0.1, -0.15, -0.26],
      offhand: [solid(kite(11.6), steel, hang, turn), solid(kite(9.4), wine, [hang[0], hang[1] - 1.2, hang[2] + 0.55], turn)] });
  },
  valkyrie([bronze, hide, plume]) {
    const c = coat(COAT, 5, 0.04), h = new THREE.Shape(); h.moveTo(0, 1.7); h.quadraticCurveTo(3, 2.2, 5.4, 5.6); h.quadraticCurveTo(8.2, 0, 5.4, -5.6); h.quadraticCurveTo(3, -2.2, 0, -1.7);
    return outfit({ c, color: hide, trim: bronze, glove: hide, wide: 3.5, boots: UMBER,
      body: [...row(c, 13.4, 11, i => ({ shape: flat(7.8, FEATHER(4.7), 0.7), color: i % 2 ? hide : mixed(hide, bronze, 0.35) }), { out: 0.4 }), ...row(c, 18.4, 10, () => ({ shape: flat(7, FEATHER(4.8), 0.7), color: mixed(hide, bronze, 0.6) }), { shift: 0.5, out: 0.5 }), ...mantle(bronze, hide), ...both(s => shoulder(s, bronze, hide, 1.02).slice(0, 2))],
      head: [...helm(bronze, hide, bronze), ...both(s => [0, 1, 2].map(i => solid(flat(13 - i * 3, FEATHER(4), 0.7), plume, [s * 7.6, 1.6 - i * 1.5, 0.8 - i * 0.3], [-0.55, 0, Math.PI - s * (0.32 + i * 0.38)])))],
      weapon: [pole(-14.6, 18, UMBER, 0.85), ...both(s => solid(new THREE.ExtrudeGeometry(h, { depth: 0.9, bevelEnabled: false, curveSegments: 20 }).translate(0, 0, -0.45), STEEL, [s * 0.5, 14, 0], [0, s > 0 ? 0 : Math.PI, 0]))], lean: [0, -0.1, -0.08] });
  },
  crescent([black, iron, cord]) {
    const c = coat(COAT, 5, 0.025), rows = [[11.6, 9], [18, 8]].flatMap(([y, n], k) => [...row(c, y, n, () => ({ shape: flat(8, PLATE(5.2, 1.12), 0.8, 8), color: k ? iron : black }), { shift: k / 2, out: 0.5, lift: 0.12 }), solid(c.band(y - 1.2, 0.9, 1.6), cord)]);
    return outfit({ c, color: black, trim: cord, glove: black, wide: 3.6, collar: cord, boots: BLACK, body: [...rows, ...both(s => solid(flat(9.4, PLATE(8.4, 1.06, 0.06), 0.8, 14), iron, [s * 7.6, 24, 1.2], [-0.42, s * 1.45, 0]))],
      head: [solid(new THREE.LatheGeometry([[7.8, 0], [11, -3.6], [11.2, -3], [8.4, 1], [7.8, 0]].map(p => new THREE.Vector2(...p)), 40, 1.15, TAU - 2.3), iron), HOOD(black, 0.1), solid(new THREE.TorusGeometry(6.4, 1.3, 10, 40), cord, [0, -0.6, 4.5])],
      glow: { head: [solid(crescent(5.8, 0.34, 0.5), BRASS, [0, 10.8, 4.4], [-0.32, 0, Math.PI / 2])] },
      weapon: [solid(blade(25, 1.9, 0.7, 3.2, 0.1), STEEL, [0, 3.4, 0]), solid(new THREE.CylinderGeometry(1.8, 1.8, 0.6, 20), BRASS, [0, 3, 0]), pole(-4.4, 2.8, black)], lean: [0.1, 0, -0.34] });
  },
  briar([iron, edge, rose]) {
    const c = coat(COAT, 6, 0.04), vine = 0x566048, ballAt = [7.6, 3.6, 0], spike = (at, way, size = 1) => solid(new THREE.ConeGeometry(0.8 * size, 3.2 * size, 8), edge, at, toward(UP, way));
    const cane = new THREE.CatmullRomCurve3(Array.from({ length: 21 }, (_, i) => new THREE.Vector3(...c.on(0.6 + i / 20 * 7.4, 5.6 + i / 20 * 13, 0.75))));
    const bloom = (x, y, z, r, turn) => [...around(5, a => solid(ball(1, 12, 8), rose, [Math.sin(a) * r * 0.6, Math.cos(a) * r * 0.6, 0], [0, 0, 0], [r * 0.62, r * 0.62, r * 0.42])), solid(ball(r * 0.42, 10, 8), mixed(rose, BLACK, 0.3), [0, 0, r * 0.3])].map(p => put(p, [x, y, z], turn));
    return outfit({ c, color: iron, trim: edge, glove: BLACK, wide: 3.5, boots: BLACK,
      body: [solid(c.band(3.5, 1.4, 0.35), edge), solid(new THREE.TubeGeometry(cane, 110, 0.6, 8), vine), ...Array.from({ length: 11 }, (_, i) => { const p = cane.getPoint((i + 0.5) / 11), a = Math.atan2(p.x, p.z); return solid(new THREE.ConeGeometry(0.5, 1.9, 6), vine, [p.x + Math.sin(a) * 0.9, p.y + 0.3, p.z + Math.cos(a) * 0.9], toward(UP, [Math.sin(a), 0.5, Math.cos(a)])); }), ...mantle(iron, edge), ...both(s => [...shoulder(s, iron, edge, 1.05).slice(0, 2), spike([s * 8.4, 24.4, 0.7], [s * 0.6, 1, 0], 1.2)])],
      head: [...helm(iron, edge), ...bloom(-5.8, 4.8, 5.8, 2.4, [-0.2, -0.3, 0])],
      weapon: [pole(-4, 11.4, UMBER, 0.85), knob(11.4, edge, 1.1), rod([[0, 11.6, 0], [3.4, 13, 0], [6.6, 10.6, 0], [7.6, 6, 0]], [0.45, 0.45, 0.45, 0.45], edge), solid(ball(3, 20, 16), iron, ballAt), ...[[1, 0, 0], [-1, 0, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map(v => spike(ballAt.map((q, i) => q + v[i] * 3.8), v, 0.9))], lean: [0.05, -0.1, -0.12] });
  },
  drifter([sand, rust, dark]) {
    const c = coat(COAT, 5, 0.04), over = coat([[8.4, 8], [8.1, 11], [7.2, 16], [6.4, 21.5], [4.8, 25], [4, 26.5], [3.4, 27.4]], 4, 0.03), left = [-3.6, -8, 5.8], hem = up => q => 13 + 4.2 * Math.cos(q * TAU) + up;
    const dagger = () => [solid(blade(12, 2.4, 0.7, -3.2, 0.3), STEEL, [0, 2.2, 0]), guard(2, 3, BRASS, 0.55), pole(-2.6, 1.6, dark, 0.7)];
    return outfit({ c, color: dark, trim: rust, sleeve: sand, wide: 3, hoodless: true, boots: UMBER, free: left,
      body: [solid(round(over, 26.9, hem(0), 0.6), sand), solid(round(over, hem(2.6), hem(1), 0.9), rust), NECK(rust)],
      head: [...plain(), cap(sand, 0.3, -0.5, 1.12), ringY(7.3, 1.9, 3.4, sand, -0.2, -0.4), solid(ball(1, 24, 16), mixed(sand, rust, 0.18), [0, 5.2, -0.6], [-0.1, 0, 0], [6.8, 4.4, 6.6]), solid(flat(10, t => 2.6 + t * 1.2, 0.5), sand, [5.4, 2, -5], [0.25, 0.3, 0.12])],
      weapon: dagger(), lean: [0.35, 0.2, -0.35], offhand: dagger().map(p => put(p, left, [0.7, Math.PI + 0.3, -0.75])) });
  },
  pirate([navy, cream, wine]) {
    const hair = 0x4f3b32, half = 0.36, c = coat([[8.2, 4.4], [8.1, 4.8], [7.1, 10], [6, 15.4], [5.9, 18], [5.6, 21.5], [4.4, 25], [3.2, 27], [0, 28]], 6, 0.045);
    const brim = lathe([[5.6, 4.6], [10.6, 4.6], [10.8, 5.2], [5.6, 6.4]], 90), p = brim.getAttribute('position'), on = q => put(q, [0, -1.3, -1], [-0.3, 0, 0.05]);
    for (let i = 0; i < p.count; i++) { const r = Math.hypot(p.getX(i), p.getZ(i)), a = Math.atan2(p.getX(i), p.getZ(i)), k = Math.max(0, r - 5.6) / 5.2, side = 0.5 - 0.5 * Math.cos(a * 3), f = 1 - k * side * 0.36; p.setXYZ(i, p.getX(i) * f * 1.12, p.getY(i) + k * side * 5.4, p.getZ(i) * f); }
    return outfit({ c, color: navy, trim: mixed(navy, cream, 0.35), hoodless: true, boots: BLACK, wide: 3.5,
      body: [solid(patch(c, -half, half, 23.5, 4.4, 0.45), cream), ...both(s => solid(patch(c, t => (s > 0 ? half : -half - 0.5 * (1 - t) - 0.12), t => (s > 0 ? half + 0.5 * (1 - t) + 0.12 : -half), 24.4, 16, 0.9), mixed(navy, BLACK, 0.4))), solid(c.band(13, 2.2, 1), wine), solid(flat(8, t => 2.2 + t * 1.4, 0.6), wine, c.on(-0.85, 14, 1.2), [-0.12, -0.85, 0.05])],
      head: [...plain(), cap(hair, 0.5), ...[-1.15, -1.8, -2.6, 2.6, 1.8, 1.15].map(a => lock(a, -0.35, 6.6, 4.2, hair)), on(solid(brim, navy)), on(solid(ball(1, 28, 18), navy, [0, 5.4, 0], [0, 0, 0], [6.4, 5, 6.2])), on(solid(flat(12, FEATHER(3.4), 0.6, 14, -4), cream, [-5.8, 7.4, -1], [-0.5, 0.3, Math.PI + 0.6]))],
      weapon: [solid(blade(20, 2.7, 0.8, 4, 0.2), STEEL, [0, 2.6, 0]), pole(-2.6, 2.4, UMBER, 0.75), solid(new THREE.CylinderGeometry(2, 2, 0.7, 20), BRASS, [0, 2.4, 0]), solid(new THREE.TorusGeometry(2.6, 0.42, 8, 20, Math.PI), BRASS, [0.4, -0.2, 0], [0, 0, -Math.PI / 2])], lean: [0.15, 0, -0.34] });
  },
  fox([white, red, ink]) {
    const c = coat([[7.2, 4], [7.1, 4.4], [6.7, 10], [6.2, 16], [5.6, 21.5], [4.4, 25], [3.2, 27], [0, 28]], 6, 0.045);
    const fan = Array.from({ length: 7 }, (_, i) => [solid(flat(13, t => 1.2 + t * 4.2, 0.35), white), solid(flat(4, t => 4.2 + t * 1.2, 0.5), red, [0, -9, 0.12])].map(p => put(p, [0, 1, 0], [0, 0, Math.PI - (i - 3) * 0.35]))).flat();
    const mask = [solid(ball(1, 24, 18), white, [0, 0, 0], [0, 0, 0], [3.9, 3.7, 1.5]), solid(new THREE.ConeGeometry(1.7, 3.4, 14), white, [0, -1.4, 1.7], [Math.PI / 2 + 0.25, 0, 0], [1, 1, 0.8]), ...both(s => [solid(new THREE.ConeGeometry(1.5, 4, 4), red, [s * 2.5, 3.9, 0], [0, 0, -s * 0.2]), solid(new THREE.CapsuleGeometry(0.32, 1.5, 4, 8), ink, [s * 1.7, 0.4, 1.35], [0, 0, s * 1.1])])].map(p => put(p, [-7.3, 4.4, 1.2], [-0.3, -1.2, 0.1], 0.92));
    return outfit({ c, color: red, trim: red, sleeve: white, wide: 4.5, hoodless: true, boots: ink, free: [-2.2, -8.6, 4.6],
      body: [solid(round(c, 27, 14, 0.4), white), ...both(s => stripe(c, s * 0.72, 0, 24.8, 17, 0.13, s > 0 ? 0.8 : 1.05, red)), solid(c.band(13.4, 3.4, 0.8), ink)],
      head: [...plain(), cap(ink, 0.36), ...both(s => lock(s * 1.3, 0.1, 8, 3, ink)), solid(ball(2.2, 16, 12), ink, [0, 6.4, -5.6]), rod([[0, 6.4, -6.6], [0, 5, -11], [1, -4, -12], [0.4, -13, -9.6]], [1.6, 2.5, 2.3, 0.4], ink), ...mask],
      weapon: [...fan, pole(-3, 1.6, ink)], lean: [-0.12, -0.15, -0.3] });
  },
  tinker([leather, dark, copper]) {
    const hair = 0x8c5238, c = coat([[7.6, 4.2], [7.5, 4.6], [6.7, 10], [6.1, 16], [5.7, 21.5], [4.4, 25], [3.2, 27], [0, 28]], 4, 0.04);
    const tuft = (a, y, long) => { const q = Math.sqrt(1 - y * y); return solid(new THREE.ConeGeometry(3.3, long, 9).translate(0, long / 2, 0), hair, [Math.sin(a) * q * 6.2, -0.6 + y * 6.2, Math.cos(a) * q * 5.8], toward(UP, [Math.sin(a) * q, y + 0.35, Math.cos(a) * q - 0.2])); };
    return outfit({ c, color: leather, trim: dark, sleeve: 0x7d7a70, glove: dark, hoodless: true, boots: BLACK, wide: 3,
      body: [solid(patch(c, -0.95, 0.95, 20.6, 6, 0.5), dark), ...both(s => stripe(c, s * 0.45, s * 0.7, 25.8, 19.8, 0.1, 0.8, dark)), solid(c.band(14, 1.7, 0.95), leather), solid(new THREE.CapsuleGeometry(4, 6.4, 8, 24), copper, [0, 17, -8.4]), ringY(4.05, 0.55, 17, dark, 0, -8.4), rod([[2.4, 22, -9], [7, 23.4, -10], [9.4, 26, -10], [9.8, 33, -10]], [0.9, 0.9, 0.9, 1.3], copper), NECK(GRAY)],
      head: [...plain(), cap(hair, 0.52), ...[[0, 0.92], [1.6, 0.75], [-1.6, 0.75], [2.7, 0.7], [-2.7, 0.7], [1.75, 0.2], [-1.75, 0.2], [2.7, 0.15], [-2.7, 0.15], [1.9, -0.3], [-1.9, -0.3], [3.14, -0.3], [0.75, 0.82], [-0.75, 0.82]].map(([a, y]) => tuft(a, y, 6)), ...both(s => [solid(new THREE.CylinderGeometry(2.3, 2.5, 1.8, 24), copper, [s * 2.9, 5.1, 6.5], [Math.PI / 2 - 0.55, 0, -s * 0.22]), solid(ball(1, 18, 12), 0x9fb0b0, [s * 3, 5.6, 7.3], [-0.55, s * 0.22, 0], [1.75, 1.75, 0.7])]), ringY(7.75, 0.75, 2.9, dark, -0.42, 0.1)],
      weapon: [pole(-7, 17, UMBER, 0.9), solid(new THREE.CylinderGeometry(3.2, 3.2, 10.4, 20), GRAY, [0, 17.4, 0], [0, 0, Math.PI / 2]), ...both(s => solid(new THREE.CylinderGeometry(3.7, 3.7, 1.7, 20), copper, [s * 4.8, 17.4, 0], [0, 0, Math.PI / 2]))], lean: [0.1, -0.1, -0.2] });
  },
  shaman([hide, pelt, bone]) {
    const c = coat(COAT, 5, 0.04), saw = q => 1.1 * Math.abs(((q * 9) % 1) * 2 - 1), eye = 0x3a2f2c;
    const tufts = (n, y, r, long, shift = 0) => around(n, a => solid(flat(long, t => 5.6 * (1 - t) ** 0.6, 1.2, 6), pelt, [Math.sin(a + shift) * r, y, Math.cos(a + shift) * r * 0.9 + 0.3], [-0.45, a + shift, 0]));
    return outfit({ c, color: hide, trim: pelt, wide: 3.1, boots: pelt, hoodless: true,
      body: [solid(round(c, q => 9 + saw(q), q => 7.4 + saw(q), 0.4, 2), bone), ...tufts(9, 22.4, 5.4, 7), ...tufts(8, 25, 4, 5.4, 0.3)],
      head: [...plain(), cap(pelt, 0.35, -0.9), ...[-1.3, -2, 3.14, 2, 1.3].map(a => lock(a, -0.2, 8, 4.6, pelt)), solid(ball(1, 26, 18), bone, [0, 6.2, 2.4], [0.1, 0, 0], [5.6, 3.8, 5.2]), solid(ball(1, 22, 16), bone, [0, 6, 7.6], [0.2, 0, 0], [2.7, 2, 3.6]), ...both(s => [solid(ball(1, 16, 12), eye, [s * 3, 7, 6], [0, s * 0.5, 0], [1.35, 1.25, 0.8]), solid(ball(0.5, 8, 6), eye, [s * 0.8, 6.6, 10.8]), rod([[s * 4.4, 8, -0.4], [s * 8.6, 9.8, -1.2], [s * 10.4, 14, -0.6], [s * 8.6, 18.4, 0]], [1.5, 1.3, 0.95, 0.3], bone)])],
      weapon: [rod([[0, -9, 0], [0.4, -2, 0], [-0.3, 6, 0], [0, 12.6, 0]], [0.95, 0.9, 1.05, 1.4], bone), ...both(s => [solid(ball(1.45), bone, [s, -9.6, 0]), solid(ball(2.7, 18, 14), bone, [s * 2, 14.6, 0])]), solid(new THREE.CylinderGeometry(1.35, 1.35, 3.4, 12), pelt, [-0.2, 6, 0])], lean: [0.08, 0, -0.22] });
  },
  duelist([pale, black, rose]) {
    const hair = 0xaaa5a3, c = coat([[7, 4.2], [6.9, 4.6], [6.3, 10], [5.4, 15.6], [5.5, 19], [5.5, 21.8], [4.3, 25], [3.2, 27], [0, 28]], 5, 0.045), over = coat([[8.4, 6], [7.8, 11], [7.1, 16], [6.6, 21.5], [5, 25], [4.2, 26.8]], 5, 0.045);
    return outfit({ c, color: pale, trim: black, glove: black, wide: 2.7, hoodless: true, boots: BLACK,
      body: [solid(c.band(4.2, 1.2, 0.3), black), solid(patch(c, -0.2, 0.2, 24, 5, 0.4), rose), solid(c.band(14.8, 1.5, 0.8), black), solid(patch(over, -3.5, -0.62, 26.6, q => 6.6 - 1.4 * Math.sin(q * 3.1), 0.9, { rows: 16, cols: 48 }), black), solid(ball(1.4), BRASS, [-4.4, 23.8, 5.3]), solid(lathe([[4.6, 24.4], [5.6, 27.6], [5.1, 27.8], [4, 25]]), black)],
      head: [...plain(), cap(hair, 0.55), swoop(hair), ...both(s => lock(s * 1.25, 0.05, 6, 3.4, hair)), ...[-2.3, 3.14, 2.3].map(a => lock(a, -0.1, 7, 5, hair)), ...around(5, a => solid(ball(1, 10, 8), rose, [6 + Math.sin(a) * 1.1, 4 + Math.cos(a) * 1.1, 4.6], [0, 0, 0], [1, 1, 0.7]))],
      weapon: [solid(new THREE.ConeGeometry(0.6, 25, 8), STEEL, [0, 14.6, 0]), solid(new THREE.SphereGeometry(2.4, 20, 10, 0, TAU, 0, Math.PI * 0.42), black, [0, 0.4, 0]), guard(2.4, 5.4, black, 0.45), pole(-3, 1.6, black, 0.65)], lean: [0.25, 0, -0.42] });
  },
  oracle([night, dusk, pale]) {
    const c = coat([[7.2, 3.4], [7, 3.9], [5.9, 9], [5.2, 15], [5.2, 21.5], [4.2, 25], [3.2, 27], [0, 28]], 6, 0.05);
    const hair = new THREE.LatheGeometry([[7.4, 3], [6.6, 2], [7.2, -4], [6.8, -13], [6, -19], [6.6, -19], [7.4, -15], [8.1, -8], [8.5, 0], [7.4, 3]].map(p => new THREE.Vector2(...p)), 48, 1.25, TAU - 2.5).scale(1, 1, 0.95);
    return outfit({ c, color: night, trim: dusk, wide: 4.2, hoodless: true, boots: BLACK, free: [-2.4, -8.2, 5],
      body: [solid(round(c, q => 8.4 + 1.2 * Math.sin(q * TAU * 4), 3.4, 0.3, 6), dusk), solid(lathe([[6, 22.4], [6.2, 22.8], [5.3, 24.4], [4.4, 26.6], [3.4, 26.8]]), dusk)],
      head: [...plain(), solid(hair, pale, [0, 0, -0.4]), cap(pale, 0.55), ...both(s => lock(s * 1.2, 0.1, 12, 3.8, pale))],
      glow: { body: [[-0.35, 13, 1.1], [0.3, 16.6, 0.8], [0.5, 11.4, 1]].map(([a, y, r]) => solid(star(r, 4, 0.3), 0xddd8cc, c.on(a, y, 0.3), [0, a, 0])), head: [ringY(9.2, 0.5, 11.2, BRASS, -0.25, -1.4), solid(ball(1.4, 14, 10), 0xddd8cc, [3.6, 13.1, 7]), solid(ball(1, 14, 10), dusk, [-9, 11.6, -3])] },
      weapon: [solid(new THREE.TorusGeometry(5, 0.55, 8, 44), BRASS, [0, 9.4, 0]), pole(-4, 4.4, dusk, 0.75)], shine: [solid(ball(2.7, 20, 16), 0xb7bfcc, [0, 9.4, 0])], lean: [0, 0, -0.16] });
  },
  rain([gray, straw, rust]) {
    const dark = 0x3f434a, paper = 0xcfc1a4, c = coat([[7, 4], [6.9, 4.4], [6.5, 10], [6.1, 16], [5.6, 21.5], [4.4, 25], [3.2, 27], [0, 28]], 4, 0.035), on = q => put(q, [0, 0.6, -1.6], [-0.4, 0, 0.04]);
    return outfit({ c, color: gray, trim: dark, wide: 4.4, hoodless: true, boots: UMBER, free: [-1.6, -9, 4],
      body: [stripe(c, -0.62, 0, 25.4, 16, 0.12, 0.45, paper), stripe(c, 0.62, -0.3, 25.4, 15.4, 0.12, 0.7, paper), solid(c.band(13.2, 2.8, 0.9), rust), solid(c.band(4, 1.4, 0.3), dark)],
      head: [...plain(), cap(BLACK, 0.5, -0.6, 1.09), ...both(s => lock(s * 1.2, 0.1, 6, 3.2, BLACK)), on(solid(lathe([[0, 3.4], [12.2, 2.6], [12.5, 3.3], [8, 6.4], [4, 9.2], [0.8, 11], [0, 11.2]], 72), straw)), on(ringY(7, 0.32, 7.15, mixed(straw, BROWN, 0.5)))],
      weapon: [pole(-4.6, 22, UMBER, 0.55), ...Array.from({ length: 8 }, (_, i) => solid(new THREE.CylinderGeometry(0.4, 10.6, 5, 4, 3, false, i / 8 * TAU, TAU / 8), i % 2 ? paper : rust, [0, 19.4, 0])), solid(new THREE.ConeGeometry(0.65, 3.6, 8), STEEL, [0, -6, 0], [Math.PI, 0, 0])], lean: [-0.35, 0, -0.62] });
  },
  traveler([brick, earth, sand]) {
    const c = coat(COAT, 6, 0.05);
    return outfit({ c, color: brick, trim: earth, collar: earth, tail: earth, wide: 4.7, boots: UMBER, body: [solid(c.band(3.5, 1.7, 0.3), sand)], head: [HOOD(brick), RIM(sand)] });
  },
};

const number = c => parseInt(c.slice(1), 16);
export const LIBRARY = Object.fromEntries(Object.entries(make).map(([name, f]) => [`lib_${name}`, () => f(LOOKS[name].colors.map(number))]));
