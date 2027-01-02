// The Wartlock, the strong enemy of the Mushroom Hollow: a hermit crab wizard toad that leans on its staff.
// It smashes and sweeps with its claw, and throws fireballs. The server decides every hit.
// Hearts, being knocked out and the players' own blows are in combat.ts.
import { toadGround } from './bosses/grounds';
import { takesOf, tempoOf } from './sung';
import { RARE_ODDS, TROPHIES } from './drops';
import { BOSS_SILK } from './silk';
import type { Adventure, Note } from '../adventure';
import { STEP_MS, WALK_SPEED } from '../config';
import type { Body } from '../land';
import type { Player } from '../world';
import { ITEMS, type ItemId } from '../items';
import { wornBy } from './gear';
import { finish, hasWon } from './ending';
import { addFoe, hurtPlayer, isDown, removeFoe, resent, weaponOf, type Foe } from './combat';
import { grudgesOf, TOAD_ID, type Mind } from './grudges';
import { isChatting } from './chatting';
import { findPage } from './cooking';
import type { Feature } from './feature';
import { isOnOwn } from './guide-steps';
import { fedOf } from './fed';
import { gainXp, XP } from './levels';
import { aboutPart, CHASE, chaseAfter, chaseSpeed, comesBack, crowdAt as countAt, crowdNow, goOn, GUARD, healthFor, HOMEWARD, lacking, type Lacks, pauseAfter, pickOne, seconds, steps, SWINGS, turned, viaTo, type Via } from './bosses/alike';
import { EDGE, turnTo, wayTo } from './bosses/marks';
import { far, round } from '../numbers';
import { ONLY_NEAR, onlyOf } from './one-attack';
import { HEALED } from './healing';
import { sourceOr, type Source } from './sources';
import { Helpers } from './helpers';
import { bringsFor, letPick, PICK_SAYS } from './pendant-swap';

/** Everything to tune about the fight, in seconds, tiles and health. A plain heart is 20. Its poses in toad-figure.ts follow the same times. */
export const TOAD = {
  /** For someone alone. */
  health: 256,
  /** The same in worlds with gear, where people deal more damage, what every blow is multiplied by there while it is stunned, instead of `stunnedArmor`, and its `pace` there, which is full because people come with a healer and better gear. Fights are longer there, so its fire comes less often up close: `most` and `early` as in `casts`. */
  /** health: what a group's is counted from, see `CROWD`. solo: its health for whoever fights it alone, in any world. It has to be won by people who dodge badly, for Becca. Simulated players who see only 30% of what comes, with what people have by then, won 2 of 24 fights with 400 and half its harm. With 250 and a quarter of it they won, but in 10 to 30 seconds. With 400 and a sixth it lasts half as long again, and all 48 of them won (`npm run balance:wartlock`). */
  gear: { health: 850, solo: 400, /** Its harm then. */ soloHarm: 0.17, stunned: 1.25, pace: 1, most: 3, early: 0.35 },
  /** Each further person near adds `more` of that, 0.8 for 80%. That is less than one more person does, so friends always make it faster, as Tobias wants. It grows as soon as someone comes near, and shrinks once they have been away for `gone` seconds.
   * That is long enough to walk back after being knocked out. `stagger` goes by how many there are too. */
  group: { more: 0.8, gone: 30 },
  /** Taken off every blow. While it is stunned, less than 0 makes every blow hurt more. */
  armor: 1, stunnedArmor: -1,
  /** Blows fill a bar with their stagger. When it is full, the staff slips and the toad lies there stunned. */
  stagger: 90,
  /** After `waits` seconds without a blow the bar goes down again. A full one would take `lasts` seconds. */
  calms: { waits: 5, lasts: 8 },
  /** How wide it is for blows, and how close to its middle its legs and shell let anyone come. */
  radius: 2.15, body: 1.5,
  /** It walks at `speed`, and faster after whoever is more than 8 tiles away, up to `runs`. Someone walks at 4.4. */
  speed: 2, runs: 3.8, sees: 9,
  /** Once it fights, it follows people up to `reach` from its home, until they are `loses` away from it. Then it `looks` around for a while,
   * walks home and gets its strength back bit by bit, all of it in `heals` seconds. Whoever hits it or comes within `minds` on its way is chased again. */
  chase: { reach: 26, loses: 14, looks: 2, heals: 8, minds: 5 },
  /** The claw comes down on one spot. You have until `lands` to leave the circle, and it stops following you at `aims`. */
  smash: { aims: 0.25, lands: 0.85, lasts: 1.45, ahead: 2.1, radius: 2.65, damage: 22 },
  /** What a smash sends out along the ground, all around, from the edge of its circle until it is `reach` from the middle. It hurts as it passes. */
  shock: { speed: 5.5, reach: 4.9, damage: 11 },
  /** A wide sweep in front of it, for whoever stays close. `arc` is to each side. */
  slash: { aims: 0.4, lands: 0.7, lasts: 1.2, radius: 3.5, arc: 1.3, damage: 11 },
  /** It crouches until `aims`, rushes at you until it is `near` or `lasts` is over, and goes straight on to `double`.
   * It waits `again` before the next one. */
  dash: { aims: 0.35, lasts: 1, speed: 10.5, near: 2.2, again: 14 },
  /** Two sweeps, one after the other, with a step toward you before each. They reach as far as `slash`. Only the last one knocks you back. */
  double: { lands: [0.5, 0.95], locks: 0.2, lasts: 1.45, step: 0.5, damage: 11 },
  /** One ball at first, and three when it is down to half its health. It explodes where you stood, or on whoever it hits first.
   * `damage` is for a direct hit, and `near` for whoever else is within `blast` of the explosion.
   * It swings its staff back while the ball grows on it, and forward again until `lands`, when the ball leaves the staff. The spot where it comes down
   * goes along with whoever it aims at until `aims`. */
  fire: { aims: 1, lands: 1.2, lasts: 1.85, speed: 21, radius: 0.65, range: 12, spread: 0.7, damage: 22, near: 11, blast: 2.24 },
  /** The ground a fireball leaves burning. Standing in it hurts, again and again, once you haven't been hurt for `every`. */
  burn: { lasts: 4, radius: 1.89, damage: 11, every: 1 },
  /** Small fireballs out of the staff, `balls` at once `every` so often for `pours`, that come down anywhere around it. `falls` is how long each is in the air.
   * Now and then one is meant for someone near, right where they stand
   * or a little ahead of them if they walk. It gets likelier each time they pour out without that, and after `strays` times it is certain.
   * Each leaves a small fire that `burns` for a second. It waits `again` before the next rain. */
  rain: { starts: 0.5, pours: 4, every: 0.2, balls: 2, ends: 0.5, falls: 0.65, nearest: 1.6, farthest: 9, strays: 7, radius: 1.47, burns: 1, damage: 11, again: 14 },
  /** At someone further away than `from` it throws several balls one after another, `many` of them, or `three` when each throw is three balls. After a throw it charges again from `anew` on. */
  volley: { from: 6.5, many: 3, three: 2, follows: 0.2, anew: 0.5 },
  /** Up close it fights with its claw, and at whoever is further away than this it throws fire. */
  shoots: 4.5,
  /** Its fire comes up close too: after `most` attacks with the claw for certain, and before that with a chance of `early` after each. The rain goes first when it is ready, and otherwise it is a fireball.
   * Before a fireball it jumps back at `speed` until there are `clear` tiles between them, so that the ball can be seen coming.
   * A full stun bar doesn't stop fire. It is stunned right after. */
  casts: { most: 2, early: 0.7, speed: 9, clear: 5.5 },
  /** Where the land has a place for it, it lives there. `returns` minutes after it was beaten there it is back. */
  home: { returns: 5 },
  /** At home it is tucked into its shell. Whoever has no real weapon only makes it grumble, from `near` or with a blow, and not more often than every `again`. */
  grumble: { near: 3.2, lasts: 1.1, again: 4.5 },
  /** When someone with a sword comes this `near`, it bursts out of the shell at `bursts`, pushes people `push` tiles back, and roars until `lasts`. Nothing hurts it until then. */
  rise: { near: 5.5, bursts: 1, lasts: 2.3, push: 1.6 },
  /** What it drops for someone who already has its pendant. */
  gems: 3,
  /** When it was only called to a place, it goes away after this long without anyone near. */
  leaves: 20,
  /** How long it is stunned, with `stunnedArmor`. */
  dizzy: 3,
  /** How often it attacks. 1 has only the short `rest` between attacks, 0.6 is 40% less and 0.5 is half as often. Only the pauses get longer, never an attack.
   * It also makes the `again` of the dash and the rain longer, so that the mix of attacks stays the same. */
  pace: 0.5,
  /** The pause after an attack at a `pace` of 1. Below half its health it is `hurries` times as long. A long attack counts as `most` seconds when `pace` makes room after it. */
  rest: { from: 0.4, to: 0.85, hurries: 0.6, most: 2 },
  /** Beaten, its shell cracks at once. It lies on the ground after `falls`, and is gone after `beaten`. */
  falls: 2.4, beaten: 6.2,
  /** In worlds with gear everyone this near when it falls gets their part. */
  shares: 18,
} as const;
/** When it throws several fireballs, each flies at a different person. on: 0 is as before, all at the one it fights. Alone nothing changes either way.
 * Of three balls the middle one is for whoever it fights, and those that find nobody fly beside that one, as they do for someone alone.
 * When it throws one after another, each is for whoever had the fewest, and it charges from `anew` on in place of `volley.anew`, so that the next one sees the circle at their feet for as long as the first did, nearly.
 * Their circles stop following `warns` seconds before the ball lands, the same as a smash (its `aims` to its `lands`), because someone close has hardly any flight to react in. Whoever it fights keeps `fire.aims`: it jumps back from them first. */
export const SPLIT = { on: 1, anew: 0.25, warns: 0.6 };
/** The circles of its fireballs begin at people's feet, and then follow them at this share of the speed of walking. So whoever dashes away before one stops is ahead of it. */
export const CIRCLE = { follows: 0.9 };
/** Its harder fight, for worlds of several people (bosses/worlds.ts, which turns it on). from: for so many people there at once. Someone alone there has the easier fight, because Becca found this one far too hard alone: simulated players fell within 7 seconds.
 * pause: how long it rests between attacks, compared with before. stuns: how much bigger its stun bar is. shields: and how much bigger still while it chases people, because a tank then stands beside it and strikes all the time. harm: how much more its blows hurt. deadly: how much more on top of that for the large ones that everyone sees coming, its claw smash, the fire for everyone, the great fire and the rush. every: after so many other attacks comes one of these three. */
export const CROWD: { on: boolean; from: number; pause: number; stuns: number; /** How much of its usual health it has, 1.2 for 20% more. */ health: number; harm: number; deadly: number; shields: number; every: number; /** Set by a button of the lab: it does this one next, as soon as it is done with what it does. */ next: 'lob' | 'great' | 'hunt' | 'chase' | null } = { next: null, on: false, from: 2, pause: 0.6, stuns: 1.3, health: 1.2, harm: 1.035, deadly: 1.4, shields: 1.4, every: 2 };
/** As LACKS in alike.ts, for the Wartlock. Everybody meets it early on, so a group that misses half of what comes should win within a few tries, and its blows can hurt a full group more, because all of them can be dodged (`GEAR=met FIERCE=1 LOSE=1 ONLY=toad WHO=fighters3,average,good npm run balance:allies`, and `npm run balance:wartlock`). */
export const TOAD_LACKS: Lacks = { 2: [0.3, 0.42, 0.65], 3: [0.42, 0.66, 1.05], 4: [0.55, 0.74, 1.25] };
/** Fire for everyone: a circle follows each person, and stops when it `throws`. A fireball comes down in each after `falls`, and the ground burns for `burns`. So people have to stay apart, or they stand in each other's. It throws `times`, and `more` below half its health, with `again` between a landing and the next circles. Below half its health its staff also does it once by itself while the claw goes on, `alone` seconds after the last one. */
export const LOB = { throws: 1.1, falls: 0.65, again: 0.3, times: 2, more: 1, ends: 0.6, radius: 2.2, damage: 22, burns: 2.5, alone: 6 };
/** The great fire: it stands still, and its staff glows more and more until all of it bursts at `lands`. It goes out early once people have dealt this share of its full health meanwhile (`needs`), and then the Wartlock is stunned. Whoever is within `radius` when it bursts is hurt, so running out of it or a dash at the right moment also saves people. Small fire falls every `spits` seconds meanwhile. It comes `first` seconds after the fight begins, and not again for `waits`. */
export const GREAT = { starts: 0.6, lands: 6.5, ends: 1.1, radius: 7.5, damage: 55, needs: 0.08, spits: 0.7, first: 14, waits: 26 };
/** It rushes at whoever healed the most, or else whoever is furthest away. Its lane follows them until `locks` before it runs. It runs straight, and the first person in its way takes the blow, so friends can step in with a shield. */
export const HUNT = { aims: 1, locks: 0.35, speed: 13, long: 10, wide: 1.4, damage: 28 };
/** How long it is stunned. */
export const toadLies = () => (CROWD.on ? GUARD.stunned : TOAD.dizzy);
export type ToadAct = 'wait' | 'walk' | 'smash' | 'slash' | 'fire' | 'dizzy' | 'beaten' | 'dash' | 'double' | 'rain' | 'shell' | 'grumble' | 'rise' | 'lob' | 'great' | 'hunt' | 'chase' | 'swing';
const ACTS: readonly ToadAct[] = ['wait', 'walk', 'smash', 'slash', 'fire', 'dizzy', 'beaten', 'dash', 'double', 'rain', 'shell', 'grumble', 'rise', 'lob', 'great', 'hunt', 'chase', 'swing'];
/** What the browser hears. `toad` comes ten times a second. aim is where the claw will land. */
export type ToadNews =
  | { t: 'toad'; x: number; z: number; facing: number; act: number; age: number; health: number; full: number; /** How full its stagger bar is, from 0 to 1. While it is stunned, how much of that is left. */ stagger: number; aim: [x: number, z: number]; /** Where each of its three balls comes down, if they aren't all for one person. */ aims?: [x: number, z: number][]; /** Fire for everyone: the circles at people's feet, and how long they have been there. */ circles?: [x: number, z: number][]; since?: number; /** How much is left of the great fire, from 1 to 0. */ left?: number }
  | { t: 'gone' }
  /** `to` is where it will explode if it hits nobody on the way. */
  | { t: 'ball'; id: number; x: number; z: number; way: number; to: [x: number, z: number] }
  /** `hit` is the player it hit, or 0. */
  | { t: 'burst'; id: number; x: number; z: number; hit: number }
  | { t: 'burn'; id: number; x: number; z: number; left: number }
  /** One small fireball of the rain, and where it comes down. */
  | { t: 'drop'; x: number; z: number; /** For a bigger one, how far it reaches and for how long the ground burns. */ r?: number; burns?: number }
  /** People put out the great fire. */
  | { t: 'quenched'; x: number; z: number }
  /** It was stunned, so the fire that was still falling never lands. */
  | { t: 'calm' }
  | { t: 'out' }
  | { t: 'land'; act: number; x: number; z: number }
  /** `blocked` is when its armor stopped at least half of the blow, and `far` when it was something thrown. */
  | { t: 'hit'; x: number; z: number; by: number; big: boolean; blocked: boolean; far?: boolean; /** How much damage it did, also more than was left, and whether that came on top of a blow, such as a burn. */ did?: number; from?: Source; extra?: boolean }
  /** `by` is everyone who hit it. */
  | { t: 'beaten'; x: number; z: number; by: number[] };
/** What people can't walk into while it is there. */
export const bodiesOf = ({ x, z, act }: { x: number; z: number; act: ToadAct }) => (act === 'beaten' ? [] : [{ x, z, radius: TOAD.body }]);
export const actName = (act: number): ToadAct => ACTS[act] ?? 'wait';

interface Flight { way: number; away: number; to: { x: number; z: number }; /** Its circle has stopped, and it comes down at `to` wherever the Wartlock goes meanwhile. */ stopped?: boolean }
interface Lob { age: number; circles: { id: number; x: number; z: number }[] }
interface Ball { id: number; x: number; z: number; way: number; left: number }
/** Burning ground. `left` is in steps. */
interface Burn { id: number; x: number; z: number; left: number; radius: number }
/** A small fireball on its way down. `left` is in steps. */
interface Drop extends Omit<Burn, 'id' | 'radius'> { /** One of those for everyone. */ big?: boolean }
/** The ring that a smash sends out. */
interface Shock { x: number; z: number; radius: number; /** Whoever the claw itself hit. */ spares: ReadonlySet<number> }
interface Boss extends Body {
  /** Whether the world has gear. */ gear: boolean;
  health: number; act: ToadAct; age: number; rest: number; aim: { x: number; z: number }; target: number;
  /** Whom the throw that is coming is for, if that isn't whoever it fights. */ at: number | null; /** Whose feet `aim` follows. null: a new throw, so it begins right there. */ after: number | null; /** Whom the balls to the left, in the middle and to the right are for. null flies beside the middle one. */ each: (number | null)[]; /** How many balls each had in this attack. */ had: Map<number, number>; /** Where the balls of this throw go. Empty when they all fly at one person. */ balls: Flight[]; /** `aim` has stopped for whoever `at` is. */ stopped: boolean;
  /** Steps until it may do these again. */
  /** For how many more steps it runs after someone. */ chasing: number;
  rainAt: number; /** How many of a tank and a healer are there, see LACKS, or -1 before it looked. */ helpers: number; help: Helpers; dashAt: number; /** Throws that are still to come after this one. */ throws: number; /** Fire for everyone, while its circles follow people, and steps until its staff does that by itself. */ lob: Lob | null; lobAt: number; /** Attacks since the last one for a group, which of those comes next, and steps until the next great fire. */ plain: number; turn: number; greatAt: number; /** What it still takes to put out the great fire. */ fire: number; /** How much each has healed since it last went for a healer. */ healed: Map<number, number>; /** Attacks with the claw since its last fire. */ claws: number; /** The step its last attack began. */ began: number; stagger: number; /** Steps since the last blow. */ quiet: number; /** How many players its health and stagger bar are made for, and for how many steps there have been fewer. */ crowd: number; fewer: number; last: ToadAct; /** Steps since it last had someone to fight. */ bored: number; /** Whether it is in a fight, and so chases people. */ angry: boolean; /** Steps until it grumbles again. */ grumbleAt: number; /** Where it walks to get around something, and until which step. */ via: Via | null; /** Where it lives. Null if it was called, and then it leaves once nobody is near. */ home: Home | null; hitBy: Set<number>; step: number;
}
/** The open ground that it lives on. */
interface Home { readonly x: number; readonly z: number; readonly radius: number }
interface Fight { boss: Boss | null; balls: Ball[]; burns: Burn[]; drops: Drop[]; shocks: Shock[]; nextBall: number; foe: Foe | null; /** How often the rain has poured since a ball was meant for someone, and where everyone was then. */ strayed: number; stood: Map<number, { x: number; z: number }> }
const fights = new WeakMap<Adventure, Fight>();
const fightOf = (adventure: Adventure) => {
  let f = fights.get(adventure);
  if (!f) fights.set(adventure, f = { boss: null, balls: [], burns: [], drops: [], shocks: [], nextBall: 1, foe: null, strayed: 0, stood: new Map() });
  return f;
};
const tell = (adventure: Adventure, news: ToadNews, to?: Player) => adventure.news('toad', news as unknown as Note, to);
/** Where someone will be if they go on as they did since they `stood` there, or anywhere on the way to it. */
function ahead(adventure: Adventure, p: { x: number; z: number }, stood: { x: number; z: number } | undefined, times: number) {
  const dx = stood ? p.x - stood.x : 0, dz = stood ? p.z - stood.z : 0, walked = Math.hypot(dx, dz), share = adventure.random() * times;
  // A dash goes further than anyone walks, so it doesn't count.
  return walked > 1.2 ? { x: p.x, z: p.z } : { x: p.x + dx * share, z: p.z + dz * share };
}

/** The most open ground near a point, because the fight needs room to run. */
function arena(adventure: Adventure, near: { x: number; z: number }) {
  const { land } = adventure;
  let best = land.nearestFree(near.x, near.z + 4), most = -1;
  for (let dz = -14; dz <= 14; dz++) for (let dx = -14; dx <= 14; dx++) {
    const away = Math.hypot(dx, dz), x = near.x + dx, z = near.z + dz;
    if (away < 6 || away > 14 || !land.isFree(x, z, 1.2)) continue;
    let open = -away * 0.8;
    for (let a = 0; a < 16; a++) for (const r of [2, 3.5, 5]) if (land.isFree(x + Math.sin(a * 0.393) * r, z + Math.cos(a * 0.393) * r)) open++;
    if (open > most) { most = open; best = { x, z }; }
  }
  return best;
}

/** How many players are near a point, also those who are knocked out. */
const crowdAt = (adventure: Adventure, at: { x: number; z: number }, within: number = TOAD.sees) => countAt(adventure.players.values(), at, within);
const groupFor = (crowd: number, gear: boolean) => CROWD.on && gear && crowd >= CROWD.from;
const healthOf = (crowd: number, gear: boolean) => Math.round(healthFor(!gear ? TOAD.health : groupFor(crowd, gear) ? TOAD.gear.health : TOAD.gear.solo, crowd, TOAD.group.more) * (groupFor(crowd, gear) ? CROWD.health : 1));
const fullHealth = (b: Boss) => healthOf(b.crowd, b.gear), staggerFor = (b: Boss, crowd: number) => TOAD.stagger * crowd * (groupFor(crowd, b.gear) ? CROWD.stuns * (CHASE.on ? CROWD.shields : 1) : 1), fullStagger = (b: Boss) => staggerFor(b, b.crowd);
/** Whether this fight is a full one for a group. */
const deadly = (b: Boss | null) => (b && chasesIn(b) ? CROWD.deadly : 1);
const isGroup = (b: Boss) => groupFor(b.crowd, b.gear);
/** Whether it runs after people between its attacks. One or two people have its usual fight. */
const chasesIn = (b: Boss) => isGroup(b) && CHASE.on;
/** Someone joined the fight or left it: it keeps the share of health and of its bar that it had. Whoever fights it from further off still counts as there. */
function fit(adventure: Adventure, b: Boss) {
  const { crowd, fewer } = crowdNow(b, crowdAt(adventure, b), Math.max(1, crowdAt(adventure, b, TOAD.chase.loses)), TOAD.group.gone);
  b.fewer = fewer;
  // Settled before the fight and again when somebody comes or goes, see Helpers.
  const around = [...adventure.players.values()].filter(p => far(p, b) < TOAD.chase.loses);
  b.helpers = b.helpers < 0 || !isFighting(b.act) || crowd !== b.crowd ? b.help.settle(adventure, around) : b.help.during(adventure, around);
  if (crowd === b.crowd) return;
  const grows = healthOf(crowd, b.gear) / fullHealth(b);
  b.health = round(b.health * grows); b.fire *= grows; b.stagger = round(b.stagger * staggerFor(b, crowd) / fullStagger(b));
  b.crowd = crowd;
}

/** Brings it to open ground near a point, or `exactly` there. If it is at home and nobody is with it, it comes from there. Returns false if it is busy. */
export function wakeToad(adventure: Adventure, near: { x: number; z: number }, exactly = false, home: Home | null = null): boolean {
  const fight = fightOf(adventure);
  if (fight.boss?.home && fight.boss.bored > 0) endToad(adventure);
  if (fight.boss) return false;
  const at = exactly ? near : arena(adventure, near);
  // Tall grass would hide where the claw is about to land.
  for (const { x, z } of toadGround(at)) adventure.clearGround(x, z);
  const crowd = Math.max(1, crowdAt(adventure, near));
  fight.boss = { ...at, facing: home ? HOMEWARD : wayTo(at, near), gear: adventure.gear, crowd, fewer: 0, helpers: -1, help: new Helpers(), health: healthOf(crowd, adventure.gear), act: home ? 'shell' : 'wait', age: 0, rest: steps(1.4), aim: { ...at }, target: 0, at: null, after: null, each: [], had: new Map(), balls: [], stopped: false, chasing: 0, rainAt: steps(11), dashAt: steps(3), throws: 0, lob: null, lobAt: 0, plain: 0, turn: 0, greatAt: steps(GREAT.first), fire: 0, healed: new Map(), claws: 0, began: 0, stagger: 0, quiet: 0, last: 'wait', bored: 0, angry: false, grumbleAt: 0, via: null, home, hitBy: new Set(), step: 0 };
  const { boss } = fight;
  const mind: Mind = { id: TOAD_ID, get fights() { return isFighting(boss.act); }, get target() { return boss.target; }, hitBy: boss.hitBy, shake: part => shakeToad(adventure, part) };
  fight.foe = { ...(adventure.gear && { mind }), get left() { return boss.health / fullHealth(boss); }, get x() { return boss.x; }, get z() { return boss.z; }, get facing() { return boss.facing; }, radius: TOAD.radius, hit: (player, damage, _dir, stagger, far) => { hitToad(adventure, player, damage * takesOf(mind), stagger, far); } };
  addFoe(adventure, fight.foe);
  share(adventure, boss);
  return true;
}
/** When it was beaten at home, and so when it is back, outlasts a restart. */
const BACK = 'toad:back';
/** Lets it live where the land has a place for it. */
function settle(adventure: Adventure) {
  const { boss: home } = adventure.land.map;
  if (!home || !comesBack(adventure, 'wartlock', home, Number(adventure.recall(BACK) ?? 0), p => (!wakesFor(adventure, p) ? null : hasWon(adventure, p) ? 'again' : 'first'))) return;
  wakeToad(adventure, home, true, home);
}
/** For trying it: it is back home at once. */
export const hurryToad = (adventure: Adventure) => { if (adventure.recall(BACK)) adventure.remember(BACK, 0); };
/** Takes it away without a drop. Returns false if it wasn't there. */
export function endToad(adventure: Adventure): boolean {
  const fight = fightOf(adventure);
  if (!fight.boss) return false;
  fight.boss = null; adventure.land.setBodies('toad', []);
  fight.balls = []; fight.burns = []; fight.drops = []; fight.shocks = [];
  if (fight.foe) removeFoe(adventure, fight.foe);
  tell(adventure, { t: 'out' });
  tell(adventure, { t: 'gone' });
  return true;
}
/** Whether it sits in its shell, where nothing hurts it. */
export const isTucked = (act: ToadAct) => act === 'shell' || act === 'grumble';
/** Whether it is in a fight, and not in its shell or beaten. */
export const isFighting = (act: ToadAct) => act !== 'beaten' && !isTucked(act);
export const toadOf = (adventure: Adventure): Readonly<Boss> | null => fightOf(adventure).boss;

const share = (adventure: Adventure, b: Boss, to?: Player) => tell(adventure, { t: 'toad', x: round(b.x), z: round(b.z), facing: round(b.facing), act: ACTS.indexOf(b.act), age: round(seconds(b.age)), health: b.health, full: fullHealth(b), stagger: round(b.act === 'dizzy' ? Math.max(0, 1 - seconds(b.age) / toadLies()) : b.stagger / fullStagger(b)), aim: [round(b.aim.x), round(b.aim.z)], ...(b.act === 'great' && seconds(b.age) < GREAT.lands && { left: round(Math.max(0, b.fire) / (fullHealth(b) * GREAT.needs)) }), ...(b.lob && { circles: b.lob.circles.map(({ x, z }): [number, number] => [round(x), round(z)]), since: round(seconds(b.lob.age)) }), ...(b.act === 'fire' && b.balls.length && { aims: b.balls.map(({ to }): [number, number] => [round(to.x), round(to.z)]) }) }, to);
/** How often it attacks. */
const paceOf = (adventure: Adventure) => (adventure.gear ? TOAD.gear.pace : TOAD.pace);
const begin = (b: Boss, act: ToadAct) => { b.act = act; b.age = 0; };
const face = (b: Boss, way: number, most: number) => { b.facing = turned(b.facing, way, most); };

/** Hurts someone and pushes them away from a point. */
/** When the toad last hurt someone. */
const hurtAt = new WeakMap<Player, number>();
/** shielded: whether a shield can stop it. Not what falls from the sky or burns on the ground. */
const hurt = (adventure: Adventure, player: Player, damage: number, from: { x: number; z: number }, push: number, shielded = true) => {
  const { boss } = fightOf(adventure);
  if (boss && isGroup(boss)) damage *= CROWD.harm * lacking(boss.crowd, boss.helpers, TOAD_LACKS);
  if (boss?.gear && !isGroup(boss)) damage *= TOAD.gear.soloHarm;
  if (hurtPlayer(adventure, player, damage, wayTo(from, player), push, shielded ? TOAD_ID : undefined)) hurtAt.set(player, adventure.now);
};

/** How far away a fireball at someone comes down. */
const fireAt = (b: Boss, target: { x: number; z: number }) => Math.min(TOAD.fire.range, Math.max(3, far(b, target) + 0.2));
/** How far in front of it a fireball begins. */
const START = 1.3;

const isDizzy = (b: Boss) => b.act === 'dizzy';
const isCasting = (act: ToadAct) => act === 'fire' || act === 'rain' || act === 'lob' || act === 'great';
/** Its stun bar is full: it falls over, or once its fire is out. */
const reel = (b: Boss) => { if (b.stagger >= fullStagger(b) && !isCasting(b.act)) begin(b, 'dizzy'); };

/** Whether the circle for someone this far away stops now, `SPLIT.warns` before the ball would land. */
const stops = (b: Boss, away: number) => seconds(b.age) >= TOAD.fire.lands + Math.max(0, away - START) / TOAD.fire.speed - SPLIT.warns;
/** One step of a circle after somebody. */
function follow(was: { x: number; z: number }, to: { x: number; z: number }) {
  const gap = far(was, to), most = WALK_SPEED * CIRCLE.follows * STEP_MS / 1000, k = gap <= most ? 1 : most / gap;
  return { x: was.x + (to.x - was.x) * k, z: was.z + (to.z - was.z) * k };
}
/** Where the balls of one throw fly and come down. It jumps back only from whoever it fights, so the others can stand close, and theirs comes down right at their feet. */
function ballsOf(adventure: Adventure, b: Boss): Flight[] {
  const three = b.health * 2 <= fullHealth(b), middle = wayTo(b, b.aim), away = far(b, b.aim);
  return (three ? [-1, 0, 1] : [0]).map((side, i) => {
    const was = b.balls[i];
    if (was?.stopped) return { ...was, way: wayTo(b, was.to), away: far(b, was.to) };
    const id = three ? b.each[i] ?? null : null, p = id === null ? undefined : adventure.players.get(id);
    const on = (way: number, d: number) => ({ x: b.x + Math.sin(way) * d, z: b.z + Math.cos(way) * d });
    if (!p || isDown(adventure, p)) { const way = middle + side * TOAD.fire.spread; return { way, away, to: on(way, away), stopped: false }; }
    const spot = was ? follow(was.to, p) : p, way = wayTo(b, spot), d = Math.min(TOAD.fire.range, Math.max(START + 0.3, far(spot, b)));
    return { way, away: d, to: on(way, d), stopped: stops(b, d) };
  });
}
/** Who else a throw can be for: whoever had the fewest of this attack first, and then whoever is closest. */
const others = (adventure: Adventure, b: Boss, near: readonly Player[], but: Player) => near.filter(p => p !== but && far(p, b) < TOAD.fire.range && !isChatting(adventure, p)).sort((p, q) => (b.had.get(p.id) ?? 0) - (b.had.get(q.id) ?? 0) || far(p, b) - far(q, b));
/** Says whom the throw that begins is for. */
function dealOut(adventure: Adventure, b: Boss, near: readonly Player[], target: Player) {
  b.each = []; b.balls = []; b.stopped = false;
  if (!SPLIT.on || !adventure.gear) return;
  if (b.health * 2 <= fullHealth(b)) {
    const more = others(adventure, b, near, target).slice(0, 2), side = (p: Player) => turnTo(wayTo(b, target), wayTo(b, p));
    // Whoever is further to the left gets the left one, so that no two cross.
    if (more.length === 2) more.sort((p, q) => side(p) - side(q));
    if (more.length) b.each = more.length === 2 ? [more[0]!.id, null, more[1]!.id] : side(more[0]!) < 0 ? [more[0]!.id, null, null] : [null, null, more[0]!.id];
    for (const p of more) b.had.set(p.id, (b.had.get(p.id) ?? 0) + 1);
  }
  b.had.set(target.id, (b.had.get(target.id) ?? 0) + 1);
}

/** Whom it hunts: whoever healed the most since the last time, or else whoever is furthest away. Nobody who is right beside it. */
function prey(b: Boss, near: readonly Player[]): Player | undefined {
  const can = near.filter(p => far(p, b) > 3 && far(p, b) < HUNT.long);
  return [...can].sort((p, q) => (b.healed.get(q.id) ?? 0) - (b.healed.get(p.id) ?? 0) || far(q, b) - far(p, b))[0];
}
/** The attacks for a group, in turn. What isn't possible now is left out. Returns false for none. */
function chooseForGroup(adventure: Adventure, b: Boss, near: readonly Player[], only: string | null): boolean {
  const group = isGroup(b), wants = only !== null && ['lob', 'great', 'hunt'].includes(only);
  if (!wants && (only !== null || !CROWD.on || !b.gear || !group || b.plain < CROWD.every)) return false;
  const people = near.filter(p => !isChatting(adventure, p)), all = ['lob', 'great', 'hunt'] as const;
  for (let i = 0; i < all.length; i++) {
    const act = all[(b.turn + i) % all.length]!, hunted = act === 'hunt' ? prey(b, people) : undefined;
    if (wants && act !== only) continue;
    if (!people.length || (act === 'great' && !wants && b.greatAt > 0) || (act === 'hunt' && !hunted)) continue;
    b.turn = (b.turn + i + 1) % all.length; b.plain = 0; b.claws = 0; b.last = act; b.began = b.step;
    begin(b, act);
    b.balls = []; b.at = null; b.aim = { x: b.x, z: b.z };
    if (act === 'lob') b.throws = LOB.times + (b.health * 2 <= fullHealth(b) ? LOB.more : 0) - 1;
    if (act === 'great') { b.fire = fullHealth(b) * GREAT.needs; b.greatAt = steps(GREAT.waits); }
    if (hunted) { b.target = hunted.id; b.healed.clear(); }
    return true;
  }
  return false;
}

/** Only the smash can come twice in a row. Each of these is as likely as its number. */
function choose(adventure: Adventure, b: Boss, target: Player, near: readonly Player[]) {
  const only = onlyOf(adventure, 'wartlock') as ToadAct | null;
  const next = CROWD.next; CROWD.next = null;
  if (next === 'chase' || only === 'chase' || only === 'swing') { b.began = b.step; b.target = target.id; b.chasing = steps(CHASE.most); begin(b, 'chase'); return; }
  if (chooseForGroup(adventure, b, near, next ?? only)) return;
  const away = far(b, target), rain = b.rainAt <= 0 ? 2 : 0, { most, early } = adventure.gear ? TOAD.gear : TOAD.casts;
  // Its claw has its own time in a group, see CHASE, so what it chooses here is large.
  const claws = chasesIn(b) ? 0 : 1, casts = away < TOAD.shoots && b.claws > 0 && (b.claws >= most || adventure.random() < early);
  const all: [ToadAct, number][] = casts ? [[rain ? 'rain' : 'fire', 1]]
    : away < 2.3 ? [['slash', 3 * claws], ['smash', 5], ['double', 2 * claws]]
    // The further away someone is, the more it likes its fire: a little from here, and more and more out there, where it rushes at people less and less.
    : away < TOAD.shoots ? [['slash', away < TOAD.slash.radius - 0.3 ? 3 * claws : 0], ['smash', 6], ['double', away < TOAD.slash.radius ? 3 * claws : 0], ['fire', away - 2.3]]
    : [['dash', claws && away < 9 && b.dashAt <= 0 ? Math.max(0.5, 7 - away) : 0], ['rain', away < TOAD.rain.farthest ? rain : 0], ['fire', 4 + (away - TOAD.shoots)]];
  const distant = away > TOAD.volley.from, can = all.filter(([act, n]) => n > 0 && (act === 'smash' || act !== b.last || (act === 'fire' && distant)));
  // Nothing new to do from here, so it comes closer first.
  if (!can.length && !only) { b.last = 'wait'; b.rest = steps(1.2); return; }
  if (only && away > ONLY_NEAR) { b.rest = steps(0.2); return; }
  const act = only ?? pickOne(can, () => adventure.random());
  b.last = act;
  b.plain++;
  b.began = b.step;
  b.claws = isCasting(act) ? 0 : b.claws + 1;
  b.throws = act === 'fire' && distant ? (b.health * 2 <= fullHealth(b) ? TOAD.volley.three : TOAD.volley.many) - 1 : 0;
  if (act === 'dash') b.dashAt = steps(TOAD.dash.again / paceOf(adventure));
  begin(b, act);
  b.target = target.id; b.at = null; b.after = null; b.each = []; b.balls = []; b.stopped = false; b.had.clear();
  b.aim = { x: b.x, z: b.z };
}

/** How far it keeps from trees and bushes. Its legs reach a little further. */
const BULK = 1.2;

/** Moves it for one step, around trees and along water. It keeps looking the same way. */
function go(adventure: Adventure, b: Boss, way: number, speed: number) {
  goOn(adventure.land, b, way, speed, BULK, b.home, TOAD.chase.reach);
}
/** The circles of a fire for everyone begin at people's feet. */
const lobAt = (adventure: Adventure, near: readonly Player[]): Lob => ({ age: 0, circles: near.filter(p => !isChatting(adventure, p)).map(({ id, x, z }) => ({ id, x, z })) });
/** One step of it, whatever its claw does meanwhile. */
function lob(adventure: Adventure, fight: Fight, b: Boss) {
  if (!isFighting(b.act) || b.act === 'dizzy') { b.lob = null; return; }
  if (!b.lob) {
    // Not while it does something else that everybody has to watch.
    if (--b.lobAt > 0 || !isGroup(b) || b.health * 2 > fullHealth(b) || !b.angry || ['lob', 'great', 'rain', 'fire'].includes(b.act) || onlyOf(adventure, 'wartlock')) return;
    b.lob = lobAt(adventure, [...adventure.players.values()].filter(p => !isDown(adventure, p) && minds(b, p)));
  }
  const { circles } = b.lob;
  for (const c of circles) { const p = adventure.players.get(c.id); if (p && !isDown(adventure, p)) Object.assign(c, follow(c, p)); }
  if (++b.lob.age < steps(LOB.throws)) return;
  for (const { x, z } of circles) { fight.drops.push({ x, z, left: steps(LOB.falls), big: true }); tell(adventure, { t: 'drop', x: round(x), z: round(z), r: LOB.radius, burns: LOB.burns }); }
  b.lob = null; b.lobAt = steps(LOB.alone);
}
/** Which way to walk to get there, around whatever is between. It looks again a few times a second. */
function toward(adventure: Adventure, b: Boss, to: { x: number; z: number }) {
  b.via = viaTo(adventure.land, b, to, b.via, b.step);
  return wayTo(b, b.via);
}
/** Whether it goes for someone who is there. */
const minds = (b: Boss, p: { x: number; z: number }) => {
  const { reach, loses, minds: near } = TOAD.chase;
  if (b.angry) return far(p, b) < loses && (!b.home || far(p, b.home) < reach + 2);
  return b.home ? far(b, b.home) > 1 && far(p, b) < near && far(p, b.home) < reach : far(p, b) < TOAD.sees;
};
function sweep(adventure: Adventure, b: Boss, people: Player[], damage: number, push = 1.4) {
  tell(adventure, { t: 'land', act: ACTS.indexOf(b.act), x: round(b.x), z: round(b.z) });
  for (const p of people) if (far(p, b) < TOAD.slash.radius && Math.abs(turnTo(b.facing, wayTo(b, p))) < TOAD.slash.arc) hurt(adventure, p, damage, b, push);
}

/** How far someone walks in a step. */
/** Whether someone has more than their fists. */
const isArmed = (adventure: Adventure, player: Player) => weaponOf(wornBy(adventure, player)) !== 'fists';
/** Whether it wakes for someone. With gear it takes what the cairns gave them, whatever they wear. */
const wakesFor = (adventure: Adventure, player: Player) => (adventure.gear ? (adventure.bag(player).waking_coal ?? 0) > 0 : isArmed(adventure, player));
/** What someone gets for beating it, for themselves: a pendant, or with gear the part for one that they lack, and otherwise gem fruit. */
function prizeFor(adventure: Adventure, player: Player): ItemId | null {
  const bag = adventure.bag(player);
  if (!adventure.gear) return bag.fire_pendant ? null : 'fire_pendant';
  return bag.ember || bag.fireball_patch ? null : 'ember';
}
function grumble(b: Boss) { begin(b, 'grumble'); b.grumbleAt = steps(TOAD.grumble.again); }
/** The fight begins. */
function rise(adventure: Adventure, b: Boss) {
  begin(b, 'rise'); b.angry = true; b.bored = 0; b.rainAt = steps(11); b.dashAt = steps(3); b.claws = 0; b.plain = 0; b.greatAt = steps(GREAT.first); b.healed.clear(); b.helpers = -1;
  fit(adventure, b);
}

/** Nobody is there to fight. It looks around for them, then goes home and gets its strength back on the way. */
function rest(adventure: Adventure, b: Boss) {
  const { looks, heals } = TOAD.chase, { home } = b, back = home ? far(b, home) : 0;
  b.bored++;
  if (b.angry && b.bored < steps(looks)) {
    if (b.act !== 'wait') begin(b, 'wait');
    // To one side, and then to the other.
    face(b, b.facing + (b.bored < steps(looks / 3) ? 1 : -1), 0.06);
    return;
  }
  b.angry = false;
  if (home && back > 0.15) {
    if (b.act !== 'walk') { begin(b, 'walk'); b.via = null; }
    const way = back < 1 ? wayTo(b, home) : toward(adventure, b, home);
    go(adventure, b, way, Math.min(TOAD.runs, back * 10)); face(b, way, 0.13);
  } else if (home && !isTucked(b.act)) begin(b, 'shell');
  else if (!home && b.act !== 'wait') begin(b, 'wait');
  if (home && back <= 0.15) face(b, HOMEWARD, 0.13);
  if (!home && b.bored > steps(TOAD.leaves)) { endToad(adventure); return; }
  b.stagger = Math.max(0, b.stagger - fullStagger(b) / steps(heals));
  b.health = Math.min(fullHealth(b), round(b.health + fullHealth(b) / steps(heals)));
  // Rested, it is ready for whoever comes next.
  if (b.health === fullHealth(b) && (b.crowd > 1 || b.hitBy.size)) { b.crowd = 1; b.fewer = 0; b.health = fullHealth(b); b.stagger = 0; b.hitBy.clear(); leavers.delete(b); }
}

function act(adventure: Adventure, fight: Fight, b: Boss) {
  const people = [...adventure.players.values()].filter(p => !isDown(adventure, p)), near = people.filter(p => minds(b, p)).sort((p, q) => far(p, b) - far(q, b));
  // With gear it goes for its biggest grudge, and otherwise for whoever is closest.
  const held = adventure.gear ? grudgesOf(adventure).against(TOAD_ID) : undefined, holder = held && near.find(p => p === held);
  const target = (b.act === 'fire' && b.at !== null && near.find(p => p.id === b.at)) || (b.act === 'hunt' && near.find(p => p.id === b.target)) || (holder ?? near.find(p => p.id === b.target) ?? near[0]), now = seconds(b.age);
  if (isTucked(b.act)) {
    if (people.some(p => wakesFor(adventure, p) && far(p, b) < TOAD.rise.near && !isChatting(adventure, p))) { rise(adventure, b); return; }
    if (b.act === 'grumble') { if (now >= TOAD.grumble.lasts) begin(b, 'shell'); } else if (b.grumbleAt <= 0 && people.some(p => far(p, b) < TOAD.grumble.near)) grumble(b);
    rest(adventure, b);
    return;
  }
  if (b.act === 'rise') {
    if (target) face(b, wayTo(b, target), 0.1);
    if (b.age === steps(TOAD.rise.bursts)) for (const p of people) if (far(p, b) < 2.8 && !fedOf(p).steady) adventure.push(p, wayTo(b, p), TOAD.rise.push);
    if (now >= TOAD.rise.lasts) { begin(b, 'wait'); b.rest = steps(0.7); }
    return;
  }
  if (b.act === 'wait' || b.act === 'walk') {
    if (!target) { rest(adventure, b); return; }
    b.angry = true;
    b.bored = 0;
    const closest = holder ?? near[0]!, away = far(b, closest), way = wayTo(b, closest);
    if (b.rest > 0) b.rest = Math.max(0, b.rest - tempoOf(fight.foe?.mind));
    if (CROWD.next) b.rest = 0;
    if (b.rest === 0 && away < TOAD.fire.range - 1) { choose(adventure, b, closest, near); if (b.rest === 0) return; }
    if (away > 2.2) {
      if (b.act !== 'walk') begin(b, 'walk');
      go(adventure, b, toward(adventure, b, closest), Math.min(TOAD.runs, Math.max(TOAD.speed, TOAD.speed + away - 8)));
    } else if (b.act !== 'wait') begin(b, 'wait');
    face(b, way, 0.13);
    return;
  }
  /** The attack is over, and it pauses. `spent` is how many seconds the attack took. */
  const done = (spent = seconds(b.step - b.began)) => {
    // A shield that stopped this very blow has stunned it.
    if (b.act === 'dizzy' && seconds(b.age) < toadLies()) return;
    if (chasesIn(b) && spent > 0) { b.rest = 0; b.chasing = chaseAfter(spent, SWINGS.wartlock); begin(b, 'chase'); reel(b); return; }
    b.rest = pauseAfter(spent, TOAD.rest, b.health * 2 < fullHealth(b), paceOf(adventure), () => adventure.random());
    if (isGroup(b)) b.rest = Math.round(b.rest * CROWD.pause);
    begin(b, 'wait');
    reel(b);
  };
  if (b.act === 'beaten') {
    if (now < TOAD.beaten) return;
    fight.boss = null; adventure.land.setBodies('toad', []);
    if (fight.foe) removeFoe(adventure, fight.foe);
    tell(adventure, { t: 'gone' });
    return;
  }
  if (b.act === 'dizzy') {
    if (now < toadLies()) return;
    b.stagger = 0;
    done(chasesIn(b) ? 1 : 0);
    return;
  }

  // It runs after whoever it is angriest at and swings its claw at them, again and again.
  if (b.act === 'chase' || b.act === 'swing') {
    const { reach, hurts, slower, locks, rests } = SWINGS.wartlock, lands = CHASE.lands * slower, on = holder ?? target;
    b.chasing -= tempoOf(fight.foe?.mind);
    if (!on) { begin(b, 'wait'); return; }
    b.target = on.id; b.bored = 0;
    const away = far(b, on), way = wayTo(b, on), over = b.chasing <= 0 || CROWD.next !== null, ends = () => { b.rest = steps(rests); begin(b, 'wait'); };
    if (b.act === 'swing') {
      if (now < lands - locks) { face(b, way, 0.35); if (away > 2.2) go(adventure, b, way, chaseSpeed(away, slower)); }
      if (b.age === steps(lands)) {
        tell(adventure, { t: 'land', act: ACTS.indexOf('swing'), x: round(b.x), z: round(b.z) });
        for (const p of people) if (far(p, b) < reach && Math.abs(turnTo(b.facing, wayTo(b, p))) < CHASE.arc) hurt(adventure, p, hurts, b, 0.8);
      }
      if (now < CHASE.lasts * slower) return;
      if (over) ends(); else begin(b, away < reach ? 'swing' : 'chase');
      return;
    }
    if (over) { ends(); return; }
    if (away < reach - 0.3 && now > 0.1) { begin(b, 'swing'); return; }
    go(adventure, b, toward(adventure, b, on), chaseSpeed(away, slower) * (fight.foe?.mind?.sung?.walks ?? 1)); face(b, way, 0.25);
    return;
  }
  if (b.act === 'dash') {
    if (now <= TOAD.dash.aims) { if (target) face(b, wayTo(b, target), 0.25); return; }
    // It turns only a little on the way, so you can get out of its path.
    if (target) face(b, wayTo(b, target), 0.06);
    go(adventure, b, b.facing, TOAD.dash.speed);
    if (now >= TOAD.dash.lasts || !target || far(b, target) < TOAD.dash.near) begin(b, 'double');
    return;
  }
  if (b.act === 'double') {
    const { lands, locks, lasts, step, damage } = TOAD.double, next = lands.find(l => b.age <= steps(l));
    if (next !== undefined && target && now <= next - locks) {
      face(b, wayTo(b, target), 0.25);
      if (far(b, target) > 1.5) go(adventure, b, b.facing, step / (lands[0] - locks));
    }
    if (next !== undefined && b.age === steps(next)) sweep(adventure, b, people, damage, next === lands[0] ? 0 : undefined);
    if (now >= lasts) done();
    return;
  }
  if (b.act === 'rain') {
    const { starts, pours, every, balls, ends, falls, nearest, farthest, strays } = TOAD.rain, since = b.age - steps(starts);
    // Counting in whole steps would drift, so it asks how many should have left by now.
    const left = (n: number) => n < 0 ? 0 : Math.min(Math.round(pours / every), Math.floor((n * STEP_MS) / 1000 / every + 1e-6) + 1);
    if (left(since) > left(since - 1)) {
      const inReach = people.filter(p => far(p, b) < farthest), chosen = inReach.length > 0 && adventure.random() * strays < ++fight.strayed ? inReach[Math.floor(adventure.random() * inReach.length)] : undefined;
      if (chosen) fight.strayed = 0;
      for (let i = 0; i < balls; i++) {
        // Those that leave together go to different sides.
        const way = (adventure.random() + i / balls) * Math.PI * 2, away = nearest + (farthest - nearest) * Math.sqrt(adventure.random());
        const drop = { ...(chosen && i === 0 ? ahead(adventure, chosen, fight.stood.get(chosen.id), falls / every) : { x: b.x + Math.sin(way) * away, z: b.z + Math.cos(way) * away }), left: steps(falls) };
        fight.drops.push(drop);
        tell(adventure, { t: 'drop', x: round(drop.x), z: round(drop.z) });
      }
      fight.stood = new Map(people.map(p => [p.id, { x: p.x, z: p.z }]));
    }
    if (now >= starts + pours + ends) { b.rainAt = steps(TOAD.rain.again / paceOf(adventure)); done(); }
    return;
  }

  if (b.act === 'lob') {
    const { throws, falls, again, ends } = LOB;
    if (b.age === 1) b.lob = lobAt(adventure, near);
    if (now >= throws + falls + again && b.throws > 0 && near.length) { b.throws--; b.age = 0; return; }
    if (now >= throws + falls + ends) done();
    return;
  }
  if (b.act === 'great') {
    const { starts, lands, ends, radius, damage, spits } = GREAT, on = near.filter(p => far(p, b) < TOAD.rain.farthest);
    if (now < lands - 0.8 && now > starts && b.age % steps(spits) === 0 && on.length) {
      const p = on[Math.floor(adventure.random() * on.length)]!, spot = ahead(adventure, p, fight.stood.get(p.id), 1);
      fight.drops.push({ ...spot, left: steps(TOAD.rain.falls) }); tell(adventure, { t: 'drop', x: round(spot.x), z: round(spot.z) });
    }
    if (b.age % steps(0.2) === 0) fight.stood = new Map(people.map(p => [p.id, { x: p.x, z: p.z }]));
    if (b.age === steps(lands)) {
      tell(adventure, { t: 'land', act: ACTS.indexOf('great'), x: round(b.x), z: round(b.z) });
      for (const p of people) if (far(p, b) < radius) hurt(adventure, p, damage * deadly(b), b, 2.4, false);
    }
    if (now >= lands + ends) done(chasesIn(b) ? undefined : TOAD.rest.most);
    return;
  }
  if (b.act === 'hunt') {
    const { aims, locks, speed, long, wide, damage } = HUNT;
    if (now <= aims) {
      if (target && now <= aims - locks) face(b, wayTo(b, target), 0.3);
      b.aim = { x: b.x + Math.sin(b.facing) * long, z: b.z + Math.cos(b.facing) * long };
      return;
    }
    const was = { x: b.x, z: b.z };
    go(adventure, b, b.facing, speed);
    const hit = people.filter(p => !p.dodge && far(p, b) < wide + 0.4 && Math.abs(turnTo(b.facing, wayTo(was, p))) < 1.4).sort((p, q) => far(p, was) - far(q, was))[0];
    if (hit) hurt(adventure, hit, damage * deadly(b), was, 1.8);
    // Whoever it ran into stopped it, and it swings right away. Otherwise it runs on to the end of its lane.
    if (hit) { b.target = hit.id; done(); if (!chasesIn(b)) b.rest = Math.max(b.rest, steps(0.6)); return; }
    if (now >= aims + long / speed || far(was, b) < 0.02) done();
    return;
  }

  const move = TOAD[b.act];
  if (b.act === 'fire' && target && !b.had.size) dealOut(adventure, b, near, target);
  if (now <= move.aims && target) {
    face(b, wayTo(b, target), 0.2);
    if (b.act === 'fire' && far(b, target) < TOAD.casts.clear) go(adventure, b, wayTo(target, b), TOAD.casts.speed);
    if (b.act === 'fire' && !b.stopped) {
      const way = wayTo(b, target), d = fireAt(b, target), feet = { x: b.x + Math.sin(way) * d, z: b.z + Math.cos(way) * d };
      b.aim = b.after === target.id ? follow(b.aim, feet) : feet; b.after = target.id;
      if (b.at !== null) b.stopped = stops(b, far(b, b.aim));
    }
    if (b.act === 'fire' && b.each.length) b.balls = ballsOf(adventure, b);
    if (b.act === 'smash') { const d = Math.min(Math.max(far(b, target), 1.25), TOAD.smash.ahead + 0.5); b.aim = { x: b.x + Math.sin(b.facing) * d, z: b.z + Math.cos(b.facing) * d }; }
  }
  if (b.age === steps(move.lands)) {
    if (b.act === 'slash') sweep(adventure, b, people, move.damage);
    else if (b.act === 'fire') {
      for (const { way, away } of b.balls.length ? b.balls : ballsOf(adventure, b)) {
        const on = (d: number) => ({ x: b.x + Math.sin(way) * d, z: b.z + Math.cos(way) * d });
        // Tree trunks, large rocks and walls stop it.
        let end: number = START;
        while (end < away && !adventure.land.stopsShot(on(end + 0.2).x, on(end + 0.2).z, 0.12)) end += 0.2;
        const ball = { id: fight.nextBall++, ...on(START), way, left: end - START }, to = on(end);
        fight.balls.push(ball);
        tell(adventure, { t: 'ball', id: ball.id, x: round(ball.x), z: round(ball.z), way: round(way), to: [round(to.x), round(to.z)] });
      }
    } else {
      tell(adventure, { t: 'land', act: ACTS.indexOf(b.act), x: round(b.aim.x), z: round(b.aim.z) });
      const under = people.filter(p => far(p, b.aim) < TOAD.smash.radius + EDGE);
      for (const p of under) hurt(adventure, p, move.damage * deadly(b), b, 1.4);
      if (!isDizzy(b)) fight.shocks.push({ ...b.aim, radius: TOAD.smash.radius, spares: new Set(under.filter(p => !p.dodge).map(p => p.id)) });
    }
  }
  // Once more, and it has seen where they went meanwhile.
  if (b.act === 'fire' && b.throws > 0 && target && b.stagger < fullStagger(b) && b.age === steps(move.lands + TOAD.volley.follows)) {
    b.throws--;
    const next = SPLIT.on && adventure.gear ? [...others(adventure, b, near, target), target].sort((p, q) => (b.had.get(p.id) ?? 0) - (b.had.get(q.id) ?? 0))[0]! : target, anew = next !== target;
    b.after = null;
    if (anew) { b.at = next.id; b.aim = { x: next.x, z: next.z }; }
    dealOut(adventure, b, near, next);
    b.age = steps(anew ? SPLIT.anew : TOAD.volley.anew);
    return;
  }
  if (now >= move.lasts) done();
}

function fly(adventure: Adventure, fight: Fight) {
  const most = (TOAD.fire.speed * STEP_MS) / 1000, people = [...adventure.players.values()];
  fight.balls = fight.balls.filter(ball => {
    const long = Math.min(most, ball.left);
    ball.x += Math.sin(ball.way) * long; ball.z += Math.cos(ball.way) * long; ball.left -= long;
    // It is fast, so it hits whoever was in its way since the last step. It flies on past someone who dashes.
    const gap = (p: Player) => { const back = Math.max(0, Math.min(long, (ball.x - p.x) * Math.sin(ball.way) + (ball.z - p.z) * Math.cos(ball.way))); return Math.hypot(ball.x - Math.sin(ball.way) * back - p.x, ball.z - Math.cos(ball.way) * back - p.z); };
    const hit = people.filter(p => !p.dodge && gap(p) < TOAD.fire.radius).sort((p, q) => gap(p) - gap(q))[0];
    if (!hit && ball.left > 0.001) return true;
    tell(adventure, { t: 'burst', id: ball.id, x: round(ball.x), z: round(ball.z), hit: hit?.id ?? 0 });
    fight.burns.push({ id: ball.id, x: ball.x, z: ball.z, left: steps(TOAD.burn.lasts), radius: TOAD.burn.radius });
    // A direct hit throws you clear of the fire it leaves.
    if (hit) hurt(adventure, hit, TOAD.fire.damage, { x: ball.x - Math.sin(ball.way), z: ball.z - Math.cos(ball.way) }, 1.6);
    for (const p of people) if (p !== hit && far(p, ball) < TOAD.fire.blast) hurt(adventure, p, TOAD.fire.near, ball, 0.8);
    return false;
  });
}

function fall(adventure: Adventure, fight: Fight) {
  fight.drops = fight.drops.filter(d => {
    if (--d.left > 0) return true;
    for (const p of adventure.players.values()) if (far(p, d) < (d.big ? LOB.radius : TOAD.rain.radius)) hurt(adventure, p, d.big ? LOB.damage * deadly(fight.boss) : TOAD.rain.damage, d, 0.4, false);
    fight.burns.push({ id: 0, x: d.x, z: d.z, left: steps(d.big ? LOB.burns : TOAD.rain.burns), radius: (d.big ? LOB.radius : TOAD.rain.radius) * 0.8 });
    return false;
  });
}

function roll(adventure: Adventure, fight: Fight) {
  const most = (TOAD.shock.speed * STEP_MS) / 1000;
  fight.shocks = fight.shocks.filter(s => {
    const from = s.radius;
    s.radius = Math.min(TOAD.shock.reach, from + most);
    // Whoever just walked toward it can't slip through between two steps.
    for (const p of adventure.players.values()) if (!s.spares.has(p.id) && far(p, s) >= from - 0.25 && far(p, s) < s.radius + EDGE) hurt(adventure, p, TOAD.shock.damage, s, 0.7);
    return s.radius < TOAD.shock.reach;
  });
}

function burn(adventure: Adventure, fight: Fight) {
  fight.burns = fight.burns.filter(b => --b.left > 0);
  for (const p of adventure.players.values()) {
    const fire = fight.burns.find(b => far(p, b) < b.radius);
    if (fire && adventure.now >= (hurtAt.get(p) ?? 0) + TOAD.burn.every * 1000) hurt(adventure, p, TOAD.burn.damage, fire, 0, false);
  }
}

/** Fills this part of its stun bar, whatever its size. */
function shakeToad(adventure: Adventure, part: number) {
  const b = fightOf(adventure).boss;
  if (!b || !isFighting(b.act) || b.act === 'dizzy') return;
  b.stagger = Math.min(fullStagger(b), b.stagger + fullStagger(b) * part); b.quiet = 0;
  reel(b);
  share(adventure, b);
}

/** Set for whoever fought it and lost the connection before their friends won, until they are back and have got their part. */
const missedNote = (key: string) => `toad:missed:${key}`;
/** Everyone who had a part in it gets their own prize, and once they have them all, gems. */
function reward(adventure: Adventure, p: Player) {
  // With gear also their first pendant, which spirit energy begins with. It comes up big by itself (ui/gift.ts), so the message leaves it out.
  const prize = prizeFor(adventure, p), { pendant, pick } = adventure.gear ? bringsFor(adventure, p, 'blue_pendant') : { pendant: null, pick: false }, again = adventure.gear && !prize && adventure.random() < RARE_ODDS.boss;
  adventure.give(p, { ...(prize ? { [prize]: 1 } : { glow_gem: TOAD.gems }), ...(pendant && { [pendant]: 1 }), ...(again && { [TROPHIES.wartlock]: 1 }), ...(adventure.gear && BOSS_SILK) });
  if (adventure.gear) adventure.news('bag', { got: 'violet_silk' }, p);
  if (again) adventure.news('bag', { got: TROPHIES.wartlock }, p);
  if (prize || pendant) adventure.news('gear', { found: pendant ?? prize! }, p);
  if (pick) letPick(adventure, p, 'blue_pendant');
  adventure.say(p, (!prize ? `You beat the Wartlock! It dropped ${TOAD.gems} × ${ITEMS.glow_gem.name}.` : prize !== 'fire_pendant' ? `You beat the Wartlock! ${aboutPart(adventure, p, 'Its', 'ember', 'fireball_patch')}` : 'You beat the Wartlock! It dropped a Fire Pendant, and now you can throw fireballs.') + (pick ? ` ${PICK_SAYS}` : ''));
  finish(adventure, p);
  gainXp(adventure, p, XP.boss, 'fight');
}

/** A blow lands on it. With gear, its armor takes nothing off what comes without a stagger, such as a burn. Returns false if it can't be hurt now. */
export function hitToad(adventure: Adventure, player: Player, damage: number, stagger: number, far = false): boolean {
  const fight = fightOf(adventure), b = fight.boss;
  if (!b || b.act === 'beaten') return false;
  if (isTucked(b.act) || b.act === 'rise') {
    if (b.act === 'shell' && !wakesFor(adventure, player)) { grumble(b); adventure.say(player, adventure.gear ? 'Only a Waking Coal wakes what’s in this shell.' : 'That does nothing to this shell. A sword might wake what’s inside.'); }
    else if (b.act !== 'rise' && wakesFor(adventure, player)) rise(adventure, b);
    tell(adventure, { t: 'hit', x: round(b.x), z: round(b.z), by: player.id, big: false, blocked: true, ...(far && { far }) });
    share(adventure, b);
    return true;
  }
  const stunned = b.act === 'dizzy', small = adventure.gear && stagger === 0, stopped = small ? 0 : Math.min(damage, stunned ? TOAD.stunnedArmor : TOAD.armor + (isGroup(b) ? damage * GUARD.stops : 0));
  const lost = adventure.gear && stunned ? damage * TOAD.gear.stunned : damage - stopped;
  b.health = Math.max(0, round(b.health - lost));
  if (adventure.gear) resent(adventure, player, TOAD_ID, lost, far);
  if (!stunned) b.stagger = Math.min(fullStagger(b), b.stagger + stagger);
  b.hitBy.add(player.id); b.quiet = 0; b.angry = true;
  tell(adventure, { t: 'hit', x: round(b.x), z: round(b.z), by: player.id, big: stunned, blocked: stopped * 2 >= damage, did: round(lost), from: sourceOr(far && !stagger ? 'patch' : 'ability'), ...(far && { far }), ...(far && !stagger && { extra: true }) });
  if (b.act === 'great' && b.health > 0 && seconds(b.age) < GREAT.lands && (b.fire -= lost) <= 0) {
    // It goes out, and the Wartlock falls over.
    b.stagger = fullStagger(b); begin(b, 'dizzy');
    tell(adventure, { t: 'quenched', x: round(b.x), z: round(b.z) });
  }
  if (b.health === 0) {
    begin(b, 'beaten');
    // With gear also whoever only healed or guarded the others, as with every other boss. Not someone new who walks past.
    if (adventure.gear) for (const p of adventure.players.values()) if (Math.hypot(p.x - b.x, p.z - b.z) < TOAD.shares && !isOnOwn(adventure, p)) b.hitBy.add(p.id);
    fight.balls = []; fight.burns = []; fight.drops = []; fight.shocks = [];
    tell(adventure, { t: 'out' });
    if (b.home) adventure.remember(BACK, adventure.now + TOAD.home.returns * 60_000);
    tell(adventure, { t: 'beaten', x: round(b.x), z: round(b.z), by: [...b.hitBy] });
    if (adventure.gear) findPage(adventure, 'wartlock', ...[...adventure.players.values()].filter(p => b.hitBy.has(p.id)));
    for (const key of leavers.get(b) ?? []) adventure.remember(missedNote(key), true);
    for (const p of adventure.players.values()) if (b.hitBy.has(p.id)) reward(adventure, p);
  } else if (!stunned) reel(b);
  share(adventure, b);
  return true;
}

/** For trying what it only does when it is hurt: it has half of its health left. */
export const halveToad = (adventure: Adventure) => { const b = fightOf(adventure).boss; if (b) b.health = Math.floor(fullHealth(b) / 2); };

/** For a stage of the game that begins with its end: it stands there stunned, and one more blow beats it. Returns false once it has fallen, or if it isn't there. */
export function nearlyBeaten(adventure: Adventure, player: Player): boolean {
  const b = fightOf(adventure).boss;
  if (!b || b.act === 'beaten') return false;
  begin(b, 'dizzy'); b.health = 1; b.angry = true; b.bored = 0; b.facing = wayTo(b, player);
  return true;
}

/** Who hit it and then left, by their key. Whoever loses the connection comes back with a new id, and should still get their prize. */
const leavers = new WeakMap<Boss, Set<string>>();

HEALED.push((adventure, { player, friend, much }) => {
  const b = fightOf(adventure).boss;
  if (b && player !== friend && isFighting(b.act)) b.healed.set(player.id, (b.healed.get(player.id) ?? 0) + much);
});

export const toad: Feature = {
  left(adventure, player) {
    const { boss } = fightOf(adventure);
    if (!boss?.hitBy.has(player.id) || boss.act === 'beaten') return;
    if (!leavers.has(boss)) leavers.set(boss, new Set());
    leavers.get(boss)!.add(adventure.key(player));
  },
  joined(adventure, player) {
    const { boss, burns } = fightOf(adventure);
    if (boss && leavers.get(boss)?.delete(adventure.key(player)) && boss.act !== 'beaten') boss.hitBy.add(player.id);
    if (adventure.recall(missedNote(adventure.key(player)))) { adventure.remember(missedNote(adventure.key(player)), null); reward(adventure, player); }
    if (boss) share(adventure, boss, player);
    // The small fires of the rain are out before anyone has arrived.
    for (const b of burns) if (b.id) tell(adventure, { t: 'burn', id: b.id, x: round(b.x), z: round(b.z), left: round(seconds(b.left)) }, player);
  },
  step(adventure) {
    const fight = fightOf(adventure), b = fight.boss;
    if (b?.act === 'dizzy' && fight.drops.length) { fight.drops = []; tell(adventure, { t: 'calm' }); }
    if (fight.burns.length) burn(adventure, fight);
    if (fight.balls.length) fly(adventure, fight);
    if (fight.drops.length) fall(adventure, fight);
    if (fight.shocks.length) roll(adventure, fight);
    if (!b) { settle(adventure); return; }
    b.age++; b.step++; b.rainAt--; b.greatAt--; b.dashAt--; b.grumbleAt--; b.quiet++;
    if (b.act !== 'dizzy' && b.quiet > steps(TOAD.calms.waits)) b.stagger = Math.max(0, b.stagger - fullStagger(b) / steps(TOAD.calms.lasts));
    const before = b.act;
    if (b.act !== 'beaten' && !isTucked(b.act)) fit(adventure, b);
    act(adventure, fight, b);
    if (fight.boss) lob(adventure, fight, b);
    if (!fight.boss) return;
    // Nobody can stand inside it, and when it comes at someone it shoves them along.
    adventure.land.setBodies('toad', bodiesOf({ x: round(b.x), z: round(b.z), act: b.act }));
    adventure.keepAllOut();
    if (b.act !== before || b.step % (b.act === 'shell' || (b.act === 'wait' && b.bored > 0) ? 20 : 2) === 0) share(adventure, b);
  },
};
