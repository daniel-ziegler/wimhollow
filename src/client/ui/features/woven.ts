// Plays the sounds that client/makings/sounds.ts puts together, from any set of recordings: those of the lab here, or others that may not lie in this repository.
// Short sounds are played as they are. Of a steady one, a piece is cut out that is as long as it has to be, so that no length needs stretching. All are brought to the same loudness first.
import { newSounds } from '../../makings/new-sounds';
import { TUNES } from '../../makings/tunes';
import { OWN } from '../../makings/own-sounds';
import { VOICES, type Part } from '../../makings/voices';
import { TEXTURES, isFlowing, RATES, type Flowing, type Layer, type Source, type Sounding, type Struck, type Texture, STRIKES } from '../../makings/sounds';

import { slow } from '../../pace';
import { stretched } from './stretch';

export type Sources = Partial<Record<Source, AudioBuffer[]>>;
interface Known { buffer: AudioBuffer; /** Where its good part begins and ends, in seconds. */ from: number; to: number; /** What brings it to the usual loudness. */ gain: number }
/** out: where it goes instead. pitch, long, vary: see Tune in makings/tunes.ts. The steady ones have their length already. */
export interface Through { out?: AudioNode; pitch?: number; long?: number; vary?: number }
/** How loud each layer is. */
export const LOUD: Record<Layer, number> = { swing: 1, hit: 1, element: 1, tail: 1 };
/** Two pieces of the same recording lie over each other for so long, in seconds, when one isn't long enough. */
const OVER = 0.45;

/** Loudness as ears have it: low sounds count less and high ones a little more, as in the standard BS.1770. */
function weighed(data: Float32Array, rate: number): Float32Array {
  let from = data;
  // The two filters of the standard, worked out for this rate.
  for (const [f, q, db] of [[1681.97, 0.7072, 4], [38.135, 0.5003, null]] as const) {
    const k = Math.tan(Math.PI * f / rate), n = 1 + k / q + k * k, out = new Float32Array(from.length);
    const vh = db === null ? 1 : 10 ** (db / 20), vb = db === null ? 0 : vh ** 0.4997, d = db === null ? 1 : n, b0 = db === null ? 1 : (vh + vb * k / q + k * k) / d, b1 = db === null ? -2 : 2 * (k * k - vh) / d, b2 = db === null ? 1 : (vh - vb * k / q + k * k) / d, a1 = 2 * (k * k - 1) / n, a2 = (1 - k / q + k * k) / n;
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (let i = 0; i < from.length; i++) { const x = from[i]!, y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; out[i] = y; }
    from = out;
  }
  return from;
}
const power = (data: Float32Array, from: number, to: number) => { let sum = 0; for (let i = from; i < to; i++) sum += data[i]! ** 2; return Math.sqrt(sum / Math.max(1, to - from)); };

function strikeOf(buffer: AudioBuffer): Known {
  const raw = buffer.getChannelData(0), { sampleRate: rate } = buffer, most = raw.reduce((m, v) => Math.max(m, Math.abs(v)), 0), first = Math.max(0, raw.findIndex(v => Math.abs(v) > most * 0.06)), ear = weighed(raw, rate), long = Math.round(rate * 0.05);
  let loud = 0; for (let i = first; i + long <= ear.length; i += long >> 2) loud = Math.max(loud, power(ear, i, i + long));
  return { buffer, from: first / rate, to: buffer.duration, gain: 0.14 / Math.max(0.001, loud) };
}
/** The longest stretch in which it is about as loud as in most of it. */
function textureOf(buffer: AudioBuffer): Known {
  const { sampleRate: rate } = buffer, ear = weighed(buffer.getChannelData(0), rate), step = Math.round(rate * 0.05), loud: number[] = [];
  for (let i = 0; i + step <= ear.length; i += step) loud.push(power(ear, Math.max(0, i - 2 * step), Math.min(ear.length, i + 3 * step)));
  const usual = [...loud].sort((a, b) => a - b)[Math.floor(loud.length * 0.7)] ?? 0; let best = [0, loud.length] as [number, number], most = 0, at = -1;
  loud.push(0); loud.forEach((l, i) => { if (l > usual * 0.4) { if (at < 0) at = i; } else if (at >= 0) { if (i - at > most) { most = i - at; best = [at, i]; } at = -1; } });
  const [a, b] = best; return { buffer, from: a * step / rate, to: b * step / rate, gain: 0.25 / Math.max(0.0005, power(ear, a * step, Math.min(ear.length, b * step))) };
}
const isTexture = (source: Source): source is Texture => (TEXTURES as readonly Source[]).includes(source);

export class Woven {
  private readonly known = new Map<Source, Known[]>();
  private readonly before = new Map<Source, number>();
  /** Everything that plays or waits to. */
  private readonly playing = new Set<AudioBufferSourceNode>();
  constructor(private readonly audio: BaseAudioContext, private readonly out: AudioNode, sources: Sources = {}) { this.takes(sources); }
  /** Puts these in place of what it has of the same kinds. */
  takes(sources: Sources) { for (const [source, all] of Object.entries(sources) as [Source, AudioBuffer[]][]) this.known.set(source, all.map(isTexture(source) ? textureOf : strikeOf)); }
  get ready() { return this.known.size > 0; }
  /** How much of a steady sound can be cut out in one piece, in seconds. */
  reach(source: Texture) { return Math.max(0, ...(this.known.get(source) ?? []).map(k => k.to - k.from)); }
  /** Stops everything, also what is still to come. */
  hush() { for (const s of this.playing) s.stop(); this.playing.clear(); }

  /** at: when the blow lands, on the clock of the audio. pace: below 1 in slow motion, where everything comes later. */
  play(parts: readonly Sounding[], at: number, loud = 1, pace = 1, { out = this.out, pitch = 1, long = 1, vary = 1 }: Through = {}) {
    this.to = out; this.pitch = pitch; this.long = long; this.vary = vary;
    for (const part of parts) { const much = part.loud * loud * LOUD[part.layer]; if (much > 0.003) if (isFlowing(part)) this.flow(part, at + part.at / pace, much, pace); else this.strike(part, at + part.at / pace, much); }
  }

  /** Not the same recording twice in a row. */
  private next(source: Source): Known | null {
    const all = this.known.get(source); if (!all?.length) return null;
    const had = this.before.get(source) ?? -1, n = all.length < 2 ? 0 : had < 0 ? Math.floor(Math.random() * all.length) : (had + 1 + Math.floor(Math.random() * (all.length - 1))) % all.length;
    this.before.set(source, n); return all[n]!;
  }
  private near(much: number) { return 1 + (Math.random() * 2 - 1) * Math.min(0.6, much * this.vary); }
  /** What the parts that begin right now go through. */
  private to!: AudioNode; private pitch = 1; private long = 1; private vary = 1;
  /** Short sounds that were made longer or shorter, by how much. */
  private readonly drawn = new WeakMap<AudioBuffer, Map<number, AudioBuffer>>();
  private lengthened(buffer: AudioBuffer, by: number): AudioBuffer {
    const much = Math.round(by * 50) / 50; if (much === 1) return buffer;
    let all = this.drawn.get(buffer); if (!all) this.drawn.set(buffer, all = new Map());
    let made = all.get(much); if (made) return made;
    if (all.size > 8) all.clear();
    const data = stretched(buffer.getChannelData(0), buffer.sampleRate, much); made = new AudioBuffer({ length: data.length, sampleRate: buffer.sampleRate, numberOfChannels: 1 }); made.copyToChannel(data, 0); all.set(much, made); return made;
  }
  private begin(s: AudioBufferSourceNode, when: number, from: number, long: number) { this.playing.add(s); s.onended = () => { this.playing.delete(s); s.disconnect(); }; s.start(when, from, long); }

  private strike({ source, rate, fades, below, above }: Struck, at: number, loud: number) {
    const known = this.next(source); if (!known) return;
    // Higher is not shorter: what the pitch takes away from its length is given back.
    const a = this.audio, s = a.createBufferSource(), g = a.createGain(), by = Math.round(this.long * this.pitch * 50) / 50, speed = Math.min(RATES[1], Math.max(RATES[0], rate * this.near(0.045))) * this.pitch, when = Math.max(at, a.currentTime), from = known.from * by, long = Math.min(known.to * by - from, (fades ? fades * this.long : 9) * speed);
    s.buffer = this.lengthened(known.buffer, by); s.playbackRate.value = speed; const much = loud * known.gain * this.near(0.12);
    g.gain.setValueAtTime(much, when); if (fades) g.gain.exponentialRampToValueAtTime(much * 0.004, when + long / speed);
    let last: AudioNode = s; for (const [type, hertz] of [['lowpass', below], ['highpass', above]] as const) if (hertz) { const f = a.createBiquadFilter(); f.type = type; f.frequency.value = Math.min(a.sampleRate * 0.45, hertz * this.pitch); last = last.connect(f); }
    // Made longer, it wobbles a little below its own lowest tones. Those have moved up with the pitch, so nothing is lost here.
    if (this.pitch > 1.05) for (const q of [0.54, 1.31]) { const f = a.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 55 * this.pitch; f.Q.value = q; last = last.connect(f); }
    last.connect(g).connect(this.to); this.begin(s, when, from, long);
  }

  private flow({ source, long: asked, peak, rate, bright, dull }: Flowing, at: number, loud: number, pace: number) {
    const a = this.audio, late = Math.max(0, a.currentTime - at), long = asked / pace; if (!this.known.get(source)?.length || late > long * 0.8) return;
    // It swells to its peak and falls away after it. The tone opens and closes with it.
    const swell = a.createGain(), tone = a.createBiquadFilter(), shape = new Float32Array(48), opens = new Float32Array(48), top = Math.min(0.97, Math.max(0.01, peak)), ceiling = a.sampleRate * 0.45;
    for (let i = 0; i < 48; i++) {
      const x = i / 47, up = x < top ? Math.sin(x / top * Math.PI / 2) ** 2 : 0, y = x < top ? up : ((1 - x) / (1 - top)) ** 2;
      shape[i] = y * loud; opens[i] = Math.min(ceiling, this.pitch * dull * (bright / dull) ** Math.sqrt(y));
    }
    const starts = at + late; tone.type = 'lowpass'; tone.Q.value = 0.5;
    swell.gain.setValueAtTime(0, 0); swell.gain.setValueCurveAtTime(shape, starts, long - late); tone.frequency.setValueCurveAtTime(opens, starts, long - late); tone.connect(swell).connect(this.to);
    for (let t = 0, first = true; t < long - late; first = false) {
      const known = this.next(source)!, speed = rate * this.near(0.05) * this.pitch, has = (known.to - known.from) / speed, over = Math.min(OVER, has / 3), left = long - late - t, whole = left <= has, goes = whole ? left : has;
      const s = a.createBufferSource(), g = a.createGain(), from = known.from + (whole ? Math.random() * (has - left) * speed : 0), when = starts + t;
      s.buffer = known.buffer; s.playbackRate.value = speed;
      // Both pieces together stay as loud as one.
      const curve = (rises: boolean) => Float32Array.from({ length: 16 }, (_, i) => known.gain * Math.sin((rises ? i : 15 - i) / 15 * Math.PI / 2));
      if (first) g.gain.setValueAtTime(known.gain, when); else g.gain.setValueCurveAtTime(curve(true), when, Math.min(over, goes / 2));
      if (!whole) g.gain.setValueCurveAtTime(curve(false), when + goes - over, over);
      s.connect(g).connect(tone); this.begin(s, when, from, goes * speed);
      if (whole) break; t += goes - over;
    }
  }
}

// ---- sounds made in code, to try the rules with until there are better ones ----
const SECONDS = 3;
/** Steady sounds for the air and every element. They only stand in for recordings. */
export async function codedSources(rate: number): Promise<Sources> {
  const draw = async (source: Source, seconds: number, make: (all: ReturnType<typeof tools>) => void) => { const a = new OfflineAudioContext(1, Math.round(rate * seconds), rate); make(tools(a, seconds)); return [source, [await a.startRendering()]] as const; };
  const tools = (a: OfflineAudioContext, seconds: number) => {
    const noise = a.createBuffer(1, a.length, rate), data = noise.getChannelData(0); for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const hush = (hertz: number, loud: number, q = 0.7, wobble = 0, per = 3) => { const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); s.buffer = noise; f.type = 'bandpass'; f.frequency.value = hertz; f.Q.value = q; g.gain.value = loud; if (wobble) { const o = a.createOscillator(), w = a.createGain(); o.frequency.value = per; w.gain.value = loud * wobble; o.connect(w).connect(g.gain); o.start(); } s.connect(f).connect(g).connect(a.destination); s.start(); };
    const bit = (t: number, long: number, loud: number, hertz: number, q: number) => { const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); s.buffer = noise; f.type = 'bandpass'; f.frequency.value = hertz; f.Q.value = q; g.gain.setValueAtTime(loud, t); g.gain.exponentialRampToValueAtTime(0.0005, t + long); s.connect(f).connect(g).connect(a.destination); s.start(t, Math.random() * (seconds - long), long); };
    const note = (t: number, long: number, loud: number, hertz: number, type: OscillatorType = 'sine', to = hertz) => { const o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.setValueAtTime(hertz, t); o.frequency.exponentialRampToValueAtTime(to, t + long); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(loud, t + Math.min(0.012, long / 4)); g.gain.exponentialRampToValueAtTime(0.0003, t + long); o.connect(g).connect(a.destination); o.start(t); o.stop(t + long); };
    /** Now and then, about so many times a second. */
    const often = (many: number, act: (t: number) => void) => { const n = Math.floor(seconds * many); for (let i = 0; i < n; i++) act((i + Math.random()) / many * 0.98); };
    return { hush, bit, note, often };
  };
  const any = (from: number, to: number) => from * (to / from) ** Math.random(), one = (list: readonly number[]) => list[Math.floor(Math.random() * list.length)]!;
  return Object.fromEntries(await Promise.all([
    draw('air', SECONDS, ({ hush }) => { hush(700, 0.5, 0.6); hush(2200, 0.3, 0.6); hush(5200, 0.1, 0.8); }),
    draw('fire', SECONDS, ({ hush, bit, often }) => { hush(420, 0.6, 0.7, 0.35, 7); hush(1300, 0.2, 0.7, 0.4, 11); often(26, t => bit(t, any(0.008, 0.03), any(0.15, 0.7), any(1500, 6000), 2.5)); }),
    draw('lightning', SECONDS, ({ hush, bit, note, often }) => { hush(5200, 0.05, 1, 0.5, 17); often(42, t => { bit(t, any(0.006, 0.03), any(0.2, 0.9), any(2500, 9000), 1.5); if (Math.random() < 0.4) note(t, 0.03, 0.09, any(900, 2200), 'sawtooth', 300); }); }),
    draw('frost', SECONDS, ({ hush, bit, note, often }) => { hush(7800, 0.03, 1); often(17, t => note(t, any(0.08, 0.24), any(0.04, 0.14), one([2093, 2349, 2794, 3136, 3520, 4186]))); often(22, t => bit(t, 0.012, any(0.1, 0.3), any(5000, 9000), 3)); }),
    draw('wind', SECONDS, ({ hush }) => { hush(480, 0.5, 1.4, 0.35, 1.7); hush(1250, 0.26, 2.2, 0.5, 2.3); hush(3100, 0.07, 1); }),
    draw('shadow', SECONDS, ({ hush, note }) => { hush(260, 0.5, 1, 0.3, 4); hush(700, 0.12, 1.5, 0.6, 5.5); for (const f of [98, 104, 147]) { note(0, SECONDS, 0.12, f, 'triangle', f * 0.98); note(1.4, SECONDS - 1.4, 0.12, f, 'triangle', f * 0.98); } }),
    draw('radiance', SECONDS, ({ hush, note, often }) => { hush(6500, 0.012, 1); often(13, t => note(t, any(0.3, 0.8), any(0.03, 0.08), one([1047, 1319, 1568, 2093, 2637]))); }),
    draw('life', SECONDS, ({ hush, bit, note, often }) => { hush(2400, 0.05, 0.8, 0.5, 5); often(7, t => { const f = one([523, 587, 784, 880, 1047]); note(t, any(0.14, 0.3), any(0.08, 0.16), f, 'triangle'); note(t, 0.05, 0.04, f * 4); }); often(14, t => bit(t, any(0.02, 0.06), any(0.08, 0.25), any(1800, 5000), 1.2)); }),
    draw('drop', 0.3, ({ bit, note }) => { note(0.001, 0.09, 0.5, 620, 'sine', 1250); note(0.045, 0.07, 0.25, 900, 'sine', 1700); bit(0, 0.03, 0.3, 1800, 1); }),
    // Thin silver that was struck: its tones don't fit together as those of a string or a bell do, and the high ones are gone first.
    draw('silver', 0.9, ({ note, bit }) => { for (const [f, loud, long] of [[2130, 0.2, 0.85], [2147, 0.12, 0.8], [3420, 0.24, 0.6], [5210, 0.2, 0.4], [5236, 0.1, 0.36], [7480, 0.14, 0.24], [9900, 0.08, 0.14]] as const) note(0.001, long, loud, f); bit(0, 0.02, 0.16, 6500, 1.2); }),
    // A bowstring let go: a short pluck that is soon quiet, and the wood that knocks under it.
    draw('string', 0.5, ({ note, bit }) => { for (const [f, loud, long] of [[196, 0.5, 0.26], [393, 0.3, 0.2], [591, 0.16, 0.13], [992, 0.08, 0.07]] as const) note(0.001, long, loud, f * 1.05, 'triangle', f); note(0, 0.05, 0.5, 210, 'sine', 80); bit(0, 0.016, 0.5, 3200, 0.9); }),
    // Light that opens: a few soft high notes, one after the other, without a hard beginning.
    draw('glimmer', 1.1, ({ note }) => { ([[1319, 0], [1976, 0.035], [2637, 0.075], [3951, 0.12]] as const).forEach(([f, t], i) => { note(t + 0.001, 0.9 - i * 0.16, 0.2 / (1 + i * 0.6), f); note(t + 0.001, 0.7 - i * 0.12, 0.1 / (1 + i), f * 1.004); }); }),
    // A silk thread pulled tighter and tighter: it slips in tiny jerks, which come faster, higher and louder, and then it holds.
    draw('taut', 0.95, ({ note, bit }) => { for (let t = 0.001, x = 0; t < 0.88; x = t / 0.88, t += (0.034 - 0.02 * x) * any(0.85, 1.2)) { const f = 392 * 2 ** (x * 5 / 12), loud = 0.12 + 0.5 * x * x; note(t, 0.05, loud, f, 'triangle'); note(t, 0.03, loud * 0.3, f * 3.01); bit(t, 0.014, loud * 0.8, 2400 + 1500 * x, 1.4); } }),
    // Something warm that stays: a low chord, whose notes come one after the other and fade slowly together.
    draw('warmth', 2, ({ note }) => { ([[196, 0.34, 0], [294, 0.26, 0.03], [392, 0.24, 0.06], [587, 0.12, 0.1], [784, 0.06, 0.14]] as const).forEach(([f, loud, t]) => { note(t + 0.001, 1.85 - t, loud, f); note(t + 0.001, 1.7 - t, loud * 0.4, f * 1.003); }); }),
  ])) as Sources;
}
/** The recordings in fight-clips, by name. All of one kind are "thump-1", "thump-2" and so on. SOURCES.md there says where they are from. */
const CLIPS = Object.entries(import.meta.glob('./fight-clips/*.mp3', { eager: true, import: 'default', query: '?url' })).map(([path, url]) => [path.slice(path.lastIndexOf('/') + 1, -4), url as string] as const);
/** What today's sounds are made of. The rest is only for versions in the sound lab, so nobody else loads it until one of them is in TUNES. */
const TODAYS: ReadonlySet<string> = new Set(['bell', 'blade', 'chop', 'cloth', 'deep', 'leaf', 'poof', 'punch', 'slice', 'swish', 'thump', 'tick']);
/** The recordings in the versions that TUNES has, or null if one of those isn't made of recordings alone, which nobody can tell from here. */
function shipped(): ReadonlySet<string> | null {
  const all = new Set<string>(TODAYS);
  for (const [key, { take }] of Object.entries(TUNES)) {
    if (!take) continue;
    const voice = [...(OWN[key] ? [OWN[key]] : []), ...(VOICES[key] ?? [])].find(([id]) => id === take); if (!voice) return null;
    for (const [source] of voice.slice(2) as Part[]) all.add(source === 'ring' ? 'bell' : source);
  }
  return all;
}
const wanted = () => (!shipped() || newSounds.offered || document.body.classList.contains('sound-lab') ? CLIPS : CLIPS.filter(([name]) => shipped()!.has(name.split('-')[0]!)));
/** A few at a time: asking for more than a hundred at once held up the page for half a second behind the loading screen. */
export async function recordings(audio: BaseAudioContext): Promise<(readonly [string, AudioBuffer])[]> {
  const all = wanted(), out: (readonly [string, AudioBuffer])[] = [];
  let next = 0;
  const one = async () => { while (next < all.length) { const n = next++, [name, url] = all[n]!, answer = await fetch(url); if (!answer.ok) throw new Error(String(answer.status)); out[n] = [name, await audio.decodeAudioData(await answer.arrayBuffer())]; } };
  await Promise.all(Array.from({ length: 8 }, one));
  return out;
}
/** How long that takes on the clock of the audio, which slow motion doesn't slow. */
export const inSeconds = (ms: number) => Math.max(0, ms) / 1000 / Math.max(0.05, slow.paused ? 1 : slow.speed);
/** The recordings of a folder by name, such as "thump-1" and "thump-2", as the kinds of short sounds. */
export function strikesFrom(all: readonly (readonly [name: string, buffer: AudioBuffer])[]): Sources {
  const out: Sources = {};
  for (const [name, buffer] of all) { const first = name.split('-')[0]!, kind = first === 'bell' ? 'ring' : STRIKES.find(one => one === first); if (kind) (out[kind] ??= []).push(buffer); }
  return out;
}

/** Whether a fight sounds like this, which only test links turn off, and how the board of sounds plays something. */
export const weaving: { on: boolean; hear: (parts: readonly Sounding[], after?: number, first?: boolean) => void } = { on: true, hear: () => {} };
