// Using a Golden Thread. A golden thread runs out of the hand, winds up around whoever uses it from the feet to over the head, led by a needle, and lifts them off the ground. Then it pulls tight and sews itself into them: the gold is in them now, and as it catches they burst open and come down stronger.
// Everyone sees it. Who does it and since when is in client/threads.ts, and any step or hit lets the thread fall off them again. A higher level has more turns.
import * as THREE from 'three';
import { THREAD } from '../../../rules/golden-thread';
import { clamp, mix, smooth } from '../../../rules/numbers';
import { fightOf } from '../../fight';
import type { Game } from '../../game';
import { actor, fades } from '../../others';
import { Ribbon } from '../../pack/vine';
import { FALLS_MS, sewing, SHINES_MS, type Sewn } from '../../threads';
import { forgetLight, lightUp } from '../body-light';
import { heightAt } from '../mountain/ground';
import { airOf } from '../wind/wind';
import { NONE } from './energy';
import type { FeatureView, Scene } from './scene';

/** From the edge in, as the thread in the bag. */
const GOLD = ['#b87018', '#ffc93c', '#fff6cf'] as const;
/** When each part of it begins or ends, in milliseconds from the start: the thread leaves the hand, the last of it is out, it begins to pull tight, and is all in. */
const T = { out: 260, round: 1950, tight: 2060, in: 2720, ends: THREAD.takes } as const;
/** Once it is done: how long they take to burst open, how long they stay so in the air, when they are down again, and how long the ring and the threads that fly off last. */
const B = { bursts: 60, opens: 130, falls: 420, down: 640, ring: 620, flies: 760 } as const;
/** radius: how far the thread is from them, in tiles. tall: how high it winds. lift: how high they float. wide: half of how wide the thread is. */
const SIZE = { radius: 0.56, tall: 1.55, lift: 0.34, wide: 0.036 } as const;
/** The turns of the first level, and the most. */
const TURNS = { first: 3, most: 6 } as const, turnsAt = (level: number) => Math.min(TURNS.most, TURNS.first + (level - 1) * 0.5);
/** Which part of the thread is still on its way from the hand to their feet. */
const LEAD = 0.12;
/** The stitches in the ring on the ground, and how many threads fly off. */
const STITCHES = 18, FLY = 6;
const EYE = new THREE.Vector3(0, 0, -1).applyQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.7, 0.733, 0, 'YXZ')));
const ease = (t: number) => smooth(clamp(t)), out = (t: number) => 1 - (1 - clamp(t)) ** 3;

/** A long needle that points along z, dark on one side, with its thread at the end. */
function needleShape(): THREE.BufferGeometry {
  const rows = [[-0.15, 0.012], [-0.1, 0.034], [0.02, 0.026], [0.24, 0.001]] as const, at: number[] = [], tint: number[] = [], c = new THREE.Color();
  for (let i = 0; i + 1 < rows.length; i++) for (let k = 0; k < 4; k++) {
    const [z0, r0] = rows[i]!, [z1, r1] = rows[i + 1]!, a = k * Math.PI / 2, b = a + Math.PI / 2, p = (z: number, r: number, w: number) => [Math.cos(w) * r, Math.sin(w) * r, z];
    c.set(GOLD[k === 0 ? 2 : k === 3 ? 0 : 1]!);
    for (const v of [p(z0, r0, a), p(z0, r0, b), p(z1, r1, b), p(z0, r0, a), p(z1, r1, b), p(z1, r1, a)]) { at.push(...v); c.toArray(tint, tint.length); }
  }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3)).setAttribute('color', new THREE.Float32BufferAttribute(tint, 3));
}
/** A ring of stitches flat on the ground, 1 tile wide to its middle: long ones and gaps, each darker at its edge. */
function stitchesShape(): THREE.BufferGeometry {
  const at: number[] = [], tint: number[] = [], c = new THREE.Color(), step = Math.PI * 2 / STITCHES;
  [[0.05, 0.6], [0.034, 0.54], [0.014, 0.44]].forEach(([wide, long], layer) => {
    c.set(GOLD[layer]!);
    for (let i = 0; i < STITCHES; i++) for (let k = 0; k < 6; k++) {
      const a = (i + (k / 6 - 0.5) * long!) * step, b = (i + ((k + 1) / 6 - 0.5) * long!) * step, thin = (q: number) => wide! * Math.sqrt(1 - Math.abs(q / 3 - 1) ** 3), w0 = thin(k), w1 = thin(k + 1), y = layer * 0.004;
      const p = (r: number, w: number) => [Math.sin(w) * r, y, Math.cos(w) * r];
      for (const v of [p(1 - w0, a), p(1 + w0, a), p(1 + w1, b), p(1 - w0, a), p(1 + w1, b), p(1 - w1, b)]) { at.push(...v); c.toArray(tint, tint.length); }
    }
  });
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3)).setAttribute('color', new THREE.Float32BufferAttribute(tint, 3));
}
const paint = () => fades(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }));

interface Shown { sewn: Sewn; group: THREE.Group; thread: Ribbon; needle: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; rings: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[]; fly: Ribbon[]; turns: number; stitched: number; pulled: boolean; burst: boolean; loose: boolean }

function live(game: Game): Scene {
  const group = new THREE.Group(), fight = fightOf(game), shown = new Map<number, Shown>(), calm = matchMedia('(prefers-reduced-motion: reduce)'), needleOf = needleShape(), stitches = stitchesShape();
  const at = new THREE.Vector3(), next = new THREE.Vector3(), hand = new THREE.Vector3();
  function make(who: number, sewn: Sewn): Shown {
    actor(who);
    const all = new THREE.Group(), turns = turnsAt(sewn.level), thread = new Ribbon(GOLD, 9, Math.round(26 * turns) + 20), needle = new THREE.Mesh(needleOf, paint()), fly = Array.from({ length: FLY }, () => new Ribbon(GOLD, 9, 24));
    const rings = [0, 1].map(() => { const m = new THREE.Mesh(stitches, paint()); m.renderOrder = 3; m.visible = false; return m; });
    actor(null);
    needle.renderOrder = 10; needle.visible = false; for (const f of fly) f.mesh.visible = false;
    all.add(thread.mesh, needle, ...rings, ...fly.map(f => f.mesh)); group.add(all);
    const s: Shown = { sewn, group: all, thread, needle, rings, fly, turns, stitched: 0, pulled: false, burst: false, loose: false };
    shown.set(who, s); return s;
  }
  function drop(who: number) {
    const s = shown.get(who); if (!s) return;
    group.remove(s.group); s.thread.dispose(); for (const f of s.fly) f.dispose(); for (const m of [s.needle, ...s.rings]) m.material.dispose();
    const own = lightUp(who); own.power = own.draw = 0; if (own.guard < 0.01) forgetLight(who);
    shown.delete(who);
  }
  const sounds = (who: number, sound: 'spool' | 'stitch' | 'tighten' | 'threaded' | 'unwound', x: number, z: number, n = 0) => fight.note({ t: 'scene', sound, by: who, x, z, ...(n && { n }) });

  function frame(now: number) {
    for (const [who, sewn] of sewing) {
      const person = game.people.get(who); if (!person) continue;
      let s = shown.get(who); if (s && s.sewn !== sewn) { drop(who); s = undefined; }
      const { x, z, facing } = person.shown, ground = heightAt(x, z), ends = sewn.done ?? sewn.let ?? now, ms = Math.min(ends - sewn.since, THREAD.takes), floats = calm.matches ? 0.12 : 1;
      if (!s) { s = make(who, sewn); if (!sewn.done && !sewn.let) sounds(who, 'spool', x, z); }
      const { turns } = s, after = sewn.done ? now - sewn.done : -1, falls = sewn.let ? clamp((now - sewn.let) / FALLS_MS) : 0;
      // Up as the thread winds, a little higher as it pulls tight, and down again after the burst.
      const rises = ease((ms - 420) / 1700), high = after >= 0 ? (after < B.opens ? 1 + 0.35 * out(after / B.opens) : 1.35 * (1 - clamp((after - B.opens) / (B.falls - B.opens)) ** 2)) : rises * (1 - ease(falls * 2.2));
      const lift = SIZE.lift * floats * Math.max(0, high) + (after < 0 && !falls ? 0.018 * floats * rises * Math.sin(now / 190) : 0), tight = ease((ms - T.tight) / (T.in - T.tight));

      // The thread. The hand that holds it is on their right.
      const cos = Math.cos(facing), sin = Math.sin(facing), side = 0.2, ahead = 0.34;
      hand.set(x + side * cos + ahead * sin, ground + lift + 0.98, z - side * sin + ahead * cos);
      const spin = now / 900, from = facing + 0.6, path = (t: number, to = new THREE.Vector3()) => {
        // On its way from the hand it already goes around with the first turn, so there is no corner where the two meet.
        const v = (t - LEAD) / (1 - LEAD), u = clamp(v), a = from + spin * 0.7 + v * turns * Math.PI * 2;
        // It pulls tight from below, one turn after the other.
        const k = ease(tight * 1.7 - u * 0.7), r = mix(SIZE.radius * (1 - 0.32 * u * u) + 0.03 * Math.sin(a * 3 + now / 240), 0.15, k) + 0.5 * out(falls) * (0.4 + 0.6 * u);
        const tall = mix(0.06 + SIZE.tall * u, 0.22 + 0.86 * u, k), y = falls ? Math.max(0.04, tall * (1 - falls * falls * 1.25)) : tall;
        to.set(x + Math.sin(a) * r, ground + (falls ? 0 : lift * 0.8) + y, z + Math.cos(a) * r);
        if (t < LEAD && !falls) { to.lerpVectors(hand, to, smooth(t / LEAD)); }
        return to;
      };
      const goes = clamp((ms - T.out) / (T.round - T.out)), head = goes < 1 ? 1 - (1 - goes) ** 1.35 : 1, tail = LEAD * ease((ms - T.round + 260) / 320);
      const sinks = after >= 0 ? 0 : 1 - ease((ms - T.in + 160) / 190), stays = sinks * (1 - falls ** 3);
      s.thread.mesh.visible = false;
      if (ms > T.out && stays > 0.01) { s.thread.show(path, tail, Math.max(tail, head), () => SIZE.wide * (1 + 0.5 * tight) * Math.min(1, stays * 1.4), EYE); s.thread.mesh.material.opacity = Math.min(1, stays * 1.6); }
      // The needle is at its head until it goes in at the heart.
      const dives = ease((ms - T.round) / 210); s.needle.visible = ms > T.out && dives < 0.98 && !falls && after < 0;
      if (s.needle.visible) {
        path(head, at); path(Math.max(0, head - 0.012), next); next.sub(at).negate();
        if (dives > 0) { const heart = hand.set(x, ground + lift + 0.66, z); next.lerp(heart.clone().sub(at), Math.min(1, dives * 2)); at.lerp(heart, dives); const bow = Math.sin(dives * Math.PI) * 0.42; at.x += sin * bow; at.z += cos * bow; at.y += bow * 0.3; }
        s.needle.position.copy(at); s.needle.lookAt(at.x + next.x, at.y + next.y, at.z + next.z); s.needle.scale.setScalar(1.25 * (1 - 0.6 * dives));
      }
      // Each half turn is heard as a stitch, and each a little higher.
      const turn = Math.floor(clamp((head - LEAD) / (1 - LEAD)) * turns * 2 + 0.001);
      if (!sewn.let && !sewn.done && turn > s.stitched) { s.stitched = turn; sounds(who, 'stitch', x, z, turn); }
      if (!sewn.let && !sewn.done && !s.pulled && ms > T.tight) { s.pulled = true; sounds(who, 'tighten', x, z); }
      if (sewn.let && !s.loose) { s.loose = true; if (ms > T.out) sounds(who, 'unwound', x, z); }

      // The light of it on their body: first only where the thread goes, then all of them.
      const own = lightUp(who), shines = after >= 0 ? (1 - ease((after - 160) / (SHINES_MS - 260))) : 0.2 * rises + 0.8 * tight;
      own.kind = 'yellow'; own.power = Math.max(0, shines * (1 - falls)); own.front = after >= 0 ? 1.7 : 0.25 + 1.45 * Math.max(rises * 0.5, tight); own.draw = after >= 0 ? 0 : tight; own.flow = now / 700;

      if (after >= 0 && !s.burst) {
        s.burst = true; actor(who); sounds(who, 'threaded', x, z);
        airOf(game).burst({ x, z, from: 0.3, far: 2.6, at: now, ends: now + 340, high: 0.4 }); actor(null);
      }
      s.rings.forEach((m, i) => { const q = clamp((after - i * 90) / B.ring); m.visible = after >= i * 90 && q < 1; if (!m.visible) return; m.position.set(x, ground + 0.07 + i * 0.01, z); m.rotation.y = (i ? -1 : 1) * (0.5 * out(q)) + i * 0.17; m.scale.set(0.25 + (i ? 1.25 : 2.05) * out(q), 1, 0.25 + (i ? 1.25 : 2.05) * out(q)); m.material.opacity = 1 - ease((q - 0.5) * 2); });
      s.fly.forEach((f, i) => {
        const q = after / (B.flies - 40 * (i % 3)); f.mesh.visible = false; if (after < 0 || q >= 1) return;
        const a = facing + (i + 0.5) / FLY * Math.PI * 2, far = 1.05 + 0.25 * (i % 2), y0 = ground + SIZE.lift * floats + 0.7;
        f.show(t => { const r = far * t, curl = 0.16 * Math.sin(t * 5 + i) * t; return new THREE.Vector3(x + Math.sin(a) * r + Math.cos(a) * curl, y0 + 1.15 * t - 1.35 * t * t - 0.25 * q * q, z + Math.cos(a) * r - Math.sin(a) * curl); }, clamp(q * 1.45 - 0.45), out(q * 1.15), t => 0.045 * (1 - q * q) * (0.45 + 0.55 * t), EYE);
      });
      if (!person.walking && !fight.busy(who, now) && !fight.down.has(who)) pose(person, ms, after, falls, lift, tight, now);
    }
    for (const who of shown.keys()) if (!sewing.has(who)) drop(who);
  }
  /** They hold the thread out, open up as it winds around them, curl up as it pulls tight, and burst open. */
  function pose(person: NonNullable<ReturnType<typeof game.people.get>>, ms: number, after: number, falls: number, lift: number, tight: number, now: number) {
    const in_ = ease(ms / 260), winds = ease((ms - 500) / 900), opens = after < 0 ? 0 : 1 - ease((after - B.opens - 60) / (B.falls - B.opens)), lands = after < B.falls ? 0 : Math.sin(clamp((after - B.falls) / (B.down - B.falls)) * Math.PI);
    const much = (after >= 0 ? 1 - ease((after - B.down + 60) / 240) : in_) * (1 - ease(falls * 1.6)), sways = 0.05 * Math.sin(now / 330) * winds * (1 - tight);
    // From curled up to wide open, fast but never within one picture.
    const curled = { lean: -0.16 * winds * (1 - tight) + 0.36 * tight + sways, drop: 1.5 * tight, give: 0.1 * tight, head: mix(-0.2 * winds, 0.32, tight), left: [mix(0.75 * winds, 0.62, tight), 0.15 * tight], right: [mix(mix(0.72, 0.95, winds), 0.62, tight), 0.3 * (1 - tight)], foot: [-1.6 * tight, 0.8 * tight], wide: 0.6 * winds };
    const open = { lean: -0.3 * opens + 0.3 * lands, drop: 5 * lands, give: -0.14 * opens + 0.2 * lands, head: -0.35 * opens }, q = after < 0 ? 0 : ease(after / B.bursts), to = (from: number, then: number) => mix(from, then, q) * much;
    person.drawn = Math.min(person.drawn, 1 - much);
    person.pose = {
      ...person.pose, lift, stride: 0, lean: to(curled.lean, open.lean), drop: to(curled.drop, open.drop), hop: 0, twist: 0,
      arms: [{ up: to(curled.left[0]!, 1.45 * opens), out: to(curled.left[1]!, 0) }, { up: to(curled.right[0]!, 1.45 * opens), out: to(curled.right[1]!, 0) }],
      more: { ...NONE, give: to(curled.give, open.give), head: [0, to(curled.head, open.head), 0], feet: [[-curled.wide * much, 0, to(curled.foot[0]!, 0), 0], [curled.wide * much, 0, to(curled.foot[1]!, 0), 0]] },
    };
  }
  return { group, grounded: true, welcome() { for (const who of [...shown.keys()]) drop(who); }, frame };
}
export const thread = { live: game => (game.gear ? live(game) : { group: new THREE.Group() }) } satisfies FeatureView;
