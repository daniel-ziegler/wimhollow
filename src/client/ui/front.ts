// The front screen of the alpha: continue, a new game, and the list of saves. It lies over the loading screen, so the land is made while people choose.
// It keeps nothing itself. Where the saves come from is the Shelf that main.ts gives it.
import type { Difficulty } from '../../rules/features/difficulty';
import type { Picks } from '../../rules/features/look';
import { HOOD_IDS } from '../view/hoods';
import { colorsOf, HOOD_LINES } from '../wardrobe';
import { MAX_NAME_LENGTH } from '../../rules/config';
import { MOST_FRIENDS, readCode, showCode } from '../../rules/friends';
import { cleanName } from '../../rules/protocol';
import { ALPHA } from '../../rules/alpha';
import { enter, status } from '../connection';
import { consent } from '../consent';
import { agreeMore } from './agree-more';
import { forgetFirsts } from '../firsts';
import { byTeam, copy, friends, hasTeamKey, FriendsError, hostLink, invited, inviteLink, inviteUsed, returning, type Friend, type HostLink } from '../friends';
import { NO_FILL } from './no-fill';
import { CREDITS, PRIVACY } from './small-print';
import { says, waitsForWorld } from './start-button';
import './front.css';

/** One save, as the list shows it. Times are in milliseconds; made and played since 1970. */
export interface Saved { readonly id: string; readonly title: string; readonly played: number; readonly spent: number; readonly about: Readonly<Record<string, unknown>> }
/** Any of these may fail with words for the player. list: the one played last comes first. make: null when nothing can be saved here, and they play without. */
export interface Shelf { list(): Promise<readonly Saved[]>; make(title: string, difficulty: Difficulty): Promise<Saved | null>; remove(id: string): Promise<void> }
type Page = 'home' | 'new' | 'list' | 'friends' | 'join' | 'made' | 'back' | 'privacy' | 'credits';
export const LONGEST_TITLE = 24;

/** What each choice means, in words for the player. The numbers are in rules/features/difficulty.ts. */
const HARD: readonly (readonly [id: Difficulty, name: string, tells: string])[] = [
  ['easy', 'Easy', 'Fewer enemies, and they hit softer.'], ['normal', 'Normal', 'As the game is meant to be.'], ['hard', 'Hard', 'More enemies, and they hit harder.'],
];

const BIN = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M10 7V4.5h4V7M7 7l1 12.5h8L17 7M10.5 10.5v5.5M13.5 10.5v5.5"/></svg>';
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

/** A tick of its own on each page where a game begins. */
const agree = (page: string) => `<div class="agree"><input type="checkbox" name="agree" id="agree-${page}"><span><label for="agree-${page}">I consent to my play session being recorded</label> <button type="button" data-to="privacy">Privacy policy</button></span></div>`;

export class Front {
  private readonly box = document.createElement('main');
  private saves: readonly Saved[] = [];
  private busy = false;
  /** The page that the privacy text was opened from, if somebody was filling it in. */
  private asked: 'new' | 'join' | null = null;
  private readonly more = agreeMore('agree-more');
  /** The new game is for friends too. */
  private shared = false;
  /** The host's own link that opened this page. */
  private hosts: HostLink | null = null;
  /** The world for friends that was just opened. */
  private made: { friend: Friend; code: string } | null = null;

  constructor(private readonly shelf: Shelf, private readonly go: (save: Saved | null) => void, private readonly visit: (friend: Friend) => void) {
    const { box } = this;
    box.id = 'front'; box.hidden = true;
    box.innerHTML = `<h1>Wimhollow</h1>
      <nav data-page="home"><button type="button" class="on"><b>Continue</b><small></small></button><button type="button" class="fresh">New game</button><button type="button" class="all">Load game</button><button type="button" class="with">Play with friends</button></nav>
      <form data-page="new" class="paper"><h2>New game</h2><label>Name of this game<input name="title" maxlength="${LONGEST_TITLE}" required spellcheck="false" ${NO_FILL}></label><label class="who">Your name in it<input name="who" maxlength="${MAX_NAME_LENGTH}" spellcheck="false" ${NO_FILL}></label><fieldset><legend>Combat</legend>${HARD.map(([id, name]) => `<label><input type="radio" name="difficulty" value="${id}"${id === 'normal' ? ' checked' : ''}><span>${name}</span></label>`).join('')}</fieldset><small class="tells"></small><label class="family" hidden>Family code<input name="family" type="password" maxlength="200" autocomplete="current-password"></label>${agree('new')}<footer><button type="button" class="back">Back</button><button type="submit"><span>Start</span></button></footer></form>
      <section data-page="list" class="paper"><h2>Load game</h2><ul></ul><footer><button type="button" class="back">Back</button></footer></section>
      <section data-page="friends" class="paper"><h2>Play with friends</h2><ul></ul><p class="none">Open a world and send your friends its code. Up to ${MOST_FRIENDS} of you can play in it at the same time.</p><nav><button type="button" class="open">Open a new world</button><button type="button" class="join">Join with a code</button></nav><footer><button type="button" class="back">Back</button></footer></section>
      <form data-page="join" class="paper"><h2>Join with a code</h2><label>Invite code<input name="code" maxlength="20" required spellcheck="false" autocapitalize="characters" placeholder="ABCD-2345" ${NO_FILL}></label><label>Your name in it<input name="who" maxlength="${MAX_NAME_LENGTH}" required spellcheck="false" ${NO_FILL}></label>${agree('join')}<footer><button type="button" class="back">Back</button><button type="submit"><span>Join</span></button></footer></form>
      <section data-page="made" class="paper"><h2>Your world is open</h2><p>Send this code to your friends. You find it again in the menu (Escape), under “Friends”.</p><output class="code"></output><nav><button type="button" class="copy">Copy invite link</button><button type="button" class="in"><span>Walk in</span></button></nav><p class="mine">Keep your own <button type="button" class="link">host link</button> too. It makes you the host again if this browser forgets you. Don’t share it.</p></section>
      <section data-page="back" class="paper"><h2>Welcome back, host</h2><p>This makes this browser the host of your world. The one you used before can’t get in after that.</p><nav><button type="button" class="return"><span>Be the host here</span></button></nav><footer><button type="button" class="back">Back</button></footer></section>
      ${([['privacy', 'Privacy', PRIVACY], ['credits', 'Credits', CREDITS]] as const).map(([page, name, text]) => `<section data-page="${page}" class="paper print"><h2>${name}</h2><div tabindex="0" role="region" aria-label="${name}">${text}</div><footer><button type="button" class="back">Back</button></footer></section>`).join('')}
      <p role="status"></p>
      <div data-page="home" class="small"><button type="button" data-to="privacy">Privacy</button><button type="button" data-to="credits">Credits</button></div>`;
    this.get('nav[data-page=home]').append(this.more.row);
    // Opening a world for friends needs nothing that loads, so they can send its code meanwhile.
    waitsForWorld(this.get('.on'), this.get('.on small')); waitsForWorld(this.get('[data-page=new] [type=submit]'), this.get('[data-page=new] [type=submit] span'), () => this.shared);
    for (const goes of ['[data-page=join] [type=submit]', '.in', '.return']) waitsForWorld(this.get(goes), this.get(`${goes} span`));
    this.get('fieldset').addEventListener('change', () => this.tell());
    this.get('.on').addEventListener('click', () => { const last = this.last; if (last) this.pick(last); });
    this.get('.on').addEventListener('pointerenter', () => { const { last } = this; if (last) this.nears(last); });
    this.get('.fresh').addEventListener('click', () => { this.shared = false; this.show('new'); });
    this.get('.with').addEventListener('click', () => this.show('friends'));
    this.get('.open').addEventListener('click', () => { this.shared = true; this.show('new'); });
    this.get('.join').addEventListener('click', () => this.show('join'));
    this.get('.in').addEventListener('click', () => { if (this.made) this.leave(this.made.friend); });
    this.get('.copy').addEventListener('click', () => void copy(inviteLink(this.made?.code ?? '')).then(ok => this.say(ok ? 'Copied. Paste it to your friends.' : 'Your browser didn’t let the game copy it. Type the code instead.')));
    this.get('.all').addEventListener('click', () => this.show('list'));
    for (const back of box.querySelectorAll('.back')) back.addEventListener('click', () => this.back());
    for (const to of box.querySelectorAll<HTMLElement>('[data-to]')) to.addEventListener('click', () => this.show(to.dataset.to as Page));
    this.get('.link').addEventListener('click', () => { const { friend } = this.made ?? {}; if (friend?.key) void copy(hostLink({ id: friend.id, key: friend.key })).then(ok => this.say(ok ? 'Copied. Paste it somewhere only you can see.' : 'Your browser didn’t let the game copy it. You find it again in the menu, under “Friends”.')); });
    this.get('.return').addEventListener('click', () => void this.trying(async () => { if (this.hosts) this.leave(await friends.back(this.hosts)); }));
    this.get('form[data-page=new]').addEventListener('submit', event => { event.preventDefault(); void this.start(); });
    this.get('form[data-page=join]').addEventListener('submit', event => { event.preventDefault(); void this.join(); });
    // The game behind it hears no key, wherever the focus is.
    for (const type of ['keydown', 'keyup'] as const) window.addEventListener(type, this.key, true);
    // Only the title until the saves are read. The page is busy making the land meanwhile, so that can take seconds.
    this.only(null);
    document.body.append(box);
  }

  async open() {
    this.box.hidden = false; document.body.classList.add('at-front');
    await this.trying(async () => { this.saves = await this.shelf.list(); });
    this.hosts = returning();
    if (this.hosts) { this.show('back'); return; }
    if (byTeam() && !friends.list().length) { this.shared = true; this.show('new'); return; }
    // Someone opened an invite link.
    const code = invited();
    if (!code) { this.show('home'); return; }
    this.show('join');
    this.get<HTMLInputElement>('input[name=code]').value = code; this.get<HTMLInputElement>('form[data-page=join] input[name=who]').focus();
  }

  /** The buttons work from now on. Whoever was with friends last probably goes back there. */
  ready() { const { last } = this; if (this.box.dataset.shows === 'home' && last) this.nears(last); }
  /** The world that Continue goes into. */
  get lastOne() { return this.last?.id ?? null; }
  private nears(save: Saved | Friend) { if ('host' in save) friends.wake(save.id); }
  private readonly key = (event: KeyboardEvent) => { event.stopPropagation(); if (event.type === 'keydown' && event.key === 'Escape') this.back(); };
  private get<T extends HTMLElement>(what: string) { return this.box.querySelector<T>(what)!; }
  /** On the card that is open, above its buttons, where the eyes are. Below everything on the pages without one. */
  private say(text: string, wrong = true) {
    const line = this.get('[role=status]'), foot = this.box.querySelector('form[data-page]:not([hidden]) footer');
    if (foot) foot.before(line); else this.get('.small').before(line);
    line.textContent = text; line.classList.toggle('wrong', wrong && !!text);
  }
  /** On the prototype only the team opens worlds, so whoever isn't logged in types the family code right here. */
  private needsCode(needs: boolean) { this.get('.family').hidden = !needs; this.get<HTMLInputElement>('.family input').required = needs; }
  private async askForCode() { if (!ALPHA && !hasTeamKey() && await status() === 'outside' && this.shared && this.box.dataset.shows === 'new') this.needsCode(true); }
  private async openWorld(name: string, who: string) {
    const family = this.get<HTMLInputElement>('.family input');
    if (!this.get('.family').hidden) {
      const state = await enter(family.value);
      if (state !== 'inside') { family.focus(); family.select(); throw new Error(state === 'wrong-code' ? 'That isn’t the family code.' : state === 'wait' ? 'Too many tries. Wait a minute, then try again.' : 'No answer right now. Try again.'); }
      family.value = ''; this.needsCode(false);
    }
    try { return await friends.make(name, who, this.hard[0]); } catch (error) {
      if (!(error instanceof FriendsError && error.why === 'outside')) throw error;
      this.needsCode(true); family.focus();
      throw new Error('Only the team opens worlds here. Enter the family code, then try again.');
    }
  }
  /** Does one thing at a time, and says why if it fails. */
  private async trying(what: () => Promise<void>) {
    if (this.busy) return;
    this.busy = true; this.say('');
    try { await what(); } catch (error) { this.say(words(error)); } finally { this.busy = false; }
  }
  /** Whoever read the privacy text beside the tick comes back to what they had filled in. */
  private back() {
    const { shows } = this.box.dataset;
    if (this.busy) return;
    if (shows === 'made') { if (this.made) this.leave(this.made.friend); }
    else if (shows === 'privacy' && this.asked) this.show(this.asked, true);
    else this.show(shows === 'join' || (shows === 'new' && this.shared) ? 'friends' : 'home');
  }
  /** Whatever was played last, alone or with friends. */
  private get last(): Saved | Friend | undefined { const own = this.saves[0], other = friends.list()[0]; return !own || (other && other.played > own.played) ? other : own; }
  private only(page: Page | null) { for (const part of this.box.querySelectorAll<HTMLElement>('[data-page]')) part.hidden = part.dataset.page !== page; }
  private show(page: Page, again = false) {
    const { box, saves, last } = this, from = box.dataset.shows;
    this.asked = page === 'privacy' && (from === 'new' || from === 'join') ? from : null;
    if (page !== 'join' && page !== 'privacy') inviteUsed();
    this.only(page);
    box.dataset.shows = page;
    if (page === 'new' || page === 'join') this.say('');
    this.get('.on').hidden = !last; this.get('.all').hidden = !saves.length;
    if (last) says(this.get('.on small'), `${last.title} · ${'spent' in last ? lasted(last.spent) : 'with friends'}`);
    document.body.classList.toggle('bar-in-button', page === 'home' ? !!last : page === 'new' ? !this.shared : ['join', 'made', 'back'].includes(page));
    if (page === 'home') this.more.tell();
    if (page === 'list') this.list();
    if (page === 'friends') this.visits();
    if (page === 'new') { this.get('[data-page=new] h2').textContent = this.shared ? 'A world for friends' : 'New game'; says(this.get('[data-page=new] [type=submit] span'), this.shared ? 'Open the world' : 'Start'); this.get('.who').hidden = !this.shared; this.get<HTMLInputElement>('.who input').required = this.shared; if (!again) { this.needsCode(false); if (this.shared) void this.askForCode(); } }
    if (page === 'back') { this.get('.return').focus(); return; }
    if (page === 'made' && this.made) { this.get('.code').textContent = showCode(this.made.code); this.get('.copy').focus(); return; }
    if (page === 'friends') { this.get(friends.list().length ? '[data-page=friends] .play' : '.open').focus(); return; }
    if (page === 'join') { this.agree.checked = again ? this.agree.checked : consent.on; if (!again) { this.get<HTMLInputElement>('[data-page=join] input[name=who]').value = friends.name; this.get<HTMLInputElement>('input[name=code]').value = ''; } this.get('input[name=code]').focus(); return; }
    if (page === 'new' && again) this.get('[data-page=new] .agree button').focus();
    else if (page === 'new') { this.agree.checked = consent.on; const title = this.get<HTMLInputElement>('input[name=title]'); title.value = this.shared ? 'Our hollow' : this.unused(); this.get<HTMLInputElement>('.who input').value = friends.name; title.focus(); title.select(); this.tell(); }
    else this.get(page === 'home' ? (last ? '.on' : '.fresh') : page === 'list' ? '[data-page=list] button' : `[data-page=${page}] [tabindex]`).focus();
  }
  /** "My hollow", or "My hollow 2" once there is one. */
  private unused() { const has = new Set(this.saves.map(s => s.title)); for (let n = 1; ; n++) { const title = n > 1 ? `My hollow ${n}` : 'My hollow'; if (!has.has(title)) return title; } }

  private list() {
    this.get('ul').replaceChildren(...this.saves.map(save => {
      const row = document.createElement('li');
      row.innerHTML = `<button type="button" class="play">${hood(save.about.look)}<span><b></b><small></small></span></button><button type="button" class="drop" title="Delete">${BIN}</button>`;
      row.querySelector('b')!.textContent = save.title; row.querySelector('small')!.textContent = `${lasted(save.spent)} · ${day(save.played)}`;
      row.querySelector('.drop')!.setAttribute('aria-label', `Delete ${save.title}`);
      waitsForWorld(row.querySelector('.play')!, null);
      row.querySelector('.play')!.addEventListener('click', () => this.pick(save));
      row.querySelector('.drop')!.addEventListener('click', () => this.ask(row, save));
      return row;
    }));
  }
  /** A save is gone for good, so the row asks first. */
  private ask(row: HTMLElement, save: Saved) {
    this.sure(row, `Delete “${save.title}” for good?`, () => this.list(), async () => {
      await this.shelf.remove(save.id);
      this.saves = this.saves.filter(s => s !== save);
      this.show(this.saves.length ? 'list' : 'home');
    });
  }
  private sure(row: HTMLElement, text: string, keep: () => void, drop: () => Promise<void>) {
    row.innerHTML = '<p></p><button type="button" class="keep">Keep</button><button type="button" class="gone">Delete</button>';
    row.querySelector('p')!.textContent = text;
    row.querySelector('.keep')!.addEventListener('click', keep);
    row.querySelector('.gone')!.addEventListener('click', () => void this.trying(drop));
    row.querySelector<HTMLElement>('.keep')!.focus();
  }

  /** The worlds for friends that this browser has been in. */
  private visits() {
    const all = friends.list();
    this.get('.none').hidden = all.length > 0;
    const list = this.get('[data-page=friends] ul');
    list.hidden = !all.length;
    list.replaceChildren(...all.map(friend => {
      const row = document.createElement('li');
      row.innerHTML = `<button type="button" class="play"><span><b></b><small></small></span></button><button type="button" class="drop" title="Delete">${BIN}</button>`;
      row.querySelector('b')!.textContent = friend.title; row.querySelector('small')!.textContent = `as ${friend.name} · ${day(friend.played)}`;
      row.querySelector('.drop')!.setAttribute('aria-label', `Delete ${friend.title}`);
      waitsForWorld(row.querySelector('.play')!, null);
      row.querySelector('.play')!.addEventListener('click', () => this.pick(friend));
      row.querySelector('.play')!.addEventListener('pointerenter', () => this.nears(friend));
      row.querySelector('.drop')!.addEventListener('click', () => this.sure(row, friend.host ? `Delete “${friend.title}” for good, for everyone in it?` : `Take “${friend.title}” off this list? You need its code to come back.`, () => this.visits(), async () => {
        if (friend.host) await friends.delete(friend.id); else friends.forget(friend.id);
        this.show('friends');
      }));
      return row;
    }));
  }
  private join() {
    const code = readCode(this.get<HTMLInputElement>('input[name=code]').value), who = cleanName(this.get<HTMLInputElement>('[data-page=join] input[name=who]').value);
    if (!code) { this.say('A code has eight letters and numbers, like ABCD-2345.'); return; }
    if (!who) { this.say('Give yourself a name with letters or numbers.'); return; }
    return this.trying(async () => { const known = friends.list().map(f => f.id), friend = await friends.join(code, who); this.anew = !known.includes(friend.id); if (this.anew) forgetFirsts(); consent.on = this.agree.checked; this.leave(friend); });
  }

  private get agree() { return this.get<HTMLInputElement>(this.box.dataset.shows === 'join' ? '#agree-join' : '#agree-new'); }
  private get hard() { const picked = this.get<HTMLInputElement>('[name=difficulty]:checked').value; return HARD.find(([id]) => id === picked)!; }
  private tell() { this.get('.tells').textContent = `${this.hard[2]} You can change it later.`; }
  private start() {
    const name = this.get<HTMLInputElement>('input[name=title]').value.trim();
    if (!name) { this.say('Give your game a name.'); return; }
    if (this.shared) {
      const who = cleanName(this.get<HTMLInputElement>('.who input').value);
      if (!who) { this.say('Give yourself a name with letters or numbers.'); return; }
      return this.trying(async () => { this.say('Opening your world…', false); this.made = await this.openWorld(name, who); this.anew = true; forgetFirsts(); this.say(''); consent.on = this.agree.checked; this.show('made'); });
    }
    return this.trying(async () => { const made = await this.shelf.make(name, this.hard[0]); this.anew = made !== null; if (this.anew) forgetFirsts(); consent.on = this.agree.checked; this.leave(made); });
  }
  private pick(save: Saved | Friend) { if (!this.busy) this.leave(save); }
  /** A new world is new to them too, also in what this page has seen since they asked for it. */
  private anew = false;
  private leave(save: Saved | Friend | null) {
    inviteUsed(); if (this.anew) forgetFirsts();
    for (const type of ['keydown', 'keyup'] as const) window.removeEventListener(type, this.key, true); document.body.classList.remove('at-front', 'bar-in-button'); this.box.remove(); if (save && 'host' in save) this.visit(save); else this.go(save);
  }
}
