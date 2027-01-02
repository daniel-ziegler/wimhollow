// The buttons that lead into a world. While that loads, such a button is the loading bar itself: it fills up and says how far it is, and then it is an ordinary button.
// Nobody is ever stuck at one: if the loading fails or stands still for long, it offers to load the page again.
import './start-button.css';

interface Bar { readonly button: HTMLElement; /** It needn't wait just now. */ readonly free: () => boolean; /** Where the words stand while it loads, or null if it only fills. */ readonly words: HTMLElement | null; said: string }
const bars: Bar[] = [];
type State = 'loads' | 'stuck' | 'ready';
let now: State = 'loads', share = 0.12, seconds = 0;
/** Without any progress for this long it offers to load again. It still goes on, and if it gets further after all, it is the bar again. */
const STUCK_MS = 90_000, FAILED_MS = 6000;
let watch = 0, wrong = false;

const text = () => (now === 'stuck' ? wrong ? 'That didn’t work. Load again' : 'This takes long. Load again?' : `Loading… ${Math.round(share * 100)}%`);
function draw(bar: Bar) {
  const { button, words } = bar, state = bar.free() ? 'ready' : now;
  button.classList.toggle('loads', state === 'loads'); button.classList.toggle('stuck', state === 'stuck');
  button.style.setProperty('--done', String(share)); button.style.setProperty('--over', `${seconds}s`);
  if (state === 'ready') button.removeAttribute('aria-disabled'); else button.setAttribute('aria-disabled', String(state === 'loads'));
  if (words) { const say = state === 'ready' ? bar.said : text(); if (words.textContent !== say) words.textContent = say; }
}
const drawAll = () => { for (const bar of bars) if (bar.button.isConnected || now !== 'ready') draw(bar); };
function waits(ms = STUCK_MS) { clearTimeout(watch); if (now !== 'ready') watch = window.setTimeout(() => { now = 'stuck'; drawAll(); }, ms); }

/** Makes this button one that waits for the world. words: the part of it that says how far the loading is. It says what it said before once all is ready. */
export function waitsForWorld(button: HTMLElement, words: HTMLElement | null, free = () => false) {
  const fill = document.createElement('i');
  fill.className = 'fill'; button.prepend(fill); button.classList.add('goes');
  // Before anything else hears the press, also the one that Enter in a form makes.
  button.addEventListener('click', event => {
    if (now === 'ready' || free()) return;
    event.preventDefault(); event.stopImmediatePropagation();
    if (now === 'stuck') { location.reload(); return; }
    button.classList.remove('nudged'); void button.offsetWidth; button.classList.add('nudged');
  }, true);
  const bar: Bar = { button, free, words, said: words?.textContent ?? '' };
  bars.push(bar); draw(bar);
}
/** What it says once all is ready. */
export function says(words: HTMLElement, said: string) { const bar = bars.find(b => b.words === words); if (!bar) { words.textContent = said; return; } bar.said = said; draw(bar); }

export const world = {
  get ready() { return now === 'ready'; },
  /** The loading is this far, from 0 to 1, and gets there within about this many seconds. */
  comes(to: number, over: number) { if (now === 'ready') return; now = 'loads'; wrong = false; share = to; seconds = over; drawAll(); waits(); },
  /** Something went wrong. Often it goes on all the same, so only what stands still afterwards counts. */
  failed() { wrong = true; waits(FAILED_MS); },
  isReady() { if (now === 'ready') return; now = 'ready'; clearTimeout(watch); for (const { button } of bars) button.classList.add('opens'); drawAll(); },
};
