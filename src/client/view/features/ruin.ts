// The old stone ruin with the tablet. view/ruin/ builds its shapes. It is one of a kind, so it is drawn here and not with the other things.
import * as THREE from 'three';
import { ruinOf, TURN } from '../../../rules/features/ruin';
import type { Game } from '../../game';
import { Batch, inkFade, inkFill, inkLine } from '../ink';
import { buildRuin, leafShape, type RuinShapes } from '../ruin/ruin';
import type { FeatureView, Scene } from './scene';

/** How much of the time goes into building it until it stands: a share of each frame, and at least this many milliseconds. */
const SHARE = 0.3, WORK_MS = 6;
const FADE_MS = 350;
/** Whether you read the tablet right now. Until then its text is only scribbles. ui/features/ruin.ts sets it. figure: the stone, once it stands. */
export const tablet: { read: boolean; figure: THREE.Object3D | null } = { read: false, figure: null };
const nothing = { look: () => null, draw: () => ({}) };

function live(game: Game): Scene {
  const group = new THREE.Group(), earth = new THREE.Mesh();
  group.visible = false; earth.frustumCulled = false; earth.renderOrder = -1; // before the stones, so that shadows fall on it
  let work: ReturnType<typeof buildRuin> | null = null, ready = false, last = 0, shown = 0;
  const words = inkFade(), scribbles = inkFade();
  const show = ({ solid, glow, floor, leaves, earth: ground, words: text, scribbles: worn, bearer }: RuinShapes) => {
    ready = true;
    const one = [new THREE.Matrix4()];
    for (const [shape, bright] of [[solid, false], [glow, true]] as const) { const b = new Batch(shape, bright); b.place(one); group.add(b.group); }
    // Not marked as something solid, so that shadows fall on the paving too.
    for (const paint of [inkFill(), inkLine()]) { const mesh = new THREE.Mesh(floor, paint); mesh.renderOrder = -1; group.add(mesh); }
    for (const [color, places] of leaves) { const b = new Batch(leafShape(color)); b.place(places); group.add(b.group); }
    for (const [shape, paint] of [[text, words], [worn, scribbles]] as const) group.add(new THREE.Mesh(shape, paint));
    // Only for its white line. It is in `solid` already, so it isn't drawn again.
    const stone = new THREE.Mesh(bearer, inkLine());
    stone.layers.disableAll(); group.add(stone); tablet.figure = stone;
    earth.geometry = ground;
    group.add(earth);
  };
  return {
    group, earth,
    frame() {
      const ruin = ruinOf(game.land.things.values());
      group.visible = ruin !== undefined && ready;
      if (!ruin) return;
      const began = performance.now(), passed = Math.min(200, began - last);
      last = began;
      shown = Math.max(0, Math.min(1, shown + (tablet.read ? 1 : -1) * passed / FADE_MS));
      words.uniforms.uShow!.value = shown; scribbles.uniforms.uShow!.value = 1 - shown;
      if (!ready) {
        work ??= buildRuin();
        const long = Math.max(WORK_MS, passed * SHARE);
        while (performance.now() - began < long) { const { done, value } = work.next(); if (done) { show(value); break; } }
      }
      if (group.position.x === ruin.x && group.position.z === ruin.z) return;
      group.position.set(ruin.x, 0, ruin.z); group.rotation.y = TURN;
    },
  };
}

export const ruin = { shapes: { ruin: nothing, ruin_stone: nothing }, live } satisfies FeatureView;
