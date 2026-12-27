// ?test=moves: the same three sword swings in each way of moving (view/moves/ways.ts), side by side and as slow as you like, and you swing in the one you pick.
import { TRY } from '../../address';
import { fightOf, type Fight } from '../../fight';
import type { Game, Person } from '../../game';
import { WEAPONS } from '../../../rules/features/combat';
import { ways, WAY_NAMES, type Way } from '../../view/moves/ways';
import './moves-try.css';
import { side, type App, type StartScreen } from './screen';

const TRYING = TRY.includes('show=moves'), ALL = Object.keys(WAY_NAMES) as Way[];
const ABOUT: Record<Way, string> = {
  today: 'As it is in the game now.',
  springs: 'Today’s swings, but every part of the body follows with a weight of its own.',
  poses: 'A few strong poses drawn by hand, with the feet, the head and the free hand taking part.',
  clips: 'Swings that an animator made for another figure, carried over to ours.',
};
/** Which way is up on the screen, as an angle on the ground. */
const UP_SCREEN = -Math.PI * 0.75;
/** How long they stand still between two rounds, in milliseconds. */
const RESTS = 750;

/** The whole page goes at this pace, so that slow motion is exactly what happens at full speed, clothes and sparks included. */
let pace = 1, real = 0, shown = 0;
if (TRYING) {
  const clock = performance.now.bind(performance);
  real = shown = clock();
  performance.now = () => { const now = clock(); shown += (now - real) * pace; real = now; return shown; };
}

/** Someone who only stands there and swings. Nobody else knows of them. */
class Dummy {
  readonly id: number;
  private move = 0;
  private next = 0;
  constructor(private readonly game: Game, private readonly fight: Fight, readonly way: Way, place: number, at: { x: number; z: number }, facing: number, now: number) {
    this.id = -1 - place;
    const body = { ...at, facing };
    const person: Person = { id: this.id, name: WAY_NAMES[way], look: 0, wears: null, samples: [{ ...body, tick: 0 }], shown: body, walking: false, pose: null, hand: null, holds: null, drawn: 0, flash: 0, aims: false, shield: null, off: null, well: 1 };
    game.people.set(this.id, person);
    ways.set(this.id, way);
    fight.receive({ armed: this.id, weapon: 'thorn_sword' }, now);
  }
  begin(at: number) { this.move = 0; this.next = at; }
  frame(now: number, dir: number, moves: readonly number[]) {
    this.game.people.get(this.id)!.samples[0]!.facing = dir;
    if (now < this.next) return;
    const move = moves[this.move % moves.length]!;
    this.fight.looks.set(this.id, dir);
    this.fight.swings.set(this.id, { weapon: 'thorn_sword', dir, move, at: this.next, checked: true, quick: 1 });
    this.next += WEAPONS.thorn_sword.moves[move]!.time;
    if (++this.move % moves.length === 0) this.next += RESTS;
  }
}

function page(app: App) {
  const small = matchMedia('(max-width: 740px)').matches;
  let dummies: Dummy[] = [], turn = 0, only: number | null = null;
  const box = document.createElement('div'); box.className = 'moves-try'; box.hidden = small;
  document.body.classList.add('trying-moves');
  const marks: (() => void)[] = [], mark = () => { for (const each of marks) each(); };
  const button = (text: string, act: () => void, on?: () => boolean) => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = text;
    b.addEventListener('click', () => { act(); mark(); b.blur(); });
    if (on) marks.push(() => b.setAttribute('aria-pressed', String(on())));
    return b;
  };
  const row = (title: string, ...buttons: HTMLElement[]) => { const all = document.createElement('div'), name = document.createElement('strong'), list = document.createElement('div'); name.textContent = title; list.className = 'picks'; list.append(...buttons); all.append(name, list); box.append(all); };
  const mine = () => ways.get(app.game.you) ?? 'today', about = document.createElement('p');
  marks.push(() => { about.textContent = ABOUT[mine()]; });
  const again = () => { const now = performance.now(); for (const dummy of dummies) dummy.begin(now + 200); };
  row('You swing like', ...ALL.map(way => button(WAY_NAMES[way], () => { ways.set(app.game.you, way); if (small) box.hidden = true; }, () => mine() === way)));
  box.append(about);
  row('Speed', ...([[1, 'Full'], [0.5, '½'], [0.2, '⅕']] as const).map(([to, text]) => button(text, () => { performance.now(); pace = to; }, () => pace === to)));
  row('They show', button('All three', () => { only = null; again(); }, () => only === null), ...[0, 1, 2].map(i => button(`${i + 1}`, () => { only = i; again(); }, () => only === i)), button('Turn them', () => { turn += Math.PI / 2; }));
  row('To hit', button('Three imps', () => { for (let i = 0; i < 3; i++) app.ask('testing', { foe: 'imp' }); }));
  if (small) side().append(button('Choose', () => { box.hidden = !box.hidden; }));
  side().append(box);
  mark();

  return {
    /** They stand in a row across the screen, and two above and two below you on a narrow one. */
    start() {
      const now = performance.now(), fight = fightOf(app.game), { x, z } = app.game.position, right = UP_SCREEN + Math.PI * 1.5;
      dummies = ALL.map((way, i) => {
        const across = small ? (i % 2 - 0.5) * 2.6 + 0.45 : (i - 1.5) * 2.7, up = small ? (i < 2 ? 2 : -2.6) : 3.4;
        return new Dummy(app.game, fight, way, i, { x: x + Math.sin(UP_SCREEN) * up + Math.sin(right) * across, z: z + Math.cos(UP_SCREEN) * up + Math.cos(right) * across }, 0, now);
      });
      again(); mark();
    },
    // At first they look a little to the side of you, where a swing shows best.
    frame(now: number) { for (const dummy of dummies) dummy.frame(now, UP_SCREEN + Math.PI - 0.5 + turn, only === null ? [0, 1, 2] : [only]); },
  };
}

export const movesTry: StartScreen = app => {
  const trying = TRYING ? page(app) : null;
  return trying ? { welcome: trying.start, frame: trying.frame } : {};
};
