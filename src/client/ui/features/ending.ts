// After the Wartlock has fallen: whoever has no outfit chooses one. That it is beaten says victory.ts, as for every boss.
import { TRY } from '../../address';
import type { EndingNews, PathNews } from '../../../rules/features/ending';
import { REWARD } from '../../../rules/features/outfits';
import { isReady } from '../../view/wear';
import { moments } from '../moments';
import { VICTORY } from '../victory';
import { Reward } from './reward';
import { side, type StartScreen } from './screen';
import { hands } from '../../hands';

/** Milliseconds: how much longer the outfits may take before they come up anyway, with a pause. */
const MOST_WAIT = 1500;
/** Milliseconds after the highest level: the new pocket goes into the bag first, see ../level-up.ts. */
const AFTER_LEVEL = 7000;

export const ending: StartScreen = app => {
  const reward = new Reward(app, document.getElementById('hud')!);
  /** When it may come up, in the clock of frame. */
  let due: number | null = null, all = false;
  /** Whether you are looking at something else that fills the screen, or are in another fight already. */
  const busy = () => moments.inFight(app.game, performance.now()) || document.body.classList.contains('at-garden') || document.body.classList.contains('picking') || document.querySelector('#bag:not([hidden]), #bench:not([hidden]), #unlocked:not([hidden])') !== null;

  // On a page made for trying it: a Wartlock that two hits beat.
  const trying = TRY.includes('show=ending'), fight = () => app.ask('testing', { boss: 'weak' });
  if (trying) {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = 'Call a weak Wartlock';
    b.addEventListener('click', () => { fight(); b.blur(); });
    side().append(b);
  }

  return {
    welcome() {
      due = null; reward.hide();
      if (trying) setTimeout(() => { app.ask('testing', { give: 'thorn_sword' }); fight(); app.say(`The Wartlock is almost beaten. ${hands.touch ? 'Tap to walk, and hold Punch to hit it.' : 'Walk with WASD, and hold the mouse to hit it.'}`); }, 600);
    },
    news(news) {
      if ((news as EndingNews | PathNews).t !== 'won') return;
      REWARD.forEach(isReady); // begins with them
      all = (news as EndingNews).all === true;
      due = performance.now() + ((news as EndingNews).late ? 300 : all ? AFTER_LEVEL : (VICTORY.waits + VICTORY.lasts) * 1000);
    },
    still: () => reward.isOpen,
    frame(now, elapsed) {
      reward.frame(elapsed / 1000);
      if (due === null || now < due || reward.isOpen || busy() || (now < due + MOST_WAIT && !REWARD.every(isReady))) return;
      due = null; reward.open(all);
    },
  };
};
