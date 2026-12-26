import * as THREE from 'three';
import { middleOf } from '../src/rules/daytime';
import { Land } from '../src/rules/land';
import { chance, noise } from '../src/rules/forest';
import { View } from '../src/client/view/view';
import { STYLE } from '../src/client/view/forest/style';
import { makeCritter } from './critters.js';
import { makeDrifter, onScreen, makeGhost, wisplets, TINTS, makeEmber, sparks, SHEDS, SLOW, makeSpirit, tipOf, LOOP, makeTrail, makeWim, makeWisp, setView } from './wim.js';

const SIZE = 96, C = 48, A = 42 * Math.PI / 180, R = { x: Math.cos(A), z: -Math.sin(A) }, D = { x: Math.sin(A), z: Math.cos(A) };
/** From tiles across and down the screen to a place in the world, and back. */
const at = (u, v) => ({ x: C + R.x * u + D.x * v, z: C + R.z * u + D.z * v }), un = (x, z) => ({ u: (x - C) * R.x + (z - C) * R.z, v: (x - C) * D.x + (z - C) * D.z });
const pond = (x, z) => { const { u, v } = un(x, z), k = Math.hypot((u - 7.6) / 4.6, (v - 5.2) / 3); return (k - 1) * 3 + (noise(x * .55, z * .55, 3) - .5) * 1.1; };
const path = (x, z) => { const { u, v } = un(x, z); return Math.abs(u + 3.4 - Math.sin(v * .28 + .6) * 1.1 - (noise(v * .3, .5, 8) - .5)) * 1.05; };
const woods = (x, z) => { const { u, v } = un(x, z); return Math.hypot(u / 13, v / 9) > 1 ? .8 : .12; };
const scenery = (cx, cz) => { const found = []; for (let s = 0; s < 4; s++) { const x = (cx * 2 + s % 2 + .2 + .6 * chance(cx, cz, 31 + s)) * 4, z = (cz * 2 + (s >> 1) + .2 + .6 * chance(cx, cz, 61 + s)) * 4, { u, v } = un(x, z), id = (cz * 40 + cx) * 8 + s + 1000, scale = chance(cx, cz, 91 + s), far = Math.hypot(u / 13, v / 9);
  if (path(x, z) < 1.8 || pond(x, z) < 1.6) continue; if (far > 1.12 && !(v > 3 && Math.abs(u) < 13 && v < 14)) found.push({ id, kind: 'oak', x, z, radius: .35, size: .8 + scale * .4 }); else if (far > .92 && scale > .35) found.push({ id, kind: 'bush', x, z, radius: .45, size: .7 + scale * .4 }); else if (scale > .8 && far > .4) found.push({ id, kind: 'rock', x, z, radius: .5, size: .5 + chance(cx, cz, 7) * .3 }); } return found; };
const tiles = []; for (let z = 0; z < SIZE; z++) for (let x = 0; x < SIZE; x++) tiles.push(pond(x + .5, z + .5) < -.1 ? 'water' : 'grass');
const all = []; for (let cz = 0; cz < 12; cz++) for (let cx = 0; cx < 12; cx++) all.push(...scenery(cx, cz));
let now = middleOf('day'); Date.now = () => now; // the middle of the day, whatever the time is
const land = new Land({ size: SIZE, tiles, scenery: all, spawn: { x: C, z: C }, wild: { path, shore: pond, woods, scenery } });
const view = new View(document.getElementById('view'), document.getElementById('labels'), land);
const body = { x: C, z: C, facing: 0 }, me = { id: 1, name: '', look: 0, samples: [], shown: body, walking: false, pose: null, holds: null, drawn: 0, flash: 0 }, game = { me, you: 1, people: new Map([[1, me]]), land };


/** Sets up one picture. wims: [which, u, v, height, turn from the camera, bigger, the path it came along as [u, v, height], how many orbs]. kites: [kind, color, u, v, height, turn, time]. */
let shown = [], lamps = [];
const things = view.things.frame.bind(view.things); view.things.frame = list => { things(list); view.things.lamps = lamps; };
window.__c = { show({ time = 'day', you, wims = [], kites = [], wisps = [], spirits = [], embers = [], ghosts = [], drifters = [], firm = [], varied = [], at: [u, v, tall], quick = false }) {
  now = middleOf(time); for (const o of shown) { view.scene.remove(o); o.traverse(m => { m.geometry?.dispose(); }); } shown = []; lamps = [];
  const put = o => { view.scene.add(o); shown.push(o); return o; }, face = Math.atan2(D.x, D.z);
  { const p = at(u, v); view.focus.set(p.x, 0, p.z); view.tall = tall; view.aim(); setView(view.camera); }
  if (you) { Object.assign(body, at(you[0], you[1])); body.facing = face + you[2]; } me.shown = you ? body : { ...body, x: 6, z: 6 };
  for (const [kind, color, u, v, y, turn = 0, t = 0] of kites) { const f = makeCritter(kind, color), p = at(u, v); f.group.position.set(p.x, y, p.z); f.group.rotation.y = face + turn; f.pose(t); put(f.group); }
  // [color, what comes off it, u, v, height, turn, its time]: it bobs in place, slowly
  for (const [color, shed, cu, cv, cy, turn, t] of spirits) {
    const w = s => s / SLOW * Math.PI * 2, pose = s => { const p = at(cu + .13 * Math.sin(w(s)), cv + .05 * Math.cos(w(s))), g = new THREE.Object3D(); g.position.set(p.x, cy + .075 * Math.sin(w(s) * 2 + .5), p.z); g.rotation.order = 'YXZ'; g.rotation.set(-.07 * Math.cos(w(s) * 2 + .5), face + turn + .07 * Math.cos(w(s)), -.07 * Math.cos(w(s))); return g; };
    const tip = (i, s) => { const g = pose(s), b = new THREE.Object3D(); b.rotation.set(-.1, 0, 0); b.scale.setScalar(.25); g.add(b); g.updateMatrixWorld(true); return tipOf(i, s).applyMatrix4(b.matrixWorld); };
    const f = makeSpirit(color, t), g = pose(t), all = put(new THREE.Group()); f.group.position.copy(g.position); f.group.rotation.copy(g.rotation); all.add(f.group); f.ground(all, g.position.x, g.position.z);
    lamps.push({ x: g.position.x, y: g.position.y * .6, z: g.position.z, wide: 2, color: f.lamp.map(c => c * .15) });
    const now = [0, 1, 2].map(i => tip(i, t)); if (shed !== null) all.add(makeTrail(SHEDS[shed], color, g.position.clone(), (i, s) => now[i].clone().lerp(tip(i, s), .5), t)); }
  // [color, which flame, u, v, height, turn, its time]: it bobs as above, and its flame hangs behind when it moves
  for (const [color, kind, cu, cv, cy, turn, t, ghost] of [...embers, ...ghosts.map(g => [...g, 1]), ...drifters.map(g => [...g, 2]), ...firm.map(g => [...g, 3]), ...varied.map(g => [...g, 4])]) {
    const w = s => s / SLOW * Math.PI * 2, aside = s => .13 * Math.sin(w(s)), spot = s => { const p = at(cu + aside(s), cv + .05 * Math.cos(w(s))); return new THREE.Vector3(p.x, cy + .075 * Math.sin(w(s) * 2 + .5), p.z); };
    const lean = -.06 * Math.cos(w(t)), hang = (aside(t - .5) - aside(t)) * .9, f = ghost > 1 ? makeDrifter(color, t, hang, lean, s => onScreen(spot(s).sub(spot(t)).multiplyScalar(.7)), ghost > 3 ? 'varied' : ghost > 2) : ghost ? makeGhost(color, t, hang, lean) : makeEmber(color, kind, t, hang, lean), g = f.group, all = put(new THREE.Group()), here = spot(t); g.position.copy(here); g.rotation.order = 'YXZ'; g.rotation.set(-.07 * Math.cos(w(t) * 2 + .5), face + turn + .07 * Math.cos(w(t)), lean); all.add(g); f.ground(all, here.x, here.z);
    lamps.push({ x: here.x, y: here.y * .6, z: here.z, wide: 2, color: f.lamp.map(c => c * .15) }); if (!(ghost > 1)) all.add(makeTrail(ghost ? wisplets : sparks(kind), ghost ? TINTS[color] : color, here.clone(), s => here.clone().lerp(spot(s), .6), t)); }
  // [color, trail, middle of its round as u, v, height, its time, no trail]: it flies a small round beside the character
  for (const [color, trail, cu, cv, cy, t] of wisps) {
    const round = s => { const a = s / LOOP * Math.PI * 2 - 1.05; return [cu + .52 * Math.cos(a), cv + .4 * Math.sin(a), cy + .1 * Math.sin(a * 2 + .6)]; }, spot = s => { const [u, v, y] = round(s), p = at(u, v); return new THREE.Vector3(p.x, y, p.z); };
    const w = makeWisp(color, t), p = spot(t), [u0, v0] = round(t - .01), [u1, v1] = round(t + .01), all = put(new THREE.Group()); w.group.position.copy(p); w.group.rotation.y = face + .14 + .16 * (u1 - u0) / .0163; all.add(w.group); w.ground(all, p.x, p.z);
    lamps.push({ x: p.x, y: p.y * .6, z: p.z, wide: 2, color: w.lamp.map(c => c * .15) });
    if (trail !== null) all.add(makeTrail(trail, color, spot(t), s => spot(s - .3).add(new THREE.Vector3(-R.x, 0, -R.z).multiplyScalar(.12)).add(new THREE.Vector3(0, .2, 0)), t)); }
  for (const [n, u, v, y, turn, big = 1, way = [], count = 0] of wims) { const w = makeWim(n, big), p = at(u, v), all = put(new THREE.Group()); w.group.position.set(p.x, y, p.z); w.group.rotation.y = face + turn; all.add(w.group); w.ground(all, p.x, p.z, 1.2 * big);
    lamps.push({ x: p.x, y: y * .6, z: p.z, wide: 2.3, color: w.lamp.map(c => c * .2) });
    if (way.length) { const c = new THREE.CatmullRomCurve3([[u, v, y], ...way].map(([u, v, y]) => { const p = at(u, v); return new THREE.Vector3(p.x, y, p.z); })), spots = [];
      for (let i = 0; i < count; i++) { const t = .27 + .73 * ((i + .25 * chance(i, n, 5)) / count) ** 1.1, q = c.getPointAt(Math.min(1, t)), off = k => (chance(i, n, k) - .5) * .17 * (.5 + t); spots.push([q.x + off(1), q.y + off(2), q.z + off(3), (.022 + .034 * chance(i, n, 4)) * (1.25 - .65 * t) * big, 1.1 - .8 * t]); } w.trail(spots, all); } }
  const p = at(u, v); view.focus.set(p.x, 0, p.z);
  for (let k = quick ? 2 : 0; k < 3; k++) { view.focus.set(p.x, 0, p.z); view.look = { ...p, wide: .1, deep: (tall - .6) / view.land.lookFrom.y }; view.easing = null; view.tall = tall; view.aim(); setView(view.camera); view.draw(game, 1000 + k * 16, 16); }
} };
