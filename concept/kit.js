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

// ---- cutting finished parts ----
/** A part as loose triangles: [three points, color]. */
const soup = g => { const p = g.getAttribute('position'), c = g.getAttribute('color'), out = []; for (let i = 0; i < p.count; i += 3) out.push([[0, 1, 2].map(k => V(p.getX(i + k), p.getY(i + k), p.getZ(i + k))), [c.getX(i), c.getY(i), c.getZ(i)]]); return out; };
/** Keeps what lies below a plane. The cut is closed with a flat face unless `inner` is false. */
function clip(tris, n, d, inner) {
  const out = [], edges = [];
  for (const [pts, color] of tris) {
    const far = pts.map(p => p.dot(n) - d); if (far.every(f => f <= 1e-6)) { out.push([pts, color]); continue; } if (far.every(f => f >= -1e-6)) continue;
    const poly = [], on = []; for (let i = 0; i < 3; i++) { const j = (i + 1) % 3; if (far[i] <= 0) poly.push(pts[i]); if (far[i] > 0 !== far[j] > 0) { const q = pts[i].clone().lerp(pts[j], far[i] / (far[i] - far[j])); poly.push(q); on.push(q); } }
    for (let i = 1; i < poly.length - 1; i++) out.push([[poly[0], poly[i], poly[i + 1]], color]); if (on.length === 2 && on[0].distanceToSquared(on[1]) > 1e-10) edges.push([...on, color]);
  }
  if (inner === false || !edges.length) return out;
  const key = p => `${Math.round(p.x * 2e3)},${Math.round(p.y * 2e3)},${Math.round(p.z * 2e3)}`, up = new Map(), root = k => { while (up.get(k) !== k) k = up.get(k); return k; };
  for (const [a, b] of edges) { for (const k of [key(a), key(b)]) if (!up.has(k)) up.set(k, k); up.set(root(key(a)), root(key(b))); }
  const loops = new Map(); for (const e of edges) { const k = root(key(e[0])); if (!loops.has(k)) loops.set(k, []); loops.get(k).push(e); }
  for (const loop of loops.values()) { const mid = V(0, 0, 0); for (const [a, b] of loop) mid.add(a).add(b); mid.divideScalar(loop.length * 2); const c = inner === null ? loop[0][2].map((v, i) => v * [.86, .83, .88][i]) : new THREE.Color(inner).toArray();
    for (const [a, b] of loop) { const face = b.clone().sub(a).cross(mid.clone().sub(a)).dot(n) > 0; out.push([face ? [a, b, mid] : [b, a, mid], c]); } }
  return out;
}
function finish(tris) {
  if (!tris.length) return null; const pos = [], col = []; for (const [pts, c] of tris) for (const p of pts) { pos.push(p.x, p.y, p.z); col.push(...c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); const done = part(g, 0xffffff); done.setAttribute('color', new THREE.BufferAttribute(new Float32Array(col), 3)); return done;
}
/** Cuts a part along a jagged line, strip by strip, so that the pieces still meet. */
function jag(g, line, across, up, inner) {
  const flat = !g.getAttribute('aOut').array.some(v => v), all = soup(g), ends = [[line[0][0] - 50, line[0][1]], ...line, [line.at(-1)[0] + 50, line.at(-1)[1]]], out = [], unit = V(0, 0, 0).setComponent(across, 1); g.computeBoundingBox(); const lo = g.boundingBox.min.getComponent(across), hi = g.boundingBox.max.getComponent(across);
  for (let i = 1; i < ends.length; i++) { const [a, b] = ends[i - 1], [c, d] = ends[i]; if (c - a < 1e-3 || c < lo || a > hi) continue; const n = V(0, 0, 0).setComponent(across, b - d).setComponent(up, c - a).normalize(), at = V(0, 0, 0).setComponent(across, a).setComponent(up, b); out.push(...clip(clip(clip(all, n, at.dot(n), inner), unit, c, false), unit.clone().negate(), -a, false)); }
  const done = finish(out); return done && flat ? bare(done) : done;
}

export class Ruin {
  constructor(turn, seed) {
    this.group = new THREE.Group(); this.turn = turn; this.group.rotation.y = turn; this.r = rng(seed);
    this.solids = []; this.floors = []; this.brights = []; this.leaves = new Map();
    /** Round spots nobody walks through, and round spots where nothing grows. */
    this.feet = []; this.bare = []; this.steps = []; this.fallen = [];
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

  // ---- time and weather ----
  /** Breaks everything above a jagged line. `line` lists [across, up], and beyond its ends it goes on level. Small stones go as a whole and are kept in `fallen`, larger parts are cut through. */
  broke(line, { across = 0, up = 1, where = () => true, from = 0, small = .85, inner = null, floors = false } = {}) {
    const high = u => { if (u <= line[0][0]) return line[0][1]; for (let i = 1; i < line.length; i++) if (u <= line[i][0]) { const [a, b] = line[i - 1], [c, d] = line[i]; return b + (d - b) * (u - a) / Math.max(1e-6, c - a); } return line.at(-1)[1]; };
    const pass = (list, start = 0) => list.flatMap((g, i) => {
      if (i < start) return [g]; g.computeBoundingBox(); const { min, max } = g.boundingBox, c = min.clone().add(max).multiplyScalar(.5), size = max.clone().sub(min); if (!where(c.x, c.y, c.z, size)) return [g];
      const mu = min.getComponent(across), xu = max.getComponent(across), low = Math.min(high(mu), high(xu), ...line.filter(([u]) => u > mu && u < xu).map(p => p[1]));
      if (max.getComponent(up) <= low) return [g];
      if (Math.max(size.x, size.y, size.z) < small) { if (c.getComponent(up) < high(c.getComponent(across)) + this.between(-.12, .12)) return [g]; if (Math.min(size.x, size.y, size.z) > .09) this.fallen.push(g); return []; }
      const cut = jag(g, line, across, up, inner); return cut ? [cut] : [];
    });
    if (floors) { this.floors = pass(this.floors); this.bare = this.bare.filter(([x, z]) => (up === 2 ? z : x) < high(across ? z : x) + .1); return; }
    this.solids = pass(this.solids, from); this.brights = pass(this.brights);
    for (const [c, list] of this.leaves) this.leaves.set(c, list.filter(m => { const p = [m.elements[12], m.elements[13], m.elements[14]]; return !where(...p, V(.2, .2, .2)) || p[up] < high(p[across]) - .05; }));
    for (const m of this.group.children.filter(m => m.isMesh)) { m.updateMatrix(); const b = new THREE.Box3().setFromBufferAttribute(m.geometry.getAttribute('position')).applyMatrix4(m.matrix), c = b.getCenter(V(0, 0, 0)); if (where(c.x, c.y, c.z, b.getSize(V(0, 0, 0))) && c.getComponent(up) > high(c.getComponent(across)) - .05) this.group.remove(m); }
  }
  /** Lays stones that broke off on the ground, inside a rectangle. */
  drop(n, x0, z0, x1, z1, list = this.fallen) {
    for (let i = 0; i < n && list.length; i++) { const g = list[Math.floor(this.r() * list.length)].clone(); g.computeBoundingBox(); const c = g.boundingBox.getCenter(V(0, 0, 0)), s = g.boundingBox.getSize(V(0, 0, 0)), x = this.between(x0, x1), z = this.between(z0, z1), low = Math.min(s.x, s.y, s.z), big = Math.max(s.x, s.y, s.z);
      this.solids.push(put(g.translate(-c.x, -c.y, -c.z), [x, low * .38, z], [this.between(-.35, .35), this.between(0, 6.2), this.between(-.35, .35)])); if (big > .34) this.foot(x, z, big * .4); else this.bare.push([x, z, big * .5]); }
  }
  /** Knocks corners off stones, and lets some of them grow dark or green. */
  worn(much = .5, { from = 0, where = () => true, stain = .22 } = {}) {
    this.solids = this.solids.map((g, i) => {
      if (i < from || !g.getAttribute('aOut').array.some(v => v)) return g; g.computeBoundingBox(); const { min, max } = g.boundingBox, c = min.clone().add(max).multiplyScalar(.5), s = max.clone().sub(min), big = Math.max(s.x, s.y, s.z), low = Math.min(s.x, s.y, s.z); if (big < .25 || big > 1.5 || low < .11 || !where(c.x, c.y, c.z, s)) return g;
      if (this.r() < stain) { const t = new THREE.Color(this.r() < .6 && c.y < 1.6 ? 0x6f8f5e : 0x6b6084), a = g.getAttribute('color'), k = this.between(.1, .26); for (let j = 0; j < a.count; j++) a.setXYZ(j, a.getX(j) + (t.r - a.getX(j)) * k, a.getY(j) + (t.g - a.getY(j)) * k, a.getZ(j) + (t.b - a.getZ(j)) * k); }
      if (this.r() > much) return g;
      const n = V(this.r() < .5 ? -1 : 1, this.r() < .8 ? 1 : -1, this.r() < .75 ? 1 : -1); n.x *= this.between(.4, 1.2); n.y *= this.between(.4, 1.2); n.z *= this.between(.3, .9); n.normalize();
      const p = g.getAttribute('position'), v = V(0, 0, 0); let far = -1e9; for (let j = 0; j < p.count; j++) far = Math.max(far, v.fromBufferAttribute(p, j).dot(n)); const mid = c.dot(n), d = mid + (far - mid) * this.between(.6, .86);
      return finish(clip(soup(g), n, d, null)) ?? g;
    });
  }
  /** Turns and moves the parts from one number up to another around a point, such as a column that leans or fell. */
  lean(from, to, pivot, rot, move = [0, 0, 0]) { for (let i = from; i < (to ?? this.solids.length); i++) put(this.solids[i].translate(-pivot[0], -pivot[1], -pivot[2]), pivot.map((v, k) => v + move[k]), rot); }
  /** A crack: wide at its first point, ending in nothing. Drawn flat and then turned and moved into place. */
  crack(pts, wide, at, rot = [0, 0, 0], color = 0x4b4060) {
    const side = [], back = []; pts.forEach(([x, y], i) => { const [a, b] = [pts[Math.max(0, i - 1)], pts[Math.min(pts.length - 1, i + 1)]], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), w = wide * (1 - i / (pts.length - 1)) / 2 + .004; side.push([x - dy / l * w, y + dx / l * w]); back.unshift([x + dy / l * w, y - dx / l * w]); });
    this.mark(slab([...side, ...back], .015), color, at, rot);
  }
  /** Takes away the floor stones that `test` names, so that grass comes back there. */
  gone(test) { this.floors = this.floors.filter(g => { g.computeBoundingBox(); const c = g.boundingBox.getCenter(V(0, 0, 0)); return !test(c.x, c.z); }); this.bare = this.bare.filter(([x, z]) => !test(x, z)); }

  /** Makes every stone ancient. In the walls some are half broken off, some have lost their face and some are split in two. All have worn corners, and many have cracks, pits and lichen. `wall` says which way a stone's wall runs: 'x', 'z', or nothing for loose ones. */
  ancient(wall, { half = .2, shorn = .14, split = .22 } = {}) {
    const old = this.solids, boxes = old.map(g => { g.computeBoundingBox(); return g.boundingBox; }), marks = []; this.solids = [];
    const cut = (g, n, d) => finish(clip(soup(g), n, d, null)), any = (a, b) => this.between(a, b) * (this.r() < .5 ? -1 : 1);
    old.forEach((g, i) => {
      const b = boxes[i], s = b.getSize(V(0, 0, 0)), c = b.getCenter(V(0, 0, 0)), big = Math.max(s.x, s.y, s.z), col = g.getAttribute('color'), leafy = col.getY(0) > col.getX(0) * 1.2 && col.getY(0) > col.getZ(0) * 1.1;
      if (leafy || big < .24 || big > 1.35 || Math.min(s.x, s.y, s.z) < .13 || !g.getAttribute('aOut').array.some(v => v)) { this.solids.push(g); return; }
      const way = wall(c.x, c.y, c.z, s), open = way && !boxes.some((o, j) => j !== i && o.containsPoint(V(c.x, b.max.y + .12, c.z))), roll = this.r(), parts = []; let done = null;
      if (way && roll < (open ? half * 2.4 : half)) { // half broken off, along a ragged edge
        const ax = way === 'x' ? 0 : 2, a = b.min.getComponent(ax), w = s.getComponent(ax), line = []; let y = 1.02; for (let k = 0; k <= 6; k++) { line.push([a + w * (.12 + k / 6 * .76 + this.between(-.04, .04)), b.min.y + s.y * y]); y -= k === 2 || k === 3 ? this.between(.16, .3) : this.between(0, .14); } line.push([a + w, b.min.y + s.y * Math.max(.08, y)]);
        done = jag(g, this.r() < .5 ? line : line.map(([u, v]) => [2 * a + w - u, v]).reverse(), ax, 1, null);
      } else if (way === 'x' && roll < (open ? half * 2.4 : half) + shorn) { const n = V(any(.1, .4), this.between(.1, .5), 1).normalize(); done = cut(g, n, c.clone().add(V(0, 0, s.z * this.between(-.02, .2))).dot(n)); }
      else if (this.r() < split) { const ax = s.x > s.z ? V(1, any(.2, .7), any(0, .25)) : V(any(0, .25), any(.2, .7), 1), n = ax.normalize(), d = c.dot(n) + this.between(-.12, .12) * big, one = cut(g, n, d - .014), two = cut(g, n.clone().negate(), -d - .014); if (one && two) { done = one; put(two.translate(-c.x, -c.y, -c.z), [c.x + n.x * .02, c.y - .01, c.z + n.z * .02 + this.between(0, .05)], [this.between(-.05, .05), this.between(-.06, .06), this.between(-.07, .07)]); parts.push(two); } }
      parts.unshift(done ?? g);
      for (const p of parts) { let q = p; const n = 1 + Math.floor(this.r() * 3); for (let k = 0; k < n; k++) { const v = V(any(.3, 1), this.r() < .75 ? this.between(.3, 1) : -this.between(.3, 1), this.r() < .8 ? this.between(.2, .9) : -.6).normalize(), at = q.getAttribute('position'), t = V(0, 0, 0); let far = -1e9, near = 1e9; for (let j = 0; j < at.count; j++) { const e = t.fromBufferAttribute(at, j).dot(v); far = Math.max(far, e); near = Math.min(near, e); } q = cut(q, v, far - (far - near) * this.between(.07, .19)) ?? q; }
        const face = way === 'x' && !done && !parts[1] && s.x > .3; if (way) put(q.translate(-c.x, -c.y, -c.z), [c.x, c.y, c.z + (this.r() < .16 ? this.between(.06, .13) : this.between(-.035, .035))], face ? [0, 0, 0] : [this.between(-.025, .025), this.between(-.035, .035), this.between(-.03, .03)]); if (face) { q.computeBoundingBox(); marks.push([c, s, q.boundingBox.clone()]); }
        const tone = this.r(), k = this.between(.1, .28), to = new THREE.Color(tone < .3 ? 0x6b6084 : tone < .5 ? 0x7d8a5e : tone < .62 ? 0xc9b98f : 0xffffff), cc = q.getAttribute('color'); if (tone < .62) for (let j = 0; j < cc.count; j++) cc.setXYZ(j, cc.getX(j) + (to.r - cc.getX(j)) * k, cc.getY(j) + (to.g - cc.getY(j)) * k, cc.getZ(j) + (to.b - cc.getZ(j)) * k);
        this.solids.push(q); }
    });
    // cracks, pits and lichen on the front of stones that are still whole
    for (const [c, s, b] of marks) { const z = b.max.z - .008, w = s.x * .5, h = s.y * .5, roll = this.r();
      if (roll < .62) { const x = this.between(-.5, .5) * w, pts = [[x, h * .82]]; let u = x, v = h * .82; while (v > -h * .75 && pts.length < 6) { u += any(.03, .1); v -= this.between(.07, .13); pts.push([Math.max(-w * .85, Math.min(w * .85, u)), Math.max(-h * .9, v)]); } this.crack(pts, .085, [c.x, c.y, z], [0, 0, 0], 0x5d5268); if (pts.length > 3) { const [bu, bv] = pts[2], d = any(.06, .13); this.crack([[bu, bv], [bu + d, bv - .05], [bu + d * 1.7, bv - .03]], .055, [c.x, c.y, z], [0, 0, 0], 0x5d5268); } }
      const spot = (r, color, n = 7) => { const x = this.between(-.7, .7) * w, y = this.between(-.65, .65) * h; this.mark(slab(Array.from({ length: n }, (_, k) => { const a = k / n * 6.283, q = r * this.between(.65, 1.2); return [Math.cos(a) * q * 1.25, Math.sin(a) * q]; }), .012), color, [c.x + x, c.y + y, z]); };
      if (roll > .3) for (let k = 0; k < 3; k++) spot(this.between(.012, .03), 0x7d7288, 5); if (this.r() < .3) { spot(this.between(.05, .085), 0xc9cfa0); spot(this.between(.025, .045), 0xc9cfa0); } }
  }
  /** Splits floor stones and breaks their corners off. */
  brokenFloor(split = .4, corner = .4) {
    this.floors = this.floors.flatMap(g => { g.computeBoundingBox(); const b = g.boundingBox, c = b.getCenter(V(0, 0, 0)), s = b.getSize(V(0, 0, 0)), all = soup(g), a = this.between(0, 6.283), n = V(Math.cos(a), 0, Math.sin(a)), d = c.dot(n), roll = this.r(); if (s.x > 1.3) return [g];
      if (roll < split) { const e = d + this.between(-.12, .12), one = finish(clip(all, n, e - .02, null)), two = finish(clip(all, n.clone().negate(), -e - .02, null)); if (!one || !two) return [g]; two.translate(n.x * .02, this.between(-.04, 0), n.z * .02); if (this.r() < .3) { const m = V(-n.z, 0, n.x), f = c.dot(m), three = finish(clip(soup(two), m, f - .02, null)), four = finish(clip(soup(two), m.clone().negate(), -f - .02, null)); if (three && four) return this.r() < .4 ? [one, three] : [one, three, four.translate(0, -.03, 0)]; } return [one, two]; }
      if (roll < split + corner) { const m = V(this.r() < .5 ? -1 : 1, 0, (this.r() < .5 ? -1 : 1) * this.between(.6, 1.6)).normalize(); return [finish(clip(all, m, c.dot(m) + s.x * this.between(.3, .46), null)) ?? g]; } return [g]; });
  }

  /** A heap of broken stone, highest in its middle. */
  pile(x, z, r, h, n, colors, base = 0) {
    for (let i = 0; i < n; i++) { const q = Math.sqrt((i + this.r()) / n), a = this.between(0, 6.283), s = this.between(.16, .3) + (i % 4 ? 0 : .16), y = base + h * (1 - q) * this.between(.75, 1) + s * .2;
      this.add(block(s * this.between(1, 1.6), s * this.between(.6, 1), s, .04), this.pick(colors), [x + Math.cos(a) * q * r, y, z + Math.sin(a) * q * r * .85], [this.between(-.6, .6), this.between(0, 6.2), this.between(-.6, .6)]); }
    this.foot(x, z, r * .72);
    for (let i = 0; i < n * .35; i++) { const a = this.between(0, 6.283), q = r * this.between(1, 1.45), s = this.between(.08, .17); this.add(block(s * 1.4, s, s, .02), this.pick(colors), [x + Math.cos(a) * q, base + s * .3, z + Math.sin(a) * q * .85], [this.between(-.4, .4), a * 3, this.between(-.4, .4)]); }
  }
  /** A fern: long leaves that rise and bend out from one spot. */
  fern(x, z, size, y = 0, colors = [0x3a8152, 0x4f9450, 0x67a457]) {
    const n = 7, off = this.between(0, 6); for (let i = 0; i < n; i++) { const g = ball(1, 8, 6).rotateX(Math.PI / 2), p = g.getAttribute('position'), long = size * this.between(.8, 1.15), lean = this.between(.45, .75); for (let j = 0; j < p.count; j++) { const t = (p.getZ(j) + 1) / 2, k = Math.sqrt(Math.max(0, Math.sin(Math.PI * t ** .8))), q = p.getX(j); p.setXYZ(j, q * size * .17 * k, p.getY(j) * .02 + q * q * size * .06 + Math.sin(t * 2.4) * long * lean, t * long); } this.add(g, this.pick(colors), [x, y, z], [0, off + i / n * 6.283, 0]); }
  }

  /** Lets plants take over what stands here now: cushions on top of stones, ivy in patches over every surface, ferns and low bushes along the foot of it. `t` is the tablet, which stays clear. */
  overgrow(much, t) {
    const boxes = this.solids.map(g => { g.computeBoundingBox(); return g.boundingBox; }), clear = new THREE.Box3().setFromCenterAndSize(V(...t.at).add(V(0, 0, .15)), V(...t.size).add(V(.1, .3, .7)));
    const wave = (x, y, z) => Math.sin(x * 1.7 + z * .8 + this.turn) + Math.sin(z * 1.9 - y * 1.1 + 2) + Math.sin(y * 1.6 + x * .9 + 4), tris = []; let area = 0; const caps = [];
    this.solids.forEach((g, i) => {
      const b = boxes[i], s = b.getSize(V(0, 0, 0)), c = b.getCenter(V(0, 0, 0)), big = Math.max(s.x, s.y, s.z); if (!g.getAttribute('aOut').array.some(v => v) || clear.containsPoint(c)) return;
      const col = g.getAttribute('color'), leafy = col.getY(0) > col.getX(0) * 1.25 && col.getY(0) > col.getZ(0) * 1.25; if (leafy) return; const all = soup(g).map(([p, k]) => { const n = p[1].clone().sub(p[0]).cross(p[2].clone().sub(p[0])), l = n.length(); return { p, n: n.divideScalar(l || 1), a: l / 2 }; });
      if (big > .3) for (const f of all) if (f.n.y > -.2 && f.n.z > -.5 && f.a > 1e-4) { area += f.a; tris.push([area, f]); }
      if (big < .26 || big > 1.7 || s.y < .1 || all.length > 130 || this.r() > much * (wave(c.x, c.y, c.z) > .1 ? .95 : .3)) return;
      const up = V(c.x, b.max.y + .1, c.z); if (boxes.some((o, j) => j !== i && o.containsPoint(up))) return;
      const top = all.filter(f => f.n.y > .72); if (top.reduce((q, f) => q + f.a, 0) < .035) return;
      const m = V(0, 0, 0); for (const f of top) for (const p of f.p) m.add(p); m.divideScalar(top.length * 3); const key = p => `${Math.round(p.x * 500)},${Math.round(p.y * 500)},${Math.round(p.z * 500)}`, edges = new Map(), out = [], lift = p => p.clone().sub(m).multiplyScalar(1.07).add(m).add(V(0, .06, 0)), low = p => p.clone().sub(m).multiplyScalar(1.09).add(m).add(V(0, -.05 - .06 * Math.abs(Math.sin(p.x * 13 + p.z * 11)), 0));
      for (const f of top) { out.push(f.p.map(lift)); for (let k = 0; k < 3; k++) { const a = key(f.p[k]), d = key(f.p[(k + 1) % 3]); if (edges.has(d + a)) edges.delete(d + a); else edges.set(a + d, [f.p[k], f.p[(k + 1) % 3]]); } }
      for (const [a, d] of edges.values()) out.push([lift(a), low(a), low(d)], [lift(a), low(d), lift(d)]);
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(out.flat().flatMap(p => [p.x, p.y, p.z]), 3)); caps.push(part(geo, this.pick([0x82bc5c, 0x67a457, 0x74ad58, 0x5b9a50])));
    });
    const find = q => { let a = 0, b = tris.length - 1; while (a < b) { const m = a + b >> 1; if (tris[m][0] < q) a = m + 1; else b = m; } return tris[b][1]; };
    for (let i = 0, n = Math.min(1500, area * 26 * much); i < n; i++) { const f = find(this.r() * area); let u = this.r(), v = this.r(); if (u + v > 1) { u = 1 - u; v = 1 - v; } const p = f.p[0].clone().addScaledVector(f.p[1].clone().sub(f.p[0]), u).addScaledVector(f.p[2].clone().sub(f.p[0]), v);
      if (clear.containsPoint(p) || wave(p.x, p.y, p.z) + (p.y < .7 ? .35 : 0) + (f.n.y > .5 ? .2 : 0) < 1.05 - much * .55) continue; this.ivy(1, () => ({ p: [p.x, p.y, p.z], n: [f.n.x, f.n.y + .1, f.n.z] }), { size: .19, colors: [0x3a8152, 0x4f9450, 0x67a457, 0x35714b] }); }
    this.solids.push(...caps);
    // along the foot of the walls, only where there is earth
    const floors = this.floors.map(g => { g.computeBoundingBox(); return g.boundingBox; }), on = (b, x, z, r) => x > b.min.x - r && x < b.max.x + r && z > b.min.z - r && z < b.max.z + r;
    let left = Math.round(26 * much); const spots = []; for (let i = 0; i < 900 && left; i++) { const x = this.between(-4.6, 4.6), z = this.between(-3.4, 3.4); if (Math.abs(x) < 1.5 && z > .8 || this.pool && Math.abs(x) < this.pool.x + .5 && z > this.pool.z0 - .5 && z < this.pool.z1 + .5 || floors.some(b => on(b, x, z, .1)) || boxes.some(b => b.min.y < .7 && on(b, x, z, .2)) || !boxes.some(b => b.max.y > .3 && on(b, x, z, .75)) || spots.some(([a, b]) => Math.hypot(a - x, b - z) < .55)) continue;
      left--; spots.push([x, z]); if (left % 2) this.fern(x, z, this.between(.4, .68)); else { const r = this.between(.26, .42); this.ivy(34, (u, v) => { const a = u * 6.283, q = v * 1.35; const n = [Math.sin(q) * Math.cos(a), Math.cos(q), Math.sin(q) * Math.sin(a)]; return { p: [x + n[0] * r, n[1] * r * .85, z + n[2] * r], n }; }, { size: .2 }); } this.bare.push([x, z, .3]); }
  }
  /** Takes the strength out of every color but the green of plants. */
  fade(k, earth = 0xb3a894) {
    const seen = new Map(), dull = new THREE.Color(earth), hsl = {}, soft = c => { const key = c.getHex(); if (!seen.has(key)) { c.getHSL(hsl); const green = hsl.h > .2 && hsl.h < .43 && hsl.s > .2; seen.set(key, green ? c.clone() : new THREE.Color().setHSL(hsl.h, hsl.s * (1 - k), hsl.l).lerp(dull, k * .3)); } return seen.get(key); }, c = new THREE.Color();
    for (const g of [...this.solids, ...this.floors, ...this.brights]) { const a = g.getAttribute('color'); for (let i = 0; i < a.count; i++) { const s = soft(c.setRGB(a.getX(i), a.getY(i), a.getZ(i))); a.setXYZ(i, s.r, s.g, s.b); } }
    for (const m of this.group.children) if (m.isMesh) m.material.color.copy(soft(m.material.color.clone()));
  }
  /** Turns the whole ruin into its mirror image. */
  mirror() {
    for (const g of [...this.solids, ...this.floors, ...this.brights]) for (const [name, a] of Object.entries(g.attributes)) { const d = a.array; for (let i = 0; i < d.length; i += 9) { for (let k = 3; k < 6; k++) { const t = d[i + k]; d[i + k] = d[i + k + 3]; d[i + k + 3] = t; } if (name !== 'color') for (let k = 0; k < 9; k += 3) d[i + k] *= -1; } }
    const S = new THREE.Matrix4().makeScale(-1, 1, 1); for (const list of this.leaves.values()) for (const m of list) m.premultiply(S).multiply(S);
    for (const m of this.group.children) if (m.isMesh) { m.updateMatrix(); m.geometry.applyMatrix4(m.matrix).applyMatrix4(S); m.position.set(0, 0, 0); m.rotation.set(0, 0, 0); }
    for (const list of [this.feet, this.bare]) for (const p of list) p[0] *= -1; for (const s of this.steps) { const test = s[0]; s[0] = (x, z) => test(-x, z); }
    const t = this.tablet; for (const k of ['at', 'stand', 'via']) if (t[k]) t[k] = [-t[k][0], ...t[k].slice(1)]; this.flipped = true;
  }

  build({ grow = 0, fade = 0, flip = false } = {}) {
    if (grow) this.overgrow(grow, this.tablet); if (fade) this.fade(fade); if (flip) this.mirror();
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
