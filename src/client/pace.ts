// Slow motion on the pages for trying things, and the pause behind the menu wherever you play alone: the whole page goes by this clock, the rules too, so what you see is exactly what happens at full speed.
// It has to come before everything that reads the time, so main.ts takes it in first. Buttons and keys are in ui/features/slow.ts.
import { LAB } from './keys';
import { TEST, TRY } from './address';

/** Whether this page can go slower. */
export const PACED = TEST !== null && (TRY.includes('show=feel') || TRY.includes('show=craft'));
const clock = performance.now.bind(performance), day = Date.now.bind(Date);
/** The day's real time, for what is kept longer than this page. */
export const realTime = day;
/** Never quite nothing: many things are divided by how long a picture took. */
const PAUSED = 1e-4, PICTURE_MS = 1000 / 60;
let speed = 1, paused = false, halted = false, real = clock(), shown = real;
const pace = () => (paused || halted ? PAUSED : speed);
function now() { const at = clock(); shown += (at - real) * pace(); real = at; return shown; }
let ours = false;
/** From here on the page goes by this clock. It goes on from the moment that it is, so nothing notices. */
function takeOver() {
  if (ours) return;
  ours = true; real = shown = clock();
  const ahead = day() - real, frame = requestAnimationFrame.bind(window);
  performance.now = now; Date.now = () => Math.round(now() + ahead);
  // What moves by itself is told the time by the browser, which would be ahead after a pause.
  window.requestAnimationFrame = then => frame(() => then(performance.now()));
}
if (PACED) takeOver();

export const slow = {
  /** 1 is as in the game. */
  get speed() { return speed; }, get paused() { return paused; },
  set(next: number) { now(); speed = next; paused = false; },
  pause(on: boolean) { now(); paused = on; },
  /** Ends a pause, if there is one. The speed stays. */
  goOn() { if (paused) { this.pause(false); this.changed?.(); } },
  /** The buttons draw themselves again. */
  changed: null as (() => void) | null,
  /** One picture further, and then it stands still. */
  one() { now(); paused = true; shown += PICTURE_MS; },
};
/** What the page itself was moving when the world stopped. */
let held: Animation[] = [];
/** The world stands still while the menu or the window for feedback is open, and goes on where it was. Only for whoever plays alone: a server's clock doesn't stop. except: what still moves. */
export function halt(on: boolean, except: HTMLElement) {
  if (on === halted) return;
  takeOver(); now(); halted = on;
  if (on) {
    held = document.getAnimations().filter(a => a.playState === 'running' && !(a.effect instanceof KeyframeEffect && a.effect.target && except.contains(a.effect.target)));
    for (const a of held) a.pause();
  } else { for (const a of held) if (a.playState === 'paused') a.play(); held = []; }
}
export const isHalted = () => halted;
/** What may still hear a key while the world stands still, such as a board that is open over it. */
export const stillHears = { key: null as ((code: string) => boolean) | null };
/** The keys that are down right now, whoever hears them. What is typed into a field doesn't count. */
export const keysDown = new Set<string>();
window.addEventListener('keydown', e => { if (!(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) && !e.ctrlKey && !e.metaKey && !e.altKey) keysDown.add(e.code); }, true);
window.addEventListener('keyup', e => { keysDown.delete(e.code); }, true);
window.addEventListener('blur', () => keysDown.clear());
// Nothing in a world that stands still hears a key, except N, which writes a note about the menu too (ui/notes.ts). This is the first listener of all, and what the browser does with a key, such as pressing a button of the menu, still happens. What somebody writes in the window for feedback (ui/report.ts) never reaches the game, also where the world goes on.
window.addEventListener('keydown', e => { if (e.code !== 'Escape' && e.target instanceof Element && e.target.closest('#report')) { e.stopImmediatePropagation(); return; } if (halted && !(e.target instanceof HTMLTextAreaElement) && e.code !== 'Escape' && e.code !== 'F2' && e.code !== LAB.note && e.code !== LAB.dictate && !stillHears.key?.(e.code) && !e.ctrlKey && !e.metaKey && !e.altKey) e.stopImmediatePropagation(); }, true);
// A slow picture holds up what listens to a press, but the browser knows when it was.
let press: Event | null = null;
for (const type of ['pointerdown', 'pointerup', 'pointercancel', 'keydown', 'keyup']) window.addEventListener(type, e => { press = e; }, true);
/** When the last press or release really was, on the clock of performance.now. */
export const pressedAt = () => performance.now() - (press ? Math.min(500, Math.max(0, clock() - press.timeStamp)) * pace() : 0);

/** Whether time goes as usual. */
export const usual = () => pace() === 1;

if (PACED) {
  // The browser moves these by itself, so it has to be told.
  let told = false;
  const tell = () => {
    if (told || !usual()) { for (const a of document.getAnimations()) if (a.effect instanceof KeyframeEffect && a.effect.target?.closest('.damage')) a.playbackRate = pace(); told = !usual(); }
    requestAnimationFrame(tell);
  };
  requestAnimationFrame(tell);
}
