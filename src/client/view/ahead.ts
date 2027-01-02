import { calm } from '../calm';

// Makes big shapes before anyone needs them, one at a time, so that nobody's picture stops when they first come near an enemy or the Hollow.
// They are made behind the loading screen, which waits for them (`hurry`). What comes later waits until the browser has a moment.
const jobs: (() => unknown)[] = [];
let waiting = false, added = 0;

/** Something long that can be made in small parts, or all at once. `part` does the next one and says whether that was the last. */
export interface InParts<T> { (): T; part(): boolean }
/** Makes something once, whoever asks first. */
export function inParts<T>(work: () => Generator<void, T>): InParts<T> {
  let going: Generator<void, T> | null = null, made: { readonly it: T } | null = null;
  const part = () => { if (made) return true; const next = (going ??= work()).next(); if (next.done) made = { it: next.value }; return made !== null; };
  return Object.assign(() => { while (!part()); return made!.it; }, { part });
}

/** Does something soon, when the browser has a moment. Whatever it makes must also be made when it is needed earlier. One that returns false isn't done yet and is called again. */
export function ahead(job: () => unknown) { jobs.push(job); added++; wait(); }
/** One that fails is only reported: what it makes is made again when it is needed, and the loading screen must never stand still for it. */
function next() { const job = jobs[0]; try { if (job?.() === false) return; } catch (error) { reportError(error); } jobs.shift(); }
/** Does some of it now, for about this many milliseconds. Returns how much of all there was is done, from 0 to 1. */
export function hurry(ms: number): number {
  const until = performance.now() + ms;
  while (jobs.length && performance.now() < until) next();
  return added ? 1 - jobs.length / added : 1;
}

/** Does these one after another for as long as something is on its way, and stops once it is there. */
export async function meanwhile(comes: Promise<unknown>, work: readonly ((() => unknown) & { part?(): boolean })[]) {
  let here = false;
  const over = () => { here = true; };
  void comes.then(over, over);
  // The first moment goes to whatever has arrived already.
  for (const job of work) for (let done = false; !done;) { await new Promise(go => setTimeout(go, 0)); await calm(); if (here) return; try { done = job.part ? job.part() : (job(), true); } catch (error) { done = true; reportError(error); } }
}

/** Does all parts of something at once. */
export function finished<T>(work: Generator<void, T>): T { for (;;) { const part = work.next(); if (part.done) return part.value; } }

/** Everything that `gently` has to do. They take turns, one part each, and share one limit: side by side they used to add up to pictures of 0.1 seconds. */
const works: { part(): boolean; over(): boolean }[] = [];
let busy = false;
/** Does something long in small parts once the loading screen is gone, so that nobody waits for it and no picture stops. It ends early when `over` says that nobody wants it any more. */
export function gently<T>(work: Generator<void, T>, done: (made: T) => void, over: () => boolean) {
  works.push({ over, part: () => { const part = work.next(); if (part.done) done(part.value); return !part.done; } });
  if (busy) return;
  busy = true;
  let last = Infinity;
  const run = (free?: IdleDeadline) => {
    if (document.getElementById('loading')) { setTimeout(run, 100); return; }
    // A slow device seldom has a moment, so there it does more at once: a fifth of the time that goes by.
    const now = performance.now(), until = now + Math.min(25, Math.max(4, Math.min(free?.timeRemaining() ?? 0, 6), (now - last) / 5));
    last = now;
    do {
      const next = works.shift();
      if (!next) { busy = false; return; }
      // One that fails is left out, and the others go on.
      try { if (!next.over() && next.part()) works.push(next); } catch (error) { reportError(error); }
    } while (performance.now() < until);
    soon();
  }, soon = () => { if ('requestIdleCallback' in window) requestIdleCallback(run, { timeout: 50 }); else setTimeout(run, 16); };
  soon();
}

function wait() {
  if (waiting || !jobs.length) return;
  waiting = true;
  const run = () => { waiting = false; next(); wait(); };
  // Safari has no idle callback.
  setTimeout(() => { if ('requestIdleCallback' in window) requestIdleCallback(run, { timeout: 500 }); else run(); }, 60);
}
