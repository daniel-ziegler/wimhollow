// The calm music behind the game, quiet and without an end. Everyone turns it off and on for themselves, with the note below the map or in the menu.
import { kept } from './ui/pane';

/** How loud, next to the file. The sounds of a fight stay well above it. */
const LOUD = 0.22, KEPT = 'music';
/** The file holds the last second of the song, the song, and its first second again. So a loop of exactly the song's length fits together wherever it starts, whatever a browser cuts off an MP3's beginning. docs/guide/music.md says how it is made. */
const SONG = { file: '/music/calm-theme.mp3', from: 0.5, starts: 1, long: 10106905 / 44100 };
/** Opened, the song would fill 80 MB. At this rate it is half of that, and it has nothing higher to lose. */
const RATE = 24000;

class Music {
  /** Whoever had turned the sound off before there was music doesn't get any by surprise. */
  on = kept.read<boolean>(KEPT) ?? !soundIsOff();
  /** For the button and the menu, which show the same. */
  readonly changed: (() => void)[] = [];
  private audio: AudioContext | null = null;
  private out!: GainNode;
  private begun = false;
  private asked = false;

  /** The world shows. Browsers allow no sound before the first press, so it waits for one. */
  begin() {
    if (this.begun) return;
    this.begun = true;
    for (const type of ['pointerdown', 'pointerup', 'keydown'] as const) addEventListener(type, () => { if (this.audio?.state !== 'running') this.go(); }, { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => this.go());
    if (navigator.userActivation?.hasBeenActive) this.go();
  }
  toggle() {
    this.on = !this.on; kept.write(KEPT, this.on);
    this.go();
    for (const changed of this.changed) changed();
  }

  /** Plays, or rests where it is, as it should be now: it rests while muted and while nobody sees the page. */
  private go() {
    if (!this.begun || typeof AudioContext === 'undefined') return;
    if (!this.on || document.hidden) { void this.audio?.suspend(); return; }
    if (!this.audio) { this.audio = new AudioContext(); this.out = this.audio.createGain(); this.out.gain.value = 0; this.out.connect(this.audio.destination); }
    void this.audio.resume();
    if (!this.asked) { this.asked = true; void this.fetch(this.audio); }
  }
  private async fetch(audio: AudioContext) {
    try {
      const answer = await fetch(SONG.file);
      if (!answer.ok) throw new Error(String(answer.status));
      const song = audio.createBufferSource();
      song.buffer = await new OfflineAudioContext(2, 1, RATE).decodeAudioData(await answer.arrayBuffer());
      song.loop = true; song.loopStart = SONG.from; song.loopEnd = SONG.from + SONG.long;
      song.connect(this.out);
      const now = audio.currentTime;
      this.out.gain.setValueAtTime(0, now); this.out.gain.linearRampToValueAtTime(LOUD, now + 1.5);
      song.start(now, SONG.starts);
    } catch { this.asked = false; /* No connection: the next time it is turned on or the page is seen again. */ }
  }
}
function soundIsOff() { try { return localStorage.getItem('sound') === 'off'; } catch { return false; } }
export const music = new Music();
