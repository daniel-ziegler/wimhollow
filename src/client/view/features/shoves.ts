// The air that a bash with the Acorn Shield pushes ahead of it: a short broad front out of each, and a larger one out of the charge at the end of its combo.
import * as THREE from 'three';
import { moveIn } from '../../../rules/features/combat';
import { clamp, smooth } from '../../../rules/numbers';
import { fightOf, msOf, type Swing } from '../../fight';
import type { Game } from '../../game';
import { hush } from '../../others';
import { elementsOf } from '../../elements';
import { tintOf } from '../wind/looks';
import { airOf, type RibbonPoint } from '../wind/wind';

/** How far each of them gets, in tiles, how long it is there, and how broad and thick it is next to the first. */
const GUSTS = [{ far: 1.9, ms: 210, big: 1 }, { far: 1.9, ms: 210, big: 1 }, { far: 2.7, ms: 290, big: 1.35 }] as const;

/** Call what it returns once in every picture. */
export function shoves(game: Game): (now: number) => void {
  const fight = fightOf(game), pushed = new WeakSet<Swing>();
  let gusts: { at: number; x: number; z: number; dir: number; by: number; which: (typeof GUSTS)[number] }[] = [];
  return now => {
    for (const [who, swing] of fight.swings) {
      const which = swing.weapon === 'acorn_shield' ? GUSTS[swing.move] : undefined;
      if (!which || pushed.has(swing) || msOf(swing, now) < moveIn(swing.weapon, swing.move, swing.finale).contact - 25) continue;
      pushed.add(swing); const at = game.people.get(who)?.shown; if (!at || !fight.busy(who, now) || fight.down.has(who)) continue;
      gusts.push({ at: now, x: at.x + Math.sin(swing.dir) * 0.3, z: at.z + Math.cos(swing.dir) * 0.3, dir: swing.dir, by: who, which });
    }
    gusts = gusts.filter(g => now - g.at < g.which.ms);
    for (const { at, x, z, dir, by, which: { far: most, ms, big } } of gusts) {
      const q = clamp((now - at) / ms), goes = 1 - (1 - q) ** 2.6, r = 0.55 + (most - 0.55) * goes, half = (0.6 + 0.25 * goes) * (1 + (big - 1) * 0.4), tint = tintOf('acorn_shield', elementsOf(game).edges.get(by));
      hush(by !== game.you);
      // One broad front, and a thinner one that comes after it.
      for (const [back, wide, strong] of [[0, 0.34 * big, 1], [0.34, 0.14 * big, 0.75]] as const) {
        const points: RibbonPoint[] = [], parts = 18, far = Math.max(0.3, r - back * goes);
        for (let i = 0; i <= parts; i++) { const s = i / parts, a = dir + (s * 2 - 1) * half * (1 - back * 0.5); points.push({ p: new THREE.Vector3(x + Math.sin(a) * far, 0.55, z + Math.cos(a) * far), gone: s * 2 * half * far, age: 0.15 + 0.75 * q, wide: wide * Math.sin(Math.PI * clamp(0.03 + 0.94 * s)) ** 0.8 * (1 - 0.55 * q) }); }
        airOf(game).ribbon(points, strong * (1 - smooth(clamp((q - 0.55) / 0.45))), 0.3 + back, tint);
      }
      hush(false);
    }
  };
}
