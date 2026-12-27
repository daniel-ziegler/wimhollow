// The Wim that goes along with you on the longer first trail (worlds with `intro`). Each browser moves its own, so everyone is led to what they need themselves.
// It is a small spark that flies ahead to what comes next and waits there for you, and turns into the large Wim to talk.
// view/features/companion.ts draws it, and ui/features/companion.ts shows what it says.
import type { WimSays } from '../rules/features/wim';
import { lanternOf, wimIn } from '../rules/features/wim';
import { isWimLine, type WimLineId } from '../rules/wim-lines';
import { INTRO_STEPS, type GuideStep } from '../rules/features/guide-steps';
import type { Thing } from '../rules/things';
import { REVIVE } from '../rules/features/revive';
import { beatsOf, reading } from './beats';
import { fightOf } from './fight';
import type { Game } from './game';
import { leadOf, type Lead } from './goals';
import { revivedFor } from './revive';
import { Route } from './route';
import { WIM } from './view/features/wim';
import { RIGHT } from './view/ruin/picture';
import { FASTER, SWIRL } from './view/wim-body';
import { OUT_AFTER, sinceLit } from './wim';
import { wimText } from './wim-lines';

interface Spot { x: number; z: number }
/** What it says once you talk to it. It stays until you leave or press again. big: it turns into the large Wim for it. */
export interface Words extends WimSays { big: boolean }

const PACE = {
  /** In tiles: how far ahead of you it flies, and on an upright screen, where you see less to the sides, how far beside you it floats, and how far beside a place. */
  ahead: 4.4, narrow: 3.2, beside: 0.8, by: 0.75,
  /** Where the large Wim stands to talk, how far you can go until it comes after you, and how far you can go until it is done talking. */
  talks: 1.35, along: 3.2, leaves: 6,
  /** How stiffly it follows, and how fast it flies at most, in tiles a second. */
  pull: 4.2, fastest: 13,
  /** The way is looked for again once you are this far from it. */
  strays: 5,
  /** It looks where to go next this often, in milliseconds. */
  looks: 400,
  /** It stays beside you for so long when it has something new to say, before it flies on, in milliseconds. */
  asks: 12_000,
  /** With an angry enemy this near it keeps behind you. */
  angry: 6,
  /** How near the Seamantis someone is who comes too early, how near when they want to wake her anyway, and how far they have to go until it would say so again. */
  early: 15, close: 4.5, off: 30,
} as const;
/** Whose turn each puzzle is on the trail. */
const TURN: { readonly [board: string]: typeof INTRO_STEPS[number] } = { dawn: 'puzzle', pen: 'garden2', glen: 'garden3' };
/** The line for a step of the trail (rules/wim-lines.ts), or null where it has none. */
const lineOf = (step: GuideStep): WimLineId | null => { const id = `step.${step}`; return isWimLine(id) ? id : null; };
const lower = (goal: string) => `${goal.charAt(0).toLowerCase()}${goal.slice(1)}`;
/** How long the way shines after you asked, in milliseconds. */
const LIGHTS = 9000;
/** It is worried about you with this much of your health left, or less. */
const HURT = 0.4;

export class Companion {
  /** Where it is, and how high. */
  readonly at = { x: 0, y: 1.2, z: 0 };
  /** How far it has changed into the large Wim, in seconds (view/wim-body.ts), and how much of it is there. */
  change = 0; clear = 0;
  /** It jumped somewhere, so nothing may trail behind it. */
  jumps = 0;
  words: Words | null = null;
  private readonly going = { x: 0, z: 0 };
  private step: GuideStep | null = null;
  /** Something new that you haven't asked it about yet, and for how long it has had that, in milliseconds. It never speaks first, because Becca wants it quiet until people talk to it. */
  private fresher: (() => string) | null = null; private asks = 0;
  private said = 0;
  /** What it says, one beat at a time, which of them shows, and for how long already. */
  private beats: readonly string[] = []; private beat = 0; private shown = 0;
  /** It just came out of its lantern and waits this many seconds longer for its first words. */
  private greets = 0;
  /** Someone lit the lantern before the puzzle, so it has said already that it is awake. */
  private early = false;
  private stand: Spot | null = null;
  private lead: Lead | null = null; private looked = 0; private route: Route | null = null; private along = 0;
    private out: boolean | null = null; /** How close to the Seamantis it has warned you: 0 not yet, 1 near her glade, 2 right beside her. */
  private warned = 0;
  /** The puzzles that are solved, as far as it knows. */
  private solved: Set<string> | null = null;
  private heading = 0; private last = { x: 0, z: 0 };

  constructor(private readonly game: Game) {}

  /** The first trail got to a step. */
  begins(step: GuideStep) {
    if (step === this.step) return;
    const first = this.step === null;
    this.step = step; this.lead = null; this.looked = 0;
    const line = lineOf(step);
    if (!line || (first && step === 'done')) return;
    const woke = step === 'bench' && !first && !this.early;
    // What it said or wanted to say about the step before is over.
    this.wants(() => `${woke ? `${wimText('woke')} ` : ''}${wimText(line)}`); this.words = null;
  }
  private wants(text: () => string) { this.fresher = text; this.asks = 0; }
  /** It has something new to say. */
  get isAsking() { return this.fresher !== null && !this.words; }
  /** Says this now, over anything else. */
  say(words: Words) { this.words = words; this.said = this.beat = this.shown = 0; this.beats = beatsOf(words.text); if (!this.change) this.stand = null; }
  hush() { this.words = null; }
  /** The beat that shows now. What you still need comes with the last one. */
  get line(): WimSays | null { return this.words && { text: this.beats[this.beat] ?? '', needs: this.isLast ? this.words.needs : [] }; }
  private get isLast() { return this.beat >= this.beats.length - 1; }
  /** On to the next beat, or done talking. */
  skip() { if (this.isLast) this.hush(); else { this.beat++; this.shown = 0; } }
  /** You talked to it on the trail: it says what is new, or again what to do now, and lights the way there. */
  again() {
    if (!this.step) return;
    const line = lineOf(this.step), { health, most } = fightOf(this.game), text = this.fresher?.() ?? (line ? wimText(line) : this.next());
    this.say({ text: health > 0 && health <= most * HURT ? `${wimText('hurt')} ${text}` : text, needs: [], big: true });
    this.fresher = null; this.lights = LIGHTS; this.shows = []; this.looked = 0;
  }
  /** How long the way still shines, in milliseconds, and where: from you to what your goal is about. */
  private lights = 0; private shows: readonly Spot[] = [];
  get way(): readonly Spot[] { return this.lights > 0 ? this.shows : []; }
  /** The first part of the way that it leads you, and the place itself. */
  private light(me: Spot, ms: number, dt: number) {
    if ((this.lights -= ms) <= 0 || !this.lead) return;
    this.ahead(me, this.lead, dt);
    const { lead, route } = this, near = Math.hypot(lead.x - me.x, lead.z - me.z) < PACE.ahead + 0.6;
    if (near) { this.shows = [lead]; return; }
    if (!route?.found || this.shows.length) return;
    this.shows = [...route.steps.slice(this.along + 2, this.along + 22).filter((_, i) => i % 2 === 0), lead];
  }
  /** It has only just begun, so a click was meant for something else. */
  get fresh() { return this.words !== null && this.said < 700; }
  forget() { this.solved = null; this.step = null; this.fresher = null; this.hush(); this.out = null; this.lead = null; this.route = null; this.clear = 0; }
  /** Whether the trail still goes on. */
  get leading() { return this.step !== null && this.step !== 'done'; }
  /** Whether you can see it and talk to it. */
  get here() { return this.clear > 0.5; }
  /** Where the lead is right now, for whoever plays by script. */
  get leads(): Lead | null { return this.lead; }

  /** Call for each picture. asleep: you haven't woken up yet. quiet: something covers the screen that has to be read or solved first. */
  frame(now: number, elapsedMs: number, asleep: boolean, quiet: boolean) {
    const { game } = this, me = game.me?.shown, ms = Math.min(elapsedMs, 100), dt = ms / 1000;
    if (!me || asleep || this.step === null) {
      this.clear = 0;
      this.words = null;
      return;
    }
    const things = [...game.land.things.values()], lit = sinceLit(game), lantern = lanternOf(things), home = wimIn(things), fight = fightOf(game);
    const entering = lantern?.state.lit === true && lit < OUT_AFTER, out = lantern?.state.lit === true && !entering;
    if (out && this.out === false && home) {
      // The large Wim that just came out of the lantern, in the same place.
      this.place(home); this.change = SWIRL; this.clear = 1;
      this.early = this.step === 'puzzle' || this.step === 'gather';
      if (this.early) { this.wants(() => `${wimText('woke')} ${wimText('early')}`); this.words = null; }
      this.greets = 3; this.stand = { ...home };
    }
    this.out = out;
    const gone = this.clear === 0, boss = fight.boss !== null && !fight.boss.resting, hides = entering || boss || fight.isDown || revivedFor(fight, this.game.you, now) < REVIVE.gone;
    if (gone && !hides) this.place(this.beside(me));
    this.clear = Math.max(0, Math.min(1, this.clear + (hides ? -dt * (entering ? 1.6 : 3) : dt * 1.2)));
    if (hides && !entering) { this.words = null; this.change = 0; }

    // Whatever covers its words has to go first, and then they get all of their time.
    if (quiet || hides) { if (this.words) this.said = this.shown = 0; } else this.asks += ms;
    this.sees(things);
    if (!quiet && !hides) this.warns(me);
    if (this.words && !quiet) { this.said += ms; this.shown += ms; }
    const { words } = this;
    if (words && !this.isLast && this.shown > reading(this.beats[this.beat] ?? '')) this.skip();
    if (words && Math.hypot(this.at.x - me.x, this.at.z - me.z) > PACE.leaves && this.change >= SWIRL) this.hush();
    if (this.words) this.greets = 0;
    const big = this.words?.big === true || (this.greets -= dt) > 0;
    this.change = big ? Math.min(SWIRL, this.change + dt) : Math.max(0, this.change - dt * FASTER);

    if (this.lights > 0) this.light(me, ms, dt);
    this.follow(me, now, dt, entering && lantern ? lantern : null, quiet || this.isDanger(me));
    const time = now / 1000, up = this.change / SWIRL, high = entering ? 0.55 : 1.15 + 0.09 * Math.sin(time * 2.3) + 0.03 * Math.sin(time * 5.1 + 1);
    this.at.y += (high * (1 - up) + (WIM.high + 0.06 * Math.sin(time * 2.1)) * up - this.at.y) * (1 - Math.exp(-dt * 7));
  }

  /** Notices puzzles that people solve before their turn, so that it has a word about them. */
  private sees(things: Iterable<Thing>) {
    const solved = new Set<string>();
    for (const t of things) if (t.kind === 'garden' && t.state.solved === true) solved.add(String(t.state.board));
    const before = this.solved; this.solved = solved;
    if (!before || !this.step || this.step === 'done') return;
    for (const board of solved) if (!before.has(board) && TURN[board] !== this.step && INTRO_STEPS.indexOf(TURN[board] ?? 'done') > INTRO_STEPS.indexOf(this.step as typeof INTRO_STEPS[number])) { this.wants(() => `${wimText('ahead')} ${this.next()}`); this.words = null; }
  }
  /** What comes next, as a sentence. */
  private next(): string { const { text } = leadOf(this.game); return text ? wimText('next', { goal: lower(text) }) : ''; }
  /** It has a word for whoever comes to the Seamantis too early. */
  private warns(me: Spot) {
    const { game } = this, { mantis } = game.land.map, at = this.step ? INTRO_STEPS.indexOf(this.step as typeof INTRO_STEPS[number]) : -1;
    if (!mantis || at < 0 || at >= INTRO_STEPS.indexOf('mantis')) return;
    const far = Math.hypot(mantis.x - me.x, mantis.z - me.z), near = far < PACE.close ? 2 : far < PACE.early ? 1 : 0, next = leadOf(game).text;
    if (far > PACE.off) { if (this.warned) this.fresher = null; this.warned = 0; }
    else if (near > this.warned) {
      this.warned = near;
      this.wants(() => `${wimText(near === 2 ? 'mantis.close' : 'mantis.near')}${next ? ` ${wimText('first', { goal: lower(next) })}` : ''}`);
    }
  }

  /** An enemy that wants to fight is near. The Seamantis asleep in her silk is none. */
  private isDanger(me: Spot) { const fight = fightOf(this.game), foe = fight.nearest(me.x, me.z, PACE.angry, true); return foe !== null && !(foe === fight.boss && fight.boss.resting); }
  private place(at: Spot) { this.at.x = at.x; this.at.z = at.z; this.going.x = this.going.z = 0; this.jumps++; }
  /** Beside and a little behind you, whichever way you walk. */
  private beside(me: Spot): Spot { const a = this.heading + 2.2; return { x: me.x + Math.sin(a) * PACE.beside, z: me.z + Math.cos(a) * PACE.beside }; }

  private follow(me: Spot, now: number, dt: number, into: Spot | null, stays: boolean) {
    const { game } = this, walked = { x: me.x - this.last.x, z: me.z - this.last.z };
    if (Math.hypot(walked.x, walked.z) > 0.01) { const to = Math.atan2(walked.x, walked.z), turn = Math.atan2(Math.sin(to - this.heading), Math.cos(to - this.heading)); this.heading += turn * (1 - Math.exp(-dt * 4)); }
    this.last = { x: me.x, z: me.z };
    if (now - this.looked > PACE.looks) {
      this.looked = now;
      const { lead } = leadOf(game);
      // It doesn't change its mind while the first one is still as good.
      if (!lead || !this.lead || lead.key !== this.lead.key || !this.lead.still()) {
        this.lead = lead;
      }
    }
    let to: Spot;
    if (into) to = into;
    else if (this.change > 0) {
      // While it tells you something it comes along, so that nobody misses it.
      if (this.stand && !this.words && Math.hypot(this.stand.x - me.x, this.stand.z - me.z) > PACE.along) this.stand = null;
      to = this.stand ??= this.standBy(me);
    }
    else {
      this.stand = null;
      to = stays || !this.lead || (this.isAsking && this.asks < PACE.asks) ? this.beside(me) : this.ahead(me, this.lead, dt);
    }
    // A spring that never swings past.
    const { at, going } = this, w = into ? 6 : PACE.pull;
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
  /** Some way ahead of you to where it leads, or right there. */
  private ahead(me: Spot, lead: Lead, dt: number): Spot {
    const { land } = this.game, there = { x: lead.x + RIGHT.x * PACE.by, z: lead.z + RIGHT.z * PACE.by };
    if (Math.hypot(lead.x - me.x, lead.z - me.z) < PACE.ahead + 0.6) return there;
    if (!this.route || Math.hypot(this.route.to.x - lead.x, this.route.to.z - lead.z) > 0.5) { this.route = new Route(land, me, lead); this.along = 0; }
    const { route } = this;
    if (!route.found) { route.search(Math.max(1.5, Math.min(6, dt * 80))); if (!route.found) return this.beside(me); }
    let best = Infinity;
    route.steps.forEach((s, i) => { const far = Math.hypot(s.x - me.x, s.z - me.z); if (far < best - 0.01) { best = far; this.along = i; } });
    if (best > PACE.strays) { this.route = null; return this.beside(me); }
    let i = this.along;
    for (let far = 0; far < (innerWidth < innerHeight ? PACE.narrow : PACE.ahead) && i < route.steps.length - 1; i++) far += Math.hypot(route.steps[i + 1]!.x - route.steps[i]!.x, route.steps[i + 1]!.z - route.steps[i]!.z);
    return i >= route.steps.length - 1 ? there : route.steps[i]!;
  }
}

const COMPANIONS = new WeakMap<Game, Companion>();
export function companionOf(game: Game): Companion {
  let mine = COMPANIONS.get(game);
  if (!mine) COMPANIONS.set(game, mine = new Companion(game));
  return mine;
}
