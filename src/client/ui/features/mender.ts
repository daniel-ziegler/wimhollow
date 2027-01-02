// The Mender in the Glowing Deeps, and how Wim finds her broken statue in the ruined market after its memory. A click or tap on her, or E next to her, talks to her. Her yarn lies around her while you look for it.
// The rules are in rules/features/mender.ts. Where she teaches patches, her talk ends with her list, which is in features/patch-teacher.ts.
import type { MenderNews } from '../../../rules/features/mender';
import { FAVOR, MENDER_NAME, YARN_AT } from '../../../rules/mender';
import { companionOf } from '../../companion';
import { fightOf } from '../../fight';
import { steed } from '../../steed/ride';
import { hands } from '../../hands';
import { favorOf, hearMender, menderIn, menderOf, seeksStatue, setTalking, statueIn, yarnLeft } from '../../mender';
import { teacherNews } from '../../patch-teacher';
import { aboveYou } from '../../view/mountain/ground';
import { MENDER } from '../../view/mender';
import { moments } from '../moments';
import { wimText } from '../../wim-lines';
import { isCovered } from './companion';
import type { StartScreen } from './screen';
import { mapShop } from './weapon-maps';
import { overWim } from './wim-bubble';
import { MenderHum } from '../../mender-hum';
import './wim.css';
import './mender.css';

/** In tiles: how close you can talk to her and how far you can go until she is done, how close you pick up yarn, and how close to her Wim says that it hears her. */
const REACH = 5.2, LEAVES = 8.5, PICKS = 2.2, HEARS = 15;
/** With an angry enemy this close, a click fights. */
const ANGRY = 5;
/** In the market, in milliseconds: how long Wim is silent after its memory before it wanders off, and how long it looks around at each stop. In tiles: from how close it speaks about the statue, how close it counts as there, how far ahead of you it goes at most, and how close to the statue you are there before it has looked around. */
const WANDERS = { first: 7000, looks: 2600, hears: 6, there: 0.5, ahead: 9, found: 5 } as const;
/** Where it looks first, from the statue: across the screen and down it. */
const LOOKS = [{ right: -7, down: -6 }, { right: -4.5, down: 3 }] as const, RIGHT = { x: 0.7431, z: -0.6691 }, DOWN = { x: 0.6691, z: 0.7431 };
const readFor = (line: string) => 1500 + line.length * 42;

/** Her first words, whoever comes. */
const HELLO = ['Oh, look at those elbows. Come here, little one.', 'I mended for the whole city once. Rich coats, poor coats. A hole is a hole.', 'Then they said my thread glowed too brightly. So I took it, and I went. Slowly.'];
const ASKS = ['I see that your journey pulls you to the far north. But you will need help to cross the mist.', `Bring me ${FAVOR.glowcap} glowcaps, and the yarn I lost on the way here. I do lose yarn.`];
/** The first time, once the waystone beside her has come alight for you. */
const stoneLine = (touch: boolean) => `That stone beside me is awake for you now. ${touch ? 'Tap' : 'Click'} it on your map, and you are back here.`;
/** When others are in the world too. */
const TOGETHER = 'If a friend picks glowcaps around here, I count them for all of you.';
/** Whoever has no use for her light any more. */
const PASSED = 'You have been through the cold mist already. I can smell it on your sleeves.';
const GIVES = 'There. Keep it close. It likes company.', WAITS = 'No hurry. I never hurry.', AGAIN = 'Back again? Good. Sit, sit.';

export const mender: StartScreen = app => {
  const { game } = app, fight = fightOf(game), wim = companionOf(game), bubble = document.createElement('div'), hum = new MenderHum();
  let lines: { says: string; then?(): void }[] = [], since = 0, free = 0, stop = 0, stood = 0, speaks: 'swirl' | 'hums' | null = null, waiting = false, heard = false;
  bubble.id = 'mender-says'; bubble.className = 'wim-says'; bubble.hidden = true; bubble.setAttribute('role', 'status');
  document.getElementById('hud')!.append(bubble);
  const to = (at: { x: number; z: number }) => Math.hypot(at.x - game.position.x, at.z - game.position.z), away = () => { const at = menderIn(game); return at ? to(at) : Infinity; };
  /** Opens what she teaches, or undefined in a world where patches come another way. */
  const lessons = () => (teacherNews(game) ? () => mapShop.teaches() : undefined), isTeaching = () => mapShop.isOpen && mapShop.at === 'teacher';
  const isBusy = () => fight.isDown || fight.nearest(game.position.x, game.position.z, ANGRY, true) !== null;

  function begin() {
    const [line] = lines;
    setTalking(game, line !== undefined);
    if (!line) { app.pin(bubble, null); return; }
    since = performance.now(); bubble.innerHTML = '<h3></h3><p></p>';
    bubble.firstElementChild!.textContent = MENDER_NAME; bubble.lastElementChild!.textContent = line.says;
  }
  function goOn() { const [line] = lines; lines.shift(); line?.then?.(); begin(); }
  const meets = () => app.ask('mender', { met: true });
  function talk() {
    if (mapShop.practises) return;
    if (isTeaching()) { mapShop.close(); return; }
    if (lines.length) { if (performance.now() - since > 250) goOn(); return; }
    const { stage, met } = menderOf(game), { have, of } = favorOf(game), opens = lessons();
    const all = [...(met ? [] : HELLO), ...(met || stage === 'sent' ? [] : [stoneLine(hands.touch)])];
    if (stage === 'asked') {
      if (have >= of) { lines = [{ says: GIVES }]; app.ask('mender', { gives: true }); begin(); return; }
      lines = [{ says: WAITS, ...(opens && { then: opens }) }]; begin(); return;
    }
    // She says what she needs, or that they need nothing, once the rules have said which.
    lines = (all.length ? all : [AGAIN]).map(says => ({ says }));
    if (stage === 'sent') lines.at(-1)!.then = meets;
    else { if (!met) meets(); if (opens) lines.at(-1)!.then = opens; }
    begin();
  }
  function leave() { lines = []; setTalking(game, false); app.pin(bubble, null); if (isTeaching()) mapShop.close(); }
  bubble.addEventListener('click', talk);

  /** Wim looks around in the market, sees the statue, and remembers her a little. */
  function wanders(elapsedMs: number) {
    if (!seeksStatue(game) || !game.land.inMarket(game.position.x, game.position.z)) { if (waiting) { waiting = false; wim.awaits = null; } free = stop = stood = 0; speaks = null; return; }
    wim.hurries = steed.rides;
    const at = statueIn(game);
    if (speaks) {
      // Whoever rides on takes it along, and hears the rest on the way.
      if (steed.rides && to(at) > WANDERS.found) { waiting = false; wim.awaits = null; }
      if (wim.words || isCovered()) return;
      if (speaks === 'swirl') { speaks = 'hums'; wim.remarks({ text: wimText('mender.hums'), needs: [] }); return; }
      speaks = null; app.ask('mender', { statue: true }); return;
    }
    if (!wim.words && !isCovered()) free += Math.min(elapsedMs, 100);
    if (free < WANDERS.first) return;
    // A mount is past each stop before Wim has looked around there, and whoever stands at the statue already has found it.
    if (steed.rides || to(at) < WANDERS.found) stop = LOOKS.length;
    const by = LOOKS[stop], goal = by ? { x: at.x + by.right * RIGHT.x + by.down * DOWN.x, z: at.z + by.right * RIGHT.z + by.down * DOWN.z } : { x: at.x + 1.5 * DOWN.x, z: at.z + 1.5 * DOWN.z };
    // It stays in your sight, and goes on when you follow.
    const off = to(goal), near = Math.min(1, WANDERS.ahead / off), spot = { x: game.position.x + (goal.x - game.position.x) * near, z: game.position.z + (goal.z - game.position.z) * near };
    waiting = true; wim.awaits = { ...spot, y: aboveYou(spot.x, spot.z) + 1.15 };
    const there = Math.hypot(wim.at.x - spot.x, wim.at.z - spot.z) < WANDERS.there;
    if (by) { if (there) stood += Math.min(elapsedMs, 100); if (stood > WANDERS.looks) { stood = 0; stop++; } return; }
    if (there && near === 1 && !wim.words && !isCovered() && Math.hypot(wim.at.x - game.position.x, wim.at.z - game.position.z) < WANDERS.hears) { speaks = 'swirl'; wim.remarks({ text: wimText('mender.statue'), needs: [] }); }
  }

  const click = (x: number, z: number) => {
    const at = menderIn(game);
    if (!at || away() > REACH || isBusy() || Math.hypot(x - at.x + DOWN.x, z - at.z + DOWN.z) > MENDER.wide + 0.6) return false;
    talk();
    return true;
  };
  return {
    welcome() { leave(); hearMender(game, null); heard = false; if (waiting) { waiting = false; wim.awaits = null; } },
    news(news) {
      const told = news as MenderNews, { stage: before, met, yarn: had } = menderOf(game), stone = !met && told.met ? [stoneLine(hands.touch)] : [];
      hearMender(game, told);
      const { stage, yarn } = menderOf(game);
      if (before === 'asked' && stage === 'asked' && yarn.length > had.length) moments.tell({ quiet: true, title: `Lost yarn: ${yarn.length} of ${YARN_AT.length}` });
      if (!told.now || before !== 'sent') return;
      if (told.stage === 'asked') { lines = [...ASKS, ...(game.people.size ? [TOGETHER] : []), ...stone].map(says => ({ says })); const opens = lessons(); if (opens) lines.at(-1)!.then = opens; begin(); }
      if (told.stage === 'done') { const opens = lessons(); lines = [PASSED, ...stone].map(says => ({ says })); if (opens) lines.at(-1)!.then = opens; begin(); }
    },
    frame(now, elapsedMs) {
      const at = menderIn(game);
      if (!at) { hum.ends(); return; }
      wanders(elapsedMs);
      const far = away();
      hum.frame(now, far, lines.length > 0 || isTeaching());
      if (!heard && menderOf(game).stage === 'sent' && far < HEARS && wim.leadsIn('mender.near')) heard = true;
      if ((lines.length || isTeaching()) && (far > LEAVES || fight.isDown)) { leave(); return; }
      const [line] = lines;
      if (!line) return;
      if (now - since > readFor(line.says)) { goOn(); return; }
      overWim(app, bubble, { x: at.x, y: MENDER.tall + 0.25, z: at.z });
    },
    offer() {
      const at = menderIn(game);
      if (!at || isBusy()) return null;
      const yarn = yarnLeft(game).find(y => to(y) < PICKS);
      if (yarn) return { word: 'Take', name: 'Lost yarn', far: Math.max(0, to(yarn) - 0.3), at: { ...YARN_AT[yarn.i]!, y: 1.1 }, use: () => app.ask('mender', { yarn: yarn.i }) };
      const far = away(), shuts = isTeaching();
      if (far > REACH || mapShop.practises) return null;
      return { word: shuts ? 'Close' : 'Talk', name: menderOf(game).met ? MENDER_NAME : 'Old mender', far: Math.max(0.1, far - MENDER.wide), at: { x: at.x, y: MENDER.tall + 0.25, z: at.z }, use: talk, ...(lines.length ? { sign: bubble } : shuts && mapShop.box ? { sign: mapShop.box } : {}) };
    },
    press: click,
    tap: click,
  };
};
