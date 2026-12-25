// The Bellstilt's legs, feet and bell must never pass through each other, whatever it does and however it is moved.
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { SeenImp } from '../src/client/fight';
import { BellstiltFigure, castAt, shotAt } from '../src/client/view/features/bellstilt-figure';
import { BELLSTILT } from '../src/rules/features/bellstilt-cloud';
import type { ImpState } from '../src/rules/features/imps';

/** Every corner of a part, in the world. */
function corners(part: THREE.Object3D, from: number): THREE.Vector3[] {
  const shape = (part.children[1] as THREE.Mesh).geometry.getAttribute('position'), out: THREE.Vector3[] = [];
  for (let i = 0; i < shape.count; i += from) out.push(new THREE.Vector3().fromBufferAttribute(shape, i).applyMatrix4(part.matrixWorld));
  return out;
}
function nearest(some: readonly THREE.Vector3[], others: readonly THREE.Vector3[]) {
  const flat = new Float64Array(others.flatMap(o => [o.x, o.y, o.z]));
  let best = Infinity;
  for (const { x, y, z } of some) for (let i = 0; i < flat.length; i += 3) { const dx = flat[i]! - x, dy = flat[i + 1]! - y, dz = flat[i + 2]! - z, d = dx * dx + dy * dy + dz * dz; if (d < best) best = d; }
  return Math.sqrt(best);
}
const seen = (state: ImpState): SeenImp => ({ id: 1, kind: 'bellstilt', samples: [], x: 10, z: 10, facing: 0, state, since: 0, at: 0, hp: 30, mad: false, t: 0, speed: 0, hitAt: -1e9, hitDir: 0 }) as unknown as SeenImp;

function measure(state: ImpState, speed: number, hit = false, shoots = false, casts = 0) {
  const figure = new BellstiltFigure(), imp = seen(state), { bell, legs } = figure.parts;
  let bellToLeg = Infinity, legToLeg = Infinity, widest = 0;
  for (let frame = 0; frame < 90; frame++) {
    const now = 5000 + frame * 16.7, way = Math.floor(frame / 30) * 2;
    imp.t = (frame * 16.7) % 1100; imp.facing = frame * 0.11; imp.x += Math.sin(way) * speed / 60; imp.z += Math.cos(way) * speed / 60;
    if (hit) { imp.hitAt = now - (frame * 16.7) % 500; imp.hitDir = way; }
    if (shoots) shotAt.set(imp.id, now + BELLSTILT.petal.aims - (frame * 16.7) % 700);
    if (casts && frame % 70 === 0) castAt.set(imp.id, { from: now, opens: now + casts });
    figure.pose(imp, now, 1 / 60);
    if (frame % 5) continue;
    figure.group.updateMatrixWorld(true);
    const at = figure.group.position, solid = bell.flatMap(b => (b.visible ? corners(b, 3) : []));
    const legCorners = legs.map(l => ({ over: corners(l.thigh, 5), down: [...corners(l.shin, 3), ...corners(l.foot, 5)] }));
    for (const { over, down } of legCorners) {
      for (const p of [...over, ...down]) widest = Math.max(widest, Math.hypot(p.x - at.x, p.z - at.z));
      // The first bit of a stilt grows out of the crown, where they all meet.
      const out = over.filter(p => Math.hypot(p.x - at.x, p.z - at.z) > 0.2);
      bellToLeg = Math.min(bellToLeg, nearest([...out, ...down], solid));
    }
    for (const [i, k] of [[0, 1], [0, 2], [1, 2]] as const) legToLeg = Math.min(legToLeg, nearest(legCorners[i]!.down, legCorners[k]!.down));
  }
  figure.dispose();
  return { bellToLeg, legToLeg, widest };
}

describe('the Bellstilt never passes through itself', () => {
  const cases: [string, ImpState, number, boolean, boolean?, number?][] = [['shoots petals', 'chase', 0.5, false, true], ['stands', 'idle', 0, false], ['strolls', 'idle', BELLSTILT.stroll, false], ['walks', 'chase', BELLSTILT.speed, false], ['warns', 'wind', 0, false],
    ['drops its cloud', 'pounce', 0, false], ['hops to cast', 'wind', 0, false, false, BELLSTILT.cloud.warns], ['hops in a hurry', 'chase', BELLSTILT.speed, false, false, BELLSTILT.cloud.rushed], ['rests', 'tired', 0, false], ['is hit', 'hurt', 0, true], ['is thrown back', 'hurt', 5, true]];
  for (const [name, state, speed, hit, shoots, casts] of cases) it(`when it ${name}`, () => {
    const { bellToLeg, legToLeg, widest } = measure(state, speed, hit, shoots, casts);
    expect(bellToLeg).toBeGreaterThan(0.03);
    expect(legToLeg).toBeGreaterThan(0.3);
    // It walks with this much room around it, so nothing else can touch it either.
    expect(widest).toBeLessThan(BELLSTILT.room);
  }, 30_000);
});

describe('the Bellstilt moves smoothly', () => {
  /** How far its bell and its shape change from one picture to the next, at most, while it goes from one thing to another. */
  const roughest = (plan: (ms: number, imp: SeenImp, now: number) => void) => {
    const figure = new BellstiltFigure(), imp = seen('chase'), [bell] = figure.parts.bell; let was: number[] | null = null, most = 0, low = Infinity;
    for (let ms = 0; ms < 3000; ms += 10) {
      const now = 9000 + ms; plan(ms, imp, now); figure.pose(imp, now, 0.01); figure.group.updateMatrixWorld(true);
      const at = new THREE.Vector3().setFromMatrixPosition(bell!.matrixWorld), size = bell!.parent!.scale, is = [at.y, size.x, size.y];
      if (was) most = Math.max(most, ...is.map((v, i) => Math.abs(v - was![i]!)));
      was = is; low = Math.min(low, new THREE.Box3().setFromObject(bell!).min.y);
    }
    figure.dispose();
    return { most, low };
  };
  it('from chasing to its hop, to resting and on, also when the cast is stopped, and with a petal', () => {
    const { warns } = BELLSTILT.cloud;
    const whole = roughest((ms, imp, now) => { if (ms === 500) castAt.set(1, { from: now, opens: now + warns }); imp.state = ms < 630 ? 'chase' : ms < 630 + warns ? 'wind' : ms < 930 + warns ? 'pounce' : ms < 1730 + warns ? 'tired' : 'chase'; imp.t = 0; });
    const stopped = roughest((ms, imp, now) => { if (ms === 500) castAt.set(1, { from: now, opens: now + warns }); if (ms === 760) castAt.delete(1); imp.state = ms < 630 ? 'chase' : ms < 890 ? 'wind' : 'chase'; });
    const petal = roughest((ms, _imp, now) => { if (ms === 500) shotAt.set(1, now + BELLSTILT.petal.aims); if (ms === 930) shotAt.set(1, now); });
    // In a hundredth of a second. It comes down fastest.
    for (const { most, low } of [whole, stopped, petal]) { expect(most).toBeLessThan(0.12); expect(low).toBeGreaterThan(0.1); }
    expect(petal.most).toBeLessThan(0.03);
  });
});
