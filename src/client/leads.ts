// What this person's board leads to next, and which enemies would teach them their trick now (rules/features/patch-steps.ts). On trial: it stays empty in a world where nothing leads anywhere.
import type { ImpKind } from '../rules/features/kinds';
import type { LeadsNews } from '../rules/features/patch-steps';
import { teachesTrick } from '../rules/patch-tricks';

let now: LeadsNews | null = null;
const hears = new Set<() => void>();
export const leadsNow = () => now;
export const onLeads = (hear: () => void) => { hears.add(hear); };
export function hearLeads(news: LeadsNews) { now = news; for (const hear of hears) hear(); }
/** The patch that this enemy teaches whoever beats it now, or null. */
export const trickOf = (kind: ImpKind, rank: number) => (now?.tricks.includes(kind) ? teachesTrick(kind, rank) : null);
