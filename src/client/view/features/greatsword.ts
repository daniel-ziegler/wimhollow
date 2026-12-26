// The thorns that the Greatsword raises: they break out of the ground one after the other, in a line ahead of the blade, and sink back. See rules/features/greatsword.ts.
import * as THREE from 'three';
import type { Element } from '../../../rules/features/build';
import { RIFT, type RiftNews } from '../../../rules/features/greatsword';
import { clamp } from '../../../rules/numbers';
import { fightOf } from '../../fight';
import type { Game } from '../../game';
import { Batch } from '../ink';
import { COLORS } from '../palette';
import { join, part, put } from '../shapes';
import type { FeatureView, Scene } from './scene';

const { plums, leaves } = COLORS;
type Look = Element | 'none';
/** The lower and the upper half of a thorn. */
const PAINT: Record<Look, readonly [number, number]> = { none: [plums[1], plums[3]], fire: [0xc9452b, 0xffb04a], lightning: [0x3f69b8, 0xbfe4ff], life: [0x2f8a57, 0xb6f27a] };
/** Milliseconds: how fast one comes up, how long it stands, and how fast it goes. APART: tiles from one to the next. */
const UP = 95, STAYS = 620, DOWN = 260, APART = 0.4;

/** One bent thorn with a small one on each side and leaves at its foot. */
function bramble([low, high]: readonly [number, number]): THREE.BufferGeometry {
  const spike = (x: number, z: number, long: number, wide: number, lean: number) => [
    part(put(new THREE.CylinderGeometry(wide * 0.62, wide, long * 0.45, 7).translate(0, long * 0.225, 0), [x, -0.05, z], [0.12, 0, lean]), low),
    part(put(new THREE.ConeGeometry(wide * 0.62, long * 0.6, 7).translate(0, long * 0.3, 0), [x - Math.sin(lean) * long * 0.44, -0.05 + Math.cos(lean) * long * 0.44, z + 0.05 * long], [0.3, 0, lean * 0.4]), high),
  ];
  return join([
    ...spike(0, 0, 1, 0.13, -0.08), ...spike(0.17, 0.05, 0.55, 0.085, -0.5), ...spike(-0.17, -0.03, 0.62, 0.09, 0.45),
    ...[0.4, 2.3, 4.4].map(a => part(put(new THREE.ConeGeometry(0.07, 0.26, 4).translate(0, 0.13, 0), [Math.sin(a) * 0.1, 0, Math.cos(a) * 0.1], [1.05, a, 0]), leaves[2])),
  ]);
}
interface Thorn { at: number; x: number; z: number; turn: number; lean: number; size: number; look: Look; by: number; dir: number; n: number; up: boolean }

function live(game: Game): Scene {
  const group = new THREE.Group(), fight = fightOf(game), batches = new Map<Look, Batch>();
  let thorns: Thorn[] = [];
  const at = new THREE.Vector3(), turn = new THREE.Quaternion(), size = new THREE.Vector3(), angles = new THREE.Euler();
  return {
    group,
    welcome() { thorns = []; },
    news(news) {
      const { by, x, z, dir, far, wide, element } = news as RiftNews, now = performance.now(), look: Look = element ?? 'none', count = Math.max(1, Math.round((far - RIFT.from) / APART));
      if (!batches.has(look)) { const batch = new Batch(bramble(PAINT[look])); batches.set(look, batch); group.add(batch.group); }
      fight.note({ t: 'rift', by, x: x + Math.sin(dir) * RIFT.from, z: z + Math.cos(dir) * RIFT.from, dir, n: 0 });
      for (let i = 0; i <= count; i++) {
        // They stand a little to the left and the right in turn, and grow toward the end.
        const on = RIFT.from + (far - RIFT.from) * i / count, side = (i % 2 ? 1 : -1) * wide * (0.28 + 0.2 * ((i * 0.618) % 1));
        thorns.push({ at: now + (on - RIFT.from) / RIFT.speed * 1000, x: x + Math.sin(dir) * on + Math.cos(dir) * side, z: z + Math.cos(dir) * on - Math.sin(dir) * side, turn: dir + (i * 1.7) % 1 - 0.5, lean: 0.32, size: (0.72 + 0.4 * i / count) * (wide / RIFT.wide), look, by, dir, n: i + 1, up: false });
      }
    },
    frame(now) {
      thorns = thorns.filter(t => now - t.at < UP + STAYS + DOWN);
      for (const [look, batch] of batches) batch.place(thorns.filter(t => t.look === look && now >= t.at).map(t => {
        if (!t.up) { t.up = true; fight.note({ t: 'rift', by: t.by, x: t.x, z: t.z, dir: t.dir, n: t.n }); }
        const age = now - t.at, q = clamp(age / UP), sinks = clamp((age - UP - STAYS) / DOWN), tall = Math.max(0.02, (q < 1 ? 1.25 * q * (2 - q) : 1 + 0.25 * Math.exp(-(age - UP) / 60) * Math.cos((age - UP) / 26)) * (1 - sinks * sinks));
        return new THREE.Matrix4().compose(at.set(t.x, 0, t.z), turn.setFromEuler(angles.set(t.lean, t.turn, 0, 'YXZ')), size.set(t.size * (0.7 + 0.3 * tall), t.size * tall, t.size * (0.7 + 0.3 * tall)));
      }));
    },
  };
}
export const greatsword = { live: game => (game.gear ? live(game) : { group: new THREE.Group() }) } satisfies FeatureView;
