import { MAX_NAME_LENGTH } from '../../rules/config';
import { cleanName } from '../../rules/protocol';
import { liftPicture } from '../still';
import { enter, status, type DoorState } from '../connection';

const get = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const NOTES: Partial<Record<DoorState, string>> = {
  'not-set-up': 'This world isn’t open yet. It needs a family code first, which is set in Cloudflare.',
  'wrong-code': 'That isn’t the family code. Check it and try again.',
  wait: 'Too many tries. Wait a minute, then try again.',
  unreachable: 'The world can’t be reached right now. Check your connection and try again.',
};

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
  /** While it asks the server something, and whether the world is loaded. Only then can you walk in. */
  private asking = false;
  private loaded = false;
  /** The code from a join link, until it has been tried. */
  private linkCode: string;

  constructor(private readonly go: (name: string) => void) {
    this.code.value = this.linkCode = takeCodeFromAddress();
    this.name.value = localStorage.getItem('wimhollow-name') ?? '';
    get('enter').addEventListener('submit', event => { event.preventDefault(); void this.submit(); });
  }

  /** The world is loaded, so from now on people can walk in. */
  ready() {
    this.loaded = true;
    this.ask(this.asking);
    if (!get('door').hidden && !this.asking && document.activeElement === document.body) this.focus();
  }

  async open(note = '') {
    get('door').hidden = false;
    this.say(note);
    this.ask(this.linkCode !== '');
    let state = await status();
    if (this.linkCode && state === 'outside') {
      state = await enter(this.linkCode);
      if (state === 'wrong-code') { this.code.value = ''; note = 'The code in that link doesn’t work. Ask for a new link, or type the family code.'; }
    }
    this.linkCode = '';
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

  private ask(asking: boolean) { this.asking = asking; this.button.disabled = asking || !this.loaded; }
  private focus() { (this.name.value ? (this.needsCode ? this.code : this.button) : this.name).focus(); }

  private say(note: string) { get('door-note').textContent = note; if (note) liftPicture(); }
  private askCode(needed: boolean) { this.needsCode = this.code.required = needed; get('code-row').hidden = !needed; }

  private async submit() {
    const name = cleanName(this.name.value);
    if (!name) { this.say(`Use up to ${MAX_NAME_LENGTH} letters or numbers for your name.`); return; }
    this.ask(true);
    this.say('');
    const state = this.needsCode ? await enter(this.code.value) : await status();
    this.ask(false);
    if (state === 'inside') {
      this.code.value = '';
      localStorage.setItem('wimhollow-name', name);
      get('door').hidden = true;
      (document.activeElement as HTMLElement | null)?.blur();
      this.go(name);
      return;
    }
    if (state === 'outside') { this.askCode(true); this.code.focus(); }
    this.say(NOTES[state] ?? '');
  }
}
