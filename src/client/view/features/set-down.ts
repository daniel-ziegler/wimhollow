// What flies up where somebody sets something down: blades of the grass that grows there, sand, snow or drops. How the thing itself moves is in view/landing.ts.
import * as THREE from 'three';
import { storyOf } from '../../../rules/flights';
import { floorAt } from '../../../rules/spots';
import type { Game } from '../../game';
import { landingsOf } from '../landing';
import { Bits } from './bits';
import type { FeatureView, Scene } from './scene';

const DUST = [0xe6d9ba, 0xf0e6cc, 0xc9bda6] as const;
/** From so many places around it. */
const AROUND = 6;
function live(game: Game): Scene {
  const group = new THREE.Group(), bits = new Bits(), landings = landingsOf(game);
  let before = 0;
  group.add(bits.mesh);
  return {
    group,
    welcome() { landings.clear(); },
    frame(now) {
      // Nothing of the ground flies up on a floor or upstairs.
      for (const { thing, how: { throws, rim } } of landings.met()) if (throws && !storyOf(thing) && !floorAt(game.land, thing)) {
        // Out from under it on every side.
        const turn = Number(thing.state.turn ?? 0) * Math.PI / 2, sin = Math.sin(turn), cos = Math.cos(turn), { x, z } = thing;
        for (let i = 0; i < AROUND; i++) { const a = (i + 0.5) / AROUND * Math.PI * 2, along = Math.sin(a) * rim[0], across = Math.cos(a) * rim[1], dx = along * cos + across * sin, dz = across * cos - along * sin; bits.throw('dust', Math.ceil(throws / AROUND), x + dx, z + dz, Math.atan2(dx, dz), 0.6, 1.7, DUST, undefined, 0.1); }
      }
      bits.frame(Math.min(now - before, 100) / 1000); before = now;
    },
  };
}
export const setDown = { live } satisfies FeatureView;
