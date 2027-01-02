// The one place for whatever pops up small by itself: recipes from a friend's puzzle, things you were given, a new level.
// It is small, at the lower left above what just came into the bag, takes no click or key, and goes by itself.
// Whatever you unlock for the first time comes up big instead (gift.ts, recipe-card.ts), wherever it came from, because Becca asked for that. Only what a friend unlocked for you is small, because Tobias asked for that.
// In a fight nothing comes up, and what shows then goes away. All of it waits until the fight has been over for a while.
import type { DishId } from '../../rules/dishes';
import type { ItemId, RecipeId } from '../../rules/items';
import { fightOf } from '../fight';
import type { Game } from '../game';
import { choppingOf } from '../chopping/chopping';
import { miningOf } from '../mining/mining';
import type { Given } from './recipe-card';
import './moments.css';

export interface Moment {
  title: string;
  /** Each with its picture as HTML. */
  rows?: readonly { picture: string; name?: string; text?: string; /** What gets better, and what it is then: a line for each. */ gains?: readonly { name: string; value: string }[] }[];
  /** Below the rows. */
  after?: string;
  /** Less than a card: one line without a heading, with only the pictures of its rows. */
  quiet?: boolean;
  /** Called when it comes up. */
  begins?(): void;
  /** It was cut short once and shows for the second and last time. */
  again?: boolean;
}
/** Milliseconds: how long one stays, and more for each letter to read, how long it takes to go, and how long after you were down the next may come. */
const STAYS = 2800, READS = 28, MOST = 7000, GOES = 300, CALMS = 3000;
/** In tiles: with an angry enemy this near, what the fight brought still waits. */
const ANGRY = 12;

const element = document.createElement('div'), waiting: Moment[] = [];
element.id = 'moments'; element.setAttribute('role', 'status');
let now_: { moment: Moment; since: number; until: number; card: HTMLElement } | null = null, fellAt = -Infinity;

function draw({ title, rows = [], after, quiet }: Moment): HTMLElement {
  const card = document.createElement('div'), line = (tag: string, words: string) => { const e = document.createElement(tag); e.textContent = words; return e; };
  card.className = quiet ? 'moment quiet' : 'moment';
  if (quiet) {
    const pictures = document.createElement('i'); pictures.innerHTML = rows.slice(0, 4).map(r => r.picture).join('');
    card.append(pictures, line('span', title));
    return card;
  }
  card.append(line('h2', title));
  if (rows.length) {
    const list = document.createElement('ul');
    for (const row of rows) {
      const li = document.createElement('li'), words = document.createElement('span');
      li.innerHTML = row.picture; if (row.name) words.append(line('b', row.name)); if (row.text) words.append(line('small', row.text));
      for (const { name, value } of row.gains ?? []) { const gain = line('small', `${name} `); gain.className = 'gain'; gain.append(line('b', value)); words.append(gain); }
      li.append(words); list.append(li);
    }
    card.append(list);
  }
  if (after) card.append(line('p', after));
  return card;
}

export const moments = {
  /** Where they stand: ui/features/gathering.ts puts it above its own lines. */
  element,
  tell(moment: Moment) { waiting.push(moment); },
  /** Someone was given this to wear, and what it is good for. ui/features/bag.ts says it together with whatever came with it. */
  got: (_item: ItemId, _now: string): void => {},
  /** A page of the recipe book was found, by whom if it was one person. ui/features/bag.ts shows it like a new recipe. */
  page: (_dish: DishId, _by?: number): void => {},
  /** Shows the big card of a recipe again that came with a choice. ui/features/bag.ts does it. */
  recipe: (_recipe: RecipeId): void => {},
  /** Someone gave you something that you shouldn't miss. ui/features/bag.ts shows it on the big card of a new recipe, which stays until you close it. */
  gift: (_given: Given): void => {},
  /** Whether one of your own still has to come or shows, so that Wim waits with talking. */
  get own() { return waiting.some(m => !m.quiet) || (now_ !== null && !now_.moment.quiet); },
  get empty() { return !waiting.length && !now_; },
  clear() { waiting.length = 0; now_?.card.remove(); now_ = null; fellAt = -Infinity; },
  /** Whether you are in a fight, or were a moment ago. won: for what the fight itself brought, which only waits until no enemy is left. */
  inFight(game: Game, now: number, won = false): boolean {
    const fight = fightOf(game);
    if (fight.isDown) fellAt = now;
    if (won) {
      const { x, z } = game.position, near = fight.nearest(x, z, ANGRY, true);
      return fight.isDown || fight.hunted(game.you, x, z) || (near !== null && !(near === fight.boss && fight.boss.resting));
    }
    return now - fellAt < CALMS || fight.inCombat;
  },
  /** Whether something big would be in the way: in a fight, and while people time their blows at a tree or a rock. Finds teach recipes, so that is when their cards come. */
  inTheWay(game: Game, now: number, won = false): boolean { return moments.inFight(game, now, won) || choppingOf(game).working || miningOf(game).working; },
  /** Call it for every picture. covered: something else fills the screen. */
  frame(now: number, game: Game, covered: boolean) {
    const waits = moments.inTheWay(game, now) || covered;
    if (now_ && waits && now < now_.until) {
      // Whoever has seen most of it doesn't need it again, and nobody needs it a third time, long after it happened.
      if (now - now_.since < (now_.until - now_.since) / 2 && !now_.moment.again) waiting.unshift({ ...now_.moment, begins: undefined, again: true });
      now_.until = now;
    }
    if (now_) {
      now_.card.classList.toggle('going', now >= now_.until);
      if (now >= now_.until + GOES) { now_.card.remove(); now_ = null; }
      return;
    }
    if (waits) return;
    const moment = waiting.shift();
    if (!moment) return;
    const card = draw(moment), letters = card.textContent!.length;
    element.append(card);
    now_ = { moment, card, since: now, until: now + Math.min(MOST, STAYS + letters * READS) };
    moment.begins?.();
  },
};
