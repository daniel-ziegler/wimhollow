// The warning when little health is left: a soft glow around the edge of the screen that beats like a heart, and the sound of it.
import type { FightSounds } from './combat-sounds';
import { isLow, LOW } from './hearts';

/** Milliseconds between two beats, when health has just become low and when almost none is left. */
const CALM = 1150, FAST = 750;

export class LowHealth {
  readonly element = document.createElement('div');
  private readonly still = matchMedia('(prefers-reduced-motion: reduce)');
  private next = 0;

  constructor(private readonly sounds: FightSounds) { this.element.id = 'low-health'; }

  frame(health: number, most: number, now: number) {
    const low = isLow(health, most);
    this.element.classList.toggle('on', low);
    if (!low) { this.next = 0; return; }
    if (now < this.next) return;
    const left = health / (most * LOW);
    this.next = now + FAST + (CALM - FAST) * left;
    this.sounds.heartbeat();
    // Two thumps, as in the sound. The glow stays between them, so that it never flashes.
    if (!this.still.matches) this.element.animate([{ opacity: 0.6 }, { opacity: 1, offset: 0.12 }, { opacity: 0.75, offset: 0.24 }, { opacity: 0.92, offset: 0.36 }, { opacity: 0.6 }], FAST);
  }
}
