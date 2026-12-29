// Hunting grounds: for every kind of enemy one place with many homes of it close together, where people walk a round and find the first home full again.
// Tobias asked for them, so that a rare drop can be hunted, and best in a group. dens.ts settles them, and "npm run balance:farm" measures how well each kind can be hunted.
import { CLIMB_FREE, CLIMB_HOMES, type ClimbId } from '../climb';
import { far } from '../numbers';
import type { ImpKind } from './kinds';
import { TIER_IDS } from './kinds/ranks';

type Spot = { readonly x: number; readonly z: number };
export interface Hunt {
  /** How many live in a home there: how often one, two, three and so on. Without it, as REGIONS in wide-map.ts says. */
  readonly group?: readonly number[];
  /** Who lives together there, in the order they come, in place of the crews in camps.ts. Every home has more of the kind that people come for than other camps have. */
  readonly crews?: readonly (readonly ImpKind[])[];
  /** So many of the homes are big camps, far apart from each other and the first one in the middle. They are for several people: small enemies fall so fast that a group mostly walks and waits, so there it needs more of them, and stronger ones. Somebody alone does as well at the other homes. */
  readonly big?: Big;
}
export interface Big extends Hunt {
  readonly homes: number;
  /** How many ranks everyone in it is above those of a usual home, but no follower above a Veteran and no leader above an Elite. Stronger ones would drop so many rare things that nobody hunted them anywhere else. */
  readonly raise: number;
  /** It fills up again this soon, in place of HUNT_BACK: several people are through one round before that. */
  readonly back: number;
  /** This part of the usual chance (RARE_ODDS in rarer.ts) that an enemy there drops its rarer thing. With so many strong ones in one place it takes about as long as anywhere else. */
  readonly rare: number;
  /** And this part of the usual chance that it has silk (silk.ts). A Veteran always has some elsewhere, and a big camp is full of them. */
  readonly silk: number;
}
export const isBig = (hunt: Hunt | undefined): hunt is Big => !!hunt && 'raise' in hunt;
/** Below this danger (tier-spread.ts) a big camp is like the other homes there, so that nobody new is surprised by one. */
export const RAISES = 0.2;
export const raised = (hunt: Hunt | undefined, ranks: readonly number[], danger: number): number[] =>
  ranks.map((rank, i) => (isBig(hunt) && danger >= RAISES ? Math.max(rank, Math.min(rank + hunt.raise, TIER_IDS.indexOf(i ? 'veteran' : 'elite'))) : rank));
/** A beaten home there is full again after this long, in milliseconds, and any other after DENS.back. About as long as somebody alone takes for a round. Several people are faster, so they never wait long, and with DENS.back they beat hardly more than one person did. */
export const HUNT_BACK = 60_000;

/** The areas with one kind of enemy (REGIONS). Not the Imp Camp, which is where new players meet their first camps. */
export const HUNTS: { readonly [region: string]: Hunt } = {
  down: { big: { homes: 4, raise: 1, back: 35_000, rare: 0.4, silk: 0.4, group: [0, 0, 0, 1, 1] } }, down2: {}, caps: {}, spin: {},
  // The only place with many Snare imps. They lead their homes, because only a leader gets to the ranks that drop rare things often.
  camp2: { group: [0, 1, 3], crews: [['netter', 'imp', 'imp'], ['imp', 'imp', 'imp']], big: { homes: 4, raise: 1, back: 35_000, rare: 0.4, silk: 0.4, group: [0, 0, 0, 0, 1, 1], crews: [['netter', 'imp', 'imp', 'netter', 'imp', 'imp'], ['imp', 'netter', 'imp', 'imp', 'imp', 'imp']] } },
  honey: { group: [0, 1, 1], crews: [['hive', 'imp', 'hive'], ['hive', 'cub', 'hive']] },
  // One by itself is for whoever comes alone, and two with a helper for a group. It is another one each time.
  bells: { group: [1, 1, 1], crews: [['bellstilt', 'imp', 'bellstilt'], ['bellstilt', 'whirl', 'bellstilt']] },
};

/** Around a big camp there is room to fight, in tiles: other homes there would only add to the crowd. */
export const BIG_ROOM = 9.5;
/** Which of these spots are for the big camps: the one closest to the middle, and then always the one that is furthest from those before it. */
export function bigOf(spots: readonly Spot[], middle: Spot, many: number): Set<Spot> {
  const big = new Set<Spot>(), alone = (at: Spot) => (big.size ? Math.min(...[...big].map(o => far(o, at))) : -far(at, middle));
  while (big.size < Math.min(many, spots.length)) big.add(spots.filter(s => !big.has(s)).reduce((a, b) => (alone(b) > alone(a) ? b : a)));
  return big;
}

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
