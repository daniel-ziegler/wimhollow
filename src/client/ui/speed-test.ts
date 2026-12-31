// The preset speed test (?dev): the same places, times of day and creatures on every device, then the slowest place again with one thing left out at a time.
// It runs in a practice world in this page only, so it never touches the shared one.
import { middleOf, type Phase } from '../../rules/daytime';
import { IMP_KIND_IDS } from '../../rules/features/kinds';
import { isRare } from '../../rules/features/rares';
import { RESET_WORD } from '../../rules/features/testing';
import { CLEARING } from '../../rules/grove-land';
import type { WorldMap } from '../../rules/map';
import { holdsBack, paceOf, type Meter, type Pace, type Picture } from '../speed';
import { keepTime } from '../view/sky';
import type { Part, View } from '../view/view';
import { side, type App } from './features/screen';
import type { Tour } from './lab';
import { copyButton, device, ms, speedButton, type SpeedPanel } from './speed';

const SETTLE_MS = 1000, LONGEST_SETTLE_MS = 8000, MEASURE_MS = 3000, TALL = 16, ROUND = 4;
/** The address that starts the test by itself, for someone in the shared world. */
const ASKED = 'speed-test';

interface Place { name: string; x: number; z: number; time: Phase }
interface Step { name: string; place: Place; without?: Part; crowd?: boolean; pictures: Picture[]; /** The most in one picture. */ draws?: number; triangles?: number }

const LEFT_OUT: readonly [Part, string][] = [['plants', 'No small plants'], ['trees', 'No trees and bushes'], ['ground', 'No ground'], ['things', 'No creatures and things'],
  ['lines', 'No ink lines on them'], ['sharpness', 'Half as sharp'], ['page', 'No names and buttons']];

function placesOf({ spawn, wild }: WorldMap): Place[] {
  const start = { x: spawn.x, z: spawn.z }, hollow = wild?.hollowAt;
  return [{ name: 'Start, day', ...start, time: 'day' }, { name: 'Dense trees, day', x: CLEARING.x, z: CLEARING.z, time: 'day' }, ...(hollow ? [{ name: 'Hollow, day', x: hollow.x, z: hollow.z, time: 'day' as const }] : []),
    { name: 'Start, dawn', ...start, time: 'dawn' }, { name: 'Start, night', ...start, time: 'night' }, ...(hollow ? [{ name: 'Hollow, night', x: hollow.x, z: hollow.z, time: 'night' as const }] : [])];
}
/** How heavy a place is. The chip's own time also tells places apart that all reach the screen's limit. */
const weight = (steps: readonly Pace[]) => (steps.every(p => p.chip !== null) ? (p: Pace) => Math.max(p.chip!, p.code) : (p: Pace) => 1000 / (p.rate || 1));
const row = ({ name, draws = 0, triangles = 0 }: Step, p: Pace) => `${name.padEnd(25)}${p.rate.toFixed(0).padStart(5)}${ms(p.slow).padStart(10)}${ms(p.worst).padStart(10)}${ms(p.code).padStart(10)}${ms(p.chip).padStart(10)}${String(draws).padStart(7)}${`${Math.round(triangles / 1000)}k`.padStart(11)}`;

export class SpeedTest {
  private readonly card = document.createElement('section');
  private steps: Step[] = [];
  private at = -1;
  private since = 0;
  private measuring = 0;
  private waits: boolean;
  /** Creatures from an earlier run are still about. */
  private crowded = false;

  constructor(private readonly view: View, private readonly app: App, private readonly meter: Meter, panel: SpeedPanel, private readonly alone: boolean) {
    this.waits = alone && new URLSearchParams(location.search).has(ASKED);
    this.card.id = 'speed-test'; this.card.hidden = true; this.card.setAttribute('role', 'status');
    document.body.append(this.card);
    window.addEventListener('keydown', e => { if (e.code === 'Escape' && this.at >= 0) this.stop('You stopped the test.'); });
    side().append(speedButton('Frame rate (F2)', () => panel.toggle()), speedButton('Speed test (1 minute)', () => { if (this.alone) this.start(); else location.assign(`/?alone&dev&${ASKED}`); }));
  }

  private start() {
    if (this.at >= 0) return;
    // The practice world starts over, so that every run finds the same.
    if (this.crowded) this.app.ask('testing', { world: RESET_WORD });
    this.crowded = false;
    this.steps = placesOf(this.app.game.land.map).map(place => ({ name: place.name, place, pictures: [] }));
    this.next();
  }

  private readonly keep = (picture: Picture) => {
    const step = this.steps[this.at], { render } = this.view.renderer.info;
    if (!step || !this.measuring) return;
    step.pictures.push(picture);
    step.draws = Math.max(step.draws ?? 0, render.calls); step.triangles = Math.max(step.triangles ?? 0, render.triangles);
  };

  private next() {
    // Once every place is known, the slowest one is tried again without one thing at a time. Creatures come last, because they stay.
    if (++this.at === this.steps.length && !this.steps.some(s => s.crowd)) {
      const paces = this.steps.map(s => paceOf(s.pictures)), heavy = weight(paces), place = this.steps[paces.reduce((most, p, i) => (heavy(p) > heavy(paces[most]!) ? i : most), 0)]!.place;
      const all = (name: string): Step => ({ name, place, pictures: [] });
      this.steps.push(all('Everything'), ...LEFT_OUT.map(([without, name]) => ({ ...all(name), without })), all('Everything, again'),
        { name: 'Start, creatures attack', place: this.steps[0]!.place, crowd: true, pictures: [] });
    }
    const step = this.steps[this.at];
    if (!step) { this.finish(); return; }
    this.since = performance.now(); this.measuring = 0;
    this.meter.listeners.add(this.keep);
    keepTime(middleOf(step.place.time));
    this.view.leaveOut(step.without ?? null);
    if (step.crowd) {
      this.crowded = true;
      this.app.ask('testing', { grow: 10 });
      for (const foe of [...IMP_KIND_IDS, ...IMP_KIND_IDS].filter(kind => !isRare(kind))) this.app.ask('testing', { foe });
    }
    this.say(`Speed test, ${this.at + 1} of ${Math.max(this.steps.length, 6 + LEFT_OUT.length + 3)}: ${step.name}${step.without ? ` (${step.place.name})` : ''}. Leave this window in front. Escape stops it.`);
  }

  /** Call once a frame, before drawing. While testing, says where to look: a slow round, the same on every device. */
  frame(now: number, online: boolean): Tour | null {
    if (this.waits && online) { this.waits = false; this.start(); }
    const step = this.steps[this.at];
    if (!step) return null;
    if (document.hidden) { this.stop('The test stopped because the page was hidden. Run it again.'); return null; }
    if (!this.measuring) {
      // Land that comes into view has to grow first, which takes longer on a slow device.
      const waited = performance.now() - this.since;
      if (waited > SETTLE_MS && (!this.view.forest?.missing || waited > LONGEST_SETTLE_MS)) this.measuring = now;
    } else if (now - this.measuring > MEASURE_MS) { this.next(); return this.frame(now, online); }
    const turn = this.measuring ? ((now - this.measuring) / MEASURE_MS) * Math.PI * 2 : 0;
    return { x: step.place.x + Math.cos(turn) * ROUND, z: step.place.z + Math.sin(turn) * ROUND, tall: TALL };
  }

  private reset() { this.at = -1; this.view.leaveOut(null); keepTime(null); this.meter.listeners.delete(this.keep); }
  private stop(why: string) { this.reset(); this.say(why, true); }
  private finish() {
    const report = this.report();
    this.reset();
    const text = document.createElement('pre'), answers = this.say('The speed test is done.', true);
    text.textContent = report; answers.before(text); answers.prepend(copyButton('Copy the result', () => report));
  }

  /** Shows a message, and with `ended` also the buttons for afterwards, which it returns. */
  private say(message: string, ended = false): HTMLElement {
    const text = document.createElement('p'), answers = document.createElement('div');
    text.textContent = message; answers.className = 'answers';
    if (ended) {
      answers.append(speedButton('Run it again', () => this.start()), speedButton('Close', () => { this.card.hidden = true; }));
      if (new URLSearchParams(location.search).has(ASKED)) answers.append(speedButton('Back to the shared world', () => location.assign('/?dev')));
    }
    this.card.hidden = false;
    this.card.replaceChildren(text, answers);
    return answers;
  }

  private report(): string {
    const done = this.steps.map(step => ({ step, pace: paceOf(step.pictures) })), heavy = weight(done.map(d => d.pace));
    const places = done.slice(0, done.findIndex(d => d.step.name === 'Everything')), crowd = done.at(-1)!, tries = done.slice(places.length, -1), [first] = tries, last = tries.at(-1)!;
    const slowest = [...places, crowd].reduce((a, b) => (heavy(b.pace) > heavy(a.pace) ? b : a));
    // Twice with everything, before and after, shows how far the numbers wander by themselves.
    const all = (heavy(first!.pace) + heavy(last.pace)) / 2, wander = Math.abs(heavy(first!.pace) - heavy(last.pace));
    const saved = tries.slice(1, -1).map(({ step, pace }) => ({ name: step.name, less: all - heavy(pace) })).sort((a, b) => b.less - a.less).filter(s => s.less > Math.max(wander, all * 0.05));
    const head = `${''.padEnd(25)}${'fps'.padStart(5)}${'slow'.padStart(10)}${'slowest'.padStart(10)}${'code'.padStart(10)}${'chip'.padStart(10)}${'draws'.padStart(7)}${'triangles'.padStart(11)}`;
    return ['Wimhollow speed test', head, ...[...places, crowd].map(d => row(d.step, d.pace)), '', `${first!.step.place.name}, with one thing left out`, ...tries.map(d => row(d.step, d.pace)), '',
      `Slowest: ${slowest.step.name}, held back by ${holdsBack(slowest.pace)}`,
      `Saves the most: ${saved.length ? saved.slice(0, 3).map(s => `${s.name.toLowerCase()} (${ms(s.less)} a frame)`).join(', ') : 'nothing clearly, by itself'}. With everything, two tries differed by ${ms(wander)}.`,
      'slow: 1 frame in 20 takes longer. code: the game’s own code. chip: the graphics chip.', ...device(this.view)].join('\n');
  }
}
