// Has the picture of the land painted by a worker (map-worker.ts).
import type { LandName } from '../../../rules/lands';
import type { Found, Painted, Wanted } from './map-worker';

/** The one that paints now. A newer wish ends it, because nobody wants the older picture any more: often the path to the mountain is there a moment later. */
let working: Worker | null = null;
/** found: gets what the worker knows long before the picture. Null where it can't be done, as on the page of `npm run try` and in older browsers. Then the page paints it itself. */
export function paintedBeside(land: LandName, pathed: boolean, squares: readonly number[] | null, found: (what: Found) => void): Promise<Painted | null> {
  if (__TRY__ || typeof OffscreenCanvas === 'undefined' || (navigator.hardwareConcurrency ?? 1) < 3) return Promise.resolve(null);
  return new Promise(done => {
    try {
      const one = new Worker(new URL('../../helper.ts', import.meta.url), { type: 'module', name: 'map' }), over = (made: Painted | null) => { one.terminate(); done(made); };
      one.onmessage = ({ data }: MessageEvent<Found | Painted | null>) => { if (data && 'hints' in data) found(data); else over(data); };
      working?.terminate(); working = one;
      one.onerror = () => over(null);
      one.postMessage({ land, pathed, squares } satisfies Wanted);
    } catch { done(null); }
  });
}
