// The first trail, on land that has one (`places.hedge` in rules/wide-map.ts): one thing to learn after the other.
// One easy fence puzzle close by comes first. With that solved the whole hedge goes. Then gather for a workbench, plant a seed, beat an imp and make the sword. The first three gardens of puzzle-board.ts lie just outside, one after the other.
// Worlds with `intro` have a longer one, INTRO_STEPS in guide-steps.ts, on land of its own (rules/intro-land.ts), without a hedge. It ends with the Seamantis and the first patch. Nothing there takes amber: people only have stone tools.
// The steps only say what Wim and the goals hint at next. People can do things in any order: `JUMPS` skips what they no longer need, and `keepUp` teaches a recipe as soon as what comes before it is done.
// The shorter trail the group goes through once, together, and whoever comes later finds everything open.
// The longer one everyone goes through by themselves, up to the Seamantis, whoever else is there and whenever they come (`ownStep`, `isOnOwn` in guide-steps.ts). She wakes once all of them are ready and with her (`waitsFor`). Then they are part of the group (`joinGroup`), which shares recipes and puzzles from there.
import type { Adventure, Note } from '../adventure';
import { bestAxe } from '../chopping';
import { cropOf } from '../crops';
import { itemInfo, listItems, RECIPE_IDS, type Items, type RecipeId } from '../items';
import { isEachOwn } from '../cave';
import { bestPick, ORES } from '../mining';
import { FROM_MANTIS, WITH_NEEDLE } from '../teaches';
import { INTRO_SPOTS } from '../intro-land';
import { FIRST_IMPS } from '../wide-map';
import type { Thing } from '../things';
import type { Player } from '../world';
import { arrivalOn } from '../waterfall';
import { far } from '../numbers';
import type { Feature } from './feature';
import { offerRole } from './first-role';
import { keepPlace, roomOf, roomPlaceOf } from './first-room';
import { BACK_AFTER_MS, closedWithGear, hides } from './gathering';
import { open } from './gathering-spots';
import { FLAG, hedgeOf, OUTSIDE, stageAt, type Spot } from './grove';
import { hasGoals } from './has-goals';
import { GUIDE_NOTE as NOTE, guideStep, INTRO_STEPS, hasOwnReached, hasReached, isLessonDone, isOnOwn, LEARNS, ownStep, ownStepNote, stepsOf, TUFTS, type GuideStep } from './guide-steps';
import { hasLookedAt, hasPut } from './bag';
import { levelOf } from './levels';
import { bringIn, hasOpened, takeAlong } from './own-puzzles';
import { teachGroup } from './teaching';
import { hasSewn } from './patchwork';
import { GARDENS, reachOf } from './puzzle-board';
import { LESSON } from './puzzle-places';

/** The gate across the dirt path to the first of the three gardens outside. It used to open before the others, so it may stand open in a saved world. */
const TO_GARDENS = 'bench';
/** How fast the hedge goes once the puzzle is solved, outward from there, in tiles a second. */
const GOES = 13;
const LOOKS_EVERY = 250;

/** So many gem plants stood in the glade in worlds that began before gem seeds needed a planter. One more was planted by people. */
const OLD_PLANTS = 2;

const everyone = (adventure: Adventure) => [...adventure.players.values()];
const hasWeapon = (adventure: Adventure, player: Player) => listItems(adventure.bag(player)).some(([item]) => itemInfo(item).wear === 'weapon');
/** When the hedge began to go. */
const goesAt = new WeakMap<Adventure, number>();
/** Whether the group has done this, on the shorter trail. */
const IS_DONE: { readonly [S in GuideStep]?: (adventure: Adventure) => boolean } = {
  bench: a => a.thingsOf('workbench').length > 0,
  puzzle: isLessonDone,
  seed: a => a.thingsOf('gem_plant').length > OLD_PLANTS || a.thingsOf('planter').some(t => cropOf(t) !== null),
  tuft: a => everyone(a).some(p => (a.bag(p).thistle_tuft ?? 0) > 0 || hasWeapon(a, p)),
  sword: a => everyone(a).some(p => hasWeapon(a, p)),
};

const minedNote = (adventure: Adventure, player: Player) => `guide:mined:${adventure.key(player)}`;
/** Someone helped to break a rock. */
export function hasMined(adventure: Adventure, player: Player) { if (isOnOwn(adventure, player) && !adventure.recall(minedNote(adventure, player))) adventure.remember(minedNote(adventure, player), true); }
/** Name no function of another file here by itself, only call it: these files import each other in a circle, so in the built game it can still be missing when this list is made. Then nobody ever gets past that step. */
/** Whether this person has done this themselves, on the longer trail. What others put down, plant or solve doesn't count, but things can be handed over. */
const HAS_DONE: { readonly [S in GuideStep]?: (adventure: Adventure, player: Player) => unknown } = {
  puzzle: (a, p) => hasOpened(a, p, LESSON) || !a.thingsOf('garden').some(t => t.state.board === LESSON),
  // Whoever made an axe at somebody else's needs no other.
  bench: (a, p) => hasPut(a, p, 'workbench') || bestAxe(a.bag(p)),
  axe: (a, p) => bestAxe(a.bag(p)),
  wood: (a, p) => a.bag(p).birch_wood,
  tablet: (a, p) => hasGoals(a, p),
  pick: (a, p) => bestPick(a.bag(p)),
  rock: (a, p) => a.recall(minedNote(a, p)),
  garden2: (a, p) => hasOpened(a, p, 'pen'),
  planter: (a, p) => hasPut(a, p, 'planter'),
  seed: (a, p) => hasPut(a, p, 'gem_seed'),
  wand: (a, p) => a.bag(p).builders_wand,
  // Whoever has put a chest down by then knows how to build.
  build: (a, p) => roomOf(a, p) || hasPut(a, p, 'storage_chest'),
  chest: (a, p) => hasPut(a, p, 'storage_chest'),
  garden3: (a, p) => hasOpened(a, p, 'glen'),
  // One that a friend gave them doesn't count before they have learned to make it.
  sword: (a, p) => hasWeapon(a, p) && a.hasLearned(p, 'thorn_sword'),
  imps: (a, p) => ((a.bag(p).thistle_tuft ?? 0) >= TUFTS && hasWeapon(a, p)) || a.bag(p).leather_boots,
  boots: (a, p) => a.bag(p).leather_boots,
  mantis: (a, p) => a.bag(p).needle,
  sew: (a, p) => hasSewn(a, p),
};

/** On the longer trail: whoever has done the first of these goes on from the second, whatever they left out on the way. The furthest one counts. */
const JUMPS: readonly (readonly [done: GuideStep, to: GuideStep])[] = [['garden2', 'planter'], ['garden3', 'planter'], ['sword', 'imps'], ['mantis', 'sew'], ['sew', 'done']];
const placeOf = (step: GuideStep) => INTRO_STEPS.indexOf(step as typeof INTRO_STEPS[number]);
function jumpFrom(adventure: Adventure, player: Player, step: GuideStep): GuideStep | null {
  const to = JUMPS.findLast(([done, to]) => placeOf(to) > placeOf(step) && HAS_DONE[done]?.(adventure, player))?.[1] ?? null;
  // Whoever solves those puzzles first still makes a pickaxe of their own and breaks a rock with it, and goes on from there.
  if (to !== 'planter' || placeOf(step) > placeOf('rock')) return to;
  return placeOf(step) < placeOf('pick') ? 'pick' : null;
}

function openRoses(adventure: Adventure, which: (thing: Thing) => boolean) {
  for (const thing of adventure.thingsOf('bramble')) if (!thing.state.open && which(thing)) adventure.change(thing, { open: true });
}
/** Whether they are past this step. */
const isPast = (adventure: Adventure, step: GuideStep) => hasReached(adventure, step) && guideStep(adventure) !== step;
/** Opens at once what should be open by now. */
function openFor(adventure: Adventure) {
  if (isPast(adventure, 'puzzle')) openRoses(adventure, () => true);
}
/** On the longer trail: where someone is, for the light and the views on it. */
export interface GuideNews { step: GuideStep | null; /** The lowest corner of the outline for their first room (first-room.ts), while they need one. */ outline?: Spot | null; /** The middle of a room that they have, for their chest. */ room?: Spot | null }
/** The steps that need a room. */
const isRoomStep = (step: GuideStep | null) => step === 'build' || step === 'chest';
const told = new WeakMap<Player, string>();
function newsFor(adventure: Adventure, player: Player): GuideNews {
  const step = ownStep(adventure, player), room = isRoomStep(step) ? roomOf(adventure, player) : null;
  return { step, outline: isRoomStep(step) && !room ? roomPlaceOf(adventure, player) : null, room };
}
function tell(adventure: Adventure, player: Player) {
  if (!adventure.intro) return;
  const news = newsFor(adventure, player);
  told.set(player, JSON.stringify(news));
  adventure.news('guide', news as unknown as Note, player);
}
/** Keeps the outline of their first room up to date. */
function guideRoom(adventure: Adventure, player: Player) {
  if (!isRoomStep(ownStep(adventure, player))) return;
  if (!roomOf(adventure, player)) keepPlace(adventure, player);
  if (told.get(player) !== JSON.stringify(newsFor(adventure, player))) tell(adventure, player);
}
function finish(adventure: Adventure, step: GuideStep) {
  const steps = stepsOf(false);
  adventure.remember(NOTE, steps[steps.indexOf(step) + 1]!);
  if (step === 'puzzle') goesAt.set(adventure, adventure.now + FLAG.wait);
  if (step === 'sword') for (const p of adventure.players.values()) adventure.say(p, 'You have your first sword! The whole forest lies ahead of you.');
}
/** Some reeds for the boots beside the first imps, where the first fight ends. */
function layStop(adventure: Adventure) {
  const imps = adventure.land.map.places?.firstImps;
  if (!imps || adventure.recall('guide:stop')) return;
  adventure.remember('guide:stop', true);
  for (let i = 0; i < 6; i++) putBy(adventure, imps, 'pickup', 2.2, { item: 'reed' });
}
/** What a step needs and a friend took is back this soon, in milliseconds, instead of after minutes. */
const SOON = 20_000;
/** The big rock on the way up, and the reeds beside the first imps: for whoever still needs one, while too few of them are left. */
function bringSoon(adventure: Adventure) {
  const { now } = adventure, people = everyone(adventure).filter(p => isOnOwn(adventure, p)), imps = adventure.land.map.places?.firstImps;
  const back = (things: Thing[], few: number, after: number) => { if (things.filter(t => !t.state.gone).length < few) for (const t of things) if (Number(t.state.until) > now && now > Number(t.state.until) - after + SOON) adventure.change(t, { until: now }); };
  if (people.some(p => ownStep(adventure, p) === 'rock')) back(adventure.thingsOf('ore_rock').filter(t => t.state.ore === 'stone' && far(t, { x: INTRO_SPOTS.rock[0], z: INTRO_SPOTS.rock[1] }) < 6), 1, ORES.stone.back);
  if (imps && people.some(p => hasOwnReached(adventure, p, 'imps') && !adventure.bag(p).leather_boots && (adventure.bag(p).reed ?? 0) < 2)) back(adventure.thingsOf('pickup').filter(t => t.state.item === 'reed' && far(t, { x: imps[0], z: imps[1] }) < 8), 2, BACK_AFTER_MS.reed!);
}
/** The places round a spot that `putBy` tries, nearest first. */
const round = ([midX, midZ]: readonly [x: number, z: number], apart: number): Spot[] => Array.from({ length: 160 }, (_, i) => { const r = apart + i * 0.03; return { x: midX + Math.sin(i * 2.4) * r, z: midZ + Math.cos(i * 2.4) * r }; });
/** Where workbenches stood ready until Becca took them out, so that people go back to their own: below two of the puzzles, and beside the first imps. */
const OLD_BENCHES: readonly (readonly [mid: readonly [x: number, z: number], apart: number])[] = [[[79.2, 45.4], 0], [[103.4, 29.4], 0], [[FIRST_IMPS.x, FIRST_IMPS.z], 3.2]];
/** Takes them out of worlds that have them. They stand exactly where `putBy` put them, which nobody hits by hand, so a workbench that someone put down nearby stays. */
function clearBenches(adventure: Adventure) {
  if (adventure.recall('guide:no-benches')) return;
  const spots = OLD_BENCHES.flatMap(([mid, apart]) => round(mid, apart));
  for (const bench of adventure.thingsOf('workbench')) if (spots.some(s => far(s, bench) < 0.001)) adventure.remove(bench);
  adventure.remember('guide:no-benches', true);
}
/** Puts something as near to a spot as there is room, but not nearer than `apart`. */
function putBy(adventure: Adventure, mid: readonly [x: number, z: number], kind: 'pickup' | 'ore_rock', apart = 0, state: Thing['state'] = {}) {
  for (const { x, z } of round(mid, apart)) {
    if (!adventure.land.isFree(x, z, 0.7)) continue;
    const spot = adventure.spotFor(kind, x, z);
    if (!spot || [...adventure.things.values()].some(t => far(t, spot) < 1.1)) continue;
    adventure.clearGround(spot.x, spot.z);
    adventure.add(kind, spot.x, spot.z, state);
    return;
  }
}
/** Around the place where most people put down their first workbench. */
const CAMP_STONES: readonly (readonly [x: number, z: number])[] = [[76.5, 82], [84.5, 88], [90, 82.5], [77.5, 86]];
/** And branches, for the same tools: only one lay within fifteen tiles of there. */
const CAMP_TWIGS: readonly (readonly [x: number, z: number])[] = [[82, 90], [78.5, 79], [91, 87], [74, 85]];
/** What lies along the longer trail from the start: a big rock on the way up, and some stones near the first workbench. */
function layAlong(adventure: Adventure) {
  if (adventure.recall('guide:along') || adventure.land.map.places?.without === undefined) return;
  adventure.remember('guide:along', true);
  putBy(adventure, INTRO_SPOTS.rock, 'ore_rock', 0, { ore: 'stone', shape: 1 });
  // An axe, a pickaxe and a planter take nine stones, and all others lie by the water, a long way from the first workbench. `pond`: back as soon as those at ponds, until the Seamantis is beaten.
  for (const by of CAMP_STONES) putBy(adventure, by, 'pickup', 0, { item: 'stone', pond: true });
  for (const by of CAMP_TWIGS) putBy(adventure, by, 'pickup', 0, { item: 'branch', pond: true });
}
/** What someone knows and gets by now on the longer trail. */
function keepUp(adventure: Adventure, player: Player) {
  const reached = (step: GuideStep) => hasOwnReached(adventure, player, step), isPast = (step: GuideStep) => reached(step) && ownStep(adventure, player) !== step, knows = (recipe: RecipeId) => adventure.hasLearned(player, recipe);
  INTRO_STEPS.forEach((step, i) => { const before = INTRO_STEPS[i - 1]; if (LEARNS[step] && (reached(step) || (before && HAS_DONE[before]?.(adventure, player)))) for (const recipe of LEARNS[step]) adventure.learnFor(player, recipe); });
  if (reached('imps')) layStop(adventure);
  if (reached('sew') && levelOf(adventure, player) > 1) { const fresh = FROM_MANTIS.recipes.map(recipe => adventure.learnFor(player, recipe)); if (fresh.some(Boolean)) offerRole(adventure, player); }
  // One for the wand and one for the sword, so that nobody needs a fight without a weapon.
  const isArmed = isPast('sword');
  if ((reached('wand') || knows('builders_wand') || knows('thorn_sword')) && !isArmed) handOver(adventure, player, 'tufts', { thistle_tuft: 2 });
  // Whoever used them up for something else, such as a second wand, gets another. No imps come before the first sword (`WIDE.calm` in dens.ts), so there would be no way on.
  if (knows('thorn_sword') && !isArmed && !hasWeapon(adventure, player)) spare(adventure, player, 'thistle_tuft');
  // Soft fur for the boots, right after the first imps. No thistle cubs come before the Seamantis, so whoever used theirs up gets another.
  if (reached('boots') && !reached('sew') && !adventure.bag(player).leather_boots) spare(adventure, player, 'soft_fur');
  // The first gem seed that they see. None lie around until the trail is over (gathering.ts).
  if ((reached('seed') || hasPut(adventure, player, 'planter')) && !isArmed) handOver(adventure, player, 'seed', { gem_seed: 1 });
  // Gem seeds don't come back in the wild, and a sword takes gem fruit. So whoever lost theirs before a gem plant stands gets another.
  if (adventure.recall(`guide:seed:${adventure.key(player)}`) && !isArmed && !hasWeapon(adventure, player) && (!hasPut(adventure, player, 'gem_seed') || !adventure.thingsOf('planter').some(t => cropOf(t) === 'gem'))) spare(adventure, player, 'gem_seed');
}
/** When someone last got a spare of each, and how long until they can get the next. */
const spared = { thistle_tuft: new WeakMap<Player, number>(), soft_fur: new WeakMap<Player, number>(), gem_seed: new WeakMap<Player, number>() }, SPARE_MS = 30_000;
/** Gives someone one of these if they have none. */
function spare(adventure: Adventure, player: Player, item: keyof typeof spared) {
  if (adventure.bag(player)[item] || adventure.now - (spared[item].get(player) ?? 0) <= SPARE_MS) return;
  spared[item].set(player, adventure.now);
  adventure.give(player, { [item]: 1 });
}
/** Gives something to someone, once. */
function handOver(adventure: Adventure, player: Player, what: string, items: Items) {
  const note = `guide:${what}:${adventure.key(player)}`;
  if (adventure.recall(note)) return;
  adventure.remember(note, true);
  adventure.give(player, items);
}
/** Brings someone to a step of the longer trail. The group is as far as whoever is furthest. */
function goTo(adventure: Adventure, player: Player, step: GuideStep) {
  const joins = isOnOwn(adventure, player) && placeOf(step) >= placeOf('sew');
  if (joins) joinGroup(adventure, player, step); else adventure.remember(ownStepNote(adventure.key(player)), step);
  if (placeOf(step) > placeOf(guideStep(adventure)!)) adventure.remember(NOTE, step);
  tell(adventure, player);
}
/** Their first moment past the Seamantis. Where puzzles are shared from then on, what they know and have solved is the group's too, and the other way round. */
function joinGroup(adventure: Adventure, player: Player, step: GuideStep) {
  // Where puzzles stay everyone's own, so does what they gave (own-puzzles.ts).
  const shares = !isEachOwn(adventure), own = adventure.recipesOf(player), solved = shares ? bringIn(adventure, player) : [];
  if (shares) for (const recipe of own) adventure.learn(recipe);
  adventure.remember(ownStepNote(adventure.key(player)), step);
  // Only what comes from the Seamantis gets a card. Whoever comes late would have to look at everything else that the group knows.
  const more = adventure.recipesOf(player).filter(id => !own.includes(id)), hers: readonly RecipeId[] = [...FROM_MANTIS.recipes, ...WITH_NEEDLE];
  hasLookedAt(adventure, player, more.filter(id => !hers.includes(id)));
  adventure.tellLearned(player, more);
  for (const kind of ['garden', 'chest'] as const) for (const thing of adventure.thingsOf(kind)) adventure.show(player, thing);
  teachGroup(adventure, solved);
}
/** A world from before everyone went by themselves: whoever has played there goes on where the group was. */
function splitUp(adventure: Adventure) {
  if (adventure.recall('guide:own')) return;
  adventure.remember('guide:own', true);
  const step = guideStep(adventure)!, recipes = RECIPE_IDS.filter(id => adventure.knows(id));
  for (const key of adventure.known) {
    if (adventure.recall(ownStepNote(key)) !== undefined) continue;
    adventure.remember(ownStepNote(key), step);
    if (placeOf(step) >= placeOf('sew')) continue;
    adventure.keepOwn(key, recipes);
    takeAlong(adventure, key);
  }
}
/** The hedge goes bush by bush, those by the puzzle first. */
function clearHedge(adventure: Adventure) {
  const began = goesAt.get(adventure), garden: Spot = adventure.thingsOf('garden').find(t => t.state.board === LESSON) ?? arrivalOn(adventure.land.map);
  if (began === undefined) return;
  const reach = (adventure.now - began) / 1000 * GOES;
  openRoses(adventure, t => far(t, garden) < reach);
  if (adventure.thingsOf('bramble').every(t => t.state.open)) goesAt.delete(adventure);
}
/** One more stone close to where people arrive. A world that began without it gets it too. */
function layStone(adventure: Adventure) {
  if (adventure.recall('guide:stone')) return;
  const { land } = adventure, from = arrivalOn(land.map), free = open(land, closedWithGear(adventure), hides);
  for (let i = 0; i < 400; i++) {
    const r = 2.5 + i * 0.015, at = { x: from.x + Math.sin(i * 2.4) * r, z: from.z + Math.cos(i * 2.4) * r };
    if (!free(at) || stageAt(land.map, at) !== 0) continue;
    adventure.clearGround(at.x, at.z);
    adventure.add('pickup', at.x, at.z, { item: 'stone' });
    adventure.remember('guide:stone', true);
    return;
  }
}
/** What waits around the first garden outside, at the end of the dirt path, so that nobody needs luck for their first sword: gem fruit and seeds. No plants: gem seeds only grow in planters. */
const LAID = { fruit: 2, seeds: 4, apart: 1.5 } as const;
function lay(adventure: Adventure) {
  const { land } = adventure, glade = hedgeOf(land.map).clearings.find(c => c.stage === 1), step = guideStep(adventure), { fruit } = LAID;
  // It used to lie around the last garden. Whoever is past needing it has it.
  if (!glade || adventure.intro || step === 'done' || adventure.recall('guide:laid-1')) return;
  // It used to lie where the second puzzle is now.
  if (adventure.recall('guide:laid')) for (const plant of adventure.thingsOf('gem_plant')) if (GARDENS.some(g => far(g, plant) < reachOf(g) + 0.4)) adventure.remove(plant);
  const free = open(land, closedWithGear(adventure), hides), found: { x: number; z: number }[] = [];
  for (let i = 0; i < 700 && found.length < fruit + LAID.seeds; i++) {
    const r = Math.sqrt(i / 700) * (glade.reach - 0.8), turn = i * 2.4, at = { x: glade.x + Math.sin(turn) * r, z: glade.z + Math.cos(turn) * r };
    if (found.every(f => far(f, at) >= LAID.apart) && free(at)) found.push(at);
  }
  found.forEach(({ x, z }, i) => {
    adventure.clearGround(x, z);
    adventure.add('pickup', x, z, { item: i < fruit ? 'glow_gem' : 'gem_seed' });
  });
  adventure.remember('guide:laid-1', true);
}

/** How far people can be, see `stageAt`. */
const opened = (adventure: Adventure, step: GuideStep) => (step === 'puzzle' || !hasReached(adventure, 'puzzle') ? (adventure.thingsOf('bramble').some(t => t.state.gate === TO_GARDENS && t.state.open) ? 1 : 0) : OUTSIDE);
/** Brings someone back who is behind roses that are still closed. Anywhere outside is fine. */
function bringBack(adventure: Adventure, player: Player) {
  const step = guideStep(adventure), stage = stageAt(adventure.land.map, player);
  if (adventure.intro || step === null || stage === OUTSIDE || stage <= opened(adventure, step)) return;
  const { x, z } = arrivalOn(adventure.land.map);
  adventure.moveTo(player, x, z);
}

/** Goes on from one of its steps, or opens all of it, for trying what comes later. */
export function openTrail(adventure: Adventure, step: GuideStep = 'done') {
  if (guideStep(adventure) === null) return;
  adventure.remember(NOTE, step);
  if (!adventure.intro) { openFor(adventure); return; }
  for (const player of everyone(adventure)) { goTo(adventure, player, step); keepUp(adventure, player); }
}

const lookedAt = new WeakMap<Adventure, number>();
export const guide: Feature = {
  gear: true,
  open(adventure) {
    if (guideStep(adventure) === null) return;
    // The workbench used to come before the puzzles, and then after the first of them.
    if (!adventure.intro && guideStep(adventure) === 'bench' && !isLessonDone(adventure)) adventure.remember(NOTE, 'puzzle');
    lay(adventure); if (adventure.intro) { splitUp(adventure); clearBenches(adventure); layAlong(adventure); } else layStone(adventure);
    openFor(adventure);
  },
  joined(adventure, player) { bringBack(adventure, player); tell(adventure, player); },
  /** { open: true }: from the test tools. */
  ask(adventure, _player, { open }) { if (adventure.testing && open === true) openTrail(adventure); },
  step(adventure) {
    const step = guideStep(adventure);
    if (step === null || adventure.now - (lookedAt.get(adventure) ?? -Infinity) < LOOKS_EVERY) return;
    lookedAt.set(adventure, adventure.now);
    if (!adventure.intro) { clearHedge(adventure); if (IS_DONE[step]?.(adventure)) finish(adventure, step); return; }
    bringSoon(adventure);
    for (const player of everyone(adventure)) {
      keepUp(adventure, player);
      const own = ownStep(adventure, player)!, to = jumpFrom(adventure, player, own) ?? (HAS_DONE[own]?.(adventure, player) ? INTRO_STEPS[placeOf(own) + 1] : undefined);
      if (to) goTo(adventure, player, to);
      guideRoom(adventure, player);
    }
  },
};
