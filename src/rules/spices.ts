// Spices: a fourth plant in a dish adds one small trick for as long as the dish works. A spice never makes a dish stronger or longer, because growing the station does that. How the tricks work is in features/spices.ts.
import type { FoodId } from './food';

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
  smoky: { reach: 2.6, lasts: 1200 },
  /** Spirit energy for each beaten enemy. */
  fizzy: 5,
  /** How often a blow of an enemy slides past. */
  buttery: 0.12,
  /** How often a dish isn't used up. */
  rich: 0.15,
  peppery: { hits: 5, reach: 1.7, damage: 8 },
  /** Whoever stood still this long gets their health back so many times as fast out of a fight. */
  toasty: { after: 2000, faster: 2.5 },
  /** Whoever hits you keeps this part of their speed for a while. */
  minty: { keeps: 0.5, lasts: 2000 },
} as const;

const inHundred = (part: number) => `${Math.round(part * 100)} in 100`;
/** By plant. Never rename one, because seasoned dishes are saved with it. */
export const SPICES = {
  starberry: { name: 'Sweet', does: `Every enemy you beat gives you ${SPICE.sweet} health.` },
  dewberry: { name: 'Juicy', does: 'The first bite heals a whole heart.' },
  cloudberry: { name: 'Airy', does: 'Your dash goes further.' },
  bellsquash: { name: 'Springy', does: 'Your hits push enemies back further.' },
  moonmorel: { name: 'Earthy', does: `Every ${SPICE.earthy}th enemy you beat drops an extra find.` },
  glowcap: { name: 'Sparkly', does: `Every ${SPICE.sparkly.hits}th time your weapon hits an enemy, small enemies around it are dazed.` },
  unicorn_carrot: { name: 'Crisp', does: 'Things on the ground come to you when you walk by.' },
  acorn_squash: { name: 'Nutty', does: 'One plant in five gives you one more when you pick it.' },
  elderberry: { name: 'Tangy', does: `Your first hit on each enemy does ${Math.round(SPICE.tangy * 100)}% more damage.` },
  lantern_gourd: { name: 'Smoky', does: 'Your dash leaves smoke, and small enemies lose sight of you in it.' },
  bilberry: { name: 'Fizzy', does: `Every enemy you beat gives you ${SPICE.fizzy} spirit energy.` },
  button_squash: { name: 'Buttery', does: `${inHundred(SPICE.buttery)} attacks slide right past you.` },
  moon_truffle: { name: 'Rich', does: `${inHundred(SPICE.rich)} times, eating the dish doesn’t use it up.` },
  heartbeet: { name: 'Peppery', does: `Every ${SPICE.peppery.hits}th time your weapon hits an enemy, flames burst out around it.` },
  buckwheat: { name: 'Toasty', does: 'Out of a fight, you heal much faster while you stand still.' },
  edelweiss: { name: 'Minty', does: 'Whoever hits you moves slowly for 2 seconds.' },
} as const satisfies { readonly [I in FoodId]?: { name: string; does: string } };
export type SpiceId = keyof typeof SPICES;
export const SPICE_IDS = Object.keys(SPICES) as SpiceId[];
export const isSpice = (value: unknown): value is SpiceId => typeof value === 'string' && Object.hasOwn(SPICES, value);
export const spiceText = (id: SpiceId) => `${SPICES[id].name}: ${SPICES[id].does}`;
/** What went on the seasoned dishes in a bag, by dish, the one that is eaten next first. */
export type Seasoned = { readonly [F in FoodId]?: readonly SpiceId[] };
