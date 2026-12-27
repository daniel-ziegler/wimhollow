// The page for trying the drafts of a damage off-hand (SHOW=offhands): what to wear, whom to fight, and how much each hit does.
import { METAL } from '../../../rules/gear-items';
import './offhand-ideas.css';
import { boardFor, CHOICES, CLEARING, type Choice, type FoesName } from '../../../rules/features/offhands-try';
import { kinOf } from '../../../rules/features/combat';
import { ITEMS, takesBoth, type ItemId } from '../../../rules/items';
import { fightOf, type TURNING } from '../../fight';
import { attachedOn } from '../board-text';
import { picture } from '../pictures';
import { side, type App, type StartScreen } from './screen';

const TRYING = __TRY__.includes('show=offhands');
const NAMES: Record<keyof Choice, string> = { offhand: 'Off-hand', weapon: 'Main hand', pendant: 'Pendant', patch: 'Patch' };
const FOES: Record<FoesName, string> = { imps: 'Seven imps', mixed: 'Mixed group', wartlock: 'The Wartlock' };
/** The ways of turning to an enemy, to compare. */
const TURNS: Record<keyof typeof TURNING, [name: string, does: string]> = {
  swing: ['With swing', 'You turn while you draw back, and face the enemy just as the blow lands. This is what the game uses.'],
  soft: ['Soft', 'You always turn slowly, however quick the weapon is.'],
  magnet: ['Magnet', 'You turn sooner, and each swing carries you further toward the enemy.'],
  before: ['Instant', 'You face the enemy at once, as it was before.'],
};
/** What to do, and when. */
const HOW: Record<string, string> = {
  spool_quiver: 'Hold left click to shoot: two quick shots, then a fan of three. Your arrows stick in the first enemy they hit, or in the ground. PRESS to rip them all out: they fly back to you through everyone in between. Your next shot looses every arrow you caught.',
  pincushion: 'Hit an enemy to stick pins in it, then PRESS to pull them all out. Wait for all 8 and it’s stunned, but don’t wait too long: they fall out.',
  swallowtail: 'PRESS to leap past an enemy and cut it from behind. A gold fork over its head means the cut hurts almost three times as much. Beat it and you can leap again.',
  fiddlehead: 'Line enemies up, then PRESS to pull them all to you. Your next hit is stronger for each one you caught.',
  greatsword: 'It takes both hands. Hold left click for two wide cuts and one all around you, then PRESS to drive it into the ground: thorns come up in a line and hold small enemies.',
  moonsliver: 'Hold left click for the whole combo: a stab, three quick cuts, and a deep stab that sends three feathers of light ahead.',
  frostfang: 'It takes both hands. Hold left click: a smash, a cut up from one side and from the other, and a cut nearly all around. PRESS to throw it: it whirls ahead and comes back to your hands.',
  bellringer: 'Hold left click: a heavy swing from one side, a heavy swing from the other, then it comes down far ahead and rings out twice.',
  ramhorn_bow: 'Hold left click: one arrow, two side by side, then a long draw for one that goes through everybody. It works with the Spool Quiver too.',
  cloud_staff: 'Hold left click: two sweeps send out waves of light, then you plant the staff and three rings run out around you. The light hurts enemies and heals friends. Press “A friend” to have someone to heal.',
  edelweiss_spear: 'Aim at an enemy far away and hold left click: you leap at it with a stab, stab again, then twice quickly, and then draw back for three in rapid fire that grow and carry you forward. Whoever only the tip reaches takes half as much damage again.',
  storm_staff: 'It takes both hands. Hold left click: a swing with each end, a short twirl over your head and one big turn, and lightning leaps from it. PRESS for a quick zap, or keep holding for up to 3 seconds: the longer, the stronger, and the more enemies it jumps through.',
  none: 'Only the main hand, to compare.',
};

function page(app: App) {
  const fight = fightOf(app.game), touch = matchMedia('(pointer: coarse)').matches, small = matchMedia('(max-width: 740px), (max-height: 500px)').matches;
  const choice: Choice = { offhand: null, weapon: 'moonsliver', pendant: null, patch: null };
  let foes: FoesName = 'imps', from = 0, over = true, friend = false;
  document.body.classList.add('trying-offhands');
  const box = document.createElement('div'); box.className = 'offhand-try'; box.hidden = small;
  const button = (html: string, act: () => void) => { const b = document.createElement('button'); b.type = 'button'; b.innerHTML = html; b.addEventListener('click', () => { act(); b.blur(); }); return b; };
  const marks: (() => void)[] = [], how = document.createElement('p'), does = document.createElement('p');
  how.className = 'how'; does.className = 'does';
  const start = () => {
    for (const mark of marks) mark();
    how.textContent = (choice.offhand === 'spool_quiver' && kinOf(choice.weapon) !== 'willow_bow' ? 'PRESS to throw three arrows, then again to call them back through your enemies. It’s made for the bows.' : HOW[choice.offhand ?? (choice.weapon in HOW ? choice.weapon : 'none')]!.replace('Hold left click', touch ? kinOf(choice.weapon) === 'willow_bow' ? 'Hold Shoot' : 'Hold Swing' : 'Hold left click')).replace('PRESS', touch ? 'tap the round off-hand button' : 'right click');
    // What the pendant and the patch do to it, in the words of the board.
    const said = attachedOn(boardFor(choice)).filter(a => a.item === (choice.offhand ?? choice.weapon)).map(a => `${ITEMS[a.patch].name}: ${a.after}.`);
    does.textContent = said.join(' '); does.hidden = !said.length;
    from = performance.now(); over = false; seen.clear();
    app.ask('testing', { offhands: { foes, choice: { ...choice } } });
  };
  for (const key of Object.keys(CHOICES) as (keyof Choice)[]) {
    const row = document.createElement('div'), title = document.createElement('strong'), list = document.createElement('div');
    title.textContent = NAMES[key]; row.className = 'row'; list.className = 'picks'; row.append(title, list);
    for (const item of CHOICES[key]) {
      const name = item ? ITEMS[item as ItemId].name : 'None', b = button(item ? picture(item as ItemId, false, true) : '<i>–</i>', () => { (choice as Record<string, unknown>)[key] = item;
        // Nothing fits beside a weapon for both hands, so the other one goes. The bow comes with its quiver.
        if (takesBoth(choice.weapon) && choice.offhand) { if (key === 'offhand') choice.weapon = 'thorn_sword'; else choice.offhand = null; }
        if (key === 'weapon' && item && kinOf(item) === 'willow_bow' && !choice.offhand) choice.offhand = 'spool_quiver';
        start(); });
      b.title = name; b.setAttribute('aria-label', name);
      if (item === 'moonsliver') { const tier = document.createElement('em'); tier.textContent = `Tier 2, of ${METAL}`; list.append(tier); }
      list.append(b);
      marks.push(() => { const is = choice[key] === item; b.setAttribute('aria-pressed', String(is)); if (is) title.textContent = `${NAMES[key]}: ${name}`; });
    }
    box.append(row);
    if (key === 'offhand') box.append(how);
  }
  box.append(does);
  const turning = document.createElement('div'), turnName = document.createElement('strong'), turns = document.createElement('div'), turnDoes = document.createElement('p');
  turnName.textContent = 'How you turn to enemies'; turns.className = 'fights ways'; turnDoes.className = 'turn';
  for (const way of Object.keys(TURNS) as (keyof typeof TURNING)[]) { const b = button(TURNS[way][0], () => { fight.turning = way; for (const mark of marks) mark(); }); marks.push(() => { const is = fight.turning === way; b.setAttribute('aria-pressed', String(is)); if (is) turnDoes.textContent = TURNS[way][1]; }); turns.append(b); }
  turning.append(turnName, turns, turnDoes); box.append(turning);
  const fights = document.createElement('div'); fights.className = 'fights';
  for (const name of Object.keys(FOES) as FoesName[]) { const b = button(FOES[name], () => { foes = name; start(); if (small) box.hidden = true; }); marks.push(() => b.setAttribute('aria-pressed', String(foes === name))); fights.append(b); }
  const helper = button('A friend', () => { friend = !friend; helper.setAttribute('aria-pressed', String(friend)); app.ask('testing', { helpers: friend ? 1 : 0 }); start(); });
  helper.setAttribute('aria-pressed', 'false'); helper.title = 'Someone who stands beside you, and whom enemies go for too';
  fights.append(helper);
  // The fights come first, because the rest may need scrolling.
  box.prepend(fights, turning);
  if (small) side().append(button('Choose gear', () => { box.hidden = !box.hidden; }));
  side().append(box);

  /** What each enemy's health was, to show what a hit took. */
  const seen = new Map<number, { hp: number; sum: number; at: number }>();
  const show = (id: number, much: number) => {
    const imp = fight.imps.get(id); if (!imp) return;
    const word = document.createElement('div'), at = app.onScreen({ x: imp.x, y: 1.5, z: imp.z });
    word.className = much >= 15 ? 'offhand-hit big' : 'offhand-hit'; word.textContent = String(Math.round(much * 10) / 10);
    word.style.left = `${at.x + (id % 3 - 1) * 9}px`; word.style.top = `${at.y}px`;
    document.getElementById('hud')!.append(word); setTimeout(() => word.remove(), 900);
  };
  return {
    start,
    frame(now: number) {
      let left = 0, beaten = 0;
      for (const imp of fight.imps.values()) {
        const last = seen.get(imp.id);
        // Those that live elsewhere are not part of it.
        if (Math.hypot(imp.x - CLEARING.x, imp.z - CLEARING.z) > 16) continue;
        if (imp.state === 'dead') beaten++; else left++;
        if (!last) { seen.set(imp.id, { hp: imp.hp, sum: 0, at: now }); continue; }
        if (imp.hp < last.hp) { if (!last.sum) last.at = now; last.sum += last.hp - imp.hp; }
        last.hp = imp.hp;
        // What lands together counts as one.
        if (last.sum && now - last.at > 90) { show(imp.id, last.sum); last.sum = 0; }
      }
      if (!over && foes !== 'wartlock' && beaten && !left) { over = true; app.say(`Beaten in ${Math.round((now - from) / 100) / 10} seconds. Pick anything to go again.`); }
    },
  };
}

export const offhandIdeas: StartScreen = app => {
  const trying = TRYING ? page(app) : null;
  let started = false;
  return trying ? {
    welcome() { if (!started) { started = true; setTimeout(trying.start, 900); } },
    frame: trying.frame,
  } : {};
};
