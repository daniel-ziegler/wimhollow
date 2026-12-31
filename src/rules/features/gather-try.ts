// Trying gathering, only in the lab. `prepareGathering` turns all of it on in a world (rules/gathers.ts), which a page does for `&gather` in its address (client/alone.ts), and the page for crafting for its own lines (yard-try.ts). Nothing of it is anywhere else.
import type { Adventure } from '../adventure';
import { FROM, KNACK, knacksAt, levelAt, bigsOf } from '../professions';
import type { Player } from '../world';
import { listItems, type ItemId } from '../items';
import { CROPS } from '../crops';
import { AXE_IDS, isHeld, treesOf, type Wood } from '../chopping';
import { PICK_IDS } from '../mining';
import type { Thing } from '../things';
import { FROM_PARTS } from '../teaches';
import { isGathering, setGathering } from '../gathers';
import { far } from '../numbers';
import { layRareTrees } from './chopping';
import { setOuting } from './found';
import { hidden, layFlax } from './gathering';
import { plantAll } from './wild-crops';
import { layDeepRocks } from './mining';
import { placeOf } from './area-mix';
import { layGlowcaps, sproutSooner } from './sprouts';
import { hasten } from './yard-try';
import { keepPicked, learnedOf, pickedBy, setLearned, tellLearned } from './skills';

/** In the order in which each big level offers them. */
export const WAYS = ['Chains', 'Runs', 'The hunt', 'Staying out'] as const;
/** Where the panel can take people: to the plant for bags, a rare tree and a new rock, and back to where they began. */
export const PLACES = { flax: 'Brook flax', birch: 'A green tree', oak: 'A purple tree', silver: 'A silver rock', golden: 'A Golden Tree', rose: 'Rose quartz', caps: 'Glowcaps in the Glowing Deeps', meadow: 'Star berries', beets: 'Heartbeets', start: 'Back to the start' } as const;
type PlaceId = keyof typeof PLACES;
/** Axe and pickaxe of one material each, from the worst to the best, to feel what each makes of the harder trees and rocks. */
export const KITS = ['Stone', 'Amber', 'Silver', 'Rose', 'Night'] as const;
/** go: one of PLACES. tools: one of KITS, by its number. almost: one point short of the next level. way: every knack of this one that the level has. long: as if they had been out for long. haul: PILES. farmer: a level of farming. garden: planters with frames and seeds, right here. hour: as if one had gone by for all that grows. */
export interface GatherAsk { level?: unknown; almost?: unknown; way?: unknown; go?: unknown; long?: unknown; haul?: unknown; tools?: unknown; farmer?: unknown; garden?: unknown; hour?: unknown }
/** What the panel hands out at once, to see how large your stacks are. */
const PILES = { branch: 150, stone: 150, amber: 75, birch_wood: 75, glowcap: 45 } as const;
/** Where they began, for each world that has the panel. */
const trying = new WeakMap<Adventure, { x: number; z: number }>();
export const isTrying = (adventure: Adventure) => trying.has(adventure);
/** Before anyone is there: the world has all of it from now on, with what only grows and stands there then. */
export function prepareGathering(adventure: Adventure) {
  if (isGathering(adventure)) return;
  plantAll(adventure);
  setGathering(adventure, true); layFlax(adventure); layRareTrees(adventure); layDeepRocks(adventure); layGlowcaps(adventure);
}
/** What somebody needs to try it. Given before they see anything, so that the recipes it teaches bring no big card at the start. */
export function kitForGathering(adventure: Adventure, player: Player) {
  adventure.give(player, { axe_silver: 1, pick_silver: 1, thorn_sword: 1, leather_boots: 1, glow_gem: 20, branch: 30, amber: 9, dawnsilver: 6 });
  for (const [part] of listItems(adventure.bag(player))) for (const recipe of FROM_PARTS[part] ?? []) adventure.learnAll(recipe);
  // None counts as new, or the bag would open on its recipes and not where the levels are.
  adventure.receive(player, { t: 'ask', feature: 'bag', ask: { old: adventure.recipesOf(player) } });
}
/** A workbench close by, so that nobody has to go back to craft a bag or a tool. Not so close that E means it and not the tree. */
function bringBench(adventure: Adventure, player: Player) {
  if (adventure.thingsOf('workbench').some(bench => far(bench, player) < 12)) return;
  for (const [dx, dz] of [[4, 3], [-4, 3], [3, -4], [-3, -4], [5, 0], [0, 5], [-5, 0], [0, -5]] as const) { const spot = adventure.spotFor('workbench', player.x + dx, player.z + dz); if (spot) { adventure.add('workbench', spot.x, spot.z); return; } }
}
/** So close that E means it right away. */
const NEXT_TO: Readonly<Record<PlaceId, number>> = { flax: 0.5, birch: 0.85, oak: 0.85, silver: 1.1, golden: 0.85, rose: 1.1, caps: 0.5, meadow: 0.6, beets: 0.6, start: 0 };
function goTo(adventure: Adventure, player: Player, place: PlaceId) {
  const trees = (wood: Wood) => [...treesOf(adventure.land).values()].filter(t => t.wood === wood && !adventure.land.felled.has(t.id) && !isHeld(adventure.land, t));
  const all: readonly { x: number; z: number; state?: Thing['state'] }[] = place === 'birch' || place === 'oak' ? trees(place) : place === 'caps' ? adventure.thingsOf('pickup').filter(t => t.state.item === 'glowcap' && placeOf(adventure.land, t) === 'glow') : place === 'meadow' || place === 'beets' ? adventure.thingsOf(place === 'beets' ? 'wild_heartbeet' : 'wild_starberry') : place === 'flax' ? adventure.thingsOf('pickup').filter(t => t.state.item === 'brook_flax') : place === 'golden' ? adventure.thingsOf('rare_tree').filter(t => t.state.wood === 'golden') : adventure.thingsOf('ore_rock').filter(t => t.state.ore === (place === 'silver' ? 'dawnsilver' : 'rose_quartz'));
  const to = place === 'start' ? trying.get(adventure) : all.filter(t => !t.state?.gone).sort((a, b) => far(a, player) - far(b, player))[0];
  if (!to) return;
  const at = place === 'start' ? to : adventure.land.nearestFree(to.x + NEXT_TO[place], to.z + NEXT_TO[place]);
  adventure.moveTo(player, at.x, at.z); bringBench(adventure, player);
}
const HOUR = 60 * 60_000;
/** One planter for each, in the frame it loves and with its cover, and the seeds for all of them. */
const GARDEN = [['starberry', ''], ['heartbeet', 'hollow'], ['bilberry', 'hollow'], ['glowcap', ''], ['glowcap', 'hollow'], ['edelweiss', 'mountain']] as const;
function layGarden(adventure: Adventure, player: Player) {
  let made = 0;
  for (let i = 0; i < 400 && made < GARDEN.length; i++) {
    const spot = adventure.spotFor('planter', player.x + Math.sin(i * 2.4) * (2 + i * 0.05), player.z + Math.cos(i * 2.4) * (2 + i * 0.05)); if (!spot || hidden(adventure.land, spot.x, spot.z)) continue;
    const [crop, home] = GARDEN[made++]!;
    adventure.add('planter', spot.x, spot.z, { ...(home && { home }), ...(crop === 'glowcap' && { cover: 1 }) });
  }
  const seeds: Partial<Record<ItemId, number>> = {}; for (const [crop] of GARDEN) seeds[CROPS[crop].seed] = (seeds[CROPS[crop].seed] ?? 0) + 2;
  adventure.give(player, { ...seeds, ...(!adventure.bag(player).pail && { pail: 1 }) });
}
export function startGathering(adventure: Adventure, player: Player) {
  trying.set(adventure, { x: player.x, z: player.z });
  bringBench(adventure, player);
  adventure.news('knacks', { panel: true }, player);
}
export function askGathering(adventure: Adventure, player: Player, { level, almost, way, long, go, tools, haul, farmer, garden, hour }: GatherAsk) {
  const from = FROM.gathering, now = learnedOf(adventure, player, 'gathering'), points = typeof level === 'number' ? from[level - 1] : almost === true ? (from[levelAt('gathering', now)] ?? now + 1) - 1 : undefined;
  if (points !== undefined) {
    setLearned(adventure, player, 'gathering', points);
    keepPicked(adventure, player, pickedBy(adventure, player).filter(id => !bigsOf('gathering').some(at => at > levelAt('gathering', points) && knacksAt('gathering', at).includes(id))));
    tellLearned(adventure, player, 'gathering');
  }
  if (typeof way === 'number' && WAYS[way]) {
    const all = bigsOf('gathering'), at = levelAt('gathering', learnedOf(adventure, player, 'gathering'));
    keepPicked(adventure, player, [...pickedBy(adventure, player).filter(id => !all.some(big => knacksAt('gathering', big).includes(id))), ...all.filter(big => big <= at).map(big => knacksAt('gathering', big)[way]!)]);
  }
  if (typeof go === 'string' && Object.hasOwn(PLACES, go)) goTo(adventure, player, go as PlaceId);
  if (typeof tools === 'number' && KITS[tools]) {
    for (const id of [...AXE_IDS, ...PICK_IDS]) { const had = adventure.bag(player)[id] ?? 0; if (had) adventure.take(player, { [id]: had }); }
    adventure.give(player, { [AXE_IDS[tools]!]: 1, [PICK_IDS[tools]!]: 1 });
  }
  if (typeof farmer === 'number' && FROM.farming[farmer - 1] !== undefined) setLearned(adventure, player, 'farming', FROM.farming[farmer - 1]!);
  if (garden === true) layGarden(adventure, player);
  if (hour === true) { hasten(adventure, HOUR); sproutSooner(adventure, HOUR); }
  if (haul === true) adventure.give(player, PILES);
  if (long === true) setOuting(adventure, player, KNACK.out.from);
}
