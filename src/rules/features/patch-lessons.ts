// What people do that brings the next patches: enemies beaten with one on, and Shift. The steps themselves are in patch-steps.ts, which can't load combat.ts, because that one loads it.
import { KILLED } from './combat';
import type { Adventure, Note } from '../adventure';
import { ITEMS } from '../items';
import { LEADS } from '../patch-leads';
import { WAYS } from '../patch-ways';
import type { Player } from '../world';
import type { Feature } from './feature';
import { kindOf } from './kinds';
import { foughtWith, lookAhead, shifted, tellSteps, type LeadsNews } from './patch-steps';
import { LET_GO } from './release';
import { trickFrom, wonWith } from './patch-teacher';
import { hearTour } from './patch-tour';
import { learnTrick, nextFor, trickle, tricksFor } from './teaching';

/** Each enemy counts once, however many people helped. */
const fallen = new WeakSet<object>();
KILLED.push((adventure, _, imp) => {
  if (fallen.has(imp) || adventure.land.map.empty) return;
  fallen.add(imp);
  for (const player of adventure.players.values()) if (imp.hitBy.has(adventure.key(player))) {
    foughtWith(adventure, player);
    if (WAYS.has(adventure)) wonWith(adventure, player);
    const trick = (WAYS.has(adventure) ? trickFrom : learnTrick)(adventure, player, imp.kind, imp.rank);
    if (trick) adventure.say(player, `The ${kindOf(imp).one} taught you its own trick: ${ITEMS[trick].name}!`); else trickle(adventure, player);
  }
});
LET_GO.push(shifted);

/** Where a patch leads to the next one, each person hears which that is, whenever it changes: with their board, their weapon, or an enemy more. */
const told = new WeakMap<Player, string>(), looked = new WeakMap<Adventure, number>();
function tellLeads(adventure: Adventure) {
  if (!LEADS.has(adventure) || adventure.now - (looked.get(adventure) ?? 0) < 300) return;
  looked.set(adventure, adventure.now);
  for (const player of adventure.players.values()) {
    const news: LeadsNews = { next: nextFor(adventure, player), tricks: tricksFor(adventure, player) }, all = JSON.stringify(news);
    if (told.get(player) === all) continue;
    told.set(player, all); adventure.news('patchLessons', news as unknown as Note, player);
  }
}
export const patchLessons: Feature = { gear: true, joined(adventure, player) { told.delete(player); tellSteps(adventure, player); }, step(adventure) { lookAhead(adventure); tellLeads(adventure); }, ask: hearTour };
