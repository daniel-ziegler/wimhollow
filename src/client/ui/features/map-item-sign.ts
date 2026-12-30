// A round sign with the picture of an item, for the map: where a weapon map leads (rules/weapon-maps.ts). It stays there for good and gets quieter once you have the weapon.
import type { ItemId } from '../../../rules/items';
import { pictureUrl } from '../pictures';

type How = 'waits' | 'known' | 'made';
/** How large each is, against a common icon of 24 points. */
export const ITEM_SIGN: Readonly<Record<How, number>> = { waits: 1.7, known: 1.45, made: 0.85 };
const INK = '#1d1830', BACK = '#2f7f83', EDGE: Readonly<Record<How, string>> = { waits: '#ffc93d', known: '#59b36a', made: '#a98a63' };
const images = new Map<ItemId, HTMLImageElement>(), TICK = new Path2D('M-2.6 0.1L-0.8 1.9L2.8 -1.9');
function imageOf(item: ItemId) {
  let image = images.get(item);
  if (!image) { images.set(item, image = new Image()); image.src = pictureUrl(item) ?? ''; }
  return image;
}
/** Draws one where the pen stands, 24 points wide. */
export function drawItemSign(pen: CanvasRenderingContext2D, item: ItemId, how: How) {
  const ring = (r: number, color: string) => { pen.beginPath(); pen.arc(0, 0, r, 0, 7); pen.fillStyle = color; pen.fill(); };
  pen.globalAlpha = how === 'made' ? 0.75 : 1;
  ring(12, INK); ring(11, EDGE[how]); ring(8.9, INK); ring(8.5, BACK);
  const image = imageOf(item);
  // Wide or tall, it keeps its shape.
  if (image.complete && image.naturalWidth) { const by = 14.4 / Math.max(image.naturalWidth, image.naturalHeight), w = image.naturalWidth * by, h = image.naturalHeight * by; pen.drawImage(image, -w / 2, -h / 2, w, h); }
  if (how !== 'waits') {
    pen.translate(8, 8); ring(5, INK); ring(4.2, '#59b36a');
    pen.strokeStyle = '#ffffff'; pen.lineWidth = 1.7; pen.lineCap = pen.lineJoin = 'round'; pen.stroke(TICK); pen.lineCap = 'butt';
  }
  pen.globalAlpha = 1;
}
