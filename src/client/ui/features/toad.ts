// The Wartlock's health. Hearts and blows are in combat.ts.
import './toad.css';
import { actName, type ToadNews } from '../../../rules/features/toad';
import { side, type StartScreen } from './screen';

/** On a page made for trying things, unless that page shows something else. */
const HOME = /show=(wartlock|pendant)/.test(__TRY__), TRYING = HOME || (__TRY__ !== '' && !__TRY__.includes('show='));
/** Its health shows for whoever is this near, in tiles. */
const NEAR = 13;

export const toad: StartScreen = app => {
  const bar = document.createElement('div');
  bar.id = 'toad-bar'; bar.hidden = true; bar.innerHTML = '<strong>The Wartlock</strong><div class="health"><b></b><i></i></div><div class="stagger"><i></i></div>';
  document.getElementById('hud')!.append(bar);
  const [fill, stagger] = bar.querySelectorAll('i') as unknown as [HTMLElement, HTMLElement];
  const name = bar.querySelector('strong')!;
  /** What the last blows took stays pale for a moment. */
  const lost = bar.querySelector('b')!;
  let before = 0, calming = false;
  const button = (text: string, act: () => void) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.addEventListener('click', () => { act(); b.blur(); }); side().append(b); return b; };
  const wake = () => app.ask('testing', { boss: true }), call = TRYING && !HOME ? button('Call the Wartlock', wake) : null;
  const again = HOME ? button('Bring it back', () => app.ask('testing', { boss: 'home' })) : null;
  if (again) again.hidden = true;

  // Only on a page made for trying things: it comes by itself, you can change weapons, and it says how long you took.
  let started = false, since = 0;
  const sword = () => app.game.worn.weapon !== null;
  const arm = TRYING ? button('', () => app.ask('gear', sword() ? { off: 'weapon' } : { wear: 'thorn_sword' })) : null;
  let players = 1;
  const crowd = TRYING ? button('Players: 1', () => { players = players % 3 + 1; crowd!.textContent = `Players: ${players}`; app.ask('testing', { helpers: players - 1 }); }) : null;
  const begin = () => {
    if (!TRYING || started) return;
    started = true;
    for (const give of ['thorn_sword', 'leather_boots']) app.ask('testing', { give });
    if (!HOME) wake();
    app.say((HOME ? 'The Wartlock lives here. ' : '') + (matchMedia('(pointer: coarse)').matches ? 'Tap to walk. Hold Punch to hit. Dash out of the way!' : 'Walk with WASD. Hold the mouse to hit. Space dashes out of the way!'));
  };
  const show = (on: boolean) => { bar.hidden = !on; if (call) call.hidden = on; };
  return {
    welcome() { show(false); since = 0; setTimeout(begin, 600); },
    changed() { if (arm) arm.textContent = sword() ? 'Weapon: Thorn Sword' : 'Weapon: fists'; },
    news(news) {
      const m = news as ToadNews;
      if (m.t === 'toad') {
        show(Math.hypot(m.x - app.game.position.x, m.z - app.game.position.z) < NEAR);
        if (again) again.hidden = true;
        fill.style.width = lost.style.width = `${(m.health / m.full) * 100}%`;
        const stunned = actName(m.act) === 'dizzy';
        stagger.style.width = `${m.stagger * 100}%`;
        name.textContent = stunned ? 'Stunned!' : 'The Wartlock';
        // It only goes down by itself when nobody has hit it for a while.
        bar.classList.toggle('calming', !stunned && m.stagger > 0 && (m.stagger < before || (calming && m.stagger === before)));
        calming = bar.classList.contains('calming'); before = m.stagger;
        bar.classList.toggle('dizzy', stunned);
        if (m.health === m.full) since = 0;
      } else if (m.t === 'hit') {
        since ||= performance.now();
        if (!m.blocked) bar.firstElementChild!.nextElementSibling!.animate([{ transform: 'scale(1.04, 1.7)' }, { transform: 'none' }], 180);
      }
      else if (m.t === 'beaten' && TRYING) app.say(`You beat the Wartlock in ${Math.round((performance.now() - since) / 1000)} seconds!`);
      else if (m.t === 'gone') { show(false); since = 0; if (again) again.hidden = false; }
    },
  };
};
