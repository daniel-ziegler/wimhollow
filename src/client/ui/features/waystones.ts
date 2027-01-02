// A click on a waystone without power, or E beside it, says so. A click on one on the map: you dissolve into blue light, the screen goes light for a moment, and you come together again beside the stone. The rules are in rules/features/waystones.ts, and view/features/waystones.ts draws the light.
import { DISSOLVES, RETURNS, type WaystoneNews } from '../../../rules/features/waystones';
import { isWaystoneId, waystoneOf } from '../../../rules/waystones';
import type { Thing } from '../../../rules/things';
import { query } from '../../address';
import { goesSoon } from '../../bound';
import { fightOf } from '../../fight';
import { hearWaystones, TRAVEL, travelsIn, waystonesOf } from '../../waystones';
import { WHOLE } from '../../played';
import type { StartScreen } from './screen';
import './waystones.css';

/** How long the screen takes to close before you go, how long the land there gets to be drawn, and when it opens in any case, in milliseconds. */
const SHUTS_MS = 260, DRAWS_MS = 250, OPENS_MS = 2500;

/** In tiles: how close E works, from how far away a click on one does, and with an angry enemy how close a click fights. */
const BESIDE = 2.4, SEEN = 14, ANGRY = 5;
/** The way to the camera along the ground. A click on a stone lands on the ground behind it, up to so far away, and so far to each side. */
const DOWN = { x: 0.6691, z: 0.7431 }, BEHIND = 2.2, ASIDE = 0.8;
/** Wherever the map shows all of the land (client/played.ts), everyone can go to every waystone from the start, but never in a world that people play in. `?unpowered` in the address leaves them as players have them, and so does a map that hides what nobody has seen because it would mark all of them there. */
const ALL = WHOLE && !query.has('unpowered');
const UNPOWERED = 'This isn’t fully powered yet. Ondalo may be able to help.';

export const waystones: StartScreen = app => {
  const { game } = app, blink = document.createElement('div'), travels = travelsIn(game);
  let gone = 0, shuts = 0, asked = !ALL;
  blink.id = 'waystone-blink'; blink.hidden = true;
  document.getElementById('hud')!.prepend(blink);
  const opens = () => { clearTimeout(gone); clearTimeout(shuts); gone = 0; blink.classList.remove('shuts'); };
  const shut = () => { blink.hidden = false; void blink.offsetWidth; blink.classList.add('shuts'); };
  blink.addEventListener('transitionend', () => { if (!gone) blink.hidden = true; });
  TRAVEL.to = id => { if (!gone && !fightOf(game).isDown && !travels.has(game.you)) app.ask('waystones', { go: id }); };
  const away = (at: { x: number; z: number }) => Math.hypot(at.x - game.position.x, at.z - game.position.z);
  /** The closest one that you can't travel to, if you could click on it from here. */
  const unpowered = () => {
    let best: Thing | null = null;
    for (const stone of game.land.ofKind('waystone')) {
      const id = stone.state.stone;
      if (away(stone) < (best ? away(best) : SEEN) && isWaystoneId(id) && !waystoneOf(id).free && !waystonesOf(game).bought.has(id)) best = stone;
    }
    return best;
  };
  const isBusy = () => fightOf(game).isDown || fightOf(game).nearest(game.position.x, game.position.z, ANGRY, true) !== null;
  const click = (x: number, z: number) => {
    const stone = unpowered();
    if (!stone || isBusy()) return false;
    const dx = x - stone.x, dz = z - stone.z, behind = -(dx * DOWN.x + dz * DOWN.z);
    if (behind < -0.6 || behind > BEHIND || Math.abs(dx * DOWN.z - dz * DOWN.x) > ASIDE) return false;
    app.say(UNPOWERED);
    return true;
  };
  return {
    press: click, tap: click,
    offer() {
      const stone = unpowered(), far = stone ? away(stone) : Infinity;
      return !stone || far > BESIDE || isBusy() ? null : { word: 'Touch', name: 'Waystone', far, at: { x: stone.x, y: 2.1, z: stone.z }, thing: stone.id, use: () => app.say(UNPOWERED) };
    },
    welcome() { opens(); travels.clear(); asked = !ALL; },
    news(news) {
      const heard = news as WaystoneNews, now = performance.now();
      // A page that runs its own world hears this before it can send anything, so it asks right after.
      if ('lit' in heard) { hearWaystones(game, heard); if (!asked) { asked = true; setTimeout(() => app.ask('waystones', { all: true })); } return; }
      if (!('who' in heard)) return;
      const you = heard.who === game.you, arrives = heard.now === 'arrives';
      // You wait until the screen is open again.
      // A friend is hidden until they are shown in their new place, which takes longer on a bad connection than the first third of this.
      const way = { arrives, at: arrives && you ? Infinity : arrives ? now + Math.max(0, game.showsLate - RETURNS * 0.25) : now };
      travels.set(heard.who, way);
      if (!you) return;
      if (heard.to) goesSoon(game, heard.to, DISSOLVES);
      // Drawing a new place for the first time can take a slow computer a second. So it opens only once you are drawn there, or the old place would show once more.
      const from = game.me && { ...game.me.shown }, began = now;
      const after = (pictures: number) => {
        const moved = !from || !game.me || Math.hypot(game.me.shown.x - from.x, game.me.shown.z - from.z) > 2 || performance.now() - began > 800;
        if (pictures) requestAnimationFrame(() => after(moved ? pictures - 1 : pictures)); else setTimeout(() => { way.at = performance.now(); opens(); }, DRAWS_MS);
      };
      if (arrives) after(3); else { shuts = window.setTimeout(shut, DISSOLVES - SHUTS_MS); gone = window.setTimeout(opens, OPENS_MS); }
    },
    still() { const way = travels.get(game.you); return !!way && performance.now() - way.at < (way.arrives ? RETURNS * 0.7 : OPENS_MS); },
  };
};
