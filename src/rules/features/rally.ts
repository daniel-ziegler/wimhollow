// The great horn at each enemy camp. Whoever blows it calls everyone in the world, and for a while each of them can come there at once, wherever they are.
// Tobias saw in two playtests that people hardly ever got together, because the ways are long.
import type { Adventure } from '../adventure';
import type { GameIsle } from '../isles-land';
import { far } from '../numbers';
import { isDown } from './combat';
import type { Feature } from './feature';
import { isOnOwn } from './guide-steps';
import { CAMPS } from './camp-grounds';
import { takeTo } from './waystones';

/** How long people can follow a call, and how long until the same horn calls again, in milliseconds. */
export const CALLS = 90_000, RESTS = 20_000;
/** From how near one can blow it, in tiles. */
export const HORN_REACH = 3;
export interface Call { readonly camp: GameIsle; /** The camp's name. */ readonly name: string; readonly who: number; readonly by: string; /** For how much longer, in milliseconds. */ readonly ms: number }
/** came: somebody who follows a call. */
export type RallyNews = { call: Call } | { came: string };

interface Going { readonly camp: GameIsle; readonly who: number; readonly by: string; readonly x: number; readonly z: number; readonly since: number }
const calls = new WeakMap<Adventure, Map<GameIsle, Going>>();
const callsIn = (adventure: Adventure) => { let all = calls.get(adventure); if (!all) calls.set(adventure, all = new Map()); return all; };
const tell = (adventure: Adventure, { camp, who, by, since }: Going, to: Parameters<Adventure['say']>[0]) => adventure.news('rally', { call: { camp, name: CAMPS[camp as GameIsle].name, who, by, ms: since + CALLS - adventure.now } } satisfies RallyNews, to);

export const rally: Feature = {
  gear: true,
  step(adventure) { const all = calls.get(adventure); if (all) for (const [camp, { since }] of all) if (adventure.now >= since + CALLS) all.delete(camp); },
  joined(adventure, player) { for (const call of callsIn(adventure).values()) if (!isOnOwn(adventure, player)) tell(adventure, call, player); },
  /** { blow }: the number of a horn beside them. { come }: a camp that somebody calls to. */
  ask(adventure, player, { blow, come }) {
    if (isDown(adventure, player)) return;
    const all = callsIn(adventure);
    if (typeof blow === 'number') {
      const horn = adventure.things.get(blow);
      if (horn?.kind !== 'landmark' || horn.state.look !== 'callhorn' || far(horn, player) > HORN_REACH) return;
      const camp = horn.state.camp as GameIsle, old = all.get(camp);
      if (old && adventure.now < old.since + RESTS) { adventure.say(player, 'They have heard it already.'); return; }
      // Whoever is still on the first trail has their own way to go.
      const friends = [...adventure.players.values()].filter(p => p !== player && !isOnOwn(adventure, p));
      if (!friends.length) { adventure.say(player, 'Nobody is in this world who could come.'); return; }
      const call: Going = { camp, who: player.id, by: player.name, x: player.x, z: player.z, since: adventure.now };
      all.set(camp, call);
      for (const p of [player, ...friends]) tell(adventure, call, p);
      adventure.say(player, 'Everyone hears the horn. Your friends can come to you now.');
      return;
    }
    const call = typeof come === 'string' ? all.get(come as GameIsle) : undefined;
    if (!call || isOnOwn(adventure, player) || !takeTo(adventure, player, call)) return;
    const caller = adventure.players.get(call.who);
    if (caller && caller !== player) adventure.news('rally', { came: player.name } satisfies RallyNews, caller);
  },
};
