// Fighting, health and drops. The server decides every hit. How imps behave is in imps.ts.
import { takesOf } from './sung';
import type { Adventure } from '../adventure';
import { guardedBy } from './aid';
import { CALM, FALLS, REVIVE, wakesAt } from './revive';
import { isShield, lacksQuiver, wearOf, type ItemId, type Worn } from '../items';
import type { Player } from '../world';
import { DAGGERS } from './dagger-rounds';
import { Dens } from './dens';
import { acted, buildOf, type SlotBuild } from './build';
import { prizeOf, STRONGHOLD } from './hunts';
import { bladeOf, ONE_BY_ONE, sweepTime, touches, type BladeWay } from './blade-way';
import { BEGINS } from './turned';
import { isSpared } from './chatting';
import { isSolving } from './solving';
import { COMBAT, endCombat, inCombat, tellCombat, threaten, watch } from './in-combat';
import { harmIn } from './difficulty';
import { hasDone } from './did';
import { dropsFor, RARE_DROPS } from './drops';
import { fedOf, hasSpice, restOf } from './fed';
import { SPICE } from '../spices';
import type { Feature } from './feature';
import { whoFelled, whyFell, type Why } from './fell';
import { FINALE, finalePower, finaleReach, nextFinale, whirlOf, whirls, WINDS } from './finale';
import { intoOf, twiceOf } from './way-numbers';
import { wornBy } from './gear';
import { threadedBy } from './golden-thread';
import { glowOf } from './glow';
import { GRUDGE, grudgesOf, type Mind } from './grudges';
import { isIntro, isOnOwn, ownStep } from './guide-steps';
import { gainXp, XP } from './levels';
import { outfitHearts } from './outfits';
import { FIRST_HEALTH, HEART_KINDS, nextHealth } from './health';
import { pullOf, type Pull } from './gather';
import { vigorOf, GRAZED, IMP_STATES, Imps, LEASH, SEEN_LATE, wrap, type Imp, type ImpOrders } from './imps';
import { blowOf, comesAlong, fullHealth, IMP_KIND_IDS, kindOf, type ImpKind } from './kinds';
import { powerOf } from './kinds/ranks';
import { givenBy, isAway, lessBy, ownGrudge } from './shield';
import { slowly } from './simmer';
import { weakOf } from './tendrils';
import { homeXp } from './tier-spread';
import { fine, round } from '../numbers';
import { dealsAs, sourceOr } from './sources';

/** Whether blows with it neither push nor stop anyone. client/elements.ts says the same. */
const isCalm = (piece: SlotBuild | null) => !!piece && (piece.elements.includes('fire') || piece.elements.includes('lightning') || !!piece.ethereal);
export interface Weapon {
  /** From the middle of the person to the end of the weapon, in tiles. */
  reach: number;
  /** How far to each side of the aim it hits, in radians. */
  arc: number;
  /** The most enemies one hit can touch. */
  most: number;
  /** How many more hearts it gives while you have it. */
  hearts: number;
  /** An attack turns you to an enemy whose edge is at most this far away, in tiles, and pulls you toward it, see `pull`. About two and a half more than its reach, so that a long weapon finds them from further away. */
  from: number;
  /** How fast you walk during its swings, if not as with most others. */
  walks?: number;
  /** The same for a staff whose beam is on somebody. */
  beams?: number;
  /** Whoever lets go of the button walks at full speed as soon as the blow is out, see `isLoose` in client/fight.ts. */
  loose?: true;
  /** The blow goes around a spot this far in front of them, in tiles, and not around themselves. */
  ahead?: number;
  /** It hits whoever is in a line ahead, this far to each side, and `arc` doesn't count. */
  line?: number;
  /** Whoever is at least this part of the weapon's own reach away is hit by the tip, which does so many times the damage. */
  tip?: { from: number; harder: number };
  /** So many milliseconds have to pass from the beginning of any move until the first one can begin again. Going on with the combo needs no such wait, see `chainOf`. */
  pause?: number;
  /** The combo, one after another. time: until the next can begin. contact: when it lands. stagger: how far it brings a foe with a stagger bar toward falling. Imps have none. push: about 6.5 for each tile.
   * reach and arc: instead of the weapon's own. charges: the server follows the blow until it lands and hits one after the other. Quick cuts without it are decided as they land too, all at once.
   * pull: how far the weight of the swing takes you along, in tiles, or less when an enemy is close. When and which way is in swing-pull.ts. steps: it is a blow of a dash, which begins at once. line and ahead: instead of the weapon's own, and 0 for none. behind: for a `flurry`, everyone they ran past during this blow is hit too, and so many tiles further back. */
  moves: readonly { time: number; contact: number; /** Of a right click that swings forward only once the server says so: how long before it lands that is, and until then they stay drawn back. Then the swing and what it sends off are one movement, however slow the connection is. */ early?: number; damage: number; stagger: number; push: number; pull: number; /** It throws them back so many tiles as it goes off. */ kicks?: number; /** So many times the damage from behind, and whoever is hit there doesn't turn around by it. */ back?: number; /** With nobody in reach it takes them up to so many tiles further, to whoever they go for. */ seeks?: number; reach?: number; arc?: number; line?: number; ahead?: number; behind?: number; steps?: boolean; charges?: boolean; /** It takes the same time however quick the weapon is. */ steady?: boolean; /** The next one follows by itself, so that a click plays both as fast as holding the button does. */ leads?: boolean; /** How fast they walk during this one, instead of the weapon's own. In a dash (`steps`) from the moment that it has taken them there. */ walks?: number; /** The weapon leaves the hand as this lands, see shield-throw.ts. */ throws?: boolean; /** It drags whoever it hits together, to a spot so many tiles ahead, see gather.ts. `push` is then only for those it beats. */ gathers?: number; /** It hits somewhere else than where the weapon is, so the browser waits for the server's word. */ afar?: boolean; /** Which finale it is, see finale.ts. */ finale?: number }[];
  /** What the right mouse button does with a weapon that takes both hands. It isn't part of the combo, and counts as the move after its last. */
  special?: Weapon['moves'][number];
  /** More blows of the special, one right after another, see `flurry`. They count as the moves after it. */
  then?: Weapon['moves'];
}
/** Every number about hitting. A foe with armor takes that much off each hit. */
export const WEAPONS = {
  fists: { reach: 1, arc: 1.35, most: 1, hearts: 0, from: 2.4, moves: [
    { time: 310, contact: 95, damage: 2, stagger: 1, push: 0.9, pull: 0.06 },
    { time: 310, contact: 95, damage: 2, stagger: 1, push: 0.9, pull: 0.06 },
    { time: 460, contact: 135, damage: 2, stagger: 1, push: 2, pull: 0.15 },
  ] },
  /** Players see it as the Wooden Sword. */
  thorn_sword: { reach: 1.42, arc: 1.75, most: 8, hearts: 1, from: 3.9, pause: 600, moves: [
    { time: 330, contact: 145, damage: 6, stagger: 5, push: 1.6, pull: 0.15 },
    { time: 345, contact: 168, damage: 6, stagger: 5, push: 1.7, pull: 0.15 },
    { time: 860, contact: 400, damage: 16, stagger: 24, push: 5.25, pull: 0.3, reach: 1.69, charges: true },
  ], special: { time: 520, contact: 240, damage: 16, stagger: 16, push: 3, pull: 0, reach: 1.9, line: 0.5, behind: 0.4, steps: true, charges: true } },
  // The ones from here on are only in worlds with gear.
  /** It takes both hands. The special's blow is here, and the thorns it raises are in greatsword.ts. */
  greatsword: { reach: 2.1, arc: 1.9, most: 10, hearts: 0, from: 5, moves: [
    { time: 590, contact: 310, damage: 13, stagger: 10, push: 2.4, pull: 0.3, charges: true },
    { time: 580, contact: 280, damage: 13, stagger: 10, push: 2.4, pull: 0.3, charges: true },
    { time: 1190, contact: 630, damage: 27, stagger: 28, push: 5, pull: 0.45, reach: 2.3, arc: 2.85, charges: true },
  ], special: { time: 920, contact: 345, damage: 10, stagger: 24, push: 0, pull: 0, reach: 2.6, arc: 1.15, charges: true } },
  /** Its beam is in healing.ts, with the damage of each pulse. The damage here is for the whole beam. */
  bloom_staff: { reach: 7, arc: 0, most: 1, hearts: 0, from: 0, beams: 0.6, moves: [{ time: 1800, contact: 450, damage: 33, stagger: 1, push: 0, pull: 0, charges: true }], special: { time: 460, contact: 40, damage: 10, stagger: 14, push: 6, pull: 0, reach: 3, charges: true } },
  harvest_sickle: { reach: 1.72, arc: 1.75, most: 8, hearts: 0, from: 4.2, moves: [
    // A slash, two quick ones, and a short breath before two turns, which both hit all around.
    { time: 330, contact: 180, damage: 7, stagger: 5, push: 1.4, pull: 0.12 },
    { time: 285, contact: 145, damage: 6, stagger: 4, push: 0.8, pull: 0.1 },
    { time: 355, contact: 148, damage: 6, stagger: 4, push: 1.2, pull: 0.12 },
    { time: 385, contact: 290, damage: 7, stagger: 6, push: 0.6, pull: 0.2, reach: 1.8, arc: Math.PI, charges: true },
    { time: 580, contact: 115, damage: 11, stagger: 11, push: 3, pull: 0.25, reach: 1.9, arc: Math.PI, charges: true },
  ], special: { /** Of each of its many hits, see THROW in right-clicks.ts. */ time: 430, contact: 210, damage: 3, stagger: 6, push: 1.2, pull: 0, reach: 1.4, line: 0.6, charges: true } },
  /** See bow.ts, which looses the arrows. The numbers here are for each arrow. The last shot is one heavy arrow through everybody, and the right click three volleys of three. The string is all the way back well before `contact`, and is held there (BACK in view/features/bow-pose.ts). */
  willow_bow: { reach: 8.8, arc: 0, most: 1, hearts: 0, from: 0, moves: [
    { time: 390, contact: 130, damage: 9, stagger: 4, push: 0, pull: 0, charges: true },
    { time: 390, contact: 130, damage: 9, stagger: 4, push: 0, pull: 0, charges: true },
    { time: 820, contact: 380, damage: 18, stagger: 12, push: 5, pull: 0, reach: 17, charges: true },
  ], special: { time: 240, contact: 150, damage: 9, stagger: 4, push: 0, pull: 0, charges: true }, then: [
    { time: 240, contact: 150, damage: 9, stagger: 4, push: 0, pull: 0, charges: true },
    { time: 420, contact: 150, damage: 9, stagger: 4, push: 0, pull: 0, charges: true },
  ] },
  acorn_maul: { reach: 1.5, arc: Math.PI, most: 12, hearts: 0, from: 4.8, ahead: 0.8, moves: [
    { time: 750, contact: 430, damage: 14, stagger: 14, push: 3.5, pull: 0.35, charges: true },
    { time: 750, contact: 430, damage: 14, stagger: 14, push: 3.5, pull: 0.35, charges: true },
  ], special: { time: 860, contact: 330, damage: 12, stagger: 14, push: 0, pull: 0, ahead: 2.6, charges: true, afar: true } },
  // The second tier. Each is held like an older one, and has a combo and tricks of its own, see tiers.ts.
  /** A stab, three quick cuts, and a deep stab that sends a feather of light ahead. */
  moonsliver: { reach: 1.56, arc: 1.75, most: 8, hearts: 1, from: 4, pause: 760, moves: [
    { time: 495, contact: 190, damage: 13.5, stagger: 11, push: 2.4, pull: 0.3, reach: 2, line: 0.4 },
    { time: 350, contact: 178, damage: 7.5, stagger: 5, push: 1, pull: 0.1 },
    { time: 350, contact: 184, damage: 7.5, stagger: 5, push: 1, pull: 0.1 },
    { time: 375, contact: 178, damage: 7.5, stagger: 5, push: 1, pull: 0.1 },
    { time: 920, contact: 430, damage: 23, stagger: 30, push: 5.5, pull: 0.45, reach: 2.3, line: 0.55, charges: true },
  ], special: { time: 520, contact: 285, damage: 15, stagger: 6, push: 1.5, pull: 0.1, reach: 5.5, charges: true, afar: true } },
  /** Up from one side and up from the other, nearly all around, but for right behind, and then down in front with everything they have. The one before the last pushes only a little, so that whoever it hit still stands where the last comes down. The special spins with it, see twirl.ts: its numbers are for one cut of each turn, and its time is for all turns together. */
  frostfang: { reach: 2.2, arc: 2.1, most: 10, hearts: 0, from: 5.2, moves: [
    { time: 730, contact: 370, damage: 18, stagger: 13, push: 2.4, pull: 0.35, charges: true },
    { time: 700, contact: 335, damage: 18, stagger: 13, push: 2.4, pull: 0.35, charges: true },
    { time: 860, contact: 440, damage: 24, stagger: 20, push: 2.8, pull: 0.4, reach: 2.6, arc: 2.55, charges: true },
    { time: 1060, contact: 480, damage: 33, stagger: 31, push: 6, pull: 0.5, reach: 3, line: 0.95, charges: true },
  ], special: { time: 2640, contact: 110, damage: 10, stagger: 10, push: 0.5, pull: 0, reach: 2.4, arc: Math.PI, charges: true, steady: true } },
  /** They drag it around from one side and then from the other, and bring it down far ahead. */
  bellringer: { reach: 2.35, arc: 2.1, most: 12, hearts: 0, from: 5.2, moves: [
    { time: 1040, contact: 580, damage: 25, stagger: 18, push: 4.5, pull: 0.45, charges: true },
    { time: 1040, contact: 585, damage: 25, stagger: 18, push: 4.5, pull: 0.45, charges: true },
    { time: 1600, contact: 880, damage: 57, stagger: 40, push: 4, pull: 0.6, reach: 1.9, ahead: 1.5, charges: true },
  ], special: { time: 1000, contact: 480, damage: 32, stagger: 40, push: 5, pull: 0, reach: 1.9, ahead: 1.4, charges: true } },
  /** See bow.ts. One arrow, two side by side, and then a slow draw for three that go through everybody. The numbers are for each arrow. */
  ramhorn_bow: { reach: 9.4, arc: 0, most: 1, hearts: 0, from: 0, moves: [
    { time: 380, contact: 130, damage: 13, stagger: 5, push: 0, pull: 0, charges: true },
    { time: 430, contact: 150, damage: 10, stagger: 4, push: 0, pull: 0, charges: true },
    { time: 1040, contact: 600, damage: 18, stagger: 10, push: 0, pull: 0, reach: 12.4, charges: true },
  ], special: { time: 700, contact: 260, damage: 8, stagger: 5, push: 0, pull: 0, reach: 9, charges: true } },
  /** See crossbow.ts. Five quick bolts, then a huge one that kicks its owner back and bursts, and then it has to be wound again, which is most of the last move's time. You walk as fast as ever but for the huge one. A quick bolt hits only one enemy, so each does a lot: against a single one it beats the Emberwood Greatbow, which is far ahead once several stand in a line. The numbers are for each bolt. */
  emberwood_crossbow: { reach: 8.2, arc: 0, most: 1, hearts: 0, from: 0, moves: [
    { time: 210, contact: 60, damage: 20, stagger: 3, push: 0, pull: 0, charges: true },
    { time: 210, contact: 60, damage: 20, stagger: 3, push: 0, pull: 0, charges: true },
    { time: 210, contact: 60, damage: 20, stagger: 3, push: 0, pull: 0, charges: true },
    { time: 210, contact: 60, damage: 20, stagger: 3, push: 0, pull: 0, charges: true },
    { time: 330, contact: 60, damage: 20, stagger: 3, push: 0, pull: 0, charges: true },
    { time: 1350, contact: 320, damage: 44, stagger: 26, push: 0, pull: 0, kicks: 1.1, charges: true },
  ], special: { time: 460, contact: 90, damage: 24, stagger: 6, push: 0, pull: 0, reach: 7, charges: true } },
  /** See greatbow.ts. Three slow arrows, each of them through everybody, to just before the edge of the picture, and the third with everything they have. An arrow hits harder with everyone it has gone through already. */
  // At the usual zoom (16 tiles tall, view.ts) a wide screen shows 14.2 tiles of ground to each side of you and 14.3 up and down, and an arrow starts about one tile ahead of you, so it ends just before the edge. Patches make it longer without an end.
  emberwood_greatbow: { reach: 12, arc: 0, most: 1, hearts: 0, from: 0, moves: [
    { time: 660, contact: 350, damage: 25, stagger: 10, push: 0, pull: 0, charges: true },
    { time: 660, contact: 350, damage: 25, stagger: 10, push: 0, pull: 0, charges: true },
    { time: 1050, contact: 600, damage: 49, stagger: 30, push: 4, pull: 0, charges: true },
  ], special: { time: 800, contact: 360, damage: 18, stagger: 8, push: 0, pull: 0, charges: true } },
  /** See cloud-staff.ts. A wave of light, and after a longer breath a much larger one. */
  cloud_staff: { reach: 6.5, arc: 0, most: 1, hearts: 0, from: 0, beams: 0.75, loose: true, moves: [
    { time: 450, contact: 165, damage: 4.5, stagger: 5, push: 0, pull: 0, charges: true },
    { time: 970, contact: 485, damage: 8.5, stagger: 12, push: 0, pull: 0, reach: 8.5, charges: true },
  ], special: { time: 640, contact: 250, damage: 9, stagger: 14, push: 9, pull: 0, reach: 3.2, charges: true } },
  /** See harp.ts. Two swings that each send out a note which bounces from one to the next, and a third whose note bounces twice as often. What each bounce does is HARP in healing.ts. */
  moonwood_lantern: { reach: 7, arc: 0, most: 1, hearts: 0, from: 0, walks: 0.9, loose: true, moves: [
    { time: 600, contact: 230, damage: 3.5, stagger: 5, push: 0, pull: 0, charges: true },
    { time: 600, contact: 230, damage: 3.5, stagger: 5, push: 0, pull: 0, charges: true },
    { time: 900, contact: 420, damage: 3.5, stagger: 12, push: 0, pull: 0, charges: true },
  ], special: { time: 560, contact: 170, damage: 20, stagger: 30, push: 6, pull: 0, reach: 3.4, charges: true } },
  /** It takes both hands. Two quick stabs, a longer one, and a bigger one. You walk almost as fast as ever. The special is up to three stabs in a dash, and spear.ts says how many. */
  edelweiss_spear: { reach: 2.95, arc: 1.7, most: 8, hearts: 0, from: 6.8, line: 0.5, tip: { from: 0.6, harder: 1.5 }, walks: 0.88, moves: [
    { time: 340, contact: 130, damage: 8, stagger: 6, push: 0.8, pull: 0.35 },
    { time: 340, contact: 130, damage: 8, stagger: 6, push: 0.8, pull: 0.35 },
    { time: 470, contact: 225, damage: 12, stagger: 10, push: 0.8, pull: 0.5, reach: 3.3, charges: true },
    { time: 800, contact: 345, damage: 23, stagger: 22, push: 5, pull: 0.6, reach: 3.7, line: 0.6, charges: true },
  ], special: { time: 160, contact: 90, damage: 12, stagger: 9, push: 0.8, pull: 0, line: 0.65, behind: 0.6, steps: true, charges: true }, then: [
    { time: 160, contact: 100, damage: 14, stagger: 12, push: 1.8, pull: 0, reach: 3.5, line: 0.9, behind: 0.6, steps: true, charges: true },
    { time: 680, contact: 110, damage: 24, stagger: 24, push: 6, pull: 0, reach: 4.2, line: 1.05, behind: 0.6, steps: true, charges: true },
  ] },
  /** It takes both hands, and reaches further than any sword. A quick jab, only a bump. Two sweeps bring everyone together in front of whoever holds it, a deep jab sinks into that heap, and then the axe is ripped out, which drags them along, and comes right down on them. The last two follow by themselves. The chop hardly pushes, so that the next sweep still finds them there. What the hook does is in halberd.ts. */
  nightglass_halberd: { reach: 2.95, arc: 1.9, most: 12, hearts: 0, from: 5.4, moves: [
    { time: 370, contact: 165, damage: 8, stagger: 7, push: 0.3, pull: 0.25, reach: 3.5, line: 0.65 },
    { time: 740, contact: 370, damage: 20, stagger: 13, push: 2.4, pull: 0.2, charges: true, gathers: 1.75 },
    { time: 730, contact: 360, damage: 20, stagger: 13, push: 2.4, pull: 0.2, charges: true, gathers: 1.75 },
    { time: 520, contact: 290, damage: 18, stagger: 16, push: 0, pull: 0.5, reach: 4, line: 0.8, charges: true, leads: true },
    { time: 250, contact: 80, damage: 10, stagger: 10, push: 0.6, pull: 0, reach: 4.1, line: 0.95, charges: true, gathers: 1.6, leads: true },
    { time: 1030, contact: 415, damage: 42, stagger: 36, push: 1.4, pull: 0.3, reach: 3.4, line: 1.25, charges: true },
  ], special: { time: 880, contact: 200, damage: 30, stagger: 18, push: 3, pull: 0, reach: 3.3, arc: Math.PI, charges: true, afar: true } },
  /** Two short blades, one in each hand. They are quick and light, reach hardly further than an arm, and you walk nearly as fast as ever. All their numbers are in dagger-rounds.ts. */
  nightglass_daggers: DAGGERS,
  /** With the newer kind of gear a shield is a weapon, safe and heavy: a bash from the right, one from the left, and then a bigger one that charges ahead with the whole body. The first two hardly push, or the last would miss. What its right click does is in shield.ts. */
  acorn_shield: { reach: 1.25, arc: 1.2, most: 6, hearts: 0, from: 3.8, moves: [
    { time: 600, contact: 280, damage: 11, stagger: 17, push: 1.5, pull: 0.5, reach: 1.45, arc: 1, charges: true },
    { time: 620, contact: 270, damage: 11, stagger: 17, push: 1.5, pull: 0.5, reach: 1.45, arc: 1, charges: true },
    { time: 860, contact: 385, damage: 17, stagger: 27, push: 7, pull: 0.95, reach: 1.6, arc: 1, charges: true },
  ], special: { time: 520, contact: 250, damage: 12, stagger: 14, push: 2, pull: 0, reach: 4.2, line: 0.45, charges: true, throws: true } },
  /** A thump straight ahead with its whole face, two quick slashes with its rim, and then three whole turns with the shield held out, which carry you forward and hit all around. The slashes follow each other by themselves, and so do the turns, which stop in front of whoever is in the way. How it and the Acorn Shield fly with the right click is THROWS in shield.ts, and the next strike waits until they are caught. */
  silver_shield: { reach: 1.35, arc: 1.65, most: 8, hearts: 0, from: 4, moves: [
    { time: 430, contact: 220, damage: 10, stagger: 14, push: 0.8, pull: 0.6, reach: 1.6, arc: 1, charges: true },
    { time: 240, contact: 138, damage: 6, stagger: 7, push: 1.2, pull: 0.15, leads: true },
    { time: 370, contact: 127, damage: 6, stagger: 7, push: 1.6, pull: 0.15 },
    { time: 330, contact: 235, damage: 6, stagger: 6, push: 0.4, pull: 0.9, reach: 1.5, arc: Math.PI, charges: true, leads: true },
    { time: 210, contact: 105, damage: 6, stagger: 6, push: 0.4, pull: 0.9, reach: 1.5, arc: Math.PI, charges: true, leads: true },
    { time: 520, contact: 105, damage: 8.5, stagger: 12, push: 3, pull: 0.9, reach: 1.6, arc: Math.PI, charges: true },
  ], special: { time: 640, contact: 350, damage: 16, stagger: 20, push: 0, pull: 0, reach: 7.5, line: 0.95, charges: true, throws: true } },
  /** A slash up across, one back down across it, a quick bash through the middle of that cross, and then the whole body turns with the shield held out, which hits everyone around and charges it. That goes right on into one huge bash, which carries them to whoever they go for and lets out everything that it has stored (nightglass-shield.ts). The right click sends its ghost ahead, and `then` is the dash to it. */
  nightglass_shield: { reach: 1.8, arc: 1.65, most: 8, hearts: 0, from: 4.2, walks: 0.8, moves: [
    { time: 400, contact: 190, damage: 9, stagger: 14, push: 1.2, pull: 0.2, charges: true },
    { time: 420, contact: 180, damage: 9, stagger: 14, push: 1.2, pull: 0.2, charges: true },
    { time: 350, contact: 220, damage: 11, stagger: 18, push: 1, pull: 0.85, reach: 2, arc: 1, charges: true },
    { time: 390, contact: 220, damage: 5, stagger: 10, push: 0.3, pull: 0.4, reach: 2.35, arc: Math.PI, charges: true, leads: true },
    { time: 820, contact: 200, damage: 20, stagger: 34, push: 7, pull: 1.5, seeks: 1.4, reach: 2.6, arc: 1.2, charges: true },
  ], special: { time: 340, contact: 130, damage: 6, stagger: 8, push: 0, pull: 0, reach: 9, line: 0.6, charges: true, afar: true, walks: 1 }, then: [
    // It hits whoever they pass on the way, at that moment (`RAMS` in nightglass-shield.ts), and nobody by itself.
    { time: 420, contact: 90, damage: 7, stagger: 10, push: 1.5, pull: 0, steps: true, charges: true, afar: true, walks: 1 },
  ] },
  /** It takes both hands. Three slashes to and fro, the third the biggest, and two hits from a whole turn of the body. How it moves is one curve over all five, with these times in it (client/view/moves/storm-dance.ts), so change both together. Its special is in storm-staff.ts. */
  storm_staff: { reach: 2.55, arc: 1.9, most: 10, hearts: 0, from: 4.7, moves: [
    { time: 320, contact: 185, damage: 8, stagger: 7, push: 1.4, pull: 0.25, charges: true },
    { time: 340, contact: 200, damage: 8, stagger: 7, push: 1.4, pull: 0.35, charges: true },
    { time: 300, contact: 225, damage: 10, stagger: 9, push: 1.2, pull: 0.18, arc: Math.PI, charges: true },
    { time: 520, contact: 420, damage: 10, stagger: 10, push: 1.6, pull: 0.35, reach: 2.6, arc: Math.PI, charges: true },
    { time: 680, contact: 310, damage: 17, stagger: 22, push: 6, pull: 0.5, reach: 2.8, arc: Math.PI, charges: true },
  ], special: { time: 720, contact: 350, early: 150, damage: 27, stagger: 8, push: 0, pull: 0, reach: 1, arc: 0.45, charges: true } },
} as const satisfies Record<string, Weapon>;
/** Which older weapon each of the second tier is like: how it is held, and how hard it strikes what stands around. */
const KIN = { moonsliver: 'thorn_sword', frostfang: 'greatsword', nightglass_halberd: 'greatsword', bellringer: 'acorn_maul', ramhorn_bow: 'willow_bow', emberwood_crossbow: 'willow_bow', emberwood_greatbow: 'willow_bow', cloud_staff: 'bloom_staff', moonwood_lantern: 'bloom_staff', storm_staff: 'greatsword', silver_shield: 'acorn_shield', nightglass_shield: 'acorn_shield' } as const satisfies { readonly [W in keyof typeof WEAPONS]?: keyof typeof WEAPONS };
/** A weapon with ways of its own. */
export type Kin = Exclude<WeaponName, keyof typeof KIN>;
export function kinOf(name: WeaponName): Kin;
export function kinOf(name: string): string;
export function kinOf(name: string): string { return (KIN as Record<string, string>)[name] ?? name; }
/** A blade melded with a Life Pendant passes through enemies: this part of its damage, and no push. Friends it touches get `heals` of what a blow would do, up to `wide` tiles beyond its reach. */
export const ETHEREAL = { damage: 0.2, heals: 0.4, wide: 0.4 } as const;
export type WeaponName = keyof typeof WEAPONS;
/** One move of a weapon. The one after its combo is its special, and then come the other blows of that. flows: whether another finale can follow this one. */
export const moveIn = (name: WeaponName, move: number, finale = 0, flows = false): Weapon['moves'][number] => {
  const { moves, special, then }: Weapon = WEAPONS[name], own = moves[move] ?? then?.[move - moves.length - 1] ?? special ?? moves[0]!, whirl = whirlOf(name, own.contact * WINDS, finale);
  return finale ? { ...own, finale, contact: own.contact + whirl, time: own.contact + whirl + (own.time - own.contact) * (whirls(name) && flows ? FINALE.follow : 1) + (whirls(name) && !flows ? FINALE.rest : 0), push: own.push * FINALE.push, stagger: own.stagger * FINALE.push, charges: true } : own;
};
/** What someone fights with. */
export const isWeapon = (name: unknown): name is WeaponName => typeof name === 'string' && Object.hasOwn(WEAPONS, name) && (name === 'fists' || wearOf(name as ItemId) === 'weapon');
export const weaponOf = ({ weapon }: Worn): WeaponName => (isWeapon(weapon) ? weapon : 'fists');

export const HERO = {
  health: FIRST_HEALTH,
  /** After being hurt, nothing can hurt you again for `safe`. */
  safe: 300, knock: 0.6,
  /** Out of combat (in-combat.ts), and `rest` after you last lost health, you get `heals` of your greatest health back every `heal`. */
  rest: COMBAT.lasts, heal: 1000, heals: 0.02,
  /** Past the first trail, in worlds that have one, it comes `slower` times as slowly, because food is the way to get health back there (CALM_HEALS in food.ts). Tobias chose 6. It never stops, so nobody is stuck without food. */
  slower: 6,
  /** Until then you still get `mends` health back every `mend`, but not in worlds with gear: there, only weapons, pendants and food heal in a fight. */
  mend: 2000, mends: 1,
  down: FALLS, safeAwake: REVIVE.land * 1000 + CALM,
  /** With this part of their greatest health Wim brings people back. Tobias chose it, so that falling costs something. */
  wakes: 0.2,
  /** A combo goes on at least this soon after a dash, or longer if `chainOf` says so. */
  dashed: 350,
} as const;
/** Whether they need food to get health back soon. Not before the first trail is done: nothing to eat grows until then. */
export const restsSlowly = (adventure: Adventure, player: Player) => adventure.intro && ownStep(adventure, player) === 'done';
/** When a combo goes on, the same for every weapon. part: once the next hit could come, people have this part of the weapon's usual time between two hits to press. Whoever is slower begins the combo again. least: never less than this, in milliseconds. */
export const COMBO = { part: 0.6, least: 230 };
/** How long that is for this weapon, in milliseconds. quick: how fast they swing with all that they wear, but not what quickens a single swing, such as a dash. The browser decides by it, and the server allows for messages that come late. */
export function chainOf(name: WeaponName, quick = 1): number {
  const { moves }: Weapon = WEAPONS[name];
  return Math.max(COMBO.least, COMBO.part * moves.reduce((sum, move) => sum + move.time, 0) / moves.length / quick);
}
/** The Bluebell: what all of someone's own come to at most. They do nothing for friends. */
export const SHELTER = { most: 0.3 } as const;
const TUFT = { chance: 0.2, certain: 5 };
/** A punch may be judged by what someone saw this long ago. More would let a changed browser hit the past. */
const LATE = 600, SLACK = 0.35;
/** What flies sets off earlier by as long as news takes there and back, so that its hits are heard of as it gets there on the screen of whoever sent it. No more than this, or a changed browser could hit at once. */
const MOST_AWAY = 250;
/** A blow this near to landing, in milliseconds, comes before a touch that its player saw later. Longer would let a changed browser hide behind its swings. */
const STRIKES = 250;
/** An attack out of a dash: the dash is its wind-up. quick: so many times as fast is this one swing. least: so long the dash goes on before the swing can begin. lasts: a press this long after the dash still counts. The last two are up to the browser, and all in milliseconds. */
export const FROM_DASH = { quick: 1.5, least: 50, lasts: 200 };
/** Where someone was in their combo as they dashed. The dash doesn't interrupt it: whoever strikes soon after goes on with the next blow. */
export interface Kept { weapon: WeaponName; move: number; finale: number; /** It comes from the other side, see turned.ts. */ turned?: boolean; /** Until when that is soon enough. */ until: number }
/** The server lets it begin this long after it heard of the dash, because messages arrive unevenly. */
const DASHED = 1000;
/** The sliders in dev mode can make attacks pull this many times as far. */
export const MOST_PULL = 4;
/** So much further, in tiles, a swing takes you if that is what it needs to hit whoever you aim at. Never more, because a dash with every swing is too much. */
export const STRETCH = 0.2;
/** A bite is decided this many steps after it touches you, so that a dodge you made in time on your screen counts. */
const MERCY = 3;
/** Where pictures are slow, people see an attack later and their dash begins later. A dash still counts up to this many steps after the blow, however slow a browser says it is. */
export const MOST_LATE = 3;
/** Whoever got out of a blow that way is safe for this long, because the same one may still touch them. */
const LET_OFF = 200;
const SEE = 30, SHARE_EVERY = 2;

/** How hard enemies bite on the longer first trail, where people fight for the first time. */
const FIRST_BITES = 0.5;

/** A wide swing on its way through whoever stands there. from and to: when it can touch anyone, in milliseconds from when it lands. was: how far it was a step ago. met: whom it hit, and how near they were. */
interface Sweep { blade: BladeWay; from: number; to: number; was: number; quick: number; met: Map<Imp | Foe, { struck: Struck; gap: number }>; /** What was in its way besides enemies, such as threads, each cut once. */ cut: Set<Foe>; swing: Omit<Struck, 'who'> | null; /** Where they stood in the last step. */ stood: { x: number; z: number } | null }
/** Whoever turns past the blade between two steps is still hit, in milliseconds. */
const SLIPS = 40;

/** Nothing hurts whoever was just kept on their feet, for so many milliseconds. */
const SAVED = 1500;

interface Hero {
  health: number; most: number; /** When their Cloth Hearts heal next. */ knitAt: number; /** What part of `most` comes from what they wear. */ worn: number; safeUntil: number; downUntil: number; /** Whether their browser knows where they will wake up. */ knows?: boolean; /** What Wim may say about it. */ whys?: Why[]; healAt: number; mendAt: number; /** When they last swung at or hit something. */ fought: number;
  /** The combo: which move was last, when the next may start and when the last one started. */
  move: number; free: number; /** Where they pointed as the last one began, if their browser said so. */ points?: { x: number; z: number } | null;
  /** How many attacks they have begun, for whatever counts once in each, see `attackOf`. */
  attacks: number;
  /** Which finale the last move was, 0 for none, and how many their board gives. */
  finale: number; finales: number;
  /** It comes from the other side, see turned.ts. */ turned: boolean;
  kept: Kept | null;
  /** From patches, see ways.ts. */
  opens: boolean; giant: number; simmers: number;
  /** Shift stopped their last attack, but here it had just landed. The one that begins again in its place, which it does by then, does nothing more. move: which one that is. */
  spent: { until: number; move: number } | null;
  /** When the first move may start again, see `pause`. */
  again: number;
  /** Which way they last punched, and where. They look there until they walk on, or with a mouse until the blow is over. */
  look: { dir: number; x: number; z: number } | null;
  /** How many dashes were seen. A new one cuts a punch short. */
  dashes: number;
  /** They already punched out of a dash whose first step is still to come, so that one doesn't cut the punch short. */ ahead: boolean;
  /** Until when one attack may come out of their dash. */ leaps: number;
  /** How many steps later than usual they can still dodge, and the blow that waits for it. */
  late: number; waits: { steps: number; dashes: number; damage: number; dir: number; push: number; foe?: number | undefined; /** It hurts nobody and does this instead. */ then?: () => void } | null;
  bites: { steps: number; x: number; z: number; dir: number; by: ImpKind; rank: number; imp: number }[];
  /** Whether the last news about imps had none in it. */
  alone: boolean;
  /** How much armor they were last told they have, and below 0 before that. */
  armor: number;
  /** What everyone was last told this person fights with. */
  weapon: WeaponName;
  /** What their board makes of it. */
  quick: number; big: number;
  /** How many times as fast as usual their last swing went, with all that quickened it. */
  pace: number;
  /** The blows of a special that are still to come, see `flurry`. */
  flurry: { at: number; dir: number; move: number; /** For how many milliseconds a dash holds this blow back. */ holds: number; /** So many times as strong as usual. */ power: number; /** What happens as it lands, in place of a hit with the weapon itself. */ run?: (() => void) | undefined }[];
  /** Where the last blow of those began. */
  began: { x: number; z: number };
  /** A blow on its way that is decided when it lands. */
  blow: { at: number; dir: number; seen: number; weapon: Weapon; move: Weapon['moves'][number]; /** So many times as strong as usual. */ power?: number; /** What it does instead of a blow. */ run?: () => void; /** A quick cut, which a dash doesn't break off. */ quick?: true; /** Where the pull of the swing has taken them by then, counted as Player.pulled. */ to?: readonly [number, number]; /** It lands at the end of a dash, and waits a little for the last steps of it. */ dashes?: boolean; /** It hits one after the other, see blade-way.ts. */ sweep?: Sweep } | null;
}

/** Something that isn't an imp but can be punched, such as a boss. Its place is read again at every punch. */
export interface Foe { /** Not an enemy but something in the way, such as a thread: a swing meets it on top of whoever else it hits, and it sets nothing off. */ readonly aside?: true; /** The part of its health that it has left, for a boss. */ readonly left?: number; /** For a boss that holds grudges. */ readonly mind?: Mind; readonly x: number; readonly z: number; /** Which way it looks, for hits from behind. */ readonly facing?: number; readonly radius: number; hit(player: Player, damage: number, dir: number, stagger: number, /** With something thrown. */ far?: boolean): void; /** Harm on top of a blow, which no armor stops. Without it, a weak hit does the same. */ harm?(player: Player, damage: number): void }

/** A blow of someone's weapon that landed. move: which one of its combo, from 0. */
export interface Struck { player: Player; who: Imp | Foe; damage: number; dir: number; move: number; /** It came from the other side, see turned.ts. */ turned?: boolean; /** By the tip of a spear. */ tip?: boolean; /** So many milliseconds ago is what the player saw. */ behind?: number; /** It sent out a ring of its own already. */ rang?: true; /** For one of several blows of a special: which move of its weapon it really is, as in `moveIn`. */ then?: number; /** The spot that they pointed at as it began. */ points?: { x: number; z: number }; /** Each of these counts by itself for someone's shadow, which comes from any side for it. */ apart?: true }
/** Called for each of them, after it did its damage, in worlds with gear. Elements and anything else that comes on top of a blow add themselves here. */
/** Called as a left click begins, before anything of it is worked out. leaves: after how many milliseconds it sends something out, or null for a blade. */
export const LEFTS: ((adventure: Adventure, player: Player, leaves: number | null) => void)[] = [];
/** Whether their next attack is the last move of their combo, wherever they are in it (powers.ts). */
export const AMBUSH: ((adventure: Adventure, player: Player) => boolean)[] = [];
export const STRUCK: ((adventure: Adventure, struck: Struck) => void)[] = [];
/** Ends what somebody's weapon was about to send out, and returns whether there was anything. For every weapon in CASTS, see `interrupt`. */
export const BROKEN: ((adventure: Adventure, player: Player) => boolean)[] = [];
/** Nobody points further away than this, in tiles. */
const MOST_POINTS = 40;
/** So many milliseconds after a blow landed here, the browser may still have stopped it before. */
const UNEVEN = 200;
/** What adds to somebody's armor for a moment. */
export const ARMORS: ((adventure: Adventure, player: Player) => number)[] = [];
/** All the armor that somebody has right now: from a shield, from food and for a moment. */
export const armorOf = (adventure: Adventure, player: Player): number => givenBy(wornBy(adventure, player)).armor + (fedOf(player).armor ?? 0) + ARMORS.reduce((sum, more) => sum + more(adventure, player), 0);
/** What changes how much a hit hurts, after armor, also one that no shield can stop. Each gets what is left of the damage and returns what is left then. foe: whose blow it is, if an enemy struck it. */
export const HURTS: ((adventure: Adventure, player: Player, damage: number, foe?: number) => number)[] = [];
/** What can stop a whole hit. Whoever says true has used it up. foe: whose blow it is, or undefined if nobody struck it, such as a falling rock or honey. */
export const WARDS: ((adventure: Adventure, player: Player, foe?: number) => boolean)[] = [];
/** Whoever has thrown their weapon, and can't swing until it is back. */
export const EMPTY_HANDED = new WeakSet<Player>();
/** How far whoever attacks is from what happens here, in milliseconds. late: for how long the news of it was on its way, there and back. behind: how old the enemies are that they see. */
export interface Away { late: number; behind: number }
/** What a weapon does that isn't a blow, called when its attack begins. at: where the mouse points, or null without one. quick: 1.2 is 20% quicker. move: which one of its combo. into: so much of the movement is over already, see OPENER. */
export const CASTS: { [W in WeaponName]?: (adventure: Adventure, player: Player, at: { x: number; z: number } | null, quick: number, dir: number, move: number, into: number, away: Away) => void } = {};
/** Catches what they threw if it is nearly back, because messages arrive unevenly. Returns whether they have it. */
export const CATCHES: { now: (adventure: Adventure, player: Player) => boolean } = { now: () => true };
/** Called once for each swing after that, also for one that hit nobody. */
export const SWUNG: ((adventure: Adventure, swing: Omit<Struck, 'who'>) => void)[] = [];

/** Asked when someone would be knocked out: which part of their health they stay up with instead, or 0. Whoever answers has used it up. */
export const SAVES: ((adventure: Adventure, player: Player) => number)[] = [];
/** Called as soon as someone has lost their last heart. */
export const FELL: ((adventure: Adventure, player: Player) => void)[] = [];
/** Called for everyone who hit an enemy that is beaten now, and for whoever a blow just hurt, in worlds with gear. */
export const KILLED: ((adventure: Adventure, player: Player, imp: Imp) => void)[] = [], HURT: ((adventure: Adventure, player: Player, /** Whose blow it was, if somebody struck it. */ foe?: number) => void)[] = [];
/** still: it never pushes, however angry or beaten its enemy is. drag: it moves them just as far as it says, also heavy and angry ones. */
export interface Blow { damage: number; /** From behind, and it doesn't turn around by it. */ fromBack?: boolean; stagger: number; push: number; still?: boolean; drag?: boolean; /** It drags them there instead, unless it beats them. */ pulls?: Pull; /** Light ones that a hit usually throws only flinch, and go on. */ soft?: boolean; /** It pushes nobody and stops no attack, see `brush` in imps.ts. last: one that makes somebody flinch who isn't attacking. */ light?: 'light' | 'last' }
/** An explosion. `damage` is for what it hit first, and `near` for whatever else is within `blast` tiles. */
export interface Blast extends Blow { near: number; blast: number }
/** Whether somebody here stands behind this enemy: nearly the way it looks away from. */
const BACK = 1.3;
export const isBehind = (who: { readonly x: number; readonly z: number; readonly facing?: number }, from: { x: number; z: number }) => who.facing !== undefined && Math.abs(wrap(Math.atan2(who.x - from.x, who.z - from.z) - who.facing)) < BACK;
/** How far something is along a line this way, and how far beside it. */
export const alongLine = (dx: number, dz: number, dir: number) => ({ on: dx * Math.sin(dir) + dz * Math.cos(dir), off: Math.abs(dx * Math.cos(dir) - dz * Math.sin(dir)) });
interface Target { who: Imp | Foe; x: number; z: number; radius: number; hit(dir: number, blow: Blow): void }

class Fight {
  readonly imps: Imps;
  readonly foes = new Set<Foe>();
  private readonly heroes = new Map<string, Hero>();
  private steps = 0;
  /** Made on the first step, when everything that was saved stands in its place. */
  private homes: Dens | null = null;
  get dens(): Dens { return this.homes ??= new Dens(this.adventure, this.imps); }

  constructor(private readonly adventure: Adventure) {
    this.imps = new Imps(adventure, (p, imp) => this.canFight(p) && !isSpared(adventure, p, imp.target === p.id, this.hero(p).fought), (p, imp) => { this.hero(p).bites.push({ steps: MERCY + this.hero(p).late, x: p.x, z: p.z, dir: imp.dir, by: imp.kind, rank: imp.rank, imp: imp.id }); },
      (p, imp, damage, dir, push = HERO.knock) => this.hurt(p, damage, dir, push, imp.id),
      p => this.looks(p),
      (by, imp, angle, hit) => this.hit(by, imp, angle, hit),
      (p, seen) => { const { blow } = this.hero(p); return !!blow && !blow.run && blow.seen <= seen && blow.at - adventure.now < STRIKES; });
  }

  /** They swing at or hit something. That alone is no fight, see in-combat.ts. */
  private fights(hero: Hero) { hero.fought = this.adventure.now; }
  /** Which way someone looks. */
  private looks(p: Player): number { const { look, free } = this.hero(p); return look && (p.face === null ? Math.hypot(p.x - look.x, p.z - look.z) < 0.1 : this.adventure.now < free) ? look.dir : p.facing; }

  /** By name, so that leaving and coming back doesn't heal you. */
  hero(player: Player): Hero {
    const key = this.adventure.key(player);
    let hero = this.heroes.get(key);
    if (!hero) this.heroes.set(key, hero = { armor: -1, health: this.most(player), most: this.most(player), worn: this.fromGear(player), safeUntil: 0, downUntil: 0, healAt: 0, knitAt: 0, fought: -Infinity, mendAt: this.adventure.now + HERO.mend, move: -1, attacks: 0, finale: 0, finales: 0, turned: false, kept: null, spent: null, opens: false, simmers: 0, giant: 0, free: 0, again: 0, dashes: player.dashes, ahead: false, leaps: 0, late: 0, waits: null, bites: [], alone: false, weapon: 'fists', quick: 1, pace: 1, big: 1, flurry: [], began: { x: 0, z: 0 }, blow: null, look: null });
    return hero;
  }
  /** The most health someone has of their own. It is saved. */
  private own(player: Player): number { return Number(this.adventure.recall(`combat:health:${this.adventure.key(player)}`) ?? HERO.health); }
  /** With what their weapon and their outfit add. */
  private most(player: Player): number {
    const { adventure } = this, worn = wornBy(adventure, player), gear = adventure.gear ? buildOf(adventure, player).health + givenBy(worn).health : 0;
    const plain = nextHealth(this.own(player), WEAPONS[weaponOf(worn)].hearts + outfitHearts(adventure, player)) + gear;
    return adventure.gear ? Math.round(plain * threadedBy(adventure, player)) : plain;
  }
  /** How much of it goes with what they wear: a weapon's heart, a shield and the patchwork, but not what they ate. Nothing in worlds without gear, where only having the sword counts. */
  private fromGear(player: Player): number {
    const { adventure } = this;
    if (!adventure.gear) return 0;
    const fed = (fedOf(player).hearts ?? 0) * HEART_KINDS[0].adds;
    return this.most(player) - fed - nextHealth(this.own(player), outfitHearts(adventure, player));
  }
  /** Sees whether their greatest health has changed. A new heart is full, and one that goes takes only what no longer fits. What people wear keeps the same part of it full instead, or they would heal by taking a shield or a sword off and putting it on again. */
  private measure(player: Player) {
    const hero = this.hero(player), most = this.most(player), worn = this.fromGear(player), geared = hero.most + worn - hero.worn;
    if (most === hero.most && worn === hero.worn) return;
    if (!hero.downUntil) {
      if (worn !== hero.worn && hero.health > 0) hero.health = Math.max(0.01, round(hero.health * geared / hero.most));
      hero.health = Math.min(most, hero.health + Math.max(0, most - geared));
    }
    hero.most = most; hero.worn = worn;
    this.tell(player);
  }
  /** That many more hearts, or better ones, which are full. Fewer than 0 takes them away. */
  grow(player: Player, hearts: number) {
    const { adventure } = this;
    adventure.remember(`combat:health:${adventure.key(player)}`, nextHealth(this.own(player), hearts));
    this.measure(player);
  }
  /** Shows someone their own health. */
  private tell(player: Player) { const hero = this.hero(player); this.adventure.news('combat', { health: hero.health, most: hero.most, down: hero.downUntil > 0 }, player); }
  canFight(p: Player) { const h = this.hero(p); return !h.downUntil && h.safeUntil <= this.adventure.now + HERO.safe; }

  joined(player: Player) {
    const hero = this.hero(player);
    hero.armor = -1; hero.alone = false; hero.dashes = player.dashes; hero.late = 0; hero.waits = null; hero.bites = []; hero.weapon = 'fists'; hero.quick = hero.big = 1; hero.finales = 0; hero.opens = false; hero.giant = 0; hero.simmers = 0; hero.blow = null; hero.flurry = [];
    for (const other of this.adventure.players.values()) if (other !== player && this.hero(other).weapon !== 'fists') this.arm(other, player);
    this.tell(player); tellCombat(this.adventure, player);
    const lie = [...this.adventure.players.values()].filter(p => p !== player && this.hero(p).downUntil).map(p => p.id);
    if (lie.length) this.adventure.news('combat', { lie }, player);
  }

  /** Tells what someone fights with, and what their board makes of it. */
  private arm(who: Player, to?: Player) {
    const { weapon, quick, big, finales, opens, giant, simmers } = this.hero(who);
    this.adventure.news('combat', { armed: who.id, weapon, ...(this.adventure.gear && { quick, big, ...(finales && { finales }), ...(opens && { opens }), ...(giant && { giant }), ...(simmers && { simmers }) }) }, to);
  }

  step() {
    const { adventure } = this;
    this.steps++;
    this.imps.look();
    this.dens.step();
    this.imps.step();
    watch(adventure, this.imps.all.values(), this.foes);
    for (const player of adventure.players.values()) this.look(player);
    if (this.steps % SHARE_EVERY === 0) this.share();
  }

  /** Looks again at what they fight with and what their board makes of it. A Rush calls it at once, so that the very next swing is faster. */
  rearm(player: Player) {
    const { adventure } = this, hero = this.hero(player), weapon = weaponOf(wornBy(adventure, player)), { quicker = 1, bigger = 1, finales = 0, opens = false, giant = 0, simmers = 0 } = adventure.gear ? buildOf(adventure, player).slots.weapon ?? {} : {};
    if (weapon !== hero.weapon) this.lays(player, hero);
    if (weapon !== hero.weapon || quicker !== hero.quick || bigger !== hero.big || finales !== hero.finales || opens !== hero.opens || giant !== hero.giant || simmers !== hero.simmers) { hero.simmers = simmers; hero.weapon = weapon; hero.finales = finales; hero.opens = opens; hero.giant = giant; hero.quick = quicker; hero.big = bigger; this.arm(player); }
  }

  /** They have another weapon in their hands, also in the middle of a fight. Whatever they did with the one before ends, and the new one begins its combo from the start, but no sooner than after that swing. Only a beam holds nobody up, as when they let go of it. */
  private lays(player: Player, hero: Hero) {
    const { now } = this.adventure;
    for (const ends of BROKEN) ends(this.adventure, player);
    hero.blow = null; hero.flurry = []; hero.move = -1; hero.finale = 0; hero.kept = null; hero.spent = null;
    if (hero.weapon === 'bloom_staff') hero.free = hero.again = Math.min(hero.free, now);
  }

  private look(player: Player) {
    const { adventure } = this, { now } = adventure, hero = this.hero(player);
    this.rearm(player);
    this.measure(player);
    if (adventure.gear) { const armor = round(armorOf(adventure, player)); if (armor !== hero.armor) { hero.armor = armor; adventure.news('combat', { armor }, player); } }
    if (hero.look && now < hero.free) { hero.look.x = player.x; hero.look.z = player.z; }
    if (hero.downUntil) {
      hero.blow = null; hero.flurry = [];
      // So that the land there has grown by then.
      if (!hero.knows) { hero.knows = true; const { x, z } = wakesAt(adventure, player); adventure.news('combat', { wakes: { x: round(x), z: round(z) }, whys: hero.whys ?? [] }, player); }
      if (now < hero.downUntil) return;
      hero.knows = false;
      const start = wakesAt(adventure, player);
      hero.downUntil = 0; hero.health = Math.ceil(hero.most * HERO.wakes); hero.safeUntil = now + HERO.safeAwake; hero.free = now + REVIVE.land * 1000; hero.move = -1; hero.bites = []; hero.waits = null;
      endCombat(adventure, player);
      adventure.moveTo(player, start.x, start.z);
      adventure.news('combat', { woke: player.id, health: hero.health });
      return;
    }
    if (player.dodge) hero.bites = [];
    const { waits } = hero;
    if (waits && player.dashes !== waits.dashes) { hero.waits = null; hero.safeUntil = Math.max(hero.safeUntil, now + LET_OFF); }
    else if (waits && --waits.steps <= 0) { hero.waits = null; waits.then?.(); if (!waits.then || waits.damage) this.wound(player, hero, waits.damage, waits.dir, waits.push, waits.foe); }
    if (player.dashes !== hero.dashes) { hero.dashes = player.dashes; if (!hero.ahead) this.breaksOff(player, hero, now); hero.ahead = false; }
    else if (hero.ahead && !adventure.dashComes(player)) hero.ahead = false;
    const { blow } = hero;
    if (blow?.sweep) {
      const { sweep } = blow, since = (now - blow.at) * sweep.quick;
      if (since >= sweep.from) { sweep.stood = blow.to ? this.by(player, blow.to) : { x: player.x, z: player.z }; this.strike(player, blow.dir, blow.seen + now - blow.at, blow.weapon, blow.move, sweep.stood, blow.power, sweep, since); sweep.was = since; if (since >= sweep.to) this.settle(hero, true); }
    } else if (blow && now >= blow.at && !(blow.dashes && player.lunge.left > player.lunge.later + 0.15 && now < blow.at + 150)) { hero.blow = null; if (blow.run) blow.run(); else this.strike(player, blow.dir, blow.seen + now - blow.at, blow.weapon, blow.move, (blow.to && this.by(player, blow.to)) || undefined, blow.power); }
    const [next] = hero.flurry;
    if (next && now >= next.at && !hero.blow) { hero.flurry.shift(); this.stab(player, next); }
    for (const bite of hero.bites) if (--bite.steps <= 0) this.bite(player, hero, bite);
    hero.bites = hero.bites.filter(b => b.steps > 0);
    const fights = inCombat(adventure, player), knits = adventure.gear && fights && !hero.downUntil && hero.health < hero.most ? buildOf(adventure, player).knits : 0;
    if (!knits) hero.knitAt = now + HERO.heal;
    else if (now >= hero.knitAt) { hero.health = Math.min(hero.most, hero.health + knits); hero.knitAt = now + HERO.heal; this.tell(player); }
    if (hero.health >= hero.most || (adventure.gear && (now < hero.healAt || fights))) hero.mendAt = now + HERO.mend;
    else if (now >= hero.healAt && !fights) {
      hero.health = Math.min(hero.most, hero.health + round(Math.ceil(hero.most * HERO.heals) * restOf(player) * (1 + (fedOf(player).mends ?? 0)))); hero.healAt = now + HERO.heal * (restsSlowly(adventure, player) ? HERO.slower : 1) / (1 + (fedOf(player).rests ?? 0)); hero.mendAt = now + HERO.mend;
      this.tell(player);
    } else if (now >= hero.mendAt) {
      hero.health = Math.min(hero.most, hero.health + HERO.mends); hero.mendAt = now + HERO.mend;
      this.tell(player);
    }
  }

  private bite(player: Player, hero: Hero, bite: Hero['bites'][number]) {
    const own = kindOf({ kind: bite.by, rank: bite.rank }), damage = blowOf(own, own.damage, this.adventure.gear) * (isIntro(this.adventure) || isOnOwn(this.adventure, player) ? FIRST_BITES : 1) * vigorOf(this.imps.all.get(bite.imp) ?? {}, this.adventure.now);
    if (hero.safeUntil <= this.adventure.now && Math.hypot(player.x - bite.x, player.z - bite.z) <= own.bite) this.hurt(player, Math.round(damage), bite.dir, HERO.knock, bite.imp, true);
  }

  /** Returns whether it hurt: not while knocked out, in a dash, or just after being hurt. foe: whose blow it is, if somebody struck it. waited: they already had their extra time to dodge. */
  hurt(player: Player, damage: number, dir: number, push: number, foe?: number, waited = false): boolean {
    const { adventure } = this, { now } = adventure, hero = this.hero(player), { waits } = hero;
    // A touch that still waits (see below) keeps no blow away: both come then.
    if (hero.downUntil || player.dodge || now < hero.safeUntil || (waits && !(waits.then && !waits.damage)) || isSolving(adventure, player, hero.fought)) return false;
    threaten(adventure, player);
    if (adventure.gear && WARDS.some(ward => ward(adventure, player, foe))) { hero.safeUntil = now + HERO.safe; return false; }
    // Only for whoever could still dash.
    if (hero.late && !waited && player.boots && !player.boots.runs && player.charge >= 1) hero.waits = { steps: hero.late, dashes: player.dashes, damage, dir, push, foe, ...(waits?.then && { then: waits.then }) };
    else this.wound(player, hero, damage, dir, push, foe);
    return true;
  }
  private wound(player: Player, hero: Hero, damage: number, dir: number, push: number, foe?: number) {
    const { adventure } = this, { now } = adventure;
    damage = this.sheltered(player, harmIn(adventure, damage));
    // Armor and thorns are only for hits. What drains health, such as poison, goes past them.
    if (adventure.gear) damage = round(damage * (1 + buildOf(adventure, player).pricks) * (1 - lessBy(armorOf(adventure, player))));
    if (adventure.gear) for (const less of HURTS) damage = less(adventure, player, damage, foe);
    hero.health = Math.max(0, hero.health - damage); hero.safeUntil = now + HERO.safe; hero.healAt = now + HERO.rest;
    const by = !hero.health && !this.saved(player, hero) ? this.falls(player, hero, 'other', foe) : null;
    if (by === null && !fedOf(player).steady) adventure.push(player, dir, push);
    // What is all around them, such as a cloud, pushes nowhere and names only the way that they look themselves.
    adventure.news('combat', { bit: player.id, health: hero.health, dir: round(dir), did: round(damage), ...(!push && dir === player.facing && { around: true }), ...(by !== null && { felledBy: by }) });
    if (adventure.gear) for (const heard of HURT) heard(adventure, player, foe);
  }

  /** Returns who did it. or: what to call it if nobody struck them. */
  private falls(player: Player, hero: Hero, or: string, foe?: number): string { hero.downUntil = this.adventure.now + HERO.down; hero.whys = whyFell(this.adventure, player, this.imps.all.values(), this.foes); for (const lost of FELL) lost(this.adventure, player); return whoFelled(player, this.imps.all, this.foes, or, foe); }

  /** Whether something keeps them on their feet. Nothing hurts them for a moment then. */
  private saved(player: Player, hero: Hero): boolean {
    for (const saves of SAVES) {
      const part = saves(this.adventure, player);
      if (part) { hero.health = Math.ceil(hero.most * part); hero.safeUntil = this.adventure.now + SAVED; return true; }
    }
    return false;
  }

  /** What is left of some damage after someone's own Bluebells, and a friend's shield. */
  private sheltered(player: Player, damage: number): number {
    const { adventure } = this;
    if (!adventure.gear) return damage;
    const guards = buildOf(adventure, player).guards, guarded = guardedBy(adventure, player);
    return guards || guarded ? round(damage * (1 - Math.min(SHELTER.most, guards)) * (1 - guarded)) : damage;
  }

  /** Takes health without a blow, like poison: it pushes nobody, stops no swing, and being hurt a moment ago is no help. own: they pay with it themselves, so no enemy did it. */
  drain(player: Player, damage: number, own = false, foe?: number) {
    const { adventure } = this, { now } = adventure, hero = this.hero(player);
    if (hero.downUntil || (!own && isSolving(adventure, player, hero.fought))) return;
    if (!own) threaten(adventure, player);
    hero.health = Math.max(0, hero.health - this.sheltered(player, damage)); hero.healAt = now + HERO.rest;
    const by = !hero.health && !this.saved(player, hero) ? this.falls(player, hero, own ? 'own' : 'poison', foe) : null;
    adventure.news('combat', { drained: player.id, health: hero.health, ...(own && { own }), ...(by !== null && { felledBy: by }) });
  }

  /** A small hit in passing (nicks.ts). It pushes nobody and stops no swing. Being hurt a moment ago is no help, and it doesn't keep the next blow away either. A dash gets out of it, and armor counts. */
  nick(player: Player, damage: number, foe?: number): boolean {
    const { adventure } = this, { now } = adventure, hero = this.hero(player);
    if (!this.canFight(player) || player.dodge || hero.waits || isSolving(adventure, player, hero.fought)) return false;
    damage = this.sheltered(player, harmIn(adventure, damage));
    if (adventure.gear) damage = round(damage * (1 - lessBy(armorOf(adventure, player))));
    hero.health = Math.max(0, hero.health - damage); hero.healAt = now + HERO.rest;
    const by = !hero.health && !this.saved(player, hero) ? this.falls(player, hero, 'other', foe) : null;
    adventure.news('combat', { drained: player.id, health: hero.health, ...(by !== null && { felledBy: by }) });
    return true;
  }

  /** Something that hurts nobody but does something to them, like a zap. A dash gets out of it, also one that was only just in time. It keeps no other blow away. */
  touch(player: Player, dir: number, foe: number, then: () => void) {
    const { adventure } = this, hero = this.hero(player);
    if (hero.downUntil || player.dodge || adventure.now < hero.safeUntil || hero.waits || isSolving(adventure, player, hero.fought)) return;
    threaten(adventure, player);
    if (adventure.gear && WARDS.some(ward => ward(adventure, player, foe))) return;
    if (hero.late && player.boots && !player.boots.runs && player.charge >= 1) hero.waits = { steps: hero.late, dashes: player.dashes, damage: 0, dir, push: 0, foe, then };
    else then();
  }

  /** Nothing hurts them for so many milliseconds, and enemies leave them alone. */
  keepSafe(player: Player, ms: number) { const hero = this.hero(player); hero.safeUntil = Math.max(hero.safeUntil, this.adventure.now + ms); }
  /** Up again on the spot and whole, without Wim. */
  standUp(player: Player) {
    const { now } = this.adventure, hero = this.hero(player);
    hero.downUntil = 0; hero.health = hero.most; hero.healAt = 0; hero.safeUntil = now + HERO.safe; hero.free = now; hero.move = -1; hero.blow = null; hero.flurry = []; hero.bites = []; hero.waits = null; endCombat(this.adventure, player);
    this.tell(player);
    // For the others too, or they would go on seeing them lie there while they walk.
    this.adventure.news('combat', { stood: player.id });
  }
  /** They can't hit anyone until they are up again, and nothing can hurt them until `calm` later. */
  layDown(player: Player, sleep: number, calm: number) {
    const { now } = this.adventure, hero = this.hero(player);
    hero.free = now + sleep; hero.safeUntil = now + sleep + calm; hero.move = -1; hero.blow = null; hero.flurry = []; hero.bites = []; hero.waits = null;
  }

  /** A dash cuts a punch short, and the next one may begin at once. */
  private breaksOff(player: Player, hero: Hero, now: number) {
    // Whoever the blade had nearly come to is still hit, from where they stood, so that nobody feels cheated of a swing that had begun to hit.
    const { blow } = hero;
    if (blow?.quick) this.strike(player, blow.dir, now, blow.weapon, blow.move, (blow.to && this.by(player, blow.to)) || undefined);
    if (blow?.sweep?.met.size && blow.sweep.stood) this.strike(player, blow.dir, blow.seen + now - blow.at, blow.weapon, blow.move, blow.sweep.stood, blow.power, blow.sweep, blow.sweep.was + ONE_BY_ONE.near);
    // The browser says whether it was soon enough, so this only has to be no stricter.
    const chain = chainOf(hero.weapon, hero.quick), goesOn = hero.move >= 0 && hero.move < WEAPONS[hero.weapon].moves.length && now <= hero.free + chain + FINALE.waits + LATE;
    hero.kept = goesOn ? { weapon: hero.weapon, move: hero.move, finale: hero.finale, until: now + DASHED + chain + LATE } : hero.kept && now <= hero.kept.until ? { ...hero.kept, until: now + DASHED + chain + LATE } : null;
    hero.move = -1; hero.free = Math.min(hero.free, now); hero.again = Math.min(hero.again, now); this.settle(hero); hero.flurry = []; hero.leaps = now + DASHED;
  }

  /** first: they pressed too late for the combo to go on. The browser decides that, see `chainOf`, so that uneven messages don't, and this only has to be no stricter. on: it goes on after a dash, see Kept. flows: they pressed while they still dashed, see OPENER in way-numbers.ts. pull: how far the swing will have taken them once it lands, along x and z. Those steps are still on their way. behind: how much longer ago than usual they see enemies, in milliseconds. */
  punch(player: Player, dir: number, seen: number, pull: readonly [number, number] = [0, 0], at: { x: number; z: number } | null = null, first = false, leaps = false, on = false, flows = false, behind = 0, /** The whole round comes from the other side, see turned.ts. */ over = false) {
    this.rearm(player);
    const { adventure } = this, { now } = adventure, hero = this.hero(player), name = weaponOf(wornBy(adventure, player)), weapon: Weapon = WEAPONS[name];
    if (leaps && !hero.ahead && adventure.dashComes(player)) { this.breaksOff(player, hero, now); hero.ahead = true; }
    const out = leaps && now < hero.leaps;
    // Presses can arrive unevenly, so one may come a little early.
    if (hero.downUntil || now < hero.free - 120 || lacksQuiver(wornBy(adventure, player)) || EMPTY_HANDED.has(player) || (isAway(adventure, player) && !CATCHES.now(adventure, player))) return;
    const last = weapon.moves.length - 1, dashed = out && hero.opens, opens = dashed || AMBUSH.some(hides => hides(adventure, player)), kept = on && !opens && hero.kept?.weapon === name && now <= hero.kept.until ? hero.kept : null, was = kept ?? hero, goesOn = kept !== null || !opens && !first && now <= hero.free + chainOf(name, hero.quick) + LATE + (hero.finale && hero.finale < hero.finales ? FINALE.waits : 0), finale = goesOn ? nextFinale(was.move === last, was.finale, hero.finales) : 0;
    const next = opens ? last : finale ? was.move : goesOn ? (was.move + 1) % weapon.moves.length : 0;
    if (!next && !finale && now < hero.again - 120) return;
    this.settle(hero);
    const turned = over && !!BEGINS[name];
    const points = at && !CASTS[name] && Math.hypot(at.x - player.x, at.z - player.z) < MOST_POINTS ? { x: round(at.x), z: round(at.z) } : null;
    hero.points = points;
    hero.move = next; hero.finale = finale; hero.turned = turned; hero.kept = null; hero.attacks++;
    const move = moveIn(name, next, finale, finale < hero.finales), into = dashed && flows && name !== 'bloom_staff' ? intoOf(move) : 0, quick = hero.quick * (out ? FROM_DASH.quick : 1), begins = Math.max(now, hero.free, next || finale ? 0 : hero.again);
    hero.leaps = 0;
    hero.pace = quick; hero.free = begins + (move.time - into) / quick; hero.again = begins + (Math.max(move.time, weapon.pause ?? 0) - into) / quick;
    hero.look = { dir, x: player.x, z: player.z };
    this.fights(hero);
    adventure.news('combat', { swing: player.id, dir: round(dir), move: hero.move, weapon: name, ...(quick !== 1 && { quick: round(quick) }), ...(finale && { finale }), ...(into && { into }), ...(turned && { turned }), ...(points && { points: [points.x, points.z] }) });
    if (dashed) acted(adventure, player, 'grasshopper');
    if (finale) acted(adventure, player, 'spinning_top');
    const cast = CASTS[name], { spent } = hero;
    hero.spent = null;
    if (spent && now <= spent.until && next === spent.move) return;
    if (adventure.gear) for (const heard of LEFTS) heard(adventure, player, cast ? (move.contact - into) / quick : null);
    if (cast) cast(adventure, player, at, quick, dir, hero.move, into, { late: Math.max(0, Math.min(MOST_AWAY, now - SEEN_LATE - behind - seen)), behind: SEEN_LATE + behind });
    else {
      const fair = Math.hypot(...pull) <= move.pull * MOST_PULL + STRETCH + (move.seeks ?? 0), to = fair ? [player.pulled[0] + pull[0], player.pulled[1] + pull[1]] as const : player.pulled;
      if (move.charges) {
        const blade = bladeOf(name, next, turned);
        hero.blow = { at: now + (move.contact - into) / quick, dir, seen: seen + (move.contact - into) / quick, weapon, move, to: [...to], ...(blade && { sweep: { blade, ...sweepTime(blade, move.arc ?? weapon.arc), was: -Infinity, quick, met: new Map(), cut: new Set(), swing: null, stood: null } }) };
      }
      else {
        // It is decided by where enemies are on their screen as the blade lands, not as they press: a Whirligill gets a whole tile further in between, so the browser showed hits that never counted.
        const lands = seen + (move.contact - into) / quick;
        if (lands <= now) this.strike(player, dir, lands, weapon, move, this.by(player, to, out ? adventure.dashEnds(player) : player));
        else hero.blow = { at: lands, dir, seen: lands, weapon, move, to: [...to], quick: true };
      }
    }
  }
  /** Where someone will be once the pull of their swing has taken them this far. Their steps come a moment after the blow. */
  private by(player: Player, to: readonly [number, number], from: { x: number; z: number } = player): { x: number; z: number } {
    const at = { x: from.x, z: from.z, facing: 0 }, pull = [to[0] - player.pulled[0], to[1] - player.pulled[1]] as const;
    if (Math.hypot(...pull) > 0.01) this.adventure.land.walk(at, { dx: 0, dz: 0, pull });
    return at;
  }

  /** They turned further toward an enemy while they drew back, and the blow goes there. */
  turnTo(player: Player, dir: number) {
    const hero = this.hero(player);
    if (!hero.blow || hero.blow.run) return;
    hero.blow.dir = dir; if (hero.blow.sweep) hero.blow.sweep.was = -Infinity; if (hero.look) hero.look.dir = dir;
    this.adventure.news('combat', { aimed: player.id, dir: round(dir) });
  }

  /** The special of what they hold. It breaks off a swing. run: what happens when it lands, or `early` before that, and then it hears how long is left until it lands. more: what else everyone hears of it. Returns false while they can't. */
  special(player: Player, dir: number, run: (rest: number) => void, more: { turns?: number } = {}): boolean {
    this.rearm(player);
    const { adventure } = this, { now } = adventure, hero = this.hero(player), name = weaponOf(wornBy(adventure, player)), weapon: Weapon = WEAPONS[name], move = weapon.special;
    if (!move || hero.downUntil) return false;
    const quick = move.steady ? 1 : hero.quick;
    this.settle(hero);
    hero.attacks++; hero.move = -1; hero.free = now + move.time / quick; hero.look = { dir, x: player.x, z: player.z }; this.fights(hero);
    adventure.news('combat', { swing: player.id, dir: round(dir), move: weapon.moves.length, weapon: name, ...(quick !== 1 && { quick: round(quick) }), ...more });
    const rest = (move.early ?? 0) / quick;
    hero.blow = { at: now + move.contact / quick - rest, dir, seen: now, weapon, move, run: () => run(rest) };
    return true;
  }

  /** The special of what they hold as a row of blows, in one direction. moves: which ones, counted on from the combo. lasts: when the next begins after one. holds: for how long a dash holds the first back. run: what each of them does as it lands, in place of a hit with the weapon itself. Returns false while they can't. */
  flurry(player: Player, dir: number, moves: readonly number[], lasts: (move: number, next: number) => number, holds: (move: number, quick: number) => number, power = 1, run?: (nth: number) => void): boolean {
    this.rearm(player);
    const { adventure } = this, { now } = adventure, hero = this.hero(player), name = weaponOf(wornBy(adventure, player));
    if (!moves.length || hero.downUntil || hero.flurry.length) return false;
    this.settle(hero);
    let at = now;
    const all = moves.map((move, i) => { const blow = { at, dir, move, holds: i ? 0 : holds(move, hero.quick), power, run: run && (() => run(i)) }, next = moves[i + 1]; at += blow.holds + (next === undefined ? moveIn(name, move).time : lasts(move, next)) / hero.quick; return blow; });
    hero.attacks++; hero.move = -1; hero.free = at; hero.blow = null; hero.look = { dir, x: player.x, z: player.z }; this.fights(hero);
    hero.flurry = all.slice(1);
    this.stab(player, all[0]!, true);
    return true;
  }
  private stab(player: Player, { at, dir, move, holds, power, run }: Hero['flurry'][number], first = false) {
    const { adventure } = this, hero = this.hero(player), name = weaponOf(wornBy(adventure, player)), blow = moveIn(name, move), lands = at + holds + blow.contact / hero.quick;
    hero.began = { x: player.x, z: player.z };
    adventure.news('combat', { swing: player.id, dir: round(dir), move, weapon: name, ...(first && { holds: Math.round(holds) }), ...(hero.quick !== 1 && { quick: round(hero.quick) }) });
    hero.blow = { at: lands, dir, seen: lands, weapon: WEAPONS[name], move: blow, power, dashes: holds > 0, ...(run && { run }) };
  }

  /** They begin to charge something, which ends a blow of theirs. The next one still takes as long to begin. */
  cutShort(player: Player) {
    const hero = this.hero(player);
    this.settle(hero); hero.flurry = []; hero.move = -1;
  }
  /** Shift stops an attack that hasn't landed. It hits nobody then, and the same one may begin again at once, so nobody attacks faster by it: whoever has landed a blow waits as long for the next one as ever. A right click under way goes on, because it is paid for.
   * The browser says that it stopped one. Messages come unevenly, so the blow may just have landed here. */
  interrupt(player: Player) {
    const { adventure } = this, { now } = adventure, hero = this.hero(player), { move, finale, blow } = hero;
    if (hero.downUntil || move < 0 || now >= hero.free) return;
    const casts = BROKEN.map(ends => ends(adventure, player)).some(Boolean), waits = casts || !!blow && !blow.run && !(blow.sweep && (blow.sweep.met.size || (now - blow.at) * blow.sweep.quick >= blow.sweep.from));
    const { time, contact } = moveIn(hero.weapon, move, finale, finale < hero.finales);
    // A shield that has left the hand is on its way, whatever the browser believed.
    if (!waits && (isAway(adventure, player) || now > hero.free - (time - contact) / hero.pace + UNEVEN)) return;
    this.settle(hero);
    hero.kept = finale || move ? { weapon: hero.weapon, move: finale ? WEAPONS[hero.weapon].moves.length - 1 : move - 1, finale: finale ? finale - 1 : 0, until: now + DASHED + chainOf(hero.weapon, hero.quick) + LATE } : null;
    hero.move = -1; hero.finale = 0; hero.free = hero.again = now; hero.spent = waits ? null : { until: now + UNEVEN, move };
  }
  /** They let go of what they hold on with, such as a beam, and may begin again at once. until: when it would have ended, so that this never shortens another swing. */
  letGo(player: Player, until: number) { const hero = this.hero(player), { now } = this.adventure; if (hero.free === until) hero.free = hero.again = Math.min(hero.free, now); }
  /** What someone's weapon makes of its damage: their board, and a glow. */
  private might(player: Player): number {
    const { adventure } = this;
    if (!adventure.gear) return 1;
    const { stronger = 1, twice = false, ethereal } = buildOf(adventure, player).slots.weapon ?? {};
    return stronger * twiceOf(twice) * glowOf(adventure, player) * (ethereal ? ETHEREAL.damage : 1);
  }

  /** Hits whatever is in reach. seen: the moment that the player saw as they did it. */
  private strike(player: Player, dir: number, seen: number, weapon: Weapon, move: Weapon['moves'][number], from: { x: number; z: number } = player, power = 1, /** Only whoever the blade came to since the last step. What a blow sets off waits until it is past them all, see `settle`. */ sweep: Sweep | null = null, since = 0) {
    const { adventure } = this, { now } = adventure, grown = this.hero(player).big * finaleReach(move.finale ?? 0), long = (move.reach ?? weapon.reach) * grown, arc = move.arc ?? weapon.arc, ahead = move.ahead ?? weapon.ahead, line = move.line ?? weapon.line, piece = adventure.gear ? buildOf(adventure, player).slots.weapon : null, blow = { ...move, damage: round(move.damage * power * this.might(player) * finalePower(move.finale ?? 0, piece?.grander)) };
    if (ahead) from = { x: from.x + Math.sin(dir) * ahead, z: from.z + Math.cos(dir) * ahead };
    const when = Math.min(now, Math.max(now - LATE, seen));
    const calm = isCalm(adventure.gear ? buildOf(adventure, player).slots.weapon : null);
    // The last blow of a special counts as the end of a combo, and those before it as the one before that.
    const { moves, special, then } = weapon, combo = move.finale ? moves.length - 1 : moves.indexOf(move), swing = { player, behind: now - when, damage: blow.damage, dir, move: combo >= 0 ? combo : moves.length - (move === (then?.at(-1) ?? special) ? 1 : 2), ...(then?.includes(move) && { then: moves.length + 1 + then.indexOf(move) }), ...(combo >= 0 && this.hero(player).turned && { turned: true }), ...(combo >= 0 && this.hero(player).points && { points: this.hero(player).points! }) };
    const as = combo >= 0 ? 'swing' : 'ability';
    const { began } = this.hero(player), back = move.behind === undefined ? 0 : move.behind + Math.hypot(from.x - began.x, from.z - began.z);
    if (sweep) sweep.swing = swing;
    const landed = (who: Imp | Foe, damage: number, tip: boolean) => { if (adventure.gear && !sweep) for (const heard of STRUCK) heard(adventure, { ...swing, damage, who, ...(tip && { tip }) }); };
    const behind = (who: Imp | Foe) => move.back !== undefined && isBehind(who, from), harder = (tip: boolean, who: Imp | Foe) => (tip || behind(who) ? round(blow.damage * (tip ? weapon.tip!.harder : 1) * (behind(who) ? move.back! : 1)) : blow.damage);
    const reached = (who: Imp | Foe, at: { x: number; z: number }, radius: number, hit: (tip: boolean) => void, wide = 0) => {
      const dx = at.x - from.x, dz = at.z - from.z, gap = Math.hypot(dx, dz) - radius;
      if (sweep) {
        const way = wrap(Math.atan2(dx, dz) - dir), when = gap < 0.14 ? Math.min(0, sweep.to) : touches(sweep.blade, Math.max(-arc, Math.min(arc, way)));
        if (sweep.met.has(who) || when > since || when <= sweep.was - SLIPS) return [];
        if (gap > long + SLACK || (Math.abs(way) > arc + wide && gap >= 0.14)) return [];
        return [{ gap, hit: () => { sweep.met.set(who, { struck: { ...swing, who }, gap }); hit(false); } }];
      }
      if (line) {
        const { on, off } = alongLine(dx, dz, dir), tip = weapon.tip !== undefined && on - radius + 0.3 >= weapon.reach * grown * weapon.tip.from;
        return on > -back && on - radius <= long + SLACK && off <= line + radius ? [{ gap: on - radius, hit: () => hit(tip) }] : [];
      }
      return gap <= long + SLACK && (Math.abs(wrap(Math.atan2(dx, dz) - dir)) <= arc + wide || gap < 0.14) ? [{ gap, hit: () => hit(false) }] : [];
    };
    [
      ...[...this.imps.all.values()].filter(imp => imp.state !== 'dead' && imp.state !== 'sprout').flatMap(imp => { const at = Imps.seenBy(imp, player.id, when), pulls = move.gathers && !piece?.ethereal ? pullOf(from, dir, move.gathers * grown, at, comesAlong(imp)) : null; return reached(imp, at, kindOf(imp).target, tip => { const back = behind(imp), much = harder(tip, imp); dealsAs(as, () => { slowly(adventure, player, imp, much, damage => { this.hit(player, imp, dir, { ...blow, damage, ...(pulls && { pulls }), ...(back && { fromBack: true }) }, false, calm && !pulls, { ...at, when }); }); }); landed(imp, much, tip); }); }),
      ...[...this.foes].filter(foe => !foe.aside).flatMap(foe => reached(foe, foe, foe.radius, tip => { const much = harder(tip, foe); dealsAs(as, () => { slowly(adventure, player, foe, much, damage => { foe.hit(player, damage, dir, buildOf(adventure, player).slots.weapon?.ethereal ? 0 : move.stagger); }); }); landed(foe, much, tip); }, breadth(player, foe))),
    ].sort((a, b) => a.gap - b.gap).slice(0, weapon.most - (sweep?.met.size ?? 0)).forEach(o => o.hit());
    for (const foe of [...this.foes]) if (foe.aside && !sweep?.cut.has(foe) && reached(foe, foe, foe.radius, () => {}).length) { sweep?.cut.add(foe); foe.hit(player, blow.damage, dir, 0); }
    if (adventure.gear && !sweep) for (const heard of SWUNG) heard(adventure, swing);
  }

  /** Ends a blow that is on its way. If the blade went through some already, what that sets off happens now, once for all of them with the nearest first, as for a blow that hits all at once. done: it went all the way. */
  private settle(hero: Hero, done = false) {
    const { adventure } = this, sweep = hero.blow?.sweep;
    hero.blow = null;
    if (!sweep?.swing || !adventure.gear || !(done || sweep.met.size || sweep.was >= 0)) return;
    for (const { struck } of [...sweep.met.values()].sort((a, b) => a.gap - b.gap)) for (const heard of STRUCK) heard(adventure, struck);
    for (const heard of SWUNG) heard(adventure, sweep.swing);
  }

  /** What they threw meets someone: their right click, only further away. grudge: how many times its damage counts as Grudge. */
  hurled(player: Player, who: Imp | Foe, dir: number, { damage: usual, stagger, push, drag }: Blow, move: number, grudge: number) {
    const { adventure } = this, piece = buildOf(adventure, player).slots.weapon, damage = round(usual * this.might(player));
    this.fights(this.hero(player));
    using = piece && { ...piece, grudge };
    dealsAs('ability', () => { slowly(adventure, player, who, damage, damage => { if ('kind' in who) this.hit(player, who, dir, { damage, push, ...(drag && { drag }) }, true, isCalm(piece) && !drag); else who.hit(player, damage, dir, piece?.ethereal ? 0 : stagger, true); }); });
    using = null;
    for (const heard of STRUCK) heard(adventure, { player, who, damage, dir, move });
  }
  /** They go through someone with their weapon held out: a blow up close, which lands on one after the other. */
  rams(player: Player, who: Imp | Foe, dir: number, { damage: usual, stagger, push }: Blow, move: number) {
    const { adventure } = this, piece = buildOf(adventure, player).slots.weapon, damage = round(usual * this.might(player));
    this.fights(this.hero(player));
    dealsAs('ability', () => { slowly(adventure, player, who, damage, damage => { if ('kind' in who) this.hit(player, who, dir, { damage, push }, false, isCalm(piece)); else who.hit(player, damage, dir, piece?.ethereal ? 0 : stagger); }); });
    for (const heard of STRUCK) heard(adventure, { player, who, damage, dir, move });
  }
  /** It is back in their hand, which ends that swing. */
  caught(player: Player, dir: number, damage: number, move: number) { for (const heard of SWUNG) heard(this.adventure, { player, dir, damage: round(damage * this.might(player)), move }); }

  /** Cuts whoever is this near, all around. meets: what the blade does to one that stands this way, or null if it isn't there just now. Returns what landed, and whoever calls this tells STRUCK. */
  cleave(player: Player, reach: number, meets: (who: Imp | Foe, way: number) => Blow | null): Struck[] {
    const piece = buildOf(this.adventure, player).slots.weapon, calm = isCalm(piece), might = this.might(player), landed: Struck[] = [];
    this.fights(this.hero(player));
    for (const { who, x, z, radius } of this.targets(player)) {
      if (Math.hypot(x - player.x, z - player.z) - radius > reach * this.hero(player).big + SLACK) continue;
      const dir = Math.atan2(x - player.x, z - player.z), blow = meets(who, dir);
      if (!blow) continue;
      const damage = round(blow.damage * might);
      slowly(this.adventure, player, who, damage, damage => { if ('kind' in who) this.hit(player, who, dir, { ...blow, damage }, false, calm && !(blow.pulls && !piece?.ethereal)); else who.hit(player, damage, dir, piece?.ethereal ? 0 : blow.stagger); });
      landed.push({ player, who, damage, dir, move: 0 });
    }
    return landed;
  }

  /** Everything that can be hit, where it is now. */
  private targets(player: Player): Target[] {
    return [
      ...[...this.imps.all.values()].filter(imp => imp.state !== 'dead' && imp.state !== 'sprout').map(imp => ({ who: imp, x: imp.x, z: imp.z, radius: kindOf(imp).target, hit: (dir: number, blow: Blow) => this.hit(player, imp, dir, blow, true) })),
      ...[...this.foes].map(foe => ({ who: foe, x: foe.x, z: foe.z, radius: foe.radius, hit: (dir: number, blow: Blow) => foe.hit(player, blow.damage, dir, blow.stagger, true) })),
    ];
  }
  /** The closest enemy that something this wide touches here. */
  touched(at: { x: number; z: number }, radius: number): Imp | Foe | null {
    const all = [...this.imps.all.values()].filter(imp => imp.state !== 'dead' && imp.state !== 'sprout').map(imp => ({ who: imp as Imp | Foe, gap: Math.hypot(imp.x - at.x, imp.z - at.z) - kindOf(imp).target }));
    for (const foe of this.foes) all.push({ who: foe, gap: Math.hypot(foe.x - at.x, foe.z - at.z) - foe.radius });
    return all.filter(o => o.gap < radius).sort((a, b) => a.gap - b.gap)[0]?.who ?? null;
  }
  near(at: { x: number; z: number }, within: number): (Imp | Foe)[] {
    const gap = (o: { x: number; z: number }) => Math.hypot(o.x - at.x, o.z - at.z);
    return [...[...this.imps.all.values()].filter(imp => imp.state !== 'dead' && imp.state !== 'sprout' && gap(imp) < within), ...[...this.foes].filter(foe => gap(foe) - foe.radius < within)].sort((a, b) => gap(a) - gap(b));
  }
  blast(player: Player, at: { x: number; z: number }, way: number, first: Imp | Foe | null, { damage, near, blast, stagger, push }: Blast) {
    const glow = glowOf(this.adventure, player);
    damage *= glow; near *= glow;
    for (const o of this.targets(player)) {
      if (o.who === first) o.hit(way, { damage, stagger, push });
      else if (Math.hypot(o.x - at.x, o.z - at.z) - o.radius < blast) o.hit(Math.atan2(o.x - at.x, o.z - at.z), { damage: near, stagger: stagger / 2, push });
    }
    this.fights(this.hero(player));
  }

  /** One enemy alone is hit from afar, or by a shield. */
  zap(player: Player, who: Imp | Foe, dir: number, blow: Blow) { this.targets(player).find(t => t.who === who)?.hit(dir, blow); }
  /** An imp lost health to someone, holds it against them, and turns to whoever it minds most. */
  private mind(player: Player, imp: Imp, had: number, far: boolean) {
    const { adventure } = this;
    if (adventure.gear) resent(adventure, player, imp.id, had - imp.hp, far);
    return (adventure.gear ? grudgesOf(adventure).against(imp.id) ?? player : player).id;
  }
  /** far: with something thrown and not with what they hold. calm: it neither pushes an enemy nor stops it, as with fire and lightning. */
  private hit(player: Player, imp: Imp, dir: number, move: Pick<Blow, 'damage' | 'push' | 'still' | 'drag' | 'pulls' | 'soft' | 'light' | 'fromBack'>, far = false, calm = false, /** Where they saw it, and at which moment. */ saw?: { x: number; z: number; when: number }) {
    // Something that the same swing set off may have beaten it already.
    if (imp.state === 'dead' || imp.state === 'sprout') return;
    const { adventure } = this, had = imp.hp, key = adventure.key(player), unseen = (fedOf(player).hides ?? 0) > 1 && !imp.grazed?.has(key) && this.imps.unseen(imp, player);
    if (!far && !calm && !move.still && hasSpice(player, 'bellsquash')) move = { ...move, push: move.push * SPICE.springy };
    if (unseen) (imp.grazed ??= new Map()).set(key, adventure.now); else imp.hitBy.add(key);
    // A Huffball that holds them has some of their strength.
    const weak = weakOf(adventure, player);
    const much = weak * takesOf(imp);
    if (much !== 1) move = { ...move, damage: round(move.damage * much) };
    let did: number;
    if (calm && !kindOf(imp).takes && imp.hp > move.damage) { this.imps.sting(imp, move.damage, true, player.id); did = had - imp.hp; } else did = this.imps.strike(imp, dir, move, far, { by: player.id, ...saw });
    if (unseen && imp.hp > 0) imp.target = null; else { imp.hitBy.add(key); this.imps.turnTo(imp, this.mind(player, imp, had, far)); }
    if (!unseen) rouse(adventure, this.imps.friendsOf(imp, player), player);
    adventure.news('combat', { hit: imp.id, by: player.id, hp: imp.hp, dir: round(dir), did: round(did), from: sourceOr('ability'), ...(far && { far }), ...(imp.thrown?.at === adventure.now && { to: [round(imp.thrown.to.x), round(imp.thrown.to.z)], ms: imp.thrown.ms, ends: imp.thrown.at + imp.thrown.ms, ...(imp.thrown.flies && { flies: true }), ...((move.drag || move.pulls) && { drags: true }) }) });
    if (imp.hp === 0) this.ended(imp);
  }
  private beaten(player: Player, imp: Imp, did: number) {
    this.adventure.news('combat', { hit: imp.id, by: player.id, hp: 0, dir: round(imp.facing + Math.PI), did, from: sourceOr('patch'), far: true, extra: true });
    this.ended(imp);
  }
  /** It is beaten. */
  private ended(imp: Imp) {
    const { adventure } = this;
    // One that got up again has given everything the first time.
    if (imp.regrown) return;
    // What it only called up brings nothing, but whoever beat that has helped.
    if (kindOf(imp).extra?.(imp)) { for (const part of this.imps.kin(imp)) for (const key of imp.hitBy) part.hitBy.add(key); return; }
    // One in parts is beaten with its last part.
    const den = this.dens.all.find(d => d === imp.troupe.band);
    if (den && !this.imps.kin(imp).length) this.dens.beaten(den, imp.night);
    const strong = den && !imp.night ? this.dens.strong(den) : null;
    if (den && strong) { den.helped ??= new Set(); for (const key of imp.hitBy) den.helped.add(key); }
    // Its other parts keep in mind who helped, because the drops come with the last one.
    const parts = adventure.gear ? this.imps.kin(imp) : [];
    for (const part of parts) for (const key of imp.hitBy) part.hitBy.add(key);
    for (const p of adventure.players.values()) if (imp.hitBy.has(adventure.key(p))) {
      this.reward(p, imp);
      if (adventure.gear && !parts.length) for (const item of dropsFor(adventure, p, imp.kind, imp.dropsAs ?? imp.rank, ...(strong ? [STRONGHOLD.silk, STRONGHOLD.rare] as const : den?.rare ? [1, 0] as const : []))) { adventure.give(p, { [item]: 1 }); this.won(p, imp, item); }
      if (adventure.gear && !parts.length) for (const heard of KILLED) heard(adventure, p, imp);
    }
    // A rare enemy has its rarer thing for sure.
    if (den?.rare && !parts.length) for (const p of adventure.players.values()) if (imp.hitBy.has(adventure.key(p))) { const item = RARE_DROPS[den.rare]; adventure.give(p, { [item]: 1 }); this.won(p, imp, item); adventure.news('bag', { got: item }, p); }
    // The last of a stronghold: the prize is for everyone who helped with any of them. Those who guard a puzzle have none, because the recipe is there.
    if (den && strong && !den.post && !den.left && !parts.length) {
      for (const p of adventure.players.values()) if (den.helped!.has(adventure.key(p))) for (const item of prizeOf(strong)) { adventure.give(p, { [item]: 1 }); this.won(p, imp, item); adventure.news('bag', { got: item }, p); }
      den.helped!.clear();
    }
    imp.orders?.died?.(imp);
  }

  /** Nobody of the players beats it, but somebody far stronger, with one blow. It is his, and brings nobody anything, unless people had taken at least half of its health already. */
  fell(imp: Imp, way: number) {
    if (imp.state === 'dead' || imp.state === 'sprout') return;
    const had = imp.hp;
    if (had * 2 > fullHealth(kindOf(imp), imp, this.adventure.gear)) imp.hitBy.clear();
    this.imps.strike(imp, way, { damage: 1e6, push: 9 }, false, { by: 0 });
    // Whatever shell it hides in doesn't help it.
    if (imp.hp > 0) { imp.hp = 0; imp.barrier = null; this.imps.set(imp, 'dead'); }
    this.adventure.news('combat', { hit: imp.id, by: 0, hp: 0, dir: round(way), did: round(had), from: sourceOr('ability'), ...(imp.thrown?.at === this.adventure.now && { to: [round(imp.thrown.to.x), round(imp.thrown.to.z)], ms: imp.thrown.ms, ends: imp.thrown.at + imp.thrown.ms, ...(imp.thrown.flies && { flies: true }) }) });
    this.ended(imp);
  }

  /** Harm on top of a blow, by an imp's own rules. */
  sting(player: Player, imp: Imp, damage: number) {
    if (imp.state === 'dead' || imp.state === 'sprout') return;
    damage *= takesOf(imp);
    const key = this.adventure.key(player), grazed = imp.grazed?.get(key) ?? -Infinity;
    // It burns on after a hit that nobody saw, or whoever did it is long gone.
    const isQuiet = !imp.hitBy.has(key) && this.adventure.now - grazed < GRAZED, minds = !isQuiet && Math.hypot(player.x - imp.x, player.z - imp.z) <= LEASH.lingers;
    if (!isQuiet) imp.hitBy.add(key);
    const hero = this.hero(player), had = imp.hp; this.fights(hero);
    const over = this.imps.sting(imp, damage, minds, player.id), whom = isQuiet ? null : this.mind(player, imp, had, true);
    if (minds) rouse(this.adventure, this.imps.friendsOf(imp, player), player);
    if (over) imp.hitBy.add(key); else if (minds && whom !== null) { if (this.adventure.gear) this.imps.turnTo(imp, whom); else imp.target ??= player.id; }
    const did = round(over ? damage : had - imp.hp);
    if (over) this.beaten(player, imp, did); else if (did) this.adventure.news('combat', { stung: imp.id, by: player.id, did, from: sourceOr('patch') });
  }
  /** Gives health back, and returns how much of it was missing. */
  heal(player: Player, amount: number): number {
    const hero = this.hero(player), given = hero.downUntil ? 0 : Math.min(round(amount * MENDED.reduce((all, more) => all * (1 + more(this.adventure, player)), 1 + (fedOf(player).mends ?? 0))), hero.most - hero.health);
    if (given <= 0) return 0;
    hero.health += given;
    this.tell(player);
    return given;
  }

  /** Each person who hit it has their own luck, and the fifth without a tuft always has one. On the wide land every imp drops one. */
  private reward(player: Player, imp: Imp) {
    const { worth, finds } = powerOf(imp.kind, imp.rank);
    // One in parts gives its XP with its last part.
    if (!this.imps.kin(imp).length) gainXp(this.adventure, player, Math.round((imp.kind === 'bellstilt' ? XP.bellstilt : XP.enemy) * worth * homeXp(this.adventure, imp.home)), 'fight');
    if (!kindOf(imp).tufts) return;
    hasDone(this.adventure, player, 'fought');
    const { adventure } = this, note = `combat:dry:${adventure.key(player)}`, dry = Number(adventure.recall(note) ?? 0) + 1;
    const lucky = (imp.kind === 'imp' && adventure.land.map.places !== undefined) || dry >= TUFT.certain || adventure.random() < TUFT.chance;
    adventure.remember(note, lucky || finds ? 0 : dry);
    for (let left = Math.max(finds, lucky ? 1 : 0); left > 0; left--) { adventure.give(player, { thistle_tuft: 1 }); this.won(player, imp); }
  }
  /** Everyone sees it hop to whoever won it. Without an item it is a thistle tuft. */
  private won(player: Player, imp: Imp, item?: ItemId) { this.adventure.news('combat', { tuft: player.id, x: round(imp.x), z: round(imp.z), ...(item && { item }) }); }

  /** Tells each person about the imps they could see. */
  private share() {
    const { adventure } = this, { now } = adventure;
    for (const player of adventure.players.values()) {
      const near = [...this.imps.all.values()].filter(i => Math.hypot(i.x - player.x, i.z - player.z) < SEE), hero = this.hero(player);
      if (!near.length && hero.alone) continue;
      hero.alone = !near.length;
      adventure.news('combat', { at: now, imps: near.map(i => [i.id, round(i.x), round(i.z), round(i.facing), IMP_STATES.indexOf(i.state), Math.round(now - i.since), i.hp > 0 ? Math.max(0.001, fine(i.hp)) : i.hp, i.mad || ((i.kind === 'cub' || i.kind === 'thistlurk') && i.memory.angry) ? 1 : 0, IMP_KIND_IDS.indexOf(i.kind), i.form, i.target ?? 0, i.rank, i.lasts ?? 1, round(i.held ?? 1), i.mild ? 1 : 0]) }, player);
    }
  }
}
/** A big foe is hit at its edge too, and not only when the aim is near its middle: how far to each side it reaches, in radians. */
const breadth = (from: { x: number; z: number }, foe: Foe) => Math.asin(Math.min(1, foe.radius / Math.max(0.01, Math.hypot(foe.x - from.x, foe.z - from.z))));

// One server can run several worlds, so each has a fight of its own.
const fights = new WeakMap<Adventure, Fight>();
function fightIn(adventure: Adventure): Fight {
  let fight = fights.get(adventure);
  if (!fight) fights.set(adventure, fight = new Fight(adventure));
  return fight;
}

/** Puts an enemy of any kind in the world, or returns null if there is no room there. With orders it goes for a goal, see ImpOrders. rank: its step on the ladder, see kinds/ranks.ts. */
export const spawnFoe = (adventure: Adventure, kind: ImpKind, x: number, z: number, orders: ImpOrders | null = null, rank = 0, lasts = 1) => fightIn(adventure).imps.spawn(x, z, orders, kind, rank, lasts);
export const spawnImp = (adventure: Adventure, x: number, z: number, orders: ImpOrders | null = null) => spawnFoe(adventure, 'imp', x, z, orders);
/** Where the wild ones of this world live. */
export const densOf = (adventure: Adventure): Dens => fightIn(adventure).dens.finish();
/** Whether it is known where all enemies live. Right after a start it isn't for a second or two. */
export const areDensPlanned = (adventure: Adventure) => fightIn(adventure).dens.planned;
/** Every enemy that is an imp or like one, by its number. */
export const impsIn = (adventure: Adventure): ReadonlyMap<number, Imp> => fightIn(adventure).imps.all;
/** Someone did what these don't like, such as touching what they guard: all that may go for them do, and are startled first. */
export function rouse(adventure: Adventure, who: Iterable<Imp>, player: Player) {
  const startled = [...who].filter(imp => fightIn(adventure).imps.rouse(imp, player)).map(imp => imp.id);
  if (startled.length) adventure.news('combat', { startled });
}
/** Everything else that can be hit. */
export const foesIn = (adventure: Adventure): ReadonlySet<Foe> => fightIn(adventure).foes;
/** Every boss that holds grudges and fights now, and where it is. */
export const mindsIn = (adventure: Adventure) => [...foesIn(adventure)].flatMap(({ mind, x, z }) => (mind?.fights ? [{ mind, x, z }] : []));
/** How much health someone has, and the most they can have. */
export const healthOf = (adventure: Adventure, player: Player): { readonly health: number; readonly most: number } => fightIn(adventure).hero(player);
/** Begins the special of what someone holds, see Weapon. */
export const special = (adventure: Adventure, player: Player, dir: number, run: (rest: number) => void, more: { turns?: number } = {}): boolean => fightIn(adventure).special(player, dir, run, more);
/** Cuts whoever is near them all around, see Fight. */
export const cleave = (adventure: Adventure, player: Player, reach: number, meets: (who: Imp | Foe, way: number) => Blow | null): Struck[] => fightIn(adventure).cleave(player, reach, meets);
/** The same for a special of several blows, see Weapon. moves: which of them, counted on from its combo. */
export const flurry = (adventure: Adventure, player: Player, dir: number, moves: readonly number[], lasts: (move: number, next: number) => number, holds: (move: number, quick: number) => number, power = 1, run?: (nth: number) => void): boolean => fightIn(adventure).flurry(player, dir, moves, lasts, holds, power, run);
/** Hits one enemy from afar. It never hurts people. */
export const zap = (adventure: Adventure, player: Player, who: Imp | Foe, dir: number, blow: Blow) => { fightIn(adventure).zap(player, who, dir, blow); };
/** The same for whatever their main hand does, such as an arrow or a right click, because a Simmering Pot there slows it down. */
export const wield = (adventure: Adventure, player: Player, who: Imp | Foe, dir: number, blow: Blow) => { slowly(adventure, player, who, blow.damage, damage => { zap(adventure, player, who, dir, { ...blow, damage }); }); };
/** For features/shield-throw.ts: see Fight. */
export const hurled = (adventure: Adventure, player: Player, who: Imp | Foe, dir: number, blow: Blow, move: number, grudge: number) => { fightIn(adventure).hurled(player, who, dir, blow, move, grudge); };
export const rams = (adventure: Adventure, player: Player, who: Imp | Foe, dir: number, blow: Blow, move: number) => { fightIn(adventure).rams(player, who, dir, blow, move); };
export const caught = (adventure: Adventure, player: Player, dir: number, damage: number, move: number) => { fightIn(adventure).caught(player, dir, damage, move); };
/** Ends a blow of theirs that hasn't landed. */
export const cutShort = (adventure: Adventure, player: Player) => { fightIn(adventure).cutShort(player); };
export const interrupt = (adventure: Adventure, player: Player) => { fightIn(adventure).interrupt(player); };
export const rearm = (adventure: Adventure, player: Player) => { fightIn(adventure).rearm(player); };
/** Ends the swing that would have gone on until then, so that the next can begin at once. */
export const letGo = (adventure: Adventure, player: Player, until: number) => { fightIn(adventure).letGo(player, until); };
/** The piece that harm() is for, while it is at work. */
let using: SlotBuild | null = null;
/** An enemy lost health to someone, and holds it against them. Whatever goes through a blow, a blast or zap() is counted already. */
export function resent(adventure: Adventure, player: Player, foe: number, damage: number, far: boolean) {
  const { slots } = buildOf(adventure, player), piece = using ?? (far ? slots.pendant : slots.weapon);
  // The Grudge of a shield is for everything that whoever has it in their main hand does, such as a burn or their pendant, and in the other hand for what they do up close. The shield itself has it already.
  const shield = isShield(slots.weapon?.item ?? null) ? slots.weapon!.item : !far && isShield(slots.offhand?.item ?? null) ? slots.offhand!.item : null;
  grudgesOf(adventure).add(player, foe, damage * GRUDGE.damage * ((piece?.grudge ?? 1) + (shield && piece?.item !== shield ? ownGrudge(shield) - 1 : 0)));
}
/** Somebody stronger than any player beats it with one blow, see Fight. */
export const fell = (adventure: Adventure, imp: Imp, way: number) => { fightIn(adventure).fell(imp, way); };
/** Takes an enemy away without a drop. */
export const removeImp = (adventure: Adventure, imp: Imp) => { fightIn(adventure).imps.all.delete(imp.id); };
/** Takes health from someone and pushes them `push` tiles towards `dir`. Returns false if they are safe just now. foe: the enemy's number, if a shield can stop it. */
export const hurtPlayer = (adventure: Adventure, player: Player, damage: number, dir: number, push: number = HERO.knock, foe?: number) => fightIn(adventure).hurt(player, damage, dir, push, foe);
/** Takes health bit by bit, like poison. */
export const drainPlayer = (adventure: Adventure, player: Player, damage: number, own = false, foe?: number) => { fightIn(adventure).drain(player, damage, own, foe); };
/** A small hit in passing, see nicks.ts. Returns whether it reached them. */
export const nickPlayer = (adventure: Adventure, player: Player, damage: number, foe?: number): boolean => fightIn(adventure).nick(player, damage, foe);
/** Reaches someone without hurting them, unless they dash or hold a shield up toward it. then: what it does to them. */
export const touchPlayer = (adventure: Adventure, player: Player, dir: number, foe: number, then: () => void) => { fightIn(adventure).touch(player, dir, foe, then); };
/** Not while someone is knocked out, or has only just woken up. */
export const canBeHurt = (adventure: Adventure, player: Player): boolean => fightIn(adventure).canFight(player) && !player.dodge;
/** Keeps someone from harm for so many milliseconds from now, such as while a screen covers the world. */
export const keepSafe = (adventure: Adventure, player: Player, ms: number) => { fightIn(adventure).keepSafe(player, ms); };
/** Gives someone more hearts, or better ones once they have ten. Fewer than 0 takes them away, down to the first five. */
export const growHealth = (adventure: Adventure, player: Player, hearts = 1) => { fightIn(adventure).grow(player, hearts); };
/** Whether someone is knocked out, so that enemies leave them alone. */
/** Whether enemies go for them: not while they are down, or for a moment after waking up. */
export const canFight = (adventure: Adventure, player: Player): boolean => fightIn(adventure).canFight(player);
export const isDown = (adventure: Adventure, player: Player): boolean => fightIn(adventure).hero(player).downUntil > 0;
/** Whether someone lies on the ground: beaten, or while Wim brings them back. */
export const isOnGround = (adventure: Adventure, player: Player): boolean => { const { downUntil, move, free } = fightIn(adventure).hero(player); return downUntil > 0 || (move === -1 && free > adventure.now); };
/** When the punch that someone is in ends. It moves on with every new one. */
/** How much more their weapon does right now, because it is a finale: for what isn't a blow, such as an arrow. */
export const grandOf = (adventure: Adventure, player: Player): { finale: number; power: number; reach: number } => { const hero = fightIn(adventure).hero(player), finale = hero.move < 0 ? 0 : hero.finale; return { finale, power: finalePower(finale, buildOf(adventure, player).slots.weapon?.grander), reach: finaleReach(finale) }; };
/** When they last swung at or hit something. */
export const foughtAt = (adventure: Adventure, player: Player): number => fightIn(adventure).hero(player).fought;
/** Which of their attacks they are in, counted on from the first. A left click and a right click are one each, whatever they send out. */
export const attackOf = (adventure: Adventure, player: Player): number => fightIn(adventure).hero(player).attacks;
/** A right click begins that isn't a blow by itself, such as a throw. */
export const beginsAttack = (adventure: Adventure, player: Player) => { fightIn(adventure).hero(player).attacks++; };
/** The attack they are in, or null. move: -1 for a special. ms: how far it is, at the weapon's usual speed. */
export const swingOf = (adventure: Adventure, player: Player): { move: number; ms: number } | null => { const { move, free, pace } = fightIn(adventure).hero(player), left = free - adventure.now; return left <= 0 ? null : { move, ms: move < 0 ? 0 : moveIn(weaponOf(wornBy(adventure, player)), move).time - left * pace }; };
export const freeAt = (adventure: Adventure, player: Player): number => fightIn(adventure).hero(player).free;
/** Someone falls asleep on the ground, and enemies leave them alone. */
export const layDown = (adventure: Adventure, player: Player, sleep: number, calm: number) => { fightIn(adventure).layDown(player, sleep, calm); };
/** Gets someone up at once where they are, with all their health. Only for pages made for trying things. */
export const standUp = (adventure: Adventure, player: Player) => { fightIn(adventure).standUp(player); };
/** Lets punches reach something else. Call removeFoe() when it is gone. */
export const addFoe = (adventure: Adventure, foe: Foe) => { fightIn(adventure).foes.add(foe); };
export const removeFoe = (adventure: Adventure, foe: Foe) => { fightIn(adventure).foes.delete(foe); };

/** The closest enemy that something this wide touches here, for whatever flies. */
export const touched = (adventure: Adventure, at: { x: number; z: number }, radius: number) => fightIn(adventure).touched(at, radius);
/** An explosion that someone made. It never hurts people. first: what it hit, from touched(). */
export const blast = (adventure: Adventure, player: Player, at: { x: number; z: number }, way: number, first: ReturnType<typeof touched>, power: Blast) => { fightIn(adventure).blast(player, at, way, first, power); };
/** Harm that comes on top of a blow, such as a burn or a jump of lightning. It counts as this person's, but pushes nobody and stops nothing. piece: what did it, if that is neither the main hand nor the pendant. */
export const harm = (adventure: Adventure, player: Player, who: Imp | Foe, damage: number, piece: SlotBuild | null = null) => {
  using = piece;
  if ('kind' in who) fightIn(adventure).sting(player, who, damage); else if (who.harm) who.harm(player, damage); else who.hit(player, damage, 0, 0, true);
  using = null;
};
/** Roots hold the feet of a small enemy for so long, from `after` on. A strong one gets free sooner, see `rootedFor`. */
export const root = (adventure: Adventure, who: Imp, after: number, ms: number) => { fightIn(adventure).imps.root(who, after, ms); };
export const rootedFor = (who: Imp, ms: number) => ms * powerOf(who.kind, who.rank).dazed;
/** Holds a small enemy on the spot for so long. Returns false for a big one, and for one that was stunned less than STUN_AGAIN ago, or less than `rests`. */
export const stun = (adventure: Adventure, who: Imp | Foe, ms: number, rests?: number): boolean => 'kind' in who && fightIn(adventure).imps.stun(who, ms, rests);
/** Throws an enemy through the air to a place, and leaves it dizzy there, see Imps. */
export const toss = (adventure: Adventure, who: Imp, to: { x: number; z: number; short: boolean }, ms: number, dizzy: number): boolean => fightIn(adventure).imps.toss(who, to, ms, dizzy);
/** Gives someone health back who isn't knocked out. Returns how much they were missing of it. It is quiet, and nobody minds: healing.ts has what belongs to a weapon that heals. */
/** How much more every healing gives somebody just now, as a part, such as from a song that they hear. */
export const MENDED: ((adventure: Adventure, player: Player) => number)[] = [];
export const heal = (adventure: Adventure, player: Player, amount: number): number => fightIn(adventure).heal(player, amount);
/** Everything that can be hit within so many tiles of a spot, the nearest first. */
export const enemiesNear = (adventure: Adventure, at: { x: number; z: number }, within: number): (Imp | Foe)[] => fightIn(adventure).near(at, within);

export const combat: Feature = {
  step(adventure) { fightIn(adventure).step(); },
  joined(adventure, player) { fightIn(adventure).joined(player); },
  left(adventure, player) {
    // A world of one's own forgets that they were down, and would stand them up again beside whoever beat them.
    if (isDown(adventure, player)) { const { x, z } = wakesAt(adventure, player); adventure.moveTo(player, x, z); }
  },
  ask(adventure, player, { punch, seen, pull, at, first, leaps, on, flows, aim: turned, over, late, behind }) {
    if (typeof late === 'number' && Number.isFinite(late)) { fightIn(adventure).hero(player).late = Math.max(0, Math.min(MOST_LATE, Math.round(late))); return; }
    if (typeof turned === 'number' && Number.isFinite(turned)) { fightIn(adventure).turnTo(player, wrap(turned)); return; }
    if (typeof punch !== 'number' || !Number.isFinite(punch) || typeof seen !== 'number' || !Number.isFinite(seen)) return;
    const far = Array.isArray(pull) && pull.length === 2 && pull.every(n => typeof n === 'number' && Number.isFinite(n)) ? [pull[0] as number, pull[1] as number] as const : undefined;
    const aim = Array.isArray(at) && at.length === 2 && at.every(n => typeof n === 'number' && Number.isFinite(n)) ? { x: at[0] as number, z: at[1] as number } : null;
    fightIn(adventure).punch(player, wrap(punch), seen, far, aim, first === true, leaps === true, on === true, flows === true, typeof behind === 'number' && Number.isFinite(behind) ? Math.max(0, Math.min(MOST_AWAY, behind)) : 0, over === true);
  },
};
