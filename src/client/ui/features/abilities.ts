// In worlds with gear: the buttons of the off-hand and the pendant. Right click or the comma key uses the off-hand, and Shift or F the pendant.
// Each fills up again while it waits, like the Fireball button, which is the Fire Pendant's own and stands where the pendant's button is.
import type { AbilityNews, PressSlot } from '../../../rules/features/abilities';
import { ITEMS, type ItemId } from '../../../rules/items';
import { fightOf } from '../../fight';
import { picture } from '../pictures';
import './abilities.css';
import { clickless, keyAim, type StartScreen } from './screen';

export const isPendantKey = (code: string) => code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyF';
const KEYS: Record<PressSlot, readonly [string, string]> = { offhand: ['Right click', 'or comma'], pendant: ['Shift', 'or F'] };
/** In tiles: how near to the mouse an enemy has to be to aim at it, and how far away one is still aimed at without a mouse. */
const HELP = 1, REACH = 9;

export const abilities: StartScreen = app => {
  const { game } = app;
  if (!game.gear) return {};
  const fight = fightOf(game), hud = document.getElementById('hud')!;
  hud.classList.add('with-abilities');

  const press = (slot: PressSlot, to: { x: number; z: number } | null) => {
    const item = game.worn[slot];
    if (item === 'acorn_shield') { if (fight.isDown) return; fight.pressShield(performance.now()); }
    // A light goes where the mouse points, and not to an enemy near it.
    const { position: me } = game, foe = item === 'glow_lantern' ? null : to ? fight.nearest(to.x, to.z, HELP) : fight.nearest(me.x, me.z, REACH), at = foe ?? to;
    const dir = at && Math.hypot(at.x - me.x, at.z - me.z) > 0.2 ? Math.atan2(at.x - me.x, at.z - me.z) : fight.looks.get(game.you) ?? me.facing;
    app.ask('abilities', { press: slot, dir: Math.round(dir * 1000) / 1000, ...(at && { x: Math.round(at.x * 100) / 100, z: Math.round(at.z * 100) / 100 }) });
  };
  const made = (slot: PressSlot) => {
    const button = document.createElement('button');
    button.type = 'button'; button.id = slot; button.className = 'ability'; button.hidden = true;
    button.addEventListener('pointerdown', e => { e.preventDefault(); press(slot, null); });
    button.addEventListener('click', e => { if (e.detail === 0) press(slot, null); button.blur(); });
    button.addEventListener('contextmenu', e => e.preventDefault());
    hud.append(button);
    return { button, item: null as ItemId | null, from: 0, until: 0, waiting: false };
  };
  const slots = { offhand: made('offhand'), pendant: made('pendant') };
  const has = (slot: PressSlot) => slots[slot].item !== null;

  return {
    welcome() { for (const s of Object.values(slots)) s.until = 0; },
    changed() {
      for (const [slot, s] of Object.entries(slots) as [PressSlot, typeof slots.offhand][]) {
        const worn = game.worn[slot], item = worn === 'fire_pendant' ? null : worn;
        if (item === s.item) continue;
        s.item = item; s.until = 0; s.button.hidden = !item;
        if (item) { s.button.innerHTML = `${picture(item, false, true)}<kbd>${KEYS[slot][0]}</kbd><kbd>${KEYS[slot][1]}</kbd>`; s.button.setAttribute('aria-label', ITEMS[item].name); }
      }
    },
    news(news) {
      const { slot, ready, every } = news as AbilityNews, s = slots[slot], now = performance.now();
      s.until = now + ready; s.from = s.until - every;
    },
    key(code) {
      const slot = code === 'Comma' ? 'offhand' : isPendantKey(code) ? 'pendant' : null;
      if (!slot || !has(slot) || clickless()) return false;
      press(slot, keyAim(app));
      return true;
    },
    second(x, z) { if (!has('offhand')) return false; press('offhand', { x, z }); return true; },
    frame(now) {
      const shield = game.worn.offhand === 'acorn_shield', { button } = slots.offhand;
      button.classList.toggle('up', shield && fight.isUp(game.you));
      button.classList.toggle('taunts', shield && now >= fight.tauntAt);
      for (const s of Object.values(slots)) {
        const waits = now < s.until;
        if (waits) s.button.style.setProperty('--full', String((now - s.from) / (s.until - s.from)));
        if (waits === s.waiting) continue;
        s.waiting = waits;
        s.button.classList.toggle('waiting', waits);
        if (!waits) s.button.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.16)' }, { transform: 'scale(1)' }], 260);
      }
    },
  };
};
