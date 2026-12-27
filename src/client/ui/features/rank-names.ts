// A small name over every enemy that is more than a plain Grunt, on the combat page, until each tier and trait has a look of its own.
import { kindOf } from '../../../rules/features/kinds';
import { rankedName, tierOf } from '../../../rules/features/kinds/ranks';
import { fightOf } from '../../fight';
import { FIGURES } from '../../view/features/figures';
import type { Pin } from '../../view/view';
import type { App } from './screen';
import './rank-names.css';

/** How far over the head, in tiles, clear of the health bar. */
const OVER = 0.45;
/** Call what it returns for every picture. */
export function rankNames(app: App) {
  const fight = fightOf(app.game), hud = document.getElementById('hud')!, shown = new Map<number, { pin: HTMLElement; at: Pin }>();
  return () => {
    for (const [id, { pin }] of shown) if (!fight.imps.get(id)?.hp) { app.pin(pin, null); pin.remove(); shown.delete(id); }
    for (const imp of fight.imps.values()) {
      if (!imp.rank || !imp.hp) continue;
      let name = shown.get(imp.id);
      if (!name) {
        const pin = document.createElement('div'), word = document.createElement('span');
        pin.className = `rank-name ${tierOf(imp.rank)}`; word.textContent = rankedName(kindOf(imp).one, imp.rank); pin.append(word); hud.prepend(pin);
        shown.set(imp.id, name = { pin, at: { x: imp.x, y: 0, z: imp.z } });
        app.pin(pin, name.at);
      }
      const figure = FIGURES[imp.kind];
      name.at.x = imp.x; name.at.z = imp.z; name.at.y = (figure.tallNow?.(imp) ?? figure.tall) + OVER;
    }
  };
}
