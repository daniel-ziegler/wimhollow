// The loading screen. It is in index.html, so it covers everything from the first moment, and main.ts takes it away once the world is ready and draws smoothly.
import './loading.css';
import { isWaiting, turn } from '../waiting';

/** Lets the browser show what changed before the page goes on. Pictures don't come while the page is out of sight, so it never waits long for one. */
export const breath = () => isWaiting() ? turn() : new Promise<void>(done => {
  const late = setTimeout(done, 60);
  requestAnimationFrame(() => { clearTimeout(late); setTimeout(done); });
});

/** How long each part of opening this page took, in words, such as "Waking the creatures 1.8 s". Only a real device can say that: a cloud session has no graphics chip. */
export const openedIn = (): string => parts.map(([name, from], i) => `${name} ${(((parts[i + 1]?.[1] ?? over) - from) / 1000).toFixed(1)} s`).join(', ');
const parts: [name: string, from: number][] = [['before the first picture', 0]];
let over = 0;

export class Loading {
  private readonly element = document.getElementById('loading')!;
  private readonly bar = this.element.querySelector<HTMLElement>('.bar')!;
  private readonly words = this.element.querySelector('.say')!;
  private share = 0;

  /** What happens next. The bar moves on to `share`, from 0 to 1, over about `seconds`, by itself while the page is busy. */
  async step(text: string, share: number, seconds = 0.4) { this.say(text); this.fill(share, seconds); await breath(); }
  say(text: string) {
    if (this.words.textContent === text) return;
    this.words.textContent = text;
    if (text && !over) parts.push([text.replace(/…$/, ''), performance.now()]);
  }
  /** It never goes back. */
  fill(share: number, seconds = 0.25) {
    if (share <= this.share) return;
    this.share = share;
    const fill = this.bar.querySelector('i')!;
    fill.style.transition = `translate ${seconds}s cubic-bezier(.2, .6, .4, 1)`; fill.style.translate = `${Math.round((share - 1) * 100)}% 0`;
    this.bar.setAttribute('aria-valuenow', String(Math.round(share * 100)));
  }
  /** All is loaded and the next step is yours: the bar and its words go, so that only the first screen is left to look at. */
  rest() { over ||= performance.now(); this.fill(1); this.say(''); this.bar.classList.add('full'); }
  /** Takes it away, at once if something else covers the change. */
  lift(atOnce = false) {
    over ||= performance.now();
    this.element.classList.add('gone');
    setTimeout(() => this.element.remove(), atOnce ? 0 : 600);
  }
}
