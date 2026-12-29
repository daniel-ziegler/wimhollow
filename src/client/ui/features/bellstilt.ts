// The edges of the screen turn green while you are poisoned.
// The rest is only on a page made with "DEV=1 SHOW=bellstilt npm run try": one comes by itself, and a few buttons to try it.
import { TRY } from '../../address';
import type { BellstiltNews } from '../../../rules/features/bellstilt-cloud';
import './bellstilt.css';
import { DEV, side, type StartScreen } from './screen';
import { hands } from '../../hands';

const TRYING = DEV && TRY.includes('show=bellstilt');

export const bellstilt: StartScreen = app => {
  const edge = document.createElement('div');
  edge.id = 'poisoned'; document.getElementById('hud')!.prepend(edge);
  const show = (on: boolean) => { edge.classList.toggle('on', on); };
  const poison = {
    welcome() { show(false); },
    news(message: unknown) { const m = message as BellstiltNews; if (m.t === 'sick' && m.who === app.game.you) show(m.left > 0); },
  };
  if (!TRYING) return poison;
  const button = (text: string, act: () => void) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.addEventListener('click', () => { act(); b.blur(); }); side().append(b); return b; };
  const call = () => app.ask('testing', { foe: 'bellstilt' }), sword = () => (app.game.bag.thorn_sword ?? 0) > 0;
  button('Put a wall', () => app.ask('testing', { put: 'wall' }));
  const arm = button('', () => app.ask('testing', sword() ? { empty: true } : { give: 'thorn_sword' }));
  let started = false;
  return {
    ...poison,
    welcome() {
      poison.welcome();
      if (started) return;
      started = true;
      setTimeout(() => { call(); app.say(hands.touch ? 'Tap to walk. Hold Punch to hit. Step aside when it swells up. A hit right as it starts stops the cloud!' : 'Walk with WASD. Hold the mouse to hit. Step aside when it swells up. A hit right as it starts stops the cloud!'); }, 600);
    },
    changed() { arm.textContent = sword() ? 'Weapon: Wooden Sword' : 'Weapon: fists'; },
  };
};
