// The chest: a wooden box with a round lid, iron bands and a gold lock. One that needs the key has a big lock shaped like it.
// Without words: a chest that stays shut rattles and shows the key it wants, and a key that is found jumps up over everyone who got it.
import * as THREE from 'three';
import { RECIPES, isRecipeId, type RecipeId } from '../../../rules/items';
import type { ChestNews } from '../../../rules/features/chest';
import type { Game } from '../../game';
import { Batch } from '../ink';
import { ITEM_SHAPES } from '../items';
import { COLORS } from '../palette';
import { bare, block, join, part, put } from '../shapes';
import type { FeatureView, Scene } from './scene';

const { woods, iron, golds, corals } = COLORS;
/** Half a barrel, with its hinge at 0,0,0 along the back. */
const half = (r: number, wide: number, color: number, x = 0) => part(new THREE.CylinderGeometry(r, r, wide, 16, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).scale(1, 0.8, 1), color, x, 0, 0.29);

const smallLock = () => [part(block(0.16, 0.18, 0.06), golds[1], 0, 0.4, 0.31), part(new THREE.CylinderGeometry(0.025, 0.025, 0.02, 8).rotateX(Math.PI / 2), iron, 0, 0.41, 0.345)];
/** Three gold rings around a coral gem, like the head of the key, over a plate with a keyhole. */
const keyLock = () => [
  part(block(0.26, 0.26, 0.07), golds[1], 0, 0.33, 0.315),
  ...[0, 2.094, 4.189].map(a => part(new THREE.TorusGeometry(0.06, 0.026, 8, 16), golds[1], Math.sin(a) * 0.075, 0.53 + Math.cos(a) * 0.075, 0.34)),
  part(new THREE.OctahedronGeometry(0.05), corals[2], 0, 0.53, 0.36),
  bare(part(new THREE.CylinderGeometry(0.038, 0.038, 0.02, 12).rotateX(Math.PI / 2), iron, 0, 0.36, 0.352)), bare(part(block(0.036, 0.12, 0.02, 0.004), iron, 0, 0.29, 0.352)),
];

function draw(look: string) {
  const lid = join([half(0.29, 0.84, woods[2]), half(0.31, 0.1, iron, -0.27), half(0.31, 0.1, iron, 0.27)]);
  lid.rotateX(look === 'open' ? -1.75 : 0).translate(0, 0.44, -0.29);
  return {
    solid: join([
      ...[0.11, 0.32].map((y, i) => part(block(0.82, 0.21, 0.56), woods[i ? 2 : 1], 0, y)), ...[-0.27, 0.27].map(x => part(block(0.1, 0.44, 0.6), iron, x, 0.22)),
      ...[-0.38, 0.38].flatMap(x => [-0.25, 0.25].map(z => part(new THREE.SphereGeometry(0.055, 10, 8), golds[0], x, 0.05, z))), lid,
    ]),
    glow: look === 'open' ? join([part(new THREE.BoxGeometry(0.68, 0.05, 0.42), golds[2], 0, 0.43), ...[-0.18, 0.02, 0.2].map((x, i) => part(put(new THREE.OctahedronGeometry(0.07), [x, 0.5, 0.05 - i * 0.05], [0.4, i, 0]), golds[3]))])
      : join(look === 'key' ? keyLock() : smallLock()),
  };
}

const RATTLE_MS = 450, HINT_MS = 2400, FOUND_MS = 2600, PRIZE_MS = 4400;
const FACING_YOU = 0.733; // the way to the camera
const clamp = (t: number) => Math.max(0, Math.min(1, t));
/** From 0 to 1, a little past it and back. */
const pop = (t: number) => { const k = clamp(t) - 1; return 1 + 2.7 * k ** 3 + 1.7 * k ** 2; };
/** Grows at the start of its time and shrinks away at the end. */
const shown = (t: number, all: number) => pop(t / 300) * (1 - clamp((t - all + 300) / 300));
const place = (x: number, y: number, z: number, turn: number, size: number, lean = 0) =>
  new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, turn, lean, 'YXZ')).scale(new THREE.Vector3().setScalar(Math.max(0.001, size))).setPosition(x, y, z);

function live(game: Game): Scene {
  const group = new THREE.Group(), batches = ({ solid, glow }: { solid?: THREE.BufferGeometry; glow?: THREE.BufferGeometry }) => {
    const made = [...(solid ? [new Batch(solid)] : []), ...(glow ? [new Batch(glow, true)] : [])];
    group.add(...made.map(b => b.group));
    return made;
  };
  const locked = batches(draw('key')), keys = batches(ITEM_SHAPES.chest_key());
  const prizes = new Map<RecipeId, Batch[]>();
  /** When someone last tried a chest, by its number, when one was opened, and when a person got a key. */
  const tried = new Map<number, number>(), opened = new Map<number, number>(), found = new Map<number, number>();
  return {
    group,
    welcome() { tried.clear(); opened.clear(); found.clear(); },
    news(news) {
      const heard = news as ChestNews, now = performance.now();
      if ('shut' in heard) tried.set(heard.shut, now);
      if ('opened' in heard) opened.set(heard.opened, now);
      if ('found' in heard) for (const id of heard.found) found.set(id, now);
    },
    frame(now) {
      const boxes: THREE.Matrix4[] = [], floating: THREE.Matrix4[] = [];
      for (const { id, kind, x, z, state } of game.land.things.values()) {
        if (kind !== 'chest' || state.lock !== 'key') continue;
        const t = now - (tried.get(id) ?? -1e9), shake = t < RATTLE_MS ? Math.sin(t / 22) * (1 - t / RATTLE_MS) : 0;
        boxes.push(place(x + shake * 0.035, Math.abs(shake) * 0.03, z, Number(state.turn ?? 0) * Math.PI / 2, 1, shake * 0.05));
        if (t < HINT_MS) floating.push(place(x, 1.05 + Math.sin(now / 260) * 0.04, z, FACING_YOU + Math.sin(now / 420) * 0.3, 1.15 * shown(t, HINT_MS)));
      }
      // Above the name.
      for (const [id, since] of found) {
        const t = now - since, at = game.people.get(id)?.shown;
        if (t >= FOUND_MS || !at) { found.delete(id); continue; }
        floating.push(place(at.x, 1.85 + pop(t / 500) * 0.25 + Math.sin(now / 300) * 0.03, at.z, FACING_YOU + Math.PI * 2 * (1 - clamp(t / 900)) ** 2, 1.1 * shown(t, FOUND_MS)));
      }
      for (const b of locked) b.place(boxes);
      for (const b of keys) b.place(floating);
      // What it taught floats up out of it, for a moment.
      const rising = new Map<RecipeId, THREE.Matrix4[]>();
      for (const [id, since] of opened) {
        const t = now - since - 250, thing = game.land.things.get(id), recipe = thing?.state.recipe;
        if (t >= PRIZE_MS || !thing || !isRecipeId(recipe)) { opened.delete(id); continue; }
        if (!prizes.has(recipe)) prizes.set(recipe, batches(ITEM_SHAPES[RECIPES[recipe].makes]()));
        if (t > 0) rising.set(recipe, [...(rising.get(recipe) ?? []), place(thing.x, 0.55 + clamp(t / 900) * 0.45 + Math.sin(now / 400) * 0.03, thing.z, now / 900, 1.15 * shown(t, PRIZE_MS))]);
      }
      for (const [recipe, list] of prizes) for (const b of list) b.place(rising.get(recipe) ?? []);
    },
  };
}

export const chest = {
  // One that needs the key is drawn below instead, because it rattles.
  shapes: { chest: { look: s => (s.open ? 'open' : s.lock === 'key' ? null : 'shut'), draw } },
  live,
} satisfies FeatureView;
