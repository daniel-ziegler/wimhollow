// The Knightshift: a ghost who still keeps watch over a city that is gone, tall and calm, with one straight sword. A duel.
// Only his first of three stages so far, and only in the combat lab (/?test=feel): no land has a place for him, and he drops nothing yet.
import { far } from '../../numbers';
import { CHASE } from './alike';
import { Boss } from './boss';
import { ahead, wayTo } from './marks';

/** Everything to tune about his fight, in seconds and tiles. */
export const WATCH = {
  health: 1600, radius: 0.75, body: 0.5, pace: 0.8, stagger: 160,
  /** Three cuts, each with a step toward you. The third is held high for longer than anybody expects, and is the heavy one.
   * lands: when each lands. still: for how long before each he no longer turns. steps: how far he comes closer before each. */
  cuts: { lands: [0.65, 1.1, 2.15], still: 0.15, steps: [1.1, 1.1, 1.8], radius: [3, 3, 3.6], arc: [1.2, 1.2, 0.75], hurts: [24, 24, 42], ends: 0.7 },
  /** He holds his sword across his chest, from `up` to `down`. The first blow only rings on it. One more, and he strikes back at whoever it was. If nobody does, he lowers it and is open for a while. */
  guard: { up: 0.4, down: 2.3, lasts: 3.1, warns: 1, again: 7 },
  /** Straight at whoever hit his guard. */
  answer: { lands: 0.42, ends: 0.6, long: 4.6, wide: 0.55, runs: 2.6, hurts: 38 },
  /** From further away: he draws the sword back and is there in one stride. */
  lunge: { aims: 0.6, lands: 0.85, ends: 0.65, long: 7, wide: 0.6, runs: 5, hurts: 34, again: 4 },
  /** How long one stride of a lunge or an answer takes. */
  stride: 0.16,
} as const;

export class Knightshift extends Boss {
  readonly kind = 'knightshift';
  readonly name = 'The Knightshift';
  readonly alone = WATCH.health; readonly radius = WATCH.radius; readonly body = WATCH.body;
  protected override readonly pace = WATCH.pace; protected override readonly bar = WATCH.stagger;
  /** Nothing wakes him yet but the lab. */
  protected readonly key = null;
  protected lockedFor() { return 'He doesn’t look up.'; }
  protected readonly gift = null;
  /** How many blows his guard has stopped since he raised it. */
  private rung = 0;

  /** Between his attacks he goes after whoever he is angriest at, as every harder boss does. */
  protected override get chases() { return CHASE.on; }
  private get holds() { return this.act === 'guard' && this.now >= WATCH.guard.up && this.now < WATCH.guard.down; }

  protected choices(away: number): Record<string, number> {
    return { cuts: away < 4 ? 5 : 0, guard: away < 4.5 && this.isReady('guard') ? 3 : 0, lunge: away > 3.4 && away < WATCH.lunge.long && this.isReady('lunge') ? 5 : 0 };
  }

  protected override begins(act: string) {
    const { guard, lunge, answer } = WATCH;
    if (act === 'cuts') this.cut(0);
    if (act === 'guard') { this.rung = 0; this.wait(act, guard.again); }
    if (act === 'lunge') { this.wait(act, lunge.again); this.thrust(lunge); }
    if (act === 'answer') { if (this.target) this.facing = wayTo(this, this.target); this.thrust(answer); }
  }
  /** The next of the three. */
  private cut(n: number) {
    const { lands, radius, arc, hurts } = WATCH.cuts;
    this.warn({ shape: 'wedge', x: 0, z: 0, way: 0, radius: radius[n]!, arc: arc[n]! }, lands[n]! - (lands[n - 1] ?? 0), m => {
      this.hurtIn(m, hurts[n]!, n === 2 ? 2 : 0.3); this.did(`cut${n}`, this, this.facing);
      if (n < 2) this.cut(n + 1);
    }, { turns: true });
  }
  private thrust({ lands, long, wide, hurts }: { lands: number; long: number; wide: number; hurts: number }) {
    this.warn({ shape: 'lane', x: 0, z: 0, way: 0, long, wide }, lands - WATCH.stride, m => {
      this.did('thrust', this, this.facing);
      // It hurts where the ground was red, and only once he gets there.
      this.warn(m, WATCH.stride * 0.7, there => this.hurtIn(there, hurts, 1.4), { shows: false });
    }, { turns: true, look: 'slash' });
  }
  /** One long stride straight ahead, `runs` tiles in the time that a stride has. He stops in front of people. */
  private stride(now: number, lands: number, runs: number) {
    if (now <= lands - WATCH.stride || now > lands) return;
    const tip = ahead(this, this.facing, WATCH.body + 0.6);
    if (!this.people.some(p => far(p, tip) < 0.7)) this.go(this.facing, runs / WATCH.stride);
  }

  /** What rings on his guard does nothing to him. Burns and the like go on. */
  protected override suffer(by: number, damage: number, stagger: number, thrown: boolean) {
    if (!this.holds || !stagger) { super.suffer(by, damage, stagger, thrown); return; }
    const from = this.adventure.players.get(by);
    this.tell({ t: 'hit', x: this.x, z: this.z, by, big: false, blocked: true, far: thrown, did: 0 });
    this.did('parry', this, from ? wayTo(this, from) : this.facing);
    if (this.rung++ < WATCH.guard.warns) return;
    if (from) this.target = from;
    this.begin('answer');
  }

  protected run(now: number) {
    const { cuts, guard, answer, lunge } = WATCH;
    switch (this.act) {
      case 'cuts': {
        const next = cuts.lands.findIndex(t => now < t), left = next < 0 ? 0 : cuts.lands[next]! - now;
        if (next >= 0 && left > cuts.still) this.look(next === 2 ? 0.12 : 0.2);
        // He steps into each cut, and never through anybody.
        if (next >= 0 && left > 0.05 && left < 0.25 && this.target && far(this, this.target) > 1.6) this.go(this.facing, cuts.steps[next]! / 0.2);
        if (now >= cuts.lands[2] + cuts.ends) this.done();
        break;
      }
      case 'guard': this.look(0.16); if (now >= guard.lasts) this.done(); break;
      case 'answer': this.stride(now, answer.lands, answer.runs); if (now >= answer.lands + answer.ends) this.done(); break;
      case 'lunge': if (now < lunge.aims) this.look(0.25); this.stride(now, lunge.lands, lunge.runs); if (now >= lunge.lands + lunge.ends) this.done(); break;
    }
  }
  /** Whether his guard is up, for how he holds his sword, and how many blows it took. */
  protected override more() { return { holds: this.holds, rung: this.rung }; }
}
