// Energy that someone let go with Shift, around them for as long as it lasts: quick yellow sparks that rise in a Rush, and heavy blue drops that circle low in a Surge. A ring runs outward as it begins.
import * as THREE from 'three';
import type { ReleaseNews } from '../../../rules/features/release';
import type { Energy } from '../../../rules/spirit';
import type { Game } from '../../game';
import type { FeatureView, Scene } from './scene';

/** many: how many bits. turns: how often they go around each second. rises: how far up they go, in tiles, before they begin again. Yellow and blue also differ in shape. */
const LOOKS: Record<Energy, { color: string; rim: string; many: number; size: number; tall: number; turns: number; out: number; low: number; rises: number }> = {
  yellow: { color: '#ffe36a', rim: '#f0a63c', many: 9, size: 0.07, tall: 1.9, turns: 0.9, out: 0.5, low: 0.15, rises: 1.3 },
  blue: { color: '#7cc4ff', rim: '#2f7fe0', many: 5, size: 0.13, tall: 1.3, turns: 0.45, out: 0.62, low: 0.75, rises: 0 },
};
const TAU = Math.PI * 2, RING = 420, GOES = 260;
interface Aura { kind: Energy; at: number; ends: number; group: THREE.Group; bits: THREE.Mesh[]; ring: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>; halo: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial> }

function live(game: Game): Scene {
  const group = new THREE.Group(), auras = new Map<number, Aura>(), bit = new THREE.OctahedronGeometry(1);
  const flat = (inner: number, color: string) => { const m = new THREE.Mesh(new THREE.RingGeometry(inner, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false })); m.position.y = 0.08; m.renderOrder = 3; return m; };
  const paints = Object.fromEntries(Object.entries(LOOKS).map(([k, l]) => [k, [new THREE.MeshBasicMaterial({ color: l.color }), new THREE.MeshBasicMaterial({ color: l.rim })]])) as Record<Energy, [THREE.MeshBasicMaterial, THREE.MeshBasicMaterial]>;
  const drop = (who: number) => { const a = auras.get(who); if (!a) return; group.remove(a.group); for (const m of [a.ring, a.halo]) { m.geometry.dispose(); m.material.dispose(); } auras.delete(who); };
  return {
    group,
    welcome() { for (const who of [...auras.keys()]) drop(who); },
    news(news) {
      const { by, kind, ms } = news as unknown as ReleaseNews, now = performance.now(), had = auras.get(by);
      if (!ms) { if (had) had.ends = Math.min(had.ends, now + GOES); return; }
      drop(by);
      const look = LOOKS[kind], ring = flat(0.86, look.color), halo = flat(0.8, look.rim), all = new THREE.Group();
      const bits = Array.from({ length: look.many }, (_, i) => { const m = new THREE.Mesh(bit, paints[kind][i % 2]); all.add(m); return m; });
      all.add(ring, halo); group.add(all);
      auras.set(by, { kind, at: now, ends: now + ms, group: all, bits, ring, halo });
    },
    frame(now) {
      for (const [who, a] of auras) {
        const at = game.people.get(who)?.shown;
        if (!at || now >= a.ends) { drop(who); continue; }
        const look = LOOKS[a.kind], age = (now - a.at) / 1000, shown = Math.min(1, age * 6) * Math.min(1, (a.ends - now) / GOES), run = Math.min(1, (now - a.at) / RING);
        a.group.position.set(at.x, 0, at.z);
        a.ring.visible = run < 1; a.ring.scale.setScalar(0.4 + 1.9 * (1 - (1 - run) ** 3)); a.ring.material.opacity = 0.9 * (1 - run * run);
        a.halo.scale.setScalar(0.62 + 0.03 * Math.sin(age * 7)); a.halo.material.opacity = 0.75 * shown;
        a.bits.forEach((m, i) => {
          const k = (age * 0.9 + i / look.many) % 1, turn = age * look.turns * TAU + i / look.many * TAU, size = look.size * shown * (look.rises ? Math.sin(Math.PI * k) : 1);
          m.position.set(Math.sin(turn) * look.out, look.low + (look.rises ? k * look.rises : 0.08 * Math.sin(age * 3 + i * 2)), Math.cos(turn) * look.out);
          m.scale.set(size, size * look.tall, size); m.rotation.y = turn;
        });
      }
    },
  };
}
export const release = { live: game => (game.gear ? live(game) : { group: new THREE.Group() }) } satisfies FeatureView;
