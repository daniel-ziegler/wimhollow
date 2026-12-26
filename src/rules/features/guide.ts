// The first trail, on land that has one (`places.hedge` in rules/wide-map.ts): one thing to learn after the other, and a gate of roses that opens after each.
// Light Wim's lantern, gather for a workbench, solve a fence puzzle, plant a seed, beat an imp, make the sword, and cut your way out with it.
// The group goes through it once, together. After that everything is open for good, and whoever comes later just walks through.
import type { Adventure } from '../adventure';
import { itemInfo, listItems } from '../items';
import type { Player } from '../world';
import { arrivalOn } from '../waterfall';
import { far } from '../numbers';
import { SWUNG, weaponOf } from './combat';
import { isPathOpen } from './ending';
import type { Feature } from './feature';
import { wornBy } from './gear';
import { closedWithGear, hides } from './gathering';
import { open } from './gathering-spots';
import { gatesOf, hedgeOf, OUTSIDE, stageAt } from './grove';
import { GUIDE_NOTE as NOTE, GUIDE_STEPS, guideStep, type GuideStep } from './guide-steps';
import { READY } from './plants';

/** Which gates open once a step is done. The fence puzzle opens its own, see puzzle.ts. */
const OPENS: { readonly [S in GuideStep]?: readonly string[] } = { bench: ['bench'], puzzle: ['first'], seed: ['pen'], briar: ['briar', 'home'] };
/** How near the last gate someone has to swing, in tiles, and how far beside it they may aim. */
const CUT = { reach: 3.4, aim: 0.9 };
const LOOKS_EVERY = 250;

const everyone = (adventure: Adventure) => [...adventure.players.values()];
const hasWeapon = (adventure: Adventure, player: Player) => listItems(adventure.bag(player)).some(([item]) => itemInfo(item).wear === 'weapon');
/** Whether the group has done this. The last one happens in a swing. */
const IS_DONE: { readonly [S in GuideStep]?: (adventure: Adventure) => boolean } = {
  lantern: a => a.thingsOf('wim_lantern').some(t => t.state.lit === true),
  bench: a => a.thingsOf('workbench').length > 0,
  puzzle: a => a.thingsOf('garden').some(t => t.state.board === 'first' && t.state.solved === true),
  seed: a => a.thingsOf('gem_plant').length > LAID.plants,
  tuft: a => everyone(a).some(p => (a.bag(p).thistle_tuft ?? 0) > 0 || hasWeapon(a, p)),
  sword: a => everyone(a).some(p => hasWeapon(a, p)),
};

function openGate(adventure: Adventure, gate: string) {
  for (const thing of adventure.thingsOf('bramble')) if (thing.state.gate === gate && !thing.state.open) adventure.change(thing, { open: true });
}
function openFor(adventure: Adventure) {
  const step = guideStep(adventure)!;
  // The puzzle's gate opens as its flag comes by, so it is only looked after once that is long past.
  for (const done of GUIDE_STEPS.slice(0, GUIDE_STEPS.indexOf(step))) for (const gate of OPENS[done] ?? []) openGate(adventure, gate);
  if (isPathOpen(adventure)) openGate(adventure, 'mountain');
}
function finish(adventure: Adventure, step: GuideStep) {
  adventure.remember(NOTE, GUIDE_STEPS[GUIDE_STEPS.indexOf(step) + 1]!);
  if (step !== 'puzzle') for (const gate of OPENS[step] ?? []) openGate(adventure, gate);
}
/** What waits in the glade past the first puzzle, so that nobody needs luck for their first sword: gem plants with fruit on them, seeds and glowcaps. */
const LAID = { plants: 2, seeds: 4, caps: 3, apart: 1.5 } as const;
function lay(adventure: Adventure) {
  const { land } = adventure, glade = hedgeOf(land.map).clearings.find(c => c.stage === 2);
  if (!glade || adventure.recall('guide:laid')) return;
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
  adventure.remember('guide:laid', true);
}

/** How many gates are open. */
const opened = (step: GuideStep) => { const at = GUIDE_STEPS.indexOf(step); return at > 6 ? OUTSIDE : at > 3 ? 3 : at > 2 ? 2 : at > 1 ? 1 : 0; };
/** Brings someone back who is where nobody can be yet, such as in a world that was started over around them. */
function bringBack(adventure: Adventure, player: Player) {
  const step = guideStep(adventure);
  if (step === null || stageAt(adventure.land.map, player) <= opened(step)) return;
  const { x, z } = arrivalOn(adventure.land.map);
  adventure.moveTo(player, x, z);
}

/** The sword cuts the last gate. Bare hands don't. */
SWUNG.push((adventure, { player, dir }) => {
  const step = guideStep(adventure);
  if (step === null || step === 'done') return;
  const gate = gatesOf(adventure.land.map).find(g => g.gate === 'briar');
  if (!gate || far(player, gate.at) > CUT.reach) return;
  const off = Math.atan2(gate.at.x - player.x, gate.at.z - player.z) - dir;
  if (Math.cos(off) < Math.cos(CUT.aim)) return;
  if (weaponOf(wornBy(adventure, player)) === 'fists') { adventure.say(player, 'These roses are too thick for bare hands. You need a sword.'); return; }
  // With a sword in hand, whatever came before has been learned.
  adventure.remember(NOTE, 'briar');
  openFor(adventure);
  finish(adventure, 'briar');
  for (const p of adventure.players.values()) adventure.say(p, 'The way is open! The whole forest lies ahead of you.');
});

/** Goes on from one of its steps, or opens all of it, for trying what comes later. */
export function openTrail(adventure: Adventure, step: GuideStep = 'done') {
  if (guideStep(adventure) === null) return;
  adventure.remember(NOTE, step);
  openFor(adventure);
}

const lookedAt = new WeakMap<Adventure, number>();
export const guide: Feature = {
  gear: true,
  open(adventure) { if (guideStep(adventure) === null) return; lay(adventure); openFor(adventure); },
  joined: bringBack,
  /** { open: true }: from the test tools. */
  ask(adventure, _player, { open }) { if (adventure.testing && open === true) openTrail(adventure); },
  step(adventure) {
    const step = guideStep(adventure);
    if (step === null || adventure.now - (lookedAt.get(adventure) ?? -Infinity) < LOOKS_EVERY) return;
    lookedAt.set(adventure, adventure.now);
    if (isPathOpen(adventure)) openGate(adventure, 'mountain');
    if (IS_DONE[step]?.(adventure)) finish(adventure, step);
  },
};
