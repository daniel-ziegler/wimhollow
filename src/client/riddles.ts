// What this person knows of the old spirit's riddles, for its shop (ui/riddles.ts). The rules are in rules/features/riddles.ts.
import type { RiddleNews } from '../rules/features/riddles';
import type { Game } from './game';

const all = new WeakMap<Game, RiddleNews>();
export const hearRiddles = (game: Game, news: RiddleNews) => { all.set(game, news); };
export const riddlesOf = (game: Game): RiddleNews => all.get(game) ?? { been: [], own: [] };
