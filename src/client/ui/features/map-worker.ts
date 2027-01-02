// Paints the whole land for the map beside the game. In the page it took seconds of work, spread over the first moments of play, and the picture stuttered all that time.
import { LANDS, type LandName } from '../../../rules/lands';
import { standsOn } from '../../market-place';
import { groundReady } from '../../view/mountain/ground';
import { byPiece, cornerOf, paint, PIECE_SIZE, piecesOn, reveal } from './map-picture';
import { hintsOf, squaresOf } from './map-whole';

/** squares: what of it shows, besides the clouds above the start. Null for all of it. */
export interface Wanted { land: LandName; pathed: boolean; squares: readonly number[] | null }
/** What comes first, long before the picture, because opening the map needs it. all: every square of the land, if all of it was wanted. */
export interface Found { all: readonly number[] | null; hints: readonly number[] }
/** The whole picture, packed in pieces, and what shows of it, only where something does. */
export interface Painted { whole: Blob[]; shown: { piece: number; image: ImageBitmap }[] }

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
    const picture = part.value, whole: Blob[] = [], shown: Painted['shown'] = [], small = () => { const made = canvas(PIECE_SIZE, PIECE_SIZE); return [made, made.getContext('2d')!] as const; };
    for (const [piece, its] of byPiece(map, all ?? [...squares!, ...hints])) { const [made, pen] = small(); reveal(pen, picture, map, its, [0, 0], cornerOf(map, piece)); shown.push({ piece, image: made.transferToImageBitmap() }); }
    for (let n = 0; n < piecesOn(map); n++) { const [made, pen] = small(), [x, y] = cornerOf(map, n); pen.drawImage(picture, -x, -y); whole.push(await made.convertToBlob()); }
    postMessage({ whole, shown } satisfies Painted, { transfer: shown.map(({ image }) => image) });
  } catch (error) { console.warn('The map is painted in the page instead', error); postMessage(null); }
});
