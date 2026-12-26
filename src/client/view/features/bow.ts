// How the Willow Bow and the Spool Quiver look: the string and what lies on it, arrows that fly with a thread behind them and stick in the ground, and all of them coming back. See rules/features/bow.ts.
import * as THREE from 'three';
import { BOW, linesOf, QUIVER, type BowNews } from '../../../rules/features/bow';
import type { Element } from '../../../rules/features/build';
import { clamp } from '../../../rules/numbers';
import { bowOf, type SeenArrow } from '../../bow';
import { fightOf } from '../../fight';
import type { Game } from '../../game';
import { Ribbon } from '../../pack/vine';
import { willowArrow } from '../gear/worn';
import { Batch, ON_GROUND } from '../ink';
import { freeFist, onBlade } from '../people';
import { pullOf } from './bow-pose';
import type { FeatureView, Scene } from './scene';

type Look = Element | 'none' | 'gold';
const LOOKS: readonly Look[] = ['none', 'gold', 'fire', 'lightning', 'life'];
/** What flies behind an arrow, from the edge in. */
const TRAILS: Record<Look, readonly string[]> = { none: ['#3a7f86', '#9be0d2', '#f7fff4'], gold: ['#b4602a', '#ffc93d', '#fffbe6'], fire: ['#8f2b1c', '#ff8a3c', '#ffe28a'], lightning: ['#27407f', '#86c4f8', '#f4fbff'], life: ['#22624c', '#83ea3e', '#f3ffc9'] };
const GLOWS: Record<Look, number> = { none: 0xf7fff4, gold: 0xffdf86, fire: 0xff9a4a, lightning: 0xb4dcff, life: 0xb6f27a };
/** From the camera into the world. */
const EYE = new THREE.Vector3(0, 0, -1).applyQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.7, 0.733, 0, 'YXZ'))), UP = new THREE.Vector3(0, 1, 0);
/** How long an arrow is, how high it flies, and how deep it goes into the ground. */
const LONG = 0.78, HIGH = 0.72, DEEP = 0.1;
/** The ends of the bow, from the hand: along it, and to the side of the string. */
const TIPS = [[0.58, -0.17], [-0.58, -0.17]] as const;
const MOST_TRAILS = 24, CROSS = 300;

interface Line { ribbon: Ribbon; look: Look; busy: boolean }
interface Mark { at: number; ms: number; show: (q: number, ribbon: Ribbon) => void; line: Line }

function live(game: Game): Scene {
  const group = new THREE.Group(), fight = fightOf(game), state = bowOf(game);
  const solid = new Batch(willowArrow()), hot = new Map(LOOKS.map(l => [l, new Batch(willowArrow(GLOWS[l]), true)]));
  group.add(solid.group, ...[...hot.values()].map(b => b.group));
  const lines: Line[] = [], marks: Mark[] = [], caught = new Map<number, number>();
  const strings = new Map<number, Ribbon>(), rings: { mesh: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>; used: boolean }[] = [];
  /** Lines are kept and used again, because a volley needs ten at once. */
  const lineOf = (look: Look): Line | null => {
    let line = lines.find(l => !l.busy && l.look === look);
    if (!line) { if (lines.filter(l => l.look === look).length >= MOST_TRAILS) return null; line = { ribbon: new Ribbon(TRAILS[look]), look, busy: false }; line.ribbon.mesh.visible = false; group.add(line.ribbon.mesh); lines.push(line); }
    line.busy = true; return line;
  };
  const mark = (look: Look, ms: number, show: Mark['show']) => { const line = lineOf(look); if (line) marks.push({ at: performance.now(), ms, show, line }); };
  const ring = (x: number, z: number, size: number, color: number, opacity: number) => {
    let r = rings.find(o => !o.used);
    if (!r) { r = { mesh: new THREE.Mesh(new THREE.RingGeometry(0.82, 1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, ...ON_GROUND })), used: false }; r.mesh.renderOrder = 2; group.add(r.mesh); rings.push(r); }
    r.used = true; r.mesh.visible = true; r.mesh.position.set(x, 0.04, z); r.mesh.scale.setScalar(size); r.mesh.material.color.set(color); r.mesh.material.opacity = opacity;
  };
  const lookOf = (a: SeenArrow): Look => a.element ?? (a.hot ? 'gold' : 'none');
  const hand = (id: number) => { const p = game.people.get(id), at = p && freeFist(p.shown, p.pose); return at ? new THREE.Vector3(at.x, at.y, at.z) : null; };
  const flown = (a: SeenArrow, now: number) => Math.min(a.far, (now - a.at) / 1000 * BOW.speed);
  /** The tip of an arrow this far along, and which way it points. It dips into the ground over its last bit. */
  const tip = (a: SeenArrow, far: number) => { const q = clamp((far - a.far + 1.6) / 1.6); return new THREE.Vector3(a.x + Math.sin(a.dir) * far, HIGH + (-DEEP - HIGH) * q * q, a.z + Math.cos(a.dir) * far); };
  const cross = (x: number, z: number, dir: number, size: number, look: Look) => {
    const side = new THREE.Vector3(Math.cos(dir), 0, -Math.sin(dir));
    for (const s of [1, -1]) mark(look, CROSS, (q, ribbon) => ribbon.show(k => new THREE.Vector3(x, 0.6, z).addScaledVector(side, (k - 0.5) * 2 * size).add(new THREE.Vector3(0, s * (k - 0.5) * 1.6 * size, 0)).addScaledVector(EYE, -0.9), clamp(q * 2 - 1), clamp(q * 2.8), k => 0.12 * size * Math.sin(k * Math.PI), EYE));
  };
  const forget = () => { state.arrows = []; state.nocked.clear(); caught.clear(); };

  return {
    group, early: true,
    welcome: forget,
    news(news) {
      const m = news as BowNews, now = performance.now(), me = 'by' in m ? game.people.get(m.by)?.shown : undefined;
      if (m.t === 'shot') {
        for (const [id, x, z, dir, far] of m.arrows) state.arrows.push({ id, by: m.by, element: m.element, hot: m.kind === 'volley', x, z, dir, far, at: now, down: 0, until: m.lies, called: 0, from: { x, y: HIGH, z } });
        const dir = m.arrows.reduce((sum, a) => sum + a[3], 0) / m.arrows.length;
        fight.note({ t: 'bow', does: m.kind === 'throw' ? 'quick' : m.kind, by: m.by, x: m.arrows[0]![1], z: m.arrows[0]![2], dir: m.arrows[Math.floor(m.arrows.length / 2)]![3] ?? dir, n: m.arrows.length });
      } else if (m.t === 'back') {
        const ids = new Set(m.ids);
        for (const a of state.arrows) if (ids.has(a.id)) { const at = tip(a, flown(a, now)); a.called = now; a.from = { x: at.x, y: Math.max(0.05, at.y), z: at.z }; }
        caught.set(m.by, 0);
        if (me) fight.note({ t: 'bow', does: 'call', by: m.by, x: me.x, z: me.z, dir: me.facing, n: m.ids.length });
      } else if (m.t === 'gone') { const ids = new Set(m.ids); state.arrows = state.arrows.filter(a => !ids.has(a.id)); }
      else if (m.t === 'nocked') {
        if (!m.count) { state.nocked.delete(m.by); return; }
        state.nocked.set(m.by, { count: m.count, at: now });
        if (me) fight.note({ t: 'bow', does: 'nocked', by: m.by, x: me.x, z: me.z, dir: me.facing, n: m.count });
      } else {
        const element = state.arrows.find(a => a.by === m.by)?.element ?? null;
        fight.note({ t: 'bow', does: m.stitched ? 'stitch' : 'pierce', by: m.by, x: m.x, z: m.z, dir: m.dir, n: m.n });
        if (m.stitched) cross(m.x, m.z, m.dir, 1.1, element ?? 'gold');
      }
    },
    frame(now) {
      for (const l of lines) { l.busy = marks.some(o => o.line === l); if (!l.busy) l.ribbon.mesh.visible = false; }
      for (const r of rings) { r.used = false; r.mesh.visible = false; }
      const still: THREE.Matrix4[] = [], bright = new Map<Look, THREE.Matrix4[]>(LOOKS.map(l => [l, []])), turn = new THREE.Quaternion(), one = new THREE.Vector3();
      /** An arrow with its tip here, pointing this way. */
      const put = (list: THREE.Matrix4[], at: THREE.Vector3, way: THREE.Vector3, size = 1) => list.push(new THREE.Matrix4().compose(at.clone().addScaledVector(way, -LONG * size), turn.setFromUnitVectors(UP, way), one.setScalar(size)));

      const home: SeenArrow[] = [];
      for (const a of state.arrows) {
        const look = lookOf(a);
        if (!a.called) {
          const far = flown(a, now), at = tip(a, far);
          if (far < a.far) {
            put(bright.get(look)!, at, at.clone().sub(tip(a, far - 0.3)).normalize(), a.hot ? 1.25 : 1.1);
          } else if (!a.down) { a.down = now; a.until += now; fight.note({ t: 'bow', does: 'stick', by: a.by, x: at.x, z: at.z, dir: a.dir, n: 1 }); }
          // The trail catches up with it once it is in the ground.
          const since = a.down ? (now - a.down) / 150 : 0, long = a.hot ? 4.2 : 2.8;
          if (since < 1) { const line = lineOf(look), start = Math.max(0, far - long * (1 - since)), wide = a.hot ? 0.13 : 0.085; line?.ribbon.show(k => tip(a, start + (far - start) * k), 0, 1, k => wide * k * (1 - since * 0.6), EYE); }
          if (a.down) {
            // It stands there leaning, and shivers when it goes in and again shortly before it is gone.
            const age = now - a.down, left = a.until - now, shiver = Math.sin(age / 16) * 0.3 * Math.exp(-age / 130), tilt = 0.62 + shiver * 0.5, way = new THREE.Vector3(Math.sin(a.dir + shiver) * Math.sin(tilt), -Math.cos(tilt), Math.cos(a.dir + shiver) * Math.sin(tilt));
            const glows = !!a.element || age < 90;
            put(glows ? bright.get(look)! : still, at, way, left < 260 ? Math.max(0.05, left / 260) : 1);
            if (a.element === 'fire') ring(at.x, at.z, QUIVER.burnNear * (0.86 + 0.14 * Math.sin(now / 90 + a.id)), 0xff8a3c, 0.55);
          }
        } else {
          const t = now - a.called, from = new THREE.Vector3(a.from.x, a.from.y, a.from.z), to = hand(a.by) ?? from.clone(), gap = from.distanceTo(to), flies = Math.max(60, gap / QUIVER.speed * 1000), wait = QUIVER.trembles;
          if (t < wait) {
            // The thread goes tight and the arrow trembles.
            const q = t / wait, way = to.clone().sub(from).normalize().multiplyScalar(-0.5 * (1 - q)).add(new THREE.Vector3(Math.sin(now / 7 + a.id) * 0.2 * q, -1 + q, Math.cos(now / 8 + a.id) * 0.2 * q)).addScaledVector(to.clone().sub(from).normalize(), q).normalize();
            put(bright.get(look)!, from.clone().setY(from.y + q * 0.3), way);
            lineOf(look)?.ribbon.show(k => to.clone().lerp(from, k).add(new THREE.Vector3(0, Math.sin(k * Math.PI) * (0.35 * (1 - q) + 0.05 * Math.sin(now / 9 + k * 20)), 0)), 0, clamp(q * 1.8), () => 0.022, EYE);
          } else {
            const q = Math.min(1, ((t - wait) / flies) ** 1.25), arc = (k: number) => from.clone().setY(from.y + 0.3).lerp(to, k).add(new THREE.Vector3(0, Math.sin(k * Math.PI) * 0.35, 0));
            if (q >= 1) { home.push(a); continue; }
            const at = arc(q);
            put(bright.get(look)!, at, arc(Math.min(1, q + 0.03)).sub(arc(q - 0.03)).normalize(), 1.15);
            lineOf(look)?.ribbon.show(arc, Math.max(0, q - 0.38), q, k => 0.1 * clamp((k - q + 0.38) / 0.38), EYE);
          }
        }
      }
      if (home.length) {
        state.arrows = state.arrows.filter(a => !home.includes(a));
        for (const a of home) { const n = (caught.get(a.by) ?? 0) + 1, at = hand(a.by); caught.set(a.by, n); if (at) fight.note({ t: 'bow', does: 'catch', by: a.by, x: at.x, z: at.z, dir: 0, n }); }
      }
      // Lightning runs between arrows that lie close to each other.
      for (const who of new Set(state.arrows.filter(a => a.element === 'lightning').map(a => a.by))) {
        const lying = state.arrows.filter(a => a.by === who && a.element === 'lightning' && a.down && !a.called).map(a => ({ ...tip(a, a.far), id: a.id }));
        for (const [a, b] of linesOf(lying)) { const beat = Math.floor(now / 55); lineOf('lightning')?.ribbon.show(k => new THREE.Vector3(a.x + (b.x - a.x) * k, 0.42 + Math.sin(k * 23 + beat * 2.1 + a.id) * 0.1 + Math.sin(k * 51 + beat * 3.7) * 0.05, a.z + (b.z - a.z) * k), 0, 1, () => 0.05 + 0.02 * Math.sin(beat * 1.7 + a.id), EYE); }
      }

      // The string, from one end of the bow to the hand and on to the other, and what lies on it.
      for (const [id, string] of strings) if (!game.people.has(id)) { group.remove(string.mesh); string.dispose(); strings.delete(id); }
      for (const person of game.people.values()) {
        let string = strings.get(person.id);
        if (person.holds !== 'willow_bow' || person.drawn < 1) { if (string) string.mesh.visible = false; continue; }
        if (!string) { strings.set(person.id, string = new Ribbon(['#6b5a4a', '#f3e6c8', '#fffbe6'], 4)); group.add(string.mesh); }
        const pose = person.pose ?? { turn: person.shown.facing }, swing = fight.swings.get(person.id), ms = swing ? (now - swing.at) * swing.quick : 1e9, many = swing?.many ?? 0, busy = !!swing && fight.busy(person.id, now), pull = busy ? pullOf(swing.move, ms, many) : 0;
        const [top, bottom] = TIPS.map(([along, side]) => onBlade(person.shown, pose, along, new THREE.Vector3(), side)) as [THREE.Vector3, THREE.Vector3], grip = onBlade(person.shown, pose, 0, new THREE.Vector3()), rest = top.clone().lerp(bottom, 0.5), fist = freeFist(person.shown, pose);
        const nock = pull >= 0 ? rest.clone().lerp(new THREE.Vector3(fist.x, fist.y, fist.z), pull) : rest.clone().addScaledVector(grip.clone().sub(rest), -pull * 2);
        string.show(k => (k < 0.5 ? top.clone().lerp(nock, k * 2) : nock.clone().lerp(bottom, k * 2 - 1)), 0, 1, () => 0.016, EYE);
        const waits = state.nocked.get(person.id), count = busy && many && pull > 0 ? many : busy ? (pull > 0 ? (swing.move === 2 ? 3 : 1) : 0) : waits?.count ?? 0;
        if (count) {
          const way = grip.clone().sub(nock); if (way.lengthSq() < 0.001) way.set(Math.sin(person.shown.facing), 0, Math.cos(person.shown.facing)); way.normalize();
          const gold = !!waits || !!many, wide = Math.min(0.9, count * 0.11), list = gold ? bright.get('gold')! : still;
          for (let i = 0; i < count; i++) { const fan = way.clone().applyAxisAngle(UP, count > 1 ? (i / (count - 1) - 0.5) * wide : 0); put(list, nock.clone().addScaledVector(fan, LONG), fan, gold ? 1 + 0.06 * Math.sin(now / 70 + i) : 1); }
        }
        // How long they stay on the string.
        if (waits) { const left = 1 - (now - waits.at) / QUIVER.holds; if (left > 0) ring(person.shown.x, person.shown.z, 0.42 + 0.5 * left, 0xffc93d, 0.9 * Math.min(1, left * 4)); }
      }
      for (const m of [...marks]) { const q = (now - m.at) / m.ms; if (q >= 1) { marks.splice(marks.indexOf(m), 1); m.line.ribbon.mesh.visible = false; } else m.show(q, m.line.ribbon); }
      solid.place(still); for (const [look, b] of hot) b.place(bright.get(look)!);
    },
  };
}

export const bow = { live: game => (game.gear ? live(game) : { group: new THREE.Group() }) } satisfies FeatureView;
