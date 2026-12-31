// Makes big shapes before anyone needs them, one at a time, so that nobody's picture stops when they first come near an enemy or the Hollow.
// They are made behind the loading screen, which waits for them (`hurry`). What comes later waits until the browser has a moment.
const jobs: (() => void)[] = [];
let waiting = false, added = 0;

/** Does something soon, when the browser has a moment. Whatever it makes must also be made when it is needed earlier. */
export function ahead(job: () => void) { jobs.push(job); added++; wait(); }
/** One that fails is only reported: what it makes is made again when it is needed, and the loading screen must never stand still for it. */
function next() { try { jobs.shift()?.(); } catch (error) { reportError(error); } }
/** Does some of it now, for about this many milliseconds. Returns how much of all there was is done, from 0 to 1. */
export function hurry(ms: number): number {
  const until = performance.now() + ms;
  while (jobs.length && performance.now() < until) next();
  return added ? 1 - jobs.length / added : 1;
}

/** Does all parts of something at once. */
export function finished<T>(work: Generator<void, T>): T { for (;;) { const part = work.next(); if (part.done) return part.value; } }

/** Does something long in small parts once the loading screen is gone, so that nobody waits for it and no picture stops. It ends early when `over` says that nobody wants it any more. */
export function gently<T>(work: Generator<void, T>, done: (made: T) => void, over: () => boolean) {
  let last = Infinity;
  const run = (free?: IdleDeadline) => {
    if (over()) return;
    if (document.getElementById('loading')) { setTimeout(run, 100); return; }
    // A slow device seldom has a moment, so there it does more at once: a fifth of the time that goes by.
    const now = performance.now(), until = now + Math.min(25, Math.max(4, Math.min(free?.timeRemaining() ?? 0, 6), (now - last) / 5));
    last = now;
    do { const part = work.next(); if (part.done) { done(part.value); return; } } while (performance.now() < until);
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
