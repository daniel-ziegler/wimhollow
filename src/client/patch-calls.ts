// When the way to the Patchwork glows: a goal of yours needs it, or a level brought a pocket. It ends once you have opened the Patchwork, by the button or by its key.
// How it looks is in ui/patch-calls.css, and ui/features/bag.ts asks this in every frame.
import { goalsLeft, type Goal } from './goals';
import type { Game } from './game';
import { newPocket } from './new-pocket';
import { canSew } from './sewing';
import { kept } from './ui/pane';

const NOTE = 'patchwork-found', EVERY = 250;
/** A goal has to be gone this long before the same one calls again. For a moment after joining, not all goals are known. */
const FORGETS = 5000;
/** Everything that is done in the Patchwork: goals that name it, and connecting a patch to the pendant. */
const needsIt = (goal: Goal) => goal.id === 'energy' || Object.values(goal.names ?? {}).includes('patchwork');

export class PatchCalls {
  /** The goals for which you have opened it already. It outlives a reload. */
  private readonly found = new Set(kept.read<string[]>(NOTE) ?? []);
  private readonly gone = new Map<string, number>();
  private asked = -Infinity;
  private calls = false;

  constructor(private readonly game: Game) {}

  /** Whether it calls you now. shows: whether you are looking at the Patchwork. */
  frame(now: number, shows: boolean): boolean {
    // Opening it counts at once, however soon it is closed again.
    if (now - this.asked < EVERY && !(shows && this.calls)) return this.calls;
    this.asked = now;
    const { game, found, gone } = this, left = goalsLeft(game), before = found.size;
    if (!canSew(game)) return this.calls = false;
    const wants = left.filter(needsIt).map(goal => goal.id ?? goal.step ?? goal.text);
    if (shows) for (const id of wants) found.add(id);
    let forgot = false;
    // Without any goal the server may not have told them yet.
    if (left.length) for (const id of found) {
      if (wants.includes(id)) gone.delete(id);
      else if (!gone.has(id)) gone.set(id, now);
      else if (now - gone.get(id)! > FORGETS) { found.delete(id); gone.delete(id); forgot = true; }
    }
    if (forgot || found.size !== before) kept.write(NOTE, [...found]);
    return this.calls = !shows && (newPocket.waits || wants.some(id => !found.has(id)));
  }
}
