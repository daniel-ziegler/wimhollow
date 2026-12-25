// The attack on the base: what flies off when an imp hits something, and what a thief carries. combat.ts draws the imps.
import * as THREE from 'three';
import type { WaveNews } from '../../../rules/features/waves';
import { isItemId, type ItemId } from '../../../rules/items';
import { fightOf } from '../../fight';
import type { Game } from '../../game';
import { Batch } from '../ink';
import { ITEM_SHAPES } from '../items';
import type { FeatureView, Scene } from './scene';

const WOOD = 0xdba468, CREAM = 0xfff3c0, PINK = 0xe27fa6, LEAF = 0xa3c763;
interface Bit { mesh: THREE.Mesh; x: number; y: number; z: number; up: number; age: number; life: number }

function live(game: Game): Scene {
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
  // Over the head of a thief, and above its health.
  const carried = new Map<number, ItemId>(), batches = new Map<ItemId, Batch[]>(), spot = new THREE.Object3D();
  const batchesOf = (item: ItemId) => {
    let made = batches.get(item);
    if (!made) {
      const { solid, glow } = ITEM_SHAPES[item]();
      batches.set(item, made = [...(solid ? [new Batch(solid)] : []), ...(glow ? [new Batch(glow, true)] : [])]);
      for (const batch of made) group.add(batch.group);
    }
    return made;
  };
  const carry = (now: number) => {
    const places = new Map<ItemId, THREE.Matrix4[]>([...batches.keys()].map(item => [item, []]));
    for (const [id, item] of carried) {
      const imp = fightOf(game).imps.get(id);
      if (!imp || imp.hp <= 0) continue;
      spot.position.set(imp.x, 1.5 + Math.sin(now / 160) * 0.05, imp.z); spot.rotation.y = now / 700; spot.scale.setScalar(1.35); spot.updateMatrix();
      batchesOf(item);
      const list = places.get(item);
      if (list) list.push(spot.matrix.clone()); else places.set(item, [spot.matrix.clone()]);
    }
    for (const [item, list] of places) for (const batch of batchesOf(item)) batch.place(list);
  };
  return {
    group,
    welcome() { carried.clear(); },
    news(news) {
      const m = news as WaveNews;
      if (m.t === 'thud') burst(m.x, m.leaf ? 0.35 : 0.6, m.z, m.leaf ? LEAF : WOOD, m.broke ? 20 : m.leaf ? 12 : 6);
      else if (m.t === 'loot') { if (isItemId(m.item)) carried.set(m.imp, m.item); }
      else if (m.t === 'over') { carried.clear(); for (const [x, z] of m.left) burst(x, 0.4, z, PINK, 10); }
    },
    frame(now, elapsed) {
      carry(now);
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
