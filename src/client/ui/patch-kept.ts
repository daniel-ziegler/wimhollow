// The order of the patches that somebody is working on at /?test=patches: kept in this browser only, for the screen with all steps (patch-plan.ts) and the bar while playing (patch-tour.ts).
import { planText, readPlan, readRenewed, suggestion, type Plan } from '../../rules/patch-plan';
import type { ItemId } from '../../rules/items';
import type { StepId } from '../../rules/patch-order';
import { query } from '../address';
import { kept } from './pane';

const KEPT = 'patch-plan';
/** base: what was suggested then, so that patches nobody moved go along when the suggestion changes. */
interface Kept { plan: string; base?: string; approved: StepId[]; comments: Partial<Record<StepId, string>> }
/** fresh: patches that joined the game since this order was last looked at. */
export interface Draft { plan: Plan; approved: Set<StepId>; comments: Partial<Record<StepId, string>>; fresh: ItemId[]; /** Steps that were approved before the game changed something in them. */ again: StepId[] }

/** What this browser has, or the suggestion, always with the patches that the game has now. Someone else's order in the address goes before it, without taking its place. */
export function draft(): Draft {
  const was = kept.read<Partial<Kept>>(KEPT), asked = query.get('plan'), linked = readPlan(asked), own = readRenewed(was?.plan, was?.base);
  if (linked && asked !== was?.plan && planText(linked) !== (own && planText(own.plan))) return { plan: linked, approved: new Set(), comments: {}, fresh: [], again: [] };
  // A step that changes isn't approved any more.
  return own ? { plan: own.plan, approved: new Set((was?.approved ?? []).filter(id => !own.touched.includes(id))), comments: { ...was?.comments }, fresh: own.joined, again: own.touched.filter(id => was?.approved?.includes(id)) } : { plan: suggestion(), approved: new Set(), comments: {}, fresh: [], again: [] };
}
export const keepDraft = ({ plan, approved, comments }: Draft) => { kept.write(KEPT, { plan: planText(plan), base: planText(suggestion()), approved: [...approved], comments } satisfies Kept); };
export const isSuggested = (plan: Plan) => planText(plan) === planText(suggestion());
/** The address that opens this order again, at one of its steps or with all of them on one screen. */
export const linkTo = (plan: Plan, at: number | null = null) => `/?test=patches${at === null ? '' : `&step=${at + 1}`}${isSuggested(plan) ? '' : `&plan=${planText(plan)}`}`;
