// Walking around in the pond scene. The land of the game is flat, so people walk by the game's own rules and only the drawing lifts them onto the hill.
import * as THREE from 'three';
import { STEP_MS } from '../src/rules/config';
import { Land } from '../src/rules/land';
import { Input } from '../src/client/input';
import { TIME } from './water.js';

/** How steep people can walk, how deep a brook they can wade, and how far a person sinks in the water, as in view/people.ts. */
const STEEP = 1.3, FORD = .5;

export function play({ view, land, scene, at, un, ground, running, steep, rocks, SIZE, me: start }) {
  // What stops people: rocks, the steep bank, the tumbling water and the woods outside the picture.
  const solids = []; let id = 90000; const stop = (x, z, radius) => solids.push({ id: id++, kind: 'rock', x, z, radius, size: radius, look: 0 });
  for (const r of rocks) if (r.o.size[0] > .3) for (const s of r.spots) stop(s.x, s.z, Math.min(s.r, .95));
  const outside = (x, z) => { const { u, v } = un(x, z); return Math.hypot(u / 13, (v - .5) / 11) > 1; };
  for (let z = 1; z < SIZE; z += .3) for (let x = 1; x < SIZE; x += .3) { const { u, v } = un(x, z); if (Math.hypot(u / 14, (v - .5) / 12) > 1) continue; if (steep(x, z) > STEEP || (running(x, z) < .1 && v > -5 && v < -.2)) stop(x, z, .22); }
  const { wild } = land.map, wading = (x, z) => Math.min(wild.shore(x, z), Math.max(-FORD, running(x, z)));
  const walk = new Land({ ...land.map, scenery: [...land.map.scenery, ...solids], wild: { ...wild, shore: wading } });

  const body = { ...start, facing: Math.PI * .8 }, before = { ...body }, shown = { ...body };
  const player = { id: 1, name: '', look: 0, samples: [], shown, walking: false, pose: null, hand: null, holds: null, drawn: 0, flash: 0, aims: false }, game = { me: player, you: 1, people: new Map([[1, player]]), land };
  const DEEP = .24; view.people.wading = (x, z) => walk.wading(x, z) - ground(x, z) / DEEP;

  // The point under the mouse, on the hill too.
  const ray = new THREE.Raycaster(), canvas = view.renderer.domElement, p = new THREE.Vector3();
  const under = (cx, cy) => { const box = canvas.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2((cx - box.left) / box.width * 2 - 1, 1 - (cy - box.top) / box.height * 2), view.camera); const { origin: o, direction: d } = ray.ray; let y = 2.3; for (; y > 0; y -= .05) { p.copy(o).addScaledVector(d, (y - o.y) / d.y); if (ground(p.x, p.z) >= y) break; } p.copy(o).addScaledVector(d, (Math.max(0, y) - o.y) / d.y); return { x: p.x, z: p.z }; };
  const how = document.getElementById('how'); how.textContent = matchMedia('(pointer: coarse)').matches ? 'Touch and hold to walk. Pinch to zoom.' : 'Walk with W A S D or hold the mouse. Scroll to zoom.'; how.hidden = false;
  const input = new Input({ canvas, ground: under, axes: () => view.axes, zoom: f => view.zoom(f), press: () => 'walk', second() {}, tap: () => false, hover() {}, key() {} });

  // The game's mark for a bush that hides behind a tree lies on flat ground, so on the hill it would be in the wrong place.
  view.forest.unseen.group.visible = false;
  let last = performance.now(), spare = 0, high = ground(start.x, start.z), slow = 0, sharp = 1, walked = 0; view.tall = innerWidth < innerHeight ? 13 : 12.6;
  const step = () => { Object.assign(before, body); const way = input.direction(body); player.walking = way !== null; if (!way) return; const old = { x: body.x, z: body.z }; walk.stride(body, way); if (outside(body.x, body.z)) Object.assign(body, old); walked += Math.hypot(body.x - old.x, body.z - old.z); if (walked > 3) how.classList.add('gone'); };
  const frame = now => { const elapsed = Math.min(250, now - last); last = now; TIME.value += elapsed / 1000; spare += elapsed; while (spare >= STEP_MS) { spare -= STEP_MS; step(); }
    const k = spare / STEP_MS, turn = ((body.facing - shown.facing + Math.PI) % 6.2832 + 6.2832) % 6.2832 - Math.PI; shown.x = before.x + (body.x - before.x) * k; shown.z = before.z + (body.z - before.z) * k; shown.facing += turn * (1 - Math.exp(-elapsed / 60));
    // The picture follows them up the hill.
    high += (ground(shown.x, shown.z) - high) * (1 - Math.exp(-elapsed / 160)); view.focus.y = high * .8;
    // A slow device gets a picture with fewer points.
    slow = slow * .97 + elapsed * .03; if (sharp > .65 && now > 5000 && slow > 34) { sharp -= .15; slow = 16; view.sharpen(sharp); }
    look(); view.draw(game, now, elapsed); };
  // The picture leans toward the falls, so that they stay in it.
  const middle = at(.4, -.6), lean = () => ({ x: shown.x + (middle.x - shown.x) * .38, z: shown.z + (middle.z - shown.z) * .38 }), look = () => { const k = view.zoomed; view.look = { ...lean(), wide: 1, deep: (k - .6) / view.land.lookFrom.y, pace: 120 }; };
  view.focus.set(lean().x, 0, lean().z);
  const loop = on => view.renderer.setAnimationLoop(on ? now => frame(now) : null); loop(true);
  // For checking: go somewhere, walk a while, and draw one picture.
  window.__play = { view, loop, body, walk, un, at, ground, player, frame, step, go(u, v) { Object.assign(body, at(u, v)); Object.assign(before, body); }, walkTo(u, v, steps = 400) { const to = at(u, v); for (let i = 0; i < steps; i++) { const dx = to.x - body.x, dz = to.z - body.z, l = Math.hypot(dx, dz); if (l < .2) break; const old = { x: body.x, z: body.z }; walk.stride(body, { dx: dx / l, dz: dz / l }); if (outside(body.x, body.z)) Object.assign(body, old); } Object.assign(before, body); return un(body.x, body.z); }, still(t) { TIME.value = t; last = performance.now(); spare = 0; Object.assign(shown, body); high = ground(body.x, body.z); view.focus.set(lean().x, high * .8, lean().z); look(); view.easing = null; view.draw(game, last, 16); } };
  return true;
}
