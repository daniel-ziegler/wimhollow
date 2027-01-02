// The enemy camp to clear next, as a goal from level 5 on. No other goal ever named the camps, although they give the most, so people only met them by chance.
// One at a time, for the level and for how many are playing, and only while it is full. All of it comes from CAMPS, so a new camp needs nothing here.
import type { Adventure } from '../adventure';
import { entranceOf } from '../camps-land';
import type { GameIsle } from '../isles-land';
import { far } from '../numbers';
import type { Player } from '../world';
import { CAMPS } from './camp-grounds';
import { noteOf, type Beaten, type Camp } from './camp-grounds/stage';
import { fightersIn } from './kinds/for-few';
import { hasWon } from './ending';
import { levelOf } from './levels';

export interface CampNews { /** Those that are over until nightfall. */ readonly beaten: readonly GameIsle[]; readonly next?: GameIsle }
/** Behind the storm doors, where goals of their own lead. */
const LATE: ReadonlySet<GameIsle> = new Set<GameIsle>(['barracks', 'larder']);
const NUMBERS = ['one', 'two', 'three', 'four'];
/** Camps that one or two people aren't sent to, for each of those numbers: average players won fewer than six of ten fights there (`PLACE=world PAUSE=0.9 PLAY=1 SKILL=average PEOPLE=1,2 npm run balance:crowds`), or it couldn't be measured, as in the Twins. All others ease enough for them (camp-grounds/few-people.ts). Whoever changes a camp's strength measures it again. */
const TOO_HARD: readonly (readonly GameIsle[])[] = [[], ['quiet', 'lamps', 'beds', 'shields', 'court', 'twins'], ['lamps', 'beds', 'shields', 'puffball', 'frozen', 'court', 'town', 'twins']];
/** Whether a camp is for so many people. From three on its own words say so, such as "Two to four". */
function suits(id: GameIsle, { people, group }: Camp, many: number): boolean {
  const hard = TOO_HARD[many];
  if (hard) return !hard.includes(id);
  const said = (people.toLowerCase().match(/\b(one|two|three|four)\b/g) ?? []).map(word => NUMBERS.indexOf(word) + 1);
  return (said[0] ?? 1) <= many && group <= many + 1;
}
/** So many levels below their own a camp may be. */
const BELOW = 2;
/** Which one each was sent to, so that it doesn't change while they walk. */
const sent = new WeakMap<Player, GameIsle>();

export function campNews(adventure: Adventure, player: Player): CampNews | null {
  const sites = adventure.land.map.camps?.filter(site => !LATE.has(site.id)), level = levelOf(adventure, player);
  if (!sites?.length || level < 5 || !hasWon(adventure, player)) return null;
  const isOver = (id: GameIsle) => { const note = adventure.recall(noteOf(id)) as Beaten | undefined; return note?.done === true && adventure.moment < note.until; };
  const beaten = sites.filter(site => isOver(site.id)).map(site => site.id), many = fightersIn(adventure);
  // Not far below their level either: there they would only lose time on the way up.
  const open = sites.filter(({ id }) => !beaten.includes(id) && CAMPS[id].level <= level && CAMPS[id].level >= level - BELOW && suits(id, CAMPS[id], many));
  const most = Math.max(...open.map(({ id }) => CAMPS[id].level)), last = sent.get(player);
  const next = open.find(site => site.id === last) ?? open.filter(({ id }) => CAMPS[id].level === most).sort((a, b) => far(entranceOf(a), player) - far(entranceOf(b), player))[0];
  if (next) sent.set(player, next.id); else sent.delete(player);
  return { beaten, ...(next && { next: next.id }) };
}
