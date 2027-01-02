// In worlds with gear: what the off-hand and the pendant do. Right click or the comma key uses the off-hand, and Shift or F the pendant.
// The slots left of the bar show all four abilities and their waits (ui/slot-waits.ts). Whoever plays with their fingers also gets round buttons,
// two of them from here. The Fire Pendant's own is the Fireball button, which stands where the pendant's is.
import { LEAP_STEPS, LEAPING, leapTo, POWERS, RUSHING } from '../../../rules/powers';
import { powersOf } from '../../powers';
import { HOP } from '../../../rules/features/crossbow';
import { ARRIVES, DASHES, GHOST, PASSES, RAMS } from '../../../rules/features/nightglass-shield';
import { FIGURE, STANDS, SWITCHES } from '../../../rules/features/daggers';
import { landsAt, whereIs, type Sending } from '../../../rules/features/sent';
import { sentOf } from '../../sent';
import { KNIVES } from '../../../rules/features/offhands';
import { knivesLeft } from '../../view/features/offhands';
import { notYet, REMEMBERS, type AbilityNews, type PressSlot } from '../../../rules/features/abilities';
import { energyIn, heldIn, isQuiver, ITEMS, powerIn, takesBoth, WEAR, type ItemId } from '../../../rules/items';
import { FIREBALL } from '../../../rules/features/fireball';
import { WEAPONS } from '../../../rules/features/combat';
import { RUSH, stabsAfter, stabsOf } from '../../../rules/features/spear';
import { heldFor, isHeld, jumpTo } from '../../../rules/features/right-clicks';
import { LEAP } from '../../../rules/features/right-clicks-more';
import { chargeOf, jumpsOf, STORM } from '../../../rules/features/storm-staff';
import { dashOf } from '../../dash';
import { fightOf, type Rams } from '../../fight';
import { fireballsOf } from '../../fireball';
import { buttonSigns, hasRight, type SlotState, SlotWaits } from '../slot-waits';
import { MORE_TIPS, rightPart } from '../tip';
import { pieceNow } from '../stats';
import { effectLines } from '../effect';
import { tellRightKnown } from '../right-known';
import { spiritOf } from '../../spirit';
import { releaseOf } from '../../release';
import './abilities.css';
import { CLICKS, rightCosts } from '../../../rules/clicks';
import { TANK } from '../../../rules/tank-trial';
import { NEW } from '../../../rules/new-board';
import { dashesWith, RELEASES, rushWith, SPIRIT } from '../../../rules/spirit';
import { aimed, clickless, inPuzzle, keyAim, type StartScreen } from './screen';
import { hands } from '../../hands';
import { SONG } from '../../../rules/songs';
import { asksFor, nextSong, playsNow, restsFor } from '../../songs';

export const isPendantKey = (code: string) => code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyF';
/** In tiles: how near to the mouse an enemy has to be to aim at it, and how far away one is still aimed at without a mouse. */
const HELP = 1, REACH = 9;
/** Milliseconds: a swing shorter than this doesn't show in the slot, which would only flicker. */
const SLOW_SWING = 600;
/** Milliseconds: after so long a press counts as holding, and while held it is tried again this often, because not every try does something. */
const HOLD = 250, AGAIN = 500;
/** What someone without a pendant hears, at most this often, in milliseconds. */
const NEEDS = 'You need a pendant for this.', SAYS = 6000;

/** Whose right click sends something out (rules/features/sent.ts). own: how it goes. wide: how wide it hits on its way, or 0. dashes: the move with which people dash to it when they press again. Without one they switch places with it. rams: that hits everyone on the way. */
const SENDS: { readonly [I in ItemId]?: { readonly own: Sending; readonly wide: number; readonly dashes?: number; readonly rams?: Rams } } = { nightglass_daggers: { own: FIGURE, wide: 0 }, nightglass_shield: { own: GHOST, wide: PASSES.wide, dashes: DASHES, rams: { ...RAMS, bursts: ARRIVES } } };
/** Milliseconds: so soon after it left nobody follows it, or the server might not have sent it yet. In tiles: so far past an enemy it goes for whoever has no mouse. */
const LEAVES = 70, PAST = 1.5;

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

  /** With the Moonwood Harp the right click goes on to the next song, in the middle of anything and as often as they press, until the first note of it is out: that one keeps them on it for a while (`SONG.rests`). Only after Shift is it an ability like any other. */
  const tunes = () => heldIn(game.worn, 'offhand') === 'moonwood_lantern' && !playsNow(game).ready;
  /** When the strong song was last pressed. A second press right after it is most likely the same one, so it changes nothing. */
  let sung = -Infinity, /** Until when a press that came just before they may change still counts. */ changes = 0;
  const tune = (now: number) => {
    if (now < sung + 300) return;
    const rests = restsFor(game, now);
    if (rests > 0) { if (rests <= REMEMBERS) changes = now + rests + 100; else { signs.refuse('right'); signs.refuse(slots.offhand.button); } return; }
    const song = nextSong(playsNow(game).song); asksFor(game, song); app.ask('harp', { song }); app.foretell('harp', { t: 'plays', who: game.you, song, ready: false });
  };
  /** What is held to charge it, and the feature that hears of it. */
  const CHARGED: { readonly [I in ItemId]?: 'storm' | 'spear' | 'rightClicks' } = { storm_staff: 'storm', edelweiss_spear: 'spear', bellringer: 'rightClicks' };
  /** since: when they began to charge it, if they did. */
  const press = (slot: PressSlot, to: { x: number; z: number } | null, since?: number) => {
    const item = heldIn(game.worn, slot);
    if (slot === 'offhand' && (tunes() || !may())) return false;
    const { position: me } = game, charged = chargeOf(performance.now() - (since ?? Infinity)), foe = (item === 'moonwood_lantern' || SENDS[item!]) && to ? null : item === 'storm_staff' && to ? fight.meantBy(to, HELP, STORM.reach, 0.2 + 0.3 * charged) : to ? fight.nearest(to.x, to.z, HELP) : fight.nearest(me.x, me.z, REACH), at = foe ?? to;
    const stabs = item === 'edelweiss_spear' ? stabsAfter(since === undefined ? 0 : performance.now() - since) : null;
    const aim = at && Math.hypot(at.x - me.x, at.z - me.z) > 0.2 ? Math.atan2(at.x - me.x, at.z - me.z) : fight.looks.get(game.you) ?? me.facing;
    // The figure of the daggers stands behind an enemy, or goes to the mouse.
    const stands = slot === 'offhand' && item === 'nightglass_daggers' ? fight.standsAt(aim) ?? to ?? { x: me.x + Math.sin(aim) * STANDS.alone, z: me.z + Math.cos(aim) * STANDS.alone } : null;
    const hops = slot === 'offhand' && item === 'emberwood_crossbow', dash = stabs ? fight.dashTo(aim, stabs) : slot === 'offhand' && item === 'thorn_sword' ? fight.leapTo(aim, LEAP.far, LEAP.stops, LEAP.homes) : slot === 'offhand' && item === 'bellringer' ? { dir: aim, far: jumpTo(at ? Math.hypot(at.x - me.x, at.z - me.z) : Infinity, since === undefined ? 0 : heldFor('bellringer', performance.now() - since)) } : hops ? { dir: aim, far: HOP.far } : null, way = hops ? aim + Math.PI : dash?.dir ?? aim, dir = hops ? aim : way;
    if (slot === 'offhand') fight.charged = isHeld(item) && since !== undefined ? heldFor(item, performance.now() - since) : 0;
    if (slot === 'offhand' && waitOf('offhand', performance.now()).left > 0 && SENDS[item!]) return false;
    if (slot === 'offhand' && takesBoth(item) && !SENDS[item!]) { const now = performance.now(); if (waitOf('offhand', now).left > 0 || !fight.special(now, dir, stabs === null ? null : stabsOf(stabs), dash?.far, way)) return false; }
    // It goes to the very spot, and past an enemy that nobody pointed at with a mouse.
    const sends = slot === 'offhand' && SENDS[item!] ? { far: at ? Math.hypot(at.x - me.x, at.z - me.z) + (foe ? PAST : 0) : SENDS[item!]!.own.far } : null, goal = stands ?? (sends ? { x: me.x + Math.sin(aim) * sends.far, z: me.z + Math.cos(aim) * sends.far } : at);
    if (sends && !fight.sends(performance.now(), dir, { ...goal!, item: item!, own: SENDS[item!]!.own, wide: SENDS[item!]!.wide })) return false;
    if (stabs) app.ask('spear', { stabs, far: dash!.far });
    else if (dash && !hops) app.ask(item === 'bellringer' ? 'rightClicks' : 'moreRightClicks', { far: dash.far });
    // Only healing looks at whom somebody points at.
    const who = item === 'life_pendant' || item === 'moonwood_lantern' ? app.pointedAt : null;
    if (slot === 'offhand' && item === 'moonwood_lantern') { sung = performance.now(); app.foretell('harp', { t: 'plays', who: game.you, song: playsNow(game).song, ready: false }); }
    app.ask('abilities', { press: slot, dir: Math.round(dir * 1000) / 1000, ...(goal && { x: Math.round(goal.x * 100) / 100, z: Math.round(goal.z * 100) / 100 }), ...(who !== null && { who }), ...(slot === 'offhand' && { seen: fight.sees }) });
    return true;
  };
  /** What you sent out with the weapon in your hands, and until when a press that came a moment too early still takes you there. */
  const ghostOut = () => { const one = sentOf(game).get(game.you); return one && one.item === heldIn(game.worn, 'offhand') ? one : null; };
  let follows = 0;
  /** You dash to it, wherever it is just now, or switch places with it. */
  const follow = (now: number) => {
    const one = ghostOut(); if (!one || now - one.off < LEAVES) return false;
    const { dashes, rams, own } = SENDS[one.item]!, { position: me } = game, at = whereIs(one, now), { x, z } = own.through ? landsAt(game.land, me, at) : at;
    if (dashes === undefined) { const dir = Math.round((game.face ?? me.facing) * 1000) / 1000; return fight.switches(now, dir, to => { app.ask('abilities', { press: 'offhand', dir, x: Math.round(to.x * 1000) / 1000, z: Math.round(to.z * 1000) / 1000, again: true }); }); }
    if (!fight.dashAt(now, { x, z }, dashes, rams, own)) return false;
    sentOf(game).delete(game.you); fight.note({ t: 'comes', by: game.you, x, z, dir: Math.atan2(x - me.x, z - me.z), n: 0 });
    app.ask('abilities', { press: 'offhand', dir: Math.round(Math.atan2(x - me.x, z - me.z) * 1000) / 1000, x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100, again: true });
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
  /** When each button is ready again, and how long its whole wait is. It goes on when people change gear, as on the server. */
  const waits = new Map<PressSlot, { until: number; every: number }>();
  const waitOf = (slot: PressSlot, now: number) => { const wait = heldIn(game.worn, slot) && waits.get(slot); return wait ? { left: Math.max(0, wait.until - now), every: wait.every } : { left: 0, every: 0 }; };
  /** Which pointer is on one of the round buttons. */
  let finger = -1;
  /** The Silver Staff, the Silver Spear and the Silver Hammer go off when the button is let go. Everything else is used again and again while it is held.
   * down: which button holds it now. at: since when. fresh: it was pressed just now, and doesn't wait for a swing to end. asked: when it was last used. off: until when it still tries to go off, for whoever lets go in the middle of a dash. */
  const holding = { down: null as string | null, at: 0, fresh: false, asked: 0, off: 0 };
  /** Whether what they hold has to be charged, and by which name its feature goes. */
  const charges = () => { const item = heldIn(game.worn, 'offhand'); return item ? CHARGED[item] ?? null : null; };
  const drop = () => { holding.off = 0; holding.fresh = false; if (fight.charging.delete(game.you)) for (const feature of new Set(Object.values(CHARGED))) app.ask(feature, { hold: false }); };
  /** Nothing is charged while you lie on the ground, sleep, or have a window or a puzzle open. */
  const unable = () => fight.lies || app.still || clickless();
  const giveUp = () => { holding.down = null; drop(); };
  const begin = (button: string) => { if (!holding.down) Object.assign(holding, { down: button, at: performance.now(), fresh: true, asked: performance.now() }); };
  const charge = (now: number) => { holding.fresh = false; const cut = fight.breakOff(now); fight.charging.set(game.you, now); app.ask(charges()!, { hold: true, ...(cut && { cut }) }); };
  // The newest press wins. Whichever button is still held then goes on between two swings.
  fight.dropCharge = drop;
  fight.between = (now, left) => {
    const item = heldIn(game.worn, 'offhand');
    if (!holding.down || !item || unable() || dash.active || waitOf('offhand', now).left > 0 || locked() || !affords(now)) return;
    if (charges()) { if (left === null || holding.at > left) charge(now); }
    else if (now - holding.at > HOLD && now - holding.asked > AGAIN) { holding.asked = now; press('offhand', holding.down === 'button' ? null : keyAim(app)); }
  };
  const letGo = (button: string) => {
    if (holding.down !== button) return;
    holding.down = null; if (fight.charging.has(game.you)) holding.off = performance.now() + 400;
  };
  const goOff = () => { const now = performance.now(), since = fight.charging.get(game.you); fight.charging.delete(game.you); if (dash.active || !press('offhand', keyAim(app), since)) { if (now < holding.off && since !== undefined) fight.charging.set(game.you, since); else giveUp(); } else holding.off = 0; };
  window.addEventListener('mouseup', e => { if (e.button === 2) letGo('mouse'); });
  window.addEventListener('keyup', e => { if (e.code === 'Comma') letGo('key'); });
  for (const type of ['pointerup', 'pointercancel'] as const) window.addEventListener(type, e => { if (e.pointerId === finger) letGo('button'); });
  // Some releases never arrive, such as over another window.
  window.addEventListener('blur', giveUp);
  document.addEventListener('visibilitychange', () => { if (document.hidden) giveUp(); });
  /** When Shift last went off, until the server says how long it waits. */
  let sent = -Infinity;
  /** A press of Shift or of the right button that came a moment too early, and until when it still goes off. */
  let shift = 0, right: { until: number; button: string } | null = null;
  const energy = () => (SPIRIT.on ? energyIn(game.worn.pendant) : null);
  /** Milliseconds until Shift can go off. */
  const shiftIn = (now: number) => {
    const state = spiritOf(game), kind = energy()!, short = RELEASES[kind].costs - state.left(now);
    return Math.max(waitOf('pendant', now).left, short <= 0 ? 0 : state.gains > 0 ? short / state.gains * 1000 : Infinity);
  };
  /** The ability begins on this page with the press, and the server hears where it goes. */
  const goPower = (now: number) => {
    sent = now;
    const power = powerIn(game.worn.pendant) ?? POWERS.now, me = { ...game.position }, facing = Math.round((fight.looks.get(game.you) ?? me.facing) * 1000) / 1000;
    // Without a mouse a leap goes to whoever is nearest, and lands just before them.
    const near = () => {
      const foe = fight.nearest(me.x, me.z, LEAPING.seeks);
      if (!foe) return null;
      // Also toward one that stands right beside you, and never the way you last walked.
      const far = Math.hypot(foe.x - me.x, foe.z - me.z) || 1, part = Math.max(0.3, far - ('radius' in foe ? foe.radius : 0) - 1) / far;
      return { x: me.x + (foe.x - me.x) * part, z: me.z + (foe.z - me.z) * part };
    };
    const at = power === 'leap' ? keyAim(app) ?? near() : null, to = leapTo(me, at, facing), cut = power !== 'vanish' && power !== 'banner' && fight.interrupt(now), dir = power === 'leap' ? Math.round(to.dir * 1000) / 1000 : facing;
    if (power === 'leap') { game.stopPull(); game.hurry(); }
    app.ask('abilities', { press: 'pendant', dir, ...(at && { x: Math.round(at.x * 100) / 100, z: Math.round(at.z * 100) / 100 }), ...(cut && { cut }) });
    powersOf(game).foretold(power, now);
    app.foretell('powers', { t: 'on', by: game.you, power, ms: 0, x: me.x, z: me.z, dir, ...(power === 'leap' && { far: to.far }), own: true });
    if (power === 'leap') game.pullAlong(dir, LEAP_STEPS.map(part => part * to.far), true);
    if (power === 'rush') { app.foretell('release', { by: game.you, kind: 'yellow', ms: RUSHING.lasts }); fight.hasten(1 + RUSHING.quicker); }
  };
  /** Shift goes off at once, whatever you are doing. An attack that hasn't landed stops for it and begins again. What you charge and a right click on its way go on, and don't hold it up. It never does the right click: people want to choose that moment themselves. */
  const goShift = (now: number) => {
    const kind = energy()!, { surge, drums } = releaseOf(game);
    shift = 0;
    // On trial, one strong ability for each pendant (rules/powers.ts).
    if (POWERS.on) { goPower(now); return; }
    // On trial, a pendant that only plays into the patches.
    if (TANK.pendants || NEW.on) { sent = now; app.ask('abilities', { press: 'pendant', dir: Math.round((fight.looks.get(game.you) ?? game.position.facing) * 1000) / 1000 }); app.foretell('release', { by: game.you, kind, ms: 900, brief: true }); return; }
    // One Surge at a time. Whoever presses again sees and hears that it is there, and what takes it.
    if (kind === 'blue' && surge && !drums) { sent = now; app.foretell('release', { by: game.you, kind, ms: RELEASES.blue.lasts, again: true }); app.say('Your Surge is ready. Your next strike uses it.'); return; }
    // The server says why this comes to nothing.
    if (kind === 'blue' && !game.worn.weapon) { press('pendant', keyAim(app)); return; }
    if (kind === 'white' && !dash.boots) { press('pendant', keyAim(app)); return; }
    sent = now;
    const cut = fight.interrupt(now), pendant = pieceNow(`${kind}_pendant`), dashes = dashesWith(pendant?.drums), element = pendant?.elements[0];
    app.ask('abilities', { press: 'pendant', dir: Math.round((fight.looks.get(game.you) ?? game.position.facing) * 1000) / 1000, ...(cut && { cut }) });
    app.foretell('release', { by: game.you, kind, ms: RELEASES[kind].lasts, ...(kind === 'blue' && drums && { drums }), ...(kind === 'white' && { dashes }), ...(element && { element }) });
    if (kind === 'white') dash.flit(now, dashes, RELEASES.white.lasts);
    if (heldIn(game.worn, 'offhand') === 'moonwood_lantern') app.foretell('harp', { t: 'plays', who: game.you, song: playsNow(game).song, ready: true });
    if (kind === 'yellow') fight.hasten(1 + rushWith(pieceNow('yellow_pendant')?.efficacy).quicker);
  };
  const pressShift = () => {
    const now = performance.now(), { surge, drums } = releaseOf(game), ms = energy() === 'blue' && surge && !drums ? 0 : shiftIn(now);
    // Twice in a row is once.
    if (fight.lies || now - sent < AGAIN) return;
    if (ms <= 0) { goShift(now); return; }
    if (ms <= REMEMBERS) { shift = now + REMEMBERS + 100; return; }
    refuseShift(now);
  };
  const refuseShift = (now: number) => {
    shift = 0;
    const kind = energy()!, { left } = waitOf('pendant', now);
    signs.refuse('pendant'); signs.refuse(slots.pendant.button);
    if (left > 0) app.say(notYet(kind, left));
    else { spiritOf(game).shortAt = now; app.say(`Not enough energy for a ${RELEASES[kind].name} yet.`); }
  };
  /** Uses it, or begins to charge it. */
  const use = (slot: PressSlot, to: { x: number; z: number } | null, button: string) => {
    if (slot === 'offhand' && ghostOut()) { const now = performance.now(); right = null; if (SENDS[ghostOut()!.item]!.dashes === undefined && fight.tooSoon(now)) return; if (!unable() && !follow(now)) follows = now + REMEMBERS; return; }
    if (slot === 'offhand' && !unable() && !may()) return;
    if (slot === 'offhand' && tunes()) { if (!unable()) tune(performance.now()); return; }
    if (slot === 'pendant' && energy()) { pressShift(); return; }
    if (slot !== 'offhand') { press(slot, to); return; }
    const now = performance.now(), { left } = waitOf('offhand', now);
    begin(button); right = null;
    if (left > REMEMBERS) { signs.refuse('right'); signs.refuse(slots.offhand.button); }
    // In a dash, in another right click and just before it is ready, it waits a moment.
    if (!charges() && !press(slot, to) && left <= REMEMBERS && !unable()) right = { until: now + Math.max(REMEMBERS, left + 100), button };
  };
  const has = (slot: PressSlot) => slots[slot].item !== null;

  return {
    welcome() { waits.clear(); shift = 0; right = null; sent = -Infinity; holding.down = null; holding.off = 0; holding.fresh = false; },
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
      const { slot, ready, every } = news as AbilityNews;
      waits.set(slot, { until: performance.now() + ready, every });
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
      // The patches' words say how much a press sets off, which depends on the pendant that you wear.
      if (POWERS.swaps) POWERS.now = powerIn(game.worn.pendant) ?? POWERS.now;
      if (changes && (now > changes || !tunes() || unable())) changes = 0; else if (changes && restsFor(game, now) <= 0) { changes = 0; tune(now); }
      if (follows && (now > follows || unable() || !ghostOut() || follow(now))) follows = 0;
      if (shift) { if (!energy() || fight.lies) shift = 0; else if (shiftIn(now) <= 0) goShift(now); else if (now > shift) refuseShift(now); }
      if (right) {
        const { until, button } = right;
        if (now > until || unable() || locked() || charges()) right = null;
        else if (!dash.active && affords(now) && press('offhand', button === 'button' ? null : keyAim(app))) { right = null; holding.asked = now; }
      }
      if (holding.down || holding.off || holding.fresh || fight.charging.has(game.you)) {
        const begun = holding.off || fight.charging.has(game.you);
        if (!charges() && begun) giveUp();
        // Nothing goes off behind a window. A dash keeps the charge of every weapon, and it goes on growing meanwhile: Tobias asked for that. The way out is an attack.
        else if (begun && unable()) drop();
        else if (holding.off) goOff();
        else if (holding.fresh) {
          if (!charges() || unable() || now - holding.at > REMEMBERS) holding.fresh = false;
          // Whoever let go of it meanwhile gets the quickest one.
          else if (!dash.active && waitOf('offhand', now).left <= 0 && affords(now)) { charge(now); if (!holding.down) holding.off = now + 400; }
        }
      }
      const charged = fight.charging.get(game.you);
      const { offhand, pendant } = game.worn, { boots } = dash, swing = fight.swingLeft(now);
      // A beam has nothing to wait for. Its slot is lit for as long as it is on.
      // With the newer kind of gear the weapon's slot never dims, not even for a slow swing, because the only wait there is belongs to the right click.
      const surge = energy() === 'blue' && releaseOf(game).surge;
      signs.show('weapon', { surge, ...(fight.channels ? { left: 0, every: 0, on: fight.channel } : SPIRIT.on || swing.every < SLOW_SWING ? { left: 0, every: 0 } : swing) });
      const second = { surge: surge || (heldIn(game.worn, 'offhand') === 'moonwood_lantern' && playsNow(game).ready), ...(ghostOut() && ghostOut()!.switches !== 0 ? { left: 0, every: 0, on: true, ...(ghostOut()!.switches && { charges: [ghostOut()!.switches!, SWITCHES] as const }) } : heldIn(game.worn, 'offhand') === 'moonwood_lantern' ? { left: tunes() ? restsFor(game, now) : 0, every: SONG.rests } : waitOf('offhand', now)), short: !affords(now) && !ghostOut()?.switches, locked: locked(), ...(offhand === 'silver_knives' && { charges: [knivesLeft(), KNIVES.most] as const }), ...(charged !== undefined && { on: true, ...(charges() !== 'rightClicks' && { charges: charges() === 'spear' ? [stabsAfter(now - charged), RUSH.held.length + 1] as const : [jumpsOf(chargeOf(now - charged)), STORM.jumps] as const }) }) };
      // With the newer kind of gear the right click has a sign of its own, so that the weapon never looks as if all of it had to wait.
      if (SPIRIT.on) { signs.show('right', second); if (has('offhand')) signs.show(slots.offhand.button, second); } else signs.show('offhand', second);
      const dashes: SlotState = boots ? { flits: dash.flies > 0, left: Math.max(0, 1 - dash.charge) * boots.recharge, every: boots.recharge, charges: [Math.min(boots.charges, dash.charge), boots.charges] } : { left: 0, every: 0 };
      signs.show('boots', dashes);
      const button = document.getElementById('dash');
      if (button) signs.show(button, dashes);
      const third = pendant === 'fire_pendant' ? { left: (1 - fire.charge(now)) * FIREBALL.every, every: FIREBALL.every } : { ...waitOf('pendant', now), short: energy() !== null && !surge && !spiritOf(game).has(RELEASES[energy()!].costs, now) };
      signs.show('pendant', third);
      if (SPIRIT.on && has('pendant')) signs.show(slots.pendant.button, third);
    },
  };
};
