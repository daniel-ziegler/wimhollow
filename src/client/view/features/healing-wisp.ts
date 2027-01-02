// Draws the Healing Wisp (rules/features/healing-wisp.ts): a small green light leaves you to the side, swings over to whoever it is for, and winds around them as long as it heals.
import * as THREE from 'three';
import { clamp, smooth } from '../../../rules/numbers';
import type { WispNews } from '../../../rules/features/healing-wisp';
import { WISP } from '../../../rules/patch-touch';
import type { Game } from '../../game';
import type { FeatureView, Scene } from './scene';
import { Wisps, wispTint, type Wisp } from './wisps';

const TINT = wispTint(0xfffff0, 0xcdf987, 0x62c46e), BIG = 0.4, LONG = 1.5, FADES = 350;
interface Light { by: number; to: number; at: number; ends: number; side: number; seed: number; was: THREE.Vector3 | null }
function live(game: Game): Scene {
  const wisps = new Wisps(), group = new THREE.Group(), spot = new THREE.Vector3(), from = new THREE.Vector3(), around = new THREE.Vector3();
  let lights: Light[] = [];
  group.add(wisps.mesh);
  return {
    group,
    welcome() { lights = []; },
    news(message) {
      const { by, to, ms } = message as unknown as WispNews, now = performance.now(), had = lights.find(l => l.to === to);
      // One that is there already stays longer.
      if (had) { had.ends = now + ms; return; }
      lights.push({ by, to, at: now, ends: now + ms, side: Math.random() < 0.5 ? 1 : -1, seed: Math.random() * 9, was: null });
    },
    frame(now) {
      const shown: Wisp[] = [];
      lights = lights.filter(l => {
        const by = game.people.get(l.by)?.shown, to = game.people.get(l.to)?.shown;
        if (!to || now > l.ends) return false;
        const old = now - l.at, turn = l.seed + old / 330 * l.side, way = smooth(clamp(old / WISP.flies));
        around.set(to.x + Math.cos(turn) * 0.62, 0.85 + Math.sin(old / 520) * 0.3, to.z + Math.sin(turn) * 0.62);
        if (way < 1 && by) {
          // Out to one side first, and then over.
          const dir = Math.atan2(to.x - by.x, to.z - by.z) + Math.PI / 2 * l.side, bow = Math.sin(Math.PI * way) * 1.1;
          from.set(by.x + Math.sin(dir) * bow, 0.8 + Math.sin(Math.PI * way) * 0.5, by.z + Math.cos(dir) * bow); spot.lerpVectors(from, around, way);
        } else spot.copy(around);
        const was = l.was ?? spot.clone(), dx = spot.x - was.x, dz = spot.z - was.z, flat = Math.hypot(dx, dz);
        shown.push({ x: spot.x, y: spot.y, z: spot.z, dir: Math.atan2(dx, dz), rises: flat > 1e-4 ? Math.max(-1, Math.min(1, (spot.y - was.y) / flat)) : 0, big: BIG, long: LONG, seed: l.seed, gone: clamp(1 - (l.ends - now) / FADES), tint: TINT });
        l.was = was.copy(spot);
        return true;
      });
      wisps.show(shown, now);
    },
  };
}
export const healingWisp = { live } satisfies FeatureView;
