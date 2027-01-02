// Whether this browser's player agreed to have their play recorded (docs/plays.md). Before a yes there is no random number and nothing is sent. After a no only one thing is: which number the server has to delete.
import { PLAYS_FORGET_PATH } from '../rules/plays';
import { kept } from './ui/pane';

/** AGREED: which wording of the text they said yes to. The second, of 2 January 2027, also has where XP comes from, what they lose to and whether friends are near. */
const KEY = 'plays', LEFT = 'plays-forget', AGREED = 'plays-agreed', NEWEST = 2;
const read = () => { const who = kept.read<string>(KEY); return typeof who === 'string' ? who : null; };
export const newNumber = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join('');
const readAll = () => Number(kept.read<number>(AGREED) ?? 0) >= NEWEST;
let who = read(), all = readAll(), forgetting = false;

export const consent = {
  /** The random number that everything goes under, or null without a yes. */
  get who() { return who; },
  /** Hears of every change, and gives back when the last of it is through. */
  changed: null as (() => Promise<void>) | null,
  get on() { return who !== null; },
  set on(yes: boolean) {
    if (yes === (who !== null)) return;
    if (who) kept.write(LEFT, [...left(), who]);
    who = yes ? newNumber() : null;
    kept.write(KEY, who);
    consent.all = yes;
    const through = consent.changed?.() ?? Promise.resolve();
    if (!yes) void through.then(forget);
  },
  /** Whether their yes covers the newest wording. Whoever said it earlier is asked again (ui/agree-more.ts), and until then only what they agreed to is written down. */
  get all() { return who !== null && all; },
  set all(yes: boolean) { all = yes; kept.write(AGREED, yes ? NEWEST : 0); },
};
const left = () => { const gone = kept.read<string[]>(LEFT); return Array.isArray(gone) ? gone : []; };
/** Asks the server to delete what was sent. Without a connection it asks again the next time the game opens. */
export async function forget() {
  if (forgetting) return;
  forgetting = true;
  try {
    for (const gone of left()) {
      const { ok } = await fetch(PLAYS_FORGET_PATH, { method: 'POST', credentials: 'omit', keepalive: true, body: JSON.stringify({ who: gone }), signal: AbortSignal.timeout(20_000) });
      if (!ok) break;
      kept.write(LEFT, left().filter(one => one !== gone));
    }
  } catch { /* offline */ } finally { forgetting = false; }
}
// The answer counts for every tab of this browser at once.
window.addEventListener('storage', event => { if (event.key === `wimhollow-${KEY}` || event.key === null) { who = read(); void consent.changed?.(); } if (event.key === `wimhollow-${AGREED}` || event.key === null) all = readAll(); });
