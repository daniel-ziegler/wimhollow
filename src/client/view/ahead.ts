// Makes big shapes before anyone needs them, one at a time, so that nobody's picture stops when they first come near an enemy or the Hollow.
// They are made behind the loading screen, which waits for them (`hurry`). What comes later waits until the browser has a moment.
const jobs: (() => void)[] = [];
let waiting = false, added = 0;

/** Does something soon, when the browser has a moment. Whatever it makes must also be made when it is needed earlier. */
export function ahead(job: () => void) { jobs.push(job); added++; wait(); }
/** Does some of it now, for about this many milliseconds. Returns how much of all there was is done, from 0 to 1. */
export function hurry(ms: number): number {
  const until = performance.now() + ms;
  while (jobs.length && performance.now() < until) jobs.shift()!();
  return added ? 1 - jobs.length / added : 1;
}

function wait() {
  if (waiting || !jobs.length) return;
  waiting = true;
  const next = () => { waiting = false; jobs.shift()?.(); wait(); };
  // Safari has no idle callback.
  setTimeout(() => { if ('requestIdleCallback' in window) requestIdleCallback(next, { timeout: 500 }); else next(); }, 60);
}
