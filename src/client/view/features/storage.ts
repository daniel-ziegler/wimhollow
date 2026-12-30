// The storage chest: a flat wooden crate with rope handles, so nobody takes it for the puzzle's chest.
import * as THREE from 'three';
import { stored } from '../../../rules/features/storage';
import { RAID_AT } from '../../../rules/features/waves';
import type { ThingState } from '../../../rules/things';
import { COLORS } from '../palette';
import { block, crystal, join, part, put } from '../shapes';
import type { FeatureView } from './scene';

const { woods, golds, teals } = COLORS;

/** The crate itself. placing.ts shows it before it stands, and view/items.ts draws a small one to carry. */
export const chestShape = () => join([
  ...[0.12, 0.33].map((y, i) => part(block(0.8, 0.21, 0.6), woods[i ? 3 : 2], 0, y)),
  ...[-0.36, 0.36].flatMap(x => [-0.27, 0.27].map(z => part(block(0.11, 0.46, 0.11), woods[1], x, 0.23, z))),
  part(block(0.9, 0.1, 0.7), woods[2], 0, 0.49), part(block(0.16, 0.12, 0.72), teals[2], 0, 0.49),
  ...[-0.43, 0.43].map(x => part(put(new THREE.TorusGeometry(0.09, 0.025, 8, 14), [x, 0.3, 0], [0, Math.PI / 2, 0]), golds[2])),
]);

/** What shows in it while someone has it open (`up`): more treasure the nearer the chest is to bringing the raid. 0 is empty, 3 is full. */
const levelOf = (state: ThingState) => { const count = stored({ state }); return count ? Math.min(3, 1 + Math.floor(count / RAID_AT * 2)) : 0; };
const TREASURE = [
  [-0.2, 0, 0.09, 0.26, 'pink'], [0.16, 0.06, 0.08, 0.22, 'gold'],
  [0, -0.1, 0.1, 0.34, 'mint'], [0.27, -0.12, 0.08, 0.26, 'pink'],
  [-0.28, -0.14, 0.09, 0.36, 'gold'], [0.09, -0.02, 0.11, 0.46, 'pink'], [-0.1, 0.12, 0.08, 0.3, 'mint'],
] as const;
const GEMS = { pink: COLORS.gem, gold: golds[2], mint: teals[3] };
const openChest = (level: number) => join([
  ...[0.12, 0.33].map((y, i) => part(block(0.8, 0.21, 0.6), woods[i ? 3 : 2], 0, y)),
  ...[-0.36, 0.36].flatMap(x => [-0.27, 0.27].map(z => part(block(0.11, 0.46, 0.11), woods[1], x, 0.23, z))),
  part(block(0.68, 0.03, 0.48), woods[0], 0, 0.44),
  // The lid leans back behind it.
  part(put(block(0.9, 0.1, 0.7), [0, 0.72, -0.42], [1.25, 0, 0]), woods[2]), part(put(block(0.16, 0.12, 0.72), [0, 0.72, -0.42], [1.25, 0, 0]), teals[2]),
  ...[-0.43, 0.43].map(x => part(put(new THREE.TorusGeometry(0.09, 0.025, 8, 14), [x, 0.3, 0], [0, Math.PI / 2, 0]), golds[2])),
  ...TREASURE.slice(0, [0, 2, 4, 7][level]).map(([x, z, wide, tall, color]) => part(put(crystal(wide, tall), [x, 0.42, z], [z * 1.5, 0, -x * 1.2]), GEMS[color])),
]);

export const storage = {
  shapes: {
    storage_chest: {
      look: state => (state.up ? String(levelOf(state)) : 'shut'),
      draw: look => ({
        solid: look === 'shut' ? chestShape() : openChest(Number(look)),
        glow: part(block(0.15, 0.16, 0.06), golds[1], 0, 0.38, 0.33),
      }),
    },
    // Drawn with the other items that lie in the world, in gathering.ts.
    loot: { look: () => null, draw: () => ({}) },
  },
} satisfies FeatureView;
