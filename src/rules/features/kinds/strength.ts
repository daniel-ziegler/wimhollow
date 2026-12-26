// How much stronger the Mushroom Hollow's enemies are in Alpha 1.0, where people have gear. Bosses aren't in this.
import type { Kind } from './kind';

/** Health and damage of every kind that lives in the Hollow, next to the numbers in its own file. */
export const HOLLOW_WITH_GEAR = { health: 2.5, damage: 1.5 } as const;
const PLAIN = { health: 1, damage: 1 } as const;
/** gear: whether the world has gear. */
export const strengthOf = (kind: Kind, gear: boolean): { readonly health: number; readonly damage: number } => (gear && kind.hollow ? HOLLOW_WITH_GEAR : PLAIN);
/** Its health when nothing has hurt it. */
export const fullHealth = (kind: Kind, imp: { readonly form: number }, gear: boolean): number => (kind.full?.(imp) ?? kind.hp) * strengthOf(kind, gear).health;
