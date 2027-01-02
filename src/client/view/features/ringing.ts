// On trial, only in the lab (rules/ringing.ts): what hearts and the Bluebell do when something beside them goes off. A cloth heart beats once before the chest and sinks into the body.
// Each ring of a Bluebell is a small bell that hangs around the hips for as long as it helps. All of them swing when a new one comes, and each wilts on its own.
import * as THREE from 'three';
import type { RingingNews } from '../../../rules/features/ringing';
import { clamp } from '../../../rules/numbers';
import { RINGS } from '../../../rules/ringing';
import type { Game } from '../../game';
import { Batch } from '../ink';
import { heightAt } from '../mountain/ground';
import { rings, soft, toward } from '../soft';
import { Bits } from './bits';
import type { FeatureView, Scene } from './scene';

/** ring, high: how far the bells are from the body and how high, in tiles. round: how long one goes around. grows, wilts: milliseconds. swings: how long they ring. beat: how long a heart is there. others: how large it all is on someone else. */
const LOOK = { ring: 0.46, high: 0.44, round: 7400, grows: 200, wilts: 350, swings: 700, beat: 560, others: 0.7 };
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** The way to whoever looks at the picture. */
const TO_EYE = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.7, 0.733, 0, 'YXZ'));

/** One bluebell, hanging from its stem at 0: a long bell whose six tips curl up. */
function bell() {
  const bulge = (q: number) => 0.03 + 0.055 * Math.sin(Math.min(1, q * 1.5) * Math.PI / 2) + 0.05 * q ** 5;
  const cup = rings(12, 30, (q, a) => { const tip = Math.cos(a * 6), r = bulge(q) * (1 + 0.1 * tip * q * q); return V(Math.sin(a) * r, -0.05 - 0.17 * q + 0.03 * q ** 4 * tip, Math.cos(a) * r); }, (q, a) => V(Math.cos(a * 6), q, 0));
  const light = new THREE.Color(0xc9d6ff), stem = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0, 0.05, -0.05), V(0, 0.04, -0.01), V(0, -0.05, 0)]), 8, 0.011, 6);
  return [soft(cup, [0x39419a, 0x6a7be0, 0xaebcff], c => toward(c, light, 0.55 * clamp((c.l.y - 0.72) / 0.28))), soft(stem, [0x2f6a3a, 0x62a94f, 0xb0d878]), soft(new THREE.SphereGeometry(0.026, 10, 8).translate(0, -0.215, 0), [0xb07a20, 0xf6c552, 0xfff0b0])];
}
/** A stuffed heart of rose cloth, with a seam around it. It looks along +z. */
function heart() {
  const edge = (a: number) => { const s = Math.sin(a); return V(0.16 * s ** 3, (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * 0.01, 0); };
  const pale = new THREE.Color(0xffe3dc);
  return [soft(rings(20, 44, (q, a) => { const side = q * 2 - 1, k = Math.sqrt(Math.max(0, 1 - side * side)), e = edge(a); return V(e.x * k, e.y * k, 0.07 * side); }, q => V(0, q, 0)), [0xa33a55, 0xe8748c, 0xffb9bd], c => toward(c, pale, 0.75 * clamp(1 - Math.abs(c.l.y - 0.5) / 0.05)))];
}

interface State { /** When each ends. */ bells: number[]; born: number[]; rung: number; beat: number }
function live(game: Game): Scene {
  const group = new THREE.Group(), bells = bell().map(g => new Batch(g)), hearts = heart().map(g => new Batch(g)), bits = new Bits(), states = new Map<number, State>();
  group.add(...bells.map(b => b.group), ...hearts.map(b => b.group), bits.mesh);
  let before = 0;
  return {
    group, grounded: true, early: true,
    welcome() { states.clear(); },
    news(news) {
      const m = news as unknown as RingingNews, now = performance.now(), s = states.get(m.by) ?? { bells: [], born: [], rung: -Infinity, beat: -Infinity }, who = game.people.get(m.by)?.shown;
      states.set(m.by, s);
      // One that is there already goes on, and only those that are new grow.
      if (m.bells) { const had = s.bells.filter(t => t > now).length; s.bells = m.bells.map(left => now + left); s.born = s.bells.map((_, i) => (i < Math.min(had, s.bells.length - 1) ? 0 : now)); s.rung = now; if (who) bits.throw('petal', m.by === game.me?.id ? 4 : 2, who.x, who.z, 0, Math.PI, 1.4, [0x8f9df0, 0xc9d6ff], heightAt(who.x, who.z) + 0.5, 0.35); }
      // Several within one beat are one beat.
      if (m.beats && now > s.beat + LOOK.beat * 0.6) s.beat = now;
    },
    frame(now) {
      const at: THREE.Matrix4[] = [], beats: THREE.Matrix4[] = [], ms = Math.min(100, now - before); before = now;
      for (const [id, s] of states) {
        const shown = game.people.get(id)?.shown;
        if (!shown) { states.delete(id); continue; }
        const big = id === game.me?.id ? 1 : LOOK.others, ground = heightAt(shown.x, shown.z), since = now - s.rung, swing = since < LOOK.swings ? 0.75 * Math.sin(since / 55) * (1 - since / LOOK.swings) ** 1.5 : 0;
        s.bells.forEach((until, i) => {
          const left = until - now, size = clamp((now - s.born[i]!) / LOOK.grows) * clamp(left / LOOK.wilts);
          if (size <= 0.01) return;
          const a = -now / LOOK.round * Math.PI * 2 + i / Math.max(3, s.bells.length) * Math.PI * 2, k = big * (0.6 + 0.4 * size) * (left < LOOK.wilts ? size : Math.min(1, size * 1.2));
          at.push(new THREE.Matrix4().compose(V(shown.x + Math.sin(a) * LOOK.ring, ground + LOOK.high + 0.1 - 0.12 * clamp(1 - left / LOOK.wilts), shown.z + Math.cos(a) * LOOK.ring), new THREE.Quaternion().setFromEuler(new THREE.Euler(swing - 0.15, a, swing * 0.5, 'YXZ')), V(k, k, k)));
        });
        const q = (now - s.beat) / LOOK.beat;
        if (q >= 0 && q < 1) {
          // It swells, beats once more, and goes into the chest.
          const grow = clamp(q / 0.18), sink = clamp((q - 0.6) / 0.4), k = big * 1.15 * grow * (1 + 0.22 * Math.max(0, Math.sin(q * Math.PI * 4)) * (1 - q)) * (1 - 0.9 * sink), out = V(0, 0, 0.5 * (1 - 0.8 * sink)).applyQuaternion(TO_EYE);
          beats.push(new THREE.Matrix4().compose(V(shown.x, ground + 0.72, shown.z).add(out), TO_EYE, V(k, k, k)));
        }
      }
      for (const b of bells) b.place(at);
      for (const b of hearts) b.place(beats);
      bits.frame(ms / 1000);
    },
  };
}
export const ringing = { live: game => (RINGS.on ? live(game) : { group: new THREE.Group() }) } satisfies FeatureView;
