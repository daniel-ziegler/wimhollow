// Wim's small voice: a big sigh while it waits for you, a short hello, and the wiggle that goes with each. companion.ts says when. Becca chose the voice, slightly boyish, and the sigh.
// scripts/wim-voice.py makes the file, with one call every SLOT seconds, and says when each syllable begins.
import FILE from './sounds/wim.mp3';
import { soundVolume } from './volume';

export type CallKind = 'sigh' | 'hello';
export interface Call { kind: CallKind; take: number; at: number }

const BEATS: Readonly<Record<CallKind, readonly (readonly number[])[]>> = { sigh: [[0, 0.6], [0], [0, 0.22]], hello: [[0, 0.17], [0, 0.23], [0, 0.16, 0.32]] };
/** The order of the kinds in the file. */
const KINDS: readonly CallKind[] = ['sigh', 'hello'];
const SLOT = 2.5, LEAD = 0.1, TAKES = 3;
/** The file is louder than the game, so that small speakers have enough when it is heard alone. This puts it a little over the music. */
const LOUD = 0.5;
/** Someone who comes back to the page hears no call that was due long ago, in milliseconds. */
const LATE = 600;

/** When it sighs while it waits in one spot, in milliseconds. Then it stays quiet until it waits somewhere else. */
export const CALLS: readonly number[] = [4000, 16_000, 36_000];

/** It says hello again only so long after the last time, in milliseconds. */
export const GREETS_AGAIN = 20_000;

/** Where the call moves it, `s` seconds after it began: across the screen and up, in tiles, and how much larger it is. With the sigh it draws itself up a little, and then sinks and droops. With the hello it bounces with each syllable. */
export function wiggle({ kind, take }: Call, s: number) {
  if (s < 0 || s > 1.6) return { across: 0, up: 0, size: 1 };
  let hop = 0;
  for (const at of BEATS[kind][take % TAKES]!) { const k = (s - at) / 0.28; if (k > 0 && k < 1) hop = Math.max(hop, Math.sin(Math.PI * k)); }
  const calm = Math.min(1, s / 0.06) * Math.max(0, 1 - s / 1.3);
  if (kind === 'hello') return { across: 0.08 * Math.sin(s * 2 * Math.PI * 2) * calm, up: 0.2 * hop, size: 1 + 0.16 * hop };
  const sinks = Math.sin(Math.PI * Math.min(1, s / 1.5));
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
export function speak({ kind, take, at }: Call) {
  if (!audio || !takes || takes === 'coming' || performance.now() - at > LATE) return;
  if (audio.state === 'suspended') void audio.resume();
  const s = audio.createBufferSource(), out = audio.createGain();
  s.buffer = takes; out.gain.value = LOUD;
  s.connect(out).connect(soundVolume.speakers(audio));
  s.start(0, (KINDS.indexOf(kind) * TAKES + take % TAKES) * SLOT + LEAD - 0.03, SLOT - LEAD - 0.1);
}
