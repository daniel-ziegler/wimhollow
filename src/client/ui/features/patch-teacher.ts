// The board that stands in for the teacher of patches: E or a click opens her list, which is drawn in ui/patch-teacher.ts and shown in the window of weapon-maps.ts.
import type { TeacherNews } from '../../../rules/features/patch-teacher';
import { fightOf } from '../../fight';
import { boardIn, hearTeacher, teacherIn, teacherNews } from '../../patch-teacher';
import type { StartScreen } from './screen';
import { hasPractice, practiceChain } from '../patch-practice';
import { mapShop } from './weapon-maps';

/** In tiles: how close you can talk, how far you can go until the practice closes, and how near an angry enemy may be. */
const REACH = 2.6, LEAVES = 5, ANGRY = 5, TALL = 1.7, WIDE = 0.8;
/** As in weapon-maps.ts: something this much higher looks like one tile farther up the ground. */
const UP = 0.8391, DOWN = { x: 0.6691, z: 0.7431 };
/** Starts the practice for chains wherever you are: it comes with the first pendant, long before people meet her. Returns false while a fight comes first. */
export const chainPractice: { start: (() => boolean) | null } = { start: null };
export const patchTeacher: StartScreen = app => {
  const { game } = app, fight = fightOf(game), away = () => { const at = teacherIn(game); return at ? Math.hypot(at.x - game.position.x, at.z - game.position.z) : Infinity; };
  const isBusy = () => fight.isDown || fight.nearest(game.position.x, game.position.z, ANGRY, true) !== null;
  let practice: { close(): void } | null = null, isHere = false;
  const stop = () => { practice?.close(); practice = null; mapShop.practises = false; };
  mapShop.learns = lesson => {
    const ends = () => { practice = null; mapShop.practises = false; app.ask('patchTeacher', { learnt: lesson }); mapShop.teaches(); };
    if (!hasPractice(lesson)) { app.ask('patchTeacher', { learnt: lesson }); return; }
    mapShop.close(); stop(); isHere = false; practice = practiceChain(true, ends); mapShop.practises = true;
  };
  chainPractice.start = () => {
    if (isBusy()) return false;
    stop(); isHere = true; practice = practiceChain(false, () => { practice = null; app.ask('patchTeacher', { learnt: 'chain' }); });
    return true;
  };
  // Before anything else hears it, or Escape would close the Patchwork behind the practice instead.
  addEventListener('keydown', e => { if (!practice || e.code !== 'Escape') return; e.preventDefault(); e.stopImmediatePropagation(); stop(); }, true);
  function toggle() {
    if (practice) return;
    if (mapShop.isOpen) { mapShop.close(); return; }
    if (!teacherNews(game)?.met) app.ask('patchTeacher', { talk: true });
    mapShop.teaches();
  }
  const click = (x: number, z: number) => {
    const at = boardIn(game);
    if (!at || away() > REACH || isBusy() || ![0, 0.6, 1.2, TALL].some(high => Math.hypot(x - at.x + DOWN.x * high / UP, z - at.z + DOWN.z * high / UP) < WIDE)) return false;
    toggle();
    return true;
  };
  return {
    welcome: stop,
    // Enemies and friends go on meanwhile, so it makes way for a fight at once. She starts it again whenever you like.
    frame() { if (practice && (isBusy() || (!isHere && away() > LEAVES))) stop(); },
    news(news) { hearTeacher(game, news as unknown as TeacherNews); mapShop.draw(); },
    offer() {
      const at = boardIn(game), far = away(), open = mapShop.isOpen;
      return at && !practice && far < REACH && !isBusy() ? { word: open ? 'Close' : 'Talk', name: 'Patch teacher', far, at: { x: at.x, y: TALL + 0.35, z: at.z }, use: toggle, ...(open && mapShop.box ? { sign: mapShop.box } : {}) } : null;
    },
    press: click,
    tap: click,
  };
};
