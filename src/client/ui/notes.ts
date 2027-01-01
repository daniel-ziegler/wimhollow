// N opens a note to type in at once, and Enter sends it. A click into the world plays on with the note still open, and N goes back to typing. On the pages for trying things B starts and stops dictating, with the keys and the mouse left to the game meanwhile. Elsewhere B builds. The note goes to Claude with a picture and what was going on (docs/notes.md).
// Only on the prototype and test copies, never at the live game's address. A page made with "npm run try" has no server to send it to.
import { phaseAt } from '../../rules/daytime';
import { MOST, NOTES_PATH, prototypeOf, type Followed, type Note, type OpenTest } from '../../rules/notes';
import { round } from '../../rules/numbers';
import { OURS, REST, TEST, SOUND_LAB } from '../address';
import { enter, status } from '../connection';
import { fightOf } from '../fight';
import type { Game } from '../game';
import { chipName } from '../speed';
import { lastDark } from '../view/dark';
import { moment } from '../view/sky';
import type { View } from '../view/view';
import { Comments } from './comments';
import { mine } from './mine';
import { boardNow } from './features/patchwork';
import { side } from './features/screen';
import { watchLogin } from './log-in';
import { Newer } from './newer';
import { noteWords, rememberCopied } from './note-copy';
import { pageNow } from './page-picture';
import { canDictate, Dictation, type Dictating } from './note-dictation';
import { Outbox, type Posted } from './note-outbox';
import { askPass, dropPass, notePass } from './note-pass-on';
import { copiesInstead, copyInstead, onSendSetup, setupNow } from './setup';
import { hideSection, section, sidesOn } from './sides';
import { ToTestPanel } from './to-test';
import { hands } from '../hands';
import './notes.css';
import { wand } from '../building';
import { furnishing } from '../furnishing';

const KEY = 'KeyN', TALK = 'KeyB', DRAFT = 'wimhollow-note', WIDEST = 1600, WAITS_MS = 20_000, PATIENCE_MS = 4000, ERRORS = 5, PICTURE_MS = 400, WINDOWS_MS = 1500, SHOWS = 20, WORDS = 400;
/** From this many letters on, Escape keeps a note, and from the second on the box shows how much room is left. The server took the third before 31 December 2026. */
const LONG = 120, NEARLY = MOST.text * 0.8, BEFORE = 4000;
const WRITES = 'input:not([type="range"], [type="checkbox"]), textarea, select, [contenteditable]';
/** On a test copy: the prototype, which takes its comments. */
const PROTOTYPE = prototypeOf(location.hostname);
const NO_NOTES = 'This test copy can’t send notes. Enter copies yours, then paste it into the chat with Claude.';
/** Whether B dictates here. In the ordinary game it builds. */
const TALKS = canDictate && (TEST ?? REST) !== null;
const builds = () => wand.out || furnishing.out;
export interface Around { game: Game; view: View; world: string; alone: boolean; using(): string | null; pointer(): { x: number; z: number } | null; say(text: string): void; /** Whether the world shows and nothing else needs the keys. */ ready(): boolean }

const kept = { read: () => { try { return localStorage.getItem(DRAFT) ?? ''; } catch { return ''; } }, write: (text: string) => { try { localStorage.setItem(DRAFT, text); } catch { /* private browsing */ } } };
const ownName = () => { try { return localStorage.getItem('wimhollow-name') || 'Someone'; } catch { return 'Someone'; } };

export class Notes {
  /** The next picture of the world is wanted, also behind an open bag. */
  wants = false;
  private readonly box = document.createElement('section');
  private readonly picture = document.createElement('img');
  private readonly text = document.createElement('textarea');
  private readonly note = document.createElement('p');
  /** How much room is left, once that matters. */
  private readonly room = document.createElement('p');
  private readonly code = document.createElement('input');
  private readonly send: HTMLButtonElement;
  /** Puts the note on the clipboard instead: always on a test copy without a family code, and elsewhere once sending failed. */
  private readonly copy: HTMLButtonElement;
  private readonly waiting = document.createElement('button');
  private readonly outbox = new Outbox({
    waitsForPass: !!PROTOTYPE, post: note => this.put(note), changed: () => this.waits(),
    arrived: ({ note, link, quick }, id) => { if (quick) this.comments?.done(id); else if (!PROTOTYPE) this.comments?.sent(id, note.text, link); this.around()?.say('Your waiting comment has arrived.'); },
  });
  private panel: ToTestPanel | null = null;
  /** What the note is about, if it began at the panel. */
  private test: OpenTest | null = null;
  private comments: Comments | null = null;
  private newer: Newer | null = null;
  /** The earlier comment that this one goes on from. */
  private follows: Followed | null = null;
  private about: Record<string, unknown> = {};
  private jpeg = '';
  /** From when the box opened, and for whoever played on while talking also from when they send. */
  private pictures: HTMLCanvasElement[] = [];
  /** Done once the open windows are in all of them. */
  private windows: Promise<unknown> = Promise.resolve();
  private second: (() => void) | null = null;
  private wasAt = '';
  /** The button that opened the box, because the family code was missing, and the draft that was in it before. */
  private pressed = ''; private before = '';
  private sending = false;
  /** The keys or the mouse went back to the game while the note was open, so they may be somewhere else by now. */
  private played = false;
  /** N opened the note and is still down. */
  private held = false;
  private readonly talk: HTMLButtonElement;
  private readonly dictation = new Dictation({ read: () => this.text.value, write: text => { this.text.value = text; this.text.scrollTop = this.text.scrollHeight; this.typed(); }, changed: (state, why) => this.dictating(state, why) });
  private readonly errors: string[] = [];
  private readonly on = !__TRY__ && OURS && !SOUND_LAB;

  /** Make it before anything else that listens for keys, so that nothing in the game hears what is typed here. */
  constructor(private readonly around: () => Around | null) {
    const press = (label: string, act: () => void, quiet = true) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; if (quiet) b.className = 'quiet'; b.addEventListener('click', act); return b; };
    this.send = press('Send', () => void this.post(), false);
    this.copy = press('Copy note', () => void this.copied(), false); this.copy.hidden = true;
    this.talk = press('Dictate', () => { this.talk.blur(); this.turn(); });
    if (!this.on) return;
    if (!PROTOTYPE) void status().then(state => { if (state === 'not-set-up') this.copyOnly(); }, () => { /* sending says so itself */ });
    const { box, picture, text, note, code } = this, top = document.createElement('div'), answers = document.createElement('div');
    box.id = 'note'; box.hidden = true; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'A note for Claude');
    top.className = 'top'; answers.className = 'answers';
    picture.alt = 'The picture that goes with it';
    // No maxLength: the browser would cut off the end of a long paste without a word.
    this.room.className = 'letters-left'; this.room.hidden = true; text.placeholder = 'What’s wrong, or what’s good? You can paste a screenshot too.'; text.setAttribute('aria-label', 'Your note');
    code.type = 'password'; code.placeholder = 'Family code'; code.setAttribute('aria-label', 'Family code'); code.hidden = true; code.autocomplete = 'current-password';
    // In a form of its own: Chrome takes a password box without one as a pair with any text box before it, and wrote people's names into the bag's search.
    const lock = document.createElement('form'); lock.className = 'lock'; lock.append(code); lock.addEventListener('submit', e => e.preventDefault());
    const close = press('✕', () => this.close()); close.className = 'quiet close'; close.title = 'Close without sending. Your text is still here next time.'; close.setAttribute('aria-label', 'Close without sending');
    top.append(picture, text, close); answers.append(note);
    if (canDictate) { this.talk.title = 'Your browser turns speech into text. It may send the sound to its maker for that.'; this.talk.setAttribute('aria-pressed', 'false'); answers.append(this.talk); }
    answers.append(this.copy, this.send);
    box.append(top, this.room, lock, answers); document.body.append(box);
    text.addEventListener('paste', e => { const file = [...e.clipboardData?.files ?? []].find(f => f.type.startsWith('image/')); if (file) { e.preventDefault(); void this.pasted(file); } });
    // Whoever begins to type goes on by hand, or the next words heard would write over it.
    text.addEventListener('input', () => { this.dictation.drop(); this.typed(); });
    // The focus stays in the text while a button is pressed. Without it the box gets lower, and the button would be gone from under the mouse before the click.
    box.addEventListener('mousedown', e => { if (e.target instanceof Element && e.target.closest('button')) e.preventDefault(); });
    for (const type of ['pointerdown', 'wheel'] as const) box.addEventListener(type, e => e.stopPropagation());
    window.addEventListener('keydown', e => {
      // Whoever holds N a little longer doesn't want a row of them in the note.
      if (e.code === KEY && e.repeat && this.held) { e.preventDefault(); e.stopImmediatePropagation(); return; }
      const inside = e.target instanceof Node && box.contains(e.target), elsewhere = e.target instanceof HTMLElement && e.target.matches(WRITES);
      // While the box is open, Enter is for it, also from the game and over an open window. Escape comes from the game, once nothing else is left to close there (escape()).
      if (inside || (!box.hidden && !elsewhere && e.key === 'Enter')) {
        e.stopImmediatePropagation();
        if (e.isComposing) return;
        if (e.code === 'Escape') { e.preventDefault(); this.close(true); }
        else if (e.key === 'Enter' && !e.shiftKey && (!inside || e.target === text || e.target === code)) { e.preventDefault(); if (!e.repeat) void this.post(); }
        return;
      }
      // Building stays on until it is ended, so there Escape is for this box first, and keeps what is in it.
      if (e.code === 'Escape' && !box.hidden && !elsewhere && builds()) { e.preventDefault(); e.stopImmediatePropagation(); this.close(); return; }
      // B is on the button that ends building, so there it only stops a dictation.
      const talks = this.byKey && e.code === TALK && (!builds() || this.dictation.state !== 'off');
      if ((e.code !== KEY && !talks) || e.repeat || e.ctrlKey || e.metaKey || e.altKey || elsewhere || !this.around()?.ready()) return;
      e.preventDefault(); e.stopImmediatePropagation();
      if (talks) { this.turn(); return; }
      this.held = true;
      if (TALKS && box.hidden) { this.open(); this.box.classList.add('aside'); if (!copiesInstead()) this.say('Enter sends it. Click into the world to play on.'); } else this.open();
    }, true);
    window.addEventListener('keyup', e => { if (e.code === KEY) this.held = false; }, true);
    window.addEventListener('blur', () => { this.held = false; });
    // The world keeps the focus where it is when it is clicked, so the next keys would still go into the note.
    window.addEventListener('pointerdown', e => { if (e.target instanceof Node && !box.contains(e.target) && box.contains(document.activeElement)) { this.played = true; (document.activeElement as HTMLElement).blur(); } }, true);
    window.addEventListener('error', e => this.failed(`${e.message} (${e.filename.split('/').pop()}:${e.lineno}:${e.colno})`));
    window.addEventListener('unhandledrejection', e => this.failed(String(e.reason)));
  }
  private failed(text: string) { this.errors.push(`${new Date().toISOString().slice(11, 19)} ${text.slice(0, 300)}`); if (this.errors.length > ERRORS) this.errors.shift(); }

  /** Puts the button for it on the screen, for phones and whoever doesn't know the key. */
  offer() {
    if (!this.on) return;
    const b = document.createElement('button');
    b.type = 'button'; b.id = 'write-note'; b.title = 'Comment (N): tell Claude what’s wrong or good. It gets a picture and your setup by itself.'; b.setAttribute('aria-label', 'Comment');
    b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h14a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3h-7l-5 4v-4H5a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3z"/></svg><kbd>N</kbd>`;
    b.addEventListener('click', () => { b.blur(); if (this.around()?.ready()) this.open(); });
    this.waiting.type = 'button'; this.waiting.id = 'notes-wait'; this.waiting.addEventListener('click', () => { this.waiting.blur(); void this.sendWaiting(); });
    document.getElementById('hud')!.append(b, this.waiting); this.waits();
    const feedback = document.createElement('div'); feedback.id = 'feedback';
    if (sidesOn()) {
      // One section there, out of sight while it has nothing to say.
      const look = () => hideSection('comments', [...feedback.children].every(c => (c as HTMLElement).hidden));
      section({ id: 'comments', name: 'Comments', side: 'left', element: feedback });
      new MutationObserver(look).observe(feedback, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] }); look();
    } else {
      side().append(feedback);
      // On a low screen, or with a large interface, there is no room for the list between the buttons above it and the item bar. notes.css makes some.
      const fit = () => feedback.classList.toggle('low', innerHeight < 44 * parseFloat(getComputedStyle(document.documentElement).fontSize));
      addEventListener('resize', fit); fit();
    }
    if ((TEST ?? REST) !== null) {
      const { game } = this.around()!;
      this.newer = new Newer({
        at: () => game.position, name: () => this.playing(), answers: made => this.comments?.readyIn(made) ?? [], settled: entry => this.comments?.settled(entry),
        work: test => { if (this.around()?.ready()) this.open(test); }, answer: (test, words) => this.quick({ test }, words, () => this.open(test)),
      });
    }
    watchLogin(() => this.outbox.again());
    if ((TEST ?? REST) !== null) onSendSetup(words => this.settings(words));
    // Pages with a list of their own ask there.
    if (!sidesOn() && REST === null) this.panel = new ToTestPanel(feedback, () => this.playing(), { work: test => { if (this.around()?.ready()) this.open(test); }, answer: (test, words) => this.quick({ test }, words, () => this.open(test)) });
    this.comments = new Comments(feedback, {
      say: words => this.around()?.say(words),
      good: note => this.quick({ follows: note.id, was: note.text }, 'Feels good', () => this.open(null, note)),
      work: note => { if (this.around()?.ready()) this.open(null, note); },
    });
  }

  /** For "Send to Claude" beside the sliders: a comment like any other, without opening the box unless the family code is missing. */
  private async settings(words: string): Promise<boolean> {
    if (copiesInstead()) return this.toClipboard(words, { ...this.now(), settings: true });
    if (this.sending || !this.around()?.ready()) return false;
    this.sending = true;
    const text = words.slice(0, MOST.text), said = await this.deliver({ name: this.playing(), text, about: { ...this.now(), settings: true }, picture: '', mine: mine() }, this.link());
    this.sending = false;
    if (typeof said === 'number') { if (said && !PROTOTYPE) this.comments?.sent(said, text, this.link()); return true; }
    if (!this.code.hidden) { const had = kept.read(); this.open(); this.text.value = [text, had].filter(Boolean).join('\n\n'); this.code.hidden = false; this.code.focus(); this.say(said); } else this.around()?.say(said.replace(' Your note is still here, so try again or copy it.', ' Please try again.'));
    return false;
  }

  /** Whether B dictates now. In the second list it builds instead, for whoever has the wand: only the button dictates then. */
  private get byKey() { return TALKS && (REST === null || !this.around()?.game.bag.builders_wand); }
  private playing() { const around = this.around(); return around?.alone ? ownName() : around?.game.me?.name || ownName(); }
  /** A button's answer goes out by itself, and the panel hears whether it arrived. */
  private async quick(what: Record<string, unknown>, words: string, box: () => void): Promise<boolean> {
    if (copiesInstead()) return this.toClipboard(words, { ...this.now(), ...what });
    const said = await this.deliver({ name: this.playing(), text: words, about: { ...this.now(), ...what, quick: true }, picture: '', mine: mine() }, this.link());
    // It is an answer itself, so nothing is left to follow.
    if (typeof said === 'number' && said) this.comments?.done(said);
    // Without the code there is nowhere to type it but in the box, so that opens with the answer in it.
    if (typeof said === 'string' && !this.code.hidden && this.around()?.ready()) { const had = kept.read(); box(); this.text.value = words; this.pressed = words; this.before = had; this.code.hidden = false; this.code.focus(); this.say(said); return false; }
    this.around()?.say(typeof said === 'number' ? (said ? `“${words}” is saved for Claude.` : this.keptWords()) : said.replace(' Your note is still here, so try again or copy it.', ' Please try again.'));
    return typeof said === 'number';
  }

  /** After every change of the text, so that a page that closes or loads again loses nothing. */
  private typed() {
    const { length } = this.text.value.trim(), left = MOST.text - length;
    if (!this.pressed) kept.write(this.text.value);
    this.room.hidden = length < NEARLY; this.room.classList.toggle('too-long', left < 0);
    this.room.textContent = left < 0 ? `${(-left).toLocaleString('en')} letters too many for one comment. Nothing is lost: send the rest as a second one.` : `Room for ${left.toLocaleString('en')} more letters.`;
  }

  /** Escape, with no window open. True if it closed one. */
  escape(): boolean { if (this.box.hidden) return false; this.close(true); return true; }

  private open(test: OpenTest | null = null, follows: Followed | null = null) {
    if (test || follows) { this.test = test; this.follows = follows; }
    if (!this.box.hidden) { this.text.focus(); return; }
    this.test = test; this.follows = follows;
    // As it is right now, before the box covers anything or somebody walks on.
    this.about = this.now(); this.wasAt = this.link(); this.jpeg = ''; this.pictures = []; this.played = false; this.box.classList.remove('aside'); this.picture.removeAttribute('src'); this.wants = true;
    this.text.value = kept.read(); this.code.hidden = true;
    this.say(follows ? `Still not right: “${follows.text.slice(0, 60)}”. What’s missing?` : test ? `About “${test.title}”. Enter sends it.` : canDictate ? 'Enter sends it. The world goes on meanwhile.' : 'Enter sends it. Your own dictation works here too.');
    this.copy.hidden = !copiesInstead(); if (copiesInstead()) this.say(NO_NOTES);
    this.box.hidden = false; this.pressed = this.before = ''; this.typed(); this.text.focus();
  }
  /** What is in the box stays for the next time, unless it is dropped. A long one took a while to write, so it always stays. */
  private close(escaped = false) {
    const drop = escaped && this.text.value.trim().length <= LONG;
    this.dictation.drop(); this.wants = false; this.second?.();
    const button = !!this.pressed && this.text.value === this.pressed, had = !!this.text.value.trim();
    kept.write(button ? this.before : drop ? '' : this.text.value); this.box.hidden = true; this.text.blur();
    if (escaped && had && !button) this.around()?.say(drop ? 'Note dropped.' : 'Your comment is kept. N opens it again.');
  }
  private say(text: string) { this.note.textContent = text; }

  /** Call right after drawing, because the canvas is empty later. */
  take(canvas: HTMLCanvasElement, zoom: number) {
    this.newer?.drawn(canvas, zoom);
    if (!this.wants) return;
    this.wants = false;
    this.draw(canvas, canvas.width, canvas.height, true);
    this.second?.();
  }
  /** Whoever talked while playing is somewhere else by now, so the end goes along too: the same picture has both, one above the other. */
  private async alsoNow() {
    if (!this.played || !this.pictures.length || this.about.pasted) return;
    const { x, z } = this.around()!.game.position, setup = setupNow();
    this.about.whenSent = { at: [round(x), round(z)], ...(JSON.stringify(setup) !== JSON.stringify(this.about.setup) && { setup }), shows: this.shows() };
    // On a phone nothing is drawn behind an open window, so the first picture has to do then.
    await new Promise<void>(done => { const end = () => { this.second = null; clearTimeout(late); done(); }, late = setTimeout(end, PICTURE_MS); this.second = end; this.wants = true; });
    this.wants = false;
  }
  /** windows: also what stands over the world, which takes a moment longer. Until then the world alone is there. */
  private draw(from: CanvasImageSource, wide: number, high: number, windows = false) {
    try {
      const small = document.createElement('canvas'), share = Math.min(1, WIDEST / Math.max(wide, high));
      small.width = Math.round(wide * share); small.height = Math.round(high * share);
      small.getContext('2d')!.drawImage(from, 0, 0, small.width, small.height);
      this.pictures = this.second ? [...this.pictures.slice(0, 1), small] : [small]; this.encode();
      if (windows) this.windows = Promise.all([this.windows, pageNow()(small).then(() => { if (this.pictures.includes(small)) this.encode(); })]).catch(error => this.failed(`No windows in the picture: ${error}`));
    } catch (error) { this.failed(String(error)); }
  }
  private encode() {
    const { pictures } = this, whole = document.createElement('canvas'), on = whole.getContext('2d')!; let y = 0;
    whole.width = Math.max(...pictures.map(p => p.width)); whole.height = pictures.reduce((all, p) => all + p.height, 0);
    for (const p of pictures) { on.drawImage(p, 0, y); y += p.height; }
    for (const good of [0.8, 0.6, 0.4, 0.25]) {
      const url = whole.toDataURL('image/jpeg', good), jpeg = url.slice(url.indexOf(',') + 1);
      if (jpeg.length <= MOST.picture) { this.jpeg = jpeg; this.picture.src = url; return; }
    }
  }
  private async pasted(file: File) {
    try { const image = await createImageBitmap(file); this.draw(image, image.width, image.height); image.close(); this.about.pasted = true; this.say('Your screenshot goes with it.'); } catch { this.say('That picture didn’t work.'); }
  }

  /** Opens this spot and setup again. Empty in the world that everyone plays in, which remembers where you are. */
  private link(): string {
    if ((TEST ?? REST) === null) return '';
    const { x, z } = this.around()!.game.position, link = new URL((REST === null && setupNow()?.link) || `${location.pathname}${location.search}`, location.origin);
    link.searchParams.set('at', `${round(x)},${round(z)}`);
    return `${link.pathname}${link.search}`;
  }

  /** What Claude needs to find the same place and moment again. */
  private now(): Record<string, unknown> {
    const { game, view, world, alone, using, pointer } = this.around()!, { x, z, facing } = game.position, fight = fightOf(game), mouse = pointer(), { info } = view.renderer;
    return {
      setup: setupNow(), build: __BUILD__, pull: __PULL__?.number ?? null, world, alone, land: game.landName, address: `${location.pathname}${location.search}`,
      at: [round(x), round(z)], facing: round(facing), zoom: round(view.zoomed), pointer: mouse && [round(mouse.x), round(mouse.z)], time: phaseAt(moment()).phase,
      health: [fight.health, fight.most], worn: game.worn, board: boardNow()?.pieces.map(p => p.item) ?? null, bag: game.bag, using: using(), people: [...game.people.values()].map(p => p.name), corrections: game.corrections,
      shows: this.shows(), errors: this.errors, dark: lastDark(), window: [innerWidth, innerHeight, devicePixelRatio], touch: hands.touch, draws: info.render.calls, chip: chipName(view.renderer.getContext() as WebGL2RenderingContext), browser: navigator.userAgent,
    };
  }
  /** The words on the screen. */
  private shows() {
    const shows: Record<string, string> = {};
    for (const e of document.querySelectorAll('#hud > *, #side > *, dialog[open]')) {
      if (Object.keys(shows).length >= SHOWS || e.id === 'side' || e.id === 'write-note' || e.id === 'comments' || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
      const words = (e.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, WORDS);
      if (words) shows[e.id || e.className.toString().split(' ')[0] || e.tagName.toLowerCase()] = words;
    }
    return shows;
  }

  /** Small, at the edge, and with the keys and the mouse left to the game. */
  private toEdge() { this.played = true; this.box.classList.add('aside'); this.text.blur(); if (!copiesInstead()) this.say('B dictates, N or a click types, Enter sends.'); }
  /** Starts to listen, or stops. What it hears goes behind what is there. */
  private turn() {
    const { state } = this.dictation;
    if (state === 'waiting' || state === 'listening') { void this.dictation.stop(); return; }
    if (this.box.hidden) this.open();
    this.toEdge();
    void this.dictation.stop().then(() => { if (!this.box.hidden) this.dictation.start(); });
  }
  private dictating(state: Dictating, why?: string) {
    const on = state === 'waiting' || state === 'listening', does = copiesInstead() ? 'copies' : 'sends', types = TALKS ? 'N or a click types' : 'a click here types', again = this.byKey ? 'B' : 'Dictate';
    this.box.classList.toggle('listening', state === 'listening');
    this.talk.setAttribute('aria-pressed', String(on)); this.talk.textContent = on ? 'Stop' : 'Dictate';
    if (why) this.say(`${why} ${types[0]!.toUpperCase()}${types.slice(1)}.`);
    else if (state === 'waiting') this.say('If the browser asks, allow the microphone.');
    else if (state === 'listening') this.say(`Listening while you play. ${this.byKey ? 'B' : 'Stop'} ends it, Enter ${does}.`);
    else if (state === 'off') this.say(this.text.value.trim() ? `Enter ${does} it. ${again} goes on, ${types}.` : `Nothing heard. ${again} tries again, ${types}.`);
  }
  private async post() {
    if (this.sending || this.box.hidden) return;
    this.sending = true;
    await Promise.all([this.dictation.state !== 'off' && this.dictation.stop(), this.text.value.trim() && !copiesInstead() && this.alsoNow()]);
    // A quick press needs no picture, and a slow browser sends the world alone.
    if (this.text.value.trim() && !copiesInstead()) await Promise.race([this.windows, new Promise(done => setTimeout(done, WINDOWS_MS))]);
    this.sending = false;
    const { text, code } = this, words = text.value.trim();
    if (this.box.hidden) return;
    if (!words) { if (this.box.matches('.aside')) this.close(); else text.focus(); return; }
    if (copiesInstead()) { await this.copied(); return; }
    if (words.length > MOST.text) { this.typed(); this.say('Too long to send in one. Cut the end out and send it next.'); return; }
    this.sending = this.send.disabled = true; this.say('Sending…'); kept.write(text.value);
    const { test, follows } = this, button = words === this.pressed, answer = button ? words : 'Not yet', about = { ...this.about, ...(button && { quick: true }), ...(test && { test, answer }), ...(follows && { follows: follows.id, was: follows.text.slice(0, WORDS), answer }) }, said = await this.deliver({ name: this.playing(), text: words, about, picture: this.jpeg, mine: mine() }, this.wasAt);
    this.sending = this.send.disabled = false;
    if (typeof said === 'number') { code.value = ''; if (!button) text.value = ''; this.close(); if (test) this.panel?.answered(test); /* The next entry says what to do there, so nothing else is said over it. */ const goes = !!test && !!this.newer?.answered(test, words); if (follows) this.comments?.done(follows.id); if (!said) { this.around()?.say(this.keptWords()); return; } if (button) { this.comments?.done(said); if (!goes) this.around()?.say(`“${words}” is saved for Claude.`); } else { if (!PROTOTYPE) this.comments?.sent(said, words, this.wasAt); if (!goes) this.around()?.say(PROTOTYPE ? 'Sent. The list on the prototype shows what becomes of it.' : 'Sent. The list shows what becomes of it.'); } return; }
    this.say(said); kept.write(text.value);
    if (code.hidden) this.copy.hidden = false;
  }
  private keptWords() { return this.outbox.held === 'pass' ? 'Kept in this browser. Press the button at the bottom left to send it.' : 'Kept in this browser. It goes out by itself.'; }
  private copyOnly() {
    copyInstead();
    this.send.hidden = this.picture.hidden = true; this.copy.hidden = false;
  }
  private async copied() {
    if (this.dictation.state !== 'off') await this.dictation.stop();
    const { text, test, follows } = this, words = text.value.trim();
    if (!words) { text.focus(); return; }
    if (!await this.toClipboard(words, { ...this.about, ...(test && { test }), ...(follows && { follows: follows.id, was: follows.text }) }, this.wasAt)) return;
    text.value = ''; this.close();
  }
  /** Everything but the picture, together with the notes copied shortly before, because a new copy would push those off the clipboard. */
  private async toClipboard(words: string, about: Record<string, unknown>, link = this.link()): Promise<boolean> {
    const all = rememberCopied(noteWords(words, about, link && `${location.origin}${link}`)), whole = all.join('\n\n');
    try { await navigator.clipboard.writeText(whole); } catch {
      // Such as in a browser that doesn't allow it. The box has it all then, already selected.
      if (this.box.hidden) this.open();
      this.text.value = whole; this.text.focus(); this.text.select(); this.say('The browser didn’t let me copy. Press Ctrl+C (or Cmd+C) now.');
      return false;
    }
    this.around()?.say(all.length > 1 ? `Copied, with your last ${all.length} notes in one. Paste it into the chat with Claude.` : 'Copied. Paste it into the chat with Claude.');
    return true;
  }
  /** The note's number, 0 if it waits in this browser and goes out by itself, or what went wrong. Call it straight from a click or a key: it may have to open a window. */
  private async deliver(note: Note, link: string): Promise<number | string> {
    const { bag: _, shows: __, whenSent: ___, ...rest } = note.about, copy = PROTOTYPE && { copy: location.hostname.split('.')[0] };
    if (PROTOTYPE && !notePass()) { this.say('Once for this copy: a small window lets it send comments.'); await askPass(PROTOTYPE); }
    if (!PROTOTYPE && !this.code.hidden && this.code.value) try { if (await enter(this.code.value) !== 'inside') return 'That isn’t the family code. Your note is still here.'; } catch { return 'No connection right now. Your note is still here, so try again or copy it.'; }
    // The bag and what the screen says can be long. The note matters more.
    const about = { ...(JSON.stringify(note.about).length > MOST.about - 200 ? rest : note.about), ...copy }, said = await this.outbox.send({ ...note, about }, link, note.about.quick === true, PATIENCE_MS);
    if (said.is === 'sent') return said.id;
    if (said.is === 'later' || (said.is === 'pass' && PROTOTYPE)) return 0;
    if (said.is === 'pass') { this.code.hidden = false; this.code.focus(); return 'Enter the family code once on this device, then send.'; }
    return copiesInstead() ? NO_NOTES : 'The server didn’t take it. Your note is still here, so try again or copy it.';
  }
  /** One try, for the outbox. */
  private async put(note: Note): Promise<Posted> {
    const pass = PROTOTYPE ? notePass() : null;
    if (PROTOTYPE && !pass) return { is: 'pass' };
    const answer = await fetch(`${PROTOTYPE ? `https://${PROTOTYPE}` : ''}${NOTES_PATH}`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(pass && { Authorization: `Bearer ${pass.pass}` }) }, body: JSON.stringify({ ...note, ...(pass && { mine: pass.mine }) }), signal: AbortSignal.timeout(WAITS_MS) });
    if (answer.ok) return { is: 'sent', id: ((await answer.json()) as { id: number }).id };
    if (answer.status === 401) { if (PROTOTYPE) dropPass(); return { is: 'pass' }; }
    if (answer.status === 503 && !PROTOTYPE && (await answer.text()).includes('not-set-up')) { this.copyOnly(); return { is: 'refused' }; }
    if ((answer.status === 400 || answer.status === 413) && note.text.length > BEFORE && !note.about.more) {
      // A server from before takes the rest of a long one beside it, and scripts/notes.mjs puts the two together again.
      const { bag: _, shows: __, whenSent: ___, ...rest } = note.about;
      // The server trims a text, so a space or line break at the cut goes with the rest.
      const cut = note.text.slice(0, BEFORE).trimEnd().length;
      return this.put({ ...note, text: note.text.slice(0, cut), about: { ...rest, more: note.text.slice(cut) } });
    }
    if (answer.status === 400 || answer.status === 413) return note.picture ? this.put({ ...note, picture: '' }) : { is: 'refused' };
    return { is: 'later' };
  }
  /** The small button that shows while a comment waits. */
  private waits() {
    const n = this.outbox.waiting, held = this.outbox.held === 'pass';
    this.waiting.hidden = n <= 0;
    this.waiting.textContent = `${n} ${n === 1 ? 'comment waits' : 'comments wait'}. ${held ? 'Press to send' : 'Trying again…'}`;
  }
  private async sendWaiting() {
    if (this.outbox.held === 'pass' && PROTOTYPE) { const why = await askPass(PROTOTYPE); if (why) this.around()?.say(`${why} Allow pop-ups for this page and press again.`); }
    // Its login ran out meanwhile, so the box asks for the family code again.
    else if (this.outbox.held === 'pass') { if (!this.around()?.ready()) return; const texts = this.outbox.empty().map(w => w.note.text); this.open(); this.text.value = [...texts, this.text.value].filter(Boolean).join('\n\n'); this.code.hidden = false; this.code.focus(); this.say('Enter the family code once on this device, then send.'); return; }
    this.outbox.again();
  }
}
