// The water of the rain chains: it trickles down while it rains, and in the morning it runs from the basin into the four planters. farming.ts draws these drops with its own.
import * as THREE from 'three';
import { bedOf } from '../../../rules/crops';
import { rainAt } from '../../../rules/rain';
import type { Game } from '../../game';
import { aboveYou } from '../mountain/ground';
import { SOIL } from '../planter';
import { BASIN, BOWL, SPOUT } from '../rain-chain';
import { moment } from '../sky';

/** In milliseconds: how long the plot is watered, how long a drop takes down the chain, and how long one flies from the basin. */
const RUNS = 4200, DOWN = 900, FLIES = 520;

export function chainWater(game: Game) {
  let waters = new Map<number, number>(), ran = new Map<number, number>(), arrived = true;
  const drop = (x: number, y: number, z: number, size = 1) => new THREE.Matrix4().makeScale(size, size, size).setPosition(x, y, z);
  return {
    welcome() { waters = new Map(); ran = new Map(); arrived = true; },
    /** Whether the chain over this plot waters it right now. */
    pours: (bed: number, now: number) => bed > 0 && now - (ran.get(bed) ?? -Infinity) < RUNS + FLIES,
    frame(now: number, falling: THREE.Matrix4[]) {
      const still = new Map<number, number>(), rain = rainAt(moment());
      for (const { id, kind, x, z, state } of game.land.things.values()) {
        if (kind !== 'rain_chain') continue;
        const water = Number(state.water), bed = Number(state.bed), y = aboveYou(x, z);
        if (!arrived && water < (waters.get(id) ?? 0)) ran.set(bed, now);
        still.set(id, water);
        const since = now - (ran.get(bed) ?? -Infinity), runs = since < RUNS, many = runs ? 14 : rain > 0.2 ? 6 : 0;
        // Down the chain, faster and faster between one bellflower and the next.
        for (let i = 0; i < many; i++) { const t = (now / DOWN + i / many) % 1, a = i * 2.4; falling.push(drop(x + Math.sin(a) * 0.045, y + BOWL.y - 0.4 - (BOWL.y - 0.4 - BASIN) * t, z + Math.cos(a) * 0.045, 0.85)); }
        // Into the bowl.
        if (rain > 0.2) for (let i = 0; i < 5; i++) { const t = (now / 420 + i * 0.37) % 1, a = i * 2.4 + Math.floor(now / 420 + i * 0.37) * 1.7, r = 0.26 * Math.sqrt((i * 0.618) % 1); falling.push(drop(x + Math.sin(a) * r, y + BOWL.y - 0.05 + 1.3 * (1 - t), z + Math.cos(a) * r, 0.9)); }
        if (since >= RUNS + FLIES) continue;
        const planter = game.land.things.get(bed);
        if (planter) for (const p of bedOf(game.land.things.values(), planter)) for (let i = 0; i < 16; i++) {
          // One after the other out of the spout, each to a spot of its own.
          const n = Math.floor((since / FLIES) - i / 16), t = (since / FLIES - i / 16) - n, starts = since - t * FLIES;
          if (starts < DOWN * 0.4 || starts > RUNS || t < 0) continue;
          const sx = Math.sign(p.x - x), sz = Math.sign(p.z - z), a = (i + n * 5) * 2.4, r = 0.34 * Math.sqrt(((i + n * 3) * 0.618) % 1), ex = p.x + Math.sin(a) * r, ez = p.z + Math.cos(a) * r, ax = x + sx * SPOUT[0] * 0.7, az = z + sz * SPOUT[2] * 0.7;
          falling.push(drop(ax + (ex - ax) * t, y + SPOUT[1] + (SOIL - SPOUT[1]) * t + 1.5 * t * (1 - t), az + (ez - az) * t));
        }
      }
      waters = still; arrived = false;
    },
  };
}
