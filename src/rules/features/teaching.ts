// What a solved puzzle brings in a world with gear: one recipe for the whole group or a patch for each person, and sometimes an item that wakes a boss for each person.
// Where puzzles are everyone's own (`isEachOwn` in rules/cave.ts), all of it is only for whoever solved it (`teachOwn`), and their friends get theirs by solving it too.
// Which recipes come first and what else there is stands in rules/teaches.ts.
import type { Adventure } from '../adventure';
import { BY_MATERIAL, isPiece } from '../builds';
import { cavesOn, isEachOwn, isGiven } from '../cave';
import { isRecipeId, itemInfo, listItems, RECIPES, recipesOf, wearOf, type ItemId, type RecipeId } from '../items';
import { isPatch, needsPendant, PIECES } from '../patchwork';
import { hasCook } from '../cook';
import { isGem } from '../mining';
import { hasWeaponMaps, MAP_IDS, WEAPON_MAPS, weaponOf } from '../weapon-maps';
import { stepOf } from '../station';
import { THREAD } from '../golden-thread';
import { AFTER, COMES_WITH, FIRST, FROM_BOSSES, FROM_MAPS, FROM_PARTS, FROM_TRADER, INTRO_KEEPS, INTRO_TEACHES, KNOWN, LATE, manyOf, MOMENTS, PENDANTS, TEACHES, WITH_NEEDLE, WITH_PENDANT } from '../teaches';
import { PATCH_PARTS, PATCH_STEPS, patchesOf, stepOfPatch, type PatchStep } from '../patch-order';
import { isOfUse, LEADS, nextLead, type Lead } from '../patch-leads';
import { isTrick, teachesTrick, TRICKS } from '../patch-tricks';
import { PUZZLE_PATCHES, WAYS } from '../patch-ways';
import type { Player } from '../world';
import { hasPut } from './bag';
import { knowsCooking } from './cook-stage';
import { skillOf } from './cooking';
import { isPathOpen } from './ending';
import { hasHarvested } from './farming';
import type { Feature } from './feature';
import { wornBy } from './gear';
import type { ImpKind } from './kinds';
import { boardOf } from './patchwork';
import { levelOf, MOST_LEVEL } from './levels';
import { isSilk } from './silk';
import { hasMinedAmber } from './mining';
import { hasOwnReached, isIntro, isKeyOnOwn, isOnOwn } from './guide-steps';
import { hadShorterTrail } from './older-trail';
import { hasOpened, puzzleFor } from './own-puzzles';
import { beganEarlier, hadPendant, isPatchTime, isStepOpen, openStep } from './patch-steps';
import { isCairnPlace, placeOfGarden, puzzlesAt } from './puzzle-places';

const PARTS = (Object.entries(FROM_PARTS) as [ItemId, readonly RecipeId[]][]).flatMap(([part, recipes]) => recipes.map(recipe => [part, recipe] as const));
/** What the puzzles of this world bring of their own. */
const ownOf = (adventure: Adventure) => (hasMaps(adventure) ? MAPPED : adventure.intro ? INTRO_TEACHES : TEACHES);
/** With a certain weapon at a certain puzzle, so that maps can lead there (rules/weapon-maps.ts). */
const MAPPED: typeof TEACHES = { ...INTRO_TEACHES, ...Object.fromEntries(MAP_IDS.flatMap(id => { const { puzzle } = WEAPON_MAPS[id]; return puzzle ? [[puzzle, { recipe: id }]] : []; })) };
const hasMaps = (adventure: Adventure) => adventure.intro && isEachOwn(adventure) && hasWeaponMaps(adventure.land.map);
/** The weapon that a map leads to at this puzzle. */
const mappedAt = (adventure: Adventure, puzzle: string) => (hasMaps(adventure) ? weaponOf(puzzle) : undefined);
/** Stays, also when the puzzle is reset or gets another board. */
const note = (puzzle: string) => `teaches:${puzzle}`;
const isTaught = (adventure: Adventure, puzzle: string) => adventure.recall(note(puzzle)) === true;
/** The same for one person, where puzzles are everyone's own. */
const ownNote = (key: string, puzzle: string) => `taught:${key}:${puzzle}`;
const wasTaught = (adventure: Adventure, player: Player, puzzle: string) => (isEachOwn(adventure) ? adventure.recall(ownNote(adventure.key(player), puzzle)) === true : isTaught(adventure, puzzle));
/** It teaches this person nothing more, or nobody where it is shared. */
export const markTaught = (adventure: Adventure, player: Player, puzzle: string) => adventure.remember(isEachOwn(adventure) ? ownNote(adventure.key(player), puzzle) : note(puzzle), true);
/** Every puzzle that this world has. */
const puzzlesIn = (adventure: Adventure): string[] => [
  ...adventure.thingsOf('garden').flatMap(({ state }) => placeOfGarden(String(state.board)) ?? []),
  ...adventure.thingsOf('cairns').flatMap(({ state }) => puzzlesAt(isCairnPlace(state.place) ? state.place : 'cairns1')),
];

/** On the longer first trail, what wakes the Seamantis comes only when she is next: once you have got to her and have your boots. Before that it would send people to her too early. */
const isEarly = (adventure: Adventure, player: Player) => isOnOwn(adventure, player) && !(hasOwnReached(adventure, player, 'mantis') && listItems(adventure.bag(player)).some(([item]) => itemInfo(item).wear === 'boots'));
/** Whether this person has solved it. While they go along the longer first trail by themselves only its own puzzles count. */
const hasFrom = (adventure: Adventure, player: Player, puzzle: string) => (isOnOwn(adventure, player) ? INTRO_TEACHES[puzzle]?.recipe !== undefined && adventure.thingsOf('garden').some(t => placeOfGarden(String(t.state.board)) === puzzle && hasOpened(adventure, player, String(t.state.board))) : wasTaught(adventure, player, puzzle));
/** Gives someone every boss item of the solved puzzles that they don't have. Nobody can lose one, so this happens once for each. */
function handOut(adventure: Adventure, player: Player) {
  // On the shorter trail the Golden Thimble came from another puzzle, which may be the only one of the two that is solved.
  for (const [puzzle, { gives }] of [...Object.entries(ownOf(adventure)), ...(hadShorterTrail(adventure) ? Object.entries(TEACHES) : [])]) {
    if (!gives || adventure.bag(player)[gives] || isEarly(adventure, player) || !hasFrom(adventure, player, puzzle)) continue;
    adventure.give(player, { [gives]: 1 });
    adventure.news('bag', { got: gives }, player);
  }
}
/** What no puzzle teaches, because one certain puzzle or an item does. */
const keptOut = (adventure: Adventure): (RecipeId | undefined)[] => [...Object.values(ownOf(adventure)).map(t => t.recipe), ...Object.values(FROM_PARTS).flat(), ...(Object.keys(MOMENTS) as RecipeId[]), ...Object.values(COMES_WITH).flat(), ...FROM_TRADER, ...FROM_MAPS, ...FROM_BOSSES, ...(adventure.intro ? INTRO_KEEPS : [])];
/** The recipes that are left for the group, or for this person. */
const leftFor = (adventure: Adventure, player?: Player): RecipeId[] => { const out = keptOut(adventure); return recipesOf(true).filter(id => !isForPatch(id) && !(player ? adventure.hasLearned(player, id) : adventure.knows(id)) && !out.includes(id) && !(needsPendant(RECIPES[id].makes) && !flows(adventure))); };
/** The patches that are left for one person, only those whose step is open for them. Where enemies teach their own trick, chance leaves those out until there is nothing else. */
const patchesLeft = (adventure: Adventure, player: Player): RecipeId[] => { const all = openPatches(adventure, player), others = LEADS.has(adventure) ? all.filter(id => !isTrick(RECIPES[id].makes)) : all; return others.length ? others : all; };
const openPatches = (adventure: Adventure, player: Player): RecipeId[] => { if (WAYS.has(adventure)) return []; const out = keptOut(adventure); return recipesOf(true).filter(id => { const { makes } = RECIPES[id]; return isForPatch(id) && !(BY_MATERIAL.has(adventure) && isPiece(id)) && !adventure.hasLearned(player, id) && !out.includes(id) && isPatchTime(adventure, player, makes) && hadPart(adventure, makes) && (!needsPendant(makes) || hadPendant(adventure, player)); }); };
const isForPatch = (id: RecipeId) => isPatch(RECIPES[id].makes);
/** Whether the group has had what a boss or a rock brings for this patch. Whoever knows what else that part teaches had one, even if it is used up by now. Everyone who sews has beaten the Seamantis. */
function hadPart(adventure: Adventure, patch: ItemId): boolean {
  const part = PATCH_PARTS[patch];
  return !part || part === 'living_thread' || (FROM_PARTS[part] ?? []).some(id => adventure.knows(id)) || [...adventure.players.values()].some(p => adventure.bag(p)[part]);
}
/** Whether anyone in the group has ever had a needle. */
const SEWS = 'teaches:needle', /** Since patches are everyone's own (`shareOut`). */ EACH = 'teaches:each';
const sews = (adventure: Adventure) => adventure.recall(SEWS) === true;
/** Whether anyone in the group has got a pendant from a boss yet. Before that, nobody has energy. */
const flows = (adventure: Adventure) => PENDANTS.some(id => adventure.knows(id));
/** How many puzzles brought patches so far, and how many of those someone has had their patch from. Beaten enemies make up for the rest, one patch at a time (`trickle`): for whoever wasn't there, joined later, or had no step open with one left. */
const TURNS = 'teaches:patches', got = (key: string) => `teaches:patches:${key}`;
const turns = (adventure: Adventure) => Number(adventure.recall(TURNS) ?? 0);
const owedNote = (key: string) => `teaches:owed:${key}`, owedOf = (adventure: Adventure, key: string) => turns(adventure) - Number(adventure.recall(got(key)) ?? 0);
/** Where puzzles are everyone's own, only a puzzle that had no patch for them owes them one. */
const owed = (adventure: Adventure, player: Player) => (isEachOwn(adventure) ? Number(adventure.recall(owedNote(adventure.key(player))) ?? 0) : owedOf(adventure, adventure.key(player)));
const pays = (adventure: Adventure, player: Player) => (isEachOwn(adventure) ? adventure.remember(owedNote(adventure.key(player)), Math.max(0, owed(adventure, player) - 1)) : adventure.remember(got(adventure.key(player)), turns(adventure) - owed(adventure, player) + 1));
/** How many puzzles are left that teach whatever comes next, to the group or this person. */
const puzzlesLeft = (adventure: Adventure, but = '', player?: Player) => puzzlesIn(adventure).filter(p => p !== but && !(player ? wasTaught(adventure, player, p) : isTaught(adventure, p)) && !ownOf(adventure)[p]?.recipe).length;
/** Someone's first needle: the first step of the patches. */
function startSewing(adventure: Adventure, player: Player) {
  adventure.remember(SEWS, true); adventure.remember(EACH, true);
  for (const recipe of adventure.intro ? WITH_NEEDLE.slice(0, 1) : WITH_NEEDLE) adventure.learnFor(player, recipe);
  openStep(adventure, player, 'first');
}
/**
 * So many enemies that someone has beaten bring them a patch that puzzles owe, or any that is left once every puzzle is solved.
 * along: from this level on they bring one now and then while puzzles are left too, because nothing new came for hours to whoever left out a single one.
 * late: from this level on only the strongest are left, so the fewer there are, the longer each takes. They all came within minutes before.
 */
const TRICKLE = { every: 10, along: { level: 4, every: 20 }, late: { level: 8, over: 300, most: 80 } } as const;
const beaten = new WeakMap<Player, number>();
/** How many they have beaten since their last one, written down at every tenth, so that whoever plays in short visits gets there too. */
const beatenNote = (key: string) => `teaches:beaten:${key}`;
/** For stages to try: the next patch from fights is only so many enemies away. */
export const nearlyTaught = (adventure: Adventure, player: Player, enemies: number) => adventure.remember(beatenNote(adventure.key(player)), TRICKLE.along.every - enemies);
/** How many enemies someone has to beat for a patch now, or null while only puzzles bring one. */
function takesNow(adventure: Adventure, player: Player, left: readonly RecipeId[]): number | null {
  const { every, along, late } = TRICKLE, owes = owed(adventure, player) > 0, all = !puzzlesLeft(adventure, '', player), level = levelOf(adventure, player);
  if (!left.length || isOnOwn(adventure, player) || (!owes && !all && !(isEachOwn(adventure) && level >= along.level))) return null;
  const few = LEADS.get(adventure)?.every ?? (owes || all ? every : along.every);
  return level < late.level || LEADS.get(adventure)?.every ? few : Math.min(late.most, Math.max(few, Math.round(late.over / left.length)));
}
const beatenOf = (adventure: Adventure, player: Player) => beaten.get(player) ?? (Number(adventure.recall(beatenNote(adventure.key(player)))) || 0);
/** Call this for each enemy that this person helped to beat. */
export function trickle(adventure: Adventure, player: Player) {
  const takes = takesNow(adventure, player, patchesLeft(adventure, player)), owes = owed(adventure, player) > 0;
  if (takes === null) return;
  const recipe = nextPatch(adventure, player, !puzzlesLeft(adventure, '', player));
  if (!recipe) return;
  const key = adventure.key(player), n = beatenOf(adventure, player) + 1;
  beaten.set(player, n < takes ? n : 0);
  if (n < takes) { if (n % 10 === 0) adventure.remember(beatenNote(key), n); return; }
  if (adventure.recall(beatenNote(key))) adventure.remember(beatenNote(key), 0);
  bring(adventure, player, recipe);
  if (owes) pays(adventure, player);
}
/** The enemies that would teach someone their trick now, where they do that. */
export const tricksFor = (adventure: Adventure, player: Player): ImpKind[] => (!LEADS.has(adventure) || isOnOwn(adventure, player) ? [] : (Object.entries(TRICKS) as [ImpKind, ItemId & RecipeId][]).filter(([, patch]) => !adventure.hasLearned(player, patch) && isPatchTime(adventure, player, patch) && (!needsPendant(patch) || hadPendant(adventure, player)) && isOfUse(patch, new Set(knownPatches(adventure, player)))).map(([kind]) => kind));
/** Call this for each enemy that this person helped to beat: the first strong one of its kind teaches its own trick. Returns the patch, or null. */
export function learnTrick(adventure: Adventure, player: Player, kind: ImpKind, rank: number): ItemId | null {
  const patch = teachesTrick(kind, rank);
  return patch && tricksFor(adventure, player).includes(kind) && adventure.learnFor(player, patch) ? patch : null;
}
/** Teaches someone a patch, and with one that explains a step also the other one that does, because a chain takes two and the first tricks are a choice. */
function bring(adventure: Adventure, player: Player, recipe: RecipeId) {
  const { makes } = RECIPES[recipe], step = PATCH_STEPS.find(s => (s.first as readonly ItemId[]).includes(makes)), left = patchesLeft(adventure, player);
  // Where a patch leads to the next one, only a chain takes two at once.
  for (const item of LEADS.has(adventure) && step?.id !== 'chains' ? [] : step?.first ?? []) { const other = left.find(id => id !== recipe && RECIPES[id].makes === item); if (other) adventure.learnFor(player, other); }
  adventure.learnFor(player, recipe);
}
/** What explains a step comes before the others of it. */
const explains = (left: readonly RecipeId[]) => PATCH_STEPS.flatMap((s: PatchStep): readonly ItemId[] => [...s.first, ...(s.next ?? [])]).map(item => left.find(id => RECIPES[id].makes === item)).find(id => id);
/** One of these at random that people can gather for by now. One that takes something you craft waits until `knows` says that you can, except for silk, whose recipes come with enough of the kind before, and gems, which rocks hold too. Those of LATE wait too, unless `all`, for when no puzzle is left to teach them later. */
function pick(adventure: Adventure, left: readonly RecipeId[], all: boolean, knows: (id: RecipeId) => boolean): RecipeId | undefined {
  const from = readyOf(adventure, left, all, knows);
  return from[Math.floor(adventure.random() * from.length)];
}
function readyOf(adventure: Adventure, left: readonly RecipeId[], all: boolean, knows: (id: RecipeId) => boolean): readonly RecipeId[] {
  const ready = left.filter(id => listItems(RECIPES[id].needs).every(([item]) => !isRecipeId(item) || isSilk(item) || isGem(item) || knows(item)));
  const now = ready.filter(id => !LATE.includes(id));
  return isPathOpen(adventure) || (all && !now.length) ? (ready.length ? ready : left) : now;
}
/** The next recipe for the group, or for this person: the first of FIRST, and then any. */
const nextRecipe = (adventure: Adventure, all: boolean, player?: Player) => { const left = leftFor(adventure, player); return FIRST.find(id => left.includes(id)) ?? pick(adventure, left, all, id => (player ? adventure.hasLearned(player, id) : adventure.knows(id))); };
/** The next patch for one person: what explains a step that has just opened, and then any. */
const nextPatch = (adventure: Adventure, player: Player, all: boolean): RecipeId | undefined => { if (LEADS.has(adventure)) return leadFor(adventure, player, all)?.id as RecipeId | undefined; const left = patchesLeft(adventure, player); return explains(left) ?? pick(adventure, left, all, id => adventure.hasLearned(player, id)); };
/** The patches that someone knows or has. */
const knownPatches = (adventure: Adventure, player: Player): ItemId[] => (Object.keys(PIECES) as ItemId[]).filter(id => isPatch(id) && (adventure.bag(player)[id] || (isRecipeId(id) && adventure.hasLearned(player, id))));
/** Where a patch leads to the next one: which that is right now, and from what. A step that has just opened comes first, with whichever of its patches suits them best, and chains with the two that make one. */
function leadFor(adventure: Adventure, player: Player, all: boolean): Lead | undefined {
  const left = patchesLeft(adventure, player), chain = explains(left.filter(id => stepOfPatch(RECIPES[id].makes) === 'chains'));
  if (chain) return { id: RECIPES[chain].makes, from: null, by: null, much: 0 };
  // By their steps, the earlier first.
  const ready = new Set<ItemId>(readyOf(adventure, left, all, id => adventure.hasLearned(player, id)).map(id => RECIPES[id].makes)), known = new Set(knownPatches(adventure, player)), inOrder = PATCH_STEPS.map(s => patchesOf(s.id).filter(id => ready.has(id)));
  const fresh = PATCH_STEPS.findIndex((s, i) => inOrder[i]!.length > 0 && !patchesOf(s.id).some(id => known.has(id))), worn = wornBy(adventure, player);
  return nextLead(fresh < 0 ? inOrder.flat() : inOrder[fresh]!, boardOf(adventure, player).pieces.map(p => p.item).filter(isPatch), worn.weapon ?? null, known, fresh < 0 ? known.size : 0);
}
/** What someone's board says about their next patch: which it is, what leads there, and how many of how many enemies they have beaten for it. of: 0 while only puzzles bring one. Null if there is none now. */
export interface NextPatch { readonly id: ItemId; readonly from: ItemId | null; readonly by: Lead['by']; readonly many: number; readonly of: number }
export function nextFor(adventure: Adventure, player: Player): NextPatch | null {
  if (!LEADS.has(adventure) || isOnOwn(adventure, player) || !isStepOpen(adventure, player, 'first')) return null;
  const lead = leadFor(adventure, player, !puzzlesLeft(adventure, '', player));
  if (!lead) return null;
  const of = takesNow(adventure, player, patchesLeft(adventure, player)) ?? 0;
  return { id: lead.id, from: lead.from, by: lead.by, many: of ? Math.min(beatenOf(adventure, player), of - 1) : 0, of };
}
/** What a puzzle off the longer first trail brings right away, to whoever solves it, and if it is one that all share, such as the cairns, to everyone who plays: enough gem fruit for the wand or the sword. */
const TREAT: ItemId = 'glow_gem', TREATS = 3;
function treat(adventure: Adventure, player: Player, puzzle: string) {
  const note = `treat:${puzzle}:${adventure.key(player)}`;
  if (adventure.recall(note)) return;
  adventure.remember(note, true);
  adventure.give(player, { [TREAT]: TREATS }); adventure.news('bag', { got: TREAT, many: TREATS }, player);
}
/** What a puzzle that someone solved by themselves gives them. Returns false if it had nothing new for them, which happens once for each puzzle: its cave then has a material instead (puzzle-finds.ts). */
export function teachOwn(adventure: Adventure, player: Player, puzzle: string): boolean {
  const each = isEachOwn(adventure), recipe = ownOf(adventure)[puzzle]?.recipe, others = puzzlesLeft(adventure, puzzle, player);
  if (each && wasTaught(adventure, player, puzzle)) return true;
  // What any other puzzle would have taught comes at the end of the trail (`goOn`).
  if ((!recipe || mappedAt(adventure, puzzle)) && (!each || isOnOwn(adventure, player))) { treat(adventure, player, puzzle); return true; }
  let isNew: boolean;
  if (each) markTaught(adventure, player, puzzle);
  if (recipe && (!each || isOnOwn(adventure, player) || !adventure.hasLearned(player, recipe))) isNew = adventure.learnFor(player, recipe) || !each;
  else isNew = teachNext(adventure, player, others);
  if (puzzlePatches(adventure, player)) isNew = true;
  handOut(adventure, player);
  return isNew;
}
/** Where every patch has one way to get it (rules/patch-ways.ts), the first puzzles that someone solves once they can sew bring certain ones, whichever those are. Returns whether this one did. */
function puzzlePatches(adventure: Adventure, player: Player): boolean {
  if (!WAYS.has(adventure) || isOnOwn(adventure, player) || !adventure.bag(player).needle) return false;
  const note = `teaches:puzzles:${adventure.key(player)}`, many = Number(adventure.recall(note)) || 0, patches = PUZZLE_PATCHES[many];
  if (!patches) return false;
  adventure.remember(note, many + 1);
  for (const patch of patches) adventure.learnFor(player, patch);
  return true;
}
/** The next thing for one person: a recipe or a patch, as `teach` picks it for a group. others: how many puzzles they have left after this one. Returns whether there was any. */
function teachNext(adventure: Adventure, player: Player, others: number): boolean {
  let isNew = false;
  const count = Math.max(1, Math.ceil(leftFor(adventure, player).length / (others + 1)) + (others ? 0 : 1));
  for (let i = 0; i < count; i++) {
    const recipe = nextRecipe(adventure, !others, player);
    if (i > 0 || (recipe && FIRST.includes(recipe)) || !isPatchTurn(adventure, [player], recipe, player)) { if (recipe && adventure.learnFor(player, recipe)) isNew = true; continue; }
    const patch = nextPatch(adventure, player, !others);
    if (patch) { bring(adventure, player, patch); isNew = true; continue; }
    adventure.remember(owedNote(adventure.key(player)), owed(adventure, player) + 1);
  }
  return isNew;
}
/** Someone who is past the Seamantis, or comes back later: what they solved on the way teaches now what it hasn't yet. Whoever has no puzzle left learns the rest. */
const wentOn = new WeakSet<Player>();
function goOn(adventure: Adventure, player: Player) {
  wentOn.add(player);
  for (const thing of [...adventure.thingsOf('garden'), ...adventure.thingsOf('cairns')]) {
    if (!isGiven(puzzleFor(adventure, player, thing))) continue;
    const place = placeOfGarden(String(thing.state.board));
    for (const puzzle of thing.kind === 'garden' ? (place ? [place] : []) : isCairnPlace(thing.state.place) ? puzzlesAt(thing.state.place) : []) {
      // Those of the trail gave their recipe on the way.
      const weapon = mappedAt(adventure, puzzle);
      // Whoever solved it before it taught this weapon learns that now, besides what it brought them then.
      if (weapon && wasTaught(adventure, player, puzzle)) adventure.learnFor(player, weapon);
      else if (ownOf(adventure)[puzzle]?.recipe && !weapon) markTaught(adventure, player, puzzle); else teachOwn(adventure, player, puzzle);
    }
  }
  handOut(adventure, player);
  if (puzzlesIn(adventure).length && !puzzlesLeft(adventure, '', player)) for (const recipe of leftFor(adventure, player)) adventure.learnFor(player, recipe);
}
/** A world from before every puzzle was everyone's own: these people have had what the group's puzzles taught. */
export function sharedTeaching(adventure: Adventure, keys: readonly string[]) {
  const taught = puzzlesIn(adventure).filter(puzzle => isTaught(adventure, puzzle));
  for (const key of keys) { for (const puzzle of taught) adventure.remember(ownNote(key, puzzle), true); adventure.remember(owedNote(key), Math.max(0, owedOf(adventure, key))); }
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
/** Whether a puzzle brings patches now: if one would explain a new step to somebody, if the group has no other recipe left, and otherwise as often as there are more of them. */
function isPatchTurn(adventure: Adventure, sewing: readonly Player[], recipe: RecipeId | undefined, player?: Player): boolean {
  const left = sewing.map(p => patchesLeft(adventure, p));
  if (!recipe || left.some(explains)) return true;
  const most = Math.max(0, ...left.map(l => l.length));
  return adventure.random() * (most + leftFor(adventure, player).length) < most;
}
function givePatches(adventure: Adventure, sewing: readonly Player[], all: boolean) {
  adventure.remember(TURNS, turns(adventure) + 1);
  for (const player of sewing) {
    const patch = nextPatch(adventure, player, all);
    if (patch) { bring(adventure, player, patch); pays(adventure, player); continue; }
    // Theirs comes later, so there is something else for now.
    adventure.give(player, { golden_acorn: 1 }); adventure.news('bag', { got: 'golden_acorn' }, player);
  }
}
/** Call this when a puzzle is solved, in a world with gear whose puzzles are shared. */
export function teach(adventure: Adventure, puzzle: string, by?: Player) {
  if (isTaught(adventure, puzzle)) return;
  const own = ownOf(adventure)[puzzle]?.recipe, others = puzzlesLeft(adventure, puzzle);
  // On the longer first trail only its own puzzles teach something. What the others would have taught comes at its end (`step`).
  if (!own && isIntro(adventure)) { waiting.add(adventure); if (by) for (const player of adventure.players.values()) if (player === by || isOnOwn(adventure, player)) treat(adventure, player, puzzle); return; }
  adventure.remember(note(puzzle), true);
  if (own && !adventure.knows(own)) adventure.learn(own);
  else if (!own || !isIntro(adventure)) {
    // One thing each: a recipe for the group, or a patch for each person, who may be at another step than their friends. Only where a world has fewer puzzles than recipes does one bring more, so that nothing stays out of reach, but never more than one patch, because each takes some thought.
    const count = Math.max(1, Math.ceil(leftFor(adventure).length / (others + 1)) + (others ? 0 : 1)), sewing = [...adventure.players.values()].filter(p => !isOnOwn(adventure, p));
    for (let i = 0; i < count; i++) {
      const recipe = nextRecipe(adventure, !others);
      if (i === 0 && !(recipe && FIRST.includes(recipe)) && isPatchTurn(adventure, sewing, recipe)) givePatches(adventure, sewing, !others);
      else if (recipe) adventure.learn(recipe);
    }
  }
  for (const player of adventure.players.values()) handOut(adventure, player);
}

/** The garden beds also wait for the cook in the Mushroom Hollow, where there is one. */
const growsFood = (adventure: Adventure, player: Player) => knowsCooking(adventure, player) && hasHarvested(adventure, player);
/** What people fight with. */
const isWielded = (recipe: RecipeId) => wearOf(RECIPES[recipe].makes) === 'weapon';
/** Whether someone has done what teaches these, see `MOMENTS`. */
const HAS_DONE: Readonly<Record<keyof typeof MOMENTS, (adventure: Adventure, player: Player) => boolean>> = {
  garden_plot: growsFood, planter_row: growsFood, long_planter: growsFood,
  pail: (a, p) => skillOf(a, p).made.length > 0,
  pick_amber: (a, p) => hasMinedAmber(a, p),
  rain_chain: (a, p) => hasPut(a, p, 'garden_plot'),
  golden_thread: (a, p) => THREAD.on && levelOf(a, p) >= MOST_LEVEL,
  spirit_salt: (a, p) => knowsCooking(a, p) && [...a.thingsOf('cooking_fire')].some(fire => stepOf(fire) > 1),
};
/** Saved worlds that are past the moment that teaches a recipe learn it now, because nothing else would. */
const caughtUp = new WeakSet<Adventure>();
function catchUp(adventure: Adventure) {
  caughtUp.add(adventure);
  if (puzzlesIn(adventure).length && !puzzlesLeft(adventure)) for (const recipe of leftFor(adventure)) adventure.learn(recipe);
}
/** Patches were the group's once. Everyone who played there by then keeps all of them, and what came with a needle or with energy later. Whoever comes after that begins with the first step. Before anyone joins, so nobody is told. */
function shareOut(adventure: Adventure) {
  if (adventure.recall(EACH) || !sews(adventure)) return;
  adventure.remember(EACH, true);
  if (flows(adventure)) adventure.learn('glass_bead');
  for (const recipe of [...WITH_NEEDLE, ...recipesOf(true).filter(id => isForPatch(id) && adventure.knows(id))]) adventure.learn(recipe);
  for (const key of adventure.known) if (!isKeyOnOwn(adventure, key)) beganEarlier(adventure, key);
}

/** Worlds where a puzzle was solved that teaches nothing before the longer first trail is over. */
const waiting = new WeakSet<Adventure>();
/** Teaches what solved puzzles haven't taught yet. */
function teachSolved(adventure: Adventure) {
  for (const { state } of adventure.thingsOf('garden')) { const place = placeOfGarden(String(state.board)); if (place && (state.solved || state.gone)) teach(adventure, place); }
  for (const { state } of adventure.thingsOf('cairns')) if (state.solved && isCairnPlace(state.place)) for (const puzzle of puzzlesAt(state.place)) teach(adventure, puzzle);
}

export const teaching: Feature = {
  gear: true,
  open(adventure) {
    for (const recipe of KNOWN) if (!adventure.intro || !INTRO_KEEPS.includes(recipe)) adventure.learn(recipe);
    shareOut(adventure);
    // Solved before puzzles taught anything.
    if (!isEachOwn(adventure)) teachSolved(adventure);
  },
  joined: handOut,
  step(adventure) {
    for (const [first, others] of Object.entries(COMES_WITH) as [RecipeId, readonly RecipeId[]][]) {
      if (adventure.knows(first)) for (const other of others) if (!adventure.knows(other)) adventure.learn(other);
      if (adventure.intro) for (const player of adventure.players.values()) if ((isEachOwn(adventure) || isOnOwn(adventure, player)) && adventure.hasLearned(player, first)) for (const other of others) adventure.learnFor(player, other);
    }
    // A test link says itself which recipes people know.
    if (adventure.land.map.empty) return;
    // What was too early when its puzzle was solved.
    if (adventure.intro) for (const player of adventure.players.values()) if (hasOwnReached(adventure, player, 'mantis')) handOut(adventure, player);
    if (isEachOwn(adventure)) { for (const player of adventure.players.values()) if (!wentOn.has(player) && !isOnOwn(adventure, player)) goOn(adventure, player); } else {
      if (waiting.has(adventure) && !isIntro(adventure)) { waiting.delete(adventure); teachSolved(adventure); }
      if (!caughtUp.has(adventure)) catchUp(adventure);
    }
    for (const player of adventure.players.values()) if (adventure.bag(player).needle && !isOnOwn(adventure, player) && !isStepOpen(adventure, player, 'first')) startSewing(adventure, player);
    // Also whoever has had one since before pendants brought any.
    for (const player of adventure.players.values()) if (adventure.bag(player).needle && !isOnOwn(adventure, player) && hadPendant(adventure, player)) for (const recipe of WITH_PENDANT) if (!adventure.hasLearned(player, recipe)) adventure.learnFor(player, recipe);
    for (const player of adventure.players.values()) if (!isOnOwn(adventure, player)) for (const [recipe, did] of Object.entries(HAS_DONE) as [RecipeId, typeof hasHarvested][]) if (!adventure.hasLearned(player, recipe) && did(adventure, player)) adventure.learnFor(player, recipe);
    // On the longer trail that waits until its end.
    if (!isIntro(adventure)) for (const [part, recipe] of PARTS) {
      // The cook in the Mushroom Hollow gives everyone their own.
      if (recipe === 'cooking_fire' && hasCook(adventure.land.map)) continue;
      // Weapons are each person's own where puzzles are, so whoever finds the first silver doesn't teach their friends the sword. What the group knew before stays known.
      if (isEachOwn(adventure) && isWielded(recipe)) {
        for (const player of adventure.players.values()) if (!isOnOwn(adventure, player) && !adventure.hasLearned(player, recipe) && (adventure.bag(player)[part] ?? 0) >= manyOf(part)) adventure.learnFor(player, recipe);
        continue;
      }
      // On land with a cave that brings it, it comes from there.
      if (adventure.knows(recipe) || cavesOn(adventure.land.map).some(c => c.learns?.includes(recipe))) continue;
      // Whoever knows the other thing it teaches had an ember, even if it is used up by now.
      const had = (recipe === 'canoe' || PENDANTS.includes(recipe)) && FROM_PARTS[part]!.some(id => adventure.knows(id));
      // Only they get the big card. The others read in a small line who found it.
      const finders = [...adventure.players.values()].filter(p => (adventure.bag(p)[part] ?? 0) >= manyOf(part) && (!AFTER[recipe] || adventure.hasLearned(p, AFTER[recipe])));
      if (had || finders.length) adventure.learn(recipe, finders);
    }
  },
};
