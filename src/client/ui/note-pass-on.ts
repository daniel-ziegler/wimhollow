// A test copy may send comments straight to the prototype, where Claude reads them, once this browser has a note pass for it.
// The browser keeps the login of each address apart, so a small window opens there (client/pass-on/page.ts) and hands the pass over. That happens once for each copy, and again when the pass has run out.
import { PASS_ON_PAGE } from '../../rules/notes';

const LOOKS_MS = 300, OPENS_MS = 20_000, KEPT = 'wimhollow-note-pass', EARLY_MS = 3600_000;
/** What the two windows say to each other. The page also still takes a whole comment, for copies older than this. */
export type FromPage = { passOn: 'ready' } | { passOn: 'code' } | { passOn: 'pass'; pass: string; mine: string } | { passOn: 'sent'; id: number } | { passOn: 'failed'; why: string };
export interface WantsPass { wants: 'pass' }
/** mine: this browser's secret at the prototype, so that the list there shows what became of comments from here. */
export interface NotePass { pass: string; mine: string }

let had: NotePass | null = null;
export function notePass(): NotePass | null {
  if (!had) try { had = JSON.parse(localStorage.getItem(KEPT) ?? 'null') as NotePass | null; } catch { /* private browsing */ }
  return had && Number(had.pass?.split('.')[0]) * 1000 > Date.now() + EARLY_MS ? had : null;
}
export function dropPass() { had = null; try { localStorage.removeItem(KEPT); } catch { /* private browsing */ } }

let asking: Promise<string> | null = null;
/** Empty once the pass is there, or what went wrong. Call it straight from a click or a key, or the browser won't open the window. */
export function askPass(host: string): Promise<string> { return asking ??= ask(host).finally(() => { asking = null; }); }
function ask(host: string): Promise<string> {
  const there = `https://${host}`, page = window.open(`${there}${PASS_ON_PAGE}`, 'wimhollow-pass-on', 'popup,width=380,height=330');
  if (!page) return Promise.resolve('Your browser blocked the small window.');
  return new Promise(done => {
    let heard = false;
    const began = Date.now(), end = (why: string) => { clearInterval(look); removeEventListener('message', listen); page.close(); window.focus(); done(why); };
    const listen = (e: MessageEvent<FromPage>) => {
      if (e.source !== page || e.origin !== there) return;
      heard = true;
      if (e.data.passOn === 'ready') page.postMessage({ wants: 'pass' } satisfies WantsPass, there);
      else if (e.data.passOn === 'pass') { had = { pass: e.data.pass, mine: e.data.mine }; try { localStorage.setItem(KEPT, JSON.stringify(had)); } catch { /* only until the page closes then */ } end(''); }
      else if (e.data.passOn === 'failed') end(e.data.why);
    };
    // Once it was heard, someone may be typing the family code there, however long that takes.
    const look = setInterval(() => { if (page.closed) end('The small window was closed too early.'); else if (!heard && Date.now() - began > OPENS_MS) end('The prototype doesn’t answer right now.'); }, LOOKS_MS);
    addEventListener('message', listen);
  });
}
