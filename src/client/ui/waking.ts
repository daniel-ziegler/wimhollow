// How the game begins for someone new: Wim calls them out of the dark, all of it fades out, and it fades in again at dawn, where they pick their look and wake up.
// ui/colors.ts shows the screen for the look in between. It comes once for each person. ?wake in the address shows it again, and so does SHOW=waking on a page made for trying.
import './waking.css';
import { between } from '../../rules/numbers';
import { companionOf } from '../companion';
import type { Game } from '../game';
import { wimRows } from '../wim-lines';
import { CALLING, CALLS } from '../view/features/companion';
import type { View } from '../view/view';

/** How long a line stays, in milliseconds: some for each letter and some for itself. */
const stays = (line: string) => 2375 + line.length * 60;
/** In milliseconds: dark and silent at first, how long Wim's light takes to come, how long a line takes to go, how long everything takes to fade out, stays black and takes to fade in with you there, and how long the view moves out before Wim speaks to you, in its bubble like everything later. */
const PACE = { hush: 700, light: 2600, line: 600, out: 1500, black: 500, in: 1900, wake: 1300 } as const;
/** The longest that one picture counts, in milliseconds, so that a slow one doesn't cut a fade short. */
const SLOW = 100;
/** Where Wim floats while it calls: this many tiles left of you. */
export const ASIDE = 1.25;

export class Waking {
  private readonly box = document.createElement('div');
  private readonly words: HTMLElement;
  /** calls: Wim whispers. fades: everything goes black. picks: you choose your look. wakes: it fades in and you walk about. */
  private part: 'calls' | 'fades' | 'picks' | 'wakes' = 'calls';
  private lines: readonly string[];
  private line = -1;
  /** How long the line has been there, and this part of it all. */
  private said = 0;
  private passed = 0;
  private over = false;
  /** How black everything is, the screen for your look too: from 0 to 1. */
  private black = 0;
  /** 1 while it is the night that Wim calls in, 0 once it is dawn. It changes while all is black, so nobody sees it. */
  dream = 1;

  /** ready: Wim has called, and it is time to pick a look. still: one line is gone and the next isn't there yet, so a short stop shows nowhere. */
  constructor(private readonly game: Game, private readonly view: View, private readonly ready: () => void, private readonly still: () => void = () => {}) {
    const { box } = this;
    this.lines = this.whispers();
    box.id = 'waking';
    box.innerHTML = '<div class="dark"></div><div class="black"></div><p role="status"></p><button type="button">Skip</button>';
    this.words = box.querySelector('p')!;
    box.addEventListener('click', event => { if ((event.target as HTMLElement).closest('button')) this.call(); else this.hurry(); });
    window.addEventListener('keydown', this.key, true);
    document.body.append(box);
    this.frame(0);
  }

  /** It isn't time for your look yet, and nobody sees you, not even you. */
  get calls() { return this.part === 'calls' || this.part === 'fades'; }
  private readonly key = (event: KeyboardEvent) => {
    if (!this.calls || event.ctrlKey || event.metaKey || event.altKey || event.key === 'Tab') return;
    event.stopPropagation();
    if (event.repeat) return;
    if (event.key === 'Escape') this.call();
    else if (event.key === ' ' || event.key === 'Enter') { event.preventDefault(); if ((event.target as HTMLElement).closest?.('button')) this.call(); else this.hurry(); }
  };

  /** Lets the line go now. */
  private hurry() { const line = this.lines[this.line]; if (this.part === 'calls' && line) this.said = Math.max(this.said, stays(line) - PACE.line); }
  /** What Wim says before you have a shape (rules/wim-lines.ts). */
  private whispers() { return wimRows(this.game.intro ? 'open.intro' : 'open.wide'); }
  /** The next line, or what comes after the last one. */
  private next() {
    // The newest words may have come only after this was made.
    if (this.line < 0 && this.part === 'calls') this.lines = this.whispers();
    if (this.line >= 0) this.still();
    if (++this.line < this.lines.length) { this.say(this.lines[this.line]!); return; }
    this.call();
  }
  private say(text: string) {
    this.said = 0;
    this.words.replaceChildren(...text.split(' ').flatMap((word, i) => { const span = document.createElement('span'); span.textContent = word; span.style.animationDelay = `${i * 120}ms`; return [span, ' ']; }));
  }
  /** Wim has called: everything fades out. */
  private call() {
    if (this.part !== 'calls') return;
    this.part = 'fades'; this.box.classList.add('fades');
  }
  /** All is black. Behind it, night becomes dawn and you are there. */
  private arrive() {
    this.part = 'picks'; this.passed = 0; this.dream = 0; this.say(''); this.box.classList.add('called');
    this.ready();
  }
  /** You have your look and wake up. */
  leave() {
    if (this.part === 'wakes') return;
    this.part = 'wakes'; this.passed = 0; this.box.classList.add('called');
    this.dream = 0; // scripts that take pictures press Continue while Wim still calls
    this.lines = []; this.say('');
  }
  /** Takes it all away at once. */
  stop() {
    if (this.over) return;
    this.over = true; this.dream = 0; CALLING.at = null;
    window.removeEventListener('keydown', this.key, true); this.box.remove();
  }

  /** Call for each picture. */
  frame(elapsedMs: number) {
    const me = this.game.me?.shown;
    if (this.over || !me) return;
    const ms = Math.min(elapsedMs, SLOW), talks = this.part === 'calls';
    this.passed += ms; this.said += ms;
    if (talks && this.line < this.lines.length && (this.line < 0 ? this.passed > PACE.hush : this.said > stays(this.lines[this.line]!))) this.next();
    if (this.part === 'fades') { this.black = Math.min(1, this.black + ms / PACE.out); if (this.black === 1) this.arrive(); }
    else if (this.part === 'wakes' || (this.part === 'picks' && this.passed > PACE.black)) this.black = Math.max(0, this.black - ms / PACE.in);
    const { view } = this, { right } = view.axes, at = { x: me.x - right.x * ASIDE, z: me.z - right.z * ASIDE };
    const light = this.calls ? between(PACE.hush, PACE.hush + PACE.light, this.passed) : 0, line = this.lines[this.line], black = between(0, 1, this.black);
    CALLING.at = light > 0 ? at : null; CALLING.grown = light;
    const wim = view.onScreen({ ...at, y: CALLS.high }), tile = (view.onScreen({ x: me.x, y: 0.55, z: me.z }).x - view.onScreen({ ...at, y: 0.55 }).x) / ASIDE;
    const set = (name: string, value: number) => this.box.style.setProperty(name, `${value.toFixed(1)}px`);
    set('--wx', wim.x); set('--wy', wim.y); set('--light', tile * (0.15 + 1.75 * light));
    this.box.style.setProperty('--dark', String(this.dream)); this.box.style.setProperty('--black', black.toFixed(3));
    this.words.style.opacity = Math.min(line ? 1 - between(stays(line) - PACE.line, stays(line), this.said) : 1, 1 - black).toFixed(3);
    if (this.part === 'wakes' && !this.black && this.passed > PACE.wake) { this.stop(); companionOf(this.game).wakes(wimRows('wake.intro')); }
  }
}
