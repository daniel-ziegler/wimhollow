// The drawing of every feature. A feature without any here can add a file and a line.
import type { ThingKind } from '../../../rules/things';
import { building } from './building';
import { cairns } from './cairns';
import { chest } from './chest';
import { combat } from './combat';
import { crafting } from './crafting';
import { gathering } from './gathering';
import { hollow } from './hollow';
import { plants } from './plants';
import { puzzle } from './puzzle';
import type { FeatureViews, ThingShape } from './scene';
import { testing } from './testing';
import { waves } from './waves';

export const FEATURE_VIEWS: FeatureViews = { puzzle, cairns, chest, gathering, plants, combat, crafting, building, waves, hollow, testing };
/** TypeScript complains here if a kind in rules/things.ts has no shape. */
export const THING_SHAPES: Record<ThingKind, ThingShape> = {
  ...puzzle.shapes, ...cairns.shapes, ...chest.shapes, ...gathering.shapes, ...plants.shapes, ...crafting.shapes, ...building.shapes, ...testing.shapes,
};
