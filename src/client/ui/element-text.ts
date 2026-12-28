// What elements do on enemies, in words, with the numbers of rules/elementals.ts. For the tooltips of patches and of gear.
import { ELEMENTALS, rulesFor, type Bend, type Hold } from '../../rules/elementals';
import type { Element } from '../../rules/patchwork';
import { percent, seconds } from './stats';

const tenth = (n: number) => Math.round(n * 10) / 10;
/** One line for each thing that stacks do. */
function holdText({ burns, slows, bursts, heals, shines, ties, deepens }: Hold, most: number): string[] {
  return [
    burns && `Each stack burns for ${percent(burns.part)} of the damage you deal per second.`,
    slows && `Each stack slows by ${percent(slows.part)}. It makes the other elements on an enemy stronger.`,
    bursts && `At ${most} stacks, lightning strikes and uses them all up. It deals ${percent(bursts.part * most)} of the damage of the hits that put them on, and stuns for ${seconds(bursts.stuns)}.`,
    heals && `Hits heal you for ${percent(heals.part)} of their damage per stack${heals.friends ? `, and friends within ${tenth(heals.reach)} tiles` : ''}.`,
    shines && `Hits deal ${percent(shines.part)} of their damage per stack to all enemies within ${tenth(shines.reach)} tiles.`,
    ties && `Enemies with stacks are tied together, and share ${percent(ties.part)} of each hit per stack. The longer they are tied, the more.`,
    deepens && (deepens.hits > 1 ? `Each hit in a row on one enemy does more, up to ${percent(deepens.part)} per stack after ${tenth(deepens.hits)} hits.` : `Hits do ${percent(deepens.part)} more per stack.`),
  ].filter(line => !!line) as string[];
}
export function elementText(e: Element, bends: readonly Bend[] = []): string[] {
  const { stack, most, hold } = rulesFor(e, bends);
  return [`Hits put ${stack} on enemies${hold.bursts ? '' : `, up to ${most} stacks`}.`, ...holdText(hold, most)];
}
/** What a piece of gear gets, in half a line. */
export const elementShort = (e: Element) => `: puts ${ELEMENTALS[e].stack} on enemies`;
