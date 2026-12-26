// Finds the lining-up sound (CHIRP in src/rules/playtest.ts) in a piece of audio, and works out which moment of the playtest each second of it is.
import { spawn } from 'node:child_process';

const RATE = 8000, HOP = 80, WINDOW = 320;
/** Below this a sound isn't ours. A clean one scores near 0.9. */
const SURE = 0.22;

/** Any audio or video file that ffmpeg can read, as one channel. */
export async function readAudio(file) {
  const run = spawn('ffmpeg', ['-v', 'error', '-i', file, '-vn', '-ac', '1', '-ar', String(RATE), '-f', 'f32le', '-'], { stdio: ['ignore', 'pipe', 'inherit'] }), chunks = [];
  const ended = new Promise((done, fail) => { run.on('error', () => fail(new Error('ffmpeg is needed to read audio'))); run.on('close', code => (code ? fail(new Error(`ffmpeg couldn’t read ${file}`)) : done())); });
  for await (const chunk of run.stdout) chunks.push(chunk);
  await ended;
  const all = Buffer.concat(chunks);
  return new Float32Array(all.buffer.slice(all.byteOffset, all.byteOffset + all.byteLength - (all.byteLength % 4)));
}

/** Returns where the sound begins, in seconds, with how sure that is. */
export function findChirps(samples, { tones, each }) {
  const pitches = [...new Set(tones)], frames = Math.max(0, Math.floor((samples.length - WINDOW) / HOP) + 1), share = pitches.map(() => new Float32Array(frames));
  const turn = pitches.map(hertz => 2 * Math.cos((2 * Math.PI * hertz) / RATE));
  for (let f = 0; f < frames; f++) {
    const from = f * HOP;
    let energy = 1e-9;
    for (let i = 0; i < WINDOW; i++) energy += samples[from + i] ** 2;
    // How much of all sound right now is this tone, 0 to 1. Loudness doesn't matter, so a quiet phone across the room counts too.
    turn.forEach((c, p) => {
      let a = 0, b = 0;
      for (let i = 0; i < WINDOW; i++) { const next = samples[from + i] + c * a - b; b = a; a = next; }
      share[p][f] = energy < 1e-7 ? 0 : (2 * (a * a + b * b - c * a * b)) / (WINDOW * energy);
    });
  }
  const long = (each * RATE) / HOP, whole = Math.ceil(long * tones.length), order = tones.map(t => pitches.indexOf(t)), score = new Float32Array(Math.max(0, frames - whole));
  for (let f = 0; f < score.length; f++) {
    let sum = 0;
    order.forEach((right, i) => {
      // The middle of each tone, where the window holds nothing of the ones beside it.
      const at = Math.round(f + i * long + long / 2 - WINDOW / HOP / 2);
      for (let k = -4; k <= 4; k++) for (let p = 0; p < pitches.length; p++) sum += share[p][at + k] * (p === right ? 1 : -1 / 3) / 9;
    });
    score[f] = sum / tones.length;
  }
  const found = [];
  for (let f = 0; f < score.length; f++) {
    if (score[f] < SURE) continue;
    let best = f;
    for (let k = f; k < Math.min(score.length, f + whole); k++) if (score[k] > score[best]) best = k;
    // Several moments around the best one score nearly the same: take their middle.
    let a = best, b = best;
    while (score[a - 1] > score[best] * 0.98) a--;
    while (score[b + 1] > score[best] * 0.98) b++;
    found.push({ at: ((a + b) / 2) * HOP / RATE, sure: Math.round(score[best] * 100) / 100 });
    f = best + whole;
  }
  return found;
}

/** Which moment of the server's clock the audio begins at, from the sounds in it and the moments they were played. Null if none fit. */
export function lineUp(found, marks, within = 400) {
  let best = null;
  const tries = [];
  for (const heard of found) for (const mark of marks) {
    const begins = mark - heard.at * 1000, pairs = [];
    for (const other of found) {
      const near = marks.map(m => [Math.abs(m - other.at * 1000 - begins), m]).sort((x, y) => x[0] - y[0])[0];
      if (near[0] <= within) pairs.push([other.at, near[1], other.sure]);
    }
    const sure = pairs.reduce((sum, [, , s]) => sum + s, 0);
    tries.push({ begins, pairs: pairs.length });
    if (!best || pairs.length > best.pairs.length || (pairs.length === best.pairs.length && sure > best.sure)) best = { pairs, sure };
  }
  if (!best) return null;
  const { pairs } = best, first = pairs[0], last = pairs.at(-1);
  // Two sounds far apart also show how much faster or slower the audio's own clock ran.
  const pace = last[0] - first[0] > 300 ? (last[1] - first[1]) / ((last[0] - first[0]) * 1000) : 1;
  const begins = pairs.reduce((sum, [at, mark]) => sum + mark - at * 1000 * pace, 0) / pairs.length;
  /** Whether the sounds could just as well mean another moment. */
  const unsure = tries.some(t => t.pairs >= pairs.length && Math.abs(t.begins - begins) > 3000);
  return { begins, pace, unsure, pairs: pairs.length, off: Math.max(...pairs.map(([at, mark]) => Math.abs(begins + at * 1000 * pace - mark))) };
}
