// How the Thistle Bow looks: the string and what lies on it, and arrows that fly with a thread behind them and stick in the ground. See rules/features/bow.ts.
import { kinOf } from '../../../rules/features/combat';
import * as THREE from 'three';
import { BOW, type BowNews } from '../../../rules/features/bow';
import type { Element } from '../../../rules/features/build';
import { clamp } from '../../../rules/numbers';
import { bowOf, type SeenArrow } from '../../bow';
import { fightOf } from '../../fight';
import type { Game } from '../../game';
import { Ribbon } from '../../pack/vine';
import { willowArrow } from '../gear/worn';
import { Batch } from '../ink';
import { nocks } from '../people';
import { looseAt, pullOf } from './bow-pose';
import { bossCore, coresOf, Stuck } from './cores';
import { tuned } from '../../tune';
import type { FeatureView, Scene } from './scene';

type Look = Element | 'none' | 'dawn';
const LOOKS: readonly Look[] = ['none', 'dawn', 'fire', 'lightning', 'life'];
/** What flies behind an arrow, from the edge in. */
const TRAILS: Record<Look, readonly string[]> = { none: ['#3a7f86', '#9be0d2', '#f7fff4'], dawn: ['#a05a9c', '#ff9fae', '#fff3dc'], fire: ['#8f2b1c', '#ff8a3c', '#ffe28a'], lightning: ['#27407f', '#86c4f8', '#f4fbff'], life: ['#22624c', '#83ea3e', '#f3ffc9'] };
const GLOWS: Record<Look, number> = { none: 0xf7fff4, dawn: 0xffd9c8, fire: 0xff9a4a, lightning: 0xb4dcff, life: 0xb6f27a };
/** From the camera into the world. */
const EYE = new THREE.Vector3(0, 0, -1).applyQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.7, 0.733, 0, 'YXZ'))), UP = new THREE.Vector3(0, 1, 0);
/** How long an arrow is, how high it leaves, how much it rises for each tile, and how deep it goes into the ground. */
const LONG = 0.78, HIGH = 0.72, RISE = 0.17, DEEP = 0.1;
/** Its tip goes to the very middle of somebody, but in someone big at least this much of it still shows. */
const SHOWS = 0.4, deepIn = (wide: number) => Math.max(0, wide - LONG + SHOWS);
/** An arrow that this browser saw hit waits there so long for the server to say the same. */
const WAITS = 350;
const MOST_TRAILS = 24;
/** Of each bow. The long shots are those that go through everybody, which only the Silver Bow has. */
const arrowsOf = (bow: 'willow_bow' | 'ramhorn_bow', far: boolean) => tuned(bow, 'Arrows', { size: 1.1, long: 3.6, wide: 0.085, snap: 1, bigSize: 1.9, bigLong: 7.5, bigWide: 0.3 }, {
  size: ['Size as they fly', 0.4, 4], long: ['Length of the trail', 0, 10], wide: ['Width of the trail', 0, 0.5], snap: ['Snap of the air at the bow', 0, 3],
  ...(far && { bigSize: ['Last shot: size', 0.4, 5], bigLong: ['Last shot: length of the trail', 0, 16], bigWide: ['Last shot: width of the trail', 0, 1.2] }),
});
const ARROWS = { willow_bow: arrowsOf('willow_bow', false), ramhorn_bow: arrowsOf('ramhorn_bow', true) };

interface Line { ribbon: Ribbon; look: Look; busy: boolean }
interface Mark { at: number; ms: number; show: (q: number, ribbon: Ribbon) => void; line: Line }

function live(game: Game): Scene {
  const group = new THREE.Group(), fight = fightOf(game), state = bowOf(game);
  const solid = new Batch(willowArrow()), hot = new Map(LOOKS.map(l => [l, new Batch(willowArrow(GLOWS[l]), true)]));
  group.add(solid.group, ...[...hot.values()].map(b => b.group));
  const lines: Line[] = [], marks: Mark[] = [];
  /** Lines are kept and used again, because there can be many at once. */
  const lineOf = (look: Look): Line | null => {
    let line = lines.find(l => !l.busy && l.look === look);
    if (!line) { if (lines.filter(l => l.look === look).length >= MOST_TRAILS) return null; line = { ribbon: new Ribbon(TRAILS[look]), look, busy: false }; line.ribbon.mesh.visible = false; group.add(line.ribbon.mesh); lines.push(line); }
    line.busy = true; return line;
  };
  const mark = (look: Look, ms: number, show: Mark['show']) => { const line = lineOf(look); if (line) marks.push({ at: performance.now(), ms, show, line }); };
  const paceOf = (by: number) => (game.people.get(by)?.holds === 'ramhorn_bow' ? ARROWS.ramhorn_bow : ARROWS.willow_bow);
  const lookOf = (a: SeenArrow): Look => a.element ?? (a.ray ? 'dawn' : 'none');
  const flown = (a: SeenArrow, now: number) => Math.min(a.meets?.far ?? a.far, (now - a.at) / 1000 * BOW.speed);
  /** The tip of an arrow this far along. It flies in one curve, as thrown things do. A tree or a wall may stop it before the curve is over, and then it stays up there. */
  const tip = (a: SeenArrow, far: number) => { const all = Math.max(a.far, BOW.reach), q = far / all, up = (a.ray ? RISE * 0.5 : RISE) * all; return new THREE.Vector3(a.x + Math.sin(a.dir) * far, HIGH + up * q - (HIGH + DEEP + up) * q * q, a.z + Math.cos(a.dir) * far); };
  const along = (a: SeenArrow, far: number) => tip(a, far + 0.05).sub(tip(a, far - 0.05)).normalize();
  /** Where an arrow on its way is about to stop in somebody, as this browser sees it. */
  const meeting = (a: SeenArrow, from: number, to: number) => {
    let found: { far: number; who: number; ends: number } | null = null;
    const look = (who: number, x: number, z: number, wide: number, body = 0) => {
      if (a.past.has(who)) return;
      const dx = x - a.x, dz = z - a.z, on = dx * Math.sin(a.dir) + dz * Math.cos(a.dir), off = Math.abs(dx * Math.cos(a.dir) - dz * Math.sin(a.dir));
      if (off >= wide) return;
      const far = Math.max(0, on - Math.sqrt(wide * wide - off * off));
      if (on > from && far <= to && far < (found?.far ?? 1e9)) found = { far, who, ends: Math.max(far, on - deepIn(body)) };
    };
    for (const imp of fight.imps.values()) if (fight.standing(imp)) look(imp.id, imp.x, imp.z, BOW.wide);
    if (fight.boss) look(-1, fight.boss.x, fight.boss.z, fight.boss.radius + BOW.wide, fight.boss.radius);
    return found as { far: number; who: number; ends: number } | null;
  };
  /** An arrow that is stuck in somebody: its tip, and which way it points. It goes along with the body, however that moves. */
  const lodged = (a: SeenArrow) => {
    const s = a.stuck!, core = s.imp !== null ? coresOf(game).foe(s.imp) : s.boss ? bossCore(game) : null;
    if (core) { const { at, way, wide } = s.in.in(core, group); s.way.copy(way); s.at.copy(at).addScaledVector(way, -deepIn(wide)); }
    return { at: s.at.clone(), way: s.way.clone() };
  };
  /** Where its tip is now. */
  const rests = (a: SeenArrow, now: number) => (a.stuck ? lodged(a).at : a.fell ? new THREE.Vector3(a.fell.x, a.fell.y + (-DEEP - a.fell.y) * clamp((now - a.fell.at) / 200) ** 2, a.fell.z) : tip(a, flown(a, now)));
  const forget = () => { state.arrows = []; };

  return {
    group, early: true,
    welcome: forget,
    news(news) {
      const m = news as BowNews, now = performance.now();
      if (m.t === 'shot') {
        // They left when the string did, a moment before this news, and are drawn that far along already.
        const swing = fight.swings.get(m.by), left = swing ? swing.at + looseAt(swing.weapon, swing.move) / swing.quick : now, began = now - left >= 0 && now - left < 130 ? left : now, look: Look = m.element ?? (m.kind === 'ray' ? 'dawn' : 'none');
        for (const [id, x, z, dir, far] of m.arrows) state.arrows.push({ id, by: m.by, element: m.element, ray: m.kind === 'ray', x, z, dir, far, at: began, through: m.through ?? 0, past: new Set(), down: 0, until: m.lies, meets: null, stuck: null, fell: null });
        const [, x, z, dir] = m.arrows[Math.floor(m.arrows.length / 2)]!;
        // Someone else may have gone on aiming while they drew.
        if (swing && m.by !== game.you) { swing.dir = dir; fight.looks.set(m.by, dir); }
        const hard = (m.kind === 'ray' ? 2 : m.kind === 'fan' ? 1.25 : 0.8) * paceOf(m.by).snap, side = new THREE.Vector3(Math.cos(dir), 0, -Math.sin(dir));
        // The air snaps: a bent line in front of the bow that runs out and is gone at once.
        mark(look, 110, (q, ribbon) => ribbon.show(k => { const a = (k - 0.5) * 2, out = 0.75 + q * 0.9 * hard; return new THREE.Vector3(x + Math.sin(dir) * (out - a * a * 0.22), HIGH, z + Math.cos(dir) * (out - a * a * 0.22)).addScaledVector(side, a * (0.22 + 0.4 * q) * hard); }, 0, 1, k => 0.075 * hard * (1 - q) * Math.sin(k * Math.PI), EYE));
        // Usually the drawing of the swing has said so already.
        if (!swing) fight.note({ t: 'bow', does: m.kind, by: m.by, x, z, dir, n: m.arrows.length });
      } else if (m.t === 'stuck') {
        const a = state.arrows.find(o => o.id === m.id); if (!a) return;
        const imp = m.imp === null ? undefined : fight.imps.get(m.imp), { boss } = fight, big = !imp && !!boss && Math.hypot(boss.x - m.x, boss.z - m.z) < boss.radius ? boss : null, on = imp ?? big ?? m, dx = on.x - a.x, dz = on.z - a.z;
        // All of them meet in the middle, each from a slightly different side, so that they don't cover each other.
        const core = imp ? coresOf(game).foe(imp.id) : big ? bossCore(game) : null, fan = (part: number) => ((a.id * part) % 1) - 0.5, dir = (imp ? imp.facing : 0) + m.turn + fan(0.618) * 0.7, dips = -0.22 + fan(0.382) * 0.5;
        const deep = deepIn(core?.wide ?? 0.3), way = new THREE.Vector3(Math.sin(dir), dips, Math.cos(dir)).normalize();
        a.stuck = { imp: imp ? m.imp : null, boss: !!big, in: new Stuck(dir, dips), at: new THREE.Vector3(on.x, 0.6, on.z).addScaledVector(way, -deep), way };
        a.meets = { far: Math.max(0.05, dx * Math.sin(a.dir) + dz * Math.cos(a.dir) - deep), at: now };
      } else if (m.t === 'fell') {
        const a = state.arrows.find(o => o.id === m.id); if (!a) return;
        const at = a.stuck ? lodged(a).at : new THREE.Vector3(m.x, 0.6, m.z);
        a.fell = { x: at.x, y: at.y, z: at.z, at: now }; a.stuck = null; a.down = now; a.until = now + m.lies;
      } else if (m.t === 'gone') { const ids = new Set(m.ids); state.arrows = state.arrows.filter(a => !ids.has(a.id)); } else fight.note({ t: 'bow', does: 'pierce', by: m.by, x: m.x, z: m.z, dir: m.dir, n: m.n });
    },
    frame(now) {
      for (const l of lines) { l.busy = marks.some(o => o.line === l); if (!l.busy) l.ribbon.mesh.visible = false; }
      const still: THREE.Matrix4[] = [], bright = new Map<Look, THREE.Matrix4[]>(LOOKS.map(l => [l, []])), turn = new THREE.Quaternion(), one = new THREE.Vector3();
      /** An arrow with its tip here, pointing this way. */
      const put = (list: THREE.Matrix4[], at: THREE.Vector3, way: THREE.Vector3, size = 1) => list.push(new THREE.Matrix4().compose(at.clone().addScaledVector(way, -LONG * size), turn.setFromUnitVectors(UP, way), one.setScalar(size)));

      for (const a of state.arrows) {
        const look = lookOf(a), own = paceOf(a.by);
        if (!a.stuck && !a.fell && !a.down) {
          // It stops in whoever it meets as you see it. If the server knows better, it flies on from there.
          if (a.meets && now - a.meets.at > WAITS) { a.at = now - a.meets.far / BOW.speed * 1000; a.meets = null; }
          else if (!a.meets) { const far = flown(a, now), meets = meeting(a, Math.max(0, far - 0.9), far); if (meets && a.through) { a.through--; a.past.add(meets.who); } else if (meets) a.meets = { far: meets.ends, at: now }; }
        }
        const far = flown(a, now), at = rests(a, now), flies = far < (a.meets?.far ?? a.far) && !a.down;
        if (flies || a.meets && !a.stuck && !a.fell) {
          const on = tip(a, far); at.copy(on);
          put(bright.get(look)!, on, along(a, far), a.ray ? own.bigSize : own.size);
        } else if (!a.down) { a.down = now; a.until += now; if (!a.stuck) fight.note({ t: 'bow', does: 'stick', by: a.by, x: at.x, z: at.z, dir: a.dir, n: 1 }); }
        // The trail catches up with it once it is in the ground.
        const since = a.down ? (now - a.down) / 150 : 0, long = a.ray ? own.bigLong : own.long;
        if (since < 1) { const line = lineOf(look), start = Math.max(0, far - long * (1 - since)), wide = a.ray ? own.bigWide : own.wide; line?.ribbon.show(k => tip(a, start + (far - start) * k), 0, 1, k => wide * k * (1 - since * 0.6), EYE); }
        if (a.down) {
          // It stands there leaning, and shivers when it goes in and again shortly before it is gone.
          const age = now - a.down, left = a.until - now, shiver = Math.sin(age / 16) * 0.3 * Math.exp(-age / 130), tilt = (a.fell ? 0.5 : 1 - 0.22 * clamp(age / 90)) + shiver * 0.4, way = new THREE.Vector3(Math.sin(a.dir + shiver) * Math.sin(tilt), -Math.cos(tilt), Math.cos(a.dir + shiver) * Math.sin(tilt));
          const glows = !!a.element || age < 90;
          // In somebody, or up in a tree, it keeps the way it flew.
          const hangs = a.stuck ? lodged(a).way : !a.fell && at.y > 0.15 ? along(a, far) : null;
          if (hangs) way.copy(hangs).add(new THREE.Vector3(Math.cos(a.dir) * shiver * 0.6, shiver * 0.5, -Math.sin(a.dir) * shiver * 0.6)).normalize();
          put(glows ? bright.get(look)! : still, at, way, left < 260 ? Math.max(0.05, left / 260) : 1);
        }
      }

      // What lies on the string. The string itself is drawn with the bow, see people.ts.
      for (const person of game.people.values()) {
        const held = nocks.get(person.id);
        if (!person.holds || kinOf(person.holds) !== 'willow_bow' || person.drawn < 1 || !held) continue;
        const here = new THREE.Vector3(person.shown.x, 0, person.shown.z), nock = held.nock.clone().add(here), grip = held.grip.clone().add(here);
        const swing = fight.swings.get(person.id), ms = swing ? (now - swing.at) * swing.quick : 1e9, busy = !!swing && fight.busy(person.id, now), pull = busy ? pullOf(swing.weapon, swing.move, ms) : 0;
        const count = busy && pull > 0 ? swing.weapon === 'ramhorn_bow' ? swing.move === 1 ? 2 : 1 : swing.move === 2 ? 3 : 1 : 0;
        if (count) {
          const way = grip.clone().sub(nock); if (way.lengthSq() < 0.001) way.set(Math.sin(person.shown.facing), 0, Math.cos(person.shown.facing)); way.normalize();
          const wide = Math.min(0.9, count * 0.11);
          for (let i = 0; i < count; i++) { const fan = way.clone().applyAxisAngle(UP, count > 1 ? (i / (count - 1) - 0.5) * wide : 0); put(still, nock.clone().addScaledVector(fan, LONG), fan); }
        }
      }
      for (const m of [...marks]) { const q = (now - m.at) / m.ms; if (q >= 1) { marks.splice(marks.indexOf(m), 1); m.line.ribbon.mesh.visible = false; } else m.show(q, m.line.ribbon); }
      solid.place(still); for (const [look, b] of hot) b.place(bright.get(look)!);
    },
  };
}

export const bow = { live: game => (game.gear ? live(game) : { group: new THREE.Group() }) } satisfies FeatureView;
