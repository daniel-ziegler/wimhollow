// Calling the spirit deer, letting it go, and steering it. Whoever bought it from the old spirit has a round button for it, and V. On its own page for trying (SHOW=steed) it is a button over the bar, and E.
import { restWhenAlone } from '../../steed/rest';
import type { SteedNews } from '../../../rules/features/steed';
import { fightOf } from '../../fight';
import { hearSteed, ownsSteed, steed } from '../../steed/ride';
import { TUNES, water } from '../../steed/water';
import { TRY } from '../../address';
import { hands } from '../../hands';
import type { StartScreen } from './screen';
import { mapShop } from './weapon-maps';
import deer from './spirit-deer.webp';
import './steed.css';

const VIEW = { wide: 13, deep: 18, pace: 380 } as const, AHEAD = 0.1;
/** It doesn't come while an angry enemy is this close, in tiles. */
const ANGRY = 8;
const TRIES = TRY.includes('show=steed');
export const steedScreen: StartScreen = app => {
  const { game } = app, fight = fightOf(game), round = document.createElement('button'), off = document.createElement('button');
  off.type = 'button'; off.className = 'over'; off.innerHTML = '<kbd aria-hidden="true">E</kbd>'; off.hidden = true; const word = document.createElement('span'); off.append(word);
  Object.assign(off.style, { position: 'fixed', left: '50%', top: 'auto', bottom: 'calc(152px + env(safe-area-inset-bottom))', transform: 'translateX(-50%)' }); if (hands.touch) Object.assign(off.style, { left: 'auto', right: '16px', transform: 'none' });
  off.addEventListener('click', () => { off.blur(); act(); });
  // It points at nothing, so it has no tip like the signs over things.
  const plain = document.createElement('style'); plain.textContent = '#steed-off::before, #steed-off::after { display: none; }'; off.id = 'steed-off'; off.append(plain);
  document.getElementById('hud')!.append(off);
  round.type = 'button'; round.id = 'steed'; round.hidden = true; round.innerHTML = `<img src="${deer}" alt=""><kbd>V</kbd>`; round.setAttribute('aria-label', 'Call the spirit deer'); round.addEventListener('click', () => { round.blur(); act(); });
  document.getElementById('hud')!.append(round);
  // The page for trying has no old spirit and no rules for the deer.
  if (!TRIES) steed.tells = at => app.ask('steed', at);
  const fights = () => fight.isDown || fight.nearest(game.position.x, game.position.z, ANGRY, true) !== null;
  let known = false;
  let ahead = { x: 0, z: 0 }, was = { x: 0, z: 0 }, looks = false, hinted = false;
  const rides = () => steed.rides, act = () => { if (rides()) steed.getOff(); else if (!ownsSteed(game)) return; else if (fights()) app.say('The spirit deer stays away while you fight.'); else { steed.hide(); steed.call(game); } };
  if (TRIES) restWhenAlone(() => steed.placed && !document.getElementById('loading'));
  // For choosing how its steps on a pond sound. Each button plays a few of them.
  if (TRIES) {
    const box = document.createElement('div'); box.id = 'steed-water'; box.append('On water');
    Object.assign(box.style, { position: 'fixed', right: '14px', top: 'calc(112px + env(safe-area-inset-top))', display: 'grid', gap: '6px', textAlign: 'center', color: '#fff', font: '700 14px/1.3 inherit', textShadow: '0 1px 3px #000a' });
    const all = TUNES.map(tune => { const b = document.createElement('button'); b.type = 'button'; b.textContent = tune; Object.assign(b.style, { padding: '7px 12px', borderRadius: '999px', border: '0', font: 'inherit', fontSize: '14px', color: '#2b2340', cursor: 'pointer', pointerEvents: 'auto' }); b.addEventListener('click', () => { b.blur(); water.pick(tune); show(); water.taste(); }); box.append(b); return b; });
    const show = () => all.forEach((b, i) => { const on = TUNES[i] === water.tune; b.ariaPressed = String(on); b.style.background = on ? '#a9d4f5' : 'var(--button)'; }); show(); document.getElementById('hud')!.append(box);
    for (const type of ['pointerdown', 'keydown']) window.addEventListener(type, () => water.wake(), { capture: true, passive: true });
  }
  return {
    welcome() { steed.end(); steed.hide(); known = false; hearSteed(game, TRIES); },
    news(news) {
      const now = news as SteedNews;
      if ('back' in now) { steed.end(); return; }
      // Bought right now, so that they learn how to call it.
      if (now.own && known && !TRIES) app.say(hands.touch ? 'It is yours! Tap its round button to ride it.' : 'It is yours! Press V to ride it.');
      known = true; hearSteed(game, now.own); mapShop.draw();
    },
    // Nothing else is offered on this page, so that E always does the same.
    offer() { return !TRIES || !steed.placed ? null : { word: word.textContent ?? '', name: 'the spirit deer', far: 0, at: { x: game.position.x, y: 2, z: game.position.z }, sign: off, use: act }; },
    steer(move) { if (!rides()) return move; steed.steer(move); return null; },
    press: () => rides(),
    second: rides, key(code) { if (code === 'KeyV' && ownsSteed(game) && !TRIES) { act(); return true; } return rides() && (code === 'Space' || code.startsWith('Shift')); },
    frame(_now, elapsed) {
      const says = rides() ? 'Get off' : 'Summon'; if (word.textContent !== says) { word.textContent = says; off.ariaLabel = rides() ? 'Get off the spirit deer' : 'Summon the spirit deer'; }
      if (fight.isDown && rides()) steed.end();
      round.hidden = TRIES || !ownsSteed(game); round.classList.toggle('rides', rides()); round.classList.toggle('rests', !rides() && fights());
      off.hidden = !TRIES || !steed.placed || steed.mode === 'down' || steed.leaving;
      if (TRIES && !hinted && steed.placed && !document.getElementById('loading')) { hinted = true; app.say(hands.touch ? 'Tap “Summon” to call your spirit deer, standing or walking.' : 'Press E to call your spirit deer, standing or walking.'); }
      if (!rides()) { if (looks) app.look(null); looks = false; ahead = { x: 0, z: 0 }; return; }
      // By how it really gets on, so that the view doesn't run off when something is in its way.
      const k = 1 - Math.exp(-elapsed / 300), over = 1000 / Math.max(elapsed, 4); if (!looks) was = { x: steed.x, z: steed.z }; looks = true;
      ahead.x += ((steed.x - was.x) * over - ahead.x) * k; ahead.z += ((steed.z - was.z) * over - ahead.z) * k; was = { x: steed.x, z: steed.z };
      const late = VIEW.pace / 1000 + AHEAD; app.look({ x: steed.x + ahead.x * late, z: steed.z + ahead.z * late, ...VIEW, wide: innerWidth < 600 ? 8 : VIEW.wide });
    },
  };
};
