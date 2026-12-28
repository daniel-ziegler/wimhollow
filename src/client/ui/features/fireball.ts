// The Fireball button, which fills up again after each one. The right mouse button and the comma key do the same.
import { TRY } from '../../address';
import { fireballsOf } from '../../fireball';
import './fireball.css';
import { isPendantKey } from './abilities';
import { clickless, keyAim, side, type StartScreen } from './screen';

/** On a page made for trying the pendant. */
const TRYING = TRY.includes('show=pendant');

export const fireball: StartScreen = app => {
  const mine = fireballsOf(app.game), button = document.createElement('button');
  button.id = 'fireball'; button.type = 'button'; button.hidden = true; button.innerHTML = '<span>Fireball</span><kbd>Right click</kbd><kbd>or comma</kbd>';
  const go = (now: number) => { const ask = mine.throw(now); if (ask) app.ask('fireball', ask); };
  const press = (to: { x: number; z: number } | null) => { const now = performance.now(); mine.want(now, to); go(now); };
  button.addEventListener('pointerdown', e => { e.preventDefault(); press(null); });
  button.addEventListener('click', e => { if (e.detail === 0) press(null); button.blur(); });
  button.addEventListener('contextmenu', e => e.preventDefault());
  document.getElementById('hud')!.append(button);
  // With gear, the right mouse button and the comma key are for the off-hand, and a pendant has Shift. F is there because Windows asks about Sticky Keys after five times Shift.
  const { gear } = app.game;
  if (gear) button.querySelectorAll('kbd').forEach((key, i) => { key.textContent = ['Shift', 'or F'][i]!; });

  let wear: HTMLButtonElement | null = null, given = false;
  if (TRYING) {
    const add = (text: string, act: () => void) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.addEventListener('click', () => { act(); b.blur(); }); side().append(b); return b; };
    wear = add('', () => app.ask('gear', mine.has ? { off: 'pendant' } : { wear: 'fire_pendant' }));
    add('Call an imp', () => app.ask('testing', { foe: 'imp' }));
  }

  let ready = true;
  return {
    welcome() { mine.welcome(); if (TRYING && !given) { given = true; setTimeout(() => app.ask('testing', { give: 'fire_pendant' }), 700); } },
    changed() { button.hidden = !mine.has; if (wear) wear.textContent = mine.has ? 'Fire Pendant: on' : 'Fire Pendant: off'; },
    key(code) { if (!(gear ? isPendantKey(code) : code === 'Comma') || !mine.has || clickless()) return false; press(keyAim(app)); return true; },
    second(x, z) { if (gear || !mine.has) return false; press({ x, z }); return true; },
    frame(now) {
      go(now);
      const charge = mine.charge(now), is = charge >= 1;
      // With gear, the slot shows it, see abilities.ts.
      if (gear) return;
      if (!is || !ready) button.style.setProperty('--full', String(charge));
      if (is === ready) return;
      ready = is;
      button.classList.toggle('waiting', !is);
      if (is) button.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.16)' }, { transform: 'scale(1)' }], 260);
    },
  };
};
