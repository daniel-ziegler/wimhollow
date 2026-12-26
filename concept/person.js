// The game's own explorer, standing still, as part of the picture.
import * as THREE from 'three';
import { PeopleView } from '../src/client/view/people';
import { add, at, newId, MODE, shade } from './engine.js';
export function person(u, v, y, turn = 0, look = 0, o = {}) {
  const view = new PeopleView(document.createElement('div')), [x, z] = at(u, v), p = { id: 1, name: '', look, samples: [], shown: { x, z, facing: 42 * Math.PI / 180 + turn }, walking: !!o.walk, pose: null, hand: null, holds: o.holds ?? null, drawn: 0, flash: 0, aims: false }, cam = new THREE.OrthographicCamera();
  view.footing = () => y; for (let i = 0; i < 40; i++) view.update(new Map([[1, p]]), 0, .03, cam, 1, 1);
  view.group.updateMatrixWorld(true);
  view.group.traverse(m => { if (!m.isMesh || !m.castShadow || !m.visible) return; const g = m.geometry, c = g.getAttribute('color'), out = g.getAttribute('aOut'), n = c.count, ids = new Map(); if (!n) return;
    // Each part of the figure has a color of its own, so that says where its lines go.
    const from = add(g, m.matrixWorld, (_, __, i) => [c.getX(i), c.getY(i), c.getZ(i)], { mode: MODE.solid, line: .8, id: newId(), marks: (i) => { const k = `${c.getX(i).toFixed(3)},${c.getY(i).toFixed(3)},${c.getZ(i).toFixed(3)}`; if (!ids.has(k)) ids.set(k, newId()); return [ids.get(k), Math.min(.85, Math.hypot(out.getX(i), out.getY(i), out.getZ(i)))]; } }); });
  shade(x, z, .55, .5);
}
