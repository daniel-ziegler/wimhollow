// On trial, only in the lab (`&powers`, client/alone.ts): pendants without energy. Each has one strong ability on Shift with a cooldown, which counts from the press.
// The page has one person, so which ability Shift has is the same for everyone there. What they do is in features/powers.ts.
export type Power = 'rush' | 'gather' | 'leap' | 'giant' | 'vanish' | 'banner';
/** What the Rallying Banner gives besides its usual help. Later that comes from the patches that touch the pendant. */
export type Cloth = 'plain' | 'damage' | 'healing' | 'fire';
/** How the cloth looks. Two elements have a look of their own and are no help that somebody picks. */
export type ClothLook = Cloth | 'shadow' | 'radiance';
/** swaps: today's pendants become new ones, as the whole game would have it (SWAPS). The pages to try the abilities on leave it out, because there any pendant has the one that is picked. */
export const POWERS: { on: boolean; swaps: boolean; now: Power; cloth: Cloth } = { on: false, swaps: false, now: 'rush', cloth: 'plain' };
/** What each of today's pendants becomes for whoever has one, whatever their level. features/pendant-swap.ts does it. */
export const SWAPS = { blue_pendant: 'gather_pendant', yellow_pendant: 'rush_pendant', white_pendant: 'leap_pendant' } as const;
export type Swapped = keyof typeof SWAPS;
export const SWAPPED = Object.keys(SWAPS) as Swapped[];
/** Whether this item or recipe is one of today's pendants, in a game where they have become new ones. */
export const isSwapped = (id: string): id is Swapped => POWERS.swaps && Object.hasOwn(SWAPS, id);
/** What the Wartlock and the Bellwether bring for the first time in place of today's pendants: a patch to pick, or the pendant that theirs became. Land without the maps and the picks always has the pendant, because nothing else there brings one. */
export const BOSS_BRINGS: { now: 'patch' | 'pendant' } = { now: 'patch' };
/** wait: milliseconds from one press to the next. level: from which one on its map can be bought. */
export const POWER_INFO: Readonly<Record<Power, { readonly name: string; readonly says: string; /** The same for whoever plays with their fingers, where that differs. */ readonly touch?: string; readonly wait: number; readonly level: number }>> = {
  rush: { name: 'Rush', says: 'You attack much faster, and every hit makes it last longer', wait: 16_000, level: 3 },
  gather: { name: 'Gather', says: 'Pulls every enemy around you into one pile at your feet, dazed for a moment', wait: 10_000, level: 3 },
  leap: { name: 'Leap', says: 'You jump to where you point and slam down. If that beats an enemy, half the cooldown comes back', touch: 'You jump at the nearest enemy and slam down. If that beats one, half the cooldown comes back', wait: 8000, level: 9 },
  giant: { name: 'Giant', says: 'Your next attack or right click is twice as large and has the force of a whole combo on top', wait: 10_000, level: 6 },
  vanish: { name: 'Vanish', says: 'Enemies lose you. Your first attack ends it, and is a Finisher that hits three times as hard', wait: 20_000, level: 12 },
  banner: { name: 'Rallying Banner', says: 'Everyone around it hits harder and is hurt less', wait: 45_000, level: 3 },
};
export const POWER_IDS = Object.keys(POWER_INFO) as Power[];
export const isPower = (value: unknown): value is Power => typeof value === 'string' && Object.hasOwn(POWER_INFO, value);
export const CLOTHS: Readonly<Record<Cloth, { readonly name: string; readonly says: string }>> = {
  plain: { name: 'Plain', says: 'everyone around it deals 15% more damage and takes 15% less' }, damage: { name: 'Damage', says: 'on top, everyone deals another 20% more damage' },
  healing: { name: 'Healing', says: 'on top, it heals everyone every 2 seconds' }, fire: { name: 'Fire', says: 'on top, everyone hits with Fire' },
};
export const isCloth = (value: unknown): value is Cloth => typeof value === 'string' && Object.hasOwn(CLOTHS, value);

/** Milliseconds and tiles. keeps: each hit gives back this part of the time since the hit before, up to `most`, so it runs out slowly even for whoever never stops. */
export const RUSHING = { lasts: 4000, quicker: 0.4, keeps: 0.7, most: 900 };
/** dizzy: how long those who landed in the pile are dazed, which is enough for most weapons to get to their Finisher. large: the same for whoever is too large to fly. winds: they reach out first. flies: how long enemies are on their way. ring: so far around the feet they land. boss: from here on a boss too heavy to pull takes them to itself. */
export const GATHERING = { reach: 6.5, winds: 140, flies: 260, dizzy: 2400, large: 1200, ring: 1, damage: 8, boss: 9, drags: 3.2 };
/** seeks: without a mouse it goes toward the nearest enemy within so many tiles, also when that is farther than one leap. */
export const LEAPING = { far: 6.5, seeks: 14, least: 1.2, airs: 450, reach: 2.6, damage: 35, stagger: 500, push: 1.1, back: 0.5 };
/** adds: a giant blow does on top what this weapon does in so many milliseconds of its combo, so it is the biggest hit of a fast weapon too, and worth as much at the beginning of a combo as at its end. stronger: a right click is so many times as strong, because many hit more than once, and the first one that it meets gets the rest at once. others: the part of it for everybody around. body: how large they are while it waits. weapon: how much larger the weapon is on top of that. shakes: whoever is this close to the first one it meets is hit as well, by any weapon. */
export const GROWING = { bigger: 2, stronger: 2, adds: 1700, others: 0.5, shakes: 2.4, body: 1.45, weapon: 0.5 };
/** late: a browser may be a little behind with its attack. shown: whoever only holds the button down stays hidden at least this long, so that it is seen at all. */
export const VANISHING = { lasts: 4000, stronger: 3, late: 250, shown: 350 };
/** mends: health a second for everyone from each Healing Wisp at the pendant. alone: so much more of what it shares for whoever plays by themselves. */
export const BANNER = { stands: 20_000, reach: 4.5, ahead: 0.9, stronger: 0.15, less: 0.15, more: 0.2, heals: 0.05, every: 2000, mends: 4, alone: 1.5 };

/** How far and which way a leap goes. Browser and server both ask here. */
export function leapTo(from: { x: number; z: number }, to: { x: number; z: number } | null, dir: number): { dir: number; far: number } {
  if (!to) return { dir, far: LEAPING.far * 0.6 };
  const dx = to.x - from.x, dz = to.z - from.z, far = Math.hypot(dx, dz);
  return { dir: far > 0.2 ? Math.atan2(dx, dz) : dir, far: Math.max(LEAPING.least, Math.min(LEAPING.far, far)) };
}
/** What part of a leap each step of 50 milliseconds takes: quick at first, and a little slower at the top. */
export const LEAP_STEPS = [0.16, 0.15, 0.13, 0.1, 0.09, 0.09, 0.12, 0.16];
