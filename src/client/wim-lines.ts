// The words that Wim says in this browser: the game's own (rules/wim-lines.ts), or what somebody wrote for them on the page /wim.
import { filled, WIM_PATH, wimLine, type Fills, type Rewrites, type WimLineId } from '../rules/wim-lines';
import type { WimSays } from '../rules/features/wim';

let rewrites: Rewrites = {};
/** Asks for the newest ones. Without an answer, such as on a page made for trying, the last ones stay. */
export async function askWimLines() {
  try {
    const answer = await fetch(WIM_PATH, { cache: 'no-store', signal: AbortSignal.timeout(10_000) });
    if (answer.ok) rewrites = await answer.json() as Rewrites;
  } catch { /* the game goes on with what it has */ }
}
const raw = (id: WimLineId) => rewrites[id]?.text ?? wimLine(id).text;
export const wimText = (id: WimLineId, fills?: Fills) => filled(raw(id), fills);
/** Of a line that has several, one after the other. */
export const wimRows = (id: WimLineId) => raw(id).split('\n');
/** What the rules told it to say, in the newest words. */
export function inNewWords(says: WimSays): WimSays {
  return { ...says, ...(says.lines && { text: says.lines.map(([id, fills]) => wimText(id, fills)).join(' ') }), needs: says.needs.map(n => (n.hint ? { ...n, how: wimText(n.hint) } : n)) };
}
