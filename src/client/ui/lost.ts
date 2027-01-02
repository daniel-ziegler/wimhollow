// The browser can take the graphics chip away from the page at any time, such as when its driver starts over. Then the world is a blank sheet.
// Usually it comes back within seconds and Three.js puts everything back on it. But Chrome refuses 3D for two minutes to a page that lost it twice
// in that time, and never tries again by itself. So this asks now and then, and loads the page again once 3D is there.
import './lost.css';
import { lastDrops } from '../drops';
import { lastFreezes } from '../freezes';
import { liftPicture, reloadAndReturn } from '../still';
import { STRONG } from '../speed';
import { lastDark } from '../view/dark';
import { drawSimpler } from '../quality';
import { copyButton } from './speed';

const TIMES = 'picture-lost';
/** After a real loss Chrome tries once a second. Until this is over, that is enough. */
const PATIENCE_MS = 6000, ASK_MS = 5000;
/** With this many losses within this time, loading the page again by itself might only bring the next one. */
const OFTEN = 4, WITHIN_MS = 15 * 60_000;
/** Browsers also take the picture away while a page is out of sight or a computer wakes up. So soon after it is back, in milliseconds, that says nothing about the game. */
const WOKE_MS = 3000;

const NOTE = 'picture-lost-note', LAST = 40, KEPT = 4, NEVER = 'The page got no 3D from the start';
/** The last losses in this browser, oldest first, each in lines. Before 2 January 2027 it kept the lines of one. */
function losses(): string[][] {
  try {
    const kept = JSON.parse(localStorage.getItem(NOTE) ?? '[]') as string[] | string[][];
    return typeof kept[0] === 'string' ? [kept as string[]] : kept as string[][];
  } catch { return []; }
}
function keep(all: string[][]) { try { localStorage.setItem(NOTE, JSON.stringify(all.slice(-KEPT))); } catch { /* private browsing */ } }
/** What was going on when the picture was lost in this browser, also before the page loaded again. For the report of F2. */
export const lastLoss = (): string[] => { const all = losses(); return all.length ? ['Lost pictures, newest last:', ...all.flat()] : []; };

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
  tell: () => string[] = () => ['While loading', `Browser: ${navigator.userAgent}`, `Version: ${__BUILD__}`];
  /** The picture went, and is back without loading the page again. */
  went: () => void = () => {}; back: () => void = () => {};
  /** Why the browser gave no 3D, in its own words. */
  private refused = '';
  private readonly gaps: number[] = [];
  private seenSince = 0;
  private lostAt = 0;
  private drawnAt = 0;

  /** Call for each picture. gap: milliseconds since the one before. Slow ones just before a loss mean that the chip hung. */
  drew(gap: number) { this.drawnAt = performance.now(); this.gaps.push(Math.round(gap)); if (this.gaps.length > LAST) this.gaps.shift(); }
  private note(what: string, says: string) {
    const at = performance.now(), all = losses();
    // A page that got no 3D loads itself again until there is some. Those in between say nothing new, and would push out the loss that it began with.
    if (what === NEVER && all.at(-1)?.[0]?.startsWith(NEVER)) all.pop();
    keep([...all, [`${what}, at ${new Date().toISOString()}, ${Math.round(at / 1000)} seconds after it opened and ${Math.round((at - this.seenSince) / 1000)} after it last came into view${document.hidden ? ', while hidden' : ''}`,
      ...(this.gaps.length ? [`Milliseconds between the last pictures: ${this.gaps.join(' ')}, then ${Math.round(at - this.drawnAt)} until the loss`] : []), ...(says ? [`The browser says: ${says}`] : []), ...this.tell()]]);
  }

  /** alone: nothing is saved, so the page never loads itself again. */
  constructor(canvas: HTMLCanvasElement, private readonly alone: boolean) {
    document.addEventListener('visibilitychange', () => { this.seenSince = performance.now(); });
    canvas.addEventListener('webglcontextcreationerror', event => { this.refused = (event as WebGLContextEvent).statusMessage; });
    canvas.addEventListener('webglcontextlost', event => {
      this.lostAt = performance.now(); this.note('The picture was lost', (event as WebGLContextEvent).statusMessage);
      if (!document.hidden && (this.seenSince === 0 || this.lostAt - this.seenSince > WOKE_MS)) drawSimpler();
      const many = often();
      this.went();
      this.card('One moment…', 'The picture went away. Bringing it back…');
      clearTimeout(this.timer);
      this.timer = window.setTimeout(() => this.explain(many), PATIENCE_MS);
    });
    canvas.addEventListener('webglcontextrestored', () => {
      const all = losses(); all.at(-1)?.push(`It came back after ${((performance.now() - this.lostAt) / 1000).toFixed(1)} seconds`); keep(all);
      clearTimeout(this.timer);
      // The first picture takes long, because the chip gets everything anew.
      requestAnimationFrame(() => requestAnimationFrame(() => { if (!canvas.getContext('webgl2')?.isContextLost()) { this.hide(); this.back(); window.dispatchEvent(new Event(BACK)); } }));
    });
  }

  get shown() { return this.element !== null; }

  /** The page got no 3D to begin with. */
  show() { this.lostAt = performance.now(); this.note(NEVER, this.refused); this.explain(often()); }

  private explain(many: boolean) {
    const waits = !this.alone && !many;
    this.card('The picture is gone', `Your browser stopped drawing in 3D, because the graphics of this device gave up for a moment. ${waits ? 'The game tries again by itself and comes back as soon as it can, usually within two minutes.' : 'Wait two minutes, then try again.'}`,
      `It’s quicker to close your browser completely, with all its windows, and open it again. ${this.alone ? 'This practice world starts over then.' : 'Your things and your place are saved, and no enemy can reach you meanwhile.'}`);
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
      box.append(again, copyButton('Copy a report for Claude', () => [...lastLoss(), ...lastDrops(), ...lastFreezes(), ...lastDark()].join('\n')));
    }
    cover.append(box); document.body.append(cover);
  }
  private hide() { this.element?.remove(); this.element = null; }
}
