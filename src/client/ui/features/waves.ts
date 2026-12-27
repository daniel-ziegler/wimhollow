// How the defense is going: the warning, the wave and how much of the base stands.
import { TRY } from '../../address';
import './waves.css';
import { contents } from '../../../rules/features/storage';
import { listItems } from '../../../rules/items';
import { countOf, type WaveNews } from '../../../rules/features/waves';
import { raid } from '../../raid';
import { raidButton } from './raid-try';
import type { StartScreen } from './screen';

export const waves: StartScreen = app => {
  const make = (tag: string, name: string, ...inside: HTMLElement[]) => { const e = document.createElement(tag); e.className = name; e.append(...inside); return e; };
  const title = make('strong', ''), text = make('span', ''), fill = make('i', ''), bar = make('div', 'waves-base', fill), panel = make('div', '', title, text, bar);
  panel.id = 'waves'; panel.hidden = true; panel.setAttribute('role', 'status');
  bar.setAttribute('role', 'img');
  document.getElementById('hud')!.append(panel);

  const again = TRY.includes('show=raid') ? raidButton(app) : null;
  let attack: Extract<WaveNews, { t: 'attack' }> | null = null, comes = 0, hide = 0, shown = '';
  const show = (head: string, line: string) => {
    if (shown === head + line) return;
    shown = head + line; title.textContent = head; text.textContent = line;
  };
  const treasure = () => [...app.game.land.things.values()].some(t => t.kind === 'storage_chest' && listItems(contents(t)).length > 0);
  const stop = () => { clearTimeout(hide); attack = null; panel.hidden = true; };
  return {
    welcome: () => { stop(); raid.watching = false; again?.('first'); },
    news(news) {
      const m = news as WaveNews;
      if (m.t === 'quiet') raid.watching = m.watching;
      if (m.t === 'attack') {
        raid.watching = false;
        clearTimeout(hide);
        attack = m; comes = performance.now() + m.seconds * 1000;
        panel.hidden = false; bar.hidden = m.seconds > 0;
        fill.style.width = `${m.whole * 100}%`;
        bar.classList.toggle('low', m.whole <= 0.35);
        bar.setAttribute('aria-label', `Your base: ${Math.round(m.whole * 100)}%`);
      } else if (m.t === 'over') {
        stop();
        raid.watching = m.how !== 'won';
        again?.(m.how);
        if (m.how === 'off') return;
        panel.hidden = false; bar.hidden = true;
        if (m.how === 'won') show('Your base is safe!', 'You beat all three waves.'); else show('The raiders won this time', 'They’ll come back when a chest is full again.');
        hide = window.setTimeout(() => { panel.hidden = true; }, 7000);
      }
    },
    frame(now) {
      if (!attack) return;
      const wait = Math.max(0, Math.ceil((comes - now) / 1000)), count = countOf(attack.left), when = wait >= 60 ? `in ${Math.floor(wait / 60)}:${String(wait % 60).padStart(2, '0')}` : wait ? `in ${wait}\u00a0s` : 'any moment';
      if (!attack.seconds) show(`Wave ${attack.wave} of ${attack.waves}`, `${count} left`);
      else if (attack.wave === 1) show('A raid is coming!', `They’re after ${treasure() ? 'what’s in your chest' : 'your workbench and plants'}. ${count} ${when}.`);
      else show(`Wave ${attack.wave} of ${attack.waves}`, `${count} ${when}`);
    },
  };
};
