// The screens of every feature that has some. A feature without any here can add a file and a line.
import type { FeatureName } from '../../../rules/features';
import { bag } from './bag';
import { building } from './building';
import { cairns } from './cairns';
import { combat } from './combat';
import { crafting } from './crafting';
import { puzzle } from './puzzle';
import type { StartScreen } from './screen';
import { testing } from './testing';
import { waves } from './waves';

export const FEATURE_SCREENS: { readonly [F in FeatureName | 'bag']?: StartScreen } = { bag, crafting, building, combat, puzzle, cairns, waves, testing };
