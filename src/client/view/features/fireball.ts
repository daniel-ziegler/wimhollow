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
import { givesUp, grownIn, looseAt, offBlade, stillSwings, type Loose } from '../off-blade';
import { Batch } from '../ink';
import { shed, slivers, Sparks } from './fireball-looks';
import type { FeatureView, Scene } from './scene';
import { actor, share, small } from '../../others';

const HIGH = 0.72;
/** How long one that comes off a blade takes from there to where the server has it, in seconds. */
const JOINS = 0.17;
/** The throw: the free hand shoots out, stays there for a moment and comes back. In milliseconds. */
const OUT = 70, HOLD = 210, OVER = 400;

<<<<<<< HEAD
interface Ball { x: number; z: number; way: number; age: number; far: number; burns: Burning; /** Where the server says it goes next, one spot after the other. */ path: { x: number; z: number }[]; /** Where it flies after the last of them. */ goes: number; /** Whom it turns to by itself until the server says more. */ to: { x: number; z: number } | null; /** The last of them is where it bursts. */ ends: boolean; /** For how long it has waited inside somebody for that, in seconds. */ waits: number; /** Where it came off a blade, next to where the server's is: ahead, to the side and up, in tiles. */ off: [number, number, number] | null }
=======
interface Ball { by: number; x: number; z: number; way: number; age: number; far: number; burns: Burning; /** Where the server says it goes next, one spot after the other. */ path: { x: number; z: number }[]; /** Where it flies after the last of them. */ goes: number; /** Whom it turns to by itself until the server says more. */ to: { x: number; z: number } | null; /** The last of them is where it bursts. */ ends: boolean; /** For how long it has waited inside somebody for that, in seconds. */ waits: number; /** Where it came off a blade, next to where the server's is: ahead, to the side and up, in tiles. */ off: [number, number, number] | null }
>>>>>>> c6f9e9421
/** So long before it reaches somebody's body it begins to sink into them, in tiles. */
const SINKS = 0.3;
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

/** Where it is drawn. One from a blade goes on the way that swung, and bends into its own way. */
function seen({ x, z, way, age, off }: Ball) {
  if (!off || age >= JOINS) return { x, y: HIGH, z, way };
  const q = age / JOINS, left = (1 - q) ** 2, ahead = off[0] * left, side = off[1] * left, sin = Math.sin(way), cos = Math.cos(way);
  // How fast it goes ahead and to the side there, for the way that its flames point.
  const slows = 2 * (1 - q) / JOINS, on = FIREBALL.speed - off[0] * slows, over = -off[1] * slows;
  return { x: x + sin * ahead + cos * side, y: HIGH + off[2] * left, z: z + cos * ahead - sin * side, way: way + Math.atan2(over, Math.max(on, FIREBALL.speed * 0.5)) };
}

function live(game: Game): Scene {
  /** Those that have come off a blade and aren't thrown yet. */
  let soon: { by: number; until: number }[] = [], loose: { one: Loose; burns: Burning; was: { x: number; z: number } }[] = [];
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
    welcome() { for (const id of [...balls.keys()]) drop(id); for (const l of loose) l.burns.out(); loose = []; soon = []; },
    news(message) {
      const m = message as FireballNews;
      if (m.t === 'ready') { mine.wait(m.ms, performance.now()); return; }
      if (m.t === 'ball') {
        const now = performance.now(), i = (soon = soon.filter(s => s.by !== m.by), loose).findIndex(l => l.one.who === m.by), [waiting] = i < 0 ? [] : loose.splice(i, 1), one = waiting?.one ?? offBlade(game, m.by, m.way, 1, now), at = one && looseAt(game, one, now), sin = Math.sin(m.way), cos = Math.cos(m.way);
        const off: Ball['off'] = at ? [(at.x - m.x) * sin + (at.z - m.z) * cos, (at.x - m.x) * cos - (at.z - m.z) * sin, at.y - HIGH] : null;
<<<<<<< HEAD
        balls.set(m.id, { x: m.x, z: m.z, way: m.way, age: 0, burns: waiting?.burns ?? flames.add(at?.x ?? m.x, at?.y ?? HIGH, at?.z ?? m.z, m.way), far: m.far, path: [], goes: m.way, to: spot(m.to), ends: false, waits: 0, off });
=======
        balls.set(m.id, { by: m.by, x: m.x, z: m.z, way: m.way, age: 0, burns: waiting?.burns ?? flames.add(at?.x ?? m.x, at?.y ?? HIGH, at?.z ?? m.z, m.way), far: m.far, path: [], goes: m.way, to: spot(m.to), ends: false, waits: 0, off });
>>>>>>> c6f9e9421
        if (m.by !== game.you) mine.cast(m.by, m.way, performance.now());
        return;
      }
      if (m.t === 'soon') { soon.push({ by: m.by, until: performance.now() + m.ms }); return; }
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
      soon = soon.filter(s => {
        if (stillSwings(game, s.by, now) && now < s.until) return true;
        const one = offBlade(game, s.by, null, s.until - now, now), at = one && looseAt(game, one, now); if (at) loose.push({ one, burns: flames.add(at.x, at.y, at.z, one.dir + one.goes * Math.PI / 2), was: at }); return false;
      });
      loose = loose.filter(l => {
<<<<<<< HEAD
        const at = givesUp(l.one, now) ? null : looseAt(game, l.one, now); if (!at) { l.burns.out(); return false; }
        const x = at.x - l.was.x, z = at.z - l.was.z, big = 0.35 + 0.65 * grownIn(l.one, now); l.was = at;
        l.burns.to(at.x, at.y, at.z, Math.hypot(x, z) > 0.01 ? Math.atan2(x, z) : l.one.dir, big); fire.glow(at, 0.6 * big); return true;
=======
        actor(l.one.who); const at = givesUp(l.one, now) ? null : looseAt(game, l.one, now); if (!at) { l.burns.out(); return false; }
        const x = at.x - l.was.x, z = at.z - l.was.z, big = 0.35 + 0.65 * grownIn(l.one, now); l.was = at;
        l.burns.to(at.x, at.y, at.z, Math.hypot(x, z) > 0.01 ? Math.atan2(x, z) : l.one.dir, big * small()); fire.glow(at, 0.6 * big * share()); return true;
>>>>>>> c6f9e9421
      });
      for (const [id, ball] of balls) {
        actor(ball.by); const long = FIREBALL.speed * seconds;
        // Its explosion is on its way by then, unless the news got lost.
        if ((ball.age += seconds) * FIREBALL.speed > ball.far + 4) { drop(id); continue; }
        // Inside somebody it waits for the server's word, so that nobody sees it come out behind them.
        const alive = [...fight.imps.values()].filter(i => i.hp > 0), inside = !ball.ends && ball.waits < WAITS && alive.some(i => ahead(ball, i) <= 0 && Math.hypot(i.x - ball.x, i.z - ball.z) < kindOf(i).radius + FIREBALL.radius);
        if (inside) ball.waits += seconds;
        else if (ball.ends || ball.path.length || ball.age * FIREBALL.speed <= ball.far) move(ball, long);
        const near = Math.max(0, Math.min(1, ...alive.map(i => (Math.hypot(i.x - ball.x, i.z - ball.z) - kindOf(i).radius) / SINKS), ...[...game.land.bodies].map(b => (Math.hypot(b.x - ball.x, b.z - ball.z) - b.radius) / SINKS)));
<<<<<<< HEAD
        const at = seen(ball); ball.burns.to(at.x, at.y, at.z, at.way, near); fire.glow({ x: at.x, y: at.y, z: at.z }, 0.7 + 0.15 * Math.sin(now / 23));
        if (ball.ends && !ball.path.length) { burst(ball, ball.way); drop(id); continue; }
=======
        const at = seen(ball); ball.burns.to(at.x, at.y, at.z, at.way, near * small()); fire.glow({ x: at.x, y: at.y, z: at.z }, (0.7 + 0.15 * Math.sin(now / 23)) * share());
        if (ball.ends && !ball.path.length) { burst(ball, ball.way, ball.by); drop(id); continue; }
>>>>>>> c6f9e9421
        if (ball.age > 0.1) { const dir = { x: Math.sin(ball.way), y: 0, z: Math.cos(ball.way) }; shed(fire, { x: ball.x - dir.x, y: HIGH, z: ball.z - dir.z }, dir, FIREBALL.speed, seconds, 0.5); }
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
