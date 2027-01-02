// Something that somebody has sent out ahead, and can dash to by pressing the same button again. Now it is the ghost of the Nightglass Shield (nightglass-shield.ts). Whatever else works like this only needs its own numbers and drawing.
// Both sides work out from the same few numbers where it is, so its flight is sent once. The browser (client/sent.ts) sends the steps of the dash, and `again` in its Ability (abilities.ts) lets it happen here.
import type { Adventure } from '../adventure';
import type { ItemId } from '../items';
import { far as gap } from '../numbers';
import type { Player } from '../world';
import { flurry, isDown, keepSafe, moveIn, weaponOf, type WeaponName } from './combat';
import { wornBy } from './gear';
import { throwsTo } from './shield-throw';
import { lungeSteps } from './spear';
import { STEP_MS } from '../config';

export interface Spot { x: number; z: number }
/** Distances in tiles, times in milliseconds. far: how far it gets at most. near: and at least. fast: tiles a second. stays: how long it waits at its end before it is gone. safe: for how long nothing hurts whoever dashes to it. */
export interface Sending { readonly near: number; readonly far: number; readonly fast: number; readonly stays: number; readonly safe: number; /** It only goes where its owner could walk straight to, because they may find themselves there. */ readonly walks?: true; /** It goes through trees and other small scenery, and so does whoever dashes to it. */ readonly through?: true; /** How fast they dash, in tiles a second, if not as fast as the spear. */ readonly dash?: number }
/** off: when it left. far: how far it goes this time. */
export interface Sent { readonly item: ItemId; readonly from: Spot; readonly dir: number; readonly far: number; readonly off: number; readonly own: Sending; /** On which story it stands, for one that `walks`. */ readonly story?: number; /** How many more times its owner may switch places with it. */ readonly switches?: number }

/** How far somebody could walk straight this way, up to `most`. */
function walksTo(land: Ground, from: Spot & { story?: number }, dir: number, most: number): number {
  const on = land.on(from.story), goes = (to: number) => { const x = from.x + Math.sin(dir) * to, z = from.z + Math.cos(dir) * to; return on.canWalk(x, z) && !on.inCaveWall(x, z, from); }; let long = 0;
  while (long < most && goes(Math.min(most, long + 0.1))) long = Math.min(most, long + 0.1);
  return long;
}
type Ground = Parameters<typeof throwsTo>[0] & { on(story?: number): { canWalk(x: number, z: number): boolean; inCaveWall(x: number, z: number, by?: object): boolean; passesTo(from: Spot, dir: number, most: number): number } };

/** Its way from here to the spot that somebody points at, up to whatever solid stands in between. ahead: which way it goes if they stand on that spot. */
export function sentTo(land: Ground, item: ItemId, own: Sending, from: Spot & { story?: number }, to: Spot, off: number, ahead: number, bigger = 1): Sent {
  const dir = gap(from, to) < 0.3 ? ahead : Math.atan2(to.x - from.x, to.z - from.z), most = Math.max(own.near, Math.min(own.far * bigger, gap(from, to)));
  return { item, from: { x: from.x, z: from.z }, dir, far: own.through ? land.on(from.story).passesTo(from, dir, most) : (own.walks ? walksTo : throwsTo)(land, from, dir, most), off, own, ...(own.walks && { story: from.story ?? 0 }) };
}
/** It stands at this spot from now on, until the same moment as before, because its owner has switched places with it. until: but at least until then. */
export const switched = (sent: Sent, to: Spot & { story?: number }, until = 0): Sent => ({ ...sent, from: { x: to.x, z: to.z }, far: 0, off: Math.max(goneAt(sent), until) - sent.own.stays, story: to.story ?? 0, switches: (sent.switches ?? 0) - 1 });
/** Where whoever dashes to this spot comes to stand: beside a trunk and not in it. Something solid in between changes nothing here, it just stops them. */
export function landsAt(land: Ground, from: Spot & { story?: number }, to: Spot): Spot {
  const dir = Math.atan2(to.x - from.x, to.z - from.z), far = gap(from, to), long = land.on(from.story).passesTo(from, dir, far);
  return Math.abs(long - far) > NUDGED ? to : { x: from.x + Math.sin(dir) * long, z: from.z + Math.cos(dir) * long };
}
const NUDGED = 1.5;
/** How far it has come. */
export const cameBy = ({ far, off, own }: Sent, now: number) => Math.min(far, Math.max(0, now - off) / 1000 * own.fast);
export const whereIs = (sent: Sent, now: number): Spot => { const on = cameBy(sent, now); return { x: sent.from.x + Math.sin(sent.dir) * on, z: sent.from.z + Math.cos(sent.dir) * on }; };
export const isThere = (sent: Sent, now: number) => cameBy(sent, now) >= sent.far;
/** When it is gone by itself. */
export const goneAt = ({ far, off, own }: Sent) => off + far / own.fast * 1000 + own.stays;
/** For how many milliseconds a blow waits for the dash before it, so that it lands as that ends. */
export const holdsFor = (far: number, weapon: WeaponName, move: number, quick: number, speed?: number) => Math.max(0, lungeSteps(far, speed).length * STEP_MS - moveIn(weapon, move).contact / quick);

const out = new WeakMap<Adventure, Map<Player, Sent>>();
const outIn = (adventure: Adventure) => out.get(adventure) ?? out.set(adventure, new Map()).get(adventure)!;
export const sentBy = (adventure: Adventure, player: Player): Sent | undefined => outIn(adventure).get(player);
export const send = (adventure: Adventure, player: Player, sent: Sent) => { outIn(adventure).set(player, sent); };
export const callOff = (adventure: Adventure, player: Player): boolean => outIn(adventure).delete(player);

/** Their messages come unevenly, so it is still there for a moment, and may have come a little further on their screen: so many milliseconds of its flight, and so many tiles at least. */
const LATE = 350, OFF = { ms: 130, least: 2.5 };
/** Call in every step. Whoever falls or puts the weapon away loses it. Returns those whose time is over. */
export function fades(adventure: Adventure, item: ItemId): Player[] {
  const over = [...outIn(adventure)].filter(([player, sent]) => sent.item === item && (adventure.now > goneAt(sent) + LATE || isDown(adventure, player) || weaponOf(wornBy(adventure, player)) !== item)).map(([player]) => player);
  for (const player of over) callOff(adventure, player);
  return over;
}
/** They dash to where it is now, with this blow at the end, or these with `lasts` as in Fight.flurry, which also hits everyone on the way if it has `line` and `behind`. to: where their browser saw it. Returns false if it isn't out or isn't there. */
export function dashTo(adventure: Adventure, player: Player, to: Spot | null, weapon: WeaponName, move: number | readonly number[], power = 1, lasts: (move: number, next: number) => number = () => 0, /** Happens as each of them lands, instead of an ordinary blow. */ run?: (nth: number) => void): boolean {
  const sent = sentBy(adventure, player);
  if (!sent || !to || gap(whereIs(sent, adventure.now), to) > Math.max(OFF.least, sent.own.fast * OFF.ms / 1000)) return false;
  const far = Math.min(gap(player, to), sent.own.far * 2);
  if (!flurry(adventure, player, Math.atan2(to.x - player.x, to.z - player.z), typeof move === 'number' ? [move] : move, lasts, (move, quick) => holdsFor(far, weapon, move, quick, sent.own.dash), power, run)) return false;
  callOff(adventure, player);
  adventure.lunge(player, far + 1, 20, 0, sent.own.through); keepSafe(adventure, player, sent.own.safe);
  return true;
}
