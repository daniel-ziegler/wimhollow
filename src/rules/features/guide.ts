// The first trail, on land that has one (`places.hedge` in rules/wide-map.ts): one thing to learn after the other.
// Light Wim's lantern, and the flag comes to one easy fence puzzle close by. With that solved the whole hedge goes. Then gather for a workbench, plant a seed, beat an imp and make the sword. The first three gardens of puzzle-board.ts lie just outside, one after the other.
// Worlds with `intro` have a longer one, INTRO_STEPS in guide-steps.ts, which begins with the puzzle, has no hedge, and ends with the Seamantis and the first patch. Nothing there takes amber: people only have stone tools.
// The group goes through it once, together, and whoever comes later finds everything open.
import type { Adventure } from '../adventure';
import { bestAxe } from '../chopping';
import { cropOf } from '../crops';
import { itemInfo, listItems, type Items } from '../items';
import { bestPick } from '../mining';
import { FROM_MANTIS } from '../teaches';
import type { Thing } from '../things';
import type { Player } from '../world';
import { arrivalOn } from '../waterfall';
import { far } from '../numbers';
import type { Feature } from './feature';
import { closedWithGear, hides } from './gathering';
import { open } from './gathering-spots';
import { FLAG, hedgeOf, OUTSIDE, stageAt, type Spot } from './grove';
import { GUIDE_NOTE as NOTE, guideStep, hasReached, isLessonDone, LEARNS, stepsOf, type GuideStep } from './guide-steps';
import { hasSewn } from './patchwork';
import { GARDENS, reachOf } from './puzzle-board';
import { LESSON } from './puzzle-places';

/** The lantern's step is over this long after it was lit, once Wim is out (OUT_AFTER in client/wim.ts). */
const WIM_IS_OUT = 4700;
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
const hasWeapon = (adventure: Adventure, player: Player) => listItems(adventure.bag(player)).some(([item]) => itemInfo(item).wear === 'weapon');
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
  puzzle: isLessonDone,
  seed: a => (!a.intro && a.thingsOf('gem_plant').length > OLD_PLANTS) || a.thingsOf('planter').some(t => cropOf(t) !== null),
  tuft: a => everyone(a).some(p => (a.bag(p).thistle_tuft ?? 0) > 0 || hasWeapon(a, p)),
  sword: a => everyone(a).some(p => hasWeapon(a, p)),
  axe: a => someone(a, bag => bestAxe(bag)),
  wood: a => someone(a, bag => bag.birch_wood),
  planter: a => a.thingsOf('planter').length > 0,
  garden1: a => isSolved(a, 'first'),
  imps: a => someone(a, bag => (bag.thistle_tuft ?? 0) >= TUFTS || bag.leather_boots),
  boots: a => someone(a, bag => bag.leather_boots),
  pick: a => someone(a, bag => bestPick(bag)),
  rock: a => a.thingsOf('ore_rock').some(t => t.state.gone),
  garden2: a => isSolved(a, 'pen'),
  wand: a => someone(a, bag => bag.builders_wand),
  chest: a => a.thingsOf('storage_chest').length > 0,
  mantis: a => someone(a, bag => bag.needle),
  sew: a => everyone(a).some(p => hasSewn(a, p)),
};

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
  const steps = stepsOf(adventure.intro), next = steps[steps.indexOf(step) + 1]!;
  adventure.remember(NOTE, next);
  tell(adventure);
  if (adventure.intro) { begin(adventure, next); return; }
  if (step === 'puzzle') goesAt.set(adventure, adventure.now + FLAG.wait);
  if (step === 'sword') for (const p of adventure.players.values()) adventure.say(p, 'You have your first sword! The whole forest lies ahead of you.');
}
/** On the longer trail: what Wim says as a step begins. The browser shows it over the Wim that goes along with each person (client/companion.ts). */
export const CALLS: { readonly [S in GuideStep]?: string } = {
  puzzle: 'The builders’ old puzzles wake things up. See the red flag? Try it, it’s an easy one!',
  lantern: 'It worked! I can feel my lantern getting warm, over by the ruins. This way!',
  bench: 'You woke me! Three more lights sleep in this Hollow, and we’ll need tools to reach them. I kept this old workbench for you. Come, I know a good place for a camp!',
  axe: 'A camp of our own! First an axe. Pick up branches and stones, then use the workbench.',
  wood: 'Now try it on a tree. Strike when the light is on the gold part.',
  planter: 'Nice swing! Next a planter, so that we never run out of gem fruit.',
  seed: 'There are gem seeds in this glade. Put one in your planter.',
  garden1: 'It’s growing already! There’s another puzzle right beside us. The builders hid what they knew in these.',
  wand: 'A wand that builds! Pick the gem fruit in the glade, and take these thistles from me.',
  chest: 'That wand can build us walls and doors! But first, our camp could use a storage chest. Make one at your workbench.',
  pick: 'It looks like a home already. Now a pickaxe, because old rocks hide good things.',
  rock: 'Come, I know where a big grey rock is!',
  garden2: 'One more puzzle, just up the path. The next light sleeps deep in the forest, and its key must be there.',
  sword: 'A Golden Thimble! It wakes the Seamantis. She has the next light, and she won’t just give it back. You’ll want a sword.',
  imps: 'Look at you! Now to the stone path. The imps there wear thistles, and those make good boots. Hit them right after they jump.',
  boots: 'Well fought! There’s an old workbench right here, and reeds. Make those boots.',
  mantis: 'You’re ready. The next light hangs in her silk. When the ground turns red, dash out of it!',
  sew: 'Her light is awake! And she gave you a Needle. Open Patchwork in your bag.',
  done: 'Two lights shine now, and two still sleep. You’re ready for the whole forest, and I’m coming with you.',
};
/** A step of the longer trail begins. */
function begin(adventure: Adventure, step: GuideStep) {
  // Where the first fight ends, so that nobody has to walk all the way back to their camp for the boots.
  if (step === 'imps') layStop(adventure);
}
/** An old workbench and some reeds beside the first imps. */
function layStop(adventure: Adventure) {
  const imps = adventure.land.map.places?.firstImps;
  if (!imps || adventure.recall('guide:stop')) return;
  adventure.remember('guide:stop', true);
  const put = (kind: 'workbench' | 'pickup', apart: number, state: Thing['state']) => {
    for (let i = 0; i < 160; i++) {
      const r = apart + i * 0.03, x = imps[0] + Math.sin(i * 2.4) * r, z = imps[1] + Math.cos(i * 2.4) * r;
      if (!adventure.land.isFree(x, z, 0.7)) continue;
      const spot = adventure.spotFor(kind, x, z);
      if (!spot || [...adventure.things.values()].some(t => far(t, spot) < 1.1)) continue;
      adventure.clearGround(spot.x, spot.z);
      adventure.add(kind, spot.x, spot.z, state);
      return;
    }
  };
  put('workbench', 3.2, {});
  for (let i = 0; i < 3; i++) put('pickup', 2.2, { item: 'reed' });
}
/** What people know and get by now on the longer trail. Looked at again and again, so whoever comes later gets it too. */
function keepUp(adventure: Adventure) {
  for (const step of stepsOf(true)) if (hasReached(adventure, step)) for (const recipe of LEARNS[step] ?? []) adventure.learn(recipe);
  if (hasReached(adventure, 'sew')) for (const recipe of FROM_MANTIS.recipes) adventure.learn(recipe);
  // One for the wand and one for the sword, so that nobody needs a fight without a weapon.
  if (hasReached(adventure, 'wand') && !isPast(adventure, 'sword')) for (const p of adventure.players.values()) {
    const note = `guide:tufts:${adventure.key(p)}`;
    if (adventure.recall(note)) continue;
    adventure.remember(note, true);
    adventure.give(p, { thistle_tuft: 2 });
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
const LAID = { fruit: 2, more: 6, seeds: 4, apart: 1.5, clear: 2.6 } as const;
function lay(adventure: Adventure) {
  const { land } = adventure, glade = hedgeOf(land.map).clearings.find(c => c.stage === 1), step = guideStep(adventure), fruit = adventure.intro ? LAID.more : LAID.fruit;
  // It used to lie around the last garden. Whoever is past needing it has it.
  if (!glade || step === 'done' || adventure.recall('guide:laid-1')) return;
  // It used to lie where the second puzzle is now.
  if (adventure.recall('guide:laid')) for (const plant of adventure.thingsOf('gem_plant')) if (GARDENS.some(g => far(g, plant) < reachOf(g) + 0.4)) adventure.remove(plant);
  const free = open(land, closedWithGear(adventure), hides), found: { x: number; z: number }[] = [];
  for (let i = 0; i < 700 && found.length < fruit + LAID.seeds; i++) {
    const r = Math.sqrt(i / 700) * (glade.reach - 0.8), turn = i * 2.4, at = { x: glade.x + Math.sin(turn) * r, z: glade.z + Math.cos(turn) * r };
    // Whoever looks at a puzzle looks from the south, so large plants there would hide its fence.
    const hidesPuzzle = adventure.intro && GARDENS.some(g => at.z > g.z && far(g, at) < reachOf(g) + LAID.clear);
    if (found.every(f => far(f, at) >= LAID.apart) && !hidesPuzzle && free(at)) found.push(at);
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
  if (step !== 'lantern') for (const lantern of adventure.thingsOf('wim_lantern')) if (!lantern.state.lit) adventure.change(lantern, { lit: true });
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
    lay(adventure); layStone(adventure); openFor(adventure);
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
    if (IS_DONE[step]?.(adventure)) finish(adventure, step);
  },
};
