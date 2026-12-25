// Makes big shapes shortly after the page opens, one at a time, so that nobody's picture stops when they first come near an enemy or the Hollow.
const jobs: (() => void)[] = [];
let waiting = false;

/** Does something soon, when the browser has a moment. Whatever it makes must also be made when it is needed earlier. */
export function ahead(job: () => void) { jobs.push(job); wait(); }

function wait() {
  if (waiting || !jobs.length) return;
  waiting = true;
  const next = () => { waiting = false; jobs.shift()?.(); wait(); };
  // Safari has no idle callback.
  setTimeout(() => { if ('requestIdleCallback' in window) requestIdleCallback(next, { timeout: 500 }); else next(); }, 60);
}
