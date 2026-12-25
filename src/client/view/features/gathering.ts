// Items lying in the world. They use the item shapes in view/items.ts.
// Bright ones float a little and sparkle, so that you notice them. Seeds sparkle too, because they are small and brown. A taken one hops to whoever stands closest.
import * as THREE from 'three';
import { isItemId, type ItemId } from '../../../rules/items';
import type { Game } from '../../game';
import { Batch } from '../ink';
import { ITEM_SHAPES } from '../items';
import { COLORS } from '../palette';
import { bare, join, part, put } from '../shapes';
import type { FeatureView, Scene } from './scene';

/** The key is flat, so it always shows its side to the camera. */
const FACING_YOU = 0.733;
const HOP_MS = 380, GROW_MS = 450, SPARKLES = 3, SPARKLE_MS = 1700;
/** How big an item lies in the world. The rest are 1. */
const SIZE: { readonly [I in ItemId]?: number } = { gem_seed: 1.45, branch: 1.25, stone: 1.35, chest_key: 1.5 };
const place = (x: number, y: number, z: number, turn: number, size: number) =>
  new THREE.Matrix4().makeRotationY(turn).scale(new THREE.Vector3().setScalar(Math.max(0.001, size))).setPosition(x, y, z);
/** From 0 to 1, a little past it and back. */
const pop = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2);
/** A star with four long points, which looks the same from the camera's side at any turn. */
export const sparkle = () => join([[1, 0.16, 0.16], [0.16, 1, 0.16], [0.16, 0.16, 1]].map(([x, y, z]) => bare(part(put(new THREE.OctahedronGeometry(0.1), [0, 0, 0], [0, 0, 0], [x!, y!, z!]), COLORS.golds[3]))));

function live(game: Game): Scene {
  const group = new THREE.Group(), stars = new Batch(sparkle(), true);
  const drawn = new Map<ItemId, { batches: Batch[]; bright: boolean }>();
  /** By the number of the thing: whether it was gone, and when that changed. */
  let seen = new Map<number, { gone: boolean; since: number }>();
  group.add(stars.group);

  const batchesOf = (item: ItemId) => {
    let it = drawn.get(item);
    if (!it) {
      const { solid, glow } = ITEM_SHAPES[item]();
      it = { batches: [...(solid ? [new Batch(solid)] : []), ...(glow ? [new Batch(glow, true)] : [])], bright: glow !== undefined };
      group.add(...it.batches.map(b => b.group));
      drawn.set(item, it);
    }
    return it;
  };

  return {
    group,
    welcome() { seen = new Map(); },
    frame(now) {
      const lying = new Map<ItemId, THREE.Matrix4[]>(), shining: THREE.Matrix4[] = [], still = new Map<number, { gone: boolean; since: number }>();
      for (const { id, kind, x, z, state } of game.land.things.values()) {
        if (kind !== 'pickup' || !isItemId(state.item)) continue;
        const gone = state.gone === true, before = seen.get(id);
        const mine = !before ? { gone, since: -1e9 } : before.gone === gone ? before : { gone, since: now };
        still.set(id, mine);
        const { bright } = batchesOf(state.item), size = SIZE[state.item] ?? 1, places = lying.get(state.item) ?? [];
        lying.set(state.item, places);
        const t = now - mine.since, turn = state.item === 'chest_key' ? FACING_YOU : id * 2.4;
        if (gone) {
          if (t >= HOP_MS) continue;
          const s = t / HOP_MS, to = closest(game, x, z);
          places.push(place(x + (to.x - x) * s * s, Math.sin(s * Math.PI * 0.75) * 0.95, z + (to.z - z) * s * s, turn + s * 5, size * (1 - s * s * 0.7)));
          continue;
        }
        const wave = bright ? Math.sin(now / 520 + id) : 0;
        places.push(place(x, bright ? 0.07 + wave * 0.045 : 0, z, turn + (bright ? Math.sin(now / 1400 + id) * 0.35 : 0), size * pop(t / GROW_MS)));
        if (!(bright || state.item === 'gem_seed') || t < GROW_MS) continue;
        for (let i = 0; i < SPARKLES; i++) {
          const clock = now / SPARKLE_MS + i / SPARKLES + id * 0.37, round = Math.floor(clock), k = clock - round, a = (round * 2.4 + i * 2.1 + id) % 6.283;
          shining.push(place(x + Math.sin(a) * 0.36 * size, 0.2 + k * 0.62 * size, z + Math.cos(a) * 0.36 * size, now / 900, Math.sin(k * Math.PI) * 0.95));
        }
      }
      seen = still;
      for (const [item, { batches }] of drawn) for (const b of batches) b.place(lying.get(item) ?? []);
      stars.place(shining);
    },
  };
}
function closest(game: Game, x: number, z: number) {
  let best = { x, z }, near = 4;
  for (const { shown } of game.people.values()) { const far = Math.hypot(shown.x - x, shown.z - z); if (far < near) { near = far; best = shown; } }
  return best;
}

export const gathering = {
  // Drawn below instead, because they move.
  shapes: { pickup: { look: () => null, draw: () => ({}) } },
  live,
} satisfies FeatureView;
