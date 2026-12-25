// How the defense is going, and the button to swing.
import './waves.css';
import type { WaveNews } from '../../../rules/features/waves';
import type { StartScreen } from './screen';

const NEAR = 2.4;

export const waves: StartScreen = app => {
  const make = (tag: string, name: string, ...inside: HTMLElement[]) => { const e = document.createElement(tag); e.className = name; e.append(...inside); return e; };
  const title = make('strong', ''), text = make('span', ''), fill = make('i', ''), bar = make('div', 'waves-light', fill), panel = make('div', '', title, text, bar);
  panel.id = 'waves'; panel.hidden = true; panel.setAttribute('role', 'status');
  bar.setAttribute('role', 'img');
  const swingButton = document.createElement('button');
  swingButton.type = 'button'; swingButton.id = 'waves-swing'; swingButton.textContent = 'Punch'; swingButton.hidden = true;
  document.getElementById('hud')!.append(panel, swingButton);

  let attack: Extract<WaveNews, { t: 'attack' }> | null = null, comes = 0, imps: { x: number; z: number }[] = [], hide = 0, shown = '';
  const swing = (at?: { x: number; z: number }) => {
    const from = app.game.position, far = (p: { x: number; z: number }) => Math.hypot(p.x - from.x, p.z - from.z);
    const goal = at ?? imps.filter(i => far(i) < NEAR).sort((a, b) => far(a) - far(b))[0];
    app.ask('waves', { swing: goal ? Math.atan2(goal.x - from.x, goal.z - from.z) : from.facing });
  };
  // On press and not on release, because a fight can't wait.
  swingButton.addEventListener('pointerdown', e => { e.preventDefault(); swing(); });
  swingButton.addEventListener('click', e => { if (e.detail === 0) swing(); });

  const show = (head: string, line: string) => {
    if (shown === head + line) return;
    shown = head + line; title.textContent = head; text.textContent = line;
  };
  const stop = () => { attack = null; imps = []; swingButton.hidden = true; panel.hidden = true; };
  return {
    welcome() { clearTimeout(hide); stop(); },
    news(news) {
      const m = news as WaveNews;
      if (m.t === 'imps') imps = m.imps.map(([, x, z]) => ({ x, z }));
      else if (m.t === 'attack') {
        clearTimeout(hide);
        attack = m; comes = performance.now() + m.seconds * 1000;
        if (m.seconds) imps = [];
        panel.hidden = swingButton.hidden = bar.hidden = false;
        fill.style.width = `${(m.light / m.full) * 100}%`;
        bar.classList.toggle('low', m.light / m.full <= 0.35);
        bar.setAttribute('aria-label', `Lantern light: ${Math.round((m.light / m.full) * 100)}%`);
      } else if (m.t === 'over') {
        stop();
        panel.hidden = false; bar.hidden = true;
        if (m.won) show('The lantern is safe!', 'You beat all three waves.'); else show('The lantern went out', 'Light it again when you’re ready.');
        hide = window.setTimeout(() => { panel.hidden = true; }, 7000);
      }
    },
    frame(now) {
      if (!attack) return;
      const wait = attack.seconds ? Math.max(0, Math.ceil((comes - now) / 1000)) : 0;
      show(`Wave ${attack.wave} of ${attack.waves}`, attack.seconds ? (wait ? `${attack.left} imps in ${wait} s` : `${attack.left} imps are coming`) : `${attack.left} ${attack.left === 1 ? 'imp' : 'imps'} left`);
    },
    key(code) { if (code !== 'Space' || !attack) return false; swing(); return true; },
    tap(x, z) {
      const from = app.game.position;
      if (!attack || Math.hypot(x - from.x, z - from.z) > NEAR || !imps.some(i => Math.hypot(i.x - x, i.z - z) < 0.9)) return false;
      swing({ x, z });
      return true;
    },
  };
};
