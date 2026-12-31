// Has the picture of the land painted by a worker (map-worker.ts).
import type { LandName } from '../../../rules/lands';
import { gently } from '../../view/ahead';
import type { Found, Painted, Wanted } from './map-worker';

export interface Pictures { whole: HTMLCanvasElement; shown: HTMLCanvasElement }
/** Puts the strips together. Taken in all at once, the picture stopped the game for 0.1 to 0.25 seconds. */
function* together({ size, whole, shown }: Painted): Generator<void, Pictures> {
  const made: HTMLCanvasElement[] = [];
  for (const strips of [whole, shown]) {
    const canvas = document.createElement('canvas'), pen = canvas.getContext('2d')!;
    canvas.width = canvas.height = size; made.push(canvas);
    let y = 0;
    for (const strip of strips) { yield; pen.drawImage(strip, 0, y); y += strip.height; strip.close(); }
  }
  return { whole: made[0]!, shown: made[1]! };
}

/** The one that paints now. A newer wish ends it, because nobody wants the older picture any more: often the path to the mountain is there a moment later. */
let working: Worker | null = null;
/** found: gets what the worker knows long before the picture. Null where it can't be done, as on the page of `npm run try` and in older browsers. Then the page paints it itself. */
export function paintedBeside(land: LandName, pathed: boolean, squares: readonly number[] | null, found: (what: Found) => void): Promise<Pictures | null> {
  if (__TRY__ || typeof OffscreenCanvas === 'undefined' || (navigator.hardwareConcurrency ?? 1) < 3) return Promise.resolve(null);
  return new Promise(done => {
    try {
      const one = new Worker(new URL('./map-worker.ts', import.meta.url), { type: 'module' }), over = (made: Painted | null) => { one.terminate(); if (made) gently(together(made), done, () => false); else done(null); };
      one.onmessage = ({ data }: MessageEvent<Found | Painted | null>) => { if (data && 'hints' in data) found(data); else over(data); };
      working?.terminate(); working = one;
      one.onerror = () => over(null);
      one.postMessage({ land, pathed, squares } satisfies Wanted);
    } catch { done(null); }
  });
}
