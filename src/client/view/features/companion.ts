// Draws Wim, the small spark beside you, and the bits of its light that it leaves behind on its way. Where it is and what it does is in client/companion.ts.
// It also draws the Wim that calls someone new out of the dark (client/ui/waking.ts).
import * as THREE from 'three';
import { companionOf } from '../../companion';
import { wiggle } from '../../wim-voice';
import type { Game } from '../../game';
import type { Lamp } from '../sky';
import { RIGHT } from '../ruin/picture';
import { WimBody } from '../wim-body';
import { Lights } from './goals';
import { tablet } from './ruin';
import { carved } from './small-ruins';
import type { FeatureView, Scene } from './scene';

/** How much larger than Wim's usual spark it is, so that nobody loses sight of it by day. */
const SIZE = 1.7;
/** Someone new hears it before they wake up: then it floats here for them alone, wherever Wim is. grown: from 0 to 1. */
export const CALLING: { at: { x: number; z: number } | null; grown: number } = { at: null, grown: 0 };
/** How high it floats then, and how much larger it is. */
export const CALLS = { high: 1.15, size: 2.6 } as const;
/** Its light trail: a new bit after so many tiles, or after so many seconds while it waits, how long each one lasts, how large it is, and at most how many there are. */
const TRAIL = { every: 0.32, waits: 0.5, lasts: 1.9, size: 0.17, most: 40 } as const;
/** Small sparks that rise around it, and show only where a trunk or anything else hides them, so that you find it there: how many, how long each takes, how far to the side and up they go, and how large they are. */
const SPARKS = { many: 7, lasts: 1.7, wide: 0.42, low: -0.25, high: 0.6, size: 0.13 } as const;
interface Bit { x: number; y: number; z: number; age: number; own: number }

/** Someone looks at a stone from close up. Then it isn't there, or it would float over the words. */
export const isReading = () => carved.read !== null || tablet.read;

function live(game: Game): Scene {
  const group = new THREE.Group(), body = new WimBody(), lights = new Lights(), sparks = new Lights(true), lamps: Lamp[] = [], at = new THREE.Vector3(), bits: Bit[] = [], last = new THREE.Vector3();
  group.add(body.group, lights.mesh, sparks.mesh); sparks.mesh.renderOrder = 10;
  let jumps = -1, since = 0;
  return {
    group, early: true, lamps,
    frame(now, elapsedMs) {
      const mine = companionOf(game), calls = CALLING.at, shows = calls !== null || mine.clear > 0.02, seconds = Math.min(elapsedMs, 100) / 1000;
      body.group.visible = shows && !isReading(); lamps.length = 0;
      if (shows) {
        if (calls) at.set(calls.x, CALLS.high + 0.06 * Math.sin(now / 480), calls.z); else at.set(mine.at.x + mine.drift.x + RIGHT.x * mine.drift.across, mine.at.y + mine.drift.up, mine.at.z + mine.drift.z + RIGHT.z * mine.drift.across);
        const moves = !calls && mine.call ? wiggle(mine.call, (performance.now() - mine.call.at) / 1000) : null;
        const jump = calls ? -2 : mine.jumps;
        if (jump !== jumps) { jumps = jump; body.begin(); last.copy(at); }
        if (moves) { at.x += RIGHT.x * moves.across; at.z += RIGHT.z * moves.across; at.y += moves.up; }
        body.show(at, now / 1000, calls ? CALLING.grown : mine.clear, calls ? CALLS.size : SIZE * (moves?.size ?? 1) * (mine.holds?.size ?? 1));
        lamps.push(body.lamp);
        since += seconds;
        if (!calls && (at.distanceTo(last) > TRAIL.every || since > TRAIL.waits) && bits.length < TRAIL.most) {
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
      if (shows && !calls) for (let i = 0; i < SPARKS.many; i++) {
        const round = now / 1000 / SPARKS.lasts + i / SPARKS.many, t = round % 1, own = Math.floor(round) * 2.4 + i * 2.1, across = Math.sin(own) * SPARKS.wide + 0.05 * Math.sin(now / 300 + i * 2);
        sparks.put(i, at.x + RIGHT.x * across, at.y + SPARKS.low + (SPARKS.high - SPARKS.low) * t, at.z + RIGHT.z * across, SPARKS.size * (1 - 0.4 * t), mine.clear * Math.min(1, t * 5, (1 - t) * 2.5));
      }
      sparks.done(shows && !calls ? SPARKS.many : 0);
      // Nothing of it floats over a stone that someone reads.
      lights.mesh.visible = sparks.mesh.visible = !isReading();
    },
  };
}

export const wim = { live } satisfies FeatureView;
