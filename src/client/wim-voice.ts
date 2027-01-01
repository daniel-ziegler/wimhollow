// Wim's small voice: "Follow!" as it sets off, "C'mon!" and then a big sigh while it waits for you, a short hello, and the wiggle that goes with each. companion.ts says when. Becca chose the sigh, and the eager little boy who says the words.
// scripts/wim-voice.py makes the sigh and the hello, scripts/wim-words.py the words, each a file with one call every SLOT seconds, and they say when each syllable begins.
import SOUNDS from './sounds/wim.mp3';
import WORDS from './sounds/wim-words.mp3';
import { soundVolume } from './volume';

export type CallKind = 'sigh' | 'hello' | 'follow' | 'cmon';
export interface Call { kind: CallKind; take: number; at: number }

const BEATS: Readonly<Record<CallKind, readonly (readonly number[])[]>> = { sigh: [[0, 0.6], [0], [0, 0.22]], hello: [[0, 0.17], [0, 0.23], [0, 0.16, 0.32]], follow: [[0.03, 0.33], [0.03, 0.38], [0.03, 0.34]], cmon: [[0.03, 0.34], [0.03, 0.42], [0.03, 0.21, 0.39, 0.56]] };
/** The files, and the order of the kinds in each. */
const FILES: readonly { url: string; kinds: readonly CallKind[] }[] = [{ url: SOUNDS, kinds: ['sigh', 'hello'] }, { url: WORDS, kinds: ['follow', 'cmon'] }];
const SLOT = 2.5, LEAD = 0.1, TAKES = 3;
/** The files are louder than the game, so that small speakers have enough when it is heard alone. This puts it a little over the music. */
const LOUD = 0.5;
/** Someone who comes back to the page hears no call that was due long ago, in milliseconds. */
const LATE = 600;

/** When it calls while it waits in one spot, in milliseconds. Then it stays quiet until it waits somewhere else. */
export const CALLS: readonly number[] = [12_000, 100_000];

/** After any sound it makes none by itself for so long, wherever it is and whatever comes next, because Becca heard it too often. Only the hello to whoever talks to it comes sooner. In milliseconds. */
export const QUIET = 75_000;

/** It says "Follow!" again on the way to the same place only so long after the last time. "C'mon!" comes again after so long too, and until then it sighs instead, because Becca doesn't want it to repeat itself. In milliseconds. */
export const FOLLOWS_AGAIN = { same: 300_000, cmon: 240_000 } as const;

/** It says hello again only so long after the last time, in milliseconds. */
export const GREETS_AGAIN = 20_000;

/** Where the call moves it, `s` seconds after it began: across the screen and up, in tiles, and how much larger it is. With the sigh it draws itself up a little, and then sinks and droops. With the hello and the words it bounces with each syllable. */
export function wiggle({ kind, take }: Call, s: number) {
  if (s < 0 || s > 1.6) return { across: 0, up: 0, size: 1 };
  let hop = 0;
  for (const at of BEATS[kind][take % TAKES]!) { const k = (s - at) / 0.28; if (k > 0 && k < 1) hop = Math.max(hop, Math.sin(Math.PI * k)); }
  const calm = Math.min(1, s / 0.06) * Math.max(0, 1 - s / 1.3);
  if (kind !== 'sigh') return { across: 0.08 * Math.sin(s * 2 * Math.PI * 2) * calm, up: 0.2 * hop, size: 1 + 0.16 * hop };
  const sinks = Math.sin(Math.PI * Math.min(1, s / 1.5));
  return { across: 0.1 * Math.sin(s * 9) * calm, up: 0.1 * hop * calm - 0.2 * sinks, size: 1 + 0.16 * hop - 0.12 * sinks };
}

let audio: AudioContext | null = null, takes: AudioBuffer[] | 'coming' | null = null;
/** Gets the voice, so that the first call is in time with the wiggle. */
export async function readyVoice() {
  if (takes || typeof AudioContext === 'undefined') return;
  takes = 'coming';
  try {
    audio ??= new AudioContext();
    const to = audio;
    takes = await Promise.all(FILES.map(async ({ url }) => {
      const answer = await fetch(url);
      if (!answer.ok) throw new Error(String(answer.status));
      return to.decodeAudioData(await answer.arrayBuffer());
    }));
  } catch { takes = null; } // no connection, or a page made for trying: then it only wiggles
}
export function speak({ kind, take, at }: Call) {
  if (!audio || !takes || takes === 'coming' || performance.now() - at > LATE) return;
  if (audio.state === 'suspended') void audio.resume();
  const s = audio.createBufferSource(), out = audio.createGain();
  const file = FILES.findIndex(f => f.kinds.includes(kind));
  s.buffer = takes[file]!; out.gain.value = LOUD;
  s.connect(out).connect(soundVolume.speakers(audio));
  s.start(0, (FILES[file]!.kinds.indexOf(kind) * TAKES + take % TAKES) * SLOT + LEAD - 0.03, SLOT - LEAD - 0.1);
}
