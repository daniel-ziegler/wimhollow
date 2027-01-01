// @ts-nocheck
// Paints every big thing of the areas once, as the camera sees it: a sheet of pictures for each area, how near each point is, and a list of where everything lies on them. ?a=area
import { STYLE } from '../src/client/view/forest/style';
const q = new URLSearchParams(location.search), name = q.get('a');
const { LOOKS } = await import('./looks'), NEW = name === 'blooms', look = LOOKS[NEW ? 'flowers' : name] ?? {};
const deep = (to, from) => { for (const k in from) if (from[k] && typeof from[k] === 'object' && !Array.isArray(from[k])) deep(to[k], from[k]); else to[k] = from[k]; };
deep(STYLE, look.style ?? {}); globalThis.__mossy = look.mossy; globalThis.__painted = look.painted; globalThis.__foot = look.foot; globalThis.__run = look.run;
if (name === 'giants') globalThis.__light = look.light; // the glowing one gets its dark from the game
const K = await import('./kit'), { THREE, V, at, un, MID, Area, trunkShape, one, mat, RX, RZ, DX, DZ, SUN, TOCAM, Batch } = K;
const { AREAS, little, DOME, FLAT, BELL, HAT } = await import('./areas'), { RUINS, OVER } = await import('./with-ruins'), { birchSprites } = await import('./birch');
const { Land } = await import('../src/rules/land'), { View } = await import('../src/client/view/view'), { Builder, crown } = await import('../src/client/view/forest/shapes'), { hurry } = await import('../src/client/view/ahead'), { keepTime } = await import('../src/client/view/sky'), { middleOf } = await import('../src/rules/daytime'), { lightFrom, setLine } = await import('../src/client/view/ink'), { seeded } = K;
const trio = [[0, 0, 1.35, 1], [.85, .4, .75, 2], [-.6, .7, .55, 3]], pair = [[0, 0, 1.15, 2], [-.75, .35, .6, 1]];
const mini = (shape, places = trio) => A => { A.batches(shape, places); return {}; };
const from = (area, anchor, radius) => ({ make: AREAS[area], anchor, radius }), small = (shape, places) => ({ make: mini(shape, places), anchor: [0, 0], radius: 3 });
const smallCaps = [[0xd4587a, 0xf8dccb], [0xa67cce, 0xe9d8fa], [0x54a5a6, 0xd9fbf0], [0xe5a274, 0xf8dccb]];
const SPRITES = {
  giants: { trunk1: from('giants', [-8.2, -4.6], 3.9), trunk2: from('giants', [5.6, -5.4], 4), trunk3: from('giants', [-14.2, 6.4], 4), trunk4: from('giants', [12.8, 6.2], 4), trunk5: from('giants', [-1.8, -13.4], 3.6) },
  birches: birchSprites(),
  flowers: { daisy1: from('flowers', [-6.2, -.8], .3), daisy2: from('flowers', [-8.6, .6], .3), poppy1: from('flowers', [4.8, -3.8], .3), poppy2: from('flowers', [6.6, -2.4], .3), pink1: from('flowers', [-3.4, -4.6], .3), pink2: from('flowers', [-1.8, -2.8], .3), bells1: from('flowers', [-9.6, -5.6], .3), bells2: from('flowers', [.6, -4.6], .3), clock1: from('flowers', [7.6, -5.6], .3), clock2: from('flowers', [3.2, -1.2], .3) },
  brook: {},
  caps: { cap1: from('caps', [-7.4, -3.6], .3), cap2: from('caps', [8.8, -1.2], .3), flat1: from('caps', [3.4, -7.2], .3), flat2: from('caps', [-2.6, -6], .3), bell1: from('caps', [-11.4, -8], .3), bell2: from('caps', [-4.6, -1], .3), hat1: from('caps', [-6.4, -10.6], .3), hat2: from('caps', [.8, -3.6], .3),
    ...Object.fromEntries(smallCaps.map(([c, s], i) => ['little' + (i + 1), small(little(c, s, 20 + i, [DOME(.7), FLAT, BELL.map(([x, y]) => [x * .9, y * .9]), HAT][i], i === 1 || i === 3 ? { spots: 0, wavy: .03 } : { wavy: .03, flat: .14, big: .13, spots: 24 }), i % 2 ? pair : trio)])) },
  glow: { mint1: from('glow', [-9.6, -4.4], .3), mint2: from('glow', [-11.6, -2], .3), blue1: from('glow', [3.4, -5.6], .3), blue2: from('glow', [5.6, -4], .3), violet: from('glow', [-1.6, -4.8], .3),
    ...Object.fromEntries([[0x7ff0d8, BELL], [0x86c8ff, DOME(.6)], [0xb6a0ff, HAT]].map(([c, cap], i) => ['shine' + (i + 1), small(little(c, 0xffffff, 30 + i, cap, { glow: true, spots: 0, stem: 0x8f90d8 }), i === 1 ? pair : trio)])) },
  shelves: { stump1: from('shelves', [-6.8, -4.2], 3.6), stump2: from('shelves', [6.6, -5.2], 4), stump3: from('shelves', [14.2, 1.8], 3), stump4: from('shelves', [-14.8, 1.6], 3.2), stump5: from('shelves', [0, -13.6], 3.6), stump6: from('shelves', [-14.6, -11], 3.4), stump7: from('shelves', [15, -12.6], 3.5), log: { make: AREAS.shelves, anchor: [-3, 10.6], radius: 0, log: true },
    amber: small(little(0xf0a262, 0xfff1dc, 50, HAT, { spots: 0 }), trio), rose: small(little(0xcf6a9c, 0xffe3e4, 51, DOME(.7)), pair) },
  puffs: { cream: from('puffs', [-7.4, -3.4], .3), coral: from('puffs', [-4, -4.6], .3), pink: from('puffs', [4.4, -4], .3), teal: from('puffs', [7.2, -2], .3), parasol: { make: AREAS.puffs, anchor: [0, 0], radius: 0, find: true } },
  crossings: {}, arches: {}, gorges: {},
}[name] ?? Object.fromEntries(Object.entries((await import('./options')).OPTIONS[name]).map(([k, make]) => [k, { make: A => A.many(make(), [[0, 0, 1]]), anchor: [0, 0], radius: 3 }]));
if (name === 'puffs') { delete SPRITES.parasol; const A0 = new Area(); AREAS.puffs(A0); [0xfbeacc, 0xd45a9c, 0x4fb0b8, 0xee7f7c].forEach((c, i) => { SPRITES['wee' + (i + 1)] = small(AREAS.puffs.puff(c, 0xffe9d0, 10 + i, false), i % 2 ? [[0, 0, .5, 1], [.62, .3, .27, 2]] : [[0, 0, .42, 1], [-.55, .3, .24, 2], [.4, .5, .18, 0]]); }); }
if (name === 'gorges') Object.assign(SPRITES, Object.fromEntries(Object.keys(OVER).map(k => [k, { ruin: 0, of: k, over: OVER[k] }]))); else if (name === 'arches') Object.assign(SPRITES, Object.fromEntries(['arch1', 'arch2', 'arch3', 'arch4'].map(k => [k, { ruin: 0, of: k }]))); else if (name === 'crossings') Object.assign(SPRITES, Object.fromEntries(['bridges', 'bridges2', 'step1', 'step2', 'step3', 'step4'].map(k => [k, { ruin: 0, of: k }]))); else if (!NEW) [0, 1].forEach(i => { SPRITES['ruin' + (i + 1)] = { ruin: i }; });

const PX = 72, SS = 2, OUT = 2048, GAP = 3, sprites = {}, cut = [], errors = [];
let view, scene, forest, base;
async function ready() {
  const wild = { path: () => 99, shore: () => 9, woods: () => 0, scenery: () => [], hollow: () => (['caps', 'glow', 'shelves', 'puffs'].includes(name) ? 1 : 0), hollowAt: { x: -400, z: -400 } }, map = { size: K.SIZE, tiles: Array(K.SIZE ** 2).fill('grass'), scenery: [], spawn: { x: MID, z: MID }, wild };
  view = new View(document.getElementById('view'), document.getElementById('labels'), new Land(map)); forest = view.forest; scene = view.scene; keepTime(middleOf('day')); forest.settings.fade = false;
  Object.assign(view.canvas.style, { width: '64px', height: '36px' }); view.width = 64; view.height = 36; view.renderer.setPixelRatio(1); view.renderer.setSize(64, 36, false);
  for (let n = 0; n < 6; n++) { hurry(4000); view.draw(null, 3000 + n * 90, 90, { x: MID, z: MID, tall: 17 }); }
  lightFrom(null); base = [...scene.children]; for (const o of base) o.visible = false; scene.background = null;
}
/** What an area puts at one place, and nothing else. */
class Only extends Area {
  constructor(keep) { super(); this.keep = keep; this.calls = 0; }
  many(s, l, b) { const k = l.filter(([r, u]) => this.keep(r, u, 'many', this.calls)); this.calls++; return k.length ? super.many(s, k, b) : this; }
  batches(s, l) { const n = this.little = (this.little ?? -1) + 1, k = l.filter(([r, u]) => this.keep(r, u, 'batches', n)); return k.length ? super.batches(s, k) : this; }
}
const RTW = 4096, RTH = 4096, dep = () => { const d = new THREE.DepthTexture(RTW, RTH, THREE.FloatType); return d; };
/** The tree without its crown, how deep that is, and for each point of the crown the way to the middle of its leaf, in points of what was drawn. */
function leavesOf(r, group, tops, cam) {
  const read = (type, draw, div = 1) => { const t = new THREE.WebGLRenderTarget(RTW / div, RTH / div, { type, depthTexture: dep(), stencilBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), out = new (type === THREE.FloatType ? Float32Array : Uint8Array)(RTW * RTH * 4 / div / div); r.setRenderTarget(t); r.clear(); draw(); r.readRenderTargetPixels(t, 0, 0, RTW / div, RTH / div, out); r.setRenderTarget(null); return [out, t]; };
  for (const t of tops) t.visible = false;
  const [without, rt] = read(THREE.UnsignedByteType, () => r.render(scene, cam));
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { d: { value: rt.depthTexture } }, vertexShader: 'out vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'precision highp float; uniform sampler2D d; in vec2 v; out vec4 o; void main() { o = vec4(texture(d, v).r); }', depthTest: false })), qs = new THREE.Scene(); quad.frustumCulled = false; qs.add(quad);
  const [behind, rd] = read(THREE.FloatType, () => r.render(qs, new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)), 2); rt.dispose(); rd.dispose();
  const was = group.children.map(o => [o, o.visible]), own = forest.treePaint, paint = own.clone(); for (const o of group.children) o.visible = tops.includes(o);
  const end = s => s.lastIndexOf('}'), v = own.vertexShader, f = own.fragmentShader;
  paint.uniforms = own.uniforms; paint.stencilWrite = false; paint.blending = THREE.NoBlending;
  paint.vertexShader = v.slice(0, end(v)).replace('out vec2 vUv;', 'flat out vec3 vMiddle; out vec2 vUv;') + ` vec4 middle = projectionMatrix*viewMatrix*vec4(at, 1.); vMiddle = vec3((middle.xy*.5 + .5)*${RTW}., aAt.w < .5 ? 1. : 0.); }`;
  paint.fragmentShader = f.slice(0, end(f)).replace('in vec2 vUv;', 'flat in vec3 vMiddle; in vec2 vUv;') + ' if (o.a < .5) discard; o = vec4(vMiddle.xy - gl_FragCoord.xy, vMiddle.z, 1.); }';
  // The birches bring leaves of their own, which know their middles.
  const plain = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, vertexShader: `in vec3 aMiddle; flat out vec3 vMiddle; void main() { vec4 middle = projectionMatrix*modelViewMatrix*vec4(aMiddle, 1.); vMiddle = vec3((middle.xy*.5 + .5)*${RTW}., 1.); gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }`, fragmentShader: 'precision highp float; flat in vec3 vMiddle; out vec4 o; void main() { o = vec4(vMiddle.xy - gl_FragCoord.xy, vMiddle.z, 1.); }' }), had = tops.map(t => t.material);
  for (const t of tops) { t.visible = true; t.material = t.leaves ? plain : paint; }
  const [middles, rm] = read(THREE.FloatType, () => r.render(scene, cam)); rm.dispose();
  tops.forEach((t, i) => { t.material = had[i]; }); for (const [o, seen] of was) o.visible = seen; for (const t of tops) t.visible = true;
  return { without, behind, middles };
}
async function shoot(key, spec) {
  const tops = []; let A, anchor, extra = {}, group = new THREE.Group(), after = null;
  if (spec.ruin !== undefined) {
    A = new Area(); const real = {}; let pieces;
    // Only one of its two pieces: the other is built, but far away.
    const { Piece } = await import('./ruins'), build = Piece.prototype.build; let n = 0; const all = []; Piece.prototype.build = function () { all.push(this); if (n++ !== spec.ruin) { this.at.x += 30; this.r += 60; } else { extra.piece = this; } build.call(this); };
    const set = RUINS[spec.of ?? name](A, () => ({ flora: () => null })); Piece.prototype.build = build; after = set.after; const p = extra.piece; anchor = [p.r, p.u];
    extra.feet = A.scenery.filter(s => s.kind === 'vine').map(s => [s.x - p.at.x, s.z - p.at.z, s.size * .4]).filter(([x, z]) => Math.hypot(x, z) < 12);
  } else {
    anchor = spec.anchor; const [ar, au] = anchor;
    const a = [-9.6, 11.6], b = [3.8, 9.4], line = (r, u) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((r - a[0]) * dx + (u - a[1]) * dy) / (dx * dx + dy * dy))); return Math.hypot(r - a[0] - dx * t, u - a[1] - dy * t); };
    A = new Only(spec.log ? (r, u, how, n) => (how === 'many' ? (r === 0 && u === 0) || line(r, u) < 1.7 : n === 0) : (r, u) => Math.hypot(r - ar, u - au) < spec.radius && !(r === 0 && u === 0 && spec.make !== undefined && ar !== 0));
    spec.make(A); A.trunks = A.trunks.filter(t => !spec.log && Math.hypot(t.r - ar, t.u - au) < .3); A.leafy = A.leafy.filter(t => Math.hypot(t.r - ar, t.u - au) < .3); A.adds = A.adds.filter(g => g.batch || g.leaves); tops.push(...A.adds.filter(g => g.leaves));
  }
  for (const g of A.adds) group.add(g);
  const giant = name === 'giants' && spec.ruin === undefined;
  for (const t of A.trunks) { const [x, z] = at(t.r, t.u); group.add(one(trunkShape(t.look, (t.tall ?? 34) / t.size, name === 'shelves', t.slim ?? .2), forest.treePaint, mat([x, 0, z], [0, t.turn, 0], t.size))); }
  for (const c of A.leafy) { const [x, z] = at(c.r, c.u), b = new Builder(); crown(b, c.blobs.map(([r, y, u, w]) => [r * RX + u * DX, y, r * RZ + u * DZ, w]), false, c.many ?? 40, c.leaf ?? .42, seeded(c.seed ?? 5), SUN, TOCAM.clone().negate(), undefined, c.shades, c.shades[5]); const top = one(b.build(), forest.treePaint, mat([x, 0, z], [0, 0, 0], 1)); tops.push(top); group.add(top); }
  // Whatever is under the ground stays hidden, but the ground itself isn't drawn.
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(90, 90).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ colorWrite: false })); const [ax, az] = at(...anchor); floor.position.set(ax, .005, az); floor.renderOrder = -9; group.add(floor);
  // Under a bridge over the deep river there is none, from a little way into one cliff to a little way into the other. The game's own ground hides the rest.
  if (spec.over) { const [turn, , ...rims] = spec.over, points = rims.flatMap(([from, more], i) => { const s = i ? 1 : -1, p = (x, z) => [x, 0, z], near = z => from + more * z + s * .7, a = p(near(-5), -5), b = p(near(5), 5), c = p(s * 40, 5), d = p(s * 40, -5); return [a, b, c, a, c, d].flat(); });
    floor.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(points, 3)); floor.material.side = THREE.DoubleSide; floor.rotation.y = turn; }
  scene.add(group);
  const wide = giant ? 26 : 22, low = giant ? 4.2 : 7.5, cam = new THREE.OrthographicCamera(-wide / 2, wide / 2, wide - low, -low, 1, 120), DIST = 60; cam.position.set(ax, 0, az).addScaledVector(TOCAM, DIST); cam.lookAt(ax, 0, az); cam.updateMatrixWorld(); cam.updateProjectionMatrix();
  scene.updateMatrixWorld(true); setLine(17 / 1080);
  if (after) { const had = view.earth.length; after(view, scene); for (const m of view.earth.splice(had)) m.visible = false; }
  const { cullBatches } = await import('../src/client/view/ink'); const box = new THREE.OrthographicCamera(-60, 60, 60, -60, 1, 200); box.position.copy(cam.position); box.quaternion.copy(cam.quaternion); box.updateMatrixWorld(); box.updateProjectionMatrix(); cullBatches(scene, box, () => {});
  for (const o of base) o.visible = false;
  // shadows lie on the ground of the game, which shades itself
  group.traverse(o => { if (o.material?.blending === THREE.CustomBlending) o.visible = false; });
  const r = view.renderer, rt = new THREE.WebGLRenderTarget(RTW, RTH, { depthTexture: dep(), stencilBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  r.setClearColor(0, 0); r.setRenderTarget(rt); r.clear(); r.render(scene, cam);
  // depth as a number that can be read
  const rd = new THREE.WebGLRenderTarget(RTW / 2, RTH / 2, { type: THREE.FloatType, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { d: { value: rt.depthTexture } }, vertexShader: 'out vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'precision highp float; uniform sampler2D d; in vec2 v; out vec4 o; void main() { o = vec4(texture(d, v).r); }', depthTest: false })), qs = new THREE.Scene(); quad.frustumCulled = false; qs.add(quad);
  r.setRenderTarget(rd); r.render(qs, new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1));
  const px = new Uint8Array(RTW * RTH * 4), dz = new Float32Array(RTW * RTH / 4 * 4); r.readRenderTargetPixels(rt, 0, 0, RTW, RTH, px); r.readRenderTargetPixels(rd, 0, 0, RTW / 2, RTH / 2, dz); r.setRenderTarget(null); rt.dispose(); rd.dispose();
  const leaves = tops.length ? leavesOf(r, group, tops, cam) : null;
  scene.remove(group);
  let x0 = RTW, x1 = 0, y0 = RTH, y1 = 0; for (let y = 0; y < RTH; y++) for (let x = 0; x < RTW; x++) if (px[(y * RTW + x) * 4 + 3] > 127) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 <= x0) { errors.push(key + ' is empty'); return; }
  const sharp = RTW / wide, k = sharp / PX, w = Math.ceil((x1 - x0 + 1) / k) + 2, h = Math.ceil((y1 - y0 + 1) / k) + 2, col = new Uint8ClampedArray(w * h * 4), W2 = Math.ceil(w / 2), H2 = Math.ceil(h / 2), near = new Float32Array(W2 * H2).fill(NaN);
  const cx = x0 - k, cy = y0 - k; // the lower left corner of the picture, in points of what was drawn
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let R = 0, G = 0, B = 0, a = 0, n = 0; for (let j = Math.floor(cy + y * k); j < cy + (y + 1) * k; j++) for (let i = Math.floor(cx + x * k); i < cx + (x + 1) * k; i++) { n++; if (i < 0 || j < 0 || i >= RTW || j >= RTH) continue; const o = (j * RTW + i) * 4; if (px[o + 3] < 128) continue; R += px[o]; G += px[o + 1]; B += px[o + 2]; a++; } const o = ((h - 1 - y) * w + x) * 4; if (a) { col[o] = R / a; col[o + 1] = G / a; col[o + 2] = B / a; col[o + 3] = a / n * 255; } }
  const UPY = Math.cos(.698132), tan = Math.sin(.698132) / UPY, far = 119; let lo = 9, hi = -9;
  for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) { const i = Math.round(cx + (x + .5) * 2 * k), j = Math.round(cy + (y + .5) * 2 * k); let best = -99; for (const [e, f] of [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2]]) { const a = i + e, b = j + f; if (a < 0 || b < 0 || a >= RTW || b >= RTH || px[(b * RTW + a) * 4 + 3] < 128) continue; const d = 1 + dz[((b >> 1) * RTW / 2 + (a >> 1)) * 4] * far, sy = (b + .5) / sharp - low, plane = DIST - sy * tan; best = Math.max(best, plane - d); } if (best > (spec.over ? -12 : -7)) { near[(H2 - 1 - y) * W2 + x] = best; lo = Math.min(lo, best); hi = Math.max(hi, best); } }
  // Points beside it take the nearest value, so that nothing cuts into its edge.
  for (let pass = 0; pass < 4; pass++) { const was = near.slice(); for (let y = 0; y < H2; y++) for (let x = 0; x < W2; x++) { if (!Number.isNaN(was[y * W2 + x])) continue; let s = 0, n = 0; for (const [e, f] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a = x + e, b = y + f; if (a < 0 || b < 0 || a >= W2 || b >= H2) continue; const v = was[b * W2 + a]; if (!Number.isNaN(v)) { s += v; n++; } } if (n) near[y * W2 + x] = s / n; } }
  // A crown of leaves: the tree without it, and for each point how far it is from the middle of the leaf that is painted there, so that the game can let go of whole leaves.
  let bare, leaf;
  if (leaves) {
    bare = new Uint8ClampedArray(w * h * 4); leaf = new Uint8ClampedArray(w * h * 4); const { without, middles, behind } = leaves;
    const differs = o => px[o + 3] !== without[o + 3] || px[o] !== without[o] || px[o + 1] !== without[o + 1] || px[o + 2] !== without[o + 2];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const to = ((h - 1 - y) * w + x) * 4; let R = 0, G = 0, B = 0, a = 0, n = 0, d = 0;
      for (let j = Math.floor(cy + y * k); j < cy + (y + 1) * k; j++) for (let i = Math.floor(cx + x * k); i < cx + (x + 1) * k; i++) { n++; if (i < 0 || j < 0 || i >= RTW || j >= RTH) continue; const o = (j * RTW + i) * 4; if (differs(o)) d++; if (without[o + 3] < 128) continue; R += without[o]; G += without[o + 1]; B += without[o + 2]; a++; }
      if (a) { bare[to] = R / a; bare[to + 1] = G / a; bare[to + 2] = B / a; bare[to + 3] = a / n * 255; }
      leaf[to + 3] = 255;
      const mx = Math.round(cx + (x + .5) * k), my = Math.round(cy + (y + .5) * k); let found = null, far = 1e9;
      // Red and green: right and down to the middle of the leaf, 128 for none of either, in points of the picture. 0 where no leaf is.
      if (d) for (let j = -6; j <= 6; j++) for (let i = -6; i <= 6; i++) { const e = i * i + j * j; if (e >= far || mx + i < 0 || my + j < 0 || mx + i >= RTW || my + j >= RTH) continue; const o = ((my + j) * RTW + mx + i) * 4; if (middles[o + 3] < .5 || !differs(o)) continue; far = e; found = middles[o + 2] > .5 ? [(middles[o] + i) / k, -(middles[o + 1] + j) / k] : [0, 0]; if (found && !middles[o + 2]) found.core = true; }
      if (found) { leaf[to] = Math.max(1, Math.min(255, 128 + found[0] * 2)); leaf[to + 1] = Math.max(1, Math.min(255, 128 + found[1] * 2)); if (!found.core && leaf[to] === 128 && leaf[to + 1] === 128) leaf[to] = 129; }
      // Blue: how near the bare tree is, like the other picture.
      let best = -99; for (const [e, f] of [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3]]) { const i = mx + e, j = my + f; if (i < 0 || j < 0 || i >= RTW || j >= RTH || without[(j * RTW + i) * 4 + 3] < 128) continue; const sy = (j + .5) / sharp - low; best = Math.max(best, DIST - sy * tan - (1 + behind[((j >> 1) * RTW / 2 + (i >> 1)) * 4] * 119)); }
      leaf[to + 2] = best > -7 ? (best - lo) / Math.max(.01, hi - lo) * 255 : 0;
    }
  }
  const g = new Uint8ClampedArray(W2 * H2 * 4); near.forEach((v, i) => { g[i * 4] = g[i * 4 + 1] = g[i * 4 + 2] = Number.isNaN(v) ? 0 : (v - lo) / Math.max(.01, hi - lo) * 255; g[i * 4 + 3] = 255; });
  const round = v => Math.round(v * 1000) / 1000;
  cut.push({ key, ...(leaves && { bare: new ImageData(bare, w, h), leaf: new ImageData(leaf, w, h) }), w: W2 * 2, h: H2 * 2, col: new ImageData(col, w, h), near: new ImageData(g, W2, H2), info: { frame: [cx / sharp - wide / 2, cy / sharp - low, (cx + W2 * 2 * k) / sharp - wide / 2, (cy + H2 * 2 * k) / sharp - low].map(round), near: [round(lo), round(hi)], ...(extra.feet && { feet: extra.feet.map(f => f.map(v => Math.round(v * 100) / 100)) }) }, off: h - H2 * 2 });
}
try {
  await ready();
  await new Promise(r => setTimeout(r, 1200));
  const only = q.get('only')?.split(',');
  for (const [key, spec] of Object.entries(SPRITES)) { if (only && !only.includes(key)) continue; await shoot(key, spec); console.log('done ' + key); await new Promise(r => setTimeout(r)); }
} catch (e) { errors.push(e.stack); }
cut.sort((a, b) => b.h - a.h); let x = 0, y = 0, row = 0; const spots = [];
for (const c of cut) { if (x + c.w > OUT) { x = 0; y += row + GAP + 1; row = 0; } spots.push([c, x, y]); x += c.w + GAP + 1; row = Math.max(row, c.h); }
const high = Math.ceil((y + row) / 4) * 4, sheet = Object.assign(document.createElement('canvas'), { width: OUT, height: high }), nears = Object.assign(document.createElement('canvas'), { width: OUT / 2, height: high / 2 }), p = sheet.getContext('2d'), n = nears.getContext('2d');
const more = Object.fromEntries((cut.some(c => c.leaf) ? ['bare', 'leaf'] : []).map(k => [k, Object.assign(document.createElement('canvas'), { width: OUT, height: high })]));
for (const [c, x, y] of spots) { for (const k in more) if (c[k]) more[k].getContext('2d').putImageData(c[k], x, y + c.h - c.col.height); p.putImageData(c.col, x, y + c.h - c.col.height); n.putImageData(c.near, x / 2, y / 2); sprites[c.key] = { at: [x, y, c.w, c.h], ...c.info }; }
window.__out = { sheet: sheet.toDataURL('image/png'), near: nears.toDataURL('image/png'), ...Object.fromEntries(Object.entries(more).map(([k, c]) => [k, c.toDataURL('image/png')])), list: { size: [OUT, high], sprites }, errors }; window.ready = true;
