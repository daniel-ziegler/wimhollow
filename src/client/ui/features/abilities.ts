// In worlds with gear: what the off-hand and the pendant do. Right click or the comma key uses the off-hand, and Shift or F the pendant.
// The slots left of the bar show all four abilities and their waits (ui/slot-waits.ts). Whoever plays with their fingers also gets round buttons,
// two of them from here. The Fire Pendant's own is the Fireball button, which stands where the pendant's is.
import type { AbilityNews, PressSlot } from '../../../rules/features/abilities';
import { heldIn, ITEMS, takesBoth, type ItemId } from '../../../rules/items';
import { FIREBALL } from '../../../rules/features/fireball';
import { WEAPONS } from '../../../rules/features/combat';
import { QUIVER } from '../../../rules/features/bow';
import { chargeOf, jumpsOf, STORM } from '../../../rules/features/storm-staff';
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

  /** since: when they began to charge it, if they did. */
  const press = (slot: PressSlot, to: { x: number; z: number } | null, since?: number) => {
    const item = heldIn(game.worn, slot);
    if (item === 'acorn_shield') { if (fight.isDown) return false; fight.pressShield(performance.now()); }
    // A light goes where the mouse points, and not to an enemy near it.
    const { position: me } = game, charged = chargeOf(performance.now() - (since ?? Infinity)), foe = item === 'glow_lantern' ? null : item === 'storm_staff' && to ? fight.meantBy(to, HELP, STORM.reach, 0.2 + 0.3 * charged) : to ? fight.nearest(to.x, to.z, HELP) : fight.nearest(me.x, me.z, REACH), at = foe ?? to;
    const dir = at && Math.hypot(at.x - me.x, at.z - me.z) > 0.2 ? Math.atan2(at.x - me.x, at.z - me.z) : fight.looks.get(game.you) ?? me.facing;
    if (slot === 'offhand' && takesBoth(item)) { const now = performance.now(); if (waitOf(item, now).left > 0 || !fight.special(now, dir)) return false; }
    // Only healing looks at whom somebody points at.
    const who = item === 'life_pendant' ? app.pointedAt : null;
    app.ask('abilities', { press: slot, dir: Math.round(dir * 1000) / 1000, ...(at && { x: Math.round(at.x * 100) / 100, z: Math.round(at.z * 100) / 100 }), ...(who !== null && { who }) });
    return true;
  };
  const made = (slot: PressSlot) => {
    const button = document.createElement('button');
    button.type = 'button'; button.id = slot; button.className = 'ability'; button.hidden = true;
    button.addEventListener('pointerdown', e => { e.preventDefault(); use(slot, null, e.pointerType === 'mouse' ? 'button' : 'finger'); });
    button.addEventListener('click', e => { if (e.detail === 0) use(slot, null, 'button'); letGo('button'); button.blur(); });
    button.addEventListener('contextmenu', e => e.preventDefault());
    hud.append(button);
    return { button, item: null as ItemId | null };
  };
  const slots = { offhand: made('offhand'), pendant: made('pendant') };
  /** When each thing is ready again, and how long its whole wait is. By item, as on the server, so that changing it and back doesn't hide a wait. */
  const waits = new Map<ItemId, { until: number; every: number }>();
  const waitOf = (item: ItemId | null, now: number) => { const wait = item && waits.get(item); return wait ? { left: Math.max(0, wait.until - now), every: wait.every } : { left: 0, every: 0 }; };
  /** The Storm Staff goes off when the button is let go. down: which button holds it now. off: until when it still tries to go off, for whoever lets go in the middle of a dash. */
  const holding = { down: null as string | null, off: 0 };
  const staff = () => heldIn(game.worn, 'offhand') === 'storm_staff';
  const giveUp = () => { holding.down = null; holding.off = 0; if (fight.charging.delete(game.you)) app.ask('storm', { hold: false }); };
  const begin = (button: string) => { if (!holding.down) holding.down = button; };
  const letGo = (button: string) => {
    if (holding.down !== button) return;
    holding.down = null; if (fight.charging.has(game.you)) holding.off = performance.now() + 400;
  };
  const goOff = () => { const now = performance.now(), since = fight.charging.get(game.you); fight.charging.delete(game.you); if (dash.active || !press('offhand', keyAim(app), since)) { if (now < holding.off && since !== undefined) fight.charging.set(game.you, since); else giveUp(); } else holding.off = 0; };
  window.addEventListener('mouseup', e => { if (e.button === 2) letGo('mouse'); });
  window.addEventListener('keyup', e => { if (e.code === 'Comma') letGo('key'); });
  for (const type of ['pointerup', 'pointercancel'] as const) window.addEventListener(type, e => { if (e.pointerType !== 'mouse') letGo('finger'); });
  window.addEventListener('blur', giveUp);
  /** Uses it, or begins to charge it. */
  const use = (slot: PressSlot, to: { x: number; z: number } | null, button: string) => { if (slot === 'offhand' && staff()) begin(button); else press(slot, to); };
  const has = (slot: PressSlot) => slots[slot].item !== null;

  return {
    welcome() { waits.clear(); holding.down = null; holding.off = 0; },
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
      use(slot, keyAim(app), 'key');
      return true;
    },
    second(x, z) { if (!has('offhand')) return false; use('offhand', { x, z }, 'mouse'); return true; },
    frame(now) {
      if (holding.down || holding.off || fight.charging.has(game.you)) {
        if (!staff() || fight.isDown) giveUp();
        else if (holding.off) goOff();
        else if (holding.down && !fight.charging.has(game.you) && waitOf('storm_staff', now).left <= 0) { fight.charging.set(game.you, now); app.ask('storm', { hold: true }); }
      }
      const charged = fight.charging.get(game.you);
      const { offhand, pendant } = game.worn, shield = offhand === 'acorn_shield', up = shield && fight.isUp(game.you), { boots } = dash, swing = fight.swingLeft(now);
      slots.offhand.button.classList.toggle('up', up);
      signs.show('weapon', swing.every < SLOW_SWING ? { left: 0, every: 0 } : swing);
      // One dot for two arrows, or they wouldn't fit.
      const lying = offhand === 'spool_quiver' ? bowOf(game).arrows.filter(a => a.by === game.you && a.down && !a.called).length : 0;
      const { shieldAgain } = fight;
      signs.show('offhand', { ...(shield && shieldAgain ? { left: Math.max(0, shieldAgain.until - now), every: shieldAgain.every } : waitOf(heldIn(game.worn, 'offhand'), now)), on: up, ...(offhand === 'spool_quiver' && { charges: [Math.ceil(lying / 2), QUIVER.most / 2] as const }), ...(charged !== undefined && { on: true, charges: [jumpsOf(chargeOf(now - charged)), STORM.jumps] as const }), taunts: shield && now >= fight.tauntAt });
      signs.show('boots', boots ? { left: Math.max(0, 1 - dash.charge) * boots.recharge, every: boots.recharge, charges: [Math.floor(Math.min(boots.charges, dash.charge) + 1e-6), boots.charges] } : { left: 0, every: 0 });
      signs.show('pendant', pendant === 'fire_pendant' ? { left: (1 - fire.charge(now)) * FIREBALL.every, every: FIREBALL.every } : waitOf(pendant, now));
    },
  };
};
