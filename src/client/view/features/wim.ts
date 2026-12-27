// Draws Wim, a small flame of light with two wings, which floats in one place, and how it comes out of its lantern. Becca chose this look: no face, two pale colors, a line close to
// them, and a back that keeps changing shape and lets pieces go. All of it is worked out in the shaders, on cards that face the camera.
import * as THREE from 'three';
import { lanternOf, wimIn } from '../../../rules/features/wim';
import type { Game } from '../../game';
import { OUT_AFTER, sinceLit } from '../../wim';
import { handLantern } from '../furniture';
import { INK_VALUES, ON_GROUND } from '../ink';
import { LOOK_FROM, RIGHT, UP } from '../ruin/picture';
import { LAMPLIGHT, SKY } from '../sky';
import type { FeatureView, Scene } from './scene';
import { between as smooth } from '../../../rules/numbers';

export const PALE = 0xd8f0ff, BLUE = 0x86c4fb, GLOW = 0xa6d6ff;
const LANTERN = 0x5fb0ff;
/** How high it floats, how far it goes up and down, and how large it is drawn, in tiles. */
export const WIM = { high: 0.95, bob: 0.06, size: 1.7 } as const;
/** Someone new hears it before they wake up (client/ui/waking.ts): then it floats here for them alone, wherever it is in the world. grown: from 0 to 1. */
export const CALLING: { at: { x: number; z: number } | null; grown: number } = { at: null, grown: 0 };
/** Seconds until everything about it is back where it was. */
const ROUND = 6, TURN = 2 * Math.PI / ROUND;
/** The most pieces that can be loose at once. */
export const PIECES = 14;

const { sin } = Math;
export const rgb = (hex: number) => { const { r, g, b } = new THREE.Color(hex).convertLinearToSRGB(); return { value: new THREE.Vector3(r, g, b) }; };
/** Always the same number from 0 to 1 for a piece. */
export const own = (i: number, k: number) => { const s = sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };

/** Its colors are ready for the screen and already multiplied by how solid they are. */
export const PAINT = { glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor } as const;
export const FACING = { uR: { value: RIGHT }, uU: { value: UP }, uV: { value: LOOK_FROM } };
/** Turns a card to the camera. uShape stretches it across and up. near: how far it moves toward it, so that the ground doesn't cut through. */
export const card = (near: string) => /* glsl */`uniform vec3 uR, uU, uV; uniform vec2 uShape; out vec2 vAt; void main() { vAt = position.xy; float s = length(modelMatrix[0].xyz);
  gl_Position = projectionMatrix*viewMatrix*vec4(modelMatrix[3].xyz + (uR*vAt.x*uShape.x + uU*vAt.y*uShape.y + uV*${near})*s, 1.); }`;

export const STUFF = /* glsl */`in vec2 vAt; uniform float uT, uBend, uBeat, uDark, uLine; uniform vec3 uA, uB; uniform vec4 uPos[${PIECES}], uForm[${PIECES}]; uniform int uPieces; out vec4 o;
float slope(vec2 i, vec2 f, float rows, float s) { i.y = mod(i.y, rows); float a = fract(sin(dot(i + s, vec2(127.1, 311.7)))*43758.5453)*6.2832; return dot(vec2(cos(a), sin(a)), f); }
// Noise that climbs, and is back where it was after a round.
float climb(vec2 p, float rows, float s) { p.y -= uT*rows; vec2 i = floor(p), f = p - i, k = f*f*f*(f*(f*6. - 15.) + 10.);
  return 1.5*mix(mix(slope(i, f, rows, s), slope(i + vec2(1, 0), f - vec2(1, 0), rows, s), k.x), mix(slope(i + vec2(0, 1), f - vec2(0, 1), rows, s), slope(i + vec2(1), f - vec2(1), rows, s), k.x), k.y); }
float melt(float a, float b, float r) { float m = clamp(.5 + .5*(b - a)/r, 0., 1.); return mix(b, a, m) - r*m*(1. - m); }
// The loose pieces. uPos: x, y, turn, how clear. uForm: half its length, how thick, how bent, its own number.
float loose(float d, inout float gone, inout float away) {
  for (int i = 0; i < uPieces; i++) {
    vec4 P = uPos[i], F = uForm[i]; vec2 q = vAt - P.xy; float reach = F.x + F.y*1.5 + abs(F.z) + .09; if (dot(q, q) > reach*reach) continue;
    float s = sin(P.z), c = cos(P.z); q = mat2(c, s, -s, c)*q; float k = clamp(q.y/max(F.x + F.y, .02), -1.3, 1.3);
    q.x -= F.z*(k*k - .35) + .45*F.y*sin(k*2.4 + F.w*2. + uT*6.2832*3.);
    float n = climb((vAt - P.xy)*vec2(11., 7.) + F.w*3.7, 6., F.w + 60.);
    float e = length(vec2(q.x, q.y - clamp(q.y, -F.x, F.x))) - F.y*(1. - .75*smoothstep(-.3, 1.05, k))*(1. - .3*smoothstep(.2, 1.1, -k)) - .026*n*smoothstep(0., .03, F.y);
    float r = .03, m = clamp(.5 + .5*(d - e)/r, 0., 1.);
    gone = mix(gone, max(P.w, gone*smoothstep(.004, -.004, d)), m); d = mix(d, e, m) - r*m*(1. - m)*smoothstep(.35, .8, P.w); away = mix(away, .5, m);
  }
  return d; }
// away: 0 near the body, 1 at the end. fold: pale folds that drift through it, like cloth in water.
void show(float d, float away, float fold, float gone) {
  float px = max(fwidth(d), 1e-4), soft = .003 + .006*smoothstep(.6, 1.4, away), inside = smoothstep(px + soft, -px - soft, d); if (inside*gone < .004) discard;
  vec3 c = mix(mix(uA, vec3(1.), .3), uB, clamp(.1 + .55*smoothstep(.1, 1., away) - .26*smoothstep(-.15, .75, fold), 0., 1.)); c = mix(uB, c, mix(.5, 1., smoothstep(-.01, .05, -d)));
  float line = smoothstep(-uLine*1.5 - px, -uLine*.6 + px, d); c = mix(c, uB*mix(vec3(1.), uB, .7)*.9, line*.8*(1. - .15*smoothstep(.5, 1.2, away))*(1. - .3*uDark));
  float a = inside*gone*mix(.95, .86, smoothstep(.25, 1.05, away)); o = vec4(c*a, a); }`;
export const BODY = /* glsl */`${STUFF}
void main() { const float R = .114, H = .56; vec2 p = vAt; float h = p.y/H, up = max(h, 0.), free = smoothstep(.1, .85, h);
  // Long bends that travel up through it, so that the ends curl over.
  float way = p.x - uBend*up*up*1.2 - free*(.05*sin(6.2832*(uT*2. - up*.8)) + .07*climb(vec2(1.7, p.y*3.6), 6., 3.));
  float d = p.y < 0. ? length(p) - R : (abs(way) - (h < 1. ? R*pow(1. - h, 1.15)*(1. + .12*sin(3.1416*min(1., h*1.6))) + .006*free : .004 - (h - 1.)*.16))*mix(1., .86, smoothstep(0., .05, p.y));
  // Two smaller tongues beside the big one, that grow and shrink in turn.
  for (float e = -1.; e < 2.; e += 2.) {
    float tall = .66 + .1*sin(6.2832*(uT*3. + e*.21)) + .05*sin(6.2832*(uT*5. - e*.3)), k = p.y/(H*tall), curl = .05*k*k*sin(6.2832*(uT*2. - k*.75 + e*.23));
    float middle = e*(.046 + .17*k - .075*k*k) + curl, w = k < 1. ? .05*pow(max(1. - k, 0.), .95) + .004 : .004 - (k - 1.)*.09;
    d = melt(p.y < 0. ? 1. : (abs(p.x - uBend*up*up - middle) - w)*.86, d, .02);
  }
  float n = climb(vec2(p.x*8. + 4.3, p.y*3.4), 6., 11.) + .2*climb(vec2(p.x*15. + 8.1, p.y*7.), 13., 29.); d -= .058*n*free*(1. + .3*up);
  float gone = 1. - smoothstep(.95, 1.55, h), away = h*.95 + .04; d = loose(d, gone, away);
  show(d, away, climb(vec2(way*13. + 2.2, p.y*3.), 5., 51.) + .15*(1. - free), gone); }`;
export const WINGS = /* glsl */`${STUFF}
void main() { vec2 p = vAt - vec2(0., .022); float e = p.x < 0. ? -1. : 1., u = (abs(p.x) - .03)/.38, out1 = max(u, 0.), s = e*7.3 + 20., free = smoothstep(.3, 1.05, u);
  // They lift and fall slowly, the end later than the root, and curl up at the end.
  float middle = .03*sin(3.1416*min(out1, 1.)) + (.075*sin(uBeat - out1*1.1) + .012)*pow(out1, 1.4) + .085*pow(max(out1 - .62, 0.), 1.5) + free*.03*climb(vec2(s, u*2.2), 6., s);
  float y = p.y - middle, w = u < 1. ? .088*pow(sin(3.1416*pow(clamp(u*.93 + .07, 0., 1.), .8)), .9) + .004 : .002 - (u - 1.)*.12, d = (abs(y) - w)*.9;
  // One soft end that parts from the wing.
  float k = (u - .42)/(.42*(1. + .16*sin(6.2832*(uT*3. + e*.17))));
  if (k > 0.) d = melt((abs(y - (.05 + .075*k + .02*sin(6.2832*(uT*2. - k*.6 + e*.2)))) - (k < 1. ? .042*pow(1. - k, .6)*smoothstep(0., .25, k) : -(k - 1.)*.2))*.8, d, .012);
  float n = climb(vec2(y*13. + s, u*1.9), 6., s + 11.) + .2*climb(vec2(y*24. + s, u*4.), 13., s + 29.); d -= .03*n*free;
  float gone = 1. - smoothstep(1.05, 1.6, u), away = u*.92 + .06; d = loose(d, gone, away);
  show(d, away, climb(vec2(y*20. + s, u*1.4), 5., s + 51.), gone); }`;
/** Pieces and nothing else, as they come out of the lantern. */
export const WISPS = /* glsl */`${STUFF}
void main() { float gone = 0., away = .5, d = loose(1., gone, away); show(d, away, climb(vAt*vec2(13., 3.), 5., 51.), gone); }`;
/** One smooth light, with no rings: as wide as its card, or lying on the ground. */
export const LIGHT = /* glsl */`in vec2 vAt; uniform vec3 uC; uniform float uK, uDark; out vec4 o; void main() { float d = length(vAt); if (d > 1.) discard; float a = pow(1. - d, 1.7)*uK; o = vec4(mix(uC, vec3(1.), .5 - .3*uDark)*a, a*mix(1., .55, uDark)); }`;
export const POOL = /* glsl */`in vec2 vAt; uniform vec3 uC; uniform float uDark; out vec4 o; void main() { float d = length(vAt); if (d > 1.) discard; float a = .17*pow(1. - d*d, 2.)*(1. - .6*uDark); o = vec4(mix(uC, vec3(1.), .55)*a, a*.75); }`;

/** How big each piece is, one after the other: big ones, small ones and some in between, never two alike in a row. */
export const SIZES = [1.3, 0.55, 0.9, 0.42, 1.2, 0.65, 1.4, 0.48, 0.8, 1, 0.4, 1.25, 0.6, 1.35, 0.5];
export interface Loose { value: THREE.Vector4[] }
/** Sets the pieces that are loose now, and returns how many. Each stretches out of an end, lets go, then rises slower and slower and strolls from side to side. clear: 0 hides them all. */
export function setPieces(now: number, many: number, life: number, wing: boolean, pos: Loose, form: Loose, clear: number): number {
  const each = ROUND / many;
  let count = 0;
  for (let n = Math.floor(now / each); n * each > now - life && count < PIECES; n--) {
    const i = ((n % many) + many) % many, id = i + (wing ? 40 : 0), age = now - n * each, k = age / life, o1 = own(id, 1), o2 = own(id, 2), o3 = own(id, 3), side = wing ? (i % 2 ? 1 : -1) : i % 3 - 1;
    const up = 1 - (1 - k) ** 1.7, drift = smooth(0.1, 0.7, k), breath = sin(age * 2.6 + i * 2);
    const x = wing ? side * (0.36 + 0.1 * up + 0.05 * o1) : side * (0.1 + 0.06 * up) + (o1 - 0.5) * 0.46 * drift, y = wing ? 0.06 + (0.3 + 0.14 * o2) * up : (side ? 0.27 : 0.4) + (0.42 + 0.16 * o2) * up;
    const size = smooth(0, 0.16, k) * (1 - 0.72 * smooth(0.6, 1, k)) * (wing ? 0.66 : side ? 0.85 : 1) * SIZES[(i + (wing ? 4 : 0)) % SIZES.length]!;
    pos.value[count]!.set(x + sin(age * 1.5 + i * 2.1) * 0.055 * drift, y + sin(age * 2.1 + i) * 0.014, (wing ? -side * 0.5 * (1 - drift) : -side * 0.15) + sin(age * 1.3 + i * 1.7) * 0.55 * drift, clear * smooth(0, 0.1, k) * (1 - smooth(0.74, 1, k)));
    form.value[count++]!.set((wing ? 0.05 + 0.03 * o3 : 0.07 + 0.06 * o3) * (1 + 0.35 * breath) * size + 0.004, (wing ? 0.046 + 0.012 * o1 : 0.036 + 0.014 * o1) * (1 - 0.15 * breath) * size, sin(age * 1.5 + i * 2.7) * (wing ? 0.03 : 0.052) * size, id);
  }
  return count;
}

// How Wim comes out of its lantern, all in seconds after someone lit it. The light in the lantern swells, wisps pour out of it and wind upward,
// they draw together over it, Wim grows out of them and opens its wings, and then it floats over to its place.
/** How many wisps come out, when the first one does, how long after each other, and how long each is on its way. */
const POUR = { many: 14, from: 0.35, each: 0.13, life: 1.75 } as const;
/** A few that are left over when the wings open, and float off. */
const SPARE = { many: 7, from: 2.75, each: 0.09, life: 2 } as const;
const GROWS = [1.7, 2.9] as const, OPENS = [2.5, 3.5] as const, GOES = [3.1, OUT_AFTER / 1000] as const;
/** On the screen from the foot of the lantern, in Wim's own size: where its flame is, and where the wisps draw together. */
const FLAME = 0.17, MEET = 0.74;

/** Where a wisp is after this much of its way, from 0 to 1. Every other one winds the other way around. */
function winding(i: number, k: number) {
  const turn = k * 2 * Math.PI * 1.15 + (i % 2) * Math.PI + own(i, 7) * 0.7, wide = 0.31 * sin(Math.PI * Math.min(1, k * 1.02)) ** 0.8 * (0.8 + 0.4 * own(i, 8));
  return { x: wide * sin(turn), y: FLAME + (MEET - FLAME) * smooth(-0.15, 1, k) + 0.09 * wide / 0.31 * Math.cos(turn) };
}
/** The same as setPieces, for the wisps from the lantern. */
function setWisps(t: number, pos: Loose, form: Loose): number {
  let count = 0;
  const put = (x: number, y: number, turn: number, clear: number, long: number, thick: number, bent: number, id: number) => { if (count < PIECES) { pos.value[count]!.set(x, y, turn, clear); form.value[count++]!.set(long, thick, bent, id); } };
  for (let i = 0; i < POUR.many; i++) {
    const age = t - POUR.from - i * POUR.each, k = age / POUR.life;
    if (k <= 0 || k >= 1) continue;
    const at = winding(i, k), next = winding(i, k + 0.02), size = smooth(0, 0.3, k) * (1 - 0.45 * smooth(0.75, 1, k)) * (0.55 + 0.45 * SIZES[i]!);
    // Its thick end goes first, and the rest trails behind it.
    put(at.x, at.y, Math.atan2(next.x - at.x, next.y - at.y) + Math.PI, smooth(0, 0.12, k) * (1 - smooth(0.88, 1, k)), 0.115 * size + 0.004, 0.08 * size, sin(age * 2.4 + i * 2.7) * 0.035 * size, i + 80);
  }
  for (let i = 0; i < SPARE.many; i++) {
    const age = t - SPARE.from - i * SPARE.each, k = age / SPARE.life;
    if (k <= 0 || k >= 1) continue;
    const way = (i / (SPARE.many - 1) - 0.5) * 3.4 + own(i, 9) * 0.3, far = 0.1 + 0.38 * (1 - (1 - k) ** 2), size = smooth(0, 0.2, k) * (1 - 0.7 * smooth(0.55, 1, k)) * SIZES[(i + 5) % SIZES.length]!;
    put(sin(way) * far + sin(age * 1.5 + i * 2.1) * 0.03, MEET + 0.12 + Math.cos(way) * far * 0.6 + 0.16 * k, way * 0.4 + sin(age * 1.3 + i) * 0.4, smooth(0, 0.15, k) * (1 - smooth(0.7, 1, k)), 0.075 * size + 0.004, 0.036 * size, sin(age * 1.5 + i * 2.7) * 0.045 * size, i + 100);
  }
  return count;
}

/** What the lantern and Wim shine with at night, right now. */
export const WIM_LIGHT: { readonly lantern: [number, number, number]; readonly wim: [number, number, number] } = { lantern: [0, 0, 0], wim: [0, 0, 0] };
const shineAt = (light: [number, number, number], strong: number) => LAMPLIGHT.blue.forEach((c, i) => { light[i] = c * strong; });

function live(game: Game): Scene {
  const all = new THREE.Group(), group = new THREE.Group(), flame = new THREE.Group(), lantern = new THREE.Group(), whole = { value: new THREE.Vector2(1, 1) };
  const add = (to: THREE.Group, shape: THREE.BufferGeometry, paint: THREE.ShaderMaterialParameters, order: number) => { const mesh = new THREE.Mesh(shape, new THREE.ShaderMaterial({ ...PAINT, ...paint })); mesh.renderOrder = order; to.add(mesh); return mesh; };
  // Only as large as what is drawn on it, because each point of it takes some work.
  const box = new THREE.PlaneGeometry(1.7, 1.6).translate(0, 0.52, 0), round = new THREE.PlaneGeometry(2, 2);
  for (const shape of [box, round]) shape.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 2);
  // An even glow that follows its whole shape, with no bright middle.
  for (const [x, y, z, wide, strong] of [[0, 0, 0, 0.65, 0.28], [0, 0.16, 0, 0.7, 0.32], [0, 0.38, 0, 0.6, 0.24], [0.24, 0.05, 0, 0.52, 0.24], [-0.24, 0.05, 0, 0.52, 0.24]] as const) {
    const mesh = add(flame, round, { uniforms: { ...FACING, uShape: whole, uDark: SKY.uDark, uC: rgb(GLOW), uK: { value: strong } }, vertexShader: card('.4'), fragmentShader: LIGHT }, 4);
    mesh.position.copy(RIGHT).multiplyScalar(x).addScaledVector(UP, y).addScaledVector(LOOK_FROM, z); mesh.scale.setScalar(wide);
  }
  const time = { uT: { value: 0 }, uBeat: { value: 0 }, uBend: { value: 0 } }, list = (): Loose => ({ value: Array.from({ length: PIECES }, () => new THREE.Vector4()) });
  const stuff = (look: string, near: string, order: number, to = flame, shape: THREE.BufferGeometry = box) => {
    const pos = list(), form = list(), count = { value: 0 }, uShape = { value: new THREE.Vector2(1, 1) };
    const mesh = add(to, shape, { uniforms: { ...FACING, ...time, uShape, uDark: SKY.uDark, uLine: INK_VALUES.uLine, uA: rgb(PALE), uB: rgb(BLUE), uPos: pos, uForm: form, uPieces: count }, vertexShader: card(near), fragmentShader: look }, order);
    return { pos, form, count, mesh, shape: uShape.value };
  };
  const wings = stuff(WINGS, '.28', 8), body = stuff(BODY, '.32', 9);
  const onGround = (to: THREE.Group) => {
    const pool = add(to, round, { uniforms: { uC: rgb(GLOW), uDark: SKY.uDark }, vertexShader: 'out vec2 vAt; void main() { vAt = position.xy; gl_Position = projectionMatrix*viewMatrix*modelMatrix*vec4(position, 1.); }', fragmentShader: POOL, ...ON_GROUND }, 3);
    pool.rotation.x = -Math.PI / 2; pool.position.y = 0.03;
    return pool;
  };
  const pool = onGround(group), lanternPool = onGround(lantern);
  group.add(flame);
  // The lantern's own light, and the wisps that come out of it.
  const haloLight = { value: 0 }, halo = add(lantern, round, { uniforms: { ...FACING, uShape: whole, uDark: SKY.uDark, uC: rgb(LANTERN), uK: haloLight }, vertexShader: card('.3'), fragmentShader: LIGHT }, 4);
  halo.position.y = 0.42;
  const tall = new THREE.PlaneGeometry(1.5, 1.75).translate(0, 0.8, 0);
  tall.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 2);
  const wisps = stuff(WISPS, '.55', 10, lantern, tall);
  wisps.mesh.scale.setScalar(WIM.size);
  all.add(group, lantern);
  return {
    group: all, early: true,
    frame(now) {
      const calls = CALLING.at, things = [...game.land.things.values()], from = calls ?? lanternOf(things), at = calls ?? wimIn(things), lit = calls ? 1000 : sinceLit(game) / 1000;
      all.visible = at !== null; lantern.visible = !calls;
      if (!at || !from) return;
      const t = now / 1000 % ROUND;
      time.uT.value = t / ROUND; time.uBeat.value = t * TURN * 5; time.uBend.value = 0.04 * sin(t * TURN);

      // It swells while the wisps come, and then burns evenly.
      const burning = smooth(0, 0.7, lit) * (1 + 0.8 * Math.exp(-(((lit - 1.3) / 0.75) ** 2))) + 0.04 * sin(t * TURN * 4);
      lantern.position.set(from.x, 0, from.z);
      haloLight.value = 0.55 * burning; halo.scale.setScalar(0.75 + 0.35 * burning); lanternPool.scale.setScalar(0.01 + 1.1 * burning);
      wisps.count.value = setWisps(lit, wisps.pos, wisps.form); wisps.mesh.visible = wisps.count.value > 0;

      const grown = smooth(...GROWS, lit), thin = 1 - smooth(GROWS[0] + 0.3, GROWS[1] + 0.4, lit), open = smooth(...OPENS, lit), gone = smooth(...GOES, lit);
      // On the longer first trail it goes along with you from here on (companion.ts).
      const left = !calls && game.intro && lit * 1000 >= OUT_AFTER;
      if (!calls) { shineAt(WIM_LIGHT.lantern, 0.5 * burning); shineAt(WIM_LIGHT.wim, left ? 0 : grown); }
      group.visible = grown > 0 && !left;
      group.position.set(at.x, 0, at.z); pool.scale.setScalar(0.01 + 1.3 * gone);
      // From over the lantern to its place, in a low arc along the screen.
      const back = 1 - gone, rest = WIM.high * UP.y + (at.x - from.x) * UP.x + (at.z - from.z) * UP.z, aside = (at.x - from.x) * RIGHT.x + (at.z - from.z) * RIGHT.z;
      flame.scale.setScalar(WIM.size * (0.12 + 0.88 * grown) * (calls ? 0.05 + 0.95 * CALLING.grown : 1));
      flame.position.set(0, WIM.high + WIM.bob * sin(t * TURN * 2), 0).addScaledVector(RIGHT, -aside * back).addScaledVector(UP, ((MEET - 0.08 * (1 - grown)) * WIM.size - rest) * back + 0.16 * sin(Math.PI * gone));
      body.shape.set(1 - 0.3 * thin, 1 + 0.4 * thin);
      // They open a little too wide, and then settle.
      wings.shape.set(0.1 + 0.9 * open + 0.12 * sin(Math.PI * smooth(OPENS[0] + 0.5, OPENS[1] + 0.6, lit)), 0.4 + 0.6 * open); wings.mesh.visible = open > 0;
      wings.count.value = setPieces(t, 6, 3, true, wings.pos, wings.form, smooth(OPENS[1], OPENS[1] + 0.8, lit));
      body.count.value = setPieces(t, 15, 4.2, false, body.pos, body.form, smooth(GROWS[1] - 0.4, GROWS[1] + 0.6, lit));
    },
  };
}

export const wim = {
  shapes: { wim_lantern: { look: s => (s.lit ? 'lit' : 'out'), draw: look => handLantern(look === 'lit', 'blue') } },
  live,
} satisfies FeatureView;
