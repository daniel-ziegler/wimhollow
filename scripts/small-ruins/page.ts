// @ts-nocheck
// Paints the small ruins as the game's camera sees them, for paint.mjs: the color, how near every point is, and the stone with its words from close by. Also works out what else the game needs of each: how far the picture reaches, boxes for its shadows and its feet in the ground, and what stops people.
import * as THREE from 'three';
import { SMALL_RUINS } from '../../src/rules/small-ruins';
import { cullBatches, INK_VALUES, lightFrom, setLine } from '../../src/client/view/ink';
import { LOOK_FROM, RIGHT, UP } from '../../src/client/view/ruin/picture';
import { carved } from '../../src/client/view/ruin/carving';
import { letters, longOf } from '../../src/client/view/ruin/letters';
import { Dice } from '../../src/client/view/ruin/breaking';
import { solidOf } from '../../src/client/view/ruin/stones';
import { NEAR } from '../../src/client/view/small-ruins/near';
import { drawn, bloom, grow } from './pieces';
import { cutsOf, SMALL } from './ruins';
import { seeded, V } from './kit';

/** How much stays free above the words on stones with a round top. */
const ROUND = { spool: .16, bridges: .34, shore: .16, foot: .2 };
const SHARP = 190, CLOSE = 560, round2 = v => Math.round(v * 100) / 100;
const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }); renderer.setClearColor(0, 0);
lightFrom(null); INK_VALUES.uMapBox.value.set(0, 0, 0, 0);
const seen = p => [p.dot(RIGHT), p.dot(UP)];
function shoot(scene, [l, b, r, t], sharp, twice = 2) {
  const w = Math.round((r - l) * sharp), h = Math.round((t - b) * sharp), camera = new THREE.OrthographicCamera(l, r, t, b, .1, 80); camera.position.copy(LOOK_FROM).multiplyScalar(40); camera.up.copy(UP); camera.lookAt(0, 0, 0); camera.updateMatrixWorld(); camera.updateProjectionMatrix();
  setLine(1 / 100); renderer.setPixelRatio(1); renderer.setSize(w * twice, h * twice, false); cullBatches(scene, camera, () => {}); renderer.clear(); renderer.render(scene, camera);
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingEnabled = twice > 1; g.imageSmoothingQuality = 'high'; g.drawImage(renderer.domElement, 0, 0, w, h); return c;
}
// Each color is rounded a third of a step later than the last, so that together they are three times as fine.
const nearPaint = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: { uFrom: { value: LOOK_FROM } },
  vertexShader: 'uniform vec3 uFrom; out float vNear; void main() { vec4 w = vec4(position, 1.);\n#ifdef USE_INSTANCING\nw = instanceMatrix*w;\n#endif\nw = modelMatrix*w; vNear = dot(w.xyz, uFrom); gl_Position = projectionMatrix*viewMatrix*w; }',
  fragmentShader: `precision highp float; in float vNear; out vec4 o; void main() { o = vec4(floor((vNear/${(NEAR * 2).toFixed(1)} + .5)*255. + vec3(1., 3., 5.)/6.)/255., 1.); }` });
/** How far each point of the water is from its edge, as light: white from .22 tiles on. Everything else is black. */
const wetPaint = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: { uHigh: { value: 0 } }, vertexShader: nearPaint.vertexShader.replace('uniform vec3 uFrom; out float vNear;', 'out float vNear;').replace('dot(w.xyz, uFrom)', 'w.y'), fragmentShader: 'precision highp float; in float vNear; uniform float uHigh; out vec4 o; void main() { o = vec4(vec3(abs(vNear - uHigh) < .0015 ? 1. : 0.), 1.); }' });
function shores(c, sharp) {
  const g = c.getContext('2d'), { width: w, height: h } = c, image = g.getImageData(0, 0, w, h), d = new Float32Array(w * h), far = .22 * sharp;
  for (let i = 0; i < w * h; i++) d[i] = image.data[i * 4] > 250 ? 1e3 : 0;
  const near = (i, j, n) => { d[i] = Math.min(d[i], d[j] + n); };
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; near(i, i - 1, 1); near(i, i - w, 1); near(i, i - w - 1, 1.41); near(i, i - w + 1, 1.41); }
  for (let y = h - 2; y > 0; y--) for (let x = w - 2; x > 0; x--) { const i = y * w + x; near(i, i + 1, 1); near(i, i + w, 1); near(i, i + w + 1, 1.41); near(i, i + w - 1, 1.41); }
  for (let i = 0; i < w * h; i++) { const t = Math.min(1, Math.max(0, d[i] - 1.5) / far), v = t * t * (3 - 2 * t) * 255; image.data.set([v, v, v, 255], i * 4); } g.putImageData(image, 0, 0); return c;
}
/** Past the edges the nearest stone goes on, so that no edge gets a wrong depth. */
function spread(sharp) {
  const g = sharp.getContext('2d'); g.globalCompositeOperation = 'destination-over';
  for (let k = 2; k <= 64; k *= 2) { const less = document.createElement('canvas'); less.width = Math.ceil(sharp.width / k); less.height = Math.ceil(sharp.height / k); const s = less.getContext('2d'); s.drawImage(sharp, 0, 0, less.width, less.height); const image = s.getImageData(0, 0, less.width, less.height); for (let i = 3; i < image.data.length; i += 4) image.data[i] = image.data[i] > 8 ? 255 : 0; s.putImageData(image, 0, 0); g.drawImage(less, 0, 0, sharp.width, sharp.height); }
  g.fillStyle = '#808080'; g.fillRect(0, 0, sharp.width, sharp.height); return sharp;
}
/** Breaks a text into lines that fill a plate as large as they can. */
function linesOf(text, wide, tall) {
  const words = text.split(' '), most = longOf('M', 10); let best = null;
  for (let long = 60; long < 900; long += 4) { const lines = []; let line = ''; for (const w of words) { const next = line ? `${line} ${w}` : w; if (line && longOf(next, 10) > long) { lines.push(line); line = w; } else line = next; } lines.push(line); const widest = Math.max(...lines.map(l => longOf(l, 10))), size = Math.min(.115, wide / widest * 10, tall / (lines.length * 1.5 - .5)); if (!best || size > best.size + 1e-4) best = { size, lines }; }
  return best;
}
window.paintRuin = id => {
  const s = SMALL[id], { text } = SMALL_RUINS.find(r => r.id === id), pieces = s.make(), tint = s.o.tint ?? [1, 1, 1];
  for (const b of pieces) { b.at.set(b.r * RIGHT.x + b.u * -RIGHT.z, 0, b.r * RIGHT.z + b.u * RIGHT.x); b.build(); }
  const b = pieces[0], k = b.o.size ?? 1, { group, grounds, shade } = drawn(pieces, s.o); for (const m of grounds) m.removeFromParent();
  const extras = new THREE.Group(); for (const p of pieces) { extras.add(cutsOf(p, tint)); if (p.flower) { const A = { adds: [] }; grow(A, p, bloom(0xf07fa8, 0xf6e6a0, 7, .7), p.tops(9, .4, 2, .7), .2, .9); grow(A, p, bloom(0xfaf4e6, 0xf2b63d, 11, .4), p.tops(6, .5, 9, .7), .2, .9); extras.add(...A.adds); } }
  const scene = new THREE.Scene(); scene.add(group, extras); scene.updateMatrixWorld(true); const map = shade(renderer);
  // How far it reaches on the screen.
  const box = [9, 9, -9, -9], reach = p => { const [x, y] = seen(p); box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y); box[2] = Math.max(box[2], x); box[3] = Math.max(box[3], y); }, all = [...b.solids, ...b.stones.filter(q => q.kind === 'floor').map(q => solidOf(q))]; for (const q of all) for (const t of q) for (const p of t.points) reach(b.world(p));
  const frame = [round2(box[0] - .3), round2(box[1] - .15), round2(box[2] + .3), round2(box[3] + .35)], color = shoot(scene, frame, SHARP);
  scene.overrideMaterial = nearPaint; const near = spread(shoot(scene, frame, SHARP / 2, 1)); let water = null;
  const pool = pieces.find(p => p.waters); if (pool) { wetPaint.uniforms.uHigh.value = pool.waters[0].at[1] * (pool.o.size ?? 1); scene.overrideMaterial = wetPaint; water = shores(shoot(scene, frame, SHARP / 3, 1), SHARP / 3); } scene.overrideMaterial = null;
  // The stone that bears the words: the last one of the lake's row, which is the tallest.
  const c = b.cuts.at(-1), gone = c.gone, W = c.w - .1 * k, H = c.h - .1 * k, inner = extras.children[0].children[b.cuts.length - 1], face = c.t * k + .008, top = c.loaf ? c.loaf.y * k - c.loaf.r * k * 1.25 : H - (ROUND[id] ?? .07) * k;
  // Where words were hacked out nothing else is written.
  const low = gone ? (gone.y + gone.h / 2) * k + .02 : -H + .05 * k, fit = linesOf(text, W * 2 - .1 * k, top - low), tall = (fit.lines.length * 1.5 - .5) * fit.size, first = (top + low + tall) / 2 - fit.size, size = fit.size;
  const at0 = new Dice(seeded(5)), page = [-W, -H, W, H], cut = carved(fit.lines.map((l, i) => ({ strokes: letters(l, size, at0), up: first - i * size * 1.5 })), size, page, 1500); let step; do step = cut.next(); while (!step.done);
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(W * 2, H * 2), new THREE.MeshBasicMaterial({ map: step.value, transparent: true, toneMapped: false })); plane.position.z = face / k + .002; plane.scale.setScalar(1 / k); inner.add(plane);
  inner.children[0].visible = false; scene.updateMatrixWorld(true);
  const m = inner.matrixWorld, corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => V(x * c.w / k, y * c.h / k, face / k + .012).applyMatrix4(m)), on = corners.map(seen), wide = [Math.min(...on.map(p => p[0])), Math.min(...on.map(p => p[1])), Math.max(...on.map(p => p[0])), Math.max(...on.map(p => p[1]))].map(round2), read = shoot(scene, wide, CLOSE);
  // Its shadows: a box for every larger stone. Whole numbers, in hundredths of a tile.
  const cm = p => [Math.round(p.x * 100), Math.round(p.y * 100), Math.round(p.z * 100)], shades = b.stones.filter(q => q.kind !== 'floor' && Math.max(q.half.x, q.half.y, q.half.z) > .12).map(q => [-1, 1].flatMap(x => [-1, 1].flatMap(y => [-1, 1].flatMap(z => cm(b.world(V(x * q.half.x * .97, y * q.half.y * .97, z * q.half.z * .97).applyQuaternion(q.turn).add(q.spot)))))));
  const feet = b.o.wet || s.o.high ? [] : b.feet.map(f => [f.min.x, f.min.y, f.min.z, f.max.x, f.max.y, f.max.z].map(v => Math.round(v * 100)));
  // What stops people: circles along every stone that starts below the knees and reaches up to the shins.
  const rounds = []; for (const f of b.solids.map(q => new THREE.Box3().setFromPoints(q.flatMap(t => t.points)))) { if (f.max.y < .27 || f.min.y > .5) continue; const w = f.max.x - f.min.x, d = f.max.z - f.min.z, r = Math.min(.5, Math.max(.16, Math.min(w, d) / 2)), nx = Math.max(1, Math.ceil((w - 2 * r) / (r * 1.1)) + (w - 2 * r > .1 ? 1 : 0)), nz = Math.max(1, Math.ceil((d - 2 * r) / (r * 1.1)) + (d - 2 * r > .1 ? 1 : 0)); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x = nx === 1 ? (f.min.x + f.max.x) / 2 : f.min.x + r + (w - 2 * r) * i / (nx - 1), z = nz === 1 ? (f.min.z + f.max.z) / 2 : f.min.z + r + (d - 2 * r) * j / (nz - 1), p = b.world(V(x, 0, z)); rounds.push([p.x, p.z, r]); } }
  rounds.sort((p, q) => q[2] - p[2]); const kept = []; for (const p of rounds) if (!kept.some(q => Math.hypot(p[0] - q[0], p[1] - q[1]) + p[2] < q[2] + .09)) kept.push(p);
  map.dispose(); const middle = corners.reduce((a, p) => a.add(p), V(0, 0, 0)).multiplyScalar(.25), front = V(0, 0, 1).transformDirection(m), high = Math.max(...corners.map(p => p.y));
  return { color: color.toDataURL('image/webp', .9), near: near.toDataURL('image/webp', 1), read: read.toDataURL('image/webp', .9), water: water?.toDataURL('image/webp', .9), lines: fit.lines, size: round2(size * 100),
    drawing: { frame, turn: round2(b.turn), at: [round2(b.at.x), round2(b.at.z)], mound: b.o.mound ?? .4, seed: b.seed, shades, feet, close: wide, front: corners.map(cm), middle: cm(middle), high: Math.round(high * 100), facing: [round2(front.x), round2(front.z)] }, solids: kept.map(p => p.map(round2)) };
};
window.ready = true;
