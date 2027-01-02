// How much easier enemies are for somebody who plays alone, and how hard a place that is made for three or four is for two. From three people on only camps for three or four go easier on a group: on three always, and on four or more when nobody takes the blows or nobody heals (`fitWithout`).
// Becca asked for it: camps were much too hard for one person. What counts is how many people are in the world now, wherever they are, without those who still learn the game on their first trail (`fightersIn`).
// Each place settles it while nobody fights there (dens.ts, camp-grounds/stage.ts), and it stays so until the fight is over, whoever comes or leaves.
import type { Adventure } from '../../adventure';
import { isOnOwn } from '../guide-steps';
import type { Imp } from '../imps';
import { fullHealth, kindOf } from './index';
import { REMADE } from './remade';

/** health, harm: so much of both is left. most: how many of them attack the same person at once. */
export interface Fit { readonly health: number; readonly harm: number; readonly most: number }
/** home: camps and packs all over the land. strong: strongholds and those who guard a puzzle, which stay clearly harder. small: camps with ground of their own that are for one or two, or one to three, or go easy on somebody alone by themselves. camp: for two or more. large: for three or four. fewer: the same, but fewer come for one or two already (`cameFor`), which was tuned for two, so only somebody alone gets more. */
export type Place = 'home' | 'strong' | 'hollow' | 'strongHollow' | 'small' | 'camp' | 'large' | 'fewer';
export const FITS: { readonly [P in Place]: { 1: Fit; 2?: Fit } } = {
  home: { 1: { health: 0.8, harm: 0.75, most: 1 } },
  strong: { 1: { health: 0.45, harm: 0.45, most: 1 }, 2: { health: 0.7, harm: 0.65, most: 2 } },
  /** The same two in the Mushroom Hollow, where people come for the Wartlock with their first weapons. */
  hollow: { 1: { health: 0.6, harm: 0.4, most: 1 }, 2: { health: 0.8, harm: 0.6, most: 2 } },
  strongHollow: { 1: { health: 0.25, harm: 0.25, most: 1 }, 2: { health: 0.42, harm: 0.4, most: 2 } },
  small: { 1: { health: 0.85, harm: 0.75, most: 1 } },
  camp: { 1: { health: 0.55, harm: 0.55, most: 1 }, 2: { health: 0.85, harm: 0.75, most: 2 } },
  large: { 1: { health: 0.42, harm: 0.42, most: 1 }, 2: { health: 0.65, harm: 0.6, most: 2 } },
  fewer: { 1: { health: 0.55, harm: 0.55, most: 1 } },
};
/** A camp for three or four is made for a group in which one takes the blows and one heals. These are its enemies for three people, and for four or more, when nobody around does either (`none`), or only one of the two (`one`), and for three who have both (`both`): only one of them is left to do the damage, so fights took longest and three won 1 of 8 in Kettle Cliff where four won 6. Without `none` three fighters won 0 of 48 fights in six camps where two of them won 30, so a friend made it harder (`PEOPLE=2,3b,4b npm run balance:crowds`). */
const WITHOUT: { readonly [who in 'none' | 'one' | 'both']: { readonly 3: Fit; readonly 4?: Fit } } = {
  none: { 3: { health: 0.8, harm: 0.6, most: 2 }, 4: { health: 1, harm: 0.7, most: 2 } },
  one: { 3: { health: 0.9, harm: 0.8, most: 2 }, 4: { health: 1, harm: 0.85, most: 2 } },
  both: { 3: { health: 0.8, harm: 0.85, most: 2 } },
};
/** A stronghold in the Mushroom Hollow for three or more. Four people lost nearly every fight there with their first weapons. */
export const HOLLOW_GROUP: Fit = { health: 0.7, harm: 0.6, most: 2 };
/** helpers: whether somebody with a shield is there, and somebody with a weapon that heals friends, 0 to 2. */
export const fitWithout = (people: number, helpers: number): Fit | undefined => WITHOUT[helpers > 1 ? 'both' : helpers ? 'one' : 'none'][people > 3 ? 4 : 3];
/** At most so many live in a usual home for somebody alone, and in a stronghold for one and for two: the first ones of it, so its leader is always there. */
export const MOST_FOR = { home: 3, strong: { 1: 3, 2: 4 } as { readonly [people: number]: number } };

/** How many people can go to such places together now. Whoever is still on the first trail can't, and would only make the fights of their friends far away harder: a level 6 home took 57% of somebody's health instead of 32%. Where everyone is on it, all of them count. */
export function fightersIn(adventure: Adventure): number {
  const { players } = adventure;
  if (players.size < 2) return players.size;
  let past = 0;
  for (const player of players.values()) if (!isOnOwn(adventure, player)) past++;
  return past || players.size;
}
/** For how many people places are made now: one, two, or three for any more. */
export const peopleIn = (adventure: Adventure): number => Math.min(3, Math.max(1, fightersIn(adventure)));
/** Makes one that nobody has touched yet right for so many people. group: what it is for three or more. Says whether that changed anything. */
export function fitTo(imp: Imp, place: Place, people: number, gear = true, group?: Fit): boolean {
  const fit = people < 3 ? FITS[place][people as 1 | 2] : group;
  if (imp.fit === fit) return false;
  imp.lasts = (imp.lasts ?? 1) * (fit?.health ?? 1) / (imp.fit?.health ?? 1);
  if (fit) imp.fit = fit; else delete imp.fit;
  imp.hp = fullHealth(kindOf(imp), imp, gear);
  return true;
}
/** How many may attack the same person at once, where this one comes from. */
export const atOnce = ({ fit }: Pick<Imp, 'fit'>): number => Math.min(REMADE.most, fit?.most ?? Infinity);
