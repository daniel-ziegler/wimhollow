// The fireballs that people throw. How they look is in fireball-looks.ts.
import * as THREE from 'three';
import { FIREBALL, type FireballNews } from '../../../rules/features/fireball';
import { fightOf } from '../../fight';
import { fireballsOf } from '../../fireball';
import type { Game } from '../../game';
import { Fire } from '../fire';
import { Batch } from '../ink';
import { FlatBall, slivers, SOFT, Sparks } from './fireball-looks';
import type { FeatureView, Scene } from './scene';

const HIGH = 0.72, SIZE = 1.05;
/** The throw: the free hand shoots out, stays there for a moment and comes back. In milliseconds. */
const OUT = 70, HOLD = 210, OVER = 400;

interface Ball { x: number; z: number; way: number; age: number; flat: FlatBall | null }

function live(game: Game): Scene {
  const group = new THREE.Group(), fire = new Fire(true), balls = new Map<number, Ball>(), mine = fireballsOf(game), fight = fightOf(game);
  const sparks = new Sparks(), pieces = slivers().map(shape => new Batch(shape, true)), flashes: { x: number; z: number; age: number }[] = [];
  group.add(fire.mesh, ...pieces.map(p => p.group));
  let sparking = false;
  const drop = (id: number) => { const ball = balls.get(id); balls.delete(id); if (ball?.flat) { group.remove(ball.flat.mesh); ball.flat.dispose(); } return ball; };
  return {
    group,
    welcome() { for (const id of [...balls.keys()]) drop(id); },
    news(message) {
      const m = message as FireballNews;
      if (m.t === 'ball') {
        const flat = mine.look === SOFT ? null : new FlatBall(mine.look, m.way);
        if (flat) { flat.show(m.x, HIGH, m.z, 0); group.add(flat.mesh); }
        balls.set(m.id, { x: m.x, z: m.z, way: m.way, age: 0, flat });
        if (m.by !== game.you) mine.cast(m.by, m.way, performance.now());
        return;
      }
      sparks.burst(m.x, 0.6, m.z, drop(m.id)?.way ?? 0); flashes.push({ x: m.x, z: m.z, age: 0 });
      fight.note({ t: 'boom', x: m.x, z: m.z });
    },
    frame(now, elapsed) {
      const seconds = Math.min(elapsed, 100) / 1000;
      for (const [id, ball] of balls) {
        const from = { x: ball.x, y: HIGH, z: ball.z }, long = FIREBALL.speed * seconds;
        // Its explosion is on its way by then, unless the news got lost.
        if ((ball.age += seconds) * FIREBALL.speed > FIREBALL.range + 4) { drop(id); continue; }
        if (ball.age * FIREBALL.speed <= FIREBALL.range) { ball.x += Math.sin(ball.way) * long; ball.z += Math.cos(ball.way) * long; }
        if (ball.flat) { ball.flat.show(ball.x, HIGH, ball.z, ball.age); fire.glow({ x: ball.x, y: HIGH, z: ball.z }, 0.7); } else fire.ball(from, { x: ball.x, y: HIGH, z: ball.z }, seconds, SIZE);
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
        if (mine.look === SOFT) fire.hold({ x: x + Math.sin(dir) * 0.5, y: HIGH, z: z + Math.cos(dir) * 0.5 }, seconds, 0.7 * k);
      }
      for (let i = flashes.length - 1; i >= 0; i--) { const f = flashes[i]!, left = 1 - (f.age += seconds) / 0.3; if (left <= 0) flashes.splice(i, 1); else fire.glow({ x: f.x, y: 0.5, z: f.z }, 1.5 * left * left); }
      fire.update(seconds);
      const places = sparks.step(seconds), some = places.some(p => p.length > 0);
      if (some || sparking) pieces.forEach((p, i) => { p.place(places[i]!); p.group.children[2]!.visible = false; }); // They shine, so they cast no shadow.
      sparking = some;
    },
  };
}

export const fireball = { live } satisfies FeatureView;
