// Draws the plants' drawings and the grass strokes beside the page while it loads (stamp-maker.ts). They take one to several seconds, and are the same each time.
import { drawBlades, drawStamps } from './stamps';

postMessage('begins');
const sent = [drawStamps(), drawBlades()].map(sheet => (sheet as OffscreenCanvas).transferToImageBitmap());
postMessage(sent, { transfer: sent });
