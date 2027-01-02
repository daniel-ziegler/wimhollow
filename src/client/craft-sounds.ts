// The sounds of the Craft button, each at its moment: the press, the needle and cloth while it is made, and the finished thing popping out. Recordings that are hardly changed (ui/features/fight-clips/SOURCES.md), without notes, quieter than a fight.
import { soundFiles } from './sound-files';
import { soundVolume } from './volume';
import knock from './ui/features/fight-clips/plank-2.mp3?url';
import cloth from './ui/features/fight-clips/cloth-1.mp3?url';
import thump from './ui/features/fight-clips/thump-2.mp3?url';
import plop from './ui/features/fight-clips/plop-1.mp3?url';

export type CraftMoment = 'press' | 'sew' | 'done';
type Layer = readonly [clip: string, loud: number, pitch: number, after?: number];
const LAYERS: { readonly [M in CraftMoment]: readonly Layer[] } = {
  press: [[knock, 0.16, 1.5]],
  sew: [[cloth, 0.14, 1.1]],
  done: [[thump, 0.33, 1.17], [plop, 0.22, 1.05]],
};
/** One right after the other is this much softer, above all the cloth, or quick crafting rattles. */
const AGAIN: { readonly [M in CraftMoment]: number } = { press: 1, sew: 0.45, done: 0.8 };

class CraftSounds {
  private audio: AudioContext | null = null;
  private readonly clips = new Map<string, AudioBuffer>();
  /** Loads them, once a workbench is open. Browsers allow it only after a press, which opening one was. */
  wake() {
    if (this.audio || typeof AudioContext === 'undefined') return;
    const a = this.audio = new AudioContext();
    for (const url of new Set(Object.values(LAYERS).flat().map(([clip]) => clip))) void fetch(url).then(r => r.arrayBuffer()).then(data => a.decodeAudioData(data)).then(clip => this.clips.set(url, clip)).catch(() => { /* Without it this one is silent. */ });
  }
  play(moment: CraftMoment, again: boolean) {
    // The older recording for something crafted, where the server has it.
    if (moment === 'done') soundFiles.play('craft', again ? AGAIN[moment] : 1);
    const a = this.audio;
    if (!a) return;
    if (a.state !== 'running') void a.resume();
    const varies = 0.96 + Math.random() * 0.08;
    for (const [clip, loud, pitch, after = 0] of LAYERS[moment]) {
      const buffer = this.clips.get(clip); if (!buffer) continue;
      const s = a.createBufferSource(), g = a.createGain();
      s.buffer = buffer; s.playbackRate.value = pitch * varies; g.gain.value = loud * (again ? AGAIN[moment] : 1);
      s.connect(g).connect(soundVolume.speakers(a)); s.start(a.currentTime + after);
    }
  }
}
export const craftSounds = new CraftSounds();
