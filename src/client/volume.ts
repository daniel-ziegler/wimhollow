// How loud the sounds and the music are, which everyone sets for themselves in the menu. Whatever makes a sound ends in `speakers`, never in the browser's own destination, or the menu can't reach it.
import { kept } from './ui/pane';

/** What the sliders begin at, from 0 to 100. There everything is as loud as it was made, and there is room to make it louder. */
export const USUAL = 70;
const soundIsOff = () => { try { return localStorage.getItem('sound') === 'off'; } catch { return false; } };

class Volume {
  private readonly outs: { audio: AudioContext; gain: GainNode }[] = [];
  constructor(private readonly name: string, private readonly off: () => boolean = () => false) {}

  get at() { const at = kept.read<unknown>(this.name); return typeof at === 'number' && at >= 0 && at <= 100 ? at : USUAL; }
  set at(to: number) { kept.write(this.name, to); this.tell(); }
  /** What everything is multiplied by. Squared, because ears hear it that way. */
  get share() { return this.off() ? 0 : (this.at / USUAL) ** 2; }
  /** Call after it was turned off or on. */
  tell() { for (const { audio, gain } of this.outs) gain.gain.setTargetAtTime(this.share, audio.currentTime, 0.03); }
  /** Where to send what this audio plays. The same one each time. */
  speakers(audio: AudioContext): AudioNode {
    const had = this.outs.find(o => o.audio === audio);
    if (had) return had.gain;
    const gain = audio.createGain();
    gain.gain.value = this.share; gain.connect(audio.destination);
    this.outs.push({ audio, gain });
    return gain;
  }
}
export const soundVolume = new Volume('sound-volume', soundIsOff), musicVolume = new Volume('music-volume');
