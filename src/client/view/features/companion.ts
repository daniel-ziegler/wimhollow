// Draws the Wim that goes along with you on the longer first trail, and the bits of its light that it leaves behind on its way. Where it is and what it does is in client/companion.ts.
import * as THREE from 'three';
import { companionOf } from '../../companion';
import type { Game } from '../../game';
import type { Lamp } from '../sky';
import { SWIRL, WimBody } from '../wim-body';
import { Lights } from './goals';
import { wants } from './wants-to-chat';
import { WANTS } from '../spark';
import type { FeatureView, Scene } from './scene';

/** How much larger than Wim's usual spark it is, so that nobody loses sight of it by day. */
const SIZE = 1.7;
/** Its light trail: a new bit after so many tiles, or after so many seconds while it waits, how long each one lasts, how large it is, and at most how many there are. */
const TRAIL = { every: 0.32, waits: 0.5, lasts: 1.9, size: 0.17, most: 40 } as const;
interface Bit { x: number; y: number; z: number; age: number; own: number }

function live(game: Game): Scene {
  const group = new THREE.Group(), body = new WimBody(), lights = new Lights(), lamps: Lamp[] = [], at = new THREE.Vector3(), bits: Bit[] = [], last = new THREE.Vector3();
  group.add(body.group, lights.mesh);
  let jumps = -1, since = 0;
  return {
    group, early: true, lamps,
    frame(now, elapsedMs) {
      const mine = companionOf(game), asks = wants(game, now), shows = asks !== null || game.intro && mine.clear > 0.02, seconds = Math.min(elapsedMs, 100) / 1000;
      body.group.visible = shows; lamps.length = 0;
      if (shows) {
        if (asks) { at.set(asks.x, asks.y, asks.z); body.whole.value.set(asks.wide, asks.high); } else at.set(mine.at.x, mine.at.y, mine.at.z);
        if (mine.jumps !== jumps) { jumps = mine.jumps; body.begin(); last.copy(at); }
        body.show(at, asks ? 0 : mine.change, now / 1000, asks ? 1 : mine.clear, 1, SIZE);
        lamps.push(body.lamp);
        since += seconds;
        if ((asks && !WANTS.calm || mine.change < SWIRL / 3) && (at.distanceTo(last) > TRAIL.every || since > TRAIL.waits) && bits.length < TRAIL.most) {
          bits.push({ x: at.x, y: at.y, z: at.z, age: 0, own: Math.random() * 6.28 }); last.copy(at); since = 0;
        }
      }
      let n = 0;
      for (let i = bits.length - 1; i >= 0; i--) {
        const bit = bits[i]!, t = (bit.age += seconds) / TRAIL.lasts;
        if (t >= 1) { bits.splice(i, 1); continue; }
        // They drift apart and sink a little.
        lights.put(n++, bit.x + Math.sin(bit.own) * 0.25 * t, bit.y - 0.35 * t + 0.06 * Math.sin(bit.age * 3 + bit.own), bit.z + Math.cos(bit.own) * 0.25 * t, TRAIL.size * (1 - 0.5 * t), Math.min(1, t * 8, (1 - t) * 2));
      }
      lights.done(n);
    },
  };
}

export const guide = { live } satisfies FeatureView;
