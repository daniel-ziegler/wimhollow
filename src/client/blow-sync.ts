// When you see that an enemy hit you. The rules decide it as its blow begins, and everyone sees enemies a little later than the rules, so the flash came while the blow was still
// drawn back. With this, an enemy catches up while it draws back, and the flash waits until its blow is there. `/?test=feel&blows=today` shows it as it was.
import type { ImpKind } from '../rules/features/kinds';
import type { SeenImp } from './fight';

/** lead: by how much it catches up, and lands: how long a blow takes to get to you, in milliseconds. near: whose blow it can have been, in tiles. fast: what goes faster than this is leaping, in tiles a second, and has to land where it is drawn. */
export const MEETS = { on: true, lead: 75, lands: 45, near: 7, fast: 3 };
/** Whose blow counts for the rules in the moment in which it begins. Others, such as the Totterstack, count later, when people see it land anyway. */
const AT_ONCE: ReadonlySet<ImpKind> = new Set<ImpKind>(['imp', 'cub', 'thistlurk', 'huffball', 'barkguard', 'fleecer', 'oompaw']);
const CALM: ReadonlySet<string> = new Set(['sprout', 'idle', 'chase', 'hurt', 'dead', 'lurk', 'tired', 'stunned', 'dizzy', 'topple']);
/** How fast it catches up and falls behind again, for each millisecond. */
const GAINS = 0.25;

const leads = new WeakMap<SeenImp, number>();
/** How much later than its place its moves are shown, in milliseconds. */
export function leadOf(imp: SeenImp, elapsedMs: number): number {
  const was = leads.get(imp) ?? 0, last = imp.samples.at(-1), before = imp.samples.at(-2);
  if (!MEETS.on && !was || !last) return 0;
  const leaps = before && last.at > before.at && Math.hypot(last.x - before.x, last.z - before.z) / (last.at - before.at) * 1000 > MEETS.fast;
  const goal = MEETS.on && AT_ONCE.has(imp.kind) && !CALM.has(last.state) && !leaps ? MEETS.lead : 0, by = elapsedMs * GAINS, now = was + Math.max(-by, Math.min(by, goal - was));
  leads.set(imp, now); return now;
}
/** Whose blow it was, if that one isn't seen to have landed yet, and when it is, by the server's clock. */
export function blowOn(imps: Iterable<SeenImp>, at: { x: number; z: number } | undefined): { imp: SeenImp; when: number } | null {
  if (!MEETS.on || !at) return null;
  let found: { imp: SeenImp; when: number } | null = null, far = MEETS.near;
  for (const imp of imps) {
    const last = imp.samples.at(-1); if (!last || !AT_ONCE.has(imp.kind) || CALM.has(last.state)) continue;
    const gap = Math.hypot(last.x - at.x, last.z - at.z); if (gap < far) { far = gap; found = { imp, when: last.since + MEETS.lands }; }
  }
  return found;
}
/** Whether that blow is there now, or the enemy is gone. */
export const isThere = ({ imp, when }: { imp: SeenImp; when: number }) => imp.state === 'dead' || (shownAt.get(imp) ?? Infinity) >= when;
const shownAt = new WeakMap<SeenImp, number>();
/** Its moves are shown as they were at this moment. */
export const showsAt = (imp: SeenImp, when: number) => void shownAt.set(imp, when);
