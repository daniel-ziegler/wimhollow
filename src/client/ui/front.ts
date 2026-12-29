// The front screen of the alpha: continue, a new game, and the list of saves. It lies over the loading screen, so the land is made while people choose.
// It keeps nothing itself. Where the saves come from is the Shelf that main.ts gives it.
import type { Difficulty } from '../../rules/features/difficulty';
import type { Picks } from '../../rules/features/look';
import { HOOD_IDS } from '../view/hoods';
import { colorsOf, HOOD_LINES } from '../wardrobe';
import { consent } from '../consent';
import { NO_FILL } from './no-fill';
import { CREDITS, PRIVACY } from './small-print';
import './front.css';

/** One save, as the list shows it. Times are in milliseconds; made and played since 1970. */
export interface Saved { readonly id: string; readonly title: string; readonly played: number; readonly spent: number; readonly about: Readonly<Record<string, unknown>> }
/** Any of these may fail with words for the player. list: the one played last comes first. make: null when nothing can be saved here, and they play without. */
export interface Shelf { list(): Promise<readonly Saved[]>; make(title: string, difficulty: Difficulty): Promise<Saved | null>; remove(id: string): Promise<void> }
type Page = 'home' | 'new' | 'list' | 'privacy' | 'credits';
export const LONGEST_TITLE = 24;

/** What each choice means, in words for the player. The numbers are in rules/features/difficulty.ts. */
const HARD: readonly (readonly [id: Difficulty, name: string, tells: string])[] = [
  ['easy', 'Easy', 'Fewer enemies, and they hit softer.'], ['normal', 'Normal', 'As the game is meant to be.'], ['hard', 'Hard', 'More enemies, and they hit harder.'],
];

const css = (c: number) => `#${c.toString(16).padStart(6, '0')}`;
/** Their hood in their own colors, or a plain one for a save without a look. */
function hood(look: unknown): string {
  const plain: Picks = { skin: 3, hood: 0, cloak: 0, rim: 0, scarf: 6 };
  const draw = (picks: Picks) => { const { cloak, rim, skin } = colorsOf(picks); return `<svg viewBox="-1 -2 42 42" aria-hidden="true"><path d="${HOOD_LINES[HOOD_IDS[picks.hood]!]}" fill="${css(cloak)}"/><circle cx="20" cy="25" r="7.6" fill="${css(skin)}" stroke="${css(rim)}"/></svg>`; };
  try { return draw({ ...plain, ...(look as Partial<Picks> | undefined) }); } catch { return draw(plain); }
}
/** "2 h 10 min" */
export function lasted(ms: number): string {
  const minutes = Math.floor(ms / 60_000), hours = Math.floor(minutes / 60);
  return minutes < 1 ? 'just begun' : hours ? `${hours} h ${minutes % 60} min` : `${minutes} min`;
}
/** "today", "yesterday" or the date, as this browser writes it. */
function day(at: number): string {
  const start = (t: number) => new Date(t).setHours(0, 0, 0, 0), ago = Math.round((start(Date.now()) - start(at)) / 86_400_000);
  return ago <= 0 ? 'today' : ago === 1 ? 'yesterday' : new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short', ...(ago > 300 && { year: 'numeric' }) });
}
const words = (error: unknown) => (error instanceof Error && error.message ? error.message : 'Something went wrong. Try again.');

export class Front {
  private readonly box = document.createElement('main');
  private saves: readonly Saved[] = [];
  private busy = false;
  /** The privacy text was opened from the new game. */
  private asked = false;

  constructor(private readonly shelf: Shelf, private readonly go: (save: Saved | null) => void) {
    const { box } = this;
    box.id = 'front'; box.hidden = true;
    box.innerHTML = `<h1>Wimhollow</h1>
      <nav data-page="home"><button type="button" class="on"><b>Continue</b><small></small></button><button type="button" class="fresh">New game</button><button type="button" class="all">Load game</button></nav>
      <form data-page="new" class="paper"><h2>New game</h2><label>Name of this game<input name="title" maxlength="${LONGEST_TITLE}" required spellcheck="false" ${NO_FILL}></label><fieldset><legend>Combat</legend>${HARD.map(([id, name]) => `<label><input type="radio" name="difficulty" value="${id}"${id === 'normal' ? ' checked' : ''}><span>${name}</span></label>`).join('')}</fieldset><small class="tells"></small><div class="agree"><input type="checkbox" name="agree" id="agree"><span><label for="agree">I consent to my play session being recorded</label> <button type="button" data-to="privacy">Privacy policy</button></span></div><footer><button type="button" class="back">Back</button><button type="submit">Start</button></footer></form>
      <section data-page="list" class="paper"><h2>Load game</h2><ul></ul><footer><button type="button" class="back">Back</button></footer></section>
      ${([['privacy', 'Privacy', PRIVACY], ['credits', 'Credits', CREDITS]] as const).map(([page, name, text]) => `<section data-page="${page}" class="paper print"><h2>${name}</h2><div tabindex="0" role="region" aria-label="${name}">${text}</div><footer><button type="button" class="back">Back</button></footer></section>`).join('')}
      <p role="status"></p>
      <div data-page="home" class="small"><button type="button" data-to="privacy">Privacy</button><button type="button" data-to="credits">Credits</button></div>`;
    this.get('fieldset').addEventListener('change', () => this.tell());
    this.get('.on').addEventListener('click', () => { if (this.saves[0]) this.pick(this.saves[0]); });
    this.get('.fresh').addEventListener('click', () => this.show('new'));
    this.get('.all').addEventListener('click', () => this.show('list'));
    for (const back of box.querySelectorAll('.back')) back.addEventListener('click', () => this.back());
    for (const to of box.querySelectorAll<HTMLElement>('[data-to]')) to.addEventListener('click', () => this.show(to.dataset.to as Page));
    this.get('form').addEventListener('submit', event => { event.preventDefault(); void this.start(); });
    // The game behind it hears no key, wherever the focus is.
    for (const type of ['keydown', 'keyup'] as const) window.addEventListener(type, this.key, true);
    // Only the title until the saves are read. The page is busy making the land meanwhile, so that can take seconds.
    this.only(null);
    document.body.append(box);
  }

  async open() {
    this.box.hidden = false; document.body.classList.add('at-front');
    await this.trying(async () => { this.saves = await this.shelf.list(); });
    this.show('home');
  }

  private readonly key = (event: KeyboardEvent) => { event.stopPropagation(); if (event.type === 'keydown' && event.key === 'Escape') this.back(); };
  private get<T extends HTMLElement>(what: string) { return this.box.querySelector<T>(what)!; }
  private say(text: string) { this.get('[role=status]').textContent = text; }
  /** Does one thing at a time, and says why if it fails. */
  private async trying(what: () => Promise<void>) {
    if (this.busy) return;
    this.busy = true; this.say('');
    try { await what(); } catch (error) { this.say(words(error)); } finally { this.busy = false; }
  }
  /** Whoever read the privacy text beside the tick comes back to what they had filled in. */
  private back() { if (this.box.dataset.shows === 'privacy' && this.asked) this.show('new', true); else this.show('home'); }
  private only(page: Page | null) { for (const part of this.box.querySelectorAll<HTMLElement>('[data-page]')) part.hidden = part.dataset.page !== page; }
  private show(page: Page, again = false) {
    this.asked = page === 'privacy' && this.box.dataset.shows === 'new';
    const { box, saves } = this, last = saves[0];
    this.only(page);
    box.dataset.shows = page;
    this.get('.on').hidden = this.get('.all').hidden = !last;
    if (last) this.get('.on small').textContent = `${last.title} · ${lasted(last.spent)}`;
    if (page === 'list') this.list();
    if (page === 'new' && again) this.get('.agree button').focus();
    else if (page === 'new') { this.agree.checked = consent.on; const title = this.get<HTMLInputElement>('input[name=title]'); title.value = this.unused(); title.focus(); title.select(); this.tell(); }
    else this.get(page === 'home' ? (last ? '.on' : '.fresh') : page === 'list' ? '[data-page=list] button' : `[data-page=${page}] [tabindex]`).focus();
  }
  /** "My hollow", or "My hollow 2" once there is one. */
  private unused() { const has = new Set(this.saves.map(s => s.title)); for (let n = 1; ; n++) { const title = n > 1 ? `My hollow ${n}` : 'My hollow'; if (!has.has(title)) return title; } }

  private list() {
    this.get('ul').replaceChildren(...this.saves.map(save => {
      const row = document.createElement('li');
      row.innerHTML = `<button type="button" class="play">${hood(save.about.look)}<span><b></b><small></small></span></button><button type="button" class="drop" title="Delete"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M10 7V4.5h4V7M7 7l1 12.5h8L17 7M10.5 10.5v5.5M13.5 10.5v5.5"/></svg></button>`;
      row.querySelector('b')!.textContent = save.title; row.querySelector('small')!.textContent = `${lasted(save.spent)} · ${day(save.played)}`;
      row.querySelector('.drop')!.setAttribute('aria-label', `Delete ${save.title}`);
      row.querySelector('.play')!.addEventListener('click', () => this.pick(save));
      row.querySelector('.drop')!.addEventListener('click', () => this.ask(row, save));
      return row;
    }));
  }
  /** A save is gone for good, so the row asks first. */
  private ask(row: HTMLElement, save: Saved) {
    row.innerHTML = '<p></p><button type="button" class="keep">Keep</button><button type="button" class="gone">Delete</button>';
    row.querySelector('p')!.textContent = `Delete “${save.title}” for good?`;
    row.querySelector('.keep')!.addEventListener('click', () => this.list());
    row.querySelector('.gone')!.addEventListener('click', () => void this.trying(async () => {
      await this.shelf.remove(save.id);
      this.saves = this.saves.filter(s => s !== save);
      this.show(this.saves.length ? 'list' : 'home');
    }));
    row.querySelector<HTMLElement>('.keep')!.focus();
  }

  private get agree() { return this.get<HTMLInputElement>('[name=agree]'); }
  private get hard() { const picked = this.get<HTMLInputElement>('[name=difficulty]:checked').value; return HARD.find(([id]) => id === picked)!; }
  private tell() { this.get('.tells').textContent = `${this.hard[2]} You can change it later.`; }
  private start() {
    const name = this.get<HTMLInputElement>('input[name=title]').value.trim();
    if (!name) { this.say('Give your game a name.'); return; }
    return this.trying(async () => { const made = await this.shelf.make(name, this.hard[0]); consent.on = this.agree.checked; this.leave(made); });
  }
  private pick(save: Saved) { if (!this.busy) this.leave(save); }
  private leave(save: Saved | null) { for (const type of ['keydown', 'keyup'] as const) window.removeEventListener(type, this.key, true); document.body.classList.remove('at-front'); this.box.remove(); this.go(save); }
}
