// Tells everyone who dashes. The dash itself is part of walking: DASH in config.ts, Land.walk and World.
import type { Player } from '../world';
import type { Feature } from './feature';

const seen = new WeakMap<Player, number>();

export const dash: Feature = {
  step(adventure) {
    for (const player of adventure.players.values()) {
      if (player.dashes === (seen.get(player) ?? 0)) continue;
      seen.set(player, player.dashes);
      adventure.news('dash', { dash: player.id });
    }
  },
};
