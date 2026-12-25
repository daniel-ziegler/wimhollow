// The drawing of every feature. A feature without any here can add a file and a line.
import type { ThingKind } from '../../../rules/things';
import { bag } from './bag';
import { building } from './building';
import { chest } from './chest';
import { combat } from './combat';
import { crafting } from './crafting';
import { gathering } from './gathering';
import { hollow } from './hollow';
import { plants } from './plants';
import { puzzle } from './puzzle';
import type { FeatureViews, ThingShape } from './scene';
import { storage } from './storage';
import { testing } from './testing';
import { waves } from './waves';

export const FEATURE_VIEWS: FeatureViews = { puzzle, chest, gathering, plants, combat, crafting, building, storage, waves, hollow, bag, testing };
/** TypeScript complains here if a kind in rules/things.ts has no shape. */
export const THING_SHAPES: Record<ThingKind, ThingShape> = {
  ...puzzle.shapes, ...chest.shapes, ...gathering.shapes, ...plants.shapes, ...crafting.shapes, ...building.shapes, ...storage.shapes, ...testing.shapes,
};
