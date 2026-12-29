// The sounds of chopping, made on the spot: the knife on the board, a small tune for an even beat, and slices that land in the bowl. The menu's sound switch turns them off too.
import { soundVolume } from '../../volume';

let audio: AudioContext | null = null, wood: AudioBuffer | null = null;
const loud = () => { try { return localStorage.getItem('sound') !== 'off'; } catch { return true; } };
/** Call it at a press, because browsers allow no sound before. */
export function wake() { if (audio) { if (audio.state === 'suspended') void audio.resume(); return; } try { audio = new AudioContext(); wood = audio.createBuffer(1, 2400, audio.sampleRate); const d = wood.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / 260); } catch { audio = null; } }
export function note(pitch: number, long: number, volume: number, later = 0, kind: OscillatorType = 'sine') {
  if (!audio || !loud()) return;
  const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + later;
  o.type = kind; o.frequency.value = pitch; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(volume, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0001, t + long);
  o.connect(g).connect(soundVolume.speakers(audio)); o.start(t); o.stop(t + long + 0.02);
}
export function tok(soft: boolean) {
  if (!audio || !loud() || !wood) return;
  const s = audio.createBufferSource(), f = audio.createBiquadFilter(), g = audio.createGain();
  s.buffer = wood; s.playbackRate.value = 0.9 + Math.random() * 0.2; f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 1.1; g.gain.value = soft ? 0.22 : 0.5;
  s.connect(f).connect(g).connect(soundVolume.speakers(audio)); s.start(); note(185, 0.07, soft ? 0.06 : 0.14, 0, 'triangle');
}
const TUNE = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568];
/** Each tap on the beat plays the next note of a small tune. */
export const sing = (n: number, good: boolean) => { if (good) note(TUNE[(n - 1) % 9]!, 0.32, 0.07); };
export const plop = (n: number, soft: boolean) => note(300 + n * 22, 0.09, soft ? 0.02 : 0.045);
