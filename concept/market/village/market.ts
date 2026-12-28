// @ts-nocheck
// The cliffs all around the ruined market, and the way that winds through them from the moon door. Same interface as cliff.ts.
import * as THREE from 'three';
import { Shapes, face } from '../src/client/view/coast/rock';
import { custom } from '../src/client/view/ink';
import { seeded } from '../src/rules/map';
import { noise } from '../src/rules/forest';
import { HUE } from './green';
import { KNOT } from './knots';
import { MID, RX, RZ, DX, DZ } from './kit';
import { BIGGER, BOUNDS } from './bounds';
import { floorOf, plateauOf } from './plateau';
const { hypot, sin, cos, max, min, abs, round, floor, PI } = Math, smooth = (x, a, b) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const TOP = 3.4, DOOR = { r: 24, u: 74 };
const EACH = .12, SEA = -4.9;
/** The middle of the way, from in front of the door into the market. */
const through = points => new THREE.CatmullRomCurve3(points.map(([r, u]) => new THREE.Vector3(r, 0, u)), false, 'centripetal').getSpacedPoints(300).map(p => [p.x, p.z]);
export const WAY = through([[24, 84], [24, 74], [23.4, 69.2], [18.6, 63.6], [13.4, 57.4], [9, 50.8], [4.8, 44.6], [1.2, 38.8], [0, 33], [0, 28]]);
/** Where it ran at first. The cliffs on the forest's side still follow it, because the land under the saved worlds was made with them. */
const FIRST = through([[24, 84], [24, 74], [23.6, 68], [18.4, 61.4], [18.6, 54.4], [11.4, 48.4], [6, 43.4], [.6, 38.4], [0, 33], [0, 28]]);
/** Tiles to the island's edge, above 0 on its land: README.md says how land.bin is made. All the sea around the way is filled up to there. */
const COAST = new Float32Array(await (await fetch('/land.bin')).arrayBuffer()), FILLS = 21;
const AT = BIGGER ? { r: 112, u: 96, wide: 800, deep: 760 } : { r: 67, u: 62, wide: 540, deep: 640 };
const coast = (r, u) => COAST[max(0, min(AT.deep - 1, round((u + AT.u) / .25))) * AT.wide + max(0, min(AT.wide - 1, round((r + AT.r) / .25)))];
const n = (r, u, k, s) => noise(r / k + 90, u / k + 90, s) - .5;
const toWay = (r, u, WAY_ = WAY) => { let d = 1e9, at = 0; for (let i = 0; i < WAY_.length; i++) { const q = hypot(WAY_[i][0] - r, WAY_[i][1] - u); if (q < d) { d = q; at = i; } } return [d, at]; };
/** How high the rocks are there, as a part of TOP. They are lower beside the way, most of all on the side nearer to the viewer, where they would hide whoever walks there. */
const part_ = (r, u) => { const [d, i] = toWay(r, u), [a, b] = WAY[min(299, i)], [p, q] = WAY[min(299, i) + 1], side = (p - a) * (u - b) - (q - b) * (r - a); return 1 - smooth(-d, -15, -6) * smooth(-u, -71, -66) * (.1 + .3 * smooth(-side / hypot(p - a, q - b), -1, 1)); };
const glade = (r, u) => (1 - (abs(r / 45.5) ** 3 + abs((u + .8) / 38.6) ** 3) ** (1 / 3)) * 41;
/** Below 0 on the trader's beach and close to it. */
const beside = (r, u) => min(99, max(hypot(r - 68, u + 47) - 19, -9));
const CELL = .2, { r0, r1, u0, u1 } = BOUNDS, NX = round((r1 - r0) / CELL) + 1, NZ = round((u1 - u0) / CELL) + 1;

export function cliffs(S, A) {
  const rock = new Float32Array(NX * NZ), out = new Float32Array(NX * NZ);
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const r = r0 + i * CELL, u = u0 + j * CELL, [d, at] = toWay(r, u), t = at / 300, near = smooth(abs(u - 74), 2, 7);
    const g = glade(r, u), wide = 2.75 + near * (.5 * n(at / 6, 3, 4, 7) + .4), hall = (u > 70 ? 1.62 + .8 * smooth(abs(u - 74), 1.5, 4) : wide) - d + near * .9 * n(r, u, 2.6, 8), floor_ = BIGGER ? max(g, floorOf(r, u), 10 - hypot(r - 28, u - 30), 7 - hypot(r - 36, u - 25)) : g, open = max(floor_ + 2.6 * n(r, u, 9, 3) + 1.1 * n(r, u, 3, 4), hall);
    const first = min(max(g + 5.6 + 3.6 * n(r, u, 12, 5) + 1.2 * n(r, u, 4, 6), 7 - toWay(r, u, FIRST)[0] + 2.4 * n(r, u, 7, 9)), 74.6 + 1.6 * n(r, 5, 5, 11) * smooth(abs(r - 24), 2.4, 5) + .5 * n(r, 9, 1.7, 12) * smooth(abs(r - 24), 2.4, 5) - u), more = BIGGER ? min(max(floor_ + 5.6 + 3 * n(r, u, 12, 5), plateauOf(r, u) + 2 * n(r, u, 9, 13)) + 1.2 * n(r, u, 4, 6), 16 - coast(r, u) + 4 * n(r, u, 9, 15), 64 + 5 * n(r, 3, 6, 16) * smooth(-r, -12, 0) - u, beside(r, u)) : -99, outer = max(first, more, min(FILLS - d + 3 * n(r, u, 9, 9), -.35 - coast(r, u), 74 - u));
    out[j * NX + i] = outer; rock[j * NX + i] = min(outer, -open); }
  const read = (f, r, u) => { const a = (r - r0) / CELL, b = (u - u0) / CELL, i = floor(a), j = floor(b); if (i < 0 || j < 0 || i >= NX - 1 || j >= NZ - 1) return -9; const p = a - i, q = b - j, k = j * NX + i; return (f[k] * (1 - p) + f[k + 1] * p) * (1 - q) + (f[k + NX] * (1 - p) + f[k + NX + 1] * p) * q; };
  // its rims: marching squares, joined to lines
  const edges = new Map(), id = (i, j, d) => (j * NX + i) * 2 + d, spot = new Map(), link = (a, b) => { for (const [x, y] of [[a, b], [b, a]]) { if (!edges.has(x)) edges.set(x, []); edges.get(x).push(y); } };
  for (let j = 0; j < NZ - 1; j++) for (let i = 0; i < NX - 1; i++) { const k = j * NX + i, v = [rock[k], rock[k + 1], rock[k + NX + 1], rock[k + NX]], cross = []; const E = [[0, 1, i, j, 0], [1, 2, i + 1, j, 1], [3, 2, i, j + 1, 0], [0, 3, i, j, 1]]; for (const [a, b, x, y, d] of E) if (v[a] > 0 !== v[b] > 0) { const t = v[a] / (v[a] - v[b]), q = id(x, y, d); spot.set(q, [r0 + (x + (d ? 0 : t)) * CELL, u0 + (y + (d ? t : 0)) * CELL]); cross.push(q); } if (cross.length === 2) link(cross[0], cross[1]); else if (cross.length === 4) { link(cross[0], cross[1]); link(cross[2], cross[3]); } }
  const lines = [], used = new Set(); for (const start of edges.keys()) { if (used.has(start)) continue; const l = [start]; used.add(start); for (;;) { const next = edges.get(l.at(-1)).find(q => !used.has(q)); if (next === undefined) break; used.add(next); l.push(next); } if (l.length > 40) lines.push(l.map(q => spot.get(q))); }
  const chains = lines.map(p => { const c = new THREE.CatmullRomCurve3(p.filter((_, i) => i % 3 === 0).map(q => new THREE.Vector3(q[0], 0, q[1])), true, 'centripetal'); c.arcLengthDivisions = 6000; return c.getSpacedPoints(round(c.getLength() / EACH)).map(q => [q.x, q.z]); });
  console.log('rims', chains.map(c => c.length).join());
  // how deep inside the rock a place is, in tiles
  const far = new Float32Array(NX * NZ).fill(9); for (const c of chains) for (const [r, u] of c) { const i0 = round((r - r0) / CELL), j0 = round((u - u0) / CELL); for (let j = max(0, j0 - 16); j <= min(NZ - 1, j0 + 16); j++) for (let i = max(0, i0 - 16); i <= min(NX - 1, i0 + 16); i++) { const d = hypot(r0 + i * CELL - r, u0 + j * CELL - u); if (d < far[j * NX + i]) far[j * NX + i] = d; } }
  for (let k = 0; k < far.length; k++) if (rock[k] <= 0) far[k] = -far[k];
  const highs = new Float32Array(NX * NZ); for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) highs[j * NX + i] = part_(r0 + i * CELL, u0 + j * CELL);
  const part = (r, u) => { const k = read(highs, r, u); return k < 0 ? 1 : k; }, inside = (r, u) => read(far, r, u), outer = (r, u) => read(out, r, u), byDoor = (r, u) => u > 70 && abs(r - DOOR.r) < 15 - (u < 73 ? 9 : 0);
  /** In the open, under the rocks, and out where the land has ended. */
  const lift = (r, u, y) => { const d = inside(r, u), o = outer(r, u); if (o < 0 && !byDoor(r, u) && d < .2) return -9; if (u > 72) y = min(y, .03); return d <= .5 ? y * (1 - .75 * smooth(-d, 2.5, 0)) : y * .15 + part(r, u) * (TOP - .02 + .6 * smooth(d, 1.2, 3) * noise(r * .3 + 70, u * .3 + 70, 8)) * smooth(d, .5, .95); };
  const slot = (r, u) => toWay(r, u)[0] < 1.1;
  const parts = [], depth = (x, z) => { const r = x * RX + z * RZ, u = x * DX + z * DZ; return outer(r, u) < 1.2 && !byDoor(r, u) ? SEA - TOP : -TOP - .05; };
  const into = new Shapes(depth), faces = []; chains.forEach((line, c) => { const m = line.length, rims = line.map(([r, u], i) => { const a = line[(i + m - 2) % m], b = line[(i + 2) % m], l = hypot(b[0] - a[0], b[1] - a[1]) || 1; let nr = (b[1] - a[1]) / l, nu = -(b[0] - a[0]) / l; if (inside(r + nr * .5, u + nu * .5) > 0) { nr = -nr; nu = -nu; } return { s: i * EACH + c * 700, r, u, nr, nu, x: r * RX + u * DX, z: r * RZ + u * DZ, nx: nr * RX + nu * DX, nz: nr * RZ + nu * DZ }; });
    const raw = rims.map(({ r, u }) => (u > 32 && outer(r, u) > 1 && toWay(r, u)[0] < 4.5 ? .34 : hypot(r - DOOR.r, u - DOOR.u) < 4 ? .22 : 1)), full = raw.map((_, i) => { let v = 0; for (let k = -7; k <= 7; k++) v += raw[(i + k + m) % m]; return v / 15; });
    faces.push(rims); for (const _ of face([...rims, rims[0]], depth, into, { out: .9, lean: .75, seed: 6 + c, full: [...full, full[0]], inside: 1.4 })); });
  const body = into.done(); body.translate(0, TOP, 0);
  { const P = body.getAttribute('position'), K = new Float32Array(P.count); for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), k = K[i] = part(x * RX + z * RZ, x * DX + z * DZ); if (P.getY(i) > 0) P.setY(i, P.getY(i) * k); } body.setAttribute('aPart', new THREE.BufferAttribute(K, 1)); }
  A.casts = [body];

  // ---- ivy and tall grass along the faces that show ----
  const q = seeded(4242), R = (a = 0, b = 1) => a + (b - a) * q(), pos = [], color = [], idx = [], corner = (r, y, u, c) => { pos.push(r * RX + u * DX, y, r * RZ + u * DZ); color.push(c.r, c.g, c.b); return pos.length / 3 - 1; }, tint = (hex, k = 1) => new THREE.Color(hex).multiplyScalar(k), GREEN = [0x3f8a4c, 0x55a052, 0x6fb457, 0x4a9650, 0x8bbd5c, 0x347a4a], LEAF = [...HUE.dark.slice(1, 6), ...HUE.leaf.slice(2, 5)];
  const B = .25, reach = new Map(), P = body.getAttribute('position').array; for (let i = 0; i < P.length; i += 3) { const r = P[i] * RX + P[i + 2] * RZ, u = P[i] * DX + P[i + 2] * DZ, k = round(r / B) + ',' + round(P[i + 1] / B), l = reach.get(k); if (l) l.push(u); else reach.set(k, [u]); }
  const face_ = (r, y, u) => { let m = u; for (const v of reach.get(round(r / B) + ',' + round(y / B)) ?? []) if (v > m && v < u + 2.2) m = v; return m; };
  const leaf = (r, y, u, size, dark) => { const a = R(-.9, .9) + PI, c = tint(LEAF[floor(q() * LEAF.length)], dark ? .55 : R(.86, 1.05)), c2 = c.clone().multiplyScalar(.84), pts = [[0, -.5], [.42, -.28], [.36, .12], [0, .62], [-.36, .12], [-.42, -.28]].map(([x, h], i) => { const X = (x * cos(a) - h * sin(a)) * size, Y = (x * sin(a) + h * cos(a)) * size; return corner(r + X, y + Y * .82, u + Y * .3 + R(0, .02), i > 0 && i < 3 ? c2 : c); }); for (let i = 1; i < 5; i++) idx.push(pts[0], pts[i], pts[i + 1]); };
  const strand = (r, u, long, dark) => { const wave = R(0, 6), bow = R(.04, .12); for (let d = 0; d < long; d += R(.045, .075)) { const t = d / long, h = TOP * part(r, u) + .1 - d, x = r + sin(d * 1.7 + wave) * bow, w = .34 * (1 - .45 * t); leaf(x + R(-w, w) * .6, h, face_(x, h, u) + R(.08, .24), R(.17, .29) * (1 - .3 * t), dark); } };
  const blade = (r, u, tall, k = 1) => { const m = 5, wide = R(.05, .085), lean = R(-.35, .35) * tall * .5, hue = GREEN[floor(q() * GREEN.length)], low = tint(hue, .5 * k), high = tint(hue, 1.08 * k); let last = null; for (let i = 0; i <= m; i++) { const t = i / m, w = wide * (1 - t ** 2.2) + .004, x = r + lean * t * t, c = low.clone().lerp(high, smooth(t, .05, .75)), a = corner(x - w, tall * t, u + .1 * t * tall, c), b = corner(x + w, tall * t, u + .1 * t * tall, c.clone().multiplyScalar(.93)); if (last !== null) idx.push(last, last + 1, a, last + 1, b, a); last = a; } };
  for (const rims of faces) for (let i = 0; i < rims.length;) { const { r, u, nu } = rims[i], w = round(R(8, 24)); if (nu > .45 && !(abs(r - DOOR.r) < 3.4 && u > 71)) { if (q() < .42) for (let k = 0; k < w * .8; k++) { const p = rims[min(rims.length - 1, i + floor(q() * w))], e = 1 - abs((k / (w * .8)) * 2 - 1) ** 2; if (p.nu > .3) strand(p.r + R(-.05, .05), p.u, R(.6, 2.7) * part(p.r, p.u) * (.35 + .65 * e), k % 4 === 0); }
      if (q() < .38 && outer(r, u) > 1.2) for (let k = 0; k < w * 7; k++) { const p = rims[min(rims.length - 1, i + floor(q() * w))]; blade(p.r + R(-.1, .1), face_(p.r, .3, p.u) + R(0, .6), R(.4, 1.25)); } } i += w + round(R(6, 40)); }

  return globalThis.__market = { lift, inside, outer, slot, /** Where plants on the rocks would hide the way. */ hides: (r, u) => inside(r, u) > 0 && inside(r, u) < 2.6 && part(r, u) < .8, byDoor, way: toWay,
    dress({ earth, tree, bush, put, PALE, WARM }) {
      // trees and bushes on the rocks, low where they would hide the way or the market
      const p = seeded(661), Q = (a, b) => a + (b - a) * p(), stood = []; for (let k = 0; k < (BIGGER ? 11000 : 4200) && stood.length < (BIGGER ? 290 : 112); k++) { const r = BIGGER ? Q(-94, 70) : Q(-54, 54), u = BIGGER ? Q(-80, 73) : Q(-50, 73); if (inside(r, u) < 1.5 || stood.some(([a, b]) => hypot(a - r, b - u) < 4.6)) continue; let hides = false; for (let d = 2; d < 10; d += .7) { if (read(rock, r, u - d) < 0 && outer(r, u - d) > 0) hides = true; } if (hides && toWay(r, u)[0] < 9 && u < 72) continue; stood.push([r, u]); if (hides) tree(r, u, Q(.42, .6), Q(-.3, .3), { h: Q(.7, 1.0), many: 4, hue: p() < .5 ? 'dark' : 'leaf' }); else tree(r, u, Q(.85, 1.35), Q(-.3, .3), { h: Q(2.2, 2.9), many: 5, hue: p() < .4 ? 'dark' : 'leaf' }); }
      // trees, bushes and a few stones on the open ground between the ruins and the cliffs
      if (BIGGER) { const p = seeded(733), Q = (a, b) => a + (b - a) * p(), stood = [], free = (r, u, apart) => { const d = inside(r, u); return d < -2.6 && outer(r, u) > 0 && glade(r, u) < -.5 && toWay(r, u)[0] > 7 && u < 45 && stood.every(([a, b]) => hypot(a - r, b - u) > apart); };
        for (let k = 0; k < 6000 && stood.length < 46; k++) { const r = Q(-82, 58), u = Q(-68, 50); if (noise(r / 11 + 60, u / 11 + 60, 31) < .42 || !free(r, u, 6.2)) continue; stood.push([r, u]); tree(r, u, Q(.75, 1.4), Q(-.35, .35), { h: Q(2.3, 3), many: 5, hue: p() < .4 ? 'dark' : 'leaf' }); }
        for (let k = 0, n = 0; k < 3000 && n < 60; k++) { const r = Q(-82, 58), u = Q(-68, 50); if (!free(r, u, 2.2)) continue; n++; const m = 1 + floor(Q(0, 3)); for (let i = 0; i < m; i++) bush(r + Q(-.9, .9), u + Q(-.4, .6), Q(.45, .95)); }
        for (let k = 0, n = 0; k < 3000 && n < 34; k++) { const r = Q(-82, 58), u = Q(-68, 50), z = Q(.4, 1.05); if (!free(r, u, 2.4)) continue; n++; put(r, u, Q(0, 6), T => T.box(0, z * .18, 0, z * 1.4, z * .8, z, k % 3 ? 0xa8998b : PALE, { rx: Q(-.35, .35), rz: Q(-.35, .35), j: .05 })); } }
      // old paving along the way, more of it toward the market
      for (let i = 34; i < 262; i += 3.7) { const [r, u] = WAY[floor(i)], [a, b] = WAY[floor(i) + 1], l = hypot(a - r, b - u), nr = (b - u) / l, nu = -(a - r) / l; for (const s of [-1.05, -.1, .85]) if (p() < .3 + .4 * noise(i * .06 + 5, s + 9, 77)) put(r + nr * (s + Q(-.14, .14)), u + nu * (s + Q(-.14, .14)), PI * .2333 + Q(-.3, .3), T => T.box(0, -.04 + Q(-.05, .03), 0, Q(.62, .92), .18, Q(.56, .8), p() < .3 ? PALE : WARM, { rx: Q(-.08, .08), rz: Q(-.08, .08) })); }
      // carved stones beside it, and what has come down
      for (const [i, s, h, l] of [[96, 1.9, 1.5, .25], [142, -1.9, 1.1, -.4], [204, 1.95, 1.7, .16]]) { const [r, u] = WAY[i], [a, b] = WAY[i + 1], e = hypot(a - r, b - u); put(r + (b - u) / e * s, u - (a - r) / e * s, PI * .2333 + Q(-.2, .2), T => T.tip(0, 0, 0, 1, l, T => { T.box(0, h / 2 - .2, 0, .8, h, .4, PALE, { cut: .08 }); T.carved('way' + h, .62, h - .5, KNOT.panel(0x4a9f9e, 5, 2), 0, h / 2 - .1, .22, PALE[1]); })); }
      for (let k = 0; k < 46; k++) { const i = floor(Q(30, 262)), [r, u] = WAY[i], [a, b] = WAY[i + 1], e = hypot(a - r, b - u), s = (p() < .5 ? -1 : 1) * Q(1.8, 2.5), z = Q(.16, .42); put(r + (b - u) / e * s, u - (a - r) / e * s, Q(0, 6), T => T.box(0, z * .2, 0, z * 1.3, z * .9, z * 1.1, k % 3 ? 0xa8998b : PALE, { rx: Q(-.3, .3), rz: Q(-.3, .3), j: .05 })); }
      // ---- the frame of the moon door, set into the rock ----
      const F = PI * .2333; put(DOOR.r, DOOR.u + .55, F, T => { T.y0 = 0; const near = 1.62, cy = 1.72; for (const s of [-1, 1]) for (let k = 0; k < 4; k++) T.box(s * (near + .42 + (k % 2) * .05), .2 + k * .44, -.1, .86 + (k % 2) * .12, .44, 1.0, PALE, { ry: T.r(-.04, .04) }); const N = 15; for (let i = 0; i < N; i++) { const a = -.12 + (i + .5) / N * (PI + .24); T.box(cos(a) * (near + .34), cy + sin(a) * (near + .34), -.1, .46, .66, 1.0, PALE, { rz: a - PI / 2 + T.r(-.02, .02) }); } T.box(0, .02, .2, 3.6, .2, 1.3, PALE, {});
        for (const a of [PI / 2, PI / 2 - .8, PI / 2 + .8, PI / 2 - 1.5, PI / 2 + 1.5]) T.disc('moonframe' + a.toFixed(1), .24, KNOT.wheel(.24, 0x4a9f9e, 0, { n: 4 }), cos(a) * (near + .34), cy + sin(a) * (near + .34), .42, PALE[1], 'up'); });
      if (globalThis.__door) put(DOOR.r, DOOR.u + .42, F, T => { const L = [0xf4ead6], g = new THREE.Shape(); g.moveTo(-1.63, -.05); g.lineTo(1.63, -.05); g.lineTo(1.63, 1.72); g.absarc(0, 1.72, 1.63, 0, PI, false); g.closePath(); T.shape(new THREE.ExtrudeGeometry(g, { depth: .4, bevelEnabled: false, curveSegments: 40 }), 0xd8ccb8, 0, 0, -.42, { line: .5 });
        T.shape(new THREE.CylinderGeometry(1.5, 1.54, .16, 64).rotateX(PI / 2), L[0], 0, 1.72, .06);
        T.disc('moondoor', 1.44, (g, w, h, c) => { KNOT.wheel(1.44, 0x4a9f9e, 0, { n: 11, hole: .98 })(g, w, h, c); g.save(); c.save(); g.translate(0, h / 2); c.translate(0, h / 2); g.fillStyle = '#000'; c.fillStyle = '#4d4a5c'; for (const f of [g, c]) { f.beginPath(); f.arc(-.04, 0, .82, .60, 2 * PI - .60, false); f.arc(.34, 0, .55, 2 * PI - .995, .995, true); f.closePath(); f.fill(); } g.restore(); c.restore(); }, 0, 1.72, .145, L[0], 'up'); });
      for (const s of [-1, 1]) put(DOOR.r + s * 3.7, DOOR.u + 1.6, F + s * .15, T => T.tip(0, -.4, 0, s, .12, T => { T.box(0, 1.1, 0, .95, 2.4, .5, PALE, { cut: .1 }); T.carved('moonpost', .72, 1.7, KNOT.panel(0x4a9f9e, 5, 2), 0, 1.25, .27, PALE[1]); }));
    },
    after(view, scene) {
      const { cliffs: base } = view.forest.paint, land = globalThis.__earth, own = `uniform sampler2D uLand; vec3 grownOver(vec2 p) { p -= ${MID}.; vec2 a = (vec2(p.x*${land.rx} + p.y*(${land.rz}), p.x*${land.dx} + p.y*(${land.dz})) - vec2(${land.from}))/${land.step}; ivec2 e = textureSize(uLand, 0) - 2, i = clamp(ivec2(floor(a)), ivec2(0), e); vec2 w = clamp(a - vec2(i), 0., 1.); float t = mix(mix(texelFetch(uLand, i, 0).b, texelFetch(uLand, i + ivec2(1, 0), 0).b, w.x), mix(texelFetch(uLand, i + ivec2(0, 1), 0).b, texelFetch(uLand, i + ivec2(1, 1), 0).b, w.x), w.y) + .02*sin(p.x*7.1 + p.y*3.)*sin(p.y*8.3); return uGrass[t > .66 ? 1 : t > .4 ? 0 : t > .31 ? 2 : 3]; }\n`;
      let code = base.fragmentShader; const cut = code.indexOf('in vec3 vAt, vN, vLook;'); code = code.slice(0, cut) + own + code.slice(cut).replaceAll('vAt.y', `(vAt.y/(vAt.y > 0. ? vPart : 1.) - ${TOP.toFixed(2)})`).replace('in vec3 vAt, vN, vLook;', 'in vec3 vAt, vN, vLook; in float vPart;').replace('turf(p, stroke)', 'grownOver(p)');
      const mesh = new THREE.Mesh(body, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...base.uniforms, uLand: { value: land.map } }, vertexShader: base.vertexShader.replace('void main() {', 'in float aPart; out float vPart;\nvoid main() { vPart = aPart;'), fragmentShader: code, side: THREE.DoubleSide })); mesh.position.set(MID, 0, MID); mesh.frustumCulled = false; scene.add(mesh);
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3)); g.setIndex(idx);
      const plants = new THREE.Mesh(g, custom(`in vec3 color; out vec3 vColor, vAt; void main() { vec4 p = PLACE*vec4(position, 1.); vAt = p.xyz; vColor = color; gl_Position = projectionMatrix*viewMatrix*p; }`, `in vec3 vColor, vAt; void main() { float low = smoothstep(0., .7, vAt.y); o = vec4(screen(inMist(inLight(vColor*mix(uShade, uSun, .35 + .6*low), lightOn(vAt)), mistOn(vAt))), 1.); }`, {}, { side: THREE.DoubleSide })); plants.position.set(MID, 0, MID); plants.frustumCulled = false; scene.add(plants); A.cliffMeshes = [mesh, plants];
    } };
}
