// New designs for the main character. Each returns the same seven parts as `explorer` in src/client/view/people.ts:
// left, right, body, tail, armL, armR, head, in the same units and with the same joints, so that it can walk, fight and hold things.
import * as THREE from 'three';
import { COLORS } from '../src/client/view/palette';
import { bare, fine, join, part, put } from '../src/client/view/shapes';
import { onEgg } from '../src/client/view/face';

const ball = (r, a = 24, b = 18) => new THREE.SphereGeometry(r, a, b);
const lathe = (points, round = 56) => new THREE.LatheGeometry(points.map(p => new THREE.Vector2(...p)), round);
const mixed = (a, b, share) => new THREE.Color(a).lerp(new THREE.Color(b), share).getHex();
const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const along = (points, y) => { for (let i = 1; i < points.length; i++) { const [r0, y0] = points[i - 1], [r1, y1] = points[i]; if (y <= y1) return y1 === y0 ? r1 : r0 + (r1 - r0) * Math.max(0, (y - y0) / (y1 - y0)); } return 0; };
/** How wide and dark the outline is. The game's is 1. */
export const LINE = { wide: 0.75, dark: 0.4 };
const lined = shape => fine(shape, LINE.wide);

/** Shoulders a little rounder than today's, so that there is something for the sleeves to grow out of. */
const CLOAK = [[9, 6.6], [8.95, 6.8], [7.5, 13], [6.4, 18], [5.5, 22], [4.4, 25], [3.2, 27], [0, 28]];
const FULL = [[9.4, 6.6], [9.35, 6.8], [8.6, 12], [7.5, 17], [6.3, 21.5], [4.7, 25], [3.2, 27], [0, 28]];
const SHOULDER = [7, 21, 1.5]; // the arm's joint, see JOINTS in people.ts

function folded(points) {
  const shape = lathe(points.flatMap(([r, y], i) => { const next = points[i + 1]; return next && next[1] - y > 2 ? [0, 1, 2].map(k => [r + (next[0] - r) * k / 3, y + (next[1] - y) * k / 3]) : [[r, y]]; })), p = shape.getAttribute('position');
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), a = Math.atan2(p.getX(i), p.getZ(i)), k = Math.max(0, 1 - (y - 5) / 16);
    p.setXYZ(i, p.getX(i) * (1 + Math.sin(a * 6) * 0.07 * k), y + Math.cos(a * 6) * 0.6 * k, p.getZ(i) * (0.88 + Math.sin(a * 6) * 0.07 * k) - k * 1.2); }
  return shape;
}
/** A sleeve through these points, as wide as `radii` there. */
function tube(points, radii) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))), rows = 20, round = 24, at = [], index = [], n = new THREE.Vector3(), s = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i <= rows; i++) { const t = i / rows, c = curve.getPoint(t), way = curve.getTangent(t), k = t * (radii.length - 1), j = Math.min(radii.length - 2, Math.floor(k)), r = radii[j] + (radii[j + 1] - radii[j]) * smooth(0, 1, k - j);
    s.set(1, 0, 0).addScaledVector(way, -way.x).normalize(); n.crossVectors(way, s);
    for (let q = 0; q < round; q++) { const a = q / round * Math.PI * 2; v.copy(c).addScaledVector(s, Math.cos(a) * r).addScaledVector(n, Math.sin(a) * r); at.push(v.x, v.y, v.z); } }
  for (let i = 0; i < rows; i++) for (let q = 0; q < round; q++) { const a = i * round + q, b = i * round + (q + 1) % round; index.push(a, a + round, b, b, a + round, b + round); }
  const end = curve.getPoint(1), m = at.length / 3; at.push(end.x, end.y, end.z); for (let q = 0; q < round; q++) index.push(m, rows * round + (q + 1) % round, rows * round + q);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setIndex(index);
  g.computeVertexNormals(); const f = g.getAttribute('normal'), c0 = curve.getPoint(0.5), mid = Math.floor(rows / 2) * round; // turned the right way out
  if (new THREE.Vector3(at[mid * 3], at[mid * 3 + 1], at[mid * 3 + 2]).sub(c0).dot(v.fromBufferAttribute(f, mid)) < 0) { const x = g.index.array; for (let i = 0; i < x.length; i += 3) [x[i], x[i + 1]] = [x[i + 1], x[i]]; }
  g.deleteAttribute('normal'); return g;
}
/** Where a sleeve comes out of the cloak it takes on the cloak's own light and has no line, so that the two look like one piece of cloth. */
function melt(shape, side, cloak, reach) {
  const p = shape.getAttribute('position'), n = shape.getAttribute('normal'), out = shape.getAttribute('aOut'), a = new THREE.Vector3(), b = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) + side * SHOULDER[0], y = p.getY(i) + SHOULDER[1], z = p.getZ(i) + SHOULDER[2], far = Math.hypot(x, z / 0.88) - along(cloak, y), w = 1 - smooth(0.2, reach, far), slope = (along(cloak, y - 1) - along(cloak, y + 1)) / 2;
    b.set(x, 0, z / 0.88).normalize().setY(slope).normalize(); a.fromBufferAttribute(n, i).lerp(b, w).normalize(); n.setXYZ(i, a.x, a.y, a.z);
    const k = smooth(0.6, 2.1, far); out.setXYZ(i, out.getX(i) * k, out.getY(i) * k, out.getZ(i) * k);
  }
  return shape;
}

const EYE = 0x4a2b33, FACE = { at: [0, -1, 3.4], size: [6.1, 6.2, 5.4] };
const mark = (shape, color, turn = [0, 0, 0], size = [1, 1, 1], at = [0, 0, 0]) => bare(part(put(shape, at, turn, size), color));
const arc = (r, thick, color, up, wide = Math.PI * 0.8) => { // a line with round ends: up is a happy eye, otherwise a smile
  const mid = up ? Math.PI / 2 : -Math.PI / 2, ends = [-1, 1].map(s => mark(ball(thick, 10, 8), color, [0, 0, 0], [1, 1, 1], [Math.cos(mid + s * wide / 2) * r, Math.sin(mid + s * wide / 2) * r, 0]));
  return [mark(new THREE.TorusGeometry(r, thick, 8, 20, wide), color, [0, 0, mid - wide / 2]), ...ends];
};
const both = make => [-1, 1].flatMap(make);
const cheeks = (x, y, color = 0xd4775c) => both(s => onEgg(FACE, s * x, y, -0.1, [mark(ball(1), color, [0, 0, 0], [0.95, 0.6, 0.2])]));
/** Simple faces, drawn flat on the skin instead of standing out from it. */
const FACES = {
  dots: () => [...both(s => onEgg(FACE, s * 2.2, 0.5, 0, [mark(ball(1), EYE, [0, 0, 0], [0.68, 0.8, 0.25])])), ...cheeks(3.5, -1.2)],
  smile: () => [...both(s => onEgg(FACE, s * 2.1, 0.7, 0, [mark(ball(1), EYE, [0, 0, 0], [0.68, 1.1, 0.25])])), ...cheeks(3.5, -1.0), ...onEgg(FACE, 0, -0.9, 0.05, arc(0.75, 0.16, EYE, false))],
  happy: () => [...both(s => onEgg(FACE, s * 2.2, 0.2, 0.05, arc(0.9, 0.22, EYE, true))), ...cheeks(3.5, -1.1)],
  nose: () => [...both(s => onEgg(FACE, s * 2.5, 0.5, 0, [mark(ball(1), 0x5f3537, [0, 0, 0], [0.82, 0.95, 0.25])])), ...cheeks(3.8, -1.1), ...onEgg(FACE, 0, -0.5, 0, [mark(ball(1), 0xb06a48, [0, 0, 0], [0.6, 0.42, 0.25])])],
};
/** The face catches the light evenly, whichever way it looks, so that no hard edge of shade runs across it. */
function even(parts) {
  const c = new THREE.Vector3(...FACE.at), v = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  for (const shape of parts) { const p = shape.getAttribute('position'), n = shape.getAttribute('normal'); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).sub(c); v.set(v.x / FACE.size[0] ** 2, v.y / FACE.size[1] ** 2, v.z / FACE.size[2] ** 2).normalize().lerp(up, 0.78).normalize(); n.setXYZ(i, v.x, v.y, v.z); } }
  return parts;
}

/** The two ends of the scarf: where each starts on the back, how long it is and which way it leans. cloth.js bends them. */
const ENDS = [{ at: [-1.7, 24.6, -5.6], long: 11, lean: -1 }, { at: [1.9, 24.6, -5.5], long: 9, lean: 1 }];
function ribbons(color) {
  const whole = join(ENDS.map(({ long }, i) => {
    const shape = new THREE.BoxGeometry(1, long, 0.8, 4, 14, 1).translate(0, -long / 2, 0), p = shape.getAttribute('position');
    for (let k = 0; k < p.count; k++) { const t = -p.getY(k) / long, x = p.getX(k); p.setX(k, x * (2.5 + 1.1 * smooth(0, 1, t))); if (t > 0.99) p.setY(k, p.getY(k) - Math.sqrt(Math.max(0, 0.25 - x * x)) * 1.1); }
    return put(lined(part(shape, color)), [(i ? 1 : -1) * 50, 0, 0]);
  }));
  whole.userData.ends = ENDS;
  return whole;
}

/** One way to join the arms, with one face, in the colors of one person. */
function character({ arms, face }, cloakColor) {
  const red = cloakColor, trim = mixed(red, COLORS.golds[2], 0.42), { h } = new THREE.Color(red).getHSL({ h: 0, s: 0, l: 0 }), cool = h > 0.35 && h < 0.6;
  const [scarf, tail] = cool ? [COLORS.golds[1], COLORS.golds[0]] : [COLORS.teals[2], COLORS.teals[1]], cloak = arms === 'tucked' ? FULL : CLOAK;
  const boot = () => join([part(put(ball(1), [0, 1.9, 1.2], [0, 0, 0], [2.9, 2.5, 4]), COLORS.iron), part(new THREE.CylinderGeometry(2, 2.2, 4, 12), COLORS.iron, 0, 4)].map(lined));
  const hand = (s, r = 1.75) => lined(part(put(ball(r), [s * 0.4, -8.4, 3.4]), COLORS.skin));
  const cuff = (s, at, r, thick, turn) => lined(part(put(new THREE.TorusGeometry(r, thick, 8, 24), at, turn), trim));
  const arm = s => {
    if (arms === 'sleeves') return join([melt(lined(part(tube([[-s * 3.6, 2.6, -1.4], [-s * 1.2, 0.6, -0.4], [s * 0.3, -3.4, 1], [s * 0.4, -7.4, 2.9]], [2, 2.5, 2.35, 2.2]), red)), s, cloak, 3.2), hand(s)]);
    if (arms === 'bell') return join([melt(lined(part(tube([[-s * 3.8, 3, -1.4], [-s * 1.4, 0.8, -0.6], [s * 0.2, -3.2, 0.6], [s * 0.7, -8, 2.6]], [1.9, 2.6, 2.9, 3.5]), red)), s, cloak, 3.6), cuff(s, [s * 0.68, -7.8, 2.5], 3.2, 0.8, [Math.PI / 2 - 0.42, 0, s * 0.1]), hand(s, 1.6)]);
    if (arms === 'cape') return join([melt(lined(part(tube([[-s * 3.6, 0.6, -1.2], [-s * 1.9, -1.4, -0.2], [-s * 0.6, -4.2, 1.2], [s * 0.2, -7.4, 2.9]], [1.8, 2, 2.1, 2.1]), red)), s, cloak, 1.6), hand(s)]);
    return join([melt(lined(part(tube([[-s * 3.6, 2.4, -1.4], [-s * 2.2, -0.5, -0.4], [-s * 1.4, -4.4, 1], [-s * 0.5, -7.6, 2.5]], [2, 2.7, 2.5, 1.9]), red)), s, cloak, 4.5), hand(s, 1.6)]);
  };
  const hem = lathe([[9.5, 5.2], [9.9, 5.4], [9.3, 7.3], [8, 7]]).scale(arms === 'tucked' ? 1.1 : 1.03, 1, arms === 'tucked' ? 1 : 0.92), body = [part(folded(cloak), red), part(put(hem, [0, -0.2, -1]), trim)];
  if (arms === 'cape') {
    const cape = lathe([[9.3, 15.6], [9.0, 16], [8.3, 19], [6.9, 22.5], [5, 25.4], [3.2, 27.2]]), edge = lathe([[9.2, 15.3], [9.7, 15.4], [9.5, 16.3], [8.9, 16.3]]);
    for (const shape of [cape, edge]) { const p = shape.getAttribute('position'); for (let i = 0; i < p.count; i++) { const y = p.getY(i), a = Math.atan2(p.getX(i), p.getZ(i)), k = Math.max(0, 1 - (y - 15.3) / 8); p.setXYZ(i, p.getX(i) * 1.13, y - Math.cos(a * 2) * 0.9 * k, p.getZ(i) * 0.93 + 0.4); } }
    body.push(part(cape, red), part(edge, trim));
  }
  body.push(part(put(new THREE.TorusGeometry(4.4, 2, 12, 32), [0, 25.4, 0.4], [Math.PI / 2 - 0.12, 0, 0], [1, 1, 0.95]), scarf));
  const hood = ball(1, 40, 30), q = hood.getAttribute('position');
  for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), z = q.getZ(i), k = Math.max(0, -z * 0.8 + y * 0.5) ** 2.6; q.setXYZ(i, x * 8.4 * (1 - k * 0.32), (y + k * 0.3) * 8.2, Math.min((z - k * 1.05) * 7.8, 4.6)); }
  return {
    left: boot(), right: boot(), armL: arm(-1), armR: arm(1), tail: ribbons(tail), body: join(body.map(lined)),
    head: join([lined(part(hood, red)), lined(part(new THREE.TorusGeometry(6.3, 1.1, 10, 40), trim, 0, -0.6, 4.6)), ...even([bare(part(put(ball(1, 32, 24), FACE.at, [0, 0, 0], FACE.size), COLORS.skin)), ...FACES[face]()])]),
  };
}
const design = (arms, face) => color => character({ arms, face }, color);
export const DESIGNS = { sleeves: design('sleeves', 'dots'), cape: design('cape', 'smile'), tucked: design('tucked', 'happy'), bell: design('bell', 'nose') };
/** Closed eyes for the `nose` face, over the open ones. */
export const closedEyes = () => join(even(both(s => onEgg(FACE, s * 2.5, 0.5, 0.06, [mark(ball(1), COLORS.skin, [0, 0, 0], [1.05, 1.2, 0.3]), ...arc(0.85, 0.18, 0x5f3537, false).map(p => put(p, [0, 0.3, 0.3]))]))));

/** For the outfits in outfits.js. */
export const TOOLS = { ball, lathe, mixed, smooth, along, tube, lined, even, both, mark, ribbons, FACES, FACE, SHOULDER, melt };
