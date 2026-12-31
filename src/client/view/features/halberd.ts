// Whom the hook of the Nightglass Halberd has caught: they are swung around by whoever holds it, and come down in front of them. How they swing it is in combat.ts, and the rules are in rules/features/halberd.ts.
import * as THREE from 'three';
import type { HalberdNews } from '../../../rules/features/halberd';
import { fightOf } from '../../fight';
import type { Game } from '../../game';
import type { FeatureView, Scene } from './scene';

function live(game: Game): Scene {
  const fight = fightOf(game);
  return {
    group: new THREE.Group(),
    news(news) {
      const m = news as HalberdNews;
      if (m.t === 'land') { if (m.held) fight.note({ t: 'crashed', by: m.by, x: m.x, z: m.z, dir: m.dir, many: 1 }); return; }
      if (m.who !== null) fight.hooked(m.who, m.by, { x: m.x, z: m.z }, m.dir, m.off, m.gap, m.ms, m.ends);
    },
  };
}
export const halberd = { live: game => (game.gear ? live(game) : { group: new THREE.Group() }) } satisfies FeatureView;
