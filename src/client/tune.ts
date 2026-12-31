// Numbers of an item's animation or effect that can be changed while it runs. In ?test=feel, whatever is selected shows a slider for each of them.
// The number in the code is the game's own value: change it there once a better one is found, and the slider's mark moves along.
// To add some: export const BEAM = tuned('bloom_staff', 'Beam', { thick: 0.1, wisps: 14 }, { thick: 'Thickness', wisps: ['Number of wisps', 0, 40] });
// and read BEAM.thick where it is drawn, in each frame and not once at the start. docs/guide/tuning.md has the rest.
import { TEST } from './address';
import type { ItemId } from '../rules/items';

/** What a number is called, and its ends if the usual ones don't fit: from 0 to three times as much. */
export type Words = string | readonly [name: string, min: number, max: number];
export interface Knob { item: ItemId; part: string; key: string; name: string; min: number; max: number; step: number; /** The game's own value. */ was: number; get(): number; set(value: number): void }

const all: Knob[] = [];
/** These look the same as another one, and show its sliders. */
const SAME: { readonly [I in ItemId]?: ItemId } = { clover_boots: 'leather_boots', ember_clogs: 'leather_boots', queen_bee: 'firefly', daisy_chain: 'firefly', balm_leaf: 'firefly', buckle: 'firefly', slingshot: 'echo_shell', axe_amber: 'axe_stone', axe_silver: 'axe_stone', pick_amber: 'pick_stone', pick_silver: 'pick_stone', axe_rose: 'axe_stone', axe_night: 'axe_stone', pick_rose: 'pick_stone', pick_night: 'pick_stone' };
export const knobsOf = (item: ItemId): readonly Knob[] => all.filter(k => k.item === (SAME[item] ?? item));

const nice = (much: number) => { const ten = 10 ** Math.floor(Math.log10(much)), n = much / ten; return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * ten; };
/** The usual ends of a slider, and steps that are fine enough to see no jump. */
function rangeOf(was: number, words: Words): { min: number; max: number; step: number } {
  const [min, max] = typeof words !== 'string' ? [words[1], words[2]] : was > 0 ? [0, nice(was * 2.5)] : was < 0 ? [-nice(-was * 2.5), nice(-was * 2.5)] : [-1, 1];
  return { min: Math.min(min, was), max: Math.max(max, was), step: Number((nice((max - min) / 200)).toPrecision(1)) };
}
/** Sliders for numbers that something else holds, such as those of the rules, which the page with its own world shares. */
export function knobsFor<K extends string>(item: ItemId, part: string, own: { readonly [_ in NoInfer<K>]: unknown }, words: { readonly [_ in K]?: Words }, changed: () => void = () => {}) {
  if (TEST === null) return;
  const held = own as Record<string, number>;
  for (const [key, said] of Object.entries(words) as [string, Words][]) {
    const was = held[key]!;
    all.push({ item, part, key, name: typeof said === 'string' ? said : said[0], was, ...rangeOf(was, said), get: () => held[key]!, set: value => { if (held[key] !== value) { held[key] = value; changed(); } } });
  }
}
/** Gives the values back as they are. On test links they can also be moved. changed: called after each move, for what has to be worked out again.
 * Two parts of one item need two names. Only what is named in `words` gets a slider. */
export function tuned<T extends Record<string, number>>(item: ItemId, part: string, values: T, words: { readonly [K in keyof T]?: Words }, changed: () => void = () => {}): { -readonly [K in keyof T]: number } {
  const own: { -readonly [K in keyof T]: number } = { ...values };
  knobsFor(item, part, own, words as Record<string, Words>, changed);
  return own;
}
