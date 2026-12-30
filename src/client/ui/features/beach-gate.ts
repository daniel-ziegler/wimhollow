// E at the gate of driftwood: it opens from the beach, and only rattles from the forest. The rules are in rules/features/beach-gate.ts.
import { onTraderBeach } from '../../../rules/trader-beach';
import { beachGateOf } from '../../beach-gate';
import type { StartScreen } from './screen';

/** From how far away, in tiles from its middle. */
const REACH = 2.8;

export const beachGate: StartScreen = app => {
  const { game } = app;
  return {
    offer() {
      const gate = beachGateOf(game), { x, z } = game.position;
      if (!gate || gate.state.open === true) return null;
      const far = Math.hypot(gate.x - x, gate.z - z);
      return far > REACH ? null : { word: onTraderBeach(x, z, game.land.map) ? 'Open' : 'Push', name: 'Driftwood gate', far: Math.max(0, far - 0.8), at: { x: gate.x, y: 2.5, z: gate.z }, thing: gate.id, use: () => app.ask('beachGate', { push: true }) };
    },
  };
};
