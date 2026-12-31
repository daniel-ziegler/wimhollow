// @ts-nocheck
// The four birches: upswept bunches of leaves that narrow to a point, with white branches and pieces of the trunk between them.
import { THREE, V, MID, seeded, round, ball, tube, smooth, bare, part, toward, noise, RX, RZ, DX, DZ, TOCAM, SUN } from './kit';
const C = c => new THREE.Color(c), H = 8.3, TAU = 6.28319, FROM = TOCAM, G = 2.39996;
/** From right on the screen, up and toward the viewer. */
const P = (r, y, u) => V(r * RX + u * DX, y, r * RZ + u * DZ);
const wide = t => .22 * (1 - .8 * t) + .15 * Math.exp(-t * 26);
/** The trunk with its marks. */
function trunkOf(k) {
  const q = seeded(60 + k), lean = (q() - .5) * .3, h = H, pts = [[0, -.15, 0], [lean * .1, h * .3, 0], [lean * .8, h * .65, (q() - .5) * .3], [lean, h, 0]];
  const trunk = round(tube(pts, wide, 60, 26), [0x8f94a8, 0xf3ecdf, 0xfffcf2], c => { const a = Math.atan2(c.p.x, c.p.z), y = c.p.y, low = 1 - smooth(y + .3 * noise(a * 2 + 20, y * 3 + 30, 5), .15, .75); toward(c, C(0x4b4450), .8 * low); }, true);
  const marks = Array.from({ length: 26 }, (_, i) => { const y = .5 + i / 26 * 6.6 + q() * .2, t = y / h, a = .73 + (q() - .5) * 2.6, w = .22 * (1 - .8 * t) + .16 * Math.exp(-t * 26), cx = lean * smooth(t, 0, 1) * (t < .65 ? t * .95 : 1); return bare(part(ball(8).scale(.05 + .1 * q(), .028 + .035 * q(), .022).rotateY(a), 0x4b4450).translate(cx + Math.sin(a) * w, y, Math.cos(a) * w)); });
  const line = new THREE.CatmullRomCurve3(pts.map(p => V(...p)));
  return { parts: [trunk, ...marks], on: y => line.getPointAt(Math.min(1, Math.max(0, (y + .15) / (h + .15)))) };
}
/** A branch: it runs up inside the trunk first and then bends out of it, so that both are one piece of wood. bends: [how far out, how far up] from where it leaves. */
function limb(tree, y0, a, bends, thick = .62, q) {
  const out = V(Math.sin(a) * DX + Math.cos(a) * RX, 0, Math.sin(a) * DZ + Math.cos(a) * RZ), side = V(-out.z, 0, out.x), low = tree.on(y0 - .55), mid = tree.on(y0 - .2), base = tree.on(y0), r0 = wide(y0 / H) * thick;
  const pts = [low, mid, ...bends.map(([o, y], i) => base.clone().addScaledVector(out, o).addScaledVector(side, (q() - .5) * .12 * i).setY(y0 + y))], line = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  const wood = round(tube(pts.map(p => p.toArray()), t => r0 * (1 - .86 * t ** .8) + .012, 26, 10), [0x8f94a8, 0xf0e8dc, 0xfffcf2], c => { const d = Math.hypot(c.p.x - base.x, c.p.z - base.z); toward(c, C(0x8d7475), .85 * smooth(d, .3, 1.15)); }, true);
  return { wood, line, out, side };
}

/** Leaves as flat pictures of themselves: one lighter and one darker half, and a thin rim close to their own color. */
class Leaves {
  pos = []; col = []; mid = [];
  constructor(tones) { this.tones = tones.map(c => { const n = C(0).setHex(c, THREE.LinearSRGBColorSpace); return [n.r, n.g, n.b]; }); }
  /** at: where its stem is, dir: where it points, light: from -1 (shade) to 1 (sun). */
  add(at, dir, long, wid, light, q) {
    const T = this.tones, f = Math.min(T.length - 1, Math.max(0, Math.round((1 - light) / 2 * (T.length - 1) + (q() - .5) * .7))), c = T[f], under = T[Math.min(T.length - 1, f + 2)];
    const n = FROM.clone().add(V(q() - .5, q() - .5, q() - .5).multiplyScalar(.9)).normalize(), d = dir.clone().addScaledVector(n, -dir.dot(n)); if (d.lengthSq() < .01) return; d.normalize(); const s = d.clone().cross(n).normalize();
    const lit = s.dot(SUN) > 0 ? 1 : -1, shape = [[0, 0], [.34, .16], [.5, .38], [.38, .66], [0, 1]];
    const middle = at.clone().addScaledVector(d, long * .5), draw = (grow, back, colorOf) => { const p = shape.map(([x, y]) => [x * wid + (x ? grow : 0), (y - .5) * (long + grow * 2.4) + long * .5]), put = (x, y) => at.clone().addScaledVector(s, x).addScaledVector(d, y).addScaledVector(n, Math.abs(x) * .25).addScaledVector(FROM, back);
      for (const m of [1, -1]) for (let i = 1; i < 4; i++) for (const [x, y] of [p[0], p[i], p[i + 1]]) { const v = put(x * m, y); this.pos.push(v.x, v.y, v.z); this.mid.push(middle.x, middle.y, middle.z); this.col.push(...colorOf(m)); } };
    draw(0, 0, m => c.map(v => Math.min(1, v * (m === lit ? 1.035 : .925))));
    draw(.011, -.02, () => c.map((v, i) => v * .45 + under[i] * .42));
  }
  mesh(s) {
    const g = new THREE.BufferGeometry(); for (const [name, list] of [['position', this.pos], ['color', this.col], ['aMiddle', this.mid]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, 3));
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, toneMapped: false })); m.position.set(MID, 0, MID); m.scale.setScalar(s); m.frustumCulled = false; m.leaves = true; return m;
  }
}
const GREENS = [
  [0xe2e68a, 0xbfd468, 0x96bd5a, 0x72a655, 0x538e52, 0x3f774f, 0x27584a],
  [0xd6e488, 0xafcd66, 0x88b85b, 0x66a057, 0x4a8854, 0x377152, 0x23544a],
  [0xe9e588, 0xcad468, 0xa2be5a, 0x7ca653, 0x5b8e50, 0x44754e, 0x2a5a48],
  [0xd0e492, 0xa8cf74, 0x82b965, 0x5fa15e, 0x468958, 0x347252, 0x215349]];
const lightAt = (n, y, low = 3.2, top = 9) => n.dot(SUN) * .85 + ((y - low) / (top - low) - .5) * .95 - .1;

/** Leaves right in front of the trunk, from one height to another, where it would shine through as white specks. */
function cover(L, tree, y0, y1, many, light, q) { for (let i = 0; i < many; i++) { const v = (i + .5) / many, m = (i * .618) % 1 - .5; L.add(tree.on(y0 + (y1 - y0) * v).add(P(m * .3, .12 + (i % 3) * .05, 0)).addScaledVector(FROM, .3), P(m * 2.2, .35 + .4 * q(), 0), .26, .17, light(v) + .25 * m * -1, q); } }

/** The bunches begin well away from the trunk, so the lower limbs and pieces of the trunk show in front of dark leaves behind them. */
function treetop(k, q, tree, L) {
  const wood = [], n = 19, flip = k % 2 ? Math.PI : 0;
  for (let i = 0; i < n; i++) { const t = i / (n - 1), y0 = 3.15 + 4.35 * t, front = Math.PI / 2; let a = i * G + k * .9 + flip;
    // Those that would come straight at the viewer go to a side instead, all but a few, so that the trunk isn't covered.
    const off = Math.atan2(Math.sin(a - front), Math.cos(a - front)); if (Math.abs(off) < .75 && i % 7 !== 5 && t < .85) a = front + (off < 0 ? -1 : 1) * (.8 + .5 * Math.abs(off));
    const far = (1.42 * (1 - t) ** .75 * (.82 + .18 * smooth(t, 0, .25)) + .14) * (.9 + .2 * q()), up = 1.4 + .3 * q() - .25 * t;
    const b = limb(tree, y0, a, [[far * .36, up * .26], [far * .8, up * .6], [far * 1.08, up * 1.1]], .72, q); if (t < .9) wood.push(b.wood);
    const from = .52 - .16 * t, m = 80 - Math.round(22 * t);
    for (let j = 0; j < m; j++) { const s = j / m, v = Math.min(1, from + (1.02 - from) * s), p = b.line.getPointAt(v), tan = b.line.getTangentAt(v), g = j * G, fat = (.41 - .12 * t) * Math.sin(Math.PI * (.1 + .86 * s)) ** .7, d = b.side.clone().multiplyScalar(Math.cos(g)).addScaledVector(b.out, Math.sin(g) * .8 + .25);
      const w = p.clone().addScaledVector(d, fat).addScaledVector(tan, s > .95 ? .1 : 0), nor = d.clone().addScaledVector(b.out, .8).add(V(0, .35, 0)).normalize(); if (nor.dot(FROM) < -.4) continue;
      L.add(w, tan.clone().multiplyScalar(.9).addScaledVector(d, .75), .23 * (.88 + .28 * q()), .145, lightAt(nor, w.y, 3.6, 9) - .75 + 1.25 * s, q); }
    // over the outer half of the limb, which would lie on top of its own leaves otherwise
    for (let j = 0; j < 22; j++) { const s = j / 21, v = Math.min(1, from + .06 + (1 - from) * s), p = b.line.getPointAt(v), tan = b.line.getTangentAt(v), m = j % 2 ? 1 : -1; L.add(p.clone().addScaledVector(FROM, .2 + .04 * q()).add(P(m * .05, 0, 0)), tan.clone().add(P(m * .55, 0, 0)), .23, .15, lightAt(b.out.clone().add(V(0, .5, 0)).normalize(), p.y, 3.6, 9) - .5 + 1.1 * s, q); } }
  // dark leaves behind the trunk, against which the pale wood shows
  for (let i = 0; i < 300; i++) { const v = i / 300, y = 4.1 + 4.1 * v, r = (((i * .618) % 1) - .5) * 2 * (.72 - .42 * v) * smooth(v, -.12, .15); L.add(tree.on(y).add(P(r, 0, -.32 - .1 * q())), P(r * 1.2, .7, 0), .25, .16, -.8 + .45 * v, q); }
  for (let i = 0; i < 60; i++) { const v = i / 60, a = i * G, p = tree.on(8.3).add(V(Math.cos(a) * .32 * Math.sin(Math.PI * (.1 + .7 * v)), .75 - 1.3 * v, Math.sin(a) * .32 * Math.sin(Math.PI * (.1 + .7 * v)))); L.add(p, V(Math.cos(a) * .6, 1, Math.sin(a) * .6), .27, .16, .9 - .8 * v, q); }
  cover(L, tree, 7.6, 8.4, 16, v => .2 + .6 * v, q);
  return wood;
}
export const birchSprites = () => Object.fromEntries([0, 1, 2, 3].map(k => ['birch' + (k + 1), { anchor: [0, 0], radius: 3, make: A => { const s = .92 + .24 * ((k * .618) % 1), q = seeded(300 + k * 17), tree = trunkOf(k), L = new Leaves(GREENS[k]), wood = treetop(k, q, tree, L); A.many([...tree.parts, ...wood], [[0, 0, s]]); A.adds.push(L.mesh(s)); } }]));
