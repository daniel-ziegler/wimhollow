// The drawing of every feature. A feature without any here can add a file and a line.
import type { ThingKind } from '../../../rules/things';
import { bag } from './bag';
import { bellstilt } from './bellstilt';
import { between } from './between';
import { bosses } from './bosses';
import { buckle } from './buckle';
import { building } from './building';
import { cairns } from './cairns';
import { canoe } from './canoe';
import { chest } from './chest';
import { combat } from './combat';
import { crags } from './crags';
import { chopping } from './chopping';
import { slicing } from './slicing';
import { cooking } from './cooking';
import { crafting } from './crafting';
import { crow } from './crow';
import { dash } from './dash';
import { echoes } from './echoes';
import { elements } from './elements';
import { ending } from './ending';
import { farming } from './farming';
import { fireball } from './fireball';
import { folk } from './folk';
import { food } from './food';
import { gathering } from './gathering';
import { goals } from './goals';
import { guard } from './guard';
import { healing } from './healing';
import { hogs } from './hogs';
import { hollow } from './hollow';
import { honey } from './honey';
import { nets } from './nets';
import { levels } from './levels';
import { mining } from './mining';
import { mist } from './mist';
import { placing } from './placing';
import { plants } from './plants';
import { puzzle } from './puzzle';
import { regions } from './regions';
import { finds } from './finds';
import { release } from './release';
import { revive } from './revive';
import { rightClicks } from './right-clicks';
import { moreRightClicks } from './right-clicks-more';
import { offhands } from './offhands';
import { shieldThrow } from './shield-flight';
import { ruin } from './ruin';
import { bow } from './bow';
import { greatsword } from './greatsword';
import { spear } from './spear';
import { tiers } from './tiers';
import type { FeatureViews, ThingShape } from './scene';
import { stacks } from './stacks';
import { storage } from './storage';
import { testing } from './testing';
import { toad } from './toad';
import { market } from './market';
import { trader } from './trader';
import { waves } from './waves';
import { wim } from './companion';

/** In this order. Combat sets how people stand, so whatever else holds them comes after it. Mining and the canoe come last, because whoever mines holds a pickaxe and not their weapon. */
export const FEATURE_VIEWS: FeatureViews = { puzzle, cairns, crow, chest, gathering, plants, placing, combat, rightClicks, moreRightClicks, farming, cooking, slicing, between, revive, release, dash, crafting, building, storage, waves, honey, nets, hogs, hollow, regions, finds, ruin, mist, bag, toad, bosses, fireball, stacks, elements, bellstilt, crags, ending, goals, wim, folk, food, guard, healing, levels, testing, buckle, echoes, bow, greatsword, spear, tiers, offhands, shieldThrow, trader, market, mining, chopping, canoe };
/** TypeScript complains here if a kind in rules/things.ts has no shape. */
export const THING_SHAPES: Record<ThingKind, ThingShape> = {
  ...puzzle.shapes, ...cairns.shapes, ...chest.shapes, ...gathering.shapes, ...plants.shapes, ...farming.shapes, ...cooking.shapes, ...slicing.shapes, ...canoe.shapes, ...trader.shapes, ...market.shapes, ...crafting.shapes, ...building.shapes, ...storage.shapes, ...ruin.shapes, ...regions.shapes, ...finds.shapes, ...testing.shapes, ...levels.shapes, ...mining.shapes, ...chopping.shapes,
};
