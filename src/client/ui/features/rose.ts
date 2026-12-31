// Hears whose weapons are of rose quartz (rules/features/rose.ts). client/view/people.ts draws them, and here they get their picture in the bag.
import { CAN_BE_ROSE, canBeRose, type RoseNews } from '../../../rules/features/rose';
import { ITEMS } from '../../../rules/items';
import { forgetRoses, hearRoses, isRose, roseName, rosePicture } from '../../rose';
import { moments } from '../moments';
import { NOW_LOOKS, picture } from '../pictures';
import type { Offer, StartScreen } from './screen';

/** How long after an upgrade E waits for the next one, in milliseconds, so that two presses don't use up two. */
const AGAIN_MS = 1500;

export const rose: StartScreen = app => {
  const { game } = app;
  let ready = false, asked = -AGAIN_MS;
  const bind = () => { if (performance.now() - asked > AGAIN_MS) { asked = performance.now(); app.ask('rose', { bind: true }); } };
  /** With the binding in hand. The button names the weapon, because the binding is used up. */
  const inHand = () => app.held === 'rose_binding' && !!game.bag.rose_binding && performance.now() - asked > AGAIN_MS;
  const upgrades = () => { const { weapon } = game.worn; return weapon && canBeRose(weapon) && !isRose(game.you, weapon) ? weapon : null; };
  /** Once every feature has said how its items look: the sickle has pictures for its better blades too. */
  function looks() {
    ready = true;
    for (const item of CAN_BE_ROSE) { const before = NOW_LOOKS[item]; NOW_LOOKS[item] = () => (isRose(game.you, item) ? { file: rosePicture(item), over: '' } : before?.() ?? { file: item, over: '' }); }
  }
  return {
    welcome() { forgetRoses(); if (!ready && game.gear) looks(); },
    offer(): Offer | null {
      const weapon = inHand() ? upgrades() : null;
      return weapon && { word: `Upgrade your ${ITEMS[weapon].name}`, name: ITEMS.rose_binding.name, far: 0, at: { x: game.drawnAt.x, y: 1.9, z: game.drawnAt.z }, use: bind };
    },
    spare() {
      const { weapon } = game.worn;
      if (inHand()) app.say(weapon && isRose(game.you, weapon) ? `Your ${ITEMS[weapon].name} already has one` : 'Wear a silver weapon, the Birch Bow or the Wooden Sickle first');
    },
    news(news) {
      const { who, roses, now } = news as RoseNews; hearRoses(who, roses);
      if (now && who === game.you) moments.tell({ title: 'Your weapon got better', rows: [{ picture: picture(now, false, true), name: ITEMS[now].name, text: `Now of ${roseName(now).toLowerCase()}. One more patch works on it` }] });
    },
  };
};
