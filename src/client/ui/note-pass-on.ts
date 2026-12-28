// Comments from a test copy. Claude reads only those at the prototype, and a copy can't reach it by itself: the browser keeps the pass of each address apart.
// So a small window opens there (client/pass-on/page.ts), sends the comment with the pass that this browser has at the prototype, and closes again.
import { MOST, PASS_ON_PAGE, type Note } from '../../rules/notes';

const LOOKS_MS = 300, OPENS_MS = 20_000;
/** What the two windows say to each other. */
export type FromPage = { passOn: 'ready' } | { passOn: 'code' } | { passOn: 'sent'; id: number } | { passOn: 'failed'; why: string };

/** The comment's number, or what went wrong. Call it straight from a click or a key, or the browser won't open the window. */
export function passOn(host: string, note: Note): Promise<number | string> {
  const there = `https://${host}`, page = window.open(`${there}${PASS_ON_PAGE}`, 'wimhollow-pass-on', 'popup,width=380,height=330');
  if (!page) return Promise.resolve('Your browser blocked the small window that sends it. Allow pop-ups here, or copy your note.');
  if (JSON.stringify(note.about).length > MOST.about - 200) { const { bag: _, shows: __, ...rest } = note.about; note = { ...note, about: rest }; }
  return new Promise(done => {
    let heard = false;
    const began = Date.now(), end = (said: number | string) => { clearInterval(look); removeEventListener('message', listen); page.close(); done(said); };
    const listen = (e: MessageEvent<FromPage>) => {
      if (e.source !== page || e.origin !== there) return;
      heard = true;
      if (e.data.passOn === 'ready') page.postMessage(note, there);
      else if (e.data.passOn === 'sent') end(e.data.id);
      else if (e.data.passOn === 'failed') end(e.data.why);
    };
    // Once it was heard, someone may be typing the family code there, however long that takes.
    const look = setInterval(() => { if (page.closed) end('The small window closed before it was sent. Your note is still here, so try again or copy it.'); else if (!heard && Date.now() - began > OPENS_MS) end('No connection right now. Your note is still here, so try again or copy it.'); }, LOOKS_MS);
    addEventListener('message', listen);
  });
}
