// Enemy camps with land of their own (camps-land.ts): a stage runs each one while people are near.
// To add a camp: its ground in isles-land.ts, a file here that says what stands and lives there, a line in CAMPS, and its place in CAMP_SITES, on land with a new name.
import type { Adventure } from '../../adventure';
import { staysShut } from '../chest';
import { campAt, type CampSite } from '../../camps-land';
import type { GameIsle } from '../../isles-land';
import { far } from '../../numbers';
import { impsIn, rouse } from '../combat';
import { luckyFind } from '../drops';
import type { Feature } from '../feature';
import { gainXp } from '../levels';
import { guardsIt, OPENERS } from '../regions';
import { clearHorns } from '../views';
import type { Thing } from '../../things';
import type { Player } from '../../world';
import { court } from './court';
import { den } from './den';
import { drill } from './drill';
import { frozen } from './frozen';
import { harbour } from './harbour';
import { beds, brothers, shields, twins, well } from './ideas';
import { barracks, larder } from './late';
import { lamps } from './lamps';
import { band, flock, pass, quarry } from './peaks';
import { puffball } from './puffball';
import { quiet } from './quiet';
import { missedNote, Stage, type Camp, type Missed } from './stage';
import { lair, pier, ring, supper } from './small';
import { terraces } from './terraces';
import { tower } from './tower';
import { town } from './town';
import { watch } from './watch';

export const CAMPS: { readonly [I in GameIsle]: Camp } = { watch, lamps, quiet, harbour, terraces, den, court, supper, pier, ring, lair, town, shields, well, brothers, beds, puffball, tower, drill, barracks, larder, frozen, band, flock, pass, quarry, twins };
/** The camp that a thing belongs to, by its `camp`. */
export const campOf = (id: unknown): GameIsle | null => (typeof id === 'string' && Object.hasOwn(CAMPS, id) ? id as GameIsle : null);
/** A camp is made ready when somebody comes this near to its middle, and taken down once everyone is this far away. Both are beyond what people see. */
const COMES = 46, GOES = 60, /** The way into a large one begins that much further off. */ LARGER = 26;
const largerBy = (id: GameIsle) => (CAMPS[id].size === 'large' ? LARGER : 0);
const stages = new WeakMap<Adventure, Map<GameIsle, Stage>>();
export const stagesOf = (adventure: Adventure): ReadonlyMap<GameIsle, Stage> => stages.get(adventure) ?? new Map();
const sitesOf = (adventure: Adventure): readonly CampSite[] => adventure.land.map.camps ?? [];

function openChest(adventure: Adventure, player: Player, thing: Thing) {
  const stage = stagesOf(adventure).get(thing.state.camp as GameIsle), chest = stage?.chests.get(thing.id);
  if (!stage || !chest || thing.state.open) return;
  const no = chest.shut?.(), guards = [...impsIn(adventure).values()].filter(imp => guardsIt(imp, thing, Number(thing.state.near) || undefined));
  if (no) { adventure.say(player, no); staysShut(adventure, thing); return; }
  if (guards.length) {
    adventure.say(player, guards.length === 1 ? 'One enemy still guards this chest.' : `${guards.length} enemies still guard this chest.`);
    staysShut(adventure, thing); rouse(adventure, guards, player);
    return;
  }
  adventure.change(thing, { open: true });
  stage.openedOne(thing.id);
}

/** What lies or stands there by chance goes, but nothing that people made. */
const STRAY: ReadonlySet<string> = new Set(['landmark', 'pickup', 'ore_rock']);
export const isles: Feature = {
  gear: true,
  open(adventure) {
    if (!sitesOf(adventure).length) return;
    OPENERS.set(adventure, (player, thing) => openChest(adventure, player, thing)); stages.set(adventure, new Map());
    for (const site of sitesOf(adventure)) {
      if (adventure.recall(`camp-built:${site.id}`)) continue;
      for (const thing of [...adventure.things.values()]) if ((STRAY.has(thing.kind) || thing.kind.startsWith('wild_')) && !thing.state.camp && campAt(adventure.land.map, thing.x, thing.z, 0.5) === site) adventure.remove(thing);
      new Stage(adventure, site, CAMPS[site.id], true);
      adventure.remember(`camp-built:${site.id}`, true);
    }
    // Each time, because what grows is not saved, and so that it holds wherever the camps stand.
    clearHorns(adventure);
  },
  joined(adventure, player) {
    for (const stage of stagesOf(adventure).values()) stage.back(player);
    const note = missedNote(adventure.key(player)), missed = adventure.recall(note) as unknown as Missed | null | undefined;
    if (!missed) return;
    const find = missed.rare ? luckyFind(adventure, player) : null;
    adventure.remember(note, null);
    adventure.give(player, { ...missed.items, ...(find && { [find]: 1 }) });
    if (missed.xp) gainXp(adventure, player, missed.xp, 'fight');
    adventure.say(player, `Your friends opened ${missed.xp ? 'the last chest' : 'a chest'} of the camp while you were gone. Your part of it is in your bag.`);
  },
  left(adventure, player) { for (const stage of stagesOf(adventure).values()) stage.left(player); },
  step(adventure) {
    const live = stages.get(adventure);
    if (!live) return;
    for (const site of sitesOf(adventure)) {
      const stage = live.get(site.id), players = [...adventure.players.values()];
      if (!stage) { if (players.some(p => far(p, site) < COMES + largerBy(site.id))) live.set(site.id, new Stage(adventure, site, CAMPS[site.id])); continue; }
      if (players.every(p => far(p, site) > GOES + largerBy(site.id))) { stage.clear(); live.delete(site.id); } else stage.step();
    }
  },
};
