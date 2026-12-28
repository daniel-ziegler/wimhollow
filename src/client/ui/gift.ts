// Something you were given, like the workbench from the first chest: it pops up in the middle, stays long enough to see, and flies to its place in the bar.
import { PLANTER_SEEDS } from '../../rules/crops';
import { ITEMS, type ItemId } from '../../rules/items';
import { star, type Leaves } from './leaves';
import { picture } from './pictures';
import { pop } from './recipe-card';
import './gift.css';
import { clamp, out3 as ease } from '../../rules/numbers';

/** Seconds: how long it takes to pop up, how long it stays after that, and how long it flies. */
const POPS = 0.45, STAYS = 1.15, FLIES = 0.55;

/** What to do with it, for things that go on the ground or open a boss. */
const WHAT_NOW: { readonly [I in ItemId]?: string } = { gem_seed: 'Plant it in a planter and watch it grow', workbench: 'Place it on the ground', storage_chest: 'Place it on the ground', canoe: 'Put it on the river', ...Object.fromEntries(PLANTER_SEEDS.map(seed => [seed, 'Plant it in a planter'])), planter: 'Place it on the ground', garden_plot: 'Place it on the ground', cooking_fire: 'Place it on the ground', chopping_table: 'Place it on the ground', lantern: 'Place it on the ground', stone_wall: 'Take it in hand and build', golden_thimble: 'Wakes the Seamantis. You keep it', waking_coal: 'Wakes the Wartlock. You keep it', sky_bell: 'Wakes the Bellwether. You keep it', needle: 'Open your bag to start your patchwork' };

/** Something that isn't an item, so it says itself what it is. `picture` is HTML. */
export interface Present { name: string; picture: string; now: string }
const partsOf = (it: ItemId | Present): Present => (typeof it === 'string' ? { name: ITEMS[it].name, picture: picture(it), now: WHAT_NOW[it] ?? '' } : it);

export class Gift<T extends ItemId | Present = ItemId> {
  readonly element = document.createElement('div');
  /** What is on its way right now. */
  item: T | null = null;
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)');
  private age = 0;
  private burst = 0;

  /** into: what it flies into. landed: called once it is there. */
  constructor(private readonly leaves: Leaves, private readonly into: (item: T) => { getBoundingClientRect(): DOMRect }, private readonly landed: (item: T) => void) {
    this.element.id = 'gift'; this.element.hidden = true;
    this.element.setAttribute('role', 'status');
  }

  show(item: T) {
    const { name, picture, now } = partsOf(item);
    this.element.innerHTML = `<span class="thing"><svg viewBox="0 0 200 200" aria-hidden="true"><polygon points="${star(14, 98, 74)}" fill="#ffdf86"/><polygon points="${star(14, 80, 62)}" fill="#fff8dc"/></svg>${picture}</span><b><small>You got ${/^[AEIOU]/.test(name) ? 'an' : 'a'}</small>${name}!${now ? `<small>${now}</small>` : ''}</b>`;
    this.item = item; this.age = 0; this.burst = 0;
    this.element.hidden = false;
    this.frame(0);
  }
  /** Takes it away at once. */
  hide() { this.item = null; this.element.hidden = true; }

  frame(seconds: number) {
    if (this.item === null) return;
    this.age += seconds;
    const calm = this.calm.matches, t = this.age, x = innerWidth / 2, y = innerHeight * 0.42, unit = Math.min(1, innerWidth / 480, innerHeight / 640);
    const [thing, words] = this.element.children as unknown as [HTMLElement, HTMLElement], light = thing.querySelector('svg')!;
    if (this.burst === 0 && t > 0.1) { this.burst = 1; this.leaves.burst(x, y, { count: 40, speed: 1150, unit, from: 70, front: 0.2, seconds: 1.9 }); }
    const p = clamp((t - POPS - STAYS) / FLIES), e = p * p * (3 - 2 * p), up = calm ? 1 : clamp(t / POPS), to = this.into(this.item).getBoundingClientRect();
    const toX = to.left + to.width / 2, toY = to.top + to.height / 2;
    thing.style.transform = `translate(${x + (calm ? 0 : (toX - x) * e)}px, ${y + (calm ? 0 : (toY - y) * e - Math.sin(e * Math.PI) * 70)}px) translate(-50%, -50%) scale(${Math.max(0, pop(up)) * (calm ? 1 : 1 - 0.78 * e)})`;
    thing.style.opacity = calm ? String(1 - p) : '1';
    light.style.rotate = `${calm ? 0 : t * 14}deg`;
    light.style.opacity = String(1 - clamp(p * 3));
    words.style.opacity = String(Math.min(ease(clamp((t - 0.2) / 0.25)), 1 - clamp(p * 4)));
    if (p < 1) return;
    const { item } = this;
    this.hide();
    this.leaves.burst(toX, toY, { count: 14, speed: 380, unit: Math.max(0.6, unit * 0.8), size: 0.6, seconds: 1.1, lift: 160 });
    this.landed(item);
  }
}
