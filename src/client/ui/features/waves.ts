// How the defense is going: who is there and how much of the base stands. It shows only once raiders have arrived. Nothing says that they are on their way.
import { TRY } from '../../address';
import './waves.css';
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
  let hide = 0;
  const show = (head: string, line: string) => { title.textContent = head; text.textContent = line; };
  const stop = () => { clearTimeout(hide); raid.at = null; panel.hidden = true; };
  return {
    welcome: () => { stop(); again?.('first'); },
    news(news) {
      const m = news as WaveNews;
      if (m.t === 'attack') {
        // Before the first wave, not a word.
        if (m.seconds && m.wave === 1) { stop(); return; }
        clearTimeout(hide);
        if (!raid.at) raid.since = performance.now();
        raid.at = m.at;
        const left = `${countOf(m.left)} left`;
        if (m.seconds) show(`Wave ${m.wave - 1} of ${m.waves}`, 'It’s gone quiet…');
        else if (m.wave === 1) show('Raiders at your base!', left);
        else show(`Wave ${m.wave} of ${m.waves}`, left);
        panel.hidden = false; bar.hidden = m.seconds > 0;
        fill.style.width = `${m.whole * 100}%`;
        bar.classList.toggle('low', m.whole <= 0.35);
        bar.setAttribute('aria-label', `Your base: ${Math.round(m.whole * 100)}%`);
      } else if (m.t === 'over') {
        stop();
        again?.(m.how);
        if (m.how === 'off') return;
        panel.hidden = false; bar.hidden = true;
        if (m.how === 'won') show('Your base is safe!', 'You beat all three waves.'); else show('The raiders won this time', 'They’re gone, for now.');
        hide = window.setTimeout(() => { panel.hidden = true; }, 7000);
      }
    },
  };
};
