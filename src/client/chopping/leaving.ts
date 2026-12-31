// How a rare tree shows what is going on. Its leaves turn to light, let go and fly up, first one by one and then faster and faster: the emptier the crown, the less time is left, and a perfect blow brings some back. The trunk turns to gold from the cut on as people chop.
// Tobias chose this out of six tries. This file says how the tree is held at any moment, and the shader in view/forest/paint.ts draws it.
import * as THREE from 'three';
import { RARE_WOODS, type RareWood } from '../../rules/chopping';
import { clamp, out3, smooth } from '../../rules/numbers';
import type { Held } from '../view/forest/held';
import { Batch } from '../view/ink';
import { bare, part } from '../view/shapes';

/** When each ending is over, in milliseconds. pops: when a tree that people won turns into wood. rushes: until the last leaves are off one that gets away. rings: when the ground answers to that. */
export const ENDS = { flees: 2300, gives: 2500, pops: 900, rushes: 1300, rings: 200 } as const;
const LIGHT = 0xfff3c0, RING = 520;

/** What a tree shows, which follows what is so a little later. faded: how much of its time is over, from 0 to 1. knock: 1 right after a perfect blow. work: how far the trunk is gold. gives, flees: since when. */
export interface Shown { faded: number; knock: number; work: number; gives: number | null; flees: number | null; popped: boolean }
export const fresh = (): Shown => ({ faded: 0, knock: 0, work: 0, gives: null, flees: null, popped: false });
export function follow(o: Shown, faded: number, work: number, seconds: number) {
  o.faded += (faded - o.faded) * (1 - Math.exp(-10 * seconds)); o.knock = Math.max(0, o.knock * Math.exp(-6 * seconds) - 0.24 * seconds);
  if (o.gives === null && o.flees === null) o.work += (work - o.work) * (1 - Math.exp(-13 * seconds));
}
/** Whether it looks like any other tree again. */
export const isPlain = (o: Shown) => o.faded < 0.003 && o.work < 0.003 && o.knock < 0.01;

/** How it stands. fade: from 0 to 1 how much time is over, and to 2 how far it has gone. work: from 0 to 1 how far the trunk is gold, and to 2 the crown. */
export function stanceOf(o: Shown, now: number) {
  const s = { wide: 1, tall: 1, fade: clamp(o.faded - 0.05 * o.knock), work: Math.min(1, o.work) };
  if (o.gives !== null) {
    // The leaves come back, the gold runs up through the crown, and it bursts into wood.
    const t = now - o.gives, pop = clamp((t - ENDS.pops) / 170), squat = Math.sin(Math.PI * clamp((t - ENDS.pops + 280) / 420)), left = Math.max(0.001, 1 - pop * pop);
    s.fade *= 1 - smooth(clamp(t / 260)); s.work = 1 + clamp((t - 150) / 550);
    s.tall = (1 + 0.05 * Math.sin(clamp(t / 500) * Math.PI) - 0.2 * squat) * left; s.wide = (1 + 0.13 * squat) * left;
  }
  // Straight up and in its place, because nobody may see where it is off to.
  if (o.flees !== null) { const t = now - o.flees; s.fade = 1 + clamp(t / ENDS.rushes); s.tall = 1 + 0.06 * Math.sin(Math.PI * clamp(t / 1000)); }
  return s;
}
/** The same for the forest. All of it goes in one number, which paint.ts takes apart: the kind of tree, the work in steps of a fiftieth, and the fade. */
export function heldAs(o: Shown, wood: RareWood, now: number): Pick<Held, 'fade' | 'wide' | 'tall'> { const { fade, work, wide, tall } = stanceOf(o, now); return { wide, tall, fade: RARE_WOODS.indexOf(wood) * 1000 + Math.floor(work * 50) * 4 + fade }; }

/** A ring of light on the ground where one was that is gone or won. */
export class Rings {
  readonly group = new THREE.Group(); private made: Batch | null = null;
  draw(all: Iterable<{ x: number; y: number; z: number; rare: Shown | null }>, now: number) {
    const places: THREE.Matrix4[] = [];
    for (const { x, y, z, rare } of all) {
      const from = rare?.flees != null ? rare.flees + ENDS.rings : rare?.gives != null ? rare.gives + ENDS.pops : Infinity, q = (now - from) / RING; if (!(q > 0 && q < 1)) continue;
      const r = 0.6 + 2.2 * out3(q); places.push(new THREE.Matrix4().makeTranslation(x, y + 0.4, z).scale(new THREE.Vector3(r, 2.2 * (1 - q), r)));
    }
    if (!places.length && !this.made) return;
    if (!this.made) this.group.add((this.made = new Batch(bare(part(new THREE.TorusGeometry(1, 0.07, 5, 36).rotateX(Math.PI / 2).scale(1, 0.3, 1), LIGHT)), true)).group);
    this.made.place(places);
  }
}
