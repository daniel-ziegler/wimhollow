// How people stand while they work with an axe or a pickaxe: both feet stay where they are on the ground, and only the body turns, leans and shifts its weight over them.
// Whoever is too far away steps up to it once, on the way into the first blow, and steps back when they stop.
import { clamp, mix, smooth } from '../../rules/numbers';
import { wrap } from '../../rules/features/imps';
import type { Person } from '../game';

interface Flat { x: number; z: number }
/** reaches: how far the body goes ahead of the feet into a blow, in tiles. What is further takes a step. rests: how far back the weight is while the tool is up. turns: the feet stand as they are until a blow goes this much further around, in radians. takes: how long people need to set up their feet, and to stand as usual again, in seconds. */
const STANDS = { reaches: 0.18, rests: 0.05, turns: 0.75, takes: 0.16, leaves: 0.28 } as const;

export class Footing {
  /** From where the person is to between their feet, and which way those point. */ private at = { x: 0, z: 0, turn: 0 };
  /** How far they have set up their feet, from 0 to 1. */ private much = 0;
  private step: { from: Flat & { turn: number }; to: Flat & { turn: number }; begun: number; until: number } | null = null;
  /** Where a blow comes from, for someone who is at `who`. */
  from(who: Flat): Flat { const { x, z } = this.step?.to ?? this.at; return { x: who.x + x, z: who.z + z }; }
  /** Gets them ready for a blow that lands at `until`. What the body can't reach over its feet is taken out of the blow's lunge, as a step. */
  blow(aim: { turn: number; lunge: Flat }, now: number, until: number) {
    this.stand(now);
    const { lunge } = aim, far = Math.hypot(lunge.x, lunge.z), share = far > STANDS.reaches ? STANDS.reaches / far : 1, off = wrap(aim.turn - this.at.turn), turn = Math.abs(off) > STANDS.turns ? this.at.turn + off : this.at.turn;
    if (share < 1 || turn !== this.at.turn) this.step = { from: { ...this.at }, to: { x: this.at.x + lunge.x * (1 - share), z: this.at.z + lunge.z * (1 - share), turn }, begun: now, until: Math.max(until, now + 1) };
    aim.lunge = { x: lunge.x * share, z: lunge.z * share };
  }
  private stand(now: number) {
    const { step } = this; if (!step) return;
    const t = smooth(clamp((now - step.begun) / (step.until - step.begun)));
    this.at = { x: mix(step.from.x, step.to.x, t), z: mix(step.from.z, step.to.z, t), turn: mix(step.from.turn, step.to.turn, t) };
    if (now >= step.until) this.step = null;
  }
  /** For each picture, after the pose. stays: whether they are still at work. to: which way that is. lean: how far into the blow they are, 1 as it lands. up: how far the tool is raised. */
  put(who: Person, now: number, seconds: number, stays: boolean, to: number, lunge: Flat | undefined, lean: number, up: number) {
    if (this.much <= 0 && !this.step) this.at = { x: 0, z: 0, turn: to };
    this.stand(now);
    this.much = clamp(this.much + seconds / (stays ? STANDS.takes : -STANDS.leaves));
    if (this.much <= 0) { this.rest(); who.lunge = null; return; }
    const { step } = this, steps = step && Math.hypot(step.to.x - step.from.x, step.to.z - step.from.z) > 0.06 ? clamp((now - step.begun) / (step.until - step.begun)) : 0;
    const k = smooth(this.much), { x, z, turn } = this.at, back = STANDS.rests * up * (1 - lean);
    who.lunge = { x: x * k, z: z * k };
    if (who.pose) who.pose = { ...who.pose, planted: { turn, much: this.much, steps, x: ((lunge?.x ?? 0) * lean - Math.sin(turn) * back) * k, z: ((lunge?.z ?? 0) * lean - Math.cos(turn) * back) * k } };
  }
  /** Nothing of it shows any more. */
  rest() { this.much = 0; this.step = null; this.at.x = this.at.z = 0; }
}
