// All that one moment of the world has to say to someone goes out as one message, in place of four or more small ones: in a fight about 70 a second each. With several people on one wifi, every
// single message waits for its turn on the air. Nothing waits for this: it goes as soon as the work that said it is done.
import type { Connection } from './room';

/** Whether this hello says that its page takes lists. A page from before an update doesn't, and has to understand the welcome to fetch the new one. */
export const takesPacks = (hello: unknown) => typeof hello === 'string' && hello.length < 2000 && hello.includes('"packs":1');

/** One message goes as it is, and several as a list, once `packs` is on. */
export function packed(to: Connection): Connection & { packs: boolean } {
  let all: string[] = [];
  const flush = () => { const texts = all; all = []; if (texts.length) try { to.send(texts.length === 1 ? texts[0]! : `[${texts.join(',')}]`); } catch { /* closed: the host reports that separately */ } };
  return {
    packs: false,
    send(text) { if (!this.packs) { to.send(text); return; } if (all.push(text) === 1) queueMicrotask(flush); },
    // Whatever was said before the goodbye still arrives.
    close(code, reason) { flush(); to.close(code, reason); },
  };
}
