// The letters of the numbers over enemies. Each source has its own, so that nothing has to stand beside a number to say what did it: a burn's digits burn, shadow drips, a bolt has split them, a patch is stitched.
// They are told apart by their shape too, never by color alone. Each number is drawn once and kept, because ticks come in swarms.
import type { Source } from '../../../rules/features/sources';
import { CREAM, GOLD } from './damage-colors';

export type Letters = Source | 'strong' | /** Health that somebody gets, not harm of the element Life. */ 'heal';
/** One number, with a few pictures side by side for those that move. In points, where a letter is EM high. */
export interface Drawn { sheet: HTMLCanvasElement; wide: number; high: number; frames: number; /** Draws one of its pictures, if it isn't there yet. Only the first is drawn at once, because each takes a slow computer about 10 milliseconds. Call it before you use another. */ make(frame: number): void }
export const EM = 72;
const PAD = 30, FRAMES = 3, KEPT = 400, FONT = `400 ${EM}px Fredoka, Nunito, sans-serif`;
/** So much wider than the font's own is every line of a digit: about half a step towards the next bolder cut, 500. */
const BOLDER = 0.022;
/** From the bottom up, in flat steps with a wavy edge between them. */
const FILLS: Readonly<Record<Letters, readonly string[]>> = {
  swing: [CREAM], strong: [GOLD, '#ffe48c'], ability: ['#ffb52e', '#fff0b0'], heal: ['#a0ec76', '#e4fcc6'],
  fire: ['#ffe08c', '#ffb355', '#f9874a'], lightning: ['#8feaff', '#e6fbff'], shadow: ['#7c3fc4', '#c77dff'], radiance: ['#ffe680', '#fffbe0'], life: ['#7ccf5a', '#cdf3a0'], wind: ['#a9ecd8', '#effff8'],
  patch: ['#ff9fc6'], simmer: ['#d63a63', '#ff7f97'], food: ['#e2ad78', '#f6d5ab'],
};
/** The line around them is thin, and a deep shade of their own color instead of ink, so that they sit in the painted world and don't shout. Still dark enough to read them on snow. */
const LINE = 0.12, FOOT = 0.03, INKS: Readonly<Record<Letters, string>> = {
  swing: '#4a3326', strong: '#5a3413', ability: '#5f3310', heal: '#1f4a2a', fire: '#5e2414', lightning: '#1f4060', shadow: '#2e1650', radiance: '#5c4212', life: '#24451f', wind: '#1f4a46', patch: '#5e2142', simmer: '#56122c', food: '#4c2f1a',
};
/** What was hard to notice beside the golden ones is brighter since round 12: your usual blows are white and not cream, and shadow, patches and the pot have lighter colors. `even` off brings back those before, to compare. */
export const BRIGHT = { even: true };
const FILLS_NOW: Partial<typeof FILLS> = { swing: ['#fffdf4'], shadow: ['#a45cf2', '#e3b8ff'], patch: ['#ffb3d2'], simmer: ['#f0557f', '#ffa0b2'] }, INKS_NOW: Partial<typeof INKS> = { swing: '#35241c', shadow: '#2a1150' };
const fillsOf = (as: Letters) => (BRIGHT.even ? FILLS_NOW[as] : undefined) ?? FILLS[as], inkOf = (as: Letters) => (BRIGHT.even ? INKS_NOW[as] : undefined) ?? INKS[as];
const kept = new Map<string, Drawn>();
let ready = false;
void document.fonts?.load(FONT, '0123456789').then(() => { ready = true; kept.clear(); }, () => { ready = true; });

const canvas = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; };
/** The highest and the lowest point of the letters above each x, or -1 where there is none. */
function edges(ink: CanvasRenderingContext2D, w: number, h: number) {
  const { data } = ink.getImageData(0, 0, w, h), top = new Int16Array(w).fill(-1), low = new Int16Array(w).fill(-1);
  for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) if (data[(y * w + x) * 4 + 3]! > 128) { if (top[x]! < 0) top[x] = y; low[x] = y; }
  return { top, low };
}

/** The line of ink is the shape itself, drawn so many times around where it stands. These are most of the work of a number, so there are no more than anyone can see. */
const AROUND = 8;
/** What something grows out of, in all directions. */
const GROWS: ReadonlySet<Letters> = new Set<Letters>(['fire', 'shadow', 'simmer', 'life', 'radiance']);
/** The part of the picture that the letters are in. Nothing else has to be drawn so often. */
function boxOf(top: Int16Array, low: Int16Array, as: Letters, w: number, h: number) {
  const from = top.findIndex(y => y >= 0), to = top.findLastIndex(y => y >= 0), x = Math.max(0, from - 3), y = Math.max(0, top.reduce((a, b) => b >= 0 ? Math.min(a, b) : a, h) - 3);
  return GROWS.has(as) || from < 0 ? { x: 0, y: 0, w, h } : { x, y, w: Math.min(w, to + 4) - x, h: Math.min(h, low.reduce((a, b) => Math.max(a, b), 0) + 4) - y };
}

/** Whether the font is there. What is drawn before is drawn again. */
export const lettersReady = () => ready;
export function lettersFor(text: string, as: Letters): Drawn {
  const key = `${BRIGHT.even} ${as} ${text}`, had = kept.get(key);
  if (had) return had;
  if (kept.size > KEPT) kept.clear();
  const drawn = draw(text, as);
  if (ready) kept.set(key, drawn);
  return drawn;
}

function draw(text: string, as: Letters): Drawn {
  const measure = canvas(1, 1).getContext('2d')!; measure.font = FONT;
  const long = measure.measureText(text).width, w = Math.ceil(long + PAD * 2), h = Math.ceil(EM * 0.78 + PAD * 2), base = h - PAD, frames = as === 'fire' || as === 'shadow' || as === 'simmer' ? FRAMES : 1;
  const sheet = canvas(w * frames, h), to = sheet.getContext('2d')!;
  const lean = as === 'ability' ? -0.2 : as === 'wind' ? -0.14 : 0;
  // The bare letters, then whatever grows out of them.
  const letters = canvas(w, h), l = letters.getContext('2d', { willReadFrequently: true })!;
  l.font = FONT; l.fillStyle = '#fff'; l.lineJoin = 'round';
  l.setTransform(1, 0, lean, 1, -lean * base, 0); l.fillText(text, PAD, base); l.strokeStyle = '#fff'; l.lineWidth = EM * BOLDER; l.strokeText(text, PAD, base); l.setTransform(1, 0, 0, 1, 0, 0);
  if (as === 'food') { l.globalCompositeOperation = 'destination-out'; for (const [dx, dy, r] of [[-0.02, -0.66, 0.15], [-0.17, -0.74, 0.1], [0.06, -0.5, 0.1]] as const) { l.beginPath(); l.arc(PAD + long + dx * EM, base + dy * EM, r * EM, 0, 7); l.fill(); } l.globalCompositeOperation = 'source-over'; }
  const { top, low } = edges(l, w, h), box = boxOf(top, low, as, w, h), digits = [...text].map((_, i) => PAD + long * (i + 0.5) / text.length), one = long / text.length;

  const there = new Set<number>(), make = (f: number) => {
    if (there.has(f)) return;
    there.add(f);
    const grown = canvas(w, h), g = grown.getContext('2d')!, turn = f / frames * Math.PI * 2;
    g.fillStyle = g.strokeStyle = '#fff'; g.lineCap = g.lineJoin = 'round';
    g.drawImage(letters, 0, 0);
    if (as === 'fire') digits.forEach((mid, i) => [-0.2, 0.14].forEach((off, n) => {
      const x = Math.round(mid + off * one), y = top[x] ?? -1;
      if (y < 0) return;
      const wide = EM * (n === 1 ? 0.1 : 0.08), tall = EM * ((n === 1 ? 0.17 : 0.1) + 0.03 * Math.sin(turn + n * 2.1 + i * 1.3)), sway = EM * 0.045 * Math.sin(turn * 1 + n + i * 2);
      g.beginPath(); g.moveTo(x - wide, y + 9); g.quadraticCurveTo(x - wide, y - tall * 0.4, x + sway, y - tall); g.quadraticCurveTo(x + wide * 0.7, y - tall * 0.35, x + wide, y + 9); g.fill();
    }));
    if (as === 'shadow') digits.forEach((mid, i) => [-0.2, 0.22].forEach((off, n) => {
      const x = Math.round(mid + off * one), y = low[x] ?? -1;
      if (y < 0) return;
      const long = EM * (0.1 + 0.04 * Math.sin(turn + n * 2.6 + i * 1.7));
      g.lineWidth = EM * 0.08; g.beginPath(); g.moveTo(x, y - 6); g.lineTo(x, y + long); g.stroke(); g.beginPath(); g.arc(x, y + long, EM * 0.052, 0, 7); g.fill();
    }));
    // Bubbles rise off its last digit, one after the other and smaller each time. One on each side of a digit would look like ears.
    if (as === 'simmer') { const x = digits.at(-1)! + one * 0.2, y = Math.max(0, top[Math.round(x)] ?? PAD); [[0.02, 0.05, 0.085], [0.13, 0.17, 0.06], [0.06, 0.29, 0.04]].forEach(([dx, up, r], n) => { g.beginPath(); g.arc(x + EM * dx! + EM * 0.02 * Math.sin(turn + n * 2.3), y - EM * up!, EM * r!, 0, 7); g.fill(); }); }
    if (as === 'life') { const x = digits.at(-1)! + one * 0.1, y = Math.max(0, top[Math.round(x)] ?? PAD); for (const side of [-1, 1]) { g.beginPath(); g.moveTo(x, y + 5); g.quadraticCurveTo(x + side * EM * 0.06, y - EM * 0.24, x + side * EM * 0.27, y - EM * 0.24); g.quadraticCurveTo(x + side * EM * 0.25, y - EM * 0.02, x, y + 5); g.fill(); } }
    if (as === 'radiance') { const cx = w / 2, cy = base - EM * 0.36, rx = long / 2 + EM * 0.1, ry = EM * 0.5; g.lineWidth = EM * 0.075; for (const a of [-2.3, -1.57, -0.84]) { const c = Math.cos(a), s = Math.sin(a); g.beginPath(); g.moveTo(cx + c * rx, cy + s * ry); g.lineTo(cx + c * (rx + EM * 0.09), cy + s * (ry + EM * 0.09)); g.stroke(); } }
    if (as === 'wind') { g.globalCompositeOperation = 'destination-out'; g.lineWidth = EM * 0.045; for (const [y, from, till] of [[0.5, -0.1, 0.62], [0.24, 0.3, 1.1]] as const) { g.beginPath(); g.moveTo(PAD + from * long, base - y * EM); g.lineTo(PAD + till * long, base - y * EM); g.stroke(); } }
    // Its colors, one flat step over the other.
    const paint = canvas(w, h), p = paint.getContext('2d')!, fills = fillsOf(as), from = base + EM * 0.08, step = EM * 0.86 / fills.length;
    p.drawImage(grown, 0, 0); p.globalCompositeOperation = 'source-in'; p.fillStyle = fills[0]!; p.fillRect(0, 0, w, h); p.globalCompositeOperation = 'source-atop';
    fills.slice(1).forEach((fill, i) => {
      const y = from - step * (i + 1), wave = as === 'fire' ? EM * 0.09 : as === 'shadow' || as === 'simmer' ? EM * 0.05 : 0;
      p.fillStyle = fill; p.beginPath(); p.moveTo(0, 0);
      for (let x = 0; x <= w; x += 3) p.lineTo(x, y + wave * Math.sin(x / EM * 11 + turn + i * 2));
      p.lineTo(w, 0); p.fill();
    });
    // The seam of a patch, close to its edge.
    if (as === 'patch') { p.font = FONT; p.strokeStyle = BRIGHT.even ? '#e07bab' : '#8f2f5f'; p.lineWidth = EM * 0.035; p.setLineDash([EM * 0.085, EM * 0.07]); p.lineCap = 'butt'; const small = 0.86; for (const [i, c] of [...text].entries()) { p.save(); p.translate(PAD + p.measureText(text.slice(0, i)).width + p.measureText(c).width / 2, base - EM * 0.35); p.scale(small, small); p.strokeText(c, -p.measureText(c).width / 2, EM * 0.35); p.restore(); } }

    const whole = canvas(w, h), o = whole.getContext('2d')!, line = EM * LINE / 2;
    // A line of ink around all of it, a little thicker below: the shape itself in that color, moved around in a circle.
    const ink = canvas(w, h), k = ink.getContext('2d')!; k.drawImage(grown, 0, 0); k.globalCompositeOperation = 'source-in'; k.fillStyle = inkOf(as); k.fillRect(0, 0, w, h);
    const { x: bx, y: by, w: bw, h: bh } = box, put = (x: number, y: number) => o.drawImage(ink, bx, by, bw, bh, bx + x, by + y, bw, bh);
    for (let a = 0; a < AROUND; a++) put(Math.cos(a / AROUND * Math.PI * 2) * line, Math.sin(a / AROUND * Math.PI * 2) * line);
    for (let a = 1; a < AROUND / 2; a++) put(Math.cos(a / AROUND * Math.PI * 2) * line, Math.sin(a / AROUND * Math.PI * 2) * line + EM * FOOT);
    o.drawImage(paint, 0, 0);
    if (as === 'lightning') {
      // A jagged line runs through it, and what is above has slipped to the side.
      const jag = (c: CanvasRenderingContext2D, dx = 0) => { const n = 3 * text.length; for (let i = 0; i <= n; i++) c.lineTo(dx + PAD * 0.4 + (w - PAD * 0.8) * i / n, base - EM * (0.36 + (i % 2 ? 0.11 : -0.11) - 0.03 * (i - n / 2) / n)); }, slip = EM * 0.09;
      const x = w * f;
      to.save(); to.beginPath(); jag(to, x); to.lineTo(x + w, h); to.lineTo(x, h); to.clip(); to.drawImage(whole, x - slip / 2, EM * 0.02); to.restore();
      to.save(); to.beginPath(); jag(to, x); to.lineTo(x + w, 0); to.lineTo(x, 0); to.clip(); to.drawImage(whole, x + slip / 2, -EM * 0.03); to.restore();
    } else to.drawImage(whole, w * f, 0);
  };
  make(0);
  return { sheet, wide: w, high: h, frames, make };
}
