// Hunting grounds: for every kind of enemy one place with many homes of it close together, where people walk a round and find the first home full again.
// Tobias asked for them, so that a rare drop can be hunted, and best in a group. dens.ts settles them, and "npm run balance:farm" measures how well each kind can be hunted.
import { CLIMB_FREE, CLIMB_HOMES, type ClimbId } from '../climb';
import { insideOf, livesIn, type Country } from '../countries';
import { far } from '../numbers';
import type { ItemId } from '../items';
import type { ImpKind } from './kinds';
import { DREAD } from './kinds/dread';
import { isFrom, rankOf, type TierId } from './kinds/ranks';

type Spot = { readonly x: number; readonly z: number };
export interface Hunt {
  /** How many live in a home there: how often one, two, three and so on. Without it, as REGIONS in wide-map.ts says. */
  readonly group?: readonly number[];
  /** Who lives together there, in the order they come, in place of the crews in camps.ts. Every home has more of the kind that people come for than other camps have, and every second one is a pack of only that kind. */
  readonly crews?: readonly (readonly ImpKind[])[];
  /** So many of the homes are strongholds, far apart from each other and the first one in the middle. */
  readonly big?: Big;
}
/** A stronghold: a camp for three or four people, with a tall sign. One or two people meet only the first of them, and weaker ones (kinds/for-few.ts), and the prize is worth coming back for with friends. Tobias wanted those in place of more health for each further person, so that bringing friends always helps. */
export interface Big {
  readonly homes: number;
  /** Who lives there, by how dangerous it is: from the last of these whose `from` it has. The leader first, and always the same ones. */
  readonly camps: readonly { readonly from: number; readonly who: readonly (readonly [ImpKind, TierId])[] }[];
}
/** Below this danger (tier-spread.ts) a stronghold is like the other homes there, so that nobody new is surprised by one. */
export const RAISES = 0.2;
export const STRONGHOLD = {
  /** What everyone who helped gets once the last of them falls, besides what each enemy drops, once a night. Where a Champion leads them it is `champion`. It was three Violet silk everywhere, far too much for the first hours: Tobias found even one from the Seamantis too much. */
  prize: ['blue_silk', 'blue_silk'] as readonly ItemId[], champion: ['violet_silk'] as readonly ItemId[],
  /** This part of the usual chance that an enemy there has silk (silk.ts), because the prize is silk. */
  silk: 0.25,
  /** And so many times the usual chance for rarer things (rarer.ts), for the same reason as the prize. */
  rare: 3,
  /** Where they have the scary Elites (kinds/dread.ts), which is only in the lab's trials, only so many of them, the leader first, are above a Veteran. In `npm run balance:gains` groups win against all of them too, but fall about twice as often for hardly more silk. */
  scary: 2,
};
/** What a stronghold with these enemies gives. */
export const prizeOf = (who: Big['camps'][number]['who']): readonly ItemId[] => (who[0]![1] === 'champion' ? STRONGHOLD.champion : STRONGHOLD.prize);
/** Who is in a stronghold of this danger, or null if it is a usual home. */
export function strongholdAt(big: Big, danger: number): Big['camps'][number]['who'] | null {
  const who = danger >= RAISES ? big.camps.findLast(c => danger >= c.from)?.who ?? null : null;
  if (!who || !DREAD.on || !DREAD.below) return who;
  let left = STRONGHOLD.scary;
  return who.map(one => (!isFrom('elite', rankOf(one[1])) || left-- > 0 ? one : [one[0], 'veteran'] as const));
}
/** A beaten pack of one kind is full again there after this long, in milliseconds, and any other after DENS.back. Camps and strongholds come back each night (`isCamp` in dens.ts). About as long as somebody alone takes for a round. Several people are faster, so they never wait long, and with DENS.back they beat hardly more than one person did. */
export const HUNT_BACK = 60_000;

/** From this danger on they are led by a Champion: about when the second of the three bosses is beaten. */
const LATER = 0.25;

/** The areas with one kind of enemy (REGIONS). Not the Imp Camp, which is where new players meet their first camps. */
export const HUNTS: { readonly [region: string]: Hunt } = {
  down: { big: { homes: 2, camps: [{ from: 0, who: [['cub', 'master'], ['cub', 'elite'], ['imp', 'veteran'], ['cub', 'veteran'], ['imp', 'veteran'], ['cub', 'veteran']] }, { from: LATER, who: [['cub', 'champion'], ['cub', 'master'], ['imp', 'master'], ['cub', 'elite'], ['cub', 'elite'], ['imp', 'elite'], ['cub', 'veteran']] }] } },
  down2: { big: { homes: 2, camps: [{ from: 0, who: [['thistlurk', 'master'], ['thistlurk', 'elite'], ['imp', 'veteran'], ['thistlurk', 'veteran'], ['imp', 'veteran'], ['thistlurk', 'veteran']] }, { from: LATER, who: [['thistlurk', 'champion'], ['thistlurk', 'master'], ['imp', 'master'], ['thistlurk', 'elite'], ['imp', 'elite'], ['thistlurk', 'elite']] }] } },
  caps: { big: { homes: 1, camps: [{ from: 0, who: [['totter', 'master'], ['imp', 'elite'], ['totter', 'veteran'], ['imp', 'veteran'], ['imp', 'veteran']] }, { from: LATER, who: [['totter', 'champion'], ['imp', 'master'], ['totter', 'veteran'], ['imp', 'elite'], ['imp', 'veteran']] }] } },
  spin: { big: { homes: 1, camps: [{ from: 0, who: [['whirl', 'master'], ['imp', 'elite'], ['whirl', 'veteran'], ['imp', 'veteran'], ['imp', 'veteran']] }, { from: LATER, who: [['whirl', 'champion'], ['imp', 'master'], ['whirl', 'elite'], ['imp', 'elite'], ['imp', 'elite'], ['whirl', 'veteran']] }] } },
  // The only place with many Snare imps. They lead their homes, because only a leader gets to the ranks that drop rare things often.
  camp2: { group: [0, 1, 3], crews: [['netter', 'imp', 'imp'], ['imp', 'imp', 'mender']], big: { homes: 2, camps: [{ from: 0, who: [['imp', 'master'], ['netter', 'elite'], ['imp', 'veteran'], ['imp', 'veteran'], ['netter', 'veteran'], ['imp', 'veteran']] }, { from: LATER, who: [['imp', 'champion'], ['netter', 'master'], ['imp', 'master'], ['imp', 'elite'], ['imp', 'elite'], ['netter', 'elite'], ['imp', 'veteran']] }] } },
  honey: { group: [0, 1, 1], crews: [['hive', 'imp', 'hive'], ['hive', 'cub', 'hive']], big: { homes: 1, camps: [{ from: 0, who: [['hive', 'master'], ['cub', 'elite'], ['imp', 'veteran'], ['hive', 'veteran'], ['imp', 'veteran']] }, { from: LATER, who: [['hive', 'champion'], ['cub', 'master'], ['imp', 'elite'], ['hive', 'elite'], ['imp', 'veteran']] }] } },
  // One by itself is for whoever comes alone, and two with a helper for a group. It is another one each time.
  bells: { group: [1, 1, 1], crews: [['bellstilt', 'imp', 'bellstilt'], ['bellstilt', 'whirl', 'bellstilt']], big: { homes: 1, camps: [{ from: 0, who: [['bellstilt', 'elite'], ['imp', 'elite'], ['whirl', 'veteran'], ['imp', 'veteran']] }, { from: LATER, who: [['bellstilt', 'master'], ['imp', 'elite'], ['whirl', 'elite'], ['imp', 'elite'], ['imp', 'veteran']] }] } },
};

/** Around a stronghold there is room to fight, in tiles: other homes there would only add to the crowd. */
export const BIG_ROOM = 9.5;
/** Which of these spots are for the strongholds: the one closest to the middle, and then always the one that is furthest from those before it. */
export function bigOf(spots: readonly Spot[], middle: Spot, many: number): Set<Spot> {
  const big = new Set<Spot>(), alone = (at: Spot) => (big.size ? Math.min(...[...big].map(o => far(o, at))) : -far(at, middle));
  while (big.size < Math.min(many, spots.length)) big.add(spots.filter(s => !big.has(s)).reduce((a, b) => (alone(b) > alone(a) ? b : a)));
  return big;
}

/** On the larger mountain, where no area belongs to one kind. */
export interface Peak extends Hunt, Spot { readonly kind: ImpKind; readonly area: ClimbId; readonly homes: number }
/** The stronghold in the larches stands where people of level 5 first come by, and with a Champion no group of them won there. From this danger on, about when the Tollstorm is beaten, it has one. */
const TOLD = 0.55;
/** From one home to the next there, in tiles. It was 11, and then most fights with Blarebells brought the next home too, because their blasts reach further than that: computer players lost half of them alone and as two. */
const APART = 18;
export const PEAKS: readonly Peak[] = [
  { kind: 'oompaw', area: 'larch', x: -161, z: 23, homes: 7, group: [1, 1, 1], crews: [['oompaw', 'imp', 'oompaw'], ['oompaw', 'moletain', 'oompaw']], big: { homes: 1, camps: [{ from: 0, who: [['oompaw', 'master'], ['moletain', 'veteran'], ['imp', 'veteran'], ['imp', 'veteran']] }, { from: TOLD, who: [['oompaw', 'champion'], ['moletain', 'elite'], ['imp', 'elite'], ['imp', 'veteran']] }] } },
  { kind: 'moletain', area: 'crystal', x: 22, z: -278, homes: 7, group: [1, 1, 1], crews: [['moletain', 'imp', 'moletain'], ['moletain', 'oompaw', 'moletain']], big: { homes: 1, camps: [{ from: 0, who: [['moletain', 'champion'], ['oompaw', 'elite'], ['imp', 'elite'], ['imp', 'veteran']] }] } },
  { kind: 'fleecer', area: 'firs', x: -225, z: -81, homes: 7, group: [1, 1, 1], crews: [['fleecer', 'imp', 'fleecer']], big: { homes: 1, camps: [{ from: 0, who: [['fleecer', 'champion'], ['imp', 'elite'], ['fleecer', 'elite'], ['imp', 'veteran']] }] } },
];
export interface UpHome { readonly at: Spot; readonly kind: ImpKind; readonly hunt?: Peak; readonly big?: Big }
/** Every home up there: those of the hunting grounds, on the good spots closest to their middles, and all others that aren't too close to one. A hunting ground lies in the homeland of its kind, where there is one. */
export function homesUp(isGood: (at: Spot) => boolean, countries: readonly Country[] = []): UpHome[] {
  const up = countries.filter(c => c.up), homesOf = (c: Country) => livesIn(c).map(([x, z]) => ({ x, z })).filter(isGood);
  const hunts = PEAKS.flatMap(hunt => {
    const own = up.find(c => c.kind === hunt.kind && c.id !== 'band');
    let here: Spot[] = own ? homesOf(own) : [];
    if (!own) for (const at of [...CLIMB_HOMES.filter(h => h.area === hunt.area).map(h => h.at), ...CLIMB_FREE.get(hunt.area) ?? []].sort((a, b) => far(a, hunt) - far(b, hunt))) if (here.length < hunt.homes && here.every(o => far(o, at) >= APART) && isGood(at)) here.push(at);
    const [x, z] = own?.ground[0] ?? [hunt.x, hunt.z], big = bigOf(here, { x, z }, hunt.big?.homes ?? 0);
    return here.map((at): UpHome => ({ at, kind: hunt.kind, hunt, ...(big.has(at) && { big: hunt.big! }) }));
  });
  // The Blarebells by the first bridge have no stronghold, because everybody comes through there early.
  const band = up.filter(c => c.id === 'band').flatMap(c => homesOf(c).map((at): UpHome => ({ at, kind: c.kind })));
  const all: UpHome[] = [...hunts, ...band];
  for (const home of CLIMB_HOMES) if (all.every(h => far(h.at, home.at) >= APART) && !up.some(c => insideOf(c, home.at.x, home.at.z) > 0) && isGood(home.at)) all.push(home);
  return all;
}
