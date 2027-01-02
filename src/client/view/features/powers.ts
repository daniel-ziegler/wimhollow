// The abilities of pendants on trial (rules/powers.ts): how the body does each of them, how large or hidden somebody is, the broken ground under a slam, and the banner with the seam around the ground that it helps.
// What a blow stirs and shakes is `power` in combat.ts, and the sounds are in ui/features/combat-sounds.ts. A Rush has the light of the yellow pendant (release.ts).
import * as THREE from 'three';
import type { PowerNews } from '../../../rules/features/powers';
import { clamp, mix, smooth } from '../../../rules/numbers';
import { BANNER, GATHERING, GROWING, LEAPING, POWERS, type Cloth, type Power } from '../../../rules/powers';
import { dashOf } from '../../dash';
import { fightOf } from '../../fight';
import type { Game } from '../../game';
import { actor, fades, shareOf } from '../../others';
import { powersOf } from '../../powers';
import { Ribbon } from '../../pack/vine';
import { inkFill, inkLine, ON_GROUND, shadow } from '../ink';
import { heightAt } from '../mountain/ground';
import { bare, join, put } from '../shapes';
import { calm, soft, tube, turned, type Tones } from '../soft';
import { airOf } from '../wind/wind';
import { keyAt, over, type Key } from './energy';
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

/** Ground that broke: bent cracks that run out from the middle and get thinner, each dark with a light edge. */
function cracksShape(arms: number, seed: number): [dark: THREE.BufferGeometry, light: THREE.BufferGeometry] {
  const chance = (n: number) => { const s = Math.sin(seed * 91.7 + n * 47.3) * 43758.5; return s - Math.floor(s); }, dark: number[] = [], light: number[] = [];
  const arm = (turn: number, from: number, long: number, wide: number, n: number) => {
    const spots = [0, 0.3, 0.58, 0.82, 1].map((t, i) => { const a = turn + (i ? (chance(n + i) - 0.5) * 0.34 : 0), r = from + (long - from) * t; return [Math.sin(a) * r, Math.cos(a) * r] as const; });
    for (const [to, much, off] of [[light, 1, 0.035], [dark, 0.62, 0]] as const) for (let i = 0; i < 4; i++) {
      const [ax, az] = spots[i]!, [bx, bz] = spots[i + 1]!, l = Math.hypot(bx - ax, bz - az), nx = (bz - az) / l, nz = -(bx - ax) / l, wa = wide * much * (1 - i / 4) + off * (1 - i / 4), wb = wide * much * (1 - (i + 1) / 4) + off * (1 - (i + 1) / 4);
      to.push(ax + nx * wa, 0, az + nz * wa, ax - nx * wa, 0, az - nz * wa, bx + nx * wb, 0, bz + nz * wb, bx + nx * wb, 0, bz + nz * wb, ax - nx * wa, 0, az - nz * wa, bx - nx * wb, 0, bz - nz * wb);
    }
  };
  for (let i = 0; i < arms; i++) { const turn = (i + chance(i) * 0.6) / arms * Math.PI * 2, long = 0.62 + chance(i + 20) * 0.38; arm(turn, 0.05, long, 0.055, i * 7); if (chance(i + 40) > 0.45) arm(turn + 0.3, 0.38, long * 0.86, 0.03, i * 7 + 3); }
  return [dark, light].map(at => new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3))) as [THREE.BufferGeometry, THREE.BufferGeometry];
}
const CRACKS = { opens: 90, stays: 650, closes: 450 };

/** Cloth and its darker and paler side, the sign on it, and the seam on the ground. */
const LOOKS: Record<Cloth, { cloth: Tones; seam: string; sign: readonly (readonly [number, number])[] }> = {
  plain: { cloth: [0x27468c, 0x3f74c9, 0x86b4f0], seam: '#5b95ea', sign: Array.from({ length: 10 }, (_, i) => { const a = i / 10 * Math.PI * 2, r = i % 2 ? 0.11 : 0.25; return [Math.sin(a) * r, Math.cos(a) * r] as const; }) },
  damage: { cloth: [0x8c2333, 0xd0424a, 0xf58a78], seam: '#ec5f58', sign: [[0, 0.3], [0.07, 0.2], [0.07, -0.08], [0.18, -0.08], [0.18, -0.15], [0.05, -0.15], [0.05, -0.29], [-0.05, -0.29], [-0.05, -0.15], [-0.18, -0.15], [-0.18, -0.08], [-0.07, -0.08], [-0.07, 0.2]] },
  healing: { cloth: [0x2c6b46, 0x4fa964, 0x9fdc92], seam: '#6fce7c', sign: [[0, 0.12], [0.07, 0.21], [0.17, 0.22], [0.24, 0.14], [0.22, 0.02], [0.12, -0.12], [0, -0.24], [-0.12, -0.12], [-0.22, 0.02], [-0.24, 0.14], [-0.17, 0.22], [-0.07, 0.21]] },
  fire: { cloth: [0x9a3d14, 0xe8792a, 0xffbd5a], seam: '#ff9440', sign: [[0.02, 0.32], [0.05, 0.16], [0.13, 0.08], [0.15, 0.17], [0.21, 0.02], [0.19, -0.13], [0.09, -0.24], [-0.07, -0.25], [-0.18, -0.15], [-0.2, 0], [-0.13, 0.1], [-0.1, 0.02], [-0.05, 0.16]] },
};
const WOOD: Tones = [0x5a3826, 0x94613c, 0xc99259], GOLD: Tones = [0xa9681f, 0xedb23f, 0xffe59a], CREAM: Tones = [0xcbb48c, 0xf6ead0, 0xfffaf0], HIGH = 2.45, CLOTH = { wide: 0.52, tall: 1.35 };
const flatOf = (points: readonly (readonly [number, number])[], deep: number) => new THREE.ExtrudeGeometry(new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y))), { depth: deep, bevelEnabled: false });
/** The pole stands at 0,0, and the cloth hangs from y 0, so that it can swing. */
function bannerShape(cloth: Cloth) {
  const look = LOOKS[cloth], { wide, tall } = CLOTH;
  const hung = (w: number, top: number, low: number) => flatOf([[-w, top], [w, top], [w, low], [w * 0.5, low - 0.16], [0, low + 0.12], [-w * 0.5, low - 0.16], [-w, low]], 0.03);
  return {
    pole: calm(join([soft(tube([[0, -0.1, 0], [0, 1.2, 0], [0, HIGH, 0]], () => 0.055, 8, 9), WOOD), soft(tube([[-wide - 0.12, HIGH - 0.16, 0.05], [0, HIGH - 0.14, 0.06], [wide + 0.12, HIGH - 0.16, 0.05]], () => 0.038, 6, 8), WOOD),
      ...[-1, 1].map(s => soft(put(new THREE.SphereGeometry(0.07, 12, 8), [s * (wide + 0.14), HIGH - 0.16, 0.05]), GOLD)), soft(turned([[0, 0], [0.1, 0.05], [0.07, 0.16], [0, 0.34]], 8, 12).translate(0, HIGH - 0.02, 0), GOLD)])),
    cloth: calm(join([soft(put(hung(wide, 0, -tall), [0, 0, 0.06]), CREAM), soft(put(hung(wide - 0.07, 0, -tall + 0.09), [0, 0, 0.085]), look.cloth), bare(soft(put(flatOf(look.sign, 0.02), [0, -tall * 0.47, 0.115], [0, 0, 0], 1.15), GOLD))])),
  };
}
/** How many stitches the seam has, how long they are and how long it takes to sew it all around. */
const SEAM = { many: 28, long: 0.3, wide: 0.075, sews: 520, in: 0.95 };
const stitch = (() => { const { long, wide } = SEAM, s = new THREE.Shape(); s.moveTo(-long + wide, -wide); s.lineTo(long - wide, -wide); s.absarc(long - wide, 0, wide, -Math.PI / 2, Math.PI / 2); s.lineTo(-long + wide, wide); s.absarc(-long + wide, 0, wide, Math.PI / 2, Math.PI * 1.5); return new THREE.ShapeGeometry(s, 5).rotateX(-Math.PI / 2); })();

interface Stands { id: number; x: number; z: number; by: number; group: THREE.Group; swings: THREE.Group; seams: THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>[]; lit: number; at: number; ends: number; told: boolean; gone: boolean }
interface Crack { at: number; wide: number; group: THREE.Group; paints: THREE.MeshBasicMaterial[] }
interface Pull { at: number; ms: number; x: number; z: number; foes: { id: number; ribbon: Ribbon; was: THREE.Vector3; bend: number }[]; by: number; landed: boolean }

/** A flat hand of light takes hold of each: outside, inside, middle. */
const GRIPS = ['#3b62c4', '#8fc2ff', '#f4fbff'], GLOOM = [0xbfb0ff, 0x8f7ee0, 0xe9e3ff];
function live(game: Game): Scene {
  const group = new THREE.Group(), fight = fightOf(game), state = powersOf(game), doing = new Map<number, { power: Power; at: number; dir: number; fell?: true }>(), air = airOf(game);
  const cracks: Crack[] = [], pulls: Pull[] = [], stands = new Map<number, Stands>(), shrinks = new Map<number, number>(), shapes = new Map<Cloth, ReturnType<typeof bannerShape>>(), m4 = new THREE.Matrix4(), turnBy = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), eye = new THREE.Vector3(-0.55, -0.66, -0.55).normalize();
  const spot = (who: number) => (who === game.you ? game.me?.shown ?? game.position : game.people.get(who)?.shown) ?? null;
  const fill = inkFill(), line = inkLine();

  function crack(x: number, z: number, wide: number, light: string) {
    const made = new THREE.Group(), shapes = cracksShape(9, Math.random() * 100), paints = [light, '#3b2a24'].map(color => fades(new THREE.MeshBasicMaterial({ color, transparent: true, side: THREE.DoubleSide, ...ON_GROUND })));
    [shapes[1], shapes[0]].forEach((shape, i) => { const mesh = new THREE.Mesh(shape, paints[i]); mesh.renderOrder = 1.9 + i * 0.01; mesh.position.y = i * 0.004; made.add(mesh); });
    made.position.set(x, heightAt(x, z) + 0.04, z); group.add(made); cracks.push({ at: performance.now(), wide, group: made, paints });
  }
  const dropCrack = (c: Crack) => { group.remove(c.group); for (const o of c.group.children) (o as THREE.Mesh).geometry.dispose(); for (const p of c.paints) p.dispose(); };
  const dropPull = (p: Pull) => { for (const f of p.foes) { group.remove(f.ribbon.mesh); f.ribbon.dispose(); } };
  const dropStand = (s: Stands) => { group.remove(s.group, ...s.seams); for (const m of s.seams) { m.material.dispose(); m.dispose(); } stands.delete(s.id); };

  function plant(id: number, now: number) {
    const b = state.banners.get(id); if (!b) return;
    let shape = shapes.get(b.cloth); if (!shape) shapes.set(b.cloth, shape = bannerShape(b.cloth));
    const whole = new THREE.Group(), swings = new THREE.Group(), high = heightAt(b.x, b.z);
    for (const [to, geometry] of [[whole, shape.pole], [swings, shape.cloth]] as const) for (const [paint, order] of [[fill, 1], [line, 1], [shadow, 0]] as const) { const mesh = new THREE.Mesh(geometry, paint); mesh.renderOrder = order; to.add(mesh); }
    swings.position.set(0, HIGH - 0.16, 0); whole.add(swings); whole.position.set(b.x, high, b.z); whole.rotation.y = 0.733; whole.visible = false; group.add(whole);
    // Two layers of thread: a dark one that shows on light ground, and the color of the cloth on it.
    const seams = ['#2b2140', LOOKS[b.cloth].seam].map((color, layer) => {
      const mesh = new THREE.InstancedMesh(stitch, new THREE.MeshBasicMaterial({ color, transparent: true, ...ON_GROUND }), SEAM.many); mesh.renderOrder = 1.86 + layer * 0.01; mesh.frustumCulled = false; mesh.count = 0; group.add(mesh); return mesh;
    });
    stands.set(id, { id, x: b.x, z: b.z, by: b.by, group: whole, swings, seams, lit: 0, at: now + (b.by >= 0 && now - b.at < 100 ? PLANTED : 0), ends: b.ends, told: false, gone: false });
  }
  /** Lays so many stitches of the seam, each a little turned, as by hand. */
  function sew(s: Stands, now: number) {
    const shown = clamp((now - s.at) / SEAM.sews) * SEAM.many;
    for (const [layer, mesh] of s.seams.entries()) {
      mesh.count = Math.ceil(shown);
      for (let i = 0; i < mesh.count; i++) {
        const a = i / SEAM.many * Math.PI * 2 + 0.733, x = s.x + Math.sin(a) * BANNER.reach, z = s.z + Math.cos(a) * BANNER.reach, pops = clamp(shown - i), size = pops < 1 ? 1.3 * pops : 1;
        turnBy.setFromAxisAngle(up, a + (i % 2 ? 0.13 : -0.13)); m4.compose(new THREE.Vector3(x, heightAt(x, z) + 0.03, z), turnBy, new THREE.Vector3(size * (layer ? 1 : 1.12), 1, size * (layer ? 1 : 1.7))); mesh.setMatrixAt(i, m4);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
  let landed = -1e9;
  function lands(by: number, x: number, z: number, dir: number) { if (by === game.you) landed = performance.now(); crack(x, z, LEAPING.reach + 0.5, '#f0d9a8'); fight.note({ t: 'power', does: 'slam', by, x, z, dir, reach: LEAPING.reach }); }
  function begins(by: number, power: Power, dir: number, now: number) {
    doing.set(by, { power, at: now, dir });
    const at = spot(by); if (!at) return;
    const { x, z } = at;
    if (power === 'giant') shrinks.delete(by);
    if (power === 'vanish') air.burst({ x, z, from: 0.15, far: 1.6, at: now + 40, ends: now + 420, high: 0.6, air: 0, half: 3.1, things: 2, colors: GLOOM });
    fight.note({ t: 'power', does: power, by, x, z, dir, reach: 0 });
  }
  return {
    group, grounded: true, early: true,
    welcome() { cracks.splice(0).forEach(dropCrack); pulls.splice(0).forEach(dropPull); for (const s of stands.values()) dropStand(s); doing.clear(); shrinks.clear(); state.clear(); },
    news(news) {
      const m = news as PowerNews & { own?: true }, now = performance.now();
      if (m.t === 'mends') { const s = stands.get(m.id); if (s) s.lit = now; return; }
      actor(m.by);
      if (m.t === 'on') { if (state.hear(m, game.you, now, m.own)) begins(m.by, m.power, m.dir, now); if (m.id !== undefined) plant(m.id, now); }
      if (m.t === 'off' && (state.over(m.by, m.power) || m.power === 'giant')) { const at = spot(m.by); if (m.power === 'giant') shrinks.set(m.by, now + (m.used ? SHRINKS.waits : 0)); else if (at) { air.burst({ x: at.x, z: at.z, from: 0.2, far: 1.1, at: now, ends: now + 220, high: 0.6, air: 0, half: 3.1, things: 1, colors: GLOOM }); fight.note({ t: 'power', does: 'appear', by: m.by, x: at.x, z: at.z, dir: 0, reach: 0 }); } }
      if (m.t === 'pulls') {
        const foes = m.who.flatMap(([id, x, z]) => { const imp = fight.imps.get(id); if (!imp) return []; const ribbon = new Ribbon(GRIPS, 9, 12); fades(ribbon.mesh.material); group.add(ribbon.mesh); const was = new THREE.Vector3(imp.x, heightAt(imp.x, imp.z) + 0.55, imp.z); fight.tossed(id, { x, z }, m.ms, m.ends, 0.75); return [{ id, ribbon, was, bend: (Math.random() - 0.5) * 0.9 }]; });
        if (m.boss) { const ribbon = new Ribbon(GRIPS, 9, 12); group.add(ribbon.mesh); foes.push({ id: -1, ribbon, was: new THREE.Vector3(m.boss[0], heightAt(m.boss[0], m.boss[1]) + 1.1, m.boss[1]), bend: 0.3 }); }
        pulls.push({ at: now, ms: m.ms, x: m.x, z: m.z, foes, by: m.by, landed: false });
        fight.note({ t: 'power', does: 'yank', by: m.by, x: m.x, z: m.z, dir: 0, reach: GATHERING.reach });
      }
      // Yours has come down on this page already.
      if (m.t === 'lands' && !(m.by === game.you && now - landed < 1500)) lands(m.by, m.x, m.z, m.dir);
      if (m.t === 'struck') { if (m.power === 'giant') crack(m.x, m.z, 2.6, '#ffd66b'); fight.note({ t: 'power', does: m.power === 'giant' ? 'huge' : 'ambush', by: m.by, x: m.x, z: m.z, dir: m.dir, reach: m.power === 'giant' ? 2.4 : 0.8 }); }
      actor(null);
    },
    frame(now) {
      if (!POWERS.on) return;
      for (const [who, does] of doing) {
        const person = game.people.get(who), ms = now - does.at, k = person ? keyAt(ms, DOES[does.power]) : null;
        if (!person || ms > DOES[does.power].at(-1)!.at || fight.down.has(who) || who === game.you && dashOf(game).active) { doing.delete(who); continue; }
        if (does.power === 'leap' && ms >= LEAPING.airs && !does.fell) { does.fell = true; if (who === game.you) { actor(who); lands(who, person.shown.x, person.shown.z, does.dir); actor(null); } }
        // They are heavy now, and the ground feels it.
        if (does.power === 'giant' && ms >= 240 && !does.fell) { does.fell = true; actor(who); crack(person.shown.x, person.shown.z, 1.5, '#ffd66b'); actor(null); }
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
      for (let i = cracks.length - 1; i >= 0; i--) {
        const c = cracks[i]!, ms = now - c.at, ends = CRACKS.stays + CRACKS.closes; if (ms > ends) { dropCrack(c); cracks.splice(i, 1); continue; }
        c.group.scale.setScalar(c.wide * (0.25 + 0.75 * (1 - (1 - clamp(ms / CRACKS.opens)) ** 3))); c.paints[0]!.opacity = 1 - clamp(ms / CRACKS.stays); c.paints[1]!.opacity = 0.8 * (1 - clamp((ms - CRACKS.stays) / CRACKS.closes));
      }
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
        if (!s.told && ms >= 0) { s.told = true; if (ms < 400) { actor(s.by); crack(s.x, s.z, 1.1, '#f0d9a8'); fight.note({ t: 'power', does: 'planted', by: s.by, x: s.x, z: s.z, dir: 0, reach: BANNER.reach }); actor(null); } }
        const falls = clamp(-ms / 70), shakes = ms > 0 ? Math.sin(ms / 34) * 0.13 * Math.exp(-ms / 130) : 0, sinks = clamp(leaves / 300) ** 2;
        s.group.position.y = heightAt(s.x, s.z) + falls * 1.7 - sinks * 3.4; s.group.rotation.z = shakes; s.group.scale.set(1, 1 - 0.12 * Math.exp(-Math.max(0, ms) / 60) * (ms > 0 ? 1 : 0), 1);
        const beats = Math.exp(-(now - s.lit) / 260); s.swings.rotation.x = -0.1 - 0.07 * Math.sin(now / 520 + s.id) - (ms > 0 ? 0.9 * Math.exp(-ms / 170) * Math.cos(ms / 75) : 0.6); s.swings.scale.setScalar(1 + 0.08 * beats);
        if (ms > 0 && (s.seams[1]!.count < SEAM.many || ms < SEAM.sews + 200)) sew(s, now);
        const me = game.me?.shown ?? game.position, inside = Math.hypot(me.x - s.x, me.z - s.z) < BANNER.reach, light = (inside ? SEAM.in : 0.55) * (1 - clamp(leaves / 300)) * Math.max(0.6, shareOf(s.by));
        s.seams[0]!.material.opacity += (light * 0.5 - s.seams[0]!.material.opacity) * 0.2; s.seams[1]!.material.opacity += (Math.min(1, light + 0.3 * beats) - s.seams[1]!.material.opacity) * 0.2;
      }
    },
  };
}
export const powers = { live: game => (POWERS.on ? live(game) : { group: new THREE.Group() }) } satisfies FeatureView;
