// The Wartlock's health. Hearts and blows are in combat.ts.
import { TRY } from '../../address';
import { bossGone, bossIs } from '../../boss-music';
import './toad.css';
import { actName, bodiesOf, isTucked, TOAD, type ToadNews } from '../../../rules/features/toad';
import { REWARD } from '../../../rules/features/outfits';
import { isReady } from '../../view/wear';
import { showVictory } from '../victory';
import { side, type StartScreen } from './screen';
import { hands } from '../../hands';

/** On a page made for trying things, unless that page shows something else. */
const HOME = /show=(wartlock|pendant)/.test(TRY), TRYING = HOME || (__TRY__ !== '' && !TRY.includes('show='));
/** Its health shows for whoever is this near, in tiles. */
const NEAR = 13;

export const toad: StartScreen = app => {
  const bar = document.createElement('div');
  bar.id = 'toad-bar'; bar.hidden = true; bar.innerHTML = '<strong>The Wartlock</strong><div class="health"><b></b><i></i></div><div class="stagger"><i></i></div>';
  document.getElementById('hud')!.append(bar);
  const [fill, stagger] = bar.querySelectorAll('i') as unknown as [HTMLElement, HTMLElement];
  const name = bar.querySelector('strong')!;
  // Its name across the screen when the fight begins.
  const title = document.createElement('div');
  title.className = 'boss-title'; title.hidden = true; title.setAttribute('role', 'status');
  title.innerHTML = '<span>Boss fight</span><strong>The Wartlock</strong>';
  document.getElementById('hud')!.append(title);
  let rising = false, named = 0;
  /** The same class as for the other bosses (bosses.css): no signs over the buttons while the camera shows it. */
  const rises = (now: boolean) => { rising = now; document.body.classList.toggle('boss-rises', now); };
  const calm = () => { if (rising) { app.look(null); rises(false); } title.hidden = true; clearTimeout(named); };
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
  const arm = TRYING ? button('', () => { if (app.game.bag.thorn_sword) app.ask('gear', sword() ? { off: 'weapon' } : { wear: 'thorn_sword' }); else app.ask('testing', { give: 'thorn_sword' }); }) : null;
  let players = 1;
  const crowd = TRYING ? button('Players: 1', () => { players = players % 3 + 1; crowd!.textContent = `Players: ${players}`; app.ask('testing', { helpers: players - 1 }); }) : null;
  const begin = () => {
    if (!TRYING || started) return;
    started = true;
    app.ask('testing', { give: 'leather_boots' });
    if (!HOME) { app.ask('testing', { give: 'thorn_sword' }); wake(); }
    app.say(TRY.includes('show=pendant') ? (hands.touch ? 'Press Fireball to throw one!' : 'Right click throws a fireball!') + ' Call an imp with the button on the left, or take the sword to the big shell nearby.' : HOME ? 'There’s a big shell nearby. Take a look, and then take the sword with the button on the left.' : (hands.touch ? 'Tap to walk. Hold Punch to hit. Dash out of the way!' : 'Walk with WASD. Hold the mouse to hit. Space dashes out of the way!'));
  };
  const show = (on: boolean) => { bar.hidden = !on; if (call) call.hidden = on; };
  return {
    welcome() { calm(); show(false); since = 0; setTimeout(begin, 600); },
    changed() { if (arm) arm.textContent = HOME && !sword() ? 'Take the Wooden Sword' : sword() ? 'Weapon: Wooden Sword' : 'Weapon: fists'; },
    news(news) {
      const m = news as ToadNews;
      if (m.t === 'toad') {
        // The browser walks you by the same rules as the server, so it has to know what is in the way.
        app.game.land.setBodies('toad', bodiesOf({ x: m.x, z: m.z, act: actName(m.act) }));
        const act = actName(m.act), near = Math.hypot(m.x - app.game.position.x, m.z - app.game.position.z) < NEAR;
        bossIs('boss-wartlock', act !== 'beaten' && !isTucked(act), m, app.game.position);
        if (act === 'rise' && !rising && near && m.age < TOAD.rise.bursts) {
          rises(true);
          // Deep enough for the tip of its hat and for you in front of it.
          app.look({ x: m.x, z: m.z, wide: 9, deep: 9.5 });
          named = window.setTimeout(() => { title.hidden = false; named = window.setTimeout(() => { title.hidden = true; }, 2000); }, (TOAD.rise.bursts - m.age) * 1000);
        } else if (rising && act !== 'rise') { rises(false); app.look(null); }
        // The outfits to choose from after it falls take a while to work out, so that begins with the fight.
        if (near && !isTucked(act) && !app.game.outfits.length) REWARD.forEach(isReady);
        // In its shell it isn't an enemy yet.
        show(near && act !== 'beaten' && !isTucked(act) && (act !== 'rise' || m.age >= TOAD.rise.bursts));
        if (again) again.hidden = true;
        fill.style.width = lost.style.width = `${(m.health / m.full) * 100}%`;
        const stunned = actName(m.act) === 'dizzy';
        // While its great fire grows, the same bar is what is left to put out.
        const burns = m.left !== undefined;
        stagger.style.width = `${(m.left ?? m.stagger) * 100}%`;
        name.textContent = stunned ? 'Stunned!' : burns ? 'Put out the fire!' : 'The Wartlock';
        bar.classList.toggle('burns', burns);
        // It only goes down by itself when nobody has hit it for a while.
        bar.classList.toggle('calming', !stunned && !burns && m.stagger > 0 && (m.stagger < before || (calming && m.stagger === before)));
        calming = bar.classList.contains('calming'); before = m.stagger;
        bar.classList.toggle('dizzy', stunned);
        if (m.health === m.full) since = 0;
      } else if (m.t === 'hit') {
        since ||= performance.now();
        if (!m.blocked) bar.firstElementChild!.nextElementSibling!.animate([{ transform: 'scale(1.04, 1.7)' }, { transform: 'none' }], 180);
      }
      else if (m.t === 'beaten') {
        if (m.by.includes(app.game.you) || Math.hypot(m.x - app.game.position.x, m.z - app.game.position.z) < NEAR) showVictory('The Wartlock');
        if (TRYING) app.say(`You beat the Wartlock in ${Math.round((performance.now() - since) / 1000)} seconds!`);
      }
      else if (m.t === 'gone') { bossGone('boss-wartlock'); app.game.land.setBodies('toad', []); calm(); show(false); since = 0; if (again) again.hidden = false; }
    },
  };
};
