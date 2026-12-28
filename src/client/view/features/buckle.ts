// The sweep that a borrowed move of the Buckle makes on the ground, and the burst of the Clover Boots. Only in worlds with gear.
import * as THREE from 'three';
import type { BuckleNews } from '../../../rules/features/buckle';
import { fightOf } from '../../fight';
import type { Game } from '../../game';
import { Ribbon } from '../../pack/vine';
import type { FeatureView, Scene } from './scene';

/** How long it runs outward, in milliseconds. */
const RUNS = 340;
/** A light edge and a deeper color behind it. */
const COLORS = { none: ['#fff3c4', '#e8b84a'], heals: ['#e4ffc9', '#5fc77a'], fire: ['#ffe28a', '#f0634a'], lightning: ['#ffffff', '#86c4f8'], life: ['#f1ffb8', '#5fd23a'], wind: ['#f2fffa', '#5cc4b8'], shadow: ['#e2b8ff', '#6a35a8'], radiance: ['#fffbe0', '#f2b93a'] } as const;
/** The cut above the ground, in the Buckle's own colors: how long it takes, how high it is and half its width, in tiles. */
const CUT = { runs: 260, high: 0.55, wide: 0.13, tail: 0.6 }, TEAL = ['#17697c', '#3dbcc4', '#f4fffc'];
/** From the camera into the world. */
const EYE = new THREE.Vector3(0, 0, -1).applyQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.7, 0.733, 0, 'YXZ')));
interface Sweep { cut: Ribbon | null; news: BuckleNews; at: number; reach: number; meshes: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>[] }

function live(game: Game): Scene {
  const group = new THREE.Group(), fight = fightOf(game), sweeps: Sweep[] = [];
  const drop = ({ meshes, cut }: Sweep) => { if (cut) { group.remove(cut.mesh); cut.dispose(); } for (const m of meshes) { group.remove(m); m.geometry.dispose(); m.material.dispose(); } };
  return {
    group,
    welcome() { sweeps.splice(0).forEach(drop); },
    news(news) {
      const m = news as unknown as BuckleNews, colors = COLORS[m.element ?? (m.heals ? 'heals' : 'none')];
      const meshes = ([[0.88, colors[0]], [0.68, colors[1]]] as const).map(([inner, color], i) => {
        // The ring is made flat, where angles run from +x toward -z. dir runs from +z toward +x.
        const mesh = new THREE.Mesh(new THREE.RingGeometry(inner, i ? 0.88 : 1, 64, 1, m.dir - Math.PI / 2 - m.arc, m.arc * 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, side: THREE.DoubleSide, forceSinglePass: true, depthWrite: false }));
        mesh.position.set(m.x, 0.09, m.z); mesh.renderOrder = 3; mesh.scale.setScalar(0.2); group.add(mesh);
        return mesh;
      });
      const cut = m.heals ? null : new Ribbon(TEAL);
      if (cut) { cut.mesh.visible = false; group.add(cut.mesh); }
      sweeps.push({ cut, news: m, at: performance.now(), reach: m.reach, meshes });
      if (!m.heals) fight.note({ t: 'clink', by: m.by, x: m.x, z: m.z, dir: m.dir, weapon: 'fists', heavy: false });
    },
    frame(now) {
      for (let i = sweeps.length - 1; i >= 0; i--) {
        const s = sweeps[i]!, t = Math.max(0, (now - s.at) / RUNS);
        if (t >= 1) { drop(s); sweeps.splice(i, 1); continue; }
        const q = (now - s.at) / CUT.runs * (1 + CUT.tail), { x, z, dir, arc } = s.news;
        s.cut?.show(k => { const a = dir - arc + k * arc * 2; return new THREE.Vector3(x + Math.sin(a) * s.reach * 0.75, CUT.high, z + Math.cos(a) * s.reach * 0.75); }, Math.max(0, q - CUT.tail), Math.min(1, q), k => CUT.wide * Math.sin(Math.PI * k), EYE);
        for (const [j, mesh] of s.meshes.entries()) { mesh.scale.setScalar(0.35 + (s.reach - 0.35) * (1 - (1 - t) ** 3)); mesh.material.opacity = (j ? 0.55 : 0.95) * (1 - t * t); }
      }
    },
  };
}

export const buckle = { live: game => (game.gear ? live(game) : { group: new THREE.Group() }) } satisfies FeatureView;
