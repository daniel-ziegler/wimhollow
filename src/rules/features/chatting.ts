// Enemies leave whoever is chatting alone: talking to the moth, the heron, Wim or Ondalo, or writing a note. The browser says when a chat begins,
// goes on and ends (client/ui/features/chatting.ts). Imps.canFight asks here for every kind of enemy, so no kind needs to know of it. A boss doesn't wake
// for them either, but one that already fights goes on.
import type { Adventure } from '../adventure';
import { far } from '../numbers';
import type { Player } from '../world';
import type { Feature } from './feature';
import { isSolving } from './solving';

/** Times in milliseconds, distances in tiles. */
export const CHAT = {
  /** Without another word from the browser it is over after this long, such as when the connection broke. The browser says so again every `again`. */
  lasts: 30_000, again: 20_000,
  /** Enemies who are already after someone let go once they have chatted for this long. Whoever hits something isn't left alone for as long after it. */
  calms: 2000,
  /** When it ends, they still have this long to look around. */
  after: 1500,
  /** Whoever walks this far from where it began isn't left alone any more. */
  strays: 5,
} as const;

interface Chat { since: number; until: number; x: number; z: number }
const all = new WeakMap<Adventure, Map<number, Chat>>();
const chatsIn = (adventure: Adventure) => all.get(adventure) ?? all.set(adventure, new Map()).get(adventure)!;
const chatOf = (adventure: Adventure, player: Player): Chat | null => {
  const chat = all.get(adventure)?.get(player.id);
  return chat && adventure.now < chat.until && far(chat, player) < CHAT.strays ? chat : null;
};

/** Who can't be seen, and until when (powers.ts). No enemy goes for them. */
export const HIDDEN = new WeakMap<Player, number>();
export const isHidden = (adventure: Adventure, player: Player): boolean => (HIDDEN.get(player) ?? 0) > adventure.now;
/** On a page to try something: whom enemies leave alone until their first press or blow, and since when (powers.ts). So there is time to look around. */
export const WAITS = new WeakMap<Player, number>();
export const isChatting = (adventure: Adventure, player: Player): boolean => chatOf(adventure, player) !== null;
/** Whether an enemy lets someone be because they chat or solve a puzzle. isAfter: it goes for them already. fought: when they last hit or swung at something. */
export function isSpared(adventure: Adventure, player: Player, isAfter: boolean, fought: number): boolean {
  if (isHidden(adventure, player)) return true;
  const waits = WAITS.get(player);
  if (waits !== undefined) { if (fought <= waits) return true; WAITS.delete(player); }
  const chat = chatOf(adventure, player), { now } = adventure;
  // Nothing climbs stairs, so whoever is on an upper story of a home is out of reach, unless they fight from up there: a platform without walls would win every fight for free.
  if (player.story) return now - fought >= CHAT.calms;
  if (isSolving(adventure, player, fought)) return true;
  return chat !== null && now - fought >= CHAT.calms && (!isAfter || now - chat.since >= CHAT.calms);
}

export const chatting: Feature = {
  left(adventure, player) { chatsIn(adventure).delete(player.id); },
  /** { on: true }: they chat, or still do. { on: false }: it is over. */
  ask(adventure, player, { on }) {
    const { now } = adventure, chat = chatOf(adventure, player);
    if (on === true) chatsIn(adventure).set(player.id, { ...(chat ?? { since: now, x: player.x, z: player.z }), until: now + CHAT.lasts });
    else if (on === false && chat) chat.until = Math.min(chat.until, now + CHAT.after);
  },
};
