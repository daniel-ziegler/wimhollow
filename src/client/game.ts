// What this browser believes about the world: you, moved at once, and everyone else, a moment behind.
import type { SickleId } from '../rules/crops';
import { layGardens } from './fencing';
import { standsOn } from './market-place';
import { STEP_MS, STEPS_PER_MESSAGE } from '../rules/config';
import type { Thing } from '../rules/things';
import { Land, type Body, type Move } from '../rules/land';
import { grownBag, itemInfo, NOTHING_WORN, type ItemId, type Items, type RecipeId, type Worn } from '../rules/items';
import type { Packed } from '../rules/features/bag';
import { EMPTY_BAR, type Bar } from '../rules/slots';
import type { GearNews } from '../rules/features/gear';
import type { LookNews, Picks } from '../rules/features/look';
import type { OutfitId, OutfitNews } from '../rules/features/outfits';
import { LANDS, type LandName } from '../rules/lands';
import type { WorldMap } from '../rules/map';
import type { Outfit } from './view/explorer';
import type { ClientMessage, PlayerInfo, ServerMessage } from '../rules/protocol';
import { Behind } from './behind';
import { outfitFrom } from './wardrobe';
import { round as tidy } from '../rules/numbers';

export interface Spot { x: number; z: number }
interface Sample extends Body { tick: number }
/** hand: what they took from the item bar, which stays in their fist. holds: a weapon they wear on their back. drawn: 0 while it is there, 1 when it is in their hand, and between while it moves. flash: how white they are from a hit, up to 1. blush: how red that is instead, only on you. ring: how red the ring at your feet is. */
export interface Person { /** How large they are, 1 if left out, and how hidden, from 0 to 1, see view/features/powers.ts. */ size?: number; veil?: number; blush?: number; ring?: number; /** Where they were until just now, to show them evenly. */ past?: Sample[]; /** Counts their blows, so that the picture knows when a new one begins. */ blow?: number; /** How far they are in it, in milliseconds, while it lasts. */ blown?: number; id: number; name: string; look: number; /** What they picked, and how that is drawn, in place of the cloak that goes with `look`. */ picks?: Picks; outfit?: Outfit; /** An outfit over their own clothes, which hides all of them but the face. */ wears: OutfitId | null; /** Their own screen for choosing a look is open, which shows them without it. */ picking?: boolean; samples: Sample[]; /** They are somewhere else at once, which the next news of their steps says. What they do there began as it came, so they are shown there then, and not a moment later as usual. */ leaps?: boolean; /** They came out of a break of the connection this many milliseconds ago or less, so they glide to where they are. */ glides?: number; shown: Body; walking: boolean; pose: Pose | null; /** How far their figure leans away from where they stand, in tiles. The camera doesn't go along. */ lunge?: { readonly x: number; readonly z: number } | null; hand: ItemId | null; /** What is in that fist for a moment instead, such as while they eat. */ shows?: ItemId | null; /** How much is left of what is in that fist, from 0 to 1, or all of it. */ left?: number; /** How many waterings are in their pail. */ water?: number; /** Their sickle at its best, once a whetstone has given it another blade. */ sharp?: SickleId | null; /** Whether the weapon they hold is only light. */ ethereal?: boolean; /** How much bigger than usual their weapon is. */ giant?: number; holds: ItemId | null; /** They threw what they hold, and it isn't back yet. */ empty?: boolean; drawn: number; flash: number; /** Whether they were seen turning on the spot, as only a mouse makes people do. */ aims: boolean; /** A shield on their arm: how far it is raised, from 0 to 1, and how hard it was just hit. */ shield: { up: number; hit: number } | null; /** What hangs from their free hand or lies in it: an off-hand other than a shield or a quiver. */ off: ItemId | null; /** The quiver on their back. */ quiver: ItemId | null; /** What part of their health they have, as a friend sees it. */ well: number }
/** How a feature holds someone for a moment, such as while they punch. Only for looks. turn: which way they face. lean: forward, in radians. lie: 1 is flat on their back.
 * twist: the body turned at the hips, with the left shoulder forward. drop: how far they crouch. stride: the left foot set forward, or with less than 0 the right one.
 * blade: where a held thing points, see Blade. It takes over the first arm.
 * arms: the left and the right one. up: 1 holds the hand in front of them. out: 1 throws it forward, and less than 0 draws it back. */
export interface Pose { /** Both feet stay on the ground as they are, however the body turns (mining/footing.ts). turn: which way they point, much: how far they are set up like that, from 0 to 1. steps: how far they are in a step closer, one foot after the other. x, z: how far the body is from between them, in tiles of the world. */ planted?: { turn: number; much: number; steps: number; x: number; z: number }; /** In which color they dissolve, if not into light. */ goneTo?: number; /** How much of a blow this is, from 0 to 1. Only a blow may take a weapon into the ground. */ strikes?: number; /** How much of `turn` is the body turning around in a swing, in radians. */ spin?: number; /** How much their eyes stay in one place while they spin, 1 if left out. A fast, heavy spin takes the head along. */ spots?: number; /** How far the head looks ahead of the body as they turn around, in radians. */ seeks?: number; /** Their eyes are closed. */ asleep?: boolean; turn?: number; lean?: number; lie?: number; twist?: number; drop?: number; /** How far they fold forward at the waist, and less than 0 arches the back, in radians. */ bend?: number; /** How high both feet are off the ground, in the figure's own units. */ hop?: number; /** How much their feet trail behind them in the air, from 0 to 1. */ flies?: number; stride?: number; arms?: readonly [Arm, Arm]; blade?: Blade; /** They hold what they carry in front of them with both hands, one on each side: how far ahead of their feet and how high, in the figure's own units, and how far it tips forward, in radians. much: 0 for arms that hang and 1 for hands on it. */ both?: { ahead: number; high: number; tip: number; much: number }; /** How far they step forward for as long as it lasts, in tiles. */ step?: number; more?: More; /** How high they float, in tiles. */ lift?: number; /** They are in a boat or on their way in or out: `lift` is then how high their feet are over the water, whatever ground or bridge is there. */ afloat?: boolean; /** How much they glow in Wim's light blue, from 0 to 1. */ glow?: number; /** How much of them has dissolved, from 0 to 1. Whatever is left is one light blue shape. */ gone?: number }
export interface Arm { up: number; out: number }
/** What the ways of moving on trial add to a pose (view/moves/). side: tipped to the side. x, z: how far the body is beside and ahead of the feet. give: how far it is pressed together, or stretched below 0. head: turned, leaning and tipped on top of the body.
 * free: where the other arm points, as for a blade, and how much it does. feet: the left and the right one, from where they usually stand: beside, up, ahead and turned. Lengths are in the figure's own units. */
export interface More { /** How far the chest is open: the shoulders go apart and the chest gets wider. */ open?: number; side: number; x: number; z: number; give: number; head: readonly [number, number, number]; free: { yaw: number; elev: number; far: number; much: number }; feet: readonly [Foot, Foot] }
type Foot = readonly [x: number, y: number, z: number, turn: number];
/** The arm with a sword, seen from the way the person faces, however far the body has turned. yaw: to the side, and less than 0 is the sword's own side.
 * elev: up from level. wrist: how far the blade is folded up from the arm. roll: turned about its own length. far: how much the arm stretches, 1 is not at all. glow: how much it shines, up to 1, and light: in which color. */
export interface Blade { yaw: number; elev: number; wrist: number; roll: number; far: number; glow?: number; light?: string; /** How much the arm swings along with the steps, from 0 to 1. */ loose?: number;
  /** For a sword that both hands hold: which way the arms point. Then yaw and elev are only the blade's. */
  hands?: { yaw: number; elev: number };
  /** For the Silver Staff: how far the hands have slid down from its middle to its end, in tiles. */
  slide?: number;
  /** For the Silver Spear: how far both hands hold it across the body with the elbows in, whatever the rest says, from 0 to 1. */
  relaxed?: number;
  /** For an axe or a pickaxe: how far up its handle the other hand holds it, in tiles from the first one, and how firmly, from 0 to 1. */
  second?: { at: number; firm: number };
  /** For two short blades: the one in the other hand, as seen from its own side of the body in the same angles. More than 0 is its own side. */
  other?: { yaw: number; elev: number; roll: number; far: number; hands: { yaw: number; elev: number } };
  /** For a bow. straight: how far it points the way the person faces, wherever the arm goes, from 0 to 1. pull: how far the string is back, up to 1, and below 0 it swings through. fingers: how firmly the other hand holds the string, from 0 to 1. */
  straight?: number; pull?: number; /** How far the top of a bow is tipped forward by a shot, in radians. Otherwise it stands upright. */ kicks?: number; fingers?: number; /** Its elbow: how far it runs ahead of the hand on the way back, in tiles, how high it is, from 0 to 1, and how far it goes around behind the back. */ elbow?: readonly [ahead: number, high: number, behind?: number]; /** Where that hand is when it isn't on the string: tiles behind, above and beside the grip. */ hand?: readonly [number, number, number] }

/** How far behind the newest news others are shown, in steps. Hides uneven arrival. */
const BEHIND = 2.5;
/** At most this much longer on an uneven connection, in milliseconds. */
const MOST_BEHIND = 250;
/** How softly people move then, at most, in milliseconds. */
const SOFTEST = 110;
/** Someone who would go further than `from` tiles in a millisecond glides there instead, for so many milliseconds. Further than `most` they are simply there. */
export const CATCH_UP = { from: 0.027, most: 7, lasts: 450 };
/** Someone's own steps can come late too. After a break of up to this many steps they are shown walking on through it, and not standing and then rushing. */
const WALKS_ON = 9;
/** Someone who stands still tells the others that they turned at most this often, in milliseconds, and only if they turned this far. */
const TELL_TURN = { every: 250, from: 0.12 };

const turn = (from: number, to: number, share: number) => {
  const gap = ((to - from + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
  return from + gap * share;
};

export class Game {
  land: Land;
  readonly people = new Map<number, Person>();
  you = 0;
  /** Yours. Only in worlds with the prototype's features, like the recipes that the group knows. */
  private carried: Readonly<Items> = {}; private larger = 1;
  get bag() { return this.carried; }
  set bag(bag: Readonly<Items>) { this.carried = grownBag(bag, this.larger); }
  /** How many times as many gathered things fit in one of your stacks. */
  set grows(times: number) { if (times === this.larger) return; this.larger = times; this.bag = this.carried; }
  /** What is in the slots of the bar, as the rules last said. */
  bar: Bar = EMPTY_BAR;
  /** What you wear, as the rules last said. */
  worn: Worn = NOTHING_WORN;
  /** What was in each of those slots before. They may not have it any more. */
  lastWorn: Worn = NOTHING_WORN;
  /** The outfits that you have. */
  outfits: readonly OutfitId[] = [];
  readonly recipes = new Set<RecipeId>();
  /** Of recipes that came while you play and weren't your find: which friend's it was. */
  readonly foundBy = new Map<RecipeId, number>();

  /** Where your own steps have taken you, ahead of the server. */
  private body: Body = { x: 0, z: 0, facing: 0, story: 0 };
  private before: Body = { x: 0, z: 0, facing: 0, story: 0 };
  /** Leftover from a correction, faded out so you don't jump. */
  private slip = { x: 0, z: 0, vx: 0, vz: 0 };
  private pending: { seq: number; move: Move }[] = [];
  private outbox: Move[] = [];
  private seq = 0;
  private spare = 0;
  /** Which way your mouse makes you look, whichever way you walk. Null without a mouse: then you look where you walk. */
  face: number | null = null;
  /** Just after you begin or stop looking at the mouse this is 1 and falls to 0. You turn slower then, so that you don't snap from one to the other. */
  private settling = 0;
  private aimed = false;
  /** The way you last wanted to walk, or null when standing. */
  way: Move | null = null;
  /** Called with each thing that has just come into the world, and not with those that were there as it opened. */
  justPut: ((thing: Thing) => void) | null = null;
  /** Called with each thing just before it leaves the world. */
  justGone: ((thing: Thing) => void) | null = null;
  /** The steps that an attack still pulls you. */
  private pulls: (readonly [number, number])[] = [];
  /** They go through trees. */
  private through = false;
  /** What the others last heard of it. */
  private told: { face: number | null; at: number } = { face: null, at: 0 };
  private clock: number | null = null; // server tick minus local time in steps
  corrections = 0;
  /** How much longer than usual everybody else is shown behind, in milliseconds. */
  get waits() { return this.behind.extra; }
  /** So much later than the news of it everybody else is shown walking, in milliseconds. */
  get showsLate() { return BEHIND * STEP_MS + this.behind.extra; }
  /** Where someone stands once they are shown where the last news has them, and in how many milliseconds that is: none for you, and for whoever is there already. What they do there shouldn't begin on the way. */
  arrival(person: Person): { at: Body; ms: number } {
    const at = person.id === this.you ? undefined : person.samples.at(-1);
    return at && Math.hypot(at.x - person.shown.x, at.z - person.shown.z) > 0.15 ? { at, ms: this.showsLate } : { at: person.shown, ms: 0 };
  }
  private readonly behind = new Behind(MOST_BEHIND);

  private map: WorldMap;

  constructor(public landName: LandName, private readonly send: (message: ClientMessage) => boolean, /** Whether this world has gear, roles and levels. */ readonly gear = false, /** Whether it begins with the longer first trail. */ readonly intro = false, /** The land, if it was made ahead. */ made: WorldMap | null = null) {
    this.map = made ?? LANDS[landName]();
    layGardens(this.map); standsOn(this.map);
    this.land = new Land(this.map);
  }

  get me() { return this.people.get(this.you); }
  /** Where you are by the rules, as opposed to where you're drawn. */
  get position(): Body { return this.aboard > 0 && this.me ? this.me.shown : this.body; }
  /** Where you are drawn. `position` goes in steps, so a label or light over you that follows that would shake. */
  get drawnAt(): { x: number; z: number } { return this.me?.shown ?? this.body; }

  receive(m: ServerMessage, now: number) {
    switch (m.t) {
      case 'welcome':
        // An older world may stand on older land than new ones do.
        if (m.wild && m.wild.land !== this.landName) { this.landName = m.wild.land; this.map = LANDS[m.wild.land](); layGardens(this.map); standsOn(this.map); }
        this.land = new Land(this.map, m.objects, m.wild);
        for (const thing of m.adventure?.things ?? []) this.land.putThing(thing);
        this.bag = m.adventure?.bag ?? {}; this.bar = EMPTY_BAR;
        this.worn = NOTHING_WORN; this.lastWorn = NOTHING_WORN;
        this.outfits = [];
        this.recipes.clear();
        for (const recipe of m.adventure?.recipes ?? []) this.recipes.add(recipe);
        this.people.clear();
        this.you = m.you;
        this.clock = m.tick - now / STEP_MS; this.behind.clear();
        this.pending = []; this.outbox = []; this.seq = 0; this.spare = 0; this.slip = { x: 0, z: 0, vx: 0, vz: 0 }; this.told = { face: null, at: 0 }; this.pulls = [];
        for (const p of m.players) this.meet(p, m.tick);
        this.body = { ...this.me!.shown };
        this.before = { ...this.body };
        break;
      case 'joined': this.meet(m.player, this.tickNow(now)); break;
      case 'left': this.people.delete(m.id); break;
      case 'tick': {
        const guess = m.tick - now / STEP_MS;
        this.clock ??= guess;
        // Follow late news slowly and early news quickly.
        this.clock += (guess - this.clock) * (guess > this.clock ? 0.3 : 0.02);
        this.behind.late((this.clock - guess) * STEP_MS);
        for (const [id, x, z, facing, story = 0] of m.moved) {
          if (id === this.you) { this.correct(x, z, story, m.ack ?? 0); continue; }
          const person = this.people.get(id);
          if (!person) continue;
          if (person.leaps) { person.leaps = false; person.past = []; person.samples = [{ x, z, facing, story, tick: m.tick }]; person.shown = { ...person.shown, x, z, story }; person.glides = 0; continue; }
          const last = person.samples.at(-1)!;
          // Nothing is sent about people who stand still, so mark when they set off.
          const gap = m.tick - last.tick, before = person.samples.at(-2);
          if (gap > 2) {
            const walked = before !== undefined && last.tick - before.tick <= 2 && Math.hypot(last.x - before.x, last.z - before.z) > 0.05;
            if (walked && gap <= WALKS_ON) this.behind.late((gap - 1) * STEP_MS); else person.samples.push({ ...last, tick: m.tick - 1 });
          }
          person.aims ||= x === last.x && z === last.z && facing !== last.facing;
          person.samples.push({ x, z, facing, story, tick: m.tick });
          if (person.samples.length > 40) person.samples.shift();
        }
        break;
      }
      case 'placed': this.land.add(m.object); break;
      case 'removed': this.land.delete(m.id); break;
      case 'felled': this.land.felled.add(m.id); break;
      case 'grown': for (const id of m.ids) this.land.felled.delete(id); break;
      case 'cleared': for (const bits of m.chunks) this.land.cleared.set(bits[0], bits); break;
      case 'thing': if (!this.land.things.has(m.thing.id)) this.justPut?.(m.thing); this.land.putThing(m.thing); break;
      case 'thingGone': { const gone = this.land.things.get(m.id); if (gone) this.justGone?.(gone); this.land.deleteThing(m.id); break; }
      case 'bag': this.bag = m.bag; break;
      case 'learned': this.recipes.add(m.recipe); if (m.by !== undefined) this.foundBy.set(m.recipe, m.by); break;
      case 'news':
        if (m.feature === 'bag' && 'bar' in (m.news as object)) this.bar = (m.news as unknown as Packed).bar;
        if (m.feature === 'gear') { const news = m.news as unknown as GearNews; if ('worn' in news) { this.worn = news.worn; this.lastWorn = news.last; } }
        if (m.feature === 'look') for (const [id, picks] of (m.news as unknown as LookNews).looks) { const person = this.people.get(id); if (person) { person.picks = picks; person.outfit = outfitFrom(picks); } }
        if (m.feature === 'outfits') {
          const { wears, has } = m.news as unknown as OutfitNews;
          for (const [id, outfit] of wears) { const person = this.people.get(id); if (person) person.wears = outfit; }
          if (has) this.outfits = has;
        }
        break;
      case 'refused': case 'say': case 'safe': break;
    }
  }

  private meet(p: PlayerInfo, tick: number) {
    const at = { x: p.x, z: p.z, facing: p.facing, story: p.story ?? 0 };
    this.people.set(p.id, { id: p.id, name: p.name, look: p.look, wears: null, samples: [{ ...at, tick }], shown: at, walking: false, pose: null, hand: null, holds: null, drawn: 0, flash: 0, aims: false, shield: null, off: null, quiver: null, well: 1 });
  }

  private tickNow(now: number) { return (this.clock ?? 0) + now / STEP_MS; }

  /** How much faster your boots make you. The server asks them too, see World. */
  private get quick() { const { boots } = this.worn; return ((boots && itemInfo(boots).dash?.pace) || 1) * this.fleet; }
  /** How many times as fast you walk by what you have learned, as the server last said. */
  fleet = 1;

  /** The server says where you were after step `ack`. Start from there and replay the steps it hasn't seen. */
  private correct(x: number, z: number, story: number, ack: number) {
    const { landed } = this;
    if (landed) { if (ack > landed.seq) this.landed = null; else if (Math.hypot(x - landed.x, z - landed.z) > 0.05) { landed.late = [x, z, story]; return; } else landed.late = null; }
    this.pending = this.pending.filter(p => p.seq > ack);
    const old = { ...this.body };
    this.body.x = x; this.body.z = z; this.body.story = story;
    for (const p of this.pending) this.land.stride(this.body, p.move, this.quick);
    this.body.facing = old.facing;
    const dx = old.x - this.body.x, dz = old.z - this.body.z, gap = Math.hypot(dx, dz);
    if (gap < 1e-4) return;
    this.corrections++;
    this.before.x -= dx; this.before.z -= dz;
    if (gap < (performance.now() < this.thrown ? CATCH_UP.most : 2)) { this.slip.x += dx; this.slip.z += dz; } else this.slip = { x: 0, z: 0, vx: 0, vz: 0 };
  }

  /** Call once per drawn frame. steer is asked for a direction once per step. */
  advance(now: number, elapsedMs: number, steer: () => Move | null) {
    const me = this.me;
    if (!me) return;
    if (this.landed && now > this.landed.until) { const { late, seq } = this.landed; this.landed = null; if (late) this.correct(...late, seq); }
    this.spare = Math.min(this.spare + elapsedMs, STEP_MS * 5);
    while (this.spare >= STEP_MS) {
      this.spare -= STEP_MS;
      this.before = { ...this.body };
      const way = this.way = steer(), through = this.through && !way?.dash && this.pulls.length > 0, pull = way?.dash ? null : this.pulls.shift() ?? this.swept?.(now - this.spare + STEP_MS), pulled = pull && (pull[0] || pull[1]);
      // A pull that belongs to the attack after it waits until the dash is over.
      if (way?.dash === 1) this.stopPull();
      const move: Move | null = pulled ? { ...(way ?? { dx: 0, dz: 0 }), pull, ...(through && { through }) } : way;
      if (move) {
        this.land.stride(this.body, move, this.quick);
        this.pending.push({ seq: ++this.seq, move });
        this.outbox.push(move);
      }
      if (this.face !== null && !move?.dash) this.body.facing = this.face;
      if (this.outbox.length >= STEPS_PER_MESSAGE || (!move && this.outbox.length)) this.flush();
      me.walking = way !== null;
    }
    if (this.face !== null && !me.walking && now - this.told.at > TELL_TURN.every && (this.told.face === null || Math.abs(turn(this.told.face, this.face, 1) - this.told.face) > TELL_TURN.from)) {
      this.told = { face: tidy(this.face), at: now };
      this.send({ t: 'face', face: this.told.face! });
    }
    const aims = this.face !== null;
    if (aims !== this.aimed) { this.aimed = aims; this.settling = 1; }
    const share = this.spare / STEP_MS, seconds = elapsedMs / 1000, slips = now < this.thrown ? THROWN.slips : SLIPS, fade = Math.exp(-slips * seconds), { slip } = this;
    // It sets off gently too. A blow that throws you comes as one correction in each step, and with a fade that is fastest at once you went in twenty jerks a second.
    for (const [at, v] of [['x', 'vx'], ['z', 'vz']] as const) { const push = slip[v] + slips * slip[at]; slip[at] = (slip[at] + push * seconds) * fade; slip[v] = (slip[v] - slips * push * seconds) * fade; }
    this.aboard = Math.max(0, this.aboard - 1);
    if (!this.aboard) me.shown = {
      x: this.before.x + (this.body.x - this.before.x) * share + this.slip.x,
      z: this.before.z + (this.body.z - this.before.z) * share + this.slip.z,
      facing: turning(me, this.body.facing, TURNS.usual + TURNS.settling * this.settling, elapsedMs),
      story: this.body.story ?? 0,
    };
    this.settling = Math.max(0, this.settling - elapsedMs / TURNS.lasts);
    this.behind.frame(elapsedMs);
    const at = this.tickNow(now) - BEHIND - this.behind.extra / STEP_MS;
    for (const person of this.people.values()) if (person !== me) { const { x, z } = person.shown; if (show(person, at, elapsedMs)) person.glides = 0; else this.soften(person, x, z, elapsedMs); }
  }

  /** On an uneven connection, steps that came late arrive together. Then people hurry a little for longer, in place of a jump. */
  private soften(person: Person, x: number, z: number, elapsedMs: number) {
    const { shown } = person, far = Math.hypot(shown.x - x, shown.z - z);
    // Nobody is this fast. After a break in the connection, all that they did meanwhile is there at once.
    if (far > CATCH_UP.from * elapsedMs && far < CATCH_UP.most) person.glides = CATCH_UP.lasts; else person.glides = Math.max(0, (person.glides ?? 0) - elapsedMs);
    const slow = person.glides ? SOFTEST : Math.min(SOFTEST, this.behind.extra * 0.6);
    if (slow < 1 || far > CATCH_UP.most) return; // or they were put somewhere else
    const share = Math.exp(-elapsedMs / slow);
    shown.x += (x - shown.x) * share; shown.z += (z - shown.z) * share;
  }

  /** More than 0 while something carries you, and for one more picture. What the server says then is where you were a moment ago: whoever drew with that before `carry` is called again would see you jump back for one picture. */
  private aboard = 0;
  /** You are in something that moves, such as a canoe: you are there, whatever steps you took. Call it for every picture. */
  carry(at: Body) { this.aboard = 2; this.body = { story: 0, ...at }; this.before = { ...this.body }; this.slip = { x: 0, z: 0, vx: 0, vz: 0 }; if (this.me) { this.me.shown = { ...this.body }; this.me.walking = false; } }

  /** Whatever carried you set you down here, and the server hears of it just now. Until it has, it still says where you were on the way, and whoever believed that would be thrown back there and forward again. late: the last of that, in case it was right. */
  landed: { x: number; z: number; seq: number; until: number; late: readonly [x: number, z: number, story: number] | null } | null = null;
  /** Until when you are on your way through the air after a fall at a gallop. The rules had you a few tiles back, and you tumble there instead of being there at once. */
  private thrown = 0;
  throwOff(now: number) { this.thrown = now + THROWN.lasts; }
  /** You are on your own feet again from this picture on. */
  setDown(x: number, z: number, now: number) {
    this.aboard = 0; this.body = { ...this.body, x, z }; this.before = { ...this.body }; this.slip = { x: 0, z: 0, vx: 0, vz: 0 }; if (this.me) this.me.shown = { ...this.me.shown, x, z };
    // The next step begins with the next picture, so that nobody stops in between.
    this.spare = STEP_MS - 1; this.landed = { x, z, seq: this.seq, until: now + LATE_NEWS, late: null };
  }

  /** You are there from this moment on, and the server hears of it with your steps. Ask the feature that allows it first (`mayJump` in rules/adventure.ts). */
  jump(to: { x: number; z: number; story: number }) {
    const move: Move = { dx: 0, dz: 0, to: [fine(to.x), fine(to.z), to.story] };
    this.land.stride(this.body, move);
    this.pending.push({ seq: ++this.seq, move }); this.outbox.push(move); this.flush();
    this.before = { ...this.body }; this.slip = { x: 0, z: 0, vx: 0, vz: 0 };
    if (this.me) this.me.shown = { ...this.me.shown, x: this.body.x, z: this.body.z, story: to.story };
  }
  /** An attack carries you along, by so much in each of the next steps. */
  pullAlong(dir: number, steps: readonly number[], through = false) { this.stopPull(); this.through = through; this.pulls = steps.map(part => [fine(Math.sin(dir) * part), fine(Math.cos(dir) * part)] as const); }
  /** Whether it still does. */
  get pulled() { return this.pulls.length > 0; }
  /** Ends a pull early. */
  stopPull() { this.pulls = []; this.swept = null; }
  /** The weight of a swing takes you along. Asked once for each step, with the moment at which you will be seen at its end, and says how far along x and z, or null for not at all. */
  swept: ((until: number) => readonly [number, number] | null) | null = null;

  /** Sends your last steps now, because what you do next builds on them. */
  hurry() { if (this.outbox.length) this.flush(); }
  private flush() {
    if (this.face !== null) this.told = { face: tidy(this.face), at: this.told.at };
    this.send({ t: 'walk', seq: this.seq, moves: this.outbox, ...(this.face !== null && { face: tidy(this.face) }) });
    this.outbox = [];
  }
}

/** For so long after something set you down, what the server says may still be from before, in milliseconds. */
const LATE_NEWS = 1500;
/** How long a fall off a mount lasts, in milliseconds, and how firmly it ends where the rules have you. */
const THROWN = { lasts: 900, slips: 9 };
/** How firmly you go where the server has you: most of the way in about 2 / SLIPS seconds. */
const SLIPS = 22;
/** How long most of a turn takes you, in milliseconds. settling: how much longer at first when you begin or stop looking at the mouse, and lasts: until that is over. */
const TURNS = { usual: 60, settling: 200, lasts: 700 } as const;
/** How fast each person turns right now, in radians a second. */
const spins = new WeakMap<Person, number>();
/** Turns someone toward `to`, most of the way in `long` milliseconds. They speed up and slow down for it, because half a turn that starts at full speed looks like a flip. Never past it. */
function turning(person: Person, to: number, long: number, elapsedMs: number) {
  const { facing } = person.shown, firm = 1570 / long, t = Math.min(100, elapsedMs) / 1000, gone = Math.exp(-firm * t), off = facing - turn(facing, to, 1), v = spins.get(person) ?? 0, push = v + firm * off;
  spins.set(person, (v - firm * push * t) * gone);
  return facing + (off + push * t) * gone - off;
}
const fine = (n: number) => Math.round(n * 1000) / 1000;

/** The server takes the steps of a walk as they come: often none in one tick and then two at once. So others are shown in the middle of where they were from so many ticks before until as many after, which hides that and makes nobody later. */
const EVENS = 1;
function placeAt(s: readonly Sample[], tick: number): { x: number; z: number } {
  let i = 0; while (i < s.length - 1 && s[i + 1]!.tick <= tick) i++;
  const from = s[i]!, to = s[i + 1]; if (!to || from.tick >= tick) return from;
  const share = (tick - from.tick) / (to.tick - from.tick); return { x: from.x + (to.x - from.x) * share, z: from.z + (to.z - from.z) * share };
}
function evenly(s: readonly Sample[], tick: number, isJump: (a: Sample, b: Sample) => boolean) {
  let jumps = false, x = 0, z = 0; for (let i = 1; i < s.length; i++) if (s[i]!.tick > tick - EVENS && s[i - 1]!.tick < tick + EVENS && isJump(s[i - 1]!, s[i]!)) jumps = true;
  // Around a leap to somewhere else there is nothing in between.
  if (jumps) { let i = 0; while (i < s.length - 1 && s[i + 1]!.tick <= tick) i++; const at = s[i]!, to = s[i + 1]; return to && isJump(at, to) ? { x: at.x, z: at.z } : placeAt(s, tick); }
  for (const [by, much] of [[-1, 0.125], [-0.5, 0.25], [0, 0.25], [0.5, 0.25], [1, 0.125]] as const) { const at = placeAt(s, tick + by * EVENS); x += at.x * much; z += at.z * much; }
  return { x, z };
}

/** Whether they were put somewhere else, and didn't walk there. */
function show(person: Person, tick: number, elapsedMs: number): boolean {
  const s = person.samples, isJump = (a: Sample, b: Sample) => Math.hypot(b.x - a.x, b.z - a.z) > 2.5;
  const past = person.past ??= [];
  let jumped = false;
  while (s.length > 1 && s[1]!.tick <= tick) { jumped ||= isJump(s[0]!, s[1]!); past.push(s.shift()!); }
  while (past.length && (past[1] ?? s[0]!).tick <= tick - EVENS) past.shift();
  const from = s[0]!, to = s[1];
  // News of someone turning on the spot comes only now and then, so they turn softly.
  const soft = 80;
  person.walking = to !== undefined && from.tick <= tick && Math.hypot(to.x - from.x, to.z - from.z) > 1e-3;
  // Nobody walks or dashes this far in one step: they are somewhere else at once.
  const jumps = to !== undefined && isJump(from, to), share = !to || from.tick > tick || jumps ? 0 : (tick - from.tick) / (to.tick - from.tick), facing = share && to ? turn(from.facing, to.facing, share) : from.facing;
  person.shown = { ...evenly([...past, ...s], tick, isJump), facing: turning(person, facing, soft, elapsedMs), story: (share < 0.5 || !to ? from : to).story ?? 0 };
  return jumped;
}
