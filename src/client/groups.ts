// Who is in your group, as this browser knows it. The rules are in rules/features/groups.ts, the list in ui/features/groups.ts.
import type { GroupsNews } from '../rules/features/groups';
import type { Game } from './game';

export interface Mates { members: readonly { id: number | null; name: string }[]; /** Who asks you into their group, and until when that waits, by the clock of the page. */ asked: { from: number; until: number } | null }
const all = new WeakMap<Game, Mates>();
export const matesOf = (game: Game): Mates => all.get(game) ?? all.set(game, { members: [], asked: null }).get(game)!;
export const isMate = (game: Game, id: number): boolean => matesOf(game).members.some(m => m.id === id);
export function hearGroups(game: Game, news: GroupsNews) {
  const mates = matesOf(game);
  if ('members' in news) mates.members = news.members; else mates.asked = news.asked && { from: news.asked.from, until: performance.now() + news.asked.ms };
}
