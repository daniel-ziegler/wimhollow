// The page for trying weapons and off-hands (SHOW=offhands): what to wear, whom to fight, and how much each hit does.
import { TRY } from '../../address';
import { METAL } from '../../../rules/gear-items';
import './weapons-try.css';
import { boardFor, CHOICES, withQuiver, type Choice, type FoesName } from '../../../rules/features/offhands-try';
import { kinOf } from '../../../rules/features/combat';
import { wearOf, ITEMS, takesBoth, type ItemId } from '../../../rules/items';
import { attachedOn } from '../board-text';
import { picture } from '../pictures';
import { linesOf, plainOf } from '../effect';
import { itemEffects, rightEffects } from '../item-effects';
import { hitNumbers } from './hit-numbers';
import { side, type App, type StartScreen } from './screen';
import { onQuickGear } from '../quick-gear';
import { hands } from '../../hands';

const TRYING = TRY.includes('show=offhands');
const NAMES: Record<keyof Choice, string> = { offhand: 'Off-hand', weapon: 'Weapon', pendant: 'Pendant', patch: 'Patch' };
const FOES: Record<FoesName, string> = { imps: 'Seven imps', mixed: 'Mixed group', wartlock: 'The Wartlock' };
/** What to do, and when. */
export const HOW: Record<string, string> = {
  greatsword: 'Hold left click for two wide cuts and a slash from behind you to behind you. PRESS to dig it under whoever is in front of you and toss them over your head: they crash down behind you and lie there dizzy.',
  moonsliver: 'Hold left click for the whole combo: a stab, three quick cuts, and a deep stab that sends a lance of light ahead.',
  nightglass_halberd: 'Hold left click: a quick jab, two wide sweeps that rake everyone together, and a deep jab into the heap. Then you rip the axe out of them, and it comes down on them. PRESS to hook the enemy you point at and swing it around you into all the others.',
  moonwood_lantern: 'Hold left click on an enemy: the note bounces on to a friend, to the next enemy and back again, hurts the ones and heals the others. PRESS for the next song: faster walking, faster attacks, less damage taken or stronger healing for everyone it reaches. While you play the Healing Song, you also heal more yourself. Press Shift and then PRESS to play it much stronger for everyone around you.',
  frostfang: 'Hold left click: a cut up from one side and from the other, a cut nearly all around, and a smash. PRESS to spin with it and cut everyone around you. You can walk meanwhile, and the quicker your weapon, the more turns there are.',
  bellringer: 'Hold left click: a heavy swing from one side, a heavy swing from the other, then it comes down far ahead and sends out one big ring.',
  ramhorn_bow: 'Hold left click: one arrow, two side by side, then a long draw for three that go through everybody.',
  emberwood_greatbow: 'Hold left click: each arrow flies through everybody, almost to the edge of your screen, and hits harder with every enemy it has gone through. The third one hits the hardest. PRESS to shoot an arrow that leaves a line of light on the ground: a moment later it draws everyone beside it in and holds them there. Then shoot through all of them.',
  emberwood_crossbow: 'Hold left click: five quick bolts while you walk as fast as ever, then a huge one that bursts and kicks you back. Then it is wound again. PRESS to hop back and shoot three bolts at once: after that it is wound already.',
  cloud_staff: 'Hold left click: a wave of light, then a longer breath and a much larger wave. The light hurts every enemy in its way and heals every friend: press “A friend” to have someone to heal.',
  edelweiss_spear: 'Hold left click: two stabs, one with a step forward, and a bigger one. PRESS and hold to charge, and let go to dash into an enemy: the first stab ends the dash, and two more follow at once. Let go early for a shorter dash with one or two. Whoever the tip reaches takes half as much damage again.',
  storm_staff: 'Hold left click: three slashes to and fro, and one big turn that hits twice. PRESS for a magic bolt, or keep holding for up to 3 seconds for a stronger one. Each element makes something else of it.',
  silver_shield: 'Hold left click for a thump straight ahead, two very fast slashes, and three fast spins that carry you forward. One click plays both slashes, and another all three spins. Right click throws it, and it pulls everyone it hits back to you.',
  nightglass_shield: 'Hold left click for two slashes with its edge, a quick bash, a whole turn that hits everyone around and charges it, and one huge bash that carries you to an enemy. Every hit you take lights a crack in it, up to five, and the huge bash lets all of that light out over everyone around you. PRESS to throw a ghost of the shield to the mouse: it goes through everyone and marks them. PRESS again, also while it is still flying, to dash to it.',
  acorn_shield: 'Hold left click for the combo. PRESS to throw it a short way: it hits whoever is there and comes back.',
  none: 'Only the weapon, to compare.',
};

function page(app: App) {
  const small = matchMedia('(max-width: 740px), (max-height: 500px)').matches;
  const choice: Choice = { offhand: 'silver_knives', weapon: 'moonsliver', pendant: null, patch: null };
  let foes: FoesName = 'imps', from = 0, over = true, friend = false;
  document.body.classList.add('trying-offhands');
  const box = document.createElement('div'); box.className = 'offhand-try'; box.hidden = small;
  const button = (html: string, act: () => void) => { const b = document.createElement('button'); b.type = 'button'; b.innerHTML = html; b.addEventListener('click', () => { act(); b.blur(); }); return b; };
  const marks: (() => void)[] = [], how = document.createElement('p'), does = document.createElement('p');
  how.className = 'how'; does.className = 'does';
  const start = () => {
    for (const mark of marks) mark();
    // An off-hand without a line here is told in the words of its tooltip.
    const key = choice.offhand ?? (choice.weapon in HOW ? choice.weapon : 'none');
    const { touch } = hands;
    how.textContent = ((HOW[key] ?? `PRESS: ${linesOf([...itemEffects(key as ItemId), ...rightEffects(key as ItemId)]).map(l => plainOf(l.html)).join('. ')}`).replace('Hold left click', touch ? kinOf(choice.weapon) === 'willow_bow' ? 'Hold Shoot' : 'Hold Swing' : 'Hold left click')).replace('PRESS', touch ? 'tap the round off-hand button' : 'right click').replace(/^./, c => c.toUpperCase());
    // What the pendant and the patch do to it, in the words of the board.
    const said = attachedOn(boardFor(choice)).filter(a => a.item === (choice.offhand ?? choice.weapon) || (a.item === choice.weapon && a.patch === choice.patch))
      .map(a => `${ITEMS[a.patch].name}${choice.offhand && a.item === choice.weapon ? ` on your ${ITEMS[a.item].name}` : ''}: ${plainOf(a.bare)}.`);
    does.textContent = said.join(' '); does.hidden = !said.length;
    from = performance.now(); over = false; numbers.clear();
    app.ask('testing', { offhands: { foes, choice: { ...choice } } });
  };
  /** The off-hand that a weapon for both hands pushed out. It comes back with the next one for one hand. */
  let pushed: Choice['offhand'] = null;
  const shelved = { offhand: null as Choice['offhand'] };
  const pick = (key: keyof Choice, item: ItemId | null) => {
    const was = { ...choice };
    (choice as Record<string, unknown>)[key] = item;
    Object.assign(choice, withQuiver(choice, was, shelved));
    if (key === 'offhand') pushed = null;
    // Nothing fits beside a weapon for both hands, so the other one goes.
    if (takesBoth(choice.weapon) && choice.offhand) { if (key === 'offhand') choice.weapon = 'thorn_sword'; else { pushed = choice.offhand; choice.offhand = null; } }
    else if (!takesBoth(choice.weapon) && pushed) { choice.offhand = pushed; pushed = null; }
    start();
  };
  onQuickGear(what => {
    const key = 'off' in what ? what.off : wearOf(what.item)!, item = 'off' in what ? null : what.item;
    if (key !== 'boots' && (CHOICES[key] as readonly (ItemId | null)[]).includes(item)) pick(key, item);
    return true;
  });
  for (const key of Object.keys(CHOICES) as (keyof Choice)[]) {
    const row = document.createElement('div'), title = document.createElement('strong'), list = document.createElement('div');
    title.textContent = NAMES[key]; row.className = 'row'; list.className = 'picks'; row.append(title, list);
    for (const item of CHOICES[key]) {
      const name = item ? ITEMS[item as ItemId].name : 'None', b = button(item ? picture(item as ItemId, false, true) : '<i>–</i>', () => pick(key, item));
      b.title = name; b.setAttribute('aria-label', name);
      if (item === 'moonsliver') { const tier = document.createElement('em'); tier.textContent = `Tier 2, of ${METAL}`; list.append(tier); }
      list.append(b);
      marks.push(() => { const is = choice[key] === item; b.setAttribute('aria-pressed', String(is)); if (is) title.textContent = `${NAMES[key]}: ${name}`; });
    }
    box.append(row);
    if (key === 'offhand') box.append(how);
  }
  box.append(does);
  const fights = document.createElement('div'); fights.className = 'fights';
  for (const name of Object.keys(FOES) as FoesName[]) { const b = button(FOES[name], () => { foes = name; start(); if (small) box.hidden = true; }); marks.push(() => b.setAttribute('aria-pressed', String(foes === name))); fights.append(b); }
  const helper = button('A friend', () => { friend = !friend; helper.setAttribute('aria-pressed', String(friend)); app.ask('testing', { helpers: friend ? 1 : 0 }); start(); });
  helper.setAttribute('aria-pressed', 'false'); helper.title = 'Someone who stands beside you, and whom enemies go for too';
  fights.append(helper);
  // The fights come first, because the rest may need scrolling.
  box.prepend(fights);
  if (small) side().append(button('Choose gear', () => { box.hidden = !box.hidden; }));
  side().append(box);

  const numbers = hitNumbers(app);
  return {
    start,
    frame(now: number) {
      const { left, beaten } = numbers.frame(now);
      if (!over && foes !== 'wartlock' && beaten && !left) { over = true; app.say(`Beaten in ${Math.round((now - from) / 100) / 10} seconds. Pick anything to go again.`); }
    },
  };
}

export const weaponsTry: StartScreen = app => {
  const trying = TRYING ? page(app) : null;
  let started = false;
  return trying ? {
    welcome() { if (!started) { started = true; setTimeout(trying.start, 900); } },
    frame: trying.frame,
  } : {};
};
