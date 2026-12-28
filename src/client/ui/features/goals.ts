// The goals, at the top right above the recipes you gather for. They come once you have talked to Wim or read the ruin's tablet, and stay.
// In worlds with gear they are there from the start, because the first of them is how to get a workbench.
// A new goal never just pops up, because a player found that unnatural. It waits until whatever brought it is over: the card of a new recipe, a puzzle's view, a fight.
// Where the story goes on, Wim says a few words first (`leads` in client/goals.ts), and then it is written into the list.
// The first time, the box pops up in its place once the view is back out.
import { TRY } from '../../address';
import { NOTHING_TOLD, type GoalsNews } from '../../../rules/features/goals';
import { companionOf } from '../../companion';
import { goalsOf, hearGoals, type Goal } from '../../goals';
import { isCovered } from './companion';
import { moments } from '../moments';
import { team } from '../team';
import { kept } from '../pane';
import './goals.css';
import type { StartScreen } from './screen';

const TICK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5.5 12.5 4.5 4.5 8.5-10"/></svg>';
/** A small standing stone, like the tablet. */
const STONE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 21V9q0-6 7-6t7 6v12Z" fill="#e0cfa9" stroke="#1d1830" stroke-width="1.8" stroke-linejoin="round"/><circle cx="12" cy="7.6" r="1.7" fill="#59b3a4"/><path d="M8.4 12.2h7.2M8.4 15h5.4M8.4 17.8h6.6" stroke="#745f60" stroke-width="1.5" stroke-linecap="round"/></svg>';
/** Milliseconds from closing the tablet until the box pops up, so that the view has moved back out. */
const WAITS = 700;
/** How long a new goal waits, in milliseconds: after the last one got its tick, after Wim began to speak of it, and at most for Wim, which may be busy or away. */
const COMES = { after: 1500, spoken: 1100, most: 7000 } as const;
/** On a page made with "SHOW=goals npm run try" it pops up every time you read the tablet. */
const AGAIN = TRY.includes('show=goals');

export const goals: StartScreen = app => {
  const { game } = app;
  const box = document.createElement('section');
  box.id = 'goals'; box.hidden = true;
  box.setAttribute('aria-label', 'Goals');
  document.getElementById('tracks')!.prepend(box);
  /** Folded, only its heading is left, on this browser until someone opens it again. `seen` are the goals that were in it when it last was open: another one gets a mark on the heading. */
  let folded = kept.read<boolean>('goals-folded') === true, seen = kept.read<string[]>('goals-seen') ?? [];
  box.addEventListener('click', e => {
    const button = (e.target as Element).closest('button');
    if (!button) return;
    folded = !folded; kept.write('goals-folded', folded);
    drawn = ''; draw(performance.now());
    // A mouse or finger leaves the keys to the game. With the keyboard, you stay on the button.
    if (e.detail === 0) box.querySelector('button')?.focus();
  });
  let told: GoalsNews = NOTHING_TOLD, drawn = '', before: Readonly<Record<string, boolean>> | null = null;
  /** Whether the rules have said anything since you arrived, and whether you read the tablet for the first time since then and haven't seen the goals come yet. */
  let heard = false, fresh = false;
  /** When you last had the tablet open. */
  let readAt = -Infinity;
  const mates = team(app);
  /** The goals that have come, by name. null: none have shown yet, and then all that there are come at once. */
  let came: Set<string> | null = null;
  /** The one that is on its way: how long nothing has been in its way, and when Wim spoke of it. */
  let coming: { name: string; free: number; spoke: number | null } | null = null, last = 0;
  const nameOf = (goal: Goal) => goal.step ?? goal.id ?? goal.text;
  /** Leaves out what is still on its way. One comes after the other. */
  function arrived(all: readonly Goal[], now: number): { goals: Goal[]; written: string | null } {
    const passed = Math.min(100, now - last); last = now;
    if (!came) {
      // A new game begins with Wim's first words, and everyone else finds their goals as they left them. Farming begins with a word from Wim too, once in each browser, also for people who were past the first trail before it had goals.
      came = new Set(all.filter(goal => goal.step !== 'puzzle' && !(goal.aside && goal.leads && !kept.read(`led-${goal.leads}`))).map(nameOf));
    }
    const names = all.map(nameOf);
    // One that is gone can come again later.
    for (const name of came) if (!names.includes(name)) came.delete(name);
    for (const goal of all) if (goal.done) came.add(nameOf(goal));
    const next = all.find(goal => !came!.has(nameOf(goal)));
    let written: string | null = null;
    if (!next) coming = null;
    else {
      const name = nameOf(next), mine = companionOf(game);
      if (coming?.name !== name) coming = { name, free: 0, spoke: null };
      const { classList } = document.body, busy = isCovered() || classList.contains('at-garden') || classList.contains('at-cairns') || classList.contains('picking') || moments.inFight(game, now);
      if (!busy) coming.free += passed;
      if (next.leads && coming.spoke === null && coming.free > COMES.after && !busy && mine.leadsIn(next.leads)) { coming.spoke = now; if (next.aside) kept.write(`led-${next.leads}`, true); }
      const isTime = coming.spoke !== null ? now - coming.spoke > COMES.spoken : coming.free > (next.leads ? COMES.most : COMES.after);
      if (isTime && !busy) { came.add(name); written = name; coming = null; }
    }
    return { goals: all.filter(goal => came!.has(nameOf(goal))), written };
  }

  function draw(now: number) {
    const reading = document.body.classList.contains('reading');
    if (reading) { readAt = now; if (AGAIN) fresh = true; }
    const show = heard && (told.read || game.gear) && !reading && !(fresh && now - readAt < WAITS), { goals: all, written } = show ? arrived(goalsOf(game, told), now) : { goals: [], written: null }, text = JSON.stringify(all);
    if (text === drawn) return;
    drawn = text;
    // Without any goal left there is no box.
    box.hidden = !all.length;
    if (!show) box.classList.remove('pop');
    else if (fresh) { fresh = false; box.classList.add('pop'); }
    // A goal that you reach while it shows gets a moment of its own.
    const names = all.map(goal => goal.step ?? goal.id ?? goal.text);
    if (show && !folded && names.join() !== seen.join()) kept.write('goals-seen', seen = names);
    const isNew = folded && all.some((goal, i) => !goal.done && !seen.includes(names[i]!));
    box.classList.toggle('folded', folded); box.classList.toggle('has-new', isNew);
    box.innerHTML = `<h2><button type="button" aria-expanded="${!folded}" title="${folded ? 'Show your goals' : 'Fold your goals'}">${STONE}<span>Goals</span>${isNew ? '<em>New</em>' : ''}<i class="tiny ${folded ? 'plus' : ''}"></i></button></h2>${folded ? '' : `<ul>${all.map(({ text, done, count, step, id }) => `<li class="${done ? 'done' : ''} ${done && before?.[step ?? id ?? text] === false ? 'fresh' : ''} ${written === (step ?? id ?? text) ? 'written' : ''}"><i>${done ? TICK : ''}</i><span>${text}${done ? '<em>, done</em>' : ''}</span>${count && !done ? `<b>${count}</b>` : ''}</li>`).join('')}</ul>`}`;
    before = show ? Object.fromEntries(all.map(goal => [goal.step ?? goal.id ?? goal.text, goal.done])) : null;
  }
  return {
    welcome() { told = NOTHING_TOLD; heard = fresh = false; before = null; readAt = -Infinity; came = coming = null; drawn = ''; mates.welcome(); draw(performance.now()); },
    news(news) {
      const { read } = told;
      told = news as GoalsNews;
      hearGoals(game, told);
      // Whoever joins with the goals hears of them at once, and then they are simply there.
      if (heard && told.read && !read) fresh = true;
      heard = true;
    },
    frame(now) { draw(now); if (heard) mates.frame(now, told.guide); },
  };
};
