// How special a find is, in four steps, and the label that says so: on the line at the lower left when it comes into your bag (features/gathering.ts), over the tree or rock where a friend found it, and on the satchel until you look.
// It follows from the rules, so a new find has it by itself. How it looks is in find-rank.css.
import { FINDS as IN_TREES, WOODS, type Rarity } from '../../rules/chopping';
import type { ItemId } from '../../rules/items';
import { FINDS as IN_ROCKS } from '../../rules/mining';
import { rarityOf } from '../../rules/rare';
import './find-rank.css';

export type Rank = Rarity;
export const RANK_WORDS: Record<Rank, string> = { uncommon: 'Uncommon', rare: 'Rare', superb: 'Very rare', epic: 'Extremely rare' };
/** Milliseconds that its line stays. Everything else stays 2800. */
export const RANK_STAYS: Record<Rank, number> = { uncommon: 5000, rare: 6000, superb: 8000, epic: 10_000 };

const EPIC = new Set<ItemId>([...Object.values(IN_TREES), ...Object.values(IN_ROCKS)].map(f => f.epic)), WOOD = new Set<ItemId>(Object.values(WOODS).map(w => w.wood));
/** The uncommon find of a purple tree or a birch is one more piece of its wood, which is nothing special. */
const UNCOMMON = new Set<ItemId>(Object.values(IN_TREES).map(f => f.uncommon).filter(item => !WOOD.has(item)));
export const rankOf = (item: ItemId): Rank | null => (EPIC.has(item) ? 'epic' : rarityOf(item) === 'very rare' ? 'superb' : rarityOf(item) ? 'rare' : UNCOMMON.has(item) ? 'uncommon' : null);
export const RANKS: readonly Rank[] = ['uncommon', 'rare', 'superb', 'epic'];
/** The most special of these. */
export const bestRank = (items: Iterable<ItemId>): Rank | null => RANKS[Math.max(-1, ...[...items].map(item => RANKS.indexOf(rankOf(item)!)))] ?? null;

/** A stone with more cuts for each step, in 40 by 40: its outline, then the light and the dark sides on top. */
const GEMS: Record<Rank, readonly [outline: string, light: string, dark: string]> = {
  uncommon: ['M20 4 34 20 20 36 6 20Z', 'M20 4 6 20 20 20Z', 'M20 36 34 20 20 20Z'],
  rare: ['M12 6H28L37 17 20 37 3 17Z', 'M12 6 3 17H13L20 6Z', 'M27 17H37L20 37Z'],
  superb: ['M20 2 35 11V29L20 38 5 29V11Z', 'M20 2 5 11 12 15 20 10ZM5 11 12 15V25L5 29Z', 'M35 29 20 38V30L28 25ZM35 11V29L28 25V15Z'],
  epic: ['M20 1 26 12 38 10 32 20 38 30 26 28 20 39 14 28 2 30 8 20 2 10 14 12Z', 'M20 1 14 12 20 20ZM2 10 14 12 20 20 8 20ZM38 10 26 12 20 20Z', 'M20 39 26 28 20 20ZM38 30 26 28 20 20 32 20ZM2 30 14 28 20 20Z'],
};
export const gem = (rank: Rank) => { const [outline, light, dark] = GEMS[rank]; return `<svg class="gem" viewBox="-2 -2 44 44" aria-hidden="true"><path class="all" d="${outline}"/><path class="light" d="${light}"/><path class="dark" d="${dark}"/><path class="edge" d="${outline}"/></svg>`; };
const INKS: Record<Rank, readonly [all: string, light: string, dark: string]> = { uncommon: ['#62c893', '#dcf8e6', '#23704e'], rare: ['#4f9fea', '#d9ecff', '#235c98'], superb: ['#9a68e4', '#ecdcff', '#56359f'], epic: ['#f8b42c', '#fff3c4', '#96560c'] };
/** The same stone in 100 by 100, for the corner of a picture (kinds.ts), where the page's colors don't reach. */
export const gemArt = (rank: Rank) => { const [outline, ...sides] = GEMS[rank], [all, ...inks] = INKS[rank]; return `<g transform="translate(6 6) scale(2.2)"><path d="${outline}" fill="${all}"/>${sides.map((d, i) => `<path d="${d}" fill="${inks[i]}"/>`).join('')}<path d="${outline}" fill="none" stroke="#1d1830" stroke-width="4" stroke-linejoin="round"/></g>`; };
/** Small lights that come and go around the tag, more for each step: how far right and down, in percent, and how large. */
const LIGHTS: readonly (readonly [x: number, y: number, size: number])[] = [[97, 8, 1.1], [30, 3, 0.7], [70, 97, 0.8], [3, 88, 0.85], [84, 30, 0.6], [52, 0, 0.9], [99, 70, 0.7], [16, 100, 0.65]];
const SPARKS: Record<Rank, number> = { uncommon: 3, rare: 4, superb: 6, epic: 8 };
/** What is behind the words: a plate cut like a stone, the light around it, one band of light that goes over it, and the small lights. */
const plate = (rank: Rank) => `<i class="glow"></i><i class="plate"><i class="shine"></i></i>${LIGHTS.slice(0, SPARKS[rank]).map(([x, y, size], i) => `<svg class="spark" viewBox="0 0 20 20" aria-hidden="true" style="left:${x}%;top:${y}%;--size:${size};animation-delay:${(i * 0.37 % 1.9).toFixed(2)}s"><path d="M10 0Q11 9 20 10 11 11 10 20 9 11 0 10 9 9 10 0Z"/></svg>`).join('')}`;

const label = (rank: Rank, says: string) => `<small class="rank">${gem(rank)}<span>${says}</span></small>`;
/** What a find's line holds. picture: as HTML. */
export const findLine = (rank: Rank, picture: string, name: string) => `${plate(rank)}<i class="art">${picture}</i><span class="words">${label(rank, RANK_WORDS[rank])}<span class="name">${name}</span></span><b></b>`;
/** The same over a friend's tree or rock, without a picture, because the find itself is there. */
export const foundLabel = (rank: Rank, says: string) => `${plate(rank)}${label(rank, says)}`;

/** For the lab (/?test=finds): shows one of each step as if it had just come. features/gathering.ts sets it. */
export const findTry = { showAll: () => {} };
