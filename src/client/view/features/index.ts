// The drawing of every feature. A feature without any here can add a file and a line.
import type { ThingKind } from '../../../rules/things';
import { bag } from './bag';
import { bellstilt } from './bellstilt';
import { bosses } from './bosses';
import { building } from './building';
import { cairns } from './cairns';
import { chest } from './chest';
import { combat } from './combat';
import { crags } from './crags';
import { crafting } from './crafting';
import { crow } from './crow';
import { dash } from './dash';
import { elements } from './elements';
import { fireball } from './fireball';
import { gathering } from './gathering';
import { goals } from './goals';
import { guard } from './guard';
import { healing } from './healing';
import { hogs } from './hogs';
import { hollow } from './hollow';
import { honey } from './honey';
import { levels } from './levels';
import { mist } from './mist';
import { placing } from './placing';
import { plants } from './plants';
import { puzzle } from './puzzle';
import { ruin } from './ruin';
import type { FeatureViews, ThingShape } from './scene';
import { storage } from './storage';
import { testing } from './testing';
import { toad } from './toad';
import { waves } from './waves';
import { wim } from './wim';

<<<<<<< HEAD
export const FEATURE_VIEWS: FeatureViews = { puzzle, cairns, crow, chest, gathering, plants, placing, combat, dash, crafting, building, storage, waves, honey, hogs, hollow, ruin, mist, bag, toad, bosses, fireball, elements, bellstilt, crags, goals, wim, levels, testing };
=======
export const FEATURE_VIEWS: FeatureViews = { puzzle, cairns, crow, chest, gathering, plants, placing, combat, dash, crafting, building, storage, waves, honey, hogs, hollow, ruin, mist, bag, toad, bosses, fireball, elements, bellstilt, goals, wim, guard, healing, levels, testing };
>>>>>>> origin/prototype
/** TypeScript complains here if a kind in rules/things.ts has no shape. */
export const THING_SHAPES: Record<ThingKind, ThingShape> = {
  ...puzzle.shapes, ...cairns.shapes, ...chest.shapes, ...gathering.shapes, ...plants.shapes, ...crafting.shapes, ...building.shapes, ...storage.shapes, ...ruin.shapes, ...testing.shapes, ...wim.shapes, ...levels.shapes,
};
