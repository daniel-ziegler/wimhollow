// The button over something optional, such as petting, would soon be in the way. So it shows for a moment, and then
// stays away for a good while. E works all the time, and the faint white line still says what it would use.
import { onForget } from '../firsts';

const SHOWS_MS = 4000, FADES_MS = 400, RESTS_MS = 30 * 60_000;

/** What has shown lately, by name: for how long, and when it was seen enough, by the real clock. */
const shown = new Map<string, number>(), rested = new Map<string, number>();
onForget(() => { shown.clear(); rested.clear(); });
const key = (name: string) => `hint-${name}`;
function seenAt(name: string): number {
  let at = rested.get(name);
  if (at === undefined) {
    at = 0;
    try { at = Number(localStorage.getItem(key(name))) || 0; } catch { /* private browsing */ }
    rested.set(name, at);
  }
  return at;
}

/** It was seen long enough, or someone just did it and so knows how. */
export function rest(name: string) {
  shown.delete(name); rested.set(name, Date.now());
  try { localStorage.setItem(key(name), String(Date.now())); } catch { /* private browsing */ }
}
/** Whether the button shows in this picture. Only the time beside it counts, so that running past uses up little of it. */
export function hint(name: string, elapsedMs: number): 'show' | 'fade' | null {
  if (Date.now() - seenAt(name) < RESTS_MS) return null;
  const ms = (shown.get(name) ?? 0) + elapsedMs;
  if (ms > SHOWS_MS) { rest(name); return null; }
  shown.set(name, ms);
  return ms > SHOWS_MS - FADES_MS ? 'fade' : 'show';
}
