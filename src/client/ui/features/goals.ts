// The goals, at the top right above the recipes you gather for. They come once you have talked to Wim or read the ruin's tablet, and stay.
// In worlds with gear they are there from the start, because the first of them is how to get a workbench.
// A new goal never just pops up, because a player found that unnatural. It waits until whatever brought it is over: the card of a new recipe, a puzzle's view, a fight, or Wim with the power shard.
// Where the story goes on, Wim says a few words first (`leads` in client/goals.ts), and then it is written into the list.
// The first time, the box pops up in its place once the view is back out.
// Becca asked for both ends of a goal to be seen: a new one lights up with "New" beside it, and one that is reached gets its tick, is struck through, and stays for a while before it goes.
// A click on a goal moves it to the top and lets both maps show it, because Tobias asked for that. The one that they show is lit a little, with a small pin: a click on it deselects it, and then nobody leads you anywhere until you click one again, because Becca asked for that.
// The story has a star and a color of its own. Every other goal has a cross that dismisses it for good, and only a few of them show at once, because Becca found that too many goals made it hard to know what to do.
// Whoever arrives finds their goals simply there.
import { onForget } from '../../firsts';
import { FRIENDS, OURS, query, SOLO, TRY, WORLD } from '../../address';
import { hands } from '../../hands';
import { NOTHING_TOLD, type GoalsNews } from '../../../rules/features/goals';
import { companionOf } from '../../companion';
import { asListed, canDismiss, dismissGoal, followedName, followNone, followsNone, forgetDismissed, goalsOf, hearGoals, isStory, named, nameOf, pick, picked, trackedGoals, wasDismissed, type Goal } from '../../goals';
import { choose as chooseGoal, chosenGoals, COLORS, savedChoice, setChosen, SEVERAL, setWay, unchoose, WAY } from '../../tracking';
import { justBought, mapGoal } from '../../weapon-maps';
import { isDishId } from '../../../rules/dishes';
import { isRecipeId, itemInfo, RECIPES, type ItemId } from '../../../rules/items';
import { cookIn, cookStageOf, smellSince } from '../../cook';
import { cookbook } from '../cooking-page';
import { handOver } from './bag';
import { canSew } from '../../sewing';
import { shardOf } from '../../shard';
import { isCovered, isHiding } from './companion';
import { legible } from '../../legible';
import { inFight } from '../../others';
import { moments } from '../moments';
import { team } from '../team';
import { mapPaper } from '../map-paper';
import { picture } from '../pictures';
import { kept, keptHere } from '../pane';
import './goals.css';
import type { StartScreen } from './screen';

setWay(OURS ? query.get('goals') : null);

const CROSS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>';
/** On the goal that you follow, in the color that it has on the maps. */
const PIN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22.5C7 16.5 4.5 13 4.5 9.3a7.5 7.5 0 0 1 15 0c0 3.7-2.5 7.2-7.5 13.2Z"/><circle cx="12" cy="9.3" r="2.7"/></svg>';
/** For the story, so that it stands out without its color too. */
const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 1.8 3.1 6.7 7.3.9-5.4 5 1.4 7.2L12 18l-6.4 3.6L7 14.4l-5.4-5 7.3-.9Z"/></svg>';
/** How many goals show at once, the story among them and always one beside it, and how long a dismissed one can be taken back, in milliseconds. */
const SHOWN = 2, UNDO = 7000;
/** The world that this page plays in. Whoever follows no goal in one still does in the others. One that starts over with the page is only remembered in this tab. */
const HERE = query.has('alone') ? location.search : `${WORLD} ${SOLO ?? FRIENDS ?? ''}`, NONE = query.has('alone') ? keptHere : kept;
const TICK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5.5 12.5 4.5 4.5 8.5-10"/></svg>';
/** A small standing stone, like the tablet. */
const STONE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 21V9q0-6 7-6t7 6v12Z" fill="#e0cfa9" stroke="#1d1830" stroke-width="1.8" stroke-linejoin="round"/><circle cx="12" cy="7.6" r="1.7" fill="#59b3a4"/><path d="M8.4 12.2h7.2M8.4 15h5.4M8.4 17.8h6.6" stroke="#745f60" stroke-width="1.5" stroke-linecap="round"/></svg>';
/** Milliseconds from closing the tablet until the box pops up, so that the view has moved back out. */
const WAITS = 700;
/** How long a new goal waits, in milliseconds: after the last one got its tick, after Wim began to speak of it, and at most for Wim, which may be busy or away. */
const COMES = { after: 1500, spoken: 1100, most: 7000 } as const;
/** Milliseconds: how long a new one is lit, how long one that is reached stays with its tick, how long it takes to go, and how long it stays at least beside the one that came after it. */
const LIT = 5000, STAYS = 4200, GOES = 450, BESIDE = 1500;
/** Until the game has heard everything about someone who just arrived, in milliseconds. What changes in that time is no news. */
const SETTLES = 1500;
/** How often it looks whether the trail lies behind the box, how long it stays see-through after that, in milliseconds, how far away a trail counts, in tiles, and how near to the box, in pixels. */
const LOOKS = 120, CLEARS = 1200, SEES = 24, EDGE = 26;
/** On a page made with "SHOW=goals npm run try" it pops up every time you read the tablet. */
const AGAIN = TRY.includes('show=goals');

/** A phone held sideways, and how many goals have room there above the round buttons. */
const LOW = matchMedia('(max-height: 500px)'), LOW_ROWS = 2, NARROW = matchMedia('(max-width: 660px)'), SMALL = matchMedia('(max-width: 660px) and (max-height: 700px)');
/** So long a finger rests on the list before it walks instead, in milliseconds. */
const WALKS_MS = 260;
export const goals: StartScreen = app => {
  const { game } = app;
  const box = document.createElement('section');
  box.id = 'goals'; box.hidden = true;
  box.setAttribute('aria-label', 'Goals');
  document.getElementById('tracks')!.prepend(box);
  /** Folded, only its heading is left, on this browser until someone opens it again. `seen` are the goals that were in it when it last was open: another one gets a mark on the heading. */
  let folded = kept.read<boolean>('goals-folded') === true, seen = kept.read<string[]>('goals-seen') ?? [];
  // On a phone the list lies where people hold a finger to walk up and to the right. Whoever holds it there walks, and only a tap that began on the list is for it.
  let holds = 0, walked = false;
  const letGo = () => { clearTimeout(holds); holds = 0; };
  window.addEventListener('pointerdown', e => {
    if (!e.isTrusted) return;
    letGo(); walked = !box.contains(e.target as Node);
    if (walked || e.pointerType === 'mouse' || !e.isPrimary) return;
    const { pointerId, clientX, clientY } = e, view = document.getElementById('view')!;
    holds = window.setTimeout(() => { holds = 0; if (app.still) return; walked = true; view.dispatchEvent(new PointerEvent('pointerdown', { pointerId, clientX, clientY, pointerType: 'touch', isPrimary: true, button: 0, buttons: 1, bubbles: true })); }, WALKS_MS);
  }, true);
  // A finger that moves scrolls the list, and that takes the pointer away by itself.
  for (const type of ['pointerup', 'pointercancel'] as const) window.addEventListener(type, letGo);
  // Letting go over the list is a click on it for the browser, also where the finger went down while the list let it through.
  box.addEventListener('click', e => { if (walked && (e as PointerEvent).pointerType === 'touch') { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
  box.addEventListener('click', e => {
    const pressed = (e.target as Element).closest<HTMLElement>('button, a'), { recipe, dish, tip, board } = pressed?.dataset ?? {};
    if (!pressed) { const row = rows.find(row => row.li === (e.target as Element).closest('li')); if (row) { if (e.detail !== 0) row.li.blur(); lead(row); } return; }
    if (isRecipeId(recipe)) { pressed.blur(); handOver.showRecipe(recipe); return; }
    if (isDishId(dish)) { pressed.blur(); handOver.showDish(dish); return; }
    if (board !== undefined) { pressed.blur(); handOver.openBoard(); return; }
    // A finger's tap shows the card by itself (ui/tip.ts), and a mouse shows it already by pointing. A click brings it back, because the press took it away.
    if (tip) { if ((e as PointerEvent).pointerType !== 'touch') handOver.showCard(pressed); if (e.detail !== 0) pressed.blur(); return; }
    if (pressed.classList.contains('dismiss')) { const row = rows.find(row => row.li.contains(pressed)); if (row) dismiss(row); return; }
    if (pressed === undo) { takeBack(); return; }
    if (pressed === rest) { const next = list.querySelector<HTMLElement>('.unpinned'); rest.blur(); unfolded = !unfolded; draw(performance.now()); list.scrollTop = unfolded && next ? next.getBoundingClientRect().top - list.getBoundingClientRect().top : 0; return; }
    // A mouse or finger leaves the keys to the game. With the keyboard, you stay on the button.
    if (e.detail !== 0) button.blur();
    folded = !folded; kept.write('goals-folded', folded);
    draw(performance.now());
  });
  // A link without an address does nothing with the keyboard by itself.
  box.addEventListener('keydown', e => { if ((e.target as Element).closest('button')) return; const on = (e.target as Element).closest<HTMLElement>('a, li'); if (on && (e.code === 'Enter' || e.code === 'Space')) { e.preventDefault(); e.stopPropagation(); on.click(); } });
  if (SEVERAL) box.classList.add('several');
  box.innerHTML = `<h2><button type="button">${STONE}<span>Goals</span><em hidden></em><i class="tiny"></i></button></h2><ul></ul><p class="none" hidden>No goal selected. ${hands.touch ? 'Tap' : 'Click'} one to follow it.</p><p class="undo" role="status" hidden>Goal dismissed. <button type="button">Undo</button></p><button type="button" class="rest" hidden></button><p class="full" hidden>You can follow ${COLORS.length} at once. Click one to let it go.</p>`;
  const button = box.querySelector('button')!, mark = box.querySelector('em')!, list = box.querySelector('ul')!, rest = box.querySelector<HTMLButtonElement>('.rest')!, full = box.querySelector<HTMLElement>('.full')!, hint = box.querySelector<HTMLElement>('.none')!, undoing = box.querySelector<HTMLElement>('.undo')!, undo = undoing.querySelector('button')!;
  /** The goal that was dismissed last, until when it can be taken back, and whether you followed it. */
  let dropped: { goal: Goal; until: number; led: boolean } | null = null;
  /** With pins, whether the goals that aren't pinned show too, and until when it says that no more can be. */
  let unfolded = false, fullUntil = -Infinity;
  let told: GoalsNews = NOTHING_TOLD;
  /** Whether the rules have said anything since you arrived, and whether you read the tablet for the first time since then and haven't seen the goals come yet. */
  let heard = false, fresh = false;
  /** When you last had the tablet open. */
  let readAt = -Infinity;
  const mates = team(app);
  /** What stands in the list. The times are in milliseconds that nothing was in the way: since it came, since it got its tick, and since it began to go. null: not (yet). */
  interface Row { name: string; goal: Goal; lit: number | null; done: number | null; going: number | null; li: HTMLLIElement }
  let rows: Row[] = [];
  /** Those that are there but don't show yet. */
  const held = new Set<string>();
  /** The one that is on its way: how long nothing has been in its way, and when Wim spoke of it. */
  let coming: { name: string; free: number; spoke: number | null } | null = null, last = 0;
  /** How long you have been here, and how long ago the last one came. */
  let here = 0, sinceNew = Infinity;
  // A new game begins with Wim's first words, and everyone else finds their goals as they left them. Farming begins with a word from Wim too, once in each browser, also for people who were past the first trail before it had goals.
  const isAnnounced = (goal: Goal) => goal.step === 'puzzle' || Boolean(goal.aside && goal.leads && !kept.read(`led-${goal.leads}`));

  const isStill = matchMedia('(prefers-reduced-motion: reduce)');
  /** The goal that you follow, once it has stood in the list. */
  let wasThere: string | null = null;
  const follows = (name: string | null) => { pick(name); kept.write('goal-followed', name); };
  const rests = (on: boolean) => { followNone(on); NONE.write('goals-none', on ? HERE : null); };
  followNone(!SEVERAL && NONE.read<string>('goals-none') === HERE);
  onForget(() => { seen = []; followNone(false); });
  /** What was chosen on this browser. Several have a place of their own, so that trying them changes nothing for the one goal. */
  if (SEVERAL) setChosen(kept.read<(string | null)[]>('goals-tracked') ?? []); else pick(followsNone() ? null : kept.read<string>('goal-followed'));
  let keptAs = JSON.stringify(savedChoice());
  /** Those of several that have stood in the list. */
  const were = new Set<string>();
  /** Moves a goal to the top, where both maps follow it. The others slide down. The one that you follow already is deselected instead, and the story is back at the top. */
  function lead(row: Row) {
    if (row.done !== null) return;
    if (SEVERAL) {
      if (chosenGoals().includes(row.name)) unchoose(row.name); else if (!chooseGoal(row.name)) fullUntil = performance.now() + 3500;
      draw(performance.now());
      return;
    }
    const from = new Map(rows.map(({ li }) => [li, li.getBoundingClientRect().top]));
    if (row.name === followedName(game, told)) {
      follows(null); rests(true); companionOf(game).hush();
      const order = asListed(goalsOf(game, told)).map(nameOf);
      rows = rows.toSorted((a, b) => order.indexOf(a.name) - order.indexOf(b.name));
    } else {
      const again = followsNone();
      follows(row.name); rests(false);
      if (again) companionOf(game).resumes();
      rows = [row, ...rows.filter(other => other !== row)];
    }
    draw(performance.now());
    slide(from);
  }
  /** Lets the lines glide from where they were. */
  function slide(from: ReadonlyMap<HTMLElement, number>) {
    if (!isStill.matches) for (const { li } of rows) { const by = (from.get(li) ?? 0) - li.getBoundingClientRect().top; if (by) li.animate([{ translate: `0 ${by}px` }, { translate: '0 0' }], { duration: 260, easing: 'ease-out' }); }
  }
  /** Away with a side goal, for good. Whoever followed it goes on with the story, and Wim stops. */
  function dismiss(row: Row) {
    const from = new Map(rows.map(({ li }) => [li, li.getBoundingClientRect().top])), led = row.name === picked();
    if (row.name === followedName(game, told)) companionOf(game).hush();
    if (SEVERAL) unchoose(row.name); else if (led) follows(null);
    app.ask('goals', { dismiss: dismissGoal(game, row.goal, true) });
    rows = rows.filter(other => other !== row); held.delete(row.name);
    dropped = { goal: row.goal, until: performance.now() + UNDO, led };
    draw(performance.now());
    slide(from);
  }
  function takeBack() {
    if (!dropped) return;
    const { goal, led } = dropped;
    dropped = null;
    app.ask('goals', { restore: dismissGoal(game, goal, false) });
    if (led && !SEVERAL) follows(nameOf(goal));
    if (!rows.some(row => row.name === nameOf(goal))) put(rowOf(goal), asListed(goalsOf(game, told)).map(nameOf));
    draw(performance.now());
  }
  /** Opens or closes the room for a line, so that the others move over instead of jumping. */
  function room(li: HTMLElement, opens: boolean) {
    if (isStill.matches || !li.offsetHeight) return;
    const none = { height: '0px', opacity: 0, marginBottom: `-${getComputedStyle(list).rowGap}`, overflow: 'clip' }, all = { height: `${li.offsetHeight}px`, opacity: 1, marginBottom: '0px', overflow: 'clip' };
    li.animate(opens ? [none, all] : [all, none], { duration: opens ? 300 : GOES, easing: 'ease-in-out', fill: opens ? 'none' : 'forwards' });
  }
  const rowOf = (goal: Goal): Row => ({ name: nameOf(goal), goal, lit: null, done: null, going: null, li: document.createElement('li') });
  /** Puts it where it belongs among those that show. The story also goes above one that has its tick and is no longer among all of them. */
  function put(row: Row, order: readonly string[]) {
    const at = order.indexOf(row.name), before = rows.findIndex(other => order.indexOf(other.name) > at || (isStory(row.goal) && !isStory(other.goal) && other.name !== picked()));
    rows.splice(before < 0 ? rows.length : before, 0, row);
  }
  /** A goal that shows already, and that Wim has yet to say something about. */
  let after: Goal | null = null;
  /** Goes on from the last picture: what comes, what is reached and what goes. */
  function follow(all: readonly Goal[], now: number) {
    const passed = Math.min(100, now - last), order = all.map(nameOf), by = new Map(all.map(goal => [nameOf(goal), goal])); last = now;
    const { classList } = document.body, hidden = isHiding() || classList.contains('at-garden') || classList.contains('at-cairns') || classList.contains('picking'), busy = hidden || isCovered() || (companionOf(game).settles && !companionOf(game).letsLook) || shardOf(game) !== null || moments.inFight(game, now), free = busy ? 0 : passed;
    if (here < SETTLES) {
      here += passed;
      rows = all.filter(goal => !goal.done && !isAnnounced(goal)).map(goal => ({ ...(rows.find(row => row.name === nameOf(goal)) ?? rowOf(goal)), goal }));
    }
    // The goal that you followed is reached or gone, so the next one takes over.
    // Only once it was there, because some goals come a while after you arrive.
    if (SEVERAL) for (const name of chosenGoals()) { if (by.get(name)?.done === false) were.add(name); else if (were.delete(name)) unchoose(name); }
    else if (picked() !== null) { if (by.get(picked()!)?.done === false) wasThere = picked(); else if (wasThere === picked()) follows(null); }
    sinceNew += free;
    rows = rows.filter(row => {
      const goal = by.get(row.name);
      if (row.lit !== null && (row.lit += free) > LIT) row.lit = null;
      if (goal && !goal.done) {
        // Undone again, such as when something was lost.
        if (row.done !== null) { row.done = row.going = null; row.lit = sinceNew = 0; for (const a of row.li.getAnimations()) a.cancel(); }
        // Wim has just said where it is, so the goal says so too.
        if (goal.id === 'mist' && goal.text !== row.goal.text) row.lit = sinceNew = 0;
        row.goal = goal;
      } else if (row.done === null) {
        if (!goal && (row.goal.reached?.() === false || wasDismissed(game, row.goal))) return false;
        // In a puzzle's view nobody would see it.
        if (!hidden) { row.done = 0; row.lit = null; if (goal) row.goal = goal; }
      } else if (row.going !== null) return (row.going += passed) < GOES;
      // The next one comes first, so that both are seen and the list isn't empty in between.
      else if ((row.done += free) > STAYS && !coming && sinceNew > BESIDE) { row.going = 0; room(row.li, false); }
      return true;
    });
    // Reached before it had even come.
    for (const name of held) {
      const goal = by.get(name);
      if (!goal) held.delete(name); else if (goal.done && !hidden) { held.delete(name); put({ ...rowOf(goal), done: 0 }, order); }
    }
    const waiting = all.filter(goal => !goal.done && !rows.some(row => row.name === nameOf(goal))), next = waiting[0];
    for (const goal of waiting) held.add(nameOf(goal));
    // The words of a goal that came before them.
    if (after && (!after.leads || !rows.some(row => row.name === nameOf(after!) && row.done === null))) after = null;
    if (after?.leads && !busy && !companionOf(game).settles && companionOf(game).leadsIn(after.leads)) after = null;
    if (!next) { coming = null; return; }
    const name = nameOf(next), mine = companionOf(game);
    if (coming?.name !== name) coming = { name, free: 0, spoke: null };
    // Where Wim keeps quiet, what has nothing to do with the story there waits until you are back, with his words about it.
    if (next.aside && next.leads && mine.keepsQuiet) return;
    coming.free += free;
    // After the first tree Wim leaves people ten seconds, and without a goal in them they felt lost. The goal comes first there, and Wim's words after it.
    const early = mine.letsLook;
    if (next.leads && !early && coming.spoke === null && coming.free > COMES.after && !busy && mine.leadsIn(next.leads)) { coming.spoke = now; if (next.aside) kept.write(`led-${next.leads}`, true); }
    const isTime = coming.spoke !== null ? now - coming.spoke > COMES.spoken : coming.free > (next.leads && !early ? COMES.most : COMES.after);
    if (isTime && !busy) { held.delete(name); put({ ...rowOf(next), lit: 0 }, order); if (early) after = next; coming = null; sinceNew = 0; }
  }
  /** What a name in a goal opens: the recipe of what it asks people to craft, a dish in the recipe book, the patchwork, or the card of any other item. Null where there is nothing to open. */
  function opens(what: ItemId | 'patchwork', { crafts = [] }: Goal): string | null {
    if (what === 'patchwork') return canSew(game) ? 'data-board title="Open your patchwork"' : null;
    const recipe = crafts.find(id => RECIPES[id].makes === what);
    if (recipe) return `data-recipe="${recipe}" title="Open its recipe"`;
    if (isDishId(what) && cookbook.has) return `data-dish="${what}" title="Open it in the recipe book"`;
    return game.gear ? `data-tip="${what}" data-sends data-at="goal-${what}"` : null;
  }
  /** The text of a goal, with a link for each name in it that opens something. No button, because a browser never breaks one over two lines like the words around it, which made the box taller. Longer names come first, because the name of a dish may have a plant's in it. */
  function linked(goal: Goal): string {
    const { text, crafts = [], names = {} } = goal, low = text.toLowerCase(), found: { from: number; to: number; does: string }[] = [];
    const all = [...Object.entries(names), ...crafts.map(id => [itemInfo(RECIPES[id].makes).name, RECIPES[id].makes] as const)].sort(([a], [b]) => b.length - a.length);
    for (const [words, what] of all) {
      const does = opens(what, goal), isTaken = (at: number) => found.some(({ from, to }) => at < to && at + words.length > from);
      let from = low.indexOf(words.toLowerCase());
      while (from >= 0 && isTaken(from)) from = low.indexOf(words.toLowerCase(), from + 1);
      if (does && from >= 0) found.push({ from, to: from + words.length, does });
    }
    return found.sort((a, b) => b.from - a.from).reduce((all, { from, to, does }) => `${all.slice(0, from)}<a role="button" tabindex="0" ${does}>${all.slice(from, to)}</a>${all.slice(to)}`, text);
  }
  /** The words and classes of a line, with the count and "New" at the right, which the words flow around. Changed only where they differ, so that nothing begins its movement again. */
  function write({ li, goal, lit, done, going }: Row) {
    const { text, count } = goal;
    const is = done !== null, story = isStory(goal), words = is ? goal.short ?? text : linked(goal);
    const html = `<i>${is ? TICK : story ? STAR : ''}</i><span>${story ? '<em>Story goal: </em>' : ''}${goal.map ? mapPaper(goal.map) : ''}${count && !is ? `<b>${count}</b>` : ''}${lit !== null ? '<small>New</small>' : ''}<u>${words}</u>${goal.still && !is ? `<span class="still">${goal.still.map(([item, n]) => `<a role="button" tabindex="0" ${opens(item, goal) ?? ''} aria-label="${named(item, n)}">${picture(item, false, true)}${n}</a>`).join('')}</span>` : ''}${is ? '<em>, done</em>' : ''}</span>${is || SEVERAL ? '' : `<s>${PIN}</s>`}${is || !canDismiss(game, goal) ? '' : `<button type="button" class="dismiss" title="Dismiss this goal" aria-label="Dismiss this goal">${CROSS}</button>`}`;
    if (li.dataset.html !== html) { li.dataset.html = html; li.innerHTML = html; }
    li.classList.toggle('done', is); li.classList.toggle('story', story); li.classList.toggle('new', lit !== null); li.classList.toggle('going', going !== null);
  }

  function choose({ li }: Row, leads: boolean, can: boolean) {
    if (li.classList.contains('leads') !== leads) { li.classList.toggle('leads', leads); if (leads) li.setAttribute('aria-current', 'true'); else li.removeAttribute('aria-current'); }
    if (li.classList.contains('can') !== can) { li.classList.toggle('can', can); if (can) li.tabIndex = 0; else li.removeAttribute('tabindex'); }
    const says = !can ? '' : SEVERAL ? 'Follow this goal on the map, or let it go' : leads ? 'Stop following this goal' : 'Follow this goal'; if (li.title !== says) li.title = says;
  }

  function draw(now: number) {
    // A map that you have just bought is followed at once while there is room, where people choose several.
    const bought = justBought(game);
    if (SEVERAL) {
      for (const id of bought) chooseGoal(mapGoal(id));
      const as = JSON.stringify(savedChoice()); if (as !== keptAs) { keptAs = as; kept.write('goals-tracked', savedChoice()); }
    }
    const reading = document.body.classList.contains('reading');
    if (reading) { readAt = now; if (AGAIN) fresh = true; }
    const show = heard && (told.read || game.gear) && !reading && !(fresh && now - readAt < WAITS);
    if (show) follow(asListed(goalsOf(game, told)), now); else last = now;
    // Without any goal left there is no box.
    if (dropped && now > dropped.until) dropped = null;
    box.hidden = !show || !(rows.length || dropped);
    undoing.hidden = folded || !dropped;
    if (!show) { box.classList.remove('pop'); return; }
    if (fresh) { fresh = false; box.classList.add('pop'); }
    const open = rows.filter(row => row.done === null).map(row => row.name);
    if (!folded && open.join() !== seen.join()) kept.write('goals-seen', seen = open);
    const isNew = folded && open.some(name => !seen.includes(name)), isDone = folded && !isNew && rows.some(row => row.done !== null);
    list.hidden = folded;
    box.classList.toggle('folded', folded); box.classList.toggle('has-new', isNew); box.classList.toggle('has-done', isDone);
    box.classList.toggle('lit', !folded && rows.some(row => row.lit !== null));
    mark.hidden = !isNew && !isDone;
    const words = isNew ? 'New' : isDone ? 'Done' : '';
    if (mark.textContent !== words) mark.textContent = words;
    const says = folded ? 'Show your goals' : 'Fold your goals'; if (button.title !== says) { button.title = says; button.setAttribute('aria-expanded', String(!folded)); }
    button.querySelector('.tiny')!.classList.toggle('plus', folded);
    // A single goal too, because people can deselect it.
    const lit = followedName(game, told);
    // The story always stays, at the top, because Becca asked for that.
    const story = rows.find(row => row.done === null && isStory(row.goal)), isAside = (row: Row) => row !== story && !colors.has(row.name) && row.lit === null && row.done === null;
    const tracked = WAY === 'one' ? [] : trackedGoals(game), colors = new Map(tracked.map(goal => [goal.name, goal.color]));
    // On a phone held sideways, on a small one, and on any while the inventory pushes the round buttons up, the whole list would run down behind them or over the player, so what comes after the first ones waits behind "more goals".
    const below = new Set<Row>();
    // With enough XP, leveling up always shows, and takes no room from the others. Behind "more goals" a player missed it while a patch waited to be picked.
    const levelsUp = ({ goal, done }: Row) => done === null && !goal.count && goal.id?.startsWith('shrine') === true;
    const pushed = hands.touch && (NARROW.matches || LOW.matches) && (box.closest('#hud')?.classList.contains('unfolds') ?? false);
    if (WAY !== 'pins' && (LOW.matches || hands.touch && SMALL.matches || pushed)) {
      const kept_ = (row: Row) => row === story || levelsUp(row) || row.name === lit || row.lit !== null || row.done !== null;
      let space = Math.max(0, (pushed ? 1 : LOW_ROWS) - rows.filter(kept_).length);
      for (const row of rows) if (!kept_(row) && space-- <= 0) below.add(row);
    }
    // Elsewhere all of the story shows, and only the first few of the others: a patch that waits to be picked, then what the game wants to show you, such as the cook, and then the rest.
    else if (WAY !== 'pins' && game.intro) {
      const rank = ({ goal }: Row) => (goal.id === 'pick' ? 2 : goal.story ? 1 : 0), sides = rows.filter(row => !isStory(row.goal) && !levelsUp(row) && row.lit === null && row.done === null).toSorted((a, b) => rank(b) - rank(a));
      let space = Math.max(1, SHOWN - rows.filter(row => isStory(row.goal) && row.done === null).length) - sides.filter(row => row.name === lit).length;
      for (const row of sides) if (row.name !== lit && space-- <= 0) below.add(row);
    }
    // In a fight one is enough there: the boss they're fighting, or else the story. What was just reached or is new still shows.
    const fights = LOW.matches && (rows.some(row => row.goal.fight && row.done === null) || inFight());
    if (fights) { const one = rows.find(row => row.goal.fight && row.done === null) ?? story ?? rows.find(row => row.done === null); for (const row of rows) if (row === one) below.delete(row); else if (row.done === null && row.lit === null) below.add(row); }
    box.classList.toggle('fights', fights);
    for (const row of rows) {
      write(row);
      if (WAY !== 'pins') row.li.classList.toggle('unpinned', !unfolded && below.has(row));
      if (WAY === 'one') { choose(row, row.name === lit, row.done === null); continue; }
      const color = colors.get(row.name);
      choose(row, color !== undefined && (!SEVERAL || open.length > 1), row.done === null);
      if (row.li.style.getPropertyValue('--mark') !== (color ?? '')) row.li.style.setProperty('--mark', color ?? '');
      // What is new or reached shows either way, so that nobody misses it.
      if (WAY === 'pins') row.li.classList.toggle('unpinned', !unfolded && isAside(row));
    }
    const others = folded ? 0 : WAY === 'pins' ? rows.filter(isAside).length : below.size, says_ = unfolded ? 'Show fewer' : `${others} more ${others === 1 ? 'goal' : 'goals'}`;
    rest.hidden = !others; if (rest.textContent !== says_) rest.textContent = says_;
    box.classList.toggle('whole', unfolded && others > 0);
    full.hidden = folded || now > fullUntil;
    hint.hidden = folded || !followsNone() || !open.length;
    const now_ = rows.map(row => row.li);
    if (now_.length !== list.children.length || now_.some((li, i) => list.children[i] !== li)) {
      const came = now_.filter(li => li.parentNode !== list);
      for (const li of [...list.children]) if (!now_.includes(li as HTMLLIElement)) li.remove();
      // Only what isn't in its place is moved, because moving one begins its movements again.
      now_.forEach((li, i) => { if (list.children[i] !== li) list.insertBefore(li, list.children[i] ?? null); });
      if (here >= SETTLES) for (const li of came) room(li, true);
    }
  }
  /** The box covers part of the way that yellow leaves or the smell of soup show, and players lost it there. So it is nearly see-through while they walk and some of it lies behind the box, and for a moment after that. */
  let looked = 0, clearUntil = -Infinity;
  /** Whoever speaks on a phone stands right behind the box, so it hid their face. Wim flies about and is small. */
  const speaks = () => [...document.querySelectorAll<HTMLElement>('.wim-says:not([hidden])')].some(b => b.id.endsWith('-says') && b.id !== 'companion-says');
  function covers(): boolean {
    const r = box.getBoundingClientRect();
    return [...document.querySelectorAll<HTMLElement>('button.over, #place-sign')].some(b => { if (!b.checkVisibility()) return false; const on = b.getBoundingClientRect(); return on.right > r.left && on.left < r.right && on.bottom > r.top && on.top < r.bottom; });
  }
  function steps(now: number) {
    if (now - looked < LOOKS) return;
    looked = now;
    if (!box.hidden && !folded && (game.people.get(game.you)?.walking || now < clearUntil)) {
      const me = game.position, cook = smellSince(game) === null || cookStageOf(game) !== null ? null : cookIn(game), away = cook ? Math.hypot(cook.x - me.x, cook.z - me.z) : 0;
      const trail: { x: number; z: number }[] = [...game.land.things.values()].filter(t => t.kind === 'leaf_patch' && Math.hypot(t.x - me.x, t.z - me.z) < SEES);
      if (cook) for (let d = 2; d < Math.min(12, away); d++) trail.push({ x: me.x + (cook.x - me.x) * d / away, z: me.z + (cook.z - me.z) * d / away });
      const r = trail.length ? box.getBoundingClientRect() : null;
      if (r && trail.some(({ x, z }) => { const at = app.onScreen({ x, y: 0, z }); return at.x > r.left - EDGE && at.x < r.right + EDGE && at.y > r.top - EDGE && at.y < r.bottom + EDGE; }) && game.people.get(game.you)?.walking) clearUntil = now + CLEARS;
    }
    // On a narrow screen it lies over the enemies, so in a fight it is see-through too. On a phone also while it lies over a button in the world, such as "Cook".
    box.classList.toggle('clear', now < clearUntil || (NARROW.matches && ((legible.you && inFight()) || (hands.touch && !box.hidden && (covers() || speaks())))));
  }
  return {
    welcome() { told = NOTHING_TOLD; forgetDismissed(game); dropped = null; heard = fresh = false; readAt = -Infinity; rows = []; held.clear(); coming = null; here = 0; sinceNew = Infinity; mates.welcome(); draw(performance.now()); },
    news(news) {
      const { read } = told;
      told = news as GoalsNews;
      hearGoals(game, told);
      // Whoever joins with the goals hears of them at once, and then they are simply there.
      if (heard && told.read && !read) fresh = true;
      heard = true;
    },
    frame(now) { draw(now); steps(now); if (heard) mates.frame(now, told.guide); },
  };
};
