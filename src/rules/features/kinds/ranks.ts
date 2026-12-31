// The ladder: how the same kind of enemy comes weaker and stronger. Grunt, Scrapper, Veteran, Elite, Master, and then Champion 1, 2, 3 and so on without end.
// Each step makes it stronger by the same rules for every kind (`TIERS`), and on some steps a kind gets one thing more that suits it (`CLIMBS`).
// What its attacks do from which step on is in the file of each kind, and its colors are in client/view/features/coats.ts. `powerOf` puts the numbers together,
// and `kindOf` in index.ts gives everyone the numbers of a kind on its step. Enemies aren't saved, so all of this can change.
import { HARDER, HARDER_KEYS, harderBy } from './harder';
import { isFinal } from './dread';
import type { ImpKind } from './index';

/** Everything that a step can change. All but the last few are multiples of what the kind does by itself, so 1 changes nothing. */
export interface Power {
  /** Big kinds get less of both, and no blow gets over MOST_BLOW, see strength.ts. */
  health: number; damage: number;
  /** How fast it goes, how long it rests after an attack, how long a hit stops it, and how far a hit pushes it. */
  speed: number; rest: number; dazed: number; pushed: number;
  /** How far it follows people, from itself and from its home. */
  chase: number;
  size: number;
  /** How far its attacks reach and how wide they land, on top of its size, and how fast it winds up for them. */
  reach: number; haste: number;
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
  /** How many levels above Champion 1. Each adds the same to health and damage again, for big kinds too and over any limit, see strength.ts. */
  above: number;
}
const PLAIN: Power = { health: 1, damage: 1, speed: 1, rest: 1, dazed: 1, pushed: 1, chase: 1, size: 1, reach: 1, haste: 1, worth: 1, spots: 0, together: 0, leads: 0, flanks: 0, slips: 0, stubborn: 0, finds: 0, lucky: 0, above: 0 };
export const POWER_KEYS = Object.keys(PLAIN) as (keyof Power)[];
const TIMES = new Set<keyof Power>(POWER_KEYS.filter(key => PLAIN[key] === 1));


interface Tier { name: string; power: Partial<Power> }
/** The steps, from the lowest on. The drops, the honey and more ask for these names. A new one goes in anywhere, and everything after it moves up. */
export const TIERS = {
  grunt: { name: 'Grunt', power: {} },
  scrapper: { name: 'Scrapper', power: { health: 1.4, damage: 1.1, speed: 1.03, rest: 0.95, pushed: 0.95, chase: 1.05, size: 1.05, reach: 1.02, haste: 1.02, worth: 1.5, lucky: 0.02 } },
  veteran: { name: 'Veteran', power: { health: 2.1, damage: 1.22, speed: 1.05, rest: 0.9, pushed: 0.9, chase: 1.1, size: 1.1, reach: 1.05, haste: 1.05, worth: 2.5, lucky: 0.05 } },
  elite: { name: 'Elite', power: { health: 4, damage: 1.42, speed: 1.1, rest: 0.75, pushed: 0.75, dazed: 0.85, chase: 1.25, size: 1.2, reach: 1.08, haste: 1.08, worth: 6, together: 1, leads: 0.15, flanks: 0.6, finds: 1, lucky: 0.15 } },
  master: { name: 'Master', power: { health: 6.8, damage: 1.57, speed: 1.13, rest: 0.67, pushed: 0.65, dazed: 0.77, chase: 1.32, size: 1.29, reach: 1.09, haste: 1.09, worth: 10, together: 1, leads: 0.22, flanks: 0.7, finds: 1, lucky: 0.25 } },
  champion: { name: 'Champion', power: { health: 10.5, damage: 1.7, speed: 1.15, rest: 0.6, pushed: 0.55, dazed: 0.7, chase: 1.4, size: 1.56, reach: 1.1, haste: 1.1, worth: 16, together: 1, leads: 0.28, flanks: 0.8, stubborn: 1, finds: 2, lucky: 0.4 } },
} as const satisfies Record<string, Tier>;
export type TierId = keyof typeof TIERS;
export const TIER_IDS = Object.keys(TIERS) as TierId[];
/** Champion 1. */
const TOP = TIER_IDS.length - 1;
/** What each level above Champion 1 adds: this part of what a Champion 1 has, always the same. The XP too. */
export const ABOVE = { health: 0.3, damage: 0.12, worth: 0.3 };
/** How much larger each level above Champion 1 makes its body, and all levels together at most. */
export const GROWS = { each: 0.02, most: 0.22 };
/** So many times as large as a Champion 1: 2% more at first, then less and less, so that it never gets past the most. share: how much of that counts for a kind, from 0 to 1. */
export const grownBy = (above: number, share: number): number => { const most = GROWS.most * share; return above > 0 ? 1 + most * (1 - Math.exp(-GROWS.each * above / most)) : 1; };
/** The browser gets a step as a number, and nobody needs more than this. */
export const MOST_RANK = 999;

/** What a kind can get on top. Nobody reads these names in the game: people see a stronger enemy in another color, and what has grown on it. */
export const EXTRAS = {
  /** More health, and harder to push. */
  tough: { health: 1.4, pushed: 0.7, size: 1.05, worth: 1.2 },
  /** Faster, sees people sooner and follows them further. */
  fierce: { speed: 1.15, damage: 1.1, rest: 0.88, chase: 1.8, spots: 6, worth: 1.2 },
  /** Hits much harder. */
  deadly: { damage: 1.5, worth: 1.25 },
  /** A hit sends it off to the side, and it is soon back. */
  nimble: { speed: 1.08, dazed: 0.6, pushed: 1.25, slips: 1.15, worth: 1.2 },
  /** Hits hardly hold it up. */
  stubborn: { stubborn: 1, dazed: 0.6, pushed: 0.4, worth: 1.2 },
} as const satisfies Record<string, Partial<Power>>;
export type ExtraId = keyof typeof EXTRAS;
export const EXTRA_IDS = Object.keys(EXTRAS) as ExtraId[];
/** What each kind gets, and from which step on it keeps it. */
export const CLIMBS: { readonly [K in ImpKind]: { readonly [T in TierId]?: ExtraId } } = {
  // Soldiers: they learn to step aside, then come by themselves, then hit hard.
  imp: { veteran: 'nimble', elite: 'fierce', champion: 'deadly' },
  cub: { veteran: 'fierce', elite: 'nimble', champion: 'deadly' },
  thistlurk: { veteran: 'deadly', elite: 'nimble', champion: 'fierce' },
  hive: { veteran: 'tough', elite: 'stubborn', champion: 'fierce' },
  totter: { veteran: 'tough', elite: 'fierce', champion: 'deadly' },
  whirl: { veteran: 'nimble', elite: 'fierce', champion: 'deadly' },
  bellstilt: { veteran: 'tough', elite: 'stubborn', champion: 'deadly' },
  fleecer: { veteran: 'fierce', elite: 'nimble', champion: 'deadly' },
  oompaw: { veteran: 'stubborn', elite: 'tough', champion: 'deadly' },
  moletain: { veteran: 'tough', elite: 'stubborn', champion: 'deadly' },
  netter: { veteran: 'nimble', elite: 'fierce', champion: 'tough' },
  mender: { veteran: 'nimble', elite: 'tough', champion: 'stubborn' },
  huffball: { veteran: 'tough', elite: 'fierce', champion: 'deadly' },
  prismhorn: { veteran: 'tough', elite: 'fierce', champion: 'deadly' },
  barkguard: { veteran: 'tough', elite: 'fierce', champion: 'deadly' },
  // Supporters last longer and hurry more. None of them learns to hit hard.
  drizzlepot: { veteran: 'tough', elite: 'nimble', champion: 'stubborn' },
};

/** An enemy has its step as a number: 0 is a Grunt, 5 is Champion 1, 6 is Champion 2 and so on. level: only for a Champion. */
export const rankOf = (tier: TierId, level = 1): number => { const step = TIER_IDS.indexOf(tier); return step === TOP ? Math.min(MOST_RANK, TOP + level - 1) : step; };
const stepOf = (rank: number) => Math.min(TOP, rank);
export const tierOf = (rank: number): TierId => TIER_IDS[stepOf(rank)]!;
/** 1 and more for a Champion, and 0 for everyone below. */
export const levelOfChampion = (rank: number): number => Math.max(0, rank - TOP + 1);
export const isRank = (value: unknown): value is number => typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= MOST_RANK;
/** Whether it is on this step or a higher one. */
export const isFrom = (tier: TierId, rank: number): boolean => rank >= TIER_IDS.indexOf(tier);
/** What this kind has got on top by this step. */
export const extrasOf = (kind: ImpKind, rank: number): ExtraId[] => TIER_IDS.slice(0, stepOf(rank) + 1).flatMap(tier => CLIMBS[kind][tier] ?? []);

// The numbers in use, which the sliders of ?test=feel move.
const values = Object.fromEntries(TIER_IDS.map(id => [id, { ...PLAIN, ...TIERS[id].power }])) as Record<TierId, Power>;
const known = new Map<string, Power>();
/** Called when a number was moved. */
export const FORGET: (() => void)[] = [() => known.clear()];
export const powerIn = (id: TierId, key: keyof Power): number => values[id][key];
/** Only for a world that runs in one page: how much harder all of them are, see harder.ts. */
export function setHarder(much: number) { HARDER.much = much; for (const forget of FORGET) forget(); }
/** Only for a world that runs in one page. */
export function setPower(id: TierId, key: keyof Power, value: number) { values[id][key] = value; for (const forget of FORGET) forget(); }

/** Those that keep the health they had before harder.ts. Tobias chose that for the Bellstilt, because with double the health hardly anybody who came alone early on beat its home. */
const OLD_HEALTH: ReadonlySet<ImpKind> = new Set<ImpKind>(['bellstilt']);
/** What a kind's step comes to, with what it got on the way: multiples are multiplied, and the rest adds up. */
export function powerOf(kind: ImpKind, rank: number): Power {
  const key = `${kind} ${rank}`;
  let power = known.get(key);
  if (!power) {
    const above = Math.max(0, rank - TOP);
    power = { ...values[tierOf(rank)], above };
    for (const id of extrasOf(kind, rank)) for (const [k, value] of Object.entries(EXTRAS[id]) as [keyof Power, number][]) power[k] = TIMES.has(k) ? power[k] * value : power[k] + value;
    power.worth *= 1 + ABOVE.worth * above;
    if (HARDER.much && !isFinal(kind, rank)) {
      for (const k of HARDER_KEYS) if (k !== 'health' || !OLD_HEALTH.has(kind)) power[k] *= harderBy(k, stepOf(rank));
      power.haste = Math.max(values[tierOf(rank)].haste, Math.min(HARDER.quickest, power.haste));
    }
    known.set(key, power);
  }
  return power;
}

/** "veteran" or "champion.3" and back. The kind goes in front where there is one: "imp.champion.3". Returns null for a word it doesn't know. */
export const rankText = (rank: number): string => { const level = levelOfChampion(rank); return !rank ? '' : level > 1 ? `champion.${level}` : tierOf(rank); };
/** Links from before the ladder have traits in them, which are gone. */
const GONE: readonly string[] = ['beefy', 'aggressive', 'deadly', 'nimble', 'stubborn'];
export function readRank(words: readonly string[]): number | null {
  let tier: TierId = 'grunt', level = 1;
  for (const word of words) if (Object.hasOwn(TIERS, word)) tier = word as TierId; else if (/^[1-9]\d{0,2}$/.test(word)) level = Number(word); else if (!GONE.includes(word)) return null;
  return rankOf(tier, level);
}
/** "Veteran" or "Champion 3", for the combat page. The game shows it and never writes it. */
export const rankName = (rank: number): string => { const level = levelOfChampion(rank); return level ? `Champion ${level}` : TIERS[tierOf(rank)].name; };
/** How hard a plain one of each kind is to beat, next to an imp. */
export const THREAT: Readonly<Record<ImpKind, number>> = { imp: 1, cub: 1.3, hive: 1.4, totter: 2.2, whirl: 1.6, bellstilt: 2.8, fleecer: 4, oompaw: 3.5, moletain: 4.5, netter: 1.6, mender: 1.6, thistlurk: 1.4, huffball: 5, prismhorn: 5.5, drizzlepot: 1.8, barkguard: 5 };
