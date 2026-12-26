// @ts-nocheck
// Eight new areas: four in the Meadow, four in the Mushroom Hollow. r is right on the screen, u toward the viewer, in tiles.
import { chance, THREE, V, at, un, lineOf, patch, scatter, seeded, noise, green, round, ball, lathe, tube, mat, smooth, beams, motes, bigWide, soft, part, join, bare, times, toward, Sculpt, RX, RZ, DX, DZ } from './kit';
import { blade } from '../src/client/view/forest/hollow-things';
import { petal } from '../src/client/view/soft';
import { clumpOf } from '../src/rules/solid-rocks';
const C = c => new THREE.Color(c), P = (t, r) => [t[0], t[1], t[2]].map(x => x * r);
const far = (r, u, list, more = 0) => list.every(([a, b, s]) => Math.hypot(a - r, b - u) > s + more);
/** How far a big trunk's side is from its middle, at a height and in a direction (0 is toward the viewer, positive to the right). */
const sideOf = (t, y, a) => { const x = Math.sin(a) * RX + Math.cos(a) * DX, z = Math.sin(a) * RZ + Math.cos(a) * DZ; return bigWide(t[3], y / t[2], Math.atan2(z, x) + t[4]) * t[2]; };
/** A shelf of fungus, one tile wide to each side. */
export const shelf = (deep, mid, pale, rim, dusk) => { const tones = c => dusk ? [C(c).multiplyScalar(.36).lerp(C(0x35205c), .35).getHex(), c, C(c).multiplyScalar(1.1).lerp(C(0xfff0d8), .18).getHex()] : green(c); return [round(lathe([[0, -.2], [.5, -.17], [.9, -.05], [1, .03], [.93, .12], [.6, .19], [.25, .23], [0, .24]], 40, 26), tones(mid), c => { const d = Math.hypot(c.p.x, c.p.z) + .03 * Math.sin(Math.atan2(c.p.x, c.p.z) * 9); if (c.p.y < -.02) { toward(c, C(rim), .75); return; } if (d > .84) toward(c, C(rim), .85); else if (d > .6) toward(c, C(pale), .7); else if (d < .32) toward(c, C(deep), .6); })]; };
const shelvesOn = (t, list) => list.map(([y, a, s]) => { const d = sideOf(t, y, a) * .93; return [t[0] + Math.sin(a) * d, t[1] + Math.cos(a) * d, s, y * 5, y]; });

/** The start's flowers in small groups. From `from` on (0 to 1) a group shows, so a lower one means more of them. */
const drifts = (x, z, roll, from) => { let best = null, most = from; [['daisy', 0], ['poppy', 0], ['lupin', 0], ['foxglove', 0], ['wild', 0], ['daisy', 1], ['iris', 1]].forEach(([k, c], i) => { const v = patch(x, z, 1.9, 200 + i * 13); if (v > most) { most = v; best = [k, c]; } }); return best && roll < .5 ? best : null; };
// ==== Meadow ====
function giants(A) {
  const T = [[-8.2, -4.6, 5.0, 0, .2], [-1.8, -13.4, 4.4, 2, 1], [5.6, -5.4, 5.4, 5, .4], [14.4, -9.6, 4.8, 7, 2], [-14.2, 6.4, 5.2, 3, .5], [12.8, 6.2, 5.0, 8, 1.1], [-12, -17, 4.6, 4, 0], [7, -20, 4.6, 1, 2]];
  T.forEach(([r, u, s, l, t]) => A.trunk(r, u, s, l, t, { clear: .72 }));
  const way = lineOf([[-17, 2.5], [-9, 3.4], [-4, 1], [0, 1.4], [4.8, 2.4], [5.7, 5], [6.6, 9], [6, 15]]);
  const S = [[1.2, .6, 2.5], [-5, 6.8, 1.5], [-5.6, -5.6, 1.1], [9.4, -2.2, 1.3], [5.2, 8.4, 1.2], [-1.2, -5, 1], [10, 10.6, 1.2]];
  A.adds.push(beams([[1.2, .6, 4.2, 26, .26], [-5, 6.8, 2.6, 26, .2], [-5.6, -5.6, 2, 26, .17], [9.4, -2.2, 2.2, 26, .18], [5.2, 8.4, 2, 26, .15]]));
  const orange = shelf(0xa8593a, 0xd9874a, 0xf0b56a, 0xfbe6c0);
  const places = [...shelvesOn(T[0], [[2.2, .5, .95], [3.2, .15, .8], [4.0, .6, .6], [6.4, -.3, .8], [7.2, .1, .55]]), ...shelvesOn(T[2], [[2.4, -.5, 1.05], [3.5, -.15, .85], [4.4, -.55, .65], [5.1, -.2, .42], [8, .5, .8], [8.9, .2, .5]]), ...shelvesOn(T[4], [[4, .7, 1], [5.1, .35, .8], [6, .8, .5]]), ...shelvesOn(T[5], [[3.4, -.7, .95], [4.5, -.35, .75], [5.3, -.75, .5]]), ...shelvesOn(T[1], [[2.4, .3, .8], [3.2, -.1, .6]])];
  A.many(orange, places);
  const rnd = seeded(4);
  // what grows around the start too: a small oak, bushes in bloom
  A.wild('oak', .4, -10.2, { size: .8, id: 3 });
  for (const [r, u, s, id] of [[-4.4, 3.9, .85, 3], [9.7, 3.0, .9, 2], [-10.6, 10.8, 1, 4], [4.0, -2.4, .8, 4], [-3.4, -7, .8, 2], [5.4, 11.8, .95, 3], [10.6, -5.4, .75, 3]]) { A.wild('bush', r, u, { size: s }); A.scenery.at(-1).id = id; }
  for (const [r, u, s] of [[-6.8, 9.2, 1.7], [2.6, 10.8, 1.3], [8.6, 1.6, 1.1], [-2.6, -5.4, 1.2], [1, -9.4, 1.4]]) A.wild('rock', r, u, { size: s, radius: s * .5 });
  A.person(1.0, 1.0, { turn: -.3 });
  A.adds.push(motes(Array.from({ length: 44 }, () => [(rnd() - .5) * 27, (rnd() - .5) * 20, .6 + rnd() * 4, .16 + rnd() * .16]), '#fff0b0', .8));
  return { path: way, tall: 17.5, focus: [0, -.4], sunny: (x, z, w) => { const [r, u] = un(x, z); return Math.max(0, ...S.map(([a, b, q]) => Math.min(1, .5 - (Math.hypot(r - a, u - b) + w * 1.2 - q) / .4))); },
    flora: (r, u, roll, l, x, z) => { const f = patch(x, z, 3.4, 3), g = patch(x, z, 2.6, 9), lit = S.some(([a, b, q]) => Math.hypot(r - a, u - b) < q + .4); if (way(x, z) < 1.7) return null; const own = drifts(x, z, roll, lit ? .66 : .79); if (own) return own; if (f > .57 && roll < .28) return ['fern', 0]; if (g > .68 && roll < .22) return ['broad', 0]; if (roll > .994) return ['daisy', 0]; return null; } };
}

function birches(A) {
  const rnd = seeded(23), way = lineOf([[-18, 7], [-10, 5.6], [-4, 2.2], [2, 1.6], [7, -2], [9, -9], [14, -16]]);
  const T = [[-12.4, 2.2], [-9.4, -2.6], [-5.6, -.6], [-4.6, -5.8], [-.6, -3], [-11.6, -8], [1.6, -8.2], [4.2, -4.6], [-7.4, -11.4], [-2.4, -12.6], [5.6, -12.2], [11, -3.8], [13.6, .6], [8.6, 2.6], [14.2, -9.6], [-14.6, -3.6], [-16, 9.6], [-8, 9.4], [4.2, 8], [11.6, 7.2], [-3.9, 8.2], [16.4, 5], [-14, -13], [9.6, -15.6], [.8, -16.6], [16.8, -14], [1, 11.4], [-12, 14], [7.4, 12.6], [14.4, 13]];
  const shapes = [0, 1, 2, 3].map(k => { const q = seeded(60 + k), lean = (q() - .5) * .3, h = 8.3; const trunk = round(tube([[0, -.15, 0], [lean * .1, h * .3, 0], [lean * .8, h * .65, (q() - .5) * .3], [lean, h, 0]], t => .22 * (1 - .8 * t) + .15 * Math.exp(-t * 26), 60, 26), [0x8f94a8, 0xf3ecdf, 0xfffcf2], c => { const a = Math.atan2(c.p.x, c.p.z), y = c.p.y, low = 1 - smooth(y + .3 * noise(a * 2 + 20, y * 3 + 30, 5), .15, .75); toward(c, C(0x4b4450), .8 * low); }, true);
    const marks = Array.from({ length: 26 }, (_, i) => { const y = .5 + i / 26 * 6.6 + q() * .2, t = y / h, a = .73 + (q() - .5) * 2.6, w = .22 * (1 - .8 * t) + .16 * Math.exp(-t * 26), cx = lean * smooth(t, 0, 1) * (t < .65 ? t * .95 : 1); return bare(part(ball(8).scale(.05 + .1 * q(), .028 + .035 * q(), .022).rotateY(a), 0x4b4450).translate(cx + Math.sin(a) * w * 1.0, y, Math.cos(a) * w * 1.0)); });
    return [trunk, ...marks]; });
  const casts = [], tones = [0xf0ee9c, 0xd3df76, 0xaacb62, 0x82b35a, 0x5f9a55, 0x467f50, 0x336949];
  // Slender tops that begin low and end in a point, in loose tiers of small leaves, with white wood in the gaps
  const tops = [0, 1, 2, 3].map(k => { const q = seeded(90 + k), side = k % 2 ? 1 : -1, out = []; for (let i = 0; i < 9; i++) { const t = i / 8, w = .95 * Math.sin(Math.PI * (.2 + .74 * t)) ** .9; out.push([(i % 2 ? side : -side) * w * (.72 + .35 * q()), 3.7 + 4.5 * t + (q() - .5) * .3, (q() - .5) * .9, (.24 + .24 * Math.sin(Math.PI * (.22 + .7 * t)) + .1 * q())]); } out.push([.05, 8.55, 0, .3], [.1 * side, 7.6, .1, .38]); return out; });
  const twigs = tops.map(list => list.slice(0, 9).map(([r, y, u]) => round(tube([[0, y - .95, 0], [(r * RX + u * DX) * .45, y - .6, (r * RZ + u * DZ) * .45], [(r * RX + u * DX) * .95, y - .1, (r * RZ + u * DZ) * .95]], t => .055 - .035 * t, 8, 7), [0x8f94a8, 0xe9e1d6, 0xfffcf2])));
  T.forEach(([r, u], i) => { const s = .92 + .24 * ((i * .618) % 1), k = i % 4; A.many([...shapes[k].map(g => g.clone()), ...twigs[k].map(g => g.clone())], [[r, u, s]]); A.solid(r, u, .5); A.leafy.push({ r, u, blobs: tops[k], size: s, shades: tones, seed: 7 + k, many: 60, leaf: .36 }); casts.push([r, u, 4.6 * s, .8], [r, u, 6.4 * s, .95]); });
  A.person(-1.6, 2.4, { look: 1, turn: .3 });
  for (const [r, u, s] of [[-10.6, 11.6, 1.2], [3.2, -1.2, .9], [10.6, -.4, 1.1]]) A.wild('rock', r, u, { size: s, radius: s * .5 });
  return { path: way, tall: 17, focus: [0, -.6], casts, flora: (r, u, roll, l, x, z) => { const d = way(x, z), n = patch(x, z, 4.4, 14), m = patch(x, z, 2, 33); if (d < 1.55) return null; const own = drifts(x, z, roll, .86); if (own && own[0] !== 'lupin') return own; if (n > .28 && m > .24) { if (roll < .56) return ['lupin', 0]; if (roll > .955) return [['poppy', 0], ['daisy', 0], ['foxglove', 1], ['wild', 0], ['daisy', 1]][Math.floor(chance(Math.floor(x * 1.2), Math.floor(z * 1.2), 8) * 5)]; } if (m > .72 && roll < .24) return ['fern', 0]; return n < .2 && roll < .3 ? ['wild', 0] : null; } };
}

function flowers(A) {
  const rnd = seeded(8), way = lineOf([[-18, 9], [-9, 6.6], [-3, 3], [2, 2.8], [6, 5], [11, 3], [18, -3]]), G = [0x3f8a50, 0x5fa556, 0x82be5c];
  /** A round flower on a tall stem, whose face looks at the sun and the viewer. */
  const head = (h, n, make, middle, lean, leafs = 3) => { const q = seeded(h * 100 | 0), top = V(lean, h, .15), parts = [round(tube([[0, -.1, 0], [lean * .1, h * .4, 0], [lean * .7, h * .8, 0], top.toArray()], t => .13 - .05 * t, 26, 12), green(0x58a052))];
    for (let i = 0; i < leafs; i++) { const y = h * (.12 + .2 * i), a = .8 + i * 2.5; parts.push(round(petal({ long: 1.9 - .25 * i, wide: .62, thick: .04, cup: .2, bend: .9, tip: 1.3, belly: .4, rows: 14, sides: 12 }), green(G[(i + 1) % 3])).applyMatrix4(mat([lean * .1 * i, y, 0], [.55, a, 0]))); }
    const face = mat(top.toArray(), [.5 + .3 * q(), .73 + (q() - .5) * 1.1, 0]); return [...parts, ...make(q).map(p => p.applyMatrix4(face)), ...middle.map(p => p.applyMatrix4(face))]; };
  const petalTones = c => [C(c).multiplyScalar(.6).lerp(C(0x7a4a9a), .3).getHex(), c, C(c).lerp(C(0xfff6de), .35).getHex()];
  /** Deeper where a petal leaves the middle, with faint folds along it, and each a little different. */
  const petalPaint = (color, i) => c => { const y = c.l.y, fold = .5 + .5 * Math.cos(c.l.x * 7 + i), k = .9 + .14 * ((i * .618) % 1); toward(c, C(color).multiplyScalar(.62).lerp(C(0x8a4f9c), .28), .62 * (1 - smooth(y, .02, .6)) + .05 * fold); times(c, k, k, k); };
  const ring = (n, long, wide, color, up, cup, start = 0, o = {}) => () => Array.from({ length: n }, (_, i) => round(petal({ long, wide, thick: .05, cup: .12, tip: .7, belly: .62, bend: cup, rows: 14, sides: 16, ...o }), petalTones(color), petalPaint(color, i)).rotateX(Math.PI / 2 - up).translate(0, .02 + (i % 2) * .035, .12).rotateY(start + i / n * 6.28319));
  const dome = (r, color) => [round(new THREE.SphereGeometry(r, 26, 14, 0, 6.2832, 0, 1.6).scale(1, .55, 1), green(color, 2)), ...Array.from({ length: 34 }, (_, i) => { const a = i * 2.39996, d = Math.sqrt((i + .5) / 34) * r * .92; return bare(round(ball(7).scale(.055, .05, .055), green(0xffdc6e)).translate(Math.cos(a) * d, Math.sqrt(Math.max(0, r * r - d * d)) * .55 + .01, Math.sin(a) * d)); })];
  const daisy = (h, lean) => head(h, 1, q => ring(15, 1.42, .52, 0xfbf6ea, .12, .1)(), dome(.52, 0xf2b63d), lean);
  const pink = (h, lean) => head(h, 1, q => [...ring(9, 1.1, .72, 0xe8709c, .3, .1)(), ...ring(8, .74, .55, 0xf6a4bf, .75, .1, .3)()], dome(.36, 0xf2b63d), lean);
  const poppy = (h, lean) => head(h, 1, q => [...ring(5, 1.25, 1.25, 0xe85a44, .4, .3, .2, { tip: .3, belly: .66 })(), ...ring(4, .95, 1.1, 0xf47a58, .8, .3, .8, { tip: .3, belly: .66 })()], [round(ball(14).scale(.26, .3, .26), green(0x4e4a6a)).translate(0, .22, 0)], lean, 2);
  /** An arched stem with bells. */
  const bells = (h, color) => { const c = [[0, -.1, 0], [-.15, h * .45, 0], [.1, h * .82, 0], [.95, h, .1], [1.85, h * .86, .2]], line = new THREE.CatmullRomCurve3(c.map(p => V(...p))), parts = [round(tube(c, t => .14 - .08 * t, 40, 12), green(0x58a052))];
    for (let i = 0; i < 7; i++) { const p = line.getPointAt(.5 + i * .082), s = .78 - .055 * i; parts.push(round(lathe([[0, 0], [.2, -.03], [.34, -.2], [.38, -.55], [.44, -.82], [.6, -1], [.52, -1], [.36, -.8]], 26, 22).scale(s, s, s), green(color, 2)).applyMatrix4(mat([p.x, p.y - .1, p.z + (i % 2 ? .22 : -.05)], [i % 2 ? -.25 : .1, 0, .12]))); }
    for (let i = 0; i < 4; i++) parts.push(round(blade(2.4 - .2 * i, .26, new THREE.SphereGeometry(1, 12, 10)), green(G[i % 3])).applyMatrix4(mat([0, 0, 0], [-.85, i * 1.6 + .5, 0]))); return parts; };
  /** A dandelion clock. */
  const clock = h => { const parts = [round(tube([[0, -.1, 0], [.12, h * .5, 0], [0, h, 0]], () => .09, 20, 10), green(0x86b26a)), round(ball(14).scale(.22, .22, .22), green(0xd8c69a)).translate(0, h, 0)]; for (let i = 0; i < 110; i++) { const y = 1 - (i + .5) / 110 * 2, a = i * 2.39996, q = Math.sqrt(1 - y * y), d = V(Math.cos(a) * q, y, Math.sin(a) * q); parts.push(bare(round(tube([[d.x * .2, h + d.y * .2, d.z * .2], [d.x * 1.0, h + d.y * 1.0, d.z * 1.0]], () => .012, 1, 4), green(0xe8ecdc))), bare(round(ball(7).scale(.115, .115, .115), [0xb9cfd0, 0xf4f8f0, 0xffffff]).translate(d.x * 1.02, h + d.y * 1.02, d.z * 1.02))); } return parts; };
  const tuft = [...Array(9)].map((_, i) => round(blade(1.9 + .9 * ((i * .618) % 1), .13, new THREE.SphereGeometry(1, 8, 10)), green([0x4f9a52, 0x6cb257, 0x93c961][i % 3])).applyMatrix4(mat([Math.sin(i * 2.4) * .16, -.05, Math.cos(i * 2.4) * .16], [-1.0 + .3 * ((i * .37) % 1), i * 2.4, 0])));
  const clover = [0, 1, 2].flatMap(k => { const h = [.9, .6, .75][k], x = [0, .55, -.45][k], z = [0, .3, .4][k]; return [round(tube([[x * .3, -.05, z * .3], [x, h, z]], () => .035, 5, 7), green(0x58a052)), ...[0, 1, 2].map(i => round(petal({ long: .5, wide: .55, thick: .025, cup: .1, tip: .35, belly: .66, rows: 8, sides: 8 }).rotateX(1.25).rotateY(i * 2.0944 + k), green(0x4b9b54), c => { const d = Math.hypot(c.l.x, 0); if (c.l.y > .38 && c.l.y < .6) toward(c, C(0xa9d67c), .6); }).translate(x, h, z))]; });
  const F = [[daisy(5.4, .3), [[-6.2, -.8, 1], [10.4, -3.2, 1.05, 0], [-14, -8, 1], [2, -13, 1], [6.2, -10.4, 1.15], [-9.8, -10.4, 1.1], [-17.4, -4, 1], [16.6, -6, 1.1]]], [daisy(3.9, -.35), [[-8.6, .6, .95], [7.4, -8.4, 1.05], [13.8, 9.2, 1], [-1.6, -9.4, 1], [3.2, -8, .95], [-16, 4.6, 1], [12.2, -.4, .8]]],
    [poppy(4.7, -.2), [[4.8, -3.8, 1.05], [-11.6, -4, 1], [14.6, .2, 1], [-5.4, -12.6, 1], [10, -13, 1.1], [-7.4, -8, 1]]], [poppy(3.3, .3), [[6.6, -2.4, .95], [-13, 6.6, 1.05], [-.4, -6.6, .9], [9.4, -6, 1], [-7.8, 9.8, .8]]], [pink(4.3, .25), [[-3.4, -4.6, 1], [12.8, -7.4, 1], [-15.6, .8, 1.05], [8, 10.6, .8], [4.6, -12.2, 1.05], [-12.4, -10.6, 1]]], [pink(3.0, -.2), [[-1.8, -2.8, .9], [9.2, .2, .9], [-10, -8.6, 1.1], [-6, 11, .8], [2.4, -10.2, 1], [-3.6, -7.4, 1]]],
    [bells(5.6, 0x7a6fd6), [[-9.6, -5.6, 1], [1.4, -6.4, 1.05], [12, 6, .8], [-12.6, -1, 1], [8.4, -11.6, 1.1], [-3, -10.8, 1.1]]], [bells(4.2, 0x8f86e2), [[.6, -4.6, .85], [-15.8, 11, 1], [15.4, -11.6, 1], [5.6, -7, 1], [-5.4, -9.6, 1]]], [clock(4.6), [[7.6, -5.6, 1.05], [-13.4, -12.4, 1]]], [clock(3), [[3.2, -1.2, .85], [-4.2, 9.4, .95]]]];
  for (const [s, list] of F) { A.many(s, list); for (const [r, u] of list) A.solid(r, u, .45); }
  const taken = F.flatMap(f => f[1]).map(p => [p[0], p[1], .9]), free = (r, u) => far(r, u, taken) && way(...at(r, u)) > 1.9;
  A.many(tuft, scatter(16, 2.2, (r, u) => free(r, u) && far(r, u, [[2.8, .4, 1.6], [-11, 2.6, 2.2], [11.4, 1.4, 1.5], [-2.6, 7.8, 1.7], [10.8, 9.4, 2], [-.8, -8, 1.6], [-4.6, 1.2, 1.5], [8.4, 2, 1.5], [-11.4, 9.6, 1.5], [13.4, -5.4, 1.5], [-6.6, -5.2, 1.5], [6.6, 8.4, 1.5]]), rnd).map(([r, u]) => [r, u, .55 + rnd() * .35, rnd() * 6]));
  for (const [r, u, s, id] of [[-4.6, 1.2, .9, 2], [8.4, 2, .95, 4], [-11.4, 9.6, 1, 3], [13.4, -5.4, 1, 3], [-6.6, -5.2, .9, 4], [6.6, 8.4, .9, 2]]) { A.wild('bush', r, u, { size: s }); A.scenery.at(-1).id = id; }
  for (const [r, u, s] of [[2.8, .4, 1.5], [-11, 2.6, 1.9], [11.4, 1.4, 1.3], [-2.6, 7.8, 1.6], [10.8, 9.4, 1.8], [-.8, -8, 1.4]]) A.wild('rock', r, u, { size: s, radius: s * .5 });
  A.person(.4, 3.2, { look: 2, turn: -.2 });
  A.adds.push(motes(Array.from({ length: 26 }, () => [(rnd() - .5) * 28, (rnd() - .5) * 20, 1 + rnd() * 5, .16 + rnd() * .14]), '#ffffff', .9));
  const casts = []; void F.slice(0, 6).flatMap(([, l], i) => l.map(([r, u, s]) => [r, u, [5.4, 3.9, 4.7, 3.3, 4.3, 3][i] * s, .95 * s]));
  return { path: way, tall: 15.5, focus: [0, -2.2], sunny: (x, z, w) => smooth(patch(x, z, 3.6, 77) + w * .25, .3, .36), flora: (r, u, roll, l, x, z) => { const d = way(x, z), n = patch(x, z, 2.6, 6), m = patch(x, z, 2.2, 40); if (d < 1.6) return null; const near = Math.min(...taken.map(([a, b]) => Math.hypot(a - r, b - u))); if (near < 1.1 && roll < .34) return [m > .5 ? 'fern' : 'broad', 0]; const own = drifts(x, z, roll, .74); if (own) return own; if (n > .57 && roll < .3) return ['fern', 0]; if (m < .27 && roll < .3) return ['broad', 0]; return null; } };
}

function brook(A) {
  const rnd = seeded(31), run = lineOf([[15, -17], [9, -10], [2.5, -7.6], [-2, -3], [1.4, 1.6], [-2.6, 6], [-10, 8.4], [-19, 12]]), pool = [[1.6, 2.4, 2.6], [-8.4, 8, 2], [7.6, -9.4, 1.8]];
  const water = (x, z) => { const [r, u] = un(x, z); let d = run(x, z) - 1.55; for (const [a, b, s] of pool) d = Math.min(d, Math.hypot(r - a, u - b) - s); return d + (noise(x * .6, z * .6, 3) - .5) * 1.1; };
  const R = [[-7.4, -3.4, 4.2], [-11.8, 1.6, 3.2], [-4.4, -8.8, 3.4], [6.6, -3.4, 3.8], [10.6, 1.6, 4.4], [13, -6.6, 3.6], [-13.4, -7.6, 4.2], [4.2, -13.2, 3.4], [6, 8.6, 3], [-14.6, 5, 2.4], [14.6, 9.6, 3.4], [-5.6, 12.6, 2.6], [-1, -14.6, 3], [-9.6, -13.6, 3.6]];
  const small = [[-4.6, .2, 1.5], [-9.4, -.6, 1.3], [3.8, -5, 1.4], [8.2, 4, 1.7], [4, 5.4, 1.3], [-6.6, 5, 1.6], [12.6, 5.6, 1.2], [9.4, -6.6, 1.6], [-1.2, -9.4, 1.4], [.4, 9.4, 1.5], [-2.6, 10, 1], [2.8, 11, 1.1], [7.8, -.6, 1.3], [-10.8, 5.4, 1.2], [-6.8, -6.4, 1.4]];
  // in the water, one after another, to step across
  const steps = [[-3.2, 3.6, 1.05], [-1.7, 2.7, .95], [-.2, 2.2, 1.1], [1.4, 2.6, 1], [2.9, 2.2, 1.05], [4.2, 1.6, .9], [-9.6, 9, .9], [-7.8, 7.2, .8], [6.2, -10, 1], [-1.7, -4, .9]];
  const used = {}; for (const [r, u, s] of [...R, ...small, ...steps]) { let id = 3; const large = s > 1.12, n = used[large] = (used[large] ?? -1) + 1, all = [...new Set(Array.from({ length: 60 }, (_, i) => clumpOf({ id: i, size: s }, false)))].sort(); while (clumpOf({ id, size: s }, false) !== all[n % all.length]) id++; A.wild('rock', r, u, { size: s, radius: .45 * s }); A.scenery.at(-1).id = id; }
  const mossy = shelf(0x4e8a4c, 0x6fae55, 0x93c963, 0xb4d878); void mossy;
  A.wild('oak', -17, -1, { size: 1.2 }).wild('oak', 17, -13, { size: 1.2 }).wild('oak', -15.4, -16, { size: 1.15 }).wild('oak', 18.4, 3, { size: 1.1 });
  for (const [r, u, s] of [[-9.8, -6.2, 1.1], [9.6, -10.6, 1], [2.6, 14, 1]]) A.wild('bush', r, u, { size: s });
  A.person(1.4, 2.62, { look: 4, turn: .2, y: .62 });
  return { water, tall: 17, focus: [0, -.6], sunny: (x, z, w) => 1, flora: (r, u, roll, l, x, z) => { const w = water(x, z), n = patch(x, z, 2.6, 12), m = patch(x, z, 2.2, 40); if (w < 1.4 && n > .45 && roll < .3) return n > .6 ? ['iris', 0] : ['reed', 0]; if (m > .5 && roll < .3) return ['fern', 0]; if (m < .24 && roll < .4) return ['wild', 0]; if (n < .24 && roll < .3) return ['broad', 0]; return null; } };
}

// ==== Mushroom Hollow ====
export const DOME = d => [[.95, -.07], ...Array.from({ length: 11 }, (_, i) => [Math.max(0, Math.cos(i / 10 * 1.5708)), Math.sin(i / 10 * 1.5708) * d])], FLAT = [[.96, -.1], [1, -.03], [.93, .1], [.7, .22], [.4, .28], [.18, .34], [0, .36]], BELL = [[1.02, -.62], [1, -.5], [.86, -.1], [.68, .28], [.42, .58], [.16, .74], [0, .77]], CUPPED = [[1.0, .3], [1.04, .36], [.9, .24], [.6, .08], [.3, 0], [0, -.02]], HAT = [[1, -.16], [1.03, -.08], [.88, .1], [.6, .38], [.32, .62], [.12, .75], [0, .77]];
/** One big mushroom out of a Sculpt. wide: half the width of its cap. */
export function shroom({ tall, wide, thick = .24, lean = 0, cap = DOME(.7), color, stem = 0xf0dcdc, under = 0xa8466c, spots = 0, spot = 0xfff1dc, big = .11, skirt = true, seed = 1, glow = false, rings = 0, gills = null, wavy = 0, flat = .25 }) {
  const s = new Sculpt(), q = seeded(seed), top = [lean, tall, 0];
  s.round(tube([[0, -.12, 0], [lean * .05, tall * .3, 0], [lean * .55, tall * .7, 0], [lean, tall + .1 * wide, 0]], t => thick * wide * (1.2 - .75 * t + .45 * t * t + .7 * Math.exp(-t * 14)), 26, 24), stem);
  const stemmed = () => { const a = s.solid.at(-1).getAttribute('aPale').array; for (let i = 0; i < a.length; i += 3) a[i] += 2; }; if (wavy) stemmed();
  const place = mat(top, [.06 + .06 * q(), 0, (q() - .5) * .16 - lean * .06], wide);
  if (skirt) { s.round(lathe([[.2, .1], [.3, -.02], [.42, -.16], [.4, -.19], [.24, -.08]], 30, 18), stem, mat([lean * .72, tall * .8, 0], [0, 0, 0], wide * thick / .24)); if (wavy) stemmed(); }
  const rim = cap[0]; s.round(lathe([[rim[0], rim[1]], [.7, rim[1] * .2 + .02], [.3, .06], [0, .08]], 44), under, place);
  if (glow) s.glow(lathe(cap, 44, 22), color, place); else { const g = lathe(cap, 72, 22), p = g.getAttribute('position'); for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), d = Math.hypot(p.getX(i), p.getZ(i)), k = wavy * d * d; p.setX(i, p.getX(i) * (1 + k * (Math.sin(a * 3 + seed) + .6 * Math.sin(a * 5 + seed * 2)))); p.setZ(i, p.getZ(i) * (1 + k * (Math.sin(a * 3 + seed) + .6 * Math.sin(a * 5 + seed * 2)))); p.setY(i, p.getY(i) + k * 1.6 * Math.sin(a * 4 + seed * 3)); } s.round(g, color, place); }
  const curve = new THREE.SplineCurve(cap.map(p => new THREE.Vector2(...p)));
  for (let i = 0, used = []; i < spots; i++) { const t = .2 + .78 * Math.sqrt((i + .5) / spots), c = curve.getPointAt(Math.min(.99, 1 - (wavy ? .74 : .86) * Math.sqrt((i + .3) / spots))), d = curve.getTangentAt(Math.min(.99, 1 - (wavy ? .74 : .86) * Math.sqrt((i + .3) / spots))), a = i * 2.39996 + q() * .4, r = big * (wavy ? 1.2 + .5 * q() : .6 + .8 * q()), wv = wavy * c.x * c.x, wk = 1 + wv * (Math.sin(a * 3 + seed) + .6 * Math.sin(a * 5 + seed * 2)) + (wavy ? .012 : 0), p = V(c.x * Math.cos(a) * wk, c.y + wv * 1.6 * Math.sin(a * 4 + seed * 3) + (wavy ? .012 : 0), c.x * Math.sin(a) * wk), n = V(d.y * Math.cos(a), -d.x, d.y * Math.sin(a)).normalize(); if (used.some(o => o[0].distanceTo(p) < (o[1] + r) * (wavy ? 1.55 : 1.1))) continue; used.push([p, r]);
    s[wavy ? 'round' : 'nightMark'](ball(wavy ? 26 : 12), spot, place.clone().multiply(new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), n), V(r * (flat < .2 ? .88 + .24 * q() : 1), r * flat, r)))); }
  if (gills) for (let i = 0; i < 26; i++) { const a = i / 26 * 6.28319; s.mark(tube(cap.slice(0, -2).map(([x, y]) => [Math.cos(a) * x * 1.006, y + .008, Math.sin(a) * x * 1.006]), t => .013 * (1 - t * .6), 8, 5), gills, place); }
  return s.batches();
}
export const little = (color, spot, seed = 5, cap = DOME(.7), o = {}) => shroom({ tall: 1.25, wide: .62, thick: .28, color, spot, spots: 9, big: .15, skirt: false, seed, cap, ...o });

function caps(A) {
  const rnd = seeded(12), way = lineOf([[-18, 6], [-9, 5], [-3, 2], [2, 2.4], [7, 5], [18, 7]]);
  const K = [[{ tall: 6.2, wide: 2.9, color: 0xd4587a, spots: 24, lean: .3, seed: 3 }, [[-7.4, -3.6], [13.4, -9.4], [-15, -14]]], [{ tall: 4.5, wide: 2.2, color: 0xdd6c86, spots: 18, lean: -.3, seed: 9 }, [[8.8, -1.2], [-13.6, 3.6], [-1, -14.4]]],
    [{ tall: 5.2, wide: 3.3, thick: .17, cap: FLAT, color: 0x8a62bf, stem: 0xd9c8ec, under: 0x5b3a92, seed: 4, spots: 12, spot: 0xd8bff2, big: .08 }, [[3.4, -7.2], [-15.8, -5.4], [15.8, 1.6]]], [{ tall: 3.5, wide: 2.1, thick: .18, cap: FLAT, color: 0xa67cce, stem: 0xd9c8ec, under: 0x5b3a92, lean: .3, seed: 6 }, [[-2.6, -6], [11.4, -4.8], [-9.4, 9.8]]],
    [{ tall: 5, wide: 1.55, thick: .26, cap: BELL, color: 0x3c8c98, stem: 0xc9e4e0, under: 0x1f5f6c, seed: 7, gills: 0x7fd0c4, lean: .25 }, [[-11.4, -8], [6.4, -11.8], [13.4, 7.4]]], [{ tall: 3.4, wide: 1.15, thick: .26, cap: BELL, color: 0x54a5a6, stem: 0xc9e4e0, under: 0x1f5f6c, seed: 8, gills: 0x9be0d2, lean: -.2 }, [[-4.6, -1], [-10, -5.2], [5.2, -3.6], [11.8, 9.6]]],
    [{ tall: 4.1, wide: 1.9, cap: HAT, color: 0xd98a62, stem: 0xf6e4cc, under: 0xb0604a, seed: 11, lean: -.2, spots: 0 }, [[-6.4, -10.6], [9.6, -8.4], [-14, 12]]], [{ tall: 2.5, wide: 1.25, cap: HAT, color: 0xe5a274, stem: 0xf6e4cc, under: 0xb0604a, seed: 12, lean: .25 }, [[.8, -3.6], [6.6, 9.6], [-7.6, .8]]]];
  const taken = [], casts = [];
  for (const [o, list] of K) { A.batches(shroom({ wavy: .03, flat: .09, ...o, spots: (o.spots ?? 0) * 3 }), list); for (const [r, u] of list) { A.solid(r, u, o.wide * .35); taken.push([r, u, o.wide * .55]); casts.push([r, u, o.tall, o.wide * .92]); } }
  const free = (r, u) => far(r, u, taken, .5) && way(...at(r, u)) > 1.5, small = [[0xd4587a, 0xf8dccb], [0xa67cce, 0xe9d8fa], [0x54a5a6, 0xd9fbf0], [0xe5a274, 0xf8dccb]];
  small.forEach(([c, s], i) => { const list = scatter(8, 3.4, free, rnd).flatMap(([r, u]) => [[r, u, 1 + rnd() * .5, rnd() * 6], [r + .85, u + .35, .55 + rnd() * .3, rnd() * 6], [r - .6, u + .7, .4 + rnd() * .3, 1]]).filter(([r, u]) => free(r, u)); A.batches(little(c, s, 20 + i, [DOME(.7), FLAT, BELL.map(([x, y]) => [x * .9, y * .9]), HAT][i], i === 1 || i === 3 ? { spots: 0, wavy: .03 } : { wavy: .03, flat: .14, big: .13, spots: 24 }), list); taken.push(...list.map(p => [p[0], p[1], .5])); });
  A.person(.2, 2.6, { look: 6, turn: -.2 });
  return { hollow: true, slabs: true, path: way, tall: 17.5, focus: [0, -2], casts, flora: (r, u, roll, l, x, z) => { const n = patch(x, z, 2.8, 5), m = patch(x, z, 2.4, 19); if (way(x, z) < 1.4) return null; if (n > .66 && roll < .4) return ['dusktuft', 0]; if (m > .68 && roll < .4) return ['snowbell', 0]; if (m < .24 && roll < .35) return ['duskfern', 0]; return null; } };
}

function glow(A) {
  const rnd = seeded(41), way = lineOf([[-18, 8], [-8, 5.4], [-1, 3], [4, 3.6], [10, 1], [18, 2]]), pools = [[-6.6, 1.6, 2.5], [9.6, 7.6, 2.7], [7.2, -9, 2.2]];
  const water = (x, z) => { const [r, u] = un(x, z); return Math.min(...pools.map(([a, b, s]) => (Math.hypot((r - a) / 1.35, u - b) - s))) + (noise(x * .7, z * .7, 3) - .5) * .9; };
  const M = 0x7ff0d8, B = 0x86c8ff, L = 0xb6a0ff;
  const K = [[{ tall: 6.4, wide: 1.7, thick: .15, cap: BELL, color: M, stem: 0x7f9ad8, under: 0x2f7f8c, gills: 0xc8fff0, glow: true, lean: .5, skirt: false, seed: 2 }, [[-9.6, -4.4], [12.6, -5.4], [-3, -13]], 'mint'], [{ tall: 4.6, wide: 1.25, thick: .16, cap: BELL, color: M, stem: 0x7f9ad8, under: 0x2f7f8c, gills: 0xc8fff0, glow: true, lean: -.4, skirt: false, seed: 3 }, [[-11.6, -2], [10, -3.2], [-13, 11]], 'mint'],
    [{ tall: 5.4, wide: 2.3, thick: .11, cap: FLAT, color: B, stem: 0x7780cc, under: 0x3a63b0, glow: true, lean: -.5, skirt: false, seed: 4, spots: 12, spot: 0xe8f6ff, big: .07 }, [[3.4, -5.6], [-14.6, -9.4], [15.4, 4]], 'blue'], [{ tall: 3.7, wide: 1.6, thick: .12, cap: FLAT, color: B, stem: 0x7780cc, under: 0x3a63b0, glow: true, lean: .4, skirt: false, seed: 5 }, [[5.6, -4], [-5.4, -8.4], [-14, 3]], 'blue'],
    [{ tall: 3, wide: 1.15, thick: .16, cap: HAT, color: L, stem: 0x7a70c4, under: 0x5a45a0, glow: true, lean: .2, skirt: false, seed: 6 }, [[-1.6, -4.8], [8.6, -13], [12.8, .6], [-6.4, 8.8]], 'violet']];
  const taken = [];
  for (const [o, list, c] of K) { A.batches(shroom(o), list); for (const [r, u] of list) { A.solid(r, u, .6); taken.push([r, u, 1]); A.lamp(r, u, .4, o.wide * 1.3 + 2.6, c); } }
  const free = (r, u) => far(r, u, taken, .3) && way(...at(r, u)) > 1.5 && water(...at(r, u)) > .7;
  [[M, 'mint', BELL], [B, 'blue', DOME(.6)], [L, 'violet', HAT]].forEach(([c, k, cap], i) => { const spots = scatter(6, 3.6, free, rnd), list = spots.flatMap(([r, u]) => [[r, u, .9 + rnd() * .5, 0], [r + .7, u + .3, .5 + rnd() * .3, 2], [r - .5, u + .55, .4 + rnd() * .3, 1], [r + .2, u + .8, .35, 4]]).filter(([r, u]) => free(r, u)); A.batches(little(c, 0xffffff, 30 + i, cap, { glow: true, spots: 0, stem: 0x8f90d8 }), list); spots.slice(0, 4).forEach(([r, u]) => A.lamp(r, u, .3, 2, k)); taken.push(...list.map(p => [p[0], p[1], .5])); });
  // A soft shine around everything that glows
  for (const [o, list, c] of K) A.adds.push(motes(list.map(([r, u]) => [r + o.lean, u, o.tall + .2, o.wide * 4.8]), { mint: '#5ff0cc', blue: '#6cb4ff', violet: '#a482ff' }[c], .2, true));
  A.person(1.6, 3, { look: 0, turn: -.3, lantern: true }); A.lamp(1.6, 3.2, .5, 3.4, 'gold');
  A.adds.push(motes(Array.from({ length: 60 }, () => [(rnd() - .5) * 29, (rnd() - .5) * 21, .4 + rnd() * 5, .14 + rnd() * .2]), '#c6fff0', .85));
  return { hollow: true, slabs: true, path: way, water, tall: 17.5, focus: [0, -1.6], flora: (r, u, roll, l, x, z) => { const n = patch(x, z, 2.8, 5), m = patch(x, z, 2.2, 19); if (way(x, z) < 1.4) return null; if (n > .62 && roll < .4) return ['duskfern', 0]; if (m > .68 && roll < .4) return ['spire', 0]; return null; } };
}

function shelves(A) {
  const rnd = seeded(17), way = lineOf([[-18, 9], [-10, 7], [-4, 4.4], [2, 3.6], [9, 6], [18, 5]]);
  const T = [[-6.8, -4.2, 4.6, 0, .2, 6.4], [6.6, -5.2, 5.0, 5, .5, 8.2], [14.2, 1.8, 3.6, 7, 1, 3.6], [-14.8, 1.6, 3.8, 3, .5, 4.4], [0, -13.6, 4.4, 2, 0, 7], [-14.6, -11, 4, 6, 1, 7], [15, -12.6, 4.2, 1, 0, 7.4]];
  T.forEach(([r, u, s, l, t, tall]) => { A.trunk(r, u, s, l, t, { tall, slim: 0, clear: .85 });
    // the top, broken off long ago: pale rings in a rough edge
    const [x0, z0] = at(r, u), n = 60, pt = (a, k, y) => { const w = bigWide(l, tall / s, a) * s * k; return V(Math.cos(a) * w, y, Math.sin(a) * w); }, ringOf = (k0, k1, y0, y1, color) => { const p = []; for (let i = 0; i < n; i++) { const a = i / n * 6.28319, b = (i + 1) / n * 6.28319, q = [pt(a, k0, y0(a)), pt(b, k0, y0(b)), pt(b, k1, y1(b)), pt(a, k1, y1(a))]; for (const v of [q[0], q[2], q[1], q[0], q[3], q[2]]) p.push(v.x, v.y, v.z); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); return bare(part(g, color)); };
    const edge = a => tall + .28 * Math.sin(a * 5 + l) + .2 * Math.sin(a * 11 + l * 2), low = () => tall - .35, S = [ringOf(1.0, 1.02, () => tall - .5, edge, 0x6b4a8c), ringOf(1.02, .9, edge, low, 0xc79ac0)];
    [[.9, .78, 0xb887b4], [.78, .6, 0xd3a8c4], [.6, .44, 0xb887b4], [.44, .26, 0xd9b2c8], [.26, 0, 0xa877a6]].forEach(([a, b, c]) => S.push(ringOf(a, b, low, low, c))); A.many(S, [[r, u, 1, t]]); void x0; void z0; });
  const amber = shelf(0xb0523f, 0xe08a4a, 0xf4b866, 0xffe9bd, true), rose = shelf(0x8f3a78, 0xcf6a9c, 0xeea0bc, 0xffe3e4, true), teal = shelf(0x226070, 0x3f9c9c, 0x7accbc, 0xdcf8ea, true);
  // Steps that wind up around the two great stumps
  const stair = (t, n, from, to, up, size) => Array.from({ length: n }, (_, i) => { const k = i / (n - 1); return [1.7 + k * (up - .9), from + (to - from) * k, size * (1 - .22 * k)]; });
  A.many(amber, [...shelvesOn(T[1], stair(T[1], 8, -1.25, 1.35, 6.6, 1.55)), ...shelvesOn(T[2], [[1.2, -.9, 1.1], [2, -.2, .95], [2.7, -.8, .7]]), ...shelvesOn(T[4], [[4.4, -.6, 1.3], [5.4, 0, 1], [3.4, .3, 1.1]]), ...shelvesOn(T[0], [[4.6, .75, .8], [5.3, .45, .55]])]);
  A.many(rose, [...shelvesOn(T[0], stair(T[0], 7, 1.3, -1.2, 4.9, 1.4)), ...shelvesOn(T[6], [[3.4, -.7, 1.3], [4.4, -.2, 1.1], [5.4, -.8, .8]]), ...shelvesOn(T[1], [[6.6, -.6, .8], [7.2, -.25, .55], [4.9, -.75, .75]])]);
  A.many(teal, [...shelvesOn(T[3], [[1.4, .2, 1.2], [2.3, .75, 1], [3.1, .25, .75]]), ...shelvesOn(T[5], [[3.2, .6, 1.3], [4.3, .1, 1.1], [5.2, .7, .8]]), ...shelvesOn(T[1], [[2.0, .95, .7], [2.6, 1.2, .5]])]);
  // a fallen trunk across the lower left, grown over
  const log = { a: [-9.6, 11.6], b: [3.8, 9.4] };
  const L = tube([[...log.a], [-3, 10.8], [...log.b]].map(([r, u]) => { const [x, z] = at(r, u), [a, b] = at(0, 0); return [x - a, 1.05, z - b]; }), t => 1.35 - .12 * t, 70, 60, (t, a) => 1 + .045 * Math.sin(a * 9 + t * 5) + .025 * Math.sin(a * 17 - t * 9));
  A.many([round(L, [0x35234f, 0x6d4b90, 0xa980ba], c => { const v = .5 + .5 * noise(c.p.x * 1.1 + c.p.z * 1.4 + 90, c.p.y * 6 + 40, 8); times(c, .78 + .35 * v); })], [[0, 0]]);
  // its cut ends
  for (const [e, f] of [[log.a, log.b], [log.b, log.a]]) { const [x, z] = at(...e), [x2, z2] = at(...f), a = Math.atan2(x - x2, z - z2), w = e === log.a ? 1.35 : 1.23; A.many([[1.0, 0xb887b4], [.8, 0xd3a8c4], [.62, 0xb887b4], [.42, 0xd9b2c8], [.2, 0xa877a6]].map(([k, c], i) => bare(part(new THREE.CylinderGeometry(w * k, w * k, .06 + i * .012, 36).rotateX(Math.PI / 2), c))), [[...e, 1, a, 1.05]]); }
  for (let i = 0; i <= 12; i++) { const k = i / 12; A.solid(log.a[0] + (log.b[0] - log.a[0]) * k, log.a[1] + (log.b[1] - log.a[1]) * k, 1.3); }
  A.many(amber, [[-7.6, 11.6, .85, 1, 2.1], [-6.5, 12.2, .7, 2, 1.7], [-5.6, 11.3, .55, 0, 2.2], [1.2, 10.3, .8, 0, 2.05], [2.1, 10.7, .55, 2, 1.8]]); A.batches(little(0xf6b87a, 0xfff1dc, 9, HAT, { spots: 0 }), [[-3.2, 11, .9, 0, 2.15], [-2.4, 10.8, .65, 0, 2.2], [-1.6, 11.2, .5, 0, 2.0]]);
  const taken = [...T.map(t => [t[0], t[1], t[2] * .62]), [-6, 11.2, 2], [-2, 10.6, 2], [2.4, 9.8, 2]], free = (r, u) => far(r, u, taken, .4) && way(...at(r, u)) > 1.5;
  [[0xf0a262, 0xfff1dc, HAT], [0xcf6a9c, 0xffe3e4, DOME(.7)]].forEach(([c, s, cap], i) => A.batches(little(c, s, 50 + i, cap, i ? {} : { spots: 0 }), scatter(9, 3, free, rnd).flatMap(([r, u]) => [[r, u, 1.1 + rnd() * .5, 1], [r + .8, u + .3, .6 + rnd() * .3, 2], [r - .5, u + .7, .45 + rnd() * .2, 3]]).filter(([r, u]) => free(r, u))));
  A.person(1.2, 4, { look: 8, turn: -.2 });
  return { hollow: true, slabs: true, path: way, tall: 18, focus: [0, -1.6], casts: T.map(([r, u, s, , , tall]) => [r, u, tall * .5, s * .5]).concat(T.map(([r, u, s, , , tall]) => [r, u, tall * .95, s * .5])), flora: (r, u, roll, l, x, z) => { const n = patch(x, z, 2.8, 5), m = patch(x, z, 2.4, 19); if (way(x, z) < 1.4) return null; if (n > .62 && roll < .4) return ['duskfern', 0]; if (m > .7 && roll < .4) return ['dusktuft', 0]; if (m < .22 && roll < .4) return ['spire', 1]; return null; } };
}

function puffs(A) {
  const rnd = seeded(77), way = lineOf([[-18, 1], [-9, 3.6], [-2, 2.6], [4, 4.4], [11, 3], [18, 5]]);
  /** A round puffball, sitting low, with little warts and a small mouth at the top. */
  const puff = (color, wart, seed, open) => { const s = new Sculpt(), q = seeded(seed); s.round(lathe([[.3, -.1], [.42, .02], [.8, .22], [1.04, .72], [.96, 1.16], [.6, 1.5], ...(open ? [[.3, 1.62], [.22, 1.82], [.13, 1.8], [.09, 1.5], [0, 1.4]] : [[.24, 1.62], [0, 1.65]])], 54, 34), color);
    for (let i = 0; i < 40; i++) { const h = 1 - (i + .5) / 40 * 1.25, a = i * 2.39996 + q() * .3, w = Math.sqrt(Math.max(0, 1 - h * h)); if (open && h > .82) continue; const r = .035 + .05 * q(), y = .76 + h * .88; s.mark(ball(8), wart, new THREE.Matrix4().compose(V(Math.cos(a) * w * 1.02, y, Math.sin(a) * w * 1.02), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), V(Math.cos(a) * w, h, Math.sin(a) * w).normalize()), V(r, r * .5, r))); }
    for (let i = 0; i < 7; i++) s.add(blade(.62, .16), 0x7d64b0, mat([Math.sin(i * .9) * .3, -.02, Math.cos(i * .9) * .3], [-.1, i * .9, 0])); return s.batches(); };
  puffs.puff = puff;
  const kinds = [[puff(0xfbeacc, 0xe8bfa4, 1, true), [[-7.4, -3.4, 2.1], [9.6, -5.8, 1.75], [-13.6, 7.6, 1.6], [1, -13, 1.7]]], [puff(0xee7f7c, 0xffd9a8, 2, false), [[-4, -4.6, 1.15], [11.8, 7.4, 1.35], [-9.8, -.6, .85], [4.8, -11.2, 1.3], [-14.8, -7.6, 1.5]]], [puff(0xd45a9c, 0xffb8d4, 3, false), [[4.4, -4, 1.6], [-11.6, -8.6, 1.25], [14.4, -1.4, 1.5], [-6, 9.8, 1.15]]], [puff(0x4fb0b8, 0xb4f2e0, 4, true), [[7.2, -2, 1.05], [-1.6, -8.6, 1.7], [15, -11, 1.8], [4.6, 10.4, 1.3], [-15.8, 1.6, 1.3]]]];
  const taken = [], casts = [];
  for (const [b, list] of kinds) { A.batches(b, list.map(([r, u, s], i) => [r, u, s, i * 1.7])); for (const [r, u, s] of list) { A.solid(r, u, s * .62); taken.push([r, u, s * 1.05]); casts.push([r, u, s * .5, s * .95], [r, u, s * 1.1, s * .9]); } }
  const free = (r, u) => far(r, u, taken, .35) && way(...at(r, u)) > 1.45;
  const wee = scatter(34, 1.7, free, rnd); for (const [r, u] of wee) A.solid(r + .2, u + .1, .6); kinds.forEach(([, ], i) => A.batches(puff([0xfbeacc, 0xd45a9c, 0x4fb0b8, 0xee7f7c][i], 0xffe9d0, 10 + i, false), wee.filter((_, k) => k % 4 === i).flatMap(([r, u]) => [[r, u, .28 + rnd() * .22, rnd() * 6], [r + .55, u + .25, .15 + rnd() * .1, 1]])));
  // a fairy ring to step into, and thin pale parasols
  const ringAt = [1.4, 8.8]; A.batches(little(0xf0688a, 0xfff1dc, 3, DOME(.75), {}), Array.from({ length: 13 }, (_, i) => [-10.4 * 0 + ringAt[0] - 0 + Math.cos(i / 13 * 6.283) * 2.1, ringAt[1] - 1.2 + Math.sin(i / 13 * 6.283) * 2.1, .48 + .2 * ((i * .618) % 1), i]));
  A.batches(shroom({ tall: 4.4, wide: 1.25, thick: .09, cap: FLAT, color: 0xe9a2dc, stem: 0xe9dcf4, under: 0x9a7cc0, seed: 5, lean: .4 }), [[-10.8, -4.8, 1], [12.2, -9, 1.1], [-3, 12, .95]]); A.batches(shroom({ tall: 3.1, wide: .9, thick: .1, cap: FLAT, color: 0xe9a2dc, stem: 0xe9dcf4, under: 0x9a7cc0, seed: 6, lean: -.3 }), [[-12.2, -3.6, 1], [13.6, -7.6, 1], [2, -7.4, 1.05]]);
  A.person(-1.2, 3.2, { look: 9, turn: .3 });
  // Spores that drift from the open ones
  const S = []; for (const [r, u, s] of [...kinds[0][1], ...kinds[3][1]]) for (let i = 0; i < 46; i++) { const k = i / 46; S.push([r + (k * 3.4 + (rnd() - .5) * (.4 + 2.2 * k)) * .9, u + (rnd() - .5) * .8, s * 1.85 + k * 3.2 + (rnd() - .5) * (.3 + 1.2 * k), (.4 - .2 * k) * (.6 + .6 * rnd())]); }
  A.adds.push(motes(S, '#fffdf0', .95)); A.adds.push(motes(S.filter((_, i) => i % 9 === 4).map(([r, u, y]) => [r, u, y, 1.8]), '#ffe9d8', .1, true));
  return { hollow: true, slabs: true, path: way, tall: 17, focus: [0, -.8], casts, flora: (r, u, roll, l, x, z) => { const n = patch(x, z, 3, 5), m = patch(x, z, 2.4, 19); if (way(x, z) < 1.4) return null; if (n > .66 && roll < .42) return ['dusktuft', 0]; if (m > .7 && roll < .4) return ['spire', 0]; if (m < .3 && roll < .3) return ['snowbell', 1]; return null; } };
}
export const AREAS = { giants, birches, flowers, brook, caps, glow, shelves, puffs };
