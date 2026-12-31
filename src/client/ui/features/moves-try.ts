// ?test=moves: walking, stopping and dashing beside today's (view/moves/gait.ts), and the same three sword swings in each way of moving (view/moves/ways.ts), side by side and as slow as you like, and you swing in the one you pick.
import { TRY } from '../../address';
import { fightOf, type Fight } from '../../fight';
import type { Game, Person } from '../../game';
import { WEAPONS } from '../../../rules/features/combat';
import { Gait, GAITS, gaits } from '../../view/moves/gait';
import { WHIP } from '../../view/moves/whip';
import { LATER } from '../../view/features/dash';
import { DASH, STEP_MS, WALK_SPEED } from '../../../rules/config';
import { ways, WAY_NAMES, type Way } from '../../view/moves/ways';
import './moves-try.css';
import { side, type App, type StartScreen } from './screen';
import { captions } from '../../view/people';

const TRYING = TRY.includes('show=moves'), ALL = Object.keys(WAY_NAMES) as Way[];
const ABOUT: Record<Way, string> = {
  today: 'As it is in the game now.',
  springs: 'Today’s swings, but every part of the body follows with a weight of its own.',
  poses: 'A few strong poses drawn by hand, with the feet, the head and the free hand taking part.',
  clips: 'Swings that an animator made for another figure, carried over to ours.',
};
/** Which way is up on the screen, as an angle on the ground. */
const UP_SCREEN = -Math.PI * 0.75, RIGHT = UP_SCREEN + Math.PI * 1.5;
/** How long they stand still between two rounds, in milliseconds. */
const RESTS = 750;

/** The whole page goes at this pace, so that slow motion is exactly what happens at full speed, clothes and sparks included. */
let pace = 1, real = 0, shown = 0;
if (TRYING) {
  const clock = performance.now.bind(performance);
  real = shown = clock();
  performance.now = () => { const now = clock(); shown += (now - real) * pace; real = now; return shown; };
}

/** Puts someone into this page only. Nobody else knows of them. */
function guest(game: Game, id: number, name: string, body: { x: number; z: number; facing: number }): Person {
  const person: Person = { id, name, look: 0, wears: null, samples: [{ ...body, tick: 0 }], shown: body, walking: false, pose: null, hand: null, holds: null, drawn: 0, flash: 0, aims: false, shield: null, off: null, quiver: null, well: 1 };
  game.people.set(id, person);
  return person;
}

const DASH_FAR = DASH.steps.reduce<number>((sum, step) => sum + step, 0), DASH_MS = DASH.steps.length * STEP_MS, ACROSS = 4.4;
/** What a walker does, over and over: how long, how far, and which way across the screen. */
const ROUND = [
  { ms: ACROSS / WALK_SPEED * 1000, far: ACROSS, way: 1, dash: false }, { ms: 850, far: 0, way: 1, dash: false },
  { ms: DASH_MS, far: DASH_FAR, way: -1, dash: true }, { ms: 850, far: 0, way: -1, dash: false },
  { ms: (ACROSS - DASH_FAR) / WALK_SPEED * 1000, far: ACROSS - DASH_FAR, way: -1, dash: false }, { ms: 850, far: 0, way: -1, dash: false },
] as const, ROUND_MS = ROUND.reduce((sum, part) => sum + part.ms, 0);
/** Walks to and fro across the screen, stops, and dashes. */
class Walker {
  readonly id: number;
  private from = 0;
  private told = -1;
  private readonly person: Person;
  constructor(game: Game, private readonly fight: Fight, name: string, place: number, private readonly at: { x: number; z: number }) {
    this.id = -11 - place;
    this.person = guest(game, this.id, name, { ...at, facing: 0 });
    if (place) gaits.set(this.id, new Gait());
  }
  begin(at: number) { this.from = at; this.told = -1; }
  frame(now: number) {
    const past = Math.max(0, now - this.from), round = Math.floor(past / ROUND_MS), { person } = this;
    let ms = past - round * ROUND_MS, along = -ACROSS / 2, i = 0;
    while (ms >= ROUND[i]!.ms && i < ROUND.length - 1) { ms -= ROUND[i]!.ms; along += ROUND[i]!.far * ROUND[i]!.way; i++; }
    const part = ROUND[i]!, next = ROUND[(i + 1) % ROUND.length]!;
    // The drawing of a dash begins a moment after the news of it, as with any friend.
    if (next.dash && part.ms - ms <= LATER && this.told !== round) { this.told = round; this.fight.dashed(this.id, now); }
    if (part.dash) { let left = ms / STEP_MS; for (const step of DASH.steps) { along += step * Math.min(1, Math.max(0, left)) * part.way; left--; } } else along += part.far * (ms / part.ms) * part.way;
    // They turn just before they set off the other way.
    const way = part.ms - ms < 160 ? next.way : part.way, to = RIGHT + (way < 0 ? Math.PI : 0), was = person.shown.facing;
    person.shown = { x: this.at.x + Math.sin(RIGHT) * along, z: this.at.z + Math.cos(RIGHT) * along, facing: was + Math.atan2(Math.sin(to - was), Math.cos(to - was)) * 0.25 };
    person.samples[0] = { ...person.shown, tick: 0 };
    person.walking = part.far > 0;
  }
}

/** Someone who only stands there and swings. */
class Dummy {
  readonly id: number;
  private move = 0;
  private next = 0;
  constructor(private readonly game: Game, private readonly fight: Fight, readonly way: Way, place: number, at: { x: number; z: number }, facing: number, now: number) {
    this.id = -1 - place;
    guest(game, this.id, WAY_NAMES[way], { ...at, facing });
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
  let dummies: Dummy[] = [], walkers: Walker[] = [], turn = 0, only: number | null = null, walks = true;
  const box = document.createElement('div'); box.className = 'moves-try'; box.hidden = small;
  document.body.classList.add('trying-moves'); captions.on = true;
  // "Today" here is the way from before, and whoever shows the new walk gets it by themselves.
  GAITS.on = false; WHIP.on = false;
  const marks: (() => void)[] = [], mark = () => { for (const each of marks) each(); };
  const button = (text: string, act: () => void, on?: () => boolean) => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = text;
    b.addEventListener('click', () => { act(); mark(); b.blur(); });
    if (on) marks.push(() => b.setAttribute('aria-pressed', String(on())));
    return b;
  };
  const row = (title: string, ...buttons: HTMLElement[]) => { const all = document.createElement('div'), name = document.createElement('strong'), list = document.createElement('div'); name.textContent = title; list.className = 'picks'; list.append(...buttons); all.append(name, list); box.append(all); return all; };
  const mine = () => ways.get(app.game.you) ?? 'today', about = document.createElement('p');
  marks.push(() => { about.textContent = ABOUT[mine()]; });
  const again = () => { const now = performance.now(); for (const each of [...dummies, ...walkers]) each.begin(now + 200); };
  const { game } = app, swinging: HTMLElement[] = [], walking: HTMLElement[] = [];
  row('Try', button('Walking and dash', () => { walks = true; start(); }, () => walks), button('Sword', () => { walks = false; start(); }, () => !walks));
  walking.push(row('You walk', button('Like today', () => { gaits.delete(game.you); }, () => !gaits.has(game.you)), button('The new way', () => { gaits.set(game.you, new Gait()); }, () => gaits.has(game.you))));
  marks.push(() => { for (const each of swinging) each.hidden = walks; for (const each of walking) each.hidden = !walks; });
  swinging.push(row('You swing like', ...ALL.map(way => button(WAY_NAMES[way], () => { ways.set(app.game.you, way); if (small) box.hidden = true; }, () => mine() === way))), about);
  box.append(about);
  row('Speed', ...([[1, 'Full'], [0.5, '½'], [0.2, '⅕']] as const).map(([to, text]) => button(text, () => { performance.now(); pace = to; }, () => pace === to)));
  swinging.push(row('They show', button('All three', () => { only = null; again(); }, () => only === null), ...[0, 1, 2].map(i => button(`${i + 1}`, () => { only = i; again(); }, () => only === i)), button('Turn them', () => { turn += Math.PI / 2; })));
  swinging.push(row('To hit', button('Three imps', () => { for (let i = 0; i < 3; i++) app.ask('testing', { foe: 'imp' }); })));
  if (small) side().append(button('Choose', () => { box.hidden = !box.hidden; }));
  side().append(box);
  let here = { x: 0, z: 0 };
  /** Up and across the screen from where you began. */
  const spot = (up: number, across: number) => ({ x: here.x + Math.sin(UP_SCREEN) * up + Math.sin(RIGHT) * across, z: here.z + Math.cos(UP_SCREEN) * up + Math.cos(RIGHT) * across });
  function start() {
    for (const { id } of [...dummies, ...walkers]) { game.people.delete(id); ways.delete(id); gaits.delete(id); }
    const now = performance.now(), fight = fightOf(game);
    walkers = walks ? ['Today', 'New'].map((name, i) => new Walker(game, fight, name, i, spot(small ? [2.3, -2.6][i]! : [5.8, 2.7][i]!, small ? 0.4 : 0))) : [];
    // They stand in a row across the screen, and two above and two below you on a narrow one.
    dummies = walks ? [] : ALL.map((way, i) => new Dummy(game, fight, way, i, small ? spot(i < 2 ? 2 : -2.6, (i % 2 - 0.5) * 2.6 + 0.45) : spot(3.4, (i - 1.5) * 2.7), 0, now));
    again(); mark();
  }

  return {
    start() { here = { ...game.position }; start(); },
    // Those with a sword look a little to the side of you at first, where a swing shows best.
    frame(now: number) { for (const dummy of dummies) dummy.frame(now, UP_SCREEN + Math.PI - 0.5 + turn, only === null ? [0, 1, 2] : [only]); for (const walker of walkers) walker.frame(now); },
  };
}

export const movesTry: StartScreen = app => {
  const trying = TRYING ? page(app) : null;
  return trying ? { welcome: trying.start, frame: trying.frame } : {};
};
