// @ts-nocheck
// New looks for the Giant Flowers: mounds, hanging, spires and queens. Each entry paints one picture, standing at 0, 0.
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

/** Blooms about as wide as a person's hood, 1 being a radius of one. */
const BLOOM = {
  daisy: (c, l) => [...ring(11, 1, .42, c, .2, { bend: .15, cup: .08 }, l), ...heart(.33, 0xf2b63d)],
  cup: (c, l) => [...ring(5, .95, 1.05, c, .35, { tip: .3 }, l), ...ring(4, .68, .85, C(c).lerp(C(0xffd9b0), .28).getHex(), .8, { tip: .3 }, l, .5), ...heart(.2, 0xf6cf62, 8)],
  full: (c, l) => [...ring(9, 1, .6, c, .22, {}, l), ...ring(8, .76, .5, C(c).lerp(C(0xffe9ee), .22).getHex(), .6, {}, l, .3, .06), ...ring(6, .5, .4, C(c).lerp(C(0xffe9ee), .4).getHex(), 1, {}, l, .1, .1), ...heart(.16, 0xf6cf62, 6)],
  star: (c, l) => [...ring(6, 1, .62, c, .3, { tip: 1.1 }, l), ...ring(6, .62, .42, C(c).lerp(C(0xf2ecff), .3).getHex(), .75, { tip: 1.1 }, l, .5), ...heart(.17, 0xfbe08a, 7)],
};
/** Lobes of leaves covered in blooms. lobes: [x, z, radius, height] */
function mound(kind, color, lobes, size, seed, second) {
  const q = seeded(seed), out = [], spots = [];
  const inside = (p, but) => lobes.some((l, i) => i !== but && ((p.x - l[0]) / l[2]) ** 2 + ((p.z - l[1]) / l[2]) ** 2 + (p.y / l[3]) ** 2 < .8);
  lobes.forEach(([x, z, r, h], k) => {
    out.push(round(new THREE.SphereGeometry(1, 26, 14, 0, 6.2832, 0, 1.7).scale(r * .9, h * .9, r * .9).translate(x, -.02, z), green(0x3c8048), c => { const n = .55 + .45 * smooth(c.p.y / h, 0, .9); times(c, n, n, n ** .8); }));
    const area = 2 * Math.PI * r * (r + h) / 2, n = Math.round(area / (size * size * 1.55));
    for (let i = 0; i < n * 1.12; i++) { const y = 1 - (i + .5) / n, a = i * 2.39996 + k, w = Math.sqrt(Math.max(0, 1 - y * y)), d = V(Math.cos(a) * w, y, Math.sin(a) * w); d.x += (q() - .5) * .16; d.y = Math.max(.1, d.y + (q() - .5) * .14); d.z += (q() - .5) * .16; d.normalize();
      const p = V(x + d.x * r, d.y * h, z + d.z * r); if (inside(p, k)) continue; spots.push([p, V(d.x / r, d.y / h, d.z / r).normalize(), q()]); }
    for (let i = 0; i < 26 * r; i++) { const a = i * 2.39996 + 1, y = .06 + .8 * q() ** 1.6, w = Math.sqrt(1 - y * y), p = V(x + Math.cos(a) * w * r * .86, y * h * .86, z + Math.sin(a) * w * r * .86); if (inside(p, k)) continue; const lit = Math.max(0, V(Math.cos(a) * w, y, Math.sin(a) * w).dot(SUN)); out.push(leaf(.62 * size / .4, .3 * size / .4, G[i % 3], lit, { bend: .6 }).applyMatrix4(mat([p.x, p.y, p.z], [.75 + .4 * q(), Math.PI / 2 - a, 0]))); }
  });
  for (const [p, n, roll] of spots) { const s = size * (.8 + .4 * ((roll * 7.3) % 1)), lit = Math.min(1, Math.max(0, n.dot(SUN) * 1.15 + .1)), face = n.clone().lerp(Y, .22).add(V((roll - .5) * .3, 0, ((roll * 5) % 1 - .5) * .3)).normalize();
    out.push(...move(BLOOM[kind](second && (roll * 3.7) % 1 > .72 ? second : color, lit), facing(p.addScaledVector(n, .03 + .1 * ((roll * 3) % 1)), face, roll * 40, s))); }
  return out;
}
/** Long stems that rise from one place and arch over, heavy with blooms that hang down. */
function hanging(kind, color, h, wide, n, seed) {
  const q = seeded(seed), out = [];
  for (let i = 0; i < n; i++) { const a = .838 + (i + .5) / n * 6.28319 + (q() - .5) * .3, r = wide * (.75 + .4 * q()), y = h * (.78 + .3 * q()), X = Math.cos(a), Z = Math.sin(a), pts = [[X * .08, -.1, Z * .08], [X * r * .16, y * .55, Z * r * .16], [X * r * .46, y * .98, Z * r * .46], [X * r * .8, y * .94, Z * r * .8], [X * r * 1.06, y * .74, Z * r * 1.06]];
    out.push(round(tube(pts, t => .075 - .045 * t, 26, 8), green(0x6aa84e))); const line = new THREE.CatmullRomCurve3(pts.map(p => V(...p))), many = 5;
    for (let j = 0; j < many; j++) { const t = .6 + j / (many - 1) * .39, p = line.getPointAt(t), s = (.56 - .06 * j) * (h / 3.2) ** .5, lit = .74 + .3 * Math.max(0, V(X, .8, Z).normalize().dot(SUN)), drop = .16 + .08 * (j % 2);
      out.push(bare(round(tube([[p.x, p.y, p.z], [p.x, p.y - drop, p.z]], () => .02, 2, 5), green(0x6aa84e)))); out.push(...move(HANG[kind](color, lit), mat([p.x, p.y - drop, p.z], [(q() - .5) * .4, q() * 6, (q() - .5) * .4], s))); }
    const k = i * 1.05 + .4; out.push(leaf(1.35 + .4 * q(), .62, G[i % 3], .75, { bend: .9 }).applyMatrix4(mat([0, .05, 0], [.6 + .35 * q(), k * 2.1, 0]))); }
  for (let i = 0; i < 7; i++) out.push(leaf(1.1, .55, G[(i + 1) % 3], .6, { bend: .5 }).applyMatrix4(mat([0, .02, 0], [1.05, i * .9, 0])));
  return out;
}
const shade = (color, lit) => c => { const k = .66 + .34 * lit; times(c, k, k * (.95 + .05 * lit), k ** .8); };
const HANG = {
  bell: (c, l) => [round(lathe([[0, .02], [.22, -.02], [.38, -.2], [.42, -.52], [.47, -.78], [.62, -.94], [.55, -.95], [.4, -.76]], 24, 20), c === 0xfaf3e4 ? [0xa99bc4, 0xeee5d6, 0xfff8ea] : tones(c), k => { const a = Math.atan2(k.p.x, k.p.z); toward(k, C(c).multiplyScalar(.7).lerp(C(0x6a4aa8), .2), (c === 0xfaf3e4 ? .22 : .35) * smooth(Math.cos(a * 5), .55, .95)); toward(k, C(0xfff6e6), .45 * smooth(-k.p.y, .74, .92)); shade(c, l)(k); }), bare(round(ball(8).scale(.09, .12, .09), green(0xf2c85a)).translate(0, -.93, 0))],
  heart: (c, l) => [...[-1, 1].map(s => round(ball(18).scale(.36, .4, .3), tones(c), shade(c, l)).rotateZ(s * .5).translate(s * .22, -.34, 0)), round(new THREE.ConeGeometry(.4, .55, 18, 4).rotateX(Math.PI).scale(1, 1, .72), tones(c), shade(c, l)).translate(0, -.75, 0), round(lathe([[0, 0], [.1, -.04], [.15, -.2], [.1, -.34], [0, -.42]], 14, 12), [0xc9b6d6, 0xfff6ee, 0xffffff]).translate(0, -.92, 0)],
  lantern: (c, l) => [...ring(4, .85, .42, c, .1, { tip: 1.3, bend: .5 }, l).map(g => g.translate(0, -.12, 0)), round(lathe([[0, -.1], [.2, -.14], [.33, -.34], [.34, -.6], [.26, -.82], [.18, -.8]], 20, 16), tones(0x8a78dc), shade(c, l)), bare(round(tube([[0, -.6, 0], [0, -1.12, 0]], () => .025, 3, 5), green(0xf6e2a0))), bare(round(ball(7).scale(.07, .07, .07), green(0xf6cf62)).translate(0, -1.14, 0))],
};
/** Several tall spires from one tuft. stems: [x, z, height, size] */
function spires(kind, color, stems, seed) {
  const q = seeded(seed), out = [];
  for (const [x, z, h, s] of stems) { const lx = (q() - .5) * .5 + x * .22, lz = (q() - .5) * .3 + z * .2, line = new THREE.CatmullRomCurve3([V(x, -.1, z), V(x + lx * .25, h * .5, z + lz * .25), V(x + lx, h, z + lz)]);
    out.push(round(tube(line.points.map(p => p.toArray()), t => .09 - .06 * t, 20, 8), green(0x5aa052)));
    const n = Math.round(h * (kind === 'glove' ? 10 : 9.5) / s), from = .24;
    for (let i = 0; i < n; i++) { const t = i / (n - 1), p = line.getPointAt(from + (1 - from) * t), a = i * 2.39996, k = s * (.36 * (1 - t) ** .75 + .07), d = V(Math.cos(a), .15 + .75 * t * t, Math.sin(a)).normalize(), lit = Math.min(1, Math.max(0, d.dot(SUN) * .9 + .35)), c = C(color).lerp(C(0xfff2e6), .25 * (1 - t) * q()).lerp(C(0x9fc46a), .5 * smooth(t, .86, 1)).getHex();
      if (t > .9) out.push(bare(round(ball(8).scale(k * .8, k * 1, k * .8), tones(c), shade(c, lit)).translate(p.x + d.x * k * .5, p.y, p.z + d.z * k * .5))); else out.push(...move(SPIRE[kind](c, lit), facing(p.clone().addScaledVector(d, .1), d, q() * 6, k))); } 
    for (let i = 0; i < 3; i++) out.push(leaf(.9 - .15 * i, .36, G[i % 3], .7).applyMatrix4(mat([x + lx * .05 * i, .25 + .28 * i, z], [.8, q() * 6.28, 0]))); }
  for (let i = 0; i < 9; i++) out.push(leaf(1.3 + .3 * q(), .6, G[i % 3], .6 + .3 * (i % 2)).applyMatrix4(mat([0, .03, 0], [.8 + .35 * q(), i * 2.4, 0])));
  return out;
}
const SPIRE = {
  rosette: (c, l) => [...ring(5, 1.05, .95, c, .5, { tip: .35, rows: 9, sides: 10 }, l), ...ring(4, .5, .5, C(c).lerp(C(0xffffff), .45).getHex(), .8, { rows: 6, sides: 6 }, l), bare(round(ball(7).scale(.16, .16, .16), green(0xf6cf62)).translate(0, .16, 0))],
  glove: (c, l) => move([round(lathe([[0, 0], [.2, .03], [.32, .3], [.4, .8], [.52, 1.2], [.74, 1.42], [.62, 1.4], [.34, 1.1], [.2, .8]], 18, 18), tones(c), k => { toward(k, C(0xfff0e0), .5 * smooth(k.p.y, 1.2, 1.42)); shade(c, l)(k); })], mat([0, 0, 0], [0, 0, 0], .95)),
};
/** One very wide bloom that lies low on its leaves. size: its radius */
function queen(color, inner, size, seed, high = .3) {
  const q = seeded(seed), out = [], mix = k => C(color).lerp(C(inner), k).getHex(), fine = { rows: 26, sides: 22, tip: .55, belly: .66 };
  for (let i = 0; i < 9; i++) out.push(leaf(size * (1.15 + .2 * q()), size * .62, G[i % 3], .8, { bend: .1, rows: 14 }).applyMatrix4(mat([0, .06, 0], [1.5 + .06 * q(), i * .698 + .2, 0])));
  out.push(round(tube([[0, -.1, 0], [0, high + .1, 0]], () => size * .16, 4, 12), green(0x58a052)));
  const flower = [...ring(10, size, size * .56, mix(0), .2, { ...fine, bend: -.25 }), ...ring(9, size * .86, size * .5, mix(.25), .42, { ...fine, bend: -.35 }, .98, .35, .06), ...ring(8, size * .68, size * .44, mix(.5), .66, { ...fine, bend: -.4 }, 1, .1, .1), ...ring(6, size * .5, size * .38, mix(.75), .86, { ...fine, bend: -.4 }, 1, .4, .12), ...heart(size * .21, 0xf2b63d, 34).map(g => g.translate(0, size * .16, 0))];
  return [...out, ...move(flower, mat([0, high + .12, 0], [.3, .73, 0]))];
}
/** A few smaller ones of the same kind on short stems, some still closed. list: [x, z, height, radius, open from 0 to 1] */
function court(color, inner, list, seed) {
  const q = seeded(seed), out = [];
  for (const [x, z, h, r, open] of list) { const lx = x * .25, up = 1.35 - 1.05 * open, mix = k => C(color).lerp(C(inner), k).getHex(); out.push(round(tube([[x, -.1, z], [x + lx * .4, h * .5, z], [x + lx, h, z + z * .15]], t => .1 - .03 * t, 14, 9), green(0x58a052)));
    const f = [...ring(7, r, r * .68, mix(0), up, { tip: .5, bend: -.35 }), ...ring(6, r * .84, r * .6, mix(.35), Math.min(1.4, up + .3), { tip: .5, bend: -.35 }, 1, .4), ...(open > .4 ? [...ring(5, r * .6, r * .45, mix(.7), Math.min(1.4, up + .65), { tip: .5, bend: -.35 }, 1, .2), ...heart(r * .2, 0xf2b63d, 9)] : [])];
    out.push(round(ball(12).scale(r * .3, r * .2, r * .3), green(0x58a052)).translate(x + lx, h - .02, z + z * .15), ...move(f, mat([x + lx, h, z + z * .15], [.18 + .15 * open, .73 + (q() - .5) * .8, 0])));
    for (let i = 0; i < 3; i++) out.push(leaf(h * .95, .42, G[i], .8, { bend: .4 }).applyMatrix4(mat([x, 0, z], [.35 + .3 * q(), q() * 6.28, 0]))); }
  return out;
}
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
function queen2(color, inner, size, seed, high = .46) {
  const q = seeded(seed), out = [];
  for (let i = 0; i < 9; i++) out.push(...veined(size * (.83 + .13 * q()), size * .38, i, mat([0, .06 + .02 * (i % 3), 0], [1.53, i * .698 + .2 + .3 * (q() - .5), 0]), { bend: .1, cup: .04 }, .036));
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
  mounds: { white1: () => mound('daisy', 0xfbf6ea, [[0, 0, 1.25, 1.45], [1.15, -.75, .95, 1.05], [-.35, 1.2, .8, .75]], .42, 3), white2: () => mound('daisy', 0xfbf6ea, [[0, 0, .85, .85], [.7, .35, .55, .5]], .36, 4),
    coral1: () => mound('cup', 0xee6248, [[0, 0, 1.3, 1.35], [-.95, .95, .85, .85]], .42, 5, 0xf58f5e), coral2: () => mound('cup', 0xee6248, [[0, 0, .8, .8], [-.6, .45, .55, .5]], .36, 6, 0xf58f5e),
    pink1: () => mound('full', 0xe8709c, [[0, 0, 1.35, 1.6], [1.1, .4, .85, .9], [-.7, -1, .9, 1.1]], .46, 7, 0xf09ab8), pink2: () => mound('full', 0xe8709c, [[0, 0, .9, .9]], .4, 8, 0xf09ab8),
    blue1: () => mound('star', 0x8579e0, [[0, 0, 1.2, 1.3], [.9, -.9, 1, 1.15], [1.1, .7, .7, .65]], .4, 9, 0x6f8fe6), blue2: () => mound('star', 0x8579e0, [[0, 0, .8, .75], [-.55, -.45, .6, .6]], .34, 10, 0x6f8fe6) },
  hanging: { heart1: () => hanging('heart', 0xe8608f, 3.3, 2.2, 8, 3), heart2: () => hanging('heart', 0xe8608f, 2.2, 1.5, 6, 4), bell1: () => hanging('bell', 0xfaf3e4, 3.6, 2.2, 8, 11), bell2: () => hanging('bell', 0xfaf3e4, 2.3, 1.45, 6, 6), lamp1: () => hanging('lantern', 0xf0705a, 3.1, 2.2, 8, 7), lamp2: () => hanging('lantern', 0xf0705a, 2.1, 1.4, 6, 8), blue1: () => hanging('bell', 0x8478e4, 3.4, 2.1, 8, 9), blue2: () => hanging('bell', 0x8478e4, 2.2, 1.4, 6, 10) },
  spires: { rose1: () => spires('rosette', 0xe8709c, [[0, 0, 4.4, 1.15], [.75, .3, 3.4, 1], [-.7, .25, 3.8, 1.05], [.15, .75, 2.5, .9]], 3), rose2: () => spires('rosette', 0xe8709c, [[0, 0, 2.8, .95], [.55, .2, 2, .85]], 4), blue1: () => spires('rosette', 0x6f74de, [[0, 0, 4.7, 1.05], [-.65, .3, 3.5, 1], [.7, -.1, 4, 1], [.35, .7, 2.7, .9], [-.3, .8, 2, .8]], 5), blue2: () => spires('rosette', 0x6f74de, [[0, 0, 3, .95], [-.5, .3, 2.1, .8]], 6),
    cream1: () => spires('glove', 0xf7c98f, [[0, 0, 4.1, 1.15], [.7, .2, 3.2, 1], [-.6, .4, 2.6, .95]], 7), cream2: () => spires('glove', 0xf7c98f, [[0, 0, 2.6, .95], [.5, .3, 1.9, .85]], 8), plum1: () => spires('glove', 0xb765c4, [[0, 0, 4.3, 1.15], [-.7, .1, 3.3, 1], [.6, .4, 2.9, 1]], 9), white2: () => spires('rosette', 0xfaf3ea, [[0, 0, 3.4, 1], [.6, .1, 2.6, .9], [-.45, .45, 2, .85]], 10) },
  queens: { pink1: () => queen(0xe66a98, 0xffd3dc, 2.5, 3), white1: () => queen(0xf6cfd2, 0xfffaf0, 2.2, 4), gold1: () => queen(0xf08a5a, 0xffdf9a, 2.1, 5),
    pink2: () => court(0xe66a98, 0xffd3dc, [[0, 0, 1.5, .85, .9], [.95, .35, 1, .65, .35], [-.75, .5, .8, .6, .1]], 6), pink3: () => court(0xe66a98, 0xffd3dc, [[0, 0, 1.1, .7, .55], [-.6, .3, .7, .5, .1]], 7), white2: () => court(0xf6cfd2, 0xfffaf0, [[0, 0, 1.6, .8, .85], [-.9, .3, 1.1, .65, .4], [.7, .5, .8, .55, .1]], 8), gold2: () => court(0xf08a5a, 0xffdf9a, [[0, 0, 1.5, .8, .85], [.85, .1, 1.1, .6, .4], [-.55, .6, .75, .5, .1]], 9), gold3: () => court(0xf08a5a, 0xffdf9a, [[0, 0, 1.15, .7, .6]], 10),
    blue2: () => court(0x7d74dc, 0xd9d4ff, [[0, 0, 1.5, .75, .7], [.8, .3, 1, .6, .3], [-.7, .4, .85, .55, .1]], 11) },
  queens5: { pink1: () => queen2(0xe66a98, 0xffd3dc, 2.5, 3), white1: () => queen2(0xf6cfd2, 0xfffaf0, 2.2, 4), gold1: () => queen2(0xf08a5a, 0xffdf9a, 2.1, 5),
    pink2: () => court2(0xe66a98, 0xffd3dc, [[0, 0, 1.5, .85, .9], [.95, .35, 1, .65, .35], [-.75, .5, .8, .6, .1]], 6), pink3: () => court2(0xe66a98, 0xffd3dc, [[0, 0, 1.1, .7, .55], [-.6, .3, .7, .5, .1]], 7), white2: () => court2(0xf6cfd2, 0xfffaf0, [[0, 0, 1.6, .8, .85], [-.9, .3, 1.1, .65, .4], [.7, .5, .8, .55, .1]], 8), gold2: () => court2(0xf08a5a, 0xffdf9a, [[0, 0, 1.5, .8, .85], [.85, .1, 1.1, .6, .4], [-.55, .6, .75, .5, .1]], 9), gold3: () => court2(0xf08a5a, 0xffdf9a, [[0, 0, 1.15, .7, .6]], 10),
    blue2: () => court2(0x7d74dc, 0xd9d4ff, [[0, 0, 1.5, .75, .7], [.8, .3, 1, .6, .3], [-.7, .4, .85, .55, .1]], 11) },
};
