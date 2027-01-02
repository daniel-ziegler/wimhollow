// The plants' drawings and the grass strokes, which a worker draws while the land is still on its way (stamp-worker.ts). Where there can't be one, the forest draws them itself, with the same result.
import { ACROSS, DOWN, drawBlades, drawStamps, STAMPS, type Sheet, type Stamp } from './stamps';

/** The longest that the forest waits for the worker to begin, and for all of it, in milliseconds. Once it draws, this page would only begin anew and take longer: on slow computers it threw away drawings that were nearly done. */
const PATIENCE_MS = { begins: 8000, ends: 40_000 };
let drawn: readonly Sheet[] | null = null;

/** The textures read their points from a canvas as if this page had drawn them, which an ImageBitmap wouldn't do: the browser leaves its alpha as it is. */
function onCanvas(from: ImageBitmap): HTMLCanvasElement {
  const sheet = document.createElement('canvas');
  sheet.width = from.width; sheet.height = from.height;
  sheet.getContext('2d')!.drawImage(from, 0, 0); from.close();
  return sheet;
}
/** The great leaf's blurred folds come out a little different in a worker, in some thousand points of its edge. So this page draws that one itself. */
const OWN: Stamp = 'platter';
function withOwn(sheet: HTMLCanvasElement): HTMLCanvasElement {
  const wide = sheet.width / ACROSS, tall = sheet.height / DOWN, i = STAMPS.indexOf(OWN), at = [(i % ACROSS) * wide, Math.floor(i / ACROSS) * tall, wide, tall] as const, g = sheet.getContext('2d')!;
  g.clearRect(...at); g.drawImage(drawStamps(new Set([OWN])), ...at, ...at);
  return sheet;
}
/** Call early. Resolves once they are there, or when there is no worker that could draw them. */
export function stampsAhead(): Promise<void> {
  if (__TRY__ || typeof OffscreenCanvas === 'undefined') return Promise.resolve();
  return new Promise(go => {
    try {
      const worker = new Worker(new URL('./stamp-worker.ts', import.meta.url), { type: 'module' }), done = () => { clearTimeout(late); worker.terminate(); go(); }, stuck = () => { late = setTimeout(done, 200); }; // whatever it has sent meanwhile is read first
      let late = setTimeout(stuck, PATIENCE_MS.begins);
      worker.onmessage = ({ data }: MessageEvent<ImageBitmap[] | 'begins'>) => {
        if (data === 'begins') { clearTimeout(late); late = setTimeout(stuck, PATIENCE_MS.ends); return; }
        const [stamps, blades] = data.map(onCanvas); drawn = [withOwn(stamps!), blades!]; done(); };
      worker.onerror = event => { event.preventDefault(); done(); };
    } catch { go(); }
  });
}
/** Each only once, because a forest keeps its own. only: the drawings of plants that this land needs. */
export function sheets(only?: ReadonlySet<Stamp>): readonly Sheet[] { const had = only ? null : drawn; if (had) drawn = null; return had ?? [drawStamps(only), drawBlades()]; }
