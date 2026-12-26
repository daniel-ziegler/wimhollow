// XP, levels and shrines, in worlds with gear. So far only what the other features ask for: everyone is at level 1, and XP goes nowhere.
import type { Adventure } from '../adventure';
import type { Player } from '../world';

export const MOST_LEVEL = 10;
/** The XP that it takes to get from this level to the next. */
export const xpFor = (level: number) => 50 * level;
/** What people do for it. The spec says how much each gives. */
export type XpFor = 'gather' | 'harvest' | 'fight' | 'puzzle' | 'make';

export const levelOf = (_adventure: Adventure, _player: Player): number => 1;
/** How many pockets someone's board has: 2 to begin with, and one more for each level. */
export const pocketsOf = (adventure: Adventure, player: Player): number => 1 + levelOf(adventure, player);
/** Call this wherever someone earns XP. Without gear it does nothing. */
export function gainXp(_adventure: Adventure, _player: Player, _amount: number, _why: XpFor): void { /* The levels step fills this in. */ }
