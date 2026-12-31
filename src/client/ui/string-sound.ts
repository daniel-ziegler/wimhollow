// The sound of a plucked string, made here: a breath of noise goes around and around and loses its edge, as in a real string (Karplus and Strong). Each tone is made once.
const made = new WeakMap<BaseAudioContext, Map<number, { sound: AudioBuffer; pitch: number }>>();
/** pitch: how much faster to play it, because only whole samples go around. */
export function stringOf(a: BaseAudioContext, hertz: number): { sound: AudioBuffer; pitch: number } {
  const all = made.get(a) ?? made.set(a, new Map()).get(a)!, key = Math.round(hertz * 10), old = all.get(key);
  if (old) return old;
  const rate = a.sampleRate, turn = Math.max(8, Math.round(rate / hertz - 0.5)), sound = a.createBuffer(1, Math.round(rate * 1.5), rate), y = sound.getChannelData(0);
  // Higher strings ring for less long. What it starts with is soft, as from a fingertip and not from a pick.
  const keeps = 0.001 ** (1 / (hertz * Math.min(2.2, 1.1 * (440 / hertz) ** 0.5)));
  let soft = 0;
  for (let i = 0; i < turn; i++) { soft += 0.45 * ((Math.random() * 2 - 1) - soft); y[i] = soft; }
  for (let i = turn; i < y.length; i++) y[i] = keeps * 0.5 * (y[i - turn]! + (y[i - turn - 1] ?? 0));
  let most = 0; for (let i = 0; i < turn * 4 && i < y.length; i++) most = Math.max(most, Math.abs(y[i]!));
  for (let i = 0; i < y.length; i++) y[i]! /= most || 1;
  const one = { sound, pitch: hertz * (turn + 0.5) / rate }; all.set(key, one); return one;
}
