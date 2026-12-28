// When the blade of a wide swing touches whoever stands where, so that a big swing hits one enemy after the other instead of all at once.
// The server goes by it for blows that are decided as they land (`charges` in WEAPONS), and every screen for all swings from side to side. Stabs and blows from above have none, and hit all at once.
import type { WeaponName } from './combat';

/** Whether swings hit one by one. ?test=feel can switch it. then: for how long each enemy after the first holds the blade, as a part of what the first does, and last: the same for the last one, which ends the swing with a small accent. most: how long all after the first together may, in milliseconds. Enemies are drawn 130 ms behind, so with more the last would flinch before the blade is there.
 * near: whoever dashes away after the first hit still hits those that the blade would have come to within so many milliseconds. */
export const ONE_BY_ONE = { on: true, then: 0.15, last: 0.35, most: 40, near: 60 };

type Spot = readonly [ms: number, way: number];
/** Where the blade is at a few moments: milliseconds from `contact`, and which way it points, in radians from the way of the blow and counted on over whole turns. ends: 2 for a staff, whose other end hits too. stretch: times this long, which the sliders of ?test=feel change. */
export interface BladeWay { readonly spots: readonly Spot[]; readonly ends: 1 | 2; stretch: number }
const sweeps = (...spots: Spot[]): BladeWay => ({ spots, ends: 1, stretch: 1 }), both = (...spots: Spot[]): BladeWay => ({ spots, ends: 2, stretch: 1 });

/** For each blow of the combo. They were measured on the drawn tip (`comboOf` in client/view/features/combat.ts), so measure again when a swing goes another way. */
export const BLADE_WAYS: { readonly [W in WeaponName]?: readonly (BladeWay | null)[] } = {
  thorn_sword: [
    sweeps([-47, -2.01], [-28, -1.34], [-9, -0.28], [10, 0.74], [30, 1.55], [49, 1.93], [68, 2.19], [87, 2.45], [106, 2.70]),
    sweeps([-84, 2.67], [-66, 2.43], [-48, 2.13], [-30, 1.46], [-12, 0.36], [6, -0.72], [24, -1.53], [42, -1.97], [60, -2.23]),
    null,
  ],
  moonsliver: [
    null,
    sweeps([-63, 1.97], [-50, 1.61], [-37, 0.85], [-24, -0.02], [-11, -0.82], [2, -1.47], [15, -1.89], [28, -2.12], [41, -2.31]),
    sweeps([-90, -2.63], [-68, -2.26], [-47, -1.55], [-25, -0.23], [-3, 0.99], [18, 1.67], [40, 2.05], [61, 2.43], [83, 2.79]),
    sweeps([-95, 2.78], [-81, 2.46], [-67, 2.15], [-53, 1.75], [-39, 0.99], [-25, 0.04], [-11, -0.82], [3, -1.50], [17, -1.87]),
    null,
  ],
  harvest_sickle: [
    sweeps([-50, -2.14], [-32, -1.67], [-13, -0.70], [5, 0.29], [24, 1.16], [42, 1.69], [60, 2.03], [79, 2.37], [97, 2.64]),
    sweeps([-102, 2.73], [-77, 2.30], [-51, 1.89], [-26, 1.05], [-1, -0.05], [24, -1.04], [50, -1.81], [75, -2.25], [100, -2.58]),
    sweeps([-95, -2.61], [-74, -2.35], [-53, -2.00], [-33, -1.44], [-12, -0.63], [9, 0.19], [30, 0.91], [50, 1.43], [71, 1.71]),
    sweeps([-73, 2.00], [-52, 1.34], [-32, 0.27], [-11, -1.12], [9, -2.52], [30, -3.92], [50, -5.03], [71, -5.86], [91, -6.30]),
    sweeps([-112, 6.09], [-87, 5.52], [-61, 4.68], [-36, 3.56], [-10, 2.25], [15, 1.04], [40, 0.04], [66, -0.59], [91, -0.93]),
  ],
  greatsword: [
    sweeps([-76, -1.80], [-58, -1.60], [-41, -1.19], [-23, -0.60], [-6, -0.00], [12, 0.58], [29, 1.05], [47, 1.43], [64, 1.60]),
    sweeps([-69, 1.69], [-53, 1.44], [-38, 1.03], [-22, 0.50], [-7, -0.03], [9, -0.56], [24, -0.99], [40, -1.35], [55, -1.55]),
    sweeps([-126, -1.91], [-94, -1.29], [-63, -0.31], [-31, 0.96], [0, 2.29], [32, 3.64], [63, 4.79], [95, 5.68], [126, 6.16]),
  ],
  frostfang: [
    sweeps([-65, 1.66], [-47, 1.41], [-29, 0.97], [-11, 0.43], [8, -0.19], [26, -0.77], [44, -1.27], [62, -1.66], [80, -1.88]),
    sweeps([-68, -1.68], [-49, -1.42], [-31, -0.99], [-12, -0.43], [7, 0.17], [25, 0.73], [44, 1.27], [62, 1.66], [81, 1.90]),
    sweeps([-71, 2.14], [-55, 1.83], [-38, 1.23], [-22, 0.56], [-6, -0.12], [10, -0.76], [27, -1.35], [43, -1.79], [59, -2.07]),
    null,
  ],
  storm_staff: [
    sweeps([-82, -1.84], [-65, -1.56], [-48, -1.13], [-31, -0.70], [-14, -0.31], [3, 0.04], [20, 0.33], [37, 0.53], [54, 0.65]),
    sweeps([-63, -4.06], [-52, -3.69], [-42, -2.96], [-31, -1.86], [-21, -1.11], [-10, -0.46], [0, 0.08], [11, 0.61], [21, 0.93]),
    both([-87, -2.81], [-74, -2.68], [-60, -2.44], [-47, -2.06], [-33, -1.51], [-20, -0.94], [-7, -0.35], [7, 0.26], [20, 0.57]),
    both([-110, -1.62], [-85, -1.43], [-61, -1.23], [-36, -0.87], [-12, -0.19], [13, 0.62], [37, 0.90], [62, 1.13], [86, 1.34]),
    sweeps([-136, -3.87], [-112, -3.65], [-88, -3.28], [-65, -2.73], [-41, -1.95], [-17, -1.03], [7, -0.05], [30, 0.76], [54, 1.16]),
  ],
  bellringer: [
    sweeps([-137, -2.64], [-110, -2.39], [-83, -1.99], [-56, -1.43], [-29, -0.72], [-3, 0.10], [24, 1.04], [51, 1.77], [78, 2.00]),
    sweeps([-130, 2.78], [-106, 2.54], [-81, 2.13], [-57, 1.58], [-33, 0.83], [-9, -0.07], [16, -1.02], [40, -1.81], [64, -2.13]),
    null,
  ],
  acorn_shield: [
    sweeps([-76, -1.96], [-64, -1.72], [-52, -1.24], [-41, -0.71], [-29, -0.13], [-17, 0.41], [-5, 0.87], [6, 1.17], [18, 1.37]),
    sweeps([-86, 1.52], [-73, 1.35], [-60, 0.93], [-48, 0.40], [-35, -0.20], [-22, -0.78], [-9, -1.28], [3, -1.62], [16, -1.84]),
    null,
  ],
  silver_shield: [
    sweeps([-81, -1.96], [-69, -1.72], [-57, -1.24], [-46, -0.71], [-34, -0.13], [-22, 0.41], [-10, 0.87], [1, 1.17], [13, 1.37]),
    sweeps([-90, 1.51], [-77, 1.33], [-64, 0.89], [-52, 0.35], [-39, -0.25], [-26, -0.82], [-13, -1.31], [-1, -1.65], [12, -1.86]),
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
