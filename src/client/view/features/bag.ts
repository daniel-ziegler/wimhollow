// Tells the drawing of people what each person has in hand. people.ts puts it in their fist.
import * as THREE from 'three';
import { isItemId, type ItemId } from '../../../rules/items';
import type { FeatureView } from './scene';

export const bag: FeatureView = {
  live(game) {
    const group = new THREE.Group(), hands = new Map<number, ItemId>();
    return {
      group,
      welcome() { hands.clear(); },
      news(news) {
        const { who, hand } = news as { who?: number; hand?: unknown };
        if (who === undefined) return;
        if (isItemId(hand)) hands.set(who, hand); else hands.delete(who);
      },
      frame() { for (const person of game.people.values()) person.hand = hands.get(person.id) ?? null; },
    };
  },
};
