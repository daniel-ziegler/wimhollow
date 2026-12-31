// Whether swings alone announce the ordinary attacks of enemies, and how fast those fight, in the section "Swings and speed" of ?test=feel. The rules are in rules/features/kinds/tells.ts.
import { isPace, PACE, TELLS, useTells, type PaceId } from '../../../rules/features/kinds/tells';
import type { Fresh } from '../../fresh';

export const SPEEDS: readonly (readonly [string, PaceId])[] = [['As today', 'today'], ['A little slower', 'slower'], ['Clearly slower', 'slowest']];
/** What the entry begins with, which counts as unchanged. */
let begun = false, began: PaceId = 'today';
export function tellsFor(f: Fresh | null) { begun = f?.tells !== undefined; began = f?.tells ?? 'today'; useTells(begun); PACE.now = began; }
export const tellsWords = () => [...(TELLS.on === begun ? [] : [TELLS.on ? 'Ordinary attacks: only the swing' : 'Ordinary attacks: marked red, as in the game now']), ...(PACE.now === began ? [] : [`Enemies fight: ${SPEEDS.find(s => s[1] === PACE.now)![0].toLowerCase()}`])];
/** "swing.slower" for the address, or nothing when it is as the entry has it. */
export const tellsText = () => (TELLS.on === begun && PACE.now === began ? '' : `${TELLS.on ? 'swing' : 'marked'}.${PACE.now}`);
export function readTells(text: string | null) { if (!text) return; const [shows, pace] = text.split('.'); useTells(shows === 'swing'); if (isPace(pace)) PACE.now = pace; }
