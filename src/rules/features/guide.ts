// The first trail, on land that has one (`places.hedge` in rules/wide-map.ts): one thing to learn after the other.
// Light Wim's lantern, and the roses in front of the first fence puzzle clear away. Each of the three puzzles there opens the way to the next, and with the last one the whole hedge goes. Then gather for a workbench, plant a seed, beat an imp and make the sword.
// The group goes through it once, together, and whoever comes later finds everything open.
import type { Adventure } from '../adventure';
import { itemInfo, listItems } from '../items';
import type { Thing } from '../things';
import type { Player } from '../world';
import { arrivalOn } from '../waterfall';
import { far } from '../numbers';
import type { Feature } from './feature';
import { closedWithGear, hides } from './gathering';
import { open } from './gathering-spots';
import { FLAG, hedgeOf, OUTSIDE, stageAt } from './grove';
import { GUIDE_NOTE as NOTE, GUIDE_STEPS, guideStep, solvedOf, type GuideStep } from './guide-steps';
import { READY } from './plants';
import { GARDENS, reachOf } from './puzzle-board';

/** The gate between the start and the first puzzle. It opens this long after the lantern was lit, once Wim is out (OUT_AFTER in client/wim.ts). */
const TO_PUZZLE = 'bench', WIM_IS_OUT = 4700;
/** How fast the hedge goes once the last puzzle is solved, outward from there, in tiles a second. */
const GOES = 13;
const LOOKS_EVERY = 250;

const everyone = (adventure: Adventure) => [...adventure.players.values()];
const hasWeapon = (adventure: Adventure, player: Player) => listItems(adventure.bag(player)).some(([item]) => itemInfo(item).wear === 'weapon');
const isSolved = (adventure: Adventure) => solvedOf(adventure) === GARDENS.length;
/** When the lantern was first seen lit, and when the hedge began to go. */
const litAt = new WeakMap<Adventure, number>(), goesAt = new WeakMap<Adventure, number>();
/** Whether the group has done this. */
const IS_DONE: { readonly [S in GuideStep]?: (adventure: Adventure) => boolean } = {
  lantern: a => {
    if (!a.thingsOf('wim_lantern').some(t => t.state.lit === true)) { litAt.delete(a); return false; }
    if (!litAt.has(a)) litAt.set(a, a.now);
    return a.now - litAt.get(a)! >= WIM_IS_OUT;
  },
  bench: a => a.thingsOf('workbench').length > 0,
  puzzle: isSolved,
  seed: a => a.thingsOf('gem_plant').length > LAID.plants,
  tuft: a => everyone(a).some(p => (a.bag(p).thistle_tuft ?? 0) > 0 || hasWeapon(a, p)),
  sword: a => everyone(a).some(p => hasWeapon(a, p)),
};

function openRoses(adventure: Adventure, which: (thing: Thing) => boolean) {
  for (const thing of adventure.thingsOf('bramble')) if (!thing.state.open && which(thing)) adventure.change(thing, { open: true });
}
/** Whether they are past this step. */
const isPast = (adventure: Adventure, step: GuideStep) => GUIDE_STEPS.indexOf(guideStep(adventure)!) > GUIDE_STEPS.indexOf(step);
/** Opens at once what should be open by now. */
function openFor(adventure: Adventure) {
  if (isPast(adventure, 'puzzle')) openRoses(adventure, () => true);
  else if (isPast(adventure, 'lantern')) openRoses(adventure, t => t.state.gate === TO_PUZZLE);
}
function finish(adventure: Adventure, step: GuideStep) {
  adventure.remember(NOTE, GUIDE_STEPS[GUIDE_STEPS.indexOf(step) + 1]!);
  if (step === 'lantern') openFor(adventure);
  if (step === 'puzzle') goesAt.set(adventure, adventure.now + FLAG.wait);
  if (step === 'sword') for (const p of adventure.players.values()) adventure.say(p, 'You have your first sword! The whole forest lies ahead of you.');
}
/** The hedge goes bush by bush, those by the last puzzle first. */
function clearHedge(adventure: Adventure) {
  const began = goesAt.get(adventure), garden = adventure.thingsOf('garden').find(t => t.state.board === GARDENS.at(-1)!.id);
  if (began === undefined || !garden) return;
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
/** What waits around the last of the three puzzles, so that nobody needs luck for their first sword: gem plants with fruit on them, seeds and glowcaps. */
const LAID = { plants: 2, seeds: 4, caps: 3, apart: 1.5 } as const;
function lay(adventure: Adventure) {
  const { land } = adventure, glade = hedgeOf(land.map).clearings.find(c => c.stage === 3);
  if (!glade || adventure.recall('guide:laid-3')) return;
  // It used to lie where the second puzzle is now.
  if (adventure.recall('guide:laid')) for (const plant of adventure.thingsOf('gem_plant')) if (GARDENS.some(g => far(g, plant) < reachOf(g) + 0.4)) adventure.remove(plant);
  const free = open(land, closedWithGear(adventure), hides), found: { x: number; z: number }[] = [];
  for (let i = 0; i < 700 && found.length < LAID.plants + LAID.seeds + LAID.caps; i++) {
    const r = Math.sqrt(i / 700) * (glade.reach - 0.8), turn = i * 2.4, at = { x: glade.x + Math.sin(turn) * r, z: glade.z + Math.cos(turn) * r };
    if (found.every(f => far(f, at) >= LAID.apart) && free(at)) found.push(at);
  }
  found.forEach(({ x, z }, i) => {
    adventure.clearGround(x, z);
    if (i < LAID.plants) adventure.add('gem_plant', x, z, { stage: READY });
    else adventure.add('pickup', x, z, { item: i < LAID.plants + LAID.seeds ? 'gem_seed' : 'glowcap' });
  });
  adventure.remember('guide:laid-3', true);
}

/** How far people can be, see `stageAt`. */
const opened = (adventure: Adventure, step: GuideStep) => (step === 'lantern' ? 0 : step === 'puzzle' && adventure.thingsOf('bramble').some(t => !t.state.gate && !t.state.open) ? 1 + solvedOf(adventure) : OUTSIDE);
/** Brings someone back who is where nobody can be yet, such as in a world that was started over around them. */
function bringBack(adventure: Adventure, player: Player) {
  const step = guideStep(adventure);
  if (step === null || stageAt(adventure.land.map, player) <= opened(adventure, step)) return;
  const { x, z } = arrivalOn(adventure.land.map);
  adventure.moveTo(player, x, z);
}

/** Goes on from one of its steps, or opens all of it, for trying what comes later. */
export function openTrail(adventure: Adventure, step: GuideStep = 'done') {
  if (guideStep(adventure) === null) return;
  adventure.remember(NOTE, step);
  openFor(adventure);
}

const lookedAt = new WeakMap<Adventure, number>();
export const guide: Feature = {
  gear: true,
  open(adventure) {
    if (guideStep(adventure) === null) return;
    // The workbench used to come before the puzzles, and then after the first of them.
    if (guideStep(adventure) === 'bench' && !isSolved(adventure)) adventure.remember(NOTE, 'puzzle');
    lay(adventure); layStone(adventure); openFor(adventure);
  },
  joined: bringBack,
  /** { open: true }: from the test tools. */
  ask(adventure, _player, { open }) { if (adventure.testing && open === true) openTrail(adventure); },
  step(adventure) {
    const step = guideStep(adventure);
    if (step === null || adventure.now - (lookedAt.get(adventure) ?? -Infinity) < LOOKS_EVERY) return;
    lookedAt.set(adventure, adventure.now);
    clearHedge(adventure);
    if (IS_DONE[step]?.(adventure)) finish(adventure, step);
  },
};
