// The small ring over a station where somebody's ghost cooks. It fills around the dish until that is done, for whoever is close, and says the time to whoever stands right there. In the open station the same is a line of cooking.ts.
import { beside } from '../../../rules/station';
import type { Thing } from '../../../rules/things';
import { clockOf, ghostTime } from '../../ghost-time';
import { picture } from '../pictures';
import type { StartScreen } from './screen';
import './ghost-ring.css';

/** How close people have to be to see the ring, and to see the time, in tiles. */
const SEES = 8, READS = 4.5;
/** Over the hat of the ghost. */
const HIGH = 2.55;

export const ghostRing: StartScreen = app => {
  const { game } = app;
  if (!game.gear) return {};
  const hud = document.getElementById('hud')!, rings = new Map<number, { el: HTMLElement; dish: string; time: string }>();
  let fires: Thing[] = [], counted = -1;
  return {
    frame(now) {
      // Which stations are close changes slowly, and there are many things.
      if (now - counted > 500 || counted < 0) {
        counted = now;
        fires = [...game.land.things.values()].filter(thing => thing.kind === 'cooking_fire' && thing.state.ghost && Math.hypot(thing.x - game.position.x, thing.z - game.position.z) < SEES + 3);
        for (const [id, { el }] of rings) if (!fires.some(fire => fire.id === id)) { el.remove(); rings.delete(id); }
      }
      const inside = document.getElementById('cook')?.hidden === false;
      for (const { id } of fires) {
        const fire = game.land.things.get(id), time = inside ? null : ghostTime(fire), far = fire ? Math.hypot(fire.x - game.position.x, fire.z - game.position.z) : Infinity;
        let ring = rings.get(id);
        if (!fire || !time || far > SEES) { ring?.el.classList.remove('shows'); continue; }
        if (!ring) {
          const el = document.createElement('div'); el.className = 'ghost-ring over'; el.setAttribute('aria-hidden', 'true'); el.innerHTML = '<i></i><b></b>';
          hud.append(el); rings.set(id, ring = { el, dish: '', time: '' });
        }
        if (ring.dish !== time.dish) { ring.dish = time.dish; ring.el.querySelector('i')!.innerHTML = picture(time.dish, false, true); }
        const says = clockOf(time.left); if (ring.time !== says) { ring.time = says; ring.el.querySelector('b')!.textContent = says; }
        const to = beside(fire, -0.12, -0.5), p = app.onScreen({ x: to.x, y: HIGH, z: to.z });
        ring.el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(-50%, -50%)`;
        ring.el.style.setProperty('--full', time.part.toFixed(3));
        ring.el.classList.add('shows'); ring.el.classList.toggle('near', far < READS);
      }
    },
  };
};
