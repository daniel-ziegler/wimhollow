// The path to the mountain, which appears in the ground once the Wartlock is beaten.
import * as THREE from 'three';
import type { EndingNews, PathNews } from '../../../rules/features/ending';
import type { ForestView } from '../forest/forest';
import type { FeatureView } from './scene';

export const ending = {
  live() {
    let land: ForestView | null = null, open = false;
    return {
      group: new THREE.Group(),
      onLand(now) { land = now; land.showPath(open); },
      news(news) {
        const said = news as EndingNews | PathNews;
        if (said.t === 'path') { open = said.open; land?.showPath(open); }
      },
    };
  },
} satisfies FeatureView;
