// Where your home is for the Homeward Button, and choosing it on the big map. ui/features/map.ts shows the map and hears the taps, ui/features/homeward.ts asks the rules, and the shop that sells the button begins it.
import type { Spot } from '../rules/spots';

/** first: for nothing. moves: you have one and pay for another. button: you pressed the Homeward Button and have none yet, so you can also go where it takes you without one. */
export type Why = 'first' | 'moves' | 'button';
export const HOME = {
  /** Where it is, or null before you have chosen it. */
  at: null as Spot | null,
  /** You have built a home once, so the old spirit sells you the button. Set by ui/features/houses.ts. */
  built: false,
  /** While you choose: why, and the place that the rules found good, which waits for your yes. */
  picking: null as { why: Why; at: Spot | null } | null,
  /** You are on your way there, so nothing is offered to you. */
  going: false,
  /** Opens the map to choose on it. Set by ui/features/homeward.ts, as are the next three. */
  begin: (_: Why): void => {},
  /** You tapped on this place of the map. */
  tries: (_: Spot): void => {},
  /** The map closed, whether you chose or not. */
  over: (): void => {},
  /** You have just got the button, so it flies to its place once you are done, also if you chose nothing. */
  isNew: false,
  /** Lights up the button beside the bar, because it has just landed there. */
  shines: (): void => {},
  /** Opens or closes the big map. at: a place to point at, with its name and a line from you to it. Set by ui/features/map.ts. */
  map: (_: boolean): void => {},
  /** The shops that sell the button draw themselves again, and go on once you are done. ui/features/trader.ts and weapon-maps.ts add theirs. */
  heard: [] as (() => void)[], ended: [] as (() => void)[],
};
