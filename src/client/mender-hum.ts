// The tune that the Mender hums while she sews. You hear it from some way off, and the land's song steps back for it. scripts/mender-hum.py makes it.
import { music } from './music';
import { soundVolume } from './volume';

const FILE = '/sounds/mender-hum.mp3';
/** How loud next to the file, and what is left of it while she talks. */
const LOUD = 0.15, TALKS = 0;
/** In tiles: from how near it is as loud as it gets, and from how far nobody hears it. */
const NEAR = 3, FAR = 20;
/** What is left of the land's song right beside her. */
const SONG = 0.25;

export class MenderHum {
  private audio: AudioContext | null = null;
  private buffer: AudioBuffer | 'coming' | null = null;
  private playing: { readonly source: AudioBufferSourceNode; readonly gain: GainNode } | null = null;
  /** No connection: when to try again. */
  private again = 0;
  private lookedAt = -Infinity;

  /** Call for every picture. far: how far away she is, in tiles. */
  frame(now: number, far: number, talks: boolean) {
    if (now - this.lookedAt < 250 || typeof AudioContext === 'undefined') return;
    this.lookedAt = now;
    const near = document.hidden ? 0 : Math.min(1, Math.max(0, (FAR - far) / (FAR - NEAR))) ** 1.6;
    if (!near) { this.ends(); return; }
    // Browsers allow no sound before the first press.
    if (!navigator.userActivation?.hasBeenActive) return;
    this.audio ??= new AudioContext();
    const a = this.audio;
    if (a.state !== 'running') void a.resume();
    if (!this.buffer) { if (now >= this.again) void this.fetch(a, now); return; }
    if (this.buffer === 'coming') return;
    if (!this.playing) {
      const source = a.createBufferSource(), gain = a.createGain();
      source.buffer = this.buffer; source.loop = true; gain.gain.value = 0;
      source.connect(gain).connect(soundVolume.speakers(a)); source.start();
      this.playing = { source, gain };
    }
    this.playing.gain.gain.setTargetAtTime(LOUD * near * (talks ? TALKS : 1), a.currentTime, talks ? 0.15 : 0.5);
    music.soften(soundVolume.share > 0 ? 1 - near * (1 - SONG) : 1);
  }
  /** Out of hearing, or in another world. The next time she begins at the start of her tune. */
  ends() {
    if (!this.playing || !this.audio) return;
    const { source, gain } = this.playing, at = this.audio.currentTime;
    gain.gain.setTargetAtTime(0, at, 0.2); source.stop(at + 1.5);
    this.playing = null; music.soften(1);
  }
  private async fetch(a: AudioContext, now: number) {
    this.buffer = 'coming';
    try {
      const answer = await fetch(FILE);
      if (!answer.ok) throw new Error(String(answer.status));
      this.buffer = await a.decodeAudioData(await answer.arrayBuffer());
    } catch { this.buffer = null; this.again = now + 30_000; }
  }
}
