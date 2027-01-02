// @ts-nocheck
// The village to walk in: the same shapes as in the stills, with solid walls, stairs that lead up, and a button for day and night.
globalThis.__size = 144; globalThis.__play = true; globalThis.__lamps = 64;
const phone = matchMedia('(pointer: coarse)').matches, $ = id => document.getElementById(id); globalThis.__fine = phone ? 2048 : 4096;
const says = text => { $('says').textContent = text; }, pause = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 30)));
addEventListener('error', e => says('The village could not be built here: ' + e.message)); addEventListener('unhandledrejection', e => says('The village could not be built here: ' + (e.reason?.message ?? e.reason)));
const RUIN = !!globalThis.__ruin; await pause();
const { begin, at, un, MID, V, TOCAM, RIGHT, THREE } = await import('./kit'), { make } = RUIN ? { make: (await import('./spirit-ruins')).spiritRuins } : { make: (await import('./pair')).temple }, { flow } = await import('./flow'), { hurry } = await import('../src/client/view/ahead'), { keepTime, SKY } = await import('../src/client/view/sky'), { middleOf, ROUND_MS } = await import('../src/rules/daytime'), { outfitOf } = await import('../src/client/view/explorer'), { Input } = await import('../src/client/input');
const { view, scene, forest, area, set } = begin(make, true), { high, ring = [[0, 0], [1, 0]] } = set, HALF = 58;
const floor = (x, z) => high(...un(x, z));

// ---- what stands in the way: everything of stone between the knees and the shoulders, in small squares, and how high the highest thing is over each place ----
let inFront = () => false; const FINE = .1, N = Math.ceil(HALF * 2 / FINE), solid = new Uint8Array(N * N), WIDE = .25, M = Math.ceil(HALF * 2 / WIDE), tops = new Float32Array(M * M), low = new Float32Array(N * N).fill(-1), rise = new Float32Array(RUIN ? N * N : 0);
/** In the ruins people step over and onto whatever is lower than this. */
const STEP = .95, riseAt = (x, z) => rise[Math.floor((x - MID + HALF) / FINE) + Math.floor((z - MID + HALF) / FINE) * N] || 0;
{
  const P = area.stone.points, spot = (x, z) => Math.floor((x + HALF) / FINE) + Math.floor((z + HALF) / FINE) * N;
  const { earthFrom = 0, earthTo = 0 } = area.stone; for (let i = 0; i < P.length; i += 9) { if (i >= earthFrom && i < earthTo) continue; // the ground itself is no wall
    const y0 = Math.min(P[i + 1], P[i + 4], P[i + 7]), y1 = Math.max(P[i + 1], P[i + 4], P[i + 7]), cx = Math.floor(((P[i] + P[i + 3] + P[i + 6]) / 3 + HALF) / WIDE), cz = Math.floor(((P[i + 2] + P[i + 5] + P[i + 8]) / 3 + HALF) / WIDE), c = cx + cz * M;
    if (cx >= 0 && cz >= 0 && cx < M && cz < M && y1 > tops[c]) tops[c] = y1;
    if (y0 > 5.1 || y1 < .3) continue;
    const e = Math.hypot(P[i] - P[i + 3], P[i + 1] - P[i + 4], P[i + 2] - P[i + 5]), f = Math.hypot(P[i] - P[i + 6], P[i + 1] - P[i + 7], P[i + 2] - P[i + 8]), g = Math.hypot(P[i + 3] - P[i + 6], P[i + 4] - P[i + 7], P[i + 5] - P[i + 8]), n = Math.min(80, Math.ceil(Math.max(e, f, g) / .08));
    for (let a = 0; a <= n; a++) for (let b = 0; b <= n - a; b++) { const s = a / n, t = b / n, r = 1 - s - t, x = P[i] * r + P[i + 3] * s + P[i + 6] * t, y = P[i + 1] * r + P[i + 4] * s + P[i + 7] * t, z = P[i + 2] * r + P[i + 5] * s + P[i + 8] * t; if (Math.abs(x) >= HALF || Math.abs(z) >= HALF) continue;
      const k = spot(x, z); if (solid[k]) continue; if (low[k] < 0) low[k] = floor(x + MID, z + MID); const over = y - low[k]; if (RUIN) { if (over > STEP && over < 1.45) solid[k] = 1; else if (over > rise[k] && over <= STEP) rise[k] = over; } else if (over > .4 && over < 1.15) solid[k] = 1; }
  }
  // the nearest large thing of stone toward the viewer, for each spot of the picture
  const CELL = .1, W = 1400, T = 1200, front = new Float32Array(W * T).fill(-1e9), UP = new THREE.Vector3().crossVectors(TOCAM, RIGHT), at2 = (x, y, z) => [x * RIGHT.x + z * RIGHT.z, x * UP.x + y * UP.y + z * UP.z, x * TOCAM.x + y * TOCAM.y + z * TOCAM.z];
  for (const [from, to] of area.stone.bigs) for (let i = from; i < to; i += 9) { const [a, b, c] = [0, 3, 6].map(k => at2(P[i + k], P[i + k + 1], P[i + k + 2])), area2 = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); if (Math.abs(area2) < 1e-6) continue;
    const u = [a[0], b[0], c[0]].map(v => v / CELL + W / 2), v = [a[1], b[1], c[1]].map(v => v / CELL + T / 2);
    for (let q = Math.max(0, Math.ceil(Math.min(...v) - .5)); q <= Math.min(T - 1, Math.floor(Math.max(...v) - .5)); q++) for (let p = Math.max(0, Math.ceil(Math.min(...u) - .5)); p <= Math.min(W - 1, Math.floor(Math.max(...u) - .5)); p++) { const x = (p + .5 - W / 2) * CELL, y = (q + .5 - T / 2) * CELL, s = ((x - a[0]) * (c[1] - a[1]) - (y - a[1]) * (c[0] - a[0])) / area2, t = ((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0])) / area2; if (s < 0 || t < 0 || s + t > 1) continue; const d = a[2] + s * (b[2] - a[2]) + t * (c[2] - a[2]), k = q * W + p; if (d > front[k]) front[k] = d; } }
  inFront = (x, y, z) => { const [a, b, d] = at2(x - MID, y, z - MID), p = Math.floor(a / CELL + W / 2), q = Math.floor(b / CELL + T / 2); return p >= 0 && q >= 0 && p < W && q < T && front[q * W + p] > d + .35; };
  area.stone.points = null;
  // the fountain never opens around someone behind it, or its water would hang in the air
  if (!RUIN) { const [x, z] = at(0, 18.6); for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) if (Math.hypot((i + .5) * WIDE - HALF + MID - x, (j + .5) * WIDE - HALF + MID - z) < 4) tops[i + j * M] = 0; }
}
const BODY = RUIN ? .18 : .24, AROUND = Array.from({ length: 8 }, (_, i) => [Math.cos(i / 8 * 6.2832) * BODY, Math.sin(i / 8 * 6.2832) * BODY]);
const blocked = (x, z) => { const i = Math.floor((x - MID + HALF) / FINE), j = Math.floor((z - MID + HALF) / FINE); return i < 0 || j < 0 || i >= N || j >= N || solid[i + j * N] === 1; };
function free(x, z, from) { const [r, u] = un(x, z); if (Math.abs(r) > 43.5 || u < -38 || u > 37) return false; const h = floor(x, z); if (RUIN ? h - from > .45 || from - h > .9 : Math.abs(h - from) > .3) return false; return !blocked(x, z) && AROUND.every(([a, b]) => !blocked(x + a, z + b) && (RUIN ? floor(x + a, z + b) - h < .75 : Math.abs(floor(x + a, z + b) - h) < .45)); }

// ---- people ----
const CAM = THREE.MathUtils.degToRad(42), person = (id, x, z, facing, outfit) => ({ id, name: '', look: 0, wears: null, outfit, samples: [], shown: { x, z, facing }, walking: false, pose: null, hand: null, holds: null, drawn: 0, flash: 0, aims: false, shield: null, lantern: false, well: 1 });
const people = new Map(), [sx, sz] = at(0, 11.4), me = person(1, sx, sz, CAM + Math.PI, outfitOf(0x4d9a94)); people.set(1, me);
const folk = area.people.map((p, i) => { const [x, z] = at(p.r, p.u), q = person(i + 2, x, z, CAM + (p.turn ?? 0), p.outfit); people.set(q.id, q); return { q, rest: CAM + (p.turn ?? 0) }; });
// a few of them stroll along the ring
const long = [0]; for (let i = 1; i < ring.length; i++) long.push(long[i - 1] + Math.hypot(ring[i][0] - ring[i - 1][0], ring[i][1] - ring[i - 1][1]));
const onRing = (d, off) => { const all = long.at(-1); d = ((d % all) + all) % all; let i = 1; while (long[i] < d) i++; const t = (d - long[i - 1]) / (long[i] - long[i - 1]), a = ring[i - 1], b = ring[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return at(a[0] + (b[0] - a[0]) * t - (b[1] - a[1]) / l * off, a[1] + (b[1] - a[1]) * t + (b[0] - a[0]) / l * off); };
const strolls = [[8, 1, .5, 0xb0605a], [31, -1, -.5, 0x7a6ca8], [55, 1, .1, 0xc79a58], [78, -1, -.2, 0x6f9a86], [103, 1, .6, 0xa8708c], [124, -1, -.6, 0x5f7f9a]].filter(() => !RUIN).map(([d, way, off, color], i) => { const [x, z] = onRing(d, off), q = person(100 + i, x, z, 0, outfitOf(color)); people.set(q.id, q); return { q, d, way, off, speed: 1.25 + i * .07 }; });
let stand = floor(sx, sz); view.people.footing = (x, z) => RUIN ? stand : (typeof x === 'object' ? floor(x.x, x.z) : floor(x, z));
const wide = view.camera.clone(); wide.zoom = .04; wide.updateProjectionMatrix(); wide.updateMatrixWorld();
// behind something small you show as a soft shadow, which is easier to see on pale stone than the game's pale shape
view.people.hidden.uniforms.uColor.value.set(0x26345a);
for (let i = 0; i < 60; i++) view.people.update(people, 1, .03, wide, 1280, 720);

// ---- lights around the lamps ----
const GLOWS = { gold: [1, .72, .36], blue: [.45, .78, 1], violet: [.72, .54, 1] }, halo = { uShow: { value: 0 }, uTile: { value: 60 }, uTime: { value: 0 } };
{
  const p = [], c = [], s = []; for (const [r, u, y, size, name] of area.halos) { const [x, z] = at(r, u + .3); p.push(x, y + .1, z); c.push(...GLOWS[name]); s.push(size * 1.25); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('tint', new THREE.Float32BufferAttribute(c, 3)); g.setAttribute('size', new THREE.Float32BufferAttribute(s, 1));
  const points = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: halo, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, vertexShader: 'attribute vec3 tint; attribute float size; uniform float uTile, uTime; varying vec3 vTint; void main() { vTint = tint; vec3 p = position; ' + (RUIN ? 'float k = position.x*3.7 + position.z*5.3, t = uTime*.5; p += vec3(sin(t + k) + .5*sin(t*2.3 + k*2.), .35*sin(t*1.7 + k*3.), cos(t*.8 + k) + .5*sin(t*1.9 + k))*vec3(.8, 1., .8); vTint *= .35 + .65*smoothstep(-.5, .6, sin(uTime*1.3 + k*7.));' : '') + ' gl_Position = projectionMatrix*viewMatrix*vec4(p, 1.); gl_PointSize = size*uTile; }', fragmentShader: 'uniform float uShow; varying vec3 vTint; void main() { float d = length(gl_PointCoord - .5)*2.; if (d > 1.) discard; float k = 1. - d; gl_FragColor = vec4(vTint*(' + (RUIN ? '(k*k*.55 + smoothstep(.72, .8, k))' : 'k*k*k*.62') + '*uShow), 0.); }' }));
  points.frustumCulled = false; points.renderOrder = 6; scene.add(points);
}

const water = RUIN ? () => {} : flow(scene, 0, 18.6);

// ---- day and night ----
const day = middleOf('day'), night = middleOf('night'), SUNS = 6; let dark = false, change = null;
keepTime(day);
const ICON = { night: '<svg viewBox="-12 -12 24 24" aria-hidden="true"><path d="M3 -9.5A10 10 0 1 0 9.5 4A8 8 0 1 1 3 -9.5Z" fill="#6c78b8"/></svg>', day: '<svg viewBox="-12 -12 24 24" aria-hidden="true"><circle r="5.4" fill="#e9a63c"/><g stroke="#e9a63c" stroke-width="2.2" stroke-linecap="round">' + Array.from({ length: 8 }, (_, i) => { const a = i * Math.PI / 4, c = Math.cos(a), s = Math.sin(a); return `<path d="M${c * 8} ${s * 8}L${c * 10.4} ${s * 10.4}"/>`; }).join('') + '</g></svg>' };
const button = $('time'), label = () => { const to = dark ? 'day' : 'night'; button.innerHTML = ICON[to] + `<span>Switch to ${to}</span>`; };
function toggle() { const from = change ? change.now : dark ? night : day; dark = !dark; let to = dark ? night : day; while (to < from) to += ROUND_MS; change = { from, to, now: from, t: 0, suns: 0 }; label(); }
button.addEventListener('click', () => { toggle(); $('view').focus(); }); label();

// ---- walking ----
const zoom = f => view.zoom(f), input = new Input({ canvas: $('view'), ground: (x, y) => view.ground(x, y, floor(me.shown.x, me.shown.z)), axes: () => view.axes, zoom, press: () => 'walk', second() {}, tap: () => false, hover() {}, key: code => { if (code === 'KeyN') toggle(); if (code === 'Equal') zoom(.85); if (code === 'Minus') zoom(1.18); } });
view.ground = (x, y, h) => { const lift = view.lift; const p = Object.getPrototypeOf(view).ground.call(view, x, y, h); view.lift = lift; return p; };
let fast = false; for (const k of ['keydown', 'keyup']) addEventListener(k, e => { fast = e.shiftKey; });
$('view').addEventListener('pointerdown', () => { focus(); $('view').focus(); });
const turnTo = (q, goal, dt, pace = 12) => { const s = q.shown, d = Math.atan2(Math.sin(goal - s.facing), Math.cos(goal - s.facing)); s.facing += d * Math.min(1, dt * pace); };
let height = floor(sx, sz), hidden = 0, opened = 0, walked = 0; const looks = { x: sx, z: sz, y: height };
/** What of you is hidden: whether something large of stone is in front of enough of you, and whether a treetop is. It opens at half, and closes again only when almost nothing is in front of you. */
let behind = false, under = false;
function covered() { const { x, z } = me.shown, y = stand; let n = 0; for (const up of [.3, .65, 1]) for (const side of [-.16, 0, .16]) if (inFront(x + RIGHT.x * side, y + up, z + RIGHT.z * side)) n++; behind = n >= (behind ? 2 : 5);
  under = area.stone.casters.some(([a, b, c, q]) => { const dx = a + MID - x, dy = b - y - .6, dz = c + MID - z, t = dx * TOCAM.x + dy * TOCAM.y + dz * TOCAM.z; return t > q * .5 && dx * dx + dy * dy + dz * dz - t * t < (under ? q + .1 : q - .15) ** 2; }); return behind || under; }
function walk(dt) {
  const s = me.shown, way = input.direction({ x: s.x, z: s.z, facing: s.facing }); me.walking = false; if (!way) return;
  turnTo(me, Math.atan2(way.dx, way.dz), dt, 16); const far = 4.4 * (fast ? 1.7 : 1) * dt, n = Math.ceil(far / .08), from = Math.atan2(way.dx, way.dz);
  for (let i = 0; i < n; i++) for (const a of [0, .4, -.4, .8, -.8, 1.2, -1.2]) { const l = far / n * Math.max(.35, Math.cos(a)), x = s.x + Math.sin(from + a) * l, z = s.z + Math.cos(from + a) * l; if (free(x, z, floor(s.x, s.z))) { s.x = x; s.z = z; me.walking = true; walked += l; break; } }
}
// plants give way to people, and leaves in front of you open
const { uMe } = forest.paint.values, frame = forest.frame.bind(forest); forest.settings.fade = true; forest.settings.open = 1.7; forest.gap = () => { uMe.value.y = looks.y; return hidden > .5 ? -1 : 9; };
forest.frame = look => frame({ ...look, me: me.shown, people: [...people.values()].map(p => p.shown), walkers: [...people.values()].map(p => ({ x: p.shown.x, z: p.shown.z, r: .35, person: true })) });

let last = performance.now(), slow = 0, count = 0;
const sight = (list, f, across, along) => { for (const { mesh, x, z } of list) { const dx = x - f.x, dz = z - f.z, a = dx * RIGHT.x + dz * RIGHT.z, b = dx * TOCAM.x / .766 + dz * TOCAM.z / .766; mesh.visible = Math.abs(a) < across + 11 && b > -along - 11 && b < along + 20; } };
function step(now, dt) {
  if (globalThis.__drive) globalThis.__drive(now, dt); else walk(dt);
  for (const w of strolls) { const { q } = w, s = q.shown, gap = Math.hypot(s.x - me.shown.x, s.z - me.shown.z); q.walking = gap > 1.3; if (q.walking) { w.d += w.way * w.speed * dt; const [x, z] = onRing(w.d, w.off); turnTo(q, Math.atan2(x - s.x, z - s.z), dt, 8); s.x = x; s.z = z; } else turnTo(q, Math.atan2(me.shown.x - s.x, me.shown.z - s.z), dt, 6); }
  for (const { q, rest } of folk) { const dx = me.shown.x - q.shown.x, dz = me.shown.z - q.shown.z; turnTo(q, Math.hypot(dx, dz) < 2.4 ? Math.atan2(dx, dz) : rest, dt, 5); }
  if (change) { change.t = Math.min(1, change.t + dt / 3.2); const e = change.t * change.t * (3 - 2 * change.t); change.now = change.from + (change.to - change.from) * e; keepTime(change.now % ROUND_MS); }
  height = floor(me.shown.x, me.shown.z); stand += (height + (RUIN ? riseAt(me.shown.x, me.shown.z) : 0) - stand) * Math.min(1, dt * 14); const k = 1 - Math.exp(-dt * 9), kept = Math.hypot(me.shown.x - looks.x, me.shown.z - looks.z) > 9 ? 1 : k; looks.x += (me.shown.x - looks.x) * kept; looks.z += (me.shown.z - looks.z) * kept; looks.y += (height - looks.y) * Math.min(1, dt * 12);
  hidden += ((covered() ? 1 : 0) - hidden) * Math.min(1, dt * 9); opened += ((behind ? 1 : 0) - opened) * Math.min(1, dt * 9); const { x, z } = me.shown;
  area.hole.uHole.value.set(x, looks.y + .5, z, opened < .04 ? 0 : 1.4 * opened);
  const f = { x: looks.x - TOCAM.x / TOCAM.y * (looks.y + .4), z: looks.z - TOCAM.z / TOCAM.y * (looks.y + .4), tall: view.zoomed, ...globalThis.__cam?.(looks) }, near = [...people.values()].map(p => p.shown).sort((a, b) => Math.hypot(a.x - looks.x, a.z - looks.z) - Math.hypot(b.x - looks.x, b.z - looks.z));
  area.hole.uFolk.value.forEach((v, i) => { const p = near[i]; if (p) v.set(p.x, floor(p.x, p.z), p.z); else v.y = -99; });
  sight(area.cells, f, f.tall * innerWidth / innerHeight / 2, f.tall / 2 / TOCAM.y); sight(area.clumps, f, f.tall * innerWidth / innerHeight / 2, f.tall / 2 / TOCAM.y);
  halo.uTime.value = now / 1000; water(now, view.renderer.domElement.height / f.tall); halo.uShow.value = SKY.uDark.value ** 2; halo.uTile.value = view.renderer.domElement.height / f.tall;
  view.people.update(people, 1, Math.min(dt, .1), wide, innerWidth, innerHeight);
  view.draw(null, now, dt * 1000, f);
  if (change) { const due = Math.floor(change.t * SUNS); if (due > change.suns) { change.suns = due; area.sunMoved(); } if (change.t >= 1) { keepTime(dark ? night : day); change = null; } }
}
/** Fewer points on a device that can't keep up. */
function pace(ms) { slow += ms; if (++count < 45) return; const each = slow / count; slow = count = 0; if (each > 24 && view.sharpness > .45) { view.sharpness = Math.max(.45, view.sharpness * (each > 45 ? .66 : .82)); view.resize(); } }
view.lamps = area.lamps; if (forest.flapkins) forest.flapkins.group.visible = true;

// ---- the first pictures, before anyone sees them ----
says(RUIN ? 'Letting the moss grow…' : 'Planting the gardens…'); await pause();
forest.hurried = true; for (let n = 0; n < 8; n++) { hurry(4000); step(3000 + n * 90, .001); await pause(); }
set.after?.(view, scene); forest.hurried = false; step(4000, .001); await pause();
$('wait').classList.add('gone'); button.hidden = false;
const how = $('how'); how.textContent = phone ? 'Hold a finger where you want to go. Pinch to zoom.' : 'Walk with WASD or the arrow keys, or hold the mouse where you want to go. Shift to run, scroll to zoom.'; how.classList.remove('gone');
$('view').focus(); last = performance.now();
// for trying it by script
globalThis.village = { scene, turnTo, V, me, at, un, floor, free, step, people, toggle, view, area, hole: () => opened, tree: () => under, behind: () => behind, set stand(v) { stand = v; }, get walked() { return walked; }, stop: false, covered };
function loop(now) { requestAnimationFrame(loop); if (globalThis.village.stop) { last = now; return; } const ms = Math.max(1, now - last); last = now; step(now, Math.min(ms, 100) / 1000); if (!document.hidden && ms < 400) pace(ms); if (walked > 9) how.classList.add('gone'); }
requestAnimationFrame(loop);
