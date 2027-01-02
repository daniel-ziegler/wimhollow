// The old spirit on its stump: a click or tap on it, or E next to it, wakes it, but only for whoever brings the cook's soup: anyone else reads that they can't yet. Whoever brings the cook's soup hears it out, sees the Spirit Mount and then its shop, which is the window of the weapon maps (weapon-maps.ts).
// The rules are in rules/features/stump-spirit.ts. The words of the scene are Becca's.
import { KEY } from '../../keys';
import type { SpiritNews } from '../../../rules/features/stump-spirit';
import { MOUNT_BY, SPIRIT_NAME } from '../../../rules/stump-spirit';
import { fightOf } from '../../fight';
import { STAGE } from '../../address';
import { hands } from '../../hands';
import { ownsSteed, steed, steedName } from '../../steed/ride';
import { handOver, hearSpirit, isStoneTold, moodOf, setMood, spiritIn, spiritStageOf, stageName, type Mood } from '../../stump-spirit';
import { DRINKS_MS, SPIRIT, STARTLES_MS } from '../../view/stump-spirit';
import { moments } from '../moments';
import type { StartScreen } from './screen';
import { mountName } from './mount-name';
import { mapShop } from './weapon-maps';
import { overWim } from './wim-bubble';
import './wim.css';
import './stump-spirit.css';

/** One thing that it says or does. ms: how long, where that isn't how long it takes to read. */
interface Beat { mood: Mood; says?: string; loud?: true; /** The game says it, not the spirit. */ tells?: true; ms?: number; does?(): void }
/** In tiles from the middle of the stump: how close you can talk to it, and how far you can go until it dozes off again. */
const REACH = 4.4, LEAVES = 8.5;
/** With an angry enemy this close, a click fights. */
const ANGRY = 5;
const readFor = (line: string) => 1500 + line.length * 42;
/** Something this much higher looks like one tile farther up the ground. Down the screen, along the ground. */
const UP = 0.8391, DOWN = { x: 0.6691, z: 0.7431 };

export const stumpSpirit: StartScreen = app => {
  const { game } = app, fight = fightOf(game), bubble = document.createElement('div');
  let beats: Beat[] = [], since = 0, greeted = false, begun = false, sold = false, /** They talk to it from the mount, and it waits until they stand. */ getsOff = false;
  const naming = mountName(app, name => { if (beats.length || moodOf(game).mood === 'asleep') return; if (!name) { beats = stone(); begin(); return; } beats = [{ mood: 'awake', says: `${name}, hm? Suits it.` }, ...stone(), { mood: 'awake', says: hands.touch ? 'Off you go, then. Tap the whistle.' : `Off you go, then. Press ${KEY.mount} to blow the whistle.` }]; begin(); });
  bubble.id = 'stump-says'; bubble.className = 'wim-says'; bubble.hidden = true; bubble.setAttribute('role', 'status');
  document.getElementById('hud')!.append(bubble);

  const away = () => { const at = spiritIn(game); return at ? Math.hypot(at.x - game.position.x, at.z - game.position.z) : Infinity; };
  const isBusy = () => fight.isDown || fight.nearest(game.position.x, game.position.z, ANGRY, true) !== null;
  function begin() {
    const [beat] = beats;
    if (!beat) { app.pin(bubble, null); return; }
    since = performance.now(); setMood(game, beat.mood); beat.does?.();
    bubble.classList.toggle('loud', beat.loud === true);
    if (beat.says) bubble.innerHTML = `${beat.tells ? '' : `<h3>${SPIRIT_NAME}</h3>`}<p>${beat.says}</p>`; else app.pin(bubble, null);
  }
  function goOn() { beats.shift(); begin(); }
  function calls() {
    const at = spiritIn(game);
    if (at && !ownsSteed(game)) steed.show(game.land, at.x + DOWN.z * MOUNT_BY.right + DOWN.x * MOUNT_BY.down, at.z - DOWN.x * MOUNT_BY.right + DOWN.z * MOUNT_BY.down, 1.25);
  }
  const shop = () => { calls(); mapShop.open(); };
  /** As they leave its shop the first time: its waystone comes alight, and it says what that is for. Becca asked for this. */
  const stone = (): Beat[] => (isStoneTold(game) ? [] : [{ mood: 'awake', says: `By the way, you can always return here with this waystone. Just ${hands.touch ? 'tap' : 'click'} it on your map.`, does: () => app.ask('stumpSpirit', { told: true }) }]);
  const WAKES: Beat[] = [{ mood: 'startles', ms: STARTLES_MS }, { mood: 'angry', says: 'Huh? How dare you wake me from my slumber?', loud: true }];
  /** The words of the scene up to the shop, from when it shows its mount. */
  const PRIZE: Beat[] = [{ mood: 'calls', ms: 2600, does: calls }, { mood: 'calls', says: 'This mount here will allow you to ride quickly throughout the lands.' }, { mood: 'calls', says: 'This will cost you a pretty penny, though.' }, { mood: 'awake', ms: 0, does: shop }];
  /** From when it sees the soup, up to its shop. */
  const GIFT: Beat[] = [{ mood: 'looks', says: 'Oh, what’s this? You brought a gift from a friend?' },
    { mood: 'drinks', ms: DRINKS_MS, does: () => app.ask('stumpSpirit', { gives: true }) }, { mood: 'awake', says: 'Okay, fine. This was pretty good.' }, { mood: 'awake', says: 'I have the finest things to be found in this world, you know.' }, { mood: 'awake', says: 'Oh, would you like to have a look at my prize?' }, ...PRIZE];
  handOver.begin = () => {
    mapShop.close();
    beats = [{ mood: 'awake', says: 'All right, here you go. This whistle calls your mount, wherever you are.', does: () => moments.got('spirit_whistle', 'It calls your mount') }, { mood: 'awake', says: 'It has no name yet. What will you call it?' }, { mood: 'awake', ms: 0, does: () => naming.open() }];
    begin();
  };
  handOver.renames = () => { mapShop.close(); naming.open(); };
  function talk() {
    if (naming.isOpen || steed.leaving) return;
    // It wants to see you on your feet, so you get off first, and then it wakes.
    if (steed.rides) { steed.getOff(); getsOff = true; return; }
    if (mapShop.isOpen) { mapShop.close(); return; }
    if (beats.length) { if (beats[0]!.says && performance.now() - since > 250) goOn(); return; }
    const stage = spiritStageOf(game);
    beats = stage === 'done' ? (greeted ? [{ mood: 'awake', ms: 0, does: shop }] : [{ mood: 'startles', ms: STARTLES_MS }, { mood: 'awake', says: ownsSteed(game) ? `Hmph. You again. Is ${steedName(game) ?? 'my mount'} well?` : 'Hmph. You again. Well, have a look.' }, { mood: 'awake', ms: 0, does: shop }])
      : stage === 'sent' ? [...WAKES, { mood: 'angry', says: 'Grumble, grumble.' }, ...GIFT]
      : [{ mood: 'asleep', says: 'You can’t wake him yet. He mutters something about soup.', tells: true }];
    if (stage === 'done') greeted = true;
    begin();
  }
  /** Whoever walks off while the shop is open gets the waystone too, and hears about it next time. */
  function leave() { if (sold && !isStoneTold(game)) app.ask('stumpSpirit', { stone: true }); sold = false; naming.close(); beats = []; greeted = false; app.pin(bubble, null); if (mapShop.at === 'spirit') mapShop.close(); setMood(game, 'asleep'); steed.hide(); }
  bubble.addEventListener('click', talk);

  /** A click on it, or anywhere on its stump. */
  const click = (x: number, z: number) => {
    const at = spiritIn(game);
    if (!at || away() > REACH || isBusy() || ![0, 0.6, 1.2, 1.8].some(high => Math.hypot(x - at.x + DOWN.x * high / UP, z - at.z + DOWN.z * high / UP) < SPIRIT.wide * (high > 1 ? 0.6 : 1))) return false;
    talk();
    return true;
  };
  return {
    welcome() { leave(); hearSpirit(game, null); },
    news(news) { hearSpirit(game, (news as SpiritNews).stage, (news as SpiritNews).told); },
    frame(now) {
      const at = spiritIn(game);
      if (!at) return;
      if (STAGE === 'burlwick-soup' && !begun && spiritStageOf(game) === 'sent' && !document.getElementById('loading')) { begun = true; if (away() <= REACH) { beats = [...GIFT]; begin(); } }
      // The stage of the purchase begins with it.
      if (STAGE === 'spirit-mount' && !begun && spiritStageOf(game) === 'done' && !document.getElementById('loading')) { begun = greeted = true; if (!ownsSteed(game) && away() <= REACH) { beats = [...PRIZE]; begin(); } }
      if ((STAGE === 'riddles' || STAGE === 'last-maps') && !begun && spiritStageOf(game) === 'done' && !document.getElementById('loading')) { begun = greeted = true; if (away() <= REACH) { setMood(game, 'awake'); calls(); mapShop.open(STAGE === 'riddles' ? 'riddles' : 'things'); } }
      if (getsOff && !steed.rides) { getsOff = false; if (away() <= LEAVES && !isBusy()) talk(); }
      const { mood } = moodOf(game);
      if ((mood !== 'asleep' || beats.length) && (away() > LEAVES || fight.isDown || steed.rides)) { leave(); return; }
      if (mapShop.isOpen) sold = true;
      else if (sold) { sold = false; if (!beats.length && !naming.isOpen) { beats = stone(); if (beats.length) begin(); } }
      // It stays until it has its name and its new owner calls it.
      if (ownsSteed(game) && !beats.length && !naming.isOpen) steed.hide();
      const [beat] = beats;
      if (!beat) return;
      // What it gives comes after what it says.
      if (now - since > (beat.ms ?? readFor(beat.says ?? '')) && !moments.own) { goOn(); return; }
      if (beat.says) overWim(app, bubble, { x: at.x, y: SPIRIT.tall + 0.25, z: at.z });
    },
    offer() {
      const at = spiritIn(game), far = away();
      if (!at || far > REACH || isBusy() || naming.isOpen || (beats.length && !beats[0]!.says)) return null;
      const shuts = mapShop.isOpen;
      return { word: shuts ? 'Close' : moodOf(game).mood === 'asleep' ? 'Wake' : 'Talk', name: stageName(game), far: Math.max(0.1, far - SPIRIT.wide), at: { x: at.x, y: SPIRIT.tall + 0.25, z: at.z }, use: talk, ...(beats.length || shuts ? { sign: shuts ? mapShop.box! : bubble } : {}) };
    },
    press: click,
    tap: click,
  };
};
