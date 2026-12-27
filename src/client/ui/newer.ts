// The pages for trying things (/?test=…). As soon as something newer is online that shows here, a line at the top says what, with the one button that loads it: "Load the latest". Nothing loads by itself, and everything that was set comes back.
// On ?test=feel and ?test=craft the top left has what there is to try (to-try.ts): the open one or the next one, and a list with what still waits for an answer first. After an answer it offers the next. It asks no server that needs the family code, except for what was said elsewhere.
import { TESTS_PATH, type OpenTest } from '../../rules/notes';
import { fetchPage, reloadBehindPicture } from '../still';
import { onAnswered, onOpened, openEntry } from './answered';
import { setupNow } from './setup';
import { sidesOn } from './sides';
import { attempt, CRAFT, heard, keepSaid, LIST, saidElsewhere, saidOf, showsHere, stateOf, unsay, waiting, type State, type ToTry } from './to-try';
import './newer.css';

const ASKS_MS = 15_000, TESTS_MS = 60_000, TICK_MS = 1000, SAYS_MS = 15_000, CAME = 'came-with', NAMES = 2;
const GOOD = 'Feels good', NOT_YET = 'Not yet', ALREADY = 'Already answered', HOST = 'Tobias';
const STATES: Record<State, string> = { new: 'Not tried', changed: 'Changed since your feedback', tried: 'Tried, no feedback yet', done: '' }, TESTS = { running: 'Early, still being tested', done: 'Tested' };
interface Offered { id: string; name: string; round?: number }
interface Version { build: string; made: number; pull: { title: string } | null; fresh?: Offered[]; craft?: Offered[]; merged?: (typeof __MERGED__)[number][] }
interface Around {
  at(): { x: number; z: number }; name(): string;
  /** What somebody commented on and what this version may answer. */ answers(made: number): { title: string; entry: string }[]; /** An entry was answered, so a comment about it is too. */ settled(entry: string): void;
  /** Opens the box to write what is missing. */ work(test: OpenTest): void; /** Whether it arrived. */ answer(test: OpenTest, words: string): Promise<boolean>;
}
const asTest = (f: ToTry): OpenTest => ({ id: f.id, title: f.name, line: '', checked: f.tests === 'done', who: '', changed: f.round });
const make = <K extends keyof HTMLElementTagNameMap>(tag: K, name = '', text = '') => { const e = document.createElement(tag); e.className = name; e.textContent = text; return e; };

export class Newer {
  private readonly box = make('section');
  private readonly line = make('div', 'line');
  private readonly text = make('p');
  private readonly button = make('button', 'latest', 'Load the latest');
  private readonly asks = make('div', 'line asks');
  private readonly news = make('div', 'line news');
  private readonly list = make('div', 'list');
  /** The one on the top line: what is being tried, or what comes next. */
  private now: ToTry | null = null;
  /** What was answered last, until the next one is begun or waved away. */
  private after: { f: ToTry; said: string; before: string } | null = null;
  /** Whose line in the list is unfolded. */
  private more = '';
  private open = false; private done = false;
  /** How much longer it says what came with this version. */
  private says = 0;
  private version: Version | null = null;
  private asked = -ASKS_MS; private askedTests = -TESTS_MS;
  private go = false; private loading = false; private busy = false;

  constructor(private readonly around: Around) {
    const { box, line, text, button, news, list, asks } = this;
    box.id = 'newer'; line.hidden = asks.hidden = news.hidden = list.hidden = true; line.setAttribute('role', 'status'); asks.setAttribute('role', 'status');
    button.type = 'button'; button.addEventListener('click', () => { button.blur(); void this.load(); });
    line.append(text, button); box.append(line, asks, news, list); document.body.append(box);
    for (const type of ['pointerdown', 'wheel'] as const) box.addEventListener(type, e => e.stopPropagation());
    const came = sessionStorage.getItem(CAME); sessionStorage.removeItem(CAME);
    if (came) { text.textContent = `Updated. ${came}`; text.title = text.textContent; this.says = SAYS_MS; button.hidden = true; line.hidden = false; this.shine(); }
    if (sidesOn()) {
      onAnswered(() => this.show());
      const chosen = openEntry()?.id ?? new URLSearchParams(location.search).get('about');
      this.now = LIST.find(f => f.id === chosen && stateOf(f) !== 'done') ?? null;
      onOpened(() => { const entry = openEntry(), f = entry && LIST.find(l => l.id === entry.id); if (f && f !== this.now) { this.now = f; this.after = null; } this.show(); });
      this.show();
    }
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.asked = this.askedTests = -TESTS_MS; });
    window.setInterval(() => this.tick(), TICK_MS);
  }
  private shine() { this.box.classList.remove('shines'); void this.box.offsetWidth; this.box.classList.add('shines'); }

  private press(label: string, title: string, act: () => void, name = '') { const b = make('button', name, label); b.type = 'button'; b.title = title; b.setAttribute('aria-label', title); b.addEventListener('click', () => { b.blur(); act(); }); return b; }
  private begin(f: ToTry) { this.open = false; this.after = null; this.now = f; attempt(f); this.show(); }
  private tries(f: ToTry) { return this.press('Try it', `Try “${f.name}”`, () => this.begin(f)); }
  private answers(f: ToTry) {
    return [
      this.press(GOOD, `“${f.name}” feels good`, () => { if (this.busy) return; this.busy = true; void this.around.answer(asTest(f), GOOD).then(arrived => { this.busy = false; if (arrived) this.answered(asTest(f), GOOD); }); }),
      this.press(NOT_YET, `Say what is missing in “${f.name}”`, () => this.around.work(asTest(f))),
      // For what was answered elsewhere, or needs no answer. Nothing is sent, and it only comes back when its round goes up.
      this.press(ALREADY, `Don’t ask about “${f.name}” any more`, () => this.answered(asTest(f), ALREADY), 'plain'),
    ];
  }
  /** It arrived, so the next one comes. */
  answered(test: OpenTest, said: string) {
    const f = LIST.find(l => l.id === test.id);
    if (!f) return;
    const before = saidOf(f);
    keepSaid(f, said); this.around.settled(f.id);
    this.after = { f, said, before }; this.now = waiting()[0] ?? f; this.show(); this.shine();
  }

  /** What was sent stays with Claude, so it hears that it no longer counts. */
  private undo() {
    const { after } = this;
    if (!after) return;
    unsay(after.f, after.before); this.after = null; this.now = after.f; this.show();
    if (after.said !== ALREADY) void this.around.answer(asTest(after.f), `Took back: “${after.said}”`);
  }
  private undoes() { const { f, said } = this.after!; return this.press('Undo', `Take back “${said}” for “${f.name}”`, () => this.undo(), 'plain'); }

  private show() {
    const { news, list, asks } = this, left = waiting(), now = this.now ??= left[0] ?? LIST[0] ?? null;
    news.hidden = !now; list.hidden = !this.open;
    if (!now) return;
    const state = stateOf(now), name = make('p', '', now.name), more = this.press(left.length ? `${left.length} left` : 'All done', this.open ? 'Close the list' : `Show everything to try. ${left.length} still wait for your feedback`, () => { this.open = !this.open; this.show(); }, 'more');
    name.title = [now.name, now.line].filter(Boolean).join(': '); more.setAttribute('aria-expanded', String(this.open)); more.append(make('i'));
    news.replaceChildren(name, this.tries(now), more);
    asks.hidden = this.after ? this.open : state !== 'tried';
    if (this.after) asks.replaceChildren(make('p', '', left.length ? `Next: ${now.name}` : 'That was the last one.'), ...(left.length ? [this.tries(now)] : []), this.undoes(), this.press('×', 'Later', () => { this.after = null; this.show(); }, 'later'));
    else { const how = make('p', 'how'); how.append(make('span', '', `${now.name}: `), 'how does it feel?'); asks.replaceChildren(how, ...this.answers(now)); }
    if (this.open) this.fill(left);
  }
  private fill(left: readonly ToTry[]) {
    const { list } = this, far = list.scrollTop, done = LIST.filter(f => !left.includes(f)), head = make('div', 'head');
    head.append(make('strong', '', left.length ? `${left.length} left to give feedback on` : 'You gave feedback on everything'), ...(this.version ? [this.press('Load the latest', 'Load the newest version', () => void this.load(), 'latest')] : [make('small', '', 'This is the latest')]));
    const fold = this.press(`Feedback given (${done.length})`, this.done ? 'Fold what is done' : 'Show what is done', () => { this.done = !this.done; this.show(); }, 'fold more');
    fold.setAttribute('aria-expanded', String(this.done)); fold.append(make('i'));
    const last = make('div', 'last'); if (this.after) last.append(make('p', '', `${this.after.f.name}: ${this.after.said}`), this.undoes());
    list.replaceChildren(head, ...(this.after ? [last] : []), ...left.map(f => this.row(f)), ...(done.length ? [fold] : []), ...(this.done ? done.map(f => this.row(f)) : []));
    list.scrollTop = far;
  }
  private row(f: ToTry) {
    const state = stateOf(f), row = make('article', state), what = make('div', 'what'), buttons = make('div', 'buttons'), said = saidOf(f), unfolded = this.more === f.id;
    // Nearly everything here is made with Tobias, so only others are named.
    const facts = [state === 'done' ? (said === ALREADY ? said : said ? `“${said}”` : 'Feedback given') : STATES[state], f.by !== HOST && f.by && `by ${f.by}`, f.tests && TESTS[f.tests]].filter(Boolean).join(' · ');
    const comment = heard.get(f.id), rest = [comment ? `You said: “${comment.text}”` : state === 'changed' && said ? `You said: “${said}”` : '', comment?.answer ? `Claude: ${comment.answer}` : '', f.line.replaceAll('PRESS', matchMedia('(pointer: coarse)').matches ? 'Press the round off-hand button' : 'Right click'), f.better ? `Better since: ${f.better}` : ''].filter(Boolean);
    const name = this.press(f.name, unfolded ? 'Show less' : 'Show more', () => { this.more = unfolded ? '' : f.id; this.show(); }, 'name');
    name.setAttribute('aria-expanded', String(unfolded)); name.append(make('i'));
    what.append(name, make('small', 'state', facts), ...(unfolded ? rest.map(t => make('small', '', t)) : []));
    buttons.append(...(f.sets ? [this.tries(f)] : []), ...(state === 'done' ? [] : this.answers(f)));
    row.append(what, buttons);
    return row;
  }

  private tick() {
    const now = performance.now();
    if (this.says && !document.hidden && (this.says -= TICK_MS) <= 0) { this.says = 0; if (this.button.hidden) this.line.hidden = true; }
    if (document.hidden) return;
    if (now - this.asked > ASKS_MS) { this.asked = now; void this.ask(); }
    if (sidesOn() && now - this.askedTests > TESTS_MS) { this.askedTests = now; void this.askTests(); }
  }
  /** Without the family code there is no answer, and nothing is missed but what was said elsewhere. */
  private async askTests() {
    try { const answer = await fetch(TESTS_PATH, { cache: 'no-store' }); if (answer.ok) { saidElsewhere(await answer.json() as OpenTest[], this.around.name()); if (this.now && stateOf(this.now) === 'done' && !openEntry()) this.now = null; this.show(); } } catch { /* the next time */ }
  }
  private async ask() {
    if (!setupNow() && sidesOn()) return;
    try {
      const version = await (await fetch('/version.json', { cache: 'no-store' })).json() as Version;
      if (!(version.made > __MADE__) || version.build === __BUILD__ || version.build === this.version?.build || this.loading) return;
      this.version = version; if (this.open) this.show();
      const known = new Set(__MERGED__.map(m => m.n)), merged = (version.merged ?? []).filter(m => !known.has(m.n) && (known.size > 0 || m.at > __MADE__) && (!sidesOn() || showsHere(m)));
      const fresh = sidesOn() ? ((CRAFT ? version.craft : version.fresh) ?? []).filter(f => !LIST.some(l => l.id === f.id && l.round >= (f.round ?? 0))) : [];
      const what = [...this.around.answers(version.made).filter(a => !fresh.some(f => f.id === a.entry)).map(a => a.title), ...fresh.map(f => f.name), ...merged.filter(m => !m.brings.some(id => fresh.some(f => f.id === id))).map(m => m.title)];
      // Something that can't be noticed here only waits in the list. Without a history nobody can tell.
      if (!what.length && version.merged?.length) return;
      this.text.textContent = what.length ? `Ready: ${what.slice(0, NAMES).join(', ')}${what.length > NAMES ? ` and ${what.length - NAMES} more` : ''}` : `Ready: ${version.pull?.title ?? 'small changes'}`;
      this.text.title = what.join('\n');
      this.says = 0; this.line.hidden = this.button.hidden = false; this.shine();
    } catch { /* the next time */ }
  }
  /** The new page is fetched first, so that the old one never comes back. */
  private async load() {
    if (this.loading) return;
    this.loading = true; this.button.textContent = 'Loading…'; this.line.hidden = this.button.hidden = false;
    let there = false;
    // The newest one there is by now, which may be newer than what the line says.
    for (let tries = 0; tries < 5 && !there; tries++) {
      if (tries) await new Promise(done => setTimeout(done, 1500));
      try { there = await fetchPage((await (await fetch('/version.json', { cache: 'no-store' })).json() as Version).build); } catch { /* tried again */ }
    }
    if (there) { sessionStorage.setItem(CAME, this.text.textContent!.replace(/^Ready: /, 'It has: ')); this.go = true; if (document.hidden) this.leave(() => location.reload()); return; }
    this.loading = false; this.button.textContent = 'Not there yet. Try again';
  }
  private leave(reload: () => void) {
    const link = setupNow()?.link;
    this.go = false;
    if (link) { const { x, z } = this.around.at(), to = new URL(link, location.origin); to.searchParams.set('at', `${x.toFixed(1)},${z.toFixed(1)}`); history.replaceState(null, '', `${to.pathname}${to.search}`); }
    reload();
  }
  /** Call right after drawing: the last picture stays until the new page draws its own. */
  drawn(canvas: HTMLCanvasElement, zoom: number) { if (this.go) this.leave(() => reloadBehindPicture(canvas, zoom)); }
}
