// The browser can take the graphics chip away from the page at any time, such as when its driver starts over. Then the world is a blank sheet.
// Usually it comes back within seconds and Three.js puts everything back on it. But Chrome refuses 3D for two minutes to a page that lost it twice
// in that time, and never tries again by itself. So this asks now and then, and loads the page again once 3D is there.
import './lost.css';
import { liftPicture, reloadAndReturn } from '../still';

const TIMES = 'picture-lost';
/** After a real loss Chrome tries once a second. Until this is over, that is enough. */
const PATIENCE_MS = 6000, ASK_MS = 5000;
/** With this many losses within this time, loading the page again by itself might only bring the next one. */
const OFTEN = 4, WITHIN_MS = 15 * 60_000;

/** Whether the browser gives a page 3D right now. */
export function canDraw() {
  const gl = document.createElement('canvas').getContext('webgl2');
  gl?.getExtension('WEBGL_lose_context')?.loseContext(); // Browsers only allow a few at once.
  return gl !== null;
}

/** Notes one more loss, and says whether there were many lately. */
function often() {
  try {
    const now = Date.now(), times = (JSON.parse(sessionStorage.getItem(TIMES) ?? '[]') as number[]).filter(t => now - t < WITHIN_MS);
    times.push(now); sessionStorage.setItem(TIMES, JSON.stringify(times));
    return times.length >= OFTEN;
  } catch { return true; }
}

export class Lost {
  private element: HTMLElement | null = null;
  private timer = 0;

  /** alone: nothing is saved, so the page never loads itself again. */
  constructor(canvas: HTMLCanvasElement, private readonly alone: boolean) {
    canvas.addEventListener('webglcontextlost', () => {
      const many = often();
      this.card('One moment…', 'The picture went away. Bringing it back…');
      clearTimeout(this.timer);
      this.timer = window.setTimeout(() => this.explain(many), PATIENCE_MS);
    });
    canvas.addEventListener('webglcontextrestored', () => {
      clearTimeout(this.timer);
      // The first picture takes long, because the chip gets everything anew.
      requestAnimationFrame(() => requestAnimationFrame(() => { if (!canvas.getContext('webgl2')?.isContextLost()) this.hide(); }));
    });
  }

  get shown() { return this.element !== null; }

  /** The page got no 3D to begin with. */
  show() { this.explain(often()); }

  private explain(many: boolean) {
    const waits = !this.alone && !many;
    this.card('The picture is gone', `Your browser has stopped drawing in 3D. ${waits ? 'The game comes back by itself as soon as it can, usually within two minutes.' : 'Wait two minutes, then try again.'}`,
      `If that doesn’t help, close all windows of your browser and open it again, or restart your device. ${this.alone ? 'This practice world starts over then.' : 'Your things are saved.'}`);
    if (waits) this.ask();
  }

  private ask() {
    this.timer = window.setTimeout(() => {
      if (document.hidden || !canDraw()) { this.ask(); return; }
      // It may be coming back right now, without loading the page again.
      this.timer = window.setTimeout(reloadAndReturn, 2500);
    }, ASK_MS);
  }

  private card(title: string, ...lines: string[]) {
    liftPicture();
    this.element?.remove();
    const cover = this.element = document.createElement('div'), box = document.createElement('section'), head = document.createElement('h2');
    cover.id = 'lost'; box.setAttribute('role', 'alert'); head.textContent = title;
    box.append(head, ...lines.map(line => { const p = document.createElement('p'); p.textContent = line; return p; }));
    if (lines.length > 1) {
      const again = document.createElement('button');
      again.type = 'button'; again.textContent = 'Try again now'; again.addEventListener('click', reloadAndReturn);
      box.append(again);
    }
    cover.append(box); document.body.append(cover);
  }
  private hide() { this.element?.remove(); this.element = null; }
}
