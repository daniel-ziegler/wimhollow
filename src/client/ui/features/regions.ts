// The name of an area of the wide land, as you walk into it. It goes by itself.
import type { Region } from '../../../rules/wide-map';
import { AREAS } from '../../../rules/areas-map';
import './regions.css';
import type { StartScreen } from './screen';

/** Milliseconds: how long it shows, and how long you have to be away before the same name comes again. */
const LASTS = 3800, AGAIN = 90_000;
/** This much of an area's radius is inside it, so that nobody hears of one that they only walk past. */
const INSIDE = 0.92;
/** The large areas are named this many tiles past their edge. */
const DEEP = 5;

export const regions: StartScreen = app => {
  const box = document.createElement('div');
  box.id = 'region'; box.hidden = true; box.setAttribute('role', 'status');
  document.getElementById('hud')!.append(box);
  const left = new Map<string, number>();
  let here: Pick<Region, 'id' | 'name' | 'line'> | null = null, until = 0;
  return {
    welcome() { here = null; left.clear(); box.hidden = true; },
    frame(now) {
      const { x, z } = app.game.position, { places, wild } = app.game.land.map, area = AREAS[wild?.area?.(x, z) ?? -1];
      const now_ = places?.regions.find(r => Math.hypot(r.x - x, r.z - z) < r.radius * (r === here ? 1.1 : INSIDE)) ?? (area && wild!.deep!(x, z) > (area === here ? 0 : DEEP) ? area : null);
      if (now_ !== here) {
        if (here) left.set(here.id, now);
        here = now_;
        if (here && now - (left.get(here.id) ?? -Infinity) > AGAIN) {
          const name = document.createElement('strong'), line = document.createElement('span');
          name.textContent = here.name; line.textContent = here.line;
          box.replaceChildren(name, line);
          box.hidden = true; void box.offsetWidth; box.hidden = false; // starts its movement over
          until = now + LASTS;
        }
      }
      if (!box.hidden && now > until) box.hidden = true;
    },
  };
};
