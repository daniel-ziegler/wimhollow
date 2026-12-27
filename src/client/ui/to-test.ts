// The small panel at the left that says what there is to try and whether it is still being checked, with buttons that answer Claude (docs/notes.md).
// It shows one thing at a time, and only to whoever it is for. What somebody answered comes back once Claude has changed it.
import { TESTS_PATH, type OpenTest } from '../../rules/notes';
import { doneTests, keepAnswered, onOpened, openEntry } from './answered';
import { kept } from './pane';
import { sidesOn } from './sides';

const ASKS_MS = 60_000, SMALL = 'tests-small';
const GOOD = 'Feels good', WORK = 'Needs work', FINISH = 'Finish the checks, I’ll come back';
interface Answers { work(test: OpenTest): void; /** Whether it arrived. */ answer(test: OpenTest, words: string): Promise<boolean> }

export class ToTestPanel {
  private readonly panel = document.createElement('section');
  private readonly title = document.createElement('strong');
  private readonly fold = document.createElement('button');
  private readonly state = document.createElement('p');
  private readonly line = document.createElement('p');
  private readonly finish: HTMLButtonElement;
  private all: OpenTest[] = [];
  private test: OpenTest | null = null;
  private busy = false;
  private small = kept.read<boolean>(SMALL) ?? matchMedia('(max-width: 480px), (max-height: 480px)').matches;

  constructor(into: HTMLElement, private readonly name: () => string, private readonly o: Answers) {
    const { panel, title, fold, state, line } = this, head = document.createElement('header'), answers = document.createElement('div');
    const press = (label: string, act: (test: OpenTest) => void) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.addEventListener('click', () => { b.blur(); if (this.test && !this.busy) act(this.test); }); return b; };
    this.finish = press(FINISH, test => void this.answer(test, FINISH));
    panel.id = 'to-test'; panel.hidden = true; panel.setAttribute('aria-label', 'Something to try');
    fold.type = 'button'; fold.addEventListener('click', () => { fold.blur(); this.small = !this.small; kept.write(SMALL, this.small); this.show(); });
    answers.className = 'answers';
    answers.append(press(GOOD, test => void this.answer(test, GOOD)), press(WORK, test => this.o.work(test)), this.finish);
    head.append(title, fold); panel.append(head, state, line, answers); into.append(panel);
    onOpened(() => this.show()); this.show();
    window.setInterval(() => { if (!document.hidden) void this.ask(); }, ASKS_MS);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) void this.ask(); });
    void this.ask();
  }

  private async ask() {
    try { const answer = await fetch(TESTS_PATH, { cache: 'no-store' }); if (answer.ok) { this.all = await answer.json() as OpenTest[]; this.show(); } } catch { /* the next time */ }
  }
  private show() {
    const done = doneTests(), entry = openEntry(), me = this.name().toLowerCase(), address = new URLSearchParams(location.search), asked = address.get('about') || address.get('test');
    // A link that opens one thing asks about that one only. The combat page has a list of its own.
    const open = sidesOn() ? [] : this.all.filter(t => (asked ? t.id === asked : address.has('test') ? false : !t.who || t.who.toLowerCase() === me) && !done.includes(mark(t)));
    // What the page itself has open goes first.
    if (entry) open.unshift(...[{ id: entry.id, title: entry.says, line: '', checked: false, who: '', changed: 0 }].filter(t => !done.includes(mark(t))));
    this.test = open[0] ?? null;
    this.panel.hidden = !this.test;
    if (!this.test) return;
    const { title, line, checked } = this.test;
    this.line.textContent = line;
    this.state.textContent = checked ? 'Checked' : 'Still being checked. Play it for feel.';
    const own = this.test.id === entry?.id && !this.test.changed;
    this.title.textContent = own ? `${title}: how does it feel?` : `Try: ${title}`;
    this.state.hidden = own; this.line.hidden = !line;
    this.state.className = checked ? 'state' : 'state busy'; this.finish.hidden = checked || own;
    this.panel.classList.toggle('small', this.small);
    this.fold.textContent = this.small ? '+' : '−'; this.fold.setAttribute('aria-label', this.small ? 'Show more' : 'Show less');
  }
  private async answer(test: OpenTest, words: string) {
    this.busy = true;
    const arrived = await this.o.answer(test, words);
    this.busy = false;
    if (arrived) this.answered(test);
  }
  /** Not shown again until it changes. */
  answered(test: OpenTest) { keepAnswered(mark(test)); this.show(); }
}
const mark = (test: OpenTest) => `${test.id} ${test.changed}`;
