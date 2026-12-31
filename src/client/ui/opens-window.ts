// ?open=crafting begins with that window open, for whoever only wants to see that (client/fresh-screens.ts). It is any name of KEY in client/keys.ts, and its key is pressed, so the window is exactly what players get.
// `open=use` presses E instead, for the workbench, chest or station beside you.
// &pick=pail also chooses that recipe in it. `open=shop` is read in features/trader.ts, because that window has no key.
import { OURS, query } from '../address';
import { KEY } from '../keys';
import { isWaiting, whenOpened } from '../waiting';

const LOOKS_MS = 100, SETTLES_MS = 900, TRIES = 30;
export function opensWindow() {
  const name = query.get('open'), pick = query.get('pick');
  if (!OURS || !name || !(name === 'use' || Object.hasOwn(KEY, name))) return;
  const key = name === 'use' ? 'E' : KEY[name as keyof typeof KEY], press = (type: string) => window.dispatchEvent(new KeyboardEvent(type, { code: `Key${key}`, key: key.toLowerCase(), bubbles: true }));
  const choose = (tries: number) => { const it = document.querySelector<HTMLElement>(`#bag [data-recipe="${CSS.escape(pick!)}"]`); if (it) it.click(); else if (tries) window.setTimeout(() => choose(tries - 1), LOOKS_MS); };
  const isOpen = () => !!document.querySelector('#bag:not([hidden]), #map.big, #cook:not([hidden]), .unfold[aria-expanded=true]');
  // The first moments of the game can still swallow a key, so it is pressed until the window is there.
  const wait = (tries = TRIES) => {
    if (document.getElementById('loading')) { window.setTimeout(() => wait(tries), LOOKS_MS); return; }
    if (isOpen()) { if (pick) choose(TRIES); return; }
    if (!tries) return;
    press('keydown'); press('keyup'); window.setTimeout(() => wait(tries - 1), SETTLES_MS);
  };
  if (isWaiting()) whenOpened(() => wait()); else wait();
}
