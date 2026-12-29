// @ts-nocheck
// Makes a small land of its own for one area, draws it with the game's own view, and adds shapes that the game doesn't have yet.
import * as THREE from 'three';
import { Land } from '../src/rules/land';
import { seeded } from '../src/rules/map';
import { noise, chance } from '../src/rules/forest';
import { middleOf } from '../src/rules/daytime';
import { hurry } from '../src/client/view/ahead';
import { keepTime, LAMPLIGHT } from '../src/client/view/sky';
import { View } from '../src/client/view/view';
import { Batch } from '../src/client/view/ink';
import { Sculpt } from '../src/client/view/forest/hollow-things';
import { part, join, bare } from '../src/client/view/shapes';
import { soft, times, toward } from '../src/client/view/soft';
import { Builder, crown } from '../src/client/view/forest/shapes';
import { wideAt } from '../src/client/view/forest/trunks';
import { PeopleView } from '../src/client/view/people';
export { THREE, noise, chance, seeded, Sculpt, LAMPLIGHT, Batch, part, join, bare, soft, times, toward };
export const V = (x, y, z) => new THREE.Vector3(x, y, z), SIZE = +(globalThis.__size ?? 96), MID = SIZE / 2;
const CAM = THREE.MathUtils.degToRad(42);
export const RX = Math.cos(CAM), RZ = -Math.sin(CAM), DX = Math.sin(CAM), DZ = Math.cos(CAM);
/** r: tiles right on the screen from the middle, u: tiles toward the viewer. */
export const at = (r, u) => [MID + r * RX + u * DX, MID + r * RZ + u * DZ];
export const un = (x, z) => { x -= MID; z -= MID; return [x * RX + z * RZ, x * DX + z * DZ]; };
export const TOCAM = V(DX * Math.cos(.698), Math.sin(.698), DZ * Math.cos(.698)), RIGHT = V(RX, 0, RZ), FRONT = V(DX, 0, DZ);
export const SUN = V(-.6, .86, .42).normalize();
export const mat = (p, rot = [0, 0, 0], s = 1) => new THREE.Matrix4().compose(V(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot, 'YXZ')), typeof s === 'number' ? V(s, s, s) : V(...s));
export const smooth = THREE.MathUtils.smoothstep;
/** Tiles to a line through points [r, u]. */
export function lineOf(points) { const c = new THREE.CatmullRomCurve3(points.map(p => V(p[0], 0, p[1]))).getPoints(points.length * 14); return (x, z) => { const [r, u] = un(x, z); let d = 1e9; for (let i = 1; i < c.length; i++) { const a = c[i - 1], b = c[i], dx = b.x - a.x, dz = b.z - a.z, t = Math.min(1, Math.max(0, ((r - a.x) * dx + (u - a.z) * dz) / (dx * dx + dz * dz))); d = Math.min(d, Math.hypot(r - a.x - dx * t, u - a.z - dz * t)); } return d; }; }
/** Patches of a value, for drifts of flowers and spots of sun. */
export const patch = (x, z, wide, salt) => noise(x / wide + 50, z / wide + 50, salt);
/** Places for n things in the picture, at least `apart` from each other and from what is taken [r, u, radius]. */
export function scatter(n, apart, ok, random, area = [16, 14]) { const out = []; for (let i = 0; i < n * 40 && out.length < n; i++) { const r = (random() * 2 - 1) * area[0], u = (random() * 2 - 1) * area[1]; if (ok(r, u) && out.every(o => Math.hypot(o[0] - r, o[1] - u) > apart)) out.push([r, u]); } return out; }

const gone = color => new THREE.Color(color);
/** Tones for the green woods: shade goes toward deep teal and light toward warm cream. */
export const green = (color, light = 1) => { const c = gone(color); return [c.clone().multiplyScalar(.34).lerp(gone(0x16464a), .36).getHex(), c.getHex(), c.clone().multiplyScalar(1.16).lerp(gone(0xfff2c0), .16 * light).getHex()]; };
/** A round part in clean steps, as Sculpt.round makes them, in tones of your own. */
export function round(shape, tones, paint, still = false) {
  const g = part(shape, tones[1]); g.computeBoundingBox(); const { min, max } = g.boundingBox, [d, m, p] = tones.map(gone);
  const s = soft(g, [d.lerp(m, .42).getHex(), m.getHex(), p.lerp(m, .35).getHex()], c => { const k = .86 + .16 * smooth((c.p.y - min.y) / (max.y - min.y), 0, .6); times(c, k, k, k ** .8); paint?.(c); }), pale = s.getAttribute('aPale').array;
  for (let i = 0; i < pale.length && !still; i += 3) pale[i] = Math.min(1.4, pale[i]) + 4; return s;
}
export const ball = (n = 18) => new THREE.SphereGeometry(1, n, Math.round(n * .7));
export const lathe = (points, sides = 48, steps = 0) => new THREE.LatheGeometry(steps ? new THREE.SplineCurve(points.map(p => new THREE.Vector2(...p))).getPoints(steps).map(p => new THREE.Vector2(Math.max(0, p.x), p.y)) : points.map(p => new THREE.Vector2(...p)), sides);
export function tube(points, wide, rows = 24, sides = 14, ridge = null) {
  const c = new THREE.CatmullRomCurve3(points.map(p => V(...p))), f = c.computeFrenetFrames(rows), pos = [], idx = [];
  for (let i = 0; i <= rows; i++) { const p = c.getPointAt(i / rows); for (let j = 0; j < sides; j++) { const a = j / sides * 6.28319, r = wide(i / rows) * (ridge ? ridge(i / rows, a) : 1), q = p.clone().addScaledVector(f.normals[i], Math.cos(a) * r).addScaledVector(f.binormals[i], Math.sin(a) * r); pos.push(q.x, q.y, q.z); } }
  for (let i = 0; i < rows; i++) for (let j = 0; j < sides; j++) { const a = i * sides + j, b = i * sides + (j + 1) % sides; idx.push(a, b, a + sides, a + sides, b, b + sides); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g;
}

/** The scene under construction. */
export class Area {
  things = []; adds = []; lamps = []; scenery = []; people = []; trunks = []; crowns = []; leafy = []; id = 1;
  /** One of the game's own kinds of scenery. */
  wild(kind, r, u, o = {}) { const [x, z] = at(r, u); this.scenery.push({ id: this.id += 7, kind, x, z, radius: .4, size: 1, ...o }); return this; }
  /** Keeps plants off a round spot. */
  solid(r, u, radius) { return this.wild('vine', r, u, { size: radius / .4 }); }
  /** A shape at many places: [r, u, size, turn, y]. */
  many(shape, places, bright = false) { const b = new Batch(Array.isArray(shape) ? join(shape) : shape, bright); b.place(places.map(([r, u, s = 1, turn = 0, y = 0]) => { const [x, z] = at(r, u); return mat([x, y, z], [0, turn, 0], s); })); this.adds.push(b.group); return this; }
  /** Finished batches (from a Sculpt) at many places. */
  batches(list, places) { for (const b of list) { b.place(places.map(([r, u, s = 1, turn = 0, y = 0]) => { const [x, z] = at(r, u); return mat([x, y, z], [0, turn, 0], s); })); this.adds.push(b.group); } return this; }
  person(r, u, o = {}) { this.people.push({ r, u, ...o }); return this; }
  lamp(r, u, y, wide, color) { const [x, z] = at(r, u); this.lamps.push({ x, y, z, wide, color: typeof color === 'string' ? LAMPLIGHT[color] : color }); return this; }
  /** A trunk in the game's bark, `size` times as large as an oak's and `tall` tiles high. cut: it ends there in cut or broken wood. */
  trunk(r, u, size, look, turn = 0, o = {}) { this.trunks.push({ r, u, size, look, turn, ...o }); this.solid(r, u, size * (o.clear ?? .75)); return this; }
}

/** How wide a very large trunk is: long folds, and narrow roots that stand out from it like walls. */
export function bigWide(look, y, a) {
  const q = seeded(500 + look * 31), n = 6 + look % 3, low = Math.max(0, 1 - Math.max(0, y) / 1.15), start = q() * 6; let root = 0;
  for (let i = 0; i < n; i++) { const b = start + (i + (q() - .5) * .5) / n * 6.28319, long = .55 + .55 * q(), w = .15 + .07 * q(), d = Math.atan2(Math.sin(a - b), Math.cos(a - b)); root = Math.max(root, long * Math.exp(-((Math.abs(d) / w) ** 1.7))); }
  return .44 * (1 - .12 * smooth(y, 0, 7)) + .02 * Math.cos(a * 9 + look) + .011 * Math.cos(a * 16 - y * .8) + .02 * Math.cos(a * 4 + look * 2 + y * .3) + .1 * low ** 2.2 + root * low ** 2.6 * .95 + .05 * root * Math.max(0, 1 - y / 3.5);
}
function trunkShape(look, local, dusk, slim) {
  const b = new Builder(), ROWS = 46, SIDES = 168, pos = [], uv = [], idx = [];
  for (let i = 0; i <= ROWS; i++) for (let j = 0; j < SIDES; j++) { const t = i / ROWS, y = -.1 + (local + .1) * t ** 1.7, a = j / SIDES * 6.28319, w = bigWide(look, y, a); pos.push(Math.cos(a) * w, y, Math.sin(a) * w); uv.push(Math.cos(a), Math.sin(a)); }
  for (let i = 0; i < ROWS; i++) for (let j = 0; j < SIDES; j++) { const a = i * SIDES + j, c = i * SIDES + (j + 1) % SIDES; idx.push(a, a + SIDES, c, a + SIDES, c + SIDES, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const none = new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3), 1); g.setAttribute('calm', none); g.setAttribute('sunk', none);
  if (dusk) { const n = pos.length / 3, c = new Float32Array(n * 3); for (let i = 0; i < n; i++) c[i * 3 + 1] = 1; b.dusk({ at: g.getAttribute('position'), normal: g.getAttribute('normal'), around: Float32Array.from(uv), color: c, index: g.index }); } else b.bark(g);
  return b.build();
}
const one = (g, paint, m) => { const mesh = new THREE.InstancedMesh(g, paint, 1); mesh.setMatrixAt(0, m); mesh.frustumCulled = false; mesh.renderOrder = -2; return mesh; };

export function begin(make, play = false) {
  const area = new Area(), set = make(area), { hollow = false, water = () => 9, path = () => 99, stony, flora, sunny, tall = 16.5, focus = [0, 0], casts = [] } = set;
  const all = area.scenery, chunk = (cx, cz) => all.filter(s => Math.floor(s.x / 8) === cx && Math.floor(s.z / 8) === cz);
  const shadeOf = casts.map(([r, u, y, rad]) => { const [x, z] = at(r, u); return [x - SUN.x / SUN.y * y, z - SUN.z / SUN.y * y, rad]; });
  const wild = { path, shore: water, woods: () => 0, scenery: chunk, ...(set.slabs && { stony: (x, z) => Math.min(1, Math.max(0, (1.7 - path(x, z)) / 1.1)), earthen: () => 99 }), ...(hollow && { hollow: () => 1, hollowAt: { x: -400, z: -400 } }), flora: (x, z, roll, layer) => flora?.(...un(x, z), roll, layer, x, z),
    sunny: (x, z, ragged) => { let k = sunny ? sunny(x, z, ragged) : 1; for (const [a, b, r] of shadeOf) k = Math.min(k, Math.max(0, (Math.hypot(x - a, z - b) + ragged - r) / .5 + .5)); return Math.max(0, Math.min(1, k)); } };
  const tiles = Array.from({ length: SIZE * SIZE }, (_, i) => water(i % SIZE + .5, Math.floor(i / SIZE) + .5) < 0 ? 'water' : 'grass');
  const map = { size: SIZE, tiles, scenery: all, spawn: { x: MID, z: MID }, wild }, land = new Land(map);
  const view = new View(document.getElementById('view'), document.getElementById('labels'), land), scene = view.scene, forest = view.forest;
  for (const g of area.adds) scene.add(g);
  for (const t of area.trunks) { const [x, z] = at(t.r, t.u); scene.add(one(trunkShape(t.look, (t.tall ?? 34) / t.size, hollow, t.slim ?? .2), forest.treePaint, mat([x, 0, z], [0, t.turn, 0], t.size))); }
  for (const c of area.crowns) { const [x, z] = at(c.r, c.u); scene.add(one(forest.shapes.oak[c.look % 4], forest.treePaint, mat([x, c.y, z], [0, 0, 0], [c.wide, c.high ?? c.wide, c.wide]))); }
  const grown = new Map(); // treetops of your own: blobs are [right, up, toward the viewer, radius]
  const heaps = {}; let ids = 0; for (const c of area.leafy) { const [x, z] = at(c.r, c.u); if (!grown.has(c.blobs)) { const b = new Builder(); crown(b, c.blobs.map(([r, y, u, w]) => [r * RX + u * DX, y, r * RZ + u * DZ, w]), !!c.opens, c.many ?? 40, c.leaf ?? .42, seeded(c.seed ?? 5), SUN, TOCAM.clone().negate(), undefined, c.shades, c.shades[5]); grown.set(c.blobs, b.build()); } const key = Math.floor(x / 12) + ',' + Math.floor(z / 12); (heaps[c.blobs.id ??= ++ids] ??= new Map()); const heap = heaps[c.blobs.id], k2 = key + ',' + (c.goes !== undefined ? 1 : c.comes !== undefined ? 2 : 0) + ',' + (c.big ? 1 : 0); if (!heap.has(k2)) heap.set(k2, []); heap.get(k2).push(Object.assign(mat([x, c.y ?? 0, z], [0, 0, 0], c.size ?? 1), { t: c.goes ?? c.comes })); }
  area.clumps = []; area.moving = []; for (const [blobs, g] of grown) for (const [key, list] of heaps[blobs.id]) { const mesh = new THREE.InstancedMesh(g, forest.treePaint, list.length); list.forEach((m, i) => mesh.setMatrixAt(i, m)); mesh.frustumCulled = false; mesh.renderOrder = -2; scene.add(mesh); const [x, z] = key.split(',').map(v => (+v + .5) * 12), kind = +key.split(',')[2]; area.clumps.push({ mesh, x, z, kind, big: key.split(',')[3] === '1' }); if (kind) area.moving.push({ mesh, kind, list, done: -1 }); }
  if (!play && area.people.length) { const people = new Map(area.people.map((p, i) => { const [x, z] = at(p.r, p.u); return [i + 1, { id: i + 1, name: '', look: p.look ?? 0, wears: null, ...(p.color && { outfit: p.outfit }), samples: [], shown: { x, z, facing: CAM + (p.turn ?? 0) }, walking: false, pose: null, hand: null, holds: null, drawn: 0, flash: 0, aims: false, shield: null, lantern: !!p.lantern, well: 1 }]; })); view.people.footing = (x, z) => { const y = typeof x === 'object' ? [x.x, x.z] : [x, z]; let b = null, d = 9; for (const p of area.people) { const [a, c] = at(p.r, p.u), e = Math.hypot(a - y[0], c - y[1]); if (e < d) { d = e; b = p; } } return b?.y ?? 0; }; const wide = view.camera.clone(); wide.zoom = .04; wide.updateProjectionMatrix(); wide.updateMatrixWorld(); for (let i = 0; i < 40; i++) view.people.update(people, 0, .03, wide, 1280, 720); // Everyone has to be in sight, or their scarf ends are left lying about.
    view.walkers = area.people.map(p => { const [x, z] = at(p.r, p.u); return { x, z, r: .35, person: true }; }); }
  view.lamps = area.lamps;
  forest.settings.fade = false; if (forest.flapkins) forest.flapkins.group.visible = !hollow;
  return { view, scene, forest, area, set, tall, focus }; }
export async function draw(make, W, H) { const { view, forest, scene, set, tall, focus } = begin(make);
  keepTime(middleOf(globalThis.__night ? 'night' : 'day'));
  const c = view.canvas; Object.assign(c.style, { width: W + 'px', height: H + 'px' }); view.width = W; view.height = H; view.renderer.setPixelRatio(1);
  const [fx, fz] = at(...focus), F = { x: fx, z: fz, tall }; forest.hurried = true;
  view.renderer.setSize(64, 36, false); for (let n = 0; n < 9; n++) { hurry(4000); view.draw(null, 3000 + n * 90, 90, F); await 0; }
  set.after?.(view, scene);
  await new Promise(r => setTimeout(r, 1500)); // the pictures of rocks and stones load by themselves
  view.renderer.setSize(W, H, false); for (let n = 0; n < 2; n++) view.draw(null, 9000 + n * 90, 90, F);
  return c.toDataURL('image/png');
}

/** Soft beams of light that come down with the sun. [r, u, wide, long, strength] */
export function beams(list, color = '#fff0b8') {
  const c = document.createElement('canvas'); c.width = 64; c.height = 256; const g = c.getContext('2d'), a = g.createLinearGradient(0, 0, 0, 256); a.addColorStop(0, 'rgba(255,255,255,.75)'); a.addColorStop(.7, 'rgba(255,255,255,.42)'); a.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = a; g.fillRect(0, 0, 64, 256);
  g.globalCompositeOperation = 'destination-in'; const b = g.createLinearGradient(0, 0, 64, 0); b.addColorStop(0, 'rgba(0,0,0,0)'); b.addColorStop(.3, 'rgba(0,0,0,1)'); b.addColorStop(.7, 'rgba(0,0,0,1)'); b.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = b; g.fillRect(0, 0, 64, 256);
  const map = new THREE.CanvasTexture(c), group = new THREE.Group(), side = V(0, 0, 0).crossVectors(SUN, TOCAM).normalize();
  for (const [r, u, wide, long, k] of list) { const [x, z] = at(r, u), foot = V(x, 0, z), top = foot.clone().addScaledVector(SUN, long), p = []; for (const [e, s] of [[foot, -1], [foot, 1], [top, 1], [top, -1]]) { const q = e.clone().addScaledVector(side, s * wide / 2); p.push(q.x, q.y, q.z); }
    const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); m.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); m.setIndex([0, 1, 2, 0, 2, 3]);
    const mesh = new THREE.Mesh(m, new THREE.MeshBasicMaterial({ map, color, transparent: true, opacity: k, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })); mesh.renderOrder = 5; mesh.frustumCulled = false; group.add(mesh); }
  return group;
}
/** Small floating dots. [r, u, y, size] */
export function motes(list, color = '#fff6d8', opacity = .8, wash = false) {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), a = g.createRadialGradient(32, 32, 0, 32, 32, 32); a.addColorStop(0, 'rgba(255,255,255,1)'); if (wash) { a.addColorStop(0, 'rgba(255,255,255,.8)'); a.addColorStop(.4, 'rgba(255,255,255,.35)'); a.addColorStop(.7, 'rgba(255,255,255,.1)'); } else { a.addColorStop(.3, 'rgba(255,255,255,.9)'); a.addColorStop(.42, 'rgba(255,255,255,.28)'); } a.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = a; g.fillRect(0, 0, 64, 64);
  const map = new THREE.CanvasTexture(c), group = new THREE.Group(), paint = new THREE.SpriteMaterial({ map, color, transparent: true, opacity, depthWrite: false, depthTest: !wash, ...(wash && { blending: THREE.AdditiveBlending }) });
  for (const [r, u, y, s] of list) { const [x, z] = at(r, u), m = new THREE.Sprite(paint); m.position.set(x, y, z); m.scale.setScalar(s); m.renderOrder = 6; group.add(m); }
  return group;
}
