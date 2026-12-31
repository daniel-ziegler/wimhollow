// How the weight of a swing takes people along. Nothing happens while they draw back. As the blade sets off it begins to pull, it pulls hardest as the blow lands, and then it runs out.
// How far each attack goes is `pull` in WEAPONS (combat.ts). When and which way is here, for all of them. The browser takes the steps (client/fight.ts), and the server works out from it where a blow is struck.
import type { WeaponName } from './combat';
import { DAGGER_PULLS, DAGGERS } from './dagger-rounds';

/** before: so many milliseconds before the blow lands the pull begins, and after: so long afterwards it has run out. The heavier the weapon, the longer both are.
 * aside: this part of the way goes to the side that the blade goes, and is above 0 for a blade that comes from their right. */
export interface PullShape { before: number; after: number; aside: number }
const pulls = (before: number, after: number, aside = 0): PullShape => ({ before, after, aside });

/** For each blow of the combo. */
export const PULL_SHAPES: { readonly [W in WeaponName]?: readonly PullShape[] } = {
  fists: [pulls(45, 90), pulls(45, 90), pulls(60, 130)],
  thorn_sword: [pulls(50, 110, 0.25), pulls(50, 110, -0.25), pulls(60, 130)],
  greatsword: [pulls(80, 170, 0.3), pulls(80, 170, -0.3), pulls(110, 230, 0.15)],
  harvest_sickle: [pulls(50, 110, 0.25), pulls(55, 100, -0.25), pulls(55, 120, 0.25), pulls(75, 90, -0.15), pulls(90, 180, -0.15)],
  acorn_maul: [pulls(70, 120), pulls(70, 120)],
  moonsliver: [pulls(50, 130), pulls(55, 90, -0.25), pulls(55, 90, 0.25), pulls(55, 90, -0.25), pulls(60, 180)],
  get nightglass_daggers() { return DAGGER_PULLS[DAGGERS.round]; },
  frostfang: [pulls(100, 170, -0.3), pulls(100, 170, 0.3), pulls(95, 210, -0.3), pulls(80, 150)],
  nightglass_halberd: [pulls(50, 90), pulls(100, 170, 0.2), pulls(100, 170, -0.2), pulls(70, 130), pulls(40, 60), pulls(80, 150)],
  bellringer: [pulls(150, 260, 0.35), pulls(150, 260, -0.35), pulls(130, 170)],
  acorn_shield: [pulls(80, 150), pulls(80, 150), pulls(110, 190)],
  nightglass_shield: [pulls(60, 110, 0.2), pulls(60, 110, -0.2), pulls(70, 120), pulls(110, 180)],
  silver_shield: [pulls(50, 70, 0.25), pulls(50, 110, -0.25), pulls(50, 70, 0.25), pulls(50, 110, -0.25), pulls(90, 110), pulls(95, 110), pulls(95, 170)],
  edelweiss_spear: [pulls(60, 110), pulls(60, 110), pulls(70, 140), pulls(75, 190)],
  // Only the huge bolt, which throws its owner back as it goes off (`kicks` in WEAPONS).
  emberwood_crossbow: [pulls(0, 1), pulls(0, 1), pulls(0, 1), pulls(0, 1), pulls(0, 1), pulls(1, 190)],
  storm_staff: [pulls(75, 120, 0.25), pulls(80, 130, 0.25), pulls(70, 70), pulls(70, 90, 0.2), pulls(110, 180, 0.2)],
};
const USUAL = pulls(50, 100);
export const pullShape = (weapon: WeaponName, move: number, /** It comes from the other side, see turned.ts. */ turned = false): PullShape => { const shape = PULL_SHAPES[weapon]?.[move] ?? USUAL; return turned ? { ...shape, aside: -shape.aside } : shape; };

/** Which part of the way is behind them, from 0 to 1. since: milliseconds since the blow landed, below 0 before that. */
export function pulled({ before, after }: PullShape, since: number): number {
  const all = before / 2 + after / 3;
  if (since <= -before) return 0;
  if (since >= after) return 1;
  // The speed rises softly to its most, which is where these two meet, and then falls off for longer and longer.
  if (since < 0) { const t = 1 + since / before; return before * (t ** 3 - t ** 4 / 2) / all; }
  return (before / 2 + after * (1 - (1 - since / after) ** 3) / 3) / all;
}
/** So far along x and z for a pull this way: ahead, and to the side with the blade. */
export const pullAlong = (dir: number, far: number, aside: number): [x: number, z: number] => [far * (Math.sin(dir) + aside * Math.cos(dir)), far * (Math.cos(dir) - aside * Math.sin(dir))];
