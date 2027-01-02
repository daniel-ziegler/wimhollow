// The big card for every recipe that someone unlocks, after Becca's concept art, and for a gift that the story needs, like the moon piece. Only those from a friend's puzzle are said by moments.ts instead. It pops up in a burst of leaves, and flies into the bag when you go on.
import type { DishId } from '../../rules/dishes';
import { ARMS_DO } from '../../rules/teaches';
import { ITEMS, listItems, RECIPES, type ItemId, type RecipeId } from '../../rules/items';
import { KEY } from '../keys';
import { LEAF, leaf, star, type Leaves } from './leaves';
import { picture } from './pictures';
import './recipe-card.css';
import { clamp, out3 as ease } from '../../rules/numbers';

/** Leaves tucked behind the card, in its own units: it is 410 by 560, with 90 more on each side. */
function tucked(): string {
  const colors = [LEAF.rose, LEAF.grass, LEAF.blush, LEAF.lime, LEAF.violet, LEAF.berry, LEAF.mint], all: { size: number; svg: string }[] = [];
  const fan = (x: number, y: number, way: number, count: number, wide: number, big: number) => {
    for (let i = 0; i < count; i++) {
      const t = (i / (count - 1)) * 2 - 1, size = big * (1 - 0.28 * Math.abs(t));
      all.push({ size, svg: leaf(x + t * 8, y, way + t * wide, size, colors[all.length % colors.length]!) });
    }
  };
  for (const [x, side] of [[108, -1], [482, 1]] as const) { fan(x, 132, 52 * side, 5, 62, 1.75); fan(x, 606, 128 * side, 5, 62, 1.75); fan(x + side * 8, 372, 90 * side, 3, 46, 1.25); }
  return all.sort((a, b) => a.size - b.size).map(l => l.svg).join('');
}
const RIBBON = `<svg viewBox="0 0 366 92" aria-hidden="true"><g stroke="#1d1830" stroke-width="4" stroke-linejoin="round"><path d="M46 26H4l18 31L4 88h62V62Z" fill="#5c58c4"/><path d="M320 26h42l-18 31 18 31h-62V62Z" fill="#5c58c4"/><path d="M46 75h20v13ZM320 75h-20v13Z" fill="#35317f"/><rect x="42" y="3" width="282" height="72" rx="8" fill="#a5a4f2"/></g><path d="M52 13h262M52 65h262" stroke="#dcdcff" stroke-width="3" stroke-dasharray="9 7"/></svg>`;
const SHEET = (title: string) => `<svg class="tucked" viewBox="0 0 590 740" aria-hidden="true">${tucked()}</svg><i class="sheet"></i><i class="roll"></i><i class="roll low"></i><span class="ribbon">${RIBBON}<b>${title}</b></span>`;
/** A round sign with leaves that says how many recipes are new. */
export const sign = (count: number) => `<span class="sign"><svg viewBox="0 0 100 100" aria-hidden="true">${leaf(30, 34, -58, 0.95, LEAF.grass)}${leaf(70, 34, 58, 0.95, LEAF.lime)}${leaf(50, 24, 0, 0.8, LEAF.mint)}<circle cx="50" cy="56" r="32" fill="#7a77e0" stroke="#1d1830" stroke-width="6"/><path d="M24 50a27 27 0 0 1 52 0 40 40 0 0 0-52 0Z" fill="#b9b8f7"/><text x="50" y="72" text-anchor="middle">${count}</text></svg></span>`;
/** Leaves for a corner, pointing up and left. */
export const spray = (where: string) => `<svg class="spray ${where}" viewBox="0 0 100 100" aria-hidden="true">${leaf(58, 64, -92, 1.15, LEAF.lime)}${leaf(60, 58, 4, 1.15, LEAF.mint)}${leaf(58, 62, -66, 1.5, LEAF.iris)}${leaf(62, 58, -22, 1.5, LEAF.grass)}${leaf(60, 60, -44, 1.75, LEAF.lilac)}</svg>`;

const STAR = `<svg class="star" viewBox="0 0 200 200" aria-hidden="true"><polygon points="${star(14, 98, 74)}" fill="#ffdf86"/><polygon points="${star(14, 80, 62)}" fill="#fff8dc"/></svg>`;
/** From 0 to 1, past it and back. */
export const pop = (t: number) => 1 + 2.9 * (t - 1) ** 3 + 1.9 * (t - 1) ** 2;
/** Seconds: how long it can't be closed, so that a press meant for the chest doesn't, and how long it flies. */
const STAYS = 0.7, FLIES = 0.6;
/** In letters: a longer name doesn't fit on one line of the card. */
const LONG = 15;
const WALKING = /^(Key[WASD]|Arrow\w+|Space)$/;
/** Those that open a window do that too. The card often comes up just as people press one, and the key seemed broken. */
const OPENS = [...(['patchwork', 'crafting', 'cooking', 'professions', 'map'] as const).map(k => KEY[k] as string), 'I'].map(k => `Key${k}`);

/** Something that someone gave you, with what it is in a few words. It has a card to itself. */
export interface Given { gift: ItemId; about: string }
/** The whole crafting book, with a place for each recipe still to learn. It has a card to itself too. */
export interface Whole { book: string }
/** A recipe, a page for the recipe book, or a gift. */
export type Unlocked = { recipe: RecipeId } | { page: DishId } | Given | Whole;
/** Whether it never shares a card. */
export const isAlone = (one: Unlocked): boolean => 'gift' in one || 'book' in one;
const makesOf = (one: Exclude<Unlocked, Whole>): ItemId => ('page' in one ? one.page : 'gift' in one ? one.gift : RECIPES[one.recipe].makes), pictureOf = (one: Exclude<Unlocked, Whole>) => ('page' in one ? picture(one.page, false, true) : picture(makesOf(one)));

export class RecipeCard {
  private readonly all = document.createElement('div');
  private readonly card: HTMLElement;
  private readonly dim: HTMLElement;
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)');
  private age = 0;
  private bursts = 0;
  /** When it began to fly, or null while it is being read. */
  private left: number | null = null;

  /** into: what it flies into. landed: called once it is there. */
  constructor(private readonly leaves: Leaves, private readonly into: () => HTMLElement, private readonly landed: () => void) {
    this.all.id = 'unlocked'; this.all.hidden = true;
    this.all.innerHTML = '<div class="dim"></div><button type="button" class="card"></button>';
    [this.dim, this.card] = [...this.all.children] as [HTMLElement, HTMLElement];
    this.all.insertBefore(leaves.behind, this.card);
    this.all.addEventListener('click', () => this.close());
    // Anything you press puts it away. Keys for walking still walk, in case you are in a hurry.
    addEventListener('keydown', e => {
      if (!this.open || e.ctrlKey || e.metaKey || e.altKey) return;
      if (!e.repeat) this.close();
      if (!WALKING.test(e.code) && !OPENS.includes(e.code)) { e.preventDefault(); e.stopImmediatePropagation(); }
    }, true);
  }
  get element() { return this.all; }
  get open() { return !this.all.hidden; }

  /** Several at once, as a puzzle or a new material teaches them, share one card with only their names, and the first weapons say what each is for. */
  show(recipes: readonly Unlocked[]) {
    const [recipe] = recipes;
    if (!recipe) return;
    const many = recipes.length > 1, listed = recipes.filter((one): one is Exclude<Unlocked, Whole> => !('book' in one));
    this.card.classList.toggle('many', many); this.card.classList.toggle('lots', recipes.length > 6);
    this.card.classList.toggle('long', !many && !('book' in recipe) && ITEMS[makesOf(recipe)].name.length > LONG);
    if (many) {
      this.card.setAttribute('aria-label', `New recipes: ${listed.map(r => ITEMS[makesOf(r)].name).join(', ')}. Put them in your bag.`);
      this.card.innerHTML = `${SHEET('New recipes!')}<span class="in">${listed.map(r => `<span>${pictureOf(r)}<strong>${ITEMS[makesOf(r)].name}</strong>${'recipe' in r && ARMS_DO[r.recipe] ? `<small>${ARMS_DO[r.recipe]}</small>` : ''}</span>`).join('')}</span>`;
    } else if ('book' in recipe) this.whole(recipe.book); else this.one(recipe);
    this.age = 0; this.bursts = 0; this.left = null;
    this.all.hidden = false;
    this.frame(0);
  }
  private whole(picture: string) {
    this.card.setAttribute('aria-label', 'Your crafting book: it has a place for everything you can learn. Put it away.');
    this.card.innerHTML = `${SHEET('Crafting book!')}
      <span class="in"><span class="hero">${STAR}${picture}</span><strong>It’s all yours</strong><span class="needs">It has a place for everything you can learn</span></span>`;
  }
  private one(recipe: Exclude<Unlocked, Whole>) {
    const { name } = ITEMS[makesOf(recipe)], title = 'gift' in recipe ? 'A gift!' : 'New recipe!';
    this.card.setAttribute('aria-label', `${'gift' in recipe ? 'A gift' : 'New recipe'}: ${name}. Put it in your bag.`);
    this.card.innerHTML = `${SHEET(title)}
      <span class="in"><span class="hero">${STAR}${pictureOf(recipe)}</span><strong>${name}</strong>
      <span class="needs">${'page' in recipe ? 'For your recipe book' : 'gift' in recipe ? recipe.about : listItems(RECIPES[recipe.recipe].needs).map(([item, count]) => `<span>${picture(item)}<b>${count}</b>${ITEMS[item].name}</span>`).join('')}</span></span>`;
  }
  close() { if (this.open && this.left === null && this.age > STAYS) this.left = this.age; }
  /** Takes it away at once. */
  hide() { this.all.hidden = true; this.leaves.clear(); }

  frame(seconds: number) {
    if (!this.open) return;
    this.age += seconds;
    const calm = this.calm.matches, t = this.age, x = innerWidth / 2, y = innerHeight / 2, unit = Math.min(1.12, innerWidth / 500, innerHeight / 900);
    if (this.left === null) {
      const p = calm ? 1 : clamp((t - 0.18) / 0.5);
      if (this.bursts === 0) { this.bursts = 1; this.leaves.burst(x, y, { count: 16, speed: 560, unit, size: 0.75, seconds: 1.1, front: 0.35 }); }
      if (this.bursts === 1 && t > 0.3) {
        this.bursts = 2;
        this.leaves.burst(x, y, { count: 84, speed: 1750, unit, size: 1.25, from: 90, front: 0.05 });
        this.leaves.burst(x, y, { count: 34, speed: 950, unit, from: 235, front: 0.8, seconds: 3 });
      }
      this.at(0, (1 - ease(p)) * 24, (1 - ease(p)) * -14 + (calm ? 0 : Math.sin(t * 1.3) * 0.7), p > 0 ? Math.max(0.02, pop(p)) : 0);
      this.dim.style.opacity = String(0.46 * clamp(t / 0.35));
      // A card with several has none.
      const light = this.card.querySelector<SVGElement>('.star');
      if (light) light.style.rotate = `${calm ? 0 : t * 9}deg`;
      return;
    }
    const p = calm ? 1 : clamp((t - this.left) / FLIES), e = p * p * (3 - 2 * p), to = this.into().getBoundingClientRect(), toX = to.left + to.width / 2, toY = to.top + to.height / 2;
    this.at((toX - x) * e, (toY - y) * e - Math.sin(e * Math.PI) * 90, e * 28, 1 - 0.93 * e);
    this.dim.style.opacity = String(0.46 * (1 - p));
    if (p < 1) return;
    this.all.hidden = true;
    this.leaves.burst(toX, toY, { count: 18, speed: 420, unit: Math.max(0.6, unit * 0.8), size: 0.62, seconds: 1.3, lift: 160 });
    this.landed();
  }
  private at(x: number, y: number, turn: number, size: number) { this.card.style.transform = `translate(${x}px, ${y}px) rotate(${turn}deg) scale(${size})`; }
}
