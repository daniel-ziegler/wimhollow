// What good food does for a while, and how cooking gets better: buffs, finer ingredients, spices, the cooking level, and what a kitchen can be upgraded to.
// The server and the browser both work with this. Who has which buff is in features/buffs.ts, and the pot itself in features/cooking.ts.
// It is on trial: only /?test=craft has it (`KITCHEN.on`), and everywhere else food only heals, as before.
import type { DishId, Ingredient } from './dishes';
import type { ItemId, Items } from './items';

export const KITCHEN = { on: false };

/** Everyone can have one buff of each kind, so there are never more than three to look after. Another dish of the same kind takes its place. */
export const BUFF_KINDS = ['attack', 'movement', 'defense'] as const;
export type BuffKind = (typeof BUFF_KINDS)[number];
export const KIND_NAMES: Readonly<Record<BuffKind, string>> = { attack: 'Attack', movement: 'Movement', defense: 'Defense' };

/** All of these are parts, 0.1 is 10%, but for the last four. */
export interface Gives {
  /** More damage of the main hand, and how much quicker it swings. */
  damage?: number; haste?: number;
  /** Walking faster, and how much sooner a dash is back. */
  speed?: number; dash?: number;
  /** Less damage from hits. */
  tough?: number;
  /** More health, and health back every REGEN.every, in a fight too, where otherwise nothing comes back by itself. */
  health?: number; regen?: number;
  /** Health for every enemy that they helped to beat. */
  feast?: number;
}
export interface Buff { readonly kind: BuffKind; readonly gives: Gives }
/** A platter of three of a kind is strong in one thing. Dishes from recipe pages do two things at once. A salad has none: it heals a lot, at once and at any time. */
export const BUFFS: { readonly [D in DishId]?: Buff } = {
  morel_skewers: { kind: 'attack', gives: { damage: 0.1 } },
  three_berry_pie: { kind: 'attack', gives: { haste: 0.1 } },
  cloudberry_crumble: { kind: 'attack', gives: { feast: 5 } },
  wartlock_stew: { kind: 'attack', gives: { damage: 0.07, haste: 0.07 } },
  dewberry_compote: { kind: 'movement', gives: { speed: 0.1 } },
  meadow_tart: { kind: 'movement', gives: { speed: 0.06, dash: 0.12 } },
  cloud_pudding: { kind: 'movement', gives: { dash: 0.25 } },
  roasted_squash: { kind: 'defense', gives: { health: 20 } },
  stuffed_squash: { kind: 'defense', gives: { tough: 0.1 } },
  glowcap_broth: { kind: 'defense', gives: { regen: 1 } },
  lantern_soup: { kind: 'defense', gives: { regen: 0.6, tough: 0.05 } },
  silk_soup: { kind: 'defense', gives: { health: 12, tough: 0.06 } },
};
export const REGEN = { every: 3000 } as const;
/** Numbers that the sliders of the test page move. Times are in minutes. */
export const COOKED = {
  /** How long a buff lasts, and how much longer with each cooking level after the first. */
  minutes: 5, level: 0.5,
  /** Multiplies the strength of every buff. */
  strength: 1,
  /** How much stronger each star of a finer ingredient makes it. */
  star: 0.07,
  /** A dish that went wrong lasts this part as long. */
  spoiled: 0.5,
};
/** The same dish can only be eaten again when this little of its buff is left, or when the new one is better. */
export const TOP_UP_MS = 90_000;

// ---- finer ingredients ----

/** These go in as if they were the plain one, and bring stars. Those that take longest to grow bring two. */
export const FINE: { readonly [I in ItemId]?: { readonly as: Ingredient; readonly stars: 1 | 2 } } = {
  heartbeet: { as: 'starberry', stars: 1 },
  bilberry: { as: 'dewberry', stars: 1 }, elderberry: { as: 'dewberry', stars: 2 },
  unicorn_carrot: { as: 'cloudberry', stars: 1 },
  button_squash: { as: 'bellsquash', stars: 1 }, acorn_squash: { as: 'bellsquash', stars: 1 }, lantern_gourd: { as: 'bellsquash', stars: 2 }, dusk_gourd: { as: 'bellsquash', stars: 2 },
  rose_truffle: { as: 'moonmorel', stars: 2 }, moon_truffle: { as: 'moonmorel', stars: 2 },
};
export const FINE_IDS = Object.keys(FINE) as ItemId[];
export const starsOf = (items: readonly ItemId[]) => items.reduce((n, item) => n + (FINE[item]?.stars ?? 0), 0);

// ---- spices ----

/** What a spice does to a dish, and the cooking level it asks for. With less than that, it can go wrong. */
export interface Spice { readonly level: number; readonly longer?: number; readonly stronger?: number; readonly heals?: number; /** Friends this near get the buff too, in tiles. */ readonly shares?: number }
export const SPICES = {
  beeswax: { level: 1, heals: 2 },
  bell_petal: { level: 2, longer: 1.6 },
  edelweiss: { level: 3, stronger: 1.3 },
  moon_moss: { level: 4, shares: 6 },
} as const satisfies { readonly [I in ItemId]?: Spice };
export type SpiceId = keyof typeof SPICES;
export const SPICE_IDS = Object.keys(SPICES) as SpiceId[];
export const isSpice = (value: unknown): value is SpiceId => typeof value === 'string' && Object.hasOwn(SPICES, value);
/** How likely it turns out well, by how many levels somebody is short of. */
const CHANCES = [1, 0.6, 0.35, 0.15] as const;

// ---- the cooking level, which everyone has for themselves ----

/** So much experience for each level. */
export const LEVELS = [0, 5, 14, 30, 55] as const;
export const COOK_NAMES = ['Beginner', 'Home cook', 'Good cook', 'Fine cook', 'Master cook'] as const;
export const levelOf = (xp: number) => LEVELS.filter(from => xp >= from).length;
/** What one cooking teaches: a little always, more with spices and finer ingredients, and most for a dish that is new. */
export const learns = (first: boolean, spices: number, stars: number) => 1 + spices + Number(stars > 0) + (first ? 3 : 0);

// ---- the kitchen, which everyone shares like the recipe book ----

/** What each step of the station and the tools is called, takes and does. The first of each is what every fire has. */
export interface Step { readonly name: string; readonly needs: Items; readonly does: string }
export const TRACKS = {
  station: [
    { name: 'Cooking Fire', needs: {}, does: 'No spices yet.' },
    { name: 'Stone Hearth', needs: { stone: 20, amber: 2 }, does: '1 spice in each dish.' },
    { name: 'Silver Stove', needs: { stone: 20, dawnsilver: 8, blue_amber: 1 }, does: '2 spices in each dish.' },
  ],
  tools: [
    { name: 'Old Pot', needs: {}, does: '1 dish at a time.' },
    { name: 'Spice Mortar', needs: { stone: 10, wobble_stone: 2 }, does: 'Every spice asks for 1 cooking level less.' },
    { name: 'Silver Pot', needs: { dawnsilver: 10, iron_nugget: 2 }, does: 'You get 2 dishes out of each mix.' },
  ],
} as const satisfies Record<string, readonly Step[]>;
export type Track = keyof typeof TRACKS;
export const isTrack = (value: unknown): value is Track => value === 'station' || value === 'tools';
export type Kitchen = Record<Track, number>;
export const FIRST_KITCHEN: Kitchen = { station: 0, tools: 0 };
/** How many spices go into one dish here. */
export const spicesIn = ({ station }: Kitchen) => station;
export const dishesIn = ({ tools }: Kitchen) => (tools >= 2 ? 2 : 1);
/** How likely all of these turn out well. */
export const chanceOf = (spices: readonly SpiceId[], level: number, { tools }: Kitchen) =>
  spices.reduce((chance, id) => chance * CHANCES[Math.min(CHANCES.length - 1, Math.max(0, SPICES[id].level - level - Number(tools >= 1)))]!, 1);

// ---- one dish as it was cooked ----

/** What makes this dish another one than usual. lasts: in milliseconds. power: multiplies what the buff gives. heals: the same for the health that eating it brings. */
export interface Plate { readonly lasts: number; readonly power: number; readonly heals?: number; readonly shares?: number; readonly spoiled?: true }
export const PLAIN_PLATE = (): Plate => ({ lasts: COOKED.minutes * 60_000, power: 1 });
const tidy = (n: number) => Math.round(n * 1000) / 1000;
/** well: whether the spices turned out well. If not, they do nothing and the buff is short. */
export function plateOf(items: readonly ItemId[], spices: readonly SpiceId[], level: number, well: boolean): Plate {
  const all: Spice[] = well ? spices.map(id => SPICES[id]) : [], times = (what: 'longer' | 'stronger' | 'heals') => all.reduce((n, one) => n * (one[what] ?? 1), 1);
  const heals = times('heals'), shares = Math.max(0, ...all.map(one => one.shares ?? 0));
  return {
    // In half minutes, so that it is easy to read.
    lasts: Math.round((COOKED.minutes + COOKED.level * (level - 1)) * times('longer') * (well ? 1 : COOKED.spoiled) * 2) * 30_000, power: tidy((1 + COOKED.star * starsOf(items)) * times('stronger')),
    ...(heals > 1 && { heals }), ...(shares && { shares }), ...(!well && { spoiled: true as const }),
  };
}
/** Which of two is better to eat first. */
export const worth = ({ lasts, power, heals = 1, shares }: Plate) => lasts * power * (1 + 0.1 * (heals - 1)) * (shares ? 1.1 : 1);
/** What a buff gives with this much power. */
export function givesOf(dish: DishId, power = 1): Gives {
  const { gives } = BUFFS[dish] ?? { gives: {} }, much = power * COOKED.strength;
  return Object.fromEntries((Object.entries(gives) as [keyof Gives, number][]).map(([what, n]) => [what, what === 'health' ? Math.round(n * much) : tidy(n * much)]));
}
