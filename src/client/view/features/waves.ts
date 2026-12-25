// The attack on the base: the imps, swings and hits.
import * as THREE from 'three';
import type { WaveNews } from '../../../rules/features/waves';
import type { Game } from '../../game';
import type { FeatureView, Scene } from './scene';
import { ImpFigure } from './waves-imp';

const LAMPLIGHT = 0xffdf86, CREAM = 0xfff3c0, PINK = 0xe27fa6, WOOD = 0xdba468, CORAL = 0xf0634a;
interface Bit { mesh: THREE.Mesh; x: number; y: number; z: number; up: number; age: number; life: number }

function live(game: Game): Scene {
  const group = new THREE.Group(), imps = new Map<number, ImpFigure>(), bits: Bit[] = [], swings: { mesh: THREE.Mesh; player: number; age: number }[] = [];

  const bitShape = new THREE.TetrahedronGeometry(0.09), paints = new Map<number, THREE.MeshBasicMaterial>();
  const plain = (color: number) => paints.get(color) ?? paints.set(color, new THREE.MeshBasicMaterial({ color })).get(color)!;
  const burst = (x: number, y: number, z: number, color: number, count: number) => {
    for (let i = 0; i < count; i++) {
      const way = (i / count) * Math.PI * 2 + Math.random(), fast = 1.2 + Math.random() * 1.6, mesh = new THREE.Mesh(bitShape, plain(i % 3 ? color : CREAM));
      mesh.position.set(x, y, z); mesh.renderOrder = 3; group.add(mesh);
      bits.push({ mesh, x: Math.sin(way) * fast, y, z: Math.cos(way) * fast, up: 1.6 + Math.random() * 1.6, age: 0, life: 0.4 + Math.random() * 0.25 });
    }
  };
  const arc = new THREE.RingGeometry(0.75, 1.5, 24, 1, Math.PI / 2 - 1.25, 2.5).rotateX(Math.PI / 2);
  const slash = new THREE.MeshBasicMaterial({ color: CREAM, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false });

  const forget = (id: number) => { const imp = imps.get(id); if (imp) { group.remove(imp.group); imps.delete(id); } };
  const clear = () => { for (const id of [...imps.keys()]) forget(id); };

  return {
    group,
    welcome: clear,
    news(news) {
      const m = news as WaveNews;
      switch (m.t) {
        case 'attack': if (m.seconds) for (const id of [...imps.keys()]) forget(id); break;
        case 'imps': {
          const here = new Set(m.imps.map(([id]) => id));
          for (const id of [...imps.keys()]) if (!here.has(id)) forget(id);
          for (const [id, x, z, facing, doing] of m.imps) {
            let imp = imps.get(id);
            if (!imp) { imps.set(id, imp = new ImpFigure(x, z, facing)); group.add(imp.group); burst(x, 0.1, z, PINK, 6); }
            imp.goal = { x, z, facing, doing };
          }
          break;
        }
        case 'hit': {
          imps.get(m.id)?.hurt();
          burst(m.x, 0.5, m.z, m.down ? PINK : LAMPLIGHT, m.down ? 16 : 6);
          if (m.down) forget(m.id);
          break;
        }
        case 'thud': burst(m.x, 0.6, m.z, WOOD, m.broke ? 20 : 5); break;
        case 'ouch': { const person = game.people.get(m.player); if (person) burst(person.shown.x, 0.8, person.shown.z, CORAL, 8); break; }
        case 'swing': {
          const mesh = new THREE.Mesh(arc, slash.clone());
          mesh.rotation.y = m.way; mesh.renderOrder = 3; group.add(mesh);
          swings.push({ mesh, player: m.player, age: 0 });
          break;
        }
        case 'over': for (const imp of imps.values()) burst(imp.goal.x, 0.4, imp.goal.z, PINK, 10); clear(); break;
      }
    },
    frame(now, elapsed) {
      const seconds = Math.min(elapsed, 100) / 1000;
      for (const imp of imps.values()) imp.frame(seconds);

      for (let i = bits.length - 1; i >= 0; i--) {
        const bit = bits[i]!;
        bit.age += seconds; bit.up -= 9 * seconds; bit.y = Math.max(0.04, bit.y + bit.up * seconds);
        bit.mesh.position.set(bit.mesh.position.x + bit.x * seconds, bit.y, bit.mesh.position.z + bit.z * seconds);
        bit.mesh.rotation.set(bit.age * 9, bit.age * 7, 0);
        bit.mesh.scale.setScalar(Math.max(0.01, 1 - bit.age / bit.life));
        if (bit.age > bit.life) { group.remove(bit.mesh); bits.splice(i, 1); }
      }
      for (let i = swings.length - 1; i >= 0; i--) {
        const swing = swings[i]!, person = game.people.get(swing.player), paint = swing.mesh.material as THREE.MeshBasicMaterial;
        swing.age += seconds;
        if (person) swing.mesh.position.set(person.shown.x, 0.5, person.shown.z);
        swing.mesh.scale.setScalar(0.8 + Math.min(1, swing.age / 0.1) * 0.2);
        paint.opacity = 0.8 * Math.max(0, 1 - swing.age / 0.2);
        if (swing.age > 0.2 || !person) { group.remove(swing.mesh); paint.dispose(); swings.splice(i, 1); }
      }
    },
  };
}

export const waves = { live } satisfies FeatureView;
