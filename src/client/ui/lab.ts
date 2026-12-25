// A panel for trying the forest: how many plants, how sharp, and a speed test whose result can be sent to someone.
import { SLIDERS, usualSettings, type ForestSettings } from '../view/forest/style';
import type { View } from '../view/view';

const STEPS = [0, 5, 10, 20, 30, 40] as const, SETTLE = 700, MEASURE = 3000, TALL = 13;
interface Step { plants: number; gaps: number[] }
export interface Tour { x: number; z: number; tall: number }

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text = '', inside: HTMLElement[] = []) => {
  const e = document.createElement(tag);
  e.textContent = text; e.append(...inside);
  return e;
};
const range = (min: number, max: number, step: number, value: number) => Object.assign(el('input'), { type: 'range', min: `${min}`, max: `${max}`, step: `${step}`, value: `${value}` });
const button = (text: string, act: () => void) => { const b = el('button', text); b.type = 'button'; b.addEventListener('click', () => { act(); b.blur(); }); return b; };

export class Lab {
  private readonly panel = el('div');
  private readonly speed = el('p');
  private readonly result = el('pre');
  private readonly copy: HTMLButtonElement;
  private readonly run: HTMLButtonElement;
  private readonly sliders = SLIDERS.map(s => ({ ...s, input: range(s.min, s.max, s.step, usualSettings()[s.name]), text: el('span') }));
  /** The sliders you moved, which a new version of the page keeps. */
  readonly moved: Partial<ForestSettings> = {};
  private sharp = 1;
  private recent: number[] = [];
  private told = 0;
  private test: { steps: Step[]; since: number; before: number } | null = null;

  constructor(private readonly view: View, private readonly middle: { x: number; z: number }) {
    const settings = view.forest!.settings;
    for (const { name, input } of this.sliders) input.addEventListener('input', () => this.move({ [name]: Number(input.value) }));
    const sharp = range(0.5, 1, 0.05, 1), fade = Object.assign(el('input'), { type: 'checkbox', checked: settings.fade });
    sharp.addEventListener('change', () => { this.sharp = Number(sharp.value); view.sharpen(this.sharp); });
    fade.addEventListener('change', () => this.set({ fade: fade.checked }));
    this.run = button('Run the speed test (25 seconds)', () => this.start());
    this.copy = button('Copy the result', () => void this.share(this.copy, this.result.textContent));
    const copySettings = button('Copy these settings', () => void this.share(copySettings, this.describe()));
    const usual = button('Back to the usual', () => { this.move(usualSettings()); fade.checked = true; for (const key of Object.keys(this.moved)) delete this.moved[key as keyof ForestSettings]; });
    this.copy.hidden = this.result.hidden = true;
    this.panel.id = 'lab-panel'; this.panel.hidden = true; this.result.setAttribute('role', 'status');
    const fadeRow = el('label', '', [fade, el('span', 'Open treetops that hide you')]);
    fadeRow.className = 'row';
    this.panel.append(this.speed, ...this.sliders.map(s => el('label', '', [s.text, s.input])), fadeRow, copySettings, usual, el('label', 'Sharpness', [sharp]), this.run, this.result, this.copy);
    const open = button('Forest test', () => { this.panel.hidden = !this.panel.hidden; open.setAttribute('aria-expanded', String(!this.panel.hidden)); });
    open.setAttribute('aria-expanded', 'false');
    const lab = el('div', '', [open, this.panel]);
    lab.id = 'lab';
    document.getElementById('hud')!.append(lab);
    this.set({});
  }

  private set(change: Partial<ForestSettings>) {
    this.view.forest?.apply(change);
    const settings = this.view.forest?.settings ?? usualSettings();
    for (const { name, label, input, text } of this.sliders) { input.value = `${settings[name]}`; text.textContent = `${label}: ${settings[name]}`; }
  }
  /** A change made by hand. */
  move(change: Partial<ForestSettings>) { Object.assign(this.moved, change); this.set(change); }
  private describe() {
    const settings = this.view.forest!.settings;
    return `Forest settings: ${this.sliders.map(s => `${s.label.toLowerCase()} ${settings[s.name]}`).join(', ')}`;
  }

  private start() {
    this.test = { steps: [], since: 0, before: this.view.forest!.settings.plants };
    this.run.disabled = true; this.copy.hidden = true; this.result.hidden = false;
  }

  /** Call once a frame. While testing, says where to look: a slow circle through the woods, the same on every device. */
  frame(now: number, elapsed: number): Tour | null {
    if (!this.test) {
      this.recent.push(elapsed);
      if (now - this.told > 500 && !this.panel.hidden) { this.told = now; this.speed.textContent = `${rate(this.recent)} frames a second`; }
      if (this.recent.length > 60) this.recent.shift();
      return null;
    }
    const { steps } = this.test, step = steps.at(-1), time = now - this.test.since;
    if (document.hidden) { this.finish('The test stopped because the page was hidden. Run it again.'); return null; }
    if (!step || time > SETTLE + MEASURE) {
      const plants = STEPS[steps.length];
      if (plants === undefined) { this.finish(this.report(steps)); return null; }
      steps.push({ plants, gaps: [] }); this.test.since = now; this.set({ plants });
      this.result.textContent = `Testing ${plants} plants on each tile (${steps.length} of ${STEPS.length})…`;
    } else if (time > SETTLE) step.gaps.push(elapsed);
    const turn = ((now - this.test.since) / (SETTLE + MEASURE)) * Math.PI * 2;
    return { x: this.middle.x + Math.cos(turn) * 5, z: this.middle.z + Math.sin(turn) * 5, tall: TALL };
  }

  private finish(text: string) {
    this.set({ plants: this.test!.before });
    this.test = null; this.run.disabled = false; this.result.textContent = text; this.copy.hidden = false;
  }

  private report(steps: readonly Step[]) {
    const gl = this.view.renderer.getContext(), info = gl.getExtension('WEBGL_debug_renderer_info'), { domElement: c } = this.view.renderer;
    const chip = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    return ['Wimhollow forest speed test', ...steps.map(({ plants, gaps }) => {
      const slow = [...gaps].sort((a, b) => a - b)[Math.floor(gaps.length * 0.95)] ?? 0;
      return `${String(plants).padStart(2)} plants: ${rate(gaps)} a second, slow frames ${Math.round(slow)} ms`;
    }), `Picture ${c.width} x ${c.height}, sharpness ${Math.round(this.sharp * 100)}%`, `Graphics: ${chip}`].join('\n');
  }

  private async share(from: HTMLButtonElement, text: string) {
    const usual = from.textContent;
    try { await navigator.clipboard.writeText(text); from.textContent = 'Copied'; } catch { this.result.hidden = false; this.result.textContent = text; from.textContent = 'Select the text below to copy it'; }
    from.disabled = true;
    setTimeout(() => { from.textContent = usual; from.disabled = false; }, 2500);
  }
}
const rate = (gaps: readonly number[]) => (gaps.length ? Math.round((1000 * gaps.length) / gaps.reduce((a, b) => a + b, 0)) : 0);
