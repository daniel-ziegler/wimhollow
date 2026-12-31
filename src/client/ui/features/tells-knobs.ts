// Whether swings alone announce the ordinary attacks of enemies, and how fast those fight, in the section "Swings and speed" of ?test=feel. The rules are in rules/features/kinds/tells.ts.
import { isPace, PACE, TELLS, useTells, type PaceId, type Shows } from '../../../rules/features/kinds/tells';
import type { Fresh } from '../../fresh';

export const SPEEDS: readonly (readonly [string, PaceId | null])[] = [['As in the game', null], ['As before', 'today'], ['A little slower', 'slower'], ['Clearly slower', 'slowest']];
export const WAYS: readonly (readonly [string, Shows])[] = [['As in the game', 'game'], ['All only by the swing', 'swing'], ['All marked red, as before', 'marked']];
/** What the entry begins with, which counts as unchanged. */
let begun: Shows = 'game', began: PaceId | null = null;
export function tellsFor(f: Fresh | null) { begun = f?.tells === undefined ? 'game' : 'swing'; began = f?.tells ?? null; useTells(begun); PACE.now = began; }
export const tellsWords = () => [...(TELLS.shows === begun ? [] : [`Ordinary attacks: ${WAYS.find(w => w[1] === TELLS.shows)![0].toLowerCase()}`]), ...(PACE.now === began ? [] : [`Enemies fight: ${SPEEDS.find(s => s[1] === PACE.now)![0].toLowerCase()}`])];
/** "swing.slower" for the address, or nothing when it is as the entry has it. */
export const tellsText = () => (TELLS.shows === begun && PACE.now === began ? '' : `${TELLS.shows}.${PACE.now ?? 'game'}`);
export function readTells(text: string | null) { if (!text) return; const [shows, pace] = text.split('.'); useTells(WAYS.find(w => w[1] === shows)?.[1] ?? 'game'); PACE.now = isPace(pace) ? pace : null; }
