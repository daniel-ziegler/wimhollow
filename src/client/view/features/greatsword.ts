// Whom the Wooden Greatsword digs up: they fly over the head of whoever holds it and crash down behind them, and clods of earth fly along. How they swing is in combat.ts. See rules/features/greatsword.ts.
import * as THREE from 'three';
import { TOSS, type TossNews } from '../../../rules/features/greatsword';
import { clamp } from '../../../rules/numbers';
import { fightOf } from '../../fight';
import type { Game } from '../../game';
import { knobsFor, tuned } from '../../tune';
import { Batch } from '../ink';
import { COLORS } from '../palette';
import { join, part, put } from '../shapes';
import type { FeatureView, Scene } from './scene';

const LOOK = tuned('greatsword', 'Toss', { high: 2.7, clods: 6, size: 1 }, { high: ['How high they fly, tiles', 0.5, 6], clods: ['Clods of earth', 0, 16], size: ['Size of the clods', 0.3, 3] });
knobsFor('greatsword', 'Toss: where and how hard', TOSS, { flies: ['Time in the air, ms', 250, 1500], behind: ['Lands so far behind you, tiles', 0.5, 5], spread: ['How far apart they stay', 0, 1.5], part: ['Damage of the fall, times the scoop', 0, 5], splash: ['Damage to whoever they land on', 0, 5], near: ['How close those stand, tiles', 0.3, 3], dizzy: ['How long they are dizzy, ms', 0, 3000] });

/** A lump of earth with grass on its top. */
const clod = () => join([part(put(new THREE.IcosahedronGeometry(0.13, 0).scale(1.15, 0.8, 1), [0, 0, 0], [0.3, 0.4, 0]), 0xb78a63), part(put(new THREE.IcosahedronGeometry(0.09, 0).scale(1.2, 0.5, 1.1), [0.01, 0.08, 0], [0, 0.9, 0.1]), COLORS.grass[1])]);
interface Clod { at: number; ms: number; x: number; z: number; tx: number; tz: number; high: number; size: number; turn: number }

function live(game: Game): Scene {
  const group = new THREE.Group(), fight = fightOf(game), batch = new Batch(clod()), at = new THREE.Vector3(), turn = new THREE.Quaternion(), size = new THREE.Vector3(), angles = new THREE.Euler();
  let clods: Clod[] = [];
  group.add(batch.group);
  return {
    group,
    welcome() { clods = []; },
    news(news) {
      const m = news as TossNews, now = performance.now(), sin = Math.sin(m.dir), cos = Math.cos(m.dir);
      if (m.t === 'down') { fight.note({ t: 'crashed', by: m.by, x: m.x, z: m.z, dir: m.dir, many: 1 }); return; }
      for (const [id, x, z] of m.who) fight.tossed(id, { x, z }, m.ms, m.ends, LOOK.high);
      const x = m.x + sin * 1.5, z = m.z + cos * 1.5;
      fight.note({ t: 'scooped', by: m.by, x, z, dir: m.dir, many: m.who.length });
      for (let i = 0; i < LOOK.clods; i++) {
        const side = (i / Math.max(1, LOOK.clods - 1) - 0.5) * 1.5, far = 0.6 + Math.random() * 2.2;
        clods.push({ at: now, ms: 420 + Math.random() * 260, x: x + cos * side * 0.6, z: z - sin * side * 0.6, tx: x - sin * far + cos * side * 1.5, tz: z - cos * far - sin * side * 1.5, high: 1.1 + Math.random() * 1.1, size: LOOK.size * (0.7 + Math.random() * 0.6), turn: Math.random() * 6 });
      }
    },
    frame(now) {
      if (!clods.length && !batch.group.visible) return;
      clods = clods.filter(c => now - c.at < c.ms + 160); batch.group.visible = clods.length > 0;
      batch.place(clods.map(c => {
        const q = clamp((now - c.at) / c.ms), big = c.size * (1 - clamp((now - c.at - c.ms) / 160));
        return new THREE.Matrix4().compose(at.set(c.x + (c.tx - c.x) * q, 0.06 + c.high * 4 * q * (1 - q), c.z + (c.tz - c.z) * q), turn.setFromEuler(angles.set(c.turn + q * 7, c.turn, 0)), size.setScalar(Math.max(0.001, big)));
      }));
    },
  };
}
export const greatsword = { live: game => (game.gear ? live(game) : { group: new THREE.Group() }) } satisfies FeatureView;
