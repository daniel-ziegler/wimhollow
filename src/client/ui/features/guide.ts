// The longer first trail, in worlds with `intro`: its light, and the few moments when the view opens up on somewhere beautiful.
// Each comes once, takes a few seconds and never stops anyone from walking.
import type { GuideNews } from '../../../rules/features/guide';
import type { GuideStep } from '../../../rules/features/guide-steps';
import { ruinOf } from '../../../rules/features/ruin';
import { companionOf } from '../../companion';
import { FENCINGS } from '../../fencing';
import { fightOf } from '../../fight';
import { firstRoom } from '../../first-room';
import { StoryLight } from '../../story-light';
import type { Look } from '../../view/view';
import type { App, StartScreen } from './screen';

type Place = { x: number; z: number };
interface Moment {
  /** During these steps, for whoever is this near to it. */
  steps: readonly GuideStep[]; near: number;
  at(app: App): Place | undefined;
  /** What shows: around the middle between you and the place, or around the place itself. */
  wide: number; deep: number; between?: true; lasts: number; pace: number;
}
const ruin = ({ game }: App) => ruinOf(game.land.ofKind('ruin'));
const mantis = ({ game }: App) => game.land.map.mantis;
/** The places worth stopping for, in the order that people come to them. */
const MOMENTS: readonly Moment[] = [
  // The first puzzle, down the path.
  { steps: ['puzzle'], near: 11, at: () => FENCINGS.find(f => f.garden.lesson)?.garden, wide: 21, deep: 15, between: true, lasts: 2600, pace: 600 },
  // The old ruin.
  { steps: ['puzzle', 'bench', 'axe', 'wood', 'tablet'], near: 11, at: ruin, wide: 21, deep: 15, between: true, lasts: 2600, pace: 600 },
  // The open ground at the end of the forest path, with the next puzzle.
  { steps: ['garden2'], near: 14, at: () => FENCINGS.find(f => f.garden.id === 'pen')?.garden, wide: 21, deep: 15, lasts: 2600, pace: 600 },
  // Silk between the trees, in the last sun.
  { steps: ['mantis'], near: 16, at: mantis, wide: 27, deep: 18, between: true, lasts: 3600, pace: 700 },
  // Her light is awake, and night falls around it.
  { steps: ['sew'], near: 18, at: mantis, wide: 27, deep: 18, between: true, lasts: 5200, pace: 1100 },
];
/** No view opens with an angry enemy this close. */
const ANGRY = 9;
/** You see this much of a view's width to either side before it lets go of a place that you walk away from. */
const LEAVES = 0.4;

export const guide: StartScreen = app => {
  const { game } = app, fight = fightOf(game), light = new StoryLight(), seen = new Set<Moment>();
  let step: GuideStep | null = null, mine: Look | null = null, over = 0, until = 0;
  const end = () => { if (mine && app.looking === mine) app.look(null); mine = null; };
  return {
    welcome() { end(); firstRoom.outline = firstRoom.room = null; },
    news(news) {
      const { outline = null, room = null } = news as GuideNews, was = step;
      ({ step } = news as GuideNews); Object.assign(firstRoom, { outline, room });
      if (game.intro && step && step !== was) companionOf(game).begins(step);
    },
    frame(now, elapsedMs) {
      if (!game.intro) return;
      const me = game.position;
      light.frame(step, elapsedMs);
      if (mine) {
        // Something else, such as a puzzle, may have taken the view.
        if (app.looking !== mine || now > over || fight.isDown || Math.hypot(me.x - mine.x, me.z - mine.z) > mine.wide * LEAVES) end();
        return;
      }
      if (step === null || now < until || app.looking !== null || fight.isDown || document.body.classList.contains('picking') || game.me === undefined) return;
      until = now + 200;
      for (const moment of MOMENTS) {
        if (seen.has(moment) || !moment.steps.includes(step)) continue;
        const at = moment.at(app);
        if (!at || Math.hypot(at.x - me.x, at.z - me.z) > moment.near || fight.nearest(me.x, me.z, ANGRY, true) !== null) continue;
        seen.add(moment);
        const share = moment.between ? 0.5 : 0, { wide, deep, pace } = moment;
        mine = { x: at.x + (me.x - at.x) * share, z: at.z + (me.z - at.z) * share, wide, deep, pace, opens: true };
        app.look(mine);
        over = now + moment.lasts;
        return;
      }
    },
  };
};
