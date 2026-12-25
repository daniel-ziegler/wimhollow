import * as THREE from 'three';
import { middleOf } from '../src/rules/daytime';
import { Land } from '../src/rules/land';
import { chance, noise } from '../src/rules/forest';
import { View } from '../src/client/view/view';
import { STYLE } from '../src/client/view/forest/style';
import { LOOKS } from './looks.js';
import { makeRock } from './rocks.js';

const SIZE = 96, C = 48, A = 42 * Math.PI / 180, R = { x: Math.cos(A), z: -Math.sin(A) }, D = { x: Math.sin(A), z: Math.cos(A) };
/** From tiles across and down the screen to a place in the world, and back. */
const at = (u, v) => ({ x: C + R.x * u + D.x * v, z: C + R.z * u + D.z * v }), un = (x, z) => ({ u: (x - C) * R.x + (z - C) * R.z, v: (x - C) * D.x + (z - C) * D.z });
const pond = (x, z) => { const { u, v } = un(x, z), k = Math.hypot((u - 6.2) / 5.4, (v - 5.0) / 3.1); return (k - 1) * 3 + (noise(x * .55, z * .55, 3) - .5) * 1.1; };
const path = (x, z) => { const { u, v } = un(x, z); return Math.abs(u + 4.6 - Math.sin(v * .28 + .6) * 1.1 - (noise(v * .3, .5, 8) - .5)) * 1.05; };
const woods = (x, z) => un(x, z).v < -8 ? .8 : .12;
const scenery = (cx, cz) => { const found = []; for (let s = 0; s < 4; s++) { const x = (cx * 2 + s % 2 + .2 + .6 * chance(cx, cz, 31 + s)) * 4, z = (cz * 2 + (s >> 1) + .2 + .6 * chance(cx, cz, 61 + s)) * 4, { v } = un(x, z), id = (cz * 40 + cx) * 8 + s + 1000, scale = chance(cx, cz, 91 + s); if (path(x, z) < 2 || pond(x, z) < 2) continue; if (v < -11) found.push({ id, kind: 'oak', x, z, radius: .35, size: .8 + scale * .4 }); else if (v < -7.2 && scale > .35) found.push({ id, kind: 'bush', x, z, radius: .45, size: .7 + scale * .4 }); } return found; };
const tiles = []; for (let z = 0; z < SIZE; z++) for (let x = 0; x < SIZE; x++) tiles.push(pond(x + .5, z + .5) < -.1 ? 'water' : 'grass');
const all = []; for (let cz = 0; cz < 12; cz++) for (let cx = 0; cx < 12; cx++) all.push(...scenery(cx, cz));
// The middle of the day, whatever the time is.
const noon = middleOf('day'); Date.now = () => noon;
// The path's own painted pebbles would look like stones to pick up.
STYLE.pebble = STYLE.path; STYLE.pebbleDark = STYLE.pathDark;
const land = new Land({ size: SIZE, tiles, scenery: all, spawn: { x: C, z: C }, wild: { path, shore: pond, woods, scenery } });
const view = new View(document.getElementById('view'), document.getElementById('labels'), land);

/** Where everything lies: across, down, half its width, its height, half its depth. Small ones are those that people pick up. */
const SPOTS = [
  ['boulder', 1.75, -2.5, 1.95, 2.1, 1.55, { flat: .7 }], ['boulder', 4.45, -1.6, 1.4, 1.2, 1.15, { flat: 1.1 }], ['boulder', 4.0, -4.3, 1.3, 1.85, 1.15, {}],
  ['rock', -.95, -.75, .78, .72, .66, {}], ['rock', 3.0, .1, .62, .5, .52, {}], ['rock', -1.35, -2.75, .7, .85, .6, {}], ['rock', 5.6, 3.6, .95, .75, .8, { wet: true }], ['rock', 1.0, 2.6, .55, .42, .46, {}],
  ['rock', .1, .3, .36, .33, .32, {}], ['rock', 6.4, -.6, .46, .4, .42, {}], ['rock', 2.75, 3.7, .34, .27, .3, { wet: true }], ['rock', 3.85, .5, .3, .25, .3, {}],
  ['small', -3.05, .15, .25, .2, .21, {}], ['small', -2.55, .6, .19, .16, .17, {}], ['small', -3.0, .95, .16, .13, .14, {}], ['small', -2.2, 1.75, .27, .21, .22, {}], ['small', -1.75, 2.25, .18, .16, .16, {}], ['small', -4.9, 2.3, .24, .19, .2, {}], ['small', -.55, 1.55, .22, .18, .19, {}],
];
let rocks = [], placed = [], shown = null;
const extras = new THREE.Group(); view.scene.add(extras);
view.forest.placedIn = (cx, cz) => placed.filter(({ x, z }) => x > cx * 8 - 3 && z > cz * 8 - 3 && x < cx * 8 + 11 && z < cz * 8 + 11);
// Few flowers, so that the rocks stand clear, and some ferns and broad leaves beside them.
const plant = view.forest.plant.bind(view.forest);
view.forest.plant = chunk => { plant(chunk); const { data } = chunk.bed;
  for (let i = 0; i < data.length; i += 4) { const kind = data[i + 2] >> 2, x = (chunk.cx + data[i] / 65535) * 8, z = (chunk.cz + data[i + 1] / 65535) * 8, { u, v } = un(x, z), roll = chance(Math.round(x * 50), Math.round(z * 50), 5);
    if (Math.abs(u) > 11 || v < -8 || v > 8) continue; const far = Math.min(...placed.map(s => Math.hypot(s.x - x, s.z - z) - s.r)), body = Math.hypot(x - stand.x, z - stand.z);
    if (kind && kind !== 5 && kind < 11 && (roll > .12 || body < 1.6 || far < .7) && !(kind === 7 && far > 1 && pond(x, z) < .9)) data[i + 2] = 0; else if (kind === 5 && (roll > .3 || body < 1.4)) data[i + 2] = 0;
    else if (!kind && far > .5 && far < .95 && roll < .035 && body > 2 && u > -1.9 && path(x, z) > 1.8 && pond(x, z) > .9) data[i + 2] = roll < .02 ? 4 : 8; } };
const flat = (points, color, y, x, z) => { const s = new THREE.Shape(points.map(([a, b]) => new THREE.Vector2(a, -b))), m = new THREE.Mesh(new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color })); m.position.set(x, y, z); return m; };
function show(i) {
  shown = i; const look = LOOKS[i]; for (const r of rocks) view.scene.remove(r.group); extras.clear();
  rocks = SPOTS.map(([kind, u, v, w, h, d, more], n) => makeRock({ ...at(u, v), size: [w, h, d].map(l => l * (kind === 'small' ? 1.2 : 1)), seed: 100 + (look.like ?? i) * 57 + n * 13 + (look.seeds?.[n] ?? 0), look: kind === 'small' ? { ...look, ledges: 0, chips: Math.min(3, look.chips) } : w < .6 ? { ...look, ledges: 0, chips: Math.min(6, look.chips) } : look, turn: .6 + n * 1.7, pick: kind === 'small', speck: n % 3 === 0, sunk: h * (kind === 'small' ? .06 : .1), ...more }));
  for (const r of rocks) { view.scene.add(r.group); r.near(rocks.filter(b => b !== r && b.o.size[0] > .3 && Math.hypot(b.o.x - r.o.x, b.o.z - r.o.z) < 5));
    if (r.o.wet) { const ring = (k, n) => r.foot.map(([x, z], j) => { const f = Math.hypot(x, z), e = k + (noise(j * .8, n, 7) - .5) * .09; return [x / f * (f + e), z / f * (f + e)]; }); extras.add(flat(ring(.17, 1), 0x2f8290, .006, r.o.x + .12, r.o.z + .1), flat(ring(.075, 2), 0xe2f6e8, .011, r.o.x, r.o.z), flat(ring(.035, 3), 0x2c6f80, .016, r.o.x, r.o.z)); } }
  placed = rocks.flatMap(r => (r.o.pick ? [{ x: r.o.x, z: r.o.z, r: r.o.size[0] + .2 }] : r.spots)); view.forest.furnished();
}
const stand = at(-4.0, .1), body = { ...stand, facing: Math.atan2(D.x * .9 + R.x * .25, D.z * .9 + R.z * .25) }, me = { id: 1, name: '', look: 0, samples: [], shown: body, walking: false, pose: null, holds: null, drawn: 0, flash: 0 }, game = { me, you: 1, people: new Map([[1, me]]), land };
window.__rocks = { LOOKS, view, show, shoot(i, u = .7, v = -.75, tall = 7.9) { if (shown !== i) show(i); const p = at(u, v); for (let k = 0; k < 3; k++) { view.focus.set(p.x, 0, p.z); view.look = { ...p, wide: 1, deep: (tall - .6) / view.land.lookFrom.y }; view.easing = null; view.tall = tall; view.draw(game, 1000 + k * 16, 16); } } };
