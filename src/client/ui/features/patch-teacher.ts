// The board that stands in for the teacher of patches: E or a click opens her list, which is drawn in ui/patch-teacher.ts and shown in the window of weapon-maps.ts.
import type { TeacherNews } from '../../../rules/features/patch-teacher';
import { fightOf } from '../../fight';
import { hearTeacher, teacherIn, teacherNews } from '../../patch-teacher';
import type { StartScreen } from './screen';
import { mapShop } from './weapon-maps';

/** In tiles: how close you can talk, and how near an angry enemy may be. */
const REACH = 2.6, ANGRY = 5, TALL = 1.7, WIDE = 0.8;
/** As in weapon-maps.ts: something this much higher looks like one tile farther up the ground. */
const UP = 0.8391, DOWN = { x: 0.6691, z: 0.7431 };
export const patchTeacher: StartScreen = app => {
  const { game } = app, fight = fightOf(game), away = () => { const at = teacherIn(game); return at ? Math.hypot(at.x - game.position.x, at.z - game.position.z) : Infinity; };
  const isBusy = () => fight.isDown || fight.nearest(game.position.x, game.position.z, ANGRY, true) !== null;
  function toggle() {
    if (mapShop.isOpen) { mapShop.close(); return; }
    if (!teacherNews(game)?.met) app.ask('patchTeacher', { talk: true });
    mapShop.teaches();
  }
  const click = (x: number, z: number) => {
    const at = teacherIn(game);
    if (!at || away() > REACH || isBusy() || ![0, 0.6, 1.2, TALL].some(high => Math.hypot(x - at.x + DOWN.x * high / UP, z - at.z + DOWN.z * high / UP) < WIDE)) return false;
    toggle();
    return true;
  };
  return {
    news(news) { hearTeacher(game, news as unknown as TeacherNews); mapShop.draw(); },
    offer() {
      const at = teacherIn(game), far = away(), open = mapShop.isOpen;
      return at && far < REACH && !isBusy() ? { word: open ? 'Close' : 'Talk', name: 'Patch teacher', far, at: { x: at.x, y: TALL + 0.35, z: at.z }, use: toggle, ...(open && mapShop.box ? { sign: mapShop.box } : {}) } : null;
    },
    press: click,
    tap: click,
  };
};
