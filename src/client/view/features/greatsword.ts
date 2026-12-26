// The thorns that the Greatsword raises, and the ice of Frostfang: they break out of the ground one after the other, in a line ahead of the blade, and sink back. See rules/features/greatsword.ts.
import * as THREE from 'three';
import type { Element } from '../../../rules/features/build';
import { BURST, RIFT, type RiftNews } from '../../../rules/features/greatsword';
import { clamp } from '../../../rules/numbers';
import { fightOf } from '../../fight';
import type { Game } from '../../game';
import { Batch } from '../ink';
import { COLORS } from '../palette';
import { crystal, join, part, put } from '../shapes';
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
/** Ice instead of a thorn: one tall crystal, and smaller ones that lean away from it. */
function icicle([low, high]: readonly [number, number]): THREE.BufferGeometry {
  return join([[0, 0, 0.15, 1.05, 0, 0], [0.14, 0.03, 0.1, 0.6, -0.42, 0.5], [-0.15, 0.02, 0.105, 0.68, 0.38, 1], [0.02, 0.13, 0.085, 0.42, -0.1, 0.3]].map(([x, z, wide, tall, lean, turn], i) => part(put(crystal(wide!, tall!), [x!, -0.05, z!], [0.12, turn!, lean!]), i % 2 ? low : high)));
}
/** Its colors without an element. */
const FROST = [0x7cc0ee, 0xdcf4ff] as const;
interface Thorn { ice: boolean; stays: number; burst: boolean; at: number; x: number; z: number; turn: number; lean: number; size: number; look: Look; by: number; dir: number; n: number; up: boolean }

function live(game: Game): Scene {
  const group = new THREE.Group(), fight = fightOf(game), batches = new Map<string, Batch>();
  let thorns: Thorn[] = [];
  const at = new THREE.Vector3(), turn = new THREE.Quaternion(), size = new THREE.Vector3(), angles = new THREE.Euler();
  return {
    group,
    welcome() { thorns = []; },
    news(news) {
      const { by, x, z, dir, far, wide, element, ice = false } = news as RiftNews, now = performance.now(), look: Look = element ?? 'none', count = Math.max(1, Math.round((far - RIFT.from) / APART));
      const kind = look + (ice ? ' ice' : '');
      if (!batches.has(kind)) { const batch = new Batch(ice ? icicle(element ? PAINT[look] : FROST) : bramble(PAINT[look])); batches.set(kind, batch); group.add(batch.group); }
      fight.note({ t: 'rift', by, x: x + Math.sin(dir) * RIFT.from, z: z + Math.cos(dir) * RIFT.from, dir, n: 0, ice });
      for (let i = 0; i <= count; i++) {
        // They stand a little to the left and the right in turn, and grow toward the end.
        const on = RIFT.from + (far - RIFT.from) * i / count, side = (i % 2 ? 1 : -1) * wide * (0.28 + 0.2 * ((i * 0.618) % 1));
        // All of the ice bursts in the same moment.
        thorns.push({ ice, burst: false, stays: ice ? BURST.after - (on - RIFT.from) / RIFT.speed * 1000 - UP : STAYS, at: now + (on - RIFT.from) / RIFT.speed * 1000, x: x + Math.sin(dir) * on + Math.cos(dir) * side, z: z + Math.cos(dir) * on - Math.sin(dir) * side, turn: dir + (i * 1.7) % 1 - 0.5, lean: 0.32, size: (0.72 + 0.4 * i / count) * (wide / RIFT.wide), look, by, dir, n: i + 1, up: false });
      }
    },
    frame(now) {
      thorns = thorns.filter(t => now - t.at < UP + t.stays + (t.ice ? 60 : DOWN));
      for (const [look, batch] of batches) batch.place(thorns.filter(t => t.look + (t.ice ? ' ice' : '') === look && now >= t.at).map(t => {
        if (!t.up) { t.up = true; fight.note({ t: 'rift', by: t.by, x: t.x, z: t.z, dir: t.dir, n: t.n, ice: t.ice }); }
        if (t.ice && !t.burst && now - t.at >= UP + t.stays) { t.burst = true; fight.note({ t: 'burst', by: t.by, x: t.x, z: t.z, dir: t.dir, n: t.n - 1 }); }
        const age = now - t.at, q = clamp(age / UP), sinks = t.ice ? 0 : clamp((age - UP - t.stays) / DOWN), tall = Math.max(0.02, (q < 1 ? 1.25 * q * (2 - q) : 1 + 0.25 * Math.exp(-(age - UP) / 60) * Math.cos((age - UP) / 26)) * (1 - sinks * sinks)),
          // Just before it bursts the ice trembles and swells.
          strains = t.ice ? clamp((age - UP - t.stays + 200) / 200) : 0, wide = t.size * (0.7 + 0.3 * tall) * (1 + 0.22 * strains);
        return new THREE.Matrix4().compose(at.set(t.x + Math.sin(age / 9) * 0.03 * strains, 0, t.z), turn.setFromEuler(angles.set(t.lean, t.turn, 0, 'YXZ')), size.set(wide, t.size * tall, wide));
      }));
    },
  };
}
export const greatsword = { live: game => (game.gear ? live(game) : { group: new THREE.Group() }) } satisfies FeatureView;
