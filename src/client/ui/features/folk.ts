// Talking to the moth or the heron: E next to one, or a click or tap on them. What they say is in a bubble over them, and below you write
// whatever you like. In the free alpha you pick what you say instead, from written lines (rules/folk/choices.ts). Walking away ends it. What they tell, and who thinks of it, is up to rules/folk/.
import { FOLK, PRIZE, type FolkName } from '../../../rules/features/folk';
import { choiceOf } from '../../../rules/folk/choices';
import type { ItemId } from '../../../rules/items';
import { SIT } from '../../../rules/folk/story';
import type { FolkNews } from '../../../rules/folk/talks';
import { TALK } from '../../../rules/talks';
import { AS_ALPHA, query } from '../../address';
import { fightOf } from '../../fight';
import { talkIn } from '../../folk';
import { Leaves } from '../leaves';
import { moments } from '../moments';
import { NO_FILL } from '../no-fill';
import { LANTERN, pictureUrl } from '../pictures';
import { Reunion, wakeChime } from '../reunion';
import type { StartScreen } from './screen';
import './folk.css';

/** In tiles: how close you can talk to them, and how far you can go until it ends. */
const REACH = 2.5, LEAVES = 4.6, ANGRY = 5, ON_IT = 0.95;
const UP = 0.8391, DOWN = { x: 0.6691, z: 0.7431 }, EDGE = 10;
const NAMES: Record<FolkName, string> = { moth: 'Moth', heron: 'Heron' };
/** How close the view comes while you talk, in tiles, so that you see their faces. */
const CLOSE = { wide: 5, deep: 6.6 };
/** How much of a tile along the ground, and of one upwards, shows on the screen. */
const GROUND = 0.6428, RISE = 0.766;
/** How far the view looks past the two moths while the prize shows, in tiles. */
const LOWER = 2.7;
/** The tip of the bubble is this far over a head in tiles, and the bubble is at least this tall in points, however little room there is. */
const OVER = 0.6, LOW = 110, TIP = 14;
/** How often this browser says again that the two are together, until the rules agree. In milliseconds. */
const AGAIN = 1000;

/** Whether people pick what they say instead of typing. To let the alpha type too, take AS_ALPHA out here: the written words answer typed ones as well, and only ALPHA in server/claude.ts keeps Claude out. ?choices shows it anywhere. */
const PICKS = AS_ALPHA || query.has('choices');

/** Gestures in *asterisks* are slanted. The rest is plain text, whatever it holds. */
function write(to: HTMLElement, text: string) {
  to.replaceChildren(...text.split(/(\*[^*]+\*)/).filter(Boolean).map(t => {
    if (!/^\*[^*]+\*$/.test(t)) return document.createTextNode(t.replaceAll('*', ''));
    const e = document.createElement('em'); e.textContent = t.slice(1, -1); return e;
  }));
}

export const folk: StartScreen = app => {
  const { game } = app;
  if (!game.gear || !FOLK.on) return {};
  const talk = talkIn(game), fight = fightOf(game), hud = document.getElementById('hud')!;
  const bubble = document.createElement('div'), words = document.createElement('div'), bar = document.createElement('form');
  bubble.id = 'folk-says'; bubble.hidden = true; bubble.setAttribute('role', 'status'); bubble.append(words);
  bar.id = 'folk-bar'; bar.hidden = true;
  bar.innerHTML = `<p id="folk-you"></p><div><input id="folk-text" name="folk-words" maxlength="${TALK.typed}" ${NO_FILL} enterkeyhint="send" aria-label="What you say" placeholder="Say something…"><button id="folk-say">Say</button></div><footer><button type="button" id="folk-sit">Sit down quietly</button><button type="button" id="folk-bye">Walk on</button></footer>`;
  const picks = document.createElement('div');
  picks.id = 'folk-picks';
  if (PICKS) { bar.querySelector('div')!.replaceWith(picks); bar.classList.add('picks'); }
  /** Whether your ideas about the sister are listed instead of what else there is to say. */
  let ideas = false, listed = '';
  let prize: ItemId = PRIZE;
  const leaves = new Leaves(), reunion = new Reunion(leaves, () => [...document.querySelectorAll<HTMLImageElement>('#hotbar img')].find(i => i.src === pictureUrl(prize)) ?? document.getElementById('satchel'));
  /** The lantern isn't in the bag, so it is said once where you carry it. */
  const lantern = () => moments.tell({ title: 'You got a Lantern!', rows: [{ picture: `<img src="${LANTERN}" alt="" draggable="false">`, name: 'You carry it', text: 'Moths see its light in the dark' }] });
  hud.append(bubble, bar, leaves.behind, reunion.element, leaves.front);
  const find = <T extends HTMLElement>(id: string) => bar.querySelector<T>(`#${id}`)!, input = bar.querySelector<HTMLInputElement>('#folk-text') ?? document.createElement('input'), you = find('folk-you');
  let shown = '', said = '', told = -Infinity;
  /** How far the story was when the rules last said, whether the lantern still has to be shown, and whether you know who follows you. */
  let stage: FolkNews['stage'] | null = null, lent = false, named = false;

  const away = (who: FolkName) => Math.hypot(talk.at[who].x - game.position.x, talk.at[who].z - game.position.z);
  const isBusy = () => fight.isDown || fight.nearest(game.position.x, game.position.z, ANGRY, true) !== null;
  const nearest = (): FolkName | null => { const who: FolkName = away('moth') < away('heron') ? 'moth' : 'heron'; return away(who) < REACH && !isBusy() ? who : null; };
  function close() { talk.close(); bar.hidden = true; input.blur(); you.textContent = ''; app.pin(bubble, null); app.look(null); window.focus(); }
  function open(who: FolkName) {
    wakeChime(); reunion.close();
    ideas = false; talk.open(who); app.ask('folk', { meets: who }); bar.hidden = false; you.textContent = ''; app.restMouse();
    // Later, so that the E that opened it isn't written into it.
    setTimeout(() => { if (talk.with && !PICKS) input.focus(); }, 60);
  }
  function say(text: string) {
    if (!text.trim() || !talk.with || talk.busy) return;
    you.textContent = text === SIT ? 'You sit down and say nothing.' : text; input.value = '';
    said = text;
    talk.wait();
    app.ask('folk', { to: talk.with, says: text });
  }
  function pick(id: string) {
    if (!talk.with || talk.busy) return;
    talk.wait();
    app.ask('folk', { to: talk.with, picks: id });
  }
  /** The buttons with what you can say now. The number keys pick them too. */
  function list(who: FolkName) {
    const all = talk.can(who).flatMap(id => choiceOf(id) ?? []), has = all.some(c => 'idea' in c);
    if (!has) ideas = false;
    const now = `${who} ${ideas} ${all.map(c => c.id).join()}`;
    if (now === listed) return;
    listed = now;
    const button = (text: string, act: () => void, look = '') => { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.className = look; b.addEventListener('click', act); return b; };
    picks.replaceChildren(...all.filter(c => 'idea' in c === ideas).map(c => button(c.me, () => pick(c.id))),
      ...(has ? [button(ideas ? 'Talk about something else' : 'I have an idea about her sister…', () => { ideas = !ideas; list(who); }, 'turns')] : []));
  }
  // Before the item bar hears them.
  if (PICKS) window.addEventListener('keydown', e => {
    const digit = /^Digit([1-9])$/.exec(e.code)?.[1];
    if (!digit || !talk.with || e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    e.stopImmediatePropagation();
    if (!e.repeat) picks.querySelectorAll('button')[Number(digit) - 1]?.click();
  }, true);
  bar.addEventListener('submit', e => { e.preventDefault(); say(input.value); });
  find('folk-sit').addEventListener('click', () => { say(SIT); if (!PICKS) input.focus(); });
  find('folk-bye').addEventListener('click', close);
  // The keys of the game don't hear what is typed here.
  input.addEventListener('keydown', e => { if (e.code === 'Escape') close(); });

  const click = (x: number, z: number) => {
    const who = nearest();
    if (!who) return false;
    const { x: ax, z: az, high } = talk.at[who];
    if (![0, high * 0.6, high].some(h => Math.hypot(x - ax + DOWN.x * h / UP, z - az + DOWN.z * h / UP) < ON_IT)) return false;
    open(who);
    return true;
  };
  return {
    welcome() { stage = null; lent = false; close(); reunion.hide(); leaves.clear(); },
    news(news) {
      const now = news as FolkNews;
      if (now.reunited) { prize = now.reunited; reunion.show(prize); }
      if (now.stage === 'lent' && stage !== null && stage !== 'lent') { lent = true; named = false; }
      stage = now.stage;
    },
    frame(now, elapsedMs) {
      if (talk.together && now - told > AGAIN) { told = now; app.ask('folk', { reunited: true }); }
      const seconds = Math.min(0.1, elapsedMs / 1000);
      if (reunion.open) {
        reunion.frame(seconds);
        // Both moths are in the lower half meanwhile, where the prize doesn't hide them.
        const { x, z } = talk.at.moth;
        if (!talk.with) app.look(reunion.open ? { x: x - DOWN.x * LOWER, z: z - DOWN.z * LOWER, wide: 7, deep: 8 } : null);
      }
      if (talk.follows && !named) { named = true; app.say('The moth’s sister follows your light! Don’t run too far ahead of her.'); }
      // Once you have read what they say with it.
      if (lent && !talk.with) { lent = false; lantern(); }
      leaves.frame(seconds);
      const who = talk.with;
      if (!who) return;
      if (away(who) > LEAVES || fight.isDown) { close(); return; }
      if (talk.gaveUp() && said !== SIT && !input.value) input.value = said;
      const text = talk.trouble || talk.says;
      if (text !== shown) write(words, shown = text);
      bubble.classList.toggle('waits', talk.busy);
      bar.classList.toggle('busy', talk.busy);
      if (!talk.busy && !talk.trouble && you.textContent) you.textContent = '';
      input.placeholder = talk.canPlan ? 'Your idea, or a question…' : talk.level(who) === 0 ? 'Ask how they really are…' : talk.level(who) < 3 ? 'Ask, or say something kind…' : 'Say something…';
      if (PICKS) list(who);
      makeRoom(who);
      place(who);
    },
    offer() {
      // While you talk, nothing else offers itself.
      if (talk.with) return { word: 'Talk', name: NAMES[talk.with], far: 0, at: { x: 0, y: 0, z: 0 }, figure: null, sign: bubble, use: () => { if (!PICKS) input.focus(); } };
      const who = nearest();
      if (!who) return null;
      const { x, z, high } = talk.at[who];
      // Twigs that lie closer can wait.
      return { word: 'Talk', name: NAMES[who], far: away(who) * 0.4, at: { x, y: high + 0.35, z }, figure: talk.figures?.[who] ?? null, use: () => open(who) };
    },
    key(code) { if (!talk.with || code !== 'Escape') return false; close(); return true; },
    press: click, tap: click,
  };
  /** Moves the view so that all of the bubble fits over their head and never covers them, and they stay above the line where you write. */
  function makeRoom(who: FolkName) {
    const { x, z, high } = talk.at[who], up = (high + OVER) * RISE, tile = innerHeight / Math.max(CLOSE.deep * GROUND + 0.6, CLOSE.wide * innerHeight / innerWidth);
    const lowest = bar.offsetTop - (up + 0.25) * tile;
    words.style.maxHeight = `${Math.max(LOW, lowest - EDGE - TIP - (bubble.offsetHeight - words.offsetHeight)).toFixed(0)}px`;
    const tip = Math.max(bubble.offsetHeight + EDGE + TIP, Math.min(lowest, innerHeight * 0.24)), down = ((innerHeight / 2 - tip) / tile - up) / GROUND;
    app.look({ x: x + DOWN.x * down, z: z + DOWN.z * down, wide: CLOSE.wide, deep: CLOSE.deep });
  }
  /** Over whoever speaks. On a small screen it moves in from the edges, and its tip stays over them. */
  function place(who: FolkName) {
    const { x: ax, z: az, high } = talk.at[who], over = { x: ax, y: high + OVER, z: az }, { x } = app.onScreen(over), half = bubble.offsetWidth / 2;
    app.pin(bubble, over);
    const aside = Math.max(0, EDGE + half - x) - Math.max(0, x + half + EDGE - innerWidth);
    bubble.style.marginLeft = `${aside.toFixed(1)}px`; bubble.style.setProperty('--tip', `${(-aside).toFixed(1)}px`);
  }
};
