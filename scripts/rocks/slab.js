// The flat stones of the path: a pattern that repeats after PERIOD tiles both ways, painted with the light, splits and moss of the big rocks.
// slabs.webp shows them as the game's camera sees them, laid onto the ground, with their shadows. slab-ids.png says for each spot which stone is nearest.
import * as THREE from 'three';
import { chance, noise } from '../../src/rules/forest';
import { ACROSS_PATTERN, PERIOD } from '../../src/client/view/forest/slabs';
import { reach } from '../../src/client/view/forest/rocks';
import { FRAGMENT, GREEN, HEAD, LEVEL, lin, LOOK, MOST, NEAR, NOISE, NOTCH, rng, sun, V } from './rock.js';

const STEP = PERIOD / ACROSS_PATTERN, SEED = 31, RIM = 0.0075, SHADE = 0.42;
/** Becca's limit: moss covers at most a quarter of a stone. Counted from what shows. */
const MOSSY = 0.22;
const SIZE = 1536, IDS = 1024;

const wrap = n => ((n % ACROSS_PATTERN) + ACROSS_PATTERN) % ACROSS_PATTERN;
/** Stones cut to fit their neighbors: each is what lies nearer to its own middle than to any other, less a gap that is wider between some than between others. */
function layout() {
  const middle = (i, j) => { const a = wrap(i), b = wrap(j), at = (n, seed) => (n + 0.14 + 0.72 * chance(a, b, SEED + seed)) * STEP; return { i, j, x: at(i, 0), z: at(j, 1), own: chance(a, b, SEED + 2) }; }, cells = [];
  for (let i = 0; i < ACROSS_PATTERN; i++) for (let j = 0; j < ACROSS_PATTERN; j++) {
    const m = middle(i, j), lines = []; if (chance(i, j, SEED + 5) < 0.03) continue;
    for (let di = -3; di <= 3; di++) for (let dj = -3; dj <= 3; dj++) {
      if (!di && !dj) continue;
      const b = middle(i + di, j + dj), dx = b.x - m.x, dz = b.z - m.z, l = Math.hypot(dx, dz), p = wrap(i) * 31 + wrap(j), q = wrap(i + di) * 31 + wrap(j + dj), pair = [Math.min(p, q), Math.max(p, q)];
      const turn = Math.atan2(dz, dx) + (chance(...pair, SEED + 7) - 0.5) * 0.2; lines.push([Math.cos(turn), Math.sin(turn), l / 2 - 0.0175 - 0.085 * chance(...pair, SEED + 6) ** 2]);
    }
    const cell = { ...outline(m, lines), own: m.own }; if (cell.wide > 0.16) cells.push(cell);
  }
  return cells;
}
/** Only the sides that show, in order around it, measured from the middle of what they enclose. */
function outline(m, lines) {
  let corners = [[-2, -2], [2, -2], [2, 2], [-2, 2]];
  for (const [a, b, d] of lines) corners = corners.flatMap((p, i) => {
    const q = corners[(i + 1) % corners.length], s = a * p[0] + b * p[1] - d, e = a * q[0] + b * q[1] - d, k = s / (s - e);
    return [...(s <= 0 ? [p] : []), ...(s * e < 0 ? [[p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]] : [])];
  });
  const cx = corners.reduce((s, p) => s + p[0], 0) / corners.length, cz = corners.reduce((s, p) => s + p[1], 0) / corners.length;
  const sides = lines.map(([a, b, d]) => [a, b, d - a * cx - b * cz]).filter(([a, b, d]) => corners.filter(p => Math.abs(a * (p[0] - cx) + b * (p[1] - cz) - d) < 1e-3).length > 1).sort((p, q) => Math.atan2(p[1], p[0]) - Math.atan2(q[1], q[0]));
  return { x: m.x + cx, z: m.z + cz, sides, wide: corners.reduce((s, p) => s + Math.hypot(p[0] - cx, p[1] - cz), 0) / corners.length };
}
/** Most stones stand up out of the grass. A few, in loose groups, have sunk, and there moss grows over their edges. */
function lookOf({ x, z, own, wide }) {
  const low = noise(x * 0.55 + 9, z * 0.55, 71) * 0.6 + own * 0.4 > 0.58;
  return { high: 0.085 + 0.025 * own, sunk: low ? 0.035 : 0.006, buried: low ? 0.72 : 0.3, mossy: low ? 1 : 0.3, bevel: 0.033, round: 30, moss: low ? 0.25 : own > 0.5 ? 0.22 : 0, splits: wide > 0.2 && own > 0.74 ? 1 : 0, chips: 3, lean: low ? 0.09 : 0.045 };
}

/** One flat stone. sides: its outline, as lines [x, z, how far out]. buried: how much uneven ground creeps over it, and mossy how much moss comes with it. */
function paintSlab({ sides, high, sunk = 0, x, z, wide, seed, moss = 0, bevel = .05, round = 34, splits = 0, lean = .05, chips = 2, buried = 0, mossy = 0 }) {
  const r = rng(seed), between = (a, b) => a + (b - a) * r(), planes = [], add = (a, b, c, d) => { const l = Math.hypot(a, b, c); planes.push([a / l, b / l, c / l, d / l]); };
  const tilt = between(0, 6.28), k = lean * between(.3, 1), tx = Math.cos(tilt) * k, tz = Math.sin(tilt) * k;
  add(tx, 1, tz, high);
  if (r() < .5) { const a = between(0, 6.28); add(Math.cos(a) * .1 + tx, 1, Math.sin(a) * .1 + tz, high + wide * between(.02, .05)); }
  for (const [sx, sz, d] of sides) { const out = between(.02, .16); add(sx, out, sz, d + out * high * .5); const b = bevel * between(.6, 1.5); add(sx, between(.8, 1.6), sz, d + high * 1.2 - b); }
  // Corners broken off.
  for (let i = 0; i < chips; i++) { const j = Math.floor(r() * sides.length), a = sides[j], b = sides[(j + 1) % sides.length], det = a[0] * b[1] - a[1] * b[0]; if (Math.abs(det) < .2) continue; const cx = (a[2] * b[1] - b[2] * a[1]) / det, cz = (a[0] * b[2] - b[0] * a[2]) / det, n = Math.hypot(a[0] + b[0], a[1] + b[1]), nx = (a[0] + b[0]) / n, nz = (a[1] + b[1]) / n; add(nx, between(.1, .6), nz, (nx * cx + nz * cz) - between(.03, .11) * wide * 1.6 + .2 * high); }
  planes.push([0, -1, 0, .1]);
  planes.length = Math.min(planes.length, MOST);
  const shape = { planes, ledges: [] }, big = Math.max(.12, wide), sharp = round / big;
  const form = new THREE.IcosahedronGeometry(1, 30), at = form.getAttribute('position'), way = V(0, 0, 0), up = (high + .1) * .9;
  // Its middle lies low, so directions are pressed flat first. Then as many corners reach its edge as its top.
  for (let i = 0; i < at.count; i++) { way.fromBufferAttribute(at, i); way.set(way.x * wide, way.y * up, way.z * wide).normalize(); const t = reach(shape, way, sharp); at.setXYZ(i, way.x * t, way.y * t, way.z * t); }
  form.deleteAttribute('uv'); form.computeVertexNormals();
  const nn = form.getAttribute('normal'), sums = new Map(), key = i => `${Math.round(at.getX(i) * 3e3)},${Math.round(at.getY(i) * 3e3)},${Math.round(at.getZ(i) * 3e3)}`;
  for (let i = 0; i < at.count; i++) { const q = key(i), s = sums.get(q) ?? V(0, 0, 0); s.x += nn.getX(i); s.y += nn.getY(i); s.z += nn.getZ(i); sums.set(q, s); }
  const out = new Float32Array(at.count * 3); for (let i = 0; i < at.count; i++) sums.get(key(i)).clone().normalize().toArray(out, i * 3); form.setAttribute('aOut', new THREE.BufferAttribute(out, 3));
  const pad = (list, n) => Array.from({ length: n }, (_, i) => new THREE.Vector4(...(list[i] ?? [0, 0, 0, 0]))), four = (f, none) => Array.from({ length: 4 }, (_, i) => (cracks[i] ? f(cracks[i]) : none)), cracks = [];
  for (let i = 0; i < splits; i++) { const a = i ? cracks[0].a + (r() < .5 ? 1 : -1) * between(1, 1.6) : between(0, 6.28), run = V(Math.cos(a), 0, Math.sin(a)), n = V(-run.z, 0, run.x), off = i ? 0 : between(-.2, .2) * wide, mid = i ? run.dot(cracks[0].run.clone().multiplyScalar(between(-.3, .3) * wide).addScaledVector(cracks[0].n, cracks[0].d)) : 0;
    const d = i ? n.dot(cracks[0].run.clone().multiplyScalar(between(-.3, .3) * wide).addScaledVector(cracks[0].n, cracks[0].d)) : off; const c = { a, run, n, d, mid, end: (i ? .75 : between(.5, 1.5)) * wide, parent: i ? 0 : -1, dir: V(0, 1, 0), wide: i ? .7 : 1 }; if (i) c.side = Math.sign(run.dot(cracks[0].n)) || 1; cracks.push(c); }
  const u = { uMossRim: mossy, uBuried: buried, uToSun: sun, uSplits: cracks.length, uSplit: pad(cracks.map(q => [...q.n.toArray(), q.d]), 4), uRun: pad(cracks.map(q => [...q.run.toArray(), q.end]), 4), uSplitDir: four(q => q.dir, V(0, 0, 0)), uSplitMid: four(q => q.mid, 0), uSplitOf: four(q => q.parent, -1), uSplitSide: four(q => q.side ?? 1, 1), uSplitWide: four(q => q.wide * .0155 * Math.sqrt(big), 0),
    uPlane: pad(planes, MOST), uCount: planes.length, uSide: pad([], NOTCH), uShelf: pad([], NOTCH), uLedges: 0, uTone: LOOK.tones.map(lin), uMoss: GREEN.map(lin), uWarm: V(...LOOK.warm), uCool: V(...LOOK.cool), uLip: lin(LOOK.lip),
    uSoft: LOOK.soft / big, uWobble: LOOK.wobble * big * .7, uUneven: LOOK.uneven, uEdge: LOOK.edge * Math.sqrt(big), uMossy: moss, uPatch: LOOK.patch, uPits: LOOK.pits, uDamp: LOOK.damp, uBig: big, uSeed: seed % 97, uFacet: LOOK.facet, uBands: LOOK.bands, uTall: Math.max(high, .1), uStroke: LOOK.stroke, uShine: LOOK.shine, uNear: pad([], NEAR), uNearSize: Array.from({ length: NEAR }, () => V(1, 1, 1)), uNears: 0 };
  const fill = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: Object.fromEntries(Object.entries(u).map(([k, value]) => [k, { value }])),
    vertexShader: `precision highp float; out vec3 vP, vAt; void main() { vP = position; vec4 w = modelMatrix*vec4(position, 1.); vAt = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`, fragmentShader: HEAD + NOISE + LEVEL + FRAGMENT });
  const rim = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.BackSide, uniforms: { uBuried: { value: buried }, uToSun: { value: sun }, uDark: { value: lin(LOOK.tones[0]).multiplyScalar(.8) }, uSunny: { value: lin(LOOK.tones[2]).multiplyScalar(.62) } },
    vertexShader: `precision highp float; in vec3 aOut; uniform vec3 uToSun; out float vSun; out vec3 vAt; void main() { vSun = dot(aOut, uToSun); vec4 w = modelMatrix*vec4(position + aOut*${RIM}, 1.); vAt = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: HEAD + NOISE + LEVEL + `in float vSun; in vec3 vAt; uniform vec3 uDark, uSunny; out vec4 o; void main() { if (uBuried > 0. && vAt.y < level(vAt.xz) + .012) discard; o = vec4(screen(mix(uDark, uSunny, smoothstep(-.1, .45, vSun))), 1.); }` });
  // Its shadow, on level ground. Stones that have sunk have none.
  const shade = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: { uToSun: { value: sun } },
    vertexShader: `precision highp float; uniform vec3 uToSun; void main() { vec4 w = modelMatrix*vec4(position*vec3(.96, .9, .96), 1.); w.xyz -= uToSun*max(w.y, 0.)/uToSun.y; gl_Position = projectionMatrix*viewMatrix*vec4(w.x, 0., w.z, 1.); }`,
    fragmentShader: `precision highp float; out vec4 o; void main() { o = vec4(0., 0., 0., ${SHADE}); }` });
  const parts = { shade: buried > .6 ? [] : [shade], stone: [fill, rim], mark: [new THREE.MeshBasicMaterial()] };
  const group = new THREE.Group(); group.position.set(x, -sunk, z);
  for (const [name, paints] of Object.entries(parts)) for (const paint of paints) { const mesh = new THREE.Mesh(form, paint); mesh.name = name; mesh.frustumCulled = false; group.add(mesh); }
  return group;
}

/** Looks from where the game's camera is, and puts what it sees where it would lie on the ground. x and z are the top left corner. */
const from = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(50), THREE.MathUtils.degToRad(42));
function looking(x, z, wide) {
  const camera = new THREE.OrthographicCamera(), k = 2 / wide;
  camera.projectionMatrix.set(k, -k * from.x / from.y, 0, -k * x - 1, 0, k * from.z / from.y, -k, k * z + 1, -from.x / 40, -from.y / 40, -from.z / 40, (from.x * x + from.z * z) / 40, 0, 0, 0, 1);
  return camera;
}
const show = (scene, name) => scene.traverse(o => { if (o.isMesh) o.visible = o.name === name; });
function painter(size) {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: false, preserveDrawingBuffer: true });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.setSize(size, size, false); renderer.setClearColor(0, 0); renderer.autoClear = false; renderer.clear();
  return renderer;
}
/** How much of a stone's top is green. */
function mossOn(renderer, stone, wide) {
  const scene = new THREE.Scene(), size = 128, gl = renderer.getContext(), seen = new Uint8Array(size * size * 4); scene.add(stone); show(scene, 'stone');
  renderer.clear(); renderer.render(scene, looking(stone.position.x - wide * 1.6, stone.position.z - wide * 1.6, wide * 3.2)); gl.readPixels(0, 0, size, size, gl.RGBA, gl.UNSIGNED_BYTE, seen);
  let all = 0, green = 0; for (let i = 0; i < seen.length; i += 4) if (seen[i + 3]) { all++; if (seen[i + 1] > seen[i] * 1.08) green++; }
  return green / Math.max(1, all);
}
let made = null;
function pattern() {
  if (made) return made;
  const small = painter(128), scene = new THREE.Scene(), most = [];
  layout().forEach((cell, n) => {
    const look = lookOf(cell); let stone, part;
    for (let i = 0; i < 20; i++) { stone = paintSlab({ ...cell, seed: 11 + n * 17, ...look }); part = mossOn(small, stone, cell.wide); if (part <= MOSSY) break; look.moss -= 0.02; look.mossy *= 0.8; }
    stone.children.find(o => o.name === 'mark').material.color.setRGB(Math.round(cell.x / PERIOD * 256) % 256 / 255, Math.round(cell.z / PERIOD * 256) % 256 / 255, Math.round(cell.own * 255) / 255);
    most.push(part); scene.add(stone);
  });
  console.log(`${most.length} stones, moss on at most ${Math.round(Math.max(...most) * 100)}% of one, and on more than 5% of ${most.filter(p => p > 0.05).length}`);
  return (made = scene);
}
/** Draws the pattern with what comes in from its other sides. */
const round = (renderer, scene) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) renderer.render(scene, looking(i * PERIOD, j * PERIOD, PERIOD)); };
export function slabs() {
  const scene = pattern(), renderer = painter(SIZE * 2);
  show(scene, 'shade'); scene.traverse(o => { if (o.name === 'shade') o.material.blending = THREE.NoBlending; }); round(renderer, scene); renderer.clearDepth(); show(scene, 'stone'); round(renderer, scene);
  const small = document.createElement('canvas'), g = small.getContext('2d'); small.width = small.height = SIZE; g.imageSmoothingQuality = 'high'; g.drawImage(renderer.domElement, 0, 0, SIZE, SIZE);
  return small;
}
export function ids() {
  const scene = pattern(), renderer = painter(IDS), gl = renderer.getContext(), seen = new Uint8Array(IDS * IDS * 4); show(scene, 'mark'); round(renderer, scene); gl.readPixels(0, 0, IDS, IDS, gl.RGBA, gl.UNSIGNED_BYTE, seen);
  // Every spot between stones goes to the nearest one, so that its shadow comes and goes with it.
  const pixels = new Uint32Array(seen.buffer); let edge = []; pixels.forEach((p, i) => { if (p) edge.push(i); });
  while (edge.length) { const next = []; for (const i of edge) { const x = i % IDS, y = Math.floor(i / IDS); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = (x + a + IDS) % IDS + (y + b + IDS) % IDS * IDS; if (!pixels[n]) { pixels[n] = pixels[i]; next.push(n); } } } edge = next; }
  const canvas = document.createElement('canvas'), g = canvas.getContext('2d'), out = g.createImageData(canvas.width = IDS, canvas.height = IDS);
  for (let y = 0; y < IDS; y++) out.data.set(seen.subarray((IDS - 1 - y) * IDS * 4, (IDS - y) * IDS * 4), y * IDS * 4);
  g.putImageData(out, 0, 0); return canvas;
}
