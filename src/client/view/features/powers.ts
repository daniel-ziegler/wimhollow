// The abilities of pendants on trial (rules/powers.ts): how the body does each of them, how large or hidden somebody is, the broken ground under a slam, and the banner with the seam around the ground that it helps.
// What a blow stirs and shakes is `power` in combat.ts, and the sounds are in ui/features/combat-sounds.ts. A Rush has the light of the yellow pendant (release.ts).
import * as THREE from 'three';
import type { PowerNews } from '../../../rules/features/powers';
import { clamp, mix, smooth } from '../../../rules/numbers';
import { BANNER, GATHERING, GROWING, LEAPING, POWERS, type ClothLook, type Power } from '../../../rules/powers';
import { dashOf } from '../../dash';
import { fightOf } from '../../fight';
import type { Game } from '../../game';
import { actor, fades, shareOf } from '../../others';
import { powersOf } from '../../powers';
import { Ribbon } from '../../pack/vine';
import { inkFill, inkLine, shadow } from '../ink';
import { heightAt } from '../mountain/ground';
import { bare, join, put } from '../shapes';
import { calm, soft, tube, turned, type Tones } from '../soft';
import type { Tint } from '../wind/looks';
import { airOf } from '../wind/wind';
import { keyAt, over, type Key } from './energy';
import { PowerMarks, type MarkOnGround } from './power-marks';
import type { FeatureView, Scene } from './scene';

const key = (at: number, k: Partial<Omit<Key, 'at'>> = {}): Key => ({ at, hop: 0, drop: 0, lean: 0, give: 0, fist: 0, free: 0, wide: 0, blade: 0, head: 0, ...k });
/** The body at some moments after the press, see KEYS in energy.ts. */
const DOES: Record<Power, readonly Key[]> = {
  // Gathers itself, then bursts open with the chest out.
  rush: [key(0), key(80, { drop: 5, lean: 0.22, give: 0.16, fist: 0.2, free: 0.8, wide: 0.6, head: 0.15 }), key(170, { hop: 5, lean: -0.24, give: -0.17, fist: 1.35, free: 1, wide: 2.4, blade: 0.35, head: -0.22 }), key(290, { drop: 2, lean: -0.1, give: 0.04, fist: 0.9, free: 0.7, wide: 2, blade: 0.15 }), key(460)],
  // Reaches far out, takes hold, and pulls with the whole body.
  gather: [key(0), key(90, { lean: 0.34, drop: 2, give: -0.1, fist: 0.15, free: 1, wide: 1.4, head: -0.15 }), key(GATHERING.winds, { lean: 0.38, drop: 2.5, give: -0.12, fist: 0.1, free: 1, wide: 1.6, head: -0.15 }), key(GATHERING.winds + 110, { lean: -0.34, drop: 6, give: 0.12, fist: 1.2, free: 1, wide: 3, blade: 0.2, head: 0.1 }), key(GATHERING.winds + GATHERING.flies, { lean: 0.3, drop: 7, give: 0.18, fist: -0.9, free: 1, wide: 3, blade: 0.1 }), key(GATHERING.winds + GATHERING.flies + 130, { lean: 0.28, drop: 6, give: 0.1, fist: -0.9, free: 0.9, wide: 3 }), key(700)],
  // Up with everything behind the head, and down with it.
  leap: [key(0, { drop: 4, give: 0.16, free: 0.4 }), key(60, { drop: -1, lean: 0.25, give: -0.22, fist: 0.8, free: 1, wide: 0.4, blade: 0.3 }), key(220, { lean: -0.28, give: -0.1, fist: 1.5, free: 1, wide: 1.2, blade: 0.8, head: -0.15 }), key(LEAPING.airs - 70, { lean: -0.2, give: -0.14, fist: 1.5, free: 1, wide: 1, blade: 0.8, head: 0.1 }), key(LEAPING.airs, { drop: 8, lean: 0.48, give: 0.28, fist: -1, free: 1, wide: 3.4, blade: -0.1, head: 0.2 }), key(LEAPING.airs + 130, { drop: 8, lean: 0.46, give: 0.17, fist: -1, free: 1, wide: 3.4, blade: -0.1 }), key(LEAPING.airs + 380)],
  giant: [key(0), key(90, { drop: 6, lean: 0.2, give: 0.22, fist: -0.2, free: 0.9, wide: 0.5, head: 0.2 }), key(230, { hop: 3, lean: -0.26, give: -0.2, fist: 1.45, free: 1, wide: 3, blade: 0.5, head: -0.22 }), key(380, { drop: 3, lean: -0.08, give: 0.08, fist: 1.1, free: 0.8, wide: 3, blade: 0.2 }), key(620)],
  vanish: [key(0), key(70, { drop: 4, lean: 0.2, give: 0.14, fist: 0.9, free: 1, head: 0.2 }), key(170, { drop: 7, lean: 0.34, give: 0.1, fist: 0.5, free: 1, wide: 1.5, head: 0.1 }), key(420)],
  banner: [key(0), key(90, { hop: 7, lean: -0.24, give: -0.16, fist: 1.5, free: 1, wide: 0.5, head: -0.15 }), key(190, { drop: 7, lean: 0.42, give: 0.22, fist: -0.7, free: 1, wide: 3, head: 0.1 }), key(310, { drop: 6, lean: 0.36, give: 0.12, fist: -0.6, free: 1, wide: 3 }), key(560)],
};
const LIFT = 1.55, /** When the foot of a banner meets the ground after the press. */ PLANTED = 190;
/** How large somebody is so long after they grew: pressed together, too large, and then as they stay. */
const grown = (ms: number) => (ms < 90 ? mix(1, 0.9, smooth(ms / 90)) : ms < 230 ? mix(0.9, GROWING.body + 0.2, smooth((ms - 90) / 140)) : ms < 400 ? mix(GROWING.body + 0.2, GROWING.body, smooth((ms - 230) / 170)) : GROWING.body);
const SHRINKS = { waits: 160, takes: 260 };

/** ClothLook and its darker and paler side, the sign on it, and the seam on the ground. */
const LOOKS: Record<ClothLook, { cloth: Tones; seam: string; sign: readonly (readonly [number, number])[] }> = {
  plain: { cloth: [0x27468c, 0x3f74c9, 0x86b4f0], seam: '#5b95ea', sign: Array.from({ length: 10 }, (_, i) => { const a = i / 10 * Math.PI * 2, r = i % 2 ? 0.11 : 0.25; return [Math.sin(a) * r, Math.cos(a) * r] as const; }) },
  damage: { cloth: [0x8c2333, 0xd0424a, 0xf58a78], seam: '#ec5f58', sign: [[0, 0.3], [0.07, 0.2], [0.07, -0.08], [0.18, -0.08], [0.18, -0.15], [0.05, -0.15], [0.05, -0.29], [-0.05, -0.29], [-0.05, -0.15], [-0.18, -0.15], [-0.18, -0.08], [-0.07, -0.08], [-0.07, 0.2]] },
  healing: { cloth: [0x2c6b46, 0x4fa964, 0x9fdc92], seam: '#6fce7c', sign: [[0, 0.12], [0.07, 0.21], [0.17, 0.22], [0.24, 0.14], [0.22, 0.02], [0.12, -0.12], [0, -0.24], [-0.12, -0.12], [-0.22, 0.02], [-0.24, 0.14], [-0.17, 0.22], [-0.07, 0.21]] },
  fire: { cloth: [0x9a3d14, 0xe8792a, 0xffbd5a], seam: '#ff9440', sign: [[0.02, 0.32], [0.05, 0.16], [0.13, 0.08], [0.15, 0.17], [0.21, 0.02], [0.19, -0.13], [0.09, -0.24], [-0.07, -0.25], [-0.18, -0.15], [-0.2, 0], [-0.13, 0.1], [-0.1, 0.02], [-0.05, 0.16]] },
  shadow: { cloth: [0x2a2148, 0x54428c, 0x9a82d8], seam: '#8f74e0', sign: [[0.174, 0.207], [0.234, 0.135], [0.266, 0.047], [0.266, -0.047], [0.234, -0.135], [0.174, -0.207], [0.092, -0.254], [0.0, -0.27], [-0.092, -0.254], [-0.174, -0.207], [-0.234, -0.135], [-0.266, -0.047], [-0.266, 0.047], [-0.234, 0.135], [-0.174, 0.207], [-0.113, 0.15], [-0.137, 0.085], [-0.137, 0.015], [-0.113, -0.05], [-0.069, -0.103], [-0.008, -0.138], [0.06, -0.15], [0.128, -0.138], [0.189, -0.103], [0.233, -0.05], [0.257, 0.015], [0.257, 0.085], [0.233, 0.15]] },
  radiance: { cloth: [0xd9b56a, 0xfff0c2, 0xfffdf2], seam: '#ffdf7d', sign: Array.from({ length: 32 }, (_, i) => { const a = i / 32 * Math.PI * 2, r = [0.15, 0.17, 0.29, 0.17][i % 4]!; return [Math.sin(a) * r, Math.cos(a) * r] as const; }) },
};
const WOOD: Tones = [0x5a3826, 0x94613c, 0xc99259], GOLD: Tones = [0xa9681f, 0xedb23f, 0xffe59a], CREAM: Tones = [0xcbb48c, 0xf6ead0, 0xfffaf0], HIGH = 2.45, CLOTH = { wide: 0.52, tall: 1.35 };
const flatOf = (points: readonly (readonly [number, number])[], deep: number) => new THREE.ExtrudeGeometry(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y))), { depth: deep, bevelEnabled: false });
/** The pole stands at 0,0, and the cloth hangs from y 0, so that it can swing. */
function bannerShape(cloth: ClothLook) {
  const look = LOOKS[cloth], { wide, tall } = CLOTH;
  const hung = (w: number, top: number, low: number) => flatOf([[-w, top], [w, top], [w, low], [w * 0.5, low - 0.16], [0, low + 0.12], [-w * 0.5, low - 0.16], [-w, low]], 0.03);
  return {
    pole: calm(join([soft(tube([[0, -0.1, 0], [0, 1.2, 0], [0, HIGH, 0]], () => 0.055, 8, 9), WOOD), soft(tube([[-wide - 0.12, HIGH - 0.16, 0.05], [0, HIGH - 0.14, 0.06], [wide + 0.12, HIGH - 0.16, 0.05]], () => 0.038, 6, 8), WOOD),
      ...[-1, 1].map(s => soft(put(new THREE.SphereGeometry(0.07, 12, 8), [s * (wide + 0.14), HIGH - 0.16, 0.05]), GOLD)), soft(turned([[0, 0], [0.1, 0.05], [0.07, 0.16], [0, 0.34]], 8, 12).translate(0, HIGH - 0.02, 0), GOLD)])),
    cloth: calm(join([soft(put(hung(wide, 0, -tall), [0, 0, 0.06]), CREAM), soft(put(hung(wide - 0.07, 0, -tall + 0.09), [0, 0, 0.085]), look.cloth), bare(soft(put(flatOf(look.sign, 0.02), [0, -tall * 0.47, 0.115], [0, 0, 0], 1.15), GOLD))])),
  };
}
interface Stands { id: number; x: number; z: number; by: number; group: THREE.Group; swings: THREE.Group; edge: MarkOnGround | null; lit: number; at: number; ends: number; told: boolean; gone: boolean }
interface Pull { at: number; ms: number; x: number; z: number; foes: { id: number; ribbon: Ribbon; was: THREE.Vector3; bend: number }[]; by: number; landed: boolean }

/** A flat hand of light takes hold of each: outside, inside, middle. */
const GRIPS = ['#3b62c4', '#8fc2ff', '#f4fbff'], GLOOM = [0xbfb0ff, 0x8f7ee0, 0xe9e3ff], EARTH = [0x6b4a32, 0x8f6a45, 0xb58d5c, 0x6fae4e];
/** The air of a giant's blow, of a pull, and of a blow out of nowhere: its light and its shade. */
const HEAVY: Tint = [new THREE.Color(0xfff6d8), new THREE.Color(0xf0c067)], PULLS: Tint = [new THREE.Color(0xf4fbff), new THREE.Color(0x8fc2ff)], UNSEEN: Tint = [new THREE.Color(0xf3eeff), new THREE.Color(0x8f7ee0)];
function live(game: Game): Scene {
  const group = new THREE.Group(), fight = fightOf(game), state = powersOf(game), doing = new Map<number, { power: Power; at: number; dir: number; fell?: true }>(), air = airOf(game);
  const marks = new PowerMarks(), landings = new Map<number, MarkOnGround>(), pulls: Pull[] = [], stands = new Map<number, Stands>(), shrinks = new Map<number, number>(), shapes = new Map<ClothLook, ReturnType<typeof bannerShape>>(), eye = new THREE.Vector3(-0.55, -0.66, -0.55).normalize();
  const spot = (who: number) => (who === game.you ? game.me?.shown ?? game.position : game.people.get(who)?.shown) ?? null;
  const fill = inkFill(), line = inkLine();

  group.add(marks.group);
  /** The ground breaks under something heavy. hot: how much its cracks glow. */
  const crack = (x: number, z: number, wide: number, hot = 0) => { marks.add('broken', x, z, wide, performance.now(), { lasts: 1350, much: hot }); };
  const unland = (who: number) => { const m = landings.get(who); if (m) { marks.drop(m); landings.delete(who); } };
  const dropPull = (p: Pull) => { for (const f of p.foes) { group.remove(f.ribbon.mesh); f.ribbon.dispose(); } };
  const dropStand = (s: Stands) => { group.remove(s.group); if (s.edge) marks.drop(s.edge); stands.delete(s.id); };

  function plant(id: number, now: number) {
    const b = state.banners.get(id); if (!b) return;
    let shape = shapes.get(b.cloth); if (!shape) shapes.set(b.cloth, shape = bannerShape(b.cloth));
    const whole = new THREE.Group(), swings = new THREE.Group(), high = heightAt(b.x, b.z);
    for (const [to, geometry] of [[whole, shape.pole], [swings, shape.cloth]] as const) for (const [paint, order] of [[fill, 1], [line, 1], [shadow, 0]] as const) { const mesh = new THREE.Mesh(geometry, paint); mesh.renderOrder = order; to.add(mesh); }
    swings.position.set(0, HIGH - 0.16, 0); whole.add(swings); whole.position.set(b.x, high, b.z); whole.rotation.y = 0.733; whole.visible = false; group.add(whole);
    stands.set(id, { id, x: b.x, z: b.z, by: b.by, group: whole, swings, edge: null, lit: 0, at: now + (b.by >= 0 && now - b.at < 100 ? PLANTED : 0), ends: b.ends, told: false, gone: false });
  }
  /** How far each of them jumps, as the rules told. */
  const aims = new Map<number, number>(), furrows: { mark: MarkOnGround; ms: number }[] = [];
  /** A weapon twice its size tears the air open all around, and the ground with it. */
  function heavy(by: number, x: number, z: number, dir: number, now: number) {
    const at = spot(by) ?? { x, z }; crack(x, z, 3.2, 1);
    air.sweep({ x: at.x, z: at.z, y: 0.75, dir, arc: 1.75, far: 4.4, deep: 0.62, ms: 80, tint: HEAVY, hard: 2.6 }, now); air.burst({ x, z, from: 0.6, far: 4.4, at: now + 30, ends: now + 420, high: 0.4, dir, half: 1.5, air: 0.8, things: 0.7, colors: EARTH, tint: HEAVY });
  }
  /** Two long cuts that cross where nobody was a moment ago. */
  function cuts(_by: number, x: number, z: number, dir: number, now: number) {
    const bx = x - Math.sin(dir) * 1.2, bz = z - Math.cos(dir) * 1.2;
    air.sweep({ x: bx, z: bz, y: 0.95, dir, arc: 1.2, far: 2.9, deep: 0.5, ms: 55, tint: UNSEEN, hard: 2 }, now); air.sweep({ x: bx, z: bz, y: 0.5, dir, arc: 1.2, far: 2.9, deep: 0.5, ms: 55, back: true, tint: UNSEEN, hard: 2 }, now + 50); marks.mist(bx, bz, now);
  }
  const blows: { m: Extract<PowerNews, { t: 'struck' }>; at: number }[] = [];
  let armed: { of: Power; from: number; until: number } | null = null, told = -1e9;
  function strikes(m: Extract<PowerNews, { t: 'struck' }>, now: number) {
    const huge = m.power === 'giant'; actor(m.by); (huge ? heavy : cuts)(m.by, m.x, m.z, m.dir, now);
    fight.note({ t: 'power', does: huge ? 'huge' : 'ambush', by: m.by, x: m.x, z: m.z, dir: m.dir, reach: huge ? 2.4 : 0.8 }); actor(null);
  }
  let landed = -1e9;
  function lands(by: number, x: number, z: number, dir: number) { if (by === game.you) landed = performance.now(); crack(x, z, LEAPING.reach + 0.3); unland(by); fight.note({ t: 'power', does: 'slam', by, x, z, dir, reach: LEAPING.reach }); }
  function begins(by: number, power: Power, dir: number, now: number) {
    doing.set(by, { power, at: now, dir });
    const at = spot(by); if (!at) return;
    const { x, z } = at;
    if (power === 'giant') shrinks.delete(by);
    // What is left of them stands there a moment longer, and comes apart.
    if (power === 'vanish') marks.mist(x, z, now + 50);
    if (power === 'leap') { unland(by); const far = aims.get(by) ?? LEAPING.far; landings.set(by, marks.add('landing', x + Math.sin(dir) * far, z + Math.cos(dir) * far, LEAPING.reach, now, { lasts: LEAPING.airs + 200 })); }
    if (power === 'gather') air.burst({ x, z, from: 0.5, far: GATHERING.reach, at: now + GATHERING.winds - 40, ends: now + GATHERING.winds + GATHERING.flies, high: 0.4, inward: true, things: 0.25, colors: EARTH, tint: PULLS });
    fight.note({ t: 'power', does: power, by, x, z, dir, reach: 0 });
  }
  return {
    group, grounded: true, early: true,
    // Only on the page where they can be tried, and later wherever somebody wears such a pendant.
    first() {
      if (!POWERS.on) return [];
      const ribbon = new Ribbon(GRIPS, 9, 12), { pole } = bannerShape('plain'); fades(ribbon.mesh.material);
      return [...marks.samples(), ribbon.mesh, ...[fill, line, shadow].map(paint => new THREE.Mesh(pole, paint))];
    },
    welcome() { marks.clear(); landings.clear(); blows.length = 0; armed = null; pulls.splice(0).forEach(dropPull); for (const s of stands.values()) dropStand(s); doing.clear(); shrinks.clear(); state.clear(); },
    news(news) {
      const m = news as PowerNews & { own?: true }, now = performance.now();
      if (m.t === 'mends') { const s = stands.get(m.id); if (s) s.lit = now; return; }
      actor(m.by);
      if (m.t === 'on') { aims.set(m.by, m.far ?? LEAPING.far); if (state.hear(m, game.you, now, m.own)) begins(m.by, m.power, m.dir, now); if (m.id !== undefined) plant(m.id, now); }
      if (m.t === 'off' && (state.over(m.by, m.power) || m.power === 'giant')) { const at = spot(m.by); if (m.power === 'giant') shrinks.set(m.by, now + (m.used ? SHRINKS.waits : 0)); else if (at) { air.burst({ x: at.x, z: at.z, from: 0.2, far: 1.1, at: now, ends: now + 220, high: 0.6, air: 0, half: 3.1, things: 1, colors: GLOOM }); fight.note({ t: 'power', does: 'appear', by: m.by, x: at.x, z: at.z, dir: 0, reach: 0 }); } }
      if (m.t === 'pulls') {
        const foes = m.who.flatMap(([id, x, z]) => { const imp = fight.imps.get(id); if (!imp) return []; const ribbon = new Ribbon(GRIPS, 9, 12); fades(ribbon.mesh.material); group.add(ribbon.mesh); const far = Math.hypot(x - imp.x, z - imp.z); if (far > 0.5) furrows.push({ mark: marks.add('furrow', imp.x, imp.z, far, now, { lasts: 850, dir: Math.atan2(x - imp.x, z - imp.z) }), ms: m.ms }); const was = new THREE.Vector3(imp.x, heightAt(imp.x, imp.z) + 0.55, imp.z); fight.tossed(id, { x, z }, m.ms, m.ends, 0.75); return [{ id, ribbon, was, bend: (Math.random() - 0.5) * 0.9 }]; });
        if (m.boss) { const ribbon = new Ribbon(GRIPS, 9, 12); group.add(ribbon.mesh); foes.push({ id: -1, ribbon, was: new THREE.Vector3(m.boss[0], heightAt(m.boss[0], m.boss[1]) + 1.1, m.boss[1]), bend: 0.3 }); }
        pulls.push({ at: now, ms: m.ms, x: m.x, z: m.z, foes, by: m.by, landed: false });
        fight.note({ t: 'power', does: 'yank', by: m.by, x: m.x, z: m.z, dir: 0, reach: GATHERING.reach });
      }
      // Yours has come down on this page already.
      if (m.t === 'lands' && !(m.by === game.you && now - landed < 1500)) lands(m.by, m.x, m.z, m.dir);
      // The server knows it a moment before your weapon is seen to arrive, so yours waits for it.
      if (m.t === 'struck') blows.push({ m, at: now });
      actor(null);
    },
    frame(now) {
      if (!POWERS.on) return;
      // Your own blow is seen as it meets somebody, and not once the server has said so.
      const mine = state.giants.has(game.you) ? 'giant' : state.hidden.has(game.you) ? 'vanish' : null;
      if (mine && (armed?.of !== mine || now > armed.until)) armed = { of: mine, from: now, until: 0 };
      if (mine) armed!.until = now + 900;
      if (armed && now < armed.until) {
        const { from, of } = armed, met = [...fight.imps.values()].find(imp => (imp.yoursAt ?? -1e9) > from);
        if (met) { armed = null; told = now; strikes({ t: 'struck', by: game.you, x: met.x, z: met.z, dir: fight.swings.get(game.you)?.dir ?? met.hitDir, power: of }, now); }
      }
      for (let i = blows.length - 1; i >= 0; i--) {
        const { m, at } = blows[i]!, swing = m.by === game.you ? fight.swings.get(m.by) : undefined;
        if (swing && !swing.checked && now - at < 400) continue;
        blows.splice(i, 1); if (m.by !== game.you || now - told > 900) strikes(m, now);
      }
      for (const [who, does] of doing) {
        const person = game.people.get(who), ms = now - does.at, k = person ? keyAt(ms, DOES[does.power]) : null;
        if (!person || ms > DOES[does.power].at(-1)!.at || fight.down.has(who) || who === game.you && dashOf(game).active) { doing.delete(who); continue; }
        if (does.power === 'leap' && ms >= LEAPING.airs && !does.fell) { does.fell = true; if (who === game.you) { actor(who); lands(who, person.shown.x, person.shown.z, does.dir); actor(null); } }
        // They are heavy now, and the ground feels it.
        if (does.power === 'giant' && ms >= 240 && !does.fell) { does.fell = true; actor(who); crack(person.shown.x, person.shown.z, 1.7, 0.6); actor(null); }
        if (!k) continue;
        person.pose = over(person.pose, k);
        if (does.power === 'leap' && ms < LEAPING.airs) { const t = ms / LEAPING.airs; person.pose = { ...person.pose, turn: does.dir, lift: LIFT * (t < 0.55 ? 1 - (1 - t / 0.55) ** 2 : 1 - ((t - 0.55) / 0.45) ** 2.2) }; }
      }
      for (const person of game.people.values()) {
        const since = state.giants.get(person.id), shrinks_ = shrinks.get(person.id);
        if (shrinks_ !== undefined) { const t = clamp((now - shrinks_) / SHRINKS.takes); person.size = mix(GROWING.body, 1, smooth(t)); if (t >= 1) { shrinks.delete(person.id); delete person.size; } }
        else if (since !== undefined) person.size = grown(now - since); else delete person.size;
        // The weapon grows with the body, and not in one picture.
        if (since !== undefined || shrinks_ !== undefined) person.giant = GROWING.weapon * Math.min(1.4, Math.max(0, ((person.size ?? 1) - 1) / (GROWING.body - 1)));
        const hidden = state.hidden.get(person.id);
        if (hidden !== undefined) person.veil = clamp((now - hidden - 60) / 160); else if (person.veil) { person.veil = Math.max(0, person.veil - 0.2); if (!person.veil) delete person.veil; }
      }
      for (const m of landings.values()) m.much = clamp((now - m.at) / LEAPING.airs); marks.frame(now);
      for (const f of furrows) f.mark.much = clamp((now - f.mark.at) / f.ms) ** 1.3; while (furrows[0] && now - furrows[0].mark.at > 850) furrows.shift();
      for (let i = pulls.length - 1; i >= 0; i--) {
        const p = pulls[i]!, ms = now - p.at, me = spot(p.by) ?? p; if (ms > p.ms + 120) { dropPull(p); pulls.splice(i, 1); continue; }
        // The hand holds them all the way, and its light runs in behind them.
        const hand = new THREE.Vector3(me.x, heightAt(me.x, me.z) + 0.75, me.z), t = clamp(ms / p.ms);
        for (const f of p.foes) {
          const imp = fight.imps.get(f.id), end = imp ? new THREE.Vector3(imp.x, heightAt(imp.x, imp.z) + 0.55 + 0.75 * 4 * t * (1 - t) * 0.6, imp.z) : f.was, side = new THREE.Vector3(hand.z - end.z, 0, end.x - hand.x).multiplyScalar(f.bend * 0.3);
          f.ribbon.show(s => hand.clone().lerp(end, s).addScaledVector(side, Math.sin(s * Math.PI)), 0, 1 - 0.1 * t, s => (0.05 + 0.09 * s) * (1 - clamp((ms - p.ms) / 120)), eye);
        }
        if (!p.landed && ms >= p.ms) { p.landed = true; actor(p.by); fight.note({ t: 'power', does: 'pile', by: p.by, x: p.x, z: p.z, dir: 0, reach: GATHERING.ring + 0.6 }); actor(null); }
      }
      for (const s of [...stands.values()]) {
        const ms = now - s.at, leaves = now - s.ends;
        if (leaves > 300) { state.banners.delete(s.id); dropStand(s); continue; }
        s.group.visible = ms > -70; if (ms < -70) continue;
        if (!s.told && ms >= 0) { s.told = true; if (ms < 400) { actor(s.by); crack(s.x, s.z, 1.2); fight.note({ t: 'power', does: 'planted', by: s.by, x: s.x, z: s.z, dir: 0, reach: BANNER.reach }); actor(null); } }
        const falls = clamp(-ms / 70), shakes = ms > 0 ? Math.sin(ms / 34) * 0.13 * Math.exp(-ms / 130) : 0, sinks = clamp(leaves / 300) ** 2;
        s.group.position.y = heightAt(s.x, s.z) + falls * 1.7 - sinks * 3.4; s.group.rotation.z = shakes; s.group.scale.set(1, 1 - 0.12 * Math.exp(-Math.max(0, ms) / 60) * (ms > 0 ? 1 : 0), 1);
        const beats = Math.exp(-(now - s.lit) / 260); s.swings.rotation.x = -0.1 - 0.07 * Math.sin(now / 520 + s.id) - (ms > 0 ? 0.9 * Math.exp(-ms / 170) * Math.cos(ms / 75) : 0.6); s.swings.scale.setScalar(1 + 0.08 * beats);
        if (ms > 0) s.edge ??= marks.add('around', s.x, s.z, BANNER.reach, s.at, { color: LOOKS[state.banners.get(s.id)?.cloth ?? 'plain'].seam });
        const me = game.me?.shown ?? game.position, inside = Math.hypot(me.x - s.x, me.z - s.z) < BANNER.reach, light = (inside ? 1 : 0.7) * (1 - clamp(leaves / 300)) * Math.max(0.7, shareOf(s.by));
        if (s.edge) { s.edge.shown += (light - s.edge.shown) * 0.2; s.edge.much += (Math.min(1, (inside ? 0.6 : 0) + 0.8 * beats) - s.edge.much) * 0.25; }
      }
    },
  };
}
export const powers = { live: game => (POWERS.on ? live(game) : { group: new THREE.Group() }) } satisfies FeatureView;
