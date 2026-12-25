// Only on a page made with "DEV=1 SHOW=bellstilt npm run try": one comes by itself, and a few buttons to try it.
import { DEV, side, type StartScreen } from './screen';

const TRYING = DEV && __TRY__.includes('show=bellstilt');

export const bellstilt: StartScreen = app => {
  if (!TRYING) return {};
  const button = (text: string, act: () => void) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.addEventListener('click', () => { act(); b.blur(); }); side().append(b); return b; };
  const call = () => app.ask('testing', { foe: 'bellstilt' }), sword = () => (app.game.bag.thorn_sword ?? 0) > 0;
  button('Call a Bellstilt', call);
  button('Put a wall', () => app.ask('testing', { put: 'wall' }));
  const arm = button('', () => app.ask('testing', sword() ? { empty: true } : { give: 'thorn_sword' }));
  let started = false;
  return {
    welcome() {
      if (started) return;
      started = true;
      setTimeout(() => { call(); app.say(matchMedia('(pointer: coarse)').matches ? 'Tap to walk. Hold Punch to hit. A hit during its warning stops the cloud!' : 'Walk with WASD. Hold the mouse to hit. A hit during its warning stops the cloud!'); }, 600);
    },
    changed() { arm.textContent = sword() ? 'Weapon: Thorn Sword' : 'Weapon: fists'; },
  };
};
