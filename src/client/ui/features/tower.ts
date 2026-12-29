// The end of the alpha: E at the lantern tower in the ruined market, what Wim remembers once the old people are back, and the screen that thanks for playing (ui/finished.ts). After it the game goes on. The rules are in rules/features/tower.ts.
import type { TowerNews } from '../../../rules/features/tower';
import type { WimLineId } from '../../../rules/wim-lines';
import { companionOf } from '../../companion';
import { hearTower, SHINES, towerOf, towerStageOf } from '../../tower';
import { wimText } from '../../wim-lines';
import { query } from '../../address';
import { finishedScreen, type Finished } from '../finished';
import type { StartScreen } from './screen';

/** From how far away you can light it, in tiles from its middle. */
const REACH = 3.2;
/** What Wim says, one after the other. */
const LINES: readonly WimLineId[] = ['tower.know', 'tower.big'];
/** Milliseconds: when Wim begins, after all of them are there, how long it waits between the two and before the last screen, and when it comes even if Wim is held up. */
const SAYS = SHINES.spirits + SHINES.apart * 4 + SHINES.fades + 300, PAUSE = 700, LATEST = 45_000;
/** How much of the square shows meanwhile, in tiles. */
const VIEW = { wide: 15, deep: 16, pace: 900 } as const;

export const tower: StartScreen = app => {
  const { game } = app, wim = companionOf(game);
  /** When it was lit for you, how many lines Wim has begun, and since when it has been quiet. */
  let began: number | null = null, line = 0, quiet: number | null = null, looks = false;
  const back = () => { if (looks) app.look(null); looks = false; };
  /** Made only where it is needed: on the larger market another ending opens it, see mending.ts. */
  let last: Finished | null = null;
  const screen = () => last ??= finishedScreen(['The market is warm again.', 'Far off, among the flowers, something turns over in its sleep.'], back);
  const open = () => { began = null; screen().open(); };
  const still = () => last?.shown === true;
  return {
    welcome() { hearTower(game, null); began = null; last?.hide(); back(); /* /?stage=ending&finished */ if (query.has('finished') && game.land.map.market !== 'large') open(); },
    news(news) {
      const { stage, now } = news as TowerNews;
      hearTower(game, stage);
      if (now && stage === 'lit') { began = performance.now(); line = 0; quiet = null; }
    },
    frame(now) {
      if (began === null) return;
      const at = towerOf(game), ms = now - began;
      if (at && !looks) { looks = true; app.look({ x: at.x, z: at.z, ...VIEW }); }
      if (ms > LATEST) { open(); return; }
      if (ms < SAYS) return;
      if (line > 0 && wim.words) { quiet = null; return; }
      quiet ??= now;
      if (line > 0 && now - quiet < PAUSE) return;
      if (line === LINES.length) { open(); return; }
      if (!wim.here) return;
      wim.remarks({ text: wimText(LINES[line++]!), needs: [] }); quiet = null;
    },
    offer() {
      const at = towerStageOf(game) === 'ready' ? towerOf(game) : null;
      if (!at || at.state.lit === true) return null;
      const far = Math.hypot(at.x - game.position.x, at.z - game.position.z);
      return far > REACH ? null : { word: 'Light', name: 'Old lantern tower', far: Math.max(0, far - 1.2), at: { x: at.x, y: 2.6, z: at.z }, thing: at.id, use: () => app.ask('tower', { light: true }) };
    },
    still, press: still, second: still, key: still,
  };
};
