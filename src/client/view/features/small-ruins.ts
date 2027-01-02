// The small ruins of every area. Each is made when it comes near, and its pictures are given back once it is far away. view/small-ruins/ draws one.
import * as THREE from 'three';
import { smallRuinsOn } from '../../../rules/small-ruins';
import type { Game } from '../../game';
import { heap } from '../small-ruins/earth';
import { DRAWINGS, FLOWS, Ruin } from '../small-ruins/ruin';
import type { FeatureView, Near, Scene } from './scene';

/** Tiles past the edge of the picture where one is made, and from where on it is given back. */
const MADE = 14, GONE = 26, FADE_MS = 350;
/** Which one somebody reads right now. ui/features/small-ruins.ts sets it. */
export const carved: { read: string | null; /** The one so close that its words are fetched. */ near: string | null } = { read: null, near: null };

function live(game: Game): Scene {
  const group = new THREE.Group(), earth = new THREE.Mesh(), made = new Map<string, Ruin>(), shown = new Map<string, number>();
  earth.frustumCulled = false; earth.renderOrder = -1; earth.visible = false; group.add(earth);
  /** The ground around those that are made. It is one mesh, because the land paints one for each feature. */
  const ground = () => {
    const spots: number[] = [], faces: number[] = [];
    for (const { of: { x, z }, drawing: { feet, mound, seed, turn, at } } of made.values()) { const c = Math.cos(turn), s = Math.sin(turn); heap(feet, mound, seed, (a, b) => [x + at[0]! + a * c + b * s, z + at[1]! - a * s + b * c], spots, faces); }
    earth.visible = faces.length > 0;
    if (!earth.visible) return;
    earth.geometry.dispose(); earth.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(spots, 3)); earth.geometry.setIndex(faces);
  };
  return {
    group, earth, grounded: true,
    frame(now, elapsedMs, near) {
      FLOWS.value = now / 1000 % 3600;
      const ruins = smallRuinsOn(game.land.map);
      group.visible = ruins.length > 0;
      let changed = false;
      for (const ruin of ruins) {
        const { id, x, z } = ruin, there = made.get(id), close: Near = near ?? (() => true);
        if (!there) { if (DRAWINGS[id] && close(x, z, MADE)) { const one = new Ruin(ruin); made.set(id, one); group.add(one.group); changed = true; } continue; }
        if (!close(x, z, GONE)) { group.remove(there.group); there.dispose(); made.delete(id); shown.delete(id); changed = true; continue; }
        if (carved.near === id) void there.prepare();
        const was = shown.get(id) ?? 0, now = Math.max(0, Math.min(1, was + (carved.read === id ? 1 : -1) * Math.min(100, elapsedMs) / FADE_MS));
        shown.set(id, now); there.show(now);
      }
      if (changed) ground();
    },
  };
}
export const smallRuins = { live } satisfies FeatureView;
