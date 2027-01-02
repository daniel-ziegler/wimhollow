// When the blade of a wide swing touches whoever stands where, so that a big swing hits one enemy after the other instead of all at once.
// The server goes by it for blows that are decided as they land (`charges` in WEAPONS), and every screen for all swings from side to side. Stabs and blows from above have none, and hit all at once.
import type { WeaponName } from './combat';

/** Whether swings hit one by one. ?test=feel can switch it. then: for how long each enemy after the first holds the blade, as a part of what the first does, and last: the same for the last one, which ends the swing with a small accent. most: how long all after the first together may, in milliseconds. Enemies are drawn 130 ms behind, so with more the last would flinch before the blade is there.
 * near: whoever dashes away after the first hit still hits those that the blade would have come to within so many milliseconds. */
export const ONE_BY_ONE = { on: true, then: 0.15, last: 0.35, most: 40, near: 60 };

type Spot = readonly [ms: number, way: number];
/** Where the blade is at a few moments: milliseconds from `contact`, and which way it points, in radians from the way of the blow and counted on over whole turns. ends: 2 for a staff, whose other end hits too. stretch: times this long, which the sliders of ?test=feel change. */
export interface BladeWay { readonly spots: readonly Spot[]; readonly ends: 1 | 2; stretch: number }
const sweeps = (...spots: Spot[]): BladeWay => ({ spots, ends: 1, stretch: 1 });

/** For each blow of the combo. They were measured on the drawn tip (`comboOf` in client/view/features/combat.ts), so measure again when a swing goes another way. */
export const BLADE_WAYS: { readonly [W in WeaponName]?: readonly (BladeWay | null)[] } = {
  thorn_sword: [
    sweeps([-42, -2.00], [-32, -1.74], [-22, -1.21], [-12, -0.54], [-2, 0.15], [8, 0.78], [18, 1.32], [28, 1.68], [38, 1.86]),
    sweeps([-48, 2.31], [-36, 2.03], [-24, 1.43], [-12, 0.53], [0, -0.37], [12, -1.15], [24, -1.69], [36, -1.99], [48, -2.17]),
    null,
  ],
  moonsliver: [
    null,
    sweeps([-52, 2.03], [-42, 1.79], [-32, 1.17], [-22, 0.32], [-12, -0.52], [-2, -1.23], [8, -1.72], [18, -1.98], [28, -2.13]),
    sweeps([-56, -2.31], [-46, -2.04], [-36, -1.54], [-28, -0.97], [-18, -0.16], [-8, 0.59], [2, 1.19], [10, 1.51], [20, 1.73]),
    sweeps([-54, 2.17], [-44, 1.89], [-36, 1.47], [-26, 0.67], [-18, -0.03], [-8, -0.82], [0, -1.34], [10, -1.76], [18, -1.90]),
    null,
  ],
  nightglass_halberd: [
    null,
    sweeps([-60, -2.43], [-48, -2.25], [-36, -1.84], [-24, -1.27], [-12, -0.64], [0, -0.02], [12, 0.55], [24, 1.05], [36, 1.45], [48, 1.66], [60, 1.73], [72, 1.78]),
    sweeps([-60, 2.44], [-48, 2.33], [-36, 1.94], [-24, 1.34], [-12, 0.67], [0, 0.01], [12, -0.61], [24, -1.15], [36, -1.58], [48, -1.81], [60, -1.88], [72, -1.93]),
    null, null, null,
  ],
  harvest_sickle: [
    sweeps([-44, -2.21], [-30, -1.85], [-14, -0.94], [0, 0.02], [16, 0.98], [30, 1.54], [44, 1.84], [60, 2.10], [74, 2.34]),
    sweeps([-62, 2.32], [-42, 1.94], [-22, 1.11], [-2, -0.04], [18, -1.07], [36, -1.75], [56, -2.18], [76, -2.50], [96, -2.73]),
    sweeps([-60, -2.36], [-46, -2.12], [-32, -1.71], [-18, -1.09], [-4, -0.36], [8, 0.25], [22, 0.88], [36, 1.37], [50, 1.64]),
    sweeps([-73, 2.00], [-52, 1.34], [-32, 0.27], [-11, -1.12], [9, -2.52], [30, -3.92], [50, -5.03], [71, -5.86], [91, -6.30]),
    sweeps([-112, 6.09], [-87, 5.52], [-61, 4.68], [-36, 3.56], [-10, 2.25], [15, 1.04], [40, 0.04], [66, -0.59], [91, -0.93]),
  ],
  greatsword: [
    sweeps([-58, -1.77], [-44, -1.53], [-32, -1.15], [-18, -0.57], [-4, 0.03], [8, 0.52], [22, 1.01], [34, 1.34], [48, 1.55]),
    sweeps([-58, 1.69], [-44, 1.47], [-32, 1.09], [-18, 0.51], [-6, -0.01], [8, -0.58], [20, -1.01], [34, -1.38], [46, -1.55]),
    sweeps([-68, -2.65], [-60, -2.56], [-44, -2.11], [-32, -1.61], [-16, -0.86], [0, -0.12], [16, 0.56], [28, 1.03], [44, 1.56], [60, 1.97], [76, 2.21], [92, 2.34]),
  ],
  frostfang: [
    sweeps([-46, 2.04], [-32, 1.73], [-20, 1.26], [-6, 0.59], [8, -0.13], [20, -0.72], [34, -1.31], [46, -1.68], [60, -1.90]),
    sweeps([-50, -2.03], [-36, -1.75], [-22, -1.24], [-10, -0.69], [4, 0.00], [18, 0.68], [32, 1.27], [44, 1.66], [58, 1.90]),
    sweeps([-54, 2.51], [-40, 2.14], [-26, 1.38], [-14, 0.62], [0, -0.25], [14, -1.02], [28, -1.63], [40, -1.99], [54, -2.11]),
    null,
  ],
  storm_staff: [
    sweeps([-55, 1.51], [-41, 1.28], [-27, 0.92], [-11, 0.34], [3, -0.29], [17, -0.94], [31, -1.46], [45, -1.79], [59, -1.94]),
    sweeps([-60, -2.05], [-46, -1.74], [-30, -1.21], [-16, -0.65], [0, 0.01], [14, 0.56], [30, 1.06], [44, 1.33], [60, 1.48]),
    sweeps([-61, 1.50], [-43, 1.19], [-27, 0.75], [-11, 0.21], [5, -0.35], [21, -0.84], [37, -1.22], [53, -1.45], [69, -1.56]),
    sweeps([-90, -1.88], [-70, -1.71], [-50, -1.39], [-30, -0.84], [-10, -0.08], [10, 0.71], [20, 1.02], [40, 1.37], [60, 1.47]),
    sweeps([-120, -4.18], [-100, -3.97], [-80, -3.56], [-60, -2.94], [-40, -2.15], [-20, -1.27], [0, -0.34], [30, 1.03], [60, 1.95]),
  ],
  bellringer: [
    sweeps([-116, -2.64], [-94, -2.40], [-72, -2.03], [-52, -1.56], [-30, -0.91], [-8, -0.10], [14, 0.82], [34, 1.61], [56, 1.90]),
    sweeps([-108, 2.80], [-86, 2.51], [-64, 2.05], [-42, 1.37], [-18, 0.36], [4, -0.69], [26, -1.63], [48, -2.07], [70, -2.25]),
    null,
  ],
  nightglass_shield: [
    sweeps([-58, -1.74], [-48, -1.48], [-38, -1.14], [-28, -0.73], [-18, -0.29], [-8, 0.15], [2, 0.56], [12, 0.89], [22, 1.13], [42, 1.36]),
    sweeps([-60, 1.28], [-50, 1.17], [-40, 0.94], [-30, 0.58], [-20, 0.14], [-10, -0.31], [0, -0.75], [10, -1.14], [20, -1.46], [30, -1.69], [40, -1.84]),
    null,
    null,
    null,
  ],
  silver_shield: [
    sweeps([-81, -1.93], [-70, -1.76], [-57, -1.29], [-46, -0.78], [-33, -0.13], [-22, 0.38], [-11, 0.81], [2, 1.19], [13, 1.36]),
    sweeps([-88, 1.51], [-75, 1.29], [-62, 0.82], [-48, 0.20], [-35, -0.42], [-22, -0.99], [-9, -1.46], [4, -1.76], [18, -1.89]),
    sweeps([-81, -1.93], [-70, -1.76], [-57, -1.29], [-46, -0.78], [-33, -0.13], [-22, 0.38], [-11, 0.81], [2, 1.19], [13, 1.36]),
    sweeps([-88, 1.51], [-75, 1.29], [-62, 0.82], [-48, 0.20], [-35, -0.42], [-22, -0.99], [-9, -1.46], [4, -1.76], [18, -1.89]),
    null,
  ],
};
/** The way of this blow, or null if it hits all at once. */
export const bladeOf = (weapon: WeaponName, move: number, /** It comes from the other side, see turned.ts. */ turned = false): BladeWay | null => { const way = (ONE_BY_ONE.on && BLADE_WAYS[weapon]?.[move]) || null; return way && turned ? mirrored(way) : way; };
const others = new WeakMap<BladeWay, BladeWay>();
function mirrored(way: BladeWay): BladeWay {
  let other = others.get(way);
  if (!other) others.set(way, other = { spots: way.spots.map(([ms, at]) => [ms, -at] as const), ends: way.ends, get stretch() { return way.stretch; }, set stretch(much) { way.stretch = much; } });
  return other;
}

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
