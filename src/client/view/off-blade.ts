// Where something leaves that a patch throws with a blow, such as a Fireball or knives: from the blade, straight to where it was aimed, and at full speed from its first picture on.
// The server throws it along with the blow (rules/features/flung.ts), and is a little ahead of what people see. So it waits unseen until the drawn blow lands.
import * as THREE from 'three';
import { kindOf } from '../../rules/features/kinds';
import { moveIn } from '../../rules/features/combat';
import { wrap } from '../../rules/features/imps';
import { fightOf, msOf } from '../fight';
import type { Game } from '../game';
import { flight, type Flight, type Spot } from '../flight';
import { onBlade, tipOf } from './people';

/** late: how long after a blow something still belongs to it, in milliseconds. waits: the longest that it waits for one. aside: how far to the side of its way it may leave the blade, in radians. near and far: how far from the person that is, in tiles. room: how much of that is kept free before an enemy, and before: before where it was aimed, so that its flight shows even right in front of one. */
const OFF = { late: 420, waits: 220, aside: 0.6, near: 0.5, far: 1.9, room: 0.35, before: 0.7 } as const;
/** How high it flies once it is on its way, in tiles. */
const HIGH = 0.72;
const tip = new THREE.Vector3();

/** Whether what was thrown at `since` still waits for the blow that people see. */
export function waitsForBlow(game: Game, who: number, since: number, now: number): boolean {
  const swing = fightOf(game).swings.get(who); if (now - since > OFF.waits || !swing || !game.people.get(who)?.pose) return false;
  const after = msOf(swing, now) - moveIn(swing.weapon, swing.move).contact; return after < 0 && after > -OFF.waits;
}
/** Its whole way. Without a blow that goes there, as after a dash, it comes from the person. way: where it was thrown. Null once they are gone. */
export function leaves(game: Game, who: number, to: { x: number; z: number }, way: number, speed: number, now: number, high = HIGH): Flight | null {
  const person = game.people.get(who), swing = fightOf(game).swings.get(who); if (!person) return null;
  const { x, z } = person.shown, at = swing && person.pose && person.holds === swing.weapon && swing.weapon !== 'bloom_staff' && !swing.weapon.endsWith('_bow') ? onBlade(person.shown, person.pose, tipOf(swing.weapon), tip) : null;
  const after = swing ? msOf(swing, now) - moveIn(swing.weapon, swing.move).contact : -1, off = at && after >= 0 && after <= OFF.late && Math.abs(wrap(swing!.dir - way)) < 1.2 ? at : null;
  const turn = off ? way + Math.max(-OFF.aside, Math.min(OFF.aside, wrap(Math.atan2(off.x - x, off.z - z) - way))) : way;
  const far = Math.max(OFF.near, Math.min(off ? Math.min(OFF.far, Math.hypot(off.x - x, off.z - z)) : OFF.near, roomTo(game, x, z, turn) - OFF.room, Math.hypot(to.x - x, to.z - z) - OFF.before));
  return flight({ x: x + Math.sin(turn) * far, y: off ? Math.min(1, Math.max(0.5, off.y)) : high, z: z + Math.cos(turn) * far }, { x: to.x, y: high, z: to.z }, way, speed, now);
}
export type { Flight, Spot };
/** How far it is to the skin of the first enemy that way. */
function roomTo(game: Game, x: number, z: number, dir: number): number {
  let room = Infinity;
  for (const i of fightOf(game).imps.values()) { const on = (i.x - x) * Math.sin(dir) + (i.z - z) * Math.cos(dir), wide = kindOf(i).radius; if (i.hp > 0 && on > 0 && Math.hypot(i.x - x, i.z - z) ** 2 - on * on < wide * wide) room = Math.min(room, on - wide); }
  return room;
}
