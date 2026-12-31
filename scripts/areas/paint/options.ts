// @ts-nocheck
// The wide flowers and small groups of the Giant Flowers, on a sheet of their own: blooms.webp. Each entry paints one picture, standing at 0, 0.
import { THREE, V, seeded, green, round, ball, lathe, tube, mat, smooth, bare, times, toward } from './kit';
import { blade } from '../src/client/view/forest/hollow-things';
import { petal } from '../src/client/view/soft';
const C = c => new THREE.Color(c), G = [0x3f8a50, 0x5fa556, 0x82be5c], SUN = V(-.6, .86, .42).normalize(), Y = V(0, 1, 0);
const tones = c => [C(c).multiplyScalar(.6).lerp(C(0x7a4a9a), .3).getHex(), c, C(c).lerp(C(0xfff6de), .35).getHex()];
/** lit: how much sun it gets where it is, from 0 to 1. What gets little is darker and more violet. */
const paint = (color, i, long, lit = 1) => c => { const y = c.l.y / long, k = (.92 + .12 * ((i * .618) % 1)) * (.62 + .38 * lit); toward(c, C(color).multiplyScalar(.62).lerp(C(0x8a4f9c), .28), .6 * (1 - smooth(y, .02, .5))); times(c, k * (.96 + .04 * lit), k * (.93 + .07 * lit), k ** .8); };
const ring = (n, long, wide, color, up, o = {}, lit = 1, start = 0, lift = .02) => Array.from({ length: n }, (_, i) => round(petal({ long, wide, thick: .04 * Math.min(1, long * 1.4), cup: -.12, tip: .7, belly: .62, bend: -.15, rows: 9, sides: 10, ...o }), tones(color), paint(color, i, long, lit)).rotateX(Math.PI / 2 - up).translate(0, lift + (i % 2) * .02 * long, .08 * long).rotateY(start + i / n * 6.28319));
const heart = (r, color, n = 14) => [round(new THREE.SphereGeometry(r, 16, 9, 0, 6.2832, 0, 1.6).scale(1, .6, 1), green(color, 2)), ...Array.from({ length: n }, (_, i) => { const a = i * 2.39996, d = Math.sqrt((i + .5) / n) * r * .9; return bare(round(ball(6).scale(r * .14, r * .13, r * .14), green(0xffe07a)).translate(Math.cos(a) * d, Math.sqrt(Math.max(0, r * r - d * d)) * .6 + .01, Math.sin(a) * d)); })];
const move = (list, m) => list.map(g => g.applyMatrix4(m));
const facing = (p, n, spin, s) => new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromUnitVectors(Y, n).multiply(new THREE.Quaternion().setFromAxisAngle(Y, spin)), V(s, s, s));
const leaf = (long, wide, color, lit = 1, o = {}) => round(petal({ long, wide, thick: .035, cup: .1, bend: .7, tip: 1.2, belly: .42, rows: 10, sides: 10, ...o }), green(color), c => { const k = .66 + .34 * lit; times(c, k, k, k ** .7); });

/** Many small petals in rings that climb to the middle, each dark where the one above covers it. size: how wide the bloom is, rings: how many. */
function layered(color, inner, size, seed, rings, open = 1, rows = 14, sides = 12) {
  const q = seeded(seed), out = [], deep = C(color).multiplyScalar(.5).lerp(C(0x7a2f8a), .3), sun = V(-.55, 0, .83);
  const many = rings * 8, domed = C(color).multiplyScalar(.56).lerp(C(0x7a2f8a), .26).getHex();
  out.push(round(new THREE.SphereGeometry(1, 24, 12, 0, 6.2832, 0, 1.6).scale(size * .6, size * .3, size * .6).translate(0, size * .02, 0), [domed, domed, domed]));
  // From the rim to the middle, each a golden turn from the last, so that no rings show.
  for (let i = 0; i < many; i++) { const k = i / (many - 1), a = i * 2.39996 + (q() - .5) * .12, from = size * (.56 * (1 - k) ** .72 + .09), long = size * (.5 - .2 * k), wide = long * (.8 + .08 * q()) * (rings < 5 ? 1.3 : 1), up = .12 + 1.02 * k ** 1.25 + (1 - open) * .7, len = long * (.92 + .16 * q()), lit = .5 + .5 * V(Math.sin(a), 0, Math.cos(a)).dot(sun), own = C(color).lerp(C(inner), k * .72).multiplyScalar(.94 + .1 * q());
    out.push(round(petal({ long: len, wide, thick: .035, cup: -.2, tip: .7, belly: .64, bend: -.32 - .3 * k, rows, sides }), tones(own.getHex()), c => { const y = c.l.y / len, x = Math.abs(c.l.x) / (wide / 2);
      toward(c, deep, .85 * (1 - smooth(y, .15, .8))); toward(c, deep, .2 * (1 - smooth(x, 0, .4)) * (1 - smooth(y, .6, .98))); toward(c, C(inner).lerp(C(0xffffff), .2), .3 * smooth(y, .8, 1)); const m = .82 + .26 * lit; times(c, m, m * (.95 + .05 * lit), m ** .75); }).rotateX(Math.PI / 2 - up).translate(0, size * (.03 + .27 * k), from - long * .32).rotateY(a)); }
  return [...out, ...heart(size * .15, 0xf2b63d, 26).map(g => g.translate(0, size * .33, 0))];
}
/** A leaf that stands out from the grass: dark at its foot and along its fold, lighter on its sunny half, with a thin darker rim. Two shapes, the rim lies right behind the leaf. */
const LEAVES = [0x8fd68c, 0xa8df92, 0x7fcb92], RIM = 0x286850;
const veined = (long, wide, i, m, o = {}, line = .04) => { const shape = { long, wide, thick: .035, cup: .1, bend: .7, tip: 1.2, belly: .42, rows: 24, sides: 24, ...o }, tone = C(LEAVES[i % 3]), deep = C(0x23705a), pale = C(0xcdeca6), side = i % 2 ? 1 : -1;
  const top = round(petal({ ...shape, rows: 150, sides: 160 }), green(LEAVES[i % 3]), c => { const y = c.l.y, x = c.l.x; toward(c, tone, .6); toward(c, deep, .8 * (1 - smooth(y, .25, .8))); toward(c, deep, .3 * smooth(x * side, -.02, .06)); toward(c, pale, .35 * smooth(-x * side, .1, .6) * smooth(y, .4, .9)); const f = ((y * 9 - Math.abs(x) * .9) % 1 + 1) % 1, off = Math.abs(f - .5) * 2; toward(c, pale, .5 * (1 - smooth(off, .08, .2)) * (1 - smooth(Math.abs(x), .6, .95)) * (1 - smooth(y, .85, .97))); toward(c, pale, .7 * (1 - smooth(Math.abs(x), .04, .1)) * (1 - smooth(y, .88, .99))); });
  const back = bare(round(petal({ ...shape, long: long + line * 1.8, wide: wide + line * 3, thick: .012 }), green(RIM), c => toward(c, C(RIM), 1)).translate(0, -line * .7, .016));
  return [top, back].map(g => g.applyMatrix4(m)); };
function queen2(color, inner, size, seed, high = .3) {
  const q = seeded(seed), out = [];
  out.push(round(tube([[0, -.1, 0], [0, high + .1, 0]], () => size * .16, 4, 12), green(0x58a052)));
  return [...out, ...move(layered(color, inner, size, seed + 20, 7), mat([0, high + .12, 0], [.26, .73, 0]))];
}
function court2(color, inner, list, seed) {
  const q = seeded(seed), out = [];
  for (const [x, z, h, r, open] of list) { const lx = x * .25; out.push(round(tube([[x, -.1, z], [x + lx * .4, h * .5, z], [x + lx, h, z + z * .15]], t => .1 - .03 * t, 14, 9), green(0x58a052)));
    out.push(round(ball(12).scale(r * .34, r * .24, r * .34), green(0x58a052)).translate(x + lx, h - .02, z + z * .15), ...move(layered(color, inner, r * (.62 + .4 * open), seed + h * 10 | 0, open > .4 ? 4 : 3, .25 + .75 * open, 8, 8), mat([x + lx, h, z + z * .15], [.2 + .2 * open, .73 + (q() - .5) * .8, 0])));
    for (let i = 0; i < 3; i++) out.push(...veined(h * .95, .46, i, mat([x, 0, z], [.35 + .3 * q(), q() * 6.28, 0]), { bend: .4, rows: 14, sides: 16 }, .018)); }
  return out;
}
export const OPTIONS = {
  blooms: { pink1: () => queen2(0xe66a98, 0xffd3dc, 2.5, 3), white1: () => queen2(0xf6cfd2, 0xfffaf0, 2.2, 4), gold1: () => queen2(0xf08a5a, 0xffdf9a, 2.1, 5),
    pink2: () => court2(0xe66a98, 0xffd3dc, [[0, 0, 1.5, .85, .9], [.95, .35, 1, .65, .35], [-.75, .5, .8, .6, .1]], 6), pink3: () => court2(0xe66a98, 0xffd3dc, [[0, 0, 1.1, .7, .55], [-.6, .3, .7, .5, .1]], 7), white2: () => court2(0xf6cfd2, 0xfffaf0, [[0, 0, 1.6, .8, .85], [-.9, .3, 1.1, .65, .4], [.7, .5, .8, .55, .1]], 8), gold2: () => court2(0xf08a5a, 0xffdf9a, [[0, 0, 1.5, .8, .85], [.85, .1, 1.1, .6, .4], [-.55, .6, .75, .5, .1]], 9), gold3: () => court2(0xf08a5a, 0xffdf9a, [[0, 0, 1.15, .7, .6]], 10),
    blue2: () => court2(0x7d74dc, 0xd9d4ff, [[0, 0, 1.5, .75, .7], [.8, .3, 1, .6, .3], [-.7, .4, .85, .55, .1]], 11) },
};
