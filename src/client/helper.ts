// Begins whatever works beside the game. Each on its own carried a copy of most rules, 0.6 MB packed, and every small change of a rule made people load all of those again. Now they share it.
const WORK = { crops: () => import('./view/crop-worker'), growth: () => import('./view/growth-worker'), map: () => import('./ui/features/map-worker') };
export type Work = keyof typeof WORK;

// What is asked for before it is there waits.
const early: unknown[] = [], keep = ({ data }: MessageEvent) => { early.push(data); };
addEventListener('message', keep);
void WORK[self.name as Work]().then(() => {
  removeEventListener('message', keep);
  for (const data of early) dispatchEvent(new MessageEvent('message', { data }));
  // Only an error that nobody catches reaches the page, which then does the work itself.
}).catch((error: unknown) => setTimeout(() => { throw error; }));
