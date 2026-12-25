// Every feature of the prototype. Each one is a file of its own, and only that feature's owner changes it.
import { bag } from './bag';
import { bellstilt } from './bellstilt';
import { building } from './building';
import { cairns } from './cairns';
import { chest } from './chest';
import { combat } from './combat';
import { crafting } from './crafting';
import { dash } from './dash';
import { ending } from './ending';
import type { Feature } from './feature';
import { gathering } from './gathering';
import { gear } from './gear';
import { hogs } from './hogs';
import { hollow } from './hollow';
import { honey } from './honey';
import { mist } from './mist';
import { plants } from './plants';
import { puzzle } from './puzzle';
import { ruin } from './ruin';
import { storage } from './storage';
import { testing } from './testing';
import { toad } from './toad';
import { waves } from './waves';

export type { Feature } from './feature';
export const FEATURES = { puzzle, cairns, ruin, chest, gear, gathering, plants, combat, dash, crafting, building, storage, waves, honey, hogs, hollow, mist, bag, toad, ending, bellstilt, testing } as const satisfies Record<string, Feature>;
export type FeatureName = keyof typeof FEATURES;
export const isFeatureName = (value: unknown): value is FeatureName => typeof value === 'string' && Object.hasOwn(FEATURES, value);
