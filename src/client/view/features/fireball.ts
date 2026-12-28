// The fireballs that people throw. How they look is in fireball-looks.ts.
import * as THREE from 'three';
import { FIREBALL, type FireballNews } from '../../../rules/features/fireball';
import { kindOf } from '../../../rules/features/kinds';
import { fightOf } from '../../fight';
import { fireballsOf } from '../../fireball';
import type { Game } from '../../game';
import { Fire } from '../fire';
import { Batch } from '../ink';
import { FlatBall, shed, slivers, Sparks } from './fireball-looks';
import type { FeatureView, Scene } from './scene';

const HIGH = 0.72;
/** The throw: the free hand shoots out, stays there for a moment and comes back. In milliseconds. */
const OUT = 70, HOLD = 210, OVER = 400;

interface Ball { x: number; z: number; way: number; age: number; far: number; flat: FlatBall; /** Where it bursts, once the server has said so. */ ends: { x: number; z: number } | null; /** For how long it has waited inside somebody for that, in seconds. */ waits: number }
/** Next to the Wartlock's, which is 1 or more. */
const SIZE = 0.8;
/** So long before it reaches somebody's body it begins to sink into them, in tiles. */
const SINKS = 0.3;
/** The longest it waits inside somebody, in seconds. */
const WAITS = 0.15;

/** How far something still is ahead of it, along its way. */
const ahead = ({ x, z, way }: Ball, to: { x: number; z: number }) => (to.x - x) * Math.sin(way) + (to.z - z) * Math.cos(way);

function live(game: Game): Scene {
  const group = new THREE.Group(), fire = new Fire(), balls = new Map<number, Ball>(), mine = fireballsOf(game), fight = fightOf(game);
  const sparks = new Sparks(), pieces = slivers().map(shape => new Batch(shape, true));
  group.add(fire.mesh, ...pieces.map(p => p.group));
  let sparking = false;
  const drop = (id: number) => { const ball = balls.get(id); balls.delete(id); if (ball) { group.remove(ball.flat.mesh); ball.flat.dispose(); } return ball; };
  const burst = (m: { x: number; z: number }, way: number) => {
    sparks.burst(m.x, 0.6, m.z, way); fire.wink({ x: m.x, y: 0.5, z: m.z });
    const hit = [...fight.imps.values()].find(i => Math.hypot(i.x - m.x, i.z - m.z) < kindOf(i).radius + 0.75), big = [...game.land.bodies].find(b => Math.hypot(b.x - m.x, b.z - m.z) < b.radius + 1);
    // On the side of something big, and in the middle of an enemy.
    const at = hit ? { x: hit.x, y: 0.5, z: hit.z } : big ? { x: m.x + (big.x - m.x) * 0.35, y: 0.7, z: m.z + (big.z - m.z) * 0.35 } : { x: m.x, y: 0.5, z: m.z };
    // It stays on an enemy that is thrown back.
    fire.warm(() => { const now = hit && fight.imps.get(hit.id); if (now) { at.x = now.x; at.z = now.z; } return at; });
    fight.note({ t: 'boom', x: m.x, z: m.z });
  };
  return {
    group, first() { const own = new Fire(); own.wink({ x: 0, y: 0.5, z: 0 }); own.update(0.016); return [own.mesh, new FlatBall(0).mesh]; },
    welcome() { for (const id of [...balls.keys()]) drop(id); },
    news(message) {
      const m = message as FireballNews;
      if (m.t === 'ready') { mine.wait(m.ms, performance.now()); return; }
      if (m.t === 'ball') {
        const flat = new FlatBall(m.way, SIZE); flat.show(m.x, HIGH, m.z, 0); group.add(flat.mesh);
        balls.set(m.id, { x: m.x, z: m.z, way: m.way, age: 0, flat, far: m.far, ends: null, waits: 0 });
        if (m.by !== game.you) mine.cast(m.by, m.way, performance.now());
        return;
      }
      // The picture may be a little behind the server. Then it flies there first, or it would burst in front of them.
      const ball = balls.get(m.id), left = ball ? ahead(ball, m) : 0;
      if (ball && left > 0.05 && left < 1.5) ball.ends = { x: m.x, z: m.z }; else burst(m, drop(m.id)?.way ?? 0);
    },
    frame(now, elapsed) {
      const seconds = Math.min(elapsed, 100) / 1000;
      for (const [id, ball] of balls) {
        const long = FIREBALL.speed * seconds;
        // Its explosion is on its way by then, unless the news got lost.
        if ((ball.age += seconds) * FIREBALL.speed > ball.far + 4) { drop(id); continue; }
        // Inside somebody it waits for the server's word, so that nobody sees it come out behind them.
        const alive = [...fight.imps.values()].filter(i => i.hp > 0), inside = !ball.ends && ball.waits < WAITS && alive.some(i => ahead(ball, i) <= 0 && Math.hypot(i.x - ball.x, i.z - ball.z) < kindOf(i).radius + FIREBALL.radius);
        if (inside) ball.waits += seconds;
        else if (ball.ends || ball.age * FIREBALL.speed <= ball.far) { const goes = ball.ends ? Math.min(long, Math.max(0, ahead(ball, ball.ends))) : long; ball.x += Math.sin(ball.way) * goes; ball.z += Math.cos(ball.way) * goes; }
        if (ball.ends && ahead(ball, ball.ends) < 0.02) { burst(ball.ends, ball.way); drop(id); continue; }
        ball.flat.sink(Math.max(0, Math.min(1, ...alive.map(i => (Math.hypot(i.x - ball.x, i.z - ball.z) - kindOf(i).radius) / SINKS), ...[...game.land.bodies].map(b => (Math.hypot(b.x - ball.x, b.z - ball.z) - b.radius) / SINKS))));
        ball.flat.show(ball.x, HIGH, ball.z, ball.age); fire.glow({ x: ball.x, y: HIGH, z: ball.z }, 0.7);
        if (ball.age > 0.08) shed(fire, { x: ball.x, y: HIGH, z: ball.z }, { x: Math.sin(ball.way), y: 0, z: Math.cos(ball.way) }, FIREBALL.speed, seconds);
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
      }
      fire.update(seconds);
      const places = sparks.step(seconds), some = places.some(p => p.length > 0);
      if (some || sparking) pieces.forEach((p, i) => { p.place(places[i]!); p.group.children[1]!.visible = p.group.children[2]!.visible = false; }); // They shine, so they have no line and cast no shadow.
      sparking = some;
    },
  };
}

export const fireball = { live } satisfies FeatureView;
