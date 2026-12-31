// Hit stop: for how long a hit of yours holds your blade and whoever it hit, on your screen alone. One rule for every weapon, and all of its numbers.
// What each hit of a combo is worth next to the others stands in STOP and STOP_OWN in fight.ts. This says how much of it is felt: more for a heavy weapon, and less right after another one.
// Nobody else sees or waits for it, and the server never hears of it. It doesn't slow your attacks either: the time comes off the end of the swing (`lent` in fight.ts).
import type { WeaponName } from '../rules/features/combat';

/** How many times as long as until 31 December 2026, when Tobias asked for about 50% more on average, and more the heavier the weapon. own: a weapon whose own list says it all already. */
export const HEFT = { light: 1.25, middle: 1.5, heavy: 1.8, own: 1 } as const;
export type Heft = keyof typeof HEFT;
/** What isn't here is of middle weight. */
const WEIGHS: { readonly [W in WeaponName]?: Heft } = {
  fists: 'light', harvest_sickle: 'light', nightglass_daggers: 'light', edelweiss_spear: 'light',
  greatsword: 'heavy', frostfang: 'heavy', acorn_maul: 'heavy', bellringer: 'heavy', nightglass_shield: 'heavy',
  nightglass_halberd: 'own',
};
export const heftOf = (weapon: WeaponName): Heft => WEIGHS[weapon] ?? 'middle';

/** Hits in quick succession: one right after another stop holds only for this part, and so many milliseconds later it holds in full again. Several enemies in one swing go by ONE_BY_ONE in rules/features/blade-way.ts. */
export const IN_A_ROW = { least: 0.35, full: 150 };
/** No hit holds longer than this, in milliseconds, whatever adds up: a heavy finale on a boss would otherwise look as if the game hung. */
export const LONGEST = 120;

/** For trying in ?test=feel, `&stops=before` in the address. before: as until 31 December 2026, without any of the above. most: twice as much as the game has. */
export const STRENGTHS = ['before', 'more', 'most'] as const;
export type Strength = (typeof STRENGTHS)[number];
export const GAME_STRENGTH: Strength = 'more';
export const hitStop: { strength: Strength } = { strength: GAME_STRENGTH };
export const isStrength = (text: string | null): text is Strength => STRENGTHS.includes(text as Strength);

/** What this weapon's stops are multiplied by. */
export function weightOf(weapon: WeaponName): number {
  const heft = heftOf(weapon);
  return hitStop.strength === 'before' ? 1 : HEFT[heft] * (hitStop.strength === 'most' && heft !== 'own' ? 2 : 1);
}
/** Which part of a stop is felt so many milliseconds after the last one ended, 0 while that still goes on. */
export const freshness = (since: number) => (hitStop.strength === 'before' ? 1 : IN_A_ROW.least + (1 - IN_A_ROW.least) * Math.max(0, Math.min(1, since / IN_A_ROW.full)));
