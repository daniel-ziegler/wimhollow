// What a new level brought, from the light at the shrine until its owner has seen it in the patchwork. The moment itself is in ui/level-up.ts and view/features/levels.ts.
import { onForget } from './firsts';
import { kept } from './ui/pane';

/** Milliseconds after a new level: when the shrine's light leaves it, and when it is in you. */
export const LIGHT = { leaves: 750, there: 1600 } as const;

const NOTE = 'new-pocket';
/** A pocket from a level that its owner hasn't looked at in the patchwork yet. It outlives a reload. */
export const newPocket = {
  waits: kept.read<boolean>(NOTE) === true,
  /** Nothing else may come up before this, in the time of performance.now(). */
  busyUntil: -Infinity,
  /** It is on its way to the bag, which shows nothing new until it is there. */
  flies: false,
  /** Shows the mark at the bag, and takes it away. */
  mark(waits: boolean) { if (newPocket.waits === waits) return; newPocket.waits = waits; kept.write(NOTE, waits); newPocket.changed(); },
  /** The bag draws itself anew (ui/features/bag.ts). */
  changed: (): void => {},
};
onForget(() => { newPocket.waits = newPocket.flies = false; newPocket.changed(); });
