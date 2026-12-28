// What the right clicks in rules/features/right-clicks.ts look like: the Wooden Sickle on its way out and back, and the light on what is held to charge it.
// How people stand and swing for them is in combat.ts and bow-pose.ts, and the heavy arrow in bow.ts.
import * as THREE from 'three';
import type { Element } from '../../../rules/features/build';
import { HEAVY, heldFor, isHeld, SLAM, THROW, throwPace, type RightNews } from '../../../rules/features/right-clicks';
import { BOW } from '../../../rules/features/bow';
import { WEAPONS } from '../../../rules/features/combat';
import { elementsOf } from '../../elements';
import { fightOf } from '../../fight';
import type { Game } from '../../game';
import { tuned } from '../../tune';
import { SICKLES, type SickleId } from '../../../rules/crops';
import { harvestSickle } from '../gear/worn';
import { Batch } from '../ink';
import { tintOf } from '../wind/looks';
import { airOf, type RibbonPoint } from '../wind/wind';
import type { FeatureView, Scene } from './scene';

/** turns: in a second. high: how high it flies, in tiles. trail: how much of its circle each of its ends draws behind it, in degrees. */
const FLIES = tuned('harvest_sickle', 'Throw', { far: THROW.far, out: THROW.out, home: THROW.home, wide: THROW.wide, size: 1.12, turns: 4.2, high: 0.62, trail: 175, strong: 0.9 }, {
  far: ['How far, in tiles', 2, 12], out: ['Speed on the way out, tiles a second', 4, 40], home: ['Speed on the way back, tiles a second', 4, 40], wide: ['How wide it hits, in tiles', 0.2, 2],
  size: ['Size', 0.5, 3], turns: ['Spins in a second', 0, 8], high: ['Height', 0.2, 1.4], trail: ['How much of the circle each end draws, degrees', 0, 180], strong: ['Strength of the trail', 0, 1],
}, () => { const { far, out, home, wide } = FLIES; Object.assign(THROW, { far, out, home, wide }); });
const SLAMS = tuned('bellringer', 'Jump slam', { far: SLAM.far, damage: WEAPONS.bellringer.special.damage, wide: SLAM.wide, ring: SLAM.ring, stuns: SLAM.stuns, full: SLAM.full, more: SLAM.more.damage, moreRing: SLAM.more.ring, further: SLAM.further }, {
  far: ['How far you jump, in tiles', 0, 8], damage: ['Damage', 5, 120], wide: ['How wide it hits, in tiles', 0.5, 5], ring: ['How far the ring goes, in tiles', 1, 10], stuns: ['Stun, ms', 0, 4000],
  full: ['Time to a full charge, ms', 200, 3000], more: ['Full charge: damage, × a tap', 1, 3], moreRing: ['Full charge: ring, × a tap', 1, 2.5], further: ['Full charge: tiles further', 0, 4],
}, () => { const { damage, more, moreRing, ...rest } = SLAMS; Object.assign(SLAM, rest, { more: { damage: more, ring: moreRing } }); (WEAPONS.bellringer.special as { damage: number }).damage = damage; });
const SHOTS = tuned('willow_bow', 'Heavy shot', { full: HEAVY.full, tap: HEAVY.damage[0], most: HEAVY.damage[1], pushTap: HEAVY.push[0], pushMost: HEAVY.push[1], farTap: HEAVY.reach[0], farMost: HEAVY.reach[1], speed: BOW.heavy.speed, wide: BOW.heavy.wide }, {
  full: ['Time to a full draw, ms', 200, 3000], tap: ['Damage of a tap, × the hit', 0.1, 2], most: ['Damage of a full draw, × the hit', 0.5, 4], pushTap: ['Push of a tap', 0, 10], pushMost: ['Push of a full draw', 0, 20], farTap: ['Range of a tap, in tiles', 2, 20], farMost: ['Range of a full draw, in tiles', 4, 26], speed: ['Speed, in tiles for each second', 15, 120], wide: ['How far beside it still hits, in tiles', 0.1, 1.5],
}, () => { const s = SHOTS; Object.assign(HEAVY, { full: s.full, damage: [s.tap, s.most], push: [s.pushTap, s.pushMost], reach: [s.farTap, s.farMost] }); Object.assign(BOW.heavy, { speed: s.speed, wide: s.wide }); });

/** Its middle, which it spins around: the top of the blade and the end of the grip are just as far from there, so that both run along one circle. BLADE and GRIP: where on it they are. */
const MIDDLE = [0.12, 0.55] as const, REACH = 0.66, BLADE = 1.48, GRIP = -1.72;
/** It spins parallel to the ground, like everything that lies flat here, so its circle looks wider than high. */
const FLAT = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0));
/** It is drawn a little behind where it is, by so many milliseconds, which rounds off its way. */
const SOFT = 28;
interface Flight { by: number; element: Element | null; dir: number; at: THREE.Vector3; /** Where it is drawn. */ shown: THREE.Vector3; since: number; /** When it turned around. */ home: number | null; left: number }

function live(game: Game): Scene {
  const group = new THREE.Group(), fight = fightOf(game), flights = new Map<number, Flight>(), kinds = Object.keys(SICKLES) as SickleId[], spinning = new Map(kinds.map(kind => [kind, new Batch(harvestSickle(kind).solid!.translate(-MIDDLE[0], -MIDDLE[1], 0))]));
  group.add(...[...spinning.values()].map(b => b.group));
  const turn = new THREE.Quaternion(), spot = new THREE.Vector3(), full = new Set<number>();
  let was = 0;
  /** Where the hand is that throws and catches it. */
  const handOf = (id: number) => { const person = game.people.get(id); return person ? new THREE.Vector3(person.shown.x + Math.sin(person.shown.facing) * 0.3, FLIES.high, person.shown.z + Math.cos(person.shown.facing) * 0.3) : null; };
  const end = (id: number, caught: boolean) => {
    const person = game.people.get(id), flight = flights.get(id);
    flights.delete(id); fight.away.delete(id);
    if (person) person.empty = false;
    if (caught && flight && person) fight.note({ t: 'caught', by: id, x: person.shown.x, z: person.shown.z });
  };
  return {
    group, early: true,
    welcome() { for (const id of [...flights.keys()]) end(id, false); full.clear(); },
    news(news) {
      const m = news as RightNews, now = performance.now();
      if (m.t === 'out') {
        const hand = handOf(m.by) ?? new THREE.Vector3(m.x, FLIES.high, m.z);
        flights.set(m.by, { by: m.by, element: m.element, dir: m.dir, at: new THREE.Vector3(m.x, FLIES.high, m.z), shown: hand, since: now, home: null, left: THROW.far * fight.bigOf(m.by) }); fight.away.add(m.by);
      } else if (m.t === 'home') { const flight = flights.get(m.by); if (flight) flight.home = now; }
      else if (m.t === 'caught') end(m.by, true);
      else if (m.by !== game.you) { if (m.on) fight.charging.set(m.by, now); else fight.charging.delete(m.by); }
    },
    frame(now) {
      const seconds = Math.min(0.1, (now - was) / 1000), air = airOf(game), placed = new Map<SickleId, THREE.Matrix4[]>(kinds.map(kind => [kind, []])); was = now;
      for (const flight of [...flights.values()]) {
        const person = game.people.get(flight.by), hand = handOf(flight.by);
        if (!person || !hand) { end(flight.by, false); continue; }
        person.empty = true;
        const pace = throwPace(flight.left, flight.home === null ? null : now - flight.home) * seconds;
        if (flight.home === null) {
          const far = Math.min(flight.left, pace); flight.left -= far;
          if (!game.land.stopsShot(flight.at.x + Math.sin(flight.dir) * far, flight.at.z + Math.cos(flight.dir) * far, 0.05)) { flight.at.x += Math.sin(flight.dir) * far; flight.at.z += Math.cos(flight.dir) * far; }
        } else { const way = hand.clone().sub(flight.at), far = way.length(); if (far > 0.05) flight.at.addScaledVector(way, Math.min(1, pace / far)); }
        flight.at.y = FLIES.high;
        const { shown } = flight, spin = -(now - flight.since) / 1000 * FLIES.turns * Math.PI * 2, reach = REACH * FLIES.size;
        shown.lerp(flight.at, 1 - Math.exp(-seconds * 1000 / SOFT));
        placed.get(person.sharp ?? 'harvest_sickle')!.push(new THREE.Matrix4().compose(shown, turn.setFromAxisAngle(spot.set(0, 0, 1), spin).premultiply(FLAT), new THREE.Vector3().setScalar(FLIES.size)));
        // Its edge goes first. What the blade and the end of the grip draw behind them are parts of one circle around its middle, and go along with it.
        const arc = Math.min(FLIES.trail / 180 * Math.PI, -spin); if (arc < 0.2 || FLIES.strong <= 0) continue;
        for (const [end, wide, strong] of [[BLADE, 0.15, 1], [GRIP, 0.09, 0.7]] as const) {
          const points = Array.from({ length: 33 }, (_, i): RibbonPoint => { const k = i / 32, a = end + spin + arc * (1 - k); return { p: new THREE.Vector3(Math.cos(a), Math.sin(a), 0).multiplyScalar(reach).applyQuaternion(FLAT).add(shown), gone: arc * reach * k, age: (1 - k) * 0.45, wide: wide * FLIES.size * (0.25 + 0.75 * k) }; });
          air.ribbon(points, FLIES.strong * strong, 0.3, tintOf('harvest_sickle', flight.element));
        }
      }
      for (const [kind, batch] of spinning) batch.place(placed.get(kind)!);
      // Once it is charged all the way, it sounds and a ring of air runs off the weapon's end.
      for (const [who, since] of fight.charging) {
        const person = game.people.get(who), weapon = person?.holds ?? null;
        if (!person || !isHeld(weapon) || heldFor(weapon, now - since) < 1) { full.delete(who); continue; }
        if (full.has(who)) continue;
        full.add(who); fight.note({ t: 'charged', by: who, x: person.shown.x, z: person.shown.z, dir: 0, n: 6 });
        const at = person.shown;
        air.ring({ x: at.x, z: at.z, far: 0.9, from: 0.2, at: now, ends: now + 180, tint: tintOf(weapon, elementsOf(game).edges.get(who)) });
      }
      for (const who of full) if (!fight.charging.has(who)) full.delete(who);
    },
  };
}
export const rightClicks = { live: game => (game.gear ? live(game) : { group: new THREE.Group() }) } satisfies FeatureView;
