// What the right clicks in rules/features/right-clicks-more.ts look like: the Thistle Hammer's roots, the Birch Bow's rain, the Wooden Staff's petals and the Silver Wand's burst of light.
// How people stand and swing for them is in combat.ts and bow-pose.ts, and the Silver Sword's knives are in offhands.ts.
import * as THREE from 'three';
import type { Element } from '../../../rules/features/build';
import { WEAPONS, type Weapon } from '../../../rules/features/combat';
import { BURST, HOOK, LEAP, PETALS, RAIN, type MoreRightNews } from '../../../rules/features/right-clicks-more';
import { KNIVES } from '../../../rules/features/offhands';
import type { ItemId } from '../../../rules/items';
import { clamp } from '../../../rules/numbers';
import { fightOf } from '../../fight';
import type { Game } from '../../game';
import { fourOf } from '../../makings/mix';
import { Ribbon } from '../../pack/vine';
import { tuned } from '../../tune';
import { willowArrow } from '../gear/worn';
import { tintOf } from '../wind/looks';
import { LEAF } from '../wind/burst';
import { airOf } from '../wind/wind';
import { GLOWS } from './bow';
import type { FeatureView, Scene } from './scene';

/** The sliders of one of them. set: hands them to the rules. */
function sliders<K extends string>(item: ItemId, part: string, own: Record<K, number>, words: Record<K, readonly [string, number, number]>, set: (is: Record<K, number>) => void) {
  const is: Record<K, number> = tuned(item, part, own, words, () => set(is));
  return is;
}
const specialOf = (weapon: keyof typeof WEAPONS) => (WEAPONS[weapon] as { special: { damage: number; reach: number; ahead: number; push: number } } & Pick<Weapon, 'reach'>).special;
sliders('thorn_sword', 'Leap', { far: LEAP.far, stops: LEAP.stops }, { far: ['How far, in tiles', 0.5, 7], stops: ['Room to the enemy, in tiles', 0.4, 2] }, ({ far, stops }) => { Object.assign(LEAP, { far, stops }); });
sliders('moonsliver', 'Thrown knife', { damage: specialOf('moonsliver').damage, range: specialOf('moonsliver').reach, each: KNIVES.each * 100, lies: KNIVES.lies / 1000 }, { damage: ['Damage', 0, 40], range: ['Range, in tiles', 2, 14], each: ['More damage for each knife, %', 0, 30], lies: ['How long it stays, s', 1, 20] },
  ({ damage, range, each, lies }) => { Object.assign(specialOf('moonsliver'), { damage, reach: range }); Object.assign(KNIVES, { each: each / 100, lies: lies * 1000 }); });
sliders('acorn_maul', 'Hook', { wide: HOOK.wide, ahead: specialOf('acorn_maul').ahead, to: HOOK.to }, { wide: ['How wide it grabs, in tiles', 0.5, 7], ahead: ['How far ahead it hooks in', 0.5, 6], to: ['How far in front of you they end up', 0.5, 3] }, ({ wide, ahead, to }) => { Object.assign(HOOK, { wide, to }); specialOf('acorn_maul').ahead = ahead; });
const RAINS = sliders('ramhorn_bow', 'Rain of arrows', { wide: RAIN.wide, damage: specialOf('ramhorn_bow').damage, hits: RAIN.hits, every: RAIN.every, falls: RAIN.falls, many: 9, size: 0.85, clear: 0.7 }, {
  wide: ['How wide, in tiles', 0.5, 5], damage: ['Damage of each hit', 0, 30], hits: ['How many hits', 1, 15], every: ['Time between two hits, ms', 100, 1000], falls: ['Until the first come down, ms', 100, 1500], many: ['Arrows for each hit', 2, 30], size: ['Size of an arrow, 1 is as when you shoot', 0.3, 2], clear: ['How solid an arrow is', 0.1, 1],
}, ({ wide, damage, hits, every, falls }) => { Object.assign(RAIN, { wide, hits: Math.round(hits), every, falls }); specialOf('ramhorn_bow').damage = damage; });
const PETAL = sliders('bloom_staff', 'Petals', { lasts: PETALS.lasts / 1000, near: PETALS.near, burst: specialOf('bloom_staff').damage, size: 1.6, out: 0.85, turns: 0.32 }, {
  lasts: ['How long they stay, s', 1, 30], near: ['Friends this close get them, in tiles', 0, 10], burst: ['Damage as they burst', 0, 40], size: ['Size', 0.4, 2.5], out: ['Distance from the body', 0.3, 1.2], turns: ['Turns in a second', 0, 2],
}, ({ lasts, near, burst }) => { Object.assign(PETALS, { lasts: lasts * 1000, near }); specialOf('bloom_staff').damage = burst; });
sliders('cloud_staff', 'Burst of light', { wide: specialOf('cloud_staff').reach, damage: specialOf('cloud_staff').damage, away: specialOf('cloud_staff').push, heals: BURST.heals }, { wide: ['How far, in tiles', 1, 8], damage: ['Damage', 0, 40], away: ['Pushes them away', 0, 25], heals: ['With Life: heals friends by', 0, 40] },
  ({ wide, damage, away, heals }) => { Object.assign(specialOf('cloud_staff'), { reach: wide, damage, push: away }); BURST.heals = heals; });

/** From the camera into the world. */
const EYE = new THREE.Vector3(0, 0, -1).applyQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.7, 0.733, 0, 'YXZ'))), UP = new THREE.Vector3(0, 1, 0);
const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;
/** From the edge in: roots of the hammer's own wood and leaves, or of the element on it. */
const rootsOf = (element: Element | null) => (element ? (([deep, middle, , core]) => [deep, middle, core].map(hex))(fourOf(element)) : ['#4a3322', '#7f9a4a', '#cfe08a']);
const PINK = [0xf48fae, 0xffc2d1, 0xfff0ee] as const, petalColors = (element: Element | null): readonly number[] => (element ? (([, middle, light, core]) => [middle, light, core])(fourOf(element)) : PINK);
/** How long the roots take to grab, to pull, and to go, in milliseconds. */
const GRABS = 70, PULLS = 330, GOES = 170;
/** In milliseconds: how long an arrow falls, stands in the ground, and takes to go. SKY: from how high, in tiles. LONG: how long one is. */
const FALLS = 210, STANDS = 420, SHRINKS = 160, SKY = 7, LONG = 0.78;
/** The light that an arrow draws behind it as it falls: how long, in tiles. */
const TAIL = 1.5;
const MANY = 6;
/** Along y from 0 to 1: brightest at its foot, and nothing at its end. */
function tail() {
  const shape = new THREE.ConeGeometry(0.03, 1, 5, 1, true).translate(0, 0.5, 0), at = shape.getAttribute('position');
  return shape.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: at.count }, (_, i) => [1, 1, 1, at.getY(i) > 0.5 ? 0 : 0.75]).flat(), 4));
}

interface Root { ribbon: Ribbon; at: number; from: THREE.Vector3; who: number | null; end: THREE.Vector3; bends: number }
interface Drop { at: number; x: number; z: number; way: THREE.Vector3; look: Element | null; hit: boolean; rises: boolean }
interface Worn { at: number; until: number; element: Element | null }

function live(game: Game): Scene {
  const group = new THREE.Group(), fight = fightOf(game), roots: Root[] = [], worn = new Map<number, Worn>();
  let drops: Drop[] = [];
  const petals = new THREE.InstancedMesh(LEAF, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), 96), one = new THREE.Object3D(), tint = new THREE.Color();
  petals.setColorAt(0, tint); petals.frustumCulled = false; petals.count = 0; group.add(petals);
  // The arrows of the rain are the bow's own, but see-through, and each falls with a line of light behind it.
  const paint = (more: THREE.MeshBasicMaterialParameters = {}) => new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, ...more }), many = <M extends THREE.Material>(shape: THREE.BufferGeometry, material: M) => { const mesh = new THREE.InstancedMesh(shape, material, 220); mesh.setColorAt(0, tint); mesh.frustumCulled = false; mesh.count = 0; group.add(mesh); return mesh; };
  const arrows = many(willowArrow(), paint()), tails = many(tail(), paint({ depthWrite: false, side: THREE.DoubleSide }));
  const drop = (r: Root) => { group.remove(r.ribbon.mesh); r.ribbon.dispose(); };
  return {
    group, early: true,
    welcome() { roots.splice(0).forEach(drop); drops = []; worn.clear(); },
    news(news) {
      const m = news as MoreRightNews, now = performance.now(), air = airOf(game);
      if (m.t === 'hook') {
        const to = new THREE.Vector3(m.to[0], 0.12, m.to[1]), tint = tintOf('acorn_maul', m.element);
        const root = (who: number | null, x: number, z: number, i: number) => { const ribbon = new Ribbon(rootsOf(m.element)); ribbon.mesh.visible = false; group.add(ribbon.mesh); roots.push({ ribbon, at: now, from: to, who, end: new THREE.Vector3(x, 0.25, z), bends: (i % 2 ? 1 : -1) * (0.25 + (i * 0.37 % 1) * 0.3) }); };
        for (const [i, id] of m.who.entries()) { const imp = fight.imps.get(id); if (imp) root(id, imp.x, imp.z, i); }
        // A few find nobody, so that the whole place is seen to be grabbed.
        for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2 + 0.3; root(null, m.x + Math.sin(a) * m.wide * 0.9, m.z + Math.cos(a) * m.wide * 0.9, i); }
        air.burst({ x: m.to[0], z: m.to[1], far: m.wide * 1.1, from: 0.4, at: now, ends: now + GRABS + PULLS, inward: true, high: 0.25, ...(m.element && { element: m.element }) });
        air.ring({ x: m.x, z: m.z, far: m.wide * 0.6, from: 0.2, at: now, ends: now + 200, tint });
        fight.note({ t: 'drop', x: m.x, z: m.z, weight: 0.45 });
      } else if (m.t === 'rain') {
        const { many } = RAINS, person = game.people.get(m.by), hits = Math.max(1, Math.round((m.ms - RAIN.falls) / RAIN.every)), all = Math.round(many) * hits;
        // Up they go first, in a small fan.
        if (person) for (let i = 0; i < 5; i++) { const { x, z } = person.shown, dir = Math.atan2(m.x - x, m.z - z) + (i - 2) * 0.09; drops.push({ at: now + i * 12, x: x + Math.sin(dir) * 0.5, z: z + Math.cos(dir) * 0.5, way: new THREE.Vector3(Math.sin(dir) * 0.6, 1, Math.cos(dir) * 0.6).normalize(), look: m.element, hit: true, rises: true }); }
        for (let i = 0; i < all; i++) {
          // Spread out evenly, and never in the same order.
          const a = i * 2.39996 + Math.random() * 0.5, r = m.wide * Math.sqrt((i * 0.618 + Math.random() * 0.2) % 1) * 0.96, when = now + RAIN.falls - FALLS + ((i + Math.random()) / all) * (m.ms - RAIN.falls);
          drops.push({ at: when, x: m.x + Math.sin(a) * r, z: m.z + Math.cos(a) * r, way: new THREE.Vector3((Math.random() - 0.5) * 0.12 + 0.1, -1, (Math.random() - 0.5) * 0.12 + 0.1).normalize(), look: m.element, hit: false, rises: false });
        }
      } else if (m.t === 'petals') {
        const had = worn.get(m.who);
        if (m.ms) { worn.set(m.who, { at: had ? had.at : now, until: now + m.ms, element: m.element }); const at = game.people.get(m.who)?.shown; if (at) { air.ring({ x: at.x, z: at.z, far: 1, from: 0.2, at: now, ends: now + 220, tint: tintOf('bloom_staff', m.element) }); fight.note({ t: 'healed', who: m.who }); } }
        else if (had) had.until = Math.min(had.until, now + GOES);
      } else if (m.t === 'spent') {
        worn.delete(m.who);
        const element = m.element ?? 'life';
        air.burst({ x: m.x, z: m.z, far: m.far, from: 0.4, at: now, ends: now + 240, element, high: 0.7 });
        fight.note({ t: 'block', by: m.who, x: m.x, z: m.z, dir: 0, weapon: 'bloom_staff', heavy: false });
      } else {
        const tint = tintOf('cloud_staff', m.element);
        air.burst({ x: m.x, z: m.z, far: m.far, from: 0.3, at: now, ends: now + 260, element: m.element ?? 'radiance', high: 0.6 });
        for (const [i, part] of [1, 0.72].entries()) air.ring({ x: m.x, z: m.z, far: m.far * part, from: 0.3, at: now + i * 70, ends: now + 260 + i * 90, tint, early: 2 });
        fight.note({ t: 'wave', by: m.by, x: m.x, z: m.z, dir: 0, n: 1 });
      }
    },
    frame(now) {
      for (const r of [...roots]) {
        const ms = now - r.at;
        if (ms > GRABS + PULLS + GOES) { roots.splice(roots.indexOf(r), 1); drop(r); continue; }
        const imp = r.who === null ? null : fight.imps.get(r.who), pull = clamp((ms - GRABS) / PULLS), gone = clamp((ms - GRABS - PULLS) / GOES);
        if (imp) r.end.set(imp.x, 0.3, imp.z);
        const end = imp ? r.end : r.end.clone().lerp(r.from, pull ** 1.5 * 0.85), side = new THREE.Vector3(end.z - r.from.z, 0, r.from.x - end.x).multiplyScalar(r.bends * (1 - pull * 0.7));
        // They shoot out along the ground and arch a little, and go back into the earth from the far end.
        r.ribbon.show(k => r.from.clone().lerp(end, k).addScaledVector(side, Math.sin(k * Math.PI) * Math.cos(k * 5)).addScaledVector(UP, Math.sin(k * Math.PI) * 0.22), 0, clamp(ms / GRABS) * (1 - gone), k => (imp ? 0.11 : 0.07) * (1 - k * 0.55) * (1 - gone * 0.5), EYE);
      }
      let shot = 0; const place = new THREE.Matrix4(), turn = new THREE.Quaternion(), size = new THREE.Vector3(), at = new THREE.Vector3();
      drops = drops.filter(d => now < d.at + (d.rises ? 260 : FALLS + STANDS + SHRINKS));
      for (const d of drops) {
        const ms = now - d.at; if (ms < 0) continue;
        if (d.rises) at.set(d.x, 1.1, d.z).addScaledVector(d.way, ms * 0.036); else at.set(d.x, -0.12, d.z).addScaledVector(d.way, -SKY * (1 - clamp(ms / FALLS)));
        if (!d.hit && ms >= FALLS) { d.hit = true; if (Math.random() < 0.35) airOf(game).ring({ x: d.x, z: d.z, far: 0.42, from: 0.1, at: now, ends: now + 130, tint: tintOf('ramhorn_bow', d.look) }); if (Math.random() < 0.5) fight.note({ t: 'bow', does: 'stick', by: 0, x: d.x, z: d.z, dir: 0, n: 1 }); }
        const shiver = ms > FALLS ? Math.sin(ms / 14) * 0.16 * Math.exp(-(ms - FALLS) / 90) : 0, left = d.rises ? 1 : 1 - clamp((ms - FALLS - STANDS) / SHRINKS), big = RAINS.size, way = d.way.clone().add(new THREE.Vector3(shiver, 0, shiver)).normalize();
        if (shot >= 220) break;
        const back = at.clone().addScaledVector(way, -LONG * big * left);
        arrows.setMatrixAt(shot, place.compose(back, turn.setFromUnitVectors(UP, way), size.set(big, big * Math.max(0.02, left), big))); arrows.setColorAt(shot, tint.set(d.look ? GLOWS[d.look] : 0xffffff));
        // It is drawn into the arrow as that comes to rest.
        const trails = TAIL * (d.rises ? 1 : 1 - clamp((ms - FALLS) / 120));
        tails.setMatrixAt(shot, place.compose(back, turn.setFromUnitVectors(UP, way.clone().negate()), size.set(1, Math.max(0.001, trails), 1))); tails.setColorAt(shot++, tint.set(GLOWS[d.look ?? 'none']));
      }
      for (const mesh of [arrows, tails]) { mesh.count = shot; mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor!.needsUpdate = true; }
      arrows.material.opacity = RAINS.clear;
      let n = 0;
      for (const [who, w] of worn) {
        const person = game.people.get(who), left = (w.until - now) / 1000;
        if (left < -0.2 || !person) { worn.delete(who); continue; }
        // They open one after another, and blink out of the way in the last second and a half.
        const colors = petalColors(w.element), spin = now / 1000 * PETAL.turns * Math.PI * 2;
        for (let i = 0; i < MANY && n < 96; i++) {
          const born = clamp((now - w.at - i * 45) / 220), ends = clamp(left / 0.3), fades = left < 1.5 ? 0.8 + 0.2 * Math.sin(now / 60) : 1, a = spin + i / MANY * Math.PI * 2, out = PETAL.out * (0.5 + 0.5 * born) , grown = born * ends * fades * PETAL.size * 0.2;
          if (grown <= 0) continue;
          one.position.set(person.shown.x + Math.sin(a) * out, 0.62 + 0.12 * Math.sin(now / 380 + i * 1.7), person.shown.z + Math.cos(a) * out);
          // Upright like the sides of a cup, each a little open to the outside.
          one.rotation.set(-Math.PI / 2 + 0.45, a, 0.25 * Math.sin(now / 500 + i), 'YXZ'); one.scale.set(grown * 1.25, grown, grown); one.updateMatrix();
          petals.setMatrixAt(n, one.matrix); petals.setColorAt(n++, tint.set(colors[i % colors.length]!));
        }
      }
      petals.count = n; petals.instanceMatrix.needsUpdate = true; petals.instanceColor!.needsUpdate = true;
    },
  };
}
export const moreRightClicks = { live: game => (game.gear ? live(game) : { group: new THREE.Group() }) } satisfies FeatureView;
