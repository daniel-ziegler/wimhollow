// Hearts, the Punch button and the sounds of a fight.
import { elementsOf } from '../../elements';
import { WEAPONS } from '../../../rules/features/combat';
import { kinOf } from '../../../rules/features/combat';
import { isQuiver, listItems } from '../../../rules/items';
import { fightOf } from '../../fight';
import { Later } from '../../seen';
import { healthShown, isReviving, revivedFor } from '../../revive';
import { REVIVE } from '../../../rules/features/revive';
import './combat.css';
import { TRY } from '../../address';
import { ahead } from '../../view/ahead';
import { FightSounds } from './combat-sounds';
import { menu } from '../menu';
import { DamageNumbers } from './damage';
import { damagePage } from './damage-try';
import { Hearts } from './hearts';
import { LowHealth } from './low-health';
import { boardNow } from './patchwork';
import { work } from '../../../rules/patchwork';
import { AID_REACH, AIDS, HELPING, OWN } from '../../../rules/helping';
import { knobsFor } from '../../tune';
import { pullSliders } from './pull-sliders';
import { aimed, clickless, DEV, keyAim, side, type StartScreen } from './screen';

/** With an angry imp this close, a tap near you is a punch and not a walk. A peaceful one has to be tapped itself. */
const FIGHTING = 4, NEAR = 2.6, ON_IT = 0.9;
/** Whoever still presses after so many milliseconds is holding, and not just clicking. */
const HOLD = 250;

/** Sliders for the Helping Hand on the page for trying fights. */
knobsFor('helping_hand', 'Helping Hand', HELPING, { weaker: ['Less damage to enemies', 0, 0.8], waits: ['Alone or not: how long until it changes, ms', 0, 10000], alone: ['With the penalty kept alone: this part of it for yourself', 0, 1], near: ['A friend counts as near up to, tiles', 2, 20], life: ['With Life: how many times the healing', 1, 3], aims: ['Beam: how much it prefers a hurt friend, tiles', 0, 3], wide: ['Silver Staff and arrows: extra reach for friends, tiles', 0, 2], sweep: ['Wooden Sickle, earlier numbers: last hit heals', 0, 40], twirl: ['Silver Staff: last hit heals', 0, 40] });
knobsFor('helping_hand', 'Silver Staff: what its bolt heals', HELPING.bolt as unknown as Record<string, number>, { 0: ['A quick press', 0, 30], 1: ['A full charge', 0, 50] });
knobsFor('helping_hand', 'Swords: friends take less damage', AIDS.guard, { much: ['How much less', 0, 0.8], lasts: ['How long, ms', 500, 12000] });
knobsFor('helping_hand', 'Hammers: friends do more damage', AIDS.strong, { much: ['How much more', 0, 1], lasts: ['How long, ms', 500, 12000] });
knobsFor('helping_hand', 'Bows: friends attack faster', AIDS.quick, { much: ['How much faster', 0, 1], lasts: ['How long, ms', 500, 12000] });
knobsFor('helping_hand', 'Swords and hammers: how far it reaches', AID_REACH, { tiles: ['Tiles', 1, 10] });
knobsFor('helping_hand', 'Sickle, spear and shields: less damage to enemies', OWN.cost, { weaker: ['How much less', 0, 0.8] });
knobsFor('helping_hand', 'Wooden Sickle: healing', OWN.sickle, { heals: ['Last hit heals', 0, 60] });
knobsFor('helping_hand', 'Shields: friends take less damage', OWN.shield, { much: ['How much less', 0, 0.8], lasts: ['How long, ms', 500, 12000], tiles: ['Tiles', 1, 10] });
knobsFor('helping_hand', 'Silver Spear: friends attack faster', OWN.spear, { much: ['How much faster', 0, 1], lasts: ['How long, ms', 500, 12000], tiles: ['Tiles', 1, 10] });

export const combat: StartScreen = app => {
  const later = new Later();
  const fight = fightOf(app.game), sounds = new FightSounds(), hud = document.getElementById('hud')!;
  const make = (id: string, tag = 'div') => { const e = document.createElement(tag); e.id = id; return e; };
  const damage = new DamageNumbers(app), trying = TRY.includes('show=numbers') ? damagePage(app, damage) : null, hearts = new Hearts(), low = new LowHealth(sounds), hurt = make('hurt'), punch = make('punch', 'button') as HTMLButtonElement;
  punch.type = 'button'; punch.textContent = 'Punch';
  // With gear, slot-waits.css shows it to whoever plays with their fingers.
  punch.hidden = !app.game.gear && !matchMedia('(pointer: coarse)').matches;
  // On press and not on release, so that it feels quick. Only a keyboard's click has no pointer.
  punch.addEventListener('pointerdown', e => { e.preventDefault(); finger = e.pointerId; press('button', null); });
  punch.addEventListener('click', e => { if (e.detail === 0) { press('button', null); held.clear(); } punch.blur(); });
  for (const type of ['pointerup', 'pointercancel'] as const) window.addEventListener(type, e => { if (e.pointerId === finger) held.delete('button'); if (e.pointerType === 'mouse') held.delete('mouse'); });
  // While the right button is still down, the left one coming up is no pointerup.
  window.addEventListener('mouseup', e => { if (e.button === 0) held.delete('mouse'); });
  window.addEventListener('keyup', e => held.delete(e.code));
  window.addEventListener('blur', () => held.clear());
  /** Wim has yet to lift you. */
  let chimes = false;
  /** What is held down to punch: keys by their code, the button or the mouse. Holding goes on punching. */
  const held = new Set<string>();
  /** When the last of them went down, and which pointer is on the button. */
  let since = 0, finger = -1;
  /** Where the mouse is on the screen, whose shorter side is 1. */
  let hand: { x: number; y: number } | null = null;
  for (const type of ['pointermove', 'pointerdown'] as const) window.addEventListener(type, e => { const side = Math.min(innerWidth, innerHeight) || 1; hand = e.pointerType === 'mouse' ? { x: e.clientX / side, y: e.clientY / side } : null; }, { capture: true, passive: true });
  /** Punches at once if you are free to, and otherwise as soon as you are. */
  const go = (now: number, at: { x: number; z: number } | null) => { const ask = fight.punch(now, at, at && (using === 'mouse' || using === 'Period') ? hand : null); if (ask?.leaps) app.game.hurry(); if (ask) app.ask('combat', ask); };
  const press = (by: string, at: { x: number; z: number } | null) => {
    const now = performance.now(); sounds.wake(); using = by;
    held.add(by); since = now;
    // The Wooden Staff is on for as long as it is held, see `frame`.
    if (fight.channels) { begin(now, at); return; } fight.want(now); go(now, at);
  };
  /** Until when a beam stays on although nothing is held: a tap on the land brings one cast. */
  let stays = 0;
  const begin = (now: number, at: { x: number; z: number } | null) => { fight.channel = true; if (!fight.isUp(app.game.you)) { fight.want(now); go(now, at); } };
  /** Your beam ends at once, and there is nothing to wait for before the next one. */
  const stop = () => { fight.channel = false; fight.letGo(app.game.you); app.ask('healing', { stop: true }); };
  /** What you punched with last, which says where the next punch aims. */
  let using = '';
  const aim = () => (using === 'mouse' ? aimed(app) : using === 'Period' ? keyAim(app) : null);
  /** Whether your weapon heals friends: with Life, or with a Helping Hand on the patchwork. */
  let laid: ReturnType<typeof boardNow> = null, helps = false;
  const mends = () => { const board = boardNow(); if (board !== laid) { laid = board; helps = !!board && !!work(board).cores.weapon?.friends; } return helps || elementsOf(app.game).edges.get(app.game.you) === 'life'; };
  fight.points = () => {
    fight.over = using === 'mouse' || (using === 'Period' && app.game.face !== null) ? app.foe?.id ?? null : null;
    const onto = fight.channel ? fight.turnBeam(mends() && app.pointedAt !== app.game.you ? app.pointedAt : null, aim()) : null; if (onto) app.ask('healing', onto);
  };
  menu.ways.sound = sounds;
  hud.prepend(low.element, hurt); hud.append(hearts.element, punch); if (DEV) side().append(...pullSliders(fight));

  ahead(() => sounds.prepare());
  // The browser prepares the round shade over a slot that waits, and a wide soft glow, only when it first paints one, which can stop the picture for up to 0.3 seconds.
  // So it paints them now, in colors far too faint to see. A faint `opacity` would not do, because then it paints nothing.
  ahead(() => {
    for (const look of ['width: 60px; height: 60px; border-radius: 12px; background: conic-gradient(transparent .3turn, rgb(29 24 48 / .004) 0)', 'inset: 0; box-shadow: inset 0 0 6rem 1rem rgb(196 82 74 / .004)']) {
      const e = make('', 'i'); e.style.cssText = `position: absolute; z-index: 99; pointer-events: none; ${look}`;
      document.body.append(e); setTimeout(() => e.remove(), 2000);
    }
  });
  // Someone who is hurt before their first punch hears it too.
  for (const type of ['pointerdown', 'keydown'] as const) window.addEventListener(type, () => sounds.wake(), { once: true });

  let last = 0;
  return {
    welcome() { later.welcome(); damage.clear(); trying?.welcome(); },
    still: () => fight.isDown,
    pace: () => fight.pace,
    key(code) {
      if (code === 'Space') sounds.wake();
      // The key with the period on most keyboards does the same as the left mouse button.
      if (code === 'Period' && !clickless()) { press(code, keyAim(app)); return true; }
      if (code !== 'KeyJ') return false;
      press(code, null);
      return true;
    },
    press(x, z) { press('mouse', aimed(app, { x, z })); return true; },
    tap(x, z) {
      const me = app.game.position, dx = x - me.x, dz = z - me.z;
      if (Math.hypot(dx, dz) > NEAR || !(fight.nearest(me.x, me.z, FIGHTING, true) || fight.nearest(x, z, ON_IT))) return false;
      // A tap beside you begins a beam, and that ends by itself after one cast. The button keeps it on.
      if (fight.channels && fight.channel) return false;
      using = ''; sounds.wake();
      if (fight.channels) { stays = performance.now() + WEAPONS.bloom_staff.moves[0].time; begin(performance.now(), { x, z }); } else { fight.want(performance.now()); go(performance.now(), { x, z }); }
      return true;
    },
    frame(now) {
      const late = later.frame(now); if (late !== null) app.ask('combat', { late });
      // Only once you are free, so that letting go doesn't leave one more punch waiting.
      const free = () => !fight.busy(app.game.you, now) && !fight.charging.has(app.game.you);
      // The off-hand first, if its button is held too: it goes on between two swings.
      if (free() && !fight.waiting) fight.between?.(now, held.size ? since : null);
      if (held.size && now - since > HOLD && free() && !fight.channels) fight.want(now, true);
      // It ends at once as the button is let go, and is back for whoever still holds it when they stand up again.
      if (fight.channels && held.size && !fight.channel && !fight.isDown && !clickless() && free()) begin(now, aim());
      // It ends with the last heart, at a puzzle, and with another weapon in hand. A dash or a raised shield only breaks it off for a moment.
      if (fight.channel && ((!held.size && now > stays) || !fight.channels || fight.isDown || clickless())) stop();
      if (fight.channel && free() && !fight.isUp(app.game.you)) fight.want(now, true);
      // Whoever lets go in a dash, or while their shield is on its way, wants no more.
      if (!held.size && !fight.channel) fight.unwant();
      fight.points?.();
      const to = fight.follow(now, aim()); if (to) app.ask('bow', to);
      const turned = fight.steer(now, aim(), using === 'mouse' || using === 'Period' ? hand : null, held.size > 0); if (turned) app.ask('combat', turned);
      go(now, aim());
      const word = fight.weapon === 'fists' ? 'Punch' : kinOf(fight.weapon) === 'bloom_staff' ? mends() ? 'Heal' : 'Shoot' : kinOf(fight.weapon) === 'willow_bow' ? 'Shoot' : 'Swing';
      if (punch.textContent !== word) punch.textContent = word;
      for (const h of fight.happened) {
        // You hear yourself wake up only once Wim's light lifts you.
        if (h.t === 'woke' && h.who === app.game.you) { chimes = true; continue; }
        if (h.t === 'no-arrows') {
          app.say(listItems(app.game.bag).some(([item]) => isQuiver(item)) ? 'Put on your quiver to shoot.' : 'You need a quiver to shoot.');
          for (const slot of document.querySelectorAll('.gear [data-wear="offhand"]')) slot.animate([{ scale: 1, opacity: 1 }, { scale: 1.22, opacity: 1, offset: 0.3 }, { scale: 1, opacity: 1 }], { duration: 420, iterations: 2, easing: 'ease-out' });
          continue;
        }
        sounds.play(h, app.game);
        if (h.t === 'bit' && h.who === app.game.you) hurt.animate([{ opacity: 1 }, { opacity: 0.85, offset: 0.25 }, { opacity: 0 }], 600);
      }
      if (chimes && revivedFor(fight, app.game.you, now) > REVIVE.rise) { chimes = false; sounds.play({ t: 'woke', who: app.game.you }, app.game); }
      damage.frame(now);
      trying?.frame();
      const health = healthShown(fight, app.game.you, now);
      hearts.frame(health, fight.most, now, Math.min(100, now - last));
      low.frame(fight.isDown || isReviving(fight, app.game.you, now) ? 0 : fight.health, fight.most, now);
      last = now;
    },
  };
};
