// The little stars that circle whoever ate a Shooting Star Pie, and fly at enemies. See rules/features/stars.ts.
import * as THREE from 'three';
import { STARS, type StarNews } from '../../../rules/features/stars';
import { clamp } from '../../../rules/numbers';
import { buffsOf } from '../../fed';
import type { Game } from '../../game';
import { Ribbon } from '../../pack/vine';
import { Batch } from '../ink';
import { littleStar } from '../planter-kinds';
import { Bits } from './bits';
import type { FeatureView, Scene } from './scene';

/** How far from someone they circle, how high, how long one round takes, and how long one takes to grow back. Tiles and milliseconds. */
const RING = 0.72, HIGH = 0.95, ROUND = 3600, GROWS = 500;
const GOLD = ['#e08a2c', '#ffd45a', '#fffbe0'], SPARKS = [0xffe27a, 0xfff6cf, 0xffb84a];

/** From the camera into the world. */
const EYE = new THREE.Vector3(0, 0, -1).applyQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.7, 0.733, 0, 'YXZ')));

interface Shot { by: number; star: number; at: number; from: THREE.Vector3; to: THREE.Vector3; back: number; ribbon: Ribbon | null }
function live(game: Game): Scene {
  const group = new THREE.Group(), shapes = new Batch(littleStar(), true), bits = new Bits();
  group.add(shapes.group, bits.mesh);
  let shots: Shot[] = [], before = 0;
  const seat = (at: { x: number; z: number }, star: number, many: number, now: number) => { const a = now / ROUND * Math.PI * 2 + star / many * Math.PI * 2; return new THREE.Vector3(at.x + Math.sin(a) * RING, HIGH + 0.07 * Math.sin(now / 420 + star * 2), at.z + Math.cos(a) * RING); };
  const drop = (shot: Shot) => { if (shot.ribbon) { group.remove(shot.ribbon.mesh); shot.ribbon.dispose(); shot.ribbon = null; } };
  return {
    group, early: true,
    welcome() { shots.forEach(drop); shots = []; },
    news(news) {
      const { by, star, x, z, back } = news as unknown as StarNews, person = game.people.get(by), now = performance.now();
      if (!person) return;
      const ribbon = new Ribbon(GOLD);
      ribbon.mesh.visible = false; group.add(ribbon.mesh);
      shots = shots.filter(s => { const same = s.by === by && s.star === star; if (same) drop(s); return !same; });
      shots.push({ by, star, at: now, from: seat(person.shown, star, Math.max(1, buffsOf(game, by).stars ?? 3), now), to: new THREE.Vector3(x, 0.55, z), back: now + back, ribbon });
    },
    frame(now) {
      const places: THREE.Matrix4[] = [], passed = Math.min(100, now - before);
      before = now;
      for (const { id, shown } of game.people.values()) {
        const many = buffsOf(game, id).stars ?? 0;
        for (let star = 0; star < many; star++) {
          const shot = shots.find(s => s.by === id && s.star === star), grown = shot ? clamp((now - shot.back + GROWS) / GROWS) : 1;
          if (grown > 0) places.push(new THREE.Matrix4().compose(seat(shown, star, many, now), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 0.25 * Math.sin(now / 500 + star))), new THREE.Vector3(1, 1, 1).multiplyScalar(grown * (1 + 0.08 * Math.sin(now / 200 + star)))));
        }
      }
      for (const shot of shots) {
        const k = (now - shot.at) / STARS.flies, at = (q: number) => shot.from.clone().lerp(shot.to, clamp(q) ** 1.5);
        if (!shot.ribbon) continue;
        if (k >= 1.5) { drop(shot); continue; }
        if (k < 1) places.push(new THREE.Matrix4().compose(at(k), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, now * 0.02)), new THREE.Vector3(1.3, 1.3, 1.3)));
        else if (k - passed / STARS.flies < 1) bits.throw('spore', 14, shot.to.x, shot.to.z, 0, Math.PI, 2.6, SPARKS, 0.6, 0.1);
        shot.ribbon.show(at, clamp(k - 0.5), clamp(k), () => 0.07, EYE);
      }
      shots = shots.filter(s => now < s.back);
      shapes.place(places); bits.frame(passed / 1000);
    },
  };
}
export const stars = { live: game => (game.gear ? live(game) : { group: new THREE.Group() }) } satisfies FeatureView;
