// Wim, the light blue spirit, a small spark that is beside each person from the beginning, on every land with a ruin. All that is saved for each person is whether it has told them that they can go on without it, after the Seamantis, which animals of the puzzles it has pointed out, whether they have heard it in their first rain and about the first rare tree that got away, and whether it has told them where the mountain mist is.
// Talk to it, and it says the first step that you haven't done yet. On the longer first trail it says a short thing by itself when you come close (client/companion.ts). That file moves it, and client/ui/features/companion.ts shows what it says.
import { lookInside } from '../cave';
import { byHand, sewnAnywhere } from './crafting';
import type { Adventure, Note } from '../adventure';
import { holds, itemInfo, listItems, RECIPES, wearOf, type ItemId, type RecipeId } from '../items';
import { isPatch } from '../patchwork';
import { ROLES } from '../first-role';
import { FIRST_ARMS } from '../teaches';
import { roleNow } from './first-role';
import type { Thing } from '../things';
import type { Player } from '../world';
import { filled, isWimLine, wimLine, type Fills, type WimLineId } from '../wim-lines';
import { hasWon } from './ending';
import { goalsNote, hasGoals } from './has-goals';
import type { Feature } from './feature';
import { canLevelUp, hasUsed } from './levels';
import { hasSeen } from './map';
import { hasSewn } from './patchwork';
import { hasBeatenMantis } from './did';
import { ownStep, type GuideStep } from './guide-steps';
import { hasOpened, hasSolved, puzzleFor } from './own-puzzles';
import { isMissing } from './puzzle-places';
import { GARDENS } from './puzzle-board';
import { ruinOf } from './ruin';
import { hasStorm } from './tower';

/** A line, and what fills its names in braces. */
export type SaidLine = readonly [id: WimLineId, fills?: Fills];
/** What Wim says. `needs`: what you still have to find for it, with how you get each. */
export interface WimSays { text: string; needs: readonly { item: ItemId; have: number; of: number; how: string; /** The line that `how` comes from. */ hint?: WimLineId }[]; /** The lines that `text` is made of, so that a browser can show what people wrote for them. */ lines?: readonly SaidLine[]; }

/** Whether Wim lives on this land. */
export const hasWim = (things: Iterable<Thing>): boolean => ruinOf(things) !== undefined;

/** How you get what a recipe needs: on land with a first trail, where some of each waits in the glade (no gem fruit on the longer one, see `lay` in guide.ts), then where worlds with gear differ, then anywhere. */
function hintFor(adventure: Adventure, item: ItemId): WimLineId | undefined {
  return [adventure.land.map.places && !(adventure.intro && item === 'glow_gem') && `how.trail.${item}`, adventure.gear && `how.gear.${item}`, `how.${item}`].find((id): id is WimLineId => typeof id === 'string' && isWimLine(id));
}

const says = (id: WimLineId, fills?: Fills, needs: WimSays['needs'] = []): WimSays => ({ text: filled(wimLine(id).text, fills), needs, lines: [[id, fills]] });
/** Says these lines, and then the rest. */
const before = (ids: readonly WimLineId[], next: WimSays): WimSays => ({ ...next, text: [...ids.map(id => wimLine(id).text), next.text].join(' '), ...(next.lines && { lines: [...ids.map((id): SaidLine => [id]), ...next.lines] }) });
/** To gather for a recipe, or to make it once you have everything. */
function make(adventure: Adventure, player: Player, recipe: RecipeId): WimSays {
  const bag = adventure.bag(player), { needs, makes } = RECIPES[recipe], { name } = itemInfo(makes);
  if (byHand(adventure.gear, recipe) && holds(bag, needs)) return says('make.hand', { thing: name });
  if (holds(bag, needs) && sewnAnywhere(adventure.gear, recipe, (bag.needle ?? 0) > 0)) return says('make.patch', { thing: name });
  if (holds(bag, needs)) return says('make.bench', { thing: name });
  return says('make.gather', { thing: name }, listItems(needs).filter(([item, of]) => (bag[item] ?? 0) < of).map(([item, of]) => { const hint = hintFor(adventure, item); return { item, have: bag[item] ?? 0, of, how: hint ? wimLine(hint).text : '', ...(hint && { hint }) }; }));
}

/** What to do at its steps that neither make something nor are a puzzle, in the words of the goal (`all` in client/goals.ts). */
const TO_DO: { readonly [S in GuideStep]?: string } = { wood: 'Cut down a tree with your axe', rock: 'Break a big gray rock with your pickaxe', seed: 'Plant your gem seed in the planter', imps: 'Beat thistle imps and collect their tufts' };
/** What a step of the longer first trail makes. */
const MAKES: { readonly [S in GuideStep]?: RecipeId } = { axe: 'axe_stone', pick: 'pick_stone', planter: 'planter', sword: 'thorn_sword', boots: 'leather_boots' };
export const madeAt = (step: GuideStep): RecipeId | null => MAKES[step] ?? null;
function nextOnIntro(adventure: Adventure, player: Player, step: GuideStep): WimSays | null {
  // Any of the first weapons will do, so it names the sword only while there isn't enough for one.
  const recipe = step === 'sword' ? FIRST_ARMS.find(arm => holds(adventure.bag(player), RECIPES[arm].needs)) ?? 'thorn_sword' : madeAt(step);
  if (recipe) return make(adventure, player, recipe);
  if (step === 'bench') return adventure.bag(player).workbench ? says('putBench') : make(adventure, player, 'workbench');
  const now = TO_DO[step];
  if (now) return says('now.any', { goal: now });
  // Its own lines are about the puzzle, and that one is solved.
  const cave = adventure.thingsOf('garden').map(g => String(g.state.board)).find(id => hasSolved(adventure, player, id) && !hasOpened(adventure, player, id));
  return cave === undefined ? null : says('now.any', { goal: lookInside(cave) });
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
  const step = ownStep(adventure, player), trail = step && nextOnTrail(adventure, player, step);
  if (trail) return trail;
  const bag = adventure.bag(player), armed = listItems(bag).some(([item]) => wearOf(item) === 'weapon'), row = GARDENS.filter(g => !isMissing(adventure.land.map, g.id)).map(g => hasSolved(adventure, player, g.id));
  if (!row[0]) return says('puzzle1');
  if (!armed && !adventure.thingsOf('workbench').length) return bag.workbench ? says('putBench') : make(adventure, player, 'workbench');
  if (!armed) return make(adventure, player, 'thorn_sword');
  if (bag.golden_thimble && !hasBeatenMantis(adventure, player)) return says('thimble');
  if (bag.needle && !hasSewn(adventure, player)) {
    if (listItems(bag).some(([item]) => isPatch(item))) return says('needle');
    const first = [ROLES[roleNow(adventure, player)].first, 'ladybird' as const].find(id => adventure.hasLearned(player, id));
    if (first) return make(adventure, player, first);
  }
  if (hasWon(adventure, player)) {
    const rest = [...adventure.thingsOf('garden'), ...adventure.thingsOf('cairns')].some(t => puzzleFor(adventure, player, t).solved !== true);
    if (hasStorm(adventure, player)) return rest ? says('beatAll') : says('allDone');
    if (bag.sky_bell) return says('bell');
    return says('mountain');
  }
  if (!row.every(Boolean)) return says('puzzles');
  if (!bag.waking_coal) return says('stones');
  return says('coal');
}

/** The first step that this person hasn't done. The group shares its puzzles, recipes and workbenches, and the rest is their own. How to solve a puzzle is never said here. */
export function nextStep(adventure: Adventure, player: Player): WimSays {
  if (adventure.gear) {
    const next = nextWithGear(adventure, player);
    // Shrines can be far away, so what comes next is said along with it.
    return canLevelUp(adventure, player) && (ownStep(adventure, player) ?? 'done') === 'done' ? before(['shrine', adventure.thingsOf('shrine').some(s => !hasUsed(adventure, player, s) && hasSeen(player, s)) ? 'shrine.map' : 'shrine.look'], next) : next;
  }
  const bag = adventure.bag(player), armed = listItems(bag).some(([item]) => wearOf(item) === 'weapon');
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

/** Which hard places it has warned them of, see hard-places.ts. */
const warnedNote = (adventure: Adventure, player: Player) => `wim:warned:${adventure.key(player)}`;
const warnedOf = (adventure: Adventure, player: Player): string[] => { const kept = adventure.recall(warnedNote(adventure, player)); return typeof kept === 'string' && kept ? kept.split(' ') : []; };
const partedNote = (adventure: Adventure, player: Player) => `wim:parted:${adventure.key(player)}`;

/** What it says the first time that someone comes to a puzzle with one of these animals. */
export const NEW_ANIMALS = ['new.mole', 'new.hogs'] as const satisfies readonly WimLineId[];
export type NewAnimal = (typeof NEW_ANIMALS)[number];
const animalsNote = (adventure: Adventure, player: Player) => `wim:animals:${adventure.key(player)}`;
const animalsBy = (adventure: Adventure, player: Player) => (adventure.recall(animalsNote(adventure, player)) ?? []) as NewAnimal[];
const rainNote = (adventure: Adventure, player: Player) => `wim:rain:${adventure.key(player)}`;
const treeNote = (adventure: Adventure, player: Player) => `wim:tree:${adventure.key(player)}`;
const northNote = (adventure: Adventure, player: Player) => `wim:north:${adventure.key(player)}`;

export const wim: Feature = {
  joined(adventure, player) { if (adventure.gear && hasWim(adventure.thingsOf('ruin'))) adventure.news('wim', { parted: adventure.recall(partedNote(adventure, player)) === true, animals: animalsBy(adventure, player), warned: warnedOf(adventure, player), rained: adventure.recall(rainNote(adventure, player)) === true, tree: adventure.recall(treeNote(adventure, player)) === true, north: adventure.recall(northNote(adventure, player)) === true }, player); },
  /** { talk: true }: they talk to it. { parted: true }: it has told them that they can go on without it. { animal }: it has pointed that one out. { warned: line }: it has said this before a hard place. { rained: true }: it has said something about their first rain. { tree: true }: it has said something about the first rare tree that got away. { north: true }: it has told them that the mountain mist is in the north. */
  ask(adventure, player, { talk, parted, animal, warned, rained, tree, north }) {
    const seen = NEW_ANIMALS.find(a => a === animal), before = seen && adventure.gear ? animalsBy(adventure, player) : null;
    if (before && !before.includes(seen!)) adventure.remember(animalsNote(adventure, player), [...before, seen!]);
    if (typeof warned === 'string' && warned.startsWith('warn.') && isWimLine(warned) && adventure.gear) { const all = warnedOf(adventure, player); if (!all.includes(warned)) adventure.remember(warnedNote(adventure, player), [...all, warned].join(' ')); }
    if (rained === true && adventure.gear) adventure.remember(rainNote(adventure, player), true);
    if (tree === true && adventure.gear) adventure.remember(treeNote(adventure, player), true);
    if (north === true && adventure.gear) adventure.remember(northNote(adventure, player), true);
    if (parted === true && adventure.gear) adventure.remember(partedNote(adventure, player), true);
    if (talk !== true || !hasWim(adventure.thingsOf('ruin'))) return;
    const next = nextStep(adventure, player);
    // Where the goals don't show from the start, they come from Wim. In worlds with gear this note is for the tablet, a step of the longer trail.
    if (!adventure.gear && !hasGoals(adventure, player)) adventure.remember(goalsNote(adventure, player), true);
    adventure.news('wim', next as unknown as Note, player);
  },
};
