// The attack on the base: what flies off when an imp hits a plant or building. combat.ts draws the imps.
import * as THREE from 'three';
import type { WaveNews } from '../../../rules/features/waves';
import type { FeatureView, Scene } from './scene';

const WOOD = 0xdba468, CREAM = 0xfff3c0, PINK = 0xe27fa6;
interface Bit { mesh: THREE.Mesh; x: number; y: number; z: number; up: number; age: number; life: number }

function live(): Scene {
  const group = new THREE.Group(), bits: Bit[] = [];
  const shape = new THREE.TetrahedronGeometry(0.09), paints = new Map<number, THREE.MeshBasicMaterial>();
  const plain = (color: number) => paints.get(color) ?? paints.set(color, new THREE.MeshBasicMaterial({ color })).get(color)!;
  const burst = (x: number, y: number, z: number, color: number, count: number) => {
    for (let i = 0; i < count; i++) {
      const way = (i / count) * Math.PI * 2 + Math.random(), fast = 1.2 + Math.random() * 1.6, mesh = new THREE.Mesh(shape, plain(i % 3 ? color : CREAM));
      mesh.position.set(x, y, z); mesh.renderOrder = 3; group.add(mesh);
      bits.push({ mesh, x: Math.sin(way) * fast, y, z: Math.cos(way) * fast, up: 1.6 + Math.random() * 1.6, age: 0, life: 0.4 + Math.random() * 0.25 });
    }
  };
  return {
    group,
    news(news) {
      const m = news as WaveNews;
      if (m.t === 'thud') burst(m.x, 0.6, m.z, WOOD, m.broke ? 20 : 6);
      else if (m.t === 'over') for (const [x, z] of m.left) burst(x, 0.4, z, PINK, 10);
    },
    frame(_now, elapsed) {
      const seconds = Math.min(elapsed, 100) / 1000;
      for (let i = bits.length - 1; i >= 0; i--) {
        const bit = bits[i]!;
        bit.age += seconds; bit.up -= 9 * seconds; bit.y = Math.max(0.04, bit.y + bit.up * seconds);
        bit.mesh.position.set(bit.mesh.position.x + bit.x * seconds, bit.y, bit.mesh.position.z + bit.z * seconds);
        bit.mesh.rotation.set(bit.age * 9, bit.age * 7, 0);
        bit.mesh.scale.setScalar(Math.max(0.01, 1 - bit.age / bit.life));
        if (bit.age > bit.life) { group.remove(bit.mesh); bits.splice(i, 1); }
      }
    },
  };
}

export const waves = { live } satisfies FeatureView;
