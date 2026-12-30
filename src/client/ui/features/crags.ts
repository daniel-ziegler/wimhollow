// Tells this browser where the mountain's stones stand, because it walks you by the same rules as the server, and has the buttons of the page for trying its enemies (SHOW=mountain).
import { TRY } from '../../address';
import './crags.css';
import { bodiesOf } from '../../../rules/features/crags';
import type { CragNews } from '../../../rules/features/crag-stones';
import type { FightName } from '../../../rules/features/crags-try';
import { fightOf } from '../../fight';
import { side, type App, type StartScreen } from './screen';

const TRYING = TRY.includes('show=mountain');
const NAMES: Record<FightName, string> = { fleecer: 'Woolgather', oompaw: 'Blarebell', moletain: 'Grumpeak', all: 'All three' };
const HINTS: Record<FightName, string> = {
  fleecer: 'It leaps where you are heading, so turn when it leaps. The third, heavy swing takes its coat off, and then it gets wild.',
  oompaw: 'Get out of the way before it blows. A blast that comes straight back off a wall plugs its horn.',
  moletain: 'Hit it from the front while it is up, or break a stone right next to it.',
  all: 'Only one of them attacks at a time. Blasts bounce off stones, and a wolf that leaps into one gets dizzy.',
};

function buttons(app: App) {
  const small = matchMedia('(max-width: 740px), (max-height: 500px)').matches, list = document.createElement('div'), all = new Map<FightName, HTMLButtonElement>();
  const button = (text: string, act: () => void) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.addEventListener('click', () => { act(); b.blur(); }); return b; };
  let now: FightName = 'fleecer', from = 0, over = false;
  const start = (name: FightName) => { now = name; from = performance.now(); over = false; for (const [n, b] of all) b.setAttribute('aria-pressed', String(n === name)); app.ask('testing', { fight: name }); app.say(HINTS[name]); if (small) list.hidden = true; };
  for (const name of Object.keys(NAMES) as FightName[]) { const b = button(NAMES[name], () => start(name)); all.set(name, b); list.append(b); }
  const arm = button('', () => app.ask('gear', app.game.worn.weapon !== null ? { off: 'weapon' } : { wear: 'thorn_sword' }));
  list.append(arm); list.className = 'crag-fights'; list.hidden = small;
  // On a phone they would cover the fight.
  if (small) side().append(button('Choose a fight', () => { list.hidden = !list.hidden; }));
  side().append(list);
  return {
    start: () => start(now),
    changed() { arm.textContent = app.game.worn.weapon !== null ? 'Weapon: Wooden Sword' : 'Weapon: fists'; },
    /** Says so when the last one is beaten. */
    look(foes: number, beaten: number) { if (!over && foes > 0 && foes === beaten) { over = true; app.say(`Beaten in ${Math.round((performance.now() - from) / 1000)} seconds! Choose a fight to go again.`); } },
  };
}

export const crags: StartScreen = app => {
  const fight = fightOf(app.game), stones = new Map<number, { x: number; z: number; rises: number }>(), trying = TRYING ? buttons(app) : null;
  let started = false, any = false;
  return {
    welcome() { stones.clear(); app.game.land.setBodies('crags', []); app.game.land.numb.clear(); if (trying && !started) { started = true; setTimeout(trying.start, 900); } },
    changed() { trying?.changed(); },
    news(news) {
      const m = news as CragNews;
      if (m.t === 'stone') stones.set(m.id, { x: m.x, z: m.z, rises: performance.now() + m.in });
      else if (m.t === 'crumble') stones.delete(m.id);
      else if (m.t === 'numb' && m.who === app.game.you) { if (m.left > 0) app.game.land.numb.set(app.game.position, m.pace); else app.game.land.numb.delete(app.game.position); }
    },
    frame(now) {
      const foes = [...fight.imps.values()], bodies = bodiesOf([...stones.values()].filter(s => now >= s.rises), foes);
      if (bodies.length || any) app.game.land.setBodies('crags', bodies);
      any = bodies.length > 0;
      if (trying) { const ours = foes.filter(f => Object.hasOwn(NAMES, f.kind)); trying.look(ours.length, ours.filter(f => f.state === 'dead').length); }
    },
  };
};
