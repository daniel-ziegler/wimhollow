// What people set down comes from a little above, gives way as it meets the ground, and throws up what lies there. What they pack up shrinks into their arms. Only for looks: it stands where it stands from the beginning.
import * as THREE from 'three';
import { far } from '../../rules/numbers';
import type { Thing, ThingKind } from '../../rules/things';
import type { Game } from '../game';

/** high: from how far above it comes, in tiles. gives: how much lower it gets as it lands, as a share. throws: how many bits of ground fly up. rim: how far from its middle those begin, along its own x and z, in tiles. */
interface Landing { high: number; gives: number; throws: number; rim: readonly [number, number] }
const HEAVY: Landing = { high: 0.42, gives: 0.16, throws: 12, rim: [0.6, 0.4] }, LIGHT: Landing = { high: 0.32, gives: 0.13, throws: 6, rim: [0.25, 0.25] }, WALL: Landing = { high: 0.3, gives: 0.1, throws: 6, rim: [0.45, 0.12] }, FLAT: Landing = { high: 0.14, gives: 0, throws: 0, rim: [0, 0] };
const LANDINGS: { readonly [K in ThingKind]?: Landing } = {
  workbench: HEAVY, storage_chest: HEAVY, cooking_fire: HEAVY, planter: HEAVY, canoe: { ...HEAVY, throws: 24, rim: [0.72, 1.5] }, lantern: LIGHT, spirit_lamp: LIGHT, furniture: LIGHT,
  wall: WALL, door: WALL, stone_wall: { ...WALL, throws: 8 }, stone_gate: { ...WALL, throws: 8 }, floor: FLAT, stairs: WALL, roof: { ...WALL, throws: 0 },
};
/** In milliseconds: how long it falls, and how long it gives way after that. near: from how far away it is seen, in tiles. */
const TIMES = { falls: 90, settles: 190, near: 26 } as const;
/** What people can pack up, apart from the pieces of a house, which burst into light (features/building.ts). ms: how long it takes. hop: how high it goes on its way. arms: how high they hold it. reach: from how far away somebody can have packed it, in tiles. */
const PACKS = { kinds: new Set<ThingKind>(['workbench', 'storage_chest', 'cooking_fire', 'planter', 'canoe', 'lantern', 'spirit_lamp', 'furniture']), ms: 210, hop: 0.5, arms: 0.6, reach: 4.5 } as const;
type Spot = { readonly x: number; readonly z: number };

interface One { thing: Thing; how: Landing; at: number; down: boolean }
export class Landings {
  private readonly list = new Map<number, One>();
  private readonly packed = new Map<number, { thing: Thing; to: Spot; at: number }>();
  private now = 0;
  /** view/things.ts has to look again, because something has left for good. */
  changed = false;
  get ids(): Iterable<number> { return [...this.list.keys(), ...this.packed.keys()]; }
  /** What is no longer in the world and still on its way out of it. */
  get leaving(): Iterable<Thing> { return [...this.packed.values()].map(p => p.thing); }
  /** Somebody has just packed this up: whoever is closest to it. */
  leave(thing: Thing, from: Spot, people: readonly Spot[]) {
    this.list.delete(thing.id);
    if (!PACKS.kinds.has(thing.kind) || far(thing, from) > TIMES.near) return;
    const to = people.reduce<Spot | null>((best, p) => (far(p, thing) < (best ? far(best, thing) : PACKS.reach) ? p : best), null);
    if (to) this.packed.set(thing.id, { thing, to: { x: to.x, z: to.z }, at: -1 });
  }
  /** Somebody has just set this down. A canoe on the sand came there by itself, at the end of a ride, and lies there already. */
  begin(thing: Thing, from: Spot) { const how = thing.kind === 'canoe' && !thing.state.afloat ? undefined : LANDINGS[thing.kind]; if (how && far(thing, from) < TIMES.near) this.list.set(thing.id, { thing, how, at: -1, down: false }); }
  frame(now: number) { this.now = now; for (const [id, one] of this.list) { if (one.at < 0) one.at = now; if (now - one.at > TIMES.falls + TIMES.settles) this.list.delete(id); }
    for (const [id, one] of this.packed) { if (one.at < 0) one.at = now; if (now - one.at > PACKS.ms) { this.packed.delete(id); this.changed = true; } }
  }
  clear() { this.list.clear(); if (this.packed.size) { this.packed.clear(); this.changed = true; } }
  /** Those that have met the ground since this was last asked. */
  *met(): Iterable<{ thing: Thing; how: Landing }> { for (const one of this.list.values()) if (!one.down && one.at >= 0 && this.now - one.at >= TIMES.falls) { one.down = true; yield one; } }
  /** Moves the place of a thing to where it is shown just now. */
  apply(place: THREE.Matrix4, id: number): THREE.Matrix4 {
    const packed = this.packed.get(id);
    if (packed) {
      const k = Math.min(1, (this.now - packed.at) / PACKS.ms), goes = k * k, { elements: e } = place, { thing, to } = packed;
      e[12]! += (to.x - thing.x) * goes; e[13]! += PACKS.arms * goes + PACKS.hop * Math.sin(k * Math.PI); e[14]! += (to.z - thing.z) * goes;
      // It gathers itself first and is small by the time it is in their arms.
      return place.scale(SIZE.setScalar(Math.max(0.01, 1 + 0.08 * Math.sin(Math.min(1, k * 3) * Math.PI) - goes)));
    }
    const one = this.list.get(id);
    if (!one) return place;
    const t = this.now - one.at, k = (t - TIMES.falls) / TIMES.settles;
    if (k < 0) { place.elements[13]! += one.how.high * (1 - (t / TIMES.falls) ** 2); return place; }
    // Down, a little past its own height, and back.
    const gives = one.how.gives * Math.sin(k * Math.PI * 1.5) * (1 - k);
    return place.scale(SIZE.set(1, 1 - gives, 1));
  }
}
const SIZE = new THREE.Vector3(), all = new WeakMap<Game, Landings>();
export function landingsOf(game: Game): Landings {
  let one = all.get(game);
  if (!one) all.set(game, one = new Landings());
  return one;
}
