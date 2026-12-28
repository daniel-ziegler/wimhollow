// What a knife or an arrow that sticks in an enemy holds on to: the part of the figure that carries its body. Going along with that part, it goes along with
// everything the drawing adds to where the enemy is: the push of a blow, leaning, hopping, turning and trembling.
import * as THREE from 'three';
import type { Game } from '../../game';
import { fightOf } from '../../fight';

/** at: the middle of the body, as the part itself counts. wide, long: how far the body reaches from there to the side and to the front, in tiles. */
export interface Core { readonly on: THREE.Object3D; readonly at: readonly [number, number, number]; readonly wide: number; readonly long?: number }
interface Cores { foe(id: number): Core | null; readonly bosses: (() => Core | null)[] }

const all = new WeakMap<Game, Cores>();
/** Whoever draws the enemies fills this in. Read it after they are in their pose, so stand behind them in the list of features. */
export const coresOf = (game: Game): Cores => { let cores = all.get(game); if (!cores) all.set(game, cores = { foe: () => null, bosses: [] }); return cores; };
export const bossCore = (game: Game): Core | null => { for (const of of coresOf(game).bosses) { const core = of(); if (core) return core; } return null; };

const UP = new THREE.Vector3(0, 1, 0), FRONT = new THREE.Vector3(0, 0, 1);
/** Where that part is in this picture, as `group` counts, because each feature's group is lifted by itself on the mountain. turned: which way it faces, seen from above. */
function placeOf({ on, at }: Core, group: THREE.Object3D) {
  on.updateWorldMatrix(true, false); group.updateWorldMatrix(true, false);
  const place = group.matrixWorld.clone().invert().multiply(on.matrixWorld), turn = new THREE.Quaternion();
  place.decompose(new THREE.Vector3(), turn, new THREE.Vector3());
  const front = FRONT.clone().applyQuaternion(turn);
  return { middle: new THREE.Vector3(...at).applyMatrix4(place), turn, turned: Math.atan2(front.x, front.z) };
}

/** The middle of a body in each picture, wherever it hops, leans or is thrown, and how far toward the camera something has to be to show in front of it. Without an id it is the boss that stands there. Whoever is gone stays where they were last, and null is a place with nobody. */
export function middleOf(game: Game, group: THREE.Object3D, id: number, x: number, z: number): { at: () => { x: number; y: number; z: number }; front: number } | null {
  const { boss, imps } = fightOf(game), isBoss = !id && !!boss && Math.hypot(boss.x - x, boss.z - z) < boss.radius + 1;
  if (!id && !isBoss) return null;
  const find = () => (isBoss ? bossCore(game) : coresOf(game).foe(id)), first = find(), seen = imps.get(id);
  let last = { x: seen?.x ?? x, y: isBoss ? 0.8 : 0.45, z: seen?.z ?? z };
  return { front: (first?.wide ?? 0.4) * 1.4 + 0.3, at: () => { const core = find(); if (core) { const { x, y, z } = placeOf(core, group).middle; last = { x, y, z }; } return last; } };
}

/** Something that sticks in an enemy. It went in along `dir`, and `dips` tells how steeply. From then on it keeps its place in the body. */
export class Stuck {
  private own: { way: THREE.Vector3; aside: THREE.Vector3 } | null = null;
  /** aside: how far it passes the middle of the body, to the right and up, so that several don't cover each other. */
  constructor(private readonly dir: number, private readonly dips: number, private readonly aside: readonly [right: number, up: number] = [0, 0]) {}
  /** The point in the body that it aims at, which way it points, and how far the body reaches on the side where it went in. */
  in(core: Core, group: THREE.Object3D): { at: THREE.Vector3; way: THREE.Vector3; wide: number } {
    const { middle, turn, turned } = placeOf(core, group);
    if (!this.own) {
      const dir = this.dir - turned, [right, up] = this.aside;
      this.own = { way: new THREE.Vector3(Math.sin(dir), this.dips, Math.cos(dir)).normalize(), aside: new THREE.Vector3(right, 0, 0).applyAxisAngle(UP, dir).setY(up) };
    }
    return { at: middle.add(this.own.aside.clone().applyQuaternion(turn)), way: this.own.way.clone().applyQuaternion(turn), wide: 1 / Math.hypot(this.own.way.x / core.wide, this.own.way.z / (core.long ?? core.wide)) };
  }
}
