// Tells everyone who dashes. The dash itself is part of walking: DASH in config.ts, Land.walk and World.
import type { Adventure } from '../adventure';
import type { Player } from '../world';
import type { Feature } from './feature';

const seen = new WeakMap<Player, number>(), ran = new WeakMap<Player, number>();
/** Who has dashed before, so that the sign over their boots never comes back. */
const noteOf = (adventure: Adventure, player: Player) => `dash:done:${adventure.key(player)}`;

export const dash: Feature = {
  joined(adventure, player) { adventure.news('dash', { known: adventure.recall(noteOf(adventure, player)) === true }, player); },
  step(adventure) {
    for (const player of adventure.players.values()) {
      if (player.run.count !== (ran.get(player) ?? 0)) { ran.set(player, player.run.count); adventure.news('dash', { run: player.id }); if (!adventure.recall(noteOf(adventure, player))) adventure.remember(noteOf(adventure, player), true); }
      if (player.dashes === (seen.get(player) ?? 0)) continue;
      seen.set(player, player.dashes);
      adventure.news('dash', { dash: player.id });
      if (!adventure.recall(noteOf(adventure, player))) adventure.remember(noteOf(adventure, player), true);
    }
  },
};
