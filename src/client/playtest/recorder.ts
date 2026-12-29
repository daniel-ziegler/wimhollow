// Writes down what a player does and sees while a playtest is on, and sends it to the server every few seconds. See docs/playtests.md.
// It only listens. Whatever goes wrong here stops the recording at worst, and never the game.
import { MOST_IN_PART, PACKED, PLAYTEST_KEY, PLAYTEST_PATH, type PlayEvent, type PlaytestState } from '../../rules/playtest';
import type { ClientMessage, ServerMessage } from '../../rules/protocol';
import { ALPHA } from '../../rules/alpha';
import type { Game } from '../game';
import { DEV, side } from '../ui/features/screen';
import { chirp } from './chirp';
import { askState, ServerClock } from './clock';
import './recorder.css';
import { round } from '../../rules/numbers';

const ASK_EVERY = 45_000, SEND_EVERY = 10_000, LOOK_EVERY = 250, OTHERS_EVERY = 1000, SCREEN_EVERY = 500, PACE_EVERY = 10_000;
/** A picture that took longer than this is written down by itself. */
const SLOW = 250;
/** Messages of one kind that come all the time, such as where the enemies are, are thinned out to this many a second, after the first few. */
const OF_A_KIND = 2, FIRST = 20;
/** Letters that may wait here while the server can't be reached. */
const MOST_WAITING = 12_000_000;
/** What a page may still send while it closes. */
const LAST_WORDS = 60_000;
const TEXT_MOST = 300;

interface Part { run: string; test: number; part: number; content: string }
/** What the recorder may look at. */
export interface Watched {
  game: Game; alone: boolean; world: string;
  zoomed(): number;
  pointer(): { x: number; z: number } | null;
  /** The point on the ground under a point on the screen. */
  ground(clientX: number, clientY: number): { x: number; z: number };
  /** What E would do. */
  using(): string | null;
  say(text: string): void;
}

const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join('');
/** The same after the page loaded itself again. */
function deviceId(): string {
  try {
    const old = sessionStorage.getItem('playtest-device');
    if (old) return old;
    const made = newId();
    sessionStorage.setItem('playtest-device', made);
    return made;
  } catch { return newId(); }
}
const ownName = () => { try { return localStorage.getItem('wimhollow-name') ?? ''; } catch { return ''; } };

export class Recorder {
  private readonly clock = new ServerClock();
  private readonly key = new URLSearchParams(location.search).get(PLAYTEST_KEY);
  private readonly device = deviceId();
  private readonly badge = document.createElement('button');
  /** The playtest this page is in, or null. */
  private test: number | null = null;
  /** One that is on, for when this player has come in. */
  private open: number | null = null;
  private run = '';
  private parts = 0;
  private lines: string[] = [];
  private size = 0;
  private waiting: Part[] = [];
  private waitingSize = 0;
  private sending = false;
  private failures = 0;
  private full = false;
  private readonly kinds = new Map<string, { left: number; at: number }>();
  private screen = new Map<string, string>();
  private was = { at: '', others: '', using: '' };
  private next = { look: 0, others: 0, screen: 0, pace: 0, send: 0 };
  private pace = { pictures: 0, worst: 0, over50: 0 };

  constructor(private readonly watched: Watched) {
    // A page made with "npm run try" has no server, and nobody is recorded in the alpha. ?alpha on the prototype can be, so that a playtest there sees what players will.
    if (__TRY__ || ALPHA) return;
    this.badge.id = 'recording'; this.badge.type = 'button'; this.badge.hidden = true;
    this.badge.addEventListener('click', () => { this.badge.blur(); void this.mark(); });
    side().append(this.badge);
    window.addEventListener('keydown', e => {
      // Never what someone types.
      if (this.test === null || e.repeat || (e.target instanceof HTMLElement && e.target.matches('input, textarea, select'))) return;
      this.note('key', e.code);
    }, true);
    window.addEventListener('pointerdown', e => this.safely(() => this.pressed(e)), true);
    window.addEventListener('error', e => this.note('error', `${e.message} (${e.filename.split('/').pop()}:${e.lineno}:${e.colno})`.slice(0, 500)));
    window.addEventListener('unhandledrejection', e => this.note('error', String(e.reason).slice(0, 500)));
    document.addEventListener('visibilitychange', () => {
      this.note('page', document.hidden ? 'hidden' : 'shown');
      // Phones may close a page out of sight without another word.
      if (document.hidden) this.leave(); else void this.ask();
    });
    window.addEventListener('pagehide', () => this.leave());
    window.setInterval(() => { if (this.test === null && !document.hidden) void this.ask(); }, ASK_EVERY);
    void this.ask();
  }

  // ---- what main.ts tells it ----
  hear(message: ServerMessage) {
    // Whoever just came in may have entered the family code only now.
    if (this.test === null && message.t === 'welcome') void this.ask();
    if (this.test === null || message.t === 'tick') return;
    this.safely(() => { if (this.keeps(message)) this.note('hear', message); });
  }
  say(message: ClientMessage) { if (this.test !== null && message.t !== 'walk' && message.t !== 'face' && message.t !== 'here') this.note('say', message); }
  link(what: 'lost' | 'ended') { this.note('link', what); }

  /** Call for every picture. Most of the time it does nothing. */
  frame(now: number, elapsed: number, online: boolean) {
    if (this.test === null) { if (online && this.open !== null) this.safely(() => this.begin(this.open!)); return; }
    this.safely(() => {
      const { next, pace } = this;
      if (!document.hidden) { pace.pictures++; pace.worst = Math.max(pace.worst, elapsed); if (elapsed > 50) pace.over50++; if (elapsed > SLOW) this.note('slow', Math.round(elapsed)); }
      if (online && now >= next.look) { next.look = now + LOOK_EVERY; this.look(); }
      if (online && now >= next.others) { next.others = now + OTHERS_EVERY; this.others(); }
      if (now >= next.screen) { next.screen = now + SCREEN_EVERY; this.watchScreen(); }
      if (now >= next.pace) {
        if (next.pace) this.note('pace', { seconds: Math.round((now - next.pace + PACE_EVERY) / 1000), pictures: pace.pictures, worst: Math.round(pace.worst), over50: pace.over50 });
        next.pace = now + PACE_EVERY; this.pace = { pictures: 0, worst: 0, over50: 0 };
      }
      if (now >= next.send) { next.send = now + SEND_EVERY; void this.seal(); }
    });
  }

  // ---- whether it is on ----
  private async ask() {
    // The alpha has nobody to ask.
    const state = ALPHA ? null : await askState(this.clock, this.key);
    if (!state) return;
    const first = state.id !== null && this.open === null;
    this.follow(state);
    // A few more answers right away set the clock better than the first one, which also had to open the connection.
    if (first) for (let i = 0; i < 3; i++) await askState(this.clock, this.key);
  }
  private follow({ id, number }: PlaytestState) {
    if (number) this.badge.textContent = `Recording: player ${number}`;
    this.open = id;
    if (id === this.test) return;
    if (this.test !== null) { void this.seal(); this.test = null; this.badge.hidden = true; this.watched.say('The playtest recording is over. Thank you!'); }
  }
  private begin(test: number) {
    const { game, alone, world } = this.watched;
    this.run = newId(); this.parts = 0; this.lines = []; this.size = 0; this.full = false; this.screen.clear(); this.kinds.clear();
    this.was = { at: '', others: '', using: '' }; this.next = { look: 0, others: 0, screen: 0, pace: 0, send: performance.now() + 2000 };
    this.test = test;
    this.badge.textContent = 'Recording'; this.badge.hidden = false;
    this.badge.title = 'This playtest is recorded: what you do in the game, and no sound or video. Press for the sound that lines it up with the audio.';
    this.note('start', {
      name: alone ? ownName() : game.me?.name ?? ownName(), alone, world, land: game.landName, build: __BUILD__, dev: DEV, touch: matchMedia('(pointer: coarse)').matches, screen: [innerWidth, innerHeight],
      // It may begin in the middle of play, long after the page heard all this.
      now: game.me && { you: game.you, people: [...game.people.values()].map(({ id, name, shown }) => [id, name, round(shown.x), round(shown.z)]), things: [...game.land.things.values()], bag: game.bag, worn: game.worn, recipes: [...game.recipes] },
    });
  }

  /** Someone pressed the badge. */
  private async mark() {
    const { test } = this, after = await chirp();
    if (after !== null && test !== null && test === this.test) this.note('mark', null, this.clock.now() + after);
    this.watched.say(after === null ? 'This playtest is being recorded.' : 'This playtest is being recorded. That sound helps to match it with the audio.');
  }

  // ---- what there is to see ----
  private look() {
    const { game } = this.watched, { x, z, facing } = game.position, mouse = this.watched.pointer();
    const at = [round(x), round(z), round(facing), round(this.watched.zoomed()), ...(mouse ? [round(mouse.x), round(mouse.z)] : [])], text = JSON.stringify(at), using = this.watched.using() ?? '';
    if (text !== this.was.at) { this.was.at = text; this.note('at', at); }
    if (using !== this.was.using) { this.was.using = using; this.note('using', using || null); }
  }
  private others() {
    const { game } = this.watched, others = [...game.people.values()].filter(p => p.id !== game.you).map(p => [p.id, round(p.shown.x), round(p.shown.z)]), text = JSON.stringify(others);
    if (text !== this.was.others) { this.was.others = text; this.note('others', others); }
  }
  /** Every part of the screen that shows something says what it says, whichever feature made it. */
  private watchScreen() {
    const now = new Map<string, string>(), changed: Record<string, string | null> = {};
    const see = (e: Element) => {
      if (e.id === 'recording' || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return;
      const text = (e.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, TEXT_MOST), name = e.id || e.className.toString().split(' ')[0];
      if (name) now.set(name, text); else if (text) now.set(`${e.tagName.toLowerCase()} ${text.slice(0, 40)}`, '');
    };
    for (const e of document.querySelectorAll('#hud > *')) if (e.id === 'side' || e.id === 'tracks') for (const part of e.children) see(part); else see(e);
    for (const e of document.querySelectorAll('dialog[open], #door:not([hidden])')) if (e.id) now.set(e.id, 'open');
    if (document.body.className) now.set('body', document.body.className);
    for (const [name, text] of now) if (this.screen.get(name) !== text) changed[name] = text;
    for (const name of this.screen.keys()) if (!now.has(name)) changed[name] = null;
    this.screen = now;
    if (Object.keys(changed).length) this.note('ui', changed);
  }
  private pressed(e: PointerEvent) {
    if (this.test === null || !(e.target instanceof Element)) return;
    const on = e.target.closest('button, [role="button"], [id]'), at = { at: [Math.round(e.clientX), Math.round(e.clientY)], ...(e.button && { button: e.button }) };
    if (on?.id === 'view') { const { x, z } = this.watched.ground(e.clientX, e.clientY); this.note('press', { ...at, ground: [round(x), round(z)] }); }
    else if (on) this.note('press', { ...at, on: on.id || on.className.toString(), text: (on.ariaLabel ?? on.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 60) });
  }

  // ---- writing it down ----
  /** Things that happen now and then are all kept. What comes all the time is thinned out. */
  private keeps(message: ServerMessage): boolean {
    if (message.t !== 'news') return true;
    const { t } = message.news as { t?: unknown } ?? {}, kind = `${message.feature}:${typeof t === 'string' ? t : Object.keys(message.news as object ?? {}).join()}`, now = performance.now();
    const of = this.kinds.get(kind) ?? { left: FIRST, at: now };
    of.left = Math.min(FIRST, of.left + (now - of.at) / 1000 * OF_A_KIND); of.at = now;
    this.kinds.set(kind, of);
    if (of.left < 1) return false;
    of.left--;
    return true;
  }
  /** Made into text at once, because the game may change what it was given. */
  private note(what: PlayEvent[1], more: unknown, at = this.clock.now()) {
    if (this.test === null) return;
    this.safely(() => {
      if (this.full && (what === 'hear' || what === 'at' || what === 'others')) return;
      const line = JSON.stringify([Math.round(at), what, more] satisfies PlayEvent);
      this.lines.push(line); this.size += line.length + 1;
      if (this.size > MOST_IN_PART / 2) void this.seal();
      if (!this.full && this.waitingSize > MOST_WAITING) { this.full = true; this.note('full', null); }
    });
  }
  private safely(work: () => void) { try { work(); } catch (error) { console.warn('Something wasn’t recorded', error); } }

  private take(): Part | null {
    if (this.test === null || !this.lines.length) return null;
    const part = { run: this.run, test: this.test, part: this.parts++, content: this.lines.join('\n') };
    this.lines = []; this.size = 0;
    return part;
  }
  private queue(part: Part) { this.waiting.push(part); this.waitingSize += part.content.length; }
  private done(part: Part) { if (this.waiting.includes(part)) { this.waiting = this.waiting.filter(p => p !== part); this.waitingSize -= part.content.length; } }
  /** Closes the part so far, makes it smaller and sends it. */
  private async seal() {
    const part = this.take();
    if (part) {
      // It waits as it is, so that it can still go out if the page closes now.
      this.queue(part);
      const packed = await pack(part.content);
      if (packed && this.waiting.includes(part)) { this.waitingSize += packed.length - part.content.length; part.content = packed; }
    }
    void this.send();
  }
  private async send() {
    if (this.sending) return;
    this.sending = true;
    let state: PlaytestState | null = null;
    while (this.waiting[0]) {
      const part = this.waiting[0], answer = await this.post(part);
      if (!answer) { this.failures++; break; }
      this.failures = 0; state = answer;
      this.done(part);
    }
    this.sending = false;
    if (this.waiting.length) window.setTimeout(() => void this.send(), Math.min(60_000, 2000 * 2 ** this.failures));
    if (state) this.follow(state);
  }
  private async post(part: Part, last = false): Promise<PlaytestState | null> {
    const { alone } = this.watched, query = new URLSearchParams({ test: String(part.test), run: part.run, part: String(part.part), device: this.device, name: alone ? ownName() : this.watched.game.me?.name ?? ownName() });
    if (alone) query.set('alone', '');
    if (matchMedia('(pointer: coarse)').matches) query.set('touch', '');
    if (this.key) query.set('key', this.key);
    try {
      const sent = performance.now(), answer = await fetch(`${PLAYTEST_PATH}/add?${query}`, { method: 'POST', body: part.content, headers: { 'Content-Type': 'text/plain' }, ...(last ? { keepalive: true } : { signal: AbortSignal.timeout(30_000) }) });
      if (!answer.ok) return null;
      const state = await answer.json() as PlaytestState;
      this.clock.heard(state.now, sent, performance.now());
      return state;
    } catch { return null; }
  }
  /** The page may be about to close, so everything goes out at once. What comes twice is kept once. */
  private leave() {
    this.safely(() => {
      const part = this.take();
      if (part) this.queue(part);
      let room = LAST_WORDS;
      for (const part of this.waiting.toReversed()) {
        if (part.content.length * 1.1 > room) continue;
        room -= part.content.length * 1.1;
        void this.post(part, true).then(state => { if (state) this.done(part); });
      }
    });
  }
}

/** The same in a tenth of the room or so, where the browser can. */
async function pack(content: string): Promise<string | null> {
  if (typeof CompressionStream === 'undefined') return null;
  try {
    const small = new Uint8Array(await new Response(new Blob([content]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
    let text = '';
    for (let i = 0; i < small.length; i += 0x8000) text += String.fromCharCode(...small.subarray(i, i + 0x8000));
    return PACKED + btoa(text);
  } catch { return null; }
}
