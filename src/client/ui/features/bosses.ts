// The health of the Seamantis, her name as she comes out of her silk, and what the browser needs to know to walk near her.
import './toad.css';
import './bosses.css';
import { BOSS, type BossNews } from '../../../rules/features/bosses';
import { MANTIS } from '../../../rules/features/bosses/seamantis';
import { side, type StartScreen } from './screen';

/** A page made for trying her. */
const TRYING = __TRY__.includes('show=seamantis');
/** Its health shows for whoever is this near, in tiles. */
const NEAR = 14;
const NAME = 'The Seamantis';
/** What helps most in her fight. Said once, when the first one begins. */
const HINT = 'When you are tied, lay the thread across her stitches. Gold means it will jam her.';

export const bosses: StartScreen = app => {
  const hud = document.getElementById('hud')!, bar = document.createElement('div'), title = document.createElement('div');
  bar.id = 'boss-bar'; bar.hidden = true; bar.innerHTML = '<strong></strong><div class="health"><b></b><i></i></div><div class="stagger"><i></i></div>';
  title.className = 'boss-title'; title.hidden = true; title.setAttribute('role', 'status'); title.innerHTML = '<span>Boss fight</span><strong>' + NAME + '</strong>';
  hud.append(bar, title);
  const [fill, stagger] = bar.querySelectorAll('i') as unknown as [HTMLElement, HTMLElement], name = bar.querySelector('strong')!, lost = bar.querySelector('b')!;
  let rising = false, hinted = false, named = 0, before = 0, calming = false, since = 0;
  const calm = () => { if (rising) app.look(null); rising = false; title.hidden = true; clearTimeout(named); };

  if (TRYING) {
    let players = 1;
    const crowd = document.createElement('button');
    crowd.type = 'button'; crowd.className = 'call-boss'; crowd.textContent = 'Players: 1';
    crowd.addEventListener('click', () => { players = players % 3 + 1; crowd.textContent = `Players: ${players}`; app.ask('testing', { helpers: players - 1 }); crowd.blur(); });
    side().append(crowd);
  }
  return {
    welcome() { calm(); app.game.land.tethers.clear(); bar.hidden = true; },
    news(news) {
      const m = news as BossNews;
      if (m.t === 'boss') {
        // The browser walks you by the same rules as the server, so it has to know what is in the way.
        app.game.land.setBodies('bosses', m.act === 'beaten' || m.more.air ? [] : [{ x: m.x, z: m.z, radius: MANTIS.body }]);
        // Who is tied can only go so far from the other end, here as on the server.
        const { tethers } = app.game.land, me = app.game.position, tie = m.more.thread as { a: number; b: number; button: [number, number] | null } | null | undefined, { you, people } = app.game;
        tethers.clear();
        if (tie && (tie.a === you || tie.b === you)) {
          const other = tie.b ? people.get(tie.a === you ? tie.b : tie.a)?.samples.at(-1) : { x: tie.button![0], z: tie.button![1] };
          if (other) tethers.set(me, { x: other.x, z: other.z, long: MANTIS.tie.long });
        }
        const near = Math.hypot(m.x - app.game.position.x, m.z - app.game.position.z) < NEAR;
        if (m.act === 'rise' && !rising && near && m.age < 1) {
          rising = true; since = 0;
          app.look({ x: m.x - 0.6, z: m.z - 0.6, wide: 11, deep: 9 });
          named = window.setTimeout(() => { title.hidden = false; named = window.setTimeout(() => { title.hidden = true; }, 2000); }, 500);
          if (!hinted) { hinted = true; setTimeout(() => app.say(HINT), BOSS.rise * 1000); }
        } else if (rising && m.act !== 'rise') { rising = false; app.look(null); }
        bar.hidden = !near || m.act === 'beaten' || m.act === 'rise' || m.act === 'silk';
        fill.style.width = lost.style.width = `${(m.health / m.full) * 100}%`;
        stagger.style.width = `${m.stagger * 100}%`;
        name.textContent = m.act === 'jammed' ? 'Jammed!' : m.stunned ? 'Stunned!' : NAME;
        // It only goes down by itself when nobody has hit it for a while.
        calming = !m.stunned && m.stagger > 0 && (m.stagger < before || (calming && m.stagger === before)); before = m.stagger;
        bar.classList.toggle('calming', calming); bar.classList.toggle('dizzy', m.stunned);
      } else if (m.t === 'hit') {
        since ||= performance.now();
        if (!m.blocked) bar.querySelector('.health')!.animate([{ transform: 'scale(1.04, 1.7)' }, { transform: 'none' }], 180);
      } else if (m.t === 'beaten' && TRYING) app.say(`You beat her in ${Math.round((performance.now() - since) / 1000)} seconds!`);
      else if (m.t === 'gone') { app.game.land.setBodies('bosses', []); app.game.land.tethers.clear(); calm(); bar.hidden = true; }
    },
  };
};
