// The song of Wim's memory, and the soft wind that it comes and goes with. docs/guide/music.md says how they were made.
import { music } from '../../music';
import { musicVolume, soundVolume } from '../../volume';

const FILES = { in: '/sounds/memory-in.mp3', song: '/music/wims-memory.mp3', out: '/sounds/memory-out.mp3' } as const;
type Name = keyof typeof FILES;
/** How loud, next to the files. All three were made to fit each other, so they share it. */
const LOUD = 0.4;

export function memorySounds() {
  let audio: AudioContext | null = null, round = 0;
  const opened = new Map<Name, Promise<AudioBuffer>>(), playing = new Map<Name, { source: AudioBufferSourceNode; gain: GainNode }>();
  const open = (name: Name) => {
    let buffer = opened.get(name);
    if (!buffer) {
      opened.set(name, buffer = fetch(FILES[name]).then(answer => { if (!answer.ok) throw new Error(String(answer.status)); return answer.arrayBuffer(); }).then(bytes => audio!.decodeAudioData(bytes)));
      buffer.catch(() => opened.delete(name));
    }
    return buffer;
  };
  const stop = (name: Name, over = 0.05) => {
    const had = playing.get(name);
    if (!had || !audio) return;
    playing.delete(name);
    had.gain.gain.setTargetAtTime(0, audio.currentTime, over / 3); had.source.stop(audio.currentTime + over * 2);
  };
  return {
    /** Fetches everything, so that it is there when you come up to Wim. */
    prepares() {
      if (typeof AudioContext === 'undefined') return;
      audio ??= new AudioContext();
      for (const name of ['in', 'song', 'out'] as const) open(name).catch(() => {});
    },
    /** Plays this once the scene is at `at`, in milliseconds. clock: where the scene is. One that comes too late begins in its middle. */
    plays(name: Name, at: number, clock: () => number) {
      if (!audio || (name === 'song' && !music.on)) return;
      void audio.resume();
      stop(name);
      const mine = round;
      void open(name).then(buffer => {
        const wait = (at - clock()) / 1000;
        if (!audio || mine !== round || -wait >= buffer.duration) return;
        const source = audio.createBufferSource(), gain = audio.createGain();
        source.buffer = buffer; gain.gain.value = LOUD;
        source.connect(gain).connect((name === 'song' ? musicVolume : soundVolume).speakers(audio));
        source.start(audio.currentTime + Math.max(0, wait), Math.max(0, -wait));
        playing.set(name, { source, gain });
      }).catch(() => {});
    },
    stop,
    /** While nobody sees the page. */
    rests(rests: boolean) { void (rests ? audio?.suspend() : audio?.resume()); },
    ends() { round++; for (const name of [...playing.keys()]) stop(name, 0.3); },
  };
}
