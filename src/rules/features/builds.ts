// Builds to go after, on trial with shadow: a material teaches what it is for, what lives in the Shelf Stumps is covered in shadow and drops moon moss, and two camps have a chest with something for it.
// Only in the lab for now: it does nothing until `startBuilds` is called, which a page does for `&builds` in its address (client/alone.ts). What belongs to a build is in rules/builds.ts, and its page in client/ui/features/builds.ts.
import type { Adventure, Note } from '../adventure';
import { BUILD_CAMPS, BUILDS, BY_MATERIAL, isPiece, type BuildsNews } from '../builds';
import { listItems } from '../items';
import { far } from '../numbers';
import type { Thing } from '../things';
import type { Player } from '../world';
import { placeOf } from './area-mix';
import { impsIn, KILLED, spawnFoe } from './combat';
import type { Feature } from './feature';
import { closedWithGear, hidden } from './gathering';
import type { Spot } from './gathering-spots';
import { isFrom } from './kinds/ranks';
import { CHEST, OPENERS } from './regions';

/** How near somebody has to be for a camp's guards to come, and how far shadow is looked for. */
const COMES = 24, SEES = 40, EVERY = 500, /** How often a weaker enemy has moss. Veterans always do, and Elites two. */ MOSS = 0.4;
interface Trial { next: number; dark: string; camps: { id: string; chest: Thing; guards: Set<number> | null }[] }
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
export function forgetBuilds(adventure: Adventure, player: Player) {
  const note = `recipes:${adventure.key(player)}`, own = adventure.recall(note), bag = adventure.bag(player);
  if (Array.isArray(own)) adventure.remember(note, own.filter(id => !isPiece(String(id))));
  for (const { pieces } of BUILDS) for (const { patch } of pieces) if (bag[patch]) adventure.take(player, { [patch]: bag[patch] });
}
/** player: who begins here, and gets a workbench beside them. */
export function startBuilds(adventure: Adventure, player: Player) {
  const trial: Trial = { next: 0, dark: '', camps: [] };
  for (const { id, near } of BUILD_CAMPS) {
    const at = roomNear(adventure, near);
    if (!at) continue;
    adventure.clearGround(at.x, at.z);
    trial.camps.push({ id, chest: adventure.add('camp_chest', at.x, at.z, { region: id }), guards: null });
  }
  const bench = roomNear(adventure, [player.x + 3, player.z - 2]);
  if (bench) adventure.add('workbench', bench.x, bench.z);
  trials.set(adventure, trial); BY_MATERIAL.add(adventure);
  adventure.news('builds', { on: true, dark: [] } satisfies BuildsNews as unknown as Note);
  OPENERS.set(adventure, (player, chest) => openCamp(adventure, trial, player, chest));
}
/** False for a chest that isn't one of these. */
function openCamp(adventure: Adventure, trial: Trial, player: Player, chest: Thing): boolean {
  const camp = trial.camps.find(c => c.chest.id === chest.id), what = BUILD_CAMPS.find(c => c.id === camp?.id);
  if (!camp || !what) return false;
  if (chest.state.open) return true;
  const left = [...impsIn(adventure).values()].filter(imp => camp.guards?.has(imp.id) && imp.state !== 'dead').length;
  if (!camp.guards || left) { adventure.say(player, left === 1 ? 'One enemy still guards this chest.' : `${left || what.guards.length} enemies still guard this chest.`); return true; }
  adventure.change(chest, { open: true, until: adventure.now + CHEST.back });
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
  if (!trials.has(adventure) || !inStumps(adventure, imp)) return;
  const many = isFrom('elite', imp.rank) ? 2 : isFrom('veteran', imp.rank) || adventure.random() < MOSS ? 1 : 0;
  if (many) { adventure.give(player, { moon_moss: many }); adventure.news('bag', { got: 'moon_moss', many }, player); }
});

export const builds: Feature = {
  gear: true,
  joined(adventure, player) { if (trials.has(adventure)) adventure.news('builds', { on: true, dark: [] } satisfies BuildsNews as unknown as Note, player); },
  step(adventure) {
    const trial = trials.get(adventure);
    if (!trial || adventure.now < trial.next) return;
    trial.next = adventure.now + EVERY;
    const people = [...adventure.players.values()], imps = impsIn(adventure);
    for (const player of people) teach(adventure, player);
    for (const camp of trial.camps) {
      if (camp.guards && camp.chest.state.open && adventure.now >= Number(camp.chest.state.until) - EVERY) camp.guards = null;
      if (camp.guards || camp.chest.state.open || !people.some(p => far(p, camp.chest) < COMES)) continue;
      const { guards } = BUILD_CAMPS.find(c => c.id === camp.id)!, { x, z } = camp.chest;
      camp.guards = new Set();
      guards.forEach(([kind, rank], i) => { const a = i / guards.length * Math.PI * 2 + 0.6, foe = spawnFoe(adventure, kind, x + Math.sin(a) * 2.6, z + Math.cos(a) * 2.6, null, rank); if (foe) camp.guards!.add(foe.id); });
    }
    const dark = [...imps.values()].filter(imp => imp.state !== 'dead' && people.some(p => far(p, imp) < SEES) && inStumps(adventure, imp)).map(imp => imp.id).sort((a, b) => a - b), said = dark.join();
    if (said !== trial.dark) { trial.dark = said; adventure.news('builds', { on: true, dark } satisfies BuildsNews as unknown as Note); }
  },
};
