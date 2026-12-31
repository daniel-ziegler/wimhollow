// Calling the spirit deer, letting it go, and steering it. On its own page for trying only.
import { restWhenAlone } from '../../steed/rest';
import { steed } from '../../steed/ride';
import { TUNES, water } from '../../steed/water';
import { TRY } from '../../address';
import { hands } from '../../hands';
import type { StartScreen } from './screen';

const VIEW = { wide: 13, deep: 18, pace: 380 } as const, AHEAD = 0.1;
export const steedScreen: StartScreen = app => {
  const { game } = app, off = document.createElement('button');
  off.type = 'button'; off.className = 'over'; off.innerHTML = '<kbd aria-hidden="true">E</kbd>'; off.hidden = true; const word = document.createElement('span'); off.append(word);
  Object.assign(off.style, { position: 'fixed', left: '50%', top: 'auto', bottom: 'calc(152px + env(safe-area-inset-bottom))', transform: 'translateX(-50%)' }); if (hands.touch) Object.assign(off.style, { left: 'auto', right: '16px', transform: 'none' });
  off.addEventListener('click', () => { off.blur(); act(); });
  // It points at nothing, so it has no tip like the signs over things.
  const plain = document.createElement('style'); plain.textContent = '#steed-off::before, #steed-off::after { display: none; }'; off.id = 'steed-off'; off.append(plain);
  document.getElementById('hud')!.append(off);
  let ahead = { x: 0, z: 0 }, was = { x: 0, z: 0 }, looks = false, hinted = false;
  const rides = () => steed.mode !== 'free', act = () => { if (rides()) steed.getOff(); else steed.call(game); };
  if (TRY.includes('show=steed')) restWhenAlone(() => steed.placed && !document.getElementById('loading'));
  // For choosing how its steps on a pond sound. Each button plays a few of them.
  if (TRY.includes('show=steed')) {
    const box = document.createElement('div'); box.id = 'steed-water'; { const top = document.createElement('div'); top.textContent = 'On water'; top.style.gridColumn = '1 / -1'; box.append(top); }
    Object.assign(box.style, { position: 'fixed', right: '14px', top: 'calc(112px + env(safe-area-inset-top))', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px', textAlign: 'center', color: '#fff', font: '700 14px/1.3 inherit', textShadow: '0 1px 3px #000a' });
    const all = TUNES.map(tune => { const b = document.createElement('button'); b.type = 'button'; b.textContent = tune; Object.assign(b.style, { padding: '7px 12px', borderRadius: '999px', border: '0', font: 'inherit', fontSize: '14px', color: '#2b2340', cursor: 'pointer', pointerEvents: 'auto' }); b.addEventListener('click', () => { b.blur(); water.pick(tune); show(); water.taste(); }); box.append(b); return b; });
    const show = () => all.forEach((b, i) => { const on = TUNES[i] === water.tune; b.ariaPressed = String(on); b.style.background = on ? '#a9d4f5' : 'var(--button)'; }); show(); document.getElementById('hud')!.append(box);
    for (const type of ['pointerdown', 'keydown']) window.addEventListener(type, () => water.wake(), { capture: true, passive: true });
  }
  return {
    // Nothing else is offered on this page, so that E always does the same.
    offer() { return { word: word.textContent ?? '', name: 'the spirit deer', far: 0, at: { x: game.position.x, y: 2, z: game.position.z }, sign: off, use: act }; },
    steer(move) { if (!rides()) return move; steed.steer(move); return null; },
    press: () => rides(),
    second: rides, key: code => rides() && (code === 'Space' || code.startsWith('Shift')),
    frame(_now, elapsed) {
      const says = rides() ? 'Get off' : 'Summon'; if (word.textContent !== says) { word.textContent = says; off.ariaLabel = rides() ? 'Get off the spirit deer' : 'Summon the spirit deer'; }
      off.hidden = !steed.placed || steed.mode === 'down' || steed.leaving;
      if (!hinted && steed.placed && !document.getElementById('loading')) { hinted = true; app.say(hands.touch ? 'Tap “Summon” to call your spirit deer, standing or walking.' : 'Press E to call your spirit deer, standing or walking.'); }
      if (!rides()) { if (looks) app.look(null); looks = false; ahead = { x: 0, z: 0 }; return; }
      // By how it really gets on, so that the view doesn't run off when something is in its way.
      const k = 1 - Math.exp(-elapsed / 300), over = 1000 / Math.max(elapsed, 4); if (!looks) was = { x: steed.x, z: steed.z }; looks = true;
      ahead.x += ((steed.x - was.x) * over - ahead.x) * k; ahead.z += ((steed.z - was.z) * over - ahead.z) * k; was = { x: steed.x, z: steed.z };
      const late = VIEW.pace / 1000 + AHEAD; app.look({ x: steed.x + ahead.x * late, z: steed.z + ahead.z * late, ...VIEW, wide: innerWidth < 600 ? 8 : VIEW.wide });
    },
  };
};
