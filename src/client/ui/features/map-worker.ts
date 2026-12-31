// Paints the whole land for the map beside the game. In the page it took seconds of work, spread over the first moments of play, and the picture stuttered all that time.
import { LANDS, type LandName } from '../../../rules/lands';
import { groundReady } from '../../view/mountain/ground';
import { paint, reveal } from './map-picture';
import { hintsOf, squaresOf } from './map-whole';

/** squares: what of it shows, besides the clouds above the start. Null for all of it. */
export interface Wanted { land: LandName; pathed: boolean; squares: readonly number[] | null }
/** all: every square of the land, if all of it was wanted. */
export interface Painted { whole: ImageBitmap; shown: ImageBitmap; all: readonly number[] | null; hints: readonly number[] }

addEventListener('message', async ({ data: { land, pathed, squares } }: MessageEvent<Wanted>) => {
  try {
    const map = LANDS[land]();
    if (map.mountain) await groundReady(map);
    const painting = paint(map, pathed, size => new OffscreenCanvas(size, size));
    let part = painting.next();
    while (!part.done) part = painting.next();
    const picture = part.value, shown = new OffscreenCanvas(picture.width, picture.height), all = squares ? null : squaresOf(map), hints = hintsOf(map);
    reveal(shown.getContext('2d')!, picture, map, all ?? [...squares!, ...hints]);
    const made: Painted = { whole: picture.transferToImageBitmap(), shown: shown.transferToImageBitmap(), all, hints };
    postMessage(made, { transfer: [made.whole, made.shown] });
  } catch (error) { console.warn('The map is painted in the page instead', error); postMessage(null); }
});
