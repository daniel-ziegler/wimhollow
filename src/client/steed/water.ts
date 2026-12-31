// What is heard as the Spirit Mount runs over a pond: one quiet drop into still water for most hooves that come down, with no echo (Becca, 30 December 2026). The drops are recordings, in drops.ts.
import { soundVolume } from '../volume';
import { DROPS } from './drops';

/** How loud a drop is at its loudest. The steps through a puddle reach 0.06. */
const LOUD = 0.05;
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

export function dropOf(a: BaseAudioContext, code: string) {
  const raw = atob(code), n = raw.length >> 1, sound = a.createBuffer(1, n, 11025), data = sound.getChannelData(0);
  for (let i = 0; i < n; i++) data[i] = ((raw.charCodeAt(i * 2) | (raw.charCodeAt(i * 2 + 1) << 8)) << 16 >> 16) / 32768;
  return sound;
}
/** One step. big: from 0 to 1, where a landing after a leap is a slightly fuller, lower drop. */
export function drip(a: BaseAudioContext, out: AudioNode, sound: AudioBuffer, big: number, t: number) {
  const s = a.createBufferSource(), g = a.createGain(), side = a.createStereoPanner(); s.buffer = sound; s.playbackRate.value = rnd(0.93, 1.08) * (big >= 1 ? 0.8 : 1);
  g.gain.value = LOUD * (big >= 1 ? 1.4 : rnd(0.7, 1)); side.pan.value = rnd(-0.2, 0.2); s.connect(g).connect(side).connect(out); s.start(t);
}

class Water {
  private audio: AudioContext | null = null; private out!: AudioNode; private sounds: AudioBuffer[] = []; private before = 0;
  /** Call for any press: browsers let nothing sound before one. */
  wake() {
    if (typeof AudioContext === 'undefined') return;
    if (!this.audio) { const a = this.audio = new AudioContext(); this.out = soundVolume.speakers(a); this.sounds = DROPS.map(code => dropOf(a, code)); }
    if (this.audio.state === 'suspended') void this.audio.resume();
  }
  /** A hoof comes down. */
  step(big: number, after = 0) {
    const a = this.audio; if (!a || a.state !== 'running') return;
    // Never the same drop twice in a row.
    const all = this.sounds, n = this.before = (this.before + 1 + Math.floor(Math.random() * (all.length - 1))) % all.length;
    drip(a, this.out, all[n]!, big, a.currentTime + 0.003 + after);
  }
}
export const water = new Water();
