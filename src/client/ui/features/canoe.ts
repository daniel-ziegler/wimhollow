// In the canoe: nothing you press moves you, the view looks a little ahead down the river, and no sign asks you to try something (`in-canoe` on the page).
import type { RideNews } from '../../../rules/features/canoe';
import type { StartScreen } from './screen';

/** How far ahead it looks for each tile a second, how much of the land shows, in tiles, and how soon the view is there, in milliseconds. */
const AHEAD = 0.2, VIEW = { wide: 15, deep: 23, pace: 420 } as const;

export const canoe: StartScreen = app => {
  const { game } = app;
  let rides = false, last = { x: 0, z: 0 }, ahead = { x: 0, z: 0 };
  return {
    welcome() { if (rides) app.look(null); rides = false; document.body.classList.remove('in-canoe'); },
    news(news) {
      const now = (news as { rides: readonly RideNews[] }).rides.some(([who]) => who === game.you);
      if (now === rides) return;
      rides = now; document.body.classList.toggle('in-canoe', now); last = { ...game.position }; ahead = { x: 0, z: 0 };
      if (!rides) app.look(null);
    },
    frame(_now, elapsed) {
      if (!rides || elapsed <= 0) return;
      const { x, z } = game.position, k = 1 - Math.exp(-elapsed / 500);
      ahead.x += ((x - last.x) / elapsed * 1000 * AHEAD - ahead.x) * k; ahead.z += ((z - last.z) / elapsed * 1000 * AHEAD - ahead.z) * k;
      last = { x, z };
      // As much further ahead as the view hangs behind.
      const late = 1 + VIEW.pace / 1000 / AHEAD;
      app.look({ x: x + ahead.x * late, z: z + ahead.z * late, ...VIEW });
    },
    still: () => rides, press: () => rides, second: () => rides, key: () => rides,
  };
};
