// How loud and how long a sound is, measured. Claude can't hear, so this and what people say is all it has to go by.
export interface Measured { /** The loudest twentieth of a second, in decibels, as ears weigh it. */ loud: number; /** From its beginning until it is 40 decibels softer than that, in seconds. */ long: number; /** How high most of it is, in hertz. */ high: number; /** Half of its strength is about below this and half above it, in hertz. */ middle: number; from: number; wave: Float32Array; rate: number }

export async function measure(buffer: AudioBuffer): Promise<Measured> {
  const { sampleRate: rate } = buffer, wave = buffer.getChannelData(0);
  // Ears hear less of what is very low.
  const a = new OfflineAudioContext(1, buffer.length, rate), s = a.createBufferSource(), low = a.createBiquadFilter(), high = a.createBiquadFilter();
  s.buffer = buffer; low.type = 'highpass'; low.frequency.value = 60; high.type = 'highshelf'; high.frequency.value = 1700; high.gain.value = 4; s.connect(low).connect(high).connect(a.destination); s.start();
  const ear = (await a.startRendering()).getChannelData(0), step = Math.round(rate * 0.01), steps: number[] = [];
  for (let i = 0; i + step <= ear.length; i += step) { let sum = 0; for (let j = i; j < i + step; j++) sum += ear[j]! ** 2; steps.push(sum / step); }
  let most = 0; for (let i = 0; i < steps.length; i++) { let sum = 0; for (let j = i; j < i + 5; j++) sum += steps[j] ?? 0; most = Math.max(most, sum / 5); }
  if (most < 1e-10) return { loud: -Infinity, long: 0, high: 0, middle: 0, from: 0, wave, rate };
  const first = steps.findIndex(v => v > most * 1e-3), last = steps.findLastIndex(v => v > most * 1e-4);
  // The crossings of zero say how high it is, near enough to compare two of them.
  let turns = 0; for (let i = first * step + 1; i < (last + 1) * step; i++) if ((ear[i]! > 0) !== (ear[i - 1]! > 0)) turns++;
  const long = (last + 1 - first) * step / rate;
  return { loud: 10 * Math.log10(most), long, high: turns / 2 / long, middle: middleOf(wave, rate, first * step, (last + 1) * step), from: first * step / rate, wave, rate };
}

function middleOf(wave: Float32Array, rate: number, from: number, to: number): number {
  let sum = 0, all = 0; const piece = 1024;
  for (let hertz = 60; hertz < 15000; hertz *= 1.19) {
    const turn = 2 * Math.cos(2 * Math.PI * hertz / rate); let power = 0;
    for (let at = from; at < to; at += piece) { let x = 0, y = 0; for (let i = 0; i < piece; i++) { const v = (wave[at + i] ?? 0) * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / piece)) + turn * x - y; y = x; x = v; } power += x * x + y * y - turn * x * y; }
    sum += power * Math.log2(hertz); all += power;
  }
  return all ? Math.round(2 ** (sum / all)) : 0;
}
