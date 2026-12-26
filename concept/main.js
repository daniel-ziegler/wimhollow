import * as THREE from 'three';
import { middleOf } from '../src/rules/daytime';
import { Land } from '../src/rules/land';
import { chance, noise } from '../src/rules/forest';
import { View } from '../src/client/view/view';
import { INK_VALUES } from '../src/client/view/ink';
import { PLANTS } from '../src/client/view/forest/plants';
import { STYLE } from '../src/client/view/forest/style';
import { LOOKS } from './looks.js';
import { HIGH, HIGH_GLSL, makeRock } from './rocks.js';
import { SCENES } from './scenes.js';
import { BLEND, CLEAR, recolor, splash, stream, surface, TIME } from './water.js';
import { bridge, den, log, pads, root } from './props.js';
import { play } from './play.js';

// Without ?scene this is the world to walk in, where the water flows.
const asked = new URLSearchParams(location.search).get('scene'), playing = asked === null, pick = +(asked ?? SCENES.findIndex(s => s.id === 'tumble')), SIZE = 96, C = SCENES[pick].middle ?? 41 + pick * 4.7, A = 42 * Math.PI / 180, R = { x: Math.cos(A), z: -Math.sin(A) }, D = { x: Math.sin(A), z: Math.cos(A) };
/** From tiles across and down the screen to a place in the world, and back. */
const at = (u, v) => ({ x: C + R.x * u + D.x * v, z: C + R.z * u + D.z * v }), un = (x, z) => ({ u: (x - C) * R.x + (z - C) * R.z, v: (x - C) * D.x + (z - C) * D.z });
const noon = middleOf('day'); Date.now = () => noon;
const scene = SCENES[pick], uneven = (x, z, k = .5) => (noise(x * k, z * k, 3) - .5) + (noise(x * k * 2.7, z * k * 2.7, 4) - .5) * .4;
const shore = (x, z) => { const { u, v } = un(x, z); const wet = scene.shore(u, v, uneven(x, z)), beside = running(x, z), k = beside + uneven(x, z, 1.6) * .3; if (k < .5 && ground(x, z) < .012) return Math.min(wet, (k - .5) * 1.6); return beside < .5 ? Math.min(wet, Math.max(.07, beside * 1.1 + uneven(x, z, 2.2) * .22)) : wet; };
/** How far a place is from running water. */
const running = (x, z) => { const { u, v } = un(x, z); let d = 9; for (const { points } of scene.streams) for (let i = 1; i < points.length; i++) { const [a, b, r] = points[i - 1], [c, e, s] = points[i], t = Math.min(1, Math.max(0, ((u - a) * (c - a) + (v - b) * (e - b)) / ((c - a) ** 2 + (e - b) ** 2))); d = Math.min(d, Math.hypot(u - a - (c - a) * t, v - b - (e - b) * t) - r - (s - r) * t); } return d; };
const ground = (x, z) => { const { u, v } = un(x, z); return scene.high(u, v, uneven(x, z, .6)); };

// Thick woods close the world off just outside the picture.
const woods = []; if (playing) for (let i = 0; i < 560; i++) { const u = (chance(i, 1, 31) - .5) * 54, v = (chance(i, 2, 32) - .5) * 58 + 2, far = Math.hypot(u / 13.5, (v - .5) / 11.5); if (far < 1.02 || (v > 2 && v < 18 && Math.abs(u) < 17) || (v > -3 && Math.abs(u) < 15.5 && v < 18) || (running(at(u, v).x, at(u, v).z) < 1.3) || [...scene.trees, ...woods].some(([a, b]) => Math.hypot(a - u, b - v) < 2.5)) continue; woods.push([u, v, .92 + chance(i, 3, 33) * .25]); }
// Low bushes stand along the near side, where trees would hide the pond.
const hedge = playing ? Array.from({ length: 34 }, (_, i) => { const a = (i + (chance(i, 4, 34) - .5) * .7) / 33 * 3.5 - .18, k = 1.08 + chance(i, 5, 35) * .16; return [Math.cos(a) * 13 * k, .5 + Math.sin(a) * 11 * k, .75 + chance(i, 6, 36) * .4]; }) : [];
const grown = [...[...scene.trees, ...woods].map(t => ['oak', ...t]), ...[...scene.bushes, ...hedge].map(t => ['bush', ...t])].map(([kind, u, v, size], i) => ({ id: 5000 + i * 7, kind, ...at(u, v), radius: .4, size }));
const scenery = (cx, cz) => grown.filter(s => Math.floor(s.x / 8) === cx && Math.floor(s.z / 8) === cz);
const tiles = []; for (let z = 0; z < SIZE; z++) for (let x = 0; x < SIZE; x++) tiles.push(shore(x + .5, z + .5) < -.1 ? 'water' : 'grass');
const land = new Land({ size: SIZE, tiles, scenery: grown, spawn: { x: C, z: C }, wild: { path: () => 99, shore, woods: (x, z) => un(x, z).v < -7 ? .7 : .1, scenery } });
const view = new View(document.getElementById('view'), document.getElementById('labels'), land), forest = view.forest;

// ---- the ground gets its height ----
const DOT = 8, N = SIZE * DOT, heights = new Float32Array(N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) heights[j * N + i] = ground((i + .5) / DOT, (j + .5) / DOT);
const tex = new THREE.DataTexture(heights, N, N, THREE.RedFormat, THREE.FloatType); tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true; HIGH.uHigh.value = tex; HIGH.uHighBox.value.set(0, 0, 1 / SIZE, 1 / SIZE);
Object.assign(forest.paint.values, HIGH); if (!forest.paint.values.uToSun) forest.paint.values.uToSun = INK_VALUES.uToSun;
// A slope is lit in clean steps, like everything else.
const SLOPE = `${HIGH_GLSL}
float leaning(vec2 p) { float e = .16; vec3 n = normalize(vec3(high(p - vec2(e, 0.)) - high(p + vec2(e, 0.)), 2.*e, high(p - vec2(0., e)) - high(p + vec2(0., e)))); return dot(n, vec3(-.52, .86, .5)) + (ns(p*2.3) - .5)*.14; }
float steepness(vec2 p) { float e = .1; return length(vec2(high(p - vec2(e, 0.)) - high(p + vec2(e, 0.)), high(p - vec2(0., e)) - high(p + vec2(0., e))))/(2.*e); }
vec3 sloping(vec2 p) { float d = leaning(p); return d < .62 ? vec3(.66, .8, .9) : d < .76 ? vec3(.82, .91, .95) : d > .985 ? vec3(1.08, 1.05, .98) : vec3(1.); }
// A cliff of earth: worn into folds with a lit and a shaded side, dark under the overhanging grass and at its foot.
vec3 cliff(vec3 c, vec2 p, float h) { float e = .12; vec2 up = vec2(high(p + vec2(e, 0.)) - high(p - vec2(e, 0.)), high(p + vec2(0., e)) - high(p - vec2(0., e))); up /= length(up) + 1e-4;
  float x = dot(p, vec2(.743, -.669)), wavy = x + (ns(vec2(x*.9, h*1.6)) - .5)*.8, fine = (ns(vec2(x*5., h*4.)) - .5);
  float fold = ns(vec2(wavy*1.7 + .22, h*.5)) - ns(vec2(wavy*1.7 - .22, h*.5 + .08)), groove = ns(vec2(wavy*3.8 + .22, h*1.1 + 9.)) - ns(vec2(wavy*3.8 - .22, h*1.1 + 9.1)), light = fold*1.15 + groove*.34 + fine*.12;
  vec3 dark = vec3(.56, .55, .68), dim = vec3(.76, .75, .84), warm = vec3(1.2, 1.17, 1.07), bright = vec3(1.44, 1.36, 1.16);
  vec3 tone = light > .29 ? bright : light > .1 ? warm : light > -.1 ? vec3(1.) : light > -.27 ? dim : dark;
  float over_ = high(p + up*.42) - h, foot = h - high(p - up*.42), rag = fine*.16 + (ns(vec2(x*2.3, 4.)) - .5)*.2;
  if (over_ < .42 + rag) tone = min(tone, dim); if (over_ < .25 + rag*.8) tone = dark;
  if (foot < .3 + rag) tone = min(tone, dim*.98); if (foot < .14 + rag*.7) tone = dark*.95;
  return c*tone; }`;
// Bare earth on a steep bank, or bare rock.
const EARTH = scene.earth ? scene.earth.map(c => { const { r, g, b } = new THREE.Color(c); return `vec3(${[r, g, b].map(n => n.toFixed(4))})`; }) : ['vec3(.235, .135, .105)', 'vec3(.29, .175, .125)'];
const { ground: turf, plants } = forest.paint, swap = (m, which, a, b) => { if (!m[which].includes(a)) throw new Error('missing ' + a); m[which] = m[which].replace(a, b); };
swap(turf, 'vertexShader', 'out vec3 vAt;', `out vec3 vAt; ${HIGH_GLSL}`); swap(turf, 'vertexShader', 'vAt = w.xyz;', 'w.y += high(w.xz); vAt = w.xyz;');
swap(turf, 'fragmentShader', 'in vec3 vAt;', `in vec3 vAt; ${SLOPE}`); swap(turf, 'fragmentShader', 'o = shown(inMist(inLight(lit(c, s), k), mist), 1.); }', `float bank = steepness(p) + (ns(p*2.) - .5)*.45 + stroke*.12; vec3 slope = sloping(p);
        if (bank > 1.6) { float layer = vAt.y*4.2 + (ns(q*vec2(1.1, .5)) - .5)*1.6, row = fract(layer) + 2.*step(ns(q*vec2(1.7, 4.)), .82), own = hash(vec2(floor(layer), 3.)); vec3 earth = mix(${EARTH[0]}, ${EARTH[1]}, step(.5, ns(q*vec2(1.4, 2.6) + 7.))); earth = mix(earth, earth*.72, step(row, .16)); earth = mix(earth, earth*.6, step(bank, 1.78)); c = cliff(earth, p, vAt.y); slope = max(slope, vec3(.74, .76, .82)); }
        o = shown(inMist(inLight(lit(c*slope, s), k), mist), 1.); }`);
swap(plants, 'vertexShader', 'in vec4 aPlant;', `in vec4 aPlant; ${SLOPE}`); swap(plants, 'vertexShader', 'int k = int(aPlant.z)/4', 'float base = high(at.xz); at.y = base; int k = int(aPlant.z)/4'); swap(plants, 'vertexShader', 'vPetal = uPetal[k*3 + petal];', 'vPetal = uPetal[k*3 + petal]; if (k == 0) vLeaf *= sloping(at.xz);'); swap(plants, 'vertexShader', 'at.y = .01;', 'at.y = base + .012; w.y = at.y;');
swap(plants, 'vertexShader', 'if (lying) gl_Position.z =', 'if (aPlant.w < .5) gl_Position = vec4(3., 3., 3., 1.); else if (lying) gl_Position.z =');
forest.groundShape = new THREE.PlaneGeometry(8, 8, 72, 72).rotateX(-Math.PI / 2).translate(4, 0, 4);
// The water gets deeper little by little, without lines between its colors. The bank above it shades it, and broad soft shadows drift over it.
swap(turf, 'fragmentShader', 'vec3 water(vec2 p, float w)', `float blend(float a, float b, float v) { ${BLEND} } vec3 water(vec2 p, float w)`);
swap(turf, 'fragmentShader', 'vec3 c = mix(mix(uWater[k + 0], uWater[k + 1], smoothstep(.16 - e, .16 + e, d)), uWater[k + 2], smoothstep(.55 - e, .55 + e, d));', `
        d += (ns(p*.55 + 7.) - .5)*${[.22, .1, .04][CLEAR]}; vec3 c = mix(uWater[k + 0], uWater[k + 1], blend(-.02, .42, d)); c = mix(c, uWater[k + 2], blend(.22, .92, d)); c = mix(c, uWater[k + 2]*vec3(.62, .74, .84), blend(.62, 1.5, d)*${CLEAR === 2 ? .3 : '1.'});
        float cloud = ns(v*vec2(.42, .8) + vec2(uTime*.04, uTime*.02))*.65 + ns(v*vec2(1.1, 2.1) - vec2(uTime*.05, 0.))*.35; c *= ${['1.09 - .24', '1.02 - .05', '1. - .0'][CLEAR]}*blend(.25, .75, cloud);
        float bankAt = texture(uMap, (p + normalize(uUp.xz)*.85 - uMapBox.xy)*uMapBox.zw).a*8. - 4.; c *= mix(vec3(1.), vec3(.66, .76, .86), blend(-.75, .35, bankAt)*smoothstep(-.02, -.3, w));`);
// The light that drifts over the water is only a little paler than the water there, and fades out to all sides.
swap(turf, 'fragmentShader', 'c = mix(c, uWater[k + 3], smoothstep(.735, .765, ns(v*vec2(.9, 7.) + vec2(uTime*.13, uTime*.1)))*smoothstep(.44, .48, rough)*.6);', `
        float gleam = ns(v*vec2(.7, 4.2) + vec2(uTime*.13, uTime*.1))*.75 + ns(v*vec2(1.6, 9.) - vec2(uTime*.09, 0.))*.25; c = mix(c, mix(uWater[k + 0], uWater[k + 3], .25), blend(.56, .96, gleam)*blend(.34, .66, rough)*${[.62, .45, .5][CLEAR]});`);
// Where the shore lies flat in a corner, its line would spread into a white patch, so it is kept as thin as elsewhere.
swap(turf, 'fragmentShader', 'smoothstep(.045, .025, abs(lap))*.85', 'smoothstep(.045, .025, abs(lap)/clamp(length(vec2(dFdx(w), dFdy(w)))/max(length(vec2(length(dFdx(p)), length(dFdy(p))))*.71, 1e-5), .25, 1.))*.85');
const put = forest.put.bind(forest); forest.put = (out, shape, item, tilt) => { put(out, shape, item, tilt); out.elements[13] += ground(item.x, item.z); return out; };

// ---- rocks ----
const LOOK = LOOKS.find(l => l.id === 'calmriver');
// The same stone in other colors: sunlit and pale, and blue-grey.
const TONES = { pale: { tones: [0x645a62, 0x94877f, 0xc4b49c, 0xe0cfae, 0xf0e2c2], moss: .17, damp: .5 }, grey: { tones: [0x434a5c, 0x647080, 0x8f9ba0, 0xb6bdb4, 0xd0d2c4], lip: 0xe8ecdc, moss: .235 } };
if (scene.water) { const w = scene.water, to = forest.paint.values.uWater.value; [w.shallow, w.middle, w.deep, w.glint, w.shoreLine].forEach((c, i) => { const k = new THREE.Color(c); if (to[i].isColor) to[i].copy(k); else to[i].set(k.r, k.g, k.b); }); recolor(w, scene.white); }
const level = scene.level ?? 0;
const extras = new THREE.Group(); view.scene.add(extras);
const lowest = (x, z, w, d) => { let y = 9; for (let i = 0; i < 12; i++) { const a = i * .5236; y = Math.min(y, ground(x + Math.cos(a) * w * .75, z + Math.sin(a) * d * .75)); } return Math.min(y, ground(x, z)); };
const rock = (u, v, w, h, d, more, n) => { const p = at(u, v), base = more.on ?? lowest(p.x, p.z, w, d), wet = base < level + .05 && shore(p.x, p.z) < .3, small = w < .6;
  return makeRock({ ...p, y: base, size: [w, h, d], seed: more.seed ?? 211 + SCENES.indexOf(scene) * 71 + n * 13, look: small ? { ...LOOK, ...TONES[more.tone], ledges: 0, chips: 5 } : { ...LOOK, ...TONES[more.tone], ledges: more.moss === 0 || more.whole ? 0 : LOOK.ledges, sides: 8 }, turn: more.flat >= 1 ? A + (n % 3 - 1) * .1 : .6 + n * 1.7, sunk: more.sink !== undefined ? more.sink * h : more.on !== undefined || more.flat >= 1 ? .02 : h * .1, ...more, wet }); };
const rocks = scene.rocks.map(([u, v, w, h, d, more], n) => { if (!more.sill) return rock(u, v, w, h, d, more, n);
  // A stone that water runs over is as high as the water above it. Its foot stays in the ground.
  const p = at(...more.sill), mid = at(u, v), goal = ground(p.x, p.z) + .015, on = Math.min(lowest(mid.x, mid.z, w, d), goal - .5) - .12; let r, tall = goal - on;
  for (let k = 0; k < 3; k++) { r = rock(u, v, w, tall, d, { ...more, level: true, on }, n); tall *= (goal - on) / (r.top(mid.x, mid.z) - on); } return r; });
scene.pebbles.forEach(([u, v], n) => { const s = .17 + .13 * chance(n, 3, 17); rocks.push(rock(u, v, s * 1.2, s, s, {}, 60 + n)); });
for (const r of rocks) { extras.add(r.group); r.near(rocks.filter(b => b !== r && b.o.size[0] > .3 && Math.hypot(b.o.x - r.o.x, b.o.z - r.o.z) < 4).sort((a, b) => b.o.size[1] - a.o.size[1])); }

// ---- water ----
const landed = [], hits = [], runs = scene.streams.map(s => { const run = stream({ at, un: (x, z) => { const { u, v } = un(x, z); return [u, v]; }, ground, rocks, pull: scene.pull, start: 0, ...s }); landed.push(...run.landed); if (!s.quiet) hits.push(...run.hits); extras.add(run.mesh); return run; });
extras.add(surface({ middle: at(0, 0), rocks: rocks.filter(r => !r.o.sill), landed: [...landed, ...(scene.wells ?? []).map(([u, v]) => ({ ...at(u, v), hard: .6 }))], level, foam: scene.wells ? 0 : 1 }), splash({ landed, hits, away: D }));

// ---- wood ----
if (scene.bridge) { const { from, to, ...more } = scene.bridge; extras.add(bridge({ ...more, from: at(...from), to: at(...to) })); }
for (const [a, b, r, more] of scene.logs ?? []) { const p = at(a[0], a[1]), q = at(b[0], b[1]); extras.add(log([p.x, a[2], p.z], [q.x, b[2], q.z], r, more)); }

for (const { from, r, color } of scene.roots ?? []) extras.add(root(from.map(([u, v, y]) => { const p = at(u, v); return [p.x, y ?? ground(p.x, p.z) + r * .3, p.z]; }), r, color));
for (const [u, v, y, wide, tall] of scene.dens ?? []) extras.add(den(at(u, v), y, wide, tall, Math.atan2(D.x, D.z)));

// ---- plants ----
const spots = rocks.flatMap(r => r.spots), me = at(...scene.me), kinds = Object.fromEntries(PLANTS.map((k, i) => [k, i]));
forest.placedIn = (cx, cz) => spots.filter(({ x, z }) => x > cx * 8 - 3 && z > cz * 8 - 3 && x < cx * 8 + 11 && z < cz * 8 + 11);
const plant = forest.plant.bind(forest), steep = (x, z) => Math.hypot(ground(x + .15, z) - ground(x - .15, z), ground(x, z + .15) - ground(x, z - .15)) / .3;
forest.plant = chunk => { plant(chunk); const { data } = chunk.bed, free = [];
  const bare = (u, v) => (scene.roots ?? []).some(({ from, r }) => from.some(([a, b], i) => { if (!i) return false; const [c, e] = from[i - 1], t = Math.min(1, Math.max(0, ((u - c) * (a - c) + (v - e) * (b - e)) / ((a - c) ** 2 + (b - e) ** 2))); return Math.hypot(u - c - (a - c) * t, v - e - (b - e) * t) < r + .16; }));
  for (let i = 0; i < data.length; i += 4) { const kind = data[i + 2] >> 2, x = (chunk.cx + data[i] / 65535) * 8, z = (chunk.cz + data[i + 1] / 65535) * 8, { u, v } = un(x, z), name = PLANTS[kind], body = Math.hypot(x - me.x, z - me.z);
    if (running(x, z) < .12 || bare(u, v) || steep(x, z) > 1.35 || name === 'boulder' || name === 'pad' || name === 'lily') { data[i + 3] = 0; free.push(i); continue; }
    data[i + 3] = Math.max(1, data[i + 3]);
    // Few flowers, in small drifts away from the falls, so that the water stands clear.
    const drift = noise(x * .35, z * .35, 77) > .6 && name !== 'lupin' && name !== 'foxglove' && shore(x, z) > 1.3 && body > 1.7 && v > -1.5 && v < 11;
    if (kind && (name === 'reed' || name === 'fern' || name === 'broad' ? true : !drift)) data[i + 2] = 0; if (!(data[i + 2] >> 2)) free.push(i); }
  scene.plants.forEach(([name, u, v, color = 0], n) => { if (name === 'pad') return; const p = at(u, v); if (Math.floor(p.x / 8) !== chunk.cx || Math.floor(p.z / 8) !== chunk.cz) return; const i = free.splice(Math.floor(free.length / 2), 1)[0]; if (i === undefined) return; data.set([(p.x / 8 - chunk.cx) * 65535, (p.z / 8 - chunk.cz) * 65535, kinds[name] * 4 + color, 9000 + chance(n, 5, 6) * 50000], i); }); };
forest.furnished();
extras.add(pads(scene.plants.filter(p => p[0] === 'pad').map(([, u, v], i) => ({ ...at(u, v), wide: .29 + .11 * chance(i, 2, 9), turn: chance(i, 3, 9) * 6.28, own: chance(i, 4, 9) })), level));

const walking = playing && play({ view, forest, land, scene, at, un, ground, running, steep, rocks, SIZE, me: at(...scene.begin) });
if (!walking) {
const body = { ...me, facing: Math.atan2(D.x * Math.cos(scene.turn) + R.x * Math.sin(scene.turn), D.z * Math.cos(scene.turn) + R.z * Math.sin(scene.turn)) }, player = { id: 1, name: '', look: 0, samples: [], shown: body, walking: false, pose: null, holds: null, drawn: 0, flash: 0 }, game = { me: player, you: 1, people: new Map([[1, player]]), land };
if (scene.up) view.people.wading = () => -scene.up / .24;
window.__pond = { scene, view, shoot(u, v, tall, t) { if (t) TIME.value = t; const [a, b, c] = scene.view, p = at(u ?? a, v ?? b); tall ??= c; for (let k = 0; k < 3; k++) { view.focus.set(p.x, 0, p.z); view.look = { ...p, wide: 1, deep: (tall - .6) / view.land.lookFrom.y }; view.easing = null; view.tall = tall; view.draw(game, 1000 + k * 16, 16); } } };
}
