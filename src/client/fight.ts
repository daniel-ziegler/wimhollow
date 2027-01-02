// What this browser believes about the fight: imps a moment behind, and your own punches at once.
// view/features/combat.ts draws it, and ui/features/combat.ts has the hearts and buttons.
import { hardOf, isAgain, OWN_HIT, type OwnHurt } from './own-hit';
import type { SceneSound } from './makings/scene-sounds';
import { REND } from '../rules/features/kinds/thistle-cub';
import { BACK } from '../rules/features/kinds/thistlurk';
import type { Source } from '../rules/features/sources';
import { isItemId, lacksQuiver } from '../rules/items';
import { alongLine, chainOf, isWeapon, weaponOf, moveIn, kinOf, WEAPONS, HERO, STRETCH, FROM_DASH, type Kept, type Kin, type Weapon, type WeaponName } from '../rules/features/combat';
import { bladeOf, ONE_BY_ONE, sweepTime, touches } from '../rules/features/blade-way';
import { intoOf } from '../rules/features/way-numbers';
import { moves, owned } from './others';
import { smooth } from '../rules/numbers';
import { FINALE, finaleReach, nextFinale, whirlOf, whirls, WINDS } from '../rules/features/finale';
import { REVIVE } from '../rules/features/revive';
import { WHYS, type Why } from '../rules/features/fell';
import { pullAlong, pulled, pullShape } from '../rules/features/swing-pull';
import { beginsOver, TURNED } from '../rules/features/turned';
import { isThrown, THROWS } from '../rules/features/shield';
import { sentOf } from './sent';
import { ShieldFlight } from './shield-flight';
import { cameBy, goneAt, holdsFor, sentTo, switched, whereIs, type Sending } from '../rules/features/sent';
import { SLAM } from '../rules/features/right-clicks';
import { partOf } from '../rules/features/simmer';
import { LEAP } from '../rules/features/right-clicks-more';
import { volleyLasts, volleys } from '../rules/features/bow';
import { FIGURE, SPINS, STANDS, SWITCHES, TURNS as ROUNDS, turnLasts } from '../rules/features/daggers';
import { carriesOn, carrySteps, LUNGE, lungeOf, lungeSteps, stabLasts } from '../rules/features/spear';
import { pullOf } from '../rules/features/gather';
import { HOOK_IN, hookWay } from '../rules/features/halberd';
import { DRAG, IMP_STATES, wrap, type ImpState } from '../rules/features/imps';
import { comesAlong, IMP_KIND_IDS, kindOf, paceOf, type ImpKind } from '../rules/features/kinds';
import { isRank } from '../rules/features/kinds/ranks';
import type { Energy } from '../rules/spirit';
import type { BossKind } from '../rules/features/bosses';
import { PLAYER_RADIUS, PULL, STEP_MS } from '../rules/config';
import type { ItemId } from '../rules/items';
import { bowPace, PACES } from '../rules/features/paces';
import { cutsTo, DRAWN, passes, SPIN, turnsOf } from '../rules/features/twirl';
import { roam } from '../rules/features/kinds/roomy';
import { pushedBy, pushLeft, shorter, type Push } from '../rules/features/kinds/shared-push';
import { alongThrow, endOf } from '../rules/features/kinds/thrown';
import { wideAt } from '../rules/features/cloud-staff';
import { meansFull, snapsTo, STAFF } from '../rules/features/healing';
import { elementsOf } from './elements';
import { ringComes } from './pack/ring-comes';
import type { Element } from './pack/look';
import { Behind } from './behind';
import { blowOn, isThere, leadOf, showsAt } from './blow-sync';
import { freshness, LONGEST, weightOf } from './hit-stop';
import { dashOf } from './dash';
import { powersOf } from './powers';
import type { Power } from '../rules/powers';
import { CATCH_UP, type Game } from './game';

/** How far behind the news imps are shown, in milliseconds. Hides uneven arrival. */
const BEHIND = 130;
/** At most this much longer on an uneven connection. Less than for people, because an attack that shows later leaves less time to get away. */
const MOST_BEHIND = 120;
/** A press during a punch always counts: the next one begins as soon as this one is over. Longer than any punch. */
const EARLY = 1100;
/** Nobody means to switch places twice within so many milliseconds, or so soon after sending the figure out. */
const SWITCHED = 250;
/** How long a hit of yours holds the picture of your punch and of the imps. The last number is for a hit that beats one. */
const STOP = { fists: [35, 35, 63, 88], thorn_sword: [38, 42, 80, 86, 91], greatsword: [52, 56, 84, 98], bloom_staff: [0, 0, 0, 0], willow_bow: [0, 0, 0, 0, 0, 0, 0], edelweiss_spear: [31, 31, 38, 66, 0, 28, 78, 92], harvest_sickle: [31, 13, 18, 28, 59, 0, 77], acorn_maul: [77, 77, 77, 91], acorn_shield: [66, 66, 96, 0, 105], /** Most where the two turns bite. */ nightglass_daggers: [40, 25, 25, 50, 220, 280, 30, 170, 0, 60, 90] } as const satisfies Record<Kin, readonly number[]>;
/** The same for the weapons of the second tier, which have combos of their own. */
const STOP_OWN: { [W in WeaponName]?: readonly number[] } = { moonsliver: [59, 31, 31, 35, 88, 0, 91], /** Much more than any other: it goes into them, sticks, and is ripped out again. */ nightglass_halberd: [180, 280, 280, 560, 460, 600, 150, 440], frostfang: [66, 66, 80, 112, 0, 115], bellringer: [91, 91, 115, 122, 128], storm_staff: [46, 65, 85, 112, 125, 28, 135], silver_shield: [60, 20, 49, 26, 26, 70, 0, 88], nightglass_shield: [56, 56, 64, 30, 150, 0, 62, 155] };
/** How long each enemy that a dash goes through holds the picture, and all of them together, in milliseconds. */
const RAMMED = { each: 34, most: 90 };
/** Moves that go on through a hit instead of stopping: how much of that time they lose. The Silver Staff creeps on through its hits, so that each is felt and the movement still never ends. */
const GOES_ON: { readonly [W in WeaponName]?: readonly number[] } = { storm_staff: [0.85, 0.85, 0.85, 0.85, 0.85] };
/** For trying (view/features/swing-knobs.ts): this weapon's own list, which can be changed from now on. The last number is still for a hit that beats one. */
export const ownStops = (weapon: WeaponName, hits: number): number[] => { const all = STOP_OWN[weapon] ?? STOP[kinOf(weapon)]; return STOP_OWN[weapon] = Array.from({ length: Math.max(hits + 1, all.length) }, (_, i) => (i < all.length - 1 ? all[i]! : all.at(-1)!)) as number[]; };
/** Times this for every weapon at once. Tobias set it on 28 December 2026. ?test=feel has a slider for it, "Slowdown on hits". */
export const SLOWDOWN = 0.2;
export const slowdown = { now: SLOWDOWN };
/** Whether this swing lets go of its own slash, which then flies on by itself. Then nothing else draws one. */
export const sends = (swing: Pick<Swing, 'weapon' | 'move'> | undefined) => (swing?.weapon === 'moonsliver' && swing.move === WEAPONS.moonsliver.moves.length) || ((swing?.weapon === 'cloud_staff' || swing?.weapon === 'moonwood_lantern') && swing.move < WEAPONS[swing.weapon].moves.length);
/** For the hit of this move, which is counted from 0. */
const stopOf = (weapon: WeaponName, move: number, beats = false) => { const all = STOP_OWN[weapon] ?? STOP[kinOf(weapon)]; return ((beats ? all.at(-1) : all[move]) ?? 0) * slowdown.now * weightOf(weapon); };
/** What a dash does on its way, see `dashAt`. */
export interface Rams { readonly wide: number; readonly ahead: number; readonly ends: number; readonly behind: number; readonly bursts?: { readonly wide: number; readonly damage: number } }
/** How long the picture holds when you are hurt, and how much longer than an imp the boss holds it. */
const OUCH = 90, SCRATCH = 40, HEAVY = 1.4;
/** When your blow beats the last enemy around, your own screen goes slowly for a moment: for how long, how slowly at first, and how far from you nobody else may be fighting, in tiles. A press ends it at once. */
const LAST = { long: 460, pace: 0.28, alone: 9, /** After the last blow on a boss, where a press doesn't end it: nobody is left to hit. */ boss: 720, /** So long after it all still goes at full speed, so that what flies off is out in the air before it hangs there. */ bursts: 130 };
/** A button that was down for less than this was clicked and not held, and whoever clicks may click again within this. In milliseconds. */
const CLICK = 300;
/** A shot that takes at least so long goes on following the mouse, and the server hears of it this long before the arrow leaves. In milliseconds. */
const LONG_DRAW = 250, AHEAD = 90;
/** How far from you an imp may at least be for a tap or key to aim at it. With a longer weapon it may be further, see `from` in WEAPONS. */
const HELP = 2.6;
/** How near a boss you are in its fight, in tiles. */
const BOSS_NEAR = 16;
/** With a mouse, an attack stays with the enemy that you fight, and what the mouse does in between counts only when it is clearly meant.
 * clear: it moved this far since it last counted, as a part of the screen's shorter side. turned: or half as far, when that turns the aim by more than this, in radians. lasts: so long after a swing, in milliseconds, before any place of the mouse counts again.
 * wide: whoever is this near to the aim is hit then, in radians, and near: whoever is in reach may be this far off it. on: the mouse is on somebody when it is this close to their edge, in tiles. moves: whoever it went to, with the line around them, is attacked from then on, once it moved this far. */
const HAND = { clear: 0.13, turned: 1.4, lasts: 1200, wide: 1.2, near: 1.7, on: 0.5, moves: 0.02 } as const;
/** While you attack, you turn to whoever you fight all the time: also as you draw back, between two swings, and so long after a press, in milliseconds. */
const TURNS = 450;
/** How soon you face them, in 1/seconds: the higher, the sooner. It takes as long as the weapon is drawn back, so that you face them as the blow lands. Never slower than from, nor faster than to. */
export const TURNING = { from: 8.5, to: 19 } as const;
/** How people turn around for an attack the other way, above all out of a dash: from the click on, head first, and the same way around as the blow goes. on: off only to compare it with the way from before. */
export const PIVOT = { on: true };
/** An attack stops this far from an enemy's edge, in tiles. */
const APART = 0.55;
/** How fast people walk while the spear carries them on. */
const RUSHING = 0;

/** A throw that this browser shows by itself, from the moment of the hit on. ends: when it is over by the server's clock, once the server has said so. flies: see Throw. */
interface Flung { from: { x: number; z: number }; to: { x: number; z: number }; at: number; ms: number; flies: boolean; ends: number | null; /** Somebody else's blow: it sets off softly instead of with a jerk. */ glides?: true; /** It is sucked in: it holds out for a moment, and then it flies there faster and faster. */ sucked?: true; /** Through the air, so many tiles high in the middle, and turning over once. */ high?: number; /** On the hook of a Nightglass Halberd, around whoever swings it. off, gap: where it was as it was caught, from the way they look, and caught: when that shows here. */ around?: { by: number; dir: number; off: number; gap: number; caught: number } }
/** So long a throw waits for the server's word before it is taken back, and how soon a difference between the two is gone, in milliseconds. */
/** The first part of the way comes on slowly, and from then on it is where it really is. */
const softly = (q: number) => q * smooth(Math.min(1, q / 0.35));
/** How far it has come when it is sucked in, this far through the time that takes: it leans away a little, and then it whips in, and is there by SUCKED. */
export const SUCKED = 0.82, suckedBy = (q: number) => { const p = Math.min(1, q / SUCKED); return p * p * (1.7 * p - 0.7); };
/** An enemy that gets no news for longer than this stands still, and then glides to where it really is, most of the way in so many milliseconds. */
const STARVED = 60, CATCHES_UP = 140;
const FLUNG = { waits: 700, eases: 90, /** How far apart the two may end, in tiles. */ lets: 0.8 };
interface Sample { at: number; x: number; z: number; facing: number; state: ImpState; since: number; hp: number; mad: boolean; form: number; /** Whom it is after, or 0. */ after: number; /** Wind slows what it does now down to this part. */ held: number }
export interface SeenImp extends Omit<Sample, 'at'> {
  id: number; kind: ImpKind; /** Its step on the ladder, see rules/features/kinds/ranks.ts. */ rank: number; /** So many times its usual health, see rules/features/kinds/lasting.ts. */ lasts?: number; /** It isn't a scary one of its kind, see rules/features/kinds/dread.ts. */ mild?: number; samples: Sample[];
  /** Milliseconds since it entered its state, as shown. */
  t: number;
  speed: number;
  /** When you saw it hit, before or after the server said so, and which way. */
  hitAt: number; hitDir: number; /** The same for blows of a weapon alone, without the kick of boots. */ struckAt?: number; /** Who hit it last. */ hitBy?: number; /** When you hit it last. */ yoursAt?: number; /** The last blow that its body gives way to, and whether that one was `gentle`: only your own ones do (others.ts). */ feltAt?: number; feltGentle?: boolean;
  /** That blow neither pushed it nor stopped it, as with fire and lightning. */ gentle?: boolean;
  /** It looks hurt, whatever it does. */ wince?: boolean;
  /** Only in what a figure is given to draw: how much it gives way to blows, from 0 to 1, and when it last got white. `hitAt` is then the last blow that moved it (view/features/reacts.ts). */ soft?: number; litAt?: number;
  /** A hit throws it, before the server's picture of that is here. off: how far it is drawn from where it should be, which goes away quickly. */ flung?: Flung | undefined; /** Nothing new has come about it for so long that it stands still on this screen. */ starved?: boolean; off?: { /** How long most of it takes, in milliseconds, if not as long as usual. */ eases?: number; x: number; z: number }; /** Who else threw it lately, and how far: yours then goes less far (rules/features/kinds/shared-push.ts). */ pushes?: Push[];
  /** Whether this world has gear, where some kinds are stronger. */ gear?: boolean;
  /** When something other than a blow set it on someone. */ startledAt?: number;
  /** When its blast was seen and heard, which is a little before it is drawn there. */ blewAt?: number;
  /** When it gave up on people it can't get to, see rules/features/out-of-reach.ts. */ leavesAt?: number;
  /** Whether the "!" is over it, which nothing should hide. */ warns?: boolean; /** Whether its health bar shows right now. */ barred?: boolean; /** Somebody made it angry, so its bar shows (view/features/aggro-marks.ts). */ fought?: boolean;
  /** Where its bar is among others close by (view/features/bar-room.ts): how far it is moved up for them, in tiles, and its place in front of them, from 0 to 1, if it is after you. */ raised?: number; front?: number | undefined;
}
/** Someone's punch. `at` is when it began, by this browser's clock. */
export interface Swing { /** They stay drawn back so many milliseconds into it until the server says that they swing forward (`early` in rules/features/combat.ts), and for how long they have so far. */ waits?: number; waited?: number; /** Where they pointed as it began, for what copies it (view/features/echoes.ts). */ points?: { x: number; z: number }; /** It sends something out to this spot as it lands (sent.ts). wide: how wide that hits, to each side, in tiles, or 0 if it hits nobody on its way. */ sends?: { x: number; z: number; item: ItemId; own: Sending; wide: number }; /** Whom your own blade came to so far, for a swing that hits one after the other (rules/features/blade-way.ts). */ met?: Set<number>; /** For how long those after the first held it, in milliseconds. */ held?: number; /** Which part of its stop is felt, see hit-stop.ts. */ fresh?: number; /** So long hits held it. The next swing begins as much before this one has run out. */ lent?: number; weapon: WeaponName; dir: number; move: number; /** It comes from the other side, see rules/features/turned.ts. */ turned?: boolean; at: number; checked: boolean; /** 1.2 is 20% quicker than the weapon usually is. */ quick: number; /** Which finale it is, see rules/features/finale.ts. */ finale?: number; /** Another one can follow it. */ flows?: boolean; /** So much of its movement was over already when it began, right out of a dash. `at` is before that. */ into?: number; /** The server has heard where the arrow goes. */ aimed?: boolean; /** The shield has left the hand. */ thrown?: boolean; /** Which way it went as it began, as the server knows it. */ told?: number; /** Of the Silver Greatsword's spin: how many turns there are, and how far the blade was around in the last picture. */ turns?: number; way?: number; /** For how many milliseconds more a dash holds it back, just before it lands. Only the first blow of a special has it. */ holds?: number }
/** So long somebody stays drawn back at most, if the word of the server got lost. In milliseconds. */
const LOST = 900;
const waitsOf = (move: Weapon['special'], quick: number) => (move?.early ? { waits: (move.contact - move.early) / quick } : {});
/** When it really began. */
export const beganAt = ({ at, into = 0, quick }: Swing) => at + into / quick;
/** How far a swing is along the movement of its weapon, in milliseconds. A finale draws the wind-up out for its whirl, and strikes as quickly as always. Whatever follows a swing asks this and not the clock. */
export function msOf({ weapon, move, at, quick, finale }: Swing, now: number): number {
  const ms = (now - at) * quick, winds = moveIn(weapon, move).contact * WINDS, whirl = whirlOf(weapon, winds, finale ?? 0), all = winds + whirl;
  if (!whirl) return ms;
  return ms < all ? winds * ms / all : ms - whirl;
}
/** When a swing gets there, the other way around: for moments that come after the whirl. */
export const whenOf = ({ weapon, move, at, quick, finale }: Swing, ms: number) => at + (ms + whirlOf(weapon, moveIn(weapon, move).contact * WINDS, finale ?? 0)) / quick;
/** How far somebody is through the whirl of a finale, from 0 to 1, or null when they aren't in one. */
export function whirling({ weapon, move, at, quick, finale }: Swing, now: number): number | null {
  if (!finale || !whirls(weapon)) return null;
  const winds = moveIn(weapon, move).contact * WINDS, q = (now - at) * quick / (winds + whirlOf(weapon, winds, finale));
  return q >= 0 && q < 1 ? q : null;
}
/** The cub's long last slash, and the Thistlurk's way back. */
const isBig = ({ kind, state, form }: SeenImp) => state === 'slash' && ((kind === 'cub' && form === REND) || (kind === 'thistlurk' && form === BACK));
/** What things that stand around are made of. */
export type Matter = 'wood' | 'leaves' | 'stone' | 'mushroom';
/** Things that happen in a moment. The drawing and the sounds go through these each frame. */
export type Happening =
  /** Someone lands in a puddle, or walks through one. big: from 0 to 1. */
  | { t: 'splash'; who: number; big: number }
  | { t: 'swing'; who: number; move: number; weapon: WeaponName }
  /** A ghost of someone strikes, see view/features/echoes.ts. heavy: from 0 to 1. */
  | { t: 'echo'; who: number; x: number; z: number; heavy: number }
  /** You wanted to shoot, but have no quiver on. */
  | { t: 'no-arrows'; who: number }
  | { t: 'dash'; who: number; /** One of a Flit. */ flit?: true }
  /** The ring of boots with an element comes to an enemy. first: of all that this ring hits, which is the one that sounds. */
  | { t: 'kick'; by: number; imp: number; kind: ImpKind; x: number; z: number; dir: number; element: Element; among: number; first: boolean }
  /** Someone begins a run in place of a dash, with a Simmering Pot on their boots. */
  | { t: 'run'; who: number }
  /** The Wooden Greatsword digs up whoever stands there, and they come down again, see view/features/greatsword.ts. many: how many it lifts, or fall together. */
  | { t: 'scooped' | 'crashed'; by: number; x: number; z: number; dir: number; many: number }
  /** What the second tier does on top: a feather leaves, a hammer rings, a wave or a ring of light leaves a staff, the tip of a spear hits here, and lightning leaves a staff, leaps from it or gathers in it. See view/features/tiers.ts. */
  | { t: 'throws' | 'feather' | 'toll' | 'wave' | 'tip' | 'bolt' | 'blast' | 'shot' | 'lands' | 'charged' | 'pours' | 'cracks' | 'lets-out' | 'sends' | 'comes' | 'arrives' | 'pops'; by: number; x: number; z: number; dir: number; n: number }
  /** The Moonwood Harp, see view/features/harp.ts: a note bounces on, somebody goes on to another song, or plays it for everyone. n: which one of the melody. */
  | { t: 'hop' | 'song' | 'chorus'; by: number; x: number; z: number; song: number; /** Of a note: which stroke of the combo sent it out. */ n: number; /** How often this note has bounced. */ hop?: number }
  /** Someone comes down with a Kettle Drum, see view/features/energy.ts. */
  /** Somebody's shadow has drawn itself all up and cuts through its target, see view/features/shadow-pool.ts. much: from 0 to 1. */
  | { t: 'reaps'; by: number; x: number; z: number; much: number }
  | { t: 'drum'; by: number; x: number; z: number; reach: number }
  /** An ability on trial (rules/powers.ts) begins, or one of its moments comes. */
  | { t: 'power'; does: Power | 'appear' | 'yank' | 'pile' | 'slam' | 'huge' | 'ambush' | 'planted'; by: number; x: number; z: number; dir: number; reach: number }
  /** A turn of the Silver Greatsword's spin begins, and after the last one it comes to rest. n: which of them, from 0, and of: how many there are. */
  | { t: 'turn'; by: number; x: number; z: number; dir: number; n: number; of: number }
  /** Someone's shield leaves their hand, turns around, or is back in it. See view/features/shield-flight.ts. */
  | { t: 'thrown' | 'turned' | 'shield-caught'; by: number; x: number; z: number; dir: number; item: ItemId }
  /** What arrows do, see view/features/bow.ts. n: how many, or which one in a row. 'stick' with 0 came down from above. */
  | { t: 'bow'; does: 'quick' | 'fan' | 'twin' | 'ray' | 'stick' | 'pierce' | 'bolt' | 'huge' | 'hops' | 'winds' | 'bursts' | 'roots' | 'slams' | 'finale'; by: number; x: number; z: number; dir: number; n: number }
  | { t: 'hit' | 'beaten'; by: number; imp: number; kind: ImpKind; x: number; z: number; dir: number; weapon: WeaponName; /** With something thrown. */ far?: boolean; /** The last one that a swing came to, of several. */ last?: boolean }
  /** A blow on the boss: one that went in, and one that its armor stopped. `block`: petals stop a whole blow on someone, see view/features/right-clicks-more.ts. */
  | { t: 'thud' | 'clink' | 'block'; by: number; x: number; z: number; dir: number; weapon: WeaponName; heavy: boolean; /** On top of a blow, such as a burn. */ extra?: boolean; /** The hard side of a small enemy, whose drawing shows no sparks of its own. */ sparks?: boolean }
  /** A blow on a tree, a bush, a rock or a mushroom, which only shows and sounds. */
  | { t: 'struck'; by: number; what: Matter; x: number; z: number; weapon: WeaponName }
  /** Something heavy comes down on the ground. weight: 1 for the whole boss. */
  | { t: 'drop'; x: number; z: number; weight: number }
  | { t: 'bit' | 'fell'; who: number; dir: number; /** How much it took. */ did?: number }
  | { t: 'woke'; who: number }
  /** A thrown weapon is back in the hand. */
  | { t: 'caught'; by: number; x: number; z: number }
  | { t: 'cast' | 'healed'; who: number }
  /** One of the three pulses of a Wooden Staff, from 0. */
  | { t: 'pulse'; who: number; n: number; /** Whom it heals. */ to?: number }
  /** It is on and finds nobody, so that nothing comes out of it. part: 1 as it begins, and less while it goes on. */
  | { t: 'fizzle'; who: number; part: number }
  /** Shift lets the energy of a pendant go. again: a Surge waits already. */
  | { t: 'release'; who: number; kind: Energy; again: boolean }
  /** A fireball that someone threw goes off. */
  | { t: 'boom'; x: number; z: number; by?: number }
  /** Somebody who was knocked out comes down on the ground. */
  | { t: 'flop'; who: number; x: number; z: number }
  /** Something heavy comes down. */
  | { t: 'slam'; x: number; z: number }
  /** A little poison slips out of a Bellstilt before its cloud. much: how far it is, from 0 to 1. */
  | { t: 'fume'; x: number; z: number; much: number }
  /** The Wartlock grumbles in its shell, or bursts out of it. */
  | { t: 'grumble' | 'roar'; x: number; z: number }
  /** Something on the mountain, by the name of its sound. */
  | { t: 'crag'; sound: 'rise' | 'crumble' | 'crack' | 'blast' | 'bounce'; x: number; z: number }
  /** Something that one of the later bosses does, by the name of its sound. */
  | { t: 'boss'; sound: string; x: number; z: number }
  /** What had no sound of its own until the end of 2026, by the name of its sound (makings/scene-sounds.ts). */
  | { t: 'scene'; sound: SceneSound; x: number; z: number; by?: number; /** Which one of several, each higher than the one before. */ n?: number }
  /** What the Wartlock does in its fight. */
  | { t: 'wartlock'; sound: WartlockSound; x: number; z: number }
  | { t: 'tuft'; who: number; x: number; z: number; item: ItemId }
  | { t: ImpState & ('wind' | 'pounce' | 'tired' | 'sprout' | 'lurk' | 'peek' | 'rush' | 'slash' | 'gather' | 'bounce' | 'tumble' | 'swell' | 'scoot' | 'stunned' | 'crouch' | 'spring' | 'snarl' | 'snap' | 'peel' | 'brace' | 'toot' | 'blow' | 'plug' | 'topple' | 'emerge' | 'slap' | 'dive' | 'dizzy'); kind: ImpKind; x: number; z: number; /** Something that only a scary Elite does (kinds/dread.ts), which has a sound of its own. */ big?: true };

/** Health that somebody took from an enemy, for the numbers over it (ui/features/damage.ts). extra: it came on top of a blow, such as a burn. last: with the last move of a combo, or a special. */
export interface Harm { who: number | 'boss'; by: number; much: number; x: number; z: number; extra: boolean; last: boolean; /** What did it, see rules/features/sources.ts. */ from: Source;
  /** Your own blow landed here, and the server hasn't said yet how much it took. This is what the same blow took before. */ guess?: true; }

const num = (v: unknown): number => (typeof v === 'number' ? v : 0);
const sourceIn = (m: Record<string, unknown>): Source => (typeof m.from === 'string' ? m.from as Source : m.extra ? 'patch' : 'swing');
const weaponIn = (m: Record<string, unknown>): WeaponName => (isWeapon(m.weapon) ? m.weapon : 'fists');

export type WartlockSound = 'claw' | 'smash' | 'rush' | 'gathers' | 'throws' | 'pours' | 'bursts' | 'great' | 'quenched';

export class Fight {
  readonly imps = new Map<number, SeenImp>();
  readonly swings = new Map<number, Swing>();
  /** Where each person's last dash with a weapon began, on this screen. A dash can be over before the next picture. */
  readonly leftFrom = new Map<number, { x: number; z: number }>();
  readonly down = new Set<number>();
  /** Where you will wake up, while you are down. */
  wakes: { x: number; z: number } | null = null;
  /** What Wim may say about how you fell. */
  whys: readonly Why[] = [];
  /** When each person lost their last heart, and when they lay down beside the waterfall for Wim to bring them back. */
  readonly fell = new Map<number, number>();
  readonly woke = new Map<number, number>();
  /** Who walks already, although Wim's light is still on them. */
  readonly walked = new Set<number>();
  /** When they got up on the spot, without Wim. */
  readonly stood = new Map<number, number>();
  private readonly armed = new Map<number, WeaponName>();
  /** What someone's board makes of their weapon: how quick it is, and how far it reaches. */
  private readonly built = new Map<number, { quick: number; big: number; /** How many finales their combo has. */ finales: number; /** See rules/features/ways.ts. */ opens: boolean; giant: number; /** See rules/features/simmer.ts. */ simmers: number }>();
  /** What everyone has in their off-hand. guard's drawing keeps it up to date. */
  offhand: ReadonlyMap<number, ItemId> = new Map();
  /** The shields that are in the air, by who threw them. */
  readonly flights = new Map<number, ShieldFlight>();
  /** When a swing that you cut short would have been over. */
  private rests = 0;
  /** What you had in your hands in the last picture. */
  private held_: WeaponName | null = null;
  /** When the first move of a combo may begin again, see `pause` in WEAPONS. The shield doesn't shorten it, but after a dash it may begin at once. */
  private again = -1e9;
  /** The way each person last punched. They go on facing it until they walk, or with a mouse until the blow is over. */
  readonly looks = new Map<number, number>();
  health: number = HERO.health;
  /** The most health you can have. */
  most: number = HERO.health;
  /** All your armor right now, as a hit would count it: `armorOf` in rules/features/combat.ts. */
  armor = 0;
  /** When each person was last hurt, and which way it pushed them. */
  readonly hurts = new Map<number, { at: number; dir: number }>();
  /** The last blow on you (own-hit.ts), and when something last took a little of your health without one, which an enemy did. */
  ownHurt: OwnHurt | null = null; drainedAt = -1e9;
  /** Whether you are in combat: an enemy is after you or a friend close by, or was until a moment ago. Only the server decides it (rules/features/in-combat.ts). */
  inCombat = false;
  /** Until when nothing can hurt you, by this browser's clock. */
  safeUntil = 0;
  happened: Happening[] = [];
  private news_: Happening[] = [];
  /** The same for harm: what landed since the last picture. */
  harmed: Harm[] = []; private harm_: Harm[] = [];
  /** What the last blows of each move took, for the number that shows as one lands, see `guess`. */
  private readonly took = new Map<string, number[]>();
  /** The server's clock minus this one's. */
  private offset: number | null = null;
  /** When you last asked for a punch. */
  private wish: number | null = null;
  /** Where you were in your combo as you dashed. */
  private kept: Kept | null = null;
  /** Which way your own blade points as it is drawn, from the way you face. The drawing says so in each picture. */
  bladeAt = 0;
  /** When you last pressed. */
  private pressedAt = -1e9;
  /** What the server says a punch of yours hit, while the fist is still on its way. It shows when the fist lands. */
  private answers: Record<string, unknown>[] = [];
  private stop: { left: number; imps: SeenImp[] } | null = null;
  /** When a hit last held your blade. */
  private stopped = -1e9;
  private now = 0;
  /** How much longer the end of a fight goes slowly, and how far the enemies are behind because of it, in milliseconds. */
  private slowed = 0; private lag = 0;
  private readonly behind = new Behind(MOST_BEHIND);

  constructor(private readonly game: Game) {}

  /** Whether you keep up the beam of your Wooden Staff. It is on while the button is held. ui/features/combat.ts asks for one cast after the other meanwhile. */
  channel = false;
  /** Whether a press starts and stops what you hold, instead of one swing. */
  get channels() { return this.weapon === 'bloom_staff'; }
  /** The swing of someone's beam ends at once, and yours may begin again. */
  letGo(who: number) {
    if (this.swings.get(who)?.weapon !== 'bloom_staff') return;
    this.swings.delete(who);
    if (who === this.game.you) { this.wish = null; this.again = this.rests = -1e9; }
  }

  /** How much of its usual pull each weapon has, and from how far. Sliders in dev mode change it, for this browser only. */
  readonly pull = { fists: 1, thorn_sword: 1, from: 1 };
  /** Who holds the Silver Staff or the Silver Spear to charge it, and since when, by this browser's clock. */
  readonly charging = new Map<number, number>();
  /** Out of whose Silver Staff something pours, and until when. */
  readonly pouring = new Map<number, number>();
  /** How far you had charged what you let go last, from 0 to 1. */
  charged = 0;
  /** Whose weapon is on its way through the air, so that nothing is in their hand. view/features/right-clicks.ts keeps it. */
  readonly away = new Set<number>();
  /** Who has thrown their sickle, for how they stand while it flies and as they catch it: which way it is from them, how close it has come from 0 to 1, and when it was back in the hand. view/sickle-flight.ts keeps it. */
  readonly awaited = new Map<number, { way: number; near: number; caughtAt: number | null }>();
  /** What a patch lent your main hand for this combo, or null. view/features/between.ts keeps it up to date, and the trail of the blade has its color. */
  lent: 'stronger' | 'mends' | null = null;
  /** Set by ui/features/abilities.ts, for as long as the button of the off-hand is held too. dropCharge: a new press of the other button ends the charging.
   * between: you are free, and nothing else was pressed. left: since when the button for swinging is held, or null. */
  dropCharge: (() => void) | null = null;
  between: ((now: number, left: number | null) => void) | null = null;
  /** Whom you fight with the mouse. hand and aim: where it was on the screen when it last counted, and which way that was. dir: which way the last attack went. */
  private held: { hand: { x: number; y: number }; aim: number; dir: number; who: SeenImp | 'boss' | 'knot' | null; until: number } | null = null;
  /** The blows of your special that are still to come, one right after another. */
  private flurry: { dir: number; moves: number[] } | null = null;
  /** Where the last of those began. */
  private began = { x: 0, z: 0 };
  /** How much pull the server still allows you, in tiles, as of `at`. */
  private spring: { left: number; at: number } = { left: PULL.most, at: 0 };

  /** What else can be hit and has no health of its own: where the thread of the Seamantis can be broken. Its drawing keeps this up to date. */
  /** Hostile clones of people that echoes.ts draws, in the last fight. swing: seconds since this blow of its combo began, or -1. runs, dashes: whether it does now. */
  shades: { id: number; of: number; x: number; z: number; facing: number; age: number; swing: number; hurt: number; health: number; full: number; weapon: WeaponName | null; move: number; runs: boolean; dashes: boolean; /** Only on trial (tricks.ts): so many times as large, and without a health bar. */ size?: number }[] = [];
  readonly knots: { x: number; z: number; radius: number }[] = [];
  /** When you hit it last. */
  yoursOnBoss = -1e9;
  /** The boss, while there is one. Its own drawing keeps this up to date. */
  boss: { name: 'wartlock' | BossKind; x: number; z: number; radius: number; /** Whether it sits in its shell, before the fight. */ resting: boolean; /** What it does, for the checks that film it. */ act?: string } | null = null;
  /** Where Brightbeard is while he wanders the world and nobody can fight him. */
  roams: { x: number; z: number } | null = null;

  /** What you fight with. */
  get weapon(): WeaponName { return weaponOf(this.game.worn); }
  /** What someone holds. Yours changes with your bag at once. */
  weaponOf(who: number): WeaponName { return who === this.game.you ? this.weapon : this.armed.get(who) ?? 'fists'; }
  private moveOf(swing: Swing) {
    const move = moveIn(swing.weapon, swing.move, swing.finale, swing.flows), { quick } = swing;
    return quick === 1 ? move : { ...move, time: move.time / quick, contact: move.contact / quick };
  }
  /** How much further than usual their weapon reaches. */
  bigOf(who: number) { return (this.built.get(who)?.big ?? 1) * finaleReach(this.swings.get(who)?.finale ?? 0); }
  /** How much bigger than usual their weapon is drawn: 0.5 is half again as big. */
  giantOf(who: number) { return this.built.get(who)?.giant ?? 0; }
  /** What someone has in their off-hand. Yours changes at once. */
  offhandOf(who: number): ItemId | null { return who === this.game.you ? this.game.worn.offhand : this.offhand.get(who) ?? null; }
  /** Whether they threw it and it isn't back yet. */
  isAway(who: number): boolean { return this.flights.has(who); }
  /** Whatever else you do now ends your swing. Returns whether there was one. */
  breakOff(now: number): boolean {
    const busy = this.busy(this.game.you, now);
    if (busy) this.cutShort(this.game.you, now); else this.wish = null;
    return busy;
  }
  /** Shift stops your attack if it hasn't landed yet, and the same one begins again at once, so none is lost and nobody attacks faster by it. Whatever landed keeps its wait, and a right click under way goes on. Returns whether it stopped one, which the server has to hear (`interrupt` in rules/features/combat.ts). */
  interrupt(now: number): boolean {
    const { you } = this.game, last = this.swings.get(you);
    if (!last || this.isDown || this.flurry || last.move >= WEAPONS[last.weapon].moves.length || !this.busy(you, now)) return false;
    const { finale = 0, move, weapon } = last, { contact, charges } = moveIn(weapon, move, last.finale, last.flows), blade = bladeOf(weapon, move, last.turned);
    // Quick cuts are decided as they land too, so they can still be stopped until then.
    const lands = weapon === 'bloom_staff' ? STAFF.pulses.at(-1)!.at : contact + (charges && blade ? Math.min(0, sweepTime(blade, this.arcOf(last)).from) : 0);
    if (msOf(last, now) >= lands) return false;
    this.cutShort(you, now); this.game.stopPull();
    this.rests = this.again = now; this.pairs = false;
    this.kept = finale || move ? { weapon, move: finale ? WEAPONS[weapon].moves.length - 1 : move - 1, finale: finale ? finale - 1 : 0, ...(last.turned && { turned: true }), until: now + Math.max(HERO.dashed, this.chain) } : null;
    if (!this.channels) { this.wish = now; this.wishes = false; }
    return true;
  }
  /** How fast you were before a Rush that the server hasn't told of yet. */
  private slower: number | null = null;
  /** Your Rush begins, so your very next attack is faster. null: it came to nothing. */
  hasten(times: number | null) {
    const { you } = this.game, built = this.built.get(you), was = this.slower;
    if (times === null) { if (built && was !== null) this.built.set(you, { ...built, quick: was }); this.slower = null; return; }
    const own = built ?? { quick: 1, big: 1, finales: 0, opens: false, giant: 0, simmers: 0 };
    this.slower ??= own.quick; this.built.set(you, { ...own, quick: own.quick * times });
  }
  /** Whether a press still waits until you are free. */
  get waiting() { return this.wish !== null; }
  /** You put on another weapon: whatever you did with the one before ends, and the new one waits for as long as that swing would have taken, as on the server (`lays` in rules/features/combat.ts). */
  private lays(before: WeaponName, now: number) {
    const { you } = this.game;
    this.dropCharge?.(); this.kept = null; this.pairs = false;
    const swing = this.swings.get(you);
    if (!swing || swing.weapon === this.weapon) return;
    this.cutShort(you, now); this.game.stopPull();
    if (before === 'bloom_staff') this.rests = this.again = now;
  }
  private cutShort(who: number, now: number) {
    const swing = this.swings.get(who);
    if (who === this.game.you) { if (swing) this.rests = swing.at - (swing.lent ?? 0) + this.moveOf(swing).time; this.wish = null; const { answers } = this; this.answers = []; for (const answer of answers) this.receive(answer, now); }
    this.swings.delete(who); this.looks.delete(who);
    if (who === this.game.you) this.flurry = null;
  }
  /** What someone's last punch does. */
  private blowOf(who: number) { const swing = this.swings.get(who); return swing ? this.moveOf(swing) : { damage: 1, push: 0 }; }
  /** Whether the picture of the fight holds still just now, because of a blow. */
  get frozen() { return this.stop !== null; }
  /** How fast the picture of the fight goes: 1, or less for a moment when the last enemy is beaten. */
  get tempo() { return this.slowed > 0 && !this.stop && !(this.grand && LAST.boss - this.slowed < LAST.bursts) ? 1 - (1 - LAST.pace) * Math.min(1, this.slowed / 220) : 1; }
  private grand = false;
  /** A boss near you got its last blow, from anyone. */
  finishes() { this.slowed = LAST.boss; this.grand = true; }
  /** Enemies whom something is on its way to, that the rules let hit already (view/touch.ts). */
  readonly awaited_ = new Set<number>();
  /** What is heard just now belongs to a hit that shows in this very picture. */
  lands = false;
  /** In a pool of the springs, where nobody fights. */
  private get bathes() { return this.game.land.bathes(this.game.position as { x: number; z: number }); }
  get isDown() { return this.down.has(this.game.you); }
  /** You lie on the ground: knocked out, or beside the waterfall until Wim has lifted you up. Nothing that you hold or press begins until then. */
  get lies() { return this.isDown || performance.now() - (this.woke.get(this.game.you) ?? -Infinity) < REVIVE.land * 1000; }
  get serverNow() { return this.now + (this.offset ?? 0); }

  /** Someone went. Who was down then comes back on their feet, so nothing of that may stay. */
  left(who: number) { for (const kept of [this.down, this.fell, this.woke, this.walked, this.stood]) kept.delete(who); this.falling = this.falling.filter(f => f.who !== who); }
  welcome() { this.lent = null; this.bites = []; this.falling = []; this.channel = false; this.charging.clear(); this.pouring.clear(); this.away.clear(); this.awaited.clear(); this.flurry = null; this.held = null; this.imps.clear(); this.swings.clear(); this.looks.clear(); this.down.clear(); this.fell.clear(); this.woke.clear(); this.flights.clear(); sentOf(this.game).clear(); this.armed.clear(); this.built.clear(); this.inCombat = false; this.held_ = null; this.rests = 0; this.again = -1e9; this.hurts.clear(); this.ownHurt = null; this.drainedAt = -1e9; this.offset = null; this.wish = null; this.kept = null; this.stop = null; this.slowed = this.lag = 0; this.answers = []; this.news_ = []; this.harm_ = []; for (const p of this.game.people.values()) p.pose = null; }

  /** Friends who lost their last heart. They fall once their walk is shown up to there, or they would slide on while they lie. */
  private falling: { who: number; m: Record<string, unknown>; at: number }[] = [];
  private fallen(now: number, who?: number) {
    for (const one of this.falling.filter(f => f.who === who || now >= f.at)) { this.falling.splice(this.falling.indexOf(one), 1); this.receive(one.m, now, true); }
  }
  /** Who was hit by a blow that isn't drawn so far yet, see blow-sync.ts. */
  private bites: { m: Record<string, unknown>; /** Null: with the one before it. */ blow: { imp: SeenImp; when: number } | null; /** It never waits longer. */ most: number }[] = [];
  private landed_(all = false) {
    for (let one = this.bites[0]; one && (all || !one.blow || this.now >= one.most || isThere(one.blow) || !this.imps.has(one.blow.imp.id)); one = this.bites[0]) {
      this.bites.shift();
      if ('bit' in one.m) this.bitten(one.m, this.now); else { const rest = this.bites; this.bites = []; this.receive(one.m, this.now); this.bites = rest; }
    }
  }
  /** Somebody lost their last heart. Whatever they were swinging ends with it, or the weapon would go on while they lie there. */
  private falls(who: number, now: number) { this.down.add(who); this.fell.set(who, now); this.cutShort(who, now); this.charging.delete(who); this.pouring.delete(who); }
  private bitten(m: Record<string, unknown>, now: number) {
    const { you } = this.game;
    const who = num(m.bit), health = num(m.health);
    this.hurts.set(who, { at: now, dir: num(m.dir) });
    if (who === you) this.ownHurt = { at: now, dir: num(m.dir), much: health ? hardOf(num(m.did) / Math.max(1, this.most)) : 1, /* The last blow can't take more than was left. */ share: (health ? num(m.did) : Math.min(num(m.did), this.health || num(m.did))) / Math.max(1, this.most), again: isAgain(this.ownHurt ?? undefined, now), around: m.around === true };
    if (who === you) { this.health = health; this.safeUntil = now + HERO.safe; if (!this.pairs) this.wish = null; /* The second slash of a pair still comes. */ this.stop = { left: OWN_HIT.on ? SCRATCH + OUCH * this.ownHurt!.much : OUCH, imps: [] }; }
    if (!health) { this.falls(who, now); }
    this.news_.push({ t: health ? 'bit' : 'fell', who, dir: num(m.dir), did: num(m.did) });
  }
  receive(news: unknown, now: number, late = false) {
    if (typeof news !== 'object' || news === null) return;
    const m = news as Record<string, unknown>, { you } = this.game;
    const whom = num(m.bit ?? m.drained ?? m.woke ?? m.stood);
    if (whom && whom !== you && !late) {
      this.fallen(now, whom);
      if (('bit' in m || 'drained' in m) && !num(m.health) && !this.down.has(whom) && this.game.people.has(whom)) { this.falling.push({ who: whom, m, at: now + this.game.showsLate }); return; }
    }
    if (this.bites.length && ('wakes' in m || 'lie' in m || 'woke' in m)) this.landed_(true);
    // What else is said about somebody's health keeps its place behind it.
    if (this.bites.length && 'health' in m && !('bit' in m)) { this.bites.push({ m, blow: null, most: 0 }); return; }
    if (Array.isArray(m.imps)) this.snapshot(num(m.at), m.imps as number[][], now);
    else if ('armed' in m) { if (num(m.armed) === you) this.slower = null; this.armed.set(num(m.armed), weaponIn(m)); this.built.set(num(m.armed), { quick: num(m.quick) || 1, big: num(m.big) || 1, finales: num(m.finales), opens: m.opens === true, giant: num(m.giant), simmers: num(m.simmers) }); }
    else if ('swing' in m) {
      if (m.swing === you) return;
      const who = num(m.swing), weapon = weaponIn(m), dir = num(m.dir), move = num(m.move);
      this.charging.delete(who);
      const from = m.holds === undefined ? null : this.game.people.get(who)?.shown; if (from) this.leftFrom.set(who, { x: from.x, z: from.z });
      this.looks.set(who, dir); this.swings.set(who, { weapon, dir, move, at: now - num(m.into) / (num(m.quick) || 1), checked: true, quick: num(m.quick) || 1, ...(num(m.into) && { into: num(m.into) }), ...(num(m.turns) && { turns: num(m.turns) }), ...(m.holds !== undefined && { holds: num(m.holds) }), ...(m.turned === true && { turned: true }), ...(Array.isArray(m.points) && { points: { x: num(m.points[0]), z: num(m.points[1]) } }), ...(num(m.finale) && { finale: num(m.finale), flows: num(m.finale) < (this.built.get(who)?.finales ?? 0) }), ...(move === WEAPONS[weapon].moves.length && waitsOf((WEAPONS[weapon] as Weapon).special, num(m.quick) || 1)) });
      this.news_.push({ t: 'swing', who, move, weapon });
    }
    else if ('aimed' in m) {
      const who = num(m.aimed), swing = this.swings.get(who);
      if (who !== you && swing) { swing.dir = num(m.dir); this.looks.set(who, swing.dir); }
    }
    else if ('hit' in m) {
      const imp = this.imps.get(num(m.hit)), mine = m.by === you ? this.swings.get(you) : undefined;
      if (!imp) return;
      // A gust of the Silver Wand hits when it gets there, also while you swing for the next one.
      if (mine && mine.weapon !== 'cloud_staff' && mine.weapon !== 'moonwood_lantern' && !mine.checked && !mine.met?.has(imp.id) && m.far !== true) { this.answers.push(m); return; }
      imp.hp = num(m.hp);
      this.harm(imp.id, num(m.by), num(m.did), imp, m.far === true, m.extra === true, sourceIn(m));
      // Of a spin, each turn shows, and most of them your own screen has seen already.
      // Your swings were shown already when they landed, but nobody saw an arrow's hit before this news. Two that land together are one.
      const arrow = m.far === true && m.extra !== true && kinOf(this.weaponOf(num(m.by))) === 'willow_bow';
      // Each cut of a thrown sickle is one of its own.
      const cuts = m.far === true && m.extra !== true && this.weaponOf(num(m.by)) === 'harvest_sickle';
      imp.hitBy = num(m.by); if (m.by === you) imp.yoursAt = now;
      if (m.by !== you || now - (imp.struckAt ?? -1e9) > (arrow ? 60 : cuts ? -1 : mine?.turns ? Math.max(200, 0.7 * moveIn(mine.weapon, mine.move).time / mine.turns) : 500)) this.mark(imp, num(m.dir), num(m.by), now, m.far === true);
      this.flingAs(imp, m, now);
      if (!imp.hp && m.by === you && (m.far === true ? kinOf(this.weapon) === 'willow_bow' || this.isAway(you) : this.busy(you, now)) && !mine?.turns && !this.hunted(you, this.game.position.x, this.game.position.z) && !this.nearest(this.game.position.x, this.game.position.z, LAST.alone, true)) this.slowed = LAST.long;
      if (!imp.hp) this.news_.push({ t: 'beaten', by: num(m.by), imp: imp.id, kind: imp.kind, x: imp.x, z: imp.z, dir: num(m.dir), weapon: this.weaponOf(num(m.by)) });
    } else if (Array.isArray(m.startled)) {
      for (const id of m.startled) { const imp = this.imps.get(num(id)); if (imp) imp.startledAt = now; }
    } else if ('leaves' in m) {
      const imp = this.imps.get(num(m.leaves)); if (imp) imp.leavesAt = now;
    } else if (Array.isArray(m.kicked)) {
      const by = num(m.by), x = num(m.x), z = num(m.z), reach = num(m.reach), element = m.element as Element;
      const met = m.kicked.flatMap(id => { const imp = this.imps.get(num(id)); return imp ? [{ imp, far: Math.hypot(imp.x - x, imp.z - z) }] : []; }).sort((a, b) => a.far - b.far);
      met.forEach(({ imp, far }, i) => { this.kicks_.push({ id: imp.id, by, x, z, element, at: now + ringComes(far - kindOf(imp).target, reach), among: met.length, first: !i }); });
    } else if ('stung' in m) {
      const imp = this.imps.get(num(m.stung)), kick = this.kicks_.find(k => k.id === imp?.id && k.by === m.by && k.did === undefined);
      // Its number comes with the blow.
      if (kick) kick.did = num(m.did);
      else if (imp) this.harm(imp.id, num(m.by), num(m.did), imp, true, true, sourceIn(m));
    } else if ('bit' in m) {
      const blow = blowOn(this.imps.values(), this.game.people.get(num(m.bit))?.shown);
      if (blow && !isThere(blow)) this.bites.push({ m, blow, most: now + 260 }); else if (this.bites.length) this.bites.push({ m, blow: null, most: 0 }); else this.bitten(m, now);
    } else if ('drained' in m) {
      const who = num(m.drained), health = num(m.health);
      if (who === you) { this.health = health; if (m.own !== true) this.drainedAt = now; }
      if (!health) { this.falls(who, now); this.news_.push({ t: 'fell', who, dir: 0 }); }
    } else if ('wakes' in m) {
      const { x, z } = m.wakes as { x: unknown; z: unknown }; this.wakes = { x: num(x), z: num(z) }; this.whys = WHYS.filter(why => Array.isArray(m.whys) && m.whys.includes(why));
    } else if ('lie' in m) {
      // Who was down already when you came.
      if (Array.isArray(m.lie)) for (const who of m.lie) this.down.add(num(who));
    } else if ('woke' in m) {
      const who = num(m.woke);
      this.down.delete(who); this.walked.delete(who); this.woke.set(who, now);
      if (who === you) { this.health = num(m.health); this.safeUntil = now + HERO.safeAwake; }
      this.news_.push({ t: 'woke', who });
    } else if ('stood' in m) {
      const who = num(m.stood), fell = this.fell.get(who), woke = this.woke.get(who) ?? -Infinity;
      if (fell !== undefined && (woke < fell || now - woke < REVIVE.land * 1000)) this.stood.set(who, now);
      this.down.delete(who); this.fell.delete(who); this.woke.delete(who); }
    else if ('tuft' in m) this.news_.push({ t: 'tuft', who: num(m.tuft), x: num(m.x), z: num(m.z), item: isItemId(m.item) ? m.item : 'thistle_tuft' });
    else if ('fights' in m) this.inCombat = m.fights === true;
    else if ('armor' in m) this.armor = num(m.armor);
    else if ('most' in m) { this.health = num(m.health); this.most = num(m.most); if (m.down === true) this.down.add(you); else this.down.delete(you); }
  }

  private snapshot(at: number, list: number[][], now: number) {
    const guess = at - now;
    this.offset ??= guess;
    // Follow late news slowly and early news quickly.
    this.offset += (guess - this.offset) * (guess > this.offset ? 0.3 : 0.02);
    this.behind.late(this.offset - guess);
    const here = new Set<number>();
    for (const [id = 0, x = 0, z = 0, facing = 0, state = 0, age = 0, hp = 0, mad = 0, kind = 0, form = 0, after = 0, rank = 0, lasts = 1, held = 1, mild = 0] of list) {
      here.add(id);
      const sample: Sample = { at, x, z, facing, state: IMP_STATES[state] ?? 'idle', since: at - age, hp, mad: mad === 1, form, after, held }, imp = this.imps.get(id);
      if (imp) { imp.samples.push(sample); if (imp.samples.length > 20) imp.samples.shift(); if (form !== imp.samples.at(-2)?.form || hp !== imp.hp && !this.awaited_.has(id) && !this.answers.some(m => m.hit === id)) imp.hp = hp; if (lasts !== (imp.lasts ?? 1)) imp.lasts = lasts; if (mild !== (imp.mild ?? 0)) imp.mild = mild; }
      else this.imps.set(id, { ...sample, id, kind: IMP_KIND_IDS[kind] ?? 'imp', rank: isRank(rank) ? rank : 0, samples: [sample], t: age, speed: 0, hitAt: -1e9, feltAt: -1e9, hitDir: 0, gear: this.game.gear, ...(lasts !== 1 && { lasts }), ...(mild && { mild }) });
    }
    for (const id of this.imps.keys()) if (!here.has(id)) this.imps.delete(id);
  }

  private mark(imp: SeenImp, dir: number, by: number, now: number, far = false, /** It is the last one of a swing that hit several. */ last = false, /** It drags it toward so far ahead of you. */ gathers = by === this.game.you && !far ? this.gathersTo() : 0) {
    // A kind that is hard on this side takes no harm. The blade swings on.
    const { damage, push } = this.blowOf(by);
    if (kindOf(imp).takes?.(imp, dir, { damage, push, far }) === 0) { imp.hitAt = imp.struckAt = now; if (moves(by)) { imp.feltAt = now; imp.feltGentle = false; } imp.hitDir = dir; this.news_.push({ t: 'clink', by, x: imp.x - Math.sin(dir) * kindOf(imp).target, z: imp.z - Math.cos(dir) * kindOf(imp).target, dir, weapon: this.weaponOf(by), heavy: false, sparks: !far }); return; }
    imp.hitAt = imp.struckAt = now; imp.hitDir = dir; imp.hitBy = by; if (by === this.game.you) imp.yoursAt = now; imp.gentle = this.game.gear && (far || !!elementsOf(this.game).calm(by));
    if (moves(by)) { imp.feltAt = now; imp.feltGentle = imp.gentle; }
    this.news_.push({ t: 'hit', by, imp: imp.id, kind: imp.kind, x: imp.x, z: imp.z, dir, weapon: this.weaponOf(by), far, ...(last && { last }) });
    if (by === this.game.you && !far && imp.hp > 0) this.guess(imp);
    // Your own blow throws it at once. Everything else comes with the server's word, see flingAs.
    const left = pushLeft(imp.pushes, by, now, true), goes = by === this.game.you && !far && imp.state !== 'stunned' ? kindOf(imp).thrown?.({ push: push * left }) : null;
    const pulls = gathers && by === this.game.you && !far && imp.hp > damage && kindOf(imp).thrown && !elementsOf(this.game).ethereal.has(by) ? pullOf(this.game.position, this.swings.get(by)?.dir ?? dir, gathers, imp, comesAlong(imp)) : null;
    if (pulls) { if (imp.state !== 'stunned') this.fling(imp, endOf(this.game.land, imp, pulls.way, pulls.tiles), DRAG.ms, false, now, null); return; }
    if (!goes) return;
    const { tiles, ms, flies } = shorter(goes, left);
    imp.pushes = pushedBy(imp.pushes, by, tiles, now);
    this.fling(imp, endOf(this.game.land, imp, dir, tiles), ms, flies, now, null);
  }
  /** Whom the ring of somebody's boots is on its way to. did: what it takes, once the server said so. */
  private kicks_: { id: number; by: number; x: number; z: number; element: Element; at: number; among: number; first: boolean; did?: number }[] = [];
  /** It is a blow like any other, pushed away from the boots, when the ring gets there. Nothing stops the ring, so there is no hit stop. */
  private kicked(now: number) {
    if (!this.kicks_.length) return;
    const due = this.kicks_.filter(k => now >= k.at); this.kicks_ = this.kicks_.filter(k => now < k.at);
    for (const { id, by, x, z, element, among, first, did } of due) {
      const imp = this.imps.get(id); if (!imp) continue;
      const dir = Math.atan2(imp.x - x, imp.z - z);
      if (did) this.harm(id, by, did, imp, true, true, 'swing');
      // Whoever it beat has shown that already.
      if (!this.standing(imp)) continue;
      imp.hitAt = now; imp.hitDir = dir; imp.hitBy = by; imp.gentle = false; if (by === this.game.you) imp.yoursAt = now;
      if (moves(by)) { imp.feltAt = now; imp.feltGentle = false; }
      this.news_.push({ t: 'kick', by, imp: id, kind: imp.kind, x: imp.x, z: imp.z, dir, element, among, first });
    }
  }
  /** How far ahead of you the blow that lands now brings everyone together, or 0. */
  private gathersTo(): number { const swing = this.swings.get(this.game.you); return swing ? (this.moveOf(swing).gathers ?? 0) * this.bigOf(this.game.you) : 0; }
  /** These are about to be sucked in by the line of an Emberwood Greatbow, until then. */
  sucks(ids: readonly number[], until: number) { for (const id of ids) this.sucking.set(id, until); }
  private readonly sucking = new Map<number, number>();
  private fling(imp: SeenImp, { x, z }: { x: number; z: number }, ms: number, flies: boolean, now: number, ends: number | null) { delete imp.off; imp.flung = { from: { x: imp.x, z: imp.z }, to: { x, z }, at: now, ms, flies, ends }; }
  /** Somebody tossed it over their head. ends: by the server's clock. */
  tossed(id: number, to: { x: number; z: number }, ms: number, ends: number, high: number) { const imp = this.imps.get(id); if (imp) { this.fling(imp, to, ms, false, this.now, ends); imp.flung!.high = high; } }
  /** The hook of a Nightglass Halberd has it. On your own screen the turn has begun already, so it catches up with the blade. */
  hooked(id: number, by: number, to: { x: number; z: number }, dir: number, off: number, gap: number, ms: number, ends: number) {
    const imp = this.imps.get(id), swing = this.swings.get(by); if (!imp) return;
    this.fling(imp, to, ms, false, this.now, ends);
    if (swing?.weapon === 'nightglass_halberd' && swing.move === WEAPONS.nightglass_halberd.moves.length) imp.flung!.at = Math.min(this.now, swing.at + WEAPONS.nightglass_halberd.special.contact / swing.quick);
    imp.flung!.around = { by, dir, off, gap, caught: this.now };
  }
  /** Where the one on the hook is: out at the end of the blade, and at last where it lands. */
  private onHook({ from, to, at, around }: Flung): { x: number; z: number } {
    const { by, dir, off, gap, caught } = around!, me = (by === this.game.you ? this.game.position : this.game.people.get(by)?.shown) ?? from, t = this.now - at;
    const comes = smooth(Math.min(1, (this.now - caught) / 110)), way = dir + off + wrap(hookWay(t) - off) * comes, far = gap + (HOOK_IN.holds - gap) * comes, drops = smooth(Math.max(0, Math.min(1, (t / HOOK_IN.swings - 0.8) / 0.2)));
    const x = me.x + Math.sin(way) * far, z = me.z + Math.cos(way) * far;
    return { x: x + (to.x - x) * drops, z: z + (to.z - z) * drops };
  }
  /** Whatever holds up your own blade holds up the one on its hook too, or that one would fly on ahead of it. */
  private hangsOn(lost: number) { for (const { flung } of this.imps.values()) if (flung?.around?.by === this.game.you) { flung.at += lost; flung.around.caught += lost; } }
  /** One picture of your own turn with the hook: whoever it comes past is hit now, and not only once the server says so. */
  private hooks(swing: Swing, now: number) {
    const { contact } = WEAPONS.nightglass_halberd.special, { reach } = WEAPONS.nightglass_halberd.special, { x, z } = this.game.position, t = (now - swing.at) * swing.quick - contact;
    if (t <= 0 || this.down.has(this.game.you)) return;
    const was = swing.way ?? hookWay(0), is = swing.way = hookWay(t), met = swing.met ??= new Set<number>();
    if (is === was) return;
    for (const imp of this.imps.values()) {
      const dx = imp.x - x, dz = imp.z - z, way = Math.atan2(dx, dz);
      if (met.has(imp.id) || imp.flung?.around || met.size >= WEAPONS.nightglass_halberd.most || !this.standing(imp) || Math.hypot(dx, dz) > reach * this.bigOf(this.game.you) + kindOf(imp).target + 0.1 || !passes(way - swing.dir, was, is)) continue;
      met.add(imp.id); this.mark(imp, way, this.game.you, now, false, false, HOOK_IN.ahead);
    }
  }
  /** The server says where a hit throws it. If your screen shows that throw already, it only ends in the server's place. */
  private flingAs(imp: SeenImp, m: Record<string, unknown>, now: number) {
    if (!Array.isArray(m.to)) return;
    const to = { x: num(m.to[0]), z: num(m.to[1]) }, { flung } = imp;
    // Your own blows are on the list already, but not what you threw or shot.
    if ((m.by !== this.game.you || !flung || flung.ends !== null) && !m.drags) imp.pushes = pushedBy(imp.pushes, num(m.by), Math.hypot(to.x - imp.x, to.z - imp.z), now);
    if (flung?.around) { flung.ends = num(m.ends); return; }
    if (m.drags && (this.sucking.get(imp.id) ?? 0) > now) { this.sucking.delete(imp.id); this.fling(imp, to, num(m.ms), false, now, num(m.ends)); imp.flung!.sucked = true; return; }
    if (!flung || flung.ends !== null || m.by !== this.game.you) { this.fling(imp, to, num(m.ms), m.flies === true, now, num(m.ends)); if (!moves(num(m.by))) imp.flung!.glides = true; return; }
    // A little further here or there is made up for once it has landed, so that a hit always looks the same.
    flung.ends = num(m.ends);
    if (flung.flies === (m.flies === true) && Math.hypot(to.x - flung.to.x, to.z - flung.to.z) < FLUNG.lets) return;
    const was = alongThrow(flung.from, flung.to, (now - flung.at) / flung.ms);
    flung.to = to; flung.ms = num(m.ms); flung.flies = m.flies === true;
    const is = alongThrow(flung.from, to, (now - flung.at) / flung.ms);
    imp.off = { x: (imp.off?.x ?? 0) + was.x - is.x, z: (imp.off?.z ?? 0) + was.z - is.z };
  }

  /** Call once per drawn frame, before drawing. */
  frame(now: number, elapsedMs: number) {
    this.now = now; this.behind.frame(elapsedMs); this.fallen(now);
    if (this.held_ !== this.weapon) { if (this.held_ !== null) this.lays(this.held_, now); this.held_ = this.weapon; }
    if (this.stop) {
      const held = Math.min(elapsedMs, this.stop.left), mine = this.swings.get(this.game.you);
      const lost = held * (mine ? GOES_ON[mine.weapon]?.[mine.move] ?? 1 : 1);
      // The next swing may begin when it would have without the stop, so nobody attacks slower for hitting.
      if (mine) { mine.at += lost; mine.lent = (mine.lent ?? 0) + lost; }
      this.hangsOn(lost);
      this.stopped = now;
      for (const imp of this.stop.imps) { imp.hitAt += held; if (imp.struckAt !== undefined) imp.struckAt += held; if (imp.feltAt !== undefined) imp.feltAt += held; }
      if ((this.stop.left -= elapsedMs) <= 0) this.stop = null;
    } else if (this.slowed > 0) {
      const lost = elapsedMs * (1 - this.tempo), mine = this.swings.get(this.game.you);
      if (mine) { mine.at += lost; this.again += lost; }
      this.hangsOn(lost);
      for (const imp of this.imps.values()) if (!imp.hp) imp.hitAt += lost;
      this.lag += lost;
      this.slowed = this.hunted(this.game.you, this.game.position.x, this.game.position.z) ? 0 : this.slowed - elapsedMs;
      if (this.slowed <= 0) this.grand = false;
    } else this.lag = Math.max(0, this.lag - elapsedMs * 0.6);
    const at = this.serverNow - BEHIND - this.behind.extra - this.lag;
    for (const imp of this.imps.values()) this.show(imp, at, elapsedMs);
    if (this.bites.length) this.landed_();
    const { you } = this.game;
    for (const [who, swing] of this.swings) {
      const move = this.moveOf(swing);
      if (swing.waits !== undefined) { const held = Math.max(0, now - swing.at - swing.waits); swing.at += held; swing.waited = (swing.waited ?? 0) + held; if (swing.waited > LOST) delete swing.waits; }
      // The point stays out until the dash is over, and only then the blow lands.
      if (swing.holds) { const held = Math.max(0, Math.min(swing.holds, now - swing.at - move.contact + 1)); swing.at += held; swing.holds -= held; }
      if (!swing.checked && who === you && this.passes(swing, now)) { /* one after the other */ } else if (!swing.checked && now - swing.at >= move.contact) {
        swing.checked = true;
        const answers = who === this.game.you ? this.answers : [], known = answers.flatMap(m => this.imps.get(num(m.hit)) ?? []);
        const imps = (known.length ? known : this.reachable(swing)).filter(imp => now - (imp.struckAt ?? -1e9) > 120);
        for (const imp of imps) this.mark(imp, swing.dir, who, now);
        if (imps.length) this.holdFor(stopOf(swing.weapon, swing.move, imps.some(imp => imp.hp <= move.damage)) * (swing.finale ? FINALE.stop : 1) * this.fresh, imps);
        this.answers = [];
        for (const answer of answers) this.receive(answer, now);
      }
      if (move.throws && !swing.thrown && now - swing.at >= move.contact) { swing.thrown = true; this.throws(who, swing); }
      // For as long as a press goes on with the combo.
      if (now - swing.at > move.time + Math.max(500, chainOf(swing.weapon, this.quickOf(who)) + 50) + (swing.flows ? FINALE.waits : 0)) this.swings.delete(who);
    }
    for (const [who, swing] of this.swings) if (swing.turns) this.turn(who, swing, swing.turns, now);
    { const mine = this.swings.get(this.game.you); if (mine?.weapon === 'nightglass_halberd' && mine.move === WEAPONS.nightglass_halberd.moves.length) this.hooks(mine, now); }
    // Nothing holds up a shield in the air: not a hit, not a blow that you take, and not the slow moment after the last enemy.
    for (const [who, flight] of this.flights) this.flies(who, flight, elapsedMs, now);
    this.sent(now); this.rams(now); this.kicked(now);
    if (this.flurry) {
      const last = this.swings.get(you), next = this.flurry.moves[0];
      if (!last || this.isDown || last.weapon !== this.weapon || next === undefined) this.flurry = null;
      else if (now >= last.at - (last.lent ?? 0) + (last.weapon === 'nightglass_daggers' ? turnLasts : last.weapon === 'willow_bow' ? volleyLasts : stabLasts)(last.move, next) / last.quick) this.stab(now, this.flurry.dir, next);
    }
    for (const [id, person] of this.game.people) {
      if (!this.looks.has(id) || this.busy(id, now)) continue;
      if (id === this.game.you && this.turns) continue;
      if (person.walking || (id === this.game.you ? this.game.face !== null : person.aims)) this.looks.delete(id);
    }
    this.happened = this.news_; this.news_ = [];
    this.harmed = this.harm_; this.harm_ = [];
  }

  /** One picture of a swing of yours that hits one after the other: whoever the blade came to since the last one is hit now. Each holds it, the first for as long as ever, those after it for much shorter, and the last a little longer than those. Returns false for a swing that hits all at once. */
  private passes(swing: Swing, now: number): boolean {
    const blade = bladeOf(swing.weapon, swing.move, swing.turned), move = moveIn(swing.weapon, swing.move), arc = this.arcOf(swing);
    if (!blade) return false;
    const met = swing.met ??= new Set<number>(), { from, to } = sweepTime(blade, arc), ms = msOf(swing, now) - move.contact, { x, z } = this.game.position;
    if (ms < from) return true;
    // A blow that was decided as it began hits those that the server said. One that is decided as it lands hasn't been heard of yet.
    const told = this.answers.flatMap(m => this.imps.get(num(m.hit)) ?? []), all = new Set(told.length && !move.charges ? told : [...told, ...this.reachable(swing)]), hit: SeenImp[] = [];
    for (const imp of all) {
      const dx = imp.x - x, dz = imp.z - z, way = Math.max(-arc, Math.min(arc, wrap(Math.atan2(dx, dz) - swing.dir)));
      if (met.has(imp.id) || (Math.hypot(dx, dz) - kindOf(imp).target < 0.14 ? 0 : touches(blade, way)) > ms) continue;
      const first = !met.size && !hit.length;
      met.add(imp.id); hit.push(imp);
      const last = !first && [...all].every(o => met.has(o.id));
      if (now - (imp.struckAt ?? -1e9) > 120) this.mark(imp, swing.dir, this.game.you, now, false, last);
      if (first) swing.fresh = this.fresh;
      const whole = stopOf(swing.weapon, swing.move, imp.hp <= move.damage) * (swing.finale ? FINALE.stop : 1) * (swing.fresh ?? 1), used = swing.held ?? 0, holds = first ? whole : Math.min(whole * (last ? ONE_BY_ONE.last : ONE_BY_ONE.then), Math.max(0, ONE_BY_ONE.most * (last ? 1 : 0.5) - used));
      if (!first) swing.held = used + holds;
      this.holdFor(holds, [imp]);
    }
    if (ms >= to) swing.checked = true;
    const mine = this.answers.filter(m => swing.checked || met.has(num(m.hit)));
    this.answers = this.answers.filter(m => !mine.includes(m));
    for (const answer of mine) this.receive(answer, now);
    return true;
  }
  /** The shield leaves their hand. */
  private throws(who: number, { weapon, dir }: Swing) {
    const at = who === this.game.you ? this.game.position : this.game.people.get(who)?.shown;
    if (!at || !isThrown(weapon)) return;
    this.flights.set(who, new ShieldFlight(weapon, { x: at.x, z: at.z }, dir, this.bigOf(who), this.game.land));
    this.news_.push({ t: 'thrown', by: who, x: at.x, z: at.z, dir, item: weapon });
  }
  /** One picture of its way. Your own hits whoever it passes at once. */
  private flies(who: number, flight: ShieldFlight, ms: number, now: number) {
    const mine = who === this.game.you, home = mine ? this.game.position : this.game.people.get(who)?.shown, own = THROWS[flight.item];
    if (!home || this.down.has(who) || this.weaponOf(who) !== flight.item) { this.flights.delete(who); return; }
    const turned = flight.back, { from, to, dir } = flight.fly(ms, home), dx = to.x - from.x, dz = to.z - from.z, long = Math.hypot(dx, dz);
    if (flight.back && !turned) this.news_.push({ t: 'turned', by: who, x: to.x, z: to.z, dir, item: flight.item });
    if (mine) for (const imp of this.imps.values()) {
      if (flight.met.has(imp.id) || !this.standing(imp)) continue;
      const t = long > 0.01 ? Math.max(0, Math.min(1, ((imp.x - from.x) * dx + (imp.z - from.z) * dz) / long ** 2)) : 0;
      if (Math.hypot(imp.x - from.x - dx * t, imp.z - from.z - dz * t) > own.wide * this.bigOf(who) + kindOf(imp).target) continue;
      flight.met.add(imp.id); this.mark(imp, dir, who, now, true);
    }
    if (flight.near(home, own.near)) this.catches(who, home, dir);
  }
  private catches(who: number, { x, z }: { x: number; z: number }, dir: number) { const { item } = this.flights.get(who)!; this.flights.delete(who); this.news_.push({ t: 'shield-caught', by: who, x, z, dir, item }); }

  /** One picture of a spin. Your own blade cuts right as it comes past, and doesn't wait for the server's word. */
  private turn(who: number, swing: Swing, turns: number, now: number) {
    const was = swing.way ?? DRAWN, is = cutsTo(now - swing.at, turns), at = who === this.game.you ? this.game.position : this.game.people.get(who)?.shown, { reach = 0 } = moveIn(swing.weapon, swing.move);
    swing.way = is;
    if (is === was || !at || this.down.has(who)) return;
    const nth = (way: number) => Math.floor((way - DRAWN) / (Math.PI * 2) + 1e-6);
    if (was === DRAWN || nth(is) > nth(was)) this.news_.push({ t: 'turn', by: who, x: at.x, z: at.z, dir: swing.dir, n: nth(is), of: turns });
    if (who !== this.game.you) return;
    for (const imp of this.imps.values()) {
      const dx = imp.x - at.x, dz = imp.z - at.z, way = Math.atan2(dx, dz);
      if (this.standing(imp) && Math.hypot(dx, dz) < reach * this.bigOf(who) + kindOf(imp).target + 0.1 && passes(way - swing.dir, was, is) && now - (imp.struckAt ?? -1e9) > 90) this.mark(imp, way, who, now);
    }
  }

  private show(imp: SeenImp, at: number, elapsedMs: number) {
    const s = imp.samples, was = imp.state, wasBig = isBig(imp), { x, z } = imp;
    while (s.length > 1 && s[1]!.at <= at) s.shift();
    const from = s[0]!, to = s[1], share = to && to.at > from.at ? Math.max(0, Math.min(1, (at - from.at) / (to.at - from.at))) : 0;
    imp.x = from.x + ((to?.x ?? from.x) - from.x) * share;
    imp.z = from.z + ((to?.z ?? from.z) - from.z) * share;
    const { flung } = imp;
    // After a break in the connection all that it did meanwhile is there at once. It glides there instead of being somewhere else in one picture.
    const starved = s.length === 1 && at - from.at > STARVED, leaps = imp.starved && !starved && !flung;
    if (leaps) { const far = Math.hypot(imp.x - x, imp.z - z); if (far > CATCH_UP.from * elapsedMs && far < CATCH_UP.most) imp.off = { x: x - imp.x, z: z - imp.z, eases: CATCHES_UP }; }
    imp.starved = starved;
    if (flung) {
      const t = this.now - flung.at, over = flung.ends === null ? t > FLUNG.waits : at >= flung.ends, q = Math.min(1, t / flung.ms), here = flung.around ? this.onHook(flung) : flung.high ? { x: flung.from.x + (flung.to.x - flung.from.x) * q, z: flung.from.z + (flung.to.z - flung.from.z) * q } : flung.sucked ? { x: flung.from.x + (flung.to.x - flung.from.x) * suckedBy(q), z: flung.from.z + (flung.to.z - flung.from.z) * suckedBy(q) } : alongThrow(flung.from, flung.to, flung.glides ? softly(q) : q);
      if (over && t >= flung.ms) { imp.off = { x: (imp.off?.x ?? 0) + here.x - imp.x, z: (imp.off?.z ?? 0) + here.z - imp.z }; imp.off.eases = Math.max(FLUNG.eases, Math.min(CATCHES_UP * 1.7, Math.hypot(imp.off.x, imp.off.z) * 80)); /* A friend's blow can have sent it another way. */ imp.flung = undefined; }
      else { imp.x = here.x; imp.z = here.z; }
    }
    if (imp.off) {
      const keeps = Math.exp(-elapsedMs / (imp.off.eases ?? FLUNG.eases));
      imp.off.x *= keeps; imp.off.z *= keeps; imp.x += imp.off.x; imp.z += imp.off.z;
      if (Math.hypot(imp.off.x, imp.off.z) < 0.005) delete imp.off;
    }
    this.yield(imp);
    imp.facing = from.facing + wrap((to?.facing ?? from.facing) - from.facing) * share;
    // A new state begins at its own moment, between two pieces of news.
    const then = at + leadOf(imp, elapsedMs), state = then > at ? s.findLast(one => one.since <= then) ?? from : to && to.since <= at ? to : from;
    imp.state = state.state; imp.since = state.since; imp.mad = state.mad; imp.form = state.form; imp.after = state.after; imp.held = state.held; imp.t = Math.max(0, then - state.since) * paceOf(imp); showsAt(imp, then);
    if (imp.flung?.flies && imp.hp > 0 && imp.state !== 'dead' && imp.state !== 'wind' && imp.state !== 'tired') { imp.state = 'slash'; imp.t = Math.min(this.now - imp.flung.at, imp.flung.ms); }
    imp.speed += (Math.hypot(imp.x - x, imp.z - z) / Math.max(1, elapsedMs) * 1000 - imp.speed) * Math.min(1, elapsedMs / 80);
    if ((imp.state !== was || (isBig(imp) && !wasBig)) && imp.state !== 'sprout' && imp.state !== 'idle' && imp.state !== 'chase' && imp.state !== 'hurt' && imp.state !== 'dead') this.news_.push({ t: imp.state, kind: imp.kind, x: imp.x, z: imp.z, ...(isBig(imp) && { big: true }) });
  }

  /** One that is wider than people steps out of their way at once on this screen, a moment before the server's answer, so that nobody is drawn between its legs. */
  private yield(imp: SeenImp) {
    const { room, radius } = kindOf(imp);
    if (!room || imp.state === 'dead') return;
    for (const { shown } of this.game.people.values()) {
      const dx = imp.x - shown.x, dz = imp.z - shown.z, gap = Math.hypot(dx, dz), short = radius + PLAYER_RADIUS - gap;
      if (short <= 0 || gap < 1e-6) continue;
      const parts = Math.ceil(short / 0.1);
      for (let i = 0; i < parts; i++) roam(this.game.land, imp, dx / gap * short / parts, dz / gap * short / parts, room);
    }
  }

  /** Whether the mouse is on the thread. It has more room once they are hitting it, because it moves about under a mouse that rests. */
  private onKnot(at: { x: number; z: number }) { const room = this.held?.who === 'knot' ? 1.1 : 0.45; return this.knots.some(knot => Math.hypot(knot.x - at.x, knot.z - at.z) < knot.radius + room); }
  /** Whoever an attack goes for: the closest, counting both how far they are and how far off the aim. off: how many tiles further away a whole radian counts, and wide: how far off the aim they may be. at: where the mouse is, if that counts. */
  private quarry(dir: number, within: number, off: number, wide: (gap: number, boss: boolean) => number, at: { x: number; z: number } | null, stays: SeenImp | 'boss' | 'knot' | null): { who: SeenImp | 'boss' | 'knot'; x: number; z: number; radius: number } | null {
    const { x, z } = this.stand;
    let best = null, least = Infinity;
    const look = (who: SeenImp | 'boss' | 'knot', foe: { x: number; z: number }, radius: number, far: number) => {
      const gap = Math.hypot(foe.x - x, foe.z - z) - radius, turn = Math.abs(wrap(Math.atan2(foe.x - x, foe.z - z) - dir));
      if (gap > far || turn > wide(gap, who === 'boss')) return;
      const score = gap + turn * off - (who === stays ? 1.5 : 0) - (who === 'knot' || (at && Math.hypot(foe.x - at.x, foe.z - at.z) < radius + HAND.on) ? 3 : 0);
      if (score < least) { least = score; best = { who, x: foe.x, z: foe.z, radius }; }
    };
    // Whoever lies in wait isn't given away from afar.
    for (const imp of this.imps.values()) if (this.standing(imp)) { const { radius } = kindOf(imp); look(imp, imp, radius, imp.state === 'lurk' ? Math.min(within, HELP - radius) : within); }
    if (this.boss) look('boss', this.boss, this.boss.radius, within);
    // The thread only when the mouse is on it. Without one, when they look at it or nobody else is in reach.
    const alone = !best;
    for (const knot of this.knots) if (at ? this.onKnot(at) : alone || Math.abs(wrap(Math.atan2(knot.x - x, knot.z - z) - dir)) < 0.6) look('knot', knot, knot.radius, within);
    return best;
  }

  /** Whether a blow may be a tiny dash to this enemy, for a weapon that does that: only while nobody at all is in reach, or while the mouse is on this one. */
  private seeks(foe: { x: number; z: number; radius: number }, reach: number, at: { x: number; z: number } | null): boolean {
    const { x, z } = this.stand, near = (o: { x: number; z: number }, radius: number) => Math.hypot(o.x - x, o.z - z) - radius <= reach;
    if (at && Math.hypot(foe.x - at.x, foe.z - at.z) < foe.radius + HAND.on) return true;
    return !(this.boss && near(this.boss, this.boss.radius)) && ![...this.imps.values()].some(imp => this.standing(imp) && near(imp, kindOf(imp).target));
  }

  /** For the boss's drawing: how long until a blow of this person lands, in milliseconds. */
  untilContact(who: number, now: number, /** Until the blade went past everyone, for what happens to all that it hit. */ all = false) {
    if (this.lands) return 0;
    const swing = this.swings.get(who), blade = swing && all ? bladeOf(swing.weapon, swing.move, swing.turned) : null;
    return swing ? Math.max(0, swing.at + this.moveOf(swing).contact + (blade ? sweepTime(blade, this.arcOf(swing)).to / swing.quick : 0) - now) : 0;
  }
  private arcOf(swing: Swing) { return moveIn(swing.weapon, swing.move).arc ?? (WEAPONS[swing.weapon] as Weapon).arc; }
  /** Whether this person's blow is a heavy one, such as the last of a combo. */
  isHeavy(who: number) { const swing = this.swings.get(who); return swing !== undefined && this.moveOf(swing).charges === true; }
  /** A blow landed on the boss. */
  /** extra: it came on top of a blow, such as a burn that goes on. In a group those come several times a second, and nobody knows whose they are, so they neither hold nor shake the picture. */
  struck(by: number, x: number, z: number, dir: number, blocked: boolean, heavy: boolean, extra = false) {
    this.news_.push({ t: blocked ? 'clink' : 'thud', by, x, z, dir, weapon: this.weaponOf(by), heavy, ...(extra && { extra }) });
    const mine = by === this.game.you ? this.swings.get(by) : undefined;
    if (by === this.game.you && !blocked) this.yoursOnBoss = this.now;
    if (mine && !extra && !blocked && !mine.turns) this.holdFor(stopOf(mine.weapon, mine.move) * HEAVY * (mine.finale ? FINALE.stop : 1) * this.fresh);
  }

  private blowName(swing: Swing) { return `${swing.weapon} ${swing.move} ${swing.finale ?? 0}`; }
  /** The server says how much a blow took a while after it landed on this screen, and longer the slower the connection is. A number that waits for that comes too late to belong to the blow. So it shows at once what the same blow took last, and the server's word puts it right (ui/features/damage-sources.ts). */
  private guess(imp: SeenImp) {
    const swing = this.swings.get(this.game.you); if (!swing) return;
    this.guesses(imp, this.blowName(swing), this.moveOf(swing).damage, swing.move >= WEAPONS[swing.weapon].moves.length, swing.move === WEAPONS[swing.weapon].moves.length - 1);
  }
  private guesses(imp: SeenImp, name: string, damage: number, special: boolean, last: boolean) {
    if (this.harm_.some(h => h.who === imp.id && h.by === this.game.you && !h.extra) || this.answers.some(m => m.hit === imp.id && m.by === this.game.you)) return;
    const was = [...this.took.get(name) ?? []].sort((a, b) => a - b), simmers = this.built.get(this.game.you)?.simmers;
    this.harm_.push({ who: imp.id, by: this.game.you, much: was[was.length >> 1] ?? damage * (simmers ? partOf(simmers) : 1), x: imp.x, z: imp.z, extra: false, last: !special && last, from: special ? 'ability' : 'swing', guess: true });
  }

  /** What something extra of a weapon took last, such as the mark of the Nightglass Shield. */
  private readonly more = new Map<WeaponName, number>();
  /** What was shown before the server said it. Two of them can come at once, such as a mark that breaks in a burst. */
  private hoped: { who: number; much: number; at: number }[] = [];
  /** Something extra goes off with your blow in this very picture, so its number shows now too, and the server's word puts it right as with `guess`. Call it while the picture is drawn. much: what it takes if it hasn't happened yet. */
  expects(imp: SeenImp, much: number) {
    if (imp.hp <= this.blowOf(this.game.you).damage) return;
    this.hoped.push({ who: imp.id, much, at: this.now });
    this.harmed.push({ who: imp.id, by: this.game.you, much: Math.round(much * (this.more.get(this.weapon) ?? 1) * 10) / 10, x: imp.x, z: imp.z, extra: true, last: false, from: 'ability', guess: true });
  }

  /** Somebody took health from an enemy. far: with something thrown, which is only part of the combo of a bow or a staff. */
  harm(who: Harm['who'], by: number, much: number, { x, z }: { x: number; z: number }, far: boolean, extra: boolean, from: Source) {
    if (much <= 0) return;
    const swing = this.swings.get(by), { moves } = WEAPONS[swing?.weapon ?? 'fists'], kin = swing && kinOf(swing.weapon);
    const last = !extra && swing !== undefined && (!far || kin === 'willow_bow' || kin === 'bloom_staff') && moves.length > 1 && (swing.turns ? (swing.way ?? 0) > DRAWN + (swing.turns - 1) * Math.PI * 2 : swing.move >= moves.length - 1);
    if (by === this.game.you && !extra) {
      if (swing && !far) { const name = this.blowName(swing), was = this.took.get(name) ?? []; this.took.set(name, [...was, much].slice(-3)); }
      // What they sent out may come to somebody long after the throw, in the middle of the next swing.
      if (far && from === 'ability' && typeof who === 'number' && this.passed.met.has(who)) { const name = `${this.weapon} sent`; this.took.set(name, [...this.took.get(name) ?? [], much].slice(-3)); }
      const early = this.harm_.findIndex(h => h.guess && !h.extra && h.who === who); if (early >= 0) this.harm_.splice(early, 1);
    }
    if (by === this.game.you && extra && from === 'ability') {
      const times = this.more.get(this.weapon) ?? 1, off = (h: { much: number }) => Math.abs(h.much * times - much);
      this.hoped = this.hoped.filter(h => this.now - h.at < 1000);
      const [meant] = this.hoped.filter(h => h.who === who).sort((a, b) => off(a) - off(b));
      if (meant) { this.more.set(this.weapon, much / meant.much); this.hoped.splice(this.hoped.indexOf(meant), 1); }
    }
    this.harm_.push({ who, by, much, x, z, extra, last, from });
  }

  /** Part of the boss came down on the ground. */
  dropped(x: number, z: number, weight: number) { this.news_.push({ t: 'drop', x, z, weight }); }

  standing(imp: SeenImp) { return imp.hp > 0 && imp.state !== 'dead' && imp.state !== 'sprout'; }
  /** The imps that a punch this way would touch, as you see them. */
  private reachable(swing: Swing): SeenImp[] {
    const { dir, weapon } = swing, me = { ...this.game.position }, own: Weapon = WEAPONS[weapon], { most } = own, move = this.moveOf(swing), ahead = move.ahead ?? own.ahead ?? 0, line = move.line ?? own.line, arc = move.arc ?? own.arc, reach = (move.reach ?? own.reach) * this.bigOf(this.game.you), found: { imp: SeenImp; gap: number }[] = [], back = move.behind === undefined ? 0 : move.behind + Math.hypot(me.x - this.began.x, me.z - this.began.z);
    if (!move.damage || move.throws || move.afar || kinOf(weapon) === 'bloom_staff' || kinOf(weapon) === 'willow_bow') return [];
    me.x += Math.sin(dir) * ahead; me.z += Math.cos(dir) * ahead;
    for (const imp of this.imps.values()) {
      const dx = imp.x - me.x, dz = imp.z - me.z, gap = Math.hypot(dx, dz);
      if (line) { const { on, off } = alongLine(dx, dz, dir), { target } = kindOf(imp); if (this.standing(imp) && on > -back && on < reach + target + 0.1 && off <= line + target) found.push({ imp, gap }); continue; }
      if (this.standing(imp) && gap < reach + kindOf(imp).target + 0.1 && Math.abs(wrap(Math.atan2(dx, dz) - dir)) <= arc) found.push({ imp, gap });
    }
    return found.sort((a, b) => a.gap - b.gap).slice(0, most).map(f => f.imp);
  }
  /** The closest standing enemy to a point. angry: only one that isn't wandering peacefully or lying in wait. */
  nearest(x: number, z: number, within: number, angry = false): SeenImp | Fight['boss'] {
    let best: SeenImp | Fight['boss'] = null;
    for (const imp of this.imps.values()) { const gap = Math.hypot(imp.x - x, imp.z - z); if (this.standing(imp) && gap < within && !(angry && (imp.state === 'idle' || imp.state === 'lurk'))) { best = imp; within = gap; } }
    if (this.boss && Math.hypot(this.boss.x - x, this.boss.z - z) - this.boss.radius < within) best = this.boss;
    return best;
  }

  /** Whom a bolt towards this spot is meant for: whoever is there, or else whoever is close to the way there. off: how far off the aim they may be, in radians. */
  meantBy(to: { x: number; z: number }, within: number, reach: number, off: number): { x: number; z: number } | null {
    const { x, z } = this.game.position, there = this.nearest(to.x, to.z, within);
    return there && Math.hypot(there.x - x, there.z - z) < reach ? there : this.quarry(Math.atan2(to.x - x, to.z - z), reach - 0.6, 6, () => off, to, null);
  }

  private chased(who: number): boolean {
    for (const imp of this.imps.values()) if (imp.after === who && this.standing(imp)) return true;
    return false;
  }
  private bossWithin(x: number, z: number): boolean { return this.boss !== null && Math.hypot(this.boss.x - x, this.boss.z - z) < BOSS_NEAR; }
  /** Whether an enemy is after this person, or a boss fights near them. */
  hunted(who: number, x: number, z: number): boolean {
    return this.chased(who) || this.bossWithin(x, z);
  }

  /** Whether this person is in the middle of a punch. */
  busy(who: number, now: number): boolean {
    const swing = this.swings.get(who);
    return swing !== undefined && (now < swing.at - (swing.lent ?? 0) + this.moveOf(swing).time || (this.flurry !== null && who === this.game.you));
  }
  /** How long until you are done with your swing, and how long all of it takes, in milliseconds. */
  swingLeft(now: number): { left: number; every: number } {
    const swing = this.swings.get(this.game.you), every = swing ? this.moveOf(swing).time : 0;
    return { left: swing ? Math.max(0, swing.at - (swing.lent ?? 0) + every - now) : 0, every };
  }
  /** Whether the button for punching is down, since when it is so, and whether it was held before and not only clicked. x and z: where you were in the last picture. */
  private readonly grip = { down: false, since: -1e9, held: false, x: 0, z: 0 };
  /** For so long you walked freely in this swing, in milliseconds. The next one waits for as long, so that letting go between two blows gains nobody anything. */
  private loosened = 0;
  /** Call in every picture. down: whether the button for punching is held. */
  holds(now: number, down: boolean) {
    const { grip } = this, { x, z } = this.game.position;
    if (down !== grip.down) { if (!down) grip.held = now - grip.since > CLICK; grip.down = down; grip.since = now; }
    if ((x !== grip.x || z !== grip.z) && this.isLoose && this.busy(this.game.you, now)) this.loosened += STEP_MS;
    grip.x = x; grip.z = z;
  }
  /** You let go, and the blow is out: nothing holds you back any more, although your swing isn't over. */
  private get isLoose() {
    const { grip } = this, s = this.swings.get(this.game.you), own: Weapon = WEAPONS[this.weapon];
    return own.loose === true && s !== undefined && s.move < own.moves.length && !grip.down && this.wish === null && this.now >= grip.since + (grip.held ? 0 : CLICK) && msOf(s, this.now) >= moveIn(s.weapon, s.move, s.finale).contact;
  }
  get pace() { return this.isLoose ? 1 : this.swings.get(this.game.you)?.turns && this.busy(this.game.you, this.now) ? SPIN.walks : this.charging.has(this.game.you) ? PACES.charging : this.rushing ? RUSHING : this.busy(this.game.you, this.now) ? kinOf(this.weapon) === 'willow_bow' ? this.bowPace : this.casts ?? this.moveOf(this.swings.get(this.game.you)!).walks ?? (WEAPONS[this.weapon] as Weapon).walks ?? PACES.swing : 1; }

  /** How fast you walk while the beam of your staff is on somebody. With nobody in reach you go on as with any weapon, so that you can walk up to them. */
  private get casts() {
    const { move, dir } = this.swings.get(this.game.you)!, own: Weapon = WEAPONS[this.weapon];
    if (this.weapon === 'cloud_staff') return move < own.moves.length && this.lit(dir, own.moves[move]!.reach ?? own.reach, move) ? own.beams : undefined;
    return !move && this.beam && (this.beam.foe !== null || (this.beam.to !== null && this.beam.to !== this.game.you)) ? own.beams : undefined;
  }
  /** Whether an enemy stands where a wave of the Silver Wand goes. */
  private lit(dir: number, reach: number, nth: number) {
    const { x, z } = this.game.position, meets = (at: { x: number; z: number }, body: number) => { const dx = at.x - x, dz = at.z - z, on = dx * Math.sin(dir) + dz * Math.cos(dir); return on > -body && on - body <= reach && Math.abs(dx * Math.cos(dir) - dz * Math.sin(dir)) <= wideAt(nth, Math.max(0, on)) + body; };
    return !!this.boss && meets(this.boss, this.boss.radius) || [...this.imps.values()].some(imp => this.standing(imp) && meets(imp, 0.3));
  }

  /** Whether your special carries you on just now. */
  private get rushing() { const swing = this.swings.get(this.game.you); return swing !== undefined && swing.move >= WEAPONS[swing.weapon].moves.length && this.moveOf(swing).steps === true && (this.moveOf(swing).walks === undefined || this.game.pulled) && this.busy(this.game.you, this.now); }
  private get bowPace() { const s = this.swings.get(this.game.you)!; return bowPace(s.weapon, s.move, msOf(s, this.now) < moveIn(s.weapon, s.move).contact); }

  /** Your blow meets a tree, which holds it for a moment. An enemy that it hit too has done so already. */
  halt(ms: number) { if (!this.swings.get(this.game.you)?.turns) this.stop ??= { left: ms * slowdown.now * weightOf(this.weapon) * this.fresh, imps: [] }; }
  /** Two stops at once are one, as long as the longer of them. */
  private holdFor(ms: number, imps: readonly SeenImp[] = []) { this.stop = { left: Math.max(this.stop?.left ?? 0, Math.min(LONGEST, ms)), imps: [...this.stop?.imps ?? [], ...imps] }; }
  /** Which part of a stop would be felt now, see IN_A_ROW in hit-stop.ts. */
  private get fresh() { return freshness(this.stop ? 0 : this.now - this.stopped); }

  /** How long you have to go on with your combo once the next hit could come. */
  private get chain() { return chainOf(this.weapon, this.quickOf(this.game.you)); }

  /** A dash of yours went through somebody and cut them. */
  cuts(ms: number) { this.holdFor(ms * this.fresh); }

  /** Someone dashes, which cuts their punch short, but not your combo. */
  dashed(who: number, now: number, flit = false) {
    if (who === this.game.you) {
      const last = this.swings.get(who), { kept } = this, until = Math.max(now, dashOf(this.game).ends) + Math.max(HERO.dashed, this.chain);
      if (last && last.move < WEAPONS[last.weapon].moves.length && now <= last.at + this.moveOf(last).time + this.chain + (last.flows ? FINALE.waits : 0)) this.kept = { weapon: last.weapon, move: last.move, finale: last.finale ?? 0, ...(last.turned && { turned: true }), until };
      else this.kept = !last && kept && now <= kept.until ? { ...kept, until } : null;
    }
    this.swings.delete(who); this.looks.delete(who);
    if (who === this.game.you) { if (this.pairs) this.wish = null; this.flurry = null; this.leaps = true; this.again = this.rests = -1e9; const { answers } = this; this.answers = []; for (const answer of answers) this.receive(answer, now); }
    this.news_.push({ t: 'dash', who, ...(flit && { flit }) });
  }

  /** Someone begins a run. It is only walking, faster, so a swing goes on. */
  ran(who: number) { this.news_.push({ t: 'run', who }); }
  /** How much longer than usual enemies are shown behind, in milliseconds. */
  get waits() { return this.behind.extra + this.lag; }
  /** The moment on the server's clock that is on the screen now. */
  get sees(): number { return Math.round(this.serverNow - BEHIND - this.behind.extra - this.lag); }

  /** The server says that somebody who was drawn back swings forward now. */
  throws_(who: number, now: number) { const swing = this.swings.get(who); if (swing?.waits === undefined) return; swing.at = now - swing.waits; delete swing.waits; }
  /** For whatever else belongs to a fight. */
  note(happening: Happening) { this.news_.push(owned(happening)); }

  /** The special of a weapon for both hands begins, as the server will say too. moves: its blows one after another, if it has several, counted on from the combo. Returns false while you can't. */
  special(now: number, dir: number, moves: readonly number[] | null = null, far = 0, /** Which way it takes them, if that isn't the way they strike. */ way = dir): boolean {
    const { you } = this.game, { weapon } = this, last = this.swings.get(you);
    if (this.lies || this.bathes || this.away.has(you) || this.isAway(you) || dashOf(this.game).active || !(WEAPONS[weapon] as Weapon).special || last && last.move >= WEAPONS[weapon].moves.length && this.busy(you, now)) return false;
    this.wish = null;
    if (moves) { this.flurry = { dir, moves: [...moves] }; this.game.pullAlong(dir, lungeSteps(far)); this.stab(now, dir, moves[0]!, far); return true; }
    this.game.stopPull(); this.looks.set(you, dir); this.began = { ...this.game.position };
    if (far) this.game.pullAlong(way, weapon === 'emberwood_crossbow' ? lungeSteps(far) : (weapon === 'bellringer' ? SLAM : LEAP).steps.map(part => part * far));
    const quick = this.built.get(you)?.quick ?? 1, { moves: { length }, special: own } = WEAPONS[weapon] as Weapon;
    this.swings.set(you, own!.steady ? { weapon, dir, move: length, at: now, checked: true, quick: 1, turns: turnsOf(quick).many } : { weapon, dir, move: length, at: now, checked: false, quick, ...waitsOf(own, quick) });
    this.news_.push({ t: 'swing', who: you, move: WEAPONS[weapon].moves.length, weapon });
    if (weapon === 'willow_bow') { const more = volleys().slice(1); this.flurry = more.length ? { dir, moves: more } : null; }
    return true;
  }

  /** The right click that sends something out to this spot, which leaves as its blow lands. */
  sends(now: number, dir: number, to: NonNullable<Swing['sends']>): boolean {
    if (!this.special(now, dir)) return false;
    this.swings.get(this.game.you)!.sends = to; this.switchedAt = now; return true;
  }
  /** Whether a press would be the second half of a double click. */
  tooSoon(now: number) { return now - this.switchedAt < SWITCHED; }
  /** You switch places with what you sent out, at once and in the middle of anything, and go around twice there, as it does where you were. first: asks for it, with the spot where you will be. Returns false if that can't be just now. */
  switches(now: number, dir: number, first: (to: { x: number; z: number }) => void): boolean {
    const { game } = this, { you } = game, out = sentOf(game), sent = out.get(you);
    if (!sent?.switches || this.isDown || this.away.has(you) || this.tooSoon(now)) return false;
    const to = whereIs(sent, now), { x, z, story = 0 } = game.position;
    if (game.land.caveBetween({ x, z }, to)) return false;
    this.switchedAt = now;
    // Your steps until now, so that both sides agree on the spot that you leave.
    game.hurry(); first(to); game.jump({ ...to, story: sent.story ?? 0 });
    out.set(you, switched(sent, { x, z, story }, now + SPINS)); this.leftFrom.set(you, { x, z });
    this.news_.push({ t: 'comes', by: you, ...to, dir: Math.atan2(to.x - x, to.z - z), n: 0 });
    game.stopPull(); this.wish = null; this.pairs = false; this.flurry = { dir, moves: [...ROUNDS] }; this.stab(now, dir, ROUNDS[0]!);
    return true;
  }
  private switchedAt = -1e9;
  /** You dash to a spot, with this blow at the end, or several. It breaks off everything but another dash, also the end of the throw. */
  dashAt(now: number, to: { x: number; z: number }, moves: number | readonly number[], /** It hits everyone on the way: so wide to each side, so far ahead of you, and so far as it ends. bursts: what they come to goes off as they get there, so many tiles around. */ hits: Rams | null = null, /** How fast, and whether through trees. */ { dash, through }: Pick<Sending, 'dash' | 'through'> = {}): boolean {
    const { you, position: me } = this.game, last = this.swings.get(you), dir = Math.atan2(to.x - me.x, to.z - me.z), far = Math.hypot(to.x - me.x, to.z - me.z);
    if (this.lies || this.bathes || this.away.has(you) || dashOf(this.game).active || last && last.move > WEAPONS[last.weapon].moves.length && this.busy(you, now)) return false;
    const all = typeof moves === 'number' ? [moves] : [...moves];
    const from = { x: me.x, z: me.z };
    this.wish = null; this.flurry = { dir, moves: all }; this.game.pullAlong(dir, lungeSteps(far, dash), through); this.stab(now, dir, all[0]!, far, dash);
    this.ram = hits && { ...hits, swing: this.swings.get(you)!, from, dir, far, held: 0, came: 0, until: now + (lungeSteps(far, dash).length + 3) * STEP_MS };
    return true;
  }
  /** Your dash that hits on its way. held: how long its hits have held the picture so far. */
  private ram: Rams & { swing: Swing; from: { x: number; z: number }; dir: number; far: number; held: number; came: number; /** Something stopped them on the way if they aren't there by then. */ until: number } | null = null;
  /** Whoever you come to in your dash is hit in that very picture. The server finds the same a moment later. */
  private rams(now: number) {
    const { ram } = this, { you } = this.game; if (!ram) return;
    const { swing, from, dir, far } = ram, at = this.game.people.get(you)?.shown ?? this.game.position, along = alongLine(at.x - from.x, at.z - from.z, dir).on, over = along > far - 0.15 || now > ram.until, big = this.bigOf(you), on = Math.min(far, along) + (over ? ram.ends : ram.ahead) * big, met = swing.met ??= new Set<number>();
    if (this.swings.get(you) !== swing) { this.ram = null; return; }
    for (const imp of this.imps.values()) {
      const line = alongLine(imp.x - from.x, imp.z - from.z, dir), body = kindOf(imp).target;
      if (met.has(imp.id) || !this.standing(imp) || line.off > ram.wide * big + body || line.on < ram.came - body - (ram.came > 0 ? ram.behind : 0) || line.on > on + body) continue;
      met.add(imp.id); this.mark(imp, dir, you, now);
      // Each is felt, and together they never hold you back from the last one.
      const holds = Math.min(RAMMED.each, RAMMED.most - ram.held); if (holds > 0) { ram.held += holds; ram.until += holds; this.holdFor(holds, [imp]); }
    }
    ram.came = Math.max(0, Math.min(far, along)); if (!over) return;
    this.ram = null; if (!ram.bursts) return;
    // It goes off where it waited, in the picture in which you get there. Nothing holds that picture, because you walk on.
    const x = from.x + Math.sin(dir) * far, z = from.z + Math.cos(dir) * far;
    this.news_.push({ t: 'arrives', by: you, x, z, dir, n: 0 });
    for (const imp of this.imps.values()) {
      if (!this.standing(imp) || Math.hypot(imp.x - x, imp.z - z) - kindOf(imp).target > ram.bursts.wide * big) continue;
      this.mark(imp, Math.atan2(imp.x - x, imp.z - z), you, now, true);
    }
  }
  /** What people have sent out ahead. Yours leaves as your throw lands, and hits whoever it passes at once. */
  private sent(now: number) {
    const out = sentOf(this.game), { you } = this.game, mine = this.swings.get(you);
    if (mine?.sends && !mine.thrown && now - mine.at >= this.moveOf(mine).contact) {
      mine.thrown = true; this.passed = { met: new Set(), on: 0, wide: mine.sends.wide };
      const { x, z, story = 0 } = this.game.position, sent = { ...sentTo(this.game.land, mine.sends.item, mine.sends.own, { x, z, story }, mine.sends, now, mine.dir, this.bigOf(you)), ...(mine.sends.item === 'nightglass_daggers' && { switches: SWITCHES }) };
      out.set(you, sent); this.news_.push({ t: 'sends', by: you, x, z, dir: sent.dir, n: 0 });
    }
    for (const [who, sent] of out) if (now > goneAt(sent) + (who === you ? 0 : 500) || this.down.has(who) || this.weaponOf(who) !== sent.item) out.delete(who);
    const own = out.get(you), { passed } = this; if (!own) return;
    const on = cameBy(own, now); if (!passed.wide || on <= passed.on) return;
    for (const imp of this.imps.values()) {
      const line = alongLine(imp.x - own.from.x, imp.z - own.from.z, own.dir), body = kindOf(imp).target;
      if (passed.met.has(imp.id) || !this.standing(imp) || line.off > passed.wide * this.bigOf(you) + body || line.on < passed.on - body || line.on > on + body) continue;
      passed.met.add(imp.id); this.mark(imp, own.dir, you, now, true);
      this.guesses(imp, `${this.weapon} sent`, (WEAPONS[this.weapon] as Weapon).special?.damage ?? 0, true, false);
    }
    passed.on = on;
  }
  /** Whom yours has hit, and how far it had come by then. */
  private passed = { met: new Set<number>(), on: 0, wide: 0 };

  /** Where a dash of the Silver Spear goes: it bends a little to the enemy closest to your aim, and stops in front of whoever is in the way. */
  dashTo(aim: number, stabs: number) { return this.leapTo(aim, lungeOf(stabs), LUNGE.stops, LUNGE.homes); }
  /** The same for any leap. most: how far it goes at most. stops: how much room it leaves. homes: how far it bends, in radians. */
  leapTo(aim: number, most: number, stops: number, homes: number): { dir: number; far: number } {
    const { x, z } = this.game.position;
    let dir = aim, off = homes;
    const sees = (at: { x: number; z: number }, radius: number) => { const way = Math.atan2(at.x - x, at.z - z), by = Math.abs(wrap(way - aim)); if (by < off && Math.hypot(at.x - x, at.z - z) - radius < most + stops) { off = by; dir = way; } };
    for (const imp of this.imps.values()) if (this.standing(imp)) sees(imp, kindOf(imp).target);
    if (this.boss) sees(this.boss, this.boss.radius);
    return { dir, far: Math.round(Math.min(most, this.room(dir, stops)) * 100) / 100 };
  }
  /** Where the figure of the Nightglass Daggers goes: behind the enemy closest to that way, or in front of one that is too large or too far away for that. Null if nobody is there. */
  standsAt(aim: number): { x: number; z: number } | null {
    const { x, z } = this.game.position;
    let off: number = STANDS.homes, best: { x: number; z: number } | null = null;
    const sees = (at: { x: number; z: number }, radius: number) => {
      const way = Math.atan2(at.x - x, at.z - z), by = Math.abs(wrap(way - aim)), gap = Math.hypot(at.x - x, at.z - z), room = radius + STANDS.behind; if (by >= off || gap - radius >= STANDS.sees) return;
      const far = gap + room <= FIGURE.far ? gap + room : gap - room; off = by; best = { x: x + Math.sin(way) * far, z: z + Math.cos(way) * far };
    };
    for (const imp of this.imps.values()) if (this.standing(imp)) sees(imp, kindOf(imp).target);
    if (this.boss) sees(this.boss, this.boss.radius);
    return best;
  }
  /** One blow of your special. */
  private stab(now: number, dir: number, move: number, far?: number, speed?: number) {
    const { you } = this.game, { weapon } = this, quick = this.built.get(you)?.quick ?? 1;
    this.flurry!.moves.shift(); if (!this.flurry!.moves.length) this.flurry = null;
    if (far === undefined && weapon === 'edelweiss_spear') this.game.pullAlong(dir, carrySteps(Math.min(carriesOn(move), this.room(dir, LUNGE.near)), move, quick));
    if (far !== undefined) this.leftFrom.set(you, { x: this.game.position.x, z: this.game.position.z });
    this.looks.set(you, dir); this.began = { ...this.game.position }; this.swings.set(you, { weapon, dir, move, at: now, checked: false, quick, ...(far !== undefined && { holds: holdsFor(far, weapon, move, quick, speed) }) });
    this.news_.push({ t: 'swing', who: you, move, weapon });
  }
  /** How much pull is left just now. The server gives back only so much each second, and refuses a pull that is longer than what is left. */
  private slack(now: number) { return Math.min(PULL.most, this.spring.left + (now - this.spring.at) / 1000 * PULL.back); }
  /** The weight of this swing takes you along. Returns how far it will have by the time the blow lands, along x and z. */
  private sweep(now: number, swing: Swing, far: number, contact: number, /** It throws you back instead. */ back = false, /** It is a tiny dash to somebody out of reach, so nearly all of it comes before the blow. */ seeks = false): readonly [number, number] | undefined {
    const { you } = this.game, { weapon, move } = swing, shape = seeks ? { before: Math.min(80, contact * 0.9), after: 25, aside: 0 } : pullShape(weapon, move, swing.turned), since = (at: number) => msOf(swing, at) - contact;
    this.game.stopPull();
    if (far < 0.02) return undefined;
    this.spring = { left: this.slack(now) - far * Math.hypot(1, shape.aside), at: now };
    let done = 0;
    // By the clock of the swing, so a hit that holds the blade for a moment holds you too.
    this.game.swept = until => {
      if (this.swings.get(you) !== swing || this.isDown) { this.game.swept = null; return null; }
      const part = pulled(shape, since(until)), goes = far * (part - done), { way } = this.game, dir = back ? swing.dir + Math.PI : swing.dir;
      done = part;
      if (part >= 1) this.game.swept = null;
      // It doesn't hold back anyone walking away.
      if (goes < 0.002 || !back && way && way.dx * Math.sin(dir) + way.dz * Math.cos(dir) < -0.5 * Math.hypot(way.dx, way.dz)) return null;
      const [x, z] = pullAlong(dir, Math.min(goes, this.room(dir)), shape.aside);
      return Math.hypot(x, z) < 0.002 ? null : [Math.round(x * 1000) / 1000, Math.round(z * 1000) / 1000];
    };
    // Steps are whole, so on average you are half of one ahead of the blade.
    return pullAlong(swing.dir, far * pulled(shape, STEP_MS / 2 * swing.quick), shape.aside).map(n => Math.round(n * 1000) / 1000) as [number, number];
  }
  /** Where you are, or where your dash ends. */
  private get stand(): { x: number; z: number; facing: number } {
    const at = { ...this.game.position };
    for (const move of dashOf(this.game).left) this.game.land.stride(at, move);
    return at;
  }
  /** How far you can go this way before you are too close to an enemy, in tiles. */
  private room(dir: number, apart = APART): number {
    const { x, z } = this.stand;
    let room = Infinity;
    const stands = (at: { x: number; z: number }, radius: number) => { const { on, off } = alongLine(at.x - x, at.z - z, dir); if (on > 0 && off < radius + PLAYER_RADIUS) room = Math.min(room, Math.hypot(on, off) - radius - apart); };
    for (const imp of this.imps.values()) if (this.standing(imp)) stands(imp, kindOf(imp).target);
    if (this.boss) stands(this.boss, this.boss.radius);
    return Math.max(0, room);
  }

  /** When they last heard that their bow needs a quiver. */
  private told = -1e9;
  /** Whether the punch you wait for is only one because you hold the button. */
  private wishes = false;
  /** Whether it comes by itself after the one before, which nobody pressed for, see `leads`. */
  private pairs = false;
  /** You let go of it, so that one is off. A press of its own still counts. */
  unwant() { if (this.wishes) this.wish = null; }
  /** Asks for a punch. held: you didn't press again, but hold the button. A press that still waits goes first. */
  want(now: number, held = false) {
    if (held && this.wish !== null) return;
    // The second slash of a pair comes anyway, and a press before it counts as that one.
    if (this.pairs && this.wish !== null) { if (!held) this.pressedAt = now; return; }
    this.wish = now; this.wishes = held; this.pairs = false; if (!this.grand) this.slowed = 0;
    if (!held) { this.pressedAt = now; this.dropCharge?.(); }
  }

  /** How many times as fast you swing just now. */
  /** How much quicker somebody swings through what they wear, 1 without anything. */
  quickOf(who: number) { return this.built.get(who)?.quick ?? 1; }
  private quickness(leaps: boolean) { const { you } = this.game; return Math.round((this.built.get(you)?.quick ?? 1) * (leaps ? FROM_DASH.quick : 1) * 100) / 100; }
  /** You dashed and haven't attacked since. */
  private leaps = false;

  /** Whom a shot goes to. An arrow goes where the mouse is, or to whoever is right beside that. Without a mouse it goes to the closest one in reach. */
  private shotAt(at: { x: number; z: number } | null) {
    const { position } = this.game, { reach } = WEAPONS[this.weapon];
    return at ? this.nearest(at.x, at.z, 0.9) : this.nearest(position.x, position.z, reach, true) ?? this.nearest(position.x, position.z, reach);
  }
  /** While you draw a bow for long, it goes along with where you aim, or the arrow would fly to where they were when you began. Returns what to send once, just before the arrow leaves. */
  follow(now: number, at: { x: number; z: number } | null): { aim: number } | null {
    const swing = this.swings.get(this.game.you), { position } = this.game;
    if (!swing || swing.aimed || kinOf(swing.weapon) !== 'willow_bow') return null;
    // The volleys of a right click go along as well, or somebody would shoot three times at where one enemy was.
    const { contact } = this.moveOf(swing), ms = now - swing.at, threes = swing.weapon === 'willow_bow' && swing.move >= WEAPONS.willow_bow.moves.length;
    if (contact < LONG_DRAW && !threes || ms >= contact) return null;
    const mark = this.shotAt(at) ?? at;
    if (mark && Math.hypot(mark.x - position.x, mark.z - position.z) > 0.2) { swing.dir = Math.atan2(mark.x - position.x, mark.z - position.z); this.looks.set(this.game.you, swing.dir); if (threes && this.flurry) this.flurry.dir = swing.dir; }
    if (ms < contact - AHEAD) return null;
    swing.aimed = true;
    return { aim: Math.round(swing.dir * 100) / 100 };
  }

  /** Whom an attack goes for right now and which way that is, unless it is a staff or a bow. See `punch` for at and hand. */
  private aimFor(now: number, at: { x: number; z: number } | null, hand: { x: number; y: number } | null, move: number): { dir: number; foe: ReturnType<Fight['quarry']> } {
    const { you } = this.game, position = this.stand, own: Weapon = WEAPONS[this.weapon], step = own.moves[move] ?? own.moves[0]!, reach = step.reach ?? own.reach, { held } = this;
    // By where you are drawn, because after a leap the picture is still on its way, and the mouse with it.
    const seen = (!dashOf(this.game).active && this.game.me?.shown) || position, points = at !== null && Math.hypot(at.x - seen.x, at.z - seen.z) > 0.2;
    let dir = points ? Math.atan2(at.x - seen.x, at.z - seen.z) : this.looks.get(you) ?? position.facing, foe: ReturnType<Fight['quarry']>;
    const within = Math.max(HELP - 0.4, own.from * this.pull.from), goesOn = at && hand && held && now < held.until, moved = goesOn ? Math.hypot(hand.x - held.hand.x, hand.y - held.hand.y) : Infinity;
    // Whoever the mouse went to in the meantime is meant, however little it moved.
    const { over } = this, next = goesOn && over !== null && moved > HAND.moves && over !== (held.who === 'boss' ? 0 : held.who === 'knot' ? null : held.who?.id) ? (over ? this.imps.get(over) : this.boss) : null;
    const changes = !!next && Math.hypot(next.x - position.x, next.z - position.z) - ('kind' in next ? kindOf(next).radius : next.radius) < within;
    // With the mouse on the thread they mean the thread, also when it rests there and she is closer.
    if (goesOn && !changes && !this.onKnot(at) && moved < HAND.clear && !(moved > HAND.clear / 2 && Math.abs(wrap(dir - held.aim)) > HAND.turned)) {
      // They go on with the same one, or with whoever is next to it, all around.
      foe = this.quarry(held.dir, within, 0.7, () => 4, null, held.who);
    } else {
      // With keys it looks further to the sides, and all around for the boss or an imp in reach.
      foe = this.quarry(dir, within, at ? 2 : 1, (gap, boss) => (at ? (gap < reach ? HAND.near : HAND.wide) : boss || gap < reach ? 4 : 1.9), at, null);
      this.held = at && hand ? { hand, aim: dir, dir, who: null, until: 0 } : null;
    }
    if (foe && Math.hypot(foe.x - position.x, foe.z - position.z) > 0.05) dir = Math.atan2(foe.x - position.x, foe.z - position.z);
    if (this.held) { this.held.dir = dir; this.held.who = foe?.who ?? null; this.held.until = now + step.time + HAND.lasts; }
    return { dir, foe };
  }
  /** The enemy with the line around it, because the mouse is on it. 0 is the boss. Attacks that go on change over to it. */
  over: number | null = null;
  /** Takes over whom the mouse is on and turns the beam there (ui/features/combat.ts). Whatever draws an attack at them calls it first, so that it goes there in the same picture. */
  points: (() => void) | null = null;
  /** When your beam last went over to somebody else. What the server says shortly after may still be about the one before. */
  turned = -Infinity;
  /** Whom your beam is on, as it is drawn (view/features/healing.ts). */
  beam: { to: number | null; foe: number | null } | null = null;
  /** Your beam goes over to whoever the mouse is on, at once. On nobody, it stays on a friend, and from an enemy it goes to the one nearest the mouse. friend: whom it can heal there. mouse: where it points, if it counts. Returns where they are, for the server. */
  turnBeam(friend: number | null, mouse: { x: number; z: number } | null, life = false): { turn: readonly [number, number]; foe?: number } | null {
    const { beam, over, boss } = this, { people, position, you } = this.game, now = performance.now();
    if (!beam) return null;
    const big = this.bigOf(you), on = beam.foe === null ? null : Math.max(beam.foe, 0), foes = [...this.imps.values()].filter(imp => this.standing(imp)).map(imp => ({ who: imp.id, x: imp.x, z: imp.z, radius: kindOf(imp).target }));
    if (boss) foes.push({ who: 0, x: boss.x, z: boss.z, radius: boss.radius });
    const reaches = (o: { x: number; z: number; radius: number } | undefined) => !!o && Math.hypot(o.x - position.x, o.z - position.z) - o.radius <= WEAPONS.bloom_staff.reach * big;
    const pal = over === null && friend !== null && !this.down.has(friend) ? people.get(friend)?.shown : undefined, meant = pal && reaches({ x: pal.x, z: pal.z, radius: PLAYER_RADIUS }) ? pal : null;
    // Without Life, a friend with full health gets it only by the server's rule (`meansFull`), and loses it to the nearest enemy once that no longer holds.
    const isFull = (id: number | null) => id !== null && (people.get(id)?.well ?? 1) >= 1, near = life ? [] : foes.filter(reaches);
    const needy = !life && [...people].some(([id, p]) => id !== you && !isFull(id) && !this.down.has(id) && Math.hypot(p.shown.x - position.x, p.shown.z - position.z) <= WEAPONS.bloom_staff.reach * big);
    const healed = meant && (life || !isFull(friend) || (!needy && meansFull(meant, mouse, near))) ? meant : null, had = beam.to !== you && beam.to !== null && people.get(beam.to)?.shown, spare = !life && !!had && isFull(beam.to) && !meansFull(had, mouse, near);
    const pointed = over !== null && reaches(foes.find(f => f.who === over));
    // By itself it changes over only so often, because every time is a message.
    const foe = healed ? null : pointed ? over : mouse && (on !== null || spare) && now - this.turned > 120 ? snapsTo(foes, position, mouse, on, big) : null, at = healed ?? foes.find(f => f.who === foe);
    if (!at || (healed ? friend === beam.to : foe === on)) return null;
    beam.to = healed ? friend : null; beam.foe = foe; this.turned = now;
    return { turn: [Math.round(at.x * 100) / 100, Math.round(at.z * 100) / 100], ...(foe && { foe }) };
  }
  /** Whether you turn to an enemy just now. */
  private turns = false;
  /** Call in every picture: while you attack you go on turning to whoever you fight, until the blow lands and again after it. pressing: the button is held. Returns what to send, once for a swing and only if it goes another way by then. */
  steer(now: number, at: { x: number; z: number } | null, hand: { x: number; y: number } | null, pressing: boolean): { aim: number } | null {
    const { you } = this.game, kin = kinOf(this.weapon), swing = this.swings.get(you), busy = this.busy(you, now);
    this.turns = false;
    // Whoever attacks out of a dash turns to them from the click on, while the dash still carries them the other way.
    if (PIVOT.on && dashOf(this.game).active && this.wish !== null && kin !== 'bloom_staff' && kin !== 'willow_bow' && !this.isDown && !this.charging.has(you) && !this.flurry && !this.isAway(you)) { this.turns = true; this.looks.set(you, this.aimFor(now, at, hand, 0).dir); return null; }
    if (kin === 'bloom_staff' || kin === 'willow_bow' || this.isDown || this.charging.has(you) || dashOf(this.game).active || !(pressing || busy || now - this.pressedAt < TURNS)) return null;
    const { contact } = swing ? this.moveOf(swing) : { contact: 0 }, ms = swing ? now - swing.at : 0;
    // A special goes where it was aimed, and so does a blow that is on its way.
    const blade = swing ? bladeOf(swing.weapon, swing.move, swing.turned) : null, ahead = blade ? Math.max(AHEAD, 20 - sweepTime(blade, this.arcOf(swing!)).from / swing!.quick) : AHEAD;
    if (busy && swing && (swing.move >= WEAPONS[swing.weapon].moves.length || (ms >= contact - ahead && ms < contact + 130))) {
      if (swing.aimed || swing.move >= WEAPONS[swing.weapon].moves.length || ms >= contact) return null;
      swing.aimed = true;
      return Math.abs(wrap(swing.dir - (swing.told ?? swing.dir))) > 0.1 ? { aim: Math.round(swing.dir * 100) / 100 } : null;
    }
    const { dir, foe } = this.aimFor(now, at, hand, busy && swing ? swing.move : 0), draws = busy && swing !== undefined && ms < contact;
    if (!foe && !(draws && at)) return null;
    this.turns = true; this.looks.set(you, dir);
    if (draws) swing.dir = dir;
    return null;
  }

  /** Starts the punch you asked for, as soon as you are free to. at: where the mouse points, or null to go for whatever is near. hand: where it is on the screen, whose shorter side is 1. Without it, as with a tap, `at` always counts.
   * Returns what to send to the server. */
  punch(now: number, at: { x: number; z: number } | null, hand: { x: number; y: number } | null = null): { punch: number; seen: number; /** How much longer ago than usual enemies are shown, while news comes unevenly. */ behind?: number; first?: boolean; /** The combo goes on after a dash, see Kept. */ on?: boolean; /** Out of a dash, see FROM_DASH. */ leaps?: true; /** Pressed during that dash, see OPENER in rules/features/way-numbers.ts. */ flows?: true; /** The round comes from the other side, see rules/features/turned.ts. */ over?: true; pull?: readonly [number, number]; at?: readonly [number, number] } | null {
    const { wish } = this, { you } = this.game, last = this.swings.get(you), dash = dashOf(this.game);
    if (wish === null) return null;
    if (now - wish > EARLY || this.lies || this.bathes) { this.wish = null; return null; }
    // Nobody swings a staff while they charge it. A new press ends that first, see `want`.
    if (this.charging.has(you)) { this.wish = null; return null; }
    if (lacksQuiver(this.game.worn)) { this.wish = null; if (now - this.told > 2500) { this.told = now; this.news_.push({ t: 'no-arrows', who: you }); } return null; }
    if (this.flurry || this.away.has(you) || dash.comes(now)) return null;
    const leaps = this.leaps && now <= dash.ends + FROM_DASH.lasts, powers = powersOf(this.game), ambush = powers.strikes(you, this.wishes, now);
    if (now < powers.aloft) { this.wish = now; return null; }
    if (ambush === null) return null;
    const dashed = leaps && !!this.built.get(you)?.opens, opens = dashed || ambush;
    const position = this.stand;
    const over = Math.max(this.rests, last ? last.at - (last.lent ?? 0) + this.moveOf(last).time : -1e9), staff = kinOf(this.weapon) === 'bloom_staff', bow = kinOf(this.weapon) === 'willow_bow';
    if (now < over + this.loosened) return null;
    // What isn't in your hand can't strike.
    if (this.isAway(you)) return null;
    const own: Weapon = WEAPONS[this.weapon], kept = !last && !opens && this.kept?.weapon === this.weapon && now <= this.kept.until ? this.kept : null, was = kept ?? last,
      goesOn = kept !== null || last !== undefined && !opens && last.weapon === this.weapon && last.move < own.moves.length && now <= over + this.chain + (last.flows ? FINALE.waits : 0), finale = goesOn ? nextFinale(was!.move === own.moves.length - 1, was!.finale ?? 0, this.built.get(you)?.finales ?? 0) : 0, move = opens ? own.moves.length - 1 : finale ? was!.move : goesOn ? (was!.move + 1) % own.moves.length : 0;
    // Whoever presses while they dash goes right on into the last blow. Holding the button isn't enough.
    const timed = dashed && this.weapon !== 'bloom_staff' && !this.wishes && wish >= dash.began && wish <= dash.ends, into = timed ? intoOf(own.moves[move]!) : 0;
    // The dash is the wind-up, so that the blow lands as it ends. One that takes longer begins with the dash.
    if (now < dash.ends && (now < dash.began + FROM_DASH.least || now < dash.ends - (moveIn(this.weapon, move, finale).contact - into) / this.quickness(leaps))) return null;
    if (!move && !finale && now < this.again) return null;
    // Every blow of a round comes from the side on which the round began.
    const turned = goesOn && (move || finale) ? !!was!.turned : !move && (goesOn || last?.weapon === this.weapon && now < over + TURNED.waits) && beginsOver(this.weapon, this.bladeAt);
    this.wish = null; this.kept = null; this.loosened = 0;
    if (ambush) powers.hidden.delete(you);
    // By where you are drawn, because after a leap the picture is still on its way, and the mouse with it.
    const seen = (!bow && this.game.me?.shown) || position, points = at !== null && Math.hypot(at.x - seen.x, at.z - seen.z) > 0.2;
    let dir = points ? Math.atan2(at.x - seen.x, at.z - seen.z) : this.looks.get(you) ?? position.facing;
    let foe: ReturnType<Fight['quarry']> = null;
    if (!staff && !bow) {
      ({ dir, foe } = this.aimFor(now, at, hand, move));
    }
    const mark = bow ? this.shotAt(at) : null;
    if (mark && Math.hypot(mark.x - position.x, mark.z - position.z) > 0.05) dir = Math.atan2(mark.x - position.x, mark.z - position.z);
    const quick = this.quickness(leaps), flows = finale < (this.built.get(you)?.finales ?? 0); this.leaps = false;
    this.again = now + (Math.max(moveIn(this.weapon, move, finale, flows).time, own.pause ?? 0) - into) / quick;
    this.looks.set(you, dir);
    // Your shadow strikes where you point too, seen from where it stands (rules/features/daggers.ts).
    const aims = points && !staff && !bow && sentOf(this.game).get(you)?.item === 'nightglass_daggers' ? { x: Math.round(at.x * 100) / 100, z: Math.round(at.z * 100) / 100 } : null;
    this.swings.set(you, { weapon: this.weapon, dir, told: dir, move, ...(aims && { points: aims }), at: now - into / quick, checked: false, quick, ...(into && { into }), ...(turned && { turned }), ...(finale && { finale, flows }) });
    this.news_.push({ t: 'swing', who: you, move, weapon: this.weapon });
    if (!finale && own.moves[move]?.leads) { this.wish = now; this.wishes = false; this.pairs = true; }
    // Its weight pulls you along while the blade is on its way, see swing-pull.ts, but never into an enemy.
    const { pull, contact } = own.moves[move]!, seeks = foe && this.seeks(foe, own.moves[move]!.reach ?? own.reach, at) ? own.moves[move]!.seeks ?? 0 : 0, much = pull * this.pull[this.weapon === 'fists' ? 'fists' : 'thorn_sword'], edge = foe ? Math.hypot(foe.x - position.x, foe.z - position.z) - foe.radius : Infinity;
    // A spear stays as far away as its tip hits. Whoever is only just out of reach is still hit.
    const far = Math.max(0, Math.min(Math.max(much, Math.min(much && much + STRETCH + seeks, foe ? edge - (own.moves[move]!.reach ?? own.reach) * 0.85 : 0)), edge - (own.tip ? own.reach * 0.8 : APART), this.slack(now) - 0.4));
    const dashes = seeks > 0 && far > much + STRETCH;
    const { kicks = 0 } = own.moves[move]!, swept = this.sweep(now, this.swings.get(you)!, kicks ? Math.min(kicks, this.slack(now) - 0.4) : far, contact, kicks > 0, dashes), by = kicks ? undefined : swept;
    return { punch: Math.round(dir * 100) / 100, seen: this.sees, ...(this.behind.extra + this.lag >= 1 && { behind: Math.round(this.behind.extra + this.lag) }), ...(kept ? { on: true as const } : !goesOn && { first: true as const }), ...(leaps && { leaps: true as const }), ...(into && { flows: true as const }), ...(turned && { over: true as const }), ...(by && { pull: by }), ...(aims && { at: [aims.x, aims.z] as const }), ...(staff && at && { at: [Math.round(at.x * 100) / 100, Math.round(at.z * 100) / 100] as const }) };
  }
}

const fights = new WeakMap<Game, Fight>();
/** The drawing and the screens share one. */
export function fightOf(game: Game): Fight {
  let fight = fights.get(game);
  if (!fight) fights.set(game, fight = new Fight(game));
  return fight;
}
