// @ts-nocheck
// Paints the market as the game's camera sees it: color, how near each spot is, how high people stand, and where they can walk. bake.cjs saves it.
import { BIGGER, BOUNDS } from './bounds';
globalThis.__size = BIGGER ? 320 : 200; globalThis.__ruin = globalThis.__cliff = true; globalThis.__reach = BIGGER ? 32 : 90; globalThis.__fine = BIGGER ? 4096 : 8192; globalThis.__door = location.search.includes('door');
const { begin, at, un, MID, TOCAM, THREE } = await import('./kit'), ruins = BIGGER ? (await import('./spirit-ruins')).spiritRuins : (await import('./ruins')).ruins, { hurry } = await import('../src/client/view/ahead'), { keepTime } = await import('../src/client/view/sky'), { middleOf } = await import('../src/rules/daytime');
const { view, scene, forest, area, set } = begin(ruins, true), SIN = TOCAM.y, COS = Math.sqrt(1 - SIN * SIN);
keepTime(middleOf('day')); forest.settings.fade = false; if (forest.flapkins) forest.flapkins.group.visible = false; if (area.hole) area.hole.uHole.value.w = 0;
const R = view.renderer; R.setPixelRatio(1);
const target = n => { const t = new THREE.WebGLRenderTarget(n, n, { type: THREE.UnsignedByteType }); t.depthTexture = new THREE.DepthTexture(n, n, THREE.FloatType); return t; };
/** How far behind the first thing in view the next one begins, in tiles: a wall and its stones are less thick. */
const GAP = 1.9; let front = null, deep = null, flat = null, quad = null; const read = new THREE.Scene(), eye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const PX = 72, OVER = 2; let ready = false;
/** One square: its middle [r, s] on the screen in tiles, and its size. s goes up. */
globalThis.shoot = async (r, s, size, tries = 7, px = PX * OVER, cut = false) => {
  const N = Math.round(size * px / 2) * 2, u = -s / SIN, [x, z] = at(r, u), seen = c => { const [a, b] = un(c.x, c.z); return Math.abs(a - r) < size / 2 + 10 && b - u > -size / 2 / SIN - 10 && b - u < size / 2 / SIN + 29; }, /* only what can reach into this square, with all that is up to 15 high */ F = { x, z, tall: size }; for (const c of [...area.cells, ...area.clumps]) c.mesh.visible = seen(c); view.width = view.height = N; Object.assign(view.canvas.style, { width: N + 'px', height: N + 'px' });
  R.setSize(48, 48, false); forest.hurried = true; for (let n = 0; n < tries; n++) { hurry(4000); view.draw(null, 3000 + n * 90, 90, F); await new Promise(f => setTimeout(f, 0)); }
  if (!ready) { set.after?.(view, scene); ready = true; await new Promise(f => setTimeout(f, 2500)); for (let n = 0; n < 4; n++) { hurry(4000); view.draw(null, 5000 + n * 90, 90, F); } }
  if (BIGGER) area.shadesAt(x, z);
  R.setSize(N, N, false);
  if (front && front.width !== N) { for (const t of [front, deep, flat]) t.dispose(); front = null; read.clear(); }
  if (!front) { front = target(N); deep = target(N); flat = new THREE.WebGLRenderTarget(N / 2, N / 2, { type: THREE.FloatType, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { t: { value: null } }, depthTest: false, vertexShader: 'varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'uniform sampler2D t; varying vec2 v; void main() { gl_FragColor = vec4(texture2D(t, v).r, 0., 0., 1.); }' })); read.add(quad); }
  const M = N / 2, out = new Float32Array(M * M * 4), c = view.camera, layer = peel => {
    area.hole.uPeel.value = peel; area.hole.uFront.value = peel ? front.depthTexture : null; for (const c of area.clumps) if (c.big) c.mesh.visible = !peel && seen(c);
    view.draw(null, 9000, 90, F); const color = R.domElement.toDataURL('image/png'), dir = c.getWorldDirection(new THREE.Vector3()), long = c.far - c.near, into = peel ? deep : front; area.hole.uGap.value = GAP / long;
    R.setRenderTarget(into); R.clear(); R.render(scene, c); quad.material.uniforms.t.value = into.depthTexture; R.setRenderTarget(flat); R.render(read, eye); R.readRenderTargetPixels(flat, 0, 0, M, M, out); R.setRenderTarget(null);
    // how far in front of the flat ground each point is, toward the viewer
    const near = new Uint16Array(M * M); for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { const p = new THREE.Vector3((i + .5) / M * 2 - 1, (j + .5) / M * 2 - 1, -1).unproject(c), t = -p.y / dir.y, d = out[(j * M + i) * 4] * long; near[(M - 1 - j) * M + i] = Math.round(Math.max(-19, Math.min(20, t - d)) * 100 + 2000); }
    let b = ''; const bytes = new Uint8Array(near.buffer); for (let i = 0; i < bytes.length; i += 32768) b += String.fromCharCode(...bytes.subarray(i, i + 32768)); return { color, near: btoa(b), M }; };
  const all = (cut ? [0, 1, 2] : [0]).map(layer); area.hole.uPeel.value = 0; return all;
};
// ---- where people can walk: everything of stone between the knees and the shoulders, in small squares ----
globalThis.walks = () => { const E = .1, { r0, u0 } = BOUNDS, NX = Math.round((BOUNDS.r1 - r0) / E), NZ = Math.round((BOUNDS.u1 - u0) / E), P = area.stone.points, { earthFrom, earthTo } = area.stone, h = new Float32Array(NX * NZ), solid = new Uint8Array(NX * NZ), rise = new Float32Array(NX * NZ), cliff = globalThis.__market;
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) h[j * NX + i] = set.high(r0 + (i + .5) * E, u0 + (j + .5) * E);
  for (let i = 0; i < P.length; i += 9) { if (i >= earthFrom && i < earthTo) continue; const q = [0, 3, 6].map(k => [...un(P[i + k] + MID, P[i + k + 2] + MID), P[i + k + 1]]), e = Math.max(...[[0, 1], [0, 2], [1, 2]].map(([a, b]) => Math.hypot(...q[a].map((v, k) => v - q[b][k])))), n = Math.min(90, Math.ceil(e / .08));
    for (let a = 0; a <= n; a++) for (let b = 0; b <= n - a; b++) { const s = a / n, t = b / n, w = 1 - s - t, [r, u, y] = [0, 1, 2].map(k => q[0][k] * w + q[1][k] * s + q[2][k] * t), c = Math.floor((r - r0) / E), d = Math.floor((u - u0) / E); if (c < 0 || d < 0 || c >= NX || d >= NZ) continue; const k = d * NX + c, over = y - h[k]; if (over > .95 && over < 1.45) solid[k] = 1; else if (over > rise[k] && over <= .95) rise[k] = over; } }
  // the nearest large thing of stone toward the viewer, for each spot of the picture: across from r0, and s up from LOW
  const FW = NX, LOW = -40, FH = 1100, front = new Float32Array(FW * FH).fill(-99); for (const [from, to] of area.stone.bigs) for (let i = from; i < to; i += 9) { const q = [0, 3, 6].map(k => { const [r, u] = un(P[i + k] + MID, P[i + k + 2] + MID), y = P[i + k + 1]; return [(r - r0) / E, (y * COS - u * SIN - LOW) / E, u * COS + y * SIN]; }), [a, b, c] = q, wide = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); if (Math.abs(wide) < 1e-6) continue; const lo = k => Math.max(0, Math.ceil(Math.min(a[k], b[k], c[k]) - .5)), hi = (k, m) => Math.min(m - 1, Math.floor(Math.max(a[k], b[k], c[k]) - .5));
    for (let j = lo(1); j <= hi(1, FH); j++) for (let x = lo(0); x <= hi(0, FW); x++) { const s = ((x + .5 - a[0]) * (c[1] - a[1]) - (j + .5 - a[1]) * (c[0] - a[0])) / wide, t = ((b[0] - a[0]) * (j + .5 - a[1]) - (b[1] - a[1]) * (x + .5 - a[0])) / wide; if (s < 0 || t < 0 || s + t > 1) continue; const d = a[2] + s * (b[2] - a[2]) + t * (c[2] - a[2]), k = j * FW + x; if (d > front[k]) front[k] = d; } }
  // people fit through the doorways, whatever a stone of the arch says
  for (const [r, u, a, rad] of set.doors ?? []) for (let d = -.9; d <= .9; d += .05) for (let s = -.36; s <= .36; s += .05) { const i = Math.floor((r + Math.sin(a) * (rad + d) + Math.cos(a) * s - r0) / E), j = Math.floor((u + Math.cos(a) * (rad + d) - Math.sin(a) * s - u0) / E); solid[j * NX + i] = 0; }
  const rock = new Float32Array(NX * NZ), outer = new Float32Array(NX * NZ); for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const r = r0 + (i + .5) * E, u = u0 + (j + .5) * E; outer[j * NX + i] = cliff.outer(r, u); rock[j * NX + i] = Math.max(cliff.inside(r, u), -outer[j * NX + i]); }
  const pack = a => { let b = ''; const y = new Uint8Array(a.buffer); for (let i = 0; i < y.length; i += 32768) b += String.fromCharCode(...y.subarray(i, i + 32768)); return btoa(b); }; return { h: pack(h), solid: pack(solid), rise: pack(rise), rock: pack(rock), outer: pack(outer), front: pack(front), FW, FH, LOW, NX, NZ, r0, u0, E }; };
globalThis.ready = true;
