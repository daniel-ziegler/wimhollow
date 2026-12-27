// What the drafts of the first tier's off-hand look like when they are used. See rules/features/thistle-offhands.ts.
import * as THREE from 'three';
import { BOOMERANG, GLOVE, POT, type ThistleNews } from '../../../rules/features/thistle-offhands';
import { clamp } from '../../../rules/numbers';
import { fightOf } from '../../fight';
import { fireballsOf } from '../../fireball';
import type { Game } from '../../game';
import { Ribbon } from '../../pack/vine';
import { boomerangShape, pottedThistle } from '../gear/offhands';
import { Batch } from '../ink';
import { COLORS } from '../palette';
import { freeFist } from '../people';
import { join, part } from '../shapes';
import type { FeatureView, Scene } from './scene';

/** From the camera into the world. */
const EYE = new THREE.Vector3(0, 0, -1).applyQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.7, 0.733, 0, 'YXZ'))), UP = new THREE.Vector3(0, 1, 0);
const BLOOM = ['#5a2f6b', '#b079c4', '#fff0d4'], STEM = ['#234a30', '#3f8a4c', '#8fce70'], WOOD = ['#8a5a35', '#f0d2a0', '#fff8e6'], GOLD = ['#8a4a2a', '#ffc93d', '#fffbe6'];
const CRACK = 380, HIT = 200;

interface Line { ribbon: Ribbon; at: number; ends: number; show: (now: number, line: Line) => void }
interface Boom { by: number; at: THREE.Vector3; dir: number; home: boolean; bats: number; path: THREE.Vector3[]; ribbon: Ribbon }

function live(game: Game): Scene {
  const group = new THREE.Group(), fight = fightOf(game);
  const batches = { boom: new Batch(join(boomerangShape()), true), pot: new Batch(pottedThistle().solid!, true), thorn: new Batch(join([part(new THREE.ConeGeometry(0.06, 0.45, 6), COLORS.plums[1]!)]), true) };
  group.add(...Object.values(batches).map(b => b.group));
  const booms = new Map<number, Boom>(), pots = new Map<number, { by: number; x: number; z: number; at: number; ends: number; hit: number; dir: number }>();
  /** Until when each person's whip is out. */
  const cracks = new Map<number, number>();
  let lines: Line[] = [], thorns: { from: THREE.Vector3; dir: number; far: number; at: number }[] = [], before = 0;

  const hand = (id: number) => { const p = game.people.get(id), at = p && freeFist(p.shown, p.pose); return at ? new THREE.Vector3(at.x, at.y, at.z) : null; };
  const line = (colors: readonly string[], ms: number, now: number, show: Line['show']) => { const ribbon = new Ribbon(colors); ribbon.mesh.visible = false; group.add(ribbon.mesh); lines.push({ ribbon, at: now, ends: now + ms, show }); };
  const drop = (o: { ribbon: Ribbon }) => { group.remove(o.ribbon.mesh); o.ribbon.dispose(); };
  /** Short strokes out from one spot, as many as it was strong. */
  const star = (x: number, z: number, count: number, size: number, colors: readonly string[], now: number) => {
    const side = new THREE.Vector3().crossVectors(EYE, UP).normalize(), top = new THREE.Vector3().crossVectors(side, EYE), at = new THREE.Vector3(x, 0.7, z).addScaledVector(EYE, -0.9);
    for (let i = 0; i < count; i++) { const a = i / count * Math.PI * 2 + 0.4, way = side.clone().multiplyScalar(Math.cos(a)).addScaledVector(top, Math.sin(a)); line(colors, HIT, now, (t, l) => { const q = (t - l.at) / HIT; l.ribbon.show(k => at.clone().addScaledVector(way, (0.25 + k * 0.75) * size), clamp(q * 2 - 1), clamp(q * 2.8), k => 0.09 * size * Math.sin(k * Math.PI), EYE); }); }
  };
  const thud = (by: number, x: number, z: number, heavy: boolean) => { const me = game.people.get(by)?.shown; fight.note({ t: 'thud', by, x, z, dir: me ? Math.atan2(x - me.x, z - me.z) : 0, weapon: 'fists', heavy }); };
  const swing = (by: number, dir: number, now: number) => { fireballsOf(game).cast(by, dir, now); fight.note({ t: 'swing', who: by, move: 0, weapon: 'fists' }); };

  return {
    group, early: true,
    welcome() { lines.forEach(drop); booms.forEach(drop); booms.clear(); pots.clear(); lines = []; thorns = []; },
    news(news) {
      const m = news as ThistleNews, now = performance.now();
      if (m.t === 'out') {
        let boom = booms.get(m.id);
        if (!boom) { boom = { by: m.by, at: hand(m.by) ?? new THREE.Vector3(m.x, 0.7, m.z), dir: 0, home: false, bats: 0, path: [], ribbon: new Ribbon(WOOD) }; group.add(boom.ribbon.mesh); booms.set(m.id, boom); swing(m.by, m.dir, now); }
        else { star(boom.at.x, boom.at.z, 4 + m.bats * 2, 0.6 + m.bats * 0.2, GOLD, now); thud(m.by, boom.at.x, boom.at.z, m.bats === BOOMERANG.bats); }
        Object.assign(boom, { dir: m.dir, home: false, bats: m.bats });
      } else if (m.t === 'home') { const b = booms.get(m.id); if (b) b.home = true; }
      else if (m.t === 'caught') { const b = booms.get(m.id); if (b) { drop(b); booms.delete(m.id); } }
      else if (m.t === 'whip') {
        swing(m.by, m.dir, now);
        const from = hand(m.by), sin = Math.sin(m.dir), cos = Math.cos(m.dir);
        // Out with a wave running along it, and back with what it caught.
        if (from) line(STEM, CRACK, now, (t, l) => { const q = (t - l.at) / CRACK, out = q < 0.35 ? q / 0.35 : 1 - (q - 0.35) / 0.65, start = hand(m.by) ?? from; l.ribbon.show(k => { const far = k * m.far * out, wave = Math.sin(k * 7 - q * 14) * 0.35 * k * (1 - out); return new THREE.Vector3(start.x + sin * far + cos * wave, start.y + Math.sin(k * Math.PI) * 0.25, start.z + cos * far - sin * wave); }, 0, 1, k => 0.13 - 0.06 * k, EYE); });
        cracks.set(m.by, now + CRACK);
        for (const id of m.who) { const o = id > 0 ? fight.imps.get(id) : fight.boss; if (o) star(o.x, o.z, 5, 0.6, BLOOM, now + 110); }
      } else if (m.t === 'ripe') { star(m.x, m.z, 8, 1.1, GOLD, now); thud(m.by, m.x, m.z, true); }
      else if (m.t === 'pot') { pots.set(m.id, { by: m.by, x: m.x, z: m.z, at: now, ends: now + m.ms, hit: 0, dir: 0 }); fight.note({ t: 'drop', x: m.x, z: m.z, weight: 0.2 }); }
      else if (m.t === 'gone') pots.delete(m.id);
      else if (m.t === 'thorns') {
        const pot = pots.get(m.id);
        if (!pot) return;
        pot.hit = now; pot.dir = m.dir;
        const from = new THREE.Vector3(pot.x, 0.65, pot.z);
        m.far.forEach((far, i) => { const dir = m.dir + (i - (m.far.length - 1) / 2) * POT.fan; thorns.push({ from, dir, far, at: now }); const ms = far / POT.fast * 1000; line(BLOOM, ms + 140, now, (t, l) => { const q = (t - l.at) / ms; l.ribbon.show(k => new THREE.Vector3(from.x + Math.sin(dir) * far * k, 0.65, from.z + Math.cos(dir) * far * k), clamp(q - 0.4), clamp(q), () => 0.05, EYE); }); });
        fight.note({ t: 'thud', by: game.you, x: pot.x, z: pot.z, dir: m.dir, weapon: 'fists', heavy: false });
      } else if (m.t === 'glove') {
        swing(m.by, m.dir, now); star(m.x, m.z, 4 + m.count * 2, 0.6 + m.count * 0.14, m.count === GLOVE.most ? GOLD : BLOOM, now); thud(m.by, m.x, m.z, m.count > 2);
      } else { star(m.x, m.z, 6, 0.9, GOLD, now); fight.note({ t: 'drop', x: m.x, z: m.z, weight: 0.35 }); }
    },
    frame(now) {
      const s = Math.min(0.05, (now - before) / 1000), all = { boom: [], pot: [], thorn: [] } as Record<keyof typeof batches, THREE.Matrix4[]>;
      before = now;
      // What is out there isn't in the hand.
      const away = (id: number) => { const p = game.people.get(id); if (p) p.off = null; };
      for (const [id, ends] of cracks) if (now < ends) away(id); else cracks.delete(id);
      for (const pot of pots.values()) away(pot.by);
      for (const b of booms.values()) {
        const p = game.people.get(b.by);
        if (!p) continue;
        p.off = null;
        const dir = b.home ? Math.atan2(p.shown.x - b.at.x, p.shown.z - b.at.z) : b.dir, near = Math.hypot(p.shown.x - b.at.x, p.shown.z - b.at.z), far = Math.min((b.home ? BOOMERANG.home : BOOMERANG.out) * s, b.home ? near : Infinity);
        b.at.x += Math.sin(dir) * far; b.at.z += Math.cos(dir) * far; b.at.y += (0.75 - b.at.y) * Math.min(1, s * 10);
        b.path.push(b.at.clone()); if (b.path.length > 12) b.path.shift();
        const { path } = b;
        if (path.length > 2) b.ribbon.show(k => { const i = Math.min(path.length - 1.001, k * (path.length - 1)), j = Math.floor(i); return path[j]!.clone().lerp(path[j + 1]!, i - j); }, 0, 1, k => 0.03 + k * (0.09 + b.bats * 0.04), EYE);
        const size = 1.15 + b.bats * 0.18;
        all.boom.push(new THREE.Matrix4().compose(b.at, new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, now * 0.022)), new THREE.Vector3(size, size, size)));
      }
      for (const pot of pots.values()) {
        const grown = clamp((now - pot.at) / 160), left = clamp((pot.ends - now) / 250), hit = (now - pot.hit) / 260, lean = hit < 1 ? Math.sin(hit * Math.PI * 2) * 0.35 * (1 - hit) : 0;
        all.pot.push(new THREE.Matrix4().compose(new THREE.Vector3(pot.x, 0, pot.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(Math.cos(pot.dir), 0, -Math.sin(pot.dir)), lean), new THREE.Vector3(1, 1, 1).multiplyScalar(1.2 * Math.max(0.01, Math.min(grown, left)))));
      }
      thorns = thorns.filter(t => now < t.at + t.far / POT.fast * 1000);
      for (const t of thorns) { const far = (now - t.at) / 1000 * POT.fast, way = new THREE.Vector3(Math.sin(t.dir), 0, Math.cos(t.dir)); all.thorn.push(new THREE.Matrix4().compose(t.from.clone().addScaledVector(way, far), new THREE.Quaternion().setFromUnitVectors(UP, way), new THREE.Vector3(1, 1, 1))); }
      for (const key of Object.keys(batches) as (keyof typeof batches)[]) batches[key].place(all[key]);
      lines = lines.filter(l => { if (now < l.ends) { if (now >= l.at) l.show(now, l); return true; } drop(l); return false; });
    },
  };
}

export const thistleOffhands = { live: game => (game.gear ? live(game) : { group: new THREE.Group() }) } satisfies FeatureView;
