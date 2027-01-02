// The browser can take the graphics chip away from the page at any time, such as when its driver starts over. Then the world is a blank sheet.
// Usually it comes back within seconds and Three.js puts everything back on it. But Chrome refuses 3D for two minutes to a page that lost it twice
// in that time, and never tries again by itself. So this asks now and then, and loads the page again once 3D is there.
import './lost.css';
import { liftPicture, reloadAndReturn } from '../still';
import { STRONG } from '../speed';
import { copyButton } from './speed';

const TIMES = 'picture-lost';
/** After a real loss Chrome tries once a second. Until this is over, that is enough. */
const PATIENCE_MS = 6000, ASK_MS = 5000;
/** With this many losses within this time, loading the page again by itself might only bring the next one. */
const OFTEN = 4, WITHIN_MS = 15 * 60_000;

const NOTE = 'picture-lost-note', LAST = 40;
/** What was going on when the picture was last lost in this browser, also before the page loaded again. For the report of F2. */
export function lastLoss(): string[] { try { return JSON.parse(localStorage.getItem(NOTE) ?? '[]') as string[]; } catch { return []; } }

const BACK = 'picture-back';
/** Calls this each time the world is drawn again after a loss. For canvases that aren't painted anew for each picture. */
export const onPictureBack = (call: () => void) => window.addEventListener(BACK, call);

/** Whether the browser gives a page 3D right now. */
export function canDraw() {
  const gl = document.createElement('canvas').getContext('webgl2', STRONG);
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
  /** Says what is being drawn, for the note. */
  tell: () => string[] = () => ['While loading'];
  private readonly gaps: number[] = [];
  private seenSince = 0;
  private lostAt = 0;
  private drawnAt = 0;

  /** Call for each picture. gap: milliseconds since the one before. Slow ones just before a loss mean that the chip hung. */
  drew(gap: number) { this.drawnAt = performance.now(); this.gaps.push(Math.round(gap)); if (this.gaps.length > LAST) this.gaps.shift(); }
  private note(says: string) {
    const at = performance.now(), lines = [`The picture was lost at ${new Date().toISOString()}, ${Math.round(at / 1000)} seconds after the page opened and ${Math.round((at - this.seenSince) / 1000)} after it last came into view${document.hidden ? ', while hidden' : ''}`,
      `Milliseconds between the last pictures: ${this.gaps.join(' ') || 'none yet'}, then ${Math.round(at - this.drawnAt)} until the loss`, ...(says ? [`The browser says: ${says}`] : []), ...this.tell()];
    this.keep(lines);
  }
  private keep(lines: string[]) { try { localStorage.setItem(NOTE, JSON.stringify(lines)); } catch { /* private browsing */ } }

  /** alone: nothing is saved, so the page never loads itself again. */
  constructor(canvas: HTMLCanvasElement, private readonly alone: boolean) {
    document.addEventListener('visibilitychange', () => { this.seenSince = performance.now(); });
    canvas.addEventListener('webglcontextlost', event => {
      this.lostAt = performance.now(); this.note((event as WebGLContextEvent).statusMessage);
      const many = often();
      this.card('One moment…', 'The picture went away. Bringing it back…');
      clearTimeout(this.timer);
      this.timer = window.setTimeout(() => this.explain(many), PATIENCE_MS);
    });
    canvas.addEventListener('webglcontextrestored', () => {
      this.keep([...lastLoss(), `It came back after ${((performance.now() - this.lostAt) / 1000).toFixed(1)} seconds`]);
      clearTimeout(this.timer);
      // The first picture takes long, because the chip gets everything anew.
      requestAnimationFrame(() => requestAnimationFrame(() => { if (!canvas.getContext('webgl2')?.isContextLost()) { this.hide(); window.dispatchEvent(new Event(BACK)); } }));
    });
  }

  get shown() { return this.element !== null; }

  /** The page got no 3D to begin with. */
  show() { this.lostAt = performance.now(); this.note('no 3D from the start'); this.explain(often()); }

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
      box.append(again, copyButton('Copy a report for Claude', () => lastLoss().join('\n')));
    }
    cover.append(box); document.body.append(cover);
  }
  private hide() { this.element?.remove(); this.element = null; }
}
