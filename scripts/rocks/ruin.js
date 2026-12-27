// The stones of the ruin: the same light, splits and moss as the big rocks, on every stone of client/view/ruin/stones.ts. They also shade each other here.
// walls.webp, floor.webp and tablet.webp show them as the game's camera does, see client/view/ruin/picture.ts.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { SPOTS, TURN } from '../../src/rules/features/ruin';
import { reach } from '../../src/client/view/forest/rocks';
import { FRAMES, LOOK_FROM, RIGHT, UP } from '../../src/client/view/ruin/picture';
import { buildRuin, GEM_UP, leafShape, onFront, ruinStones } from '../../src/client/view/ruin/ruin';
import { ROUND } from '../../src/client/view/ruin/stones';
import { FRAGMENT, GREEN, HEAD, LEVEL, lin, LOOK, MOST, NEAR, NOISE, NOTCH, sun, V } from './rock.js';

/** Becca asked for a little less of the darkest shade than on the other rocks: it starts where a side turns this far from the sun. */
const DARK = -0.46;
const RIM = 0.0085, SHEET = 4096, REACH = 7.5, TWICE = 2;
/** The front of the tablet is smoother than the rest, so that its words are easy to read. */
const SMOOTH = { ...LOOK, facet: 0.04, uneven: 0.16, patch: 0.45, stroke: 0.35, pits: 0.05, wobble: 0.05 };
const Q = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), TURN), MIDDLE = V(SPOTS[0].x, 0, SPOTS[0].z);

/** Where a stone has cracked: at most a long line and one that runs off from it. `rolls` are its luck. */
export function cracksOf(shape, big, rolls) {
  const many = [0, 7, 12].indexOf(rolls.length); if (many < 1) return [];
  let next = 0;
  const out = [], roll = () => rolls[next++], between = (a, b) => a + (b - a) * roll(), side = V(0.743, 0, -0.669), slant = between(0.2, 1.1) * (roll() < 0.5 ? -1 : 1), from = roll() < 0.5 ? -1 : 1;
  for (let i = 0; i < many; i++) {
    const across = i ? from * -between(0, 0.42) : between(-0.3, 0.3), dir = V(0.669, between(0.35, 0.9), 0.743).addScaledVector(side, across).normalize(), at = dir.clone().multiplyScalar(reach(shape, dir, 60));
    const u = side.clone().addScaledVector(dir, -side.dot(dir)).normalize(), v = dir.clone().cross(u).normalize(); if (v.y < 0) v.negate();
    const a = i ? slant - 1.571 + between(-0.38, 0.38) : slant + (from > 0 ? 0 : Math.PI), run = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a)).normalize(), n = run.clone().cross(dir).normalize();
    out.push({ n, d: n.dot(at), run, mid: run.dot(at), end: (i ? between(0.6, 1) : between(0.55, 1.1)) * big, parent: i ? 0 : -1, dir, wide: (i ? 0.72 : 1) * between(0.85, 1.25), side: i ? Math.sign(run.dot(out[0].n)) || 1 : 1 });
  }
  return out;
}
/** Cracks in the front of the tablet, which are placed one by one. */
const runningOf = (running, q) => running.map(({ x, y, way, on, wide }) => { const run = V(Math.cos(way), Math.sin(way), 0), n = V(-run.y, run.x, 0), p = V(x, y, 0), turned = v => v.clone().applyQuaternion(q); return { n: turned(n), d: n.dot(p), run: turned(run), mid: run.dot(p), end: on, parent: -1, side: 1, dir: turned(V(0, 0, 1)), wide }; });

/** Its surface. `half` presses the directions first, so that flat stones get enough corners at their edges. */
export function surface(shape, half, q, detail, sharp) {
  const ball = new THREE.IcosahedronGeometry(1, detail); ball.deleteAttribute('uv'); ball.deleteAttribute('normal');
  const g = mergeVertices(ball, 1e-4), at = g.getAttribute('position'), way = V(0, 0, 0);
  for (let i = 0; i < at.count; i++) { way.fromBufferAttribute(at, i).multiply(half).applyQuaternion(q).normalize(); const t = reach(shape, way, sharp); at.setXYZ(i, way.x * t, way.y * t, way.z * t); }
  g.computeVertexNormals(); return g;
}

const SUNNY = { uSunMap: { value: null }, uSunView: { value: new THREE.Matrix4() } };
/** Whether another stone or a leaf is between a spot and the sun, from a picture of the ruin as the sun sees it. */
const SHADE = /* glsl */`uniform sampler2D uSunMap; uniform mat4 uSunView;
float hiddenAt(vec3 at, vec3 n) { vec3 j = (vec3(n3(at*7.), n3(at*7. + 9.), n3(at*7. + 17.)) - .5)*.05; vec4 s = uSunView*vec4(at + n*.035 + j, 1.); vec2 uv = s.xy*.5 + .5; float z = s.z*.5 + .5, sum = 0.; vec2 px = vec2(1./${SHEET}.);
  if (uv.x < 0. || uv.y < 0. || uv.x > 1. || uv.y > 1.) return 0.;
  vec2 f = fract(uv/px - .5), b = (floor(uv/px - .5) + .5)*px; vec4 h = step(vec4(texture(uSunMap, b).r, texture(uSunMap, b + vec2(px.x, 0.)).r, texture(uSunMap, b + vec2(0., px.y)).r, texture(uSunMap, b + px).r), vec4(z - .0016));
  return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); }
`;
const swap = (from, to) => s => { if (!s.includes(from)) throw new Error('not in the paint: ' + from); return s.replaceAll(from, to); };
/** The paint of the big rocks with a few changes. */
const PAINT = [
  // Heights count from the ground, not from the middle of the stone.
  swap('uniform float uSplitMid[4]', 'uniform float uSelf, uUp, uLift, uOwn, uSplitMid[4]'), swap('smoothstep(0., .5*uTall, p.y)', 'smoothstep(0., .5*uTall, p.y + uUp)'), swap('p.y/uTall', '(p.y + uUp)/uTall'),
  swap('t = mix(t, min(t, .02), hid);', 'if (uSelf > 0.) hid = max(hid, hiddenAt(vAt, N)); t += uLift; t = mix(t, min(t, .02), hid);'),
  swap('float lit = over(t, .16);', 'float lit = over(t, .16); c *= mix(vec3(.86, .87, .94), vec3(1.05, 1.03, .98), uOwn);'),
  swap('over(t, -.22)', `over(t, ${DARK.toFixed(2)})`),
].reduce((s, f) => f(s), FRAGMENT);
const pad = (list, n) => Array.from({ length: n }, (_, i) => new THREE.Vector4(...(list[i] ?? [0, 0, 0, 0])));
export function paint(shape, { big, up, seed, moss = 0, splits = [], own = 0.5, lift = 0, buried = 0, mossRim = 0, look = LOOK, solid = true, green = GREEN, near = [] }) {
  const four = (f, none) => Array.from({ length: 4 }, (_, i) => (splits[i] ? f(splits[i]) : none));
  const u = { uSplits: splits.length, uSplit: pad(splits.map(q => [...q.n.toArray(), q.d]), 4), uRun: pad(splits.map(q => [...q.run.toArray(), q.end]), 4), uSplitDir: four(q => q.dir, V(0, 0, 0)), uSplitMid: four(q => q.mid, 0), uSplitOf: four(q => q.parent, -1), uSplitSide: four(q => q.side ?? 1, 1), uSplitWide: four(q => q.wide * 0.0155 * Math.sqrt(big), 0),
    uPlane: pad(shape.planes, MOST), uCount: shape.planes.length, uSide: pad(shape.ledges.map(l => l[0]), NOTCH), uShelf: pad(shape.ledges.map(l => l[1]), NOTCH), uLedges: shape.ledges.length, uTone: look.tones.map(lin), uMoss: green.map(lin), uWarm: V(...look.warm), uCool: V(...look.cool), uLip: lin(look.lip),
    uSoft: look.soft / big, uWobble: look.wobble * big, uUneven: look.uneven, uEdge: look.edge * Math.sqrt(big), uMossy: moss, uPatch: look.patch, uPits: look.pits, uDamp: look.damp, uBig: big, uSeed: seed % 97, uFacet: look.facet, uBands: look.bands, uTall: 0.7, uStroke: look.stroke, uShine: look.shine, uSelf: Number(solid), uUp: up, uLift: lift, uOwn: own,
    uNear: pad(near.map(n => [...n.at.toArray(), 0]), NEAR), uNearSize: Array.from({ length: NEAR }, (_, i) => near[i]?.size ?? V(1, 1, 1)), uNears: near.length, uBuried: buried, uMossRim: mossRim };
  const mine = { uToSun: { value: sun }, ...SUNNY, ...Object.fromEntries(Object.entries(u).map(([k, value]) => [k, { value }])) };
  return [new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: mine,
    vertexShader: 'precision highp float; out vec3 vP, vAt; void main() { vP = position; vec4 w = modelMatrix*vec4(position, 1.); vAt = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }', fragmentShader: HEAD + NOISE + LEVEL + SHADE + PAINT }),
  // The line around it, in the color of the stone.
  new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.BackSide, uniforms: { ...mine, uDeep: { value: lin(look.tones[0]).multiplyScalar(0.8) }, uSunny: { value: lin(look.tones[2]).multiplyScalar(0.62) } },
    vertexShader: `precision highp float; uniform vec3 uToSun; out float vSun; out vec3 vAt; void main() { vSun = dot(normal, uToSun); vec4 w = modelMatrix*vec4(position + normal*${RIM}, 1.); vAt = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: HEAD + NOISE + LEVEL + 'in float vSun; in vec3 vAt; uniform vec3 uDeep, uSunny; out vec4 o; void main() { if (uBuried > 0. && vAt.y < level(vAt.xz) + .012) discard; o = vec4(screen(mix(uDeep, uSunny, smoothstep(-.1, .45, vSun))), 1.); }' })];
}

/** Every stone as a mesh where it stands in the world, once for each picture. */
let standing = null;
function stand(renderer) {
  if (standing) return standing;
  const all = { wall: new THREE.Group(), floor: new THREE.Group(), tablet: new THREE.Group() }, turned = (list, q) => list.map(([x, y, z, d]) => [...V(x, y, z).applyQuaternion(q).toArray(), d]);
  for (const { cut, half, spot, turn, kind, look } of ruinStones()) {
    const q = Q.clone().multiply(turn), at = spot.clone().applyQuaternion(Q), big = Math.max(0.12, Math.cbrt(half.x * half.y * half.z) * 0.65 + Math.max(half.x, half.z) * 0.35), shape = { planes: turned(cut.planes, q), ledges: cut.ledges.map(l => turned(l, q)) };
    const wide = Math.max(half.x, half.y, half.z), floor = kind === 'floor', g = surface(shape, half, q, wide > 0.6 ? 44 : wide > 0.25 ? 26 : 14, (look.round ?? ROUND) / big), splits = look.running ? runningOf(look.running, q) : cracksOf(shape, big, look.rolls ?? []);
    for (const p of paint(shape, { big, up: at.y, seed: look.seed, moss: look.moss, splits, own: look.tone, lift: look.lift, look: look.smooth ? SMOOTH : LOOK, solid: !floor, ...(floor && { buried: 0.55, mossRim: 0.25 }) })) { const m = new THREE.Mesh(g, p); m.position.copy(at).add(MIDDLE); m.frustumCulled = false; all[kind].add(m); }
  }
  // The ring around the gem, cut into the stone.
  const ring = new THREE.Mesh(onFront(new THREE.RingGeometry(0.095, 0.125, 48).translate(0, GEM_UP, 0), 0.004), new THREE.MeshBasicMaterial({ color: new THREE.Color().setHex(0x453f50, THREE.LinearSRGBColorSpace) }));
  ring.position.copy(MIDDLE); ring.quaternion.copy(Q); all.tablet.add(ring);

  // The ruin as the sun sees it, with its ivy.
  const map = new THREE.WebGLRenderTarget(SHEET, SHEET, { type: THREE.FloatType, format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), eye = new THREE.OrthographicCamera(-REACH, REACH, REACH, -REACH, 1, 40), dark = new THREE.Scene(); dark.background = new THREE.Color(1, 1, 1);
  const depth = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, vertexShader: 'void main() { vec4 p = vec4(position, 1.);\n#ifdef USE_INSTANCING\np = instanceMatrix*p;\n#endif\ngl_Position = projectionMatrix*modelViewMatrix*p; }', fragmentShader: 'precision highp float; out vec4 o; void main() { o = vec4(gl_FragCoord.z, 0., 0., 1.); }' });
  const middle = MIDDLE.clone().setY(0.8); eye.position.copy(middle).addScaledVector(sun, 20); eye.lookAt(middle); eye.updateMatrixWorld();
  for (const m of [...all.wall.children, ...all.tablet.children]) if (m.material.side !== THREE.BackSide && m !== ring) { const c = new THREE.Mesh(m.geometry, depth); c.position.copy(m.position); c.frustumCulled = false; dark.add(c); }
  const work = buildRuin(); let built = work.next(); while (!built.done) built = work.next();
  for (const [color, places] of built.value.leaves) { const m = new THREE.InstancedMesh(leafShape(color), depth, places.length); places.forEach((p, i) => m.setMatrixAt(i, p)); m.position.copy(MIDDLE); m.quaternion.copy(Q); m.frustumCulled = false; dark.add(m); }
  renderer.setRenderTarget(map); renderer.render(dark, eye); renderer.setRenderTarget(null);
  SUNNY.uSunMap.value = map.texture; SUNNY.uSunView.value.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse);
  return (standing = all);
}

let renderer = null;
/** One of the pictures, painted twice as large and made smaller. */
function picture(name, kind) {
  const { frame: [left, bottom, right, top], sharp } = FRAMES[name], w = Math.round((right - left) * sharp), h = Math.round((top - bottom) * sharp), camera = new THREE.OrthographicCamera(left, right, top, bottom, 0.1, 100);
  if (!renderer) { renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }); renderer.outputColorSpace = THREE.LinearSRGBColorSpace; } // the shader has already made them screen colors
  const stones = stand(renderer)[kind], scene = new THREE.Scene();
  renderer.setSize(w * TWICE, h * TWICE, false); renderer.setClearColor(0, 0);
  camera.matrixAutoUpdate = false; camera.matrix.makeBasis(RIGHT, UP, LOOK_FROM).setPosition(MIDDLE.clone().addScaledVector(LOOK_FROM, 20)); camera.updateMatrixWorld(true);
  scene.add(stones); renderer.render(scene, camera);
  const small = document.createElement('canvas'); small.width = w; small.height = h;
  const g = small.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(renderer.domElement, 0, 0, w, h);
  return small;
}
export const walls = () => picture('walls', 'wall'), floor = () => picture('floor', 'floor'), tablet = () => picture('tablet', 'tablet');
