// How someone stands with the Wooden Bow: side on, the string drawn back, and the kick when it is let go. combat.ts uses it for the body and bow.ts for the string.
import { moveIn, type WeaponName } from '../../../rules/features/combat';
import { clamp } from '../../../rules/numbers';
import type { Blade, More } from '../../game';
import { tuned } from '../../tune';
import { STRING } from '../people';
import type { Stance } from './combat';

type Bow = 'willow_bow' | 'ramhorn_bow' | 'emberwood_greatbow';
const bowOf = (weapon: WeaponName): Bow => (weapon === 'ramhorn_bow' || weapon === 'emberwood_greatbow' ? weapon : 'willow_bow');
/** The bow is turned with its string toward whoever holds it. */
const HALF = Math.PI / 2;
/** How far the body is turned away from the target: less while they wait and as they reach for a long draw, all the way side on at full draw, as archers are, and nearly as far between two shots: turning back and forth for each quick shot looks like jitter, and throws the scarf about. It turns with the draw and at no other time, so letting go doesn't move it. */
const TURNED = { ready: 0.85, reach: 0.75, full: 1.4, on: 1.18 } as const, FULL_SIDE = 1.35;
const stands = (twist: number, arched = 0): Stance => [twist, 0, 0.9, 0.9, 0, 0, 0.6, -0.1, arched];
/** How much higher the arm with the bow points than the arrow, in radians. The hand on the string goes up with it. The Birch Bow is longer, and its lower end would be in the ground. */
const RAISED = { willow_bow: 0.44, ramhorn_bow: 0.5, emberwood_greatbow: 0.5 } as const;
/** Aimed at the sky, the string would go through the face and the coat, so they hold the bow a little further from both. */
const SKYWARD = { beside: 4.6, raised: 0.39 } as const;
/** The arm that holds the bow, on a body that is turned by `twist`: the grip stays on the line past the chest to the target, or it would swing to the side as the body turns. */
export function holding(weapon: WeaponName, twist: number, elev: number, far: number): Blade {
  const at = (turn: number) => [-6.2 * Math.cos(turn) + 2 * Math.sin(turn), 6.2 * Math.sin(turn) + 2 * Math.cos(turn)] as const, long = 9.1 * far, up = clamp((elev - 0.2) / 0.4);
  const [sx, sz] = at(FULL_SIDE), [x, z] = at(twist), dx = sx + Math.sin(0.72) * long + mix(feelOf(weapon).draw.beside, SKYWARD.beside, up) - x, dz = sz + Math.cos(0.72) * long - z;
  const yaw = Math.atan2(dx, dz);
  return { yaw, elev, hands: { yaw, elev: elev + mix(RAISED[bowOf(weapon)], SKYWARD.raised, up) }, wrist: HALF, roll: -HALF, far: Math.hypot(dx, dz) / 9.1, straight: 1, fingers: 1 };
}
/** Between two shots the bow stays pointed at the target, a little lower, and the hand is on the string. When they stop shooting it goes on the back: there is no other way of holding it. */
export const BOW_READY = stands(TURNED.ready);
/** The Birch Bow is longer and held higher, or its lower end would be in the ground. */
export const bowReady = (weapon: WeaponName): Blade => ({ ...holding(weapon, TURNED.ready, weapon === 'willow_bow' ? -0.04 : 0.18, 1.02), elbow: [0, 0.35] });
/** Each move drawn all the way: how high the arm with the bow is, and how far out it pushes. */
const DRAWN = [[0.03, 1.34], [0, 1.34], [0.05, 1.42], [0.03, 1.36], [0.01, 1.36], [0.04, 1.38]] as const;
/** The Birch Bow's right click goes up into the sky. */
const UP = [0.71, 1.4] as const;
export const drawnAt = (weapon: WeaponName, move: number) => (weapon === 'ramhorn_bow' && move === 3 ? UP : DRAWN[move] ?? DRAWN[0]);
/** Whether they draw for long: the last shot of a combo, and the Birch Bow's rain. */
const isLong = (weapon: WeaponName, move: number) => move === 2 || weapon === 'emberwood_greatbow' || (weapon === 'ramhorn_bow' && move > 2);
/** What a shot feels like. beside: how much further from the chest the arrow is than the arm alone would have it. Close to 0 the hand on the string comes to the cheek, and below it the string goes through the coat. Each bow has numbers of its own, and ?test=feel has a slider for each. */
const feels = (item: Bow, { over, beside, pull = 1.6, tremble = 0.005, ...own }: { pop: number; settle: number; over: number; beside: number; /** How far the string goes back, and how much the bow trembles while it is held there. */ pull?: number; tremble?: number; /** A heavy bow goes on shaking in the hand after the shot, and its string hums. */ shake: number; hum: number }) => ({
  draw: tuned(item, 'Drawing', { beside, over, turn: 1, lead: 0.16, high: 1.12, pull, creep: 0.3, tremble, stretch: 1, head: 1 }, { beside: ['Bow arm (left: closer to the chest)', -2, 10], over: ['Bow turned (left: counterclockwise from the front)', -0.6, 0.6], stretch: ['Chest opens', 0, 2], head: ['Head moves along', 0, 2], turn: ['How much the body turns', 0, 1.6], lead: ['Elbow goes ahead of the hand', 0, 0.4], high: ['How high the elbow is', 0, 1.6], pull: ['How far the string goes back', 0.4, 2.2], creep: ['Goes on straining when held', 0, 0.6], tremble: ['Trembles when held', 0, 0.05] }),
  release: tuned(item, 'Letting go', { ...own, tilt: 0.28, bob: 0.03, hand: 0.2, snap: 0.6, long: 1.4 }, {
    hand: ['Hand shoots back', 0, 0.8], snap: ['String and bow spring through', 0, 1.5], pop: ['Bow kicks forward', 0, 1], tilt: ['Bow tips forward', 0, 1.2], bob: ['Body bobs forward', 0, 0.3], settle: ['How long it settles, ms', 20, 250], long: ['How much stronger the last shot is', 1, 3], shake: ['Bow shakes in the hand', 0, 0.4], hum: ['String goes on humming', 0, 1.5] }),
});
/** How it comes off the back and goes there again. All in milliseconds. The first shot leaves as soon as any other, so it has to be out by then. */
const slung = (item: Bow) => tuned(item, 'On the back', { out: 70, stays: 1750, away: 460 }, { out: ['Time to bring it to the front, ms', 30, 90], stays: ['How long it stays ready after a shot, ms', 200, 5000], away: ['Time to put it on the back, ms', 100, 1200] });
const SLUNG = { willow_bow: slung('willow_bow'), ramhorn_bow: slung('ramhorn_bow'), emberwood_greatbow: slung('emberwood_greatbow') };
export const slungOf = (weapon: WeaponName) => (weapon === 'emberwood_crossbow' || !Object.hasOwn(SLUNG, weapon) ? null : SLUNG[bowOf(weapon)]);
const FEELS = { willow_bow: feels('willow_bow', { pop: 0.2, settle: 75, over: -0.08, beside: 0.6, shake: 0, hum: 0 }), ramhorn_bow: feels('ramhorn_bow', { pop: 0.22, settle: 85, over: -0.11, beside: 0.7, shake: 0, hum: 0 }), emberwood_greatbow: feels('emberwood_greatbow', { pop: 0.32, settle: 110, over: -0.11, beside: 0.7, shake: 0.14, hum: 0.6, pull: 1.72, tremble: 0.011 }) };
const feelOf = (weapon: WeaponName) => FEELS[bowOf(weapon)];
/** How far a bow is turned around the line of the arrow, in radians. At 0 it stands upright. */
export const leansOf = (weapon: WeaponName) => feelOf(weapon).draw.over;
/** A kick that is there within two pictures and goes back to rest without swinging past it, or the whole archer seems to wobble. ms: since it began. */
const spring = (ms: number, settle: number) => 1.5 * (1 - Math.exp(-ms / 18)) * Math.exp(-ms / settle);
/** How wood and string go on shaking: fast, and soon quiet. Only the bow and its string do, as a body that goes back and forth looks like jiggling. quick: how long one beat takes, in milliseconds. */
const quiver = (ms: number, quick: number, settle: number) => Math.sin(ms / quick * Math.PI * 2) * Math.exp(-ms / settle);
/** Everything about a draw sets off softly and arrives softly. */
const smooth = (t: number) => t * t * (3 - 2 * t), mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** From one stance to another. Not all of them say how far the body bends, and then it is straight. */
export const each = (a: Stance, b: Stance, t: number) => { const out: number[] = []; for (let i = 0, count = Math.max(a.length, b.length); i < count; i++) out.push(mix(a[i] ?? 0, b[i] ?? 0, t)); return out as unknown as Stance; };
const blend = (a: Blade, b: Blade, t: number): Blade => ({ hands: { yaw: mix(a.hands?.yaw ?? a.yaw, b.hands?.yaw ?? b.yaw, t), elev: mix(a.hands?.elev ?? a.elev, b.hands?.elev ?? b.elev, t) }, yaw: mix(a.yaw, b.yaw, t), elev: mix(a.elev, b.elev, t), wrist: mix(a.wrist, b.wrist, t), roll: mix(a.roll, b.roll, t), far: mix(a.far, b.far, t), loose: mix(a.loose ?? 0, b.loose ?? 0, t), straight: mix(a.straight ?? 0, b.straight ?? 0, t), pull: mix(a.pull ?? 0, b.pull ?? 0, t), elbow: [mix(a.elbow?.[0] ?? 0, b.elbow?.[0] ?? 0, t), mix(a.elbow?.[1] ?? 0.35, b.elbow?.[1] ?? 0.35, t), mix(a.elbow?.[2] ?? 0, b.elbow?.[2] ?? 0, t)], fingers: mix(a.fingers ?? 0, b.fingers ?? 0, t) });

/** The body and the head around a shot, on top of the stance. The feet stay where they are. */
export const still: More = { side: 0, x: 0, z: 0, give: 0, head: [0, 0, 0], free: { yaw: 0, elev: 0, far: 1, much: 0 }, feet: [[0, 0, 0, 0], [0, 0, 0, 0]] };
const between = (a: More | null, b: More, t: number): More => (!a || t >= 1 ? b : { ...b, side: mix(a.side, b.side, t), x: mix(a.x, b.x, t), z: mix(a.z, b.z, t), open: mix(a.open ?? 0, b.open ?? 0, t), give: mix(a.give, b.give, t), head: [0, 1, 2].map(i => mix(a.head[i]!, b.head[i]!, t)) as unknown as More['head'] });
const hump = (t: number) => Math.sin(Math.PI * clamp(t)) ** 2;
/** They gather themselves with the chest closed, and open it as the string comes back: the shoulders go apart, one toward the target and one away from it, and go on doing so while they hold it. The head goes along with the shoulders first, then finds the target and lays its cheek on the string.
 * gathers: 0 to 1 and back. t: how far it is drawn, and much: how long it is held, both from 0 to 1. follows: how far the head goes along with the body. */
function grown(gathers: number, t: number, much: number, follows: number, { stretch, head }: { stretch: number; head: number }): More {
  return { ...still, open: (-0.45 * gathers + 0.85 * t + 0.35 * much) * stretch, z: (0.7 * gathers - 0.9 * t - 0.3 * much) * stretch, give: (0.05 * gathers - 0.02 * t) * stretch, head: [0.45 * follows * head, (0.2 * gathers + 0.08 * t) * head, (0.2 * t + 0.06 * much) * head] };
}
/** All of that lets go: the chest opens a last bit as the hand flies back, and closes halfway for the next shot. The head stays on the target and only comes off the string, in one go: anything that swings back and forth here looks like jiggling, because the hood is soft. since: ms since then, left: until the next shot can begin. */
function sprung(full: More, since: number, left: number, hard: number, { stretch }: { stretch: number }): More {
  const k = 1 - 0.65 * smooth(clamp(since / (left * 0.85)));
  return { ...still, open: full.open! * k + 0.35 * hump(since / Math.min(300, left * 0.8)) * hard * stretch, z: full.z * k, give: full.give * k, head: [0, full.head[1] * k, full.head[2] * k] };
}
/** How far the chest arches at full draw, in radians, and the elbow goes around behind the back, as the shoulder blades pull together. */
const ARCH = 0.2, BEHIND = 0.5;
export const looseAt = (weapon: WeaponName, move: number) => moveIn(weapon, move).contact;
/** When the string is all the way back, as a part of the time until it is let go. From then on they hold it there at full stretch: also a quick shot stays back for a moment that people see, about 75 ms. Tobias asked for that. long: the last shot of a combo, which reaches forward for it first. */
const BACK = { quick: 0.42, reaches: 0.16, long: 0.5 } as const;
/** How much they strain, from 0 to 1. Only the last shot of a combo takes that long, and all of it is there once the string is back. */
const strained = (goes: number, ms: number) => (goes > 300 ? smooth(clamp((ms / goes - 0.3) / (BACK.long + 0.04 - 0.3))) : 0);
/** Between two shots the hand has the string back this far already, so that a quick shot has time to draw it all the way. */
const HALFWAY = 0.35, RETURNS = 0.82;
/** How far the string is back, from 0 to 1, and a little further when it is held. A quick shot goes as far as that at once. The bow bends as far. Below 0 both spring through. from: how far it was back before. */
export function pullOf(weapon: WeaponName, move: number, ms: number, from = 0): number {
  const goes = looseAt(weapon, move), { draw, release } = feelOf(weapon);
  if (ms < goes) return goes > 300 ? mix(from, draw.pull, smooth(clamp((ms / goes - 0.08) / (BACK.long - 0.08)))) + draw.creep * strained(goes, ms) : mix(from, draw.pull + draw.creep, smooth(clamp(ms / (goes * BACK.quick))));
  const since = ms - goes, left = moveIn(weapon, move).time - goes;
  return -release.snap * Math.exp(-since / 45) * Math.cos(since / 30) + release.hum * quiver(since, 46, 130) + HALFWAY * smooth(clamp((since / left - RETURNS) / (1 - RETURNS)));
}
/** Where the hand is after it let go, in tiles behind, above and beside the grip. It shoots on straight back past the cheek, comes to rest behind the neck, where the hood hides it from in front, and goes over the shoulder to the string again with the next arrow. */
function flung(since: number, left: number, from: number, far: number): readonly [number, number, number] {
  const gone = 1 - Math.exp(-(since + 5) / 26), waits = Math.min(200, left * 0.34), k = smooth(clamp((since - waits) / Math.max(60, left * RETURNS - waits)));
  const behind = from + far * gone * (1 - 0.3 * smooth(clamp((since - 45) / 170)));
  return [mix(behind, STRING.back + STRING.pull * HALFWAY * smooth(clamp((since / left - RETURNS) / (1 - RETURNS))), k), -0.07 * gone * (1 - k) + 0.16 * Math.sin(Math.PI * k), -0.1 * gone * (1 - k)];
}
export function drawing(weapon: WeaponName, move: number, ms: number, from: Stance, fromBlade: Blade, fromMore: More | null = null): { stance: Stance; blade: Blade; more: More } {
  const goes = looseAt(weapon, move), { time } = moveIn(weapon, move), { draw, release } = feelOf(weapon), pull = pullOf(weapon, move, ms, fromBlade.pull ?? 0), [elev, far] = drawnAt(weapon, move), last = isLong(weapon, move), much = last ? 1 : 0.9;
  const turned = (t: number) => mix(TURNED.on, t, draw.turn), full = turned(TURNED.full + (last ? 0.1 : 0));
  if (ms < goes) {
    // The elbow and the shoulders set off first and take the hand and the string along. Before a long draw they reach forward for it.
    // Someone who held the string back already goes straight on from there.
    const already = smooth(clamp(((fromBlade.pull ?? 0) - 0.5) / 0.4)), strain = Math.max(strained(goes, ms), already), long = goes > 300, reaches = long && already < 0.5 ? BACK.reaches : 0, all = long ? BACK.long : BACK.quick, t = smooth(clamp((ms / goes - reaches * 0.8) / (all - reaches * 0.8))), k = reaches ? smooth(clamp(ms / goes / reaches)) : 1;
    const start = mix(from[0], reaches ? Math.min(from[0], turned(TURNED.reach)) : from[0], k), twist = mix(start, full, t) + 0.06 * strain * draw.turn, up = smooth(clamp(ms / (goes * all)));
    const around = Math.max(t, already), stance = each(from, stands(twist, -ARCH * draw.stretch * much * (around + 0.4 * strain)), Math.max(up * 0.5, around)); stance[0] = twist;
    const blade = blend(fromBlade, holding(weapon, twist, elev, far), up), ahead = draw.lead * Math.sin(Math.PI * clamp(ms / goes / all * 1.1)) * (last ? 1.25 : 1) * (1 - already);
    const size = { stretch: draw.stretch * much, head: draw.head * much }, more = between(fromMore, grown(hump(ms / goes / (reaches ? BACK.long * 0.6 : 0.4)) * (1 - already), Math.max(t, already), strain, hump(ms / goes / all) * (1 - already), size), smooth(clamp(ms / (goes * all))));
    return { stance, more, blade: { ...blade, pull, fingers: Math.max(fromBlade.fingers ?? 0, smooth(clamp(ms / (goes * 0.3)))), elbow: [ahead, draw.high * mix(0.35, 1, Math.max(already, smooth(clamp(ms / (goes * all))))), BEHIND * draw.stretch * (around + 0.5 * strain)], elev: blade.elev + (weapon === 'emberwood_greatbow' ? 0.6 * Math.sin(ms / 9) + 0.4 * Math.sin(ms / 14.3) : Math.sin(ms / 20)) * draw.tremble * strain, glow: (weapon === 'emberwood_greatbow' ? 0.18 : 0.45) * strain } };
  }
  const since = ms - goes, hard = last ? release.long : 1, settle = release.settle * (last ? 1.3 : 1), kick = spring(since, settle) * hard;
  const back = smooth(clamp((since - 120) / Math.max(120, time - goes - 130))), twist = mix(full + 0.06 * strained(goes, goes) * draw.turn, turned(TURNED.on), back), stance = stands(twist, -ARCH * draw.stretch * much * mix(last ? 1.4 : 1, 0, back)), blade = holding(weapon, twist, elev - 0.04 * back, far - 0.05 * back);
  // All of the force is in what they hold: the bow jumps on toward the target and the hand flies the other way. The body only bobs after the arrow.
  stance[1] += release.bob * hard * Math.sin(Math.min(Math.PI, since / 45));
  const held = STRING.back + STRING.pull * (draw.pull + draw.creep);
  // The bow tips forward under the hand, which goes on straight back all the same.
  const [behind, above, beside] = flung(since, time - goes, held, release.hand * hard), tips = release.tilt * kick, hand = [behind * Math.cos(tips) + above * Math.sin(tips), above * Math.cos(tips) - behind * Math.sin(tips), beside] as const;
  const size = { stretch: draw.stretch * much, head: draw.head * much }, more = sprung(grown(0, 1, strained(goes, goes), 0, size), since, time - goes, last ? 1.3 : 0.9, size);
  const shakes = release.shake * (move === 2 ? 1.25 : 1) * quiver(since, 54, 120);
  return { stance, more, blade: { ...blade, pull, fingers: 1, hand, elbow: [0, mix(draw.high, 0.35, back), BEHIND * draw.stretch * mix(last ? 1.5 : 1, 0, back)], kicks: tips + shakes, wrist: blade.wrist - tips - shakes, roll: blade.roll + shakes * 0.6, far: blade.far + release.pop * kick, glow: 0.8 * Math.exp(-since / 60) * (last ? 1 : 0.35) } };
}

