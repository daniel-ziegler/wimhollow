// The old stone ruin with the tablet. view/ruin/ builds its shapes. It is one of a kind, so it is drawn here and not with the other things.
import * as THREE from 'three';
import { ruinOf, TURN } from '../../../rules/features/ruin';
import type { Game } from '../../game';
import { Batch, inkFill, inkLine } from '../ink';
import { buildRuin, leafShape, type RuinShapes } from '../ruin/ruin';
import type { FeatureView, Scene } from './scene';

const WORK_MS = 6; // of each frame, until it is built
const nothing = { look: () => null, draw: () => ({}) };

function live(game: Game): Scene {
  const group = new THREE.Group(), earth = new THREE.Mesh();
  group.visible = false; earth.frustumCulled = false; earth.renderOrder = -1; // before the stones, so that shadows fall on it
  let work: ReturnType<typeof buildRuin> | null = null, ready = false;
  const show = ({ solid, glow, floor, leaves, earth: ground }: RuinShapes) => {
    ready = true;
    const one = [new THREE.Matrix4()];
    for (const [shape, bright] of [[solid, false], [glow, true]] as const) { const b = new Batch(shape, bright); b.place(one); group.add(b.group); }
    // Not marked as something solid, so that shadows fall on the paving too.
    for (const paint of [inkFill(), inkLine()]) { const mesh = new THREE.Mesh(floor, paint); mesh.renderOrder = -1; group.add(mesh); }
    for (const [color, places] of leaves) { const b = new Batch(leafShape(color)); b.place(places); group.add(b.group); }
    earth.geometry = ground;
    group.add(earth);
  };
  return {
    group, earth,
    frame() {
      const ruin = ruinOf(game.land.things.values());
      group.visible = ruin !== undefined && ready;
      if (!ruin) return;
      if (!ready) {
        work ??= buildRuin();
        for (const began = performance.now(); performance.now() - began < WORK_MS;) { const { done, value } = work.next(); if (done) { show(value); break; } }
      }
      if (group.position.x === ruin.x && group.position.z === ruin.z) return;
      group.position.set(ruin.x, 0, ruin.z); group.rotation.y = TURN;
    },
  };
}

export const ruin = { shapes: { ruin: nothing, ruin_stone: nothing }, live } satisfies FeatureView;
