// What the off-hands for doing damage look like when they are used. See rules/features/offhands.ts.
import * as THREE from 'three';
import { FAN, KNIVES, type OffhandNews } from '../../../rules/features/offhands';
import { clamp } from '../../../rules/numbers';
import { fightOf } from '../../fight';
import { fireballsOf } from '../../fireball';
import type { Game } from '../../game';
import { Ribbon } from '../../pack/vine';
import { knifeShape } from '../gear/offhands';
import { Batch } from '../ink';
import { freeFist } from '../people';
import { givesUp, grownIn, looseAt, offBlade, stillSwings, type Loose } from '../off-blade';
import { join } from '../shapes';
import { bossCore, coresOf, Stuck } from './cores';
import { tuned } from '../../tune';
import type { FeatureView, Scene } from './scene';

/** From the camera into the world. */
const EYE = new THREE.Vector3(0, 0, -1).applyQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.7, 0.733, 0, 'YXZ'))), UP = new THREE.Vector3(0, 1, 0);
const SILVER = ['#5d6a86', '#a9c2e4', '#fbfeff'], /** Those that a Buckle throws. */ FREE = ['#17697c', '#3dbcc4', '#f4fffc'];
/** How long a free one takes to vanish, in milliseconds. */
const VANISHES = 220;
/** How much bigger a free one is, and how far ahead it begins: at the tip of the blade, so that it leaves with the blow. */
const BIGGER = 1.25, AHEAD = 0.9;
/** back: how long a knife takes to come back, in milliseconds. arc: how high it rises on the way. */
const KNIFE = tuned('silver_knives', 'Knives', { size: 1.2, back: 260, arc: 0.7, spin: 1, wobble: 1, trail: 0.05, tail: 0.45 }, { size: ['Size', 0.5, 3], back: ['Time to come back, ms', 80, 1000], arc: ['How high it comes back', 0, 2.5], spin: ['Spin on the way back', 0, 3], wobble: ['Wobble when it sticks', 0, 4], trail: ['Width of the trail', 0, 0.2], tail: ['Length of the trail', 0.05, 1] });
/** Each from a slightly different side, and beside or above the last one. */
const stuckIn = (id: number, dir: number) => new Stuck(dir + (id % 4 - 1.5) * 0.4, -0.2, [(id % 4 - 1.5) * 0.05, (id * 7 % 4 - 1.5) * 0.06]);
/** How many knives you have. */
let left: number = KNIVES.most;
export const knivesLeft = () => left;

/** Coming back, they spin and rise in an arc. to: read it, and never change what it gives. */
interface Thrown { from: THREE.Vector3; to: () => THREE.Vector3; at: number; ms: number; back: boolean; free?: boolean }
/** In an enemy, or on the ground. */
interface Rests { who: number | null; x: number; z: number; dir: number; in: Stuck; at: number; free: boolean; /** When it began to vanish. */ goes?: number }
/** How much of a knife shows outside the body: its handle and a little of the blade. KNIFE_END: from its middle to the ring at its end. */
const SHOWS = 0.36, KNIFE_END = 0.36;
interface Trail { ribbon: Ribbon; of: Thrown }

function live(game: Game): Scene {
  const group = new THREE.Group(), fight = fightOf(game), knives = new Batch(join(knifeShape([0, -0.28, 0])));
  group.add(knives.group);
  /** Those that have come off a blade and aren't thrown yet, a few beside each other. left: which of them still wait. */
  let soon: { by: number; until: number }[] = [], loose: { one: Loose; left: number[] }[] = [];
  const leanOf = (i: number) => (i - (FAN.many - 1) / 2) * FAN.apart * 1.4;
  let thrown: Thrown[] = [], trails: Trail[] = [];
  const rests = new Map<number, Rests>();
  const hand = (id: number) => { const p = game.people.get(id), at = p && freeFist(p.shown, p.pose); return at ? new THREE.Vector3(at.x, at.y, at.z) : null; };
  const drop = ({ ribbon }: Trail) => { group.remove(ribbon.mesh); ribbon.dispose(); };
  const where = (f: Thrown, k: number) => f.from.clone().lerp(f.to(), k).addScaledVector(UP, f.back ? Math.sin(k * Math.PI) * KNIFE.arc : 0);
  const send = (f: Thrown) => { const ribbon = new Ribbon(f.free ? FREE : SILVER); ribbon.mesh.visible = false; group.add(ribbon.mesh); thrown.push(f); trails.push({ ribbon, of: f }); };

  return {
    group, early: true,
    welcome() { trails.forEach(drop); trails = []; thrown = []; loose = []; soon = []; rests.clear(); },
    news(news) {
      const m = news as OffhandNews, now = performance.now();
      if (m.t === 'knives') { left = m.left; return; }
      if (m.t === 'soon') { soon.push({ by: m.by, until: now + m.ms }); return; }
      if (m.t === 'stuck') { rests.set(m.id, { who: m.who, x: m.x, z: m.z, dir: m.dir, in: stuckIn(m.id, m.dir), at: now, free: !!m.free }); return; }
      if (m.t === 'lies') { rests.set(m.id, { who: null, x: m.x, z: m.z, dir: m.dir, in: stuckIn(m.id, m.dir), at: now, free: false }); return; }
      if (m.t === 'gone') { for (const id of m.ids) { const rest = rests.get(id); if (rest) rest.goes = now; } return; }
      if (m.t === 'back') for (const id of m.ids) rests.delete(id);
      const from = hand(m.by);
      if (!from) return;
      if (m.t === 'knife') {
        if (!m.free) fireballsOf(game).cast(m.by, m.dir, now);
        const to = new THREE.Vector3(from.x + Math.sin(m.dir) * m.far, 0.6, from.z + Math.cos(m.dir) * m.far);
        if (!m.free) soon = soon.filter(s => s.by !== m.by);
        const some = m.free ? undefined : loose.find(l => l.one.who === m.by), i = some?.left.shift(), one = some?.one ?? offBlade(game, m.by, m.dir, 1, now), at = one && looseAt(game, one, now, i === undefined ? 0 : leanOf(i)); if (some && !some.left.length) loose = loose.filter(l => l !== some);
        if (at) from.set(at.x, at.y, at.z);
        else if (m.free) { const on = Math.min(AHEAD, m.far * 0.6); from.set(from.x + Math.sin(m.dir) * on, 0.6, from.z + Math.cos(m.dir) * on); }
        send({ from, to: () => to, at: now, ms: Math.max(60, m.ms), back: false, free: !!m.free });
        // The arm is busy with the end of the combo.
        if (!m.free) fight.note({ t: 'swing', who: m.by, move: 0, weapon: 'fists' });
      } else for (let i = 0; i < m.ids.length; i++) { let last = from; send({ from: new THREE.Vector3(m.x, 0.7, m.z), to: () => (last = hand(m.by) ?? last), at: now + i * 80, ms: KNIFE.back, back: true }); }
    },
    frame(now) {
      thrown = thrown.filter(f => now < f.at + f.ms);
      for (const [id, o] of rests) if (o.goes && now > o.goes + VANISHES) rests.delete(id);
      const still = [...rests.values()].flatMap(o => {
        const size = new THREE.Vector3(1, 1, 1).multiplyScalar(KNIFE.size * (o.free ? BIGGER : 1) * (o.goes ? 1 - clamp((now - o.goes) / VANISHES) : 1)), shakes = Math.max(0, 1 - (now - o.at) / 250) * Math.sin(now * 0.06) * 0.25 * KNIFE.wobble;
        // Tilted out of the ground, so that they are easy to see.
        if (o.who === null) return [new THREE.Matrix4().compose(new THREE.Vector3(o.x, 0.3, o.z), new THREE.Quaternion().setFromUnitVectors(UP, new THREE.Vector3(Math.sin(o.dir) * 0.6 + shakes, -1, Math.cos(o.dir) * 0.6).normalize()), size.multiplyScalar(1.15))];
        const core = o.who > 0 ? coresOf(game).foe(o.who) : o.who === 0 ? bossCore(game) : null;
        // Something else that can be hit, such as a lamb, has no figure of its own to hold on to.
        const { at, way, wide } = core ? o.in.in(core, group) : { at: new THREE.Vector3(o.x, 0.45, o.z), way: new THREE.Vector3(Math.sin(o.dir), -0.2, Math.cos(o.dir)).normalize(), wide: 0.3 };
        if (!core && o.who >= 0) return [];
        const out = wide + SHOWS - KNIFE_END;
        return [new THREE.Matrix4().compose(at.addScaledVector(way, -out), new THREE.Quaternion().setFromUnitVectors(UP, way.setY(way.y + shakes).normalize()), size)];
      });
      soon = soon.filter(s => {
        if (stillSwings(game, s.by, now) && now < s.until) return true;
        const one = offBlade(game, s.by, null, s.until - now, now); if (one) loose.push({ one, left: Array.from({ length: FAN.many }, (_, i) => i) }); return false;
      });
      loose = loose.filter(l => !givesUp(l.one, now));
      const waits = loose.flatMap(({ one, left }) => left.flatMap(i => {
        const at = looseAt(game, one, now, leanOf(i)), way = one.dir + leanOf(i); if (!at) return [];
        return [new THREE.Matrix4().compose(new THREE.Vector3(at.x, at.y, at.z), new THREE.Quaternion().setFromUnitVectors(UP, new THREE.Vector3(Math.sin(way), 0, Math.cos(way))), new THREE.Vector3(1, 1, 1).multiplyScalar(KNIFE.size * grownIn(one, now)))];
      }));
      knives.place([...still, ...waits, ...thrown.filter(f => now >= f.at).map(f => {
        const q = clamp((now - f.at) / f.ms), way = new THREE.Vector3().subVectors(f.to(), f.from), turn = new THREE.Quaternion().setFromUnitVectors(UP, way.lengthSq() ? way.normalize() : UP);
        if (f.back) turn.premultiply(new THREE.Quaternion().setFromAxisAngle(EYE, now * 0.03 * KNIFE.spin));
        return new THREE.Matrix4().compose(where(f, q), turn, new THREE.Vector3(1, 1, 1).multiplyScalar(KNIFE.size * (f.free ? BIGGER : 1)));
      })]);
      trails = trails.filter(t => {
        const { of, ribbon } = t, q = (now - of.at) / of.ms;
        if (now > of.at + of.ms + 120) { drop(t); return false; }
        if (q >= 0) ribbon.show(k => where(of, k), clamp(q - KNIFE.tail), clamp(q), () => KNIFE.trail, EYE);
        return true;
      });
    },
  };
}

export const offhands = { live: game => (game.gear ? live(game) : { group: new THREE.Group() }) } satisfies FeatureView;
