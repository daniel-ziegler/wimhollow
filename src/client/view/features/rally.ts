// A great horn that somebody blows: it swells and trembles with its two notes, and each of them rolls out of its mouth through the grass and flowers. The rules are in rules/features/rally.ts, its sound in ui/features/rally.ts.
import * as THREE from 'three';
import type { RallyNews } from '../../../rules/features/rally';
import type { Game } from '../../game';
import type { ForestView } from '../forest/forest';
import { rattleOf } from '../rattle';
import type { FeatureView, Scene } from './scene';

/** Where the mouth of the horn is and where it points, as its shape stands (isle-shapes.ts). */
const MOUTH = { x: 1.26, z: 0.5, way: Math.atan2(1, 0.45) };
/** The waves of air: when each leaves the mouth, how long it runs, in milliseconds, how far, in tiles, and how hard it bends stems. */
const WAVES = [{ at: 60, lasts: 420, far: 4.5, power: 6 }, { at: 560, lasts: 800, far: 8, power: 9 }, { at: 1000, lasts: 800, far: 7, power: 5 }] as const;
/** How wide they open, to each side. */
const WIDE = 0.62;
interface Wave { x: number; z: number; way: number; begins: number; lasts: number; far: number; power: number; was: number }

function live(game: Game): Scene {
  let land: ForestView | null = null, waves: Wave[] = [];
  return {
    group: new THREE.Group(),
    onLand(now) { land = now; waves = []; },
    welcome() { waves = []; },
    news(news) {
      const heard = news as RallyNews, horn = 'blown' in heard ? game.land.things.get(heard.blown) : undefined;
      if (!horn) return;
      const turn = Number(horn.state.turn ?? 0), sin = Math.sin(turn), cos = Math.cos(turn), way = MOUTH.way + turn, now = performance.now();
      rattleOf(game).sound(horn.id, way);
      const x = horn.x + MOUTH.x * cos + MOUTH.z * sin, z = horn.z + MOUTH.z * cos - MOUTH.x * sin;
      for (const { at, ...wave } of WAVES) waves.push({ x, z, way, begins: now + at, ...wave, was: 0 });
    },
    frame(now) {
      if (!waves.length) return;
      for (const w of waves) {
        const q = Math.min(1, (now - w.begins) / w.lasts), to = w.far * (1 - (1 - q) ** 2), { was } = w;
        if (q <= 0 || to <= was) continue;
        w.was = to;
        land?.gust(w.x, w.z, to, (dx, dz, away) => {
          const off = Math.abs(Math.atan2(Math.sin(Math.atan2(dx, dz) - w.way), Math.cos(Math.atan2(dx, dz) - w.way)));
          if (away < was || off > WIDE) return null;
          const k = w.power * (1 - away / w.far) ** 0.6 * (1 - (off / WIDE) ** 2) / Math.max(away, 0.15);
          return [dx * k, dz * k];
        });
      }
      waves = waves.filter(w => w.was < w.far - 0.01);
    },
  };
}
export const rally = { live } satisfies FeatureView;
