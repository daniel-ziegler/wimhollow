// The ghost of a farmer who picked Ghost gardener (rules/features/ghost-gardener.ts). It comes up beside a ripe plant, leans down to it, holds up what it picked, and floats on to the next. When nothing is left to pick, it fades away.
import * as THREE from 'three';
import type { GardenerNews } from '../../../rules/features/ghost-gardener';
import type { ItemId } from '../../../rules/items';
import { clamp, mix } from '../../../rules/numbers';
import type { Game } from '../../game';
import { Batch } from '../ink';
import { ITEM_SHAPES } from '../items';
import { aboveYou } from '../mountain/ground';
import { join } from '../shapes';
import { ghost, ghostArm } from '../slicing/shapes';
import { soft, turned } from '../soft';
import type { FeatureView, Scene } from './scene';

/** In milliseconds: how long it floats to the next plant, how long it stays after its last one, and how long it takes to come up or fade. */
const GOES = 650, STAYS = 3200, FADES = 450;
/** It faces the camera a little, and stands behind the plant from there. */
const TURN = 0.733, BEHIND = 0.42, HIGH = 1.15;
interface Visit { x: number; z: number; fromX: number; fromZ: number; at: number; since: number; item: ItemId }
const straw = () => join([soft(turned([[0, 0], [0.36, 0.02], [0.37, 0.05], [0.2, 0.08], [0.18, 0.2], [0.1, 0.25], [0, 0.26]], 14, 22), [0xb98232, 0xecc064, 0xffe7a6])]);
const smooth = (t: number) => t * t * (3 - 2 * t);

function live(_game: Game): Scene {
  const group = new THREE.Group(), visits = new Map<string, Visit>(), items = new Map<ItemId, Batch[]>();
  let body: Batch | null = null, arm: Batch, hat: Batch;
  const lists = new Map<Batch, THREE.Matrix4[]>(), make = (shape: THREE.BufferGeometry, bright = false) => { const b = new Batch(shape, bright); lists.set(b, []); group.add(b.group); return b; };
  const itemOf = (id: ItemId) => { let mine = items.get(id); if (!mine) { const { solid, glow } = ITEM_SHAPES[id](); items.set(id, mine = [...(solid ? [make(solid)] : []), ...(glow ? [make(glow, true)] : [])]); } return mine; };
  const at = (x: number, y: number, z: number, size: number, turn: readonly [number, number, number]) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), new THREE.Vector3().setScalar(Math.max(0.001, size)));
  return {
    group,
    news(news) {
      const { by, x, z, item } = news as unknown as GardenerNews, now = performance.now(), was = visits.get(by), here = was && now - was.at < STAYS + FADES;
      visits.set(by, { x, z, fromX: here ? was.x : x, fromZ: here ? was.z : z, at: now, since: here ? was.since : now, item });
    },
    welcome() { visits.clear(); },
    frame(now) {
      if (!visits.size && !body) return;
      body ??= make(ghost()); arm ??= make(ghostArm()); hat ??= make(straw());
      for (const places of lists.values()) places.length = 0;
      for (const [by, v] of visits) {
        const ms = now - v.at;
        if (ms > STAYS + FADES) { visits.delete(by); continue; }
        const went = smooth(clamp(ms / GOES)), x = mix(v.fromX, v.x, went) - Math.sin(TURN) * BEHIND, z = mix(v.fromZ, v.z, went) - Math.cos(TURN) * BEHIND, size = smooth(clamp((now - v.since) / FADES)) * (1 - smooth(clamp((ms - STAYS) / FADES)));
        const picks = Math.sin(Math.PI * clamp((ms - GOES * 0.6) / 700)), y = aboveYou(x, z) + HIGH + 0.05 * Math.sin(now / 420) - 0.16 * picks, whole = at(x, y, z, 1.15 * size, [0.1 + 0.3 * picks, TURN, 0.04 * Math.sin(now / 520)]), on = (place: THREE.Matrix4) => whole.clone().multiply(place);
        lists.get(body)!.push(whole); lists.get(hat)!.push(on(at(0, 0.27, 0, 1, [-0.12, 0, 0.06])));
        for (const side of [1, -1]) lists.get(arm)!.push(on(at(side * 0.25, -0.1, 0.13, 1, [mix(1.4, 2.5, clamp((ms - 700) / 300)) - picks, side * -0.3, 0])));
        // What it picked, over its head.
        const up = clamp((ms - 600) / 300) * (1 - clamp((ms - 1500) / 300));
        if (up > 0) for (const b of itemOf(v.item)) lists.get(b)!.push(at(x, y + 0.75 + 0.15 * up, z, 0.55 * up * size, [0, TURN, 0]));
      }
      for (const [batch, places] of lists) batch.place(places);
    },
  };
}
export const ghostGardener: FeatureView = { live };
