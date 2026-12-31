// Paints the whole land for the map beside the game. In the page it took seconds of work, spread over the first moments of play, and the picture stuttered all that time.
import { LANDS, type LandName } from '../../../rules/lands';
import { groundReady } from '../../view/mountain/ground';
import { paint } from './map-picture';

export interface Wanted { land: LandName; pathed: boolean }

addEventListener('message', async ({ data: { land, pathed } }: MessageEvent<Wanted>) => {
  try {
    const map = LANDS[land]();
    if (map.mountain) await groundReady(map);
    const painting = paint(map, pathed, size => new OffscreenCanvas(size, size));
    let part = painting.next();
    while (!part.done) part = painting.next();
    const picture = part.value.transferToImageBitmap();
    postMessage(picture, { transfer: [picture] });
  } catch (error) { console.warn('The map is painted in the page instead', error); postMessage(null); }
});
