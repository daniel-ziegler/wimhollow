// Uses up the Golden Thread in your hand, hears how many you have used, and says what the last one brought. Pointing at your level tells the rest (levels.ts).
import type { ThreadNews } from '../../../rules/features/golden-thread';
import { THREAD } from '../../../rules/golden-thread';
import { ITEMS } from '../../../rules/items';
import { canThread, hearThreads, threadsGive, threadsUsed } from '../../threads';
import { moments } from '../moments';
import { picture } from '../pictures';
import type { Offer, StartScreen } from './screen';

/** How long after one E waits for the next, in milliseconds, so that two presses don't use up two. */
const AGAIN_MS = 1500;

export const thread: StartScreen = app => {
  const { game } = app;
  let asked = -AGAIN_MS;
  const inHand = () => app.held === 'golden_thread' && !!game.bag.golden_thread && performance.now() - asked > AGAIN_MS;
  const use = () => { if (performance.now() - asked > AGAIN_MS) { asked = performance.now(); app.ask('thread', { sew: true }); } };
  return {
    welcome() { hearThreads(0); },
    offer(): Offer | null {
      return inHand() && canThread() ? { word: `Grow stronger (${threadsUsed() + 1} of ${THREAD.most})`, name: ITEMS.golden_thread.name, far: 0, at: { x: game.drawnAt.x, y: 1.9, z: game.drawnAt.z }, use } : null;
    },
    spare() { if (inHand() && !canThread()) app.say(THREAD.on ? `You have used all ${THREAD.most} Golden Threads` : 'It does nothing right now'); },
    news(news) {
      const { used, now } = news as ThreadNews; hearThreads(used);
      if (now) moments.tell({ title: 'You grew stronger', rows: [{ picture: picture('golden_thread', false, true), name: ITEMS.golden_thread.name, text: `${used} of ${THREAD.most} used`, gains: [{ name: 'Health, damage and healing', value: threadsGive() }] }] });
    },
  };
};
