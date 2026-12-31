// Test tools: any item, recipe or thing. Shown in dev mode only (?dev). The rules answer them where ADVENTURES says testing.
// Only "Reset world" is for everyone, on the live game too.
import { AS_ALPHA, KEEPS, query, STAGE, TRY } from '../../address';
import { ITEMS, itemsOf, RECIPES, recipesOf } from '../../../rules/items';
import { plainOf, IMP_KIND_IDS, type ImpKind } from '../../../rules/features/kinds';
import { isThingKind, THINGS } from '../../../rules/things';
import { middleOf, PHASES } from '../../../rules/daytime';
import { keepTime } from '../../view/sky';
import { BOARDS, type BoardId } from '../../../rules/features/build';
import { RESET_WORD, RETURN_WORD } from '../../../rules/features/testing';
import { attemptsList } from './attempts';
import { speedsList } from './speeds';
import { HUNTING, huntTry } from './hunt-try';
import { COMPARES, beforeTry } from './before-try';
import { CHESTS, chestTry } from './chest-try';
import { LOOKING, lookTry } from './look-try';
import { NO_FILL } from '../no-fill';
import { DEV, side, type App, type StartScreen } from './screen';
import './testing.css';

const ALONE = query.has('alone') || KEEPS;
/** Whether everyone gets "Reset world", without dev mode. A page for trying one thing starts over when it is loaded again, and a stage of the game when it is pressed again. */
const FOR_EVERYONE = !__TRY__ && !AS_ALPHA && !query.has('test') && STAGE === null;
interface Question { title: string; text: string; word: string; /** A press is enough, because it is nobody else's. */ easy?: boolean; stay: string; go: string }
const RESET: Question = {
  title: 'Reset the whole world?', word: RESET_WORD, easy: ALONE, stay: 'Keep the world', go: ALONE ? 'Start over' : 'Erase it for everyone',
  text: ALONE ? 'You lose <strong>everything you have here</strong>: your look, bag, recipes, puzzles and buildings. This world is only yours, so nobody else loses anything.'
    : 'This erases <strong>everything, for everyone who plays</strong>, not only for you: every bag, recipe, solved puzzle, plant and building. Ask the others first.',
};
const RETURN: Question = {
  title: 'Bring back the world from before the last reset?', word: RETURN_WORD, stay: 'Keep this world', go: 'Bring it back for everyone',
  text: 'The world there is now goes away <strong>for everyone who plays</strong>, and the one from before the last reset takes its place. Doing this again swaps them back.',
};
/** Asks before the whole world goes. Where it is everyone's, it takes a typed word and not only a second press. */
function worldQuestion(app: App, { title, text, word, easy = false, stay, go }: Question) {
  const box = document.createElement('dialog');
  box.className = 'start-over';
  box.innerHTML = `<form method="dialog">
    <h2>${title}</h2>
    <p>${text}</p>
    <label ${easy ? 'hidden' : ''}>Type ${word} to go ahead<input name="reset-word" ${NO_FILL} autocapitalize="characters" spellcheck="false"></label>
    <div class="answers"><button type="button">${stay}</button><button class="erase" disabled>${go}</button></div>
  </form>`;
  const input = box.querySelector('input')!, [keep, erase] = box.querySelectorAll('button') as unknown as [HTMLButtonElement, HTMLButtonElement];
  const typed = () => easy || input.value.trim().toUpperCase() === word;
  input.addEventListener('input', () => { erase.disabled = !typed(); });
  keep.addEventListener('click', () => box.close());
  box.querySelector('form')!.addEventListener('submit', () => { if (typed()) app.ask('testing', { world: word }); });
  // Keys here are not for the game behind it.
  box.addEventListener('keydown', e => e.stopPropagation());
  document.getElementById('hud')!.append(box);
  return () => { input.value = ''; erase.disabled = !typed(); box.showModal(); if (easy) keep.focus(); };
}

export const testing: StartScreen = app => {
  const askReset = worldQuestion(app, RESET);
  if (FOR_EVERYONE) {
    const b = document.createElement('button');
    b.id = 'reset-world'; b.type = 'button'; b.textContent = 'Reset world';
    b.addEventListener('click', () => { b.blur(); askReset(); });
    side().append(b);
  }
  if (HUNTING) return huntTry(app);
  if (LOOKING) return lookTry(app);
  if (CHESTS) return chestTry(app);
  if (COMPARES) return beforeTry();
  if (!DEV) return {};
  const panel = document.createElement('div');
  const button = (text: string, act: () => void) => {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = text;
    b.addEventListener('click', () => { act(); b.blur(); });
    return b;
  };
  // The time of day changes on this screen only. The address can start with one too, see main.ts.
  const times = [null, ...PHASES];
  let shown = 0;
  const time = button('Time of day: as it is', () => {
    const phase = times[++shown % times.length]!;
    time.textContent = `Time of day: ${phase ?? 'as it is'}`;
    keepTime(phase && middleOf(phase));
  });
  const call = (foe: ImpKind) => button(`Call ${plainOf(foe).some.toLowerCase()}`, () => app.ask('testing', { foe }));
  const open = button('Test tools', () => { panel.hidden = !panel.hidden; open.setAttribute('aria-expanded', String(!panel.hidden)); });
  open.setAttribute('aria-expanded', 'false');
  // A Life Pendant fully melded into the sword, with two hurt friends to swing it at. Not in the game yet.
  let practicing = false;
  const meld = button('Try the ethereal sword', () => {
    practicing = !practicing;
    meld.textContent = practicing ? 'Stop the ethereal sword' : 'Try the ethereal sword';
    app.ask('testing', { practice: practicing }); app.ask('build', { board: 'alone', ...(practicing && { meld: true }) });
  });
  // It is for everyone who plays, so it takes a second press.
  const reset = (text: string, what: 'gardens' | 'cairns', done: string) => {
    let sure = 0;
    const calm = () => { window.clearTimeout(sure); sure = 0; b.textContent = text; };
    const b = button(text, () => {
      if (!sure) { b.textContent = 'Reset it for everyone?'; sure = window.setTimeout(calm, 8000); return; }
      calm();
      app.ask('testing', { [what]: true });
      app.say(done);
    });
    return b;
  };
  panel.className = 'panel'; panel.hidden = true;
  panel.append(
    reset('Reset the fence puzzle', 'gardens', 'The gardens, the path and the chest are closed again.'),
    reset('Reset the cairn puzzle', 'cairns', 'The cairns have toppled again.'),
    ...(ALONE ? [] : [button('Puzzle attempts', attemptsList()), button('Everyone’s frame rates', speedsList())]),
    button('Reset the whole world', askReset),
    ...(ALONE ? [] : [button('Bring back the last world', worldQuestion(app, RETURN))]),
    button('Wand and 40 branches', () => app.ask('testing', { kit: true })),
    // In worlds with gear. See rules/features/build.ts.
    ...(app.game.gear ? [...(Object.keys(BOARDS) as BoardId[]).map(board => button(`Patchwork: ${BOARDS[board].name}`, () => app.ask('build', { board }))), button('Patchwork: none', () => app.ask('build', { board: null })), button('Patchwork: every piece, 11 pockets', () => app.ask('build', { all: true }))] : []),
    ...(app.game.gear ? [button('Grow everything in planters', () => app.ask('farming', { grow: true }))] : []),
    ...(app.game.land.map.places ? [button('Open the first trail', () => app.ask('guide', { open: true }))] : []),
    button('Some of everything', () => app.ask('testing', { all: true })),
    ...itemsOf(app.game.gear).map(id => button(`+1 ${ITEMS[id].name}`, () => app.ask('testing', { give: id }))),
    ...recipesOf(app.game.gear).map(id => button(`Learn ${ITEMS[RECIPES[id].makes].name}`, () => app.ask('testing', { learn: id }))),
    ...[1, 2, 3, 4].map(players => button(`Imps for ${players}`, () => { app.ask('testing', { players }); app.say(`The next wave comes as if ${players} ${players === 1 ? 'person plays' : 'people play'}.`); })),
    time,
    button('+1 heart', () => app.ask('testing', { grow: 1 })),
    button('-1 heart', () => app.ask('testing', { grow: -1 })),
    button('+10 hearts', () => app.ask('testing', { grow: 10 })),
    button('-10 hearts', () => app.ask('testing', { grow: -10 })),
    button('Call the Wartlock', () => app.ask('testing', { boss: true })),
    button('Call a weak Wartlock', () => app.ask('testing', { boss: 'weak' })),
    button('Bring it back home', () => app.ask('testing', { boss: 'home' })),
    ...(app.game.gear ? [button('Bring the Seamantis back home', () => app.ask('testing', { boss: 'seamantis' })), button('Bring the Tollstorm back home', () => app.ask('testing', { boss: 'bellwether' }))] : []),
    ...IMP_KIND_IDS.map(call),
    button('Empty my bag', () => app.ask('testing', { empty: true })),
    ...Object.keys(THINGS).filter(isThingKind).map(kind => button(`Put ${THINGS[kind].name}`, () => app.ask('testing', { put: kind }))),
    button('Remove the nearest', () => app.ask('testing', { remove: true })));
  // A page made with SHOW=cub has that button outside too, and one with SHOW=imp,cub has both.
  const outside = /show=([\w,]+)/.exec(TRY)?.[1]?.split(',') ?? [];
  side().append(...IMP_KIND_IDS.filter(foe => outside.includes(foe)).map(call), ...(ALONE && app.game.gear ? [meld] : []), open, panel);
  return {};
};
