// A round sign with the picture of an item, for the map: where a weapon map leads (rules/weapon-maps.ts). It stays there for good and gets quieter once you have the weapon.
import type { ItemId } from '../../../rules/items';
import { pictureUrl } from '../pictures';

type How = 'waits' | 'known' | 'made';
/** How large each is, against a common icon of 24 points. */
export const ITEM_SIGN: Readonly<Record<How, number>> = { waits: 1.7, known: 1.45, made: 0.85 };
const INK = '#1d1830', BACK = '#2f7f83', EDGE: Readonly<Record<How, string>> = { waits: '#ffc93d', known: '#59b36a', made: '#a98a63' };
const images = new Map<ItemId, HTMLCanvasElement | null>(), TICK = new Path2D('M-2.6 0.1L-0.8 1.9L2.8 -1.9'), SIZE = 96;
/** The picture without the empty edge around it and with a light outline, because a thin bow can't be seen this small otherwise. */
function trimmed(image: HTMLImageElement) {
  const by = SIZE / Math.max(image.naturalWidth, image.naturalHeight), made = document.createElement('canvas'), pen = made.getContext('2d', { willReadFrequently: true })!;
  made.width = Math.ceil(image.naturalWidth * by); made.height = Math.ceil(image.naturalHeight * by);
  pen.drawImage(image, 0, 0, made.width, made.height);
  const { data } = pen.getImageData(0, 0, made.width, made.height);
  let left = made.width, top = made.height, right = 0, bottom = 0;
  for (let i = 3, n = 0; i < data.length; i += 4, n++) if (data[i]! > 40) { const x = n % made.width, y = Math.floor(n / made.width); left = Math.min(left, x); right = Math.max(right, x + 1); top = Math.min(top, y); bottom = Math.max(bottom, y + 1); }
  if (right <= left) return made;
  const edge = 2, big = SIZE / Math.max(right - left, bottom - top), w = (right - left) * big, h = (bottom - top) * big, sign = document.createElement('canvas'), to = sign.getContext('2d')!;
  sign.width = Math.ceil(w + edge * 2); sign.height = Math.ceil(h + edge * 2);
  const put = (x: number, y: number) => to.drawImage(image, left / by, top / by, (right - left) / by, (bottom - top) / by, edge + x, edge + y, w, h);
  for (let a = 0; a < 12; a++) put(Math.cos(a * Math.PI / 6) * edge, Math.sin(a * Math.PI / 6) * edge);
  to.globalCompositeOperation = 'source-in'; to.fillStyle = '#fff3d6'; to.fillRect(0, 0, sign.width, sign.height);
  to.globalCompositeOperation = 'source-over'; put(0, 0);
  return sign;
}
function imageOf(item: ItemId) {
  if (!images.has(item)) {
    images.set(item, null);
    const image = new Image(); image.onload = () => { images.set(item, trimmed(image)); }; image.src = pictureUrl(item) ?? '';
  }
  return images.get(item);
}
/** Draws one where the pen stands, 24 points wide. */
export function drawItemSign(pen: CanvasRenderingContext2D, item: ItemId, how: How) {
  const ring = (r: number, color: string) => { pen.beginPath(); pen.arc(0, 0, r, 0, 7); pen.fillStyle = color; pen.fill(); };
  pen.globalAlpha = how === 'made' ? 0.75 : 1;
  ring(12, INK); ring(11, EDGE[how]); ring(8.9, INK); ring(8.5, BACK);
  const image = imageOf(item);
  // Wide or tall, it keeps its shape. Slanted ones reach into the ring a little.
  if (image) { const by = 17 / Math.max(image.width, image.height), w = image.width * by, h = image.height * by; pen.drawImage(image, -w / 2, -h / 2, w, h); }
  if (how !== 'waits') {
    pen.translate(8, 8); ring(5, INK); ring(4.2, '#59b36a');
    pen.strokeStyle = '#ffffff'; pen.lineWidth = 1.7; pen.lineCap = pen.lineJoin = 'round'; pen.stroke(TICK); pen.lineCap = 'butt';
  }
  pen.globalAlpha = 1;
}
