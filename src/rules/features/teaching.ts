// What a solved puzzle brings in a world with gear: one recipe for the whole group, and sometimes an item that wakes a boss for each person.
// Which recipes come first and what else there is stands in rules/teaches.ts.
import type { Adventure } from '../adventure';
import { isRecipeId, itemInfo, listItems, RECIPES, recipesOf, type ItemId, type RecipeId } from '../items';
import { isPatch, needsPendant } from '../patchwork';
import { COMES_WITH, FIRST, FROM_PARTS, INTRO_KEEPS, INTRO_TEACHES, KNOWN, LATE, PENDANTS, TEACHES, WITH_NEEDLE } from '../teaches';
import { PATCH_PARTS, PATCH_STEPS, type PatchStep } from '../patch-order';
import type { Player } from '../world';
import { isPathOpen } from './ending';
import type { Feature } from './feature';
import { hasOwnReached, isIntro, isOnOwn } from './guide-steps';
import { hadShorterTrail } from './older-trail';
import { gardenFor } from './own-puzzles';
import { beganEarlier, isPatchTime, isStepOpen, openStep } from './patch-steps';
import { isCairnPlace, placeOfGarden, puzzlesAt } from './puzzle-places';

const PARTS = (Object.entries(FROM_PARTS) as [ItemId, readonly RecipeId[]][]).flatMap(([part, recipes]) => recipes.map(recipe => [part, recipe] as const));
/** What the puzzles of this world bring of their own. */
const ownOf = (adventure: Adventure) => (adventure.intro ? INTRO_TEACHES : TEACHES);
/** Stays, also when the puzzle is reset or gets another board. */
const note = (puzzle: string) => `teaches:${puzzle}`;
const isTaught = (adventure: Adventure, puzzle: string) => adventure.recall(note(puzzle)) === true;
/** Every puzzle that this world has. */
const puzzlesIn = (adventure: Adventure): string[] => [
  ...adventure.thingsOf('garden').flatMap(({ state }) => placeOfGarden(String(state.board)) ?? []),
  ...adventure.thingsOf('cairns').flatMap(({ state }) => puzzlesAt(isCairnPlace(state.place) ? state.place : 'cairns1')),
];

/** On the longer first trail, what wakes the Seamantis comes only when she is next: once you have got to her and have your boots. Before that it would send people to her too early. */
const isEarly = (adventure: Adventure, player: Player) => isOnOwn(adventure, player) && !(hasOwnReached(adventure, player, 'mantis') && listItems(adventure.bag(player)).some(([item]) => itemInfo(item).wear === 'boots'));
/** Whether this person has solved it. While they go along the longer first trail by themselves only its own puzzles count. */
const hasFrom = (adventure: Adventure, player: Player, puzzle: string) => (isOnOwn(adventure, player) ? INTRO_TEACHES[puzzle]?.recipe !== undefined && adventure.thingsOf('garden').some(t => placeOfGarden(String(t.state.board)) === puzzle && gardenFor(adventure, player, t).solved === true) : isTaught(adventure, puzzle));
/** Gives someone every boss item of the solved puzzles that they don't have. Nobody can lose one, so this happens once for each. */
function handOut(adventure: Adventure, player: Player) {
  // On the shorter trail the Golden Thimble came from another puzzle, which may be the only one of the two that is solved.
  for (const [puzzle, { gives }] of [...Object.entries(ownOf(adventure)), ...(hadShorterTrail(adventure) ? Object.entries(TEACHES) : [])]) {
    if (!gives || adventure.bag(player)[gives] || isEarly(adventure, player) || !hasFrom(adventure, player, puzzle)) continue;
    adventure.give(player, { [gives]: 1 });
    adventure.news('bag', { got: gives }, player);
  }
}
/** The recipes that are left for puzzles, without those that one certain puzzle or an item teaches. */
const leftFor = (adventure: Adventure): RecipeId[] => {
  const own: (RecipeId | undefined)[] = [...Object.values(ownOf(adventure)).map(t => t.recipe), ...Object.values(FROM_PARTS).flat(), ...Object.values(COMES_WITH).flat(), ...(adventure.intro ? INTRO_KEEPS : [])];
  return recipesOf(true).filter(id => { const { makes } = RECIPES[id]; return !adventure.knows(id) && !own.includes(id) && !waits(adventure, id) && (!isPatch(makes) || (sews(adventure) && isPatchTime(adventure, makes) && hadPart(adventure, makes))); });
};
const isForPatch = (id: RecipeId) => isPatch(RECIPES[id].makes);
/** Whether the group has had what a boss or a rock brings for this patch. Whoever knows what else that part teaches had one, even if it is used up by now. Everyone who sews has beaten the Seamantis. */
function hadPart(adventure: Adventure, patch: ItemId): boolean {
  const part = PATCH_PARTS[patch];
  return !part || part === 'living_thread' || (FROM_PARTS[part] ?? []).some(id => adventure.knows(id)) || [...adventure.players.values()].some(p => adventure.bag(p)[part]);
}
/** Whether anyone in the group has ever had a needle. Before that, puzzles teach no patches. */
const SEWS = 'teaches:needle';
const sews = (adventure: Adventure) => adventure.recall(SEWS) === true;
/** Whether anyone in the group has got a pendant from a boss yet. Before that, nobody has energy. */
const flows = (adventure: Adventure) => PENDANTS.some(id => adventure.knows(id));
/** Whether a recipe is for something that would do nothing yet. */
const waits = (adventure: Adventure, id: RecipeId) => needsPendant(RECIPES[id].makes) && !flows(adventure);
/** How many puzzles had nothing left to teach because the rest are patches of later steps. Beaten enemies make up for them, one patch at a time (`trickle`). */
const OWED = 'teaches:owed';
const owed = (adventure: Adventure) => Number(adventure.recall(OWED) ?? 0);
/** How many puzzles are left that teach whatever comes next. */
const puzzlesLeft = (adventure: Adventure, but = '') => puzzlesIn(adventure).filter(p => p !== but && !isTaught(adventure, p) && !ownOf(adventure)[p]?.recipe).length;
/** The first needle: the first step of the patches. */
function startSewing(adventure: Adventure) {
  adventure.remember(SEWS, true);
  for (const recipe of WITH_NEEDLE) adventure.learn(recipe);
  openStep(adventure, 'first');
}
/** So many beaten enemies bring one of the patches that puzzles owe, or any that is left once every puzzle is solved. */
const TRICKLE = 10;
const beaten = new WeakMap<Adventure, number>();
/** Call this for each beaten enemy. */
export function trickle(adventure: Adventure) {
  if (!sews(adventure) || (!owed(adventure) && puzzlesLeft(adventure))) return;
  const recipe = pick(adventure, !puzzlesLeft(adventure), 'only');
  if (!recipe) return;
  const n = (beaten.get(adventure) ?? 0) + 1;
  beaten.set(adventure, n % TRICKLE);
  if (n < TRICKLE) return;
  bring(adventure, recipe);
  if (owed(adventure)) adventure.remember(OWED, owed(adventure) - 1);
}
/** Teaches the group a recipe, and with a patch that explains a step also the other one that does, because a chain takes two and the first tricks are a choice. */
function bring(adventure: Adventure, recipe: RecipeId): boolean {
  const { makes } = RECIPES[recipe], step = PATCH_STEPS.find(s => (s.first as readonly ItemId[]).includes(makes)), left = leftFor(adventure);
  for (const item of step?.first ?? []) { const other = left.find(id => id !== recipe && RECIPES[id].makes === item); if (other) adventure.learn(other); }
  return adventure.learn(recipe);
}
/** What explains a step comes before the others of it. */
const explains = (adventure: Adventure, left: readonly RecipeId[]) => PATCH_STEPS.filter(s => isStepOpen(adventure, s.id)).flatMap((s: PatchStep): readonly ItemId[] => [...s.first, ...(s.next ?? [])]).map(item => left.find(id => RECIPES[id].makes === item)).find(id => id);
/** The next recipe: the first of FIRST, then the patch that explains a step that has just opened, and then any that people can gather for by now. One that takes something you craft waits until you know that. Those of LATE wait too, unless `all`, for when no puzzle is left to teach them later. */
function pick(adventure: Adventure, all = false, patches: 'too' | 'only' | 'none' = 'too'): RecipeId | undefined {
  const left = leftFor(adventure).filter(id => patches === 'too' || isForPatch(id) === (patches === 'only')), first = FIRST.find(id => left.includes(id)) ?? explains(adventure, left);
  if (first) return first;
  const ready = left.filter(id => listItems(RECIPES[id].needs).every(([item]) => !isRecipeId(item) || adventure.knows(item)));
  const now = ready.filter(id => !LATE.includes(id)), from = isPathOpen(adventure) || (all && !now.length) ? (ready.length ? ready : left) : now;
  return from[Math.floor(adventure.random() * from.length)];
}
/** What a puzzle off the longer first trail brings whoever solves it right away: enough gem fruit for the wand or the sword. */
const TREAT: ItemId = 'glow_gem', TREATS = 3;
function treat(adventure: Adventure, player: Player, puzzle: string) {
  const note = `treat:${puzzle}:${adventure.key(player)}`;
  if (adventure.recall(note)) return;
  adventure.remember(note, true);
  adventure.give(player, { [TREAT]: TREATS }); adventure.news('bag', { got: TREAT }, player);
}
/** The same for someone who goes along the longer first trail by themselves. */
export function teachOwn(adventure: Adventure, player: Player, puzzle: string) {
  const recipe = INTRO_TEACHES[puzzle]?.recipe;
  if (!recipe) { treat(adventure, player, puzzle); return; }
  adventure.learnFor(player, recipe);
  handOut(adventure, player);
}
/** What someone who has just become part of the group solved before that nobody else had. */
export function teachGroup(adventure: Adventure, boards: readonly string[]) {
  for (const board of boards) {
    const puzzle = placeOfGarden(board);
    if (!puzzle) continue;
    // They bring its recipe along, so it teaches no other.
    if (INTRO_TEACHES[puzzle]?.recipe) adventure.remember(note(puzzle), true); else teach(adventure, puzzle);
  }
}
/** Call this when a puzzle is solved, in a world with gear. */
export function teach(adventure: Adventure, puzzle: string, by?: Player) {
  if (isTaught(adventure, puzzle)) return;
  const own = ownOf(adventure)[puzzle]?.recipe, others = puzzlesLeft(adventure, puzzle);
  // On the longer first trail only its own puzzles teach something. What the others would have taught comes at its end (`step`).
  if (!own && isIntro(adventure)) { waiting.add(adventure); if (by) treat(adventure, by, puzzle); return; }
  adventure.remember(note(puzzle), true);
  if (own && !adventure.knows(own)) adventure.learn(own);
  else if (!own || !isIntro(adventure)) {
    // One each. Only where a world has fewer puzzles than recipes does one teach more, so that nothing stays out of reach. But never more than one patch, or the two that begin a step, because each takes some thought. The rest of those come from beaten enemies.
    const count = Math.max(1, Math.ceil(leftFor(adventure).filter(id => !isForPatch(id)).length / (others + 1)) + (others ? 0 : 1));
    let learned = 0, patch = false;
    for (let i = 0; i < count; i++) { const recipe = pick(adventure, !others, patch ? 'none' : 'too'); if (recipe && bring(adventure, recipe)) { learned++; patch ||= isForPatch(recipe); } }
    if (!learned) adventure.remember(OWED, owed(adventure) + 1);
    if (!learned) for (const player of adventure.players.values()) { adventure.give(player, { golden_acorn: 1 }); adventure.news('bag', { got: 'golden_acorn' }, player); }
  }
  for (const player of adventure.players.values()) handOut(adventure, player);
}

/** Saved worlds that are past the moment that teaches a recipe learn it now, because nothing else would. */
const caughtUp = new WeakSet<Adventure>();
function catchUp(adventure: Adventure) {
  caughtUp.add(adventure);
  // Whoever had a needle before these came with it, and energy before the beads did.
  if (sews(adventure)) { for (const recipe of WITH_NEEDLE) adventure.learn(recipe); beganEarlier(adventure); if (flows(adventure)) adventure.learn('glass_bead'); }
  if (puzzlesIn(adventure).length && !puzzlesLeft(adventure)) for (const recipe of leftFor(adventure)) if (!isForPatch(recipe)) adventure.learn(recipe);
}

/** Worlds where a puzzle was solved that teaches nothing before the longer first trail is over. */
const waiting = new WeakSet<Adventure>();
/** Teaches what solved puzzles haven't taught yet. */
function teachSolved(adventure: Adventure) {
  for (const { state } of adventure.thingsOf('garden')) { const place = placeOfGarden(String(state.board)); if (place && state.solved) teach(adventure, place); }
  for (const { state } of adventure.thingsOf('cairns')) if (state.solved && isCairnPlace(state.place)) for (const puzzle of puzzlesAt(state.place)) teach(adventure, puzzle);
}

export const teaching: Feature = {
  gear: true,
  open(adventure) {
    for (const recipe of KNOWN) if (!adventure.intro || !INTRO_KEEPS.includes(recipe)) adventure.learn(recipe);
    // Solved before puzzles taught anything.
    teachSolved(adventure);
  },
  joined: handOut,
  step(adventure) {
    for (const [first, others] of Object.entries(COMES_WITH) as [RecipeId, readonly RecipeId[]][]) {
      if (adventure.knows(first)) for (const other of others) if (!adventure.knows(other)) adventure.learn(other);
      if (adventure.intro) for (const player of adventure.players.values()) if (isOnOwn(adventure, player) && adventure.hasLearned(player, first)) for (const other of others) adventure.learnFor(player, other);
    }
    // A test link says itself which recipes people know.
    if (adventure.land.map.empty) return;
    // What was too early when its puzzle was solved.
    if (adventure.intro) for (const player of adventure.players.values()) if (hasOwnReached(adventure, player, 'mantis')) handOut(adventure, player);
    if (waiting.has(adventure) && !isIntro(adventure)) { waiting.delete(adventure); teachSolved(adventure); }
    if (!caughtUp.has(adventure)) catchUp(adventure);
    if (!sews(adventure) && [...adventure.players.values()].some(p => adventure.bag(p).needle)) startSewing(adventure);
    // On the longer trail that waits until its end.
    if (!isIntro(adventure)) for (const [part, recipe] of PARTS) {
      if (adventure.knows(recipe)) continue;
      // Whoever knows the other thing it teaches had an ember, even if it is used up by now.
      const had = (recipe === 'canoe' || PENDANTS.includes(recipe)) && FROM_PARTS[part]!.some(id => adventure.knows(id));
      if (had || [...adventure.players.values()].some(p => adventure.bag(p)[part])) adventure.learn(recipe);
    }
  },
};
