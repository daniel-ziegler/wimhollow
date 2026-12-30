// In worlds with gear: what the off-hand and the pendant do. Right click or the comma key uses the off-hand, and Shift or F the pendant.
// The slots left of the bar show all four abilities and their waits (ui/slot-waits.ts). Whoever plays with their fingers also gets round buttons,
// two of them from here. The Fire Pendant's own is the Fireball button, which stands where the pendant's is.
import { KNIVES } from '../../../rules/features/offhands';
import { knivesLeft } from '../../view/features/offhands';
import { REMEMBERS, type AbilityNews, type PressSlot } from '../../../rules/features/abilities';
import { energyIn, heldIn, isQuiver, isShield, ITEMS, takesBoth, WEAR, type ItemId } from '../../../rules/items';
import { FIREBALL } from '../../../rules/features/fireball';
import { WEAPONS } from '../../../rules/features/combat';
import { RUSH, stabsAfter, stabsOf } from '../../../rules/features/spear';
import { heldFor, isHeld, jumpTo } from '../../../rules/features/right-clicks';
import { LEAP } from '../../../rules/features/right-clicks-more';
import { chargeOf, jumpsOf, STORM } from '../../../rules/features/storm-staff';
import { dashOf } from '../../dash';
import { fightOf } from '../../fight';
import { fireballsOf } from '../../fireball';
import { buttonSigns, hasRight, SlotWaits } from '../slot-waits';
import { MORE_TIPS, rightPart } from '../tip';
import { effectLines } from '../effect';
import { tellRightKnown } from '../right-known';
import { spiritOf } from '../../spirit';
import { releaseOf } from '../../release';
import './abilities.css';
import { CLICKS, rightCosts } from '../../../rules/clicks';
import { RELEASES, SPIRIT } from '../../../rules/spirit';
import { aimed, clickless, inPuzzle, keyAim, type StartScreen } from './screen';
import { hands } from '../../hands';

export const isPendantKey = (code: string) => code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyF';
/** In tiles: how near to the mouse an enemy has to be to aim at it, and how far away one is still aimed at without a mouse. */
const HELP = 1, REACH = 9;
/** Milliseconds: a swing shorter than this doesn't show in the slot, which would only flicker. */
const SLOW_SWING = 600;
/** Milliseconds: after so long a press counts as holding, and while held it is tried again this often, because not every try does something. */
const HOLD = 250, AGAIN = 500;
/** What someone without a pendant hears, at most this often, in milliseconds. */
const NEEDS = 'You need a pendant for this.', SAYS = 6000;

export const abilities: StartScreen = app => {
  const { game } = app;
  if (!game.gear) return {};
  const fight = fightOf(game), hud = document.getElementById('hud')!;
  hud.classList.add('with-abilities');
  MORE_TIPS.set('fists', () => `<div class="tip-text"><h2>Fists</h2><p class="kind"><span>${WEAR.weapon}${hands.touch ? '' : ' · Left click'}</span></p>${effectLines([{ when: 'hit', does: { k: 'damage', much: WEAPONS.fists.moves[0].damage } }])}</div>`);
  /** Every right click costs spirit energy, so there is none before the first pendant. */
  const locked = () => SPIRIT.on && energyIn(game.worn.pendant) === null;
  tellRightKnown(() => !locked());
  const affords = (now: number) => !SPIRIT.on || spiritOf(game).has(rightCosts(heldIn(game.worn, 'offhand')), now);
  /** Whether a new press may do anything. If not, it says why: a line of text without a pendant, and a shake of the energy bar when there is too little. */
  let said = -Infinity;
  const may = () => {
    const now = performance.now();
    if (locked()) { if (now - said > SAYS) { said = now; app.say(NEEDS); } return false; }
    if (affords(now)) return true;
    spiritOf(game).shortAt = now;
    return false;
  };
  for (const [id, { right }] of Object.entries(CLICKS)) if (right) MORE_TIPS.set(`right-${id}`, () => locked() ? `<div class="tip-text"><h2>Locked</h2>${effectLines([{ does: { k: 'use', use: 'pendant' } }])}</div>` : `<div class="tip-text"><h2>${ITEMS[id as ItemId].name}</h2>${rightPart(id as ItemId, 'all')}</div>`);
  const signs = new SlotWaits(hud), fire = fireballsOf(game), dash = dashOf(game);

  /** What is held to charge it, and the feature that hears of it. */
  const CHARGED: { readonly [I in ItemId]?: 'storm' | 'spear' | 'rightClicks' } = { storm_staff: 'storm', edelweiss_spear: 'spear', bellringer: 'rightClicks', willow_bow: 'rightClicks' };
  /** since: when they began to charge it, if they did. */
  const press = (slot: PressSlot, to: { x: number; z: number } | null, since?: number) => {
    const item = heldIn(game.worn, slot);
    if (slot === 'offhand' && !may()) return false;
    const { position: me } = game, charged = chargeOf(performance.now() - (since ?? Infinity)), foe = item === 'storm_staff' && to ? fight.meantBy(to, HELP, STORM.reach, 0.2 + 0.3 * charged) : to ? fight.nearest(to.x, to.z, HELP) : fight.nearest(me.x, me.z, REACH), at = foe ?? to;
    const stabs = item === 'edelweiss_spear' ? stabsAfter(since === undefined ? 0 : performance.now() - since) : null;
    const aim = at && Math.hypot(at.x - me.x, at.z - me.z) > 0.2 ? Math.atan2(at.x - me.x, at.z - me.z) : fight.looks.get(game.you) ?? me.facing;
    const dash = stabs ? fight.dashTo(aim, stabs) : slot === 'offhand' && item === 'thorn_sword' ? fight.leapTo(aim, LEAP.far, LEAP.stops, LEAP.homes) : slot === 'offhand' && item === 'bellringer' ? { dir: aim, far: jumpTo(at ? Math.hypot(at.x - me.x, at.z - me.z) : Infinity, since === undefined ? 0 : heldFor('bellringer', performance.now() - since)) } : null, dir = dash?.dir ?? aim;
    if (slot === 'offhand') fight.charged = isHeld(item) && since !== undefined ? heldFor(item, performance.now() - since) : 0;
    if (slot === 'offhand' && takesBoth(item)) { const now = performance.now(); if (waitOf(item, now).left > 0 || !fight.special(now, dir, stabs === null ? null : stabsOf(stabs), dash?.far)) return false; }
    if (stabs) app.ask('spear', { stabs, far: dash!.far });
    else if (dash) app.ask(item === 'bellringer' ? 'rightClicks' : 'moreRightClicks', { far: dash.far });
    // Only healing looks at whom somebody points at.
    const who = item === 'life_pendant' ? app.pointedAt : null;
    app.ask('abilities', { press: slot, dir: Math.round(dir * 1000) / 1000, ...(at && { x: Math.round(at.x * 100) / 100, z: Math.round(at.z * 100) / 100 }), ...(who !== null && { who }) });
    return true;
  };
  const made = (slot: PressSlot) => {
    const button = document.createElement('button');
    button.type = 'button'; button.id = slot; button.className = 'ability'; button.hidden = true;
    button.addEventListener('pointerdown', e => { e.preventDefault(); finger = e.pointerId; use(slot, null, 'button'); });
    button.addEventListener('click', e => { if (e.detail === 0) use(slot, null, 'button'); letGo('button'); button.blur(); });
    button.addEventListener('contextmenu', e => e.preventDefault());
    hud.append(button);
    return { button, item: null as ItemId | null };
  };
  const slots = { offhand: made('offhand'), pendant: made('pendant') };
  /** When each thing is ready again, and how long its whole wait is. By item, as on the server, so that changing it and back doesn't hide a wait. */
  const waits = new Map<ItemId, { until: number; every: number }>();
  const waitOf = (item: ItemId | null, now: number) => { const wait = item && waits.get(item); return wait ? { left: Math.max(0, wait.until - now), every: wait.every } : { left: 0, every: 0 }; };
  /** Which pointer is on one of the round buttons. */
  let finger = -1;
  /** The Silver Staff, the Silver Spear, the Silver Hammer and the Wooden Bow go off when the button is let go. Everything else but the shield is used again and again while it is held.
   * down: which button holds it now. at: since when. fresh: it was pressed just now, and doesn't wait for a swing to end. asked: when it was last used. off: until when it still tries to go off, for whoever lets go in the middle of a dash. */
  const holding = { down: null as string | null, at: 0, fresh: false, asked: 0, off: 0 };
  /** Whether what they hold has to be charged, and by which name its feature goes. */
  const charges = () => { const item = heldIn(game.worn, 'offhand'); return item ? CHARGED[item] ?? null : null; };
  const drop = () => { holding.off = 0; holding.fresh = false; if (fight.charging.delete(game.you)) for (const feature of new Set(Object.values(CHARGED))) app.ask(feature, { hold: false }); };
  /** Whether you hold the shield up. It is up for as long as its button is held, whichever that is. */
  let guards = false;
  const shielded = () => isShield(heldIn(game.worn, 'offhand'));
  const tellShield = (up: boolean) => app.ask('abilities', { press: 'offhand', dir: 0, up });
  const lower = () => { if (!guards) return; guards = false; fight.lowerShield(performance.now()); tellShield(false); };
  /** Nothing is held up while you lie on the ground, sleep, or have a window or a puzzle open. */
  const unable = () => fight.isDown || app.still || clickless();
  const giveUp = () => { holding.down = null; lower(); drop(); };
  const begin = (button: string) => { if (!holding.down) Object.assign(holding, { down: button, at: performance.now(), fresh: true, asked: performance.now() }); };
  const charge = (now: number) => { holding.fresh = false; const cut = fight.breakOff(now); fight.charging.set(game.you, now); app.ask(charges()!, { hold: true, ...(cut && { cut }) }); };
  // The newest press wins. Whichever button is still held then goes on between two swings.
  fight.dropCharge = drop;
  fight.between = (now, left) => {
    const item = heldIn(game.worn, 'offhand');
    if (!holding.down || !item || unable() || dash.active || waitOf(item, now).left > 0 || locked() || !affords(now)) return;
    if (charges()) { if (left === null || holding.at > left) charge(now); }
    else if (!isShield(item) && now - holding.at > HOLD && now - holding.asked > AGAIN) { holding.asked = now; press('offhand', holding.down === 'button' ? null : keyAim(app)); }
  };
  const letGo = (button: string) => {
    if (holding.down !== button) return;
    holding.down = null; lower(); if (fight.charging.has(game.you)) holding.off = performance.now() + 400;
  };
  const goOff = () => { const now = performance.now(), since = fight.charging.get(game.you); fight.charging.delete(game.you); if (dash.active || !press('offhand', keyAim(app), since)) { if (now < holding.off && since !== undefined) fight.charging.set(game.you, since); else giveUp(); } else holding.off = 0; };
  window.addEventListener('mouseup', e => { if (e.button === 2) letGo('mouse'); });
  window.addEventListener('keyup', e => { if (e.code === 'Comma') letGo('key'); });
  for (const type of ['pointerup', 'pointercancel'] as const) window.addEventListener(type, e => { if (e.pointerId === finger) letGo('button'); });
  // Some releases never arrive: over another window, or a key's while Command is down.
  window.addEventListener('pointermove', e => { if (shielded() && holding.down === 'mouse' && e.pointerType === 'mouse' && !(e.buttons & 2)) letGo('mouse'); }, { capture: true, passive: true });
  window.addEventListener('keyup', e => { if (shielded() && e.key === 'Meta') letGo('key'); });
  window.addEventListener('blur', giveUp);
  document.addEventListener('visibilitychange', () => { if (document.hidden) giveUp(); });
  /** When Shift last went off, until the server says how long it waits. */
  let sent = -Infinity;
  /** A press of Shift or of the right button that came a moment too early, and until when it still goes off. */
  let shift = 0, right: { until: number; button: string } | null = null;
  /** Until when a Surge still tries to go off by itself, for a press in a dash or in another right click. */
  let surges = 0;
  const energy = () => (SPIRIT.on ? energyIn(game.worn.pendant) : null);
  /** Milliseconds until Shift can go off. */
  const shiftIn = (now: number) => {
    const state = spiritOf(game), kind = energy()!, short = RELEASES[kind].costs - state.left(now);
    return Math.max(waitOf(game.worn.pendant, now).left, short <= 0 ? 0 : state.gains > 0 ? short / state.gains * 1000 : Infinity);
  };
  /** Shift goes off at once, whatever you are doing. An attack that hasn't landed stops for it and begins again. What you charge, a shield you hold up and a right click on its way go on: they don't hold it up, and a Surge is for them. */
  const goShift = (now: number) => {
    const kind = energy()!, { surge, drums } = releaseOf(game), left = spiritOf(game).left(now);
    shift = 0;
    if (kind === 'blue' && hasRight(heldIn(game.worn, 'offhand')) && surge && !drums) { sent = now; if (RELEASES.blue.fires >= 0.5 && !shielded()) surges = now + REMEMBERS; else app.say(shielded() ? 'Your Surge is ready. The next hit you block uses it.' : 'Your Surge is ready. Your next right click uses it.'); return; }
    // The server says why this comes to nothing.
    if (kind === 'blue' && !hasRight(heldIn(game.worn, 'offhand'))) { press('pendant', keyAim(app)); return; }
    sent = now;
    const cut = fight.interrupt(now);
    app.ask('abilities', { press: 'pendant', dir: Math.round((fight.looks.get(game.you) ?? game.position.facing) * 1000) / 1000, ...(cut && { cut }) });
    app.foretell('release', { by: game.you, kind, ms: kind === 'yellow' ? RELEASES.yellow.lasts : null, ...(kind === 'blue' && drums && { drums }) });
    if (kind === 'yellow') fight.hasten(1 + RELEASES.yellow.quicker);
    else if (RELEASES.blue.fires >= 0.5 && !shielded()) { surges = now + REMEMBERS; had = left; surging(now); }
  };
  /** How much energy there was when Shift went off, for as long as the server may not have taken what it costs. Null if it took that long ago. */
  let had: number | null = null;
  /** With a Surge, Shift does the right click itself, which then is so much stronger. If that isn't ready the Surge waits, on the weapon and in the slots, and Shift or the right click lets it go later. A shield uses it by itself. */
  const surging = (now: number) => {
    const item = heldIn(game.worn, 'offhand'), { left } = waitOf(item, now), { costs: takes } = RELEASES.blue, costs = rightCosts(item) + (had !== null && had - spiritOf(game).left(now) < takes / 2 ? takes : 0);
    if (unable() || locked() || !hasRight(item)) { surges = 0; had = null; return; }
    if (left > REMEMBERS || !spiritOf(game).has(costs, now)) {
      surges = 0; had = null; signs.refuse('right'); signs.refuse(slots.offhand.button);
      if (left > REMEMBERS) { const s = Math.ceil(left / 1000); app.say(`Your Surge waits for your right click, which is ready in ${s} second${s === 1 ? '' : 's'}.`); }
      else { spiritOf(game).shortAt = now; app.say('Your Surge is ready, but there is not enough energy for your right click yet.'); }
      return;
    }
    if (left > 0 || dash.active) { if (now > surges) { surges = 0; had = null; } return; }
    // One that is charged goes off as quickly as it can, unless they charge it already.
    if (charges()) { surges = 0; had = null; if (!fight.charging.has(game.you)) { charge(now); holding.off = now + 400; } return; }
    if (press('offhand', keyAim(app)) || now > surges) { surges = 0; had = null; holding.asked = now; }
  };
  const pressShift = () => {
    const now = performance.now(), { surge, drums } = releaseOf(game), ms = energy() === 'blue' && surge && !drums ? 0 : shiftIn(now);
    // Twice in a row is once.
    if (fight.isDown || now - sent < AGAIN) return;
    if (ms <= 0) { goShift(now); return; }
    if (ms <= REMEMBERS) { shift = now + REMEMBERS + 100; return; }
    refuseShift(now);
  };
  const refuseShift = (now: number) => {
    shift = 0;
    const { name } = RELEASES[energy()!], left = Math.ceil(waitOf(game.worn.pendant, now).left / 1000);
    signs.refuse('pendant'); signs.refuse(slots.pendant.button);
    if (left > 0) app.say(`${name} is ready again in ${left} second${left === 1 ? '' : 's'}.`);
    else { spiritOf(game).shortAt = now; app.say(`Not enough energy for a ${name} yet.`); }
  };
  /** Uses it, or begins to charge it. */
  const use = (slot: PressSlot, to: { x: number; z: number } | null, button: string) => {
    if (slot === 'offhand' && !unable() && !may()) return;
    if (slot === 'offhand' && shielded()) {
      if (unable()) return;
      begin(button);
      if (!guards) { guards = true; if (!dash.active) fight.raiseShield(performance.now(), true); else fight.pulls(game.you); tellShield(true); }
      return;
    }
    if (slot === 'pendant' && energy()) { pressShift(); return; }
    if (slot !== 'offhand') { press(slot, to); return; }
    const now = performance.now(), { left } = waitOf(heldIn(game.worn, 'offhand'), now);
    begin(button); right = null;
    if (left > REMEMBERS) { signs.refuse('right'); signs.refuse(slots.offhand.button); }
    // In a dash, in another right click and just before it is ready, it waits a moment.
    if (!charges() && !press(slot, to) && left <= REMEMBERS && !unable()) right = { until: now + REMEMBERS, button };
  };
  const has = (slot: PressSlot) => slots[slot].item !== null;

  return {
    welcome() { waits.clear(); guards = false; shift = surges = 0; had = null; right = null; sent = -Infinity; holding.down = null; holding.off = 0; holding.fresh = false; },
    changed() {
      for (const [slot, s] of Object.entries(slots) as [PressSlot, typeof slots.offhand][]) {
        // With the newer kind of gear a main hand is a second button only once it has a right click.
        const worn = SPIRIT.on && slot === 'offhand' && !hasRight(heldIn(game.worn, slot)) ? null : heldIn(game.worn, slot), item = worn === 'fire_pendant' || isQuiver(worn) ? null : worn;
        if (item === s.item) continue;
        s.item = item; s.button.hidden = !item;
        if (item) { s.button.innerHTML = buttonSigns(item, slot); s.button.setAttribute('aria-label', SPIRIT.on && slot === 'offhand' ? `Right click of the ${ITEMS[item].name}` : ITEMS[item].name); }
      }
    },
    news(news) {
      const { slot, ready, every } = news as AbilityNews, item = heldIn(game.worn, slot);
      if (item) waits.set(item, { until: performance.now() + ready, every });
    },
    key(code) {
      const slot = code === 'Comma' ? 'offhand' : isPendantKey(code) ? 'pendant' : null;
      if (!slot || !has(slot)) return false;
      // The large map only covers the world, and Shift still works behind it.
      if (slot === 'pendant' ? inPuzzle() : clickless()) { if (slot === 'pendant') app.say('Step away from the puzzle to use your pendant.'); return false; }
      use(slot, keyAim(app), 'key');
      return true;
    },
    second(x, z) { if (!has('offhand')) return false; use('offhand', aimed(app, { x, z }), 'mouse'); return true; },
    frame(now) {
      if (shift) { if (!energy() || fight.isDown) shift = 0; else if (shiftIn(now) <= 0) goShift(now); else if (now > shift) refuseShift(now); }
      if (surges) surging(now);
      if (right) {
        const { until, button } = right;
        if (now > until || unable() || locked() || charges() || shielded()) right = null;
        else if (!dash.active && affords(now) && press('offhand', button === 'button' ? null : keyAim(app))) { right = null; holding.asked = now; }
      }
      if (guards) {
        if (!shielded() || locked()) giveUp();
        else if (unable()) lower();
        // A dash took it down. The server brings it back by itself too, and hears of it again in case it saw that differently.
        else if (!dash.active && !fight.isAway(game.you) && !fight.isUp(game.you)) { fight.raiseShield(now, false); tellShield(true); }
      } else if (holding.down && shielded() && !unable() && !locked()) { guards = true; if (!dash.active) fight.raiseShield(now, false); tellShield(true); }
      if (holding.down || holding.off || holding.fresh || fight.charging.has(game.you)) {
        const begun = holding.off || fight.charging.has(game.you);
        if (!charges() && begun) giveUp();
        // A dash is the way out of charging the spear, and nothing goes off behind a window. Whoever still holds the button afterwards begins anew, see `between`.
        else if (begun && (unable() || (dash.active && fight.charging.has(game.you) && charges() === 'spear'))) drop();
        else if (holding.off) goOff();
        else if (holding.fresh) {
          if (!charges() || unable() || now - holding.at > REMEMBERS) holding.fresh = false;
          // Whoever let go of it meanwhile gets the quickest one.
          else if (!dash.active && waitOf(heldIn(game.worn, 'offhand'), now).left <= 0 && affords(now)) { charge(now); if (!holding.down) holding.off = now + 400; }
        }
      }
      const charged = fight.charging.get(game.you);
      const { offhand, pendant } = game.worn, shield = shielded(), up = shield && fight.isUp(game.you), { boots } = dash, swing = fight.swingLeft(now);
      slots.offhand.button.classList.toggle('up', up);
      // A beam has nothing to wait for. Its slot is lit for as long as it is on.
      // With the newer kind of gear the weapon's slot never dims, not even for a slow swing, because the only wait there is belongs to the right click.
      signs.show('weapon', fight.channels ? { left: 0, every: 0, on: fight.channel } : SPIRIT.on || swing.every < SLOW_SWING ? { left: 0, every: 0 } : swing);
      const { shieldAgain } = fight;
      const surge = energy() === 'blue' && releaseOf(game).surge, second = { surge, ...(shield && shieldAgain ? { left: Math.max(0, shieldAgain.until - now), every: shieldAgain.every } : waitOf(heldIn(game.worn, 'offhand'), now)), on: up, short: !affords(now), locked: locked(), ...(offhand === 'silver_knives' && { charges: [knivesLeft(), KNIVES.most] as const }), ...(charged !== undefined && { on: true, ...(charges() !== 'rightClicks' && { charges: charges() === 'spear' ? [stabsAfter(now - charged), RUSH.held.length + 1] as const : [jumpsOf(chargeOf(now - charged)), STORM.jumps] as const }) }), taunts: shield && now >= fight.tauntAt };
      // With the newer kind of gear the right click has a sign of its own, so that the weapon never looks as if all of it had to wait.
      if (SPIRIT.on) { signs.show('right', second); if (has('offhand')) signs.show(slots.offhand.button, second); } else signs.show('offhand', second);
      signs.show('boots', boots ? { left: Math.max(0, 1 - dash.charge) * boots.recharge, every: boots.recharge, charges: [Math.floor(Math.min(boots.charges, dash.charge) + 1e-6), boots.charges] } : { left: 0, every: 0 });
      const third = pendant === 'fire_pendant' ? { left: (1 - fire.charge(now)) * FIREBALL.every, every: FIREBALL.every } : { ...waitOf(pendant, now), surge, short: energy() !== null && !surge && !spiritOf(game).has(RELEASES[energy()!].costs, now) };
      signs.show('pendant', third);
      if (SPIRIT.on && has('pendant')) signs.show(slots.pendant.button, third);
    },
  };
};
