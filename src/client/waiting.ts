// A page that the browser makes ready before anybody opens it (ui/next-ready.ts). Nothing asks for pictures there, so `whileWaiting` does, and once the world is ready it stands still until somebody comes.
import { halt } from './pace';

const page = document as Document & { readonly prerendering?: boolean };
/** Whether nobody has opened this page yet. */
export const isWaiting = () => page.prerendering === true;
/** Calls this once somebody opens it. */
export const whenOpened = (then: () => void) => { if (isWaiting()) document.addEventListener('prerenderingchange', then, { once: true }); };

/** Lets everything else on this page have its turn. A timer would only come once a second, because nobody sees the page. */
export const turn = () => new Promise<void>(done => { const { port1, port2 } = new MessageChannel(); port1.onmessage = () => { port1.close(); done(); }; port2.postMessage(null); });

let ready = false;
/** Draws the pictures that the loading screen waits for. */
export async function whileWaiting(picture: () => void) { while (isWaiting() && !ready) { picture(); await turn(); } }
/** All is ready: from here on neither the rules nor the clock go on, until somebody opens the page. */
export function standStill(then: () => void) {
  ready = true;
  halt(true, document.getElementById('loading')!);
  whenOpened(() => { halt(false, document.body); then(); });
}
