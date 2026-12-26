// A little life in the hood and the skirt: the tip of the hood trails behind and swings, and the hem follows the legs. Everything else stays still.
import * as THREE from 'three';

/** How far things move, in the figure's own units. The figure is 42 tall. */
export const SWAY = { hood: 1.7, hoodTrail: 1.8, hoodBob: 0.7, hem: 0.8, hemLegs: 1.1, hemTrail: 0.9, hemBob: 0.35, turn: 0.35 };
const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** How loose a corner is, from 0 to 1. The hood is loosest at its tip, the cloak at its hem. */
const LOOSE = { head: (x, y, z) => smooth(5, 17, y * 0.55 - z * 0.83) ** 1.3, body: (x, y) => (1 - smooth(4, 19, y)) ** 1.2 };

/** A copy of a shape whose corners can move. It shares everything else with the first. */
export function loosen(shape, name) {
  if (shape.userData.ends) return ribbon(shape);
  if (!LOOSE[name]) return shape;
  const out = new THREE.BufferGeometry(), at = shape.getAttribute('position'), which = [], much = [];
  for (const [key, a] of Object.entries(shape.attributes)) out.setAttribute(key, key === 'position' ? a.clone().setUsage(THREE.DynamicDrawUsage) : a);
  out.setIndex(shape.index);
  for (let i = 0; i < at.count; i++) { const w = LOOSE[name](at.getX(i), at.getY(i), at.getZ(i)); if (w > 0.005) { which.push(i); much.push(w); } }
  out.userData = { rest: at.array, which, much };
  return out;
}

/** A weight on a spring: it goes after `to`, a little late, and swings past it once or twice when it stops. */
const spring = (s, to, seconds, stiff, calm) => { for (let left = seconds; left > 0; left -= 0.008) { const t = Math.min(left, 0.008); s.v += ((to - s.at) * stiff * stiff - s.v * 2 * calm * stiff) * t; s.at += s.v * t; } return s.at; };

/** Call after the pose. ahead and side: which way they go, seen from the way they look. */
export function swing(figure, seconds, ahead, side, turn) {
  const { parts, stride, sway } = figure, c = figure.cloth ??= { x: { at: 0, v: 0 }, z: { at: 0, v: 0 }, hx: { at: 0, v: 0 }, hz: { at: 0, v: 0 }, turn };
  hang(figure, seconds, turn);
  const spun = seconds > 0 ? Math.max(-8, Math.min(8, Math.atan2(Math.sin(turn - c.turn), Math.cos(turn - c.turn)) / seconds)) : 0; c.turn = turn;
  const step = Math.sin(stride) * sway, bob = Math.cos(stride * 2) * sway;
  const x = spring(c.x, step * SWAY.hood - side * sway * SWAY.hoodTrail + spun * SWAY.turn, seconds, 15, 0.35), z = spring(c.z, -ahead * sway * SWAY.hoodTrail, seconds, 12, 0.35);
  const hx = spring(c.hx, step * SWAY.hem - side * sway * SWAY.hemTrail - spun * SWAY.turn * 0.4, seconds, 18, 0.4), hz = spring(c.hz, -ahead * sway * SWAY.hemTrail, seconds, 14, 0.4);
  move(parts.head, (at, w) => { at[0] += x * w; at[1] += (bob * SWAY.hoodBob + z * 0.25) * w; at[2] += z * w; });
  // Each side of the skirt goes along with the leg behind it.
  move(parts.body, (at, w, px, pz) => { const legs = -Math.max(-1, Math.min(1, px / 4)) * step * ahead * SWAY.hemLegs, front = smooth(-4, 4, pz); at[0] += hx * w; at[1] += bob * SWAY.hemBob * w; at[2] += (hz * (1 - front * 0.7) + legs * (0.8 + front * 0.8)) * w; });
}
const spot = [0, 0, 0];
function move(part, by) {
  const shape = part.children[0].geometry, { rest, which, much } = shape.userData, p = shape.getAttribute('position'), a = p.array;
  if (!which) return;
  for (let k = 0; k < which.length; k++) { const i = which[k] * 3; spot[0] = rest[i]; spot[1] = rest[i + 1]; spot[2] = rest[i + 2]; by(spot, much[k], rest[i], rest[i + 2]); a[i] = spot[0]; a[i + 1] = spot[1]; a[i + 2] = spot[2]; }
  p.needsUpdate = true;
}

/** The ends of the scarf are chains of points with weight. They hang from the back of the neck, lie on the cloak and trail in the wind of walking.
 * wind: how much the air holds them back. calm: how soon they come to rest. apart: how much they lean away from each other.
 * flutter: how much they wave while walking. stiff: how little they fold. jolt: how much starting and stopping throws them. late: how far they can stay behind in a turn, in radians. */
export const SCARF = { weight: 330, wind: 0.85, calm: 9, apart: 0.13, flutter: 150, stiff: 0.15, jolt: 0.12, late: 0.25, links: 7 };
const SIZE = 0.03, JOINT = new THREE.Vector3(2.4, 25.5, -4.6), GAP = 0.75;
/** The back of the cloak: how far it reaches out from the middle at each height, from bottom to top. */
const BACK = [[5, 9.9], [7.3, 9.4], [13, 7.6], [18, 6.5], [22, 5.7], [25, 5.2], [28, 5]];
const reach = y => { for (let i = 1; i < BACK.length; i++) if (y <= BACK[i][0]) { const [y0, r0] = BACK[i - 1], [y1, r1] = BACK[i]; return r0 + (r1 - r0) * Math.max(0, (y - y0) / (y1 - y0)); } return 5; };

function ribbon(shape) {
  const out = new THREE.BufferGeometry(), rest = {};
  for (const [key, a] of Object.entries(shape.attributes)) { const own = key !== 'color'; if (own) rest[key] = a.array; out.setAttribute(key, own ? a.clone().setUsage(THREE.DynamicDrawUsage) : a); }
  out.setIndex(shape.index); out.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 40);
  out.userData = { rest, ends: shape.userData.ends, chains: null, own: true };
  return out;
}
const all = new THREE.Matrix4(), back = new THREE.Matrix4(), v = new THREE.Vector3(), w = new THREE.Vector3(), S = new THREE.Vector3(), T = new THREE.Vector3(), N = new THREE.Vector3();
/** Moves a point that is inside the cloak out to its surface, in the figure's own units. */
function outside(p) {
  const k = Math.max(0, 1 - (p.y - 5) / 16), z = (p.z + k * 1.2) / 0.88, far = Math.hypot(p.x, z), least = reach(p.y) + GAP;
  if (far >= least) return false;
  p.x *= least / far; p.z = z * least / far * 0.88 - k * 1.2;
  return true;
}
function hang(figure, seconds, turn) {
  const { parts, group, stride, sway } = figure, shape = parts.tail.children[0].geometry, data = shape.userData;
  if (!data.ends) return;
  parts.tail.rotation.set(0, 0, 0);
  // The points are kept beside the figure but don't turn with it, so that they stay behind for a moment when it turns.
  // Nor do they feel each bounce of a step, which would throw them about: they go along with those, and `flutter` moves them in time with the steps instead.
  group.updateMatrix(); all.copy(group.matrix).setPosition(0, 0, 0); back.copy(all).invert();
  const { x, z } = group.position, links = SCARF.links;
  if (!data.chains) {
    data.chains = data.ends.map(({ at, long, lean }) => Array.from({ length: links + 1 }, (_, i) => { v.set(at[0] + lean * i * 0.15, at[1] - long * i / links, at[2] - 1); outside(v); v.applyMatrix4(all); return { p: v.clone(), v: new THREE.Vector3() }; }));
    data.was = { x, z }; data.turn = turn; data.speed = new THREE.Vector3();
  }
  // A turn takes them along for the most part, or they would fly up each time someone looks around with the mouse.
  const whole = Math.atan2(Math.sin(turn - data.turn), Math.cos(turn - data.turn)), turned = whole - Math.max(-SCARF.late, Math.min(SCARF.late, whole * 0.2)); data.turn = turn;
  if (turned) for (const chain of data.chains) for (const q of chain) { q.p.applyAxisAngle(THREE.Object3D.DEFAULT_UP, turned); q.v.applyAxisAngle(THREE.Object3D.DEFAULT_UP, turned); }
  if (seconds > 0) {
    const dx = (x - data.was.x) / seconds, dz = (z - data.was.z) / seconds, soon = 1 - Math.exp(-seconds * 14), far = Math.hypot(dx, dz) > 40; // farther than anyone walks or dashes: they were put somewhere else
    const old = w.copy(data.speed).clone(); if (!far) data.speed.lerp(v.set(dx, 0, dz), soon);
    const change = old.sub(data.speed); data.was = { x, z };
    const steps = Math.max(1, Math.ceil(seconds / 0.006)), t = seconds / steps, right = new THREE.Vector3(Math.cos(turn), 0, -Math.sin(turn)), blow = Math.min(1.5, data.speed.length() / 5);
    change.multiplyScalar(SCARF.jolt / steps);
    for (let n = 0; n < steps; n++) data.chains.forEach((chain, c) => {
      const { at, long, lean } = data.ends[c], piece = long / links * SIZE;
      chain[0].p.set(...at).applyMatrix4(all);
      const from = chain.map(q => q.p.clone());
      for (let i = 1; i <= links; i++) { const q = chain[i], loose = i / links;
        q.v.add(change).addScaledVector(q.v, -SCARF.calm * t).addScaledVector(data.speed, -SCARF.wind * t); q.v.y -= SCARF.weight * SIZE * t;
        q.v.addScaledVector(right, (lean * SCARF.apart * SCARF.weight + Math.sin(stride - i * 0.45 + c * 0.9) * sway * SCARF.flutter * blow * loose) * SIZE * t);
        q.p.addScaledVector(q.v, t); }
      for (let again = 0; again < 4; again++) for (let i = 1; i <= links; i++) { // as long as before, and never inside the cloak
        const a = chain[i - 1].p, b = chain[i].p, d = v.subVectors(b, a), off = (d.length() - piece) / (d.length() || 1);
        if (i > 1) b.addScaledVector(w.copy(a).multiplyScalar(2).sub(chain[i - 2].p).sub(b), SCARF.stiff);
        if (i === 1) b.addScaledVector(d, -off); else { b.addScaledVector(d, -off / 2); a.addScaledVector(d, off / 2); }
        w.copy(b).applyMatrix4(back); if (outside(w)) b.copy(w.applyMatrix4(all));
      }
      for (let i = 1; i <= links; i++) chain[i].v.subVectors(chain[i].p, from[i]).divideScalar(t).clampLength(0, 12);
    });
  }
  // Bends the two flat shapes along their chains.
  const curves = data.chains.map(chain => new THREE.CatmullRomCurve3(chain.map(q => q.p.clone().applyMatrix4(back))));
  const p = shape.getAttribute('position'), n = shape.getAttribute('normal'), o = shape.getAttribute('aOut'), { rest } = data, known = new Map();
  for (let i = 0; i < p.count; i++) {
    const c = rest.position[i * 3] > 0 ? 1 : 0, long = data.ends[c].long, y = rest.position[i * 3 + 1], t = Math.min(1, -y / long), key = c * 1000 + Math.round(t * 500);
    let f = known.get(key);
    if (!f) { const at = curves[c].getPoint(t); T.copy(curves[c].getTangent(t)); N.set(at.x, 0, (at.z + 0.5) / 0.88).normalize(); S.crossVectors(T, N).normalize(); N.crossVectors(S, T).normalize(); known.set(key, f = { at, T: T.clone(), S: S.clone().negate(), N: N.clone() }); }
    const put = (from, to, move) => { const a = from[i * 3] - (move ? (c ? 50 : -50) : 0), b = move ? Math.max(0, -from[i * 3 + 1] - long) : -from[i * 3 + 1], d = from[i * 3 + 2];
      v.set(0, 0, 0).addScaledVector(f.S, a).addScaledVector(f.T, b).addScaledVector(f.N, d); if (move) v.add(f.at).sub(JOINT); to.setXYZ(i, v.x, v.y, v.z); };
    put(rest.position, p, true); put(rest.normal, n); put(rest.aOut, o);
  }
  p.needsUpdate = n.needsUpdate = o.needsUpdate = true;
}
