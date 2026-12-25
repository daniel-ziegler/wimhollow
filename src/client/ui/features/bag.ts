// A plain bag and recipe list, only to show that they work. The real ones replace this file.
import { holds, itemInfo, ITEMS, listItems, RECIPES } from '../../../rules/items';
import { side, type StartScreen } from './screen';

export const bag: StartScreen = app => {
  const open = document.createElement('button'), panel = document.createElement('div');
  open.type = 'button'; panel.className = 'panel'; panel.hidden = true;
  const toggle = () => { panel.hidden = !panel.hidden; open.setAttribute('aria-expanded', String(!panel.hidden)); };
  open.setAttribute('aria-expanded', 'false');
  open.addEventListener('click', () => { toggle(); open.blur(); });
  side().append(open, panel);

  const line = (text: string) => { const p = document.createElement('p'); p.textContent = text; return p; };
  return {
    key(code) { if (code === 'KeyB') toggle(); return code === 'KeyB'; },
    changed() {
      const { game } = app, items = listItems(game.bag);
      open.textContent = `Bag (${items.reduce((sum, [, count]) => sum + count, 0)})`;
      panel.replaceChildren(
        ...(items.length ? items.map(([id, count]) => {
          const text = `${count} × ${ITEMS[id].name}`, word = itemInfo(id).use;
          if (!word) return line(text);
          const button = document.createElement('button');
          button.type = 'button'; button.textContent = `${text}: ${word}`;
          button.setAttribute('aria-pressed', String(app.aimed === id));
          button.addEventListener('click', () => app.aim(app.aimed === id ? null : id));
          return button;
        }) : [line('Your bag is empty.')]),
        ...[...game.recipes].map(id => {
          const { makes, needs } = RECIPES[id];
          const parts = listItems(needs).map(([item, count]) => `${Math.min(count, game.bag[item] ?? 0)}/${count} ${ITEMS[item].name}`);
          return line(`${holds(game.bag, needs) ? '✓ ' : ''}Recipe for ${ITEMS[makes].name}: ${parts.join(', ')}`);
        }));
    },
  };
};
