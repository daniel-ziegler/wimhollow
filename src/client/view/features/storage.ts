// The storage chest: a flat wooden crate with rope handles, so nobody takes it for the puzzle's chest.
import * as THREE from 'three';
import { stored } from '../../../rules/features/storage';
import { RAID_AT } from '../../../rules/features/waves';
import type { ThingState } from '../../../rules/things';
import { COLORS } from '../palette';
import { block, crystal, join, part, put } from '../shapes';
import type { Game } from '../../game';
import { clamp, far } from '../../../rules/numbers';
import { held } from '../held';
import { Batch } from '../ink';
import { heightAt } from '../mountain/ground';
import type { FeatureView, Scene } from './scene';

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
const openBox = (level: number) => join([
  ...[0.12, 0.33].map((y, i) => part(block(0.8, 0.21, 0.6), woods[i ? 3 : 2], 0, y)),
  ...[-0.36, 0.36].flatMap(x => [-0.27, 0.27].map(z => part(block(0.11, 0.46, 0.11), woods[1], x, 0.23, z))),
  part(block(0.68, 0.03, 0.48), woods[0], 0, 0.44),
  ...[-0.43, 0.43].map(x => part(put(new THREE.TorusGeometry(0.09, 0.025, 8, 14), [x, 0.3, 0], [0, Math.PI / 2, 0]), golds[2])),
  ...TREASURE.slice(0, [0, 2, 4, 7][level]).map(([x, z, wide, tall, color]) => part(put(crystal(wide, tall), [x, 0.42, z], [z * 1.5, 0, -x * 1.2]), GEMS[color])),
]);

/** The lid by itself, around its middle. */
const lidShape = () => join([part(block(0.9, 0.1, 0.7), woods[2]), part(block(0.16, 0.12, 0.72), teals[2])]);
/** How far it is turned back when it is open, in radians, and where its back edge is then and when it is shut. */
const LEANS = 1.89, EDGE = { shut: [0.49, -0.35], open: [0.39, -0.31], deep: 0.35 } as const;
/** Where the lid is. open: from 0 to 1, and a little past that as it swings. */
function lidAt(open: number): THREE.Matrix4 {
  const turn = LEANS * open, k = clamp(open), from = (i: 0 | 1) => EDGE.shut[i] + (EDGE.open[i] - EDGE.shut[i]) * k;
  return new THREE.Matrix4().makeRotationX(-turn).setPosition(0, from(0) + EDGE.deep * Math.sin(turn), from(1) + EDGE.deep * Math.cos(turn));
}
/** When it stands open it leans back behind the crate. */
const openChest = (level: number) => join([openBox(level), lidShape().applyMatrix4(lidAt(1))]);
const latch = () => part(block(0.15, 0.16, 0.06), golds[1], 0, 0.38, 0.33);

/** In milliseconds: how long the lid takes to fly open, how long it swings after that, and how long it falls shut. near: from how far away it is seen, in tiles. */
const SWINGS = { opens: 190, rests: 260, shuts: 170, lands: 130, near: 22 } as const;
function live(game: Game): Scene {
  const group = new THREE.Group(), batches = new Map<string, { batch: Batch; at: THREE.Matrix4[] }>(), swinging = new Map<number, { opens: boolean; level: number; at: number }>();
  /** By crate: whether it was open in the last picture, and what showed in it. */
  const were = new Map<number, { up: boolean; level: number }>();
  const puts = (what: string, at: THREE.Matrix4, make: () => Batch) => { let one = batches.get(what); if (!one) { batches.set(what, one = { batch: make(), at: [] }); group.add(one.batch.group); } one.at.push(at); };
  let drew = false;
  return {
    group, grounded: true,
    welcome() { for (const id of swinging.keys()) held.free(id); swinging.clear(); were.clear(); },
    frame(now) {
      for (const thing of game.land.ofKind('storage_chest')) {
        const up = !!thing.state.up, was = were.get(thing.id), level = up ? levelOf(thing.state) : was?.level ?? 0;
        if (was && was.up !== up && far(thing, game.position) < SWINGS.near) swinging.set(thing.id, { opens: up, level, at: now });
        if (was) { was.up = up; was.level = level; } else were.set(thing.id, { up, level });
      }
      if (!swinging.size && !drew) return;
      for (const { at } of batches.values()) at.length = 0;
      for (const [id, { opens, level, at }] of swinging) {
        const thing = game.land.things.get(id), t = now - at;
        if (!thing || t > (opens ? SWINGS.opens + SWINGS.rests : SWINGS.shuts + SWINGS.lands)) { swinging.delete(id); held.free(id); if (!thing) were.delete(id); continue; }
        held.hold(id);
        let open: number, tall = 1;
        if (opens) {
          const k = t / SWINGS.opens, after = (t - SWINGS.opens) / SWINGS.rests;
          open = k < 1 ? 1.1 * (1 - (1 - k) ** 2) : 1 + 0.1 * (1 - after) * Math.cos(after * Math.PI * 2); tall = 1 + 0.06 * Math.sin(clamp(k) * Math.PI);
        } else {
          const k = t / SWINGS.shuts;
          open = k < 1 ? 1 - k * k : 0; tall = 1 - 0.08 * Math.sin(clamp((t - SWINGS.shuts) / SWINGS.lands) * Math.PI);
        }
        const place = new THREE.Matrix4().makeRotationY(Number(thing.state.turn ?? 0) * Math.PI / 2).scale(new THREE.Vector3(1 / Math.sqrt(tall), tall, 1 / Math.sqrt(tall))).setPosition(thing.x, heightAt(thing.x, thing.z), thing.z);
        puts(`box ${level}`, place, () => new Batch(openBox(level))); puts('lid', lidAt(open).premultiply(place), () => new Batch(lidShape())); puts('latch', place, () => new Batch(latch(), true));
      }
      for (const { batch, at } of batches.values()) batch.place(at);
      drew = swinging.size > 0;
    },
  };
}

export const storage = {
  live,
  shapes: {
    storage_chest: {
      look: state => (state.up ? String(levelOf(state)) : 'shut'),
      draw: look => ({
        solid: look === 'shut' ? chestShape() : openChest(Number(look)),
        glow: latch(),
      }),
    },
    // Drawn with the other items that lie in the world, in gathering.ts.
    loot: { look: () => null, draw: () => ({}) },
  },
} satisfies FeatureView;
