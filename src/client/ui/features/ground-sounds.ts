// The earth that cracks as a puzzle or its cave comes out of the ground and goes back into it, and the stone of the cave's door (Becca, 29 December 2026). Recordings, each as long as its movement in client/view/features/rising.ts and cave.ts. docs/guide/music.md says where they are from.
import { CAVE, caveIn, hasCave, isUp } from '../../../rules/cave';
import type { ThingState } from '../../../rules/things';
import { soundVolume } from '../../volume';

const FILES = { up: '/sounds/ground-up.mp3', down: '/sounds/ground-down.mp3', door: '/sounds/stone-door.mp3' } as const;
type Sound = keyof typeof FILES;
const IDS = Object.keys(FILES) as Sound[];
/** How loud they are beside you, how close that is, and from how far away nothing is heard, in tiles. */
const LOUD = 0.7, BESIDE = 6, FAR = 18;
/** Seconds: a cave sets off sooner than a puzzle, so the quiet beginning is left out. The door shuts much faster than it opens, with a piece from the middle. */
const SOONER = 0.4, SHUTS = { from: 0.5, long: 0.6 };

let audio: AudioContext | null = null, again = 0;
const files = new Map<Sound, AudioBuffer | 'coming'>();
/** Fetched when somebody first comes near a puzzle, so that they are there when it moves. */
function fetches() {
  if (typeof AudioContext === 'undefined' || !navigator.userActivation?.hasBeenActive || performance.now() < again) return;
  audio ??= new AudioContext();
  if (audio.state === 'suspended' && !document.hidden) void audio.resume();
  for (const id of IDS) if (!files.has(id)) {
    files.set(id, 'coming');
    void fetch(FILES[id]).then(a => { if (!a.ok) throw new Error(String(a.status)); return a.arrayBuffer(); }).then(b => audio!.decodeAudioData(b)).then(b => files.set(id, b))
      .catch(() => { files.delete(id); again = performance.now() + 10_000; }); // no connection: later once more
  }
}
function play(id: Sound, near: number, from = 0, long?: number) {
  const buffer = files.get(id);
  if (!audio || audio.state !== 'running' || !(buffer instanceof AudioBuffer) || near <= 0) return;
  const s = audio.createBufferSource(), g = audio.createGain(), t = audio.currentTime, loud = LOUD * near;
  s.buffer = buffer; g.gain.setValueAtTime(from ? 0 : loud, t); g.gain.linearRampToValueAtTime(loud, t + 0.06);
  if (long) { g.gain.setValueAtTime(loud, t + long * 0.6); g.gain.linearRampToValueAtTime(0, t + long + 0.15); }
  s.connect(g).connect(soundVolume.speakers(audio)); s.start(t, from, long && long + 0.2);
}

/** Listens to one puzzle and its cave. */
export function groundSounds() {
  /** How they stood when you last looked, or null before that, so that nothing is heard late. */
  let was: { up: boolean; cave: boolean; open: boolean } | null = null;
  return {
    welcome() { was = null; },
    /** Call for every picture. far: from you, in tiles. */
    frame(state: ThingState | undefined, far: number) {
      if (far < FAR) fetches();
      if (!state) { was = null; return; }
      const cave = hasCave(state) && caveIn(state) !== CAVE.goes, is = { up: isUp(state), cave, open: cave && caveIn(state) >= CAVE.open }, near = Math.min(1, (FAR - far) / (FAR - BESIDE));
      if (was) {
        if (is.up !== was.up) play(is.up ? 'up' : 'down', near);
        if (is.cave !== was.cave) play(is.cave ? 'up' : 'down', near, SOONER);
        if (is.open && !was.open) play('door', near); else if (was.open && !is.open) play('door', near, SHUTS.from, SHUTS.long);
      }
      was = is;
    },
  };
}
