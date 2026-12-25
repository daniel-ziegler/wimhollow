// Test tools: any item, any recipe. The rules only answer them in test worlds.
import { ADVENTURES } from '../../../rules/lands';
import { ITEM_IDS, ITEMS, RECIPE_IDS, RECIPES } from '../../../rules/items';
import { side, type StartScreen } from './screen';

export const testing: StartScreen = app => {
  if (!Object.values(ADVENTURES).some(a => a.testing)) return {};
  const panel = document.createElement('div');
  const button = (text: string, act: () => void) => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = text;
    b.addEventListener('click', () => { act(); b.blur(); });
    return b;
  };
  const open = button('Test tools', () => { panel.hidden = !panel.hidden; open.setAttribute('aria-expanded', String(!panel.hidden)); });
  open.setAttribute('aria-expanded', 'false');
  panel.className = 'panel'; panel.hidden = true;
  panel.append(
    ...ITEM_IDS.map(id => button(`+1 ${ITEMS[id].name}`, () => app.ask('testing', { give: id }))),
    ...RECIPE_IDS.map(id => button(`Learn ${ITEMS[RECIPES[id].makes].name}`, () => app.ask('testing', { learn: id }))),
    button('Empty my bag', () => app.ask('testing', { empty: true })));
  side().append(open, panel);
  return {};
};
