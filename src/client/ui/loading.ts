// The loading screen. It is in index.html, so it covers everything from the first moment, and main.ts takes it away once the world is ready and draws smoothly.
import './loading.css';
import { calm } from '../calm';
import { isWaiting, turn } from '../waiting';
import { world } from './start-button';

/** Lets the browser show what changed before the page goes on. Pictures don't come while the page is out of sight, so it never waits long for one. */
export const breath = () => isWaiting() ? turn() : new Promise<void>(done => {
  const late = setTimeout(done, 60);
  requestAnimationFrame(() => { clearTimeout(late); setTimeout(done); });
});

/** How long each part of opening this page took, in words, such as "Waking the creatures 1.8 s". Only a real device can say that: a cloud session has no graphics chip. */
export const openedIn = (): string => parts.map(([name, from], i) => `${name} ${(((parts[i + 1]?.[1] ?? over) - from) / 1000).toFixed(1)} s`).join(', ');
const parts: [name: string, from: number][] = [['before the first picture', 0]];
let over = 0;

/** When each share of the work is done, in milliseconds since the page opened: how it went here the last time, or about how it goes, so that the bar moves evenly and its number is true. */
type Times = [share: number, at: number][];
const KEPT = 'opening-times', USUAL: Times = [[0, 600], [0.3, 5800], [0.55, 8200], [0.65, 9400], [0.85, 11_400], [0.9, 11_800], [0.94, 14_500], [0.96, 16_000], [0.97, 16_600], [0.99, 18_800], [1, 19_000]], FIRST = 0.12;
const times: Times = (() => {
  try { const had: unknown = JSON.parse(localStorage.getItem(KEPT) ?? 'null'); if (Array.isArray(had) && had.length > 3 && had.every((p, i) => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]) && (!i || (p[0] > had[i - 1][0] && p[1] >= had[i - 1][1]))) && had.at(-1)[0] === 1) return had as Times; } catch { /* private browsing */ }
  return USUAL;
})();
function timeAt(share: number): number {
  const next = times.findIndex(p => p[0] >= share);
  if (next <= 0) return next ? times.at(-1)![1] : times[0]![1];
  const [a, from] = times[next - 1]!, [b, to] = times[next]!;
  return from + (to - from) * (share - a) / (b - a);
}

export class Loading {
  private readonly element = document.getElementById('loading')!;
  private readonly bar = this.element.querySelector<HTMLElement>('.bar')!;
  private readonly words = this.element.querySelector('.say')!;
  private share = 0;
  private readonly went: Times = [[0, performance.now()]];

  /** What happens next. The bar moves on to `share`, from 0 to 1, over about `seconds`, by itself while the page is busy. */
  async step(text: string, share: number, seconds = 0.4) { this.say(text); this.fill(share, seconds); await breath(); await calm(); }
  say(text: string) {
    if (this.words.textContent === text) return;
    this.words.textContent = text;
    // All is loaded, and somebody waits for a world: a light runs along the bar, because nobody knows how long that takes.
    this.bar.classList.toggle('walks', this.share === 1 && text.endsWith('…'));
    if (text && !over) parts.push([text.replace(/…$/, ''), performance.now()]);
  }
  /** It never goes back. */
  fill(share: number, seconds = 0.25) {
    if (share <= this.share) return;
    // What was asked for last is done now.
    const now = performance.now(), from = this.share;
    if (from > this.went.at(-1)![0] + 0.015) this.went.push([from, now]);
    this.share = share;
    const begun = times[0]![1], shown = FIRST + (1 - FIRST) * (timeAt(share) - begun) / Math.max(1, times.at(-1)![1] - begun), takes = share === 1 ? 0.25 : Math.max(seconds / 4, (timeAt(share) - timeAt(from)) / 1000 * 1.15);
    const fill = this.bar.querySelector('i')!;
    fill.style.transition = `translate ${takes}s cubic-bezier(.3, .5, .6, 1)`; fill.style.translate = `${((shown - 1) * 100).toFixed(1)}% 0`;
    this.bar.setAttribute('aria-valuenow', String(Math.round(shown * 100)));
    world.comes(shown, takes);
  }
  /** All is loaded and the next step is yours: the bar and its words go, so that only the first screen is left to look at. */
  rest() { this.ends(); this.fill(1); this.say(''); this.bar.classList.add('full'); }
  /** All is made. The next visit's bar goes by how long it took here. */
  private ends() {
    world.isReady();
    if (over) return;
    over = performance.now();
    if (this.went.length > 3 && !document.hidden) try { localStorage.setItem(KEPT, JSON.stringify([...this.went.filter(p => p[0] < 0.995), [1, over]].map(([share, at]) => [share, Math.round(at!)]))); } catch { /* private browsing */ }
  }
  /** Takes it away, at once if something else covers the change. */
  lift(atOnce = false) {
    this.ends();
    this.element.classList.add('gone');
    setTimeout(() => this.element.remove(), atOnce ? 0 : 600);
  }
}
