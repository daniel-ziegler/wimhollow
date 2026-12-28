// The tags of the patchwork: what they are called, and what 2, 4 and 8 of one bring. The numbers are BONUS in rules/patchwork.ts.
import type { Tag, TAG_STEPS } from '../../rules/patchwork';
import { linesOf, plainOf } from './effect';
import { tagEffects } from './effects';

export const TAG_NAMES: Record<Tag, string> = { fire: 'Fire', lightning: 'Lightning', life: 'Life', wind: 'Wind', shadow: 'Shadow', radiance: 'Radiance' };
export const TAG_COLORS: Record<Tag, string> = { fire: '#f2803d', lightning: '#a79be0', life: '#6fbb5a', wind: '#6cc7bd', shadow: '#a65fe0', radiance: '#e8b52e' };
/** What a bonus does, a line of HTML for each thing: effects.ts has it as data. much: how many times as strong, with the Efficacy of the patches that count. */
export const bonusLines = (tag: Tag, step: (typeof TAG_STEPS)[number], much = 1): string[] => linesOf(tagEffects(tag, step, much)).map(line => line.html);
/** The same in plain words, for a label that takes no HTML. */
export const bonusText = (tag: Tag, step: (typeof TAG_STEPS)[number], much = 1): string => bonusLines(tag, step, much).map(plainOf).join('. ');
