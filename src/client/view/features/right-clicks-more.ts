// What the right clicks in rules/features/right-clicks-more.ts look like: the Silver Sword's arc of wind, the Thistle Hammer's roots, the Birch Bow's rain, the Wooden Staff's petals and the Silver Wand's burst of light.
// How people stand and swing for them is in combat.ts and bow-pose.ts.
import * as THREE from 'three';
import type { Element } from '../../../rules/features/build';
import { WEAPONS, type Weapon } from '../../../rules/features/combat';
import { ARC, arcFar, BURST, HOOK, LEAP, PETALS, RAIN, type MoreRightNews } from '../../../rules/features/right-clicks-more';
import type { ItemId } from '../../../rules/items';
import { clamp } from '../../../rules/numbers';
import { elementsOf } from '../../elements';
import { fightOf, whenOf } from '../../fight';
import type { Game } from '../../game';
import { fourOf } from '../../makings/mix';
import { Ribbon } from '../../pack/vine';
import { tuned } from '../../tune';
import { willowArrow } from '../gear/worn';
import { tintOf } from '../wind/looks';
import { airOf } from '../wind/wind';
import { DRAGS, flyingArc, type ArcOf } from '../wind/arc';
import { MagicPetals, type Circle } from '../magic-petals';
import { GLOWS } from './bow';
import { FACING } from './combat';
import type { FeatureView, Scene } from './scene';

/** The sliders of one of them. set: hands them to the rules. */
function sliders<K extends string>(item: ItemId, part: string, own: Record<K, number>, words: Record<K, readonly [string, number, number]>, set: (is: Record<K, number>) => void) {
  const is: Record<K, number> = tuned(item, part, own, words, () => set(is));
  return is;
}
const specialOf = (weapon: keyof typeof WEAPONS) => (WEAPONS[weapon] as { special: { damage: number; reach: number; ahead: number; push: number } } & Pick<Weapon, 'reach'>).special;
sliders('thorn_sword', 'Leap', { far: LEAP.far, stops: LEAP.stops }, { far: ['How far, in tiles', 0.5, 7], stops: ['Room to the enemy, in tiles', 0.4, 2] }, ({ far, stops }) => { Object.assign(LEAP, { far, stops }); });
const ARCS = sliders('moonsliver', 'Arc of wind', { damage: specialOf('moonsliver').damage, range: specialOf('moonsliver').reach, speed: ARC.speed, wide: ARC.wide, thick: 0.38, bends: 0.45, high: 1.6, lags: 0.8 }, { damage: ['Damage', 0, 40], range: ['How far it flies, in tiles', 2, 12], speed: ['Speed, in tiles a second', 5, 40], wide: ['Width to each side, in tiles', 0.3, 3], thick: ['How thick it looks', 0.1, 1.2], bends: ['How much it bends', 0, 2], high: ['How high its left end is, in tiles', 0.2, 3.5], lags: ['How far its left end stays behind, in tiles', 0, 2] },
  ({ damage, range, speed, wide }) => { Object.assign(specialOf('moonsliver'), { damage, reach: range }); Object.assign(ARC, { speed, wide }); });
sliders('acorn_maul', 'Hook', { wide: HOOK.wide, ahead: specialOf('acorn_maul').ahead, to: HOOK.to }, { wide: ['How wide it grabs, in tiles', 0.5, 7], ahead: ['How far ahead it hooks in', 0.5, 6], to: ['How far in front of you they end up', 0.5, 3] }, ({ wide, ahead, to }) => { Object.assign(HOOK, { wide, to }); specialOf('acorn_maul').ahead = ahead; });
const RAINS = sliders('ramhorn_bow', 'Rain of arrows', { wide: RAIN.wide, damage: specialOf('ramhorn_bow').damage, hits: RAIN.hits, every: RAIN.every, falls: RAIN.falls, many: 9, size: 0.85, clear: 0.7 }, {
  wide: ['How wide, in tiles', 0.5, 5], damage: ['Damage of each hit', 0, 30], hits: ['How many hits', 1, 15], every: ['Time between two hits, ms', 100, 1000], falls: ['Until the first come down, ms', 100, 1500], many: ['Arrows for each hit', 2, 30], size: ['Size of an arrow, 1 is as when you shoot', 0.3, 2], clear: ['How solid an arrow is', 0.1, 1],
}, ({ wide, damage, hits, every, falls }) => { Object.assign(RAIN, { wide, hits: Math.round(hits), every, falls }); specialOf('ramhorn_bow').damage = damage; });
const PETAL = sliders('bloom_staff', 'Blast and petals', { wide: specialOf('bloom_staff').reach, throws: PETALS.throws, burst: specialOf('bloom_staff').damage, lasts: PETALS.lasts / 1000, near: PETALS.near, size: 0.58, out: 0.85, turns: 0.55, weaves: 0.34, glow: 1, dust: 26 }, {
  wide: ['How wide the blast is, in tiles', 1, 7], throws: ['How far it throws, in tiles', 0, 10], burst: ['Damage of a blast', 0, 40], lasts: ['How long the petals stay, s', 1, 30], near: ['Friends this close get them, in tiles', 0, 10], size: ['Size of a petal', 0.1, 1], out: ['Distance from the body', 0.3, 1.6], turns: ['Turns in a second', 0, 2], weaves: ['How far they weave up and down', 0, 0.6], glow: ['Glow', 0, 2.5], dust: ['Stardust', 0, 120],
}, ({ wide, throws, lasts, near, burst }) => { Object.assign(PETALS, { lasts: lasts * 1000, near, throws }); Object.assign(specialOf('bloom_staff'), { damage: burst, reach: wide }); });
sliders('cloud_staff', 'Burst of light', { wide: specialOf('cloud_staff').reach, damage: specialOf('cloud_staff').damage, away: specialOf('cloud_staff').push, heals: BURST.heals }, { wide: ['How far, in tiles', 1, 8], damage: ['Damage', 0, 40], away: ['Pushes them away', 0, 25], heals: ['With Life: heals friends by', 0, 40] },
  ({ wide, damage, away, heals }) => { Object.assign(specialOf('cloud_staff'), { reach: wide, damage, push: away }); BURST.heals = heals; });

/** From the camera into the world. */
const EYE = new THREE.Vector3(0, 0, -1).applyQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.7, 0.733, 0, 'YXZ'))), UP = new THREE.Vector3(0, 1, 0);
const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;
/** From the edge in: roots of the hammer's own wood and leaves, or of the element on it. */
const rootsOf = (element: Element | null) => (element ? (([deep, middle, , core]) => [deep, middle, core].map(hex))(fourOf(element)) : ['#4a3322', '#7f9a4a', '#cfe08a']);
/** The element on your own weapon. */
const edgeOf = (game: Game): Element | null => { const edge = elementsOf(game).edges.get(game.you) ?? null; return edge === 'frost' ? null : edge; };
/** The arc is made of the wind of the blade, or of the element on it, as strong in color as the element is elsewhere. */
function airOfArc(element: Element | null): Pick<ArcOf, 'tint' | 'rim'> {
  if (!element) return { tint: tintOf('moonsliver', null), rim: null };
  const [deep, middle, light] = fourOf(element).map(c => new THREE.Color(c));
  return { tint: [light!, middle!], rim: [middle!, deep!] };
}
/** How long the roots take to grab, to pull, and to go, in milliseconds. */
const GRABS = 70, PULLS = 330, GOES = 170;
/** In milliseconds: how long an arrow falls, stands in the ground, and takes to go. SKY: from how high, in tiles. LONG: how long one is. */
const FALLS = 210, STANDS = 420, SHRINKS = 160, SKY = 7, LONG = 0.78;
/** The light that an arrow draws behind it as it falls: how long, in tiles. */
const TAIL = 1.5;
/** Along y from 0 to 1: brightest at its foot, and nothing at its end. */
function tail() {
  const shape = new THREE.ConeGeometry(0.03, 1, 5, 1, true).translate(0, 0.5, 0), at = shape.getAttribute('position');
  return shape.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: at.count }, (_, i) => [1, 1, 1, at.getY(i) > 0.5 ? 0 : 0.75]).flat(), 4));
}

interface Root { ribbon: Ribbon; at: number; from: THREE.Vector3; who: number | null; end: THREE.Vector3; bends: number }
interface Drop { at: number; x: number; z: number; way: THREE.Vector3; look: Element | null; hit: boolean; rises: boolean }

function live(game: Game): Scene {
  const group = new THREE.Group(), fight = fightOf(game), roots: Root[] = [], worn = new Map<number, Circle>(), petals = new MagicPetals(PETAL);
  let drops: Drop[] = [];
  /** guessed: your own, until the server has told how far it flies. */
  let arcs: (ArcOf & { guessed?: boolean })[] = [];
  const tint = new THREE.Color(); group.add(petals.group);
  /** When your own blast was last drawn, which doesn't wait for the server. */
  let blew = 0, slashed = 0;
  const blast = (x: number, z: number, far: number, element: Element | null, now: number) => {
    const air = airOf(game), tint = tintOf('bloom_staff', element);
    air.burst({ x, z, far: far * 1.15, from: 0.35, at: now, ends: now + 230, element: element ?? 'wind', high: 0.6 });
    for (const [i, part] of [1.1, 0.75].entries()) air.ring({ x, z, far: far * part, from: 0.25, at: now + i * 45, ends: now + 210 + i * 70, tint, early: 2.4 });
  };
  // The arrows of the rain are the bow's own, but see-through, and each falls with a line of light behind it.
  const paint = (more: THREE.MeshBasicMaterialParameters = {}) => new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, ...more }), many = <M extends THREE.Material>(shape: THREE.BufferGeometry, material: M) => { const mesh = new THREE.InstancedMesh(shape, material, 220); mesh.setColorAt(0, tint); mesh.frustumCulled = false; mesh.count = 0; group.add(mesh); return mesh; };
  const arrows = many(willowArrow(), paint()), tails = many(tail(), paint({ depthWrite: false, side: THREE.DoubleSide }));
  const drop = (r: Root) => { group.remove(r.ribbon.mesh); r.ribbon.dispose(); };
  return {
    group, early: true,
    welcome() { roots.splice(0).forEach(drop); drops = []; arcs = []; worn.clear(); petals.clear(); },
    news(news) {
      const m = news as MoreRightNews, now = performance.now(), air = airOf(game);
      if (m.t === 'arc') {
        const flies = m.by === game.you ? arcs.find(a => a.guessed) : undefined, { x, z, dir, far, wide } = m;
        if (flies) Object.assign(flies, { dir, far, wide, guessed: false, stopped: far < specialOf('moonsliver').reach - 0.2 });
        else arcs.push({ x, z, dir, far, wide, at: now, seed: Math.random(), stopped: far < specialOf('moonsliver').reach - 0.2, ...airOfArc(m.element) });
      } else if (m.t === 'hook') {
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
        if (m.ms) { worn.set(m.who, { at: now, until: now + m.ms, element: m.element }); const at = game.people.get(m.who)?.shown; if (at) fight.note({ t: 'healed', who: m.who }); }
        else if (had) had.until = Math.min(had.until, now + GOES);
      } else if (m.t === 'blast') {
        if (m.by !== game.you || now - blew > 600) blast(m.x, m.z, m.far, m.element, now);
      } else if (m.t === 'spent') {
        const had = worn.get(m.who); worn.delete(m.who);
        if (had) petals.burst(m, had, m.far, now);
        blast(m.x, m.z, m.far, m.element, now);
        fight.note({ t: 'block', by: m.who, x: m.x, z: m.z, dir: 0, weapon: 'bloom_staff', heavy: false });
      } else {
        const tint = tintOf('cloud_staff', m.element);
        air.burst({ x: m.x, z: m.z, far: m.far, from: 0.3, at: now, ends: now + 260, element: m.element ?? 'radiance', high: 0.6 });
        for (const [i, part] of [1, 0.72].entries()) air.ring({ x: m.x, z: m.z, far: m.far * part, from: 0.3, at: now + i * 70, ends: now + 260 + i * 90, tint, early: 2 });
        fight.note({ t: 'wave', by: m.by, x: m.x, z: m.z, dir: 0, n: 1 });
      }
    },
    frame(now, passed) {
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
      const mine = fight.swings.get(game.you), me = game.people.get(game.you);
      if (mine?.weapon === 'bloom_staff' && mine.move && me && mine.at > blew) { blew = mine.at; blast(me.shown.x, me.shown.z, specialOf('bloom_staff').reach, edgeOf(game), now); }
      // Your own doesn't wait for the server either. The blade drags it off the ground, and lets go of it in the middle of the slash.
      if (mine?.weapon === 'moonsliver' && mine.move === WEAPONS.moonsliver.moves.length && me && mine.at > slashed && now >= whenOf(mine, WEAPONS.moonsliver.special.contact - DRAGS)) {
        const { x, z } = me.shown, { dir } = mine; slashed = mine.at;
        arcs.push({ x, z, dir, far: arcFar(game.land, x, z, dir, specialOf('moonsliver').reach), wide: ARC.wide, at: whenOf(mine, WEAPONS.moonsliver.special.contact), seed: Math.random(), ...airOfArc(edgeOf(game)), guessed: true });
      }
      arcs = arcs.filter(a => flyingArc(airOf(game), a, ARC, ARCS, now));
      for (const [who, w] of worn) if (now > w.until + 200 || !game.people.has(who)) worn.delete(who);
      petals.frame(now, passed, [...worn].map(([who, w]) => [w, game.people.get(who)!.shown] as const), airOf(game), FACING);
    },
  };
}
export const moreRightClicks = { live: game => (game.gear ? live(game) : { group: new THREE.Group() }) } satisfies FeatureView;
