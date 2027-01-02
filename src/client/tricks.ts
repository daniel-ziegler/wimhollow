// What this browser knows of Shadow on trial (rules/element-tricks.ts), and where everyone's shadow stands.
import { GLOOM } from '../rules/element-tricks';
import { cloneBlow } from '../rules/features/bosses/clones';
import { isWeapon, moveIn, WEAPONS } from '../rules/features/combat';
import { clamp, smooth } from '../rules/numbers';
import { kindOf } from '../rules/features/kinds';
import type { Now } from '../rules/features/tricks';
import { fightOf, msOf, type Fight } from './fight';
import type { Game } from './game';
import { soloOf } from './view/features/combat';

/** drawn: how much of the shadow on the ground it has drawn up into itself for a big blow, from 0 to 1. */
interface One { x: number; z: number; since: number; drawn: number; /** How far it stands from where the rules have it around its target, as an angle, so that it never covers you. */ off: number }
/** From so many stacks on it grows for a big blow, which does so many times the harm of the first one. least, more: how much larger it gets, with few stacks and with many on top. stays: how long after it lands, and goes how fast it is itself again, in milliseconds. */
const GROWS = { from: 4, full: 20, harm: 1.4, least: 0.38, more: 0.8, out: 0.55, stays: 200, goes: 110 } as const;
/** It never stands in front of you on the screen: so far to the side it keeps for each time its size, and at least so far away. Otherwise it goes to the nearest of these places around its target. */
const CLEAR = { aside: 0.62, near: 0.95, tries: [0, 0.5, -0.5, 1, -1, 1.5, -1.5, 2, -2] } as const;
const covers = (me: { x: number; z: number }, x: number, z: number, size: number) => { const dx = Math.abs(x - me.x), dz = z - me.z; return Math.hypot(dx, dz) < CLEAR.near * size || (dz > 0 && dz < 2.4 * size && dx < CLEAR.aside * size); };
export interface Tricks { now: Now; ones: Map<number, One>; before: number; /** Your last Radiance light: how much Glow was in it, and on how many. */ light: { glow: number; touched: number; at: number } | null; /** When a Radiance light last reached each person. */ readonly reached: Map<number, number> }
const known = new WeakMap<Game, Tricks>();
export const NOTHING: Now = { t: 'now', shadows: [], gifts: [], fires: { all: 0, full: 0 } };
export const tricksOf = (game: Game): Tricks => known.get(game) ?? known.set(game, { now: NOTHING, ones: new Map(), before: 0, light: null, reached: new Map() }).get(game)!;

/** Where somebody's target is as it is drawn, and how wide it is. */
export function targetOf(game: Game, { at, x, z }: Now['shadows'][number]): { x: number; z: number; wide: number } {
  const fight = fightOf(game), imp = at[0] ? fight.imps.get(at[0]) : undefined, boss = at[0] ? null : fight.boss;
  return imp ? { x: imp.x, z: imp.z, wide: kindOf(imp).target } : boss ? { x: boss.x, z: boss.z, wide: boss.radius } : { x, z, wide: 0.5 };
}
/** All of them as echoes.ts draws shadows that stand by themselves. Each does what its owner did a moment ago. */
export function standing(game: Game, now: number): Fight['shades'] {
  const fight = fightOf(game), mine = tricksOf(game), { ones } = mine, out: Fight['shades'] = [], past = Math.min(100, now - mine.before); mine.before = now;
  for (const s of mine.now.shadows) {
    const owner = game.people.get(s.by); if (!owner) continue;
    const at = targetOf(game, s), swing = fight.swings.get(s.by), weapon = owner.holds && isWeapon(owner.holds) ? owner.holds : null, own = swing && swing.weapon === weapon && swing.move < WEAPONS[weapon].moves.length ? swing : null;
    // A new one comes out of its owner.
    let one = ones.get(s.by); if (!one) ones.set(s.by, one = { x: owner.shown.x, z: owner.shown.z, since: now, drawn: 0, off: 0 });
    const ms = own ? msOf(own, now - GLOOM.late) : -1, all = weapon ? WEAPONS[weapon].moves : [], big = !!own && s.many >= GROWS.from && all[own.move]!.damage >= all[0]!.damage * GROWS.harm, falls = big ? soloOf(weapon!, own.move).contact : 0;
    if (big && ms >= 0 && ms < falls + GROWS.stays) one.drawn = Math.max(one.drawn, smooth(clamp(ms / falls))); else one.drawn *= Math.exp(-past / GROWS.goes);
    const strong = clamp((s.many - GROWS.from) / (GROWS.full - GROWS.from)) ** 0.6, size = Math.min(1.85, 0.8 + 0.19 * Math.sqrt(s.many)) * (1 + (GROWS.least + GROWS.more * strong) * one.drawn), away = at.wide + 0.95 + GROWS.out * one.drawn, place = (off: number) => ({ x: at.x + Math.sin(s.base + off) * away, z: at.z + Math.cos(s.base + off) * away }), clear = (off: number) => { const p = place(off); return !covers(game.position, p.x, p.z, size); };
    if (!clear(one.off)) one.off = CLEAR.tries.find(clear) ?? one.off;
    const goal = place(one.off);
    const ease = 1 - Math.exp(-past / 55), moves = Math.hypot(goal.x - one.x, goal.z - one.z) > 0.6; one.x += (goal.x - one.x) * ease; one.z += (goal.z - one.z) * ease;
    let t = -1;
    if (own && weapon && ms >= 0 && ms < moveIn(weapon, own.move).time) { const { contact } = soloOf(weapon, own.move), { lands } = cloneBlow(weapon, own.move); t = ms < contact ? lands * (ms / contact) ** (1 / 1.6) : lands + (ms - contact) / 1000 * 1.2; }
    out.push({ id: 5_000_000 + s.by, of: s.by, x: one.x, z: one.z, facing: Math.atan2(at.x - one.x, at.z - one.z), age: (now - one.since) / 1000 * 3, swing: t, hurt: 9, health: 1, full: 1, weapon, move: own?.move ?? 0, runs: false, dashes: moves, size });
  }
  for (const by of ones.keys()) if (!mine.now.shadows.some(s => s.by === by)) ones.delete(by);
  return out;
}
/** Your own shadow: where it is drawn, and how many stacks are on its target. */
export function myShadow(game: Game): { x: number; many: number } | null {
  const mine = tricksOf(game), s = mine.now.shadows.find(o => o.by === game.you); return s ? { x: mine.ones.get(s.by)?.x ?? s.x, many: s.many } : null;
}
