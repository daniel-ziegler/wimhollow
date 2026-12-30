// Getting on and off the spirit deer, and steering it. On its own page for trying only.
import { RIDE, steed } from '../../steed/ride';
import { TAILS } from '../../steed/tails';
import { hands } from '../../hands';
import type { StartScreen } from './screen';

const VIEW = { wide: 13, deep: 18, pace: 380 } as const, AHEAD = 0.1;
export const steedScreen: StartScreen = app => {
  const { game } = app, off = document.createElement('button');
  off.type = 'button'; off.className = 'over'; off.innerHTML = '<kbd aria-hidden="true">E</kbd>Get off'; off.ariaLabel = 'Get off'; off.hidden = true;
  Object.assign(off.style, { position: 'fixed', left: '50%', top: 'auto', bottom: 'calc(152px + env(safe-area-inset-bottom))', transform: 'translateX(-50%)' }); if (hands.touch) Object.assign(off.style, { left: 'auto', right: '16px', transform: 'none' });
  off.addEventListener('click', () => { off.blur(); steed.getOff(); });
  document.getElementById('hud')!.append(off);
  // Its tails to choose from.
  const row = document.createElement('div'), picks = TAILS.map((tail, i) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'over'; b.textContent = tail.name; Object.assign(b.style, { position: 'relative', transform: 'none', margin: '0', whiteSpace: 'nowrap', ...(innerWidth < 760 && { fontSize: '14px', padding: '6px 11px' }) }); b.addEventListener('click', () => { b.blur(); steed.tail = i; mark(); }); row.append(b); return b; });
  const mark = () => picks.forEach((b, i) => { b.ariaPressed = String(i === steed.tail); b.style.opacity = i === steed.tail ? '1' : '0.62'; });
  const plain = document.createElement('style'); plain.textContent = '#steed-tails .over::after { display: none; }'; row.append(plain); row.id = 'steed-tails'; row.ariaLabel = 'Tail'; Object.assign(row.style, { position: 'fixed', left: '50%', top: innerWidth < 760 ? 'calc(176px + env(safe-area-inset-top))' : 'calc(12px + env(safe-area-inset-top))', transform: 'translateX(-50%)', display: 'flex', gap: '8px', zIndex: '5' }); mark(); document.getElementById('hud')!.append(row);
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
