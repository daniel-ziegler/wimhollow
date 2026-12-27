// The old stone ruin with the tablet. view/ruin/ builds its shapes. It is one of a kind, so it is drawn here and not with the other things.
import * as THREE from 'three';
import { ruinOf, TURN } from '../../../rules/features/ruin';
import type { Game } from '../../game';
import { Batch, inkFade, inkFadePicture, inkLine, inkPicture, marks, shadow, SOLID } from '../ink';
import { FRAMES, RIGHT, ruinPictures, UP } from '../ruin/picture';
import { buildRuin, leafShape, type RuinShapes } from '../ruin/ruin';
import type { FeatureView, Scene } from './scene';

/** How much of the time goes into building it until it stands: a share of each frame, but at least and at most this many milliseconds, so that one slow picture isn't followed by another. */
const SHARE = 0.3, WORK_MS = 6, MOST_MS = 12;
const FADE_MS = 350;
/** Whether you read the tablet right now. Until then its text is only scribbles. ui/features/ruin.ts sets it. figure: the stone, once it stands. */
export const tablet: { read: boolean; figure: THREE.Object3D | null } = { read: false, figure: null };
const nothing = { look: () => null, draw: () => ({}) };

function live(game: Game): Scene {
  const group = new THREE.Group(), earth = new THREE.Mesh();
  group.visible = false; earth.frustumCulled = false; earth.renderOrder = -1; // before the stones, so that shadows fall on it
  let work: ReturnType<typeof buildRuin> | null = null, shapes: RuinShapes | null = null, pictures: Awaited<ReturnType<typeof ruinPictures>> | null = null, ready = false, last = 0, shown = 0;
  const words = inkFadePicture(), scribbles = inkFade();
  const show = ({ walls, floor, tablet: standing, glow, leaves, earth: ground, words: text, carving, scribbles: worn, bearer }: RuinShapes, painted: NonNullable<typeof pictures>) => {
    ready = true;
    const lay = (shape: THREE.BufferGeometry, paint: THREE.Material, order = 0) => { const mesh = new THREE.Mesh(shape, paint); mesh.renderOrder = order; group.add(mesh); };
    const picture = (name: keyof typeof painted, extra?: THREE.ShaderMaterialParameters) => { const paint = inkPicture({ right: RIGHT, up: UP, middle: group.position, frame: FRAMES[name].frame }, extra); paint.uniforms.uPicture!.value = painted[name]; return paint; };
    // Left out when it is far away, with some room for its shadows.
    for (const shape of [walls, floor, standing]) { shape.computeBoundingSphere(); shape.boundingSphere!.radius += 3; }
    for (const [shape, name] of [[walls, 'walls'], [standing, 'tablet']] as const) { lay(shape, picture(name, marks(SOLID))); lay(shape, shadow); }
    // Not marked as something solid, so that shadows fall on the paving too.
    lay(floor, picture('floor'), -1);
    const gem = new Batch(glow, true); gem.place([new THREE.Matrix4()]); group.add(gem.group);
    for (const [color, places] of leaves) { const b = new Batch(leafShape(color)); b.place(places); group.add(b.group); }
    words.uniforms.uPicture!.value = carving;
    for (const [shape, paint] of [[text, words], [worn, scribbles]] as const) group.add(new THREE.Mesh(shape, paint));
    // Only for its white line. It is there already, so it isn't drawn again.
    const stone = new THREE.Mesh(bearer, inkLine());
    stone.layers.disableAll(); group.add(stone); tablet.figure = stone;
    earth.geometry = ground;
    group.add(earth);
  };
  return {
    group, earth,
    first() {
      const bare = () => new THREE.PlaneGeometry(1, 1).deleteAttribute('normal'), samples: [THREE.BufferGeometry, THREE.Material][] = [[bare(), inkPicture({ right: RIGHT, up: UP, middle: group.position, frame: FRAMES.floor.frame }, marks(SOLID))], [bare(), shadow], [new THREE.PlaneGeometry(1, 1), inkFadePicture()], [new THREE.PlaneGeometry(1, 1), inkFade()]];
      return samples.map(([shape, paint]) => new THREE.Mesh(shape, paint));
    },
    frame() {
      const ruin = ruinOf(game.land.things.values());
      group.visible = ruin !== undefined && ready;
      if (!ruin) return;
      const began = performance.now(), passed = Math.min(200, began - last);
      last = began;
      shown = Math.max(0, Math.min(1, shown + (tablet.read ? 1 : -1) * passed / FADE_MS));
      words.uniforms.uShow!.value = shown; scribbles.uniforms.uShow!.value = 1 - shown;
      if (!ready) {
        if (!work) { work = buildRuin(); void ruinPictures().then(all => { pictures = all; }); }
        const long = Math.min(MOST_MS, Math.max(WORK_MS, passed * SHARE));
        while (!shapes && performance.now() - began < long) { const { done, value } = work.next(); if (done) shapes = value; }
        if (shapes && pictures) show(shapes, pictures);
      }
      if (group.position.x === ruin.x && group.position.z === ruin.z) return;
      group.position.set(ruin.x, 0, ruin.z); group.rotation.y = TURN;
    },
  };
}

export const ruin = { shapes: { ruin: nothing, ruin_stone: nothing }, live } satisfies FeatureView;
