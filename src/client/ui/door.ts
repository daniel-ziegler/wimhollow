import { MAX_NAME_LENGTH } from '../../rules/config';
import { cleanName } from '../../rules/protocol';
import { enter, status, type DoorState } from '../connection';

const get = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const NOTES: Partial<Record<DoorState, string>> = {
  'not-set-up': 'This world isn’t open yet. It needs a family code first, which is set in Cloudflare.',
  'wrong-code': 'That isn’t the family code. Check it and try again.',
  wait: 'Too many tries. Wait a minute, then try again.',
  unreachable: 'The world can’t be reached right now. Check your connection and try again.',
};

/** The first screen: your name, and the family code the first time on each device. */
export class Door {
  private readonly name = get<HTMLInputElement>('name');
  private readonly code = get<HTMLInputElement>('code');
  private readonly button = get('enter').querySelector('button')!;
  private needsCode = false;

  constructor(private readonly go: (name: string) => void) {
    this.name.value = localStorage.getItem('wimhollow-name') ?? '';
    get('enter').addEventListener('submit', event => { event.preventDefault(); void this.submit(); });
  }

  async open(note = '') {
    get('door').hidden = false;
    this.say(note);
    this.button.disabled = false;
    const state = await status();
    this.askCode(state === 'outside');
    if (NOTES[state]) this.say(NOTES[state]);
    // The page reloaded itself for an update, so there's no need to ask again.
    const returning = sessionStorage.getItem('walk-back-in') !== null;
    sessionStorage.removeItem('walk-back-in');
    if (returning && state === 'inside') { void this.submit(); return; }
    (this.name.value ? (this.needsCode ? this.code : this.button) : this.name).focus();
  }

  private say(note: string) { get('door-note').textContent = note; }
  private askCode(needed: boolean) { this.needsCode = this.code.required = needed; get('code-row').hidden = !needed; }

  private async submit() {
    const name = cleanName(this.name.value);
    if (!name) { this.say(`Use up to ${MAX_NAME_LENGTH} letters or numbers for your name.`); return; }
    this.button.disabled = true;
    this.say('');
    const state = this.needsCode ? await enter(this.code.value) : await status();
    this.button.disabled = false;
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
