// Where something sets off that a patch throws as a blow lands, such as a Fireball or knives: from the blade, and along with its swing.
// A patch answers a moment after the blow (CHAIN.step in rules/patchwork.ts), and by then the blade has long stopped. So the server says at the blow what will come (`soon`), and it comes off the blade right then and is already on its way, slowly, until it is thrown. From where it leaves the blade it goes in a straight line to the enemy, because Tobias found every bend in it odd.
import * as THREE from 'three';
import { kindOf } from '../../rules/features/kinds';
import { moveIn } from '../../rules/features/combat';
import { wrap } from '../../rules/features/imps';
import { clamp } from '../../rules/numbers';
import { fightOf, msOf } from '../fight';
import type { Game } from '../game';
import { acrossOf } from '../makings/ways';
import { onBlade, tipOf } from './people';

/** late: how long after a blow something still belongs to it, in milliseconds. front: up to how far to the side the blade itself counts as in front, in radians. before: how far to the side of the front it leaves the blade otherwise. creeps: the part of its way to the enemy, or to a spot in front, that it goes before it is thrown. grown: the part of its wait in which it grows from a spark to its size. */
const OFF = { late: 420, front: 0.7, before: 0.5, creeps: 0.15, grown: 0.75 } as const;
/** For how long it waits for the throw beyond the time that the server gave, in milliseconds. Then nothing came of it. */
const GIVES_UP = 160;
interface Spot { x: number; y: number; z: number }
/** Something that has come off the blade and isn't thrown yet. */
export interface Loose { who: number; at: number; ms: number; dir: number; far: number; high: number; /** Where on the arc it left the blade, in radians from the front, and which way that went: 0 for a stab or a blow from above, where it stays on the tip. */ from: number; goes: number }
const tip = new THREE.Vector3();
const tipNow = (game: Game, who: number) => { const p = game.people.get(who), s = fightOf(game).swings.get(who); return p?.pose && s ? onBlade(p.shown, p.pose, tipOf(s.weapon), tip) : null; };

/** The server is ahead of what people see. This says whether the blow that set something off is still to be seen, so that nothing comes off a blade that is drawn back. */
export function stillSwings(game: Game, who: number, now: number): boolean {
  const swing = fightOf(game).swings.get(who); if (!swing || !game.people.get(who)?.pose) return false;
  const after = msOf(swing, now) - moveIn(swing.weapon, swing.move).contact; return after < 0 && after > -200;
}
/** Null where no blow is going on that way, as after a dash. Then it comes from the person. dir: where it flies. */
export function offBlade(game: Game, who: number, dir: number | null, ms: number, now: number): Loose | null {
  const person = game.people.get(who), swing = fightOf(game).swings.get(who); if (!person?.pose || !swing || person.holds !== swing.weapon || swing.weapon === 'bloom_staff' || swing.weapon.endsWith('_bow')) return null;
  const after = msOf(swing, now) - moveIn(swing.weapon, swing.move).contact, to = dir ?? swing.dir;
  if (after < 0 || after > OFF.late || Math.abs(wrap(swing.dir - to)) > 1.2) return null;
  const { x, z } = person.shown, at = tipNow(game, who)!, far = Math.min(1.9, Math.max(0.6, Math.hypot(at.x - x, at.z - z))), goes = acrossOf(swing.weapon, swing.move) ?? 0, side = wrap(Math.atan2(at.x - x, at.z - z) - to);
  return { who, at: now, ms: Math.max(1, ms), dir: to, far, high: Math.min(1, Math.max(0.5, at.y)), from: goes ? (Math.abs(side) < OFF.front ? side : -goes * OFF.before) : 0, goes };
}
/** Where it is now. lean: how far beside the others it is, in radians, for several at once. */
export function looseAt(game: Game, one: Loose, now: number, lean = 0): Spot | null {
  const person = game.people.get(one.who); if (!person) return null;
  const q = clamp((now - one.at) / one.ms), { x, z } = person.shown, at = one.goes ? null : tipNow(game, one.who);
  if (at && Math.abs(wrap(Math.atan2(at.x - x, at.z - z) - one.dir)) < OFF.front) return { x: at.x, y: Math.max(0.45, at.y), z: at.z };
  const turn = one.dir + lean + one.from, far = Math.min(one.far, roomTo(game, x, z, turn)), room = Math.max(far, Math.min(4, roomTo(game, x, z, one.dir + lean))), on = OFF.creeps * q;
  return { x: x + Math.sin(turn) * far * (1 - on) + Math.sin(one.dir + lean) * room * on, y: one.high + (0.72 - one.high) * on, z: z + Math.cos(turn) * far * (1 - on) + Math.cos(one.dir + lean) * room * on };
}
/** How large it has grown, from 0 to 1. */
export const grownIn = (one: Loose, now: number) => clamp((now - one.at) / (one.ms * OFF.grown));
export const givesUp = (one: Loose, now: number) => now - one.at > one.ms + GIVES_UP;
/** How far it is to the skin of the first enemy that way, so that nothing sets off inside somebody. */
export function roomTo(game: Game, x: number, z: number, dir: number): number {
  let room = Infinity;
  for (const i of fightOf(game).imps.values()) { const on = (i.x - x) * Math.sin(dir) + (i.z - z) * Math.cos(dir), wide = kindOf(i).radius; if (i.hp > 0 && on > 0 && Math.hypot(i.x - x, i.z - z) ** 2 - on * on < wide * wide) room = Math.min(room, on - wide); }
  return Math.max(0.5, room);
}
