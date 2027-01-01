// The frame rate panel. F2 shows and hides it, and so does ?stats in the address, for phones. Its button copies a report for someone who isn't there.
import { phaseAt } from '../../rules/daytime';
import { lastDrops } from '../drops';
import { lastFreezes } from '../freezes';
import { lastDark } from '../view/dark';
import { AS_ALPHA } from '../address';
import type { Game } from '../game';
import { CHIP_WARNING, chipKind, chipName, holdsBack, paceOf, type Meter, type Pace, type Picture } from '../speed';
import { moment } from '../view/sky';
import type { View } from '../view/view';
import { openedIn } from './loading';
import { lastLoss } from './lost';
import './speed.css';

/** Browsers leave this one alone. F1, F3, F5 to F7 and F10 to F12 are taken. */
const KEY = 'F2', REMEMBERS_MS = 10_000, TELLS_MS = 500;

export const ms = (n: number | null) => (n === null ? 'unknown' : `${n < 10 ? n.toFixed(1) : Math.round(n)} ms`);
const big = (n: number) => n.toLocaleString('en-US');

/** What the pictures are drawn with. The same lines end the speed test's result. */
export function device(view: View): string[] {
  const { renderer } = view, { width, height } = renderer.domElement, chip = chipName(renderer.getContext() as WebGL2RenderingContext), warning = CHIP_WARNING[chipKind(chip)];
  return [`Picture: ${width} x ${height} points, window ${innerWidth} x ${innerHeight}, pixel ratio ${devicePixelRatio}`,
    `Graphics: ${chip}`, ...(warning ? [`Careful: ${warning}`] : []),
    `Browser: ${navigator.userAgent}`, `Version: ${__BUILD__}`];
}

export function speedButton(text: string, act: () => void): HTMLButtonElement {
  const b = document.createElement('button');
  b.type = 'button'; b.textContent = text;
  b.addEventListener('click', () => { act(); b.blur(); });
  return b;
}
/** A button that copies a text. Where the browser doesn't allow that, it shows the text, marked and ready to copy by hand. */
export function copyButton(label: string, text: () => string): HTMLButtonElement {
  const b = speedButton(label, () => {
    const copied = text(), told = (says: string) => { b.textContent = says; window.setTimeout(() => { b.textContent = label; }, 2500); };
    const byHand = () => {
      b.parentElement?.querySelector('textarea')?.remove();
      const box = document.createElement('textarea');
      box.readOnly = true; box.value = copied; box.rows = 6;
      box.addEventListener('keydown', e => e.stopPropagation());
      b.after(box); box.focus(); box.select();
      told('Copy the text below');
    };
    if (navigator.clipboard) navigator.clipboard.writeText(copied).then(() => told('Copied'), byHand); else byHand();
  });
  return b;
}

export class SpeedPanel {
  private readonly panel = document.createElement('section');
  private readonly rate = document.createElement('strong');
  private readonly lines = document.createElement('p');
  private readonly warning = document.createElement('p');
  private pictures: Picture[] = [];
  private told = 0;

  constructor(private readonly view: View, private readonly game: Game, private readonly meter: Meter, open: boolean) {
    const head = document.createElement('header'), key = document.createElement('kbd'), close = speedButton('×', () => this.toggle());
    key.textContent = KEY; close.setAttribute('aria-label', 'Hide the frame rate');
    head.append(this.rate, key, close);
    this.warning.className = 'careful';
    this.panel.id = 'speed'; this.panel.hidden = true; this.panel.setAttribute('aria-label', 'Frame rate');
    this.panel.append(head, this.lines, this.warning, copyButton('Copy a report', () => this.report()));
    document.body.append(this.panel);
    if (!AS_ALPHA) window.addEventListener('keydown', e => {
      if (e.code !== KEY || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault(); this.toggle();
    });
    if (open) this.toggle();
  }

  toggle() {
    this.panel.hidden = !this.panel.hidden;
    this.pictures = []; this.told = 0;
    this.rate.textContent = 'Measuring…'; this.lines.textContent = '';
    this.warning.textContent = CHIP_WARNING[chipKind(chipName(this.view.renderer.getContext() as WebGL2RenderingContext))];
    this.warning.hidden = !this.warning.textContent;
    if (this.panel.hidden) this.meter.listeners.delete(this.keep); else this.meter.listeners.add(this.keep);
  }
  private readonly keep = (picture: Picture) => { this.pictures.push(picture); };

  /** Call once a frame, after drawing. */
  frame(now: number) {
    if (this.panel.hidden || now - this.told < TELLS_MS || !this.pictures.length) return;
    this.told = now;
    let long = 0, from = this.pictures.length;
    while (from > 0 && long < REMEMBERS_MS) long += this.pictures[--from]!.gap;
    this.pictures.splice(0, from);
    let second = 0, i = this.pictures.length;
    while (i > 0 && second < 1000) second += this.pictures[--i]!.gap;
    const pace = paceOf(this.pictures.slice(i)), { render } = this.view.renderer.info, { width, height } = this.view.renderer.domElement;
    this.rate.textContent = `${Math.round(pace.rate)} frames a second`;
    this.lines.textContent = [`Slowest frame ${ms(pace.worst)}`, `Game code ${ms(pace.code)}, graphics chip ${ms(pace.chip)}`,
      `${big(render.calls)} draws, ${big(render.triangles)} triangles`, `${width} x ${height} points`].join('\n');
  }

  private report(): string {
    const pace: Pace = paceOf(this.pictures), { render } = this.view.renderer.info, { x, z } = this.game.position, long = this.pictures.reduce((sum, p) => sum + p.gap, 0) / 1000, dark = lastDark();
    const hollow = (this.game.land.map.wild?.hollow?.(x, z) ?? 0) > 0.5;
    return ['Wimhollow frame rate', `${pace.rate.toFixed(1)} frames a second over the last ${long.toFixed(1)} seconds`,
      `Between frames: usually ${ms(pace.usual)}, slow ones ${ms(pace.slow)}, slowest ${ms(pace.worst)}, ${pace.stutters} of ${this.pictures.length} over 50 ms`,
      `Each frame: game code ${ms(pace.code)}, graphics chip ${ms(pace.chip)}`, `Held back by: ${holdsBack(pace)}`,
      `Drawn: ${big(render.calls)} draws, ${big(render.triangles)} triangles`,
      `Place: ${x.toFixed(1)}, ${z.toFixed(1)}${hollow ? ' in the Mushroom Hollow' : ''}, ${phaseAt(moment()).phase}, ${this.game.people.size} here, ${this.game.corrections} corrections`,
      `Opening the page: ${openedIn()}`,
      ...device(this.view), ...lastLoss(), ...lastDrops(), ...lastFreezes(), ...(dark.length ? ['Dark moments, and changes of the picture’s size:', ...dark] : [])].join('\n');
  }
}
