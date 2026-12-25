// Sliders for how far an attack pulls you toward an enemy. Shown in dev mode only (?dev), and they change it for this browser alone.
import type { Fight } from '../../fight';
import { MOST_PULL, WEAPONS } from '../../../rules/features/combat';

const fine = (n: number) => `${Math.round(n * 100) / 100}`;
const pulls = (weapon: keyof typeof WEAPONS, times: number) => WEAPONS[weapon].moves.map(m => fine(m.pull * times)).join(', ');
const ROWS = {
  fists: (times: number) => `Fists pull: ${pulls('fists', times)} tiles`,
  thorn_sword: (times: number) => `Sword pulls: ${pulls('thorn_sword', times)} tiles`,
  from: (times: number) => `From how far: fists ${fine(WEAPONS.fists.from * times)}, sword ${fine(WEAPONS.thorn_sword.from * times)} tiles`,
} satisfies Record<keyof Fight['pull'], (times: number) => string>;

export function pullSliders(fight: Fight): HTMLElement[] {
  const panel = document.createElement('div'), button = (text: string, act: () => void) => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = text;
    b.addEventListener('click', () => { act(); b.blur(); });
    return b;
  };
  const rows = (Object.keys(ROWS) as (keyof typeof ROWS)[]).map(name => {
    const row = document.createElement('label'), text = document.createElement('span'), input = document.createElement('input');
    Object.assign(input, { type: 'range', min: '0', max: `${MOST_PULL}`, step: '0.1' });
    const show = () => { input.value = `${fight.pull[name]}`; text.textContent = ROWS[name](fight.pull[name]); };
    input.addEventListener('input', () => { fight.pull[name] = Number(input.value); show(); });
    input.addEventListener('change', () => input.blur());
    row.append(text, input); show();
    return { name, row, text, show };
  });
  const copy = button('Copy these settings', () => {
    const settings = rows.map(r => r.text.textContent).join('. ');
    navigator.clipboard.writeText(settings).then(() => { copy.textContent = 'Copied'; }, () => { copy.textContent = settings; });
    window.setTimeout(() => { copy.textContent = 'Copy these settings'; }, 4000);
  });
  const open = button('Attack pull', () => { panel.hidden = !panel.hidden; open.setAttribute('aria-expanded', String(!panel.hidden)); });
  open.setAttribute('aria-expanded', 'false');
  panel.className = 'panel pull'; panel.hidden = true;
  panel.append(...rows.map(r => r.row), copy, button('Back to the usual', () => { for (const r of rows) { fight.pull[r.name] = 1; r.show(); } }));
  return [open, panel];
}
