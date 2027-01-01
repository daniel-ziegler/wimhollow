// Everything that grows: it pops up when it reaches its next stage, and sparkles when it is ready.
import * as THREE from 'three';
import type { CropId } from '../../../rules/crops';
import type { Game } from '../../game';
import { cropShape, wantCrop } from '../crop-maker';
import { CROP_STAGES } from '../crops';
import { GEM_STAGES, type Shape } from '../gem-plant';
import { Batch } from '../ink';
import { sparkle } from './gathering';
import { inShade, UNDER_CLOTH } from '../planter';
import type { pullsOf } from '../../pulls';
import { asPulled, roots } from '../pulled';
import { rattleOf, type Rattle } from '../rattle';
import type { FeatureView, Scene } from './scene';

/** For showing where a seed would go. */
export const grownPlant = GEM_STAGES[3]!;
/** The front of a plant turns to the camera, give or take a little. */
const FRONT = 0.733;
/** Which way a plant with this number is turned. */
export const turnOf = (id: number) => FRONT + Math.sin(id * 2.4) * 0.3;
const POP_MS = 650, LEAVE_MS = 260, FLY_MS = 400, SPARKLE_MS = 2300;
/** How long after the one before each of several plants comes out, in milliseconds. */
export const NEXT_MS = 60;
/** From one size to the full one, a little past it and back. */
const pop = (t: number, from: number) => (t >= 1 ? 1 : from + (1 - from) * (1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2));
const tallOf = ({ solid, glow }: Shape) => Math.max(...[solid, glow].map(part => { part?.computeBoundingBox(); return part?.boundingBox?.max.y ?? 0; }));
/** A plant to draw, standing at this height. */
export interface Growing<K extends string> { id: number; crop: K; stage: number; x: number; y: number; z: number; /** It stands under a shade cover. */ dim?: boolean; /** So many times as large as usual. */ big?: number; /** It grows in the wild, right out of the ground. */ wild?: boolean }
interface Seen<K extends string> extends Growing<K> { since: number; isNew: boolean; /** Who pulled it out. */ by?: number | undefined }

/** Draws plants that pop up when they grow, shrink away when they go, and sparkle when they are ready. */
export function growing<K extends CropId>(group: THREE.Group, rattle: Rattle, pulls?: ReturnType<typeof pullsOf>, whereIs?: (who: number) => { x: number; z: number } | undefined, /** Who picked this, if it goes to somebody without being pulled. */ pickedBy?: (plant: Growing<K>) => number | undefined) {
  /** Under what somebody pulls out of the ground. */
  const hanging = pulls ? new Batch(roots()) : null;
  if (hanging) group.add(hanging.group);
  const stars = new Batch(sparkle(), true), looks = new Map<string, Batch[]>(), sizes = new Map<string, number>(), talls = new Map<string, number>();
  let seen = new Map<number, Seen<K>>(), leaving: Seen<K>[] = [], arrived = true;
  group.add(stars.group);
  /** Null while its shape is still being made beside the game. */
  const keyOf = ({ crop, dim, wild }: Growing<K>, stage: number) => `${crop}/${stage}${dim ? '/dim' : ''}${wild ? '/wild' : ''}`;
  const batchesOf = (plant: Growing<K>, stage: number) => {
    const { crop, dim, wild } = plant, key = keyOf(plant, stage);
    let batches = looks.get(key);
    if (!batches) { const shape = cropShape(crop, stage, arrived, wild); if (!shape) return null; const { solid, glow } = shape; talls.set(key, tallOf(shape)); if (dim) sizes.set(key, Math.min(1, UNDER_CLOTH / tallOf(shape))); looks.set(key, batches = [new Batch(dim ? inShade(solid) : solid), ...(glow ? [new Batch(dim ? inShade(glow, 1.2) : glow, true)] : [])]); group.add(...batches.map(b => b.group)); }
    return batches;
  };
  const place = ({ id, x, y, z }: Growing<K>, size: number) =>
    rattle.apply(new THREE.Matrix4().makeRotationY(turnOf(id)).scale(new THREE.Vector3().setScalar(Math.max(0.001, size))).setPosition(x, y, z), id, 'soft');

  return {
    /** You arrived: what is there now doesn't pop up. */
    welcome() { seen = new Map(); leaving = []; arrived = true; },
    frame(now: number, plants: Iterable<Growing<K>>) {
      const lists = new Map<string, { places: THREE.Matrix4[]; ids: number[] }>(), shining: THREE.Matrix4[] = [], still = new Map<number, Seen<K>>();
      const under: THREE.Matrix4[] = [];
      const put = (plant: Growing<K>, size: number, id?: number, flies?: { x: number; y: number; z: number; turn: number }) => {
        const key = keyOf(plant, plant.stage);
        let list = lists.get(key);
        if (!list) lists.set(key, list = { places: [], ids: [] });
        if (id !== undefined) list.ids.push(id);
        const at = place(plant, size * (sizes.get(key) ?? (plant.big ?? 1))), pull = id === undefined ? null : pulls?.stateOf(id, now);
        if (pull) { pulls!.tall.set(id!, talls.get(key) ?? 0); asPulled(at, pull); under.push(at); }
        if (flies) { at.multiply(new THREE.Matrix4().makeRotationY(flies.turn)).setPosition(flies.x, flies.y, flies.z); under.push(at); }
        list.places.push(at);
      };
      for (const plant of plants) {
        const { id, crop, x, y, z } = plant, last = CROP_STAGES[crop].length - 1, stage = Math.min(last, Math.max(0, Math.floor(plant.stage) || 0)), was = seen.get(id), before = was?.crop === crop ? was : undefined;
        if (stage < last) wantCrop(crop, stage + 1, plant.wild);
        // Until the next stage can be drawn, it looks as it did.
        if (!batchesOf(plant, stage)) { if (before) { still.set(id, { ...before, y }); put(before, 1, id); } continue; }
        const mine: Seen<K> = before?.stage === stage ? { ...before, y, dim: !!plant.dim, big: plant.big } : { ...plant, stage, since: arrived ? -1e9 : now, isNew: !before };
        still.set(id, mine);
        put(mine, pop((now - mine.since) / POP_MS, mine.isNew ? 0 : 0.72), id);
        if (stage < last) continue;
        for (let i = 0; i < 3; i++) {
          const clock = now / SPARKLE_MS + i / 3 + id * 0.37, round = Math.floor(clock), k = clock - round, a = (round * 2.4 + i * 2.1 + id) % 6.283;
          shining.push(new THREE.Matrix4().makeRotationY(now / 900).scale(new THREE.Vector3().setScalar(Math.max(0.001, Math.sin(k * Math.PI)))).setPosition(x + Math.sin(a) * 0.6, y + 0.8 + k * 0.6, z + Math.cos(a) * 0.6));
        }
      }
      // Several at once come out one after the other, so that each is seen.
      let picked = 0;
      for (const [id, was] of seen) if (!still.has(id)) {
        const pulled = pulls?.handOn(id), by = pulled ?? (was.stage === CROP_STAGES[was.crop].length - 1 ? pickedBy?.(was) : undefined);
        leaving.push({ ...was, since: pulled === undefined && by !== undefined ? now + NEXT_MS * picked++ : now, by });
      }
      leaving = leaving.filter(l => now - l.since < (l.by === undefined ? LEAVE_MS : FLY_MS));
      for (const l of leaving) {
        const to = l.by === undefined ? undefined : whereIs?.(l.by), s = (now - l.since) / FLY_MS;
        // Out of the ground and into the arms of whoever pulled it.
        if (to && s < 0) put(l, 1);
        else if (to) put(l, 1 - 0.75 * s * s, undefined, { x: l.x + (to.x - l.x) * s * s, y: l.y + 0.12 + Math.sin(s * Math.PI * 0.75) * 0.95, z: l.z + (to.z - l.z) * s * s, turn: s * 2.5 });
        else put(l, 1 - ((now - l.since) / LEAVE_MS) ** 2);
      }
      hanging?.place(under);
      seen = still; arrived = false;
      for (const [key, batches] of looks) { const list = lists.get(key); for (const b of batches) b.place(list?.places ?? [], list?.ids); }
      stars.place(shining);
    },
  };
}

function live(game: Game): Scene {
  const group = new THREE.Group(), plants = growing<'gem'>(group, rattleOf(game));
  return {
    group,
    welcome: plants.welcome,
    frame(now) {
      const here: Growing<'gem'>[] = [];
      for (const { id, x, z, state } of game.land.ofKind('gem_plant')) here.push({ id, crop: 'gem', stage: Number(state.stage), x, y: 0, z });
      plants.frame(now, here);
    },
  };
}

export const plants = {
  // Drawn below instead, because they pop up when they grow.
  shapes: { gem_plant: { look: () => null, draw: () => ({}) } },
  live,
} satisfies FeatureView;
