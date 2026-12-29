// The speed check for anyone, also strangers: /?speedtest. It plays by itself for about two minutes, as the game really runs there, and ends with a result in plain words that people can read out or send.
// speed-test.ts is the other one, for finding out what makes a place slow. This one only asks whether a computer is fast enough.
import { IMP_KIND_IDS } from '../../rules/features/kinds';
import type { Move } from '../../rules/land';
import type { Quality } from '../quality';
import { CHIP_WARNING, chipKind, chipName, paceOf, type Meter, type Pace, type Picture } from '../speed';
import { fightOf } from '../fight';
import { query } from '../address';
import { subbiomesOn, type Subbiome } from '../subbiomes';
import type { View } from '../view/view';
import type { App } from './features/screen';
import { copyButton, device, ms, speedButton } from './speed';

/** Where it walks, by the names in subbiomes.ts. Those that a land doesn't have are left out. */
const PLACES = ['The Near Woods', 'The Meadow', 'The Giant Trees', 'The Boulder Brook', 'The Mushroom Hollow', 'The Glowing Deeps', 'The Ruined Market', 'Foot of the Mountain', 'The Snowy Firs'];
/** `/?speedtest=friends` tries only the two fights, which takes less than a minute. */
const ONLY_FIGHTS = query.get('speedtest') === 'friends';
/** First the picture quality settles, as in the first seconds of play, and that isn't counted. */
const BEGINS_MS = 12_000, WALKS_MS = 7000, FIGHTS_MS = 10_000, ARRIVES_MS = 1500, LONGEST_ARRIVAL_MS = 12_000;
/** As many friends as fit in one world of the alpha beside you, and how many enemies there are for them, which come again as they fall. */
const FRIENDS = 3, FOES = 10, COMES_MS = 1500;
/** A picture that took this long is a stop that people notice. */
const STOP_MS = 100;
/** The slowest place decides, in pictures a second, and stops in a minute. */
const WELL = { rate: 45, stops: 6 }, PLAYABLE = { rate: 25, stops: 30 };

export type Verdict = 'WELL' | 'PLAYABLE' | 'TOO SLOW';
/** What the numbers mean for someone who wants to play. */
export function verdictOf(slowest: number, stops: number): Verdict {
  const fits = (least: typeof WELL) => slowest >= least.rate && stops <= least.stops;
  return fits(WELL) ? 'WELL' : fits(PLAYABLE) ? 'PLAYABLE' : 'TOO SLOW';
}
const SAYS: Record<Verdict, string> = { WELL: 'Wimhollow runs well on this computer.', PLAYABLE: 'Wimhollow is playable on this computer, but not smooth everywhere.', 'TOO SLOW': 'Wimhollow is too slow on this computer.' };

interface Step { name: string; at: Subbiome['at'] | null; lasts: number; /** A fight, with so many friends in it. */ friends?: number; counts: boolean; pictures: Picture[]; /** How plain the picture was at the end, from 1, the finest. */ level: number }

export class SpeedCheck {
  private readonly card = document.createElement('section');
  private steps: Step[] = [];
  private at = -1;
  private since = 0;
  /** When this step began to count, or 0 while its land still grows. */
  private measuring = 0;
  private loadedAfter = 0;
  private heading = 0;
  private stood = { x: 0, z: 0, at: 0 };
  /** In a fight: how many enemies came, when the next ones do, and whether the key to hit is down. */
  private came = 0; private comes = 0; private punches = false;

  constructor(private readonly view: View, private readonly app: App, private readonly meter: Meter, private readonly quality: Quality) {
    this.card.id = 'speed-test'; this.card.hidden = true; this.card.setAttribute('role', 'status');
    document.body.append(this.card);
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.running) this.stop('The test stopped because this window was hidden. Leave it in front until the result shows.'); });
  }

  private get running() { return this.at >= 0; }

  private start() {
    const { game } = this.app, spots = subbiomesOn(game.land, game.gear), step = (name: string, at: Step['at'], lasts: number, more: Partial<Step> = {}): Step => ({ name, at, lasts, counts: true, pictures: [], level: 1, ...more });
    const start = { x: game.land.map.spawn.x, z: game.land.map.spawn.z };
    this.steps = [step('Getting ready', null, BEGINS_MS, { counts: false }),
      ...(ONLY_FIGHTS ? [] : PLACES).flatMap(name => { const spot = spots.find(s => s.name === name); return spot ? [step(name.replace(/^The /, ''), spot.at, WALKS_MS)] : []; }),
      step('A fight alone', start, FIGHTS_MS, { friends: 0 }), step(`A fight, ${FRIENDS} friends`, start, FIGHTS_MS, { friends: FRIENDS })];
    this.at = -1;
    this.meter.listeners.add(this.keep);
    // More hearts, so that nobody falls on the way and wakes up elsewhere.
    for (let i = 0; i < 3; i++) this.app.ask('testing', { grow: 10 });
    this.next();
  }

  private readonly keep = (picture: Picture) => { if (this.measuring) this.steps[this.at]?.pictures.push(picture); };

  private next() {
    const step = this.steps[++this.at];
    if (!step) { this.finish(); return; }
    this.since = performance.now(); this.measuring = 0;
    if (step.at) this.app.ask('testing', { go: { ...step.at } });
    this.say(`Speed test, part ${this.at + 1} of ${this.steps.length}: ${step.name}. It plays by itself for ${ONLY_FIGHTS ? 'less than a minute' : 'about two minutes'}. Leave this window in front, and don’t press anything.`);
  }

  /** Call once a picture, before it is drawn. */
  frame(now: number, ready: boolean) {
    if (!ready) return;
    if (!this.loadedAfter) { this.loadedAfter = performance.now(); this.start(); }
    const step = this.steps[this.at];
    if (!step) return;
    if (!this.measuring) {
      // Whoever plays walks there, and the land grows on the way. Here it appears all at once, so that doesn't count.
      const waited = performance.now() - this.since;
      if (waited < ARRIVES_MS || (this.view.forest?.missing && waited < LONGEST_ARRIVAL_MS)) return;
      this.measuring = now; this.stood = { ...this.app.game.position, at: now };
      if (step.friends !== undefined) { this.app.ask('testing', { fighters: step.friends }); this.came = 0; this.comes = now; }
    } else if (now - this.measuring > step.lasts) { step.level = this.quality.level + 1; this.punch(false); this.next(); }
    else if (step.friends !== undefined) this.fight(now);
  }

  /** Keeps enough enemies there, and hits them as a player with the key for it would. */
  private fight(now: number) {
    if (now >= this.comes) {
      this.comes = now + COMES_MS;
      for (let missing = FOES - fightOf(this.app.game).imps.size; missing > 0; missing--) this.app.ask('testing', { foe: IMP_KIND_IDS[this.came++ % IMP_KIND_IDS.length]! });
    }
    this.punch(Math.floor(now / 400) % 2 === 0);
  }
  private punch(down: boolean) {
    if (down === this.punches) return;
    this.punches = down;
    window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code: 'Period', key: '.' }));
  }

  /** Where it walks right now. Ahead, and another way where something stands in it. */
  get walks(): Move | null {
    if (!this.running || !this.measuring) return null;
    const now = performance.now(), { x, z } = this.app.game.position;
    // In a fight it stays in one place, in circles.
    if (this.steps[this.at]?.friends !== undefined) { const way = (now - this.measuring) / 700; return { dx: Math.cos(way), dz: Math.sin(way) }; }
    if (now - this.stood.at > 500) {
      if (Math.hypot(x - this.stood.x, z - this.stood.z) < 0.8) this.heading += 1.9;
      this.stood = { x, z, at: now };
    }
    return { dx: Math.cos(this.heading), dz: Math.sin(this.heading) };
  }

  private reset() { this.at = -1; this.measuring = 0; this.meter.listeners.delete(this.keep); }
  private stop(why: string) { this.reset(); this.say(why, [speedButton('Start again', () => location.reload())]); }

  private finish() {
    const { verdict, short, report } = this.result();
    this.reset();
    const title = document.createElement('h2'), code = document.createElement('p'), ask = document.createElement('p');
    title.textContent = SAYS[verdict]; code.className = 'code'; code.textContent = short;
    ask.textContent = 'Please send the result to whoever gave you this link. If you can’t copy it, read out the line above or send a photo of this window.';
    const more = document.createElement('details'), summary = document.createElement('summary'), text = document.createElement('pre');
    summary.textContent = 'All numbers'; text.textContent = report; more.append(summary, text);
    this.say('', [copyButton('Copy the result', () => report), speedButton('Test again', () => location.reload()), speedButton('Look around', () => { this.card.hidden = true; })]);
    this.card.prepend(title, code, ask, more);
    if (chipKind(chipName(this.view.renderer.getContext() as WebGL2RenderingContext)) === 'software') {
      const careful = document.createElement('p');
      careful.className = 'careful'; careful.textContent = CHIP_WARNING.software; code.after(careful);
    }
  }

  private say(message: string, buttons: readonly HTMLButtonElement[] = []) {
    const text = document.createElement('p'), answers = document.createElement('div');
    text.textContent = message; text.hidden = !message; answers.className = 'answers'; answers.append(...buttons);
    this.card.hidden = false; this.card.replaceChildren(text, answers);
  }

  private result(): { verdict: Verdict; short: string; report: string } {
    const counted = this.steps.filter(s => s.counts && s.pictures.length), paces = counted.map((step): [Step, Pace] => [step, paceOf(step.pictures)]), all = paceOf(counted.flatMap(s => s.pictures));
    const slowest = paces.reduce((a, b) => (b[1].rate < a[1].rate ? b : a)), gaps = counted.flatMap(s => s.pictures.map(p => p.gap)), minutes = gaps.reduce((a, b) => a + b, 0) / 60_000;
    const stops = Math.round(gaps.filter(g => g > STOP_MS).length / minutes), level = Math.max(...counted.map(s => s.level)), verdict = verdictOf(Math.round(slowest[1].rate), stops);
    const chip = chipName(this.view.renderer.getContext() as WebGL2RenderingContext), kind = { software: 'none in use', 'built-in': 'built in', other: 'separate or unknown' }[chipKind(chip)];
    const loaded = Math.round(this.loadedAfter / 1000), { deviceMemory } = navigator as { deviceMemory?: number };
    // Short enough to read out on the phone.
    const short = `${verdict}: ${Math.round(all.rate)} pictures a second, ${Math.round(slowest[1].rate)} at the slowest, ${stops} ${stops === 1 ? 'stop' : 'stops'} a minute, picture ${level} of 4, ready after ${loaded} seconds`;
    const row = (name: string, p: Pace, l: number) => `${name.padEnd(22)}${p.rate.toFixed(0).padStart(5)}${ms(p.slow).padStart(10)}${ms(p.worst).padStart(10)}${ms(p.code).padStart(10)}${ms(p.chip).padStart(10)}${String(l).padStart(9)}`;
    return { verdict, short, report: ['Wimhollow speed test', short, '',
      `${''.padEnd(22)}${'fps'.padStart(5)}${'slow'.padStart(10)}${'slowest'.padStart(10)}${'code'.padStart(10)}${'chip'.padStart(10)}${'picture'.padStart(9)}`, ...paces.map(([s, p]) => row(s.name, p, s.level)), '',
      'fps: pictures a second. slow: 1 picture in 20 takes longer. stops: pictures over 100 ms. code: the game’s own code. chip: the graphics chip. picture: 1 is the finest, 4 the plainest.',
      `Picture quality in the menu: ${this.quality.pick}`, `Slowest place: ${slowest[0].name}`, `Graphics chip: ${kind}`,
      `Processor threads: ${navigator.hardwareConcurrency || 'unknown'}, memory: ${deviceMemory ? `${deviceMemory} GB or more` : 'unknown'}`, ...device(this.view)].join('\n') };
  }
}
