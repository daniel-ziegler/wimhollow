// Kitelets over the mountain: small gliders with a kite's tail, in the look of the third round of the little flyers (no face, two colors each).
import * as THREE from 'three';
import { petal, piece } from '../../src/client/view/face';
import { INK_VALUES, inkFill, inkLine, marks, SOLID } from '../../src/client/view/ink';
import { join, part, put } from '../../src/client/view/shapes';

const { sin, cos, PI, abs, hypot, sign, max, min, exp, sqrt, atan2 } = Math, sides = [-1, 1], WIDE = 1.12, SIZE = .195;
/** Body, and the tips of its wings with ears and tail. */
const COLORS = [[0x5bb8ef, 0xffe08a], [0xf78bb0, 0xfff1d6], [0x9a86ea, 0xa8ece2]];
/** Where they fly their rounds: right and down on the screen, how wide, and how many. */
const HOMES = [[-10.2, 30.6, 2.6, 3], [1.6, 27.4, 2.4, 2], [-9.6, 15.4, 3.2, 4], [5.4, 14.6, 3.0, 3], [14.6, 14.6, 2.4, 2], [-9, 5.4, 3, 3], [8.4, 2.8, 3, 3], [-8.4, -9.4, 3.8, 4], [3.6, -9.8, 3.6, 4], [11.6, -9.4, 3, 3], [2, -15, 3.4, 3]];
const SHY = 1.7, FLOOR = -8;

// ---- its shape, facing +z ----
const bump = (a, w) => exp(-((a / w) ** 2));
/** Head, body and wings in one smooth skin. */
function skin([body, tip]) {
  const n = 56, m = 16, at = [], cols = [], k = new THREE.Color(), front = a => .26 * (1 - a) ** .9 + .42 * exp(-((a / .19) ** 4)), back = a => .74 * (1 - a) ** .85 + .05 * abs(sin(a * PI * 3)) * (1 - a);
  const deep = (a, f) => .05 * (1 - .75 * a) * sqrt(max(0, 1 - f * f)) + .2 * bump(a, .15) * sqrt(max(0, f > 0 ? 1 - f ** 4 : (1 - f * f) * (1 + .75 * f)));
  const P = (i, j) => { const q = i / n * 2 - 1, x = sign(q) * abs(q) ** 1.5, a = abs(x), t = j / m * PI * 2, f = cos(t); return [x * WIDE, sin(t) * deep(a, f) + .16 * a * a, (f > 0 ? f * front(a) : f * back(a)) - .16 * a]; };
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const q = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)]; k.set(abs((i + .5) / n * 2 - 1) ** 1.5 > .66 ? tip : body); for (const c of [0, 1, 2, 0, 2, 3]) { at.push(...q[c]); cols.push(k.r, k.g, k.b); } }
  const g = part(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3)), 0); g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); return g;
}
const EAR = [[0, .035], [.25, .1], [.52, .06], [.78, -.12], [.5, -.09], [.22, -.06], [0, -.035]];
const pane = (points, color, thick) => { const s = new THREE.Shape(); s.moveTo(...points[0]); s.splineThru(points.slice(1).map(p => new THREE.Vector2(...p))); s.closePath(); return part(new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: true, bevelThickness: .025, bevelSize: .03, bevelSegments: 2, curveSegments: 5 }).rotateX(PI / 2), color, 0, thick / 2, 0); };
const ears = tip => join(sides.map(s => put(pane(EAR, tip, .03), [s * .06, .13, .42], [0, s > 0 ? .62 : PI - .62, .62], .8)));
const tail = ([body, tip]) => join([part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0, -.6], [0, .02, -1], [0, 0, -1.6], [0, 0, -2.15]].map(p => new THREE.Vector3(...p))), 18, .034, 6), body), ...[-1.12, -1.7].flatMap((z, i) => sides.map(s => piece(petal(10, 7), tip, [0, .01, z], [0, .25 * s, -s * PI / 2], [.045, .42 - i * .07, .18 - i * .02]))), piece(petal(10, 7), tip, [0, 0, -2.08], [-PI / 2, 0, 0], [.1, .34, .05])]);

const fill = inkFill(marks(SOLID)), line = inkLine(marks(SOLID));
/** Its shadow falls on ground of any height, `uFloor`. The game's own one only knows flat ground at 0. */
const shade = () => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { ...INK_VALUES, uFloor: { value: 0 }, uLit: { value: 1 } },
  vertexShader: 'precision highp float; in vec3 position; uniform mat4 modelMatrix, viewMatrix, projectionMatrix; uniform vec3 uToSun; uniform float uFloor; void main() { vec4 w = modelMatrix*vec4(position, 1.); w.xz -= uToSun.xz/uToSun.y*max(w.y - uFloor, 0.); w.y = uFloor + .012; gl_Position = projectionMatrix*viewMatrix*w; gl_Position.z += projectionMatrix[2][2]*.45; }',
  fragmentShader: 'precision highp float; uniform vec3 uSun, uShade; uniform float uLit; out vec4 o; void main() { o = vec4(mix(vec3(1.), pow(uShade/uSun, vec3(.4545)), uLit), 1.); }',
  transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  stencilWrite: true, stencilRef: 0, stencilFuncMask: SOLID | 2, stencilWriteMask: 2, stencilFunc: THREE.EqualStencilFunc, stencilZPass: THREE.InvertStencilOp });

function figure(shapes) {
  const group = new THREE.Group(), body = new THREE.Group(), under = shade(); group.rotation.order = body.rotation.order = 'YXZ'; body.scale.setScalar(SIZE); group.add(body);
  const add = shape => { for (const [paint, order] of [[under, 0], [fill, 1], [line, 1]]) { const m = new THREE.Mesh(shape, paint); m.renderOrder = order; m.frustumCulled = false; body.add(m); } };
  /** A part that bends: `bend(v)` moves each corner of its shape at rest. */
  const soft = shape => { const own = shape.clone(), p = own.getAttribute('position'), rest = p.array.slice(), v = new THREE.Vector3(); add(own); return bend => { for (let i = 0; i < p.count; i++) { v.set(rest[i * 3], rest[i * 3 + 1], rest[i * 3 + 2]); bend(v); p.setXYZ(i, v.x, v.y, v.z); } p.needsUpdate = true; }; };
  const wings = soft(shapes.skin), end = soft(shapes.tail); add(shapes.ears);
  return { group, under, /** `w`: where its wings are in their beat, `hard`: how far they beat. */ pose(w, t, hard) {
    wings(v => { const a = abs(v.x) / WIDE; v.y += (sin(w - a * 1.4) * hard + (1 - hard) * .3) * .36 * a ** 1.5; });
    end(v => { const k = max(0, -v.z - .6); v.x += sin(t * 2.6 + v.z * 2.1) * .22 * k; v.y += sin(t * 2.1 + v.z * 1.8) * .13 * k; });
    body.rotation.x = -.2 + sin(w) * .03 * hard; body.position.y = -sin(w - .5) * .015 * hard; } };
}

/** `ground` says how high the land is and what stands on it, `at` turns a spot on the screen into one in the world, `gustAt` how hard the wind blows there. */
export function kitelets({ ground, at, gustAt, lean }) {
  const group = new THREE.Group(), looks = COLORS.map(c => ({ skin: skin(c), tail: tail(c), ears: ears(c[1]) })), open = (u, v) => ground.high(u, v) < FLOOR || ground.room(u, v) > .45;
  let seed = 7; const chance = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  // A round that never repeats exactly, clear of trees and cliffs. One that isn't gets another try, a little smaller each time.
  const spot = (f, t) => { const a = f.turn * t * f.pace + f.from, r = f.r * (.78 + .22 * sin(t * .31 + f.from * 3)); return [f.u + cos(a) * r + sin(a * 2.3 + f.from) * r * .16, f.v + sin(a) * r * .72 + cos(a * 1.7 + f.from) * r * .14]; };
  const all = HOMES.flatMap(([u, v, r, n], h) => Array.from({ length: n }, (_, i) => {
    let best = null, least = 1e9;
    for (let k = 0; k < 40 && least > 0; k++) { const f = { u: u + (chance() - .5) * 2.4, v: v + (chance() - .5) * 1.8, r: r * (.6 + chance() * .45) * (1 - k * .012), turn: chance() < .5 ? -1 : 1, from: chance() * 6.3 }; f.pace = (1.05 + chance() * .35) / f.r; let bad = 0; for (let t = 0; t < 40; t += .5) if (!open(...spot(f, t))) bad++; if (bad < least) { least = bad; best = f; } }
    const f = { ...best, ...figure(looks[(h + i) % 3]), t: chance() * 40, beat: chance() * 6, hard: 1, high: 1.05 + chance() * .75, y: null, off: [0, 0, 0], drift: [0, 0, 0], was: null, heading: 0, lean: 0 }; group.add(f.group); return f; }));
  return { group, all, update(seconds, me, [mu, ms, mw, mh]) {
    for (const f of all) {
      f.t += seconds; const [gu, gv] = spot(f, f.t), { off, drift } = f, blow = gustAt(gu), s = (speed, n) => sin(f.t * speed + f.from * n);
      // Away from whoever comes close, and up.
      const du = gu + off[0] - me.u, dv = gv + off[1] - me.v, far = hypot(du, dv) || .01, near = max(0, SHY - far);
      drift[0] += du / far * near * 16 * seconds + blow * 2.6 * seconds; drift[1] += dv / far * near * 16 * seconds; drift[2] += (near * 5 + blow * 1.5) * seconds;
      const slow = exp(-seconds * 1.9); for (let i = 0; i < 3; i++) { drift[i] = (drift[i] - off[i] * 1.5 * seconds) * slow; off[i] += drift[i] * seconds; } off[2] = max(0, off[2]);
      const u = gu + off[0], v = gv + off[1];
      // It keeps above the highest ground around it, and rises and sinks slowly on the way.
      let top = -99; for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) top = max(top, ground.high(u + a, v + b)); if (top < FLOOR) top = f.y ?? 0; else top += f.high; f.y = f.y === null ? top : f.y + (top - f.y) * (1 - exp(-seconds * 1.8));
      const y = f.y + off[2] + s(.7, 2) * .18 + s(1.9, 1) * .05, was = f.was; f.was = [u, v];
      if (was && seconds) { const [x, z] = at(u - was[0], v - was[1]); if (hypot(x, z) > seconds * .15) { const by = atan2(x, z) - f.heading, turn = atan2(sin(by), cos(by)), k = 1 - exp(-seconds * 5); f.heading += turn * k; f.lean += (max(-.6, min(.6, -turn * 1.6)) - f.lean) * k; } }
      else if (!was) { const [a, b] = spot(f, f.t + .05), [x, z] = at(a - gu, b - gv); f.heading = atan2(x, z); }
      // A few beats, then a long glide. On the breeze it holds its wings still.
      f.hard += ((near > 0 ? 1.2 : blow > .3 ? .15 : s(.8, 4) + s(.5, 2) * .7 > .1 ? 1 : .22) - f.hard) * (1 - exp(-seconds * 3.5)); f.beat += seconds * (4.6 + f.hard * 2.4 + near * 8);
      const height = y * lean.cos - v * lean.sin; f.group.visible = abs(u - mu) < mw + 1 && abs(height - ms) < mh + 2.5; if (!f.group.visible) continue;
      const [x, z] = at(u, v), sun = INK_VALUES.uToSun.value; f.group.position.set(x, y - me.y, z); f.group.rotation.set(0, f.heading, f.lean + sin(f.t * 5) * .1 * blow); f.pose(f.beat, f.t, f.hard);
      // The ground where its shadow lands, which can be lower than the ground below it.
      let floor = ground.high(u, v); for (let i = 0; i < 3; i++) { const h = max(0, y - max(floor, FLOOR)), a = -sun.x / sun.y * h, b = -sun.z / sun.y * h, o = at(1, 0), d = at(0, 1), su = u + a * o[0] + b * o[1], sv = v + a * d[0] + b * d[1]; floor = ground.high(su, sv); f.under.uniforms.uLit.value = floor < FLOOR ? 0 : ground.sun(su, sv); }
      f.under.uniforms.uFloor.value = floor - me.y;
    } } };
}
