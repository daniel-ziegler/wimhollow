// Wim, the small spark, in every world with a ruin. Each browser moves its own.
// On the longer first trail it stays beside you for a while, so that you can look around. Only if you haven't got to what comes next by then does it lead the way there: a little ahead, always in sight, waiting on the spot until you follow. Then it hovers over the place and says something very short when you come close. While you gather things for that, it stays beside you instead of flying from one to the next, because Becca didn't like that.
// Anywhere else it goes where you go, floats over to a place of your goals once you are near it, and says something when you talk to it.
// view/features/companion.ts draws it, ui/features/companion.ts shows what it says, and ui/features/map.ts shows where it is.
import { standingOf } from './levels';
import type { Scenery } from '../rules/map';
import { deckAt } from '../rules/decks';
import { isHidden, trunksOver } from '../rules/features/views';
import { hasWim, type WimSays } from '../rules/features/wim';
import type { WimLineId } from '../rules/wim-lines';
import type { GuideStep } from '../rules/features/guide-steps';
import { REVIVE } from '../rules/features/revive';
import { beatsOf, breathsOf, reading } from './beats';
import { fightOf } from './fight';
import { AT_STONES, HARD, hardAt, hardGround, isAbove, isHarder, pastStones, type HardId, type HardPlace } from '../rules/hard-places';
import { levelOfFoe } from '../rules/features/tier-spread';
import { mountainOf } from '../rules/mountain';
import { mistOf } from './mist';
import type { Game } from './game';
import { followsNone, goalsLeft, isFree, ledToMarket, ledToMist, nextFor, TRADER, type Next, type Stop } from './goals';
import { goesBack } from './market';
import { menderOf } from './mender';
import { isAroundTrader } from '../rules/features/meet-trader';
import { signOf } from '../rules/cave';
import { oldOn } from './old-puzzles';
import { beginMemory, waitsToRemember } from './memory';
import { revivedFor } from './revive';
import { isOver, Route, strolls } from './route';
import { waysAhead } from './ways-ahead';
import { keepClear } from './keep-clear';
import { stacking } from './stacking';
import { RIGHT, UP } from './view/ruin/picture';
import { swing, SWING, toward } from './wim-swing';
import { inNewWords, wimRows, wimText } from './wim-lines';
import { CALLS, FOLLOWS_AGAIN, GREETS_AGAIN, QUIET, type Call } from './wim-voice';

interface Spot { x: number; z: number }

const PACE = {
  /** In tiles: how far beside you it floats, and how far to the right of you while it talks. */
  beside: 0.8, talks: 1.1,
  /** Where it doesn't lead you, it floats over to a place this near, and waits there until you are this far from it. The same on an upright screen. */
  waits: 9, leaves: 11.5, waitsNarrow: 6, leavesNarrow: 8,
  /** How close you have to come to it, or to the edge of the place where it hovers, until it says something, and how far you can go until it is done talking. */
  speaks: 3.2, edge: 1.5, hushes: 12.5, hushesBrief: 6,
  /** An answer you have had time to read goes once you have walked this far from where you heard it, in tiles. It follows you, so its words lay over a phone's screen for over a minute. */
  heardPast: 8,
  /** Its short words stay this long, and others about the same come after so long at the earliest, in milliseconds. A line with only one row comes once. Becca doesn't want it to repeat itself. */
  stays: 5000, again: 180_000,
  /** When it is lost for words (`gasps`): so long from one short sentence to the next, with the fading, and so long the last one fades, in milliseconds. Becca asked for 3 to 4 seconds. */
  falters: 3500, faded: 600,
  /** After the Seamantis it waits for this much peace before it says that you can go on without it, in milliseconds. */
  peace: 2500,
  /** So long after your first rain began it says something about it, in milliseconds. */
  rained: 4000,
  /** On the longer first trail: so long it stays beside you before it leads the way to what comes next, in milliseconds, unless you come this close to that yourself, in tiles. Becca asked for about 20 seconds. With words about it, it sets off at once (`leadsIn`). While you gather things and there is no place to go, it says something about that only after `mutters`. */
  patience: 20_000, /** The same up to the light in the market, right after its question about the memory. Becca asked for it to be faster there. Also on the way back to Ondalo, for whoever walked away. */ keen: 7000, mutters: 45_000, joins: 4,
  /** Where nobody gets there at the moment, it looks for a way again once you have gone this far, in tiles. */
  looksAgain: 8,
  /** On the way there it gets at most this far ahead of you, in tiles, so that you still see it. Then it waits right there until you are this close again. The same on an upright screen. */
  leash: 5, follows: 3.2, leashNarrow: 3.4, followsNarrow: 2.2,
  /** So much farther it may go to a spot where no treetop hides it, in tiles. */
  gap: 2, gapNarrow: 0.3,
  /** An upright screen shows less to the sides than up and down, so what is off to a side counts as this much farther there. */
  aslant: 1.5,
  /** It goes on as soon as you walk its way: at least this fast, in tiles a second, taken over about so many seconds, so that small steps on the spot don't count, and no more than about 70 degrees off, as a cosine. Then it keeps this far ahead of you. */
  moves: 1.4, sense: 0.22, toward: 0.34, lead: 7, leadNarrow: 4.8,
  /** How stiffly it follows, and how fast it flies at most, in tiles a second. */
  pull: 4.2, fastest: 13,
  /** The same while it tells you something (`telling`): this stiffly while you stand, up to `pull` as you walk this fast, in tiles a second. */
  calm: 2, walks: 5,
  /** How fast it flies to where it waits for you in one place, in tiles a second. A little faster than you walk. */
  awaits: 6.5,
  /** On its way to a place it goes for a spot this far along the way, in tiles, which makes it a little faster than you walk. Closer than `lands` it goes straight there. */
  ahead: 2.5, lands: 3,
  /** The way is looked for again once it is this far from it. */
  strays: 5,
  /** After standing still for this long on its way it counts as where it was going, in seconds. */
  rests: 0.4,
  /** When it comes back to you from far away, it starts this far off. */
  returns: 13,
  /** While it leads you and has been off your screen for this long, in seconds, it comes back until it is this near, in tiles, and leads on from there. */
  unseen: 0.6, fetched: 2,
  /** The same once you are this far from it and walk another way, on an upright screen too: it doesn't wait until you have lost sight of it. It takes at least so long to come, in seconds. */
  parted: 8.6, partedNarrow: 6.2, comes: 0.5,
  /** It looks where to go next this often, in milliseconds. */
  looks: 400,
  /** The same for the old stones, where a single step counts. */
  steps: 100,
  /** So far ahead of you it looks for places that are too hard for you, in tiles, and how fast you have to walk there, in tiles a second. */
  /** Enemies this near, in tiles, and this many levels above you look scary to it, but it says so only after so long, in milliseconds. */
  scary: { near: 11, above: 2, again: 4 * 60_000 },
  warns: [4, 7], strolls: 1,
  /** At the old stones it warns you every time you pass them, but not while you step back and forth over the edge: you have to be away from there for so long first. Where something else comes first, the warning waits for at most so long. In milliseconds. */
  outside: 20_000, late: 10_000,
  /** It stays this far from the light that you time your blows by, in tiles. */
  apart: 0.6,
  /** How far it goes until it looks up the trees around it again, in tiles. */
  trees: 6,
  /** After its last words as you wake up began, it leaves you alone for so long before it speaks of the first goal, in milliseconds. Becca asked for 15 to 20 seconds. */
  settles: 17_000,
  /** The same after a tree of yours is down, before it speaks of what comes next. Becca asked for at least 10 seconds. */
  /** How far to the left of you it waits at the stacked stones, in tiles. */ bySign: 1.3,
  chopped: 10_000,
  /** So long after you took the light it says that the mountain mist is in the north, in milliseconds, unless you are this close to it, in tiles. Becca asked for two minutes. */
  north: 120_000, sees: 16,
  /** While it leads and is at least this far from you, in tiles, it calls you after a few seconds (`CALLS` in wim-voice.ts). It has gone on to a new spot once it is so far from the last one. */
  calls: 1.5, moved: 1.5,
  /** It says "Follow!" only if the place is at least this far away, in tiles. */
  invites: 7,
  /** One call has ended after so long, in milliseconds. */
  spoken: 1500,
  /** Whoever got away from it in a fight, or up to so long after one, in milliseconds, didn't mean to go another way. So it leads on, instead of giving them `patience` again. */
  fought: 10_000,
  /** With an angry enemy this near it keeps behind you. */
  angry: 6,
} as const;
/** Down the screen, along the ground. */
const DOWN = { x: 0.6691, z: 0.7431 };
const apart = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);

/** What it says before the next step when you ask, which comes once. */
const ONCE: ReadonlySet<WimLineId> = new Set(['shrine', 'shrine.map', 'shrine.look']);

/** Goals of the story with no fight at the end, see client/goals.ts. And how near its way you are when it counts as leading you, in tiles. */
const PEACEFUL: ReadonlySet<string> = new Set(['river', 'trader', 'mender', 'soup', 'soup-pot', 'soup-friend']), ON_ITS_WAY = 10;
export class Companion {
  /** Where it is, and how high. */
  readonly at = { x: 0, y: 1.2, z: 0 };
  /** How much of it is there. */
  clear = 0;
  /** It jumped somewhere, so nothing may trail behind it. */
  jumps = 0;
  /** Whether it is on your screen, which view.ts says for each picture. */
  inView = true;
  private unseen = 0; private fetches = false; private coming = 0;
  /** Where it hovers beside a place, if that isn't right where it wanted to: nobody could stand there. */ private post: Spot | null = null;
  private leads = false;
  /** When you were last in a fight, or down. */
  private foughtAt = -Infinity;
  words: WimSays | null = null;
  /** How far its movement takes it from where it is right now, in tiles. Its words go along with `x` and `z`, but not around the loop. */
  readonly drift = { x: 0, z: 0, across: 0, up: 0 };
  /** The movement that goes with what it says: since when, in seconds, which way around, and how far it flies ahead, once the loop is done. */
  private swings: { s: number; side: number; to: Spot | null | undefined } | null = null;
  private readonly going = { x: 0, z: 0 };
  private step: GuideStep | null = null;
  /** How often it has said each line, and when last. */
  private readonly told = new Map<WimLineId, { times: number; at: number }>();
  /** Your level when it last looked. */
  private level = 0;
  private said = 0;
  /** What it says, one beat at a time, which of them shows, for how long already, and whether it goes away by itself. */
  private beats: readonly string[] = []; private beat = 0; private shown = 0; private brief = false; private brisk = false;
  private next: Next = { stop: null, line: null }; private looked = -Infinity; private waiting = false;
  /** How long it has been beside you since something new came next, whether it has gone there, and what you had when it last looked. */
  private idle = 0; private off = false; private peace = 0; private spokeOf = 0; private had = '';
  /** It is on its way and doesn't stop here, so a trunk may hide it for a moment. */
  private passes = false;
  private route: Route | null = null; /** The last way that was found, to find back to when you go another way. */ private found: Route | null = null; private from: Spot = { x: 0, z: 0 }; private along = 0; private reached = 0; private rested = 0;
  /** The step of the way where it waits for you to follow, and which steps it would be seen at. */
  private goal = 0; private followed = false; private readonly pace = { x: 0, z: 0 }; private readonly clearest = new Map<number, boolean>();
  /** Its last call, how long it has waited for you in this spot, in milliseconds, and how often it has called here and in all. */
  call: Call | null = null; private lingers = 0; private called = 0; private calls = 0; private readonly spot = { x: 0, z: 0 };
  /** It says hello as soon as it is there, when it did so last, and how often it has. */
  private hails = false; private hailed = -Infinity; private hellos = 0;
  /** It is about to set off, the place that it last said "Follow!" for and when, how often it has, and when it last said "C'mon!". */
  private setsOff = false; private invited: { to: Spot; at: number } | null = null; private invites = 0; private urged = -Infinity;
  private heading = 0; private last = { x: 0, z: 0 };

  constructor(private readonly game: Game) {}

  /** The longer first trail got to a step. */
  begins(step: GuideStep) {
    if (step === this.step) return;
    this.step = step; this.looked = -Infinity;
    if (this.brief) this.words = null;
  }
  /** Says this now, over anything else. */
  /** Where you were when it began to say this. */
  private heard: Spot | null = null;
  say(words: WimSays) { const me = this.game.me?.shown; this.heard = me ? { x: me.x, z: me.z } : null; this.words = words; this.said = this.beat = this.shown = 0; this.beats = beatsOf(words.text); this.brief = this.brisk = this.falters = this.urgent = false; }
  /** Says this now too, and it goes away again by itself, also when Wim flies on with it. */
  remarks(words: WimSays) { this.say(words); this.brief = true; }
  /** The same, one short sentence after the other. Each fades, and then Wim is silent for a moment before the next. */
  gasps(words: WimSays) { this.remarks(words); this.beats = breathsOf(words.text); this.brisk = this.falters = true; }
  private falters = false;
  /** What it says fades right now, or has faded and the next is still to come. */
  get fades() { return this.words !== null && this.falters && this.shown > reading(this.beats[this.beat] ?? '', true); }
  /** All of it at once and only for as long as it takes to read, for a scene that times its lines itself. */
  cries(text: string) { this.remarks({ text, needs: [] }); this.beats = [text]; this.brisk = true; }
  private settling = 0;
  /** A short hello in its own voice, once it is there, if the last one was a while ago. */
  hello() { this.hails = performance.now() - this.hailed > GREETS_AGAIN; }
  /** You have just woken up: its first words to you, one row after the other. */
  wakes(rows: readonly string[]) { this.remarks({ text: rows.join(' '), needs: [] }); this.beats = rows.flatMap(beatsOf); this.settling = PACE.settles; this.hello(); }
  /** Call while a tree of yours comes down. On the first trail it leaves you some time then to look at what you got, before it speaks of the pickaxe. */
  fells() { if (this.felled || (this.step !== 'wood' && this.step !== 'pick')) return; this.felled = true; this.settling = Math.max(this.settling, PACE.chopped); }
  private felled = false;
  /** You have only just woken up, or cut down your first tree, so what comes next can wait. */
  get settles() { return this.settling > 0; }
  /** You have only just cut down your first tree: it keeps its words for later, but the goal can show already. */
  get letsLook() { return this.settling > 0 && this.step === 'pick'; }
  /** What the rules answered. again: you didn't ask again, but what you have changed while it talked. Then it goes on with the same words instead of starting over. */
  hears(says: WimSays, again: boolean) {
    // What it says before the next step comes only once.
    const { lines = [] } = says, left = lines.filter(([id], i) => i === lines.length - 1 || !ONCE.has(id) || !this.told.has(id)), words = inNewWords({ ...says, ...(says.lines && { lines: left }) });
    if (again && this.words && !this.brief && this.words.text.endsWith(words.text)) { this.words = { ...this.words, needs: words.needs }; return; }
    for (const [id] of left) this.tells(id);
    this.say(words); this.loops();
  }
  private tells(line: WimLineId) { this.told.set(line, { times: (this.told.get(line)?.times ?? 0) + 1, at: performance.now() }); }
  /** Whether what it says is an answer, and not something short by itself. */
  get isAnswer() { return this.words !== null && !this.brief; }
  hush() { this.words = null; }
  /** A loop with its words, and a short flight the way to go, if there is one. Tobias found that only gliding didn't show the way. Not with sad words or warnings. */
  loops() {
    if (this.swings) return;
    const to = this.wayOn(1), across = to ? (to.x - this.at.x) * RIGHT.x + (to.z - this.at.z) * RIGHT.z : 0;
    this.swings = { s: 0, side: across < 0 ? -1 : 1, to: undefined };
  }
  /** So far on from here: along the way that it leads you, or to the place itself where it hovers beside that. Only where people could walk. null: nowhere to go. */
  private wayOn(far: number): Spot | null {
    const { at, route, along, next: { stop } } = this, me = this.game.me?.shown, { land } = this.game;
    if (!me || !stop || !(this.leading || this.waiting)) return null;
    const step = apart(at, stop) < PACE.lands + stop.aside ? stop : route?.arrives ? route.steps[Math.min(route.steps.length - 1, along + Math.ceil(far) + 1)]! : null;
    if (!step) return null;
    for (const part of [1, 0.7, 0.4]) { const to = toward(at, step, far * part); if (apart(at, to) > 0.3 && isOver(land, at, to)) return { x: to.x - at.x, z: to.z - at.z }; }
    return null;
  }
  /** Call for each picture. stays: something covers the screen or a fight is near, so it doesn't fly off now. */
  private swingsOn(dt: number, stays: boolean) {
    const { swings, drift } = this;
    drift.x = drift.z = drift.across = drift.up = 0;
    if (!swings) return;
    swings.s += dt;
    // It looks where to go only after the loop, because the way is often still being searched when it begins to talk.
    if (swings.to === undefined && swings.s >= SWING.loop) swings.to = stays ? null : this.wayOn(innerWidth < innerHeight ? SWING.farNarrow : SWING.far);
    const is = swing(swings.s, swings.side, !!swings.to);
    if (!is) { this.swings = null; return; }
    drift.across = is.across; drift.up = is.up;
    if (swings.to) { drift.x = swings.to.x * is.along; drift.z = swings.to.z * is.along; }
  }
  /** The beat that shows now. What you still need comes with the last one. */
  get line(): WimSays | null { return this.words && { text: this.beats[this.beat] ?? '', needs: this.isLast ? this.words.needs : [] }; }
  private get isLast() { return this.beat >= this.beats.length - 1; }
  /** On to the next beat, or done talking. */
  skip() { if (this.isLast) this.hush(); else { this.beat++; this.shown = 0; } }

  /** You talked to it, and it says something if there is something to say here. false: only the rules know what, see `ask` in rules/features/wim.ts. */
  answers(): boolean {
    if (beginMemory(this.game)) return true;
    if (this.toMarket) { this.murmur(wimText(goesBack(this.game) ? 'now.mend' : 'now.market')); this.loops(); return true; }
    if (mistOf(this.game).carries && this.free) { this.murmur(wimText('now.mist')); this.loops(); return true; }
    if (this.free) {
      // Another goal each time, if there are several.
      const left = goalsLeft(this.game), goal = left[this.spokeOf++ % Math.max(1, left.length)];
      this.murmur(goal ? wimText(goal.about ?? 'now.any', { goal: goal.text }) : wimText('now.none')); this.loops();
      return true;
    }
    const { leading, next: { stop, line } } = this, me = this.game.me?.shown;
    if (!leading || !line) return false;
    // On the way there it stays silent. Becca was told of a game far away from any puzzle.
    if (!stop || (me && this.isAt(stop, me))) this.chirp(line);
    return true;
  }
  /** Says this short thing about what comes next, once. false: it can't right now, so ask again. True also if it has said it before. */
  leadsIn(line: WimLineId): boolean {
    const me = this.game.me?.shown;
    if (this.told.has(line)) return true;
    if (!me || !this.here || this.words || this.telling || this.isDanger(me)) return false;
    this.chirp(line);
    this.look(); this.off = true; // it flies there with the words, which alone don't say which of several roads it means
    return true;
  }
  /** Whether it has said this and is done with it. */
  hasSaid(line: WimLineId) { return this.told.has(line) && (!this.words || !wimRows(line).includes(this.words.text)); }
  /** Something short, by itself. */
  private chirp(line: WimLineId) {
    const rows = wimRows(line), n = this.told.get(line)?.times ?? 0;
    this.tells(line);
    this.murmur(rows[n % rows.length]!); this.loops();
  }
  /** Points out something new right here, once. Whether it did. */
  points(line: WimLineId): boolean {
    const me = this.game.me?.shown;
    if (!me || !this.here || this.isAnswer || this.isDanger(me) || apart(this.at, me) > PACE.hushesBrief) return false;
    this.chirp(line);
    return true;
  }
  /** Says this right now, for a scene that knows when. false: it isn't there. */
  tellsNow(line: WimLineId): boolean { if (!this.here) return false; this.chirp(line); this.swings = null; return true; }
  /** Something short, which goes away again by itself. */
  private murmur(text: string) { this.say({ text, needs: [] }); this.brief = true; }
  /** Call for each picture while it hasn't said yet that you can go on without it. True once it has. */
  parts(elapsedMs: number, quiet: boolean): boolean {
    const me = this.game.me?.shown;
    this.peace = me && this.free && this.here && !quiet && !this.words && !this.isDanger(me) ? this.peace + Math.min(elapsedMs, 100) : 0;
    if (this.peace < PACE.peace) return false;
    this.murmur(wimText('bye')); this.loops();
    return true;
  }

  private wet = 0;
  /** Call for each picture until it has said something about your first rain. rains: it rains where you are. True once it has, a few seconds into a rain and in a quiet moment. */
  hums(elapsedMs: number, rains: boolean, quiet: boolean): boolean {
    const me = this.game.me?.shown;
    this.wet = rains ? this.wet + Math.min(elapsedMs, 100) : 0;
    if (this.wet < PACE.rained || !me || quiet || !this.here || this.words || this.settles || this.isDanger(me) || apart(this.at, me) > PACE.hushesBrief) return false;
    this.chirp('rain');
    return true;
  }

  /** Says something about the first rare tree that got away from you. True once it has. */
  sighs(quiet: boolean): boolean {
    const me = this.game.me?.shown;
    if (!me || quiet || !this.here || this.words || this.isDanger(me)) return false;
    this.chirp('tree.away');
    return true;
  }

  private toMist = 0;
  /** Call for each picture until it has said where the mountain mist is. True once it has: two minutes after you took the light, in a quiet moment, and not right in front of the mist. Then it sets off there. */
  pointsNorth(elapsedMs: number, quiet: boolean): boolean {
    const { game } = this, me = game.me?.shown;
    if (!mistOf(game).carries) { this.toMist = 0; return false; }
    this.toMist += Math.min(elapsedMs, 100);
    if (this.toMist < PACE.north || !me || quiet || !this.free || !ledToMist(game) || apart(mountainOf(game.land.map).beforeVeil, me) < PACE.sees) return false;
    return this.leadsIn('mist.north');
  }

  /** What it has said before a hard place already, as the rules keep it. null: they haven't said. */
  warned: Set<string> | null = null; private warnedAt = -Infinity;
  /** When you were last in each area with stones, and the one that you have just come to. */
  private readonly wasIn = new Map<HardId, number>(); private entered: { place: HardId; at: number } | null = null; /** The ground you were on when it last looked. undefined: it hasn't looked. */
  private ground: HardId | null | undefined; private stones = 0; private readonly met = new Set<HardId>();
  /** Warns you one step before the old stones of a hard area, or walk in between them, every time while your level is below that area's. */
  private warnsAtStones(now: number, me: Spot, quiet: boolean) {
    const here = hardGround(this.game.land, me.x, me.z), next = pastStones(this.game.land, me.x, me.z, this.pace), { ground } = this, { level } = standingOf(this.game);
    // Whoever turned back before it could say so passes them anew the next time.
    if (this.entered && this.entered.place !== here && this.entered.place !== next) { this.wasIn.delete(this.entered.place); this.entered = null; }
    for (const place of [here, next]) {
      if (!place) continue;
      // Whoever begins in there has passed none, and whoever comes out of a harder place needs no warning.
      if (isAbove(place, level) && (place === next || (ground !== undefined && isHarder(ground, here))) && now - (this.wasIn.get(place) ?? -Infinity) > PACE.outside) this.entered = { place, at: now };
      this.wasIn.set(place, now);
    }
    this.ground = here;
    const { entered } = this;
    if (!entered) return;
    if (now - entered.at > PACE.late) { this.entered = null; return; }
    if (quiet || !this.here || (this.words && !this.brief)) return;
    const first = !this.met.has(entered.place);
    this.met.add(entered.place); this.entered = null;
    if (this.sends(entered.place, me)) return;
    let line: WimLineId = HARD[entered.place].line;
    if (!first) do line = AT_STONES[this.stones++ % AT_STONES.length]!; while (line === this.warnedWith);
    this.warnedWith = line; this.murmur(wimText(line)); this.urgent = true;
  }
  /** It leads you in there itself, to the Mender or along its way to somewhere peaceful, so it doesn't warn you of that place. Where a fight waits at the end it still does. */
  private sends(place: HardId, me: Spot) {
    const { stage } = menderOf(this.game);
    if (HARD[place].line === 'warn.glow' && (stage === 'sent' || stage === 'asked')) return true;
    if (!this.leading || !(this.toMarket || PEACEFUL.has(this.next.id ?? ''))) return false;
    const { land } = this.game, { to, stop } = this.next, isIn = (s: Spot) => hardAt(land, s.x, s.z) === place || hardGround(land, s.x, s.z) === place, end = to ?? stop;
    return (end !== null && isIn(end)) || (this.route?.steps.some(s => apart(s, me) < ON_ITS_WAY && isIn(s)) ?? false);
  }
  private urgent = false;
  /** It is warning you at the old stones right now. That shows beside a small card too, because it would come too late after it. */
  get isWarning() { return this.words !== null && this.urgent; }
  private warnedWith: WimLineId | null = null; private lookedAt = -Infinity;
  /** Call for each picture. Says something before you walk into a place that is too hard for you, once for each, and gives that line then. hidden: something big lies over the world, not only a small card. */
  warns(now: number, quiet: boolean, hidden: boolean): WimLineId | null {
    const { game, warned } = this, me = game.me?.shown;
    if (me && now - this.lookedAt >= PACE.steps) { this.lookedAt = now; this.warnsAtStones(now, me, hidden); }
    if (me) this.fears(now, me, quiet);
    if (!warned || !me || quiet || this.words || !this.here || now - this.warnedAt < PACE.looks || Math.hypot(this.pace.x, this.pace.z) < PACE.strolls || this.isDanger(me)) return null;
    this.warnedAt = now;
    const { level } = standingOf(game), here = hardAt(game.land, me.x, me.z), speed = Math.hypot(this.pace.x, this.pace.z);
    for (const far of PACE.warns) {
      const x = me.x + this.pace.x / speed * far, z = me.z + this.pace.z / speed * far, place = hardAt(game.land, x, z);
      const line: WimLineId | null = game.land.map.mountain && mountainOf(game.land.map).veilAt(x, z) > 0 && !mistOf(game).light.has(game.you) && mistOf(game).clearedAt === null && !game.land.beyond(me.x, me.z) ? 'warn.mist' : place && place !== here && !this.free && !this.sends(place, me) && ((HARD[place] as HardPlace).level ?? 0) > level ? HARD[place].line : null;
      if (!line || warned.has(line)) continue;
      warned.add(line); this.murmur(wimText(line));
      return line;
    }
    return null;
  }

  private fearedAt = -Infinity; private peeredAt = -Infinity; private fears_ = 0;
  /** Says that enemies near you look scary, if they are much stronger than you and haven't seen you yet. */
  private fears(now: number, me: Spot, quiet: boolean) {
    if (now - this.peeredAt < PACE.looks) return;
    this.peeredAt = now;
    // What it says at the edge of a hard area is enough for a while.
    if (this.words && (this.urgent || this.warnedAt === now)) this.fearedAt = Math.max(this.fearedAt, now - PACE.scary.again + 45_000);
    if (quiet || this.words || !this.here || now - this.fearedAt < PACE.scary.again || this.isDanger(me)) return;
    const { game } = this, { level } = standingOf(game), fight = fightOf(game);
    for (const imp of fight.imps.values()) {
      if (!fight.standing(imp) || apart(imp, me) > PACE.scary.near || levelOfFoe(game.land, imp) < level + PACE.scary.above) continue;
      this.fearedAt = now;
      this.murmur(wimText(this.fears_++ % 2 ? 'scary.tough' : 'scary.guys'));
      return;
    }
  }

  /** It has only just begun, so a click was meant for something else. */
  get isNew() { return this.words !== null && this.said < 700; }
  forget() { this.step = this.words = this.route = this.found = null; this.next = { stop: null, line: null }; this.waiting = false; this.clear = 0; this.looked = -Infinity; this.told.clear(); this.idle = 0; this.off = false; this.settling = 0; }
  /** Whether you have beaten the Seamantis. Then it leads you only where the story goes on. */
  get free() { return isFree(this.game); }
  /** Whether it leads you: along the longer first trail, and after it to wherever the story sends you. */
  get leading() { return !followsNone() && (this.toMarket || (this.free ? this.next.stop !== null : this.step !== null)); }
  /** Whether it leads you to the ruined market. Then it sets off at once, with the last of its words about it. */
  /** The place it leads you to in the end, for the map. */
  get leadsTo(): { x: number; z: number } | null { return this.leading ? this.next.to ?? this.next.stop : null; }
  get toMarket() { return ledToMarket(this.game); }
  /** You follow a goal again after none, so it sets off at once. */
  resumes() { this.look(); this.off = true; }
  /** It floats here for a while, wherever you are, and so much larger than usual. See ui/features/mending.ts. */
  holds: { x: number; y: number; z: number; size: number } | null = null;
  /** It tells you something from beginning to end by itself: it floats calmly near you, says nothing else, and can't be talked to. See ui/features/mending.ts. */
  telling = false;
  /** It flies here and waits for you, however far you go. See ui/features/memory.ts. */
  awaits: { x: number; y: number; z: number } | null = null;
  /** You ride, so it flies there faster than your mount runs. */
  hurries = false;
  /** You are on ground of its own, the ruined market or the mountain. Tobias wants nobody to talk to it there until they are back: it stays with you, leads you and says what belongs to the story there, and keeps the rest for later. Only its memory of the market still waits for you to talk to it. */
  get keepsQuiet() { const { land, position: { x, z } } = this.game; return land.beyond(x, z) && !waitsToRemember(this.game); }
  /** Whether you can see it. */
  get here() { return this.clear > 0.5; }

  /** Call for each picture. asleep: you haven't woken up yet. quiet: something covers the screen that has to be read or solved first. */
  frame(now: number, elapsedMs: number, asleep: boolean, quiet: boolean) {
    const { game } = this, me = game.me?.shown, ms = Math.min(elapsedMs, 100), dt = ms / 1000;
    if (!me || asleep || !hasWim(game.land.ofKind('ruin'))) { this.clear = 0; this.words = this.swings = null; this.swingsOn(0, true); return; }
    const fight = fightOf(game), boss = fight.boss !== null && !fight.boss.resting, hides = boss || fight.isDown || revivedFor(fight, game.you, now) < REVIVE.gone;
    if (this.clear === 0 && !hides) this.place(this.beside(me));
    this.clear = Math.max(0, Math.min(1, this.clear + (hides ? -dt * 3 : dt * 1.2)));
    if (hides || this.telling || this.awaits || this.holds) this.swings = null;
    if (hides || this.isDanger(me)) this.foughtAt = performance.now();
    if (hides) { this.words = null; this.hails = false; }
    if (this.hails && this.here) { this.hails = false; this.hailed = performance.now(); this.call = { kind: 'hello', take: this.hellos++, at: this.hailed }; }
    // While something covers the screen it stays where it is headed, so that you see it fly off afterwards.
    if (!quiet && now - this.looked > PACE.looks) { this.looked = now; this.look(); }
    if (!quiet && !hides && !this.settles) this.idle += ms;
    if (!quiet && (!this.words || this.isLast)) this.settling -= ms;
    if (this.words) {
      // Whatever covers its words has to go first, and then they get all of their time.
      if (quiet) this.said = this.shown = 0; else { this.said += ms; this.shown += ms; }
      const read = reading(this.beats[this.beat] ?? '', this.brisk) + (!this.falters ? 0 : this.isLast ? PACE.faded : PACE.falters);
      if (this.shown > read && !this.isLast) this.skip();
      else if (this.brief && this.shown > (this.brisk ? read : PACE.stays)) this.hush();
      else if (!this.brief && !this.telling && this.shown > read && this.heard && apart(this.heard, me) > PACE.heardPast) this.hush();
      // It may be further off when you ask. Then it is done with its movement first, or nobody would see either.
      if (!this.telling && !this.swings && apart(this.at, me) > (this.brief ? PACE.hushesBrief : PACE.hushes)) this.hush();
    } else if (!quiet && !hides && !this.telling && this.here) this.greets(me);
    const stays = quiet || this.isDanger(me);
    this.callsBack(me, stays || hides);
    this.swingsOn(quiet ? 0 : dt, stays);
    const { awaits } = this;
    if (awaits) {
      const dx = awaits.x - this.at.x, dz = awaits.z - this.at.z, off = Math.hypot(dx, dz), step = off && Math.min(off, Math.min(this.hurries ? PACE.fastest : PACE.awaits, 1 + off * (this.hurries ? 4 : 2)) * dt) / off;
      this.at.x += dx * step; this.at.z += dz * step; this.at.y += (awaits.y + 0.09 * Math.sin(now * 0.0023) - this.at.y) * (1 - Math.exp(-dt * 7));
      this.going.x = this.going.z = 0; this.last = { x: me.x, z: me.z }; this.leads = true;
      this.beckons(me, ms, stays || hides);
      return;
    }
    const led = this.leads;
    this.follow(me, dt, stays);
    this.invite(me, led, stays || hides);
    // Whoever is still on Ondalo's beach sees where to go, and isn't called.
    this.beckons(me, ms, stays || hides || (this.next.id === TRADER && !this.strayed));
    const time = now / 1000, { holds } = this;
    if (holds) { const share = 1 - Math.exp(-dt * 5); this.at.x += (holds.x - this.at.x) * share; this.at.z += (holds.z - this.at.z) * share; this.at.y += (holds.y - this.at.y) * share; this.going.x = this.going.z = 0; return; }
    // Over a bridge, or just beside one, it flies as high over the floor as over the ground. Otherwise it would sink into the bridge.
    const floor = deckAt(this.game.land.map.wild?.decks, this.at.x, this.at.z, 1);
    this.at.y += (floor + 1.15 + 0.09 * Math.sin(time * 2.3) + 0.03 * Math.sin(time * 5.1 + 1) - this.at.y) * (1 - Math.exp(-dt * (this.telling ? PACE.calm : 7)));
  }

  /** You have left Ondalo's beach without the first talk. */
  private strayed = false;
  /** Then it comes to you, says so, and leads you back. Each of its rows comes once, some minutes apart, and after that it leads without words. */
  private callsBack(me: Spot, stays: boolean) {
    const { next: { id, stop } } = this, line = 'trader.back';
    this.strayed = id === TRADER && stop !== null && !isAroundTrader(this.game.land.map, stop, me);
    if (!this.strayed || stays || this.words || this.telling || !this.here || apart(this.at, me) > PACE.speaks) return;
    if (!this.isNews(line) || (this.told.get(line)?.times ?? 0) >= wimRows(line).length) return;
    this.chirp(line); this.off = true;
  }

  /** Says "Follow!" as it sets off for a place, once its loop and the flight ahead are done. Not for a few steps, and not again each time that it only came back for you. */
  private invite(me: Spot, led: boolean, stays: boolean) {
    const { next: { stop } } = this, now = performance.now(), last = this.invited;
    if (!this.leads || stays || !stop) { this.setsOff = false; return; }
    if (!led) this.setsOff = true;
    if (!this.setsOff || this.swings || !this.here || (this.call && now - this.call.at < PACE.spoken)) return;
    this.setsOff = false;
    if (apart(stop, me) - stop.aside < PACE.invites || this.isQuiet(now) || (last && apart(last.to, stop) < 1 && now - last.at < FOLLOWS_AGAIN.same)) return;
    this.invited = { to: { x: stop.x, z: stop.z }, at: now };
    this.call = { kind: 'follow', take: this.invites++, at: now };
  }
  /** It made a sound not long ago, so it makes none by itself now. */
  private isQuiet(now: number) { return this.call !== null && now - this.call.at < QUIET; }
  /** While it waits for you on the way, it calls you once or twice, and wiggles: first "C'mon!", and then it sighs. */
  private beckons(me: Spot, ms: number, stays: boolean) {
    const { at, spot } = this;
    if (!this.leads || apart(at, spot) > PACE.moved) { spot.x = at.x; spot.z = at.z; this.lingers = this.called = 0; }
    if (!this.leads || stays || this.words || !this.here || apart(at, me) < PACE.calls) return;
    this.lingers += ms;
    const next = CALLS[this.called];
    const now = performance.now();
    if (!next || this.lingers < next || this.isQuiet(now)) return;
    const urges = this.called === 0 && now - this.urged > FOLLOWS_AGAIN.cmon;
    this.called++;
    if (urges) this.urged = now;
    this.call = { kind: urges ? 'cmon' : 'sigh', take: this.calls++, at: now };
  }

  /** What comes next now. Something new gives you time again, and so does each thing that you gather while that is what it is about. */
  private look() {
    const { game, next: before } = this, next = this.next = nextFor(game, before.stop), had = JSON.stringify(game.bag);
    const isNew = (next.line !== before.line || next.id !== before.id) && !(next.stop && before.stop && apart(next.stop, before.stop) < 1);
    if (isNew || (!next.stop && had !== this.had)) { this.idle = 0; this.off = false; }
    // The door is open now, so that it is shut need not stand there any longer.
    if (before.line !== next.line && (before.line === 'market.door' || before.line === 'beach.gate') && this.words && wimRows(before.line).includes(this.words.text)) this.hush();
    this.had = had;
    const { level } = standingOf(game);
    // The next time you can level up it may say so again.
    if (level !== this.level) { this.level = level; for (const id of ONCE) this.told.delete(id); }
  }
  /** By itself it says a line with several rows again only much later, and any other once. */
  private isNews(line: WimLineId) { const told = this.told.get(line); return !told || (wimRows(line).length > 1 && performance.now() - told.at > PACE.again); }
  /** Whether both of you are right at the place that its short thing is about. */
  private isAt(stop: Stop, me: Spot) { return (apart(this.at, this.clearOf(this.besideTrunks(this.by(stop)), me)) < 1.2 || (this.post !== null && apart(this.at, this.post) < 1.2)) && (apart(this.at, me) < PACE.speaks || apart(stop, me) - stop.aside < PACE.edge); }
  /** Says its short thing to whoever comes close to where it hovers. */
  private greets(me: Spot) {
    const { next: { stop, line } } = this;
    if (!line || this.keepsQuiet || !this.isNews(line) || (stop && !this.isAt(stop, me))) return;
    if ((stop ? this.off || this.waiting : this.idle > PACE.mutters) && !this.isDanger(me)) this.chirp(line);
  }

  /** An enemy that wants to fight is near. The Seamantis asleep in her silk is none. */
  private isDanger(me: Spot) { const fight = fightOf(this.game), foe = fight.nearest(me.x, me.z, PACE.angry, true); return foe !== null && !(foe === fight.boss && fight.boss.resting); }
  private place(at: Spot) { this.at.x = at.x; this.at.z = at.z; this.going.x = this.going.z = 0; this.jumps++; }
  /** Beside and a little behind you, whichever way you walk. */
  private beside(me: Spot): Spot { const a = this.heading + 2.2; return { x: me.x + Math.sin(a) * PACE.beside, z: me.z + Math.cos(a) * PACE.beside }; }

  private follow(me: Spot, dt: number, stays: boolean) {
    const walked = { x: me.x - this.last.x, z: me.z - this.last.z }, narrow = innerWidth < innerHeight;
    if (Math.hypot(walked.x, walked.z) > 0.01) { const to = Math.atan2(walked.x, walked.z), turn = Math.atan2(Math.sin(to - this.heading), Math.cos(to - this.heading)); this.heading += turn * (1 - Math.exp(-dt * 4)); }
    const fresh = 1 - Math.exp(-dt / PACE.sense);
    for (const axis of ['x', 'z'] as const) this.pace[axis] += (Math.max(-PACE.fastest, Math.min(PACE.fastest, walked[axis] / Math.max(dt, 0.001))) - this.pace[axis]) * fresh;
    this.last = { x: me.x, z: me.z };
    const { next: { stop }, at, going } = this, far = stop ? Math.max(0, apart(stop, me) - stop.aside) : Infinity;
    this.waiting = far < (narrow ? (this.waiting ? PACE.leavesNarrow : PACE.waitsNarrow) : this.waiting ? PACE.leaves : PACE.waits);
    const { leading } = this;
    if (stop && leading && !this.settles && (far < PACE.joins || this.idle > (this.next.id === 'explore' || this.strayed ? PACE.keen : PACE.patience) || (this.toMarket && (!this.words || this.isLast)))) this.off = true;
    if (leading) this.waiting = false;
    const wants = leading && stop !== null && this.off && !this.telling && !(this.next.id === TRADER && this.isDanger(me));
    this.unseen = wants && !this.inView ? this.unseen + dt : 0;
    this.coming = this.fetches ? this.coming + dt : 0;
    // A trunk beside you can keep it further off than that. Once it rests in sight, it has come back all the same.
    this.fetches = wants && (this.unseen > PACE.unseen || (this.fetches && apart(at, me) > PACE.fetched && !(this.coming > PACE.comes && this.inView && Math.hypot(going.x, going.z) < 0.3)));
    // After the first trail you may well have something else in mind, so it gives you time again.
    if (this.fetches && this.free && !this.toMarket && performance.now() - this.foughtAt > PACE.fought) { this.off = false; this.idle = 0; }
    const leads = this.leads = wants && !this.fetches, to = leads ? this.lead(me, stop, narrow, dt) : this.telling ? this.standBy(me) : !stays && stop && this.waiting ? this.by(stop) : this.words ? this.standBy(me) : this.beside(me), goes = this.clearOf(leads && this.passes ? to : this.besideTrunks(leads ? to : this.besideSign(to, me)), me);
    if (!leads) {
      // A search that isn't done goes on when it leads again. A long one would never end otherwise.
      if (this.route?.found) this.route = null;
      // It comes back to you, and you see it come.
      const off = apart(at, me);
      if (off > PACE.returns + 2) this.place({ x: me.x + (at.x - me.x) / off * PACE.returns, z: me.z + (at.z - me.z) / off * PACE.returns });
    }
    // A spring that never swings past.
    const w = this.telling ? PACE.calm + (PACE.pull - PACE.calm) * Math.min(1, Math.hypot(this.pace.x, this.pace.z) / PACE.walks) : PACE.pull;
    // It loops, flies ahead and floats back from one spot, so that you can read its words, and only then sets off. Whoever walks on already isn't kept waiting.
    if (leads && this.swings && Math.hypot(this.pace.x, this.pace.z) < PACE.moves) { going.x = going.z = 0; return; }
    for (const axis of ['x', 'z'] as const) {
      going[axis] += ((goes[axis] - at[axis]) * w * w - 2 * w * going[axis]) * dt;
      going[axis] = Math.max(-PACE.fastest, Math.min(PACE.fastest, going[axis]));
      at[axis] += going[axis] * dt;
    }
  }
  /** The trees around the last few places it was asked about, because there are thousands: around Wim, and around where it leads, which is far away. Each is looked up again only after some tiles. */
  private trees: { x: number; z: number; map: unknown; near: Scenery[] }[] = [];
  private trunksAt(spot: Spot) {
    const { map, felled } = this.game.land;
    let here = this.trees.find(t => t.map === map && apart(t, spot) <= PACE.trees);
    if (!here) { here = { x: spot.x, z: spot.z, map, near: map.scenery.filter(s => apart(s, spot) < PACE.trees * 2 + 12) }; this.trees = [here, ...this.trees.slice(0, 5)]; }
    return trunksOver(here.near, felled, spot, 1.15);
  }
  /** The same spot, or one left of an old puzzle's tablet and of whoever stands there, because Wim would cover the words otherwise. Right of it lies the puzzle. */
  private besideSign(spot: Spot, me: Spot): Spot {
    for (const old of oldOn(this.game.land.map)) {
      if (Math.abs(old.x - spot.x) > 12 || Math.abs(old.z - spot.z) > 12) continue;
      const sign = signOf(old), x = spot.x - sign.x, z = spot.z - sign.z, across = x * RIGHT.x + z * RIGHT.z;
      if (Math.abs(across) >= 1.25 || Math.abs(x * UP.x + z * UP.z) >= 1.9) continue;
      // An upright phone has no room left of you, so it stays in sight in front of the tablet there, far enough that its bubble covers neither you nor the words.
      if (innerWidth < innerHeight) { const far = 5.5 / Math.hypot(UP.x, UP.z); return { x: sign.x - UP.x * far, z: sign.z - UP.z * far }; }
      const mine = (me.x - sign.x) * RIGHT.x + (me.z - sign.z) * RIGHT.z, by = Math.min(-1.25, mine - 0.85) - across;
      return { x: spot.x + by * RIGHT.x, z: spot.z + by * RIGHT.z };
    }
    return spot;
  }
  /** The same spot, or one to the side of the trunk that would hide Wim there. It takes the side where it is already. Becca doesn't want it to stop behind one, but on its way it flies straight past (`passes`), because dodging each one looked like zigzagging. */
  private besideTrunks(spot: Spot): Spot {
    const at = this.pastTrunks(spot, 0);
    if (at === spot || isOver(this.game.land, spot, at)) return at;
    // Over a cliff or water on that side. Rather behind the trunk than there.
    const other = this.pastTrunks(spot, -Math.sign((at.x - spot.x) * RIGHT.x + (at.z - spot.z) * RIGHT.z));
    return isOver(this.game.land, spot, other) ? other : spot;
  }
  private pastTrunks(spot: Spot, side: number): Spot {
    let at = spot;
    for (let tries = 0; tries < 3; tries++) {
      const [trunk] = this.trunksAt(at);
      if (!trunk) return at;
      const { across, wide } = trunk, mine = (this.at.x - at.x) * RIGHT.x + (this.at.z - at.z) * RIGHT.z + across;
      side ||= Math.sign(Math.abs(mine) > 0.1 ? mine : across) || 1;
      const by = side * (wide + 0.05) - across;
      at = { x: at.x + RIGHT.x * by, z: at.z + RIGHT.z * by };
    }
    return at;
  }
  /** The same spot, or one beside what you time your blows by, if Wim would cover that from there. It goes to the side where you aren't. */
  private clearOf(spot: Spot, me: Spot): Spot {
    // At the stacked stones you stand right beside the sign, and so would Wim, over its words. It waits on the sign's other side.
    if (stacking.near && !stacking.solved) return { x: me.x - RIGHT.x * PACE.bySign, z: me.z - RIGHT.z * PACE.bySign };
    const clear = keepClear(this.game); if (!clear) return spot;
    const { at, half, low, high } = clear, across = (s: Spot) => (s.x - at.x) * RIGHT.x + (s.z - at.z) * RIGHT.z;
    const u = across(spot), v = (spot.x - at.x) * UP.x + (1.15 - at.y) * UP.y + (spot.z - at.z) * UP.z, wide = half + PACE.apart;
    if (Math.abs(u) >= wide || v < low - PACE.apart || v > high + PACE.apart) return spot;
    const mine = across(me), side = Math.abs(mine) > 0.3 ? -Math.sign(mine) : Math.sign(across(this.at)) || 1, by = side * wide - u;
    return { x: spot.x + RIGHT.x * by, z: spot.z + RIGHT.z * by };
  }
  /** To your right on the screen, or on the left where something is in the way. */
  private standBy(me: Spot): Spot {
    const spots = [1, -1].map(side => ({ x: me.x + RIGHT.x * PACE.talks * side, z: me.z + RIGHT.z * PACE.talks * side }));
    return spots.find(s => this.game.land.isFree(s.x, s.z)) ?? spots[0]!;
  }
  /** Where it hovers: to the right of the place, and on an upright screen, which would cut it off there beside a puzzle, up and to the right. */
  private by(stop: Stop): Spot {
    const { land } = this.game, key = `${stop.x} ${stop.z} ${stop.aside} ${innerWidth < innerHeight}`;
    // To the left where that is over water or a cliff, and else right over the place.
    if (this.side?.key !== key) this.side = { key, at: [1, -1].map(side => this.asideOf(stop, side)).find(at => isOver(land, stop, at) || (stop.aside > 1.5 && isOver(land, at, at))) ?? { x: stop.x, z: stop.z } };
    return this.side.at;
  }
  private side: { key: string; at: Spot } | null = null;
  private asideOf({ x, z, aside }: Stop, side: number): Spot {
    const isWide = aside > 1.5 && innerWidth < innerHeight, right = side * aside * (isWide ? 0.55 : 1), up = isWide ? aside : 0;
    return { x: x + RIGHT.x * right - DOWN.x * up, z: z + RIGHT.z * right - DOWN.z * up };
  }
  /** Which steps of the way you can walk straight to. Kept for a moment while you stand still, because a door or a tree can change it. */
  private readonly straights = { steps: null as readonly Spot[] | null, x: 0, z: 0, left: 0, answers: new Map<number, boolean>() };
  /**
   * Where to go for now on its way there, along the paths, as you would walk. It is never out of your sight unless you walk away:
   * it goes to the farthest spot of the way that is near you and has no treetop in front of it, and waits there. As soon as you walk its way it goes on, and keeps ahead of you until you stop or turn away.
   */
  private lead(me: Spot, stop: Stop, narrow: boolean, dt: number): Spot {
    this.passes = false; this.post = null;
    const { at } = this, { land } = this.game, to = this.by(stop), leash = narrow ? PACE.leashNarrow : PACE.leash, gap = narrow ? PACE.gapNarrow : PACE.gap;
    /** How far from you that is, as your screen shows it. */
    const seenFar = (s: Spot) => { const x = s.x - me.x, z = s.z - me.z; return Math.hypot((x * RIGHT.x + z * RIGHT.z) * (narrow ? PACE.aslant : 1), x * DOWN.x + z * DOWN.z); };
    // Whoever is nearly there needs no waiting for.
    const isThere = apart(me, stop) - stop.aside < PACE.joins;
    // Whoever goes another way, or past the place, doesn't lose it: it leaves its post and comes along.
    if (!isThere && seenFar(at) > (narrow ? PACE.partedNarrow : PACE.parted) && !this.isToward(me, at)) { this.fetches = true; this.route = null; return this.beside(me); }
    if (apart(at, to) < PACE.lands && (isThere || seenFar(to) < leash) && isOver(land, at, to)) { this.route = null; return to; }
    // You went ahead another way, so it catches up and leads on from there.
    if (apart(at, me) > leash + PACE.gap + 2 && apart(me, stop) < apart(at, stop) - 2) { this.route = null; return this.beside(me); }
    if (!this.route || apart(this.route.to, to) > 0.5) { this.route = new Route(land, me, to, this.found && apart(this.found.to, to) <= 0.5 ? [this.found] : this.toMarket ? waysAhead(this.game.landName) : []); this.from = { x: me.x, z: me.z }; this.along = this.goal = this.reached = this.rested = 0; this.clearest.clear(); }
    const { route } = this;
    if (!route.found) { route.search(Math.max(1.5, Math.min(6, dt * 80))); if (!route.found) return this.beside(me); if (route.arrives) this.found = route; }
    // Nobody gets there now, as while a door is shut. It stays with you, rather than lead you to a cliff, and looks again once you are somewhere else.
    if (!route.arrives) { if (apart(this.from, me) > PACE.looksAgain) this.route = null; return this.beside(me); }
    const { steps } = route;
    let best = Infinity;
    steps.forEach((s, i) => { const far = apart(s, at); if (far < best - 0.01) { best = far; this.along = i; } });
    // It has lost the way, so it looks for another.
    if (best > PACE.strays) { this.route = null; this.fetches = true; return this.beside(me); }
    // A trunk can hold it aside of the way, short of where it goes. Once it rests there it counts as there, or it would wait for good.
    this.rested = this.along < this.goal && Math.hypot(this.going.x, this.going.z) < 0.3 ? this.rested + dt : 0;
    if (this.rested > PACE.rests) this.reached = this.goal;
    this.along = Math.max(this.along, Math.min(this.reached, this.goal));
    /** Whether you can walk straight to that step. People go to Wim and not along its way, so around a bend it would call them against a cliff. */
    const known = this.straights;
    if (known.steps !== steps || known.x !== me.x || known.z !== me.z || (known.left -= dt) <= 0) { known.steps = steps; known.x = me.x; known.z = me.z; known.left = 0.2; known.answers.clear(); }
    const straight = (i: number) => { let is = known.answers.get(i); if (is === undefined) known.answers.set(i, is = strolls(land, me, steps[i]!)); return is; };
    // How far along the way you are yourself, if you are on it. A step behind a wall or a cliff isn't where you are, however near.
    const around = steps.flatMap((s, i) => { const far = apart(s, me); return far < PACE.strays ? [{ i, far }] : []; }).sort((a, b) => a.far - b.far), mine = (around.find(({ i }) => straight(i)) ?? around[0])?.i ?? -1;
    /** The nearest it leads while you can't walk straight any further. With a rock right before you that is the step beside it, or it would hover behind the rock for good. */
    const nearest = mine >= 0 && mine + 1 < steps.length && apart(steps[mine]!, me) > 1 && !straight(mine + 1) ? mine : mine + 1;
    const follows = !isThere && this.isFollowed(me, mine), speed = Math.hypot(this.pace.x, this.pace.z);
    // You are on your way somewhere else. It stays beside you, and shows you the way once you stop or turn.
    if (!isThere && !follows && speed >= PACE.moves && this.goal === 0) return this.beside(me);
    if (isThere) this.goal = steps.length - 1;
    else if (follows) {
      for (let i = Math.max(this.along, mine, this.goal) + 1; i < steps.length && seenFar(steps[i]!) <= (narrow ? PACE.leadNarrow : PACE.lead) && (i <= nearest || straight(i)); i++) this.goal = i;
    } else if (this.followed && !this.isClear(this.goal)) {
      // You stopped while it was under a treetop, so it waits at the closest spot where you see it, or else right beside you.
      const seen = steps.map((_, i) => i).filter(i => i > mine + 1 && seenFar(steps[i]!) <= leash + gap && this.isClear(i) && straight(i)).sort((a, b) => Math.abs(a - this.goal) - Math.abs(b - this.goal))[0];
      this.goal = seen ?? Math.min(steps.length - 1, mine + 2);
    } else if (speed < PACE.moves && mine >= 0 && this.goal > nearest && !straight(this.goal)) {
      // Something is between you by now, so it comes back to where you can walk to it.
      let i = this.goal - 1;
      while (i > nearest && !straight(i)) i--;
      this.goal = this.reached = i;
    } else if (speed < PACE.moves && (this.goal === 0 || mine > this.along || apart(at, me) < (narrow ? PACE.followsNarrow : PACE.follows))) {
      const from = Math.max(this.goal, this.along, mine);
      let clear = -1;
      for (let i = from + 1; i < steps.length; i++) {
        const far = seenFar(steps[i]!);
        if (far > leash + gap) break;
        if (i > nearest && !straight(i)) break;
        if ((far <= leash || clear < 0) && this.isClear(i)) { clear = i; if (far > leash) break; }
      }
      if (clear >= 0) this.goal = clear;
      // Treetops hide all of the way that is near. It sets off anyway, a little at a time, or nobody would know which way to go.
      else if (this.goal <= Math.max(this.along, mine)) { const last = steps.length - 1, next = [3, 2].map(on => Math.min(last, from + on)).find(i => seenFar(steps[i]!) <= leash && straight(i)); this.goal = next ?? Math.min(last, straight(Math.min(last, from + 1)) ? from + 1 : nearest); }
    }
    this.followed = follows;
    if (this.goal < this.along) return steps[Math.max(this.goal, this.along - 3)]!;
    // With quick boots you would catch up with it otherwise.
    const ahead = follows ? Math.max(PACE.ahead, speed * 2.6 / PACE.pull) : PACE.ahead;
    let i = this.along;
    for (let far = 0; far < ahead && i < this.goal; i++) far += apart(steps[i + 1]!, steps[i]!);
    // Straight across a bend would take it over water or a cliff.
    while (i > this.along + 1 && !isOver(land, at, steps[i]!)) i--;
    // Where the way ends it flies on to its place, but only as far as people could.
    if (i >= steps.length - 1) return isOver(land, steps[i]!, to) ? to : this.post = steps[i]!;
    this.passes = follows || i < this.goal;
    return steps[i]!;
  }
  /** Whether you walk its way: toward it, or along the way that it leads. */
  private isFollowed(me: Spot, mine: number): boolean {
    const { route, at } = this, { steps } = route!;
    return [at, steps[Math.min(steps.length - 1, Math.max(mine, 0) + 3)]!, steps[Math.min(steps.length - 1, this.along + 3)]!].some(to => this.isToward(me, to));
  }
  private isToward(me: Spot, to: Spot): boolean {
    const { pace } = this, speed = Math.hypot(pace.x, pace.z), far = apart(to, me);
    return speed >= PACE.moves && far > 0.5 && ((to.x - me.x) * pace.x + (to.z - me.z) * pace.z) / far / speed > PACE.toward;
  }
  /** Whether you would see it at this step of the way, with a little room above it. */
  private isClear(i: number): boolean {
    let is = this.clearest.get(i);
    if (is === undefined) this.clearest.set(i, is = [0.4, 1.2, 2].every(high => !isHidden(this.game.land, this.route!.steps[i]!, high)) && !this.trunksAt(this.route!.steps[i]!).length);
    return is;
  }
}

const COMPANIONS = new WeakMap<Game, Companion>();
export function companionOf(game: Game): Companion {
  let mine = COMPANIONS.get(game);
  if (!mine) COMPANIONS.set(game, mine = new Companion(game));
  return mine;
}
