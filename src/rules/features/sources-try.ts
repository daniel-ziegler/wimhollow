// The buttons in the lab that set off one kind of damage at a time (?test=feel&source=joined,hits,quiet), for real, on whoever is nearest.
import type { Adventure } from '../adventure';
import type { Player } from '../world';
import { buildOf, type Element } from './build';
import { enemiesNear, harm, isWeapon, zap } from './combat';
import { strike } from './echoes';
import { dealsAs, type Source } from './sources';
import { soak } from './stacks';

/** ally: a friend's blow. */
export type SetsOff = Exclude<Source, 'life' | 'wind'> | 'ally';
const ALL: readonly SetsOff[] = ['swing', 'ability', 'fire', 'shadow', 'lightning', 'radiance', 'patch', 'food', 'ally'];
export const setsOff = (value: unknown): value is SetsOff => ALL.includes(value as SetsOff);
const ELEMENTS: Partial<Record<SetsOff, Element>> = { fire: 'fire', shadow: 'shadow', lightning: 'lightning', radiance: 'radiance' };

export function setOff(adventure: Adventure, you: Player, what: SetsOff) {
  const near = enemiesNear(adventure, you, 14), [first] = near;
  if (!first) { adventure.say(you, 'Nobody is near. Pick enemies on the right.'); return; }
  const way = (from: { x: number; z: number }, to: { x: number; z: number }) => Math.atan2(to.x - from.x, to.z - from.z), element = ELEMENTS[what];
  if (element) {
    // Lightning goes off once it is full, and the others show from the first stack.
    for (let i = element === 'lightning' ? 12 : 2; i > 0; i--) soak(adventure, you, [element], [{ who: first, damage: element === 'lightning' ? 3 : 8 }]);
  } else if (what === 'swing') dealsAs('swing', () => { zap(adventure, you, first, way(you, first), { damage: 8, stagger: 0, push: 0 }); });
  else if (what === 'ability') dealsAs('ability', () => { for (const who of near.slice(0, 3)) zap(adventure, you, who, way(you, who), { damage: 14, stagger: 0, push: 0 }); });
  else if (what === 'food') dealsAs('food', () => { harm(adventure, you, first, 3); });
  else if (what === 'patch') {
    const { weapon } = buildOf(adventure, you).slots;
    if (weapon && isWeapon(weapon.item)) strike(adventure, you, { item: weapon.item, slot: 'weapon', element: null, dir: way(you, first), to: { x: first.x, z: first.z } }, () => { harm(adventure, you, first, 6); });
  } else {
    const [friend] = [...adventure.players.values()].filter(p => p !== you);
    if (friend) dealsAs('swing', () => { zap(adventure, friend, first, way(friend, first), { damage: 9, stagger: 0, push: 0 }); });
  }
}
