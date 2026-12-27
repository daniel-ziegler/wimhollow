// Tiers and traits: how the same kind of enemy comes weaker and stronger, and in different tempers. Any kind goes with any tier
// and any traits, and nobody designs a mix. A tier and a trait are one entry each here, `powerOf` puts them together, and `kindOf`
// in index.ts gives everyone the numbers of the mix. How each looks is in client/view/features/rank-looks.ts, also one entry each.
// Enemies aren't saved, so ids can change, but the browser gets a rank as a number: add new traits at the end.
import type { ImpKind } from './index';

/** Everything that a tier or a trait can change. All but the last few are multiples of what the kind does by itself, so 1 changes nothing. */
export interface Power {
  /** Big kinds get less of both, and no blow gets over MOST_BLOW, see strength.ts. */
  health: number; damage: number;
  /** How fast it goes, how long it rests after an attack, how long a hit stops it, and how far a hit pushes it. */
  speed: number; rest: number; dazed: number; pushed: number;
  /** How far it follows people, from itself and from its home. */
  chase: number;
  size: number;
  /** XP for beating it. */
  worth: number;
  // From here on 0 changes nothing, and they add up.
  /** It goes for people by itself from this near, in tiles, also one of a peaceful kind. */
  spots: number;
  /** So many more of them attack the same person at once. */
  together: number;
  /** How far ahead of someone who runs it aims, in seconds. */
  leads: number;
  /** Above 0 it circles to your side while it waits for its turn, this part of its speed. */
  flanks: number;
  /** A hit sends it off to the side by this much, in radians, so that it comes back from another way. */
  slips: number;
  /** So many fewer hits in a row until it strikes back, whatever you do. */
  stubborn: number;
  /** So many of its usual drop are certain, and how much more often it drops a rare find. */
  finds: number; lucky: number;
}
const PLAIN: Power = { health: 1, damage: 1, speed: 1, rest: 1, dazed: 1, pushed: 1, chase: 1, size: 1, worth: 1, spots: 0, together: 0, leads: 0, flanks: 0, slips: 0, stubborn: 0, finds: 0, lucky: 0 };
export const POWER_KEYS = Object.keys(PLAIN) as (keyof Power)[];
const TIMES = new Set<keyof Power>(POWER_KEYS.filter(key => PLAIN[key] === 1));

/** `carries`: how many traits it has where chance decides. */
interface Tier { name: string; carries: number; power: Partial<Power> }
export const TIERS = {
  grunt: { name: 'Grunt', carries: 0, power: {} },
  veteran: { name: 'Veteran', carries: 1, power: { health: 1.6, damage: 1.2, speed: 1.05, rest: 0.9, pushed: 0.9, chase: 1.1, size: 1.1, worth: 2, finds: 1, lucky: 0.04 } },
  elite: { name: 'Elite', carries: 2, power: { health: 2.4, damage: 1.4, speed: 1.1, rest: 0.75, pushed: 0.75, dazed: 0.85, chase: 1.25, size: 1.22, worth: 4, together: 1, leads: 0.15, flanks: 0.6, finds: 2, lucky: 0.12 } },
  champion: { name: 'Champion', carries: 3, power: { health: 3.6, damage: 1.65, speed: 1.15, rest: 0.6, pushed: 0.55, dazed: 0.7, chase: 1.4, size: 1.38, worth: 8, together: 1, leads: 0.28, flanks: 0.8, stubborn: 1, finds: 3, lucky: 0.3 } },
} as const satisfies Record<string, Tier>;
export type TierId = keyof typeof TIERS;
export const TIER_IDS = Object.keys(TIERS) as TierId[];

interface Trait { name: string; /** What it does, for people. */ says: string; power: Partial<Power> }
export const TRAITS = {
  beefy: { name: 'Beefy', says: 'Much more health, and hard to push', power: { health: 1.6, pushed: 0.7, size: 1.06, worth: 1.3 } },
  aggressive: { name: 'Aggressive', says: 'A bit faster and stronger, attacks by itself, and chases much longer', power: { speed: 1.2, damage: 1.15, rest: 0.85, chase: 2.2, spots: 6, worth: 1.3 } },
  deadly: { name: 'Deadly', says: 'Hits very hard', power: { damage: 1.7, worth: 1.4 } },
  nimble: { name: 'Nimble', says: 'Hits send it hopping to your side', power: { speed: 1.1, dazed: 0.6, pushed: 1.25, slips: 1.15, worth: 1.3 } },
  stubborn: { name: 'Stubborn', says: 'Hits hardly stop it, so step aside instead', power: { stubborn: 1, dazed: 0.6, pushed: 0.35, worth: 1.3 } },
} as const satisfies Record<string, Trait>;
export type TraitId = keyof typeof TRAITS;
export const TRAIT_IDS = Object.keys(TRAITS) as TraitId[];

/** A tier and traits as one number, which is what an enemy has: 0 is a Grunt without any. */
export const rankOf = (tier: TierId, traits: readonly TraitId[] = []): number => traits.reduce((rank, trait) => rank | (4 << TRAIT_IDS.indexOf(trait)), TIER_IDS.indexOf(tier));
export const tierOf = (rank: number): TierId => TIER_IDS[rank & 3]!;
export const traitsOf = (rank: number): TraitId[] => TRAIT_IDS.filter((_, i) => rank & (4 << i));
export const isRank = (value: unknown): value is number => typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < 4 << TRAIT_IDS.length;

// The numbers in use, which the sliders of ?test=feel move.
const live = { ...TIERS, ...TRAITS } as Record<TierId | TraitId, { power: Partial<Power> }>;
const values = Object.fromEntries(Object.entries(live).map(([id, { power }]) => [id, { ...PLAIN, ...power }])) as Record<TierId | TraitId, Power>;
const known = new Map<number, Power>();
/** Called when a number was moved. */
export const FORGET: (() => void)[] = [() => known.clear()];
export const powerIn = (id: TierId | TraitId, key: keyof Power): number => values[id][key];
/** Only for a world that runs in one page. */
export function setPower(id: TierId | TraitId, key: keyof Power, value: number) { values[id][key] = value; for (const forget of FORGET) forget(); }

/** What a tier and its traits come to: multiples are multiplied, and the rest adds up. */
export function powerOf(rank: number): Power {
  let power = known.get(rank);
  if (!power) {
    power = { ...PLAIN };
    for (const id of [tierOf(rank), ...traitsOf(rank)]) for (const key of POWER_KEYS) power[key] = TIMES.has(key) ? power[key] * values[id][key] : power[key] + values[id][key];
    known.set(rank, power);
  }
  return power;
}

/** The traits of an enemy that comes by chance, as many as its tier carries. */
export function anyRank(tier: TierId, random: () => number): number {
  const left = [...TRAIT_IDS], traits: TraitId[] = [];
  for (let i = TIERS[tier].carries; i > 0; i--) traits.push(...left.splice(Math.floor(random() * left.length), 1));
  return rankOf(tier, traits);
}

/** "veteran.beefy" and back. The kind goes in front where there is one: "imp.veteran.beefy". Returns null for a word it doesn't know. */
export const rankText = (rank: number): string => [...(rank & 3 ? [tierOf(rank)] : []), ...traitsOf(rank)].join('.');
export function readRank(words: readonly string[]): number | null {
  let tier: TierId = 'grunt';
  const traits: TraitId[] = [];
  for (const word of words) if (Object.hasOwn(TIERS, word)) tier = word as TierId; else if (Object.hasOwn(TRAITS, word)) traits.push(word as TraitId); else return null;
  return rankOf(tier, traits);
}
/** "Beefy Veteran Imp". A Grunt doesn't say so. */
export const rankedName = (one: string, rank: number): string =>
  [...traitsOf(rank).map(t => TRAITS[t].name), ...(rank & 3 ? [TIERS[tierOf(rank)].name] : []), one.replace(/(^| )./g, c => c.toUpperCase())].join(' ');

/** How hard a plain one of each kind is to beat, next to an imp. */
export const THREAT: Readonly<Record<ImpKind, number>> = { imp: 1, cub: 1.3, hive: 1.4, totter: 2.2, whirl: 1.6, bellstilt: 2.8, fleecer: 4, oompaw: 3.5, moletain: 4.5 };
