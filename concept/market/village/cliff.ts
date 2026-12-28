// @ts-nocheck
// A band of the Meadow's cliffs in front of the ruins, with one narrow way through that a curtain of tall grass and ivy hides until it parts.
import * as THREE from 'three';
import { Shapes, face } from '../src/client/view/coast/rock';
import { custom, INK_VALUES } from '../src/client/view/ink';
import { seeded } from '../src/rules/map';
import { noise } from '../src/rules/forest';
import { HUE } from './green';
import { MID, RX, RZ, DX, DZ, RIGHT, FRONT } from './kit';
const { hypot, sin, cos, max, min, abs, round, PI } = Math, smooth = (x, a, b) => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const TOP = 3.9;
const EACH = .12, HALF = 1.75;
/** The middle of the way through, at u. */
export const middle = u => .55 * sin((45 - u) * .55) * smooth(45 - u, 0, 2);
/** Shared with the film: how far the curtain is open, and how much it trembles. */
export const OPEN = { value: 0 }, TREMBLE = { value: 0 };

export function cliffs(S, A) {
  const front = r => 45.4 + 1.1 * sin(r * .21 + 1) + .7 * sin(r * .53) + .35 * sin(r * 1.1 + 2), back = r => 38.4 + .9 * sin(r * .19 + 3) + .5 * sin(r * .47 + 1);
  const outline = side => { const mouth = front(side * 2.6), end = back(side * 2.6), p = []; for (let r = 60; r > 3.2; r -= 1.2) p.push([side * r, front(side * r)]); p.push([side * 2.75, mouth], [side * HALF + middle(mouth - .9), mouth - .9]); for (let u = mouth - 2; u > end + 1.2; u -= .8) p.push([side * HALF + middle(u), u]); p.push([side * HALF + middle(end + .8) + side * .15, end + .8], [side * 2.9, end]); for (let r = 4; r < 60; r += 1.2) p.push([side * r, back(side * r)]);
    const c = new THREE.CatmullRomCurve3(p.map(q => new THREE.Vector3(q[0], 0, q[1])), false, 'centripetal'), n = round(c.getLength() / EACH); c.arcLengthDivisions = 2000; return c.getSpacedPoints(n).map(q => [q.x, q.z]); };
  const sides = [-1, 1].map(side => ({ side, line: outline(side) }));
  // how far inside the rock a place is, in small squares worked out once
  const CELL = .15, X0 = -61, Z0 = 34, NX = round(122 / CELL), NZ = round(16 / CELL), far = new Float32Array(NX * NZ).fill(-9);
  { const nearest = new Float32Array(NX * NZ).fill(9); for (const { line } of sides) for (let k = 0; k < line.length; k += 1) { const [r, u] = line[k], i0 = round((r - X0) / CELL), j0 = round((u - Z0) / CELL); for (let j = max(0, j0 - 11); j <= min(NZ - 1, j0 + 11); j++) for (let i = max(0, i0 - 11); i <= min(NX - 1, i0 + 11); i++) { const d = hypot(X0 + i * CELL - r, Z0 + j * CELL - u); if (d < nearest[j * NX + i]) nearest[j * NX + i] = d; } }
    for (const { line } of sides) for (let j = 0; j < NZ; j++) { const u = Z0 + j * CELL, cross = []; for (let k = 1; k <= line.length; k++) { const a = line[k - 1], b = line[k % line.length]; if (a[1] > u !== b[1] > u) cross.push(a[0] + (b[0] - a[0]) * (u - a[1]) / (b[1] - a[1])); } cross.sort((a, b) => a - b); for (let q = 0; q + 1 < cross.length; q += 2) for (let i = max(0, Math.ceil((cross[q] - X0) / CELL)); i < NX && X0 + i * CELL < cross[q + 1]; i++) far[j * NX + i] = 1; }
    for (let k = 0; k < far.length; k++) far[k] = (far[k] > 0 ? 1 : -1) * nearest[k]; }
  const inside = (r, u) => { const a = (r - X0) / CELL, b = (u - Z0) / CELL, i = Math.floor(a), j = Math.floor(b); if (i < 0 || j < 0 || i >= NX - 1 || j >= NZ - 1) return -9; const p = a - i, q = b - j, k = j * NX + i; return (far[k] * (1 - p) + far[k + 1] * p) * (1 - q) + (far[k + NX] * (1 - p) + far[k + NX + 1] * p) * q; };
  const lift = (r, u, y) => { if (u < 34 || u > 50) return y; const d = inside(r, u); return d <= .5 ? y * (1 - .8 * smooth(u, 35, 38)) : y * .2 + (TOP - .02 + .55 * smooth(d, 1.2, 3) * noise(r * .3 + 70, u * .3 + 70, 8) - y * .2) * smooth(d, .5, .95); };
  const slot = (r, u) => u > 38 && u < 46.5 && abs(r - middle(u)) < 1.9;
  // the rock itself
  const into = new Shapes(() => -TOP - .05);
  for (const { side, line } of sides) { const n = line.length, rims = line.map(([r, u], i) => { const a = line[max(0, i - 2)], b = line[min(n - 1, i + 2)], l = hypot(b[0] - a[0], b[1] - a[1]); let nr = (b[1] - a[1]) / l, nu = -(b[0] - a[0]) / l; if (inside(r + nr * .4, u + nu * .4) > 0) { nr = -nr; nu = -nu; } return { s: i * EACH + (side + 1) * 200, x: r * RX + u * DX, z: r * RZ + u * DZ, nx: nr * RX + nu * DX, nz: nr * RZ + nu * DZ, nu }; });
    // between its walls it comes out less, so that there is room to walk
    const raw = line.map(([r, u]) => (abs(r) < 3.4 && u < front(r) - .5 ? .32 : 1)), full = raw.map((_, i) => { let v = 0, m = 0; for (let k = -7; k <= 7; k++) { v += raw[max(0, min(n - 1, i + k))]; m++; } return v / m; });
    for (const _ of face(rims, () => -TOP - .05, into, { out: .9, lean: .75, seed: 6 + side, full, inside: 1.4 })); }
  const rock = into.done(); rock.translate(0, TOP, 0); A.casts = [rock];
  // how far out the rock reaches, for what grows on it
  const B = .2, reach = new Map(), P = rock.getAttribute('position').array; for (let i = 0; i < P.length; i += 3) { const r = P[i] * RX + P[i + 2] * RZ, u = P[i] * DX + P[i + 2] * DZ; if (u < 41) continue; const k = round(r / B) * 100 + round(P[i + 1] / B); reach.set(k, max(reach.get(k) ?? 0, u)); }
  const out = (r, y) => { let m = 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) m = max(m, reach.get((round(r / B) + a) * 100 + round(y / B) + b) ?? 0); return m || front(r); };

  // ---- the curtain, and more of the same along the cliff so that nothing gives it away ----
  const q = seeded(4242), R = (a = 0, b = 1) => a + (b - a) * q(), pos = [], root = [], bend = [], color = [], idx = [];
  const corner = (r, y, u, base, side, t, kind, phase, c) => { pos.push(r * RX + u * DX, y, r * RZ + u * DZ); root.push(base[0] * RX + base[2] * DX, base[1], base[0] * RZ + base[2] * DZ); bend.push(side, t, kind, phase); color.push(c.r, c.g, c.b); return pos.length / 3 - 1; };
  const tint = (hex, k = 1) => new THREE.Color(hex).multiplyScalar(k), GREEN = [0x3f8a4c, 0x55a052, 0x6fb457, 0x4a9650, 0x8bbd5c, 0x347a4a];
  const blade = (r, u, y, tall, side, k = 1) => { const base = [r, y, u], n = 6, wide = R(.05, .085), lean = R(-.35, .35) * tall * .5, hue = GREEN[Math.floor(q() * GREEN.length)], low = tint(hue, .5 * k), high = tint(hue, 1.08 * k), phase = R(0, 6.28); let last = null; for (let i = 0; i <= n; i++) { const t = i / n, w = wide * (1 - t ** 2.2) * (t < .15 ? .7 : 1) + .004, x = r + lean * t * t, c = low.clone().lerp(high, smooth(t, .05, .75)), h = y + tall * t * (1 - .1 * t * abs(lean)); const a = corner(x - w, h, u + .12 * t * tall * (lean > 0 ? 1 : .6), base, side, t, 0, phase, c), b = corner(x + w, h, u + .12 * t * tall * (lean > 0 ? 1 : .6), base, side, t, 0, phase, c.clone().multiplyScalar(.93)); if (last !== null) idx.push(last, last + 1, a, last + 1, b, a); last = a; } };
  const LEAF = [...HUE.dark.slice(1, 6), ...HUE.leaf.slice(2, 5)];
  const leaf = (r, y, u, base, side, t, phase, size, dark) => { const a = R(-.9, .9) + PI, c = tint(LEAF[Math.floor(q() * LEAF.length)], dark ? .55 : R(.86, 1.05)), c2 = c.clone().multiplyScalar(.84), pts = [[0, -.5], [.42, -.28], [.36, .12], [0, .62], [-.36, .12], [-.42, -.28]].map(([x, h], i) => { const X = (x * cos(a) - h * sin(a)) * size, Y = (x * sin(a) + h * cos(a)) * size; return corner(r + X, y + Y * .82, u + Y * .3 + R(0, .02), base, side, t, 1, phase, i > 0 && i < 3 ? c2 : c); }); for (let i = 1; i < 5; i++) idx.push(pts[0], pts[i], pts[i + 1]); };
  const strand = (r, y, u, long, side, dark = false, on = null) => { const phase = R(0, 6.28), base = [r, y, u], wave = R(0, 6), bow = R(.04, .12); for (let d = 0; d < long; d += on ? R(.045, .075) : R(.075, .11)) { const t = d / long, h = y - d, x = r + sin(d * 1.7 + wave) * bow, w = (on ? .34 : .27) * (1 - .45 * t); leaf(x + R(-w, w) * .6, h, on ? out(x, h) + R(.1, .3) : u + R(-.05, .1), base, side, t, phase, R(.17, .29) * (1 - .3 * t), dark); } };
  // the mouth: a dark layer behind, lighter ones in front, and the grass at their feet
  const M = front(0) - .1, aside = r => (r < 0 ? -1 : 1) * (1.75 + .35 * abs(r) / 2 + R(-.15, .2)) - r;
  for (const [layer, n, back] of [[0, 26, -.75], [1, 26, -.35], [2, 24, 0]]) for (let i = 0; i < n; i++) { const r = -2.3 + 4.6 * (i + R(.1, .9)) / n; strand(r, TOP + R(.1, .42), M + back + R(-.1, .1), layer === 0 ? R(3.5, 4.1) : R(1.9, 3.7), aside(r), layer === 0); }
  for (let i = 0; i < 620; i++) { const r = R(-2.5, 2.5), u = M + R(-.8, 1.5) * (1 - .1 * abs(r)); blade(r, u, 0, R(1.15, 2.15) * (1 - .22 * max(0, u - M)), r < 0 ? -1 : 1, u < M - .2 ? .8 : 1); }
  // the same along the rest of the cliff
  for (const [c, w, n, l] of [[-7.4, 1.5, 17, 2.4], [-12.6, .9, 9, 1.6], [6.2, 1.1, 13, 2.8], [11.4, 1.7, 18, 1.9], [17, 1.2, 12, 2.6], [-18.5, 1.6, 16, 2.6], [-26, 1.4, 14, 2], [25, 1.6, 16, 2.2], [33, 1.2, 12, 2.6], [-35, 1.5, 14, 2.4]]) for (let i = 0; i < n; i++) { const r = c + w * (2 * (i + q()) / n - 1), k = 1 - abs((r - c) / w) ** 2; strand(r, TOP + R(0, .12), front(r), l * (.35 + .65 * k) * R(.55, 1.1), 0, i % 4 === 0, true); }
  for (const [c, w, n, l] of [[-4.6, 1.3, 210, 1.3], [-8.4, 1.6, 260, 1.7], [-13.2, 1.5, 220, 1.35], [4.6, 1.2, 190, 1.25], [8.6, 1.7, 270, 1.75], [14, 1.6, 230, 1.4], [20, 1.6, 200, 1.6], [-20, 1.7, 220, 1.6], [-28, 1.6, 180, 1.5], [28, 1.6, 180, 1.5]]) for (let i = 0; i < n; i++) { const e = R(-1, 1), r = c + w * e, u = out(r, .3) + R(-.1, .75); blade(r, u, 0, l * R(.55, 1.15) * (1 - .45 * e * e), 0); }

  const slab = [];
  return { lift, inside, slot, front, out,
    dress({ earth, tree, put, PALE, WARM }) {
      // trees and bushes on top; those beside the way lean over it
      for (const [r, u, k, lean, h] of [[-3.1, 43.2, .8, .75, 1.5], [3.3, 42.9, .85, -.7, 1.6], [-5.6, 44.2, .5, -.2, 1.3], [6.4, 43.9, .6, .3, 1.4], [-10.4, 43, 1.0, .2, 2.4], [11, 42.6, .95, -.2, 2.3], [-15.6, 42, .85, .3, 2.2], [15.8, 41.4, 1.1, .1, 2.6], [-22.4, 41.4, 1.1, -.2, 2.6], [22.6, 42, .9, .3, 2.4], [-30, 41.6, 1.0, .2, 2.6], [30, 41.2, 1.1, -.2, 2.6], [-39, 41.4, 1.1, .2, 2.6], [38.6, 41.6, 1.0, -.2, 2.6]]) tree(r, u, k, lean, { h, many: 5, hue: r * 7 % 2 > .6 ? 'dark' : 'leaf' });
      // what the ivy hangs from: an old root across the top, all grown over
      const bar = new THREE.CatmullRomCurve3([[-3.1, TOP + .05, M - .7], [-1.9, TOP + .38, M - .25], [-.2, TOP + .3, M - .15], [1.5, TOP + .44, M - .3], [3.0, TOP + .05, M - .8]].map(([r, y, u]) => new THREE.Vector3(r * RX + u * DX, y, r * RZ + u * DZ))); S.shape(new THREE.TubeGeometry(bar, 40, .2, 9), 0x6f5a50, 0, 0, 0, { line: .8 });
      const over = []; for (let i = 0; i < 9; i++) { const t = i / 8; over.push([-2.7 + 5.4 * t, TOP + .5 + .2 * sin(i * 2.3), M - .45 + .16 * sin(i * 1.7) - 44, .46 + .14 * sin(i * 3.1 + 1)]); } A.leafy.push({ r: 0, u: 44, y: 0, blobs: over, opens: true, size: 1, shades: HUE.dark, seed: 91, many: 60, leaf: .3 });
      for (const [r, y, u, w] of over) S.casters.push([r * RX + (u + 44) * DX, y, r * RZ + (u + 44) * DZ, w * .8]);
      // old paving, deep in the grass, that nobody notices until they are inside
      const p = seeded(66), Q = (a, b) => a + (b - a) * p(); for (let u = 44; u > 33; u -= .78) for (const s of [-.45, .45]) if (p() < .74) put(middle(u) + s + Q(-.12, .12), u + Q(-.1, .1), Math.PI * .2333 + Q(-.12, .12), T => T.box(0, -.02 + Q(-.04, .03), 0, Q(.7, .9), .18, Q(.6, .74), p() < .3 ? PALE : WARM, { rx: Q(-.07, .07), rz: Q(-.07, .07) }));
      for (const [r, u, k] of [[-6.2, 48.4, .5], [6.9, 48.2, .6], [-10.9, 48.8, .42], [12.8, 48.6, .5]]) put(r, u, Q(0, 6), T => T.box(0, k * .2, 0, k * 1.3, k * .9, k * 1.1, 0xa8998b, { rx: Q(-.2, .2), rz: Q(-.2, .2), j: .06 }));
      for (const [r, u, s] of [[-13.5, 53.6, 1.15], [14.4, 53, 1.2], [-24, 51, 1.3], [25, 52, 1.3]]) { A.wild('oak', r, u, { size: s, radius: s * .4 }); }
    },
    after(view, scene) {
      const { cliffs: base } = view.forest.paint, land = globalThis.__earth, own = `uniform sampler2D uLand; vec3 grownOver(vec2 p) { p -= ${MID}.; vec2 a = (vec2(p.x*${land.rx} + p.y*(${land.rz}), p.x*${land.dx} + p.y*(${land.dz})) - vec2(${land.from}))/${land.step}; float t = texelFetch(uLand, clamp(ivec2(floor(a + .5)), ivec2(0), textureSize(uLand, 0) - 1), 0).b; return uGrass[t > .66 ? 1 : t > .4 ? 0 : t > .31 ? 2 : 3]; }\n`;
      let code = base.fragmentShader; const cut = code.indexOf('in vec3 vAt, vN, vLook;'); code = code.slice(0, cut) + own + code.slice(cut).replaceAll('vAt.y', `(vAt.y - ${TOP.toFixed(2)})`).replace('turf(p, stroke)', 'grownOver(p)');
      const mesh = new THREE.Mesh(rock, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...base.uniforms, uLand: { value: land.map } }, vertexShader: base.vertexShader, fragmentShader: code, side: THREE.DoubleSide })); mesh.position.set(MID, 0, MID); mesh.frustumCulled = false; scene.add(mesh);
      const g = new THREE.BufferGeometry(); for (const [name, list, n] of [['position', pos, 3], ['aRoot', root, 3], ['aBend', bend, 4], ['color', color, 3]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, n)); g.setIndex(idx);
      const v = w => `vec3(${w.toArray().map(k => k.toFixed(5)).join()})`;
      const paint = custom(/* glsl */`in vec3 color, aRoot; in vec4 aBend; uniform float uOpen, uTremble, uNow; out vec3 vColor, vAt; const vec3 R = ${v(RIGHT)}, F = ${v(FRONT)};
void main() { float side = aBend.x, t = aBend.y, ph = aBend.w; vec3 d = position - aRoot, w = position; float still = 1. - .6*uOpen*step(.5, abs(side));
  if (aBend.z < .5) { float a = side*uOpen*mix(.75, 1.5, t)*(.85 + .2*sin(ph*3.)) + t*(.05*sin(uNow*1.5 + ph*.3 + aRoot.x*.8) + .03*sin(uNow*3.1 + ph))*still + side*uTremble*t*.22*sin(uNow*17. + ph); float r = dot(d, R), y = d.y; w = aRoot + F*dot(d, F)*(1. - .4*uOpen*abs(side)) + R*(r*cos(a) + y*sin(a)) + vec3(0., 1., 0.)*max(.02, y*cos(a) - r*sin(a)*.5); }
  else { float go = uOpen*smoothstep(-.12, .5, t); w += R*side*go*(.92 + .08*sin(ph*5.)); w += R*t*(.05*sin(uNow*1.3 + ph + t*2.) )*still + R*uTremble*t*.07*sin(uNow*15. + ph)*step(.5, abs(side)); w += F*.25*go*step(.5, abs(side)); }
  vec4 p = PLACE*vec4(w, 1.); vAt = p.xyz; vColor = color; gl_Position = projectionMatrix*viewMatrix*p; }`, /* glsl */`in vec3 vColor, vAt; void main() { float low = smoothstep(0., .7, vAt.y); o = vec4(screen(inMist(inLight(vColor*mix(uShade, uSun, .35 + .6*low), lightOn(vAt)), mistOn(vAt))), 1.); }`, { uOpen: OPEN, uTremble: TREMBLE, uNow: { value: 0 } }, { side: THREE.DoubleSide });
      const plants = new THREE.Mesh(g, paint); plants.position.set(MID, 0, MID); plants.frustumCulled = false; scene.add(plants); A.curtain = paint; A.cliffMesh = mesh;
    } };
}
