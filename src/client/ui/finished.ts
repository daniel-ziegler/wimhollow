// The screen at the very end of the alpha: it congratulates, asks for feedback (report.ts) and lets people play on. Whatever ends the story opens it, so it knows nothing of how that went.
import { feedback } from './report';
import './finished.css';

/** Milliseconds that it takes no press, so that a click in the world doesn't close it. */
const STAYS = 1200;

export interface Finished { readonly shown: boolean; open(): void; /** Without a word, as when the world begins again. */ hide(): void }
/** story: the last words of the story, above the rest. closed: once somebody plays on. */
export function finishedScreen(story: readonly string[], closed: () => void): Finished {
  const all = document.createElement('div'), box = document.createElement('div'), title = document.createElement('h2'), asks = document.createElement('p'), ways = document.createElement('div'), tell = document.createElement('button'), on = document.createElement('button');
  all.id = 'finished'; all.hidden = true;
  all.setAttribute('role', 'dialog'); all.setAttribute('aria-modal', 'true'); all.setAttribute('aria-labelledby', 'finished-title');
  title.id = 'finished-title'; title.textContent = 'Congrats, you finished the playtest!';
  tell.type = on.type = 'button'; on.textContent = 'Keep playing'; ways.className = 'ways'; ways.append(tell, on);
  box.append(...story.map(text => { const line = document.createElement('p'); line.textContent = text; return line; }), title, asks, ways);
  all.append(box); document.getElementById('hud')!.append(all);
  let opened = 0;
  const early = () => performance.now() - opened < STAYS;
  const close = () => { if (all.hidden || early()) return; all.hidden = true; on.blur(); closed(); };
  on.addEventListener('click', close);
  tell.addEventListener('click', () => { if (!early()) feedback.open?.(() => { tell.hidden = true; asks.textContent = 'Your feedback is with us. Thank you so much!'; on.focus({ preventScroll: true }); }); });
  // No key reaches the world behind it. The form lies over it and has its own.
  addEventListener('keydown', e => {
    if (all.hidden || feedback.isOpen || e.ctrlKey || e.metaKey || e.altKey || e.key === 'Tab') return;
    e.stopImmediatePropagation();
    if (e.target === tell && /^(Enter|NumpadEnter|Space)$/.test(e.code)) return;
    e.preventDefault();
    if (!e.repeat && /^(Enter|NumpadEnter|Space|Escape|KeyE)$/.test(e.code)) close();
  }, true);
  return {
    get shown() { return !all.hidden; },
    open() {
      if (!all.hidden) return;
      opened = performance.now(); all.hidden = false;
      tell.hidden = !feedback.open; tell.textContent = 'Give feedback';
      asks.textContent = feedback.open ? 'Thank you for playing! What did you like, and what was confusing? It helps us make the game better.' : 'Thank you for playing!';
      window.dispatchEvent(new Event('blur')); // lets go of every key and press
      (feedback.open ? tell : on).focus({ preventScroll: true });
    },
    hide() { all.hidden = true; },
  };
}
