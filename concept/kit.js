// Tools for building ruins out of the game's own shapes, so the game's light, ink lines and shadows draw them.
import * as THREE from 'three';
import { Batch, inkFill, inkLine } from '../src/client/view/ink';
import { bare, block, boulder, part, put } from '../src/client/view/shapes';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { COLORS } from '../src/client/view/palette';

export { THREE, COLORS, block, boulder };
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const rng = seed => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
export const cyl = (a, b, h, n = 16, open = false) => new THREE.CylinderGeometry(a, b, h, n, 1, open);
export const ball = (r = 1, a = 14, b = 10) => new THREE.SphereGeometry(r, a, b);
export const ring = (r, t, a = 40, b = 8, arc = Math.PI * 2) => new THREE.TorusGeometry(r, t, b, a, arc);
export const lathe = (pts, n = 24, from = 0, arc = Math.PI * 2) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), n, from, arc);
export const mix = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t).getHex();
/** A flat outline pushed out to a thickness, standing up with its back at z = 0. */
export const slab = (pts, deep, holes = []) => {
  const s = pts instanceof THREE.Shape ? pts : new THREE.Shape(pts.map(p => new THREE.Vector2(...p)));
  for (const h of holes) s.holes.push(new THREE.Path(h.map(p => new THREE.Vector2(...p))));
  return new THREE.ExtrudeGeometry(s, { depth: deep, bevelEnabled: false, curveSegments: 10 });
};
export const tube = (pts, r, seg = 24, n = 7) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(...p))), seg, r, n);

const FLAT = { stencilWrite: true, stencilRef: 0, stencilWriteMask: 4, stencilZPass: THREE.ReplaceStencilOp };
const floorFill = inkFill(FLAT), floorLine = inkLine(FLAT);

// ---- leaves that climb: each is one small folded leaf, placed many times ----
const leafShape = (() => {
  const s = new THREE.Shape(); s.moveTo(0, -.5); s.bezierCurveTo(.3, -.55, .62, -.25, .42, .05); s.bezierCurveTo(.3, .28, .1, .35, 0, .62); s.bezierCurveTo(-.1, .35, -.3, .28, -.42, .05); s.bezierCurveTo(-.62, -.25, -.3, -.55, 0, -.5);
  return part(new THREE.ExtrudeGeometry(s, { depth: .08, bevelEnabled: false, curveSegments: 3 }), 0xffffff);
})();
const tinted = color => { const g = leafShape.clone(), c = new THREE.Color(color), a = g.getAttribute('color'); for (let i = 0; i < a.count; i++) a.setXYZ(i, c.r, c.g, c.b); return g; };

export class Ruin {
  constructor(turn, seed) {
    this.group = new THREE.Group(); this.turn = turn; this.group.rotation.y = turn; this.r = rng(seed);
    this.solids = []; this.floors = []; this.brights = []; this.leaves = new Map();
    /** Round spots nobody walks through, and round spots where nothing grows. */
    this.feet = []; this.bare = []; this.steps = [];
  }
  between(a, b) { return a + (b - a) * this.r(); }
  pick(list) { return list[Math.floor(this.r() * list.length)]; }
  made(shape, color, at = [0, 0, 0], rot = [0, 0, 0], size = 1) { return part(put(shape.index ? shape.toNonIndexed() : shape, at, rot, size), color); }
  add(...a) { this.solids.push(this.made(...a)); }
  mark(...a) { this.solids.push(bare(this.made(...a))); }
  glow(...a) { this.brights.push(this.made(...a)); }
  gleam(...a) { this.brights.push(bare(this.made(...a))); }
  floor(...a) { this.floors.push(this.made(...a)); }
  foot(x, z, r) { if (r > .8) for (let i = 0; i < 8; i++) this.feet.push([x + Math.cos(i * .785) * (r - .6), z + Math.sin(i * .785) * (r - .6), .6]); this.feet.push([x, z, Math.min(r, .8)]); this.bare.push([x, z, r + .05]); }
  /** A row of round spots along a wall. */
  footing(x0, z0, x1, z1, r) { const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / (r * 1.1))); for (let i = 0; i <= n; i++) this.foot(x0 + (x1 - x0) * i / n, z0 + (z1 - z0) * i / n, r); }
  /** Ground covered by a floor: nothing grows there, but people walk on it. */
  cover(x0, z0, x1, z1, r = .45) { for (let x = x0 + r * .7; x <= x1 - r * .6; x += r) for (let z = z0 + r * .7; z <= z1 - r * .6; z += r) this.bare.push([x, z, r]); }
  /** Raised ground that people walk up on. */
  step(test, y) { this.steps.push([test, y]); }

  /** Rows of cut stone from one point to another. `top(t)` says how high it still stands, and `hole(t, y)` what is missing. */
  wall(x0, z0, x1, z1, top, { deep = .5, tall = .36, long = .72, colors, hole = () => false, moss = 0, jitter = .02 } = {}) {
    const all = Math.hypot(x1 - x0, z1 - z0), turn = Math.atan2(-(z1 - z0), x1 - x0), tops = [];
    const high = Math.max(...Array.from({ length: 30 }, (_, i) => top(i / 29)));
    for (let row = 0; row * tall < high; row++) {
      let a = row % 2 ? -long * .5 : 0;
      while (a < all - .05) {
        const wide = long * this.between(.82, 1.2), from = Math.max(0, a), to = all - (a + wide) < .22 ? all : a + wide, mid = (from + to) / 2, t = mid / all, y = (row + .5) * tall;
        a = to === all ? all : a + wide;
        if (to - from < .12 || y > top(t) || hole(t, y, mid)) continue;
        const px = x0 + (x1 - x0) * t, pz = z0 + (z1 - z0) * t, off = this.between(-jitter, jitter);
        this.add(block(to - from - .012, tall - .01, deep, .035), this.pick(colors), [px + Math.sin(turn) * off, y, pz + Math.cos(turn) * off], [0, turn, 0]);
        if (y + tall > top(Math.min(1, t)) || y + tall > high) tops.push([px, y + tall / 2, pz, to - from, turn]);
      }
    }
    if (moss) for (const [x, y, z, wide, t] of tops) if (this.r() < moss) this.moss(x, y, z, wide * .52, deep * .55, t);
    this.footing(x0, z0, x1, z1, deep * .62);
    return tops;
  }
  /** A soft cushion that lies on top of a stone and hangs a little over its edge. */
  moss(x, y, z, rx, rz, turn = 0, colors = [0xa3c763, 0x82bc5c, 0x67a457]) {
    const n = 9, pts = [], c = this.pick(colors);
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, k = this.between(.86, 1.12); pts.push([Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** .6 * rx * k, Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** .6 * rz * k]); }
    this.add(slab(pts, .055), c, [x, y - .005, z], [-Math.PI / 2, 0, 0].map((v, i) => i === 1 ? turn : v));
    // drips down the front
    for (let i = 0; i < 2; i++) { const u = this.between(-.7, .7) * rx, h = this.between(.1, .26), w = this.between(.07, .13); this.add(ball(1, 8, 6), c, [x + Math.cos(turn) * u + Math.sin(turn) * rz * .93, y - h * .4, z - Math.sin(turn) * u + Math.cos(turn) * rz * .93], [0, turn, 0], [w, h, .04]); }
  }
  /** Leaves over a patch of surface. `at(u, v)` gives a point and the way it faces. */
  ivy(count, at, { colors = [0x3a8152, 0x67a457, 0x82bc5c, 0x4f9450], size = .2, keep = () => true, droop = true } = {}) {
    for (let i = 0; i < count; i++) {
      const u = this.r(), v = this.r(); if (!keep(u, v)) continue;
      const { p, n } = at(u, v), out = V(...n).normalize(), up = droop ? V(this.between(-.6, .6), -1, this.between(-.3, .3)) : V(this.between(-1, 1), this.between(-1, 1), this.between(-1, 1));
      out.x += this.between(-.3, .3); out.y += this.between(0, .45); out.z += this.between(-.3, .3); out.normalize();
      const right = V(0, 0, 0).crossVectors(up, out).normalize(), top = V(0, 0, 0).crossVectors(out, right), s = size * this.between(.75, 1.25);
      const m = new THREE.Matrix4().makeBasis(right, top, out).scale(V(s, s, s)).setPosition(V(...p).addScaledVector(out, .02));
      const c = this.pick(colors); if (!this.leaves.has(c)) this.leaves.set(c, []); this.leaves.get(c).push(m);
    }
  }
  /** A vine that hangs from a point, along a line of points, thinning out. */
  vine(pts, face, { count = 26, spread = .13, ...rest } = {}) {
    const curve = new THREE.CatmullRomCurve3(pts.map(p => V(...p)));
    this.ivy(count, (u, v) => { const t = u ** 1.15, p = curve.getPoint(t), w = spread * (1.15 - t * .75), side = V(0, 1, 0).cross(V(...face)).normalize(); p.addScaledVector(side, (v * 2 - 1) * w).y += this.between(-.05, .05); return { p: [p.x, p.y, p.z], n: face }; }, rest);
  }
  /** A stone arch of wedges. It stands in the x-y plane, and `from` and `to` say which part is left, in turns of half a circle from the right. */
  arch(x, y, z, r, thick, deep, n, colors, { from = 0, to = 1, squash = 1, begin = 0, end = Math.PI, turn = 0 } = {}) {
    for (let i = 0; i < n; i++) {
      if ((i + .5) / n < from || (i + .5) / n > to) continue;
      const a = begin + (end - begin) * i / n + .008, b = begin + (end - begin) * (i + 1) / n - .008, m = (a + b) / 2, P = (q, k) => [Math.cos(q) * k, Math.sin(q) * k * squash];
      this.add(slab([P(a, r), P(a, r + thick), P(m, r + thick * 1.02), P(b, r + thick), P(b, r), P(m, r * .995)], deep), colors[i % colors.length], [x - Math.sin(turn) * deep / 2, y, z - Math.cos(turn) * deep / 2], [0, turn, 0]);
    }
  }
  /** Small carved lines, three rows for the three things the tablet asks. */
  words(x, y, z, wide, gap, color, rot = [0, 0, 0], thick = .045) {
    const turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot, 'YXZ'));
    [.92, .8, 1].forEach((k, row) => {
      let a = -wide * k / 2; const end = wide * k / 2;
      while (a < end - .05) { const w = Math.min(end - a, this.between(.1, .24)), p = V(a + w / 2, (1 - row) * gap, 0).applyQuaternion(turn); this.gleam(new THREE.BoxGeometry(w - .035, thick, .02), color, [x + p.x, y + p.y, z + p.z], rot); a += w; }
    });
  }
  rubble(x, z, size, colors) { this.add(block(size * 1.3, size * .8, size, .05), this.pick(colors), [x, size * .28, z], [this.between(-.25, .25), this.between(0, 3), this.between(-.25, .25)]); this.foot(x, z, size * .6); }

  build() {
    const shape = list => mergeGeometries(list);
    if (this.floors.length) { const g = shape(this.floors); for (const p of [floorFill, floorLine]) { const m = new THREE.Mesh(g, p); m.frustumCulled = false; this.group.add(m); } }
    const one = [new THREE.Matrix4()];
    if (this.solids.length) { const b = new Batch(shape(this.solids)); b.place(one); this.group.add(b.group); }
    if (this.brights.length) { const b = new Batch(shape(this.brights), true); b.place(one); this.group.add(b.group); }
    for (const [c, list] of this.leaves) { const b = new Batch(tinted(c)); b.place(list); this.group.add(b.group); }
    return this;
  }
  /** Another set of parts that can be shown and hidden, such as open eyes. */
  extra(draw) { const keep = [this.solids, this.brights]; this.solids = []; this.brights = []; draw(); const g = new THREE.Group(); for (const [list, bright] of [[this.solids, false], [this.brights, true]]) if (list.length) { const b = new Batch(mergeGeometries(list), bright); b.place([new THREE.Matrix4()]); g.add(b.group); } [this.solids, this.brights] = keep; this.group.add(g); return g; }
}
