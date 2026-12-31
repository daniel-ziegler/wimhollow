// Makes a recording longer or shorter without making it higher or lower, for the length and the pitch in the sound lab (makings/tunes.ts).
/** Short pieces of it are laid over each other further apart or closer together, each where it fits the one before best. The first moment stays as it is, so that a blow keeps its edge. */
export function stretched(data: Float32Array, rate: number, factor: number): Float32Array<ArrayBuffer> {
  const piece = Math.round(rate * 0.03), hop = piece >> 1, look = Math.round(rate * 0.01), edge = Math.min(data.length, Math.round(rate * 0.012)), size = Math.max(piece, edge + Math.round((data.length - edge) * factor)), out = new Float32Array(size + piece);
  const window = Float32Array.from({ length: piece }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * (i + 0.5) / piece));
  let had = 0;
  for (let to = 0; to < size; to += hop) {
    const wants = to <= edge ? to : edge + Math.round((to - edge) / factor); let from = wants;
    if (to > edge) {
      // Where the last piece would have gone on by itself.
      const goes = had + hop; let best = -Infinity;
      for (let shift = -look; shift <= look; shift += 4) { const at = wants + shift; if (at < 0) continue; let sum = 0; for (let i = 0; i < hop; i += 4) sum += (data[at + i] ?? 0) * (data[goes + i] ?? 0); if (sum > best) { best = sum; from = at; } }
    }
    for (let i = 0; i < piece; i++) out[to + i] = out[to + i]! + (data[from + i] ?? 0) * (to === 0 && i < hop ? 1 : window[i]!);
    had = from;
  }
  return out.subarray(0, size);
}
