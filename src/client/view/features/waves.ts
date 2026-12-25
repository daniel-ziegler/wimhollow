// The attack on the lantern: its light on the ground, the imps, swings and hits.
import * as THREE from 'three';
import type { WaveNews } from '../../../rules/features/waves';
import type { Game } from '../../game';
import type { FeatureView, Scene } from './scene';
import { ImpFigure } from './waves-imp';

const GOLD = 0xf2b63d, LAMPLIGHT = 0xffdf86, CREAM = 0xfff3c0, PINK = 0xe27fa6, WOOD = 0xdba468;
interface Bit { mesh: THREE.Mesh; x: number; y: number; z: number; up: number; age: number; life: number }

function live(game: Game): Scene {
  const group = new THREE.Group(), imps = new Map<number, ImpFigure>(), bits: Bit[] = [], swings: { mesh: THREE.Mesh; player: number; age: number }[] = [];
  const pools = new Map<number, THREE.Group>();
  let attack: Extract<WaveNews, { t: 'attack' }> | null = null, flash = 0;

  const bitShape = new THREE.TetrahedronGeometry(0.09), paints = new Map<number, THREE.MeshBasicMaterial>();
  const plain = (color: number) => paints.get(color) ?? paints.set(color, new THREE.MeshBasicMaterial({ color })).get(color)!;
  const burst = (x: number, y: number, z: number, color: number, count: number) => {
    for (let i = 0; i < count; i++) {
      const way = (i / count) * Math.PI * 2 + Math.random(), fast = 1.2 + Math.random() * 1.6, mesh = new THREE.Mesh(bitShape, plain(i % 3 ? color : CREAM));
      mesh.position.set(x, y, z); mesh.renderOrder = 3; group.add(mesh);
      bits.push({ mesh, x: Math.sin(way) * fast, y, z: Math.cos(way) * fast, up: 1.6 + Math.random() * 1.6, age: 0, life: 0.4 + Math.random() * 0.25 });
    }
  };
  const disc = new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2);
  const glow = (opacity: number) => new THREE.MeshBasicMaterial({ color: LAMPLIGHT, transparent: true, opacity, depthWrite: false });
  const rings = [glow(0.2), glow(0.24)];
  const arc = new THREE.RingGeometry(0.75, 1.5, 24, 1, Math.PI / 2 - 1.25, 2.5).rotateX(Math.PI / 2);
  const slash = new THREE.MeshBasicMaterial({ color: CREAM, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false });

  const forget = (id: number) => { const imp = imps.get(id); if (imp) { group.remove(imp.group); imps.delete(id); } };
  const clear = () => { for (const id of [...imps.keys()]) forget(id); attack = null; };

  return {
    group,
    welcome: clear,
    news(news) {
      const m = news as WaveNews;
      switch (m.t) {
        case 'attack': attack = m; if (m.seconds) for (const id of [...imps.keys()]) forget(id); break;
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
        case 'thud': {
          const lantern = attack && game.land.things.get(attack.lantern);
          if (lantern && Math.hypot(lantern.x - m.x, lantern.z - m.z) < 0.1) { flash = 1; burst(m.x, 0.7, m.z, GOLD, 5); }
          else burst(m.x, 0.7, m.z, WOOD, m.broke ? 20 : 5);
          break;
        }
        case 'swing': {
          const mesh = new THREE.Mesh(arc, slash.clone());
          mesh.rotation.y = m.way; mesh.renderOrder = 3; group.add(mesh);
          swings.push({ mesh, player: m.player, age: 0 });
          break;
        }
        case 'over': {
          const lantern = attack && game.land.things.get(attack.lantern);
          if (lantern) burst(lantern.x, 0.9, lantern.z, m.won ? GOLD : 0x7d748f, 24);
          clear();
          break;
        }
      }
    },
    frame(now, elapsed) {
      const seconds = Math.min(elapsed, 100) / 1000;
      flash *= Math.exp(-seconds * 7);
      for (const imp of imps.values()) imp.frame(seconds);

      for (const lantern of game.land.things.values()) {
        if (lantern.kind !== 'ember_lantern' || !lantern.state.lit || pools.has(lantern.id)) continue;
        const pool = new THREE.Group();
        pool.add(...rings.map(paint => new THREE.Mesh(disc, paint)));
        pool.position.set(lantern.x, 0.025, lantern.z);
        pool.scale.setScalar(0.01);
        pools.set(lantern.id, pool); group.add(pool);
      }
      for (const [id, pool] of pools) {
        const lit = Boolean(game.land.things.get(id)?.state.lit), full = attack?.lantern === id ? attack.light / attack.full : 1;
        // The light on the ground shrinks as the lantern goes out.
        const size = lit ? 1 + 2.8 * full : 0, was = pool.scale.x, to = was + (size - was) * (1 - Math.exp(-seconds * 6));
        if (!lit && to < 0.03) { group.remove(pool); pools.delete(id); continue; }
        pool.scale.setScalar(to);
        pool.children[0]!.scale.setScalar(1 + Math.sin(now / 420) * 0.03 - flash * 0.25);
        pool.children[1]!.scale.setScalar(0.62 + Math.sin(now / 310) * 0.02 - flash * 0.2);
      }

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
