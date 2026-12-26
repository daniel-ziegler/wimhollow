// In worlds with gear: what the off-hand and the pendant do. Right click or the comma key uses the off-hand, and Shift or F the pendant.
// The slots left of the bar show all four abilities and their waits (ui/slot-waits.ts). Whoever plays with their fingers also gets round buttons,
// two of them from here. The Fire Pendant's own is the Fireball button, which stands where the pendant's is.
import type { AbilityNews, PressSlot } from '../../../rules/features/abilities';
import { heldIn, ITEMS, takesBoth, type ItemId } from '../../../rules/items';
import { FIREBALL } from '../../../rules/features/fireball';
import { WEAPONS } from '../../../rules/features/combat';
import { QUIVER } from '../../../rules/features/bow';
import { bowOf } from '../../bow';
import { dashOf } from '../../dash';
import { fightOf } from '../../fight';
import { fireballsOf } from '../../fireball';
import { picture } from '../pictures';
import { SlotWaits } from '../slot-waits';
import { MORE_TIPS } from '../tip';
import './abilities.css';
import { clickless, keyAim, type StartScreen } from './screen';

export const isPendantKey = (code: string) => code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyF';
/** In tiles: how near to the mouse an enemy has to be to aim at it, and how far away one is still aimed at without a mouse. */
const HELP = 1, REACH = 9;
/** Milliseconds: a swing shorter than this doesn't show in the slot, which would only flicker. */
const SLOW_SWING = 600;

export const abilities: StartScreen = app => {
  const { game } = app;
  if (!game.gear) return {};
  const fight = fightOf(game), hud = document.getElementById('hud')!;
  hud.classList.add('with-abilities');
  MORE_TIPS.set('fists', () => `<div class="tip-text"><h2>Fists</h2><p class="kind"><span>Main hand${matchMedia('(pointer: coarse)').matches ? '' : ' · Left click'}</span></p><p>Each punch deals ${WEAPONS.fists.moves[0].damage} damage.</p></div>`);
  const signs = new SlotWaits(hud), fire = fireballsOf(game), dash = dashOf(game);
  // By what someone really uses, because many computers have a touch screen too.
  const touch = (is: boolean) => hud.classList.toggle('by-touch', is);
  touch(matchMedia('(pointer: coarse)').matches);
  for (const type of ['pointerdown', 'pointermove'] as const) window.addEventListener(type, e => touch(e.pointerType !== 'mouse'), { capture: true, passive: true });

  const press = (slot: PressSlot, to: { x: number; z: number } | null) => {
    const item = heldIn(game.worn, slot);
    if (item === 'acorn_shield') { if (fight.isDown) return; fight.pressShield(performance.now()); }
    // A light goes where the mouse points, and not to an enemy near it.
    const { position: me } = game, foe = item === 'glow_lantern' ? null : to ? fight.nearest(to.x, to.z, HELP) : fight.nearest(me.x, me.z, REACH), at = foe ?? to;
    const dir = at && Math.hypot(at.x - me.x, at.z - me.z) > 0.2 ? Math.atan2(at.x - me.x, at.z - me.z) : fight.looks.get(game.you) ?? me.facing;
    if (slot === 'offhand' && takesBoth(item)) { const now = performance.now(); if (waitOf(item, now).left > 0 || !fight.special(now, dir)) return; }
    // Only healing looks at whom somebody points at.
    const who = item === 'life_pendant' ? app.pointedAt : null;
    app.ask('abilities', { press: slot, dir: Math.round(dir * 1000) / 1000, ...(at && { x: Math.round(at.x * 100) / 100, z: Math.round(at.z * 100) / 100 }), ...(who !== null && { who }) });
  };
  const made = (slot: PressSlot) => {
    const button = document.createElement('button');
    button.type = 'button'; button.id = slot; button.className = 'ability'; button.hidden = true;
    button.addEventListener('pointerdown', e => { e.preventDefault(); press(slot, null); });
    button.addEventListener('click', e => { if (e.detail === 0) press(slot, null); button.blur(); });
    button.addEventListener('contextmenu', e => e.preventDefault());
    hud.append(button);
    return { button, item: null as ItemId | null };
  };
  const slots = { offhand: made('offhand'), pendant: made('pendant') };
  /** When each thing is ready again, and how long its whole wait is. By item, as on the server, so that changing it and back doesn't hide a wait. */
  const waits = new Map<ItemId, { until: number; every: number }>();
  const waitOf = (item: ItemId | null, now: number) => { const wait = item && waits.get(item); return wait ? { left: Math.max(0, wait.until - now), every: wait.every } : { left: 0, every: 0 }; };
  const has = (slot: PressSlot) => slots[slot].item !== null;

  return {
    welcome() { waits.clear(); },
    changed() {
      for (const [slot, s] of Object.entries(slots) as [PressSlot, typeof slots.offhand][]) {
        const worn = heldIn(game.worn, slot), item = worn === 'fire_pendant' ? null : worn;
        if (item === s.item) continue;
        s.item = item; s.button.hidden = !item;
        if (item) { s.button.innerHTML = picture(item, false, true); s.button.setAttribute('aria-label', ITEMS[item].name); }
      }
    },
    news(news) {
      const { slot, ready, every } = news as AbilityNews, item = heldIn(game.worn, slot);
      if (item) waits.set(item, { until: performance.now() + ready, every });
    },
    key(code) {
      const slot = code === 'Comma' ? 'offhand' : isPendantKey(code) ? 'pendant' : null;
      if (!slot || !has(slot) || clickless()) return false;
      press(slot, keyAim(app));
      return true;
    },
    second(x, z) { if (!has('offhand')) return false; press('offhand', { x, z }); return true; },
    frame(now) {
      const { offhand, pendant } = game.worn, shield = offhand === 'acorn_shield', up = shield && fight.isUp(game.you), { boots } = dash, swing = fight.swingLeft(now);
      slots.offhand.button.classList.toggle('up', up);
      signs.show('weapon', swing.every < SLOW_SWING ? { left: 0, every: 0 } : swing);
      // One dot for two arrows, or they wouldn't fit.
      const lying = offhand === 'spool_quiver' ? bowOf(game).arrows.filter(a => a.by === game.you && a.down && !a.called).length : 0;
      const { shieldAgain } = fight;
      signs.show('offhand', { ...(shield && shieldAgain ? { left: Math.max(0, shieldAgain.until - now), every: shieldAgain.every } : waitOf(heldIn(game.worn, 'offhand'), now)), on: up, ...(offhand === 'spool_quiver' && { charges: [Math.ceil(lying / 2), QUIVER.most / 2] as const }), taunts: shield && now >= fight.tauntAt });
      signs.show('boots', boots ? { left: Math.max(0, 1 - dash.charge) * boots.recharge, every: boots.recharge, charges: [Math.floor(Math.min(boots.charges, dash.charge) + 1e-6), boots.charges] } : { left: 0, every: 0 });
      signs.show('pendant', pendant === 'fire_pendant' ? { left: (1 - fire.charge(now)) * FIREBALL.every, every: FIREBALL.every } : waitOf(pendant, now));
    },
  };
};
