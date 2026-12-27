// Wim, the light blue spirit, a small spark that is beside each person from the beginning, on every land with a ruin. Nothing of it is saved but what it told people last.
// Talk to it, and it says the first step that you haven't done yet. client/companion.ts moves it and answers by itself where it can, and client/ui/features/companion.ts shows what it says.
import { byHand } from './crafting';
import type { Adventure, Note } from '../adventure';
import { holds, itemInfo, listItems, RECIPES, type ItemId, type RecipeId } from '../items';
import { isPatch } from '../patchwork';
import type { Thing } from '../things';
import type { Player } from '../world';
import { filled, isWimLine, wimLine, type Fills, type WimLineId } from '../wim-lines';
import { hasWon } from './ending';
import { goalsNote, hasGoals } from './has-goals';
import type { Feature } from './feature';
import { canLevelUp, hasUsed } from './levels';
import { hasSeen } from './map';
import { hasSewn } from './patchwork';
import { guideStep, isGuided, type GuideStep } from './guide-steps';
import { isMissing } from './puzzle-places';
import { GARDENS } from './puzzle-board';
import { ruinOf } from './ruin';

/** A line, and what fills its names in braces. */
export type SaidLine = readonly [id: WimLineId, fills?: Fills];
/** What Wim says. `needs`: what you still have to find for it, with how you get each. */
export interface WimSays { text: string; needs: readonly { item: ItemId; have: number; of: number; how: string; /** The line that `how` comes from. */ hint?: WimLineId }[]; /** The lines that `text` is made of, so that a browser can show what people wrote for them. */ lines?: readonly SaidLine[]; /** What it is about, where the words change along the way. */ about?: string }

/** Whether Wim lives on this land. */
export const hasWim = (things: Iterable<Thing>): boolean => ruinOf(things) !== undefined;

/** How you get what a recipe needs: on land with a first trail, where some of each waits in the glade, then where worlds with gear differ, then anywhere. */
function hintFor(adventure: Adventure, item: ItemId): WimLineId | undefined {
  return [adventure.land.map.places && `how.trail.${item}`, adventure.gear && `how.gear.${item}`, `how.${item}`].find((id): id is WimLineId => typeof id === 'string' && isWimLine(id));
}

const says = (id: WimLineId, fills?: Fills, needs: WimSays['needs'] = []): WimSays => ({ text: filled(wimLine(id).text, fills), needs, lines: [[id, fills]] });
/** Says these lines, and then the rest. */
const before = (ids: readonly WimLineId[], next: WimSays): WimSays => ({ ...next, text: [...ids.map(id => wimLine(id).text), next.text].join(' '), ...(next.lines && { lines: [...ids.map((id): SaidLine => [id]), ...next.lines] }) });
/** To gather for a recipe, or to make it once you have everything. */
function make(adventure: Adventure, player: Player, recipe: RecipeId): WimSays {
  const bag = adventure.bag(player), { needs, makes } = RECIPES[recipe], { name } = itemInfo(makes), about = `make ${recipe}`;
  if (byHand(adventure.gear, recipe) && holds(bag, needs)) return { ...says('make.hand', { thing: name }), about };
  if (holds(bag, needs)) return { ...says('make.bench', { thing: name }), about };
  return { ...says('make.gather', { thing: name }, listItems(needs).filter(([item, of]) => (bag[item] ?? 0) < of).map(([item, of]) => { const hint = hintFor(adventure, item); return { item, have: bag[item] ?? 0, of, how: hint ? wimLine(hint).text : '', ...(hint && { hint }) }; })), about };
}

/** On the longer first trail the browser hints at each step itself (client/companion.ts). It only asks here for what is still missing for something to make. */
const MAKES: { readonly [S in GuideStep]?: RecipeId } = { axe: 'axe_stone', pick: 'pick_stone', planter: 'planter', wand: 'builders_wand', chest: 'storage_chest', sword: 'thorn_sword', boots: 'leather_boots' };
export const madeAt = (step: GuideStep): RecipeId | null => MAKES[step] ?? null;
function nextOnIntro(adventure: Adventure, player: Player, step: GuideStep): WimSays | null {
  const recipe = madeAt(step);
  return recipe && make(adventure, player, recipe);
}
/** On the first trail: what the group is learning now. */
function nextOnTrail(adventure: Adventure, player: Player, step: GuideStep): WimSays | null {
  if (adventure.intro) return nextOnIntro(adventure, player, step);
  const bag = adventure.bag(player);
  switch (step) {
    case 'bench': {
      if (bag.workbench) return says('wide.bench');
      const next = make(adventure, player, 'workbench');
      return next.needs.length && adventure.knows('thorn_sword') ? { ...next, ...says('wide.sword', undefined, next.needs) } : next;
    }
    case 'puzzle': return says('wide.first');
    case 'seed': return says(!bag.gem_seed ? 'wide.sweet' : bag.planter || adventure.thingsOf('planter').length ? 'wide.plant' : 'wide.planter');
    case 'tuft': return says('wide.tuft');
    case 'sword': return make(adventure, player, 'thorn_sword');
    default: return null;
  }
}

/** The same where puzzles teach what the chest does elsewhere, and the cairns give each person what wakes the Wartlock. */
function nextWithGear(adventure: Adventure, player: Player): WimSays {
  const step = guideStep(adventure), trail = step && nextOnTrail(adventure, player, step);
  if (trail) return trail;
  const bag = adventure.bag(player), armed = listItems(bag).some(([item]) => itemInfo(item).wear === 'weapon'), row = GARDENS.filter(g => !isMissing(adventure.land.map, g.id)).map(g => adventure.thingsOf('garden').find(t => t.state.board === g.id));
  if (!row[0]?.state.solved) return says('puzzle1');
  if (!armed && !adventure.thingsOf('workbench').length) return bag.workbench ? says('putBench') : make(adventure, player, 'workbench');
  if (!armed) return make(adventure, player, 'thorn_sword');
  if (bag.golden_thimble && !bag.needle) return says('thimble');
  if (bag.needle && !hasSewn(adventure, player)) {
    if (listItems(bag).some(([item]) => isPatch(item))) return says('needle');
    if (adventure.knows('bramble_thorn')) return make(adventure, player, 'bramble_thorn');
  }
  // After the longer first trail: the way into the two other roles.
  if (adventure.intro && !bag.acorn_shield && !bag.bloom_staff && adventure.knows('acorn_shield')) {
    return before(['roles'], make(adventure, player, 'acorn_shield'));
  }
  if (hasWon(adventure, player)) {
    const rest = [...adventure.thingsOf('garden'), ...adventure.thingsOf('cairns')].some(t => t.state.solved !== true);
    if (bag.storm_pearl || bag.lightning_pendant) return rest ? says('beatAll') : says('allDone');
    if (bag.sky_bell) return says('bell');
    return says('mountain');
  }
  if (!row.every(g => g?.state.solved)) return says('puzzles');
  if (!bag.waking_coal) return says('stones');
  return says('coal');
}

/** The first step that this person hasn't done. The group shares its puzzles, recipes and workbenches, and the rest is their own. How to solve a puzzle is never said here. */
export function nextStep(adventure: Adventure, player: Player): WimSays {
  if (adventure.gear) {
    const next = nextWithGear(adventure, player);
    // Shrines can be far away, so what comes next is said along with it.
    return canLevelUp(adventure, player) && !isGuided(adventure) ? { ...before(['shrine', adventure.thingsOf('shrine').some(s => !hasUsed(adventure, player, s) && hasSeen(player, s)) ? 'shrine.map' : 'shrine.look'], next), about: next.about ?? next.text } : next;
  }
  const bag = adventure.bag(player), armed = listItems(bag).some(([item]) => itemInfo(item).wear === 'weapon');
  if (hasWon(adventure, player)) return says('small.done');
  if (!adventure.knows('builders_wand')) {
    const gardens = adventure.thingsOf('garden'), solved = gardens.filter(g => g.state.solved === true).length;
    if (!solved) return says('small.start');
    if (solved < gardens.length) return says('small.some', { solved, all: gardens.length });
    return says('small.chest');
  }
  if (!armed && !bag.builders_wand) {
    if (!adventure.thingsOf('workbench').length) return bag.workbench ? says('putBench') : make(adventure, player, 'workbench');
    return make(adventure, player, 'builders_wand');
  }
  if (!armed && !adventure.knows('thorn_sword'))
    return bag.chest_key ? says('small.key') : says('small.stones');
  if (!armed) return make(adventure, player, 'thorn_sword');
  return says('small.armed');
}

const topicOf = ({ about, text }: WimSays) => about ?? text;
/** What Wim would talk about now. null where it doesn't live. */
export const wimsTopic = (adventure: Adventure, player: Player) => (hasWim(adventure.thingsOf('ruin')) ? topicOf(nextStep(adventure, player)) : null);
const heardNote = (adventure: Adventure, player: Player) => `wim:${adventure.key(player)}`;
/** What it told this person last. */
export const heardFromWim = (adventure: Adventure, player: Player) => adventure.recall(heardNote(adventure, player)) ?? null;

export const wim: Feature = {
  /** { talk: true }: they talk to it. */
  ask(adventure, player, { talk }) {
    if (talk !== true || !hasWim(adventure.thingsOf('ruin'))) return;
    const next = nextStep(adventure, player), topic = topicOf(next);
    if (heardFromWim(adventure, player) !== topic) adventure.remember(heardNote(adventure, player), topic);
    // Where the goals don't show from the start, they come from Wim. In worlds with gear this note is for the tablet, a step of the longer trail.
    if (!adventure.gear && !hasGoals(adventure, player)) adventure.remember(goalsNote(adventure, player), true);
    adventure.news('wim', next as unknown as Note, player);
  },
};
