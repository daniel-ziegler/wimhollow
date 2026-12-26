// A sword for each of the eight outfits, in three phases: swords.<name>[0] is the simplest, [2] the grandest. They all have a blade, a guard, a grip and a pommel; each outfit has its own blade and guard.
// The grip is at 0 and the blade points up. `weapon` is lit like everything else, `shine` shines by itself.
import * as THREE from 'three';
import { put } from '../src/client/view/shapes';
import { TOOLS } from './designs.js';
import { KIT } from './outfits.js';

const { ball, lathe, mixed, both } = TOOLS, { TAU, solid, rod, flat, LEAF, FEATHER, SPIKE, FLAME, crescent, around, blade } = KIT;
const UMBER = 0x46362f, BLACK = 0x2c2a30, STEEL = 0xbfc3c8;
const up = shape => put(shape, [0, 0, 0], [0, 0, Math.PI]);
const grip = (long, color, r = 0.8) => solid(new THREE.CylinderGeometry(r, r, long + 2, 12), color, [0, 1 - long / 2, 0]);
const knob = (y, color, r) => solid(ball(r), color, [0, y, 0]);
const bar = (y, wide, color, r) => solid(new THREE.CapsuleGeometry(r, wide, 6, 12), color, [0, y, 0], [0, 0, Math.PI / 2]);
/** A guard whose two arms bend up by `rise`. */
const arms = (wide, rise, color, r = 0.9, y = 2.6) => rod([[-wide, y + rise, 0], [-wide * 0.55, y + rise * 0.15, 0], [0, y, 0], [wide * 0.55, y + rise * 0.15, 0], [wide, y + rise, 0]], [r * 0.45, r * 0.9, r * 1.15, r * 0.9, r * 0.45], color);
const gem = (y, z, size, color) => solid(new THREE.OctahedronGeometry(1, 0), color, [0, y, z], [0, 0, 0], size);
const at = (shape, y, z = 0) => put(shape, [0, y, z]);
const SIZE = [{ long: 17, w: 3, grip: 3.2, wide: 3.2 }, { long: 22, w: 3.6, grip: 3.8, wide: 4.4 }, { long: 27, w: 4.5, grip: 4.8, wide: 5.6 }];
const LEAN = [0.1, -0.12, -0.32];
/** Blades that are widest in their middle, as a leaf is. */
const leafBlade = (long, w) => up(flat(long, t => w * (0.52 + 0.48 * Math.sin(Math.PI * Math.min(1, t * 1.15)) ** 1.2) * (t < 0.6 ? 1 : Math.max(0, 1 - ((t - 0.6) / 0.4) ** 1.7)), 0.9, 28));
/** A long piece of ice: straight edges, then one slanted point. */
const iceBlade = (long, w) => up(flat(long, t => w * (t < 0.72 ? 0.7 + t * 0.42 : (1 - t) / 0.28), 1.5, 18));
/** A blade like a wave: it swells toward its end and curls over to one side. */
const waveBlade = (long, w) => { const s = new THREE.Shape(); s.moveTo(-w * 0.34, 0); s.bezierCurveTo(-w * 0.3, long * 0.4, -w * 0.75, long * 0.62, -w * 0.5, long * 0.82); s.quadraticCurveTo(-w * 0.2, long * 0.97, w * 0.95, long); s.quadraticCurveTo(w * 0.35, long * 0.9, w * 0.62, long * 0.72); s.bezierCurveTo(w * 0.8, long * 0.5, w * 0.35, long * 0.3, w * 0.34, 0); return new THREE.ExtrudeGeometry(s, { depth: 0.4, bevelEnabled: true, bevelSize: 0.3, bevelThickness: 0.35, bevelSegments: 1, curveSegments: 18 }).translate(0, 0, -0.2); };
const lick = (long, w) => { const g = flat(long, SPIKE(w), 0.8, 16), p = g.getAttribute('position'); for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + Math.sin(-p.getY(i) * 0.6) * 0.6 * Math.min(1, -p.getY(i) / 5)); return up(g); };
const dome = (r, y, color) => solid(lathe([[0, -0.1], [1, -0.16], [1.06, 0.1], [0.82, 0.62], [0.45, 0.9], [0, 0.98]].map(([q, h]) => [q * r, y + h * r])), color);

const make = {
  forest([moss, olive, bark], k, { long, w, grip: g, wide }) {
    const metal = mixed(0xb9bfa6, olive, 0.25), leaf = (s, turn, size) => solid(flat(size, LEAF(size * 0.6), 0.5), olive, [s * wide * 0.8, 3 + k * 0.6, 0.3], [0, 0, s * turn]);
    return { weapon: [solid(at(leafBlade(long, w * 1.25), 3), metal), arms(wide, 1 + k * 1.1, bark, 0.95 + k * 0.1), grip(g, UMBER), knob(-g - 0.4, bark, 1.1 + k * 0.2),
      ...(k > 0 ? both(s => leaf(s, 1.1, 3 + k)) : []), ...(k > 1 ? both(s => [leaf(s, 2.1, 4.6), rod([[s * wide * 0.6, 3.6, 0], [s * wide * 0.72, 6.4, 0], [s * wide * 0.52, 8.4, 0]], [0.7, 0.55, 0.25], bark)]).flat() : [])],
      shine: k > 1 ? [solid(at(leafBlade(long * 0.8, w * 0.22), 3.4, 0.3), 0xd5dfa2)] : [] };
  },
  mushroom([cream, red, earth], k, { long, w, grip: g }) {
    const r = 2.6 + k * 0.5, y = 2.6, light = 0xf1dfae;
    return { weapon: [solid(at(blade(long, w, 1, 0, 0.2), y + r * 0.6), mixed(cream, STEEL, 0.35)), dome(r, y, red), solid(new THREE.CylinderGeometry(r * 0.9, r * 0.5, 0.7, 24), cream, [0, y - 0.5, 0]), grip(g, cream, 0.95), k ? dome(1.5 + k * 0.35, -g - 0.8, red) : knob(-g - 0.2, earth, 1.2),
      ...(k > 1 ? [solid(new THREE.TorusGeometry(r * 1.05, 0.5, 8, 32), cream, [0, y, 0], [Math.PI / 2, 0, 0]), solid(at(blade(long * 0.6, w * 0.26, 0.5, 0, 0.3), y + r * 0.7, 0.75), red)] : [])],
      shine: k ? around(k > 1 ? 6 : 5, a => solid(ball(1, 12, 8), light, [Math.sin(a + 0.3) * r * 0.9, y + r * 0.45, Math.cos(a + 0.3) * r * 0.9], [0, 0, 0], 0.6 + k * 0.12)) : [] };
  },
  ember([coal, rust, fire], k, { long, w, grip: g, wide }) {
    const gold = 0xe3a45a;
    return { weapon: [grip(g, BLACK, 0.9), bar(2.6, wide * (k > 1 ? 1.6 : 1.35), coal, 0.8 + k * 0.1), knob(-g - 0.3, k ? rust : coal, 1.2 + k * 0.2), ...(k > 1 ? both(s => solid(new THREE.ConeGeometry(1.2, 4, 10), rust, [s * 5.4, 4, 0], [0, 0, -s * 0.5])) : [])],
      shine: [solid(at(lick(long, w * 1.35), 2.8), fire), ...(k > 1 ? [solid(at(lick(long * 0.75, w * 0.75), 2.8, 0.7), gold), ...both(s => solid(flat(9, FLAME(3.6), 0.9, 14), fire, [s * 2.4, 3, 0], [0, 0, Math.PI - s * 0.42]))] : [])] };
  },
  frost([ice, snow, deep], k, { long, w, grip: g, wide }) {
    const pale = 0xc3d6dc, light = k > 1 ? 0xd3ecf3 : pale, shard = (s, x, turn, size, wd) => solid(iceBlade(size, wd), light, [s * x, 2.8, 0], [0, 0, -s * turn]);
    return { weapon: [grip(g, deep, 0.85), bar(2.4, wide * 1.3, deep, 0.95), knob(-g - 0.4, k ? snow : deep, 1.15 + k * 0.15), ...(k > 1 ? both(s => knob(2.4, snow, 1.35)).map((p, i) => put(p, [(i ? 1 : -1) * wide * 0.85, 0, 0])) : [])],
      shine: [solid(at(iceBlade(long, w * 1.15), 2.8), light), ...(k > 0 ? both(s => shard(s, 1.5, 0.42, 5 + k * 2.4, 1.9 + k * 0.2)) : []), ...(k > 1 ? both(s => shard(s, 3, 0.95, 6.4, 1.9)) : [])] };
  },
  moth([sand, dusk, down], k, { long, w, grip: g }) {
    const pale = k > 1 ? 0xe9e4f5 : 0xd6d5d2, bend = 3.4 + k * 1.5, violet = mixed(dusk, 0x6a5a8c, 0.5), moon = solid(crescent(2.6 + k * 0.75, 0.5, 0.6), k > 1 ? pale : dusk, [0, 4 + k * 0.4, 0], [0, 0, Math.PI / 2]);
    return { weapon: [grip(g, UMBER), knob(-g - 0.4, dusk, 1.1 + k * 0.2), ...(k ? [] : [bar(2.4, 3.6, dusk, 0.75)]), ...(k === 1 ? [moon] : []), ...(k > 1 ? both(s => solid(flat(8.4, t => 5 * Math.min(1, 0.2 + t * 1.5) * Math.sqrt(Math.max(0, 1 - t ** 4)), 0.5, 20), violet, [s * 0.6, 2.4, -0.4], [0, 0, s * 1.75])) : [])],
      shine: [solid(at(blade(long, w * 0.95, 0.9, bend, 0.42), 2.6), pale), ...(k > 1 ? [moon] : [])] };
  },
  tide([sea, shoal, foam], k, { long, w, grip: g, wide }) {
    const light = 0xbfe6df, coral = 0xc98472, metal = mixed(foam, 0xa5d0cc, 0.45 + k * 0.12);
    const shell = r => [solid(new THREE.SphereGeometry(1, 28, 12, 0, TAU, 0, Math.PI / 2), foam, [0, 1.6, 0], [0, 0, 0], [r, r * 0.75, r * 0.8]), ...[-0.9, -0.45, 0, 0.45, 0.9].map(a => solid(new THREE.TorusGeometry(1, 0.05, 6, 24, Math.PI), shoal, [0, 1.6, 0], [0, Math.PI / 2 + a, 0], [r * 0.82, r * 0.77, r]))];
    return { weapon: [solid(at(waveBlade(long, w * 0.92), 3), metal), grip(g, k ? sea : UMBER), ...(k ? shell(2.8 + k * 0.7) : [bar(2.5, wide * 1.2, shoal, 0.85)]), ...(k > 1 ? both(s => [rod([[s * 2.6, 2.4, 0], [s * 5.6, 3, 0], [s * 7, 6, 0]], [0.95, 0.8, 0.4], coral), rod([[s * 5, 2.8, 0], [s * 7.6, 2.4, 0], [s * 9, 3.8, 0]], [0.7, 0.6, 0.35], coral)]).flat() : []), ...(k > 1 ? [] : [knob(-g - 0.4, k ? foam : shoal, 1.2 + k * 0.2)])],
      shine: k > 1 ? [knob(-g - 0.8, light, 1.8), ...[7, 11.5, 15.5].map((y, i) => solid(ball(1, 14, 10), light, [-0.35 * i, y, 0.6], [0, 0, 0], [0.95 - i * 0.15, 0.95 - i * 0.15, 0.5]))] : [] };
  },
  sun([linen, earth, gold], k, { long, w, grip: g, wide }) {
    const light = 0xf3d98f, y = 3.4, r = 2.1 + k * 0.55, warm = mixed(0xd9d2c0, gold, 0.18 + k * 0.16), ray = (a, len) => solid(flat(len, SPIKE(1.9), 0.7), gold, [Math.sin(a) * r, y + Math.cos(a) * r, 0], [0, 0, Math.PI - a]);
    return { weapon: [solid(at(blade(long, w * 1.05, 1, 0, 0.14), y), warm), grip(g, UMBER), knob(-g - 0.4, gold, 1.15 + k * 0.25), ...(k ? [solid(new THREE.CylinderGeometry(r, r, 1.5, 28), gold, [0, y, 0], [Math.PI / 2, 0, 0]), ...[1.2, 1.75, 2.3].flatMap(a => [ray(a, 2.6 + k * 1.1), ray(-a, 2.6 + k * 1.1)])] : [bar(2.5, wide * 1.3, gold, 0.85)])],
      shine: k ? [solid(ball(1, 20, 14), k > 1 ? light : 0xdfc484, [0, y, 0.5], [0, 0, 0], [r * 0.62, r * 0.62, 0.9]), ...(k > 1 ? [solid(at(blade(long * 0.76, w * 0.3, 0.5, 0, 0.3), y + r, 0.7), light)] : [])] : [] };
  },
  valkyrie([bronze, hide, plume], k, { long, w, grip: g, wide }) {
    const gold = mixed(bronze, 0xd9a85a, 0.55), trim = k > 1 ? gold : bronze, wing = s => Array.from({ length: k + 1 }, (_, i) => solid(flat(3.8 + k * 1.7 - i * 1.3, FEATHER(1.9 + k * 0.3), 0.6), plume, [s * 1.2, 2.8 - i * 0.5, 0.2], [0, 0, Math.PI - s * (0.95 + i * 0.36)]));
    return { weapon: [solid(at(blade(long, w * 1.05, 1.1, 0, 0.16), 3), STEEL), grip(g, hide), knob(-g - 0.4, trim, 1.2 + k * 0.2), ...(k ? [...both(wing).flat(), solid(ball(1), trim, [0, 2.6, 0], [0, 0, 0], [1.9 + k * 0.2, 1.4, 1.4])] : [bar(2.5, wide * 1.4, bronze, 0.85)]), ...(k > 1 ? [solid(at(blade(long * 0.62, w * 0.3, 0.6, 0, 0.3), 3.4, 0.75), gold)] : [])],
      shine: k > 1 ? [gem(2.8, 1.5, [1, 1.4, 0.7], 0xf2dda6)] : [] };
  },
};
/** The sword of an outfit in phase 1, 2 or 3, ready for `outfit`. */
export const sword = (name, phase, colors) => ({ shine: [], ...make[name](colors, phase - 1, SIZE[phase - 1]), lean: LEAN });
