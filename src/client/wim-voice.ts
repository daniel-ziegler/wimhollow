// Wim's small voice while it waits for you: a big sigh, and the wiggle that goes with it. companion.ts says when. Becca chose it, in a slightly boyish voice.
// scripts/wim-voice.py makes the file, with one call every SLOT seconds, and says when each syllable begins.
import { soundVolume } from './volume';

export interface Call { take: number; at: number }

const BEATS: readonly (readonly number[])[] = [[0, 0.6], [0], [0, 0.22]];
const FILE = '/sounds/wim.mp3', SLOT = 2.5, LEAD = 0.1, TAKES = BEATS.length;
/** The file is louder than the game, so that small speakers have enough when it is heard alone. This puts it a little over the music. */
const LOUD = 0.5;
/** Someone who comes back to the page hears no call that was due long ago, in milliseconds. */
const LATE = 600;

/** When it sighs while it waits in one spot, in milliseconds. Then it stays quiet until it waits somewhere else. */
export const CALLS: readonly number[] = [4000, 16_000, 36_000];

/** Where the sigh moves it, `s` seconds after it began: across the screen and up, in tiles, and how much larger it is. It draws itself up a little, and then sinks and droops. */
export function wiggle({ take }: Call, s: number) {
  if (s < 0 || s > 1.6) return { across: 0, up: 0, size: 1 };
  let hop = 0;
  for (const at of BEATS[take % TAKES]!) { const k = (s - at) / 0.28; if (k > 0 && k < 1) hop = Math.max(hop, Math.sin(Math.PI * k)); }
  const calm = Math.min(1, s / 0.06) * Math.max(0, 1 - s / 1.3), sinks = Math.sin(Math.PI * Math.min(1, s / 1.5));
  return { across: 0.1 * Math.sin(s * 9) * calm, up: 0.1 * hop * calm - 0.2 * sinks, size: 1 + 0.16 * hop - 0.12 * sinks };
}

let audio: AudioContext | null = null, takes: AudioBuffer | 'coming' | null = null;
/** Gets the voice, so that the first call is in time with the wiggle. */
export async function readyVoice() {
  if (takes || typeof AudioContext === 'undefined') return;
  takes = 'coming';
  try {
    audio ??= new AudioContext();
    const answer = await fetch(FILE);
    if (!answer.ok) throw new Error(String(answer.status));
    takes = await audio.decodeAudioData(await answer.arrayBuffer());
  } catch { takes = null; } // no connection, or a page made for trying: then it only wiggles
}
export function speak({ take, at }: Call) {
  if (!audio || !takes || takes === 'coming' || performance.now() - at > LATE) return;
  if (audio.state === 'suspended') void audio.resume();
  const s = audio.createBufferSource(), out = audio.createGain();
  s.buffer = takes; out.gain.value = LOUD;
  s.connect(out).connect(soundVolume.speakers(audio));
  s.start(0, take % TAKES * SLOT + LEAD - 0.03, SLOT - LEAD - 0.1);
}
