// Wim, four ideas for a spirit companion. Built facing +z, about 2 units wide, and shrunk by `size` to tiles. Poses are baked in, because these are for still pictures.
import * as THREE from 'three';
import { ball, petal, piece } from '../src/client/view/face';
import { INK_VALUES, ON_GROUND } from '../src/client/view/ink';
import { join, part } from '../src/client/view/shapes';
import { SKY } from '../src/client/view/sky';

const { sin, cos, PI, abs, max, min, sqrt, exp } = Math, sides = [-1, 1], F = [0, 0, 0];
const KEEP = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
const rgb = hex => { const c = new THREE.Color(hex).convertLinearToSRGB(); return new THREE.Vector3(c.r, c.g, c.b); };
const VIEW = { value: new THREE.Vector3(0, 1, 0) }, RIGHT = { value: new THREE.Vector3() }, UP = { value: new THREE.Vector3() };
/** Where the camera looks from, for the soft rims and for the lights that turn to it. */
export const setView = camera => { camera.matrixWorld.extractBasis(RIGHT.value, UP.value, VIEW.value); };

const V = /* glsl */`in vec3 color; in float aFade; out vec3 vC, vN; out float vFade; void main() { vC = pow(color, vec3(.4545)); vFade = aFade; vN = mat3(modelMatrix)*normal; gl_Position = projectionMatrix*viewMatrix*modelMatrix*vec4(position, 1.); }`;
/** A body of light: palest where it faces you, its own color at the rim, and a little see-through. */
const spirit = crisp => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { uView: VIEW, uDark: SKY.uDark, uCrisp: { value: crisp } }, vertexShader: V, fragmentShader: /* glsl */`in vec3 vC, vN; in float vFade; uniform vec3 uView; uniform float uDark, uCrisp; out vec4 o;
  void main() { vec3 n = normalize(vN); float face = abs(dot(n, uView)), rim = 1. - face, sun = dot(n, normalize(vec3(-.52, .86, .5)));
    vec3 c = mix(vC, vec3(1.), .62*smoothstep(.25, 1., face)*(1. - uCrisp)); c = mix(c, mix(vC*vec3(.97, .95, 1.), mix(vC, vec3(1.), .72), smoothstep(-.1, .1, sun - .55)*.75 + .25*face), uCrisp);
    c = mix(c, vec3(1.), .28*smoothstep(.86, .9, sun)); c = mix(c*vC, c, .72 + .28*smoothstep(-.35, .3, sun));
    float a = vFade*mix(.8, .98, smoothstep(.2, .8, rim)); o = vec4(c*a, a); }`, ...KEEP, depthFunc: THREE.LessEqualDepth });
const veil = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: V, fragmentShader: 'in vec3 vC, vN; in float vFade; out vec4 o; void main() { if (vFade < .02) discard; o = vec4(0.); }', colorWrite: false });
/** The finest line in the body's own color. */
const edge = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { uLine: INK_VALUES.uLine, uDark: SKY.uDark }, side: THREE.BackSide, ...KEEP,
  vertexShader: /* glsl */`in vec3 color, aOut; in float aFade; uniform float uLine; out vec3 vC; out float vFade; void main() { vC = pow(color, vec3(.4545)); vFade = aFade; vec3 n = mat3(modelMatrix)*aOut; vec4 w = modelMatrix*vec4(position, 1.); w.xyz += n/max(length(n), 1e-4)*uLine*.95; gl_Position = projectionMatrix*viewMatrix*w; }`,
  fragmentShader: /* glsl */`in vec3 vC; in float vFade; uniform float uDark; out vec4 o; void main() { vec3 c = mix(vC*vC*.74, vC, uDark*.7); float a = vFade*vFade*.9; o = vec4(c*a, a); }` });
/** From one color to the other between two places, with no line where they meet. */
const melt = (a, b, t, from, to) => { const k = min(1, max(0, (t - from) / (to - from))); return new THREE.Color(a).lerp(new THREE.Color(b), k * k * (3 - 2 * k)); };
const card = new THREE.PlaneGeometry(2, 2);
/** One smooth light, with no rings. heart: how much of it is a clear white middle. pearl: a small ball inside it. */
const light = (color, { strong = 1, heart = 0, pearl = 0, soft = 2 } = {}) => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { uR: RIGHT, uU: UP, uV: VIEW, uDark: SKY.uDark, uC: { value: rgb(color) }, uK: { value: new THREE.Vector4(strong, heart, pearl, soft) } },
  vertexShader: /* glsl */`uniform vec3 uR, uU, uV; out vec2 vAt; void main() { vAt = position.xy; float s = length(modelMatrix[0].xyz); vec3 p = modelMatrix[3].xyz + (uR*position.x + uU*position.y)*s + uV*s*.9; gl_Position = projectionMatrix*viewMatrix*vec4(p, 1.); }`,
  fragmentShader: /* glsl */`in vec2 vAt; uniform vec3 uC; uniform vec4 uK; uniform float uDark; out vec4 o; void main() { float d = length(vAt); if (d > 1.) discard; float g = pow(1. - d, uK.w)*uK.x, h = uK.y*smoothstep(.5, 0., d);
    vec3 c = mix(mix(uC, vec3(1.), .5 - .3*uDark), vec3(1.), min(1., h*1.3)); float a = min(1., g + h);
    if (uK.z > 0.) { float r = d/uK.z, in1 = smoothstep(1.06, .82, r); vec3 b = mix(vec3(1.), uC, smoothstep(.3, .95, r)*.75); b = mix(b, uC*uC*.86, smoothstep(.72, 1., r)*(1. - uDark)*.3); c = mix(c, b, in1); a = mix(a, .94, in1)*min(1., uK.x*2.2); }
    o = vec4(c*a, a*mix(1., .55, uDark*(1. - step(d, uK.z)))); }`, ...KEEP });
const pool = color => new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { uC: { value: rgb(color) }, uDark: SKY.uDark }, vertexShader: 'out vec2 vAt; void main() { vAt = position.xy; gl_Position = projectionMatrix*viewMatrix*modelMatrix*vec4(position, 1.); }',
  fragmentShader: /* glsl */`in vec2 vAt; uniform vec3 uC; uniform float uDark; out vec4 o; void main() { float d = length(vAt); if (d > 1.) discard; float a = .17*pow(1. - d*d, 2.)*(1. - .6*uDark); o = vec4(mix(uC, vec3(1.), .55)*a, a*.75); }`, ...KEEP, ...ON_GROUND, transparent: true });

// ---- shapes ----
const curve = pts => { const c = new THREE.CatmullRomCurve3(pts.map(([x, z, y = 0]) => new THREE.Vector3(x, y, z))); return t => c.getPoint(min(1, max(0, t))); };
const paint = (tris, cols) => { const g = part(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(tris, 3)), 0); g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); return g; };
/** A thin wing between two edges, from its root to its tip. shape(p, s, t) bends it, colorAt(s, t) paints it. */
function wing(side, lead, trail, shape, colorAt, thick = .03, n = 44, m = 18) {
  const L = curve(lead), T = curve(trail), at = [], col = [], k = new THREE.Color(), P = (i, j, up) => { const s = i / n, t = j / m, p = L(s).lerp(T(s), t); shape(p, s, t); p.y += up * thick * sqrt(max(0, 1 - (2 * t - 1) ** 2)) * sqrt(max(0, 1 - s ** 6)); p.x *= side; return p.toArray(); };
  for (const up of [1, -1]) for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const q = [P(i, j, up), P(i + 1, j, up), P(i + 1, j + 1, up), P(i, j + 1, up)]; k.set(colorAt((i + .5) / n, (j + .5) / m)); for (const c of up * side > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) { at.push(...q[c]); col.push(k.r, k.g, k.b); } }
  return paint(at, col);
}
/** A round body along a line. wide(t): how thick, tall: how much of that upward. */
function stroke(pts, wide, colorAt, tall = 1, N = 60, M = 22) {
  const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), at = [], col = [], k = new THREE.Color(), up = new THREE.Vector3(0, 1, 0), x = new THREE.Vector3(1, 0, 0), rows = [];
  for (let i = 0; i <= N; i++) { const t = i / N, p = c.getPointAt(t), d = c.getTangentAt(t), a = x.clone().addScaledVector(d, -d.x).normalize(), b = d.clone().cross(a), w = wide(t); rows.push(Array.from({ length: M }, (_, j) => { const q = j / M * PI * 2; return p.clone().addScaledVector(a, cos(q) * w).addScaledVector(b, sin(q) * w * tall).toArray(); })); }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const J = (j + 1) % M, q = [rows[i][j], rows[i + 1][j], rows[i + 1][J], rows[i][J]]; k.set(colorAt((i + .5) / N)); for (const n of [0, 2, 1, 0, 3, 2]) { at.push(...q[n]); col.push(k.r, k.g, k.b); } }
  return paint(at, col);
}
/** Flat folds, like paper: each has three corners, and a color. Both sides of the body are the same. */
const folds = list => { const at = [], col = [], k = new THREE.Color(); for (const [a, b, c, color, thick = .018] of list) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), C = new THREE.Vector3(...c), n = B.clone().sub(A).cross(C.clone().sub(A)).normalize().multiplyScalar(thick), t = [A, B, C].map(p => p.clone().add(n).toArray()), u = [A, B, C].map(p => p.clone().sub(n).toArray()); k.set(color);
  for (const q of [t[0], t[1], t[2], u[0], u[2], u[1], ...[0, 1, 2].flatMap(i => { const j = (i + 1) % 3; return [t[i], u[i], u[j], t[i], u[j], t[j]]; })]) { at.push(...q); col.push(k.r, k.g, k.b); } } return paint(at, col); };
const gauss = (a, w) => exp(-((a / w) ** 2)), head = (t, r, at) => t < at ? r * sqrt(max(0, 1 - (1 - t / at) ** 2)) : r;

// ---- the four ----
/** Closest to the Kitelet: a kite's sails, long ears, and two ribbons that turn into light. */
function moonkite({ a, b }) {
  const flap = (p, s) => { p.y += .1 + .52 * s ** 1.5 - .16 * sin(s * PI) * .5; };
  return { size: .235, tilt: [-.12, 0, 0], heart: [0, .12, .12, .5], geo: join([
    stroke([[0, .02, .72], [0, .08, .35], [0, .08, -.1], [0, .03, -.55], [0, 0, -.95]], t => head(t, .235, .3) * (t > .3 ? (1 - (t - .3) / .7) ** .8 + .02 : 1), () => a, .82),
    ...sides.map(s => wing(s, [[.02, .5], [.35, .34], [.8, .02], [1.32, -.42]], [[.02, -.8], [.28, -.62], [.62, -.36], [1.32, -.42]], (p, u, t) => { flap(p, u); p.z += .07 * sin(u * PI * 3) * t * (1 - u); p.y -= .07 * sin(t * PI) * u; }, u => melt(a, b, u, .4, .85))),
    ...sides.map(s => wing(s, [[.05, .42, .2], [.26, .3, .5], [.5, -.02, .66], [.62, -.42, .6]], [[.03, .3, .2], [.12, .12, .46], [.3, -.12, .62], [.62, -.42, .6]], () => {}, () => b, .03, 30, 10)),
    ...sides.map(s => wing(s, [[.0, -.75, .02], [.2, -1.2, .06], [.1, -1.7, .16], [.42, -2.25, .1], [.36, -2.9, .24]], [[-.03, -.8, .02], [.02, -1.22, .0], [-.1, -1.72, .08], [.2, -2.3, .0], [.36, -2.9, .24]], () => {}, () => b, .015, 60, 8)),
  ]), fade: (x, y, z) => z < -1 ? max(0, 1 - (-1 - z) / 1.8) ** .9 : 1, crisp: 0 };
}
/** A will-o'-the-wisp: a round light with a warm heart, whose flame streams back in three curls, on two petal wings. */
function wisp({ a, b }) {
  const lick = (pts, r) => stroke(pts, t => r * sin(min(1, t / .3) * PI / 2) * max(0, 1 - max(0, t - .3) / .7) ** .85 + .006, t => melt(a, b, t, .1, .9), 1, 60, 18);
  return { size: .25, tilt: [-.1, 0, 0], heart: [0, .12, .34, .78], core: b, geo: join([
    stroke([[0, .04, .74], [0, .07, .4], [0, .1, .02], [0, .18, -.45], [.05, .38, -.95], [-.04, .72, -1.35], [-.22, 1.02, -1.42], [-.36, 1.06, -1.2]], t => t < .22 ? .44 * sqrt(max(0, 1 - (1 - t / .22) ** 2)) : .44 * max(0, 1 - (t - .22) / .78) ** 1.15 + .008, t => melt(a, b, t, .3, .85), .92, 110, 32),
    lick([[.16, .1, 0], [.32, .14, -.5], [.5, .3, -.95], [.42, .5, -1.3], [.6, .74, -1.5]], .15), lick([[-.16, .08, 0], [-.36, .08, -.5], [-.48, .16, -.95], [-.7, .32, -1.2], [-.66, .54, -1.45]], .15),
    ...sides.map(s => wing(s, [[.2, .42, .16], [.52, .74, .34], [1.0, .66, .62], [1.26, .16, .82]], [[.24, .08, .18], [.5, -.1, .3], [.9, -.22, .52], [1.26, .16, .82]], (p, u, t) => { p.y += .34 * u - .08 * sin(t * PI) * u; }, u => melt(a, b, u, .5, 1), .03, 70, 26)),
  ]), fade: (x, y, z) => z < -.6 ? max(0, 1 - (-.6 - z) / 1.25) ** .7 : 1, crisp: 0 };
}
/** Four wide soft wings like a moon moth's, the back two with long trains. */
function veilwing({ a, b }) {
  const V1 = .5, eye = (u, t) => ((u - .62) / .13) ** 2 + ((t - .45) / .2) ** 2 < 1;
  return { size: .235, tilt: [-.05, 0, 0], heart: [0, .12, .2, .42], geo: join([
    stroke([[0, .06, .62], [0, .1, .35], [0, .08, 0], [0, .02, -.4], [0, 0, -.75]], t => head(t, .17, .28) * (t > .28 ? (1 - (t - .28) / .72) ** .7 + .02 : 1), () => a),
    ...sides.map(s => wing(s, [[.03, .42], [.42, .86], [.95, 1.02], [1.42, .72]], [[.03, .02], [.45, .02], [.98, .16], [1.42, .72]], (p, u, t) => { p.y += .08 + V1 * u ** 1.3 - .08 * sin(t * PI) * u; }, (u, t) => t < .13 || eye(u, t) ? b : a, .026, 150, 80)),
    ...sides.map(s => wing(s, [[.03, .08], [.55, .0], [.86, -.42], [.66, -1.05], [.78, -1.75], [1.18, -2.35]], [[.03, -.3], [.14, -.62], [.3, -.9], [.44, -1.25], [.6, -1.85], [1.18, -2.35]], (p, u, t) => { p.y += .03 + .3 * sin(min(1, u * 1.5) * PI / 2) - .28 * u * u - .05 * sin(t * PI); }, u => melt(a, b, u, .35, .75), .022, 70, 16)),
    ...sides.map(s => wing(s, [[.05, .56, .16], [.16, .8, .26], [.38, .98, .32], [.62, .98, .3]], [[.03, .55, .14], [.2, .7, .22], [.4, .84, .28], [.62, .98, .3]], () => {}, () => b, .02, 24, 8)),
  ]), fade: (x, y, z) => z < -1.05 ? max(0, 1 - (-1.05 - z) / 1.35) ** .8 : 1, crisp: 0 };
}
/** A kite folded out of one sheet of light. */
function starfold({ a, b }) {
  const N = [0, .06, .95], T = [0, .26, .1], K = [0, .05, -.75], L = [0, -.16, .05], list = [];
  for (const s of sides) { const R = [s * .2, .06, .3], M = [s * .62, .42, -.12], E = [s * 1.42, .78, -.5], H = [s * .52, .2, -.62], W = [s * .95, .66, .02], f = (p, q, r, c) => list.push(s > 0 ? [p, q, r, c] : [p, r, q, c]);
    f(N, T, R, b); f(R, T, M, a); f(T, H, M, a); f(T, K, H, a); f(R, M, W, a); f(W, M, E, b); f(M, H, E, a); f(N, R, L, a); f(L, R, K, a);
    f([s * .03, .24, .3], [s * .34, .62, .05], [s * .1, .26, .08], b); f([s * .1, .26, .08], [s * .34, .62, .05], [s * .3, .5, -.32], b); }
  let z = -.72, x = 0, y = .05; for (let i = 0; i < 5; i++) { const w = .2 - i * .028, l = .5 - i * .05, X = x + (i % 2 ? .13 : -.13), y2 = y + (i % 2 ? -.02 : .1), m = z - l / 2, ends = [[x, y, z], [X, y2, z - l]], mx = (x + X) / 2, my = (y + y2) / 2; list.push([ends[0], ends[1], [mx + w, my + .06, m], i % 2 ? a : b], [ends[0], [mx - w, my + .06, m], ends[1], i % 2 ? a : b]); x = X; y = y2; z -= l + .04; }
  return { size: .235, tilt: [-.08, 0, 0], heart: [0, .14, .1, .42], geo: join([folds(list)]), fade: (x, y, z) => z < -1.1 ? max(0, 1 - (-1.1 - z) / 1.95) ** .8 : 1, crisp: 1 };
}
export const WIMS = [
  { id: 'moonkite', make: moonkite, a: 0x8fe9f2, b: 0xd9fff0, glow: 0x7fe6f5, lamp: [.5, 1.25, 1.35] },
  { id: 'wisp', make: wisp, a: 0xfff0c4, b: 0xffc455, glow: 0xffd772, lamp: [1.6, 1.1, .45] },
  { id: 'veilwing', make: veilwing, a: 0xc3b2ff, b: 0xf6dcff, glow: 0xc0a6ff, lamp: [1.05, .75, 1.7] },
  { id: 'starfold', make: starfold, a: 0xffb3cf, b: 0xfff1e6, glow: 0xff9fc6, lamp: [1.6, .72, 1.05] },
];
/** One Wim. trail: places in tiles, from Wim's own, where it left orbs, the newest first: [x, y, z, radius]. */
export function makeWim(n, big = 1) {
  const w = WIMS[n], m = w.make(w), g = new THREE.Group(), body = new THREE.Group(), p = m.geo.getAttribute('position'), fade = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) fade[i] = m.fade(p.getX(i), p.getY(i), p.getZ(i)); m.geo.setAttribute('aFade', new THREE.BufferAttribute(fade, 1));
  body.rotation.order = 'YXZ'; body.rotation.set(...m.tilt); body.scale.setScalar(m.size * big); g.add(body);
  for (const [paint, order] of [[veil, 6], [edge, 7], [spirit(m.crisp), 8]]) { const o = new THREE.Mesh(m.geo, paint); o.renderOrder = order; o.frustumCulled = false; body.add(o); }
  const lit = (to, at, r, order, color, how) => { const o = new THREE.Mesh(card, light(color, how)); o.position.set(...at); o.scale.setScalar(r); o.renderOrder = order; o.frustumCulled = false; to.add(o); return o; };
  lit(g, F, .95 * big, 4, w.glow, { strong: .8, soft: 2.1 }); const [hx, hy, hz, hr] = m.heart; lit(body, [hx, hy, hz], hr, 9, m.core ?? w.glow, { strong: m.core ? .95 : .5, heart: m.core ? .55 : .5, soft: 1.8 });
  return { group: g, lamp: w.lamp, trail(spots, to) { spots.forEach(([x, y, z, r, k = 1]) => lit(to, [x, y, z], r * 3.2, 5, w.glow, { strong: .62 * k, pearl: .31, soft: 2.2 })); },
    ground(to, x, z, r = 1.25) { const o = new THREE.Mesh(card, pool(w.glow)); o.rotation.x = -PI / 2; o.position.set(x, .03, z); o.scale.setScalar(r); o.renderOrder = 3; to.add(o); } };
}

// ---- Second and third round: the Wisp in six colors, with an even glow, a thicker line, and flames behind it that merge, split and fade ----
export const COLORS = [
  { id: 'Gold', a: 0xffe09a, b: 0xffb040, glow: 0xffcf6e, lamp: [1.5, 1.0, .42] }, { id: 'Ember', a: 0xffc4a0, b: 0xff7a55, glow: 0xff9c78, lamp: [1.6, .75, .5] }, { id: 'Rose', a: 0xffbfd8, b: 0xf26ea8, glow: 0xff9cc6, lamp: [1.55, .65, 1.05] },
  { id: 'Lilac', a: 0xd2c2ff, b: 0x9678ee, glow: 0xb9a2ff, lamp: [1.0, .72, 1.65] }, { id: 'Sky', a: 0xb9e0ff, b: 0x55a8f2, glow: 0x8fccff, lamp: [.55, 1.0, 1.6] }, { id: 'Mint', a: 0xc2f5dc, b: 0x3fc9ae, glow: 0x86ecc8, lamp: [.5, 1.35, 1.0] },
];
export const LOOP = 4; // seconds until everything is back where it was
const TURN = 2 * PI / LOOP;
const calm = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { uView: VIEW, uDark: SKY.uDark }, vertexShader: V, fragmentShader: /* glsl */`in vec3 vC, vN; in float vFade; uniform vec3 uView; uniform float uDark; out vec4 o;
  void main() { vec3 n = normalize(vN); float face = abs(dot(n, uView)), sun = dot(n, normalize(vec3(-.52, .86, .5)));
    vec3 c = mix(vC, vec3(1.), .16 + .16*smoothstep(.3, .95, face)); c = mix(c*mix(vec3(1.), vC, .35), c, smoothstep(-.3, .35, sun)); c = mix(c, vC, uDark*.25); c = mix(c, vec3(1.), uDark*.1); float a = vFade*.92; o = vec4(c*a, a); }`, ...KEEP, depthFunc: THREE.LessEqualDepth });
const rim = edge.clone(); rim.uniforms = edge.uniforms; rim.vertexShader = edge.vertexShader.replace('uLine*.95', 'uLine*1.9'); rim.fragmentShader = edge.fragmentShader.replace('mix(vC*vC*.74, vC, uDark*.7)', 'mix(vC*mix(vec3(1.), vC, .75)*.86, vC*vC*.95, uDark)').replace('vFade*vFade*.9', 'vFade');
/** The Wisp's shape at one moment: its wings beat and its flame waves. */
function flame({ a, b }, t) {
  const beat = sin(t * TURN * 12), wave = (p, k = 1) => { const q = max(0, -p[2] - .1); return [p[0] + sin(t * TURN * 4 + p[2] * 2.6 * k) * .17 * q, p[1] + sin(t * TURN * 3 + p[2] * 2.2) * .1 * q, p[2]]; };
  const lick = (pts, r, k) => stroke(pts.map(p => wave(p, k)), t => r * sin(min(1, t / .3) * PI / 2) * max(0, 1 - max(0, t - .3) / .7) ** .85 + .006, t => melt(a, b, t, .1, .9), 1, 60, 18);
  const g = join([
    stroke([[0, .04, .74], [0, .07, .4], [0, .1, .02], [0, .18, -.45], [.05, .38, -.95], [-.04, .72, -1.35], [-.22, 1.02, -1.42], [-.36, 1.06, -1.2]].map(p => wave(p)), t => t < .22 ? .42 * sqrt(max(0, 1 - (1 - t / .22) ** 2)) : .42 * max(0, 1 - (t - .22) / .78) ** 1.1 + .008, t => melt(a, b, t, .2, .85), .92, 110, 32),
    lick([[.16, .1, 0], [.32, .14, -.5], [.5, .3, -.95], [.42, .5, -1.3], [.6, .74, -1.5]], .15, 1.2), lick([[-.16, .08, 0], [-.36, .08, -.5], [-.48, .16, -.95], [-.7, .32, -1.2], [-.66, .54, -1.45]], .15, .8),
    ...sides.map(s => wing(s, [[.2, .42, .16], [.52, .74, .34], [1.0, .66, .62], [1.26, .16, .82]], [[.24, .08, .18], [.5, -.1, .3], [.9, -.22, .52], [1.26, .16, .82]], (p, u, w) => { p.y += .34 * u - .08 * sin(w * PI) * u + (beat - .35) * .34 * u ** 1.3; }, u => melt(a, b, u, .35, 1), .03, 70, 26)),
  ]), p = g.getAttribute('position'), fade = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) fade[i] = max(0, 1 - max(0, -.75 - p.getZ(i)) / 1.35) ** .7; g.setAttribute('aFade', new THREE.BufferAttribute(fade, 1)); return g;
}
/** The Wisp, and an aura that follows all of its shape instead of a bright middle. */
export function makeWisp(color, t) {
  const c = COLORS[color], geo = flame(c, t), g = new THREE.Group(), body = new THREE.Group(); body.rotation.set(-.1, 0, 0); body.scale.setScalar(.25); g.add(body);
  for (const [paint, order] of [[veil, 6], [rim, 7], [calm, 8]]) { const o = new THREE.Mesh(geo, paint); o.renderOrder = order; o.frustumCulled = false; body.add(o); }
  for (const [x, y, z, r, k] of [[0, .1, .3, 2.6, .28], [0, .25, -.45, 2.8, .32], [0, .6, -1.2, 2.4, .28], [.8, .4, .5, 1.9, .22], [-.8, .4, .5, 1.9, .22]]) { const o = new THREE.Mesh(card, light(c.glow, { strong: k, soft: 1.7 })); o.position.set(x, y, z); o.scale.setScalar(r); o.renderOrder = 4; o.frustumCulled = false; body.add(o); }
  return { group: g, lamp: c.lamp, geo, ground(to, x, z) { const o = new THREE.Mesh(card, pool(c.glow)); o.rotation.x = -PI / 2; o.position.set(x, .03, z); o.scale.setScalar(1.2); o.renderOrder = 3; to.add(o); } };
}
const MOST = 140, own = (i, k) => { const s = sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };
const smooth = (a, b, x) => { const k = min(1, max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
/** What comes off it: strands of points [where, across, up, how thick, how clear]. Strands that touch flow into one shape. from(t): where its tail was at that time. */
export const TRAILS = [
  // Small flames that lean together, become one, pull apart again and go out
  { id: 'Flamelets', melt: 130, strands(from, now) { const each = LOOP / 20, life = 1.9, out = []; for (let n = Math.floor(now / each); n * each > now - life; n--) { const i = ((n % 20) + 20) % 20, age = now - n * each, k = age / life, big = (.03 + .016 * own(i, 1)) * (.25 + .75 * smooth(0, .12, k)) * (1 - .7 * smooth(.45, 1, k)), pull = sin(age * 4.6 + (i % 2) * PI) * .06, clear = 1 - smooth(.6, 1, k), long = big * (4.6 + 1.2 * sin(age * 8 + i));
      const x = pull + (own(i, 2) - .5) * .07, y = age * .11 + (own(i, 3) - .5) * .08; out.push(Array.from({ length: 8 }, (_, j) => { const q = j / 7; return [from(n * each), x + (sin(age * 6 + i * 2 - q * 3.4) * 1.1 - .6) * big * q ** 1.1, y + q * long, big * (.55 + .5 * sin(PI * min(1, q * 1.5 + .12))) * (1 - q) ** 1.1, clear]; })); } return out; } },
  // One stream of fire that thins, tears into pieces, joins again and is gone
  { id: 'Fire ribbon', melt: 110, strands(from, now) { const each = LOOP / 50, life = 1.8, out = [], main = []; for (let n = Math.floor(now / each); n * each > now - life; n--) { const i = ((n % 50) + 50) % 50, age = now - n * each, k = age / life, tear = smooth(.12, .42, k), way = sin(i * 2 * PI / 10 + age * 3), big = .034 * (1 - k) ** .45 * max(0, 1 - tear * (.62 + .62 * way)) ** .8 * (.35 + .65 * smooth(0, .1, k)), y = sin(i * 2 * PI / 25 + age * 3.5) * .1 * smooth(0, .4, k) + age * .07, clear = 1 - smooth(.6, 1, k);
      main.push([from(n * each), 0, y, big, clear]); const tall = (1 - tear + tear * max(0, -way)) * (1 - .4 * k); if (i % 3 === 0 && i < 48 && big > .008 && tall > .15) out.push(Array.from({ length: 5 }, (_, j) => { const q = j / 4; return [from(n * each), (-.13 * q ** 1.3 + sin(age * 6 + i - q * 2.4) * .025 * q) * tall, y + q * (.1 + .05 * own(i, 6) + .035 * sin(age * 7 + i)) * tall, big * .85 * (1 - q) ** 1.05, clear]; })); } out.push(main); return out; } },
  // Thin curls like smoke from a candle, that wind around each other and unwind
  { id: 'Curling wisps', melt: 170, strands(from, now) { const each = LOOP / 11, life = 2.0, out = []; for (let n = Math.floor(now / each); n * each > now - life; n--) { const i = ((n % 11) + 11) % 11, age = now - n * each, k = age / life, way = i % 2 ? 1 : -1, grow = .35 + .65 * smooth(0, .35, k), clear = 1 - smooth(.55, 1, k), line = []; let x = sin(age * 3 + i * PI) * .05, y = age * .1 - .06, a = PI / 2 + way * (.1 + .3 * sin(age * 2.2 + i));
      const N = 13, step = (.032 + .008 * own(i, 4)) * grow; for (let j = 0; j < N; j++) { const q = j / (N - 1); line.push([from(n * each), x, y, .021 * sin(PI * min(1, q * .75 + .1)) ** .9 * (1 - q ** 3) * grow * (1 - .4 * k), clear]); a -= way * (1.05 * q * q - .24 + .06 * sin(age * 2.2)); x += Math.cos(a) * step; y += sin(a) * step; } out.push(line); } return out; } },
];
/** Draws drops as one liquid shape on a card that faces the camera. */
export function makeTrail(kind, color, middle, from, now) {
  const c = typeof color === 'object' ? color : COLORS[color], T = typeof kind === 'object' ? kind : TRAILS[kind], soft = T.soft ?? 0, list = () => Array.from({ length: MOST }, () => new THREE.Vector4(9, 9, 0, 0)), at = list(), to = list(), v = new THREE.Vector3();
  const flat = ([p, x, y, r, clear]) => { v.copy(p).sub(middle); return [v.dot(RIGHT.value) + x, v.dot(UP.value) + y, r, clear]; }; let N = 0;
  for (const strand of T.strands(from, now)) { const q = strand.map(flat); for (let i = 1; i < q.length; i++) if (max(q[i][2], q[i - 1][2]) > .002 && N < MOST) { at[N].set(...q[i - 1]); to[N++].set(...q[i]); } }
  const m = new THREE.Mesh(card, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { uR: RIGHT, uU: UP, uV: VIEW, uDark: SKY.uDark, uLine: INK_VALUES.uLine, uAt: { value: at }, uTo: { value: to }, uN: { value: N }, uMelt: { value: T.melt }, uSoft: { value: soft }, uEdge: { value: T.line ?? 1 }, uTime: { value: now * TURN }, uA: { value: rgb(c.a) }, uB: { value: rgb(c.b) }, uG: { value: rgb(c.glow) } },
    vertexShader: /* glsl */`uniform vec3 uR, uU, uV; out vec2 vAt; void main() { vAt = position.xy*1.6; gl_Position = projectionMatrix*viewMatrix*vec4(modelMatrix[3].xyz + uR*vAt.x + uU*vAt.y + uV*.25, 1.); }`,
    fragmentShader: /* glsl */`in vec2 vAt; uniform vec4 uAt[${MOST}], uTo[${MOST}]; uniform int uN; uniform float uSoft, uEdge, uMelt, uTime, uDark, uLine; uniform vec3 uA, uB, uG; out vec4 o;
      void main() { vec2 p = vAt + .0035*vec2(sin(vAt.y*34. - uTime*6.), sin(vAt.x*29. + uTime*4.)); float sum = 0., clear = 0., near = 0.;
        for (int i = 0; i < uN; i++) { vec4 q0 = uAt[i], q1 = uTo[i]; vec2 l = q1.xy - q0.xy; vec4 q = mix(q0, q1, clamp(dot(p - q0.xy, l)/max(dot(l, l), 1e-7), 0., 1.)); float d = length(p - q.xy) - q.z, w = exp(-d*uMelt); sum += w; clear += w*q.w; near += q.w*q.z*q.z*exp(-dot(p - q.xy, p - q.xy)*90.); }
        if (sum < 1e-6 && near < 1e-6) discard; float d = -log(max(sum, 1e-9))/uMelt, k = clear/max(sum, 1e-9), px = max(fwidth(d), 1e-4), in1 = smoothstep(px + uSoft, -px - uSoft, d)*k*.95, line = smoothstep(-uLine*1.5 - px, -uLine*1.5 + px, d);
        vec3 c = mix(mix(uA, vec3(1.), .28), uB, smoothstep(-.02, .002, d)*.6); vec3 rim = mix(uB*mix(vec3(1.), uB, .6)*.93, uB, uDark); c = mix(c, rim, line*(1. - .35*uDark)*uEdge);
        float g = min(.6, near*(24. + 14.*uDark)); vec3 h = mix(uG, vec3(1.), .4 - .2*uDark); o = vec4(mix(h*g, c, in1), max(in1, g*mix(1., .55, uDark)*(1. - in1) + in1)); }`, ...KEEP }));
  m.position.copy(middle); m.renderOrder = 5; m.frustumCulled = false; return m;
}

// ---- Third round: wings that stay clear of the tails, a slow bob, and spirit stuff that comes off the tips of the three tails ----
export const SLOW = 6, SWAY = 2 * PI / SLOW;
const TAILS3 = [
  [[0, .04, .74], [0, .07, .4], [0, .1, .02], [0, .2, -.45], [.05, .42, -.95], [-.03, .78, -1.38], [-.14, 1.16, -1.6], [-.1, 1.5, -1.72]],
  [[.18, .12, .05], [.33, .18, -.4], [.5, .34, -.78], [.47, .58, -1.06], [.6, .88, -1.22]],
  [[-.16, .12, .05], [-.32, .16, -.38], [-.5, .28, -.72], [-.58, .5, -.98], [-.52, .8, -1.14]],
];
const swayed = (p, t, k) => { const q = max(0, -p[2] - .1); return new THREE.Vector3(p[0] + sin(t * SWAY * 3 + p[2] * 2.4 + k) * .13 * q, p[1] + sin(t * SWAY * 2 + p[2] * 2 + k) * .07 * q, p[2]); };
/** Where the tip of a tail is, in the body's own units. */
export const tipOf = (i, t) => swayed(TAILS3[i].at(-1), t, i * .3);
const line3 = (i, t) => TAILS3[i].map(p => swayed(p, t, i * .3).toArray());
export function makeSpirit(color, t) {
  const c = COLORS[color], { a, b } = c, beat = sin(t * SWAY * 6), lick = i => stroke(line3(i, t), t => .14 * sin(min(1, t / .3) * PI / 2) * max(0, 1 - max(0, t - .3) / .7) ** .9 + .004, t => melt(a, b, t, .15, .95), 1, 60, 18);
  const geo = join([
    stroke(line3(0, t), t => t < .2 ? .42 * sqrt(max(0, 1 - (1 - t / .2) ** 2)) : .42 * max(0, 1 - (t - .2) / .8) ** 1.25 + .005, t => melt(a, b, t, .2, .9), .92, 110, 32), lick(1), lick(2),
    // the wings start further forward and reach out to the sides, well below the tails
    ...sides.map(s => wing(s, [[.2, .32, .14], [.55, .46, .04], [.95, .44, .05], [1.28, .32, .13], [1.62, .16, .28]], [[.2, .12, .34], [.55, .04, .44], [.95, .02, .48], [1.28, .06, .43], [1.62, .16, .28]], (p, u, w) => { p.y += -.07 * sin(w * PI) * u + (beat * .8 + .1) * .4 * u ** 1.4; }, u => melt(a, b, u, .35, 1), .03, 70, 26)),
  ]), p = geo.getAttribute('position'), fade = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) fade[i] = 1 - .55 * smooth(.45, 1.45, p.getY(i)) * smooth(-.6, -1, p.getZ(i)); geo.setAttribute('aFade', new THREE.BufferAttribute(fade, 1));
  const g = new THREE.Group(), body = new THREE.Group(); body.rotation.set(-.1, 0, 0); body.scale.setScalar(.25); g.add(body);
  for (const [paint, order] of [[veil, 6], [rim, 7], [calm, 8]]) { const o = new THREE.Mesh(geo, paint); o.renderOrder = order; o.frustumCulled = false; body.add(o); }
  for (const [x, y, z, r, k] of [[0, .1, .3, 2.6, .28], [0, .3, -.5, 2.8, .32], [0, .8, -1.3, 2.3, .26], [.85, .2, .4, 1.9, .2], [-.85, .2, .4, 1.9, .2]]) { const o = new THREE.Mesh(card, light(c.glow, { strong: k, soft: 1.7 })); o.position.set(x, y, z); o.scale.setScalar(r); o.renderOrder = 4; o.frustumCulled = false; body.add(o); }
  return { group: g, body, lamp: c.lamp, ground(to, x, z) { const o = new THREE.Mesh(card, pool(c.glow)); o.rotation.x = -PI / 2; o.position.set(x, .03, z); o.scale.setScalar(1.2); o.renderOrder = 3; to.add(o); } };
}
/** Goes through what came off the three tips lately: use(tail, number, age, share of its life). `many` come off in one round, a multiple of 3. */
const lately = (many, life, now, use) => { const each = SLOW / many; for (let n = Math.floor(now / each); n * each > now - life; n--) { const i = ((n % many) + many) % many; use(i % 3, i, now - n * each, (now - n * each) / life, n * each); } };
/** from(tail, t): where that tail's tip was at t, mostly carried along with Wim. soft: how blurred the edge is, in tiles. */
export const SHEDS = [
  // The tip stretches, a small lick of flame lets go, sways up and thins to nothing
  { id: 'Loose licks', melt: 130, soft: .004, line: .55, strands(from, now) { const out = []; lately(18, 2.3, now, (tail, i, age, k, born) => { const own1 = own(i, 1), free = smooth(.18, .5, k), big = (.017 + .007 * own1) * smooth(0, .2, k) * (1 - k) ** .7, long = (.1 + .06 * own1) * smooth(0, .3, k) * (1 + .3 * k), side = own(i, 2) - .5, x = side * .16 * free * k + sin(age * 2.4 + i) * .035 * free, y = .26 * free * k + .012;
      out.push(Array.from({ length: 10 }, (_, j) => { const q = j / 9; return [from(tail, born), x + sin(age * 3 + i * 1.7 - q * 3.2) * .03 * (q + .2 * free), y + q * long - .02 * (1 - free), big * sin(PI * min(1, .5 - .42 * free + q * (.5 + .42 * free))) ** .9 * (1 - .25 * q), .62 * (1 - smooth(.5, 1, k))]; })); }); return out; } },
  // Soft mist that breathes out of the tips, folds over itself and melts into the air
  { id: 'Spirit breath', melt: 60, soft: .026, line: 0, strands(from, now) { const out = []; lately(18, 2.7, now, (tail, i, age, k, born) => { const own1 = own(i, 1), big = (.004 + .026 * smooth(0, .5, k)) * (.8 + .4 * own1) * smooth(0, .15, k), long = .13 + .15 * smooth(0, .8, k), way = i % 2 ? 1 : -1, x = way * .05 * k + sin(age * 1.7 + i) * .03 * k, y = .24 * k;
      out.push(Array.from({ length: 9 }, (_, j) => { const q = j / 8, a = age * 1.6 + i * 1.3 - q * 3.6; return [from(tail, born), x + sin(a) * .055 * q * (.3 + k), y - .02 * (1 - k) + q * long + cos(a) * .02 * q, big * sin(PI * (.03 + .94 * q)) ** 1.5, .7 * (1 - smooth(.3, 1, k))]; })); }); return out; } },
  // The tips fray into small shreds of light, no two alike, that flit up on their own ways
  { id: 'Flitting shreds', melt: 210, soft: .003, line: .4, strands(from, now) { const out = []; lately(66, 2.3, now, (tail, i, age, k, born) => { const o1 = own(i, 1), o2 = own(i, 2), o3 = own(i, 3), way = s => { const f = s / 2.3; return [(o1 - .5) * .3 * f + sin(s * (2.6 + 2 * o2) + i * 2.1) * .04 * smooth(0, .5, f), .34 * f * (.65 + .6 * o3) + sin(s * 3.1 + i) * .012]; }, big = (.0055 + .0095 * o2 ** 2) * smooth(0, .12, k) * (1 - k) ** .5 * (.75 + .25 * sin(age * 6 + i));
      out.push(Array.from({ length: 4 }, (_, j) => { const q = j / 3, [x, y] = way(max(0, age - q * (.16 + .2 * o3))); return [from(tail, born), x, y, big * (1 - q) ** .7, .85 * (1 - smooth(.5, 1, k))]; })); }); return out; } },
];

// ---- Fourth round: the back half is a living flame. Body and flame are one liquid shape, that bends, forks, lets pieces go and throws small sparks ----
/** high: how tall in tiles. stir: how far its edge moves. sway: how far it bends. thin: how narrow its tongues are. rise: how fast shapes climb, in rows of noise for one round. sparks: how many in one round. */
export const FLAMES = [
  { id: 'Soft billow', high: .5, stir: .056, sway: .055, thin: 8, rise: 7, sparks: 15 },
  { id: 'Licking flame', high: .52, stir: .07, sway: .075, thin: 12, rise: 9, sparks: 24 },
  { id: 'Crackling flame', high: .54, stir: .088, sway: .08, thin: 15, rise: 13, sparks: 48 },
];
const faint = rim.clone(); faint.uniforms = rim.uniforms; faint.vertexShader = rim.vertexShader.replace('uLine*1.9', 'uLine*1.6'); faint.fragmentShader = rim.fragmentShader.replace('mix(vec3(1.), vC, .75)*.86', 'mix(vec3(1.), vC, .4)*.95').replace('vC*vC*.95', 'vC*.97');
/** bend: how far the top hangs behind to the side, lean: how far the body tilts. */
export function makeEmber(color, kind, t, bend = 0, lean = 0) {
  const c = COLORS[color], { a, b } = c, F = FLAMES[kind], beat = sin(t * SWAY * 6), g = new THREE.Group(), body = new THREE.Group(); body.rotation.set(-.1, 0, 0); body.scale.setScalar(.25); g.add(body);
  const geo = join(sides.map(s => wing(s, [[.16, .3, .14], [.55, .46, .06], [.95, .44, .07], [1.28, .32, .15], [1.62, .16, .28]], [[.16, .12, .36], [.55, .04, .46], [.95, .02, .5], [1.28, .06, .44], [1.62, .16, .28]], (p, u, w) => { p.y += -.07 * sin(w * PI) * u + (beat * .8 + .1) * .4 * u ** 1.4; }, u => melt(a, b, u, .35, 1), .03, 70, 26)));
  geo.setAttribute('aFade', new THREE.BufferAttribute(new Float32Array(geo.getAttribute('position').count).fill(1), 1));
  for (const [paint, order] of [[veil, 6], [faint, 7], [calm, 8]]) { const o = new THREE.Mesh(geo, paint); o.renderOrder = order; o.frustumCulled = false; body.add(o); }
  for (const [x, y, z, r, k] of [[0, .1, .3, 2.6, .28], [0, .3, -.5, 2.8, .32], [0, .8, -1.3, 2.3, .22], [.85, .2, .4, 1.9, .2], [-.85, .2, .4, 1.9, .2]]) { const o = new THREE.Mesh(card, light(c.glow, { strong: k, soft: 1.7 })); o.position.set(x, y, z); o.scale.setScalar(r); o.renderOrder = 4; o.frustumCulled = false; body.add(o); }
  const m = new THREE.Mesh(card, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { uR: RIGHT, uU: UP, uV: VIEW, uDark: SKY.uDark, uLine: INK_VALUES.uLine, uT: { value: t / SLOW }, uF: { value: new THREE.Vector4(F.high, F.stir, F.sway, F.thin) }, uRise: { value: F.rise }, uBend: { value: bend }, uLean: { value: lean }, uA: { value: rgb(a) }, uB: { value: rgb(b) } },
    vertexShader: /* glsl */`uniform vec3 uR, uU, uV; out vec2 vAt; void main() { vAt = position.xy*2.; gl_Position = projectionMatrix*viewMatrix*vec4(modelMatrix[3].xyz + uR*vAt.x + uU*vAt.y + uV*.3, 1.); }`,
    fragmentShader: /* glsl */`in vec2 vAt; uniform vec4 uF; uniform float uT, uRise, uBend, uLean, uDark, uLine; uniform vec3 uA, uB; out vec4 o;
      float dot2(vec2 i, vec2 f, float rows, float s) { i.y = mod(i.y, rows); float a = fract(sin(dot(i + s, vec2(127.1, 311.7)))*43758.5453)*6.2832; return dot(vec2(cos(a), sin(a)), f); }
      // noise that climbs, and is back where it was after a round
      float climb(vec2 p, float rows, float s) { p.y -= uT*rows; vec2 i = floor(p), f = p - i, k = f*f*f*(f*(f*6. - 15.) + 10.); return 1.5*mix(mix(dot2(i, f, rows, s), dot2(i + vec2(1, 0), f - vec2(1, 0), rows, s), k.x), mix(dot2(i + vec2(0, 1), f - vec2(0, 1), rows, s), dot2(i + vec2(1), f - vec2(1), rows, s), k.x), k.y); }
      const float R = .116;
      void main() { float s = sin(uLean), q = cos(uLean); vec2 p = mat2(q, s, -s, q)*vAt; float h = p.y/uF.x, up = max(h, 0.), free = smoothstep(.1, .8, h);
        p.x -= uBend*up*up; p.x += uF.z*free*(climb(vec2(1.7, p.y*4.5), uRise, 3.) + .25*sin(6.2832*(uT*3. - up*.55)));
        float wide = h < 0. ? R : h < 1. ? R*pow(1. - h, 1.05)*(1. + .1*sin(3.1416*min(1., h*1.6))) : -(h - 1.)*.17;
        float d = p.y < 0. ? length(p) - R : (abs(p.x) - wide)*mix(1., .86, smoothstep(0., .05, p.y));
        // two smaller tongues beside the big one, that grow and shrink in turn
        for (float e = -1.; e < 2.; e += 2.) { float tall = .62 + .13*sin(6.2832*(uT*4. + e*.21)) + .06*sin(6.2832*(uT*7. - e*.3)), k = p.y/(uF.x*tall), mid = e*(.046 + .15*k - .045*k*k + .016*sin(6.2832*(uT*3. - k*.7 + e*.2))), w = k < 1. ? .054*pow(max(1. - k, 0.), .8) : -(k - 1.)*.12, side = (abs(p.x - mid) - w)*.86; if (p.y < 0.) side = 1.; float m = clamp(.5 + .5*(side - d)/.016, 0., 1.); d = mix(side, d, m) - .016*m*(1. - m); }
        float n = climb(vec2(p.x*uF.w + 4.3, p.y*uF.w*.42), uRise, 11.) + .42*climb(vec2(p.x*uF.w*2. + 8.1, p.y*uF.w*.85), uRise*2., 29.);
        d -= uF.y*n*free*(1. + .5*up); d += .004*climb(vec2(p.x*9., p.y*9.), uRise, 41.)*(1. - free);
        float px = max(fwidth(d), 1e-4), soft = .002 + .007*smoothstep(.5, 1.3, h), in1 = smoothstep(px + soft, -px - soft, d), clear = 1. - smoothstep(.95, 1.62, h); if (in1*clear < .004) discard;
        vec3 deep = mix(uA, vec3(1.), .24 + .06*uDark), c = mix(uB, deep, mix(.62, 1., smoothstep(-.02, .085, -d))*(1. - .55*smoothstep(.2, 1.05, h)));
        float line = smoothstep(-uLine*1.5 - px, -uLine*.6 + px, d); c = mix(c, uB*mix(vec3(1.), uB, .5)*.95, line*.62*(1. - .75*smoothstep(.1, .9, h))*(1. - .3*uDark));
        float a = in1*clear*mix(.96, .74, smoothstep(.4, 1.1, h)); o = vec4(c*a, a); }`, ...KEEP }));
  m.position.set(0, .1, .3).multiplyScalar(.25); m.renderOrder = 9; m.frustumCulled = false; g.add(m);
  return { group: g, lamp: c.lamp, ground(to, x, z) { const o = new THREE.Mesh(card, pool(c.glow)); o.rotation.x = -PI / 2; o.position.set(x, .03, z); o.scale.setScalar(1.2); o.renderOrder = 3; to.add(o); } };
}
/** Small sparks that jump out of the flame, drift on their own ways and go out. from(t): where the body was at t. */
export const sparks = kind => { const F = FLAMES[kind]; return { melt: 260, soft: .002, line: 0, strands(from, now) { const out = [], each = SLOW / F.sparks, life = 1.9; for (let n = Math.floor(now / each); n * each > now - life; n--) { const i = ((n % F.sparks) + F.sparks) % F.sparks, age = now - n * each, k = age / life, o1 = own(i, 1), o2 = own(i, 2), o3 = own(i, 3), way = s => { const f = s / life; return [(o1 - .5) * (.12 + .42 * f ** .8) + sin(s * (3 + 2 * o2) + i * 2.1) * .03 * f, F.high * (.45 + .5 * o3) + .42 * f ** .85 * (.7 + .6 * o2)]; }, big = (.0045 + .0065 * o2 ** 2) * smooth(0, .1, k) * (1 - k) ** .4 * (.8 + .2 * sin(age * 9 + i));
  out.push(Array.from({ length: 3 }, (_, j) => { const q = j / 2, [x, y] = way(max(0, age - q * .09)); return [from(n * each), x, y, big * (1 - q) ** .8, 1 - smooth(.55, 1, k)]; })); } return out; } }; };

// ---- Fifth round: the licking flame as a spirit. Slower and rounder than fire, and the wings are made of the same stuff and let wisps go too ----
export const TINTS = [
  { id: 'Light blue', a: 0xd8f0ff, b: 0x86c4fb, glow: 0xa6d6ff, lamp: [.6, 1.0, 1.55] }, { id: 'Light purple', a: 0xe8dcff, b: 0xb193f7, glow: 0xc9b2ff, lamp: [1.05, .8, 1.6] },
  { id: 'Blue into purple', a: 0xc6e9ff, b: 0xb294f8, glow: 0xb4c4ff, lamp: [.8, .9, 1.6] }, { id: 'Pale mint', a: 0xd9f8ec, b: 0x7fd9c4, glow: 0xa4ecd6, lamp: [.6, 1.3, 1.1] },
];
const STUFF = /* glsl */`in vec2 vAt; uniform float uT, uBend, uLean, uBeat, uDark, uLine; uniform vec3 uA, uB; out vec4 o;
  float dot2(vec2 i, vec2 f, float rows, float s) { i.y = mod(i.y, rows); float a = fract(sin(dot(i + s, vec2(127.1, 311.7)))*43758.5453)*6.2832; return dot(vec2(cos(a), sin(a)), f); }
  float climb(vec2 p, float rows, float s) { p.y -= uT*rows; vec2 i = floor(p), f = p - i, k = f*f*f*(f*(f*6. - 15.) + 10.); return 1.5*mix(mix(dot2(i, f, rows, s), dot2(i + vec2(1, 0), f - vec2(1, 0), rows, s), k.x), mix(dot2(i + vec2(0, 1), f - vec2(0, 1), rows, s), dot2(i + vec2(1), f - vec2(1), rows, s), k.x), k.y); }
  vec2 turned() { float s = sin(uLean), q = cos(uLean); return mat2(q, s, -s, q)*vAt; }
  float join2(float a, float b, float r) { float m = clamp(.5 + .5*(b - a)/r, 0., 1.); return mix(b, a, m) - r*m*(1. - m); }
  // far: 0 near the body, 1 at the end. fold: pale folds that drift through it, like cloth in water
  void show(float d, float far, float fold, float gone) { float px = max(fwidth(d), 1e-4), soft = .003 + .02*smoothstep(.45, 1.25, far), in1 = smoothstep(px + soft, -px - soft, d); if (in1*gone < .004) discard;
    vec3 pale = mix(uA, vec3(1.), .3), c = mix(pale, uB, clamp(.1 + .75*smoothstep(.1, 1., far) - .26*smoothstep(-.15, .75, fold), 0., 1.)); c = mix(uB, c, mix(.5, 1., smoothstep(-.01, .05, -d)));
    float line = smoothstep(-uLine*1.5 - px, -uLine*.6 + px, d); c = mix(c, uB*mix(vec3(1.), uB, .5)*.95, line*.7*(1. - .8*smoothstep(.3, 1., far))*(1. - .3*uDark));
    float a = in1*gone*mix(.95, .58, smoothstep(.25, 1.05, far)); o = vec4(c*a, a); }`;
const BODY = /* glsl */`${STUFF}
  void main() { const float R = .114, H = .56; vec2 p = turned(); float h = p.y/H, up = max(h, 0.), free = smoothstep(.1, .85, h);
    // long bends that travel up through it, so that the ends curl over
    float way = p.x - uBend*up*up*1.2 - free*(.05*sin(6.2832*(uT*2. - up*.8)) + .07*climb(vec2(1.7, p.y*3.6), 6., 3.));
    float d = p.y < 0. ? length(p) - R : (abs(way) - (h < 1. ? R*pow(1. - h, 1.15)*(1. + .12*sin(3.1416*min(1., h*1.6))) + .006*free : .006 - (h - 1.)*.09))*mix(1., .86, smoothstep(0., .05, p.y));
    for (float e = -1.; e < 2.; e += 2.) { float tall = .66 + .1*sin(6.2832*(uT*3. + e*.21)) + .05*sin(6.2832*(uT*5. - e*.3)), k = p.y/(H*tall), curl = .05*k*k*sin(6.2832*(uT*2. - k*.75 + e*.23));
      float mid = e*(.046 + .17*k - .075*k*k) + curl, w = k < 1. ? .05*pow(max(1. - k, 0.), .95) + .004 : .004 - (k - 1.)*.09, side = p.y < 0. ? 1. : (abs(p.x - uBend*up*up - mid) - w)*.86; d = join2(side, d, .02); }
    float n = climb(vec2(p.x*8. + 4.3, p.y*3.4), 6., 11.) + .2*climb(vec2(p.x*15. + 8.1, p.y*7.), 13., 29.); d -= .058*n*free*(1. + .3*up);
    show(d, h*.95 + .04, climb(vec2(way*13. + 2.2, p.y*3.), 5., 51.) + .15*(1. - free), 1. - smoothstep(.95, 1.55, h)); }`;
const WINGS = /* glsl */`${STUFF}
  void main() { vec2 p = turned() - vec2(0., .022); float e = p.x < 0. ? -1. : 1., x = abs(p.x) - .03, u = x/.38, out1 = max(u, 0.), s = e*7.3 + 20., free = smoothstep(.3, 1.05, u); if (x < -.03) discard;
    // it lifts and falls with the beat, the end later than the root, and curls up at the end
    float mid = .03*sin(3.1416*min(out1, 1.)) + (.075*sin(uBeat - out1*1.1) + .012)*pow(out1, 1.4) + .085*pow(max(out1 - .62, 0.), 1.5) + free*.03*climb(vec2(s, u*2.2), 6., s);
    float y = p.y - mid, w = u < 1. ? .088*pow(sin(3.1416*pow(clamp(u*.93 + .07, 0., 1.), .8)), .9) + .004 : .004 - (u - 1.)*.06; float d = (abs(y) - w)*.9;
    // two thin ends that part from the wing, one above and one below
    for (float q = 0.; q < 2.; q += 1.) { float a = q < 1. ? .42 : .55, len = (q < 1. ? .5 : .42)*(1. + .16*sin(6.2832*(uT*(3. + q) + e*.17 + q*.4))), k = (u - a)/len; if (k > 0.) { float line = mid + (q < 1. ? .05 + .075*k + .02*sin(6.2832*(uT*2. - k*.6 + e*.2)) : -.045 - .03*k + .07*k*k + .016*sin(6.2832*(uT*3. - k*.6 + e*.3))), ww = k < 1. ? .021*pow(1. - k, .8)*smoothstep(0., .25, k) + .002 : .002 - (k - 1.)*.05; d = join2((abs(p.y - line) - ww)*.8, d, .012); } }
    float n = climb(vec2(y*13. + s, u*1.9), 6., s + 11.) + .2*climb(vec2(y*24. + s, u*4.), 13., s + 29.); d -= .03*n*free;
    show(d, u*.92 + .06, climb(vec2(y*20. + s, u*1.4), 5., s + 51.), 1. - smoothstep(1.05, 1.6, u)); }`;
export function makeGhost(tint, t, bend = 0, lean = 0) {
  const c = TINTS[tint], g = new THREE.Group(), body = new THREE.Group(); body.rotation.set(-.1, 0, 0); body.scale.setScalar(.25); g.add(body);
  for (const [x, y, z, r, k] of [[0, .1, .3, 2.6, .28], [0, .3, -.5, 2.8, .32], [0, .8, -1.3, 2.4, .24], [.95, .2, .3, 2.1, .24], [-.95, .2, .3, 2.1, .24]]) { const o = new THREE.Mesh(card, light(c.glow, { strong: k, soft: 1.7 })); o.position.set(x, y, z); o.scale.setScalar(r); o.renderOrder = 4; o.frustumCulled = false; body.add(o); }
  for (const [look, order, near] of [[WINGS, 8, .28], [BODY, 9, .32]]) { const m = new THREE.Mesh(card, new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { uR: RIGHT, uU: UP, uV: VIEW, uDark: SKY.uDark, uLine: INK_VALUES.uLine, uT: { value: t / SLOW }, uBend: { value: bend }, uLean: { value: lean }, uBeat: { value: t * SWAY * 5 }, uA: { value: rgb(c.a) }, uB: { value: rgb(c.b) } },
    vertexShader: /* glsl */`uniform vec3 uR, uU, uV; out vec2 vAt; void main() { vAt = position.xy*2.2; gl_Position = projectionMatrix*viewMatrix*vec4(modelMatrix[3].xyz + uR*vAt.x + uU*vAt.y + uV*${near}, 1.); }`, fragmentShader: look, ...KEEP }));
    m.position.set(0, .1, .3).multiplyScalar(.25); m.renderOrder = order; m.frustumCulled = false; g.add(m); }
  return { group: g, lamp: c.lamp, ground(to, x, z) { const o = new THREE.Mesh(card, pool(c.glow)); o.rotation.x = -PI / 2; o.position.set(x, .03, z); o.scale.setScalar(1.2); o.renderOrder = 3; to.add(o); } };
}
/** Thin wisps that come off the three ends and off both wings, wind a little and are gone. */
export const wisplets = { melt: 600, soft: .007, line: 0, strands(from, now) { const out = [], many = 20, each = SLOW / many, life = 2.6; for (let n = Math.floor(now / each); n * each > now - life; n--) { const i = ((n % many) + many) % many, age = now - n * each, k = age / life, o1 = own(i, 1), o2 = own(i, 2), o3 = own(i, 3), spot = i % 5, side = spot % 2 ? 1 : -1, wing = spot < 4;
  const [x0, y0, dx, dy] = wing ? [side * (.2 + .22 * o1), .07 + .04 * o3, side * (.05 + .09 * o2), .27 + .08 * o3] : [(o1 - .5) * .22, .36 + .12 * o3, (o2 - .5) * .2, .3 + .08 * o1], f = k ** .85, long = (.08 + .08 * o2) * smooth(0, .4, k) * (1 + .4 * k), big = (.0045 + .005 * o3) * smooth(0, .18, k) * (1 - k) ** .5, turn = i % 3 ? 1 : -1;
  out.push(Array.from({ length: 7 }, (_, j) => { const q = j / 6, a = age * 1.9 + i * 1.7 - q * 3.4; return [from(n * each), x0 + dx * f + sin(a) * .03 * (.3 + k) * (.4 + q) + turn * long * .35 * q * q, y0 + dy * f + long * q, big * sin(PI * (.04 + .92 * q)) ** .8, .62 * (1 - smooth(.3, 1, k))]; })); } return out; } };

// ---- Sixth round: no thin lines. Pieces of the back (and a few of the wings) pinch off, float away, keep changing shape and melt into the air ----
const PIECES = 14, LOOSE = /* glsl */`uniform vec4 uPos[${PIECES}], uForm[${PIECES}]; uniform float uPieces;
  // where: x, y, turn, clear. form: half its length, how thick, how bent, its own number
  float loose(float d, inout float gone, inout float far) { for (int i = 0; i < int(uPieces); i++) { vec4 P = uPos[i], F = uForm[i]; vec2 q = vAt - P.xy; if (dot(q, q) > .2) continue; float s = sin(P.z), c = cos(P.z); q = mat2(c, s, -s, c)*q;
      float k = clamp(q.y/max(F.x + F.y, .02), -1.3, 1.3); q.x -= F.z*(k*k - .35) + .45*F.y*sin(k*2.4 + F.w*2. + uT*6.2832*3.); float n = climb((vAt - P.xy)*vec2(11., 7.) + F.w*3.7, 6., F.w + 60.);
      float e = length(vec2(q.x, q.y - clamp(q.y, -F.x, F.x))) - F.y*(1. - .75*smoothstep(-.3, 1.05, k))*(1. - .3*smoothstep(.2, 1.1, -k)) - .026*n*smoothstep(0., .03, F.y);
      float r = .03, m = clamp(.5 + .5*(d - e)/r, 0., 1.); gone = mix(gone, max(P.w, gone*smoothstep(.004, -.004, d)), m); d = mix(d, e, m) - r*m*(1. - m)*smoothstep(.35, .8, P.w); far = mix(far, max(far, .72), m); } return d; }`;
const withLoose = s => s.replace('void show(', LOOSE + '\n  void show(').replace(/show\(d, (.+?), climb\((.+), 1\. - smoothstep\((.+?)\)\); }$/, (_, far, fold, fade) => `float gone = 1. - smoothstep(${fade}), away = ${far}; d = loose(d, gone, away); show(d, away, climb(${fold}, gone); }`);
const BODY6 = withLoose(BODY.replace('.006 - (h - 1.)*.09', '.004 - (h - 1.)*.16'));
// the two thin ends of the wing become one soft fork
const WINGS6 = withLoose(WINGS.replace('q < 2.; q += 1.', 'q < 1.; q += 1.').replace('.021*pow(1. - k, .8)', '.042*pow(1. - k, .6)').replace('(q < 1. ? .5 : .42)', '.42').replace('+ .002 : .002 - (k - 1.)*.05', ': -(k - 1.)*.2').replace('.004 - (u - 1.)*.06', '.002 - (u - 1.)*.12'));
/** The pieces that are loose now. from(t): how far from where it is now Wim was at t, on the screen. */
/** Eighth round: how big each piece is, one after the other: big ones, small ones and some in between, never two alike in a row. */
const SIZES = [1.3, .55, .9, .42, 1.2, .65, 1.4, .48, .8, 1, .4, 1.25, .6, 1.35, .5];
function pieces(now, many, life, from, wing, firm) {
  const out = [], each = SLOW / many; for (let n = Math.floor(now / each); n * each > now - life && out.length < PIECES; n--) { const i = ((n % many) + many) % many, age = now - n * each, k = age / life, o1 = own(i + wing * 40, 1), o2 = own(i + wing * 40, 2), o3 = own(i + wing * 40, 3), side = wing ? (i % 2 ? 1 : -1) : [-1, 0, 1][i % 3], [bx, by] = from(n * each);
    // it stretches out of an end, lets go, then rises slower and slower and strolls from side to side
    const up = 1 - (1 - k) ** 1.7, drift = smooth(.1, .7, k), x = wing ? side * (.36 + .1 * up + .05 * o1) : side * (.1 + .06 * up) + (o1 - .5) * (firm === 'varied' ? .46 : .22) * drift, y = wing ? .06 + (.3 + .14 * o2) * up : (side ? .27 : .4) + (.42 + .16 * o2) * up;
    const size = smooth(0, .16, k) * (1 - (firm ? .72 : .45) * smooth(.6, 1, k)) * (wing ? .66 : side ? .85 : 1) * (firm === 'varied' ? SIZES[(i + wing * 4) % SIZES.length] : 1), breath = sin(age * 2.6 + i * 2);
    out.push([[x + bx * drift + sin(age * 1.5 + i * 2.1) * .055 * drift, y + by * drift + sin(age * 2.1 + i) * .014, (wing ? -side * .5 * (1 - drift) : -side * .15) + sin(age * 1.3 + i * 1.7) * .55 * drift, smooth(0, .1, k) * (1 - smooth(firm ? .74 : .55, 1, k)) * (firm ? 1 : .95)], [(wing ? .05 + .03 * o3 : .07 + .06 * o3) * (1 + .35 * breath) * size + .004, (wing ? .046 + .012 * o1 : .036 + .014 * o1) * (1 - .15 * breath) * size, sin(age * 1.5 + i * 2.7) * (wing ? .03 : .052) * size, i + wing * 40]]); }
  return out;
}
/** Seventh round: the loose pieces and the ends are as solid as the body, with the same line around them. */
const firmer = s => [['.02*smoothstep(.45, 1.25, far)', '.006*smoothstep(.6, 1.4, far)'], ['(1. - .8*smoothstep(.3, 1., far))', '(1. - .15*smoothstep(.5, 1.2, far))'], ['mix(.95, .58, smoothstep(.25, 1.05, far))', 'mix(.95, .86, smoothstep(.25, 1.05, far))'], ['max(far, .72)', '.5'], ['.75*smoothstep(.1, 1., far)', '.55*smoothstep(.1, 1., far)'], ['mix(vec3(1.), uB, .5)*.95, line*.7', 'mix(vec3(1.), uB, .7)*.9, line*.8']].reduce((s, [a, b]) => { if (!s.includes(a)) throw new Error(a); return s.replace(a, b); }, s);
/** from(t): as for pieces. */
export function makeDrifter(tint, t, bend, lean, from, firm = false) {
  const f = makeGhost(tint, t, bend, lean), [wings, body] = f.group.children.filter(o => o.isMesh);
  for (const [m, look, list] of [[wings, firm ? firmer(WINGS6) : WINGS6, pieces(t, 6, 3, from, 1, firm)], [body, firm ? firmer(BODY6) : BODY6, pieces(t, 15, 4.2, from, 0, firm)]]) { const fill = k => Array.from({ length: PIECES }, (_, i) => new THREE.Vector4(...(list[i]?.[k] ?? [9, 9, 0, 0]))); m.material.fragmentShader = look; Object.assign(m.material.uniforms, { uPos: { value: fill(0) }, uForm: { value: fill(1) }, uPieces: { value: list.length } }); }
  return f;
}
/** What a place is on the screen, across and up. */
export const onScreen = v => [v.dot(RIGHT.value), v.dot(UP.value)];
