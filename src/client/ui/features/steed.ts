// Calling the Spirit Mount, letting it go, and steering it. Whoever bought it from the old spirit has its whistle: a round button, and R, unless something in hand or on the patchwork turns with it. On its own page for trying (SHOW=steed) it is a button over the bar, and E.
import { isFor, KEY } from '../../keys';
import { restWhenAlone } from '../../steed/rest';
import type { SteedNews } from '../../../rules/features/steed';
import { fightOf } from '../../fight';
import { hearRiders, hearSteed, hearSteedName, ownsSteed, steed, steedName } from '../../steed/ride';
import { whistle } from '../../steed/whistle';
import { handOver } from '../../stump-spirit';
import { water } from '../../steed/water';
import { isReading } from '../../view/features/companion';
import { TRY } from '../../address';
import { dashOf } from '../../dash';
import { hands } from '../../hands';
import { picture } from '../pictures';
import { travelsIn } from '../../waystones';
import type { StartScreen } from './screen';
import { mapShop } from './weapon-maps';
import './steed.css';

const VIEW = { wide: 13, deep: 18, pace: 380 } as const, AHEAD = 0.1;
/** It doesn't come while an angry enemy is this close, in tiles. */
const ANGRY = 8;
/** Faster than this it is on its way past a puzzle, in tiles a second. */
const PASSES = 2;
const TRIES = TRY.includes('show=steed');
export const steedScreen: StartScreen = app => {
  const { game } = app, fight = fightOf(game), round = document.createElement('button'), off = document.createElement('button');
  off.type = 'button'; off.className = 'over'; off.innerHTML = '<kbd aria-hidden="true">E</kbd>'; off.hidden = true; const word = document.createElement('span'); off.append(word);
  Object.assign(off.style, { position: 'fixed', left: '50%', top: 'auto', bottom: 'calc(152px + env(safe-area-inset-bottom))', transform: 'translateX(-50%)' }); if (hands.touch) Object.assign(off.style, { left: 'auto', right: '16px', transform: 'none' });
  off.addEventListener('click', () => { off.blur(); act(); });
  // It points at nothing, so it has no tip like the signs over things.
  const plain = document.createElement('style'); plain.textContent = '#steed-off::before, #steed-off::after { display: none; }'; off.id = 'steed-off'; off.append(plain);
  document.getElementById('hud')!.append(off);
  round.type = 'button'; round.id = 'steed'; round.hidden = true; round.innerHTML = `${picture('spirit_whistle', false, true)}<kbd>${KEY.mount}</kbd>`; round.setAttribute('aria-label', 'Blow the Spirit Whistle'); round.addEventListener('animationend', e => { if (e.target === round) round.classList.remove('landed'); }); round.addEventListener('click', () => { round.blur(); act(); });
  document.getElementById('hud')!.append(round);
  // The page for trying has no old spirit and no rules for the deer.
  if (!TRIES) steed.tells = at => app.ask('steed', at);
  const fights = () => fight.isDown || fight.nearest(game.position.x, game.position.z, ANGRY, true) !== null;
  let ahead = { x: 0, z: 0 }, was = { x: 0, z: 0 }, looks = false, hinted = false; /** The view that it asked for last. */ let mine: typeof app.looking = null;
  /** Called in the middle of a dash, it comes as soon as that is over. */ let calls = false;
  const rides = () => steed.rides, act = () => { if (travelsIn(game).has(game.you)) return; if (rides()) steed.getOff(); else if (!ownsSteed(game)) return; else if (game.land.bathes(game.position as { x: number; z: number })) app.say('Climb out of the water first.'); else if (fights()) app.say(`${steedName(game) ?? 'Your Spirit Mount'} stays away while you fight.`); else if (game.me?.shown.story) app.say(`${steedName(game) ?? 'Your Spirit Mount'} can’t climb stairs. Go down to call it.`); else if (dashOf(game).active) calls = true; else { steed.hide(); whistle.blow(); steed.call(game); } };
  if (TRIES) restWhenAlone(() => steed.placed && !document.getElementById('loading'));
  // Its steps on a pond can be heard after the first press.
  for (const type of ['pointerdown', 'keydown']) window.addEventListener(type, () => water.wake(), { capture: true, passive: true });
  return {
    welcome() { steed.end(); steed.hide(); hearSteed(game, TRIES); hearSteedName(game, undefined); hearRiders(game, []); },
    news(news) {
      const now = news as SteedNews;
      if ('riders' in now) { hearRiders(game, now.riders); return; }
      if ('came' in now) { steed.arrive(game, now.came); return; }
      if ('back' in now) { steed.end(); game.landed = null; return; }
      hearSteed(game, now.own); hearSteedName(game, now.name); mapShop.draw();
      // A tap calls it, so for fingers no tooltip covers the way.
      if (hands.touch) delete round.dataset.tip; else round.dataset.tip = 'spirit_whistle';
      if (now.name) round.dataset.note = `Calls ${now.name}`; else delete round.dataset.note;
      if (now.bought) handOver.begin();
    },
    // Nothing else is offered on this page, so that E always does the same.
    offer() { return !TRIES || !steed.placed ? null : { word: word.textContent ?? '', name: 'the Spirit Mount', far: 0, at: { x: game.position.x, y: 2, z: game.position.z }, sign: off, use: act }; },
    steer(move) { if (!rides()) return move; steed.steer(move); return null; },
    press: () => rides(),
    second: rides, key(code) { if (isFor(code, 'mount') && ownsSteed(game) && !TRIES) { act(); return true; } return rides() && (code === 'Space' || code.startsWith('Shift')); },
    frame(_now, elapsed) {
      if (calls && !dashOf(game).active) { calls = false; if (!rides()) act(); }
      const says = rides() ? 'Get off' : 'Summon'; if (word.textContent !== says) { word.textContent = says; off.ariaLabel = rides() ? 'Get off the Spirit Mount' : 'Summon the Spirit Mount'; }
      if (fight.isDown && rides()) { steed.end(); game.throwOff(performance.now()); }
      round.hidden = TRIES || !ownsSteed(game); round.classList.toggle('rides', rides()); round.classList.toggle('rests', !rides() && fights());
      off.hidden = !TRIES || !steed.placed || steed.mode === 'down' || steed.leaving;
      if (TRIES && !hinted && steed.placed && !document.getElementById('loading')) { hinted = true; app.say(hands.touch ? 'Tap “Summon” to call your Spirit Mount, standing or walking.' : 'Press E to call your Spirit Mount, standing or walking.'); }
      // While they read a stone, the view is the stone's (ruin.ts, small-ruins.ts). After that it goes back to the mount.
      steed.waits = isReading(); if (steed.waits) { looks = false; ahead = { x: 0, z: 0 }; return; }
      steed.waits = travelsIn(game).has(game.you);
      // A puzzle, a cave or a scene shows something closer, or wider, and that comes first. Riding past a puzzle, it stays with the mount.
      const others = app.looking !== null && app.looking !== mine, passes = steed.speed > PASSES && document.body.classList.contains('at-garden'), stays = rides() && steed.mode !== 'down';
      if (others && stays && !passes) { looks = false; return; }
      // As soon as they leap off, it comes back to them.
      if (!stays) { if (looks && !others) app.look(null); looks = false; ahead = { x: 0, z: 0 }; return; }
      // By how it really gets on, so that the view doesn't run off when something is in its way.
      const k = 1 - Math.exp(-elapsed / 300), over = 1000 / Math.max(elapsed, 4); if (!looks || Math.hypot(steed.x - was.x, steed.z - was.z) > 5) { ahead = { x: Math.sin(steed.facing) * steed.speed, z: Math.cos(steed.facing) * steed.speed }; was = { x: steed.x, z: steed.z }; } if (!looks) was = { x: steed.x, z: steed.z }; looks = true;
      ahead.x += ((steed.x - was.x) * over - ahead.x) * k; ahead.z += ((steed.z - was.z) * over - ahead.z) * k; was = { x: steed.x, z: steed.z };
      const late = VIEW.pace / 1000 + AHEAD; app.look(mine = { x: steed.x + ahead.x * late, z: steed.z + ahead.z * late, ...VIEW, wide: innerWidth < 600 ? 8 : VIEW.wide });
    },
  };
};
