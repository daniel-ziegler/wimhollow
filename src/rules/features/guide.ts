// The first trail, on land that has one (`places.hedge` in rules/wide-map.ts): one thing to learn after the other.
// One easy fence puzzle close by comes first. With that solved the whole hedge goes. Then gather for a workbench, plant a seed, beat an imp and make the sword. The first three gardens of puzzle-board.ts lie just outside, one after the other.
// Worlds with `intro` have a longer one, INTRO_STEPS in guide-steps.ts, on land of its own (rules/intro-land.ts), without a hedge. It ends with the Seamantis and the first patch. Nothing there takes amber: people only have stone tools.
// The steps only say what Wim and the goals hint at next. People can do things in any order: `JUMPS` skips what they no longer need, and `keepUp` teaches a recipe as soon as what comes before it is done.
// The group goes through it once, together, and whoever comes later finds everything open.
import type { Adventure } from '../adventure';
import { bestAxe } from '../chopping';
import { cropOf } from '../crops';
import { itemInfo, listItems, type Items } from '../items';
import { bestPick } from '../mining';
import { FROM_MANTIS } from '../teaches';
import { INTRO_SPOTS } from '../intro-land';
import { FIRST_IMPS } from '../wide-map';
import type { Thing } from '../things';
import type { Player } from '../world';
import { arrivalOn } from '../waterfall';
import { far } from '../numbers';
import type { Feature } from './feature';
import { closedWithGear, hides } from './gathering';
import { open } from './gathering-spots';
import { FLAG, hedgeOf, OUTSIDE, stageAt, type Spot } from './grove';
import { hasGoals } from './has-goals';
import { GUIDE_NOTE as NOTE, guideStep, INTRO_STEPS, hasReached, isLessonDone, LEARNS, stepsOf, type GuideStep } from './guide-steps';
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
const someone = (adventure: Adventure, has: (bag: Readonly<Items>, player: Player) => unknown) => everyone(adventure).some(p => has(adventure.bag(p), p));
const isSolved = (adventure: Adventure, board: string) => adventure.thingsOf('garden').some(t => t.state.board === board && t.state.solved === true);
/** Tufts for the boots, which the first imps drop. */
export const TUFTS = 2;
/** How many walls, floors and doors people build to try the wand on the longer trail. */
export const BUILDS = 2;
export const builtOf = (things: Iterable<Thing>) => { let n = 0; for (const t of things) if (t.kind === 'wall' || t.kind === 'floor' || t.kind === 'door') n++; return n; };
const hasWeapon = (adventure: Adventure, player: Player) => listItems(adventure.bag(player)).some(([item]) => itemInfo(item).wear === 'weapon');
/** When the hedge began to go. */
const goesAt = new WeakMap<Adventure, number>();
/** Whether the group has done this. */
const IS_DONE: { readonly [S in GuideStep]?: (adventure: Adventure) => boolean } = {
  bench: a => a.thingsOf('workbench').length > 0,
  puzzle: a => (a.intro ? isSolved(a, LESSON) || !a.thingsOf('garden').some(t => t.state.board === LESSON) : isLessonDone(a)),
  tablet: a => everyone(a).some(p => hasGoals(a, p)),
  seed: a => (!a.intro && a.thingsOf('gem_plant').length > OLD_PLANTS) || a.thingsOf('planter').some(t => cropOf(t) !== null),
  tuft: a => everyone(a).some(p => (a.bag(p).thistle_tuft ?? 0) > 0 || hasWeapon(a, p)),
  sword: a => everyone(a).some(p => hasWeapon(a, p)),
  axe: a => someone(a, bag => bestAxe(bag)),
  wood: a => someone(a, bag => bag.birch_wood),
  planter: a => a.thingsOf('planter').length > 0,
  imps: a => someone(a, (bag, p) => ((bag.thistle_tuft ?? 0) >= TUFTS && hasWeapon(a, p)) || bag.leather_boots),
  boots: a => someone(a, bag => bag.leather_boots),
  pick: a => someone(a, bag => bestPick(bag)),
  rock: a => a.thingsOf('ore_rock').some(t => t.state.gone),
  garden2: a => isSolved(a, 'pen'),
  garden3: a => isSolved(a, 'glen'),
  wand: a => someone(a, bag => bag.builders_wand),
  // Whoever has a chest by then knows how to build.
  build: a => builtOf(a.things.values()) >= BUILDS || a.thingsOf('storage_chest').length > 0,
  chest: a => a.thingsOf('storage_chest').length > 0,
  mantis: a => someone(a, bag => bag.needle),
  sew: a => everyone(a).some(p => hasSewn(a, p)),
};

/** On the longer trail: whoever has done the first of these goes on from the second, whatever they left out on the way. The furthest one counts. */
const JUMPS: readonly (readonly [done: GuideStep, to: GuideStep])[] = [['garden2', 'planter'], ['garden3', 'planter'], ['sword', 'imps'], ['mantis', 'sew'], ['sew', 'done']];
function jumpFrom(adventure: Adventure, step: GuideStep): GuideStep | null {
  const at = INTRO_STEPS.indexOf(step as typeof INTRO_STEPS[number]);
  return JUMPS.findLast(([done, to]) => INTRO_STEPS.indexOf(to as typeof INTRO_STEPS[number]) > at && IS_DONE[done]?.(adventure))?.[1] ?? null;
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
/** On the longer trail: where the group is, for the light and the views on it. */
export interface GuideNews { step: GuideStep | null }
const tell = (adventure: Adventure, player?: Player) => { if (adventure.intro) adventure.news('guide', { step: guideStep(adventure) } satisfies GuideNews, player); };
function finish(adventure: Adventure, step: GuideStep) {
  const steps = stepsOf(adventure.intro);
  adventure.remember(NOTE, steps[steps.indexOf(step) + 1]!);
  tell(adventure);
  if (adventure.intro) return;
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
/** What stands along the longer trail from the start: a big rock on the way up. */
function layAlong(adventure: Adventure) {
  if (adventure.recall('guide:along') || adventure.land.map.places?.without === undefined) return;
  adventure.remember('guide:along', true);
  putBy(adventure, INTRO_SPOTS.rock, 'ore_rock', 0, { ore: 'stone', shape: 1 });
}
/** What people know and get by now on the longer trail. Looked at again and again, so whoever comes later gets it too. */
function keepUp(adventure: Adventure) {
  INTRO_STEPS.forEach((step, i) => { const before = INTRO_STEPS[i - 1]; if (LEARNS[step] && (hasReached(adventure, step) || (before && IS_DONE[before]?.(adventure)))) for (const recipe of LEARNS[step]) adventure.learn(recipe); });
  if (hasReached(adventure, 'imps')) layStop(adventure);
  if (hasReached(adventure, 'sew')) for (const recipe of FROM_MANTIS.recipes) adventure.learn(recipe);
  // One for the wand and one for the sword, so that nobody needs a fight without a weapon.
  const isArmed = isPast(adventure, 'sword');
  if ((hasReached(adventure, 'wand') || adventure.knows('builders_wand') || adventure.knows('thorn_sword')) && !isArmed) handOver(adventure, 'tufts', { thistle_tuft: 2 });
  // Whoever used them up for something else, such as a second wand, gets another. No imps come before the sword (`WIDE.calm` in dens.ts), so there would be no way on.
  if (adventure.knows('thorn_sword') && !isArmed && adventure.now - (spared.get(adventure) ?? 0) > SPARE_MS && !someone(adventure, (bag, p) => bag.thistle_tuft || hasWeapon(adventure, p))) {
    spared.set(adventure, adventure.now);
    for (const p of adventure.players.values()) adventure.give(p, { thistle_tuft: 1 });
  }
  // The first gem seed that people see. None lie around until the trail is over (gathering.ts).
  if ((hasReached(adventure, 'seed') || adventure.thingsOf('planter').length) && !isArmed) handOver(adventure, 'seed', { gem_seed: 1 });
}
/** When a world last got a spare tuft, and how long until it can get the next. */
const spared = new WeakMap<Adventure, number>(), SPARE_MS = 30_000;
/** Gives something to everyone here, once each. */
function handOver(adventure: Adventure, what: string, items: Items) {
  for (const p of adventure.players.values()) {
    const note = `guide:${what}:${adventure.key(p)}`;
    if (adventure.recall(note)) continue;
    adventure.remember(note, true);
    adventure.give(p, items);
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
  openFor(adventure);
  if (adventure.intro) { keepUp(adventure); tell(adventure); }
}

const lookedAt = new WeakMap<Adventure, number>();
export const guide: Feature = {
  gear: true,
  open(adventure) {
    if (guideStep(adventure) === null) return;
    // The workbench used to come before the puzzles, and then after the first of them.
    if (!adventure.intro && guideStep(adventure) === 'bench' && !isLessonDone(adventure)) adventure.remember(NOTE, 'puzzle');
    lay(adventure); if (adventure.intro) { clearBenches(adventure); layAlong(adventure); } else layStone(adventure);
    openFor(adventure);
  },
  joined(adventure, player) { bringBack(adventure, player); tell(adventure, player); },
  /** { open: true }: from the test tools. */
  ask(adventure, _player, { open }) { if (adventure.testing && open === true) openTrail(adventure); },
  step(adventure) {
    const step = guideStep(adventure);
    if (step === null || adventure.now - (lookedAt.get(adventure) ?? -Infinity) < LOOKS_EVERY) return;
    lookedAt.set(adventure, adventure.now);
    clearHedge(adventure);
    if (adventure.intro) keepUp(adventure);
    const jump = adventure.intro ? jumpFrom(adventure, step) : null;
    if (jump) { adventure.remember(NOTE, jump); tell(adventure); } else if (IS_DONE[step]?.(adventure)) finish(adventure, step);
  },
};
