// Who lives together in a home (dens.ts). Most homes are camps: a leader of the kind that belongs there, and helpers whose attacks go well with its own.
// The rest are packs of one kind, as before. Only in worlds with gear. How many may attack one person at once is REMADE.most in kinds/remade.ts.
import { kindOf, type ImpKind } from './kinds';
import { TIER_IDS, tierOf } from './kinds/ranks';

export const CAMPS = {
  /** How often a home is a camp, and how far from the start the first ones are, in tiles. */
  share: 0.68, from: 60,
  /** How many live in one: `few` or one more, and another where danger is above `hard` (tier-spread.ts). Never more than `most`. Somebody alone meets fewer and weaker ones (kinds/for-few.ts), and more people than two make no difference. */
  few: 2, hard: 0.4, most: 5,
  /** How far they stand from the middle, in tiles, and how near the others have to be to come along when one of them goes for somebody. */
  beside: 2, calls: 9,
};
/** Small areas that keep to their own kind, as their names say (REGIONS in wide-map.ts). */
const PACKS: readonly string[] = ['down', 'down2', 'spin', 'caps', 'bramble'];

/** Who joins whom, in the order they come, the leader first. A smaller camp has only the first of them. */
type Crews = readonly (readonly ImpKind[])[];
const CREWS: { readonly [K in ImpKind]: { readonly forest?: Crews; readonly hollow?: Crews; readonly mountain?: Crews } } = {
  // A Healer imp takes the place of one imp here and there, and never comes twice in one camp.
  // Honey holds people where the imps slash, and cubs run down whoever backs away from a Thistlurk. Never more than one Snare imp, or its nets are all there is.
  imp: { forest: [['imp', 'hive', 'mender', 'imp', 'imp'], ['imp', 'cub', 'imp', 'imp', 'thistlurk'], ['imp', 'imp', 'netter', 'imp', 'imp']], hollow: [['imp', 'totter', 'mender', 'imp', 'imp'], ['imp', 'imp', 'netter', 'imp', 'totter']] },
  cub: { forest: [['cub', 'imp', 'mender', 'cub', 'imp'], ['cub', 'hive', 'cub', 'thistlurk', 'hive']] },
  thistlurk: { forest: [['thistlurk', 'imp', 'imp', 'cub', 'imp'], ['thistlurk', 'hive', 'cub', 'thistlurk', 'hive']] },
  hive: { forest: [['hive', 'imp', 'imp', 'hive', 'imp'], ['hive', 'cub', 'thistlurk', 'imp', 'hive']] },
  // The tops use the room that a slam or a cloud leaves. More than one of them is hard for somebody alone, so imps come first.
  totter: { forest: [['totter', 'imp', 'imp', 'imp', 'totter']], hollow: [['totter', 'whirl', 'imp', 'imp', 'whirl'], ['totter', 'imp', 'mender', 'imp', 'totter']] },
  whirl: { forest: [['whirl', 'imp', 'whirl', 'imp', 'imp']], hollow: [['whirl', 'imp', 'totter', 'imp', 'whirl'], ['whirl', 'totter', 'imp', 'imp', 'whirl']] },
  bellstilt: { hollow: [['bellstilt', 'whirl', 'imp', 'imp', 'totter'], ['bellstilt', 'imp', 'imp', 'whirl', 'imp']] },
  // The horn blows its blast off the stones and off the Grumpeak, so the two are together in most camps. The imps keep people busy meanwhile.
  oompaw: { mountain: [['oompaw', 'moletain', 'imp', 'imp', 'imp'], ['oompaw', 'moletain', 'imp', 'moletain', 'imp'], ['oompaw', 'imp', 'mender', 'imp', 'imp']] },
  moletain: { mountain: [['moletain', 'oompaw', 'imp', 'imp', 'imp'], ['moletain', 'oompaw', 'imp', 'imp', 'oompaw'], ['moletain', 'imp', 'mender', 'imp', 'imp']] },
  fleecer: { mountain: [['fleecer', 'imp', 'imp', 'fleecer', 'imp'], ['fleecer', 'oompaw', 'imp', 'imp', 'imp']] },
  // It leads nobody.
  netter: {}, mender: {},
  // Rare ones that live alone (rares.ts).
  huffball: {}, prismhorn: {}, barkguard: {},
  // Nor do the supporters, who are only where a camp or the combat lab calls them.
  drizzlepot: {},
};

/** Who lives in this home, or null for a pack of its own kind. way: tiles from the start. room: how much there is around it, as `roomAt` says. */
export function crewFor(home: { readonly kind: ImpKind; readonly inHollow: boolean; readonly onMountain?: true; readonly region?: { readonly id: string } }, way: number, room: number, random: () => number): readonly ImpKind[] | null {
  if (way < CAMPS.from || (home.region ? PACKS.includes(home.region.id) : random() >= CAMPS.share)) return null;
  const crews = (CREWS[home.kind][home.onMountain ? 'mountain' : home.inHollow ? 'hollow' : 'forest'] ?? []).filter(crew => crew.every(kind => room >= (kindOf({ kind }).room ?? 0)));
  return crews[Math.floor(random() * crews.length)] ?? null;
}
/** How many live there this time. */
export const campSize = (danger: number, random: () => number) => Math.min(CAMPS.most, CAMPS.few + Number(random() < 0.5) + Number(danger > CAMPS.hard));
/** Kinds that are over quickly, so that a camp behind a plain one of them needs one more. */
const LIGHT: readonly ImpKind[] = ['imp', 'cub', 'thistlurk', 'hive'];
/** One more Grunt for a camp behind a plain light one. ranks: of everyone in it, the leader first. crowded: whether other homes are close by, as in the Imp Camp, so that none needs more. */
export const evenOut = (leader: ImpKind, ranks: readonly number[], crowded = false): number[] =>
  !crowded && ranks.length < CAMPS.most && LIGHT.includes(leader) && tierOf(ranks[0] ?? 0) === TIER_IDS[0] ? [...ranks, 0] : [...ranks];
