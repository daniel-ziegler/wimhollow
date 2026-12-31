// Every fire that burns in the world, on every land: campfires, the pots and lamps of camps, lanterns. view/world-fires.ts says how they look and where each thing burns.
import * as THREE from 'three';
import { heightAt } from '../mountain/ground';
import { burnsAt, firesOf, WorldFires } from '../world-fires';
import type { FeatureView } from './scene';

const KINDS = ['landmark', 'lantern'] as const;
export const worldFires = {
  live(game) {
    const group = new THREE.Group(), fires = new WorldFires();
    group.add(fires.mesh);
    return {
      group, grounded: true, first: () => [WorldFires.sample()],
      frame(now, _elapsed, near) { fires.place(KINDS.flatMap(kind => [...game.land.ofKind(kind)].filter(t => burnsAt(t) && (!near || near(t.x, t.z, 2))).flatMap(t => firesOf(t, heightAt(t.x, t.z)))), now); },
    };
  },
} satisfies FeatureView;
