// Wim, the small spark that is beside you from the beginning, in every world with a ruin. Each browser moves its own.
// It goes where you go. Near the place that comes next, such as a puzzle, it floats over there and waits, and when something new comes next it flies a little that way and comes back. It never leads you to single things.
// It is quiet until you talk to it, because Becca wants it so. What it then says is loose: a hint at what comes next, or a word about what you stand next to (remarks.ts).
// view/features/companion.ts draws it, and ui/features/companion.ts shows what it says.
import { hasWim, madeAt, type WimSays } from '../rules/features/wim';
import { isWimLine, type WimLineId } from '../rules/wim-lines';
import { INTRO_STEPS, type GuideStep } from '../rules/features/guide-steps';
import { REVIVE } from '../rules/features/revive';
import { beatsOf, reading } from './beats';
import { fightOf } from './fight';
import type { Game } from './game';
import { hasWimNews, stopOf } from './goals';
import { remarkOn } from './remarks';
import { revivedFor } from './revive';
import { Route } from './route';
import { RIGHT } from './view/ruin/picture';
import { wimRows, wimText } from './wim-lines';

interface Spot { x: number; z: number }
interface Stop extends Spot { aside: number }

const PACE = {
  /** In tiles: how far ahead of you it flies when it shows the way, and on an upright screen, where you see less to the sides, how far beside you it floats, and how far to the right of you while it talks. */
  ahead: 4.4, narrow: 3.2, beside: 0.8, talks: 1.1,
  /** It floats over to a place this near, and waits there until you are this far from it. The same on an upright screen. */
  waits: 9, leaves: 11.5, waitsNarrow: 6, leavesNarrow: 8,
  /** How far you can go until it is done talking. */
  hushes: 12.5,
  /** How stiffly it follows, and how fast it flies at most, in tiles a second. */
  pull: 4.2, fastest: 13,
  /** The way is looked for again once you are this far from it. */
  strays: 5,
  /** It looks where to go next this often, in milliseconds. */
  looks: 400,
  /** So long it flies ahead when something new comes next, and once you have asked, in milliseconds. */
  shows: 5000, asked: 8000,
  /** With an angry enemy this near it keeps behind you. */
  angry: 6,
  /** How near the Seamantis someone is who comes too early, how near when they want to wake her anyway, and how far they have to go until it would say so again. */
  early: 15, close: 4.5, off: 30,
} as const;
/** It is worried about you with this much of your health left, or less. */
const HURT = 0.4;
/** Down the screen, along the ground. */
const DOWN = { x: 0.6691, z: 0.7431 };
const orderOf = (step: GuideStep) => (INTRO_STEPS as readonly GuideStep[]).indexOf(step);

export class Companion {
  /** Where it is, and how high. */
  readonly at = { x: 0, y: 1.2, z: 0 };
  /** How much of it is there. */
  clear = 0;
  /** It jumped somewhere, so nothing may trail behind it. */
  jumps = 0;
  words: WimSays | null = null;
  private readonly going = { x: 0, z: 0 };
  private step: GuideStep | null = null;
  /** Something new that you haven't asked it about yet: a word about the Seamantis, or the step that just began. */
  private worry: WimLineId | null = null; private fresh: { skipped: boolean } | null = null;
  /** How often it has said each line that has several, which remark was the last, and whether it has hinted at this step before. */
  private readonly told = new Map<WimLineId, number>(); private remarked: WimLineId | null = null; private hinted = false;
  private said = 0;
  /** What it says, one beat at a time, which of them shows, and for how long already. */
  private beats: readonly string[] = []; private beat = 0; private shown = 0;
  private stop: Stop | null = null; private looked = -Infinity; private waiting = false; private showing = 0;
  private route: Route | null = null; private along = 0;
  /** How close to the Seamantis it has warned you: 0 not yet, 1 near her glade, 2 right beside her. */
  private warned = 0;
  private heading = 0; private last = { x: 0, z: 0 };

  constructor(private readonly game: Game) {}

  /** The longer first trail got to a step. */
  begins(step: GuideStep) {
    const before = this.step;
    if (step === before) return;
    this.step = step; this.looked = -Infinity; this.hinted = false;
    if (before === null && step === 'done') return;
    // What it said or wanted to say about the step before is over.
    this.fresh = { skipped: before !== null && orderOf(step) > orderOf(before) + 1 }; this.words = null; this.showing = PACE.shows;
  }
  /** It has something new to say. */
  get isAsking() { return (this.worry !== null || this.fresh !== null || (!this.leading && hasWimNews(this.game))) && !this.words; }
  /** Says this now, over anything else. */
  say(words: WimSays) { this.words = words; this.said = this.beat = this.shown = 0; this.beats = beatsOf(words.text); this.showing = 0; }
  hush() { if (this.words) this.showing = PACE.asked; this.words = null; }
  /** The beat that shows now. What you still need comes with the last one. */
  get line(): WimSays | null { return this.words && { text: this.beats[this.beat] ?? '', needs: this.isLast ? this.words.needs : [] }; }
  private get isLast() { return this.beat >= this.beats.length - 1; }
  /** On to the next beat, or done talking. */
  skip() { if (this.isLast) this.hush(); else { this.beat++; this.shown = 0; } }

  /** You talked to it, and it says something. false: only the rules know what, see `ask` in rules/features/wim.ts. */
  answers(): boolean {
    const { game, step } = this, line = this.pick(remarkOn(game, step));
    if (!line) return false;
    const { health, most } = fightOf(game);
    this.say({ text: health > 0 && health <= most * HURT ? `${wimText('hurt')} ${line}` : line, needs: [] });
    return true;
  }
  private pick(remark: ReturnType<typeof remarkOn>): string | null {
    const { step, worry, fresh } = this;
    if (worry) { this.worry = null; return wimText(worry); }
    const hint = step && step !== 'done' || fresh ? `hint.${step}` : null, isHere = remark !== null && step !== null && remark.about.includes(step);
    const remarks = () => { this.remarked = remark!.line; return this.turn(remark!.line); };
    if (fresh) {
      this.fresh = null;
      // Beside the very thing that comes next, a word about that is all it takes.
      if (isHere && !fresh.skipped) return remarks();
      this.hinted = true; this.remarked = null;
      return hint && isWimLine(hint) ? `${fresh.skipped ? `${wimText('ahead')} ` : ''}${this.turn(hint)}` : null;
    }
    if (!this.leading && hasWimNews(this.game)) { this.remarked = null; return null; }
    // About what is close and about what comes next, in turn.
    if (remark && (isHere || this.remarked !== remark.line)) return remarks();
    this.remarked = null;
    if (!this.leading || !step) return null;
    const { bag } = this.game;
    if ((step === 'planter' && bag.planter) || (step === 'chest' && bag.storage_chest)) return this.turn('hint.carry');
    // Whoever asks again about something to make hears from the rules what is still missing.
    if (this.hinted && madeAt(step)) { this.hinted = false; return null; }
    this.hinted = true;
    return hint && isWimLine(hint) ? this.turn(hint) : null;
  }
  /** The next of the things that a line has to say. */
  private turn(line: WimLineId): string { const rows = wimRows(line), n = this.told.get(line) ?? 0; this.told.set(line, n + 1); return rows[n % rows.length]!; }

  /** It has only just begun, so a click was meant for something else. */
  get isNew() { return this.words !== null && this.said < 700; }
  forget() { this.step = this.worry = this.fresh = this.words = this.stop = this.route = null; this.waiting = false; this.showing = this.warned = this.clear = 0; this.looked = -Infinity; this.told.clear(); }
  /** Whether the longer first trail still goes on. */
  get leading() { return this.step !== null && this.step !== 'done'; }
  /** Whether you can see it and talk to it. */
  get here() { return this.clear > 0.5; }

  /** Call for each picture. asleep: you haven't woken up yet. quiet: something covers the screen that has to be read or solved first. */
  frame(now: number, elapsedMs: number, asleep: boolean, quiet: boolean) {
    const { game } = this, me = game.me?.shown, ms = Math.min(elapsedMs, 100), dt = ms / 1000;
    if (!me || asleep || !hasWim(game.land.things.values())) { this.clear = 0; this.words = null; return; }
    const fight = fightOf(game), boss = fight.boss !== null && !fight.boss.resting, hides = boss || fight.isDown || revivedFor(fight, game.you, now) < REVIVE.gone;
    if (this.clear === 0 && !hides) this.place(this.beside(me));
    this.clear = Math.max(0, Math.min(1, this.clear + (hides ? -dt * 3 : dt * 1.2)));
    if (hides) this.words = null;
    if (!quiet && !hides) this.warns(me);
    if (this.words) {
      // Whatever covers its words has to go first, and then they get all of their time.
      if (quiet) this.said = this.shown = 0; else { this.said += ms; this.shown += ms; }
      if (this.shown > reading(this.beats[this.beat] ?? '') && !this.isLast) this.skip();
      if (Math.hypot(this.at.x - me.x, this.at.z - me.z) > PACE.hushes) this.hush();
    } else if (!quiet) this.showing = Math.max(0, this.showing - ms);
    this.follow(me, now, dt, quiet || this.isDanger(me));
    const time = now / 1000;
    this.at.y += (1.15 + 0.09 * Math.sin(time * 2.3) + 0.03 * Math.sin(time * 5.1 + 1) - this.at.y) * (1 - Math.exp(-dt * 7));
  }

  /** It has a word for whoever comes to the Seamantis without a sword. */
  private warns(me: Spot) {
    const { mantis } = this.game.land.map;
    if (!mantis || !this.step || orderOf(this.step) >= orderOf('imps')) { this.worry = null; return; }
    const far = Math.hypot(mantis.x - me.x, mantis.z - me.z), near = far < PACE.close ? 2 : far < PACE.early ? 1 : 0;
    if (far > PACE.off) { this.worry = null; this.warned = 0; }
    else if (near > this.warned) { this.warned = near; this.worry = near === 2 ? 'mantis.close' : 'mantis.near'; }
  }

  /** An enemy that wants to fight is near. The Seamantis asleep in her silk is none. */
  private isDanger(me: Spot) { const fight = fightOf(this.game), foe = fight.nearest(me.x, me.z, PACE.angry, true); return foe !== null && !(foe === fight.boss && fight.boss.resting); }
  private place(at: Spot) { this.at.x = at.x; this.at.z = at.z; this.going.x = this.going.z = 0; this.jumps++; }
  /** Beside and a little behind you, whichever way you walk. */
  private beside(me: Spot): Spot { const a = this.heading + 2.2; return { x: me.x + Math.sin(a) * PACE.beside, z: me.z + Math.cos(a) * PACE.beside }; }

  private follow(me: Spot, now: number, dt: number, stays: boolean) {
    const walked = { x: me.x - this.last.x, z: me.z - this.last.z }, narrow = innerWidth < innerHeight;
    if (Math.hypot(walked.x, walked.z) > 0.01) { const to = Math.atan2(walked.x, walked.z), turn = Math.atan2(Math.sin(to - this.heading), Math.cos(to - this.heading)); this.heading += turn * (1 - Math.exp(-dt * 4)); }
    this.last = { x: me.x, z: me.z };
    if (now - this.looked > PACE.looks) { this.looked = now; this.stop = stopOf(this.game); }
    const { stop, at, going } = this, far = stop ? Math.max(0, Math.hypot(stop.x - me.x, stop.z - me.z) - stop.aside) : Infinity;
    this.waiting = far < (narrow ? (this.waiting ? PACE.leavesNarrow : PACE.waitsNarrow) : this.waiting ? PACE.leaves : PACE.waits);
    const to = stays || !stop ? (this.words ? this.standBy(me) : this.beside(me))
      : this.waiting ? this.by(stop, narrow)
        : this.words ? this.standBy(me) : this.showing > 0 ? this.ahead(me, stop, dt, narrow) : this.beside(me);
    // A spring that never swings past.
    const w = PACE.pull;
    for (const axis of ['x', 'z'] as const) {
      going[axis] += ((to[axis] - at[axis]) * w * w - 2 * w * going[axis]) * dt;
      going[axis] = Math.max(-PACE.fastest, Math.min(PACE.fastest, going[axis]));
      at[axis] += going[axis] * dt;
    }
    if (Math.hypot(at.x - me.x, at.z - me.z) > 22) this.place(this.beside(me));
  }
  /** To your right on the screen, or on the left where something is in the way. */
  private standBy(me: Spot): Spot {
    const spots = [1, -1].map(side => ({ x: me.x + RIGHT.x * PACE.talks * side, z: me.z + RIGHT.z * PACE.talks * side }));
    return spots.find(s => this.game.land.isFree(s.x, s.z)) ?? spots[0]!;
  }
  /** Where it waits: to the right of the place, and on an upright screen, which would cut it off there, up and to the right. */
  private by({ x, z, aside }: Stop, narrow: boolean): Spot {
    const right = aside * (narrow ? 0.55 : 1), up = narrow ? aside : 0;
    return { x: x + RIGHT.x * right - DOWN.x * up, z: z + RIGHT.z * right - DOWN.z * up };
  }
  /** Some way ahead of you, along the path to where it would wait. */
  private ahead(me: Spot, stop: Stop, dt: number, narrow: boolean): Spot {
    if (!this.route || Math.hypot(this.route.to.x - stop.x, this.route.to.z - stop.z) > 0.5) { this.route = new Route(this.game.land, me, { x: stop.x, z: stop.z }); this.along = 0; }
    const { route } = this;
    if (!route.found) { route.search(Math.max(1.5, Math.min(6, dt * 80))); if (!route.found) return this.beside(me); }
    if (!route.steps.length) return this.beside(me);
    let best = Infinity;
    route.steps.forEach((s, i) => { const far = Math.hypot(s.x - me.x, s.z - me.z); if (far < best - 0.01) { best = far; this.along = i; } });
    if (best > PACE.strays) { this.route = null; return this.beside(me); }
    let i = this.along;
    for (let far = 0; far < (narrow ? PACE.narrow : PACE.ahead) && i < route.steps.length - 1; i++) far += Math.hypot(route.steps[i + 1]!.x - route.steps[i]!.x, route.steps[i + 1]!.z - route.steps[i]!.z);
    return route.steps[i]!;
  }
}

const COMPANIONS = new WeakMap<Game, Companion>();
export function companionOf(game: Game): Companion {
  let mine = COMPANIONS.get(game);
  if (!mine) COMPANIONS.set(game, mine = new Companion(game));
  return mine;
}
