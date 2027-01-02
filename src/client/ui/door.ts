import { MAX_NAME_LENGTH } from '../../rules/config';
import { cleanName } from '../../rules/protocol';
import { liftPicture } from '../still';
import { enter, status, trouble, type DoorState } from '../connection';
import { noAnswer } from '../drops';
import { consent } from '../consent';
import { agreeMore } from './agree-more';
import { RECORDED } from './small-print';
import { waitsForWorld } from './start-button';

const get = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const NOTES: Partial<Record<DoorState, string>> = {
  'not-set-up': 'This world isn’t open yet. It needs a family code first, which is set in Cloudflare.',
  'wrong-code': 'That isn’t the family code. Check it and try again.',
  wait: 'Too many tries. Wait a minute, then try again.',
  starting: 'The world is restarting. You’ll walk in by yourself as soon as it’s back.',
  unreachable: 'There’s no connection right now. It keeps trying by itself.',
};

/** How long the door waits without a word, and how long between two tries, in milliseconds. */
const QUIET_MS = 2500, AGAIN_MS = 1500;

/** Reads the code from a join link (?code=...), and takes it out of the address so it isn't left on show. */
function takeCodeFromAddress(): string {
  const url = new URL(location.href), code = url.searchParams.get('code') ?? '';
  if (url.searchParams.has('code')) {
    url.searchParams.delete('code');
    history.replaceState(null, '', url);
  }
  return code;
}

/** The first screen: your name, and the family code the first time on each device. */
export class Door {
  private readonly name = get<HTMLInputElement>('name');
  private readonly code = get<HTMLInputElement>('code');
  private readonly button = get('enter').querySelector('button')!;
  private needsCode = false;
  /** The front door has said that this browser has a pass. */
  private inside = false;
  /** While it asks the server something. The button itself waits for the world (start-button.ts). */
  private asking = false;
  /** The code from a join link, until it has been tried. */
  private linkCode: string;

  /** The tick for being recorded (docs/plays.md), where that runs. */
  private readonly agrees: HTMLInputElement | null;
  private readonly more = agreeMore('agrees-more');

  /** records: whether it asks if their play may be recorded. */
  constructor(private readonly go: (name: string) => void, records: boolean) {
    this.agrees = records ? this.offer() : null;
    const words = document.createElement('span');
    words.textContent = this.button.textContent; this.button.replaceChildren(words); waitsForWorld(this.button, words);
    this.code.value = this.linkCode = takeCodeFromAddress();
    this.name.value = localStorage.getItem('wimhollow-name') ?? '';
    get('enter').addEventListener('submit', event => { event.preventDefault(); void this.submit(); });
  }

  /** The words are Becca's, as where a new game of the alpha starts (front.ts). */
  private offer(): HTMLInputElement {
    const row = document.createElement('div');
    row.className = 'agree';
    row.innerHTML = `<input type="checkbox" id="agrees"><span><label for="agrees">I consent to my play session being recorded</label> <button type="button" aria-expanded="false" aria-controls="agrees-to">Privacy</button></span><div id="agrees-to" hidden>${RECORDED}</div>`;
    this.button.before(row, this.more.row);
    const tick = row.querySelector('input')!, more = row.querySelector('button')!, text = row.querySelector('div')!;
    tick.checked = consent.on;
    more.addEventListener('click', () => { text.hidden = !text.hidden; more.setAttribute('aria-expanded', String(!text.hidden)); });
    return tick;
  }

  /** The world is loaded, so from now on people can walk in. */
  ready() {
    this.ask(this.asking);
    if (!get('door').hidden && !this.asking && document.activeElement === document.body) this.focus();
  }

  async open(note = '') {
    get('door').hidden = false; document.body.classList.add('bar-in-button');
    // The menu may have changed it since.
    if (this.agrees) { this.agrees.checked = consent.on; this.more.tell(); }
    this.say(note);
    this.ask(true);
    let state = await this.patiently(status, 'The world is restarting. One moment…');
    if (this.linkCode && state === 'outside') {
      state = await this.patiently(() => enter(this.linkCode), 'The world is restarting. One moment…');
      if (state === 'wrong-code') { this.code.value = ''; note = 'The code in that link doesn’t work. Ask for a new link, or type the family code.'; }
    }
    this.linkCode = '';
    this.inside = state === 'inside';
    this.ask(false);
    this.askCode(state === 'outside' || state === 'wrong-code' || state === 'wait');
    this.say(note || (NOTES[state] ?? ''));
    // The page reloaded itself for an update, so there's no need to ask again.
    const returning = sessionStorage.getItem('walk-back-in') !== null;
    sessionStorage.removeItem('walk-back-in');
    if (returning && state === 'inside') { void this.submit(); return; }
    liftPicture();
    this.focus();
  }

  /** Asks until there is an answer. Several updates an hour restart the world, and nobody should have to press again because of one. */
  private async patiently(question: () => Promise<DoorState>, restarting = NOTES.starting!): Promise<DoorState> {
    const quiet = window.setTimeout(() => this.say(restarting), QUIET_MS);
    for (let tries = 0; ; tries++) {
      const state = await question();
      clearTimeout(quiet);
      if (state !== 'starting' && state !== 'unreachable') { this.say(''); return state; }
      if (!tries) noAnswer(trouble);
      this.say(state === 'starting' ? restarting : NOTES.unreachable!);
      await new Promise(done => setTimeout(done, AGAIN_MS));
    }
  }

  private ask(asking: boolean) { this.asking = asking; this.button.disabled = asking; }
  private focus() { (this.name.value ? (this.needsCode ? this.code : this.button) : this.name).focus(); }

  private say(note: string) { get('door-note').textContent = note; if (note) liftPicture(); }
  private askCode(needed: boolean) { this.needsCode = this.code.required = needed; get('code-row').hidden = !needed; }

  private async submit() {
    const name = cleanName(this.name.value);
    if (!name) { this.say(`Use up to ${MAX_NAME_LENGTH} letters or numbers for your name.`); return; }
    this.ask(true);
    this.say('');
    // With a pass there is nothing to ask first: the connection waits for a world that is starting, and says so if the pass no longer works.
    const state = this.needsCode ? await this.patiently(() => enter(this.code.value)) : this.inside ? 'inside' : await this.patiently(status);
    this.ask(false);
    if (state === 'inside') {
      this.code.value = '';
      localStorage.setItem('wimhollow-name', name);
      if (this.agrees) consent.on = this.agrees.checked;
      get('door').hidden = true; document.body.classList.remove('bar-in-button');
      (document.activeElement as HTMLElement | null)?.blur();
      this.go(name);
      return;
    }
    if (state === 'outside') { this.askCode(true); this.code.focus(); }
    this.say(NOTES[state] ?? '');
  }
}
