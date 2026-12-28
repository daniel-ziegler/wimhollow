// The waterfall by the start and its spring: the rocks as the camera sees them, how near each point of them is, and how the water runs over and around them.
import * as THREE from 'three';
import { cut, reach, rockShape, wideOf } from '../../src/client/view/forest/rocks';
import { LOOK_FROM, RIGHT, UP } from '../../src/client/view/ruin/picture';
import { FRAMES, PIECES, REACH, SHARP, SHARP_DEPTH } from '../../src/client/view/waterfall/picture';
import { AROUND_SPRING, FALLS, fallsAt, fromFalls, raised, SPRING, STREAM } from '../../src/rules/waterfall';
import { paintRock, V } from './rock.js';

const TURNED = 0.733; // how far everything here is turned to the camera
/** The lowest ground around a rock, so that none floats over a slope. */
function lowest(x, z, w, d) {
  let low = raised(x, z);
  for (let i = 0; i < 12; i++) low = Math.min(low, raised(x + Math.cos(i * 0.5236) * w * 0.75, z + Math.sin(i * 0.5236) * d * 0.75));
  return low;
}
function build(boulder, n, seed) {
  const { u, v, wide: w, high, deep: d, flat = 0.5, moss, whole, sill } = boulder, { x, z } = fallsAt(u, v), small = w < 0.6;
  const make = (h, y) => {
    const rock = { x, y, z, size: [w, h, d], seed: seed + n * 13, turn: flat >= 1 ? TURNED + ((n % 3) - 1) * 0.1 : 0.6 + n * 1.7, flat, level: !!sill, chips: small ? 5 : 7, ledges: small || whole || moss === false ? 0 : 1, moss: moss === false ? 0 : 0.27 }, shape = cut(rock);
    /** How high its top is over a place in the world, or null beside it. */
    const top = (px, pz) => {
      const a = px - x, b = pz - z; let tall = 9;
      for (const [nx, ny, nz, q] of shape.planes) if (ny > 0.02) tall = Math.min(tall, (q - nx * a - nz * b) / ny);
      for (const [nx, ny, nz, q] of shape.planes) if (ny <= 0.02 && nx * a + ny * tall + nz * b > q) return null;
      return tall < -0.1 ? null : tall - 0.02 * wideOf(rock) + y;
    };
    return { rock, shape, top, sill: !!sill };
  };
  if (!sill) return make(high, lowest(x, z, w, d) - high * 0.1);
  // A stone that water runs over is as high as the water above it. Its foot stays in the ground.
  const at = fallsAt(...sill), goal = raised(at.x, at.z) + 0.015, y = Math.min(lowest(x, z, w, d), goal - 0.5) - 0.12;
  let tall = goal - y, made;
  for (let i = 0; i < 3; i++) { made = make(tall, y); tall *= (goal - y) / (made.top(x, z) - y); }
  return made;
}
/** Where its foot is all around, as how far from its middle. */
function footOf({ rock, shape }) {
  const way = V(0, 0, 0), sharp = 34 / wideOf(rock), sunk = rock.size[1] * 0.1;
  return Array.from({ length: 40 }, (_, i) => {
    const a = i / 40 * 6.2832; let far = 0;
    for (const tilt of [0, 0.12, 0.25]) { way.set(Math.cos(a), tilt, Math.sin(a)).normalize(); const t = reach(shape, way, sharp); if (way.y * t >= sunk - 0.15) far = Math.max(far, Math.hypot(way.x, way.z) * t); }
    return far;
  });
}
let known;
const all = () => known ??= { falls: FALLS.map((b, n) => build(b, n, 495)), spring: AROUND_SPRING.map((b, n) => build(b, n, 708)) };

/** For scripts/rocks/feet.js. */
export const fallsRocks = all;

// ---- water ----
/** The water along STREAM, from the top down. It falls freely where the ground and the stones drop away faster than water does. */
const WIDE = 40, STEP = 0.045, PULL = 12, SOFT = 0.8, RING = [0, 0.05, 0.1, 0.15, 0.2, 0.28, 0.38, 0.5].flatMap(d => Array.from({ length: d ? 12 : 1 }, (_, i) => [i / 12 * 6.283, d]));
let ran;
function run() {
  if (ran) return ran;
  const rocks = [...all().falls, ...all().spring], curve = new THREE.CatmullRomCurve3(STREAM.map(p => V(p[0], p[1], p[2])), false, 'centripetal'), long = curve.getLength(), rows = Math.ceil(long / STEP), line = curve.getSpacedPoints(rows), n = WIDE + 1, none = () => Array(n).fill(0);
  const pos = [], flow = [], more = [], landed = [], hits = [], stones = [], hold = [], ys = Array(n).fill(null), last = Array(n), falls = none(), time = none(), past = none(), fresh = none();
  for (let i = 0; i <= rows; i++) {
    // Where it is wide, its rows turn slowly, so that they never cross in a bend.
    const p = line[i], far = 2 + Math.round(24 * Math.min(1, Math.max(0, (p.y + 6.2) / 1.6))), a = line[Math.max(0, i - far)], b = line[Math.min(rows, i + far)], l = Math.hypot(b.x - a.x, b.y - a.y), nx = -(b.y - a.y) / l, ny = (b.x - a.x) / l;
    for (let j = 0; j < n; j++) {
      const t = (j / WIDE * 2 - 1) * p.z, q = fallsAt(p.x + nx * t, p.y + ny * t), { v } = fromFalls(q.x, q.z), land = raised(q.x, q.z), step = last[j] ? Math.hypot(q.x - last[j].x, q.z - last[j].z) : 0;
      // Up to the crest it follows the ground, which rises there only in the picture.
      const near = rocks.filter(({ rock: r }) => Math.hypot(r.x - q.x, r.z - q.z) < Math.max(r.size[0], r.size[2]) * 1.25), high = 0.06 * Math.min(1, Math.max(0, land - 0.3) * 3) * Math.min(1, Math.max(0, Math.abs(t) / p.z - 0.55) * 4);
      let y = ys[j], floor = land + 0.03 + high, lift = v < -5 ? 1 : 0.15;
      for (const r of near) { const h = r.top(q.x, q.z); if (h !== null && r.sill && (y === null || h < y + 0.45)) { floor = Math.max(floor, h + 0.035); lift = 1.6; } }
      if (y === null) y = floor; else {
        const free = y - falls[j] * step; falls[j] += PULL * step;
        if (free <= floor) {
          const slope = Math.max(0, (y - floor) / Math.max(step, 1e-4));
          if (falls[j] > SOFT && slope < 1.3) { fresh[j] = Math.min(1, falls[j] / (SOFT * 2.5)); if (y > 0.2 && fresh[j] > 0.45 && p.z - Math.abs(t) > 0.16) hits.push({ o: i * n + j, x: q.x, y: floor, z: q.z, hard: fresh[j] }); }
          falls[j] = Math.min(falls[j], Math.min(slope, 1.1)); y = Math.min(floor, y + step * lift);
        } else y = free;
      }
      time[j] += Math.hypot(step, (ys[j] ?? y) - y) / (0.85 + Math.min(2.6, 1.3 * Math.max(0, (ys[j] ?? y) - y) / Math.max(step, 0.01)));
      const foam = fresh[j]; fresh[j] = Math.max(0, fresh[j] - step * 1.9);
      if (y < 0.05 && v > -3) { if (past[j] === 0) landed.push({ x: q.x, y: 0.02, z: q.z, hard: Math.min(1, 0.35 + foam) }); past[j] += step; }
      const drop = ys[j] === null ? 0 : (ys[j] - y) / Math.max(step, 0.01); ys[j] = y; last[j] = q; pos.push(q.x, y, q.z);
      let rocky = 0.6, hit = 0, inside = -1; const down = fallsAt(b.x, b.y), up = fallsAt(a.x, a.y), dl = Math.hypot(down.x - up.x, down.z - up.z) || 1, dx = (down.x - up.x) / dl, dz = (down.z - up.z) / dl;
      rocks.forEach(({ rock: r, top, sill }, which) => {
        if (sill || Math.hypot(r.x - q.x, r.z - q.z) > r.size[0] + 0.75) return;
        for (const [k, d] of RING) {
          if (d >= rocky) continue;
          const h = top(q.x + Math.cos(k) * d, q.z + Math.sin(k) * d);
          if (h !== null && h > y - 0.02) { rocky = d; if (!d) inside = which; const wx = r.x - q.x, wz = r.z - q.z; hit = Math.max(0, (wx * dx + wz * dz) / (Math.hypot(wx, wz) || 1)); }
        }
      });
      hold.push(inside); stones.push(rocky, hit, 0, 0); flow.push(time[j], t, Math.min(1, drop / 2.4), foam * 0.75); more.push(p.z - Math.abs(t), i / rows * long, past[j]);
    }
  }
  // The water parts around every rock and closes again behind it: each strand keeps the same share of the stream, as in a real one.
  const share = hold.map((_, o) => o % n / WIDE * 2 - 1), fixed = hold.map((_, o) => o % n === 0 || o % n === WIDE), mean = line.reduce((sum, p) => sum + p.z, 0) / line.length, shape = rocks.map(() => ({ from: 1e9, to: -1, left: 1e9, right: -1 }));
  hold.forEach((r, o) => { if (r < 0) return; const s = shape[r], i = Math.floor(o / n), j = o % n; s.from = Math.min(s.from, i); s.to = Math.max(s.to, i); s.left = Math.min(s.left, j); s.right = Math.max(s.right, j); });
  hold.forEach((r, o) => { if (r < 0) return; const s = shape[r]; share[o] = s.left < 2 ? -1 : s.right > WIDE - 2 ? 1 : (s.left + s.right) / WIDE - 1; fixed[o] = true; });
  for (let turn = 0; turn < 260; turn++) for (let i = 0; i <= rows; i++) {
    const c = (2 * line[i].z / WIDE / STEP) ** 2;
    for (let j = 1; j < WIDE; j++) { const o = i * n + j; if (fixed[o]) continue; const up = share[i ? o - n : o], down = share[i < rows ? o + n : o]; share[o] += 1.7 * ((share[o - 1] + share[o + 1] + c * (up + down)) / (2 + 2 * c) - share[o]); }
  }
  // Foam trails from both sides of a rock and meets behind it. In between lies sheltered water.
  const step = long / rows;
  for (const s of shape) {
    if (s.to < 0 || s.right - s.left < 3) continue;
    const mid = (s.left + s.right) / 2;
    for (let i = Math.round((s.from + s.to) / 2); i <= rows; i++) {
      const cell = 2 * line[i].z / WIDE, half = (s.right - s.left) / 2 * cell, gone = (i - s.to) * step / (half * 3.1); if (gone > 2) break;
      for (let j = 0; j < n; j++) {
        const o = (i * n + j) * 4, across = Math.abs(j - mid) * cell, rim = half * Math.sqrt(Math.max(0, 1 - Math.max(0, gone))) + 0.03, band = 0.05 + 0.05 * Math.max(0, Math.min(1, gone)), fade = Math.max(0, gone < 0 ? 0.55 : 0.85 - gone * 0.43);
        stones[o + 2] = Math.max(stones[o + 2], fade * Math.exp(-(((across - rim) / band) ** 2)));
        if (gone > 0 && gone < 1) stones[o + 3] = Math.max(stones[o + 3], Math.min(1, Math.max(0, (rim - across) / 0.1)) * (1 - gone * 0.5));
      }
    }
  }
  // How steep it is changes slowly, so that water starts to stretch before an edge.
  const old = flow.slice();
  for (let i = 0; i <= rows; i++) for (let j = 0; j < n; j++) { let sum = 0, weight = 0; for (let k = -7; k <= 9; k++) { const r = i + k; if (r < 0 || r > rows) continue; const w = 10 - Math.abs(k - 1); sum += old[(r * n + j) * 4 + 2] * w; weight += w; } flow[(i * n + j) * 4 + 2] = sum / weight; }
  // Only where it lands on something level does it turn white. Down a slope it just slides on.
  const level = hold.map((_, o) => { let sum = 0; for (let k = 1; k <= 7; k++) sum += flow[Math.min(o + k * n, (rows + 1) * n - n + o % n) * 4 + 2]; const fell = pos[Math.max(o % n, o - 14 * n) * 3 + 1] - pos[o * 3 + 1]; return Math.max(0, 1 - sum / 7 * 2.4) * Math.max(0, Math.min(1, (fell - 0.1) / 0.15)); });
  level.forEach((l, o) => { flow[o * 4 + 3] *= l; });
  // It turns white a little before it lands, and it swells up in front of a rock.
  for (let j = 0; j < n; j++) { let near = 0; for (let i = rows; i >= 0; i--) { const o = i * n + j, was = flow[o * 4 + 3]; near = Math.max(was, near - (i < rows ? Math.hypot(step, pos[o * 3 + 1] - pos[(o + n) * 3 + 1]) : 0) * 3.6); flow[o * 4 + 3] = Math.max(was, near * 0.95); flow[o * 4 + 1] = share[o] * mean; pos[o * 3 + 1] += 0.09 * stones[o * 4 + 1] * Math.exp(-((stones[o * 4] / 0.2) ** 2)); } }
  // Side by side strands move together, so the sheet has no jags.
  const smooth = (list, size, k, times) => { for (let r = 0; r < times; r++) { const was = list.slice(); for (let i = 0; i <= rows; i++) for (let j = 1; j < n - 1; j++) { const o = (i * n + j) * size + k; list[o] = (was[o - size] + was[o] * 2 + was[o + size]) / 4; } } };
  for (const k of [0, 1, 2, 3]) smooth(stones, 4, k, 2); smooth(pos, 3, 1, 2); smooth(flow, 4, 0, 5); smooth(flow, 4, 2, 3); smooth(flow, 4, 3, 2); smooth(more, 3, 2, 3);
  // The calm part needs far fewer rows than the falls.
  const keep = []; for (let i = 0; i <= rows; i++) if (i === rows || i % (line[i].y < -5.6 ? 6 : 2) === 0) keep.push(i);
  return ran = { keep, n, pos, flow, more, stones, landed, hits: hits.filter(h => level[h.o] > 0.55) };
}
const round = (a, k = 100) => a.map(x => Math.round(x * k) / k);
/** All of the water in one file. view/waterfall/water.ts reads it, in the same order. */
export function water() {
  const { keep, n, pos, flow, more, stones, landed, hits } = run(), data = new DataView(new ArrayBuffer(keep.length * n * 20)), { x, z } = fallsAt(0, 0), byte = a => Math.max(0, Math.min(255, Math.round(a * 255)));
  let to = 0; const word = a => { data.setInt16(to, Math.round(Math.max(-32768, Math.min(32767, a))), true); to += 2; }, small = a => data.setUint8(to++, byte(a));
  for (const i of keep) for (let j = 0; j < n; j++) {
    const o = i * n + j;
    word((pos[o * 3] - x) * 1500); word(pos[o * 3 + 1] * 1500); word((pos[o * 3 + 2] - z) * 1500); word(flow[o * 4] * 1000); word(flow[o * 4 + 1] * 10000); word(more[o * 3 + 1] * 1000);
    small(flow[o * 4 + 2]); small(flow[o * 4 + 3]); for (let k = 0; k < 4; k++) small(stones[o * 4 + k]); small(more[o * 3] / 2); small(more[o * 3 + 2] / 2);
  }
  let text = ''; new Uint8Array(data.buffer).forEach(b => { text += String.fromCharCode(b); });
  const spots = list => list.map(l => round([l.x, l.y, l.z, l.hard])), feet = list => list.filter(r => !r.sill && r.rock.y < 0.05).map(r => ({ x: round([r.rock.x])[0], z: round([r.rock.z])[0], foot: round(footOf(r)) }));
  return { rows: keep.length, across: n, sheet: btoa(text), landed: spots(landed), hits: spots(hits.filter((_, i) => i % 3 === 0)), falls: feet(all().falls), spring: feet(all().spring) };
}

// ---- pictures ----
/** Ground and water that hide a part of the rocks. */
function covers() {
  const x0 = Math.floor(fallsAt(0, 0).x / 8) * 8 - 24, z0 = Math.floor(fallsAt(0, 0).z / 8) * 8 - 32, ground = new THREE.PlaneGeometry(56, 56, PIECES * 7, PIECES * 7).rotateX(-Math.PI / 2).translate(x0 + 28, 0, z0 + 28), at = ground.getAttribute('position');
  for (let i = 0; i < at.count; i++) at.setY(i, raised(at.getX(i), at.getZ(i)));
  const { n, pos, more } = run(), sheet = new THREE.BufferGeometry(), index = [], ends = o => more[o * 3 + 2] > 0.16 || more[o * 3] < 0.05;
  for (let o = n; o < pos.length / 3; o++) if (o % n && ![o, o - 1, o - n, o - n - 1].some(ends)) index.push(o, o - 1, o - n, o - 1, o - n - 1, o - n);
  sheet.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); sheet.setIndex(index);
  const unseen = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide });
  const water = new THREE.Mesh(sheet, unseen); water.position.addScaledVector(LOOK_FROM, 0.07);
  return [new THREE.Mesh(ground, unseen), water];
}
function shoot(which, sharp, groups) {
  const { middle, frame: [l, b, r, t] } = FRAMES[which], TWICE = 2, w = Math.round((r - l) * sharp), h = Math.round((t - b) * sharp);
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }), camera = new THREE.OrthographicCamera(l, r, t, b, 0.1, 100), scene = new THREE.Scene();
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.setSize(w * TWICE, h * TWICE, false); renderer.setClearColor(0, 0);
  camera.position.copy(middle).addScaledVector(LOOK_FROM, 40); camera.up.copy(UP); camera.lookAt(middle); scene.add(...groups); renderer.render(scene, camera);
  if (Math.abs(RIGHT.dot(V(1, 0, 0).applyQuaternion(camera.quaternion)) - 1) > 1e-4) throw new Error('The camera is turned');
  const small = document.createElement('canvas'); small.width = w; small.height = h;
  const g = small.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(renderer.domElement, 0, 0, w, h); return small;
}
const paint = which => () => { const rocks = all()[which].map(r => r.rock); return shoot(which, SHARP, [...covers(), ...rocks.map(r => paintRock(r, { rim: 0.0085, beside: rocks.filter(b => b !== r && b.size[0] > 0.3 && Math.hypot(b.x - r.x, b.z - r.z) < 4).sort((a, b) => b.size[1] - a.size[1]) }))]); };
const depth = which => () => {
  const near = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { uFrom: { value: LOOK_FROM }, uMiddle: { value: FRAMES[which].middle } }, side: THREE.DoubleSide,
    vertexShader: 'uniform vec3 uFrom, uMiddle; out float vNear; void main() { vec4 w = modelMatrix*vec4(position, 1.); vNear = dot(w.xyz - uMiddle, uFrom); gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: `precision highp float; in float vNear; out vec4 o; void main() { o = vec4(vec3(vNear/${(REACH * 2).toFixed(1)} + .5), 1.); }` });
  const sharp = shoot(which, SHARP_DEPTH, all()[which].map(({ rock }) => { const mesh = new THREE.Mesh(rockShape({ ...rock, x: 0, z: 0 }, 40), near); mesh.position.set(rock.x, rock.y, rock.z); return mesh; }));
  // Past the edges the nearest rock goes on, so that no edge gets a wrong depth when the picture is squeezed or drawn smaller.
  const g = sharp.getContext('2d'); g.globalCompositeOperation = 'destination-over'; g.imageSmoothingQuality = 'high';
  for (let k = 2; k <= 64; k *= 2) { const less = document.createElement('canvas'); less.width = Math.ceil(sharp.width / k); less.height = Math.ceil(sharp.height / k); const s = less.getContext('2d'); s.drawImage(sharp, 0, 0, less.width, less.height); const image = s.getImageData(0, 0, less.width, less.height); for (let i = 3; i < image.data.length; i += 4) image.data[i] = image.data[i] > 8 ? 255 : 0; s.putImageData(image, 0, 0); g.drawImage(less, 0, 0, sharp.width, sharp.height); }
  g.fillStyle = '#808080'; g.fillRect(0, 0, sharp.width, sharp.height);
  return sharp;
};
export const falls = paint('falls'), spring = paint('spring'), fallsDepth = depth('falls'), springDepth = depth('spring');
