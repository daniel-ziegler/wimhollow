// How special a find is, in four steps, and the label that says so: on the line at the lower left when it comes into your bag (features/gathering.ts), over a friend's tree or rock, and on the satchel until you look.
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
const ORDER: readonly Rank[] = ['uncommon', 'rare', 'superb', 'epic'];
/** The most special of these. */
export const bestRank = (items: Iterable<ItemId>): Rank | null => ORDER[Math.max(-1, ...[...items].map(item => ORDER.indexOf(rankOf(item)!)))] ?? null;

/** A stone with more cuts for each step, in 40 by 40: its outline, then the light and the dark sides on top. */
const GEMS: Record<Rank, readonly [outline: string, light: string, dark: string]> = {
  uncommon: ['M20 4 34 20 20 36 6 20Z', 'M20 4 6 20 20 20Z', 'M20 36 34 20 20 20Z'],
  rare: ['M12 6H28L37 17 20 37 3 17Z', 'M12 6 3 17H13L20 6Z', 'M27 17H37L20 37Z'],
  superb: ['M20 2 35 11V29L20 38 5 29V11Z', 'M20 2 5 11 12 15 20 10ZM5 11 12 15V25L5 29Z', 'M35 29 20 38V30L28 25ZM35 11V29L28 25V15Z'],
  epic: ['M20 1 26 12 38 10 32 20 38 30 26 28 20 39 14 28 2 30 8 20 2 10 14 12Z', 'M20 1 14 12 20 20ZM2 10 14 12 20 20 8 20ZM38 10 26 12 20 20Z', 'M20 39 26 28 20 20ZM38 30 26 28 20 20 32 20ZM2 30 14 28 20 20Z'],
};
export const gem = (rank: Rank) => { const [outline, light, dark] = GEMS[rank]; return `<svg class="gem" viewBox="-2 -2 44 44" aria-hidden="true"><path class="all" d="${outline}"/><path class="light" d="${light}"/><path class="dark" d="${dark}"/><path class="edge" d="${outline}"/></svg>`; };
/** Points of light behind the picture, more for each step. */
const RAYS: Record<Rank, number> = { uncommon: 8, rare: 10, superb: 12, epic: 16 };
const rays = (rank: Rank) => { const n = RAYS[rank] * 2; return `<svg class="rays" viewBox="0 0 100 100" aria-hidden="true"><path d="M${Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2, r = i % 2 ? 34 : 49; return `${(50 + Math.sin(a) * r).toFixed(1)} ${(50 - Math.cos(a) * r).toFixed(1)}`; }).join('L')}Z"/></svg>`; };

export const rankLabel = (rank: Rank, says = RANK_WORDS[rank]) => `<small class="rank">${gem(rank)}<span>${says}</span></small>`;
/** What a find's line holds. picture: as HTML. */
export const findLine = (rank: Rank, picture: string, name: string) => `<i class="art">${rays(rank)}${picture}</i><span class="words">${rankLabel(rank)}<span class="name">${name}</span></span><b></b><i class="shine"></i>`;

/** The looks to choose from in the lab (/?test=finds). Once one is chosen, the others go. */
export const FIND_LOOKS = { ribbon: 'Sewn ribbon', gem: 'Cut gem', burst: 'Sunburst' } as const;
export type FindLook = keyof typeof FIND_LOOKS;
export const isFindLook = (text: string | null): text is FindLook => !!text && Object.hasOwn(FIND_LOOKS, text);
export const findLook = {
  get now(): FindLook { return document.documentElement.dataset.finds as FindLook; },
  set(look: FindLook) { document.documentElement.dataset.finds = look; },
  /** Shows one of each step as if it had just come, for the lab. features/gathering.ts sets it. */
  showAll: () => {},
};
findLook.set('gem');
