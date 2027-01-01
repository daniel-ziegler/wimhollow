// The bee that follows whoever ate Honey-Glazed Carrots, and helps what grows in planters. See rules/features/bee.ts.
import * as THREE from 'three';
import { BEE, type BeeNews } from '../../../rules/features/bee';
import { clamp } from '../../../rules/numbers';
import { buffsOf } from '../../fed';
import type { Game } from '../../game';
import { Batch } from '../ink';
import { bare, join, part, put } from '../shapes';
import { petal, soft } from '../soft';
import { Bits } from './bits';
import type { FeatureView, Scene } from './scene';

/** How far from someone it circles, how high, and how long one round takes. Tiles and milliseconds. */
const RING = 0.62, HIGH = 1.15, ROUND = 2600;
/** Where it stays at a plant: this far towards the camera in x and in z, and this high. Behind or above one, the plant's own sign ("Water") hid it. */
const FRONT = 0.3, LOW = 0.55;
const POLLEN = [0xffe27a, 0xfff6cf, 0xffc94f];
const DARK = 0x4a2f2a;
/** A round bee that looks along z. */
const beeShape = () => join([
  soft(new THREE.SphereGeometry(1, 18, 14).scale(0.085, 0.08, 0.11), [0xd98a2b, 0xffc93d, 0xffe98f]),
  ...([[-0.055, 0.074], [0.0, 0.085]] as const).map(([z, r]) => bare(part(new THREE.TorusGeometry(r, 0.013, 6, 20).scale(1, 0.95, 1).translate(0, 0, z), DARK))),
  ...[-1, 1].flatMap(s => [
    bare(part(new THREE.SphereGeometry(0.014, 8, 6).translate(s * 0.036, 0.018, 0.099), DARK)),
    soft(put(petal({ long: 0.17, wide: 0.1, thick: 0.01, bend: 0.1, rows: 6, sides: 8 }), [s * 0.03, 0.065, -0.01], [-0.5, 0, -s * 0.95]), [0xb9d8ee, 0xe6f6ff, 0xffffff]),
  ]),
]);

interface Trip { at: number; from: THREE.Vector3; to: THREE.Vector3; plant: { x: number; z: number }; pollen: number }
function live(game: Game): Scene {
  const group = new THREE.Group(), shapes = new Batch(beeShape(), true), bits = new Bits(), trips = new Map<number, Trip>();
  group.add(shapes.group, bits.mesh);
  let before = 0;
  const seat = (id: number, { x, z }: { x: number; z: number }, now: number) => { const a = now / ROUND * Math.PI * 2 + id; return new THREE.Vector3(x + Math.sin(a) * RING, HIGH + 0.09 * Math.sin(now / 310 + id), z + Math.cos(a) * RING); };
  /** Small loops over the plants. */
  const over = ({ to }: Trip, now: number) => new THREE.Vector3(to.x + 0.3 * Math.sin(now / 150), to.y + 0.08 * Math.sin(now / 95), to.z + 0.24 * Math.cos(now / 150));
  const whole = BEE.flies * 2 + BEE.stays;
  const where = (id: number, home: THREE.Vector3, now: number) => {
    const trip = trips.get(id);
    if (!trip) return home;
    const t = now - trip.at, there = over(trip, now), ease = (k: number) => { const q = clamp(k); return q * q * (3 - 2 * q); };
    return t < BEE.flies ? trip.from.clone().lerp(there, ease(t / BEE.flies)) : t < BEE.flies + BEE.stays ? there : there.lerp(home, ease((t - BEE.flies - BEE.stays) / BEE.flies));
  };
  return {
    group, early: true,
    welcome() { trips.clear(); },
    news(news) {
      const { by, x, z } = news as unknown as BeeNews, person = game.people.get(by), now = performance.now();
      if (person) trips.set(by, { at: now, from: where(by, seat(by, person.shown, now), now), to: new THREE.Vector3(x + FRONT, LOW, z + FRONT), plant: { x, z }, pollen: 0 });
    },
    frame(now) {
      const places: THREE.Matrix4[] = [], passed = Math.min(100, now - before);
      before = now;
      for (const [id, trip] of trips) {
        const t = now - trip.at;
        if (t >= whole || !game.people.has(id)) { trips.delete(id); continue; }
        // Golden dust falls on the plants a few times while it is there.
        if (t > BEE.flies + trip.pollen * BEE.stays / 4 && trip.pollen < 4) { trip.pollen++; bits.throw('spore', 4, trip.plant.x, trip.plant.z, 0, Math.PI, 0.7, POLLEN, 0.8, 0.35); }
      }
      for (const { id, shown } of game.people.values()) {
        if (!buffsOf(game, id).bee) continue;
        const at = where(id, seat(id, shown, now), now), next = where(id, seat(id, shown, now + 40), now + 40), turn = Math.atan2(next.x - at.x, next.z - at.z);
        places.push(new THREE.Matrix4().compose(at, new THREE.Quaternion().setFromEuler(new THREE.Euler(0.12 * Math.sin(now / 90), turn, 0.18 * Math.sin(now / 70), 'YXZ')), new THREE.Vector3(1.25, 1.25, 1.25)));
      }
      shapes.place(places); bits.frame(passed / 1000);
    },
  };
}
export const bee = { live: game => (game.gear ? live(game) : { group: new THREE.Group() }) } satisfies FeatureView;
