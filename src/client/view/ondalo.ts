// Ondalo, the trader with four arms and a big rucksack at the end of the river: its shape, made piece by piece so that no picture waits for it, and how it moves.
// It is one shape. Every corner knows what it belongs to (`aTag`), and the graphics chip moves it by that: see MOVES. rules/features/trader.ts says where it stands.
import * as THREE from 'three';
import { known } from './settle';
import { ball, MARK, onEgg, petal, piece, spot } from './face';
import { bends } from './fused';
import { inkFill, inkGlow, inkLine, marks, PERSON, pressed, SOLID } from './ink';
import { CLOTHS as C, egg, FLAT, merged, place, pot, rod, roll, rope, sack, scroll, SIDES, skin, soften, step, tint, type Field } from './luggage';
import { bare, join } from './shapes';
import { simpler } from './simpler';
import { rings, tube, type Corner, type Three, type Tones } from './soft';

/** What a corner belongs to. The numbers are the same in MOVES. */
const TAGS = { robe: 0, sash: 1, shawl: 2, head: 3, ear: 4, arm: 5, bag: 6, light: 7, pack: 8 } as const;
type Tag = keyof typeof TAGS;
type Part = readonly [Tag, THREE.BufferGeometry[]];
type Line = readonly (readonly [out: number, up: number])[];

/** The face is on this. */
const HEAD = { at: [0, 1.7, 0.2], size: [0.3, 0.29, 0.27] } as const;
const GLASS: Tones = [0x7fd6bd, 0xb4f0d6, 0xeafff2];
/** Where the bag hangs from its hand, and the glass light from its stick. */
const LIGHT: Three = [1, 2.12, -0.42], LIGHT_WIDE = 0.185;
export const GLASS_AT = { x: LIGHT[0], y: LIGHT[1] - 0.2 - LIGHT_WIDE, z: LIGHT[2] } as const;
export const ONDALO = { tall: 2.65, wide: 0.95 } as const;

/** A robe or cloak from its outline, with folds that grow toward the hem. */
function robe(line: Line, tones: Tones, paint: (c: Corner) => void, folds: number, amount: number) {
  const low = line[0]![1], high = line.at(-1)![1], curve = new THREE.CatmullRomCurve3([[0, low + 0.03], [line[0]![0] * 0.96, low + 0.015], ...line, [0, high + 0.005]].map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal'), DEEP = 0.86;
  const loose = (y: number) => Math.max(0, 1 - (y - low) / (high - low) * 1.15), rows = Array.from({ length: 111 }, (_, i) => curve.getPoint(i / 110));
  const shape = rings(110, 100, (t, a) => { const p = rows[Math.round(t * 110)]!, k = loose(p.y), r = Math.max(0, p.x) * (1 + Math.sin(a * folds) * amount * k); return new THREE.Vector3(Math.sin(a) * r, p.y + Math.cos(a * folds) * 0.012 * k, Math.cos(a) * r * DEEP); });
  // Rows of the cloth lie a little up and down over the folds. The paint follows them, so that its bands have clean edges.
  return soften(shape, tones, c => { c.p.y -= Math.cos(Math.atan2(c.p.x, c.p.z / DEEP) * folds) * 0.012 * loose(c.p.y); paint(c); });
}
/** Evens the light on the face, fading out around it. */
function calm(shape: THREE.BufferGeometry, [x, y, z]: Three, r: number) {
  const at = shape.getAttribute('position'), n = shape.getAttribute('normal'), v = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < at.count; i++) { v.fromBufferAttribute(n, i).lerp(up, 0.75 * (1 - step(r * 0.8, r * 1.25, Math.hypot(at.getX(i) - x, at.getY(i) - y, at.getZ(i) - z)))).normalize(); n.setXYZ(i, v.x, v.y, v.z); }
  return shape;
}
/** A curved mark: a shut, smiling eye when it bends up, and else a mouth. */
const curve = (wide: number, thick: number, up: boolean) => bare(piece(new THREE.TorusGeometry(wide, thick, 7, 18, Math.PI * 0.74), MARK, FLAT, [0, 0, up ? Math.PI * 0.13 : Math.PI * 1.13], [1, 0.72, 1]));

interface Arm { sleeve(): THREE.BufferGeometry[]; hand(): THREE.BufferGeometry[]; holds: Three }
/** An arm in a wide sleeve. The hem is the cloth's own edge, turned in, and the arm comes out through its middle. */
function arm([shoulder, elbow, wrist]: readonly [Three, Three, Three], cloth: Tones): Arm {
  const THICK = 0.078, BELL = 0.165, SIZE = THICK * 1.34, END = 0.6, LIP = 0.72, TURN = 0.8, STEPS = 240;
  const V = THREE.Vector3, S = new V(...shoulder), E = new V(...elbow), W = new V(...wrist), bend = E.clone().multiplyScalar(2).sub(S.clone().add(W).multiplyScalar(0.5)).lerp(E, 0.3), line = new THREE.QuadraticBezierCurve3(S, bend, W);
  const way = line.getTangent(1), hand = W.clone().addScaledVector(way, THICK * 0.9), inner = shoulder[0] < 0 ? 1 : -1, over = new V(0, 1, 0).addScaledVector(way, -way.y).normalize(), turn = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(over.clone().cross(way), over, way));
  const list = (v: THREE.Vector3): Three => [v.x, v.y, v.z], at = ([x, y, z]: Three) => list(new V(x, y, z).multiplyScalar(SIZE).applyQuaternion(turn).add(hand));
  /** The tips of three fingers and a thumb: at rest, spread and closed. */
  const REST: Three[] = [[-0.75, 0.1, 1.45], [0, 0.2, 1.65], [0.75, 0.1, 1.45], [inner * 1.25, 0.1, 0.6]], WIDE: Three[] = [[-1.2, 0.45, 1.9], [0, 0.6, 2.2], [1.2, 0.45, 1.9], [inner * 1.85, 0.45, 0.6]], SHUT: Three[] = [[-0.6, -0.7, 1], [0, -0.7, 1.1], [0.6, -0.7, 1], [inner * 0.75, -0.5, 0.95]];
  const roots: Three[] = [[-0.525, 0.15, 0.6], [0, 0.15, 0.6], [0.525, 0.15, 0.6], [inner * 0.5, 0, 0.1]];
  return {
    holds: at([0, 0.2, 0.9]),
    sleeve() {
      // Frames along the arm that don't twist.
      let side = new V(0, 1, 0).cross(line.getTangent(0)).normalize();
      const frames = Array.from({ length: STEPS + 1 }, (_, i) => { const d = line.getTangent(i / STEPS); side = side.clone().addScaledVector(d, -side.dot(d)).normalize(); return { at: line.getPoint(i / STEPS), x: side, z: side.clone().cross(d) }; });
      const ring = (t: number, a: number, r: number, drape: number) => { const f = frames[Math.round(Math.max(0, Math.min(1, t)) * STEPS)]!, out = f.x.clone().multiplyScalar(Math.sin(a)).addScaledVector(f.z, Math.cos(a)); return f.at.clone().addScaledVector(out, r * (1 + drape * Math.max(0, -out.y))); };
      // `along` tells the paint where on the cloth a corner is.
      const shape = rings(64, 32, (u, a) => {
        if (u <= LIP) { const k = u / LIP; return ring(k * END, a, 0.115 + (BELL - 0.115) * k ** 1.7 + 0.014 * step(0.86, 0.92, k), 0.3 * k ** 2); }
        if (u <= TURN) { const h = (u - LIP) / (TURN - LIP) * Math.PI; return ring(END + Math.sin(h) * 0.018, a, BELL + 0.014 - (1 - Math.cos(h)) * 0.017, 0.3); }
        const k = 1 - (u - TURN) / (1 - TURN);
        return ring(END - 0.3 * (1 - k), a, (BELL - 0.02) * (0.55 + 0.45 * k), 0.3 * k);
      }, u => new V(u, 0, 0));
      const face = new THREE.Euler().setFromQuaternion(turn);
      return [soften(shape, cloth, c => { const u = c.l.x; if (u > LIP * 0.885 && u <= TURN + 0.02) tint(c, C.cream, 1); else if (u > TURN) tint(c, [cloth[0], cloth[0], cloth[1]], 0.8); }),
        soften(tube(Array.from({ length: 9 }, (_, i) => list(line.getPoint(0.3 + 0.7 * i / 8))), t => THICK * (1.08 - 0.18 * t), 16, 16), C.moon),
        place(new THREE.TorusGeometry(THICK, 0.019, 8, 22), C.brass, list(W.clone().addScaledVector(way, -0.045)), [face.x, face.y, face.z])];
    },
    hand() {
      const m = list(hand), fingers = roots.map((root, i) => rod(at(root), at(REST[i]!), SIZE * (i < 3 ? 0.38 : 0.32), SIZE * (i < 3 ? 0.31 : 0.27)));
      const shape = fine(skin(merged(SIZE * 0.25, egg(m, [SIZE, SIZE * 0.95, SIZE]), ...fingers), [m[0] - SIZE * 2.5, m[1] - SIZE * 2.5, m[2] - SIZE * 2.5], [m[0] + SIZE * 2.5, m[1] + SIZE * 2.5, m[2] + SIZE * 2.5], SIZE / 4.6, C.moon));
      // How far each corner goes when the hand opens and closes: with its finger, and further toward the tip.
      const spots = shape.getAttribute('position'), p = new V(), a = new V(), b = new V(), open = new Float32Array(spots.count * 3), shut = new Float32Array(spots.count * 3);
      for (let i = 0; i < spots.count; i++) {
        p.fromBufferAttribute(spots, i);
        let all = 0; const o = new V(), s = new V();
        roots.forEach((root, k) => {
          a.set(...at(root)); b.set(...at(REST[k]!)).sub(a);
          const along = Math.max(0, Math.min(1.15, p.clone().sub(a).dot(b) / b.lengthSq())), near = Math.exp(-((p.distanceTo(a.clone().addScaledVector(b, Math.min(1, along))) / (SIZE * 0.3)) ** 2)) + 1e-9;
          all += near; o.addScaledVector(new V(...at(WIDE[k]!)).sub(new V(...at(REST[k]!))), along * near); s.addScaledVector(new V(...at(SHUT[k]!)).sub(new V(...at(REST[k]!))), along * near);
        });
        o.divideScalar(all).toArray(open, i * 3); s.divideScalar(all).toArray(shut, i * 3);
      }
      shape.setAttribute('aOpen', new THREE.BufferAttribute(open, 3)); shape.setAttribute('aShut', new THREE.BufferAttribute(shut, 3));
      return [shape];
    },
  };
}
const fine = (shape: THREE.BufferGeometry) => simpler(shape, 0.035);

/** A ball of glowing sea glass in a rope net. */
function glassNet() {
  const { x, y, z } = GLASS_AT, r = LIGHT_WIDE * 1.03;
  return [rope([[LIGHT[0], LIGHT[1] + 0.02, LIGHT[2]], [LIGHT[0], LIGHT[1] - 0.1, LIGHT[2]], [x, y + LIGHT_WIDE, z]], 0.014, C.dark), ...[1, -1].map(s => place(ball(12, 9), C.dark, [x, y + s * (LIGHT_WIDE + 0.01), z], FLAT, [0.034, 0.032, 0.034])),
    ...Array.from({ length: 6 }, (_, i) => i / 6 * Math.PI * 2).flatMap(a => [1, -1].map(w => soften(tube(Array.from({ length: 9 }, (_, k): Three => { const u = 0.12 + k / 8 * (Math.PI - 0.2), b = a + w * k / 8 * 1.05; return [x + Math.sin(b) * Math.sin(u) * r, y + Math.cos(u) * r, z + Math.cos(b) * Math.sin(u) * r]; }), () => 0.0105, 12, 5), C.dark)))];
}

/** All its parts, each made when it is asked for. */
function* parts(): Generator<Part> {
  yield ['robe', [robe([[0.66, 0.02], [0.65, 0.07], [0.6, 0.32], [0.56, 0.62], [0.52, 0.92], [0.44, 1.2], [0.24, 1.42]], C.rust, c => { const { y } = c.p; if (y > 0.085 && y < 0.15) tint(c, C.cream, 0.95); else if (y > 0.19 && y < 0.212) tint(c, C.cream, 0.75); else if (y > 0.27 && y < 0.8 && Math.sin(y * 42) > 0.86) tint(c, C.mustard, 0.8); }, 10, 0.045)]];
  const { at, size } = HEAD, top: Field[] = [egg([0, 1.98, 0.1], [0.17, 0.1, 0.15]), egg([0.02, 2.09, 0.08], [0.1, 0.075, 0.09])];
  yield ['head', [calm(skin(merged(0.11, egg(at, size), ...top, rod([0, 1.34, 0.06], [0, 1.58, 0.16], 0.13, 0.13)), [-0.42, 1.18, -0.3], [0.42, 2.25, 0.6], 0.023, C.moon, c => { if (c.p.z > 0.18) tint(c, C.pale, 1 - step(0.93, 1.05, Math.hypot(c.p.x / 0.225, (c.p.y - 1.69) / 0.195))); }), at, 0.42)]];
  yield ['head', [...SIDES.flatMap(s => [...onEgg(HEAD, s * 0.112, 0.02, 0.007, [curve(0.044, 0.0095, true)]), ...onEgg(HEAD, s * 0.172, -0.055, 0, [spot(0xdb9c90, FLAT, [0.036, 0.02, 0.006])])]), ...onEgg(HEAD, 0, -0.085, 0.005, [curve(0.045, 0.0075, false)]), ...onEgg(HEAD, 0, 0.15, 0, [bare(place(ball(12, 9), C.rust, FLAT, FLAT, [0.022, 0.032, 0.008]))])]];
  yield ['ear', SIDES.map(s => place(petal(14, 12), C.moon, [s * 0.23, 1.76, 0.06], [0.12, 0, -s * 2.72], [0.125, 0.86, 0.036], c => { if (Math.abs(c.p.x) < 0.05 && c.p.z > 0.005) tint(c, C.teal, 0.5); if (c.p.y > 0.72) tint(c, C.cream, 0.7); }))];
  yield ['shawl', [robe([[0.58, 1.02], [0.58, 1.06], [0.5, 1.22], [0.34, 1.4], [0.18, 1.48]], C.mustard, c => { if (c.p.y > 1.085 && c.p.y < 1.13) tint(c, C.cream, 0.9); }, 9, 0.04)]];
  // Its fringe, and beads that lie on it from one strap to the other, all the same distance apart.
  const lie = (x: number) => { const y = 1.13 + (x / 0.37) ** 2 * 0.17, r = y < 1.22 ? 0.58 - (y - 1.06) / 0.16 * 0.08 : 0.5 - (y - 1.22) / 0.18 * 0.16; return new THREE.Vector3(x, y, 0.86 * Math.sqrt(Math.max(0, r * r - x * x)) + 0.035); }, BEADS = [C.brass, C.rust, C.cream];
  yield ['shawl', [...Array.from({ length: 40 }, (_, i) => { const a = i / 40 * Math.PI * 2; return place(petal(6, 4), C.cream, [Math.sin(a) * 0.565, 1.04, Math.cos(a) * 0.485], [Math.PI - 0.1, a, 0], [0.026, 0.09, 0.015]); }),
    ...new THREE.CatmullRomCurve3(Array.from({ length: 25 }, (_, i) => lie((i - 12) / 12 * 0.365))).getSpacedPoints(16).map(({ x, y, z }, i) => place(ball(12, 9), BEADS[i % 3]!, [x, y, z], FLAT, [0.033, 0.033, 0.033]))]];
  yield ['sash', [place(new THREE.TorusGeometry(0.545, 0.06, 10, 44), C.navy, [0, 0.72, 0], [Math.PI / 2, 0, 0], [1, 0.87, 1.3]), place(petal(10, 10), C.navy, [-0.04, 0.7, 0.49], [Math.PI - 0.14, 0, 0.08], [0.08, 0.4, 0.028]), place(petal(10, 10), C.navy, [0.05, 0.7, 0.49], [Math.PI - 0.14, 0, -0.12], [0.07, 0.31, 0.026])]];
  // Two arms reach out wide, two come forward, so that all four show.
  const arms = [arm([[-0.36, 1.26, 0.04], [-0.76, 1.02, 0.12], [-0.53, 1.07, 0.43]], C.rust), arm([[0.36, 1.26, 0.04], [0.77, 1.03, 0.1], [0.93, 0.93, 0.4]], C.rust), arm([[-0.38, 0.96, 0.12], [-0.68, 0.66, 0.32], [-0.42, 0.74, 0.72]], C.mustard), arm([[0.38, 0.96, 0.12], [0.68, 0.66, 0.32], [0.42, 0.74, 0.72]], C.mustard)];
  for (const { sleeve, hand } of arms) { yield ['arm', sleeve()]; yield ['arm', hand()]; }
  const [x, y, z] = BAG;
  yield ['bag', [rope([[x - 0.1, y - 0.3, z], [x - 0.07, y - 0.08, z], [x, y - 0.01, z], [x + 0.07, y - 0.08, z], [x + 0.1, y - 0.3, z]], 0.017, C.dark)]];
  for (const make of sack([x, y - 0.4, z], [0.15, 0.15, 0.09], C.leather, C.dark, { sides: false, pockets: false })) yield ['bag', make()];
  yield ['pack', [rope([[0.5, 2.02, -0.55], [0.75, 2.17, -0.485], LIGHT], 0.026, C.wood), ...scroll(0.7, 0.065, [0.46, 1.95, -1], [-0.12, 0, -0.32]), ...scroll(0.62, 0.058, [0.32, 2, -1.06], [-0.16, 0, -0.12]), pot([-0.84, 1.36, -0.72], 0.17), rope([[-0.6, 1.8, -0.72], [-0.8, 1.72, -0.72], [-0.84, 1.54, -0.72]], 0.016, C.dark)]];
  yield ['light', glassNet()];
  yield ['arm', SIDES.map(s => rope([[s * 0.34, 1.42, -0.42], [s * 0.35, 1.47, -0.1], [s * 0.36, 1.36, 0.22], [s * 0.38, 1.12, 0.45], [s * 0.42, 0.9, 0.4]], 0.032, C.dark))];
  yield ['pack', [...roll(1.3, 0.17, C.teal, [0, 2.32, -0.76]), ...roll(0.96, 0.12, C.dusk, [0, 2.56, -0.8])]];
  for (const make of sack([0, 1.42, -0.76], [0.56, 0.74, 0.36], C.canvas, C.leather, { flap: 0.18 })) yield ['pack', make()];
}
/** What its second hand holds. */
const BAG: Three = arm([[0.36, 1.26, 0.04], [0.77, 1.03, 0.1], [0.93, 0.93, 0.4]], C.rust).holds;

/** Says for every corner what it belongs to. */
function tagged(shape: THREE.BufferGeometry, tag: Tag) {
  const { count } = shape.getAttribute('position');
  shape.setAttribute('aTag', new THREE.BufferAttribute(new Float32Array(count).fill(TAGS[tag]), 1));
  for (const name of ['aOpen', 'aShut']) if (!shape.hasAttribute(name)) shape.setAttribute(name, new THREE.BufferAttribute(new Float32Array(count * 3), 3));
  return shape;
}

const number = (v: number) => v.toFixed(4), point = (v: Three) => `vec3(${v.map(number).join(', ')})`;
/** How each part moves. The body sways over its hem, and what hangs from it swings a little later. The wind comes off the sea, from its right: it runs around the cloth in a wave, and lifts the side away from it. */
const MOVES = /* glsl */`
in float aTag; in vec3 aOpen, aShut;
uniform vec4 uSway; uniform vec2 uBag, uLight; uniform vec3 uWind; uniform float uGrab;
const float W = ${number(Math.PI / 6)};
vec3 lean(vec3 p, float a, float k) { float c = cos(a*k), s = sin(a*k); return vec3(p.x*c + p.y*s, p.y*c - p.x*s - .24*abs(a)*k, p.z); }
vec3 swing(vec3 p, vec3 o, float a, float b) { vec3 d = p - o; float h = d.x*sin(a) + d.y*cos(a); return o + vec3(d.x*cos(a) - d.y*sin(a), h*cos(b) - d.z*sin(b), h*sin(b) + d.z*cos(b)); }
vec3 cloth(vec3 p, float w, float wave, float push) {
  float gust = uWind.x, t = uWind.z, a = atan(p.x, p.z), r = max(length(p.xz), .001), lee = max(0., p.x/r), m = w*uWind.y*(sin(a*4. - W*13.*t + p.y*4.) + .5*sin(a*7. + W*19.*t - p.y*3.))*wave;
  return p + vec3(p.x/r*m + w*gust*push*(.45 + .75*lee), w*gust*(.1*lee + .025*sin(a*4. - W*13.*t))*push/.16, p.z/r*m);
}
vec3 moved(vec3 p) {
  float gust = uWind.x, air = uWind.y, t = uWind.z;
  if (aTag > 7.5) return lean(p, uSway.y, 1.);
  if (aTag > 6.5) return lean(swing(p, ${point(LIGHT)}, uLight.x, uLight.y), uSway.y, 1.);
  if (aTag < .5) p = cloth(p, pow(max(0., 1. - p.y/.78), 1.15), .065, .2);
  else if (aTag < 1.5) { float w = max(0., .66 - p.y)/.35*step(.3, p.z); p.x += w*(gust*.13 + air*.035*sin(W*15.*t - p.y*7.)); p.z += w*(.08*gust + .02*air*sin(W*12.*t)); }
  else if (aTag < 2.5) p = cloth(p, clamp((1.24 - p.y)/.22, 0., 1.), .016, .03);
  else if (aTag < 4.5) {
    if (aTag > 3.5) { float d = max(0., 1.7 - p.y); p.x += d*(gust*.16 + air*.07*sin(W*13.*t - d*6. + sign(p.x))); p.z -= d*.05*air*sin(W*11.*t + d*5.); }
    p = swing(p, vec3(0., 1.42, .08), uSway.z, uSway.w);
  } else if (aTag < 5.5) p += aOpen*max(-uGrab, 0.) + aShut*max(uGrab, 0.);
  else p = swing(p, ${point(BAG)}, uBag.x, uBag.y);
  return lean(p, uSway.x, smoothstep(0., .9, p.y));
}
/** Cloth and ears bend, so their light has to follow. */
void moves(vec3 p, vec3 n, out vec3 at, out vec3 turn) {
  at = moved(p); turn = n;
  if (aTag > 4.5 || abs(aTag - 3.) < .5) return;
  vec3 x = normalize(cross(abs(n.y) < .9 ? vec3(0., 1., 0.) : vec3(1., 0., 0.), n)), y = cross(n, x);
  turn = normalize(cross(moved(p + x*.004) - at, moved(p + y*.004) - at));
}
`;
const MOVING = { uSway: { value: new THREE.Vector4() }, uBag: { value: new THREE.Vector2() }, uLight: { value: new THREE.Vector2() }, uWind: { value: new THREE.Vector3(0, 0.1, 0) }, uGrab: { value: 0 } };
/** The same paint for what moves like this. */
function moving(paint: THREE.ShaderMaterial) {
  const [before, main] = paint.vertexShader.split('void main() {') as [string, string];
  paint.vertexShader = `${before}${MOVES}void main() { vec3 movedAt, movedTurn; moves(position, normal, movedAt, movedTurn); ${main.replaceAll('vec4(position, 1.)', 'vec4(movedAt, 1.)').replaceAll('*normal', '*movedTurn')}`;
  paint.uniforms = { ...paint.uniforms, ...MOVING };
  return paint;
}

/** Its round of sway and wind takes 12 seconds. When a breeze comes, and when all its fingers open and close twice, in seconds of a longer round. */
const ROUND = 36, BREEZES = [[4.4, 8.2], [18.5, 21.9], [29, 32.6]] as const, GRABS = [1, 13.8, 24.2] as const;
const between = (t: number, a: number, b: number, soft: number) => step(a, a + soft, t) * (1 - step(b - soft, b, t));
function pose(seconds: number) {
  const W = Math.PI / 6, long = seconds % ROUND, t = long % 12, sway = (late: number) => 0.075 * Math.sin(W * 2 * t - late), gust = Math.max(...BREEZES.map(([a, b]) => between(long, a, b, 1.1))) * (0.8 + 0.2 * Math.sin(W * 14 * t));
  MOVING.uSway.value.set(sway(0), sway(0.18), 0.55 * sway(0.5), 0.02 * Math.sin(W * 4 * t));
  MOVING.uBag.value.set(-1.5 * sway(0.9) + 0.16 * gust + 0.03 * gust * Math.sin(W * 9 * t), 0);
  MOVING.uLight.value.set(-1.9 * sway(1) + 0.26 * gust + 0.08 * gust * Math.sin(W * 8 * t), 0.05 * Math.sin(W * 5 * t));
  MOVING.uWind.value.set(gust, 0.1 + gust, t);
  const g = GRABS.map(a => long - a).find(a => a > 0 && a < 2.9) ?? 0;
  MOVING.uGrab.value = -0.95 * between(g, 0.7, 1.35, 0.22) + between(g, 1.2, 1.7, 0.2) - 0.8 * between(g, 1.6, 2.05, 0.2) + between(g, 1.95, 2.8, 0.25);
}

let paints: Record<'shade' | 'fill' | 'line' | 'glow', THREE.ShaderMaterial> | null = null;
function meshes(shape: THREE.BufferGeometry, glass: THREE.BufferGeometry) {
  const what = marks(PERSON | SOLID), { shade, fill, line, glow } = paints ??= { shade: moving(pressed()), fill: moving(inkFill(what)), line: moving(inkLine(what, true)), glow: moving(inkGlow(what)) };
  return ([[shape, shade, 0], [shape, fill, 1], [shape, line, 1], [glass, glow, 1]] as const).map(([geometry, paint, order]) => {
    const mesh = new THREE.Mesh(geometry, paint);
    // It leans out of its box, and its scene leaves it out by itself.
    mesh.renderOrder = order; mesh.frustumCulled = false;
    if (paint === line) bends.set(mesh, moving);
    return mesh;
  });
}
/** A tiny piece in each of its paints, so that they are ready before it shows. */
export function sample() {
  const bit = tagged(join([place(ball(4, 3), GLASS)]), 'pack');
  return meshes(bit, bit);
}

export class Ondalo {
  readonly group = known(new THREE.Group(), 'Ondalo');
  private readonly making = parts(); private readonly made: THREE.BufferGeometry[] = [];
  /** Whether all of it is there. */
  whole = false;
  /** Makes some more of it, for about so many milliseconds. */
  make(most: number) {
    for (const until = performance.now() + most; !this.whole && performance.now() < until;) {
      const next = this.making.next();
      if (next.done) this.finish(); else this.made.push(...next.value[1].map(shape => tagged(shape.hasAttribute('aOpen') ? shape : simpler(shape, 0.045), next.value[0])));
    }
  }
  private finish() {
    const shape = join(this.made.splice(0)), { x, y, z } = GLASS_AT;
    const glass = tagged(join([place(ball(22, 16), GLASS, [x, y, z], FLAT, [LIGHT_WIDE, LIGHT_WIDE, LIGHT_WIDE])]), 'light');
    this.group.add(...meshes(shape, glass)); this.whole = true;
  }
  frame(now: number) { pose(now / 1000); }
}
