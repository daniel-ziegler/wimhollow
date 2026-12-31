// The chest: a wooden box with a round lid, iron bands and a gold lock. One that needs the key has a big lock shaped like it.
// How one opens is in chest-opening.ts.
// Without words: a chest that stays shut rattles under the empty outline of the key it wants, and a key that is found jumps up over everyone who got it.
import * as THREE from 'three';
import type { ChestNews } from '../../../rules/features/chest';
import type { Game } from '../../game';
import { RATTLES, rattleAt, refusedOf } from '../../refused';
import { Batch } from '../ink';
import { heightAt } from '../mountain/ground';
import { openingChests } from './chest-opening';
import { ITEM_SHAPES } from '../items';
import { COLORS, INK } from '../palette';
import { bare, block, join, part, put } from '../shapes';
import type { FeatureView, Scene } from './scene';
import { clamp } from '../../../rules/numbers';

const { woods, iron, golds, corals } = COLORS;
/** Half a barrel, with its hinge at 0,0,0 along the back. */
const half = (r: number, wide: number, color: number, x = 0) => part(new THREE.CylinderGeometry(r, r, wide, 16, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).scale(1, 0.8, 1), color, x, 0, 0.29);
/** The hollow inside of an empty one. */
const DARK = 0x2b1b2e, DUSK = 0x452b36;
const sheet = (wide: number, deep: number, color: number, at: readonly [number, number, number], turn: readonly [number, number, number]) => bare(part(put(new THREE.PlaneGeometry(wide, deep), at, turn), color));
/** Where the lid turns, and how far back it leans when the chest is open. */
export const HINGE = { y: 0.44, z: -0.29 } as const, LEANS = -1.8;

const smallLock = () => [part(block(0.16, 0.18, 0.06), golds[1], 0, 0.4, 0.31), part(new THREE.CylinderGeometry(0.025, 0.025, 0.02, 8).rotateX(Math.PI / 2), iron, 0, 0.41, 0.345)];
/** Three gold rings around a coral gem, like the head of the key, over a plate with a keyhole. */
const keyLock = () => [
  part(block(0.26, 0.26, 0.07), golds[1], 0, 0.33, 0.315),
  ...[0, 2.094, 4.189].map(a => part(new THREE.TorusGeometry(0.06, 0.026, 8, 16), golds[1], Math.sin(a) * 0.075, 0.53 + Math.cos(a) * 0.075, 0.34)),
  part(new THREE.OctahedronGeometry(0.05), corals[2], 0, 0.53, 0.36),
  bare(part(new THREE.CylinderGeometry(0.038, 0.038, 0.02, 12).rotateX(Math.PI / 2), iron, 0, 0.36, 0.352)), bare(part(block(0.036, 0.12, 0.02, 0.004), iron, 0, 0.29, 0.352)),
];

/** A band around the box, which leaves the inside free. */
const band = (wide: number, tall: number, deep: number, color: number, y: number) => [
  ...[-1, 1].map(z => part(block(wide, tall, 0.05), color, 0, y, z * (deep / 2 - 0.025))), ...[-1, 1].map(x => part(block(0.05, tall, deep), color, x * (wide / 2 - 0.025), y)),
];
/** The box without its lid, which is hollow. camp: with a band of the camps' red around it. */
export const boxShape = (camp = false) => join([
  ...[0.11, 0.32].flatMap((y, i) => [...[-0.25, 0.25].map(z => part(block(0.82, 0.21, 0.06), woods[i ? 2 : 1], 0, y, z)), ...[-0.38, 0.38].map(x => part(block(0.06, 0.21, 0.56), woods[i ? 2 : 1], x, y))]),
  ...[-0.27, 0.27].flatMap(x => [-0.29, 0.29].map(z => part(block(0.1, 0.44, 0.04), iron, x, 0.22, z))),
  ...[-0.38, 0.38].flatMap(x => [-0.25, 0.25].map(z => part(new THREE.SphereGeometry(0.055, 10, 8), golds[0], x, 0.05, z))),
  sheet(0.72, 0.46, DARK, [0, 0.08, 0], [-Math.PI / 2, 0, 0]), sheet(0.72, 0.36, DUSK, [0, 0.24, -0.218], [0, 0, 0]), sheet(0.46, 0.36, DARK, [-0.348, 0.24, 0], [0, Math.PI / 2, 0]), sheet(0.46, 0.36, DARK, [0.348, 0.24, 0], [0, -Math.PI / 2, 0]), sheet(0.72, 0.36, DARK, [0, 0.24, 0.218], [0, Math.PI, 0]),
  ...(camp ? [...band(0.9, 0.07, 0.64, corals[1], 0.24), part(block(0.12, 0.09, 0.05), iron, 0, 0.24, 0.31)] : []),
]);
/** The lid, shut, with its hinge at 0,0,0. From below it is hollow too. */
export const lidShape = () => join([half(0.29, 0.84, woods[2]), half(0.31, 0.1, iron, -0.27), half(0.31, 0.1, iron, 0.27), part(block(0.84, 0.03, 0.58), woods[1], 0, 0.012, 0.29), sheet(0.7, 0.44, DUSK, [0, -0.005, 0.29], [Math.PI / 2, 0, 0])]);
/** The lock belongs to the lid and goes up with it. */
export const lockShape = (look: string) => join(look === 'key' ? keyLock() : smallLock()).translate(0, -HINGE.y, -HINGE.z);

/** One that has been opened is empty: its lid leans back, nothing shines, and it is dark inside. */
export function chestShape(look: string, camp = false) {
  const lid = lidShape().rotateX(look === 'open' ? LEANS : 0).translate(0, HINGE.y, HINGE.z);
  return { solid: join([boxShape(camp), lid]), ...(look !== 'open' && { glow: lockShape(look).translate(0, HINGE.y, HINGE.z) }) };
}

const HINT_MS = 2400, FOUND_MS = 2600;
const FACING_YOU = 0.733; // the way to the camera
/** From 0 to 1, a little past it and back. */
const pop = (t: number) => { const k = clamp(t) - 1; return 1 + 2.7 * k ** 3 + 1.7 * k ** 2; };
/** Grows at the start of its time and shrinks away at the end. */
const shown = (t: number, all: number) => pop(t / 300) * (1 - clamp((t - all + 300) / 300));
const place = (x: number, y: number, z: number, turn: number, size: number, lean = 0) =>
  new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, turn, lean, 'YXZ')).scale(new THREE.Vector3().setScalar(Math.max(0.001, size))).setPosition(x, y, z);

/** The outline of the key, flat and upright: three round lobes, a shaft and two teeth. */
function keyOutline(): THREE.Vector2[] {
  const middle = 0.52, lobe = 0.075, r = 0.092, shaft = 0.036, points: THREE.Vector2[] = [];
  const reach = (a: number) => Math.max(...[0, 2.094, 4.189].map(turn => { const d = a - turn, across = lobe * Math.sin(d); return Math.abs(across) > r ? 0 : lobe * Math.cos(d) + Math.sqrt(r * r - across * across); }));
  for (let a = -2.8; a <= 2.8; a += 0.05) points.push(new THREE.Vector2(Math.sin(a) * reach(a), middle + Math.cos(a) * reach(a)));
  // Down the right side past the teeth, and up the left.
  for (const [x, y] of [[shaft, 0.4], [shaft, 0.27], [0.13, 0.27], [0.13, 0.2], [shaft, 0.2], [shaft, 0.14], [0.15, 0.14], [0.15, 0.06], [-shaft, 0.06], [-shaft, 0.4]] as const) points.push(new THREE.Vector2(x, y));
  return points;
}
const DASH = 0.045, GAP = 0.028, PALE = 0xe8f1ff;
/** A key that isn't there: a dashed pale line around a dark, see-through shape. */
function missingKey() {
  const outline = keyOutline(), curve = new THREE.CurvePath<THREE.Vector2>();
  outline.forEach((p, i) => curve.add(new THREE.LineCurve(p, outline[(i + 1) % outline.length]!)));
  const all = curve.getLength(), count = Math.round(all / (DASH + GAP)), step = all / count, dashes: THREE.BufferGeometry[] = [];
  for (let i = 0; i < count; i++) {
    const line = [0, 1, 2, 3].map(k => { const { x, y } = curve.getPointAt((i * step + (k / 3) * DASH) / all); return new THREE.Vector3(x, y, 0.004); });
    dashes.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line), 4, 0.0105, 6));
  }
  // The hole in each lobe, so that it still reads as a key.
  for (const a of [0, 2.094, 4.189]) dashes.push(new THREE.TorusGeometry(0.033, 0.008, 6, 14).translate(Math.sin(a) * 0.075, 0.52 + Math.cos(a) * 0.075, 0.004));
  const paint = (color: number, opacity: number) => new THREE.MeshBasicMaterial({ color, opacity, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true });
  const inside = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(outline)), paint(INK, 0.4)), edge = new THREE.Mesh(join(dashes.map(d => bare(part(d, PALE)))), paint(PALE, 1)), group = new THREE.Group();
  inside.renderOrder = 1; edge.renderOrder = 2;
  group.add(inside, edge); group.visible = false;
  return { group, fade(to: number) { group.visible = to > 0; inside.material.opacity = 0.4 * to; edge.material.opacity = to; } };
}

function live(game: Game): Scene {
  const group = new THREE.Group(), batches = ({ solid, glow }: { solid?: THREE.BufferGeometry; glow?: THREE.BufferGeometry }) => {
    const made = [...(solid ? [new Batch(solid)] : []), ...(glow ? [new Batch(glow, true)] : [])];
    group.add(...made.map(b => b.group));
    return made;
  };
  const opening = openingChests(game);
  group.add(opening.group);
  const locked = batches(chestShape('key')), keys = batches(ITEM_SHAPES.chest_key()), missing = missingKey();
  group.add(missing.group);
  /** When someone last tried a chest that wants the key, by its number, and when a person got a key. The rattle of any chest is in chest-opening.ts. */
  const tried = new Map<number, number>(), refused = refusedOf(game), found = new Map<number, number>();
  let hides: number | null = null;
  return {
    group, grounded: true, lamps: opening.lamps, first: opening.first,
    /** The button is where the outline of the key shows. */
    get hides() { return hides; },
    welcome() { tried.clear(); found.clear(); opening.welcome(); },
    news(news) {
      const heard = news as ChestNews, now = performance.now();
      if ('shut' in heard) { tried.set(heard.shut, now); refused.set(heard.shut, now); }
      if ('found' in heard) for (const id of heard.found) found.set(id, now);
    },
    frame(now) {
      opening.frame(now);
      const boxes: THREE.Matrix4[] = [], ids: number[] = [], floating: THREE.Matrix4[] = [];
      missing.fade(0); hides = null;
      for (const { id, x, z, state } of game.land.ofKind('chest')) {
        if (state.lock !== 'key') continue;
        const t = now - (tried.get(id) ?? -1e9), { shake } = rattleAt(t);
        if (t >= RATTLES) { ids.push(id); boxes.push(place(x, heightAt(x, z), z, Number(state.turn ?? 0) * Math.PI / 2, 1)); }
        if (t >= HINT_MS) continue;
        hides = id;
        // It only fades in and out, and shakes with the chest. Nothing rises out of it, or it would look like something you were given.
        const across = shake * 0.07;
        missing.group.position.set(x + Math.cos(FACING_YOU) * across, heightAt(x, z) + 0.92, z - Math.sin(FACING_YOU) * across);
        missing.group.rotation.y = FACING_YOU; missing.group.scale.setScalar(1.7);
        missing.fade(clamp(t / 120) * (1 - clamp((t - HINT_MS + 500) / 500)));
      }
      // Above the name.
      for (const [id, since] of found) {
        const t = now - since, at = game.people.get(id)?.shown;
        if (t >= FOUND_MS || !at) { found.delete(id); continue; }
        floating.push(place(at.x, heightAt(at.x, at.z) + 1.85 + pop(t / 500) * 0.25 + Math.sin(now / 300) * 0.03, at.z, FACING_YOU + Math.PI * 2 * (1 - clamp(t / 900)) ** 2, 1.1 * shown(t, FOUND_MS)));
      }
      for (const b of locked) b.place(boxes, ids);
      for (const b of keys) b.place(floating);
    },
  };
}

export const chest = {
  // One that needs the key is drawn below instead, because it rattles.
  shapes: { chest: { look: s => (s.open ? 'open' : s.lock === 'key' ? null : 'shut'), draw: look => chestShape(look) } },
  live,
} satisfies FeatureView;
