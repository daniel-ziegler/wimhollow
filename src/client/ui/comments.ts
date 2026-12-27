// The list at the left with what became of your comments (docs/notes.md): sent, seen, being worked on, ready to test.
// Once a change is online, one click loads it in the same spot with the same gear, and then asks about exactly that comment.
import { ANSWERS_PATH, isMine, MINE, type Followed, type MyNotes, type NoteState } from '../../rules/notes';
import { query, TEST } from '../address';
import { fetchPage, reloadAndReturn } from '../still';
import { kept } from './pane';
import { heard, LIST, stateOf } from './to-try';
import { openSection, sidesOn } from './sides';

const TICK_MS = 5000, OFTEN_MS = 20_000, SELDOM_MS = 60_000, STAYS_MS = 4 * 24 * 3600_000, REMEMBERS = 60;
const SECRET = 'notes-mine', DONE = 'notes-done', BACK = 'notes-back', TOLD = 'notes-told', SMALL = 'notes-small', TRIES = 'trying-note';
const SAYS: Record<NoteState, string> = { sent: 'Sent', seen: 'Seen by Claude', working: 'Being worked on', ready: 'Ready to test', answered: 'Answered' };

const SMALL_SCREEN = matchMedia('(max-width: 740px), (max-height: 500px)');
let secret = '';
/** This browser's own secret, which shows what became of its comments and nobody else's. */
export function mine(): string {
  const had = secret || kept.read<string>(SECRET);
  if (isMine(had)) return (secret = had);
  secret = [...crypto.getRandomValues(new Uint8Array(16))].map(n => n.toString(16).padStart(2, '0')).join('');
  kept.write(SECRET, secret);
  return secret;
}
/** What this page tries, for Claude to know that somebody is waiting. */
const TRYING = TEST === null ? '' : TEST || query.get('about') || 'something';

interface Answers { say(text: string): void; /** Whether it arrived. */ good(note: Followed): Promise<boolean>; work(note: Followed): void }

export class Comments {
  private readonly box = document.createElement('section');
  private readonly title = document.createElement('strong');
  private readonly fold = document.createElement('button');
  private readonly looked = document.createElement('p');
  private readonly list = document.createElement('div');
  private all: Followed[] = [];
  private lookedAt = 0;
  private asked = 0;
  private drawn = '';
  private busy = false;
  private small = kept.read<boolean>(SMALL) ?? matchMedia('(max-width: 480px), (max-height: 480px)').matches;
  /** The comment whose change this page was loaded for. */
  private readonly trying = Number(sessionStorage.getItem(TRIES)) || 0;

  constructor(into: HTMLElement, private readonly o: Answers) {
    const { box, title, fold, looked, list } = this, head = document.createElement('header');
    sessionStorage.removeItem(TRIES);
    if (this.trying) this.small = false;
    box.id = 'comments'; box.hidden = true; box.setAttribute('aria-label', 'Your comments');
    fold.type = 'button'; fold.addEventListener('click', () => { fold.blur(); this.small = !this.small; kept.write(SMALL, this.small); this.show(); });
    list.className = 'list'; looked.className = 'looked';
    head.append(title, fold); box.append(head, list, looked); into.append(box);
    for (const type of ['pointerdown', 'wheel'] as const) box.addEventListener(type, e => e.stopPropagation());
    window.setInterval(() => { if (!document.hidden && performance.now() - this.asked > (this.shown().length ? OFTEN_MS : SELDOM_MS)) void this.ask(); }, TICK_MS);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) void this.ask(); });
    void this.ask();
  }

  /** link: opens the same spot and setup again, or empty for the world that everyone plays in. */
  sent(id: number, text: string, link: string) {
    kept.write(BACK, Object.fromEntries([...Object.entries(kept.read<Record<string, string>>(BACK) ?? {}), [`${id}`, link]].slice(-REMEMBERS)));
    this.all = [{ id, came: Date.now(), text, state: 'sent', answer: '', made: 0, title: '', entry: '' }, ...this.all.filter(n => n.id !== id)];
    void this.ask(); this.show();
  }
  /** Nothing is left to do about it, so it goes from the list. */
  done(id: number) { kept.write(DONE, [...kept.read<number[]>(DONE) ?? [], id].slice(-REMEMBERS)); this.show(); }

  /** What was answered in the list of what to try is answered here too. */
  settled(entry: string) { for (const n of this.all) if (n.entry === entry && n.state === 'ready' && n.made <= __MADE__) this.done(n.id); }

  /** Its entry in the list of what to try shows it already. */
  private inList(n: Followed) { const entry = sidesOn() && n.entry && n.state === 'ready' && n.made <= __MADE__ && LIST.find(f => f.id === n.entry); return !!entry && stateOf(entry) !== 'done'; }
  private shown() {
    const done = kept.read<number[]>(DONE) ?? [], first = (n: Followed) => (n.id === this.trying ? 0 : n.state === 'ready' ? 1 : n.state === 'answered' ? 2 : 3);
    return this.all.filter(n => !done.includes(n.id) && !this.inList(n) && (n.state === 'ready' || n.state === 'answered' || Date.now() - n.came < STAYS_MS)).sort((a, b) => first(a) - first(b) || b.id - a.id);
  }
  /** Those that a version made then answers, and this page doesn't. */
  readyIn(made: number) { return this.shown().filter(n => n.state === 'ready' && n.made > __MADE__ && n.made <= made).map(n => ({ title: titleOf(n), entry: n.entry })); }
  private async ask() {
    // Whoever never wrote one and tries nothing needs no answer.
    if (!TRYING && !kept.read(BACK)) return;
    this.asked = performance.now();
    try {
      const answer = await fetch(`${ANSWERS_PATH}?testing=${encodeURIComponent(TRYING && `${TRYING.slice(0, 30)} ${__BUILD__.slice(0, 7)}`)}`, { headers: { [MINE]: mine() }, cache: 'no-store' });
      if (!answer.ok) return;
      const { looked, notes } = await answer.json() as MyNotes;
      this.lookedAt = looked; this.all = notes;
      heard.clear(); for (const n of [...notes].reverse()) if (n.entry && n.state === 'ready' && n.made <= __MADE__) heard.set(n.entry, { text: n.text, answer: n.answer });
    } catch { return; /* the next time */ }
    const told = kept.read<string[]>(TOLD) ?? [], news = this.shown().filter(n => (n.state === 'ready' || n.state === 'answered') && !told.includes(`${n.id} ${n.state} ${n.made}`));
    this.show();
    if (!news.length) return;
    kept.write(TOLD, [...told, ...news.map(n => `${n.id} ${n.state} ${n.made}`)].slice(-REMEMBERS));
    if (sidesOn() && !SMALL_SCREEN.matches) openSection('comments');
    this.o.say(`${SAYS[news[0]!.state]}: “${titleOf(news[0]!)}”`);
    this.box.classList.remove('news'); void this.box.offsetWidth; this.box.classList.add('news');
  }

  private show() {
    const { box, title, fold, looked, list } = this, notes = this.shown(), ready = notes.filter(n => n.state === 'ready').length;
    box.hidden = !notes.length;
    box.classList.toggle('small', this.small); box.classList.toggle('ready', ready > 0);
    title.textContent = ready ? `${ready} ready to test` : `Your comments (${notes.length})`;
    fold.textContent = this.small ? '+' : '−'; fold.setAttribute('aria-label', this.small ? 'Show more' : 'Show less');
    const minutes = Math.round((Date.now() - this.lookedAt) / 60_000);
    looked.textContent = notes.some(n => n.state === 'sent') ? (this.lookedAt ? `Claude last looked ${minutes < 1 ? 'just now' : minutes < 90 ? `${minutes} min ago` : `${Math.round(minutes / 60)} hours ago`}.` : '') : '';
    // Only when something changed, so that no button goes away under the mouse.
    const now = JSON.stringify(notes);
    if (now !== this.drawn) { this.drawn = now; list.replaceChildren(...notes.map(n => this.row(n))); }
  }
  private row(n: Followed) {
    const row = document.createElement('article'), name = document.createElement('strong'), state = document.createElement('p'), text = document.createElement('p'), buttons = document.createElement('div');
    const press = (label: string, act: () => unknown) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.addEventListener('click', () => { b.blur(); if (!this.busy) act(); }); buttons.append(b); return b; };
    state.className = `state ${n.state}`; state.textContent = SAYS[n.state]; name.textContent = titleOf(n); text.textContent = `You: ${n.text}`; text.className = 'said'; text.title = n.text; buttons.className = 'answers';
    row.append(name, state, ...(n.title ? [text] : []));
    if (n.answer) { const answer = document.createElement('p'); answer.textContent = `Claude: ${n.answer}`; row.append(answer); }
    // This page may be older than the change.
    if (n.state === 'ready' && __MADE__ < n.made && TEST !== null) state.textContent = 'Ready. Press “Load the latest” at the top';
    else if (n.state === 'ready' && __MADE__ < n.made) { const b = press('Load it', () => void this.load(n, b)); }
    else if (n.state === 'ready') {
      press('Feels good', () => void this.good(n)); press('Not yet', () => this.o.work(n)); press('Already answered', () => this.done(n.id));
    } else if (n.state === 'answered') { press('OK', () => this.done(n.id)); press('Reply', () => this.o.work(n)); }
    if (buttons.childElementCount) row.append(buttons);
    return row;
  }
  private async good(n: Followed) { this.busy = true; const arrived = await this.o.good(n); this.busy = false; if (arrived) this.done(n.id); }
  /** The new page is fetched first, so that the old one never comes back by mistake. */
  private async load(n: Followed, button: HTMLButtonElement) {
    this.busy = true; button.textContent = 'Loading…';
    try { const { build } = await (await fetch('/version.json', { cache: 'no-store' })).json() as { build: string }; for (let tries = 0; tries < 5 && !(await fetchPage(build)); tries++) await new Promise(done => setTimeout(done, 1500)); } catch { this.busy = false; button.textContent = 'No connection. Try again'; return; }
    sessionStorage.setItem(TRIES, `${n.id}`);
    const link = (kept.read<Record<string, string>>(BACK) ?? {})[n.id];
    if (link) location.assign(link); else reloadAndReturn();
  }
}
const titleOf = (n: Followed) => (sidesOn() && LIST.find(f => f.id === n.entry)?.name) || n.title || short(n.text);
const short = (text: string) => (text.length > 50 ? `${text.slice(0, 48)}…` : text);
