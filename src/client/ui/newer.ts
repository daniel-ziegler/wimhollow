// The pages for trying things (/?test=…). One bar at the top has the one thing that is being tried, with its answers, or else the next one. At its end are how many are left, which opens the list (to-try.ts), and "Load the latest" as soon as something newer is online that shows here. An answer goes straight on to the next one. Nothing loads by itself, and everything that was set comes back.
// Everything has a place of its own: the bar at the top, the list where the left side stands otherwise, the sides (sides.ts), and the fight at the bottom. L hides all of it. What is being tried stands first in the list until it is answered, and the rest never changes its order.
import { TESTS_PATH, type OpenTest } from '../../rules/notes';
import { VERSION, fetchPage, reloadBehindPicture } from '../still';
import { labOf } from '../../rules/lab';
import { linkOf } from '../one-list';
import { syncMarks } from '../marks';
import { heardMore, onAnswered, onOpened, openEntry, without } from './answered';
import { IN_COMBAT, ON_WINDOW, REST } from '../address';
import { hasSetup, setupNow } from './setup';
import { hideSection, section, sidesOn as sides } from './sides';
import { fitsPhone, inList, inOrder, isFirst, listFor, ON_PHONE, showFor, type Kind } from '../phone-list';
import { FINE } from '../quiet';
import { ALSO, attempt, chosen, heard, isArrival, keepSaid, LIST, PAGE, pageOf, saidElsewhere, saidOf, showsHere, stateOf, unsay, waiting, type State, type ToTry } from './to-try';
import { keptHere } from './pane';
import { hands } from '../hands';
import './newer.css';
import { makeReady } from './next-ready';
import { whenOpened } from '../waiting';

/** So long after a merge into the normal game, the lab should have it too. */
const BEHIND_MS = 20 * 60_000;
const ASKS_MS = 15_000, SYNC_MS = 1500, TESTS_MS = 60_000, TICK_MS = 1000, TRYING = 'trying-now', BEFORE = 'tried-before', HIDES = 'KeyL', ABOUT = 'about-open', NEWS = 4, STEPS = 30, UNDO_MS = 6000, SETTLES_MS = 600;
const GOOD = 'Feels good', NOT_YET = 'Not yet', ALREADY = 'Already answered', HOST = 'Tobias';
const STATES: Record<State, string> = { new: 'Not tried', changed: 'Changed since your feedback', tried: 'Tried, no feedback yet', done: '' }, TESTS = { running: 'Early, still being tested', done: 'Tested' };
/** Whether this page has a list to go through. */
const sidesOn = () => REST !== null || sides();
const WHERE = { prototype: 'Already in the prototype', lab: 'Only in the lab so far' };
/** Here the list lies over the game, so it closes once something is chosen. */
const SMALL = matchMedia('(max-width: 740px), (max-height: 500px)');
interface Offered { id: string; name: string; round?: number }
interface Version { build: string; made: number; pull: { title: string } | null; fresh?: Offered[]; craft?: Offered[]; rest?: Offered[]; screens?: Offered[]; merged?: (typeof __MERGED__)[number][] }
/** The first two by name, and how many more. */
const some = (names: readonly string[]) => names.length > 2 ? `${names.slice(0, 2).map(n => `“${n}”`).join(', ')} and ${names.length - 2} more` : names.map(n => `“${n}”`).join(' and ');
interface Around {
  at(): { x: number; z: number }; name(): string;
  /** What somebody commented on and what this version may answer. */ answers(made: number): { title: string; entry: string }[]; /** An entry was answered, so a comment about it is too. */ settled(entry: string): void;
  /** Opens the box to write what is missing. */ work(test: OpenTest): void; /** Whether it arrived. */ answer(test: OpenTest, words: string): Promise<boolean>;
}
const doing = (f: ToTry) => { const fingers = hands.touch && ON_PHONE[f.id]; if (fingers) return fingers; const press = hands.touch ? 'Press the round button with your weapon' : 'Right click'; return f.line.replace(/(?<=[a-z,] )PRESS/g, press[0]!.toLowerCase() + press.slice(1)).replaceAll('PRESS', press).replace(/old left click/g, hands.touch ? 'old Swing' : 'old left click'); };
/** The single sounds are short and many, so they are counted apart, as on the project's status page. */
/** The number in the bar is what matters most. The rest is only counted once that is done. */
const howMany = (all: readonly { id: string }[]) => { const first = all.filter(isFirst), left = first.length ? first : all; if (!first.length && all.length) return `${all.length} more`; const sounds = left.filter(f => f.id.startsWith('sound-')).length, rest = left.length - sounds; return [rest && `${rest} left`, sounds && `${sounds} ${sounds === 1 ? 'sound' : 'sounds'}`].filter(Boolean).join(' + ') || 'All done'; };
const KINDS: readonly [Kind, string, string][] = [['mobile', 'Mobile', 'Only what can be tried with your fingers on a phone'], ['desktop', 'Desktop', 'Everything, also what needs a mouse and keys']];
const asTest = (f: ToTry): OpenTest => ({ id: f.id, title: f.name, line: '', checked: f.tests === 'done', who: '', changed: f.round });
const make = <K extends keyof HTMLElementTagNameMap>(tag: K, name = '', text = '') => { const e = document.createElement(tag); e.className = name; e.textContent = text; return e; };
/** What to do, at the top of the left side of the page for combat. */
const todo = make('div', 'todo');

export class Newer {
  private readonly box = make('section');
  private readonly bar = make('div', 'bar');
  private readonly button = make('button', 'latest', 'Load the latest');
  private readonly list = make('div', 'list');
  /** What the one in the bar is about, under it. It stays open from one entry to the next. */
  private readonly about = make('div', 'about'); private told = this.unfolds(); private tells = '';
  private readonly back = make('button', '', 'Show tools');
  /** What "Load the latest" brings. */
  private brings: string[] = [];
  /** What is new to try here once it is loaded, what else changed, and what the normal game has and the lab doesn't. */
  private toTry: string[] = []; private behind: string[] = [];
  /** When this version was made, small, at the end of the bar. */
  private readonly when = make('small', 'when');
  /** The one in the bar: what is being tried, or what comes next. */
  private now: ToTry | null = null;
  /** What was answered last, for a few seconds, with whether that went on to the next one. */
  private after: { f: ToTry; said: string; before: string; went: boolean } | null = null;
  private fades = 0; private went = -SETTLES_MS;
  /** Whether that one is being tried. */
  private trying = false;
  /** What was tried or answered before it, for "Back". */
  private before: string[] = keptHere.read<string[]>(BEFORE) ?? [];
  /** The entry that the page itself opened last. It says so again at every change. */
  private page = '';
  private open = false; private later = false; private done = false; private also = false;
  private version: Version | null = null;
  private asked = -ASKS_MS; private askedTests = -TESTS_MS;
  private go = false; private loading = false; private busy = false;
  private syncs = 0;

  constructor(private readonly around: Around) {
    const { box, bar, button, list, back } = this;
    box.id = 'newer'; button.hidden = list.hidden = true; bar.setAttribute('role', 'status'); list.setAttribute('aria-label', 'Everything to try'); this.about.id = 'newer-about';
    button.type = back.type = 'button'; button.addEventListener('click', () => { button.blur(); void this.load(); });
    back.id = 'show-tools'; back.append(make('kbd', '', 'L')); back.addEventListener('click', () => this.hide(false));
    bar.append(button); box.append(bar, list); document.body.append(box, back);
    // What stands below moves down as far as this grows (newer.css).
    const grows = new ResizeObserver(() => document.body.style.setProperty('--newer', `${bar.offsetHeight + (this.about.isConnected ? this.about.offsetHeight + 6 : 0)}px`)); grows.observe(bar); grows.observe(this.about);
    for (const type of ['pointerdown', 'wheel'] as const) box.addEventListener(type, e => e.stopPropagation());
    if (REST !== null) document.body.classList.add('trying-rest', ...(ON_WINDOW ? ['trying-screens'] : []));
    if (sidesOn()) {
      onAnswered(() => { this.show(); clearTimeout(this.syncs); this.syncs = window.setTimeout(() => void this.sync(), SYNC_MS); });
      this.page = openEntry()?.id ?? new URLSearchParams(location.search).get('about') ?? '';
      // What the page has set up goes first, also one that was answered already: the bar never names anything else. After a reload it is still the same one, also when its gear was changed.
      const again = (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type === 'reload' && sessionStorage.getItem(TRYING), id = REST ?? (openEntry()?.id || again || this.page), open = LIST.find(f => f.id === id);
      if (open) this.take(open);
      // So that loading it again, or passing the link on, comes back to this one.
      if (REST !== null) this.address(REST);
      onOpened(() => { const entry = openEntry(), f = entry && LIST.find(l => l.id === entry.id); if (f && f.id !== this.page) { this.page = f.id; this.take(f); if (REST !== null) this.address(f.id); } this.show(); });
      this.show();
      // The first blow folds the text, which would lie over the fight. The next one shows its own.
      // On the shorter lists the text lies over the open window, or over the fight, until somebody uses that.
      if (PAGE === 'screens' || PAGE === 'tonight' || ON_WINDOW) window.addEventListener('pointerdown', e => { if (this.told && e.target instanceof Element && (this.about.contains(e.target) || !e.target.closest('#newer'))) { this.told = false; this.show(); } }, true);
      if (IN_COMBAT || REST !== null) window.addEventListener('pointerdown', e => { if (this.told && e.target instanceof HTMLCanvasElement) { this.told = false; this.show(); } });
      window.addEventListener('keydown', e => { if (e.code === 'KeyE' && !e.repeat && REST !== null && this.told && this.now?.folds && !(e.target instanceof HTMLElement && e.target.matches('input, textarea, select, [contenteditable]'))) { this.told = false; this.show(); } });
      window.addEventListener('keydown', e => { if (e.code === HIDES && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && !(e.target instanceof HTMLElement && e.target.matches('input:not([type="range"], [type="checkbox"]), textarea, select, [contenteditable]'))) this.hide(!document.body.classList.contains('only-play')); });
    } else bar.hidden = true;
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.asked = this.askedTests = -TESTS_MS; });
    window.setInterval(() => this.tick(), TICK_MS);
    // While this page was made ready, somebody still used the one before it.
    whenOpened(() => { this.before = keptHere.read<string[]>(BEFORE) ?? []; this.told = this.unfolds(); if (this.trying && this.now) this.take(this.now); this.show(); });
  }
  /** For playing without any of it. */
  private hide(all: boolean) { this.back.blur(); document.body.classList.toggle('only-play', all); }
  /** Everything else in the bar is made again, also while somebody presses "Load the latest". A button that was taken out meanwhile gets no click, so that one stays where it is. */
  private lay(before: HTMLElement[], after: HTMLElement[] = []) { const { bar, button } = this; for (const e of [...bar.children]) if (e !== button) e.remove(); button.before(...before); button.after(...after); }
  /** Once, as the button appears. More versions while it stands there change nothing about it. */
  private shine() { this.box.classList.remove('shines'); void this.box.offsetWidth; this.box.classList.add('shines'); }

  private press(label: string, title: string, act: () => void, name = '') { const b = make('button', name, label); b.type = 'button'; b.title = title; b.setAttribute('aria-label', title); b.addEventListener('click', () => { b.blur(); act(); }); return b; }
  /** So that loading the page again comes back to this one. */
  private address(id: string) { const here = new URL(location.href); const f = LIST.find(l => l.id === id); if (!f) return;
    here.searchParams.delete('item'); for (const [key, value] of new URLSearchParams(linkOf(f).slice(2))) here.searchParams.set(key, value);
    history.replaceState(null, '', here); }
  private begin(f: ToTry) { chosen.id = ''; if (IN_COMBAT) this.told = keptHere.read<boolean>(ABOUT) ?? !SMALL.matches; if (SMALL.matches) this.open = false; this.take(f); this.page = f.id; this.went = performance.now(); if (without.loads?.has(f.id)) this.address(f.id); else if (!pageOf(f)) history.replaceState(null, '', linkOf(f)); attempt(f); this.show(); }
  private leaves(f: ToTry) { this.before = [...this.before.filter(id => id !== f.id), f.id].slice(-STEPS); keptHere.write(BEFORE, this.before); }
  /** The one before, also when it was answered, so that a wrong press can be put right. */
  private earlier() { return this.before.map(id => LIST.find(f => f.id === id)).findLast(f => f && f !== this.now); }
  private goBack() {
    const f = this.earlier();
    if (!f) return;
    this.before = this.before.slice(0, this.before.lastIndexOf(f.id)); keptHere.write(BEFORE, this.before);
    this.trying = false; this.begin(f);
  }
  private following(now: ToTry) { const left = waiting(), order = inOrder(LIST), at = order.indexOf(now); return left.find(f => f !== now && isArrival(f) && (isFirst(f) || !left.some(isFirst))) ?? left.find(f => order.indexOf(f) > at) ?? left.find(f => f !== now); }
  private take(f: ToTry) { if (this.trying && this.now && this.now !== f) this.leaves(this.now); this.now = f; this.trying = true; this.after = null; sessionStorage.setItem(TRYING, f.id); }
  /** Nothing is being tried any more, so the next one from the top is offered. */
  private next() { this.now = waiting()[0] ?? null; this.trying = false; sessionStorage.removeItem(TRYING); }
  private tries(f: ToTry) { return this.press('Try it', `Try “${f.name}”`, () => this.begin(f)); }
  private answers(f: ToTry) {
    return [
      this.press(GOOD, `“${f.name}” feels good`, () => { if (this.busy || this.settling()) return; this.busy = true; void this.around.answer(asTest(f), GOOD).then(arrived => { this.busy = false; if (arrived) this.answered(asTest(f), GOOD); }); }),
      this.press(NOT_YET, `Say what is missing in “${f.name}”`, () => { if (!this.settling()) this.around.work(asTest(f)); }),
      // For what was answered elsewhere, or needs no answer. Nothing is sent, and it only comes back when its round goes up.
      this.press(ALREADY, `Don’t ask about “${f.name}” any more`, () => { if (!this.settling()) this.answered(asTest(f), ALREADY); }, 'plain'),
    ];
  }
  /** The buttons stay where they are, so a double click would answer the next one too. */
  private settling() { return performance.now() - this.went < SETTLES_MS; }
  /** It arrived, so the next one comes, with all it needs. Says whether it did. */
  answered(test: OpenTest, said: string): boolean {
    const f = LIST.find(l => l.id === test.id);
    if (!f) return false;
    const before = saidOf(f);
    keepSaid(f, said); this.around.settled(f.id);
    // Something else in the list can be answered while this one is being tried.
    const went = !this.trying || this.now === f, next = went && this.following(f);
    if (next) this.begin(next); else if (went) this.next();
    this.leaves(f); this.after = { f, said, before, went }; this.show();
    clearTimeout(this.fades); this.fades = window.setTimeout(() => { this.after = null; this.show(); }, UNDO_MS);
    return !!next;
  }

  /** The title and the small button beside it, which open what it is about. */
  private title(name: HTMLElement, f: ToTry) {
    const told = this.told, act = () => { this.told = !told; keptHere.write(ABOUT, this.told); this.show(); this.bar.querySelector<HTMLElement>('.tells')?.focus({ preventScroll: true }); };
    const b = this.press('', told ? 'Close the description' : `What “${f.name}” is about`, act, 'more tells'); b.setAttribute('aria-expanded', String(told)); b.setAttribute('aria-controls', this.about.id); b.append(make('i'));
    const text = make('span', 'title', name.textContent ?? ''); text.addEventListener('click', act);
    name.replaceChildren(text, ' ', b);
  }
  /** Whether the left side of the page for combat says what to do. */
  private beside(f: ToTry) { return REST === null && sides() && todo.textContent === doing(f) && todo.checkVisibility(); }
  /** What to do, right in the open while the description is closed. A closed one wasn't noticed. */
  private says(f: ToTry) { const p = make('p', 'says'); p.append(make('b', '', 'Try this: '), doing(f));
    // The left side comes a moment after the bar, and then it is said there.
    if (REST === null && this.asksAgain !== f.id) { this.asksAgain = f.id; setTimeout(() => { if (this.now === f && this.beside(f)) this.show(); }, 2000); }
    return p;
  }
  /** Whether the whole text is open from the start. Not over a fight on the list for one morning, where its one line is enough. */
  private unfolds() { return keptHere.read<boolean>(ABOUT) ?? (REST !== null && !SMALL.matches && (PAGE !== 'tonight' || ON_WINDOW)); }
  private asksAgain = '';
  private tell(f: ToTry) {
    const { about } = this, said = saidOf(f), comment = heard.get(f.id), part = (title: string, ...all: string[]) => { const p = make('section'); p.append(make('h3', '', title), ...all.map(t => make('div', '', t))); return p; };
    const day = (at: number) => new Date(at).toLocaleString('en', { weekday: 'short', hour: 'numeric', minute: '2-digit' });
    about.replaceChildren(
      ...(f.line ? [part('Try this', doing(f))] : []),
      ...(f.about ? [part('What this is', f.about)] : []),
      ...(said && said !== ALREADY || comment ? [part('Your last feedback', ...(comment ? [`“${comment.text}”`] : [`“${said}”`]), ...(comment?.answer ? [`Claude: ${comment.answer}`] : []))] : []),
      ...(f.news.length ? [part('What changed', ...f.news.slice(0, NEWS).map(n => `${n.title} (${day(n.at)})`))] : []),
      make('small', '', [f.tests && TESTS[f.tests], f.by && f.by !== HOST && `By ${f.by}`, f.where && WHERE[f.where], 'N writes a note about it'].filter(Boolean).join(' · ')));
    if (this.tells !== f.id) { this.tells = f.id; about.scrollTop = 0; }
  }

  /** What was sent stays with Claude, so it hears that it no longer counts. */
  private undo() {
    const { after } = this;
    if (!after) return;
    this.after = null;
    this.unanswer(after.f, after.said, after.before);
    if (after.went) { this.trying = false; this.before = this.before.filter(id => id !== after.f.id); keptHere.write(BEFORE, this.before); this.begin(after.f); }
  }
  private unanswer(f: ToTry, said: string, before = '') {
    unsay(f, before); this.show();
    if (said && said !== ALREADY) void this.around.answer(asTest(f), `Took back: “${said}”`);
  }
  /** One line under the bar's buttons, in plain words. Nothing loads by itself. */
  private newly(): HTMLElement[] {
    const { brings, toTry } = this, line = make('p', 'newly');
    if (toTry.length) line.append(`New to try: ${some(toTry)}. Press “Load the latest” when it suits you.`);
    else if (brings.length) line.append(`Changed: ${some(brings)}. Press “Load the latest” when it suits you.`);
    const left = waiting(), others = listFor() === 'mobile' ? LIST.filter(f => !fitsPhone(f) && stateOf(f) !== 'done').length : 0, most = left.length && !left.some(isFirst) ? [make('p', 'newly', 'You’re done with what matters most. The rest is for when you have time.')] : [];
    return [...most, ...(left.length ? [] : [make('p', 'newly', others ? `You gave feedback on everything that can be tried on a phone. ${others} more wait under Desktop, for when you have a mouse and keys.` : 'You gave feedback on everything: fights, camps, gathering and windows. New things show up here by themselves.')]), ...(line.childNodes.length ? [line] : [])];
  }
  private tellWhen() {
    const made = new Date(__MADE__), today = made.toDateString() === new Date().toDateString(), { behind } = this;
    this.when.textContent = `Updated ${made.toLocaleString('en', { ...(!today && { weekday: 'short' }), hour: 'numeric', minute: '2-digit' })}${behind.length ? ` · ${behind.length} still to come` : ''}`;
    this.when.title = behind.length ? `In the normal game, but not here yet: ${behind.join(', ')}` : 'When this version was made';
    this.when.classList.toggle('behind', behind.length > 0);
  }
  private show() {
    // Other pages for trying only hear of what is newer.
    if (!sidesOn()) { this.button.title = this.brings.join('\n'); this.lay([make('p', '', `Ready: ${this.brings[0]}`)]); return; }
    const { list, after, button } = this, left = waiting(), now = this.now ??= left[0] ?? LIST[0] ?? null, open = this.open && !!now, trying = this.trying && !!now, done = !!now && stateOf(now) === 'done';
    list.hidden = !open; document.body.classList.toggle('to-try-open', open);
    if (!now) return;
    // The page that “Next” or an answer opens. A newer version is there instead, once it is known.
    const then = this.following(now); makeReady(then && !this.version ? pageOf(then) : null);
    const name = make('p', '', trying ? now.name : left.length ? `Next: ${now.name}` : 'You’re done, nothing waits for you'), buttons = make('div', 'buttons');
    name.title = [now.name, now.line].filter(Boolean).join(': ');
    if (trying || left.length) this.title(name, now);
    const saved = make('span', 'saved'); if (after) saved.append('Saved', this.press('Undo', `Take back “${after.said}” for “${after.f.name}”`, () => this.undo(), 'plain'));
    const back = this.press('Back', this.earlier() ? `Back to “${this.earlier()!.name}”` : 'Nothing was tried before this', () => this.goBack()), next = this.following(now); back.disabled = !this.earlier();
    if (trying) {
      const [good, notYet, already] = this.answers(now), said = saidOf(now), { link } = now;
      if (link) buttons.append(this.press(link.name, 'Opens in a tab of its own', () => window.open(link.to, '_blank', 'noopener')));
      buttons.append(good!, notYet!, back); if (next) buttons.append(this.press('Next', 'Try the next one, and come back to this later', () => this.begin(next)));
      if (!done) buttons.append(already!);
      else {
        if (said || !now.within) name.append(make('small', 'given', said === ALREADY ? said : said ? `You said: “${said}”` : now.quiet ? 'Nothing to answer' : 'Answered')); name.title += said && `\nYou said: “${said}”`;
        if (said === GOOD) { good!.setAttribute('aria-pressed', 'true'); good!.disabled = true; }
        if (!now.old) buttons.append(this.press('Undo', `Take back your answer for “${now.name}”`, () => this.unanswer(now, said), 'plain'));
      }
    }
    else { if (left.length) buttons.append(this.tries(now)); buttons.append(back); }
    const more = this.press(howMany(left), open ? 'Close the list' : `Show everything to try. ${left.filter(isFirst).length} matter most, and ${left.filter(f => !isFirst(f)).length} more can wait until you have time`, () => { this.open = !this.open; this.show(); }, 'more');
    more.setAttribute('aria-expanded', String(open)); more.append(make('i'));
    const switches = make('div', 'kinds'); switches.setAttribute('role', 'group'); switches.setAttribute('aria-label', 'What to show'); for (const [kind, label, title] of KINDS) { const b = this.press(label, title, () => this.shows(kind)); b.setAttribute('aria-pressed', String(listFor() === kind)); switches.append(b); }
    const hide = this.press('', 'Hide all of this and just play (L)', () => this.hide(true), 'plain hide'); hide.append(make('span', '', 'Hide'), make('kbd', '', 'L'));
    button.title = this.brings.join('\n'); this.tellWhen();
    // Beside the fight, where it stays: a notice goes as soon as something else is said.
    if (REST === null && sides()) { if (todo.textContent !== doing(now)) todo.textContent = doing(now); if (!todo.isConnected) section({ id: 'todo', name: 'Try this', side: 'left', element: todo }); hideSection('todo', !trying); }
    const told = this.told && (trying || left.length > 0), far = this.about.scrollTop;
    if (told) this.tell(now);
    this.lay([switches, name, ...(after ? [saved] : []), buttons], [more, hide, this.when, ...this.newly(), ...(told ? [this.about] : trying && now.line && !this.beside(now) ? [this.says(now)] : [])]); if (told) this.about.scrollTop = far;
    if (open) this.fill(left, trying ? now : null);
    // The bar, the description or the left side says what to do already.
    const notice = document.getElementById('notice'); if (trying && notice && [doing(now), now.line].some(t => t && notice.textContent?.startsWith(t))) notice.hidden = true;
  }
  /** The same list with the same answers, and only what can be tried there. What is being tried goes on if it is in both. */
  private shows(kind: Kind) {
    if (listFor() === kind) return;
    showFor(kind); this.open = true;
    if (this.now && !inList(this.now)) this.next();
    this.show();
  }
  private fill(left: readonly ToTry[], first: ToTry | null) {
    const { list, brings } = this, far = list.scrollTop, done = LIST.filter(f => f !== first && !left.includes(f) && (inList(f) || stateOf(f) === 'done')), elsewhere = LIST.filter(f => !inList(f) && f !== first && stateOf(f) !== 'done').length;
    const fold = this.press(`Everything else (${done.length})`, this.done ? 'Fold it' : 'What you answered, and what needs no answer right now', () => { this.done = !this.done; this.show(); }, 'fold more');
    fold.setAttribute('aria-expanded', String(this.done)); fold.append(make('i'));
    const others = this.press(`Also changed (${ALSO.length})`, 'What else came into the game. There is nothing to answer', () => { this.also = !this.also; this.show(); }, 'fold more');
    others.setAttribute('aria-expanded', String(this.also)); others.append(make('i'));
    const rows = [...(first ? [first] : []), ...left.filter(f => f !== first && isFirst(f))], more = left.filter(f => f !== first && !isFirst(f));
    const waits = this.press(`More, when you have time (${more.length})`, this.later ? 'Fold it' : 'These can wait', () => { this.later = !this.later; this.show(); }, 'fold more');
    waits.setAttribute('aria-expanded', String(this.later)); waits.append(make('i'));
    const fine = LIST.filter(f => FINE.includes(`${f.id} ${f.round}`) && !saidOf(f)).map(f => f.name);
    list.replaceChildren(make('small', 'brings', this.when.textContent ?? ''), ...(brings.length ? [make('small', 'brings', `“Load the latest” brings: ${brings.join(', ')}`)] : []), ...rows.map(f => this.row(f, f === first)), ...(more.length ? [waits] : []), ...(this.later ? more.map(f => this.row(f)) : []), ...(done.length ? [fold] : []), ...(this.done ? done.map(f => this.row(f)) : []), ...(ALSO.length ? [others] : []), ...(this.also ? ALSO.map(m => make('small', '', m.by && m.by !== HOST ? `${m.title}, by ${m.by}` : m.title)) : []));
    if (elsewhere) list.append(make('small', 'brings', `${elsewhere} more need a mouse and keys. They are under Desktop.`));
    if (fine.length) list.append(make('small', 'brings', `Small things that count as fine unless you say otherwise: ${fine.join(' · ')}`));
    list.scrollTop = far;
  }
  /** A press on it tries it. The bar has the answers for the one being tried, and the others show theirs under the mouse. */
  private row(f: ToTry, now = false) {
    const state = stateOf(f), row = make('article', now ? 'now' : state), said = saidOf(f), comment = heard.get(f.id);
    // Nearly everything here is made with Tobias, so only others are named.
    const facts = [now ? 'Trying it now' : state === 'done' ? (said === ALREADY ? said : said ? `“${said}”` : f.quiet ? 'Nothing to answer' : 'Feedback given') : isArrival(f) && state === 'new' ? 'New' : STATES[state], f.by !== HOST && f.by && `by ${f.by}`, now && f.tests && TESTS[f.tests]].filter(Boolean).join(' · ');
    const rest = [comment ? `You said: “${comment.text}”` : state === 'changed' && said ? `You said: “${said}”` : '', comment?.answer ? `Claude: ${comment.answer}` : '', doing(f), f.better ? `Better since: ${f.better}` : ''].filter(Boolean);
    const name = this.press('', `${now ? 'Set it up again' : 'Try it'}: ${f.name}`, () => this.begin(f), 'name'); if (rest.length) name.title = rest.join('\n');
    name.append(make('strong', '', f.name), make('small', 'state', facts), ...(now ? rest.map(t => make('small', '', t)) : []));
    row.append(name);
    if (!now && state !== 'done') { const quick = make('div', 'quick'); quick.append(...this.answers(f)); row.append(quick); }
    return row;
  }

  private tick() {
    const now = performance.now();
    if (document.hidden) return;
    if (now - this.asked > ASKS_MS) { this.asked = now; void this.ask(); }
    if (sidesOn() && now - this.askedTests > TESTS_MS) { this.askedTests = now; void this.askTests(); void this.askBehind(); }
  }
  /** What the normal game got a while ago and this lab still lacks, because joining it failed. Only where the lab is shown in the place of the prototype's own pages. */
  private async askBehind() {
    if (!labOf(location.hostname)) return;
    try {
      const [game, lab] = await Promise.all(['/version.json', VERSION].map(async v => await (await fetch(v, { cache: 'no-store' })).json() as Version)), has = new Set((lab!.merged ?? []).map(m => m.n));
      this.behind = has.size ? (game!.merged ?? []).filter(m => !has.has(m.n) && Date.now() - m.at > BEHIND_MS && m.at > Math.min(...lab!.merged!.map(l => l.at))).map(m => m.title) : [];
      this.tellWhen();
    } catch { /* the next time */ }
  }
  /** What the person answered on another device counts here too. */
  private async sync() { if (await syncMarks(this.around.name())) { heardMore(); this.moveOn(); } }
  /** Without the family code there is no answer, and nothing is missed but what was said elsewhere. */
  private async askTests() {
    await this.sync();
    try { const answer = await fetch(TESTS_PATH, { cache: 'no-store' }); if (answer.ok) saidElsewhere(await answer.json() as OpenTest[], this.around.name()); } catch { /* the next time */ }
    this.moveOn(); chosen.id = '';
  }
  /** The plain link chose one before it was known that somebody answered it elsewhere. */
  private moveOn() {
    const { now } = this, next = now && now.id === chosen.id && this.trying && stateOf(now) === 'done' && this.following(now);
    if (next) this.begin(next);
    if (this.now && !this.trying && stateOf(this.now) === 'done') this.now = null;
    this.show();
  }
  private async ask() {
    if (!hasSetup() && sides()) return;
    try {
      const version = await (await fetch(VERSION, { cache: 'no-store' })).json() as Version;
      if (!(version.made > __MADE__) || version.build === __BUILD__ || version.build === this.version?.build || this.loading) return;
      this.version = version;
      makeReady(null);
      const known = new Set(__MERGED__.map(m => m.n)), merged = (version.merged ?? []).filter(m => !known.has(m.n) && (known.size > 0 || m.at > __MADE__) && (!sidesOn() || showsHere(m)));
      const fresh = sidesOn() ? [...version.fresh ?? [], ...version.rest ?? [], ...version.craft ?? [], ...version.screens ?? []].filter(f => !LIST.some(l => l.id === f.id && l.round >= (f.round ?? 0))) : [];
      const what = [...this.around.answers(version.made).filter(a => !fresh.some(f => f.id === a.entry)).map(a => a.title), ...fresh.map(f => f.name), ...merged.filter(m => !m.brings.some(id => fresh.some(f => f.id === id))).map(m => m.title)];
      // Something that can't be noticed here only waits in the list. Without a history nobody can tell.
      if (!what.length && version.merged?.length) return;
      this.toTry = fresh.map(f => f.name);
      this.brings = what.length ? what : [version.pull?.title ?? 'small changes'];
      const first = this.button.hidden; this.button.hidden = this.bar.hidden = false; this.show(); if (first) this.shine();
    } catch { /* the next time */ }
  }
  /** The new page is fetched first, so that the old one never comes back. */
  private async load() {
    if (this.loading) return;
    this.loading = true; this.button.textContent = 'Loading…';
    let there = false;
    // The newest one there is by now, which may be newer than what the line says.
    for (let tries = 0; tries < 5 && !there; tries++) {
      if (tries) await new Promise(done => setTimeout(done, 1500));
      try { there = await fetchPage((await (await fetch(VERSION, { cache: 'no-store' })).json() as Version).build); } catch { /* tried again */ }
    }
    if (there) { this.go = true; if (document.hidden) this.leave(() => location.reload()); return; }
    this.loading = false; this.button.textContent = 'Not there yet. Try again';
  }
  private leave(reload: () => void) {
    const link = REST === null && setupNow()?.link;
    this.go = false;
    if (link) { const { x, z } = this.around.at(), to = new URL(link, location.origin); to.searchParams.set('at', `${x.toFixed(1)},${z.toFixed(1)}`); history.replaceState(null, '', `${to.pathname}${to.search}`); }
    reload();
  }
  /** Call right after drawing: the last picture stays until the new page draws its own. */
  drawn(canvas: HTMLCanvasElement, zoom: number) { if (this.go) this.leave(() => reloadBehindPicture(canvas, zoom)); }
}
