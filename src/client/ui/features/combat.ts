// Hearts, the Punch button and the sounds of a fight.
import { OWN_HIT } from '../../own-hit';
import { OwnEdge, OwnTint } from './own-edge';
import { snowfall } from '../../view/mountain/ground';
import { bossAggro } from './aggro-boss';
import { elementsOf } from '../../elements';
import { WEAPONS } from '../../../rules/features/combat';
import { kinOf } from '../../../rules/features/combat';
import { isQuiver, listItems } from '../../../rules/items';
import { isDry } from '../../view/shelter';
import { SKY } from '../../view/sky';
import { inCave } from '../../old-puzzles';
import { fightOf } from '../../fight';
import { allyBars } from '../../ally-bars';
import { Later } from '../../seen';
import { healthShown, isReviving, revivedFor } from '../../revive';
import { REVIVE } from '../../../rules/features/revive';
import { picture } from '../pictures';
import { FIST } from './gear';
import './combat.css';
import { TRY } from '../../address';
import { ahead } from '../../view/ahead';
import { shore } from '../../shore';
import { soundFiles } from '../../sound-files';
import { FightSounds } from './combat-sounds';
import { menu } from '../menu';
import { DamageNumbers } from './damage';
import { StackMarks } from './stack-marks';
import { damagePage } from './damage-try';
import { Hearts } from './hearts';
import { armorSign } from './armor';
import { LowHealth, pretend } from './low-health';
import { GUARDED, HELPING } from '../../../rules/helping';
import { knobsFor } from '../../tune';
import { pullSliders } from './pull-sliders';
import { aimed, clickless, DEV, keyAim, side, type StartScreen } from './screen';
import { AT_HAND, BITES } from '../../fed';
import { ITEMS } from '../../../rules/items';
import { hands } from '../../hands';
import { glowCursor } from '../../cursor';

/** With an angry imp this close, a tap near you is a punch and not a walk. A peaceful one has to be tapped itself. */
const FIGHTING = 4, NEAR = 2.6, ON_IT = 0.9;
/** Whoever still presses after so many milliseconds is holding, and not just clicking. */
const HOLD = 250;
/** Sooner for the daggers, whose first two cuts come right behind each other. */
const holdOf = (weapon: string) => (weapon === 'nightglass_daggers' ? 150 : HOLD);

/** What heals with its left click. */
const HEALERS: ReadonlySet<string> = new Set(['bloom_staff', 'cloud_staff', 'moonwood_lantern', 'harvest_sickle']);
/** Sliders for how weapons help friends, on the page for trying fights. */
knobsFor('bloom_staff', 'Healing friends', HELPING, { beam: ['How many times as much healing', 0.5, 4], aims: ['How much the beam prefers a hurt friend, tiles', 0, 3] });
knobsFor('harvest_sickle', 'Healing friends', HELPING, { sweep: ['Finisher heals', 0, 40] });
for (const shield of ['acorn_shield', 'silver_shield', 'nightglass_shield'] as const) knobsFor(shield, 'Friends take less damage', GUARDED, { much: ['How much less', 0, 0.6], lasts: ['How long, ms', 500, 12000], tiles: ['Tiles', 1, 10] });

export const combat: StartScreen = app => {
  const later = new Later();
  const fight = fightOf(app.game), sounds = new FightSounds(), hud = document.getElementById('hud')!;
  /** With something that heals in your hand every friend's health shows, and the one your healing goes to stands out. */
  const aimBars = () => {
    const { game } = app, { weapon, beam } = fight, onto = beam ? beam.to : app.pointedAt;
    allyBars.heals = HEALERS.has(kinOf(weapon)) || HEALERS.has(weapon) || game.worn.pendant === 'life_pendant' || elementsOf(game).edges.get(game.you) === 'life';
    allyBars.meant = allyBars.heals && onto !== null && onto !== game.you ? onto : null;
  };
  const make = (id: string, tag = 'div') => { const e = document.createElement(tag); e.id = id; return e; };
  const damage = new DamageNumbers(app), stacks = new StackMarks(app), eyes = bossAggro(app), trying = TRY.includes('show=numbers') ? damagePage(app, damage) : null, hearts = new Hearts(), armor = armorSign(hearts.element), low = new LowHealth(sounds), hurt = make('hurt'), edge = new OwnEdge(), tint = new OwnTint(), punch = make('punch', 'button') as HTMLButtonElement;
  punch.type = 'button'; let armed: string | null = null;
  const atHand = () => AT_HAND.get(app.game)?.() ?? null;
  // With gear, slot-waits.css shows it to whoever plays with their fingers.
  hands.follow(() => { punch.hidden = !app.game.gear && !hands.touch; });
  // On press and not on release, so that it feels quick. Only a keyboard's click has no pointer.
  punch.addEventListener('pointerdown', e => { e.preventDefault(); const food = atHand(); if (food) { BITES.get(app.game)?.(food); return; } finger = e.pointerId; press('button', null); });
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
  /** Until when a beam stays on although nothing is held: a tap on the land brings one cast, and a short click lasts until its first pulse, or whoever clicks as with a sword would never hit. */
  let stays = 0;
  const press = (by: string, at: { x: number; z: number } | null) => {
    const now = performance.now(); sounds.wake(); using = by;
    held.add(by); since = now;
    // The Wooden Staff is on for as long as it is held, see `frame`.
    if (fight.channels) { stays = Math.max(stays, now + WEAPONS.bloom_staff.moves[0].contact + 100); begin(now, at); return; } fight.want(now); go(now, at);
  };
  const begin = (now: number, at: { x: number; z: number } | null) => { fight.channel = true; fight.want(now); go(now, at); };
  /** Your beam ends at once, and there is nothing to wait for before the next one. */
  const stop = () => { fight.channel = false; fight.letGo(app.game.you); app.ask('healing', { stop: true }); };
  /** What you punched with last, which says where the next punch aims. */
  let using = '';
  const aim = () => (using === 'mouse' ? aimed(app) : using === 'Period' ? keyAim(app) : null);
  /** Whether the beam of your Wooden Staff heals friends. */
  const mends = () => !!HELPING.bare || elementsOf(app.game).edges.get(app.game.you) === 'life';
  fight.points = () => {
    fight.over = using === 'mouse' || (using === 'Period' && app.game.face !== null) ? app.foe?.id ?? null : null;
    const onto = fight.channel ? fight.turnBeam(mends() && app.pointedAt !== app.game.you ? app.pointedAt : null, aim(), elementsOf(app.game).edges.get(app.game.you) === 'life') : null; if (onto) app.ask('healing', onto);
  };
  menu.ways.sound = sounds;
  hud.prepend(tint.element, low.element, hurt, edge.element); hud.append(hearts.element, punch); if (DEV) side().append(...pullSliders(fight));

  ahead(() => sounds.prepare());
  soundFiles.begin(); shore.begin();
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

  let last = 0, dripped = -1e9;
  return {
    welcome() { edge.clear(); tint.clear(); dripped = -1e9; later.welcome(); damage.clear(); stacks.clear(); trying?.welcome(); },
    still: () => fight.lies,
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
      aimBars();
      const late = later.frame(now); if (late !== null) app.ask('combat', { late });
      // Only once you are free, so that letting go doesn't leave one more punch waiting.
      const free = () => !fight.busy(app.game.you, now) && !fight.charging.has(app.game.you);
      // The off-hand first, if its button is held too: it goes on between two swings.
      if (free() && !fight.waiting) fight.between?.(now, held.size ? since : null);
      if (held.size && now - since > holdOf(fight.weapon) && free() && !fight.channels) fight.want(now, true);
      // It ends at once as the button is let go, and is back for whoever still holds it when they stand up again.
      if (fight.channels && held.size && !fight.channel && !fight.lies && !clickless() && free()) begin(now, aim());
      // It ends with the last heart, at a puzzle, and with another weapon in hand. A dash only breaks it off for a moment.
      if (fight.channel && ((!held.size && now > stays) || !fight.channels || fight.lies || clickless())) stop();
      if (fight.channel && free()) fight.want(now, true);
      // Whoever lets go in a dash, or while their shield is on its way, wants no more.
      if (!held.size && !fight.channel) fight.unwant();
      fight.holds(now, held.size > 0);
      fight.points?.();
      const to = fight.follow(now, aim() ?? keyAim(app)); if (to) app.ask('bow', to);
      const turned = fight.steer(now, aim(), using === 'mouse' || using === 'Period' ? hand : null, held.size > 0); if (turned) app.ask('combat', turned);
      go(now, aim());
      glowCursor( fight.busy(app.game.you, now) || fight.charging.has(app.game.you) || !!fight.channel, now);
      const food = atHand(), shows = food ?? fight.weapon, word = food ? `Hold to eat: ${ITEMS[food].name}` : fight.weapon === 'fists' ? 'Punch' : kinOf(fight.weapon) === 'bloom_staff' ? elementsOf(app.game).edges.get(app.game.you) === 'life' ? 'Heal' : 'Shoot' : kinOf(fight.weapon) === 'willow_bow' ? 'Shoot' : 'Swing';
      // What you strike with, in the same style as the buttons beside it. The word is for whoever has the page read out.
      if (shows !== armed) { armed = shows; punch.innerHTML = shows === 'fists' ? FIST : `${picture(shows, false, true)}${food ? '<b>Hold: Eat</b>' : ''}`; }
      if (punch.ariaLabel !== word) punch.ariaLabel = word;
      for (const h of fight.happened) {
        // You hear yourself wake up only once Wim's light lifts you.
        if (h.t === 'woke' && h.who === app.game.you) { chimes = true; continue; }
        if (h.t === 'no-arrows') {
          app.say(listItems(app.game.bag).some(([item]) => isQuiver(item)) ? 'Put on your quiver to shoot.' : 'You need a quiver to shoot.');
          for (const slot of document.querySelectorAll('.gear [data-wear="offhand"]')) slot.animate([{ scale: 1, opacity: 1 }, { scale: 1.22, opacity: 1, offset: 0.3 }, { scale: 1, opacity: 1 }], { duration: 420, iterations: 2, easing: 'ease-out' });
          continue;
        }
        sounds.play(h, app.game);
        if (OWN_HIT.on && (h.t === 'bit' || h.t === 'fell') && h.who === app.game.you && fight.ownHurt && h.did) { edge.struck(fight.ownHurt, now); tint.struck(fight.ownHurt.share, now); }
        if (!OWN_HIT.on && h.t === 'bit' && h.who === app.game.you) hurt.animate([{ opacity: 1 }, { opacity: 0.85, offset: 0.25 }, { opacity: 0 }], 600);
      }
      if (fight.drainedAt > dripped) { dripped = fight.drainedAt; edge.drips(now); }
      edge.frame(now, Math.min(100, now - last)); tint.frame(now);
      if (chimes && revivedFor(fight, app.game.you, now) > REVIVE.rise) { chimes = false; sounds.play({ t: 'woke', who: app.game.you }, app.game); }
      sounds.rain(SKY.uRain.value * (1 - snowfall.much) * (inCave(app.game) ? 0.3 : isDry(app.game.position.x, app.game.position.z) ? 0.5 : 1)); soundFiles.around(app.game, now); shore.frame(app.game, now);
      damage.frame(now); stacks.frame(now); eyes();
      trying?.frame();
      const played = pretend.share === null ? null : Math.max(1, Math.floor(fight.most * pretend.share + 1e-6)), health = played ?? healthShown(fight, app.game.you, now);
      hearts.frame(health, fight.most, now, Math.min(100, now - last));
      low.frame(fight.isDown || isReviving(fight, app.game.you, now) ? 0 : played ?? fight.health, fight.most, now);
      hearts.shake(low.stage); armor(app.game.gear ? fight.armor : 0);
      last = now;
    },
  };
};
