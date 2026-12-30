// How the moment after a new level looks. The game has `today`. The other two are only on /?test=craft, for people to compare.
// cloth: your patchwork opens above the shrine, small, and its new pocket is sewn on right there. Then it goes into the bag.
// light: the light goes from you into your bag, where a sign waits until you open the patchwork. The pocket is yours to place, as today.
import { kept } from './ui/pane';

export type LevelLook = 'today' | 'cloth' | 'light';
export const LEVEL_LOOK: { is: LevelLook } = { is: 'today' };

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
