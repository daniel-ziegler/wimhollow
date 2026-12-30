// How fast enemies turn. Whoever dashes through one just before it strikes is behind it then: that blow goes the wrong way, and it isn't all the way around for the next one either.
// The three giants have a limit of their own. Those that shoot from far away are left out, because nobody gets behind them so easily.
import type { ImpKind } from './index';
import type { Imp, ImpState } from '../imps';

/** Radians per second (3.1 is half a turn). free: while it runs around. attack: from when it winds up until its last blow. starts: it only begins an attack once it looks at someone this closely, in radians, so it turns around first. tower: `attack` for the Totterstack, which turns only for a moment before each slam (STACK.turns). on: 0 is the way from before. */
export const TURNING = { on: 1, free: 9, attack: 7, tower: 14, starts: 0.6 };
const TURNERS: ReadonlySet<ImpKind> = new Set(['imp', 'cub', 'thistlurk', 'whirl', 'fleecer', 'moletain', 'totter', 'clockmane', 'huffball', 'prismhorn']);
/** It winds up in these. */
const AIMS: ReadonlySet<ImpState> = new Set(['wind', 'peek', 'snarl', 'crouch', 'bounce', 'emerge']);
const RUNS: ReadonlySet<ImpState> = new Set(['idle', 'chase', 'lurk', 'gather', 'tired']);

const TAU = Math.PI * 2, wrap = (a: number) => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI;
export const turnsSlowly = (imp: { readonly kind: ImpKind }) => TURNING.on > 0 && TURNERS.has(imp.kind);
/** Whether it still has to turn around before it may begin to attack. */
export const looksAway = (imp: Imp, at: { x: number; z: number }) => turnsSlowly(imp) && Math.abs(wrap(Math.atan2(at.x - imp.x, at.z - imp.z) - imp.facing)) > TURNING.starts;

/** Call it after an enemy has thought. was: the way it looked and aimed before. comes: it wants to attack and turns to its target first. */
export function holdTurn(imp: Imp, was: { facing: number; dir: number }, seconds: number, target: { x: number; z: number } | null, comes: boolean) {
  if (!turnsSlowly(imp)) return;
  const aims = AIMS.has(imp.state);
  if (!aims && !RUNS.has(imp.state)) return;
  const wants = comes && target ? Math.atan2(target.x - imp.x, target.z - imp.z) : aims && imp.dir !== was.dir ? imp.dir : imp.facing, off = wrap(wants - was.facing), most = (aims ? imp.kind === 'totter' ? TURNING.tower : TURNING.attack : TURNING.free) * seconds;
  imp.facing = was.facing + Math.max(-most, Math.min(most, off));
  if (aims && imp.dir !== was.dir) imp.dir = imp.facing;
  // It goes where it looks, and nobody runs backwards.
  if (aims && Math.abs(off) > most) { const speed = Math.hypot(imp.vx, imp.vz); imp.vx = Math.sin(imp.facing) * speed; imp.vz = Math.cos(imp.facing) * speed; }
  else if (imp.state === 'chase' && target && Math.abs(wrap(Math.atan2(target.x - imp.x, target.z - imp.z) - imp.facing)) > 1.2) { imp.vx *= 0.7; imp.vz *= 0.7; }
}
