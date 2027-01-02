// The Dash button, which fills up again after each dash. Space does the same. Its picture is what you wear. It is only there while your boots can dash.
import type { Dashing, ItemId } from '../../../rules/items';
import { dashOf } from '../../dash';
import { releaseOf } from '../../release';
import { fightOf } from '../../fight';
import { steed } from '../../steed/ride';
import { picture } from '../pictures';
import { SIGNS } from '../slot-waits';
import './dash.css';
import type { StartScreen } from './screen';

export const dash: StartScreen = app => {
  const mine = dashOf(app.game), fight = fightOf(app.game), button = document.createElement('button');
  button.id = 'dash'; button.type = 'button'; button.innerHTML = `<i class="worn"></i>${SIGNS}<kbd>Space</kbd>`; button.ariaLabel = 'Dash'; button.hidden = true;
  // Nobody dashes on the Spirit Mount. Pressed just before they are down again, it begins as they land.
  const sits = () => steed.rides && steed.mode !== 'down', want = () => { if (!sits()) mine.want(performance.now()); };
  button.addEventListener('pointerdown', e => { e.preventDefault(); want(); });
  button.addEventListener('click', e => { if (e.detail === 0) want(); button.blur(); });
  document.getElementById('hud')!.append(button);

  let ready = true, wears: ItemId | null = null;
  return {
    welcome() { mine.welcome(); },
    key(code) { if (code !== 'Space') return false; want(); return true; },
    steer(move) {
      const now = performance.now(), { you, position } = app.game;
      if (sits()) mine.rest();
      if (steed.rides) return move;
      if (!app.game.land.bathes(position as { x: number; z: number }) && mine.start(now, move, fight.looks.get(you) ?? position.facing)) { if (mine.boots?.runs) fight.ran(you); else fight.dashed(you, now, mine.flew); }
      return mine.active ? mine.step() : mine.running(now, move);
    },
    news(news) {
      const { dash: who, run, ready: full, boots, sooner, known } = news as { known?: boolean; dash?: unknown; run?: unknown; ready?: true; sooner?: number; boots?: Dashing | null };
      if (known !== undefined) mine.known = known;
      if (boots !== undefined) mine.given = boots;
      if (full && mine.boots) mine.charge = mine.boots.charges;
      if (sooner && mine.boots) mine.charge = Math.min(mine.boots.charges, mine.charge + sooner / mine.boots.recharge);
      if (typeof who === 'number' && who !== app.game.you) fight.dashed(who, performance.now(), releaseOf(app.game).flitOf(who, performance.now()) !== null);
      if (typeof run === 'number' && run !== app.game.you) fight.ran(run);
    },
    frame(now, elapsedMs) {
      const { boots } = mine, { runs } = app.game.land;
      steed.hurries = mine.wanted(now);
      // How much faster a run is, on this side too.
      if (boots?.runs) runs.set(app.game.position, boots.runs); else runs.clear();
      if (button.hidden === (boots !== null)) button.hidden = boots === null;
      if (!boots) return;
      const { boots: worn } = app.game.worn;
      if (worn && worn !== wears) { wears = worn; button.querySelector('.worn')!.innerHTML = picture(worn, false, true); }
      mine.frame(elapsedMs, now);
      // With gear, the slot shows it, see abilities.ts.
      if (app.game.gear) return;
      const is = mine.charge >= 1;
      if (!is || !ready) button.style.setProperty('--full', String(Math.min(1, mine.charge)));
      if (is === ready) return;
      ready = is;
      button.classList.toggle('waiting', !is);
      if (is) button.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.16)' }, { transform: 'scale(1)' }], 260);
    },
  };
};
