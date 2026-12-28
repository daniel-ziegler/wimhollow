// Turns speech into text for a note, with what the browser offers for it. Chrome and Edge do, and send the sound to their makers for that. Firefox doesn't.
// Browsers stop listening by themselves after a silence, so this begins again until somebody ends it.

interface Heard { results: ArrayLike<ArrayLike<{ transcript: string }>> }
interface Listener { lang: string; continuous: boolean; interimResults: boolean; start(): void; stop(): void; abort(): void; onstart: (() => void) | null; onresult: ((e: Heard) => void) | null; onend: (() => void) | null; onerror: ((e: { error?: string }) => void) | null }
const offered = window as unknown as Record<string, (new () => Listener) | undefined>;
const Listening = offered.SpeechRecognition ?? offered.webkitSpeechRecognition;

/** The microphone never stays on longer than this without a word, and a browser that ends at once isn't asked again and again. */
const QUIET_MS = 120_000, SHORT_MS = 1000, SHORT_ENDS = 3;
/** How long the last words may take after stopping. A window can only be opened a few seconds after a key, so it can't be long. */
const LAST_MS = 1500;
const WHY: Record<string, string> = {
  'not-allowed': 'The microphone is blocked here. Allow it beside the address, or just type.',
  'service-not-allowed': 'This browser doesn’t allow dictation here. Just type.',
  'audio-capture': 'No microphone found. Just type.',
  'network': 'The browser’s speech service doesn’t answer. Just type, or try again.',
  'language-not-supported': 'The browser can’t dictate in your language. Just type.',
};

export type Dictating = 'off' | 'waiting' | 'listening' | 'ending';
export const canDictate = !!Listening;
/** Whether the browser already lets this page use the microphone, so that nobody is asked by surprise. */
export async function microphoneAllowed(): Promise<boolean> { try { return (await navigator.permissions.query({ name: 'microphone' as PermissionName })).state === 'granted'; } catch { return false; } }

export class Dictation {
  state: Dictating = 'off';
  private hearing: Listener | null = null;
  private before = ''; private began = 0; private lastWord = 0; private shortEnds = 0;
  private timer = 0; private ended: (() => void)[] = [];

  constructor(private readonly box: { read(): string; write(text: string): void; /** why: only if something went wrong. */ changed(state: Dictating, why?: string): void }) {
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.drop(); });
  }

  start() { if (this.state !== 'off' || !Listening) return; this.lastWord = Date.now(); this.shortEnds = 0; this.become('waiting'); this.listen(); }

  /** Ends it, and resolves once the last words are in the box. */
  stop(): Promise<void> {
    if (this.state === 'off') return Promise.resolve();
    return new Promise(done => {
      this.ended.push(done);
      if (this.state === 'ending') return;
      this.become('ending');
      this.timer = window.setTimeout(() => this.drop(), LAST_MS);
      try { this.hearing?.stop(); } catch { this.drop(); }
    });
  }

  /** Ends it at once. What the box shows stays, and nothing is written into it any more. */
  drop(why?: string) {
    const { hearing } = this;
    this.hearing = null; clearTimeout(this.timer);
    if (hearing) { hearing.onstart = hearing.onresult = hearing.onend = hearing.onerror = null; try { hearing.abort(); } catch { /* it had ended */ } }
    if (this.state !== 'off') this.become('off', why);
    for (const done of this.ended.splice(0)) done();
  }
  private become(state: Dictating, why?: string) { this.state = state; this.box.changed(state, why); }

  private listen() {
    const hearing = this.hearing = new Listening!();
    this.before = this.box.read().trimEnd(); this.began = Date.now();
    hearing.lang = navigator.language; hearing.continuous = hearing.interimResults = true;
    hearing.onstart = () => { this.began = Date.now(); if (this.state === 'waiting') this.become('listening'); };
    hearing.onresult = e => {
      const said = Array.from(e.results, r => r[0]!.transcript).join('').trim();
      if (!said) return;
      this.lastWord = Date.now(); this.shortEnds = 0;
      this.box.write(`${this.before}${this.before ? ' ' : ''}${said}`);
    };
    // Silence and an ended connection aren't mistakes: "end" follows, and it goes on.
    hearing.onerror = e => { const why = WHY[e.error ?? '']; if (why) this.drop(why); };
    hearing.onend = () => {
      if (this.state === 'ending') { this.drop(); return; }
      this.shortEnds = Date.now() - this.began < SHORT_MS ? this.shortEnds + 1 : 0;
      if (this.shortEnds >= SHORT_ENDS) this.drop('The browser couldn’t listen. Just type, or try again.');
      else if (Date.now() - this.lastWord > QUIET_MS) this.drop('Stopped listening, because it was quiet for a while.');
      else this.listen();
    };
    try { hearing.start(); } catch { this.drop('The browser couldn’t listen. Just type, or try again.'); }
  }
}
