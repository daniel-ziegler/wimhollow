// Every message between browser and server. A browser can send anything at all, so the server only accepts
// what parseClientMessage() lets through.
import { DASH, MAX_STEPS_PER_MESSAGE, PULL } from './config';
import { isFeatureName, type FeatureName } from './features';
import { isItemId, type ItemId, type Items, type RecipeId } from './items';
import type { Changes, Cleared, Move } from './land';
import type { LandName } from './lands';
import { cleanName } from './names';
import { isObjectKind, type ObjectKind, type PlacedObject } from './objects';
import type { Note } from './adventure';
import type { Thing } from './things';
import type { Refusal } from './world';

export type ClientMessage =
  /** at: where they were when the connection broke. Only counts right after the world itself restarted, see `welcome` in room.ts. */
  | { t: 'hello'; name: string; at?: { x: number; z: number } }
  /** seq is the number of the last step in moves. face: where the mouse makes them look, see `face` in World. Without it they look where they walk. */
  | { t: 'walk'; seq: number; moves: Move[]; face?: number }
  /** The mouse turned someone who stands still. */
  | { t: 'face'; face: number }
  | { t: 'place'; kind: ObjectKind; x: number; z: number }
  | { t: 'remove'; id: number }
  | { t: 'fell'; id: number }
  | { t: 'clear'; x: number; z: number }
  // The rest only work in worlds with the prototype's features.
  /** Use a thing you stand next to. */
  | { t: 'use'; id: number }
  /** Use an item from your bag on a spot nearby. way: how someone rotated it before, in eighths of a turn (`ROTATES` in features/placing.ts). */
  | { t: 'useItem'; item: ItemId; x: number; z: number; way?: number }
  /** One feature's own message. The feature checks what is in it. */
  | { t: 'ask'; feature: FeatureName; ask: Record<string, unknown> }
  | { t: 'here' }
  /** They are going to the main menu. The answer is `safe`, once all of theirs is saved. */
  /** back: only for a while, because this browser can't draw the world right now. */
  | { t: 'leave'; back?: true };

export interface PlayerInfo { id: number; name: string; look: number; x: number; z: number; facing: number; story?: number }

/** story: how many floors up they are, if they are. */
export type Moved = [id: number, x: number, z: number, facing: number, story?: number];

export type ServerMessage =
  | { t: 'welcome'; you: number; tick: number; players: PlayerInfo[]; objects: PlacedObject[]; wild?: Changes & { land: LandName }; adventure?: { things: Thing[]; bag: Items; recipes: RecipeId[] } }
  | { t: 'joined'; player: PlayerInfo }
  /** away: they are coming back, see `leave`. */
  | { t: 'left'; id: number; away?: true }
  /** moved: who moved since the last message. ack: the last of your own steps the server has taken. */
  | { t: 'tick'; tick: number; moved: Moved[]; ack?: number }
  | { t: 'placed'; object: PlacedObject }
  | { t: 'removed'; id: number }
  | { t: 'felled'; id: number }
  /** Trees that were felled and are back. */
  | { t: 'grown'; ids: number[] }
  | { t: 'cleared'; chunks: Cleared[] }
  | { t: 'refused'; why: Refusal }
  /** New, or changed. */
  | { t: 'thing'; thing: Thing }
  | { t: 'thingGone'; id: number }
  /** All of your own bag. */
  | { t: 'bag'; bag: Items }
  /** by: the friend whose find it was. Without it, it is this person's own. */
  | { t: 'learned'; recipe: RecipeId; by?: number }
  /** The answer to `leave`: everything is saved, and they aren't in the world any more. */
  | { t: 'safe' }
  | { t: 'say'; text: string }
  | { t: 'news'; feature: FeatureName; news: Note };

/** Why the server closed a connection. fresh: the world was reset, so come back in with a new page. gone: a friends' world that isn't there, or no longer. removed: this browser has no character there, or its host sent it away. Anything else means "try again". */
export const CLOSE = { elsewhere: 4001, idle: 4002, full: 4003, badMessage: 4004, fresh: 4005, gone: 4006, removed: 4007 } as const;

export const MAX_MESSAGE_LENGTH = 1024;

export { cleanName };
/** Two spellings with the same key are the same person. */
export const nameKey = (name: string) => name.toLowerCase();

const whole = (v: unknown): v is number => Number.isSafeInteger(v);
const spot = (v: unknown): v is number => typeof v === 'number' && Math.abs(v) < 1e5;
const angle = (v: unknown): v is number => typeof v === 'number' && Math.abs(v) <= 7;
const unit = (v: unknown): v is number => typeof v === 'number' && v >= -1 && v <= 1;

export function parseClientMessage(text: unknown): ClientMessage | null {
  if (typeof text !== 'string' || text.length > MAX_MESSAGE_LENGTH) return null;
  let m: Record<string, unknown>;
  try { m = JSON.parse(text); } catch { return null; }
  if (typeof m !== 'object' || m === null) return null;
  switch (m.t) {
    case 'hello': {
      const name = cleanName(m.name);
      if (!name) return null;
      const at = m.at as { x?: unknown; z?: unknown } | null | undefined;
      return at && spot(at.x) && spot(at.z) ? { t: 'hello', name, at: { x: at.x, z: at.z } } : { t: 'hello', name };
    }
    case 'walk': {
      if (!whole(m.seq) || m.seq < 0 || !Array.isArray(m.moves) || (m.face !== undefined && !angle(m.face))) return null;
      if (m.moves.length < 1 || m.moves.length > MAX_STEPS_PER_MESSAGE) return null;
      const moves: Move[] = [];
      for (const pair of m.moves) {
        if (typeof pair !== 'object' || pair === null || !unit(pair.dx) || !unit(pair.dz)) return null;
        const { dx, dz, dash, run, pull, through, to } = pair;
        if (dash !== undefined && !(whole(dash) && dash >= 1 && dash <= DASH.steps.length)) return null;
        if (run !== undefined && (dash !== undefined || (run !== 1 && run !== 2))) return null;
        if (pull !== undefined && !(Array.isArray(pull) && pull.length === 2 && pull.every(n => typeof n === 'number' && Number.isFinite(n)) && Math.hypot(pull[0], pull[1]) <= PULL.step)) return null;
        if (through !== undefined && (through !== true || pull === undefined)) return null;
        if (to !== undefined && !(Array.isArray(to) && to.length === 3 && spot(to[0]) && spot(to[1]) && whole(to[2]) && to[2] >= 0 && to[2] < 10)) return null;
        moves.push({ dx, dz, ...(to !== undefined && { to: [to[0], to[1], to[2]] as const }), ...(dash !== undefined && { dash }), ...(run !== undefined && { run: run as 1 | 2 }), ...(pull !== undefined && { pull: [pull[0], pull[1]] as const }), ...(through !== undefined && { through }) });
      }
      return { t: 'walk', seq: m.seq, moves, ...(m.face !== undefined && { face: m.face }) };
    }
    case 'face':
      return angle(m.face) ? { t: 'face', face: m.face } : null;
    case 'place':
      return isObjectKind(m.kind) && whole(m.x) && whole(m.z) ? { t: 'place', kind: m.kind, x: m.x, z: m.z } : null;
    case 'remove':
      return whole(m.id) ? { t: 'remove', id: m.id } : null;
    case 'fell':
      return whole(m.id) ? { t: 'fell', id: m.id } : null;
    case 'clear':
      return whole(m.x) && whole(m.z) ? { t: 'clear', x: m.x, z: m.z } : null;
    case 'use':
      return whole(m.id) ? { t: 'use', id: m.id } : null;
    case 'useItem':
      return isItemId(m.item) && spot(m.x) && spot(m.z) && (m.way === undefined || (whole(m.way) && m.way >= 0 && m.way < 8)) ? { t: 'useItem', item: m.item, x: m.x, z: m.z, ...(m.way !== undefined && { way: m.way }) } : null;
    case 'ask':
      return isFeatureName(m.feature) && typeof m.ask === 'object' && m.ask !== null && !Array.isArray(m.ask)
        ? { t: 'ask', feature: m.feature, ask: m.ask as Record<string, unknown> } : null;
    case 'here':
      return { t: 'here' };
    case 'leave':
      return m.back === true ? { t: 'leave', back: true } : { t: 'leave' };
    default:
      return null;
  }
}
