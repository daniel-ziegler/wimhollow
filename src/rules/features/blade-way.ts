// When the blade of a wide swing touches whoever stands where, so that a big swing hits one enemy after the other instead of all at once.
// The server goes by it for blows that are decided as they land (`charges` in WEAPONS), and every screen for all swings from side to side. Stabs and blows from above have none, and hit all at once.
import type { WeaponName } from './combat';

/** Whether swings hit one by one. ?test=feel can switch it. then: for how long each enemy after the first holds the blade, as a part of what the first does, and most: how long all of those together may, in milliseconds. Enemies are drawn 130 ms behind, so with more the last would flinch before the blade is there. */
export const ONE_BY_ONE = { on: false, then: 0.15, most: 40 };

type Spot = readonly [ms: number, way: number];
/** Where the blade is at a few moments: milliseconds from `contact`, and which way it points, in radians from the way of the blow and counted on over whole turns. ends: 2 for a staff, whose other end hits too. stretch: times this long, which the sliders of ?test=feel change. */
export interface BladeWay { readonly spots: readonly Spot[]; readonly ends: 1 | 2; stretch: number }
const sweeps = (...spots: Spot[]): BladeWay => ({ spots, ends: 1, stretch: 1 }), both = (...spots: Spot[]): BladeWay => ({ spots, ends: 2, stretch: 1 });

/** For each blow of the combo. They were measured on the drawn tip (`comboOf` in client/view/features/combat.ts), so measure again when a swing goes another way. */
export const BLADE_WAYS: { readonly [W in WeaponName]?: readonly (BladeWay | null)[] } = {
  thorn_sword: [
    sweeps([-47, -2.27], [-36, -1.98], [-26, -1.51], [-15, -0.83], [-5, -0.23], [6, 0.36], [16, 0.90], [27, 1.45], [37, 1.76]),
    sweeps([-46, 2.25], [-35, 1.94], [-25, 1.42], [-14, 0.67], [-4, 0.02], [7, -0.59], [17, -1.13], [28, -1.65], [38, -1.93]),
    null,
  ],
  moonsliver: [
    null,
    sweeps([-58, 2.02], [-49, 1.66], [-39, 1.20], [-30, 0.53], [-21, -0.01], [-12, -0.66], [-2, -1.24], [7, -1.61], [16, -1.93]),
    sweeps([-60, -2.29], [-51, -1.93], [-41, -1.51], [-32, -0.87], [-23, -0.34], [-14, 0.30], [-4, 0.88], [5, 1.27], [14, 1.62]),
    sweeps([-58, 2.03], [-49, 1.66], [-39, 1.20], [-30, 0.53], [-21, -0.01], [-12, -0.66], [-2, -1.23], [7, -1.60], [16, -1.90]),
    null,
  ],
  harvest_sickle: [
    sweeps([-45, -2.31], [-34, -1.96], [-24, -1.50], [-13, -0.95], [-2, -0.25], [8, 0.32], [19, 0.84], [29, 1.36], [40, 1.66]),
    sweeps([-57, 2.08], [-42, 1.78], [-27, 1.21], [-13, 0.60], [2, -0.01], [17, -0.68], [32, -1.21], [46, -1.70], [61, -1.99]),
    sweeps([-60, -2.32], [-45, -1.98], [-29, -1.52], [-14, -0.90], [1, -0.32], [16, 0.32], [32, 0.90], [47, 1.32], [62, 1.65]),
    sweeps([-75, 2.09], [-56, 1.56], [-37, 0.68], [-19, -0.57], [0, -1.83], [19, -3.08], [38, -4.36], [56, -5.29], [75, -5.93]),
    sweeps([-101, -0.50], [-81, -0.91], [-60, -1.60], [-40, -2.48], [-20, -3.47], [0, -4.58], [21, -5.51], [41, -6.27], [61, -6.78]),
  ],
  greatsword: [
    sweeps([-70, -1.90], [-54, -1.63], [-39, -1.25], [-23, -0.72], [-8, -0.15], [8, 0.40], [23, 0.84], [39, 1.26], [54, 1.54]),
    sweeps([-69, 1.79], [-54, 1.55], [-38, 1.12], [-23, 0.65], [-8, 0.08], [7, -0.47], [23, -0.91], [38, -1.31], [53, -1.55]),
    sweeps([-128, -1.95], [-98, -1.41], [-68, -0.50], [-38, 0.65], [-8, 1.92], [22, 3.21], [52, 4.39], [82, 5.35], [112, 5.98]),
  ],
  frostfang: [
    sweeps([-68, 1.68], [-49, 1.46], [-30, 1.03], [-12, 0.52], [7, -0.04], [26, -0.68], [45, -1.21], [63, -1.67], [82, -1.90]),
    sweeps([-68, -1.74], [-49, -1.46], [-30, -1.05], [-12, -0.48], [7, 0.07], [26, 0.63], [45, 1.22], [63, 1.64], [82, 1.90]),
    sweeps([-75, 2.28], [-59, 2.04], [-43, 1.55], [-27, 0.90], [-11, 0.21], [5, -0.46], [21, -1.08], [37, -1.61], [53, -2.00]),
    null,
  ],
  storm_staff: [
    sweeps([-70, -1.73], [-54, -1.33], [-37, -0.96], [-21, -0.58], [-5, -0.20], [11, 0.16], [28, 0.50], [44, 0.82], [60, 1.11]),
    both([-38, -1.37], [-16, -0.34], [6, 0.29], [28, 0.69], [50, 0.92], [72, 1.04], [94, 1.11], [116, 1.19], [138, 1.32]),
    both([-31, -1.57], [-18, -0.83], [-5, -0.23], [8, 0.09], [21, 0.32], [34, 0.43], [47, 0.52], [60, 0.58], [73, 0.62]),
    both([-36, 1.77], [-19, 2.47], [-2, 3.24], [14, 3.68], [31, 3.94], [48, 4.08], [65, 4.14], [81, 4.16], [98, 4.17]),
    sweeps([-125, -2.09], [-90, -1.42], [-55, -0.41], [-20, 0.93], [15, 2.32], [50, 3.77], [85, 5.05], [120, 6.24], [155, 7.14]),
  ],
  bellringer: [
    sweeps([-180, -2.82], [-152, -2.78], [-124, -2.62], [-96, -2.32], [-67, -1.86], [-39, -1.23], [-11, -0.43], [17, 0.53], [45, 1.61]),
    sweeps([-180, 2.97], [-152, 2.96], [-124, 2.82], [-96, 2.52], [-67, 2.04], [-39, 1.31], [-11, 0.32], [17, -0.79], [45, -1.88]),
    null,
  ],
};
/** The way of this blow, or null if it hits all at once. */
export const bladeOf = (weapon: WeaponName, move: number): BladeWay | null => (ONE_BY_ONE.on && BLADE_WAYS[weapon]?.[move]) || null;

const TURN = Math.PI * 2;
/** When the blade first touches whoever stands this way from the blow, in milliseconds from `contact` and below 0 before it. Whoever it doesn't quite get to is hit where it came closest. */
export function touches({ spots, ends, stretch }: BladeWay, way: number): number {
  const every = TURN / ends;
  let near = Infinity, closest = 0;
  for (let i = 0; i < spots.length; i++) {
    const [ms, at] = spots[i]!, off = Math.abs(way - at - Math.round((way - at) / every) * every);
    if (off < near - 1e-9) { near = off; closest = ms; }
    const next = spots[i + 1];
    if (!next) break;
    const to = next[1], low = Math.min(at, to), there = way + Math.ceil((low - way) / every - 1e-9) * every;
    if (there > Math.max(at, to) + 1e-9) continue;
    // Going back, it comes to the higher of two such places first.
    const first = to < at ? there + Math.floor((at - there) / every + 1e-9) * every : there;
    return (ms + (next[0] - ms) * (to === at ? 0 : (first - at) / (to - at))) * stretch;
  }
  return closest * stretch;
}
/** Between which moments it can touch anyone that is up to `arc` to either side. */
export function sweepTime(blade: BladeWay, arc: number): { from: number; to: number } {
  let from = Infinity, to = -Infinity;
  for (let i = -12; i <= 12; i++) { const at = touches(blade, arc * i / 12); from = Math.min(from, at); to = Math.max(to, at); }
  return { from, to };
}
