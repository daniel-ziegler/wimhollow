// Has the picture of the land painted by a worker (map-worker.ts).
import type { LandName } from '../../../rules/lands';
import type { Wanted } from './map-worker';

/** Null where it can't be done, as on the page of `npm run try` and in older browsers. Then the page paints it itself. */
export function paintedBeside(land: LandName, pathed: boolean): Promise<ImageBitmap | null> {
  if (__TRY__ || typeof OffscreenCanvas === 'undefined' || (navigator.hardwareConcurrency ?? 1) < 3) return Promise.resolve(null);
  return new Promise(done => {
    try {
      const one = new Worker(new URL('./map-worker.ts', import.meta.url), { type: 'module' }), over = (made: ImageBitmap | null) => { one.terminate(); done(made); };
      one.onmessage = ({ data }: MessageEvent<ImageBitmap | null>) => over(data);
      one.onerror = () => over(null);
      one.postMessage({ land, pathed } satisfies Wanted);
    } catch { done(null); }
  });
}
