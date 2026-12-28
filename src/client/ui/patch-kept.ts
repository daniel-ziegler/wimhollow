// The order of the patches that somebody is working on at /?test=patches: kept in this browser only, for the screen with all steps (patch-plan.ts) and the bar while playing (patch-tour.ts).
import { planText, readPlan, suggestion, type Plan } from '../../rules/patch-plan';
import type { StepId } from '../../rules/patch-order';
import { query } from '../address';
import { kept } from './pane';

const KEPT = 'patch-plan';
interface Kept { plan: string; approved: StepId[]; comments: Partial<Record<StepId, string>> }
export interface Draft { plan: Plan; approved: Set<StepId>; comments: Partial<Record<StepId, string>> }

/** What this browser has, or the suggestion. Someone else's order in the address goes before it, without taking its place. */
export function draft(): Draft {
  const was = kept.read<Partial<Kept>>(KEPT), linked = readPlan(query.get('plan')), own = readPlan(was?.plan);
  if (linked && planText(linked) !== was?.plan) return { plan: linked, approved: new Set(), comments: {} };
  return own ? { plan: own, approved: new Set(was?.approved ?? []), comments: { ...was?.comments } } : { plan: suggestion(), approved: new Set(), comments: {} };
}
export const keepDraft = ({ plan, approved, comments }: Draft) => { kept.write(KEPT, { plan: planText(plan), approved: [...approved], comments } satisfies Kept); };
export const isSuggested = (plan: Plan) => planText(plan) === planText(suggestion());
/** The address that opens this order again, at one of its steps or with all of them on one screen. */
export const linkTo = (plan: Plan, at: number | null = null) => `/?test=patches${at === null ? '' : `&step=${at + 1}`}${isSuggested(plan) ? '' : `&plan=${planText(plan)}`}`;
