// Hunting grounds: for every kind of enemy one place with many homes of it close together, where people walk a round and find the first home full again.
// Tobias asked for them, so that a rare drop can be hunted, and best in a group. dens.ts settles them, and "npm run balance:farm" measures how well each kind can be hunted.
import { CLIMB_FREE, CLIMB_HOMES, type ClimbId } from '../climb';
import { far } from '../numbers';
import type { ImpKind } from './kinds';

type Spot = { readonly x: number; readonly z: number };
export interface Hunt {
  /** How many live in a home there: how often one, two, three and so on. Without it, as REGIONS in wide-map.ts says. */
  readonly group?: readonly number[];
  /** Who lives together there, in the order they come, in place of the crews in camps.ts. Every home has more of the kind that people come for than other camps have. */
  readonly crews?: readonly (readonly ImpKind[])[];
}
/** A beaten home there is full again after this long, in milliseconds, and any other after DENS.back. About as long as somebody alone takes for a round. Several people are faster, so they never wait long, and with DENS.back they beat hardly more than one person did. */
export const HUNT_BACK = 60_000;

/** The areas with one kind of enemy (REGIONS). Not the Imp Camp, which is where new players meet their first camps. */
export const HUNTS: { readonly [region: string]: Hunt } = {
  down: {}, down2: {}, caps: {}, spin: {},
  // The only place with many Snare imps. They lead their homes, because only a leader gets to the ranks that drop rare things often.
  camp2: { group: [0, 1, 3], crews: [['netter', 'imp', 'imp'], ['imp', 'imp', 'imp']] },
  honey: { group: [0, 1, 1], crews: [['hive', 'imp', 'hive'], ['hive', 'cub', 'hive']] },
  // One by itself is for whoever comes alone, and two with a helper for a group. It is another one each time.
  bells: { group: [1, 1, 1], crews: [['bellstilt', 'imp', 'bellstilt'], ['bellstilt', 'whirl', 'bellstilt']] },
};

/** On the larger mountain, where no area belongs to one kind. */
interface Peak extends Hunt, Spot { readonly kind: ImpKind; readonly area: ClimbId; readonly homes: number }
/** From one home to the next there, in tiles. */
const APART = 11;
const PEAKS: readonly Peak[] = [
  { kind: 'oompaw', area: 'larch', x: -161, z: 23, homes: 7, group: [1, 1, 1], crews: [['oompaw', 'imp', 'oompaw'], ['oompaw', 'moletain', 'oompaw']] },
  { kind: 'moletain', area: 'crystal', x: 22, z: -278, homes: 7, group: [1, 1, 1], crews: [['moletain', 'imp', 'moletain'], ['moletain', 'oompaw', 'moletain']] },
  { kind: 'fleecer', area: 'firs', x: -225, z: -81, homes: 7, group: [1, 1, 1], crews: [['fleecer', 'imp', 'fleecer']] },
];
export interface UpHome { readonly at: Spot; readonly kind: ImpKind; readonly hunt?: Peak }
/** Every home up there: those of the hunting grounds, on the good spots closest to their middles, and all others that aren't too close to one. */
export function homesUp(isGood: (at: Spot) => boolean): UpHome[] {
  const hunts = PEAKS.flatMap(hunt => {
    const here: Spot[] = [];
    for (const at of [...CLIMB_HOMES.filter(h => h.area === hunt.area).map(h => h.at), ...CLIMB_FREE.get(hunt.area) ?? []].sort((a, b) => far(a, hunt) - far(b, hunt))) if (here.length < hunt.homes && here.every(o => far(o, at) >= APART) && isGood(at)) here.push(at);
    return here.map((at): UpHome => ({ at, kind: hunt.kind, hunt }));
  });
  return [...hunts, ...CLIMB_HOMES.filter(({ at }) => hunts.every(h => far(h.at, at) >= APART) && isGood(at))];
}
