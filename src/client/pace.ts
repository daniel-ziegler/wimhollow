// Slow motion on the pages for trying things, where you are alone: the whole page goes by this clock, the rules too, so what you see is exactly what happens at full speed.
// It has to come before everything that reads the time, so main.ts takes it in first. Buttons and keys are in ui/features/slow.ts.
import { TEST, TRY } from './address';

/** Whether this page can go slower. */
export const PACED = TEST !== null && (TRY.includes('show=feel') || TRY.includes('show=craft'));
const clock = performance.now.bind(performance), day = Date.now.bind(Date);
/** The day's real time, for what is kept longer than this page. */
export const realTime = day;
/** Never quite nothing: many things are divided by how long a picture took. */
const PAUSED = 1e-4, PICTURE_MS = 1000 / 60;
let speed = 1, paused = false, real = clock(), shown = real;
const pace = () => (paused ? PAUSED : speed);
function now() { const at = clock(); shown += (at - real) * pace(); real = at; return shown; }
if (PACED) { const ahead = day() - clock(); performance.now = now; Date.now = () => Math.round(now() + ahead); }

export const slow = {
  /** 1 is as in the game. */
  get speed() { return speed; }, get paused() { return paused; },
  set(next: number) { now(); speed = next; paused = false; },
  pause(on: boolean) { now(); paused = on; },
  /** One picture further, and then it stands still. */
  one() { now(); paused = true; shown += PICTURE_MS; },
};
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
