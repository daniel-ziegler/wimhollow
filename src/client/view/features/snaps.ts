// How an enemy's body goes along with a small hit in passing: it draws back, snaps forward and is back at once. nicks.ts says when, and combat.ts moves the figure.
import { NICKS } from '../../../rules/features/kinds/dread';
import { clamp, out3, smooth } from '../../../rules/numbers';

/** By the enemy's number: since when, which way, and whether it shoots. */
export const snaps = new Map<number, { at: number; dir: number; shot: boolean }>();
/** So many tiles forward, and how far it leans that way, in radians. */
const BACK = { far: -0.17, lean: -0.16 }, OUT = { far: 0.5, lean: 0.34 }, KICK = { far: -0.24, lean: -0.2 }, STRIKES = 75, RETURNS = 260;
export function snapOf(id: number, now: number): { dir: number; far: number; lean: number } | null {
  const snap = snaps.get(id);
  if (!snap) return null;
  const t = now - snap.at, draws = NICKS.draws - STRIKES;
  if (t > NICKS.draws + RETURNS) { snaps.delete(id); return null; }
  const to = snap.shot ? KICK : OUT, from = snap.shot ? { far: 0.08, lean: 0.12 } : BACK, back = smooth(clamp(t / draws)), out = t < draws ? 0 : out3((t - draws) / STRIKES), home = 1 - smooth(clamp((t - NICKS.draws) / RETURNS));
  const mixed = (a: number, b: number) => (a * back * (1 - out) + b * out) * home;
  return { dir: snap.dir, far: mixed(from.far, to.far), lean: mixed(from.lean, to.lean) };
}
