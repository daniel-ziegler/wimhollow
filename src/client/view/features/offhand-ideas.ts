// How the three drafts of a damage off-hand look: pins that stick in enemies and fly back, a leap past somebody, and a vine that pulls. See rules/features/offhand-ideas.ts.
import * as THREE from 'three';
import type { Element } from '../../../rules/features/build';
import { kindOf } from '../../../rules/features/kinds';
import { ELEMENT_LIST, isOpen, PINS, VINE, type At, type IdeaNews } from '../../../rules/features/offhand-ideas';
import { clamp } from '../../../rules/numbers';
import { elementsOf } from '../../elements';
import { fightOf } from '../../fight';
import { fireballsOf } from '../../fireball';
import type { Game } from '../../game';
import { Ribbon } from '../../pack/vine';
import { Batch, ON_GROUND } from '../ink';
import { COLORS } from '../palette';
import { freeFist } from '../people';
import { bare, join, part, put } from '../shapes';
import type { FeatureView, Scene } from './scene';

const { golds } = COLORS, STEEL = 0xe4ebf5;
/** From the camera into the world. */
const EYE = new THREE.Vector3(0, 0, -1).applyQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.7, 0.733, 0, 'YXZ'))), UP = new THREE.Vector3(0, 1, 0);
const TAU = Math.PI * 2;
/** Pins without a pendant, and then for each of ELEMENT_LIST. */
const HEADS = [golds[2], 0xff7a2e, 0x86c4f8, 0x9bea55];
const TRAILS: Record<Element | 'none', readonly string[]> = { none: ['#3b2a63', '#8b78d8', '#fff0d4'], fire: ['#8f2b1c', '#ff8a3c', '#ffe28a'], lightning: ['#27407f', '#86c4f8', '#f4fbff'], life: ['#22624c', '#83ea3e', '#f3ffc9'] };
const VINES: Record<Element | 'none', readonly string[]> = { ...TRAILS, none: ['#5f3943', '#d8793f', '#ffce8f'] };
/** In milliseconds. The vine gets there, holds on, and rolls up again. */
const FLIES = 230, STREAK = 380, OUT = 130, HOLDS = 60, BACK = 240, SMACK = 260;

const pinShape = (color: number) => join([part(put(new THREE.CylinderGeometry(0.014, 0.014, 0.3, 5), [0, 0.12, 0]), STEEL), part(put(new THREE.SphereGeometry(0.062, 10, 8), [0, 0.29, 0]), color)]);
/** Points down at whoever doesn't look out for you, forked like the dagger. */
const mark = () => join([1, -1].map(s => bare(part(put(new THREE.ConeGeometry(0.085, 0.36, 4).rotateX(Math.PI), [s * 0.075, 0.17, 0], [0, 0, -s * 0.42]), golds[1]))));

interface Flying { from: THREE.Vector3; to: () => THREE.Vector3; at: number; color: number }
interface Line { ribbon: Ribbon; at: number; ends: number; show: (now: number, line: Line) => void }

function live(game: Game): Scene {
  const group = new THREE.Group(), fight = fightOf(game), life = elementsOf(game).life;
  const pins = HEADS.map(color => new Batch(pinShape(color), true)), marks = new Batch(mark(), true);
  group.add(...pins.map(b => b.group), marks.group);
  let stuck: Extract<IdeaNews, { t: 'pins' }>['in'] = [], flying: Flying[] = [], lines: Line[] = [], openBoss = false;
  const grown = new Map<number, { count: number; at: number }>(), ready = new Map<number, { much: number; at: number; ring: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial> }>();
  const flat = (color: number, inner: number) => { const m = new THREE.Mesh(new THREE.RingGeometry(inner, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, ...ON_GROUND })); m.renderOrder = 2; group.add(m); return m; };

  /** Where an enemy is now, and how wide. One that is gone stays where it was. */
  const seen = ([id, x, z]: At | readonly [number, number, number]) => { let last = { x, z, wide: 0.4 }; return () => { const o = id > 0 ? fight.imps.get(id) : fight.boss; if (o) last = { x: o.x, z: o.z, wide: 'kind' in o ? kindOf(o).target : o.radius }; return last; }; };
  const chest = (wide: number) => 0.35 + wide * 0.75;
  const hand = (id: number) => { const p = game.people.get(id), at = p && freeFist(p.shown, p.pose); return at ? new THREE.Vector3(at.x, at.y, at.z) : new THREE.Vector3(); };
  /** Pin number i on somebody: on the side that shows, and always at the same place. */
  const place = (o: { x: number; z: number; wide: number }, i: number) => {
    const around = i * 2.4 + 0.5, off = 0.35 + 0.75 * Math.sqrt((i + 0.5) / PINS.most), side = new THREE.Vector3().crossVectors(EYE, UP).normalize(), top = new THREE.Vector3().crossVectors(side, EYE);
    const way = EYE.clone().multiplyScalar(-Math.cos(off)).addScaledVector(side, Math.sin(off) * Math.cos(around)).addScaledVector(top, Math.sin(off) * Math.sin(around));
    return { way, at: new THREE.Vector3(o.x, chest(o.wide), o.z).addScaledVector(way, o.wide * 0.85 + 0.05) };
  };
  const line = (colors: readonly string[], ms: number, now: number, show: Line['show']) => { const ribbon = new Ribbon(colors); ribbon.mesh.visible = false; group.add(ribbon.mesh); lines.push({ ribbon, at: now, ends: now + ms, show }); };
  /** Two cuts that cross, or one. */
  const cut = (at: () => { x: number; z: number; wide: number }, dir: number, size: number, colors: readonly string[], now: number, crossed: boolean) => {
    for (const s of crossed ? [1, -1] : [1]) line(colors, SMACK + (s < 0 ? 60 : 0), now, (t, l) => {
      const q = clamp((t - l.at - (s < 0 ? 60 : 0)) / SMACK), o = at(), side = new THREE.Vector3(Math.cos(dir), 0, -Math.sin(dir));
      l.ribbon.show(k => new THREE.Vector3(o.x, chest(o.wide), o.z).addScaledVector(side, (k - 0.5) * 2 * size).add(new THREE.Vector3(0, s * (k - 0.5) * 1.5 * size, 0)).addScaledVector(EYE, -o.wide - 0.3 - Math.sin(k * Math.PI) * 0.3), clamp(q * 2 - 1), clamp(q * 2.6), k => 0.11 * size * Math.sin(k * Math.PI), EYE);
    });
  };
  const forget = () => { for (const l of lines) { group.remove(l.ribbon.mesh); l.ribbon.dispose(); } for (const r of ready.values()) { group.remove(r.ring); r.ring.material.dispose(); } lines = []; flying = []; stuck = []; ready.clear(); grown.clear(); openBoss = false; };

  return {
    group, early: true,
    welcome: forget,
    news(news) {
      const m = news as IdeaNews, now = performance.now();
      if (m.t === 'pins') {
        const held = new Set<number>();
        for (const [id, count] of m.in) { held.add(id); if (grown.get(id)?.count !== count) grown.set(id, { count, at: now }); }
        for (const id of grown.keys()) if (!held.has(id)) grown.delete(id);
        stuck = m.in;
      } else if (m.t === 'pull') {
        const color = m.element ? ELEMENT_LIST.indexOf(m.element) + 1 : 0, colors = m.element ? TRAILS[m.element] : ['#8a4a2a', '#ffdf86', '#fffbe6'], me = game.people.get(m.by)?.shown;
        const first = m.from[0]!, dir = me ? Math.atan2(first[1] - me.x, first[2] - me.z) : 0;
        fireballsOf(game).cast(m.by, dir, now);
        for (const [id, x, z, count] of m.from) {
          const o = seen([id, x, z])();
          for (let i = 0; i < count; i++) flying.push({ from: place(o, i).at, to: () => hand(m.by), at: now + i * 14, color });
          // The thread that they hang on.
          line(colors, FLIES + 60, now, (t, l) => { const q = (t - l.at) / (FLIES + 60), a = hand(m.by), b = new THREE.Vector3(o.x, chest(o.wide), o.z); l.ribbon.show(k => a.clone().lerp(b, k).add(new THREE.Vector3(0, Math.sin(k * Math.PI) * 0.25 * (1 - q), 0)), 0, 1 - q * q, () => 0.05, EYE); });
          const way = me ? Math.atan2(x - me.x, z - me.z) : 0, full = count >= PINS.most;
          cut(() => o, way, full ? 1.35 : 0.5 + count * 0.07, colors, now, full);
          fight.note({ t: 'thud', by: m.by, x, z, dir: way, weapon: 'fists', heavy: full });
        }
        if (m.element === 'lightning') for (const a of m.from) for (const b of m.from) if (a[0] < b[0] && Math.hypot(a[1] - b[1], a[2] - b[2]) <= PINS.arcs) life.push(fx => fx.arc('lightning', a[1], a[2], b[1], b[2], 0.35));
      } else if (m.t === 'leap') {
        const [[ax, az], [bx, bz]] = m.path as unknown as [[number, number], [number, number]], colors = TRAILS[m.element ?? 'none'], dir = Math.atan2(bx - ax, bz - az);
        line(colors, STREAK, now, (t, l) => { const q = (t - l.at) / STREAK; l.ribbon.show(k => new THREE.Vector3(ax + (bx - ax) * k, 0.7 + Math.sin(k * Math.PI) * 0.35, az + (bz - az) * k), clamp(q * 1.7 - 0.7), clamp(q * 3.2), k => 0.3 * Math.sin(Math.min(1, k * 1.1) * Math.PI) * (1 - q * 0.5), EYE); });
        const at = seen(m.at), who = m.by, { open } = m;
        setTimeout(() => { const t = performance.now(); cut(at, dir, open ? 1.5 : 0.8, open && !m.element ? ['#8a4a2a', '#ffc93d', '#fffbe6'] : colors, t, open); fight.note({ t: 'thud', by: who, x: m.at[1], z: m.at[2], dir: dir + Math.PI, weapon: 'fists', heavy: open }); }, 130);
        fight.note({ t: 'dash', who });
      } else if (m.t === 'vine') {
        fireballsOf(game).cast(m.by, m.dir, now);
        const { dir, far, by } = m, end = OUT + HOLDS + BACK;
        line(VINES[m.element ?? 'none'], end, now, (t, l) => {
          const age = t - l.at, reach = age < OUT ? 1 - (1 - age / OUT) ** 2 : 1 - clamp((age - OUT - HOLDS) / BACK) ** 1.5, from = hand(by), long = far * reach, sin = Math.sin(dir), cos = Math.cos(dir), curl = 0.42;
          // Its last part stays rolled up, like the tip of a fern.
          l.ribbon.show(k => {
            if (k < 0.72) { const q = k / 0.72, sway = Math.sin(q * 9 + age * 0.02) * 0.14 * q * (1 - reach * 0.6); return new THREE.Vector3(from.x + sin * long * q + cos * sway, from.y + (0.55 - from.y) * q, from.z + cos * long * q - sin * sway); }
            const q = (k - 0.72) / 0.28, a = -Math.PI / 2 + q * TAU * 1.4, r = curl * (1 - q * 0.8);
            return new THREE.Vector3(from.x + sin * (long + Math.cos(a) * r), 0.55 + curl + Math.sin(a) * r, from.z + cos * (long + Math.cos(a) * r));
          }, 0, 1, k => 0.1 - 0.045 * k, EYE);
        });
        for (const [, x, z] of m.got) fight.note({ t: 'thud', by, x, z, dir: dir + Math.PI, weapon: 'fists', heavy: false });
      } else if (m.t === 'ready') {
        const old = ready.get(m.by);
        if (old) { group.remove(old.ring); old.ring.material.dispose(); ready.delete(m.by); }
        if (m.much) ready.set(m.by, { much: m.much, at: now, ring: flat(golds[1], 0.8) });
      } else if (m.t === 'smack') {
        const me = game.people.get(m.by)?.shown, way = me ? Math.atan2(m.at[1] - me.x, m.at[2] - me.z) : 0;
        cut(seen(m.at), way, 1.3, ['#8a4a2a', '#ffc93d', '#fffbe6'], now, true);
        fight.note({ t: 'thud', by: m.by, x: m.at[1], z: m.at[2], dir: way, weapon: 'fists', heavy: true });
      } else if (m.t === 'tied') {
        const all = m.who.map(id => ({ id, at: seen([id, 0, 0]) }));
        for (let i = 1; i < all.length; i++) line(TRAILS.lightning, m.ms, now, (t, l) => {
          const a = all[i - 1]!, b = all[i]!, gone = [a, b].some(o => o.id > 0 && !((fight.imps.get(o.id)?.hp ?? 0) > 0)), p = a.at(), q = b.at();
          if (gone) { l.ends = t; return; }
          l.ribbon.show(k => new THREE.Vector3(p.x + (q.x - p.x) * k, 0.6 + Math.sin(k * 26 + t * 0.03) * 0.07, p.z + (q.z - p.z) * k), 0, 1, () => 0.05 * clamp((l.ends - t) / 300), EYE);
        });
      } else openBoss = m.is;
    },
    frame(now) {
      const at: THREE.Matrix4[][] = pins.map(() => []), turn = new THREE.Quaternion();
      const put3 = (color: number, where: THREE.Vector3, way: THREE.Vector3, size: number) => at[color]!.push(new THREE.Matrix4().compose(where, turn.setFromUnitVectors(UP, way), new THREE.Vector3(size, size, size)));
      for (const [id, count, element] of stuck) {
        const o = id > 0 ? fight.imps.get(id) : fight.boss;
        if (!o || ('kind' in o && o.hp <= 0)) continue;
        const spot = { x: o.x, z: o.z, wide: 'kind' in o ? kindOf(o).target : o.radius }, since = now - (grown.get(id)?.at ?? 0), full = count >= PINS.most;
        for (let i = 0; i < count; i++) {
          const { way, at: where } = place(spot, i), fresh = i >= count - 2 ? clamp(since / 110) : 1;
          // A full set pulses, so that you see from the corner of your eye that it is time.
          put3(element + 1, where.addScaledVector(way, (1 - fresh) * 0.5), way, (full ? 1.3 + 0.2 * Math.sin(now * 0.014) : 1) * (id > 0 ? 1 : 1.35));
        }
      }
      flying = flying.filter(f => now < f.at + FLIES);
      for (const f of flying) { const q = clamp((now - f.at) / FLIES), to = f.to(), way = f.from.clone().sub(to).normalize(); put3(f.color, f.from.clone().lerp(to, q * q).add(new THREE.Vector3(0, Math.sin(q * Math.PI) * 0.5, 0)), way.lengthSq() ? way : UP, 1.1); }
      pins.forEach((b, i) => b.place(at[i]!));

      const over: THREE.Matrix4[] = [];
      if (fight.offhandOf(game.you) === 'swallowtail' && !fight.isDown) {
        const face = new THREE.Quaternion().setFromAxisAngle(UP, 0.733), hop = Math.abs(Math.sin(now * 0.006)) * 0.12, show = (x: number, y: number, z: number, size: number) => over.push(new THREE.Matrix4().compose(new THREE.Vector3(x, y + hop, z), face, new THREE.Vector3(size, size, size)));
        for (const imp of fight.imps.values()) if (imp.hp > 0 && imp.state !== 'dead' && imp.state !== 'sprout' && isOpen(imp.state, imp.after || null, game.you) && Math.hypot(imp.x - game.position.x, imp.z - game.position.z) < 9) show(imp.x, 1.05 + kindOf(imp).target * 1.1, imp.z, 1.35);
        if (fight.boss && openBoss) show(fight.boss.x, 3.1, fight.boss.z, 1.7);
      }
      marks.place(over);

      for (const [who, r] of ready) {
        const p = game.people.get(who)?.shown, left = 1 - (now - r.at) / VINE.lasts;
        r.ring.visible = !!p && left > 0;
        if (p) { r.ring.position.set(p.x, 0.04, p.z); r.ring.scale.setScalar(0.42 + 0.5 * Math.max(0, left)); r.ring.material.opacity = 0.9 * Math.min(1, left * 3); }
      }
      lines = lines.filter(l => { if (now < l.ends) { l.show(now, l); if (now < l.ends) return true; } group.remove(l.ribbon.mesh); l.ribbon.dispose(); return false; });
    },
  };
}

export const offhandIdeas = { live: game => (game.gear ? live(game) : { group: new THREE.Group() }) } satisfies FeatureView;
