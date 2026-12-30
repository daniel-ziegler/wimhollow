// A thrown shield in the air: it lies flat, spins, and draws a ribbon of its own air behind it. Where it is comes from client/shield-flight.ts.
import * as THREE from 'three';
import { GUARD, SHIELDS, THROW } from '../../../rules/features/shield';
import type { ItemId } from '../../../rules/items';
import { elementsOf } from '../../elements';
import { fightOf } from '../../fight';
import type { Game } from '../../game';
import type { ShieldFlight } from '../../shield-flight';
import { knobsFor, tuned } from '../../tune';
import { SHIELD_MIDDLE, silverShield } from '../gear/second-tier';
import { Batch } from '../ink';
import { tintOf } from '../wind/looks';
import { airOf } from '../wind/wind';
import type { FeatureView, Scene } from './scene';
import { actor } from '../../others';

/** turns: how often it spins in a second. tilt: how far it leans toward the camera, in radians, so that its face shows. wide: half of its trail, in tiles. */
const LOOKS = tuned('silver_shield', 'The flying shield', { size: 1.15, turns: 5, tilt: 0.3, high: 0.6, wide: 0.24, strong: 1 }, { size: ['Size', 0.5, 2.5], turns: ['Turns a second', 0, 12], tilt: ['Leans toward you', 0, 1.2], high: ['How high it flies', 0.3, 1.2], wide: ['How wide its trail is', 0, 0.6], strong: ['How strong its trail is', 0, 1] });
knobsFor('silver_shield', 'The throw', THROW, { far: ['How far it flies, tiles', 2, 10], fast: ['Speed as it leaves the hand', 10, 60], gathers: ['How soon it is fast on the way back', 20, 300], home: ['Highest speed on the way back', 5, 60], pull: ['Speed when you pull it back', 10, 90], back: ['Damage on the way back', 0, 1.5], wide: ['How wide it hits, tiles', 0.2, 1.5] });
for (const item of ['acorn_shield', 'silver_shield'] as const) knobsFor(item, 'What it gives', SHIELDS[item], { health: ['Health', 0, 300], armor: ['Armor', 0, 100], grudge: ['Grudge', 0, 2] });
for (const item of ['acorn_shield', 'silver_shield'] as const) knobsFor(item, 'The block', GUARD, { out: ['Speed of a strike out of the block', 0.6, 2.5], soon: ['After a block: next strike after the last blow, ms', 0, 400], answers: ['Time for the big blow after a Perfect Block, ms', 0, 3000], clean: ['Perfect Block: time after raising, ms', 100, 2000], half: ['Damage that still hurts', 0, 1], pace: ['Walking speed', 0.2, 1] });
/** So far from whoever throws it the hand lets go and catches, in tiles. */
const HAND = 0.55;
/** From the ground, toward the camera. */
const ACROSS = new THREE.Vector3(1, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.733), UP = new THREE.Vector3(0, 1, 0);
/** It lies on its back, and spins around its own middle. */
const lying = () => silverShield().solid!.translate(0, -SHIELD_MIDDLE, 0).rotateX(-Math.PI / 2);

/** The last places of one flight, by its age, so that its trail has a place for every moment. */
interface Way { item: ItemId; places: { ms: number; x: number; z: number }[]; from: number }

function live(game: Game): Scene {
  const group = new THREE.Group(), fight = fightOf(game), shields = new Batch(lying()), air = airOf(game), ways = new Map<ShieldFlight, Way>();
  group.add(shields.group);
  return {
    group, early: true,
    welcome() { ways.clear(); },
    frame() {
      const now = performance.now(), flying = new Set(fight.flights.values());
      for (const flight of ways.keys()) if (!flying.has(flight)) ways.delete(flight);
      shields.place([...fight.flights].map(([who, flight]) => {
        actor(who); let way = ways.get(flight);
        if (!way) ways.set(flight, way = { item: flight.item, places: [], from: 0 });
        // It leaves the hand and not the middle of the body.
        const early = HAND * Math.max(0, 1 - flight.age / 120), x = flight.at.x + Math.sin(flight.dir) * early, z = flight.at.z + Math.cos(flight.dir) * early, { places } = way;
        if (places.at(-1)?.ms !== flight.age) places.push({ ms: flight.age, x, z });
        if (places.length > 90) places.shift();
        const side = new THREE.Vector3(Math.cos(flight.dir), 0, -Math.sin(flight.dir)).applyAxisAngle(ACROSS, LOOKS.tilt), weapon = fight.weaponOf(who);
        if (places.length > 1) air.blade(-1000 - who, { key: flight, from: places[0]!.ms, to: 2000, ms: flight.age, x: 0, z: 0, turn: 0, hard: 1.2, strong: LOOKS.strong * (flight.pulled ? 1.5 : 1), tint: tintOf(weapon, elementsOf(game).edges.get(who)), at(ms, tip, inner) {
          let i = places.length - 1; while (i > 1 && places[i - 1]!.ms > ms) i--;
          const a = places[i - 1]!, b = places[i]!, q = Math.max(0, Math.min(1, (ms - a.ms) / Math.max(0.01, b.ms - a.ms)));
          tip.set(a.x + (b.x - a.x) * q, LOOKS.high, a.z + (b.z - a.z) * q); inner.copy(tip).addScaledVector(side, -LOOKS.wide); tip.addScaledVector(side, LOOKS.wide);
        } }, now);
        const turn = new THREE.Quaternion().setFromAxisAngle(ACROSS, LOOKS.tilt).multiply(new THREE.Quaternion().setFromAxisAngle(UP, -(flight.age + flight.hurried) / 1000 * LOOKS.turns * Math.PI * 2));
        actor(null); return new THREE.Matrix4().compose(new THREE.Vector3(x, LOOKS.high, z), turn, new THREE.Vector3(1, 1, 1).multiplyScalar(LOOKS.size));
      }));
    },
  };
}
export const shieldThrow = { live: game => (game.gear ? live(game) : { group: new THREE.Group() }) } satisfies FeatureView;
