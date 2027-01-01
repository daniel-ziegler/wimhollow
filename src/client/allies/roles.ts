// The three roles of a group, what each wears, and who fills which place. Only for trying fights in the lab.
import { feelOf, sewnFeel, type Feel, type SewnId } from '../../rules/features/feel-try';
import { MAX_PLAYERS } from '../../rules/config';
import type { ItemId } from '../../rules/items';

export const ROLES = ['tank', 'healer', 'damage'] as const;
export type Role = (typeof ROLES)[number];
export const SKILLS = ['average', 'good'] as const;
export type Skill = (typeof SKILLS)[number];
/** How many people a group has, with you. */
export const SIZES = [2, 3, 4] as const;
/** From the address up to as many as fit in a world, `&party=damage.14.good.first`, to see what a whole playtest looks like. */
export type Size = number;
/** first: only a weapon, a pendant and boots, as at the first bosses. later: the second weapons with a few patches. best: whole boards of level 10. */
export const GEARS = ['first', 'later', 'best'] as const;
export type GearStep = (typeof GEARS)[number];
/** mine: what you play yourself. */
export interface Group { mine: Role; size: Size; skill: Skill; gear: GearStep }
export const FIRST_GROUP: Readonly<Group> = { mine: 'damage', size: 4, skill: 'good', gear: 'later' };
/** What you can wear as damage in that gear. */
export const BEST_DAMAGE = [['Sword', 'best_sword'], ['Hammer', 'best_hammer'], ['Bow', 'best_archer']] as const satisfies readonly (readonly [string, SewnId])[];
/** The only group that the bosses after the Tollstorm are tried and measured with: you choose your role, and nothing else. */
export const FULL_GROUP: Readonly<Group> = { ...FIRST_GROUP, gear: 'best' };

/** What someone in this place is called and wears. */
export interface Place { role: Role; name: string; first: ItemId; later: SewnId; best: SewnId }
const PLACES = {
  tank: { role: 'tank', name: 'Tank', first: 'acorn_shield', later: 'party_tank', best: 'best_tank' }, healer: { role: 'healer', name: 'Healer', first: 'bloom_staff', later: 'party_healer', best: 'best_healer' },
  sword: { role: 'damage', name: 'Sword', first: 'thorn_sword', later: 'keen', best: 'best_sword' }, archer: { role: 'damage', name: 'Archer', first: 'willow_bow', later: 'party_archer', best: 'best_archer' },
} as const satisfies Record<string, Place>;
export const wearsIn = (place: Place, gear: GearStep): Feel => (gear !== 'first' ? sewnFeel(place[gear]) : feelOf({ weapon: place.first, offhand: null, pendant: place.role === 'healer' ? 'blue_pendant' : 'yellow_pendant', boots: 'leather_boots', joints: {} })!);
/** What you wear in a role. */
export const feelAs = ({ mine, gear }: Group): Feel => wearsIn(mine === 'damage' ? PLACES.sword : PLACES[mine], gear);
/** Everyone but you: whatever of tank, healer and damage you don't play, and in a group of four one more who deals damage. In a group of two that is only a healer, or a sword beside the healer. */
export function placesFor({ mine, size }: Group): Place[] {
  const all: [Role, Place][] = [['tank', PLACES.tank], ['healer', PLACES.healer], ['damage', PLACES.sword]], rest = all.filter(([role]) => role !== mine).map(([, place]) => place);
  if (size === 2) return [mine === 'healer' ? PLACES.sword : PLACES.healer];
  if (size < 4) return rest;
  // More than four: swords and archers in turn, and with every sixth person another tank or healer.
  const more = Array.from({ length: size - 4 }, (_, i): Place => { const place = i % 6 === 4 ? PLACES.tank : i % 6 === 5 ? PLACES.healer : i % 2 ? PLACES.archer : PLACES.sword; return { ...place, name: `${place.name} ${Math.floor(i / 2) + 2}` }; });
  return [...rest, PLACES.archer, ...more];
}

/** What a group of so many still lacks beside people in these roles: a tank, a healer, a sword and an archer, in that order. */
export function missingPlaces(roles: readonly Role[], size: number): Place[] {
  const all: Place[] = [PLACES.tank, PLACES.healer, PLACES.sword, PLACES.archer];
  for (const role of roles) { const at = all.findIndex(p => p.role === role); if (at >= 0) all.splice(at, 1); }
  return all.slice(0, Math.max(0, size - roles.length));
}

/** The computer's ally for each of these roles, as somebody chose them. */
export const placesOf = (roles: readonly Role[]): Place[] => ROLES.filter(r => roles.includes(r)).map(r => (r === 'damage' ? PLACES.sword : PLACES[r]));

const isOne = <T extends string>(all: readonly T[], value: unknown): value is T => (all as readonly unknown[]).includes(value);
/** Reads "healer.4.good.first", in any order and with parts left out, or what a page asked for. Null for anything else. */
export function groupOf(asked: unknown): Group | null {
  if (typeof asked !== 'string') return null;
  const group = { ...FIRST_GROUP };
  for (const word of asked.split('.')) if (isOne(ROLES, word)) group.mine = word; else if (isOne(SKILLS, word)) group.skill = word; else if (isOne(GEARS, word)) group.gear = word; else if (/^\d+$/.test(word) && Number(word) >= SIZES[0] && Number(word) <= MAX_PLAYERS) group.size = Number(word); else return null;
  return group;
}
export const groupText = ({ mine, size, skill, gear }: Group) => `${mine}.${size}.${skill}.${gear}`;
