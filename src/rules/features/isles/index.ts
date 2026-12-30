// The page where enemy camps are tried, each on a small island of its own (/?test=camps). Only for a world that runs in one page: a server never has that land.
// To add a camp: its ground in isles-land.ts, a file here that says what stands and lives there, and a line in CAMPS.
import type { Adventure } from '../../adventure';
import { GROUNDS, onIsle, type IsleId } from '../../isles-land';
import { useDread } from '../kinds/dread';
import { impsIn, rouse, standUp } from '../combat';
import type { Feature } from '../feature';
import { guardsIt, OPENERS } from '../regions';
import type { Thing } from '../../things';
import { prepareFeel, sewnFeel, wearFeel, type SewnId } from '../feel-try';
import type { Player } from '../../world';
import { court } from './court';
import { den } from './den';
import { harbour } from './harbour';
import { lamps } from './lamps';
import { quiet } from './quiet';
import { Stage, TRIED, type Camp } from './stage';
import { lair, pier, ring, supper } from './small';
import { terraces } from './terraces';
import { beds, brothers, shields, well } from './ideas';
import { town } from './town';
import { watch } from './watch';

export const CAMPS: { readonly [I in IsleId]: Camp } = { watch, lamps, quiet, harbour, terraces, den, court, supper, pier, ring, lair, town, shields, well, brothers, beds };
/** From the one that a good group gets through most easily to the one it hardly ever does, as measured by the league. */
export const IN_ORDER: readonly IsleId[] = ['quiet', 'watch', 'ring', 'supper', 'pier', 'terraces', 'lair', 'den', 'beds', 'shields', 'well', 'lamps', 'harbour', 'brothers', 'town', 'court'];
const stages = new WeakMap<Adventure, Stage>();
export const stageOf = (adventure: Adventure) => stages.get(adventure) ?? null;

/** Good gear for this part of the game: yours, and another for each friend. All other gear is in the bag. */
const SETS: readonly SewnId[] = ['keen', 'panel5', 'quick', 'keen'];
export function dressForCamps(adventure: Adventure, player: Player, friend: number) { prepareFeel(adventure, player); wearFeel(adventure, player, sewnFeel(SETS[friend % SETS.length]!)); }

/** Everyone goes to the way into this camp, with all of their health, and the camp is as it is at night. ranks: so many higher or lower than it is meant to be. scary: with the Elites of kinds/dread.ts. */
export function enter(adventure: Adventure, id: IsleId, ranks = 0, scary = true) {
  useDread(scary);
  TRIED.ranks = Math.max(-3, Math.min(5, Math.round(ranks) || 0));
  stages.get(adventure)?.clear();
  OPENERS.set(adventure, (player, thing) => openChest(adventure, player, thing));
  const { x, z } = onIsle(id, GROUNDS[id].begins);
  [...adventure.players.values()].forEach((p, i) => { standUp(adventure, p); adventure.moveTo(p, x + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.9, z); });
  stages.set(adventure, new Stage(adventure, id, CAMPS[id]));
}

function openChest(adventure: Adventure, player: Player, thing: Thing) {
  const stage = stages.get(adventure), chest = stage?.chests.get(thing.id);
  if (!stage || !chest || thing.state.open) return;
  const no = chest.shut?.(), guards = [...impsIn(adventure).values()].filter(imp => guardsIt(imp, thing, Number(thing.state.near) || undefined));
  if (no) { adventure.say(player, no); return; }
  if (guards.length) {
    adventure.say(player, guards.length === 1 ? 'One enemy still guards this chest.' : `${guards.length} enemies still guard this chest.`);
    adventure.news('regions', { shut: thing.id }); rouse(adventure, guards, player);
    return;
  }
  adventure.change(thing, { open: true, until: adventure.now + 1e9 });
  if (chest.gives) stage.give(chest.gives);
  chest.opened?.();
}

export const isles: Feature = {
  testing: true, gear: true,
  step(adventure) { stages.get(adventure)?.step(); },
};
