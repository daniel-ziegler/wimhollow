// Whom a Healer imp is about to mend: a wreath of leaves closes around their feet while it raises its staff. When it is done the leaves fly up around them.
import * as THREE from 'three';
import type { HealerNews } from '../../../rules/features/healer';
import { clamp, out3 } from '../../../rules/numbers';
import { fightOf } from '../../fight';
import type { Game } from '../../game';
import { petal } from '../face';
import { Batch } from '../ink';
import { join, part, put } from '../shapes';
import { FIGURES } from './figures';
import type { FeatureView, Scene } from './scene';

const LEAVES = 9, FLIES = 0.85, TAU = Math.PI * 2;
interface Wreath { on: number; age: number; takes: number }
/** A leaf with a pale rib, along +y from 0. */
const leaf = () => join([part(put(petal(8, 6), [0, 0, 0], [0, 0, 0], [0.085, 0.34, 0.035]), 0x7cc25a), part(put(petal(5, 5), [0, 0.03, 0.02], [0, 0, 0], [0.022, 0.26, 0.03]), 0xe6f6b0)]);

function live(game: Game): Scene {
  const group = new THREE.Group(), batch = new Batch(leaf()), wreaths = new Map<number, Wreath>(), flights: { on: number; age: number }[] = [];
  group.add(batch.group);
  const at = (x: number, y: number, z: number, turn: number, tip: number, size: number) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(tip, turn, 0, 'YXZ')), new THREE.Vector3().setScalar(Math.max(0.001, size)));
  return {
    group,
    welcome() { wreaths.clear(); flights.length = 0; },
    news(news) {
      const m = news as HealerNews;
      if (m.t === 'lights') { wreaths.set(m.by, { on: m.on, age: 0, takes: m.ms / 1000 }); return; }
      wreaths.delete(m.by);
      if (m.on !== undefined) flights.push({ on: m.on, age: 0 });
    },
    frame(_now, elapsed) {
      const seconds = Math.min(elapsed, 100) / 1000, places: THREE.Matrix4[] = [], { imps } = fightOf(game);
      for (const [by, w] of wreaths) {
        const imp = imps.get(w.on), from = imps.get(by);
        w.age += seconds;
        // A hit stopped it, or it is gone.
        if (!imp || !from || w.age > w.takes + 0.5 || (w.age > 0.35 && from.state !== 'swell')) { wreaths.delete(by); continue; }
        const q = clamp(w.age / w.takes), wide = FIGURES[imp.kind].wide + 0.75 - 0.5 * q;
        for (let i = 0; i < LEAVES; i++) { const a = i / LEAVES * TAU + w.age * 1.6; places.push(at(imp.x + Math.sin(a) * wide, 0.04, imp.z + Math.cos(a) * wide, a, 1.1 - 0.9 * q, clamp(w.age / 0.15) * (0.75 + 0.35 * q))); }
      }
      for (let k = flights.length - 1; k >= 0; k--) {
        const f = flights[k]!, imp = imps.get(f.on), q = (f.age += seconds) / FLIES;
        if (!imp || q >= 1) { flights.splice(k, 1); continue; }
        const { wide, tall } = FIGURES[imp.kind];
        for (let i = 0; i < LEAVES; i++) { const a = i / LEAVES * TAU + f.age * 5 + 2, r = wide + 0.25; places.push(at(imp.x + Math.sin(a) * r, 0.05 + out3(q) * tall * (0.75 + 0.25 * (i % 3)), imp.z + Math.cos(a) * r, a + Math.PI / 2, 0.5, 1.1 * (1 - q ** 3))); }
      }
      batch.place(places);
    },
  };
}
export const healer = { live } satisfies FeatureView;
