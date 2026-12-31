// Spices, which go on a dish besides its three ingredients, one of each kind at most: grumble honey makes it last longer, edelweiss makes it stronger, and any plant that people cook with adds a small trick of its own for as long as the dish works.
// Each makes a delicious dish a little less likely, see cooks.ts. How much longer and stronger they make it is in food.ts, and how the tricks work in features/spices.ts.
import type { FoodId } from './food';
import type { ItemId } from './items';

/** What each trick comes to. Times in milliseconds, distances in tiles. Every number here is a first guess. */
export const SPICE = {
  /** Health for each beaten enemy, a quarter of a heart. */
  sweet: 5,
  /** Health at the first bite, a whole heart. */
  juicy: 20,
  /** A dash goes so many times as far. */
  airy: 1.25,
  /** Hits push so many times as far. */
  springy: 1.7,
  /** One more find after so many beaten enemies. */
  earthy: 10,
  sparkly: { hits: 10, reach: 2.2, dazes: 1000 },
  /** From how far things on the ground come to you. */
  crisp: 3,
  /** How often a picked plant gives one more. */
  nutty: 0.2,
  /** This part more damage from the first hit on each enemy. */
  tangy: 0.3,
  /** Spirit energy for each beaten enemy. */
  fizzy: 5,
  peppery: { hits: 5, reach: 1.7, damage: 8 },
  /** Whoever stood still this long gets their health back so many times as fast out of a fight. */
  toasty: { after: 2000, faster: 2.5 },
} as const;

/** What honey and edelweiss add to a dish: this part of the time and the strength of a plain one. */
export const FIXED = { longer: 0.5, stronger: 0.25 } as const;

/** By plant. Never rename one, because seasoned dishes are saved with it. */
export const SPICES = {
  starberry: { name: 'Sweet', does: `Every enemy you beat gives you ${SPICE.sweet} health.` },
  dewberry: { name: 'Juicy', does: `The first bite gives you ${SPICE.juicy} health.` },
  cloudberry: { name: 'Airy', does: 'Your dash goes further.' },
  bellsquash: { name: 'Springy', does: 'Your hits push enemies back further.' },
  moonmorel: { name: 'Earthy', does: `Every ${SPICE.earthy}th enemy you beat drops an extra find.` },
  glowcap: { name: 'Sparkly', does: `Every ${SPICE.sparkly.hits}th time your weapon hits an enemy, small enemies around it are dazed.` },
  unicorn_carrot: { name: 'Crisp', does: 'Things on the ground come to you when you walk by.' },
  acorn_squash: { name: 'Nutty', does: 'One plant in five gives you one more when you pick it.' },
  elderberry: { name: 'Tangy', does: `Your first hit on each enemy does ${Math.round(SPICE.tangy * 100)}% more damage.` },
  bilberry: { name: 'Fizzy', does: `Every enemy you beat gives you ${SPICE.fizzy} spirit energy.` },
  heartbeet: { name: 'Peppery', does: `Every ${SPICE.peppery.hits}th time your weapon hits an enemy, flames burst out around it.` },
  buckwheat: { name: 'Toasty', does: 'Out of a fight, you heal much faster while you stand still.' },
  grumble_honey: { name: 'Honeyed', does: `The dish lasts ${FIXED.longer * 100}% longer.` },
  edelweiss: { name: 'Bold', does: `The dish is ${FIXED.stronger * 100}% stronger.` },
} as const satisfies { readonly [I in ItemId]?: { name: string; does: string } };
export type SpiceId = keyof typeof SPICES;
/** What people can add now. The others are still on some dishes in bags. */
export const TRICK_IDS: readonly SpiceId[] = ['starberry', 'heartbeet', 'acorn_squash', 'bellsquash', 'dewberry', 'cloudberry', 'unicorn_carrot', 'glowcap', 'bilberry'];
export const SPICE_IDS: readonly SpiceId[] = ['grumble_honey', 'edelweiss', ...TRICK_IDS];
export const isSpice = (value: unknown): value is SpiceId => typeof value === 'string' && Object.hasOwn(SPICES, value);
export const isTrick = (id: SpiceId) => id !== 'grumble_honey' && id !== 'edelweiss';
export const spiceText = (id: SpiceId) => `${SPICES[id].name}: ${SPICES[id].does}`;
/** How many plants can add their trick to one dish, and how many once a cook has learned more. */
export const TRICKS = { first: 1, most: 2 } as const;
/** Whether these can go on one dish together: honey once, edelweiss once, and a plant for its trick. */
export const goTogether = (all: readonly SpiceId[], tricks: number = TRICKS.first) => all.every(id => SPICE_IDS.includes(id)) && new Set(all).size === all.length && all.filter(isTrick).length <= tricks;

/** The spices on one dish as they are saved: their ids with a plus between them, `l12` if a good cook made it last 12% longer, and `x25` if honey and edelweiss do 25% more on it. Dishes from when only one fit on have just that one. */
export type Season = string;
export const spicesIn = (season: unknown): SpiceId[] => (typeof season === 'string' ? season.split('+').filter(isSpice) : []);
const MOST = 100, numberIn = (season: unknown, letter: 'l' | 'x') => (typeof season === 'string' ? Math.min(MOST, Number(season.split('+').find(part => part[0] === letter && /^\d+$/.test(part.slice(1)))?.slice(1) ?? 0)) : 0);
/** How much longer it lasts because of its cook, in hundredths. */
export const lastsIn = (season: unknown) => numberIn(season, 'l');
/** How much more honey and edelweiss do on it because of its cook, in hundredths. */
export const strongIn = (season: unknown) => numberIn(season, 'x');
/** What is on a dish, or nothing. strong only matters with honey or edelweiss, so that other dishes stay alike. */
export const seasonOf = (all: readonly SpiceId[], lasts = 0, strong = 0): Season | undefined => [...[...all].sort(), ...(lasts ? [`l${Math.round(lasts)}`] : []), ...(strong && all.some(id => !isTrick(id)) ? [`x${Math.round(strong)}`] : [])].join('+') || undefined;
export const isSeason = (value: unknown): value is Season => spicesIn(value).length > 0 || lastsIn(value) > 0;
const doesOn = (id: SpiceId, season: Season) => { const more = 1 + strongIn(season) / 100; return isTrick(id) || more === 1 ? spiceText(id) : `${SPICES[id].name}: The dish ${id === 'grumble_honey' ? `lasts ${Math.round(FIXED.longer * more * 100)}% longer` : `is ${Math.round(FIXED.stronger * more * 100)}% stronger`}.`; };
/** What each spice does on this dish, and what its cook adds. */
export const spiceLines = (season: Season): readonly { id: SpiceId; name: string; does: string }[] => spicesIn(season).map(id => ({ id, name: SPICES[id].name, does: doesOn(id, season).slice(SPICES[id].name.length + 2) }));
/** The same, and what its cook did, for a tooltip. */
export const seasonParts = (season: Season): readonly { name: string; does: string }[] => [...spiceLines(season), ...(lastsIn(season) ? [{ name: 'Good cook', does: `Lasts ${lastsIn(season)}% longer.` }] : [])];
export const seasonText = (season: Season) => [...spicesIn(season).map(id => doesOn(id, season)), ...(lastsIn(season) ? [`Lasts ${lastsIn(season)}% longer, because a good cook made it.`] : [])].join(' ');
/** What went on the seasoned dishes in a bag, by dish, the one that is eaten next first. */
export type Seasoned = { readonly [F in FoodId]?: readonly Season[] };
