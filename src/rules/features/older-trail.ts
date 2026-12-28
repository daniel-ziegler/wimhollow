// The world everyone plays in had a shorter first trail once (GUIDE_STEPS in guide-steps.ts). When it opens with the longer one, whoever had begun there is through with it, so nobody goes back to the start or loses anything.
import type { Adventure } from '../adventure';
import type { ThingKind } from '../things';
import type { Feature } from './feature';
import { GUIDE_NOTE } from './guide-steps';

/** Set once in such a world. */
const SHORTER = 'guide:shorter';
/** Whether people had begun here before the longer trail came. */
export const hadShorterTrail = (adventure: Adventure) => adventure.recall(SHORTER) === true;
/** Only the shorter trail left the first of these notes, and only the longer one the second. */
const isShorter = (adventure: Adventure) => (adventure.recall('guide:stone') !== undefined || adventure.recall('guide:laid-1') !== undefined) && adventure.recall('guide:along') === undefined;
const MADE: readonly ThingKind[] = ['workbench', 'wall', 'floor', 'door', 'storage_chest', 'planter'];
const hasBegun = (adventure: Adventure) => (adventure.recall(GUIDE_NOTE) ?? 'puzzle') !== 'puzzle' || [...adventure.things.values()].some(t => t.state.solved === true || MADE.includes(t.kind));

/** Comes before everything that asks how far the group is. */
export const olderTrail: Feature = {
  gear: true,
  open(adventure) {
    if (!adventure.intro || adventure.recall(SHORTER) !== undefined || !isShorter(adventure)) return;
    const begun = hasBegun(adventure);
    if (begun) adventure.remember(GUIDE_NOTE, 'done');
    adventure.remember(SHORTER, begun);
  },
};
