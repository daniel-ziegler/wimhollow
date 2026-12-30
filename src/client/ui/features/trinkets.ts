// Changing trinkets on a planter that already stands: a small round button at each corner where one can hang, and a menu with those in your bag. The rules are `hang` in rules/features/farming.ts.
import { USE_REACH } from '../../../rules/config';
import { bedOf } from '../../../rules/crops';
import { ITEMS } from '../../../rules/items';
import { canHang, hasCorner, isTrinket, stepOfPlanter, TRINKET_IDS, type Side, type TrinketId } from '../../../rules/planters';
import type { Thing } from '../../../rules/things';
import { hangsAt } from '../../view/planter-kinds';
import { linesOfTrinket } from '../item-effects';
import { picture } from '../pictures';
import type { App } from './screen';
import './trinkets.css';

const SIDES: readonly Side[] = ['left', 'right'];
/** How far the menu stays from the edge of the screen and from the corner, in pixels. */
const EDGE = 10, GAP = 30;

/** hides: whether something else goes on, such as a fight. */
export function trinketMenu(app: App, hides: () => boolean) {
  const { game } = app, hud = document.getElementById('hud')!, box = document.createElement('div');
  box.id = 'trinkets'; box.hidden = true; box.setAttribute('role', 'dialog');
  /** The corner that the menu is for: any square of the planter, and the side. */
  let open: { planter: number; side: Side } | null = null, near: Thing | null = null, drawn = '';
  const buttons = SIDES.map(side => {
    const button = document.createElement('button');
    button.type = 'button'; button.className = 'trinket-corner'; button.hidden = true;
    button.addEventListener('click', () => { if (!near) return; if (open?.side === side) shut(); else { open = { planter: near.id, side }; draw(); } button.blur(); });
    return button;
  });
  hud.append(...buttons, box);

  function shut() { open = null; box.hidden = true; drawn = ''; }
  const on = (side: Side, planter: Thing): TrinketId | null => { const t = planter.state[side]; return isTrinket(t) ? t : null; };
  const cornerOf = (planter: Thing, side: Side) => { const thing = bedOf(game.land.ofKind('planter'), planter).find(t => hasCorner(t, side)) ?? planter, [x, y, z] = hangsAt(side === 'right', stepOfPlanter(planter) === 2); return { x: thing.x + x, y, z: thing.z + z }; };
  function draw() {
    const planter = open && game.land.things.get(open.planter);
    if (!open || !planter || !canHang(planter, open.side)) { shut(); return; }
    const now = on(open.side, planter), other = on(open.side === 'left' ? 'right' : 'left', planter), bag = TRINKET_IDS.filter(id => (game.bag[id] ?? 0) > 0 && id !== now && id !== other);
    const row = (id: TrinketId, word: string, to: string) => `<button type="button" data-to="${to}">${picture(id, false, true)}<span><b>${ITEMS[id].name}</b>${linesOfTrinket(id).join('. ')}</span><em>${word}</em></button>`;
    const html = `<h2>${now ? 'Change trinket' : 'Hang a trinket'}</h2>${now ? row(now, 'Take off', '') : ''}${bag.map(id => row(id, now ? 'Swap' : 'Hang', id)).join('')}${bag.length ? '' : `<p>${now ? 'You have no other trinkets in your bag.' : 'You have no trinkets in your bag. You make them at a workbench.'}</p>`}`;
    if (html !== drawn) { drawn = html; box.innerHTML = html; }
    box.setAttribute('aria-label', now ? 'Change trinket' : 'Hang a trinket');
    box.hidden = false;
    place(planter);
  }
  function place(planter: Thing) {
    const { x, y } = app.onScreen(cornerOf(planter, open!.side)), { offsetWidth: wide, offsetHeight: tall } = box, inside = (n: number, most: number) => Math.max(EDGE, Math.min(most - EDGE, n));
    // Beside the corner, away from the plants, or on the other side where the screen ends.
    const left = open!.side === 'left' ? x - GAP - wide : x + GAP, fits = left >= EDGE && left + wide <= innerWidth - EDGE;
    box.style.translate = fits ? `${Math.round(left)}px ${Math.round(inside(y - tall / 2, innerHeight - tall))}px` : `${Math.round(inside(x - wide / 2, innerWidth - wide))}px ${Math.round(inside(y - GAP - tall, innerHeight - tall))}px`;
  }
  box.addEventListener('click', e => {
    const to = (e.target as Element).closest<HTMLElement>('[data-to]')?.dataset.to;
    if (to === undefined || !open) return;
    app.ask('farming', { hang: open.planter, side: open.side, ...(to && { trinket: to }) });
    shut();
  });
  addEventListener('pointerdown', e => { if (open && !(e.target as Element).closest?.('#trinkets, .trinket-corner')) shut(); }, true);

  return {
    shut,
    get isOpen() { return open !== null; },
    changed() { if (open) draw(); },
    frame() {
      const { x, z } = game.position, far = (t: Thing) => Math.hypot(t.x - x, t.z - z);
      const chosen = open && game.land.things.get(open.planter);
      if (open && (!chosen || hides() || far(chosen) > USE_REACH || !game.land.reaches(game.position, chosen))) shut();
      near = open ? chosen ?? null : null;
      if (!near && !hides()) for (const t of game.land.ofKind('planter')) if (stepOfPlanter(t) && far(t) < (near ? far(near) : USE_REACH) && game.land.reaches(game.position, t)) near = t;
      SIDES.forEach((side, i) => {
        const button = buttons[i]!, shows = near !== null && canHang(near, side), has = shows ? on(side, near!) : null, name = has ? `Change the ${ITEMS[has].name}` : 'Hang a trinket here';
        app.pin(button, shows ? cornerOf(near!, side) : null);
        if (!shows) return;
        button.classList.toggle('has', has !== null); button.classList.toggle('on', open?.side === side);
        if (button.title !== name) { button.title = name; button.setAttribute('aria-label', name); }
      });
      if (open && chosen) place(chosen);
    },
  };
}
