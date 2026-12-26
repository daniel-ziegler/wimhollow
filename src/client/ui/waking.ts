// How the game begins for someone new: Wim calls them out of the dark, they pick their look, and the sleeping Hollow gets its colors back around them.
// ui/colors.ts shows the screen for the look in between. It comes once for each person. ?wake in the address shows it again, and so does SHOW=waking on a page made for trying.
import './waking.css';
import { between } from '../../rules/numbers';
import { lanternOf } from '../../rules/features/wim';
import type { Game } from '../game';
import { CALLING, WIM } from '../view/features/wim';
import type { View } from '../view/view';

/** What Wim whispers before you have a shape. Who built the ruins, and what became of them, stays open. */
const CALLS = [
  '…is someone there?',
  'Oh! It’s been so long since there was another sentient spirit in this Hollow.',
  'There were so many, once. They built with stone, all through these woods. Now there are only ruins.',
  'I can’t remember what happened to them. It grew quiet… and then the Hollow began to fall asleep.',
  'It sleeps a little deeper every day. I can’t wake it alone.',
  'Come closer. Let me see you.',
] as const;
/** And while you wake up. The last one depends on whether someone has let it out of its lantern. */
const WAKES = ['There you are.', 'My light is caught in a lantern, by the ruins. Find me, and we’ll find out what happened here.'] as const, WAKES_LIT = [WAKES[0], 'Find me by the ruins. Maybe together we’ll find out what happened here.'] as const;

/** How long a line stays, in milliseconds: some for each letter and some for itself. */
const stays = (line: string) => 1900 + line.length * 48;
/** In milliseconds: dark and silent at first, how long Wim's light takes to come, how long all is black before you have a shape, how long the dark takes to go, and the colors to spread. */
const PACE = { hush: 700, light: 2600, blink: 600, dawn: 2200, spread: 3600 } as const;
/** Where Wim floats while it calls: this many tiles left of you. */
export const ASIDE = 1.25;

export class Waking {
  private readonly box = document.createElement('div');
  /** The gray over the world. It lies right on the picture of it, below everything on the screen. */
  private readonly asleep = document.createElement('div');
  private readonly words: HTMLElement;
  /** calls: Wim whispers. picks: you choose your look. wakes: you walk about while the colors come back. */
  private part: 'calls' | 'picks' | 'wakes' = 'calls';
  private lines: readonly string[] = CALLS;
  private line = -1;
  /** How long the line has been there, and this part of it all. */
  private said = 0;
  private passed = 0;
  private over = false;
  /** 1 is dark night, 0 is day. */
  dream = 1;

  /** ready: Wim has called, and it is time to pick a look. */
  constructor(private readonly game: Game, private readonly view: View, private readonly ready: () => void) {
    const { box } = this;
    box.id = 'waking';
    box.innerHTML = '<div class="dark"></div><p role="status"></p><button type="button">Skip</button>';
    this.words = box.querySelector('p')!;
    box.addEventListener('click', event => { if ((event.target as HTMLElement).closest('button')) this.call(); else this.next(); });
    window.addEventListener('keydown', this.key, true);
    document.body.append(box); this.asleep.id = 'asleep'; document.getElementById('view')!.after(this.asleep);
    this.frame(0);
  }

  get calls() { return this.part === 'calls'; }
  /** Nobody sees you yet, not even you. */
  get unseen() { return this.calls || (this.part === 'picks' && this.passed < PACE.blink); }
  private readonly key = (event: KeyboardEvent) => {
    if (!this.calls || event.ctrlKey || event.metaKey || event.altKey || event.key === 'Tab') return;
    event.stopPropagation();
    if (event.repeat) return;
    if (event.key === 'Escape') this.call();
    else if (event.key === ' ' || event.key === 'Enter') { event.preventDefault(); if ((event.target as HTMLElement).closest?.('button')) this.call(); else this.next(); }
  };

  /** The next line, or what comes after the last one. */
  private next() {
    if (++this.line < this.lines.length) { this.say(this.lines[this.line]!); return; }
    if (this.calls) this.call(); else this.say('');
  }
  private say(text: string) {
    this.said = 0;
    this.words.replaceChildren(...text.split(' ').flatMap((word, i) => { const span = document.createElement('span'); span.textContent = word; span.style.animationDelay = `${i * 95}ms`; return [span, ' ']; }));
  }
  /** Wim has called. */
  private call() {
    if (!this.calls) return;
    this.part = 'picks'; this.passed = 0; this.say(''); this.box.classList.add('called');
    this.ready();
  }
  /** You have your look and wake up. */
  leave() {
    if (this.part === 'wakes') return;
    this.part = 'wakes'; this.passed = 0; this.box.classList.add('called');
    this.lines = lanternOf(this.game.land.things.values())?.state.lit ? WAKES_LIT : WAKES; this.line = -1;
    this.next();
  }
  /** Takes it all away at once. */
  stop() {
    if (this.over) return;
    this.over = true; this.dream = 0; CALLING.at = null;
    window.removeEventListener('keydown', this.key, true); this.box.remove(); this.asleep.remove();
  }

  /** Call for each picture. */
  frame(elapsedMs: number) {
    const me = this.game.me?.shown;
    if (this.over || !me) return;
    this.passed += elapsedMs; this.said += elapsedMs;
    if (this.part !== 'picks' && this.line < this.lines.length && (this.line < 0 ? this.passed > PACE.hush : this.said > stays(this.lines[this.line]!))) this.next();
    if (!this.unseen) this.dream = Math.max(0, this.dream - elapsedMs / PACE.dawn);
    const { view, dream } = this, { right } = view.axes, at = { x: me.x - right.x * ASIDE, z: me.z - right.z * ASIDE };
    const light = this.calls ? between(PACE.hush, PACE.hush + PACE.light, this.passed) : this.part === 'picks' ? 1 - between(0, PACE.blink * 0.8, this.passed) : 0;
    CALLING.at = light > 0 ? at : null; CALLING.grown = light;
    const wim = view.onScreen({ ...at, y: WIM.high + 0.3 }), you = view.onScreen({ x: me.x, y: 0.55, z: me.z }), tile = view.onScreen({ x: me.x + right.x, y: 0.55, z: me.z + right.z }).x - you.x;
    // The colors stay close around you until you wake up.
    const spread = this.part === 'wakes' ? between(0, 1, this.passed / PACE.spread) ** 2 : 0, awake = Math.max(tile, innerHeight * 0.1) * 0.9 + spread * Math.hypot(innerWidth, innerHeight) * 1.5;
    const set = (name: string, value: number) => this.box.style.setProperty(name, `${value.toFixed(1)}px`);
    set('--wx', wim.x); set('--wy', wim.y); set('--light', tile * (0.15 + 1.75 * light)); this.asleep.style.setProperty('--x', `${you.x.toFixed(1)}px`); this.asleep.style.setProperty('--y', `${you.y.toFixed(1)}px`); this.asleep.style.setProperty('--awake', `${awake.toFixed(1)}px`); this.asleep.style.opacity = (1 - dream).toFixed(3);
    this.box.style.setProperty('--dark', between(0, 1, dream).toFixed(3));
    if (this.part === 'wakes' && spread === 1) { this.asleep.hidden = true; if (this.line >= this.lines.length) this.stop(); }
  }
}
