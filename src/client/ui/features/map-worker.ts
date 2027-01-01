// Paints the whole land for the map beside the game. In the page it took seconds of work, spread over the first moments of play, and the picture stuttered all that time.
import { LANDS, type LandName } from '../../../rules/lands';
import { standsOn } from '../../market-place';
import { groundReady } from '../../view/mountain/ground';
import { paint, reveal } from './map-picture';
import { hintsOf, squaresOf } from './map-whole';

/** squares: what of it shows, besides the clouds above the start. Null for all of it. */
export interface Wanted { land: LandName; pathed: boolean; squares: readonly number[] | null }
/** What comes first, long before the picture, because opening the map needs it. all: every square of the land, if all of it was wanted. */
export interface Found { all: readonly number[] | null; hints: readonly number[] }
/** Each picture in strips, from top to bottom, because the page can take in only a little of it for each picture of the game. */
export interface Painted { whole: ImageBitmap[]; shown: ImageBitmap[] }
/** How many rows one strip has. */
const ROWS = 96;

/** A canvas that the processor draws. The graphics chip has one queue for the whole browser: while it drew the land in there, no picture of the game came out, for up to 0.8 seconds. */
const canvas = (wide: number, tall: number) => { const made = new OffscreenCanvas(wide, tall); made.getContext('2d', { willReadFrequently: true }); return made; };

addEventListener('message', async ({ data: { land, pathed, squares } }: MessageEvent<Wanted>) => {
  try {
    const map = LANDS[land]();
    // A worker has its own copy of market-place.ts, which game.ts never tells. Without this the market is painted where it was on older land, over the trader's beach.
    standsOn(map);
    const all = squares ? null : squaresOf(map), hints = hintsOf(map);
    postMessage({ all, hints } satisfies Found);
    if (map.mountain) await groundReady(map);
    const painting = paint(map, pathed, size => canvas(size, size));
    let part = painting.next();
    while (!part.done) part = painting.next();
    const picture = part.value, shown = canvas(picture.width, picture.height);
    // A few squares at a time: with thousands of round pieces in one go, the browser drew nothing at all.
    const pen = shown.getContext('2d')!, wanted = all ?? [...squares!, ...hints];
    for (let i = 0; i < wanted.length; i += 24) reveal(pen, picture, map, wanted.slice(i, i + 24));
    const strips = (from: OffscreenCanvas) => Promise.all(Array.from({ length: Math.ceil(from.height / ROWS) }, (_, i) => createImageBitmap(from, 0, i * ROWS, from.width, Math.min(ROWS, from.height - i * ROWS))));
    const made: Painted = { whole: await strips(picture), shown: await strips(shown) };
    postMessage(made, { transfer: [...made.whole, ...made.shown] });
  } catch (error) { console.warn('The map is painted in the page instead', error); postMessage(null); }
});
