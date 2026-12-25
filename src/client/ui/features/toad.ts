// The Wartlock's health and a button to call it. The hearts and the swing button are stand-ins until combat.ts has them.
import './toad.css';
import { actName, SWING, type ToadNews } from '../../../rules/features/toad';
import { side, type StartScreen } from './screen';

const HEART = '<svg viewBox="0 0 24 22" aria-hidden="true"><path d="M12 20 3.4 11.4a5.2 5.2 0 0 1 0-7.6 5.4 5.4 0 0 1 7.6 0l1 1 1-1a5.4 5.4 0 0 1 7.6 0 5.2 5.2 0 0 1 0 7.6Z"/></svg>';

export const toad: StartScreen = app => {
  const hud = document.getElementById('hud')!;
  const add = (tag: string, id: string, html = '') => { const e = document.createElement(tag); e.id = id; e.innerHTML = html; e.hidden = true; hud.append(e); return e; };
  const ouch = add('div', 'toad-ouch'), bar = add('div', 'toad-bar', '<strong>The Wartlock</strong><div><i></i></div>'), hearts = add('div', 'toad-hearts'), hit = add('button', 'toad-swing', 'Hit') as HTMLButtonElement;
  const fill = bar.querySelector('i')!, call = document.createElement('button');
  ouch.hidden = false; hit.type = call.type = 'button'; hearts.setAttribute('role', 'img');
  call.textContent = 'Call the Wartlock';
  call.addEventListener('click', () => { app.ask('toad', { wake: true }); call.blur(); });
  side().append(call);

  let boss: { x: number; z: number } | null = null, held = false;
  const show = (on: boolean) => { bar.hidden = hearts.hidden = hit.hidden = !on; call.hidden = on; };
  const draw = (count: number, full: number) => {
    hearts.innerHTML = HEART.repeat(full);
    [...hearts.children].forEach((h, i) => h.classList.toggle('lost', i >= count));
    hearts.setAttribute('aria-label', `${count} of ${full} hearts`);
  };
  const swing = (at?: { x: number; z: number }) => {
    const from = app.game.position, goal = at ?? (boss && Math.hypot(boss.x - from.x, boss.z - from.z) < SWING.reach + 1.5 ? boss : null);
    app.ask('toad', { swing: goal ? Math.atan2(goal.x - from.x, goal.z - from.z) : from.facing });
  };
  // On press and not on release, because a fight can't wait.
  hit.addEventListener('pointerdown', e => { e.preventDefault(); swing(); });
  hit.addEventListener('click', e => { if (e.detail === 0) swing(); });
  // On a page made for trying things, it comes by itself.
  const comeAlone = () => { if (__TRY__ && !held) { held = true; app.ask('testing', { give: 'thorn_sword' }); app.ask('toad', { wake: true }); app.say('Walk with WASD, hit with Space or a click. Leave the red ground!'); } };
  return {
    welcome() { boss = null; show(false); draw(5, 5); setTimeout(comeAlone, 600); },
    news(news) {
      const m = news as ToadNews;
      if (m.t === 'toad') {
        if (!boss) show(true);
        boss = { x: m.x, z: m.z };
        fill.style.width = `${(m.health / m.full) * 100}%`;
        bar.classList.toggle('dizzy', actName(m.act) === 'dizzy');
      } else if (m.t === 'gone') { boss = null; show(false); }
      else if (m.t === 'hearts') {
        draw(m.hearts, m.full);
        if (m.ouch) { ouch.classList.remove('now'); void ouch.offsetWidth; ouch.classList.add('now'); }
      }
    },
    key(code) { if (code !== 'Space' || !boss) return false; swing(); return true; },
    tap(x, z) {
      const from = app.game.position;
      if (!boss || Math.hypot(boss.x - x, boss.z - z) > 1.7 || Math.hypot(boss.x - from.x, boss.z - from.z) > SWING.reach + 0.6) return false;
      swing({ x, z });
      return true;
    },
  };
};
