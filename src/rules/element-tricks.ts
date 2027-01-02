// On trial in the lab (/?test=rest&item=shadow-burst): another simple base for an element, to swap in and out with a tap: one for Shadow, one for Radiance and one for Fire. Each only changes how your damage lands, whatever dealt it.
// Shadow: every hit with Shadow puts one stack on your target alone. There is no maximum, and a fifth of them fades each second. Your shadow stands there and copies your hits on that enemy, harder with each stack. So whoever stacks fast and then hits hard gets the most.
// Radiance: every hit puts Glow on everyone it meets, without a maximum. Hitting somebody who glows lets light burst around them, which is as strong as all the Glow on everyone it touches, and gives you and friends in it a buff for a few seconds. Your weapon picks that one, and the patches that touch your Radiance patch give friends a part of what they do.
// Fire: as in the game, with room for more stacks that run out sooner. Every hit puts one on, also with a lesser patch on the weapon. So it is about getting everyone to the most there can be and keeping them there.
// What they do is in features/tricks.ts. `isBase` says whether it is on.
import type { ItemId } from './items';

/** on: only on that page. base: the new bases, or how the game has the elements. */
export const TRICKS = { on: false, base: true, /** Only for Fire. share: a stack burns for a part of the hit that put it on, and not for the same always. drops: once time is up, the stacks go one by one and not all at once. */ share: false, drops: false, /** The element that the page begins with. */ of: 'shadow' as Of };
export const isBase = () => TRICKS.on && TRICKS.base;

/** copies: how much of each of your hits your shadow does without any stacks, and grows: how much harder it hits for each. fades: the part of them that goes each second, and ends: so many more a second, so that the last ones end too. late: it strikes so long after you, in milliseconds. turns: a target that you still hit, but clearly point away from for so long, is let go. clear: what clearly is, as an angle. near, aside: as long as it stands so close behind whoever you hit, and so little to the side, a swing may still come to it. shows: how many fill the symbol over its head. */
export const GLOOM = { copies: 0.3, grows: 0.1, fades: 0.2, ends: 0.3, late: 90, turns: 500, clear: 0.3, near: 1.5, aside: 0.95, shows: 20 };
export const harder = (many: number) => 1 + GLOOM.grows * many;

/** What a light gives: harder or faster blows, critical hits, less harm, as a part, and health for each second. */
export interface Gift { readonly stronger?: number; readonly quicker?: number; readonly crits?: number; readonly guards?: number; readonly heals?: number }
/** part: how much of the hit the light does for each Glow in it, and reach: how far it goes, in tiles. fades, ends: as in GLOOM, for the Glow on an enemy. after: the light waits so long for all enemies that one swing comes to, in milliseconds, so that a swing makes one light and not one for each of them. lasts: the buff. shares: the part of what a patch does that friends get, and keeps: that you get. shows: as in GLOOM. */
export const GLARE = { part: 0.009, reach: 3, fades: 0.1, ends: 0.1, after: 130, lasts: 4000, shares: 1 / 3, keeps: 0.1, shows: 20 };
const harderBlows: Gift = { stronger: 0.12 }, faster: Gift = { quicker: 0.12 }, sharper: Gift = { crits: 0.12 }, mending: Gift = { heals: 2 };
const OF_WEAPONS: { readonly [I in ItemId]?: Gift } = { harvest_sickle: faster, nightglass_daggers: faster, willow_bow: sharper, ramhorn_bow: sharper, emberwood_greatbow: sharper, bloom_staff: mending, cloud_staff: mending, moonwood_lantern: mending, acorn_shield: { guards: 0.12 } };
export const giftOf = (weapon: ItemId): Gift => OF_WEAPONS[weapon] ?? harderBlows;
/** What patches beside the Radiance patch do, in the same words. A heart gives its health back over the time that the buff lasts. */
export const SHARED: { readonly [I in ItemId]?: Gift } = { cloth_heart: { heals: 7 }, lucky_penny: { crits: 0.15 }, ladybird: { stronger: 0.15 }, quick_feather: { quicker: 0.35 }, bluebell: { guards: 0.1 } };
/** Two gifts together, the second one only in part. */
export const plus = (a: Gift, b: Gift, part: number): Gift => { const out: Record<string, number> = { ...a }; for (const [what, much] of Object.entries(b)) out[what] = Math.round(((out[what] ?? 0) + much * part) * 1000) / 1000; return out; };
/** The better of two, for each thing that they give: lights of several people don't add up. */
export const better = (a: Gift, b: Gift): Gift => { const out: Record<string, number> = { ...a }; for (const [what, much] of Object.entries(b)) out[what] = Math.max(out[what] ?? 0, much); return out; };

/** most, lasts and rate: as in ELEMENTALS, where rate is what each stack does in a second. share: the same as a part of the hit, with TRICKS.share. each: how long the next stack stays once time is up, in milliseconds, with TRICKS.drops. spills: a hit on somebody who is full does this part of what one more stack would do in all that time, at once. */
export const BLAZE = { most: 10, lasts: 4000, rate: 0.65, share: 0.045, each: 200, spills: 0.4 };

type Rows = readonly (readonly [ItemId, number, number, number])[];
export type Arm = 'moonsliver' | 'harvest_sickle' | 'bellringer';
const sword = (weapon: ItemId): Rows => [[weapon, 2, 3, 3], ['blue_pendant', 3, 2, 3], ['leather_boots', 2, 4, 1], ['shadow_patch', 1, 3, 0]];
const swordChain = (weapon: ItemId): Rows => [...sword(weapon), ['echo_shell', 2, 2, 0], ['firecracker', 3, 4, 0], ['shadow_patch', 3, 5, 0], ['shadow_patch', 1, 2, 0]];
const hammer: Rows = [['bellringer', 2, 2, 3], ['leather_boots', 1, 3, 3], ['blue_pendant', 4, 3, 2], ['shadow_patch', 1, 2, 0]];
/** Only Shadow on the weapon, or also a Seed Pod and an Echo Shell with Shadow. */
export const TRICK_BOARDS: { readonly [A in Arm]: { readonly plain: Rows; readonly chain: Rows } } = {
  moonsliver: { plain: sword('moonsliver'), chain: swordChain('moonsliver') },
  harvest_sickle: { plain: sword('harvest_sickle'), chain: swordChain('harvest_sickle') },
  bellringer: { plain: hammer, chain: [...hammer, ['echo_shell', 2, 4, 0], ['firecracker', 4, 2, 0], ['shadow_patch', 5, 2, 0], ['shadow_patch', 2, 5, 0]] },
};
export type Of = 'shadow' | 'radiance' | 'fire';
/** The same boards with another element in place of Shadow. */
export const elementIn = (rows: Rows, of: Of): Rows => rows.map(([item, x, y, way]) => [item === 'shadow_patch' ? `${of}_patch` as ItemId : item, x, y, way] as const);
/** A Radiance patch with a Cloth Heart, a Lucky Penny and a Ladybird beside it, or with nothing. */
const sewn: Rows = [['radiance_patch', 4, 4, 0], ['lucky_penny', 5, 4, 0], ['ladybird', 3, 4, 0], ['cloth_heart', 4, 5, 0]], wand: Rows = [['cloud_staff', 1, 3, 1], ['leather_boots', 2, 4, 1], ['blue_pendant', 3, 2, 1]];
const LIGHT_BOARDS = {
  moonsliver: { plain: [...sword('moonsliver').slice(0, 3), sewn[0]!], chain: [...sword('moonsliver').slice(0, 3), ...sewn] },
  cloud_staff: { plain: [...wand, ['radiance_patch', 1, 2, 0]], chain: [...wand, ['radiance_patch', 1, 2, 0], ['lucky_penny', 2, 2, 0], ['ladybird', 0, 2, 0], ['cloth_heart', 1, 1, 0]] },
} satisfies Record<string, { plain: Rows; chain: Rows }>;
export type Held = Arm | 'cloud_staff';
/** The weapons of each element. */
export const armsOf = (of: Of): readonly Held[] => (of === 'radiance' ? ['moonsliver', 'cloud_staff'] : ['moonsliver', 'harvest_sickle', 'bellringer']);
/** more: with patches beside it, which for Radiance are those that it shares, and otherwise a chain. */
export const trickBoard = (of: Of, arm: Held, more: boolean): Rows => { const how = more ? 'chain' : 'plain'; return of === 'radiance' ? LIGHT_BOARDS[arm === 'cloud_staff' ? arm : 'moonsliver'][how] : elementIn(TRICK_BOARDS[arm === 'cloud_staff' ? 'moonsliver' : arm][how], of); };
/** Call it once, before the world starts, after useTank. */
export function useTricks(of?: string | null) { TRICKS.on = true; if (of === 'radiance' || of === 'fire') TRICKS.of = of; }
