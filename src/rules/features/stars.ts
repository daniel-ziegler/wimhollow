// The little stars of a Shooting Star Pie, in worlds with gear. They circle whoever ate it, and each one shoots at an enemy that is fighting nearby, then takes a while to come back.
// They never begin a fight: an enemy that hasn't noticed anybody is left alone. A star is no blow of a weapon, so it sets off no patch.
import type { Adventure, Note } from '../adventure';
import { round } from '../numbers';
import type { Player } from '../world';
import { enemiesNear, foesIn, harm, impsIn, isDown } from './combat';
import type { Feature } from './feature';
import { fedOf } from './fed';
import { dealsAs } from './sources';

/** back: how long until a star is there again. first: so long after eating the first one can shoot, and gap: the next ones each so much later, so that a pie in the middle of a fight is no burst. flies: how long a star is on its way. Distances in tiles, times in milliseconds. */
export const STARS = { damage: 15, reach: 5, back: 10_000, first: 2000, gap: 600, flies: 260 } as const;
/** star: which of them. to: an enemy, as x and z. back: when it is there again. */
export interface StarNews { by: number; star: number; x: number; z: number; back: number }

type Enemy = ReturnType<typeof enemiesNear>[number];
interface State { /** From when each star of a person can shoot. */ ready: Map<Player, number[]>; due: { at: number; player: Player; who: Enemy }[] }
const states = new WeakMap<Adventure, State>();
const stateOf = (adventure: Adventure): State => states.get(adventure) ?? states.set(adventure, { ready: new Map(), due: [] }).get(adventure)!;
const alive = (adventure: Adventure, who: Enemy) => ('kind' in who ? who.hp > 0 && who.state !== 'dead' && impsIn(adventure).has(who.id) : foesIn(adventure).has(who));
/** Whether it has noticed somebody. */
export const fights = (who: Enemy) => ('kind' in who ? who.state !== 'idle' && who.state !== 'sprout' && who.state !== 'dead' : who.mind?.fights ?? false);

export const stars: Feature = {
  gear: true,
  left(adventure, player) { const state = stateOf(adventure); state.ready.delete(player); state.due = state.due.filter(d => d.player !== player); },
  step(adventure) {
    const state = stateOf(adventure), { now } = adventure;
    if (state.due.length) {
      const lands = state.due.filter(d => d.at <= now);
      state.due = state.due.filter(d => d.at > now);
      for (const { player, who } of lands) if (alive(adventure, who)) dealsAs('food', () => { harm(adventure, player, who, STARS.damage); });
    }
    for (const player of adventure.players.values()) {
      const many = fedOf(player).stars ?? 0;
      if (!many) { state.ready.delete(player); continue; }
      const ready = state.ready.get(player) ?? state.ready.set(player, Array.from({ length: many }, (_, i) => now + STARS.first + i * STARS.gap)).get(player)!, star = ready.findIndex(at => at <= now);
      if (star < 0 || isDown(adventure, player)) continue;
      const [to] = enemiesNear(adventure, player, STARS.reach).filter(who => fights(who) && adventure.land.canShoot(player, who, 0.1)).sort((a, b) => Math.hypot(a.x - player.x, a.z - player.z) - Math.hypot(b.x - player.x, b.z - player.z));
      if (!to) continue;
      ready[star] = now + STARS.back;
      // The others wait a moment, so that people see each of them go.
      ready.forEach((at, i) => { if (i !== star) ready[i] = Math.max(at, now + STARS.gap / 2); });
      state.due.push({ at: now + STARS.flies, player, who: to });
      adventure.news('stars', { by: player.id, star, x: round(to.x), z: round(to.z), back: STARS.back } satisfies StarNews as unknown as Note);
    }
  },
};
