// The endless waves of the combat page: the button, a small line at the top while they last, and how far you got. What comes is in rules/features/endless.ts.
import { query } from '../../address';
import { HEARD } from '../../../rules/features/feel-try';
import type { EndlessNews } from '../../../rules/features/endless';
import type { ItemId } from '../../../rules/items';
import { kept } from '../pane';
import { picture } from '../pictures';
import { clearView, section } from '../sides';
import type { App } from './screen';
import './endless.css';

interface Run { wave: number; beaten: number; ms: number; damage: number; number: number; /** What was worn, to show it. */ items: ItemId[] }
interface Page {
  /** What is worn, as text that is the same for the same gear, and as pictures. */
  gear(): { key: string; items: ItemId[] };
  /** Brings back the enemies and friends from before. */
  back(): void;
}
/** The number goes up when the waves change so much that older runs can't be compared. */
const BEST = 'endless-best-2', MOST_KEPT = 30, SHOWN = 6, NUMBERS = 1000;
const clock = (ms: number) => `${Math.floor(ms / 60_000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;
const further = (a: Run, b: Run) => a.wave - b.wave || a.beaten - b.beaten || a.damage - b.damage;
const readBest = () => kept.read<Record<string, Run>>(BEST) ?? {};
const icons = (items: readonly ItemId[]) => items.map(item => picture(item, false, true)).join('');
const make = <K extends keyof HTMLElementTagNameMap>(tag: K, name = '', text = '') => { const e = document.createElement(tag); e.className = name; e.textContent = text; return e; };

export function endlessWaves(app: App, page: Page) {
  const line = make('div', 'endless-line'), card = make('div', 'endless-card'), inside = make('div'), again = make('div', 'picks'), list = make('div', 'endless-best');
  const press = (label: string, act: () => void, name = '') => { const b = make('button', name, label); b.type = 'button'; b.addEventListener('click', () => { b.blur(); act(); }); return b; };
  const says = make('b'), stop = press('Stop', () => app.ask('testing', { endless: false }));
  line.hidden = card.hidden = true; line.append(says, stop); card.setAttribute('role', 'dialog'); card.setAttribute('aria-label', 'How far you got');
  for (const box of [line, card]) for (const type of ['pointerdown', 'wheel'] as const) box.addEventListener(type, e => e.stopPropagation());
  document.getElementById('hud')!.append(line, card);
  /** The last news of a run that lasts, and when its fight began by this page's clock. */
  let now: EndlessNews | null = null, began = 0, worn = page.gear(), changed = false, last = 0, wave = 0;

  const start = (number = 1 + Math.floor(Math.random() * NUMBERS)) => {
    worn = page.gear(); changed = false; wave = 0; last = number; now = null; card.hidden = true;
    clearView(); app.ask('testing', { endless: number });
  };
  const leave = () => { card.hidden = true; page.back(); };
  const show = () => {
    again.replaceChildren(press('Start endless waves', () => start(), 'endless-start'), ...(last ? [press(`Same waves again (no. ${last})`, () => start(last))] : []));
    const best = Object.values(readBest()).sort((a, b) => further(b, a)).slice(0, SHOWN);
    list.replaceChildren(...(best.length ? [make('strong', '', 'Best run with each gear')] : []), ...best.map(run => { const row = make('div'), what = make('span'); what.innerHTML = icons(run.items); row.append(what, make('b', '', `Wave ${run.wave}`), make('small', '', `${run.beaten} beaten, ${clock(run.ms)}`)); return row; }));
  };
  const end = (m: EndlessNews) => {
    const run: Run = { wave: m.wave, beaten: m.beaten, ms: m.ms, damage: m.damage, number: m.number, items: worn.items }, all = readBest(), had = all[worn.key], record = !changed && m.beaten > 0 && (!had || further(run, had) > 0);
    if (record) kept.write(BEST, Object.fromEntries(Object.entries({ ...all, [worn.key]: run }).sort(([, a], [, b]) => further(b, a)).slice(0, MOST_KEPT)));
    const facts = make('dl'), gear = make('p', 'worn'), fact = (name: string, value: string) => { const box = make('div'); box.append(make('dd', '', value), make('dt', '', name)); facts.append(box); };
    fact('Beaten', `${m.beaten}`); fact('Time', clock(m.ms)); fact('Damage', m.damage.toLocaleString('en')); fact('Per second', (m.damage / Math.max(1, m.ms / 1000)).toFixed(1));
    gear.innerHTML = icons(worn.items);
    const note = changed ? 'You changed gear on the way, so this isn’t kept as a best run.' : record ? had ? `Your best with this gear. Before: wave ${had.wave}, ${had.beaten} beaten.` : 'Your first run with this gear.' : had ? `Best with this gear: wave ${had.wave}, ${had.beaten} beaten.` : '';
    const buttons = make('div', 'buttons');
    buttons.append(press('Again', () => start(), 'endless-start'), press('Same waves again', () => start(m.number)), press('Back to testing', leave));
    card.replaceChildren(make('h2', '', m.ends === 'fell' ? `You fell in wave ${Math.max(1, m.wave)}` : `Stopped in wave ${Math.max(1, m.wave)}`), gear, facts, ...(note ? [make('p', 'note', note)] : []), buttons);
    card.hidden = false; show();
  };
  addEventListener(HEARD, event => {
    const { feature, news } = (event as CustomEvent<{ feature: string; news: { endless?: EndlessNews } }>).detail, m = news.endless;
    if (feature !== 'testing' || !m) return;
    if (m.ends) { const lasted = now !== null; now = null; line.hidden = true; if (lasted && !leaving) end(m); return; }
    began = performance.now() - m.ms; now = m; line.hidden = false;
    if (m.wave !== wave) { wave = m.wave; line.classList.remove('new'); void line.offsetWidth; line.classList.add('new'); }
  });
  let leaving = false;
  inside.append(again, make('p', '', 'Random enemies from all sides, harder each wave, until you fall. Health is real. You keep what you wear.'), list);
  section({ id: 'waves', name: 'Endless waves', side: 'right', element: inside });
  show();
  return {
    start,
    get on() { return now !== null; },
    /** Other enemies were called, so it ends without a word. */
    quit() { leaving = true; app.ask('testing', { endless: false }); leaving = false; card.hidden = true; },
    /** Whether the address asks for it: /?test=endless. */
    asked: query.get('test') === 'endless',
    frame() {
      if (!now) return;
      if (!changed && page.gear().key !== worn.key) changed = true;
      const text = `${now.wave && now.left ? `Wave ${now.wave} · ${now.left} left` : `Wave ${now.wave + 1} comes`} · ${clock(performance.now() - began)}`;
      if (says.textContent !== text) says.textContent = text;
    },
  };
}
