// The fireballs that people throw. Their fire is in pack/ball-fire.ts, and the sparks in fireball-looks.ts.
import * as THREE from 'three';
import { besides, FIREBALL, type FireballNews } from '../../../rules/features/fireball';
import { kindOf } from '../../../rules/features/kinds';
import { fightOf } from '../../fight';
import { fireballsOf } from '../../fireball';
import type { Game } from '../../game';
import type { Burning } from '../../pack/ball-fire';
import { ballFire } from '../../pack/edge';
import { Fire } from '../fire';
import { goneIn, spotOf, upTo } from '../../flight';
import { leaves, waitsForBlow, type Flight } from '../off-blade';
import { Batch } from '../ink';
import { shed, slivers, Sparks } from './fireball-looks';
import type { FeatureView, Scene } from './scene';
import { actor, share, small } from '../../others';

const HIGH = 0.72;
/** The throw: the free hand shoots out, stays there for a moment and comes back. In milliseconds. */
const OUT = 70, HOLD = 210, OVER = 400;

interface Ball { by: number; x: number; z: number; way: number; age: number; far: number; burns: Burning; /** Where the server says it goes next, one spot after the other. */ path: { x: number; z: number }[]; /** Where it flies after the last of them. */ goes: number; /** Whom it turns to by itself until the server says more. */ to: { x: number; z: number } | null; /** The last of them is where it bursts. */ ends: boolean; /** For how long it has waited inside somebody for that, in seconds. */ waits: number }
/** One that a patch threw. since: when the server said so. to: where it was aimed. ends: where it bursts, once that is known. flies: null until the drawn blow lands. stood: how far it would have come while it waited inside somebody, and was: how far it was before, in tiles. */
interface Flung { by: number; since: number; way: number; to: { x: number; z: number }; far: number; ends: { x: number; z: number } | null; flies: Flight | null; burns: Burning | null; stood: number; was: number }
/** So long before it reaches somebody's body it begins to sink into them, in tiles. */
const SINKS = 0.3;
/** How far before the middle of whoever it was aimed at it bursts, in tiles. */
const INTO = 0.15;
/** The longest it waits inside somebody, in seconds. */
const WAITS = 0.15;

/** How far something still is ahead of it, along its way. */
const ahead = ({ x, z, way }: Ball, to: { x: number; z: number }) => (to.x - x) * Math.sin(way) + (to.z - z) * Math.cos(way);
const spot = (to?: [number, number]) => (to ? { x: to[0], z: to[1] } : null);
/** Moves it on by so many tiles, along the server's spots and then straight on. */
function move(ball: Ball, far: number) {
  while (far > 0) {
    const [to] = ball.path;
    if (!to) {
      if (ball.ends) return;
      // The same turn as the server's, so that there is no corner in its way when the next news comes.
      const long = Math.min(far, 0.1), most = (FIREBALL.seeks.turns * long) / FIREBALL.speed; ball.way = ball.goes;
      if (ball.to && Math.hypot(ball.to.x - ball.x, ball.to.z - ball.z) > 0.7) ball.way = ball.goes += Math.max(-most, Math.min(most, besides(ball, ball.to)));
      ball.x += Math.sin(ball.way) * long; ball.z += Math.cos(ball.way) * long; far -= long; continue;
    }
    const gap = Math.hypot(to.x - ball.x, to.z - ball.z);
    if (gap > 0.01) ball.way = Math.atan2(to.x - ball.x, to.z - ball.z);
    if (gap > far) { ball.x += Math.sin(ball.way) * far; ball.z += Math.cos(ball.way) * far; return; }
    ball.x = to.x; ball.z = to.z; far -= gap; ball.path.shift();
  }
}

function live(game: Game): Scene {
  const flung = new Map<number, Flung>();
  const group = new THREE.Group(), fire = new Fire(), balls = new Map<number, Ball>(), flames = ballFire(), mine = fireballsOf(game), fight = fightOf(game);
  const sparks = new Sparks(), pieces = slivers().map(shape => new Batch(shape, true));
  group.add(fire.mesh, flames.mesh, ...pieces.map(p => p.group));
  let sparking = false;
  const drop = (id: number) => { const ball = balls.get(id); balls.delete(id); if (ball) ball.burns.out(); return ball; };
  const burst = (m: { x: number; z: number }, way: number, by?: number) => {
    sparks.burst(m.x, 0.6, m.z, way); fire.wink({ x: m.x, y: 0.5, z: m.z });
    const hit = [...fight.imps.values()].find(i => Math.hypot(i.x - m.x, i.z - m.z) < kindOf(i).radius + 0.75), big = [...game.land.bodies].find(b => Math.hypot(b.x - m.x, b.z - m.z) < b.radius + 1);
    // On the side of something big, and in the middle of an enemy.
    const at = hit ? { x: hit.x, y: 0.5, z: hit.z } : big ? { x: m.x + (big.x - m.x) * 0.35, y: 0.7, z: m.z + (big.z - m.z) * 0.35 } : { x: m.x, y: 0.5, z: m.z };
    // It stays on an enemy that is thrown back.
    fire.warm(() => { const now = hit && fight.imps.get(hit.id); if (now) { at.x = now.x; at.z = now.z; } return at; });
    fight.note({ t: 'boom', x: m.x, z: m.z, ...(by !== undefined && { by }) });
  };
  return {
    group, first() { const own = new Fire(); own.wink({ x: 0, y: 0.5, z: 0 }); own.update(0.016); return [own.mesh, ...flames.ready()]; },
    welcome() { for (const id of [...balls.keys()]) drop(id); for (const f of flung.values()) f.burns?.out(); flung.clear(); },
    news(message) {
      const m = message as FireballNews;
      if (m.t === 'ready') { mine.wait(m.ms, performance.now()); return; }
      if (m.t === 'ball') {
        if (m.flung) { flung.set(m.id, { by: m.by, since: performance.now(), way: m.way, to: spot(m.to) ?? { x: m.x + Math.sin(m.way) * m.far, z: m.z + Math.cos(m.way) * m.far }, far: m.far, ends: null, flies: null, burns: null, stood: 0, was: 0 }); return; }
        balls.set(m.id, { by: m.by, x: m.x, z: m.z, way: m.way, age: 0, burns: flames.add(m.x, HIGH, m.z, m.way), far: m.far, path: [], goes: m.way, to: spot(m.to), ends: false, waits: 0 });
        if (m.by !== game.you) mine.cast(m.by, m.way, performance.now());
        return;
      }
      const thrown = flung.get(m.id); if (thrown) { if (m.t === 'burst') thrown.ends = { x: m.x, z: m.z }; return; }
      const ball = balls.get(m.id);
      if (m.t === 'bend') {
        if (!ball) return;
        for (let i = 0; i + 1 < m.path.length; i += 2) { const to = { x: m.path[i]!, z: m.path[i + 1]! }; if (ball.path.length || ahead(ball, to) > 0) ball.path.push(to); }
        ball.to = spot(m.to); if (ball.path.length || !ball.to) ball.goes = m.way; return;
      }
      // The picture may be a little behind the server. Then it flies there first, or it would burst in front of them.
      const last = ball?.path.at(-1), left = ball ? (last ? Math.hypot(last.x - ball.x, last.z - ball.z) + 0.1 : ahead(ball, m)) : 0;
      if (ball && left > 0.05 && left < 1.8) { ball.path.push({ x: m.x, z: m.z }); ball.ends = true; } else { drop(m.id); burst(m, ball?.way ?? 0, ball?.by); }
    },
    frame(now, elapsed) {
      const seconds = Math.min(elapsed, 100) / 1000;
      for (const [id, one] of flung) {
        actor(one.by);
        if (!one.flies) {
          if (waitsForBlow(game, one.by, one.since, now)) continue;
          one.flies = leaves(game, one.by, one.to, one.way, FIREBALL.speed, now); if (!one.flies) { flung.delete(id); continue; }
          const { x, y, z } = one.flies.from; one.burns = flames.add(x, y, z, one.flies.way);
        }
        const f = one.flies, burns = one.burns!, /* Into whoever it was aimed at, also where the server had it touch them a little sooner. */ ends = !one.ends ? Infinity : Math.max(upTo(f, one.ends), Math.hypot(one.ends.x - one.to.x, one.ends.z - one.to.z) < 0.9 ? f.aims - INTO : 0), alive = [...fight.imps.values()].filter(i => i.hp > 0); let far = goneIn(f, now) - one.stood;
        // Inside somebody it waits for the server's word, so that nobody sees it come out behind them.
        const next = spotOf(f, far); if (!one.ends && one.stood < WAITS * FIREBALL.speed && alive.some(i => upTo(f, i) <= far && Math.hypot(i.x - next.x, i.z - next.z) < kindOf(i).radius + FIREBALL.radius)) { one.stood += far - one.was; far = one.was; }
        one.was = far;
        if (far >= ends) { burst(spotOf(f, ends), f.way, one.by); burns.out(); flung.delete(id); continue; }
        // Its explosion is on its way by then, unless the news got lost.
        if (far > one.far + 4) { burns.out(); flung.delete(id); continue; }
        const at = spotOf(f, far), near = Math.max(0, Math.min(1, ...alive.map(i => (Math.hypot(i.x - at.x, i.z - at.z) - kindOf(i).radius) / SINKS), ...[...game.land.bodies].map(b => (Math.hypot(b.x - at.x, b.z - at.z) - b.radius) / SINKS)));
        // Right in front of somebody it would shrink away before anybody saw it.
        burns.to(at.x, at.y, at.z, f.way, Math.max(far < 0.8 ? 0.75 : 0, near) * small()); fire.glow(at, (0.7 + 0.15 * Math.sin(now / 23)) * share());
        if (far > 1.2) { const dir = { x: Math.sin(f.way), y: 0, z: Math.cos(f.way) }; shed(fire, { x: at.x - dir.x, y: at.y, z: at.z - dir.z }, dir, FIREBALL.speed, seconds, 0.5); }
      }
      for (const [id, ball] of balls) {
        actor(ball.by); const long = FIREBALL.speed * seconds;
        // Its explosion is on its way by then, unless the news got lost.
        if ((ball.age += seconds) * FIREBALL.speed > ball.far + 4) { drop(id); continue; }
        // Inside somebody it waits for the server's word, so that nobody sees it come out behind them.
        const alive = [...fight.imps.values()].filter(i => i.hp > 0), inside = !ball.ends && ball.waits < WAITS && alive.some(i => ahead(ball, i) <= 0 && Math.hypot(i.x - ball.x, i.z - ball.z) < kindOf(i).radius + FIREBALL.radius);
        if (inside) ball.waits += seconds;
        else if (ball.ends || ball.path.length || ball.age * FIREBALL.speed <= ball.far) move(ball, long);
        const near = Math.max(0, Math.min(1, ...alive.map(i => (Math.hypot(i.x - ball.x, i.z - ball.z) - kindOf(i).radius) / SINKS), ...[...game.land.bodies].map(b => (Math.hypot(b.x - ball.x, b.z - ball.z) - b.radius) / SINKS)));
        const at = { x: ball.x, y: HIGH, z: ball.z }; ball.burns.to(at.x, at.y, at.z, ball.way, near * small()); fire.glow({ x: at.x, y: at.y, z: at.z }, (0.7 + 0.15 * Math.sin(now / 23)) * share());
        if (ball.ends && !ball.path.length) { burst(ball, ball.way, ball.by); drop(id); continue; }
        if (ball.age > 0.1) { const dir = { x: Math.sin(ball.way), y: 0, z: Math.cos(ball.way) }; shed(fire, { x: at.x - dir.x, y: at.y, z: at.z - dir.z }, dir, FIREBALL.speed, seconds, 0.5); }
      }
      actor(null);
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
      flames.frame(now, seconds); fire.update(seconds);
      const places = sparks.step(seconds), some = places.some(p => p.length > 0);
      if (some || sparking) pieces.forEach((p, i) => { p.place(places[i]!); p.group.children[1]!.visible = p.group.children[2]!.visible = false; }); // They shine, so they have no line and cast no shadow.
      sparking = some;
    },
  };
}

export const fireball = { live } satisfies FeatureView;
