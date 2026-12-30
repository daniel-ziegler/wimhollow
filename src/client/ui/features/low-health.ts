// The warning when little health is left: a soft glow around the edge of the screen that beats like a heart, the sound of it, and the heart at the health bar that shakes along. All three get more urgent in steps, the less is left.
import type { FightSounds } from './combat-sounds';

/** One beat of the heart, as it sounds (combat-sounds.ts). */
export interface Beat {
  /** 1 is as loud as the single heartbeat from before there were stages. */
  loud: number;
  /** Seconds from its first thump to its second. */
  apart: number;
  /** How high it is, next to the calmest one. */
  high: number;
}
export interface Stage extends Beat {
  /** It begins at this share of the greatest health. */
  from: number;
  /** Milliseconds from one beat to the next. */
  every: number;
  /** How strong the glow is between two beats, and at its strongest. */
  rests: number; glows: number;
}
/** From the calmest to the last. Each is about a quarter faster than the one before, which people can tell apart without looking. The first two are the softest, because someone may stay there for a while, but still clearly heard and seen: at less than half the strength of the last one they were too weak. */
export const STAGES: readonly Stage[] = [
  { from: 0.2, every: 1400, loud: 0.68, apart: 0.26, high: 1, rests: 0.3, glows: 0.56 },
  { from: 0.15, every: 1120, loud: 0.82, apart: 0.23, high: 1.03, rests: 0.41, glows: 0.7 },
  { from: 0.1, every: 890, loud: 0.98, apart: 0.2, high: 1.07, rests: 0.52, glows: 0.82 },
  { from: 0.06, every: 710, loud: 1.16, apart: 0.175, high: 1.12, rests: 0.63, glows: 0.92 },
  { from: 0.03, every: 560, loud: 1.36, apart: 0.15, high: 1.18, rests: 0.74, glows: 1 },
];
/** So much more than where a stage begins it takes to get back to the calmer one, as a share of the greatest health, so that it doesn't jump to and fro at a border. Above the first stage it stops at once. */
const BACK = 0.01;

/** Which stage this health is in, from 1, or 0 for none. was: the one until now. */
export function stageOf(health: number, most: number, was: number): number {
  const count = (left: number) => STAGES.filter(s => left <= most * s.from + 1e-6).length;
  if (health <= 0) return 0;
  const now = count(health);
  return now && now < was ? Math.max(now, Math.min(was, count(health - most * BACK))) : now;
}

/** Only for the page for trying things: shows this share of your health in place of what you really have. */
export const pretend: { share: number | null } = { share: null };

export class LowHealth {
  readonly element = document.createElement('div');
  /** From 1, or 0 while there is enough health. */
  stage = 0;
  private readonly still = matchMedia('(prefers-reduced-motion: reduce)');
  /** When the last beat was. It is kept while health is fine, so that going to and fro at the first border never beats faster. */
  private last = -Infinity;

  constructor(private readonly sounds: FightSounds) { this.element.id = 'low-health'; }

  /** health: 0 for whoever is knocked out. */
  frame(health: number, most: number, now: number) {
    const stage = stageOf(health, most, this.stage), is = STAGES[stage - 1];
    if (stage !== this.stage) {
      this.stage = stage;
      // Without motion the glow only stays, in the middle of what it would do.
      this.element.style.opacity = is ? `${this.still.matches ? (is.rests + is.glows) / 2 : is.rests}` : '';
    }
    if (!is || now - this.last < is.every) return;
    this.last = now;
    this.sounds.heartbeat(is);
    if (this.still.matches) return;
    // Two thumps, as in the sound, and the glow stays between them, so that it never flashes. In the last stage they are so close that they are one swell: more than three flashes a second can harm people.
    const { rests, glows } = is, part = (share: number) => rests + (glows - rests) * share, long = Math.min(750, is.every * 0.9);
    this.element.animate([{ opacity: rests }, { opacity: glows, offset: 0.12 }, { opacity: part(stage === STAGES.length ? 0.9 : 0.4), offset: 0.24 }, { opacity: part(0.8), offset: 0.36 }, { opacity: rests }], long);
  }
}
