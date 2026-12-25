// The item that each person has in hand.
import * as THREE from 'three';
import { isItemId, type ItemId } from '../../../rules/items';
import { Batch } from '../ink';
import { ITEM_SHAPES } from '../items';
import type { FeatureView } from './scene';

/** Next to the right hand, leaning forward a little. In tiles, for someone at 0,0 who faces +z. */
const HELD = new THREE.Matrix4().compose(new THREE.Vector3(0.27, 0.36, 0.26), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.35, 0, -0.18)), new THREE.Vector3().setScalar(0.78));

export const bag: FeatureView = {
  live(game) {
    const group = new THREE.Group(), hands = new Map<number, ItemId>(), batches = new Map<ItemId, Batch[]>();
    const batchesOf = (item: ItemId) => {
      let made = batches.get(item);
      if (!made) {
        const { solid, glow } = ITEM_SHAPES[item]();
        made = [...(solid ? [new Batch(solid)] : []), ...(glow ? [new Batch(glow, true)] : [])];
        for (const batch of made) group.add(batch.group);
        batches.set(item, made);
      }
      return made;
    };
    return {
      group,
      welcome() { hands.clear(); },
      news(news) {
        const { who, hand } = news as { who?: number; hand?: unknown };
        if (who === undefined) return;
        if (isItemId(hand)) { hands.set(who, hand); batchesOf(hand); } else hands.delete(who);
      },
      frame() {
        for (const [item, made] of batches) {
          const places: THREE.Matrix4[] = [];
          for (const [who, held] of hands) {
            const person = held === item ? game.people.get(who) : undefined;
            // A weapon is worn on the back until it is used, and then it needs the hand. See people.ts.
            if (person && person.holds !== item && !person.drawn) places.push(new THREE.Matrix4().makeRotationY(person.shown.facing).setPosition(person.shown.x, 0, person.shown.z).multiply(HELD));
          }
          for (const batch of made) {
            batch.place(places);
            // After people, or the see-through figure for someone behind a tree would show through what they hold.
            for (const [i, mesh] of batch.group.children.entries()) if (i < 2) mesh.renderOrder = 3;
          }
        }
      },
    };
  },
};
