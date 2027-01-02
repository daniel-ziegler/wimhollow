// A weapon as somebody would draw it in ink on a folded map: a brown outline, its dark lines and a thin wash, bent at each fold with the paper (map-paper.ts).
// It is made in the browser from the weapon's own picture, so a new weapon has its map by itself.

/** The paper is 64 wide and high. Its folds are at `FOLDS`, and `lift` says how much higher it lies at each place than at its left edge. */
export const FOLDS = [23, 42] as const;
const RISE = 7, [ONE, TWO] = FOLDS;
export const lift = (x: number) => -RISE * (x < ONE ? (x - 5) / (ONE - 5) : x < TWO ? 1 - (x - ONE) / (TWO - ONE) : (x - TWO) / (59 - TWO));
/** Where the weapon goes on the flat paper. It keeps about 6 to every edge, so nothing ever reaches over it. */
const ROOM = { x: 30.5, y: 36.5, wide: 38, high: 33 };
/** Broad things such as boots and shields are drawn smaller, so that they stay clear of the cross. */
const MOST = 560;
const DOTS = 3, SIZE = 64 * DOTS, INK = [44, 20, 8] as const;
const clamp = (n: number) => Math.min(1, Math.max(0, n));

/** The mean of everything within `r` dots, along both ways. */
function soft(from: Float32Array, r: number) {
  let now = from;
  for (const [step, next] of [[1, SIZE], [SIZE, 1]] as const) {
    const to = new Float32Array(now.length);
    for (let line = 0; line < SIZE; line++) {
      const at = (i: number) => (i < 0 || i >= SIZE ? 0 : now[line * next + i * step]!);
      let sum = 0;
      for (let i = -r; i < r; i++) sum += at(i);
      for (let i = 0; i < SIZE; i++) { sum += at(i + r); to[line * next + i * step] = sum / (2 * r + 1); sum -= at(i - r); }
    }
    now = to;
  }
  return now;
}

/** The smallest box around what can be seen in a picture. */
function boxOf(image: HTMLImageElement) {
  const by = Math.min(1, SIZE / Math.max(image.naturalWidth, image.naturalHeight)), w = Math.ceil(image.naturalWidth * by), h = Math.ceil(image.naturalHeight * by);
  const page = document.createElement('canvas'), pen = page.getContext('2d', { willReadFrequently: true })!;
  page.width = w; page.height = h; pen.drawImage(image, 0, 0, w, h);
  const { data } = pen.getImageData(0, 0, w, h);
  let left = w, top = h, right = 0, bottom = 0, filled = 0;
  for (let n = 0; n < w * h; n++) if (data[n * 4 + 3]! > 24) { filled++; const x = n % w, y = Math.floor(n / w); left = Math.min(left, x); right = Math.max(right, x + 1); top = Math.min(top, y); bottom = Math.max(bottom, y + 1); }
  return right > left ? { x: left / by, y: top / by, w: (right - left) / by, h: (bottom - top) / by, filled: filled / by / by } : { x: 0, y: 0, w: image.naturalWidth, h: image.naturalHeight, filled: 1 };
}

/** The ink of one weapon, as large as the whole paper and clear everywhere else. */
export function inked(image: HTMLImageElement): HTMLCanvasElement {
  const box = boxOf(image), by = Math.min(ROOM.wide / box.w, ROOM.high / box.h, Math.sqrt(MOST / box.filled)) * DOTS, w = box.w * by, h = box.h * by;
  const page = document.createElement('canvas'), pen = page.getContext('2d', { willReadFrequently: true })!;
  page.width = page.height = SIZE; pen.imageSmoothingQuality = 'high';
  pen.drawImage(image, box.x, box.y, box.w, box.h, ROOM.x * DOTS - w / 2, ROOM.y * DOTS - h / 2, w, h);
  const all = SIZE * SIZE, dots = pen.getImageData(0, 0, SIZE, SIZE), { data } = dots, there = new Float32Array(all), dark = new Float32Array(all), seen: number[] = [];
  for (let n = 0; n < all; n++) {
    const a = there[n] = data[n * 4 + 3]! / 255;
    dark[n] = 1 - (data[n * 4]! * 0.3 + data[n * 4 + 1]! * 0.59 + data[n * 4 + 2]! * 0.11) / 255;
    if (a > 0.9) seen.push(dark[n]!);
  }
  // Night black and white weapons both get their whole range from light to dark.
  seen.sort((a, b) => a - b);
  const light = seen[Math.floor(seen.length * 0.08)] ?? 0, deep = Math.max(light + 0.12, seen[Math.floor(seen.length * 0.92)] ?? 1);
  for (let n = 0; n < all; n++) dark[n] = clamp((dark[n]! - light) / (deep - light)) * there[n]!;
  const near = soft(there, 3), around = soft(dark, 5), fine = soft(dark, 1), ink = new Float32Array(all);
  for (let n = 0; n < all; n++) {
    const a = there[n]!, rim = clamp((a - near[n]!) * 5.5), line = clamp((fine[n]! - around[n]! / Math.max(0.3, near[n]!)) * 3.4);
    ink[n] = a * Math.max(rim * 0.96, line * 0.9, 0.1 + fine[n]! * 0.4);
  }
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const n = y * SIZE + x, at = (x + 0.5) / DOTS, from = y - lift(at) * DOTS, row = Math.floor(from), part = from - row;
    const here = row < 0 || row >= SIZE - 1 ? 0 : ink[row * SIZE + x]! * (1 - part) + ink[(row + 1) * SIZE + x]! * part;
    // Rubbed off where the paper is folded, a little uneven everywhere, and darker on the part that lies in the shade.
    const fold = Math.min(Math.abs(at - ONE), Math.abs(at - TWO)), worn = 0.5 + 0.5 * clamp(fold / 1.3), grain = 0.86 + 0.14 * Math.sin(x * 0.9 + Math.sin(y * 0.37) * 3) * Math.sin(y * 1.1 + Math.sin(x * 0.23) * 4);
    data.set(INK, n * 4);
    data[n * 4 + 3] = 255 * clamp(here * worn * grain * (at > ONE && at < TWO ? 1.08 : 1));
  }
  pen.putImageData(dots, 0, 0);
  return page;
}
