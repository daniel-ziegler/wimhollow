// Builds to go after, on trial with shadow: a material teaches what it is for, what lives in the Shelf Stumps is covered in shadow and drops moon moss, and two camps have a chest with something for it.
// Only in the lab for now: it does nothing until `startBuilds` is called, which a page does for `&builds` in its address (client/alone.ts). What belongs to a build is in rules/builds.ts, and its page in client/ui/features/builds.ts.
import { changeOld } from './trader';
import type { Adventure, Note } from '../adventure';
import { BUILD_CAMPS, BUILDS, BY_MATERIAL, HAS_STALL, isPiece, IDEAS, isIdea, STITCHES, SURE, SURE_IDS, type BuildsNews, type Idea, type IdeaId, type SureId } from '../builds';
import type { Wood } from '../chopping';
import { listItems, type Items } from '../items';
import type { Ore } from '../mining';
import { far } from '../numbers';
import type { Thing } from '../things';
import type { Player } from '../world';
import { placeOf } from './area-mix';
import { FELLED } from './chopping';
import { impsIn, KILLED, spawnFoe } from './combat';
import type { Feature } from './feature';
import { closedWithGear, hidden } from './gathering';
import type { Spot } from './gathering-spots';
import { isFrom } from './kinds/ranks';
import { BROKE } from './mining';
import { staysShut } from './chest';
import { CHEST, TRIED } from './regions';

/** How near somebody has to be for a camp's guards to come, and how far shadow is looked for. */
const COMES = 24, SEES = 40, EVERY = 500, /** How often a weaker enemy has moss. Veterans always do, and Elites two. */ MOSS = 0.4;
interface Trial { next: number; dark: string; readonly stall: boolean; /** By person: how many trees and rocks they had without each of the finds that become certain. */ readonly tries: Map<string, Record<SureId, number>>; /** By person, only with `&choice`: what they work toward, and how far each is. */ readonly works: Map<string, { work: IdeaId | null; made: { [I in IdeaId]?: number } }> | null; camps: { id: string; chest: Thing; guards: Set<number> | null }[] }
const trials = new WeakMap<Adventure, Trial>();

/** Room for a chest and those around it, as close to a point as there is. */
function roomNear(adventure: Adventure, [x, z]: readonly [number, number]): Spot | null {
  const { land } = adventure, closed = closedWithGear(adventure);
  for (let i = 0; i < 900; i++) {
    const a = i * 2.4, out = Math.sqrt(i) * 1.1, at = { x: Math.round(x + Math.sin(a) * out) + 0.5, z: Math.round(z + Math.cos(a) * out) + 0.5 };
    if (!hidden(land, at.x, at.z) && !closed.some(k => far(k, at) < k.radius + 4) && [0, 1, 2, 3, 4, 5, 6, 7].every(n => [1.2, 3].every(r => land.isFree(at.x + Math.sin(n * 0.785) * r, at.z + Math.cos(n * 0.785) * r, 0.4)))) return at;
  }
  return null;
}
/** Takes the pieces away again that someone has at this stage of the game, for a trial from the beginning. Call it before they are told what they have. */
export function forgetBuilds(adventure: Adventure, player: Player, choice = false) {
  const note = `recipes:${adventure.key(player)}`, own = adventure.recall(note), bag = adventure.bag(player);
  if (Array.isArray(own)) adventure.remember(note, own.filter(id => !isPiece(String(id))));
  for (const { pieces } of BUILDS) for (const { patch } of pieces) if (bag[patch]) adventure.take(player, { [patch]: bag[patch] });
  if (choice) for (const patch of new Set(IDEAS.flatMap((i: Idea) => i.patches))) { const has = adventure.bag(player)[patch]; if (has) adventure.take(player, { [patch]: has }); }
}
/** What people have in the bag as the trial of Ondalo's stall begins: enough for the first backpack, and nothing for what comes after it. */
const BEGINS: Items = { glow_gem: 14, glowcap: 0, reed: 8, branch: 14, beeswax: 3, bell_petal: 0, amber: 0, whirl_feather: 0, bark_curl: 0, birch_wood: 6, owl_feather: 0, moon_moss: 0, blue_silk: 0, blue_amber: 0, star_iron: 0, homeward_button: 0, deeper_backpack: 0 };
/** What each person had of the finds of trees when the last one fell, because those fall out while they cut. */
const HAD = new WeakMap<Player, Items>();
const told = (trial: Trial, dark: readonly number[]) => ({ on: true, dark, stall: trial.stall }) satisfies BuildsNews as unknown as Note;
const triesOf = (adventure: Adventure, trial: Trial, player: Player) => { const key = adventure.key(player); let tries = trial.tries.get(key); if (!tries) trial.tries.set(key, tries = Object.fromEntries(SURE_IDS.map(id => [id, 0])) as Record<SureId, number>); return tries; };
function tellLeft(adventure: Adventure, trial: Trial, player: Player) {
  const tries = triesOf(adventure, trial, player);
  adventure.news('builds', { left: Object.fromEntries(SURE_IDS.map(id => [id, SURE[id].after - tries[id]])) as Record<SureId, number> } satisfies BuildsNews as unknown as Note, player);
}
const workOf = (adventure: Adventure, trial: Trial, player: Player) => { const key = adventure.key(player); let work = trial.works?.get(key); if (trial.works && !work) trial.works.set(key, work = { work: null, made: {} }); return work; };
function tellWork(adventure: Adventure, trial: Trial, player: Player, done?: IdeaId) { const work = workOf(adventure, trial, player); if (work) adventure.news('builds', { work: work.work, made: { ...work.made }, ...(done && { done }) } satisfies BuildsNews as unknown as Note, player); }
/** Brings what someone works toward closer, twice as fast in its home, and gives it once it is done. Nothing is lost while they work toward something else. */
function stitch(adventure: Adventure, trial: Trial, player: Player, many: number, at: Spot) {
  const mine = workOf(adventure, trial, player), idea = (IDEAS as readonly Idea[]).find(i => i.id === mine?.work) as (Idea & { id: IdeaId }) | undefined;
  if (!mine || !idea || !many) return;
  const now = (mine.made[idea.id] ?? 0) + many * (idea.home && placeOf(adventure.land, at) === idea.home ? 2 : 1);
  mine.made[idea.id] = Math.min(STITCHES.needs, now);
  if (now < STITCHES.needs) { tellWork(adventure, trial, player); return; }
  mine.work = null;
  for (const patch of idea.patches) if (!adventure.bag(player)[patch]) { adventure.learnFor(player, patch); adventure.give(player, { [patch]: 1 }); adventure.news('bag', { got: patch, many: 1 }, player); }
  tellWork(adventure, trial, player, idea.id);
}
/** player: who begins here, and gets a workbench beside them. stall: Ondalo has patches, and people begin with little in the bag. */
export function startBuilds(adventure: Adventure, player: Player, { stall = false, choice = false } = {}) {
  const trial: Trial = { next: 0, dark: '', camps: [], stall, tries: new Map(), works: choice ? new Map() : null }, bag = adventure.bag(player);
  if (stall) for (const [item, many] of Object.entries(BEGINS) as [keyof Items, number][]) { const more = many - (bag[item] ?? 0); if (more > 0) adventure.give(player, { [item]: more }); else if (more < 0) adventure.take(player, { [item]: -more }); }
  for (const { id, near, choice: only } of BUILD_CAMPS) {
    if (only && !choice) continue;
    const at = roomNear(adventure, near);
    if (!at) continue;
    adventure.clearGround(at.x, at.z);
    trial.camps.push({ id, chest: adventure.add('camp_chest', at.x, at.z, { region: id }), guards: null });
  }
  HAD.set(player, { ...adventure.bag(player) });
  const bench = roomNear(adventure, [player.x + 3, player.z - 2]);
  if (bench) adventure.add('workbench', bench.x, bench.z);
  trials.set(adventure, trial); BY_MATERIAL.add(adventure); if (stall) { HAS_STALL.add(adventure); changeOld(adventure, player); }
  adventure.news('builds', told(trial, []));
  tellLeft(adventure, trial, player); tellWork(adventure, trial, player);
  TRIED.set(adventure, (player, chest) => openCamp(adventure, trial, player, chest));
}
/** False for a chest that isn't one of these. */
function openCamp(adventure: Adventure, trial: Trial, player: Player, chest: Thing): boolean {
  const camp = trial.camps.find(c => c.chest.id === chest.id), what = BUILD_CAMPS.find(c => c.id === camp?.id);
  if (!camp || !what) return false;
  if (chest.state.open) return true;
  const left = [...impsIn(adventure).values()].filter(imp => camp.guards?.has(imp.id) && imp.state !== 'dead').length;
  if (!camp.guards || left) { adventure.say(player, left === 1 ? 'One enemy still guards this chest.' : `${left || what.guards.length} enemies still guard this chest.`); staysShut(adventure, chest); return true; }
  adventure.change(chest, { open: true, until: adventure.now + CHEST.back });
  for (const one of adventure.players.values()) if (far(one, chest) < CHEST.shares) stitch(adventure, trial, one, STITCHES.chest, chest);
  for (const one of adventure.players.values()) if (far(one, chest) < CHEST.shares) { adventure.give(one, what.gives); for (const [item, many] of listItems(what.gives)) adventure.news('bag', { got: item, many }, one); }
  return true;
}
/** Whoever has a material for the first time learns what it is for. */
function teach(adventure: Adventure, player: Player) {
  const bag = adventure.bag(player);
  for (const { pieces } of BUILDS) for (const { patch, taughtBy } of pieces) if (bag[taughtBy] && !adventure.hasLearned(player, patch)) adventure.learnFor(player, patch);
}
const inStumps = (adventure: Adventure, at: Spot) => placeOf(adventure.land, at) === 'shelves';
KILLED.push((adventure, player, imp) => {
  const trial = trials.get(adventure);
  if (trial) stitch(adventure, trial, player, isFrom('master', imp.rank) ? STITCHES.master : isFrom('elite', imp.rank) ? STITCHES.elite : isFrom('veteran', imp.rank) ? STITCHES.veteran : 0, imp);
  if (!trial || !inStumps(adventure, imp)) return;
  const many = isFrom('elite', imp.rank) ? 2 : isFrom('veteran', imp.rank) || adventure.random() < MOSS ? 1 : 0;
  if (many) { adventure.give(player, { moon_moss: many }); adventure.news('bag', { got: 'moon_moss', many }, player); }
});

/** One more tree or rock without a find brings it closer, and the last one brings it. `has`: what luck brought this time. */
function tried(adventure: Adventure, player: Player, of: Wood | Ore, has: (item: SureId) => boolean) {
  const trial = trials.get(adventure);
  if (!trial) return;
  const tries = triesOf(adventure, trial, player);
  for (const item of SURE_IDS) {
    if (SURE[item].of !== of) continue;
    tries[item] = has(item) ? 0 : tries[item] + 1;
    if (tries[item] < SURE[item].after) continue;
    tries[item] = 0;
    adventure.give(player, { [item]: 1 }); adventure.news('bag', { got: item, many: 1 }, player);
  }
  tellLeft(adventure, trial, player);
}
FELLED.push((adventure, player, wood) => {
  const bag = adventure.bag(player), had = HAD.get(player) ?? {};
  tried(adventure, player, wood, item => (bag[item] ?? 0) > (had[item] ?? 0));
  HAD.set(player, { ...adventure.bag(player) });
});
BROKE.push((adventure, player, ore, items) => tried(adventure, player, ore, item => Boolean(items[item])));

export const builds: Feature = {
  gear: true,
  ask(adventure, player, { work: to }) {
    const trial = trials.get(adventure), mine = trial && workOf(adventure, trial, player);
    if (!trial || !mine || to !== null && !isIdea(to)) return;
    mine.work = to; tellWork(adventure, trial, player);
  },
  joined(adventure, player) { const trial = trials.get(adventure); if (trial) { adventure.news('builds', told(trial, []), player); tellLeft(adventure, trial, player); tellWork(adventure, trial, player); } },
  step(adventure) {
    const trial = trials.get(adventure);
    if (!trial || adventure.now < trial.next) return;
    trial.next = adventure.now + EVERY;
    const people = [...adventure.players.values()], imps = impsIn(adventure);
    if (!trial.stall) for (const player of people) teach(adventure, player);
    for (const camp of trial.camps) {
      if (camp.guards && camp.chest.state.open && adventure.now >= Number(camp.chest.state.until) - EVERY) camp.guards = null;
      if (camp.guards || camp.chest.state.open || !people.some(p => far(p, camp.chest) < COMES)) continue;
      const { guards } = BUILD_CAMPS.find(c => c.id === camp.id)!, { x, z } = camp.chest;
      camp.guards = new Set();
      guards.forEach(([kind, rank], i) => { const a = i / guards.length * Math.PI * 2 + 0.6, foe = spawnFoe(adventure, kind, x + Math.sin(a) * 2.6, z + Math.cos(a) * 2.6, null, rank); if (foe) camp.guards!.add(foe.id); });
    }
    const dark = [...imps.values()].filter(imp => imp.state !== 'dead' && people.some(p => far(p, imp) < SEES) && inStumps(adventure, imp)).map(imp => imp.id).sort((a, b) => a - b), said = dark.join();
    if (said !== trial.dark) { trial.dark = said; adventure.news('builds', told(trial, dark)); }
  },
};
