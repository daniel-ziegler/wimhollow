// Tells this browser's land about pools, so that your own steps are slow there at once. nets.ts forgets every slow place when a world begins, these too.
import type { TendNews } from '../../../rules/features/tending';
import type { StartScreen } from './screen';

export const tending: StartScreen = ({ game }) => ({
  news(news) {
    const m = news as TendNews;
    if (m.t === 'patch') game.land.snags.set(m.id, { x: m.x, z: m.z, radius: m.wide, pace: m.pace });
    else if (m.t === 'gone') game.land.snags.delete(m.id);
  },
});
