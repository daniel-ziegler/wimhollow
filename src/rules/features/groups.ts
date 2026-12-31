// Groups, which people form themselves: one asks, the other says yes. A group only says whose health and arrows you see. Healing, loot and whom enemies go for are the same for everybody.
// Whoever leaves the game keeps their place for a while, so that a lost connection or a new version of the game takes nobody out. That is why groups are saved, and only when one changes.
import type { Adventure } from '../adventure';
import type { Player } from '../world';
import type { Feature } from './feature';

/** most: people in one group. Times in milliseconds. asks: how long an invitation waits. rests: how long after a no the same person can't ask again. away: how long a place is kept for whoever left the game. */
export const GROUP = { most: 5, asks: 45_000, rests: 30_000, away: 15 * 60_000 } as const;

/** left: when they left the game, and null while they are in it. */
interface Member { key: string; name: string; left: number | null }
interface Asked { from: string; until: number }
interface State { groups: Member[][]; /** By whom it is for: one at a time. */ asked: Map<string, Asked>; /** Who was told no by whom, and until when that counts. */ rests: Map<string, number>; looked: number }

/** members: everyone in your group with you, or nobody. id is null for whoever is away. */
export type GroupsNews = { members: { id: number | null; name: string }[] } | { asked: { from: number; ms: number } | null };

const NOTE = 'groups', LOOKS = 1000;
const all = new WeakMap<Adventure, State>();
/** Players that the computer plays. They say yes at once, are never saved, and leave no empty place. */
const computers = new WeakSet<Player>();

function saved(adventure: Adventure): Member[][] {
  const note = adventure.recall(NOTE), { now } = adventure;
  if (!Array.isArray(note)) return [];
  return (note as unknown[]).filter(Array.isArray).map(group => (group as unknown[]).filter((name): name is string => typeof name === 'string').slice(0, GROUP.most).map(name => ({ key: name.toLowerCase(), name, left: now }))).filter(group => group.length > 1);
}
const stateOf = (adventure: Adventure): State => all.get(adventure) ?? all.set(adventure, { groups: saved(adventure), asked: new Map(), rests: new Map(), looked: 0 }).get(adventure)!;
const online = (adventure: Adventure, key: string): Player | undefined => [...adventure.players.values()].find(p => adventure.key(p) === key);
const groupOf = (adventure: Adventure, player: Player): Member[] | undefined => { const key = adventure.key(player); return stateOf(adventure).groups.find(g => g.some(m => m.key === key)); };

/** Whether these two are in one group. */
export const areTogether = (adventure: Adventure, a: Player, b: Player): boolean => { const key = adventure.key(b); return groupOf(adventure, a)?.some(m => m.key === key) ?? false; };

function tell(adventure: Adventure, player: Player) {
  const members = (groupOf(adventure, player) ?? []).map(({ key, name }) => ({ id: online(adventure, key)?.id ?? null, name }));
  adventure.news('groups', { members } satisfies GroupsNews, player);
}
function tellAll(adventure: Adventure, group: readonly Member[]) { for (const { key } of group) { const player = online(adventure, key); if (player) tell(adventure, player); } }
function keep(adventure: Adventure) {
  const names = stateOf(adventure).groups.map(g => g.filter(m => { const p = online(adventure, m.key); return !p || !computers.has(p); }).map(m => m.name)).filter(g => g.length > 1);
  if (names.length || adventure.recall(NOTE) !== undefined) adventure.remember(NOTE, names);
}
function takeOut(adventure: Adventure, key: string) {
  const state = stateOf(adventure), group = state.groups.find(g => g.some(m => m.key === key));
  if (!group) return;
  const was = [...group];
  group.splice(group.findIndex(m => m.key === key), 1);
  // One alone is no group.
  if (group.length < 2) state.groups.splice(state.groups.indexOf(group), 1);
  keep(adventure); tellAll(adventure, was);
}
/** b comes into a's group, out of any other. Says whether there was room. */
function join(adventure: Adventure, a: Player, b: Player): boolean {
  const state = stateOf(adventure);
  if (a === b || areTogether(adventure, a, b)) return true;
  if ((groupOf(adventure, a)?.length ?? 1) >= GROUP.most) return false;
  takeOut(adventure, adventure.key(b));
  const member = (p: Player): Member => ({ key: adventure.key(p), name: p.name, left: null });
  let group = groupOf(adventure, a);
  if (!group) state.groups.push(group = [member(a)]);
  group.push(member(b));
  keep(adventure); tellAll(adventure, group);
  return true;
}
/** For allies that the computer plays: they are in this person's group from the start, and say yes whenever somebody asks. */
export function befriend(adventure: Adventure, leader: Player, ally: Player) { computers.add(ally); join(adventure, leader, ally); }

const forget = (adventure: Adventure, key: string) => { const state = stateOf(adventure); if (!state.asked.delete(key)) return; const player = online(adventure, key); if (player) adventure.news('groups', { asked: null } satisfies GroupsNews, player); };

export const groups: Feature = {
  joined(adventure, player) {
    const state = stateOf(adventure), key = adventure.key(player), group = groupOf(adventure, player), me = group?.find(m => m.key === key);
    if (me) me.left = null;
    if (group) tellAll(adventure, group); else tell(adventure, player);
    const asked = state.asked.get(key), from = asked && online(adventure, asked.from);
    if (from) adventure.news('groups', { asked: { from: from.id, ms: asked.until - adventure.now } } satisfies GroupsNews, player);
  },
  left(adventure, player) {
    const state = stateOf(adventure), key = adventure.key(player);
    // They may be here a second time already, after a lost connection.
    if (online(adventure, key)) return;
    for (const [to, { from }] of [...state.asked]) if (from === key) forget(adventure, to);
    if (computers.has(player)) { takeOut(adventure, key); return; }
    const group = groupOf(adventure, player), me = group?.find(m => m.key === key);
    if (me) { me.left = adventure.now; tellAll(adventure, group!); }
  },
  step(adventure) {
    const state = stateOf(adventure), { now } = adventure;
    if (now - state.looked < LOOKS) return;
    state.looked = now;
    for (const [to, { until }] of [...state.asked]) if (now >= until) forget(adventure, to);
    for (const [pair, until] of state.rests) if (now >= until) state.rests.delete(pair);
    for (const key of state.groups.flatMap(g => g.filter(m => m.left !== null && now - m.left > GROUP.away).map(m => m.key))) takeOut(adventure, key);
  },
  /** { invite: id }, { answer: true or false } to the invitation that waits, { remove: name } and { leave: true }. */
  ask(adventure, player, { invite, answer, remove, leave }) {
    const state = stateOf(adventure), key = adventure.key(player), { now } = adventure;
    if (typeof invite === 'number') {
      const to = adventure.players.get(invite);
      if (!to || to === player || areTogether(adventure, player, to)) return;
      if ((groupOf(adventure, player)?.length ?? 1) >= GROUP.most) { adventure.say(player, `A group has room for ${GROUP.most}.`); return; }
      if (computers.has(to)) { join(adventure, player, to); return; }
      const other = adventure.key(to), waits = state.asked.get(other);
      // Two who ask each other both said yes.
      if (state.asked.get(key)?.from === other) { forget(adventure, key); if (!join(adventure, to, player)) adventure.say(player, 'That group is full by now.'); return; }
      if (waits && now < waits.until) { adventure.say(player, waits.from === key ? `${to.name} hasn’t answered yet.` : `Somebody else is asking ${to.name} right now.`); return; }
      if ((state.rests.get(`${key} ${other}`) ?? 0) > now) { adventure.say(player, `${to.name} said no just now.`); return; }
      state.asked.set(other, { from: key, until: now + GROUP.asks });
      adventure.news('groups', { asked: { from: player.id, ms: GROUP.asks } } satisfies GroupsNews, to);
      adventure.say(player, `You asked ${to.name} into your group.`);
    } else if (typeof answer === 'boolean') {
      const asked = state.asked.get(key), from = asked && online(adventure, asked.from);
      forget(adventure, key);
      if (!asked || !from || now >= asked.until) return;
      if (!answer) { state.rests.set(`${asked.from} ${key}`, now + GROUP.rests); adventure.say(from, `${player.name} doesn’t want to join right now.`); return; }
      if (!join(adventure, from, player)) adventure.say(player, 'That group is full by now.');
    } else if (typeof remove === 'string') {
      const member = groupOf(adventure, player)?.find(m => m.name === remove);
      if (!member || member.key === key) return;
      const them = online(adventure, member.key);
      takeOut(adventure, member.key);
      if (them) adventure.say(them, `${player.name} took you out of the group.`);
    } else if (leave === true) takeOut(adventure, key);
  },
};
