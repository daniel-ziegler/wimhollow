// The fireballs that people throw. How they look is in fireball-looks.ts.
import * as THREE from 'three';
import { FIREBALL, type FireballNews } from '../../../rules/features/fireball';
import { kindOf } from '../../../rules/features/kinds';
import { tileAt } from '../../../rules/map';
import { fightOf } from '../../fight';
import { fireballsOf } from '../../fireball';
import type { Game } from '../../game';
import { Fire } from '../fire';
import { Batch } from '../ink';
import { FlatBall, slivers, Sparks } from './fireball-looks';
import { FIGURES } from './figures';
import type { FeatureView, Scene } from './scene';

const HIGH = 0.72;
/** What it hits is covered in flames for this many seconds, and they die down in the last part of it. */
const BURNS = 1.05, DIES = 0.55;
/** How many small sparks come off it in a second. */
const SHEDS = 9;
/** The throw: the free hand shoots out, stays there for a moment and comes back. In milliseconds. */
const OUT = 70, HOLD = 210, OVER = 400;

interface Ball { x: number; z: number; way: number; age: number; flat: FlatBall }
/** Flames on whatever was hit. at: where that is now, for something that moves. spots: places on its surface, measured from there. */
interface Cover { at: () => { x: number; z: number }; spots: { x: number; y: number; z: number }[]; age: number }

/** The surface that a ball hit: an enemy all around, the near side of anything bigger, or the ground. */
function coverOf(game: Game, x: number, z: number): Cover | null {
  const { land } = game, fight = fightOf(game), spots: Cover['spots'] = [], gap = (o: { x: number; z: number }) => Math.hypot(o.x - x, o.z - z);
  const nearest = <T extends { x: number; z: number }>(all: Iterable<T>, wide: (o: T) => number, within: number) => [...all].filter(o => gap(o) - wide(o) < within).sort((a, b) => gap(a) - gap(b))[0];
  const imp = nearest(fight.imps.values(), i => kindOf(i).radius, 0.75);
  if (imp) {
    const high = FIGURES[imp.kind].tall * 0.62, wide = kindOf(imp).radius * 0.85;
    for (let i = 0; i < 24; i++) { const a = i * 2.4, y = 0.1 + (i / 24) * high; spots.push({ x: Math.sin(a) * wide, y, z: Math.cos(a) * wide }); }
    let last = { x: imp.x, z: imp.z };
    return { at: () => { const now = fight.imps.get(imp.id); return now ? (last = { x: now.x, z: now.z }) : last; }, spots, age: 0 };
  }
  const body = nearest(land.bodies, b => b.radius, 1.1);
  if (body) {
    const to = Math.atan2(x - body.x, z - body.z);
    // It gets narrower toward the top, like the Wartlock's shell.
    for (let i = 0; i < 30; i++) { const a = to + Math.sin(i * 2.4) * 0.4, up = i / 30, wide = body.radius * (1 - 0.4 * up); spots.push({ x: Math.sin(a) * wide, y: 0.15 + up, z: Math.cos(a) * wide }); }
    let last = { x: body.x, z: body.z };
    return { at: () => { const now = [...land.bodies].find(b => Math.hypot(b.x - last.x, b.z - last.z) < 1); return now ? (last = { x: now.x, z: now.z }) : last; }, spots, age: 0 };
  }
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    for (let far = 0.05; far < 0.6; far += 0.05) {
      const dx = Math.sin(a) * far, dz = Math.cos(a) * far;
      if (land.stopsShot(x + dx, z + dz, 0.02)) { for (const y of [0.15, 0.5, 0.85, 1.2]) if (y < 1.35 - far) spots.push({ x: dx, y, z: dz }); break; }
    }
  }
  if (!spots.length) {
    if (tileAt(land.map, x, z) === 'water') return null;
    for (let i = 0; i < 26; i++) { const a = i * 2.4, r = Math.sqrt(i / 26) * 0.6; spots.push({ x: Math.sin(a) * r, y: 0.08, z: Math.cos(a) * r }); }
  }
  return { at: () => ({ x, z }), spots, age: 0 };
}

function live(game: Game): Scene {
  const group = new THREE.Group(), fire = new Fire(true), balls = new Map<number, Ball>(), mine = fireballsOf(game), fight = fightOf(game);
  const sparks = new Sparks(), pieces = slivers().map(shape => new Batch(shape, true)), covers: Cover[] = [];
  group.add(fire.mesh, ...pieces.map(p => p.group));
  let sparking = false;
  const drop = (id: number) => { const ball = balls.get(id); balls.delete(id); if (ball) { group.remove(ball.flat.mesh); ball.flat.dispose(); } return ball; };
  return {
    group,
    welcome() { for (const id of [...balls.keys()]) drop(id); },
    news(message) {
      const m = message as FireballNews;
      if (m.t === 'ball') {
        const flat = new FlatBall(m.way); flat.show(m.x, HIGH, m.z, 0); group.add(flat.mesh);
        balls.set(m.id, { x: m.x, z: m.z, way: m.way, age: 0, flat });
        if (m.by !== game.you) mine.cast(m.by, m.way, performance.now());
        return;
      }
      sparks.burst(m.x, 0.6, m.z, drop(m.id)?.way ?? 0); fire.burst({ x: m.x, y: 0.55, z: m.z }, 0.6);
      const cover = coverOf(game, m.x, m.z); if (cover) covers.push(cover);
      fight.note({ t: 'boom', x: m.x, z: m.z });
    },
    frame(now, elapsed) {
      const seconds = Math.min(elapsed, 100) / 1000;
      for (const [id, ball] of balls) {
        const long = FIREBALL.speed * seconds;
        // Its explosion is on its way by then, unless the news got lost.
        if ((ball.age += seconds) * FIREBALL.speed > FIREBALL.range + 4) { drop(id); continue; }
        if (ball.age * FIREBALL.speed <= FIREBALL.range) { ball.x += Math.sin(ball.way) * long; ball.z += Math.cos(ball.way) * long; }
        ball.flat.show(ball.x, HIGH, ball.z, ball.age); fire.glow({ x: ball.x, y: HIGH, z: ball.z }, 0.7);
        // Here and there a small spark comes off its tail and falls.
        if (ball.age > 0.08 && Math.random() < SHEDS * seconds) {
          const s = Math.sin(ball.way), c = Math.cos(ball.way), v = FIREBALL.speed * (0.25 + Math.random() * 0.25), side = (Math.random() < 0.5 ? -1 : 1) * (0.6 + Math.random() * 1.2);
          fire.ember({ x: ball.x - s * 0.7, y: HIGH, z: ball.z - c * 0.7 }, s * v + c * side, 1 + Math.random() * 1.8, c * v - s * side);
        }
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
      for (let i = covers.length - 1; i >= 0; i--) {
        const c = covers[i]!, { x, z } = c.at(); if ((c.age += seconds) >= BURNS) { covers.splice(i, 1); continue; }
        fire.cling(c.spots.map(p => ({ x: x + p.x, y: p.y, z: z + p.z })), seconds, Math.min(1, (BURNS - c.age) / DIES));
      }
      fire.update(seconds);
      const places = sparks.step(seconds), some = places.some(p => p.length > 0);
      if (some || sparking) pieces.forEach((p, i) => { p.place(places[i]!); p.group.children[2]!.visible = false; }); // They shine, so they cast no shadow.
      sparking = some;
    },
  };
}

export const fireball = { live } satisfies FeatureView;
