// The fireballs that people throw. They are the same fire as the Wartlock's, only smaller and calmer.
import * as THREE from 'three';
import { FIREBALL, type FireballNews } from '../../../rules/features/fireball';
import { fightOf } from '../../fight';
import { fireballsOf } from '../../fireball';
import type { Game } from '../../game';
import { Fire } from '../fire';
import { COLORS } from '../palette';
import type { FeatureView, Scene } from './scene';

const HIGH = 0.72, SIZE = 1.05;
/** The throw: the free hand shoots out, stays there for a moment and comes back. In milliseconds. */
const OUT = 70, HOLD = 210, OVER = 400;
/** How long the ring of an explosion lasts, in seconds. */
const RING = 0.3;

interface Ball { x: number; z: number; way: number; age: number }

function live(game: Game): Scene {
  const group = new THREE.Group(), fire = new Fire(true), balls = new Map<number, Ball>(), mine = fireballsOf(game), fight = fightOf(game);
  const ring = new THREE.RingGeometry(0.86, 1, 48).rotateX(-Math.PI / 2), rings: { mesh: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>; age: number }[] = [];
  group.add(fire.mesh);
  return {
    group,
    welcome() { balls.clear(); },
    news(message) {
      const m = message as FireballNews;
      if (m.t === 'ball') {
        balls.set(m.id, { x: m.x, z: m.z, way: m.way, age: 0 });
        if (m.by !== game.you) mine.cast(m.by, m.way, performance.now());
        return;
      }
      balls.delete(m.id);
      fire.burst({ x: m.x, y: 0.5, z: m.z }, 0.78);
      const mesh = new THREE.Mesh(ring, new THREE.MeshBasicMaterial({ color: COLORS.golds[3], transparent: true, depthWrite: false }));
      mesh.position.set(m.x, 0.1, m.z); mesh.renderOrder = 3; group.add(mesh); rings.push({ mesh, age: 0 });
      fight.note({ t: 'boom', x: m.x, z: m.z });
    },
    frame(now, elapsed) {
      const seconds = Math.min(elapsed, 100) / 1000;
      for (const [id, ball] of balls) {
        const from = { x: ball.x, y: HIGH, z: ball.z }, long = FIREBALL.speed * seconds;
        // Its explosion is on its way by then, unless the news got lost.
        if ((ball.age += seconds) * FIREBALL.speed > FIREBALL.range + 4) { balls.delete(id); continue; }
        if (ball.age * FIREBALL.speed <= FIREBALL.range) { ball.x += Math.sin(ball.way) * long; ball.z += Math.cos(ball.way) * long; }
        fire.ball(from, { x: ball.x, y: HIGH, z: ball.z }, seconds, SIZE);
      }
      for (const [who, { at, dir }] of mine.casts) {
        const person = game.people.get(who), ms = now - at;
        if (!person || ms > OVER) { mine.casts.delete(who); continue; }
        // A blow of the sword goes on, and only the throw's flames show.
        const k = ms < OUT ? ms / OUT : ms < HOLD ? 1 : 1 - (ms - HOLD) / (OVER - HOLD), was = person.pose;
        if (!fight.busy(who, now)) person.pose = {
          ...was, turn: dir, lean: (was?.lean ?? 0) * (1 - k) + 0.2 * k, twist: (was?.twist ?? 0) * (1 - k) - 0.55 * k, stride: (was?.stride ?? 0) * (1 - k) - 0.8 * k,
          arms: [was?.arms?.[0] ?? { up: 0, out: 0 }, { up: Math.max(k, was?.arms?.[1].up ?? 0), out: 1.2 * k }],
        };
        const { x, z } = person.shown;
        fire.hold({ x: x + Math.sin(dir) * 0.5, y: HIGH, z: z + Math.cos(dir) * 0.5 }, seconds, 0.7 * k);
      }
      fire.update(seconds);
      for (let i = rings.length - 1; i >= 0; i--) {
        const r = rings[i]!, t = (r.age += seconds) / RING;
        if (t >= 1) { group.remove(r.mesh); r.mesh.material.dispose(); rings.splice(i, 1); continue; }
        r.mesh.scale.setScalar(FIREBALL.blast * (0.5 + 0.5 * (1 - (1 - t) ** 2))); r.mesh.material.opacity = 0.9 * (1 - t);
      }
    },
  };
}

export const fireball = { live } satisfies FeatureView;
