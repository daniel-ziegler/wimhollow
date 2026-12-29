// The end of the alpha: E at the lantern tower in the ruined market, what Wim remembers once the old people are back, and the screen that thanks for playing. After it the game goes on. The rules are in rules/features/tower.ts.
import type { TowerNews } from '../../../rules/features/tower';
import type { WimLineId } from '../../../rules/wim-lines';
import { companionOf } from '../../companion';
import { hearTower, SHINES, towerOf, towerStageOf } from '../../tower';
import { wimText } from '../../wim-lines';
import type { StartScreen } from './screen';
import './tower.css';

/** From how far away you can light it, in tiles from its middle. */
const REACH = 3.2;
/** What Wim says, one after the other. */
const LINES: readonly WimLineId[] = ['tower.know', 'tower.big'];
/** Milliseconds: when Wim begins, after all of them are there, how long it waits between the two and before the last screen, how long that takes no press, so that a click in the world doesn't close it, and when it comes even if Wim is held up. */
const SAYS = SHINES.spirits + SHINES.apart * 4 + SHINES.fades + 300, PAUSE = 700, STAYS = 1200, LATEST = 45_000;
/** How much of the square shows meanwhile, in tiles. */
const VIEW = { wide: 15, deep: 16, pace: 900 } as const;

export const tower: StartScreen = app => {
  const { game } = app, wim = companionOf(game), all = document.createElement('div');
  all.id = 'thanks'; all.hidden = true;
  all.setAttribute('role', 'dialog'); all.setAttribute('aria-modal', 'true'); all.setAttribute('aria-labelledby', 'thanks-title');
  all.innerHTML = '<div><p>The market is warm again.</p><p>Far off, among the flowers, something turns over in its sleep.</p><h2 id="thanks-title">Thank you for playing!</h2><button type="button">Keep playing</button></div>';
  document.getElementById('hud')!.append(all);
  const button = all.querySelector('button')!;
  /** When it was lit for you, how many lines Wim has begun, since when it has been quiet, and when the screen came. */
  let began: number | null = null, line = 0, quiet: number | null = null, opened = 0, looks = false;
  const back = () => { if (looks) app.look(null); looks = false; };
  const open = () => { began = null; opened = performance.now(); all.hidden = false; window.dispatchEvent(new Event('blur')); /* lets go of every key and press */ button.focus({ preventScroll: true }); };
  const close = () => { if (all.hidden || performance.now() - opened < STAYS) return; all.hidden = true; button.blur(); back(); };
  button.addEventListener('click', close);
  // No key reaches the world behind it.
  addEventListener('keydown', e => {
    if (all.hidden || e.ctrlKey || e.metaKey || e.altKey || e.key === 'Tab') return;
    e.stopImmediatePropagation(); e.preventDefault();
    if (!e.repeat && /^(Enter|NumpadEnter|Space|Escape|KeyE)$/.test(e.code)) close();
  }, true);
  const still = () => !all.hidden;
  return {
    welcome() { hearTower(game, null); began = null; all.hidden = true; back(); },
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
