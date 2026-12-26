// The sound that lines a recording up with audio: it can be heard on the audio, and the recording knows when it played.
import { CHIRP } from '../../rules/playtest';

let audio: AudioContext | null = null;

/** Plays it once, and returns in how many milliseconds it begins, or null if this browser can't play it. Call it from a press, or browsers keep quiet. */
export async function chirp(): Promise<number | null> {
  if (typeof AudioContext === 'undefined') return null;
  try {
    audio ??= new AudioContext();
    if (audio.state !== 'running') await Promise.race([audio.resume(), new Promise(done => setTimeout(done, 1000))]);
    if (audio.state !== 'running') return null;
    const { tones, each } = CHIRP, from = audio.currentTime + 0.2, tone = audio.createOscillator(), volume = audio.createGain();
    tone.type = 'triangle';
    volume.gain.setValueAtTime(0, from);
    tones.forEach((hertz, i) => {
      const at = from + i * each;
      tone.frequency.setValueAtTime(hertz, at);
      volume.gain.setValueAtTime(0, at); volume.gain.linearRampToValueAtTime(0.7, at + 0.01);
      volume.gain.setValueAtTime(0.7, at + each - 0.02); volume.gain.linearRampToValueAtTime(0, at + each - 0.005);
    });
    tone.connect(volume).connect(audio.destination);
    tone.start(from); tone.stop(from + tones.length * each);
    return (0.2 + (audio.outputLatency || audio.baseLatency || 0)) * 1000;
  } catch { return null; }
}
