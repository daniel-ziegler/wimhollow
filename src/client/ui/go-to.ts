// Buttons that jump to the middle of every subbiome, for looking a world over. In every world of the prototype, under the menu of stages, and never on the live game.
import type { Game } from '../game';
import { subbiomesOn } from '../subbiomes';
import { side } from './features/screen';
import './stages.css';

/** `go` asks the rules to put you there (rules/features/testing.ts). */
export function goToMenu(game: Game, go: (at: { x: number; z: number }) => void) {
  const box = document.createElement('section'), fold = document.createElement('button'), list = document.createElement('ol'), top = document.createElement('div');
  box.id = 'go-to'; box.className = 'jumps'; top.className = 'top'; fold.type = 'button'; fold.className = 'fold';
  fold.innerHTML = '<span>Go to a subbiome</span><i></i>'; list.id = 'go-to-list'; fold.setAttribute('aria-controls', list.id);
  const stages = () => document.querySelector<HTMLButtonElement>('#stages .fold[aria-expanded="true"]');
  const show = (open: boolean) => { list.hidden = !open; fold.ariaExpanded = String(open); };
  // Looked for at the first press, because it takes a moment.
  const fill = () => {
    let last = '';
    for (const { name, part, at } of subbiomesOn(game.land, game.gear)) {
      if (part !== last) { const heading = document.createElement('li'); heading.className = 'part'; heading.textContent = last = part; list.append(heading); }
      const item = document.createElement('li'), button = document.createElement('button'), title = document.createElement('strong');
      button.type = 'button'; title.textContent = name.replace(/^The /, ''); button.append(title);
      button.addEventListener('click', () => {
        go(at); button.blur();
        for (const old of list.querySelectorAll('[aria-current]')) old.removeAttribute('aria-current');
        button.setAttribute('aria-current', 'location');
        // On a phone the list covers what you came to see.
        if (!matchMedia('(min-width: 741px) and (min-height: 501px)').matches) show(false);
      });
      item.append(button); list.append(item);
    }
  };
  fold.addEventListener('click', () => {
    const open = list.hidden !== false;
    if (open) { if (!list.childElementCount) fill(); stages()?.click(); }
    show(open); fold.blur();
  });
  // There is room for one of the two lists.
  document.querySelector('#stages .fold')?.addEventListener('click', () => { if (stages()) show(false); });
  box.append(top, list); top.append(fold);
  box.addEventListener('wheel', e => e.stopPropagation());
  side().append(box);
  show(false);
}
