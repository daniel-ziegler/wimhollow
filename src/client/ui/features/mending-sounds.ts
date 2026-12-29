// What it sounds like as half of the city rebuilds itself, made in code: a hum that grows in Wim, then a music box that climbs over soft chords, and stones that settle.
import { MENDS } from '../../../rules/features/mending';
import { soundVolume } from '../../volume';

export function mendSounds() {
  let audio: AudioContext | null = null, out: GainNode | null = null, built = false;
  const begin = () => {
    if (typeof AudioContext === 'undefined') return false;
    audio ??= new AudioContext(); if (audio.state === 'suspended') void audio.resume();
    out?.disconnect(); out = audio.createGain(); out.gain.value = 0.5; out.connect(soundVolume.speakers(audio));
    const echo = audio.createDelay(1), back = audio.createGain(), soft = audio.createBiquadFilter();
    echo.delayTime.value = 0.31; back.gain.value = 0.34; soft.type = 'lowpass'; soft.frequency.value = 2200;
    out.connect(echo); echo.connect(soft); soft.connect(back); back.connect(echo); back.connect(soundVolume.speakers(audio));
    return true;
  };
  const tone = (pitch: number, when: number, loud: number, long: number, kind: OscillatorType = 'sine', slide = 1) => {
    const o = audio!.createOscillator(), g = audio!.createGain(), at = audio!.currentTime + when;
    o.type = kind; o.frequency.setValueAtTime(pitch, at); if (slide !== 1) o.frequency.exponentialRampToValueAtTime(pitch * slide, at + long);
    g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(loud, at + Math.min(0.02, long / 4)); g.gain.exponentialRampToValueAtTime(0.0001, at + long);
    o.connect(g).connect(out!); o.start(at); o.stop(at + long + 0.05);
  };
  const box = (pitch: number, when: number, loud: number) => { tone(pitch, when, loud, 1.5); tone(pitch * 3, when, loud * 0.22, 0.5); tone(pitch * 5.4, when, loud * 0.08, 0.18); };
  const pad = (pitches: readonly number[], when: number, long: number, loud: number) => {
    for (const pitch of pitches) {
      const o = audio!.createOscillator(), g = audio!.createGain(), l = audio!.createBiquadFilter(), at = audio!.currentTime + when;
      o.type = 'triangle'; o.frequency.value = pitch; l.type = 'lowpass'; l.frequency.setValueAtTime(400, at); l.frequency.linearRampToValueAtTime(1500, at + long * 0.7);
      g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(loud, at + long * 0.5); g.gain.linearRampToValueAtTime(0.0001, at + long);
      o.connect(l).connect(g).connect(out!); o.start(at); o.stop(at + long + 0.1);
    }
  };
  return {
    wakes() {
      built = false; if (!begin()) return;
      pad([98, 146.8], 0.2, 7.2, 0.05); pad([196, 293.7, 440], 2.6, 5, 0.035);
      [[1.9, 293.7], [2.9, 392], [3.9, 440], [4.7, 587.3], [5.4, 784], [6, 880], [6.5, 1174.7]].forEach(([s, f], i) => box(f!, s!, 0.03 + i * 0.006));
    },
    /** Call for each picture while it runs. ms: since the power left Wim. */
    builds(ms: number) {
      if (built) return;
      built = true; if (ms > 1500 || (!out && !begin())) return;
      const long = MENDS.builds / 1000 - 1, notes = [261.6, 293.7, 329.6, 392, 440];
      pad([130.8, 196, 261.6], 0, long * 0.5, 0.05); pad([174.6, 220, 261.6], long * 0.36, long * 0.42, 0.05); pad([196, 246.9, 293.7, 392], long * 0.66, long * 0.5, 0.045);
      for (let i = 0, s = 0.2; s < long - 0.5; i++) { const k = s / long, n = (i % 8 < 5 ? i % 8 : 8 - i % 8) + Math.floor(k * 6); box(notes[n % 5]! * 2 ** Math.floor(n / 5) * 2, s, 0.035 + 0.035 * k); s += i % 4 === 3 ? 0.34 : 0.17 + 0.05 * (1 - k); }
      for (let s = 0.8; s < long - 0.6; s += 0.09 + Math.random() * 0.16) { const loud = 0.05 + Math.random() * 0.07; tone(90 + Math.random() * 90, s, loud, 0.16, 'sine', 0.6); tone(420 + Math.random() * 300, s, loud * 0.16, 0.05, 'triangle'); }
      for (const [f, s] of [[523.3, 0], [659.3, 0.12], [784, 0.24], [1046.5, 0.38], [1318.5, 0.56]] as const) box(f, long - 0.2 + s, 0.08);
    },
    /** The power shard comes together out of what is left of the Tollstorm. */
    forms() { if (!begin()) return; pad([220, 329.6], 0, 2.4, 0.03); [[0.2, 880], [0.45, 1108.7], [0.7, 1318.5], [1, 1760]].forEach(([s, f]) => box(f!, s!, 0.035)); },
    /** Wim takes it in: `long` seconds until all of it is in him, and then it rings. */
    takes(long: number) {
      if (!begin()) return;
      pad([110, 164.8, 220], 0, long + 1.4, 0.05); tone(180, 0, 0.03, long, 'triangle', 3.4);
      for (let i = 0; i < 9; i++) box([440, 554.4, 659.3, 740, 880][i % 5]! * (i > 4 ? 2 : 1), long * (i / 9) ** 0.7, 0.02 + i * 0.004);
      for (const [f, s] of [[880, 0], [1108.7, 0.06], [1318.5, 0.12], [1760, 0.2]] as const) box(f, long + s, 0.07);
      tone(70, long, 0.16, 0.5, 'sine', 0.6);
    },
    stop() { built = false; out?.disconnect(); out = null; },
  };
}
