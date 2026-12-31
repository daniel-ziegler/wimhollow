// Paints the whole land for the map beside the game. In the page it took seconds of work, spread over the first moments of play, and the picture stuttered all that time.
import { LANDS, type LandName } from '../../../rules/lands';
import { groundReady } from '../../view/mountain/ground';
import { paint, reveal } from './map-picture';
import { hintsOf, squaresOf } from './map-whole';

/** squares: what of it shows, besides the clouds above the start. Null for all of it. */
export interface Wanted { land: LandName; pathed: boolean; squares: readonly number[] | null }
/** What comes first, long before the picture, because opening the map needs it. all: every square of the land, if all of it was wanted. */
export interface Found { all: readonly number[] | null; hints: readonly number[] }
export interface Painted { whole: ImageBitmap; shown: ImageBitmap }

/** A canvas that the processor draws. The graphics chip has one queue for the whole browser: while it drew the land in there, no picture of the game came out, for up to 0.8 seconds. */
const canvas = (wide: number, tall: number) => { const made = new OffscreenCanvas(wide, tall); made.getContext('2d', { willReadFrequently: true }); return made; };

addEventListener('message', async ({ data: { land, pathed, squares } }: MessageEvent<Wanted>) => {
  try {
    const map = LANDS[land]();
    const all = squares ? null : squaresOf(map), hints = hintsOf(map);
    postMessage({ all, hints } satisfies Found);
    if (map.mountain) await groundReady(map);
    const painting = paint(map, pathed, size => canvas(size, size));
    let part = painting.next();
    while (!part.done) part = painting.next();
    const picture = part.value, shown = canvas(picture.width, picture.height);
    reveal(shown.getContext('2d')!, picture, map, all ?? [...squares!, ...hints]);
    const made: Painted = { whole: picture.transferToImageBitmap(), shown: shown.transferToImageBitmap() };
    postMessage(made, { transfer: [made.whole, made.shown] });
  } catch (error) { console.warn('The map is painted in the page instead', error); postMessage(null); }
});
