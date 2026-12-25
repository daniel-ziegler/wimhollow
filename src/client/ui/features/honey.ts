// Tells this browser's land about puddles of honey, so that your own steps are slow in them at once. Welcome brings a new land without any.
import { HONEY, type HoneyNews } from '../../../rules/features/honey';
import type { StartScreen } from './screen';

export const honey: StartScreen = app => ({
  news(news) {
    const m = news as HoneyNews, { puddles } = app.game.land;
    if (m.t === 'puddle') puddles.set(m.id, { x: m.x, z: m.z, radius: m.deep ? HONEY.deep.radius : HONEY.radius, deep: m.deep });
    else if (m.t === 'dry') puddles.delete(m.id);
  },
});
