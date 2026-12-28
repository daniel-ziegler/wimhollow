// The Silver Sword's sounds that are on trial in ?test=feel, beside today's. The game itself has today's until Tobias has picked.
// A moment, such as a hit, has a few takes to switch between while fighting. Each take is made of layers: recordings (sword-clips, all CC0) and tones made in code.
// What its element adds is a layer of its own, so that every weapon can have it without a sound for each pair.
import { TEST } from '../../address';
import { slow } from '../../pace';
import type { Element } from '../../pack/look';
import { tuned } from '../../tune';

export const TAKES = {
  swing: { today: 'As in the game', air: 'Soft air', sharp: 'Sharp cut', silver: 'Silver shimmer' },
  hit: { today: 'As in the game', leafy: 'Soft and leafy', crisp: 'Crisp cut', ring: 'Silver ring' },
  last: { today: 'As in the game', deep: 'Deep thump', bell: 'Deep with a bell', burst: 'Burst of leaves' },
  dash: { today: 'As in the game', cloth: 'Cloth in the wind', breath: 'A quick breath', rush: 'Light rush' },
  down: { today: 'As in the game', petals: 'Petals scatter', chime: 'Thump and chime', poof: 'Soft poof' },
  element: { today: 'None, as in the game', hits: 'On hits', both: 'On swings and hits' },
} as const;
export type Moment = keyof typeof TAKES;
export const MOMENTS: Readonly<Record<Moment, string>> = { swing: 'Swing', hit: 'Hit', last: 'Last hit of the combo', dash: 'Dash', down: 'Enemy goes down', element: 'What the element adds' };
const ALL = Object.keys(TAKES) as Moment[];
type Picked = Record<Moment, string>;
export const TODAY: Readonly<Picked> = { swing: 'today', hit: 'today', last: 'today', dash: 'today', down: 'today', element: 'today' };
/** What its entry in ?test=feel begins with. */
export const FIRST_PICK: Readonly<Picked> = { swing: 'air', hit: 'leafy', last: 'deep', dash: 'cloth', down: 'petals', element: 'hits' };

export const swordSound: { picked: Picked; /** Plays a moment once, so that a press on a take is heard at once. */ hear: (moment: Moment) => void; /** Fetches the recordings. */ load: () => void } = { picked: { ...TODAY }, hear: () => {}, load: () => {} };
/** "swing.air,hit.leafy", for the address. What isn't named is as in the game. */
export const soundText = (of: Readonly<Picked> = swordSound.picked) => ALL.filter(m => of[m] !== 'today').map(m => `${m}.${of[m]}`).join(',') || 'today';
/** Every take that is picked, for whoever sends their setup. */
export const soundWords = () => ALL.map(m => `Silver Sword sound, ${MOMENTS[m]}: ${(TAKES[m] as Record<string, string>)[swordSound.picked[m]]}`);
export function readSounds(text: string | null) {
  swordSound.picked = { ...TODAY };
  for (const one of (text ?? '').split(',')) { const [moment, take] = one.split('.') as [Moment, string]; if (Object.hasOwn(TAKES, moment) && take && Object.hasOwn(TAKES[moment], take)) swordSound.picked[moment] = take; }
}

export const VOLUME = tuned('moonsliver', 'Sounds, how loud', { swing: 1, hit: 1, last: 1, dash: 1, down: 1 }, { swing: ['Swing', 0, 2], hit: ['Hit', 0, 2], last: ['Last hit of the combo', 0, 2], dash: ['Dash', 0, 2], down: ['Enemy goes down', 0, 2] });
export const PITCH = tuned('moonsliver', 'Sounds, how high', { swing: 1, hit: 1, last: 1, dash: 1, down: 1 }, { swing: ['Swing', 0.5, 2], hit: ['Hit', 0.5, 2], last: ['Last hit of the combo', 0.5, 2], dash: ['Dash', 0.5, 2], down: ['Enemy goes down', 0.5, 2] });
/** The parts that hits are made of. Today's sounds have none of these. */
const LAYER = tuned('moonsliver', 'Sounds, layers of the new ones', { thump: 1, cut: 1, leaves: 1, tail: 1, element: 1, varies: 1 }, { thump: ['Thump', 0, 2], cut: ['Cut', 0, 2], leaves: ['Leaves', 0, 2], tail: ['Ring and tail', 0, 2], element: ['Element', 0, 2], varies: ['How much each one differs', 0, 3] });

/** The recordings, by name. All of one kind are "thump-1", "thump-2" and so on. */
const FILES = TEST === null ? {} : import.meta.glob('./sword-clips/*.mp3', { eager: true, import: 'default', query: '?url' });
const NAMES = Object.keys(FILES).map(path => [path.slice(path.lastIndexOf('/') + 1, -4), FILES[path]!] as const);
/** All of them, for the sounds that are put together from parts (woven.ts). */
export const recordings = (audio: BaseAudioContext) => Promise.all(NAMES.map(async ([name, url]) => { const answer = await fetch(url); if (!answer.ok) throw new Error(String(answer.status)); return [name, await audio.decodeAudioData(await answer.arrayBuffer())] as const; }));
interface Clip { buffer: AudioBuffer; /** Some browsers leave silence before an MP3, which would make every blow late. */ from: number; /** How long after that it is loudest, in seconds. */ peak: number }

/** Brings every take to about the loudness of today's sound, so that nobody picks one only because it is louder. Measured, not heard. Only the dash is louder than today's, which can hardly be heard in a fight. */
const EVEN: Readonly<Record<string, number>> = { 'swing.air': 0.24, 'swing.sharp': 0.37, 'swing.silver': 0.29, 'hit.leafy': 0.75, 'hit.crisp': 1.3, 'hit.ring': 0.94, 'last.deep': 0.86, 'last.bell': 0.86, 'last.burst': 0.81, 'dash.cloth': 0.23, 'dash.breath': 0.17, 'dash.rush': 0.2, 'down.petals': 1.19, 'down.chime': 1, 'down.poof': 0.71 };
/** Where a recording begins, and when it is loudest: the middle of its loudest hundredth of a second. */
function shapeOf(buffer: AudioBuffer): Clip {
  const data = buffer.getChannelData(0), first = Math.max(0, data.findIndex(v => Math.abs(v) > 0.02)), long = Math.round(buffer.sampleRate / 100);
  let sum = 0, most = 0, at = first;
  for (let i = first; i < data.length; i++) { sum += data[i]! ** 2; if (i >= first + long) sum -= data[i - long]! ** 2; if (sum > most) { most = sum; at = i; } }
  return { buffer, from: first / buffer.sampleRate, peak: Math.max(0, at - long / 2 - first) / buffer.sampleRate };
}

export interface Blow {
  /** When it is heard, on the clock of the audio. A swing is loudest then, and everything else begins. */
  at: number; loud: number;
  /** Which hit of the combo, from 0. */ move: number;
  elements: readonly Element[];
  /** One more enemy of the same swing: only the thump and the leaves, and softer. */ again?: boolean;
}

export class SwordSounds {
  private readonly clips = new Map<string, Clip[]>();
  private readonly before = new Map<string, number>();
  private asked: Promise<void> | null = null;
  private readonly noise: AudioBuffer;

  constructor(private readonly audio: BaseAudioContext, private readonly out: AudioNode) {
    this.noise = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }

  load(): Promise<void> {
    return this.asked ??= Promise.all(NAMES.map(async ([name, url]) => {
      const answer = await fetch(url);
      if (!answer.ok) throw new Error(String(answer.status));
      return [name.split('-')[0]!, await this.audio.decodeAudioData(await answer.arrayBuffer())] as const;
    })).then(all => {
      for (const [kind, buffer] of all) this.clips.set(kind, [...(this.clips.get(kind) ?? []), shapeOf(buffer)]);
    }).catch(() => { this.asked = null; /* No connection: today's sounds go on, and the next press tries again. */ });
  }
  get ready() { return this.clips.size > 0; }

  /** Whether it played it. Otherwise today's sound is right. */
  play(moment: Exclude<Moment, 'element'>, blow: Blow): boolean {
    const take = swordSound.picked[moment];
    if (take === 'today' || !this.ready) return false;
    const { at: t, move, again } = blow, loud = blow.loud * VOLUME[moment] * (EVEN[`${moment}.${take}`] ?? 1), high = PITCH[moment];
    // Two of the same are never quite alike, or the ear tires of them.
    const near = (much: number) => 1 + (Math.random() * 2 - 1) * much * LAYER.varies;
    if (loud <= 0) return true;
    const clip = (kind: string, volume: number, { rate = 1, after = 0, below = 0, above = 0, lands = false } = {}) => {
      const all = this.clips.get(kind);
      if (!all || volume <= 0) return;
      // Not the same recording twice in a row.
      const had = this.before.get(kind) ?? -1, n = all.length < 2 ? 0 : had < 0 ? Math.floor(Math.random() * all.length) : (had + 1 + Math.floor(Math.random() * (all.length - 1))) % all.length, { buffer, from, peak } = all[n]!;
      this.before.set(kind, n);
      const s = this.audio.createBufferSource(), g = this.audio.createGain(), speed = Math.max(0.1, rate * high * near(0.045));
      s.buffer = buffer; s.playbackRate.value = speed; g.gain.value = volume * loud * Math.max(0, near(0.12));
      let last: AudioNode = s;
      for (const [type, at] of [['lowpass', below], ['highpass', above]] as const) if (at) { const f = this.audio.createBiquadFilter(); f.type = type; f.frequency.value = at; last = last.connect(f); }
      last.connect(g).connect(this.out);
      // lands: it is loudest at that moment, instead of beginning then.
      const begins = t + after - (lands ? peak / speed : 0), late = Math.max(0, this.audio.currentTime - begins);
      s.start(begins + late, from + late * speed);
    };
    this.layers(moment, take, clip, this.tools(t, loud, high * near(0.03)), move, again === true);
    return true;
  }

  /** What the element adds, to any weapon and any take. */
  element(on: 'swing' | 'hit', { at, loud, elements, again }: Blow) {
    const { element } = swordSound.picked;
    if (element === 'today' || again || (on === 'swing' && element !== 'both')) return;
    // With several, each is a little softer, so that they don't add up.
    for (const e of elements.slice(0, 3)) ELEMENT[e](this.tools(at, loud * LAYER.element * (on === 'swing' ? 0.45 : 1) / Math.sqrt(elements.length), 1 + (Math.random() * 2 - 1) * 0.05 * LAYER.varies));
  }

  private tools(t: number, loud: number, p: number) {
    const a = this.audio, begins = (g: GainNode, when: number, length: number, volume: number, attack: number) => { g.gain.setValueAtTime(0.0001, when); g.gain.exponentialRampToValueAtTime(Math.max(0.0001, volume * loud), when + attack); g.gain.exponentialRampToValueAtTime(0.0001, when + Math.max(length, attack + 0.01)); };
    return {
      tone: (after: number, length: number, from: number, to: number, volume: number, type: OscillatorType = 'sine', attack = 0.003) => {
        const o = a.createOscillator(), g = a.createGain(), when = Math.max(t + after, a.currentTime);
        o.type = type; o.frequency.setValueAtTime(from * p, when); o.frequency.exponentialRampToValueAtTime(to * p, when + length);
        begins(g, when, length, volume, attack); o.connect(g).connect(this.out); o.start(when); o.stop(when + length + 0.05);
      },
      hiss: (after: number, length: number, from: number, to: number, volume: number, attack = 0.005, q = 1) => {
        const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(), when = Math.max(t + after, a.currentTime);
        s.buffer = this.noise; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(from * p, when); f.frequency.exponentialRampToValueAtTime(to * p, when + length);
        begins(g, when, length, volume, attack); s.connect(f).connect(g).connect(this.out); s.start(when, Math.random() * 0.4, length + 0.05);
      },
    };
  }

  private layers(moment: Exclude<Moment, 'element'>, take: string, clip: (kind: string, volume: number, how?: { rate?: number; after?: number; below?: number; above?: number; lands?: boolean }) => void, { tone, hiss }: Tools, move: number, again: boolean) {
    const { thump, cut, leaves, tail } = LAYER;
    switch (moment) {
      case 'swing': {
        // Each hit of the combo goes a little higher than the one before, and the last one is long and low.
        const big = move === 4, rate = [0.94, 1.02, 1.08, 1.15, 0.92, 1][move] ?? 1;
        if (take === 'air') { if (big) clip('long', 1.15, { rate, lands: true }); else clip('air', 0.8, { rate, lands: true }); }
        else if (take === 'sharp') { clip(big ? 'long' : 'swish', big ? 0.66 : 0.5, { rate, lands: true }); clip('blade', big ? 0.22 : 0.13, { rate: rate * 1.1, above: 2200, below: 9000, lands: true }); }
        else { clip(big ? 'long' : 'air', big ? 0.95 : 0.65, { rate, lands: true }); const f = [1175, 1319, 1480, 1760, 988, 1319][move] ?? 1319; for (const [i, n] of [2, 3.01].entries()) tone(-0.05 + i * 0.02, big ? 0.5 : 0.24, f * n, f * n * 1.01, (big ? 0.05 : 0.035) * tail / (1 + i), 'sine', 0.05); }
        break;
      }
      case 'hit': {
        const soft = again ? 0.45 : 1, step = [1, 1.03, 1.07, 1.12][move] ?? 1;
        if (take === 'leafy') { clip('thump', 0.75 * soft * thump); clip('punch', 0.6 * soft * thump, { rate: 1.12 * step }); clip('leaf', 0.5 * soft * leaves, { rate: 1.15 }); if (!again) hiss(0.012, 0.13, 3600, 1500, 0.16 * leaves, 0.012); }
        else if (take === 'crisp') { clip('thump', 0.6 * soft * thump, { rate: 1.15 }); clip('chop', 0.42 * soft * cut, { rate: 1.05 * step, below: 5200 }); clip('leaf', 0.45 * soft * leaves, { rate: 1.3 }); if (!again) { hiss(0, 0.06, 5200, 2400, 0.3 * cut, 0.002); clip('tick', 0.07 * tail, { rate: 1.2 }); } }
        else { clip('thump', 0.7 * soft * thump); clip('punch', 0.45 * soft * thump, { rate: 1.2 }); clip('leaf', 0.35 * soft * leaves); if (!again) { const f = [784, 880, 988, 1175][move] ?? 880; for (const [n, v, long] of [[1, 0.09, 0.34], [2.76, 0.05, 0.22], [5.4, 0.022, 0.12]] as const) tone(0.004, long, f * n, f * n * 0.998, v * tail); } }
        break;
      }
      case 'last': {
        const soft = again ? 0.5 : 1;
        clip('deep', 0.95 * soft * thump, { rate: 1.05 }); clip('punch', 0.75 * soft * thump, { rate: 0.85 }); clip('leaf', 0.5 * soft * leaves, { rate: 0.9 });
        if (again) break;
        tone(0, 0.3, 118, 46, 0.4 * thump);
        if (take === 'deep') { hiss(0.01, 0.26, 1500, 380, 0.24 * leaves, 0.01); clip('chop', 0.22 * cut, { rate: 0.8, below: 4000 }); }
        else if (take === 'bell') { clip('bell', 0.16 * tail, { rate: 1.5, below: 3500 }); for (const [n, v] of [[587, 0.07], [880, 0.05], [1175, 0.03]] as const) tone(0.01, 0.65, n, n * 0.998, v * tail); }
        else { clip('burst', 0.4 * leaves, { below: 5500 }); for (let i = 0; i < 4; i++) clip('leaf', (0.4 - i * 0.07) * leaves, { after: 0.05 + i * 0.055, rate: 1.1 + i * 0.12 }); hiss(0.03, 0.34, 3200, 1100, 0.16 * leaves, 0.03); }
        break;
      }
      case 'dash':
        if (take === 'cloth') { clip('cloth', 0.35, { rate: 1.15, above: 160 }); clip('long', 0.55, { rate: 1.35 }); }
        else if (take === 'breath') clip('breath', 0.75, { rate: 1.1 });
        else { clip('air', 0.6, { rate: 0.9 }); clip('slide', 0.45, { rate: 1.25 }); }
        break;
      case 'down':
        if (take === 'petals') { clip('poof', 0.5, { rate: 1.1 }); for (let i = 0; i < 5; i++) clip('leaf', (0.34 - i * 0.045) * leaves, { after: 0.05 + i * 0.07, rate: 1.2 + i * 0.1 }); for (const [i, n] of [659, 880].entries()) tone(0.12 + i * 0.09, 0.4, n, n, 0.07 * tail, 'triangle'); }
        else if (take === 'chime') { clip('deep', 0.7 * thump, { rate: 1.15 }); for (const [i, n] of [587, 740, 988].entries()) { tone(0.1 + i * 0.075, 0.5, n, n, 0.1 * tail, 'triangle'); tone(0.1 + i * 0.075, 0.3, n * 2, n * 2, 0.03 * tail); } }
        else { clip('poof', 0.85, { rate: 0.95 }); clip('thump', 0.6 * thump, { rate: 0.8 }); }
        break;
    }
  }
}
type Tools = ReturnType<SwordSounds['tools']>;

/** A short tail for each element, soft enough to lie over any hit. */
const ELEMENT: Readonly<Record<Element, (tools: Tools) => void>> = {
  // A breath of flame, and a few crackles.
  fire({ tone, hiss }) { hiss(0.01, 0.38, 520, 1300, 0.34, 0.06, 0.7); tone(0, 0.24, 130, 70, 0.2); for (let i = 0; i < 6; i++) hiss(0.05 + i * 0.045 + Math.random() * 0.03, 0.018, 2600 + Math.random() * 2200, 1700, 0.2 + Math.random() * 0.14, 0.001, 3); },
  // One zap, and the small ones after it.
  lightning({ tone, hiss }) { hiss(0, 0.045, 7000, 2600, 0.6, 0.001); tone(0, 0.09, 1700, 240, 0.17, 'sawtooth'); for (const at of [0.07, 0.115, 0.19]) { hiss(at, 0.022, 6200, 3000, 0.31, 0.001, 2); tone(at, 0.03, 1300, 500, 0.07, 'square'); } },
  // Splinters of ice.
  frost({ tone, hiss }) { hiss(0, 0.05, 7500, 5000, 0.2, 0.001); for (const [i, f] of [2093, 2794, 3520, 3136].entries()) tone(0.01 + i * 0.04, 0.16, f, f * 0.995, 0.055); },
  // Air that rises and is gone.
  wind({ hiss }) { hiss(0, 0.4, 500, 2100, 0.42, 0.16, 1.6); hiss(0.08, 0.34, 900, 3000, 0.16, 0.14, 2.5); },
  // Something low that swells and closes.
  shadow({ tone, hiss }) { tone(0, 0.42, 150, 74, 0.13, 'triangle', 0.09); tone(0, 0.42, 159, 77, 0.08, 'triangle', 0.09); hiss(0.02, 0.32, 700, 190, 0.26, 0.12); },
  // Light on glass.
  radiance({ tone }) { for (const [i, f] of [1047, 1568, 2093, 2637].entries()) tone(0.01 + i * 0.022, 0.5 - i * 0.07, f, f, 0.06 - i * 0.01, 'sine', 0.012); },
  // Two warm wooden notes and a leaf.
  life({ tone, hiss }) { for (const [i, f] of [523, 784].entries()) { tone(0.02 + i * 0.08, 0.32, f, f, 0.13, 'triangle'); tone(0.02 + i * 0.08, 0.07, f * 4, f * 4, 0.035); } hiss(0.03, 0.14, 2600, 1500, 0.1, 0.02); },
};

/** How far off something is, in seconds of the audio. In slow motion everything takes longer. */
export const inSeconds = (ms: number) => Math.max(0, ms) / 1000 / Math.max(0.05, slow.paused ? 1 : slow.speed);
