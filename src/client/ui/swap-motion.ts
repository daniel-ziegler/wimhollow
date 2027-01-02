// How things change places, in the patchwork, the bag, the bar and a chest alike: both travel once what is held is let go. Only in the patchwork, what makes room also shows its way again and again while something is held over it.
// Each screen says where its things are. What is here only knows the timing and the way between two points, for SVG and for the page.
import { tuned } from '../tune';

/** How a swap looks: while something is held over what it would change places with, and once it is let go. */
export const SWAPS = tuned('ladybird', 'Patchwork: swapping', { wait: 90, shows: 520, rests: 620, lift: 1.1, time: 280, arc: 0.45, bounce: 0.1 }, {
  wait: ['Held this long before the other one moves, in ms', 0, 600], shows: ['How long the other one takes to show its way, in ms', 150, 1500], rests: ['How long it then stays in its new place before it shows it again, in ms', 0, 2000], lift: ['How much what you hold is lifted', 1, 1.4],
  time: ['How long the swap takes, in ms', 60, 1200], arc: ['How round their way is', 0, 1.5], bounce: ['Bounce as they land', 0, 0.4],
});
/** The color of what is in hand and where it goes, and of where it can't. */
export const THREAD = '#d9951f', BAD = '#c9493c';

const calm = matchMedia('(prefers-reduced-motion: reduce)');
/** Whether this can move at all: not for people who asked their computer for less movement. */
export const moves = (e: Element) => !calm.matches && typeof e.animate === 'function';
export type Way = readonly [x: number, y: number];
const FADES = 160, whole = () => SWAPS.shows + SWAPS.rests + FADES * 2;
export const smooth = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2);
/** How much of its way something has gone on the picture right now, if it has shown it since then. */
export function goneSince(since: number | undefined): number {
  const t = since !== undefined && !calm.matches ? performance.now() - since - SWAPS.wait : 0;
  return t <= 0 ? 0 : t % whole() > SWAPS.shows + SWAPS.rests + FADES ? 0 : smooth(Math.min(1, t % whole() / SWAPS.shows));
}
/** Shows the way again and again: there, a rest, and from the beginning. at: how it looks after this part of the way. end: how much of it is left to see there. since: when it began, so that it goes on smoothly when the page is drawn again. */
export function showsAgain(e: Element, at: (part: number, opacity: number) => Keyframe, end: number, since: number) {
  const long = whole(), begun = document.timeline.currentTime, rests = (SWAPS.shows + SWAPS.rests) / long;
  const goes = Array.from({ length: 13 }, (_, n): Keyframe => ({ ...at(smooth(n / 12), 1 - (1 - end) * n / 12), offset: n / 12 * SWAPS.shows / long }));
  const play = e.animate([...goes, { ...at(1, end), offset: rests }, { ...at(1, 0), offset: rests + FADES / long }, { ...at(0, 0), offset: rests + FADES / long }, at(0, 1)], { duration: long, iterations: Infinity });
  if (begun !== null) play.startTime = Number(begun) - (performance.now() - since) + SWAPS.wait;
}
/** Along an arc, a little larger on the way, then down with a small bounce. most: how far counts for how round the way is. away: it gets smaller and is gone at the end. */
export function travels(e: Element, [ax, ay]: Way, [bx, by]: Way, { most, spin = 0, away = false }: { most: number; spin?: number; away?: boolean }): Animation {
  const far = Math.hypot(bx - ax, by - ay) || 1, high = Math.min(far, most) * SWAPS.arc, nx = -(by - ay) / far * high, ny = (bx - ax) / far * high;
  const steps = Array.from({ length: 13 }, (_, i): Keyframe => {
    const t = i / 12, go = Math.min(1, t / 0.72), e = smooth(go), up = Math.sin(Math.PI * e), lands = t <= 0.72 ? 0 : Math.sin((t - 0.72) / 0.28 * Math.PI * 2) * (1 - (t - 0.72) / 0.28);
    const size = away ? 1 - 0.6 * e : 1 + (SWAPS.lift - 1) * (1 - e) + up * 0.12 - lands * SWAPS.bounce;
    return { transform: `translate(${ax + (bx - ax) * e + nx * up}px, ${ay + (by - ay) * e + ny * up}px) rotate(${spin * (1 - e)}deg) scale(${size})`, opacity: away ? 1 - e ** 3 : 1 };
  });
  return e.animate(steps, { duration: SWAPS.time });
}
