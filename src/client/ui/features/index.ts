// The screens of every feature that has some. A feature without any here can add a file and a line.
import type { FeatureName } from '../../../rules/features';
import { abilities } from './abilities';
import { bag } from './bag';
import { bellstilt } from './bellstilt';
import { bosses } from './bosses';
import { building } from './building';
import { cairns } from './cairns';
import { combat } from './combat';
import { crags } from './crags';
import { crafting } from './crafting';
import { crow } from './crow';
import { dash } from './dash';
import { ending } from './ending';
import { farming } from './farming';
import { folk } from './folk';
import { gathering } from './gathering';
import { gear } from './gear';
import { goals } from './goals';
import { hogs } from './hogs';
import { honey } from './honey';
import { fireball } from './fireball';
import { levels } from './levels';
import { map } from './map';
import { mist } from './mist';
import { offhandIdeas } from './offhand-ideas';
import { patchwork } from './patchwork';
import { placing } from './placing';
import { puzzle } from './puzzle';
import { ruin } from './ruin';
import type { StartScreen } from './screen';
import { storage } from './storage';
import { testing } from './testing';
import { toad } from './toad';
import { waves } from './waves';
import { wim } from './wim';

/** In this order they hear of a press. The mist comes first, because someone asleep does nothing. The board comes before the bag, which gives it a place. The puzzle comes before building, so that the wand is quiet at a garden, and the cairns before the bag, because both use the number keys. The ruin, Wim and the hogs come before combat, so that a click can read the tablet, talk or pet one. */
export const FEATURE_SCREENS: { readonly [F in FeatureName]?: StartScreen } = { mist, cairns, patchwork, bag, crafting, puzzle, crow, ruin, wim, folk, building, placing, farming, hogs, combat, fireball, dash, abilities, offhandIdeas, storage, waves, honey, toad, bosses, ending, bellstilt, crags, gathering, gear, goals, map, levels, testing };
