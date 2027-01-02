// Draws the Healing Wisp, what jumps on by a Honey Drop, and the candles of a Candle (rules/features/healing-wisp.ts). The wisp: a small green light leaves you to the side, swings over to whoever it is for, and winds around them as long as it heals.
import * as THREE from 'three';
import { clamp, smooth } from '../../../rules/numbers';
import type { MoreNews, WispNews } from '../../../rules/features/healing-wisp';
import { WISP } from '../../../rules/patch-touch';
import { fightOf } from '../../fight';
import type { Game } from '../../game';
import { airOf } from '../wind/wind';
import { tintOf } from '../wind/looks';
import type { FeatureView, Scene } from './scene';
import { Wisps, wispTint, type Wisp } from './wisps';

const TINT = wispTint(0xfffff0, 0xcdf987, 0x62c46e), BIG = 0.4, LONG = 1.5, FADES = 350;
/** One that jumped on is a smaller, fainter copy. */
const SMALL = { big: 0.62, gone: 0.35 };
/** A hit that jumped on: a small, faint cut of the same air at the next one, a moment later. */
const CUT = { waits: 0, far: 1.3, arc: 0.85, deep: 0.34, ms: 90 };
/** One small flame for each source, so that people see how many candles burn: beside the head, left and right in turn, because the health bar is over it. */
const CANDLE = { tint: wispTint(0xfffbe0, 0xffd257, 0xf07a1c), big: 0.27, long: 0.6, high: 1.1, beside: 0.6, apart: 0.36, fades: 300 };
interface Cut { at: number; x: number; z: number; dir: number; by: number }
interface Light { small: boolean; by: number; to: number; at: number; ends: number; side: number; seed: number; was: THREE.Vector3 | null }
function live(game: Game): Scene {
  const wisps = new Wisps(), group = new THREE.Group(), spot = new THREE.Vector3(), from = new THREE.Vector3(), around = new THREE.Vector3();
  let lights: Light[] = [], cuts: Cut[] = [];
  const candles = new Map<number, number[]>();
  group.add(wisps.mesh);
  return {
    group,
    welcome() { lights = []; cuts = []; candles.clear(); },
    news(message) {
      const more = message as unknown as MoreNews, now = performance.now();
      if ('candles' in more) { candles.set(more.candles, more.left.map(ms => now + ms)); return; }
      if ('cuts' in more) { cuts.push({ at: now + CUT.waits, x: more.tx, z: more.tz, dir: Math.atan2(more.tx - more.x, more.tz - more.z), by: more.cuts }); return; }
      const { by, to, ms, small = false } = message as unknown as WispNews, had = lights.find(l => l.to === to && l.small === small);
      // One that is there already stays longer.
      if (had) { had.ends = now + ms; return; }
      lights.push({ small, by, to, at: now, ends: now + ms, side: Math.random() < 0.5 ? 1 : -1, seed: Math.random() * 9, was: null });
    },
    frame(now) {
      const shown: Wisp[] = [];
      cuts = cuts.filter(c => {
        if (now < c.at) return true;
        const weapon = game.people.get(c.by) && fightOf(game).swings.get(c.by)?.weapon;
        // It starts just in front of them and goes through.
        airOf(game).sweep({ x: c.x - Math.sin(c.dir) * CUT.far * 0.7, z: c.z - Math.cos(c.dir) * CUT.far * 0.7, y: 0.6, dir: c.dir, arc: CUT.arc, far: CUT.far, deep: CUT.deep, ms: CUT.ms, back: Math.random() < 0.5, tint: tintOf(weapon ?? 'thorn_sword', null) }, now);
        return false;
      });
      for (const [who, ends] of candles) {
        const at = game.people.get(who)?.shown, lit = ends.filter(e => e > now);
        if (!at || !lit.length) { candles.delete(who); continue; }
        // Each burns straight up.
        lit.forEach((e, i) => { const off = (i % 2 ? -1 : 1) * (CANDLE.beside + Math.floor(i / 2) * CANDLE.apart); shown.push({ x: at.x + off * 0.74, y: CANDLE.high + 0.02 * Math.sin(now / 180 + i), z: at.z - off * 0.67, dir: 0, rises: -9, big: CANDLE.big, long: CANDLE.long, seed: i * 2.3, gone: clamp(1 - (e - now) / CANDLE.fades), tint: CANDLE.tint }); });
      }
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
        shown.push({ x: spot.x, y: spot.y, z: spot.z, dir: Math.atan2(dx, dz), rises: flat > 1e-4 ? Math.max(-1, Math.min(1, (spot.y - was.y) / flat)) : 0, big: l.small ? BIG * SMALL.big : BIG, long: l.small ? LONG * SMALL.big : LONG, seed: l.seed, gone: Math.max(l.small ? SMALL.gone : 0, clamp(1 - (l.ends - now) / FADES)), tint: TINT });
        l.was = was.copy(spot);
        return true;
      });
      wisps.show(shown, now);
    },
  };
}
export const healingWisp = { live } satisfies FeatureView;
