// How an enemy's body goes along with a small hit in passing: it draws back, turns a little toward whoever it hits, and strikes. It only ever leans the way it faces: tipped toward somebody beside it, a cat that runs around people flopped onto its side.
// It stays small and soft, because strong enemies do it about once a second. The claws in the air show whom it goes for. nicks.ts says when, and combat.ts moves the figure.
import { NICKS } from '../../../rules/features/kinds/dread';
import { clamp, out3, smooth } from '../../../rules/numbers';

/** By the enemy's number: since when, which way, and whether it shoots. */
export const snaps = new Map<number, { at: number; dir: number; shot: boolean }>();
/** So many tiles forward, how far it leans that way, and how far it turns toward somebody right beside it, in radians. */
const BACK = { far: -0.07, lean: -0.1, turn: 0.2 }, OUT = { far: 0.22, lean: 0.2, turn: 0.5 }, KICK = { far: -0.12, lean: -0.12, turn: 0.3 }, STRIKES = 110, RETURNS = 380;
export function snapOf(id: number, now: number, facing: number): { dir: number; far: number; lean: number; turn: number } | null {
  const snap = snaps.get(id);
  if (!snap) return null;
  const t = now - snap.at, draws = NICKS.draws - STRIKES;
  if (t > NICKS.draws + RETURNS) { snaps.delete(id); return null; }
  const to = snap.shot ? KICK : OUT, from = snap.shot ? { far: 0.05, lean: 0.08, turn: 0.2 } : BACK, back = smooth(clamp(t / draws)), out = t < draws ? 0 : out3(clamp((t - draws) / STRIKES)), home = 1 - smooth(clamp((t - NICKS.draws) / RETURNS));
  const mixed = (a: number, b: number) => (a * back * (1 - out) + b * out) * home;
  return { dir: snap.dir, far: mixed(from.far, to.far), lean: mixed(from.lean, to.lean) * Math.max(0, Math.cos(snap.dir - facing)), turn: mixed(from.turn, to.turn) * Math.sin(snap.dir - facing) };
}
