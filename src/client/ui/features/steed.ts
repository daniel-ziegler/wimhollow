// Getting on and off the spirit deer, and steering it. On its own page for trying only.
import { RIDE, steed } from '../../steed/ride';
import { hands } from '../../hands';
import type { StartScreen } from './screen';

const VIEW = { wide: 13, deep: 18, pace: 380 } as const, AHEAD = 0.1;
export const steedScreen: StartScreen = app => {
  const { game } = app, off = document.createElement('button');
  off.type = 'button'; off.className = 'over'; off.innerHTML = '<kbd aria-hidden="true">E</kbd>Get off'; off.ariaLabel = 'Get off'; off.hidden = true;
  Object.assign(off.style, { position: 'fixed', left: '50%', top: 'auto', bottom: 'calc(152px + env(safe-area-inset-bottom))', transform: 'translateX(-50%)' }); if (hands.touch) Object.assign(off.style, { left: 'auto', right: '16px', transform: 'none' });
  off.addEventListener('click', () => { off.blur(); steed.getOff(); });
  // It points at nothing, so it has no tip like the signs over things.
  const plain = document.createElement('style'); plain.textContent = '#steed-off::before, #steed-off::after { display: none; }'; off.id = 'steed-off'; off.append(plain);
  document.getElementById('hud')!.append(off);
  let ahead = { x: 0, z: 0 }, was = { x: 0, z: 0 }, looks = false, hinted = false;
  const rides = () => steed.mode !== 'free';
  return {
    offer() {
      if (steed.mode === 'on' && !steed.leaving) return { word: 'Get off', name: 'the spirit deer', far: 0, at: { x: steed.x, y: 2, z: steed.z }, sign: off, use: () => steed.getOff() };
      // On the way up or down, nothing else is offered.
      if (rides()) return { word: 'Get off', name: 'the spirit deer', far: 0, at: { x: steed.x, y: 2, z: steed.z }, sign: off, use: () => {} };
      if (!steed.placed) return null;
      const far = steed.far(game.position);
      return far < RIDE.near ? { word: 'Ride', name: 'the spirit deer', far: Math.min(far, 0.5), at: { x: steed.x, y: 2.15, z: steed.z }, use: () => steed.getOn(game) } : null;
    },
    steer(move) { if (!rides()) return move; steed.steer(move); return null; },
    // A tap on the deer gets on it from right beside it.
    tap(x, z) { if (steed.mode === 'free' && steed.far({ x, z }) < 1.3 && steed.far(game.position) < RIDE.near) { steed.getOn(game); return true; } return false; },
    press(x, z) { if (rides()) return true; if (steed.far({ x, z }) < 1.3 && steed.far(game.position) < RIDE.near) { steed.getOn(game); return true; } return false; },
    second: rides, key: code => rides() && (code === 'Space' || code.startsWith('Shift')),
    frame(_now, elapsed) {
      off.hidden = !(steed.mode === 'on' && !steed.leaving);
      if (!hinted && steed.placed && !document.getElementById('loading')) { hinted = true; app.say(hands.touch ? 'Tap “Ride” beside the deer to climb on.' : 'Press E beside the deer to climb on.'); }
      if (!rides()) { if (looks) app.look(null); looks = false; ahead = { x: 0, z: 0 }; was = { x: steed.x, z: steed.z }; return; }
      // By how it really gets on, so that the view doesn't run off when something is in its way.
      const k = 1 - Math.exp(-elapsed / 300), over = 1000 / Math.max(elapsed, 4); looks = true;
      ahead.x += ((steed.x - was.x) * over - ahead.x) * k; ahead.z += ((steed.z - was.z) * over - ahead.z) * k; was = { x: steed.x, z: steed.z };
      const late = VIEW.pace / 1000 + AHEAD; app.look({ x: steed.x + ahead.x * late, z: steed.z + ahead.z * late, ...VIEW, wide: innerWidth < 600 ? 8 : VIEW.wide });
    },
  };
};
