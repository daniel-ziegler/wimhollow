// Whether Ondalo has his three backpacks here (PACKS in items.ts), made of brook flax, in place of the Deeper Backpack. They are on trial with the rest of his new stall (`&stall`, features/builds.ts).
// They once hung on the older trial of gathering, and went away with it although nobody had chosen that.
import type { Adventure } from './adventure';
import { HAS_STALL } from './builds';

export const hasPacks = (adventure: Adventure) => adventure.gear && HAS_STALL.has(adventure);
